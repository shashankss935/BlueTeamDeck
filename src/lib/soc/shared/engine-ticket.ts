// ============================================================
// v60 P1.2 — engine handshake tickets.
//
// The platform issues short-lived HMAC-signed tickets carrying a
// ROLE; the engine verifies them with the shared SOC_ENGINE_SECRET
// before any socket session is accepted. Pure crypto, no I/O, no
// imports beyond node:crypto — usable from the Next.js platform
// AND the Bun engine (both import this same module).
//
// Minimal identity model (documented in the phase report):
//   admin      — env SOC_ADMIN_TOKEN known to the caller
//   instructor — env SOC_INSTRUCTOR_TOKEN known to the caller
//   analyst    — everyone else (the whole app is a local trainer)
// ============================================================
import { createHmac, timingSafeEqual, randomUUID } from 'crypto'

export type EngineRole = 'analyst' | 'instructor' | 'admin'

export interface TicketPayload {
  role: EngineRole
  /** expiry, epoch ms */
  exp: number
  /** issued at, epoch ms */
  iat: number
  /** opaque session id (client-generated) so per-session state can bind to the ticket */
  sid?: string
}

export const TICKET_TTL_MS = 10 * 60_000

/** v67: the documented insecure-dev fallback secret. BOTH sides must use
 *  this SAME value — the platform's engine-ticket route signs with it when
 *  SOC_ENGINE_SECRET is unset, and the engine verifies against it in
 *  insecure-dev mode. Before v67 the engine verified against '' so every
 *  platform-issued admin/instructor ticket silently failed verification
 *  and degraded to anonymous analyst (role-gated controls never worked
 *  locally). Local development only — never a real deployment. */
export const INSECURE_DEV_SECRET = 'insecure-dev-secret'

function b64url(s: Buffer | string): string {
  return Buffer.from(s).toString('base64url')
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

/** Issue a ticket. Throws when the secret is missing — callers must
 *  refuse to run without one (fail loud, not fake). */
export function issueEngineTicket(secret: string, role: EngineRole, opts?: { ttlMs?: number; sid?: string; now?: number }): string {
  if (!secret) throw new Error('issueEngineTicket: SOC_ENGINE_SECRET is not configured')
  const now = opts?.now ?? Date.now()
  const payload: TicketPayload = { role, iat: now, exp: now + (opts?.ttlMs ?? TICKET_TTL_MS), ...(opts?.sid ? { sid: opts.sid } : {}) }
  const body = b64url(JSON.stringify(payload))
  return `${body}.${sign(body, secret)}`
}

/** Verify a ticket. Returns the payload when valid (signature + expiry),
 *  null otherwise. Length-safe comparison. */
export function verifyEngineTicket(token: string | undefined | null, secret: string, now = Date.now()): TicketPayload | null {
  if (!token || !token.includes('.') || !secret) return null
  const [body, mac] = token.split('.')
  if (!body || !mac) return null
  const want = Buffer.from(sign(body, secret))
  const got = Buffer.from(mac)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TicketPayload
    if (typeof payload.exp !== 'number' || payload.exp < now) return null
    if (payload.role !== 'analyst' && payload.role !== 'instructor' && payload.role !== 'admin') return null
    return payload
  } catch {
    return null
  }
}

/** Role check helpers — the backend enforces, the LLM/client never decides. */
export function roleAtLeast(role: EngineRole | undefined, need: EngineRole): boolean {
  const rank: Record<EngineRole, number> = { analyst: 0, instructor: 1, admin: 2 }
  return rank[role ?? 'analyst'] >= rank[need]
}

/** Random session id helper (the client sends its own; this is a sane default). */
export function newSessionId(): string {
  return randomUUID()
}
