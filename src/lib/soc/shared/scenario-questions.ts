// ============================================================
// SOC Simulator — scenario challenges from the SOC Analyst
// Playbook (45-scenario field guide, uploaded PDF).
//
// Each entry binds one playbook scenario question to the alert
// template it matches (by templateKey). The alert detail view
// poses the interview-style question for that alert type and
// can reveal a model response — investigation steps and the
// playbook's SPL / KQL queries — on demand.
//
// Content adapted from "The Complete SOC Analyst Playbook"
// (Final_SOC_Analyst_Playbook.pdf). Questions are near-verbatim;
// analysis steps are condensed to the operationally essential.
// ============================================================

export interface AlertScenario {
  /** scenario number in the source playbook */
  n: number
  title: string
  mitre: string
  /** the scenario question, as posed to the analyst */
  question: string
  /** how a strong analyst works the alert */
  investigation: string[]
  spl: string
  kql: string
  /** what running the queries reveals */
  explains: string
}

export const ALERT_SCENARIOS: Record<string, AlertScenario> = {
  'ssh-bruteforce': {
    n: 1,
    title: 'Brute Force Login',
    mitre: 'T1110',
    question:
      'Your SIEM dashboard shows a user account with 10–15 failed login attempts — followed by a successful login from the same IP address. What does this mean, and what will you do?',
    investigation: [
      'Filter for Event ID 4625 (failed logon) leading into 4624 (success) and read the timestamps — 15 attempts in 3 seconds is an automated tool, not a person.',
      'Inspect the LogonType: Type 3 (network) and Type 10 (RDP) are the external attacker’s favorites; Type 2 means someone at the keyboard.',
      'Run the source IP through VirusTotal / AbuseIPDB / GreyNoise — known botnet node, Tor exit or anonymous VPN?',
      'Compare timing against the user’s normal hours and location: a New York employee’s account logging in from a foreign VPS at 3 AM is a critical incident.',
    ],
    spl: 'index=windows EventCode=4625 | bin _time span=5m | stats count by src_ip, user | where count >=10',
    kql: 'SecurityEvent | where EventID == 4625 | summarize FailedLogins = count() by IpAddress, Account, bin(TimeGenerated, 5m) | where FailedLogins >= 10',
    explains:
      'Groups failed logons into 5-minute blocks — a single IP generating 10+ failures in 5 minutes is automated guessing.',
  },

  'password-spray': {
    n: 5,
    title: 'Multiple Accounts Targeted',
    mitre: 'T1110.003',
    question:
      'One IP address is trying to log into multiple user accounts, and every attempt is failing. What does this indicate?',
    investigation: [
      'Look for Event ID 4625 where the source IP stays constant while the target username cycles through the directory — that pattern IS the spray.',
      'Immediately cross-reference the same IP against Event ID 4624: did the attacker guess ANY account correctly?',
      'Profile the targets — valid users, service accounts, or disabled accounts? Disabled accounts hint at an outdated leaked employee roster.',
      'Identify the protocol under attack: the O365 portal, a legacy IMAP/POP3 endpoint, or an exposed VPN gateway.',
    ],
    spl: 'index=windows EventCode=4625 | stats dc(user) as TargetCount by src_ip | where TargetCount > 5',
    kql: 'SecurityEvent | where EventID == 4625 | summarize TargetCount = dcount(Account) by IpAddress | where TargetCount > 5',
    explains:
      'Distinct-count of usernames per source IP — one IP failing against 5+ different usernames is a spray, not a mistyped password.',
  },

  'phishing-attachment': {
    n: 4,
    title: 'Phishing Email Report',
    mitre: 'T1566',
    question:
      'A user reports receiving an email that asks them to click a link and enter credentials. How do you handle it?',
    investigation: [
      'Parse the raw headers for SPF / DKIM / DMARC failures and a mismatch between the Header From and Return-Path — that combination proves spoofing.',
      'Never detonate the link on your own machine — run it through a secure sandbox (Any.Run / urlscan.io) and see where it really redirects.',
      'Hash any attachment (SHA256) and search VirusTotal; watch for double extensions like invoice.pdf.exe.',
      'Run a blast-radius search on the email gateway for the sender domain and subject line to find every internal recipient.',
    ],
    spl: 'index=email sender=\'*@suspicious.com\' | table _time, recipient, subject, url',
    kql: 'EmailEvents | where SenderFromDomain == \'suspicious.com\' | project Timestamp, RecipientEmailAddress, Subject',
    explains:
      'Lists every internal employee the malicious email was delivered to, so you can purge mailboxes and reset accounts before they click.',
  },

  'phishing-url-click': {
    n: 13,
    title: 'User Clicked Suspicious Link',
    mitre: 'T1204.001',
    question:
      'A user says they clicked a suspicious link but didn’t notice anything unusual. What now?',
    investigation: [
      'Query proxy and DNS logs for the user’s IP: did the click actually earn an HTTP 200 from the malicious domain, or was it blocked?',
      'If the URL led to a fake Microsoft/Google login page, assume credentials were typed — check IAM/Azure AD sign-ins from new IPs immediately after.',
      'Pull EDR telemetry for the exact minute of the click: files written to Downloads/Temp, or chrome.exe spawning cmd.exe.',
      'Detonate the URL in a sandbox to see precisely what the user saw — without risking the network.',
    ],
    spl: 'index=proxy url=\'*suspicious-link.com*\' | table _time, src_ip, user, action',
    kql: 'DeviceNetworkEvents | where RemoteUrl contains \'suspicious-link.com\' | project Timestamp, DeviceName, InitiatingProcessAccountName',
    explains:
      'Confirms whether the click actually reached the malicious domain, from which machine and under which account.',
  },

  'suspicious-powershell': {
    n: 2,
    title: 'Suspicious PowerShell Activity',
    mitre: 'T1059.001',
    question:
      'An alert shows that PowerShell was executed on a user’s system, and the command looks unusual or encoded. How will you investigate?',
    investigation: [
      'Pull process-creation events (Sysmon Event ID 1 / Event ID 4688) for powershell.exe and check the PARENT process — winword.exe spawning PowerShell is a malicious macro, not an admin.',
      'Read the command line for -ExecutionPolicy Bypass, -WindowStyle Hidden and -EncodedCommand (-enc).',
      'Decode Base64 payloads with CyberChef and look for Invoke-WebRequest / Net.WebClient plus hardcoded IPs or URLs.',
      'Remember PowerShell can run entirely in memory — fileless malware leaves no disk artifact, so process telemetry IS your evidence.',
    ],
    spl: 'index=endpoint process_name="powershell.exe" CommandLine IN ("*-enc*", "*-encodedcommand*", "*Invoke-WebRequest*")',
    kql: 'DeviceProcessEvents | where FileName in~ ("powershell.exe", "pwsh.exe") and ProcessCommandLine has_any ("-enc", "Base64", "Invoke-WebRequest")',
    explains:
      'Filters PowerShell executions for obfuscation flags (-enc) and download capability (WebRequest) — the two signatures of staged attacks.',
  },

  'malware-dropper': {
    n: 6,
    title: 'Antivirus Malware Detection',
    mitre: 'T1204',
    question:
      'An antivirus alert shows that a malicious file was detected on a user’s system. What should you do?',
    investigation: [
      'Read the exact AV action: “Quarantined / Blocked” is neutralized; “Detected / Alerted” means the malware may still be running.',
      'Extract the file name, the path (Temp? Downloads? System32?) and the SHA256 hash.',
      'Hunt that hash globally in the SIEM — has the file executed on any OTHER machine? Check VirusTotal for the malware family (Emotet, Trickbot…).',
      'Check the events immediately AFTER the AV alert: did the file spawn a child process or open a network connection before it died?',
    ],
    spl: 'index=av action=blocked OR action=quarantined | table host, file_name, file_hash, signature',
    kql: 'DeviceEvents | where ActionType == \'AntivirusDetection\' | project DeviceName, FileName, SHA256, ThreatName',
    explains:
      'Surfaces every blocked/quarantined AV event with the machine, malware name and hash — your starting point for hash hunting.',
  },

  'c2-beacon': {
    n: 33,
    title: 'Advanced C2 Beaconing & Jitter Analysis',
    mitre: 'T1071',
    question:
      'You notice regular outbound connections every 5 minutes to an external IP. How do you prove it’s beaconing and not a person?',
    investigation: [
      'Jitter analysis: compute the time delta between connections. Malware runs on a strict timer with tiny randomization — a tight standard deviation proves automation.',
      'Map the outbound connection back to the local process with EDR: a strange binary, or something injected into svchost.exe?',
      'Inspect proxy logs: identical HTTP GETs, highly randomized URIs or odd /index.php?id=… endpoints are bot traffic, not browsing.',
      'Check the destination IP against threat intel — C2 infrastructure is frequently already attributed to a malware family or APT group.',
    ],
    spl: 'index=firewall direction=outbound | streamstats current=f last(_time) as prev by src_ip, dest_ip | eval diff = _time - prev | stats stddev(diff) as Jitter by src_ip, dest_ip | where Jitter < 2',
    kql: 'CommonSecurityLog | sort by TimeGenerated asc | serialize prev = prev(TimeGenerated) | extend diff = datetime_diff(\'second\', TimeGenerated, prev) | summarize Jitter=stdev(diff) by SourceIP, DestinationIP | where Jitter < 2',
    explains:
      'Computes the standard deviation of connection intervals — jitter under 2 seconds is an automated script, not human behavior.',
  },

  'dns-tunneling': {
    n: 37,
    title: 'DNS Tunneling Detection',
    mitre: 'T1048.003',
    question:
      'You observe a high volume of DNS requests with unusual patterns. What does this suggest?',
    investigation: [
      'Length anomaly: normal queries are short (google.com); tunneling hides stolen data inside subdomains — flag queries over ~50 characters.',
      'Volume and frequency: moving real data over DNS takes thousands of continuous queries against one root domain.',
      'Entropy: subdomains that look like Base64 gibberish mean encoded payloads, not product names.',
      'Record types: attackers favor TXT and NULL records because they carry more data than standard A records.',
    ],
    spl: 'index=dns | eval query_len=len(query) | stats count, avg(query_len) as avg_len by src_ip, root_domain | where count > 5000 AND avg_len > 50',
    kql: 'DnsEvents | extend query_len = strlen(Name) | summarize count(), avg(query_len) by ClientIP | where count_ > 5000 and avg_query_len > 50',
    explains:
      'Flags hosts making thousands of DNS requests that are abnormally long — the fingerprint of data tunneling through DNS.',
  },

  'ransomware': {
    n: 17,
    title: 'Ransomware Indicators',
    mitre: 'T1486',
    question:
      'Files on a system are getting renamed quickly and becoming inaccessible. What should you do immediately?',
    investigation: [
      'This is a P1: isolate the host NOW — but do NOT power it off (you need memory forensics) — then analyze in parallel.',
      'Look for a spike of file rename/modify events (Event ID 4663, .locked/.crypt extensions): hundreds per second is encryption in progress.',
      'Hunt vssadmin.exe Delete Shadows /All /Quiet in command-line logs — ransomware deletes local backups before encrypting.',
      'Check network logs for SMB (445) scanning from the host — it is already hunting file shares and the next victim.',
    ],
    spl: 'index=endpoint action=renamed | stats count by host, process_name | where count > 100',
    kql: 'DeviceFileEvents | where ActionType == \'FileRenamed\' | summarize count() by DeviceName, InitiatingProcessFileName | where count_ > 100',
    explains:
      'Detects the mass file-rename storm that active ransomware encryption produces.',
  },

  'lateral-wmi': {
    n: 20,
    title: 'Lateral Movement',
    mitre: 'T1021',
    question:
      'You notice one system trying to access multiple internal systems. What does this indicate?',
    investigation: [
      'Inspect Event ID 4624 with LogonType 3 (network/SMB) or 10 (RDP) — one source logging into many hosts is lateral movement.',
      'Velocity matters: 50 hosts in a few seconds is automated scanning (BloodHound, Advanced IP Scanner), not an administrator.',
      'Identify which credentials are doing the jumping — Pass-the-Hash with a dumped Domain Admin hash moves seamlessly.',
      'Check Event ID 4688 on the targets: PsExec/WMI execution right after a fresh logon is the attacker’s next stage.',
    ],
    spl: 'index=windows EventCode=4624 LogonType=3 | stats dc(dest) as target_count by src_ip | where target_count > 3',
    kql: 'SecurityEvent | where EventID == 4624 and LogonType == 3 | summarize dcount(Computer) by IpAddress | where dcount_Computer > 3',
    explains:
      'One source performing network logons (LogonType 3) against 3+ internal computers is lateral movement in progress.',
  },

  'lateral-psexec': {
    n: 36,
    title: 'Suspicious Service Installation',
    mitre: 'T1543.003',
    question:
      'A new service is installed on a server without change approval. What does this indicate?',
    investigation: [
      'Remote service creation is the classic PsExec-style attacker move AND a legitimate admin patching tool — context decides which one you have.',
      'Read the service ImagePath: a binary staged in a user-writable path or an admin share (\\\\C$\\…) is a red flag; System32 with a known vendor path is less so.',
      'Attribute the creator: which account, from which source host? A random workstation creating services on a server is not patching.',
      'Cross-reference change management — no ticket plus admin-share staging equals compromise until proven otherwise.',
    ],
    spl: 'index=system EventCode=7045 | table _time, host, ServiceName, ServiceImagePath',
    kql: 'SecurityEvent | where EventID == 7045 | project TimeGenerated, Computer, ServiceName, ImagePath=EventData',
    explains:
      'Event 7045 records every new service installation — the image path tells you legitimate Windows component vs dropped malware.',
  },

  'impossible-travel': {
    n: 10,
    title: 'Login from Different Location',
    mitre: 'T1078',
    question:
      'A user logs in from India, and within 10 minutes, another login happens from a different country. What does this mean?',
    investigation: [
      'Impossible travel means one of the sessions is the attacker: session hijacking, cookie theft or a leaked password.',
      'Compare physical distance against the time delta — London to Tokyo in 10 minutes cannot be a person on a plane.',
      'Profile the new IP’s ASN and ISP: residential provider, or datacenter / VPN exit / Tor node?',
      'Check the User-Agent and device ID — a brand-new device, or a replayed session cookie (Pass-the-Cookie) that bypassed MFA entirely.',
      'Verify out-of-band with the employee (Teams/phone): a corporate VPN can genuinely egress from a foreign country.',
    ],
    spl: 'index=o365 Operation=UserLoggedIn | stats dc(Country) as countries by user | where countries > 1',
    kql: 'SigninLogs | summarize dcount(Location) by UserPrincipalName | where dcount_Location >= 2',
    explains:
      'Counts distinct countries per account — multiple countries in a short window is account takeover until explained.',
  },

  'rogue-account': {
    n: 9,
    title: 'New Admin Account Created',
    mitre: 'T1098',
    question:
      'You get an alert that a new administrator account has been created on a server. What will you do?',
    investigation: [
      'Correlate Event ID 4720 (account created) with 4732/4728 (added to a privileged group) — seconds apart is a backdoor, not onboarding.',
      'Extract the ACTOR: a legitimate admin, a compromised service account, or the SYSTEM itself?',
      'Cross-reference the timestamp against Jira/ServiceNow — no approved ticket means treat it as a breach.',
      'Track what the new account did next: immediate logons, command execution, share access — that is what the attacker created it for.',
    ],
    spl: 'index=windows EventCode IN (4720, 4728, 4732) | table _time, src_user, TargetUserName, GroupName',
    kql: 'SecurityEvent | where EventID in (4720, 4728, 4732) | project TimeGenerated, Account, TargetAccount, Activity',
    explains:
      'Ties account creation (4720) to privileged-group membership (4728/4732) so backdoor admin accounts stand out.',
  },

  'priv-esc': {
    n: 22,
    title: 'Privilege Escalation Alert',
    mitre: 'T1068',
    question:
      'You see logs showing a user suddenly gaining admin rights. What does this mean?',
    investigation: [
      'Event ID 4672 “Special privileges assigned to new logon” marks admin-equivalent sessions — correlate with what came right before.',
      'Review the process trail before the escalation: an exploit script (PrintNightmare, a kernel exploit) or a vulnerable app that granted SYSTEM.',
      'Check 4728/4732: was the account ADDED to Local/Domain Admins by a compromised IT account?',
      'Check change control: temporary developer admin without a ticket is a breach, not an exception.',
    ],
    spl: 'index=windows EventCode=4672 OR EventCode=4728 | table _time, user, PrivilegeList',
    kql: 'SecurityEvent | where EventID in (4672, 4728) | project TimeGenerated, Account, Activity',
    explains:
      'Catches special-privilege assignments and privileged-group additions — the two fingerprints of unauthorized elevation.',
  },

  'port-scan': {
    n: 11,
    title: 'Firewall Blocking Repeated Attempts',
    mitre: 'T1046',
    question:
      'Firewall logs show multiple blocked connection attempts from one IP targeting different ports. What does this indicate?',
    investigation: [
      'Classify the scan: one port across the whole subnet (horizontal, e.g. hunting RDP 3389) vs hundreds of ports on one critical server (vertical).',
      'Check the source against Shodan / Censys / AbuseIPDB — known mass scanner, or a targeted actor?',
      'Verify EVERY firewall action says Drop/Deny — a single Allow means the attacker found an opening.',
      'Watch for low-and-slow probes: one port per day evades threshold alerts, so widen the time window.',
    ],
    spl: 'index=firewall action=blocked direction=inbound | stats dc(dest_port) as PortCount by src_ip | where PortCount > 20',
    kql: 'CommonSecurityLog | where DeviceAction == \'Deny\' | summarize dcount(DestinationPort) by SourceIP | where dcount_DestinationPort > 20',
    explains:
      'A single source probing 20+ destination ports is reconnaissance — use the port list to verify your exposed surface.',
  },

  'insider-usb': {
    n: 35,
    title: 'Insider Threat Scenario',
    mitre: 'T1078',
    question:
      'A user is accessing sensitive files outside working hours and transferring them externally. How will you investigate?',
    investigation: [
      'Map file-audit events outside shift hours — bulk reads at 3 AM on a Sunday is the classic departure signature.',
      'Compare volume to role entitlements: an HR representative reading thousands of IT infrastructure files is not their job.',
      'Cross-reference with proxy/DLP telemetry: large ZIP uploads to personal cloud storage (Dropbox, Mega) right after the file reads.',
      'Use UEBA against the 90-day baseline to prove the behavior is anomalous — and involve HR/legal BEFORE confronting anyone.',
    ],
    spl: 'index=file_audit (date_hour>22 OR date_hour<5) | stats count by user, file_name, file_path',
    kql: 'FileEvents | extend Hour = datetime_part(\'hour\', TimeGenerated) | where Hour > 22 or Hour < 5 | summarize count() by AccountName, FolderPath',
    explains:
      'Isolates file activity in the overnight window — the hours departing insiders choose on purpose.',
  },

  'persistence-sched-task': {
    n: 32,
    title: 'Suspicious Scheduled Task Creation',
    mitre: 'T1053.005',
    question:
      'A scheduled task is created on a system and runs a script periodically. What does this indicate?',
    investigation: [
      'Parse Event ID 4698 — the task definition arrives as XML, and the malicious command is buried inside the raw blob.',
      'Extract the command line: a legitimate binary plus a malicious argument (wscript.exe C:\\Temp\\malware.vbs) is the classic persistence combo.',
      'Read the trigger — logon, boot, or a strict 5-minute loop — to gauge how aggressive the persistence is.',
      'Attribute the creator: standard users do not create system-level tasks, so the account used likely holds elevated rights.',
    ],
    spl: 'index=windows EventCode=4698 | xmlkv | table _time, host, TaskName, Command',
    kql: 'SecurityEvent | where EventID == 4698 | parse EventData with * \'TaskName">\' TaskName \'<\'* \'Command">\' Command \'<\' | project TimeGenerated, Computer, Account, TaskName, Command',
    explains:
      'Event 4698 stores tasks as XML — parsing it surfaces the task name and the exact command being persisted.',
  },

  'data-exfil': {
    n: 3,
    title: 'Unusual Outbound Traffic',
    mitre: 'T1048',
    question:
      'You see that a user’s system is sending a large amount of data to an unknown external IP address. What will you do?',
    investigation: [
      'Compare bytes_out vs bytes_in in the firewall logs: 10 GB out / 5 MB in is an upload, not browsing.',
      'Resolve the destination: cloud hosting commonly abused for drop servers (AWS/Azure/DigitalOcean)? Does the geography match business operations?',
      'Check the port: massive data over 53 (DNS) or 123 (NTP) is tunneling designed to evade web proxies.',
      'Correlate the transfer timestamp with EDR to find the exact process that owned the socket — curl.exe, or something unsigned from Temp?',
    ],
    spl: 'index=firewall direction=outbound | stats sum(bytes_out) as total by src_ip, dest_ip | sort - total | head 10',
    kql: 'CommonSecurityLog | where CommunicationDirection == \'Outbound\' | summarize TotalBytes = sum(SentBytes) by SourceIP, DestinationIP | top 10 by TotalBytes desc',
    explains:
      'Ranks the biggest outbound senders — the top talkers to unknown destinations are your exfiltration candidates.',
  },

  'sqli': {
    n: 42,
    title: 'Web Server Attack Detection',
    mitre: 'T1190',
    question:
      'Web server logs show multiple unusual requests — for example, SQL queries inside URLs. What does this mean?',
    investigation: [
      'Status codes decide: 200 OK means the payload was processed; 403/500 means blocked or broken.',
      'Regex the URIs for OR 1=1, WAITFOR DELAY and UNION SELECT — the classic dump-and-exfiltrate patterns.',
      'Compare response sizes: a 50 KB page suddenly returning 500 MB means the table just left the building.',
      'Identify the targeted parameter — search bar, login form, hidden API endpoint — so developers can parameterize it.',
    ],
    spl: 'index=web_logs status=200 (uri_query="*SELECT*" OR uri_query="*UNION*") | table src_ip, uri_path, uri_query',
    kql: 'W3CIISLog | where scStatus == 200 and csUriQuery matches regex "(?i)(SELECT|UNION)" | summarize count() by cIp, csUriQuery',
    explains:
      'Fires only when SQL syntax was submitted AND the server answered 200 — the database likely processed the attack.',
  },

  'cloud-suspicious-login': {
    n: 45,
    title: 'Cloud Login Anomaly',
    mitre: 'T1078',
    question:
      'A cloud account logs in from different countries within minutes and accesses multiple resources. How do you handle this?',
    investigation: [
      'Determine HOW the second login authenticated: full password + MFA, or a replayed session token that bypassed the login screen (Pass-the-Cookie)?',
      'Confirm the travel is truly impossible — and rule out corporate VPN exit nodes before declaring a compromise.',
      'Audit what the session DID: expensive GPU instances spun up (cryptojacking), S3 buckets downloaded, new IAM admins created.',
      'Changing the password does NOT evict a stolen token — revoke sessions and tokens explicitly.',
    ],
    spl: 'index=cloud_audit action=SignIn | stats dc(country) as countries by user | where countries > 1',
    kql: 'SigninLogs | where ResultType == 0 | summarize Countries = dcount(Location) by UserPrincipalName, bin(TimeGenerated, 1h) | where Countries > 1',
    explains:
      'Successful sign-ins from multiple countries within one hour = stolen session or credential, not travel.',
  },

  'mfa-fatigue': {
    n: 19,
    title: 'MFA Fatigue Attack',
    mitre: 'T1621',
    question:
      'A user receives multiple MFA notifications without trying to log in. What is happening?',
    investigation: [
      'The attacker already HAS the password — MFA prompts firing means primary authentication succeeded. The credential is burned.',
      'Cluster the MFA denied / timeout events in the identity logs: dozens within minutes is a fatigue (bombing) campaign.',
      'Check the very LAST event in the sequence: did a prompt flip from Denied to Approved? If yes, the attacker is in.',
      'Extract the IP triggering the prompts and check whether other executives are being hit from the same source.',
    ],
    spl: 'index=mfa status=denied | stats count by user | where count > 5',
    kql: 'SigninLogs | where AuthenticationRequirement == \'multiFactorAuthentication\' and ResultType != 0 | summarize count() by UserPrincipalName | where count_ > 5',
    explains:
      'Monitors the MFA backend for a high volume of denied pushes against a single user — an active fatigue attack in progress.',
  },
}

/** scenario bound to a given alert template key, if any */
export function scenarioFor(templateKey: string | undefined): AlertScenario | undefined {
  return templateKey ? ALERT_SCENARIOS[templateKey] : undefined
}
