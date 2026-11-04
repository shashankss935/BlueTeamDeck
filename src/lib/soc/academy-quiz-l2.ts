// ============================================================
// CyberRange SOC — Academy quiz bank: L2 (SOC-201 Investigation)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
//
// Shape: 14 lesson knowledge checks (5 questions each, in
// curriculum order) + 10 module assessments (5 questions each,
// keyed to the Academy 2.0 module ids soc201-m1..m10).
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per lesson, in curriculum order.
 *  Entries that pre-existed keep their original two anchor questions
 *  verbatim; the remaining three per lesson are scenario-weighted. */
export const L2_LESSON_QUIZZES: QuizBankEntry[] = [
  // ----------------------------------------------------------
  // Curriculum lesson 1 — l2-12: investigation methodology
  // ----------------------------------------------------------
  {
    id: 'l2-12',
    questions: [
      {
        q: 'An alert fires at 09:14Z about a logon that happened at 02:14Z. Where does the event belong on the incident timeline?',
        options: [
          'At 02:14Z, ordered by event time — alert time is metadata about your detection, not about the attacker',
          'At 09:14Z, because the alert is the canonical start of the incident',
          'At both timestamps, listed as two entries so nothing is lost',
          'Left off the timeline until the alert is validated as a true positive',
        ],
        answer: 0,
        explain:
          'Timelines are ordered by events, not alerts: the 09:14 alert describes a 02:14 logon, so it belongs at 02:14 — ordering by alert time hides attacker dwell and inflates response speed. Two entries for one event corrupt the single chronology, and dropping it hides coverage.',
        hint: 'One clock, events not alerts — the lesson calls alert time metadata about your detection.',
      },
      {
        q: 'A host owner is 15 minutes from reimaging a suspect workstation. Which collection sequence preserves the investigation?',
        options: [
          'Disk image first, then memory, then the EDR process tree',
          'Registry hives first, then backups, then anything volatile',
          'Volatile state first — memory plus an EDR capture of the process tree, services, connections and autoruns — then targeted disk artifacts',
          'Backups first, since they are the most stable evidence source',
        ],
        answer: 2,
        explain:
          'Evidence dies in volatility order — memory and running state, then network sessions, then disk, then backups — so volatile capture precedes everything, and the unforgivable sequence is reimaging before it. Reversed orders (disk or backups first) destroy exactly what will not survive the rebuild.',
        hint: 'Collect in the same order evidence dies — memory does not survive a reimage.',
      },
      {
        q: 'Your scope note reads: "Proven: svc-reports used interactively on WS-MKT-044 (4624 Type 9). Suspected: credential pulled from a script file on the same host." What is the function of the suspected line?',
        options: [
          'A liability disclaimer so the report cannot be challenged later',
          'A placeholder for findings leadership approved verbally',
          'Padding that shows the investigation covered extra ground',
          'The hunt queue with a deadline — it either graduates to proven or is retired with a reason',
        ],
        answer: 3,
        explain:
          'The suspected list is not decoration — it is the hunt queue, and each item must graduate to proven on evidence or be retired with a written reason. Disclaimers, verbal approvals and padding all misread scope, which moves only through artifacts, never through how urgent the meeting sounds.',
        hint: 'The scope section says the suspected half is a queue, not decoration.',
      },
      {
        q: 'Which timeline line follows the lesson\'s fact-versus-hypothesis discipline?',
        options: [
          '"The attacker dumped credentials from LSASS at 02:14Z" — CONFIRMED',
          '"02:14Z — the EDR observed LSASS access from a wscript process (Sysmon 10) — CONFIRMED"',
          '"02:14 local — attacker dumped credentials" — CONFIRMED',
          '"wscript touched LSASS sometime overnight" — assessed',
        ],
        answer: 1,
        explain:
          'Facts use artifact language — what the EDR or a log observed — with a UTC timestamp, a source and a confidence label; "the attacker dumped credentials" is a hypothesis wearing a fact\'s clothes. Mixing local time (option C) breaks the one-clock rule, and the vague line has no timestamp or source at all.',
        hint: 'Write what the artifact observed — never assert actor intent without one.',
      },
      {
        q: 'Nine days of metronomic beacons and a 212 MB staging archive exist, but no outbound transfer of the archive appears in any retained log. How does the report treat exfiltration?',
        options: [
          'Confirmed — the staged archive proves data left the estate',
          'Excluded — with no transfer logged, nothing left',
          'Assessed — a strong circumstantial case stated openly, with the egress gap kept as a visible line in the timeline',
          'Omitted from the report until legal confirms notification duties',
        ],
        answer: 2,
        explain:
          'Confidence labels exist for exactly this: beacons plus a staging archive is a strong assessed exfiltration case with zero direct egress evidence, and saying precisely that is more credible than implying a transfer you never saw or declaring an all-clear the logs cannot support. Omission corrupts the record reviewers and courts may read.',
        hint: 'A report that admits its gaps is the one leadership can act on.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 2 — l2-04: MITRE ATT&CK in depth
  // ----------------------------------------------------------
  {
    id: 'l2-04',
    questions: [
      {
        q: 'An alert shows PowerShell downloading a base64-encoded script. Which ATT&CK mapping is correct?',
        options: [
          'T1105 for the download, T1059.001 for execution, T1027 for obfuscation',
          'T1566 Phishing, because PowerShell proves email delivery',
          'T1021 Lateral Movement, because a file moved between systems',
          'One technique labelled "PowerShell" covers the whole chain',
        ],
        answer: 0,
        explain:
          'Map each observed behavior separately: the download is T1105, PowerShell execution T1059.001, and the encoding T1027 — a mapping without per-behavior evidence is only an opinion. Phishing requires delivery evidence, and nothing here shows movement between hosts.',
        hint: 'The mapping-discipline section dissects this exact alert into layered techniques.',
      },
      {
        q: 'Your report says the attacker "obtained credentials and is moving toward the file servers". Which two ATT&CK tactics describe this phase?',
        options: [
          'Initial Access followed by Impact',
          'Execution followed by Collection',
          'Credential Access followed by Lateral Movement',
          'Persistence followed by Exfiltration',
        ],
        answer: 2,
        explain:
          'Harvesting credentials is Credential Access; using them to reach other hosts is Lateral Movement — the lesson calls these tactic names nearly plain English. Initial Access is entry, Collection is gathering data, and Impact or Exfiltration come later in the chain.',
        hint: 'The structure section defines tactics as the attacker\'s goal at each stage.',
      },
      {
        q: 'You are scoping a live compromise and the IR lead asks what else to check. How does the lesson say to use the ATT&CK matrix here?',
        options: [
          'Look up the malware family name and copy its technique page',
          'Walk the tactics as questions — how did they get in, what ran, how do they stay, how do they hide, what did they take, where did they go',
          'Pull every technique ID into the ticket so nothing is missing',
          'Ask the vendor feed which actors usually use this malware',
        ],
        answer: 1,
        explain:
          'The matrix converts "I don\'t know what else to check" into a systematic tactic walk — and the lesson shows it finding a missed Run key and an LSASS dump inside a closed ticket. Malware names mutate weekly and map nothing durable; dumping every ID is noise, and attribution is context, not scoping.',
        hint: 'Twelve tactics, twelve questions — walk them forward from the alert.',
      },
      {
        q: 'Post-mortem for the macro-loader case: the macro alert fired, but the HKCU Run key and the LSASS access never alerted. What does the lesson say this review produces?',
        options: [
          'A performance referral for the analyst who closed the ticket',
          'Proof the EDR agent is defective and must be replaced',
          'A re-run of the incident with verbose logging enabled',
          'A list of which techniques fired, were detected and were missed — the misses become the detection backlog with owners and dates',
        ],
        answer: 3,
        explain:
          'Every incident post-mortem answers "which techniques did the attacker use, which did we detect, which did we miss?" and that answer becomes next quarter\'s detection-engineering backlog. Blame, license conclusions and re-runs all miss the point — coverage gaps are engineering priorities.',
        hint: 'The coverage loop feeds one specific backlog from this exact answer.',
      },
      {
        q: 'Which escalation line follows the lesson\'s ATT&CK communication discipline?',
        options: [
          '"T1021.001 (RDP) lateral movement from WS-FIN-04 to DC-01" — technique ID plus name plus hosts',
          '"T1021.001" alone — trained staff need nothing else',
          '"The attackers RDP\'d around the network like they owned it"',
          '"Lateral movement occurred" — plain language only, IDs confuse auditors',
        ],
        answer: 0,
        explain:
          'Use IDs plus plain-language names, never IDs alone — the combination is instantly precise to any SOC, vendor or auditor. A bare ID (option B) fails cross-team readers, narrative without a mapping (C) cannot be operationalized, and dropping IDs (D) throws away the shared language.',
        hint: 'Say both: the number and the name.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 3 — l2-01: Windows investigation deep-dive
  // ----------------------------------------------------------
  {
    id: 'l2-01',
    questions: [
      {
        q: 'Sysmon Event 10 shows winword.exe opening lsass.exe with grantedAccess 0x1010. What should you conclude?',
        options: [
          'Word is refreshing its spelling dictionary',
          'The OS is compressing memory pools',
          'Credential dumping — likely mimikatz-family tooling',
          'A .NET optimization service scanning processes',
        ],
        answer: 2,
        explain:
          'Non-EDR processes opening lsass.exe with 0x1010-style access is the credential-theft signature; dumped hashes feed pass-the-hash and lateral movement within minutes. Word has no legitimate reason to read LSASS memory, and no OS maintenance or .NET routine does this.',
        hint: 'The credential-theft section ranks this exact event as severity-changing.',
      },
      {
        q: 'You must write a one-line detection for LOLBin abuse. Which signature catches most of it?',
        options: [
          'System binaries performing network operations',
          'Unsigned drivers loading at boot time',
          'Registry Run-key values changing hourly',
          'Spikes in scripting-host CPU usage',
        ],
        answer: 0,
        explain:
          'LOLBins are signed system tools abused to fetch or execute payloads, so pairing Sysmon 1 with Sysmon 3 by process GUID flags "system binary making network connections". Unsigned drivers and Run-key churn point at other techniques, and CPU spikes alone are noise.',
        hint: 'The LOLBins section condenses detection into a pairing of two Sysmon event IDs.',
      },
      {
        q: 'A legitimately signed svchost.exe is running with a bizarre command line and no matching service entry. What does the lesson conclude, and where does it pivot?',
        options: [
          'The service control manager restarted a stale service — routine',
          'Windows Update is repairing a corrupted system binary',
          'A delayed autostart entry finally fired — log it and move on',
          'The process story is broken by injection or hollowing — pivot on hash, network and timeline',
        ],
        answer: 3,
        explain:
          'Attackers use process injection (event 8) and hollowing (event 25) precisely to break the parent-child story — a legit-signed binary with the wrong command line or no service context is the tell. When the tree lies, hash, network and timeline still do not depend on parentage; accepting OS noise (options A-C) is the miss.',
        hint: 'Signed binary, wrong story — two techniques break parentage on purpose.',
      },
      {
        q: 'Overnight, a member server ran reg save against HKLM\\SAM and HKLM\\SYSTEM from an interactive shell. No other alerts fired. What is the correct read?',
        options: [
          'Routine backup-agent behavior — schedule a change review',
          'Credential-theft staging — hive dumps yield reusable NTLM material and change the incident\'s severity',
          'A Windows maintenance feature updating the registry hives',
          'Harmless unless ntdsutil also ran on the same host',
        ],
        answer: 1,
        explain:
          'SAM/SYSTEM hive saves sit beside LSASS access and NTDS.dit theft in the credential-theft signatures — dumped NTLM feeds pass-the-hash within minutes, so severity changes whether or not further alerts fired. Backup agents do not reg save hives, and the DC-only escalation rule (option D) does not exist.',
        hint: 'The credential-theft section lists this exact reg save by name.',
      },
      {
        q: 'Sysmon 11 shows a payload written to %TEMP% on patient zero. What is the fastest way to find the same infection elsewhere before any feed labels the hash?',
        options: [
          'Wait for antivirus vendors to publish the family name',
          'Ask users in the department to report anything unusual',
          'Take the EDR-provided SHA-256 plus the delivery URL into fleet-wide searches — the same wave usually hit peers',
          'Compare the payload\'s file size against software inventories',
        ],
        answer: 2,
        explain:
          'The EDR hands you the SHA-256 at creation and the delivery URL already sits in Sysmon and proxy logs — sweeping both finds the peers hit by the same campaign wave (the worked case found three more hosts). Waiting for feeds loses to loaders that recompile hourly, and user reports are not telemetry.',
        hint: 'Two identifiers you already hold beat one the vendors do not have.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 4 — l2-13: persistence and suspicious execution
  // ----------------------------------------------------------
  {
    id: 'l2-13',
    questions: [
      {
        q: 'Windows Security shows Event 7045: new service ftxUpdateSrv, automatic start, binary path inside the AppData Local folder of a service account. The CMDB lists no such software. What next?',
        options: [
          'Judge the binary path (user-writable, unknown to the CMDB) and pivot to Sysmon EID 1 to find the process that installed it',
          'Close as benign — service installations always carry odd paths',
          'Treat the 7045 as a process-creation event and check svchost.exe parents',
          'Reboot the host so the service starts and reveals its behavior',
        ],
        answer: 0,
        explain:
          'A 7045 records a service installation — judge the binary path first (user-writable directory plus no CMDB entry is a malicious lean), then pivot to EID 1 for the process that wrote it. Confusing 7045 with process creation (option C) investigates the wrong event, and rebooting hands the implant a restart while destroying volatile evidence.',
        hint: '7045 answers "what was installed" — EID 1 answers "what wrote it".',
      },
      {
        q: 'Sysmon 13 shows HKCU\\...\\CurrentVersion\\Run\\TollHelper set to C:\\Users\\j.alvarez\\AppData\\Roaming\\th.exe at 02:51Z. What is the strongest interpretation?',
        options: [
          'A benign vendor autostart — updater values look identical in shape',
          'Suspicious persistence: user-writable path, unknown value name, off-hours write — re-executes at that user\'s logon',
          'Harmless, because HKCU values cannot execute anything',
          'Irrelevant — only HKLM Run values matter because they execute for all users',
        ],
        answer: 1,
        explain:
          'HKCU Run values execute for that user at every logon, so an AppData path, unknown name and a 02:51Z write is the textbook abuse shape. Vendor twins are cleared by CMDB, signature and change calendar — not by shape (option A); HKCU absolutely executes (option C is false), and attackers favor HKCU precisely because HKLM needs admin.',
        hint: 'Judge the value data, the name and the hour — not the key\'s fame.',
      },
      {
        q: 'A Sysmon 1 command line shows powershell.exe -nop -w hidden -enc <base64>, and the PowerShell Operational log is onboarded. What should you read first?',
        options: [
          'Event 4104 script-block logging — it records the actual script content and deobfuscates for you',
          'The base64 blob, hand-decoded in a text editor',
          'Defender\'s quarantine folder, for the original script file',
          'The DNS resolver cache, for domains the encoder contacted',
        ],
        answer: 0,
        explain:
          'Script-block logging (4104) captures the decoded script even when the command line was encoded — read it first, then confirm against the -enc blob. Hand-decoding wastes minutes and risks executing the payload; the quarantine folder and resolver cache are unrelated artifacts for this question.',
        hint: 'One event log does the deobfuscation for you.',
      },
      {
        q: 'At 03:15Z, a host with no maintenance window installs a new service named QuietUpdate with its binary under ProgramData. Which verification order is defensible?',
        options: [
          'Ask the server owner and close the ticket if there is no reply within the hour',
          'Block the binary first, then investigate whether it was legitimate',
          'Trust the publisher field — signed binaries cannot be abused',
          'CMDB and software inventory first, publisher signature second, change calendar third — and only when all three fail, malicious',
        ],
        answer: 3,
        explain:
          'SCCM/Intune pushes, vendor updaters and admin tooling generate real 7045s nightly, so the fixed check order (inventory → signature → change calendar) is what keeps the call defensible and false positives cheap. Owner silence (A), act-first (B) and signature trust (C — signing is exactly what LOLBin abuse hides behind) each fail review.',
        hint: 'Three checks in a fixed order before the word "malicious" appears.',
      },
      {
        q: 'You hold a Sysmon 13 Run-key write for a payload path, but no Sysmon 11 file-creation event exists for that path and no egress from the binary appears. How is this graded?',
        options: [
          'Confirmed persistence — the Run key alone is conclusive',
          'False positive by definition — Run keys cannot exist without file events',
          'A lead, not a finding — the install-to-egress chain is missing its file-creation and egress links',
          'All-hands escalation, because a broken chain implies kernel tampering',
        ],
        answer: 2,
        explain:
          'Suspicious execution is proven by correlation — installation event, file creation with hash, autorun registration, first egress, all on one process GUID. A key with no file event is a lead (retention gaps happen), and reports that promote leads to findings get falsified the next day; kernel tampering is not the taught inference.',
        hint: 'Four links make a finding — a missing link downgrades it.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 5 — l2-02: Linux and macOS investigation
  // ----------------------------------------------------------
  {
    id: 'l2-02',
    questions: [
      {
        q: 'On a web server you see an outbound SSH connection owned by the www-data process. What does this most likely indicate?',
        options: [
          'A reverse proxy reconnecting to an upstream tier',
          'Nightly backup transfer to storage',
          'A log-shipping agent forwarding events',
          'A webshell executing commands as the service account',
        ],
        answer: 3,
        explain:
          'Web servers are not SSH clients — service-account egress like this is the smoking gun of a webshell running commands. Reverse proxies, backups, and log shippers run under their own contexts and protocols, never interactive SSH from www-data.',
        hint: 'The webshells section singles out one egress pattern as the smoking gun.',
      },
      {
        q: 'A user has live sessions (w confirms activity) but their .bash_history is empty. What is the strongest interpretation?',
        options: [
          'The account was created today and has no history yet',
          'History truncation — deliberate anti-forensics tampering',
          'A harmless shell configuration corruption',
          'Normal behavior after a system reboot',
        ],
        answer: 1,
        explain:
          'An empty history alongside live activity means HISTSIZE=0 or truncation — the lesson calls a truncated history a confession. New accounts and reboots leave corroborating traces elsewhere, so treat tampering as the working theory and preserve volatile data first.',
        hint: 'The anti-forensics section pairs empty history files with live session activity.',
      },
      {
        q: 'You have root on a live, suspected-compromised web server. Per the ordered sweep, what do you collect first and why?',
        options: [
          'ps auxf and ss -tulpn — volatile process and socket state dies at reboot or isolation',
          'crontab -l for every user — persistence outlives processes',
          'find / -mtime -2 for recently modified executables',
          'debsums to verify package integrity before anything else',
        ],
        answer: 0,
        explain:
          'The sweep order is processes → network → persistence → drops → integrity → accounts, with volatile state first because it does not survive reboot or isolation. Cron, file drops and package verification are all later steps that survive the reboot the process list and sockets will not.',
        hint: 'Collection order mirrors how fast each evidence type dies.',
      },
      {
        q: 'Access logs show parameterized POSTs to /uploads/avatar.php — a static-looking file — with python-requests user agents and 200 responses for two weeks. What does this pattern indicate?',
        options: [
          'A broken image-upload form failing silently',
          'A vulnerability scanner repeating one false positive',
          'A webshell — parameterized requests to a static-looking file are its access-log signature',
          'CDN cache-fill traffic misrouted to the origin',
        ],
        answer: 2,
        explain:
          'Parameterized GET/POST against a static-looking file under the web root, often with sqlmap or python-requests user agents, is the webshell signature — corroborate with eval(base64_decode patterns and new files under the web root. A broken form, scanner noise or cache traffic would not hold a two-week parameterized pattern.',
        hint: 'Static file + parameters + scripted user-agent adds up to one word.',
      },
      {
        q: 'A macOS laptop user reports odd behavior; Entra ID later flags sign-ins for that user authenticated by session cookies from a hosting ASN. Where does the lesson direct the hunt?',
        options: [
          'The Keychain, for corrupted certificate entries',
          'Time Machine backups, for restored malware',
          'The Mac App Store purchase history',
          'The endpoint itself — an infostealer stole the browser cookies; sweep LaunchAgents and the Unified Log while hunting it',
        ],
        answer: 3,
        explain:
          'Session-cookie sign-ins are infostealer output, and the macOS endpoint often matters as the origin of the stolen Safari/Chrome cookie — so hunt the stealer on the device, with LaunchAgents/LaunchDaemons persistence and Unified Log telemetry as the sweep. Keychains, backups and purchase history are not the taught path.',
        hint: 'The Mac may be where the cookie was stolen, not where it was used.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 6 — l2-07: identity attacks
  // ----------------------------------------------------------
  {
    id: 'l2-07',
    questions: [
      {
        q: 'Entra ID flags impossible travel; the sign-in succeeded using a session cookie with no MFA prompt. What does this most indicate?',
        options: [
          'The user is traveling and roaming IP ranges confused geo-mapping',
          'A stolen session cookie from an infostealer infection',
          'A password spray that eventually guessed correctly',
          'A conditional access policy evaluating in the wrong order',
        ],
        answer: 1,
        explain:
          'Cookie-based auth means MFA was never challenged because the session was already authenticated — the infostealer signature. VPN exits and geo confusion are conceivable, but the lesson directs you to hunt the originating endpoint for the stealer infection.',
        hint: 'The impossible-travel section keys on which authentication method was used.',
      },
      {
        q: 'DC logs show one ordinary user requesting dozens of service tickets (event 4769, RC4 encryption) within minutes. What is happening?',
        options: [
          'DCSync replicating credential data from the domain',
          'A golden ticket forged with the KRBTGT hash',
          'Pass-the-hash reusing an NTLM credential',
          'Kerberoasting — service tickets cracked offline for passwords',
        ],
        answer: 3,
        explain:
          'Mass 4769 requests with RC4 encryption are the Kerberoasting anchor: any authenticated user can request tickets, then crack them offline. DCSync mimics replication, golden tickets need KRBTGT material, and pass-the-hash produces NTLM logons — none look like ticket bursts.',
        hint: 'The Kerberos attacks section lists detection anchors for the roasting techniques.',
      },
      {
        q: 'A stolen-session compromise is confirmed for a finance controller. The ticket proposes: reset password → revoke sessions → re-enroll MFA → close. What is wrong?',
        options: [
          'Nothing — that is the documented sequence',
          'Revocation must come first — active sessions and refresh tokens survive a password reset',
          'MFA re-enrollment should precede both steps',
          'The order is fine, but a reset also revokes OAuth grants automatically',
        ],
        answer: 1,
        explain:
          'Resetting first leaves the attacker working inside the live token — the eviction sequence is revoke sessions/tokens first, then reset, then re-enroll MFA if token theft is suspected, then audit grants and mailbox rules. Nothing about a password reset revokes grants (option D) or kills an established session.',
        hint: 'The sequence is numbered — step one kills current access.',
      },
      {
        q: 'Entra ID shows a third-party app newly granted Mail.Read and Files.Read.All via user consent, publisher unverified. What is the correct response?',
        options: [
          'Wait for the app to misuse data before acting — consent is a contract',
          'Reset the user\'s password only; the app grant is unaffected by identity response',
          'Revoke the grant and tokens, disable the app, then review the mailbox rules and forwarding it may have planted',
          'Block the app at the network firewall and consider the work done',
        ],
        answer: 2,
        explain:
          'Broad scopes plus an unverified publisher is the red flag itself — revoke tokens and the grant, disable the app service principal, then audit the mailbox rules and forwarding that are the persistence. Waiting (A) concedes the data; password-only (B) leaves the grant live; firewalls do not govern OAuth (D).',
        hint: 'The grant is the compromise — and check what it planted in the mailbox.',
      },
      {
        q: 'A domain controller shows replication-style directory access initiated from a member server\'s machine account, and the credential database appears dumped. Which technique matches?',
        options: [
          'DCSync — mimicking DC replication from a non-DC host to dump credential data',
          'Kerberoasting — a burst of 4769 requests with RC4 encryption',
          'A golden ticket — TGTs forged with the KRBTGT hash',
          'Pass-the-hash — NTLM network logons via NtLmSsp',
        ],
        answer: 0,
        explain:
          'DCSync\'s anchor is replication behavior from a host that is not a DC — legitimate replication is DC-to-DC. Kerberoasting looks like ticket-request bursts, golden tickets require KRBTGT material, and pass-the-hash produces NTLM type-3 logons; none resemble replication from a member server.',
        hint: 'Replication is supposed to be DC-to-DC only.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 7 — l2-03: network traffic analysis
  // ----------------------------------------------------------
  {
    id: 'l2-03',
    questions: [
      {
        q: 'Zeek conn.log shows one destination contacted every 60 seconds with a connection-interval CV of 0.05. What does this suggest?',
        options: [
          'Bursty human browsing to a popular site',
          'Machine-timed callbacks consistent with C2 beaconing',
          'A scheduled NTP synchronization loop',
          'Load-balanced traffic across several servers',
        ],
        answer: 1,
        explain:
          'A low coefficient of variation (stddev/mean) means metronomic, machine-timed callbacks — the beacon signature; human traffic is bursty with a high CV. Corroborate with domain age, JA3, and the owning endpoint process before declaring C2.',
        hint: 'The beaconing-math section defines one ratio that separates human from machine timing.',
      },
      {
        q: 'TLS traffic to a fresh domain shows a non-browser JA3 fingerprint even though the calling process is chrome.exe. What does this reveal?',
        options: [
          'Chrome is auto-updating its certificate store',
          'The site uses a wildcard certificate legitimately',
          'Packet capture dropped some handshake bytes',
          'The "browser" is imitated — a malware TLS client is talking',
        ],
        answer: 3,
        explain:
          'JA3 fingerprints the TLS client library, so a Python-requests-style fingerprint behind a chrome.exe process exposes impersonation — a classic C2 tell. Certificate stores and dropped bytes do not change the JA3 hash, and wildcard certs say nothing about the client.',
        hint: 'The TLS-metadata section covers which fingerprint identifies the client library.',
      },
      {
        q: 'Two log sources disagree about what a host sent overnight, and you suspect the intruder planted fake events. What evidence settles it?',
        options: [
          'The SIEM correlation rule that fired first',
          'The endpoint\'s own application log',
          'A second opinion from the log vendor',
          'Full packet capture — the pcap shows what actually crossed the wire',
        ],
        answer: 3,
        explain:
          'Logs report what a sensor thought happened; a pcap records what actually crossed the wire — the lesson\'s reason to pull captures when logs disagree, malware behavior needs confirming, exfil needs quantifying, or planted log events are suspected. Request early: most shops retain captures for days.',
        hint: 'One evidence type records the wire itself, not an interpretation.',
      },
      {
        q: 'Proxy logs show TLS sessions whose SNI is a mainstream CDN while the decrypted HTTP Host header points at an unrelated low-reputation domain. What is this?',
        options: [
          'Domain fronting — C2 camouflage behind a legitimate CDN front',
          'A misconfigured virtual host on the CDN',
          'Certificate pinning failing on the client',
          'Standard reverse-proxy load balancing',
        ],
        answer: 0,
        explain:
          'Domain fronting puts a legitimate CDN in the SNI while the Host header routes to the real C2 — the exact split the lesson names. A virtual-host misconfig is conceivable but would not carry a hostile Host header; pinning failures and load balancing do not produce this signature at all.',
        hint: 'SNI says one thing, the Host header says another.',
      },
      {
        q: 'A host sends four DNS TXT queries per minute to a single authoritative server, each subdomain 60 characters of high entropy. What is the assessment?',
        options: [
          'Normal CDN behavior — high-entropy labels are load-balancing hashes',
          'One odd query — single-packet noise is ignored per the lesson',
          'NTP misconfiguration generating lookup churn',
          'Meets the tunneling threshold — many TXT queries with >50-character high-entropy subdomains to one domain; join dns.log with the endpoint process',
        ],
        answer: 3,
        explain:
          'DNS tunneling\'s signature is sustained TXT traffic with long, high-entropy subdomains to one authoritative server — every element of this pattern. Load-balancing labels (A) do not persist at fixed cadence to a single resolver, NTP (C) is invented, and this is a sustained pattern, not a single odd packet (B).',
        hint: 'TXT + entropy + length + repetition — count how many boxes it ticks.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 8 — l2-06: malware triage and families
  // ----------------------------------------------------------
  {
    id: 'l2-06',
    questions: [
      {
        q: 'You catch ransomware actively encrypting files on three hosts. What is the correct first action?',
        options: [
          'Wait for encryption to finish, then image the disks',
          'Delete the ransom notes so users stop panicking',
          'Network-isolate the affected hosts immediately',
          'Email all staff asking them to save and log off',
        ],
        answer: 2,
        explain:
          'Ransomware spreads laterally via SMB in minutes, so network containment comes before anything else — you cannot investigate an estate that finished encrypting. Waiting, deleting notes, or broadcasting warnings all concede spread; payment decisions belong to legal and comms.',
        hint: 'The ransomware playbook orders containment ahead of evidence collection.',
      },
      {
        q: 'A detonation in your sandbox produced no network traffic and no file drops. What should you conclude?',
        options: [
          'Not an all-clear — corroborate with TI, strings, and the delivery chain',
          'The sample is benign and can be released',
          'The sandbox clock or network misfired — rerun once and accept it',
          'The hash must be wrong, so re-hash the sample',
        ],
        answer: 0,
        explain:
          'Modern malware sleeps, checks for VM artifacts, and geofences, so a boring detonation is one data point, not exoneration. Pair it with static TI on the hash, strings analysis, and the delivery chain before making any clearance decision.',
        hint: 'The detonation-discipline section lists the sandbox-evasion behaviors malware uses.',
      },
      {
        q: 'EDR quarantined a loader on one host; the hash sweep found nothing else. What does the lesson direct next?',
        options: [
          'Close the case — hash sweeps are the definitive scope tool',
          'Re-image every host in the same organizational unit as a precaution',
          'Sweep by behavior — mutexes, Run-value names, JA3 and C2 domains — because loader-stage hashes recompile faster than feeds update',
          'Wait 30 days for threat-intel feeds to accumulate hash sightings',
        ],
        answer: 2,
        explain:
          'The hash you caught is one stage of a chain that recompiles hourly — behavioral identifiers (mutex, persistence names, JA3, C2) outlive any hash and found six additional hosts in the worked case where a hash-only sweep found one. Waiting for feeds (D) cedes the window; blanket reimages (B) are disproportionate.',
        hint: 'Feeds update slower than loaders recompile — sweep what survives.',
      },
      {
        q: 'Triage classifies a sample as a RedLine-class infostealer that harvested browser passwords and cookies from one laptop. Which response does that family demand?',
        options: [
          'Credential resets and session revocation for the affected user — stealers feed session-hijack logins',
          'Nothing beyond deleting the binary — stealers self-extinguish',
          'Full estate reimage and executive escalation, as in ransomware',
          'Routing to legal, like an extortion case',
        ],
        answer: 0,
        explain:
          'Family identification guides response — a stealer means credential and session revocation everywhere the harvested passwords and cookies reach, because the follow-on play is session hijack. Deleting the binary (B) ignores what was already taken; estate-wide escalation (C) and legal routing (D) are ransomware posture, not stealer posture.',
        hint: 'Match the family to its follow-on play: cookies become hijacked sessions.',
      },
      {
        q: 'Ransomware encryption was stopped at two hosts. What does the playbook say to assume about the intrusion timeline?',
        options: [
          'The intrusion began when the first file encrypted',
          'Nothing else matters once encryption has stopped',
          'The technical hunt is gated on the payment decision',
          'The actor was likely inside for weeks — hunt pre-encryption credential theft, exfiltration and initial-access brokering',
        ],
        answer: 3,
        explain:
          'Ransomware is the finale — exfil, credential theft and access brokering typically precede encryption by weeks, so the hunt looks backward before it looks anywhere else. Treating first encryption as day one (A) or stopping the hunt (B) are the classic scope errors, and payment decisions belong to legal, not the technical timeline (C).',
        hint: 'Encryption is the last scene of the intrusion, not the first.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 9 — l2-05: threat intelligence operations
  // ----------------------------------------------------------
  {
    id: 'l2-05',
    questions: [
      {
        q: 'Per the Pyramid of Pain, which indicator costs the attacker the most when you detect or block it?',
        options: [
          'A file hash of the dropper',
          'The C2 domain name',
          'The C2 IP address',
          'Their TTPs — the behavioral pattern itself',
        ],
        answer: 3,
        explain:
          'TTPs sit at the pyramid\'s apex: matching behavior forces attackers to retrain and retool, while hashes are recompiled and IPs or domains rotated at trivial cost. Chasing atomic indicators blocks yesterday\'s attack, not tomorrow\'s.',
        hint: 'Bianco\'s pyramid ranks indicators by the pain blocking causes — check its top tier.',
      },
      {
        q: 'A feed supplies an IP address last observed eight months ago and never re-validated. What is the main risk of blocking it?',
        options: [
          'It guarantees you block a live attacker site',
          'False positives — the IP was likely reassigned to an innocent party',
          'It automatically earns high-confidence status with age',
          'Aged indicators become more reliable over time',
        ],
        answer: 1,
        explain:
          'Attackers rotate infrastructure and stale IPs get reassigned to innocent customers, so unvalidated old IOCs become false-positive machines. Confidence comes from multi-source corroboration, and decay schedules exist precisely because indicators expire.',
        hint: 'The IOC lifecycle section explains why indicators must be retired on schedule.',
      },
      {
        q: 'A sector ISAC alert describes a campaign\'s TTPs plus three atomic IOCs. Which routing matches the intelligence pyramid?',
        options: [
          'Strategic desk only — campaigns belong in executive briefings',
          'Campaign TTPs route to detection engineering and hunt priorities; the atomic IOCs route to block lists and alert enrichment',
          'Everything becomes hashes for the firewall — the only tier that acts',
          'Legal review first, since campaign attribution can be defamatory',
        ],
        answer: 1,
        explain:
          'Operational intel — campaigns and TTPs — feeds detection engineering and hunt; tactical observables feed block lists; strategic is industry-level appetite. Collapsing everything into hashes (C) discards the tier that never expires, and campaigns are exactly what the operational tier exists for (A under-uses it).',
        hint: 'Campaigns sit one tier above hashes — route them accordingly.',
      },
      {
        q: 'You add a C2 domain observed in your own incident to the blocklist. What must the entry carry for the IOC lifecycle to work?',
        options: [
          'Source, retrieval timestamp, confidence and a decay/review date',
          'Just the domain — blocklists index themselves',
          'The attacker\'s name and country for context',
          'A permanent pin, because indicators from your own incidents never expire',
        ],
        answer: 0,
        explain:
          'Every indicator is enriched and scored with source and timestamp recorded, applied, then decays on schedule — even your own incidents (the highest-fidelity source) expire as infrastructure rotates. Metadata-free entries (B) cannot be reviewed, attribution (C) is not confidence, and permanent pins (D) build the false-positive machine.',
        hint: 'Record where it came from and when to re-look at it.',
      },
      {
        q: 'A vendor report attributes a campaign to "APT-41 or a proxy thereof" and notes espionage-motivated exfiltration with no ransomware. How do you operationalize it?',
        options: [
          'Block every IP ever linked to the actor across vendor history',
          'Dismiss the report until a second vendor confirms the name',
          'Pre-position the ransomware playbook, since the name is known',
          'Copy the TTPs into detections and hunts, cite the attribution loosely, and let the espionage context shape your containment posture',
        ],
        answer: 3,
        explain:
          'The operator\'s rule is copy the TTPs, cite the attribution — names are probabilistic and political, but campaign context genuinely changes posture (an espionage actor that deploys no ransomware warrants different containment decisions). Stale IP blocklists (A) chase yesterday\'s infrastructure; dismissal (B) wastes context; C contradicts the report.',
        hint: 'Hold the name loosely; copy the behavior precisely.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 10 — l2-08: cloud security monitoring
  // ----------------------------------------------------------
  {
    id: 'l2-08',
    questions: [
      {
        q: 'CloudTrail records StopLogging issued by an IAM role that has never touched logging before. How should you treat it?',
        options: [
          'Page-worthy on its own — attackers disable the camera before acting',
          'Routine hygiene, since trails rotate automatically',
          'An auto-scaling artifact worth a ticket tomorrow',
          'A billing event misclassified in the control plane',
        ],
        answer: 0,
        explain:
          'Trail tampering (StopLogging/DeleteTrail) is page-worthy by itself because attackers blind telemetry before acting. Trails never rotate automatically, and auto-scaling or billing activity does not issue control-plane logging calls.',
        hint: 'The high-value cloud events list ranks trail tampering explicitly.',
      },
      {
        q: 'An AWS access key leaked in a public GitHub commit is confirmed abused. What is the correct first containment step?',
        options: [
          'Delete the access key immediately to cut access',
          'Wait until the commit is scrubbed from GitHub',
          'Deactivate the key first, preserving evidence, then rotate',
          'Change the IAM user\'s console password only',
        ],
        answer: 2,
        explain:
          'Deactivation cuts access while preserving forensic evidence; deletion destroys the investigation trail. GitHub scrapers abuse leaked keys within minutes, so scrubbing the commit helps nothing, and console passwords do not govern API-key access.',
        hint: 'The cloud investigation workflow covers deactivate-before-delete.',
      },
      {
        q: 'CloudTrail shows the deploy-ci IAM user calling DescribeInstances 40 times from a hosting ASN. Its policy allows only s3:PutObject to two buckets. What is the fastest context for judging this?',
        options: [
          'GuardDuty\'s severity score for the finding',
          'How many instances the account owns',
          'The identity baseline — what the policy says it should do versus what the log shows it doing',
          'Whether the hosting ASN appears on a commercial blocklist',
        ],
        answer: 2,
        explain:
          'The lesson\'s fastest context is the policy document: a CreateAccessKey or DescribeInstances that is terrifying for one identity is routine for another, so the baseline decides. Severity scores (A) and ASN reputation (D) are enrichment, and resource ownership (B) says nothing about permission.',
        hint: 'What should this identity do? The policy answers first.',
      },
      {
        q: 'CloudTrail shows a successful root-account ConsoleLogin from a new country, MFA satisfied. How is this treated?',
        options: [
          'High-value on its own — root should be quiet and MFA-enforced; investigate what the session did immediately',
          'Routine — root logins happen during billing reviews',
          'Benign, because MFA passed',
          'A sensor misattribution — root cannot log into the console',
        ],
        answer: 0,
        explain:
          'Root ConsoleLogin from an unusual ASN or country is on the high-value list — the root account should be quiet. MFA satisfaction proves nothing about who holds the session (the same fallacy as the identity lessons), billing-review normalization (B) defeats the guardrail, and root absolutely can log in (D is false).',
        hint: 'The high-value events list puts root on it for a reason.',
      },
      {
        q: 'After containing a compromised IAM user, the IR lead asks whether any data was actually read. Why are management events alone insufficient?',
        options: [
          'Management events are encrypted and unreadable',
          'CloudTrail only records failed actions',
          'Data-plane events such as S3 GetObject are logged separately — control-plane silence is not evidence of no exfiltration',
          'S3 does not generate loggable events',
        ],
        answer: 2,
        explain:
          'Control-plane and data-plane logging are separate surfaces: an investigation reading only management events misses GetObject-style reads — precisely where exfiltration hides. Management events are neither encrypted (A) nor failure-only (B), and S3 data events are among the most loggable (D).',
        hint: 'The camera on API calls is not the camera on file reads.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 11 — l2-09: vulnerability management
  // ----------------------------------------------------------
  {
    id: 'l2-09',
    questions: [
      {
        q: 'Two CVEs await triage: A scores CVSS 9.8, unexploited, on a lab VM; B scores 7.2, is in KEV, and is internet-facing. Which first?',
        options: [
          'A — CVSS severity governs all other factors',
          'Both — queue them for the same monthly patch cycle',
          'Whichever the scanner reported first',
          'B — KEV and exposure outrank raw CVSS every time',
        ],
        answer: 3,
        explain:
          'The working order is KEV > high-EPSS > high-CVSS on exposed assets > everything else — a 7.2 KEV outranks a 9.8 non-KEV. CVSS alone is context-blind; active exploitation and internet exposure define the real incident.',
        hint: 'The triage stack section states an explicit priority ordering.',
      },
      {
        q: 'A CVE was actively exploited on one server and you have patched it. What remains before the incident can close?',
        options: [
          'Nothing — a successful patch fully closes the case',
          'Hunt for persistence and follow-on activity — assume compromise until proven otherwise',
          'Only a reboot to flush memory-resident exploits',
          'Rescan to confirm the scanner no longer flags the host',
        ],
        answer: 1,
        explain:
          'Patching evicts the vulnerability, not the intruder — assume persistence until investigation proves otherwise and hunt exploitation signatures estate-wide. Reboots and rescans cannot rule out implanted persistence or stolen credentials.',
        hint: 'The vulnerability-driven-incidents section separates patching from eradication.',
      },
      {
        q: 'A CVE with public exploit code affects 6 internet-facing and 14 internal instances of the same product; the vendor patch is 9 days out. What splits the work queue first?',
        options: [
          'Alphabetical host order, so the ticket stays tidy',
          'CVSS score — patch the highest-scoring instances first regardless of exposure',
          'Whatever the scanner flagged most recently',
          'Exposure class — the 6 internet-facing instances jump to the emergency class with mitigations; the 14 internal instances stay on the normal track unless hunting finds exploitation',
        ],
        answer: 3,
        explain:
          'The same CVE on an internet-facing service and a lab VM are different incidents — exposure plus exploitability sets the emergency class while mitigations (WAF rules, feature disables) buy the 9 days. CVSS-only ordering (B) re-commits the mistake the triage stack exists to fix; A and C are not prioritization at all.',
        hint: 'Six of twenty hosts are reachable by anyone on the internet.',
      },
      {
        q: 'With the patch 9 days out, you apply WAF virtual patching and disable the affected API route. What exactly does this buy?',
        options: [
          'Eradication — the vulnerability is now gone from the estate',
          'Mitigation — the known exploit paths are blocked while the real patch schedules; it is not eradication',
          'Nothing — only vendor patches count in the triage stack',
          'Permanent immunity to future, different exploits of the same CVE',
        ],
        answer: 1,
        explain:
          'Virtual patching and feature disables block the known exploit paths during the gap — mitigation, not eradication; that distinction is the exact sentence leadership needs when asking whether a patch means the incident is over. Declaring eradication (A) overclaims, only-patches-count (C) abandons the window, and mitigations do not cover unknown variants (D).',
        hint: 'Buying nine days is not the same as removing the flaw.',
      },
      {
        q: 'The vulnerability queue floods with findings from an unauthenticated external scan. What does the lesson say the SOC must do with scanner output?',
        options: [
          'Trust it — vendors calibrate better than analysts can',
          'Disable unauthenticated scanning to save license capacity',
          'Validate it — know which scan type produced the finding, because unauthenticated scans report half the picture and produce false closures',
          'Re-run the same scan until the findings stabilize',
        ],
        answer: 2,
        explain:
          'Validating scanner noise is the SOC\'s role in the vulnerability program — authentication scope changes what a scan can see, and unvalidated findings produce false closures. Trusting output (A) abdicates, disabling the scans (B) blinds the program, and re-running the same blind scan (D) repeats the blind spot.',
        hint: 'Not all scans can see the same things — check the scan type first.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 12 — l2-10: containment, eradication, recovery
  // ----------------------------------------------------------
  {
    id: 'l2-10',
    questions: [
      {
        q: 'A workstation is confirmed compromised but nothing destructive is running. Which containment action is the default?',
        options: [
          'Network isolation via EDR — stops spread while preserving memory evidence',
          'Immediate power-off to freeze all attacker activity',
          'Disabling the local admin account on the host',
          'Leaving it online to observe the attacker indefinitely',
        ],
        answer: 0,
        explain:
          'Isolation stops spread yet keeps memory evidence (encryption keys, injected code) intact; power-off destroys that evidence and is reserved for active encryption or destructive attacks. Indefinite observation risks lateral movement while you watch.',
        hint: 'The containment-decisions section weighs each action against its evidence cost.',
      },
      {
        q: 'Which question gates exit from the eradication phase?',
        options: [
          'Did every endpoint return a clean antivirus scan?',
          'Has the attacker\'s C2 domain been sinkholed or expired?',
          'If the attacker still had their stolen key, could they get back in?',
          'Have users confirmed their applications work normally again?',
        ],
        answer: 2,
        explain:
          'Eradication ends only when every mechanism of return is gone — persistence removed, exploited vulnerabilities patched, stolen credentials rotated — so the stolen-key question gates exit. Clean AV scans and user sign-off prove nothing about reused credentials or missed persistence.',
        hint: 'The eradication section names one question that must be answered "no".',
      },
      {
        q: 'Mid-investigation you consider disabling the compromised user\'s account immediately. Which trade-off does the lesson flag?',
        options: [
          'Disabling an account also silently wipes its active sessions',
          'It halts identity abuse but tips the attacker that they are seen, which can accelerate destructive action or pivoting',
          'Account disables always require change-board approval first',
          'There are no side effects — disable freely and early',
        ],
        answer: 1,
        explain:
          'Account disable is loud: the lesson lists tipping the attacker as its cost, which shapes sequencing against quieter containment such as network isolation and IOC blocking. Session wiping is revocation\'s job (A is invented), no universal approval gate exists (C), and D denies the documented trade-off.',
        hint: 'Containment actions differ in how quietly they can be pulled.',
      },
      {
        q: 'One host had a commodity browser infection fully removed by EDR quarantine, with clean corroborating telemetry. Which choice does the lesson endorse?',
        options: [
          'Rebuild — the default applies to every infection without exception',
          'Power it off and ship it to forensics',
          'Clean it manually and skip the telemetry review',
          'Cleaning is acceptable for this clearly-bounded case — rebuild remains the default for confirmed compromises with implants',
        ],
        answer: 3,
        explain:
          'The rebuild default has one documented exception — clearly-bounded commodity infections with corroborating clean telemetry; the driver is that missing one implant costs more than an hour of reimaging, which is why real compromises still rebuild. Power-off (B) is for active encryption, and manual cleaning without corroboration (C) is undefended.',
        hint: 'The default has one narrow, documented exception.',
      },
      {
        q: 'Services are restored and alerts are quiet on day 10 of a 60-day recurrence watch. When does the incident formally close?',
        options: [
          'When the watch expires clean — not when the services came back',
          'The day services return, since the outage ended',
          'Immediately — quiet alerts are the closure signal',
          'Only after the annual audit reviews the incident report',
        ],
        answer: 0,
        explain:
          'Recovery restores service under monitoring, and the incident closes when the agreed 30–90 day watch expires clean — recurrence indicators (C2 domains, accounts, tools) were set precisely because quiet telemetry is silence, not evidence. Restoring service (B) and calm alerts (C) are the wrong gates, and audits (D) do not own closure.',
        hint: 'The watch period was agreed up front for exactly this moment.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 13 — l2-11: documentation and communication
  // ----------------------------------------------------------
  {
    id: 'l2-11',
    questions: [
      {
        q: 'Mid-incident, you suspect data exfiltration but cannot prove it yet. How should the timeline record this?',
        options: [
          'State it as confirmed to avoid confusing leadership',
          'Mark it with a confidence level (assessed/suspected) and cite the evidence source',
          'Omit it entirely until certainty is reached',
          'Record it without a timestamp since timing is unclear',
        ],
        answer: 1,
        explain:
          'Timeline entries carry UTC timestamp, event, evidence source, and confidence — disputed facts are marked assessed or suspected, never asserted or dropped. Asserting unproven claims or omitting them corrupts the record that audits and courts may read.',
        hint: 'The timeline section defines the four components of every entry.',
      },
      {
        q: 'A major incident is 45 minutes old with no new findings. What should you send stakeholders?',
        options: [
          'Nothing — updates only when material facts change',
          'A speculative root cause so executives have something to hold',
          'A request that everyone switch to direct messages for speed',
          'Cadence update: known, doing, needed, and the next update time',
        ],
        answer: 3,
        explain:
          'Fixed-cadence updates — even "still scoping, no change" — stop rumor from filling the silence; speculation misleads leadership and DMs scatter the record. The format is know/doing/need/next-update, delivered in the designated war-room channel.',
        hint: 'The status-updates section argues cadence beats completeness.',
      },
      {
        q: 'A warehouse worker asks what they must do after a phishing campaign hit their site. Which register fits this audience?',
        options: [
          'The full IOC list with JA3 hashes and detection queries',
          'An operational brief: phase, scope, next actions',
          'A business-impact paragraph with risk decisions',
          'Short, kind, zero blame — what to do and by when',
        ],
        answer: 3,
        explain:
          'The five-register table maps users to short, kind, no-blame instructions; IOCs belong to SOC peers (A), phase/scope/next to the IR lead (B), and business impact to executives (C). Sending the wrong register either drowns the reader in jargon or alarms them without direction.',
        hint: 'One incident, five translations — users get the shortest one.',
      },
      {
        q: 'Six weeks after closure, an insurer asks you to substantiate that the proxy extracts cited in the report are unaltered. What makes the answer take minutes?',
        options: [
          'The analyst\'s recollection of the collection session',
          'Hashes recorded at creation plus a custody log of every transfer',
          'The vendor\'s SLA attestation letter',
          'A screenshot of the SIEM dashboard taken during the incident',
        ],
        answer: 1,
        explain:
          'Copies are hashed (SHA-256) at creation with tool and version recorded, every transfer is logged (who, when, why, how), and storage is the restricted case store — that is what survives insurers, auditors and courts. Memory (A) and attestations (C) prove nothing, and a screenshot (D) shows a display, not the evidence.',
        hint: 'One row per touch, recorded the day it happened.',
      },
      {
        q: 'A post-incident review produced a strong timeline discussion but no tracked follow-up items. What does the lesson call this?',
        options: [
          'A success — the discussion is the deliverable',
          'An efficient meeting that saved the team an hour',
          'Theater — reviews change outcomes only through action items with owners and dates, reviewed at 30 and 90 days',
          'A legal risk that requires deleting the minutes',
        ],
        answer: 2,
        explain:
          'The part that changes the future is owned, dated action items — new detections, log-source fixes, process changes — verified at 30/90 days; without follow-through the review is theater. Discussion alone (A) and time saved (B) produce no change, and deleting records (D) invents a rule the lesson never states.',
        hint: 'The blameless tone enables honesty; tracked items create change.',
      },
    ],
  },
  // ----------------------------------------------------------
  // Curriculum lesson 14 — l2-14: Diamond Model & Pyramid of Pain
  // ----------------------------------------------------------
  {
    id: 'l2-14',
    questions: [
      {
        q: 'Of the four Diamond Model vertices, which one does your telemetry almost never directly observe?',
        options: [
          'Victim — hosts and accounts are usually only inferred',
          'Capability — malware binaries cannot be seen by EDR',
          'Adversary — it is inferred from patterns, never seen directly',
          'Infrastructure — attacker IPs are unknowable in advance',
        ],
        answer: 2,
        explain:
          'Adversary is the inference vertex: you observe capability, infrastructure and victim behavior, and attribute an actor only from converging patterns (infrastructure overlap, capability reuse, tempo). Victim and Capability are telemetry-rich, and infrastructure is exactly what pivots reveal — none of them is the structurally invisible one.',
        hint: 'Which vertex is a conclusion rather than an observation?',
      },
      {
        q: 'A beacon lands from a workstation to a fresh C2 IP. Which Diamond pivot is the scoping question for blast radius?',
        options: [
          'Infrastructure→Victim: which other internal hosts touched this IP, domain or certificate in the window ±7 days',
          'Capability→Adversary: which actor family owns this beacon framework',
          'Victim→Infrastructure: what else this host has ever talked to',
          'Adversary→Capability: what tools the attributed actor prefers',
        ],
        answer: 0,
        explain:
          'Blast radius is an infrastructure→victim walk: the same IP, domain, cert fingerprint or hosting pattern across all internal logs over a ±7-day window. Capability→Adversary is the attribution sanity-check, and Victim→Infrastructure is host-context enrichment — valuable, but neither answers "who else is hit" first.',
        hint: 'Start from what the attacker rented, not from what they built.',
      },
      {
        q: 'You block the SHA-256 of a malicious loader fleet-wide. In Pyramid of Pain terms, what did that accomplish?',
        options: [
          'A durable defeat — the family cannot operate without that file',
          'A level-1 pause — recompile or repack defeats it tonight, so the real win is the retrohunt that scoped prior execution',
          'A level-6 TTP detection — hashes measure behavior chains',
          'Nothing — hashes of malware are never useful operational data',
        ],
        answer: 1,
        explain:
          'Hashes sit at the trivial level: public builders and packers rotate them for free, so the block buys a quiet night at most. The lasting value of the hash hit is the fleet-wide retrohunt it triggers — "where else did THIS file run" — plus extracting artifacts that survive recompilation. Never-hash (D) is wrong: it is the best scoping indicator you get for free.',
        hint: 'The block is the pause button; the retrohunt is the deliverable.',
      },
      {
        q: 'Why does an imphash hunt succeed where the exact-file hash hunt returned zero hits?',
        options: [
          'Imphash is a stronger cryptographic hash of the same file',
          'Imphash is computed by the SIEM, so it searches more logs',
          'Imphash only matches signed binaries, which malware avoids',
          'Imphash covers the import-table fingerprint, which survives recompilation — a level-4 artifact rather than a level-1 identity',
        ],
        answer: 3,
        explain:
          'Imphash fingerprints the import table of the PE: recompile or repack the loader and the SHA-256 changes while the import fingerprint often persists. That is the pyramid upgrade in action — trading a trivial-to-rotate identity for an artifact the attacker must actually re-engineer to evade.',
        hint: 'The pyramid rewards indicators that survive the attacker\'s cheapest countermove.',
      },
      {
        q: 'A partner shared details marked TLP:AMBER. Your report goes to a community working group (TLP:GREEN audience). What may you include?',
        options: [
          'Everything — your report, your marking rules',
          'The AMBER details, since the working group is also trusted',
          'Nothing from the AMBER package — quoting it into a GREEN report is an AMBER disclosure; the marking travels with the information',
          'Only the IOCs — indicators are exempt from TLP markings',
        ],
        answer: 2,
        explain:
          'TLP is inherited with the content: AMBER means your organization and need-to-know partners, and a community mailing does not qualify. Recipients may only down-mark with sender permission — so either request the sender\'s OK, or restate the finding without the protected details. IOC exemption (D) does not exist.',
        hint: 'When unsure, inherit the stricter marking — it is the reflex that keeps you employed.',
      },
    ],
  },
]

/** Module assessments (rewind quizzes) — 5 questions per module,
 *  keyed to the Academy 2.0 SOC-201 module ids, each covering that
 *  module's lessons with a mix of recall and scenario decisions. */
export const L2_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    // soc201-m1 — Investigation Methodology (l2-12 methodology, l2-04 ATT&CK)
    id: 'soc201-m1',
    questions: [
      {
        q: 'An escalation lands: "scope this compromise." What does the methodology demand before the first query?',
        options: [
          'A written investigative question — it decides which sources to pull and in what order',
          'The largest available log pile, to avoid missing anything',
          'Immediate containment of every host in the subnet',
          'A formal interview with the analyst who raised the alert',
        ],
        answer: 0,
        explain:
          '"Which hosts did this credential touch?" pulls different sources than "did data leave?" — the question is written first, sources are ranked by availability and decay, and collection follows. The anti-pattern is index-random queries into the biggest pile, which produce facts about everything and answers about nothing.',
        hint: 'Sources are chosen by the question, never the other way around.',
      },
      {
        q: 'You must prove what a host downloaded three days ago. Which statement reflects the lesson\'s source ranking?',
        options: [
          'Disk images decay fastest, so image the host immediately',
          'Pcaps roll off in days, EDR telemetry in weeks, disk images last — query in that availability order',
          'Order does not matter once legal approves the collection',
          'Backups come first because they are immutable',
        ],
        answer: 1,
        explain:
          'Sources are ranked by availability and decay — pcaps roll off in days, EDR in weeks, disk images last — so the retention clock sets the query order. Imaging first (A) inverts it, approval gates (C) are invented, and backup immutability (D) says nothing about network-evidence availability.',
        hint: 'Retention clocks, not preference, set the collection order.',
      },
      {
        q: 'You inherit a closed ticket labeled only "Emotet" on one host. Walking the ATT&CK tactics forward, what is the discipline\'s most likely payoff?',
        options: [
          'Missed persistence or credential access the alert never checked — Run keys, LSASS events — found inside a closed ticket',
          'Confirmation that the malware family name was correct',
          'A longer malware writeup for the vendor portal',
          'Automatic re-imaging of every host in the department',
        ],
        answer: 0,
        explain:
          'The tactic walk ("how do they stay? what did they take?") is how the lesson\'s review found an HKCU Run key and an LSASS access inside a ticket everyone had closed — family labels map nothing durable, and re-imaging (D) is a containment decision, not an analysis payoff.',
        hint: 'Walk persistence and credential-access tactics even after closure.',
      },
      {
        q: 'You export a memory image and two event-log extracts from a suspect host. What is the L2 minimum for each artifact?',
        options: [
          'A folder name containing the incident number',
          'An email to the IR lead describing the export',
          'Nothing — internal-only cases never become legal matters',
          'SHA-256 at creation, a custody-log entry, and the tool and version recorded alongside',
        ],
        answer: 3,
        explain:
          'The L2 minimum on every case: hash at creation, one custody-log row per touch, tool and version recorded — cases change legal character months later, and a collection whose handlers cannot be listed may be excluded exactly when it matters. Folder names and emails (A, B) are not custody; C is the exact fallacy the lesson rebuts.',
        hint: 'Three things per artifact — one is a row in a log.',
      },
      {
        q: 'A reviewer asks why the report labels the VPN-to-RDP actor link "assessed" rather than confirmed. What is the method answer?',
        options: [
          '"Assessed" is a synonym for confirmed with fewer characters',
          'The label hedges legal liability and carries no analytic meaning',
          'Multiple consistent facts support the link but no direct artifact connects the two logons — so it stays visibly labeled',
          'The label means the analyst lacks confidence in the SIEM',
        ],
        answer: 2,
        explain:
          'Confirmed means artifact in hand; assessed means multiple consistent facts without a direct artifact; suspected means one weak signal — the VPN-to-RDP link stays assessed until process attribution or a session artifact connects them. Labels are what keep the report from becoming fiction with timestamps (A, B and D all misread them).',
        hint: 'Three labels — pick the one the artifact in hand can prove.',
      },
    ],
  },
  {
    // soc201-m2 — Advanced Windows Investigation (l2-01)
    id: 'soc201-m2',
    questions: [
      {
        q: 'Sysmon shows certutil.exe with a fresh 3.1 MB inbound connection to an unknown IP on a workstation. Which query answers "is this LOLBin abuse" fastest?',
        options: [
          'Join Sysmon 1 to Sysmon 3 by process GUID — a system binary making network connections is the signature',
          'Compare the certutil.exe file hash against the OS component store',
          'Check whether certutil appears on the EDR allowlist',
          'Review the host\'s prefetch directory for earlier runs',
        ],
        answer: 0,
        explain:
          'The one-line detection pairs process creation (event 1) with network connection (event 3) on the same GUID — a certificate utility transferring megabytes is never certificate work. Hashes, allowlists and prefetch add context but do not express the abuse pattern itself.',
        hint: 'Two event IDs, one process GUID, one query.',
      },
      {
        q: 'Sysmon 10 shows lsass.exe access from a backup-agent process with grantedAccess 0x1410, occurring nightly across 200 endpoints. What is the call?',
        options: [
          'Confirmed credential dumping — any LSASS touch qualifies',
          'A zero-day in the backup agent\'s updater',
          'The vendor-documented benign pattern — the caller and the access mask decide, not the target alone',
          'A Sysmon configuration error duplicating events',
        ],
        answer: 2,
        explain:
          'Backup agents and EDR touch LSASS routinely; without the caller-plus-grantedAccess check this escalates as theft and burns credibility — with it, the hunt shifts to true anomalies (0x1010-style access from non-EDR processes). Option A is precisely the escalation mistake the lesson warns against.',
        hint: 'The access mask and the caller decide — not the target image.',
      },
      {
        q: 'A process tree reads outlook.exe → winword.exe → cmd.exe → powershell.exe -enc <base64> → dropper.exe. What does the tree narrate?',
        options: [
          'An Office repair sequence triggered by a bad update',
          'Normal mail-flow automation on a shared mailbox',
          'A scheduled defragmentation chain',
          'Phishing attachment → macro → encoded PowerShell → payload, readable bottom-up in one glance',
        ],
        answer: 3,
        explain:
          'Parent-child chains narrate the infection story — a mail client spawning Office spawning a shell spawning an encoded interpreter is the classic phishing-to-payload shape. The lesson reads trees bottom-up so the whole delivery story appears in one query; the benign alternatives (A-C) do not survive the command line.',
        hint: 'Each arrow is a decision someone\'s code made.',
      },
      {
        q: 'Injection has broken the process story — a signed svchost shows a bizarre command line with no service context. Which pivot set does the lesson prescribe?',
        options: [
          'Reboot the host and rebuild the tree afterwards',
          'Hash, network and timeline',
          'User profile, browser history and desktop artifacts',
          'Event 7045 alone',
        ],
        answer: 1,
        explain:
          'When parentage cannot be trusted, hash, network and timeline carry the case — none of them depend on the process tree. Rebooting (A) destroys the very state you need; C is unrelated to execution analysis; a single persistence source (D) cannot reconstruct a broken execution story.',
        hint: 'Three sources survive when parentage lies.',
      },
      {
        q: 'During a Windows investigation you need per-process visibility into which domains each process resolved. Which Sysmon event answers this?',
        options: [
          'Event 13 — registry value sets',
          'Event 11 — file creations',
          'Event 22 — DNS queries, mapping C2 or DGA domains to the asking process',
          'Event 8 — remote thread creation',
        ],
        answer: 2,
        explain:
          'Sysmon 22 records DNS queries with the asking process — the pivot for DGA domains and C2 attribution. Event 13 answers persistence questions, 11 answers where payloads landed, and 8 answers injection; each ID answers one investigation question, which is how the lesson\'s table is organized.',
        hint: 'One event ID turns domain lookups into per-process evidence.',
      },
    ],
  },
  {
    // soc201-m3 — Persistence and Suspicious Execution (l2-13)
    id: 'soc201-m3',
    questions: [
      {
        q: 'An analyst investigating a suspicious service keeps querying Sysmon EID 1 and finds nothing new. What have they confused?',
        options: [
          'EID 1 with DNS event 22',
          'Service installation (7045, Security log) with process creation (Sysmon 1) — different events answering different questions',
          'Sysmon 10 with Sysmon 11',
          'Security log filtering with Sysmon tagging',
        ],
        answer: 1,
        explain:
          '7045 records a new service being installed (name, path, start type, installer); EID 1 records process creation — including svchost instances hosting already-installed services. Investigating the wrong event produces confident reports about the wrong thing; the pattern is: judge the path on 7045, find the writer via EID 1.',
        hint: 'One event says "installed" — the other says "executed".',
      },
      {
        q: 'Sysmon EID 1 shows PSEXESVC.exe spawning as SYSTEM on an application server. Where does the lesson send you next?',
        options: [
          'The Windows Update history, for a PsExec patch',
          'The print spooler queue',
          'Nowhere — PsExec is always the administrators\' own tooling',
          'Back to the Security log for the 7045 that installed the service, and to who installed it',
        ],
        answer: 3,
        explain:
          'PSEXESVC under SYSTEM is the remote-execution artifact — pivot to 7045 to find when the service was installed and by whom, then check that identity against change windows. Assuming PsExec is always benign (C) is exactly the assumption attackers rely on; the update history and spooler (A, B) are noise.',
        hint: 'The install event carries the account that wrote it.',
      },
      {
        q: 'A persistence sweep on a compromised host came back clean for Run keys, scheduled tasks and services. What can still hide a filter-plus-consumer pair?',
        options: [
          'WMI event subscriptions in root\\subscription — no new file, no Run key; check EID 19/20/21 or query the namespace via EDR',
          'The recycle bin',
          'The hosts file',
          'Internet Explorer zone settings',
        ],
        answer: 0,
        explain:
          'WMI subscriptions bind a trigger to a consumer with no new file on disk and nothing in Run keys, which is why the namespace query or Sysmon 19/20/21 is the only reliable check — include them or the sweep is not a sweep. The other options are not persistence mechanisms the lesson checks.',
        hint: 'The stealthiest persistence never touches disk.',
      },
      {
        q: 'Event 4698 registers a task under \\Updates\\PatchService that executes a VBS from AppData at every logon. What completes the judgment?',
        options: [
          'The task name — "PatchService" is vendor-flavored and therefore legitimate',
          'Nothing — 4698 alone is conclusive either way',
          'The task\'s icon in Task Scheduler',
          'The task XML — the trigger, action and running account decide, never the Microsoft-flavored name',
        ],
        answer: 3,
        explain:
          'Read the event for the author and the XML for the behavior: trigger (logon), action (VBS from AppData), account context — that triplet judges persistence, and camouflage lives precisely in vendor-like folder names. Trusting the name (A) is the lesson\'s named trap; the event alone (B) lacks the action detail.',
        hint: 'Camouflage lives in the folder name; behavior lives in the XML.',
      },
      {
        q: 'Defender raised an AMSI block on a script; minutes later the same logic re-executes in small chunks. What does the lesson call this?',
        options: [
          'A Defender bug — scripts routinely re-run after signature updates',
          'An evasion attempt — and a finding in itself, independent of whether the payload ultimately ran',
          'Normal PowerShell module autoloading',
          'A symptom of a corrupted PSModulePath',
        ],
        answer: 1,
        explain:
          'An AMSI block followed by chunked re-execution is scripted evasion of the antimalware scan interface — the behavior is a finding even if execution failed. Legitimate admin -enc use is judged by parent process and user context; module autoloading (C) and path corruption (D) do not follow blocks in chunks.',
        hint: 'The retry pattern after a block is the tell.',
      },
    ],
  },
  {
    // soc201-m4 — Linux Investigations (l2-02)
    id: 'soc201-m4',
    questions: [
      {
        q: 'On a confirmed-compromised Linux web server, which set belongs to the persistence step of the ordered sweep?',
        options: [
          'Windows registry Run keys and WMI subscriptions',
          'Browser extensions and desktop wallpaper settings',
          'Per-user crontabs, /etc/cron*, systemd timers and ~/.ssh/authorized_keys',
          'The dpkg cache and /proc/cpuinfo',
        ],
        answer: 2,
        explain:
          'The Linux persistence sweep covers cron (per-user and /etc/cron*), systemd timers and user units, and authorized_keys — one mechanism found is never a reason to stop. Registry and WMI (A) are Windows artifacts; B and D are not persistence locations at all.',
        hint: 'Four places a job or a key can wait for the next login.',
      },
      {
        q: 'auth.log shows "Accepted publickey" for an interactive account from a hosting-range IP at 03:12Z, with sudo to root two minutes later. What does the lesson read from this?',
        options: [
          'The authentication story — key-based entry from unexpected infrastructure plus immediate escalation; treat as compromise and correlate with process and network evidence',
          'A broken SSH agent on the user\'s laptop',
          'Routine cron maintenance using key authentication',
          'An expired certificate rotating automatically',
        ],
        answer: 0,
        explain:
          'auth.log gives the story: Accepted publickey/password lines from strange IPs plus sudo escalation is the intrusion sequence, and the sweep then correlates process, network and persistence. The benign options (B-D) explain away exactly the pattern the lesson flags as the intrusion narrative.',
        hint: 'Accepted logins from strange IPs plus sudo — read them in sequence.',
      },
      {
        q: 'Where does the ordered sweep direct the file-drop check on a Linux host?',
        options: [
          '/usr/share/doc and the package cache',
          '/tmp, /dev/shm and /var/tmp, plus recently modified executables via find / -mtime -2 -type f -executable',
          'The user\'s Desktop folder only',
          '/var/log/journal',
        ],
        answer: 1,
        explain:
          'World-writable staging directories (/tmp, /dev/shm, /var/tmp) and freshly modified executables are the drop check — hidden files with leading dots live there too. Package documentation, Desktop folders and journals (A, C, D) are not where implants stage.',
        hint: 'Three world-writable directories and a find by modification time.',
      },
      {
        q: 'You suspect a system binary was replaced on a Debian server. Which lesson check verifies it?',
        options: [
          'debsums (or rpm -Va on RPM distros) to detect replaced binaries',
          'df -h for disk usage anomalies',
          'uptime for unexplained reboot history',
          'history for the operator\'s recent commands',
        ],
        answer: 0,
        explain:
          'The integrity step uses package verification (debsums, rpm -Va) alongside immutable-bit checks (lsattr) to find replaced or protected binaries. Disk usage, uptime and shell history (B, C, D) answer different questions and none validates file integrity.',
        hint: 'The package manager remembers what its files should be.',
      },
      {
        q: 'meridian-web-03 shows roughly 40 MB outbound to one hosting IP across three days from the apache account. Why does the lesson size egress in megabytes?',
        options: [
          'To inflate the incident for executive attention',
          'Because megabyte-scale transfers always mean database dumps',
          'Because byte counts cannot be measured on Linux',
          'To quantify what left during the session window — sizing changes the severity call and the notification conversations that follow',
        ],
        answer: 3,
        explain:
          'The quantitative question — bytes out over the session window versus baseline — turns a technical finding into a business-credible report: 40 MB reads as hand-orchestrated database querying rather than bulk exfiltration, which changes severity and notification decisions. Inflation (A) and assumption (B) are the opposite of sizing.',
        hint: 'The number decides whether legal gets a page or a memo.',
      },
    ],
  },
  {
    // soc201-m5 — Identity and Authentication Attacks (l2-07)
    id: 'soc201-m5',
    questions: [
      {
        q: 'A user reports 14 MFA push prompts at 02:00 before approving one just to stop the noise. What is the classification and the fix?',
        options: [
          'A misconfigured authenticator app — re-enroll the device',
          'Push-notification latency from the provider',
          'MFA fatigue (push bombing) — spam prompts until a tap; deploy number matching or phishing-resistant MFA and treat the account as entered',
          'A sync issue between the phone and Entra ID',
        ],
        answer: 2,
        explain:
          'Repeated prompts until one is approved is MFA fatigue — and the approval means the attacker is in with valid credentials, so resets and revocation follow. The defenses are number matching and FIDO2/passkeys; blaming the app, the provider or sync (A, B, D) leaves the stolen password valid.',
        hint: 'The volume and the hour are the signature; the tap is the breach.',
      },
      {
        q: 'A user\'s password AND MFA both passed, yet the attacker holds the live session from their own infrastructure. Which technique is this?',
        options: [
          'AiTM phishing — a proxy page harvested the session token, so both factors pass and the attacker still owns the session',
          'Password spraying — many accounts against weak passwords',
          'AS-REP roasting — offline cracking of no-pre-auth account hashes',
          'A silver ticket — a forged service ticket for targeted access',
        ],
        answer: 0,
        explain:
          'Adversary-in-the-middle proxies sit between user and the real login and steal the session token — password and MFA pass, and the session is still owned; the defense is phishing-resistant MFA bound to origin. Spraying (B) fails before MFA, and roasting (C) or silver tickets (D) never involve the user typing anything.',
        hint: 'Both factors passed because the proxy replayed them.',
      },
      {
        q: 'A directory review finds accounts with "do not require Kerberos preauthentication" enabled. What risk does the lesson attach?',
        options: [
          'None — it is a compatibility default for legacy clients',
          'Automatic account lockout after three failed attempts',
          'AS-REP roasting — those accounts leak crackable hashes to any authenticated requester',
          'Golden tickets forged from the KRBTGT hash',
        ],
        answer: 2,
        explain:
          'Accounts without pre-authentication leak crackable AS-REP hashes to anyone who asks — offline cracking follows, so the flag is a finding, not a default. Lockout policy (B) is unrelated, and golden tickets (D) require KRBTGT material, which this flag does not expose.',
        hint: 'The flag lets anyone request a crackable blob without the password.',
      },
      {
        q: 'Security log shows a burst of 4624 Type 3 network logons with logon process NtLmSsp from one workstation toward many servers. What is the read?',
        options: [
          'NTLM reuse at scale — the pass-the-hash family signature; hunt the source for credential material and remember resets alone do not evict',
          'A file-share migration executed properly',
          'Normal print-server authentication',
          'A broken DNS resolver falling back to NTLM',
        ],
        answer: 0,
        explain:
          'NTLM network logons from one host toward many servers is the pass-the-hash pattern — and the reason a password reset alone does not evict: sessions and tickets must be revoked too. Normalizing it as migration or printing (B, C) accepts exactly the anomaly, and DNS has no role in logon type (D).',
        hint: 'One host authenticating as the same user to many servers.',
      },
      {
        q: 'After evicting a stolen session, which artifact set defines the actual breach scope?',
        options: [
          'The sign-in risk score alone',
          'The number of MFA prompts the user received',
          'The attacker IP\'s reputation history',
          'What the session touched — mailbox audit reads, inbox rules and forwarding planted, OAuth grants approved, files downloaded',
        ],
        answer: 3,
        explain:
          'Scoping identity incidents to the login event misses the breach: the mailbox rules, grants and file activity performed by the session are the actual impact, and they persist after the session dies. Risk scores and prompt counts (A, B) describe the entry, not what was taken.',
        hint: 'The login was the door; the scope is what was carried out.',
      },
    ],
  },
  {
    // soc201-m6 — Endpoint and Network Correlation (l2-03)
    id: 'soc201-m6',
    questions: [
      {
        q: 'conn.log shows a coefficient of variation of 0.09 across 288 connections to a fresh domain. What does the lesson require before the word C2 appears in a ticket?',
        options: [
          'Nothing — a low CV alone proves C2',
          'A manager\'s sign-off on the ticket wording',
          'Three independent corroborators — timing plus, for example, domain age, JA3 fingerprint and the endpoint process owning the traffic',
          'A 30-day passive observation window with no action',
        ],
        answer: 2,
        explain:
          'One corroborator is a hypothesis; the SOC standard in the lesson is three independent ones — timing (the CV math), fingerprint/domain age, and endpoint process attribution — before the C2 word appears. Low CV alone (A) is exactly the overreach warned against, and month-long passivity (D) is not a control.',
        hint: 'The lesson counts corroborators, not days.',
      },
      {
        q: 'Which Zeek log lets you sweep the fleet for a payload\'s hash without re-reading the pcap?',
        options: [
          'conn.log — connection bytes and duration',
          'dns.log — query names and answers',
          'weird.log — protocol anomaly notices',
          'files.log — transfers carved from traffic, with hashes',
        ],
        answer: 3,
        explain:
          'files.log carves transferred files out of the traffic and records their hashes, turning one host\'s payload into an instant fleet-wide hash sweep. conn, dns and weird logs carry connection metadata, query names and protocol oddities — never file digests.',
        hint: 'One log carves files straight out of the stream.',
      },
      {
        q: 'ssl.log shows a 9-day-old domain with a Let\'s Encrypt certificate and a JA3 fingerprint matching no browser build in your inventory. What does the lesson conclude about encrypted traffic?',
        options: [
          'Plenty is visible: SNI, certificate age and the client-library fingerprint usually decide the case without decrypting a byte',
          'Nothing — encryption hides all useful metadata',
          'Only the destination IP address is visible',
          'The content decrypts itself if the certificate is untrusted',
        ],
        answer: 0,
        explain:
          'TLS metadata — SNI, JA3/JA3S, certificate age, timing and volume — remains visible, and a fresh domain with a Let\'s Encrypt cert plus a non-browser JA3 is the taught C2 shape. Declaring encryption invisible (B) is the unsupported conclusion in reverse; tying content to certificate trust (D) misunderstands TLS.',
        hint: 'The handshake leaks who is talking, not what they say.',
      },
      {
        q: 'A host moves 8 GB/day to a cloud-storage endpoint — triple its 90-day baseline — in small persistent transfers. Which taught pattern fits?',
        options: [
          'Backup-agent behavior by definition',
          'QUIC protocol upgrade noise',
          'CDN prefetching',
          'Slow-drip exfiltration — small persistent outbound transfers to cloud storage; quantify bytes out against that host\'s own baseline',
        ],
        answer: 3,
        explain:
          'The quantitative exfil question is bytes out over time versus the host\'s own baseline — small persistent transfers to storage endpoints are the slow-drip pattern, often fronting on archive or backup endpoints. Assuming backup (A) or upgrade noise (B) is exactly what the baseline comparison exists to test.',
        hint: 'Compare the host to itself, not to the fleet average.',
      },
      {
        q: 'Given a pcap, what is the lesson\'s method for reading an attack exchange?',
        options: [
          'Read the hex dump of the whole file top to bottom',
          'Filter to the suspect host, sort by time, Follow TCP Stream on the interesting conversation, and export objects if payloads are needed',
          'Load it into a spreadsheet and count packets',
          'Watch the Wireshark expert-info panel for a verdict',
        ],
        answer: 1,
        explain:
          'The five core filters plus Follow TCP Stream turn a pcap into a transcript of the request/response exchange, and Export Objects recovers transferred payloads without leaving Wireshark. Hex dumps (A) and packet counts (C) produce neither narrative nor artifacts, and expert info (D) is hints, not verdicts.',
        hint: 'Narrow to the host, then follow the one conversation that matters.',
      },
    ],
  },
  {
    // soc201-m7 — Malware Triage (l2-06 malware triage, l2-05 threat intel)
    id: 'soc201-m7',
    questions: [
      {
        q: 'Which set of questions defines L2 malware triage — and what is explicitly out of scope?',
        options: [
          'Reversing the binary to source level — full RE is the L2 deliverable',
          'What is it, what does it do, where did it come from, where else is it, what IOCs — with full reverse engineering left to the malware team',
          'Family naming from icon and filename alone',
          'Legal notification thresholds and breach costing',
        ],
        answer: 1,
        explain:
          'Triage answers the five questions via TI, sandbox and endpoint telemetry — full reverse engineering is L3/malware-team work. Icon and filename classification (C) is social engineering, not analysis, and legal costing (D) belongs to other functions.',
        hint: 'Five questions on shift — the sixth belongs to another team.',
      },
      {
        q: 'You caught a dropper\'s macro on one host. What does the delivery-chain model tell you to hunt next?',
        options: [
          'Nothing — the macro is the whole attack',
          'Only the ransom note, for attribution',
          'What the dropper fetched (the loader) and what the loader ran (the payload) — stages may live on disk only briefly',
          'The user\'s inbox for follow-up phishing attempts',
        ],
        answer: 2,
        explain:
          'Dropper → loader → payload staging means each neighbor reveals more of the chain and its fleet footprint — fileless stages keep everything in memory, so a single-stage hunt is how patient zero\'s peers stay compromised. Treating the macro as the whole attack (A) is the classic under-scope.',
        hint: 'The hash you hold is one link of several.',
      },
      {
        q: 'After a controlled detonation, which two report sections does the lesson call the best sweep pivots?',
        options: [
          'Mutexes and JA3 — behavior-grade identifiers that outlive hash churn',
          'The screenshot gallery and the file size',
          'The vendor\'s logo and report ID',
          'The sample\'s compile timestamp alone',
        ],
        answer: 0,
        explain:
          'Mutexes and JA3 are behavior-grade identifiers — fleets recompile hashes but rarely change the mutex or the TLS client library, so they make the best fleet-wide pivots. Screenshots, sizes, logos and timestamps (B-D) identify the sample, not its siblings.',
        hint: 'Hunt on what the malware does, not what it weighs.',
      },
      {
        q: 'A feed package contains a JA3 matching your own last quarter\'s incident, a domain in a subnet that hosted your historic C2, and an 8-month-old IP. How do you treat them?',
        options: [
          'Block all three instantly and close the ticket',
          'Hunt the JA3 and the domain — higher-pyramid indicators with internal corroboration — and reject the stale IP as likely reassigned',
          'Ignore the JA3, since TLS fingerprints cannot be hunted',
          'Buy premium intel before acting on any of the three',
        ],
        answer: 1,
        explain:
          'Pyramid ranking plus internal corroboration sends the JA3 and domain into hunts with confidence and decay dates recorded; an 8-month-old unvalidated IP is a false-positive generator — infrastructure gets reassigned to innocent parties. Wholesale blocking (A) imports the false-positive risk, and JA3 hunts are standard (C is false).',
        hint: 'Rank by pain and by age before you block anything.',
      },
      {
        q: 'Detonation and telemetry profile a sample as a RAT loader: persistence, 55-second beaconing, no credential access observed yet. Which response package fits the family?',
        options: [
          'Host rebuilds for affected endpoints, C2 blocking, conditional credential resets, and a same-day IOC package to detection engineering',
          'Executive ransomware escalation and payment review',
          'Nothing — loaders self-remove after tasking',
          'A disciplinary referral for the user who opened the attachment',
        ],
        answer: 0,
        explain:
          'A RAT means full remote control — rebuild, block C2, reset credentials conditionally, hand IOCs to detection engineering. Ransomware posture (B) is for encryption and extortion; self-removal (C) ignores the persistence; the human click (D) is an awareness matter, not the malware response.',
        hint: 'Family identification routes the response — RATs get rebuilt.',
      },
    ],
  },
  {
    // soc201-m8 — Cloud Security Investigations (l2-08)
    id: 'soc201-m8',
    questions: [
      {
        q: 'CloudTrail shows a never-before-used IAM user launching GPU instances in a new region at 03:40Z. Which cloud attack pattern does the lesson name for this signature?',
        options: [
          'Consent phishing via OAuth',
          'Cross-account role assumption',
          'Trail tampering',
          'Cryptojacking — stolen credentials launching GPU instances',
        ],
        answer: 3,
        explain:
          'Cryptojacking is the named pattern — stolen credentials spinning up GPU instances, investigated by principal baseline and full activity timeline. Consent phishing (A) requires grants, cross-account pivots (B) require AssumeRole events, and trail tampering (C) is the opposite — an attempt to hide activity.',
        hint: 'GPUs, in a new region, from an identity that had been silent.',
      },
      {
        q: 'A scanner finds an S3 bucket whose PutBucketPolicy sets Principal to "*". Why does the lesson treat this as urgent?',
        options: [
          'Wildcard policies slow down bucket performance',
          'It only matters if versioning is disabled',
          'Public storage exposure is found by scanners within hours — this is immediate exposure and exfiltration risk',
          'S3 buckets cannot actually be made public',
        ],
        answer: 2,
        explain:
          'Misconfigured-public storage is discovered and harvested by scanners within hours, so Principal:"*" is an active exposure and exfiltration event, not a hygiene ticket. Versioning (B) is unrelated to access, and S3 buckets are routinely made public by error (D is false).',
        hint: 'The internet finds open buckets faster than your ticket queue moves.',
      },
      {
        q: 'CloudTrail shows UpdateLoginProfile issued by a role that has never managed users. What does the lesson flag this as?',
        options: [
          'A high-value event — an attacker locking out the real user while taking over the profile',
          'Password-expiry automation',
          'A billing synchronization job',
          'A self-service password reset',
        ],
        answer: 0,
        explain:
          'UpdateLoginProfile sits on the high-value list because it is how an attacker locks the real user out while controlling the login profile. The benign readings (B-D) fail the baseline test: an identity that has never managed users does not suddenly start, outside every change window.',
        hint: 'Check who normally touches login profiles — and who never has.',
      },
      {
        q: 'A compromised vendor partner account assumes a role into your account and begins enumerating resources. Which pattern and first query?',
        options: [
          'Cryptojacking — check for GPU instance pricing first',
          'Consent phishing — revoke the OAuth application',
          'Cross-account pivot — query CloudTrail for AssumeRole events from the external principal and pull that role\'s full activity timeline',
          'Trail tampering — recreate the trail before anything else',
        ],
        answer: 2,
        explain:
          'Assumed-role access from an external account is the cross-account pivot; the query is AssumeRole by the external principal plus the assumed role\'s timeline, then containment via the trust policy. GPU pricing (A), OAuth revocation (B) and trail recreation (D) all answer the wrong pattern.',
        hint: 'The trust relationship is the door — query who walked through it.',
      },
      {
        q: 'Post-incident, which output turns the leaked deploy-ci key case into durable defense?',
        options: [
          'A longer incident report',
          'Purchasing a third-party CSPM license',
          'Naming and shaming the repository owner',
          'Guardrail backlog items — secret scanning on repositories, alerts on CreateAccessKey by pipeline identities and AttachUserPolicy failures, least-privilege policy fixes',
        ],
        answer: 3,
        explain:
          'The workflow\'s final step is hardening from the TTPs observed — concrete alerts (pipeline identities should never create keys; denied escalations prove intent) plus guardrails (least privilege, SCPs) are what change future outcomes. Reports (A) record, licenses (B) do not deploy themselves, and blame (C) is not a control.',
        hint: 'Each TTP the attacker used becomes an alert or a guardrail.',
      },
    ],
  },
  {
    // soc201-m9 — Incident Scope and Response (l2-09 vuln mgmt, l2-10 containment, l2-11 documentation)
    id: 'soc201-m9',
    questions: [
      {
        q: 'Leadership asks "how big is this?" Which written scope format does the methodology require?',
        options: [
          'A gut-feel percentage for the bridge call',
          'Hosts, accounts, data and window — each with an evidence reference, split proven versus suspected',
          'The week\'s alert count as a proxy for impact',
          'A list of every asset the CMDB contains',
        ],
        answer: 1,
        explain:
          'Scope answers four questions in writing — which hosts, which accounts, what data, over what window — each carrying its evidence reference and a proven-versus-suspected split; the suspected half is the hunt queue. Percentages (A) and alert counts (C) are not evidence, and the CMDB (D) is inventory, not impact.',
        hint: 'Four questions, one split, every line cited.',
      },
      {
        q: 'Nobody can say whether an exploit of your top CVE would fire an alert. What does the lesson call this gap?',
        options: [
          'A vendor problem outside SOC influence',
          'Normal — coverage cannot be measured for CVEs',
          'A detection-coverage gap — reporting whether top-CVE exploitation would alert is the high-value L2 contribution, and the gap becomes a backlog item',
          'A reason to defer patching until the next cycle',
        ],
        answer: 2,
        explain:
          'Detection coverage for top CVEs is the L2\'s high-value contribution to the vulnerability program — a vulnerability nobody can detect being exploited is a leap of faith, and the answer drives the detection backlog. Vendor blame (A) and deferral (D) leave the leap of faith in place.',
        hint: 'If the honest answer is "no alert", that IS the backlog item.',
      },
      {
        q: 'A confirmed endpoint compromise with a live intruder. Which order does the systematic containment sequence prescribe?',
        options: [
          'Purge persistence → isolate → capture volatile data',
          'Isolate → capture volatile data → block C2 IOCs → hunt them fleet-wide → reset compromised credentials → purge persistence',
          'Reset credentials → purge persistence → isolate last',
          'Reimage immediately, then investigate from backups',
        ],
        answer: 1,
        explain:
          'Isolate stops spread, volatile capture happens before containment destroys it, IOC blocks and fleet hunts bound the blast radius, credential resets close reuse, and persistence purge comes once evidence is safe. Purging before capture (A) and resetting before isolation (C) lose evidence or leave access live; reimaging first (D) erases the story.',
        hint: 'Stop the bleeding, snapshot, then cut the roots.',
      },
      {
        q: 'Which structure does the lesson require for the final incident report?',
        options: [
          'Raw SIEM exports attached to an email thread',
          'The war-room chat transcript forwarded to executives',
          'A malware reverse-engineering appendix only',
          'Executive summary, UTC timeline, scope, root cause and entry vector, what worked and failed, and a numbered remediation plan with owners and deadlines',
        ],
        answer: 3,
        explain:
          'Page one is plain language for a non-technical executive; the rest lets a peer analyst reconstruct the investigation — and the document outlives the incident, read later by audits, insurers and courts. Raw exports (A) and chat logs (B) are source material, not the deliverable; an appendix alone (C) serves neither reader.',
        hint: 'Two readers at once: the executive on page one, the peer after it.',
      },
      {
        q: 'The IR lead wants the post-incident review to name the analyst who clicked the phishing link. What does the lesson direct?',
        options: [
          'Run it blameless within days — timeline walkthrough, detection performance, response quality — then owned, dated action items reviewed at 30 and 90 days',
          'Public naming improves accountability',
          'Skip the review to protect team morale',
          'Let legal run the review instead of the SOC',
        ],
        answer: 0,
        explain:
          'Blameless reviews within days keep the timeline honest — blame drives dishonesty and hides the systemic causes the review exists to fix; the output is tracked action items (new detections, log fixes, process changes) verified at 30/90 days. Naming (B) and skipping (C) both destroy the value; legal ownership (D) is not the model.',
        hint: 'The tone exists to keep the timeline honest.',
      },
    ],
  },
  {
    // soc201-m10 — Analysis Frameworks (l2-14 Diamond Model, Pyramid of Pain)
    id: 'soc201-m10',
    questions: [
      {
        q: 'In Diamond Model discipline, what is the correct unit of analysis?',
        options: [
          'One diamond per incident — the intrusion is the diamond',
          'One diamond per event, with pivots linking diamonds into an incident',
          'One diamond per adversary group, reused across campaigns',
          'One diamond per log source that contributed evidence',
        ],
        answer: 1,
        explain:
          'Each observed event maps to one four-vertex diamond; shared features between diamonds are the pivots that chain them into an incident narrative. Collapsing the incident into a single diamond (A) hides the pivots you never walked and the events you never explained.',
        hint: 'The intrusion is the chain; the diamond is one link.',
      },
      {
        q: 'Scoping a confirmed C2 case before the bridge call. Which pivot produces the blast-radius answer first?',
        options: [
          'Victim→Capability: what else ran on patient zero',
          'Capability→Adversary: which family uses this loader',
          'Infrastructure→Victim: which other hosts touched the C2 IP, domain or cert in the ±7-day window',
          'Adversary→Victim: which targets this actor prefers',
        ],
        answer: 2,
        explain:
          'The infrastructure→victim walk over retrohunt windows is the scoping move — it converts "one laptop" into the real host list before leadership asks. Victim→Capability explains the host, Capability→Adversary sanity-checks attribution; both matter, but neither bounds the blast radius.',
        hint: 'Scope from the rented infrastructure outward.',
      },
      {
        q: 'Why are TTP-level detections (pyramid level 6) the strategic endgame despite being the hardest to build?',
        options: [
          'They are the only detections auditors recognize',
          'They catch the actor regardless of which hashes, domains or tools rotate — changing TTPs means retraining the whole operation',
          'They require no tuning because TTPs never produce false positives',
          'They replace the need for endpoint and network telemetry',
        ],
        answer: 1,
        explain:
          'Levels 1-3 reset with every infrastructure rotation; TTPs are the adversary\'s playbook, and re-learning them costs skills, tooling and time. TTP analytics absolutely need baselines and care (C is the trap), and they run ON telemetry, not instead of it (D).',
        hint: 'What must the attacker change when everything cheap is already defeated?',
      },
      {
        q: 'A threat report from a vendor you trust carries the Admiralty rating B2. What does that assert?',
        options: [
          'Completely reliable source, confirmed by other sources',
          'Usually reliable source, probably-true claim — and the rating applies to THIS claim, not the vendor forever',
          'Broken source, disproven claim — discard the report',
          'The vendor\'s permanent quality grade across all products',
        ],
        answer: 1,
        explain:
          'B = usually reliable (occasional errors, good history), 2 = probably true (consistent with other information, not independently confirmed). The system deliberately decouples source from claim: even an A-rated vendor can carry 5-rated garbage on any specific statement, so you rate each claim you reuse.',
        hint: 'Letter is the source\'s track record; digit is this claim\'s corroboration.',
      },
      {
        q: 'Staging archive confirmed on the file server; every retained egress log is clean. How does the incident record treat exfiltration?',
        options: [
          'Excluded — nothing left, close the exfil line',
          'Confirmed — the archive itself proves data departed',
          'Assessed/suspected — a strong circumstantial case with the egress telemetry gap stated as an open line in the report',
          'Omitted — exfiltration stays out of the report until proof arrives',
        ],
        answer: 2,
        explain:
          'The staging archive is collection evidence, not egress evidence; absence from retained logs is a coverage statement, not a guarantee. The honest classification is suspected/assessed with the gap named — which drives the retention hunt and the recurrence watch instead of an all-clear the record cannot support.',
        hint: '"Not observed" is a finding about your telemetry, not about the attacker.',
      },
    ],
  },
]
