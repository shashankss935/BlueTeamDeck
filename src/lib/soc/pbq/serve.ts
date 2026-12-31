// ============================================================
// v213 (C4/C1) — exam paper assembly, shared by GET and POST.
//
// Deterministic given (seed, previousServed): the same seed +
// the same previous-attempt set rebuild the SAME paper, so the
// POST grades exactly what the GET served without any server
// session state for anonymous learners.
//
//   • MCQ section: the full bank, seed-permuted, then partitioned
//     preferring questions NOT on the previous attempt (C4
//     no-replacement), then the first MCQ_SERVE (60) — then U2
//     question-order + option permutation apply on top.
//   • PBQ section: the exam's ≥12 PBQ pool, seed-permuted, same
//     no-replacement preference, first pbqCountFor(level) items.
//   • v603 mode separation: practice/cert draw from disjoint halves
//     only where the catalogue is deep enough to keep every pinned
//     learner contract intact (see modeBankIndices); shallower banks
//     serve the full bank in both modes.
// ============================================================
import { attemptQuestionOrder, attemptOptionOrder } from '@/lib/soc/attempt-order'
import type { ExamQuestion } from '@/lib/soc/academy-types'
import { pbqCountFor, paperLevel, MCQ_SERVE } from './exam-shape'
import type { Pbq } from './types'

/** The served set — exactly what gets persisted in ExamAttempt.served. */
export interface ServedPaper {
  /** bank indices of the served MCQs (pre-U2-order) */
  mcq: number[]
  /** ids of the served PBQs */
  pbq: string[]
}

/** Deterministic seed-permutation of a list (indices 0..n-1). */
function permutedIndices(n: number, seed: string): number[] {
  return attemptQuestionOrder(n, seed)
}

/**
 * Build the served paper. `previous` is the learner's previous
 * attempt's served set (or null) — items it contains move to the
 * back of the queue so consecutive attempts overlap as little as
 * the pool allows (C4).
 */
export type ExamMode = 'practice' | 'cert'

/**
 * v603 reconciliation (supersedes the c78f165 even/odd-only split, which
 * broke every pinned v213 learner contract on the real 110-question
 * banks: a 55-slot half can neither serve the certified 60-question
 * paper nor keep the C4 no-repeat margin, and the wave also hard-capped
 * serving at 50). Mode separation stays a real feature — it engages
 * PER CATALOGUE, automatically, the moment the catalogue is deep enough
 * for one half to honour every contract simultaneously:
 *   • MCQ banks: the mode's own half must hold the full MCQ_SERVE paper
 *     plus the C4 no-repeat headroom (a served paper + ≥50 unseen so
 *     consecutive attempts still repeat ≤10) → half ≥ 110 slots.
 *   • PBQ pools: the half must hold two full serves (a first attempt + a
 *     fully-unseen second, overlap 0) → half ≥ 12 (2× the L3 count).
 * Shallower catalogues serve the FULL bank in both modes — the certified
 * 60-question papers and the no-repeat contract are never sacrificed —
 * and the per-attempt seed still changes every paper, so practice can
 * never memorize a certification paper.
 */
export const MCQ_MODE_SPLIT_MIN = 110
export const PBQ_MODE_SPLIT_MIN = 12

/** The bank slots a mode may draw from: its own disjoint half when the
 *  catalogue is deep enough (even slots = practice, odd = certification,
 *  0% overlap), or the full bank when it is not. */
export function modeBankIndices(total: number, mode: ExamMode, minHalf: number = MCQ_MODE_SPLIT_MIN): number[] {
  const all = Array.from({ length: total }, (_, i) => i)
  if (Math.floor(total / 2) < minHalf) return all
  return all.filter((i) => (mode === 'practice' ? i % 2 === 0 : i % 2 === 1))
}

/** AUDIT 2026-12-31 (MUST 2 — honest separation flag): whether the two
 *  modes ACTUALLY draw from disjoint halves at this catalogue depth.
 *  Exposed on the exam GET so the UI never claims separation the bank
 *  cannot deliver (real banks are 110–115 MCQs / 12 PBQs → both modes
 *  serve the full bank and the flag is false). */
export function modeSeparation(bankSize: number, pbqPoolSize: number): { mcq: boolean; pbq: boolean } {
  return {
    mcq: Math.floor(bankSize / 2) >= MCQ_MODE_SPLIT_MIN,
    pbq: Math.floor(pbqPoolSize / 2) >= PBQ_MODE_SPLIT_MIN,
  }
}
export function buildServedPaper(
  bank: ExamQuestion[], pbqPool: Pbq[], tier: string, levelChoice: 'L1' | 'L2' | 'L3' | null,
  seed: string, previous: ServedPaper | null, mode: ExamMode = 'practice',
): ServedPaper {
  const allowedMcq = new Set(modeBankIndices(bank.length, mode))
  const mcqPerm = permutedIndices(bank.length, seed).filter((i) => allowedMcq.has(i))
  const prevMcq = previous ? new Set(previous.mcq) : null
  const mcqOrder: number[] = []
  if (prevMcq) {
    // stable partition: unseen first (in permuted order), seen last
    for (const i of mcqPerm) if (!prevMcq.has(i)) mcqOrder.push(i)
    for (const i of mcqPerm) if (prevMcq.has(i)) mcqOrder.push(i)
  } else {
    mcqOrder.push(...mcqPerm)
  }
  const mcq = mcqOrder.slice(0, Math.min(MCQ_SERVE, allowedMcq.size))

  const allowedPbq = new Set(modeBankIndices(pbqPool.length, mode, PBQ_MODE_SPLIT_MIN))
  const pbqPerm = permutedIndices(pbqPool.length, seed).filter((i) => allowedPbq.has(i))
  const prevPbq = previous ? new Set(previous.pbq) : null
  const pbqOrder: number[] = []
  if (prevPbq) {
    for (const i of pbqPerm) if (!prevPbq.has(pbqPool[i]!.id)) pbqOrder.push(i)
    for (const i of pbqPerm) if (prevPbq.has(pbqPool[i]!.id)) pbqOrder.push(i)
  } else {
    pbqOrder.push(...pbqPerm)
  }
  const pbq = pbqOrder.slice(0, Math.min(pbqCountFor(paperLevel(tier, levelChoice)), allowedPbq.size)).map((i) => pbqPool[i]!.id)
  return { mcq, pbq }
}

/** The wire MCQ list: U2 question-order + option permutation over the served set. */
export function mcqWire(bank: ExamQuestion[], served: ServedPaper, seed: string) {
  const order = attemptQuestionOrder(served.mcq.length, seed)
  return order.map((pos) => {
    const bankIdx = served.mcq[pos]!
    const q = bank[bankIdx]!
    const opts = attemptOptionOrder(q.options.length, seed, bankIdx)
    return {
      bankIdx,
      view: {
        q: q.q,
        options: opts.map((oi) => q.options[oi]),
        topic: q.topic,
        ...(q.caseFile ? { caseFile: q.caseFile } : {}),
      },
    }
  })
}

/** Map submitted (attempt-ordered, displayed-option) answers back to bank
 *  indices: returns a bankIdx → picked canonical option index map. */
export function mcqCanonical(bank: ExamQuestion[], served: ServedPaper, seed: string, submitted: number[]): Map<number, number> {
  const out = new Map<number, number>()
  if (submitted.length !== served.mcq.length) return out
  const order = attemptQuestionOrder(served.mcq.length, seed)
  order.forEach((pos, attemptPos) => {
    const bankIdx = served.mcq[pos]!
    const q = bank[bankIdx]!
    const pick = submitted[attemptPos]
    if (pick == null || pick < 0) return
    const optOrder = attemptOptionOrder(q.options.length, seed, bankIdx)
    const canonical = optOrder[pick]
    if (canonical != null) out.set(bankIdx, canonical)
  })
  return out
}
