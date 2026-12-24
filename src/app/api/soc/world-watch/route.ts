import { NextResponse } from 'next/server'
import { runWorldWatch } from '@/lib/soc/world-watch'
import { getWorldWatchReports } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// GET — radar scan history (newest first)
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'world-watch' })
  if (!g.ok) return g.response!
  try {
    return NextResponse.json({ reports: getWorldWatchReports() })
  } catch (e) {
    console.error('[api/soc/world-watch GET]', e)
    return NextResponse.json({ error: 'failed to load radar history' }, { status: 500 })
  }
}

// POST — run one live scan: web search → AI analysis → inject alerts →
// update incidents → store the report. mode: 'quick' (4 queries / 2 findings)
// or 'deep' (7 queries / 3 findings).
// v199 U2: guarded — the most expensive unauthenticated route on the
// platform (web search + AI + engine inject, maxDuration 60) gets the
// per-IP throttle + body cap. 4 scans/min is far above human cadence.
export async function POST(req: Request) {
  try {
    const g = await guard(req, {
      route: 'world-watch',
      limit: 4,
      windowMs: 60_000,
      auth: 'admin', // v223: world-watch controls are ADMIN-grade
      fields: { mode: { kind: 'string', max: 10, optional: true } },
    })
    if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
    const body = (g.body ?? {}) as { mode?: 'quick' | 'deep' }
    const mode = body.mode === 'deep' ? 'deep' : 'quick'
    const report = await runWorldWatch(mode)
    return NextResponse.json({ report })
  } catch (e) {
    console.error('[api/soc/world-watch POST]', e)
    return NextResponse.json({ error: 'radar scan failed' }, { status: 500 })
  }
}
