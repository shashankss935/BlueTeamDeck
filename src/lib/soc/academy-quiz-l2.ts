// ============================================================
// CyberRange SOC — Academy quiz bank: L2 (SOC-201 Investigation)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 2 questions per lesson, in lesson order. */
export const L2_LESSON_QUIZZES: QuizBankEntry[] = [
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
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
    ],
  },
]

/** Rewind quizzes — 3 questions per module. */
export const L2_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'l2-m1',
    questions: [
      {
        q: 'Sysmon Event 13 shows a new value written to HKCU\\...\\CurrentVersion\\Run by an unsigned process. What does this most indicate?',
        options: [
          'A DNS query resolving an unknown domain',
          'Code injection into a remote process',
          'Run-key persistence that re-executes at logon',
          'Process hollowing of a system binary',
        ],
        answer: 2,
        explain:
          'Event 13 (registry value set) on a Run key is classic persistence — the payload relaunches at every logon. DNS queries are event 22, injection is event 8, and hollowing shows under event 25, so the other options misread the event ID.',
        hint: 'The Sysmon table maps each event ID to the question it answers.',
      },
      {
        q: 'You need hashes of files a suspect host downloaded over HTTP, without touching the pcap again. Which Zeek log?',
        options: [
          'files.log — transfers carved from traffic, with hashes',
          'conn.log — connection bytes and duration only',
          'dns.log — query names and responses',
          'weird.log — protocol anomaly notices',
        ],
        answer: 0,
        explain:
          'files.log carves transferred files from traffic and records their hashes, enabling instant hash-based fleet sweeps. conn.log holds connection metadata, dns.log records queries, and weird.log flags protocol oddities — none carry file hashes.',
        hint: 'The Zeek section lists which log carves files straight from traffic.',
      },
      {
        q: 'A dropped binary\'s mtime predates the OS installation. Which check resolves the discrepancy?',
        options: [
          'Compare against antivirus quarantine timestamps',
          'Re-image the drive and re-read the metadata',
          'Trust the mtime — filesystems rarely lie',
          'Compare file mtime against journal and inode metadata',
        ],
        answer: 3,
        explain:
          'Journal and inode metadata expose touch -t timestamp forging — the anti-forensics tell. Quarantine times and re-imaging do not validate original timestamps, and trusting mtime ignores exactly this tampering technique.',
        hint: 'The anti-forensics section covers timestamp forging and its cross-check.',
      },
    ],
  },
  {
    id: 'l2-m2',
    questions: [
      {
        q: 'A vendor report attributes a campaign to "APT-41 or a proxy thereof". How should you operationalize it?',
        options: [
          'Block every IP ever linked to APT-41 in vendor history',
          'Copy the TTPs into detections, cite attribution loosely',
          'Ignore the report until attribution is legally confirmed',
          'Treat it as confirmed ransomware and pre-position payment',
        ],
        answer: 1,
        explain:
          'The operator\'s rule: copy the TTPs, cite the attribution — campaign context (espionage vs ransomware) changes containment posture, but names are probabilistic and political. Stale IP blocklists chase yesterday\'s infrastructure, and ignoring the report wastes posture-changing context.',
        hint: 'The attribution section gives a professional-skeptic rule for vendor claims.',
      },
      {
        q: 'You caught one stage of a malware delivery chain by hash. Why must you also hunt its "neighbors"?',
        options: [
          'Hashes mutate on every execution, invalidating the caught one',
          'Only the final payload ever touches disk or memory',
          'Neighbors are always clean copies kept for redundancy',
          'The caught hash is one stage — find what fetched it and what it dropped',
        ],
        answer: 3,
        explain:
          'Delivery chains stage dropper → loader → payload, each possibly on disk only briefly, so hunting what downloaded it and what it downloaded reveals the full chain. A single-stage hunt is how patient zero\'s peers stay compromised.',
        hint: 'The delivery-chain section explains staged and fileless infections.',
      },
      {
        q: 'Ransomware encryption has been contained. What must you assume about the intrusion timeline?',
        options: [
          'The actor was inside for weeks — hunt pre-encryption access, exfil, and credential theft',
          'The attack began when the first file encrypted',
          'Backups are safe by default once encryption stopped',
          'Technical scoping now belongs to legal and communications',
        ],
        answer: 0,
        explain:
          'Ransomware is the finale — exfiltration, credential theft, and initial-access brokering typically precede encryption by weeks. Backups must be verified offline or immutable, and legal owns payment decisions, not technical scoping.',
        hint: 'The ransomware playbook reminds you encryption is not the beginning.',
      },
    ],
  },
  {
    id: 'l2-m3',
    questions: [
      {
        q: 'Why must session/token revocation precede the password reset in an identity compromise?',
        options: [
          'Revocation forces MFA re-enrollment automatically',
          'Password resets invalidate all active sessions instantly',
          'Active sessions and tickets survive a reset — revocation kills current access',
          'The order is stylistic; both steps are equivalent',
        ],
        answer: 2,
        explain:
          'Resetting first leaves the attacker comfortably inside the existing authenticated session; revoking sessions and tokens first kills live access before credentials rotate. After revocation: reset, re-enroll MFA if token theft is suspected, then audit grants and rules.',
        hint: 'The identity-response section numbers the eviction sequence explicitly.',
      },
      {
        q: 'CloudTrail shows deploy-bot (never an admin) running CreateUser, CreateAccessKey, and AttachUserPolicy at 03:00 UTC. What does this pattern most indicate?',
        options: [
          'Persistence via newly minted credentials and privileges',
          'A cost-optimization job resizing instances',
          'Routine access-key rotation on schedule',
          'A misfired deployment pipeline retry',
        ],
        answer: 0,
        explain:
          'CreateUser/CreateAccessKey/AttachUserPolicy grouped together are the persistence-via-new-credentials signature — assume the new key is burned and trace its use. Rotation and deploy pipelines follow change windows, not first-time admin bursts at 03:00.',
        hint: 'The high-value cloud events list groups these API calls under one purpose.',
      },
      {
        q: 'A zero-day RCE in internet-facing software hits the news. What is the first task within hours?',
        options: [
          'Patch every asset in the estate blindly',
          'Inventory exposure — do we run the affected versions anywhere?',
          'Wait for the vendor\'s complete advisory before acting',
          'Hunt only forward from the disclosure timestamp',
        ],
        answer: 1,
        explain:
          'Emergency response starts with exposure inventory within hours, then mitigations (WAF rules, feature disables), then retrospective hunting — the zero-day may have been used before disclosure. Blind patching wastes the window and skips hunt-back for pre-disclosure use.',
        hint: 'The zero-day section sequences the emergency-response loop.',
      },
    ],
  },
  {
    id: 'l2-m4',
    questions: [
      {
        q: 'Ransomware is actively encrypting a file server. Which containment action is justified despite destroying memory evidence?',
        options: [
          'Network isolation via EDR containment',
          'Disabling the compromised user account',
          'Blocking the C2 domain at the firewall',
          'Powering off the host to stop encryption',
        ],
        answer: 3,
        explain:
          'Power-off destroys memory evidence (keys, injected code) but is reserved for ransomware actively encrypting or destructive attacks — halting destruction outweighs the forensic loss. Isolation, account disable, and IOC blocking preserve evidence yet do not stop local encryption.',
        hint: 'The containment-decisions section maps each action to its evidence cost.',
      },
      {
        q: 'Why do most IR teams default to reimaging compromised endpoints instead of cleaning them?',
        options: [
          'Reimaging is faster than running a full antivirus scan',
          'The cost of missing one implant exceeds the cost of an hour of reimaging',
          'Cleaning voids vendor support warranties',
          'Cleaned hosts cannot be monitored afterwards',
        ],
        answer: 1,
        explain:
          'Missing a single implant on a "cleaned" box costs far more than an hour of reimaging; cleaning is acceptable only for clearly-bounded commodity infections with clean corroborating telemetry. Warranty and monitoring are not the drivers, and server rebuilds are IR leadership decisions.',
        hint: 'The rebuild-vs-clean section compares the cost of a missed implant.',
      },
      {
        q: 'What component of a post-incident review actually changes future outcomes?',
        options: [
          'The blameless tone set by the facilitator',
          'Archiving the war-room chat transcript',
          'Action items with owners and dates, reviewed at 30/90 days',
          'Reading the full timeline aloud to attendees',
        ],
        answer: 2,
        explain:
          'Reviews change things through tracked action items — new detections, log-source fixes, process changes — verified at 30/90 days; without follow-through the review is theater. The blameless tone enables honesty, and the timeline walkthrough only informs the actions.',
        hint: 'The post-incident review section names the part that must be tracked.',
      },
    ],
  },
]
