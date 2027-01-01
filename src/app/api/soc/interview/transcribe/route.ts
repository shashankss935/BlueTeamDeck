import { NextRequest, NextResponse } from 'next/server'
import { getZai, ZaiNotConfiguredError } from '@/lib/soc/zai'
import { splitWavForAsr, wavDurationSec } from '@/lib/soc/interview-wav'
import { asrQuotaAcquire, asrQuotaReportOk, asrQuotaReportRateLimited } from '@/lib/soc/asr-quota'
// v211.1: platform guard — per-IP throttle (10 uploads/min: ONE request
// per ANSWER is the v40 contract; 10/min already tolerates a candidate
// re-answering quickly) + a 17 MiB body cap matching the route's own
// MAX_BASE64_CHARS ceiling. The client treats any non-2xx as a failed
// transcription and offers typed answers — graceful degradation kept.
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v40 Interview Room — candidate speech (ASR), quota-paced.
//
// MEASURED UPSTREAM LIMITS (see src/lib/soc/asr-quota.ts):
//   • files must be 0–30 s (error 1214) → long takes are split
//     at natural pauses into ≤ 28 s segments;
//   • ~2 rapid calls, then 429 for minutes. The v39 pipeline
//     fired one ASR call per part WHILE the candidate was
//     still speaking, which tripped the quota mid-answer and
//     returned empty text — the "transcription came back
//     empty" failure.
//
// THE v40 CONTRACT:
//   • ONE request per ANSWER (the client records the whole
//     take, then uploads it once — zero ASR traffic while
//     the candidate speaks);
//   • every segment call goes through the global quota
//     bucket, which paces to the measured cadence and backs
//     off exponentially on 429 instead of dogpiling;
//   • partial success is REAL success: parts that transcribed
//     are returned (parts.done/total/failed), so the client
//     can offer "keep what landed" instead of throwing the
//     answer away;
//   • the response never fails with a generic 502 unless the
//     audio itself is unusable — quota exhaustion surfaces as
//     ok:false code:'quota' so the client can offer a RETRY
//     with the same audio (no re-recording) once the bucket
//     refills.
// ============================================================

const MAX_BASE64_CHARS = 16 * 1024 * 1024 // ~12MB audio — far above any sane answer
/** total wall-clock budget for ONE answer's transcription, including
 *  quota waits. A 3-part answer at worst cadence ≈ 2×45 s + call time. */
const TRANSCRIBE_BUDGET_MS = 200_000
/** per-segment attempts AFTER a 429 (the bucket's cool-down does the waiting) */
const SEGMENT_ATTEMPTS = 3

/** Deterministic offline stub — same convention as the room route (AI forced
 *  off under NODE_ENV=test) so the route contract is testable without the
 *  SDK: each segment returns its part number, proving split + join. */
const TEST_STUB = process.env.NODE_ENV === 'test' && process.env.SOC_INTERVIEW_ASR_TEST !== '1'

interface SegmentResult {
  text: string
  ok: boolean
}

async function transcribeSegment(wav: Buffer, index: number, total: number): Promise<SegmentResult> {
  if (TEST_STUB) {
    await new Promise((r) => setTimeout(r, 1))
    return { text: `stub part ${index + 1} of ${total}`, ok: true }
  }
  const { nvidiaAsrTranscribe, nvidiaStatus } = await import('@/lib/soc/nvidia')
  if (nvidiaStatus().features.asr.enabled) {
    const nv = await nvidiaAsrTranscribe(
      { audioBase64: wav.toString('base64') },
      { timeoutMs: 15_000, maxRetries: 0 },
    ).catch(() => null)
    if (nv?.ok) {
      const text = nv.data.text.replace(/\s+/g, ' ').trim()
      return { text, ok: text.length > 0 }
    }
  }
  const zai = await getZai()
  for (let attempt = 1; attempt <= SEGMENT_ATTEMPTS; attempt++) {
    const gotSlot = await asrQuotaAcquire(TRANSCRIBE_BUDGET_MS)
    if (!gotSlot) return { text: '', ok: false } // budget spent — give this part up
    try {
      const resp = await zai.audio.asr.create({ file_base64: wav.toString('base64') })
      asrQuotaReportOk()
      const text = (resp.text ?? '').replace(/\s+/g, ' ').trim()
      // an empty-but-200 answer means the service heard no speech in this
      // part — count it as a (soft) miss but NOT a quota problem
      return { text, ok: text.length > 0 }
    } catch (e) {
      const msg = (e as Error)?.message ?? ''
      if (msg.includes('429')) {
        asrQuotaReportRateLimited()
        continue // cool-down is tracked in the bucket; retry after it
      }
      // transient network/service error — brief pause, one more shot
      if (attempt < SEGMENT_ATTEMPTS) await new Promise((r) => setTimeout(r, 900))
    }
  }
  return { text: '', ok: false }
}

export async function POST(req: NextRequest) {
  const gate = await guard(req, { route: 'interview-transcribe', limit: 10, windowMs: 60_000, maxBodyBytes: 17 * 1024 * 1024 })
  if (!gate.ok) return gate.response!
  const { serverGuideGate } = await import('@/lib/soc/server-guide-gate')
  const { GUIDE_MODE_HEADER } = await import('@/lib/soc/shared/guide-modes')
  const guideGate = await serverGuideGate({ clientMode: req.headers.get(GUIDE_MODE_HEADER), actor: gate.actor ?? null })
  if (guideGate.off && guideGate.reason === 'certification') {
    return NextResponse.json({ ok: false, code: 'guide-off', message: 'Voice features are locked while a certification exam attempt is open.' }, { status: 403 })
  }
  try {
    const body = (gate.body ?? {}) as { audio_base64?: unknown }
    const audio = typeof body.audio_base64 === 'string' ? body.audio_base64 : ''
    if (!audio || audio.length < 512) {
      return NextResponse.json({ ok: false, code: 'bad-request', message: 'audio_base64 is required' }, { status: 400 })
    }
    if (audio.length > MAX_BASE64_CHARS) {
      return NextResponse.json({ ok: false, code: 'too-long', message: 'recording too long' }, { status: 413 })
    }
    const wav = Buffer.from(audio, 'base64')
    const durationSec = wavDurationSec(wav)
    if (!durationSec) {
      return NextResponse.json({ ok: false, code: 'bad-request', message: 'audio must be a valid WAV file' }, { status: 400 })
    }
    if (!TEST_STUB) {
      const { checkAndConsumeAiBudget, aiBudgetExceededPayload } = await import('@/lib/soc/ai-budget')
      const budget = await checkAndConsumeAiBudget(gate.actor)
      if (!budget.allowed) {
        return NextResponse.json(aiBudgetExceededPayload(budget), { status: 429 })
      }
    }
    const segments = splitWavForAsr(wav)
    const texts: string[] = []
    let failed = 0
    for (let i = 0; i < segments.length; i++) {
      const r = await transcribeSegment(segments[i]!, i, segments.length)
      if (r.ok) texts.push(r.text)
      else if (r.text) texts.push(r.text) // 200-but-empty: keep placeholder-free, just skip
      else failed += 1
    }
    const text = texts.join(' ').replace(/\s+/g, ' ').trim()
    const total = segments.length
    const done = total - failed
    // Quota exhaustion (every part 429ed): the client keeps the audio and
    // can retry in a minute — tell it exactly that, with retryAfterMs hint.
    if (failed === total && total > 0) {
      return NextResponse.json(
        {
          ok: false,
          code: 'quota',
          message: 'the transcription service needs a moment — retry with the same audio, or type your answer',
          parts: { total, done: 0, failed },
          durationSec,
          retryInSec: 60,
        },
        { status: 200 }, // 200 + ok:false: the request itself was fine
      )
    }
    return NextResponse.json({ ok: true, text, parts: { total, done, failed }, segments: total, durationSec })
  } catch (e) {
    if (e instanceof ZaiNotConfiguredError) {
      // v204: expected/handled condition → warn, not error (Vercel error-group noise)
      console.warn('[api/soc/interview/transcribe POST] AI not configured')
      return NextResponse.json({ ok: false, code: 'not-configured', message: e.message }, { status: 503 })
    }
    console.error('[api/soc/interview/transcribe POST]', e)
    return NextResponse.json(
      { ok: false, code: 'unavailable', message: 'transcription unavailable — try again, or type your answer' },
      { status: 502 },
    )
  }
}
