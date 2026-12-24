import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { resolveGuideMode, GUIDE_MODE_HEADER, GUIDE_MODE_SPECS, HINT_PRICE, type GuideMode } from '@/lib/soc/shared/guide-modes'
import {
  getAlertRaw, getAlertById, guideStageVisited, guideHint, guideSubmitCheck, guideReveal,
} from '@/lib/soc/store'
import { redactAlert } from '@/lib/soc/store'
import { buildGuideClient } from '@/lib/soc/shared/guide-script'

export const dynamic = 'force-dynamic'

/**
 * v215 BATCH 2 (B4) — the GuideScript endpoints. The ONLY wire to guide
 * material:
 *   GET  ?alertId=…            → the CLIENT half (verdict-safe by
 *                                construction) + mode pricing + usage.
 *   POST { kind: 'stage' | 'hint' | 'submit-check' | 'reveal', … }
 *                                → the event handlers; reveal is the one
 *                                path the SERVER half ever takes out of
 *                                the box (Learn/Guided surrender only).
 * The store reads mode from x-btd-guide-mode / ?guideMode on every call
 * (rule 8: stateless requests carry the lane).
 */

function modeOf(req: NextRequest): GuideMode {
  const url = req.nextUrl
  return resolveGuideMode(url.searchParams.get('guideMode') ?? req.headers.get(GUIDE_MODE_HEADER))
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'guide', limit: 120, windowMs: 60_000 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const alertId = req.nextUrl.searchParams.get('alertId')
  if (!alertId) return NextResponse.json({ error: 'alertId required' }, { status: 400 })
  try {
    const a = await getAlertById(alertId)
    if (!a) return NextResponse.json({ error: 'alert not found' }, { status: 404 })
    const mode = modeOf(req)
    if (mode === 'solo') {
      return NextResponse.json({
        ok: true,
        mode,
        pricing: { hints: false, pricedLadder: false, h1: 0, h2: 0, h3: 0, revealAllowed: false, xpMultiplier: GUIDE_MODE_SPECS.solo.xpMultiplier },
        usage: a.guide ?? null,
        debrief: a.classification ? (a.guideDebrief ?? null) : null,
        script: null,
      })
    }
    const raw = getAlertRaw(alertId)!
    const client = buildGuideClient(raw as never, mode)
    return NextResponse.json({
      ok: true,
      mode,
      pricing: {
        hints: GUIDE_MODE_SPECS[mode].hints,
        pricedLadder: GUIDE_MODE_SPECS[mode].pricedLadder,
        h1: GUIDE_MODE_SPECS[mode].pricedLadder ? -HINT_PRICE[1] : 0,
        h2: GUIDE_MODE_SPECS[mode].pricedLadder ? -HINT_PRICE[2] : 0,
        h3: GUIDE_MODE_SPECS[mode].pricedLadder ? -HINT_PRICE[3] : 0,
        revealAllowed: GUIDE_MODE_SPECS[mode].revealAllowed,
        xpMultiplier: GUIDE_MODE_SPECS[mode].xpMultiplier,
      },
      usage: a.guide ?? null,
      // post-verdict: the debrief rides the alert (classified alerts only)
      debrief: a.guideDebrief ?? null,
      script: client,
    })
  } catch (e) {
    console.error('[api/soc/guide]', e)
    return NextResponse.json({ error: 'guide unavailable' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const g = await guard(req, { route: 'guide', limit: 120, windowMs: 60_000 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const body = (g.body ?? {}) as {
    alertId?: string
    kind?: 'stage' | 'hint' | 'submit-check' | 'reveal'
    stage?: number
    rung?: 1 | 2 | 3
    discriminatingEvidence?: string
    confidence?: number | null
  }
  const mode = modeOf(req)
  if (mode === 'solo' && (body.kind === 'hint' || body.kind === 'reveal')) {
    return NextResponse.json({ ok: false, error: 'guide is off in solo mode' }, { status: 403 })
  }
  try {
    if (!body.alertId) return NextResponse.json({ error: 'alertId required' }, { status: 400 })
    const out = (() => {
      switch (body.kind) {
        case 'stage': {
          const stage = Math.max(1, Math.min(8, Number(body.stage ?? 1)))
          return guideStageVisited(body.alertId, stage, mode)
        }
        case 'hint': {
          const rung: 1 | 2 | 3 = body.rung === 2 || body.rung === 3 ? body.rung : 1
          const stage = Math.max(1, Math.min(8, Number(body.stage ?? 1)))
          return guideHint(body.alertId, stage, rung, mode)
        }
        case 'submit-check': {
          return guideSubmitCheck(body.alertId, String(body.discriminatingEvidence ?? ''), typeof body.confidence === 'number' ? body.confidence : null, mode)
        }
        case 'reveal': {
          return guideReveal(body.alertId, mode)
        }
        default:
          return null
      }
    })()
    if (!out) return NextResponse.json({ error: 'unknown kind' }, { status: 400 })
    const holder = out as unknown as { alert?: unknown }
    if (holder.alert) {
      holder.alert = redactAlert(holder.alert as Parameters<typeof redactAlert>[0])
    }
    return NextResponse.json(out)
  } catch (e) {
    console.error('[api/soc/guide POST]', e)
    return NextResponse.json({ error: 'guide action failed' }, { status: 500 })
  }
}
