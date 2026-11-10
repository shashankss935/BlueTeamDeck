// ============================================================
// CyberRange SOC — Course-book export manifest builder
//
// Phase 2 of the PDF export: walks the REAL course source of
// truth (the same TS modules the app serves) and writes one
// JSON manifest per course, plus a global inventory.
//
// ASSESSMENT POLICY (enforced here, at extraction time):
//   Knowledge checks / rewind quizzes are graded by
//   /api/soc/academy/quiz — the bank file is explicitly
//   server-side-only ("correct answers can never be read from
//   the bundle"). Exam answers/explanations are revealed in the
//   UI only AFTER submission. This export therefore ships
//   questions, options and hints ONLY and NEVER serializes
//   `answer` or `explain` fields. They are counted as
//   "withheld by design" in the manifest.
//
// Run:  bun scripts/export/extract-courses.ts
// ============================================================

import { writeFileSync, mkdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { ACADEMY_TRACKS } from '../../src/lib/soc/academy-curriculum'
import { ACADEMY_MODULES } from '../../src/lib/soc/academy-modules'
import { LESSON_QUIZZES, REWIND_QUIZZES } from '../../src/lib/soc/academy-quiz-bank'
import { SOC_EXAMS } from '../../src/lib/soc/academy-exams'
import { FIELD_GLOSSARY } from '../../src/lib/soc/academy-glossary'
import {
  LEVELS, MODES, DIFFICULTIES, LENGTHS, TRAINING_CATEGORIES, SKILLS,
} from '../../src/lib/soc/training/types'
import {
  QUIZ_PASS_PCT, LESSON_KC_QUESTIONS, REWIND_QUESTIONS,
} from '../../src/lib/soc/academy-quiz-types'
import type { TrackLesson, AcademyTrack } from '../../src/lib/soc/academy-types'

const OUT_DIR = resolve(import.meta.dir, 'out')
mkdirSync(OUT_DIR, { recursive: true })

const GENERATED_AT = new Date().toISOString()

const SOURCE_FILES = [
  'src/lib/soc/academy-types.ts',
  'src/lib/soc/academy-curriculum.ts',
  'src/lib/soc/academy-curriculum-l1.ts',
  'src/lib/soc/academy-curriculum-l2.ts',
  'src/lib/soc/academy-curriculum-l3.ts',
  'src/lib/soc/academy-curriculum-net.ts',
  'src/lib/soc/academy-curriculum-cloud.ts',
  'src/lib/soc/academy-curriculum-det.ts',
  'src/lib/soc/academy-curriculum-cti.ts',
  'src/lib/soc/academy-enrich.ts',
  'src/lib/soc/academy-enrich-l1.ts',
  'src/lib/soc/academy-enrich-l2.ts',
  'src/lib/soc/academy-enrich-l3.ts',
  'src/lib/soc/academy-enrich-net.ts',
  'src/lib/soc/academy-enrich-cloud.ts',
  'src/lib/soc/academy-enrich-det.ts',
  'src/lib/soc/academy-enrich-cti.ts',
  'src/lib/soc/academy-modules.ts',
  'src/lib/soc/academy-quiz-bank.ts',
  'src/lib/soc/academy-quiz-l1.ts',
  'src/lib/soc/academy-quiz-l2.ts',
  'src/lib/soc/academy-quiz-l3.ts',
  'src/lib/soc/academy-quiz-net.ts',
  'src/lib/soc/academy-quiz-types.ts',
  'src/lib/soc/academy-exams.ts',
  'src/lib/soc/academy-exam-easy.ts',
  'src/lib/soc/academy-exam-medium.ts',
  'src/lib/soc/academy-exam-hard.ts',
  'src/lib/soc/exam-balance.ts',
  'src/lib/soc/academy-glossary.ts',
  'src/lib/soc/training/types.ts',
  'src/components/soc/academy-view.tsx',
  'src/components/soc/academy/markdown.tsx',
  'src/components/soc/academy/bits.tsx',
  'src/components/soc/academy/panels.tsx',
  'src/components/soc/academy/quiz.tsx',
  'src/components/soc/academy/navigator.tsx',
  'src/components/soc/academy/lesson-studio.tsx',
  'src/components/soc/academy/exam-runner.tsx',
  'src/components/soc/academy/catalog.tsx',
]

// ---------- md-lite statistics (verbatim content accounting) ----------
function mdStats(md: string) {
  return {
    chars: md.length,
    codeBlocks: (md.match(/```/g) ?? []).length / 2,
    tables: (md.split('\n').filter((l) => /^\|[\s-|]+\|$/.test(l)).length),
    bullets: (md.match(/^- /gm) ?? []).length,
    subHeadings: (md.match(/^## /gm) ?? []).length,
  }
}

function lessonOut(l: TrackLesson, srcPrefix: string) {
  return {
    sourceId: `${srcPrefix}/lesson/${l.id}`,
    id: l.id,
    title: l.title,
    mins: l.mins,
    // Academy 5.0: the COMPLETE student-facing lesson is exported —
    // introduction, objectives, prerequisites, core sections, baseline
    // (normal vs suspicious), evidence artifacts (synthetic, labeled),
    // worked investigation, mistakes, practice, interview prep,
    // references, takeaway and the structured summary.
    intro: l.intro ?? null,
    objectives: l.objectives,
    prereqs: l.prereqs ?? [],
    sections: l.sections.map((s, i) => ({
      sourceId: `${srcPrefix}/lesson/${l.id}/section/${i + 1}`,
      n: i + 1,
      h: s.h,
      md: s.md,
      stats: mdStats(s.md),
    })),
    baseline: (l.baseline ?? []).map((b, i) => ({
      sourceId: `${srcPrefix}/lesson/${l.id}/baseline/${i + 1}`,
      n: i + 1,
      context: b.context,
      normal: b.normal,
      suspicious: b.suspicious,
      note: b.note,
    })),
    evidence: (l.evidence ?? []).map((ev, i) => ({
      sourceId: `${srcPrefix}/lesson/${l.id}/evidence/${i + 1}`,
      n: i + 1,
      label: ev.label,
      source: ev.source,
      kind: ev.kind,
      synthetic: true,
      content: ev.content,
      fields: (ev.fields ?? []).map((f) => ({ name: f.name, meaning: f.meaning })),
      proves: ev.proves,
      doesNotProve: ev.doesNotProve,
      correlateWith: ev.correlateWith ?? [],
    })),
    worked: l.worked ? {
      sourceId: `${srcPrefix}/lesson/${l.id}/worked`,
      scenario: l.worked.scenario,
      steps: l.worked.steps.map((st, i) => ({ n: i + 1, action: st.action, detail: st.detail })),
      verdict: l.worked.verdict,
    } : null,
    mistakes: l.mistakes ?? [],
    practice: l.practice ? { guided: l.practice.guided, challenge: l.practice.challenge } : null,
    interview: l.interview ?? [],
    refs: (l.refs ?? []).map((r) => ({ label: r.label, note: r.note ?? null })),
    tips: l.tips.map((t, i) => ({ sourceId: `${srcPrefix}/lesson/${l.id}/tip/${i + 1}`, n: i + 1, text: t })),
    takeaway: l.takeaway ?? null,
    summary: l.summary ? { keyPoints: l.summary.keyPoints, next: l.summary.next } : null,
  }
}

// ---------- safe quiz view (answer + explain NEVER serialized) ----------
function quizView(bankId: string, questions: Array<{ q: string; options: string[]; hint?: string }>, srcPrefix: string) {
  return {
    sourceId: `${srcPrefix}/quiz/${bankId}`,
    id: bankId,
    questions: questions.map((q, i) => ({
      sourceId: `${srcPrefix}/quiz/${bankId}/q${i + 1}`,
      n: i + 1,
      q: q.q,
      options: q.options,
      ...(q.hint ? { hint: q.hint } : {}),
    })),
  }
}

function labOut(labRaw: unknown, srcPrefix: string) {
  const l = labRaw as { level: string; mode: string; categories: string[]; difficulty: string; length: string }
  const mode = MODES.find((m) => m.id === l.mode)
  const diff = DIFFICULTIES.find((d) => d.id === l.difficulty)
  const len = LENGTHS.find((x) => x.id === l.length)
  const level = LEVELS.find((x) => x.id === l.level)
  return {
    sourceId: `${srcPrefix}/lab/${l.level}-${l.mode}-${l.categories.join('+')}-${l.difficulty}-${l.length}`,
    level: l.level,
    levelTitle: level?.title ?? l.level,
    mode: l.mode,
    modeName: mode?.name ?? l.mode,
    modeBlurb: mode?.blurb ?? '',
    difficulty: l.difficulty,
    difficultyName: diff?.name ?? l.difficulty,
    difficultyBlurb: diff?.blurb ?? '',
    length: l.length,
    lengthName: len?.name ?? l.length,
    lengthMinutes: len?.minutes ?? '',
    categories: l.categories.map((c) => {
      const cat = TRAINING_CATEGORIES.find((t) => t.id === c)
      return { id: c, name: cat?.name ?? c, blurb: cat?.blurb ?? '' }
    }),
  }
}

// ---------- build one course manifest ----------
const problems: string[] = []
const inventory: any = { generatedAt: GENERATED_AT, sourceOfTruth: SOURCE_FILES, courses: [] }

for (const track of ACADEMY_TRACKS) {
  const srcPrefix = track.code
  const extras = ACADEMY_MODULES[track.code]
  const problemsForCourse: string[] = []

  // --- module/lesson partition checks ---
  const moduleLessonIds = (extras?.modules ?? []).flatMap((m) => m.lessonIds)
  const dupes = moduleLessonIds.filter((id, i) => moduleLessonIds.indexOf(id) !== i)
  if (dupes.length) problemsForCourse.push(`lessons assigned to multiple modules: ${[...new Set(dupes)].join(', ')}`)
  const orphans = track.lessons.filter((l) => !moduleLessonIds.includes(l.id))
  if (orphans.length) problemsForCourse.push(`lessons not in any module: ${orphans.map((o) => o.id).join(', ')}`)
  const missingLessons = moduleLessonIds.filter((id) => !track.lessons.some((l) => l.id === id))
  if (missingLessons.length) problemsForCourse.push(`module lessonIds missing from track: ${missingLessons.join(', ')}`)

  // --- quiz coverage ---
  const kcByLesson = new Map(LESSON_QUIZZES.map((e) => [e.id, e]))
  const rewindByModule = new Map(REWIND_QUIZZES.map((e) => [e.id, e]))
  const knowledgeChecks: any[] = []
  for (const l of track.lessons) {
    const entry = kcByLesson.get(l.id)
    if (!entry) { problemsForCourse.push(`no knowledge check bank for lesson ${l.id}`); continue }
    if (entry.questions.length !== LESSON_KC_QUESTIONS)
      problemsForCourse.push(`lesson ${l.id}: KC has ${entry.questions.length} questions (expected ${LESSON_KC_QUESTIONS})`)
    knowledgeChecks.push(quizView(`lesson:${l.id}`, entry.questions, srcPrefix))
  }
  const rewinds: any[] = []
  for (const m of extras?.modules ?? []) {
    const entry = rewindByModule.get(m.id)
    if (!entry) { problemsForCourse.push(`no rewind bank for module ${m.id}`); continue }
    if (entry.questions.length !== REWIND_QUESTIONS)
      problemsForCourse.push(`module ${m.id}: rewind has ${entry.questions.length} questions (expected ${REWIND_QUESTIONS})`)
    rewinds.push(quizView(`rewind:${m.id}`, entry.questions, srcPrefix))
  }

  // --- linked certification exam (questions only; answers withheld) ---
  let exam: any = null
  if (track.examId) {
    const e = SOC_EXAMS.find((x) => x.id === track.examId)
    if (!e) problemsForCourse.push(`track.examId ${track.examId} has no matching exam`)
    else {
      const topicCounts: Record<string, number> = {}
      for (const q of e.questions) topicCounts[q.topic] = (topicCounts[q.topic] ?? 0) + 1
      exam = {
        sourceId: `${srcPrefix}/exam/${e.id}`,
        id: e.id,
        name: e.name,
        difficulty: e.difficulty,
        tier: e.tier,
        blurb: e.blurb,
        passPct: e.passPct,
        passMark: Math.ceil(e.questions.length * e.passPct),
        xpPerCorrect: e.xpPerCorrect,
        questionCount: e.questions.length,
        topicCounts,
        // canonical balanced order (exam-balance.ts, deterministic) — the exact
        // question sequence the app serves. Answer + explain withheld by policy.
        questions: e.questions.map((q, i) => ({
          sourceId: `${srcPrefix}/exam/${e.id}/q${String(i + 1).padStart(3, '0')}`,
          n: i + 1,
          topic: q.topic,
          q: q.q,
          options: q.options,
        })),
      }
    }
  }

  // --- course manifest ---
  const lessonsFlat = track.lessons.map((l) => lessonOut(l, srcPrefix))
  const modules = (extras?.modules ?? []).map((m, idx) => ({
    sourceId: `${srcPrefix}/module/${m.id}`,
    idx: idx + 1,
    id: m.id,
    title: m.title,
    blurb: m.blurb,
    labTitle: m.labTitle,
    lab: labOut(m.lab, `${srcPrefix}/module/${m.id}`),
    lessonIds: m.lessonIds,
    lessons: m.lessonIds.map((id) => lessonsFlat.find((l) => l.id === id)).filter(Boolean),
    rewind: rewinds.find((r) => r.id === `rewind:${m.id}`) ?? null,
  }))
  const standaloneLessons = orphans.map((l) => lessonOut(l, srcPrefix))

  const allSections = lessonsFlat.flatMap((l) => l.sections)
  const kcQuestionCount = knowledgeChecks.reduce((s, k) => s + k.questions.length, 0)
  const rewindQuestionCount = rewinds.reduce((s, r) => s + r.questions.length, 0)
  const withheld = {
    policy:
      'Correct-answer indexes and explanations are intentionally withheld. Knowledge checks and rewind quizzes are graded server-side (/api/soc/academy/quiz) and the source comment forbids shipping the key to any client; exam answers are revealed in-app only after submission. Questions, options, hints, topics and scoring rules are exported in full.',
    knowledgeCheckAnswerKeysWithheld: kcQuestionCount,
    rewindAnswerKeysWithheld: rewindQuestionCount,
    examAnswerKeysWithheld: exam ? exam.questionCount : 0,
  }

  const manifest = {
    generatedAt: GENERATED_AT,
    exporter: 'scripts/export/extract-courses.ts',
    course: {
      sourceId: `${srcPrefix}/track`,
      code: track.code,
      name: track.name,
      tier: track.tier,
      blurb: track.blurb,
      examId: track.examId ?? null,
      stats: {
        modules: modules.length,
        lessons: track.lessons.length,
        minutes: track.lessons.reduce((s, l) => s + l.mins, 0),
        sections: allSections.length,
        sectionChars: allSections.reduce((s, x) => s + x.md.length, 0),
        tips: lessonsFlat.reduce((s, l) => s + l.tips.length, 0),
        codeBlocks: allSections.reduce((s, x) => s + x.stats.codeBlocks, 0),
        tables: allSections.reduce((s, x) => s + x.stats.tables, 0),
        bullets: allSections.reduce((s, x) => s + x.stats.bullets, 0),
        // Academy 5.0 enrichment depth
        intros: lessonsFlat.filter((l) => l.intro).length,
        baselineRows: lessonsFlat.reduce((s, l) => s + l.baseline.length, 0),
        evidenceArtifacts: lessonsFlat.reduce((s, l) => s + l.evidence.length, 0),
        evidenceFieldDefs: lessonsFlat.reduce((s, l) => s + l.evidence.reduce((n, e) => n + e.fields.length, 0), 0),
        workedInvestigations: lessonsFlat.filter((l) => l.worked).length,
        interviewQuestions: lessonsFlat.reduce((s, l) => s + l.interview.length, 0),
        references: lessonsFlat.reduce((s, l) => s + l.refs.length, 0),
        summaries: lessonsFlat.filter((l) => l.summary).length,
        knowledgeCheckQuestions: kcQuestionCount,
        rewindQuestions: rewindQuestionCount,
        examQuestions: exam?.questionCount ?? 0,
      },
    },
    completionRequirements: {
      lessonsRead: 'every lesson marked read in the reader',
      knowledgeChecks: `every lesson knowledge check passed at ≥${Math.round(QUIZ_PASS_PCT * 100)}% (server-graded)`,
      rewindQuizzes: `every module rewind quiz passed at ≥${Math.round(QUIZ_PASS_PCT * 100)}% (server-graded)`,
      capstone: `${track.code} capstone exercise completed in the Training Lab`,
      certification: track.examId
        ? `pass the linked ${track.examId} certification exam at ≥${Math.round((exam?.passPct ?? 0.7) * 100)}%`
        : 'specialist elective — certified by knowledge checks + rewind quizzes (no exam)',
    },
    modules,
    standaloneLessons,
    capstone: extras
      ? {
          sourceId: `${srcPrefix}/capstone`,
          title: extras.capstone.title,
          blurb: extras.capstone.blurb,
          // exam-based capstones (NET-401 Wire Assessment) carry no lab preset
          lab: extras.capstone.lab ? labOut(extras.capstone.lab, `${srcPrefix}/capstone`) : null,
          examId: extras.capstone.examId ?? null,
        }
      : null,
    knowledgeChecks,
    // rewinds are also embedded per-module; kept here for cross-checking
    rewindQuizzes: rewinds,
    exam,
    glossary: {
      sourceId: 'academy/field-glossary',
      note: 'Shared Academy-wide Field Glossary (academy-glossary.ts) — attached to the Academy as a whole; included in every course book so each book is self-contained.',
      terms: FIELD_GLOSSARY.map((g, i) => ({ sourceId: `academy/glossary/${i + 1}`, term: g.term, def: g.def })),
    },
    trainingLabReference: {
      sourceId: 'academy/training-lab',
      note: 'Labs launch the Training Lab with the preset shown. Scenario content is generated dynamically by the training engine at run time; a static book carries the full preset, mode, difficulty, length and category descriptors.',
      levels: LEVELS.map((l) => ({ id: l.id, title: l.title, role: l.role, target: l.target, does: l.does })),
      modes: MODES.map((m) => ({ id: m.id, name: m.name, blurb: m.blurb, recommended: m.recommended })),
      difficulties: DIFFICULTIES.map((d) => ({ id: d.id, name: d.name, blurb: d.blurb })),
      lengths: LENGTHS.map((l) => ({ id: l.id, name: l.name, minutes: l.minutes })),
      categories: TRAINING_CATEGORIES.map((c) => ({ id: c.id, name: c.name, blurb: c.blurb })),
      skills: SKILLS.map((s) => ({ id: s.id, name: s.name, desc: s.desc })),
    },
    withheld,
    validation: { problems: problemsForCourse },
  }

  writeFileSync(resolve(OUT_DIR, `manifest-${track.code}.json`), JSON.stringify(manifest, null, 2))

  inventory.courses.push({
    code: track.code,
    name: track.name,
    tier: track.tier,
    examId: track.examId ?? null,
    stats: manifest.course.stats,
    modules: modules.length,
    capstone: !!extras,
    problems: problemsForCourse,
  })
  if (problemsForCourse.length) problems.push(...problemsForCourse.map((p) => `${track.code}: ${p}`))
}

// ---------- global expectations (mirror scripts/audit-academy.ts) ----------
const EXPECT_LESSONS: Record<string, number> = {
  'SOC-101': 26, 'SOC-201': 24, 'SOC-301': 24, 'NET-401': 28,
  'CLOUD-401': 18, 'DET-401': 16, 'CTI-401': 16,
}
for (const c of inventory.courses) {
  if (EXPECT_LESSONS[c.code] && c.stats.lessons !== EXPECT_LESSONS[c.code])
    problems.push(`${c.code}: expected ${EXPECT_LESSONS[c.code]} lessons, got ${c.stats.lessons}`)
  // career exams carry 100 questions; the four specialist assessments carry 40
  const expectExam = ['SOC-101', 'SOC-201', 'SOC-301'].includes(c.code) ? 100 : 40
  if (c.examId && c.stats.examQuestions !== expectExam)
    problems.push(`${c.code}: expected ${expectExam} exam questions, got ${c.stats.examQuestions}`)
}

inventory.expectations = EXPECT_LESSONS
inventory.problems = problems
writeFileSync(resolve(OUT_DIR, 'inventory.json'), JSON.stringify(inventory, null, 2))

// ---------- console summary ----------
console.log(`export manifest built at ${GENERATED_AT}\n`)
for (const c of inventory.courses) {
  const s = c.stats
  console.log(`${c.code}  ${c.name}`)
  console.log(`  modules ${c.modules} · lessons ${s.lessons} · ~${s.minutes} min · sections ${s.sections} (${s.sectionChars} chars) · tips ${s.tips}`)
  console.log(`  code blocks ${s.codeBlocks} · md tables ${s.tables} · bullets ${s.bullets}`)
  console.log(`  enrichment: intros ${s.intros} · baseline rows ${s.baselineRows} · evidence ${s.evidenceArtifacts} (${s.evidenceFieldDefs} field defs) · worked ${s.workedInvestigations} · interview Qs ${s.interviewQuestions} · refs ${s.references} · summaries ${s.summaries}`)
  console.log(`  KC questions ${s.knowledgeCheckQuestions} · rewind questions ${s.rewindQuestions} · exam questions ${s.examQuestions} (answers withheld: ${s.knowledgeCheckQuestions + s.rewindQuestions + s.examQuestions})`)
}
console.log(`\nglossary terms: ${FIELD_GLOSSARY.length}`)
console.log(problems.length ? `\nPROBLEMS (${problems.length}):\n- ${problems.join('\n- ')}` : '\nvalidation: no problems found')

// file sizes for provenance
console.log('\nsource file sizes:')
for (const f of SOURCE_FILES) {
  try { console.log(`  ${f} (${Math.round(statSync(resolve(import.meta.dir, '../..', f)).size / 1024)} KB)`) } catch { /* ignore */ }
}
