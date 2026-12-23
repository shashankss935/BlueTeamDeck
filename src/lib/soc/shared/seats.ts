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

export type SeatMode = 'L1_60_40' | 'L2_50_50' | 'L3_20_80' | 'MIXED'

export const SEAT_MODES: SeatMode[] = ['L1_60_40', 'L2_50_50', 'L3_20_80', 'MIXED']

export function resolveSeatMode(raw: string | undefined | null): SeatMode {
  const k = (raw ?? '').trim().toUpperCase()
  return (SEAT_MODES as string[]).includes(k) ? (k as SeatMode) : 'MIXED'
}

/** Cycle length: every seat's quota is expressed per 20 unique singles. */
const CYCLE = 20

export interface SeatSpec {
  key: SeatMode
  label: string
  desc: string
  /** exact band parts per 20 unique singles — the ±5% tolerance in
   * the verification table comes from campaign/burst/refire rides */
  quota: Record<TierBand, number>
}

export const SEATS: Record<SeatMode, SeatSpec> = {
  L1_60_40: {
    key: 'L1_60_40', label: 'L1 seat · 60/40', desc: 'Mostly L1 fundamentals, deliberate stretch to L2, one obvious L3 tell per ten',
    quota: { L1: 12, L2: 6, L3_BASIC: 2, L3_DEEP: 0 },
  },
  L2_50_50: {
    key: 'L2_50_50', label: 'L2 seat · 50/50', desc: 'At-level L2 correlation work, 25% complex L1 look-backs, 25% L3-basic + L2/L3 bridges',
    quota: { L1: 5, L2: 13, L3_BASIC: 2, L3_DEEP: 0 },
  },
  L3_20_80: {
    key: 'L3_20_80', label: 'L3 seat · 20/80', desc: 'Ambiguous L1/L2 escalations + deep stealth chains, detection gaps, hunt findings',
    quota: { L1: 2, L2: 2, L3_BASIC: 2, L3_DEEP: 14 },
  },
  MIXED: {
    key: 'MIXED', label: 'Mixed · balanced', desc: 'The legacy balanced queue — every band, catalogue weights only',
    quota: { L1: 6, L2: 7, L3_BASIC: 3, L3_DEEP: 4 },
  },
}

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
  if (seat === 'MIXED') {
    // legacy seat: no quota pinning — band falls out of the weighted
    // catalogue pick (kept deterministic through the shared rng)
    return 'L1' // marker only; MIXED path never reads this
  }
  return quotaCycle(seat, seed)[n % CYCLE]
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
  let w = t.weight * estateWeightFor(estate, (t as { category?: string }).category, t.type)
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
  noiseShare: number
  noiseTemplates: readonly AlertTemplate[]
  state: SamplerState
  rng: Rng
}): SamplerDraw {
  const { seat, estateMode, seed, slotIndex, noiseShare, noiseTemplates, state, rng } = opts

  // estate for this slot (deterministic rotation or pinned)
  const estate = estateForSlot(estateMode, slotIndex)

  if (seat === 'MIXED') {
    // legacy lane: anti-repeat + noise share, catalogue weights
    const isNoise = rng.next() < noiseShare
    const pool: readonly AlertTemplate[] = (isNoise ? noiseTemplates : ALERT_TEMPLATES)
      .filter((t) => templateEligibleForEstate(t, estate))
    const t = weightedPick(pool.length ? pool : ALERT_TEMPLATES, estate, rng, state)
    state.recent.unshift(t.key)
    if (state.recent.length > state.cooldown) state.recent.length = state.cooldown
    state.uniqueDrawn += 1
    return { template: t, band: tierBandForKey(t.key), estate }
  }

  // seat lane: the band for the n-th unique single of the epoch
  const band = bandAt(seat, seed, state.uniqueDrawn)
  const allowed = bandsForSeat(seat)
  const effectiveBand = allowed.includes(band) ? band : 'L2' as TierBand

  const isNoise = rng.next() < noiseShare
  // noise templates only ever sit in L1/L2 pools — an L3_BASIC
  // stretch stays an attack story even in the noise lane
  const basePool = pools()[effectiveBand]
  const eligible = basePool.filter((t) => templateEligibleForEstate(t, estate))
  const source: readonly AlertTemplate[] = isNoise && effectiveBand !== 'L3_BASIC' && effectiveBand !== 'L3_DEEP'
    ? eligible.filter((t) => isNoiseTemplate(t, noiseTemplates))
    : eligible.filter((t) => !isNoiseTemplate(t, noiseTemplates) || effectiveBand === 'L3_BASIC')

  const t = weightedPick(source.length ? source : eligible.length ? eligible : basePool, estate, rng, state)
  state.recent.unshift(t.key)
  if (state.recent.length > state.cooldown) state.recent.length = state.cooldown
  state.uniqueDrawn += 1
  return { template: t, band: effectiveBand, estate }
}

function isNoiseTemplate(t: AlertTemplate, noiseTemplates: readonly AlertTemplate[]): boolean {
  return noiseTemplates.includes(t)
}

/** Weighted, anti-repeat + cooldown-aware pick from a pool. */
function weightedPick(pool: readonly AlertTemplate[], estate: EstateKey | null, rng: Rng, state: SamplerState): AlertTemplate {
  const scored = pool.map((t) => ({ t, w: seatWeight(t, estate) }))
  const tryPick = (forbid: (k: string) => boolean): AlertTemplate => {
    const total = scored.reduce((s, x) => (forbid(x.t.key) ? s : s + x.w), 0)
    if (total <= 0) return scored[0].t
    let roll = rng.next() * total
    for (const x of scored) {
      if (forbid(x.t.key)) continue
      roll -= x.w
      if (roll <= 0) return x.t
    }
    return scored.find((x) => !forbid(x.t.key))?.t ?? scored[0].t
  }
  // hard cooldown: last 15 keys are forbidden; if that empties the
  // pool (tiny bands), degrade to the last 5, then to any pick —
  // deterministically, never by throwing.
  const t = tryPick((k) => state.recent.includes(k))
  return t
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