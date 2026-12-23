// ============================================================
// CyberRange SOC — v46 Interview Room: SPEECH-TEXT shaping for
// the interviewer's voice. Pure, dependency-free, client-safe
// (no Node APIs) — imported by the TTS route and testable
// directly.
//
// WHY A MODULE: the v38 "Siri/Alexa" pass fixed pronunciation
// inside the voice route, but delivery was still one flat
// pattern for every line kind: same speed, same inter-chunk
// pause, dashes read literally. A human panelist does not
// speak that way — acknowledgements are quick interjections,
// round transitions are deliberate, sentences breathe at
// different lengths. This module turns TEXT into speakable
// text and DELIVERY parameters, deterministically (the TTS
// cache stays hit-consistent: same input → same audio).
// ============================================================

/** What kind of line the interviewer is speaking — drives pace. */
export type SpeechKind = 'question' | 'ack' | 'bridge'

const KINDS: SpeechKind[] = ['question', 'ack', 'bridge']

export function isSpeechKind(v: unknown): v is SpeechKind {
  return typeof v === 'string' && (KINDS as string[]).includes(v)
}

/** Relative pace per line kind, multiplied into the persona's base speed:
 *  - ack lines ("Good — that is how I would want it handled") are short
 *    conversational interjections; humans deliver them a touch faster;
 *  - round bridges close one chapter and open the next — deliberately
 *    slower, the way a chairperson changes agenda items;
 *  - questions carry the persona's own measured pace untouched. */
const KIND_FACTOR: Record<SpeechKind, number> = {
  question: 1.0,
  ack: 1.06,
  bridge: 0.96,
}

export function kindFactor(kind: SpeechKind): number {
  return KIND_FACTOR[kind] ?? 1
}

/** Final TTS speed for a line: persona base × kind factor, clamped to the
 *  engine's sane range so an extreme persona speed can never push the
 *  delivery into chipmunk/slow-motion territory. */
export function speechSpeed(kind: SpeechKind, personaSpeed: number): number {
  const base = Number.isFinite(personaSpeed) && personaSpeed > 0 ? personaSpeed : 1
  return Math.round(Math.max(0.75, Math.min(1.35, base * kindFactor(kind))) * 100) / 100
}

/* ---------------- text → speakable text ---------------- */

/** Rewrite text so the TTS engine pronounces it correctly and smoothly.
 *  Ordered, case-aware, conservative: only tokens that measurably break
 *  pronunciation or cadence get rewritten. v46 adds the punctuation the
 *  AI panel actually produces — em-dashes read as a stuck syllable and
 *  markdown emphasis ships into the voice as stray characters. */
export function speakable(text: string): string {
  let t = text
  // em/en dashes → a spoken clause break (the engine stumbles on "—")
  t = t.replace(/\s*[—–]\s*/g, ', ')
  // ellipsis → the same clause break (never "dot dot dot")
  t = t.replace(/\s*(\.{3}|…)\s*/g, ', ')
  // markdown emphasis the chat-format LLM lines occasionally carry
  t = t.replace(/[*_`]+/g, '')
  // the ATT&CK framework — the raw ampersand garbles the whole name
  t = t.replace(/ATT&CK/gi, 'ATT and CK')
  // remaining bare ampersands read as "and" (e.g. "R&D", "S&P")
  t = t.replace(/ & /g, ' and ').replace(/&/g, ' and ')
  // arrows and comparison symbols appear in prompt copy
  t = t.replace(/→/g, ' to ').replace(/<->/g, ' to ').replace(/=>/g, ' to ')
  // percentages and hashes
  t = t.replace(/(\d)\s*%/g, '$1 percent')
  t = t.replace(/#/g, ' number ')
  // latin abbreviations the engine reads letter-by-letter or skips
  t = t.replace(/\be\.g\.,?/gi, 'for example,')
  t = t.replace(/\bi\.e\.,?/gi, 'that is,')
  t = t.replace(/\betc\./gi, 'et cetera')
  t = t.replace(/\bvs\.?\b/gi, 'versus')
  // C2 (command and control) spoken naturally
  t = t.replace(/\bC2\b/g, 'C-two')
  // v141 — DNS is spelled, not read as a word ("dee en ess")
  t = t.replace(/\bDNS\b/g, 'D N S')
  // v141 — money reads the way people say it: "$500" → "500 dollars",
  // "$1.2 k" → "1.2 thousand dollars", "$1,250,000" → "1,250,000 dollars".
  // The bare digits/commas stay (engines read those naturally); only the
  // unit is spoken aloud, and the symbol is dropped.
  t = t.replace(/\$(\d[\d.,]*\s*)k\b/gi, '$1thousand dollars')
  t = t.replace(/\$(\d[\d.,]*)/g, '$1 dollars')
  // v141 — newline-separated fragments get a breath: collapse the newline
  // into a period so the engine breaks there (not mid-fragment).
  t = t.replace(/([\w)"'\]]+)\s*\n\s*/g, '$1. ')
  // v141 — "e.g."-style abbreviations done; collapse whitespace the
  // rewrites may have produced
  return t.replace(/[ \t]+/g, ' ').trim()
}

/* ---------------- delivery: pauses ---------------- */

/** Inter-chunk pause from the PREVIOUS chunk's final punctuation. Sentence
 *  ends breathe longest; clause punctuation takes a half breath; anything
 *  else (the engine's own sentence split missed a terminator) gets the
 *  neutral beat. Humans do not pause a fixed 260 ms between sentences —
 *  the punctuation decides. */
export function speechPauseMs(prevChunk: string): number {
  const t = (prevChunk ?? '').trimEnd()
  if (!t) return 260
  const last = t[t.length - 1]!
  if ('.!?'.includes(last)) return 300
  if (',;:'.includes(last)) return 200
  return 260
}

/** Deterministic per-gap jitter (±40 ms) keyed on the chunk text. A fixed
 *  pause between every synthesized part is the metronome tell of a machine;
 *  a hash-seeded wobble sounds like breathing. Deterministic so the TTS
 *  cache stays hit-consistent for repeated lines. */
export function pauseJitterMs(seed: string): number {
  let h = 0
  const s = seed ?? ''
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return (Math.abs(h) % 81) - 40 // -40..+40
}

/** The pause actually used between `prev` and the next part. */
export function gapPauseMs(prevChunk: string): number {
  return Math.max(120, speechPauseMs(prevChunk) + pauseJitterMs(prevChunk))
}

/** Tail silence after the final part — without it the last word clips
 *  against the audio element's end (the v38 lead-in fixed starts; this
 *  fixes ends). */
export const TAIL_MS = 140
