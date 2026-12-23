// Full chat model ladder probe, paced to respect the gateway quota.
import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
const ids = ['glm-5.3', 'glm-5.2', 'glm-5.1', 'glm-5', 'glm-4.7', 'glm-4.6', 'glm-4.5-air', 'glm-5.3-air', 'glm-5-air']
for (const model of ids) {
  try {
    const r = await zai.chat.completions.create({
      model, messages: [{ role: 'user', content: 'reply with the single word: ok' }], thinking: { type: 'disabled' },
    })
    console.log('OK   ', model)
  } catch (e) {
    console.log('FAIL ', model, '->', String(e.message).slice(0, 70))
  }
  await new Promise(r => setTimeout(r, 3000))
}
