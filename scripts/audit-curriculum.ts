import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

const SPEC: Record<string, number> = {
  'SOC-101': 26, 'SOC-201': 24, 'SOC-301': 24, 'NET-401': 28,
  'CLOUD-401': 18, 'DET-401': 16, 'CTI-401': 16,
}

console.log('=== TRACK / LESSON COUNT AUDIT ===')
let total = 0, mismatch = 0
for (const t of ACADEMY_TRACKS) {
  total += t.lessons.length
  const expected = SPEC[t.code]
  const ok = expected === t.lessons.length ? 'OK' : `MISMATCH (spec ${expected})`
  if (expected !== t.lessons.length) mismatch++
  console.log(`${t.code.padEnd(10)} ${String(t.lessons.length).padStart(3)} lessons  tier=${t.tier}  ${ok}`)
}
console.log(`TOTAL: ${total} (spec 152)  mismatches: ${mismatch}`)

console.log('\n=== 13-SEGMENT STRUCTURE COVERAGE (per track) ===')
const FIELDS = ['intro','prereqs','objectives','sections','baseline','evidence','worked','mistakes','practice','interview','tips','refs','takeaway','killChain','summary'] as const
for (const t of ACADEMY_TRACKS) {
  const n = t.lessons.length
  const cov: Record<string, number> = {}
  for (const f of FIELDS) cov[f] = 0
  for (const l of t.lessons) {
    for (const f of FIELDS) {
      const v = (l as any)[f]
      if (Array.isArray(v) ? v.length > 0 : v) cov[f]++
    }
  }
  console.log(`\n${t.code} (${n} lessons):`)
  console.log('  ' + FIELDS.map(f => `${f}:${cov[f]}/${n}`).join('  '))
}

console.log('\n=== ID DUPLICATES ACROSS TRACKS ===')
const seen = new Map<string, string[]>()
for (const t of ACADEMY_TRACKS) for (const l of t.lessons) {
  seen.set(l.id, [...(seen.get(l.id) ?? []), t.code])
}
let dups = 0
for (const [id, codes] of seen) if (codes.length > 1) { dups++; console.log(`  DUP ${id}: ${codes.join(', ')}`) }
console.log(`duplicate ids: ${dups}`)

console.log('\n=== SECTION COUNT (concepts) ===')
for (const t of ACADEMY_TRACKS) {
  const secCounts = t.lessons.map(l => l.sections.length)
  const zero = secCounts.filter(c => c === 0).length
  const min = Math.min(...secCounts), max = Math.max(...secCounts)
  console.log(`${t.code}: sections/lesson min=${min} max=${max} zero-section lessons=${zero}`)
}
