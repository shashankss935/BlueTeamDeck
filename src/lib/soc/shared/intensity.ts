// ============================================================
// v58 — engine intensity tiers, shared by the soc-engine service
// and the platform (tests, docs, future UI hints).
// Extracted from mini-services/soc-engine/index.ts so the ladder
// is testable without booting the socket server.
//
// v58 semantics — a 5-tier ladder where ADVANCE is the default:
//   calm    → quiet shift (unchanged)
//   normal  → standard tempo (unchanged)
//   busy    → high volume (unchanged)
//   advance → NEW advanced-adversary tier: faster than busy, and
//             not just faster — 42% of generated alerts are
//             multi-step campaigns, single alerts bias toward
//             severe detections (Critical/High), and returning
//             adversaries come back twice as often. The tier a
//             graduated analyst should train on.
//   storm   → raw alert flood (unchanged — stays the extreme
//             stress tier, ABOVE advance)
// ============================================================
import { ALERT_TEMPLATES, weightedTemplate, type AlertTemplate } from './templates'

export interface IntensitySpec {
  key: string
  label: string
  desc: string
  /** ms between generated alerts, [min, max] */
  alertEvery: [number, number]
  /** chance a generated alert is an ATTACK CHAIN (campaign) */
  chainChance: number
}

export const INTENSITIES: Record<string, IntensitySpec> = {
  calm:    { key: 'calm',    label: 'Calm',    desc: 'Quiet shift — occasional alerts',                    alertEvery: [14000, 26000], chainChance: 0.08 },
  normal:  { key: 'normal',  label: 'Normal',  desc: 'Standard operations tempo',                          alertEvery: [7000, 14000],  chainChance: 0.14 },
  busy:    { key: 'busy',    label: 'Busy',    desc: 'High alert volume — prioritize ruthlessly',          alertEvery: [3500, 7000],   chainChance: 0.22 },
  advance: { key: 'advance', label: 'Advance', desc: 'Advanced adversaries — fast campaigns, severe hits', alertEvery: [2600, 5200],  chainChance: 0.42 },
  storm:   { key: 'storm',   label: 'Storm',   desc: 'Alert flood — SOC stress conditions',                alertEvery: [1600, 3600],   chainChance: 0.30 },
}

/** v58: the tier a fresh installation trains at. Advance — the
 *  engine defaults to advanced adversaries from now on. */
export const DEFAULT_INTENSITY = 'advance'

/** Resolve any string to a valid intensity key: known keys pass
 *  through, anything else (including unset/empty) resolves to the
 *  default. Exported for the engine's env + file resolution. */
export function resolveIntensityKey(raw: string | undefined | null): string {
  const k = (raw ?? '').trim().toLowerCase()
  return k && INTENSITIES[k] ? k : DEFAULT_INTENSITY
}

/** Ordered tier list (UI select, docs). */
export function intensityLadder(): IntensitySpec[] {
  return Object.values(INTENSITIES)
}

// ------------------------------------------------------------
// v58 — advance-tier adversary behavior (pure, testable)
// ------------------------------------------------------------

/** advance: how the engine biases SINGLE alerts toward severe
 *  detections (Critical/High) — an advanced adversary lands real
 *  attacks, not scanner noise. Weighted pick among the severe
 *  subset of the shared catalogue, no duplicated data. */
const SEVERE = new Set(['Critical', 'High'])
export function advanceSevereTemplate(): AlertTemplate {
  const inScope = ALERT_TEMPLATES.filter((t) => SEVERE.has(t.severity))
  if (!inScope.length) return weightedTemplate()
  const total = inScope.reduce((s, t) => s + t.weight, 0)
  let roll = Math.random() * total
  for (const t of inScope) {
    roll -= t.weight
    if (roll <= 0) return t
  }
  return inScope[0]
}

/** advance: chance the next campaign is a RETURNING adversary
 *  (fresh actor otherwise). Doubles the historical 30%. */
export const ADVANCE_RETURN_CHANCE = 0.6

/** advance: campaigns pick the longest, most multi-step chains —
 *  an advanced adversary runs the full kill chain, not a 2-step
 *  smash-and-grab. Pure preference order on CHAINS. */
export function advanceChainPick<T extends { steps: Array<unknown> }>(chains: T[]): T {
  if (!chains.length) throw new Error('advanceChainPick: empty chains')
  // prefer 4+ step chains, then 3, then any; tie-break random
  const rank = (c: T) => c.steps.length >= 4 ? 0 : c.steps.length === 3 ? 1 : 2
  const best = Math.min(...chains.map(rank))
  const top = chains.filter((c) => rank(c) === best)
  return top[Math.floor(Math.random() * top.length)]
}
