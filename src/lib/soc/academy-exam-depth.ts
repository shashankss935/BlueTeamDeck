// ============================================================
// BlueTeamDeck SOC Academy — exam bank depth extension
// (server-side only — never imported by clients).
//
// +10 original scenario MCQs per certification bank (70 total),
// appended AFTER the SC-200 upgrade overlay so its index-based
// patches never shift. Purpose: deepen every practice/cert pool
// toward mode separation. Honest state after this wave: banks
// hold 120 (easy/wire/cloud/det/cti) or 125 (medium/hard) MCQs.
// A 60-question paper drawn from 120 could in principle be
// disjoint, but the serving contract also requires the C4
// no-repeat margin (half >= 110, see pbq/serve.ts), so practice
// and certification STILL share one pool and the UI copy says
// so. This wave cuts the minimum possible overlap and the
// repeat rate; it does not claim separate banks.
//
// Specialist depth is pitched at L3 topics: L2 variant papers
// already fill their above-pitch slice from existing stock, so
// only wire@L3 grows (79 -> 89 knowledge questions).
//
// Answer positions are authored spread across A-D (no shuffle
// pass: balanceExam is not idempotent on already-balanced
// banks), keeping every bank inside the 20-30% answer band.
// ============================================================
import type { ExamQuestion, SocExam } from './academy-types'

export const EXAM_DEPTH_QUESTIONS: Record<SocExam['id'], ExamQuestion[]> = {
  easy: [
    {
      topic: "SOC Operations",
      q: "A ticket shows an alert fired at 10:00, was picked up at 10:07, and contained at 10:40. Which pairing of metrics is correct?",
      options: [
        "MTTA is 7 minutes and time-to-contain is 40 minutes from firing",
        "MTTD is 7 minutes and MTTA is 40 minutes from firing time",
        "MTTR is 7 minutes and MTTD is 33 minutes from pickup time",
        "MTBF is 40 minutes and MTTA is 33 minutes from containment during the incident window",
      ],
      answer: 0,
      explain: "MTTA measures firing-to-pickup (7 minutes); containment elapsed from firing is 40 minutes. MTTD needs compromise time, which the ticket does not give.",
    },
    {
      topic: "Triage Workflow",
      q: "An EDR alert flags a signed updater spawning a shell once, on one host, during a patch window. What is the best first triage step?",
      options: [
        "Close it immediately because signed binaries can never be abused by attackers across the wider estate",
        "Check the process tree, signer, hash reputation and patch ticket before deciding",
        "Isolate the host at once without checking whether patching is in progress",
        "Escalate to L3 as a confirmed intrusion before gathering any host evidence",
      ],
      answer: 1,
      explain: "Signed updaters can be abused, but context decides: lineage, signer, hash and the change record separate a benign patch action from masquerading.",
    },
    {
      topic: "Logs & SIEM",
      q: "A SIEM rule fires on 5 failed logons in 10 minutes. One user mistypes a password 5 times, then succeeds with MFA. This is best classified as what?",
      options: [
        "A true positive: any rule match proves an attacker guessed the password",
        "A false negative: the rule fired, so the detection clearly missed the event before the next shift handover",
        "A false positive: the rule matched, but the activity was the legitimate user",
        "A benign true positive: an attacker was present but caused no real harm",
      ],
      answer: 2,
      explain: "The detection logic matched real failed logons, yet investigation shows the legitimate user plus MFA success, so the alert is a false positive.",
    },
    {
      topic: "Networking",
      q: "A workstation resolves a new domain, then opens many small HTTPS sessions to one IP every 60 seconds overnight. What pattern should an L1 suspect first?",
      options: [
        "Normal DNS caching, because browsers always beacon every 60 seconds nightly under the current operating model",
        "A DHCP renewal cycle, because leases refresh over HTTPS to external servers",
        "Inbound port scanning, because the workstation is receiving the connections",
        "Periodic beaconing consistent with command-and-control check-ins from the host",
      ],
      answer: 3,
      explain: "Fixed-interval, small, outbound sessions to a rare destination are classic beaconing; DHCP and DNS caching do not produce that HTTPS pattern.",
    },
    {
      topic: "Email Security",
      q: "A message passes SPF but fails DKIM and DMARC alignment, and asks finance to change bank details urgently. What is the safest L1 conclusion?",
      options: [
        "Trust it, because passing SPF alone proves the sender is fully legitimate",
        "Treat it as suspicious BEC: verify out-of-band and search for other recipients",
        "Reply asking the sender to confirm, using the address in the message itself for the affected business unit",
        "Forward it to finance so they can decide whether the request looks genuine",
      ],
      answer: 1,
      explain: "SPF alone does not authenticate the visible From domain. Failed alignment plus a payment-change request demands out-of-band verification and a mailbox search.",
    },
    {
      topic: "Windows",
      q: "Which Windows event best proves a new local account was created on a workstation during an investigation timeline?",
      options: [
        "Security Event ID 4624, recorded for every successful account logon",
        "System Event ID 6005, recorded when the event log service starts",
        "Security Event ID 4634, recorded when an account session is logged off",
        "Security Event ID 4720, recorded when a user account is created",
      ],
      answer: 3,
      explain: "4720 is the account-created event. 4624/4634 are logon/logoff and 6005 is event-log service start, none of which prove account creation.",
    },
    {
      topic: "Linux",
      q: "On a Linux server, which file would you check first for successful SSH password logins and sudo use?",
      options: [
        "The authentication log, such as /var/log/auth.log or the systemd journal",
        "The /etc/hosts file, which records every login name and sudo command run",
        "The /var/log/dmesg buffer, which stores user shell history for auditing",
        "The ~/.bashrc file of root, which logs all SSH sessions for the server",
      ],
      answer: 0,
      explain: "SSH and sudo write to the auth log/journal. /etc/hosts is name resolution, dmesg is kernel messages, and .bashrc is shell startup config.",
    },
    {
      topic: "Common Attacks",
      q: "An attacker floods a login page with passwords leaked from an unrelated breach, trying each once per account. What is this technique called?",
      options: [
        "Password spraying: trying one common password across many accounts slowly",
        "Brute force: exhaustively guessing every password for a single account",
        "Credential stuffing: replaying breached username-password pairs at scale",
        "Kerberoasting: requesting service tickets to crack them offline later on",
      ],
      answer: 2,
      explain: "Credential stuffing replays known breached pairs. Spraying uses few passwords across many accounts; brute force exhausts one account.",
    },
    {
      topic: "Incident Response",
      q: "You confirm malware is actively encrypting files on a workstation. Which action best balances containment and evidence?",
      options: [
        "Shut the host down immediately and reimage it before anyone can examine it during the incident window",
        "Leave it connected so the malware finishes and reveals its full behaviour",
        "Delete the encrypted files and the malware, then close the ticket quietly",
        "Isolate the host from the network, keep it powered on, and escalate with details",
      ],
      answer: 3,
      explain: "Network isolation stops spread and C2 while preserving volatile evidence in memory; powering off or deleting destroys forensic material.",
    },
    {
      topic: "Tools & Enrichment",
      q: "An alert contains a file hash seen nowhere in your environment before. Which enrichment most helps decide if it is malicious?",
      options: [
        "The file extension alone, because executables are always safe if renamed",
        "Reputation and sandbox verdicts for the hash, plus where else it executed",
        "The workstation wallpaper and installed fonts of the affected user profile",
        "The number of printers mapped to the host during the last user session",
      ],
      answer: 1,
      explain: "Hash reputation, detonation results and prevalence across hosts are decision-grade enrichment; cosmetic host details are not.",
    },
  ],
  medium: [
    {
      topic: "Identity Attacks",
      q: "Logs show a user requesting many Kerberos service tickets for SPNs, then one account's password is cracked offline. Which attack and defence pairing fits?",
      options: [
        "Kerberoasting; use long random gMSA passwords and monitor ticket requests",
        "Pass-the-hash; disable NTLM relay protections on every domain controller during the incident window",
        "Golden ticket; rotate the krbtgt account twice and hunt for forged TGTs",
        "Password spraying; enforce MFA on VPN gateways and lock out accounts",
      ],
      answer: 0,
      explain: "Requesting TGS tickets to crack service-account passwords offline is Kerberoasting; gMSA long random passwords and RC4 ticket monitoring counter it.",
    },
    {
      topic: "Windows Deep-Dive",
      q: "A process tree shows services.exe spawning cmd.exe that runs whoami, outside any change window. What is the strongest interpretation?",
      options: [
        "Normal Windows behaviour, because services.exe routinely launches shells daily across the wider estate",
        "Possible service-based execution or PsExec-style lateral movement to investigate",
        "A driver update, because cmd.exe is the standard kernel patching mechanism",
        "User error, because employees normally start shells from the services process",
      ],
      answer: 1,
      explain: "services.exe does not normally spawn interactive shells; that lineage suggests service creation abuse or remote execution tooling.",
    },
    {
      topic: "Network Analysis",
      q: "NetFlow shows one internal host contacting 400 hosts on TCP/445 within two minutes, mostly failing. What is the most likely activity?",
      options: [
        "A backup job, because backups contact every host on SMB in two minutes",
        "DNS exfiltration, because SMB is the standard protocol for tunnelling DNS",
        "SMB scanning or worm-like propagation attempts across the internal subnet",
        "Load balancing, because the host is distributing requests across servers",
      ],
      answer: 2,
      explain: "Fan-out to many hosts on one admin port with failures is scanning/propagation behaviour, not backup, DNS tunnelling or load balancing.",
    },
    {
      topic: "Malware Triage",
      q: "A sample creates a Run key, injects into explorer.exe, and beacons over HTTPS with a rare user-agent. Which triage output matters most for the SOC?",
      options: [
        "The sample's icon and file size, so analysts can recognise it visually under the current operating model",
        "A guess at the author's nationality based on compile timestamps alone",
        "The exact programming language, with no indicators shared to detection",
        "Extracted IOCs and behaviours mapped to detections for hunting fleet-wide",
      ],
      answer: 3,
      explain: "Triage value is actionable IOCs, behaviours and hunt queries; cosmetic attributes and attribution guesses do not protect the fleet.",
    },
    {
      topic: "Cloud Security",
      q: "CloudTrail shows a new IAM user created, an access key issued, and AdministratorAccess attached within five minutes. What should happen first?",
      options: [
        "Wait a week to see whether the new administrator behaves suspiciously",
        "Disable the new key, preserve CloudTrail evidence, and scope the actor session",
        "Delete CloudTrail logs so the attacker cannot see what was recorded",
        "Email the new IAM user asking whether the account creation was intended for the affected business unit",
      ],
      answer: 1,
      explain: "Rapid privilege creation is a high-confidence compromise pattern: revoke the credential path first, preserve logs, then scope the actor.",
    },
    {
      topic: "Linux Investigation",
      q: "A Linux host has an unknown cron entry running curl to an external IP every hour as root. What is the best next step?",
      options: [
        "Delete the cron entry immediately with no record of what it contained",
        "Reboot the server repeatedly until the cron job stops appearing in logs until the next review cycle",
        "Ignore it, because root cron jobs are always created by administrators",
        "Preserve the crontab and binary, hunt for the same entry fleet-wide, then remove",
      ],
      answer: 3,
      explain: "Persistence artefacts must be preserved and hunted across the fleet before removal, or the same foothold survives elsewhere.",
    },
    {
      topic: "Containment & IR",
      q: "During ransomware containment, backups are found reachable from the compromised domain with domain-admin rights. What is the priority?",
      options: [
        "Protect backups first: isolate backup infrastructure and verify offline copies",
        "Restore everything immediately from the reachable backups without checking in the production environment",
        "Announce recovery times publicly before verifying any backup integrity",
        "Pay quickly so backups are no longer needed for the recovery process",
      ],
      answer: 0,
      explain: "If backups are encrypted or deleted, recovery collapses; isolating and verifying immutable/offline copies precedes any restore.",
    },
    {
      topic: "Threat Intel",
      q: "A feed lists an IP as malicious, but it is a major cloud provider address also used by your SaaS app. How should an L2 use this indicator?",
      options: [
        "Block the address immediately, because feeds are never wrong about cloud IPs without further analyst review",
        "Ignore all threat feeds forever, because one shared IP proves feeds useless",
        "Treat it as low-confidence context; require corroborating behaviour before blocking",
        "Add the whole cloud provider range to the deny list to be extra safe",
      ],
      answer: 2,
      explain: "Shared infrastructure indicators need confidence scoring and corroboration; blind blocking causes outages, blind ignoring wastes intel.",
    },
    {
      topic: "Vulnerability Mgmt",
      q: "A critical internet-facing VPN flaw is being exploited in the wild and patching needs downtime. What is the best risk-based call?",
      options: [
        "Wait for the quarterly patch cycle because downtime is always the top risk during the incident window",
        "Hide the VPN from asset inventory so scanners stop reporting the flaw",
        "Only patch internal systems, since internet-facing flaws are less exposed",
        "Patch or mitigate urgently, hunt for exploitation, and accept planned downtime",
      ],
      answer: 3,
      explain: "Actively exploited edge flaws are initial-access gold; emergency patching plus compromise hunting outweighs short planned downtime.",
    },
    {
      topic: "MITRE ATT&CK",
      q: "An intruder uses valid VPN credentials, then RDP to a file server, then stages archives for exfiltration. Which tactic sequence is shown?",
      options: [
        "Reconnaissance, Resource Development, then Impact on the file server",
        "Initial Access, Lateral Movement, then Collection before Exfiltration",
        "Defense Evasion only, because valid credentials hide every later action",
        "Persistence, Privilege Escalation, then Discovery of the archive tool",
      ],
      answer: 1,
      explain: "Valid accounts give Initial Access, RDP is Lateral Movement, and staging archives is Collection ahead of Exfiltration.",
    },
  ],
  hard: [
    {
      topic: "Threat Hunting",
      q: "A hunt hypothesis says attackers use living-off-the-land binaries for download. Which approach makes the hunt measurable?",
      options: [
        "Define the behaviour, data source, expected benign rate and success criteria first",
        "Search randomly through logs until something looks unusual, then declare victory during the incident window",
        "Only hunt after an alert fires, because hypotheses are unnecessary overhead",
        "Measure success by number of queries run, regardless of findings produced",
      ],
      answer: 0,
      explain: "A measurable hunt states behaviour, telemetry, baseline and what counts as found/not-found before querying.",
    },
    {
      topic: "Detection Engineering",
      q: "A rule detects mimikatz.exe by filename only and attackers rename it. What is the strongest detection upgrade?",
      options: [
        "Add more filenames to the list, including every possible spelling variant across the wider estate",
        "Detect credential-access behaviour: LSASS access patterns and suspicious callers",
        "Alert on any executable whose name contains the letter m anywhere inside",
        "Lower the severity so renamed copies at least create low-priority tickets",
      ],
      answer: 1,
      explain: "Behavioural detection on LSASS access survives renaming; filename lists are brittle and easily evaded.",
    },
    {
      topic: "Forensics",
      q: "You must acquire memory from a live compromised server before reboot. Why does order of volatility matter here?",
      options: [
        "Disk data is more volatile than RAM and must always be imaged first",
        "Network logs are stored only in RAM and disappear within seconds always",
        "RAM contents vanish on power loss, so capture memory before disk imaging",
        "Order does not matter if the final report lists every artefact collected",
      ],
      answer: 2,
      explain: "Volatile evidence is collected first: registers/cache, RAM, network state, then disk, because each step can destroy earlier layers.",
    },
    {
      topic: "Behavioral Analytics",
      q: "A UEBA model flags a finance user downloading 2 GB at 03:00 before resignation. What must an analyst do before calling it insider theft?",
      options: [
        "Accuse the user immediately, because the model score proves intent clearly under the current operating model",
        "Delete the alert, because finance users legitimately download data nightly",
        "Block all finance downloads permanently to prevent any future data loss",
        "Corroborate with HR context, data sensitivity, destination and peer baseline",
      ],
      answer: 3,
      explain: "Anomaly scores are leads, not proof; context on role, data, destination and peers separates theft from legitimate work.",
    },
    {
      topic: "Advanced Malware",
      q: "Malware sleeps for 10 minutes and checks for mouse movement before decrypting its payload. What is this designed to defeat?",
      options: [
        "Antivirus signature updates delivered through the vendor cloud console",
        "Sandbox detonation with short analysis windows and no user interaction",
        "Network segmentation between user workstations and production servers",
        "Password policies requiring long passphrases for administrator accounts",
      ],
      answer: 1,
      explain: "Sleep and interaction checks evade automated sandboxes that run briefly without realistic user behaviour.",
    },
    {
      topic: "Incident Command",
      q: "A breach spans identity, endpoints and cloud, with legal and communications involved. What does the incident commander primarily own?",
      options: [
        "Writing every detection rule personally during the active response phase until the next review cycle",
        "Approving each analyst's individual log query before it can be executed",
        "Drafting press statements alone without legal or executive review input",
        "Priorities, decisions, cadence and stakeholder coordination across workstreams",
      ],
      answer: 3,
      explain: "Command owns decision-making and coordination; technical workstreams execute within those priorities.",
    },
    {
      topic: "Purple Team",
      q: "A purple-team exercise finds a detection fires but nobody triages it for 9 hours. What is the correct finding?",
      options: [
        "A response-process gap: detection worked, operational handling failed",
        "A detection gap: the rule must be rewritten because triage was slow in the production environment",
        "No finding: firing the alert is the only thing that ever matters",
        "A tooling success: slow triage proves the alert was low priority",
      ],
      answer: 0,
      explain: "Purple teaming tests detect-and-respond end to end; an untriaged alert is an operational failure, not a rule failure.",
    },
    {
      topic: "SOC Architecture",
      q: "Telemetry from a critical SaaS app arrives with 6-hour delay. What is the main detection consequence?",
      options: [
        "The data becomes more accurate because delay allows the vendor to clean it",
        "Analysts should treat the delayed feed as live for SLA calculations",
        "Detections on that source cannot support real-time containment decisions",
        "All other telemetry sources automatically inherit the same six-hour delay",
      ],
      answer: 2,
      explain: "Ingestion latency directly limits MTTD and response options for that source; it must be engineered or explicitly risk-accepted.",
    },
    {
      topic: "Insider Threat",
      q: "Which control most reduces damage from a malicious administrator with legitimate access?",
      options: [
        "Longer passwords for administrators, with permanent domain-admin membership during the incident window",
        "Trusting senior staff completely because vetting at hiring removes all risk",
        "Removing all logging of admin actions to respect administrator privacy",
        "Least privilege with just-in-time elevation, session recording and peer review",
      ],
      answer: 3,
      explain: "Standing privilege is the risk; JIT elevation, recording and review constrain and expose misuse.",
    },
    {
      topic: "APT & Campaigns",
      q: "Two intrusions share tooling but target different sectors with different infrastructure. What is the safest analytic statement?",
      options: [
        "Same tooling proves the same actor beyond any reasonable analytic doubt",
        "Shared tooling alone is weak attribution; assess TTPs, infrastructure and targeting together",
        "Different sectors prove unrelated actors, so no comparison is worthwhile across the wider estate",
        "Attribution should follow whichever vendor published the first blog post",
      ],
      answer: 1,
      explain: "Tooling is shared, sold and mimicked; sound attribution weighs multiple independent strands with confidence levels.",
    },
  ],
  wire: [
    {
      topic: "IDS/IPS Rule Craft",
      q: "A Snort rule alerts on every HTTP GET containing the string 'login'. Why is it operationally useless?",
      options: [
        "It matches ubiquitous benign traffic; rules need specific malicious patterns and context",
        "It is too specific, because attackers never request login pages over HTTP during the incident window",
        "HTTP rules cannot inspect payloads, so the rule will never fire at all",
        "The string is too long for the detection engine to match in packets",
      ],
      answer: 0,
      explain: "Over-broad content matches drown analysts in false positives; effective rules combine specific artefacts, direction and thresholds.",
    },
    {
      topic: "Encrypted Traffic Analysis",
      q: "TLS traffic to a rare domain shows regular 200-byte uploads and 2 KB downloads every minute. Without decryption, what can you still conclude?",
      options: [
        "Nothing at all, because encryption hides metadata as well as payload data",
        "Timing and size regularity suggest beaconing despite encrypted payload content",
        "The exact commands sent, because packet sizes encode the plaintext directly across the wider estate",
        "The user is streaming video, because small regular packets prove media flow",
      ],
      answer: 1,
      explain: "Metadata — timing, sizes, SNI, certificate and destination rarity — supports beaconing analysis without payload decryption.",
    },
    {
      topic: "Flow Analytics & NDR",
      q: "NetFlow shows a server sending 40 GB to an external IP at 02:00, far above its baseline. What is the first analytic step?",
      options: [
        "Assume exfiltration is proven and wipe the server before checking anything",
        "Ignore it, because flow records never indicate data theft in practice today before the next shift handover",
        "Identify the process, destination owner and business justification for the transfer",
        "Block all outbound traffic from every server to prevent future transfers",
      ],
      answer: 2,
      explain: "Volume anomalies are leads: process, destination reputation and business context separate backup/replication from exfiltration.",
    },
    {
      topic: "Incident Reconstruction",
      q: "PCAP, NetFlow and proxy logs disagree on when a download started by 4 minutes. What should reconstruction do first?",
      options: [
        "Trust whichever log was opened first and discard the other two sources",
        "Average the three times and present the result as exact ground truth",
        "Delete the PCAP, because packet captures are the least reliable source",
        "Normalise all timestamps to UTC and check each source's clock skew",
      ],
      answer: 3,
      explain: "Timeline reconstruction starts with time-base normalisation and skew assessment before sequencing events.",
    },
    {
      topic: "Cloud & Container Networking",
      q: "A compromised pod can reach the cloud metadata endpoint and other namespaces freely. Which control most limits blast radius?",
      options: [
        "Longer pod names, so attackers cannot guess service addresses easily",
        "Network policies denying metadata access and segmenting namespaces by default",
        "Disabling all container logging to hide internal addresses from attackers for the affected business unit",
        "Running every workload as root so policies apply uniformly everywhere",
      ],
      answer: 1,
      explain: "Default-deny network policies plus metadata-endpoint blocking are core container network containment controls.",
    },
    {
      topic: "HTTP/3 & QUIC",
      q: "Why can QUIC traffic reduce visibility for traditional TLS-inspection proxies?",
      options: [
        "QUIC sends all payloads in plaintext, so proxies ignore it completely",
        "QUIC only works inside a LAN and never crosses inspection points at all until the next review cycle",
        "Proxies cannot process UDP packets under any configuration whatsoever",
        "QUIC encrypts more transport metadata and runs over UDP, bypassing TCP proxies",
      ],
      answer: 3,
      explain: "QUIC's UDP transport and encrypted headers limit middlebox inspection designed for TCP/TLS.",
    },
    {
      topic: "IDS/IPS Rule Craft",
      q: "An IPS in blocking mode drops a business-critical update because a rule false-positived. What is the mature response?",
      options: [
        "Tune the rule with a scoped exception, test in alert mode, and review change control",
        "Disable the IPS permanently so business traffic is never blocked again in the production environment",
        "Block the update vendor's entire range to avoid future false positives",
        "Keep blocking and tell the business updates are a security risk anyway",
      ],
      answer: 0,
      explain: "Scoped tuning, staged enforcement and change review balance protection with availability.",
    },
    {
      topic: "Encrypted Traffic Analysis",
      q: "A certificate for a lookalike banking domain was issued yesterday by a free CA and the site copies the real login page. What does the valid TLS padlock prove?",
      options: [
        "The site is the real bank, because certificates are only issued to owners",
        "The page content is safe, because CAs scan sites for phishing before issuing without further analyst review",
        "Only that traffic is encrypted to whoever controls that domain, not legitimacy",
        "Users can enter credentials safely whenever a padlock icon is displayed",
      ],
      answer: 2,
      explain: "Domain-validated certificates prove control of a domain, not identity or honesty of the site.",
    },
    {
      topic: "Flow Analytics & NDR",
      q: "Which flow feature best distinguishes DNS tunnelling from normal resolution traffic?",
      options: [
        "Queries occurring during business hours from ordinary user workstations during the incident window",
        "Use of UDP port 53, which normal DNS resolvers also use every day",
        "Occasional NXDOMAIN responses when users mistype website addresses",
        "High query volume with long, high-entropy subdomains and large TXT responses",
      ],
      answer: 3,
      explain: "Tunnelling encodes data in subdomains: length, entropy, volume and record types separate it from normal DNS.",
    },
    {
      topic: "Incident Reconstruction",
      q: "You have full PCAP for one hour but the intrusion lasted a week. How should you scope the rest?",
      options: [
        "Declare the incident contained within the captured hour without checking",
        "Pivot from PCAP indicators into NetFlow, proxy and endpoint logs for the full period",
        "Discard the PCAP because partial evidence has no investigative value at all across the wider estate",
        "Assume every host contacted in that hour is compromised and reimage all",
      ],
      answer: 1,
      explain: "Partial captures seed indicators; broader telemetry scopes duration and affected assets.",
    },
  ],
  cloud: [
    {
      topic: "Azure Control Plane",
      q: "Azure Activity Log shows a role assignment granting Owner at subscription scope by a rarely used account. What is the priority action?",
      options: [
        "Remove or freeze the assignment, preserve logs, and scope the actor's session",
        "Wait for the next quarterly access review to discuss the assignment calmly during the incident window",
        "Grant Owner to more staff so the change looks less unusual in reports",
        "Delete the Activity Log entries to prevent attacker reconnaissance later",
      ],
      answer: 0,
      explain: "Subscription Owner grants are critical privilege changes requiring immediate containment and actor scoping.",
    },
    {
      topic: "AWS Depth",
      q: "An attacker uses stolen keys to call sts:GetSessionToken, then enumerates S3 buckets from a new country. Which evidence best scopes impact?",
      options: [
        "The billing invoice alone, which lists every object the attacker read",
        "CloudTrail management and data events tied to the key and session identifiers",
        "GuardDuty findings only, with no need to review the underlying API logs across the wider estate",
        "The IAM console home page, which summarises all historical API activity",
      ],
      answer: 1,
      explain: "CloudTrail event history by principal/session is the scoping record; findings and billing are supporting signals.",
    },
    {
      topic: "Kubernetes & Containers",
      q: "A pod runs privileged with hostPath mounted to the node root filesystem. What is the core risk?",
      options: [
        "The pod will use slightly more CPU than an unprivileged container would",
        "Image pull secrets become visible in the container's environment variables",
        "Container escape to full node compromise through the host filesystem access",
        "Network policies stop applying because privileged pods bypass the CNI always",
      ],
      answer: 2,
      explain: "Privileged plus hostPath effectively removes container isolation from the node.",
    },
    {
      topic: "CI/CD & Supply Chain",
      q: "A build pipeline pulls a dependency by floating 'latest' tag with no lockfile or signature check. What attack does this invite?",
      options: [
        "Attackers guessing developer passwords through the build agent console",
        "Excessive build times caused by downloading the same package repeatedly under the current operating model",
        "Developers committing code too frequently for reviewers to keep up with",
        "A compromised or typosquatted release silently entering production builds",
      ],
      answer: 3,
      explain: "Unpinned, unverified dependencies are a classic supply-chain entry point; lockfiles and provenance checks counter it.",
    },
    {
      topic: "Secrets & Keys",
      q: "A long-lived cloud access key is found committed in a public repository. What must happen first?",
      options: [
        "Delete the commit and assume the key was never copied by scanners",
        "Revoke or rotate the key immediately, then hunt for its use in audit logs",
        "Rename the repository to private and keep using the same key safely",
        "Wait to see whether any unauthorised charges appear on the bill first for the affected business unit",
      ],
      answer: 1,
      explain: "Publicly exposed keys are harvested within minutes; revocation precedes cleanup and usage hunting.",
    },
    {
      topic: "AI & SaaS Supply Chain",
      q: "A SaaS AI assistant requests broad mailbox and drive OAuth scopes for all users. What is the main governance concern?",
      options: [
        "AI assistants always leak data, so no SaaS tool can ever be approved",
        "OAuth scopes are purely cosmetic and grant no real data access at all",
        "Users will be confused by the consent screen wording and wording alone until the next review cycle",
        "Over-privileged third-party access creates a large, opaque data-exposure path",
      ],
      answer: 3,
      explain: "Broad delegated scopes concentrate risk in a vendor; least-privilege scopes, admin consent review and monitoring are required.",
    },
    {
      topic: "Data Exposure",
      q: "A storage bucket containing customer exports is readable by anyone with the link. Which response is most complete?",
      options: [
        "Make it private, review access logs for downloads, and assess notification duties",
        "Rename the bucket so the link stops working, with no log review needed",
        "Leave it public because link secrecy is an accepted access control method in the production environment",
        "Delete the exports immediately so nobody can determine what was exposed",
      ],
      answer: 0,
      explain: "Exposure response needs containment, access-log scoping and breach-notification assessment, not just obscurity.",
    },
    {
      topic: "Hybrid Identity",
      q: "On-prem AD is compromised and synced identities reach cloud apps with federation. Why does cloud-only password reset fail to contain?",
      options: [
        "Cloud passwords are stored on-prem, so resets never reach the cloud tenant",
        "Federation disables all cloud logging, making containment impossible to verify without further analyst review",
        "The attacker controls the source of authority and can re-sync or forge assertions",
        "Synced users cannot be disabled in the cloud under any circumstances ever",
      ],
      answer: 2,
      explain: "Hybrid compromise must be contained at the identity source and federation trust, not just cloud credentials.",
    },
    {
      topic: "Azure Control Plane",
      q: "A diagnostic setting exporting sign-in logs is deleted minutes before password-spray activity. How should this be interpreted?",
      options: [
        "Routine housekeeping, because log settings are deleted during attacks often during the incident window",
        "Proof the spray failed, because attackers only delete logs after succeeding",
        "A billing optimisation with no security significance for the investigation",
        "Possible defence impairment: restore logging and hunt the gap period explicitly",
      ],
      answer: 3,
      explain: "Deleting telemetry before an attack is impairment behaviour; the blind window itself must be investigated.",
    },
    {
      topic: "Kubernetes & Containers",
      q: "Which admission control best prevents known-vulnerable images reaching production clusters?",
      options: [
        "Manual approval by email for every image, with no automated checking across the wider estate",
        "Policy requiring signed images and vulnerability scan gates before deployment",
        "Allowing any image from public registries if its name looks familiar",
        "Scanning images only after they have run in production for a month",
      ],
      answer: 1,
      explain: "Signed-image admission plus scan gates enforce supply-chain policy at deploy time.",
    },
  ],
  det: [
    {
      topic: "YARA",
      q: "A YARA rule matches a single common string found in many legitimate installers. What is the fix?",
      options: [
        "Require multiple specific strings or structural conditions with a filesize bound",
        "Add the string to an allowlist of malware indicators for future hunts",
        "Lower the rule severity and keep matching every installer in the fleet during the incident window",
        "Convert the rule to a filename match so it fires less often overall",
      ],
      answer: 0,
      explain: "Specificity comes from string combinations, offsets and size constraints, not single ubiquitous strings.",
    },
    {
      topic: "Testing & Metrics",
      q: "A detection has 95% true positives but fires twice a year, while a noisy rule catches weekly intrusions. How should efficacy be judged?",
      options: [
        "Precision alone: the quiet rule is automatically the better detection",
        "By coverage of real techniques, time-to-detect and analyst cost together",
        "Volume alone: the noisy rule wins because it fires most often overall",
        "Whichever rule was written most recently by the detection engineering team",
      ],
      answer: 1,
      explain: "Efficacy balances coverage, fidelity, latency and operational cost; single metrics mislead.",
    },
    {
      topic: "Tuning & Exclusions",
      q: "A scanner triggers an exploit-attempt rule daily from a known IP. What exclusion is safest?",
      options: [
        "Exclude the rule entirely for all sources so the queue stays quiet",
        "Exclude the destination subnet from every detection permanently instead before the next shift handover",
        "Scope the exclusion to scanner IP, rule and maintenance window with expiry",
        "Raise the threshold so real attacks below it are also silently missed",
      ],
      answer: 2,
      explain: "Narrow, expiring exclusions preserve detection elsewhere; broad exclusions create blind spots.",
    },
    {
      topic: "Intel-Driven Detection",
      q: "Intel reports a group using a new loader hash. What detection survives hash rotation best?",
      options: [
        "A hash blocklist entry that must be updated for every new sample",
        "Alerting on the report's publication date across all endpoint telemetry under the current operating model",
        "Blocking the intel vendor's domain so analysts stop seeing the report",
        "Behavioural rules for the loader's execution chain and persistence method",
      ],
      answer: 3,
      explain: "Hashes rotate quickly; behaviours and TTPs endure across samples.",
    },
    {
      topic: "Detection Design Patterns",
      q: "Why split a complex detection into a base event filter plus a correlation stage?",
      options: [
        "It guarantees zero false positives regardless of the underlying telemetry for the affected business unit",
        "It improves performance, testability and reuse across multiple analytic rules",
        "Correlation stages remove the need for any raw log collection at all",
        "Analysts prefer longer queries even when results become less reliable",
      ],
      answer: 1,
      explain: "Layered design keeps expensive correlation on pre-filtered, normalised events and eases testing.",
    },
    {
      topic: "Normalization & Schemas",
      q: "Two log sources name the same field differently, breaking a cross-source rule. What is the durable fix?",
      options: [
        "Write a separate rule copy for every source and maintain them manually until the next review cycle",
        "Rename fields in the SIEM UI only, leaving raw events unchanged below",
        "Drop the noisier source so the rule only runs on one log format",
        "Map both sources to a common schema at ingestion with tested field extraction",
      ],
      answer: 3,
      explain: "Schema normalisation at ingestion makes detections portable and maintainable across sources.",
    },
    {
      topic: "Rule Performance & Cost",
      q: "A hunt query scans a year of raw logs and times out during an incident. What should have been prepared?",
      options: [
        "Summarised/indexed data models and precomputed risk notables for fast pivots",
        "A bigger timeout, so analysts can wait longer during active incidents",
        "Fewer logs collected, so queries finish quickly with less evidence kept in the production environment",
        "Manual spreadsheet exports of raw logs for offline searching later on",
      ],
      answer: 0,
      explain: "Data modelling and summarisation make incident-time queries feasible; raw scans do not scale.",
    },
    {
      topic: "Lifecycle Governance",
      q: "A detection has not fired in 18 months and its telemetry source was retired. What is the right lifecycle action?",
      options: [
        "Keep it forever because deleting detections always reduces security posture without further analyst review",
        "Increase its severity so it appears more important in coverage reports",
        "Review, test against current telemetry, then retire or rebuild with documentation",
        "Copy it to every other SIEM so at least one platform might fire it",
      ],
      answer: 2,
      explain: "Detections need ownership, testing and retirement when telemetry or threat relevance ends.",
    },
    {
      topic: "ATT&CK & Content Standards",
      q: "A rule claims coverage of a technique but only detects one tool's default filename. How should coverage be recorded?",
      options: [
        "As full coverage, because any detection of a technique counts completely during the incident window",
        "As no coverage, because partial detections have zero operational value",
        "Coverage mapping is marketing and needs no technical accuracy at all",
        "As partial coverage with the limitation documented, not full technique coverage",
      ],
      answer: 3,
      explain: "Honest coverage mapping distinguishes partial, tool-specific detection from robust technique coverage.",
    },
    {
      topic: "AI-Era Detections",
      q: "Attackers use AI to generate convincing phishing at scale. Which detection shift helps most?",
      options: [
        "Keyword lists for AI-generated phrases, updated after every campaign ends across the wider estate",
        "Behavioural and identity signals: sender infrastructure, consent and session anomalies",
        "Trusting messages with perfect grammar, since humans make typos often",
        "Blocking all external email containing links, regardless of business need",
      ],
      answer: 1,
      explain: "Content cues degrade; infrastructure, identity and behaviour signals remain discriminative.",
    },
  ],
  cti: [
    {
      topic: "Operationalization",
      q: "Intel identifies a campaign targeting your sector next month. What makes it operational rather than a report on a shelf?",
      options: [
        "Hunt queries, detection updates and asset-owner actions with feedback to intel",
        "A longer PDF with more actor history and no assigned defensive actions",
        "Forwarding the report to all staff so everyone is generally aware of it",
        "Waiting until the campaign hits, then writing the lessons-learned report during the incident window",
      ],
      answer: 0,
      explain: "Operational intel changes detections, hunts and priorities, with feedback loops measuring effect.",
    },
    {
      topic: "Reporting",
      q: "An executive brief must convey an uncertain attribution. Which wording is most professional?",
      options: [
        "Name the actor with certainty to sound decisive in front of executives",
        "State the assessment, confidence level, key evidence and what would change it",
        "Hide uncertainty entirely because executives dislike probabilistic language across the wider estate",
        "Present raw indicators with no assessment, leaving executives to infer risk",
      ],
      answer: 1,
      explain: "Estimative language with confidence and evidence gaps is the professional standard.",
    },
    {
      topic: "Statecraft & Geopolitics",
      q: "A state actor pre-positions in critical infrastructure without disruptive action. What is the likely strategic purpose?",
      options: [
        "Immediate financial theft, because state actors only ever steal money online",
        "Testing whether defenders read vendor blogs about their activity promptly",
        "Creating latent leverage and options for crisis-time disruption or coercion",
        "Accidental access with no strategic intent behind the persistence found",
      ],
      answer: 2,
      explain: "Pre-positioning builds future options; absence of disruption does not mean absence of intent.",
    },
    {
      topic: "OSINT Tradecraft",
      q: "Analysts research a threat actor forum from corporate laptops with real identities. What is the main risk?",
      options: [
        "Forums are public, so research method and identity never matter at all under the current operating model",
        "Corporate laptops make forum content more accurate than other devices",
        "Using real names builds trust and improves collection quality greatly",
        "Attribution of the research to the organisation and tipping off the actor",
      ],
      answer: 3,
      explain: "Collection tradecraft protects the organisation through managed identities and infrastructure.",
    },
    {
      topic: "Disruption & Takedowns",
      q: "A phishing domain is taken down but the kit and registrar account remain active. What usually happens next?",
      options: [
        "The campaign ends permanently because one domain was the whole operation for the affected business unit",
        "The actor re-registers lookalike domains quickly; disruption must target infrastructure",
        "Victims automatically recover stolen credentials once the domain is down",
        "Registrars ban the actor globally after a single takedown request filed",
      ],
      answer: 1,
      explain: "Domain takedowns are whack-a-mole unless kit hosting, accounts and infrastructure are disrupted together.",
    },
    {
      topic: "AI in the Cycle",
      q: "An AI summarises 200 intel reports for analysts. What control keeps this safe and useful?",
      options: [
        "Trusting summaries fully because AI models rarely invent details anymore",
        "Feeding classified sources into public models to improve summary quality",
        "Removing analyst review so intelligence reaches executives faster overall until the next review cycle",
        "Source-grounded summaries with citations and analyst verification of key claims",
      ],
      answer: 3,
      explain: "AI assistance needs grounding, citations and human verification; sensitive sources need approved handling.",
    },
    {
      topic: "Sharing Communities",
      q: "Why do information sharing communities use TLP markings on shared intelligence reports?",
      options: [
        "To control onward sharing so members can share sensitive material safely",
        "To rank which member organisation is most important in the community",
        "TLP labels encrypt the intelligence so only recipients can read it at all",
        "Markings are decorative and recipients may redistribute freely anyway",
      ],
      answer: 0,
      explain: "Traffic Light Protocol governs redistribution, enabling trust-based sharing.",
    },
    {
      topic: "Estimative Language",
      q: "'We assess with moderate confidence' in an intel product means what?",
      options: [
        "The event has a precisely measured 50 percent probability of occurring",
        "Analysts are unsure, so the assessment should be ignored completely",
        "The judgement is plausible with some corroboration, but gaps remain",
        "Confidence is high but wording was softened for legal reasons only",
      ],
      answer: 2,
      explain: "Moderate confidence signals partial corroboration and remaining gaps, not a numeric probability.",
    },
    {
      topic: "Operationalization",
      q: "A feed produces 10,000 indicators daily with no context. What is the best first improvement?",
      options: [
        "Ingest everything into blocking controls to maximise coverage numbers during the incident window",
        "Buy more feeds so the total indicator count grows even faster daily",
        "Delete the feed because volume alone proves it has no value at all",
        "Filter by relevance to your sector/assets and enrich with confidence and expiry",
      ],
      answer: 3,
      explain: "Relevance, confidence and expiry turn indicator volume into usable defence.",
    },
    {
      topic: "Reporting",
      q: "Two sources conflict on whether a campaign is active. What should the product do?",
      options: [
        "Pick the newer source silently and hide the conflict from consumers",
        "Present both, assess source reliability, and explain the analytic judgement",
        "Average the claims into a vague statement that satisfies nobody at all",
        "Delay publication indefinitely until perfect information becomes available across the wider estate",
      ],
      answer: 1,
      explain: "Transparent handling of conflicting evidence with reliability assessment is core analytic tradecraft.",
    },
  ],
}

/** Append the depth questions to each bank (order-preserving). */
export function applyExamDepth(exams: SocExam[]): SocExam[] {
  return exams.map((exam) => {
    const extra = EXAM_DEPTH_QUESTIONS[exam.id]
    if (!extra?.length) return exam
    return { ...exam, questions: [...exam.questions, ...extra] }
  })
}

