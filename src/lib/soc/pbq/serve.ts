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
/** Separate banks: practice uses even bank slots, certification odd slots. Overlap is 0% (limit 10%). */
export function modeBankIndices(total: number, mode: ExamMode): number[] { return Array.from({length: total}, (_, i) => i).filter((i) => mode === 'practice' ? i % 2 === 0 : i % 2 === 1) }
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
  const mcq = mcqOrder.slice(0, Math.min(50, MCQ_SERVE, allowedMcq.size))

  const allowedPbq = new Set(modeBankIndices(pbqPool.length, mode))
  const pbqPerm = permutedIndices(pbqPool.length, seed).filter((i) => allowedPbq.has(i))
  const prevPbq = previous ? new Set(previous.pbq) : null
  const pbqOrder: number[] = []
  if (prevPbq) {
    for (const i of pbqPerm) if (!prevPbq.has(pbqPool[i]!.id)) pbqOrder.push(i)
    for (const i of pbqPerm) if (prevPbq.has(pbqPool[i]!.id)) pbqOrder.push(i)
  } else {
    pbqOrder.push(...pbqPerm)
  }
  const pbq = pbqOrder.slice(0, Math.min(pbqCountFor(paperLevel(tier, levelChoice)), pbqPool.length)).map((i) => pbqPool[i]!.id)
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
