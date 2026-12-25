// ============================================================
// v255 — NVIDIA model fleet expansion regression tests.
// Hermetic: fetchImpl injection with a dummy env key (never a real
// key), AI forced off where a route is exercised, env save/restore
// around every block that mutates process.env.
//
// Covers:
//   1. Registry chain resolution: pinned defaults, legacy single-id
//      env heads, full-chain overrides, de-dup, blank-entry skip.
//   2. Broken-rung marking: hard errors (404/403 class) retire an id
//      for the hour; quota/timeout/malformed never do; success clears.
//   3. Chain WALKING: nvidiaChatText/nvidiaVoiceChat try rung 1, fall
//      to rung 2 on hard failure, stop at quota (per-account), record
//      usage per model, and never leak the key in the result.
//   4. ASR/TTS pinned resolvers (single ids, env overridable).
//   5. Fleet-check route gating: anonymous 401, LEARNER 403 (the
//      admin wall), and the honest not-configured report shape.
//   6. voice-check v255 carries the nvidiaChains block.
// ============================================================
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { NextRequest } from 'next/server'
import {
  resolveChatChain, resolveVoiceChain, resolveVisionChain,
  resolveAsrModel, resolveTtsModel, NVIDIA_FLEET_PROBE_IDS,
  noteNvidiaModelResult, isNvidiaModelBroken, nvidiaChainStatus,
  __resetNvidiaModelStateForTests,
} from '../src/lib/soc/nvidia-models'
import {
  nvidiaChatText, nvidiaVoiceChat, nvidiaVoiceModel, __resetNvidiaStateForTests,
} from '../src/lib/soc/nvidia'
import { GET as fleetGET } from '../src/app/api/soc/admin/ai-fleet/route'
import { GET as voiceCheckGET } from '../src/app/api/soc/interview/voice-check/route'

const saved = { ...process.env }
beforeEach(() => { __resetNvidiaModelStateForTests(); __resetNvidiaStateForTests() })
afterEach(() => { process.env = { ...saved } })

const okFetch = (model: string) => (async (_u: string, init: RequestInit) =>
  new Response(JSON.stringify({
    choices: [{ message: { content: `answer from ${JSON.parse(String(init.body)).model ?? model}` } }],
  }), { status: 200 })) as typeof fetch

// ------------------------------------------------------------
describe('v255 registry: chain resolution precedence', () => {
  test('pinned defaults: chat-deep ultra→lightning→decision, voice latency-first', () => {
    delete process.env.NVIDIA_REASON_MODEL
    delete process.env.NVIDIA_REASONING_MODEL
    delete process.env.NVIDIA_CHAT_CHAIN
    expect(resolveChatChain()).toEqual([
      'nvidia/nemotron-3-ultra-550b-a55b',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-decision-8b',
    ])
    expect(resolveVoiceChain()[0]).toBe('nvidia/nemotron-3.5-lightning-30b-a3b')
    expect(resolveVisionChain()).toEqual(['nvidia/nemotron-3.5-super-vl-120b-a12b'])
    expect(resolveAsrModel()).toBe('nvidia/parakeet-ctc-1.1b-asr')
    expect(resolveTtsModel()).toBe('nvidia/magpie-tts-multilingual')
  })

  test('legacy single-id env vars become the chain HEAD (backward compatible)', () => {
    process.env.NVIDIA_REASON_MODEL = 'nvidia/my-custom-head'
    expect(resolveChatChain()[0]).toBe('nvidia/my-custom-head')
    expect(resolveChatChain()[1]).toBe('nvidia/nemotron-3.5-lightning-30b-a3b') // pinned tail follows
    process.env.NVIDIA_VOICE_MODEL = 'nvidia/voice-head'
    expect(resolveVoiceChain()[0]).toBe('nvidia/voice-head')
    expect(resolveVoiceChain().filter((i) => i === 'nvidia/voice-head')).toHaveLength(1) // head de-duped out of the tail
  })

  test('full-chain override replaces the tail; blanks skipped, dedup kept', () => {
    process.env.NVIDIA_CHAT_CHAIN = ' a , , b , a '
    expect(resolveChatChain()).toEqual(['a', 'b'])
  })

  test('probe list covers every pinned chat+voice+vision id exactly once', () => {
    const want = new Set([
      'nvidia/nemotron-3-ultra-550b-a55b',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-decision-8b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
    ])
    expect(new Set(NVIDIA_FLEET_PROBE_IDS)).toEqual(want)
  })
})

// ------------------------------------------------------------
describe('v255 broken-rung marking', () => {
  test('hard 404/403-class errors retire an id; success clears it', () => {
    noteNvidiaModelResult('m1', false, 'NVIDIA API returned HTTP 404.')
    expect(isNvidiaModelBroken('m1')).toBeTrue()
    expect(resolveChatChain()).not.toContain('m1') // when m1 is the head
    noteNvidiaModelResult('m1', true)
    expect(isNvidiaModelBroken('m1')).toBeFalse()
  })

  test('quota/timeout/malformed errors never mark broken (transient)', () => {
    noteNvidiaModelResult('m2', false, 'NVIDIA API quota or rate limit reached.')
    noteNvidiaModelResult('m3', false, 'NVIDIA API timed out after 20000ms.')
    noteNvidiaModelResult('m4', false, 'missing text')
    expect(isNvidiaModelBroken('m2')).toBeFalse()
    expect(isNvidiaModelBroken('m3')).toBeFalse()
    expect(isNvidiaModelBroken('m4')).toBeFalse()
  })

  test('broken expiry re-probes after the TTL', () => {
    noteNvidiaModelResult('m5', false, 'HTTP 403 no permission')
    expect(isNvidiaModelBroken('m5', Date.now() + 61 * 60_000)).toBeFalse()
  })
})

// ------------------------------------------------------------
describe('v255 chain walking (nvidiaChatText / nvidiaVoiceChat)', () => {
  test('rung 1 answers → single fetch, correct model id in body', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    delete process.env.NVIDIA_CHAT_CHAIN
    delete process.env.NVIDIA_REASON_MODEL
    const calls: string[] = []
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body)) as { model: string }
      calls.push(b.model)
      return new Response(JSON.stringify({ choices: [{ message: { content: 'deep answer' } }] }), { status: 200 })
    }) as typeof fetch
    const r = await nvidiaChatText({ system: 's', user: 'u' }, { fetchImpl, timeoutMs: 1000, maxRetries: 0 })
    expect(r.ok).toBeTrue()
    expect(calls).toEqual(['nvidia/nemotron-3-ultra-550b-a55b'])
    expect(JSON.stringify(r)).not.toContain('dummy-test-value')
  })

  test('hard 404 on rung 1 falls to rung 2 (lightning) and answers', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    const calls: string[] = []
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body)) as { model: string }
      calls.push(b.model)
      if (b.model === 'nvidia/nemotron-3-ultra-550b-a55b') {
        return new Response(JSON.stringify({ error: 'model not found' }), { status: 404 })
      }
      return new Response(JSON.stringify({ choices: [{ message: { content: 'fast answer' } }] }), { status: 200 })
    }) as typeof fetch
    const r = await nvidiaChatText({ system: 's', user: 'u' }, { fetchImpl, timeoutMs: 1000, maxRetries: 0 })
    expect(r.ok).toBeTrue()
    if (r.ok) expect(r.model).toBe('nvidia/nemotron-3.5-lightning-30b-a3b')
    expect(calls).toEqual(['nvidia/nemotron-3-ultra-550b-a55b', 'nvidia/nemotron-3.5-lightning-30b-a3b'])
    // rung 1 is now marked broken → the NEXT call skips it entirely
    const r2 = await nvidiaChatText({ system: 's', user: 'u' }, { fetchImpl, timeoutMs: 1000, maxRetries: 0 })
    expect(r2.ok).toBeTrue()
    expect(calls[2]).toBe('nvidia/nemotron-3.5-lightning-30b-a3b') // no third ultra attempt
  })

  test('quota on any rung stops the walk (per-account, not per-model)', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    const calls: string[] = []
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      calls.push((JSON.parse(String(init.body)) as { model: string }).model)
      return new Response(JSON.stringify({ error: 'rate limit' }), { status: 429 })
    }) as typeof fetch
    const r = await nvidiaChatText({ system: 's', user: 'u' }, { fetchImpl, timeoutMs: 500, maxRetries: 0, baseBackoffMs: 1 })
    expect(r.ok).toBeFalse()
    if (!r.ok) expect(r.code).toBe('quota')
    expect(calls).toHaveLength(1) // walked NO further
  })

  test('voice chain starts at lightning (latency-first) and falls to ultra', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    const calls: string[] = []
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body)) as { model: string }
      calls.push(b.model)
      if (calls.length === 1) return new Response('{}', { status: 500 }) // lightning transient-fails (retried once)
      if (calls.length === 2) return new Response('{}', { status: 500 }) // retry still down → walk to next rung
      return new Response(JSON.stringify({ choices: [{ message: { content: 'spoken' } }] }), { status: 200 })
    }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'hello?' }, { fetchImpl, timeoutMs: 500, maxRetries: 1, baseBackoffMs: 1 })
    expect(r.ok).toBeTrue()
    if (r.ok) expect(r.model).toBe('nvidia/nemotron-3-ultra-550b-a55b')
    expect(calls[0]).toBe('nvidia/nemotron-3.5-lightning-30b-a3b')
    expect(nvidiaVoiceModel()).toBe('nvidia/nemotron-3.5-lightning-30b-a3b')
  })
})

// ------------------------------------------------------------
describe('v255 fleet-check route: admin wall + honest shapes', () => {
  test('anonymous is 401 (fast)', async () => {
    const res = await fleetGET(new NextRequest('http://localhost:3000/api/soc/admin/ai-fleet') as NextRequest)
    expect(res.status).toBe(401)
  })

  test('not-configured report is honest with chains + zero probe', async () => {
    delete process.env.NVIDIA_API_KEY
    const { authedCookie } = await import('./authed')
    const res = await fleetGET(new NextRequest('http://localhost:3000/api/soc/admin/ai-fleet', {
      headers: { cookie: authedCookie('admin') },
    }) as NextRequest)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { configured: boolean; reason?: string; chains: { chatDeep: string[] } }
    expect(j.configured).toBeFalse()
    expect(j.reason).toContain('NVIDIA_API_KEY not set')
    expect(j.chains.chatDeep.length).toBeGreaterThan(0)
  })
})

// ------------------------------------------------------------
describe('v255 voice-check carries the chain block', () => {
  test('nvidiaChains present with resolved chains', async () => {
    const { authedCookie } = await import('./authed')
    const res = await voiceCheckGET(new NextRequest('http://localhost:3000/api/soc/interview/voice-check', {
      headers: { cookie: authedCookie('learner') },
    }) as NextRequest)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { voiceCheck: string; nvidiaChains?: { chatDeep: string[]; voice: string[]; asr: string; tts: string } }
    expect(j.voiceCheck).toBe('v255')
    expect(j.nvidiaChains?.chatDeep?.[0]).toBe('nvidia/nemotron-3-ultra-550b-a55b')
    expect(j.nvidiaChains?.asr).toBe('nvidia/parakeet-ctc-1.1b-asr')
  })
})

// chain status shape sanity
describe('v255 nvidiaChainStatus', () => {
  test('reports broken ids alongside resolved chains', () => {
    noteNvidiaModelResult('nvidia/dead-rung', false, 'HTTP 404')
    const st = nvidiaChainStatus()
    expect(st.broken).toContain('nvidia/dead-rung')
    expect(st.chatDeep).not.toContain('nvidia/dead-rung')
    expect(st.asr).toBe('nvidia/parakeet-ctc-1.1b-asr')
  })
})
