// ============================================================
// BlueTeamDeck SOC Simulator — v156 level-based exam program (CLIENT-SAFE)
//
// THE RULE (user direction): every certification exam is HARD AT
// ITS LEVEL. L1's exam is hard for an L1, L2's hard for an L2,
// L3's hard for an L3 — the tier badge supplies the base, the
// difficulty label reads "Hard".
//
// THE LEVEL CHOICE: the three tier gates (SOC-101/201/301)
// certify exactly their own tier. The four specialist courses
// span levels in the real curriculum (NET-401's modules run
// L1→L3; CLOUD/DET/CTI run L2→L3), so their exams offer a LEVEL
// CHOICE — the paper is assembled server-side from the real
// banks at that pitch (academy-exam-variants.ts).
//
// HEAVIER HANDS-ON AT L2/L3 (user direction): the L2/L3 papers
// carry 15 investigation cases (vs 10 at L1) — the real world is
// investigation, not recall.
//
// This module imports NO banks — it is safe in any client
// component. The variant assembly lives server-side only.
// ============================================================

/** Exam difficulty labels — U4 (v211.2): the L1 entry gate reads 'Easy';
 *  the six tier/specialist gates keep the v156 honest basis (hard-at-tier). */
export type ExamDifficulty = 'Easy' | 'Hard'

/** The canonical difficulty of the tier/specialist certification exams
 *  (hard-at-tier). The L1 entry gate (id 'easy') reads 'Easy'. */
export const EXAM_DIFFICULTY: ExamDifficulty = 'Hard'

/** The three certification levels (mirrors the training-lab ladder). */
export const EXAM_LEVELS = ['L1', 'L2', 'L3'] as const
export type ExamLevel = (typeof EXAM_LEVELS)[number]

export function isExamLevel(v: string | null | undefined): v is ExamLevel {
  return v === 'L1' || v === 'L2' || v === 'L3'
}

/**
 * The levels each exam spans — for display everywhere: gates show
 * their single certifying tier (hard for that tier); specialists
 * show the level checks their curriculum spans (the core bare-id
 * paper is the one that certifies).
 */
export const EXAM_LEVELS_OF: Record<string, readonly ExamLevel[]> = {
  easy: ['L1'],
  medium: ['L2'],
  hard: ['L3'],
  wire: ['L1', 'L2', 'L3'],
  cloud: ['L2', 'L3'],
  det: ['L2', 'L3'],
  cti: ['L2', 'L3'],
}

/**
 * Specialist level variants are LEVEL CHECKS, not certifications:
 * their 36–115-question pools are too small for disjoint
 * practice/cert halves, so both modes draw from one shared shuffled
 * pool (academy-exam-split.ts audits this). Passing one records a
 * level-check completion only — it never issues a certificate and
 * never satisfies a course's certification-exam requirement.
 * Certificates come only from the 7 core exams (bare ids), whose
 * practice/cert pools are disjoint. Client-safe disclosure copy:
 */
export const LEVEL_CHECK_DISCLOSURE =
  'Specialist level variants are level checks on a shared shuffled pool — passing one records a level-check completion and does not issue a certificate. Certificates are issued only for the 7 core exams, whose practice and certification pools are disjoint.'

/** True for an offered specialist level variant (wire@L1 … cti@L3). */
export function isLevelCheckVariant(examId: string, level: string | null | undefined): boolean {
  return isValidExamVariant(examId, level)
}

/**
 * The exams that offer a LEVEL CHOICE (multi-level curricula).
 * Tier gates never build variants — their single-tier paper IS
 * the certification.
 */
export const EXAM_LEVEL_CHOICES: Record<string, readonly ExamLevel[]> = {
  wire: ['L1', 'L2', 'L3'],
  cloud: ['L2', 'L3'],
  det: ['L2', 'L3'],
  cti: ['L2', 'L3'],
}

/** The default level of an exam — its historical tier basis. */
export const EXAM_DEFAULT_LEVEL: Record<string, ExamLevel> = {
  easy: 'L1', medium: 'L2', hard: 'L3',
  wire: 'L2', cloud: 'L3', det: 'L3', cti: 'L3',
}

/** XP per correct at each level — mirrors the tier-gate ladder (3/5/8). */
export const EXAM_LEVEL_XP: Record<ExamLevel, number> = { L1: 3, L2: 5, L3: 8 }

/**
 * Hands-on case budgets per level — the L2/L3 papers carry the
 * heavier investigation part (user direction: real-world ready):
 * L1 10 cases, L2/L3 15 cases.
 */
export const EXAM_LEVEL_CASES: Record<ExamLevel, number> = { L1: 10, L2: 15, L3: 15 }

/**
 * Knowledge-topic → level pitch for the specialist banks, mapped
 * from the course's real module structure (academy-modules.ts —
 * the module that teaches the topic sits at that lab level).
 * Server-side assembly uses this to build the level papers;
 * the audit verifies every knowledge topic maps somewhere.
 * Topics missing here default to the bank's home tier.
 */
export const TOPIC_LEVELS: Record<string, Record<string, ExamLevel>> = {
  // NET-401 — m1/m2 (L1): packets, addressing, architecture · m3–m12 (L2):
  // the analyst bench · m13/m14/m9 (L3): rule craft, NDR, reconstruction
  wire: {
    'Packet Fundamentals': 'L1',
    'IP Addressing & Routing': 'L1',
    'IPv6 & Dual-Stack': 'L1',
    'Network Architecture & Zero Trust': 'L1',
    'Protocol Analysis': 'L2',
    'Wireshark & Packet Analysis': 'L2',
    'DNS & Outbound Traffic': 'L2',
    'C2 & Beaconing': 'L2',
    'Lateral Movement & Enterprise Protocols': 'L2',
    'Network Detection & Visibility': 'L2',
    'Wireless & Remote Access': 'L2',
    'Packet Crafting & Active Validation': 'L2',
    'Network Deception': 'L2',
    'IDS/IPS Rule Craft': 'L3',
    'Encrypted Traffic Analysis': 'L3',
    'HTTP/3 & QUIC': 'L3',
    'Flow Analytics & NDR': 'L3',
    'Incident Reconstruction': 'L3',
    'Cloud & Container Networking': 'L3',
    'Packet Evidence Craft': 'L3',
    'DNS & Egress Analysis': 'L3',
    'Encrypted Traffic Craft': 'L3',
    'IDS & Flow Analytics': 'L3',
    'Lateral Movement on the Wire': 'L3',
  },
  // CLOUD-401 — m1/m2/m3/m5 (L2): the tenant/identity core ·
  // m4/m6–m11 (L3): control plane, containers, supply chain
  cloud: {
    'Cloud Operations': 'L2',
    'Identity & Sign-ins': 'L2',
    'OAuth & Consent': 'L2',
    'Device-Code & Token Attacks': 'L2',
    'M365 & BEC': 'L2',
    'AWS': 'L2',
    'Conditional Access & PIM': 'L2',
    'Defender & XDR': 'L2',
    'Azure Control Plane': 'L3',
    'AWS Depth': 'L3',
    'Kubernetes & Containers': 'L3',
    'CI/CD & Supply Chain': 'L3',
    'Secrets & Keys': 'L3',
    'AI & SaaS Supply Chain': 'L3',
    'Data Exposure': 'L3',
    'Hybrid Identity': 'L3',
    'Entra & Identity Evidence': 'L3',
    'M365 & BEC Investigation': 'L3',
    'AWS Investigation Craft': 'L3',
    'Azure & GCP Control Plane': 'L3',
    'Containers & Supply Chain': 'L3',
  },
  // DET-401 — m0/m1/m2/m5 (L2): the craft foundation ·
  // m3/m4/m6/m7/m8 (L3): efficacy, scale, governance
  det: {
    'Detection Lifecycle': 'L2',
    'Telemetry & Coverage': 'L2',
    'Sigma & Rule Authoring': 'L2',
    'Detection-as-Code': 'L2',
    'SPL & KQL Authoring': 'L2',
    'Telemetry Internals': 'L2',
    'YARA': 'L3',
    'Testing & Metrics': 'L3',
    'Tuning & Exclusions': 'L3',
    'Intel-Driven Detection': 'L3',
    'Detection Design Patterns': 'L3',
    'Normalization & Schemas': 'L3',
    'Rule Performance & Cost': 'L3',
    'Lifecycle Governance': 'L3',
    'ATT&CK & Content Standards': 'L3',
    'AI-Era Detections': 'L3',
    'Detection Lifecycle Craft': 'L3',
    'Sigma & Query Authoring': 'L3',
    'Telemetry Internals Craft': 'L3',
    'Tuning & Exclusions Craft': 'L3',
    'Efficacy & Purple Team Craft': 'L3',
  },
  // CTI-401 — m1/m2/m4/m5 (L2): the analyst foundation ·
  // m3/m6/m7/m8 (L3): operationalization, statecraft, sharing
  cti: {
    'Intel Lifecycle': 'L2',
    'Collection & Feeds': 'L2',
    'Analysis Techniques': 'L2',
    'Actor Tracking': 'L2',
    'Attribution': 'L2',
    'Platforms & Standards': 'L2',
    'Malware Intelligence': 'L2',
    'Infrastructure Intelligence': 'L2',
    'Fraud Economy': 'L2',
    'Ransomware Ecosystem': 'L2',
    'Operationalization': 'L3',
    'Reporting': 'L3',
    'Statecraft & Geopolitics': 'L3',
    'OSINT Tradecraft': 'L3',
    'Disruption & Takedowns': 'L3',
    'AI in the Cycle': 'L3',
    'Sharing Communities': 'L3',
    'Estimative Language': 'L3',
    'Intel Lifecycle & PIRs': 'L3',
    'Actor & Campaign Analysis': 'L3',
    'Infrastructure & Malware Intel': 'L3',
    'Sharing & Standards Craft': 'L3',
    'Operationalisation Craft': 'L3',
  },
}

/**
 * v156/v197 variant paper sizes (client-safe table — kept in sync with
 * the server-side assembly by scripts/audit-academy.ts).
 * v197 mid-to-high mix: every level paper now carries an above-pitch
 * slice (25% of the knowledge part, drawn from the next level's
 * topics) on top of the at-level material — L1 papers stop being
 * all-easy-tier, L2 papers gain L3 weight; L3 papers were already
 * all mid-to-high (L2+L3 topics) and stay unchanged:
 *   wire@L1   21 L1 + 5 L2-pitch knowledge + 10 cases  = 36
 *   wire@L2   68 + 17 L3-pitch knowledge + 15 cases      = 100
 *   wire@L3  100 knowledge + 15 cases                   = 115
 *             (separation wave: +100 L3-pitch MCQs fill the cap)
 *   cloud@L2  59 + 14 L3-pitch + 15 cases               = 88
 *   cloud@L3 100 knowledge + 15 cases                   = 115
 *   det@L2    47 + 11 L3-pitch + 15 cases               = 73
 *   det@L3   100 knowledge + 15 cases                   = 115
 *   cti@L2    66 + 16 L3-pitch + 15 cases               = 97
 *   cti@L3   100 knowledge + 15 cases                   = 115
 */
export const EXAM_VARIANT_COUNTS: Record<string, number> = {
  'wire@L1': 36, 'wire@L2': 100, 'wire@L3': 115,
  'cloud@L2': 88, 'cloud@L3': 115,
  'det@L2': 73, 'det@L3': 115,
  'cti@L2': 97, 'cti@L3': 115,
}

/** Case counts for the tier-gate exams (their own-level papers). */
export const GATE_EXAM_CASES: Record<string, number> = { easy: 10, medium: 15, hard: 15 }

/** The variant storage key: `exam:wire@L1` (base exams keep `exam:wire`). */
export function examVariantKey(examId: string, level: ExamLevel): string {
  return `exam:${examId}@${level}`
}

/** All storage keys an exam's best score can live under (base + variants). */
export function examAllKeys(examId: string): string[] {
  const keys = [`exam:${examId}`]
  for (const lvl of EXAM_LEVEL_CHOICES[examId] ?? []) keys.push(examVariantKey(examId, lvl))
  return keys
}

/** True when the id@level combination is offered by the program. */
export function isValidExamVariant(examId: string, level: string | null | undefined): boolean {
  if (!isExamLevel(level)) return false
  return (EXAM_LEVEL_CHOICES[examId] ?? []).includes(level)
}

/** Parse an exam id that may carry an @L1/L2/L3 variant suffix. */
export function parseExamRef(ref: string): { examId: string; level: ExamLevel | null } {
  const at = ref.indexOf('@')
  if (at === -1) return { examId: ref, level: null }
  const level = ref.slice(at + 1)
  return isExamLevel(level) ? { examId: ref.slice(0, at), level } : { examId: ref, level: null }
}

/** Render an exam ref with its variant suffix (`wire@L1`). */
export function examRef(examId: string, level: ExamLevel | null): string {
  return level ? `${examId}@${level}` : examId
}

/** The honest difficulty basis shown next to the Hard badge. */
export function difficultyBasis(tier: string, level: ExamLevel | null): string {
  const lvl = level ?? (tier as ExamLevel)
  return `hard for ${lvl}`
}
