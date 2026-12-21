import { NextRequest, NextResponse } from 'next/server'
import { createPending, executeConfirmation, isConfirmPhrase, isRejectPhrase } from '@/lib/soc/mentor/confirmation'
import { toolSpec } from '@/lib/soc/mentor/tools'
// v211.1: platform guard — per-IP throttle (60/min: request+confirm pairs
// at human pace) + 64 KiB body cap. Tiny JSON, no AI call on this route —
// the throttle exists so a runaway client cannot mint pending records.
import { guard } from '@/lib/soc/request-guard'

// ============================================================
// BlueTeamDeck SOC Simulator — v161 TIER-2 CONFIRMATION ROUTE (V4 §8).
//
// Two endpoints, ONE route file — both sides of the mandatory
// two-step boundary:
//
//   POST { action: 'request', sessionId, tool, targetId, args? }
//     → { ok, confirmationId, prompt } — the server CREATES the
//       short-lived single-use pending record bound to
//       sessionId+action+target. Nothing executes.
//
//   POST { action: 'confirm', confirmationId, sessionId, tool,
//          targetId, voice? }
//     → validates the pending record (unknown / replayed /
//       expired / mismatched all rejected) and — only on a valid
//       human confirmation — executes the simulated action in the
//       sandbox. The voice path additionally requires the
//       utterance to match an explicit confirm phrase.
//
// The LLM never sees a token minted here until the route RETURNS
// it to the CLIENT (tool_call.confirmationId) — and a token minted
// for one action can never authorize another (bind check).
// ============================================================

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const gate = await guard(req, { route: 'tutor-confirm', limit: 60, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  try {
    const body = (gate.body ?? {}) as {
      action?: unknown; sessionId?: unknown; tool?: unknown; targetId?: unknown
      confirmationId?: unknown; args?: unknown; voice?: unknown
    }
    const action = body.action === 'confirm' ? 'confirm' : 'request'

    if (action === 'request') {
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 80) : ''
      const tool = typeof body.tool === 'string' ? body.tool.slice(0, 60) : ''
      const targetId = typeof body.targetId === 'string' ? body.targetId.slice(0, 80) : ''
      if (!sessionId || !tool || !targetId) {
        return NextResponse.json({ ok: false, message: 'request needs { sessionId, tool, targetId }' }, { status: 400 })
      }
      const created = createPending({ sessionId, action: tool, targetId, args: sanitizeArgs(body.args) })
      if (!created.ok || !created.record) {
        return NextResponse.json({ ok: false, message: created.reason ?? 'could not create the confirmation' }, { status: 400 })
      }
      const spec = toolSpec(tool)
      return NextResponse.json({
        ok: true,
        confirmationId: created.record.id,
        expiresAt: created.record.expiresAt,
        prompt: `${spec?.what ?? tool} — target: ${targetId}. Consequence: ${spec?.consequence ?? 'this changes simulated state'}. This needs your confirmation.`,
      })
    }

    // ---- confirm ----
    const confirmationId = typeof body.confirmationId === 'string' ? body.confirmationId.slice(0, 80) : ''
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 80) : ''
    const tool = typeof body.tool === 'string' ? body.tool.slice(0, 60) : ''
    const targetId = typeof body.targetId === 'string' ? body.targetId.slice(0, 80) : ''
    if (!confirmationId || !sessionId || !tool || !targetId) {
      return NextResponse.json({ ok: false, message: 'confirm needs { confirmationId, sessionId, tool, targetId }' }, { status: 400 })
    }
    // voice confirmations: the phrase must be an explicit YES to THIS
    // action (isConfirmPhrase enforces the verb-family match too)
    if (typeof body.voice === 'string' && body.voice.trim()) {
      if (isRejectPhrase(body.voice)) {
        return NextResponse.json({ ok: false, rejected: true, message: 'you cancelled it — nothing executed' })
      }
      if (!isConfirmPhrase(body.voice, tool)) {
        return NextResponse.json({ ok: false, message: 'to confirm by voice, say a clear yes to this action — or press the confirm button' }, { status: 400 })
      }
    }
    const outcome = executeConfirmation({ confirmationId, sessionId, action: tool, targetId })
    if (!outcome.ok || !outcome.record) {
      return NextResponse.json({ ok: false, message: outcome.reason ?? 'rejected' }, { status: 400 })
    }
    // EXECUTE — inside the authorized simulator sandbox only. The
    // executed args are exactly the ones the pending record captured
    // at request time (the confirmation cannot mutate them).
    return NextResponse.json({
      ok: true,
      executed: true,
      tool: outcome.record.action,
      target: outcome.record.targetId,
      message: `${outcome.record.action.replace('_', ' ')} executed in the simulation — recorded to the case timeline.`,
    })
  } catch (e) {
    console.error('[api/soc/tutor/confirm]', e)
    return NextResponse.json({ ok: false, message: 'confirmation failed' }, { status: 500 })
  }
}

function sanitizeArgs(v: unknown): Record<string, string | number | boolean> {
  if (typeof v !== 'object' || v === null) return {}
  const out: Record<string, string | number | boolean> = {}
  for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 6)) {
    if (typeof val === 'string') out[k] = val.slice(0, 200)
    else if (typeof val === 'number' && Number.isFinite(val)) out[k] = val
    else if (typeof val === 'boolean') out[k] = val
  }
  return out
}
