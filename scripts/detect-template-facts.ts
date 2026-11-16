// ============================================================
// v68 Batch C detector — enumerate fact/entity re-draw bugs in
// alert templates BEFORE fixing them.
//
// Bug class (v67 review, domain item a): a template's gen() draws
// the SAME semantic fact (attacker IP, victim host, username,
// attempt count, recipient count…) independently at several call
// sites (description / title / rawLog / structured fields), so the
// alert can contradict itself (srcIP field ≠ IP inside rawLog,
// "35 attempts" in description vs "(240 similar events)" in log).
//
// Static analysis: split each template block, count helper calls
// (ext/int/host/wkst/user/dom) and duplicate rr(x,y) ranges.
// Report per file:key:line — the fix hoists one const per fact.
// ============================================================
import { readFileSync } from 'node:fs'

const HELPERS = ['ext', 'int', 'host', 'wkst', 'user', 'dom'] as const
const B_HELPERS = ['extPick', 'intIp', 'intHost', 'wsHost', 'intUser', 'domPick'] as const
const FILES = [
  'src/lib/soc/shared/templates.ts',
  'src/lib/soc/shared/catalogue-v601-b1.ts',
  'src/lib/soc/shared/catalogue-v601-b2.ts',
  'src/lib/soc/shared/catalogue-v601-b3.ts',
  'src/lib/soc/shared/catalogue-v601-b4.ts',
]

interface Block {
  file: string
  key: string
  startLine: number // 1-based line of `key: '...'`
  lines: string[]
}

function splitBlocks(src: string, file: string): Block[] {
  const lines = src.split('\n')
  const blocks: Block[] = []
  let cur: Block | null = null
  const keyRe = /^\s{2,4}key: '([a-z0-9-]+)',$/
  const keyInlineRe = /^\s{2,4}key: '([a-z0-9-]+)',\s+type:/
  const mkRe = /^\s*mk\('([a-z0-9-]+)'/
  const endRe = /^\s*\{$|^\s*\},?$/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i]!.match(keyRe) ?? lines[i]!.match(keyInlineRe) ?? lines[i]!.match(mkRe)
    if (m) {
      cur = { file, key: m[1]!, startLine: i + 1, lines: [] }
      blocks.push(cur)
    } else if (cur) {
      // a top-level `],` closes the template array
      if (/^\],$/.test(lines[i]!)) { cur = null; continue }
      cur.lines.push(lines[i]!)
    }
  }
  return blocks
}

const findings: string[] = []
for (const file of FILES) {
  const src = readFileSync(file, 'utf8')
  for (const b of splitBlocks(src, file)) {
    // --- entity helper multi-draws ---
    for (const h of [...HELPERS, ...B_HELPERS]) {
      // match `ext(ctx)` / `ext()` / `intHost(ctx, 'salt')` (salted = SECOND
      // distinct entity by design — not a duplicate draw — so salted calls
      // are excluded below by requiring no second arg)
      const re = new RegExp(`\\b${h}\\(\\s*(?:ctx\\s*)?(?:ctx)?\\s*\\)`, 'g')
      const count = b.lines.join('\n').match(re)?.length ?? 0
      if (count >= 2) {
        findings.push(`${file}:${b.startLine} ${b.key} — ${h}(ctx) ×${count}`)
      }
    }
    // --- identical pick([...]) literals drawn twice (e.g. replay_country) ---
    const text = b.lines.join('\n')
    const pickMatches = [...text.matchAll(/\bpick\(\[[^\]]*\]\)/g)]
    const byPick = new Map<string, number>()
    for (const m of pickMatches) {
      const k = m[0]!
      byPick.set(k, (byPick.get(k) ?? 0) + 1)
    }
    for (const [k, n] of byPick) {
      if (n >= 2) findings.push(`${file}:${b.startLine} ${b.key} — pick(literal) ×${n}: ${k.slice(0, 60)}`)
    }
    // --- duplicate numeric ranges rr(a,b) ---
    const rrMatches = [...text.matchAll(/\brr\((\d+),\s*(\d+)\)/g)]
    const byRange = new Map<string, number>()
    for (const m of rrMatches) {
      const k = `${m[1]},${m[2]}`
      byRange.set(k, (byRange.get(k) ?? 0) + 1)
    }
    for (const [k, n] of byRange) {
      if (n >= 2) findings.push(`${file}:${b.startLine} ${b.key} — rr(${k}) ×${n}`)
    }
    // --- duplicate hex(len) (hash reused across fields) ---
    const hexMatches = [...text.matchAll(/\bhex\((\d+)\)/g)]
    const byLen = new Map<string, number>()
    for (const m of hexMatches) {
      const k = m[1]!
      byLen.set(k, (byLen.get(k) ?? 0) + 1)
    }
    for (const [k, n] of byLen) {
      if (n >= 2 && Number(k) >= 6) findings.push(`${file}:${b.startLine} ${b.key} — hex(${k}) ×${n}`)
    }
  }
}

console.log(`total findings: ${findings.length}`)
for (const f of findings) console.log(f)
