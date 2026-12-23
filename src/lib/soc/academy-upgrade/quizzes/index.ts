// ============================================================
// U3 (v211.2) — the SERVER-ONLY upgrade quiz aggregator.
//
// The per-track files in this directory hold the answer indices and
// explanations for the v56 upgrade lessons. This module (and every
// file in this directory) is imported ONLY by server-side code:
//   • src/lib/soc/academy-quiz-bank.ts merges them into the banks
//     served by /api/soc/academy/quiz (GET strips answers, POST
//     grades server-side)
// Importing anything from here into a client component re-leaks the
// answer keys into the JS bundle — tests/upgrade-quiz-bundle-leak-u3.test.ts
// fails the build if that happens.
// ============================================================
import type { QuizBankEntry } from '../../academy-quiz-types'
import { SOC101_NEW_QUIZ, SOC101_NEW_REWIND } from './soc-101'
import { SOC201_NEW_QUIZ, SOC201_NEW_REWIND } from './soc-201'
import { SOC301_NEW_QUIZ, SOC301_NEW_REWIND } from './soc-301'
import { NET401_NEW_QUIZ, NET401_NEW_REWIND } from './net-401'
import { CLOUD401_NEW_QUIZ, CLOUD401_NEW_REWIND } from './cloud-401'
import { DET401_NEW_QUIZ, DET401_NEW_REWIND } from './det-401'
import { CTI401_NEW_QUIZ, CTI401_NEW_REWIND } from './cti-401'

/** Server-side lesson knowledge checks for the new lessons — merged ahead of the core banks. */
export const UPGRADE_QUIZZES: QuizBankEntry[] = [
  ...SOC101_NEW_QUIZ,
  ...SOC201_NEW_QUIZ,
  ...SOC301_NEW_QUIZ,
  ...NET401_NEW_QUIZ,
  ...CLOUD401_NEW_QUIZ,
  ...DET401_NEW_QUIZ,
  ...CTI401_NEW_QUIZ,
]

/** Module assessments for the new modules — merged ahead of the core banks. */
export const UPGRADE_REWINDS: QuizBankEntry[] = [
  SOC101_NEW_REWIND,
  SOC201_NEW_REWIND,
  SOC301_NEW_REWIND,
  NET401_NEW_REWIND,
  CLOUD401_NEW_REWIND,
  DET401_NEW_REWIND,
  CTI401_NEW_REWIND,
]
