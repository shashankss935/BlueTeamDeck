// v60 P1.2 — the platform issues short-lived engine tickets.
// Minimal identity: admin/instructor require knowing the corresponding env
// token; everyone else gets the analyst role (this app is a local trainer —
// the assumption is documented in the phase report).
import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { issueEngineTicket, INSECURE_DEV_SECRET, type EngineRole } from '@/lib/soc/shared/engine-ticket'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

function tokenEq(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function devSecret(): string {
  if (process.env.SOC_ENGINE_SECRET) return process.env.SOC_ENGINE_SECRET
  // v211.1 PRODUCTION HARDENING: a production host without
  // SOC_ENGINE_SECRET refuses to issue tickets instead of silently
  // issuing them under the publicly-known insecure-dev constant —
  // the .env.example contract says the secret is mandatory in
  // production, and the code now enforces it (the anonymous-analyst
  // dev flow keeps working in local development only).
  if (process.env.NODE_ENV === 'production') {
    throw new ProdTicketRefusal()
  }
  console.warn('[api/soc/engine-ticket] SOC_ENGINE_SECRET is not set — issuing tickets under the insecure-dev fallback secret. Set SOC_ENGINE_SECRET (and drop SOC_ALLOW_INSECURE_DEV) for anything shared.')
  // v67: shared constant (src/lib/soc/shared/engine-ticket.ts) — the engine
  // verifies insecure-dev tickets against the SAME value; the literal used
  // to live independently on both sides (the engine's side differed, which
  // made every locally-issued ticket unverifiable).
  return INSECURE_DEV_SECRET
}

class ProdTicketRefusal extends Error {
  constructor() {
    super('engine tickets disabled: set SOC_ENGINE_SECRET')
    this.name = 'ProdTicketRefusal'
  }
}

export async function POST(req: NextRequest) {
  try {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'engine-ticket' })
  if (!g.ok) return g.response!
    const body = (g.body ?? {}) as { adminToken?: string; instructorToken?: string; sessionId?: string }
    let role: EngineRole = 'analyst'
    if (tokenEq(body.adminToken, process.env.SOC_ADMIN_TOKEN)) role = 'admin'
    else if (tokenEq(body.instructorToken, process.env.SOC_INSTRUCTOR_TOKEN)) role = 'instructor'
    const ticket = issueEngineTicket(devSecret(), role, { sid: body.sessionId })
    return NextResponse.json({ ticket, role, expiresInMs: 10 * 60_000 })
  } catch (e) {
    if (e instanceof ProdTicketRefusal) {
      return NextResponse.json({ error: 'engine tickets disabled: set SOC_ENGINE_SECRET (mandatory in production)' }, { status: 503 })
    }
    console.error('[api/soc/engine-ticket]', e)
    return NextResponse.json({ error: 'ticket issuance failed' }, { status: 500 })
  }
}
