// Real TTS probe — capture actual audio bytes back.
import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
for (const model of ['glm-4-voice', 'glm-5.3', undefined]) {
  try {
    const body = { input: 'hello analyst, alert triage ready', response_format: 'wav' }
    if (model) body.model = model
    const r = await zai.audio.tts.create(body)
    const keys = Object.keys(r ?? {})
    const audioLen = r?.audio?.length ?? r?.data?.length ?? 0
    console.log('TTS', model ?? '(default)', 'keys:', keys.join(','), 'audio chars:', audioLen)
  } catch (e) {
    console.log('TTS FAIL', model ?? '(default)', String(e.message).slice(0, 80))
  }
}
