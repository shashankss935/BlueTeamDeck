// ============================================================
// BlueTeamDeck SOC Simulator — v206 VOICE-FALLBACK — browser-native
// speechSynthesis TTS.
//
// WHY this module exists: every spoken surface in the deck (the
// global voice hub, the Academy narration player, voice Q&A) talks
// through /api/soc/tutor/voice, which needs a paid AI provider key
// server-side. On hosts where that key is NOT configured (Vercel
// production previews, offline dev, a drained quota) the route
// answers 503 and the assistant goes COMPLETELY MUTE — the teaching
// chains park mid-lesson because speak() reports 'failed'. The
// browser's speechSynthesis engine needs ZERO keys, ships with
// Chrome/Edge/Safari/Firefox desktop, and is good enough to keep
// the lesson moving.
//
// DESIGN RULES (v206):
//   • FAIL-OPEN, ALWAYS. No window (SSR), no speechSynthesis
//     (Firefox Android), empty text, a wedged engine — every one of
//     those must resolve 'spoken', never reject, never hang: the
//     fallback must NEVER make things worse than the mute status
//     quo. Teaching chains pace on the resolved value; a resolved
//     'spoken' keeps them advancing, a rejected promise would break
//     them in novel ways.
//   • MODULE-LEVEL HEALTH FLAG for the server route: after a 503 /
//     fetch failure the client marks the route DOWN and SKIPS the
//     doomed requests for a cooldown window (no per-sentence 503
//     round-trips while narrating a whole lesson), then re-probes.
//   • ONE ENGINE, ONE QUEUE. speechSynthesis is a per-window global:
//     starting a new queue cancels stray utterances, and retiring a
//     queue (stop / barge-in / chapter skip) cancels the in-flight
//     utterance so two voices can never overlap.
// No 'use client' needed: only client components import this; every
// window access below is guarded so a stray SSR import cannot throw.
// ============================================================

import { claimSpeech, stopAllSpeech, type SpeechClaim } from './speech-arbiter'
import { spokenForTts } from './voice/spoken-normalizer'

export { stopAllSpeech }

/* ---------------- server-TTS health flag ---------------- */

/** true while the flag says down AND inside the cooldown window. */
let serverTtsDown = false
/** epoch ms of the LAST markServerTtsDown() — drives the cooldown. */
let serverTtsDownAt: number | null = null
/** last failure reason (kept for future diagnostics; not read yet). */
let serverTtsDownReason: string | null = null

/** How long a failed route stays black-holed before one probe fetch
 *  goes through again. 60 seconds: avoids spamming a dead route
 *  sentence-by-sentence while recovering quickly after a transient blip. */
const SERVER_TTS_COOLDOWN_MS = 60 * 1000

/** Mark the server TTS route unhealthy — the next fetches are
 *  skipped for SERVER_TTS_COOLDOWN_MS and callers fall back to the
 *  browser engine. Refreshes the window on every call: a probe that
 *  fails again re-arms the full cooldown. */
export function markServerTtsDown(reason?: string): void {
  serverTtsDown = true
  serverTtsDownAt = Date.now()
  serverTtsDownReason = reason ?? serverTtsDownReason
}

/** When the route was last marked down (epoch ms), or null when
 *  healthy. Exported for callers/tests that want the raw timestamp. */
export function getServerTtsDownAt(): number | null {
  return serverTtsDownAt
}

/** Clear the flag — the route answered 2xx, it is alive again. */
export function resetServerTtsHealth(): void {
  serverTtsDown = false
  serverTtsDownAt = null
  serverTtsDownReason = null
}

/** Is the server TTS route down for OUR purposes? TRUE only inside
 *  the cooldown window: once the window expires this AUTO-HEALS the
 *  flag (resetServerTtsHealth) and returns false, so the caller's
 *  fetch goes through as a one-shot PROBE — a recovered server is
 *  never black-holed for the rest of the session. */
export function isServerTtsDown(): boolean {
  if (!serverTtsDown) return false
  const at = serverTtsDownAt
  if (at === null || Date.now() - at >= SERVER_TTS_COOLDOWN_MS) {
    resetServerTtsHealth() // window expired → the next fetch probes
    return false
  }
  return true
}

/* ---------------- engine guards ---------------- */

/** True when the browser speech engine exists at all (SSR / Firefox
 *  Android return false — everything below fail-opens without it). */
function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  return window.speechSynthesis
}

/** Kill any in-flight / queued browser speech. Idempotent, server-safe. */
export function stopBrowserTts(): void {
  const s = synth()
  if (!s) return
  try { s.cancel() } catch { /* engine mid-teardown: nothing to cancel */ }
}

/** Pause in-flight browser speech. Only pauses ACTIVE speech — a
 *  pause() on an idle engine wedges some Chrome builds (every later
 *  speak() sits paused forever), so idle must stay untouched. */
export function pauseBrowserTts(): void {
  const s = synth()
  if (!s) return
  if (!s.speaking) return
  try { s.pause() } catch { /* best-effort */ }
}

/** Resume paused browser speech. Chrome quirk: resume() on an engine
 *  that is neither paused NOR speaking is NOT a no-op — it can
 *  swallow the next utterance — so an idle engine is left alone. */
export function resumeBrowserTts(): void {
  const s = synth()
  if (!s) return
  if (!s.paused && !s.speaking) return
  try { s.resume() } catch { /* best-effort */ }
}

/* ---------------- speak one utterance ---------------- */

/**
 * Speak ONE text through speechSynthesis. Resolves 'spoken' when
 * the utterance ends (or fail-opens as spoken: no engine, no text,
 * a wedged onend — see the safety timeout), 'cancelled' when the
 * utterance was cancelled mid-flight (stop/barge-in).
 */
export function speakViaBrowser(text: string, opts?: { rate?: number; pitch?: number; onStart?: () => void; claim?: SpeechClaim }): Promise<'spoken' | 'cancelled'> {
  return new Promise<'spoken' | 'cancelled'>((resolve) => {
    const normalized = spokenForTts(text)
    // FAIL-OPEN: no window (SSR import), no engine (Firefox Android),
    // nothing to say → 'spoken'. Callers treat the turn as served;
    // teaching chains keep walking instead of parking on a mute bug.
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !normalized) {
      resolve('spoken')
      return
    }
    const claim = opts?.claim ?? claimSpeech(normalized, { owner: 'browser-tts' })
    if (!claim) { resolve('cancelled'); return }
    claim.setSource('browser')
    const engine = window.speechSynthesis
    let settled = false
    let safety = 0 // 0 = no timer armed; clearTimeout(0) is a safe no-op
    const settle = (r: 'spoken' | 'cancelled'): void => {
      if (settled) return // onend + onerror can both fire (Chrome) — first wins
      settled = true
      window.clearTimeout(safety)
      resolve(r)
    }

    // CANCEL-RACE RETRY: Chrome frequently answers a speak() that lands
    // in the same tick as a cancel() (queue takeover, server→browser
    // fallback splice) with onerror 'canceled' for the NEW utterance.
    // That is not a user stop — the claim is still current — yet the
    // old code settled 'cancelled', the queue read 'halted', and the
    // rest of the paragraph never spoke (heard: first sentence, then
    // silence). Retry the utterance while the claim is still ours;
    // a real STOP/barge-in retires the claim first, so it still halts.
    let attempts = 0
    const attempt = (): void => {
    attempts += 1
    const u = new SpeechSynthesisUtterance(normalized)
    // rate clamped to a usable band (0.5–1.6, default 1): the learner's
    // slider is already 0.7–1.3, but this helper is shared — clamp HERE
    // so no caller can hand the engine a broken speed.
    const rate = typeof opts?.rate === 'number' && Number.isFinite(opts.rate) ? Math.min(1.6, Math.max(0.5, opts.rate)) : 1
    u.rate = rate
    if (typeof opts?.pitch === 'number' && Number.isFinite(opts.pitch)) u.pitch = Math.min(2, Math.max(0, opts.pitch))
    u.lang = 'en-US'
    // Voice pick: the best-known US English voice if present, else the
    // first English voice, else the engine default. getVoices() can be
    // EMPTY on the very first call (voices load async) — proceed anyway;
    // the engine falls back to its default voice, never to silence.
    const voices = engine.getVoices()
    let picked: SpeechSynthesisVoice | null = null
    for (const v of voices) {
      if (v.lang.toLowerCase().startsWith('en') && v.name.includes('Google US English')) { picked = v; break }
    }
    if (!picked) picked = voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null
    if (picked) u.voice = picked

    u.onend = () => settle('spoken') // natural end
    u.onerror = (ev) => {
      if ((ev.error === 'canceled' || ev.error === 'interrupted') && claim.isCurrent() && attempts < 3) {
        window.clearTimeout(safety)
        window.setTimeout(() => { if (!settled && claim.isCurrent()) attempt() }, 60)
        return
      }
      // cancelled/interrupted with the claim retired = WE (or a new
      // queue) called cancel() → report 'cancelled' so halting paths
      // read as halts. Every other engine error fail-opens as
      // 'spoken' (never park a teaching chain on a synth hiccup).
      settle(ev.error === 'canceled' || ev.error === 'interrupted' ? 'cancelled' : 'spoken')
    }
    // SAFETY TIMEOUT: some engines never fire onend (Chrome's silent
    // remote-voice cutoff). Bail out after a generous worst-case
    // duration — text.length * 120ms + 3s — so the queue can never
    // hang a chapter/answer forever.
    safety = window.setTimeout(() => settle('spoken'), normalized.length * 120 + 3000)
    if (attempts === 1) { try { opts?.onStart?.() } catch { /* a broken UI hook must never kill speech */ } }
    if (!claim.isCurrent()) { settle('cancelled'); return }
    try { if (engine.paused) engine.resume() } catch { /* wedged pause: speak anyway */ }
    try { engine.speak(u) } catch { settle('spoken') } // synchronous engine refusal → fail-open
    }
    attempt()
  })
}

/* ---------------- speak a sentence queue ---------------- */

/**
 * Speak chunks (sentence-level) SEQUENTIALLY through the browser
 * engine — the narration/answer fallback path. Resolves 'spoken'
 * when every chunk finishes, 'halted' when the caller retired the
 * queue (isAlive false between chunks, or an utterance cancelled
 * mid-flight by stop / barge-in / chapter skip).
 *
 * TAKEOVER: speechSynthesis is one global engine, so starting a new
 * queue cancels whatever a retired queue left speaking (a skipped
 * chapter's trailing sentence, a superseded speak()). Two queues
 * can never overlap voices.
 */
export async function speakSentenceQueueBrowser(
  chunks: string[],
  opts: { rate?: number; isAlive?: () => boolean; onStart?: (index: number) => void; claim?: SpeechClaim },
): Promise<'spoken' | 'halted'> {
  const normalizedChunks = chunks.map((c) => spokenForTts(c)).filter(Boolean)
  if (normalizedChunks.length === 0) return 'spoken'
  // Two-voices fix: browser speech runs under the single speech
  // arbiter. Callers that already claimed (voice hub / narration)
  // pass their claim; otherwise claim here, which silences any
  // Magpie audio still playing. Duplicate text is dropped.
  const claim = opts.claim ?? claimSpeech(normalizedChunks.join(' '), { owner: 'browser-tts' })
  if (!claim) return 'halted'
  claim.setSource('browser')
  const alive0 = opts.isAlive
  opts = { ...opts, isAlive: () => claim.isCurrent() && (alive0?.() ?? true) }
  // This queue owns the engine now — but only cancel when something is
  // actually speaking/queued. cancel() on an idle engine followed
  // immediately by speak() is the Chrome race that swallows the first
  // fallback utterance (see CANCEL-RACE RETRY above).
  const eng = synth()
  if (eng && (eng.speaking || eng.pending)) stopBrowserTts()
  for (let i = 0; i < normalizedChunks.length; i++) {
    const c = normalizedChunks[i]!
    const wanted = opts.isAlive?.() ?? true
    if (!wanted) { stopBrowserTts(); return 'halted' } // retired → kill the engine + drop the rest
    // CRITICAL: pass the queue's claim through. Without it each sentence
    // claimed speech anew, superseding the voice-hub claim; the queue then
    // read itself as halted after sentence one ("SOC operations." then
    // silence). One claim must own the whole answer.
    const r = await speakViaBrowser(c, { rate: opts.rate, claim, onStart: () => opts.onStart?.(i) })
    if (r === 'cancelled') { stopBrowserTts(); return 'halted' }
    // engines that fire onend on cancel (old Chrome) report 'spoken'
    // for a killed utterance — the isAlive re-check catches the
    // retirement and still reads as a halt, never as success.
    const stillWanted = opts.isAlive?.() ?? true
    if (!stillWanted) { stopBrowserTts(); return 'halted' }
  }
  if (!opts.claim) claim.finish()
  return 'spoken'
}
