// POST /api/soc/reason — Server-only multi-provider SOC reasoning
// (Nemotron primary, Kimi K3.1 Pro / MiniMax M3.1 Flash / GLM fallback & review).
// Honest env-gating; Guide OFF (Solo/Certification) zero help before verdict.
import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { nvidiaPartnerChat, nvidiaReason, nvidiaStatus } from '@/lib/soc/nvidia'
import { partnerProvidersStatus } from '@/lib/soc/nvidia-models'
import { aiChatDetailed } from '@/lib/soc/ai'
// AUDIT 2026-12-31 (MUST 4): postVerdict is a SERVER fact here — the
// route never trusts the client flag or the `debrief` kind alone; the
// alert row must carry a submitted classification.
import { serverGuideGate } from '@/lib/soc/server-guide-gate'
import { getAlertById } from '@/lib/soc/store'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
// AUDIT 2026-12-31 (MUST 11): the per-account daily AI budget — checked
// AFTER the Guide OFF gate, so a budget pass never grants help.
import { aiBudgetTake, aiBudgetResponse } from '@/lib/soc/ai-budget'

export const dynamic = 'force-dynamic'

const KIND_SYSTEM: Record<string, string> = {
  guide: 'Guide coaching: Socratic hint ladder only. Ask the next evidence pivot question; never give the answer.',
  interview: 'Interview room: ask/score like a SOC hiring panel. Rubric-based, one question at a time.',
  debrief: 'Post-verdict debrief: expert proof chain, falsification check, misconceptions, next drill.',
}

type ProviderChoice = 'auto' | 'nvidia' | 'kimi' | 'minimax' | 'glm'

function normalizeProvider(v: unknown): ProviderChoice {
  return v === 'nvidia' || v === 'kimi' || v === 'minimax' || v === 'glm' ? v : 'auto'
}

export async function GET(req: Request) {
  const g = await guard(req, { route: 'reason-status', limit: 30, windowMs: 60_000 })
  if (!g.ok) return g.response!
  const r = nvidiaStatus().features.reasoning
  const partners = partnerProvidersStatus()
  return NextResponse.json({
    ok: true,
    configured: r.enabled,
    model: r.model,
    reason: r.reason,
    fallback: r.fallback,
    partners: {
      glm: { configured: partners.glm.configured, route: partners.glm.route, model: partners.glm.model, authEnv: partners.glm.authEnv },
      kimi: { configured: partners.kimi.configured, route: partners.kimi.route, model: partners.kimi.model, authEnv: partners.kimi.authEnv },
      minimax: { configured: partners.minimax.configured, route: partners.minimax.route, model: partners.minimax.model, authEnv: partners.minimax.authEnv },
    },
  })
}

export async function POST(req: Request) {
  const g = await guard(req, { route: 'reason', limit: 20, windowMs: 60_000, maxBodyBytes: 262_144 })
  if (!g.ok) return g.response!
  const body = (g.body ?? {}) as {
    prompt?: string
    kind?: string
    mode?: string
    postVerdict?: boolean
    alertId?: string
    provider?: ProviderChoice
  }
  const prompt = (body.prompt ?? '').trim()
  if (!prompt) return NextResponse.json({ ok: false, code: 'invalid-input', error: 'prompt required' }, { status: 400 })
  const kind = body.kind && KIND_SYSTEM[body.kind] ? body.kind : 'guide'
  const effectiveMode = body.mode ?? req.headers.get(GUIDE_MODE_HEADER) ?? undefined
  // AUDIT 2026-12-31 (MUST 4): the gate is computed SERVER-side. An OFF
  // signal or an open certification attempt blocks pre-verdict reasoning;
  // postVerdict requires the named alert to carry a classification —
  // `kind: 'debrief'` no longer forces the gate off by itself.
  const guideGate = await serverGuideGate({
    clientMode: effectiveMode,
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

  // AUDIT 2026-12-31 (MUST 11): one unit of the per-account daily budget
  // per reasoning call (the gate above already refused Guide OFF).
  const budget = await aiBudgetTake(g.actor?.id)
  if (!budget.ok) return NextResponse.json(aiBudgetResponse(budget), { status: 429 })

  const provider = normalizeProvider(body.provider)
  const systemPrompt = KIND_SYSTEM[kind]

  if (provider === 'kimi' || provider === 'minimax') {
    const r = await nvidiaPartnerChat(
      provider,
      { system: systemPrompt, user: prompt },
      { userId: g.actor?.id, mode: effectiveMode, postVerdict: guideGate.postVerdict, timeoutMs: 25_000 },
    )
    if (!r.ok) {
      const status = r.code === 'not-configured' || r.code === 'disabled' ? 503 : r.code === 'guide-off' ? 403 : r.code === 'rate-limited' || r.code === 'quota' ? 429 : 400
      return NextResponse.json({ ok: false, code: r.code, error: r.message, fallback: r.fallback, provider: r.provider, model: r.model }, { status })
    }
    return NextResponse.json({
      ok: true,
      text: r.data.text,
      provider: r.provider,
      model: r.model,
      via: r.via,
      authEnv: r.authEnv,
      kind,
      simulated: false,
    })
  }

  if (provider === 'glm') {
    const r = await aiChatDetailed({
      system: systemPrompt,
      user: prompt,
      guideMode: effectiveMode,
      postVerdict: guideGate.postVerdict,
      userId: g.actor?.id,
      timeoutMs: 30_000,
    })
    if (!r.text) {
      return NextResponse.json(
        {
          ok: false,
          code: 'not-configured',
          error: 'No configured GLM or fallback reasoning provider returned a reply (check ZAI_BASE_URL / GLM_API_KEY / NVIDIA_API_KEY).',
          fallback: 'Deterministic Socratic guidance (when Guide ON)',
          provider: 'glm',
        },
        { status: 503 },
      )
    }
    const via = r.provider === 'zai' ? 'glm-native' : r.provider ?? 'fallback'
    return NextResponse.json({
      ok: true,
      text: r.text,
      provider: r.provider === 'zai' ? 'glm' : r.provider ?? 'nvidia',
      model: r.model ?? undefined,
      via,
      kind,
      simulated: false,
    })
  }

  const result = await nvidiaReason(prompt, {
    userId: g.actor?.id,
    mode: effectiveMode,
    postVerdict: guideGate.postVerdict,
    systemPrompt,
  })
  if (result.ok) {
    return NextResponse.json({
      ok: true,
      text: result.data.text,
      provider: 'nvidia',
      model: result.model,
      via: 'nvidia',
      authEnv: 'NVIDIA_API_KEY',
      kind,
      simulated: false,
    })
  }

  if (provider === 'auto' && result.code !== 'guide-off' && result.code !== 'rate-limited') {
    const ladder = await aiChatDetailed({
      system: systemPrompt,
      user: prompt,
      guideMode: effectiveMode,
      postVerdict: guideGate.postVerdict,
      userId: g.actor?.id,
      timeoutMs: 25_000,
    })
    if (ladder.text) {
      return NextResponse.json({
        ok: true,
        text: ladder.text,
        provider: ladder.provider === 'zai' ? 'glm' : ladder.provider ?? 'nvidia',
        model: ladder.model ?? undefined,
        via: ladder.provider ?? 'fallback',
        kind,
        simulated: false,
      })
    }
  }

  const status = result.code === 'not-configured' || result.code === 'disabled' ? 503 : result.code === 'guide-off' ? 403 : result.code === 'rate-limited' || result.code === 'quota' ? 429 : 400
  return NextResponse.json({ ok: false, code: result.code, error: result.message, fallback: result.fallback, envVars: result.envVars }, { status })
}
