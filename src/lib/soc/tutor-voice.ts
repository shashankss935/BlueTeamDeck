// ============================================================
// BlueTeamDeck SOC Simulator — v129 VOICE TUTOR (pure helpers, no Node/next
// imports — same client-safe discipline as interview-wav.ts).
//
// The user's ask: teach the ENTIRE curriculum through voice —
// course narration mode ("just course mode": the lesson speaks
// itself, chapter by chapter) in both the ACADEMY Lesson Studio
// and the TRAINING LAB scenario briefs, plus a voice Q&A mode:
// the analyst SPEAKS a question (basics of networking, how to
// investigate an alert in depth, anything SOC/cybersecurity) and
// an advanced model answers — in speech.
//
// ALL the hard parts are already production-tuned by the
// interview room (v38–v46) and are REUSED, not rebuilt:
//   • speakable()        — technical-token pronunciation fixes
//   • splitTtsChunks()   — sentence-boundary chunking ≤ 950 chars
//   • concatWavs()       — natural inter-part pauses + loudness norm
//   • the asrQuota* funnel — one measured, 429-cooling cadence for
//                            every ASR call in the process
// This module only owns what is NEW: the tutor's voice pick,
// delivery kinds + pacing, and the narration-text builders that
// turn a lesson (or a scenario brief) into speakable chapters.
// The HTTP routes live in src/app/api/soc/tutor/{voice,ask}/route.ts.
// ============================================================

import { speakable, gapPauseMs, TAIL_MS, type SpeechKind } from '@/lib/soc/interview-speech'
import type { TrackLesson, TrackSection } from '@/lib/soc/academy-types'

/**
 * The tutor voice — kazi: measured and deliberate (F0 ≈ 214 Hz,
 * 133 wpm — measured in scripts/measure-tts.ts / measure-pitch.ts).
 * A teaching cadence: slower than the interview panel, no persona
 * theatrics — the patient senior analyst walking you through it.
 * Speed nudged below the panel's question delivery.
 */
export const TUTOR_VOICE = 'kazi' as const

/* ================= v137 VOICE SETTINGS ================= */
//
// The user's ask: the assistant should FEEL human — adjustable talking
// speed, an accent/persona pick — and those preferences must persist.
//
// VOICE_PRESETS are the five SDK voices measured in measure-tts.ts /
// measure-pitch.ts (NOT guessed): each has a real pitch/wpm character,
// documented below. SPEED_FLOOR/SPEED_CAP clamp the learner's slider;
// kind-based pacing (lecture vs ack) still applies as a MULTIPLIER on
// the learner's base speed so "human feel" survives every delivery kind.
//
// Settings live in localStorage under one key; the module is pure +
// synchronous so the voice-hub, the narration player and tests all
// read the same source with zero React state plumbing.

export interface VoicePreset {
  /** SDK voice id */
  id: string
  /** display name */
  label: string
  /** one-line character description (shown in the picker) */
  character: string
}

/** The five measured tutor voices — pitch/wpm from the measurement runs. */
export const VOICE_PRESETS: VoicePreset[] = [
  { id: 'kazi', label: 'Kazi', character: 'Measured & warm — the patient senior analyst. 214 Hz, 133 wpm.' },
  { id: 'tongtong', label: 'Tongtong', character: 'Bright & crisp — quick, friendly coach energy. 224 Hz, 148 wpm.' },
  { id: 'chuichui', label: 'Chuichui', character: 'Clear & lively — the crisp team-lead briefing voice. 232 Hz, 155 wpm.' },
  { id: 'xiaochen', label: 'Xiaochen', character: 'Low & steady — calm male register, the night-shift mentor. 127 Hz, 141 wpm.' },
  { id: 'jam', label: 'Jam', character: 'Relaxed narrator — soft-spoken audiobook tone. 208 Hz, 129 wpm.' },
]

/** learner's speed slider bounds (SDK accepts ~0.6–1.5; we keep a
 *  usable band and clamp anything outside it). */
export const SPEED_FLOOR = 0.7
export const SPEED_CAP = 1.3

/* ================= v160 ACCENT / RECOGNITION PROFILE ================= */
//
// The user's ask (Priority 1): the assistant must UNDERSTAND Indian
// English — South Indian, North Indian, mixed-with-technical, fast,
// slow, any fluency — plus British/American/Australian and other
// international accents. Speech recognition robustness comes from
// the ENGINE's language/accent model, not from classifying the user's
// region: we set the recognition LOCALE (the accent model the engine
// loads) and let the existing repairAsrUtterance() layer handle the
// rest (fishing→phishing, Alexis→analysis, etc.).
//
// RECOGNITION_ACCENTS is the picker: en-IN is the DEFAULT (the user's
// explicit ask: "optimized for Indian English speakers"); en-GB and
// en-US for the other big families; en-AU and en-CA ride along free
// (same engine, different accent models). The browser SpeechRecognition
// API and the server ASR call both read this one source of truth.
// Recognition confidence stays the engine's own score — when it is low
// the assistant already asks a short clarification instead of guessing
// (that behavior ships in the router; no invented confidence math).

export interface RecognitionAccent {
  /** BCP-47 locale — the accent model the recognizer loads */
  lang: string
  /** display name */
  label: string
  /** one-line character for the picker */
  hint: string
}

/** The recognition-accent picker — default en-IN per the user's ask. */
export const RECOGNITION_ACCENTS: RecognitionAccent[] = [
  { lang: 'en-IN', label: 'Indian English', hint: 'Tuned for Indian-accented English — South and North Indian patterns, technical vocabulary, any fluency.' },
  { lang: 'en-GB', label: 'British English', hint: 'UK and European English accents.' },
  { lang: 'en-US', label: 'American English', hint: 'US and Canadian English accents.' },
  { lang: 'en-AU', label: 'Australian English', hint: 'Australian and New Zealand English accents.' },
  { lang: 'en-CA', label: 'Canadian English', hint: 'Canadian English accents.' },
]

export const DEFAULT_RECOGNITION_LANG = 'en-IN'

/** Clamp an unknown value to a real accent locale (route/setting guard). */
export function clampRecognitionLang(v: unknown): string {
  const s = typeof v === 'string' ? v : ''
  return RECOGNITION_ACCENTS.some((a) => a.lang === s) ? s : DEFAULT_RECOGNITION_LANG
}

export interface VoiceSettings {
  /** chosen preset id — always one of VOICE_PRESETS */
  voice: string
  /** learner's base speed, clamped to [SPEED_FLOOR, SPEED_CAP] */
  speed: number
  /** v160: recognition locale — which accent model the STT engine loads.
   *  Persisted with the other settings so the accent survives reloads. */
  recognitionLang: string
}

const SETTINGS_KEY = 'soc.voice.settings'

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = { voice: 'kazi', speed: 1.0, recognitionLang: DEFAULT_RECOGNITION_LANG }

function clampSpeed(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return DEFAULT_VOICE_SETTINGS.speed
  return Math.min(SPEED_CAP, Math.max(SPEED_FLOOR, Math.round(n * 100) / 100))
}

/** Read the persisted settings (localStorage; SSR-safe: defaults when
 *  window/localStorage are unavailable). Invalid values fall back field
 *  by field — a corrupt row can never brick the voice. */
export function readVoiceSettings(): VoiceSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_VOICE_SETTINGS }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_VOICE_SETTINGS }
    const j = JSON.parse(raw) as Partial<VoiceSettings>
    const voice = VOICE_PRESETS.some((p) => p.id === j.voice) ? j.voice! : DEFAULT_VOICE_SETTINGS.voice
    return { voice, speed: clampSpeed(j.speed), recognitionLang: clampRecognitionLang(j.recognitionLang) }
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS }
  }
}

/** Persist (best-effort — private mode etc. never throws upward). */
export function writeVoiceSettings(s: VoiceSettings): VoiceSettings {
  const clean: VoiceSettings = {
    voice: VOICE_PRESETS.some((p) => p.id === s.voice) ? s.voice : DEFAULT_VOICE_SETTINGS.voice,
    speed: clampSpeed(s.speed),
    recognitionLang: clampRecognitionLang(s.recognitionLang),
  }
  try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean)) } catch { /* best-effort */ }
  return clean
}

/** Clamp an arbitrary speed to the usable band (route-side guard).
 *  Missing/invalid → the default base speed (never the floor: a dropped
 *  field must not silently slow the tutor to a crawl). */
export function clampTtsSpeed(v: unknown): number {
  if (v == null || (typeof v !== 'number' && Number.isNaN(Number(v)))) return DEFAULT_VOICE_SETTINGS.speed
  return clampSpeed(v)
}

/** Delivery kinds the tutor uses. 'lecture' | 'ack' | 'bridge' map onto
 *  the interview's SpeechKind pacing vocabulary (acks faster, bridges
 *  slower); 'lecture' is the new teaching register — slowest of all. */
export type TutorSpeechKind = 'lecture' | 'question' | 'bridge' | 'ack'
export type { SpeechKind }

export const isTutorKind = (v: unknown): v is TutorSpeechKind =>
  v === 'lecture' || v === 'question' || v === 'bridge' || v === 'ack'

/** lecture pacing: slower than a question — teaching, not asking.
 *  v137: the learner's base speed is a MULTIPLIER on the kind's
 *  register (lecture still lands slower than an ack at every setting). */
export function tutorSpeed(kind: TutorSpeechKind, base?: number): number {
  const b = base ?? 1.0
  if (kind === 'lecture') return round2(b * 0.92)
  if (kind === 'ack') return round2(b * 1.06) // conversational interjection
  if (kind === 'bridge') return round2(b * 0.9) // deliberate transition
  return round2(b) // question
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export const VOICE_TUTOR_MAX_TTS_CHARS = 4000

/* ---------------- narration-text builders (pure) ---------------- */

/** Strip markdown-lite to speakable prose: headers become clause
 *  breaks, bullets become "point," lists, emphasis marks fold away.
 *  (speakable() in interview-speech already handles the technical
 *  tokens — ATT&CK, %, → — this only handles course markup.) */
export function narrationText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ') // code blocks: describe, don't read them aloud
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, 'point: ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_{2}([^_]+)_{2}/g, '$1')
    .replace(/\|.*\|/gm, ' ') // table rows: the columns read as prose
    .replace(/^>\s+/gm, '')
    .replace(/\n{2,}/g, '. ') // paragraph breaks → clause pauses
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** One speakable chapter of a lesson section: heading + body. */
export function sectionNarration(sec: TrackSection): string {
  const body = narrationText(sec.md)
  return `${sec.h}. ${body}`
}

/**
 * A lesson's full narration script, chapter by chapter — each entry
 * is ONE TTS request (well under the 4000-char route limit; long
 * sections still fit because splitTtsChunks() subdivides further
 * server-side). Capped at 8 chapters so one press is a session,
 * not an audiobook; the studio's chapter list lets the learner
 * pick up wherever they stopped.
 */
export function lessonNarration(lesson: TrackLesson): string[] {
  const chapters: string[] = []
  const push = (label: string, text: string) => {
    const clean = narrationText(text)
    if (clean) chapters.push(`${label}. ${clean}`)
  }
  if (lesson.intro) push('Why this lesson exists', lesson.intro)
  if (lesson.objectives?.length) push('By the end you will be able to', lesson.objectives.join('. '))
  lesson.sections.forEach((sec) => {
    const body = narrationText(sec.md)
    if (body) chapters.push(`${sec.h}. ${body}`)
  })
  if (lesson.baseline?.length) {
    push('Normal versus suspicious', lesson.baseline.map((b) => `${b.context}: normally ${b.normal}; suspicious when ${b.suspicious}. Note: ${b.note}`).join(' '))
  }
  if (lesson.worked) {
    push('Worked investigation. The scenario', lesson.worked.scenario)
    const steps = lesson.worked.steps.map((s) => `${s.action}. ${s.detail}`).join(' ')
    if (steps) push('The analyst moves', steps)
    if (lesson.worked.verdict) push('The verdict', lesson.worked.verdict)
  }
  if (lesson.mistakes?.length) push('Common mistakes', lesson.mistakes.join('. '))
  if (lesson.takeaway) push('Your takeaway', lesson.takeaway)
  if (lesson.summary) {
    if (lesson.summary.keyPoints?.length) push('In summary', lesson.summary.keyPoints.join('. '))
    if (lesson.summary.next) push('What comes next', lesson.summary.next)
  }
  // v151: the real curriculum's lessons are richer than the old barrel
  // (intro + objectives + 3-6 sections + baseline + worked + mistakes +
  // summary), so a hard 8-chapter cap amputated the worked investigation
  // and summary — the most teachable chapters — before they were ever
  // spoken. Cover every section; only runaway lessons truncate.
  return chapters.slice(0, 14)
}

/** A scenario brief spoken aloud in the Training Lab — the analyst
 *  hears the mission while their eyes stay on the evidence. */
export function scenarioNarration(brief: string, objectives: string[]): string[] {
  const out: string[] = []
  const b = narrationText(brief)
  if (b) out.push(`Your mission. ${b}`)
  if (objectives.length) out.push(`You will practice: ${objectives.join('. ')}.`)
  return out.slice(0, 4)
}

/* re-export the shared speech helpers the routes consume (one import site) */
export { speakable, gapPauseMs, TAIL_MS }

/* ================= v137 HUMAN PACING ================= */
//
// The user's ask: "it should feel like talking to a human, not a
// robot." A real teacher does not read one wall of text — they
// speak a sentence or two, pause, continue. TTS chunking already
// inserts inter-chunk pauses; HUMAN_PACING_MS adds a deliberately
// longer "thinking beat" BETWEEN TEACHING UNITS (part boundaries,
// before check questions) when the client schedules separate TTS
// requests. The professor loop uses it after each part.
export const HUMAN_PACING_MS = 650
