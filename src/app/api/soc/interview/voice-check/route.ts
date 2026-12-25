import { NextResponse } from 'next/server'
import { isZaiConfigured, ZaiNotConfiguredError } from '@/lib/soc/zai'
import { chatModelSource, resolveChatModelId } from '@/lib/soc/ai-model'
import { asrQuotaSnapshot } from '@/lib/soc/asr-quota'
import { LOCAL_ASR_MODEL, sherpaConfigured } from '@/lib/soc/voice-engine'
import { LEVEL_PERSONA } from '@/lib/soc/interview-bank'
import { nvidiaStatus } from '@/lib/soc/nvidia'
import { nvidiaChainStatus } from '@/lib/soc/nvidia-models'
import { aiProviderStatus } from '@/lib/soc/ai'
// v211.1: platform guard — throttle only (30/min): the check is free and
// read-only, but a mount-storm from many tabs should not reach the store.
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v203 — the voice connection test.
//
// Open Skydive ships a "model connection test" (v0.4.0) so a user
// can see BEFORE speaking whether the voice stack is healthy. The
// same idea lands here as a one-call health report for the
// interview voice pipeline: AI configuration, the resolved chat
// model, the live ASR bucket state, the persona voices and the
// local streaming engines. Reads only — it never spends an
// upstream quota token and never synthesizes audio, so the room
// can call it on every mount for free.
// ============================================================

export async function GET(req: Request) {
  const gate = await guard(req, { route: 'voice-check', limit: 30, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  let aiConfigured = false
  try {
    aiConfigured = await isZaiConfigured()
  } catch (e) {
    if (!(e instanceof ZaiNotConfiguredError)) console.error('[api/soc/interview/voice-check]', e)
  }

  const model = resolveChatModelId()
  const asr = asrQuotaSnapshot()
  // v253: the dual-provider truth — which chat providers exist, which
  // served last, and the honest NVIDIA voice fallback states.
  const nv = nvidiaStatus()
  const ladder = aiProviderStatus()

  return NextResponse.json({
    ok: true,
    voiceCheck: 'v255',
    aiConfigured,
    chat: {
      model: model || 'sdk-default',
      source: chatModelSource(),
      registryDefault: 'glm-5.3',
      envOverride: 'SOC_AI_MODEL',
      // v253: ZAI first, NVIDIA Nemotron reasoning when configured
      ladder: {
        primary: ladder.ladder.primary,
        fallback: ladder.ladder.fallback,
        fallbackConfigured: ladder.ladder.fallbackConfigured,
        lastServed: ladder.last,
        calls: ladder.calls,
        ok: ladder.ok,
      },
    },
    // v255: the resolved NVIDIA chains (chat deep→fast→tiny, voice
    // latency-first, vision, pinned audio ids) — one honest block
    // instead of a single model id per feature.
    nvidiaChains: nvidiaChainStatus(),
    tts: {
      state: aiConfigured ? 'configured' : 'not-configured',
      voices: { L1: LEVEL_PERSONA.L1.voice, L2: LEVEL_PERSONA.L2.voice, L3: LEVEL_PERSONA.L3.voice },
      // v253: NVIDIA Magpie is rung 2 of the chunk ladder
      nvidiaFallback: {
        enabled: nv.features.tts.enabled,
        model: nv.features.tts.model,
        reason: nv.features.tts.enabled ? 'configured' : nv.features.tts.reason,
      },
    },
    asr: {
      state: !aiConfigured ? 'not-configured' : asr.cooling ? 'cooling-down' : asr.tokens > 0 ? 'ready' : 'refilling',
      tokens: asr.tokens,
      capacity: asr.capacity,
      refillMs: asr.refillMs,
      waitMs: asr.waitMs,
      strikes: asr.strikes,
      // v253: NVIDIA Parakeet is rung 2 of the segment ladder
      nvidiaFallback: {
        enabled: nv.features.asr.enabled,
        model: nv.features.asr.model,
        reason: nv.features.asr.enabled ? 'configured' : nv.features.asr.reason,
      },
    },
    localAsr: {
      model: {
        name: LOCAL_ASR_MODEL.name,
        sha256: LOCAL_ASR_MODEL.sha256,
        pack: LOCAL_ASR_MODEL.pack,
        source: LOCAL_ASR_MODEL.source,
        license: LOCAL_ASR_MODEL.license,
      },
      sherpaConfigured: sherpaConfigured(),
      webspeech: 'browser-side — detected at runtime',
      engines: ['cloud (authoritative transcript)', 'webspeech (live captions)', 'sherpa-local (offline streaming)'],
    },
  })
}
