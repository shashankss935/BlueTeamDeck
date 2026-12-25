// ============================================================
// src/lib/soc/nvidia-models.ts — v255 the NVIDIA model registry.
//
// WHY THIS EXISTS: through v253 the fleet was ONE model id per
// capability (NVIDIA_REASON_MODEL → one Nemotron). If that single
// upstream id 404s, rate-limits, or degrades, EVERY model feature
// fails together — the ladder can cross providers (Nemotron → ZAI)
// but never crosses MODELS within NVIDIA. The live gateway catalog
// (https://integrate.api.nvidia.com/v1/models — 33 ids, probed
// 2026-12-25) hosts FIVE Nemotron chat generations plus the
// Super-VL vision model; this registry turns each capability into
// an ORDERED CHAIN so a dead first rung falls to a live second.
//
// CHAIN RULES (probed from the live catalog, not guessed):
//   • chat deep   — nemotron-3-ultra-550b-a55b (best reasoning)
//   • chat fast   — nemotron-3.5-lightning-30b-a3b (spoken turns)
//   • chat tiny   — nemotron-3.5-decision-8b (last-ditch answers)
//   • voice chat  — lightning-30b first (spoken-turn latency budget
//                   is 12 s in ai.ts; ultra-550b can blow it),
//                   ultra second, decision-8b third
//   • vision      — nemotron-3.5-super-vl-120b-a12b (the only
//                   hosted VL model in the catalog)
//   • asr / tts   — Parakeet CTC / Magpie multilingual stay PINNED:
//                   audio endpoints do not list in /v1/models and
//                   no alternative hosted ids are probed live.
//
// ENV CONTRACT (all optional; precedence per rung):
//   NVIDIA_REASON_MODEL / NVIDIA_REASONING_MODEL — single id: the
//       CHAIN HEAD for chat-deep (legacy vars kept first so an
//       existing Vercel config keeps working unchanged).
//   NVIDIA_VOICE_MODEL — chain head for voice chat.
//   NVIDIA_VISION_MODEL — chain head for vision.
//   NVIDIA_ASR_MODEL / NVIDIA_TTS_MODEL — pinned single ids
//       (audio has no chain — see above).
//   NEW v255: NVIDIA_CHAT_CHAIN / NVIDIA_VOICE_CHAIN — full chain
//       override as a comma-separated list ("a,b,c"); replaces the
//       built-in tail when set. Blank entries are skipped.
//
// BROKEN-RUNG MARKING (the ai-model.ts v203 pattern, ported):
//   a HARD model error (404/403/unknown-id — the gateway's "model
//   not found or no permission" class) marks the id broken
//   in-process for one hour; resolveXxxChain() drops broken ids
//   from the tail. Quota/timeout/network errors NEVER mark broken
//   (a busy model is not a dead model). Tests reset via
//   __resetNvidiaModelStateForTests().
//
// Pure module: env reads + maps only, no fetch, no client code.
// ============================================================

export type NvidiaChainKind = 'chat-deep' | 'voice' | 'vision'

/** The live-gateway pinned ids (see header). Exported for tests and
 *  the fleet-check route's default-probe list. */
export const NVIDIA_PINNED = {
  chatDeep: ['nvidia/nemotron-3-ultra-550b-a55b', 'nvidia/nemotron-3.5-lightning-30b-a3b', 'nvidia/nemotron-3.5-decision-8b'],
  voice: ['nvidia/nemotron-3.5-lightning-30b-a3b', 'nvidia/nemotron-3.5-decision-8b', 'nvidia/nemotron-3-ultra-550b-a55b'],
  vision: ['nvidia/nemotron-3.5-super-vl-120b-a12b'],
  asr: 'nvidia/parakeet-ctc-1.1b-asr',
  tts: 'nvidia/magpie-tts-multilingual',
} as const

/** A catalog listing — what /v1/models returns, filtered to ids this
 *  registry actually uses (fleet-check default probe set). */
export const NVIDIA_FLEET_PROBE_IDS = [
  ...NVIDIA_PINNED.chatDeep,
  ...NVIDIA_PINNED.voice.filter((id) => !NVIDIA_PINNED.chatDeep.includes(id as never)),
  ...NVIDIA_PINNED.vision,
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
  // The gateway's hard-failure vocabulary: unknown/unavailable id,
  // no permission, not found. A quota/timeout/parse failure must
  // NOT retire a model — those are transient by definition.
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

/** Resolve the chat-deep chain: legacy single-id env heads first,
 *  then the pinned tail, env-chain override when set, broken rungs
 *  dropped, de-duplicated in order. */
export function resolveChatChain(): string[] {
  const head = process.env.NVIDIA_REASON_MODEL?.trim() || process.env.NVIDIA_REASONING_MODEL?.trim() || ''
  const override = parseList(process.env.NVIDIA_CHAT_CHAIN)
  const raw = override.length ? override : head ? [head, ...NVIDIA_PINNED.chatDeep.slice(1)] : [...NVIDIA_PINNED.chatDeep]
  return dedupeLive(raw)
}

/** Resolve the voice-chat chain (spoken-turn latency tier first). */
export function resolveVoiceChain(): string[] {
  const head = process.env.NVIDIA_VOICE_MODEL?.trim() || ''
  const override = parseList(process.env.NVIDIA_VOICE_CHAIN)
  const raw = override.length ? override : head ? [head, ...NVIDIA_PINNED.voice.filter((id) => id !== head)] : [...NVIDIA_PINNED.voice]
  return dedupeLive(raw)
}

/** Resolve the vision chain (single hosted VL id today). */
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

/** One-line fleet summary for status surfaces (voice-check,
 *  admin console): the resolved chains with the broken state
 *  annotated, WITHOUT spending any upstream call. */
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
