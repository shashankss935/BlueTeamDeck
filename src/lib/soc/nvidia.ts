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

// v255: the model registry — every capability resolves to an ORDERED
// CHAIN of live-catalog ids (env-overridable, broken-rung skipping).
// See nvidia-models.ts for the probed-catalog rationale.
import {
  resolveChatChain, resolveVoiceChain, resolveVisionChain,
  resolveAsrModel, resolveTtsModel, noteNvidiaModelResult, nvidiaChainStatus,
  resolveKimiConfig, resolveMinimaxConfig, resolveActiveNvidiaKey, resolveNvidiaKeyPool,
} from './nvidia-models'

export type NvidiaFeature = 'reasoning' | 'vision' | 'asr' | 'tts' | 'maxine' | 'pipecat'

export type NvidiaErrorCode =
  | 'not-configured'
  | 'disabled'
  | 'guide-off'
  | 'rate-limited'
  | 'timeout'
  | 'quota'
  | 'network'
  | 'upstream'
  | 'invalid-input'
  | 'malformed-response'

export interface NvidiaAttempt {
  model: string
  code: NvidiaErrorCode
  status?: number
  message: string
}

export type NvidiaResult<T> =
  | { ok: true; data: T; model: string; feature: NvidiaFeature; simulated: false }
  | { ok: false; code: NvidiaErrorCode; message: string; fallback: string; envVars?: string[]; status?: number; model?: string; attempts?: NvidiaAttempt[] }

export interface NvidiaEnvStatus {
  configured: boolean
  env: Record<string, 'set' | 'unset'>
  features: Record<NvidiaFeature, { enabled: boolean; reason: string; model: string; fallback: string }>
}

const DEFAULT_MODELS = {
  reasoning: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  voice: 'nvidia/nemotron-3.5-lightning-30b-a3b',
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
  const active = resolveActiveNvidiaKey()
  const hasKey = Boolean(active)
  const hasMaxine = Boolean(process.env.NVIDIA_MAXINE_ENDPOINT?.trim())
  const env: Record<string, 'set' | 'unset'> = {
    NVIDIA_API_KEY: process.env.NVIDIA_API_KEY?.trim() ? 'set' : 'unset',
    NVIDIA_BASE_URL: process.env.NVIDIA_BASE_URL?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_REASONING: process.env.NVIDIA_ENABLE_REASONING?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_VISION: process.env.NVIDIA_ENABLE_VISION?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_ASR: process.env.NVIDIA_ENABLE_ASR?.trim() ? 'set' : 'unset',
    NVIDIA_ENABLE_TTS: process.env.NVIDIA_ENABLE_TTS?.trim() ? 'set' : 'unset',
    NVIDIA_VOICE_MODEL: process.env.NVIDIA_VOICE_MODEL?.trim() ? 'set' : 'unset',
    NVIDIA_REASON_MODEL: process.env.NVIDIA_REASON_MODEL?.trim() ? 'set' : 'unset',
    NVIDIA_REASONING_MODEL: process.env.NVIDIA_REASONING_MODEL?.trim() ? 'set' : 'unset',
    NVIDIA_VISION_MODEL: process.env.NVIDIA_VISION_MODEL?.trim() ? 'set' : 'unset',
    NVIDIA_MAXINE_ENDPOINT: hasMaxine ? 'set' : 'unset',
    NVIDIA_PIPECAT_ENABLED: process.env.NVIDIA_PIPECAT_ENABLED?.trim() ? 'set' : 'unset',
    GLM_API_KEY: process.env.GLM_API_KEY?.trim() ? 'set' : 'unset',
    KIMI_API_KEY: process.env.KIMI_API_KEY?.trim() ? 'set' : 'unset',
    MINIMAX_API_KEY: process.env.MINIMAX_API_KEY?.trim() ? 'set' : 'unset',
  }

  const modelFor = (f: NvidiaFeature): string =>
    f === 'reasoning' ? resolveChatChain()[0] ?? ''
    : f === 'vision' ? resolveVisionChain()[0] ?? ''
    : f === 'asr' ? resolveAsrModel()
    : f === 'tts' ? resolveTtsModel()
    : DEFAULT_MODELS[f]
  const featureState = (f: NvidiaFeature, killVar?: string, requiresMaxine = false, defaultOn = true) => {
    if (requiresMaxine && !hasMaxine) {
      return { enabled: false, reason: 'NVIDIA_MAXINE_ENDPOINT not configured (deferred: requires hosted NIM gRPC endpoint)', model: modelFor(f), fallback: FALLBACKS[f] }
    }
    if (!hasKey) {
      return { enabled: false, reason: 'NVIDIA_API_KEY not configured', model: modelFor(f), fallback: FALLBACKS[f] }
    }
    if (killVar && !envFlagEnabled(killVar, defaultOn)) {
      return { enabled: false, reason: `disabled via ${killVar}`, model: modelFor(f), fallback: FALLBACKS[f] }
    }
    const viaNote = active!.envName === 'NVIDIA_API_KEY' ? 'configured' : `configured via ${active!.envName} (NVIDIA build key)`
    return { enabled: true, reason: viaNote, model: modelFor(f), fallback: FALLBACKS[f] }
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

const isGuideOffMode = (mode?: string): boolean =>
  ['solo', 'off', 'guide-off', 'certification', 'exam', 'review'].includes(mode?.toLowerCase() ?? '')

function checkGate(feature: NvidiaFeature, opts: CallOptions): NvidiaResult<never> | null {
  // Hard Guide OFF rule: ZERO AI help before verdict in Solo / Certification mode.
  if (
    (feature === 'reasoning' || feature === 'vision') &&
    isGuideOffMode(opts.mode) &&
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
    const missingKey = !resolveActiveNvidiaKey()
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

const SAFE_NETWORK_CAUSES = new Set([
  'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT',
  'CERT_HAS_EXPIRED', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
])

export function nvidiaNetworkErrorMessage(error: unknown, service = 'NVIDIA API'): string {
  const cause = (error as { cause?: { code?: unknown; name?: unknown } } | null)?.cause
  const rawCode = typeof cause?.code === 'string' ? cause.code : ''
  const detail = SAFE_NETWORK_CAUSES.has(rawCode) ? `; cause ${rawCode}` : ''
  return `${service} network error — no HTTP response received${detail}. This is connectivity/DNS/TLS or provider reachability, not proof the key or quota is invalid.`
}

export function nvidiaProviderAction(code: NvidiaErrorCode, status?: number): string {
  if (status === 401) return 'Action: replace NVIDIA_API_KEY in Vercel with a fresh key, then redeploy.'
  if (status === 403) return 'Action: check this NVIDIA account has permission for the model, or pin an allowed model in Vercel.'
  if (status === 404) return 'Action: check the model id/access for this NVIDIA account, or pin a served model in Vercel.'
  if (status === 429 || code === 'quota') return 'Action: wait for quota/rate-limit reset or raise NVIDIA quota; do not retry in a loop.'
  if (code === 'network') return 'Action: retry later; if it persists, check NVIDIA provider status/connectivity. Changing the key will not fix a no-response network failure.'
  if (code === 'timeout') return 'Action: retry once; if repeated, use the fast Lightning voice model or check NVIDIA latency/status.'
  return 'Action: check the admin AI fleet probe for the exact model/status.'
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  opts: { fetchImpl?: typeof fetch; timeoutMs: number; maxRetries: number; baseBackoffMs: number },
): Promise<{ ok: true; status: number; json: unknown } | { ok: false; code: NvidiaErrorCode; message: string; status?: number }> {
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
        return { ok: false, code: 'quota', status: 429, message: 'NVIDIA HTTP 429 — quota or rate limit reached.' }
      }
      if (res.status >= 500 && attempt < opts.maxRetries) {
        await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
        continue
      }
      if (!res.ok) {
        const cat = res.status === 401 || res.status === 403 ? 'key rejected / not authorised for this model'
          : res.status === 404 ? 'model not found on hosted endpoint'
          : res.status >= 500 ? 'NVIDIA upstream error' : 'request rejected'
        return { ok: false, code: 'upstream', status: res.status, message: `NVIDIA HTTP ${res.status} — ${cat}.` }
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
      return { ok: false, code: 'network', message: nvidiaNetworkErrorMessage(e) }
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

// ---------------- v255: chain-walking chat core ----------------

/** One chat-completions attempt against a single model id.
 *  Returns the assistant text, or a classified error (carrying the
 *  owner's 383f93f HTTP status + model for the voice status logs). */
async function chatCompletionsOnce(
  model: string,
  messages: Array<{ role: string; content: unknown }>,
  opts: {
    fetchImpl?: typeof fetch
    timeoutMs: number
    maxRetries: number
    baseBackoffMs: number
    maxTokens?: number
    temperature?: number
    disableThinking?: boolean
    apiKey?: string
    endpointBase?: string
  },
): Promise<{ ok: true; text: string } | { ok: false; code: NvidiaErrorCode; message: string; status?: number; model: string }> {
  const key = (opts.apiKey ?? resolveActiveNvidiaKey()?.key)?.trim()
  if (!key) return { ok: false, code: 'not-configured', message: 'API key not configured.', model }
  const payload: Record<string, unknown> = {
    model,
    messages,
    max_tokens: opts.maxTokens ?? 768,
    temperature: opts.temperature ?? 0.3,
  }
  if (opts.disableThinking && /lightning|nano-omni|super-vl/i.test(model)) {
    payload.chat_template_kwargs = { enable_thinking: false }
  }
  const resp = await fetchWithRetry(
    `${(opts.endpointBase ?? baseUrl()).replace(/\/+$/, '')}/chat/completions`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
    },
    opts,
  )
  if (!resp.ok) return { ok: false, code: resp.code, message: resp.message, status: resp.status, model }
  const text = (resp.json as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, code: 'malformed-response', message: 'Missing assistant text in NVIDIA response.', model }
  }
  return { ok: true, text: text.trim() }
}

/** Walk an ordered model chain: try each rung once (no per-rung retry
 *  — a dead first rung must fall through FAST to the next, and the
 *  outer fetchWithRetry already handled transient 429/5xx per rung).
 *  Rotates through distinct nvapi- keys on 401/429 so all configured
 *  build keys (NVIDIA_API_KEY, GLM_API_KEY, KIMI_API_KEY) contribute. */
async function chatChainCall(
  feature: NvidiaFeature,
  chain: string[],
  messages: Array<{ role: string; content: unknown }>,
  opts: CallOptions & { maxTokens?: number; temperature?: number; disableThinking?: boolean } = {},
): Promise<NvidiaResult<{ text: string }>> {
  const fallback = FALLBACKS[feature]
  const attempts: NvidiaAttempt[] = []
  let lastCode: NvidiaErrorCode = 'upstream'
  let lastMessage = 'No model rungs available (all broken or unconfigured).'
  let lastStatus: number | undefined
  let lastModel = chain[chain.length - 1] ?? ''
  let forbiddenCount = 0
  const keyPool = resolveNvidiaKeyPool()
  let keyIdx = 0
  for (const model of chain) {
    const modelCapMs = /lightning/i.test(model) ? 7_000
      : /nano-omni/i.test(model) ? 10_000
      : /super-vl/i.test(model) ? 15_000
      : /kimi|minimax|glm/i.test(model) ? 12_000
      : 10_000
    let attempt = await chatCompletionsOnce(model, messages, {
      fetchImpl: opts.fetchImpl,
      timeoutMs: Math.min(opts.timeoutMs ?? 20_000, modelCapMs),
      maxRetries: 0,
      baseBackoffMs: opts.baseBackoffMs ?? 250,
      maxTokens: opts.maxTokens,
      temperature: opts.temperature,
      disableThinking: opts.disableThinking,
      apiKey: keyPool[keyIdx]?.key,
    })
    // Rotate to the next distinct build key once on account-level 401/429
    while (
      !attempt.ok &&
      (attempt.code === 'quota' || attempt.code === 'rate-limited' || attempt.status === 401) &&
      keyIdx + 1 < keyPool.length
    ) {
      keyIdx += 1
      attempt = await chatCompletionsOnce(model, messages, {
        fetchImpl: opts.fetchImpl,
        timeoutMs: Math.min(opts.timeoutMs ?? 20_000, modelCapMs),
        maxRetries: 0,
        baseBackoffMs: opts.baseBackoffMs ?? 250,
        maxTokens: opts.maxTokens,
        temperature: opts.temperature,
        disableThinking: opts.disableThinking,
        apiKey: keyPool[keyIdx]?.key,
      })
    }
    if (attempt.ok) {
      noteNvidiaModelResult(model, true)
      recordUsage(feature, model, true)
      return { ok: true, data: { text: attempt.text }, model, feature, simulated: false }
    }
    // hard-error classification feeds the broken-rung registry
    const hardError = attempt.code === 'upstream'
      && /HTTP 40[43]|no permission|not found|unknown/i.test(attempt.message)
    noteNvidiaModelResult(model, false, hardError ? attempt.message : attempt.code === 'upstream' ? '' : attempt.message)
    recordUsage(feature, model, false)
    lastCode = attempt.code
    lastMessage = attempt.message
    lastStatus = attempt.status
    lastModel = model
    attempts.push({ model, code: attempt.code, status: attempt.status, message: attempt.message })
    if (attempt.status === 403) forbiddenCount += 1
    const accountWide = attempt.code === 'rate-limited' || attempt.code === 'quota'
      || attempt.code === 'network' || attempt.status === 401 || forbiddenCount >= 2
    if (accountWide) {
      // Quota/key/network failures are account- or endpoint-wide:
      // walking Ultra/Decision with the same key/endpoint cannot help.
      return {
        ok: false,
        code: attempt.code,
        message: `${model}: ${attempt.message} ${nvidiaProviderAction(attempt.code, attempt.status)}`,
        fallback,
        status: attempt.status,
        model,
        attempts,
      }
    }
  }
  const attemptSummary = attempts.length
    ? attempts.map((a) => `${a.model}: ${a.message}`).join(' | ')
    : lastMessage
  return {
    ok: false,
    code: lastCode,
    message: `All ${chain.length} model rung${chain.length === 1 ? '' : 's'} failed — ${attemptSummary} ${nvidiaProviderAction(lastCode, lastStatus)}`,
    fallback,
    status: lastStatus,
    model: lastModel,
    attempts,
  }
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
  return chatChainCall('reasoning', resolveChatChain(), [
    { role: 'system', content: buildAntiSpoilerSystemPrompt(opts.systemPrompt, opts.postVerdict) },
    { role: 'user', content: cleanPrompt },
  ], opts)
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
  const model = resolveVisionChain()[0] ?? ''
  const key = resolveActiveNvidiaKey()?.key ?? ''
  if (!key) {
    return { ok: false, code: 'not-configured', message: 'NVIDIA_API_KEY not configured', fallback: FALLBACKS.vision, envVars: ['NVIDIA_API_KEY'] }
  }
  const attemptVision = async (m: string): Promise<NvidiaResult<{ text: string }>> => {
    const resp = await fetchWithRetry(
      `${baseUrl()}/chat/completions`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: m,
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
      const hardError = resp.code === 'upstream' && /HTTP 40[43]|no permission|not found|unknown/i.test(resp.message)
      noteNvidiaModelResult(m, false, hardError ? resp.message : resp.code === 'upstream' ? '' : resp.message)
      recordUsage('vision', m, false)
      if (resp.code === 'quota') return { ok: false, code: resp.code, message: resp.message, fallback: FALLBACKS.vision }
      return { ok: false, code: resp.code, message: resp.message, fallback: FALLBACKS.vision }
    }
    const text = (resp.json as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content
    if (typeof text !== 'string' || !text.trim()) {
      noteNvidiaModelResult(m, false, 'malformed-response')
      recordUsage('vision', m, false)
      return { ok: false, code: 'malformed-response', message: 'Missing vision text in NVIDIA response.', fallback: FALLBACKS.vision }
    }
    noteNvidiaModelResult(m, true)
    recordUsage('vision', m, true)
    return { ok: true, data: { text: text.trim() }, model: m, feature: 'vision', simulated: false }
  }
  // v255: vision chain walk (one hosted VL id today; the chain still
  // exists so an env-pinned second id can take over on hard failure)
  for (const m of resolveVisionChain()) {
    const r = await attemptVision(m)
    if (r.ok) return r
    if (r.code === 'quota') return r
  }
  return { ok: false, code: 'upstream', message: `Vision chain exhausted (${model || 'no model'}).`, fallback: FALLBACKS.vision }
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

// ============================================================
// v253 — the AI model fleet upgrade: the three wrappers the
// provider ladder calls. Same discipline as reasoning/vision:
// env-gated, honest { ok:false, code } instead of faked output,
// per-user rate cap when a userId is supplied, timeout + backoff,
// and NEVER a key in logs, errors, or responses.
//
//   • nvidiaChatText — plain chat-completions text WITHOUT the
//     anti-spoiler prefix: the ai.ts ladder passes each task's
//     own system prompt through verbatim (the task prompts
//     already carry their discipline; the spoiler guard belongs
//     to the reason/vision routes, not the generic gateway).
//   • nvidiaAsrTranscribe — Parakeet CTC ASR via the OpenAI-
//     compatible /audio/transcriptions endpoint: rung 2 for the
//     tutor/ask + interview/transcribe segment ladders.
//   • nvidiaTtsSynthesize — Magpie TTS via the OpenAI-compatible
//     /audio/speech endpoint: rung 2 for the tutor/voice +
//     interview/voice chunk ladders (browser speechSynthesis
//     stays the final honest fallback).
// ============================================================

/** v253: plain reasoning-model text — the failover rung of the ai.ts
 *  chat ladder. system passes through verbatim; content caps mirror
 *  nvidiaReason. v255: walks the full chat chain (deep → fast → tiny). */
export async function nvidiaChatText(
  input: { system: string; user: string },
  opts: CallOptions & { maxTokens?: number; temperature?: number } = {},
): Promise<NvidiaResult<{ text: string }>> {
  const gated = checkGate('reasoning', opts)
  if (gated) return gated
  const system = input.system.trim().slice(0, 4000)
  const user = input.user.trim().slice(0, 8000)
  if (!user) {
    return { ok: false, code: 'invalid-input', message: 'Empty prompt.', fallback: FALLBACKS.reasoning }
  }
  return chatChainCall('reasoning', resolveChatChain(), [
    { role: 'system', content: system || 'You are a concise SOC training assistant.' },
    { role: 'user', content: user },
  ], { ...opts, disableThinking: true })
}

/** Voice/Copilot conversational chat — walks live HTTP 200 voice chain
 *  (lightning w/ enable_thinking:false → nano-omni). */
export function nvidiaVoiceModel(): string {
  return resolveVoiceChain()[0] ?? DEFAULT_MODELS.voice
}

export async function nvidiaVoiceChat(
  input: { system: string; user: string },
  opts: CallOptions & { maxTokens?: number; temperature?: number } = {},
): Promise<NvidiaResult<{ text: string }>> {
  const gated = checkGate('reasoning', opts)
  if (gated) return gated
  const system = input.system.trim().slice(0, 4000)
  const user = input.user.trim().slice(0, 8000)
  if (!user) {
    return { ok: false, code: 'invalid-input', message: 'Empty prompt.', fallback: FALLBACKS.reasoning }
  }
  return chatChainCall('reasoning', resolveVoiceChain(), [
    { role: 'system', content: system || 'You are a concise SOC training assistant. Answer in short spoken sentences.' },
    { role: 'user', content: user },
  ], { ...opts, maxTokens: opts.maxTokens ?? 320, timeoutMs: opts.timeoutMs ?? 12_000, maxRetries: opts.maxRetries ?? 0, disableThinking: true })
}

export type PartnerChatResult =
  | { ok: true; data: { text: string }; provider: 'kimi' | 'minimax'; model: string; via: 'nvidia' | 'native'; authEnv: string; simulated: false }
  | { ok: false; provider: 'kimi' | 'minimax'; code: NvidiaErrorCode; message: string; fallback: string; status?: number; model?: string }

/** Server-only Kimi / MiniMax fallback & review caller.
 *  - Guide OFF / Solo / Certification refuses BEFORE reading env or fetching.
 *  - If KIMI_API_KEY / MINIMAX_API_KEY is an NVIDIA build key, routes
 *    `moonshotai/kimi-k3.1-pro` / `minimaxai/minimax-m3.1-flash` through
 *    NVIDIA_API_KEY (without duplicating secrets). */
export async function nvidiaPartnerChat(
  provider: 'kimi' | 'minimax',
  input: { system: string; user: string },
  opts: CallOptions & { maxTokens?: number; temperature?: number } = {},
): Promise<PartnerChatResult> {
  // Guide OFF hard rule — enforced before env reads or network calls
  if (!opts.postVerdict && isGuideOffMode(opts.mode)) {
    return {
      ok: false,
      provider,
      code: 'guide-off',
      message: 'Guide mode is OFF (exam/solo conditions) — AI assistance is disabled prior to verdict submission.',
      fallback: 'No hints available in Solo/Certification mode.',
    }
  }
  const cfg = provider === 'kimi' ? resolveKimiConfig() : resolveMinimaxConfig()
  if (!cfg.configured || cfg.route === 'unset' || !cfg.authEnv) {
    return {
      ok: false,
      provider,
      code: 'not-configured',
      message: cfg.note,
      fallback: FALLBACKS.reasoning,
      model: cfg.model,
    }
  }
  const key = process.env[cfg.authEnv]?.trim()
  if (!key) {
    return {
      ok: false,
      provider,
      code: 'not-configured',
      message: `${cfg.authEnv} not configured.`,
      fallback: FALLBACKS.reasoning,
      model: cfg.model,
    }
  }
  const userId = opts.userId ?? 'anon'
  if (!allowUserCall(userId)) {
    return {
      ok: false,
      provider,
      code: 'rate-limited',
      message: `AI rate limit exceeded (${RATE_MAX_PER_MIN} calls/min). Try again shortly.`,
      fallback: FALLBACKS.reasoning,
      model: cfg.model,
    }
  }
  const user = input.user.trim().slice(0, 8000)
  if (!user) {
    return { ok: false, provider, code: 'invalid-input', message: 'Empty prompt.', fallback: FALLBACKS.reasoning, model: cfg.model }
  }
  const system = buildAntiSpoilerSystemPrompt(input.system.trim().slice(0, 4000), opts.postVerdict)
  const attempt = await chatCompletionsOnce(
    cfg.model,
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    {
      fetchImpl: opts.fetchImpl,
      timeoutMs: opts.timeoutMs ?? 12_000,
      maxRetries: opts.maxRetries ?? 0,
      baseBackoffMs: opts.baseBackoffMs ?? 250,
      maxTokens: opts.maxTokens ?? 768,
      temperature: opts.temperature ?? 0.3,
      apiKey: key,
      endpointBase: cfg.baseUrl,
    },
  )
  recordUsage('reasoning', `${provider}:${cfg.model}`, attempt.ok)
  if (!attempt.ok) {
    return {
      ok: false,
      provider,
      code: attempt.code,
      message: `${provider}/${cfg.model}: ${attempt.message}`,
      fallback: FALLBACKS.reasoning,
      status: attempt.status,
      model: cfg.model,
    }
  }
  return {
    ok: true,
    data: { text: attempt.text },
    provider,
    model: cfg.model,
    via: cfg.route,
    authEnv: cfg.authEnv,
    simulated: false,
  }
}

const MAX_ASR_AUDIO_BYTES = 8 * 1024 * 1024

/** v253: Parakeet CTC speech-to-text — rung 2 after the ZAI ASR segment
 *  ladder fails (any failure, including quota: a DIFFERENT upstream
 *  bucket may still have capacity). audioBase64 = raw audio bytes
 *  (WAV/WebM/MP4); returns the plain transcript. */
export async function nvidiaAsrTranscribe(
  input: { audioBase64: string },
  opts: CallOptions = {},
): Promise<NvidiaResult<{ text: string }>> {
  const gated = checkGate('asr', opts)
  if (gated) return gated
  if (!input.audioBase64) {
    return { ok: false, code: 'invalid-input', message: 'Empty audio payload.', fallback: FALLBACKS.asr }
  }
  let bytes: Buffer
  try {
    bytes = Buffer.from(input.audioBase64, 'base64')
  } catch {
    return { ok: false, code: 'invalid-input', message: 'Audio payload is not valid base64.', fallback: FALLBACKS.asr }
  }
  if (!bytes.length || bytes.length > MAX_ASR_AUDIO_BYTES) {
    return { ok: false, code: 'invalid-input', message: 'Audio exceeds 8 MB limit or is empty.', fallback: FALLBACKS.asr }
  }
  const model = resolveAsrModel()
  const key = resolveActiveNvidiaKey()?.key ?? ''
  if (!key) {
    return { ok: false, code: 'not-configured', message: 'NVIDIA_API_KEY not configured', fallback: FALLBACKS.asr, envVars: ['NVIDIA_API_KEY'] }
  }
  // OpenAI-compatible transcriptions: multipart form-data with the blob
  const form = new FormData()
  form.append('model', model)
  form.append('file', new Blob([new Uint8Array(bytes)], { type: 'audio/wav' }), 'audio.wav')
  const resp = await fetchWithRetry(
    `${baseUrl()}/audio/transcriptions`,
    { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: form },
    { fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs ?? 25_000, maxRetries: opts.maxRetries ?? 1, baseBackoffMs: opts.baseBackoffMs ?? 250 },
  )
  if (!resp.ok) {
    recordUsage('asr', model, false)
    return { ok: false, code: resp.code, message: resp.message, fallback: FALLBACKS.asr }
  }
  const j = resp.json as { text?: unknown; segments?: Array<{ text?: unknown }> }
  const text = typeof j?.text === 'string' ? j.text : typeof j?.segments?.[0]?.text === 'string' ? (j.segments[0]!.text as string) : ''
  if (!text.trim()) {
    recordUsage('asr', model, false)
    return { ok: false, code: 'malformed-response', message: 'Missing transcript in NVIDIA response.', fallback: FALLBACKS.asr }
  }
  recordUsage('asr', model, true)
  return { ok: true, data: { text: text.replace(/\s+/g, ' ').trim() }, model, feature: 'asr', simulated: false }
}

/** Binary fetch with timeout + one retry — /audio/speech answers WAV
 *  bytes, so the JSON-parsing fetchWithRetry cannot serve it. */
async function fetchBinary(
  url: string,
  init: RequestInit,
  opts: { fetchImpl?: typeof fetch; timeoutMs: number; maxRetries: number; baseBackoffMs: number },
): Promise<{ ok: true; buf: Buffer; status: number } | { ok: false; code: NvidiaErrorCode; message: string; status?: number }> {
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
        return { ok: false, code: 'quota', status: 429, message: 'NVIDIA HTTP 429 — quota or rate limit reached.' }
      }
      if (res.status >= 500 && attempt < opts.maxRetries) {
        await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
        continue
      }
      if (!res.ok) {
        const cat = res.status === 401 || res.status === 403 ? 'key rejected / not authorised for this model'
          : res.status === 404 ? 'model not found on hosted endpoint'
          : res.status >= 500 ? 'NVIDIA upstream error' : 'request rejected'
        return { ok: false, code: 'upstream', status: res.status, message: `NVIDIA HTTP ${res.status} — ${cat}.` }
      }
      const buf = Buffer.from(new Uint8Array(await res.arrayBuffer()))
      return { ok: true, buf, status: res.status }
    } catch (e) {
      const name = e instanceof Error ? e.name : ''
      if (attempt < opts.maxRetries) {
        await new Promise((r) => setTimeout(r, opts.baseBackoffMs * 2 ** attempt))
        continue
      }
      return name === 'AbortError'
        ? { ok: false, code: 'timeout', message: `NVIDIA TTS timed out after ${opts.timeoutMs}ms.` }
        : { ok: false, code: 'network', message: nvidiaNetworkErrorMessage(e, 'NVIDIA TTS') }
    } finally {
      clearTimeout(timer)
    }
  }
  return { ok: false, code: 'upstream', message: 'NVIDIA TTS retries exhausted.' }
}

const MAX_TTS_CHARS = 1200

/** v253: Magpie TTS — rung 2 after the ZAI TTS chunk ladder fails.
 *  Returns a WAV buffer the existing concatWavs pipeline can join.
 *  Voice ids are provider-specific: pin one with NVIDIA_TTS_VOICE;
 *  an id the gateway rejects is a hard error → the caller's final
 *  honest fallback (browser speechSynthesis) stands. */
export async function nvidiaTtsSynthesize(
  input: { text: string; voice?: string; speed?: number },
  opts: CallOptions = {},
): Promise<NvidiaResult<{ wav: Buffer }>> {
  const gated = checkGate('tts', opts)
  if (gated) return gated
  const text = input.text.trim().slice(0, MAX_TTS_CHARS)
  if (!text) {
    return { ok: false, code: 'invalid-input', message: 'Empty text.', fallback: FALLBACKS.tts }
  }
  const model = resolveTtsModel()
  const key = resolveActiveNvidiaKey()?.key ?? ''
  if (!key) {
    return { ok: false, code: 'not-configured', message: 'NVIDIA_API_KEY not configured', fallback: FALLBACKS.tts, envVars: ['NVIDIA_API_KEY'] }
  }
  const voice = process.env.NVIDIA_TTS_VOICE?.trim() || input.voice?.trim() || 'default'
  const speed = Math.min(1.6, Math.max(0.5, Number(input.speed) || 1))
  const resp = await fetchBinary(
    `${baseUrl()}/audio/speech`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, input: text, voice, speed, response_format: 'wav', stream: false }),
    },
    { fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs ?? 25_000, maxRetries: opts.maxRetries ?? 1, baseBackoffMs: opts.baseBackoffMs ?? 250 },
  )
  if (!resp.ok) {
    recordUsage('tts', model, false)
    return { ok: false, code: resp.code, message: `${model}: ${resp.message} ${nvidiaProviderAction(resp.code, resp.status)}`, fallback: FALLBACKS.tts, status: resp.status, model, attempts: [{ model, code: resp.code, status: resp.status, message: resp.message }] }
  }
  const wav = resp.buf
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF') {
    recordUsage('tts', model, false)
    return { ok: false, code: 'malformed-response', message: 'NVIDIA TTS did not return WAV audio.', fallback: FALLBACKS.tts }
  }
  recordUsage('tts', model, true)
  return { ok: true, data: { wav }, model, feature: 'tts', simulated: false }
}
