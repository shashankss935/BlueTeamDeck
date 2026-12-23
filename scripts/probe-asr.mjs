import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
// 1) make a WAV via TTS, 2) feed it back to ASR with each model id
const tts = await zai.audio.tts.create({ input: 'severity one incident on the north bridge', response_format: 'wav', model: 'glm-4-voice' })
const wav = Buffer.from(await tts.arrayBuffer())
const b64 = wav.toString('base64')
for (const model of ['glm-4-asr', 'glm-5.3', undefined]) {
  const body = { file_base64: b64 }
  if (model) body.model = model
  const r = await zai.audio.asr.create(body)
  const txt = JSON.stringify(r)
  console.log('ASR', model ?? '(default)', '->', txt.slice(0, 140))
}
