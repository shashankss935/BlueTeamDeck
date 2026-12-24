// ============================================================
// v211.1 — engine-ticket production hardening tests (bun:test).
//
// The .env.example contract makes SOC_ENGINE_SECRET mandatory in
// production. The route used to fall back to the publicly-known
// INSECURE_DEV_SECRET whenever the env var was missing — including
// on production deployments. Now:
//   • production + secret unset  → 503 refusal, never a ticket
//   • development + unset       → insecure-dev ticket (local flow kept)
//   • production + secret set   → ticket (the mandatory-config path)
// ============================================================
import { describe, expect, test } from 'bun:test'
import { NextRequest } from 'next/server'
import { POST } from '../src/app/api/soc/engine-ticket/route'
import { TEST_COOKIE } from './authed'

const BASE = 'http://localhost:3000/api/soc/engine-ticket'
const req = () =>
  new NextRequest(BASE, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: TEST_COOKIE },
    body: '{}',
  }) as NextRequest

describe('v211.1: engine-ticket refuses the insecure-dev fallback in production', () => {
  test('production + no SOC_ENGINE_SECRET → 503 with actionable guidance, never an insecure-dev ticket', async () => {
    delete process.env.SOC_ENGINE_SECRET
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const res = await POST(req())
      expect(res.status).toBe(503)
      const json = (await res.json()) as { error?: string }
      expect(json.error).toContain('SOC_ENGINE_SECRET')
    } finally {
      process.env.NODE_ENV = prev
    }
  })

  test('development + no SOC_ENGINE_SECRET → insecure-dev ticket still issued (the documented local flow)', async () => {
    delete process.env.SOC_ENGINE_SECRET
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'development'
    try {
      const res = await POST(req())
      expect(res.status).toBe(200)
      const json = (await res.json()) as { ticket?: string; role?: string }
      expect(json.ticket).toBeTruthy()
      expect(json.role).toBe('analyst')
    } finally {
      process.env.NODE_ENV = prev
    }
  })

  test('production + SOC_ENGINE_SECRET set → ticket issued (the mandatory-config path)', async () => {
    process.env.SOC_ENGINE_SECRET = 'prod-secret-abc123'
    const prev = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const res = await POST(req())
      expect(res.status).toBe(200)
      const json = (await res.json()) as { ticket?: string; role?: string }
      expect(json.ticket).toBeTruthy()
      expect(json.role).toBe('analyst')
    } finally {
      process.env.NODE_ENV = prev
      delete process.env.SOC_ENGINE_SECRET
    }
  })
})
