// ============================================================
// Academy Labs — 43 Enterprise, Forensics & Platform Labs
// (client-safe briefs/objectives/starters ONLY; zero hints or
// grading checks — those live strictly in server-enterprise.ts).
// Brings total executable labs from 43 -> 86 across all 7 courses.
// ============================================================

import type { AcademyLab } from './catalog'

const SOC1 = 'SOC Analyst Level 1 — Foundations'
const SOC2 = 'SOC Analyst Level 2 — Investigation & Response'
const SOC3 = 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering'
const NET = 'Networking Mastery for SOC Analysts'
const CLOUD = 'Cloud & Identity Security Operations'
const DET = 'Detection Engineering & Threat Content'
const CTI = 'Cyber Threat Intelligence Analyst'

export const ENTERPRISE_LABS: AcademyLab[] = [
  // ---------- SOC-301 (Level 3): +10 labs (4 -> 14) ----------
  {
    id: 'vol-malfind-rwx', title: 'Volatility3: Malfind RWX Injection Hunt', course: SOC3,
    level: 'Level 3', tool: 'kql', toolLabel: 'KQL / Memory Forensics (simulated)', datasetId: 'memory', minutes: 45,
    brief: 'A host dump shows suspicious executable memory regions. Query the Volatility3 table for malfind plugins with PAGE_EXECUTE_READWRITE protection to pinpoint unbacked MZ headers and shellcode stubs.',
    objectives: ['Filter plugin and protection fields', 'Separate injected VADs from normal RX images', 'Document PID, process, and injected indicator'],
    starter: 'MemoryForensics_CL | where plugin == "malfind"',
    findingsPrompt: 'Which PIDs show unbacked RWX injections, what artifacts are inside them, and what is your next dump step?',
  },
  {
    id: 'vol-svchost-masquerade', title: 'Volatility3: Masqueraded svchost.exe Parent Audit', course: SOC3,
    level: 'Level 3', tool: 'spl', toolLabel: 'Splunk SPL / Memory (simulated)', datasetId: 'memory', minutes: 40,
    brief: 'Genuine svchost.exe runs from System32 under services.exe (PPID 720). Hunt the pslist dump for any svchost.exe running outside System32 or with the wrong parent.',
    objectives: ['Query name=svchost.exe across pslist', 'Compare PPID and image path against Windows baseline', 'Name the masquerading PID and C2 endpoint'],
    starter: 'index=memory name=svchost.exe',
    findingsPrompt: 'Which PID is legitimate vs masqueraded, what proves it (PPID + path), and where did it connect?',
  },
  {
    id: 'vol-netscan-c2', title: 'Volatility3: Netscan External C2 Pivot', course: SOC3,
    level: 'Level 3', tool: 'kql', toolLabel: 'KQL / Memory Forensics (simulated)', datasetId: 'memory', minutes: 35,
    brief: 'Correlate memory-resident sockets in netscan with the suspicious process tree. Exclude benign Chrome and Teams HTTPS connections.',
    objectives: ['Filter netscan rows with where', 'Inspect ESTABLISHED remote IP and port', 'Tie the socket back to parent PID'],
    starter: 'MemoryForensics_CL | where plugin == "netscan"',
    findingsPrompt: 'Which PID owns the C2 socket, remote IP/port, and why Chrome/Teams sockets are benign noise?',
  },
  {
    id: 'evtx-ps-4104', title: 'EVTX 4104: PowerShell Script Block Analysis', course: SOC3,
    level: 'Level 3', tool: 'kql', toolLabel: 'KQL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 45,
    brief: 'Windows PowerShell Operational Event ID 4104 captures deobfuscated script blocks. Query the EVTX log to pull EventID 4104 and extract the downloader URL and host.',
    objectives: ['Filter on EventID 4104', 'Compare against benign build.ps1 execution', 'Identify payload URL and staging filename'],
    starter: 'SecurityEvent | where EventID == 4104',
    findingsPrompt: 'What did the script block execute, what URL/file dropped, and why 4104 beats raw command-line logging?',
  },
  {
    id: 'evtx-lsass-10', title: 'Sysmon 10: LSASS Credential Access Hunt', course: SOC3,
    level: 'Level 3', tool: 'spl', toolLabel: 'Splunk SPL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 45,
    brief: 'Hunt Sysmon Event ID 10 (ProcessAccess) targeting lsass.exe to expose credential-dumping attempts before lateral movement accelerates.',
    objectives: ['Filter channel=Sysmon and EventID=10', 'Evaluate GrantedAccess mask (0x1010) and CallTrace', 'Correlate host and user with earlier scriptblock'],
    starter: 'index=evtx EventID=10',
    findingsPrompt: 'Which source process accessed lsass.exe, what access mask was granted, and what credentials need rotation?',
  },
  {
    id: 'evtx-log-clear-1102', title: 'EVTX 1102: Anti-Forensics Audit Log Clear', course: SOC3,
    level: 'Level 3', tool: 'kql', toolLabel: 'KQL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 35,
    brief: 'Find evidence of defense evasion where an attacker cleared the Windows Security log using wevtutil.exe and correlate Event ID 4688 with 1102.',
    objectives: ['Match EventID 1102 or detail containing wevtutil', 'Verify subject user and timestamp sequence', 'Name the downstream blind-spot risk'],
    starter: 'SecurityEvent | where EventID == 1102 or detail contains "wevtutil"',
    findingsPrompt: 'Who cleared Security, at what exact time, and which central forwarding control prevents total loss?',
  },
  {
    id: 'dfir-evtx-jsonl-pipe', title: 'DFIR Shell: Piped EVTX JSONL & Memory Triage', course: SOC3,
    level: 'Level 3', tool: 'dfir', toolLabel: 'DFIR VM Shell with Pipes (simulated)', datasetId: 'evtx', minutes: 50,
    brief: 'Use Unix pipes in the lab VM against /cases/security.evtx.jsonl and /cases/memdump.vol.txt to isolate EventID 1102, 4104, and RWX memory regions.',
    objectives: ['Use grep with pipes against JSONL and Volatility text', 'Extract and sort anomalous tags with cut/sort/uniq', 'Verify artifact hash with sha256sum'],
    starter: 'grep 1102 /cases/security.evtx.jsonl\ngrep PAGE_EXECUTE_READWRITE /cases/memdump.vol.txt | wc -l',
    findingsPrompt: 'List the exact EventIDs, RWX count, and suspicious processes proven from your piped commands.',
  },
  {
    id: 'yara-pe-wildcard', title: 'YARA: PE Magic & Hex Wildcard Signature', course: SOC3,
    level: 'Level 3', tool: 'yara', toolLabel: 'YARA v2 Engine (simulated)', datasetId: 'files', minutes: 45,
    brief: 'Write a YARA rule combining a behavioral string or hex pattern with the MZ header check (uint16(0) == 0x5A4D) or filesize guard to catch only the loader binary.',
    objectives: ['Use uint16(0) == 0x5A4D or hex wildcard ?? syntax', 'Apply filesize bounds to avoid bloated installers', 'Prove zero false positives on benign documents'],
    starter: 'rule LoaderPeCheck {\n    strings:\n        $a = "VirtualAlloc" nocase\n        $b = "payload.bin" nocase\n  condition:\n        $a and $b and filesize < 500000\n}',
    findingsPrompt: 'Which file matched, why filesize/magic guards matter in enterprise sweeps, and one evasion caveat?',
  },
  {
    id: 'yara-prefix-quantifier', title: 'YARA: String-Family Prefix Quantifier', course: SOC3,
    level: 'Level 3', tool: 'yara', toolLabel: 'YARA v2 Engine (simulated)', datasetId: 'files', minutes: 40,
    brief: 'Group multiple suspicious indicators under a shared prefix ($s1, $s2, $s3) and use "2 of ($s*)" so resilient rules survive a single renamed string.',
    objectives: ['Define a family of $s* strings', 'Use N of ($s*) condition syntax', 'Explain why resilience beats exact-match brittle rules'],
    starter: 'rule WebshellFamily {\n    strings:\n        $s1 = "system(" nocase\n        $s2 = "$_REQUEST" nocase\n        $s3 = "eval(" nocase\n  condition:\n        2 of ($s*)\n}',
    findingsPrompt: 'Which file matched, how many $s* strings hit, and how you verify no benign script collision?',
  },
  {
    id: 'ad-dcsync-4662', title: 'AD Hunt: DCSync Replication Abuse (4662)', course: SOC3,
    level: 'Level 3', tool: 'kql', toolLabel: 'KQL / Active Directory (simulated)', datasetId: 'ad', minutes: 50,
    brief: 'Not every 4662 replication event is malicious: DC-02$ replicates legitimately. Filter EventID 4662 to expose unauthorized DS-Replication-Get-Changes-All requests from workstations.',
    objectives: ['Query EventID 4662 across AD logs', 'Distinguish authorized DC-02$ from svc.sql_fin on 10.20.4.88', 'Recommend krbtgt double-reset and ACL remediation'],
    starter: 'SecurityEvent | where EventID == 4662',
    findingsPrompt: 'Which account ran unauthorized DCSync, from which IP, and why DC-02$ must be excluded?',
  },

  // ---------- CTI-401: +8 labs (4 -> 12) ----------
  {
    id: 'misp-warninglist-fp', title: 'MISP: Warninglist False-Positive Sweep', course: CTI,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / MISP Platform (simulated)', datasetId: 'misp', minutes: 35,
    brief: 'Unfiltered partner feeds push 8.8.8.8, RFC1918 hosts, empty SHA-256 hashes, and CDNs into SIEM blocklists. Query MISP attributes with warninglist hits before enabling to_ids blocking.',
    objectives: ['Filter rows where warninglist != "none"', 'Identify empty SHA-256 and private IPs marked to_ids=true', 'Quantify blocklist outage risk if ingested blindly'],
    starter: 'MispIndicators_CL | where warninglist != "none"',
    findingsPrompt: 'Which warninglist hits would break production if auto-blocked, and what ingestion policy fixes it?',
  },
  {
    id: 'misp-decay-actionable', title: 'MISP: Decay Score & Actionable Blocklist', course: CTI,
    level: 'Specialist', tool: 'spl', toolLabel: 'Splunk SPL / MISP Platform (simulated)', datasetId: 'misp', minutes: 35,
    brief: 'Build a clean blocklist export from MISP: require toIds=true, warninglist=none, and decayScore>70 so stale 90-day indicators never clog firewalls.',
    objectives: ['Combine warninglist=none with numeric decayScore filter', 'Exclude sinkholed and expired records', 'Report exact count and TLP handling'],
    starter: 'index=misp warninglist=none toIds=true | where decayScore > 70',
    findingsPrompt: 'How many indicators qualify for blocking, which event holds confirmed C2, and TLP restrictions?',
  },
  {
    id: 'misp-sanitization-tlp', title: 'MISP: Victim-Data Sanitization Audit', course: CTI,
    level: 'Specialist', tool: 'terminal', toolLabel: 'Lab VM Terminal / MISP (simulated)', datasetId: 'misp', minutes: 30,
    brief: 'Inspect /cases/misp_feed.json and /cases/cti-feed.txt to catch internal victim data (RFC1918 IP or hostname) accidentally tagged for external sharing.',
    objectives: ['Search JSON feed for RFC1918 internal IPs marked toIds', 'Cross-check TLP marking on internal-case items', 'Propose a pre-publish QA checklist'],
    starter: 'grep rfc1918-private /cases/misp_feed.json\ngrep 10.20.4.31 /cases/misp_feed.json',
    findingsPrompt: 'Which indicator leaks victim data, its eventId, and what rule prevents sharing internal IPs?',
  },
  {
    id: 'opencti-revoked-rumors', title: 'OpenCTI: Filter Revoked & Low-Confidence Rumors', course: CTI,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / OpenCTI STIX (simulated)', datasetId: 'opencti', minutes: 35,
    brief: 'An analyst ingested an unverified blog attribution alongside internal IR evidence. Query OpenCTI STIX objects to flag revoked relationships before briefing leadership.',
    objectives: ['Filter revoked == "true"', 'Inspect source and confidence score', 'Explain why blog rumors must never drive attribution'],
    starter: 'OpenCtiGraph_CL | where revoked == "true"',
    findingsPrompt: 'Which STIX objects are revoked, what sources produced them, and how should briefings state uncertainty?',
  },
  {
    id: 'opencti-ttp-graph', title: 'OpenCTI: Intrusion-Set ATT&CK TTP Mapping', course: CTI,
    level: 'Specialist', tool: 'spl', toolLabel: 'Splunk SPL / OpenCTI STIX (simulated)', datasetId: 'opencti', minutes: 40,
    brief: 'Pivot from the intrusion-set TEMP-FIN-09 across STIX "uses" relationships to assemble its observed ATT&CK technique bundle for detection engineers.',
    objectives: ['Filter stixType=intrusion-set and relation=uses', 'List every ATT&CK technique ID', 'Tie top behavior back to Pyramid of Pain'],
    starter: 'index=opencti stixType=intrusion-set relation=uses',
    findingsPrompt: 'List all 4 techniques linked to TEMP-FIN-09 and rank which is hardest for the actor to change.',
  },
  {
    id: 'opencti-infra-pivot', title: 'OpenCTI: Malware-to-Infrastructure Pivot', course: CTI,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / OpenCTI STIX (simulated)', datasetId: 'opencti', minutes: 35,
    brief: 'Trace UpdLoader from sandbox and Zeek observations across communicates-with and indicates edges to separate active C2 infrastructure from unrelated lures.',
    objectives: ['Filter relation == "communicates-with" or relation == "indicates"', 'Exclude revoked indicators', 'Document source provenance per edge'],
    starter: 'OpenCtiGraph_CL | where name == "UpdLoader"',
    findingsPrompt: 'Which active IP and domain belong to UpdLoader, and which sources corroborated each?',
  },
  {
    id: 'cti-stix-vm-audit', title: 'CTI Shell: Inspect STIX 2.1 Bundle Integrity', course: CTI,
    level: 'Specialist', tool: 'terminal', toolLabel: 'Lab VM Terminal / OpenCTI (simulated)', datasetId: 'opencti', minutes: 30,
    brief: 'Audit /cases/opencti_bundle.stix.json using grep/sort/wc to count active vs revoked edges and verify TLP:AMBER scoping.',
    objectives: ['Count revoked vs active STIX entries', 'Inspect TLP:AMBER items before external dissemination', 'Record SHA-256 of the bundle for chain-of-custody'],
    starter: 'grep -c "revoked" /cases/opencti_bundle.stix.json\ngrep "TLP:AMBER" /cases/opencti_bundle.stix.json | wc -l',
    findingsPrompt: 'Give exact revoked count, TLP:AMBER count, and bundle hash verification note.',
  },
  {
    id: 'cti-diamond-model', title: 'CTI: Diamond Model & Attribution Discipline', course: CTI,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / OpenCTI STIX (simulated)', datasetId: 'opencti', minutes: 40,
    brief: 'Isolate the Q1-Finance-Lure campaign relationships to populate all four Diamond Model vertices (adversary, capability, infrastructure, victim) without over-claiming.',
    objectives: ['Filter campaign, victim sector, and attribution confidence', 'Contrast 65% analyst assessment vs revoked 20% rumor', 'State one intelligence collection gap'],
    starter: 'OpenCtiGraph_CL | where name == "Q1-Finance-Lure" or target == "Q1-Finance-Lure"',
    findingsPrompt: 'Map all 4 Diamond vertices, state confidence calibrated to evidence, and name one gap.',
  },

  // ---------- SOC-101 (Level 1): +6 labs (6 -> 12) ----------
  {
    id: 'evtx-logon-types', title: 'EVTX 4624/4625: Windows Logon Type Triage', course: SOC1,
    level: 'Level 1', tool: 'kql', toolLabel: 'KQL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 30,
    brief: 'Learn the difference between interactive (2), network SMB (3), and RemoteInteractive RDP/VPN (10) logons. Spot the suspicious Type 10 success following Type 3 failures.',
    objectives: ['Filter EventID 4624 and 4625', 'Distinguish routine service Type 3 from Type 10 success', 'Confirm account and source IP to escalate'],
    starter: 'SecurityEvent | where EventID == 4624 or EventID == 4625',
    findingsPrompt: 'Which logonType succeeded after failures, for which account/IP, and why svc.sccm is benign?',
  },
  {
    id: 'eml-auth-alignment', title: 'Email Forensics: SPF, DKIM & DMARC Alignment', course: SOC1,
    level: 'Level 1', tool: 'kql', toolLabel: 'KQL / Email (.eml, simulated)', datasetId: 'eml', minutes: 30,
    brief: 'A queue of 12 messages mixes legitimate vendor digests with spoofing lures. Filter for dmarc == "fail" and inspect Return-Path mismatches.',
    objectives: ['Filter dmarc == "fail"', 'Compare From vs Return-Path domains', 'Identify which lure carries an attachment vs credential link'],
    starter: 'EmailEvents | where dmarc == "fail"',
    findingsPrompt: 'List the failing senders, which uses a macro attachment, and why newsletter/github pass cleanly.',
  },
  {
    id: 'eml-bec-replyto', title: 'Email Forensics: BEC Reply-To Hijack Check', course: SOC1,
    level: 'Level 1', tool: 'spl', toolLabel: 'Splunk SPL / Email (.eml, simulated)', datasetId: 'eml', minutes: 30,
    brief: 'Executive impersonation attacks often spoof the Display/From address while redirecting replies to an external mailbox. Find the wire-fraud email hiding in the queue.',
    objectives: ['Search subject for wire or urgent', 'Compare from, returnPath, and replyTo domains', 'State L1 escalation steps before funds move'],
    starter: 'index=eml dmarc=fail | table time from replyTo subject',
    findingsPrompt: 'Name the spoofed From, attacker Reply-To domain, and immediate finance/IAM escalation action.',
  },
  {
    id: 'eml-raw-header-shell', title: 'Terminal: Raw .eml Header Inspection', course: SOC1,
    level: 'Level 1', tool: 'terminal', toolLabel: 'Lab VM Terminal / .eml (simulated)', datasetId: 'eml', minutes: 25,
    brief: 'Examine /cases/phish.eml directly in the shell without clicking links. Pull Received hops, Authentication-Results, Reply-To mismatch, and attachment SHA-256.',
    objectives: ['Inspect Received and Authentication-Results lines', 'Note Reply-To divergence from From', 'Capture attachment hash for threat-intel lookup'],
    starter: 'cat /cases/phish.eml\ngrep -i auth /cases/phish.eml',
    findingsPrompt: 'List sending IP, Reply-To address, DMARC status, and attachment SHA-256.',
  },
  {
    id: 'evtx-benign-noise-fp', title: 'Triage Discipline: Separate Benign Admin Noise', course: SOC1,
    level: 'Level 1', tool: 'spl', toolLabel: 'Splunk SPL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 30,
    brief: 'Not every PowerShell or service install is an attack. Inspect EventID 4688 and 7045 to classify the CI build script and vendor agent update honestly.',
    objectives: ['Aggregate EventID counts with stats count by', 'Inspect build.ps1 and CrowdAgentUpdate paths', 'Classify benign-TP vs true-positive evasion'],
    starter: 'index=evtx | stats count by EventID | sort -count',
    findingsPrompt: 'Which two events are benign IT/vendor activity, and what change-ticket check confirms them?',
  },
  {
    id: 'shell-piped-ioc-triage', title: 'Terminal: Piped Log Filtering & IOC Hashing', course: SOC1,
    level: 'Level 1', tool: 'terminal', toolLabel: 'Lab VM Shell with Pipes (simulated)', datasetId: 'auth', minutes: 25,
    brief: 'Practice real shift shell pipelines: count failure lines, sort/dedup targeted IPs, and compute SHA-256 chain-of-custody hashes for /cases/iocs.txt.',
    objectives: ['Pipe grep into wc -l or sort/uniq', 'Use sha256sum for evidence integrity', 'Summarise shift-handover counts accurately'],
    starter: 'grep failure /cases/auth.log | wc -l\nsha256sum /cases/iocs.txt',
    findingsPrompt: 'Report exact failure count, IOC file hash, and top targeted account.',
  },

  // ---------- SOC-201 (Level 2): +6 labs (7 -> 13) ----------
  {
    id: 'eml-qr-html-smuggling', title: 'Email L2: QR Phishing & HTML Smuggling', course: SOC2,
    level: 'Level 2', tool: 'kql', toolLabel: 'KQL / Email (.eml, simulated)', datasetId: 'eml', minutes: 35,
    brief: 'Modern phishing bypasses DMARC and URL gateways using QR PNG attachments or local HTML smuggling files. Surface every message with .html, .png, or .docm attachments.',
    objectives: ['Filter attachment != "none"', 'Spot why invoice_2027.html passed SPF/DKIM/DMARC', 'List quarantine + user reset actions'],
    starter: 'EmailEvents | where attachment != "none"',
    findingsPrompt: 'Which attachments are risky vs benign PDFs/ICS, and why auth-pass does not equal safe?',
  },
  {
    id: 'evtx-persistence-4698', title: 'EVTX 4698: Scheduled Task Persistence Scoping', course: SOC2,
    level: 'Level 2', tool: 'kql', toolLabel: 'KQL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 40,
    brief: 'An attacker disguised persistence under a plausible Microsoft path. Inspect EventID 4698 and compare with Sysmon EventID 11 dropped files.',
    objectives: ['Query EventID 4698 and 11 together', 'Link dropped %TEMP%\\upd.dll to task action', 'Draft eradication order (task -> file -> creds)'],
    starter: 'SecurityEvent | where EventID == 4698 or EventID == 11',
    findingsPrompt: 'Give the deceptive task name, payload DLL path, host, and exact eradication sequence.',
  },
  {
    id: 'ad-kerberoast-4769', title: 'AD L2: Kerberoasting RC4 Burst (4769 / 0x17)', course: SOC2,
    level: 'Level 2', tool: 'spl', toolLabel: 'Splunk SPL / Active Directory (simulated)', datasetId: 'ad', minutes: 40,
    brief: 'Separate normal AES256 (0x12) service tickets from an RC4-HMAC (0x17) burst targeting high-value MSSQLSvc and vault SPNs.',
    objectives: ['Filter EventID=4769 and encType=0x17', 'Aggregate count by account', 'Compare against 0x12 baseline traffic'],
    starter: 'index=ad EventID=4769 encType=0x17 | stats count by account',
    findingsPrompt: 'Which account ran the spray, how many RC4 tickets, target SPNs, and remediation steps?',
  },
  {
    id: 'ad-adcs-esc1', title: 'AD L2: ADCS ESC1 Certificate Abuse (4887)', course: SOC2,
    level: 'Level 2', tool: 'kql', toolLabel: 'KQL / Active Directory (simulated)', datasetId: 'ad', minutes: 45,
    brief: 'Detect privilege escalation where a standard user requested a certificate with an attacker-supplied Domain Admin SAN, then authenticated via PKINIT (4768).',
    objectives: ['Filter EventID 4887 and 4768', 'Verify ENROLLEE_SUPPLIES_SUBJECT and mismatched SAN', 'Name the certificate revocation and template fix'],
    starter: 'SecurityEvent | where EventID == 4887 or EventID == 4768',
    findingsPrompt: 'Who requested what SAN, which template is vulnerable, and how do you break the stolen cert?',
  },
  {
    id: 'vol-cmdline-triage', title: 'Memory L2: Volatility3 cmdline & Process Tree', course: SOC2,
    level: 'Level 2', tool: 'spl', toolLabel: 'Splunk SPL / Memory (simulated)', datasetId: 'memory', minutes: 35,
    brief: 'Trace the execution chain inside the memory dump from evidence — RWX protection, parent PIDs, image paths and sockets — to build an incident timeline for escalation to Level 3. No field labels the verdict; you prove it.',
    objectives: ['Filter protection=PAGE_EXECUTE_READWRITE', 'Map parent-child chain from WINWORD.EXE (5120)', 'Separate injected rundll32 vs masquerade svchost by path and parent'],
    starter: 'index=memory protection=PAGE_EXECUTE_READWRITE | table plugin pid ppid name path protection',
    findingsPrompt: 'List the suspicious PIDs in causal order, citing parent, path and protection for each, and justify escalating to Level 3 DFIR.',
  },
  {
    id: 'ad-shell-audit-pipe', title: 'AD Shell: Piped Multi-Stage Audit Correlation', course: SOC2,
    level: 'Level 2', tool: 'dfir', toolLabel: 'DFIR VM Shell with Pipes (simulated)', datasetId: 'ad', minutes: 40,
    brief: 'Correlate the entire AD compromise inside /cases/ad_audit.log using piped grep/wc commands covering 4769 RC4, 4662 DCSync, 4887 ADCS, and 5136 GPO tampering.',
    objectives: ['Count 0x17 tickets with grep -c', 'Locate Default Domain Policy (5136) change', 'Verify all events originate from 10.20.4.88'],
    starter: 'grep -c 0x17 /cases/ad_audit.log\ngrep 5136 /cases/ad_audit.log',
    findingsPrompt: 'Give exact 0x17 count, pivot workstation IP, GPO modified, and containment priorities.',
  },

  // ---------- CLOUD-401 (SC-200): +5 labs (7 -> 12) ----------
  {
    id: 'sentinel-connector-lag', title: 'Tenant Lab: Sentinel Table Lag & Silent DCs', course: CLOUD,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Tenant Health (simulated)', datasetId: 'pipeline', minutes: 35,
    brief: 'SC-200 requires watching your own telemetry. Query connector health to find throttled or silent data sources before assuming a quiet queue means zero threats.',
    objectives: ['Filter kind == "connector" and status != "healthy"', 'Note OfficeActivity lag and SecurityEvent-DC outage', 'Explain why silent logs create false negatives'],
    starter: 'DetectionPipeline_CL | where kind == "connector" and status != "healthy"',
    findingsPrompt: 'Which 3 connectors are unhealthy, exact lagMin values, and root cause per connector?',
  },
  {
    id: 'cloud-trail-blindspot', title: 'Tenant Lab: CloudTrail ExternalId Role Failure', course: CLOUD,
    level: 'Specialist', tool: 'spl', toolLabel: 'Splunk SPL / Tenant Health (simulated)', datasetId: 'pipeline', minutes: 30,
    brief: 'Audit multi-cloud ingestion health in the pipeline log. Isolate AWS CloudTrail-Prod and estimate the detection blind-spot duration.',
    objectives: ['Query component=CloudTrail-Prod', 'Quantify epsPerMin=0 and lagMin=310', 'Draft remediation for cross-account IAM assumption'],
    starter: 'index=pipeline component=CloudTrail-Prod',
    findingsPrompt: 'How long has CloudTrail-Prod been silent, why did role assumption fail, and fix?',
  },
  {
    id: 'cloud-ad-gpo-hybrid', title: 'Hybrid Identity: GPO Tampering (5136) After PKINIT', course: CLOUD,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Active Directory (simulated)', datasetId: 'ad', minutes: 40,
    brief: 'In hybrid Entra/AD estates, on-prem Domain Admin compromise propagates straight to cloud sync. Trace EventID 5136 modifying Default Domain Policy.',
    objectives: ['Filter EventID == 5136', 'Check source IP against Tier-0 PAW policy', 'Recommend Entra Connect sync isolation'],
    starter: 'SecurityEvent | where EventID == 5136',
    findingsPrompt: 'Which GPO GUID changed, from what non-PAW IP, and why hybrid Entra Connect is at risk?',
  },
  {
    id: 'cloud-evtx-spray-kql', title: 'SC-200 KQL: Summarize VPN Failures vs Success', course: CLOUD,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 35,
    brief: 'Practice SC-200 KQL summarization against raw EVTX rows: group EventID 4625/4624 by user to catch the spray account that broke through.',
    objectives: ['Combine where EventID == 4625 with summarize count() by user', 'Pivot to confirm EventID 4624 success from same IP', 'Write a Sentinel analytic rule threshold'],
    starter: 'SecurityEvent | where EventID == 4625 | summarize count() by user',
    findingsPrompt: 'Which user had the most 4625s, from which IP, and did they get a subsequent 4624?',
  },
  {
    id: 'cloud-schema-drift', title: 'Tenant Lab: Fix KQL Rule Broken by Schema Drift', course: CLOUD,
    level: 'Specialist', tool: 'terminal', toolLabel: 'Lab VM Terminal / Pipeline (simulated)', datasetId: 'pipeline', minutes: 30,
    brief: 'Renamed Sentinel columns silently break analytic rules. Inspect /cases/pipeline_ci.log to find the schema-drift-check failure and name the renamed field.',
    objectives: ['Search pipeline_ci.log for schema-drift', 'Compare deprecated vs live column names', 'State CI check that catches drift before deploy'],
    starter: 'grep schema-drift /cases/pipeline_ci.log',
    findingsPrompt: 'Which column name drifted, what is the replacement, and how do you guard KQL rules in CI?',
  },

  // ---------- NET-401: +4 labs (7 -> 11) ----------
  {
    id: 'net-pcap-txt-tunnel', title: 'Shell PCAP: Inspect DNS TXT Hex-Encoded Exfil', course: NET,
    level: 'Specialist', tool: 'dfir', toolLabel: 'DFIR VM Shell / PCAP (simulated)', datasetId: 'packets', minutes: 35,
    brief: 'Inspect /cases/capture.pcap.txt using grep and cut to isolate oversized DNS TXT queries to tunnel.example.net vs normal portal A lookups.',
    objectives: ['Filter proto=DNS and type=TXT', 'Compare frame length (68 vs 244+)', 'Spot hex-encoded subdomain chunks'],
    starter: 'grep TXT /cases/capture.pcap.txt\ngrep tunnel.example.net /cases/capture.pcap.txt',
    findingsPrompt: 'Which host sent TXT queries, domain used, frame lengths, and encoded payload indicator?',
  },
  {
    id: 'net-tls-ja4-sni', title: 'Shell PCAP: TLS SNI & JA4 Fingerprint Pivot', course: NET,
    level: 'Specialist', tool: 'terminal', toolLabel: 'Lab VM Terminal / PCAP (simulated)', datasetId: 'packets', minutes: 35,
    brief: 'Encrypted TLS still reveals client fingerprints. Compare JA4 hashes and SNI hosts in /cases/capture.pcap.txt to flag suspicious outbound connections.',
    objectives: ['Pull TLS rows with grep', 'Compare ja4 fingerprint and SNI against Google baseline', 'Name destination IP and port policy action'],
    starter: 'grep proto=TLS /cases/capture.pcap.txt',
    findingsPrompt: 'Which SNI/JA4 looks suspicious, destination IP, and why JA4 helps even without TLS decryption?',
  },
  {
    id: 'net-curl-ua-exfil', title: 'Shell PCAP: Detect Scripted HTTP POST (curl UA)', course: NET,
    level: 'Specialist', tool: 'terminal', toolLabel: 'Lab VM Terminal / PCAP (simulated)', datasetId: 'packets', minutes: 30,
    brief: 'Find non-browser outbound HTTP POST traffic inside /cases/capture.pcap.txt and tie source host 10.20.4.31 back to DNS tunnelling.',
    objectives: ['Filter method=POST or ua=curl', 'Check frame size and target URI', 'Recommend egress proxy block + UA alerting'],
    starter: 'grep POST /cases/capture.pcap.txt',
    findingsPrompt: 'Destination IP, URI, user-agent, frame size, and immediate egress firewall control?',
  },
  {
    id: 'net-evtx-sysmon3', title: 'Network + Endpoint: Correlate Sysmon 3 Socket', course: NET,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Windows EVTX (simulated)', datasetId: 'evtx', minutes: 35,
    brief: 'Network alerts gain teeth when tied to the exact binary. Query Sysmon EventID 3 in the EVTX dataset to prove which image reached 198.51.100.77:443.',
    objectives: ['Filter EventID == 3', 'Extract Image, DestinationIp, and DestinationPort', 'Match remote IP against capture.pcap.txt'],
    starter: 'SecurityEvent | where EventID == 3',
    findingsPrompt: 'Which binary initiated the TLS socket, destination IP:port, and correlated PCAP channel?',
  },

  // ---------- DET-401: +4 labs (8 -> 12) ----------
  {
    id: 'det-pipeline-ci-gate', title: 'Pipeline Lab: Detection-as-Code FP CI Gate', course: DET,
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Detection Pipeline (simulated)', datasetId: 'pipeline', minutes: 35,
    brief: 'Your CI pipeline blocked two noisy rules before production rollout. Query rule-ci failures with fpHits > 0 and propose exact tuning fixes.',
    objectives: ['Filter kind == "rule-ci" and status == "fail"', 'Read exact tpHits vs fpHits regression counts', 'Design one tuning predicate per failing rule'],
    starter: 'DetectionPipeline_CL | where kind == "rule-ci" and status == "fail"',
    findingsPrompt: 'Name the failing rules, FP counts, and exact Sigma/KQL filter that restores green CI.',
  },
  {
    id: 'det-pipeline-pass-audit', title: 'Pipeline Lab: Audit Production Rule Regression', course: DET,
    level: 'Specialist', tool: 'spl', toolLabel: 'Splunk SPL / Detection Pipeline (simulated)', datasetId: 'pipeline', minutes: 30,
    brief: 'Review passing CI rules in index=pipeline and compute aggregate TP/FP counts across your rule suite.',
    objectives: ['Filter kind=rule-ci and status=pass', 'Compare passing suite against failing rules', 'Describe why fixture tests beat ad-hoc tuning'],
    starter: 'index=pipeline kind=rule-ci status=pass',
    findingsPrompt: 'List the 3 passing rules, their TP/FP hits, and recommended quarterly drift cadence.',
  },
  {
    id: 'det-sigma-adcs-esc1', title: 'Sigma: ADCS ESC1 Certificate Request (4887)', course: DET,
    level: 'Specialist', tool: 'sigma', toolLabel: 'Sigma Rule + SPL/KQL Transpiler (simulated)', datasetId: 'ad', minutes: 45,
    brief: 'Author a Sigma rule catching ADCS EventID 4887 certificate issuance with ENROLLEE_SUPPLIES_SUBJECT, then transpile it to SPL and KQL with the converter.',
    objectives: ['Match right field containing ENROLLEE_SUPPLIES_SUBJECT', 'Verify zero hits on routine 4769 tickets', 'Test transpiling to both SPL and KQL'],
    starter: 'title: ADCS ESC1 Enrollee Supplies Subject\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    right|contains: \'ENROLLEE_SUPPLIES_SUBJECT\'\n  condition: selection\nlevel: high',
    findingsPrompt: 'Matched event/account/template, transpiled KQL/SPL sanity check, and false-positive hardening?',
  },
  {
    id: 'det-sigma-log-clear', title: 'Sigma: Security Audit Log Clear (wevtutil)', course: DET,
    level: 'Specialist', tool: 'sigma', toolLabel: 'Sigma Rule + SPL/KQL Transpiler (simulated)', datasetId: 'evtx', minutes: 40,
    brief: 'Write a high-severity Sigma rule matching wevtutil log clearing inside EVTX detail strings, verify it spares build.ps1, and export to SPL/KQL.',
    objectives: ['Use detail|contains targeting wevtutil', 'Confirm 1 true positive and 0 false positives', 'Explain evasion using PowerShell Clear-EventLog'],
    starter: 'title: Windows Security Log Cleared via Wevtutil\nlogsource:\n  product: windows\n  service: security\ndetection:\n  selection:\n    detail|contains: \'wevtutil\'\n  condition: selection\nlevel: critical',
    findingsPrompt: 'Which event matched, one bypass technique (e.g. Clear-EventLog), and companion EventID 1102 rule?',
  },
]
