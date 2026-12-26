import { NextRequest, NextResponse } from 'next/server'
import { userForRequest } from '@/lib/soc/auth'
import { guard } from '@/lib/soc/request-guard'
import { db } from '@/lib/db'
import {
  executeTransition, TRANSITIONS, canTransition, loadHandover, saveHandover,
  resolveHandoverItem, outOfBandOutcome, assessContainmentImpact,
  containmentCompleteness, buildExpertDiff,
  type WfStatus,
} from '@/lib/soc/workflow/engine'
import { drawBundle, familiesForBand, FN_FAMILIES } from '@/lib/soc/events/engine'

export const dynamic = 'force-dynamic'

// ============================================================
// 50x-upgrade (Part 3) — the workflow route: transitions, handover,
// verification, impact. Account-scoped; optimistic locking; the
// bundle the validator checks is regenerated server-side from the
// SAME seed family the alert was drawn from (never client-supplied
// truth).
//
// v50x Part C — the three desk views the UI consumes:
//   ?view=intake   deterministic L1 intake candidates (one per family,
//                  truth-BLIND hash severity, no FN-lane families)
//   ?view=queue    the signed-in analyst's WorkflowAlert rows + QA
//                  feedback + open handover (raise packets included —
//                  they are the analyst's OWN work product)
//   ?view=bundle   the tier-VISIBLE slice + business context for one
//                  (family, seed, band) — never fullChain, never truth
// ============================================================

/** tiny deterministic hash (intake severity + seed derivation) */
function strHash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  try { return raw ? JSON.parse(raw) as T : fallback } catch { return fallback }
}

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
    if (view === 'queue') {
      // the signed-in analyst's own rows — raise packets included (they
      // are the analyst's OWN submitted work, never grading truth)
      const rows = await db.workflowAlert.findMany({ where: { userId: who.id }, orderBy: { updatedAt: 'desc' }, take: 100 })
      const qa = await db.qAReview.findMany({ where: { userId: who.id }, orderBy: { id: 'desc' }, take: 20 })
      return NextResponse.json({
        ok: true,
        queue: rows.map((r) => ({
          alertId: r.alertId, status: r.status as WfStatus, version: r.version, severity: r.severity,
          returnCount: r.returnCount,
          returnCodes: safeParse<string[]>(r.returnCodes, []),
          raisePacket: safeParse<Record<string, unknown> | null>(r.raisePacket, null),
          closedReason: r.closedReason ?? null,
        })),
        qa: qa.map((q) => ({ alertId: q.alertId, verdict: q.verdict, feedback: q.feedback })),
        handover: await loadHandover(who.id),
      }, { headers: { 'Cache-Control': 'no-store' } })
    }
    if (view === 'intake') {
      // deterministic intake candidates — one row per non-FN family the
      // band is allowed to see. Severity is a TRUTH-BLIND hash tier (the
      // P0 independence rule: severity must never predict truth).
      const bandParam = url.searchParams.get('band')
      const band = bandParam === 'L2' || bandParam === 'L3' ? bandParam : 'L1'
      const rows = familiesForBand(band)
        .filter((f) => !FN_FAMILIES.has(f.id))
        .map((f) => {
          const m = strHash(f.id) % 10
          const severity = m < 5 ? 'Low' : m < 8 ? 'Medium' : m === 8 ? 'High' : 'Critical'
          return {
            family: f.id,
            label: f.label,
            familyBand: f.band,
            seed: (strHash(f.id) % 89) + 3,
            severity,
          }
        })
      return NextResponse.json({ ok: true, band, intake: rows }, { headers: { 'Cache-Control': 'no-store' } })
    }
    if (view === 'bundle') {
      // the tier-VISIBLE slice + business context for one alert instance —
      // the evidence the analyst works with. Never fullChain, never truth.
      const family = url.searchParams.get('family') ?? ''
      const seedRaw = Number(url.searchParams.get('seed') ?? 7)
      const seed = Number.isFinite(seedRaw) ? Math.abs(Math.trunc(seedRaw)) % 100_000 : 7
      const bandParam = url.searchParams.get('band')
      const band = bandParam === 'L2' || bandParam === 'L3' ? bandParam : 'L1'
      const bundle = drawBundle(family, seed || 7, band)
      if (!bundle) return NextResponse.json({ ok: false, message: 'unknown family' }, { status: 400 })
      return NextResponse.json({
        ok: true, family, seed, band,
        events: bundle.events,
        context: bundle.context,
        hypotheses: bundle.hypotheses ?? null,
        scopeCandidates: bundle.scopeCandidates ?? null,
      }, { headers: { 'Cache-Control': 'no-store' } })
    }
    return NextResponse.json({ ok: false, message: 'use ?view=matrix, handover, queue, intake or bundle' }, { status: 400 })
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
    // v50x Part C bug fix: the guard ALREADY parses the JSON body (it
    // returns it as g.body); the old `await req.json()` re-read a
    // consumed stream — every POST transition 500'd with
    // "Body already used" (the route shipped without POST coverage in
    // Part 3; the new Part C desk tests caught it immediately).
    const body = (g.body ?? {}) as Record<string, unknown>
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
        const band = typeof body.band === 'string' && ['L1', 'L2', 'L3'].includes(body.band) ? body.band : 'L1'
        const bundle = drawBundle(family, seed, band as 'L1' | 'L2' | 'L3')
        // v50x Part C (tier-fair validation): the L1 raise is judged
        // against the band-VISIBLE slice the analyst actually worked —
        // never the hidden full chain. An L1 cannot be deficient for
        // failing to see what their tier never showed them.
        if (bundle) payload = { ...payload, bundle: { events: bundle.events, context: bundle.context } }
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
      const alertId = typeof body.alertId === 'string' ? body.alertId : ''
      if (!alertId) {
        return NextResponse.json({ ok: false, message: 'alertId required — expert diff is available after closure' }, { status: 400 })
      }
      const wfRow = await db.workflowAlert.findUnique({ where: { alertId }, select: { userId: true, status: true } })
      if (!wfRow || wfRow.userId !== who.id) {
        return NextResponse.json({ ok: false, message: 'alert not found' }, { status: 404 })
      }
      const revealAllowed = ['CLOSED', 'POST_INCIDENT_REVIEW', 'L1_CLOSED_FP', 'L1_CLOSED_BTP', 'REJECTED', 'DOWNGRADED'].includes(wfRow.status)
      if (!revealAllowed) {
        return NextResponse.json({ ok: false, message: 'expert diff is locked until this case is closed' }, { status: 403 })
      }
      const via_ = Array.isArray(body.via) ? body.via as string[] : []
      const pinned = Array.isArray(body.pinnedEventIds) ? body.pinnedEventIds as string[] : []
      const bundle = drawBundle(typeof body.family === 'string' ? body.family : 'session-token-replay',
        typeof body.seed === 'number' ? body.seed : 7, 'L3')
      if (!bundle) return NextResponse.json({ ok: false, message: 'bundle unavailable' }, { status: 400 })
      return NextResponse.json({
        ok: true,
        diff: buildExpertDiff({ via: via_, pinnedEventIds: pinned }, { events: bundle.fullChain }),
      }, { headers: { 'Cache-Control': 'no-store' } })
    }

    return NextResponse.json({ ok: false, message: 'unknown op' }, { status: 400 })
  } catch (e) {
    console.error('[api/soc/workflow POST]', e)
    return NextResponse.json({ ok: false, message: 'workflow action failed' }, { status: 500 })
  }
}
