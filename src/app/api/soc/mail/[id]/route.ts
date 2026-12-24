import { NextResponse } from 'next/server'
import { getAlertById } from '@/lib/soc/store'
import { renderMailMessage } from '@/lib/soc/shared/mail-message'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// v80 — the message itself for a mailbox alert: the inbox-style body a
// recipient saw plus the full RFC 5322 raw source. Rendered on demand
// (deterministic per alert id) so the wire-diet mailbox list stays lean.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(_req, { route: 'mail-id', auth: 'user' })
  if (!g.ok) return g.response!

  const { id } = await params
  try {
    const alert = await getAlertById(id)
    if (!alert) return NextResponse.json({ error: 'alert not found' }, { status: 404 })
    const msg = renderMailMessage({
      id: alert.id,
      templateKey: alert.templateKey,
      createdAt: alert.createdAt,
      srcIP: alert.srcIP,
      rawLog: alert.rawLog,
      evidence: alert.evidence,
    })
    if (!msg) return NextResponse.json({ error: 'no email evidence on this alert' }, { status: 404 })
    return NextResponse.json(msg, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[api/soc/mail/id]', e)
    return NextResponse.json({ error: 'mail message unavailable' }, { status: 500 })
  }
}
