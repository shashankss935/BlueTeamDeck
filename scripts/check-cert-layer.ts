// Walks every constraint of tests/academy-v195.test.ts against the
// real modules — the pre-test gate before running bun test.
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES, allModuleIds } from '../src/lib/soc/academy-modules'
import { CERT_EXAMS, certBySlug } from '../src/lib/soc/academy-cert-catalog'
import { certReadinessPaper, certReadinessList } from '../src/lib/soc/academy-cert-readiness'
import { certsForTrack } from '../src/lib/soc/academy-cert-alignment'
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'
import { examVariant } from '../src/lib/soc/academy-exam-variants'
import { EXAM_VARIANT_COUNTS, EXAM_LEVEL_CHOICES } from '../src/lib/soc/academy-exam-level'

let bad = 0
const fail = (m: string) => { console.log('FAIL:', m); bad++ }

const TRACK_OF_MODULE = new Map<string, string>()
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) for (const m of tx.modules) TRACK_OF_MODULE.set(m.id, code)

// --- 1. catalog integrity ---
const real = new Set(allModuleIds())
for (const cert of CERT_EXAMS) {
  for (const d of cert.domains) {
    for (const mid of d.modules) {
      if (!real.has(mid)) fail(`${cert.slug} → ${mid} not a module`)
      const owner = TRACK_OF_MODULE.get(mid)!
      if (!cert.tracks.includes(owner)) fail(`${cert.slug} → ${mid} (${owner}) not in tracks`)
    }
  }
}

const ORDER = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
for (const cert of CERT_EXAMS) {
  const owners = new Set<string>()
  for (const d of cert.domains) for (const mid of d.modules) {
    const o = TRACK_OF_MODULE.get(mid)
    if (o) owners.add(o)
  }
  const want = ORDER.filter((t) => owners.has(t))
  if (cert.tracks.join(',') !== want.join(',')) fail(`${cert.slug} tracks drift from module owners: ${cert.tracks.join(',')} vs ${want.join(',')}`)
}

for (const cert of CERT_EXAMS) {
  const bankTopics = new Set((BASE_BANKS as Record<string, { questions: Array<{ topic: string }> }>)[cert.readiness.source]?.questions.map((q) => q.topic) ?? [])
  if (bankTopics.size <= 0) fail(`${cert.readiness.source} bank empty`)
  for (const d of cert.domains) {
    for (const tp of d.topics ?? []) {
      if (!bankTopics.has(tp)) fail(`${cert.slug} "${d.name}": topic "${tp}" not in bank`)
    }
  }
}

const l1 = CERT_EXAMS.filter((c) => c.readiness.level === 'L1').length
const l2 = CERT_EXAMS.filter((c) => c.readiness.level === 'L2').length
const l3 = CERT_EXAMS.filter((c) => c.readiness.level === 'L3').length
if ([l1, l2, l3].join(',') !== '10,19,10') fail(`rung distribution ${l1}/${l2}/${l3} != 10/19/10`)

// --- 2. rung purity ---
for (const c of certsForTrack('SOC-101')) if (!['L1', 'L2'].includes(c.rung)) fail(`SOC-101 carries ${c.slug} at ${c.rung}`)
for (const c of certsForTrack('SOC-201')) if (!['L2', 'L3'].includes(c.rung)) fail(`SOC-201 carries ${c.slug} at ${c.rung}`)
{
  const certs = certsForTrack('SOC-301')
  for (const c of certs) if (!['L2', 'L3'].includes(c.rung)) fail(`SOC-301 carries ${c.slug} at ${c.rung}`)
  const l3n = certs.filter((c) => c.rung === 'L3').length
  if (l3n < 6) fail(`SOC-301 has only ${l3n} L3 certs (<6)`)
}
for (const c of certsForTrack('CLOUD-401')) if (c.rung !== 'L2') fail(`CLOUD-401 carries ${c.slug} at ${c.rung} (must be L2)`)

// --- 3. readiness drills ---
for (const cert of CERT_EXAMS) {
  const paper = certReadinessPaper(cert.slug)
  if (!paper) { fail(`${cert.slug} paper undefined`); continue }
  const knowledge = paper.questions.filter((q) => !(q as { caseFile?: unknown }).caseFile)
  const cases = paper.questions.filter((q) => (q as { caseFile?: unknown }).caseFile)
  if (knowledge.length <= 0) fail(`${cert.slug}: no knowledge questions`)
  if (cases.length < 5) fail(`${cert.slug}: fewer than 5 case questions (${cases.length})`)
  if (paper.id !== `cert:${cert.slug}`) fail(`${cert.slug}: id ${paper.id}`)
}
for (const cert of CERT_EXAMS) {
  const paper = certReadinessPaper(cert.slug)!
  const allowed = new Set(cert.domains.flatMap((d) => d.topics ?? []))
  const knowledge = paper.questions.filter((q) => !(q as { caseFile?: unknown }).caseFile)
  const foreign = [...new Set(knowledge.map((q) => (q as { topic?: string }).topic))].filter((t) => !allowed.has(t))
  if (foreign.length) fail(`${cert.slug}: foreign topics ${foreign.join('|')}`)
}
{
  const list = certReadinessList()
  if (list.length !== 39) fail(`readiness list length ${list.length} != 39`)
  for (const l of list) if (!(l.count > 0)) fail(`${l.slug} count 0`)
}

// --- 4. exam papers and variants ---
{
  const counts: Record<string, number> = { easy: 110, medium: 115, hard: 115, wire: 110, cloud: 110, det: 110, cti: 110 }
  for (const [id, want] of Object.entries(counts)) {
    const got = (BASE_BANKS as Record<string, { questions: unknown[] }>)[id]!.questions.length
    if (got !== want) fail(`${id} bank size ${got} != ${want}`)
  }
}
for (const [key, want] of Object.entries(EXAM_VARIANT_COUNTS)) {
  const [id, lvl] = key.split('@') as [string, 'L1' | 'L2' | 'L3']
  const paper = examVariant(id, lvl)
  if (!paper) { fail(`${key} did not build`); continue }
  if (paper.questions.length !== want) fail(`${key} size ${paper.questions.length} != ${want}`)
  const cases = paper.questions.filter((q) => (q as { caseFile?: unknown }).caseFile).length
  if (cases < 10) fail(`${key} case count ${cases} < 10`)
}
for (const [id, levels] of Object.entries(EXAM_LEVEL_CHOICES)) {
  for (const l of levels) if (!EXAM_VARIANT_COUNTS[`${id}@${l}`]) fail(`${id}@${l} unpublished`)
}
if (ACADEMY_TRACKS.length !== 7) fail(`tracks ${ACADEMY_TRACKS.length} != 7`)
if (TOTAL_LESSONS !== 175) fail(`lessons ${TOTAL_LESSONS} != 175`)

// --- extras: uniqueness of slugs, certBySlug sanity ---
const slugs = new Set(CERT_EXAMS.map((c) => c.slug))
if (slugs.size !== CERT_EXAMS.length) fail('duplicate slugs')
for (const c of CERT_EXAMS) if (certBySlug(c.slug)?.name !== c.name) fail(`certBySlug(${c.slug}) broken`)

console.log(bad === 0 ? `ALL CONSTRAINTS PASS (${CERT_EXAMS.length} certs, list ${certReadinessList().length})` : `${bad} FAILURES`)
if (bad === 0) {
  const byRung: Record<string, string[]> = { L1: [], L2: [], L3: [] }
  for (const c of CERT_EXAMS) byRung[c.rung].push(`${c.slug} [${c.tracks.join('+')}] ${certReadinessPaper(c.slug)!.questions.length}q`)
  for (const r of ['L1', 'L2', 'L3']) {
    console.log(`\n--- ${r} (${byRung[r].length})`)
    for (const x of byRung[r]) console.log('   ', x)
  }
}
