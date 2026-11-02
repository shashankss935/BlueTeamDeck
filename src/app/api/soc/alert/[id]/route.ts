import { NextResponse } from 'next/server'
import { getAlertById } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

// Full alert detail (evidence blob included) — fetched on demand by the
// client store when the analyst opens the alert in the triage view.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const alert = await getAlertById(id)
    if (!alert) return NextResponse.json({ error: 'alert not found' }, { status: 404 })
    return NextResponse.json(alert)
  } catch (e) {
    console.error('[api/soc/alert/id]', e)
    return NextResponse.json({ error: 'alert unavailable' }, { status: 500 })
  }
}
