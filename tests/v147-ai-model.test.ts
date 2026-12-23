// v147 tests — the model selection layer
import { describe, test, expect, beforeEach } from 'bun:test'
import { modelFor, withModel, resetAiModelForTest, type ModelTier } from '../src/lib/soc/ai-model'

describe('v147 model selection layer', () => {
  const saved = process.env.SOC_AI_MODEL
  // v206 isolation fix: the broken-set is a globalThis singleton shared
  // across every test FILE in the process — a hard-model-error asserted
  // anywhere earlier (e.g. the v203 hard-error tests) poisoned 'glm-5.3'
  // and modelFor() fell through to ''. Wipe it per test like the hook was
  // built for.
  beforeEach(() => { delete process.env.SOC_AI_MODEL; resetAiModelForTest() })

  test('teach tier resolves to the top reasoning model', () => {
    // v203 upgrade: teach moved to the newest generation (was glm-4.7 in
    // v201 — probe-verified live 2026-12-18, scripts/probe-ai-models.ts)
    expect(modelFor('teach')).toBe('glm-5.3')
  })
  test('fast tier resolves to the quick tier (one level up from default)', () => {
    expect(modelFor('fast')).toBe('glm-4.5-air')
  })
  test('SOC_AI_MODEL overrides every tier (ops pin)', () => {
    process.env.SOC_AI_MODEL = 'glm-4.7'
    expect(modelFor('teach')).toBe('glm-4.7')
    expect(modelFor('fast')).toBe('glm-4.7')
    delete process.env.SOC_AI_MODEL
  })
  test('SOC_AI_MODEL=none opts out entirely (SDK default, pre-v147 behavior)', () => {
    process.env.SOC_AI_MODEL = 'none'
    expect(modelFor('teach')).toBe('')
    expect(withModel({ messages: [] }, 'teach')).toEqual({ messages: [] })
    delete process.env.SOC_AI_MODEL
  })
  test('withModel attaches the model field; empty tier stays untouched', () => {
    const body = withModel({ messages: [{ role: 'user', content: 'x' }], thinking: { type: 'disabled' } }, 'teach') as Record<string, unknown>
    expect(body.model).toBe('glm-5.3')
    expect((body.messages as unknown[]).length).toBe(1)
    expect(body.thinking).toEqual({ type: 'disabled' })
    // the original object is not mutated
    const orig = { messages: [] }
    withModel(orig, 'fast')
    expect(Object.keys(orig)).toEqual(['messages'])
  })
  test('empty model id → field omitted (no default override)', () => {
    process.env.SOC_AI_MODEL = 'none'
    const body = withModel({ messages: [] }, 'fast')
    expect('model' in body).toBe(false)
    delete process.env.SOC_AI_MODEL
  })
})
