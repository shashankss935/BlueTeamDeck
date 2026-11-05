// Deterministic exam option shuffling.
//
// Problem it fixes: the hand-authored exam data has ~95% of correct answers at
// option index 1 — a test-taker can pass by always clicking B. This module
// applies a STABLE, seeded permutation of each question's options so the
// answer key is evenly spread across A/B/C/D.
//
// Stability requirement: the permutation must be identical on server and
// client and across reloads, so it is seeded by a hash of the question text
// (never Math.random).

import type { SocExam, ExamQuestion } from './academy-types'
import type { QuizBankEntry } from './academy-quiz-types'

/** FNV-1a 32-bit hash of a string. */
function fnv1a(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Mulberry32 PRNG — small, fast, deterministic. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Deterministically permute an array given a seed string. */
export function stableShuffle<T>(arr: readonly T[], seedStr: string): T[] {
  const out = [...arr]
  const rand = mulberry32(fnv1a(seedStr))
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Shuffle one question's options, remapping the answer index. */
export function balanceQuestion(q: ExamQuestion): ExamQuestion {
  const order = stableShuffle([0, 1, 2, 3], q.q)
  return {
    ...q,
    options: order.map((i) => q.options[i]),
    answer: order.indexOf(q.answer),
  }
}

/** Apply to a whole exam. Idempotent per question text. */
export function balanceExam(exam: SocExam): SocExam {
  return { ...exam, questions: exam.questions.map(balanceQuestion) }
}

/**
 * Deterministically balance one quiz-bank entry (knowledge checks and
 * module assessments) — same contract as balanceExam, seeded by the
 * entry id + question text so the permutation is stable across
 * server restarts. Applied in the quiz-bank barrel to every entry so
 * hand-authored answer keys can never converge on one option index.
 */
export function balanceQuizEntry(entry: QuizBankEntry): QuizBankEntry {
  return {
    id: entry.id,
    questions: entry.questions.map((q) => {
      const order = stableShuffle([0, 1, 2, 3], `${entry.id}|${q.q}`)
      return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) }
    }),
  }
}
