// v60 P1.1 — catalogue metadata endpoint. Replaces the client-side
// ALERT_TEMPLATES import that bundled the whole template catalogue
// (ground truths included) into browser JS. No ground-truth field here.
import { NextResponse } from 'next/server'
import { catalogueSummary } from '@/lib/soc/catalogue'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'catalogue', auth: 'user' })
  if (!g.ok) return g.response!

  return NextResponse.json(catalogueSummary())
}
