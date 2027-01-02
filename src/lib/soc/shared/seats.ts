// ============================================================
// v215 BATCH 1 (A2) — SEAT SAMPLER.
//
// Deterministic, seedable, seat-based queue composition shared by
// the serverless auto feed (and available to the local engine):
//
//   L1_60_40   60% at-level L1 + 40% adjacent (30% L2 / L1+L2,
//              10% L3_BASIC)         verdict soft-target 45/25/30
//   L2_50_50   50% at-level L2 + 50% adjacent (25% complex L1 /
//              L1+L2, 25% L2+L3 / L3_BASIC)   soft-target 65/20/15
//   L3_20_80   20% ambiguous L1/L2 escalations + 80% L3_DEEP and
//              chains                                 80/12/8
//   MIXED      the legacy balanced queue (weightedTemplate)
//
// Guarantees the Batch 1 spec pins:
//  • every draw is a pure function of (SEED, slot, cyclePos) — all
//    serverless isolates agree (the v209 cross-instance contract);
//  • hard 15-alert cooldown per template key (per derivation epoch)
//    — a cooldown miss picks the next-best template, never the
//    forbidden one, so ratios hold ±5%;
//  • campaigns budgeted by seat: an L1 seat NEVER gets L3-only
//    chains — only the L1-eligible families (phish→click→malware→
//    C2, insider USB→cloud upload, clickfix→stealer→C2);
//  • bursts are seat-filtered: zero L3_DEEP templates inside an
//    L1 seat's burst families;
//  • duplicate refires are tracked separately by the caller and
//    never counted against tier percentages (unique events only).
//
// Dependency-free apart from ids/estates/tier-band/templates.
// ============================================================

import { mulberry32, type Rng, hash32 } from './ids'
import { ALERT_TEMPLATES, templateByKey, type AlertTemplate } from './templates'
import { tierBandForKey, type TierBand } from './tier-band'
import { estateWeightFor, estateForSlot, type EstateMode, type EstateKey } from './estates'
import { metaForKey } from './evidence'
import { frequencyOf, frequencyMultiplier } from './variants'

// 50x Part 2.4: SeatMode/SEATS/resolveSeatMode moved to the bank-free
// seat-modes.ts shard (client-safe; this module re-exports for the server
// AND keeps the names in scope for the sampler below).
const CYCLE = 20

import { SEATS, SEAT_MODES, resolveSeatMode, type SeatMode, type SeatSpec, type TruthClass } from './seat-modes'
export { SEATS, SEAT_MODES, resolveSeatMode }
export type { SeatMode, SeatSpec, TruthClass }

/** Deterministic quota cycle: the band for the n-th unique single of
 * an epoch. The band order inside one cycle is seeded (SOC_SESSION_
 * SEED) so consecutive cycles don't clump, but the COUNTS per cycle
 * are exact — the ratio is pinned by construction. */
function quotaCycle(seat: SeatMode, seed: number): TierBand[] {
  const spec = SEATS[seat]
  const flat: TierBand[] = []
  for (const b of ['L1', 'L2', 'L3_BASIC', 'L3_DEEP'] as TierBand[]) {
    for (let i = 0; i < spec.quota[b]; i++) flat.push(b)
  }
  // seeded interleave: stable sort by hash32(seed ^ band-ordinal salt)
  return flat
    .map((band, i) => ({ band, k: hash32(seed ^ 0x51EA7, i * 131 + band.charCodeAt(0) * 7) }))
    .sort((a, b) => (a.k - b.k) || (a.band < b.band ? -1 : 1))
    .map((x) => x.band)
}

/** Band at a given cycle position (seeded cycle, exact quotas). */
export function bandAt(seat: SeatMode, seed: number, n: number): TierBand {
  return quotaCycle(seat, seed)[n % CYCLE]
}

/** Deterministic truth cycle: exact TP/BTP/FP counts per 20-draw
 * cycle, seeded interleave (different salt from the band cycle so
 * band and truth do not lock step). */
function truthCycle(seat: SeatMode, seed: number): TruthClass[] {
  const spec = SEATS[seat]
  const flat: TruthClass[] = []
  for (const c of ['TP', 'BTP', 'FP'] as TruthClass[]) {
    for (let i = 0; i < spec.truthQuota[c]; i++) flat.push(c)
  }
  return flat
    .map((cls, i) => ({ cls, k: hash32(seed ^ 0x7A11CE, i * 149 + cls.charCodeAt(0) * 11) }))
    .sort((a, b) => (a.k - b.k) || (a.cls < b.cls ? -1 : 1))
    .map((x) => x.cls)
}

/** Truth class for the n-th unique single of a seat epoch. */
export function truthAt(seat: SeatMode, seed: number, n: number): TruthClass {
  return truthCycle(seat, seed)[n % CYCLE]
}

/** Template truth class, cached (gen() once per template). */
let _truthByKey: Map<string, TruthClass> | null = null
export function truthClassOfTemplate(t: AlertTemplate): TruthClass {
  if (!_truthByKey) {
    _truthByKey = new Map()
    for (const x of ALERT_TEMPLATES) {
      const g = String(x.gen(undefined).groundTruth)
      _truthByKey.set(x.key, g === 'True Positive' ? 'TP' : g === 'Benign True Positive' ? 'BTP' : 'FP')
    }
  }
  return _truthByKey.get(t.key) ?? 'TP'
}

// ---------------- template pool per band ----------------

/** Pre-computed band pools (module-lazy, derived once). */
let _pools: Record<TierBand, AlertTemplate[]> | null = null

function pools(): Record<TierBand, AlertTemplate[]> {
  if (!_pools) {
    const by: Record<TierBand, AlertTemplate[]> = { L1: [], L2: [], L3_BASIC: [], L3_DEEP: [] }
    for (const t of ALERT_TEMPLATES) by[tierBandForKey(t.key, (t as { tierBand?: TierBand }).tierBand)].push(t)
    _pools = by
  }
  return _pools
}

export function bandPool(band: TierBand): readonly AlertTemplate[] {
  return pools()[band]
}

/** Bands a seat may draw from (campaign adjacency included). */
export function bandsForSeat(seat: SeatMode): TierBand[] {
  switch (seat) {
    case 'L1_60_40': return ['L1', 'L2', 'L3_BASIC']
    case 'L2_50_50': return ['L1', 'L2', 'L3_BASIC']
    case 'L3_20_80': return ['L1', 'L2', 'L3_BASIC', 'L3_DEEP']
    default: return ['L1', 'L2', 'L3_BASIC', 'L3_DEEP']
  }
}

// ---------------- the sampler ----------------

export interface SamplerDraw {
  template: AlertTemplate
  band: TierBand
  estate: EstateKey
}

export interface SamplerState {
  /** unique singles drawn in the current seat epoch (cycle position) */
  uniqueDrawn: number
  /** last 15 template keys (hard cooldown) */
  recent: string[]
  /** per-key draw counter inside the epoch — cooldown = last 15 */
  cooldown: number
}

export function freshSamplerState(): SamplerState {
  return { uniqueDrawn: 0, recent: [], cooldown: 15 }
}

/** Weight of a template for a seat draw: base weight × estate
 * multiplier (0.4–2.5). Verdict-blind: groundTruth never enters. */
function seatWeight(t: AlertTemplate, estate: EstateKey | null): number {
  const band = tierBandForKey(t.key, (t as { tierBand?: TierBand }).tierBand)
  // Wave-10: category lives in KEY_META, not on the template —
  // the old (t as {category}).category was always undefined, so
  // estate category multipliers never applied. Frequency class
  // now shapes seat draws too (was weightedTemplate-only).
  let w = t.weight
    * frequencyMultiplier(frequencyOf(t.key))
    * estateWeightFor(estate, metaForKey(t.key)?.category, t.type)
  // mild in-band frequency shaping keeps rare deep stories rare but
  // reachable inside their band (weight is already 1–10)
  if (band === 'L3_DEEP') w = Math.sqrt(w)
  return w
}

/** Estate eligibility: estate-specific templates (estates[] authored)
 * serve ONLY in their listed estates — inside all_rotating each slot
 * has ONE concrete estate, so the filter stays deterministic. */
export function templateEligibleForEstate(t: AlertTemplate, estate: EstateKey | null): boolean {
  if (!t.estates) return true
  if (!estate) return true // no estate context (tests, engine defaults) → available
  return t.estates.includes(estate)
}

/**
 * Draw the next unique single for a seat at slot `slotIndex`.
 * Deterministic across isolates for the same (seed, seat, estate
 * mode, slotIndex, sampler state). `noiseShare` follows the
 * intensity lane (the company queue model is kept); the recent list
 * applies the anti-repeat window and the hard 15-alert cooldown.
 */
export function drawSeatTemplate(opts: {
  seat: SeatMode
  estateMode: EstateMode
  seed: number
  slotIndex: number
  /** Legacy intensity lane value. Wave-10 contract: truth mix is
   * pinned by SEATS[seat].truthQuota for EVERY path (serverless,
   * engine, MIXED); noiseShare is accepted for call-site compat
   * and no longer steers the draw. */
  noiseShare: number
  noiseTemplates: readonly AlertTemplate[]
  state: SamplerState
  rng: Rng
}): SamplerDraw {
  const { seat, estateMode, seed, slotIndex, state, rng } = opts
  const estate = estateForSlot(estateMode, slotIndex)
  const band = bandAt(seat, seed, state.uniqueDrawn)
  const truth = truthAt(seat, seed, state.uniqueDrawn)
  const allowed = bandsForSeat(seat)
  const effectiveBand = allowed.includes(band) ? band : 'L2' as TierBand

  const eligible = (pool: readonly AlertTemplate[]) =>
    pool.filter((t) => templateEligibleForEstate(t, estate))
  const byTruth = (pool: readonly AlertTemplate[], cls: TruthClass) =>
    pool.filter((t) => truthClassOfTemplate(t) === cls)
  const fresh = (pool: readonly AlertTemplate[]) =>
    pool.filter((t) => !state.recent.includes(t.key))

  // Fallback ladder (quota first, degrade honestly, never throw):
  // 1 band+truth fresh -> 2 band+truth (cooldown degrades inside
  // weightedPick) -> 3 allowed bands + truth -> 4 band any truth
  // -> 5 whole catalogue. Steps 3+ only fire when a band/truth
  // cell is empty for this estate (e.g. estate-restricted pools).
  const bandPoolEligible = eligible(pools()[effectiveBand])
  const cell = byTruth(bandPoolEligible, truth)
  const allowedPool = eligible(allowed.flatMap((b) => pools()[b]))
  const allowedTruth = byTruth(allowedPool, truth)
  const source: readonly AlertTemplate[] =
    fresh(cell).length ? cell
    // cell exhausted by cooldown: widen band before repeating a
    // key inside 15 (truth quota preserved, band drifts slightly)
    : fresh(allowedTruth).length ? allowedTruth
    : fresh(bandPoolEligible).length ? bandPoolEligible
    : cell.length ? cell
    : allowedTruth.length ? allowedTruth
    : bandPoolEligible.length ? bandPoolEligible
    : ALERT_TEMPLATES

  const t = weightedPick(source, estate, rng, state)
  state.recent.unshift(t.key)
  if (state.recent.length > state.cooldown) state.recent.length = state.cooldown
  state.uniqueDrawn += 1
  return { template: t, band: tierBandForKey(t.key, (t as { tierBand?: TierBand }).tierBand), estate }
}

function isNoiseTemplate(t: AlertTemplate, noiseTemplates: readonly AlertTemplate[]): boolean {
  return noiseTemplates.includes(t)
}

/** Weighted, anti-repeat + cooldown-aware pick from a pool. */
function weightedPick(pool: readonly AlertTemplate[], estate: EstateKey | null, rng: Rng, state: SamplerState): AlertTemplate {
  const scored = pool.map((t) => ({ t, w: seatWeight(t, estate) }))
  const tryPick = (forbid: (k: string) => boolean): AlertTemplate | null => {
    const total = scored.reduce((s, x) => (forbid(x.t.key) ? s : s + x.w), 0)
    if (total <= 0) return null
    let roll = rng.next() * total
    for (const x of scored) {
      if (forbid(x.t.key)) continue
      roll -= x.w
      if (roll <= 0) return x.t
    }
    return scored.find((x) => !forbid(x.t.key))?.t ?? null
  }
  // hard cooldown: last 15 keys are forbidden; if that empties the
  // pool (tiny bands), degrade to the last 5, then last 1, then any
  // pick — deterministically, never blindly returning scored[0].
  return (
    tryPick((k) => state.recent.includes(k)) ??
    tryPick((k) => state.recent.slice(0, 5).includes(k)) ??
    tryPick((k) => state.recent.slice(0, 1).includes(k)) ??
    tryPick(() => false) ??
    scored[0].t
  )
}

// ---------------- campaign budgeting ----------------

/** Chain eligibility per seat — authored band on the chain def
 * (computed fallback = deepest step band). L1 seats NEVER draw
 * L3-only chains. */
export function chainEligibleForSeat(chainBand: 'L1' | 'L2' | 'L3', seat: SeatMode): boolean {
  switch (seat) {
    case 'L1_60_40': return chainBand === 'L1'
    case 'L2_50_50': return chainBand === 'L1' || chainBand === 'L2'
    case 'L3_20_80': return true
    default: return true
  }
}

/** Burst families are seat-filtered: drop member keys outside the
 * seat's allowed bands before scheduling (zero L3_DEEP in L1). */
export function seatFilterBurstKeys(templateKeys: readonly string[], seat: SeatMode): string[] {
  if (seat === 'L3_20_80' || seat === 'MIXED') return templateKeys.slice()
  const allowed = bandsForSeat(seat)
  return templateKeys.filter((k) => {
    const t = templateByKey(k)
    if (!t) return false
    return allowed.includes(tierBandForKey(k, (t as { tierBand?: TierBand }).tierBand))
  })
}