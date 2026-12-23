// ============================================================
// v199 U2 — the platform-wide request guard (rate-limiting +
// input-validation framework, FEATURE_STATUS row 62).
//
// Unit level: field specs, body caps, throttle integration.
// Source level: the four heaviest unauthenticated routes wire it.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { guard, fieldError } from '../src/lib/soc/request-guard'

const jsonReq = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://local/api/soc/x', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

describe('v199 U2: the request guard (unit level)', () => {
  test('a well-formed JSON POST passes and yields the parsed body', async () => {
    const g = await guard(jsonReq({ task: 'briefing' }), { route: 'u2-ok' })
    expect(g.ok).toBeTrue()
    expect(g.response).toBeNull()
    expect((g.body as { task?: string }).task).toBe('briefing')
  })

  test('oversized body → 413 before the JSON parse', async () => {
    const g = await guard(jsonReq({ doc: 'x'.repeat(70_000) }), { route: 'u2-big', maxBodyBytes: 65_536 })
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(413)
  })

  test('non-JSON body → 400 invalid JSON', async () => {
    const g = await guard(jsonReq('not json at all'), { route: 'u2-bad' })
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(400)
  })

  test('JSON array/scalar body → 400 (body must be an object)', async () => {
    const gArr = await guard(jsonReq([1, 2, 3]), { route: 'u2-arr' })
    expect(gArr.ok).toBeFalse()
    expect(gArr.response!.status).toBe(400)
    const gNum = await guard(jsonReq(42), { route: 'u2-num' })
    expect(gNum.ok).toBeFalse()
  })

  test('GET passes through untouched (no body to validate)', async () => {
    const g = await guard(new Request('http://local/api/soc/x'), { route: 'u2-get' })
    expect(g.ok).toBeTrue()
    expect(g.body).toBeNull()
  })

  test('field specs: required missing, wrong type, too long, array-of-non-strings', () => {
    expect(fieldError('doc', { kind: 'string', max: 10 }, undefined)).toBe('doc is required')
    expect(fieldError('doc', { kind: 'string' }, 42)).toBe('doc must be a string')
    expect(fieldError('doc', { kind: 'string', max: 10 }, 'x'.repeat(11))).toContain('too long')
    expect(fieldError('ids', { kind: 'string[]' }, 'not-array')).toBe('ids must be an array')
    expect(fieldError('ids', { kind: 'string[]' }, [1])).toBe('ids items must be strings')
    expect(fieldError('n', { kind: 'number', min: 0, maxNum: 100 }, -1)).toContain('below min')
    expect(fieldError('n', { kind: 'number' }, 'x')).toBe('n must be a number')
    expect(fieldError('b', { kind: 'boolean' }, 'yes')).toBe('b must be a boolean')
    expect(fieldError('opt', { kind: 'string', optional: true }, undefined)).toBeNull()
  })

  test('field violation → 400 with the field name in the error', async () => {
    const g = await guard(
      jsonReq({ mode: 'quick'.repeat(20) }),
      { route: 'u2-field', fields: { mode: { kind: 'string', max: 10 } } },
    )
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(400)
    expect(await g.response!.text()).toContain('mode')
  })

  test('per-IP throttle trips past the limit with 429 + Retry-After', async () => {
    const route = `u2-throttle-${Math.random().toString(36).slice(2)}`
    const req = () => jsonReq({ n: 1 }, { 'x-forwarded-for': '9.9.9.9' })
    let last: Awaited<ReturnType<typeof guard>> | null = null
    for (let i = 0; i < 3; i++) last = await guard(req(), { route, limit: 3, windowMs: 60_000 })
    expect(last!.ok).toBeTrue()
    const blocked = await guard(req(), { route, limit: 3, windowMs: 60_000 })
    expect(blocked.ok).toBeFalse()
    expect(blocked.response!.status).toBe(429)
    expect(blocked.response!.headers.get('Retry-After')).toBe('60')
  })

  test('a different IP has its own bucket (the throttle is per-IP)', async () => {
    const route = `u2-ip-${Math.random().toString(36).slice(2)}`
    const reqA = () => jsonReq({}, { 'x-forwarded-for': '1.1.1.1' })
    for (let i = 0; i < 2; i++) await guard(reqA(), { route, limit: 2, windowMs: 60_000 })
    expect((await guard(reqA(), { route, limit: 2, windowMs: 60_000 })).ok).toBeFalse()
    const other = await guard(jsonReq({}, { 'x-forwarded-for': '2.2.2.2' }), { route, limit: 2, windowMs: 60_000 })
    expect(other.ok).toBeTrue()
  })
})

describe('v199 U2: the heaviest unauthenticated routes wire the guard', () => {
  const read = (p: string) => readFileSync(new URL(`../src/app/api/soc/${p}`, import.meta.url), 'utf8')

  test('the AI gateway is guarded (throttle + body cap before parse)', () => {
    const src = read('ai/route.ts')
    expect(src).toContain("import { guard } from '@/lib/soc/request-guard'")
    expect(src).toContain("guard(req, { route: 'ai'")
  })

  test('world-watch (maxDuration 300, web search + AI) is throttled to 4/min', () => {
    const src = read('world-watch/route.ts')
    expect(src).toContain("import { guard } from '@/lib/soc/request-guard'")
    expect(src).toContain("route: 'world-watch'")
    expect(src).toContain('limit: 4')
  })

  test('the action route is throttled at human-shift cadence (120/min)', () => {
    const src = read('action/route.ts')
    expect(src).toContain("guard(req, { route: 'action', limit: 120")
  })

  test('scenario-authoring keeps its doc domain check AND gains the guard', () => {
    const src = read('scenario-authoring/route.ts')
    expect(src).toContain("import { guard } from '@/lib/soc/request-guard'")
    expect(src).toContain('MAX_DOC')
    expect(src).toContain("fields: { doc: { kind: 'string', max: 20_000 } }")
  })
})
