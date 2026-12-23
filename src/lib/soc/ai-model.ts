// ============================================================
// BlueTeamDeck SOC Simulator — v203: the model selection layer.
//
// Every chat call in the platform went to the SDK's DEFAULT model
// with no model field until v147; the SDK passes `model` straight
// through the request body when set, so a per-tier choice was
// always available. v147 centralized it:
//
//   • SOC_AI_MODEL env var wins over everything (ops override;
//     the special value `none` opts out and restores the SDK
//     default exactly)
//   • per-CALL-TIER defaults: the teaching calls (professor
//     lectures, tutor answers, interview grading) get the top
//     reasoning model, bulk/tagging calls keep the fast tier
//     (cost + latency discipline unchanged);
//
// v148 — the model field is carried to the VOICE channels too
// (verified against the live gateway 2026-11-30): chat, TTS and
// ASR bodies all accept `model`, and the TTS ids below route to
// measurably different engines.
//
// v201 — ids re-probed against the LIVE gateway (2026-12-13):
// glm-4.6 / 4.5-air / 4-voice / 4-asr / 4.7 / 5.3 ALL accepted.
//
// v203 (this file) — the model UPGRADE release:
//   • teach tier moves to glm-5.3 — the newest generation, re-
//     probed live 2026-12-18 (scripts/probe-ai-models.ts). v201
//     deliberately kept 5.3 off the ladder for latency discipline;
//     the live 8-token probes now return promptly and the new
//     BROKEN-SET ladder below guards every call: a HARD model
//     error (unknown id / no permission) marks the id broken
//     in-process and the next call silently degrades to the SDK
//     default — the v147 "nothing new can break" promise, kept.
//   • 429/quota/timeout text NEVER marks an id broken — quota is
//     not model health.
//   • chatModelSource() + the registry back the v203 voice-check
//     route (Open-Skydive-style connection test) so the UI can
//     show WHICH model is serving every call.
//
// Server-only (used by ai.ts + routes). Pure env reads + one
// globalThis broken-set — no network.
// ============================================================

/** The model tier a call belongs to. */
export type ModelTier = 'teach' | 'fast'

/** v148: the VOICE-channel model ids. Kept separate from the
 *  chat tiers because they select AUDIO engines, not reasoning
 *  models. */
export const VOICE_MODEL = {
  tts: 'glm-4-voice',
  asr: 'glm-4-asr',
} as const

/** v203 chat-tier ids — probe-verified live 2026-12-18. */
const TIER_MODEL: Record<ModelTier, string> = {
  // v203 upgrade: the newest generation now serves every teaching
  // call (was glm-4.7 in v201). A hard gateway rejection auto-degrades
  // to the SDK default via the broken set — see noteChatModelResult.
  teach: 'glm-5.3',
  // unchanged — cheap bulk/tagging tier
  fast: 'glm-4.5-air',
}

/** The env var an operator uses to pin (or `none`-out) every model. */
export const AI_MODEL_ENV = 'SOC_AI_MODEL'

/** v203: the display registry — what the voice-check route reports.
 *  Newest first; the head is the teach-tier flagship. */
export interface AiModelSpec { id: string; label: string; note: string }

export const AI_MODEL_REGISTRY: readonly AiModelSpec[] = [
  { id: 'glm-5.3', label: 'GLM-5.3', note: 'newest generation — the teach tier for every learning call (probe-verified 2026-12-18)' },
  { id: 'glm-4.7', label: 'GLM-4.7', note: 'v201 flagship — the teach tier before the v203 upgrade' },
  { id: 'glm-4.6', label: 'GLM-4.6', note: 'stable flagship line' },
  { id: 'glm-4.5-air', label: 'GLM-4.5 Air', note: 'the fast tier — bulk/tagging calls (cost + latency discipline)' },
  { id: 'glm-4-voice', label: 'GLM-4 Voice', note: 'the TTS voice-channel engine (v148)' },
  { id: 'glm-4-asr', label: 'GLM-4 ASR', note: 'the ASR voice-channel engine (v148)' },
]

/** The teach-tier flagship — registry head. */
export const AI_DEFAULT_MODEL = TIER_MODEL.teach

/* ---------------- v203 broken-set (the adaptive ladder) ---------------- */

interface AiModelState {
  /** ids that answered with a HARD model error this process */
  broken: Set<string>
}

const g = globalThis as unknown as { __socAiModel?: AiModelState }

function state(): AiModelState {
  if (!g.__socAiModel) g.__socAiModel = { broken: new Set<string>() }
  return g.__socAiModel
}

/** Hard-error heuristics: unknown/invalid/unauthorized MODEL problems.
 * 429 / rate / quota / timeout text is deliberately NOT hard — those
 * mean the model is fine but the bucket is empty. */
export function isHardModelError(message: string): boolean {
  const m = (message ?? '').toLowerCase()
  if (/429|rate|quota|too many|timeout/.test(m)) return false
  return /model|not found|invalid|not exist|permission|unauthor/.test(m)
}

/**
 * Report the outcome of a call made with `id`. ok clears the broken
 * mark; a hard model error sets it, and the next modelFor/voiceModelFor
 * resolves to '' (the SDK default) until the process restarts.
 */
export function noteChatModelResult(id: string, ok: boolean, errorMessage = ''): void {
  if (!id) return
  if (ok) {
    state().broken.delete(id)
    return
  }
  if (isHardModelError(errorMessage)) state().broken.add(id)
}

/** Tests: wipe the in-process broken set. */
export function resetAiModelForTest(): void {
  g.__socAiModel = { broken: new Set<string>() }
}

/* ---------------- tier resolution ---------------- */

/** Resolve the model id for a chat-tier call. Empty string → let the
 *  SDK use its default (the pre-v147 behavior) — used by tests, by
 *  SOC_AI_MODEL=none, and automatically by the broken-set ladder. */
export function modelFor(tier: ModelTier): string {
  const envModel = process.env[AI_MODEL_ENV]?.trim()
  if (envModel === 'none') return ''
  // v203 ladder: the env pin first, then the tier default; a broken id
  // (hard gateway rejection) falls through to the next rung, and ''
  // (the always-safe SDK default) only when every rung is broken
  for (const want of [envModel, TIER_MODEL[tier]]) {
    if (want && !state().broken.has(want)) return want
  }
  return ''
}

/** v148: resolve the model id for a VOICE channel call. The same
 *  SOC_AI_MODEL override applies; the broken-set ladder guards it. */
export function voiceModelFor(channel: keyof typeof VOICE_MODEL): string {
  const envModel = process.env[AI_MODEL_ENV]?.trim()
  if (envModel === 'none') return ''
  for (const want of [envModel, VOICE_MODEL[channel]]) {
    if (want && !state().broken.has(want)) return want
  }
  return ''
}

/** Attach the model field to a chat-completions body (the SDK passes
 *  it through). '' → omitted entirely (default model, pre-v147). */
export function withModel(body: Record<string, unknown>, tier: ModelTier): Record<string, unknown> {
  const model = modelFor(tier)
  if (!model) return body
  return { ...body, model }
}

/** v148: attach the model field to a TTS/ASR body. Same shape as
 *  withModel — '' omits the field so the SDK's default engine serves
 *  the call. */
export function withVoiceModel<T extends Record<string, unknown>>(body: T, channel: keyof typeof VOICE_MODEL): T {
  const model = voiceModelFor(channel)
  if (!model) return body
  return { ...body, model } as T
}

/* ---------------- v203 helpers: simple spread + UI ---------------- */

/** The flagship (teach-tier) model id for display routes, or '' when
 *  the ladder fell back to the SDK default. */
export function resolveChatModelId(): string {
  return modelFor('teach')
}

/** Spread into a chat-completions body for a TEACH-tier call site
 *  that does not need the full withModel shape:
 *   const completion = await zai.chat.completions.create({
 *     ...chatModelBody(),
 *     messages: [...], thinking: { type: 'disabled' },
 *   }) */
export function chatModelBody(): { model: string } | Record<string, never> {
  const model = modelFor('teach')
  return model ? { model } : {}
}

/** Which rung of the ladder is serving — the voice-check UI chip. */
export function chatModelSource(): 'env' | 'registry-default' | 'sdk-default' {
  const envModel = process.env[AI_MODEL_ENV]?.trim()
  if (envModel && envModel !== 'none' && !state().broken.has(envModel)) return 'env'
  const id = TIER_MODEL.teach
  if (!state().broken.has(id)) return 'registry-default'
  return 'sdk-default'
}
