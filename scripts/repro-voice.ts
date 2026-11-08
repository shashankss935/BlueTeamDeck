// Step-by-step repro of the failing concatWavs path.
import ZAI from 'z-ai-web-dev-sdk'
import { encodeWav, concatWavs } from '../src/lib/soc/interview-wav'

const TEXT =
  'Good morning, thanks for coming in. I am Priya, the team lead on the SOC floor, and this is the complete interview for the Tier 1 analyst job — three rounds, back to back. Round one is the technical screen: fundamentals, networking, and how you triage. Round two is the hands-on lab: I put real alerts in front of you and you walk me through exactly what you do at the console. Round three is the judgment panel: escalations, close calls, and how you finish the job. Speak your answers out loud like we are sitting across the desk; think aloud and pause when you need to. I care more about how you reason than how fast you answer. Let us begin.'

function head(b: Buffer | Uint8Array, n = 16): string {
  return [...b.subarray(0, n)].map((x) => x.toString(16).padStart(2, '0')).join(' ')
}

async function main() {
  const zai = await ZAI.create()
  const resp = await zai.audio.tts.create({ input: TEXT, voice: 'chuichui', speed: 1.02, response_format: 'wav', stream: false })
  const raw = Buffer.from(new Uint8Array(await resp.arrayBuffer()))
  console.log('raw: len', raw.length, 'head:', head(raw, 12))

  // manual concat (mirroring concatWavs internals)
  const small = new Float32Array(2400)
  for (let i = 0; i < 2400; i++) small[i] = Math.sin(i / 20) * 0.5
  const synthetic = new Uint8Array(encodeWav(small, 24000))
  const withSynth = concatWavs([synthetic, synthetic], { leadInMs: 90, targetRms: 0.1 })
  console.log('synthetic+leadIn: len', withSynth.length, 'head:', head(withSynth, 12))

  const withRaw = concatWavs([raw], { leadInMs: 90, targetRms: 0.1 })
  console.log('raw+leadIn: len', withRaw.length, 'head:', head(withRaw, 12))

  const rawNoLead = concatWavs([raw], { targetRms: 0.1 })
  console.log('raw no leadIn: len', rawNoLead.length, 'head:', head(rawNoLead, 12))

  const rawNoNorm = concatWavs([raw], { leadInMs: 90 })
  console.log('raw leadIn no norm: len', rawNoNorm.length, 'head:', head(rawNoNorm, 12))
}
void main()
