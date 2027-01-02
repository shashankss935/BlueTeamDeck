// ============================================================
// BlueTeamDeck — single speech arbiter (two-voices fix).
//
// Every spoken surface (voice hub, Academy narration, voice Q&A,
// interview assistant via the hub, lecture/walkthrough chains)
// must claim speech here before making sound. One claim is active
// at a time app-wide: claiming cancels the previous claim's audio
// element, speechSynthesis queue and pending TTS fetch, so Magpie
// audio and browser speech can never talk over each other, and a
// late TTS blob for a superseded utterance is discarded instead
// of playing over the fallback that already spoke.
// Client-safe: all window access is guarded; unit-testable.
// ============================================================

export type SpeechSource = 'magpie' | 'browser' | 'pending'

export interface SpeechSnapshot {
  id: number | null
  text: string | null
  source: SpeechSource | null
  owner: string | null
}

export interface SpeechClaim {
  id: number
  isCurrent: () => boolean
  setSource: (s: SpeechSource) => void
  registerAudio: (el: { pause: () => void; src?: string } | null) => void
  registerAbort: (ctrl: { abort: () => void } | null) => void
  finish: () => void
}

interface Active {
  id: number
  key: string
  text: string
  owner: string
  source: SpeechSource
  audio: { pause: () => void; src?: string } | null
  aborts: Set<{ abort: () => void }>
  onSuperseded: (() => void) | null
}

let seq = 0
let active: Active | null = null
let lastKey = ''
let lastAt = 0
let lastId = 0
const listeners = new Set<() => void>()
let snapshot: SpeechSnapshot = { id: null, text: null, source: null, owner: null }

function emit(): void {
  snapshot = active
    ? { id: active.id, text: active.text, source: active.source, owner: active.owner }
    : { id: null, text: null, source: null, owner: null }
  for (const fn of [...listeners]) { try { fn() } catch { /* listener bug must not kill speech */ } }
}

export function getSpeechSnapshot(): SpeechSnapshot { return snapshot }
export function subscribeSpeech(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function cancelSynth(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  } catch { /* engine mid-teardown */ }
}

function silence(a: Active, notify: boolean): void {
  for (const c of a.aborts) { try { c.abort() } catch { /* already aborted */ } }
  a.aborts.clear()
  if (a.audio) {
    try { a.audio.pause() } catch { /* noop */ }
    try { a.audio.src = '' } catch { /* read-only in tests */ }
    a.audio = null
  }
  cancelSynth()
  if (notify && a.onSuperseded) { try { a.onSuperseded() } catch { /* noop */ } }
}

/** Stop ALL speech app-wide: audio element, speechSynthesis and
 *  pending TTS fetches. Stop button / "stop" / barge-in / close. */
export function stopAllSpeech(): void {
  const a = active
  active = null
  lastKey = ''
  lastAt = 0
  lastId = 0
  seq += 1 // any late blob/utterance for old ids is now stale
  if (a) silence(a, true)
  else cancelSynth()
  emit()
}

export function isSpeechCurrent(id: number): boolean {
  return active?.id === id
}

/** Late-audio guard: true when this claim was superseded/stopped
 *  (e.g. browser fallback already spoke) — discard the blob. */
export function shouldDiscardLateAudio(id: number): boolean {
  return !isSpeechCurrent(id)
}

const normalize = (t: string): string => t.toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Claim the single voice. Returns null for a duplicate utterance
 * (same normalized text claimed again within the dedupe window —
 * two components speaking the same answer). Claiming silences the
 * previous claim first. `force` (explicit repeat) bypasses the
 * long dedupe but still dedupes rapid double-invocation.
 */
export function claimSpeech(
  text: string,
  opts?: { owner?: string; force?: boolean; dedupeMs?: number; onSuperseded?: () => void; now?: number },
): SpeechClaim | null {
  const key = normalize(text)
  if (!key) return null
  const now = opts?.now ?? Date.now()
  const windowMs = opts?.dedupeMs ?? (opts?.force ? 800 : 2500)
  if (key === lastKey && now - lastAt < windowMs && lastId !== 0) return null
  const prev = active
  active = null
  if (prev) silence(prev, true)
  else cancelSynth()
  const id = ++seq
  const mine: Active = {
    id, key, text, owner: opts?.owner ?? 'voice', source: 'pending',
    audio: null, aborts: new Set(), onSuperseded: opts?.onSuperseded ?? null,
  }
  active = mine
  lastKey = key; lastAt = now; lastId = id
  emit()
  return {
    id,
    isCurrent: () => active?.id === id,
    setSource: (s) => { if (active?.id === id) { mine.source = s; emit() } },
    registerAudio: (el) => { if (active?.id === id) mine.audio = el },
    registerAbort: (ctrl) => { if (active?.id === id && ctrl) mine.aborts.add(ctrl) },
    finish: () => { if (active?.id === id) { active = null; emit() } },
  }
}

/** Pause/resume the one active voice (narration player controls). */
export function pauseSpeech(): void {
  if (active?.audio) { try { active.audio.pause() } catch { /* noop */ } }
  try {
    const s = typeof window !== 'undefined' ? window.speechSynthesis : null
    if (s?.speaking) s.pause()
  } catch { /* noop */ }
}
export function resumeSpeech(): void {
  const el = active?.audio as { play?: () => Promise<void> } | null
  if (el?.play && active?.source === 'magpie') { void el.play().catch(() => { /* noop */ }) }
  try {
    const s = typeof window !== 'undefined' ? window.speechSynthesis : null
    if (s && (s.paused || s.speaking)) s.resume()
  } catch { /* noop */ }
}

/** Test reset. */
export function __resetSpeechArbiterForTests(): void {
  active = null; seq = 0; lastKey = ''; lastAt = 0; lastId = 0
  snapshot = { id: null, text: null, source: null, owner: null }
  listeners.clear()
}
