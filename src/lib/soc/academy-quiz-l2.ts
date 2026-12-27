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

/** Knowledge checks — 5 questions per lesson, in curriculum order. */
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
          'At 02:14Z, ordered by event time since alert time is detection metadata, not actor activity',
          'At 09:14Z, ordered by alert time since the SIEM alert marks canonical incident ingestion time',
          'At both 02:14Z and 09:14Z as separate entries so analysts preserve detection lag visibility',
          'Withheld from the master timeline until tier-three triage confirms the logon as malicious',
        ],
        answer: 0,
        explain:
          'Timelines order events by occurrence time in UTC: alert time is detection metadata, and ordering by alert time hides attacker dwell. Dual entries corrupt a single chronology, and withholding an event conceals investigation coverage.',
        hint: 'One clock, events not alerts — the lesson calls alert time metadata about your detection.',
      },
      {
        q: 'A host owner is 15 minutes from reimaging a suspect workstation. Which collection sequence preserves the investigation?',
        options: [
          'Full disk image first, followed by volatile memory capture, then active EDR process tree export',
          'Registry hives and Prefetch first, followed by shadow backups, then live RAM and open sockets',
          'Memory and live EDR state first — processes, services, sockets, autoruns — then targeted disk',
          'Immutable backups and historical logs first, followed by disk artifacts, then volatile RAM dump',
        ],
        answer: 2,
        explain:
          'Collect in order of volatility: live memory, process trees, and network sessions vanish on reimage, while disk artifacts and backups persist longer. Capturing disk or backups first forfeits volatile state permanently.',
        hint: 'Collect in the same order evidence dies — memory does not survive a reimage.',
      },
      {
        q: 'Your scope note reads: "Proven: svc-reports used via NewCredentials on WS-MKT-044 (4624 Type 9). Suspected: credential pulled from a script file on the same host." What is the function of the suspected line?',
        options: [
          'A legal disclaimer protecting the investigation team if initial host assumptions later change',
          'A staging note capturing unverified stakeholder theories that leadership approved verbally',
          'A completeness record showing analysts considered alternate vectors beyond confirmed findings',
          'An owned hunt queue with a deadline to promote to proven or retire with documented reasoning',
        ],
        answer: 3,
        explain:
          'The suspected section acts as an active hunt queue: each line either graduates to proven on artifact evidence or gets retired with a written rationale. Disclaimers, verbal notes, and padding do not drive investigative scope.',
        hint: 'The scope section says the suspected half is a queue, not decoration.',
      },
      {
        q: 'Which timeline line follows the lesson\'s fact-versus-hypothesis discipline?',
        options: [
          '"02:14Z — attacker dumped credentials from LSASS using credential tooling" — CONFIRMED FACT',
          '"02:14Z — EDR observed wscript.exe open lsass.exe (Sysmon 10) on WS-04" — CONFIRMED ARTIFACT',
          '"02:14 local — wscript.exe likely accessed LSASS credentials overnight" — CONFIRMED ARTIFACT',
          '"Overnight — suspicious script touched LSASS memory before the alert fired" — ASSESSED LEAD',
        ],
        answer: 1,
        explain:
          'Artifact lines state what a sensor observed using UTC timestamps, event sources, and confidence labels. Asserting actor dumping asserts intent without proof, local time violates the single-clock rule, and vague timing omits essential metadata.',
        hint: 'Write what the artifact observed — never assert actor intent without one.',
      },
      {
        q: 'Nine days of metronomic beacons and a 212 MB staging archive exist, but no outbound transfer of the archive appears in any retained log. How does the report treat exfiltration?',
        options: [
          'Confirmed — staged archives with active beacons sufficiently prove customer data left the host',
          'Excluded — absence of outbound transfer rows in retained logs proves the archive never moved',
          'Assessed — strong circumstantial case stated openly, keeping the egress gap visible in record',
          'Omitted — exfiltration stays out of the report until counsel evaluates notification triggers',
        ],
        answer: 2,
        explain:
          'Confidence labels capture partial visibility: beacons plus a staging archive support assessed exfiltration while clearly naming the egress telemetry gap. Claiming confirmation overreaches, exclusion misreads log gaps, and omission distorts the record.',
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
          'Separate behaviors: T1105 download, T1059.001 PowerShell execution, and T1027 obfuscation',
          'Single entry: T1566 Phishing because encoded PowerShell indicates email attachment delivery',
          'Single entry: T1021 Lateral Movement because a payload transferred across network boundaries',
          'Single label: PowerShell Execution because one parent technique subsumes all child behaviors',
        ],
        answer: 0,
        explain:
          'Map each evidenced behavior distinctly: transfer is T1105, PowerShell execution is T1059.001, and encoding is T1027. Phishing requires delivery evidence, lateral movement requires inter-host pivoting, and one umbrella label loses precision.',
        hint: 'The mapping-discipline section dissects this exact alert into layered techniques.',
      },
      {
        q: 'Your report says the attacker "obtained credentials and is moving toward the file servers". Which two ATT&CK tactics describe this phase?',
        options: [
          'Initial Access for obtaining credentials followed by Impact for reaching enterprise servers',
          'Execution for credential access followed by Collection for traversing internal file shares',
          'Credential Access for obtaining secrets followed by Lateral Movement toward remote servers',
          'Persistence for storing credentials followed by Exfiltration for approaching file servers',
        ],
        answer: 2,
        explain:
          'Stealing authentication material aligns to Credential Access, and traversing internal systems with it aligns to Lateral Movement. Initial Access covers entry, Execution covers running code, and Exfiltration or Impact occur after access.',
        hint: 'The structure section defines tactics as the attacker\'s goal at each stage.',
      },
      {
        q: 'You are scoping a live compromise and the IR lead asks what else to check. How does the lesson say to use the ATT&CK matrix here?',
        options: [
          'Search the malware family name in ATT&CK and copy every listed technique into the incident',
          'Walk tactics as scoping questions covering entry, execution, persistence, stealth, and movement',
          'Attach the full enterprise technique catalog to the ticket so reviewers see maximum breadth',
          'Query vendor feeds for attributed threat groups and investigate only their preferred vectors',
        ],
        answer: 1,
        explain:
          'Walking tactics sequentially turns vague scoping into concrete checks—often surfacing missed persistence or credential theft in existing cases. Malware names shift constantly, bulk ID dumps create noise, and attribution never replaces scoping.',
        hint: 'Twelve tactics, twelve questions — walk them forward from the alert.',
      },
      {
        q: 'Post-mortem for the macro-loader case: the macro alert fired, but the HKCU Run key and the LSASS access never alerted. What does the lesson say this review produces?',
        options: [
          'A formal analyst coaching record addressing missed secondary artifacts in the closed ticket',
          'A procurement finding proving the current EDR platform fails baseline enterprise protection',
          'A controlled replay of the incident inside production hosts using verbose audit policies',
          'A coverage map of fired versus missed techniques feeding a dated, owned detection backlog',
        ],
        answer: 3,
        explain:
          'Post-incident reviews classify each observed technique as detected or missed, turning misses into prioritized detection-engineering backlog items with owners and dates. Blame, rushed vendor replacement, and live replays waste the learning loop.',
        hint: 'The coverage loop feeds one specific backlog from this exact answer.',
      },
      {
        q: 'Which escalation line follows the lesson\'s ATT&CK communication discipline?',
        options: [
          '"T1021.001 (RDP) lateral movement from WS-FIN-04 to DC-01" — ID, plain name, and endpoints',
          '"T1021.001 observed between finance and domain tiers" — technique ID alone stays concise',
          '"Threat actor pivoted aggressively across internal systems like they owned the whole domain"',
          '"Lateral movement occurred between hosts" — plain text only so auditors avoid code jargon',
        ],
        answer: 0,
        explain:
          'Pair the technique ID with its plain-language name and affected hosts so analysts, leaders, and auditors share one unambiguous reference. Bare IDs hinder non-specialists, dramatic prose lacks structure, and dropping IDs forfeits standard taxonomy.',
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
          'Word is refreshing local spelling dictionaries by inspecting cached system token structures',
          'The Windows memory manager is compressing working sets inside the Word process boundary',
          'Credential access risk — an Office process reading LSASS memory signals likely dumping',
          'A managed .NET optimization routine auditing loaded assemblies across privileged processes',
        ],
        answer: 2,
        explain:
          'Non-security binaries opening lsass.exe with read masks like 0x1010 (query limited plus VM read) indicate likely credential dumping. Office applications, memory compression, and .NET optimization have no legitimate reason to read LSASS.',
        hint: 'The credential-theft section ranks this exact event as severity-changing.',
      },
      {
        q: 'You must write a one-line detection for LOLBin abuse. Which signature catches most of it?',
        options: [
          'Built-in signed system binaries initiating unexpected outbound network connections by GUID',
          'Unsigned kernel-mode drivers loading into protected system space during host startup',
          'Registry Run and RunOnce values rotating executable paths on predictable hourly schedules',
          'Scripting-host processes sustaining elevated CPU utilization spikes during business hours',
        ],
        answer: 0,
        explain:
          'Joining Sysmon Event 1 (process creation) with Event 3 (network connection) on ProcessGuid flags signed system binaries making outbound requests. Unsigned drivers and Run keys cover other behaviors, and raw CPU spikes generate heavy noise.',
        hint: 'The LOLBins section condenses detection into a pairing of two Sysmon event IDs.',
      },
      {
        q: 'A legitimately signed svchost.exe is running with a bizarre command line and no matching service entry. What does the lesson conclude, and where does it pivot?',
        options: [
          'The Service Control Manager restarted a stale service wrapper with legacy boot arguments',
          'Windows Update is performing an in-place repair of a corrupted core operating system binary',
          'A delayed autostart trigger fired out of order and should be documented as routine noise',
          'Injection or hollowing broke parentage — pivot independently on hash, network, and timeline',
        ],
        answer: 3,
        explain:
          'Remote thread injection (Sysmon 8) and process hollowing or tampering (Sysmon 25) corrupt parent-child context behind trusted binaries. When lineage cannot be trusted, file hashes, network connections, and event timelines remain reliable.',
        hint: 'Signed binary, wrong story — two techniques break parentage on purpose.',
      },
      {
        q: 'Overnight, a member server ran reg save against HKLM\\SAM and HKLM\\SYSTEM from an interactive shell. No other alerts fired. What is the correct read?',
        options: [
          'Routine backup-agent behavior that should be routed to weekly change-advisory review only',
          'Credential-theft staging yielding reusable NTLM material that immediately raises severity',
          'Automated Windows servicing refreshing local registry hives after delayed security patching',
          'Low-risk activity unless ntdsutil.exe or volume-shadow tools also ran on a domain server',
        ],
        answer: 1,
        explain:
          'Saving SAM and SYSTEM hives extracts local password hashes for offline cracking and lateral reuse, raising incident severity even without secondary alerts. Backup software avoids interactive reg save, and severity applies beyond domain controllers.',
        hint: 'The credential-theft section lists this exact reg save by name.',
      },
      {
        q: 'Sysmon 11 shows a payload written to %TEMP% on patient zero. What is the fastest way to find the same infection elsewhere before any feed labels the hash?',
        options: [
          'Wait for major antivirus vendors to publish confirmed detections and family naming guidance',
          'Survey users inside the affected business unit to report unexpected popups or slowdowns',
          'Sweep the EDR SHA-256 and delivery URL fleet-wide to catch peers hit by the same campaign',
          'Compare executable byte sizes in %TEMP% against approved enterprise software inventories',
        ],
        answer: 2,
        explain:
          'EDR and Sysmon already supply the SHA-256 hash while proxy or DNS logs retain the delivery URL; sweeping both identifies peer infections immediately. Waiting for feeds loses to rapid recompilation, and user surveys lack reliable coverage.',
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
        q: 'The Windows System log shows Event 7045: new service ftxUpdateSrv, automatic start, binary path inside the AppData Local folder of a service account. The CMDB lists no such software. What next?',
        options: [
          'Assess the AppData path against CMDB, then pivot to Sysmon 1 to identify the installer',
          'Close as benign because third-party updater services routinely install into AppData paths',
          'Treat Event 7045 as process creation and inspect parent svchost.exe command lines first',
          'Reboot the endpoint so the automatic service launches and generates clear runtime alerts',
        ],
        answer: 0,
        explain:
          'System Event 7045 records service installation (Security 4697 is the optional audit counterpart): inspect the user-writable path and absent CMDB entry, then pivot to Sysmon 1 for the writer. Treating 7045 as execution misses the source, and rebooting wipes RAM.',
        hint: '7045 answers "what was installed" — EID 1 answers "what wrote it".',
      },
      {
        q: 'Sysmon 13 shows HKCU\\...\\CurrentVersion\\Run\\TollHelper set to C:\\Users\\j.alvarez\\AppData\\Roaming\\th.exe at 02:51Z. What is the strongest interpretation?',
        options: [
          'Benign vendor updater persistence because legitimate software uses identical Run-key syntax',
          'Likely persistence — user-writable path, unknown name, and off-hours write re-run at logon',
          'Low-priority registry modification because HKCU Run keys cannot launch native executables',
          'Informational event only because enterprise persistence relies solely on machine HKLM keys',
        ],
        answer: 1,
        explain:
          'HKCU Run entries execute automatically at user logon without admin privileges, making AppData paths, unknown names, and 02:51Z writes classic persistence indicators. Legitimate updaters are cleared via CMDB, signature, and change calendar—never key shape.',
        hint: 'Judge the value data, the name and the hour — not the key\'s fame.',
      },
      {
        q: 'A Sysmon 1 command line shows powershell.exe -nop -w hidden -enc <base64>, and the PowerShell Operational log is onboarded. What should you read first?',
        options: [
          'Event 4104 script-block logs, which record the decoded PowerShell script body automatically',
          'The raw base64 argument, manually decoded inside an offline text editor on a workstation',
          'Microsoft Defender quarantine folders to recover the original unencoded script attachment',
          'Local DNS resolver cache entries to enumerate domains contacted by the encoded payload',
        ],
        answer: 0,
        explain:
          'PowerShell Operational Event 4104 logs decoded script blocks during execution, letting analysts inspect intent rapidly before checking the raw command string. Manual decoding is slower and riskier, while quarantine and DNS caches answer separate questions.',
        hint: 'One event log does the deobfuscation for you.',
      },
      {
        q: 'At 03:15Z, a host with no maintenance window installs a new service named QuietUpdate with its binary under ProgramData. Which verification order is defensible?',
        options: [
          'Email the system owner and close the alert if no objection arrives within sixty minutes',
          'Quarantine the executable immediately, then verify ownership and legitimate deployment later',
          'Trust the embedded publisher field because authenticode-signed binaries cannot be abused',
          'Check CMDB inventory first, publisher signature second, and approved change calendar third',
        ],
        answer: 3,
        explain:
          'Verify automated service installs systematically: inventory first, signature validity second, and change records third before labeling malicious. Owner silence proves nothing, acting blind breaks production, and signed LOLBins are frequently abused.',
        hint: 'Three checks in a fixed order before the word "malicious" appears.',
      },
      {
        q: 'You hold a Sysmon 13 Run-key write for a payload path, but no Sysmon 11 file-creation event exists for that path and no egress from the binary appears. How is this graded?',
        options: [
          'Confirmed persistence because the registry Run-key modification alone proves compromise',
          'Guaranteed false positive because Windows prevents Run keys without logged file creation',
          'Unverified lead — the install-to-egress correlation chain lacks file and network links',
          'Critical escalation because missing file telemetry automatically proves kernel tampering',
        ],
        answer: 2,
        explain:
          'High-confidence persistence findings correlate creation, hash, autorun registration, and egress. Without file-creation or network evidence, log retention gaps remain possible, so grade it as a lead rather than confirmed compromise or kernel tampering.',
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
          'An HTTP reverse proxy reconnecting to an encrypted backend upstream application cluster',
          'An automated nightly backup transfer pushing web assets to offsite object storage nodes',
          'A centralized log-shipping daemon forwarding compressed access logs over secure channels',
          'A compromised web service or webshell spawning interactive commands as the www-data user',
        ],
        answer: 3,
        explain:
          'Web worker accounts like www-data should not act as outbound SSH clients; such egress strongly suggests a webshell or exploited service running interactive commands. Proxies, backups, and log shippers normally use dedicated accounts and protocols.',
        hint: 'The webshells section singles out one egress pattern as the smoking gun.',
      },
      {
        q: 'A user has live sessions (w confirms activity) but their .bash_history is empty. What is the strongest interpretation?',
        options: [
          'The interactive account was newly provisioned today and has not yet exited any terminal',
          'Deliberate history truncation or HISTSIZE=0 tampering consistent with evasion activity',
          'A harmless shell profile race condition that periodically clears buffered command history',
          'Expected system behavior following a routine graceful kernel upgrade and scheduled reboot',
        ],
        answer: 1,
        explain:
          'An empty .bash_history paired with confirmed active sessions strongly points to history clearing or HISTSIZE=0 tampering under ATT&CK Stealth (TA0005) / Defense Impairment (TA0112). New accounts and reboots leave independent corroborating evidence.',
        hint: 'The anti-forensics section pairs empty history files with live session activity.',
      },
      {
        q: 'You have root on a live, suspected-compromised web server. Per the ordered sweep, what do you collect first and why?',
        options: [
          'ps auxf and ss -tulpn first because volatile processes and sockets disappear upon reboot',
          'Per-user crontabs first because scheduled persistence survives longer than running jobs',
          'find / -mtime -2 first to locate recently dropped executables across writable partitions',
          'debsums verification first to baseline modified system packages before checking sockets',
        ],
        answer: 0,
        explain:
          'The Linux sweep follows volatility: processes and sockets first, then persistence, dropped files, package integrity, and account checks. Cron entries, filesystem drops, and package digests survive reboot whereas live processes and sockets do not.',
        hint: 'Collection order mirrors how fast each evidence type dies.',
      },
      {
        q: 'Access logs show parameterized POSTs to /uploads/avatar.php — a static-looking file — with python-requests user agents and 200 responses for two weeks. What does this pattern indicate?',
        options: [
          'A broken profile-image upload endpoint retrying malformed form submissions intermittently',
          'An authorized vulnerability scanner replaying one cached signature across weekly runs',
          'A deployed webshell receiving scripted commands through a disguised static-named PHP file',
          'Misrouted CDN cache-refresh probes hitting the origin server instead of edge caching tiers',
        ],
        answer: 2,
        explain:
          'Sustained parameterized requests to static-looking paths under the web root using scripted user agents with HTTP 200 replies indicate a webshell. Inspect the file contents and surrounding upload timestamps rather than assuming broken forms or scanners.',
        hint: 'Static file + parameters + scripted user-agent adds up to one word.',
      },
      {
        q: 'A macOS laptop user reports odd behavior; Entra ID later flags sign-ins for that user authenticated by session cookies from a hosting ASN. Where does the lesson direct the hunt?',
        options: [
          'Inspect macOS Keychain databases first to repair corrupted enterprise certificate entries',
          'Restore historical Time Machine snapshots first to locate previously quarantined installers',
          'Audit Mac App Store download receipts first to identify unapproved consumer applications',
          'Hunt the endpoint for infostealers — sweep LaunchAgents, LaunchDaemons, and Unified Logs',
        ],
        answer: 3,
        explain:
          'Cloud sign-ins using stolen browser cookies typically originate from endpoint infostealers. Investigate the Mac itself for stealer activity, checking LaunchAgents/LaunchDaemons persistence and Unified Log records before trusting cookie resets alone.',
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
          'Expected roaming behavior where enterprise mobile carrier NAT confused geo-IP resolution',
          'Stolen session-cookie replay harvested from an endpoint infostealer or AiTM proxy attack',
          'Slow password spraying that bypassed risk detection and succeeded on a legacy protocol',
          'Misordered Conditional Access policies evaluating exclusion groups ahead of MFA controls',
        ],
        answer: 1,
        explain:
          'Session-cookie authentication skips interactive MFA because the session was already issued, matching cookie theft from infostealers or AiTM phishing. Always verify the originating endpoint and revoke active tokens rather than blaming geolocation.',
        hint: 'The impossible-travel section keys on which authentication method was used.',
      },
      {
        q: 'DC logs show one ordinary user requesting dozens of service tickets (event 4769, RC4 encryption) within minutes. What is happening?',
        options: [
          'DCSync replication abusing directory-service rights to retrieve domain password hashes',
          'Golden ticket forgery minting unrestricted TGTs offline using the compromised KRBTGT key',
          'Pass-the-hash lateral movement authenticating directly with stolen NTLM hash material',
          'Kerberoasting requesting service tickets to crack SPN account passwords offline later',
        ],
        answer: 3,
        explain:
          'A burst of Security Event 4769 ticket requests with RC4 (0x17) encryption is the classic Kerberoasting indicator, enabling offline cracking of SPN credentials. DCSync replicates via 4662, golden tickets forge TGTs, and pass-the-hash uses NTLM.',
        hint: 'The Kerberos attacks section lists detection anchors for the roasting techniques.',
      },
      {
        q: 'A stolen-session compromise is confirmed for a finance controller. The ticket proposes: reset password → revoke sessions → re-enroll MFA → close. What is wrong?',
        options: [
          'Nothing is wrong; Microsoft Entra ID applies that documented eviction sequence cleanly',
          'Revoke sessions first because active refresh tokens and cookies outlive password resets',
          'Re-enroll MFA first because resetting passwords clears existing hardware FIDO2 bindings',
          'Resetting passwords automatically revokes third-party OAuth grants alongside live tokens',
        ],
        answer: 1,
        explain:
          'Always revoke sessions and refresh tokens first so the attacker loses access immediately, then reset the password, re-enroll MFA if token theft occurred, and audit OAuth grants and inbox rules. Password resets alone leave live tokens and grants active.',
        hint: 'The sequence is numbered — step one kills current access.',
      },
      {
        q: 'Entra ID shows a third-party app newly granted Mail.Read and Files.Read.All via user consent, publisher unverified. What is the correct response?',
        options: [
          'Monitor audit telemetry before acting because user-approved consent warrants confirmation',
          'Reset the user password only because Graph API app grants terminate upon password rotation',
          'Revoke grants and tokens, disable the app object, and audit mailbox rules and forwarding',
          'Block the vendor domain at the perimeter firewall because proxy blocks halt OAuth access',
        ],
        answer: 2,
        explain:
          'Broad Microsoft Graph scopes granted to an unverified app indicate illicit consent phishing. Revoke tokens and consent grants, disable the service principal, and audit planted mailbox rules or forwarding. Passwords and firewalls do not stop OAuth grants.',
        hint: 'The grant is the compromise — and check what it planted in the mailbox.',
      },
      {
        q: 'A domain controller shows replication-style directory access initiated from a member server\'s machine account, and the credential database appears dumped. Which technique matches?',
        options: [
          'DCSync mimicking DC-to-DC directory replication from an unauthorized member server host',
          'Kerberoasting requesting numerous RC4-encrypted service tickets against service SPNs',
          'Golden ticket issuance forging domain TGTs offline after stealing the KRBTGT key hash',
          'Pass-the-hash authenticating across remote shares via NtLmSsp network Type 3 logons',
        ],
        answer: 0,
        explain:
          'DCSync abuses directory replication rights from a non-DC host; Security Event 4662 with access mask 0x100 (Control Access) and replication GUIDs catches it on the DC. Kerberoasting, golden tickets, and pass-the-hash produce distinct telemetry.',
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
          'Bursty human web browsing returning repeatedly to a high-traffic SaaS dashboard endpoint',
          'Regular machine-timed callbacks consistent with command-and-control beaconing behavior',
          'Automated NTP time synchronization polling stratum servers over standard TLS sockets',
          'Stateless round-robin load balancing cycling client sessions across application mirrors',
        ],
        answer: 1,
        explain:
          'A low coefficient of variation (standard deviation divided by mean) indicates metronomic, automated callbacks typical of beaconing, unlike bursty human traffic. Corroborate timing with domain age, TLS fingerprint, and owning process before concluding C2.',
        hint: 'The beaconing-math section defines one ratio that separates human from machine timing.',
      },
      {
        q: 'TLS traffic to a fresh domain shows a non-browser JA3 fingerprint even though the calling process is chrome.exe. What does this reveal?',
        options: [
          'Chrome automatically updating its trusted root certificate store through a helper socket',
          'A remote web server presenting a valid wildcard certificate across multiple subdomains',
          'Passive packet capture dropping handshake fragments and skewing the observed TLS hash',
          'A spoofed browser process where an embedded malware TLS client handles the connection',
        ],
        answer: 3,
        explain:
          'A non-browser TLS client fingerprint inside chrome.exe indicates process impersonation or injection by a custom client library. While modern cipher randomization makes JA4+ preferable to static JA3 for new rules, mismatched client fingerprints remain a clear tell.',
        hint: 'The TLS-metadata section covers which fingerprint identifies the client library.',
      },
      {
        q: 'Two log sources disagree about what a host sent overnight, and you suspect the intruder planted fake events. What evidence settles it?',
        options: [
          'The SIEM correlation rule timeline that originally escalated the conflicting alert pair',
          'The local Windows Application log exported directly from the suspect host disk volume',
          'A vendor support ticket requesting validation of parser timestamps across both agents',
          'Full packet capture recording the actual bytes and framing that traversed the network',
        ],
        answer: 3,
        explain:
          'Logs reflect what an endpoint or sensor interpreted; full packet capture shows the actual traffic that crossed the wire. Request pcaps promptly before rolling retention expires whenever log integrity or transfer volume is disputed.',
        hint: 'One evidence type records the wire itself, not an interpretation.',
      },
      {
        q: 'Proxy logs show TLS sessions whose SNI is a mainstream CDN while the decrypted HTTP Host header points at an unrelated low-reputation domain. What is this?',
        options: [
          'Domain fronting hiding C2 routing behind a trusted CDN server-name indication header',
          'Misconfigured virtual-host routing left over from a routine CDN onboarding migration',
          'Strict certificate pinning failing silently on an outdated corporate workstation client',
          'Standard reverse-proxy failover forwarding client requests to regional backup origins',
        ],
        answer: 0,
        explain:
          'Domain fronting mismatches the outer TLS SNI against the inner HTTP Host header so traffic blends into a major CDN while reaching attacker-controlled endpoints. Virtual-host errors, pinning failures, and failover do not pair a trusted SNI with a hostile Host.',
        hint: 'SNI says one thing, the Host header says another.',
      },
      {
        q: 'A host sends four DNS TXT queries per minute to a single authoritative server, each subdomain 60 characters of high entropy. What is the assessment?',
        options: [
          'Routine CDN balancing where randomized subdomain labels distribute client load globally',
          'Isolated malformed lookup noise that should be filtered out as single-packet anomalies',
          'Misconfigured NTP polling daemon emitting malformed reverse-DNS resolution requests',
          'Probable DNS tunneling — long high-entropy TXT bursts requiring endpoint process pivot',
        ],
        answer: 3,
        explain:
          'Repeated TXT lookups with long, high-entropy subdomains targeting one authoritative domain match DNS tunneling. Correlate Zeek dns.log with Sysmon 22 to identify the issuing process; CDN hashes, NTP, and isolated noise lack this sustained cadence.',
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
          'Allow active encryption to finish undisturbed so forensic disk images stay consistent',
          'Delete dropped ransom notes across shared folders to prevent premature user escalation',
          'Network-isolate all three affected hosts immediately to stop lateral SMB propagation',
          'Broadcast an email warning asking every employee to save open documents and log off',
        ],
        answer: 2,
        explain:
          'Active ransomware spreads quickly over SMB, so immediate network isolation takes priority over disk imaging or communications. Waiting lets more systems encrypt, deleting notes hides evidence, and mass emails warn actors while failing to block spread.',
        hint: 'The ransomware playbook orders containment ahead of evidence collection.',
      },
      {
        q: 'A detonation in your sandbox produced no network traffic and no file drops. What should you conclude?',
        options: [
          'Inconclusive result — corroborate with threat intel, static strings, and delivery chain',
          'Confirmed benign sample that can be safely cleared and restored to the user directory',
          'Likely sandbox sensor outage requiring one identical rerun before clearing the binary',
          'Corrupted file hash mismatch requiring recomputation before resubmitting the artifact',
        ],
        answer: 0,
        explain:
          'Evasive malware sleeps, checks for hypervisors, and geofences execution, so an inactive sandbox run never proves safety. Corroborate detonation output with static strings, threat intelligence, and endpoint delivery telemetry before clearing.',
        hint: 'The detonation-discipline section lists the sandbox-evasion behaviors malware uses.',
      },
      {
        q: 'EDR quarantined a loader on one host; the hash sweep found nothing else. What does the lesson direct next?',
        options: [
          'Close the ticket because enterprise hash sweeps provide definitive campaign scoping',
          'Reimage every endpoint inside the affected organizational unit as standard precaution',
          'Hunt behavioral markers — mutexes, Run names, TLS fingerprints, and C2 domains across fleet',
          'Wait thirty days for commercial threat-intel feeds to publish newly observed file hashes',
        ],
        answer: 2,
        explain:
          'Loaders recompile frequently to evade static hashes, so durable behavioral pivots—mutexes, persistence names, TLS fingerprints (JA4/JA3), and C2 domains—uncover sibling infections missed by hash-only searches. Waiting cedes dwell time; mass reimaging overreacts.',
        hint: 'Feeds update slower than loaders recompile — sweep what survives.',
      },
      {
        q: 'Triage classifies a sample as a RedLine-class infostealer that harvested browser passwords and cookies from one laptop. Which response does that family demand?',
        options: [
          'Reset exposed credentials and revoke live sessions immediately across affected accounts',
          'Delete the quarantined executable only because infostealers self-remove after execution',
          'Initiate full-estate network isolation and executive extortion briefings immediately',
          'Transfer technical containment directly to legal counsel following ransomware SOPs',
        ],
        answer: 0,
        explain:
          'Infostealers exfiltrate reusable credentials and session cookies enabling follow-on account takeover, so revocation and password resets are mandatory. Deleting the binary leaves stolen tokens valid, while estate-wide ransomware response is disproportionate.',
        hint: 'Match the family to its follow-on play: cookies become hijacked sessions.',
      },
      {
        q: 'Ransomware encryption was stopped at two hosts. What does the playbook say to assume about the intrusion timeline?',
        options: [
          'Initial compromise began at the exact minute the first encrypted file appeared on disk',
          'Containment ends the investigation once active encryption processes terminate cleanly',
          'Historical hunting waits until executive leadership finalizes any ransom decision',
          'Prior dwell likely spanned weeks — hunt credential theft, staging, and data exfiltration',
        ],
        answer: 3,
        explain:
          'Encryption is typically the final stage following weeks of access, credential theft, and data staging. Scoping backward uncovers hidden persistence and exfiltration; stopping at encryption day misses the intrusion, and legal decisions never pause technical hunts.',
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
          'Static SHA-256 file hashes calculated from the initial malicious dropper executable',
          'Command-and-control domain names registered for the active delivery infrastructure',
          'Hardcoded public IPv4 addresses hosting the attacker staging and callback listeners',
          'Adversary TTPs representing the durable behavioral chain executed across the intrusion',
        ],
        answer: 3,
        explain:
          'TTPs sit atop the Pyramid of Pain because forcing behavioral change requires retooling and retraining, whereas hashes, IPs, and domains rotate trivially. Atomic indicators still aid scoping, but behavioral detections create durable friction.',
        hint: 'Bianco\'s pyramid ranks indicators by the pain blocking causes — check its top tier.',
      },
      {
        q: 'A feed supplies an IP address last observed eight months ago and never re-validated. What is the main risk of blocking it?',
        options: [
          'Guaranteeing permanent disruption of active adversary infrastructure across regions',
          'Causing false positives because stale IPs are often reassigned to benign customers',
          'Automatically elevating low-confidence sightings into verified high-priority alerts',
          'Increasing indicator reliability proportionally as historical feed observations age',
        ],
        answer: 1,
        explain:
          'Cloud and hosting IPs reassign continuously, so unvalidated indicators age into false-positive generators that block legitimate traffic. Indicator lifecycles enforce expiry dates and require fresh multi-source corroboration before sustained blocking.',
        hint: 'The IOC lifecycle section explains why indicators must be retired on schedule.',
      },
      {
        q: 'A sector ISAC alert describes a campaign\'s TTPs plus three atomic IOCs. Which routing matches the intelligence pyramid?',
        options: [
          'Strategic briefings only because campaign narratives belong exclusively with executives',
          'Operational TTPs to detections and hunts; atomic IOCs to blocklists and enrichment feeds',
          'Firewall hash blocks only because automated perimeter controls convert intel to action',
          'External legal clearance first because campaign descriptions risk attribution liability',
        ],
        answer: 1,
        explain:
          'Route operational TTPs to detection engineering and proactive hunting while feeding tactical IOCs into blocklists and alert enrichment. Strategic reporting serves leadership risk decisions; collapsing campaigns into atomic blocks discards durable value.',
        hint: 'Campaigns sit one tier above hashes — route them accordingly.',
      },
      {
        q: 'You add a C2 domain observed in your own incident to the blocklist. What must the entry carry for the IOC lifecycle to work?',
        options: [
          'Source reference, retrieval timestamp, confidence score, and scheduled review or decay',
          'Bare domain string only because modern blocklist appliances track context automatically',
          'Attributed threat group name and presumed country of origin for analyst convenience',
          'Permanent do-not-expire flag because internally observed domains stay hostile forever',
        ],
        answer: 0,
        explain:
          'Every indicator requires provenance (source, timestamp, confidence) plus a decay or review date—even internal observations expire when attacker infrastructure rotates. Bare strings hinder auditing, attribution is not confidence, and permanent blocks fail.',
        hint: 'Record where it came from and when to re-look at it.',
      },
      {
        q: 'A vendor report attributes a campaign to "APT-41 or a proxy thereof" and notes espionage-motivated exfiltration with no ransomware. How do you operationalize it?',
        options: [
          'Block every historical IP address linked to that actor across archived vendor reports',
          'Discard the advisory until a second independent vendor confirms exact actor identity',
          'Pre-stage the ransomware isolation playbook because named groups share extortion tools',
          'Build detections from the TTPs, cite attribution loosely, and match espionage posture',
        ],
        answer: 3,
        explain:
          'Operationalize behaviors first and treat attribution labels cautiously. The espionage assessment informs containment posture without assuming ransomware; blocking ancient IPs produces outages, and discarding TTPs over uncertain naming wastes usable intel.',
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
          'High-priority page on its own because disabling telemetry conceals follow-on activity',
          'Routine cloud maintenance because CloudTrail rotates active audit logs automatically',
          'Expected auto-scaling noise suitable for asynchronous ticket triage next business day',
          'Misclassified billing telemetry routed erroneously into the IAM control-plane stream',
        ],
        answer: 0,
        explain:
          'StopLogging or DeleteTrail by an unexpected principal is Defense Impairment (ATT&CK v20.2 TA0112, T1685) and merits immediate escalation. CloudTrail never disables itself for rotation, and auto-scaling or billing workflows do not halt logging.',
        hint: 'The high-value cloud events list ranks trail tampering explicitly.',
      },
      {
        q: 'An AWS access key leaked in a public GitHub commit is confirmed abused. What is the correct first containment step?',
        options: [
          'Delete the IAM access key immediately to stop requests and tidy credential inventory',
          'Wait until engineering rewrites Git history and removes the exposed secret publicly',
          'Deactivate the access key first to halt abuse while preserving history, then rotate it',
          'Reset the IAM user console password only because rotation invalidates programmatic keys',
        ],
        answer: 2,
        explain:
          'Deactivating an access key immediately halts API abuse without erasing key metadata and audit continuity needed during investigation; delete only after review and rotation. Git scrub waits lose to automated scrapers, and console resets leave API keys live.',
        hint: 'The cloud investigation workflow covers deactivate-before-delete.',
      },
      {
        q: 'CloudTrail shows the deploy-ci IAM user calling DescribeInstances 40 times from a hosting ASN. Its policy allows only s3:PutObject to two buckets. What is the fastest context for judging this?',
        options: [
          'GuardDuty numerical severity rating assigned to the aggregated anomalous API finding',
          'Total count of active EC2 compute instances currently running inside the AWS account',
          'The IAM identity baseline comparing attached permissions against observed API behavior',
          'Commercial threat-intel reputation scores listing whether the hosting ASN is flagged',
        ],
        answer: 2,
        explain:
          'Comparing logged API calls against the identity policy immediately reveals anomalies: a narrow S3 upload identity issuing EC2 discovery calls deviates sharply from baseline. GuardDuty scores and ASN feeds enrich later; instance count adds no intent.',
        hint: 'What should this identity do? The policy answers first.',
      },
      {
        q: 'CloudTrail shows a successful root-account ConsoleLogin from a new country, MFA satisfied. How is this treated?',
        options: [
          'Immediate high-value investigation — root should stay dormant; audit all session actions',
          'Routine administrative access expected during monthly AWS account billing reviews',
          'Low-risk login event because verified MFA satisfaction rules out credential abuse',
          'Sensor misattribution error because AWS blocks root accounts from console logins',
        ],
        answer: 0,
        explain:
          'Any unexpected root ConsoleLogin demands immediate investigation regardless of MFA completion because MFA proves possession, not legitimate ownership—and root accounts hold unrestricted power. Billing reviews should use least-privilege IAM roles.',
        hint: 'The high-value events list puts root on it for a reason.',
      },
      {
        q: 'After containing a compromised IAM user, the IR lead asks whether any data was actually read. Why are management events alone insufficient?',
        options: [
          'Management events are stored encrypted and remain unreadable to SOC SIEM pipelines',
          'CloudTrail management logs capture denied API calls while omitting successful reads',
          'Data-plane reads like S3 GetObject log separately, so control silence proves nothing',
          'Amazon S3 bucket operations do not emit structured audit events inside CloudTrail',
        ],
        answer: 2,
        explain:
          'CloudTrail distinguishes control-plane management events from high-volume data-plane events such as S3 GetObject. Without data events enabled, exfiltration leaves no control-plane trace; management logs are neither encrypted away nor failure-only.',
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
          'CVE A first because a higher raw CVSS base score always overrides contextual factors',
          'Both together because enterprise SLAs align remediation to one monthly patch window',
          'Whichever finding appeared earlier inside the vulnerability scanner export queue',
          'CVE B first because active KEV exploitation and internet exposure outrank raw CVSS',
        ],
        answer: 3,
        explain:
          'Prioritize KEV listings, high EPSS probability, and exposed assets above raw CVSS base scores. An actively exploited internet-facing 7.2 poses immediate compromise risk, whereas an isolated unexploited 9.8 lab VM carries far lower likelihood.',
        hint: 'The triage stack section states an explicit priority ordering.',
      },
      {
        q: 'A CVE was actively exploited on one server and you have patched it. What remains before the incident can close?',
        options: [
          'Nothing further because applying the vendor patch closes vulnerability cases completely',
          'Hunt persistence, backdoors, and lateral movement — assume breach until disproven',
          'Schedule one graceful reboot to flush any exploit artifacts held in volatile memory',
          'Run a follow-up vulnerability scan to verify the CVE finding no longer appears live',
        ],
        answer: 1,
        explain:
          'Patching closes the entry flaw but never evicts an intruder already inside. Investigate for persistence, credential theft, and fleet-wide exploitation before closing; reboots and clean rescans confirm only the patch, not host integrity.',
        hint: 'The vulnerability-driven-incidents section separates patching from eradication.',
      },
      {
        q: 'A CVE with public exploit code affects 6 internet-facing and 14 internal instances of the same product; the vendor patch is 9 days out. What splits the work queue first?',
        options: [
          'Alphabetical hostname ordering so remediation owners track progress cleanly in sheets',
          'Raw CVSS base score ordering so every host receives uniform emergency handling first',
          'Scanner discovery timestamp so the newest reported instances jump ahead in priority',
          'Exposure class — isolate or mitigate the 6 public hosts while hunting internal peers',
        ],
        answer: 3,
        explain:
          'Reachability divides the queue: the 6 internet-facing instances need immediate compensating controls while the 14 internal hosts follow normal scheduling unless hunting shows lateral exploitation. CVSS alone treats unequal risk as identical.',
        hint: 'Six of twenty hosts are reachable by anyone on the internet.',
      },
      {
        q: 'With the patch 9 days out, you apply WAF virtual patching and disable the affected API route. What exactly does this buy?',
        options: [
          'Eradication because blocking the exploit path permanently removes the software flaw',
          'Mitigation reducing known exploit risk until patching; it does not eradicate the bug',
          'No value because compliance triage stacks recognize only official vendor code fixes',
          'Complete immunity preventing every future bypass or novel variant against that CVE',
        ],
        answer: 1,
        explain:
          'Virtual patching and route disabling provide temporary mitigation against known exploit vectors while permanent patching waits—never eradication. Unknown variants can still bypass WAF signatures, so communicate clearly with leadership.',
        hint: 'Buying nine days is not the same as removing the flaw.',
      },
      {
        q: 'The vulnerability queue floods with findings from an unauthenticated external scan. What does the lesson say the SOC must do with scanner output?',
        options: [
          'Accept scanner verdicts directly because commercial tools tune severity reliably',
          'Disable unauthenticated external scans completely to conserve annual license quota',
          'Validate scan scope and context — unauthenticated checks miss flaws and mislead closure',
          'Rerun the exact same external scan profile until fluctuating result counts stabilize',
        ],
        answer: 2,
        explain:
          'Always verify scan type and authentication scope: unauthenticated scans observe only exposed banners and cannot confirm installed package versions, driving false closures or noise. Trusting blindly, disabling scans, or repeating blind runs fails.',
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
          'Network isolation via EDR to halt spread while preserving volatile memory artifacts',
          'Immediate power pull to freeze local disk sectors and kill malicious processes fast',
          'Disabling only the local built-in administrator account on the suspect workstation',
          'Leaving the endpoint connected without blocks to monitor actor activity indefinitely',
        ],
        answer: 0,
        explain:
          'EDR network isolation stops lateral spread while keeping RAM evidence (injected code, keys, live sockets) intact. Powering off forfeits memory and fits destructive attacks; leaving a host live risks spread, and local admin disable leaves implants running.',
        hint: 'The containment-decisions section weighs each action against its evidence cost.',
      },
      {
        q: 'During incident closure review, which key question gates formal exit from the eradication phase?',
        options: [
          'Did every scanned endpoint return a clean signature verdict from enterprise antivirus?',
          'Has the primary external C2 domain expired or been sinkholed by registrar takedown?',
          'If the attacker still held their stolen credentials or keys, could they re-enter?',
          'Have affected business users confirmed core desktop applications load normally again?',
        ],
        answer: 2,
        explain:
          'Eradication succeeds only when every return mechanism—persistence, exploited vulnerabilities, and valid stolen credentials—is eliminated. Clean AV scans, domain sinkholes, and normal app checks never confirm that old keys or backdoors were closed.',
        hint: 'The eradication section names one question that must be answered "no".',
      },
      {
        q: 'Mid-investigation you consider disabling the compromised user\'s account immediately. Which trade-off does the lesson flag?',
        options: [
          'Disabling the account silently purges every active cloud session and OAuth app grant',
          'It stops identity abuse immediately but alerts the actor, risking faster pivoting',
          'Emergency account disables always wait for formal change-advisory board approval',
          'Early disabling carries zero operational or tactical downside during investigations',
        ],
        answer: 1,
        explain:
          'Account disable is visible to the intruder and can prompt rushed destruction or alternate-account pivoting, so sequence it thoughtfully alongside quieter isolation and token revocation. Disabling alone does not automatically purge all tokens or require CAB delays.',
        hint: 'Containment actions differ in how quietly they can be pulled.',
      },
      {
        q: 'One host had a commodity browser infection fully removed by EDR quarantine, with clean corroborating telemetry. Which choice does the lesson endorse?',
        options: [
          'Full disk rebuild because zero-exception reimaging applies to every malware category',
          'Hard power-off followed by offline acquisition inside the isolated forensics lab',
          'Manual cleanup of reported browser folders while skipping follow-up telemetry review',
          'Bounded cleanup fits this case, while rebuild remains default for implanted hosts',
        ],
        answer: 3,
        explain:
          'Rebuild remains the default after confirmed compromises because missed implants outweigh reimage time, with one narrow exception: cleanly bounded commodity infections backed by verifying telemetry. Skip neither corroboration nor rebuild discipline.',
        hint: 'The default has one narrow, documented exception.',
      },
      {
        q: 'Services are restored and alerts are quiet on day 10 of a 60-day recurrence watch. When does the incident formally close?',
        options: [
          'When the agreed 60-day recurrence watch expires clean, not when services resumed',
          'On the exact date business services returned because operational downtime concluded',
          'Immediately upon observing consecutive quiet shifts with zero correlated alerts',
          'Only after the next annual external compliance audit reviews the final case file',
        ],
        answer: 0,
        explain:
          'Formal closure follows clean completion of the agreed 30–90 day recurrence watch monitoring known C2, accounts, and tools (consistent with NIST SP 800-61 Rev. 3 recovery). Restored uptime and quiet shifts reflect observation, not confirmed eradication.',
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
          'Write it as confirmed exfiltration so executive stakeholders grasp maximum severity',
          'Label it assessed or suspected with UTC timing and the supporting evidence source',
          'Leave the event off the timeline entirely until network proof reaches certainty',
          'Record the hypothesis without a UTC timestamp while exact transfer times stay vague',
        ],
        answer: 1,
        explain:
          'Every timeline entry carries a UTC timestamp, event description, evidence source, and confidence label. Marking unproven claims as confirmed overstates facts, omitting them hides open leads, and dropping timestamps breaks chronological integrity.',
        hint: 'The timeline section defines the four components of every entry.',
      },
      {
        q: 'A major incident is 45 minutes old with no new findings. What should you send stakeholders?',
        options: [
          'No message yet because stakeholder updates should wait for material scope changes',
          'A probable root-cause estimate so executives have a narrative ahead of press calls',
          'A request moving status discussions into direct messages to speed informal triage',
          'A cadence update stating what is known, ongoing, needed, and the next update time',
        ],
        answer: 3,
        explain:
          'Predictable cadence updates prevent rumor and align teams even when scope has not shifted. Speculation erodes trust, direct messages fragment the authoritative record, and prolonged silence invites uncoordinated executive escalations.',
        hint: 'The status-updates section argues cadence beats completeness.',
      },
      {
        q: 'A warehouse worker asks what they must do after a phishing campaign hit their site. Which register fits this audience?',
        options: [
          'Technical IOC summary containing file hashes, TLS fingerprints, and SIEM queries',
          'Operational status brief detailing containment phase, host scope, and next tasks',
          'Executive risk paragraph outlining business impact, budget trade-offs, and counsel',
          'Short, supportive, zero-blame note explaining exact user actions and the deadline',
        ],
        answer: 3,
        explain:
          'Tailor communications to the reader: end users need concise, blameless action steps and deadlines. Technical IOCs belong to SOC peers, phase briefings serve IR leads, and business-impact summaries fit executives—mismatched registers confuse readers.',
        hint: 'One incident, five translations — users get the shortest one.',
      },
      {
        q: 'Six weeks after closure, an insurer asks you to substantiate that the proxy extracts cited in the report are unaltered. What makes the answer take minutes?',
        options: [
          'Written recollections signed by the duty analyst who performed the original export',
          'Creation-time SHA-256 hashes plus an unbroken custody log tracking every transfer',
          'The cloud proxy vendor SLA letter attesting to routine platform logging reliability',
          'High-resolution SIEM dashboard screenshots captured during the response bridge call',
        ],
        answer: 1,
        explain:
          'Hash artifacts at creation (recording tool and version) and log every transfer in a chain-of-custody ledger inside restricted storage. Memory recalls, vendor SLAs, and dashboard screenshots cannot cryptographically prove unaltered evidence.',
        hint: 'One row per touch, recorded the day it happened.',
      },
      {
        q: 'A post-incident review produced a strong timeline discussion but no tracked follow-up items. What does the lesson call this?',
        options: [
          'A successful review because candid timeline alignment is the primary deliverable',
          'An efficient post-mortem that preserved analyst capacity for active queue triage',
          'Theater — reviews count only via owned, dated actions verified at 30/90 days',
          'A discoverable legal exposure requiring prompt deletion of rough meeting notes',
        ],
        answer: 2,
        explain:
          'Improvement requires owned, dated action items—new detections, telemetry fixes, or process updates—tracked through 30- and 90-day verification. Without concrete follow-through, reviews become theater that leaves underlying gaps unchanged.',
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
          'Victim — compromised internal hosts and identities are usually inferred from feeds',
          'Capability — malicious payloads and exploit code stay invisible to EDR sensors',
          'Adversary — actor identity is inferred from patterns rather than logged directly',
          'Infrastructure — attacker relay servers and domains cannot be observed in logs',
        ],
        answer: 2,
        explain:
          'The adversary vertex is an analytical inference drawn from converging infrastructure reuse, capability overlap, and victim targeting. Telemetry directly observes victim hosts, delivered capabilities, and contacted infrastructure.',
        hint: 'Which vertex is a conclusion rather than an observation?',
      },
      {
        q: 'A beacon lands from a workstation to a fresh C2 IP. Which Diamond pivot is the scoping question for blast radius?',
        options: [
          'Infrastructure→Victim: find every internal host touching that IP, domain, or cert',
          'Capability→Adversary: map the beacon framework to attributed threat actor groups',
          'Victim→Infrastructure: list every external destination contacted by patient zero',
          'Adversary→Capability: catalog additional tooling linked to the suspected actor',
        ],
        answer: 0,
        explain:
          'Blast-radius scoping walks from Infrastructure to Victim across logs (typically ±7 days) to find peers hitting the same IP, domain, or certificate. Attribution and single-host profiling help contextually but do not bound fleet exposure first.',
        hint: 'Start from what the attacker rented, not from what they built.',
      },
      {
        q: 'You block the SHA-256 of a malicious loader fleet-wide. In Pyramid of Pain terms, what did that accomplish?',
        options: [
          'A durable victory preventing that malware family from operating across the fleet',
          'A level-1 pause defeated by repacking; the real win is retrohunting prior runs',
          'A level-6 TTP detection because SHA-256 digests capture full execution behavior',
          'Zero operational value because file hashes offer no help in incident response',
        ],
        answer: 1,
        explain:
          'Hashes occupy the trivial base level—trivial recompiling bypasses them—yet an exact hash excels at retrohunting prior executions while extracting durable artifacts. Calling hashes useless ignores their rapid scoping value.',
        hint: 'The block is the pause button; the retrohunt is the deliverable.',
      },
      {
        q: 'Why does an imphash hunt succeed where the exact-file hash hunt returned zero hits?',
        options: [
          'Imphash uses a stronger cryptographic algorithm than SHA-256 for binary matching',
          'Imphash runs natively inside cloud SIEM indexers to expand historical log scope',
          'Imphash matches signed Windows libraries exclusively, avoiding unsigned droppers',
          'Imphash hashes PE import tables, surviving minor recompiles at a higher pyramid tier',
        ],
        answer: 3,
        explain:
          'Imphash derives from a PE executable\'s import table, which frequently persists across recompilation or repacking even after SHA-256 changes. It raises attacker cost toward level-4 artifacts rather than offering stronger cryptography.',
        hint: 'The pyramid rewards indicators that survive the attacker\'s cheapest countermove.',
      },
      {
        q: 'A partner shared details marked TLP:AMBER. Your report goes to a community working group (TLP:GREEN audience). What may you include?',
        options: [
          'The full package because authors apply their own marking rules to outbound memos',
          'Key AMBER facts because sector community members generally act as trusted peers',
          'Nothing from AMBER without sender OK — markings travel with inherited content',
          'Bare IOCs only because atomic indicators remain exempt from TLP 2.0 restrictions',
        ],
        answer: 2,
        explain:
          'Under TLP 2.0, TLP:AMBER limits sharing to your organization and clients needing to know (TLP:AMBER+STRICT is org-only). Copying AMBER material—including IOCs—into a TLP:GREEN community report requires sender permission or omitting it.',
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
          'Write a specific investigative question to select log sources and collection order',
          'Open the largest retained SIEM index immediately to capture every adjacent event',
          'Isolate every workstation inside the same subnet before reading alert context',
          'Schedule a structured debrief interview with the Tier-1 analyst who escalated it',
        ],
        answer: 0,
        explain:
          'Define the investigative question first—credential spread demands different telemetry than exfiltration—then rank sources by availability and retention. Blindly querying the largest index produces noise, and blanket containment acts prematurely.',
        hint: 'Sources are chosen by the question, never the other way around.',
      },
      {
        q: 'You must prove what a host downloaded three days ago. Which statement reflects the lesson\'s source ranking?',
        options: [
          'Full disk images expire fastest, so acquire raw disk volumes ahead of wire logs',
          'Pcaps roll off in days, EDR in weeks, disk images last — query in decay order',
          'Query sequence becomes irrelevant once legal counsel authorizes data collection',
          'Offline backups come first because immutable snapshots retain network payloads',
        ],
        answer: 1,
        explain:
          'Rank telemetry by decay rate: short-retention pcaps first, EDR history next, and disk images last. Disk acquisition does not outrun rolling network captures, legal approval does not pause retention clocks, and backups lack live wire context.',
        hint: 'Retention clocks, not preference, set the collection order.',
      },
      {
        q: 'You inherit a closed ticket labeled only "Emotet" on one host. Walking the ATT&CK tactics forward, what is the discipline\'s most likely payoff?',
        options: [
          'Surfacing missed persistence or credential theft such as Run keys or LSASS',
          'Validating that the automated antivirus family label matched vendor naming guides',
          'Drafting a richer malware background summary for external threat-sharing portals',
          'Triggering mandatory reimaging across every workstation inside the department',
        ],
        answer: 0,
        explain:
          'Walking tactics asks what survived past initial detection, often revealing missed Run keys or LSASS access inside prematurely closed tickets. Family labels vary across vendors, summaries add no scope, and mass reimages are containment decisions.',
        hint: 'Walk persistence and credential-access tactics even after closure.',
      },
      {
        q: 'You export a memory image and two event-log extracts from a suspect host. What is the L2 minimum for each artifact?',
        options: [
          'Place exports inside a shared folder titled with the primary SIEM ticket number',
          'Send a summary email to the incident lead listing filenames and total byte size',
          'No formal record is needed unless external counsel confirms active litigation',
          'Record SHA-256 at creation, a custody-log entry, and the collection tool version',
        ],
        answer: 3,
        explain:
          'Hash every artifact at creation, record tool and version, and maintain one custody row per transfer—internal incidents can turn legal or regulatory months later. Folder labels and emails cannot establish integrity, and skipping custody risks exclusion.',
        hint: 'Three things per artifact — one is a row in a log.',
      },
      {
        q: 'A reviewer asks why the report labels the VPN-to-RDP actor link "assessed" rather than confirmed. What is the method answer?',
        options: [
          'Assessed serves as a concise editorial synonym for confirmed in executive prose',
          'Assessed acts as a legal hedge conveying no structured evidentiary distinction',
          'Consistent facts align, yet no direct artifact links both logons unambiguously',
          'Assessed indicates analysts distrust underlying SIEM timestamp synchronization',
        ],
        answer: 2,
        explain:
          'Confirmed requires a direct linking artifact; assessed reflects converging facts lacking direct attribution; suspected denotes a single weak signal. Explicit confidence labels keep analytical narratives honest rather than hedging or blaming SIEM health.',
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
          'Join Sysmon 1 to Sysmon 3 by ProcessGuid to flag system binaries opening sockets',
          'Compare the certutil.exe binary SHA-256 against the local OS component store',
          'Verify whether certutil.exe appears on the current EDR global exclusion list',
          'Inspect Windows Prefetch artifacts to count earlier certutil.exe executions',
        ],
        answer: 0,
        explain:
          'Correlating Sysmon Event 1 (process creation) with Event 3 (network connection) on ProcessGuid rapidly exposes LOLBins fetching external payloads. File hashes, exclusion lists, and Prefetch provide secondary context rather than the transfer itself.',
        hint: 'Two event IDs, one process GUID, one query.',
      },
      {
        q: 'Sysmon 10 shows lsass.exe access from a backup-agent process with grantedAccess 0x1410, occurring nightly across 200 endpoints. What is the call?',
        options: [
          'Confirmed credential dumping because any read handle against lsass.exe is hostile',
          'Active zero-day exploitation abusing the backup agent software update channel',
          'Verify caller, signature, and baseline — mask 0x1410 alone cannot decide intent',
          'Sysmon configuration defect duplicating legitimate kernel memory audit events',
        ],
        answer: 2,
        explain:
          'Access mask 0x1410 appears in both legitimate backup/EDR agents and older credential-dumping tools, so caller identity, valid signature, binary path, and fleet baseline decide—never the target name or mask alone. Always validate exceptions.',
        hint: 'The access mask and the caller decide — not the target image.',
      },
      {
        q: 'A process tree reads outlook.exe → winword.exe → cmd.exe → powershell.exe -enc <base64> → dropper.exe. What does the tree narrate?',
        options: [
          'Automated Office repair triggered by a partially installed security update',
          'Routine mail-flow forwarding rule processing messages on a shared mailbox',
          'Scheduled disk optimization chain spawned silently during user idle periods',
          'Phishing email → macro → shell → encoded PowerShell → payload chain drop',
        ],
        answer: 3,
        explain:
          'Shown top-down (and traced bottom-up from the alert), the parent-child chain tells the classic phishing-to-payload delivery story. Office repair, mail automation, and maintenance tasks do not spawn encoded PowerShell downloading droppers.',
        hint: 'Each arrow is a decision someone\'s code made.',
      },
      {
        q: 'Injection has broken the process story — a signed svchost shows a bizarre command line with no service context. Which pivot set does the lesson prescribe?',
        options: [
          'Reboot the endpoint immediately and reconstruct the tree after restart logs',
          'Hash, network data, and event timeline — independent of parent lineage',
          'User profile folders, browser download history, and desktop shortcut metadata',
          'Windows System Event 7045 service-installation records reviewed in isolation',
        ],
        answer: 1,
        explain:
          'When injection or hollowing corrupts parentage, pivot to binary hashes, outbound network records, and chronological timelines—none rely on spoofed parent-child links. Rebooting drops RAM, user profiles skip execution, and 7045 alone is incomplete.',
        hint: 'Three sources survive when parentage lies.',
      },
      {
        q: 'During a Windows investigation you need per-process visibility into which domains each process resolved. Which Sysmon event answers this?',
        options: [
          'Sysmon Event 13 — registry value sets exposing persistent startup modifications',
          'Sysmon Event 11 — file creations showing where downloaded executables landed',
          'Sysmon Event 22 — DNS queries attributing domain lookups directly to processes',
          'Sysmon Event 8 — remote thread creations flagging cross-process injection attempts',
        ],
        answer: 2,
        explain:
          'Sysmon Event 22 links DNS queries to the calling process, enabling attribution of C2 or DGA lookups. Event 13 tracks registry values, Event 11 logs file writes, and Event 8 captures remote thread injection—each serves a distinct pivot.',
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
          'Process creation Event 1 with DNS query Event 22 attributing outbound lookups',
          'Service install (7045, System log) with process creation (Sysmon Event 1)',
          'LSASS process access Event 10 with executable disk write Event 11 records',
          'Windows Security audit filtering rules with Sysmon RuleName field tagging',
        ],
        answer: 1,
        explain:
          'Event 7045 lives in the Windows System log (Security Event 4697 is its optional audit pair) and records service installation; Sysmon 1 records process execution. Judge the path on 7045, then pivot to Sysmon 1 to find the installing process.',
        hint: 'One event says "installed" — the other says "executed".',
      },
      {
        q: 'Sysmon EID 1 shows PSEXESVC.exe spawning as SYSTEM on an application server. Where does the lesson send you next?',
        options: [
          'Windows Update history logs searching for a newly deployed PsExec patch set',
          'Print Spooler operational logs reviewing queued remote document submissions',
          'No follow-up needed because PsExec indicates authorized admin troubleshooting',
          'System log Event 7045 (and Security 4697) to trace when and who installed it',
        ],
        answer: 3,
        explain:
          'PSEXESVC running as SYSTEM marks remote service-based execution. Check System log Event 7045 (plus Security Event 4697 if enabled) to confirm install timing and actor account against change windows—never assume PsExec is automatically authorized.',
        hint: 'The install event carries the account that wrote it.',
      },
      {
        q: 'A persistence sweep on a compromised host came back clean for Run keys, scheduled tasks and services. What can still hide a filter-plus-consumer pair?',
        options: [
          'WMI subscriptions in root\\subscription via Sysmon 19/20/21 or EDR',
          'Windows Recycle Bin metadata folders storing deleted executable staging files',
          'Local hosts file entries redirecting internal DNS lookups to external relays',
          'Legacy Internet Explorer security zone settings inside user registry hives',
        ],
        answer: 0,
        explain:
          'WMI permanent event subscriptions bind filters to consumers inside root\\subscription without dropping binaries or setting Run keys. Query the namespace directly or monitor Sysmon 19/20/21; Recycle Bin, hosts files, and browser zones are unrelated.',
        hint: 'The stealthiest persistence never touches disk.',
      },
      {
        q: 'Event 4698 registers a task under \\Updates\\PatchService that executes a VBS from AppData at every logon. What completes the judgment?',
        options: [
          'The task display name because vendor-style PatchService labels denote safety',
          'Event ID 4698 alone because any registered task proves authorized patching',
          'Task Scheduler icon styling showing whether an executable came from Microsoft',
          'Task XML fields — trigger, action, and account context beat task naming',
        ],
        answer: 3,
        explain:
          'Event 4698 identifies the creator while the task XML reveals actual behavior: trigger (logon), action (VBS in AppData), and running account. Attackers mimic vendor names inside task paths, so rely on XML behavior rather than names or bare IDs.',
        hint: 'Camouflage lives in the folder name; behavior lives in the XML.',
      },
      {
        q: 'Defender raised an AMSI block on a script; minutes later the same logic re-executes in small chunks. What does the lesson call this?',
        options: [
          'Routine Defender retry behavior after receiving incremental signature updates',
          'Active defense evasion — a finding even if final payload execution failed',
          'Expected PowerShell module autoloading splitting large script imports safely',
          'Path-resolution corruption caused by duplicate entries inside PSModulePath',
        ],
        answer: 1,
        explain:
          'Chunked re-execution immediately after an AMSI block demonstrates deliberate evasion (ATT&CK Stealth / TA0005), making the attempt itself an alertable finding even when blocked. Defender updates, module autoloading, and PSModulePath errors do not retry like this.',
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
          'Windows registry Run keys, scheduled tasks, and WMI root\\subscription entries',
          'Desktop browser extensions, local bookmarks, and user wallpaper configurations',
          'User crontabs, /etc/cron*, systemd timers/units, and ~/.ssh/authorized_keys',
          'Local dpkg cache archives, manpages, and static /proc/cpuinfo hardware dumps',
        ],
        answer: 2,
        explain:
          'Linux persistence checks inspect per-user and /etc/cron* jobs, systemd timers and units, and SSH authorized_keys—never stopping after the first finding. Registry/WMI entries are Windows artifacts, and browser or /proc data are not Linux persistence.',
        hint: 'Four places a job or a key can wait for the next login.',
      },
      {
        q: 'auth.log shows "Accepted publickey" for an interactive account from a hosting-range IP at 03:12Z, with sudo to root two minutes later. What does the lesson read from this?',
        options: [
          'Key-based entry from anomalous infrastructure plus rapid sudo — correlate all',
          'A malfunctioning SSH agent forwarding stale session keys from a user laptop',
          'Expected automated cron maintenance authenticating through local loopback keys',
          'An expired TLS client certificate automatically rotating across bastion hosts',
        ],
        answer: 0,
        explain:
          '/var/log/auth.log (or /var/log/secure on RHEL) captures the intrusion narrative: unexpected SSH key access followed closely by sudo elevation. Treat it as likely compromise and correlate live processes, sockets, and persistence immediately.',
        hint: 'Accepted logins from strange IPs plus sudo — read them in sequence.',
      },
      {
        q: 'Where does the ordered sweep direct the file-drop check on a Linux host?',
        options: [
          '/usr/share/doc manuals and cached apt archive directories under /var/cache',
          '/tmp, /dev/shm, /var/tmp, plus find / -mtime -2 -type f -executable sweeps',
          'Only the interactive user Desktop directory and recent GUI trash folders',
          'Binary systemd journal stores located strictly inside /var/log/journal logs',
        ],
        answer: 1,
        explain:
          'Attackers commonly stage binaries and hidden dotfiles inside world-writable directories (/tmp, /dev/shm, /var/tmp) alongside recently modified executables. Documentation, Desktop folders, and journal files are not primary Linux staging locations.',
        hint: 'Three world-writable directories and a find by modification time.',
      },
      {
        q: 'You suspect a system binary was replaced on a Debian server. Which lesson check verifies it?',
        options: [
          'debsums (or rpm -Va on RPM systems) to flag altered packaged binary hashes',
          'df -h to identify unexpected disk utilization shifts across root partitions',
          'uptime to inspect system runtime and locate unexplained unplanned reboots',
          'history to review recent interactive shell commands executed by operators',
        ],
        answer: 0,
        explain:
          'Verify binary integrity via package checksums (debsums on Debian/Ubuntu, rpm -Va on RPM distros) plus lsattr immutable-bit checks. Disk usage, uptime, and shell history answer operational questions without validating executable integrity.',
        hint: 'The package manager remembers what its files should be.',
      },
      {
        q: 'meridian-web-03 shows roughly 40 MB outbound to one hosting IP across three days from the apache account. Why does the lesson size egress in megabytes?',
        options: [
          'To dramatize routine network spikes when briefing non-technical executives',
          'Because any outbound transfer above ten megabytes proves bulk database theft',
          'Because Linux netfilter counters cannot record raw packet or byte totals',
          'To quantify egress against baseline and shape severity and legal calls',
        ],
        answer: 3,
        explain:
          'Measuring bytes sent against baseline turns ambiguous anomalies into concrete business impact—40 MB suggests targeted querying rather than bulk dumping, informing severity and disclosure calls without exaggerating or guessing.',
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
          'Authenticator app drift requiring routine device re-enrollment during work hours',
          'Upstream mobile push latency queuing delayed prompts from daytime login retries',
          'MFA fatigue — treat as breached, revoke/reset, deploy number match or FIDO2',
          'Directory synchronization lag delaying token updates with Microsoft Entra ID',
        ],
        answer: 2,
        explain:
          'Repeated push prompts ending in approval indicate MFA fatigue with a compromised password already in play. Revoke sessions, reset credentials, and move to number matching or phishing-resistant FIDO2/passkeys instead of blaming app or sync lag.',
        hint: 'The volume and the hour are the signature; the tap is the breach.',
      },
      {
        q: 'A user\'s password AND MFA both passed, yet the attacker holds the live session from their own infrastructure. Which technique is this?',
        options: [
          'AiTM phishing proxying both factors live to intercept the issued session token',
          'Password spraying cycling common passwords slowly across many user accounts',
          'AS-REP roasting requesting unauthenticated Kerberos blobs for offline cracks',
          'Silver ticket forgery minting service tickets using stolen service hash keys',
        ],
        answer: 0,
        explain:
          'Adversary-in-the-middle proxies relay credentials and MFA live to steal the resulting session cookie; phishing-resistant MFA (FIDO2/passkeys) mitigates origin replay. Spraying stops before MFA, and roasting or silver tickets skip user logins.',
        hint: 'Both factors passed because the proxy replayed them.',
      },
      {
        q: 'A directory review finds accounts with "do not require Kerberos preauthentication" enabled. What risk does the lesson attach?',
        options: [
          'No material exposure — legacy compatibility default required by older clients',
          'Automatic account lockouts triggered after three failed logon retry attempts',
          'AS-REP roasting — crackable hashes leaked to any requester reaching the KDC',
          'Golden ticket issuance allowing unrestricted TGT forging via KRBTGT secrets',
        ],
        answer: 2,
        explain:
          'Disabling Kerberos pre-authentication lets any requester reaching the KDC (TCP/UDP 88—not only authenticated users) retrieve an AS-REP response for offline password cracking. It is unrelated to lockout thresholds or KRBTGT golden-ticket material.',
        hint: 'The flag lets anyone request a crackable blob without the password.',
      },
      {
        q: 'Security log shows a burst of 4624 Type 3 network logons with logon process NtLmSsp from one workstation toward many servers. What is the read?',
        options: [
          'Pass-the-hash NTLM fan-out — hunt source credentials and revoke live sessions',
          'Planned enterprise file-share migration authenticating across target servers',
          'Routine print-server spooler activity mapping client printers on startup',
          'DNS resolver failover forcing workstation clients onto legacy NTLM fallback',
        ],
        answer: 0,
        explain:
          'Rapid Type 3 NtLmSsp fan-out from one workstation to many servers matches pass-the-hash lateral movement. Inspect the source host for credential theft and revoke sessions alongside resets; migrations, printing, and DNS do not cause this burst.',
        hint: 'One host authenticating as the same user to many servers.',
      },
      {
        q: 'After evicting a stolen session, which artifact set defines the actual breach scope?',
        options: [
          'The numeric Entra ID sign-in risk score logged during initial authentication',
          'The total count of failed or approved MFA challenges issued to the user phone',
          'The historical IP reputation ratings recorded for the attacker hosting range',
          'Actions taken inside the session — mailbox reads, rules, OAuth grants, downloads',
        ],
        answer: 3,
        explain:
          'Login metadata shows how the actor entered; breach impact lies in what the session touched—mailbox access, planted inbox rules or forwarding, OAuth grants, and file downloads—many of which persist even after token revocation.',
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
          'No additional checks — a low timing CV alone conclusively confirms active C2',
          'Formal SOC manager approval confirming acceptable wording inside ticket notes',
          'Three independent signals — timing plus domain age, TLS profile, and process',
          'Thirty days of passive observation before raising formal escalation tickets',
        ],
        answer: 2,
        explain:
          'Correlate at least three independent indicators—timing math, domain age or TLS fingerprint (JA4/JA3), and endpoint process attribution—before calling traffic C2. Low CV alone overreaches, manager sign-off is not evidence, and waiting cedes dwell.',
        hint: 'The lesson counts corroborators, not days.',
      },
      {
        q: 'Which Zeek log lets you sweep the fleet for a payload\'s hash without re-reading the pcap?',
        options: [
          'conn.log recording session durations, byte counts, and TCP connection states',
          'dns.log capturing queried domain names, record types, and resolved answers',
          'weird.log surfacing malformed framing and unexpected protocol anomaly notices',
          'files.log recording carved transferred files along with computed hashes',
        ],
        answer: 3,
        explain:
          'Zeek files.log computes hashes of extracted transfers on the wire, enabling rapid fleet-wide payload sweeps without re-parsing raw pcaps. conn.log, dns.log, and weird.log hold session, lookup, and anomaly metadata rather than file hashes.',
        hint: 'One log carves files straight out of the stream.',
      },
      {
        q: 'ssl.log shows a 9-day-old domain with a Let\'s Encrypt certificate and a JA3 fingerprint matching no browser build in your inventory. What does the lesson conclude about encrypted traffic?',
        options: [
          'TLS metadata — SNI, cert age, and client fingerprint — often suffices unencrypted',
          'Encryption conceals every useful network attribute until full TLS interception',
          'Only source and destination IP addresses remain visible inside encrypted streams',
          'Untrusted certificates automatically allow passive tools to decrypt HTTP bodies',
        ],
        answer: 0,
        explain:
          'Encrypted handshakes still expose SNI, certificate age, timing, volume, and TLS fingerprints (prefer JA4+ for new rules as modern browser cipher shuffling weakens static JA3). TLS hides payload bodies, not metadata, regardless of cert trust.',
        hint: 'The handshake leaks who is talking, not what they say.',
      },
      {
        q: 'A host moves 8 GB/day to a cloud-storage endpoint — triple its 90-day baseline — in small persistent transfers. Which taught pattern fits?',
        options: [
          'Expected cloud backup-agent syncing based strictly on total daily transfer volume',
          'Transient QUIC protocol negotiation overhead generating repeated small flows',
          'Routine CDN prefetch behavior optimizing cached static web asset distribution',
          'Slow-drip exfiltration — persistent outbound trickle exceeding host baseline',
        ],
        answer: 3,
        explain:
          'Steady small uploads to cloud storage totaling triple a host\'s 90-day baseline match slow-drip exfiltration. Compare egress against that host\'s historical baseline rather than dismissing the volume as backups, QUIC retries, or CDN caching.',
        hint: 'Compare the host to itself, not to the fleet average.',
      },
      {
        q: 'Given a pcap, what is the lesson\'s method for reading an attack exchange?',
        options: [
          'Inspect raw hexadecimal packet bytes sequentially from start to end of file',
          'Filter to suspect host, sort chronologically, Follow TCP Stream, export objects',
          'Export packet timestamps into a spreadsheet to graph aggregate frame counts',
          'Rely exclusively on Wireshark expert-info severity warnings for final verdicts',
        ],
        answer: 1,
        explain:
          'Narrowing by host, ordering by time, using Follow TCP Stream, and exporting objects converts dense captures into readable transcripts and recovered payloads. Raw hex dumps and counts obscure narrative, and expert info flags hints only.',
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
          'Full binary reverse engineering to source level as the core L2 shift output',
          'Identity, behavior, origin, spread, IOCs — full RE stays with L3 teams',
          'Malware family classification derived solely from executable icons and names',
          'Regulatory breach costing and external statutory notification threshold calls',
        ],
        answer: 1,
        explain:
          'L2 triage determines what it is, what it does, where it came from, where else it sits, and actionable IOCs via intel, sandbox, and EDR; deep reverse engineering belongs to L3/malware teams. Icons mislead, and legal costing belongs outside SOC.',
        hint: 'Five questions on shift — the sixth belongs to another team.',
      },
      {
        q: 'You caught a dropper\'s macro on one host. What does the delivery-chain model tell you to hunt next?',
        options: [
          'Nothing further because stopping the macro halts the entire attack lifecycle',
          'Ransom notes exclusively to support downstream actor attribution workflows',
          'Follow-on loader and payload stages, which may reside briefly or only in RAM',
          'End-user mailboxes only to count duplicate incoming phishing messages received',
        ],
        answer: 2,
        explain:
          'Staged delivery chains progress from dropper to loader to payload—often in memory—so stopping at the macro leaves sibling stages active on peer hosts. Hunt every link before declaring scope closed.',
        hint: 'The hash you hold is one link of several.',
      },
      {
        q: 'After a controlled detonation, which two report sections does the lesson call the best sweep pivots?',
        options: [
          'Mutex names and TLS client fingerprints — behaviors outliving file-hash churn',
          'Detonation screenshot galleries paired with overall compiled payload byte size',
          'Commercial sandbox vendor branding logos paired with report submission IDs',
          'Static PE header compile timestamps evaluated alone without runtime context',
        ],
        answer: 0,
        explain:
          'Mutexes and TLS client fingerprints (JA4/JA3) resist routine recompilation far better than static file hashes, making them strong fleet-wide pivots. Screenshots, sizes, report IDs, and forged compile timestamps identify one artifact, not siblings.',
        hint: 'Hunt on what the malware does, not what it weighs.',
      },
      {
        q: 'A feed package contains a JA3 matching your own last quarter\'s incident, a domain in a subnet that hosted your historic C2, and an 8-month-old IP. How do you treat them?',
        options: [
          'Block all three indicators immediately at perimeter controls and close ticket',
          'Hunt TLS fingerprint and domain; retire the stale IP as likely reassigned',
          'Discard the TLS fingerprint because encrypted client hashes cannot be hunted',
          'Defer all triage actions until commercial premium intel validates all three',
        ],
        answer: 1,
        explain:
          'Corroborated higher-pyramid pivots (TLS fingerprint and related domain) merit active hunts with recorded decay dates, while an unvalidated 8-month-old IP risks false positives from reassignment. Blanket blocking invites outages, and TLS hunts are standard.',
        hint: 'Rank by pain and by age before you block anything.',
      },
      {
        q: 'Detonation and telemetry profile a sample as a RAT loader: persistence, 55-second beaconing, no credential access observed yet. Which response package fits the family?',
        options: [
          'Rebuild affected hosts, block C2, evaluate credential resets, share IOCs fast',
          'Launch executive ransomware extortion escalation and ransom payment reviews',
          'Leave the host untouched because RAT loaders remove themselves after tasking',
          'Route the ticket solely as a disciplinary referral for the clicking employee',
        ],
        answer: 0,
        explain:
          'RAT implants grant interactive control, demanding rebuilds, C2 blocking, conditional credential resets, and rapid IOC handoff to detection engineering. Extortion posture fits ransomware, self-removal is false, and user blame never removes malware.',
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
          'Illicit OAuth consent phishing harvesting delegated mailbox read permissions',
          'Cross-account role assumption traversing federated partner trust boundaries',
          'Audit-trail tampering invoking StopLogging to blind control-plane tracking',
          'Cryptojacking abusing stolen keys to spin up unauthorized GPU compute',
        ],
        answer: 3,
        explain:
          'Dormant IAM keys launching GPU instances in an unusual region signify cryptojacking; investigate the principal baseline and full timeline. OAuth consent needs app grants, cross-account pivots show AssumeRole, and trail tampering disables logging.',
        hint: 'GPUs, in a new region, from an identity that had been silent.',
      },
      {
        q: 'A scanner finds an S3 bucket whose PutBucketPolicy sets Principal to "*". Why does the lesson treat this as urgent?',
        options: [
          'Wildcard bucket principals noticeably degrade S3 read-latency performance',
          'Open bucket policies create exposure only when S3 versioning stays disabled',
          'Scanners locate exposed storage fast, risking immediate external theft',
          'Cloud IAM guardrails prevent any S3 bucket policy from enabling public reads',
        ],
        answer: 2,
        explain:
          'When S3 Block Public Access is disabled or bypassed, Principal:"*" exposes bucket contents to automated internet scanners within hours. Versioning does not restrict read access, and IAM does not unconditionally stop public bucket policies.',
        hint: 'The internet finds open buckets faster than your ticket queue moves.',
      },
      {
        q: 'CloudTrail shows UpdateLoginProfile issued by a role that has never managed users. What does the lesson flag this as?',
        options: [
          'High-value alert — intruder resetting passwords to lock out the real user',
          'Automated password-expiry rotation executing via a scheduled IAM job task',
          'Routine billing synchronization job updating finance team account attributes',
          'Standard self-service password change completed by the authenticated account',
        ],
        answer: 0,
        explain:
          'Unexpected UpdateLoginProfile calls indicate account takeover or lockout persistence against legitimate owners. Compare the caller against its historical baseline and change windows rather than assuming automation or self-service resets.',
        hint: 'Check who normally touches login profiles — and who never has.',
      },
      {
        q: 'A compromised vendor partner account assumes a role into your account and begins enumerating resources. Which pattern and first query?',
        options: [
          'Cryptojacking — review GPU instance spend trends and regional quotas first',
          'Consent phishing — disable the third-party OAuth application grant first',
          'Cross-account pivot — query external AssumeRole calls and full role timeline',
          'Trail tampering — rebuild deleted CloudTrail logging sinks before scoping',
        ],
        answer: 2,
        explain:
          'External partner access entering via STS indicates a cross-account pivot: query CloudTrail AssumeRole events from that principal, trace the assumed role\'s full timeline, and tighten trust policies. GPU spend, OAuth, and trails miss the pivot.',
        hint: 'The trust relationship is the door — query who walked through it.',
      },
      {
        q: 'Post-incident, which output turns the leaked deploy-ci key case into durable defense?',
        options: [
          'Expanding the finalized incident report narrative with raw CloudTrail dumps',
          'Procuring a third-party CSPM platform without deploying custom alert rules',
          'Escalating blame directly against the engineer owning the public repository',
          'Secret scanning, key-creation/escalation alerts, and least-privilege policies',
        ],
        answer: 3,
        explain:
          'Hardening converts observed TTPs into preventive controls and alerts: repo secret scanning, alerts on pipeline CreateAccessKey or denied AttachUserPolicy calls, and least-privilege IAM/SCPs. Longer reports, shelfware, and blame fail to reduce risk.',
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
          'An estimated compromise percentage delivered verbally on the response bridge',
          'Hosts, accounts, data, and window — cited evidence, split proven vs suspected',
          'Cumulative weekly SIEM alert counts framed as a proxy for business impact',
          'A complete export listing every active endpoint recorded inside the CMDB',
        ],
        answer: 1,
        explain:
          'Written scope quantifies four dimensions—hosts, accounts, data, and time window—each backed by artifact citations and divided into proven versus suspected (the hunt queue). Estimates, alert totals, and raw inventory never measure impact.',
        hint: 'Four questions, one split, every line cited.',
      },
      {
        q: 'Nobody can say whether an exploit of your top CVE would fire an alert. What does the lesson call this gap?',
        options: [
          'An external vendor engineering defect standing outside SOC program influence',
          'An expected limitation because alert coverage cannot be validated for CVEs',
          'A detection-coverage gap — test alerting and log misses as backlog priorities',
          'Justification to defer patching until the next scheduled maintenance cycle',
        ],
        answer: 2,
        explain:
          'Confirming whether exploitation of top CVEs triggers alerts is high-value L2 vulnerability work; unknown visibility is a detection-coverage gap feeding the engineering backlog. Blaming vendors or delaying patches leaves blind spots wide open.',
        hint: 'If the honest answer is "no alert", that IS the backlog item.',
      },
      {
        q: 'A confirmed endpoint compromise with a live intruder. Which order does the systematic containment sequence prescribe?',
        options: [
          'Purge persistence first → isolate endpoint → capture volatile memory last',
          'Isolate → capture volatile data → block/hunt IOCs → reset creds → purge',
          'Reset credentials first → purge persistence → isolate the host at the end',
          'Reimage the endpoint immediately → investigate scope from offsite backups',
        ],
        answer: 1,
        explain:
          'Follow the protective sequence: isolate to halt spread, capture volatile RAM, block and hunt IOCs fleet-wide, reset credentials, then purge persistence once evidence is secured. Purging or reimaging early destroys essential artifacts.',
        hint: 'Stop the bleeding, snapshot, then cut the roots.',
      },
      {
        q: 'Which structure does the lesson require for the final incident report?',
        options: [
          'Unedited SIEM CSV exports attached chronologically to the escalation thread',
          'Raw war-room chat transcripts compiled and forwarded directly to executives',
          'A deep reverse-engineering malware appendix covering static disassembly only',
          'Exec summary, UTC timeline, scope, root cause, lessons, and owned action plan',
        ],
        answer: 3,
        explain:
          'A final report serves two readers simultaneously: plain-language executive summary up front, followed by reconstructable UTC timeline, scope, root cause, performance review, and owned dated remediations. Raw dumps and chat logs are appendices only.',
        hint: 'Two readers at once: the executive on page one, the peer after it.',
      },
      {
        q: 'The IR lead wants the post-incident review to name the analyst who clicked the phishing link. What does the lesson direct?',
        options: [
          'Blameless review — walk timeline and detections, track 30/90 actions',
          'Name individuals publicly to enforce stricter individual ticket vigilance',
          'Cancel the formal review meeting altogether to preserve short-term morale',
          'Transfer review facilitation exclusively to corporate legal counsel teams',
        ],
        answer: 0,
        explain:
          'Blameless reviews conducted promptly surface honest timelines and systemic gaps, outputting owned action items verified at 30 and 90 days. Public naming drives concealment, skipping loses learning, and legal counsel does not replace SOC reviews.',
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
          'One diamond covering the entire intrusion from initial phish to recovery',
          'One diamond per event, linked by shared-feature pivots across the timeline',
          'One reusable diamond per named adversary group shared across investigations',
          'One standalone diamond per log source contributing telemetry to the incident',
        ],
        answer: 1,
        explain:
          'Map each discrete event to a four-vertex diamond; shared features between diamonds form pivots that assemble an incident chain. Collapsing a whole intrusion into one diamond obscures missed pivots and unexplained intermediate events.',
        hint: 'The intrusion is the chain; the diamond is one link.',
      },
      {
        q: 'Scoping a confirmed C2 case before the bridge call. Which pivot produces the blast-radius answer first?',
        options: [
          'Victim→Capability: catalog every additional binary run on patient zero',
          'Capability→Adversary: identify which actor group deploys this loader kit',
          'Infrastructure→Victim: find every host hitting that IP, domain, or cert',
          'Adversary→Victim: review industry sectors targeted by the attributed group',
        ],
        answer: 2,
        explain:
          'Walking Infrastructure→Victim over the retrohunt window (±7 days) quickly reveals every internal host contacting the C2 infrastructure. Host profiling and actor attribution add context later but do not bound fleet blast radius first.',
        hint: 'Scope from the rented infrastructure outward.',
      },
      {
        q: 'Why are TTP-level detections (pyramid level 6) the strategic endgame despite being the hardest to build?',
        options: [
          'Compliance auditors recognize only behavioral rules during external reviews',
          'They survive rotated hashes, domains, and tools, forcing costly retool',
          'They eliminate all false positives and require zero ongoing tuning effort',
          'They replace underlying endpoint and network logging telemetry completely',
        ],
        answer: 1,
        explain:
          'Atomic indicators break whenever attackers rotate tooling or hosts; TTP rules catch core behaviors and force costly retooling. Behavioral analytics still require baselining and depend directly on strong endpoint and network telemetry.',
        hint: 'What must the attacker change when everything cheap is already defeated?',
      },
      {
        q: 'A threat report from a vendor you trust carries the Admiralty rating B2. What does that assert?',
        options: [
          'Completely reliable vendor source delivering independently confirmed facts',
          'Usually reliable source, probably true claim — graded per specific claim',
          'Unreliable vendor source submitting an improbable unverified intelligence tip',
          'Permanent organization-wide quality score fixed across all vendor reports',
        ],
        answer: 1,
        explain:
          'In the Admiralty scale, B means usually reliable source and 2 means probably true claim. Source and claim ratings stay decoupled—even an A-rated publisher can carry a 5 (improbable) or 6 (unjudgable) claim—so grade each claim separately.',
        hint: 'Letter is the source\'s track record; digit is this claim\'s corroboration.',
      },
      {
        q: 'Staging archive confirmed on the file server; every retained egress log is clean. How does the incident record treat exfiltration?',
        options: [
          'Excluded — clean retained egress logs close the exfiltration concern fully',
          'Confirmed — creating a staging archive sufficiently proves external theft',
          'Assessed/suspected — strong lead citing the named egress coverage gap',
          'Omitted — withhold exfiltration notes until direct packet proof appears',
        ],
        answer: 2,
        explain:
          'Staging proves collection rather than transfer, and absent logs describe telemetry coverage—not guaranteed safety. Record exfiltration as assessed/suspected with the egress gap stated explicitly to guide retention checks and monitoring.',
        hint: '"Not observed" is a finding about your telemetry, not about the attacker.',
      },
    ],
  },
]
