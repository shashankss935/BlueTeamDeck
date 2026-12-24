import { NextResponse } from 'next/server'
import { getAlertById } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// Full alert detail (evidence blob included) — fetched on demand by the
// client store when the analyst opens the alert in the triage view.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(_req, { route: 'alert', auth: 'user' })
  if (!g.ok) return g.response!

  const { id } = await params
  try {
    // v209: derive the deterministic alert window FIRST — on a cold
    // isolate the store is empty until the feed ticks, and the id being
    // opened was probably minted by a different (now-recycled) instance.
    // A warm tick is a memoized no-op on the 30 s grid, so hot paths
    // pay nothing for this.
    try {
      ;(await import('@/lib/soc/serverless-feed')).maybeAutoFeedTick()
    } catch { /* best-effort: feed may be disabled on this host */ }
    const alert = await getAlertById(id)
    if (!alert) return NextResponse.json({ error: 'alert not found' }, { status: 404 })
    return NextResponse.json(alert)
  } catch (e) {
    console.error('[api/soc/alert/id]', e)
    return NextResponse.json({ error: 'alert unavailable' }, { status: 500 })
  }
}
