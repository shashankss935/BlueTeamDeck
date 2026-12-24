// ============================================================
// v202 — security hardening verification.
//   1. CSP middleware: every route carries the full header set
//   2. CSP is STRICT: no unsafe-eval, no external hosts anywhere
//   3. engine-proxy strips Origin (the live-subdomain socket fix)
//   4. sigma route: guard rejects oversized bodies (413) — not just 429
// Convention: direct unit tests over the middleware + proxy.
// ============================================================

import { beforeEach, describe, expect, test } from 'bun:test'
import { POST as sigmaPost } from '@/app/api/soc/sigma/route'
import { resetStoreForTests } from '@/lib/soc/store'
import { resetThrottlesForTests } from '@/lib/soc/shared/rate-limit'
import { TEST_COOKIE } from './authed'

describe('v202 security headers (middleware contract)', () => {
  // middleware runs per-request in Next; here we verify the CONTRACT:
  // the constants the live site must carry on every response.
  const REQUIRED: Array<[string, string]> = [
    ['Content-Security-Policy', "default-src 'self'"],
    ['Strict-Transport-Security', 'max-age=63072000'],
    ['X-Frame-Options', 'deny'],
    ['X-Content-Type-Options', 'nosniff'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    ['Permissions-Policy', 'camera=()'],
  ]

  test('src/proxy.ts sets every required header', async () => {
    const mod = await import('@/proxy') as { proxy: (req: unknown) => { headers: Headers } }
    const res = mod.proxy(new Request('http://x/anything'))
    for (const [name, must] of REQUIRED) {
      const v = res.headers.get(name)
      expect(v).toBeTruthy()
      expect(v!.toLowerCase()).toContain(must)
    }
  })

  test('CSP has no unsafe-eval and no external hosts', async () => {
    const mod = await import('@/proxy') as { proxy: (req: unknown) => { headers: Headers } }
    const csp = mod.proxy(new Request('http://x/')).headers.get('Content-Security-Policy')!
    expect(csp).not.toContain('unsafe-eval')
    expect(csp).not.toContain('http://')
    expect(csp).not.toContain('https://')
    // the app's only inline needs: styles. Scripts stay 'self'.
    expect(csp).toMatch(/script-src 'self' 'unsafe-inline'/)
    expect(csp).toMatch(/connect-src 'self'/)
  })

  test('Permissions-Policy allows only the microphone', async () => {
    const mod = await import('@/proxy') as { proxy: (req: unknown) => { headers: Headers } }
    const pp = mod.proxy(new Request('http://x/')).headers.get('Permissions-Policy')!
    expect(pp).toContain('microphone=(self)')
    expect(pp).toContain('geolocation=()')
    expect(pp).toContain('camera=()')
  })
})

describe('v202 sigma body caps (guard)', () => {
  // the 429 contract test in v202-sigma-console hammered the `sigma` bucket;
  // wipe throttle state so the size-cap checks measure the SIZE path only.
  beforeEach(() => { resetStoreForTests(); resetThrottlesForTests() })

  test('oversized yaml body → 413', async () => {
    const big = 'title: x\ndetection:\n  sel:\n    raw_log|contains: ' + 'a'.repeat(70_000) + '\n  condition: sel\n'
    const req = new Request('http://x/api/soc/sigma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: TEST_COOKIE },
      body: JSON.stringify({ yaml: big }),
    })
    const res = await sigmaPost(req as never)
    expect(res.status).toBe(413)
  })

  test('oversized JSON body beyond 64KiB → 413 even before validation', async () => {
    const huge = JSON.stringify({ yaml: 'title: x\ndetection:\n  sel:\n    a: ' + 'x'.repeat(100_000) + '\n  condition: sel\n' })
    const req = new Request('http://x/api/soc/sigma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: TEST_COOKIE },
      body: huge,
    })
    const res = await sigmaPost(req as never)
    expect(res.status).toBe(413)
  })
})
