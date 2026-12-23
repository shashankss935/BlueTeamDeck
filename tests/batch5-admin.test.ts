// ============================================================
// BATCH 5 (v219) — Administration expansion tests.
//
// B5.1  GET /api/soc/admin/users — local default (no token
//       configured): 200, users listed, activeSessions counted,
//       passwordHash NEVER on the wire.
// B5.2  SOC_ADMIN_TOKEN configured: GET 403s without the header,
//       200s with the correct x-soc-admin-token, 403 on a wrong
//       token.
// B5.3  POST revoke-sessions (userId) — deletes every active
//       session row; the learner's quiz score SURVIVES (revoke
//       scope is sessions ONLY — the honest UI copy's source).
// B5.4  POST contract edges: unknown action 400, missing ids 400,
//       sessionId scope revokes exactly one (other sessions live).
// B5.5  /api/soc/intel/keys GET carries adminTokenRequired in
//       both configured states.
// B5.6  Source pins on admin-view.tsx: the NEXT_PUBLIC admin-token
//       pattern is GONE; the roles API finally has a UI consumer;
//       revocation copy states the sessions-only scope.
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

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`
const TOKEN = 'batch5-admin-token-1234'

async function registerLearner(username: string, password: string): Promise<{ actor: Actor; userId: string; cookie: string }> {
  const r = await registerUser(username, password, null)
  if ('error' in r) throw new Error(r.error)
  const token = await mintSession(r.user.id)
  return { actor: { id: r.user.id, username: r.user.username }, userId: r.user.id, cookie: token }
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
  const savedToken = process.env.SOC_ADMIN_TOKEN

  beforeAll(async () => {
    delete process.env.SOC_ADMIN_TOKEN
    alice = await registerLearner(`adm5_alice_${run}`, 'password-12345')
    bob = await registerLearner(`adm5_bob_${run}`, 'password-67890')
  })

  afterAll(async () => {
    if (savedToken === undefined) delete process.env.SOC_ADMIN_TOKEN
    else process.env.SOC_ADMIN_TOKEN = savedToken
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

  test('B5.1 local default lists users, counts sessions, never ships passwordHash', async () => {
    const res = await usersGET(new Request('http://localhost/api/soc/admin/users') as never)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { adminTokenRequired?: boolean; users?: Array<Record<string, unknown>> }
    expect(j.adminTokenRequired).toBe(false)
    const names = (j.users ?? []).map((u) => u.username)
    expect(names).toContain(`adm5_alice_${run}`)
    expect(names).toContain(`adm5_bob_${run}`)
    const me = (j.users ?? []).find((u) => u.id === alice.userId)
    expect(me?.activeSessions).toBe(1)
    const raw = JSON.stringify(j)
    expect(raw).not.toContain('passwordHash')
    expect(raw).not.toContain('scrypt$')
  })

  test('B5.2 configured token: 403 without header, 200 with it, 403 wrong token', async () => {
    process.env.SOC_ADMIN_TOKEN = TOKEN
    try {
      const denied = await usersGET(new Request('http://localhost/api/soc/admin/users') as never)
      expect(denied.status).toBe(403)
      const ok = await usersGET(new Request('http://localhost/api/soc/admin/users', {
        headers: { 'x-soc-admin-token': TOKEN },
      }) as never)
      expect(ok.status).toBe(200)
      const okBody = (await ok.json()) as { adminTokenRequired?: boolean }
      expect(okBody.adminTokenRequired).toBe(true)
      const wrong = await usersGET(new Request('http://localhost/api/soc/admin/users', {
        headers: { 'x-soc-admin-token': `${TOKEN}x` },
      }) as never)
      expect(wrong.status).toBe(403)
    } finally {
      delete process.env.SOC_ADMIN_TOKEN
    }
  })

  test('B5.3 revoke-sessions kills sessions, never progress rows', async () => {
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
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'revoke-sessions', userId: alice.userId }),
    }) as never)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok?: boolean; revoked?: number; scope?: string }
    expect(j.ok).toBe(true)
    expect(j.revoked).toBeGreaterThanOrEqual(1)
    expect(j.scope).toBe('user')

    // the revoked session row is gone
    const deadSession = await db.authSession.findUnique({ where: { id: alice.cookie } })
    expect(deadSession).toBeNull()

    // the progress row SURVIVED the revocation
    const after = await quizScoreFor(alice.actor, kcKey)
    expect(after).toBe(qd.total)
  })

  test('B5.4 contract edges: unknown action 400, missing ids 400, sessionId scope revokes exactly one', async () => {
    const bad = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'make-admin' }),
    }) as never)
    expect(bad.status).toBe(400)

    const noIds = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'revoke-sessions' }),
    }) as never)
    expect(noIds.status).toBe(400)

    // mint a second session for bob, then revoke exactly one by id
    const second = await mintSession(bob.userId)
    const one = await usersPOST(new Request('http://localhost/api/soc/admin/users', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'revoke-sessions', sessionId: second }),
    }) as never)
    expect(one.status).toBe(200)
    const j = (await one.json()) as { revoked?: number; scope?: string }
    expect(j.revoked).toBe(1)
    expect(j.scope).toBe('session')
    // bob's original session survives a sessionId-scoped revoke
    const still = await db.authSession.findUnique({ where: { id: bob.cookie } })
    expect(still).not.toBeNull()
    const gone = await db.authSession.findUnique({ where: { id: second } })
    expect(gone).toBeNull()
  })

  test('B5.5 intel keys GET reports adminTokenRequired in both states', async () => {
    const off = (await (await keysGET()).json()) as { adminTokenRequired?: boolean }
    expect(off.adminTokenRequired).toBe(false)
    process.env.SOC_ADMIN_TOKEN = TOKEN
    try {
      const on = (await (await keysGET()).json()) as { adminTokenRequired?: boolean }
      expect(on.adminTokenRequired).toBe(true)
    } finally {
      delete process.env.SOC_ADMIN_TOKEN
    }
  })

  test('B5.6 admin-view source pins: no NEXT_PUBLIC token, roles consumer present, honest revoke copy', () => {
    const src = readFileSync('src/components/soc/admin-view.tsx', 'utf8')
    expect(src).not.toContain('NEXT_PUBLIC_SOC_ADMIN_TOKEN')
    // the CODE must not read any public env var (comments explaining the
    // ban are fine — the bundle pattern is what matters)
    expect(src).not.toContain('process.env.NEXT_PUBLIC')
    expect(src).toContain('/api/soc/roles')
    expect(src).toContain('/api/soc/admin/users')
    expect(src).toContain('revoke-sessions')
    // the honest scope statement (sessions die, progress rows stay)
    expect(src).toContain('never touches progress rows')
    // the presented-token pattern replaces the bundled pattern
    expect(src).toContain('type="password"')
    expect(src).toContain('x-soc-admin-token')
  })
})
