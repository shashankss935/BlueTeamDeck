import { NextResponse } from 'next/server'
import { getFullState } from '@/lib/soc/store'
import { buildAfterActionReport } from '@/lib/soc/after-action'
import { levelFor } from '@/lib/soc/academy'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// After-Action Report — built server-side from the FULL store (the client
// only holds the newest 100 wire-diet alerts; the report must cover every
// alert the shift faced).
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'aar', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const s = await getFullState()
    const report = buildAfterActionReport({
      alerts: s.alerts,
      incidents: s.incidents,
      progress: s.progress,
      shift: s.shift,
      metrics: s.metrics,
      rankName: levelFor(s.progress.xp).name,
    })
    return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[api/soc/aar]', e)
    return NextResponse.json({ error: 'report unavailable' }, { status: 500 })
  }
}
