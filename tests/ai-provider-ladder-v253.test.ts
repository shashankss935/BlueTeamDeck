// ============================================================
// v253 — the dual-provider talk-back ladder + the NVIDIA voice
// wrappers. Hermetic: the ladder is tested through injected legs
// (no network, no SDK); the nvidia wrappers are tested through
// fetchImpl injection + env-var setup/teardown, the same seams
// the v230 nvidia tests established.
// ============================================================
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import {
  chatWithLadder,
  resetAiProviderStateForTest,
  aiProviderStatus,
  type AiCall,
  type LadderDeps,
} from '../src/lib/soc/ai'
import {
  nvidiaAsrTranscribe,
  nvidiaTtsSynthesize,
  nvidiaChatText,
  __resetNvidiaStateForTests,
} from '../src/lib/soc/nvidia'

const CALL: AiCall = { system: 'sys', user: 'ask' }

function fakeDeps(over: Partial<LadderDeps> = {}): LadderDeps {
  return {
    zai: async () => 'zai says',
    nvidia: async () => null,
    nvidiaConfigured: () => false,
    ...over,
  }
}

describe('v253 chatWithLadder (dual-provider talk-back)', () => {
  beforeEach(() => resetAiProviderStateForTest())

  test('primary success answers on rung 1 — fallback never called', async () => {
    let nvCalled = false
    const r = await chatWithLadder(CALL, fakeDeps({
      zai: async () => ' hello ',
      nvidia: async () => { nvCalled = true; return 'nv' },
      nvidiaConfigured: () => true,
    }))
    expect(r.text).toBe(' hello ')
    expect(r.provider).toBe('zai')
    expect(r.err).toBeNull()
    expect(nvCalled).toBe(false)
    expect(aiProviderStatus().last).toBe('zai')
    expect(aiProviderStatus().ok.zai).toBe(1)
  })

  test('primary failure falls through to NVIDIA when configured', async () => {
    const boom = new Error('429 rate limited')
    const r = await chatWithLadder(CALL, fakeDeps({
      zai: async () => { throw boom },
      nvidia: async () => 'nemotron answers',
      nvidiaConfigured: () => true,
    }))
    expect(r.text).toBe('nemotron answers')
    expect(r.provider).toBe('nvidia')
    expect(r.err).toBe(boom) // the ZAI error still travels out for 429 handling
    expect(aiProviderStatus().last).toBe('nvidia')
    expect(aiProviderStatus().ok.nvidia).toBe(1)
    expect(aiProviderStatus().ok.zai).toBe(0)
  })

  test('not-configured fallback is a silent no-op', async () => {
    let nvCalled = false
    const boom = new Error('upstream down')
    const r = await chatWithLadder(CALL, fakeDeps({
      zai: async () => { throw boom },
      nvidia: async () => { nvCalled = true; return 'never' },
      nvidiaConfigured: () => false,
    }))
    expect(r.text).toBeNull()
    expect(r.provider).toBeNull()
    expect(r.err).toBe(boom)
    expect(nvCalled).toBe(false)
  })

  test('both legs failing returns null with the original error', async () => {
    const boom = new Error('quota')
    const r = await chatWithLadder(CALL, fakeDeps({
      zai: async () => { throw boom },
      nvidia: async () => { throw new Error('nv down') },
      nvidiaConfigured: () => true,
    }))
    expect(r.text).toBeNull()
    expect(r.provider).toBeNull()
    expect(r.err).toBe(boom)
    expect(aiProviderStatus().calls.nvidia).toBe(1)
    expect(aiProviderStatus().ok.nvidia).toBe(0)
  })

  test('an empty primary reply counts as failure and tries rung 2', async () => {
    const r = await chatWithLadder(CALL, fakeDeps({
      zai: async () => '   ',
      nvidia: async () => 'nv text',
      nvidiaConfigured: () => true,
    }))
    expect(r.text).toBe('nv text')
    expect(r.provider).toBe('nvidia')
  })

  test('status reports the honest ladder shape and counters', async () => {
    resetAiProviderStateForTest()
    // isolation guard: clear all provider env keys so host env or
    // prior tests cannot satisfy the honest-unconfigured assertion
    const keys = ['NVIDIA_API_KEY', 'KIMI_API_KEY', 'MINIMAX_API_KEY', 'GLM_API_KEY', 'ZAI_API_KEY', 'ZAI_BASE_URL', 'GLM_BASE_URL'] as const
    const prev = Object.fromEntries(keys.map((k) => [k, process.env[k]]))
    for (const k of keys) delete process.env[k]
    try {
      const s0 = aiProviderStatus()
      expect(s0.last).toBeNull()
      expect(s0.calls.zai).toBe(0)
      expect(s0.ladder.primary).toBe('zai')
      expect(s0.ladder.fallback).toBe('nvidia')
      // without env the fallback is honestly reported unconfigured
      expect(s0.ladder.fallbackConfigured).toBe(false)
    } finally {
      for (const k of keys) {
        if (prev[k] === undefined) delete process.env[k]
        else process.env[k] = prev[k]
      }
    }
  })
})

// ---------------- nvidia voice wrappers ----------------

const ENV_KEYS = ['NVIDIA_API_KEY', 'NVIDIA_ENABLE_ASR', 'NVIDIA_ENABLE_TTS', 'NVIDIA_ASR_MODEL', 'NVIDIA_TTS_MODEL', 'NVIDIA_TTS_VOICE'] as const
const saved: Record<string, string | undefined> = {}

beforeEach(() => { delete process.env.NVIDIA_API_KEY; delete process.env.GLM_API_KEY; delete process.env.KIMI_API_KEY; delete process.env.MINIMAX_API_KEY; 
  for (const k of ENV_KEYS) saved[k] = process.env[k]
  __resetNvidiaStateForTests()
})
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

function jsonRes(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } })
}

const RIFF_WAV = Buffer.concat([Buffer.from('RIFF', 'ascii'), Buffer.alloc(60, 0)])

describe('v253 nvidiaAsrTranscribe (Parakeet rung 2)', () => {
  test('honest not-configured gate without NVIDIA_API_KEY', async () => {
    delete process.env.NVIDIA_API_KEY
    const r = await nvidiaAsrTranscribe({ audioBase64: Buffer.from('x').toString('base64') })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.code).toBe('not-configured')
      expect(r.envVars).toContain('NVIDIA_API_KEY')
    }
  })

  test('transcribes via the OpenAI-compatible endpoint when configured', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    let hitUrl = ''
    const r = await nvidiaAsrTranscribe(
      { audioBase64: Buffer.alloc(2048, 1).toString('base64') },
      { fetchImpl: (async (url: string) => { hitUrl = String(url); return jsonRes({ text: '  show me the mail  ' }) }) as unknown as typeof fetch, maxRetries: 0 },
    )
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.data.text).toBe('show me the mail')
    expect(hitUrl).toContain('/audio/transcriptions')
  })

  test('hard upstream error degrades honestly', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    const r = await nvidiaAsrTranscribe(
      { audioBase64: Buffer.alloc(2048, 1).toString('base64') },
      { fetchImpl: (async () => jsonRes({}, 500)) as unknown as typeof fetch, maxRetries: 0 },
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('upstream')
  })

  test('empty payload rejected before any network', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    const r = await nvidiaAsrTranscribe({ audioBase64: '' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('invalid-input')
  })
})

describe('v253 nvidiaTtsSynthesize (Magpie rung 2)', () => {
  test('honest not-configured gate without NVIDIA_API_KEY', async () => {
    delete process.env.NVIDIA_API_KEY
    const r = await nvidiaTtsSynthesize({ text: 'hello' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('not-configured')
  })

  test('returns a RIFF-checked WAV buffer when configured', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    let hitUrl = ''
    const r = await nvidiaTtsSynthesize(
      { text: 'hello deck', voice: 'tutor', speed: 1.2 },
      { fetchImpl: (async (url: string) => { hitUrl = String(url); return new Response(new Uint8Array(RIFF_WAV), { status: 200 }) }) as unknown as typeof fetch, maxRetries: 0 },
    )
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.data.wav.toString('ascii', 0, 4)).toBe('RIFF')
    expect(hitUrl).toContain('/audio/speech')
  })

  test('non-WAV body is a malformed-response, never a fake buffer', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    const r = await nvidiaTtsSynthesize(
      { text: 'hello' },
      { fetchImpl: (async () => new Response(new Uint8Array(Buffer.from('not-a-wav-at-all', 'utf8')), { status: 200 })) as unknown as typeof fetch, maxRetries: 0 },
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('malformed-response')
  })
})

describe('v253 nvidiaChatText (ladder rung 2)', () => {
  test('honest not-configured gate without NVIDIA_API_KEY', async () => {
    delete process.env.NVIDIA_API_KEY
    const r = await nvidiaChatText({ system: 's', user: 'u' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('not-configured')
  })

  test('passes the task prompt through verbatim (no anti-spoiler prefix)', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    let body = ''
    const r = await nvidiaChatText(
      { system: 'You are the briefing writer.', user: 'ops data here' },
      { fetchImpl: (async (_url: unknown, init: RequestInit) => { body = String(init.body); return jsonRes({ choices: [{ message: { content: ' brief text ' } }] }) }) as unknown as typeof fetch, maxRetries: 0 },
    )
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.data.text).toBe('brief text')
    const parsed = JSON.parse(body) as { messages: Array<{ role: string; content: string }> }
    expect(parsed.messages[0]!.content).toBe('You are the briefing writer.')
    expect(parsed.messages[0]!.role).toBe('system')
    expect(parsed.messages[1]!.content).toBe('ops data here')
    expect(body).not.toContain('SOC mentor')
  })

  test('empty user prompt is invalid-input before any network', async () => {
    process.env.NVIDIA_API_KEY = 'test-key'
    const r = await nvidiaChatText({ system: 's', user: '   ' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('invalid-input')
  })
})
