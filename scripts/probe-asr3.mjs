import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
// reuse a local wav made earlier? no — instead probe ASR with a tiny 0.3s synth wav (no TTS needed)
// build minimal PCM wav: 8kHz mono 16-bit, 0.3s of low hum
const sr = 8000, n = 2400
const pcm = Buffer.alloc(n * 2)
for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(3000 * Math.sin(2 * Math.PI * 220 * i / sr)), i * 2)
const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt '), Buffer.from([16,0,0,0,1,0,1,0,68,172,0,0,16,177,2,0,2,0,16,0]), Buffer.from('data'), Buffer.alloc(4), pcm])
for (const model of ['glm-5.3', undefined]) {
  try {
    const body = { file_base64: wav.toString('base64') }
    if (model) body.model = model
    const r = await zai.audio.asr.create(body)
    console.log('ASR', model ?? '(default)', '->', JSON.stringify(r).slice(0, 130))
  } catch (e) {
    console.log('ASR FAIL', model ?? '(default)', '->', String(e.message).slice(0, 90))
  }
  await new Promise(r => setTimeout(r, 8000))
}
