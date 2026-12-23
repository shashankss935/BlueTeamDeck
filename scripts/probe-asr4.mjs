import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
// the 400 code 1210 is param error — synthetic wav header was malformed. Use SDK-default-style request:
// the project's transcribe route sends { file_base64 } — same as probe. So instead use TTS once more (paced):
try {
  const tts = await zai.audio.tts.create({ input: 'severity one incident on the north bridge', response_format: 'wav', model: 'glm-4-voice' })
  const b64 = Buffer.from(await tts.arrayBuffer()).toString('base64')
  await new Promise(r => setTimeout(r, 10000))
  for (const model of ['glm-5.3', undefined]) {
    const body = { file_base64: b64 }
    if (model) body.model = model
    try {
      const r = await zai.audio.asr.create(body)
      console.log('ASR', model ?? '(default)', '->', JSON.stringify(r).slice(0, 130))
    } catch (e) { console.log('ASR FAIL', model ?? '(default)', String(e.message).slice(0, 90)) }
    await new Promise(r => setTimeout(r, 15000))
  }
} catch (e) { console.log('TTS FAIL', String(e.message).slice(0, 90)) }
