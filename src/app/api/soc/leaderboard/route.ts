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

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json({ ok: true, board: await leaderboard() })
  } catch (e) {
    console.error('[api/soc/leaderboard GET]', e)
    return NextResponse.json({ ok: false, message: 'leaderboard unavailable' }, { status: 500 })
  }
}
