// ============================================================
// v122 — SEVERITY TARGETS FROM LIVE MEASURED DATA (the v63
// "severity targets from live measured data" core-subset).
//
// The target table below is CALIBRATED FROM MEASUREMENT, not invented:
// the v69c ingest-503 investigation tapped the live engine at advance
// tempo for 150 s and tallied the served snapshot as Low 40 /
// Medium 25 / High 21 / Critical 14 (of 100) — a real-SOC pyramid with
// low-severity volume dominant. Those measured shares are the 'advance'
// targets verbatim; calmer tiers lean further toward Low/Medium (less
// storm-driven criticals), storm leans into High/Critical. When a new
// live measurement lands, THIS table is the single place to update.
//
// The engine measures its own rolling severity mix (last N generated),
// reports measured + target + drift in engine:status and /metrics, and
// the drift gauge makes target-vs-reality auditable forever after.
// ============================================================

import type { Severity } from './ids'

export type SevMix = Record<Severity, number> // shares, sum ≈ 1 (Info optional, may be 0)

/** measured at advance tempo (v69c, 150 s socket tap + served snapshot) */
const MEASURED_ADVANCE: SevMix = { Critical: 0.14, High: 0.21, Medium: 0.25, Low: 0.40, Info: 0.00 }

/** per-intensity severity targets — the advance row is the v69c measurement;
 * the others are principled interpolations around it (calm = volume of
 * routine noise; storm = critical-heavy). Update from live measurement. */
export const SEVERITY_TARGETS: Record<string, SevMix> = {
  calm:    { Critical: 0.06, High: 0.14, Medium: 0.30, Low: 0.50, Info: 0.00 },
  normal:  { Critical: 0.10, High: 0.18, Medium: 0.27, Low: 0.45, Info: 0.00 },
  busy:    { Critical: 0.12, High: 0.20, Medium: 0.26, Low: 0.42, Info: 0.00 },
  advance: MEASURED_ADVANCE,
  storm:   { Critical: 0.22, High: 0.28, Medium: 0.24, Low: 0.26, Info: 0.00 },
}

export const SEVERITY_WINDOW = 500 // rolling measurement window (generated alerts)

const SEVS: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']

/** measured shares from raw counts (unknown severities land nowhere; an
 *  empty window returns all-zero shares rather than NaN) */
export function mixFromCounts(counts: Record<string, number>): SevMix {
  const mix: SevMix = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
  let total = 0
  for (const s of SEVS) {
    const n = counts[s] ?? 0
    mix[s] = n
    total += n
  }
  if (total > 0) for (const s of SEVS) mix[s] = mix[s] / total
  return mix
}

/** max absolute share difference between measured and target — the drift
 *  gauge. A mix within ±0.10 of every target share reads as on-target. */
export function severityDrift(measured: SevMix, target: SevMix): number {
  let worst = 0
  for (const s of SEVS) worst = Math.max(worst, Math.abs((measured[s] ?? 0) - (target[s] ?? 0)))
  return worst
}

/** the on-target band (documented tolerance for the drift gauge) */
export const SEVERITY_DRIFT_TOLERANCE = 0.10
