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
  return { ...exam, questions: enforceAnswerBand(exam.questions.map(balanceQuestion)) }
}

// ============================================================
// G2 — the ±5pp answer band. Security+/CySA+-style exam keys
// spread the correct answer across A–D within 20–30% each; the
// per-question text-seeded shuffle alone can drift a letter out
// of band (verified live: cloud B 18.2%/D 30.9%, det B 18.2%).
// This deterministic fix-up moves single answers from the most
// over-represented letter to the most under-represented one by
// SWAPPING the correct option with the option at the target index
// (content-preserving: the option set never changes, only order).
// Idempotent: a bank already in band is returned untouched.
// ============================================================

/** G2 band edges: each answer letter holds 20–30% of the questions. */
export function answerBandOk(counts: ArrayLike<number>, total: number): boolean {
  const lo = Math.floor(0.2 * total)
  const hi = Math.ceil(0.3 * total)
  for (let i = 0; i < 4; i++) if (counts[i] < lo || counts[i] > hi) return false
  return true
}

/** Deterministically pull a bank into the G2 band. Pure; order-stable. */
export function enforceAnswerBand(questions: ExamQuestion[]): ExamQuestion[] {
  const qs = questions.map((q) => ({ ...q, options: [...q.options] }))
  const counts = () => {
    const c = [0, 0, 0, 0]
    for (const q of qs) c[q.answer]++
    return c
  }
  let guard = 0
  while (!answerBandOk(counts(), qs.length) && guard++ < 4 * qs.length) {
    const c = counts()
    const total = qs.length
    const lo = Math.floor(0.2 * total)
    const hi = Math.ceil(0.3 * total)
    // the letter to take FROM: the most over-represented
    let from = -1
    for (let i = 0; i < 4; i++) if (from < 0 || c[i] > c[from]) from = i
    if (c[from] <= hi) {
      // nothing over — then the band break is an under-letter: pull into it
      // from the max letter anyway (the max letter can afford it)
    }
    // the letter to land ON: the most under-represented
    let to = -1
    for (let i = 0; i < 4; i++) if (to < 0 || c[i] < c[to]) to = i
    if (from === to || c[to] >= hi) break // no legal move left
    // move the FIRST (deterministic) question whose answer sits on `from`
    const idx = qs.findIndex((q) => q.answer === from)
    if (idx < 0) break
    const q = qs[idx]!
    const opts = [...q.options]
    const tmp = opts[to]!
    opts[to] = opts[from]!
    opts[from] = tmp
    qs[idx] = { ...q, options: opts, answer: to }
  }
  return qs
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
      return {
        ...q,
        options: order.map((i) => q.options[i]),
        answer: order.indexOf(q.answer),
        ...(q.optionNotes ? { optionNotes: order.map((i) => q.optionNotes![i]) } : {}),
      }
    }),
  }
}
