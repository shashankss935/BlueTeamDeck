import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { getZai, ZaiNotConfiguredError } from '@/lib/soc/zai'
import { concatWavs, splitTtsChunks } from '@/lib/soc/interview-wav'
import { withVoiceModel } from '@/lib/soc/ai-model'
import { TUTOR_VOICE, tutorSpeed, isTutorKind, VOICE_TUTOR_MAX_TTS_CHARS, speakable, gapPauseMs, TAIL_MS, VOICE_PRESETS, clampTtsSpeed } from '@/lib/soc/tutor-voice'
import { spokenForTts } from '@/lib/soc/voice/spoken-normalizer'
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
    const raw = typeof body.text === 'string' ? body.text.trim() : ''
    const kind = isTutorKind(body.kind) ? body.kind : 'lecture'
    if (!raw) return NextResponse.json({ ok: false, message: 'text is required' }, { status: 400 })
    if (raw.length > VOICE_TUTOR_MAX_TTS_CHARS) {
      return NextResponse.json({ ok: false, message: `text too long (max ${VOICE_TUTOR_MAX_TTS_CHARS}) — narrate by section` }, { status: 400 })
    }
    // spokenForTts runs BEFORE speakable while newlines are intact so markdown
    // headers (###), table rows, code fences, and URLs are stripped cleanly
    // instead of speakable turning "#" into "number".
    const text = speakable(spokenForTts(raw)).replace(/\s+/g, ' ').trim()
    if (!text) return NextResponse.json({ ok: false, message: 'text is required' }, { status: 400 })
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

    // Charge AI budget ONCE per uncached TTS request (not per chunk).
    const { checkAndConsumeAiBudget, aiBudgetExceededPayload } = await import('@/lib/soc/ai-budget')
    const budget = await checkAndConsumeAiBudget(gate.actor)
    if (!budget.allowed) {
      return NextResponse.json(aiBudgetExceededPayload(budget), { status: 429 })
    }

    const chunks = splitTtsChunks(text)
    let notConfiguredErr: ZaiNotConfiguredError | null = null

    // v159 PARALLEL TTS: synthesize chunks concurrently (bounded to 4)
    // with a tight retry ladder so browser TTS fallback stays snappy.
    const synthChunk = async (chunk: string): Promise<Buffer | null> => {
      // NVIDIA Magpie FIRST when configured (bounded, no retries);
      // ZAI ladder below is the fallback, browser speechSynthesis last.
      const { nvidiaTtsSynthesize, nvidiaStatus } = await import('@/lib/soc/nvidia')
      if (nvidiaStatus().features.tts.enabled) {
        const nv = await nvidiaTtsSynthesize(
          { text: chunk, voice, speed },
          { timeoutMs: 8_000, maxRetries: 0 },
        ).catch(() => null)
        if (nv?.ok) return nv.data.wav
        if (nv && !nv.ok) console.warn(`[tutor/voice magpie] ${nv.message} code=${nv.code}${nv.status ? ` status=${nv.status}` : ''}${nv.model ? ` model=${nv.model}` : ''} attempts=${JSON.stringify(nv.attempts ?? [])}`)
      }
      let zai
      try {
        zai = await getZai()
      } catch (e) {
        if (e instanceof ZaiNotConfiguredError) {
          notConfiguredErr = e
          return null
        }
        return null
      }
      for (const delay of [0, 600]) {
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
          /* retry once then fail fast to browser TTS */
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
    const okPairs = chunks
      .map((chunk, i) => ({ chunk, buf: bufs[i] }))
      .filter((p): p is { chunk: string; buf: Buffer } => Boolean(p.buf && p.buf.length > 0))
    if (okPairs.length === 0) {
      if (notConfiguredErr) throw notConfiguredErr
      return NextResponse.json({ ok: false, code: 'unavailable', message: 'voice unavailable — read the text instead' }, { status: 502 })
    }
    const isPartial = okPairs.length < chunks.length
    const wav = concatWavs(okPairs.map((p) => p.buf), { pauses: okPairs.map((p) => gapPauseMs(p.chunk)), tailMs: TAIL_MS })

    if (!isPartial) {
      const c = cache()
      c.set(key, { buf: wav, at: Date.now() })
      if (c.size > CACHE_CAP) {
        const oldest = [...c.entries()].sort((a, b) => a[1].at - b[1].at)[0]
        if (oldest) c.delete(oldest[0])
      }
    }
    const headers: Record<string, string> = {
      'content-type': 'audio/wav',
      'content-length': String(wav.length),
      'cache-control': 'no-store',
    }
    if (isPartial) headers['x-tts-partial'] = '1'
    return new NextResponse(new Uint8Array(wav), { status: 200, headers })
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
