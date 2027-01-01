// ============================================================
// SOC Simulator — SIEM/XDR product-realism layer (v12)
// Maps generic alert sources onto the real SOC tooling stack
// (Splunk ES, Microsoft Sentinel / Defender XDR, CrowdStrike…),
// computes Splunk-style risk scores, extracts typed entities for
// Sentinel-style pivoting and generates REAL SPL + KQL hunt
// queries an analyst would run in an actual SIEM.
// Dependency-free apart from ids.ts — also used by the engine.
// ============================================================

import {
  type Severity, type AlertEntity, type HuntQuery,
  rr, MALICIOUS_DOMAINS,
} from './ids'

/* ---------------- product mapping (source -> real product) ---------------- */

export interface SourceProduct { vendor: string; product: string; short: string; siem: 'splunk' | 'sentinel' | 'vendor' }

export const SOURCE_PRODUCT: Record<string, SourceProduct> = {
  'SIEM': { vendor: 'Splunk', product: 'Splunk Enterprise Security — correlation search', short: 'Splunk ES', siem: 'splunk' },
  'IAM': { vendor: 'Microsoft', product: 'Microsoft Entra ID Protection', short: 'Entra ID', siem: 'sentinel' },
  'Email Gateway': { vendor: 'Microsoft', product: 'Defender for Office 365', short: 'MDO', siem: 'sentinel' },
  'Web Proxy': { vendor: 'Zscaler', product: 'Zscaler Internet Access', short: 'Zscaler', siem: 'splunk' },
  'EDR': { vendor: 'Microsoft', product: 'Defender for Endpoint (EDR)', short: 'MDE', siem: 'sentinel' },
  'NDR': { vendor: 'Darktrace', product: 'Darktrace NDR', short: 'NDR', siem: 'splunk' },
  'DNS Security': { vendor: 'Cisco', product: 'Cisco Umbrella DNS', short: 'Umbrella', siem: 'splunk' },
  'DLP': { vendor: 'Microsoft', product: 'Microsoft Purview DLP', short: 'Purview', siem: 'sentinel' },
  'WAF': { vendor: 'Cloudflare', product: 'Cloudflare WAF', short: 'CF WAF', siem: 'splunk' },
  'IDS/IPS': { vendor: 'Suricata', product: 'Suricata IDS (SPAN sensor)', short: 'Suricata', siem: 'splunk' },
  'CloudTrail': { vendor: 'AWS', product: 'AWS CloudTrail (control plane)', short: 'CloudTrail', siem: 'sentinel' },
  'K8s Audit': { vendor: 'Kubernetes', product: 'Kubernetes Audit Log', short: 'K8s Audit', siem: 'sentinel' },
  'SCA': { vendor: 'Snyk', product: 'Snyk SCA (software composition)', short: 'Snyk', siem: 'vendor' },
  'CSPM': { vendor: 'Microsoft', product: 'Defender for Cloud (CSPM)', short: 'Def. Cloud', siem: 'sentinel' },
  'UEBA': { vendor: 'Microsoft', product: 'Microsoft Sentinel UEBA', short: 'UEBA', siem: 'sentinel' },
  'Firewall': { vendor: 'Palo Alto', product: 'Palo Alto NGFW (traffic logs)', short: 'NGFW', siem: 'splunk' },
  'VPN Gateway': { vendor: 'Palo Alto', product: 'GlobalProtect VPN gateway (auth logs)', short: 'VPN GW', siem: 'splunk' },
  // ---- v215 BATCH 1 (A4): the platform's own sensing surfaces ----
  'API Gateway': { vendor: 'Kong', product: 'Kong API Gateway (access + authz logs)', short: 'API GW', siem: 'splunk' },
  'AI Gateway': { vendor: 'OTel GenAI', product: 'AI Gateway — LLM telemetry + guard', short: 'AI GW', siem: 'vendor' },
  'Core Banking': { vendor: 'Payment Switch', product: 'Core banking / payment engine (fraud monitor)', short: 'Core Bank', siem: 'vendor' },
  'AppSec/RASP': { vendor: 'Signal Sciences', product: 'AppSec / RASP (in-line app sensor)', short: 'RASP', siem: 'splunk' },
  'SaaS': { vendor: 'SaaS audit', product: 'SaaS platform audit log', short: 'SaaS', siem: 'sentinel' },
  'SaaS Security': { vendor: 'SSPM', product: 'SaaS security posture (SSPM)', short: 'SSPM', siem: 'vendor' },
  'Collaboration': { vendor: 'Microsoft', product: 'M365 / Teams audit', short: 'Collab', siem: 'sentinel' },
  'Access Control': { vendor: 'HID / Lenel', product: 'Physical Access Control (badge logs)', short: 'ACS', siem: 'splunk' },
  'Proxy': { vendor: 'Zscaler', product: 'Zscaler Internet Access', short: 'Zscaler', siem: 'splunk' },
  'Email GW': { vendor: 'Microsoft', product: 'Defender for Office 365', short: 'MDO', siem: 'sentinel' },
  'AI GW': { vendor: 'OTel GenAI', product: 'AI Gateway — LLM telemetry + guard', short: 'AI GW', siem: 'vendor' },
  'Cloud Security': { vendor: 'AWS', product: 'AWS security services', short: 'Cloud Sec', siem: 'sentinel' },
  'Data Security': { vendor: 'Microsoft', product: 'Purview Data Map', short: 'Data Map', siem: 'sentinel' },
  'Threat Intel': { vendor: 'MISP', product: 'Threat-intel platform matches', short: 'TI', siem: 'vendor' },
  'VPN': { vendor: 'Palo Alto', product: 'GlobalProtect VPN', short: 'VPN', siem: 'splunk' },
  // ---- v603 wave 3 (the 1000-distinct-types mandate): the enterprise
  // sensing surfaces that had no template lane at all. Unknown sources
  // fall back to vendor:Internal, so these entries give the queue
  // honest product attribution, not gate satisfaction.
  'VoIP/PSTN': { vendor: 'Cisco', product: 'Cisco Unified CM CDR + toll-fraud monitor', short: 'UC CDR', siem: 'splunk' },
  'OT/Historian': { vendor: 'AVEVA', product: 'PI Historian + OT gateway anomaly watch', short: 'OT Hist', siem: 'vendor' },
  'Database Audit': { vendor: 'Imperva', product: 'Database activity monitoring (DAM)', short: 'DAM', siem: 'splunk' },
  'Secrets Vault': { vendor: 'HashiCorp', product: 'Vault audit log (secrets engine)', short: 'Vault', siem: 'splunk' },
  'Backup Platform': { vendor: 'Veeam', product: 'Backup audit + immutability watch', short: 'Backup', siem: 'splunk' },
  'Internal PKI': { vendor: 'EJBCA', product: 'Internal certificate authority (PKI)', short: 'PKI', siem: 'vendor' },
  'Print Server': { vendor: 'PaperCut', product: 'Print management audit log', short: 'Print', siem: 'splunk' },
  'ITSM/Ticketing': { vendor: 'ServiceNow', product: 'ITSM change + incident audit', short: 'ITSM', siem: 'vendor' },
  'SCIM/Directory Sync': { vendor: 'Okta', product: 'SCIM provisioning sync log', short: 'SCIM', siem: 'sentinel' },
  'Feature Flags': { vendor: 'LaunchDarkly', product: 'Feature-flag platform audit', short: 'Flags', siem: 'vendor' },
  'PAM Vault': { vendor: 'CyberArk', product: 'PAM session + safe audit log', short: 'PAM', siem: 'splunk' },
  'Code Hosting': { vendor: 'GitHub', product: 'Repository protection + audit log', short: 'Repo', siem: 'vendor' },
  'E-Signature': { vendor: 'DocuSign', product: 'E-signature envelope audit', short: 'eSign', siem: 'vendor' },
  'E-Discovery': { vendor: 'Relativity', product: 'Legal hold + e-discovery audit', short: 'eDisc', siem: 'vendor' },
  'Time Sync': { vendor: 'Chrony', product: 'NTP/PTP time-sync integrity monitor', short: 'NTP', siem: 'vendor' },
  'Mail Transport': { vendor: 'Postfix', product: 'Internal mail transport rules audit', short: 'Transport', siem: 'splunk' },
  'IoT Telemetry': { vendor: 'IoT hub', product: 'Device management + anomaly watch', short: 'IoT', siem: 'vendor' },
  'DR/Replication': { vendor: 'Zerto', product: 'DR replication + failover monitor', short: 'DR', siem: 'vendor' },
  'Audit Board': { vendor: 'GRC', product: 'Governance/risk/compliance workflow audit', short: 'GRC', siem: 'vendor' },
  // ---- v603 wave 4 (the 1000-distinct-types mandate): five more
  // enterprise sensing surfaces with no template lane at all — physical
  // access control, building systems, fleet telematics, clinical
  // devices and the payment/HSM core. Same contract as wave 3: honest
  // product attribution, not gate satisfaction.
  'Physical Security': { vendor: 'LenelS2', product: 'OnGuard access control (badge + door events)', short: 'ACS', siem: 'vendor' },
  'BMS/BAS': { vendor: 'Johnson Controls', product: 'Metasys BMS + elevator group watch', short: 'BMS', siem: 'vendor' },
  'Fleet Telematics': { vendor: 'Geotab', product: 'Fleet telematics (OBD/GPS) anomaly watch', short: 'Fleet', siem: 'vendor' },
  'Medical Devices': { vendor: 'Clinical', product: 'Clinical device telemetry + config watch (RTM/PACS)', short: 'Clinical', siem: 'vendor' },
  'Payment/HSM': { vendor: 'Thales', product: 'Payment terminal + HSM audit (payShield)', short: 'PayHSM', siem: 'vendor' },
  // ---- v603 wave 6 (the 1000-distinct-types mandate): four new
  // enterprise sensing surfaces with no template lane, plus honest
  // attribution for the returning Vulnerability Management lane (the
  // evidence builder has emitted Tenable-shaped queries for it since
  // wave 1 — the product map now says so too).
  'Patch Management': { vendor: 'Microsoft', product: 'WSUS/SCCM update channel integrity watch', short: 'Patch', siem: 'vendor' },
  'Wireless LAN': { vendor: 'Cisco', product: 'WLC + WIPS (rogue AP, evil twin) watch', short: 'WLAN', siem: 'vendor' },
  'Data Warehouse': { vendor: 'Snowflake', product: 'Warehouse query-history + access audit', short: 'DWH', siem: 'vendor' },
  'HRIS/Payroll': { vendor: 'Workday', product: 'HR + payroll self-service audit', short: 'HRIS', siem: 'vendor' },
  'Vulnerability Management': { vendor: 'Tenable', product: 'Tenable.sc vulnerability + probe correlation watch', short: 'VM', siem: 'vendor' },
}

export function productFor(source: string): SourceProduct {
  return SOURCE_PRODUCT[source] ?? { vendor: 'Internal', product: source, short: source, siem: 'vendor' }
}

/* ---------------- v215 (A4): estate-aware product labels ----------------
 * The SAME sensor class runs different products at different
 * companies. The resolver keeps the authentic SOURCE intact and
 * only retunes the product label the analyst sees, so the estate
 * story stays coherent (a BFSI bank does not run Zscaler on the
 * payment zone, an MNC's mail stack is Proofpoint/EOP, a startup
 * lives on Kong + LiteLLM…). Falls back to the base mapping. */

const ESTATE_PRODUCT: Record<string, Partial<Record<string, [string, string]>>> = {
  bfsi: {
    'Email Gateway': ['Proofpoint', 'Proofpoint Email Security Gateway (SEG)'],
    'API Gateway': ['Apigee', 'Apigee Edge — payout/loan API gateway'],
    'AI Gateway': ['LiteLLM Guard', 'LiteLLM Guard — LLM telemetry + prompt guard'],
    'DLP': ['Purview', 'Microsoft Purview DLP (PAN/PII policies)'],
    'SIEM': ['Qradar', 'IBM QRadar — banking SIEM'],
    'WAF': ['Imperva', 'Imperva WAF (payment DMZ)'],
  },
  bigtech: {
    'API Gateway': ['AWS APIGW', 'Amazon API Gateway + WAFv2'],
    'AI Gateway': ['OTel GenAI', 'OTel GenAI semantic-convention spans + in-house guard'],
    'CloudTrail': ['AWS', 'AWS CloudTrail (org trail)'],
    'K8s Audit': ['EKS', 'Amazon EKS audit log'],
    'DLP': ['Nightfall', 'Nightfall DLP (AI-aware)'],
    'EDR': ['CrowdStrike', 'CrowdStrike Falcon (EDR)'],
  },
  startup: {
    'Email Gateway': ['Google', 'Google Workspace: Gmail security'],
    'API Gateway': ['AWS APIGW', 'Amazon API Gateway (HTTP API)'],
    'AI Gateway': ['Helicone', 'Helicone LLM gateway logs'],
    'CloudTrail': ['GCP Audit', 'GCP Cloud Audit Logs'],
    'K8s Audit': ['GKE', 'Google Kubernetes Engine audit'],
    'WAF': ['Cloudflare', 'Cloudflare WAF (zone-level)'],
  },
  scaleup: {
    'API Gateway': ['Kong', 'Kong Gateway (multi-tenant)'],
    'AI Gateway': ['LiteLLM Guard', 'LiteLLM Guard — LLM telemetry + quotas'],
    'CloudTrail': ['AWS', 'AWS CloudTrail (control plane)'],
    'K8s Audit': ['EKS', 'Amazon EKS audit log'],
    'Email Gateway': ['Proofpoint', 'Proofpoint Email Security Gateway'],
  },
  mnc: {
    'Email Gateway': ['Microsoft', 'Defender for Office 365 (EOP + Safe Links)'],
    'EDR': ['CrowdStrike', 'CrowdStrike Falcon (EDR)'],
    'DLP': ['Purview', 'Microsoft Purview DLP + endpoint DLP'],
    'VPN Gateway': ['Palo Alto', 'GlobalProtect VPN gateway (regional clusters)'],
    'SIEM': ['Sentinel', 'Microsoft Sentinel (SOC)'],
  },
  legacy_ot: {
    'Email Gateway': ['EOP', 'Exchange Online Protection (basic)'],
    'EDR': ['Defender', 'Defender for Endpoint (legacy agents where supported)'],
    'SIEM': ['Splunk', 'Splunk Enterprise (OT collector)'],
    'WAF': ['F5', 'F5 BIG-IP ASM (legacy edge)'],
    'IDS/IPS': ['Snort', 'Snort IDS (SPAN from plant switches)'],
  },
}

/** Estate-aware product label. Authentic source always preserved. */
export function productLabelForEstate(source: string, estate: string | null | undefined): SourceProduct {
  const base = productFor(source)
  if (!estate) return base
  const override = ESTATE_PRODUCT[estate]?.[source]
  if (!override) return base
  return { ...base, vendor: override[0], product: override[1] }
}

/** sourceGroup: compact chip label for charts (authentic source is
 * the primary; the group only compactifies legends). */
export function sourceGroupFor(source: string): string {
  const p = productFor(source)
  return p.siem === 'sentinel' ? 'Microsoft' : p.siem === 'splunk' ? 'Splunk ecosystem' : p.vendor
}

/* ---------------- Splunk-style risk-based alerting score ---------------- */

const RISK_BASE: Record<Severity, number> = { Critical: 88, High: 72, Medium: 46, Low: 20, Info: 8 }

export interface RiskInput {
  severity: Severity
  confidence?: string
  intelVerdict?: string
  chain?: boolean
  assetRole?: string
}

export function riskScoreFor({ severity, confidence, intelVerdict, chain, assetRole }: RiskInput): number {
  let s = RISK_BASE[severity] + rr(-4, 6)
  if (confidence === 'High') s += 4
  else if (confidence === 'Low') s -= 8
  else if (confidence === 'Medium') s += 1
  if (intelVerdict && /malic|c2|phish|tor|ransom|harvest|scanner/i.test(intelVerdict)) s += 5
  if (chain) s += 6
  if (assetRole && /domain controller|file server|database|identity provider|control plane|DC\b/i.test(assetRole)) s += 5
  return Math.max(5, Math.min(99, Math.round(s)))
}

export function riskTone(score: number): string {
  if (score >= 80) return 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit'
  if (score >= 60) return 'border-sd-orange-btn/40 bg-sd-orange-btn/10 text-sd-orange-ink'
  if (score >= 35) return 'border-sd-sevhigh-btn-yellow/40 bg-sd-sevhigh-btn-yellow/10 text-sd-sevhigh'
  return 'border-sd-sec-dim/40 bg-sd-line text-sd-sec'
}

/* ---------------- Sentinel-style entity extraction ---------------- */

type EntityInput = {
  srcIP: string
  dstIP: string
  hostname: string
  username: string
  rawLog: string
  endpoint?: { files?: Array<{ path: string; sha256?: string }>; processTree?: Array<{ name: string; cmd: string; note?: string }> }
  file?: { name: string; sha256: string }
  email?: { from: string; subject: string }
  cloud?: { account?: string }
}

function domainFromLog(raw: string): string | null {
  for (const d of MALICIOUS_DOMAINS) if (raw.includes(d)) return d
  const m = /(?:https?:\/\/|hxxp:\/\/)([a-z0-9][a-z0-9.-]*\.(?:com|net|org|xyz|info|top|net))/i.exec(raw)
  return m ? m[1].toLowerCase() : null
}

export function entitiesForAlert(a: EntityInput): AlertEntity[] {
  const out: AlertEntity[] = []
  const seen = new Set<string>()
  const push = (type: AlertEntity['type'], value: string, role?: string, detail?: string) => {
    const key = `${type}:${value}`
    if (!value || seen.has(key) || out.length >= 9) return
    seen.add(key)
    out.push({ type, value, role, detail })
  }

  push('account', a.username, 'primary account')
  push('host', a.hostname, 'primary asset')
  const isIp = (v: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(v)
  if (isIp(a.srcIP)) push('ip', a.srcIP, 'source')
  if (a.dstIP && a.dstIP !== a.srcIP && isIp(a.dstIP)) push('ip', a.dstIP, 'target')

  const dom = domainFromLog(a.rawLog)
  if (dom) push('domain', dom, 'attacker infrastructure')

  const f = a.endpoint?.files?.[0]
  if (f) push('file', f.path, 'artifact', f.sha256 ? `sha256 ${f.sha256.slice(0, 16)}…` : undefined)
  else if (a.file) push('file', a.file.name, 'artifact', a.file.sha256 ? `sha256 ${a.file.sha256.slice(0, 16)}…` : undefined)

  const procs = a.endpoint?.processTree ?? []
  const leaf = procs.length ? procs[procs.length - 1] : undefined
  if (leaf) push('process', leaf.name, 'process', leaf.note ?? leaf.cmd?.slice(0, 60))

  if (a.email?.from) push('mailbox', a.email.from, 'sender')
  if (a.cloud?.account) push('cloud-account', a.cloud.account, 'cloud identity')

  return out
}

/* ---------------- real SPL / KQL hunt queries ---------------- */

// Pick the single most hunt-worthy value for this alert
function huntValue(a: EntityInput & { entities?: AlertEntity[] }): { v: string; kind: string } {
  const dom = domainFromLog(a.rawLog)
  if (dom) return { v: dom, kind: 'domain' }
  const isExternalSrc = !a.srcIP.startsWith('10.') && !a.srcIP.startsWith('192.168.') && !a.srcIP.startsWith('172.16')
  if (isExternalSrc) return { v: a.srcIP, kind: 'external IP' }
  const hash = a.endpoint?.files?.[0]?.sha256 ?? a.file?.sha256
  if (hash) return { v: hash, kind: 'file hash' }
  return { v: a.username, kind: 'account' }
}

export function huntQueriesFor(a: EntityInput & { source: string; category?: string; detectionRule?: string; entities?: AlertEntity[] }): HuntQuery[] {
  const cat = a.category ?? 'Network Security'
  const { v, kind } = huntValue(a)
  const u = a.username, h = a.hostname, src = a.srcIP
  const from = a.email?.from ?? `${u}@corp.example`
  const out: HuntQuery[] = []

  const splPivot: HuntQuery = {
    engine: 'Splunk SPL',
    label: `Pivot on ${kind} across the estate`,
    query: `(index=edr OR index=wineventlog OR index=network OR index=proxy OR index=dns OR index=o365 OR index=email) "${v}"\n| stats count by index, sourcetype, host, user\n| sort - count`,
    finds: `Every telemetry source that has seen this ${kind} in the retention window — the first pivot any SOC analyst runs to scope an indicator.`,
  }
  const kqlPivot: HuntQuery = {
    engine: 'Sentinel KQL',
    label: `Cross-table pivot for ${kind}`,
    query: `// Advanced Hunting — run per table, then union the results\nDeviceProcessEvents | where TimeGenerated > ago(24h) and ProcessCommandLine has "${v}"\nDeviceNetworkEvents | where TimeGenerated > ago(24h) and (RemoteUrl has "${v}" or RemoteIP == "${v}")\nEmailUrlInfo   | where TimeGenerated > ago(24h) and Url has "${v}"\nSigninLogs     | where TimeGenerated > ago(24h) and IPAddress == "${v}"`,
    finds: `Which Defender/Entra telemetry tables contain this ${kind} — Sentinel hunting works per-table, so scoping starts with the right tables.`,
  }

  switch (cat) {
    case 'Identity Security':
      out.push({
        engine: 'Splunk SPL',
        label: 'Failed logon pattern for the account',
        query: `index=o365 sourcetype=o365:management:activity workloads=AzureActiveDirectory UserId="${u}@corp.example" (Operation=UserLoginFailed OR Operation=UserLoggedIn)\n| stats count by IpAddress, City, _time\n| sort - count`,
        finds: 'Where and how often this identity has authenticated from — every source IP and geo, the classic impossible-travel check.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Sign-in anomaly sweep',
        query: `SigninLogs\n| where UserPrincipalName =~ "${u}@corp.example"\n| summarize attempts=count(), failures=countif(ResultType != 0), apps=dcount(AppDisplayName), locations=dcount(Location) by IPAddress, bin(TimeGenerated, 1h)\n| where failures > 5 or locations > 2`,
        finds: 'Bursty or multi-location authentication — the pattern behind password spray, MFA fatigue and token theft.',
      })
      break
    case 'Endpoint Security':
    case 'Persistence':
      out.push({
        engine: 'Splunk SPL',
        label: 'Process lineage on the endpoint',
        query: `index=edr sourcetype=ms:defender:endpoint host="${h}"\n| table _time, user, parent_process, process_name, process_command_line\n| sort - _time`,
        finds: 'What executed on this host and under which parent — read it bottom-up like a Defender process tree to spot the odd child.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Suspicious process + persistence sweep',
        query: `DeviceProcessEvents\n| where DeviceName =~ "${h}" and FileName in~ ("powershell.exe","cmd.exe","wscript.exe","rundll32.exe")\n| project TimeGenerated, AccountName, FileName, ProcessCommandLine, InitiatingProcessFileName\n| order by TimeGenerated desc\n// persistence:\nDeviceRegistryEvents | where DeviceName =~ "${h}" and RegistryKey has "\\\\Run"`,
        finds: 'Execution plus Run-key persistence on the same host — the duo that proves interactive hands-on-keyboard activity.',
      })
      break
    case 'Email Security':
      out.push({
        engine: 'Splunk SPL',
        label: 'Campaign recipient sweep',
        query: `index=email sourcetype=o365:message_trace sender_address="${from}"\n| stats count by recipient_address, subject, action\n| sort - count`,
        finds: 'Every mailbox that received this sender’s mail — the blast radius of a phishing or BEC wave.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Who clicked / who got the mail',
        query: `EmailEvents\n| where SenderFromAddress =~ "${from}"\n| project TimeGenerated, RecipientEmailAddress, Subject, DeliveryAction, DeliveryLocation, NetworkMessageId\n// who interacted:\nEmailPostDeliveryEvents | where NetworkMessageId in ((EmailEvents | where SenderFromAddress =~ "${from}" | project NetworkMessageId))`,
        finds: 'Delivery vs post-delivery actions — quarantine/remediation state and any user who opened or clicked.',
      })
      break
    case 'Cloud Security':
      out.push({
        engine: 'Splunk SPL',
        label: 'Cloud API activity review',
        query: `index=cloud sourcetype=aws:cloudtrail userIdentity.userName="${u}"\n| stats count by eventName, sourceIPAddress, awsRegion, useragent\n| sort - count`,
        finds: 'Which control-plane API calls this identity made and from where — bulk listing or unusual user-agents betray stolen keys.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Cloud control-plane hunt',
        query: `AWSCloudTrail\n| where UserIdentityUserName =~ "${u}" and TimeGenerated > ago(24h)\n| summarize calls=count() by EventName, SourceIPAddress, UserAgentTypeName, bin(TimeGenerated, 1h)\n| order by calls desc`,
        finds: 'API-call clustering by hour — privilege-escalation sequences show up as rare EventNames from one source IP.',
      })
      break
    case 'Data Security':
    case 'Insider Threat':
      out.push({
        engine: 'Splunk SPL',
        label: 'Egress volume by user & destination',
        query: `index=dlp sourcetype=purview:dlp user="${u}"\n| stats sum(bytes_out) as total_bytes, dc(destination) as destinations by user, destination\n| sort - total_bytes`,
        finds: 'Where this identity is moving data to and how much — volume outliers frame the exfiltration story.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Bulk-download activity',
        query: `OfficeActivity\n| where UserId =~ "${u}@corp.example" and TimeGenerated > ago(7d)\n| where Operation in~ ("FileDownloaded","DownloadItemCount","SyncDownloaded","FileCopiedToUSB")\n| summarize items=count(), bytes=sum(SourceFileSize) by bin(TimeGenerated, 1h), ClientIP\n| order by TimeGenerated desc`,
        finds: 'Download/sync bursts by hour — the behavioral baseline breach that UEBA alerts on.',
      })
      break
    case 'Web Security':
      out.push({
        engine: 'Splunk SPL',
        label: 'Web attack payload review',
        query: `index=web sourcetype=cloudflare:waf client_ip="${src}"\n| stats count by uri_path, uri_query, http_method, action\n| sort - count`,
        finds: 'Which endpoints this client probed and what the WAF did — repeat 401/403s indicate enumeration in progress.',
      }, {
        engine: 'Sentinel KQL',
        label: 'WAF block/allow review',
        query: `AzureDiagnostics\n| where Category == "ApplicationGatewayFirewallLog" and clientIp_s == "${src}"\n| summarize hits=count() by ruleId_s, action_s, details_message_s, bin(TimeGenerated, 10m)\n| order by hits desc`,
        finds: 'WAF rule hits per client — matched rule families reveal the attack toolkit (SQLi, XSS, scanners).',
      })
      break
    case 'Vulnerability':
      out.push({
        engine: 'Splunk SPL',
        label: 'Exposure review for the asset',
        query: `index=vuln sourcetype=tenable:sc:vuln host="${h}"\n| stats count by plugin_name, severity, exploit_available\n| sort - severity, - exploit_available`,
        finds: 'All findings on this host ranked by severity and exploit availability — exposure context for the alert.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Threat & vulnerability management',
        query: `DeviceTvmSoftwareVulnerabilities\n| where DeviceName =~ "${h}"\n| project DeviceName, CveId, VulnerabilitySeverityLevel, RecommendedSecurityUpdate, RecommendedSecurityUpdateId\n| order by VulnerabilitySeverityLevel asc`,
        finds: 'CVEs with recommended patches from Defender TVM — turn the alert into a concrete remediation ticket.',
      })
      break
    default: // Network Security
      out.push({
        engine: 'Splunk SPL',
        label: 'Connection pattern to/from the indicator',
        query: `index=network sourcetype=pan:threat (src_ip="${src}" OR dest_ip="${src}")\n| stats count by src_ip, dest_ip, dest_port, action, _time\n| sort - count`,
        finds: 'Direction, port spread and frequency of the traffic — beaconing shows as regular _time intervals to one dest.',
      }, {
        engine: 'Sentinel KQL',
        label: 'Beaconing detection',
        query: `CommonSecurityLog\n| where SourceIP == "${src}" or DestinationIP == "${src}"\n| summarize conns=count(), mins=dcount(TimeGenerated) by DestinationIP, DestinationPort, bin(TimeGenerated, 1h)\n| where conns > 20`,
        finds: 'Hourly connection clustering — low-jitter repeat counts are the statistical fingerprint of C2.',
      })
      break
  }
  out.push(splPivot, kqlPivot)
  return out
}
