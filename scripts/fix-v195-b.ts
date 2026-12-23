// ============================================================
// v195 FIX B — repair the cert catalog's tracks arrays and the
// one bad drill topic.
//
// Rule: a cert's tracks = the courses of the modules its domains
// actually reference (superset of what was declared). This makes
// certsForTrack/cert chips, the Cert Prep deep-link and the Exam
// Center coverage honest — every module a cert leans on belongs
// to a course the cert names.
// The bad topic: vmware-vcp-nv's NSX domain referenced a topic
// string that is not in the cloud bank — swap to a real one.
// ============================================================
import { CERT_EXAMS, type CertExam } from '../src/lib/soc/academy-cert-catalog'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'
import fs from 'node:fs'

const TRACK_OF_MODULE = new Map<string, string>()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)

const cloudTopics = new Set(BASE_BANKS.cloud?.questions.map((q) => q.topic) ?? [])
console.log('cloud bank topics:', [...cloudTopics].join(' | '))

const out: CertExam[] = CERT_EXAMS.map((cert) => {
  // 1. tracks := union of the owners of every referenced module
  const owners = new Set<string>()
  for (const d of cert.domains) for (const mid of d.modules) {
    const owner = TRACK_OF_MODULE.get(mid)
    if (owner) owners.add(owner)
  }
  // keep declared order first, append new owners in course order
  const ORDER = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
  const tracks = [...cert.tracks.filter((t) => owners.has(t) || ORDER.includes(t)), ...ORDER.filter((t) => owners.has(t) && !cert.tracks.includes(t))]
  const fixed: CertExam = { ...cert, tracks }
  // 2. repair drill topics that are not in the cert's bank
  const bankTopics = new Set((BASE_BANKS as Record<string, { questions: Array<{ topic: string }> }>)[cert.readiness.source]?.questions.map((q) => q.topic) ?? [])
  if (cert.slug === 'vmware-vcp-nv') {
    fixed.domains = cert.domains.map((d) => ({
      ...d,
      topics: (d.topics ?? []).map((tp) => (bankTopics.has(tp) ? tp : 'Cloud Operations')),
    }))
  }
  return fixed
})

// write the repaired catalog back in the same literal style
let src = fs.readFileSync('src/lib/soc/academy-cert-catalog.ts', 'utf8')
let patched = 0
for (const cert of out) {
  const declared = CERT_EXAMS.find((c) => c.slug === cert.slug)!
  if (JSON.stringify(declared.tracks) !== JSON.stringify(cert.tracks)) {
    const oldLit = `tracks: [${declared.tracks.map((t) => `'${t}'`).join(', ')}]`
    const newLit = `tracks: [${cert.tracks.map((t) => `'${t}'`).join(', ')}]`
    if (!src.includes(oldLit)) { console.log(`  ⚠ ${cert.slug}: literal not found for ${oldLit}`); continue }
    src = src.replace(oldLit, newLit)
    patched++
    console.log(`  fixed ${cert.slug}: tracks ${declared.tracks.join(',')} → ${cert.tracks.join(',')}`)
  }
  // topic repair
  if (cert.slug === 'vmware-vcp-nv') {
    const before = src
    src = src.replace(/'Cloud & Container Networking'/g, "'Cloud Operations'")
    if (src !== before) { patched++; console.log('  fixed vmware-vcp-nv: drill topic → Cloud Operations') }
  }
}
fs.writeFileSync('src/lib/soc/academy-cert-catalog.ts', src)
console.log(`\nFIX B: ${patched} literal patch(es) written`)
