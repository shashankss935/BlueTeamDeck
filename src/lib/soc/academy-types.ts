// ============================================================
// CyberRange SOC — Academy shared types (Academy 2.0)
// Deep lesson tracks with structured pedagogy (objectives,
// worked investigations, common mistakes, guided practice),
// module-based learning paths, one certification exam per
// career course + the advanced course certifications.
// ============================================================

/** One titled block inside a lesson. `md` is markdown-lite. */
export interface TrackSection {
  h: string
  md: string
}

/** The seven Cyber Kill Chain stages (Hutchins et al., Lockheed Martin). */
export type KillChainStage =
  | 'Reconnaissance'
  | 'Weaponization'
  | 'Delivery'
  | 'Exploitation'
  | 'Installation'
  | 'Command and Control'
  | 'Actions on Objectives'

/** A step-by-step realistic investigation demonstrated in the lesson. */
export interface WorkedInvestigation {
  /** the alert / incident context the analyst is handed */
  scenario: string
  /** ordered analyst reasoning: what was done and what it established */
  steps: Array<{ action: string; detail: string }>
  /** the defensible conclusion and the evidence that supports it */
  verdict: string
}

/** Guided practice + independent challenge at the end of a lesson. */
export interface LessonPractice {
  /** the learner performs this with the worked example as scaffolding */
  guided: string
  /** the learner applies the skill solo — answer follows via the knowledge check */
  challenge: string
}

// ---------- Academy 5.0 lesson enrichment (curriculum redesign) ----------
// Seven additional dimensions applied as a validated overlay on top of the
// existing lesson content (see academy-enrich.ts): practical introduction,
// prerequisite chain, normal-vs-suspicious baseline, real-world evidence
// artifacts, interview preparation, authoritative references and a
// structured summary. All fields optional so the core TrackLesson stays
// backward compatible; the audit script enforces full coverage.

/** One row of the normal-vs-suspicious baseline table. */
export interface BaselineRow {
  /** the activity dimension being compared, e.g. 'Outbound DNS volume per host' */
  context: string
  /** what this looks like in a healthy environment */
  normal: string
  /** what warrants a closer look — never proof by itself */
  suspicious: string
  /** the evidence that would confirm or weaken each reading */
  note: string
}

/** Evidence kinds the lesson workspace knows how to badge. */
export type EvidenceKind =
  | 'winevent' | 'sysmon' | 'linux' | 'edr' | 'netflow' | 'dns' | 'pcap'
  | 'proxy' | 'firewall' | 'email' | 'entra' | 'cloudtrail' | 'm365' | 'registry'
  | 'forensic' | 'rule' | 'query' | 'zeek' | 'dhcp' | 'other'

/**
 * A realistic training artifact shown in the lesson. ALL artifact content in
 * the Academy is synthetic training data written for the lesson — the label
 * requirement is enforced by the renderer and the export pipeline so nothing
 * synthetic can ever present itself as a real-world capture.
 */
export interface EvidenceArtifact {
  /** human label, e.g. 'Windows Security event 4624 — interactive logon' */
  label: string
  /** where the artifact originates, e.g. 'Windows Security log, forwarded to the SIEM' */
  source: string
  kind: EvidenceKind
  /** the artifact itself (synthetic training data) — rendered in a code block */
  content: string
  /** the fields an analyst must be able to read, and what each means */
  fields?: Array<{ name: string; meaning: string }>
  /** what this artifact can support when correlated */
  proves: string
  /** what it must never be treated as proof of on its own */
  doesNotProve: string
  /** other telemetry to correlate with */
  correlateWith?: string[]
}

/** Authoritative reference for further study (RFC, NIST, vendor doc, research). */
export interface LessonRef {
  /** enough information to find the material, e.g. 'RFC 1035 — Domain Names (1987)' */
  label: string
  /** why/when to consult it */
  note?: string
}

/** Structured end-of-lesson summary and the connection to the next lesson. */
export interface LessonSummary {
  keyPoints: string[]
  /** how this lesson feeds the next one in the course order */
  next: string
}

/** A full lesson chapter with structured pedagogy. Quizzes live server-side. */
export interface TrackLesson {
  id: string
  title: string
  mins: number
  sections: TrackSection[]
  tips: string[]
  /** what the learner will be able to DO after this lesson (3–5 outcomes) */
  objectives: string[]
  /** realistic worked investigation with step-by-step analyst reasoning */
  worked?: WorkedInvestigation
  /** common mistakes, false positives and unsupported conclusions */
  mistakes?: string[]
  /** guided practice + independent challenge */
  practice?: LessonPractice
  /** the one-paragraph "how you will use this on shift" takeaway */
  takeaway?: string
  /** kill-chain stages this lesson gives evidence for (cross-course campaign) */
  killChain?: KillChainStage[]

  /** v93: vocabulary metadata for the inline glossary (attached by
   *  attachLessonGlossary from LESSON_GLOSSARY — see academy-glossary-terms) */
  glossaryTerms?: GlossaryTermMeta[]

  // ---- Academy 5.0 enrichment (applied via academy-enrich.ts) ----
  /** why this lesson exists: the on-shift problem it solves (2–4 sentences) */
  intro?: string
  /** prerequisite lesson ids in this course, or short free-text pointers */
  prereqs?: string[]
  /** normal vs suspicious activity comparison — baseline thinking */
  baseline?: BaselineRow[]
  /** realistic synthetic evidence artifacts with field-by-field reading */
  evidence?: EvidenceArtifact[]
  /** interview preparation questions at the lesson's level */
  interview?: string[]
  /** authoritative references (RFCs, NIST, vendor documentation, research) */
  refs?: LessonRef[]
  /** structured summary and the connection to the next lesson */
  summary?: LessonSummary
}

/** Static course facts shown on the course overview page. */
export interface CourseMeta {
  /** who this course is for, e.g. "Beginner analysts preparing for their first L1 shift" */
  audience: string
  /** difficulty label, e.g. "Foundational" */
  difficulty: string
  /** prerequisite statement — 'None' for SOC-101 */
  prerequisites: string
  /** skills gained, 4–6 bullets */
  outcomes: string[]
  /** exact certificate name awarded on course completion */
  certificate: string
}

/** A career-level curriculum track (L1 / L2 / L3) or a specialist elective (NET / CLOUD / DET / CTI). */
export interface AcademyTrack {
  code: string
  name: string
  tier: string
  blurb: string
  /**
   * Exam id that certifies this course: 'easy' | 'medium' | 'hard' | 'wire'
   * or a specialist assessment id ('cloud' | 'det' | 'cti'). Every Academy
   * 2.0 course has a final assessment; NET-401's is the 40-question Wire
   * Assessment and the specialist electives each carry a 40-question
   * specialist assessment.
   */
  examId?: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'
  meta: CourseMeta
  lessons: TrackLesson[]
}

/** Academy 3.0 glossary categories — every term belongs to exactly one. */
export const GLOSSARY_CATS = [
  'Core Concepts',
  'Platforms & Telemetry',
  'Networking',
  'Attacks & Malware',
  'Identity & Cloud',
  'Detection & Response',
  'Threat Intelligence',
  'Forensics & Vulns',
] as const

export type GlossaryCat = (typeof GLOSSARY_CATS)[number]

/** Field glossary term. `related` names other terms in the same glossary. */
export interface GlossaryTerm {
  term: string
  def: string
  cat: GlossaryCat
  related?: string[]
}

/** v93/v96: the three Academy learning levels (presentation state only —
 *  the lesson content is identical; the level changes what renders). */
export type LearningLevel = 'beginner' | 'mid' | 'high'

/** v93: per-lesson vocabulary metadata for the inline glossary layer —
 *  `shortDefinition` is the popover text, `prerequisiteLessonId` deep-links
 *  the term back to the lesson that teaches it. */
export interface GlossaryTermMeta {
  term: string
  shortDefinition: string
  prerequisiteLessonId?: string
}

/** One synthetic evidence artifact inside an exam investigation case (v53). */
export interface ExamCaseArtifact {
  /** human label, e.g. 'Windows Security event 4688 — process creation' */
  label: string
  /** evidence kind — reuses the lesson-workspace badges */
  kind: EvidenceKind
  /** the artifact itself (synthetic training data) — rendered in a code block */
  content: string
}

/** v53 — the case file handed to the analyst before an investigation question. */
export interface ExamCaseFile {
  /** the alert / incident context the analyst is handed */
  scenario: string
  artifacts: ExamCaseArtifact[]
}

/** One certification-exam question. Investigation questions (v53) carry a case file. */
export interface ExamQuestion {
  q: string
  options: string[]
  answer: number
  explain: string
  /** knowledge area, e.g. 'Networking' — powers the score breakdown */
  topic: string
  /** v53 — when present the question is a hands-on investigation: scenario + evidence first, analyst call after */
  caseFile?: ExamCaseFile
  /**
   * Authored per-item difficulty (1 = foundational, 2 = applied,
   * 3 = multi-step investigation), where the bank records it.
   * Server-side only: paper assembly (pbq/serve.ts) stratifies on it
   * and derives a structural proxy for items that omit it. It is
   * never sent on the wire (mcqWire builds its view field-by-field).
   */
  difficulty?: 1 | 2 | 3
}

/** A certification exam in the course program (incl. the specialist assessments). */
export interface SocExam {
  id: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti'
  name: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  tier: string
  blurb: string
  /** fraction of questions required to pass, e.g. 0.7 = 70% */
  passPct: number
  /** XP awarded per correct answer (improvement over best only) */
  xpPerCorrect: number
  questions: ExamQuestion[]
}
