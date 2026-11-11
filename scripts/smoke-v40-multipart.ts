// LIVE: a >30 s spoken answer must split into parts and transcribe
// through the quota bucket with correct pacing (expect parts 2-3, and
// a total time that includes the refill gap for the 3rd token).
import ZAI from 'z-ai-web-dev-sdk'
import { concatWavs, splitTtsChunks } from '../src/lib/soc/interview-wav'

async function main() {
  const zai = await ZAI.create()
  const text =
    'Let me walk you through how I would handle a suspected phishing email from start to finish. ' +
    'First, when the alert lands in my queue, I do not touch anything yet — I read the ticket and check whether other analysts already reported something similar, because a single phish is annoying but a campaign is an incident. ' +
    'Second, I pull the raw email with full headers, never the forwarded copy, because forwarding strips the authentication results I need to see. ' +
    'I check the sender policy framework, domain keys identified mail, and domain-based message authentication reporting and conformance results, and I compare the sending domain against the display name — that mismatch is usually the first giveaway. ' +
    'Third, I detonate the URL or attachment in the sandbox, never on my workstation, and I record the hash and the redirect chain. ' +
    'Fourth, I sweep the mail gateway for every recipient of the same sender or subject line, because scope decides whether this is one ticket or twenty. ' +
    'Then I check whether anyone actually clicked, using proxy logs and the sandbox telemetry, and if anyone did, I escalate immediately with the affected user list, the indicators, and my recommended containment, which is usually resetting credentials and blocking the sender at the gateway. ' +
    'Finally, I document everything in the ticket so the next analyst on shift understands exactly what I saw, what I did, and what still needs watching.'
  const chunks = splitTtsChunks(text, 950)
  console.log(`generating a long spoken answer (${text.length} chars in ${chunks.length} TTS chunks)…`)
  const bufs: Buffer[] = []
  for (const chunk of chunks) {
    const tts = await zai.audio.tts.create({ input: chunk, voice: 'chuichui', response_format: 'wav', stream: false })
    bufs.push(Buffer.from(new Uint8Array(await tts.arrayBuffer())))
  }
  const wav = concatWavs(bufs)
  const durSec = (wav.length - 44) / (24000 * 2)
  console.log(`wav: ${wav.length} bytes ≈ ${durSec.toFixed(0)} s → expect ${Math.ceil(durSec / 28)} parts`)
  const t0 = Date.now()
  const r = await fetch('http://localhost:3000/api/soc/interview/transcribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ audio_base64: wav.toString('base64') }),
  })
  const j = (await r.json()) as { ok: boolean; text?: string; parts?: { total: number; done: number; failed: number }; code?: string; message?: string; retryInSec?: number }
  const dt = Date.now() - t0
  console.log(`status=${r.status} in ${(dt / 1000).toFixed(1)}s`)
  console.log(`ok=${j.ok} code=${j.code ?? '-'} parts=${JSON.stringify(j.parts)} retryInSec=${j.retryInSec ?? '-'}`)
  console.log(`text (${(j.text ?? '').length} chars): "${(j.text ?? j.message ?? '').slice(0, 300)}…"`)
  if (j.parts && j.parts.failed > 0) console.log('NOTE: partial failure — the client would offer retry/typed input')
}

main().catch((e) => { console.error('FATAL', (e as Error).message); process.exit(1) })
