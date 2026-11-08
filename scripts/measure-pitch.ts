// Rough F0 (pitch) estimate per TTS voice — median autocorrelation pitch
// over voiced frames. Used to match voices to interviewer personas.
// Run: bun scripts/measure-pitch.ts
import ZAI from 'z-ai-web-dev-sdk'

const LINE = 'Good morning, I am the team lead on the SOC floor, and this is the technical interview for the analyst job.'
const VOICES = ['tongtong', 'chuichui', 'xiaochen', 'jam', 'kazi', 'douji', 'luodo'] as const

function parsePcm(buf: Buffer): { pcm: Float32Array; rate: number } {
  let off = 12
  let rate = 24000
  let pcm: Buffer | null = null
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4)
    const size = buf.readUInt32LE(off + 4)
    if (id === 'fmt ') rate = buf.readUInt32LE(off + 12)
    else if (id === 'data') pcm = buf.subarray(off + 8, off + 8 + size)
    off += 8 + size + (size % 2)
  }
  if (!pcm) throw new Error('no data')
  const n = Math.floor(pcm.length / 2)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = pcm.readInt16LE(i * 2) / 32768
  return { pcm: out, rate }
}

// median F0 via autocorrelation on 40ms frames with energy above a floor
function medianF0(x: Float32Array, rate: number): number {
  const win = Math.floor(rate * 0.04)
  const minLag = Math.floor(rate / 300) // 300 Hz max
  const maxLag = Math.floor(rate / 70) // 70 Hz min
  const f0s: number[] = []
  for (let start = 0; start + win < x.length; start += win) {
    let energy = 0
    for (let i = 0; i < win; i++) energy += x[start + i]! * x[start + i]!
    const rms = Math.sqrt(energy / win)
    if (rms < 0.02) continue // unvoiced/silence
    let bestLag = 0
    let bestCorr = 0
    for (let lag = minLag; lag <= maxLag && lag < win; lag++) {
      let corr = 0
      for (let i = 0; i + lag < win; i += 2) corr += x[start + i]! * x[start + i + lag]!
      corr /= win
      if (corr > bestCorr) {
        bestCorr = corr
        bestLag = lag
      }
    }
    if (bestLag > 0 && bestCorr > 0.0008) f0s.push(rate / bestLag)
  }
  if (!f0s.length) return 0
  f0s.sort((a, b) => a - b)
  return f0s[Math.floor(f0s.length / 2)]!
}

async function main() {
  const zai = await ZAI.create()
  for (const voice of VOICES) {
    try {
      const resp = await zai.audio.tts.create({ input: LINE, voice, speed: 1.0, response_format: 'wav', stream: false })
      const buf = Buffer.from(new Uint8Array(await resp.arrayBuffer()))
      const { pcm, rate } = parsePcm(buf)
      const f0 = medianF0(pcm, rate)
      console.log(`${voice.padEnd(10)} median F0 ≈ ${f0.toFixed(0)} Hz`)
    } catch (e) {
      console.log(`${voice.padEnd(10)} FAILED: ${(e as Error).message}`)
    }
  }
}

void main()
