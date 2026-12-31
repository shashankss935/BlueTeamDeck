// GET /api/soc/voice/status — honest voice-stack status for the UI.
// Auth-walled (guard first, fast 401 unauthenticated). Reports
// PersonaPlex configured/not-configured and Nemotron model config
// WITHOUT exposing any secret value (set/unset only).
import { NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { personaPlexStatus, personaPlexSessionUrl } from '@/lib/soc/personaplex'
import { nvidiaStatus } from '@/lib/soc/nvidia'
import { resolveChatChain, resolveVoiceChain } from '@/lib/soc/nvidia-models'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const g = await guard(req, { route: 'voice-status', limit: 60, windowMs: 60_000 })
  if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
  const guideMode = req.headers.get(GUIDE_MODE_HEADER) ?? undefined
  const pp = personaPlexStatus()
  const session = personaPlexSessionUrl({ guideMode })
  const nv = nvidiaStatus()
  return NextResponse.json({
    ok: true,
    personaplex: {
      configured: pp.configured,
      // Dial URL only when configured AND Guide Mode allows coaching.
      sessionUrl: session.url,
      blockedReason: 'reason' in session ? session.reason : null,
      voice: pp.voice,
      role: pp.role,
      model: pp.model,
      repo: pp.repo,
      env: pp.env,
      reason: pp.reason,
      fallback: pp.fallback,
    },
    nemotron: {
      configured: nv.configured,
      reasoning: nv.features.reasoning,
      vision: nv.features.vision,
      asr: nv.features.asr,
      tts: nv.features.tts,
      chatModel: resolveChatChain()[0] ?? '',
      voiceModel: resolveVoiceChain()[0] ?? 'nvidia/nemotron-3.5-lightning-30b-a3b',
    },
  })
}
