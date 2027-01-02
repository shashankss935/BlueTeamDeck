import { NextRequest, NextResponse } from 'next/server'
import { getZai, ZaiNotConfiguredError } from '@/lib/soc/zai'
import { splitWavForAsr, wavDurationSec } from '@/lib/soc/interview-wav'
import { asrQuotaAcquire, asrQuotaReportOk, asrQuotaReportRateLimited } from '@/lib/soc/asr-quota'
import { withVoiceModel } from '@/lib/soc/ai-model'
// v211.1: platform guard — per-IP throttle (20 asks/min: one per question
// by design, "ONE request per question" is the documented contract) + a
// 17 MiB body cap that matches the route's own MAX_BASE64_CHARS ceiling
// (the guard cap rejects oversized uploads BEFORE the JSON parse; the
// route's own 413 handling stays for the in-range-but-too-long audio).
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// ============================================================
// v129 Voice Tutor — POST /api/soc/tutor/ask { audio_base64 }
// → { ok, text, parts, segments, durationSec }
//
// Voice Q&A, step one: speech → text through the SAME measured
// quota funnel as the interview transcribe route (one ASR cadence
// for the whole process — the v40 lesson: parallel funnels trip
// each other's buckets). Contract copied verbatim from there:
//   • ONE request per question (record, then upload once)
//   • ≤28 s segments, quota-paced, 429 → exponential cool-down
//   • partial success is REAL success (parts.done/failed)
//   • quota exhaustion → ok:false code:'quota' + retryInSec so
//     the client can retry the SAME audio (no re-recording), or
//     the analyst can type the question instead
// The ANSWER comes from the ask-question AI task and is spoken
// back through /api/soc/tutor/voice — neither happens here.
// ============================================================

const MAX_BASE64_CHARS = 16 * 1024 * 1024
/** wall-clock budget for ONE question's transcription incl. quota waits */
const ASK_ASR_BUDGET_MS = 200_000
const SEGMENT_ATTEMPTS = 3

/** Deterministic offline stub — route contract testable without the SDK
 *  under NODE_ENV=test (same convention as the interview transcribe route). */
const TEST_STUB = process.env.NODE_ENV === 'test' && process.env.SOC_TUTOR_ASR_TEST !== '1'

interface SegmentResult {
  text: string
  ok: boolean
  /** true when the service answered 200 but heard no speech — the audio,
   *  not the quota, is the problem (retrying cannot help). */
  empty?: boolean
}

async function transcribeSegment(wav: Buffer, index: number, total: number): Promise<SegmentResult> {
  if (TEST_STUB) {
    await new Promise((r) => setTimeout(r, 1))
    // v150 test seam: SOC_TUTOR_ASR_EMPTY simulates the service answering
    // 200-with-empty-text (no speech) — the "no-speech" route contract.
    if (process.env.SOC_TUTOR_ASR_EMPTY === '1') return { text: '', ok: false, empty: true }
    return { text: `stub part ${index + 1} of ${total}`, ok: true }
  }
  // NVIDIA Parakeet FIRST when configured (bounded, no retries);
  // ZAI ladder is the fallback. Honest no-op when NVIDIA is unset or
  // the hosted endpoint rejects the model/key.
  const { nvidiaAsrTranscribe, nvidiaStatus } = await import('@/lib/soc/nvidia')
  if (nvidiaStatus().features.asr.enabled) {
    const nv = await nvidiaAsrTranscribe(
      { audioBase64: wav.toString('base64') },
      { timeoutMs: 15_000, maxRetries: 0 },
    ).catch(() => null)
    if (nv?.ok) {
      const text = nv.data.text.replace(/\s+/g, ' ').trim()
      if (text.length > 0) return { text, ok: true }
      // Parakeet returned empty text — fall through to ZAI ASR.
    }
  }
  const zai = await getZai()
  for (let attempt = 1; attempt <= SEGMENT_ATTEMPTS; attempt++) {
    const gotSlot = await asrQuotaAcquire(ASK_ASR_BUDGET_MS)
    if (!gotSlot) return { text: '', ok: false }
    try {
      const resp = await zai.audio.asr.create(withVoiceModel({ file_base64: wav.toString('base64') }, 'asr'))
      asrQuotaReportOk()
      const text = (resp.text ?? '').replace(/\s+/g, ' ').trim()
      return { text, ok: text.length > 0, empty: text.length === 0 }
    } catch (e) {
      const msg = (e as Error)?.message ?? ''
      if (msg.includes('429')) {
        asrQuotaReportRateLimited()
        continue
      }
      if (attempt < SEGMENT_ATTEMPTS) await new Promise((r) => setTimeout(r, 900))
    }
  }
  return { text: '', ok: false }
}

export async function POST(req: NextRequest) {
  // v211.1: throttle + cap first. The guard's 429/413 responses carry
  // {ok:false,error} + Retry-After — the client treats any non-2xx as a
  // failed voice turn and falls back to typing the question, which is
  // exactly the graceful degradation the route already promises.
  const gate = await guard(req, { route: 'tutor-ask', limit: 20, windowMs: 60_000, maxBodyBytes: 17 * 1024 * 1024 })
  if (!gate.ok) return gate.response!
  const { serverGuideGate } = await import('@/lib/soc/server-guide-gate')
  const { GUIDE_MODE_HEADER } = await import('@/lib/soc/shared/guide-modes')
  const guideGate = await serverGuideGate({ clientMode: req.headers.get(GUIDE_MODE_HEADER), actor: gate.actor ?? null })
  if (guideGate.off && guideGate.reason === 'certification') {
    return NextResponse.json({ ok: false, code: 'guide-off', message: 'Voice tutor is locked while a certification exam attempt is open.' }, { status: 403 })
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
    /** 200-but-empty parts: the service heard NO SPEECH (silence or
     *  noise). Distinct from a 429 — a retry of the same audio cannot
     *  succeed, so it must not be reported as a quota problem. */
    let noSpeech = 0
    for (let i = 0; i < segments.length; i++) {
      const r = await transcribeSegment(segments[i]!, i, segments.length)
      if (r.ok) texts.push(r.text)
      else if (r.empty) noSpeech += 1
      else failed += 1
    }
    const text = texts.join(' ').replace(/\s+/g, ' ').trim()
    const total = segments.length
    // All parts came back 200-but-empty: the audio carried no speech.
    // The pre-v150 bug reported this as code:'quota' ("retry in a
    // minute") — a retry that can never succeed and burns real quota
    // on silence. Say what actually happened instead.
    if (noSpeech === total && total > 0) {
      return NextResponse.json(
        {
          ok: false,
          code: 'no-speech',
          message: 'no speech detected in the recording — check the mic and speak, then record again',
          parts: { total, done: 0, failed: 0 },
          durationSec,
        },
        { status: 200 },
      )
    }
    if (failed === total && total > 0) {
      return NextResponse.json(
        {
          ok: false,
          code: 'quota',
          message: 'the transcription service needs a moment — retry with the same audio, or type your question',
          parts: { total, done: 0, failed },
          durationSec,
          retryInSec: 60,
        },
        { status: 200 },
      )
    }
    return NextResponse.json({ ok: true, text, parts: { total, done: total - failed - noSpeech, failed }, segments: total, durationSec })
  } catch (e) {
    if (e instanceof ZaiNotConfiguredError) {
      // v204: expected/handled condition → warn, not error (Vercel error-group noise)
      console.warn('[api/soc/tutor/ask POST] AI not configured')
      return NextResponse.json({ ok: false, code: 'not-configured', message: e.message }, { status: 503 })
    }
    console.error('[api/soc/tutor/ask POST]', e)
    return NextResponse.json({ ok: false, code: 'unavailable', message: 'transcription unavailable — try again, or type your question' }, { status: 502 })
  }
}
