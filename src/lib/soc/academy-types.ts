// ============================================================
// CyberRange SOC — Academy shared types (Academy 2.0)
// Deep lesson tracks with structured pedagogy (objectives,
// worked investigations, common mistakes, guided practice),
// module-based learning paths, one certification exam per
// career course + the NET-401 Wire Assessment.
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

/** One multiple-choice certification-exam question. */
export interface ExamQuestion {
  q: string
  options: string[]
  answer: number
  explain: string
  /** knowledge area, e.g. 'Networking' — powers the score breakdown */
  topic: string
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
