// ============================================================
// BlueTeamDeck SOC Simulator — v125: skills leaderboard API
// GET /api/soc/leaderboard → the ranked board (your real row +
// the calibration cohort) + per-skill you-vs-next-rung cells.
// Read-only scrape of the graded record — no secrets, no
// grading material. Degrades to zeros if optional tables are
// missing (same class contract as /api/soc/metrics).
// ============================================================

import { NextResponse } from 'next/server'
import { leaderboard } from '@/lib/soc/leaderboard'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'leaderboard', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    return NextResponse.json({ ok: true, board: await leaderboard(g.actor?.id) })
  } catch (e) {
    console.error('[api/soc/leaderboard GET]', e)
    return NextResponse.json({ ok: false, message: 'leaderboard unavailable' }, { status: 500 })
  }
}
