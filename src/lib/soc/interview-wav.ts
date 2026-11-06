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

/** Concatenate N WAV buffers produced by the same TTS voice/format into one
 *  playable WAV. Parses RIFF chunk structure properly (tolerates extra chunks). */
export function concatWavs(buffers: Array<Uint8Array | Buffer>): Buffer {
  const parts: Buffer[] = []
  let sampleRate = 24000
  let channels = 1
  let bits = 16
  let dataLen = 0
  for (const raw of buffers) {
    const u = isUint8(raw) ? Buffer.from(raw) : raw
    if (u.length < 44 || u.toString('ascii', 0, 4) !== 'RIFF' || u.toString('ascii', 8, 12) !== 'WAVE') {
      throw new Error('concatWavs: not a RIFF/WAVE buffer')
    }
    let off = 12
    while (off + 8 <= u.length) {
      const id = u.toString('ascii', off, off + 4)
      const size = u.readUInt32LE(off + 4)
      if (off + 8 + size > u.length) break // truncated chunk — ignore tail
      if (id === 'fmt ') {
        channels = u.readUInt16LE(off + 10)
        sampleRate = u.readUInt32LE(off + 12)
        bits = u.readUInt16LE(off + 22)
      } else if (id === 'data') {
        parts.push(u.subarray(off + 8, off + 8 + size))
        dataLen += size
      }
      off += 8 + size + (size % 2)
    }
  }
  if (!parts.length) throw new Error('concatWavs: no data chunks found')
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + dataLen, 4)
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
  header.writeUInt32LE(dataLen, 40)
  return Buffer.concat([header, ...parts])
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
