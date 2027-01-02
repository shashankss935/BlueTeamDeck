// ============================================================
// v213 (MULTIUSER) — per-user academy isolation suite.
//
// The PRODUCT_MODE=MULTIUSER contract:
//   1. accounts: register → httpOnly session cookie → me/logout;
//      validation + wrong-password behavior (constant-work login)
//   2. ACADEMY data isolation — the core of the spec:
//        quiz scores, lesson completion, XP and exam scores bank to
//        the signed-in learner's userId namespace; a second learner
//        never sees them (route-level, cookie-jar driven), and the
//        shared singleton rows are not written
//   3. exam attempts are ownership-checked (one user cannot touch
//      another's draft or history)
//   4. certificates are per-user with a public credential id
//
// Runs on the sqlite mirror (DATABASE_URL unset — the db.ts fallback
// copies the bundled seed to the temp dir), same as every suite.
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { GET as authGET, POST as authPOST } from '../src/app/api/soc/auth/route'
import { POST as quizPOST } from '../src/app/api/soc/academy/quiz/route'
import { POST as examPOST } from '../src/app/api/soc/academy/exam/route'
import { lessonQuiz, KC_XP_PER_CORRECT } from '../src/lib/soc/academy-quiz-bank'
import { lessonKcKey } from '../src/lib/soc/academy-quiz-types'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { db } from '../src/lib/db'
import {
  academySliceOf, recordQuizFor, quizScoreFor, completeLessonFor,
  createExamAttempt, saveExamDraft, finishExamAttempt, examAttemptsFor,
  issueCertificateFor, certificatesFor,
} from '../src/lib/soc/academy-user'
import { validateCredentials, hashPassword, verifyPassword, registerUser, SESSION_COOKIE } from '../src/lib/soc/auth'
import { verifyCertificate } from '../src/lib/soc/academy-verify'
import { TEST_COOKIE } from './authed'

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
const u1name = `kim_${run}`
const u2name = `sam_${run}`

type CookieUser = { id: string; username: string; displayName: string | null; cookie: string }

async function registerViaRoute(username: string, password: string, displayName?: string): Promise<{ res: Response; user: CookieUser | null }> {
  const res = await authPOST(new Request('http://localhost/api/soc/auth', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    body: JSON.stringify({ action: 'register', username, password, ...(displayName ? { displayName } : {}) }),
  }) as never)
  const d = (await res.json()) as { ok?: boolean; user?: { id: string; username: string; displayName: string | null } | null }
  const token = res.headers.getSetCookie?.().find((c: string) => c.startsWith(SESSION_COOKIE))?.split(';')[0]?.split('=')[1]
    ?? res.headers.get('set-cookie')?.split(';')[0]?.split('=')[1]
  return { res, user: d.user && token ? { ...d.user, cookie: token } : null }
}

async function loginViaRoute(username: string, password: string): Promise<{ res: Response; cookie: string | null }> {
  const res = await authPOST(new Request('http://localhost/api/soc/auth', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    body: JSON.stringify({ action: 'login', username, password }),
  }) as never)
  const token = res.headers.getSetCookie?.().find((c: string) => c.startsWith(SESSION_COOKIE))?.split(';')[0]?.split('=')[1]
    ?? res.headers.get('set-cookie')?.split(';')[0]?.split('=')[1]
  return { res, cookie: token ?? null }
}

const withCookie = (u: CookieUser, url: string, method = 'GET', body?: unknown) => new Request(url, {
  method,
  headers: { 'content-type': 'application/json', cookie: `${SESSION_COOKIE}=${u.cookie}` },
  ...(body != null ? { body: JSON.stringify(body) } : {}),
}) as never

// a lesson with a real KC bank for the quiz-route drive
const track = ACADEMY_TRACKS[0]!
const lesson = track.lessons.find((l) => lessonQuiz(l.id))!
const kc = lessonQuiz(lesson.id)!
const kcKey = lessonKcKey(lesson.id)
const KC_KEY_PREFIX = `user:`

let u1: CookieUser
let u2: CookieUser

beforeAll(async () => {
  // fresh workspace state — the store singleton + this lesson's GLOBAL rows
  const g = globalThis as { __socStore?: unknown }
  g.__socStore = undefined
  await db.lessonProgress.deleteMany({ where: { id: lesson.id } }).catch(() => {})
  await db.lessonProgress.deleteMany({ where: { id: `${kcKey}:quiz` } }).catch(() => {})
})

afterAll(async () => {
  // leave no per-user rows behind (the temp-dir seed copy is disposable,
  // but the suite cleans up by contract anyway)
  const ids = [u1?.id, u2?.id].filter(Boolean) as string[]
  for (const id of ids) {
    const prefix = `${KC_KEY_PREFIX}${id}`
    await db.lessonProgress.deleteMany({ where: { id: { startsWith: prefix } } }).catch(() => {})
    await db.achievement.deleteMany({ where: { id: { startsWith: prefix } } }).catch(() => {})
    await db.analystProfile.deleteMany({ where: { id: `user:${id}` } }).catch(() => {})
    await db.examAttempt.deleteMany({ where: { userId: id } }).catch(() => {})
    await db.certificate.deleteMany({ where: { userId: id } }).catch(() => {})
    await db.authSession.deleteMany({ where: { userId: id } }).catch(() => {})
    await db.user.deleteMany({ where: { id } }).catch(() => {})
  }
  // restore the global lesson rows for other suites
  await db.lessonProgress.deleteMany({ where: { id: lesson.id } }).catch(() => {})
  await db.lessonProgress.deleteMany({ where: { id: `${kcKey}:quiz` } }).catch(() => {})
})

// ---------------- 1. credential hygiene (unit level, no route hits) ----------------
describe('v213: account credentials', () => {
  test('username + password validation rules', () => {
    expect('error' in validateCredentials('ab', 'longenough1')).toBe(true)
    expect('error' in validateCredentials('has space!', 'longenough1')).toBe(true)
    expect('error' in validateCredentials('valid_user-1', 'short')).toBe(true)
    expect('error' in validateCredentials('valid_user-1', 'longenough1')).toBe(false)
  })
  test('scrypt hash round-trips and format is salted + versioned', () => {
    const h1 = hashPassword('Sup3rSecret!')
    const h2 = hashPassword('Sup3rSecret!')
    expect(h1).not.toBe(h2) // unique salt per hash
    expect(verifyPassword('Sup3rSecret!', h1)).toBe(true)
    expect(verifyPassword('wrong', h1)).toBe(false)
    expect(verifyPassword('Sup3rSecret!', 'garbage')).toBe(false)
  })
})

// ---------------- 2. register / login / me / logout (route level) ----------------
describe('v213: account routes', () => {
  test('register mints an httpOnly session cookie and GET me resolves the actor', async () => {
    const { res, user } = await registerViaRoute(u1name, 'analyst-pass-1', 'Kim Analyst')
    expect(res.status).toBe(201)
    expect(user).not.toBeNull()
    expect(user!.username).toBe(u1name)
    expect(user!.cookie.length).toBeGreaterThanOrEqual(64)
    u1 = user!
    const me = (await (await authGET(withCookie(u1, 'http://localhost/api/soc/auth'))).json()) as { user: { id: string } | null }
    expect(me.user?.id).toBe(u1.id)
    // anonymous GET → null (the shared singleton experience)
    const anon = (await (await authGET(new Request('http://localhost/api/soc/auth') as never)).json()) as { user: unknown }
    expect(anon.user).toBeNull()
  })

  test('second learner registers independently', async () => {
    const { res, user } = await registerViaRoute(u2name, 'analyst-pass-2')
    expect(res.status).toBe(201)
    u2 = user!
    expect(u2.id).not.toBe(u1.id)
  })

  test('duplicate username rejected with 409', async () => {
    // same username, different case — registration lowercases, so this collides
    const { res } = await registerViaRoute(u1name.toUpperCase(), 'another-pass-9')
    expect(res.status).toBe(409)
  })

  test('wrong password rejected with 401, right password logs in', async () => {
    const { res: bad } = await loginViaRoute(u1name, 'wrong-password')
    expect(bad.status).toBe(401)
    const { res: good, cookie } = await loginViaRoute(u1name, 'analyst-pass-1')
    expect(good.status).toBe(200)
    expect(cookie).not.toBeNull()
  })

  test('logout destroys the session — the cookie no longer resolves', async () => {
    const res = await authPOST(withCookie(u1, 'http://localhost/api/soc/auth', 'POST', { action: 'logout' }) as never)
    expect(res.status).toBe(200)
    const me = (await (await authGET(withCookie(u1, 'http://localhost/api/soc/auth'))).json()) as { user: unknown }
    expect(me.user).toBeNull()
    // sign back in for the isolation suites below
    const { cookie } = await loginViaRoute(u1name, 'analyst-pass-1')
    expect(cookie).not.toBeNull()
    u1 = { ...u1, cookie: cookie! }
  })
})

// ---------------- 3. THE ISOLATION CORE: academy data ----------------
describe('v213: per-user academy isolation', () => {
  test('a quiz score banks to the signed-in learner only (route-level)', async () => {
    const perfect = kc.questions.map((q) => q.answer)
    const res = await quizPOST(withCookie(u1, 'http://localhost/api/soc/academy/quiz', 'POST', {
      kind: 'lesson', id: lesson.id, answers: perfect,
    }) as never)
    const d = (await res.json()) as { ok: boolean; score: number; total: number; passed: boolean; xpDelta: number }
    expect(d.ok).toBe(true)
    expect(d.score).toBe(d.total)
    expect(d.passed).toBe(true)
    expect(d.xpDelta).toBeGreaterThan(0)

    // u1's namespace has the score…
    const s1 = await quizScoreFor(u1, kcKey)
    expect(s1).toBe(d.total)
    // …u2's does not…
    expect(await quizScoreFor(u2, kcKey)).toBeNull()
    // …and neither does the shared singleton row
    const globalRow = await db.lessonProgress.findUnique({ where: { id: `${kcKey}:quiz` } })
    expect(globalRow?.quizScore ?? 0).toBeLessThan(d.total)
  })

  test('XP is isolated: only the acting learner\'s profile row moves', async () => {
    const s1 = await academySliceOf(u1)
    const s2 = await academySliceOf(u2)
    expect(s1.xp).toBeGreaterThanOrEqual(KC_XP_PER_CORRECT * kc.questions.length)
    expect(s2.xp).toBe(0)
    const rows = await db.analystProfile.findMany({ where: { id: { startsWith: 'user:' } } })
    expect(rows.filter((r) => r.id === `user:${u1.id}`).length).toBe(1)
    expect(rows.filter((r) => r.id === `user:${u2.id}`).length).toBe(0)
  })

  test('lesson completion is earned in the own namespace and invisible to the other learner', async () => {
    const r = await completeLessonFor(u1, lesson.id)
    expect(r.ok).toBe(true)
    const s1 = await academySliceOf(u1)
    const s2 = await academySliceOf(u2)
    expect(s1.lessonsDone).toContain(lesson.id)
    expect(s2.lessonsDone).not.toContain(lesson.id)
    // the scholar achievement unlocked for u1 only
    expect(s1.achievements.some((a) => a.id === 'scholar-1')).toBe(true)
    expect(s2.achievements.some((a) => a.id === 'scholar-1')).toBe(false)
  })

  test('an exam score banks to the signed-in learner only (route-level)', async () => {
    const { GET: examGET } = await import('../src/app/api/soc/academy/exam/route')
    const easy = (await import('../src/lib/soc/academy-exams')).SOC_EXAMS.find((e) => e.id === 'easy')!
    const { buildServedPaper, mcqWire } = await import('../src/lib/soc/pbq/serve')
    const { PBQ_BANKS } = await import('../src/lib/soc/pbq')
    const { attemptOptionOrder } = await import('../src/lib/soc/attempt-order')
    const g = (await (await examGET(withCookie(u1, 'http://localhost/api/soc/academy/exam?id=easy&mode=practice', 'GET') as never)).json()) as { seed: string; attemptId: string | null }
    const served = buildServedPaper(easy.questions, PBQ_BANKS.easy, 'L1', null, g.seed, null, 'practice')
    const wire = mcqWire(easy.questions, served, g.seed)
    const answers = wire.map(({ bankIdx }) => attemptOptionOrder(easy.questions[bankIdx]!.options.length, g.seed, bankIdx).indexOf(easy.questions[bankIdx]!.answer))
    const res = await examPOST(withCookie(u1, 'http://localhost/api/soc/academy/exam', 'POST', {
      id: 'easy', mode: 'practice', seed: g.seed, attemptId: g.attemptId, answers, pbq: {},
    }) as never)
    const d = (await res.json()) as { ok: boolean; score: number; total: number; passed: boolean }
    expect(d.ok).toBe(true)
    expect(d.score).toBe(60)
    const s1 = await academySliceOf(u1)
    const s2 = await academySliceOf(u2)
    expect(s1.quizScores['exam:easy:v2']).toBeGreaterThan(0)
    expect(s2.quizScores['exam:easy:v2']).toBeUndefined()
    if (g.attemptId) await db.examAttempt.delete({ where: { id: g.attemptId } }).catch(() => {})
  })

  test('slice-level recordQuizFor improvement rule: only the delta pays XP', async () => {
    const first = await recordQuizFor(u1, 'rewind:isol-test-m1', 3, 5, 4)
    expect(first.xpDelta).toBe(12)
    const worse = await recordQuizFor(u1, 'rewind:isol-test-m1', 2, 5, 4)
    expect(worse.kind).toBe('info') // best score kept
    expect(worse.xpDelta).toBeUndefined()
    const better = await recordQuizFor(u1, 'rewind:isol-test-m1', 4, 5, 4)
    expect(better.xpDelta).toBe(4) // improvement only
    expect(await quizScoreFor(u2, 'rewind:isol-test-m1')).toBeNull()
  })
})

// ---------------- 4. exam attempts: ownership-checked ----------------
describe('v213: exam attempt ownership', () => {
  test('draft autosave is ownership-checked — another learner cannot touch it', async () => {
    const attemptId = await createExamAttempt(u1, 'easy', 'cert', 'seed-x', ['q1', 'q2'])
    expect(await saveExamDraft(u1, attemptId, [1, 0], [false, true], 42)).toBe(true)
    expect(await saveExamDraft(u2, attemptId, [0, 0], [true, false], 99)).toBe(false) // NOT u2's row
    const rows = await db.examAttempt.findMany({ where: { id: attemptId } })
    expect(rows[0]!.elapsedSec).toBe(42) // u2's write did not land
    expect(JSON.parse(rows[0]!.answers!)).toEqual([1, 0])
  })

  test('finish is ownership-checked; history and grade persist per user', async () => {
    const attemptId = await createExamAttempt(u1, 'easy', 'cert', 'seed-y', ['q1'])
    expect(await finishExamAttempt(u2, attemptId, {
      score: 100, total: 110, pbqScore: 4, pbqTotal: 4, passed: true,
      scaledScore: 900, sections: {}, topicBreakdown: {}, durationSec: 100,
    })).toBe(false)
    expect(await finishExamAttempt(u1, attemptId, {
      score: 80, total: 110, pbqScore: 3, pbqTotal: 4, passed: true,
      scaledScore: 812, sections: { pbq: { got: 3, total: 4 } }, topicBreakdown: {}, durationSec: 3600,
    })).toBe(true)
    const mine = await examAttemptsFor(u1, 'easy')
    expect(mine.length).toBe(2)
    expect(mine[0]!.status).toBe('submitted')
    expect(mine[0]!.scaledScore).toBe(812)
    expect((await examAttemptsFor(u2, 'easy')).length).toBe(0)
  })
})

// ---------------- 5. certificates ----------------
describe('v213: certificates are per-user with a public credential id', () => {
  test('issue → per-user visibility + public verification view', async () => {
    const issued = await issueCertificateFor(u1, 'easy', 'SOC Foundations Certificate', 'SOC-101', 80, 812, 'att-1')
    expect(issued.id).toMatch(/^CRED-[0-9A-F]{10}$/)
    expect((await certificatesFor(u1)).length).toBe(1)
    expect((await certificatesFor(u2)).length).toBe(0)
    const view = await verifyCertificate(issued.id)
    expect(view?.holder).toBe('Kim Analyst')
    expect(view?.name).toBe('SOC Foundations Certificate')
    expect(view?.examMeta?.tier).toBe('L1')
    // re-issue on a pass refreshes the score, keeps the credential + date
    const again = await issueCertificateFor(u1, 'easy', 'SOC Foundations Certificate', 'SOC-101', 90, 830)
    expect(again.id).toBe(issued.id)
    expect(again.isNew).toBe(false)
    expect((await certificatesFor(u1)).length).toBe(1)
  })

  test('unknown credential id verifies to null (honest verification page input)', async () => {
    expect(await verifyCertificate('CRED-0000000000')).toBeNull()
  })
})

// ---------------- 6. registerUser unit-level safety ----------------
describe('v213: registerUser guards', () => {
  test('rejects invalid input before any row is written', async () => {
    const bad = await registerUser('x', 'short', null)
    expect('error' in bad).toBe(true)
  })
})
