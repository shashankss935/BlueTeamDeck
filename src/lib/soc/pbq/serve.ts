// ============================================================
// v213 (C4/C1) — exam paper assembly, shared by GET and POST.
//
// Deterministic given (seed, previousServed): the same seed +
// the same previous-attempt set rebuild the SAME paper, so the
// POST grades exactly what the GET served without any server
// session state for anonymous learners.
//
//   • MCQ section: the mode's half of the bank, seed-permuted, then
//     STRATIFIED selection (2027-01-02 counts audit §4): topic ×
//     difficulty quotas so a paper mixes knowledge areas and
//     difficulty instead of clustering by chance, while still
//     preferring questions NOT on the previous attempt (C4
//     no-replacement — every unseen item is served before any repeat
//     whenever the unseen pool is smaller than the paper). Then U2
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
/**
 * Per-item difficulty for stratification: the authored value where a
 * bank records one, otherwise a structural proxy — a case-file
 * investigation is multi-step (3), an exhibit-bearing or long
 * scenario stem is applied analysis (2), and a short stem with no
 * exhibit is foundational recall (1). The proxy is deliberately
 * coarse; it exists so unlabelled banks still stratify, and authored
 * labels always win over it.
 */
export function questionDifficulty(q: ExamQuestion): 1 | 2 | 3 {
  if (q.difficulty === 1 || q.difficulty === 2 || q.difficulty === 3) return q.difficulty
  if (q.caseFile) return 3
    const exhibit = q.q.includes('```')
  const avgOption = q.options.length
    ? q.options.reduce((s, o) => s + o.length, 0) / q.options.length
    : 0
  // Thresholds calibrated on the de-templated banks (2027-01-02):
  // scenario stems/options are longer than the old concept items,
  // so the old cut-offs classified every item as applied/hard and
  // no paper could mix all three bands.
  if (q.q.length < 300 && avgOption < 58) return 1
  if ((exhibit && q.q.length >= 650) || q.q.length >= 900 || avgOption >= 170) return 3
  return 2
}

/** Target difficulty mix of a served paper (foundational/applied/hard). */
export const DIFFICULTY_TARGET: Record<1 | 2 | 3, number> = { 1: 0.3, 2: 0.45, 3: 0.25 }

/**
 * Allocate `total` seats across strata proportionally to `weights`,
 * never exceeding `caps`, redistributing seats a capped stratum
 * cannot take to the strata that still have room (largest-remainder,
 * deterministic tie-break by stratum key). Returns seats per key;
 * the sum is min(total, sum of caps).
 */
function allocateSeats(
  weights: Map<string, number>, caps: Map<string, number>, total: number,
): Map<string, number> {
  const seats = new Map<string, number>()
  const keys = [...weights.keys()].sort()
  for (const k of keys) seats.set(k, 0)
  let remaining = Math.min(total, keys.reduce((s, k) => s + (caps.get(k) ?? 0), 0))
  // Iterative proportional fill: each round, strata with room share
  // the remaining seats by weight; capped strata drop out and their
  // unfilled share is redistributed in the next round.
  while (remaining > 0) {
    const open = keys.filter((k) => (seats.get(k) ?? 0) < (caps.get(k) ?? 0))
    if (!open.length) break
    const weightSum = open.reduce((s, k) => s + Math.max(weights.get(k) ?? 0, 0), 0)
    let placed = 0
    const remainders: Array<{ key: string; frac: number }> = []
    for (const k of open) {
      const room = (caps.get(k) ?? 0) - (seats.get(k) ?? 0)
      const share = weightSum > 0
        ? (remaining * Math.max(weights.get(k) ?? 0, 0)) / weightSum
        : remaining / open.length
      const whole = Math.min(room, Math.floor(share))
      seats.set(k, (seats.get(k) ?? 0) + whole)
      placed += whole
      remainders.push({ key: k, frac: share - Math.floor(share) })
    }
    remaining -= placed
    if (remaining <= 0) break
    // Hand out the leftover seats one each by largest remainder
    // (then key order), skipping strata that just filled.
    remainders.sort((a, b) => b.frac - a.frac || (a.key < b.key ? -1 : 1))
    let progressed = placed > 0
    for (const { key } of remainders) {
      if (remaining <= 0) break
      if ((seats.get(key) ?? 0) < (caps.get(key) ?? 0)) {
        seats.set(key, (seats.get(key) ?? 0) + 1)
        remaining--
        progressed = true
      }
    }
    if (!progressed) break
  }
  return seats
}


/**
 * Topic-seat allocation with a representation floor: every topic
 * with available items gets at least one seat (when the paper is
 * large enough), the rest is proportional. Without the floor,
 * largest-remainder rounding can starve one- or two-item topics
 * out of the paper entirely.
 */
function allocateTopicSeats(
  weights: Map<string, number>, caps: Map<string, number>, total: number,
): Map<string, number> {
  const eligible = [...caps].filter(([, cap]) => cap > 0).map(([k]) => k)
  if (total < eligible.length) return allocateSeats(weights, caps, total)
  const seats = new Map<string, number>()
  const remainingCaps = new Map<string, number>()
  for (const [k, cap] of caps) {
    const floor = cap > 0 ? 1 : 0
    seats.set(k, floor)
    remainingCaps.set(k, cap - floor)
  }
  const extra = allocateSeats(weights, remainingCaps, total - eligible.length)
  for (const [k, n] of extra) seats.set(k, (seats.get(k) ?? 0) + n)
  return seats
}

/**
 * Stratified MCQ selection from one mode half, in two stages:
 * topic seats in bank proportion, then — inside each topic —
 * difficulty seats by DIFFICULTY_TARGET wherever that topic can
 * supply them (capped buckets redistribute). Two stages matter: a
 * flat topic x difficulty weighting starves small topics whose only
 * items are hard (e.g. case-file investigations). Within a bucket,
 * the seed permutation decides.
 *
 * C4 no-replacement is preserved exactly: when the unseen pool is
 * smaller than the paper, every unseen item is selected and repeats
 * only fill the topics furthest below quota; when unseen items alone
 * can fill the paper, no repeat is selected at all. A pool no larger
 * than the paper serves whole (specialist variant contract).
 */
export function stratifiedMcqSelection(
  bank: ExamQuestion[], permuted: number[], serve: number, previous: Set<number> | null,
): number[] {
  if (permuted.length <= serve) return [...permuted]
  type Bucket = { unseen: number[]; seen: number[] }
  // topic -> difficulty -> bucket, each list in seed-permutation order
  const topics = new Map<string, Map<string, Bucket>>()
  for (const i of permuted) {
    const topic = bank[i]!.topic
    const diff = String(questionDifficulty(bank[i]!))
    if (!topics.has(topic)) topics.set(topic, new Map())
    const byDiff = topics.get(topic)!
    if (!byDiff.has(diff)) byDiff.set(diff, { unseen: [], seen: [] })
    const bucket = byDiff.get(diff)!
    if (previous?.has(i)) bucket.seen.push(i)
    else bucket.unseen.push(i)
  }
  const topicTotal = (byDiff: Map<string, Bucket>, kind: 'unseen' | 'seen' | 'all') =>
    [...byDiff.values()].reduce(
      (s, b) => s + (kind === 'all' ? b.unseen.length + b.seen.length : b[kind].length), 0)
  const unseenTotal = [...topics.values()].reduce((s, byDiff) => s + topicTotal(byDiff, 'unseen'), 0)
  const selected = new Set<number>()

  // Pick `seats` items of one topic from its `kind` lists, split by
  // the difficulty target (or by `weights` when filling deficits).
  const pickFromTopic = (
    byDiff: Map<string, Bucket>, kind: 'unseen' | 'seen', seats: number,
    weights?: Map<string, number>,
  ) => {
    if (seats <= 0) return
    const w = weights ?? new Map([...byDiff.keys()].map((d) => [
      d, DIFFICULTY_TARGET[Number(d) as 1 | 2 | 3],
    ]))
    const caps = new Map([...byDiff].map(([d, b]) => [d, b[kind].length]))
    const diffSeats = allocateSeats(w, caps, seats)
    for (const [diff, bucket] of byDiff) {
      for (const i of bucket[kind].slice(0, diffSeats.get(diff) ?? 0)) selected.add(i)
    }
  }

  if (unseenTotal >= serve) {
    const weights = new Map([...topics].map(([topic, byDiff]) => [topic, topicTotal(byDiff, 'all')]))
    const caps = new Map([...topics].map(([topic, byDiff]) => [topic, topicTotal(byDiff, 'unseen')]))
    const topicSeats = allocateTopicSeats(weights, caps, serve)
    for (const [topic, byDiff] of topics) pickFromTopic(byDiff, 'unseen', topicSeats.get(topic) ?? 0)
    // Difficulty rebalance: topic-first allocation can skew the
    // global mix when many small topics only supply one band.
    // Swap selected<->unselected WITHIN the same topic (topic seats
    // and C4 unseen-only both preserved) until each band is within
    // one seat of its DIFFICULTY_TARGET share or no swap helps.
    const targetCount = (d: number) => Math.round(DIFFICULTY_TARGET[d as 1 | 2 | 3] * serve)
    for (let guard = 0; guard < serve * 2; guard++) {
      const counts = [0, 0, 0, 0]
      for (const i of selected) counts[questionDifficulty(bank[i]!)]!++
      const deficit = [1, 2, 3].find((d) => counts[d]! < targetCount(d) - 1)
      const surplus = [1, 2, 3].find((d) => counts[d]! > targetCount(d) + 1)
      if (!deficit || !surplus) break
      let swapped = false
      for (const byDiff of topics.values()) {
        const want = byDiff.get(String(deficit))?.unseen.find((i) => !selected.has(i))
        const give = byDiff.get(String(surplus))?.unseen.find((i) => selected.has(i))
        if (want !== undefined && give !== undefined) {
          selected.delete(give); selected.add(want); swapped = true; break
        }
      }
      if (!swapped) break
    }
  } else {
    // Serve every unseen item (C4), then fill from repeats in the
    // topics (and difficulties) furthest below their quota.
    for (const byDiff of topics.values()) {
      for (const bucket of byDiff.values()) for (const i of bucket.unseen) selected.add(i)
    }
    const weights = new Map([...topics].map(([topic, byDiff]) => [topic, topicTotal(byDiff, 'all')]))
    const quota = allocateSeats(
      weights, new Map([...topics].map(([topic, byDiff]) => [topic, topicTotal(byDiff, 'all')])), serve,
    )
    const deficit = new Map([...topics].map(([topic, byDiff]) => [
      topic, Math.max(0, (quota.get(topic) ?? 0) - topicTotal(byDiff, 'unseen')),
    ]))
    const caps = new Map([...topics].map(([topic, byDiff]) => [topic, topicTotal(byDiff, 'seen')]))
    const topicSeats = allocateSeats(deficit, caps, serve - unseenTotal)
    for (const [topic, byDiff] of topics) {
      const seats = topicSeats.get(topic) ?? 0
      if (!seats) continue
      // Difficulty deficit inside the topic: target share of its
      // quota minus the unseen items already serving that difficulty.
      const diffWeights = new Map([...byDiff].map(([diff, bucket]) => [
        diff,
        Math.max(0, DIFFICULTY_TARGET[Number(diff) as 1 | 2 | 3] * (quota.get(topic) ?? 0)
          - bucket.unseen.length),
      ]))
      pickFromTopic(byDiff, 'seen', seats, diffWeights)
    }
  }
  // Deterministic paper order: the seed permutation, filtered.
  return permuted.filter((i) => selected.has(i))
}

export function buildServedPaper(
  bank: ExamQuestion[], pbqPool: Pbq[], tier: string, levelChoice: 'L1' | 'L2' | 'L3' | null,
  seed: string, previous: ServedPaper | null, mode: ExamMode = 'practice',
): ServedPaper {
  const allowedMcq = new Set(modeBankIndices(bank.length, mode))
  const mcqPerm = permutedIndices(bank.length, seed).filter((i) => allowedMcq.has(i))
  const prevMcq = previous ? new Set(previous.mcq) : null
  const mcq = stratifiedMcqSelection(
    bank, mcqPerm, Math.min(MCQ_SERVE, allowedMcq.size), prevMcq,
  )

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
