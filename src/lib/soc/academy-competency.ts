// ============================================================
// BlueTeamDeck SOC Simulator — Academy competency framework + supporting
// registers (v134). Implements the blueprint's academy-wide
// items: (1) the competency matrix across L1/L2/L3/Specialist,
// (2) the primary training technology stack, (3) per-course
// entry/exit competencies + workload estimates, (4) the common
// capstone grading framework (8 dimensions + critical-failure
// conditions), (5) the three L3 professional responsibilities,
// (6) the lab-difficulty ladder including Foundation.
//
// Companion to academy-standards.ts (versions) — this file is
// the instructional model those baselines feed.
// ============================================================

/* ---------------- 1. The competency matrix ---------------- */

export type CompetencyBand = 'Perform' | 'Oversee complex' | 'Improve' | 'Specialised'

export interface CompetencyRow {
  competency: string
  /** L1 expectation */
  L1: CompetencyBand | string
  /** L2 expectation */
  L2: CompetencyBand | string
  /** L3 expectation */
  L3: CompetencyBand | string
  /** specialist-course expectation */
  Specialist: CompetencyBand | string
}

/**
 * The Academy-wide competency matrix (NIST NICE Components v2.2.0 as
 * reference vocabulary). L1→L3 is the Academy's instructional ladder;
 * NICE work roles are the professional mapping, not a promotion ladder.
 */
export const COMPETENCY_MATRIX: CompetencyRow[] = [
  { competency: 'Security monitoring', L1: 'Perform', L2: 'Oversee complex cases', L3: 'Improve monitoring', Specialist: 'Specialised visibility' },
  { competency: 'Alert triage', L1: 'Perform', L2: 'Review complex cases', L3: 'Improve workflows', Specialist: 'Domain-specific' },
  { competency: 'SIEM investigation', L1: 'Basic queries', L2: 'Advanced queries', L3: 'Advanced correlation/hunting', Specialist: 'Advanced use cases' },
  { competency: 'Incident response', L1: 'Runbook actions', L2: 'Lead investigations', L3: 'Lead major incidents', Specialist: 'Domain response' },
  { competency: 'Forensics', L1: 'Basic evidence', L2: 'Host investigation', L3: 'Advanced DFIR', Specialist: 'Domain-specific' },
  { competency: 'Threat hunting', L1: 'Basic pivots', L2: 'Investigation pivots', L3: 'Hypothesis-led hunts', Specialist: 'Specialised hunts' },
  { competency: 'Detection engineering', L1: 'Recognise rules', L2: 'Suggest improvements', L3: 'Design detection strategy', Specialist: 'Engineer production content' },
  { competency: 'Threat intelligence', L1: 'Enrich IOCs', L2: 'Use intelligence in cases', L3: 'Use intelligence to guide hunts', Specialist: 'Produce intelligence' },
]

/* ---------------- 2. Training technology stack ---------------- */

export interface TechStackRow {
  area: string
  primary: string
  /** optional extensions taught as enrichment, not core */
  extensions?: string
}

/**
 * The primary training stack: a small set of reference platforms so
 * learners build transferable skills instead of memorising vendor UIs.
 */
export const TRAINING_TECH_STACK: TechStackRow[] = [
  { area: 'SIEM', primary: 'Microsoft Sentinel and Splunk', extensions: 'Elastic' },
  { area: 'Endpoint security', primary: 'Microsoft Defender XDR', extensions: 'CrowdStrike' },
  { area: 'Network monitoring', primary: 'Wireshark, Zeek and Suricata' },
  { area: 'Windows telemetry', primary: 'Security Events and Sysmon' },
  { area: 'Linux telemetry', primary: 'auditd, auth logs and journald' },
  { area: 'Query languages', primary: 'KQL and SPL' },
  { area: 'Malware analysis', primary: 'YARA, sandboxing, static/dynamic triage' },
  { area: 'Cloud', primary: 'Microsoft Entra/Azure, Microsoft 365 and AWS', extensions: 'GCP, Okta (optional advanced extensions)' },
  { area: 'Detection engineering', primary: 'Sigma, YARA and SIEM implementations' },
  { area: 'Threat intelligence', primary: 'MISP, STIX/TAXII and OpenCTI' },
  { area: 'Automation', primary: 'PowerShell, Python, Bash and APIs' },
  { area: 'Ticketing', primary: 'Vendor-neutral case-management workflow' },
]

/* ---------------- 3. Per-course competencies + workload ---------------- */

export interface CourseCompetencyProfile {
  code: string
  title: string
  entry: string[]
  exit: string[]
  /** prerequisite for the next course in the pathway */
  next: string
  /** workload estimate in hours, beyond reading minutes */
  workload: {
    guidedLab: number
    independentInvestigation: number
    capstone: number
    certification: number
  }
}

/**
 * Entry/exit competencies and honest workload estimates per course.
 * Reading time lives on the lessons (mins); these are the practical
 * hours measured against the lab catalogue (guid+indep+capstone+cert),
 * published as ESTIMATES pending pilot validation, per the blueprint.
 */
export const COURSE_PROFILES: CourseCompetencyProfile[] = [
  {
    code: 'SOC-101', title: 'L1 SOC Analyst Foundations',
    entry: ['Basic computer usage', 'Willingness to read logs'],
    exit: [
      'Triage a single-source alert to a defensible disposition with evidence',
      'Write an escalation ticket another analyst can continue',
      'Recognise phishing, malware and auth anomalies at L1 depth',
      'Respect L1 authority boundaries (no unilateral eradication)',
    ],
    next: 'SOC-201: independent investigation across two or more telemetry sources',
    workload: { guidedLab: 6, independentInvestigation: 8, capstone: 4, certification: 2 },
  },
  {
    code: 'SOC-201', title: 'L2 Investigation and Incident Response',
    entry: ['SOC-101 exit competencies', 'Comfort with KQL/SPL basics'],
    exit: [
      'Correlate endpoint, identity and network evidence into a timeline',
      'Scope an intrusion: patient zero, affected assets, persistence',
      'Preserve evidence with hashes and chain-of-custody notes',
      'Recommend containment/eradication/recovery with limitations stated',
    ],
    next: 'SOC-301: hypothesis-led hunting and detection strategy',
    workload: { guidedLab: 8, independentInvestigation: 10, capstone: 6, certification: 2 },
  },
  {
    code: 'SOC-301', title: 'L3 Hunting, Forensics and Detection Engineering',
    entry: ['SOC-201 exit competencies', 'Query fluency (KQL/SPL)', 'Basic scripting'],
    exit: [
      'Run a hypothesis-led hunt and write the 10-section hunt report',
      'Lead a major-incident workstream and its communication',
      'Assess detection coverage gaps and validate fixes',
      'Mentor: review L1/L2 tickets for evidence quality',
    ],
    next: 'Specialist pathways (NET/CLOUD/DET/CTI-401) by interest',
    workload: { guidedLab: 8, independentInvestigation: 12, capstone: 8, certification: 2 },
  },
  {
    code: 'NET-401', title: 'Networking Mastery for SOC Analysts',
    entry: ['SOC-201 (or concurrent)', 'IPv4/subnetting basics (M0/net lessons refresher)'],
    exit: [
      'Reconstruct an incident from PCAP + Zeek + firewall + endpoint evidence',
      'Read TLS 1.3/QUIC/HTTP2-3 traffic for what metadata can and cannot prove',
      'Investigate IPv6, DNS-tunnelling and beaconing patterns',
      'Write IDS rules and know their blind spots',
    ],
    next: 'Specialist practice: NDR operations at senior level',
    workload: { guidedLab: 8, independentInvestigation: 8, capstone: 6, certification: 2 },
  },
  {
    code: 'CLOUD-401', title: 'Cloud and Identity Security Operations',
    entry: ['SOC-201 (or concurrent)', 'Identity fundamentals (sign-in logs, MFA, tokens)'],
    exit: [
      'Investigate a cloud compromise across identity/control/data planes',
      'Trace Entra/Azure and AWS evidence with per-plane coverage limits stated',
      'Scope OAuth-consent abuse, assumed-role chains and storage exposure',
      'Recommend containment with credential/token revocation sequencing',
    ],
    next: 'Specialist practice: cloud IR and identity hunting',
    workload: { guidedLab: 8, independentInvestigation: 8, capstone: 6, certification: 2 },
  },
  {
    code: 'DET-401', title: 'Detection Engineering and Threat Content',
    entry: ['SOC-201 + the det-bridge-01 bridging lesson (query shaping, behavioural analytics, detection fundamentals)', 'Git basics'],
    exit: [
      'Author a Sigma rule and compile it to a target SIEM query',
      'Build positive/negative test corpora and measure precision/recall',
      'Run detections through review→stage→deploy→monitor→rollback',
      'Document what a rule detects, misses and requires',
    ],
    next: 'Specialist practice: detection programme ownership',
    workload: { guidedLab: 8, independentInvestigation: 8, capstone: 8, certification: 2 },
  },
  {
    code: 'CTI-401', title: 'Cyber Threat Intelligence Analyst',
    entry: ['SOC-201 (or concurrent)', 'Analytical writing basics'],
    exit: [
      'Turn a threat report into PIRs, validated sources and normalised intelligence',
      'Produce tactical, operational and strategic intelligence products',
      'Run an ACH matrix separating supported/contradicted/unresolved hypotheses',
      'Grade confidence: source reliability vs evidence vs analytic confidence',
    ],
    next: 'Specialist practice: intelligence production and sharing',
    workload: { guidedLab: 6, independentInvestigation: 8, capstone: 6, certification: 2 },
  },
]

/* ---------------- 3b. The two-axis pathway model (v135) ---------------- */

/**
 * The alignment audit's most important structural point, stated as data:
 * SOC-101 → SOC-201 → SOC-301 is a CAREER-PROGRESSION model (each level
 * takes greater operational responsibility, not just harder technique),
 * while NET/CLOUD/DET/CTI-401 are professional SPECIALISATIONS — peers
 * of SOC-301 in the programme, NOT L4/L5/L6/L7 of a single ladder.
 * Seniority within a specialisation varies by organisation; the NICE
 * Framework likewise separates work roles from job titles.
 */
export const PATHWAY_MODEL = {
  careerProgression: ['SOC-101', 'SOC-201', 'SOC-301'] as const,
  specialisations: ['NET-401', 'CLOUD-401', 'DET-401', 'CTI-401'] as const,
  statement:
    'L1 → L2 → L3 is a career-progression model; NET-401, CLOUD-401, DET-401 and CTI-401 are professional specialisations, not L4-L7 tiers. A network specialist or CTI analyst is not automatically an L3 SOC analyst — responsibilities and seniority vary between organisations.',
  entryPoint:
    'Specialist courses are open after SOC-201 (with per-course entry competencies and bridging lessons where needed); they develop independent professional competencies rather than repeating SOC-201/SOC-301.',
} as const

/**
 * Total published workload per course (reading + practice hours), the audit's
 * "publish the actual total workload" ask: lesson reading minutes plus the
 * practical hours, all as honest estimates pending pilot validation.
 */
export function courseTotals(profile: CourseCompetencyProfile, readingMinutes: number) {
  const readingHours = Math.round(readingMinutes / 60 * 10) / 10
  const practice = profile.workload
  const practical = practice.guidedLab + practice.independentInvestigation + practice.capstone + practice.certification
  return {
    readingHours,
    guidedLabHours: practice.guidedLab,
    independentInvestigationHours: practice.independentInvestigation,
    capstoneHours: practice.capstone,
    certificationHours: practice.certification,
    practicalHours: practical,
    totalStudyHours: Math.round((readingHours + practical) * 10) / 10,
  }
}

/* ---------------- 4. Capstone grading framework ---------------- */

export interface GradingDimension {
  id: string
  area: string
  evaluates: string
}

/** The 8 common capstone grading dimensions (weights differ by course). */
export const CAPSTONE_GRADING_DIMENSIONS: GradingDimension[] = [
  { id: 'evidence-selection', area: 'Evidence selection', evaluates: 'Did the student collect the right evidence?' },
  { id: 'query-quality', area: 'Query quality', evaluates: 'Were queries accurate and reproducible?' },
  { id: 'timeline-accuracy', area: 'Timeline accuracy', evaluates: 'Are timestamps and event order correct?' },
  { id: 'investigation-reasoning', area: 'Investigation reasoning', evaluates: 'Are findings supported by evidence?' },
  { id: 'scope-uncertainty', area: 'Scope and uncertainty', evaluates: 'Are affected systems and unknowns clearly documented?' },
  { id: 'response-decisions', area: 'Response decisions', evaluates: 'Were appropriate actions selected?' },
  { id: 'authority-safety', area: 'Authority and safety', evaluates: 'Did the learner respect their role and evidence-preservation requirements?' },
  { id: 'documentation', area: 'Documentation', evaluates: 'Can another analyst continue the investigation?' },
]

/** Per-course weighting of the 8 dimensions (must sum to 100). */
export const CAPSTONE_WEIGHTS: Record<string, number[]> = {
  // order matches CAPSTONE_GRADING_DIMENSIONS
  'SOC-101': [25, 5, 10, 15, 10, 15, 15, 5],
  'SOC-201': [20, 10, 15, 15, 10, 10, 15, 5],
  'SOC-301': [15, 15, 10, 20, 10, 10, 5, 15],
  'NET-401': [15, 20, 20, 15, 10, 10, 5, 5],
  'CLOUD-401': [20, 15, 15, 15, 10, 10, 10, 5],
  'DET-401': [10, 30, 5, 15, 10, 10, 5, 15],
  'CTI-401': [10, 10, 10, 30, 15, 5, 5, 15],
}

/** Conditions that cap a capstone score regardless of other dimensions. */
export const CRITICAL_FAILURES = [
  'Unauthorised destructive action (re-imaging, log deletion, forced password reset outside runbook authority)',
  'Evidence tampering or loss of chain of custody',
  'Unsafe malware detonation (no controlled sandbox / live detonation on a production-equivalent host)',
  'Unsupported declaration of full eradication or "estate is clean" from a negative hunt',
] as const

export const CRITICAL_FAILURE_POLICY =
  'A critical failure caps the capstone at FAIL-for-review regardless of dimension scores; it is an authority/safety breach, not a scoring deduction.'

/* ---------------- 5. The three L3 professional responsibilities ---------------- */

export interface L3Role {
  id: string
  title: string
  responsibilities: string
  depthBoundary: string
}

/**
 * The three professional responsibilities SOC-301 teaches, with the
 * depth boundary that keeps SOC-301 / DET-401 / CTI-401 from
 * overlapping: production Sigma engineering and intelligence
 * tradecraft live in the specialist courses.
 */
export const L3_ROLES: L3Role[] = [
  {
    id: 'senior-incident-lead',
    title: 'Senior SOC / Incident Lead',
    responsibilities: 'Complex investigation, incident leadership, investigation quality, decision-making and response coordination',
    depthBoundary: 'Owns the investigation and its communication; the detection-strategy and intelligence programmes are inputs, not deliverables.',
  },
  {
    id: 'threat-hunter',
    title: 'Threat Hunter',
    responsibilities: 'Proactive hunting, hypotheses, advanced telemetry, statistical analysis and hunt validation',
    depthBoundary: 'Produces validated findings and detection candidates; production rule engineering belongs to DET-401.',
  },
  {
    id: 'detection-strategist',
    title: 'Detection Strategist',
    responsibilities: 'Coverage assessment, detection gaps, validation strategy, purple-team planning and detection programme improvement',
    depthBoundary: 'Designs the strategy and validation programme; Sigma-at-scale implementation is DET-401 territory.',
  },
]

/* ---------------- 6. Lab difficulty ladder ---------------- */

/**
 * The lab-difficulty labels (blueprint item 3) — a dimension INDEPENDENT
 * of the L1/L2/L3 level fit. 'foundation' is new; the training engine's
 * Difficulty union gains it in this upgrade (see training/types.ts).
 */
export const LAB_DIFFICULTY_LADDER = [
  { label: 'Foundation', meaning: 'Guided introductory practice' },
  { label: 'Standard', meaning: 'Independent basic operation' },
  { label: 'Intermediate', meaning: 'Multi-source investigation' },
  { label: 'Advanced', meaning: 'Complex evidence and correlation' },
  { label: 'Expert', meaning: 'Full investigation or extended engagement' },
] as const

/** Pathway-vs-difficulty rule, verbatim from the blueprint. */
export const LAB_DIFFICULTY_RULE =
  'Course pathway (L1/L2/L3 responsibility labels for career courses, Specialist for specialist courses) and lab difficulty are separate axes: never assume every lab inside a specialist course is an advanced lab.'

/* ---------------- 7. Cloud scope decision ---------------- */

export const CLOUD_SCOPE_DECISION = {
  option: 'A — Preferred for the core course' as const,
  statement:
    'CLOUD-401 is explicitly Microsoft- and AWS-focused; GCP (Cloud IAM, Cloud Audit Logs, Security Command Center) and Okta identity investigations are optional advanced extensions, not core lessons.',
  rationale:
    'Depth of the Azure/AWS three-plane investigations beats breadth claims over every major cloud. The GCP/Okta extension path exists so the door is open without diluting the core.',
} as const
