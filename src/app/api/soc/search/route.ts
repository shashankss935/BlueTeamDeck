// v64-E — SEARCH ROUTE: the alert-search backend adapter behind an API.
// SOC_SEARCH_BACKEND=opensearch (with SOC_OPENSEARCH_URL/SOC_OPENSEARCH_INDEX)
// routes the query through OpenSearch; anything else (or an unreachable
// cluster) uses the in-process public-alert filter. The response reports
// which backend served and whether it degraded — the UI can surface that.
import { NextRequest, NextResponse } from 'next/server'
import { searchAlerts, type SearchHit } from '@/lib/soc/search-backend'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

const MAX_LIMIT = 100

export async function POST(req: NextRequest) {
  try {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'search' })
  if (!g.ok) return g.response!
    const body = (g.body ?? {}) as { text?: string; severity?: string; limit?: number }
    const q = {
      text: String(body.text ?? '').slice(0, 200),
      severity: body.severity && ['Critical', 'High', 'Medium', 'Low', 'Info'].includes(body.severity) ? body.severity : undefined,
      limit: Math.min(Math.max(1, Number(body.limit ?? 20)), MAX_LIMIT),
    }

    // the in-process fallback source: the CURRENT public alert projection
    // (same shape the state route ships — grading keys never present here)
    // v209: cold isolates have an empty pool until the feed ticks — derive
    // the window first so search actually sees the live queue.
    try {
      ;(await import('@/lib/soc/serverless-feed')).maybeAutoFeedTick()
    } catch { /* best-effort */ }
    const { getFullState } = await import('@/lib/soc/store')
    const state = await getFullState()
    const alerts: SearchHit[] = (state.alerts as unknown as Array<Record<string, unknown>>).map((a) => ({
      id: String(a.id),
      title: String(a.title ?? ''),
      severity: String(a.severity ?? 'Info'),
      source: String(a.source ?? ''),
      eventKind: a.eventKind ? String(a.eventKind) : undefined,
      createdAt: String(a.createdAt ?? ''),
    }))

    const backend = process.env.SOC_SEARCH_BACKEND === 'opensearch' ? 'opensearch' as const : 'memory' as const
    const r = await searchAlerts(q, alerts, {
      backend,
      url: process.env.SOC_OPENSEARCH_URL,
      index: process.env.SOC_OPENSEARCH_INDEX,
    })
    return NextResponse.json(r)
  } catch (e) {
    console.error('[api/soc/search]', e)
    return NextResponse.json({ error: 'search failed' }, { status: 500 })
  }
}
