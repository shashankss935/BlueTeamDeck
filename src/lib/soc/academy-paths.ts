// ============================================================
// CyberRange SOC — Academy 3.0 Career Learning Paths
//
// Role-first study plans: pick the job you want, follow the
// ordered milestones. Every step references a REAL platform
// asset — a course code, an exam id, or a practice view — so
// progress is computed from actual completion state, never
// self-reported. No invented salaries, no fake titles.
//
// Progress model (client-safe — reads courseStatus + exam
// metadata only, never question banks):
//   course step   → courseStatus(track).complete / .pct
//   exam step     → examPassed(id) / best-vs-passMark
//   practice step → optional drill station, no completion state
// ============================================================

import type { ExamId } from './academy-exam-registry'

export type PathStepKind = 'course' | 'exam' | 'practice'

export interface PathStep {
  kind: PathStepKind
  /** course code ('SOC-101') for course steps; exam id ('easy') for exam steps */
  ref?: string
  label: string
  detail: string
  /** practice steps only: the SPA view this station deep-links to */
  view?: 'interview' | 'training' | 'hunt' | 'detections' | 'intel' | 'mail'
  viewLabel?: string
}

export type PathAccent = 'cyan' | 'teal' | 'amber' | 'violet' | 'fuchsia' | 'emerald'

export interface CareerPath {
  id: string
  code: string
  name: string
  tagline: string
  /** who this path is for */
  audience: string
  /** the job this path aims at, in one line */
  outcome: string
  /** real job titles this maps to in the market */
  outcomeRoles: string[]
  accent: PathAccent
  skills: string[]
  /** ordered milestones — course → practice → exam */
  steps: PathStep[]
}

export const CAREER_PATHS: CareerPath[] = [
  // ---------------- 01 · SOC Analyst Tier 1 ----------------
  {
    id: 'first-soc-job',
    code: 'PATH-01',
    name: 'SOC Analyst — Tier 1',
    tagline: 'From zero to a defensible Tier 1 candidate.',
    audience: 'Career changers and graduates with no SOC experience yet — the path assumes nothing.',
    outcome: 'Walk into an L1 interview with proof: a completed course, a graded capstone shift and a certification score.',
    outcomeRoles: ['SOC Analyst — Tier 1', 'Cyber Defense Analyst (entry)', 'MSSP / MDRO Analyst'],
    accent: 'cyan',
    skills: [
      'Alert triage: prove the negative, flag the positive',
      'Reading Windows, Linux, proxy and DNS logs',
      'Phishing analysis end to end (headers, URLs, attachments)',
      'SIEM queries and EDR basics',
      'Escalation writing: facts, scope, recommended actions',
    ],
    steps: [
      {
        kind: 'course', ref: 'SOC-101',
        label: 'SOC-101 — Security Operations Fundamentals',
        detail: '42 lessons in 18 modules: security foundations (CIA, AAA, risk), SOC operations, networking, identity and Active Directory basics, OS logs, SIEM craft, the triage workflow, phishing, email authentication, web attacks, malware and ransomware, vulnerabilities, social engineering, IR, the Kill Chain and the analyst toolkit. Every module closes with a hands-on lab; the course ends with the Run-the-Queue capstone.',
      },
      {
        kind: 'practice', view: 'interview', viewLabel: 'Interview Room → L1',
        label: 'L1 Technical Screening rehearsal',
        detail: 'Run the three-round L1 panel — knowledge screen, hands-on triage lab, judgment & escalation — until the feedback is consistently at offer level. The questions follow a real company interview: basics of every domain first, depth later.',
      },
      {
        kind: 'exam', ref: 'easy',
        label: 'SOC Foundations Certification',
        detail: '220 questions (210 knowledge + 10 hands-on investigation cases with real-looking logs, email headers and alert timelines), pass at 70% overall. The L1 gate: SOC operations, networking and OS fundamentals, logs and telemetry, triage, phishing and common attacks, IR basics and the Kill Chain — plus the on-shift analyst calls an L1 must make.',
      },
    ],
  },

  // ---------------- 02 · SOC Analyst Tier 2: investigator ----------------
  {
    id: 'incident-investigator',
    code: 'PATH-02',
    name: 'SOC Analyst — Tier 2',
    tagline: 'Answer "what actually happened and how far it spread".',
    audience: 'Working L1 analysts who keep handing off escalations and want to own the investigation instead.',
    outcome: 'Scope incidents across identity, endpoint and network telemetry and drive them through the NIST lifecycle.',
    outcomeRoles: ['SOC Analyst — Tier 2', 'Incident Investigator', 'CSIRT Analyst'],
    accent: 'teal',
    skills: [
      'Investigation methodology: timeline, scope, facts vs hypotheses',
      'Windows forensics: process trees, persistence, logon types',
      'Identity attack detection: Kerberoast, DCSync, spray, AiTM',
      'Correlating endpoint, network and identity evidence',
      'Malware triage: static indicators, sandbox verdicts, IOCs',
    ],
    steps: [
      {
        kind: 'course', ref: 'SOC-201',
        label: 'SOC-201 — Incident Investigation and Analysis',
        detail: '31 lessons in 19 modules: methodology, ATT&CK, advanced Windows forensics (artifacts, anti-forensics, memory), persistence, Linux, identity attacks, query craft, correlation, malware triage, attacker tooling and infrastructure, cloud, BEC and fraud, response at scope, ransomware, insider threat and exfiltration — capped by the L2 Investigation Capstone.',
      },
      {
        kind: 'practice', view: 'training', viewLabel: 'Training Lab → IR Exercise',
        label: 'IR Exercise reps',
        detail: 'Work multi-stage incident campaigns end to end at L2 difficulty — the graded decision scripts score correlation, containment calls and reporting.',
      },
      {
        kind: 'exam', ref: 'medium',
        label: 'SOC Investigator Certification',
        detail: '225 questions (210 knowledge + 15 hands-on investigation cases: process trees, auth timelines, sandbox verdicts), pass at 70% overall. The L2 gate: investigation methodology, advanced Windows/Linux analysis, persistence, identity attacks, correlation, malware triage and IR at scope — plus actually scoping and working a case.',
      },
    ],
  },

  // ---------------- 03 · SOC Analyst Tier 3: hunt & detect ----------------
  {
    id: 'senior-hunter',
    code: 'PATH-03',
    name: 'SOC Analyst — Tier 3',
    tagline: 'Find what no rule caught; fix what every rule misses.',
    audience: 'L2 investigators ready for hypothesis-driven hunting and detection engineering ownership.',
    outcome: 'Run mature hunts, write tuned detections, and produce the reports leadership quotes.',
    outcomeRoles: ['SOC Analyst — Tier 3', 'Senior Analyst', 'Threat Hunter', 'Detection Engineer (junior)'],
    accent: 'amber',
    skills: [
      'Hunting methodology: hypotheses, PEAK loops, documented outcomes',
      'SPL and KQL at working speed',
      'Detection engineering: Sigma, tuning, ATT&CK coverage',
      'Endpoint, identity and network hunt playbooks',
      'Purple-team validation of new logic',
    ],
    steps: [
      {
        kind: 'course', ref: 'SOC-301',
        label: 'SOC-301 — Threat Hunting & Detection Engineering',
        detail: '35 lessons in 17 modules: advanced incident analysis, intel-driven hypotheses, hunting methodology, coverage mapping and hunt math, endpoint hunting, deep malware and forensics craft, identity and network hunting, cloud and container hunting, SPL/KQL, detection engineering, analytics engineering, tuning, purple teaming, SOC architecture and AI in the SOC — capped by the Hunt & Detect Capstone.',
      },
      {
        kind: 'practice', view: 'hunt', viewLabel: 'Threat Hunt view',
        label: 'Close real hunts',
        detail: 'File hunt reports from the Threat Hunt view — intel-driven, TTP-driven and anomaly-driven hypotheses each count as different fieldwork. A GAP outcome feeds the IOA detection pack.',
      },
      {
        kind: 'exam', ref: 'hard',
        label: 'SOC Specialist Certification',
        detail: '225 questions (210 knowledge + 15 hands-on investigation cases: detection reviews, hunt telemetry, query debugging), pass at 70% overall. The L3 gate: advanced incident analysis, hunting methodology, endpoint/identity/network hunting, SPL and KQL, detection engineering and tuning.',
      },
    ],
  },

  // ---------------- 04 · network forensics ----------------
  {
    id: 'network-forensics',
    code: 'PATH-04',
    name: 'Network Security Monitoring Specialist',
    tagline: 'Read the wire: packets, protocols and the stories they tell.',
    audience: 'Analysts who want network-depth: traffic analysis, C2 detection and lateral-movement evidence.',
    outcome: 'Reconstruct intrusions from the network side — packet to timeline.',
    outcomeRoles: ['Network Security Analyst', 'NDR Specialist', 'SOC Analyst (network pod)'],
    accent: 'violet',
    skills: [
      'Packet analysis: TCP behavior, TLS metadata, HTTP evidence',
      'DNS forensics: tunneling, DGAs, beacon resolution patterns',
      'Lateral-movement traffic: SMB, RDP, WinRM fingerprints',
      'Zeek/NetFlow-style metadata analysis',
      'Visibility engineering: sensor placement and blind spots',
    ],
    steps: [
      {
        kind: 'course', ref: 'NET-401',
        label: 'NET-401 — Network Security Monitoring',
        detail: '32 lessons in 16 modules: protocol behavior, packet and flow analysis, DNS and C2 traffic, lateral movement, wireless and the remote edge, packet craft and active validation, DNS privacy and deception, IDS rule craft, encrypted traffic analysis (JA3/JA4), flow analytics, NDR operations, detection and visibility engineering.',
      },
      {
        kind: 'exam', ref: 'wire',
        label: 'NET-401 Network Security Certification',
        detail: '220 questions (210 knowledge + 10 hands-on wire-investigation cases) on the actual curriculum — packet analysis, protocol behavior, DNS and C2, lateral movement, detection and incident reconstruction. Pass at 70%.',
      },
    ],
  },

  // ---------------- 05 · cloud & identity ----------------
  {
    id: 'cloud-identity',
    code: 'PATH-05',
    name: 'Cloud & Identity Specialist',
    tagline: 'Where the breaches are: tenants, tokens and trust paths.',
    audience: 'Analysts moving into M365/Azure/AWS security monitoring and identity-led detection.',
    outcome: 'Investigate cloud incidents from sign-in logs to OAuth abuse to hybrid attack paths.',
    outcomeRoles: ['Cloud Security Analyst', 'M365 / Entra ID Security Engineer', 'SOC Cloud Pod Analyst'],
    accent: 'fuchsia',
    skills: [
      'Entra ID sign-in and audit log analysis',
      'OAuth and consent abuse detection',
      'AiTM and session-token theft response',
      'M365 Unified Audit Log and BEC investigation',
      'AWS CloudTrail and hybrid identity attack paths',
    ],
    steps: [
      {
        kind: 'course', ref: 'CLOUD-401',
        label: 'CLOUD-401 — Cloud & Identity Security Operations',
        detail: '29 lessons in 12 modules: the cloud SOC model, Entra ID evidence, Identity Protection and the Defender stack, OAuth/consent abuse, AiTM and stolen sessions, M365 audit and BEC, the Azure control plane, AWS beyond CloudTrail (roles, federation), Kubernetes and containers, CI/CD pipeline attacks and secrets sprawl.',
      },
      {
        kind: 'exam', ref: 'cloud',
        label: 'CLOUD-401 Cloud & Identity Certification',
        detail: '220 questions (210 knowledge + 10 hands-on tenant-investigation cases) on the curriculum — cloud SOC model, sign-in evidence, OAuth abuse, AiTM, M365 audit and BEC, CloudTrail and hybrid paths. Pass at 70%.',
      },
    ],
  },

  // ---------------- 06 · detection engineering ----------------
  {
    id: 'detection-engineer',
    code: 'PATH-06',
    name: 'Detection Engineer',
    tagline: 'Turn TTPs into tuned, tested, honest detection logic.',
    audience: 'Senior analysts and hunters who want to own the rule pipeline from idea to validated detection.',
    outcome: 'Ship detections that survive benign traffic — documented, versioned and ATT&CK-mapped.',
    outcomeRoles: ['Detection Engineer', 'Detection & Response Engineer', 'Security Engineer (detections)'],
    accent: 'emerald',
    skills: [
      'The detection lifecycle: idea → logic → test → deploy → tune',
      'Sigma authoring and detection-as-code pipelines',
      'YARA for malware family detection',
      'Purple-team efficacy testing with Atomic-style reps',
      'Tuning without coverage loss: exclusions as engineering artifacts',
    ],
    steps: [
      {
        kind: 'course', ref: 'DET-401',
        label: 'DET-401 — Detection Engineering',
        detail: '22 lessons in 11 modules: the detection lifecycle, telemetry and coverage, query detections and sensor internals, Sigma authoring, detection-as-code, network and statistical content, data engineering and cost, YARA, purple-team efficacy testing, tuning, intel-driven content and lifecycle governance.',
      },
      {
        kind: 'practice', view: 'detections', viewLabel: 'IOA Detections view',
        label: 'Work the rule bench',
        detail: 'Review the IOA rule pack: trigger telemetry, benign lookalikes and tuning state — then close a hunt with a GAP outcome and hand it to the pack.',
      },
      {
        kind: 'exam', ref: 'det',
        label: 'DET-401 Detection Engineering Certification',
        detail: '220 questions (210 knowledge + 10 hands-on detection-review cases: rule logic, FP tuning calls, efficacy results) on the curriculum — lifecycle, coverage, Sigma, detection-as-code, YARA, purple teaming and tuning. Pass at 70%.',
      },
    ],
  },

  // ---------------- 07 · threat intelligence ----------------
  {
    id: 'threat-intel',
    code: 'PATH-07',
    name: 'Threat Intelligence Analyst',
    tagline: 'Know the adversary: campaigns, TTPs and early warning.',
    audience: 'Analysts who want to run the intelligence cycle and operationalize it for the SOC.',
    outcome: 'Turn raw reporting into prioritized requirements, detections and stakeholder briefings.',
    outcomeRoles: ['Cyber Threat Intelligence Analyst', 'CTI Specialist', 'Intel-Driven SOC Analyst'],
    accent: 'cyan',
    skills: [
      'PIRs and the intelligence lifecycle',
      'Collection planning and source evaluation (Admiralty grading)',
      'F3EAD and structured analytic techniques',
      'Actor tracking, attribution confidence and bias control',
      'STIX/TAXII/MISP/OpenCTI operationalization',
    ],
    steps: [
      {
        kind: 'course', ref: 'CTI-401',
        label: 'CTI-401 — Cyber Threat Intelligence',
        detail: '23 lessons in 11 modules: PIRs and the intelligence lifecycle, collection and source evaluation, F3EAD, actor tracking and attribution, malware and infrastructure intelligence, ransomware and fraud ecosystems, geopolitics, OSINT and dark web collection, STIX/TAXII/MISP/OpenCTI, operationalization, stakeholder products and proving CTI value.',
      },
      {
        kind: 'practice', view: 'intel', viewLabel: 'Threat Intel view',
        label: 'Run live lookups',
        detail: 'Pivot through the intel workbench — real-time IOC searches, feed triage and watchlist curation are the collection half of the cycle.',
      },
      {
        kind: 'exam', ref: 'cti',
        label: 'CTI-401 Cyber Threat Intelligence Certification',
        detail: '220 questions (210 knowledge + 10 hands-on intel-investigation cases: IOC pivoting, campaign clustering, feed grading) on the curriculum — PIRs, the intelligence lifecycle, F3EAD, attribution, STIX/TAXII/MISP and operationalization. Pass at 70%.',
      },
    ],
  },
]

export function pathById(id: string): CareerPath | undefined {
  return CAREER_PATHS.find((p) => p.id === id)
}
