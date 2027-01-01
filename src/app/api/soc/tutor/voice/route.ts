import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { getZai, ZaiNotConfiguredError } from '@/lib/soc/zai'
import { concatWavs, splitTtsChunks } from '@/lib/soc/interview-wav'
import { withVoiceModel } from '@/lib/soc/ai-model'
import { TUTOR_VOICE, tutorSpeed, isTutorKind, VOICE_TUTOR_MAX_TTS_CHARS, speakable, gapPauseMs, TAIL_MS, VOICE_PRESETS, clampTtsSpeed } from '@/lib/soc/tutor-voice'
// v211.1: platform guard — per-IP throttle (30 narrations/min: chapter
// replays hit the LRU cache and don't reach the provider, so this only
// bounds fresh synthesis) + a 64 KiB body cap (text is capped much lower
// by VOICE_TUTOR_MAX_TTS_CHARS anyway; a runaway client posting a novel
// gets a 413 before the parse).
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v129 Voice Tutor — POST /api/soc/tutor/voice { text, kind? }
// → audio/wav
//
// The tutor's TTS endpoint: same contract as the interview voice
// route (so the client player is shared), same chunking + pauses +
// loudness normalization, DIFFERENT register: kazi at lecture pace
// — the patient senior analyst, not the interview panel. LRU
// cache per (voice|speed|text) makes replaying a chapter instant
// and free, which narration depends on (press → hear → press
// again while following along must never re-bill the TTS).
//
// v137: { voice?, speed? } — the learner's persona + speed settings
// ride on every request; the cache key covers them so each
// (voice, speed) pair caches independently. Voice ids are validated
// against the measured preset list; speed clamped to [0.7, 1.3].
// ============================================================

interface CacheEntry { buf: Buffer; at: number }
const g = globalThis as unknown as { __socTutorTtsCache?: Map<string, CacheEntry> }
function cache(): Map<string, CacheEntry> {
  if (!g.__socTutorTtsCache) g.__socTutorTtsCache = new Map()
  return g.__socTutorTtsCache
}
const CACHE_CAP = 128
const CACHE_TTL_MS = 2 * 60 * 60 * 1000

const VALID_VOICES = new Set(VOICE_PRESETS.map((p) => p.id))

export async function POST(req: NextRequest) {
  // v211.1: throttle + cap first; on failure the client's speech pipeline
  // falls back to the browser speechSynthesis engine (v206 voice-fallback),
  // so a 429 degrades to local speech instead of a broken lesson.
  // (named `gate` — this module already uses `g` for its globalThis alias)
  const gate = await guard(req, { route: 'tutor-voice', limit: 30, windowMs: 60_000, maxBodyBytes: 65_536 })
  if (!gate.ok) return gate.response!
  const { serverGuideGate } = await import('@/lib/soc/server-guide-gate')
  const { GUIDE_MODE_HEADER } = await import('@/lib/soc/shared/guide-modes')
  const guideGate = await serverGuideGate({ clientMode: req.headers.get(GUIDE_MODE_HEADER), actor: gate.actor ?? null })
  if (guideGate.off && guideGate.reason === 'certification') {
    return NextResponse.json({ ok: false, code: 'guide-off', message: 'Voice tutor is locked while a certification exam attempt is open.' }, { status: 403 })
  }
  try {
    const body = (gate.body ?? {}) as { text?: unknown; kind?: unknown; voice?: unknown; speed?: unknown }
    const raw = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : ''
    const kind = isTutorKind(body.kind) ? body.kind : 'lecture'
    if (!raw) return NextResponse.json({ ok: false, message: 'text is required' }, { status: 400 })
    if (raw.length > VOICE_TUTOR_MAX_TTS_CHARS) {
      return NextResponse.json({ ok: false, message: `text too long (max ${VOICE_TUTOR_MAX_TTS_CHARS}) — narrate by section` }, { status: 400 })
    }
    const text = speakable(raw)
    // v137: the learner's pick (route default = the measured tutor voice)
    const voice = typeof body.voice === 'string' && VALID_VOICES.has(body.voice) ? body.voice : TUTOR_VOICE
    const baseSpeed = clampTtsSpeed(body.speed)
    const speed = Math.min(1.6, Math.max(0.5, tutorSpeed(kind, baseSpeed)))

    const key = createHash('sha1').update(`${voice}|${speed}|${text}`).digest('hex')
    const hit = cache().get(key)
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return new NextResponse(new Uint8Array(hit.buf), {
        status: 200,
        headers: { 'content-type': 'audio/wav', 'content-length': String(hit.buf.length), 'cache-control': 'no-store' },
      })
    }

    const chunks = splitTtsChunks(text)

    // v159 PARALLEL TTS: the v129 loop synthesized chunks SERIALly — a
    // lecture paragraph (3-4 chunks × ~3 s each) took 10-12 s before the
    // first sound. The client already plays sentence-by-sentence with
    // prefetch, but THIS route is one request per whole text for narration
    // and long acks. Now all chunks synthesize CONCURRENTLY (bounded, so
    // a rate-limited provider sees the same small burst the sentence
    // pipeline already produced) and the retry ladder runs per chunk.
    // Same backoff ladder per chunk: 0s / 0.9s / 2.2s / 6s.
    const synthChunk = async (chunk: string): Promise<Buffer | null> => {
      const { checkAndConsumeAiBudget } = await import('@/lib/soc/ai-budget')
      const budget = await checkAndConsumeAiBudget(gate.actor)
      if (!budget.allowed) return null
      // NVIDIA Magpie FIRST when configured (bounded, no retries);
      // ZAI ladder below is the fallback, browser speechSynthesis last.
      const { nvidiaTtsSynthesize, nvidiaStatus } = await import('@/lib/soc/nvidia')
      if (nvidiaStatus().features.tts.enabled) {
        const nv = await nvidiaTtsSynthesize(
          { text: chunk, speed },
          { timeoutMs: 12_000, maxRetries: 0 },
        ).catch(() => null)
        if (nv?.ok) return nv.data.wav
        if (nv && !nv.ok) console.warn(`[tutor/voice magpie] ${nv.message} code=${nv.code}${nv.status ? ` status=${nv.status}` : ''}${nv.model ? ` model=${nv.model}` : ''} attempts=${JSON.stringify(nv.attempts ?? [])}`)
      }
      const zai = await getZai()
      for (const delay of [0, 900, 2200, 6000]) {
        if (delay > 0) await new Promise((r) => setTimeout(r, delay))
        try {
          const resp = await zai.audio.tts.create(
            withVoiceModel({
              input: chunk,
              voice,
              speed,
              response_format: 'wav',
              stream: false,
            }, 'tts'),
          )
          const buf = Buffer.from(new Uint8Array(await resp.arrayBuffer()))
          if (buf.length > 0) return buf
        } catch {
          /* retry the ladder */
        }
      }
      return null
    }
    // bounded concurrency: 4 in flight — fast for a lecture (≈ one
    // chunk's latency total) without hammering the provider
    const bufs: Array<Buffer | null> = []
    const CONC = 4
    for (let i = 0; i < chunks.length; i += CONC) {
      const group = chunks.slice(i, i + CONC)
      const got = await Promise.all(group.map((c) => synthChunk(c)))
      bufs.push(...got)
    }
    if (bufs.some((b) => !b || b.length === 0)) throw new Error('tts chunk failed')
    const wav = concatWavs(bufs as Buffer[], { pauses: chunks.map((c) => gapPauseMs(c)), tailMs: TAIL_MS })

    const c = cache()
    c.set(key, { buf: wav, at: Date.now() })
    if (c.size > CACHE_CAP) {
      const oldest = [...c.entries()].sort((a, b) => a[1].at - b[1].at)[0]
      if (oldest) c.delete(oldest[0])
    }
    return new NextResponse(new Uint8Array(wav), {
      status: 200,
      headers: { 'content-type': 'audio/wav', 'content-length': String(wav.length), 'cache-control': 'no-store' },
    })
  } catch (e) {
    if (e instanceof ZaiNotConfiguredError) {
      // v204: expected/handled condition → warn, not error (Vercel error-group noise)
      console.warn('[api/soc/tutor/voice POST] AI not configured')
      return NextResponse.json({ ok: false, code: 'not-configured', message: e.message }, { status: 503 })
    }
    console.error('[api/soc/tutor/voice POST]', e)
    return NextResponse.json({ ok: false, code: 'unavailable', message: 'voice unavailable — read the text instead' }, { status: 502 })
  }
}
