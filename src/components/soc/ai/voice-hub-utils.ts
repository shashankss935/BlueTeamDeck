// ============================================================
// Pure helpers, Web Speech typings & chimes extracted from
// voice-hub.tsx to keep the main VoiceHub module maintainable.
// ============================================================
import type { AcademyTrack } from '@/lib/soc/academy-types'

let academyTracksCache: AcademyTrack[] | null = null
let academyTracksPromise: Promise<AcademyTrack[]> | null = null

/** Lazily load the full Academy curriculum only when a voice lesson command runs. */
export async function loadAcademyTracks(): Promise<AcademyTrack[]> {
  if (academyTracksCache) return academyTracksCache
  if (!academyTracksPromise) {
    academyTracksPromise = import('@/lib/soc/academy-curriculum')
      .then((m) => {
        academyTracksCache = m.ACADEMY_TRACKS
        return m.ACADEMY_TRACKS
      })
      .catch((e) => {
        academyTracksPromise = null
        throw e
      })
  }
  return academyTracksPromise
}

/** Lesson title → platform lesson id (for startLecture). */
export function lessonIdForTitle(title: string, tracks: AcademyTrack[]): string | null {
  for (const t of tracks) {
    const l = t.lessons.find((x) => x.title.toLowerCase() === title.toLowerCase())
    if (l) return l.id
  }
  return null
}

/** Clamp the dragged hub so the whole panel and header controls remain clickable. */
export function clampHub(x: number, y: number, el: HTMLDivElement | null): { x: number; y: number } {
  const w = el?.offsetWidth ?? 420
  const h = el?.offsetHeight ?? 300
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720
  const maxX = Math.max(0, vw - Math.min(w, vw))
  const maxY = Math.max(0, vh - Math.min(h + 12, vh))
  return { x: Math.round(Math.min(maxX, Math.max(0, x))), y: Math.round(Math.min(maxY, Math.max(0, y))) }
}

/** Walkthrough topic → lesson whose graded knowledge check banks credit. */
export const TOPIC_LESSON: Record<string, string> = {
  phishing: 'l1-12',
  malware: 'l1-26',
  'threat-intel': 'l1-25',
  network: 'l2-03',
  siem: 'l3-02',
  telemetry: 'l1-07',
  coldcase: 'l2-12',
  vulns: 'l2-09',
  ioa: 'l1-08',
  playbooks: 'l1-13',
  incidents: 'l2-11',
}

export function lessonForTopic(topicId: string): string | null {
  return TOPIC_LESSON[topicId] ?? 'l1-01'
}

export function firstOpenLesson(
  courseCode: string,
  done: string[],
  tracks: AcademyTrack[],
): { lessonId: string; title: string } | null {
  const track = tracks.find((t) => t.code === courseCode)
  const lesson = track?.lessons.find((l) => !done.includes(l.id))
  return lesson ? { lessonId: lesson.id, title: lesson.title } : null
}

/* ---------------- SpeechRecognition typings (lib.dom gap) ---------------- */

export interface SRAlternative { transcript: string; confidence: number }
export interface SRResult { 0: SRAlternative; isFinal: boolean; length: number }
export interface SRResultList { length: number; [i: number]: SRResult }
export interface SREvent extends Event { results: SRResultList; resultIndex: number }
export interface SpeechRec extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: SREvent) => void) | null
  onend: (() => void) | null
  onerror: ((e: Event & { error?: string }) => void) | null
}
export type SRCtor = new () => SpeechRec

export function speechRecognitionAvailable(): boolean {
  if (typeof window === 'undefined') return false
  return !!(window as unknown as { SpeechRecognition?: SRCtor }).SpeechRecognition
    || !!(window as unknown as { webkitSpeechRecognition?: SRCtor }).webkitSpeechRecognition
}

export function getSRCtor(): SRCtor | null {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const WAKE_PREFIX_RE = /^(hey |ok |okay )?(soc assistant|assistant|cyber soc|hey soc|soc)\b[:,]?\s*/i

/* ---------------- chimes (best-effort WebAudio) ---------------- */

let chimeCtx: AudioContext | null = null
export function chime(freqs: number[], stepMs = 140, gain = 0.05): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    chimeCtx ??= new AC()
    if (chimeCtx.state === 'suspended') void chimeCtx.resume().catch(() => {})
    const t0 = chimeCtx.currentTime
    freqs.forEach((f, i) => {
      const osc = chimeCtx!.createOscillator()
      const g = chimeCtx!.createGain()
      osc.type = 'sine'
      osc.frequency.value = f
      const at = t0 + (i * stepMs) / 1000
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(gain, at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, at + stepMs / 1000 + 0.12)
      osc.connect(g).connect(chimeCtx!.destination)
      osc.start(at)
      osc.stop(at + stepMs / 1000 + 0.14)
    })
  } catch { /* chimes are best-effort */ }
}

export const chimeListen = () => chime([660, 880])
export const chimeAnswer = () => chime([880, 660])
