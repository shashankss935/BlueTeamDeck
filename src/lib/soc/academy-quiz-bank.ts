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
import { L1X_KC, L1X_REWIND } from './academy-quiz-l1x'
import { L2X_KC, L2X_REWIND } from './academy-quiz-l2x'
import { L3X_KC, L3X_REWIND } from './academy-quiz-l3x'
import { NETX_KC, NETX_REWIND } from './academy-quiz-netx'
import { CLOUDX_KC, CLOUDX_REWIND } from './academy-quiz-cloudx'
import { DETX_KC, DETX_REWIND } from './academy-quiz-detx'
import { DET_BRIDGE_QUIZZES, DET_BRIDGE_REWIND } from './academy-quiz-detbridge'
import { M0_QUIZZES } from './academy-m0'
import { M0_REWIND } from './academy-quiz-m0-rewind'
import { CTIX_KC, CTIX_REWIND } from './academy-quiz-ctix'
import { UPGRADE_QUIZZES, UPGRADE_REWINDS } from './academy-upgrade/quizzes'
import { DEPTH_LESSON_QUIZZES, DEPTH_REWIND_QUIZZES } from './academy-depth/quizzes'
import { DEPTH2_LESSON_QUIZZES, DEPTH2_REWIND_QUIZZES } from './academy-depth/depth2-quizzes'
import { GCP_QUIZ } from './academy-lessons-gcpx'
import { SCRIPTING_QUIZZES } from './academy-quiz-scripting'
import { M17_QUIZ } from './academy-upgrade/m17-payload'
import { V197_KC } from './academy-quiz-v197'

// 2027-01-02: knowledge checks for the 8 ghost lessons wired into
// the curriculum by academy-lesson-sequence.ts (the retired thin
// depth lessons' checks were removed from the depth quiz files,
// so the bank stays 1:1 with the 214 lessons).
const WIRED_LESSON_QUIZZES: QuizBankEntry[] = [
  ...GCP_QUIZ,
  ...SCRIPTING_QUIZZES,
  ...M17_QUIZ.filter((e) => e.id === 'l1q-01'),
  ...V197_KC.filter((e) => ['cloud-19707', 'det-19702', 'cti-19701'].includes(e.id)),
]

// Deterministic answer-key balancing is applied to EVERY entry (stable,
// seeded by entry id + question text — see exam-balance.ts) so hand-authored
// keys can never converge on one option index, in the new specialist banks
// or the legacy ones.
export const LESSON_QUIZZES: QuizBankEntry[] = [
  ...L1_LESSON_QUIZZES, ...L2_LESSON_QUIZZES, ...L3_LESSON_QUIZZES, ...NET_LESSON_QUIZZES,
  ...CLOUD_LESSON_QUIZZES, ...DET_LESSON_QUIZZES, ...CTI_LESSON_QUIZZES,
  ...L1X_KC, ...L2X_KC, ...L3X_KC, ...NETX_KC, ...CLOUDX_KC, ...DETX_KC, ...CTIX_KC,
  ...DET_BRIDGE_QUIZZES,
  ...M0_QUIZZES,
  ...UPGRADE_QUIZZES,
  ...DEPTH_LESSON_QUIZZES,
  ...DEPTH2_LESSON_QUIZZES,
  ...WIRED_LESSON_QUIZZES,
].map(balanceQuizEntry)

export const REWIND_QUIZZES: QuizBankEntry[] = [
  ...L1_REWIND_QUIZZES, ...L2_REWIND_QUIZZES, ...L3_REWIND_QUIZZES, ...NET_REWIND_QUIZZES,
  ...CLOUD_REWIND_QUIZZES, ...DET_REWIND_QUIZZES, ...CTI_REWIND_QUIZZES,
  ...L1X_REWIND, ...L2X_REWIND, ...L3X_REWIND, ...NETX_REWIND, ...CLOUDX_REWIND, ...DETX_REWIND, ...CTIX_REWIND,
  ...[DET_BRIDGE_REWIND, M0_REWIND],
  ...UPGRADE_REWINDS,
  ...DEPTH_REWIND_QUIZZES,
  ...DEPTH2_REWIND_QUIZZES,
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
