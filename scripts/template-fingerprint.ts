// ============================================================
// v50x Part D — the behaviour-fingerprint dedup GATE + REPORT.
//
//   bun scripts/template-fingerprint.ts          # gate + report
//   exit 0 = clean (no near-duplicates), 1 = near-duplicates found
//
// The distinctness contract (the user's rule): every alert type must
// differ in detection logic, telemetry source, attacker/benign
// behaviour, evidence pivots and analyst decision — never "one type
// copied with different names/users/hosts/IPs/severity".
//
// Fingerprint (behaviour, not name):
//   source | type | mitreId | KEY_META category | truth class
// Two templates sharing ALL five dimensions are COLLISION CANDIDATES
// (the same detection story). A candidate pair is a NEAR-DUPLICATE
// when the narrative overlap is real: title+description token
// Jaccard >= 0.50 after stopword stripping. TP vs its benign twin
// never collide (truth class differs BY DESIGN — pairing is the
// teaching device, not duplication).
//
// The report prints: distinct count, near-duplicate count removed,
// per-category coverage and examples, plus the 13 required L1/L2
// lanes mapped from sources/categories/keywords.
// ============================================================
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { metaForKey } from '../src/lib/soc/shared/evidence'
import { writeFileSync, mkdirSync } from 'node:fs'

type AlertLike = {
  title: string; description: string; mitreId: string; groundTruth: string
  type: string; source: string
}

interface Row { key: string; fp: string; alert: AlertLike; category: string }

const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'on', 'in', 'for', 'and', 'or', 'with', 'from', 'by', 'is', 'was', 'at', 'as', 'this', 'that', 'it', 'into', 'then', 'an', 'their', 'its'])

function tokens(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))
}
function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0
  for (const t of a) if (b.has(t)) inter++
  return inter / (a.size + b.size - inter || 1)
}
function truthClass(t: string): string {
  if (/True Positive/i.test(t) && /Benign/i.test(t)) return 'BTP'
  if (/True Positive/i.test(t)) return 'TP'
  if (/Benign/i.test(t)) return 'BTP'
  return 'FP'
}

// ---------------- build rows ----------------
const rows: Row[] = []
const genFailures: Array<{ key: string; err: unknown }> = []
for (const t of ALERT_TEMPLATES) {
  let alert: AlertLike
  try {
    alert = t.gen(undefined) as unknown as AlertLike
    if (typeof alert.why !== 'string' && !('why' in (alert as object))) { /* why optional on AlertContent? keep */ }
  } catch (err) {
    genFailures.push({ key: t.key, err })
    continue
  }
  const category = metaForKey(t.key)?.category ?? '(unregistered)'
  rows.push({
    key: t.key,
    category,
    alert,
    fp: [t.source, t.type, alert.mitreId, category, truthClass(alert.groundTruth)].join('|'),
  })
}

// ---------------- collision candidates + near-dupes ----------------
const groups = new Map<string, Row[]>()
for (const r of rows) {
  const arr = groups.get(r.fp) ?? []
  arr.push(r)
  groups.set(r.fp, arr)
}

const nearDupes: Array<{ a: string; b: string; score: number; fp: string }> = []
for (const [fp, members] of groups) {
  if (members.length < 2) continue
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const x = members[i]!, y = members[j]!
      const score = jaccard(
        tokens(x.alert.title + ' ' + x.alert.description),
        tokens(y.alert.title + ' ' + y.alert.description),
      )
      if (score >= 0.5) nearDupes.push({ a: x.key, b: y.key, score, fp })
    }
  }
}

// ---------------- category coverage ----------------
const byCategory = new Map<string, string[]>()
for (const r of rows) byCategory.set(r.category, [...(byCategory.get(r.category) ?? []), r.key])

// ---------------- the 13 required L1/L2 lanes ----------------
const LANE_RULES: Array<[string, (r: Row) => boolean]> = [
  ['identity/Entra/AD', (r) => r.category === 'Identity Security' || r.alert.source === 'IAM'],
  ['endpoint/EDR', (r) => r.alert.source === 'EDR' || r.category === 'Endpoint Security'],
  ['email/malware', (r) => r.alert.source === 'Email Gateway'],
  ['network/DNS/proxy', (r) => ['NDR', 'DNS Security', 'Web Proxy', 'Firewall', 'IDS/IPS', 'VPN Gateway', 'VPN'].includes(r.alert.source)],
  ['cloud/SaaS/K8s', (r) => ['CloudTrail', 'K8s Audit', 'SaaS Security', 'CSPM', 'Cloud Security'].includes(r.alert.source)],
  ['web/API', (r) => ['WAF', 'API Gateway', 'AppSec/RASP'].includes(r.alert.source)],
  ['finance/AML', (r) => r.alert.source === 'Core Banking'],
  ['AI/LLM', (r) => r.alert.source === 'AI Gateway' || r.category === 'AI Security'],
  ['DLP/insider', (r) => r.alert.source === 'DLP' || r.category === 'Insider Threat' || r.alert.source === 'Data Security'],
  ['vuln mgmt', (r) => r.category === 'Vulnerability' || r.alert.source === 'Vulnerability Management'],
  ['supply chain', (r) => r.alert.source === 'SCA' || /supply|postinstall|registry-poison|baseimage/i.test(r.key + r.alert.type)],
  ['helpdesk/RMM', (r) => /helpdesk|rmm|remote-support|service-desk|onboarding-job/i.test(r.key + ' ' + r.alert.type + ' ' + (metaForKey(r.key)?.rule ?? ''))],
  ['infostealer/AiTM/device-code/OAuth', (r) => /stealer|aitm|device-code|oauth|consent-|token-replay|session-theft|phish-kit/i.test(r.key + ' ' + r.alert.type + ' ' + (metaForKey(r.key)?.rule ?? ''))],
]

// ---------------- emit ----------------
const out: string[] = []
const p = (s = '') => out.push(s)

p('============================================================')
p(' BLUE TEAM DECK — L1/L2 ALERT BANK: fingerprint dedup report')
p(' generated ' + new Date().toISOString())
p('============================================================')
p()
p(`TOTAL alert templates          : ${rows.length}${genFailures.length ? ` (+${genFailures.length} gen-failures, see below)` : ''}`)
p(`DISTINCT behaviour fingerprints: ${groups.size}`)
p(`NEAR-DUPLICATES found          : ${nearDupes.length}${nearDupes.length === 0 ? '  (clean — gate passes)' : '  <<< GATE FAIL'}`)
p()
if (genFailures.length) {
  p('--- templates whose gen() throws (bank integrity issue) ---')
  for (const f of genFailures) p(`  ${f.key}: ${String((f.err as Error).message).slice(0, 90)}`)
  p()
}
if (nearDupes.length) {
  p('--- near-duplicate pairs (removed-before-merge discipline; exit 1) ---')
  for (const d of nearDupes) p(`  ${d.a}  ≈  ${d.b}   overlap=${d.score.toFixed(2)}   fp=${d.fp}`)
  p()
}
p('--- category coverage (KEY_META category) ---')
for (const [cat, keys] of [...byCategory.entries()].sort((a, b) => b[1].length - a[1].length)) {
  const ex = keys.slice(0, 2).join(', ')
  p(`  ${String(keys.length).padStart(4)}  ${cat.padEnd(32)} e.g. ${ex}`)
}
p()
p('--- the 13 required L1/L2 coverage lanes ---')
for (const [lane, rule] of LANE_RULES) {
  const hits = rows.filter(rule)
  const ex = hits.slice(0, 2).map((r) => r.key).join(', ')
  p(`  ${String(hits.length).padStart(4)}  ${lane.padEnd(34)} e.g. ${ex || '(gap — next wave target)'}`)
}
p()
p('--- truth-class balance (TP/FP/BTP across the whole bank) ---')
const truth = new Map<string, number>()
for (const r of rows) truth.set(truthClass(r.alert.groundTruth), (truth.get(truthClass(r.alert.groundTruth)) ?? 0) + 1)
for (const [k, v] of [...truth.entries()].sort()) p(`  ${k}: ${v}`)

const text = out.join('\n')
console.log(text)
mkdirSync('download', { recursive: true })
writeFileSync('download/l1l2-alert-report-wave1.txt', text + '\n')
console.log(`\n[written] download/l1l2-alert-report-wave1.txt`)
process.exit(nearDupes.length === 0 ? 0 : 1)
