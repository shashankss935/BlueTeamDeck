import { NextRequest, NextResponse } from 'next/server'
import type { TrainingSelection, AnalystLevel, LearningMode, ScenarioLength } from '@/lib/soc/training/types'
import {
  startScenario, startFromAlert, getScenarioState, decide, requestHint,
  completeScenario, abandonScenario, scenarioCatalog, history, readiness, recommendNext, skillProfile,
} from '@/lib/soc/training/engine'

export const dynamic = 'force-dynamic'

type Body =
  | { type: 'start'; selection: TrainingSelection }
  | { type: 'start-alert'; alertId: string; level: AnalystLevel; mode?: LearningMode; difficulty?: TrainingSelection['difficulty']; length?: ScenarioLength }
  | { type: 'decide'; decisionId: string; answer: unknown }
  | { type: 'hint'; decisionId: string }
  | { type: 'complete' }
  | { type: 'abandon' }

// GET ?view=state|catalog|history|readiness|recommend
export async function GET(req: NextRequest) {
  const view = req.nextUrl.searchParams.get('view') ?? 'state'
  try {
    switch (view) {
      case 'state': return NextResponse.json(getScenarioState())
      case 'catalog': return NextResponse.json({ catalog: scenarioCatalog() })
      case 'history': return NextResponse.json({ history: await history() })
      case 'profile': return NextResponse.json(await skillProfile())
      case 'readiness': return NextResponse.json({ readiness: await readiness() })
      case 'recommend': return NextResponse.json({ recommendations: await recommendNext() })
      default: return NextResponse.json({ error: 'unknown view' }, { status: 400 })
    }
  } catch (e) {
    console.error('[api/soc/training GET]', e)
    return NextResponse.json({ error: 'training data unavailable' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })
  }
  try {
    switch (body.type) {
      case 'start': {
        if (!body.selection?.level || !body.selection?.mode) {
          return NextResponse.json({ ok: false, message: 'level and mode are required' }, { status: 400 })
        }
        const r = startScenario(body.selection)
        return NextResponse.json({ ok: true, instance: r.instance, decisions: r.decisions })
      }
      case 'start-alert': {
        const r = startFromAlert(
          body.alertId,
          body.level ?? 'L1',
          body.mode ?? 'guided',
          body.difficulty, // undefined → per-tier default (L1 standard / L2 intermediate / L3 advanced)
          body.length ?? 'standard',
        )
        return NextResponse.json({ ok: true, instance: r.instance, decisions: r.decisions })
      }
      case 'decide': {
        const r = decide(body.decisionId, body.answer)
        const state = getScenarioState()
        const allAnswered = state?.instance.decisions.every((d) => d.answered) ?? false
        return NextResponse.json({ ...r, allAnswered })
      }
      case 'hint': return NextResponse.json(requestHint(body.decisionId))
      case 'complete': return NextResponse.json(await completeScenario())
      case 'abandon': return NextResponse.json(abandonScenario())
      default: return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
    }
  } catch (e) {
    console.error('[api/soc/training POST]', e)
    const msg = e instanceof Error ? e.message : 'action failed'
    return NextResponse.json({ ok: false, message: msg }, { status: 500 })
  }
}
