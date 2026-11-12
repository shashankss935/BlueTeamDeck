// How long is the 429 cool-down, and what cadence is sustainable?
// Strategy: wait until the service recovers (poll every 30 s, max 10 min),
// then measure how many ASR calls succeed at 45 s spacing.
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
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + n * 2, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(rate, 24)
  buffer.writeUInt32LE(rate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36, 'ascii')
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

  console.log('waiting for recovery (poll every 30s)...')
  let recoveredAt = -1
  for (let i = 0; i < 20; i++) {
    try {
      await zai.audio.asr.create({ file_base64: b64 })
      recoveredAt = i * 30
      console.log(`recovered after ~${recoveredAt}s of polling (used 1 call to detect)`)
      break
    } catch {
      process.stdout.write('.')
    }
    await sleep(30_000)
  }
  if (recoveredAt < 0) { console.log('\nnever recovered within 10 minutes'); return }

  console.log('\n--- sustainable cadence: 1 call / 45 s x 6 ---')
  let okCount = 0
  for (let i = 0; i < 6; i++) {
    if (i > 0) await sleep(45_000)
    try {
      await zai.audio.asr.create({ file_base64: b64 })
      okCount++
      console.log(`slot ${i + 1} (+${i * 45}s): OK`)
    } catch {
      console.log(`slot ${i + 1} (+${i * 45}s): 429`)
    }
  }
  console.log(`cadence 45s: ${okCount}/6 ok`)
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
