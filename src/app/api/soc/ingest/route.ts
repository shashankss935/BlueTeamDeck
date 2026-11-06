import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { ingestAlert } from '@/lib/soc/store'
import type { EngineAlert } from '@/lib/soc/shared/ids'

export const dynamic = 'force-dynamic'

/**
 * R3 (2026-11-06): the ingest endpoint is the one write path that mints
 * platform alerts from outside the app, so it spoofs the training
 * environment when left anonymous. When SOC_INGEST_TOKEN is set (any
 * deployment), requests must carry the same value in the
 * `x-soc-ingest-token` header. Unset → local dev stays open so the
 * simulator engine keeps working with zero configuration.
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
export async function POST(req: NextRequest) {
  if (!tokenOk(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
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
