import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { createHash } from 'crypto'
import { LEVEL_PERSONA, type InterviewLevel } from '@/lib/soc/interview-bank'
import { concatWavs, splitTtsChunks } from '@/lib/soc/interview-wav'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// ============================================================
// v31 Interview Room — interviewer voice (TTS).
// Speaks panel lines as natural WAV audio. Persona picks the
// voice per level; text over the 1024-char API limit is split
// on sentence boundaries and the WAVs are concatenated with
// short breathing pauses, then loudness-normalized so every
// interviewer sits at the same perceived volume (TTS voices
// differ up to 2.4× in RMS out of the box). Small LRU cache so
// "repeat question" is instant and free.
// ============================================================

interface CacheEntry { buf: Buffer; at: number }
const g = globalThis as unknown as { __socTtsCache?: Map<string, CacheEntry> }
function cache(): Map<string, CacheEntry> {
  if (!g.__socTtsCache) g.__socTtsCache = new Map()
  return g.__socTtsCache
}

const CACHE_CAP = 48
const CACHE_TTL_MS = 2 * 60 * 60 * 1000
const MAX_TTS_CHARS = 4000

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: unknown; level?: unknown }
    const text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : ''
    const level = body.level
    if (!text) return NextResponse.json({ ok: false, message: 'text is required' }, { status: 400 })
    if (text.length > MAX_TTS_CHARS) {
      return NextResponse.json({ ok: false, message: `text too long (max ${MAX_TTS_CHARS})` }, { status: 400 })
    }
    const persona =
      level === 'L1' || level === 'L2' || level === 'L3' ? LEVEL_PERSONA[level as InterviewLevel] : LEVEL_PERSONA.L1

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
      const resp = await zai.audio.tts.create({
        input: chunk,
        voice: persona.voice,
        speed: persona.speed,
        response_format: 'wav',
        stream: false,
      })
      const arrayBuffer = await resp.arrayBuffer()
      bufs.push(Buffer.from(new Uint8Array(arrayBuffer)))
    }
    // sentence-boundary splits get a natural breathing pause, and the whole
    // line is loudness-normalized so the quiet voices stop sounding muffled
    const wav = concatWavs(bufs, { pauseMs: 260, targetRms: 0.1 })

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
