// ============================================================
// CyberRange SOC — v41: shared LLM service layer.
//
// Before v41 the platform called the LLM ad-hoc from four
// places (interview grading, triage mentor, threat radar,
// world-watch). This module makes AI a first-class platform
// service with the same discipline the v40 ASR work taught us:
//
//   • ONE process-wide token bucket paces every chat call
//     (LLM sits on its own upstream bucket, separate from
//     ASR/TTS — measured 2026-11; conservative limits here
//     because a 429 on a button press looks like a broken
//     feature, unlike the interview where pacing is expected)
//   • a 429 cools the bucket exponentially so dogpiling
//     requests queue instead of re-tripping the quota
//   • a short-TTL response cache dedupes identical asks
//     (the AI briefing button gets pressed repeatedly)
//   • hard timeouts so no UI spinner hangs past the deadline
//   • callers always get a graceful null → the task layer
//     (ai-tasks.ts) swaps in a deterministic fallback so the
//     feature NEVER appears broken when AI is unavailable
//
// Pure, dependency-free, unit-testable via an injected clock.
// Global state lives on globalThis so hot reloads and
// concurrent route modules share one bucket + one cache.
// ============================================================

export interface AiClock {
  now: () => number
  sleep: (ms: number) => Promise<void>
}

const DEFAULT_CLOCK: AiClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

/** Bucket tuning. The interview panel already proved ~1 LLM call
 *  per spoken answer flows fine; every other feature is a
 *  user-pressed button (briefing, roadmap, narrative…). Capacity
 *  3 + refill 15 s absorbs a user clicking through several AI
 *  features in a minute without ever tripping the upstream. */
export const AI_LLM_QUOTA = {
  capacity: 3,
  refillMs: 15_000,
  /** first 429 cool-down */
  cooldownBaseMs: 45_000,
  cooldownMaxMs: 300_000,
  /** never wait longer than this INSIDE one acquire — caller decides */
  maxWaitMs: 50_000,
} as const

interface BucketState {
  tokens: number
  lastRefill: number
  /** timestamp until which calls must not be attempted (429 backoff) */
  cooldownUntil: number
  /** consecutive 429s — drives the exponential cool-down */
  strikes: number
}

interface AiRuntime {
  bucket: BucketState
  chain: Promise<unknown>
  cache: Map<string, { at: number; value: string }>
}

const g = globalThis as unknown as { __socAiRuntime?: AiRuntime }

function rt(): AiRuntime {
  if (!g.__socAiRuntime) {
    g.__socAiRuntime = {
      bucket: { tokens: AI_LLM_QUOTA.capacity, lastRefill: Date.now(), cooldownUntil: 0, strikes: 0 },
      chain: Promise.resolve(),
      cache: new Map(),
    }
  }
  return g.__socAiRuntime
}

/** Refill tokens for elapsed time (never above capacity). */
function refill(state: BucketState, now: number): void {
  const elapsed = now - state.lastRefill
  if (elapsed >= AI_LLM_QUOTA.refillMs) {
    const add = Math.floor(elapsed / AI_LLM_QUOTA.refillMs)
    state.tokens = Math.min(AI_LLM_QUOTA.capacity, state.tokens + add)
    state.lastRefill += add * AI_LLM_QUOTA.refillMs
  }
}

/** Reset the bucket + cache (tests). */
export function resetAiForTest(clock: AiClock = DEFAULT_CLOCK): void {
  g.__socAiRuntime = {
    bucket: { tokens: AI_LLM_QUOTA.capacity, lastRefill: clock.now(), cooldownUntil: 0, strikes: 0 },
    chain: Promise.resolve(),
    cache: new Map(),
  }
}

/** Milliseconds until the next token is available (0 = now). Test-visible. */
export function aiQuotaWaitMs(clock: AiClock = DEFAULT_CLOCK): number {
  const { bucket } = rt()
  const now = clock.now()
  refill(bucket, now)
  const cooldown = bucket.cooldownUntil - now
  if (cooldown > 0) return cooldown
  if (bucket.tokens >= 1) return 0
  return bucket.lastRefill + AI_LLM_QUOTA.refillMs - now
}

/** Report a success — clears the 429 strike counter. */
export function aiQuotaReportOk(clock: AiClock = DEFAULT_CLOCK): void {
  rt().bucket.strikes = 0
  rt().bucket.cooldownUntil = 0
  rt().bucket.lastRefill = clock.now()
}

/** Report a 429 — extends the cool-down exponentially. */
export function aiQuotaReportRateLimited(clock: AiClock = DEFAULT_CLOCK): void {
  const { bucket } = rt()
  bucket.strikes += 1
  const backoff = Math.min(AI_LLM_QUOTA.cooldownMaxMs, AI_LLM_QUOTA.cooldownBaseMs * 2 ** (bucket.strikes - 1))
  bucket.cooldownUntil = Math.max(bucket.cooldownUntil, clock.now() + backoff)
  bucket.tokens = 0
}

/**
 * Acquire one LLM call slot — serialized through one promise chain
 * so concurrent requests queue in order instead of racing.
 * Resolves true when acquired within `deadlineMs`, false when the
 * caller should fall back immediately.
 */
export async function aiQuotaAcquire(deadlineMs: number = AI_LLM_QUOTA.maxWaitMs, clock: AiClock = DEFAULT_CLOCK): Promise<boolean> {
  const r = rt()
  const run = r.chain.then(async () => {
    const deadline = clock.now() + deadlineMs
    for (;;) {
      const wait = aiQuotaWaitMs(clock)
      if (wait <= 0) {
        r.bucket.tokens -= 1
        return true
      }
      if (clock.now() + wait > deadline) return false
      await clock.sleep(Math.min(wait, 2_500)) // re-check cadence
    }
  })
  r.chain = run.catch(() => {}) // never break the chain on caller errors
  return run
}

/* ---------------- response cache ---------------- */

const CACHE_TTL_MS = 10 * 60_000
const CACHE_CAP = 60

export function cacheKey(task: string, system: string, user: string): string {
  // tiny FNV-1a over the full prompt — no crypto dependency needed
  let h = 0x811c9dc5
  const s = `${task}\u0000${system}\u0000${user}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36) + ':' + s.length.toString(36)
}

export function cacheGet(key: string, clock: AiClock = DEFAULT_CLOCK): string | null {
  const e = rt().cache.get(key)
  if (!e) return null
  if (clock.now() - e.at > CACHE_TTL_MS) {
    rt().cache.delete(key)
    return null
  }
  return e.value
}

export function cachePut(key: string, value: string, clock: AiClock = DEFAULT_CLOCK): void {
  const c = rt().cache
  if (c.size >= CACHE_CAP) {
    // evict the oldest entry
    let oldestKey = ''
    let oldestAt = Infinity
    for (const [k, v] of c) {
      if (v.at < oldestAt) { oldestAt = v.at; oldestKey = k }
    }
    if (oldestKey) c.delete(oldestKey)
  }
  c.set(key, { at: clock.now(), value })
}

export function cacheClearForTest(): void {
  rt().cache.clear()
}

/* ---------------- the chat call ---------------- */

/** Test mode mirrors the interview room convention: bun tests run
 *  with AI off so route tests are deterministic; SOC_AI_TEST=1
 *  opts a test back into live calls. */
export const AI_FORCED_OFF = process.env.NODE_ENV === 'test' && process.env.SOC_AI_TEST !== '1'

export interface AiCall {
  system: string
  user: string
  /** hard wall-clock budget for the whole call (default 55 s) */
  timeoutMs?: number
  clock?: AiClock
  /** v147: chat model tier — 'teach' (glm-4.7) or 'fast' (glm-4.5-air);
   *  omitted = the SDK default model. */
  tier?: import('./ai-model').ModelTier
  /** Voice/Copilot conversational turns: Nemotron FIRST (bounded),
   *  ZAI only as a short bounded fallback — never the long ZAI
   *  quota/retry wait before Nemotron. Omitted = existing ladder. */
  prefer?: 'nvidia-voice' | 'nvidia' | 'kimi' | 'minimax'
  /** Guide Mode signal for server-side zero-help enforcement. */
  guideMode?: string
  postVerdict?: boolean
  userId?: string
  userRole?: 'ADMIN' | 'LEARNER' | string | null
  isGuest?: boolean
  /** True when caller route already consumed a daily AI budget unit for this request. */
  budgetChecked?: boolean
}

export const GUIDE_OFF_MODES = ['solo', 'off', 'guide-off', 'certification', 'exam', 'review'] as const
export function isGuideOff(mode: string | undefined | null, postVerdict?: boolean): boolean {
  if (postVerdict) return false
  return (GUIDE_OFF_MODES as readonly string[]).includes((mode ?? '').toLowerCase())
}

async function rawChat(call: AiCall): Promise<string | null> {
  const { getZai } = await import('./zai')
  const zai = await getZai()
  const base: Record<string, unknown> = {
    messages: [
      { role: 'assistant', content: call.system },
      { role: 'user', content: call.user },
    ],
    thinking: { type: 'disabled' },
  }
  const aiModel = await import('./ai-model')
  const body = call.tier
    ? aiModel.withModel(base, call.tier)
    : base
  // v203: adaptive-ladder feedback — a HARD model error (unknown id /
  // no permission) marks the id broken in-process so the next call
  // degrades to the SDK default; quota/timeout text never does.
  const model = typeof body.model === 'string' ? (body.model as string) : ''
  try {
    const completion = await zai.chat.completions.create(body as never)
    if (model) aiModel.noteChatModelResult(model, true)
    return completion.choices[0]?.message?.content ?? null
  } catch (e) {
    if (model) aiModel.noteChatModelResult(model, false, e instanceof Error ? e.message : String(e))
    throw e
  }
}

/* ---------------- v253: the dual-provider talk-back ladder ----------------
 *
 * EVERY model feature in the platform (all 25 ai-tasks — briefing,
 * copilot, professor, quiz-coach, alert narratives, … — plus the
 * tutor's spoken answers) funnels through aiChat. When the primary
 * provider (ZAI GLM) fails — quota, outage, hard model error — the
 * call now falls through to NVIDIA Nemotron reasoning when
 * NVIDIA_API_KEY is configured, BEFORE the deterministic task
 * fallback fires. Not-configured stays a silent no-op: local and
 * test runs behave exactly as before.
 *
 * Semantics preserved:
 *   • the ZAI error still propagates to aiChat (429 → bucket
 *     cooldown + one retry, exactly as v41);
 *   • a NVIDIA success inside the failed attempt returns text and
 *     cancels the retry — a different upstream bucket answered;
 *   • provider stats are counts only (never prompt content). */

// v253: nvidia.ts is dependency-free (pure env reads + fetch), so a
// static import is cycle-safe. Kept sync for the status surfaces.
import { nvidiaStatus, nvidiaPartnerChat } from './nvidia'
import { partnerProvidersStatus, resolveChatChain } from './nvidia-models'

export type AiProvider = 'zai' | 'nvidia' | 'kimi' | 'minimax'

export interface AiProviderError { provider: AiProvider; code: string; status?: number; model?: string; message: string; at: number; attempts?: Array<{ model: string; code: string; status?: number; message: string }> }
interface AiProviderState {
  last: AiProvider | null
  lastModel: string | null
  lastError: AiProviderError | null
  calls: Record<AiProvider, number>
  ok: Record<AiProvider, number>
}

const gp = globalThis as unknown as { __socAiProviderState?: AiProviderState }

const emptyCounts = (): Record<AiProvider, number> => ({ zai: 0, nvidia: 0, kimi: 0, minimax: 0 })

function providerState(): AiProviderState {
  if (!gp.__socAiProviderState) {
    gp.__socAiProviderState = { last: null, lastModel: null, lastError: null, calls: emptyCounts(), ok: emptyCounts() }
  }
  return gp.__socAiProviderState
}

/** Tests: wipe the provider counters. */
export function resetAiProviderStateForTest(): void {
  gp.__socAiProviderState = { last: null, lastModel: null, lastError: null, calls: emptyCounts(), ok: emptyCounts() }
}

/** Which providers exist, which served last (provider + model), and honest
 *  ladder configuration — surfaced by admin/voice-check status routes. */
export function aiProviderStatus(): {
  last: AiProvider | null
  lastModel: string | null
  lastError: AiProviderError | null
  calls: Record<AiProvider, number>
  ok: Record<AiProvider, number>
  ladder: {
    primary: 'nvidia' | 'zai'
    fallback: 'zai' | 'nvidia'
    fallbackConfigured: boolean
    fallbacks: Array<{ provider: AiProvider; model: string; via: 'nvidia' | 'native' | 'unset'; authEnv: string | null; configured: boolean }>
  }
} {
  const st = providerState()
  const partners = partnerProvidersStatus()
  const nvEnabled = nvidiaStatus().features.reasoning.enabled
  const fallbacks: Array<{ provider: AiProvider; model: string; via: 'nvidia' | 'native' | 'unset'; authEnv: string | null; configured: boolean }> = [
    { provider: 'nvidia', model: resolveChatChain()[0] ?? '', via: nvEnabled ? 'nvidia' : 'unset', authEnv: nvEnabled ? 'NVIDIA_API_KEY' : null, configured: nvEnabled },
    { provider: 'zai', model: partners.glm.model, via: partners.glm.route, authEnv: partners.glm.authEnv, configured: partners.glm.configured },
    { provider: 'kimi', model: partners.kimi.model, via: partners.kimi.route, authEnv: partners.kimi.authEnv, configured: partners.kimi.configured },
    { provider: 'minimax', model: partners.minimax.model, via: partners.minimax.route, authEnv: partners.minimax.authEnv, configured: partners.minimax.configured },
  ]
  return {
    last: st.last,
    lastModel: st.lastModel,
    lastError: st.lastError,
    calls: { zai: st.calls.zai, nvidia: st.calls.nvidia, kimi: st.calls.kimi, minimax: st.calls.minimax },
    ok: { zai: st.ok.zai, nvidia: st.ok.nvidia, kimi: st.ok.kimi, minimax: st.ok.minimax },
    ladder: nvEnabled
      ? { primary: 'nvidia', fallback: 'zai', fallbackConfigured: partners.glm.configured || partners.kimi.configured || partners.minimax.configured, fallbacks }
      : { primary: 'zai', fallback: 'nvidia', fallbackConfigured: partners.kimi.configured || partners.minimax.configured, fallbacks },
  }
}

async function rawChatNvidia(call: AiCall): Promise<{ text: string | null; model?: string }> {
  const { nvidiaChatText, nvidiaVoiceChat, nvidiaStatus: getNvStatus } = await import('./nvidia')
  if (!getNvStatus().features.reasoning.enabled) return { text: null }
  const opts = { timeoutMs: call.timeoutMs ?? 45_000, maxRetries: 0, userId: call.userId, mode: call.guideMode, postVerdict: call.postVerdict }
  const r = call.prefer === 'nvidia-voice'
    ? await nvidiaVoiceChat({ system: call.system, user: call.user }, opts)
    : await nvidiaChatText({ system: call.system, user: call.user }, opts)
  if (!r.ok) {
    providerState().lastError = { provider: 'nvidia', code: r.code, status: r.status, model: r.model, message: r.message, at: Date.now(), attempts: r.attempts }
    console.warn(`[ai nvidia] ${r.message} code=${r.code}${r.status ? ` status=${r.status}` : ''}${r.model ? ` model=${r.model}` : ''} attempts=${JSON.stringify(r.attempts ?? [])}`)
    return { text: null, model: r.model }
  }
  return { text: r.data.text, model: r.model }
}

async function rawChatPartner(provider: 'kimi' | 'minimax', call: AiCall): Promise<{ text: string | null; model?: string }> {
  const r = await nvidiaPartnerChat(
    provider,
    { system: call.system, user: call.user },
    { timeoutMs: Math.min(call.timeoutMs ?? 12_000, 12_000), maxRetries: 0, userId: call.userId, mode: call.guideMode, postVerdict: call.postVerdict },
  )
  if (!r.ok) {
    providerState().lastError = { provider, code: r.code, status: r.status, model: r.model, message: r.message, at: Date.now() }
    return { text: null, model: r.model }
  }
  return { text: r.data.text, model: r.model }
}

export interface LadderDeps {
  /** primary ZAI/GLM alias leg — throws on failure (errors propagate) */
  zai: (call: AiCall) => Promise<string | null>
  /** NVIDIA failover/primary leg — returns null on failure (never throws) */
  nvidia: (call: AiCall) => Promise<string | null>
  /** when false the NVIDIA leg is skipped entirely */
  nvidiaConfigured: () => boolean
  /** optional Kimi fallback/review leg */
  kimi?: (call: AiCall) => Promise<string | null>
  kimiConfigured?: () => boolean
  /** optional MiniMax fallback/review leg */
  minimax?: (call: AiCall) => Promise<string | null>
  minimaxConfigured?: () => boolean
}

/** One ladder pass returning text, provider, and (if propagated) original error. */
export async function chatWithLadder(
  call: AiCall,
  deps: LadderDeps,
  order: 'zai-first' | 'nvidia-first' | 'nvidia-only' = 'zai-first',
): Promise<{ text: string | null; provider: AiProvider | null; err: unknown | null }> {
  const st = providerState()
  const tryPartner = async (p: 'kimi' | 'minimax'): Promise<string | null> => {
    const fn = p === 'kimi' ? deps.kimi : deps.minimax
    const cfg = p === 'kimi' ? deps.kimiConfigured : deps.minimaxConfigured
    if (!fn || !(cfg?.() ?? false)) return null
    try {
      const t = await fn(call)
      st.calls[p] += 1
      if (t !== null && t.trim()) {
        st.ok[p] += 1
        st.last = p
        return t
      }
    } catch {
      st.calls[p] += 1
    }
    return null
  }
  if ((order === 'nvidia-first' || order === 'nvidia-only') && deps.nvidiaConfigured()) {
    try {
      const t = await deps.nvidia(call)
      st.calls.nvidia += 1
      if (t !== null && t.trim()) {
        st.ok.nvidia += 1
        st.last = 'nvidia'
        return { text: t, provider: 'nvidia', err: null }
      }
    } catch {
      st.calls.nvidia += 1
    }
    if (order === 'nvidia-only') return { text: null, provider: null, err: new Error('nvidia unavailable') }
    try {
      const t = await deps.zai(call)
      st.calls.zai += 1
      if (t !== null && t.trim()) {
        st.ok.zai += 1
        st.last = 'zai'
        return { text: t, provider: 'zai', err: null }
      }
      return { text: null, provider: null, err: new Error('empty reply') }
    } catch (e) {
      for (const p of ['kimi', 'minimax'] as const) {
        const tp = await tryPartner(p)
        if (tp) return { text: tp, provider: p, err: e }
      }
      return { text: null, provider: null, err: e }
    }
  }
  try {
    const t = await deps.zai(call)
    st.calls.zai += 1
    if (t !== null && t.trim()) {
      st.ok.zai += 1
      st.last = 'zai'
      return { text: t, provider: 'zai', err: null }
    }
    throw new Error('empty reply')
  } catch (e) {
    if (deps.nvidiaConfigured()) {
      try {
        const t2 = await deps.nvidia(call)
        st.calls.nvidia += 1
        if (t2 !== null && t2.trim()) {
          st.ok.nvidia += 1
          st.last = 'nvidia'
          return { text: t2, provider: 'nvidia', err: e }
        }
      } catch {
        st.calls.nvidia += 1
      }
    }
    for (const p of ['kimi', 'minimax'] as const) {
      const tp = await tryPartner(p)
      if (tp) return { text: tp, provider: p, err: e }
    }
    return { text: null, provider: null, err: e }
  }
}

const realLadderDeps: LadderDeps = {
  zai: rawChat,
  nvidia: async (call) => {
    const r = await rawChatNvidia(call)
    if (r.model) providerState().lastModel = r.model
    return r.text
  },
  nvidiaConfigured: () => nvidiaStatus().features.reasoning.enabled,
  kimi: async (call) => {
    const r = await rawChatPartner('kimi', call)
    if (r.model) providerState().lastModel = r.model
    return r.text
  },
  kimiConfigured: () => process.env.AI_ENABLE_PARTNER_FALLBACKS !== '0' && partnerProvidersStatus().kimi.configured,
  minimax: async (call) => {
    const r = await rawChatPartner('minimax', call)
    if (r.model) providerState().lastModel = r.model
    return r.text
  },
  minimaxConfigured: () => process.env.AI_ENABLE_PARTNER_FALLBACKS !== '0' && partnerProvidersStatus().minimax.configured,
}

function withTimeout<T>(p: Promise<T>, ms: number, clock: AiClock): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), Math.min(ms, 2 ** 31 - 1))
  })
  void clock
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer))
}

export interface AiChatResult {
  text: string | null
  provider: AiProvider | 'cache' | null
  model?: string | null
  providerError?: AiProviderError | null
}

export async function aiChatDetailed(call: AiCall): Promise<AiChatResult> {
  if (AI_FORCED_OFF) return { text: null, provider: null, model: null }
  // Guide OFF / Solo / Certification: zero AI coaching before verdict.
  if (isGuideOff(call.guideMode, call.postVerdict)) return { text: null, provider: null, model: null }
  const clock = call.clock ?? DEFAULT_CLOCK
  const timeoutMs = call.timeoutMs ?? 55_000
  const voice = call.prefer === 'nvidia-voice'

  // 1. cache hit → free (voice answers cached separately)
  const key = cacheKey(voice ? 'chat-voice' : 'chat', call.system, call.user)
  const hit = cacheGet(key, clock)
  if (hit !== null) return { text: hit, provider: 'cache', model: providerState().lastModel }

  // 1b. Per-user daily AI budget (fail-closed) before ANY upstream call.
  // Dynamic import keeps pure unit tests free of DB setup when userId is omitted.
  if (call.userId && !call.budgetChecked) {
    const { checkAndConsumeAiBudget } = await import('./ai-budget')
    const budget = await checkAndConsumeAiBudget({
      id: call.userId,
      role: call.userRole,
      isGuest: call.isGuest,
    })
    if (!budget.allowed) {
      return {
        text: null,
        provider: null,
        model: null,
        providerError: {
          provider: 'nvidia',
          code: budget.code ?? 'budget-exceeded',
          status: 429,
          message: budget.reason ?? 'Daily AI budget exceeded.',
          at: clock.now(),
        },
      }
    }
  }

  // Explicit review/fallback partner selection (still strictly Guide OFF & budget safe)
  if (call.prefer === 'kimi' || call.prefer === 'minimax') {
    const r = await rawChatPartner(call.prefer, call)
    const st = providerState()
    st.calls[call.prefer] += 1
    if (r.text?.trim()) {
      st.ok[call.prefer] += 1
      st.last = call.prefer
      st.lastModel = r.model ?? null
      return { text: r.text, provider: call.prefer, model: r.model ?? null }
    }
    return { text: null, provider: null, model: r.model ?? null, providerError: st.lastError }
  }

  if (voice) {
    const started = clock.now()
    const nvBudget = Math.min(timeoutMs, 12_000)
    const first = await withTimeout(
      chatWithLadder({ ...call, timeoutMs: nvBudget }, realLadderDeps, 'nvidia-only'),
      nvBudget, clock,
    ).catch(() => null)
    if (first?.text?.trim()) {
      cachePut(key, first.text, clock)
      // v603 honesty fix (mandate §3): the nvidia-only ladder falls through
      // to the ZAI leg when NVIDIA is unconfigured — label the answer with
      // the provider that ACTUALLY served (first.provider), never a
      // hard-coded 'nvidia'. The ladder only reports 'nvidia' when its
      // nvidia leg genuinely answered.
      return { text: first.text, provider: first.provider ?? null, model: providerState().lastModel }
    }
    const remaining = timeoutMs - (clock.now() - started)
    if (remaining < 1_500) return { text: null, provider: null, model: null, providerError: providerState().lastError }
    const gotSlot = await aiQuotaAcquire(Math.min(3_000, remaining), clock)
    if (!gotSlot) return { text: null, provider: null, model: null, providerError: providerState().lastError }
    try {
      const r = await withTimeout(
        chatWithLadder({ ...call, timeoutMs: remaining }, { ...realLadderDeps, nvidiaConfigured: () => false }),
        remaining, clock,
      )
      if (r?.text?.trim()) {
        aiQuotaReportOk(clock)
        cachePut(key, r.text, clock)
        const servedProvider = r.provider ?? 'zai'
        const servedModel =
          servedProvider === 'zai'
            ? partnerProvidersStatus().glm.model
            : providerState().lastModel ?? partnerProvidersStatus()[servedProvider === 'kimi' ? 'kimi' : 'minimax'].model
        return { text: r.text, provider: servedProvider, model: servedModel }
      }
      if (r?.err && /429|rate/i.test(r.err instanceof Error ? r.err.message : String(r.err))) aiQuotaReportRateLimited(clock)
    } catch { /* bounded fallback exhausted */ }
    return { text: null, provider: null, model: null, providerError: providerState().lastError }
  }

  // 2. Live HTTP 200 Nemotron chain FIRST when NVIDIA_API_KEY is configured
  if (nvidiaStatus().features.reasoning.enabled) {
    const started = clock.now()
    const nvBudget = Math.min(timeoutMs, 25_000)
    const first = await withTimeout(
      chatWithLadder({ ...call, timeoutMs: nvBudget }, realLadderDeps, 'nvidia-only'),
      nvBudget, clock,
    ).catch(() => null)
    if (first?.text?.trim()) {
      cachePut(key, first.text, clock)
      // v603 honesty parity: label with the ladder's own verdict (inside this
      // gate the nvidia leg is configured, so this is 'nvidia' in practice —
      // but the label now comes from the serving leg, not a hard-code).
      return { text: first.text, provider: first.provider ?? 'nvidia', model: providerState().lastModel }
    }
    if (timeoutMs - (clock.now() - started) < 1_500) return { text: null, provider: null, model: null }
  }

  // 3. quota slot — bail out fast if the bucket is cooling hard
  const got = await aiQuotaAcquire(Math.min(timeoutMs, AI_LLM_QUOTA.maxWaitMs), clock)
  if (!got) return { text: null, provider: null, model: null }

  // 4. Fallback ladder: ZAI/GLM alias → NVIDIA → Kimi → MiniMax
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await withTimeout(chatWithLadder(call, realLadderDeps), timeoutMs, clock)
      if (r === null) throw new Error('timeout or empty')
      if (r.text === null || !r.text.trim()) {
        if (r.err) throw r.err
        throw new Error('empty reply')
      }
      aiQuotaReportOk(clock)
      cachePut(key, r.text, clock)
      return { text: r.text, provider: r.provider, model: providerState().lastModel }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (/429|rate/i.test(msg)) aiQuotaReportRateLimited(clock)
      if (attempt === 1) return { text: null, provider: null, model: null }
      await clock.sleep(1_500)
    }
  }
  return { text: null, provider: null, model: null }
}

/** Which provider served the most recent ladder call (for labelling). */
export function lastAiProvider(): AiProvider | null {
  return providerState().last
}

export async function aiChat(call: AiCall): Promise<string | null> {
  return (await aiChatDetailed(call)).text
}

/** Tolerant JSON extraction: models wrap JSON in prose or fences. */
export function extractJson<T>(text: string): T | null {
  if (!text) return null
  // strip markdown fences if present
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  const body = fenced ? fenced[1]! : text
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(body.slice(start, end + 1)) as T
  } catch {
    return null
  }
}

/** Structured variant of aiChat — parses the reply as JSON, returns
 *  null when the model would not produce parseable JSON. */
export async function aiJson<T>(call: AiCall): Promise<T | null> {
  const text = await aiChat({ ...call, system: `${call.system}\nRespond with ONLY valid JSON — no prose, no markdown fences.` })
  if (!text) return null
  return extractJson<T>(text)
}

export async function aiJsonDetailed<T>(call: AiCall): Promise<{ data: T | null; provider: AiProvider | 'cache' | null; model?: string | null; providerError?: AiProviderError | null }> {
  const r = await aiChatDetailed({ ...call, system: `${call.system}\nRespond with ONLY valid JSON — no prose, no markdown fences.` })
  if (!r.text) return { data: null, provider: r.provider, model: r.model ?? null, providerError: r.providerError ?? providerState().lastError }
  return { data: extractJson<T>(r.text), provider: r.provider, model: r.model ?? null, providerError: r.providerError }
}
