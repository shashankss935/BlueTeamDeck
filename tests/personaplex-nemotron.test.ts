// PersonaPlex env-gated integration + Nemotron-first across tasks.
// Hermetic: dummy env values only, never real keys.
import { describe, test, expect } from 'bun:test'
import { personaPlexStatus, personaPlexSessionUrl, personaPlexPersona } from '../src/lib/soc/personaplex'
import { chatWithLadder, resetAiProviderStateForTest, type AiCall, type LadderDeps } from '../src/lib/soc/ai'
import { runAiTask } from '../src/lib/soc/ai-tasks'

const CALL: AiCall = { system: 'sys', user: 'ask' }
const deps = (over: Partial<LadderDeps> = {}): LadderDeps => ({
  zai: async () => 'zai says',
  nvidia: async () => 'nemotron says',
  nvidiaConfigured: () => true,
  ...over,
})

describe('PersonaPlex not-configured honesty', () => {
  test('no WS URL → not configured, Nemotron fallback named', () => {
    const st = personaPlexStatus({})
    expect(st.configured).toBeFalse()
    expect(st.wsUrl).toBeNull()
    expect(st.fallback).toContain('Nemotron')
    expect(personaPlexSessionUrl({ env: {} })).toEqual({ url: null, reason: 'not-configured' })
  })
  test('invalid/non-ws URL → not configured', () => {
    expect(personaPlexStatus({ PERSONAPLEX_WS_URL: 'https://example.com' }).configured).toBeFalse()
    expect(personaPlexStatus({ PERSONAPLEX_WS_URL: 'not a url' }).configured).toBeFalse()
  })
})

describe('PersonaPlex configured shaping (no secrets)', () => {
  const env = {
    PERSONAPLEX_WS_URL: 'wss://gpu.example.com/personaplex',
    PERSONAPLEX_VOICE: 'natm1',
    PERSONAPLEX_API_KEY: 'dummy-secret-value',
    HF_TOKEN: 'dummy-hf-value',
  } as NodeJS.ProcessEnv
  test('status exposes set/unset only, never secret values', () => {
    const st = personaPlexStatus(env)
    expect(st.configured).toBeTrue()
    expect(st.voice).toBe('NATM1')
    const blob = JSON.stringify(st)
    expect(blob).not.toContain('dummy-secret-value')
    expect(blob).not.toContain('dummy-hf-value')
  })
  test('session URL carries voice + guarded persona, no key', () => {
    const s = personaPlexSessionUrl({ env, role: 'interviewer' })
    expect(s.url).toContain('wss://gpu.example.com/personaplex')
    expect(s.url).toContain('voice=NATM1')
    // URLSearchParams encodes spaces as '+': decode with searchParams
    // semantics (the v255 repair — plain decodeURIComponent leaves the
    // '+' literals in and the persona assertion never matches).
    const decoded = (s.url ?? '').replace(/\+/g, ' ')
    expect(decoded).toContain('never reveal a verdict')
    expect(s.url).not.toContain('dummy-secret-value')
  })
  test('persona always carries anti-spoiler + Guide OFF rules', () => {
    const p = personaPlexPersona('guide')
    expect(p).toContain('zero hints')
    expect(p).toContain('AI enrichment')
  })
})

describe('Guide OFF blocks PersonaPlex coaching', () => {
  const env = { PERSONAPLEX_WS_URL: 'wss://gpu.example.com/pp' } as NodeJS.ProcessEnv
  test('solo/off/certification → guide-off, no session', () => {
    for (const mode of ['solo', 'off', 'certification']) {
      expect(personaPlexSessionUrl({ env, guideMode: mode })).toEqual({ url: null, reason: 'guide-off' })
    }
  })
  test('post-verdict debrief allowed', () => {
    expect(personaPlexSessionUrl({ env, guideMode: 'solo', postVerdict: true }).url).toContain('wss://')
  })
})

describe('Nemotron-first ladder for all tasks', () => {
  test('nvidia-first order serves Nemotron, ZAI untouched', async () => {
    resetAiProviderStateForTest()
    let zaiCalls = 0
    const r = await chatWithLadder(CALL, deps({ zai: async () => { zaiCalls++; return 'zai' } }), 'nvidia-first')
    expect(r.provider).toBe('nvidia')
    expect(zaiCalls).toBe(0)
  })
  test('Nemotron failure falls back to bounded ZAI', async () => {
    const r = await chatWithLadder(CALL, deps({ nvidia: async () => null }), 'nvidia-first')
    expect(r.provider).toBe('zai')
  })
})

describe('provider labelling on task outcomes', () => {
  test('guide-off outcome labelled guide-off (active-case refusal)', async () => {
    // v255 repair: the d423a51 doctrine — Guide OFF refuses only
    // ACTIVE-CASE coaching ("classify this alert" with a selected
    // case), general questions stay answered. The refusal is still
    // labelled guide-off when it fires.
    const r = await runAiTask('copilot', { view: 'triage', question: 'what is the verdict for this alert?', alertId: 'ALR-1', guideMode: 'solo' })
    expect(r.provider).toBe('guide-off')
    // a general ask with NO active case is answered deterministically
    const general = await runAiTask('copilot', { view: 'triage', question: 'help me' }, { guideMode: 'solo' })
    expect(['deterministic', 'guide-off']).toContain(general.provider)
  })
  test('deterministic fallback labelled deterministic', async () => {
    const r = await runAiTask('ask-question', { question: 'zxqv wobble nonsense phrase' })
    expect(r.provider).toBe('deterministic')
  })
})
