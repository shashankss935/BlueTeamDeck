import { NextRequest, NextResponse } from 'next/server'
import { ingestAlert } from '@/lib/soc/store'
import { ingestAuthOk } from '@/lib/soc/ingest-auth'
import type { EngineAlert, GradingRecord } from '@/lib/soc/shared/ids'

export const dynamic = 'force-dynamic'

// v60 P1.2: the ingest token is MANDATORY unless SOC_ALLOW_INSECURE_DEV=1.
// logic lives in ingest-auth (unit-tested); the route only wires HTTP codes.
let warnedInsecure = false

// Detection engine pushes generated alerts here.
// v60 P1.1 payload: { alert, grading } — the platform stores the grading
// record server-side keyed by alert id. A bare EngineAlert (legacy engine
// builds) is still accepted; it simply carries no grading record.
export async function POST(req: NextRequest) {
  const auth = ingestAuthOk(req)
  if (!auth.ok) {
    if (auth.reason === 'no-token-configured') {
      return NextResponse.json({ error: 'ingest disabled: set SOC_INGEST_TOKEN (or SOC_ALLOW_INSECURE_DEV=1 for local dev)' }, { status: 503 })
    }
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  if (auth.insecureDev && !warnedInsecure) {
    warnedInsecure = true
    console.warn('[api/soc/ingest] SOC_INGEST_TOKEN is NOT set — the ingest endpoint is OPEN because SOC_ALLOW_INSECURE_DEV=1. Local development only; never run this shared.')
  }
  try {
    const body = (await req.json()) as { alert?: EngineAlert; grading?: GradingRecord } & EngineAlert
    const alert = (body && typeof body.id === 'string' && typeof body.title === 'string')
      ? (body.alert && typeof body.alert.id === 'string' ? body.alert : body)
      : null
    if (!alert || typeof alert.id !== 'string' || typeof alert.title !== 'string') {
      return NextResponse.json({ error: 'invalid alert payload' }, { status: 400 })
    }
    const grading = body.grading && body.grading.alertId === alert.id ? body.grading : undefined
    const { stored } = ingestAlert(alert, grading)
    return NextResponse.json({ ok: true, stored })
  } catch (e) {
    console.error('[api/soc/ingest]', e)
    return NextResponse.json({ error: 'ingest failed' }, { status: 500 })
  }
}
