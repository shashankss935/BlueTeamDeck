// ============================================================
// tests/ai-budget.test.ts — AUDIT 2026-12-31 (MUST 11)
// The per-account daily AI budget:
//   • exhaustion blocks the provider call (429 ai-budget)
//   • usage increments per user and resets by day
//   • two users have independent budgets
//   • Guide OFF still refuses BEFORE any provider call / budget use
// ============================================================
import { afterAll, describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { aiBudgetTake, dailyAiBudget } from '@/lib/soc/ai-budget'
import { resetThrottlesForTests } from '@/lib/soc/shared/rate-limit'
import { POST as tutorPost } from '@/app/api/soc/tutor/stream/route'
import { TEST_COOKIE, ADMIN_COOKIE, fixtureUserId } from './authed'

const prevBudget = process.env.AI_DAILY_BUDGET
afterAll(() => {
  if (prevBudget === undefined) delete process.env.AI_DAILY_BUDGET
  else process.env.AI_DAILY_BUDGET = prevBudget
})

const createdIds: string[] = []
afterAll(async () => {
  for (const id of createdIds) await db.aiUsageDay.deleteMany({ where: { id } }).catch(() => {})
})

describe('AUDIT 2026-12-31 MUST 11 — per-account daily AI budget', () => {
  test('exhaustion refuses the unit; two users are independent; the counter resets by day', async () => {
    process.env.AI_DAILY_BUDGET = '2'
    expect(dailyAiBudget()).toBe(2)
    const a = `budget-a-${randomUUID()}`
    const b = `budget-b-${randomUUID()}`
    const c = `budget-c-${randomUUID()}`
    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
    createdIds.push(`${a}:${today}`, `${b}:${today}`, `${c}:${today}`, `${c}:${yesterday}`)
    // a pre-existing row for YESTERDAY must not count against today
    await db.aiUsageDay.create({ data: { id: `${c}:${yesterday}`, userId: c, day: yesterday, count: 999 } })

    const a1 = await aiBudgetTake(a); expect(a1.ok).toBe(true); expect(a1.used).toBe(1)
    const a2 = await aiBudgetTake(a); expect(a2.ok).toBe(true); expect(a2.used).toBe(2)
    const a3 = await aiBudgetTake(a); expect(a3.ok).toBe(false); expect(a3.used).toBe(3) // exhausted
    const b1 = await aiBudgetTake(b); expect(b1.ok).toBe(true); expect(b1.used).toBe(1)   // independent
    const c1 = await aiBudgetTake(c); expect(c1.ok).toBe(true); expect(c1.used).toBe(1)   // yesterday ignored
    const row = await db.aiUsageDay.findUnique({ where: { id: `${a}:${today}` } })
    expect(row?.count).toBe(3) // usage recorded per user
  })

  test('the route refuses with 429 ai-budget once the day is spent (no provider call)', async () => {
    resetThrottlesForTests()
    process.env.AI_DAILY_BUDGET = '1'
    const uid = fixtureUserId('learner')
    const today = new Date().toISOString().slice(0, 10)
    createdIds.push(`${uid}:${today}`)
    await db.aiUsageDay.deleteMany({ where: { userId: uid } }).catch(() => {})
    const mk = () => new NextRequest('http://localhost:3000/api/soc/tutor/stream', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, 'x-btd-guide-mode': 'guided' },
      body: JSON.stringify({ question: 'How do I pivot on a suspicious sign-in?', view: 'triage' }),
    }) as NextRequest
    const first = await tutorPost(mk())
    expect(first.status).toBe(200) // budget 1 of 1 consumed; stream opens
    await first.text().catch(() => {})
    const second = await tutorPost(mk())
    expect(second.status).toBe(429)
    const body = (await second.json()) as { ok?: boolean; code?: string; error?: string }
    expect(body.ok).toBe(false)
    expect(body.code).toBe('ai-budget')
    expect(body.error).toContain('Daily AI budget reached')
  })

  test('Guide OFF refuses BEFORE any provider call — no budget is consumed', async () => {
    resetThrottlesForTests()
    process.env.AI_DAILY_BUDGET = '5'
    const uid = fixtureUserId('admin')
    await db.aiUsageDay.deleteMany({ where: { userId: uid } }).catch(() => {})
    const res = await tutorPost(new NextRequest('http://localhost:3000/api/soc/tutor/stream', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ADMIN_COOKIE, 'x-btd-guide-mode': 'off' },
      body: JSON.stringify({ question: 'How do I pivot on a suspicious sign-in?', view: 'triage' }),
    }) as NextRequest)
    expect(res.status).toBe(403)
    const body = (await res.json()) as { code?: string }
    expect(body.code).toBe('guide-off')
    const rows = await db.aiUsageDay.findMany({ where: { userId: uid } })
    expect(rows.length).toBe(0) // the gate ran first; the budget was never touched
  })
})
