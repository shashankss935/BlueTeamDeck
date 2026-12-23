import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
for (const model of ['glm-4-voice', 'glm-5.3', undefined]) {
  const body = { input: 'hello analyst', response_format: 'wav' }
  if (model) body.model = model
  const r = await zai.audio.tts.create(body)   // returns the raw fetch Response
  const buf = Buffer.from(await r.arrayBuffer())
  console.log('TTS', model ?? '(default)', 'bytes:', buf.length, 'content-type:', r.headers.get('content-type'), 'head:', buf.subarray(0, 12).toString('latin1'))
}
