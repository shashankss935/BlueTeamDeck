// ============================================================
// CyberRange SOC — v31 Interview Room: L2 PANEL BANK
// Tier 2 face-to-face panel. Anchored on the SOC Analyst
// Playbook's investigation scenarios (correlation, scoping,
// containment), the guide's advanced AD/case-study topics and
// real-world incident-responder interview questions.
// ============================================================

import type { BankQuestion } from './interview-bank'

export const L2_BANK: BankQuestion[] = [
  /* ---------------- investigation depth ---------------- */
  {
    id: 'l2-inv-001',
    level: 'L2',
    track: 'investigation',
    difficulty: 'basic',
    source: 'playbook',
    prompt: 'An alert shows PowerShell ran on a user’s machine with an unusual or encoded command line. Take me through your investigation.',
    goodAnswer:
      'Pull process creation events — 4688 or Sysmon 1 — and read the full command line: -enc or -EncodedCommand, ExecutionPolicy Bypass, hidden windows. Identify the parent process: PowerShell spawned by winword or excel screams macro-borne malware. Decode any Base64 with CyberChef and look for Invoke-WebRequest or hardcoded IPs. Then contain: EDR isolation to preserve memory forensics, kill the process tree, and enable script-block logging — 4104 — to prevent the next one.',
    rubric: ['4688', 'sysmon', 'command line', 'encoded', 'base64', 'cyberchef', 'parent', 'winword', 'isolate', 'edr'],
    probe: 'The decoded command downloads a second stage from an IP — what do you do with that IP?',
  },
  {
    id: 'l2-inv-002',
    level: 'L2',
    track: 'investigation',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'A workstation is sending a large volume of data to an unknown external IP. How do you confirm and scope data exfiltration?',
    goodAnswer:
      'Compare bytes in versus bytes out on the firewall logs — a massive outbound skew, ten gigabytes out and five megabytes in, is the primary indicator. Resolve the destination: cloud hosting providers are commonly abused as drop servers. Check the port — mass data over 53 or 123 means tunneling to evade proxies. Map the process making the connection via EDR correlation — legitimate updater or unknown binary. Then contain: isolate the host, egress-block the IP, kill the process, and audit what files were accessed for regulatory exposure.',
    rubric: ['bytes', 'outbound', 'skew', 'volume', 'destination', 'hosting', 'port', 'tunnel', 'process', 'isolate', 'block'],
  },
  {
    id: 'l2-inv-003',
    level: 'L2',
    track: 'investigation',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'One external IP is failing logins against many different user accounts — password spraying. How do you investigate it, and what is the critical question?',
    goodAnswer:
      'The pattern: static source IP, cycling TargetUserNames, 4625 failures. The critical question: did any single account succeed — cross-reference the IP against 4624 events. Profile the targets: active users, service accounts, or disabled accounts being guessed from a leaked roster. Identify the protocol under attack — O365 portal, legacy IMAP, or an exposed VPN gateway. Block the IP, force resets on weak or compromised accounts, and monitor authentication logs for 48 hours.',
    rubric: ['4625', '4624', 'succeeded', 'one ip', 'multiple', 'accounts', 'service', 'target', 'block', 'reset', 'monitor'],
  },
  {
    id: 'l2-inv-004',
    level: 'L2',
    track: 'investigation',
    difficulty: 'basic',
    source: 'playbook',
    prompt: 'Antivirus raised a malware detection on a user’s machine. It says it handled the file. What do you actually verify before closing that alert?',
    goodAnswer:
      'The exact action: quarantined or blocked, versus merely detected or alerted — detection alone means the malware is still running. Extract file name, path — Temp and Downloads are suspicious — and the SHA-256. Hunt the hash globally across the SIEM for other executions, and check VirusTotal for the family. Then look at what happened after the alert: did the file spawn a child process or make a network connection before being stopped? Active secondary execution means isolate immediately.',
    rubric: ['quarantined', 'blocked', 'detected', 'sha256', 'hash', 'virustotal', 'other machine', 'child', 'network', 'execute'],
  },
  {
    id: 'l2-inv-005',
    level: 'L2',
    track: 'investigation',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'Your SIEM shows a host connecting to a known malicious domain. How do you distinguish a user clicking a bad ad from an automated C2 callback?',
    goodAnswer:
      'Frequency analysis: a single request may be a user; a connection at exact regular intervals — every five minutes — is an automated beacon. Identify the local process holding the socket: svchost connecting out means injection. Check DNS logs for what the domain resolved to and which other internal hosts requested it — that scopes the campaign. Inspect the User-Agent under SSL inspection for botnet strings. Block the domain at DNS and firewall, then hunt persistence on the host.',
    rubric: ['frequency', 'beacon', 'interval', 'process', 'svchost', 'dns', 'other hosts', 'user agent', 'block', 'persistence'],
  },
  {
    id: 'l2-inv-006',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'DNS queries from one host are hitting many new, random-looking domains. Explain what you think is happening and how you confirm it.',
    goodAnswer:
      'A Domain Generation Algorithm: malware generates thousands of pseudo-random domains, only a few registered by the operator, to defeat static blocking. Confirm with entropy: human-readable names versus gibberish like qweiurty123894.biz. Look for NXDOMAIN spikes — response code 3 — where the malware guesses and mostly misses. For domains that do resolve, check WHOIS age: registered two hours ago is overwhelming. Correlate to the process generating the queries via EDR, block the parent domain at the recursive resolver, and clean the endpoint.',
    rubric: ['dga', 'entropy', 'random', 'nxdomain', 'response code 3', 'whois', 'age', 'registered', 'process', 'block'],
  },
  {
    id: 'l2-inv-007',
    level: 'L2',
    track: 'investigation',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'Your Linux jump host logs show multiple failed SSH logins. Walk me through reading those auth logs — and the one check that matters most.',
    goodAnswer:
      'Read /var/log/auth.log or syslog: high-frequency "Failed password for root" or "Invalid user" strings from one source. The check that matters most: filter for "Accepted password" or "Accepted publickey" from the attacking IP — an accepted login means compromise, everything else is noise. Profile the usernames: root, admin and test defaults are background internet scanning; valid employee names mean a targeted attack or a leaked roster. Then audit sshd_config: password auth should be disabled in favour of key-only, root login off.',
    rubric: ['auth.log', 'failed password', 'invalid user', 'accepted', 'publickey', 'compromise', 'username', 'targeted', 'sshd_config', 'key'],
  },
  {
    id: 'l2-inv-008',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'A new service was just installed on a server — event 7045. Why does that single event carry so much weight in an investigation?',
    goodAnswer:
      '7045 — a service was installed — is the classic PSexec and persistence fingerprint: attackers create services for remote execution and to survive reboots. Read the service name, binary path and start type: a service pointing to a path in Temp, an admin share like ADMIN$ dump, or a random executable name is malicious. Identify the installing account and correlate with 4624 logons just before — type 3 network logons from a workstation flag lateral movement. Isolate, remove the service, and hunt the origin account.',
    rubric: ['7045', 'service', 'psexec', 'persistence', 'binary path', 'temp', 'admin$', 'account', '4624', 'lateral'],
  },
  {
    id: 'l2-inv-009',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'You suspect C2 beaconing with jitter on an endpoint. Explain how beaconing with jitter works and how you would detect it despite the randomisation.',
    goodAnswer:
      'Malware checks in on a schedule — say every 60 seconds — but adds random jitter, plus or minus 20 percent, to defeat exact-threshold rules. Detect it statistically: bucket connections by destination and compute the inter-arrival time distribution; beaconing shows a tight, low-variance cluster even with jitter, unlike human browsing’s long-tail randomness. Add the confidence signals: low bytes per session, consistent session duration, and a destination that is a fresh domain. Stack by host-destination pair and rank by regularity.',
    rubric: ['beacon', 'interval', 'jitter', 'random', 'distribution', 'variance', 'inter-arrival', 'regular', 'stack', 'low bytes'],
  },
  {
    id: 'l2-inv-010',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'During an active investigation, logs from a critical server stop arriving — they are just missing. What does that mean and what do you do?',
    goodAnswer:
      'Missing logs are themselves an indicator: either infrastructure failure or an attacker clearing their trail. First rule out the benign: agent down, network issue, license cap. Check the endpoint itself — is the forwarder service running, are the log files growing? Then look for anti-forensics on that host: event-log service stopped, wevtutil clearing tracks, audit policy flipped. Treat it as hostile until proven otherwise: capture memory from that host before anything overwrites it, and pull whatever logs survive from adjacent sources — firewalls and proxies still saw the traffic.',
    rubric: ['missing', 'gap', 'forwarder', 'agent', 'stopped', 'anti-forensic', 'clear', 'memory', 'capture', 'adjacent', 'proxy'],
  },
  {
    id: 'l2-inv-011',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'How do you detect log tampering on a Windows host, and why is it a serious finding on its own?',
    goodAnswer:
      'The signatures: event 1102 — the audit log was cleared — plus gaps in sequence numbers, the event-log service stopped via 7040 or 104, audit policy changes under 4719, and wevtutil cl or Set-EventLog commands in process logs. It is serious because legitimate administrators almost never clear logs quietly — clearing is textbook attacker housekeeping before exfiltration or persistence. Escalate it as a standalone incident, preserve what remains, and image the host for forensics.',
    rubric: ['1102', 'cleared', 'gaps', 'sequence', 'wevtutil', 'audit policy', '4719', 'attacker', 'escalate', 'image'],
  },
  {
    id: 'l2-inv-012',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'The same malicious file hash appears on six different machines in one hour. Talk me through scoping and responding to that spread.',
    goodAnswer:
      'Same hash on many hosts means active propagation — a worm or a synchronized delivery campaign. Scope first: search the hash globally across EDR and SIEM, list every host with execution versus mere presence, and build the timeline of first appearance to find patient zero. Check whether executions correlate with a share, a login, or a delivery email. Contain as a set: isolate all infected hosts simultaneously, not one by one, or the worm reinfects. Eradicate, rotate any credentials used on those hosts, and only then recover.',
    rubric: ['hash', 'multiple', 'machines', 'scope', 'global', 'timeline', 'patient zero', 'simultaneous', 'isolate', 'reinfect', 'credential'],
  },

  /* ---------------- lateral movement ---------------- */
  {
    id: 'l2-lat-001',
    level: 'L2',
    track: 'lateral',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'Walk me through detecting lateral movement. Which techniques are most common, and which artifacts does each leave behind?',
    goodAnswer:
      'The common rails: RDP — network logon type 10, terminal-services logs; PSexec — 7045 service installs plus ADMIN$ share access; WMI — WMI-Activity operational logs, wmic command lines; WinRM — 4624 type 3 plus PowerShell remoting process creation. The shared tell: one workstation authenticating against many servers in a short window, and admin shares mounted where the user has no business. Strong answers pivot on 4624 logon type and destination-pair stacking, then verify with process lineage on the target.',
    rubric: ['rdp', 'type 10', 'psexec', '7045', 'wmi', 'winrm', '4624', 'type 3', 'one source', 'many', 'admin share', 'stack'],
  },
  {
    id: 'l2-lat-002',
    level: 'L2',
    track: 'lateral',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What is BloodHound, and what would its use look like from your side of the fence?',
    goodAnswer:
      'A tool that maps Active Directory’s users, privileges and trust paths into a visual graph, showing attackers the quickest route from a normal user to Domain Admin. From the defensive side: massive spikes in unusual AD queries — reconnaissance — and unapproved execution of SharpHound collection scripts, often via PowerShell. Response: treat it as pre-attack staging — find the account running it, check what it touched, and fix the exposure paths it found: over-privileged groups, stale ACLs, unconstrained delegation.',
    rubric: ['bloodhound', 'sharphound', 'graph', 'active directory', 'path', 'domain admin', 'recon', 'spike', 'query', 'privilege'],
  },
  {
    id: 'l2-lat-003',
    level: 'L2',
    track: 'lateral',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Pass-the-hash, pass-the-ticket, overpass-the-hash — differentiate them for me and tell me what each looks like in the logs.',
    goodAnswer:
      'Pass-the-hash: authenticate with a stolen NTLM hash directly — visible as 4624 type 3 NTLM logons from unusual sources, no Kerberos pre-auth. Pass-the-ticket: replay a stolen Kerberos ticket — 4769 or 4768 requests with odd ticket times or from hosts that never requested them; a golden ticket shows absurd lifetimes. Overpass-the-hash: convert a hash into a Kerberos ticket — a 4768 TGT request immediately following NTLM activity from the same host. The shared detection: authentication anomalies against the user’s baseline, plus LSASS access events — 4656 or Sysmon 10 — on the source host showing where the theft happened.',
    rubric: ['pass-the-hash', 'ntlm', '4624', 'type 3', 'pass-the-ticket', 'kerberos', '4769', 'golden', 'overpass', '4768', 'lsass', 'baseline'],
  },
  {
    id: 'l2-lat-004',
    level: 'L2',
    track: 'lateral',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'Users are getting MFA push notifications they never requested. What is happening, and walk me through your response.',
    goodAnswer:
      'MFA fatigue: the attacker already has the password and is spamming approvals hoping the annoyed user taps approve. Group the sign-in logs: clusters of MFA denied or timeout events for one user in minutes prove it — and prove the password is burned, since the primary factor succeeded. The critical check: did the last event flip from denied to approved? Contain: reset the password, block the source IP, clear outstanding pushes, then fix it structurally with number-matching or device-bound prompts.',
    rubric: ['mfa fatigue', 'push', 'password', 'burned', 'denied', 'approved', 'spam', 'reset', 'block', 'number matching'],
  },

  /* ---------------- ransomware & containment ---------------- */
  {
    id: 'l2-ran-001',
    level: 'L2',
    track: 'ransomware',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'WannaCry in 2017 — what happened technically, and what is the lesson you personally take onto every shift?',
    goodAnswer:
      'A global ransomware worm that self-replicated across networks by exploiting a flaw in legacy SMBv1 over port 445 — no user action needed. The lesson: watch internal firewalls for sudden massive spikes in 445 traffic — that is malware trying to spread — and know that legacy protocols are unpatched doors; segmentation between segments would have blunted it. Strong answers connect it to their own network: where would SMBv1 still be talking today?',
    rubric: ['wannacry', 'smbv1', '445', 'worm', 'self-replicat', 'spread', 'spike', 'internal', 'segment', 'legacy'],
  },
  {
    id: 'l2-ran-002',
    level: 'L2',
    track: 'ransomware',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Attackers weaponized a company’s own management tool to wipe two hundred thousand devices. What is your takeaway as a defender of that kind of "living off the land" event?',
    goodAnswer:
      'The Stryker-style lesson: legitimate IT tools — Intune, endpoint managers, deployment systems — are dual-use, and stolen admin credentials turn them into weapons of mass deletion. Monitoring must cover management-plane actions: mass remote wipe or configuration-change commands, unusual admin logins to management consoles, and new MDM enrolments. Strong answers add the control: break-glass accounts, phish-resistant MFA on management consoles, and alerting on bulk operations as a category.',
    rubric: ['intune', 'management', 'wipe', 'living off the land', 'admin', 'credential', 'bulk', 'console', 'mfa', 'monitor'],
  },
  {
    id: 'l2-ran-003',
    level: 'L2',
    track: 'ransomware',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'A vendor’s remote connection let ransomware spread into a manufacturing network. What does that teach you about third-party risk as an analyst?',
    goodAnswer:
      'The TCS-JLR lesson: third-party access is an unwatched door into your most critical environments. As an analyst: alert on vendor accounts touching production or critical segments, verify their access is time-boxed and least-privilege, and push for network segregation so a vendor VLAN cannot reach manufacturing lines. Strong answers operationalize it — what rule would you write today to watch vendor accounts?',
    rubric: ['third party', 'vendor', 'ransomware', 'spread', 'segregation', 'production', 'critical', 'least privilege', 'time-box', 'monitor'],
  },
  {
    id: 'l2-ran-004',
    level: 'L2',
    track: 'ransomware',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'You are the Tier 2 owning an active ransomware incident. Talk me through your containment strategy — including the decisions that are genuinely hard.',
    goodAnswer:
      'Immediate network isolation of infected hosts to stop lateral encryption — but coordinate: isolate in waves mapped to spread direction, and keep one infected machine powered on for forensics. Check shadow copies: vssadmin delete in command-line logs tells you restore points are gone. The hard decisions: taking business-critical systems offline — production lines, checkout systems — which is a business call you escalate with clear impact framing; whether to pull the plug on a server still encrypting; and notifying legal and compliance early because regulatory clocks — GDPR’s 72 hours — start at awareness. Never pay: it funds the next attack and does not guarantee keys.',
    rubric: ['isolate', 'segment', 'forensics', 'preserve', 'vssadmin', 'shadow', 'business decision', 'escalate', 'legal', 'gdpr', '72 hours', 'never pay'],
  },
  {
    id: 'l2-ran-005',
    level: 'L2',
    track: 'ransomware',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Hard call: the CEO’s laptop is showing C2 beaconing during the board meeting, and isolating it kills their presentation. What do you do?',
    goodAnswer:
      'Contain anyway — politely and fast: the business impact of a compromised executive account dwarfs one presentation. Do it surgically: block the C2 destination at the egress firewall first — that severs the channel without touching the CEO — then have a prepared script: walk in or call with the facts, isolate the endpoint, offer a loaner. Document the decision and timing. Strong answers show they can hold the technical line while managing the human moment — and never quietly wait it out.',
    rubric: ['contain', 'block', 'c2', 'egress', 'firewall', 'business impact', 'communicate', 'loaner', 'document', 'escalate'],
  },

  /* ---------------- cloud & identity ---------------- */
  {
    id: 'l2-cloud-006',
    level: 'L2',
    track: 'cloud',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Before the deep cases: what is actually DIFFERENT about investigating an identity in the cloud versus on-prem AD — and which log do you open first?',
    goodAnswer:
      'The perimeter moved: identity IS the perimeter — there is no host artifact by default, everything is API and log based, and telemetry must be deliberately switched on (shared responsibility). First stop: the Entra ID sign-in log — success or failure, MFA result, source IP and geo, device compliance, client app, and the conditional-access verdict for each attempt. Then the audit log for what the identity changed. Strong answers name the log, not the concept — and say the on-prem instinct of “pull the box” simply does not exist here.',
    rubric: ['identity', 'perimeter', 'sign-in', 'log', 'mfa', 'ip', 'geo', 'device', 'conditional', 'audit', 'api', 'telemetry'],
  },
  {
    id: 'l2-cloud-001',
    level: 'L2',
    track: 'cloud',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'A cloud login anomaly fires: sign-in from a country the user has never visited. How does cloud investigation differ from on-prem?',
    goodAnswer:
      'Same bones, different telemetry: query the sign-in logs — SigninLogs in Sentinel — for location, IP, ASN, device ID and the MFA result; impossible travel here means session theft or token replay, since MFA may have been satisfied by the thief. Check what the session did: audit logs for mail-rule creation — a hidden forwarding rule is the classic persistence — mass file downloads, and consent grants to new OAuth apps. Contain: revoke refresh tokens, force re-authentication, and reset credentials. Strong answers name the log sources, not just concepts.',
    rubric: ['signinlogs', 'location', 'impossible travel', 'token', 'session', 'audit', 'mail rule', 'forwarding', 'oauth', 'revoke', 'consent'],
  },
  {
    id: 'l2-cloud-002',
    level: 'L2',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A user "consented" to a third-party OAuth app they do not remember approving. Why is illicit consent grant dangerous, and how do you hunt for it?',
    goodAnswer:
      'The granted OAuth app receives a long-lived token — it reads mail, files, sends as the user — without needing the password and often bypassing conditional access. Hunt: enumerate app consents and permissions in the audit logs — consent grants with mail.read, files.readwrite.all or send-as scopes, publisher unverified, newly registered app IDs. Check what the app actually did via the unified audit log. Revoke the grant, disable the app tenant-wide, and prevent it with an admin-consent workflow for high-risk scopes. Strong answers note it is persistence that survives password resets.',
    rubric: ['oauth', 'consent', 'token', 'permission', 'mail.read', 'unverified', 'audit', 'revoke', 'disable', 'admin consent', 'persistence'],
  },
  {
    id: 'l2-cloud-003',
    level: 'L2',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'You suspect a compromised cloud admin account. Walk me through the investigation using only cloud audit logs.',
    goodAnswer:
      'Start with CloudTrail or Azure Activity Log — every API call with who, what, when and from where. Pivot on the suspect identity: look for impossible AWS regions from one identity, assume-role chains into production, new access keys or IAM users created — persistence — security-group or bucket-policy changes opening egress, and unusual GetSecrets or snapshot operations staging data. Scope keys: enumerate created credentials and revoke them all. Contain by downgrading the role, not deleting the account — preserve the evidence — and rotate everything that identity touched.',
    rubric: ['cloudtrail', 'activity log', 'api', 'assume role', 'access key', 'iam', 'create', 'persist', 'revoke', 'rotate', 'region', 'preserve'],
  },
  {
    id: 'l2-cloud-004',
    level: 'L2',
    track: 'cloud',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'A VPN account shows failed logins then a success, and now that tunnel is live. What do you watch for in the next hour?',
    goodAnswer:
      'The VPN breach gives the attacker an internal IP — now watch for lateral movement: which internal servers that assigned IP touches first, SMB, RDP or admin-share access, and any authentication from the VPN IP against sensitive systems. Check the geography and ASN of the successful login against the user’s norm, and whether MFA was satisfied or bypassed — a new rogue device registered just prior is the bypass signature. Contain: suspend the VPN profile, terminate active sessions, rotate credentials, then audit what the session reached.',
    rubric: ['vpn', 'internal ip', 'lateral', 'first', 'server', 'smb', 'rdp', 'mfa', 'bypass', 'device', 'suspend', 'session'],
  },

  /* ---------------- forensics & artifacts ---------------- */
  {
    id: 'l2-for-001',
    level: 'L2',
    track: 'forensics',
    difficulty: 'basic',
    source: 'field',
    prompt: 'You arrive at a possibly compromised machine. What is the order of volatility, and how does it change what you do first?',
    goodAnswer:
      'Registers and RAM first, then disk, then backups and archives — the fleeting disappears as you watch. It changes your first move: if the malware is fileless or memory-resident, EDR isolation that keeps the machine running preserves the evidence, while pulling the power destroys it. So: capture memory before rebooting or reimaging, collect volatile artifacts — network connections, running processes, logged-in users — then disk. Strong answers tie isolation mode to evidence: isolate from the network, not shut down.',
    rubric: ['volatility', 'memory', 'ram', 'register', 'disk', 'capture first', 'isolate', 'not shutdown', 'process', 'connection'],
  },
  {
    id: 'l2-for-002',
    level: 'L2',
    track: 'forensics',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A user denies ever running a suspicious binary, but the hash appeared on their machine. Which Windows artifacts prove execution either way?',
    goodAnswer:
      'Prefetch — recorded program executions, with run counts and last times. Amcache — application inventory with paths and hashes. Shimcache — execution-adjacent trace order. Sysmon 1 and event 4688 process-creation events with full lineage. The user-assist key and the SRUM database for execution volume. LNK files and jump lists showing file interaction. Strong answers cross-confirm two independent artifacts — a hash in Amcache plus a Prefetch record plus a 4688 makes denial unsustainable — and know Shimcache alone proves presence, not execution.',
    rubric: ['prefetch', 'amcache', 'shimcache', 'sysmon', '4688', 'process', 'execution', 'lnk', 'jump list', 'corroborate', 'presence'],
  },
  {
    id: 'l2-for-003',
    level: 'L2',
    track: 'forensics',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What is chain of custody, and why should an incident responder care about it mid-incident, not just in court?',
    goodAnswer:
      'Chain of custody is the documented, unbroken record of who handled each piece of evidence, when, and how it was stored and transferred — hashes at collection, sealed storage, logged access. You care mid-incident because the moment evidence might matter — dismissal disputes, insurance, litigation, regulator — sloppy handling makes it inadmissible or, worse, lets the defense argue tampering. Practically: hash at capture, log every touch, keep originals write-blocked, work on copies.',
    rubric: ['chain of custody', 'document', 'hash', 'who', 'when', 'transfer', 'store', 'admissible', 'tamper', 'copy', 'original'],
  },
  {
    id: 'l2-for-004',
    level: 'L2',
    track: 'forensics',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'Talk me through building the timeline for a multi-host incident. What is your method, and where do timelines usually go wrong?',
    goodAnswer:
      'Collect every timestamped artifact from every host — event logs, Sysmon, Prefetch, AV, firewall, proxy, DNS — normalize them all to UTC, and merge into one super-timeline with tools like Plaso. Anchor the known points: first alert, first malicious process, first lateral hop — then fill backwards to patient zero and forwards to full scope. Where it goes wrong: time-zone drift between sources, clocks out of sync, and confusing operator response actions with attacker actions. Strong answers mark causality explicitly — this event caused that one.',
    rubric: ['timeline', 'utc', 'normalize', 'merge', 'plaso', 'super-timeline', 'patient zero', 'first', 'clock', 'sync', 'correlate'],
  },

  /* ---------------- detection queries ---------------- */
  {
    id: 'l2-qry-006',
    level: 'L2',
    track: 'queries',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Warm-up before the KQL: what are the pieces of a usable detection query — and what separates a query that works from one that drowns the queue in noise?',
    goodAnswer:
      'The pieces: a precise log source, a time window, the exact behavior filtered down to its fields — event ID, process name, parameter pattern — and a threshold or condition that separates signal from background. What separates working from noise: testing against historical data before shipping — would it have caught the real incident, how many false positives a day does it cost — and every added condition trades sensitivity for precision, which is a blind-spot decision, not a free win. Strong answers talk about the false-positive budget, not just the syntax.',
    rubric: ['log source', 'time', 'filter', 'field', 'event id', 'threshold', 'condition', 'noise', 'false positive', 'historical', 'blind'],
  },
  {
    id: 'l2-qry-001',
    level: 'L2',
    track: 'queries',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'Write me — in words or in KQL — a query to detect a brute-force attack against Windows accounts.',
    goodAnswer:
      'Aggregate failed logons by source and target over a short window: SecurityEvent where EventID == 4625, summarize the count by IpAddress and Account in five-minute bins, where the count is at least ten. The reasoning: ten-plus failures from one IP in five minutes is inhuman — automated guessing. Strong answers add the follow-up pivot: search 4624 successes for the same IP, and mention distinct-count for spray detection — one IP, many accounts — versus many attempts on one account.',
    rubric: ['4625', 'count', 'ip', 'account', 'bin', '5 minutes', 'threshold', 'ten', 'summarize', '4624'],
  },
  {
    id: 'l2-qry-002',
    level: 'L2',
    track: 'queries',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'You need to measure the blast radius of a phishing campaign. What does your message-trace query look like?',
    goodAnswer:
      'Search the email gateway or EmailEvents by the attacker’s sender domain, sender IP and the exact subject line — each is an independent key — and project timestamp, recipient and URL. The goal is every internal recipient who received the lure, then split them: who clicked, who submitted, who never opened. Feed clickers into the next query: sign-ins and downloads from those mailboxes. Strong answers export the recipient list for purge and credential-reset decisions.',
    rubric: ['email events', 'sender', 'domain', 'subject', 'recipient', 'trace', 'who clicked', 'url', 'purge', 'reset'],
  },
  {
    id: 'l2-qry-003',
    level: 'L2',
    track: 'queries',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'Write a query approach to find the biggest outbound data transfers in your environment, and tell me how you would tune out the noise.',
    goodAnswer:
      'Sum outbound bytes per source-destination pair — firewall or CommonSecurityLog, direction outbound, summarize sum of sent bytes by source and destination, top ten descending. Tuning: allowlist the known-heavy legitimate destinations — backup repositories, CDN uploads, sanctioned cloud sync — per-asset baselines rather than global thresholds, and compare against bytes-in to find the skew. Strong answers alert on the ratio plus the destination novelty, not raw volume alone.',
    rubric: ['outbound', 'sum', 'bytes', 'source', 'destination', 'top', 'allowlist', 'baseline', 'ratio', 'skew', 'novel'],
  },
  {
    id: 'l2-qry-004',
    level: 'L2',
    track: 'queries',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A rule you wrote yesterday is firing forty times a day and every one is a false positive. What is your process for fixing it?',
    goodAnswer:
      'First, measure: confirm the FP rate and group the alerts — forty hits from three root causes is three fixes. For each cause decide: add context filters — asset type, user group, business hours — raise the threshold, or suppress with an expiry date so the suppression is revisited, never forever. Verify against known-true historical incidents so tuning does not blind the rule. Version the change and document why, and set a review date. Strong answers refuse the binary "keep or kill" — they iterate, and they track whether the tuned rule would still have caught the last real incident.',
    rubric: ['false positive', 'measure', 'group', 'root cause', 'filter', 'context', 'threshold', 'suppress', 'expiry', 'verify', 'history', 'document'],
  },

  /* ---------------- reporting & comms ---------------- */
  {
    id: 'l2-com-005',
    level: 'L2',
    track: 'comms',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Start simple: an incident is one hour old. Who have you updated so far — and what does your update actually contain?',
    goodAnswer:
      'Two audiences first: the incident lead or commander — so the response stays coordinated — and the affected business owner, in plain language. The update contains: current status in one line, what is CONFIRMED versus what is still suspected, actions in flight and who owns them, what you need from them — a decision, access, a contact — and when the next update lands. No jargon, no speculation dressed as fact. Strong answers keep the same structure every time, so readers can diff one update against the last.',
    rubric: ['lead', 'commander', 'business', 'owner', 'status', 'confirmed', 'suspected', 'action', 'need', 'next update', 'plain'],
  },
  {
    id: 'l2-com-001',
    level: 'L2',
    track: 'comms',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'You are ninety minutes into an active incident. Leadership wants a status update. Give me the structure you would send — right now, out loud.',
    goodAnswer:
      'Five lines: what we know — the confirmed facts only; what we have done — containment so far; what we are doing next and who is on it; the impact in business terms — systems, users, data; and when the next update comes — hold to that cadence. No speculation, no blame, no jargon. Strong answers commit to a rhythm — every hour or at every material change — because silence breeds imagination.',
    rubric: ['what we know', 'done', 'next', 'impact', 'business', 'next update', 'cadence', 'facts', 'no speculation', 'hour'],
  },
  {
    id: 'l2-com-002',
    level: 'L2',
    track: 'comms',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'You are escalating an incident to Tier 3. What belongs in that escalation, and what makes an escalation useless?',
    goodAnswer:
      'The essentials: severity with the business impact, the confirmed timeline with UTC timestamps, the entities involved — hosts, accounts, hashes, IPs — what has been checked and ruled out, containment actions already taken, and the specific ask: approval, expertise, or takeover. Useless escalations are a raw alert link with "please advise", speculation presented as fact, or actions taken but not documented — the next analyst re-does everything. Strong answers write for a reader joining cold.',
    rubric: ['severity', 'impact', 'timeline', 'timestamp', 'entities', 'hash', 'ip', 'ruled out', 'containment', 'ask', 'specific', 'handover'],
  },
  {
    id: 'l2-com-003',
    level: 'L2',
    track: 'comms',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Tell me about the worst incident you have worked — real or simulated — and what your actual role in it was.',
    goodAnswer:
      'A specific incident, told with structure: the initial signal, what they personally did — the queries run, the calls made, the containment pushed — what went wrong, and what they changed afterwards. The panel is listening for honest ownership: "I was the one who..." beats "we did...". Strong answers end with the durable lesson — a control, a query, a process that exists because of that night.',
    rubric: ['specific', 'signal', 'my role', 'personally', 'query', 'containment', 'wrong', 'changed', 'lesson', 'honest'],
  },
  {
    id: 'l2-inv-013',
    level: 'L2',
    track: 'investigation',
    difficulty: 'basic',
    source: 'playbook',
    prompt:
      'You inherit an open case: three days of notes, no timeline, no scope list, the original analyst off sick. What are your first two actions on the bench, and why those two?',
    goodAnswer:
      'Two living documents, built before anything else: the timeline first — every artifact and note sorted chronologically so the story of the case becomes visible and the gaps and contradictions jump out; then the scope list — every host, account, domain and IP the case has touched, each marked confirmed-compromised, suspicious, or cleared. Why those two: the timeline shows you what actually happened and what nobody has answered yet; the scope list stops you re-investigating the same host twice, tells you what is still unexplained, and is exactly what you hand to the next person. Strong answers treat both as maintained case infrastructure, not paperwork — updated as evidence lands, not reconstructed from memory at handover.',
    rubric: ['timeline', 'chronological', 'gap', 'scope', 'host', 'account', 'indicator', 'confirmed', 'cleared', 'maintain', 'handover'],
    probe: 'Your timeline shows a two-hour gap with zero events on a host everyone assumed was clean. What do you do with that?',
  },
  {
    id: 'l2-lat-005',
    level: 'L2',
    track: 'lateral',
    difficulty: 'basic',
    source: 'playbook',
    prompt:
      'Define lateral movement for me — and name the Windows log sources that give you the cleanest first picture of it across an estate.',
    goodAnswer:
      'Lateral movement is an attacker using one compromised identity or host to reach others — workstation to server, server to server — over remote-execution and remote-access mechanisms: PsExec-style service installs, WMI, WinRM, RDP, scheduled tasks. The cleanest first picture in a Windows estate: Security 4624 with logon Type 3 (network logon) and Type 10 (remote interactive) correlated across hosts — one account suddenly authenticating onto many hosts it never touched before is the signature — plus 4688 process creation for what ran on arrival, and 7045 service installs for PsExec-family tooling. Strong answers name at least two mechanisms AND the specific event IDs, because the log sources are what make the detection real.',
    rubric: ['lateral', 'credential', 'remote', 'psexec', 'wmi', 'winrm', 'rdp', '4624', 'type 3', '4688', '7045', 'account'],
  },

  /* ---------------- v39: field-tested additions ---------------- */
  {
    id: 'l2-inv-014',
    level: 'L2',
    track: 'investigation',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'A colleague says they suspect a Golden Ticket in the environment. What does that actually mean technically — how would you confirm or dismiss it, and if it is real, what does remediation look like?',
    goodAnswer:
      'A Golden Ticket is a forged TGT signed with the KRBTGT account’s NTLM hash — the attacker owns domain-wide identity: any user, any group, any lifetime they want. Confirming: look for anomalies in 4768/4769 traffic — tickets with absurd lifetimes, usernames that do not exist, missing pre-auth patterns; correlate 4624 type 3 logons whose claims do not match the account’s real group memberships; and pivot on the source that showed credential dumping on the KRBTGT hash — Mimikatz DCSync or lsass access is the usual origin. Remediation is specific and famously painful: reset the KRBTGT password TWICE — the old hash validates existing tickets, so one reset is not enough — from a clean machine, well outside business hours, because the second reset breaks every legitimate ticket too. Strong answers also close the original entry vector: a KRBTGT reset without removing the foothold just re-runs the clock.',
    rubric: ['krbtgt', 'tgt', 'forge', '4768', '4769', 'lifetime', 'mimikatz', 'reset', 'twice', 'ticket', 'foothold'],
    probe: 'You reset KRBTGT twice and the beacons stop. Why is the case still open — what have you not proven yet?',
  },
  {
    id: 'l2-inv-015',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Living-off-the-land: an attacker does everything with certutil, bitsadmin and mshta — binaries that belong on the machine. Talk me through how you investigate that, and how you separate abuse from normal admin work.',
    goodAnswer:
      'The binaries are trusted, so the signal moves to CONTEXT: process lineage — Sysmon 1 — certutil born from winword or from a user shell is a different animal than certutil from a packaging script; command lines — certutil with -urlcache -f downloading from an IP is exfiltration or dropper behavior, full stop; network correlation — Sysmon 3 — what did the process fetch, from where, and did anything else on the estate touch that infrastructure. Separating abuse from admin: baseline the tool’s normal parents, arguments and destinations per environment — the delta IS the detection; check script-block logging 4104 for the surrounding automation; and weigh frequency — one download from a CDN versus beacon-like pulls. Strong answers accept the hard truth: you cannot block these binaries everywhere, so the detection is on behavior — lineage, arguments, destinations — and they say so.',
    rubric: ['certutil', 'bitsadmin', 'mshta', 'lineage', 'parent', 'command line', 'sysmon', 'baseline', 'delta', 'behavior', '4104'],
    probe: 'The same certutil pattern appears on three hosts, always from the same service account. Legit deployment tool or intruder — how do you decide?',
  },
  {
    id: 'l2-lat-006',
    level: 'L2',
    track: 'lateral',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Explain DCSync to me — what the attacker actually does — and then walk me through detecting it in the logs.',
    goodAnswer:
      'DCSync is abusing the Directory Replication Service: the attacker issues a replication request — MS-DRSR — to a domain controller as if they WERE a domain controller, and the DC hands over every hash in the directory, including KRBTGT. The tell is authorization: replication rights — Replicating Directory Changes and its domain-wide variant — belong to DCs and a handful of admins, so the detection is 4662 on the domain controller with ObjectServer DS and the replication GUIDs, from an account or host that is NOT a DC; pair it with 4624 type 3 to the DC from a workstation — workstations do not replicate — and with 4648 explicit-credential events to the DC. Strong answers name Mimikatz as the classic client, mention that a NEW grant of replication rights — 5136 and ACL changes — is the setup stage to catch, and know the cure if it fired: KRBTGT reset twice, because DCSync is usually the gateway to a Golden Ticket.',
    rubric: ['dcsync', 'replication', 'drsr', '4662', 'domain controller', 'krbtgt', '4624', 'workstation', '5136', 'mimikatz', 'golden ticket'],
    probe: '4662 shows replication from a host that turns out to be a retired DC still online. Real threat or false positive — and what do you do with the host either way?',
  },
  {
    id: 'l2-ran-006',
    level: 'L2',
    track: 'ransomware',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Ransomware has a preparation phase before a single file encrypts. Talk me through the pre-encryption tells, in order, and what you do the moment you see them.',
    goodAnswer:
      'The preparation trail is loud if you watch for it: credential theft and privilege escalation first — lsass access, new Domain Admins; then defense preparation — vssadmin delete shadows or wmic shadowcopy delete — event 4104 and Sysmon process events, security tool services stopped, backups unmounted or their jobs killed; then staging — massive file reads on file shares, archive or rare executables dropped, new services with.bat or.exe payloads pushed to many hosts; the classic last tell is mass file RENAMES starting on one share. The moment any of it shows: isolate the affected hosts immediately — seconds matter more than certainty at this stage — freeze what you can of backups, page the incident commander, and start the reach map of what else holds those shares. Strong answers know the order matters operationally: shadow-copy deletion with no visible backup job is the single highest-signal artifact in the whole chain.',
    rubric: ['shadow', 'vssadmin', '4104', 'backup', 'service', 'staging', 'rename', 'share', 'isolate', 'page', 'reach'],
    probe: 'You catch shadow-copy deletion on one file server, nothing else yet. Isolate one host or pull the subnet — argue your call.',
  },
  {
    id: 'l2-qry-005',
    level: 'L2',
    track: 'queries',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Write me — in words or in KQL — the detection for Kerberoasting, and tell me what it will miss.',
    goodAnswer:
      'The mechanics: the attacker requests TGS tickets for SPNs — service principal names — to crack their hashes offline. The detection lives on the domain controller 4769 events: one ACCOUNT requesting TGS tickets for MANY distinct SPNs in a short window — the count is the signal, humans request a handful; the sharper cut is EncryptionType 0x17 — RC4 — requested by modern systems that normally negotiate AES, because tools default to RC4 for crackability. In KQL shape: SecurityEvent | where EventID == 4769 | where TicketEncryptionType == "0x17" | summarize SPNCount=dcount(ServiceName), FirstRequest=min(TimeGenerated), LastRequest=max(TimeGenerated) by Account | where SPNCount > 10. What it misses: slow-and-low roasting spread over days — so add a 24-48h rolling window per account; AES-roasting tools; and service accounts whose legitimate apps DO request dozens of SPNs — baseline those first or the rule drowns. Strong answers state both the query AND the misses unprompted.',
    rubric: ['4769', 'tgs', 'spn', 'rc4', '0x17', 'dcount', 'summarize', 'window', 'aes', 'baseline', 'miss'],
    probe: 'Your rule fires on a monitoring platform every Monday at 06:00. Tune it — without blinding it to a real roast on a Monday at 06:00.',
  },
  {
    id: 'l2-cloud-005',
    level: 'L2',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Adversary-in-the-middle phishing: the user completed MFA and the attacker walked away with a session token. Walk me through the investigation and the immediate containment, in order.',
    goodAnswer:
      'First the containment order, because tokens beat passwords: revoke ALL sessions and refresh tokens for the account — sign-in logs show the sessions, Entra ID revokes them; force password reset — the attacker has MFA-satisfied access but usually not the factor itself; kill the OAuth grants and inbox rules they created in the window they held the session. Then the investigation: sign-in logs — the AiTM session shows a datacenter IP, unfamiliar user agent and device state RIGHT AFTER the legitimate one, same user, seconds apart; the phishing domain in proxy logs and mail trace — who else clicked it; and the post-auth actions — mail reads, consent grants, files touched. Strong answers name the systemic fixes: phishing-resistant factors — FIDO2 — conditional access with device compliance, token protection where available, and the honest note that password resets alone do NOT evict a stolen token — revocation is the move.',
    rubric: ['token', 'session', 'revoke', 'reset', 'oauth', 'inbox rule', 'sign-in', 'datacenter', 'aitm', 'fido2', 'conditional access'],
    probe: 'You revoked everything, and thirty minutes later the same datacenter IP is back with a fresh session. What did you miss?',
  },
  {
    id: 'l2-com-004',
    level: 'L2',
    track: 'comms',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'Your incident just became a reportable data breach. Talk me through the notification track — who gets told, by when, and what the analyst owes that process.',
    goodAnswer:
      'The track: Legal owns regulatory notification — GDPR gives 72 hours to the supervisory authority from awareness, with content: nature of the breach, categories and approximate numbers of data subjects and records, DPO contact, likely consequences, measures taken; HR and PR own employee and customer communication; leadership owns clients and partners per contract. The analyst’s debt to that machine: FACTS with timestamps — what data categories the affected accounts could reach, evidence-backed first-compromise time, the window of exposure, what was contained when — because legal drafts from your timeline and a wrong hour changes the story they file. Strong answers hold the discipline: never speculate on counts in writing, mark estimates as estimates, and route everything through the incident commander — one voice leaves the room.',
    rubric: ['gdpr', '72', 'legal', 'notification', 'data subject', 'timeline', 'window', 'estimate', 'incident commander', 'regulator'],
    probe: 'Leadership wants to say "no data was accessed" and you cannot prove that yet. What do you write instead?',
  },
  {
    id: 'l2-2026-001',
    level: 'L2',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A user insists they typed a login code into a genuine Microsoft sign-in page for a Teams invite and never gave away their password — yet an attacker gained mailbox access and registered a device via Microsoft Authentication Broker. Explain device-code phishing (Storm-2372 / EvilTokens) and the complete eviction sequence.',
    goodAnswer:
      'In device-code phishing the attacker starts the OAuth device authorization flow, sends the code to the victim via T1566.002, and patiently polls; the victim authenticates on the real Microsoft page with real MFA, and Entra ID issues the tokens to the attacker’s poller. Dynamic code generation (EvilTokens) defeats the 15-minute expiry, and Entra sign-in errorCode 50199 bursts serve as campaign telemetry. Eviction must run: revokeSignInSessions / revoke refresh tokens, DELETE the attacker-registered Authentication Broker device (its Primary Refresh Token survives both revocation and password resets), reset credentials, purge inbox rules and OAuth grants, verify zero post-revocation access, and block device-code flow via Conditional Access where unneeded.',
    rubric: ['device-code', '50199', 'broker', 'prt', 'device', 'delete', 'revoke', 't1566.002', 'conditional access', 'polling', 'password'],
    probe: 'You revoked the user sessions and reset their password, yet access resumed four hours later. Which object did you miss?',
  },
  {
    id: 'l2-2026-002',
    level: 'L2',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Modeled on the Salesloft Drift breach: a trusted third-party SaaS integration’s stolen OAuth token is used for bulk SOQL exports from Salesforce with zero user login anomalies. Walk through how you detect the pivot downstream into cloud data stores and contain it correctly.',
    goodAnswer:
      'Because valid integration trust is abused, human sign-in alerts stay quiet. Detection hinges on integration-identity baselines — sudden bulk, filter-rich API/SOQL exports outside the connector’s normal schedule or row count — followed by secret-pattern hunting in exported records (AWS AKIA keys, Snowflake creds, tokens, connection strings) joined to downstream CloudTrail, GuardDuty, and warehouse audit logs across weeks. Remember FBI IC3 guidance: changing user passwords does NOT revoke OAuth grants. Containment: disable the service principal/integration, revoke all delegated and application OAuth grants explicitly, revoke active tokens, rotate EVERY secret stored inside exported records, audit by appId, and enforce least-privilege scopes plus periodic drift review.',
    rubric: ['oauth', 'integration', 'soql', 'bulk', 'akia', 'snowflake', 'grant', 'revoke', 'password', 'cloudtrail', 'service principal', 'app'],
    probe: 'Which AWS IAM mechanism kills already-issued temporary STS role sessions immediately if an AKIA key was used to assume roles?',
  },
  {
    id: 'l2-2026-003',
    level: 'L2',
    track: 'forensics',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'An EDR sensor suddenly goes blind on a database server, and disk triage finds an obscure signed vendor driver dropped right before ransomware staging (BYOVD). How do you confirm kernel-level defense impairment (T1685) and investigate across the missing EDR window?',
    goodAnswer:
      'BYOVD abuses a legitimate, validly signed but vulnerable kernel driver (e.g. arbitrary kernel read/write or process termination) to kill EDR agents/callbacks — mapped under Defense Impairment (TA0112) / T1685 (replacing retired T1562). Confirm via System Event 7045 / Security 4697 driver service installs, Sysmon Event 6 (driver loaded + signature/hash against LOLDrivers), PnP/SCM logs, and raw memory acquisition (comparing loaded kernel modules and callbacks before reboot). Reconstruct the EDR-blind window from independent adjacent telemetry: firewall/netflow/proxy, DC auth logs (4624/4769/4662), backup/VSS logs, and disk artifacts (Amcache, Prefetch on clients, SRUM, USN journal).',
    rubric: ['byovd', 'driver', 'signed', 'loldrivers', 't1685', '7045', 'sysmon', 'eid 6', 'memory', 'adjacent', 'srum', 'amcache'],
    probe: 'Why does checking Authenticode signature validity alone miss BYOVD entirely?',
  },
  {
    id: 'l2-2026-004',
    level: 'L2',
    track: 'investigation',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A CI workflow triggered by pull_request_target checks out an external PR head branch, and minutes later a self-hosted runner opens SMB connections internally and sends a registry token to a paste site. Walk me through T1677 Poisoned Pipeline Execution scoping and remediation.',
    goodAnswer:
      'pull_request_target executes in the privileged base-repo context WITH repository secrets available — checking out untrusted PR head code grants attackers immediate secret read and code execution inside the corporate LAN via the self-hosted runner beachhead. Scope: pull CI workflow audit logs, runner process/network logs, GitHub/GitLab commit history, internal SMB/auth logs from the runner IP, and registry/cloud audit logs for every credential reachable by that runner during the exposure window. Remediation: revoke/rotate ALL secrets reachable by the runner (not just the one seen leaking), isolate/rebuild the runner as ephemeral, treat EVERY artifact built since compromise as untrusted until rebuilt from known-good signed commits, and replace pull_request_target checkout patterns with least-privilege OIDC federation.',
    rubric: ['pull_request_target', 't1677', 'ppe', 'self-hosted', 'runner', 'smb', 'secrets', 'rotate', 'rebuild', 'artifact', 'oidc', 'ephemeral'],
    probe: 'Why is rotating only the single registry token seen in egress logs insufficient containment?',
  },
  {
    id: 'l2-2026-005',
    level: 'L2',
    track: 'comms',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'HTTP/3 over QUIC (UDP/443) now carries ~40% of web traffic, and a TCP-era network sensor reports "zero web traffic" for a suspect workstation during an active exfiltration window. How do you audit the blind spot and still investigate encrypted QUIC flows?',
    goodAnswer:
      'First treat "zero web traffic" as a visibility artifact rather than clean proof until sensor coverage is verified: check whether sensors run QUIC-capable dissection (Zeek 6.1+ emitting quic.log) and whether egress policy/SIEM parses UDP/443 as web traffic. Even without TLS decryption, QUIC Initial packets carry the TLS ClientHello in the clear — exposing server_name (SNI), client_protocol (ALPN, e.g. h3), and QUIC version. Use connection IDs (client_initial_dcid / server_scid) as the join key when NAT rebinding or roaming changes the client IP mid-beacon, and pair metadata with flow-level shape (interval regularity, byte asymmetry, destination rarity) plus endpoint/cloud audit joins.',
    rubric: ['quic', 'http/3', 'udp', '443', 'zeek', 'quic.log', 'sni', 'server_name', 'cid', 'migration', 'regularity', 'rarity'],
    probe: 'During a nine-day beacon hunt the client IP changed twice. Which QUIC fields let you merge those flows into one timeline?',
  },
  {
    id: 'l2-2026-006',
    level: 'L2',
    track: 'lateral',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A corporate workstation starts POSTing small fixed-size payloads to api.telegram.org every 120s ±20s, and a junior analyst wants to close it because Telegram is a reputable consumer domain. Push back with wire evidence criteria and explain how to hunt sanctioned-SaaS C2 generally.',
    goodAnswer:
      'Reputation describes the service; rarity describes the relationship. Legitimate SaaS endpoints (Telegram Bot API, Slack, Discord, OneDrive, CDN fronts under T1090.004) are favored precisely because reputation filters and TLS inspection stay quiet. Convict on conjunction without decrypting: near-zero estate rarity (almost no workstations legitimately poll a bot API), machine-regular inter-arrival timing (CoV ~0.17, below ~0.3 human threshold), fixed-size POST-heavy asymmetry, and process/identity joins showing an unsigned or unexpected binary owning the socket. Generalize the hunt across ALL destinations by ranking src-dst pairs on interval CoV + estate rarity + freshness (domain/grant age) — transport- and service-agnostic.',
    rubric: ['telegram', 'bot api', 'rarity', 'regularity', 'cov', 'post', 'reputation', 'saas', 'fronting', 'process', 'jitter', 'agnostic'],
    probe: 'What exact SPL or KQL sequence computes the inter-arrival coefficient of variation (CoV) per src-dst pair?',
  },
]
