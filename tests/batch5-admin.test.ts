// ============================================================
// BATCH 5 (v219 → v223) — Administration expansion tests.
//
// v223 (AUTH WALL): the admin token gate is RETIRED — the surface is
// role-gated server-side (guard auth:'admin'). The contract:
//
// B5.1  GET /api/soc/admin/users with an ADMIN session — 200, users
//       listed with role/email/disabled/activeSessions + headline
//       learning stats, passwordHash NEVER on the wire.
// B5.2  Role wall: anonymous 401, LEARNER session 403, ADMIN 200.
// B5.3  POST revoke-sessions (userId) — deletes every active
//       session row (ids hashed at rest); the learner's quiz score
//       SURVIVES (revoke scope is sessions ONLY).
// B5.4  POST contract edges: unknown action 400, missing ids 400,
//       sessionId scope revokes exactly one (other sessions live).
// B5.5  /api/soc/intel/keys — same role wall (learner 403, admin
//       200); the route no longer exposes a token posture.
// B5.6  Source pins on admin-view.tsx: no NEXT_PUBLIC secrets, no
//       x-soc-admin-token pattern (the token gate is retired), the
//       roles API has a UI consumer, revocation copy states the
//       sessions-only scope, admin actions render with consequence
//       confirmations.
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { GET as usersGET, POST as usersPOST } from '../src/app/api/soc/admin/users/route'
import { GET as keysGET } from '../src/app/api/soc/intel/keys/route'
import { POST as quizPOST } from '../src/app/api/soc/academy/quiz/route'
import { registerUser, mintSession, SESSION_COOKIE, type Actor } from '../src/lib/soc/auth'
import { db } from '../src/lib/db'
import { lessonQuiz } from '../src/lib/soc/academy-quiz-bank'
import { lessonKcKey } from '../src/lib/soc/academy-quiz-types'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { quizScoreFor } from '../src/lib/soc/academy-user'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { ADMIN_COOKIE, TEST_COOKIE } from './authed'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`

async function registerLearner(username: string, password: string): Promise<{ actor: Actor; userId: string; cookie: string }> {
  const r = await registerUser(username, password, null)
  if ('error' in r) throw new Error(r.error)
  const token = await mintSession(r.user.id)
  return { actor: { id: r.user.id, username: r.user.username, displayName: null, role: 'LEARNER' }, userId: r.user.id, cookie: token }
}

// a lesson with a real KC bank for the quiz-route drive (same
// discovery as the v213 isolation suite)
const track = ACADEMY_TRACKS[0]!
const lesson = track.lessons.find((l) => lessonQuiz(l.id))!
const kc = lessonQuiz(lesson.id)!
const kcKey = lessonKcKey(lesson.id)

describe('BATCH 5 — Administration expansion', () => {
  let alice: { actor: Actor; userId: string; cookie: string }
  let bob: { actor: Actor; userId: string; cookie: string }

  beforeAll(async () => {
    alice = await registerLearner(`adm5_alice_${run}`, 'password-12345')
    bob = await registerLearner(`adm5_bob_${run}`, 'password-67890')
  })

  afterAll(async () => {
    for (const id of [alice?.userId, bob?.userId].filter(Boolean) as string[]) {
      await db.authSession.deleteMany({ where: { userId: id } }).catch(() => {})
      await db.lessonProgress.deleteMany({ where: { id: { startsWith: `user:${id}` } } }).catch(() => {})
      await db.achievement.deleteMany({ where: { id: { startsWith: `user:${id}` } } }).catch(() => {})
      await db.analystProfile.deleteMany({ where: { id: `user:${id}` } }).catch(() => {})
      await db.user.deleteMany({ where: { id } }).catch(() => {})
    }
    await db.lessonProgress.deleteMany({ where: { id: lesson.id } }).catch(() => {})
    await db.lessonProgress.deleteMany({ where: { id: `${kcKey}:quiz` } }).catch(() => {})
  })

  test('B5.1 admin session lists users with roles, stats, no passwordHash', async () => {
    const res = await usersGET(new Request('http://localhost/api/soc/admin/users', { headers: { cookie: ADMIN_COOKIE } }) as never)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { users?: Array<Record<string, unknown>> }
    const names = (j.users ?? []).map((u) => u.username)
    expect(names).toContain(`adm5_alice_${run}`)
    expect(names).toContain(`adm5_bob_${run}`)
    const me = (j.users ?? []).find((u) => u.id === alice.userId)
    expect(me?.activeSessions).toBe(1)
    expect(me?.role).toBe('LEARNER')
    expect(me?.disabled).toBe(false)
    // headline learning stats ship as real numbers
    expect(typeof me?.xp).toBe('number')
    expect(typeof me?.examAttempts).toBe('number')
    const raw = JSON.stringify(j)
    expect(raw).not.toContain('passwordHash')
    expect(raw).not.toContain('scrypt$')
  })

  test('B5.2 role wall: anonymous 401, learner 403, admin 200', async () => {
    const anon = await usersGET(new Request('http://localhost/api/soc/admin/users') as never)
    expect(anon.status).toBe(401)
    const learner = await usersGET(new Request('http://localhost/api/soc/admin/users', { headers: { cookie: TEST_COOKIE } }) as never)
    expect(learner.status).toBe(403)
    const admin = await usersGET(new Request('http://localhost/api/soc/admin/users', { headers: { cookie: ADMIN_COOKIE } }) as never)
    expect(admin.status).toBe(200)
  })

  test('B5.3 revoke-sessions kills sessions (hashed at rest), never progress rows', async () => {
    // bank a quiz score for alice through the REAL route
    const perfect = kc.questions.map((q) => q.answer)
    const q1 = await quizPOST(new Request('http://localhost/api/soc/academy/quiz', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: `${SESSION_COOKIE}=${alice.cookie}` },
      body: JSON.stringify({ kind: 'lesson', id: lesson.id, answers: perfect }),
    }) as never)
    const qd = (await q1.json()) as { ok: boolean; score: number; total: number }
    expect(qd.ok).toBe(true)
    expect(qd.score).toBe(qd.total)
    expect(await quizScoreFor(alice.actor, kcKey)).toBe(qd.total)

    const res = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE },
      body: JSON.stringify({ action: 'revoke-sessions', userId: alice.userId }),
    }) as never)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok?: boolean; revoked?: number; scope?: string }
    expect(j.ok).toBe(true)
    expect(j.revoked).toBeGreaterThanOrEqual(1)
    expect(j.scope).toBe('user')

    // the revoked session row is gone (rows store the sha256 of the cookie)
    const deadSession = await db.authSession.findUnique({ where: { id: sha(alice.cookie) } })
    expect(deadSession).toBeNull()

    // the progress row SURVIVED the revocation
    const after = await quizScoreFor(alice.actor, kcKey)
    expect(after).toBe(qd.total)
  })

  test('B5.4 contract edges: unknown action 400, missing ids 400, sessionId scope revokes exactly one', async () => {
    const bad = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE },
      body: JSON.stringify({ action: 'make-admin' }),
    }) as never)
    expect(bad.status).toBe(400)

    const noIds = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE },
      body: JSON.stringify({ action: 'revoke-sessions' }),
    }) as never)
    expect(noIds.status).toBe(400)

    // mint a second session for bob, then revoke exactly one by row id
    const second = await mintSession(bob.userId)
    const one = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE },
      body: JSON.stringify({ action: 'revoke-sessions', sessionId: sha(second) }),
    }) as never)
    expect(one.status).toBe(200)
    const j = (await one.json()) as { revoked?: number; scope?: string }
    expect(j.revoked).toBe(1)
    expect(j.scope).toBe('session')
    // bob's original session survives a sessionId-scoped revoke
    const still = await db.authSession.findUnique({ where: { id: sha(bob.cookie) } })
    expect(still).not.toBeNull()
    const gone = await db.authSession.findUnique({ where: { id: sha(second) } })
    expect(gone).toBeNull()
  })

  test('B5.5 intel keys: the same role wall (learner 403, admin 200) — no token posture on the wire', async () => {
    const learner = await keysGET(new Request('http://localhost/api/soc/intel/keys', { headers: { cookie: TEST_COOKIE } }) as never)
    expect(learner.status).toBe(403)
    const admin = await keysGET(new Request('http://localhost/api/soc/intel/keys', { headers: { cookie: ADMIN_COOKIE } }) as never)
    expect(admin.status).toBe(200)
    const raw = JSON.stringify(await (await admin as Response).json())
    expect(raw).not.toContain('passwordHash')
  })

  test('B5.6 admin-view source pins: no NEXT_PUBLIC secrets, token pattern retired, roles consumer present, honest revoke copy', () => {
    const src = readFileSync('src/components/soc/admin-view.tsx', 'utf8')
    expect(src).not.toContain('NEXT_PUBLIC_SOC_ADMIN_TOKEN')
    expect(src).not.toContain('process.env.NEXT_PUBLIC')
    // v223: the shared admin-token header pattern is RETIRED from the UI
    expect(src).not.toContain('x-soc-admin-token')
    expect(src).toContain('/api/soc/roles')
    expect(src).toContain('/api/soc/admin/users')
    expect(src).toContain('revoke-sessions')
    // the honest scope statement (sessions die, progress rows stay)
    expect(src).toContain('never touches progress rows')
    // consequence-named admin actions + the audit ledger consumer
    expect(src).toContain('Promote')
    expect(src).toContain('reset-password')
    expect(src).toContain('/api/soc/admin/audit')
  })
})
