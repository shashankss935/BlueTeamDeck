import { examVariant, resolveExam } from '../src/lib/soc/academy-exam-variants'
import { EXAM_VARIANT_COUNTS, EXAM_LEVEL_CHOICES } from '../src/lib/soc/academy-exam-level'
import { BASE_BANKS } from '../src/lib/soc/academy-banks-server'
import { SOC_EXAMS, TOTAL_EXAM_QUESTIONS } from '../src/lib/soc/academy-exams'

let bad = 0
console.log('--- base counts')
for (const [id, want] of Object.entries({ easy: 110, medium: 115, hard: 115, wire: 110, cloud: 110, det: 110, cti: 110 })) {
  const got = BASE_BANKS[id]!.questions.length
  if (got !== want) { console.log(`${id}: ${got} ** MISMATCH want ${want}`); bad++ } else console.log(`${id}: ${got} OK`)
}
console.log('SOC_EXAMS total:', TOTAL_EXAM_QUESTIONS, '(770 = untouched)')
if (TOTAL_EXAM_QUESTIONS !== 770) bad++
if (SOC_EXAMS.length !== 7) bad++

console.log('--- variants')
for (const [key, want] of Object.entries(EXAM_VARIANT_COUNTS)) {
  const [id, lvl] = key.split('@') as [string, 'L1' | 'L2' | 'L3']
  const paper = examVariant(id, lvl)
  if (!paper) { console.log(`${key}: NOT BUILT`); bad++; continue }
  const cases = paper.questions.filter((q) => q.caseFile).length
  const okLen = paper.questions.length === want
  const okCase = cases >= 10
  if (!okLen || !okCase) bad++
  console.log(`${key}: len=${paper.questions.length}/${want} ${okLen ? 'OK' : 'BAD'} cases=${cases} ${okCase ? 'OK' : 'BAD'}`)
  const again = examVariant(id, lvl)!
  if (JSON.stringify(again.questions.map((q) => q.q)) !== JSON.stringify(paper.questions.map((q) => q.q))) { console.log(`${key}: NONDETERMINISTIC`); bad++ }
}
for (const [id, levels] of Object.entries(EXAM_LEVEL_CHOICES)) {
  for (const l of levels) if (!EXAM_VARIANT_COUNTS[`${id}@${l}`]) { console.log(`${id}@${l} offered but unpublished!`); bad++ }
}
console.log('--- resolveExam (base → "base", variant → level, unavailable/garbage → "MISS")')
const cases: Array<[string, string]> = [
  ['easy', 'base'], ['medium', 'base'], ['hard', 'base'], ['wire', 'base'], ['cloud', 'base'], ['det', 'base'], ['cti', 'base'],
  ['medium@L2', 'L2'], ['medium@L3', 'L3'], ['hard@L2', 'L2'], ['hard@L3', 'L3'],
  ['wire@L1', 'L1'], ['wire@L2', 'L2'], ['wire@L3', 'L3'],
  ['cloud@L2', 'L2'], ['cloud@L3', 'L3'], ['det@L2', 'L2'], ['det@L3', 'L3'], ['cti@L2', 'L2'], ['cti@L3', 'L3'],
  ['wire@L9', 'base'], ['easy@L2', 'MISS'], ['cloud@L1', 'MISS'], ['bogus', 'MISS'], ['', 'MISS'],
]
for (const [ref, want] of cases) {
  const r = resolveExam(ref)
  const got = r ? (r.level ?? 'base') : 'MISS'
  const ok = got === want
  if (!ok) bad++
  console.log(`resolveExam('${ref}') → ${got} (want ${want}) ${ok ? 'OK' : '** BAD'}`)
}
console.log(bad === 0 ? 'ALL VARIANT CHECKS PASS' : `${bad} FAILURES`)
