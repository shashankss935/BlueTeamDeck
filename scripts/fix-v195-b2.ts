// ============================================================
// v195 FIX B2 — the stragglers. The first pass appended owners
// only when the OLD literal matched exactly; certs whose tracks
// arrays had been reordered or already contained the owner were
// skipped. This pass enforces the invariant directly in the file:
// tracks = declared order ∪ owners of referenced modules, in
// canonical course order. Also fixes the two drill topics that
// are not real topics of the cert's own bank (ccnp-encor and
// arista-ace-a reference 'Cloud Operations' from the WIRE bank,
// which does not carry it — swap to a real wire topic).
// ============================================================
import { CERT_EXAMS } from '../src/lib/soc/academy-cert-catalog'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'
import fs from 'node:fs'

const TRACK_OF_MODULE = new Map<string, string>()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)

const ORDER = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']

// the repairs, as (slug → final tracks) computed from module owners
const target = new Map<string, string[]>()
for (const cert of CERT_EXAMS) {
  const owners = new Set<string>()
  for (const d of cert.domains) for (const mid of d.modules) {
    const owner = TRACK_OF_MODULE.get(mid)
    if (owner) owners.add(owner)
  }
  const tracks = ORDER.filter((t) => cert.tracks.includes(t) || owners.has(t))
  target.set(cert.slug, tracks)
}

let src = fs.readFileSync('src/lib/soc/academy-cert-catalog.ts', 'utf8')
let patched = 0

// patch each cert's tracks literal inside its own block. Walk the file,
// find each slug: '...' then the next tracks: [...] in that block.
const lines = src.split('\n')
let i = 0
while (i < lines.length) {
  const m = lines[i]!.match(/^    slug: '([a-z0-9-]+)',$/)
  if (m) {
    const slug = m[1]!
    const want = target.get(slug)
    if (want) {
      // find the tracks literal within the next 8 lines
      for (let j = i + 1; j <= i + 8; j++) {
        const tm = lines[j]?.match(/^    tracks: \[.*\],$/)
        if (tm) {
          const newLit = `    tracks: [${want.map((t) => `'${t}'`).join(', ')}],`
          if (lines[j] !== newLit) {
            lines[j] = newLit
            patched++
            console.log(`  ${slug}: tracks → ${want.join(',')}`)
          }
          break
        }
      }
    }
  }
  i++
}
src = lines.join('\n')

// repair the two bad drill topics (wire bank does not carry 'Cloud Operations')
const wireTopics = new Set(BASE_BANKS.wire?.questions.map((q) => q.topic) ?? [])
console.log('\nwire bank has Virtualization topic?', wireTopics.has('Network Architecture & Zero Trust'))
let topicFixes = 0
for (const before of ['ccnp-encor', 'arista-ace-a']) {
  const cert = CERT_EXAMS.find((c) => c.slug === before)
  if (!cert) continue
  for (const d of cert.domains) {
    for (const tp of d.topics ?? []) {
      if (tp === 'Cloud Operations') {
        // nearest real wire topic for a virtualization/cloud-era domain
        const replacement = wireTopics.has('Network Architecture & Zero Trust') ? 'Network Architecture & Zero Trust' : [...wireTopics][0]!
        const oldL = `topics: ['${[...(d.topics ?? [])].join("', '")}']`
        // handled below in the generic pass
      }
    }
  }
}

// generic: replace any remaining drill-topic string that is not a real
// topic of the cert's bank, line by line in the catalog file
const BANK_OF_SOURCE: Record<string, string> = { easy: 'easy', medium: 'medium', hard: 'hard', wire: 'wire', cloud: 'cloud', det: 'det', cti: 'cti' }
for (const cert of CERT_EXAMS) {
  const bankTopics = new Set((BASE_BANKS as Record<string, { questions: Array<{ topic: string }> }>)[cert.readiness.source]?.questions.map((q) => q.topic) ?? [])
  for (const d of cert.domains) {
    for (const tp of d.topics ?? []) {
      if (!bankTopics.has(tp)) {
        // choose a replacement: first declared topic that IS real, else 'Protocol Analysis' fallback for wire
        const fallback = (d.topics ?? []).find((t) => bankTopics.has(t)) ?? [...bankTopics][0]!
        const oldS = `'${tp}'`
        const newS = `'${fallback}'`
        if (src.includes(oldS)) {
          src = src.replace(oldS, newS)
          topicFixes++
          console.log(`  ${cert.slug} "${d.name}": drill topic '${tp}' → '${fallback}'`)
        } else {
          console.log(`  ⚠ ${cert.slug} "${d.name}": '${tp}' not found as literal`)
        }
      }
    }
  }
}

fs.writeFileSync('src/lib/soc/academy-cert-catalog.ts', src)
console.log(`\nFIX B2: ${patched} tracks patch(es), ${topicFixes} topic fix(es)`)
