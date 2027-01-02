// ============================================================
// Academy Labs & Capstones — client-safe catalog.
// Briefs, objectives, syllabus weights and rubric *criteria*
// live here (learners should see what good looks like).
// Hints, grading checks and evidence keywords live ONLY in
// server.ts and never ship in the client bundle.
// All evidence is simulated training data.
// ============================================================

import type { LabTool } from './engine'

export type LabLevel = 'Level 1' | 'Level 2' | 'Level 3' | 'Specialist'

export interface AcademyLab {
  id: string
  title: string
  course: string
  level: LabLevel
  tool: LabTool
  toolLabel: string
  datasetId: string
  minutes: number
  brief: string
  objectives: string[]
  starter: string
  findingsPrompt: string
}

export const ACADEMY_LABS: AcademyLab[] = [
  {
    id: 'terminal-log-triage', title: 'Terminal Log Triage', course: 'SOC Analyst Level 1 — Foundations',
    level: 'Level 1', tool: 'terminal', toolLabel: 'Lab VM terminal', datasetId: 'auth', minutes: 25,
    brief: 'You are on shift in the simulated lab VM. Explore /cases, read the shift notes, and pull the failed logons out of auth.log with grep. Submit the commands you ran plus your findings.',
    objectives: ['Navigate the filesystem with ls/cd/cat', 'Filter a log with grep', 'Name the account, source and outcome you found'],
    starter: 'ls /cases\ncat /cases/notes.txt\ngrep failure /cases/auth.log',
    findingsPrompt: 'Which account was targeted, from where, and did any attempt succeed?',
  },
  {
    id: 'spl-password-spray', title: 'Splunk SPL: Password Spray Hunt', course: 'SOC Analyst Level 1 — Foundations',
    level: 'Level 1', tool: 'spl', toolLabel: 'Splunk SPL (simulated)', datasetId: 'auth', minutes: 30,
    brief: 'The VPN gateway reported repeated failures overnight. Search index=auth for failures, then aggregate by user so the targeted account stands out from normal noise.',
    objectives: ['Filter with field=value terms', 'Aggregate with stats count by', 'Sort the noisiest account first'],
    starter: 'index=auth action=failure | stats count by user | sort -count',
    findingsPrompt: 'Which account and source IP, how many failures, and why is this not normal user error?',
  },
  {
    id: 'spl-proxy-exfil', title: 'Splunk SPL: Proxy Exfiltration', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', tool: 'spl', toolLabel: 'Splunk SPL (simulated)', datasetId: 'proxy', minutes: 35,
    brief: 'A DLP sensor flagged large outbound transfers. In index=proxy, isolate POST traffic with large bytes_out and identify the user and destination.',
    objectives: ['Combine method and numeric filters', 'Use where after stats or before it', 'Quantify total volume in findings'],
    starter: 'index=proxy method=POST | stats count by user',
    findingsPrompt: 'Who sent data out, to which host, roughly how much, and what would you do next?',
  },
  {
    id: 'kql-impossible-travel', title: 'KQL: Impossible Travel Sign-ins', course: 'Cloud & Identity Security Operations',
    level: 'Specialist', tool: 'kql', toolLabel: 'KQL / Sentinel (simulated)', datasetId: 'signin', minutes: 35,
    brief: 'One user appears to sign in from two continents within the hour. Query SigninLogs for high-risk successful sign-ins and identify the account and country.',
    objectives: ['Filter with where and ==', 'Combine conditions with and', 'Project only the fields an analyst needs'],
    starter: 'SigninLogs | where RiskLevel == "high"',
    findingsPrompt: 'Which user, which country/IP, and what containment do you recommend?',
  },
  {
    id: 'kql-process-tree', title: 'KQL: Office-Spawns-Shell Process Tree', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', tool: 'kql', toolLabel: 'KQL / Defender (simulated)', datasetId: 'process', minutes: 40,
    brief: 'A finance user opened an invoice and the laptop slowed down. In DeviceProcessEvents, find PowerShell whose parent is not Explorer, then trace what it launched.',
    objectives: ['Filter on Image and ParentImage with contains', 'Read a parent-child chain', 'Separate the malicious chain from admin scripting'],
    starter: 'DeviceProcessEvents | where Image contains "powershell"',
    findingsPrompt: 'Describe the full chain from document to download, with host and user.',
  },
  {
    id: 'pcap-dns-tunnel', title: 'Wireshark/tshark: DNS Tunnelling', course: 'Networking Mastery for SOC Analysts',
    level: 'Specialist', tool: 'pcap', toolLabel: 'tshark display filter (simulated capture)', datasetId: 'packets', minutes: 40,
    brief: 'Egress monitoring saw oversized DNS queries. Write a display filter that isolates the tunnelling queries from normal lookups — by name, size, or both.',
    objectives: ['Use dns.qry.name contains', 'Combine conditions with &&', 'Use frame.len to separate bulk transfer from lookups'],
    starter: 'dns.qry.name contains "example"',
    findingsPrompt: 'Which domain, which internal host, and what makes these queries tunnelling rather than browsing?',
  },
  {
    id: 'pcap-http-post', title: 'Wireshark/tshark: Cleartext POST Exfiltration', course: 'Networking Mastery for SOC Analysts',
    level: 'Specialist', tool: 'pcap', toolLabel: 'tshark display filter (simulated capture)', datasetId: 'packets', minutes: 30,
    brief: 'The same host may also be posting data over plain HTTP. Filter the capture to HTTP POST requests and identify the destination.',
    objectives: ['Filter on http.request.method', 'Correlate source host with the DNS lab', 'Explain why cleartext POST matters'],
    starter: 'http.request.method == "POST"',
    findingsPrompt: 'Destination, source host, packet sizes, and your immediate network action?',
  },
  {
    id: 'sigma-encoded-powershell', title: 'Sigma: Encoded PowerShell', course: 'Detection Engineering & Threat Content',
    level: 'Specialist', tool: 'sigma', toolLabel: 'Sigma rule (simulated matching)', datasetId: 'process', minutes: 45,
    brief: 'Write a Sigma rule that fires on PowerShell with an encoded command, without firing on the engineers\u2019 build script or a plain Get-Service.',
    objectives: ['Structure title/logsource/detection/condition', 'Use |contains / |endswith modifiers', 'Test against true and false positives in the dataset'],
    starter: 'title: Encoded PowerShell Execution\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        Image|endswith: \'\\powershell.exe\'\n        CommandLine|contains: \'-enc\'\n    condition: selection\nlevel: high',
    findingsPrompt: 'Which event matched, why did the benign PowerShell not match, and one tuning idea?',
  },
  {
    id: 'sigma-certutil-download', title: 'Sigma: Certutil Download (LOLBin)', course: 'Detection Engineering & Threat Content',
    level: 'Specialist', tool: 'sigma', toolLabel: 'Sigma rule (simulated matching)', datasetId: 'process', minutes: 40,
    brief: 'Living-off-the-land downloads are in scope. Write a Sigma rule for certutil fetching a remote file, and verify it matches only the malicious event.',
    objectives: ['Match Image and CommandLine together', 'Use list values or multiple contains fields', 'State false-positive sources honestly'],
    starter: 'title: Certutil Remote Download\nlogsource:\n    product: windows\n    category: process_creation\ndetection:\n    selection:\n        Image|endswith: \'\\certutil.exe\'\n        CommandLine|contains: \'-urlcache\'\n    condition: selection\nlevel: high',
    findingsPrompt: 'Matched host/user/URL, and where else would you hunt for this technique?',
  },
  {
    id: 'yara-webshell', title: 'YARA: PHP Webshell Sweep', course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
    level: 'Level 3', tool: 'yara', toolLabel: 'YARA rule (simulated matching)', datasetId: 'files', minutes: 40,
    brief: 'Recovered files from a web server need a content sweep. Write a YARA rule that matches the webshell and nothing else in the set.',
    objectives: ['Define $strings with nocase where useful', 'Choose any/all/N of them deliberately', 'Avoid matching the benign installer and documents'],
    starter: 'rule PhpWebshell {\n    strings:\n        $a = "system(" nocase\n        $b = "$_REQUEST" nocase\n    condition:\n        all of them\n}',
    findingsPrompt: 'Which file matched, which strings, and what would you collect from the server next?',
  },
  {
    id: 'yara-loader', title: 'YARA: Loader Downloader Strings', course: 'Cyber Threat Intelligence Analyst',
    level: 'Specialist', tool: 'yara', toolLabel: 'YARA rule (simulated matching)', datasetId: 'files', minutes: 40,
    brief: 'Intel says the loader resolves VirtualAlloc and downloads a payload. Write a YARA rule keyed on those behaviours, not on the filename.',
    objectives: ['Key on behaviour strings, not names', 'Combine strings with and/or', 'Explain how an actor could evade the rule'],
    starter: 'rule LoaderDownloader {\n    strings:\n        $a = "virtualalloc" nocase\n        $b = "payload.bin" nocase\n    condition:\n        all of them\n}',
    findingsPrompt: 'Matched file, indicator URL, and one evasion plus one hardening idea?',
  },
  {
    id: 'dfir-persistence', title: 'DFIR: Persistence & Execution Artifacts', course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
    level: 'Level 3', tool: 'dfir', toolLabel: 'DFIR artifact lab (simulated VM)', datasetId: 'dfir', minutes: 50,
    brief: 'Triage the artifact collection in the VM: /cases/artifacts holds persistence and browser evidence. Prove execution and persistence, and separate the legitimate scheduled task.',
    objectives: ['Read RunKey, Prefetch and ShimCache evidence', 'Prove a file ran, not just existed', 'Call out the benign artifact explicitly'],
    starter: 'ls /cases/artifacts\ncat /cases/artifacts/persistence.txt\ngrep -i rundll32 /cases/artifacts/persistence.txt',
    findingsPrompt: 'Persistence mechanism, executed file, timestamps, and which artifact is benign and why?',
  },
  {
    id: 'dfir-timeline', title: 'DFIR: Build the Intrusion Timeline', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', tool: 'dfir', toolLabel: 'DFIR artifact lab (simulated VM)', datasetId: 'dfir', minutes: 50,
    brief: 'Reconstruct the morning: browser download, document open, shell, download, persistence. Use the VM files and hash the IOC list for your report.',
    objectives: ['Order download → execution → persistence', 'Use sha256sum on evidence you cite', 'Write a timeline another analyst can follow'],
    starter: 'cat /cases/artifacts/browser.txt\ncat /cases/process-tree.txt\nsha256sum /cases/iocs.txt',
    findingsPrompt: 'Give the timeline with times, the initial access vector, and the IOCs you would block.',
  },
]

export const labById = (id: string) => ACADEMY_LABS.find((l) => l.id === id)

// ------------------------------------------------------------------
// Capstones — one practical, report-graded capstone per course
// ------------------------------------------------------------------

export interface RubricCriterion {
  id: string
  label: string
  weight: number
  guidance: string
}

export interface AcademyCapstone {
  id: string
  title: string
  course: string
  level: LabLevel
  hours: number
  brief: string
  evidence: string[]
  deliverable: string[]
  rubric: RubricCriterion[]
  passMark: number
}

const rubric = (rows: Array<[string, string, number, string]>): RubricCriterion[] =>
  rows.map(([id, label, weight, guidance]) => ({ id, label, weight, guidance }))

export const ACADEMY_CAPSTONES: AcademyCapstone[] = [
  {
    id: 'capstone-l1-shift', title: 'Capstone: First Shift Triage', course: 'SOC Analyst Level 1 — Foundations',
    level: 'Level 1', hours: 3,
    brief: 'Work a simulated shift: a password spray against svc.backup from 203.0.113.77 (one success), a finance user who opened invoice.docm, and normal morning logons. Triage, classify, escalate what matters, and write the handover.',
    evidence: ['Authentication events dataset', 'Lab VM /cases/auth.log and notes.txt', 'Process tree file'],
    deliverable: ['Executive summary', 'Timeline', 'Evidence per alert with true/false positive call', 'Escalation decision', 'Handover notes'],
    rubric: rubric([
      ['summary', 'Clear summary and severity call', 15, 'One paragraph a shift lead can act on.'],
      ['evidence', 'Evidence cited for every claim', 25, 'Accounts, IPs, hosts, counts, timestamps.'],
      ['classification', 'Correct true/false positive classification', 25, 'Spray and document chain are real; morning logons are noise.'],
      ['escalation', 'Sound escalation and containment', 20, 'Disable/reset, isolate, block — proportionate to Level 1 authority.'],
      ['handover', 'Usable handover', 15, 'Open questions and next checks named.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-l2-intrusion', title: 'Capstone: Finance Workstation Intrusion', course: 'SOC Analyst Level 2 — Investigation & Response',
    level: 'Level 2', hours: 5,
    brief: 'Own the WS-FIN-014 intrusion end to end: invoice.docm → encoded PowerShell → rundll32 persistence → certutil download → proxy POST exfiltration. Scope it, contain it, and report it.',
    evidence: ['Process creation dataset', 'Proxy dataset', 'DFIR artifact collection', 'Packet capture summary'],
    deliverable: ['Executive summary', 'Kill-chain timeline', 'Scope: hosts, users, data', 'Containment and eradication plan', 'Detection gaps and fixes'],
    rubric: rubric([
      ['timeline', 'Complete, ordered kill-chain timeline', 25, 'Download, execution, persistence, C2/download, exfiltration.'],
      ['scope', 'Scope proven, not assumed', 20, 'Who/what else was touched, with searches named.'],
      ['containment', 'Containment and eradication', 20, 'Isolate, kill persistence, reset credentials, block IOCs.'],
      ['impact', 'Data impact assessed', 15, 'Proxy volume and destination addressed honestly.'],
      ['detection', 'Detection improvements', 20, 'Concrete rules/queries, not "monitor more".'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-l3-hunt', title: 'Capstone: Hunt and Detection Package', course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
    level: 'Level 3', hours: 6,
    brief: 'Hypothesis-led hunt for LOLBin downloads and DNS tunnelling across the simulated estate. Deliver the hunt, the forensic proof, and production-ready Sigma/YARA content with tuning notes.',
    evidence: ['Process, packet, file and artifact datasets', 'Your Sigma and YARA lab rules'],
    deliverable: ['Hypothesis and data sources', 'Hunt queries and results', 'Forensic findings', 'Detection package with false-positive analysis', 'Residual risk'],
    rubric: rubric([
      ['hypothesis', 'Testable hypothesis and coverage', 15, 'What would prove or refute it, where you looked.'],
      ['hunt', 'Hunt execution and pivots', 25, 'Queries shown, pivots followed, negatives reported.'],
      ['forensics', 'Forensic proof of execution/persistence', 20, 'Artifacts cited correctly.'],
      ['detection', 'Detection quality and tuning', 25, 'Rules match evil, spare benign, tuning explained.'],
      ['risk', 'Residual risk and next hunt', 15, 'Honest limits.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-networking', title: 'Capstone: Egress Investigation', course: 'Networking Mastery for SOC Analysts',
    level: 'Specialist', hours: 4,
    brief: 'Two egress channels from 10.20.4.31: DNS tunnelling to tunnel.example.net and cleartext HTTP POSTs to 198.51.100.77. Prove both from the capture and design the network controls.',
    evidence: ['Packet capture summary', 'Proxy dataset'],
    deliverable: ['Capture analysis with filters used', 'Channel comparison', 'Volume estimate', 'Blocking and monitoring design'],
    rubric: rubric([
      ['dns', 'DNS tunnelling proven from packets', 25, 'Names, sizes, resolver, query pattern.'],
      ['http', 'HTTP exfiltration proven', 25, 'Method, destination, sizes, cleartext risk.'],
      ['correlation', 'Host correlation across channels', 20, 'Same source, timing, likely same intrusion.'],
      ['controls', 'Network controls', 30, 'DNS egress policy, proxy enforcement, alerting thresholds.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-cloud-identity', title: 'Capstone: Cloud Identity Compromise', course: 'Cloud & Identity Security Operations',
    level: 'Specialist', hours: 4,
    brief: 'm.petrova signed in from Brazil at high risk minutes after normal German activity, then touched Exchange Online. Investigate the identity compromise and design the conditional-access response.',
    evidence: ['Cloud sign-in logs', 'Authentication events dataset'],
    deliverable: ['Identity timeline', 'Compromise assessment', 'Immediate containment', 'Conditional access and MFA policy design', 'Hunt for related abuse'],
    rubric: rubric([
      ['timeline', 'Identity timeline', 20, 'Normal vs anomalous sign-ins separated.'],
      ['assessment', 'Compromise assessment', 25, 'Impossible travel, risk level, app access weighed.'],
      ['containment', 'Containment', 25, 'Revoke sessions, reset, re-register MFA, check rules/forwarding.'],
      ['policy', 'Preventive policy design', 30, 'Risk-based CA, compliant device, legacy auth blocked.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-detection', title: 'Capstone: Detection-as-Code Rule Pack', course: 'Detection Engineering & Threat Content',
    level: 'Specialist', hours: 5,
    brief: 'Ship a small rule pack for this intrusion pattern: encoded PowerShell, certutil download, Office-spawns-shell, DNS tunnelling. Each rule needs tests against the simulated datasets and a tuning plan.',
    evidence: ['Process and packet datasets', 'Sigma/YARA labs'],
    deliverable: ['Rule pack (Sigma/YARA/SPL/KQL)', 'Test evidence: true and false positives', 'Severity and triage guidance per rule', 'Tuning and lifecycle plan'],
    rubric: rubric([
      ['coverage', 'Coverage of the intrusion pattern', 25, 'At least three stages detected.'],
      ['precision', 'Precision proven by tests', 30, 'Benign build script and normal DNS spared, shown.'],
      ['triage', 'Analyst triage guidance', 20, 'What Level 1 does in the first ten minutes.'],
      ['lifecycle', 'Tuning and lifecycle', 25, 'Ownership, review cadence, drift checks.'],
    ]),
    passMark: 70,
  },
  {
    id: 'capstone-cti', title: 'Capstone: Threat Actor Profile', course: 'Cyber Threat Intelligence Analyst',
    level: 'Specialist', hours: 4,
    brief: 'Profile the actor behind the simulated intrusion from observed TTPs only: invoice lure, encoded PowerShell, rundll32 persistence, certutil download, DNS tunnelling, proxy exfiltration. Separate observation from inference.',
    evidence: ['All lab datasets', 'IOC list in the lab VM'],
    deliverable: ['Executive summary', 'Observed TTPs mapped to ATT&CK', 'Indicators with confidence and expiry', 'Inference vs observation', 'Collection requirements'],
    rubric: rubric([
      ['ttps', 'TTPs mapped accurately', 30, 'Techniques named from evidence, not guessed.'],
      ['indicators', 'Indicators handled professionally', 25, 'Confidence, expiry, blocking value.'],
      ['inference', 'Observation vs inference separated', 25, 'No attribution beyond the evidence.'],
      ['collection', 'Collection requirements', 20, 'What to collect next and why.'],
    ]),
    passMark: 70,
  },
]

export const capstoneById = (id: string) => ACADEMY_CAPSTONES.find((c) => c.id === id)

// ------------------------------------------------------------------
// Syllabus weights, lab hours and certification mapping.
// "Aligned practice" means the skills overlap the named exam's
// published objectives; BlueTeamDeck is not the exam vendor and
// passing here does not award any external certification.
// ------------------------------------------------------------------

export interface SyllabusRow {
  course: string
  level: LabLevel
  lessonWeight: number
  labWeight: number
  capstoneWeight: number
  examWeight: number
  labHours: number
  capstoneHours: number
  certMapping: string[]
}

export const SYLLABUS: SyllabusRow[] = [
  { course: 'SOC Analyst Level 1 — Foundations', level: 'Level 1', lessonWeight: 40, labWeight: 30, capstoneWeight: 10, examWeight: 20, labHours: 6, capstoneHours: 3, certMapping: ['CompTIA Security+ (aligned practice)', 'CompTIA CySA+ foundations (aligned practice)'] },
  { course: 'SOC Analyst Level 2 — Investigation & Response', level: 'Level 2', lessonWeight: 35, labWeight: 35, capstoneWeight: 15, examWeight: 15, labHours: 10, capstoneHours: 5, certMapping: ['CompTIA CySA+ (aligned practice)', 'Microsoft SC-200 (aligned practice)'] },
  { course: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering', level: 'Level 3', lessonWeight: 30, labWeight: 35, capstoneWeight: 20, examWeight: 15, labHours: 12, capstoneHours: 6, certMapping: ['GIAC GCIA/GCIH skills (aligned practice)', 'CompTIA CASP+ security operations (aligned practice)'] },
  { course: 'Networking Mastery for SOC Analysts', level: 'Specialist', lessonWeight: 35, labWeight: 40, capstoneWeight: 10, examWeight: 15, labHours: 8, capstoneHours: 4, certMapping: ['CompTIA Network+ security (aligned practice)', 'GIAC GCIA skills (aligned practice)'] },
  { course: 'Cloud & Identity Security Operations', level: 'Specialist', lessonWeight: 35, labWeight: 35, capstoneWeight: 15, examWeight: 15, labHours: 8, capstoneHours: 4, certMapping: ['Microsoft SC-200 (aligned practice)', 'Microsoft SC-300 identity (aligned practice)'] },
  { course: 'Detection Engineering & Threat Content', level: 'Specialist', lessonWeight: 30, labWeight: 40, capstoneWeight: 20, examWeight: 10, labHours: 10, capstoneHours: 5, certMapping: ['CompTIA CySA+ detection (aligned practice)', 'Splunk Core Certified Power User skills (aligned practice)'] },
  { course: 'Cyber Threat Intelligence Analyst', level: 'Specialist', lessonWeight: 40, labWeight: 30, capstoneWeight: 20, examWeight: 10, labHours: 6, capstoneHours: 4, certMapping: ['CompTIA CySA+ threat intelligence (aligned practice)', 'GIAC GCTI skills (aligned practice)'] },
]

export const LAB_TOTALS = {
  labs: ACADEMY_LABS.length,
  capstones: ACADEMY_CAPSTONES.length,
  labMinutes: ACADEMY_LABS.reduce((s, l) => s + l.minutes, 0),
  capstoneHours: ACADEMY_CAPSTONES.reduce((s, c) => s + c.hours, 0),
}
