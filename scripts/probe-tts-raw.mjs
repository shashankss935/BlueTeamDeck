import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
const r = await zai.audio.tts.create({ input: 'hello', model: 'glm-4-voice', response_format: 'wav' })
console.log('typeof:', typeof r, 'isBuffer:', Buffer.isBuffer(r))
if (typeof r === 'string') console.log('len:', r.length, 'head:', r.slice(0, 60))
else console.log('JSON:', JSON.stringify(r).slice(0, 120))
