/* Audit Academy 2.0 data integrity — lessons, exams, glossary, modules, quiz banks, cross-references.
 * BATCH 9 (v219): audits the COMPOSED tracks (ACADEMY_TRACKS — base +
 * enrich + applyUpgrades), i.e. exactly what the app ships. */
import { EASY_EXAM } from '../src/lib/soc/academy-exam-easy'
import { MEDIUM_EXAM } from '../src/lib/soc/academy-exam-medium'
import { HARD_EXAM } from '../src/lib/soc/academy-exam-hard'
import { WIRE_EXAM } from '../src/lib/soc/academy-exam-wire'
import { CLOUD_EXAM } from '../src/lib/soc/academy-exam-cloud'
import { DET_EXAM } from '../src/lib/soc/academy-exam-det'
import { CTI_EXAM } from '../src/lib/soc/academy-exam-cti'
import { FIELD_GLOSSARY } from '../src/lib/soc/academy-glossary'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT, lessonKcKey, rewindKey } from '../src/lib/soc/academy-quiz-types'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { CAREER_PATHS } from '../src/lib/soc/academy-paths'
import { EXAM_CATALOG, passMarkById, isExamPassedById } from '../src/lib/soc/academy-exam-registry'
import { GLOSSARY_CATS } from '../src/lib/soc/academy-types'
import { KILL_CHAIN_STAGES, CRIMSON_TOLL } from '../src/lib/soc/kill-chain'
import type { KillChainStage } from '../src/lib/soc/academy-types'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'

let problems: string[] = []
let ok = 0

function check(cond: boolean, msg: string) {
  if (cond) { ok++ } else { problems.push(msg) }
}

// --- Lessons ---
// BATCH 9 (v219) audit sync — THE FIX THE v53 ERA NEEDED: audit the
// tracks the APP ACTUALLY SHIPS (ACADEMY_TRACKS = base tracks +
// enrichAll + applyUpgrades: the m0 onboarding lessons, university
// bridges and course growth). The old audit read the RAW base tracks
// and guessed counts against them, which is why 58 checks were stale
// no matter what shipped. The expect table stays as a change-detector
// against the verified current totals.
const TRACK_SHORT: Record<string, string> = {
  'SOC-101': 'L1', 'SOC-201': 'L2', 'SOC-301': 'L3',
  'NET-401': 'NET', 'CLOUD-401': 'CLOUD', 'DET-401': 'DET', 'CTI-401': 'CTI',
}
const EXPECT_LESSONS: Record<string, number> = {
  'SOC-101': 36, 'SOC-201': 26, 'SOC-301': 26,
  'NET-401': 30, 'CLOUD-401': 20, 'DET-401': 19, 'CTI-401': 18,
}
const tracks = ACADEMY_TRACKS.map((t) => ({ name: TRACK_SHORT[t.code] ?? t.code, track: t, expect: EXPECT_LESSONS[t.code] ?? t.lessons.length }))
const allLessonIds: string[] = []
const allLessonTitles: string[] = []
const VALID_STAGES: KillChainStage[] = ['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives']
for (const t of tracks) {
  check(t.track.lessons.length === t.expect, `${t.name}: expected ${t.expect} lessons, got ${t.track.lessons.length}`)
  check(!!t.track.meta && !!t.track.meta.certificate, `${t.name}: missing course meta / certificate name`)
  check(!!t.track.examId, `${t.name}: missing examId (Academy 2.0 requires a final assessment per course)`)
  for (const l of t.track.lessons) {
    allLessonIds.push(l.id)
    allLessonTitles.push(l.title)
    check(!!l.id && l.id.length > 3, `${t.name} lesson missing id: ${l.title}`)
    check(!!l.title && l.title.length > 5, `${t.name} lesson ${l.id}: weak title`)
    check(!!l.mins && l.mins >= 3 && l.mins <= 45, `${t.name} lesson ${l.id}: odd duration ${l.mins}`)
    check(Array.isArray(l.sections) && l.sections.length >= 3, `${t.name} lesson ${l.id}: only ${l.sections?.length} sections`)
    check(Array.isArray(l.tips) && l.tips.length >= 1, `${t.name} lesson ${l.id}: no field tips`)
    check(Array.isArray(l.objectives) && l.objectives.length >= 3 && l.objectives.length <= 6,
      `${t.name} lesson ${l.id}: objectives must have 3-6 entries, got ${l.objectives?.length}`)
    for (const o of l.objectives || []) check(!!o && o.length > 15, `${t.name} lesson ${l.id}: weak objective "${o}"`)
    if (l.worked) {
      check(!!l.worked.scenario && l.worked.scenario.length > 40, `${t.name} lesson ${l.id}: thin worked.scenario`)
      check(Array.isArray(l.worked.steps) && l.worked.steps.length >= 3, `${t.name} lesson ${l.id}: worked needs ≥3 steps`)
      check(!!l.worked.verdict && l.worked.verdict.length > 40, `${t.name} lesson ${l.id}: thin worked.verdict`)
    }
    if (l.practice) {
      check(!!l.practice.guided && l.practice.guided.length > 40, `${t.name} lesson ${l.id}: thin practice.guided`)
      check(!!l.practice.challenge && l.practice.challenge.length > 40, `${t.name} lesson ${l.id}: thin practice.challenge`)
    }
    if (l.mistakes) check(Array.isArray(l.mistakes) && l.mistakes.length >= 2, `${t.name} lesson ${l.id}: mistakes needs ≥2 entries`)
    if (l.takeaway) check(l.takeaway.length > 60, `${t.name} lesson ${l.id}: thin takeaway`)
    if (l.killChain) {
      check(Array.isArray(l.killChain) && l.killChain.length >= 1, `${t.name} lesson ${l.id}: empty killChain`)
      for (const st of l.killChain || []) check(VALID_STAGES.includes(st), `${t.name} lesson ${l.id}: invalid kill chain stage "${st}"`)
    }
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
  // v72 blueprint: 100 knowledge + 10 investigation cases per cert.
  // BATCH 9 audit sync: MEDIUM and HARD carry 15 cases (115 questions)
  // since the v197 banking pass; the other five papers stay 110/10.
  { name: 'EASY', exam: EASY_EXAM, expect: 110, expectCases: 10 },
  { name: 'MEDIUM', exam: MEDIUM_EXAM, expect: 115, expectCases: 15 },
  { name: 'HARD', exam: HARD_EXAM, expect: 115, expectCases: 15 },
  { name: 'WIRE', exam: WIRE_EXAM, expect: 110, expectCases: 10 },
  { name: 'CLOUD', exam: CLOUD_EXAM, expect: 110, expectCases: 10 },
  { name: 'DET', exam: DET_EXAM, expect: 110, expectCases: 10 },
  { name: 'CTI', exam: CTI_EXAM, expect: 110, expectCases: 10 },
]
const allQTexts: string[] = []
for (const e of exams) {
  const qs = e.exam.questions
  check(qs.length === e.expect, `${e.name}: expected ${e.expect} questions, got ${qs.length}`)
  check(e.exam.passPct === 0.7, `${e.name}: passPct must be 0.70`)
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
    // v53: investigation case files must be complete — scenario + labeled evidence artifacts
    if (q.caseFile) {
      check(!!q.caseFile.scenario && q.caseFile.scenario.length > 20, `${e.name} q${i + 1} "${q.q.slice(0, 40)}": case-file scenario too thin`)
      check(Array.isArray(q.caseFile.artifacts) && q.caseFile.artifacts.length >= 1, `${e.name} q${i + 1}: case file has no evidence artifacts`)
      q.caseFile.artifacts.forEach((a, ai) => {
        check(!!a.label && a.label.length > 5, `${e.name} q${i + 1} artifact ${ai}: missing label`)
        check(!!a.content && a.content.length > 20, `${e.name} q${i + 1} artifact ${ai}: empty evidence content`)
        check(!!a.kind, `${e.name} q${i + 1} artifact ${ai}: missing evidence kind`)
      })
    }
  }
  // v53: every certification exam must have its hands-on investigation part
  const caseCount = qs.filter((q) => q.caseFile).length
  check(caseCount === e.expectCases, `${e.name}: expected ${e.expectCases} investigation cases, got ${caseCount}`)
  // G2: the answer key spreads across A–D within ±5pp of 25% (20–30% each)
  const letterCounts = [0, 0, 0, 0]
  for (const q of qs) letterCounts[q.answer]++
  const lo = Math.floor(0.2 * qs.length), hi = Math.ceil(0.3 * qs.length)
  for (let l = 0; l < 4; l++) {
    check(letterCounts[l] >= lo && letterCounts[l] <= hi,
      `${e.name}: answer letter ${'ABCD'[l]} at ${letterCounts[l]}/${qs.length} — outside the G2 band [${lo}, ${hi}]`)
  }
  console.log(`  ${e.name}: ${qs.length} questions (${caseCount} investigation cases), ${seenTopics.size} topics`)
}
const dupQ = allQTexts.filter((q, i) => allQTexts.indexOf(q) !== i)
check(dupQ.length === 0, `duplicate question texts: ${[...new Set(dupQ)].slice(0, 5).join(' | ')}`)

// --- Exam meta (client-safe table) vs real banks ---
for (const e of exams) {
  const meta = ACADEMY_EXAM_META.find((m) => m.id === e.exam.id)
  check(!!meta, `${e.name}: no ACADEMY_EXAM_META entry`)
  check(meta?.count === e.exam.questions.length, `${e.name}: meta count ${meta?.count} != bank ${e.exam.questions.length}`)
  check(meta?.passPct === e.exam.passPct, `${e.name}: meta passPct mismatch`)
}
const certifyingCodes = ACADEMY_EXAM_META.map((m) => m.certifies)
// v71: all seven courses are certified on equal footing
for (const code of ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']) {
  check(certifyingCodes.includes(code), `exam meta: no exam certifies ${code}`)
}

// --- Answer-key balance (anti "always click B") ---
for (const e of exams) {
  const dist = [0, 0, 0, 0]
  e.exam.questions.forEach(q => dist[q.answer]++)
  const maxShare = Math.max(...dist) / e.exam.questions.length
  check(maxShare <= 0.4, `${e.name}: answer key biased — A:${dist[0]} B:${dist[1]} C:${dist[2]} D:${dist[3]} (max ${(maxShare * 100).toFixed(0)}%)`)
  console.log(`  ${e.name} key spread — A:${dist[0]} B:${dist[1]} C:${dist[2]} D:${dist[3]}`)
}

// --- Glossary --- (Academy 3.0 checks live further down; basic sanity here)
check(Array.isArray(FIELD_GLOSSARY) && FIELD_GLOSSARY.length >= 70, `glossary: expected ≥70 terms, got ${FIELD_GLOSSARY?.length}`)

// --- Kill Chain data ---
check(KILL_CHAIN_STAGES.length === 7, `kill chain: expected 7 stages, got ${KILL_CHAIN_STAGES.length}`)
for (const s of KILL_CHAIN_STAGES) {
  check(s.behaviors.length >= 3 && s.evidence.length >= 3 && s.detection.length >= 1
    && s.benignLookalikes.length >= 2 && s.investigationQuestions.length >= 2
    && s.response.length >= 1 && s.limitations.length >= 1,
    `kill chain ${s.stage}: incomplete teaching fields`)
}
check(CRIMSON_TOLL.stages.length === 7, `CRIMSON TOLL: expected 7 stage entries, got ${CRIMSON_TOLL.stages.length}`)
check(CRIMSON_TOLL.courseLenses.length === 4, `CRIMSON TOLL: expected 4 course lenses, got ${CRIMSON_TOLL.courseLenses.length}`)

// --- Learning-path modules ---
// BATCH 9 audit sync: the composed tracks (same source as `tracks` above)
const tracksForModules = ACADEMY_TRACKS.map((t) => ({ name: TRACK_SHORT[t.code] ?? t.code, track: t, code: t.code }))
// BATCH 9 audit sync: the v53-era module counts (14/16/14/14/9/8/8)
// drifted behind the shipped module structure (m0 + bridges + course
// growth). Current verified: 16/17/15/15/10/10/9.
const expectedModules: Record<string, number> = { 'SOC-101': 16, 'SOC-201': 17, 'SOC-301': 15, 'NET-401': 15, 'CLOUD-401': 10, 'DET-401': 10, 'CTI-401': 9 }
const allModuleIds: string[] = []
const moduleLessonRefs: Array<{ mod: string; lessonId: string }> = []
const rewindIds: string[] = []
for (const t of tracksForModules) {
  const extras = ACADEMY_MODULES[t.code]
  check(!!extras, `${t.name}: missing module structure for ${t.code}`)
  if (!extras) continue
  check(extras.modules.length === expectedModules[t.code], `${t.name}: expected ${expectedModules[t.code]} teaching modules, got ${extras.modules.length}`)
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
    check(m.lab?.pathId === `academy-lab:${m.id}`, `${t.name} ${m.id}: lab pathId must be academy-lab:${m.id} for completion tracking`)
    check(['guided', 'independent', 'shift', 'ir', 'hunt', 'detection'].includes(m.lab.mode), `${t.name} ${m.id}: lab mode ${m.lab.mode} invalid`)
    check(['L1', 'L2', 'L3'].includes(m.lab.level), `${t.name} ${m.id}: lab level ${m.lab.level} invalid`)
  }
  check(!!extras.capstone && !!extras.capstone.title, `${t.name}: capstone missing`)
  if (t.code === 'NET-401') {
    check(extras.capstone.examId === 'wire', `${t.name}: capstone must be the NET-401 certification exam (examId 'wire')`)
  } else {
    check(!!extras.capstone?.lab, `${t.name}: capstone lab missing`)
    const capstonePathId = `academy-lab:${t.code.toLowerCase().replace('-', '')}-capstone`
    check(extras.capstone.lab?.pathId === capstonePathId, `${t.name}: capstone lab pathId must be ${capstonePathId}`)
  }
  console.log(`  ${t.name} MODULES: ${extras.modules.length} modules, ${covered.length} lessons, capstone "${extras.capstone?.title ?? '?'}"`)
}
const dupMods = allModuleIds.filter((id, i) => allModuleIds.indexOf(id) !== i)
check(dupMods.length === 0, `duplicate module ids: ${dupMods.join(', ')}`)
const badLessonRefs = moduleLessonRefs.filter((r) => !allLessonIds.includes(r.lessonId))
check(badLessonRefs.length === 0, `modules reference unknown lessons: ${badLessonRefs.map((r) => `${r.mod}→${r.lessonId}`).slice(0, 5).join(', ')}`)

// --- Quiz banks (server-side: knowledge checks + module assessments) ---
check(LESSON_KC_QUESTIONS === 5, `LESSON_KC_QUESTIONS changed to ${LESSON_KC_QUESTIONS} — banks must be re-authored`)
check(REWIND_QUESTIONS === 5, `REWIND_QUESTIONS changed to ${REWIND_QUESTIONS} — banks must be re-authored`)
for (const t of tracksForModules) {
  // BATCH 9 audit sync: membership filter, not a prefix guess — the
  // m0 onboarding lessons ('m0-01'…) never start with 'l1-', which is
  // why the old prefix check reported 26 quizzes for a 36-lesson track.
  const trackLessonIds = new Set(t.track.lessons.map((l) => l.id))
  const bankLessons = LESSON_QUIZZES.filter((e) => trackLessonIds.has(e.id))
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
  check(e.questions.length === REWIND_QUESTIONS, `module assessment ${e.id}: ${e.questions.length} questions (need ${REWIND_QUESTIONS})`)
  for (const [i, q] of e.questions.entries()) {
    allQuizTexts.push(q.q)
    quizDist[q.answer]++
    check(Array.isArray(q.options) && q.options.length === 4, `module assessment ${e.id} q${i + 1}: ${q.options?.length} options (need 4)`)
    check(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length ?? 0), `module assessment ${e.id} q${i + 1}: answer index out of range`)
    check(!!q.explain && q.explain.length > 40, `module assessment ${e.id} q${i + 1}: weak explanation`)
    check(!!q.hint && q.hint.length > 10, `module assessment ${e.id} q${i + 1}: missing hint`)
  }
}
// BATCH 9 audit sync: the m0 ORIENTATION module has no module
// assessment BY DESIGN — it is the entry module (its lessons' own
// knowledge checks are the completion path, and the test-out door is
// meaningless for the one module nothing precedes). Every other
// module in every course has an assessment.
const NO_REWIND_MODULES = new Set(['soc101-m0'])
const rewindExpectedIds = allModuleIds.filter((id) => !NO_REWIND_MODULES.has(id))
check(REWIND_QUIZZES.length === rewindExpectedIds.length, `module assessments: ${REWIND_QUIZZES.length} vs ${rewindExpectedIds.length} modules (exempt: ${[...NO_REWIND_MODULES].join(', ')})`)
const missingRewinds = rewindExpectedIds.filter((id) => !REWIND_QUIZZES.some((e) => e.id === id))
check(missingRewinds.length === 0, `missing module assessments: ${missingRewinds.join(', ')}`)
const staleRewinds = REWIND_QUIZZES.filter((e) => !allModuleIds.includes(e.id)).map((e) => e.id)
check(staleRewinds.length === 0, `module assessments with stale module ids: ${staleRewinds.join(', ')}`)
const missingKcs = allLessonIds.filter((id) => !LESSON_QUIZZES.some((e) => e.id === id))
check(missingKcs.length === 0, `missing lesson quizzes: ${missingKcs.join(', ')}`)
const dupQuiz = allQuizTexts.filter((q, i) => allQuizTexts.indexOf(q) !== i)
check(dupQuiz.length === 0, `duplicate quiz question texts: ${[...new Set(dupQuiz)].slice(0, 5).join(' | ')}`)
const dupExamQuiz = allQuizTexts.filter((q) => allQTexts.includes(q))
check(dupExamQuiz.length === 0, `quiz questions reused from exam bank: ${dupExamQuiz.slice(0, 3).join(' | ')}`)
const maxQuizShare = Math.max(...quizDist) / allQuizTexts.length
check(maxQuizShare <= 0.4, `quiz answer key biased — A:${quizDist[0]} B:${quizDist[1]} C:${quizDist[2]} D:${quizDist[3]}`)
console.log(`  QUIZZES: ${LESSON_QUIZZES.length} knowledge checks (${LESSON_QUIZZES.length * LESSON_KC_QUESTIONS} q) + ${REWIND_QUIZZES.length} module assessments (${REWIND_QUIZZES.length * REWIND_QUESTIONS} q) — key spread A:${quizDist[0]} B:${quizDist[1]} C:${quizDist[2]} D:${quizDist[3]}`)

// --- Academy 3.0: exam registry consistency (client-safe mirror of the meta table) ---
check(EXAM_CATALOG.length === ACADEMY_EXAM_META.length, `registry: ${EXAM_CATALOG.length} exams vs meta ${ACADEMY_EXAM_META.length}`)
for (const e of ACADEMY_EXAM_META) {
  check(passMarkById(e.id) === Math.ceil(e.count * e.passPct), `registry passMark mismatch for ${e.id}`)
  check(isExamPassedById(e.id, passMarkById(e.id)), `registry: passMarkById(${e.id}) must pass isExamPassedById`)
  check(!isExamPassedById(e.id, passMarkById(e.id) - 1), `registry: one-below pass must fail for ${e.id}`)
  check(isExamPassedById(e.id, undefined) === false, `registry: undefined best must not pass for ${e.id}`)
  check(Array.isArray(e.topics) && e.topics.length >= 3, `exam meta ${e.id}: needs ≥3 topics for the Exam Center cards`)
}
console.log(`  REGISTRY: ${EXAM_CATALOG.length} exams mirrored client-safe (no banks imported)`)

// --- Academy 3.0: career learning paths ---
const allCourseCodes = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
check(CAREER_PATHS.length === 7, `paths: expected 7, got ${CAREER_PATHS.length}`)
const pathIds = CAREER_PATHS.map((p) => p.id)
check(new Set(pathIds).size === pathIds.length, 'paths: duplicate path ids')
const pathCodes = CAREER_PATHS.map((p) => p.code)
check(new Set(pathCodes).size === pathCodes.length, 'paths: duplicate path codes')
const coveredCourses = new Set<string>()
const coveredExams = new Set<string>()
for (const p of CAREER_PATHS) {
  check(!!p.name && p.name.length > 3, `path ${p.id}: weak name`)
  check(!!p.tagline && p.tagline.length > 10, `path ${p.id}: weak tagline`)
  check(!!p.audience && p.audience.length > 20, `path ${p.id}: thin audience`)
  check(!!p.outcome && p.outcome.length > 20, `path ${p.id}: thin outcome`)
  check(p.outcomeRoles.length >= 1, `path ${p.id}: no outcome roles`)
  check(p.skills.length >= 3, `path ${p.id}: needs ≥3 skills, got ${p.skills.length}`)
  check(p.steps.length >= 2, `path ${p.id}: needs ≥2 milestones, got ${p.steps.length}`)
  check(p.steps.some((s) => s.kind === 'course'), `path ${p.id}: no course milestone`)
  check(p.steps.some((s) => s.kind === 'exam'), `path ${p.id}: no exam milestone`)
  for (const [i, s] of p.steps.entries()) {
    check(!!s.label && s.label.length > 5, `path ${p.id} step ${i}: weak label`)
    check(!!s.detail && s.detail.length > 40, `path ${p.id} step ${i}: thin detail`)
    if (s.kind === 'course') {
      check(!!s.ref && allCourseCodes.includes(s.ref), `path ${p.id} step ${i}: bad course ref "${s.ref}"`)
      if (s.ref) coveredCourses.add(s.ref)
    } else if (s.kind === 'exam') {
      check(!!s.ref && EXAM_CATALOG.some((e) => e.id === s.ref), `path ${p.id} step ${i}: bad exam ref "${s.ref}"`)
      if (s.ref) coveredExams.add(s.ref)
    } else {
      check(!!s.view, `path ${p.id} step ${i}: practice step missing target view`)
      check(!!s.viewLabel, `path ${p.id} step ${i}: practice step missing viewLabel`)
    }
  }
}
for (const code of allCourseCodes) check(coveredCourses.has(code), `paths: no path covers course ${code}`)
for (const e of EXAM_CATALOG) check(coveredExams.has(e.id), `paths: no path covers exam ${e.id}`)
console.log(`  PATHS: ${CAREER_PATHS.length} paths · courses ${[...coveredCourses].join(',')} · exams ${[...coveredExams].join(',')}`)

// --- Academy 3.0: glossary (categorized, cross-linked) ---
check(FIELD_GLOSSARY.length >= 240, `glossary: expected ≥240 terms, got ${FIELD_GLOSSARY.length}`)
check(FIELD_GLOSSARY.length <= 400, `glossary: >400 terms suggests padding — got ${FIELD_GLOSSARY.length}`)
const gTerms = (FIELD_GLOSSARY || []).map(g => g.term.toLowerCase())
const dupG = gTerms.filter((t2, i) => gTerms.indexOf(t2) !== i)
check(dupG.length === 0, `duplicate glossary terms: ${[...new Set(dupG)].join(', ')}`)
const badCatG = FIELD_GLOSSARY.filter((g) => !(GLOSSARY_CATS as readonly string[]).includes(g.cat))
check(badCatG.length === 0, `glossary terms with invalid category: ${badCatG.map((g) => g.term).join(', ')}`)
const gTermSet = new Set(FIELD_GLOSSARY.map((g) => g.term))
const badRel = FIELD_GLOSSARY.filter((g) => (g.related ?? []).some((r) => !gTermSet.has(r)))
check(badRel.length === 0, `glossary related-links that do not resolve: ${badRel.map((g) => `${g.term}→${(g.related ?? []).filter((r) => !gTermSet.has(r))}`).slice(0, 5).join('; ')}`)
const relatedCount = FIELD_GLOSSARY.filter((g) => (g.related ?? []).length > 0).length
check(relatedCount >= 40, `glossary: expected ≥40 cross-linked terms, got ${relatedCount}`)
check(FIELD_GLOSSARY.every((g) => g.def.length > 30), 'glossary: every def must be >30 chars')
console.log(`  GLOSSARY: ${FIELD_GLOSSARY.length} terms across ${new Set(FIELD_GLOSSARY.map((g) => g.cat)).size} categories, ${relatedCount} cross-linked`)

// --- Pass-mark consistency (Academy 2.0: 70% threshold) ---
const kcPass = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)
const rewindPass = Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)
check(kcPass === 4 && rewindPass === 4, `pass marks must be 4/5 at 70% — got KC ${kcPass}, assessment ${rewindPass}`)
void lessonKcKey
void rewindKey

// --- Academy 5.0 enrichment coverage (the curriculum redesign) ---
{
  // BATCH 9 audit sync: the m0 orientation lessons (8) and the
  // university/bridge lessons (15) use their own practical content
  // model — labs, tours, bridging briefs — with no enrich-intro by
  // design. The audit measures the 152 TEACHING lessons at full
  // coverage instead of demanding fields those lesson types never had.
  const isBridgeLesson = (id: string) => /^m0-/.test(id) || /u-0[12]$/.test(id) || /^det-bridge-/.test(id)
  let enriched = 0, withBaseline = 0, withEvidence = 0, withInterview = 0, withRefs = 0, withSummary = 0, withIntro = 0, withPrereqs = 0
  let exempt = 0
  let artifacts = 0, baselineRows = 0
  const evidenceKinds = new Set(['winevent', 'sysmon', 'linux', 'edr', 'netflow', 'dns', 'pcap', 'proxy', 'firewall', 'email', 'entra', 'cloudtrail', 'm365', 'registry', 'forensic', 'rule', 'query', 'zeek', 'dhcp', 'other'])
  for (const t of ACADEMY_TRACKS) {
    for (const l of t.lessons) {
      const bridge = isBridgeLesson(l.id)
      if (bridge) { exempt++; continue }
      if (l.intro) { withIntro++; enriched++ } else problems.push(`enrichment: ${t.code} ${l.id}: missing intro`)
      if ((l.prereqs ?? []).length > 0) withPrereqs++
      if ((l.baseline ?? []).length >= 3) withBaseline++
      else if (l.baseline) problems.push(`enrichment: ${t.code} ${l.id}: baseline has <3 rows`)
      if ((l.evidence ?? []).length >= 1) withEvidence++
      else if (l.evidence) problems.push(`enrichment: ${t.code} ${l.id}: empty evidence array`)
      if ((l.interview ?? []).length >= 3) withInterview++
      else if (l.interview) problems.push(`enrichment: ${t.code} ${l.id}: interview has <3 questions`)
      if ((l.refs ?? []).length >= 1) withRefs++
      if (l.summary && l.summary.keyPoints.length >= 3) withSummary++
      else if (l.summary) problems.push(`enrichment: ${t.code} ${l.id}: thin summary`)
      for (const ev of l.evidence ?? []) {
        artifacts++
        if (!evidenceKinds.has(ev.kind)) problems.push(`enrichment: ${t.code} ${l.id}: unknown evidence kind "${ev.kind}"`)
        if (!ev.content || ev.content.length < 80) problems.push(`enrichment: ${t.code} ${l.id}: evidence "${ev.label.slice(0, 40)}" content too thin`)
        if (!ev.proves || !ev.doesNotProve) problems.push(`enrichment: ${t.code} ${l.id}: evidence missing proves/doesNotProve`)
        if (!/synthetic/i.test(ev.source)) problems.push(`enrichment: ${t.code} ${l.id}: evidence source not labeled synthetic: "${ev.source.slice(0, 50)}"`)
      }
      baselineRows += (l.baseline ?? []).length
      // prereqs referencing lessons must exist in the same course
      for (const p of l.prereqs ?? []) {
        if (/^[a-z]+-\d+$/.test(p) && !t.lessons.some((x) => x.id === p)) problems.push(`enrichment: ${t.code} ${l.id}: prereq "${p}" is not a lesson id in this course`)
      }
    }
  }
  const total = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)
  const teachingTotal = total - exempt
  check(withIntro === teachingTotal, `enrichment: every teaching lesson needs an intro (${withIntro}/${teachingTotal}; ${exempt} bridge/orientation lessons exempt)`)
  check(withBaseline >= teachingTotal - 2, `enrichment: baseline coverage ${withBaseline}/${teachingTotal}`)
  check(withEvidence >= teachingTotal - 2, `enrichment: evidence coverage ${withEvidence}/${teachingTotal}`)
  console.log(`  ENRICHMENT: ${enriched}/${teachingTotal} intros (${exempt} bridge/orientation lessons use the lab model) · ${withBaseline} baselines (${baselineRows} rows) · ${withEvidence} evidence lessons (${artifacts} artifacts) · ${withInterview} interview sets · ${withRefs} reference sets · ${withSummary} summaries · ${withPrereqs} with prereq chains`)
}

console.log(`\n${ok} checks passed, ${problems.length} problems found`)
if (problems.length) {
  console.log('\nPROBLEMS:')
  problems.forEach(p => console.log('  ✗ ' + p))
  process.exit(1)
} else {
  console.log('ALL ACADEMY DATA VALID ✓')
}
