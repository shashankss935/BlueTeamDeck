// ============================================================
// BlueTeamDeck SOC Academy — Market Certification Benchmarks
// Client-safe reference data mapping all 7 BlueTeamDeck tracks
// and certification exams to verified 2026/2027 industry benchmarks:
//   • Microsoft SC-200 (Oct 2026 3-domain blueprint; standards register verified 2026-12-31)
//   • TryHackMe SAL1 (24h · 80 MCQ + 2 SOC sim) & SAL2 (72h · 12 NCC Group scenarios)
//   • Centri (formerly Security Blue Team, June 2026) BTL1 (24h) & BTL2 (72h + report) & CDEA
//   • Hack The Box CDSA (7-day practical, 0 MCQs, commercial report)
//   • CompTIA CySA+ (CS0-004) & Security+ SY0-801 (V8; SY0-701 until 11 Jun 2027) — register verified 2026-12-31
//   • GIAC GSEC / GCIH / GCFA / GCIA / GCDA / GCTI
//
// Zero exam answers or grading keys live here — safe to import in
// client components (LessonStudio, ExamCenter, Course Catalog).
// ============================================================

export interface BenchmarkDomain {
  name: string
  weight: string
  focus: string
}

export interface TrackSyllabusHours {
  /** Estimated reading + worked-example hours matching current 214-lesson minutes. */
  theoryHours: number
  /** Hands-on lab hours (VM labs + forensic artifact packs + capstone + drills). */
  labHours: number
  /** Practice papers, PBQ rehearsal, and debrief review hours. */
  examPrepHours: number
  /** Total recommended study budget (theory + labs + exam prep). */
  totalHours: number
  /** Exact count of VM-like executable labs mapped to this course in academy-labs/catalog. */
  vmLabCount: number
  /** Exact count of server-graded forensic artifact packs mapped to this course. */
  artifactPackCount: number
  /** Exact count of graded tasks across those artifact packs. */
  artifactTaskCount: number
  /** Exact count of report-graded practical capstones mapped to this course. */
  capstoneCount: number
  /** Plain-language breakdown of hands-on lab time (names only, no module numbers). */
  labBreakdown: string
}

export interface TrackExamPoolSpec {
  mcqPool: number
  pbqPool: number
  overlap: '0%'
}

export interface CertCheatItem {
  key: string
  value: string
}

export interface PracticalExamSpec {
  cert: string
  format: string
  tools: string[]
}

export interface TrackBenchmark {
  trackCode: string
  examId: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'
  primaryEquivalents: string[]
  blueprintDate: string
  examPool: TrackExamPoolSpec
  syllabusHours: TrackSyllabusHours
  domains: BenchmarkDomain[]
  practicalParity: PracticalExamSpec[]
  examTraps: string[]
  cheatSheet: CertCheatItem[]
  reportRubric: string[]
  studyMethod: string
}

/** Parse a domain weight like "32%" into a finite integer percentage (0 if unparseable). */
export function parseDomainWeight(weight: string): number {
  const m = /(\d+(?:\.\d+)?)\s*%/.exec(weight)
  return m ? Number(m[1]) : 0
}

/** Compute allocated syllabus hours for one domain from the track total budget. */
export function domainAllocatedHours(totalHours: number, weight: string): number {
  const pct = parseDomainWeight(weight)
  return Math.round(((totalHours * pct) / 100) * 10) / 10
}

export const CERT_BENCHMARKS: TrackBenchmark[] = [
  {
    trackCode: 'SOC-101',
    examId: 'easy',
    primaryEquivalents: [
      'TryHackMe SAL1',
      'Centri BTL1',
      'CompTIA Security+ (SY0-801)',
      'Microsoft SC-200 (D2 Foundations)',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 220, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 11.0,
      labHours: 16.5,
      examPrepHours: 4.0,
      totalHours: 31.5,
      vmLabCount: 12,
      artifactPackCount: 1,
      artifactTaskCount: 5,
      capstoneCount: 1,
      labBreakdown: 'Terminal Log Triage & Splunk Password Spray VM labs (3h) + Phishing Artifact Pack (1h) + Shift Queue drills (4h) + First Shift Triage timed capstone gate (4h)',
    },
    domains: [
      { name: 'Threats, Attacks & Phishing', weight: '26%', focus: 'ClickFix, quishing, BEC, AiTM, infostealers, email auth (SPF/DKIM/DMARC), phishing artifact extraction & campaign clustering' },
      { name: 'Telemetry, Logs & SIEM Triage', weight: '30%', focus: 'Windows Security/System/PowerShell channels, Sysmon basics, Splunk & Sentinel KQL, ELK/Kibana basics, DNS/proxy/HTTP logs' },
      { name: 'SOC Ops, GRC & Vulnerability Basics', weight: '26%', focus: 'NIST SP 800-61 Rev. 3, TLP 2.0, GRC & breach duties, vulnerability language (CVSS vector vs exposure), escalation & case reports' },
      { name: 'Security+ Crypto, Zero Trust & Net/OS', weight: '18%', focus: 'PKI/certificates, hashing vs encryption, Zero Trust boundaries, TCP/UDP ports, Wireshark packet reads, DNS/DoH & process paths' },
    ],
    practicalParity: [
      {
        cert: 'TryHackMe SAL1',
        format: '24h self-paced · 80 MCQs (1h, 20%) + 2 live SOC Simulator scenarios (2h each, 80%) + case reports',
        tools: ['SOC Queue', 'SIEM', 'EDR', 'Case Report Editor'],
      },
      {
        cert: 'Centri BTL1',
        format: '24h fully practical · 24 task-based IR Qs · 70% silver / 90% gold · 1 free resit',
        tools: ['Splunk', 'Wireshark', 'Volatility', 'Autopsy', 'CyberChef', 'CMD/PowerShell'],
      },
    ],
    examTraps: [
      'A padlock/HTTPS certificate proves encryption in transit — NEVER legitimacy or domain trustworthiness.',
      'DMARC evaluates alignment (Return-Path or DKIM d= matches header From:), not just whether SPF/DKIM passed independently.',
      'Windows Event 4624 Type 3 is network logon (SMB/RPC/WinRM); Type 9 is NewCredentials (`runas /netonly` / Pass-the-Hash indicators); Type 10 is RemoteInteractive (RDP).',
      'Always differentiate Event 7045 (System channel — new service installed) from Event 4697 (Security channel — requires explicit audit policy).',
      'SAL1/BTL1 trap: Closing a real alert prematurely or escalating without concrete UTC timestamps, affected user/host, and evidence citations loses major report points.',
    ],
    cheatSheet: [
      { key: 'NIST SP 800-61 Rev. 3', value: 'Govern · Identify · Protect · Detect · Respond · Recover (CSF 2.0 aligned)' },
      { key: 'Defender XDR Core Tables', value: 'DeviceProcessEvents · DeviceNetworkEvents · EmailEvents · AlertEvidence' },
      { key: 'Auth Quick IDs', value: '4624 (OK) · 4625 (Fail) · 4648 (Explicit) · 4740 (Lockout) · 4720 (New User)' },
      { key: 'BTL1 / SAL1 Core Stack', value: 'Splunk · Wireshark · CyberChef · Volatility · Autopsy · Header Analysis' },
      { key: 'TLP 2.0 Levels', value: 'RED · AMBER+STRICT · AMBER · GREEN · CLEAR (WHITE is retired)' },
    ],
    reportRubric: [
      'Executive Summary: 2–3 sentences stating verdict, impact scope, and immediate containment status.',
      'UTC Timeline: Chronological events with exact source table / Event ID.',
      'Affected Entities: Users, hosts, IPs, URLs, and hashes (defanged for sharing).',
      'Evidence Citations vs Unknowns: Label OBSERVED facts separately from missing telemetry.',
    ],
    studyMethod: 'Read every artifact in order: Timestamp (UTC) → Who (user/process) → Parent/Origin → Action → Outcome → Missing evidence.',
  },
  {
    trackCode: 'SOC-201',
    examId: 'medium',
    primaryEquivalents: [
      'TryHackMe SAL2',
      'HTB CDSA',
      'Microsoft SC-200 (Respond 35–40%)',
      'CompTIA CySA+ V4 (CS0-004)',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 225, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 8.7,
      labHours: 21.1,
      examPrepHours: 5.0,
      totalHours: 34.8,
      vmLabCount: 13,
      artifactPackCount: 1,
      artifactTaskCount: 5,
      capstoneCount: 1,
      labBreakdown: 'SPL Proxy Exfil, KQL Office-Spawns-Shell & DFIR Timeline VM labs (4.5h) + AD Attack Sequence Pack (1h) + AD/vuln queue triage (4.5h) + Finance Intrusion timed capstone gate (5h)',
    },
    domains: [
      { name: 'Security Operations & AD Analysis', weight: '34%', focus: 'Multi-plane correlation, EDR/XDR timelines, Kerberoast → DCSync/delegation → ADCS ESC, Get-WinEvent/Sysmon/ETW, AI in SOC' },
      { name: 'Incident Response & Containment', weight: '24%', focus: 'AiTM/session revocation-before-reset, MDE live response, Attack Disruption, krbtgt double rotation, chain of custody' },
      { name: 'Vulnerability, Exposure & SBOM', weight: '26%', focus: 'CVSS v4.0 + EPSS + CISA KEV + Tier-0 exposure triage, authenticated scans, SBOM/transitive dependencies & container rebuilds' },
      { name: 'Reporting & Communication', weight: '16%', focus: 'SLA-pressured prioritisation, evidence vs inference vs unknowns, stakeholder-ready incident reports' },
    ],
    practicalParity: [
      {
        cert: 'TryHackMe SAL2',
        format: '72h flexible window · 100% hands-on · 12 multi-stage NCC Group scenarios across Cloud, AD, Network & Endpoint + SLA reporting',
        tools: ['SIEM', 'EDR', 'Cloud Audit', 'AD Logs', 'Stakeholder Report'],
      },
      {
        cert: 'HTB CDSA',
        format: '7-day practical (VPN/Pwnbox) · ZERO MCQs · heterogeneous network · commercial-grade incident report · 2 attempts',
        tools: ['ELK/Kibana', 'Splunk', 'Get-WinEvent', 'Sysmon/ETW', 'Suricata/Zeek'],
      },
    ],
    examTraps: [
      'SC-200 Trap: Resetting a password does NOT invalidate a stolen AiTM session cookie or refresh token — REVOKE sessions first.',
      'SC-200 Trap: Defender for Endpoint ASR rules in Audit mode only log telemetry; they do NOT block execution until switched to Block mode.',
      'Sysmon Event ID 1 ProcessId (PID) is reused across process lifetimes — always join EID 1 ↔ EID 3 on ProcessGuid.',
      'CDSA / SAL2 Trap: Dumping raw query screenshots without tying each artifact to an ATT&CK technique, business impact, and remediation step fails commercial report review.',
      'CySA+ V4 Trap: CISA KEV means known historical exploitation in the wild — pair with asset exposure + EPSS to rank remediation.',
    ],
    cheatSheet: [
      { key: 'Sysmon High-Signal IDs', value: '1 (Proc) · 3 (Net) · 6 (Driver/BYOVD) · 7 (DLL) · 8 (Inject) · 10 (LSASS) · 11 (File) · 22 (DNS)' },
      { key: 'Defender XDR / M365', value: 'DeviceFileEvents · IdentityLogonEvents · EmailUrlInfo · UrlClickEvents · CloudAppEvents' },
      { key: 'Purview / Graph Logs', value: 'Purview Audit (Unified Audit Log) · eDiscovery Content Search · MicrosoftGraphActivityLogs' },
      { key: 'ATT&CK v20 Defense Impairment', value: 'TA0005 Defense Evasion: BYOVD tool tampering, Indicator Removal T1070 (verify ids per ATT&CK release)' },
      { key: 'Windows CLI Triage', value: 'Get-WinEvent -FilterHashtable @{LogName="Security";Id=4624,4625,4688,4698,4769}' },
    ],
    reportRubric: [
      'Executive Summary (Non-Technical): What happened, business risk, blast radius, containment verdict.',
      'Per-Host / Per-Identity Timeline (UTC): Anchored across Endpoint + Identity + Network.',
      'IOC & Artifacts Table: Defanged IPs, domains, hashes, accounts, scheduled tasks, services.',
      'Actionable Remediation: Immediate containment, eradication steps, and durable detection hardening.',
    ],
    studyMethod: 'Anchor every L2 question on three independent planes (Endpoint + Identity + Network) before calling containment scope complete.',
  },
  {
    trackCode: 'SOC-301',
    examId: 'hard',
    primaryEquivalents: [
      'Centri BTL2',
      'Microsoft SC-200 (Hunt 20–25% & Manage 40–45%)',
      'HTB CDSA (Advanced DFIR)',
      'GIAC GCFA / GCDA',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 225, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 10.2,
      labHours: 26.5,
      examPrepHours: 5.5,
      totalHours: 42.2,
      vmLabCount: 14,
      artifactPackCount: 2,
      artifactTaskCount: 9,
      capstoneCount: 1,
      labBreakdown: 'YARA Webshell & DFIR Persistence VM labs (3.5h) + DFIR Host & Malware Sample Packs (2h) + Memory/MFT/USN/EVTX drills (6.5h) + Hunt & Detection Package timed capstone gate (6h)',
    },
    domains: [
      { name: 'Proactive Threat Hunting (KQL/SPL/ELK)', weight: '28%', focus: 'Hypothesis-driven hunts, Sentinel Data Lake KQL jobs, summary rule tables, MCP Server notebooks, hunting graphs' },
      { name: 'DFIR & Malware Analysis Depth', weight: '30%', focus: 'Volatility memory, NTFS MFT/USN, EVTX gaps/carving, PE static triage, dynamic sandbox config extraction, Velociraptor/Chainsaw & BYOVD' },
      { name: 'Detection Strategy & Purple Team', weight: '22%', focus: 'ATT&CK v20 DETxxxx/ANxxxx, DeTTECT & Navigator, CALDERA emulation, behavioral coverage math' },
      { name: 'Incident Command & SOC Architecture', weight: '20%', focus: 'Major-incident command, Analytics vs Data Lake retention economics, MAD vs z-score statistics, hand-marked reports' },
    ],
    practicalParity: [
      {
        cert: 'Centri BTL2',
        format: '72h practical intrusion exam + hand-marked written report · 70% pass / 90% gold',
        tools: ['Velociraptor', 'Chainsaw', 'RITA', 'YARA/yarGen', 'Sysinternals', 'CALDERA', 'DeTTECT', 'Splunk ThreatHunting'],
      },
      {
        cert: 'Microsoft SC-200 (Oct 2026 blueprint)',
        format: '~60 Qs · 100 min · pass 700/1000 · case studies, KQL, Data Lake jobs & Security Copilot',
        tools: ['Sentinel Graph', 'Data Lake KQL Jobs', 'Summary Rules', 'Sentinel MCP Notebooks', 'Defender XDR'],
      },
    ],
    examTraps: [
      'SC-200 Trap: Sentinel Near-Real-Time (NRT) analytics rules CANNOT use `join`, `union`, `_GetWatchlist()`, or lookbacks beyond short windows — use Scheduled rules for cross-table joins.',
      'SC-200 Trap: Heavy-tailed SOC metrics (bytes out, process counts per host) break mean + 4σ z-score thresholds — use median/MAD or percentile ranking.',
      'A negative hunt result without a coverage statement (planes queried, retention window, blind spots, revive trigger) is NOT defensible intelligence.',
      'In Sentinel Data Lake / summary rules, cold/auxiliary tiers save ingestion cost, while hot analytics tiers power low-latency NRT/Scheduled alerting.',
      'In Security Copilot / agentic AI workflows (incl. Sentinel MCP Server notebooks), LLM-generated summaries are unverified hypotheses — never treat confidence text as primary evidence.',
    ],
    cheatSheet: [
      { key: 'Sentinel Rule Limits', value: 'NRT: single-table, low-latency, NO join / NO watchlist · Scheduled: joins, lookback up to 14d' },
      { key: 'KQL Hunt Operators', value: 'summarize dcount() by bin(TimeGenerated, 1h) · arg_max() · make_set() · let · join kind=leftanti' },
      { key: 'Sentinel stack (Oct 2026 blueprint)', value: 'Sentinel Graph · Data Lake KQL jobs · Summary rule tables · MCP Server Notebooks · SOC Optimization' },
      { key: 'BTL2 Scale Forensics', value: 'Velociraptor VQL · Chainsaw Sigma/EVTX · Volatility3 · Amcache/SRUM/USN · Sysmon EID 6' },
    ],
    reportRubric: [
      'BTL2 Template — Executive Summary: Business-level intrusion narrative and containment posture.',
      'Indicator List: Categorized, defanged IOCs with first-seen/last-seen UTC and source sensor.',
      'Malware Analysis: Static hashes, imports/strings, YARA signatures, dynamic C2 behavior.',
      'Per-System Investigation: Root cause, persistence, lateral movement, data access, and blind-spot ledger.',
    ],
    studyMethod: 'Always pre-commit your disproof condition before running a hunt query, and verify table retention/lag before claiming "zero hits."',
  },
  {
    trackCode: 'NET-401',
    examId: 'wire',
    primaryEquivalents: [
      'HTB CDSA (NTA Domain)',
      'Centri BTL1 / BTL2 (Network)',
      'GIAC GCIA',
      'Wireshark WCNA',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 220, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 8.8,
      labHours: 17.2,
      examPrepHours: 4.5,
      totalHours: 30.5,
      vmLabCount: 11,
      artifactPackCount: 1,
      artifactTaskCount: 5,
      capstoneCount: 1,
      labBreakdown: 'Wireshark/tshark DNS Tunnelling & Cleartext POST VM labs (3.5h) + PCAP Reconstruction Pack (1h) + Beacon drills (3.5h) + Egress Investigation timed capstone gate (4.5h)',
    },
    domains: [
      { name: 'Packet & Protocol Forensics', weight: '30%', focus: 'Wireshark BPF vs display filters, tshark session reconstruction, TCP/HTTP/SMB/Kerberos/LDAP, PCAP carving, drop counters & clock skew' },
      { name: 'Encrypted Traffic & Modern C2', weight: '25%', focus: 'JA4+ fingerprinting, RITA beacon quantification, DNS tunnelling metrics, TLS exfiltration, HTTP/3 & QUIC (quic.log), DoH/DoT' },
      { name: 'Visibility, Taps & Flow Analytics', weight: '25%', focus: 'SPAN oversubscription, asymmetric routing, 1:1 NetFlow vs 1:100 sampling, IPv6 dual-stack' },
      { name: 'IDS/IPS & Network Architecture', weight: '20%', focus: 'Suricata/Snort/Zeek signatures, ZTNA/SASE decision logs, lateral-movement reconstruction' },
    ],
    practicalParity: [
      {
        cert: 'HTB CDSA (NTA)',
        format: 'Packet & flow reconstruction across segmented AD networks with Suricata/Snort/Zeek',
        tools: ['Wireshark', 'Zeek', 'Suricata', 'Snort', 'tshark', 'Arkime/Brim'],
      },
      {
        cert: 'Centri BTL2 (Network)',
        format: 'Long-tail C2 beaconing & PCAP correlation alongside host timelines',
        tools: ['RITA', 'Wireshark', 'Zeek', 'Empire C2 analysis'],
      },
    ],
    examTraps: [
      'A core SPAN port NEVER sees same-VLAN east-west traffic — switched frames never cross the monitored routed uplink.',
      '1:100 sampled NetFlow silently drops low-and-slow 48-byte beacon intervals — collect 1:1 flow metadata for beacon/CoV analysis.',
      'Capture filters (BPF) permanently discard packets before disk write; display filters only filter what is rendered in Wireshark.',
      'In dual-stack estates, blocking only an IPv4 indicator leaves IPv6 open via Happy Eyeballs fallback — verify both rule sets.',
      'For TLS/QUIC traffic, HTTP content-match IDS signatures cannot inspect ciphertext — rely on pre-encryption handshakes, JA4+, SNI, flow shape, and `quic.log`.',
    ],
    cheatSheet: [
      { key: 'Zeek Core Logs', value: 'conn.log · dns.log · ssl.log · http.log · smb_files.log · kerberos.log · quic.log' },
      { key: 'Wireshark First 4 Views', value: 'Conversations · Endpoints · Protocol Hierarchy · Expert Info' },
      { key: 'JA4 Format', value: 't13d1516h2_... → TLS v1.3 · SNI present (d) · 15 ciphers · 16 exts · ALPN h2' },
      { key: 'Kerberos / SMB Pivot', value: 'TGS-REQ bursts (RC4 0x17) → Kerberoasting · KDC_ERR_S_PRINCIPAL_UNKNOWN → NTLM fallback' },
    ],
    reportRubric: [
      'Capture Scope & Sensor Seat: Document SPAN/tap location, BPF filter, UTC skew, and blind spots (same-VLAN / split-tunnel).',
      'Flow Summary Table: src/dst IP, port/proto, bytes out/in, duration, JA4+/SNI, beacon CoV score.',
      'Wire-to-Host Join: Correlate Zeek `uid` / 5-tuple to endpoint PID (`ProcessGuid`) and identity logon.',
    ],
    studyMethod: 'Follow the packet physically: switch → router → asymmetric path → TLS termination → sensor seat before accusing logs of missing data.',
  },
  {
    trackCode: 'CLOUD-401',
    examId: 'cloud',
    primaryEquivalents: [
      'Microsoft SC-200 (Jan 2027 Cloud)',
      'TryHackMe SAL2 (Cloud Scenarios)',
      'AWS Security Specialty (SCS-C02)',
      'Microsoft SC-300 (Identity)',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 220, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 7.0,
      labHours: 20.3,
      examPrepHours: 5.0,
      totalHours: 32.3,
      vmLabCount: 12,
      artifactPackCount: 1,
      artifactTaskCount: 5,
      capstoneCount: 1,
      labBreakdown: 'KQL Impossible Travel VM lab (1.5h) + SC-200 Case Artifact Pack (1h) + Sentinel/Defender XDR/KQL table hunting drills (6.5h) + Cloud Identity Compromise timed capstone gate (5h)',
    },
    domains: [
      { name: 'Sentinel, Defender XDR & KQL Hunting', weight: '32%', focus: 'Sentinel ingestion & Basic/Analytics tiers, NRT/Scheduled rules, automation vs Logic Apps, workbooks, Defender Endpoint/Office/Identity & KQL hunting' },
      { name: 'Entra ID, Tokens & Hybrid Identity', weight: '28%', focus: 'Device-code phishing, AiTM replay, PRT/token theft, Conditional Access report-only, PIM, revoke-before-reset & Sentinel roles' },
      { name: 'M365, Purview, AWS & GCP Planes', weight: '24%', focus: 'Purview Audit & eDiscovery, OAuth consent grants, Graph logs, CloudTrail/S3 data events, SCP caps, GCP Admin vs Data Access' },
      { name: 'Containers, CI/CD & Secrets', weight: '16%', focus: 'K8s exec/secrets/RBAC audit verbs, pull_request_target poisoned pipeline execution, static key sprawl' },
    ],
    practicalParity: [
      {
        cert: 'Microsoft SC-200 (Oct 2026 blueprint)',
        format: 'Defender XDR custom data collection, email notifications, Purview Audit/eDiscovery, Graph logs, AMA/DCR & Sentinel roles',
        tools: ['Entra ID', 'Defender XDR', 'Purview', 'Microsoft Graph', 'Sentinel'],
      },
      {
        cert: 'TryHackMe SAL2 (Cloud)',
        format: 'Multi-stage cloud identity & storage scenarios under SLA pressure',
        tools: ['CloudTrail', 'Entra Sign-in Logs', 'K8s Audit', 'Incident Reporting'],
      },
    ],
    examTraps: [
      'SC-200 Trap: Management-plane logs (CloudTrail management / Azure Activity) do NOT record object reads — check S3 data events / Diagnostic Settings Data Plane.',
      'GCP Admin Activity is always-on (free, 400 days); Data Access is opt-in per service and priced — zero Data Access rows on an unenrolled service proves nothing.',
      'Entra ID sign-in logs do not catch every non-human/service-principal token abuse — monitor `AADServicePrincipalSignInLogs` + `AuditLogs` app/key additions.',
      'In Conditional Access, always ship new policies in Report-only mode first and run a would-block census to catch break-glass/legacy-auth lockouts.',
      'In AWS, an IAM Allow cannot override an Organization SCP Deny — SCPs act as un-bypassable guardrails, not permission grants.',
    ],
    cheatSheet: [
      { key: 'Entra / M365 Tables', value: 'SigninLogs · AADNonInteractiveUserSignInLogs · AADServicePrincipalSignInLogs · AuditLogs · MicrosoftGraphActivityLogs' },
      { key: 'Entra Key Error Codes', value: '50126 (bad pwd) · 50074/50076 (MFA req) · 50199 (device/interrupted) · 53003 (CA blocked)' },
      { key: 'CloudTrail Tamper Set', value: 'StopLogging · DeleteTrail · UpdateTrail · PutEventSelectors (logged up to call)' },
      { key: 'Purview & Graph', value: 'Purview Unified Audit Log · eDiscovery Content search · Graph API bulk reads' },
    ],
    reportRubric: [
      'Cloud Plane Declaration: Explicitly state Identity, Management, or Data plane for every claim.',
      'Cross-Plane Actor Join: Tie Entra session / IAM role ARN to control-plane writes and data-plane reads.',
      'Revocation Order: Confirm tokens/sessions/OAuth consents revoked before credential rotation.',
    ],
    studyMethod: 'Always name the cloud plane first (Identity / Management / Data) and join the actor across identity session ↔ control-plane write ↔ data read.',
  },
  {
    trackCode: 'DET-401',
    examId: 'det',
    primaryEquivalents: [
      'Microsoft SC-200 (Manage 40–45%)',
      'Centri BTL2 / CDEA',
      'HTB CDSA (Analytics)',
      'GIAC GCDA',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 220, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 5.6,
      labHours: 17.4,
      examPrepHours: 4.0,
      totalHours: 27.0,
      vmLabCount: 12,
      artifactPackCount: 0,
      artifactTaskCount: 0,
      capstoneCount: 1,
      labBreakdown: 'Sigma Encoded PowerShell & Certutil LOLBin VM labs (3.5h) + Rule tuning & benign corpus labs (3h) + Detection-as-Code Rule Pack timed capstone gate (4.5h)',
    },
    domains: [
      { name: 'Sentinel/SIEM Rule Authoring & Limits', weight: '28%', focus: 'Scheduled vs NRT vs Fusion, Automation Rules vs Playbooks, AMA DCRs (Win/WEF/Syslog/CEF), custom log tables, Azure Policy diagnostic settings' },
      { name: 'Sigma, YARA-X & Design Patterns', weight: '24%', focus: 'Portable rule authoring, YARA/yarGen, modifiers (`contains|all`, `endswith`), benign corpus negative tests' },
      { name: 'Telemetry Internals & Schemas', weight: '24%', focus: 'ETW/eBPF, field-population audits (>95%/70–95%/<70%), schema contracts, OCSF/ASIM normalization' },
      { name: 'Efficacy, Governance & AI-Era Content', weight: '24%', focus: 'ATT&CK v20 DETxxxx/ANxxxx, DeTTECT/CALDERA, SOC optimization recommendations, aging clusters, LLM rules' },
    ],
    practicalParity: [
      {
        cert: 'Centri BTL2 & CDEA',
        format: 'Authoring YARA/Sigma rules, mapping coverage in DeTTECT & Navigator, validating via CALDERA',
        tools: ['Sigma', 'YARA/yarGen', 'DeTTECT', 'ATT&CK Navigator', 'CALDERA', 'Splunk'],
      },
      {
        cert: 'Microsoft SC-200 (Manage)',
        format: 'AMA DCRs, WEF, Syslog/CEF, custom tables, retention tiers, SOC optimization & XDR automation',
        tools: ['AMA / DCR', 'Azure Policy', 'Automation Rules', 'Logic Apps', 'Data Lake Tiers'],
      },
    ],
    examTraps: [
      'SC-200 Trap: Automation Rules run lightweight, fast triage/assignment/closure/playbook triggers inside Sentinel; Playbooks (Azure Logic Apps) call external APIs (Teams, Jira, Entra revoke).',
      'SC-200 Trap: Windows Security Events via AMA uses Data Collection Rules (DCRs) with Event Filter Sets (Basic/Common/Minimal/Custom XPath) — replacing legacy MMA. Also support WEF and Syslog/CEF via AMA.',
      'A rule whose fire-rate collapses right after an EDR agent upgrade is usually the field-rotation trap — NOT proof that attackers stopped.',
      'Every CI pipeline needs BOTH positive emission tests (variants, not just exact payload) AND negative tests against a benign corpus (backups, CI runners, scanners).',
      'Every rule exclusion requires a recall-risk statement, a named owner, and a review expiry date — never permanent silent allow-lists.',
    ],
    cheatSheet: [
      { key: 'Field Population Gate', value: '>95% ship · 70–95% scope explicitly · <70% fix pipeline upstream before alerting' },
      { key: 'Automation vs Playbook', value: 'Automation Rule: order/conditions/assign/close/trigger · Playbook: Logic App API orchestration' },
      { key: 'Rule Naming Contract', value: 'category:technique-class:variant (03:00 analyst places it in taxonomy from name alone)' },
      { key: 'Ingestion Tier Economics', value: 'Analytics tier (NRT/Scheduled alerts) · Auxiliary/Data Lake tier (KQL jobs, summary rules & compliance)' },
    ],
    reportRubric: [
      'Rule Spec Card: Hypothesis, ATT&CK v20 DET/AN ID, required data components, latency/tier cost.',
      'Validation Evidence: Positive variant hit + negative benign-corpus pass + false-positive forecast.',
      'Exclusion Register: Named owner, ticket justification, recall risk, and mandatory expiry date.',
    ],
    studyMethod: 'Test every rule against three questions: Is the field populated? Does it catch variants without hitting backups? What breaks silently when the schema shifts?',
  },
  {
    trackCode: 'CTI-401',
    examId: 'cti',
    primaryEquivalents: [
      'GIAC GCTI (Cyber Threat Intelligence)',
      'Centri BTL1 / BTL2 (TI)',
      'CREST CCTIM',
      'CySA+ V4 (Intel & Reporting)',
    ],
    blueprintDate: '2027-01',
    examPool: { mcqPool: 220, pbqPool: 24, overlap: '0%' },
    syllabusHours: {
      theoryHours: 5.9,
      labHours: 16.7,
      examPrepHours: 3.8,
      totalHours: 26.4,
      vmLabCount: 12,
      artifactPackCount: 1,
      artifactTaskCount: 4,
      capstoneCount: 1,
      labBreakdown: 'YARA Loader Downloader VM lab (1.5h) + CTI Products MISP/OpenCTI Pack (1h) + STIX graph drills (4h) + Threat Actor Profile timed capstone gate (4h)',
    },
    domains: [
      { name: 'Intel Lifecycle, PIRs & Collection', weight: '25%', focus: 'Closed-loop feedback, PIR crafting, source grading (Admiralty A1–F6), stealer-log monitoring' },
      { name: 'Infrastructure, Malware & Campaigns', weight: '25%', focus: 'Certificate/ASN/passive-DNS pivoting, intrusion vs campaign, post-takedown resurgence' },
      { name: 'Attribution, Estimative Language & Bias', weight: '20%', focus: 'Observed vs assessed vs unknown, ACH disproof, confidence calibration, LLM provenance' },
      { name: 'MISP, OpenCTI, Standards & Sharing', weight: '30%', focus: 'MISP events/sanitisation/sightings, OpenCTI knowledge graph & decay, STIX 2.1 / TAXII 2.1, TLP 2.0, Diamond Model, KEV/EPSS pairing' },
    ],
    practicalParity: [
      {
        cert: 'Centri BTL1 / BTL2 (TI)',
        format: 'Turning phishing/intrusion artifacts into MISP/STIX intelligence packages and defensive recommendations',
        tools: ['MISP', 'OpenCTI', 'STIX 2.1', 'CyberChef', 'ATT&CK Navigator'],
      },
    ],
    examTraps: [
      'A single shared IP/ASN/port or similar domain name is weak clustering evidence — shared TLS certificates, JARM/JA4+ infrastructure fingerprints, and rare registrant pivots link far stronger.',
      'Observed artifacts, assessed actor attribution (with confidence level), and explicit unknowns must NEVER be blended into one sentence.',
      'Absence of hits against a vendor IOC feed proves your estate lacked THAT snapshot of indicators — never that your estate is clean.',
      'TLP 1.0 WHITE is retired — TLP 2.0 uses RED, AMBER+STRICT, AMBER, GREEN, and CLEAR.',
      'In AI-assisted CTI pipelines, synthetic/LLM-paraphrased reporting can launder confidence across feeds — trace primary sources before grading reliability.',
    ],
    cheatSheet: [
      { key: 'STIX 2.1 Core Objects', value: 'indicator · threat-actor · intrusion-set · malware · campaign · relationship · sighting' },
      { key: 'TLP 2.0 Sharing', value: 'RED (named only) · AMBER+STRICT (org only) · AMBER (org+clients) · GREEN (community) · CLEAR (public)' },
      { key: 'Diamond Model Vertices', value: 'Adversary · Capability · Infrastructure · Victim (+ meta-features: timestamp, phase, result)' },
      { key: 'Attribution Rigor', value: 'Observed (facts in telemetry) · Assessed (hypothesis + confidence) · Unknown (stated gaps)' },
    ],
    reportRubric: [
      'BLUF (Bottom Line Up Front): Impact, Admiralty/confidence grade, and one specific defender decision.',
      'Three-Bucket Separation: Observed facts · Assessed judgment (+ confidence) · Explicit Unknowns.',
      'Operationalized Output: Defanged IOCs with `valid_until`, STIX relationships, and hunt/rule handoff.',
    ],
    studyMethod: 'Separate what you saw, what you assess (with probability + basis), and what you could NOT verify — then tie every intel brief to one defender action.',
  },
]

export function benchmarkForTrack(trackCode: string): TrackBenchmark | undefined {
  return CERT_BENCHMARKS.find((b) => b.trackCode === trackCode)
}

export function benchmarkForExam(examId: string): TrackBenchmark | undefined {
  return CERT_BENCHMARKS.find((b) => b.examId === examId)
}
