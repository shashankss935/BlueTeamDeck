// Offline check: normalize a real quiet TTS sample and verify the result.
import { normalizeWavLoudness } from '../src/lib/soc/interview-wav'
import { writeFileSync, readFileSync } from 'fs'

const src = readFileSync('/tmp/voicetest/xiaochen.wav')
const out = normalizeWavLoudness(new Uint8Array(src), 0.1)
writeFileSync('/tmp/voicetest/xiaochen-loud.wav', out)

function rms(path: string): number {
  const b = readFileSync(path)
  const dataOff = b.indexOf('data', 0, 'ascii')
  const size = b.readUInt32LE(dataOff + 4)
  let sumSq = 0
  const n = size / 2
  for (let i = 0; i < n; i++) {
    const s = b.readInt16LE(dataOff + 8 + i * 2) / 32768
    sumSq += s * s
  }
  return Math.sqrt(sumSq / n)
}
console.log('xiaochen  in  RMS =', rms('/tmp/voicetest/xiaochen.wav').toFixed(4))
console.log('xiaochen out RMS =', rms('/tmp/voicetest/xiaochen-loud.wav').toFixed(4))
console.log('bytes in/out =', src.length, '/', out.length)
