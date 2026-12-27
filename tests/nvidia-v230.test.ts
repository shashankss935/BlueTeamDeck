// ============================================================
// tests/nvidia-v230.test.ts — v230 Batch 4 NVIDIA AI tests:
//   • Honest not-configured when NVIDIA_API_KEY unset
//   • Kill switch disables individual feature cleanly
//   • Guide OFF (mode='solo', pre-verdict) refuses with ZERO network calls
//   • Anti-spoiler guardrail in reasoning system prompt pre-verdict
//   • Mocked fetch: success, timeout, 429 quota, malformed JSON
//   • Vision MIME/size validation
//   • Maxine Studio Voice honest deferred / not-configured
//   • Pipecat push-to-talk fallback
//   • Static scan: zero NVIDIA_API_KEY / integrate.api.nvidia.com
//     references anywhere in src/components/
// ============================================================
import { afterEach, describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  __resetNvidiaStateForTests,
  buildAntiSpoilerSystemPrompt,
  getNvidiaUsageCounters,
  nvidiaMaxineCleanAudio,
  nvidiaPipecatConfig,
  nvidiaReason,
  nvidiaStatus,
  nvidiaVisionAnalyze,
} from '@/lib/soc/nvidia'

const ENV_KEYS = [
  'NVIDIA_API_KEY',
  'NVIDIA_BASE_URL',
  'NVIDIA_ENABLE_REASONING',
  'NVIDIA_ENABLE_VISION',
  'NVIDIA_ENABLE_ASR',
  'NVIDIA_ENABLE_TTS',
  'NVIDIA_MAXINE_ENDPOINT',
  'NVIDIA_PIPECAT_ENABLED',
] as const

const savedEnv: Record<string, string | undefined> = Object.fromEntries(
  ENV_KEYS.map((k) => [k, process.env[k]]),
)

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  __resetNvidiaStateForTests()
})

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) collectFiles(full, out)
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) out.push(full)
  }
  return out
}

describe('v230 batch-4 NVIDIA AI env-gating, guardrails & mock paths', () => {
  test('returns not-configured honestly when NVIDIA_API_KEY is absent', async () => {
    delete process.env.NVIDIA_API_KEY
    delete process.env.GLM_API_KEY
    delete process.env.KIMI_API_KEY
    delete process.env.MINIMAX_API_KEY
    const st = nvidiaStatus()
    expect(st.configured).toBe(false)
    expect(st.env.NVIDIA_API_KEY).toBe('unset')
    const r = await nvidiaReason('What pivot comes next?')
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.code).toBe('not-configured')
      expect(r.envVars).toContain('NVIDIA_API_KEY')
    }
  })

  test('Guide OFF (solo, pre-verdict) refuses before touching env or network', async () => {
    process.env.NVIDIA_API_KEY = 'fake-test-key-not-real'
    let called = false
    const mockFetch = (async () => {
      called = true
      return new Response('{}')
    }) as unknown as typeof fetch

    const r = await nvidiaReason('Tell me if this alert is malicious', {
      mode: 'solo',
      postVerdict: false,
      fetchImpl: mockFetch,
    })
    expect(called).toBe(false)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('guide-off')

    // Post-verdict debrief IS permitted
    const okFetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: 'Proof chain review.' } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as unknown as typeof fetch
    const post = await nvidiaReason('Debrief my verdict', {
      mode: 'solo',
      postVerdict: true,
      fetchImpl: okFetch,
    })
    expect(post.ok).toBe(true)
  })

  test('anti-spoiler guardrail present pre-verdict; kill switch disables feature', async () => {
    expect(buildAntiSpoilerSystemPrompt()).toContain('NEVER reveal')
    process.env.NVIDIA_API_KEY = 'fake-test-key-not-real'
    process.env.NVIDIA_ENABLE_REASONING = '0'
    const r = await nvidiaReason('hint please')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('disabled')
  })

  test('mocked fetch covers success, 429 quota, timeout, and malformed JSON', async () => {
    const { __resetNvidiaModelStateForTests } = await import('../src/lib/soc/nvidia-models')
    __resetNvidiaModelStateForTests()
    delete process.env.GLM_API_KEY
    delete process.env.KIMI_API_KEY
    delete process.env.MINIMAX_API_KEY
    delete process.env.NVIDIA_CHAT_CHAIN
    delete process.env.NVIDIA_REASON_MODEL
    process.env.NVIDIA_API_KEY = 'fake-test-key-not-real'

    const okFetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: 'Check sign-in logs first.' } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as unknown as typeof fetch
    const s = await nvidiaReason('Where should I look?', { fetchImpl: okFetch, userId: 'u-ok' })
    expect(s.ok).toBe(true)
    if (s.ok) expect(s.data.text).toBe('Check sign-in logs first.')

    const quotaFetch = (async () => new Response('rate limit', { status: 429 })) as unknown as typeof fetch
    const q = await nvidiaReason('quota test', { fetchImpl: quotaFetch, maxRetries: 0, userId: 'u-q' })
    expect(q.ok).toBe(false)
    if (!q.ok) expect(q.code).toBe('quota')

    const timeoutFetch = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted')
          err.name = 'AbortError'
          reject(err)
        })
      })) as unknown as typeof fetch
    const t = await nvidiaReason('timeout test', { fetchImpl: timeoutFetch, timeoutMs: 25, maxRetries: 0, userId: 'u-t' })
    expect(t.ok).toBe(false)
    if (!t.ok) expect(t.code).toBe('timeout')

    const badJsonFetch = (async () => new Response('not-json', { status: 200 })) as unknown as typeof fetch
    const m = await nvidiaReason('bad json', { fetchImpl: badJsonFetch, maxRetries: 0, userId: 'u-m' })
    expect(m.ok).toBe(false)
    if (!m.ok) expect(m.code).toBe('malformed-response')

    // v255 chain semantics (v602 ultra-first update): the pinned 4-rung
    // chat chain (ultra→nano-omni→lightning→super-vl) WALKS on
    // timeout/malformed (only quota is per-account and stops the walk),
    // so each failing scenario records ONE usage row PER RUNG tried
    // (429: 1; timeout: 4; bad-json: 4) + the one success (1) = 10 calls,
    // 9 errors. Deliberate owner decision — see DEPLOY-v255.md.
    const counters = getNvidiaUsageCounters()
    expect(counters.calls).toBe(10)
    expect(counters.errors).toBe(9)
    expect(counters.byFeature.reasoning.calls).toBe(10)
  })

  test('vision validates MIME/size, Maxine stays honestly unconfigured/deferred, Pipecat defaults to push-to-talk', async () => {
    process.env.NVIDIA_API_KEY = 'fake-test-key-not-real'
    delete process.env.NVIDIA_MAXINE_ENDPOINT
    delete process.env.NVIDIA_PIPECAT_ENABLED

    const badMime = await nvidiaVisionAnalyze({ imageBase64: 'AAAA', mimeType: 'image/svg+xml', question: 'describe' })
    expect(badMime.ok).toBe(false)
    if (!badMime.ok) expect(badMime.code).toBe('invalid-input')

    const maxine = await nvidiaMaxineCleanAudio()
    expect(maxine.ok).toBe(false)
    if (!maxine.ok) expect(maxine.code).toBe('not-configured')

    const pipecat = nvidiaPipecatConfig()
    expect(pipecat.enabled).toBe(false)
    expect(pipecat.mode).toBe('push-to-talk')
  })

  test('client components contain zero NVIDIA_API_KEY or direct integrate.api.nvidia.com references', () => {
    const files = collectFiles(join(process.cwd(), 'src', 'components'))
    const hits: string[] = []
    for (const f of files) {
      const content = readFileSync(f, 'utf8')
      if (content.includes('NVIDIA_API_KEY') || content.includes('integrate.api.nvidia.com')) {
        hits.push(f)
      }
    }
    expect(hits).toEqual([])
  })
})
