// ============================================================
// src/lib/soc/nvidia.ts — v230 Server-Only Env-Gated NVIDIA AI
//
// Security & learning invariants:
//   • SERVER-ONLY. NVIDIA_API_KEY never enters client code, props,
//     logs, or API responses. Zero client-side calls to NVIDIA.
//   • Honest env-gating: when NVIDIA_API_KEY (or a feature kill
//     switch) is unset/disabled, returns { ok: false,
//     code: 'not-configured' | 'disabled' } so callers fall back
//     honestly (browser SpeechRecognition / TTS, push-to-talk,
//     deterministic guidance). Never fakes AI output.
//   • Guide OFF hard rule: mode === 'solo' / certification refuses
//     coaching requests with { ok: false, code: 'guide-off' }
//     BEFORE reading env or issuing any network request.
//   • Anti-spoiler guardrail: reasoning/vision system prompts
//     forbid leaking verdict/disposition prior to submission.
//   • Privacy & cost: logs model name, feature, and counts ONLY
//     (never prompt content or user PII). Enforces per-user
//     sliding-window rate cap + timeout + exponential backoff.
// ============================================================

export const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1'

export type NvidiaFeature = 'reasoning' | 'vision' | 'asr' | 'tts' | 'maxine' | 'pipecat'

export type NvidiaErrorCode =
  | 'not-configured'
  | 'disabled'
  | 'guide-off'
  | 'rate-limited'
  | 'timeout'
  | 'quota'
  | 'upstream'
  | 'invalid-input'
  | 'malformed-response'

export type NvidiaResult<T> =
  | { ok: true; data: T; model: string; feature: NvidiaFeature; simulated: false }
  | { ok: false; code: NvidiaErrorCode; message: string; fallback: string; envVars?: string[] }

export interface NvidiaEnvStatus {
  configured: boolean
  env: Record<string, 'set' | 'unset'>
  features: Record<NvidiaFeature, { enabled: boolean; reason: string; model: string; fallback: string }>
}

const DEFAULT_MODELS = {
  reasoning: 'nvidia/llama-3.1-nemotron-ultra-253b-v1',
  vision: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
  asr: 'nvidia/parakeet-ctc-1.1b-asr',
  tts: 'nvidia/magpie-tts-multilingual',
  maxine: 'nvidia/maxine-studio-voice-nim',
  pipecat: 'pipecat-turn-taking',
} as const

const FALLBACKS: Record<NvidiaFeature, string> = {
  reasoning: 'Deterministic Socratic guidance (when Guide ON)',
  vision: 'Manual artifact/log inspection',
  asr: 'Browser SpeechRecognition captions',
  tts: 'Browser speechSynthesis (Hindi/English)',
  maxine: 'Raw browser microphone audio (unmodified — never faked)',
  pipecat: 'Push-to-talk turn-based interview mode',
}

const envFlagEnabled = (name: string, defaultOn = true): boolean => {
  const v = process.env[name]?.trim().toLowerCase()
  if (!v) return defaultOn
  return !['0', 'false', 'off', 'no'].includes(v)
}

export function nvidiaStatus(): NvidiaEnvStatus {
  const hasKey = Boolean(process.env.NVIDIA_API_KEY?.trim())
  const hasMaxine = Boolean(process.env.NVIDIA_MAXINE_ENDPOINT?.trim())
  const env: Record<string, 'set' | 'unset'> = {
    NVIDIA_API_KEY: hasKey ? 'set' : 'unset',
    NVIDIA_BASE_URL: process.env.NVIDIA_BASE_URL?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_REASONING: process.env.NVIDIA_ENABLE_REASONING?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_VISION: process.env.NVIDIA_ENABLE_VISION?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_ASR: process.env.NVIDIA_ENABLE_ASR?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_TTS: process.env.NVIDIA_ENABLE_TTS?.trim() ? 'set' : 'unset',
    NVIDIA_MAXINE_ENDPOINT: hasMaxine ? 'set' : 'unset',
    NVIDIA_PIPECAT_ENABLED: process.env.NVIDIA_PIPECAT_ENABLED?.trim() ? 'set' : 'unset',
  }

  const featureState = (f: NvidiaFeature, killVar?: string, requiresMaxine = false, defaultOn = true) => {
    if (requiresMaxine && !hasMaxine) {
      return { enabled: false, reason: 'NVIDIA_MAXINE_ENDPOINT not configured (deferred: requires hosted NIM gRPC endpoint)', model: DEFAULT_MODELS[f], fallback: FALLBACKS[f] }
    }
    if (!hasKey) {
      return { enabled: false, reason: 'NVIDIA_API_KEY not configured', model: DEFAULT_MODELS[f], fallback: FALLBACKS[f] }
    }
    if (killVar && !envFlagEnabled(killVar, defaultOn)) {
      return { enabled: false, reason: `disabled via ${killVar}`, model: DEFAULT_MODELS[f], fallback: FALLBACKS[f] }
    }
    return { enabled: true, reason: 'configured', model: DEFAULT_MODELS[f], fallback: FALLBACKS[f] }
  }

  return {
    configured: hasKey,
    env,
    features: {
      reasoning: featureState('reasoning', 'NVIDIA_ENABLE_REASONING'),
      vision: featureState('vision', 'NVIDIA_ENABLE_VISION'),
      asr: featureState('asr', 'NVIDIA_ENABLE_ASR'),
      tts: featureState('tts', 'NVIDIA_ENABLE_TTS'),
      maxine: featureState('maxine', undefined, true),
      pipecat: featureState('pipecat', 'NVIDIA_PIPECAT_ENABLED', false, false),
    },
  }
}

// ---------------- per-user sliding-window rate limiter & usage counters ----------------

const RATE_WINDOW_MS = 60_000
const RATE_MAX_PER_MIN = 20
const userBuckets = new Map<string, number[]>()

export interface NvidiaUsageCounters {
  calls: number
  errors: number
  byFeature: Record<string, { calls: number; errors: number; model: string }>
}

const usageCounters: NvidiaUsageCounters = {
  calls: 0,
  errors: 0,
  byFeature: {},
}

function recordUsage(feature: NvidiaFeature, model: string, ok: boolean) {
  usageCounters.calls += 1
  if (!ok) usageCounters.errors += 1
  const entry = usageCounters.byFeature[feature] ?? { calls: 0, errors: 0, model }
  entry.calls += 1
  if (!ok) entry.errors += 1
  entry.model = model
  usageCounters.byFeature[feature] = entry
}

export function getNvidiaUsageCounters(): NvidiaUsageCounters {
  return {
    calls: usageCounters.calls,
    errors: usageCounters.errors,
    byFeature: Object.fromEntries(
      Object.entries(usageCounters.byFeature).map(([k, v]) => [k, { ...v }]),
    ),
  }
}

export function __resetNvidiaStateForTests() {
  userBuckets.clear()
  usageCounters.calls = 0
  usageCounters.errors = 0
  usageCounters.byFeature = {}
}

function allowUserCall(userId: string, maxPerMin = RATE_MAX_PER_MIN): boolean {
  const now = Date.now()
  const cutoff = now - RATE_WINDOW_MS
  const hits = (userBuckets.get(userId) ?? []).filter((t) => t > cutoff)
  if (hits.length >= maxPerMin) {
    userBuckets.set(userId, hits)
    return false
  }
  hits.push(now)
  userBuckets.set(userId, hits)
  return true
}

// ---------------- shared fetch wrapper (timeout + retries + backoff) ----------------

export interface CallOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  maxRetries?: number
  baseBackoffMs?: number
  userId?: string
  mode?: string
  postVerdict?: boolean
}

function checkGate(feature: NvidiaFeature, opts: CallOptions): NvidiaResult<never> | null {
  // Hard Guide OFF rule: ZERO AI help before verdict in Solo / Certification mode.
  if (
    (feature === 'reasoning' || feature === 'vision') &&
    opts.mode?.toLowerCase() === 'solo' &&
    !opts.postVerdict
  ) {
    return {
      ok: false,
      code: 'guide-off',
      message: 'Guide is OFF in Solo/Certification mode — zero AI coaching until after verdict submission.',
      fallback: FALLBACKS[feature],
    }
  }
  const st = nvidiaStatus()
  if (!st.features[feature].enabled) {
    const missingKey = !process.env.NVIDIA_API_KEY?.trim()
    const missingMaxine = feature === 'maxine' && !process.env.NVIDIA_MAXINE_ENDPOINT?.trim()
    return {
      ok: false,
      code: missingKey || missingMaxine ? 'not-configured' : 'disabled',
      message: st.features[feature].reason,
      fallback: FALLBACKS[feature],
      envVars: missingMaxine ? ['NVIDIA_MAXINE_ENDPOINT', 'NVIDIA_API_KEY'] : missingKey ? ['NVIDIA_API_KEY'] : undefined,
    }
  }
  if (opts.userId && !allowUserCall(opts.userId)) {
    return {
      ok: false,
      code: 'rate-limited',
      message: `AI rate limit exceeded (${RATE_MAX_PER_MIN} calls/min). Try again shortly.`,
      fallback: FALLBACKS[feature],
    }
  }
  return null
}

function baseUrl(): string {
  const configured = process.env.NVIDIA_BASE_URL?.trim()
  if (configured && /^https:\/\//i.test(configured)) return configured.replace(/\/+$/, '')
  return NVIDIA_BASE_URL
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  opts: { fetchImpl?: typeof fetch; timeoutMs: number; maxRetries: number; baseBackoffMs: number },
): Promise<{ ok: true; status: number; json: unknown } | { ok: false; code: NvidiaErrorCode; message: string }> {
  const doFetch = opts.fetchImpl ?? fetch
  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), opts.timeoutMs)
    try {
      const res = await doFetch(url, { ...init, signal: ac.signal })
      if (res.status === 429) {
        if (attempt < opts.maxRetries) {
          await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
          continue
        }
        return { ok: false, code: 'quota', message: 'NVIDIA API quota or rate limit reached.' }
      }
      if (res.status >= 500 && attempt < opts.maxRetries) {
        await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
        continue
      }
      if (!res.ok) {
        return { ok: false, code: 'upstream', message: `NVIDIA API returned HTTP ${res.status}.` }
      }
      let json: unknown
      try {
        json = await res.json()
      } catch {
        return { ok: false, code: 'malformed-response', message: 'NVIDIA API returned invalid JSON.' }
      }
      return { ok: true, status: res.status, json }
    } catch (e) {
      const name = e instanceof Error ? e.name : ''
      if (name === 'AbortError') {
        if (attempt < opts.maxRetries) {
          await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
          continue
        }
        return { ok: false, code: 'timeout', message: `NVIDIA API timed out after ${opts.timeoutMs}ms.` }
      }
      if (attempt < opts.maxRetries) {
        await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
        continue
      }
      return { ok: false, code: 'upstream', message: 'NVIDIA API request failed.' }
    } finally {
      clearTimeout(timer)
    }
  }
  return { ok: false, code: 'upstream', message: 'NVIDIA API retries exhausted.' }
}

// ---------------- public feature wrappers ----------------

const ANTI_SPOILER_SYSTEM_GUARD =
  'You are a BlueTeamDeck SOC mentor. Teach using Socratic questions and evidence pivots. NEVER reveal, guess, or imply the final verdict or disposition (TP/FP/Benign-TP/TN/FN) prior to learner submission.'

export function buildAntiSpoilerSystemPrompt(extra?: string, postVerdict?: boolean): string {
  if (postVerdict) {
    return `${extra ? extra + ' ' : ''}Provide an expert proof-chain debrief referencing evidence, falsification checks, and misconceptions. Clearly label your output as AI-generated coaching, not ground truth.`
  }
  return `${ANTI_SPOILER_SYSTEM_GUARD}${extra ? ' ' + extra : ''}`
}

/** Nemotron Ultra reasoning: Socratic hints, interview questions, post-verdict debrief. */
export async function nvidiaReason(
  prompt: string,
  opts: CallOptions & { systemPrompt?: string; maxTokens?: number; temperature?: number } = {},
): Promise<NvidiaResult<{ text: string }>> {
  const gated = checkGate('reasoning', opts)
  if (gated) return gated
  const cleanPrompt = prompt.trim().slice(0, 8000)
  if (!cleanPrompt) {
    return { ok: false, code: 'invalid-input', message: 'Empty prompt.', fallback: FALLBACKS.reasoning }
  }
  const model = process.env.NVIDIA_REASONING_MODEL?.trim() || DEFAULT_MODELS.reasoning
  const key = process.env.NVIDIA_API_KEY!.trim()
  const resp = await fetchWithRetry(
    `${baseUrl()}/chat/completions`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: buildAntiSpoilerSystemPrompt(opts.systemPrompt, opts.postVerdict) },
          { role: 'user', content: cleanPrompt },
        ],
        max_tokens: opts.maxTokens ?? 512,
        temperature: opts.temperature ?? 0.3,
      }),
    },
    { fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs ?? 20_000, maxRetries: opts.maxRetries ?? 1, baseBackoffMs: opts.baseBackoffMs ?? 250 },
  )
  if (!resp.ok) {
    recordUsage('reasoning', model, false)
    return { ok: false, code: resp.code, message: resp.message, fallback: FALLBACKS.reasoning }
  }
  const text = (resp.json as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    recordUsage('reasoning', model, false)
    return { ok: false, code: 'malformed-response', message: 'Missing assistant text in NVIDIA response.', fallback: FALLBACKS.reasoning }
  }
  recordUsage('reasoning', model, true)
  return { ok: true, data: { text: text.trim() }, model, feature: 'reasoning', simulated: false }
}

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp'])
const MAX_IMAGE_BYTES = 4 * 1024 * 1024

/** Nemotron Super VL vision: describe uploaded evidence screenshots/log images without deciding verdict. */
export async function nvidiaVisionAnalyze(
  input: { imageBase64: string; mimeType: string; question: string },
  opts: CallOptions = {},
): Promise<NvidiaResult<{ text: string }>> {
  const gated = checkGate('vision', opts)
  if (gated) return gated
  if (!ALLOWED_IMAGE_MIME.has(input.mimeType)) {
    return { ok: false, code: 'invalid-input', message: 'Only PNG, JPEG, or WebP images are accepted.', fallback: FALLBACKS.vision }
  }
  const approxBytes = Math.floor((input.imageBase64.length * 3) / 4)
  if (!input.imageBase64 || approxBytes > MAX_IMAGE_BYTES) {
    return { ok: false, code: 'invalid-input', message: 'Image exceeds 4 MB limit or is empty.', fallback: FALLBACKS.vision }
  }
  const model = process.env.NVIDIA_VISION_MODEL?.trim() || DEFAULT_MODELS.vision
  const key = process.env.NVIDIA_API_KEY!.trim()
  const resp = await fetchWithRetry(
    `${baseUrl()}/chat/completions`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: buildAntiSpoilerSystemPrompt('Describe visible evidence factually. Do not declare the alert malicious or benign.') },
          {
            role: 'user',
            content: [
              { type: 'text', text: input.question.trim().slice(0, 1000) || 'List factual observations visible in this image.' },
              { type: 'image_url', image_url: { url: `data:${input.mimeType};base64,${input.imageBase64}` } },
            ],
          },
        ],
        max_tokens: 512,
      }),
    },
    { fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs ?? 25_000, maxRetries: opts.maxRetries ?? 1, baseBackoffMs: opts.baseBackoffMs ?? 250 },
  )
  if (!resp.ok) {
    recordUsage('vision', model, false)
    return { ok: false, code: resp.code, message: resp.message, fallback: FALLBACKS.vision }
  }
  const text = (resp.json as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    recordUsage('vision', model, false)
    return { ok: false, code: 'malformed-response', message: 'Missing vision text in NVIDIA response.', fallback: FALLBACKS.vision }
  }
  recordUsage('vision', model, true)
  return { ok: true, data: { text: text.trim() }, model, feature: 'vision', simulated: false }
}

/** Maxine Studio Voice NIM gRPC boundary — strictly deferred until hosted NIM endpoint is supplied. */
export async function nvidiaMaxineCleanAudio(): Promise<NvidiaResult<never>> {
  const endpoint = process.env.NVIDIA_MAXINE_ENDPOINT?.trim()
  if (!endpoint || !process.env.NVIDIA_API_KEY?.trim()) {
    return {
      ok: false,
      code: 'not-configured',
      message: 'Maxine Studio Voice requires a hosted NVIDIA Maxine NIM gRPC endpoint and API key (deferred — raw browser audio stays unmodified).',
      fallback: FALLBACKS.maxine,
      envVars: ['NVIDIA_MAXINE_ENDPOINT', 'NVIDIA_API_KEY'],
    }
  }
  return {
    ok: false,
    code: 'disabled',
    message: 'Maxine NIM gRPC client transport is not bundled in the serverless profile; use raw microphone audio or a dedicated NIM sidecar.',
    fallback: FALLBACKS.maxine,
    envVars: ['NVIDIA_MAXINE_ENDPOINT'],
  }
}

/** Pipecat turn-taking metadata (falls back to push-to-talk when disabled). */
export function nvidiaPipecatConfig() {
  const enabled = nvidiaStatus().features.pipecat.enabled
  return {
    enabled,
    mode: enabled ? 'barge-in' : 'push-to-talk',
    latencyBudgetMs: 600,
    fallback: FALLBACKS.pipecat,
  }
}
