// ============================================================
// CyberRange SOC — ingest auth contract tests (bun:test)
// R3 (2026-11-06) + v60 P1.2: when SOC_INGEST_TOKEN is set, POST
// /api/soc/ingest must reject requests without a matching
// x-soc-ingest-token header (401) and accept the detection engine's
// push when the header matches. Unset token = CLOSED by default now;
// only SOC_ALLOW_INSECURE_DEV=1 re-opens local development (503 with
// an actionable message otherwise).
// Run: bun test tests/
// ============================================================
import { describe, expect, test, beforeAll, afterAll } from 'bun:test'
import { NextRequest } from 'next/server'
import { POST } from '../src/app/api/soc/ingest/route'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'

const BASE = 'http://localhost:3000/api/soc/ingest'

function makeAlert() {
  const t = ALERT_TEMPLATES.find((x) => x.key === 'port-scan')!
  return buildAlert(t)
}

function post(alert: unknown, token?: string): NextRequest {
  return new NextRequest(BASE, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token !== undefined ? { 'x-soc-ingest-token': token } : {}),
    },
    body: JSON.stringify(alert),
  }) as NextRequest
}

describe('R3: ingest token gate', () => {
  beforeAll(() => { process.env.SOC_INGEST_TOKEN = 'test-token-123' })
  afterAll(() => { delete process.env.SOC_INGEST_TOKEN })

  test('token set + no header → 401', async () => {
    const res = await POST(post(makeAlert()))
    expect(res.status).toBe(401)
    const json = await res.json() as { error?: string }
    expect(json.error).toBe('unauthorized')
  })

  test('token set + wrong header → 401', async () => {
    const res = await POST(post(makeAlert(), 'wrong-token'))
    expect(res.status).toBe(401)
  })

  test('token set + matching header → 200 ok', async () => {
    const res = await POST(post(makeAlert(), 'test-token-123'))
    expect(res.status).toBe(200)
    const json = await res.json() as { ok?: boolean; stored?: unknown }
    expect(json.ok).toBe(true)
  })

  test('invalid payload with valid token → 400 (auth checked first, then shape)', async () => {
    const res = await POST(post({ nope: true }, 'test-token-123'))
    expect(res.status).toBe(400)
  })

  test('v60 P1.2: token unset → 503 with an actionable message (dev must opt in)', async () => {
    delete process.env.SOC_INGEST_TOKEN
    delete process.env.SOC_ALLOW_INSECURE_DEV
    const res = await POST(post(makeAlert()))
    expect(res.status).toBe(503)
    const json = await res.json() as { error?: string }
    expect(json.error).toContain('SOC_INGEST_TOKEN')
    expect(json.error).toContain('SOC_ALLOW_INSECURE_DEV')
  })

  test('v60 P1.2: token unset + SOC_ALLOW_INSECURE_DEV=1 → open with a loud warning', async () => {
    delete process.env.SOC_INGEST_TOKEN
    process.env.SOC_ALLOW_INSECURE_DEV = '1'
    const res = await POST(post(makeAlert()))
    expect(res.status).toBe(200)
    const json = await res.json() as { ok?: boolean }
    expect(json.ok).toBe(true)
    delete process.env.SOC_ALLOW_INSECURE_DEV
  })

  test('v60 P1.2: insecure flag never bypasses a configured token', async () => {
    process.env.SOC_INGEST_TOKEN = 'test-token-123'
    process.env.SOC_ALLOW_INSECURE_DEV = '1'
    const res = await POST(post(makeAlert(), 'nope'))
    expect(res.status).toBe(401)
    delete process.env.SOC_ALLOW_INSECURE_DEV
  })

  test('v211.1: SOC_ALLOW_INSECURE_DEV=1 does NOT open ingest when NODE_ENV=production', async () => {
    // the documented contract: the escape hatch is LOCAL DEV ONLY —
    // a stray flag on the public deployment must never re-open ingest
    delete process.env.SOC_INGEST_TOKEN
    process.env.SOC_ALLOW_INSECURE_DEV = '1'
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const res = await POST(post(makeAlert()))
      expect(res.status).toBe(503)
      const json = await res.json() as { error?: string }
      expect(json.error).toContain('SOC_INGEST_TOKEN')
    } finally {
      process.env.NODE_ENV = prev
      delete process.env.SOC_ALLOW_INSECURE_DEV
    }
  })
})
