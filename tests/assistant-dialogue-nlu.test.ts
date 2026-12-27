import { afterEach, describe, expect, test } from 'bun:test'
import { analyzeAssistantDialogue, extractValidTopic, lessonRelevanceScore, normalizeAssistantDialogue } from '../src/lib/soc/assistant-dialogue'
import { conversationalCommand, routeVoiceCommand } from '../src/lib/soc/voice-intents'
import { retrieveLessonContent, runAiTask } from '../src/lib/soc/ai-tasks'
import { nvidiaVoiceChat } from '../src/lib/soc/nvidia'
import { __resetNvidiaModelStateForTests } from '../src/lib/soc/nvidia-models'

describe('advanced voice dialogue NLU — exact reported transcripts', () => {
  test('missing topic asks clarification and remembers pending intent', () => {
    const first = analyzeAssistantDialogue('I want to learn about something')
    expect(first.kind).toBe('clarify-topic')
    expect(first.ack).toContain('What topic')
    expect(first.ack).toContain('phishing, DNS, identity, SIEM, investigation, or the fresher roadmap')
    expect(first.state.pending).toBe('topic')

    const follow = analyzeAssistantDialogue('phishing', { state: first.state })
    expect(follow.kind).toBe('learn-topic')
    expect(follow.topic).toBe('phishing')
    expect(follow.ack).toContain('Stage one')
    expect(follow.state.pending).toBeNull()

    const next = analyzeAssistantDialogue('next', { state: follow.state })
    expect(next.kind).toBe('follow-up')
    expect(next.ack).toContain('Stage two')
    const quiz = analyzeAssistantDialogue('quiz', { state: next.state })
    expect(quiz.ack).toContain('Quiz on phishing')
  })

  test('correction sentence is never taught as a topic', () => {
    const r = analyzeAssistantDialogue('when I ask you I want to learn I want to mention what I want to learn I have not mentioned yet')
    expect(r.kind).toBe('correction')
    expect(r.topic).toBeUndefined()
    expect(r.ack).toContain('you have not mentioned the topic yet')
    expect(r.ack).not.toContain('let us learn when')
    expect(r.state.pending).toBe('topic')
    expect(extractValidTopic('when I ask you I want to learn I have not mentioned yet')).toBeNull()
  })

  test('ASR investment becomes investigation in SOC context', () => {
    expect(normalizeAssistantDialogue('how to investment')).toBe('how to investigate')
    const r = analyzeAssistantDialogue('how to investment')
    expect(r.kind).toBe('teach-investigation')
    expect(r.topic).toBe('investigation')
    expect(r.ack).toContain('intake')
    expect(r.ack.toLowerCase()).not.toContain('portfolio')
  })

  test('for a fresher gives roadmap without hearing acknowledgement', () => {
    const r = analyzeAssistantDialogue('for a fresher')
    expect(r.kind).toBe('fresher-roadmap')
    expect(r.ack).not.toContain('Yes, I can hear you')
    expect(r.state.level).toBe('fresher')
    const cmd = conversationalCommand('for a fresher')
    expect(cmd?.intent).toBe('fresher-roadmap')
    expect(cmd?.ack).not.toContain('Yes, I can hear you')
  })

  test('spaced SOC L M clarifies, then SOC L1 answer teaches L1', () => {
    const r = analyzeAssistantDialogue('teach me about s o c l m')
    expect(r.kind).toBe('clarify-asr')
    expect(r.ack).toContain('Did you mean SOC L1, SOC analyst, or SIEM')
    expect(r.state.pending).toBe('asr-clarify')
    const follow = analyzeAssistantDialogue('SOC L1', { state: r.state })
    expect(follow.topic).toBe('soc l1')
    expect(follow.ack).toContain('SOC L1 is the first investigation seat')
  })

  test('stock analyst and gibberish handling', () => {
    expect(normalizeAssistantDialogue('I want to start as a stock analyst')).toContain('soc analyst')
    expect(analyzeAssistantDialogue('I want to start as a stock analyst').kind).toBe('fresher-roadmap')
    expect(analyzeAssistantDialogue('zxqv').kind).toBe('clarify-asr')
    expect(routeVoiceCommand('teach me about s o c l m', []).intent).toBe('clarify-asr')
  })

  test('ask-question exact transcripts return no irrelevant lessons or provider error', async () => {
    for (const question of [
      'I want to learn about something',
      'when I ask you I want to learn I want to mention what I want to learn I have not mentioned yet',
      'teach me about s o c l m',
    ]) {
      const out = await runAiTask('ask-question', { question, guideMode: 'guided' })
      const data = out.data as { answer: string; study?: unknown[]; terms?: unknown[]; providerError?: string; dialogueState?: { pending?: string } }
      expect(out.ok).toBe(true)
      expect(data.study ?? []).toEqual([])
      expect(data.terms ?? []).toEqual([])
      expect(data.providerError).toBeUndefined()
      expect(data.dialogueState?.pending).toBeTruthy()
    }
  })

  test('lesson relevance threshold blocks generic/gibberish and allows matched topic', () => {
    expect(retrieveLessonContent('I want to learn about something', 2)).toEqual([])
    expect(retrieveLessonContent('teach me about s o c l m', 2)).toEqual([])
    expect(retrieveLessonContent('when I ask you I have not mentioned yet', 2)).toEqual([])
    expect(lessonRelevanceScore('I want to learn about something', 'SOC Operations', ['Something to check'])).toBe(0)
    expect(lessonRelevanceScore('teach me phishing', 'Phishing Analysis', ['Headers'], 'phishing')).toBeGreaterThan(0)
    const phishing = retrieveLessonContent('teach me about phishing', 2, 'phishing')
    expect(phishing.length).toBeGreaterThan(0)
    expect(phishing.every((p) => /phish|mail|email/i.test(`${p.course} ${p.lesson}`))).toBe(true)
  })
})

describe('NVIDIA provider error taxonomy and chain stopping', () => {
  // v256 test isolation: this block sets NVIDIA_API_KEY and marks rungs
  // broken (the 404-walk pin). Both MUST be restored afterwards — the
  // suite runs in one process, and a leaked key or a lightning rung
  // left broken-for-an-hour silently shortens OTHER files' chain walks
  // (the v230 8-usage-row pin lost two rungs to exactly this leak).
  const savedEnv = { ...process.env }
  afterEach(() => {
    process.env = { ...savedEnv }
    __resetNvidiaModelStateForTests()
  })
  test('network failure stops after first rung with cause and action', async () => {
    process.env.NVIDIA_API_KEY = 'test-key-not-real'
    __resetNvidiaModelStateForTests()
    let calls = 0
    const fetchImpl = (async () => {
      calls += 1
      const err = new TypeError('fetch failed') as TypeError & { cause?: { code: string } }
      err.cause = { code: 'ENOTFOUND' }
      throw err
    }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'hello' }, { fetchImpl, timeoutMs: 12_000 })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(calls).toBe(1)
      expect(r.code).toBe('network')
      expect(r.attempts?.length).toBe(1)
      expect(r.message).toContain('no HTTP response')
      expect(r.message).toContain('ENOTFOUND')
      expect(r.message).toContain('Changing the key will not fix')
      expect(r.message).not.toContain('All 3 model rungs failed')
    }
  })

  test('HTTP 401 stops chain and surfaces exact action', async () => {
    process.env.NVIDIA_API_KEY = 'test-key-not-real'
    delete process.env.GLM_API_KEY
    delete process.env.KIMI_API_KEY
    delete process.env.MINIMAX_API_KEY
    __resetNvidiaModelStateForTests()
    let calls = 0
    const fetchImpl = (async () => {
      calls += 1
      return new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'hello' }, { fetchImpl, timeoutMs: 12_000 })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(calls).toBe(1)
      expect(r.status).toBe(401)
      expect(r.message).toContain('NVIDIA HTTP 401')
      expect(r.message).toContain('replace NVIDIA_API_KEY in Vercel')
    }
  })

  test('HTTP 404 model failure walks to nano-omni reasoning model', async () => {
    process.env.NVIDIA_API_KEY = 'test-key-not-real'
    __resetNvidiaModelStateForTests()
    const models: string[] = []
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model: string }
      models.push(body.model)
      if (models.length === 1) return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } })
      return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200, headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'hello' }, { fetchImpl, timeoutMs: 12_000 })
    expect(r.ok).toBe(true)
    expect(models).toEqual([
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    ])
  })
})
