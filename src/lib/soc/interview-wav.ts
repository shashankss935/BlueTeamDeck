// ============================================================
// CyberRange SOC — v31 Interview Room: audio plumbing
// Client-safe WAV encoding (mic capture → 16-bit PCM WAV for the
// ASR service), server-side WAV concatenation (multi-chunk TTS),
// linear-interpolation downsampling (48k mic → 16k ASR) and the
// sentence-boundary TTS chunk splitter (1024-char API limit).
// No Node APIs — safe to import from both client and server.
// ============================================================

/* ---------------- client: Float32 PCM → WAV ---------------- */

/** Encode mono Float32 samples as a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytesPerSample = 2
  const buffer = new ArrayBuffer(44 + samples.length * bytesPerSample)
  const view = new DataView(buffer)
  const ascii = (off: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)) }
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * bytesPerSample, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * bytesPerSample, true) // byte rate
  view.setUint16(32, bytesPerSample, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  ascii(36, 'data')
  view.setUint32(40, samples.length * bytesPerSample, true)
  let off = 44
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0))
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    off += 2
  }
  return buffer
}

/** ArrayBuffer → base64 (chunked btoa, no call-stack overflow on MBs). */
export function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let out = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(out)
}

/** Downsample Float32 mono audio (linear interpolation). 48k mic → 16k ASR. */
export function downsample(input: Float32Array, inputRate: number, targetRate = 16000): Float32Array {
  if (inputRate <= targetRate || inputRate % targetRate === 0 && inputRate / targetRate === 1) return input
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

/* ---------------- server: WAV → WAV concatenation ---------------- */

function isUint8(u: unknown): u is Uint8Array {
  return u instanceof Uint8Array
}

interface ParsedWav {
  pcm: Buffer
  sampleRate: number
  channels: number
  bits: number
}

/** Pull the raw PCM data + format out of a RIFF/WAVE buffer. */
function parseWav(u: Uint8Array): ParsedWav {
  const b = Buffer.isBuffer(u) ? u : Buffer.from(u)
  if (b.length < 44 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('parseWav: not a RIFF/WAVE buffer')
  }
  let sampleRate = 24000
  let channels = 1
  let bits = 16
  let pcm: Buffer | null = null
  let off = 12
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4)
    const size = b.readUInt32LE(off + 4)
    if (off + 8 + size > b.length) break // truncated chunk — ignore tail
    if (id === 'fmt ') {
      channels = b.readUInt16LE(off + 10)
      sampleRate = b.readUInt32LE(off + 12)
      bits = b.readUInt16LE(off + 22)
    } else if (id === 'data') {
      pcm = Buffer.from(b.subarray(off + 8, off + 8 + size))
    }
    off += 8 + size + (size % 2)
  }
  if (!pcm) throw new Error('parseWav: no data chunk found')
  return { pcm, sampleRate, channels, bits }
}

/** Linear-PCM silence of `ms` milliseconds in the given format. */
function silencePcm(sampleRate: number, channels: number, bits: number, ms: number): Buffer {
  const bytesPerFrame = channels * (bits / 8)
  const frames = Math.round((sampleRate * ms) / 1000)
  return Buffer.alloc(frames * bytesPerFrame)
}

/** Reassemble a canonical 44-byte WAV header around raw PCM. */
function wavFromPcm(pcm: Buffer, sampleRate: number, channels: number, bits: number): Buffer {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * channels * (bits / 8), 28)
  header.writeUInt16LE(channels * (bits / 8), 32)
  header.writeUInt16LE(bits, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

/** Bring a 16-bit PCM WAV up to a consistent loudness so every interviewer
 *  voice sits at the same perceived volume (the TTS voices differ a LOT —
 *  measured RMS ranged 0.05..0.12 for the same line). Peak-clamped so the
 *  gain can never clip. ALWAYS returns a complete RIFF/WAVE buffer — the
 *  pass-through paths re-emit the header too (a headerless PCM stream is
 *  unplayable in the browser and silently killed the voice room). */
export function normalizeWavLoudness(buf: Uint8Array | Buffer, targetRms = 0.1, peakCap = 0.95): Buffer {
  const { pcm, sampleRate, channels, bits } = parseWav(buf)
  if (bits !== 16 || pcm.length < 2) return wavFromPcm(pcm, sampleRate, channels, bits)
  const frames = Math.floor(pcm.length / 2 / channels)
  if (frames < 16) return wavFromPcm(pcm, sampleRate, channels, bits)
  // RMS in one pass (0..1 scale)
  let sumSq = 0
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = pcm.readInt16LE((i * channels + c) * 2) / 32768
      sumSq += s * s
    }
  }
  const rms = Math.sqrt(sumSq / (frames * channels))
  if (rms < 1e-4) return wavFromPcm(pcm, sampleRate, channels, bits) // digital silence
  const gain = targetRms / rms
  if (Math.abs(gain - 1) < 0.04) return wavFromPcm(pcm, sampleRate, channels, bits) // already in the sweet spot
  // Broadcast-style soft limiter: apply the gain, then compress ONLY the
  // peaks (above the knee) with a tanh curve. A hard peak clamp would cap
  // the achievable boost at ~1.3× for high-crest-factor voices; the soft
  // limiter lets quiet voices reach the target loudness without clipping
  // distortion — exactly how radio levels are managed.
  const knee = 0.5 * peakCap
  const span = peakCap - knee
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const off = (i * channels + c) * 2
      const s = pcm.readInt16LE(off) / 32768
      let v = s * gain
      const a = Math.abs(v)
      if (a > knee) {
        v = Math.sign(v) * (knee + span * Math.tanh((a - knee) / span))
      }
      pcm.writeInt16LE(Math.round(Math.max(-peakCap, Math.min(peakCap, v)) * 32767), off)
    }
  }
  return wavFromPcm(pcm, sampleRate, channels, bits)
}

/** Concatenate N WAV buffers produced by the same TTS voice/format into one
 *  playable WAV, with optional breathing pauses between parts (so sentence-
 *  split TTS does not machine-gun into the next sentence), an optional
 *  lead-in breath before the first part, an optional tail after the last
 *  part (unclipped line ends) and optional loudness normalization of the
 *  final stream. `pauses` (one entry PER GAP, i.e. buffers.length - 1)
 *  overrides the uniform `pauseMs` per gap — the v46 punctuation-aware
 *  pauses ride on it. Parses RIFF chunk structure properly (tolerates
 *  extra chunks). */
export function concatWavs(
  buffers: Array<Uint8Array | Buffer>,
  opts?: { pauseMs?: number; pauses?: number[]; leadInMs?: number; tailMs?: number; targetRms?: number },
): Buffer {
  const pauseMs = opts?.pauseMs ?? 0
  const pauses = opts?.pauses
  const leadInMs = opts?.leadInMs ?? 0
  const tailMs = opts?.tailMs ?? 0
  const parts: Buffer[] = []
  let sampleRate = 24000
  let channels = 1
  let bits = 16
  let dataLen = 0
  buffers.forEach((raw, idx) => {
    const u = isUint8(raw) ? Buffer.from(raw) : raw
    const parsed = parseWav(u)
    sampleRate = parsed.sampleRate
    channels = parsed.channels
    bits = parsed.bits
    if (idx === 0 && leadInMs > 0) {
      const lead = silencePcm(sampleRate, channels, bits, leadInMs)
      parts.push(lead)
      dataLen += lead.length
    }
    if (idx > 0) {
      const gap = pauses?.[idx - 1] ?? pauseMs
      if (gap > 0) {
        const sil = silencePcm(sampleRate, channels, bits, gap)
        parts.push(sil)
        dataLen += sil.length
      }
    }
    parts.push(parsed.pcm)
    dataLen += parsed.pcm.length
  })
  if (!parts.length) throw new Error('concatWavs: no data chunks found')
  if (tailMs > 0) {
    const tail = silencePcm(sampleRate, channels, bits, tailMs)
    parts.push(tail)
    dataLen += tail.length
  }
  const out = wavFromPcm(Buffer.concat(parts), sampleRate, channels, bits)
  return opts?.targetRms ? normalizeWavLoudness(out, opts.targetRms) : out
}

/* ---------------- v39: ASR segmentation (0–30s upstream limit) ---------------- */
//
// The ASR service rejects any file longer than 30 s (upstream error 1214:
// "transcriptions文件时长限制为0-30秒"). Spoken interview answers routinely
// run past that, so long recordings are split into segments, transcribed
// one by one and the texts joined. Cuts land in the QUIETEST window near
// the boundary target so words are not sheared mid-syllable.

/** Default per-segment ceiling with a 2 s safety margin under the 30 s limit. */
export const ASR_SEGMENT_MAX_SEC = 28

/** Find the start index of the quietest `winMs` window of Float32 mono
 *  samples inside [fromSec, toSec). Falls back to `toSec` when the range
 *  is degenerate. Pure — used by the client recorder's in-flight cuts and
 *  unit-tested directly. */
export function findCutIndex(
  samples: Float32Array,
  rate: number,
  opts: { fromSec: number; toSec: number; winMs?: number },
): number {
  const winMs = opts.winMs ?? 220
  const win = Math.max(1, Math.floor((rate * winMs) / 1000))
  const from = Math.max(0, Math.min(samples.length - 1, Math.floor(opts.fromSec * rate)))
  const to = Math.max(from + 1, Math.min(samples.length, Math.ceil(opts.toSec * rate)))
  if (to - from <= win) return from
  // rolling sum of squares over the window
  let sumSq = 0
  for (let i = from; i < from + win && i < samples.length; i++) sumSq += (samples[i] ?? 0) ** 2
  let bestIdx = from
  let best = sumSq
  for (let i = from + 1; i + win <= to; i++) {
    sumSq -= (samples[i - 1] ?? 0) ** 2
    sumSq += (samples[i + win - 1] ?? 0) ** 2
    if (sumSq < best) {
      best = sumSq
      bestIdx = i
    }
  }
  return bestIdx
}

/**
 * Server-side safety net: split a WAV buffer into segments that each respect
 * the ASR service's duration limit. Short input passes through as ONE
 * canonical WAV. Cuts prefer the quietest ~220 ms window in the tail search
 * zone of each segment (searching BACKWARD from the ceiling, so a segment
 * can never exceed `maxSec`). Works for any PCM format the parser accepts
 * (our client sends 16 kHz mono; TTS pipelines emit 24 kHz mono).
 */
export function splitWavForAsr(
  buf: Uint8Array | Buffer,
  opts?: { maxSec?: number; searchSec?: number },
): Buffer[] {
  const maxSec = opts?.maxSec ?? ASR_SEGMENT_MAX_SEC
  const searchSec = opts?.searchSec ?? 2.5
  const u = isUint8(buf) ? Buffer.from(buf) : buf
  const { pcm, sampleRate, channels, bits } = parseWav(u)
  const bytesPerFrame = channels * (bits / 8)
  if (pcm.length < bytesPerFrame) return [wavFromPcm(pcm, sampleRate, channels, bits)]
  const totalFrames = Math.floor(pcm.length / bytesPerFrame)
  const maxFrames = Math.floor(maxSec * sampleRate)
  if (totalFrames <= maxFrames) return [wavFromPcm(pcm, sampleRate, channels, bits)]

  const winFrames = Math.max(1, Math.floor((sampleRate * 220) / 1000))
  /** quietest window start (frame idx) inside [fromFrame, toFrame). Only
   *  16-bit PCM gets energy analysis; other depths cut deterministically at
   *  the start of the zone (still frame-aligned, still ≤ maxSec). */
  const quietest = (fromFrame: number, toFrame: number): number => {
    const from = Math.max(0, fromFrame)
    const to = Math.min(totalFrames, toFrame)
    if (to - from <= winFrames || bits !== 16) return from
    const amp = (f: number): number => {
      let s = 0
      for (let c = 0; c < channels; c++) s += Math.abs(pcm.readInt16LE((f * channels + c) * 2))
      return (s / (channels * 32768)) ** 2
    }
    let sumSq = 0
    for (let f = from; f < from + winFrames; f++) sumSq += amp(f)
    let bestIdx = from
    let best = sumSq
    for (let f = from + 1; f + winFrames <= to; f++) {
      sumSq -= amp(f - 1)
      sumSq += amp(f + winFrames - 1)
      if (sumSq < best) {
        best = sumSq
        bestIdx = f
      }
    }
    return bestIdx
  }

  const cuts: number[] = [0]
  while (totalFrames - cuts[cuts.length - 1]! > maxFrames) {
    const segStart = cuts[cuts.length - 1]!
    const ceiling = segStart + maxFrames // never cut past this
    const searchFrom = Math.max(segStart + Math.floor(maxFrames * 0.55), ceiling - Math.floor(searchSec * sampleRate))
    cuts.push(quietest(searchFrom, ceiling))
  }
  const segments: Buffer[] = []
  for (let i = 0; i < cuts.length; i++) {
    const s = cuts[i]!
    const e = i + 1 < cuts.length ? cuts[i + 1]! : totalFrames
    if (e > s) segments.push(wavFromPcm(pcm.subarray(s * bytesPerFrame, e * bytesPerFrame), sampleRate, channels, bits))
  }
  return segments.length ? segments : [wavFromPcm(pcm, sampleRate, channels, bits)]
}

/** Duration of a WAV buffer in seconds (from its own header), or 0 when
 *  unparseable. Cheap — no PCM copy. */
export function wavDurationSec(buf: Uint8Array | Buffer): number {
  try {
    const u = isUint8(buf) ? Buffer.from(buf) : buf
    const { pcm, sampleRate, channels, bits } = parseWav(u)
    return pcm.length / (sampleRate * channels * (bits / 8))
  } catch {
    return 0
  }
}

/* ---------------- shared: TTS chunking ---------------- */

/** Split text on sentence boundaries into chunks within the TTS API's
 *  1024-character limit (headroom for safety). */
export function splitTtsChunks(text: string, maxLength = 950): string[] {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= maxLength) return [t]
  const sentences = t.match(/[^.!?…]+[.!?…]+(\s|$)|[^.!?…]+$/g) ?? [t]
  const chunks: string[] = []
  let cur = ''
  for (const s of sentences) {
    const piece = s.trim()
    if (!piece) continue
    if (cur && (cur + ' ' + piece).length <= maxLength) {
      cur += ' ' + piece
    } else {
      if (cur) chunks.push(cur)
      // a single sentence longer than the limit: hard-split on words
      if (piece.length > maxLength) {
        let rest = piece
        while (rest.length > maxLength) {
          let cut = rest.lastIndexOf(' ', maxLength)
          if (cut < maxLength * 0.5) cut = maxLength
          chunks.push(rest.slice(0, cut).trim())
          rest = rest.slice(cut).trim()
        }
        cur = rest
      } else {
        cur = piece
      }
    }
  }
  if (cur) chunks.push(cur)
  return chunks.filter((c) => c.length > 0)
}
