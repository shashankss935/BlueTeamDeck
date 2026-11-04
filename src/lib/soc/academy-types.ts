// ============================================================
// CyberRange SOC — Academy shared types
// Deep lesson tracks (no per-lesson quizzes, no per-track exams)
// + one 3-level certification exam program (easy / medium / hard).
// ============================================================

/** One titled block inside a lesson. `md` is markdown-lite. */
export interface TrackSection {
  h: string
  md: string
}

/** A full lesson chapter. No quiz attached — exams are separate. */
export interface TrackLesson {
  id: string
  title: string
  mins: number
  sections: TrackSection[]
  tips: string[]
}

/** A career-level curriculum track (L1 / L2 / L3) or a specialist elective (NET). */
export interface AcademyTrack {
  code: string
  name: string
  tier: string
  blurb: string
  /**
   * Exam id that certifies this level: 'easy' | 'medium' | 'hard'.
   * Optional — specialist electives (e.g. NET-401) certify through
   * knowledge checks + module rewind quizzes only.
   */
  examId?: 'easy' | 'medium' | 'hard'
  lessons: TrackLesson[]
}

/** Field glossary term. */
export interface GlossaryTerm {
  term: string
  def: string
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

/** A certification exam in the 3-level program. */
export interface SocExam {
  id: 'easy' | 'medium' | 'hard'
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
