// ============================================================
// Antigravity 1 — Backend MUST leftovers regression suite
// Covers:
//   1. Interview room DELETE owner-check (401/400/404/403/200)
//   2. Training per-user isolation (in-memory Map + TrainingAttempt.userId)
//   3. AI budget (AiUsageDay, role-tiered caps, admin exempt/cap, fail-closed)
//   4. Additive migrations 8 & 9 compatibility with db-ensure
// ============================================================
import { describe, expect, test, beforeEach, afterEach } from 'bun:test'
import { NextRequest } from 'next/server'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { db } from '../src/lib/db'
import { resetThrottlesForTests } from '../src/lib/soc/shared/rate-limit'
import { POST as ROOM_POST, DELETE as ROOM_DELETE } from '../src/app/api/soc/interview/room/route'
import { GET as TRAINING_GET, POST as TRAINING_POST } from '../src/app/api/soc/training/route'
import { POST as REASON_POST } from '../src/app/api/soc/reason/route'
import { POST as VISION_POST } from '../src/app/api/soc/vision/route'
import {
  startScenario, getScenarioState, decide, requestHint, completeScenario, abandonScenario,
  history, skillProfile, readiness,
} from '../src/lib/soc/training/engine'
import {
  checkAndConsumeAiBudget, getAiUsageForUser, resolveDailyCap, utcDayKey,
} from '../src/lib/soc/ai-budget'
import { isAdditiveStatement, splitStatements } from '../src/lib/db-ensure'
import { TEST_COOKIE, ADMIN_COOKIE, fixtureUserId } from './authed'

const ROOM_URL = 'http://localhost:3000/api/soc/interview/room'
const TRAIN_URL = 'http://localhost:3000/api/soc/training'

function roomReq(method: 'POST' | 'DELETE', path: string, cookie?: string, body?: unknown): NextRequest {
  const headers: Record<string, string> = {}
  if (cookie) headers.cookie = cookie
  if (body !== undefined) headers['content-type'] = 'application/json'
  return new NextRequest(ROOM_URL + path, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
}

function trainReq(method: 'GET' | 'POST', path: string, cookie: string, body?: unknown): NextRequest {
  const headers: Record<string, string> = { cookie }
  if (body !== undefined) headers['content-type'] = 'application/json'
  return new NextRequest(TRAIN_URL + path, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
}

beforeEach(() => {
  resetThrottlesForTests()
})

describe('1. interview room DELETE owner-check', () => {
  test('anonymous DELETE returns 401; missing session id returns 400; unknown returns 404', async () => {
    const anon = await ROOM_DELETE(roomReq('DELETE', '?session=VR-NOPE'))
    expect(anon.status).toBe(401)

    const missing = await ROOM_DELETE(roomReq('DELETE', '', TEST_COOKIE))
    expect(missing.status).toBe(400)

    const gone = await ROOM_DELETE(roomReq('DELETE', '?session=VR-DOESNOTEXIST', TEST_COOKIE))
    expect(gone.status).toBe(404)
  })

  test('other learner gets 403 and cannot delete owner session; owner can delete; admin can delete', async () => {
    // Admin starts a session
    const s1 = await ROOM_POST(roomReq('POST', '', ADMIN_COOKIE, { type: 'start', level: 'L1', length: 'short' }))
    expect(s1.status).toBe(200)
    const j1 = (await s1.json()) as { ok: boolean; session: { id: string } }
    expect(j1.ok).toBe(true)
    const adminSessionId = j1.session.id

    // Learner tries to delete admin's session -> 403, session preserved
    const denied = await ROOM_DELETE(roomReq('DELETE', `?session=${adminSessionId}`, TEST_COOKIE))
    expect(denied.status).toBe(403)

    // Owner (admin) deletes own session -> 200, second delete -> 404
    const okOwner = await ROOM_DELETE(roomReq('DELETE', `?session=${adminSessionId}`, ADMIN_COOKIE))
    expect(okOwner.status).toBe(200)
    const afterDelete = await ROOM_DELETE(roomReq('DELETE', `?session=${adminSessionId}`, ADMIN_COOKIE))
    expect(afterDelete.status).toBe(404)

    // Learner starts a session; Admin can delete it (moderation/cleanup) -> 200
    const s2 = await ROOM_POST(roomReq('POST', '', TEST_COOKIE, { type: 'start', level: 'L1', length: 'short' }))
    expect(s2.status).toBe(200)
    const j2 = (await s2.json()) as { ok: boolean; session: { id: string } }
    const okAdmin = await ROOM_DELETE(roomReq('DELETE', `?session=${j2.session.id}`, ADMIN_COOKIE))
    expect(okAdmin.status).toBe(200)
  })
})

describe('2. training per-user isolation', () => {
  const userA = 'ag1-train-user-a'
  const userB = 'ag1-train-user-b'
  const createdIds: string[] = []

  afterEach(async () => {
    abandonScenario(userA)
    abandonScenario(userB)
    for (const id of createdIds.splice(0)) {
      await db.trainingAttempt.delete({ where: { id } }).catch(() => {})
    }
    await db.trainingAttempt.deleteMany({ where: { userId: { in: [userA, userB] } } }).catch(() => {})
  })

  test('in-memory training state never leaks between two users', () => {
    const rA = startScenario({ level: 'L1', mode: 'guided', categories: [], difficulty: 'standard', length: 'quick', skills: [], templateKey: 'c2-beacon' }, userA)
    const rB = startScenario({ level: 'L2', mode: 'shift', categories: [], difficulty: 'intermediate', length: 'quick', skills: [], templateKey: 'phishing-attachment' }, userB)

    expect(getScenarioState(userA)?.instance.id).toBe(rA.instance.id)
    expect(getScenarioState(userB)?.instance.id).toBe(rB.instance.id)
    expect(rA.instance.id).not.toBe(rB.instance.id)

    // User A cannot answer or hint user B's decision
    const bDecId = rB.decisions[0]!.id
    expect(decide(bDecId, 'True Positive', userA).ok).toBe(false)
    expect(requestHint(bDecId, userA).ok).toBe(false)

    // Abandoning user A leaves user B's session intact
    expect(abandonScenario(userA).ok).toBe(true)
    expect(getScenarioState(userA)).toBeNull()
    expect(getScenarioState(userB)?.instance.id).toBe(rB.instance.id)
  })

  test('persisted TrainingAttempt rows, history, skillProfile, and readiness are strictly scoped by userId', async () => {
    const rA = startScenario({ level: 'L1', mode: 'guided', categories: [], difficulty: 'standard', length: 'quick', skills: [], templateKey: 'c2-beacon' }, userA)
    const dA = await completeScenario(userA)
    expect(dA.ok).toBe(true)
    createdIds.push(rA.instance.id)

    // Legacy row with userId = '' must never leak into userA or userB views
    const legacyId = 'SCN-ag1-legacy-row'
    await db.trainingAttempt.create({
      data: {
        id: legacyId,
        userId: '',
        scenarioKey: 'c2-beacon',
        level: 'L3',
        mode: 'guided',
        difficulty: 'standard',
        length: 'quick',
        categories: '[]',
        skills: '[]',
        score: 10,
        maxScore: 10,
        skillScores: JSON.stringify({ queries: { got: 10, max: 10 } }),
        decisions: '[]',
      },
    })
    createdIds.push(legacyId)

    const rowA = await db.trainingAttempt.findUnique({ where: { id: rA.instance.id } })
    expect(rowA?.userId).toBe(userA)

    const histA = await history(20, userA)
    const histB = await history(20, userB)
    expect(histA.some((h) => h.id === rA.instance.id)).toBe(true)
    expect(histA.some((h) => h.id === legacyId)).toBe(false)
    expect(histB.length).toBe(0)

    const profA = await skillProfile(userA)
    const profB = await skillProfile(userB)
    expect(profA.attempts).toBe(1)
    expect(profB.attempts).toBe(0)

    const readyB = await readiness(userB)
    expect(readyB[0]?.lines.find((l) => l.label === 'Scenarios completed')?.current).toBe('0')
  })

  test('HTTP /api/soc/training isolates learner vs admin sessions', async () => {
    const startLearner = await TRAINING_POST(trainReq('POST', '', TEST_COOKIE, {
      type: 'start',
      selection: { level: 'L1', mode: 'guided', categories: [], difficulty: 'standard', length: 'quick', skills: [], templateKey: 'c2-beacon' },
    }))
    expect(startLearner.status).toBe(200)
    const learnerInstId = ((await startLearner.json()) as { instance: { id: string } }).instance.id

    // Admin has no active scenario even though learner just started one
    const adminState = await TRAINING_GET(trainReq('GET', '?view=state', ADMIN_COOKIE))
    expect(adminState.status).toBe(200)
    const adminJson = (await adminState.json()) as { active: { id: string } | null }
    expect(adminJson.active).toBeNull()

    // Learner still sees their own active scenario
    const learnerState = await TRAINING_GET(trainReq('GET', '?view=state', TEST_COOKIE))
    const learnerJson = (await learnerState.json()) as { active: { id: string } | null }
    expect(learnerJson.active?.id).toBe(learnerInstId)

    // Cleanup
    await TRAINING_POST(trainReq('POST', '', TEST_COOKIE, { type: 'abandon' }))
  })
})

describe('3. AI budget (AiUsageDay + fail-closed)', () => {
  const prevUserCap = process.env.AI_DAILY_USER_CAP
  const prevGuestCap = process.env.AI_DAILY_GUEST_CAP
  const prevAdminCap = process.env.AI_DAILY_ADMIN_CAP
  const u1 = 'ag1-budget-learner-1'
  const u2 = 'ag1-budget-learner-2'
  const g1 = 'ag1-budget-guest-1'
  const a1 = 'ag1-budget-admin-1'

  beforeEach(async () => {
    process.env.AI_DAILY_USER_CAP = '2'
    process.env.AI_DAILY_GUEST_CAP = '1'
    delete process.env.AI_DAILY_ADMIN_CAP
    await db.aiUsageDay.deleteMany({
      where: { userId: { in: [u1, u2, g1, a1, fixtureUserId('learner')] } },
    }).catch(() => {})
  })

  afterEach(async () => {
    if (prevUserCap === undefined) delete process.env.AI_DAILY_USER_CAP
    else process.env.AI_DAILY_USER_CAP = prevUserCap
    if (prevGuestCap === undefined) delete process.env.AI_DAILY_GUEST_CAP
    else process.env.AI_DAILY_GUEST_CAP = prevGuestCap
    if (prevAdminCap === undefined) delete process.env.AI_DAILY_ADMIN_CAP
    else process.env.AI_DAILY_ADMIN_CAP = prevAdminCap
    await db.aiUsageDay.deleteMany({
      where: { userId: { in: [u1, u2, g1, a1, fixtureUserId('learner')] } },
    }).catch(() => {})
  })

  test('fails closed when actor identity is missing', async () => {
    const res = await checkAndConsumeAiBudget(null)
    expect(res.allowed).toBe(false)
    expect(res.code).toBe('budget-unavailable')

    const empty = await checkAndConsumeAiBudget({ id: '   ' })
    expect(empty.allowed).toBe(false)
    expect(empty.code).toBe('budget-unavailable')
  })

  test('enforces per-user daily cap without affecting other users, and lower guest cap', async () => {
    expect((await checkAndConsumeAiBudget({ id: u1, role: 'LEARNER' })).allowed).toBe(true)
    expect((await checkAndConsumeAiBudget({ id: u1, role: 'LEARNER' })).remaining).toBe(0)
    const blocked = await checkAndConsumeAiBudget({ id: u1, role: 'LEARNER' })
    expect(blocked.allowed).toBe(false)
    expect(blocked.code).toBe('budget-exceeded')
    expect(blocked.used).toBe(2)
    expect(blocked.limit).toBe(2)

    // Distinct user still has full cap
    expect((await checkAndConsumeAiBudget({ id: u2, role: 'LEARNER' })).allowed).toBe(true)

    // Guest hits stricter cap (1)
    expect((await checkAndConsumeAiBudget({ id: g1, role: 'LEARNER', isGuest: true })).allowed).toBe(true)
    expect((await checkAndConsumeAiBudget({ id: g1, role: 'LEARNER', isGuest: true })).code).toBe('budget-exceeded')
  })

  test('admin is exempt by default (still tracked) and bounded when AI_DAILY_ADMIN_CAP is set', async () => {
    expect(resolveDailyCap({ id: a1, role: 'ADMIN' })).toEqual({ limit: null, exempt: true })
    for (let i = 0; i < 4; i++) {
      const d = await checkAndConsumeAiBudget({ id: a1, role: 'ADMIN' })
      expect(d.allowed).toBe(true)
      expect(d.exempt).toBe(true)
    }
    const snap = await getAiUsageForUser(a1, 'ADMIN')
    expect(snap.day).toBe(utcDayKey())
    expect(snap.used).toBe(4)

    process.env.AI_DAILY_ADMIN_CAP = '4'
    expect(resolveDailyCap({ id: a1, role: 'ADMIN' })).toEqual({ limit: 4, exempt: false })
    const capped = await checkAndConsumeAiBudget({ id: a1, role: 'ADMIN' })
    expect(capped.allowed).toBe(false)
    expect(capped.code).toBe('budget-exceeded')
  })

  test('POST /api/soc/reason and /api/soc/vision return 429 when daily budget is exhausted', async () => {
    const lid = fixtureUserId('learner')
    await checkAndConsumeAiBudget({ id: lid, role: 'LEARNER' })
    await checkAndConsumeAiBudget({ id: lid, role: 'LEARNER' })

    const rRes = await REASON_POST(new NextRequest('http://localhost:3000/api/soc/reason', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, 'x-btd-guide-mode': 'guided' },
      body: JSON.stringify({ prompt: 'What is Event ID 4624?', kind: 'guide', mode: 'guided' }),
    }))
    expect(rRes.status).toBe(429)
    expect(((await rRes.json()) as { code?: string }).code).toBe('budget-exceeded')

    const vRes = await VISION_POST(new NextRequest('http://localhost:3000/api/soc/vision', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ imageBase64: 'AAAA', mimeType: 'image/png', question: 'Inspect' }),
    }))
    expect(vRes.status).toBe(429)
    expect(((await vRes.json()) as { code?: string }).code).toBe('budget-exceeded')
  })
})

describe('4. migrations 8 and 9 are purely additive and schema-aligned', () => {
  test('8_training_attempt_userid and 9_ai_usage_day contain only additive statements', () => {
    for (const mig of ['8_training_attempt_userid', '9_ai_usage_day']) {
      const sql = readFileSync(join(process.cwd(), 'prisma', 'migrations', mig, 'migration.sql'), 'utf8')
      const stmts = splitStatements(sql)
      expect(stmts.length).toBeGreaterThanOrEqual(2)
      for (const s of stmts) {
        expect(isAdditiveStatement(s), `${mig}: non-additive statement: ${s}`).toBe(true)
      }
    }
  })

  test('schema.prisma and schema.sqlite.prisma both define TrainingAttempt.userId and AiUsageDay', () => {
    for (const file of ['schema.prisma', 'schema.sqlite.prisma']) {
      const text = readFileSync(join(process.cwd(), 'prisma', file), 'utf8')
      expect(text).toContain('model AiUsageDay')
      expect(text).toContain('@@unique([userId, day])')
      expect(text).toContain('@@index([userId, completedAt])')
    }
  })
})
