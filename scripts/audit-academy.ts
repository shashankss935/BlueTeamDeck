/* Audit Academy data integrity — lessons, exams, glossary, cross-references */
import { L1_TRACK } from '../src/lib/soc/academy-curriculum-l1'
import { L2_TRACK } from '../src/lib/soc/academy-curriculum-l2'
import { L3_TRACK } from '../src/lib/soc/academy-curriculum-l3'
import { EASY_EXAM } from '../src/lib/soc/academy-exam-easy'
import { MEDIUM_EXAM } from '../src/lib/soc/academy-exam-medium'
import { HARD_EXAM } from '../src/lib/soc/academy-exam-hard'
import { FIELD_GLOSSARY } from '../src/lib/soc/academy-glossary'

let problems: string[] = []
let ok = 0

function check(cond: boolean, msg: string) {
  if (cond) { ok++ } else { problems.push(msg) }
}

// --- Lessons ---
const tracks = [
  { name: 'L1', track: L1_TRACK, expect: 14 },
  { name: 'L2', track: L2_TRACK, expect: 11 },
  { name: 'L3', track: L3_TRACK, expect: 10 },
]
const allLessonIds: string[] = []
const allLessonTitles: string[] = []
for (const t of tracks) {
  check(t.track.lessons.length === t.expect, `${t.name}: expected ${t.expect} lessons, got ${t.track.lessons.length}`)
  for (const l of t.track.lessons) {
    allLessonIds.push(l.id)
    allLessonTitles.push(l.title)
    check(!!l.id && l.id.length > 3, `${t.name} lesson missing id: ${l.title}`)
    check(!!l.title && l.title.length > 5, `${t.name} lesson ${l.id}: weak title`)
    check(!!l.mins && l.mins >= 3 && l.mins <= 30, `${t.name} lesson ${l.id}: odd duration ${l.mins}`)
    check(Array.isArray(l.sections) && l.sections.length >= 3, `${t.name} lesson ${l.id}: only ${l.sections?.length} sections`)
    check(Array.isArray(l.tips) && l.tips.length >= 1, `${t.name} lesson ${l.id}: no field tips`)
    for (const [i, s] of (l.sections || []).entries()) {
      check(!!s.h && s.h.length > 3, `${t.name} lesson ${l.id} sec${i}: missing heading`)
      check(!!s.md && s.md.length > 80, `${t.name} lesson ${l.id} sec${i}: thin content (${s.md?.length} chars)`)
    }
    if ((l as any).quiz) problems.push(`${t.name} lesson ${l.id}: still has quiz attached (should be removed)`)
  }
}
const dupIds = allLessonIds.filter((id, i) => allLessonIds.indexOf(id) !== i)
check(dupIds.length === 0, `duplicate lesson ids: ${[...new Set(dupIds)].join(', ')}`)
const dupTitles = allLessonTitles.filter((t2, i) => allLessonTitles.indexOf(t2) !== i)
check(dupTitles.length === 0, `duplicate lesson titles: ${[...new Set(dupTitles)].join(' | ')}`)

// --- Exams ---
const exams = [
  { name: 'EASY', exam: EASY_EXAM, expect: 100 },
  { name: 'MEDIUM', exam: MEDIUM_EXAM, expect: 100 },
  { name: 'HARD', exam: HARD_EXAM, expect: 100 },
]
const allQTexts: string[] = []
for (const e of exams) {
  const qs = e.exam.questions
  check(qs.length === e.expect, `${e.name}: expected ${e.expect} questions, got ${qs.length}`)
  const seenTopics = new Set<string>()
  for (const [i, q] of qs.entries()) {
    allQTexts.push(q.q)
    check(!!q.topic && q.topic.length > 2, `${e.name} q${i + 1}: missing topic`)
    seenTopics.add(q.topic || '')
    check(Array.isArray(q.options) && q.options.length === 4, `${e.name} q${i + 1} "${q.q.slice(0, 40)}": ${q.options?.length} options (need 4)`)
    check(Number.isInteger(q.answer) && q.answer >= 0 && (q.options ? q.answer < q.options.length : false), `${e.name} q${i + 1} "${q.q.slice(0, 40)}": answer index ${q.answer} out of range`)
    check(!!q.explain && q.explain.length > 20, `${e.name} q${i + 1} "${q.q.slice(0, 40)}": weak explanation`)
    const optSet = new Set(q.options || [])
    check(optSet.size === (q.options || []).length, `${e.name} q${i + 1} "${q.q.slice(0, 40)}": duplicate options`)
  }
  console.log(`  ${e.name}: ${qs.length} questions, ${seenTopics.size} topics`)
}
const dupQ = allQTexts.filter((q, i) => allQTexts.indexOf(q) !== i)
check(dupQ.length === 0, `duplicate question texts: ${[...new Set(dupQ)].slice(0, 5).join(' | ')}`)

// --- Answer-key balance (anti "always click B") ---
for (const e of exams) {
  const dist = [0, 0, 0, 0]
  e.exam.questions.forEach(q => dist[q.answer]++)
  const maxShare = Math.max(...dist) / e.exam.questions.length
  check(maxShare <= 0.4, `${e.name}: answer key biased — A:${dist[0]} B:${dist[1]} C:${dist[2]} D:${dist[3]} (max ${(maxShare * 100).toFixed(0)}%)`)
  console.log(`  ${e.name} key spread — A:${dist[0]} B:${dist[1]} C:${dist[2]} D:${dist[3]}`)
}

// --- Glossary ---
check(Array.isArray(FIELD_GLOSSARY) && FIELD_GLOSSARY.length >= 70, `glossary: expected ≥70 terms, got ${FIELD_GLOSSARY?.length}`)
const gTerms = (FIELD_GLOSSARY || []).map(g => g.term.toLowerCase())
const dupG = gTerms.filter((t2, i) => gTerms.indexOf(t2) !== i)
check(dupG.length === 0, `duplicate glossary terms: ${[...new Set(dupG)].join(', ')}`)
console.log(`  GLOSSARY: ${FIELD_GLOSSARY.length} terms`)

// --- Achievements reference integrity (if achievements reference exams/lessons) ---
console.log(`\n${ok} checks passed, ${problems.length} problems found`)
if (problems.length) {
  console.log('\nPROBLEMS:')
  problems.forEach(p => console.log('  ✗ ' + p))
  process.exit(1)
} else {
  console.log('ALL ACADEMY DATA VALID ✓')
}
