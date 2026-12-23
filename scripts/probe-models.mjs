// Probe the live gateway with candidate model ids — one tiny call each.
import ZAI from 'z-ai-web-dev-sdk'
const ids = ['glm-5.3', 'glm-5.1', 'glm-5', 'glm-4.6', 'glm-4.5-air', 'glm-4-voice', 'glm-4-asr']
for (const model of ids) {
  try {
    const zai = await ZAI.create()
    const r = await zai.chat.completions.create({
      model, messages: [{ role: 'user', content: 'ping' }], thinking: { type: 'disabled' },
    })
    console.log('OK   ', model, '->', r.choices?.[0]?.message?.content?.slice(0, 40))
  } catch (e) {
    console.log('FAIL ', model, '->', String(e.message).slice(0, 90))
  }
}
