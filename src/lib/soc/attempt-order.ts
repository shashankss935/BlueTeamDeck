// ============================================================
// U2 (v211.2) — per-attempt server-seeded randomisation.
//
// Problem it fixes: every exam/quiz attempt served the SAME question
// order and the SAME option order (exam-balance.ts is deliberately
// stable — seeded by question text so the answer key spreads evenly
// across A/B/C/D). Combined with untimed unlimited retakes, a
// learner could pass on layout memory: "the long option after the
// one about SPF" is enough. (Verified: identical question AND option
// order on every attempt.)
//
// Design: the base layout (exam-balance) stays — it fixes the
// hand-authored "answer is always B" skew and must remain stable for
// the banks. On TOP of it, each SERVED attempt gets a fresh random
// `seed`; the seed deterministically permutes
//   • the question order, and
//   • the option order within every question
// via the same battle-tested fnv1a+mulberry32 Fisher-Yates that
// exam-balance.ts already uses (stableShuffle).
//
// The seed travels to the client and back with the answers: POST
// recomputes the exact same permutations and maps the submitted
// answers back to canonical indices before grading. Grading therefore
// stays 100% server-authoritative, and the whole thing is STATELESS
// (no attempt rows minted at GET time). A POST without a seed grades
// the canonical layout — the documented programmatic contract the
// banks, tests and the voice-tutor path already use.
//
// Server-only: imported exclusively by the academy API routes.
// ============================================================
import { randomInt } from 'node:crypto'
import { stableShuffle } from './exam-balance'

/** A fresh attempt seed — 31 bits of CSPRNG entropy (decimal string). */
export function newAttemptSeed(): string {
  return String(randomInt(1, 2 ** 31))
}

/** Validate a client-supplied seed; anything malformed → null (legacy
 *  canonical grading path — never a 500, never a silent guess). */
export function parseAttemptSeed(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  return /^\d{1,10}$/.test(raw) && Number(raw) >= 1 && Number(raw) < 2 ** 31 ? raw : null
}

/**
 * The attempt's question order: attemptQuestionOrder[n][p] = the
 * CANONICAL question index shown at displayed position p.
 * Deterministic in the seed, so POST recomputes it to grade.
 */
export function attemptQuestionOrder(n: number, seed: string | null): number[] {
  const identity = Array.from({ length: n }, (_, i) => i)
  return seed ? stableShuffle(identity, `attempt:${seed}:questions`) : identity
}

/**
 * The attempt's option order for ONE question (by canonical index):
 * attemptOptionOrder[nOpts][d] = the CANONICAL option index shown at
 * displayed index d. Seeded per-question so two questions never share
 * a permutation by accident.
 */
export function attemptOptionOrder(nOpts: number, seed: string | null, canonicalQuestionIndex: number): number[] {
  const identity = Array.from({ length: nOpts }, (_, i) => i)
  return seed ? stableShuffle(identity, `attempt:${seed}:q${canonicalQuestionIndex}:options`) : identity
}

/**
 * Map answers submitted in ATTEMPT order back to CANONICAL indices:
 * attemptQuestionOrder[n][p] = the canonical question shown at position p,
 * and that question's attemptOptionOrder maps displayed index → canonical
 * option (options are served as optOrder.map(oi => q.options[oi])), so the
 * canonical pick is optOrder[picked]. Unanswered (-1) stays -1; an
 * out-of-range pick (can only happen if a later question has MORE options
 * than the first) grades as unanswered — the route's own validation already
 * bounds picks to the first question's option count.
 */
export function canonicalizeAttemptAnswers(answers: readonly number[], qCount: number, qOpts: readonly number[], seed: string | null): number[] {
  const order = attemptQuestionOrder(qCount, seed)
  const canonical = new Array<number>(qCount).fill(-1)
  order.forEach((qi, p) => {
    const picked = answers[p] ?? -1
    if (picked === -1) {
      canonical[qi] = -1
      return
    }
    const optOrder = attemptOptionOrder(qOpts[qi] ?? 0, seed, qi)
    canonical[qi] = optOrder[picked] ?? -1
  })
  return canonical
}
