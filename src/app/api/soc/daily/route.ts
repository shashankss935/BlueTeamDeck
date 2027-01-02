import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { dailySpec, streakOf, bestStreakOf, shareText, type DailyRunLite } from '@/lib/soc/daily'
import { localDateStr } from '@/lib/soc/insights'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// GET — today's challenge, whether it's done, streak + recent history.
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'daily', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const today = localDateStr()
    const spec = dailySpec(today)
    // NOTE: model DailyRun in prisma/schema.prisma has no userId column (date is @unique),
    // so daily completion history is currently shared at the instance level. Schema left intact.
    const rows = await db.dailyRun.findMany({ orderBy: { date: 'desc' }, take: 60 }).catch(() => [])
    const runs: DailyRunLite[] = rows.map((r) => ({
      date: r.date, pct: r.maxScore ? Math.round((r.score / r.maxScore) * 100) : 0,
      score: r.score, maxScore: r.maxScore, hintsUsed: r.hintsUsed, durationSec: r.durationSec,
      scenarioKey: r.scenarioKey, level: r.level, mode: r.mode, dayNumber: r.dayNumber,
    }))
    const todayRun = runs.find((r) => r.date === today) ?? null
    const streak = streakOf(runs, today)
    return NextResponse.json({
      spec: {
        date: spec.date, dayNumber: spec.dayNumber, key: spec.key, kind: spec.kind,
        title: spec.title, blurb: spec.blurb, level: spec.level, mode: spec.mode, length: spec.length,
      },
      today: todayRun,
      streak,
      best: bestStreakOf(runs),
      history: runs.slice(0, 7),
      share: todayRun ? shareText(spec, todayRun, streak) : null,
    })
  } catch (e) {
    console.error('[api/soc/daily GET]', e)
    return NextResponse.json({ error: 'daily challenge unavailable' }, { status: 500 })
  }
}
