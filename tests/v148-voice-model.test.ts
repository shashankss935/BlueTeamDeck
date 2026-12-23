// v148 tests — the VOICE model selection layer (TTS + ASR)
import { describe, test, expect, beforeEach } from 'bun:test'
import { modelFor, withModel, withVoiceModel, voiceModelFor, VOICE_MODEL, resetAiModelForTest, type ModelTier } from '../src/lib/soc/ai-model'

describe('v148 voice model layer', () => {
  const saved = process.env.SOC_AI_MODEL
  // v206 isolation fix: same cross-file global broken-set pollution as the
  // v147 suite — wipe it per test.
  beforeEach(() => { delete process.env.SOC_AI_MODEL; resetAiModelForTest() })

  test('tts channel resolves to the speech-tuned engine', () => {
    expect(voiceModelFor('tts')).toBe('glm-4-voice')
  })
  test('asr channel resolves to the upgraded transcription model', () => {
    expect(voiceModelFor('asr')).toBe('glm-4-asr')
  })
  test('SOC_AI_MODEL pins the voice channels too (ops override)', () => {
    process.env.SOC_AI_MODEL = 'glm-4.7'
    expect(voiceModelFor('tts')).toBe('glm-4.7')
    expect(voiceModelFor('asr')).toBe('glm-4.7')
    delete process.env.SOC_AI_MODEL
  })
  test('SOC_AI_MODEL=none opts the voice channels back to SDK default', () => {
    process.env.SOC_AI_MODEL = 'none'
    expect(voiceModelFor('tts')).toBe('')
    expect(voiceModelFor('asr')).toBe('')
    // withVoiceModel omits the field entirely — pre-v148 behavior
    const body = withVoiceModel({ input: 'x', voice: 'tongtong' }, 'tts')
    expect('model' in body).toBe(false)
    delete process.env.SOC_AI_MODEL
  })
  test('withVoiceModel attaches the model without touching siblings', () => {
    const body = withVoiceModel({ file_base64: 'QUJD' }, 'asr') as Record<string, unknown>
    expect(body.model).toBe(VOICE_MODEL.asr)
    expect(body.file_base64).toBe('QUJD')
    // original object not mutated
    const orig = { input: 'x' }
    withVoiceModel(orig, 'tts')
    expect(Object.keys(orig)).toEqual(['input'])
  })
  test('chat tiers unchanged from v147 (no regression)', () => {
    // v203 upgrade: teach moved glm-4.7 → glm-5.3 (newest generation,
    // probe-verified live 2026-12-18); the fast tier is untouched
    expect(modelFor('teach')).toBe('glm-5.3')
    expect(modelFor('fast')).toBe('glm-4.5-air')
    expect(withModel({ messages: [] }, 'teach')).toEqual({ messages: [], model: 'glm-5.3' })
  })
})
