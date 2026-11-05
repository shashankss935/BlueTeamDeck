import { NextResponse } from 'next/server'
import { runWorldWatch } from '@/lib/soc/world-watch'
import { getWorldWatchReports } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// GET — radar scan history (newest first)
export async function GET() {
  try {
    return NextResponse.json({ reports: getWorldWatchReports() })
  } catch (e) {
    console.error('[api/soc/world-watch GET]', e)
    return NextResponse.json({ error: 'failed to load radar history' }, { status: 500 })
  }
}

// POST — run one live scan: web search → AI analysis → inject alerts →
// update incidents → store the report. mode: 'quick' (4 queries / 2 findings)
// or 'deep' (7 queries / 3 findings).
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { mode?: 'quick' | 'deep' }
    const mode = body.mode === 'deep' ? 'deep' : 'quick'
    const report = await runWorldWatch(mode)
    return NextResponse.json({ report })
  } catch (e) {
    console.error('[api/soc/world-watch POST]', e)
    return NextResponse.json({ error: 'radar scan failed' }, { status: 500 })
  }
}
