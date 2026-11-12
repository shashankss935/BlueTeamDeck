// ============================================================
// Probe the ASR service's rate limit: how many calls in a row
// before 429? How long until the bucket refills? Does a TTS
// call eat from the same bucket?
// ============================================================
import ZAI from 'z-ai-web-dev-sdk'

function makeWav(samples: Float32Array, sampleRate: number): Buffer {
  const buffer = Buffer.alloc(44 + samples.length * 2)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + samples.length * 2, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(samples.length * 2, 40)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0))
    buffer.writeInt16LE(s < 0 ? s * 0x8000 : s * 0x7fff, 44 + i * 2)
  }
  return buffer
}

// 2 s of a quiet tone-modulated "speech-like" signal at 16 kHz
function speechish(sec: number, rate = 16000): Float32Array {
  const n = Math.floor(sec * rate)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const env = 0.5 * (1 + Math.sin(2 * Math.PI * 3 * t)) // 3 Hz syllable envelope
    out[i] = 0.4 * env * Math.sin(2 * Math.PI * 220 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 27 * t))
  }
  return out
}

async function main() {
  const zai = await ZAI.create()
  const wav = makeWav(speechish(2), 16000)
  const b64 = wav.toString('base64')

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

  console.log('--- burst test: 8 ASR calls back-to-back ---')
  let ok = 0
  let rateLimited = 0
  for (let i = 0; i < 8; i++) {
    try {
      const resp = await zai.audio.asr.create({ file_base64: b64 })
      ok++
      const text = (resp.text ?? '').trim()
      console.log(`call ${i + 1}: OK chars=${text.length}`)
    } catch (e) {
      const msg = (e as Error).message ?? ''
      rateLimited++
      console.log(`call ${i + 1}: FAIL ${msg.includes('429') ? 'RATE-LIMITED(429)' : msg.slice(0, 120)}`)
    }
  }
  console.log(`burst done: ${ok} ok, ${rateLimited} rate-limited`)

  if (rateLimited > 0) {
    console.log('\n--- recovery: 1 call every 20s until OK (max 5 tries) ---')
    for (let i = 0; i < 5; i++) {
      await sleep(20_000)
      try {
        const resp = await zai.audio.asr.create({ file_base64: b64 })
        console.log(`after ${(i + 1) * 20}s: OK chars=${(resp.text ?? '').trim().length}`)
        break
      } catch (e) {
        const msg = (e as Error).message ?? ''
        console.log(`after ${(i + 1) * 20}s: still ${msg.includes('429') ? '429' : msg.slice(0, 80)}`)
      }
    }
  }

  console.log('\n--- cadence test: 1 call every 12s, 6 calls ---')
  for (let i = 0; i < 6; i++) {
    if (i > 0) await sleep(12_000)
    try {
      const resp = await zai.audio.asr.create({ file_base64: b64 })
      console.log(`+${i * 12}s: OK`)
    } catch (e) {
      const msg = (e as Error).message ?? ''
      console.log(`+${i * 12}s: ${msg.includes('429') ? '429' : msg.slice(0, 80)}`)
    }
  }

  console.log('\n--- TTS->ASR interference: TTS call then immediately ASR ---')
  try {
    await zai.audio.tts.create({ input: 'Testing one two three.', voice: 'tongtong', response_format: 'wav', stream: false })
    console.log('tts: OK')
  } catch (e) { console.log('tts failed:', (e as Error).message?.slice(0, 100)) }
  try {
    const resp = await zai.audio.asr.create({ file_base64: b64 })
    console.log(`asr right after tts: OK chars=${(resp.text ?? '').trim().length}`)
  } catch (e) {
    const msg = (e as Error).message ?? ''
    console.log(`asr right after tts: ${msg.includes('429') ? '429' : msg.slice(0, 100)}`)
  }
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
