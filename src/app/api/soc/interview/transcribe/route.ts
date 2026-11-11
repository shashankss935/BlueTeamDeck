import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { splitWavForAsr, wavDurationSec } from '@/lib/soc/interview-wav'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// ============================================================
// v39 Interview Room — candidate speech (ASR), segmented.
//
// ROOT CAUSE this route now owns: the upstream ASR service rejects
// any file longer than 30 s (error 1214 "transcriptions文件时长限
// 制为0-30秒"). Spoken interview answers regularly run 1–2 minutes,
// so every long answer died with "transcription unavailable".
//
// The fix: split the WAV at the QUIETEST pause windows into ≤ 28 s
// segments, transcribe them SEQUENTIALLY (parallel calls trip the
// service's burst throttle), retry each once with backoff, and join
// the texts. The client recorder additionally pipelines segments
// while the candidate is still speaking — this route is the
// format-agnostic safety net that makes ANY upload transcribable.
//
// The client always lets the analyst review/edit the transcript
// before it counts — ASR is an input method, not the verdict.
// ============================================================

const MAX_BASE64_CHARS = 16 * 1024 * 1024 // ~12MB audio — far above any sane answer
const SEGMENT_RETRIES = 1 // one backoff retry per segment absorbs transient failures
const SEGMENT_RETRY_MS = 900

/** Deterministic offline stub — same convention as the room route (AI forced
 *  off under NODE_ENV=test) so the route contract is testable without the
 *  SDK: each segment returns its part number, proving split + join. */
const TEST_STUB = process.env.NODE_ENV === 'test' && process.env.SOC_INTERVIEW_ASR_TEST !== '1'

async function transcribeSegment(wav: Buffer, index: number, total: number): Promise<string> {
  if (TEST_STUB) {
    await new Promise((r) => setTimeout(r, 1))
    return `stub part ${index + 1} of ${total}`
  }
  const zai = await ZAI.create()
  const resp = await zai.audio.asr.create({ file_base64: wav.toString('base64') })
  return (resp.text ?? '').replace(/\s+/g, ' ').trim()
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { audio_base64?: unknown }
    const audio = typeof body.audio_base64 === 'string' ? body.audio_base64 : ''
    if (!audio || audio.length < 512) {
      return NextResponse.json({ ok: false, message: 'audio_base64 is required' }, { status: 400 })
    }
    if (audio.length > MAX_BASE64_CHARS) {
      return NextResponse.json({ ok: false, message: 'recording too long' }, { status: 413 })
    }
    const wav = Buffer.from(audio, 'base64')
    const durationSec = wavDurationSec(wav)
    if (!durationSec) {
      return NextResponse.json({ ok: false, message: 'audio must be a valid WAV file' }, { status: 400 })
    }
    const segments = splitWavForAsr(wav)
    const texts: string[] = []
    for (let i = 0; i < segments.length; i++) {
      let text = ''
      try {
        text = await transcribeSegment(segments[i]!, i, segments.length)
      } catch {
        // one retry with backoff — the ASR backend throttles in bursts
        await new Promise((r) => setTimeout(r, SEGMENT_RETRY_MS))
        text = await transcribeSegment(segments[i]!, i, segments.length)
      }
      if (text) texts.push(text)
    }
    const text = texts.join(' ').replace(/\s+/g, ' ').trim()
    return NextResponse.json({ ok: true, text, segments: segments.length, durationSec })
  } catch (e) {
    console.error('[api/soc/interview/transcribe POST]', e)
    return NextResponse.json({ ok: false, message: 'transcription unavailable — try again, or type your answer' }, { status: 502 })
  }
}
