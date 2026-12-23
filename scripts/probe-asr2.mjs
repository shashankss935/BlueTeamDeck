import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
const tts = await zai.audio.tts.create({ input: 'severity one incident on the north bridge', response_format: 'wav', model: 'glm-4-voice' })
const b64 = Buffer.from(await tts.arrayBuffer()).toString('base64')
for (const model of ['glm-5.3', undefined]) {
  try {
    const body = { file_base64: b64 }
    if (model) body.model = model
    const r = await zai.audio.asr.create(body)
    console.log('ASR', model ?? '(default)', '->', JSON.stringify(r).slice(0, 120))
  } catch (e) {
    console.log('ASR FAIL', model ?? '(default)', '->', String(e.message).slice(0, 100))
  }
  await new Promise(r => setTimeout(r, 5000))
}
