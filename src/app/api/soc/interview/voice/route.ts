import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { createHash } from 'crypto'
import { LEVEL_PERSONA, type InterviewLevel } from '@/lib/soc/interview-bank'
import { concatWavs, splitTtsChunks } from '@/lib/soc/interview-wav'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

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

/** Rewrite text so the TTS engine pronounces it correctly and smoothly.
 *  Ordered, case-aware, conservative: only tokens that measurably break
 *  pronunciation or cadence get rewritten. */
function speakable(text: string): string {
  let t = text
  // the ATT&CK framework — the raw ampersand garbles the whole name
  t = t.replace(/ATT&CK/gi, 'ATT and CK')
  // remaining bare ampersands read as "and" (e.g. "R&D", "S&P")
  t = t.replace(/ & /g, ' and ').replace(/&/g, ' and ')
  // arrows and comparison symbols appear in prompt copy
  t = t.replace(/→/g, ' to ').replace(/<->/g, ' to ').replace(/=>/g, ' to ')
  // percentages and hashes
  t = t.replace(/(\d)\s*%/g, '$1 percent')
  t = t.replace(/#/g, ' number ')
  // latin abbreviations the engine reads letter-by-letter or skips
  t = t.replace(/\be\.g\.,?/gi, 'for example,')
  t = t.replace(/\bi\.e\.,?/gi, 'that is,')
  t = t.replace(/\betc\./gi, 'et cetera')
  t = t.replace(/\bvs\.?\b/gi, 'versus')
  // C2 (command and control) spoken naturally
  t = t.replace(/\bC2\b/g, 'C-two')
  // collapse whitespace the rewrites may have produced
  return t.replace(/\s+/g, ' ').trim()
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: unknown; level?: unknown }
    const raw = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : ''
    const level = body.level
    if (!raw) return NextResponse.json({ ok: false, message: 'text is required' }, { status: 400 })
    if (raw.length > MAX_TTS_CHARS) {
      return NextResponse.json({ ok: false, message: `text too long (max ${MAX_TTS_CHARS})` }, { status: 400 })
    }
    const persona =
      level === 'L1' || level === 'L2' || level === 'L3' ? LEVEL_PERSONA[level as InterviewLevel] : LEVEL_PERSONA.L1
    const text = speakable(raw)

    // cache lookup — identical line + voice returns instantly
    const key = createHash('sha1').update(`${persona.voice}|${persona.speed}|${text}`).digest('hex')
    const hit = cache().get(key)
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return new NextResponse(new Uint8Array(hit.buf), {
        status: 200,
        headers: { 'content-type': 'audio/wav', 'content-length': String(hit.buf.length), 'cache-control': 'no-store' },
      })
    }

    const chunks = splitTtsChunks(text)
    const zai = await ZAI.create()
    const bufs: Buffer[] = []
    for (const chunk of chunks) {
      // the TTS API rate-limits in bursts (429) — retry with backoff so a
      // transient throttle never kills the interviewer mid-interview
      let buf: Buffer | null = null
      let lastErr: unknown = null
      for (const delay of [0, 900, 2200]) {
        if (delay > 0) await new Promise((r) => setTimeout(r, delay))
        try {
          const resp = await zai.audio.tts.create({
            input: chunk,
            voice: persona.voice,
            speed: persona.speed,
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
    // 90 ms lead-in breath (unclipped line starts), 260 ms pauses between
    // sentence-boundary splits, loudness normalization across the line so
    // every interviewer sits at the same perceived volume
    const wav = concatWavs(bufs, { pauseMs: 260, leadInMs: 90, targetRms: 0.1 })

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
    console.error('[api/soc/interview/voice POST]', e)
    // client falls back to subtitle-only mode
    return NextResponse.json({ ok: false, message: 'interviewer voice unavailable' }, { status: 503 })
  }
}
