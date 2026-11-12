// ============================================================
// Diagnostic: why does the interview ASR come back EMPTY?
// Round-trip test: TTS generates a spoken WAV -> we resample it
// exactly like the client recorder does (16 kHz mono WAV) -> we
// call the ASR service and print what comes back. Tests:
//   A. the raw TTS WAV (24 kHz mono, as produced by the service)
//   B. 16 kHz downsampled (what the v39 client recorder sends)
//   C. 16 kHz with peak normalization to 0.85 (client behavior)
//   D. a very short 16 kHz clip (~1.5 s)
// Prints text length + the text itself for each.
// ============================================================
import ZAI from 'z-ai-web-dev-sdk'

function parseWav(b: Buffer) {
  if (b.length < 44 || b.toString('ascii', 0, 4) !== 'RIFF') throw new Error('not wav')
  let sampleRate = 24000, channels = 1, bits = 16
  let pcm: Buffer | null = null
  let off = 12
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4)
    const size = b.readUInt32LE(off + 4)
    if (off + 8 + size > b.length) break
    if (id === 'fmt ') {
      channels = b.readUInt16LE(off + 10)
      sampleRate = b.readUInt32LE(off + 12)
      bits = b.readUInt16LE(off + 22)
    } else if (id === 'data') {
      pcm = Buffer.from(b.subarray(off + 8, off + 8 + size))
    }
    off += 8 + size + (size % 2)
  }
  if (!pcm) throw new Error('no data chunk')
  return { pcm, sampleRate, channels, bits }
}

function pcmToFloat(pcm: Buffer): Float32Array {
  const out = new Float32Array(Math.floor(pcm.length / 2))
  for (let i = 0; i < out.length; i++) out[i] = pcm.readInt16LE(i * 2) / 32768
  return out
}

function downsample(input: Float32Array, inputRate: number, targetRate: number): Float32Array {
  if (inputRate === targetRate) return input
  const ratio = inputRate / targetRate
  const outLen = Math.max(1, Math.floor(input.length / ratio))
  const out = new Float32Array(outLen)
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio
    const i0 = Math.floor(pos)
    const i1 = Math.min(input.length - 1, i0 + 1)
    const t = pos - i0
    out[i] = (input[i0] ?? 0) * (1 - t) + (input[i1] ?? 0) * t
  }
  return out
}

function encodeWav(samples: Float32Array, sampleRate: number): Buffer {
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

function peakNormalize(x: Float32Array, target = 0.85, maxGain = 4): Float32Array {
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i] ?? 0))
  if (peak > 1e-4) {
    const gain = Math.min(maxGain, target / peak)
    if (Math.abs(gain - 1) > 0.05) {
      for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, (x[i] ?? 0) * gain))
    }
  }
  return x
}

async function asr(zai: Awaited<ReturnType<typeof ZAI.create>>, wav: Buffer, label: string) {
  const t0 = Date.now()
  try {
    const resp = await zai.audio.asr.create({ file_base64: wav.toString('base64') })
    const dt = Date.now() - t0
    const text = (resp.text ?? '').replace(/\s+/g, ' ').trim()
    console.log(`[${label}] ${dt}ms  chars=${text.length}  text="${text.slice(0, 140)}"`)
    return text
  } catch (e) {
    console.log(`[${label}] THREW after ${Date.now() - t0}ms: ${(e as Error).message?.slice(0, 300)}`)
    return null
  }
}

async function main() {
  const zai = await ZAI.create()
  const line = 'I would triage the domain controller alert first because the blast radius is much larger, then escalate the ransomware canary to tier two immediately.'

  console.log('--- TTS generate ---')
  const resp = await zai.audio.tts.create({
    input: line, voice: 'tongtong', speed: 1.0, response_format: 'wav', stream: false,
  })
  const ttsBuf = Buffer.from(new Uint8Array(await resp.arrayBuffer()))
  const parsed = parseWav(ttsBuf)
  console.log(`TTS wav: ${ttsBuf.length} bytes · ${parsed.sampleRate} Hz · ${parsed.channels}ch · ${parsed.bits}bit · ${(parsed.pcm.length / (parsed.sampleRate * parsed.channels * (parsed.bits / 8))).toFixed(1)}s`)

  const f32 = pcmToFloat(parsed.pcm)

  console.log('\n--- ASR round-trip ---')
  // A: raw TTS wav untouched
  await asr(zai, ttsBuf, 'A raw TTS wav')
  // B: 16 kHz downsample (client path)
  const d16 = downsample(f32, parsed.sampleRate, 16000)
  await asr(zai, encodeWav(d16, 16000), 'B 16kHz downsampled')
  // C: 16 kHz + peak normalize (exact client conditioning)
  await asr(zai, encodeWav(peakNormalize(Float32Array.from(d16)), 16000), 'C 16kHz + peaknorm')
  // D: short 1.5s clip at 16 kHz (first 1.5 s)
  await asr(zai, encodeWav(d16.subarray(0, 16000 * 1.5), 16000), 'D 16kHz short 1.5s')
  // E: 8 kHz (some services resample internally; sanity check)
  const d8 = downsample(f32, parsed.sampleRate, 8000)
  await asr(zai, encodeWav(d8, 8000), 'E 8kHz')

  console.log('\n--- raw SDK response shape probe (B again, dump keys) ---')
  try {
    const resp2 = await zai.audio.asr.create({ file_base64: encodeWav(downsample(f32, parsed.sampleRate, 16000), 16000).toString('base64') }) as unknown as Record<string, unknown>
    console.log('response keys:', Object.keys(resp2 ?? {}), JSON.stringify(resp2).slice(0, 400))
  } catch (e) {
    console.log('probe threw:', (e as Error).message)
  }
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
