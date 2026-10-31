import { NextRequest, NextResponse } from 'next/server'
import { ingestAlert } from '@/lib/soc/store'
import type { EngineAlert } from '@/lib/soc/shared/ids'

export const dynamic = 'force-dynamic'

// Detection engine pushes generated alerts here.
export async function POST(req: NextRequest) {
  try {
    const alert = (await req.json()) as EngineAlert
    if (!alert || typeof alert.id !== 'string' || typeof alert.title !== 'string') {
      return NextResponse.json({ error: 'invalid alert payload' }, { status: 400 })
    }
    const { stored } = ingestAlert(alert)
    return NextResponse.json({ ok: true, stored })
  } catch (e) {
    console.error('[api/soc/ingest]', e)
    return NextResponse.json({ error: 'ingest failed' }, { status: 500 })
  }
}
