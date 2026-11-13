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
    // v60 P1.1 payload: { alert, grading }. Legacy engines post a bare
    // EngineAlert. Both are accepted; grading must match the alert id.
    const body = (await req.json()) as EngineAlert | { alert?: EngineAlert; grading?: GradingRecord }
    const candidate = body && typeof body === 'object' && 'alert' in body && body.alert?.id
      ? (body as { alert: EngineAlert; grading?: GradingRecord }).alert
      : (body as EngineAlert)
    if (
      !candidate ||
      typeof candidate.id !== 'string' ||
      typeof candidate.title !== 'string' ||
      typeof candidate.type !== 'string' ||   // data quality: type drives playbook/scenario mapping
      typeof candidate.severity !== 'string'
    ) {
      return NextResponse.json({ error: 'invalid alert payload' }, { status: 400 })
    }
    const grading = 'grading' in body && (body as { grading?: GradingRecord }).grading?.alertId === candidate.id
      ? (body as { grading: GradingRecord }).grading
      : undefined
    const { stored } = ingestAlert(candidate, grading)
    return NextResponse.json({ ok: true, stored })
  } catch (e) {
    console.error('[api/soc/ingest]', e)
    return NextResponse.json({ error: 'ingest failed' }, { status: 500 })
  }
}
