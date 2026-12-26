import { NextRequest, NextResponse } from 'next/server'
import { userForRequest } from '@/lib/soc/auth'
import { guard } from '@/lib/soc/request-guard'
import {
  executeTransition, TRANSITIONS, canTransition, loadHandover, saveHandover,
  resolveHandoverItem, outOfBandOutcome, assessContainmentImpact,
  containmentCompleteness, buildExpertDiff,
  type WfStatus,
} from '@/lib/soc/workflow/engine'
import { drawBundle } from '@/lib/soc/events/engine'

export const dynamic = 'force-dynamic'

// ============================================================
// 50x-upgrade (Part 3) — the workflow route: transitions, handover,
// verification, impact. Account-scoped; optimistic locking; the
// bundle the validator checks is regenerated server-side from the
// SAME seed family the alert was drawn from (never client-supplied
// truth).
// ============================================================

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'workflow', auth: 'user' })
  if (!g.ok) return g.response!
  const who = await userForRequest(req)
  if (!who) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  try {
    const url = new URL(req.url)
    const view = url.searchParams.get('view') ?? 'matrix'
    if (view === 'matrix') {
      return NextResponse.json({
        ok: true,
        transitions: TRANSITIONS.map((t) => ({ from: t.from, to: t.to, via: t.via, requires: t.requires ?? null })),
      })
    }
    if (view === 'handover') {
      return NextResponse.json({ ok: true, handover: await loadHandover(who.id) })
    }
    return NextResponse.json({ ok: false, message: 'use ?view=matrix or handover' }, { status: 400 })
  } catch (e) {
    console.error('[api/soc/workflow GET]', e)
    return NextResponse.json({ ok: false, message: 'workflow unavailable' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const g = await guard(req, { route: 'workflow', auth: 'user' })
  if (!g.ok) return g.response!
  const who = await userForRequest(req)
  if (!who) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  try {
    const body = (await req.json()) as Record<string, unknown>
    const op = typeof body.op === 'string' ? body.op : ''

    if (op === 'transition') {
      const alertId = typeof body.alertId === 'string' ? body.alertId : ''
      const via = typeof body.via === 'string' ? body.via : ''
      if (!alertId || !via) return NextResponse.json({ ok: false, message: 'alertId + via required' }, { status: 400 })
      // the validator needs the alert's Part 2 bundle: regenerate it
      // server-side (deterministic seed — never trust client payload)
      let payload = (body.payload ?? {}) as Record<string, unknown>
      if (via === 'raise') {
        const family = typeof body.family === 'string' ? body.family : 'session-token-replay'
        const seed = typeof body.seed === 'number' ? body.seed : 7
        const band = typeof body.band === 'string' && ['L1', 'L2', 'L3'].includes(body.band) ? body.band : 'L2'
        const bundle = drawBundle(family, seed, band as 'L1' | 'L2' | 'L3')
        if (bundle) payload = { ...payload, bundle: { events: bundle.fullChain, context: bundle.context } }
      }
      const r = await executeTransition({
        userId: who.id, alertId, via,
        expectedVersion: typeof body.expectedVersion === 'number' ? body.expectedVersion : undefined,
        payload,
        severity: typeof body.severity === 'string' ? body.severity : undefined,
      })
      const status = r.code === 'FORBIDDEN' ? 403
        : r.ok ? 200
        : r.code === 'RETURNED_BY_L2' || r.code === 'QA_RETURNED' ? 200 // honest outcomes, not errors
        : r.code === 'STALE_VERSION' ? 409 : 400
      return NextResponse.json(r, { status, headers: { 'Cache-Control': 'no-store' } })
    }

    if (op === 'can-transition') {
      const from = (typeof body.from === 'string' ? body.from : 'NEW') as WfStatus
      const via = typeof body.via === 'string' ? body.via : ''
      const r = canTransition(from, via, body.payload as Record<string, unknown> | undefined)
      return NextResponse.json({ ok: r.ok, code: r.code })
    }

    if (op === 'handover-save') {
      const ok = await saveHandover(who.id, body.payload as never)
      return NextResponse.json({ ok })
    }
    if (op === 'handover-resolve') {
      const alertId = typeof body.alertId === 'string' ? body.alertId : ''
      const resolution = body.resolution as 'accept' | 'question' | 'return'
      const h = await resolveHandoverItem(who.id, alertId, resolution)
      return NextResponse.json({ ok: !!h, handover: h })
    }

    if (op === 'oob-verify') {
      const alertId = typeof body.alertId === 'string' ? body.alertId : ''
      const channel = body.channel as 'user' | 'manager' | 'it'
      const subject = typeof body.subject === 'string' ? body.subject : ''
      if (!alertId || !['user', 'manager', 'it'].includes(channel)) {
        return NextResponse.json({ ok: false, message: 'alertId + channel(user|manager|it) required' }, { status: 400 })
      }
      return NextResponse.json({ ok: true, outcome: outOfBandOutcome(alertId, channel, subject) })
    }

    if (op === 'impact-check') {
      const t = body.target as { kind: 'host' | 'ip' | 'account' | 'service-account'; id: string; tier?: string; shared?: boolean }
      if (!t?.kind || !t?.id) return NextResponse.json({ ok: false, message: 'target required' }, { status: 400 })
      return NextResponse.json({ ok: true, impact: assessContainmentImpact(t) })
    }

    if (op === 'containment-check') {
      const steps = Array.isArray(body.steps) ? body.steps as never[] : []
      return NextResponse.json({ ok: true, result: containmentCompleteness(steps) })
    }

    if (op === 'expert-diff') {
      const via_ = Array.isArray(body.via) ? body.via as string[] : []
      const pinned = Array.isArray(body.pinnedEventIds) ? body.pinnedEventIds as string[] : []
      const bundle = drawBundle(typeof body.family === 'string' ? body.family : 'session-token-replay',
        typeof body.seed === 'number' ? body.seed : 7, 'L3')
      if (!bundle) return NextResponse.json({ ok: false, message: 'bundle unavailable' }, { status: 400 })
      return NextResponse.json({
        ok: true,
        diff: buildExpertDiff({ via: via_, pinnedEventIds: pinned }, { events: bundle.fullChain }),
      })
    }

    return NextResponse.json({ ok: false, message: 'unknown op' }, { status: 400 })
  } catch (e) {
    console.error('[api/soc/workflow POST]', e)
    return NextResponse.json({ ok: false, message: 'workflow action failed' }, { status: 500 })
  }
}
