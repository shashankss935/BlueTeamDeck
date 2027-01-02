// ============================================================
// U2 (v211.2) — per-attempt server-seeded randomisation tests.
//
// Pins the done-when contract: "Two consecutive attempts visibly
// differ (order/options)" while grading stays 100% server-side:
//   • every GET mints a fresh seed; question order AND option order
//     are seed-permuted (deterministic, stateless)
//   • POST with the seed grades the permuted attempt correctly
//     (all-correct → full score, all-wrong → zero, exact mapping)
//   • POST without the seed still grades the canonical layout (the
//     programmatic contract used by tests and the voice tutor)
//   • answers/explanations remain stripped from every GET payload
// ============================================================
import { beforeAll, describe, expect, test } from 'bun:test'
import {
  newAttemptSeed, parseAttemptSeed, attemptQuestionOrder, attemptOptionOrder, canonicalizeAttemptAnswers,
} from '../src/lib/soc/attempt-order'
import { GET as examGET, POST as examPOST } from '../src/app/api/soc/academy/exam/route'
import { GET as quizGET, POST as quizPOST } from '../src/app/api/soc/academy/quiz/route'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'
import { ADMIN_COOKIE, TEST_COOKIE, fixtureUserId } from './authed'

type RouteReq = Parameters<typeof examGET>[0]
function getReq(url: string, cookie: string = TEST_COOKIE): RouteReq {
  return new Request(url, { method: 'GET', headers: { cookie } }) as unknown as RouteReq
}
function postReq(url: string, body: unknown, cookie: string = TEST_COOKIE): RouteReq {
  return new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) }) as unknown as RouteReq
}

const easy = SOC_EXAMS.find((e) => e.id === 'easy')!
const canonicalCorrect = easy.questions.map((q) => q.answer)

/** Build the displayed-space answer vector for a served attempt:
 *  position p shows canonical question order[p] with options permuted
 *  by optOrder — so the correct DISPLAYED pick is optOrder.indexOf(answer). */
function displayedCorrect(seed: string): number[] {
  const order = attemptQuestionOrder(easy.questions.length, seed)
  return order.map((qi) => {
    const q = easy.questions[qi]
    return attemptOptionOrder(q.options.length, seed, qi).indexOf(q.answer)
  })
}
function displayedWrong(seed: string): number[] {
  const order = attemptQuestionOrder(easy.questions.length, seed)
  return order.map((qi) => {
    const q = easy.questions[qi]
    const correct = attemptOptionOrder(q.options.length, seed, qi).indexOf(q.answer)
    return (correct + 1) % q.options.length
  })
}

// ---------- 1. pure helpers ----------
describe('U2 attempt-order helpers', () => {
  test('newAttemptSeed mints fresh, parseable seeds', () => {
    const a = newAttemptSeed()
    const b = newAttemptSeed()
    expect(a).not.toBe(b)
    expect(parseAttemptSeed(a)).toBe(a)
  })
  test('parseAttemptSeed: strict — malformed falls back to the canonical path', () => {
    expect(parseAttemptSeed('123')).toBe('123')
    expect(parseAttemptSeed(123)).toBeNull()
    expect(parseAttemptSeed('abc')).toBeNull()
    expect(parseAttemptSeed('12x3')).toBeNull()
    expect(parseAttemptSeed('')).toBeNull()
    expect(parseAttemptSeed('0')).toBeNull()
    expect(parseAttemptSeed('' + 2 ** 31)).toBeNull() // out of range
    expect(parseAttemptSeed('2147483647')).toBe('2147483647')
    expect(parseAttemptSeed(undefined)).toBeNull()
  })
  test('permutations are deterministic in the seed and are real permutations', () => {
    const seed = '777'
    const o1 = attemptQuestionOrder(110, seed)
    const o2 = attemptQuestionOrder(110, seed)
    expect(o1).toEqual(o2)
    expect([...o1].sort((a, b) => a - b)).toEqual(Array.from({ length: 110 }, (_, i) => i))
    const opts = attemptOptionOrder(4, seed, 3)
    expect([...opts].sort((a, b) => a - b)).toEqual([0, 1, 2, 3])
  })
  test('different seeds visibly differ (the memorisation fix)', () => {
    const o1 = attemptQuestionOrder(110, '1')
    const o2 = attemptQuestionOrder(110, '2')
    expect(o1).not.toEqual(o2)
    const p1 = attemptOptionOrder(4, '9', 0)
    const p2 = attemptOptionOrder(4, '10', 0)
    // 4-option permutations CAN collide across two seeds; the exam-order
    // difference above is the hard guarantee, this is best-effort
    expect(p1).not.toEqual(p2)
  })
  test('canonicalizeAttemptAnswers inverts a served permutation exactly', () => {
    const seed = newAttemptSeed()
    const displayed = displayedCorrect(seed)
    const canonical = canonicalizeAttemptAnswers(displayed, easy.questions.length, easy.questions.map((q) => q.options.length), seed)
    expect(canonical).toEqual(canonicalCorrect)
    // unanswered (-1) survives the permutation
    const blanks = new Array(easy.questions.length).fill(-1)
    expect(canonicalizeAttemptAnswers(blanks, easy.questions.length, easy.questions.map((q) => q.options.length), seed)).toEqual(blanks)
  })
})

// ---------- 2. exam route ----------
describe('U2 exam route: served attempts differ, grading stays exact (admin legacy contract)', () => {
  test('GET mints a seed and serves permuted, stripped questions', async () => {
    const r1 = await examGET(getReq('http://localhost/api/soc/academy/exam?id=easy', ADMIN_COOKIE))
    const j1 = await r1.json()
    expect(r1.status).toBe(200)
    expect(j1.ok).toBe(true)
    expect(j1.seed).toBeTruthy()
    expect(j1.questions.length).toBe(easy.questions.length)
    // answers/explanations never ship on GET (U3 guard on the wire)
    for (const q of j1.questions) {
      expect(q.answer).toBeUndefined()
      expect(q.explain).toBeUndefined()
    }
  })
  test('two consecutive GETs serve visibly different papers', async () => {
    const [j1, j2] = await Promise.all([
      (await examGET(getReq('http://localhost/api/soc/academy/exam?id=easy', ADMIN_COOKIE))).json(),
      (await examGET(getReq('http://localhost/api/soc/academy/exam?id=easy', ADMIN_COOKIE))).json(),
    ])
    expect(j1.seed).not.toBe(j2.seed)
    const t1 = j1.questions.map((q: { q: string }) => q.q).join('|')
    const t2 = j2.questions.map((q: { q: string }) => q.q).join('|')
    expect(t1).not.toBe(t2) // question ORDER differs
    // option layout differs somewhere too (scan for at least one)
    const j1m = new Map(j1.questions.map((q: { q: string; options: string[] }) => [q.q, q.options.join('§')]))
    const optDiffers = j2.questions.some((q: { q: string; options: string[] }) => j1m.get(q.q) !== q.options.join('§'))
    expect(optDiffers).toBe(true)
  })
  test('POST with the seed grades a perfect permuted attempt at full score', async () => {
    const g = await (await examGET(getReq('http://localhost/api/soc/academy/exam?id=easy', ADMIN_COOKIE))).json()
    const answers = displayedCorrect(g.seed)
    const r = await examPOST(postReq('http://localhost/api/soc/academy/exam', { id: 'easy', answers, seed: g.seed }, ADMIN_COOKIE))
    const j = await r.json()
    expect(j.ok).toBe(true)
    expect(j.score).toBe(j.total)
    expect(j.passed).toBe(true)
  })
  test('POST with the seed grades an all-wrong permuted attempt at zero', async () => {
    const g = await (await examGET(getReq('http://localhost/api/soc/academy/exam?id=easy', ADMIN_COOKIE))).json()
    const answers = displayedWrong(g.seed)
    const r = await examPOST(postReq('http://localhost/api/soc/academy/exam', { id: 'easy', answers, seed: g.seed }, ADMIN_COOKIE))
    const j = await r.json()
    expect(j.ok).toBe(true)
    expect(j.score).toBe(0)
    expect(j.passed).toBe(false)
  })
  test('POST WITHOUT the seed still grades the canonical layout (admin contract)', async () => {
    const r = await examPOST(postReq('http://localhost/api/soc/academy/exam', { id: 'easy', answers: canonicalCorrect }, ADMIN_COOKIE))
    const j = await r.json()
    expect(j.ok).toBe(true)
    expect(j.score).toBe(j.total)
  })
  test('a malformed seed degrades to canonical grading, never a 500', async () => {
    const r = await examPOST(postReq('http://localhost/api/soc/academy/exam', { id: 'easy', answers: canonicalCorrect, seed: 'not-a-seed' }, ADMIN_COOKIE))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.score).toBe(j.total)
  })
})

// ---------- 3. quiz route (lesson knowledge checks) ----------
describe('U2 quiz route: knowledge checks randomise per attempt too', () => {
  const LESSON = 'l1u-01' // a v56 upgrade lesson with a 5-question KC
  const entry = lessonQuiz(LESSON)!

  // v213 (G6): the lesson's module sits at the END of the SOC-101 order —
  // the prerequisite gate requires every earlier module credited. Seed
  // test-out credit (assessment 5/5) for all prior modules through the
  // real earning path (completeQuiz), never by poking the non-exported
  // store singleton; the gate behavior itself is pinned by the G6 gate
  // tests in tests/exam-standards-g.test.ts.
  beforeAll(async () => {
    const { trackExtras } = await import('../src/lib/soc/academy-modules')
    const { rewindKey } = await import('../src/lib/soc/academy-quiz-types')
    const { completeQuiz } = await import('../src/lib/soc/store')
    const actor = { id: fixtureUserId('learner'), username: 'learner_fixture', displayName: null, role: 'LEARNER' as const }
    const modules = trackExtras('SOC-101')?.modules ?? []
    for (const m of modules) {
      const mod = m as { id: string; lessonIds: string[] }
      if (mod.lessonIds.includes(LESSON)) break
      await completeQuiz(rewindKey(mod.id), 5, 5, 0, actor)
    }
  })

  test('GET mints a seed and permutes the 5-question KC', async () => {
    const [j1, j2] = await Promise.all([
      (await quizGET(getReq(`http://localhost/api/soc/academy/quiz?kind=lesson&id=${LESSON}`))).json(),
      (await quizGET(getReq(`http://localhost/api/soc/academy/quiz?kind=lesson&id=${LESSON}`))).json(),
    ])
    expect(j1.ok).toBe(true)
    expect(j1.seed).toBeTruthy()
    expect(j1.questions.length).toBe(entry.questions.length)
    // the two attempts differ in question order and/or option layout
    const sig = (j: { questions: Array<{ q: string; options: string[] }> }) => j.questions.map((q) => `${q.q}§${q.options.join('§')}`).join('|')
    expect(sig(j1)).not.toBe(sig(j2))
  })
  test('POST with the seed grades the permuted KC exactly', async () => {
    const g = await (await quizGET(getReq(`http://localhost/api/soc/academy/quiz?kind=lesson&id=${LESSON}`))).json()
    // displayed-space correct picks for this served attempt
    const answers = attemptQuestionOrder(entry.questions.length, g.seed).map((qi) => {
      const q = entry.questions[qi]
      return attemptOptionOrder(q.options.length, g.seed, qi).indexOf(q.answer)
    })
    const r = await quizPOST(postReq('http://localhost/api/soc/academy/quiz', { kind: 'lesson', id: LESSON, answers, seed: g.seed }))
    const j = await r.json()
    expect(j.ok).toBe(true)
    expect(j.score).toBe(j.total)
    expect(j.passed).toBe(true)
  })
})
