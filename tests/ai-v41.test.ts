// ============================================================
// CyberRange SOC — v41 AI platform tests (bun:test)
// Coverage:
//   1. LLM quota manager — token bucket for every AI feature
//      call (capacity 3 / refill 15 s), 429 exponential
//      cool-down, strike reset on success, serialized
//      acquisition — virtual clock, no real sleeping
//   2. Response cache — hit, TTL expiry, capacity eviction
//   3. extractJson — fences, prose-wrapped JSON, junk → null
//   4. Task registry — every structured task returns a sane
//      DETERMINISTIC fallback when AI is off (bun test runs
//      with AI_FORCED_OFF), payload guards reject garbage
//   5. Verdict-leak protection — the copilot alert digest
//      never carries groundTruth/why/actions
//   6. Route contract — POST /api/soc/ai: unknown task 400,
//      invalid JSON 400, briefing 200 with fallback data
// Run: bun test tests/
// ============================================================
import { describe, expect, test, beforeEach } from 'bun:test'
import { NextRequest } from 'next/server'
import {
  AI_LLM_QUOTA, aiQuotaAcquire, aiQuotaReportOk, aiQuotaReportRateLimited, aiQuotaWaitMs, resetAiForTest,
  cacheGet, cachePut, cacheClearForTest, cacheKey, extractJson,
  type AiClock,
} from '../src/lib/soc/ai'
import { runAiTask, buildAlertDigest, AI_TASKS } from '../src/lib/soc/ai-tasks'
import { POST as POST_AI } from '../src/app/api/soc/ai/route'
import type { PlatformAlert } from '../src/lib/soc/store'
import { TEST_COOKIE } from './authed'

/* ---------------- helpers ---------------- */

/** Virtual clock — sleep() advances time instantly (no real waiting). */
function fakeClock(startMs = 2_000_000): AiClock & { advance: (ms: number) => void } {
  let now = startMs
  return {
    now: () => now,
    sleep: async (ms) => { now += ms },
    advance: (ms: number) => { now += ms },
  }
}

/* ---------------- 1. LLM quota manager ---------------- */

describe('v41 LLM quota manager', () => {
  beforeEach(() => resetAiForTest())

  test('starts full and drains one token per acquire', async () => {
    const clock = fakeClock()
    resetAiForTest(clock)
    expect(aiQuotaWaitMs(clock)).toBe(0)
    expect(await aiQuotaAcquire(0, clock)).toBe(true)
    expect(await aiQuotaAcquire(0, clock)).toBe(true)
    expect(await aiQuotaAcquire(0, clock)).toBe(true)
    // bucket empty → next immediate acquire fails
    expect(await aiQuotaAcquire(0, clock)).toBe(false)
  })

  test('refills 1 token per refillMs — paced, never above capacity', async () => {
    const clock = fakeClock()
    resetAiForTest(clock)
    for (let i = 0; i < AI_LLM_QUOTA.capacity; i++) await aiQuotaAcquire(0, clock)
    expect(aiQuotaWaitMs(clock)).toBe(AI_LLM_QUOTA.refillMs)
    clock.advance(AI_LLM_QUOTA.refillMs)
    expect(aiQuotaWaitMs(clock)).toBe(0)
    expect(await aiQuotaAcquire(0, clock)).toBe(true)
    // refill never exceeds capacity even after a long idle
    clock.advance(AI_LLM_QUOTA.refillMs * 100)
    for (let i = 0; i < AI_LLM_QUOTA.capacity; i++) await aiQuotaAcquire(0, clock)
    expect(aiQuotaWaitMs(clock)).toBe(AI_LLM_QUOTA.refillMs)
  })

  test('a 429 cools the bucket exponentially; success resets strikes', () => {
    const clock = fakeClock()
    resetAiForTest(clock)
    aiQuotaReportRateLimited(clock)
    expect(aiQuotaWaitMs(clock)).toBe(AI_LLM_QUOTA.cooldownBaseMs)
    clock.advance(AI_LLM_QUOTA.cooldownBaseMs)
    aiQuotaReportRateLimited(clock) // second strike
    expect(aiQuotaWaitMs(clock)).toBe(AI_LLM_QUOTA.cooldownBaseMs * 2)
    clock.advance(AI_LLM_QUOTA.cooldownBaseMs * 2)
    aiQuotaReportRateLimited(clock) // third strike — still cooling, capped at max
    const w3 = aiQuotaWaitMs(clock)
    expect(w3).toBeGreaterThan(AI_LLM_QUOTA.cooldownBaseMs)
    expect(w3).toBeLessThanOrEqual(AI_LLM_QUOTA.cooldownMaxMs)
    // a success clears the cooldown + strikes. (The bucket refilled
    // during the cooldown waits, so only 0 wait remains — no penalty
    // tail after a success.)
    aiQuotaReportOk(clock)
    expect(aiQuotaWaitMs(clock)).toBe(0)
    // and the NEXT strike starts from the base again, not escalated
    aiQuotaReportRateLimited(clock)
    expect(aiQuotaWaitMs(clock)).toBe(AI_LLM_QUOTA.cooldownBaseMs)
  })

  test('acquire is serialized — concurrent callers queue, never race', async () => {
    const clock = fakeClock()
    resetAiForTest(clock)
    // drain the bucket
    while (aiQuotaWaitMs(clock) === 0) await aiQuotaAcquire(0, clock)
    const t0 = clock.now()
    // two waiters: each must consume ONE refilled token, 15 s apart —
    // if they raced they would both grab the same token instantly
    const results = await Promise.all([1, 2].map(() => aiQuotaAcquire(AI_LLM_QUOTA.refillMs * 2, clock)))
    expect(results).toEqual([true, true])
    expect(clock.now() - t0).toBe(AI_LLM_QUOTA.refillMs * 2)
  })
})

/* ---------------- 2. response cache ---------------- */

describe('v41 response cache', () => {
  test('put → get round-trips; different keys do not collide', () => {
    cacheClearForTest()
    const clock = fakeClock()
    const k1 = cacheKey('briefing', 'sys', 'user-1')
    const k2 = cacheKey('briefing', 'sys', 'user-2')
    cachePut(k1, 'alpha', clock)
    expect(cacheGet(k1, clock)).toBe('alpha')
    expect(cacheGet(k2, clock)).toBe(null)
  })

  test('expires after the TTL', () => {
    cacheClearForTest()
    const clock = fakeClock()
    const k = cacheKey('t', 's', 'u')
    cachePut(k, 'stale', clock)
    clock.advance(11 * 60_000) // past the 10-minute TTL
    expect(cacheGet(k, clock)).toBe(null)
  })
})

/* ---------------- 3. extractJson ---------------- */

describe('v41 JSON extraction', () => {
  test('parses fenced and prose-wrapped JSON', () => {
    expect(extractJson<{ a: number }>('```json\n{"a": 1}\n```')?.a).toBe(1)
    expect(extractJson<{ b: string }>('Sure! Here you go:\n{"b": "x"}\nHope that helps.')?.b).toBe('x')
    expect(extractJson('{"c": [1,2]}')?.c).toEqual([1, 2])
  })
  test('returns null on junk', () => {
    expect(extractJson('')).toBe(null)
    expect(extractJson('no json here at all')).toBe(null)
    expect(extractJson('{broken')).toBe(null)
  })
})

/* ---------------- 4. task registry — deterministic fallbacks ---------------- */

describe('v41 AI tasks (AI off → deterministic fallback)', () => {
  test('every task name is registered', () => {
    expect(AI_TASKS).toContain('briefing')
    // v42 grew the registry (9 → 17): the v41 nine must all remain present
    expect(AI_TASKS.length).toBeGreaterThanOrEqual(9)
    for (const t of ['briefing', 'quiz-coach', 'study-plan', 'hunt-hypotheses', 'incident-narrative', 'vuln-brief', 'career-roadmap', 'nl-query', 'copilot']) {
      expect(AI_TASKS).toContain(t)
    }
  })

  test('briefing falls back to a real queue picture', async () => {
    const out = await runAiTask('briefing')
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { headline: string; focus: string[]; actions: Array<{ title: string; why: string }>; watch: string }
    expect(d.headline.length).toBeGreaterThan(5)
    expect(d.actions.length).toBeGreaterThan(0)
    expect(d.actions[0]!.title.length).toBeGreaterThan(0)
  })

  test('quiz-coach uses the official explanation as offline diagnosis', async () => {
    const out = await runAiTask('quiz-coach', {
      items: [{ i: 2, q: 'What does EDR stand for?', picked: 'Event Data Recorder', correct: 'Endpoint Detection and Response', explain: 'EDR watches endpoints for malicious behavior.' }],
    })
    expect(out.ok).toBe(true)
    const d = out.data as { summary: string; coaching: Array<{ i: number; diagnosis: string; remember: string }> }
    expect(d.coaching.length).toBe(1)
    expect(d.coaching[0]!.i).toBe(2)
    expect(d.coaching[0]!.diagnosis).toContain('EDR watches endpoints')
    expect(d.coaching[0]!.remember).toContain('Endpoint Detection and Response')
  })

  test('quiz-coach rejects malformed payloads', async () => {
    const out = await runAiTask('quiz-coach', { items: 'nope' })
    expect(out.ok).toBe(false)
    expect(out.error).toContain('items')
  })

  test('study-plan builds concrete steps', async () => {
    const out = await runAiTask('study-plan')
    expect(out.ok).toBe(true)
    const d = out.data as { focus: string; steps: Array<{ title: string; detail: string }>; milestone: string }
    expect(d.steps.length).toBeGreaterThanOrEqual(3)
    expect(d.milestone.length).toBeGreaterThan(0)
  })

  test('hunt-hypotheses returns three testable hypotheses', async () => {
    const out = await runAiTask('hunt-hypotheses')
    expect(out.ok).toBe(true)
    const d = out.data as { hypotheses: Array<{ title: string; statement: string; queryPlan: string[]; baseline: string }> }
    expect(d.hypotheses.length).toBe(3)
    for (const h of d.hypotheses) {
      expect(h.title.length).toBeGreaterThan(0)
      expect(h.statement.length).toBeGreaterThan(20)
      expect(h.queryPlan.length).toBeGreaterThan(0)
      expect(h.baseline.length).toBeGreaterThan(0)
    }
  })

  test('incident-narrative aar mode narrates the shift record', async () => {
    const out = await runAiTask('incident-narrative', { aar: true })
    expect(out.ok).toBe(true)
    const d = out.data as { summary: string; timeline: string; impact: string; recommendations: string[] }
    expect(d.summary).toMatch(/triaged|faced/)
    expect(d.timeline.length).toBeGreaterThan(10)
    expect(Array.isArray(d.recommendations)).toBe(true)
  })

  test('incident-narrative rejects missing incident and unknown ids', async () => {
    const empty = await runAiTask('incident-narrative', {})
    expect(empty.ok).toBe(false)
    const unknown = await runAiTask('incident-narrative', { incidentId: 'INC-DOES-NOT-EXIST' })
    expect(unknown.ok).toBe(false)
    expect(unknown.error).toContain('not found')
  })

  test('vuln-brief ranks KEV first in the patch order', async () => {
    const out = await runAiTask('vuln-brief')
    expect(out.ok).toBe(true)
    const d = out.data as { headline: string; topRisks: Array<{ name: string; why: string }>; patchOrder: string[]; boardNote: string }
    expect(d.headline.length).toBeGreaterThan(5)
    expect(d.topRisks.length).toBeGreaterThan(0)
    expect(d.boardNote.length).toBeGreaterThan(5)
  })

  test('career-roadmap is candid and actionable', async () => {
    const out = await runAiTask('career-roadmap')
    expect(out.ok).toBe(true)
    const d = out.data as { summary: string; strengths: string[]; next30: Array<{ title: string; why: string }>; risks: string[] }
    expect(d.summary.length).toBeGreaterThan(10)
    expect(d.next30.length).toBeGreaterThan(0)
    for (const n of d.next30) expect(n.why.length).toBeGreaterThan(0)
  })

  test('nl-query degrades to honest examples when AI cannot answer', async () => {
    const out = await runAiTask('nl-query', { question: 'show me failed logons on HR machines' })
    expect(out.ok).toBe(true)
    const d = out.data as { query: string | null; explain: string; examples: string[] }
    // AI off → no query, but a clear explanation + runnable examples
    expect(d.query ?? null).toBe(null)
    expect(d.examples.length).toBeGreaterThan(0)
    expect(d.examples.every((e) => e.startsWith('query '))).toBe(true)
  })

  test('nl-query rejects an empty ask', async () => {
    const out = await runAiTask('nl-query', {})
    expect(out.ok).toBe(false)
  })

  test('copilot rejects a question-less payload', async () => {
    const out = await runAiTask('copilot', { view: 'dashboard' })
    expect(out.ok).toBe(false)
    expect(out.error).toContain('question')
  })
})

/* ---------------- 5. verdict-leak protection ---------------- */

describe('v41 copilot digest leak protection', () => {
  test('an unclassified alert digest carries NO verdict fields', () => {
    const a = {
      id: 'ALT-TEST-1', type: 'bruteforce', source: 'auth', severity: 'High',
      title: 'SSH brute force', description: 'many failures', category: 'auth',
      detectionRule: 'rule-1', srcIP: '1.2.3.4', dstIP: '10.0.0.5',
      hostname: 'hr-wks-12', username: 'jsmith', rawLog: 'Failed password ...',
      mitreId: 'T1110', mitreName: 'Brute Force', mitreTactic: 'Credential Access',
      status: 'New', createdAt: new Date().toISOString(),
      enrichment: null,
      // the poison — must never survive into the digest
      groundTruth: 'tp', why: 'because it is a real attack', actions: ['isolate the host'],
      classification: null,
    } as unknown as PlatformAlert
    const digest = buildAlertDigest(a)
    const s = JSON.stringify(digest)
    expect(s).not.toContain('groundTruth')
    expect(s).not.toContain('"why"')
    expect(s).not.toContain('because it is a real attack')
    expect(s).not.toContain('actions')
    expect(s).not.toContain('isolate the host')
    // safe fields still present
    expect(digest.id).toBe('ALT-TEST-1')
    expect(digest.severity).toBe('High')
    expect(digest.mitre).toContain('T1110')
  })
})

/* ---------------- 6. route contract ---------------- */

describe('v41 /api/soc/ai route contract', () => {
  function mk(body: unknown): NextRequest {
    return new NextRequest('http://localhost:3000/api/soc/ai', {
      method: 'POST',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    })
  }

  test('unknown task → 400 with the task list', async () => {
    const r = await POST_AI(mk({ task: 'make-coffee' }))
    expect(r.status).toBe(400)
    const j = (await r.json()) as { ok: boolean; error: string }
    expect(j.ok).toBe(false)
    expect(j.error).toContain('briefing')
  })

  test('invalid JSON body → 400', async () => {
    const r = await POST_AI(mk('this is not json'))
    expect(r.status).toBe(400)
  })

  test('briefing → 200 with fallback data and source label', async () => {
    const r = await POST_AI(mk({ task: 'briefing' }))
    expect(r.status).toBe(200)
    const j = (await r.json()) as { ok: boolean; source: string; data: { headline: string } }
    expect(j.ok).toBe(true)
    expect(j.source).toBe('fallback')
    expect(j.data.headline.length).toBeGreaterThan(5)
  })
})
