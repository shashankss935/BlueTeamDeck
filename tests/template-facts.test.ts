// ============================================================
// v68 PERMANENT GATE — template fact-consistency (static source scan).
//
// Bug class (fixed in v68): a template's gen() drew the SAME semantic fact
// (attacker IP, victim host, username, counts) independently at several
// call sites, so description/rawLog/structured-fields could contradict
// each other ("35 attempts" vs "(240 similar events)", srcIP field ≠ IP
// inside rawLog). Fix: one hoisted const per fact.
//
// This gate scans the template sources and fails when any template calls
// an entity helper (ext/int/host/wkst/user/dom + batch variants) at MORE
// THAN ONE non-declaration call site, or draws the same rr(a,b) range in
// 2+ different object fields. Salted second-entity calls
// (intHost(ctx, 'second')) are BY DESIGN a second distinct entity — exempt.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const FILES = [
  'src/lib/soc/shared/templates.ts',
  'src/lib/soc/shared/catalogue-v601-b1.ts',
  'src/lib/soc/shared/catalogue-v601-b2.ts',
  'src/lib/soc/shared/catalogue-v601-b3.ts',
  'src/lib/soc/shared/catalogue-v601-b4.ts',
  'src/lib/soc/shared/catalogue-v602-intelwave.ts',
]

const HELPERS = ['ext', 'int', 'host', 'wkst', 'user', 'dom', 'extPick', 'intIp', 'intHost', 'wsHost', 'intUser', 'domPick']

/** split a template file into per-template blocks (key: or mk() to block closer) */
function splitBlocks(src: string, file: string): Array<{ key: string; line: number; text: string }> {
  const lines = src.split('\n')
  const blocks: Array<{ key: string; line: number; text: string }> = []
  const startRe = /^\s{2,4}key: '([a-z0-9-]+)'|^\s*mk\('([a-z0-9-]+)'/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i]!.match(startRe)
    if (!m) continue
    let end = i
    for (let j = i + 1; j < Math.min(lines.length, i + 60); j++) {
      if (/^  \},$/.test(lines[j]!) || /^  \}\)\),$/.test(lines[j]!)) { end = j; break }
    }
    if (end <= i) continue
    blocks.push({ key: (m[1] ?? m[2])!, line: i + 1, text: lines.slice(i, end + 1).join('\n') })
  }
  return blocks
}

describe('v68 template fact-consistency (one fact, one draw)', () => {
  const allBlocks: Array<{ file: string; key: string; line: number; text: string }> = []
  for (const f of FILES) allBlocks.push(...splitBlocks(readFileSync(f, 'utf8'), f).map((b) => ({ file: f, ...b })))

  test('every template file was found and parsed (≥120 templates)', () => {
    expect(allBlocks.length).toBeGreaterThanOrEqual(120)
  })

  test('no entity helper is drawn more than once per template (const decls excluded)', () => {
    const violations: string[] = []
    for (const b of allBlocks) {
      for (const h of HELPERS) {
        // unsalted call sites, NOT on a `const x = h(ctx)` declaration line
        const re = new RegExp(`\\b${h}\\(\\s*ctx\\s*\\)`, 'g')
        const perLine = b.text.split('\n')
        let draws = 0
        for (const l of perLine) {
          re.lastIndex = 0
          const n = (l.match(re) ?? []).length
          if (/^\s*const /.test(l)) continue // the single declaration draw
          draws += n
        }
        if (draws > 1) violations.push(`${b.file}:${b.line} ${b.key} — ${h}(ctx) ×${draws} outside the const decl`)
      }
    }
    expect(violations.join('\n')).toBe('')
  })

  test('no identical rr(a,b) range is drawn in two different object fields', () => {
    const violations: string[] = []
    for (const b of allBlocks) {
      const byRange = new Map<string, Set<string>>()
      for (const l of b.text.split('\n')) {
        if (/^\s*const /.test(l)) continue // hoisted decl is the ONE draw
        const field = /^\s{4,8}([a-zA-Z]+):/.exec(l)?.[1] ?? 'expr'
        for (const m of l.matchAll(/\brr\((\d+),\s*(\d+)\)/g)) {
          const k = `${m[1]},${m[2]}`
          if (!byRange.has(k)) byRange.set(k, new Set())
          byRange.get(k)!.add(field)
        }
      }
      for (const [k, fields] of byRange) {
        if (fields.size >= 2) violations.push(`${b.file}:${b.line} ${b.key} — rr(${k}) drawn independently in ${[...fields].join(' + ')}`)
      }
    }
    expect(violations.join('\n')).toBe('')
  })

  test('no identical pick([...]) literal is drawn twice (const decls excluded)', () => {
    const violations: string[] = []
    for (const b of allBlocks) {
      const seen = new Map<string, number>()
      for (const l of b.text.split('\n')) {
        if (/^\s*const /.test(l)) continue
        for (const m of l.matchAll(/\bpick\(\[[^\]\n]*\]\)/g)) {
          const k = m[0]!
          seen.set(k, (seen.get(k) ?? 0) + 1)
        }
      }
      for (const [k, n] of seen) if (n >= 2) violations.push(`${b.file}:${b.line} ${b.key} — ${k.slice(0, 50)} drawn ×${n}`)
    }
    expect(violations.join('\n')).toBe('')
  })
})
