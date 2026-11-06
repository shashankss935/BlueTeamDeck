// ============================================================
// CyberRange SOC — ingest auth contract tests (bun:test)
// R3 (2026-11-06): when SOC_INGEST_TOKEN is set, POST /api/soc/ingest
// must reject requests without a matching x-soc-ingest-token header
// (401) and accept the detection engine's push when the header
// matches. Unset token = local dev, endpoint stays open.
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

  test('token unset → endpoint stays open for local dev', async () => {
    delete process.env.SOC_INGEST_TOKEN
    const res = await POST(post(makeAlert()))
    expect(res.status).toBe(200)
    const json = await res.json() as { ok?: boolean }
    expect(json.ok).toBe(true)
  })
})
