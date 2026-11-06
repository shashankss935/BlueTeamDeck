import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// ============================================================
// v31 Interview Room — candidate speech (ASR).
// Receives a base64 WAV (16 kHz mono, client-encoded from the
// mic stream) and returns the transcript the panel will grade.
// The client always lets the analyst review/edit the transcript
// before submitting — ASR is an input method, not the verdict.
// ============================================================

const MAX_BASE64_CHARS = 16 * 1024 * 1024 // ~12MB audio — far above any sane answer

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
    const zai = await ZAI.create()
    const resp = await zai.audio.asr.create({ file_base64: audio })
    const text = (resp.text ?? '').replace(/\s+/g, ' ').trim()
    return NextResponse.json({ ok: true, text })
  } catch (e) {
    console.error('[api/soc/interview/transcribe POST]', e)
    return NextResponse.json({ ok: false, message: 'transcription unavailable — type your answer instead' }, { status: 502 })
  }
}
