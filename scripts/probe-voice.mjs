// Probe voice channels (TTS + ASR) with model ids — small payload each.
import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
// TTS probe
for (const model of ['glm-5.3', 'glm-4-voice', undefined]) {
  try {
    const body = { input: 'test', response_format: 'wav' }
    if (model) body.model = model
    const r = await zai.audio.tts.create(body)
    const len = JSON.stringify(r).length
    console.log('TTS OK  ', model ?? '(default)', 'resp bytes~', len)
  } catch (e) {
    console.log('TTS FAIL', model ?? '(default)', '->', String(e.message).slice(0, 80))
  }
}
