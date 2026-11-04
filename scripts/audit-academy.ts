/* Audit Academy data integrity — lessons, exams, glossary, modules, quiz banks, cross-references */
import { L1_TRACK } from '../src/lib/soc/academy-curriculum-l1'
import { L2_TRACK } from '../src/lib/soc/academy-curriculum-l2'
import { L3_TRACK } from '../src/lib/soc/academy-curriculum-l3'
import { NET_TRACK } from '../src/lib/soc/academy-curriculum-net'
import { EASY_EXAM } from '../src/lib/soc/academy-exam-easy'
import { MEDIUM_EXAM } from '../src/lib/soc/academy-exam-medium'
import { HARD_EXAM } from '../src/lib/soc/academy-exam-hard'
import { FIELD_GLOSSARY } from '../src/lib/soc/academy-glossary'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT, lessonKcKey, rewindKey } from '../src/lib/soc/academy-quiz-types'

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
  { name: 'NET', track: NET_TRACK, expect: 19 },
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

// --- Learning-path modules (TryHackMe-style structure) ---
const tracksForModules = [
  { name: 'L1', track: L1_TRACK, code: 'SOC-101' },
  { name: 'L2', track: L2_TRACK, code: 'SOC-201' },
  { name: 'L3', track: L3_TRACK, code: 'SOC-301' },
  { name: 'NET', track: NET_TRACK, code: 'NET-401' },
]
const allModuleIds: string[] = []
const moduleLessonRefs: Array<{ mod: string; lessonId: string }> = []
const rewindIds: string[] = []
for (const t of tracksForModules) {
  const extras = ACADEMY_MODULES[t.code]
  check(!!extras, `${t.name}: missing module structure for ${t.code}`)
  if (!extras) continue
  // every lesson must belong to exactly one module, order preserved
  const covered = extras.modules.flatMap((m) => m.lessonIds)
  check(covered.length === t.track.lessons.length, `${t.name}: modules cover ${covered.length} lesson slots vs ${t.track.lessons.length} lessons`)
  check(JSON.stringify(covered) === JSON.stringify(t.track.lessons.map((l) => l.id)), `${t.name}: module lesson order does not match curriculum order`)
  for (const m of extras.modules) {
    allModuleIds.push(m.id)
    rewindIds.push(m.id)
    for (const lid of m.lessonIds) moduleLessonRefs.push({ mod: m.id, lessonId: lid })
    check(!!m.title && m.title.length > 5, `${t.name} ${m.id}: weak module title`)
    check(!!m.blurb && m.blurb.length > 20, `${t.name} ${m.id}: weak module blurb`)
    check(!!m.labTitle && m.labTitle.length > 10, `${t.name} ${m.id}: weak lab title`)
    check(!!m.lab && Array.isArray(m.lab.categories) && m.lab.categories.length >= 1, `${t.name} ${m.id}: lab missing categories`)
    check(['guided', 'independent', 'shift', 'ir', 'hunt', 'detection'].includes(m.lab.mode), `${t.name} ${m.id}: lab mode ${m.lab.mode} invalid`)
    check(['L1', 'L2', 'L3'].includes(m.lab.level), `${t.name} ${m.id}: lab level ${m.lab.level} invalid`)
  }
  check(!!extras.capstone && !!extras.capstone.title, `${t.name}: capstone missing`)
  check(!!extras.capstone?.lab, `${t.name}: capstone lab missing`)
  console.log(`  ${t.name} MODULES: ${extras.modules.length} modules, ${covered.length} lessons, capstone "${extras.capstone?.title ?? '?'}"`)
}
const dupMods = allModuleIds.filter((id, i) => allModuleIds.indexOf(id) !== i)
check(dupMods.length === 0, `duplicate module ids: ${dupMods.join(', ')}`)
const badLessonRefs = moduleLessonRefs.filter((r) => !allLessonIds.includes(r.lessonId))
check(badLessonRefs.length === 0, `modules reference unknown lessons: ${badLessonRefs.map((r) => `${r.mod}→${r.lessonId}`).slice(0, 5).join(', ')}`)

// --- Quiz banks (server-side: knowledge checks + rewinds) ---
check(LESSON_KC_QUESTIONS === 2, `LESSON_KC_QUESTIONS changed to ${LESSON_KC_QUESTIONS} — banks must be re-authored`)
check(REWIND_QUESTIONS === 3, `REWIND_QUESTIONS changed to ${REWIND_QUESTIONS} — banks must be re-authored`)
for (const t of tracksForModules) {
  const bankLessons = LESSON_QUIZZES.filter((e) => e.id.startsWith(t.name.toLowerCase() + '-'))
  check(bankLessons.length === t.track.lessons.length, `${t.name}: expected ${t.track.lessons.length} lesson quizzes, got ${bankLessons.length}`)
}
const quizDist = [0, 0, 0, 0]
const allQuizTexts: string[] = []
for (const e of LESSON_QUIZZES) {
  check(e.questions.length === LESSON_KC_QUESTIONS, `KC ${e.id}: ${e.questions.length} questions (need ${LESSON_KC_QUESTIONS})`)
  for (const [i, q] of e.questions.entries()) {
    allQuizTexts.push(q.q)
    quizDist[q.answer]++
    check(Array.isArray(q.options) && q.options.length === 4, `KC ${e.id} q${i + 1}: ${q.options?.length} options (need 4)`)
    check(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length ?? 0), `KC ${e.id} q${i + 1}: answer index out of range`)
    check(!!q.explain && q.explain.length > 40, `KC ${e.id} q${i + 1}: weak explanation`)
    check(!!q.hint && q.hint.length > 10, `KC ${e.id} q${i + 1}: missing hint`)
    const optSet = new Set(q.options || [])
    check(optSet.size === (q.options || []).length, `KC ${e.id} q${i + 1}: duplicate options`)
  }
}
for (const e of REWIND_QUIZZES) {
  check(e.questions.length === REWIND_QUESTIONS, `rewind ${e.id}: ${e.questions.length} questions (need ${REWIND_QUESTIONS})`)
  for (const [i, q] of e.questions.entries()) {
    allQuizTexts.push(q.q)
    quizDist[q.answer]++
    check(Array.isArray(q.options) && q.options.length === 4, `rewind ${e.id} q${i + 1}: ${q.options?.length} options (need 4)`)
    check(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length ?? 0), `rewind ${e.id} q${i + 1}: answer index out of range`)
    check(!!q.explain && q.explain.length > 40, `rewind ${e.id} q${i + 1}: weak explanation`)
    check(!!q.hint && q.hint.length > 10, `rewind ${e.id} q${i + 1}: missing hint`)
  }
}
check(REWIND_QUIZZES.length === allModuleIds.length, `rewind quizzes: ${REWIND_QUIZZES.length} vs ${allModuleIds.length} modules`)
const missingRewinds = rewindIds.filter((id) => !REWIND_QUIZZES.some((e) => e.id === id))
check(missingRewinds.length === 0, `missing rewind quizzes: ${missingRewinds.join(', ')}`)
const missingKcs = allLessonIds.filter((id) => !LESSON_QUIZZES.some((e) => e.id === id))
check(missingKcs.length === 0, `missing lesson quizzes: ${missingKcs.join(', ')}`)
const dupQuiz = allQuizTexts.filter((q, i) => allQuizTexts.indexOf(q) !== i)
check(dupQuiz.length === 0, `duplicate quiz question texts: ${[...new Set(dupQuiz)].slice(0, 5).join(' | ')}`)
const dupExamQuiz = allQuizTexts.filter((q) => allQTexts.includes(q))
check(dupExamQuiz.length === 0, `quiz questions reused from exam bank: ${dupExamQuiz.slice(0, 3).join(' | ')}`)
const maxQuizShare = Math.max(...quizDist) / allQuizTexts.length
check(maxQuizShare <= 0.4, `quiz answer key biased — A:${quizDist[0]} B:${quizDist[1]} C:${quizDist[2]} D:${quizDist[3]}`)
console.log(`  QUIZZES: ${LESSON_QUIZZES.length} knowledge checks (${LESSON_QUIZZES.length * LESSON_KC_QUESTIONS} q) + ${REWIND_QUIZZES.length} rewinds (${REWIND_QUIZZES.length * REWIND_QUESTIONS} q) — key spread A:${quizDist[0]} B:${quizDist[1]} C:${quizDist[2]} D:${quizDist[3]}`)

// --- Path-completion rule consistency (client helper mirrors server rule) ---
const kcPass = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)
const rewindPass = Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)
check(kcPass === LESSON_KC_QUESTIONS, `KC pass mark ${kcPass} is below question count — path rule mismatch`)
check(rewindPass === REWIND_QUESTIONS, `rewind pass mark ${rewindPass} is below question count — path rule mismatch`)
void lessonKcKey
void rewindKey

console.log(`\n${ok} checks passed, ${problems.length} problems found`)
if (problems.length) {
  console.log('\nPROBLEMS:')
  problems.forEach(p => console.log('  ✗ ' + p))
  process.exit(1)
} else {
  console.log('ALL ACADEMY DATA VALID ✓')
}
