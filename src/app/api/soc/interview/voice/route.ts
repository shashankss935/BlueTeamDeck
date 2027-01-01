import { NextRequest, NextResponse } from 'next/server'
import { getZai, ZaiNotConfiguredError } from '@/lib/soc/zai'
import { createHash } from 'crypto'
import { LEVEL_PERSONA, type InterviewLevel } from '@/lib/soc/interview-bank'
import { concatWavs, splitTtsChunks } from '@/lib/soc/interview-wav'
import { speakable, gapPauseMs, speechSpeed, isSpeechKind, TAIL_MS, type SpeechKind } from '@/lib/soc/interview-speech'
// v211.1: platform guard — per-IP throttle (40 lines/min: interview
// exchanges are multi-line; replays hit the LRU cache) + 64 KiB cap
// (text is capped at 4000 chars by the route anyway).
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v38 Interview Room — interviewer voice (TTS).
// Speaks panel lines as natural WAV audio. Persona picks the
// voice per level; text over the 1024-char API limit is split
// on sentence boundaries and the WAVs are concatenated with
// short breathing pauses, then loudness-normalized so every
// interviewer sits at the same perceived volume. A small
// LRU cache keeps "repeat question" instant and free.
//
// v38 smoothness work (the "Siri/Alexa" pass):
//   • speakable() rewrites technical tokens the engine
//     mispronounces (ATT&CK, e.g., %, →, bare ampersands…)
//     into natural spoken English before synthesis;
//   • a 90 ms lead-in breath + the existing pauses remove
//     the clipped, machine-gun line starts;
//   • voices/speeds are audition-measured (scripts/measure-tts.ts).
//
// v46 humanization pass (the "human panelist" pass):
//   • lines carry a KIND (question / ack / bridge) — acks are
//     spoken a touch faster (conversational interjections),
//     round bridges a touch slower (deliberate transitions);
//   • inter-part pauses come from the PREVIOUS part's final
//     punctuation (sentence 300 ms, clause 200 ms) with a
//     deterministic ±40 ms breathing wobble — no more
//     metronome rhythm between synthesized parts;
//   • a 140 ms tail after the last part so line ENDS don't
//     clip (the v38 lead-in fixed starts);
//   • speakable() now also folds em-dashes, ellipses and
//     markdown emphasis into spoken clause breaks.
// ============================================================

interface CacheEntry { buf: Buffer; at: number }
const g = globalThis as unknown as { __socTtsCache?: Map<string, CacheEntry> }
function cache(): Map<string, CacheEntry> {
  if (!g.__socTtsCache) g.__socTtsCache = new Map()
  return g.__socTtsCache
}

const CACHE_CAP = 96
const CACHE_TTL_MS = 2 * 60 * 60 * 1000
const MAX_TTS_CHARS = 4000

export async function POST(req: NextRequest) {
  // v211.1: named `gate` — this module uses `g` for its globalThis cache alias.
  // A throttled client falls back to the browser speechSynthesis interviewer
  // voice (v206 voice-fallback) — the interview keeps running locally.
  const gate = await guard(req, { route: 'interview-voice', limit: 40, windowMs: 60_000, maxBodyBytes: 65_536 })
  if (!gate.ok) return gate.response!
  const { serverGuideGate } = await import('@/lib/soc/server-guide-gate')
  const { GUIDE_MODE_HEADER } = await import('@/lib/soc/shared/guide-modes')
  const guideGate = await serverGuideGate({ clientMode: req.headers.get(GUIDE_MODE_HEADER), actor: gate.actor ?? null })
  if (guideGate.off && guideGate.reason === 'certification') {
    return NextResponse.json({ ok: false, code: 'guide-off', message: 'Voice features are locked while a certification exam attempt is open.' }, { status: 403 })
  }
  try {
    const body = (gate.body ?? {}) as { text?: unknown; level?: unknown; kind?: unknown }
    const raw = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : ''
    const level = body.level
    // v46: the line's delivery kind — unknown values fall back to 'question'
    const kind: SpeechKind = isSpeechKind(body.kind) ? body.kind : 'question'
    if (!raw) return NextResponse.json({ ok: false, message: 'text is required' }, { status: 400 })
    if (raw.length > MAX_TTS_CHARS) {
      return NextResponse.json({ ok: false, message: `text too long (max ${MAX_TTS_CHARS})` }, { status: 400 })
    }
    const persona =
      level === 'L1' || level === 'L2' || level === 'L3' ? LEVEL_PERSONA[level as InterviewLevel] : LEVEL_PERSONA.L1
    const text = speakable(raw)
    const speed = speechSpeed(kind, persona.speed)

    // cache lookup — identical line + voice + delivery returns instantly
    const key = createHash('sha1').update(`${persona.voice}|${speed}|${text}`).digest('hex')
    const hit = cache().get(key)
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return new NextResponse(new Uint8Array(hit.buf), {
        status: 200,
        headers: { 'content-type': 'audio/wav', 'content-length': String(hit.buf.length), 'cache-control': 'no-store' },
      })
    }

    const chunks = splitTtsChunks(text)
    const bufs: Buffer[] = []
    for (const chunk of chunks) {
      let buf: Buffer | null = null
      let lastErr: unknown = null
      const { checkAndConsumeAiBudget, aiBudgetExceededPayload } = await import('@/lib/soc/ai-budget')
      const budget = await checkAndConsumeAiBudget(gate.actor)
      if (!budget.allowed) {
        return NextResponse.json(aiBudgetExceededPayload(budget), { status: 429 })
      }
      // NVIDIA Magpie FIRST when configured (bounded); ZAI fallback.
      const { nvidiaTtsSynthesize, nvidiaStatus } = await import('@/lib/soc/nvidia')
      if (nvidiaStatus().features.tts.enabled) {
        const nv = await nvidiaTtsSynthesize(
          { text: chunk, speed },
          { timeoutMs: 12_000, maxRetries: 0 },
        ).catch(() => null)
        if (nv?.ok) buf = nv.data.wav
      }
      const zai = buf ? null : await getZai()
      for (const delay of buf ? [] : [0, 900, 2200]) {
        if (delay > 0) await new Promise((r) => setTimeout(r, delay))
        try {
          const resp = await zai!.audio.tts.create({
            input: chunk,
            voice: persona.voice,
            speed,
            response_format: 'wav',
            stream: false,
          })
          buf = Buffer.from(new Uint8Array(await resp.arrayBuffer()))
          break
        } catch (err) {
          lastErr = err
        }
      }
      if (!buf) throw lastErr ?? new Error('tts failed')
      bufs.push(buf)
    }
    // 90 ms lead-in breath (unclipped line starts); pauses BETWEEN parts are
    // punctuation-aware with a breathing wobble (v46) instead of one fixed
    // beat; a 140 ms tail keeps line ends from clipping; loudness
    // normalization across the line so every interviewer sits at the same
    // perceived volume
    const pauses = bufs.slice(0, -1).map((_, i) => gapPauseMs(chunks[i] ?? ''))
    const wav = concatWavs(bufs, { pauses, leadInMs: 90, tailMs: TAIL_MS, targetRms: 0.1 })

    // simple LRU trim
    const c = cache()
    if (c.size >= CACHE_CAP) {
      const oldest = [...c.entries()].sort((a, b) => a[1].at - b[1].at)[0]!
      c.delete(oldest[0])
    }
    c.set(key, { buf: wav, at: Date.now() })

    return new NextResponse(new Uint8Array(wav), {
      status: 200,
      headers: { 'content-type': 'audio/wav', 'content-length': String(wav.length), 'cache-control': 'no-store' },
    })
  } catch (e) {
    if (e instanceof ZaiNotConfiguredError) {
      // v57: the #1 downloaded-copy failure — tell the user exactly
      // how to turn AI voice on instead of a bare 503.
      // v204: expected/handled condition → console.warn, not error —
      // console.error created a permanent Vercel runtime-error group
      // for a state the client already handles (subtitle fallback).
      console.warn('[api/soc/interview/voice POST] AI not configured')
      return NextResponse.json({ ok: false, code: 'not-configured', message: e.message }, { status: 503 })
    }
    console.error('[api/soc/interview/voice POST]', e)
    // client falls back to subtitle-only mode
    return NextResponse.json({ ok: false, message: 'interviewer voice unavailable' }, { status: 503 })
  }
}
