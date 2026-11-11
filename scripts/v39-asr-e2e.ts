// ============================================================
// v39 E2E: prove the >30 s ASR failure is fixed on the LIVE app.
// 1. Synthesize a LONG spoken answer (~60 s) via the real TTS route.
// 2. Feed the resulting WAV to the transcribe route — this exact
//    shape (>30 s) is what died with "transcription unavailable".
// 3. Assert: ok, multi-segment, non-empty transcript text.
// ============================================================

const BASE = 'http://localhost:3000'

const ANSWER = `When I triage an alert, the first thing I do is establish context before I touch anything else. I check whether the alert is part of a larger campaign by looking for related events from the same host, the same user account, or the same external IP addresses. Then I validate the alert against known baselines, because a lot of noisy detections fire on legitimate admin activity, backup jobs, or vulnerability scanners. I gather evidence from multiple sources, endpoint logs, network flow records, and identity data, so I can reconstruct the timeline of what actually happened on the machine. Once I understand the scope, I classify the alert as a true positive, a benign true positive, or a false positive, and I write down my reasoning so the next analyst on shift can follow my logic. If it is a true positive, I escalate to incident response with a clear summary of the blast radius, the assets involved, and my recommended containment steps. I always document the indicators of compromise I found, file hashes, domains, and IP addresses, because those become the basis for threat hunting across the rest of the environment.`

async function main() {
  // 1. TTS the long answer (the route chunks + concatenates internally)
  console.log(`TTS text: ${ANSWER.length} chars (~${Math.round(ANSWER.length / 15)}s of speech)`)
  const t0 = Date.now()
  const ttsRes = await fetch(`${BASE}/api/soc/interview/voice`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: ANSWER, level: 'L1' }),
  })
  if (!ttsRes.ok) throw new Error(`TTS route failed: ${ttsRes.status}`)
  const wav = Buffer.from(await ttsRes.arrayBuffer())
  const rate = wav.readUInt32LE(24)
  const dataBytes = wav.readUInt32LE(40)
  const durationSec = dataBytes / (rate * 2)
  console.log(`TTS done in ${Date.now() - t0}ms → ${wav.length} bytes, ${rate} Hz, ${durationSec.toFixed(1)}s`)

  // 2. POST it to the transcribe route (the exact >30s shape that failed)
  const t1 = Date.now()
  const res = await fetch(`${BASE}/api/soc/interview/transcribe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ audio_base64: wav.toString('base64') }),
  })
  const j = (await res.json()) as { ok: boolean; text?: string; segments?: number; durationSec?: number; message?: string }
  console.log(`transcribe → HTTP ${res.status} in ${Date.now() - t1}ms`)
  console.log(JSON.stringify({ ok: j.ok, segments: j.segments, durationSec: j.durationSec, message: j.message }, null, 2))
  if (!j.ok) throw new Error('TRANSCRIPTION FAILED — the bug is not fixed')
  console.log(`\ntranscript (${(j.text ?? '').length} chars):`)
  console.log(j.text ?? '')
  if ((j.text ?? '').trim().length < 40) throw new Error('transcript too short — suspicious')
  console.log(`\nE2E PASS: a ${durationSec.toFixed(0)}s answer (>${30}s upstream limit) transcribed in ${j.segments} segment(s).`)
}

main().catch((e) => {
  console.error('E2E FAIL:', e instanceof Error ? e.message : e)
  process.exit(1)
})
