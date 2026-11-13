import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { ingestAlert } from '@/lib/soc/store'
import type { EngineAlert, GradingRecord } from '@/lib/soc/shared/ids'

export const dynamic = 'force-dynamic'

/**
 * R3 (2026-11-06): the ingest endpoint is the one write path that mints
 * platform alerts from outside the app, so it spoofs the training
 * environment when left anonymous. When SOC_INGEST_TOKEN is set (any
 * deployment), requests must carry the same value in the
 * `x-soc-ingest-token` header. Unset → local dev stays open so the
 * simulator engine keeps working with zero configuration.
 * v60 P1.2 (pending): the token becomes mandatory unless
 * SOC_ALLOW_INSECURE_DEV=1 — landed in the auth commit.
 */
function tokenOk(req: NextRequest): boolean {
  const want = process.env.SOC_INGEST_TOKEN
  if (!want) return true
  const got = req.headers.get('x-soc-ingest-token') ?? ''
  const a = Buffer.from(got)
  const b = Buffer.from(want)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

// Detection engine pushes generated alerts here.
// v60 P1.1 payload: { alert, grading } — the platform stores the grading
// record server-side keyed by alert id. A bare EngineAlert (legacy engine
// builds) is still accepted; it simply carries no grading record.
export async function POST(req: NextRequest) {
  if (!tokenOk(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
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
