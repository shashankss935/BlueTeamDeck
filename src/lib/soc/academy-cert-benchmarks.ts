// ============================================================
// BlueTeamDeck SOC Academy — Market Certification Benchmarks
// Client-safe reference data mapping all 7 BlueTeamDeck tracks
// and certification exams to late-2026 industry certifications:
//   • Microsoft SC-200 (April 16 / October 21, 2026 3-domain blueprint)
//   • CompTIA CySA+ V4 (CS0-004, launched June 23, 2026)
//   • CompTIA Security+ (SY0-701)
//   • SBT BTL1 / BTL2 · GIAC GSEC / GCIH / GCFA / GCIA / GCTI
//
// Zero exam answers or grading keys live here — safe to import in
// client components (LessonStudio, ExamCenter, Course Catalog).
// ============================================================

export interface BenchmarkDomain {
  name: string
  weight: string
  focus: string
}

export interface CertCheatItem {
  key: string
  value: string
}

export interface TrackBenchmark {
  trackCode: string
  examId: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'
  primaryEquivalents: string[]
  blueprintDate: string
  domains: BenchmarkDomain[]
  examTraps: string[]
  cheatSheet: CertCheatItem[]
  studyMethod: string
}

export const CERT_BENCHMARKS: TrackBenchmark[] = [
  {
    trackCode: 'SOC-101',
    examId: 'easy',
    primaryEquivalents: ['CompTIA Security+ (SY0-701)', 'Microsoft SC-200 (D2 Foundations)', 'SBT BTL1 (Core)'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Threats, Attacks & Phishing', weight: '28%', focus: 'ClickFix, quishing, BEC, AiTM, infostealers, email auth (SPF/DKIM/DMARC)' },
      { name: 'Telemetry, Logs & SIEM Triage', weight: '32%', focus: 'Windows Security/System/PowerShell channels, Sysmon basics, DNS/proxy/HTTP logs, KQL/SPL basics' },
      { name: 'SOC Operations & Incident Response', weight: '25%', focus: 'NIST SP 800-61 Rev. 3 functions, TLP 2.0, containment authority, ticket & handover craft' },
      { name: 'Networking & OS Foundations', weight: '15%', focus: 'TCP/UDP ports, client-server flows, HTTP/DNS/DoH, process paths & permissions' },
    ],
    examTraps: [
      'A padlock/HTTPS certificate proves encryption in transit — NEVER legitimacy or domain trustworthiness.',
      'DMARC evaluates alignment (Return-Path or DKIM d= matches header From:), not just whether SPF/DKIM passed independently.',
      'Windows Event 4624 Type 3 is network logon (SMB/RPC/WinRM); Type 9 is NewCredentials (`runas /netonly` / Pass-the-Hash indicators); Type 10 is RemoteInteractive (RDP).',
      'Always differentiate Event 7045 (System channel — new service installed) from Event 4697 (Security channel — requires explicit audit policy).',
      'A single failed login is noise; a burst across many accounts from one source with one password is a password spray.',
    ],
    cheatSheet: [
      { key: 'NIST SP 800-61 Rev. 3', value: 'Govern · Identify · Protect · Detect · Respond · Recover (CSF 2.0 aligned)' },
      { key: 'Defender XDR Core Tables', value: 'DeviceProcessEvents · DeviceNetworkEvents · EmailEvents · AlertEvidence' },
      { key: 'Auth Quick IDs', value: '4624 (OK) · 4625 (Fail) · 4648 (Explicit) · 4740 (Lockout) · 4720 (New User)' },
      { key: 'TLP 2.0 Levels', value: 'RED · AMBER+STRICT · AMBER · GREEN · CLEAR (WHITE is retired)' },
    ],
    studyMethod: 'Read every artifact in order: Timestamp (UTC) → Who (user/process) → Parent/Origin → Action → Outcome → Missing evidence.',
  },
  {
    trackCode: 'SOC-201',
    examId: 'medium',
    primaryEquivalents: ['CompTIA CySA+ V4 (CS0-004)', 'Microsoft SC-200 (Respond 35–40%)', 'GIAC GCIH'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Security Operations & Analysis', weight: '34%', focus: 'Multi-plane correlation, EDR/XDR timelines, AI in SOC (CySA+ V4 Obj 1.6), ZTNA/SASE' },
      { name: 'Incident Response & Containment', weight: '24%', focus: 'AiTM/session revocation-before-reset, MDE live response, Attack Disruption, chain of custody' },
      { name: 'Vulnerability & Risk Prioritization', weight: '26%', focus: 'CVSS v4.0 + EPSS + CISA KEV + SBOM exposure triage, compensating controls' },
      { name: 'Reporting & Communication', weight: '16%', focus: 'Evidence vs inference vs unknowns, stakeholder scoping, post-incident metrics' },
    ],
    examTraps: [
      'SC-200 Trap: Resetting a password does NOT invalidate a stolen AiTM session cookie or refresh token — REVOKE sessions first.',
      'SC-200 Trap: Defender for Endpoint ASR rules in Audit mode only log telemetry; they do NOT block execution until switched to Block mode.',
      'Sysmon Event ID 1 ProcessId (PID) is reused across process lifetimes — always join EID 1 ↔ EID 3 on ProcessGuid.',
      'Sysmon Event ID 10 (ProcessAccess) to lsass.exe with 0x1010/0x1410 is a strong lead, not proof by itself — inspect SourceImage, CallTrace, and signer.',
      'CySA+ V4 Trap: CISA KEV means known to have been exploited historically in the wild — pair with asset exposure + EPSS to rank remediation.',
    ],
    cheatSheet: [
      { key: 'Sysmon High-Signal IDs', value: '1 (Proc) · 3 (Net) · 6 (Driver/BYOVD) · 7 (DLL) · 8 (Inject) · 10 (LSASS) · 11 (File) · 22 (DNS)' },
      { key: 'Defender XDR / M365', value: 'DeviceFileEvents · IdentityLogonEvents · EmailUrlInfo · UrlClickEvents · CloudAppEvents' },
      { key: 'Purview / M365 Audit', value: 'Purview Audit (Unified Audit Log) · eDiscovery · Microsoft Graph activity logs' },
      { key: 'ATT&CK v20 Defense Evasion', value: 'Defense Impairment (TA0112): BYOVD T1685, Indicator Removal T1070 (T1562 retired)' },
    ],
    studyMethod: 'Anchor every L2 question on three independent planes (Endpoint + Identity + Network) before calling containment scope complete.',
  },
  {
    trackCode: 'SOC-301',
    examId: 'hard',
    primaryEquivalents: ['Microsoft SC-200 (Hunt 20–25% & Manage 40–45%)', 'SBT BTL2', 'GIAC GCFA / GCDA'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Proactive Threat Hunting (KQL/SPL)', weight: '30%', focus: 'Hypothesis-driven hunts, Sentinel Data Lake KQL jobs, summary rule tables, notebooks, hunting graphs' },
      { name: 'Advanced Forensics & Campaign Tracking', weight: '25%', focus: 'Memory/disk/timeline gaps, BYOVD blind windows, infostealer-to-ransomware pipelines' },
      { name: 'Detection Strategy & Purple Team', weight: '25%', focus: 'ATT&CK v20.2 DETxxxx/ANxxxx, atomic variant validation, behavioral coverage math' },
      { name: 'Incident Command & SOC Architecture', weight: '20%', focus: 'Major-incident coordination, retention/tier economics, statistical hunting (MAD vs z-score)' },
    ],
    examTraps: [
      'SC-200 Trap: Sentinel Near-Real-Time (NRT) analytics rules CANNOT use `join`, `union`, `_GetWatchlist()`, or lookbacks beyond short windows — use Scheduled rules for cross-table joins.',
      'SC-200 Trap: Heavy-tailed SOC metrics (bytes out, process counts per host) break mean + 4σ z-score thresholds — use median/MAD or percentile ranking.',
      'A negative hunt result without a coverage statement (planes queried, retention window, blind spots, revive trigger) is NOT defensible intelligence.',
      'In Sentinel Data Lake / summary rules, cold/auxiliary tiers save ingestion cost, while hot analytics tiers power low-latency NRT/Scheduled alerting.',
      'In Security Copilot / agentic AI workflows, LLM-generated summaries are unverified hypotheses — never treat confidence text as primary evidence.',
    ],
    cheatSheet: [
      { key: 'Sentinel Rule Limits', value: 'NRT: single-table, low-latency, NO join / NO watchlist · Scheduled: joins, lookback up to 14d' },
      { key: 'KQL Hunt Operators', value: 'summarize dcount() by bin(TimeGenerated, 1h) · arg_max() · make_set() · let · join kind=leftanti' },
      { key: '2026 Sentinel Features', value: 'Sentinel Graph (blast radius) · Data Lake KQL jobs · Summary rule tables · Hunting Notebooks' },
      { key: 'Memory / Blind Window', value: '7045/4697 + Sysmon 6 (driver) + Amcache/SRUM/USN + DC 4624/4769/4662 + NetFlow' },
    ],
    studyMethod: 'Always pre-commit your disproof condition before running a hunt query, and verify the table retention/lag before claiming "zero hits."',
  },
  {
    trackCode: 'NET-401',
    examId: 'wire',
    primaryEquivalents: ['GIAC GCIA (Network Traffic Analysis)', 'Wireshark WCNA', 'SC-200 Network/DNS Hunting'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Packet & Protocol Forensics', weight: '30%', focus: 'Wireshark BPF vs display filters, TCP/HTTP/SMB/Kerberos/LDAP, PCAP carving, clock skew' },
      { name: 'Encrypted Traffic & Modern C2', weight: '25%', focus: 'JA4+ fingerprinting, HTTP/3 & QUIC (quic.log/CID migration), DoH/DoT, SaaS-fronted beacons' },
      { name: 'Visibility, Taps & Flow Analytics', weight: '25%', focus: 'SPAN oversubscription, asymmetric routing, 1:1 NetFlow vs 1:100 sampling, IPv6 dual-stack' },
      { name: 'IDS/IPS & Network Architecture', weight: '20%', focus: 'Suricata/Zeek signatures, ZTNA/SASE decision logs, lateral-movement reconstruction' },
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
    studyMethod: 'Follow the packet physically: switch → router → asymmetric path → TLS termination → sensor seat before accusing logs of missing data.',
  },
  {
    trackCode: 'CLOUD-401',
    examId: 'cloud',
    primaryEquivalents: ['Microsoft SC-200 (Manage & Respond Cloud)', 'AWS Security Specialty (SCS-C02)', 'Microsoft SC-300 (Identity)'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Entra ID, Tokens & Hybrid Identity', weight: '32%', focus: 'Device-code phishing, AiTM replay, PRT/token theft, Conditional Access report-only, PIM' },
      { name: 'M365, Purview & SaaS Supply Chain', weight: '25%', focus: 'Unified Audit Log, eDiscovery, OAuth consent grants, autonomous AI-agent apps, Graph logs' },
      { name: 'AWS & GCP Control/Data Planes', weight: '25%', focus: 'CloudTrail verb sequence, SCP caps, S3 data events, GCP Admin Activity vs Data Access opt-in' },
      { name: 'Containers, CI/CD & Secrets', weight: '18%', focus: 'K8s exec/secrets/RBAC audit verbs, pull_request_target PPE (T1677), static key sprawl' },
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
      { key: 'K8s Action Audit Verbs', value: 'pods/exec create · secrets get/list · roles/rolebindings create · namespace label edits' },
    ],
    studyMethod: 'Always name the cloud plane first (Identity / Management / Data) and join the actor across identity session ↔ control-plane write ↔ data read.',
  },
  {
    trackCode: 'DET-401',
    examId: 'det',
    primaryEquivalents: ['Microsoft SC-200 (Manage 40–45%)', 'GIAC GCDA', 'Sigma / Detection-as-Code Benchmark'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Sentinel/SIEM Rule Authoring & Limits', weight: '28%', focus: 'Scheduled vs NRT vs Fusion, Automation Rules vs Playbooks, AMA Event Filter Sets / DCRs' },
      { name: 'Sigma, YARA-X & Design Patterns', weight: '24%', focus: 'Portable rule authoring, modifiers (`contains|all`, `endswith`), benign corpus negative tests' },
      { name: 'Telemetry Internals & Schemas', weight: '24%', focus: 'ETW/eBPF, field-population audits (>95%/70–95%/<70%), schema contracts, normalization (OCSF/ASIM)' },
      { name: 'Efficacy, Governance & AI-Era Content', weight: '24%', focus: 'ATT&CK v20.2 DETxxxx/ANxxxx, aging clusters, exclusion expiry, prompt-injection/LLM rules' },
    ],
    examTraps: [
      'SC-200 Trap: Automation Rules run lightweight, fast triage/assignment/closure/playbook triggers inside Sentinel; Playbooks (Azure Logic Apps) call external APIs (Teams, Jira, Entra revoke).',
      'SC-200 Trap: Windows Security Events via AMA uses Data Collection Rules (DCRs) with Event Filter Sets (Basic/Common/Minimal/Custom XPath) — replacing legacy MMA.',
      'A rule whose fire-rate collapses right after an EDR agent upgrade is usually the field-rotation trap — NOT proof that attackers stopped.',
      'Every CI pipeline needs BOTH positive emission tests (variants, not just exact payload) AND negative tests against a benign corpus (backups, CI runners, scanners).',
      'Every rule exclusion requires a recall-risk statement, a named owner, and a review expiry date — never permanent silent allow-lists.',
    ],
    cheatSheet: [
      { key: 'Field Population Gate', value: '>95% ship · 70–95% scope explicitly · <70% fix pipeline upstream before alerting' },
      { key: 'Automation vs Playbook', value: 'Automation Rule: order/conditions/assign/close/trigger · Playbook: Logic App API orchestration' },
      { key: 'Rule Naming Contract', value: 'category:technique-class:variant (03:00 analyst places it in taxonomy from name alone)' },
      { key: 'Data Ingestion Economics', value: 'Analytics tier (NRT/Scheduled alerts) · Auxiliary/Data Lake tier (KQL jobs & compliance)' },
    ],
    studyMethod: 'Test every rule against three questions: Is the field populated? Does it catch variants without hitting backups? What breaks silently when the schema shifts?',
  },
  {
    trackCode: 'CTI-401',
    examId: 'cti',
    primaryEquivalents: ['GIAC GCTI (Cyber Threat Intelligence)', 'CREST CCTIM', 'CySA+ V4 (Intel & Reporting)'],
    blueprintDate: '2026-10',
    domains: [
      { name: 'Intel Lifecycle, PIRs & Collection', weight: '25%', focus: 'Closed-loop feedback, PIR crafting, source grading (Admiralty A1–F6), stealer-log monitoring' },
      { name: 'Infrastructure, Malware & Campaigns', weight: '25%', focus: 'Certificate/ASN/passive-DNS pivoting, intrusion vs campaign, post-takedown resurgence' },
      { name: 'Attribution, Estimative Language & Bias', weight: '20%', focus: 'Observed vs assessed vs unknown, ACH disproof, confidence calibration, LLM provenance' },
      { name: 'Standards, Deception & Operationalization', weight: '30%', focus: 'STIX 2.1 / TAXII 2.1, TLP 2.0, Diamond Model, honeytoken tripwires, KEV/EPSS pairing' },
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
    studyMethod: 'Separate what you saw, what you assess (with probability + basis), and what you could NOT verify — then tie every intel brief to one defender action.',
  },
]

export function benchmarkForTrack(trackCode: string): TrackBenchmark | undefined {
  return CERT_BENCHMARKS.find((b) => b.trackCode === trackCode)
}

export function benchmarkForExam(examId: string): TrackBenchmark | undefined {
  return CERT_BENCHMARKS.find((b) => b.examId === examId)
}
