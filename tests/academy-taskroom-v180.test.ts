// ============================================================
// BlueTeamDeck SOC Simulator — v180 Task Room tests
// Covers the room model + the route contract over the lesson's
// own KC bank:
//   1. buildRoomTasks: numbered tasks from the lesson's own
//      sections, one per section, inline questions assigned
//      exactly once, skill blocks present in studio order
//   2. No new question content: rooms reuse lessonQuiz — the
//      bank is untouched by the room layer
//   3. GET strips answers/hints the same way the quiz route does
//   4. POST grading: wrong answer → not credited, canonical
//      answer withheld; right answer → credited + lesson KC
//      banks only when the LAST question lands
//   5. completeLesson's gate opens through the room flow
// ============================================================
import { describe, expect, test, beforeAll } from 'bun:test'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'
import { LESSON_KC_QUESTIONS, lessonKcKey } from '../src/lib/soc/academy-quiz-types'
import { buildRoomTasks, kcqKey, creditedCount } from '../src/lib/soc/academy-taskroom'
import { completeLesson, completeQuiz, taskRoomProgress } from '../src/lib/soc/store'
import { GET, POST } from '../src/app/api/soc/academy/taskroom/route'
import { db } from '../src/lib/db'
import { TEST_COOKIE, fixtureUserId } from './authed'

// the first SOC-101 lesson with sections — the classic room case
const track = ACADEMY_TRACKS[0]!
const lesson = track.lessons.find((l) => l.sections.length >= 3 && lessonQuiz(l.id))!
const entry = lessonQuiz(lesson.id)!

// v147a pollution guard: other suites in the same bun process may have
// reset the store singleton (loaded=true, quizScores wiped). Drop the
// singleton and clean this lesson's rows so hydration starts from the DB
// truth — the room tests are then fully order-independent.
beforeAll(async () => {
  const g = globalThis as { __socStore?: unknown }
  g.__socStore = undefined
  await db.lessonProgress.deleteMany({ where: { OR: [
    { id: lesson.id },
    { id: `${lessonKcKey(lesson.id)}:quiz` },
    ...Array.from({ length: LESSON_KC_QUESTIONS }, (_, j) => ({ id: `${kcqKey(lesson.id, j)}:quiz` })),
  ] } }).catch(() => {})
})

const fixtureActor = () => ({ id: fixtureUserId('learner'), username: 'learner_fixture', displayName: null, role: 'LEARNER' as const })

describe('v180: task room model', () => {
  test('tasks are the lesson\'s own topic sections in order', () => {
    const tasks = buildRoomTasks(lesson)
    expect(tasks[0]!.kind).toBe('brief')
    const topic = tasks.filter((t) => t.kind === 'topic')
    expect(topic.length).toBe(lesson.sections.length)
    topic.forEach((t, i) => {
      expect(t.secIdx).toBe(i)
      expect(t.title).toBe(lesson.sections[i]!.h)
    })
    expect(tasks[tasks.length - 1]!.kind).toBe('finish')
    expect(tasks.every((t, i) => t.n === i + 1)).toBe(true)
  })

  test('every KC question lands under exactly one topic task', () => {
    const tasks = buildRoomTasks(lesson)
    const qIdx = tasks.flatMap((t) => t.qs)
    expect(qIdx.length).toBe(LESSON_KC_QUESTIONS)
    expect(new Set(qIdx).size).toBe(LESSON_KC_QUESTIONS)
    qIdx.forEach((q) => { expect(q).toBeGreaterThanOrEqual(0); expect(q).toBeLessThan(LESSON_KC_QUESTIONS) })
    // questions only attach to topic tasks
    tasks.filter((t) => t.kind !== 'topic').forEach((t) => expect(t.qs.length).toBe(0))
  })

  test('no new question content — the room reads the existing bank only', () => {
    // the room layer has no bank of its own: every room question index
    // resolves into the lesson's existing bank entry
    const tasks = buildRoomTasks(lesson)
    tasks.flatMap((t) => t.qs).forEach((q) => {
      expect(entry.questions[q]).toBeDefined()
    })
    expect(entry.questions.length).toBeGreaterThanOrEqual(LESSON_KC_QUESTIONS)
  })

  test('skill blocks become their own tasks in studio order', () => {
    const tasks = buildRoomTasks(lesson)
    const kinds = tasks.map((t) => t.kind)
    if (lesson.baseline?.length) expect(kinds).toContain('baseline')
    if (lesson.evidence?.length) expect(kinds).toContain('evidence')
    if (lesson.worked) expect(kinds).toContain('worked')
    // studio order: baseline → evidence → worked → … → summary
    const pos = (k: string) => kinds.indexOf(k)
    if (lesson.baseline?.length && lesson.evidence?.length) expect(pos('baseline')).toBeLessThan(pos('evidence'))
    if (lesson.evidence?.length && lesson.worked) expect(pos('evidence')).toBeLessThan(pos('worked'))
  })

  test('every lesson of every course builds a sane room', () => {
    for (const t of ACADEMY_TRACKS) {
      for (const l of t.lessons) {
        const tasks = buildRoomTasks(l)
        expect(tasks.length).toBeGreaterThan(2) // brief + at least one task + finish
        expect(tasks[0]!.n).toBe(1)
        expect(tasks.every((x, i) => x.n === i + 1)).toBe(true)
      }
    }
  })
})

describe('v180: task room route contract', () => {
  // v223: the route acts as the fixture learner — reset its rows for THIS
  // lesson so the credit/bank contract asserts a clean slate on every run.
  beforeAll(async () => {
    const uid = fixtureUserId('learner')
    await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${uid}:kcq:${lesson.id}` } } }).catch(() => {})
    await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${uid}:lesson:${lesson.id}` } } }).catch(() => {})
  })
  const req = (url: string) => new Request(`http://localhost${url}`, { headers: { cookie: TEST_COOKIE } }) as never
  const post = (body: unknown) => new Request('http://localhost/api/soc/academy/taskroom', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    body: JSON.stringify(body),
  }) as never

  test('GET returns stripped questions + credit state', async () => {
    const r = await GET(req(`?lesson=${lesson.id}`))
    expect(r.status).toBe(200)
    const d = (await r.json()) as { ok: boolean; questions: Array<{ q: string; options: string[]; hint?: string; answer?: unknown }>; credited: boolean[]; kcScore: number }
    expect(d.ok).toBe(true)
    expect(d.questions.length).toBeGreaterThanOrEqual(LESSON_KC_QUESTIONS)
    // answers never ship — same strip contract as the quiz route
    d.questions.forEach((q) => {
      expect(q.answer).toBeUndefined()
      expect(q.options.length).toBeGreaterThanOrEqual(2)
    })
    expect(Array.isArray(d.credited)).toBe(true)
  })

  test('GET 404s for an unknown lesson', async () => {
    const r = await GET(req('?lesson=nope'))
    expect(r.status).toBe(404)
  })

  test('wrong answer: not credited, canonical answer withheld', async () => {
    const q0 = entry.questions[0]!
    const wrong = (q0.answer + 1) % q0.options.length
    const r = await POST(post({ lesson: lesson.id, qIndex: 0, answer: wrong }))
    const d = (await r.json()) as { ok: boolean; credited: boolean; result: { correct: boolean; answerIndex?: number } }
    expect(r.status).toBe(200)
    expect(d.ok).toBe(true)
    expect(d.credited).toBe(false)
    expect(d.result.correct).toBe(false)
    expect(d.result.answerIndex).toBeUndefined()
  })

  test('right answer credits the question; lesson KC banks only on the last one', async () => {
    // the classic checkpoint (`lesson:<id>` score) banks only when the LAST
    // question lands — the route's banked flag is the contract. The first
    // right answer already bumps the per-question credit count (kcq rows),
    // which is NOT checkpoint banking.
    let bankedSeen = false
    for (let j = 0; j < LESSON_KC_QUESTIONS; j++) {
      const q = entry.questions[j]!
      const r = await POST(post({ lesson: lesson.id, qIndex: j, answer: q.answer }))
      const d = (await r.json()) as { ok: boolean; credited: boolean; banked?: boolean }
      expect(d.credited).toBe(true)
      if (j < LESSON_KC_QUESTIONS - 1) expect(d.banked).toBeFalsy() // not the last question — no banking of the classic score
      if (d.banked) bankedSeen = true
    }
    // the LAST question banks the classic checkpoint at full marks
    expect(bankedSeen).toBe(true)
    const { credited, kcScore } = await taskRoomProgress(lesson.id, fixtureActor())
    expect(credited.filter(Boolean).length).toBe(LESSON_KC_QUESTIONS)
    expect(kcScore).toBe(LESSON_KC_QUESTIONS)
    // the reader agrees
    expect(creditedCount({ [kcqKey(lesson.id, 0)]: 1 }, lesson.id)).toBeGreaterThanOrEqual(1)
  })

  test('invalid body is rejected', async () => {
    const r = await POST(post({ lesson: lesson.id, qIndex: -1, answer: 0 }))
    expect(r.status).toBe(400)
    const r2 = await POST(post({ lesson: lesson.id, qIndex: 0, answer: 99 }))
    expect(r2.status).toBe(400)
  })

  test('completeLesson gate opens through the room flow', async () => {
    // kcScore is banked at full marks (previous test) — the classic
    // earned-completion gate must now open for the same lesson
    const res = await completeLesson(lesson.id, fixtureActor())
    expect(res.ok).toBe(true)
  })

  test('POST re-grade of a credited question pays no new XP', async () => {
    const q = entry.questions[0]!
    const r = await POST(post({ lesson: lesson.id, qIndex: 0, answer: q.answer }))
    const d = (await r.json()) as { ok: boolean; credited: boolean; xpDelta: number }
    expect(d.credited).toBe(true)
    expect(d.xpDelta).toBe(0)
  })
})

describe('v180: store reader', () => {
  test('taskRoomProgress reads the kcq markers and lesson score', async () => {
    const { credited, kcScore } = await taskRoomProgress(lesson.id, fixtureActor())
    expect(credited.length).toBe(LESSON_KC_QUESTIONS)
    expect(credited.every(Boolean)).toBe(true)
    expect(kcScore).toBe(LESSON_KC_QUESTIONS)
  })
})

describe('v181: hydration keeps lessonsDone clean', () => {
  // The LessonProgress table is a grab-bag: kcq credits, exam/rewind/lab
  // quiz rows all persist there. loadPersisted used to map EVERY row into
  // lessonsDone, so a Task Room's 5 credits added 5 phantom "lessons" (and
  // exam:easy:quiz masqueraded as a lesson id). v181: only bare real
  // lesson ids hydrate into lessonsDone.
  test('quiz/kcq rows never leak into lessonsDone on hydration', async () => {
    // write the markers the room flow writes (they land as :quiz rows)
    for (let j = 0; j < LESSON_KC_QUESTIONS; j++) {
      await completeQuiz(kcqKey(lesson.id, j), 1, 1, 0)
    }
    await completeQuiz(`lesson:${lesson.id}`, LESSON_KC_QUESTIONS, LESSON_KC_QUESTIONS, 0)
    // v223: self-contained — bank the bare lesson row in THIS namespace
    // (the checkpoint above opens the gate; earlier describes bank through
    // the fixture learner, not here).
    await completeLesson(lesson.id)
    // fresh-process hydration: drop the singleton, re-load from the DB
    const g = globalThis as { __socStore?: unknown }
    const saved = g.__socStore
    g.__socStore = undefined
    const { credited, kcScore } = await taskRoomProgress(lesson.id)
    const s = g.__socStore as { progress: { lessonsDone: string[] } }
    g.__socStore = saved
    // the credits survived (persistence intact)…
    expect(credited.every(Boolean)).toBe(true)
    expect(kcScore).toBe(LESSON_KC_QUESTIONS)
    // …and lessonsDone holds only bare lesson ids — no kcq/lesson/exam rows
    for (const id of s.progress.lessonsDone) {
      expect(id.includes(':')).toBe(false)
    }
    // the bare lesson id from earlier tests is still there
    expect(s.progress.lessonsDone).toContain(lesson.id)
  })
})
