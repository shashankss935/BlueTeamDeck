// Which services share the 429 quota?
// After full recovery: (1) burst 3 TTS calls, (2) immediately test ASR,
// (3) burst 3 LLM chat calls, (4) immediately test ASR again.
import ZAI from 'z-ai-web-dev-sdk'

function makeWav(sec: number, rate = 16000): Buffer {
  const n = Math.floor(sec * rate)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const env = 0.5 * (1 + Math.sin(2 * Math.PI * 3 * t))
    out[i] = 0.4 * env * Math.sin(2 * Math.PI * 220 * t)
  }
  const buffer = Buffer.alloc(44 + n * 2)
  buffer.write('RIFF', 0, 'ascii'); buffer.writeUInt32LE(36 + n * 2, 4); buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii'); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28)
  buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, out[i] ?? 0))
    buffer.writeInt16LE(s < 0 ? s * 0x8000 : s * 0x7fff, 44 + i * 2)
  }
  return buffer
}

async function main() {
  const zai = await ZAI.create()
  const b64 = makeWav(2).toString('base64')
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

  console.log('--- step 0: baseline ASR (should be OK after 90s idle) ---')
  await sleep(90_000)
  try { await zai.audio.asr.create({ file_base64: b64 }); console.log('baseline ASR: OK') }
  catch (e) { console.log('baseline ASR: 429 — still hot, aborting'); return }

  console.log('\n--- step 1: burst 3 TTS calls ---')
  for (let i = 0; i < 3; i++) {
    try {
      const r = await zai.audio.tts.create({ input: `Line number ${i + one()}.`, voice: 'tongtong', response_format: 'wav', stream: false })
      await r.arrayBuffer()
      console.log(`tts ${i + 1}: OK`)
    } catch (e) { console.log(`tts ${i + 1}: ${(e as Error).message?.includes('429') ? '429' : 'fail'}`) }
  }

  console.log('\n--- step 2: ASR right after TTS burst ---')
  try { await zai.audio.asr.create({ file_base64: b64 }); console.log('ASR after TTS: OK (separate bucket)') }
  catch (e) { console.log('ASR after TTS: 429 (SHARED bucket with TTS!)') }

  console.log('\n--- step 3: wait 90s, burst 3 LLM chat calls ---')
  await sleep(90_000)
  for (let i = 0; i < 3; i++) {
    try {
      await zai.chat.completions.create({
        messages: [{ role: 'user', content: `Reply with the single word: yes${i}` }],
        thinking: { type: 'disabled' },
      })
      console.log(`llm ${i + 1}: OK`)
    } catch (e) { console.log(`llm ${i + 1}: ${(e as Error).message?.includes('429') ? '429' : 'fail'}`) }
  }

  console.log('\n--- step 4: ASR right after LLM burst ---')
  try { await zai.audio.asr.create({ file_base64: b64 }); console.log('ASR after LLM: OK (separate bucket)') }
  catch (e) { console.log('ASR after LLM: 429 (SHARED bucket with LLM!)') }
}

function one() { return 1 }

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
