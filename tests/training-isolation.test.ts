// ============================================================
// tests/training-isolation.test.ts — AUDIT 2026-12-31 (MUST 8)
// The Training Lab is per-account:
//   • user A's active scenario is invisible to user B (and vice versa)
//   • profile / history / readiness only aggregate the caller's attempts;
//     legacy rows with NULL userId never leak into any account
//   • signed-out access to the training POST is refused
// ============================================================
import { afterAll, describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { GET, POST } from '@/app/api/soc/training/route'
import { TEST_COOKIE, ADMIN_COOKIE, fixtureUserId } from './authed'

const BASE = 'http://localhost:3000/api/soc/training'
const createdAttemptIds: string[] = []
afterAll(async () => {
  for (const id of createdAttemptIds) await db.trainingAttempt.deleteMany({ where: { id } }).catch(() => {})
})

function get(view: string, cookie: string | null): NextRequest {
  const headers: Record<string, string> = {}
  if (cookie) headers.cookie = cookie
  return new NextRequest(`${BASE}?view=${view}`, { headers }) as NextRequest
}
function post(body: unknown, cookie: string | null): NextRequest {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (cookie) headers.cookie = cookie
  return new NextRequest(BASE, { method: 'POST', headers, body: JSON.stringify(body) }) as NextRequest
}

describe('AUDIT 2026-12-31 MUST 8 — Training Lab per-account isolation', () => {
  test("user B never sees or touches user A's active scenario", async () => {
    // A starts a scenario
    const startA = await POST(post({ type: 'start', selection: { level: 'L1', mode: 'guided', difficulty: 'standard', length: 'quick', categories: [], skills: [] } }, TEST_COOKIE))
    expect(startA.status).toBe(200)
    const startJ = (await startA.json()) as { ok?: boolean; instance?: { id?: string } }
    expect(startJ.ok).toBe(true)
    expect(startJ.instance?.id).toBeTruthy()

    // B has NO active scenario — A's run is invisible
    const stateB = await GET(get('state', ADMIN_COOKIE))
    expect(stateB.status).toBe(200)
    const stateBJ = (await stateB.json()) as { active?: unknown }
    expect(stateBJ.active).toBeNull()

    // A still has it
    const stateA = await GET(get('state', TEST_COOKIE))
    const stateAJ = (await stateA.json()) as { active?: { id?: string } | null }
    expect(stateAJ.active?.id).toBe(startJ.instance?.id)

    // B cannot abandon or hint A's run (B has none of their own)
    const abandonB = await POST(post({ type: 'abandon' }, ADMIN_COOKIE))
    const abandonBJ = (await abandonB.json()) as { ok?: boolean; message?: string }
    expect(abandonBJ.ok).toBe(false)
    expect(abandonBJ.message).toContain('No active scenario')

    // A abandons their own — ok
    const abandonA = await POST(post({ type: 'abandon' }, TEST_COOKIE))
    expect(((await abandonA.json()) as { ok?: boolean }).ok).toBe(true)
  })

  test('history/profile are per-account; NULL-userId legacy rows leak to no one', async () => {
    const learner = fixtureUserId('learner')
    const mine = `iso-mine-${randomUUID()}`
    const legacy = `iso-legacy-${randomUUID()}`
    createdAttemptIds.push(mine, legacy)
    const base = {
      scenarioKey: 'c2-beacon', level: 'L1', mode: 'guided', difficulty: 'standard', length: 'quick',
      categories: '[]', skills: '[]', score: 80, maxScore: 100, skillScores: '{}', decisions: '[]',
      hintsUsed: 0, durationSec: 60,
    }
    await db.trainingAttempt.create({ data: { id: mine, userId: learner, ...base } })
    await db.trainingAttempt.create({ data: { id: legacy, userId: null, ...base } })

    // learner sees ONLY their own row (the legacy NULL row is not theirs)
    const histL = await GET(get('history', TEST_COOKIE))
    const histLJ = (await histL.json()) as { history?: Array<{ id: string }> }
    expect(histLJ.history?.some((h) => h.id === mine)).toBe(true)
    expect(histLJ.history?.some((h) => h.id === legacy)).toBe(false)

    // admin sees neither
    const histA = await GET(get('history', ADMIN_COOKIE))
    const histAJ = (await histA.json()) as { history?: Array<{ id: string }> }
    expect(histAJ.history?.some((h) => h.id === mine || h.id === legacy)).toBe(false)

    // readiness aggregates only the caller's attempts
    const profL = await GET(get('profile', TEST_COOKIE))
    const profLJ = (await profL.json()) as { attempts?: number }
    expect(typeof profLJ.attempts).toBe('number')
    const profA = await GET(get('profile', ADMIN_COOKIE))
    const profAJ = (await profA.json()) as { attempts?: number }
    expect(profAJ.attempts).toBe(0) // admin never ran a scenario
  })

  test('signed-out training POST is refused (401)', async () => {
    const res = await POST(post({ type: 'start', selection: { level: 'L1', mode: 'guided', difficulty: 'standard', length: 'quick', categories: [], skills: [] } }, null))
    expect(res.status).toBe(401)
  })
})
