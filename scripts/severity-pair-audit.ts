// ============================================================
// v50x Part G — the legacy severity-pair audit + normalization.
//
// MEASUREMENT FIRST (raw evidence): group every ALERT_TEMPLATE by
// its KEY_META rule, classify each template's drawn ground truth
// (TP / BTP / FP), and report every rule story whose benign twin
// fires at a severity that would let the severity chip decide the
// verdict (gap > 1 step, or a Low twin against a High/Critical TP).
//
//   bun run scripts/severity-pair-audit.ts            # measure only
//   bun run scripts/severity-pair-audit.ts --apply    # print the pass plan (no writes)
// ============================================================
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
// self-booting: assembly + severity normalization run on import (the
// audit measures the post-pass bank; raw pre-fix evidence lives in
// the Part G commit message + RESUME-PUSH-50x)
import '@/lib/soc/shared/severity-normalize'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { L1L2_WAVE1_PATTERNS } from '@/lib/soc/shared/patterns-l1l2-wave1'

const WAVE_KEYS = new Set(L1L2_WAVE1_PATTERNS.map((p) => p.key))
const ORDER: Record<string, number> = { Low: 0, Medium: 1, High: 2, Critical: 3 }
const cls = (g: string) => (/Benign/.test(g) ? 'BTP' : (/^True Positive$/.test(g) ? 'TP' : 'FP'))

interface Row {
  rule: string
  tpKey: string
  tpSev: string
  twinKey: string
  twinSev: string
  twinCls: string
  gap: number
  legacy: boolean
}

const byRule = new Map<string, Array<{ key: string; sev: string; cls: string; legacy: boolean }>>()
for (const t of ALERT_TEMPLATES) {
  const rule = metaForKey(t.key)?.rule
  if (!rule) continue
  const drawn = t.gen(undefined)
  const c = cls(String(drawn.groundTruth))
  const arr = byRule.get(rule) ?? []
  arr.push({ key: t.key, sev: String(drawn.severity), cls: c, legacy: !WAVE_KEYS.has(t.key) })
  byRule.set(rule, arr)
}

const pairs: Row[] = []
const unpaired: string[] = []
for (const [rule, arr] of byRule) {
  const tps = arr.filter((a) => a.cls === 'TP')
  const twins = arr.filter((a) => a.cls !== 'TP')
  if (tps.length === 1 && twins.length === 1) {
    const tp = tps[0]!
    const twin = twins[0]!
    pairs.push({
      rule,
      tpKey: tp.key, tpSev: tp.sev,
      twinKey: twin.key, twinSev: twin.sev, twinCls: twin.cls,
      gap: ORDER[tp.sev]! - ORDER[twin.sev]!,
      legacy: tp.legacy && twin.legacy,
    })
  } else if (tps.length > 0) {
    unpaired.push(`${rule}: ${tps.length} TP + ${twins.length} benign -> ${arr.map((a) => a.key).join(', ')}`)
  }
}

const mispaired = pairs.filter((p) => p.gap > 1 || (ORDER[p.tpSev]! >= 2 && p.twinSev === 'Low'))
const legacyMispaired = mispaired.filter((p) => p.legacy)
const waveMispaired = mispaired.filter((p) => !p.legacy)

console.log('=== severity-pair audit (rule-paired stories in the full 701 bank) ===')
console.log(`rule-paired stories: ${pairs.length} (legacy ${pairs.filter((p) => p.legacy).length}, wave ${pairs.filter((p) => !p.legacy).length})`)
console.log(`mispaired (gap > 1 step or Low-vs-High/Critical): ${mispaired.length} (legacy ${legacyMispaired.length}, wave ${waveMispaired.length})`)
console.log('')
console.log('--- mispaired legacy pairs (the 41-severity debt) ---')
for (const p of legacyMispaired) {
  console.log(`${p.rule}: TP ${p.tpKey} [${p.tpSev}] vs ${p.twinCls} ${p.twinKey} [${p.twinSev}] gap=${p.gap} -> target ${['Low', 'Medium', 'High', 'Critical'][Math.max(ORDER[p.tpSev]! - 1, 0)]}`)
}
if (legacyMispaired.length === 0) console.log('(none — the legacy debt is already normalized)')
console.log('')
console.log('--- mispaired wave pairs (must be zero — Part E equalized these) ---')
for (const p of waveMispaired) console.log(`${p.rule}: TP ${p.tpKey} [${p.tpSev}] vs ${p.twinCls} ${p.twinKey} [${p.twinSev}] gap=${p.gap}`)
if (unpaired.length) {
  console.log('')
  console.log('--- rule groups that are NOT one-TP-one-benign (no action) ---')
  for (const u of unpaired) console.log(u)
}
console.log('')

// severity distribution over the whole bank (the queue-shape lens)
const dist = new Map<string, number>()
for (const t of ALERT_TEMPLATES) {
  const s = String(t.gen(undefined).severity)
  dist.set(s, (dist.get(s) ?? 0) + 1)
}
console.log('--- whole-bank severity distribution (draw level, one draw per template) ---')
for (const [sev, n] of [...dist.entries()].sort((a, b) => ORDER[a[0]]! - ORDER[b[0]]!)) {
  console.log(`${sev}: ${n} (${((n / ALERT_TEMPLATES.length) * 100).toFixed(1)}%)`)
}

// severity-truth association, draw level (the Cramér's V lens)
const truthSev = new Map<string, Map<string, number>>()
for (const t of ALERT_TEMPLATES) {
  const drawn = t.gen(undefined)
  const c = cls(String(drawn.groundTruth))
  const m = truthSev.get(c) ?? new Map<string, number>()
  m.set(String(drawn.severity), (m.get(String(drawn.severity)) ?? 0) + 1)
  truthSev.set(c, m)
}
const classes = [...truthSev.keys()].sort()
const sevs = ['Low', 'Medium', 'High', 'Critical']
const n = classes.reduce((s, c) => s + [...(truthSev.get(c)!.values() ?? [])].reduce((x, y) => x + y, 0), 0)
let chi2 = 0
for (const c of classes) {
  const rowTotal = sevs.reduce((s, sv) => s + (truthSev.get(c)?.get(sv) ?? 0), 0)
  for (const sv of sevs) {
    const colTotal = classes.reduce((s, c2) => s + (truthSev.get(c2)?.get(sv) ?? 0), 0)
    const observed = truthSev.get(c)?.get(sv) ?? 0
    const expected = (rowTotal * colTotal) / Math.max(1, n)
    if (expected > 0) chi2 += (observed - expected) ** 2 / expected
  }
}
const k = Math.min(classes.length, sevs.length)
const cramersV = Math.sqrt(chi2 / (n * (k - 1)))
console.log('')
console.log(`draw-level severity-truth Cramér's V over the bank: ${cramersV.toFixed(3)} (was ≈0.45 pre-wave; target: materially down after the legacy pass)`)
