// v227 verification: TTS on the new advanced id + ASR round-trip,
// plus a chat completion on the teach tier (interview grading path).
import ZAI from 'z-ai-web-dev-sdk'
const zai = await ZAI.create()
// 1) TTS with glm-5.3 (the new voice id)
const tts = await zai.audio.tts.create({ input: 'Welcome back analyst. Severity one incident on the north bridge. Acknowledge when ready.', response_format: 'wav', model: 'glm-5.3' })
const wav = Buffer.from(await tts.arrayBuffer())
console.log('TTS glm-5.3: bytes', wav.length, '| header', wav.subarray(0, 4).toString('latin1'))
// 2) ASR round-trip — listen back the same audio
const asr = await zai.audio.asr.create({ file_base64: wav.toString('base64'), model: 'glm-4-asr' })
console.log('ASR heard:', JSON.parse(JSON.stringify(asr)).text?.slice(0, 90))
