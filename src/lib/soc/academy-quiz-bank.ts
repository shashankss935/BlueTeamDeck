// ============================================================
// CyberRange SOC — Academy quiz bank (SERVER-SIDE ONLY)
// Aggregates the per-track banks and exposes lookup helpers for
// the grading API. Never import this file from a client
// component — it contains correct answers and explanations.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'
import { balanceQuizEntry } from './exam-balance'
import { L1_LESSON_QUIZZES, L1_REWIND_QUIZZES } from './academy-quiz-l1'
import { L2_LESSON_QUIZZES, L2_REWIND_QUIZZES } from './academy-quiz-l2'
import { L3_LESSON_QUIZZES, L3_REWIND_QUIZZES } from './academy-quiz-l3'
import { NET_LESSON_QUIZZES, NET_REWIND_QUIZZES } from './academy-quiz-net'
import { CLOUD_LESSON_QUIZZES, CLOUD_REWIND_QUIZZES } from './academy-quiz-cloud'
import { DET_LESSON_QUIZZES, DET_REWIND_QUIZZES } from './academy-quiz-det'
import { CTI_LESSON_QUIZZES, CTI_REWIND_QUIZZES } from './academy-quiz-cti'

// Deterministic answer-key balancing is applied to EVERY entry (stable,
// seeded by entry id + question text — see exam-balance.ts) so hand-authored
// keys can never converge on one option index, in the new specialist banks
// or the legacy ones.
export const LESSON_QUIZZES: QuizBankEntry[] = [
  ...L1_LESSON_QUIZZES, ...L2_LESSON_QUIZZES, ...L3_LESSON_QUIZZES, ...NET_LESSON_QUIZZES,
  ...CLOUD_LESSON_QUIZZES, ...DET_LESSON_QUIZZES, ...CTI_LESSON_QUIZZES,
].map(balanceQuizEntry)

export const REWIND_QUIZZES: QuizBankEntry[] = [
  ...L1_REWIND_QUIZZES, ...L2_REWIND_QUIZZES, ...L3_REWIND_QUIZZES, ...NET_REWIND_QUIZZES,
  ...CLOUD_REWIND_QUIZZES, ...DET_REWIND_QUIZZES, ...CTI_REWIND_QUIZZES,
].map(balanceQuizEntry)

export function lessonQuiz(lessonId: string): QuizBankEntry | undefined {
  return LESSON_QUIZZES.find((e) => e.id === lessonId)
}

export function rewindQuiz(moduleId: string): QuizBankEntry | undefined {
  return REWIND_QUIZZES.find((e) => e.id === moduleId)
}

/** XP per correct answer, improvement-over-best only. */
export const KC_XP_PER_CORRECT = 3
export const REWIND_XP_PER_CORRECT = 4
