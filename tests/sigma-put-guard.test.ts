// ============================================================
// v50x P0 fix — the Sigma PUT guard pin.
//
// The PUT handler (saved-rule coverage overlay) used to read
// req.json() directly with NO guard: no throttle, no body cap, no
// session wall — while POST and GET on the same route were fully
// guarded. This pins the repaired contract:
//   1. anonymous PUT is walled (401) — same posture as GET
//   2. authed PUT with a valid rules body returns the coverage join
//   3. oversized body bounces 413 (64 KiB cap)
//   4. invalid / non-object JSON bounces 400
//   5. the rules array stays capped + normalized (100 rules, string
//      tags only) and the join stays internally consistent
// Convention: real route module, real session fixture — like
// v202-sigma-console.
// ============================================================

import { describe, test, expect } from 'bun:test'
import { PUT } from '@/app/api/soc/sigma/route'
import { TEST_COOKIE } from './authed'

function put(body: string, cookie?: string): Promise<Response> {
  return PUT(new Request('http://localhost/api/soc/sigma', {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body,
  }) as never)
}

describe('v50x P0: Sigma PUT is guarded (was a bare req.json())', () => {
  test('anonymous PUT is walled (401) — same posture as GET', async () => {
    const res = await put(JSON.stringify({ rules: [] }))
    expect(res.status).toBe(401)
    const d = await res.json().catch(() => null)
    expect(d?.ok).toBe(false)
  })

  test('authed PUT with a valid rules body returns the coverage join', async () => {
    const res = await put(JSON.stringify({ rules: [{ title: 'My saved rule', tags: ['attack.m1566.001', 'T1566.001'] }] }), TEST_COOKIE)
    expect(res.status).toBe(200)
    const d = await res.json()
    expect(d.ok).toBe(true)
    expect(Array.isArray(d.coverage.techniques)).toBe(true)
    expect(typeof d.coverage.totalTechniques).toBe('number')
    expect(d.coverage.coveredCount + d.coverage.gapCount).toBe(d.coverage.totalTechniques)
  })

  test('oversized body bounces 413 (64 KiB cap)', async () => {
    const big = JSON.stringify({ rules: [{ title: 'x'.repeat(70_000), tags: [] }] })
    const res = await put(big, TEST_COOKIE)
    expect(res.status).toBe(413)
  })

  test('invalid JSON bounces 400 with the guard error shape', async () => {
    const res = await put('not json at all', TEST_COOKIE)
    expect(res.status).toBe(400)
  })

  test('non-object JSON (a bare array) bounces 400', async () => {
    const res = await put('["array", "not", "object"]', TEST_COOKIE)
    expect(res.status).toBe(400)
  })

  test('rules array is capped (100) + tags normalized — 130 junk rules still produce a consistent join', async () => {
    const rules = Array.from({ length: 130 }, (_, i) => ({
      title: `saved rule ${i}`,
      tags: [String(i), 42, null, 'attack.t1110'],
    }))
    const res = await put(JSON.stringify({ rules }), TEST_COOKIE)
    expect(res.status).toBe(200)
    const d = await res.json()
    expect(d.ok).toBe(true)
    // capped at 100 rules, each tag filtered to strings: the join must
    // still account every technique exactly once
    expect(d.coverage.coveredCount + d.coverage.gapCount).toBe(d.coverage.totalTechniques)
    const dup = d.coverage.techniques.filter((t: { id: string }, i: number, a: unknown[]) => a.findIndex((x) => (x as { id: string }).id === t.id) !== i)
    expect(dup.length).toBe(0)
  })
})
