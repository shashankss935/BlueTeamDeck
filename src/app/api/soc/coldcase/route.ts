import { NextRequest, NextResponse } from 'next/server'
import { listColdCases, reopenColdCase } from '@/lib/soc/coldcase'
import { ingestAlert } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// GET — the archive (safe projection only; snapshots stay server-side).
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'coldcase' })
  if (!g.ok) return g.response!
  try {
    return NextResponse.json({ cases: await listColdCases() })
  } catch (e) {
    console.error('[api/soc/coldcase GET]', e)
    return NextResponse.json({ error: 'cold case archive unavailable' }, { status: 500 })
  }
}

// POST — reopen a case: fresh copy re-enters the live queue with new intel.
export async function POST(req: NextRequest) {
  try {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'coldcase' })
  if (!g.ok) return g.response!
    const body = g.body as { type: 'reopen'; id: string }
    if (body?.type !== 'reopen' || !body.id) {
      return NextResponse.json({ ok: false, message: 'type and id are required' }, { status: 400 })
    }
    const r = await reopenColdCase(body.id, ingestAlert)
    if (!r.ok) {
      const status = /not found/i.test(r.message) ? 404
        : /already (open|resolved)/i.test(r.message) ? 409
        : /corrupted|re-ingest/i.test(r.message) ? 422
        : 400
      return NextResponse.json(r, { status })
    }
    return NextResponse.json(r)
  } catch (e) {
    console.error('[api/soc/coldcase POST]', e)
    return NextResponse.json({ ok: false, message: 'reopen failed' }, { status: 500 })
  }
}
