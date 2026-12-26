// ============================================================
// v50x (master prompt §2.6) — the severity/confidence
// INDEPENDENCE gate.
//
// Severity measures potential impact; confidence measures evidence
// strength. Over the full drawn corpus they must NOT be strongly
// correlated: |Spearman ρ| < 0.15 (the §2.6 target).
//
// Pre-fix measurement (scripts/resume-stats-evidence.ts):
//   ρ = 0.599 — Critical→High 149/161, High→High 198/288,
//   Low→Low 63/90 (the authored diagonal).
// Fix: src/lib/soc/shared/confidence-decorrelate.ts (self-booting,
// chained after the severity pass via severity-normalize).
//
// This file deliberately does NOT import the pass modules directly:
// like tests/severity-preload-pin.test.ts it passes only because
// bunfig.toml's [test] preload boots the full pass chain
// (severity-normalize → confidence-decorrelate) before templates
// are imported here.
// ============================================================
import { test, expect } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '@/lib/soc/shared/templates'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { CONFIDENCE_RESTAMPED } from '@/lib/soc/shared/confidence-decorrelate'

const SEV_ORDER: Record<string, number> = { Info: 0, Low: 1, Medium: 2, High: 3, Critical: 4 }
const CONF_ORDER: Record<string, number> = { Low: 1, Medium: 2, High: 3 }

/** Spearman rank correlation, average ranks for ties. */
function spearman(xs: number[], ys: number[]): number {
  const rank = (v: number[]) => {
    const idx = v.map((x, i) => [x, i] as [number, number]).sort((a, b) => a[0] - b[0])
    const r = new Array<number>(v.length)
    let i = 0
    while (i < idx.length) {
      let j = i
      while (j + 1 < idx.length && idx[j + 1]![0] === idx[i]![0]) j++
      const avg = (i + j) / 2 + 1
      for (let k = i; k <= j; k++) r[idx[k]![1]] = avg
      i = j + 1
    }
    return r
  }
  const rx = rank(xs), ry = rank(ys)
  const n = xs.length
  const mx = rx.reduce((a, b) => a + b, 0) / n
  const my = ry.reduce((a, b) => a + b, 0) / n
  let num = 0, dx = 0, dy = 0
  for (let i = 0; i < n; i++) { num += (rx[i]! - mx) * (ry[i]! - my); dx += (rx[i]! - mx) ** 2; dy += (ry[i]! - my) ** 2 }
  return num / Math.sqrt(dx * dy)
}

test('[§2.6] severity and confidence are independent over the drawn corpus (|rho| < 0.15)', () => {
  const sev: number[] = []
  const conf: number[] = []
  for (const t of ALERT_TEMPLATES) {
    const a = t.gen(undefined)
    const c = metaForKey(t.key)?.confidence ?? 'Medium'
    sev.push(SEV_ORDER[a.severity] ?? 0)
    conf.push(CONF_ORDER[c] ?? 2)
  }
  const rho = spearman(sev, conf)
  // raw evidence in the failure text: the measured rho on failure
  expect(Math.abs(rho)).toBeLessThan(0.15)
})

test('[§2.6] the pass actually restamped the authored diagonal (non-zero, bounded)', () => {
  expect(CONFIDENCE_RESTAMPED).toBeGreaterThan(100)
  expect(CONFIDENCE_RESTAMPED).toBeLessThan(ALERT_TEMPLATES.length)
})

test('[§2.6] both realism poles exist after the pass: noisy high-impact AND tuned low-risk detections', () => {
  let hiSevLowConf = 0
  let loSevHighConf = 0
  for (const t of ALERT_TEMPLATES) {
    const a = t.gen(undefined)
    const c = metaForKey(t.key)?.confidence ?? 'Medium'
    if ((a.severity === 'High' || a.severity === 'Critical') && c === 'Low') hiSevLowConf++
    if ((a.severity === 'Low' || a.severity === 'Info') && c === 'High') loSevHighConf++
  }
  expect(hiSevLowConf).toBeGreaterThan(10)
  expect(loSevHighConf).toBeGreaterThan(10)
})

test('[§2.6] buildAlert surfaces the decorrelated confidence end to end (detectionConfidence + risk input)', () => {
  // find a restamped High-sev template and verify the BUILT alert
  // carries the restamped confidence (not the authored diagonal)
  const sample = ALERT_TEMPLATES.filter((t) => {
    const a = t.gen(undefined)
    const c = metaForKey(t.key)?.confidence ?? 'Medium'
    return a.severity === 'High' && c === 'Low'
  }).slice(0, 5)
  expect(sample.length).toBeGreaterThan(0)
  for (const t of sample) {
    const built = buildAlert(t)
    expect(built.detectionConfidence).toBe('Low')
    expect(built.enrichment.detectionConfidence).toBe('Low')
  }
})
