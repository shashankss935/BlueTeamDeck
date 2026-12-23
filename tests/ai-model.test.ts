// ============================================================
// CyberRange SOC — v203 AI model registry tests (bun:test)
// Coverage:
//   1. Registry integrity — ids unique, glm-prefixed, head is default
//   2. The resolution ladder — env → default → SDK default
//   3. Hard-error marking — unknown id walks down, 429 never does
//   4. chatModelBody / chatModelSource shapes for call sites + UI
// Run: bun test tests/ai-model.test.ts
// ============================================================
import { beforeEach, describe, expect, test } from 'bun:test'
import {
  AI_DEFAULT_MODEL, AI_MODEL_ENV, AI_MODEL_REGISTRY,
  chatModelBody, chatModelSource, isHardModelError,
  noteChatModelResult, resetAiModelForTest, resolveChatModelId,
} from '@/lib/soc/ai-model'

beforeEach(() => {
  resetAiModelForTest()
  delete process.env[AI_MODEL_ENV]
})

/* ---------------- 1. registry integrity ---------------- */

describe('v203 AI model registry', () => {
  test('every id is unique, glm-prefixed, and the head is the default', () => {
    const ids = AI_MODEL_REGISTRY.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^glm-/)
    expect(AI_DEFAULT_MODEL).toBe(ids[0])
    expect(AI_DEFAULT_MODEL).toBe('glm-5.3')
  })

  test('registry notes the probe verification date', () => {
    expect(AI_MODEL_REGISTRY[0]!.note).toContain('2026-12-18')
  })
})

/* ---------------- 2. the resolution ladder ---------------- */

describe('v203 model resolution ladder', () => {
  test('no env → the probe-verified default (glm-5.3)', () => {
    expect(resolveChatModelId()).toBe('glm-5.3')
  })

  test('SOC_AI_MODEL env override wins and is trimmed', () => {
    process.env[AI_MODEL_ENV] = '  glm-4.6  '
    expect(resolveChatModelId()).toBe('glm-4.6')
    expect(chatModelSource()).toBe('env')
  })

  test('a broken env id falls back to the default', () => {
    process.env[AI_MODEL_ENV] = 'glm-4.6'
    noteChatModelResult('glm-4.6', false, 'Error: model glm-4.6 not found for this account')
    expect(resolveChatModelId()).toBe('glm-5.3')
  })

  test('default broken too → empty string (the SDK default, always safe)', () => {
    noteChatModelResult('glm-5.3', false, 'invalid model: glm-5.3 does not exist')
    expect(resolveChatModelId()).toBe('')
    expect(chatModelSource()).toBe('sdk-default')
  })

  test('a recovered id is cleared from the broken set', () => {
    noteChatModelResult('glm-5.3', false, 'model not found')
    expect(resolveChatModelId()).toBe('')
    noteChatModelResult('glm-5.3', true)
    expect(resolveChatModelId()).toBe('glm-5.3')
  })
})

/* ---------------- 3. hard vs soft errors ---------------- */

describe('v203 hard-error classification', () => {
  test('quota/timeout text is NEVER a hard model error', () => {
    expect(isHardModelError('API request failed with status 429: Too many requests')).toBe(false)
    expect(isHardModelError('rate limit exceeded, please retry')).toBe(false)
    expect(isHardModelError('request timeout after 55000ms')).toBe(false)
  })

  test('model-level text IS a hard error', () => {
    expect(isHardModelError('model glm-9.9 not found')).toBe(true)
    expect(isHardModelError('invalid model parameter')).toBe(true)
    expect(isHardModelError('no permission for this model')).toBe(true)
  })

  test('a 429 on the chosen model does not mark it broken', () => {
    noteChatModelResult('glm-5.3', false, 'status 429: Too many requests')
    expect(resolveChatModelId()).toBe('glm-5.3')
  })
})

/* ---------------- 4. call-site helpers ---------------- */

describe('v203 chatModelBody / chatModelSource', () => {
  test('body carries the model id when resolved', () => {
    expect(chatModelBody()).toEqual({ model: 'glm-5.3' })
  })

  test('body is empty (spreadable, no model field) on full fallback', () => {
    noteChatModelResult('glm-5.3', false, 'model not found')
    expect(chatModelBody()).toEqual({})
  })
})
