// ============================================================
// v60 P1.2 — authentication and roles.
//  1. HMAC handshake tickets: roundtrip, expiry, tamper, roles
//  2. ingest auth: mandatory token, insecure-dev escape hatch
//  3. engine wiring: origin allowlist + RBAC gates enforced in
//     the engine source (source-scan, matching the repo's style)
//  4. platform wiring: ticket route + ingest route use the shared
//     modules
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  issueEngineTicket, verifyEngineTicket, roleAtLeast, TICKET_TTL_MS,
} from '../src/lib/soc/shared/engine-ticket'
import { ingestAuthOk } from '../src/lib/soc/ingest-auth'

const SECRET = 'test-secret-0123456789'

describe('v60 P1.2: engine tickets', () => {
  test('issue → verify roundtrip preserves role and session', () => {
    const t = issueEngineTicket(SECRET, 'admin', { sid: 'sess-1' })
    const p = verifyEngineTicket(t, SECRET)
    expect(p).not.toBeNull()
    expect(p!.role).toBe('admin')
    expect(p!.sid).toBe('sess-1')
    expect(p!.exp - p!.iat).toBe(TICKET_TTL_MS)
  })

  test('expired and future-dated checks: exp in the past → null', () => {
    const t = issueEngineTicket(SECRET, 'analyst', { ttlMs: -1_000 })
    expect(verifyEngineTicket(t, SECRET)).toBeNull()
  })

  test('tampered payload → null; wrong secret → null; garbage → null', () => {
    const t = issueEngineTicket(SECRET, 'analyst')
    const [body, mac] = t.split('.')
    const forged = `${body}.${Buffer.from('deadbeef').toString('base64url')}`
    const bumped = `${Buffer.from(JSON.stringify({ role: 'admin', iat: Date.now(), exp: Date.now() + 60_000 })).toString('base64url')}.${mac}`
    expect(verifyEngineTicket(forged, SECRET)).toBeNull()
    expect(verifyEngineTicket(bumped, SECRET)).toBeNull()
    expect(verifyEngineTicket(t, 'another-secret')).toBeNull()
    expect(verifyEngineTicket('garbage', SECRET)).toBeNull()
    expect(verifyEngineTicket(undefined, SECRET)).toBeNull()
    expect(verifyEngineTicket('', SECRET)).toBeNull()
    expect(verifyEngineTicket(t, '')).toBeNull()
  })

  test('issueEngineTicket without a secret fails loud', () => {
    expect(() => issueEngineTicket('', 'admin')).toThrow()
  })

  test('role ranking: admin ≥ instructor ≥ analyst', () => {
    expect(roleAtLeast('admin', 'instructor')).toBeTrue()
    expect(roleAtLeast('instructor', 'instructor')).toBeTrue()
    expect(roleAtLeast('instructor', 'admin')).toBeFalse()
    expect(roleAtLeast('analyst', 'instructor')).toBeFalse()
    expect(roleAtLeast(undefined, 'analyst')).toBeTrue()
  })
})

describe('v60 P1.2: ingest authentication', () => {
  const withEnv = (env: Record<string, string | undefined>, fn: () => void) => {
    const saved = { token: process.env.SOC_INGEST_TOKEN, insecure: process.env.SOC_ALLOW_INSECURE_DEV }
    for (const [k, v] of Object.entries(env)) {
      if (v === undefined) delete (process.env as Record<string, unknown>)[k]
      else process.env[k] = v
    }
    try { fn() } finally {
      if (saved.token === undefined) delete process.env.SOC_INGEST_TOKEN; else process.env.SOC_INGEST_TOKEN = saved.token
      if (saved.insecure === undefined) delete process.env.SOC_ALLOW_INSECURE_DEV; else process.env.SOC_ALLOW_INSECURE_DEV = saved.insecure
    }
  }
  const req = (token?: string) => ({ headers: { get: (n: string) => (n === 'x-soc-ingest-token' ? token ?? null : null) } })

  test('token configured: right header passes, wrong/missing rejected (length-safe)', () => {
    withEnv({ SOC_INGEST_TOKEN: 'secret-token', SOC_ALLOW_INSECURE_DEV: undefined }, () => {
      expect(ingestAuthOk(req('secret-token')).ok).toBeTrue()
      const wrong = ingestAuthOk(req('wrong-token'))
      expect(wrong.ok).toBeFalse()
      expect(wrong.reason).toBe('bad-token')
      const missing = ingestAuthOk(req(undefined))
      expect(missing.ok).toBeFalse()
      expect(missing.reason).toBe('bad-token') // empty header length-mismatches
    })
  })

  test('token NOT configured: strict mode denies; insecure dev allows with a flag', () => {
    withEnv({ SOC_INGEST_TOKEN: undefined, SOC_ALLOW_INSECURE_DEV: undefined }, () => {
      const r = ingestAuthOk(req('anything'))
      expect(r.ok).toBeFalse()
      expect(r.reason).toBe('no-token-configured')
    })
    withEnv({ SOC_INGEST_TOKEN: undefined, SOC_ALLOW_INSECURE_DEV: '1' }, () => {
      const r = ingestAuthOk(req(undefined))
      expect(r.ok).toBeTrue()
      expect(r.insecureDev).toBeTrue()
    })
  })

  test('insecure flag does NOT bypass a configured token check', () => {
    withEnv({ SOC_INGEST_TOKEN: 'secret-token', SOC_ALLOW_INSECURE_DEV: '1' }, () => {
      expect(ingestAuthOk(req('bad')).ok).toBeFalse()
      expect(ingestAuthOk(req('secret-token')).ok).toBeTrue()
    })
  })
})

describe('v60 P1.2: the engine enforces what the tests prove', () => {
  const src = readFileSync(new URL('../mini-services/soc-engine/index.ts', import.meta.url), 'utf8')

  test('handshake gate verifies tickets and applies the origin allowlist', () => {
    expect(src).toContain('verifyEngineTicket')
    expect(src).toContain('originAllowed')
    expect(src).toContain('SOC_ALLOWED_ORIGINS')
    expect(src).toContain("next(new Error('unauthorized: missing or invalid engine ticket")
  })

  test('boot refuses an open configuration without the insecure-dev flag', () => {
    expect(src).toContain('REFUSING TO START: SOC_INGEST_TOKEN is not set')
    expect(src).toContain('REFUSING TO START: SOC_ENGINE_SECRET is not set')
    expect(src).toContain('process.exit(1)')
    expect(src).toContain('SOC_ALLOW_INSECURE_DEV=1')
  })

  test('control events are role-gated server-side', () => {
    expect(src).toContain("roleAtLeast(role, 'admin')")
    expect(src).toContain("roleAtLeast(role, 'instructor')")
    expect(src).toContain("SOC_ALLOW_DEV_TOOLS")
    expect(src).toContain("'engine:error'")
  })
})

describe('v60 P1.2: the platform issues tickets and wires ingest auth', () => {
  test('engine-ticket route exists and issues via the shared module', () => {
    const src = readFileSync(new URL('../src/app/api/soc/engine-ticket/route.ts', import.meta.url), 'utf8')
    expect(src).toContain('issueEngineTicket')
    expect(src).toContain('SOC_ADMIN_TOKEN')
    expect(src).toContain('SOC_INSTRUCTOR_TOKEN')
    expect(src).toContain("role: EngineRole = 'analyst'")
  })

  test('ingest route uses the extracted auth module (no inline token check)', () => {
    const src = readFileSync(new URL('../src/app/api/soc/ingest/route.ts', import.meta.url), 'utf8')
    expect(src).toContain('ingestAuthOk')
    expect(src).not.toContain('timingSafeEqual')
    expect(src).toContain('no-token-configured')
  })

  test('the client attaches the ticket + sessionId to the handshake', () => {
    const src = readFileSync(new URL('../src/store/soc-client.ts', import.meta.url), 'utf8')
    expect(src).toContain('/api/soc/engine-ticket')
    expect(src).toContain('auth: (cb) => cb({ ticket: cachedTicket')
    expect(src).toContain('getSessionId')
  })
})
