// ============================================================
// CyberRange SOC — training API contract tests (bun:test)
// Regression coverage for the ACTUAL route handlers (not just
// the engine): the scenario-start responses must never carry
// hidden grading fields (correct / grading / alertGroundTruth /
// hintPenalty) anywhere in the JSON, decide/hint/complete keep
// the DTO contract, and GET views stay leak-free.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { GET, POST } from '../src/app/api/soc/training/route'
import { scenarioCatalogSummaryWire } from '../src/lib/soc/training/catalog-summary'
import type { ScenarioSummaryWireRow } from '../src/lib/soc/training/catalog-summary'
import { TEST_COOKIE } from './authed'

const BASE = 'http://localhost:3000/api/soc/training'

/** deep-walk a JSON value and collect every object KEY */
function allKeys(v: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(v)) for (const x of v) allKeys(x, out)
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      out.add(k)
      allKeys(x, out)
    }
  }
  return out
}

const GRADING_KEYS = ['correct', 'grading', 'alertGroundTruth', 'hintPenalty']

function req(method: 'GET' | 'POST', url: string, body?: unknown): NextRequest {
  return new NextRequest(BASE + url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json', cookie: TEST_COOKIE } }
      : { headers: { cookie: TEST_COOKIE } }),
  }) as NextRequest
}

const SEL = { level: 'L2', mode: 'ir', categories: ['multi-stage'], difficulty: 'standard', length: 'full', skills: [] }

describe('training API contract: POST /api/soc/training', () => {
  test('start returns ok + instance + decisions with ZERO grading keys anywhere', async () => {
    const res = await POST(req('POST', '', { type: 'start', selection: SEL }))
    expect(res.status).toBe(200)
    const json = await res.json() as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect((json.instance as Record<string, unknown>).decisions).toBeTruthy()
    expect(Array.isArray(json.decisions)).toBe(true)
    const keys = allKeys(json)
    for (const banned of GRADING_KEYS) expect(keys.has(banned)).toBeFalse()
  })

  test('start validates level+mode (400 on missing)', async () => {
    const res = await POST(req('POST', '', { type: 'start', selection: {} }))
    expect(res.status).toBe(400)
  })

  test('start-alert works and stays leak-free', async () => {
    // start a scenario first so the store has an alert to practice on
    const start = await (await POST(req('POST', '', { type: 'start', selection: SEL }))).json() as { instance: { queue: Array<{ alertId: string }> } }
    const alertId = start.instance.queue[0].alertId
    const res = await POST(req('POST', '', { type: 'start-alert', alertId, level: 'L1', mode: 'guided' }))
    expect(res.status).toBe(200)
    const json = await res.json() as Record<string, unknown>
    expect(json.ok).toBe(true)
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('decide grades server-side and returns a DTO without grading material', async () => {
    const start = await (await POST(req('POST', '', { type: 'start', selection: SEL }))).json() as { decisions: Array<{ id: string; prompt: string; hints: string[]; points: number }> }
    expect(start.decisions.length).toBeGreaterThan(0)
    expect(start.decisions[0].prompt).toBeTruthy()
    expect(start.decisions[0].hints.length).toBeGreaterThan(0)
    const res = await POST(req('POST', '', { type: 'decide', decisionId: start.decisions[0].id, answer: 'deliberately-wrong-answer' }))
    const json = await res.json() as { ok: boolean; decision?: Record<string, unknown>; allAnswered?: boolean }
    expect(json.ok).toBe(true)
    expect(json.decision!.answered).toBe(true)
    expect(json.decision!.verdict).toBe('incorrect')
    expect(json.allAnswered).toBeDefined()
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('hint reveals progressively without leaking the answer', async () => {
    await POST(req('POST', '', { type: 'start', selection: SEL }))
    // pick an unanswered decision
    const state = await (await GET(req('GET', '?view=state'))).json() as { active: { decisions: Array<{ id: string; answered?: boolean; hints: string[] }> } | null }
    const d = state.active!.decisions.find((x) => !x.answered)!
    const res = await POST(req('POST', '', { type: 'hint', decisionId: d.id }))
    const json = await res.json() as { ok: boolean; hint?: string; used?: number }
    expect(json.ok).toBe(true)
    expect(json.hint).toBeTruthy()
    expect(json.used).toBe(1)
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('unknown action and invalid JSON → 400, unknown decision → ok:false', async () => {
    expect((await POST(req('POST', '', { type: 'nope' }))).status).toBe(400)
    const bad = new NextRequest(BASE, { method: 'POST', body: 'not-json', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE } })
    expect((await POST(bad)).status).toBe(400)
    const r = await (await POST(req('POST', '', { type: 'decide', decisionId: 'missing-id', answer: 1 }))).json() as { ok: boolean }
    expect(r.ok).toBe(false)
  })

  test('abandon closes the scenario', async () => {
    await POST(req('POST', '', { type: 'start', selection: SEL }))
    const json = await (await POST(req('POST', '', { type: 'abandon' }))).json() as { ok: boolean }
    expect(json.ok).toBe(true)
  })
})

describe('training API contract: GET /api/soc/training', () => {
  test('state view is DTO-projected (no grading keys)', async () => {
    await POST(req('POST', '', { type: 'start', selection: SEL }))
    const json = await (await GET(req('GET', '?view=state'))).json() as Record<string, unknown>
    expect(json.active).toBeTruthy()
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('v214 contract: bare state is an OBJECT, never bare null — healthy + empty reads { active: null }', async () => {
    // abandon any scenario the earlier tests may have left running so this
    // observes the EMPTY state
    await POST(req('POST', '', { type: 'abandon' }))
    const res = await GET(req('GET', '')) // bare GET defaults to the state view
    expect(res.status).toBe(200)
    const json = await res.json() as unknown
    expect(json).not.toBeNull() // the old wire shape — bare null — read as "dead service" on the client
    expect(typeof json).toBe('object')
    expect((json as { active: unknown }).active).toBeNull()
    expect((json as { report: unknown }).report).toBeNull()
    const stateRes = await GET(req('GET', '?view=state'))
    const stateJson = await stateRes.json() as { active: unknown; report: unknown }
    expect(stateJson.active).toBeNull()
    expect(stateJson.report).toBeNull()
  })

  test('v214 ping view: ok + ts, and nothing else — the light probe payload', async () => {
    const res = await GET(req('GET', '?view=ping'))
    expect(res.status).toBe(200)
    const json = await res.json() as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect(typeof json.ts).toBe('number')
    expect(Object.keys(json).length).toBe(2)
    // the probe payload carries no scenario material at all
    for (const banned of GRADING_KEYS) expect(json[banned]).toBeUndefined()
  })

  test('catalog view carries the summary wire rows, never grading material', async () => {
    const res = await GET(req('GET', '?view=catalog'))
    expect(res.status).toBe(200)
    const json = await res.json() as { catalog: ScenarioSummaryWireRow[] }
    expect(json.catalog.length).toBeGreaterThan(40) // singles + chains
    expect(json.catalog.some((c) => c[0] === 'phish-to-c2')).toBe(true)
    // positional rows: exactly 6 columns, levels bitmask in 1..7, cats ≤ 3
    for (const c of json.catalog) {
      expect(c.length).toBe(6)
      expect(['s', 'c']).toContain(c[1])
      expect(c[2]).toBeTruthy()
      expect(c[3]).toBeGreaterThanOrEqual(1)
      expect(c[3]).toBeLessThanOrEqual(7)
      expect(c[5].split('|').length).toBeLessThanOrEqual(3)
    }
    // chain rows exist and are marked
    expect(json.catalog.some((c) => c[1] === 'c')).toBe(true)
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('v214 catalog budget: the summary wire body ships under 128 KB (recalibrated for the 1000-fingerprint bank; was ~600 KB at v214)', async () => {
    // v214 pinned <100 KB on a 626-row bank. The 1000-distinct-fingerprints
    // mandate (v603) grew the bank 626 → 839 → ~1015 rows; each positional
    // row is ~115 bytes, so the honest cap is now 128 KB — still 4.7x under
    // the 600 KB cold-start payload this diet exists to prevent. The row
    // SCHEMA is unchanged (pinned below); only the budget tracks the
    // mandated bank size.
    const res = await GET(req('GET', '?view=catalog'))
    const text = await res.text()
    expect(text.length).toBeLessThan(128 * 1024)
    // and the CDN caching contract is on the wire
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600')
    expect(res.headers.get('cache-control')).toContain('stale-while-revalidate')
  })

  test('the DB-free summary module agrees with the wire (same source of truth)', async () => {
    const wire = scenarioCatalogSummaryWire()
    expect(wire.length).toBeGreaterThan(40)
    expect(wire.some((c) => c[0] === 'phish-to-c2')).toBe(true)
    const total = JSON.stringify({ catalog: wire }).length
    expect(total).toBeLessThan(128 * 1024) // recalibrated with the wire-body gate above
    // gzip evidence for the report (not a gate — just printed context)
    const zlib = await import('node:zlib')
    console.log(`[catalog-bytes] raw=${total} gzipped=${zlib.gzipSync(JSON.stringify({ catalog: wire })).length}`)
  })

  test('unknown view → 400', async () => {
    expect((await GET(req('GET', '?view=bogus'))).status).toBe(400)
  })
})

describe('R10: level-aware hints (same facts, tiered coaching posture)', () => {
  test('L1 start: every decision carries a directive "Start here" first hint', async () => {
    const res = await POST(req('POST', '', { type: 'start', selection: { ...SEL, level: 'L1', mode: 'guided', categories: ['phishing'] } }))
    expect(res.status).toBe(200)
    const json = await res.json() as { decisions: Array<{ hints: string[] }> }
    expect(json.decisions.length).toBeGreaterThan(0)
    for (const d of json.decisions) {
      expect(d.hints.length).toBeGreaterThanOrEqual(2)
      expect(d.hints[0].startsWith('Start here:')).toBe(true)
      // the starter is navigational only — it names a tab, never a verdict
      expect(/verdict|disposition|answer is|true positive of the/.test(d.hints[0])).toBe(false)
    }
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('L3 start: hints are Socratic — no directive starter, no imperative openers', async () => {
    const res = await POST(req('POST', '', { type: 'start', selection: { ...SEL, level: 'L3', mode: 'hunt', categories: ['c2'] } }))
    expect(res.status).toBe(200)
    const json = await res.json() as { decisions: Array<{ hints: string[] }> }
    expect(json.decisions.length).toBeGreaterThan(0)
    for (const d of json.decisions) {
      expect(d.hints.length).toBeGreaterThanOrEqual(2)
      for (const h of d.hints) {
        expect(h.startsWith('Start here:')).toBe(false)
        // every known directive opener must have been reframed as a question
        expect(/^Work the checklist:/.test(h)).toBe(false)
        expect(/^Start from the /.test(h)).toBe(false)
        expect(/^Check the Entities tab/.test(h)).toBe(false)
        expect(/^Distinguish carefully:/.test(h)).toBe(false)
      }
    }
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('L2 start: hints unchanged — no starter scaffold (baseline posture)', async () => {
    const res = await POST(req('POST', '', { type: 'start', selection: SEL }))
    expect(res.status).toBe(200)
    const json = await res.json() as { decisions: Array<{ hints: string[] }> }
    for (const d of json.decisions) {
      expect(d.hints[0].startsWith('Start here:')).toBe(false)
    }
  })
})

describe('v30: pinned scenarios (templateKey) + Daily Challenge recording', () => {
  test('start with templateKey launches EXACTLY that scenario', async () => {
    const res = await POST(req('POST', '', {
      type: 'start',
      selection: { ...SEL, level: 'L2', mode: 'ir', categories: ['multi-stage'], templateKey: 'phish-to-c2' },
    }))
    expect(res.status).toBe(200)
    const json = await res.json() as { instance: { scenarioKey: string } }
    expect(json.instance.scenarioKey).toBe('phish-to-c2')
    for (const banned of GRADING_KEYS) expect(allKeys(json).has(banned)).toBeFalse()
  })

  test('unknown templateKey falls back to normal picking (still starts)', async () => {
    const res = await POST(req('POST', '', {
      type: 'start',
      selection: { ...SEL, templateKey: 'this-key-does-not-exist' },
    }))
    expect(res.status).toBe(200)
    const json = await res.json() as { ok: boolean }
    expect(json.ok).toBe(true)
  })

  test('daily run is recorded once on complete (selection.daily → DailyRun row)', async () => {
    // synthetic far-future date — never collides with a real day, so the test
    // can never pollute the analyst's actual streak
    const day = '2030-01-01'
    const start = await POST(req('POST', '', {
      type: 'start',
      selection: { ...SEL, level: 'L2', mode: 'ir', categories: ['multi-stage'], templateKey: 'phish-to-c2', daily: day },
    }))
    expect(start.status).toBe(200)
    // complete immediately (unanswered decisions score 0 — fine for the contract)
    const done = await (await POST(req('POST', '', { type: 'complete' }))).json() as { ok: boolean; report?: { scenarioKey: string } }
    expect(done.ok).toBe(true)
    expect(done.report!.scenarioKey).toBe('phish-to-c2')
    // second complete is rejected (idempotence guard) — no double DailyRun
    const again = await (await POST(req('POST', '', { type: 'complete' }))).json() as { ok: boolean }
    expect(again.ok).toBe(false)
  })
})
