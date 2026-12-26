// v50x resume evidence — the §2.6 statistical measurements:
// severity vs confidence Spearman correlation over the drawn corpus,
// L1/L2 level split, difficulty split, severity and confidence
// distributions reported SEPARATELY (they measure different things).
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { metaForKey } from '../src/lib/soc/shared/evidence'
import { levelsForKey } from '../src/lib/soc/shared/level-fit'

const SEV_ORDER: Record<string, number> = { Info: 0, Low: 1, Medium: 2, High: 3, Critical: 4 }
const CONF_ORDER: Record<string, number> = { Low: 1, Medium: 2, High: 3 }

// one draw per template — the template-level corpus (deterministic fields)
interface Row { sev: number; conf: number; levels: string[]; diff: string; truth: string }
const rows: Row[] = []
for (const t of ALERT_TEMPLATES) {
  const a = t.gen(undefined)
  const m = metaForKey(t.key)
  rows.push({
    sev: SEV_ORDER[a.severity] ?? 0,
    conf: CONF_ORDER[m?.confidence ?? 'Medium'] ?? 2,
    levels: levelsForKey(t.key),
    diff: String(t.difficulty ?? 'medium'),
    truth: String(a.groundTruth).startsWith('Benign') ? 'BTP' : (String(a.groundTruth) === 'False Positive' ? 'FP' : 'TP'),
  })
}

// Spearman rank correlation with average ranks for ties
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

const sev = rows.map((r) => r.sev)
const conf = rows.map((r) => r.conf)
console.log('=== §2.6 severity vs confidence (template corpus, n=' + rows.length + ') ===')
console.log('Spearman rho(severity, confidence) =', spearman(sev, conf).toFixed(3), '(target |rho| < 0.15)')

console.log('\n=== severity distribution (potential impact) ===')
const sevDist: Record<string, number> = {}
for (const r of rows) { const k = Object.entries(SEV_ORDER).find(([, v]) => v === r.sev)?.[0] ?? '?'; sevDist[k] = (sevDist[k] ?? 0) + 1 }
console.log(JSON.stringify(sevDist))

console.log('\n=== confidence distribution (evidence strength) — reported separately ===')
const confDist: Record<string, number> = {}
for (const r of rows) { const k = Object.entries(CONF_ORDER).find(([, v]) => v === r.conf)?.[0] ?? '?'; confDist[k] = (confDist[k] ?? 0) + 1 }
console.log(JSON.stringify(confDist))

console.log('\n=== level fit (L1/L2 wave target: never L3-only) ===')
const lvl: Record<string, number> = { L1: 0, L2: 0, 'L1+L2': 0, 'L3-incl': 0 }
for (const r of rows) {
  const s = r.levels.join('+')
  if (s === 'L1') lvl['L1']!++
  else if (s === 'L2') lvl['L2']!++
  else if (s === 'L1+L2') lvl['L1+L2']!++
  else lvl['L3-incl']!++
}
console.log(JSON.stringify(lvl))

console.log('\n=== difficulty split ===')
const diff: Record<string, number> = {}
for (const r of rows) diff[r.diff] = (diff[r.diff] ?? 0) + 1
console.log(JSON.stringify(diff))

console.log('\n=== severity x truth (Cramér\'s V quick re-check inputs) ===')
const byTruth: Record<string, Record<string, number>> = {}
for (const r of rows) {
  const k = Object.entries(SEV_ORDER).find(([, v]) => v === r.sev)?.[0] ?? '?'
  byTruth[r.truth] ??= {}
  byTruth[r.truth]![k] = (byTruth[r.truth]![k] ?? 0) + 1
}
console.log(JSON.stringify(byTruth))
