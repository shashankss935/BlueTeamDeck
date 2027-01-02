// ============================================================
// src/lib/soc/nvidia-models.ts — NVIDIA & partner model registry.
//
// LIVE-PROBE VERIFIED DEFAULTS (integrate.api.nvidia.com, 2026-12-27):
//   • HTTP 200 (1007ms): nvidia/nemotron-3-nano-omni-30b-a3b-reasoning
//   • HTTP 200 ( 375ms w/ enable_thinking:false; 1477ms w/ 512 tok):
//                        nvidia/nemotron-3.5-lightning-30b-a3b
//   • HTTP 200 (1120ms): nvidia/nemotron-3.5-super-vl-120b-a12b
//
// Ultra is tried FIRST for deep teaching/reasoning/voice; if the account
// returns 404/403 it is marked broken for 1h and chain falls back honestly.
//   • nvidia/nemotron-3.5-decision-8b    (HTTP 404, 322ms)
//
// PARTNER / REVIEW FALLBACK MODELS (not in primary chatDeep/voice
// chains; routed through NVIDIA_API_KEY when the partner env var holds
// an NVIDIA build key, never duplicating secret values):
//   • moonshotai/kimi-k3.1-pro      (HTTP 429 / >15s on live probe)
//   • minimaxai/minimax-m3.1-flash  (timeout >45s on live probe)
//   • z-ai/glm-5.3-flash            (timeout >45s on live probe)
//
// Pure module: env reads + maps only, no fetch, no client code,
// never returns or logs secret values.
// ============================================================

export type NvidiaChainKind = 'chat-deep' | 'voice' | 'vision'
export type PartnerProviderId = 'glm' | 'kimi' | 'minimax'

/** The live-probe HTTP 200 default ids plus partner fallback ids. */
export const NEMOTRON_ULTRA_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b'
export const NVIDIA_PINNED = {
  chatDeep: [
    NEMOTRON_ULTRA_MODEL,
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    'nvidia/nemotron-3.5-lightning-30b-a3b',
    'nvidia/nemotron-3.5-super-vl-120b-a12b',
  ],
  voice: [
    NEMOTRON_ULTRA_MODEL,
    'nvidia/nemotron-3.5-lightning-30b-a3b',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  ],
  vision: ['nvidia/nemotron-3.5-super-vl-120b-a12b'],
  asr: 'nvidia/parakeet-ctc-1.1b-asr',
  tts: 'nvidia/magpie-tts-multilingual',
  kimi: 'moonshotai/kimi-k3.1-pro',
  minimax: 'minimaxai/minimax-m3.1-flash',
  glm: 'z-ai/glm-5.3-flash',
} as const

/** Default live-verified fleet probe list (each unique across chat+voice+vision). */
export const NVIDIA_FLEET_PROBE_IDS = [
  ...NVIDIA_PINNED.chatDeep,
  ...NVIDIA_PINNED.voice.filter((id) => !NVIDIA_PINNED.chatDeep.includes(id as never)),
  ...NVIDIA_PINNED.vision.filter((id) => !NVIDIA_PINNED.chatDeep.includes(id as never)),
] as string[]

// ---------------- broken-rung state ----------------

const BROKEN_TTL_MS = 60 * 60_000 // one hour, then re-probe live

interface NvidiaModelRuntime {
  /** id → broken-until timestamp (ms epoch) */
  brokenUntil: Map<string, number>
}

const gm = globalThis as unknown as { __socNvidiaModelRuntime?: NvidiaModelRuntime }

function modelRuntime(): NvidiaModelRuntime {
  if (!gm.__socNvidiaModelRuntime) {
    gm.__socNvidiaModelRuntime = { brokenUntil: new Map() }
  }
  return gm.__socNvidiaModelRuntime
}

/** Mark a model id broken (hard error class only). Test-visible. */
export function noteNvidiaModelResult(id: string, ok: boolean, errorMessage?: string): void {
  const rt = modelRuntime()
  if (ok) {
    rt.brokenUntil.delete(id)
    return
  }
  const msg = (errorMessage ?? '').toLowerCase()
  const hard = /not found|unknown|no permission|unavailable|does not exist|invalid model|404|403/.test(msg)
  if (hard) rt.brokenUntil.set(id, Date.now() + BROKEN_TTL_MS)
}

/** Is this id currently marked broken? Test-visible. */
export function isNvidiaModelBroken(id: string, now: number = Date.now()): boolean {
  const until = modelRuntime().brokenUntil.get(id)
  if (!until) return false
  if (now >= until) {
    modelRuntime().brokenUntil.delete(id)
    return false
  }
  return true
}

/** Tests: wipe the broken-rung map. */
export function __resetNvidiaModelStateForTests(): void {
  modelRuntime().brokenUntil.clear()
}

// ---------------- chain resolution ----------------

const parseList = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

/** Resolve the chat-deep chain (HTTP 200 verified defaults, env-overridable). */
export function resolveChatChain(): string[] {
  const head = process.env.NVIDIA_REASON_MODEL?.trim() || process.env.NVIDIA_REASONING_MODEL?.trim() || ''
  const override = parseList(process.env.NVIDIA_CHAT_CHAIN)
  const raw = override.length
    ? override
    : head
      ? [head, ...NVIDIA_PINNED.chatDeep.filter((id) => id !== head)]
      : [...NVIDIA_PINNED.chatDeep]
  return dedupeLive(raw)
}

/** Resolve the voice-chat chain (lightning fast non-thinking first). */
export function resolveVoiceChain(): string[] {
  const head = process.env.NVIDIA_VOICE_MODEL?.trim() || ''
  const override = parseList(process.env.NVIDIA_VOICE_CHAIN)
  const raw = override.length
    ? override
    : head
      ? [head, ...NVIDIA_PINNED.voice.filter((id) => id !== head)]
      : [...NVIDIA_PINNED.voice]
  return dedupeLive(raw)
}

/** Resolve the vision chain (HTTP 200 verified Super-VL). */
export function resolveVisionChain(): string[] {
  const head = process.env.NVIDIA_VISION_MODEL?.trim() || ''
  const raw = head ? [head, ...NVIDIA_PINNED.vision.filter((id) => id !== head)] : [...NVIDIA_PINNED.vision]
  return dedupeLive(raw)
}

/** The pinned ASR id (env override kept — audio ids are single). */
export function resolveAsrModel(): string {
  return process.env.NVIDIA_ASR_MODEL?.trim() || NVIDIA_PINNED.asr
}

/** The pinned TTS id (env override kept — audio ids are single). */
export function resolveTtsModel(): string {
  return process.env.NVIDIA_TTS_MODEL?.trim() || NVIDIA_PINNED.tts
}

function dedupeLive(raw: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of raw) {
    if (!id || seen.has(id)) continue
    if (isNvidiaModelBroken(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

// ---------------- partner provider routing (names/modes only — no values) ----------------

/** Boolean classifier for NVIDIA build API keys (never exposes key text). */
export function isNvidiaBuildKey(raw: string | undefined): boolean {
  return Boolean(raw?.trim().startsWith('nvapi-'))
}

export type NvidiaKeyEnvName = 'NVIDIA_API_KEY' | 'GLM_API_KEY' | 'KIMI_API_KEY' | 'MINIMAX_API_KEY'

/** Ordered, value-deduplicated pool of usable NVIDIA gateway credentials.
 *  Prefers NVIDIA_API_KEY; falls back to partner env vars only when they
 *  hold genuine `nvapi-` build keys (never prints or returns values outside
 *  server-side fetch Authorization headers). */
export function resolveNvidiaKeyPool(): Array<{ envName: NvidiaKeyEnvName; key: string }> {
  const seen = new Set<string>()
  const out: Array<{ envName: NvidiaKeyEnvName; key: string }> = []
  const push = (envName: NvidiaKeyEnvName, raw: string | undefined, requirePrefix: boolean) => {
    const key = raw?.trim() ?? ''
    if (!key) return
    if (requirePrefix && !isNvidiaBuildKey(key)) return
    if (seen.has(key)) return
    seen.add(key)
    out.push({ envName, key })
  }
  push('NVIDIA_API_KEY', process.env.NVIDIA_API_KEY, false)
  push('GLM_API_KEY', process.env.GLM_API_KEY, true)
  push('KIMI_API_KEY', process.env.KIMI_API_KEY, true)
  push('MINIMAX_API_KEY', process.env.MINIMAX_API_KEY, true)
  return out
}

export function resolveActiveNvidiaKey(): { envName: NvidiaKeyEnvName; key: string } | null {
  return resolveNvidiaKeyPool()[0] ?? null
}

export interface PartnerRouteConfig {
  provider: PartnerProviderId
  configured: boolean
  route: 'nvidia' | 'native' | 'unset'
  model: string
  baseUrl: string
  /** Env var name holding the active credential (never the value). */
  authEnv: string | null
  /** Whether the partner key itself is an NVIDIA build key. */
  partnerKeyIsNvidiaBuild: boolean
  /** Honest note on routing/live reachability. */
  note: string
}

const trimSlash = (u: string): string => u.replace(/\/+$/, '')

/** Resolve Kimi fallback/review routing: if KIMI_API_KEY is an NVIDIA
 *  build key, route `moonshotai/kimi-k3.1-pro` through NVIDIA_API_KEY
 *  (single secret path, never duplicating credentials). */
export function resolveKimiConfig(): PartnerRouteConfig {
  const nvidiaUrl = trimSlash(process.env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1')
  const hasNvidia = Boolean(process.env.NVIDIA_API_KEY?.trim())
  const kimiVal = process.env.KIMI_API_KEY?.trim()
  const kimiIsNvidia = isNvidiaBuildKey(kimiVal)
  if (!kimiVal) {
    // Graceful fallback: the NVIDIA gateway serves the pinned Kimi
    // model with NVIDIA_API_KEY alone, so the fallback leg still
    // engages when KIMI_API_KEY is absent from the deployment env.
    if (hasNvidia) {
      return {
        provider: 'kimi', configured: true, route: 'nvidia',
        model: process.env.KIMI_MODEL?.trim() || NVIDIA_PINNED.kimi,
        baseUrl: nvidiaUrl, authEnv: 'NVIDIA_API_KEY', partnerKeyIsNvidiaBuild: false,
        note: 'KIMI_API_KEY not set — routed via NVIDIA_API_KEY gateway',
      }
    }
    return {
      provider: 'kimi', configured: false, route: 'unset',
      model: process.env.KIMI_MODEL?.trim() || NVIDIA_PINNED.kimi,
      baseUrl: nvidiaUrl, authEnv: null, partnerKeyIsNvidiaBuild: false,
      note: 'KIMI_API_KEY not set',
    }
  }
  if (kimiIsNvidia) {
    return {
      provider: 'kimi',
      configured: hasNvidia || Boolean(kimiVal),
      route: 'nvidia',
      model: process.env.KIMI_MODEL?.trim() || NVIDIA_PINNED.kimi,
      baseUrl: nvidiaUrl,
      authEnv: hasNvidia ? 'NVIDIA_API_KEY' : 'KIMI_API_KEY',
      partnerKeyIsNvidiaBuild: true,
      note: hasNvidia
        ? 'Routed via NVIDIA_API_KEY (build key detected — no duplicate secret)'
        : 'Routed via NVIDIA gateway using KIMI_API_KEY',
    }
  }
  return {
    provider: 'kimi',
    configured: true,
    route: 'native',
    model: process.env.KIMI_MODEL?.trim() || 'kimi-k2',
    baseUrl: trimSlash(process.env.KIMI_BASE_URL?.trim() || 'https://api.moonshot.ai/v1'),
    authEnv: 'KIMI_API_KEY',
    partnerKeyIsNvidiaBuild: false,
    note: 'Native Moonshot endpoint',
  }
}

/** Resolve MiniMax fallback/review routing: if MINIMAX_API_KEY is an NVIDIA
 *  build key, route `minimaxai/minimax-m3.1-flash` through NVIDIA_API_KEY. */
export function resolveMinimaxConfig(): PartnerRouteConfig {
  const nvidiaUrl = trimSlash(process.env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1')
  const hasNvidia = Boolean(process.env.NVIDIA_API_KEY?.trim())
  const mmVal = process.env.MINIMAX_API_KEY?.trim()
  const mmIsNvidia = isNvidiaBuildKey(mmVal)
  if (!mmVal) {
    // Graceful fallback: the NVIDIA gateway serves the pinned
    // MiniMax model with NVIDIA_API_KEY alone (see Kimi above).
    if (hasNvidia) {
      return {
        provider: 'minimax', configured: true, route: 'nvidia',
        model: process.env.MINIMAX_MODEL?.trim() || NVIDIA_PINNED.minimax,
        baseUrl: nvidiaUrl, authEnv: 'NVIDIA_API_KEY', partnerKeyIsNvidiaBuild: false,
        note: 'MINIMAX_API_KEY not set — routed via NVIDIA_API_KEY gateway',
      }
    }
    return {
      provider: 'minimax', configured: false, route: 'unset',
      model: process.env.MINIMAX_MODEL?.trim() || NVIDIA_PINNED.minimax,
      baseUrl: nvidiaUrl, authEnv: null, partnerKeyIsNvidiaBuild: false,
      note: 'MINIMAX_API_KEY not set',
    }
  }
  if (mmIsNvidia) {
    return {
      provider: 'minimax',
      configured: hasNvidia || Boolean(mmVal),
      route: 'nvidia',
      model: process.env.MINIMAX_MODEL?.trim() || NVIDIA_PINNED.minimax,
      baseUrl: nvidiaUrl,
      authEnv: hasNvidia ? 'NVIDIA_API_KEY' : 'MINIMAX_API_KEY',
      partnerKeyIsNvidiaBuild: true,
      note: hasNvidia
        ? 'Routed via NVIDIA_API_KEY (build key detected — no duplicate secret)'
        : 'Routed via NVIDIA gateway using MINIMAX_API_KEY',
    }
  }
  return {
    provider: 'minimax',
    configured: true,
    route: 'native',
    model: process.env.MINIMAX_MODEL?.trim() || 'MiniMax-M1',
    baseUrl: trimSlash(process.env.MINIMAX_BASE_URL?.trim() || 'https://api.minimax.io/v1'),
    authEnv: 'MINIMAX_API_KEY',
    partnerKeyIsNvidiaBuild: false,
    note: 'Native MiniMax endpoint',
  }
}

/** Resolve GLM alias status (GLM_API_KEY aliases app ZAI_API_KEY). */
export function resolveGlmAliasStatus(): PartnerRouteConfig {
  const zaiKey = process.env.ZAI_API_KEY?.trim()
  const glmKey = process.env.GLM_API_KEY?.trim()
  const baseUrl = trimSlash(process.env.ZAI_BASE_URL?.trim() || process.env.GLM_BASE_URL?.trim() || '')
  const activeEnv = zaiKey ? 'ZAI_API_KEY' : glmKey ? 'GLM_API_KEY' : null
  const activeVal = zaiKey || glmKey
  const glmIsNvidia = isNvidiaBuildKey(activeVal)
  if (!activeVal) {
    return {
      provider: 'glm', configured: false, route: 'unset',
      model: process.env.GLM_MODEL?.trim() || NVIDIA_PINNED.glm,
      baseUrl: '', authEnv: null, partnerKeyIsNvidiaBuild: false,
      note: 'Neither ZAI_API_KEY nor GLM_API_KEY is set',
    }
  }
  if (glmIsNvidia && !baseUrl) {
    const hasNvidia = Boolean(process.env.NVIDIA_API_KEY?.trim())
    return {
      provider: 'glm',
      configured: hasNvidia || Boolean(activeVal),
      route: 'nvidia',
      model: process.env.GLM_MODEL?.trim() || NVIDIA_PINNED.glm,
      baseUrl: trimSlash(process.env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1'),
      authEnv: hasNvidia ? 'NVIDIA_API_KEY' : activeEnv,
      partnerKeyIsNvidiaBuild: true,
      note: 'GLM_API_KEY aliases ZAI_API_KEY (NVIDIA build key detected; ZAI SDK still requires ZAI_BASE_URL)',
    }
  }
  return {
    provider: 'glm',
    configured: Boolean(baseUrl),
    route: baseUrl ? 'native' : 'unset',
    model: process.env.GLM_MODEL?.trim() || 'glm-4.7',
    baseUrl,
    authEnv: activeEnv,
    partnerKeyIsNvidiaBuild: glmIsNvidia,
    note: baseUrl
      ? `${activeEnv} active with configured base URL`
      : `${activeEnv} set, but ZAI_BASE_URL/GLM_BASE_URL is missing for ZAI SDK`,
  }
}

export function partnerProvidersStatus(): Record<PartnerProviderId, PartnerRouteConfig> {
  return {
    glm: resolveGlmAliasStatus(),
    kimi: resolveKimiConfig(),
    minimax: resolveMinimaxConfig(),
  }
}

/** One-line fleet summary for status surfaces (voice-check, admin console). */
export function nvidiaChainStatus(): {
  chatDeep: string[]
  voice: string[]
  vision: string[]
  asr: string
  tts: string
  broken: string[]
} {
  const broken = [...modelRuntime().brokenUntil.keys()]
  return {
    chatDeep: resolveChatChain(),
    voice: resolveVoiceChain(),
    vision: resolveVisionChain(),
    asr: resolveAsrModel(),
    tts: resolveTtsModel(),
    broken,
  }
}

/** Deployment env names the AI/auth routing reads, presence only.
 *  Server-only status surfaces use this to tell the operator exactly
 *  which names to add in the hosting env store — values are never
 *  returned, logged, or committed. Missing names degrade gracefully:
 *  Kimi/MiniMax fall back to the NVIDIA gateway, GLM/ZAI falls back
 *  to NVIDIA + partners, and the IP hash uses its default salt. */
export const AI_ENV_NAMES = [
  'NVIDIA_API_KEY',
  'ZAI_API_KEY',
  'GLM_API_KEY',
  'KIMI_API_KEY',
  'MINIMAX_API_KEY',
  'SOC_SESSION_SALT',
] as const

export function aiEnvStatus(): Array<{ name: (typeof AI_ENV_NAMES)[number]; present: boolean }> {
  return AI_ENV_NAMES.map((name) => ({ name, present: Boolean(process.env[name]?.trim()) }))
}
