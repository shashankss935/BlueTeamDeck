// POST /api/soc/reason — Nemotron 3 Ultra reasoning for Guide coaching,
// Interview questions/scoring help, and post-verdict debrief.
// Server-only NVIDIA_API_KEY; honest not-configured fallback to deterministic
// guidance; Guide OFF (Solo/Certification) zero help before verdict.
import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { nvidiaReason, nvidiaStatus } from '@/lib/soc/nvidia'
// AUDIT 2026-12-31 (MUST 4): postVerdict is a SERVER fact here — the
// route never trusts the client flag or the `debrief` kind alone; the
// alert row must carry a submitted classification.
import { serverGuideGate } from '@/lib/soc/server-guide-gate'
import { getAlertById } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

const KIND_SYSTEM: Record<string, string> = {
  guide: 'Guide coaching: Socratic hint ladder only. Ask the next evidence pivot question; never give the answer.',
  interview: 'Interview room: ask/score like a SOC hiring panel. Rubric-based, one question at a time.',
  debrief: 'Post-verdict debrief: expert proof chain, falsification check, misconceptions, next drill.',
}

export async function GET(req: Request) {
  const g = await guard(req, { route: 'reason-status', limit: 30, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const r = nvidiaStatus().features.reasoning
  return NextResponse.json({ ok: true, configured: r.enabled, model: r.model, reason: r.reason, fallback: r.fallback })
}

export async function POST(req: Request) {
  const g = await guard(req, { route: 'reason', limit: 20, windowMs: 60_000, maxBodyBytes: 262_144 })
  if (!g.ok) return g.response!
  const body = (g.body ?? {}) as { prompt?: string; kind?: string; mode?: string; postVerdict?: boolean; alertId?: string }
  const prompt = (body.prompt ?? '').trim()
  if (!prompt) return NextResponse.json({ ok: false, code: 'invalid-input', error: 'prompt required' }, { status: 400 })
  const kind = body.kind && KIND_SYSTEM[body.kind] ? body.kind : 'guide'
  // AUDIT 2026-12-31 (MUST 4): the gate is computed SERVER-side. An OFF
  // signal or an open certification attempt blocks pre-verdict reasoning;
  // postVerdict requires the named alert to carry a classification —
  // `kind: 'debrief'` no longer forces the gate off by itself.
  const guideGate = await serverGuideGate({
    clientMode: body.mode,
    actor: g.actor ?? null,
    alertId: typeof body.alertId === 'string' ? body.alertId : null,
    alertClassified: async (id) => {
      const row = await getAlertById(id).catch(() => null)
      return !!(row && (row as { classification?: unknown }).classification)
    },
  })
  if (guideGate.off) {
    return NextResponse.json({ ok: false, code: 'guide-off', error: 'Guide is OFF — zero AI coaching until after verdict submission.' }, { status: 403 })
  }
  const result = await nvidiaReason(prompt, {
    userId: g.actor?.id,
    mode: body.mode,
    postVerdict: guideGate.postVerdict,
    systemPrompt: KIND_SYSTEM[kind],
  })
  if (!result.ok) {
    const status = result.code === 'not-configured' || result.code === 'disabled' ? 503 : result.code === 'guide-off' ? 403 : result.code === 'rate-limited' || result.code === 'quota' ? 429 : 400
    return NextResponse.json({ ok: false, code: result.code, error: result.message, fallback: result.fallback, envVars: result.envVars }, { status })
  }
  return NextResponse.json({ ok: true, text: result.data.text, model: result.model, kind, simulated: false })
}
