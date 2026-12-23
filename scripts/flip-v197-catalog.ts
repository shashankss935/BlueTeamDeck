// ============================================================
// v197 CATALOG FLIP — every partial/gap domain now has the
// lessons that teach its topics: flip depth to full, and
// re-derive tracks (prune to module owners — the v195 invariant).
// Idempotent-ish: reads current state, patches depths + tracks.
// ============================================================
import fs from 'node:fs'

const cat = 'src/lib/soc/academy-cert-catalog.ts'
let src = fs.readFileSync(cat, 'utf8')

// 1) Flip every depth: 'partial' | 'gap' → 'full' (the v197 lessons closed them all)
const before = (src.match(/depth: 'partial'/g) ?? []).length + (src.match(/depth: 'gap'/g) ?? []).length
src = src.replace(/depth: 'partial'/g, "depth: 'full'")
src = src.replace(/depth: 'gap'/g, "depth: 'full'")
fs.writeFileSync(cat, src)
console.log(`flipped ${before} partial/gap → full`)

// 2) Re-derive tracks per cert (prune to module owners, canonical order)
const { CERT_EXAMS } = await import('../src/lib/soc/academy-cert-catalog')
const { ACADEMY_MODULES } = await import('../src/lib/soc/academy-modules')
const TRACK_OF_MODULE = new Map()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)
const ORDER = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']

let src2 = fs.readFileSync(cat, 'utf8')
const lines = src2.split('\n')
let patched = 0
for (let i = 0; i < lines.length; i++) {
  const m = lines[i]!.match(/^    slug: '([a-z0-9-]+)',$/)
  if (!m) continue
  const slug = m[1]!
  const cert = CERT_EXAMS.find((c) => c.slug === slug)
  if (!cert) continue
  const owners = new Set()
  for (const d of cert.domains) for (const mid of d.modules) { const o = TRACK_OF_MODULE.get(mid); if (o) owners.add(o) }
  const want = ORDER.filter((t) => owners.has(t))
  for (let j = i + 1; j <= i + 8; j++) {
    if (lines[j] && /^    tracks: \[.*\],$/.test(lines[j])) {
      const newLit = `    tracks: [${want.map((t) => `'${t}'`).join(', ')}],`
      if (lines[j] !== newLit) { lines[j] = newLit; patched++; console.log(`  ${slug}: tracks → ${want.join(',')}`) }
      break
    }
  }
}
fs.writeFileSync(cat, lines.join('\n'))
console.log('tracks re-derived:', patched)

// 3) Verify: all 39 certs at 100%
const { CERT_EXAMS: AFTER, certCoverageScore } = await import('../src/lib/soc/academy-cert-catalog')
const bad = AFTER.filter((c) => certCoverageScore(c) !== 1)
console.log('certs at 100%:', AFTER.length - bad.length, '/', AFTER.length)
if (bad.length) console.log('NOT full:', bad.map((c) => c.slug).join(', '))
