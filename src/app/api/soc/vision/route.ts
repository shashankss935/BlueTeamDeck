// POST /api/soc/vision — Nemotron 3.5 Super VL screenshot/log/alert image analysis.
// Server-only NVIDIA_API_KEY; honest not-configured fallback; Guide OFF zero help.
import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { nvidiaStatus, nvidiaVisionAnalyze } from '@/lib/soc/nvidia'
import { checkAndConsumeAiBudget, aiBudgetExceededPayload } from '@/lib/soc/ai-budget'
import { serverGuideGate } from '@/lib/soc/server-guide-gate'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const g = await guard(req, { route: 'vision-status', limit: 30, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const v = nvidiaStatus().features.vision
  return NextResponse.json({ ok: true, configured: v.enabled, model: v.model, reason: v.reason, fallback: v.fallback })
}

export async function POST(req: Request) {
  const g = await guard(req, { route: 'vision', limit: 10, windowMs: 60_000, maxBodyBytes: 6 * 1024 * 1024 })
  if (!g.ok) return g.response!
  const body = (g.body ?? {}) as { imageBase64?: string; mimeType?: string; question?: string; mode?: string }
  if (!body.imageBase64 || !body.mimeType) {
    return NextResponse.json({ ok: false, code: 'invalid-input', error: 'imageBase64 and mimeType required (PNG/JPEG/WebP, max 4 MB)' }, { status: 400 })
  }
  const guideGate = await serverGuideGate({
    clientMode: body.mode ?? req.headers.get(GUIDE_MODE_HEADER),
    actor: g.actor ?? null,
  })
  if (guideGate.off) {
    const msg = guideGate.reason === 'certification'
      ? 'Screenshot AI analysis is locked while a certification exam attempt is open.'
      : 'Guide is OFF — screenshot AI analysis is disabled before verdict submission.'
    return NextResponse.json({ ok: false, code: 'guide-off', error: msg }, { status: 403 })
  }
  const budget = await checkAndConsumeAiBudget(g.actor)
  if (!budget.allowed) {
    return NextResponse.json(aiBudgetExceededPayload(budget), { status: 429 })
  }
  const result = await nvidiaVisionAnalyze(
    { imageBase64: body.imageBase64, mimeType: body.mimeType, question: body.question ?? '' },
    { userId: g.actor?.id, mode: guideGate.mode, postVerdict: guideGate.postVerdict },
  )
  if (!result.ok) {
    const status = result.code === 'not-configured' || result.code === 'disabled' ? 503 : result.code === 'guide-off' ? 403 : result.code === 'rate-limited' || result.code === 'quota' ? 429 : 400
    return NextResponse.json({ ok: false, code: result.code, error: result.message, fallback: result.fallback, envVars: result.envVars }, { status })
  }
  return NextResponse.json({ ok: true, text: result.data.text, model: result.model, simulated: false })
}
