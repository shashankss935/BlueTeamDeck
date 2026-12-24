// ============================================================
// v199 U2 — the platform-wide request guard (rate-limiting +
// input-validation framework, FEATURE_STATUS row 62).
// v223 (AUTH WALL) — the guard is now also the default-path session
// wall: auth 'user' is the DEFAULT; 'public' opts out; 'admin' adds
// the role check; state-changing cookie requests get the same-origin
// CSRF check. Unit level below pins every layer.
//
// Unit level: field specs, body caps, throttle integration, the
// auth wall, CSRF, size-cap-before-auth.
// Source level: the four heaviest routes wire the guard.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { guard, fieldError } from '../src/lib/soc/request-guard'
import { TEST_COOKIE, ADMIN_COOKIE } from './authed'

const jsonReq = (body: unknown, headers: Record<string, string> = {}, method: 'POST' | 'GET' = 'POST') =>
  new Request('http://local/api/soc/x', {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: method === 'GET' ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
  })

describe('v199 U2: the request guard (unit level — body + throttle layers, public posture)', () => {
  test('a well-formed JSON POST passes and yields the parsed body', async () => {
    const g = await guard(jsonReq({ task: 'briefing' }), { route: 'u2-ok', auth: 'public' })
    expect(g.ok).toBeTrue()
    expect(g.response).toBeNull()
    expect((g.body as { task?: string }).task).toBe('briefing')
  })

  test('oversized body → 413: the content-length fast path answers BEFORE auth (anonymous oversized bodies capped too)', async () => {
    const big = 'x'.repeat(70_000)
    const g = await guard(
      new Request('http://local/api/soc/x', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-length': String(big.length) },
        body: big,
      }),
      { route: 'u2-big', maxBodyBytes: 65_536 },
    )
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(413)
  })

  test('oversized body WITHOUT content-length: an authenticated caller still gets 413 from the byte check', async () => {
    const g = await guard(jsonReq({ doc: 'x'.repeat(70_000) }, { cookie: TEST_COOKIE }), { route: 'u2-big2', maxBodyBytes: 65_536 })
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(413)
  })

  test('non-JSON body → 400 invalid JSON', async () => {
    const g = await guard(jsonReq('not json at all'), { route: 'u2-bad', auth: 'public' })
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(400)
  })

  test('JSON array/scalar body → 400 (body must be an object)', async () => {
    const gArr = await guard(jsonReq([1, 2, 3]), { route: 'u2-arr', auth: 'public' })
    expect(gArr.ok).toBeFalse()
    expect(gArr.response!.status).toBe(400)
    const gNum = await guard(jsonReq(42), { route: 'u2-num', auth: 'public' })
    expect(gNum.ok).toBeFalse()
  })

  test('GET passes through untouched (no body to validate)', async () => {
    const g = await guard(new Request('http://local/api/soc/x'), { route: 'u2-get', auth: 'public' })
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
      { route: 'u2-field', auth: 'public', fields: { mode: { kind: 'string', max: 10 } } },
    )
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(400)
    expect(await g.response!.text()).toContain('mode')
  })

  test('per-IP throttle trips past the limit with 429 + Retry-After', async () => {
    const route = `u2-throttle-${Math.random().toString(36).slice(2)}`
    const req = () => jsonReq({ n: 1 }, { 'x-forwarded-for': '9.9.9.9' })
    let last: Awaited<ReturnType<typeof guard>> | null = null
    for (let i = 0; i < 3; i++) last = await guard(req(), { route, limit: 3, windowMs: 60_000, auth: 'public' })
    expect(last!.ok).toBeTrue()
    const blocked = await guard(req(), { route, limit: 3, windowMs: 60_000, auth: 'public' })
    expect(blocked.ok).toBeFalse()
    expect(blocked.response!.status).toBe(429)
    expect(blocked.response!.headers.get('Retry-After')).toBe('60')
  })

  test('a different IP has its own bucket (the throttle is per-IP)', async () => {
    const route = `u2-ip-${Math.random().toString(36).slice(2)}`
    const reqA = () => jsonReq({}, { 'x-forwarded-for': '1.1.1.1' })
    for (let i = 0; i < 2; i++) await guard(reqA(), { route, limit: 2, windowMs: 60_000, auth: 'public' })
    expect((await guard(reqA(), { route, limit: 2, windowMs: 60_000, auth: 'public' })).ok).toBeFalse()
    const other = await guard(jsonReq({}, { 'x-forwarded-for': '2.2.2.2' }), { route, limit: 2, windowMs: 60_000, auth: 'public' })
    expect(other.ok).toBeTrue()
  })
})

describe('v223: the guard IS the wall (auth default + role + CSRF)', () => {
  test('default posture is user: anonymous JSON POST → 401 sign in required, body never parsed', async () => {
    const g = await guard(jsonReq({ task: 'x' }), { route: 'wall-anon' })
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(401)
    expect(await g.response!.text()).toContain('sign in required')
  })

  test('default posture: anonymous GET → 401 too (the wall covers reads)', async () => {
    const g = await guard(new Request('http://local/api/soc/x'), { route: 'wall-anon-get' })
    expect(g.ok).toBeFalse()
    expect(g.response!.status).toBe(401)
  })

  test('a valid learner session passes the default posture', async () => {
    const g = await guard(jsonReq({ task: 'x' }, { cookie: TEST_COOKIE }), { route: 'wall-learner' })
    expect(g.ok).toBeTrue()
    expect(g.actor?.role).toBe('LEARNER')
  })

  test('auth public: anonymous allowed (health, auth entry, oauth callbacks)', async () => {
    const g = await guard(jsonReq({ action: 'login' }), { route: 'wall-public', auth: 'public' })
    expect(g.ok).toBeTrue()
    expect(g.actor).toBeNull()
  })

  test('auth admin: anonymous 401, learner 403, admin 200', async () => {
    const anon = await guard(jsonReq({}), { route: 'wall-admin', auth: 'admin' })
    expect(anon.response!.status).toBe(401)
    const learner = await guard(jsonReq({}, { cookie: TEST_COOKIE }), { route: 'wall-admin', auth: 'admin' })
    expect(learner.response!.status).toBe(403)
    expect(await learner.response!.text()).toContain('admin only')
    const admin = await guard(jsonReq({}, { cookie: ADMIN_COOKIE }), { route: 'wall-admin', auth: 'admin' })
    expect(admin.ok).toBeTrue()
    expect(admin.actor?.role).toBe('ADMIN')
  })

  test('CSRF: a cross-origin POST with a valid session cookie → 403, same-origin passes', async () => {
    const evil = await guard(
      new Request('http://local/api/soc/x', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, origin: 'https://evil.example.test' },
        body: JSON.stringify({ task: 'x' }),
      }),
      { route: 'wall-csrf' },
    )
    expect(evil.ok).toBeFalse()
    expect(evil.response!.status).toBe(403)
    expect(await evil.response!.text()).toContain('cross-origin')
    const fine = await guard(
      new Request('http://local/api/soc/x', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, origin: 'http://local' },
        body: JSON.stringify({ task: 'x' }),
      }),
      { route: 'wall-csrf' },
    )
    expect(fine.ok).toBeTrue()
  })

  test('CSRF is method-scoped: a cross-origin GET with a session cookie is not blocked (no state change)', async () => {
    const g = await guard(
      new Request('http://local/api/soc/x', {
        method: 'GET',
        headers: { cookie: TEST_COOKIE, origin: 'https://evil.example.test' },
      }),
      { route: 'wall-csrf-get' },
    )
    expect(g.ok).toBeTrue()
  })
})

describe('v199 U2: the heaviest routes wire the guard', () => {
  const read = (p: string) => readFileSync(new URL(`../src/app/api/soc/${p}`, import.meta.url), 'utf8')

  test('the AI gateway is guarded (throttle + body cap before parse)', () => {
    const src = read('ai/route.ts')
    expect(src).toContain("import { guard } from '@/lib/soc/request-guard'")
    expect(src).toContain("guard(req, { route: 'ai'")
  })

  test('world-watch (maxDuration 300, web search + AI) is throttled to 4/min and is ADMIN-grade', () => {
    const src = read('world-watch/route.ts')
    expect(src).toContain("import { guard } from '@/lib/soc/request-guard'")
    expect(src).toContain("route: 'world-watch'")
    expect(src).toContain('limit: 4')
    // v223: engine controls are admin-grade
    expect(src).toContain("auth: 'admin'")
  })

  test('the action route is throttled at human-shift cadence (120/min) and reset is role-gated', () => {
    const src = read('action/route.ts')
    expect(src).toContain("guard(req, { route: 'action', limit: 120")
    // v223: the destructive reset sub-action requires the ADMIN role
    expect(src).toContain("actor?.role !== 'ADMIN'")
  })

  test('scenario-authoring keeps its doc domain check AND gains the guard (admin-grade)', () => {
    const src = read('scenario-authoring/route.ts')
    expect(src).toContain("import { guard } from '@/lib/soc/request-guard'")
    expect(src).toContain('MAX_DOC')
    expect(src).toContain("fields: { doc: { kind: 'string', max: 20_000 } }")
    expect(src).toContain("auth: 'admin'")
  })
})
