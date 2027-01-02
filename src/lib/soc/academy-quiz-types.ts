// ============================================================
// CyberRange SOC — Academy quiz shared types (client-safe)
// Knowledge-check + rewind-quiz shapes. The ANSWER/EXPLAIN data
// lives only in the server-side quiz bank (academy-quiz-*.ts,
// imported exclusively by the grading API) — the client only
// ever receives QuizQuestionView, so correct answers can never
// be read from the bundle, from props, or from network traffic.
// ============================================================

/** Server-side question (with answer + explanation). Never shipped to the client. */
export interface QuizQuestion {
  q: string
  options: string[]
  answer: number
  explain: string
  hint?: string
  /** v152: per-option explanations — surfaced on a correct attempt's
   *  graded result (never in the stripped GET delivery). */
  optionNotes?: Array<string | undefined>
}

/** One quiz entry in the server-side bank: per lesson or per module rewind. */
export interface QuizBankEntry {
  id: string
  questions: QuizQuestion[]
}

/** Client view of a question — answer and explanation stripped server-side. */
export interface QuizQuestionView {
  q: string
  options: string[]
  hint?: string
}

/** Per-question grading result returned after server-side scoring. */
export interface QuizGradeResult {
  correct: boolean
  answerIndex: number
  explain: string
  /** v152: per-option explanations (correct attempts only). */
  optionNotes?: Array<string | undefined>
}

/** Questions per lesson knowledge check — enforced by scripts/audit-academy.ts.
 *  Academy 2.0: five meaningful questions, at least three scenario-based. */
export const LESSON_KC_QUESTIONS = 5
/** Questions per module assessment — enforced by scripts/audit-academy.ts. */
export const REWIND_QUESTIONS = 5
/** Fraction required to pass a knowledge check / rewind quiz (rounded up). */
export const QUIZ_PASS_PCT = 0.7
/** Knowledge-check pass mark (questions, e.g. 4 of 5) — ONE canonical
 *  definition; academy-progress and academy/bits re-export it. */
export const KC_PASS = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)
/** Module-assessment / rewind pass mark (questions, e.g. 4 of 5). */
export const REWIND_PASS = Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)

/** Storage key for a lesson knowledge check in progress.quizScores */
export function lessonKcKey(lessonId: string): string {
  return `lesson:${lessonId}`
}
/** Storage key for a module rewind quiz in progress.quizScores */
export function rewindKey(moduleId: string): string {
  return `rewind:${moduleId}`
}
