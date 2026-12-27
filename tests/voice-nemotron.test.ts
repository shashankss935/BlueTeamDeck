// Nemotron voice fix — conversational intents first, Nemotron-first
// voice brain, Guide OFF zero help, relevance-only study fallback,
// fast unauthenticated 401. Hermetic: AI forced off in tests, NVIDIA
// request shaping via fetchImpl injection with a dummy env value
// (never a real key).
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { NextRequest } from 'next/server'
import { routeVoiceCommand, conversationalCommand, voiceFlowCommand } from '../src/lib/soc/voice-intents'
import { chatWithLadder, resetAiProviderStateForTest, isGuideOff, type AiCall, type LadderDeps } from '../src/lib/soc/ai'
import { nvidiaVoiceChat, nvidiaVoiceModel, __resetNvidiaStateForTests } from '../src/lib/soc/nvidia'
import { guideIsOff, guideSignal } from '../src/lib/soc/shared/guide-modes'
import { runAiTask, buildStudyGrounding, AI_TASKS } from '../src/lib/soc/ai-tasks'
import { POST as aiPOST, AI_ROUTE_TASKS } from '../src/app/api/soc/ai/route'

const CALL: AiCall = { system: 'sys', user: 'ask', prefer: 'nvidia-voice' }
const deps = (over: Partial<LadderDeps> = {}): LadderDeps => ({
  zai: async () => 'zai says',
  nvidia: async () => 'nemotron says',
  nvidiaConfigured: () => true,
  ...over,
})

describe('conversational intents', () => {
  test('hearing check confirms transcript, no study routing', () => {
    const r = routeVoiceCommand('Can you hear my voice?', [])
    expect(r.intent).toBe('hearing-check')
    expect(r.ack).toContain('I can hear you')
    // v255 repair: the intent engine normalizes ASR casing, so the
    // echoed transcript is lowercased — assert case-insensitively.
    expect(r.ack.toLowerCase()).toContain('can you hear my voice')
    expect(r.ack).not.toContain('SOC-101')
  })
  test('bare hear-me variants are hearing-check, never study/offline', async () => {
    for (const s of ['hear me', 'can you hear me', 'do you hear me', 'are you hearing me', 'mic check', 'testing mic', 'hello can you hear', 'hello can you hear me']) {
      expect(routeVoiceCommand(s, []).intent).toBe('hearing-check')
      expect(conversationalCommand(s)?.intent).toBe('hearing-check')
    }
    const r = await runAiTask('ask-question', { question: 'hear me' })
    const d = r.data as { answer: string; study: unknown[]; terms: unknown[]; intent: string }
    expect(d.intent).toBe('hearing-check')
    expect(d.answer).toContain('I can hear you')
    expect(d.answer).not.toContain('could not reach')
    expect(d.study).toEqual([]); expect(d.terms).toEqual([])
  })
  test('greeting / repeat / clarify / stop / thanks', () => {
    expect(routeVoiceCommand('hello', []).intent).toBe('greeting')
    expect(routeVoiceCommand('repeat that', []).intent).toBe('repeat')
    expect(routeVoiceCommand('say that again', []).intent).toBe('repeat')
    expect(routeVoiceCommand('what do you mean', []).intent).toBe('clarify')
    expect(routeVoiceCommand('stop', []).intent).toBe('stop')
    expect(routeVoiceCommand('thank you', []).intent).toBe('thanks')
  })
  test('fresher roadmap / investigation / topic flows (exact phrases)', async () => {
    for (const s of ["I'm a fresher", 'I want to start as a SOC analyst, how do I do and what do I learn', 'I want to start as a stock analyst', 'where do I start']) {
      expect(routeVoiceCommand(s, []).intent).toBe('fresher-roadmap')
    }
    // No topic mentioned yet: ask which topic instead of assuming roadmap.
    expect(routeVoiceCommand('hi I want to learn', []).intent).toBe('clarify-topic')
    const road = await runAiTask('ask-question', { question: "I'm a fresher, I want to start as SOC analyst, what do I learn" })
    expect((road.data as { answer: string }).answer).toContain('fresher SOC analyst path')
    expect((road.data as { answer: string }).answer).toContain('SIEM')
    // general roadmap not blocked by Guide OFF; active-case help is
    const roadOff = await runAiTask('ask-question', { question: 'where do I start as a fresher', guideMode: 'solo' })
    expect((roadOff.data as { intent: string }).intent).toBe('fresher-roadmap')
    for (const s of ['teach me how to investigate', 'how to investigate L1 alerts', 'teach me how to investigate any fresher L1 alerts']) {
      expect(routeVoiceCommand(s, []).intent).toBe('teach-investigation')
    }
    const inv = await runAiTask('ask-question', { question: 'teach me how to investigate L1 alerts' })
    expect((inv.data as { answer: string }).answer).toContain('for, against, and unknown')
    expect((inv.data as { answer: string }).answer).toContain('Check question')
    expect(voiceFlowCommand('hi I want to learn about phishing')?.intent).toBe('learn-topic')
    expect(routeVoiceCommand('hi I want to learn about phishing', []).intent).toBe('ask')
    const topic = await runAiTask('ask-question', { question: 'hi I want to learn about phishing' })
    expect((topic.data as { answer: string }).answer.toLowerCase()).toContain('phishing')
  })
  test('study questions are not conversational', () => {
    expect(conversationalCommand('what is DNS tunneling')).toBeNull()
    // v255 repair: "how do I investigate an alert" is now a FLOW intent
    // (the 383f93f teach-investigation script — spoken teaching, no AI,
    // no DB), so the conversational tier claims it; a plain knowledge
    // question stays non-conversational.
    expect(conversationalCommand('how do I investigate an alert')?.intent).toBe('teach-investigation')
    expect(routeVoiceCommand('what is DNS tunneling', []).intent).toBe('ask')
  })
})

describe('ask-question / copilot conversational + guide-off (no AI, no DB context)', () => {
  test('hearing check returns no lessons or glossary', async () => {
    const r = await runAiTask('ask-question', { question: 'can you hear my voice' })
    expect(r.ok).toBeTrue()
    const d = r.data as { answer: string; study: unknown[]; terms: unknown[]; intent: string }
    expect(d.intent).toBe('hearing-check')
    expect(d.study).toEqual([])
    expect(d.terms).toEqual([])
    expect(d.answer).toContain('I can hear you')
  })
  test('guide OFF zero help for ask-question and copilot', async () => {
    for (const mode of ['solo', 'off', 'certification']) {
      const a = await runAiTask('ask-question', { question: 'how do I investigate this alert', guideMode: mode })
      expect((a.data as { provider: string }).provider).toBe('guide-off')
      expect((a.data as { study: unknown[] }).study).toEqual([])
      const c = await runAiTask('copilot', { view: 'triage', question: 'what should I do with this alert' }, { guideMode: mode })
      expect((c.data as { provider: string }).provider).toBe('guide-off')
      expect((c.data as { reply: string }).reply).toContain('cannot give hints')
    }
  })
  test('conversational fallback never returns first-course lessons/glossary', async () => {
    const r = await runAiTask('ask-question', { question: 'zxqv wobble nonsense phrase' })
    const d = r.data as { study: unknown[]; terms: unknown[]; provider: string }
    expect(d.study).toEqual([])
    expect(d.terms).toEqual([])
    expect(d.provider).toBe('deterministic')
  })
  test('glossary grounding is relevance-only', () => {
    expect(buildStudyGrounding('can you hear my voice').glossary).toEqual([])
    expect(buildStudyGrounding('what is DNS tunneling').glossary.length).toBeGreaterThan(0)
  })
})

describe('guide signal fail-closed', () => {
  test('explicit off/certification never defaults to guided', () => {
    expect(guideSignal('off')).toBe('off')
    expect(guideSignal('global-off')).toBe('off')
    expect(guideSignal('exam')).toBe('certification')
    expect(guideIsOff('solo')).toBeTrue()
    expect(guideIsOff('review')).toBeTrue()
    expect(guideIsOff('review', true)).toBeFalse()
    expect(guideIsOff('guided')).toBeFalse()
    expect(isGuideOff('certification')).toBeTrue()
  })
})

describe('Nemotron-first voice ladder', () => {
  beforeEach(() => resetAiProviderStateForTest())
  test('nvidia-first answers before ZAI', async () => {
    let zaiCalled = false
    const r = await chatWithLadder(CALL, deps({ zai: async () => { zaiCalled = true; return 'zai' } }), 'nvidia-first')
    expect(r.provider).toBe('nvidia')
    expect(zaiCalled).toBeFalse()
  })
  test('nvidia-only never touches ZAI', async () => {
    let zaiCalled = false
    const r = await chatWithLadder(CALL, deps({
      nvidia: async () => null,
      zai: async () => { zaiCalled = true; return 'zai' },
    }), 'nvidia-only')
    expect(r.text).toBeNull()
    expect(zaiCalled).toBeFalse()
  })
})

describe('nvidiaVoiceChat request shaping', () => {
  const saved = { ...process.env }
  beforeEach(() => { delete process.env.NVIDIA_API_KEY; delete process.env.GLM_API_KEY; delete process.env.KIMI_API_KEY; delete process.env.MINIMAX_API_KEY;  __resetNvidiaStateForTests() })
  afterEach(() => { process.env = { ...saved } })
  test('not configured is honest', async () => {
    delete process.env.NVIDIA_API_KEY
    const r = await nvidiaVoiceChat({ system: 's', user: 'hello' })
    expect(r.ok).toBeFalse()
    if (!r.ok) expect(r.code).toBe('not-configured')
  })
  test('voice model env override, endpoint and body shape, no secret in result', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    process.env.NVIDIA_VOICE_MODEL = 'nvidia/nemotron-test-voice'
    expect(nvidiaVoiceModel()).toBe('nvidia/nemotron-test-voice')
    let url = ''
    let body: Record<string, unknown> = {}
    const fetchImpl = (async (u: string, init: RequestInit) => {
      url = u
      body = JSON.parse(String(init.body)) as Record<string, unknown>
      return new Response(JSON.stringify({ choices: [{ message: { content: 'spoken answer' } }] }), { status: 200 })
    }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'what is phishing' }, { fetchImpl, timeoutMs: 1000, maxRetries: 0 })
    expect(r.ok).toBeTrue()
    expect(url).toContain('integrate.api.nvidia.com/v1/chat/completions')
    expect(body.model).toBe('nvidia/nemotron-test-voice')
    expect(JSON.stringify(r)).not.toContain('dummy-test-value')
  })
  test('guide-off refuses before network', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    let called = false
    const fetchImpl = (async () => { called = true; return new Response('{}') }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'hint please' }, { fetchImpl, mode: 'solo' })
    expect(r.ok).toBeFalse()
    if (!r.ok) expect(r.code).toBe('guide-off')
    expect(called).toBeFalse()
  })
})

describe('ai route fast 401 + task list sync', () => {
  test('provider HTTP error is specific (401 key rejected, model surfaced)', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    delete process.env.GLM_API_KEY
    delete process.env.KIMI_API_KEY
    delete process.env.MINIMAX_API_KEY
    delete process.env.NVIDIA_VOICE_MODEL
    const fetchImpl = (async () => new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })) as unknown as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'what is phishing' }, { fetchImpl, timeoutMs: 1000, maxRetries: 0 })
    expect(r.ok).toBeFalse()
    if (!r.ok) { expect(r.status).toBe(401); expect(r.message).toContain('HTTP 401'); expect(r.message).toContain('key rejected'); expect(r.model).toBe('nvidia/nemotron-3.5-lightning-30b-a3b') }
    expect(nvidiaVoiceModel()).toBe('nvidia/nemotron-3.5-lightning-30b-a3b')
  })
  test('unauthenticated ask-question is a fast 401', async () => {
    const started = Date.now()
    const res = await aiPOST(new NextRequest('http://localhost:3000/api/soc/ai', {
      method: 'POST',
      body: JSON.stringify({ task: 'ask-question', payload: { question: 'can you hear my voice' } }),
      headers: { 'content-type': 'application/json' },
    }) as NextRequest)
    expect(res.status).toBe(401)
    expect(Date.now() - started).toBeLessThan(5000)
  })
  test('route task list matches registry', () => {
    expect([...AI_ROUTE_TASKS]).toEqual(AI_TASKS)
  })
})
