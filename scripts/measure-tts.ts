// ============================================================
// Voice audition for the Interview Room interviewer (v38).
// For each candidate TTS voice: synthesize a realistic
// interviewer line, measure WAV duration + RMS loudness, then
// ASR round-trip the audio and score word similarity back to
// the script — the objective proxy for "smooth and correct".
// Run: bun scripts/measure-tts.ts
// ============================================================
import ZAI from 'z-ai-web-dev-sdk'

const LINE =
  'Good morning, thanks for coming in. I am the team lead on the SOC floor. This interview has three rounds: first the technical screen, then the hands-on lab, and finally a deep dive into real investigations. Let us begin with the fundamentals.'

const VOICES = ['tongtong', 'chuichui', 'xiaochen', 'jam', 'kazi', 'douji', 'luodo'] as const

function parseWavInfo(buf: Buffer): { sampleRate: number; channels: number; seconds: number; rms: number; peak: number } {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') throw new Error('not a wav')
  let sampleRate = 24000
  let channels = 1
  let pcm: Buffer | null = null
  let off = 12
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4)
    const size = buf.readUInt32LE(off + 4)
    if (id === 'fmt ') {
      channels = buf.readUInt16LE(off + 10)
      sampleRate = buf.readUInt32LE(off + 12)
    } else if (id === 'data') {
      pcm = buf.subarray(off + 8, off + 8 + size)
    }
    off += 8 + size + (size % 2)
  }
  if (!pcm) throw new Error('no data chunk')
  const frames = Math.floor(pcm.length / 2 / channels)
  let sumSq = 0
  let peak = 0
  for (let i = 0; i < frames; i++) {
    const s = pcm.readInt16LE(i * 2) / 32768
    sumSq += s * s
    peak = Math.max(peak, Math.abs(s))
  }
  return { sampleRate, channels, seconds: frames / sampleRate, rms: Math.sqrt(sumSq / frames), peak }
}

function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function similarity(a: string, b: string): number {
  const A = words(a)
  const B = words(b)
  // simple token-set F1 — robust to small insertions/deletions
  const setB = new Set(B)
  let hit = 0
  const used = new Set<string>()
  for (const w of A) {
    if (setB.has(w) && !used.has(w)) {
      used.add(w)
      hit++
    } else if (setB.has(w)) {
      used.add(w)
      hit += 0.5
    }
  }
  const prec = A.length ? hit / A.length : 0
  const rec = B.length ? hit / B.length : 0
  return prec + rec === 0 ? 0 : (2 * prec * rec) / (prec + rec)
}

async function main() {
  const zai = await ZAI.create()
  console.log('voice        |  dur(s) |  RMS  | peak | ASR similarity | notes')
  console.log('-------------+---------+-------+------+----------------+------')
  for (const voice of VOICES) {
    try {
      const resp = await zai.audio.tts.create({ input: LINE, voice, speed: 1.0, response_format: 'wav', stream: false })
      const buf = Buffer.from(new Uint8Array(await resp.arrayBuffer()))
      const info = parseWavInfo(buf)
      let sim = -1
      let heard = ''
      try {
        const asr = await zai.audio.asr.create({ file_base64: buf.toString('base64') })
        heard = (asr.text ?? '').replace(/\s+/g, ' ').trim()
        sim = similarity(LINE, heard)
      } catch (e) {
        heard = `ASR failed: ${(e as Error).message}`
      }
      console.log(
        `${voice.padEnd(12)} | ${info.seconds.toFixed(1).padStart(7)} | ${info.rms.toFixed(3).padStart(5)} | ${info.peak.toFixed(2).padStart(4)} | ${(sim >= 0 ? sim.toFixed(3) : ' —').padStart(14)} | ${heard.slice(0, 80)}`,
      )
    } catch (e) {
      console.log(`${voice.padEnd(12)} | TTS FAILED: ${(e as Error).message}`)
    }
  }
}

void main()
