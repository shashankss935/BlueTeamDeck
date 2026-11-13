// v60 P1.1 — catalogue metadata endpoint. Replaces the client-side
// ALERT_TEMPLATES import that bundled the whole template catalogue
// (ground truths included) into browser JS. No ground-truth field here.
import { NextResponse } from 'next/server'
import { catalogueSummary } from '@/lib/soc/catalogue'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json(catalogueSummary())
}
