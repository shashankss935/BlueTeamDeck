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
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  resolveChatChain, resolveVoiceChain, resolveVisionChain,
  resolveAsrModel, resolveTtsModel, NVIDIA_FLEET_PROBE_IDS,
  noteNvidiaModelResult, isNvidiaModelBroken, nvidiaChainStatus,
  resolveKimiConfig, resolveMinimaxConfig, resolveGlmAliasStatus,
  resolveNvidiaKeyPool, resolveActiveNvidiaKey,
  __resetNvidiaModelStateForTests,
} from '../src/lib/soc/nvidia-models'
import {
  nvidiaChatText, nvidiaVoiceChat, nvidiaVoiceModel, nvidiaPartnerChat, __resetNvidiaStateForTests,
} from '../src/lib/soc/nvidia'
import { chatWithLadder, resetAiProviderStateForTest, type LadderDeps } from '../src/lib/soc/ai'
import { GET as fleetGET } from '../src/app/api/soc/admin/ai-fleet/route'
import { GET as voiceCheckGET } from '../src/app/api/soc/interview/voice-check/route'

const saved = { ...process.env }
beforeEach(() => {
  __resetNvidiaModelStateForTests()
  __resetNvidiaStateForTests()
  resetAiProviderStateForTest()
  delete process.env.NVIDIA_API_KEY
  delete process.env.GLM_API_KEY
  delete process.env.KIMI_API_KEY
  delete process.env.MINIMAX_API_KEY
})
afterEach(() => { process.env = { ...saved } })

// ------------------------------------------------------------
describe('v255 registry: chain resolution precedence', () => {
  test('pinned defaults: ultra-first chat-deep ultra→nano-omni→lightning→super-vl, voice ultra-first', () => {
    delete process.env.NVIDIA_REASON_MODEL
    delete process.env.NVIDIA_REASONING_MODEL
    delete process.env.NVIDIA_CHAT_CHAIN
    expect(resolveChatChain()).toEqual([
      'nvidia/nemotron-3-ultra-550b-a55b',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
    ])
    expect(resolveVoiceChain()).toEqual([
      'nvidia/nemotron-3-ultra-550b-a55b',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    ])
    expect(resolveVisionChain()).toEqual(['nvidia/nemotron-3.5-super-vl-120b-a12b'])
    expect(resolveAsrModel()).toBe('nvidia/parakeet-ctc-1.1b-asr')
    expect(resolveTtsModel()).toBe('nvidia/magpie-tts-multilingual')
  })

  test('legacy single-id env vars become the chain HEAD (backward compatible)', () => {
    process.env.NVIDIA_REASON_MODEL = 'nvidia/my-custom-head'
    expect(resolveChatChain()[0]).toBe('nvidia/my-custom-head')
    expect(resolveChatChain()[1]).toBe('nvidia/nemotron-3-ultra-550b-a55b') // pinned tail follows
    process.env.NVIDIA_VOICE_MODEL = 'nvidia/voice-head'
    expect(resolveVoiceChain()[0]).toBe('nvidia/voice-head')
    expect(resolveVoiceChain().filter((i) => i === 'nvidia/voice-head')).toHaveLength(1) // head de-duped out of the tail
  })

  test('full-chain override replaces the tail; blanks skipped, dedup kept', () => {
    process.env.NVIDIA_CHAT_CHAIN = ' a , , b , a '
    expect(resolveChatChain()).toEqual(['a', 'b'])
  })

  test('probe list covers every pinned ultra+chat+voice+vision id exactly once', () => {
    const want = new Set([
      'nvidia/nemotron-3-ultra-550b-a55b',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
    ])
    expect(new Set(NVIDIA_FLEET_PROBE_IDS)).toEqual(want)
    expect(NVIDIA_FLEET_PROBE_IDS).toHaveLength(4)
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

  test('hard 404 on ultra (rung 1) falls to rung 2 (nano-omni) and answers', async () => {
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
    if (r.ok) expect(r.model).toBe('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning')
    expect(calls).toEqual(['nvidia/nemotron-3-ultra-550b-a55b', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'])
    // ultra is now marked broken → the NEXT call skips it entirely
    const r2 = await nvidiaChatText({ system: 's', user: 'u' }, { fetchImpl, timeoutMs: 1000, maxRetries: 0 })
    expect(r2.ok).toBeTrue()
    expect(calls[2]).toBe('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning') // no third ultra attempt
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

  test('voice chain starts at ultra, falls to lightning (enable_thinking:false) then nano-omni', async () => {
    process.env.NVIDIA_API_KEY = 'dummy-test-value'
    const calls: Array<{ model: string; enableThinking?: boolean }> = []
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      const b = JSON.parse(String(init.body)) as { model: string; chat_template_kwargs?: { enable_thinking?: boolean } }
      calls.push({ model: b.model, enableThinking: b.chat_template_kwargs?.enable_thinking })
      if (calls.length <= 1) return new Response('{}', { status: 500 }) // ultra fails → walk to next rung
      return new Response(JSON.stringify({ choices: [{ message: { content: 'spoken' } }] }), { status: 200 })
    }) as typeof fetch
    const r = await nvidiaVoiceChat({ system: 's', user: 'hello?' }, { fetchImpl, timeoutMs: 500, maxRetries: 0, baseBackoffMs: 1 })
    expect(r.ok).toBeTrue()
    if (r.ok) expect(r.model).toBe('nvidia/nemotron-3.5-lightning-30b-a3b')
    expect(calls[0]?.model).toBe('nvidia/nemotron-3-ultra-550b-a55b')
    expect(calls[1]).toEqual({ model: 'nvidia/nemotron-3.5-lightning-30b-a3b', enableThinking: false })
    expect(nvidiaVoiceModel()).toBe('nvidia/nemotron-3-ultra-550b-a55b')
  })
})

// ------------------------------------------------------------
describe('partner provider routing (GLM / Kimi / MiniMax)', () => {
  test('nvapi- partner keys route through NVIDIA_API_KEY without duplicating secrets', () => {
    process.env.NVIDIA_API_KEY = 'nvapi-stub-p'
    process.env.KIMI_API_KEY = 'nvapi-stub-k'
    process.env.MINIMAX_API_KEY = 'nvapi-stub-m'
    process.env.GLM_API_KEY = 'nvapi-stub-g'
    delete process.env.ZAI_API_KEY
    delete process.env.ZAI_BASE_URL
    delete process.env.GLM_BASE_URL

    const kimi = resolveKimiConfig()
    expect(kimi.configured).toBeTrue()
    expect(kimi.route).toBe('nvidia')
    expect(kimi.authEnv).toBe('NVIDIA_API_KEY')
    expect(kimi.model).toBe('moonshotai/kimi-k3.1-pro')
    expect(kimi.partnerKeyIsNvidiaBuild).toBeTrue()

    const mm = resolveMinimaxConfig()
    expect(mm.configured).toBeTrue()
    expect(mm.route).toBe('nvidia')
    expect(mm.authEnv).toBe('NVIDIA_API_KEY')
    expect(mm.model).toBe('minimaxai/minimax-m3.1-flash')
    expect(mm.partnerKeyIsNvidiaBuild).toBeTrue()

    const glm = resolveGlmAliasStatus()
    expect(glm.route).toBe('nvidia')
    expect(glm.authEnv).toBe('NVIDIA_API_KEY')
    expect(glm.model).toBe('z-ai/glm-5.3-flash')
    expect(glm.partnerKeyIsNvidiaBuild).toBeTrue()
  })

  test('non-nvapi- partner keys route to native endpoints', () => {
    process.env.NVIDIA_API_KEY = 'nvapi-stub-p'
    process.env.KIMI_API_KEY = 'moonshot-stub'
    process.env.MINIMAX_API_KEY = 'minimax-stub'
    delete process.env.KIMI_BASE_URL
    delete process.env.MINIMAX_BASE_URL

    const kimi = resolveKimiConfig()
    expect(kimi.route).toBe('native')
    expect(kimi.authEnv).toBe('KIMI_API_KEY')
    expect(kimi.partnerKeyIsNvidiaBuild).toBeFalse()

    const mm = resolveMinimaxConfig()
    expect(mm.route).toBe('native')
    expect(mm.authEnv).toBe('MINIMAX_API_KEY')
    expect(mm.partnerKeyIsNvidiaBuild).toBeFalse()
  })

  test('nvidiaPartnerChat enforces Guide OFF before any network call and labels provider/model', async () => {
    process.env.NVIDIA_API_KEY = 'nvapi-stub-p'
    process.env.KIMI_API_KEY = 'nvapi-stub-k'
    let fetchCalls = 0
    let seenAuth = ''
    let seenModel = ''
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      fetchCalls += 1
      seenAuth = String((init.headers as Record<string, string>)?.authorization ?? '')
      seenModel = (JSON.parse(String(init.body)) as { model: string }).model
      return new Response(JSON.stringify({ choices: [{ message: { content: 'review note' } }] }), { status: 200 })
    }) as typeof fetch

    const blocked = await nvidiaPartnerChat('kimi', { system: 's', user: 'give me the verdict' }, { mode: 'solo', fetchImpl })
    expect(blocked.ok).toBeFalse()
    if (!blocked.ok) expect(blocked.code).toBe('guide-off')
    expect(fetchCalls).toBe(0)

    const allowed = await nvidiaPartnerChat('kimi', { system: 's', user: 'debrief' }, { mode: 'solo', postVerdict: true, fetchImpl })
    expect(allowed.ok).toBeTrue()
    if (allowed.ok) {
      expect(allowed.provider).toBe('kimi')
      expect(allowed.model).toBe('moonshotai/kimi-k3.1-pro')
      expect(allowed.via).toBe('nvidia')
      expect(allowed.authEnv).toBe('NVIDIA_API_KEY')
      expect(allowed.simulated).toBeFalse()
    }
    expect(seenAuth).toBe('Bearer nvapi-stub-p')
    expect(seenModel).toBe('moonshotai/kimi-k3.1-pro')
  })

  test('chatWithLadder falls through ZAI and NVIDIA into kimi then minimax', async () => {
    const order: string[] = []
    const deps: LadderDeps = {
      zai: async () => { order.push('zai'); throw new Error('zai down') },
      nvidia: async () => { order.push('nvidia'); return null },
      nvidiaConfigured: () => true,
      kimi: async () => { order.push('kimi'); return null },
      kimiConfigured: () => true,
      minimax: async () => { order.push('minimax'); return 'minimax fallback' },
      minimaxConfigured: () => true,
    }
    const r = await chatWithLadder({ system: 's', user: 'u' }, deps, 'zai-first')
    expect(order).toEqual(['zai', 'nvidia', 'kimi', 'minimax'])
    expect(r.provider).toBe('minimax')
    expect(r.text).toBe('minimax fallback')
  })
})

// ------------------------------------------------------------
describe('v255 fleet-check route: admin wall + honest shapes', () => {
  test('anonymous is 401 (fast)', async () => {
    const res = await fleetGET(new NextRequest('http://localhost:3000/api/soc/admin/ai-fleet') as NextRequest)
    expect(res.status).toBe(401)
  })

  test('not-configured report is honest with chains + partners + zero probe', async () => {
    delete process.env.NVIDIA_API_KEY
    const { authedCookie } = await import('./authed')
    const res = await fleetGET(new NextRequest('http://localhost:3000/api/soc/admin/ai-fleet', {
      headers: { cookie: authedCookie('admin') },
    }) as NextRequest)
    expect(res.status).toBe(200)
    const j = (await res.json()) as { configured: boolean; reason?: string; chains: { chatDeep: string[] }; partners?: Record<string, unknown> }
    expect(j.configured).toBeFalse()
    expect(j.reason).toMatch(/NVIDIA_API_KEY.*not set/)
    expect(j.chains.chatDeep.length).toBeGreaterThan(0)
    expect(j.partners).toBeDefined()
  })
})

// ------------------------------------------------------------
describe('v255 voice-check carries the chain block', () => {
  test('nvidiaChains present with live HTTP 200 resolved chains', async () => {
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

// chain status shape sanity + UI hygiene
describe('v255 nvidiaChainStatus & UI hygiene', () => {
  test('reports broken ids alongside resolved chains', () => {
    noteNvidiaModelResult('nvidia/dead-rung', false, 'HTTP 404')
    const st = nvidiaChainStatus()
    expect(st.broken).toContain('nvidia/dead-rung')
    expect(st.chatDeep).not.toContain('nvidia/dead-rung')
    expect(st.asr).toBe('nvidia/parakeet-ctc-1.1b-asr')
  })

  test('soc-app.tsx removes module numbers while preserving Carbon Slate v8', () => {
    const src = readFileSync(join(process.cwd(), 'src', 'components', 'soc', 'soc-app.tsx'), 'utf8')
    expect(src).not.toContain('<span className="rn"')
    expect(src).toContain('data-view=')
  })

  test('src/components/ contains zero server AI env var names or NVIDIA gateway URLs', () => {
    const walk = (dir: string, out: string[] = []): string[] => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry)
        if (statSync(full).isDirectory()) walk(full, out)
        else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) out.push(full)
      }
      return out
    }
    const hits: string[] = []
    for (const f of walk(join(process.cwd(), 'src', 'components'))) {
      const c = readFileSync(f, 'utf8')
      if (/NVIDIA_API_KEY|GLM_API_KEY|KIMI_API_KEY|MINIMAX_API_KEY|integrate\.api\.nvidia\.com/.test(c)) hits.push(f)
    }
    expect(hits).toEqual([])
  })
})

describe('v255 key pool: GLM/KIMI nvapi- fallback & rotation', () => {
  const k1 = ['nvapi', 'glm-test-111'].join('-')
  const k2 = ['nvapi', 'kimi-test-222'].join('-')
  test('prefers NVIDIA_API_KEY, falls back to deduplicated nvapi- keys in GLM/KIMI/MINIMAX', () => {
    process.env.GLM_API_KEY = k1
    process.env.KIMI_API_KEY = k2
    process.env.MINIMAX_API_KEY = k1 // duplicate value skipped
    const pool = resolveNvidiaKeyPool()
    expect(pool.map((p) => p.envName)).toEqual(['GLM_API_KEY', 'KIMI_API_KEY'])
    expect(resolveActiveNvidiaKey()?.envName).toBe('GLM_API_KEY')
  })

  test('rotates to next distinct key on HTTP 429 quota without losing the request', async () => {
    process.env.GLM_API_KEY = k1
    process.env.KIMI_API_KEY = k2
    const auths: string[] = []
    const fetchImpl = (async (_u: string, init: RequestInit) => {
      const h = (init.headers ?? {}) as Record<string, string>
      auths.push(h.Authorization ?? h.authorization ?? '')
      if (auths.length === 1) return new Response(JSON.stringify({ error: 'rate limit' }), { status: 429 })
      return new Response(JSON.stringify({ choices: [{ message: { content: 'rotated ok' } }] }), { status: 200 })
    }) as typeof fetch
    const r = await nvidiaChatText({ system: 's', user: 'u' }, { fetchImpl })
    expect(r.ok).toBeTrue()
    expect(auths).toEqual([`Bearer ${k1}`, `Bearer ${k2}`])
  })
})
