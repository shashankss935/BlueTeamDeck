// ============================================================
// tests/interview-room-delete-owner.test.ts
// AUDIT 2026-12-31 (MUST 8) — the interview room DELETE handler must
// only tear down a session the signed-in caller OWNS.
//   • owner can abort their own room
//   • another signed-in account gets 403 and the room survives
//   • a signed-out caller gets 401 (auth wall)
// Regression for the lost commit eedda900 (pushed after PR #5's
// squash head, so it never reached main).
// ============================================================
import { describe, expect, test, beforeEach } from 'bun:test'
import { NextRequest } from 'next/server'
import { resetThrottlesForTests } from '../src/lib/soc/shared/rate-limit'
import { DELETE, POST } from '../src/app/api/soc/interview/room/route'
import { TEST_COOKIE, ADMIN_COOKIE } from './authed'

const BASE = 'http://localhost:3000/api/soc/interview/room'

function req(method: 'POST' | 'DELETE', url: string, cookie: string | null, body?: unknown): NextRequest {
  const headers: Record<string, string> = {}
  if (cookie) headers.cookie = cookie
  let init: RequestInit = { method, headers }
  if (body !== undefined) {
    headers['content-type'] = 'application/json'
    init = { ...init, body: JSON.stringify(body) }
  }
  return new NextRequest(BASE + url, init) as NextRequest
}

async function startRoom(cookie: string): Promise<string> {
  const res = await POST(req('POST', '', cookie, { type: 'start', level: 'L1', length: 'quick' }))
  expect(res.status).toBe(200)
  const j = (await res.json()) as { ok?: boolean; session?: { id?: string } }
  expect(j.ok).toBe(true)
  return j.session?.id ?? ''
}

describe('AUDIT 2026-12-31 MUST 8 — interview room DELETE ownership', () => {
  beforeEach(() => resetThrottlesForTests())

  test('another account cannot abort my room (403, room survives), the owner can', async () => {
    const id = await startRoom(TEST_COOKIE)
    expect(id.length).toBeGreaterThan(4)

    // a DIFFERENT signed-in account (the admin fixture) tries to abort it
    const otherAccount = await DELETE(req('DELETE', `?session=${encodeURIComponent(id)}`, ADMIN_COOKIE))
    expect(otherAccount.status).toBe(403)
    const body = (await otherAccount.json()) as { ok?: boolean; message?: string }
    expect(body.ok).toBe(false)
    expect(body.message).toContain('another account')

    // the room must still be alive for its owner: the owner can still use it
    const probe = await POST(req('POST', '', TEST_COOKIE, { type: 'skip', sessionId: id, questionId: 'nope' }))
    expect(probe.status).not.toBe(404)

    // the owner aborts it — 200
    const mine = await DELETE(req('DELETE', `?session=${encodeURIComponent(id)}`, TEST_COOKIE))
    expect(mine.status).toBe(200)
    expect(((await mine.json()) as { ok?: boolean }).ok).toBe(true)
  })

  test('signed-out DELETE is refused by the auth wall (401)', async () => {
    const res = await DELETE(req('DELETE', '?session=VR-DOES-NOT-MATTER', null))
    expect(res.status).toBe(401)
  })
})
