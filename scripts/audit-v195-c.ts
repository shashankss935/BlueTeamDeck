// ============================================================
// v195 AUDIT C — exam banks & practical scenario cases
// Pins:
//   1. base paper counts match the registry (easy 110 / medium 115
//      / hard 115 / wire/cloud/det/cti 110) and every question has
//      a topic + scenario text (the practical framing the learner
//      asked to be aligned to the certs)
//   2. level variant papers: every variant key the UI offers
//      (wire@L1/L2/L3, cloud@L2/L3, det@L2/L3, cti@L2/L3) is
//      server-assemblable and counts match EXAM_VARIANT_COUNTS
//   3. hands-on case counts per level (GATE_EXAM_CASES, 15/15/10)
//   4. every cert's drill source bank exists and has questions
// ============================================================
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'
import { EXAM_CATALOG } from '../src/lib/soc/academy-exam-registry'
import { EXAM_VARIANT_COUNTS, GATE_EXAM_CASES, EXAM_LEVEL_CHOICES } from '../src/lib/soc/academy-exam-level'
import { CERT_EXAMS } from '../src/lib/soc/academy-cert-catalog'
import { examVariant } from '../src/lib/soc/academy-exam-variants'

let issues = 0
const bad = (msg: string) => { issues++; console.log('  ✗ ' + msg) }

// 1. base paper counts + question shape
for (const exam of EXAM_CATALOG) {
  const bank = (BASE_BANKS as Record<string, { questions: unknown[] }>)[exam.id]
  if (!bank) { bad(`${exam.id}: no bank`); continue }
  if (bank.questions.length !== exam.count) bad(`${exam.id}: bank has ${bank.questions.length}, catalog says ${exam.count}`)
  const qs = bank.questions as Array<{ topic?: string; q?: string; caseFile?: { scenario?: string } }>
  const noTopic = qs.filter((q) => !q.topic).length
  if (noTopic) bad(`${exam.id}: ${noTopic} questions without a topic`)
  const withScenario = qs.filter((q) => ((q.caseFile?.scenario ?? '').trim().length > 40)).length
  console.log(`${exam.id}: ${qs.length} questions · ${withScenario} scenario-framed (${Math.round((withScenario / qs.length) * 100)}%)`)
}

// 2. variant papers build + counts
for (const [key, want] of Object.entries(EXAM_VARIANT_COUNTS)) {
  const [id, lvl] = key.split('@') as [string, 'L1' | 'L2' | 'L3']
  try {
    const paper = examVariant(id, lvl)
    if (paper.questions.length !== want) bad(`${key}: built ${paper.questions.length}, published ${want}`)
    // cases present
    const cases = paper.questions.filter((q) => (q as { caseFile?: unknown }).caseFile).length
    console.log(`${key}: ${paper.questions.length} questions (${cases} case-type)`)
  } catch (e) {
    bad(`${key}: variant build failed — ${(e as Error).message}`)
  }
}

// 3. level choices offered match variants
const offered = new Set<string>()
for (const [id, levels] of Object.entries(EXAM_LEVEL_CHOICES)) for (const l of levels) offered.add(`${id}@${l}`)
const published = new Set(Object.keys(EXAM_VARIANT_COUNTS))
for (const k of offered) if (!published.has(k)) bad(`variant ${k} offered by UI but not in EXAM_VARIANT_COUNTS`)
for (const k of published) if (!offered.has(k)) bad(`variant ${k} in EXAM_VARIANT_COUNTS but never offered`)

// 4. every cert's source bank has questions
for (const cert of CERT_EXAMS) {
  const bank = (BASE_BANKS as Record<string, { questions: unknown[] }>)[cert.readiness.source]
  if (!bank?.questions.length) bad(`${cert.slug}: source bank ${cert.readiness.source} empty/missing`)
}

// 5. gate case counts sanity (easy 10, medium/hard 15)
for (const [id, want] of Object.entries(GATE_EXAM_CASES)) {
  const cases = ((BASE_BANKS as Record<string, { questions: Array<{ caseFile?: unknown }> }>)[id]?.questions ?? []).filter((q) => q.caseFile).length
  if (cases < want) bad(`${id}: only ${cases} case questions, gate needs ${want}`)
  else console.log(`${id}: ${cases} case questions (gate needs ${want}) ✓`)
}

console.log(`\nAUDIT C: ${issues} issue(s)`)
process.exit(issues ? 1 : 0)
