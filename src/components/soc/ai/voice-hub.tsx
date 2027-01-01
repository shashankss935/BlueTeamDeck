'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v133 VOICEHUB — the global voice assistant.
//
// The user's ask (v133): the assistant must TALK FREELY for
// learning — no wake word, no dead "Listening…" states — and
// never get stuck describing itself as listening while ignoring
// speech. The v130 design split capture into three fragile paths
// (ambient wake scan → one-shot turn capture → press-to-talk
// fallback) and each had a way to wedge:
//
//   • the wake scan and the live "listening" state rendered the
//     IDENTICAL "Listening…" label — users talked at a mic that
//     was only scanning for "Hey SOC" and ignored them;
//   • srTurnCapture resolved on onend/onerror without ever
//     re-arming (Chrome fires no-speech routinely), leaving the
//     orb stuck on "Listening…" forever with no capture running;
//   • after an answer, the loop only re-listened when BOTH
//     hands-free and conversation-mode flags were armed — a
//     hidden two-key contract nobody could discover.
//
// THE v133 ENGINE — one live recognition instance, always the
// same code path:
//   • srLive — a single continuous SpeechRecognition with
//     interimResults: the panel shows the LIVE partial transcript
//     as you speak (proof the mic is actually working), and each
//     FINAL result is routed immediately as a turn. onend
//     auto-restarts (Chrome ends turns every ~60 s; the loop
//     never dies), onerror degrades gracefully (no-speech is
//     NORMAL between turns — not an error).
//   • NO WAKE WORD — every final utterance routes through the
//     intent router directly. "Hey SOC" prefixes still work (the
//     router strips them) but nothing waits for them.
//   • CONVERSATION AUTO-RELAX — while the panel is open the mic
//     stays live: speak, get an answer, keep talking. Closing the
//     panel or tapping stop releases the mic. A visible
//     live-transcript bar + level ring makes "is it listening?"
//     answerable at a glance — the thing the old UI hid.
//   • press-to-talk + typed input stay for no-SR browsers
//     (Firefox) — and the orb now ALWAYS shows which mode is
//     active, never a bare "Listening…" with nothing behind it.
//   • INTENTS — deterministic first hop (voice-intents.ts):
//     navigate, lessons, narration remote, the v131 professor
//     lecture loop (teach / next / easier / harder / answers),
//     scenarios, help, dismiss. Fuzzy utterances get the
//     voice-command AI task; everything else asks the tutor with
//     follow-up memory. Every action speaks its confirmation.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { FloatSlot } from '../float-slot'
import { toggleCopilot } from './copilot'
import { AudioLines, Gauge, Maximize2, Mic, Minimize2, Move, Settings2, ShieldAlert, Sparkles, Square, Volume2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSoc, type SocView } from '@/store/soc-client'
import { useShallow } from 'zustand/react/shallow'
// v146 FIX: the voice hub taught from the LEGACY Professional Academy
// catalog (22 lessons, phantom ids like '201.3') while the platform's
// real Academy — the one whose lessons bank XP/progress and whose quiz
// bank serves knowledge checks — is the 174-lesson curriculum catalog.
// Lesson ids from tracks do not exist in the store, the quiz bank or
// completeLesson; every 'teach-course'/'teach-topic' lesson resolution
// silently failed or resolved to a phantom. Teach from the REAL catalog.
import type { AcademyTrack, TrackLesson } from '@/lib/soc/academy-types'
import { routeVoiceCommand, bestLessonForUtterance, findLessonByTitle, type LessonRef, type VoiceCommand } from '@/lib/soc/voice-intents'
import { narrationRemoteAwaitState, narrationRemoteSend, type NarrationRemoteState } from '@/lib/soc/narration-remote'
import { useVoiceRecorder, type RecorderTake } from '../interview/voice'
import type { AskQuestionData, VoiceCommandData, ProfessorData, ProfessorGradeData } from '@/lib/soc/ai-tasks'
import {
  readVoiceSettings, writeVoiceSettings, VOICE_PRESETS, SPEED_FLOOR, SPEED_CAP,
  RECOGNITION_ACCENTS, clampRecognitionLang,
  type VoiceSettings,
} from '@/lib/soc/tutor-voice'
// v206 VOICE-FALLBACK: browser-native speechSynthesis TTS + the server-route
// health flag — the assistant must keep SPEAKING when the paid TTS route is
// not configured (503 on keyless hosts) or unreachable: fall back to the
// browser engine instead of parking every teaching chain on silence.
import { speakSentenceQueueBrowser, isServerTtsDown, markServerTtsDown, resetServerTtsHealth } from '@/lib/soc/browser-tts'
import { claimSpeech, stopAllSpeech, shouldDiscardLateAudio, getSpeechSnapshot, subscribeSpeech } from '@/lib/soc/speech-arbiter'
import { ASSISTANT_MODULES, ASSISTANT_VIEWS } from '@/lib/soc/assistant-router'
import { voiceFollowupAnswer, socTeachingAnswer } from '@/lib/soc/voice-teaching'
import { readAssistantHistory, appendAssistantTurn, readAssistantDialogueState, writeAssistantDialogueState } from '@/lib/soc/assistant-session'
import {
  matchWalkthroughTopic, alertWalkthroughSteps, mailWalkthroughSteps, malwareWalkthroughSteps, intelWalkthroughSteps, WALKTHROUGH_TOPICS,
  parseStepCommand, midSpeechInterject, resumeFiller,
  networkWalkthroughSteps, siemWalkthroughSteps, telemetryWalkthroughSteps, coldcaseWalkthroughSteps,
  vulnWalkthroughSteps, ioaWalkthroughSteps, playbookWalkthroughSteps, incidentWalkthroughSteps,
} from '@/lib/soc/walkthrough'
import { splitSpokenSentences, spokenLetterToIndex, stripSpokenFillers, repairAsrUtterance } from '@/lib/soc/voice-pipeline'
import { readHubLayout, writeHubLayout, DEFAULT_HUB_LAYOUT, type HubLayout } from '@/lib/soc/hub-layout'
import { isBargeIn, partialLooksEcho } from '@/lib/soc/barge-in'
import { storedGuideMode, GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'

let academyTracksCache: AcademyTrack[] | null = null
let academyTracksPromise: Promise<AcademyTrack[]> | null = null
/** Lazily load the full Academy curriculum only when a voice lesson command
 *  runs so the 3+ MB prose bank never rides the global app shell bundle. */
async function loadAcademyTracks(): Promise<AcademyTrack[]> {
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

/** v140: lesson title → the lesson's platform id (for startLecture). */
function lessonIdForTitle(title: string, tracks: AcademyTrack[]): string | null {
  for (const t of tracks) {
    const l = t.lessons.find((x) => x.title.toLowerCase() === title.toLowerCase())
    if (l) return l.id
  }
  return null
}

/** v146: clamp the dragged hub so the WHOLE panel (not just its corner)
 *  stays on screen: at least minW wide and minH tall visible, and the
 *  header (where the drag handle + buttons live) always clickable. */
function clampHub(x: number, y: number, el: HTMLDivElement | null): { x: number; y: number } {
  const w = el?.offsetWidth ?? 420
  const h = el?.offsetHeight ?? 300
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720
  // the FULL header row stays clickable: the whole width (the buttons
  // live at the right end) and the full panel height clamped so its
  // header never touches the bottom edge. A viewport narrower than the
  // panel pins it to the left edge (mobile) — width ≥ screen means x=0.
  const maxX = Math.max(0, vw - Math.min(w, vw))
  const maxY = Math.max(0, vh - Math.min(h + 12, vh))
  return { x: Math.round(Math.min(maxX, Math.max(0, x))), y: Math.round(Math.min(maxY, Math.max(0, y))) }
}

/** v146: walkthrough topic → the lesson whose graded knowledge check
 *  banks the walk's credit (email fundamentals for phishing, etc.). */
const TOPIC_LESSON: Record<string, string> = {
  phishing: 'l1-12', // Email analysis fundamentals
  malware: 'l1-26', // Sandboxes, VirusTotal and safe triage tooling
  'threat-intel': 'l1-25', // OSINT enrichment and indicator pivoting
  // v160: the module-coverage walks map to the lessons that teach
  // their method (ids verified against the real curriculum files).
  network: 'l2-03', // Network traffic analysis: pcap, Wireshark and Zeek
  siem: 'l3-02', // Advanced query craft and behavioral analytics
  telemetry: 'l1-07', // Log sources and the telemetry pipeline
  coldcase: 'l2-12', // Investigation methodology: planning, evidence and timelines
  vulns: 'l2-09', // Vulnerability management for responders
  ioa: 'l1-08', // SIEM fundamentals: from search to detection
  playbooks: 'l1-13', // Incident response basics: NIST 800-61
  incidents: 'l2-11', // Incident documentation and stakeholder communication
}
function lessonForTopic(topicId: string): string | null {
  const id = TOPIC_LESSON[topicId]
  if (id) return id
  // alert-triage and unmapped → SOC-100's first method lesson
  return 'l1-01'
}

/* ---------------- SpeechRecognition typings (lib.dom gap) ---------------- */

interface SRAlternative { transcript: string; confidence: number }
interface SRResult { 0: SRAlternative; isFinal: boolean; length: number }
interface SRResultList { length: number; [i: number]: SRResult }
interface SREvent extends Event { results: SRResultList; resultIndex: number }
interface SpeechRec extends EventTarget {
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
type SRCtor = new () => SpeechRec

function speechRecognitionAvailable(): boolean {
  if (typeof window === 'undefined') return false
  return !!(window as unknown as { SpeechRecognition?: SRCtor }).SpeechRecognition
    || !!(window as unknown as { webkitSpeechRecognition?: SRCtor }).webkitSpeechRecognition
}
function getSRCtor(): SRCtor | null {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/* ---------------- v133 wake-phrase strip (compat only — nothing waits on it) ---------------- */
/* The wake word is GONE as a gate; the router still strips a leading
 * "hey soc" so old muscle memory keeps working. */
const WAKE_PREFIX_RE = /^(hey |ok |okay )?(soc assistant|assistant|cyber soc|hey soc|soc)\b[:,]?\s*/i

/* ---------------- chimes (Alexa-style, WebAudio, best-effort) ---------------- */

let chimeCtx: AudioContext | null = null
function chime(freqs: number[], stepMs = 140, gain = 0.05): void {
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
const chimeListen = () => chime([660, 880])
const chimeAnswer = () => chime([880, 660])

/* ---------------- the assistant state machine (v133) ---------------- */

export type VoiceHubState =
  | 'idle' // orb only
  | 'open' // panel open, SR live capture armed, waiting for speech
  | 'listening' // SR captured speech, final result incoming (brief)
  | 'recording' // press-to-talk fallback capture running (no-SR browsers)
  | 'thinking' // intent routing / AI answering
  | 'speaking' // TTS playing (a confirmation or a tutor answer)
  | 'error'

export interface Turn {
  role: 'you' | 'assistant'
  text: string
  /** live partial while the user is still speaking (not persisted) */
  partial?: boolean
  /** study chips + terms for ask-question answers */
  study?: Array<{ course: string; lesson: string }>
  terms?: Array<{ term: string; def: string }>
  fallback?: boolean
  providerError?: string
  /** v131: quiz options for a check question, or a grade score */
  options?: string[]
  score?: number
}

export interface VoiceAssistant {
  state: VoiceHubState
  turns: Turn[]
  srAvailable: boolean
  /** v133: the mic is live and will route whatever you say (panel open) */
  micLive: boolean
  lastError: string | null
  open: () => void
  close: () => void
  /** v133: open() starts live capture; close() releases it */
  setMicLive: (on: boolean) => void
  /** orb press: toggle the live mic (or the fallback recorder) */
  press: () => void
  stopEverything: () => void
  /** v131: send a typed utterance (quiz buttons, text fallback) */
  say: (u: string) => void
  /** v131: a professor lecture is live (banner) */
  lectureLive: boolean
  /* ---------------- v137 additions ---------------- */
  /** the learner's voice persona + speed (persisted) */
  voiceSettings: VoiceSettings
  setVoiceSettings: (s: VoiceSettings) => void
  /** v137: mid-lecture interruptible Q&A is armed */
  interruptible: boolean
  /** v137: a guided walkthrough is live (banner + no quiz) */
  walkthroughLive: boolean
  /* ---------------- v138 additions ---------------- */
  /** live walkthrough progress (the on-screen step tracker) */
  walkState: { topicId: string; label: string; stepIdx: number; total: number } | null
  /** v138: drive a live walkthrough by click (mirrors the voice controls) */
  stepWalk: (dir: 'next' | 'prev' | 'repeat') => void
  /* ---------------- v161 V4 mentor surface ---------------- */
  /** guided (mentor leads) | hands-on (learner leads, hint ladder) */
  mentorMode: 'guided' | 'hands-on'
  setMentorMode: (m: 'guided' | 'hands-on') => void
  /** beginner | intermediate | advanced teaching level */
  mentorLevel: 'beginner' | 'intermediate' | 'advanced'
  setMentorLevel: (l: 'beginner' | 'intermediate' | 'advanced') => void
  /** the 1..10 methodology step the guided flow is on */
  mentorStep: number
  setMentorStep: (n: number) => void
  /** the last mentor turn's display (markdown) channel */
  mentorDisplay: string | null
  /** a pending Tier-2 confirmation card awaiting the human yes/no */
  pendingConfirm: { id: string; tool: string; target: string; prompt: string } | null
  settlePendingConfirm: (confirm: boolean) => Promise<void>
  nowSpeaking: { text: string; sentence: string; index: number; total: number; paused: boolean } | null
  pauseSpeech: () => void
  resumeSpeech: () => void
  repeatLast: () => void
  /** measured first-spoken latency of the last mentor turn (ms) */
  lastLatencyMs: number | null
}

const FOLLOWUP_RE = /^(tell me more|more|why|what about|and (then|l1|l2|l3)|continue|go on|elaborate|expand|keep going|next question|anything else)\b/i

/* v137: question shapes that interrupt a lecture. The teach loop
 * routes these to the tutor WITH lecture context, then resumes. */
const INTERRUPT_QUESTION_RE = /\?\s*$|\b(what|why|how|when|who|where|which|means|mean|don'?t (get|understand)|explain|is that|are those|wait)\b/i
/* v137: bare control verbs that must NOT interrupt (already lecture
 *  controls — matched by the router before this gate). */
const CONTROL_SHAPE_RE = /^(next|repeat|easier|harder|stop|skip|continue|go on|next part|next chapter)\b/i

/* ---------------- v131: the professor lecture session ---------------- */

/** One live lecture: parts taught one by one, quiz per part, the
 *  learner's band, the worked example it teaches with. */
interface LectureSession {
  /** lesson id in the REAL catalog */
  lessonId: string
  lessonTitle: string
  courseCode: string
  topic: string
  level: 'fresher' | 'intermediate' | 'advanced'
  parts: Array<{ title: string; lecture: string; quiz: string; quizOptions: string[] }>
  partIdx: number
  example: { kind: 'alert' | 'phish'; id: string; label: string; steps: string[] } | null
  /** a check question is live → next utterance is an answer */
  awaitingAnswer: boolean
  lastGrade: { score: number; feedback: string; modelAnswer: string } | null
  /** the course we are walking lesson by lesson (teach-course) */
  courseLessonQueue: Array<{ lessonId: string; title: string }>
  /* -------- v137: interruptible Q&A + guided walkthroughs -------- */
  /** mid-lecture interrupt: a question is being answered; the part
   *  auto-resumes when the answer finishes. */
  interrupted: boolean
    /** v153 P1-B: set by manual step controls while parked (TTS down or
     *  user pause) so the walk renders text-only instead of stalling. */
    manualAdvance?: boolean
  /** true when this session is a guided walkthrough (no quiz, evidence
   *  driven): steps[] replaces parts[] as the teaching units. */
  walkthrough: null | {
    topicId: string
    label: string
    steps: string[]
    stepIdx: number
    /** where the evidence was opened (already selected before the walk) */
    evidenceView: SocView
    evidenceId: string
    /** v138: the mid-walk comprehension check was asked (latched) */
    checkShown?: boolean
    /** v138: generation token — manual step controls cancel the
     *  auto-advance chain (both advance stepIdx; racing them double-skips) */
    gen: number
  }
  /** v138: live comprehension-check question while a walkthrough runs */
  walkCheck: { question: string; options: string[] } | null
  /* -------- v146: the post-walkthrough GRADED knowledge check -------- */
  /** the lesson's real quiz (questions, answers stripped server-side);
   *  asked one by one after the walkthrough ends, answers submitted to
   *  /api/soc/academy/quiz which banks XP + lesson completion. */
  kc: {
    lessonId: string
    lessonTitle: string
    questions: Array<{ q: string; options: string[] }>
    answers: number[]
    idx: number
  } | null
}

/** First unfinished lesson of a course — where a course lecture starts. */
function firstOpenLesson(courseCode: string, done: string[], tracks: AcademyTrack[]): { lessonId: string; title: string } | null {
  const track = tracks.find((t) => t.code === courseCode)
  const lesson = track?.lessons.find((l) => !done.includes(l.id))
  return lesson ? { lessonId: lesson.id, title: lesson.title } : null
}

export function useVoiceAssistant(): VoiceAssistant {
  // v211 PERF: selective subscription — the hub re-rendered on EVERY
  // store write (telemetry ticks included) while it only reads the
  // current view + navigation. 3,000 lines off the hot path.
  const { setView, view } = useSoc(useShallow((s) => ({ setView: s.setView, view: s.view })))
  const [state, setState] = useState<VoiceHubState>('idle')
  const [turns, setTurns] = useState<Turn[]>([])
  const [lastError, setLastError] = useState<string | null>(null)
  const [micLive, setMicLiveS] = useState(false)
  const srAvailable = useMemo(() => speechRecognitionAvailable(), [])
  // v137: voice persona + speed (persisted; hydration-safe lazy init —
  // SSR renders defaults, the client upgrades on first interaction)
  const [voiceSettings, setVoiceSettingsS] = useState<VoiceSettings>(() => readVoiceSettings())
  const voiceRef = useRef(voiceSettings)
  voiceRef.current = voiceSettings

  const stateRef = useRef<VoiceHubState>(state)
  stateRef.current = state
  const micLiveRef = useRef(micLive)
  micLiveRef.current = micLive
  const viewRef = useRef(view)
  viewRef.current = view
  // conversation memory for follow-ups
  const lastAsk = useRef<{ q: string; a: string } | null>(null)
  // v131: the live professor lecture (null when not teaching) — a ref
  // (mutated as the lecture advances) mirrored into state for rendering
  const lectureRef = useRef<LectureSession | null>(null)
  const [lectureLive, setLectureLive] = useState(false)
  const syncLecture = () => setLectureLive(!!lectureRef.current)
  // v138: live walkthrough progress for the on-screen step tracker
  const [walkState, setWalkState] = useState<{ topicId: string; label: string; stepIdx: number; total: number } | null>(null)
  const [nowSpeaking, setNowSpeaking] = useState<{ text: string; sentence: string; index: number; total: number; paused: boolean } | null>(null)
  // v146: the lesson the last finished walkthrough offered a graded
  // knowledge check for ('quiz me' runs it)
  const kcOfferRef = useRef<string | null>(null)
  // one Audio element owns ALL assistant speech (orb + tutor answers)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  // v137: the in-flight TTS fetch's abort controller — stop() kills it
  const speakAbortRef = useRef<AbortController | null>(null)
  // v138: what the assistant is speaking RIGHT NOW (barge-in echo filter
  // + the step tracker's repeat control read it)
  const lastSpokenRef = useRef<string | null>(null)
  // v142: how many consecutive interim partials were ruled ECHO during
  // this spoken sentence — each raises the barge-in bar so the speaker's
  // own echo loop can never finally trip it. Reset on each new speak().
  const echoStreakRef = useRef(0)
  // v142: phase-1 cut the audio mid-sentence on an interim — the turn
  // is still busy, so the FINAL that follows must route via this latch
  // (not via the 'speaking' state gate, which phase-1 just left).
  const bargedRef = useRef(false)
  // v38: how many interrupts this session (rotates the resume filler)
  const interruptCount = useRef(0)
  // v138: walkthrough generation — bumping it cancels the auto-advance
  // chain so manual step controls cannot race it (double-skip bug)
  const walkGenRef = useRef(0)
  // v133: THE live recognition instance — continuous, interim results,
  // auto-restart. Null when not running. This replaces the v130 wake/turn
  // split; it is the only capture path when the panel is open.
  const srRef = useRef<SpeechRec | null>(null)
  /** guard: a turn is being routed/served — live results pause for it
   *  (v138: EXCEPT while speaking — barge-in handles that case) */
  const busyRef = useRef(false)
  /** v138: a quiz/check answer is being waited for — barge-in must not
   *  route the learner's answer as an interruption (it IS the turn) */
  const finalRef = useRef(false)
  const rec = useVoiceRecorder()

  /** v139 SPEAK PIPELINE — sentence-level, sequential, prefetching.
   *
   *  Response timing: the answer is split into short sentences; the
   *  FIRST sentence starts playing while later sentences synthesize in
   *  parallel — time-to-first-audio is the synthesis of ONE short
   *  sentence, not the whole answer. Each chunk that finishes playing
   *  starts immediately (no fetch gap between sentences).
   *
   *  Halt semantics: a sequence-level token is bumped by stop() /
   *  barge-in / pause — the loop drops remaining chunks (deliberate
   *  'halted', distinct from 'failed'), and mid-play audio is killed
   *  through the same audioRef.clear the v137 stop already uses.
   *
   *  Returns 'spoken' (played to its natural end), 'halted' (user
   *  stopped it — callers keep their place, they do not error), or
   *  'failed' (TTS route errored — teaching chains park, see v138). */
  const speakSeqRef = useRef(0) // sequence token: bump = halt
  // v141: the last speak() outcome was a user HALT — walk/lecture chains
  // read this to break their auto-advance loop; any new speak() clears it.
  const haltRef = useRef(false)
  const speak = useCallback(async (text: string, opts?: { kind?: 'ack' | 'question' | 'lecture' | 'bridge'; force?: boolean }): Promise<boolean> => {
    // Two-voices fix: claim the ONE app-wide voice first. Claiming
    // silences narration/Q&A/browser speech and aborts pending TTS;
    // a duplicate utterance (same text, two callers) is dropped.
    const claim = claimSpeech(text, { owner: 'voice-hub', force: opts?.force, onSuperseded: () => { speakSeqRef.current += 1; if (stateRef.current === 'speaking') setState(micLiveRef.current ? 'open' : 'idle') } })
    if (!claim) return true
    haltRef.current = false // v141: a fresh speak retires any prior halt
    echoStreakRef.current = 0 // v142: fresh sentence, fresh barge-in bar
    setState('speaking')
    // v138: track what is being said — the barge-in echo filter reads it,
    // and 'repeat' re-speaks it
    lastSpokenRef.current = text
    setNowSpeaking({ text, sentence: text, index: 0, total: 1, paused: false })
    // v137: the learner's persona + speed ride on EVERY TTS request —
    // changing the settings changes the next sentence, live.
    const vs = voiceRef.current
    const mySeq = ++speakSeqRef.current
    const ctrl = new AbortController()
    speakAbortRef.current = ctrl // a stop() aborts the in-flight fetch too
    claim.registerAbort(ctrl)

    const alive = () => speakSeqRef.current === mySeq && claim.isCurrent()
    // v206 VOICE-FALLBACK: retiring the sequence must ALSO kill the browser
    // engine — a fallback utterance dies with the pipeline, not after it.
    const halt = () => { speakSeqRef.current += 1; if (claim.isCurrent()) stopAllSpeech() } // retire THIS sequence only — never kill a newer claim

    // v139: sentence chunks — first audio fast, each next chunk prefetches
    const chunks = splitSpokenSentences(text)
    if (!chunks.length) { setNowSpeaking(null); return true }
    setNowSpeaking({ text, sentence: chunks[0]!, index: 0, total: chunks.length, paused: false })
    let outcome: 'spoken' | 'halted' | 'failed' = 'spoken'

    const fetchChunk = async (c: string): Promise<Blob | null> => {
      // v206 VOICE-FALLBACK: the health flag says the route just failed (the
      // keyless 503 etc.) — skip the doomed request for the cooldown window;
      // isServerTtsDown() auto-expires the flag so a later call re-probes.
      if (isServerTtsDown()) return null
      try {
        const res = await fetch('/api/soc/tutor/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: c, kind: opts?.kind ?? 'ack', voice: vs.voice, speed: vs.speed }),
          signal: ctrl.signal,
        })
        // v206 VOICE-FALLBACK: ANY non-2xx (the not-configured 503 first of
        // all) marks the route down — the pipeline falls back to the browser
        // engine instead of eating a 503 round-trip per sentence.
        if (!res.ok) { markServerTtsDown(`voice route ${res.status}`); return null }
        const blob = await res.blob()
        // A 200 that is not real audio (proxy error page, empty body)
        // must fall back to browser speech, not play silence and read
        // as 'ended' — that truncated answers after sentence one.
        const ctype = res.headers.get('content-type') ?? ''
        if (blob.size < 1000 || (ctype && !ctype.includes('audio') && !ctype.includes('octet-stream'))) {
          markServerTtsDown('voice route non-audio')
          return null
        }
        resetServerTtsHealth() // v206 VOICE-FALLBACK: route answered — alive again
        return blob
      } catch (e) {
        // v206 VOICE-FALLBACK: a real transport failure marks the route down —
        // EXCEPT a deliberate stop()/barge-in abort: that is the USER talking,
        // not the route failing, and marking down on it would skip a healthy
        // server for 10 minutes after every interrupt.
        if (!(e instanceof DOMException && e.name === 'AbortError')) markServerTtsDown('fetch threw')
        return null
      }
    }
    const playBlob = (blob: Blob, chunkText: string): Promise<'ended' | 'halted' | 'error'> => new Promise((resolve) => {
      // Late Magpie audio for a superseded utterance (browser
      // fallback or a newer answer already spoke) is discarded.
      if (shouldDiscardLateAudio(claim.id)) { resolve('halted'); return }
      claim.setSource('magpie')
      const url = URL.createObjectURL(blob)
      const el = audioRef.current ?? new Audio()
      audioRef.current = el
      claim.registerAudio(el)
      el.src = url
      let watchdog = 0
      const done = () => { window.clearTimeout(watchdog); URL.revokeObjectURL(url); el.onended = null; el.onerror = null }
      el.onended = () => { done(); resolve(alive() ? 'ended' : 'halted') }
      el.onerror = () => { done(); resolve(alive() ? 'error' : 'halted') }
      // STALL WATCHDOG: a truncated/stalled blob can leave the element
      // neither ended nor errored — the pipeline then waits forever
      // and the rest of the paragraph never speaks. Generous bound
      // from chunk length; on expiry kill the element and report
      // 'error' so remaining sentences finish via browser TTS.
      watchdog = window.setTimeout(() => {
        done()
        try { el.pause() } catch { /* already dead */ }
        try { el.src = '' } catch { /* read-only in tests */ }
        resolve(alive() ? 'error' : 'halted')
      }, Math.max(9000, chunkText.length * 170 + 6000))
      // a barge-in/stop clears el.src → the error path resolves 'halted'
      void el.play().catch(() => { done(); resolve(alive() ? 'error' : 'halted') })
    })

    // pipeline: chunk N plays while chunk N+1 synthesizes
    let next = fetchChunk(chunks[0]!)
    let anyPlayed = false
    for (let i = 0; i < chunks.length; i++) {
      if (!alive()) { outcome = 'halted'; break }
      const blob = await next
      if (!alive()) { outcome = 'halted'; break }
      // prefetch the NEXT sentence while this one plays
      next = i + 1 < chunks.length ? fetchChunk(chunks[i + 1]!) : Promise.resolve(null)
      if (!blob) {
        // v206 VOICE-FALLBACK: the route is down and NOTHING has played yet —
        // speak ALL remaining chunks through the browser engine so the
        // assistant is never mute on a keyless host. Fail-open by design: no
        // speechSynthesis → 'spoken', teaching chains keep walking. If server
        // chunks ALREADY played, do NOT splice a second voice mid-answer
        // (jarring): the partial speech reads as complete and the next speak()
        // re-probes the route once the cooldown window expires.
        // Completeness beats voice purity: even if server chunks already
        // played, speak ALL remaining chunks via browser instead of
        // truncating the answer after its first sentence.
        const r = await speakSentenceQueueBrowser(chunks.slice(i), { rate: vs.speed, isAlive: alive, onStart: (idx?: number) => setNowSpeaking({ text, sentence: chunks[i + (idx ?? 0)] ?? chunks[i]!, index: i + (idx ?? 0), total: chunks.length, paused: false }), claim })
        outcome = r === 'halted' ? 'halted' : 'spoken'
        if (r === 'spoken') anyPlayed = true
        break
      }
      setNowSpeaking({ text, sentence: chunks[i]!, index: i, total: chunks.length, paused: false })
      const r = await playBlob(blob, chunks[i]!)
      if (r === 'ended' && i + 1 < chunks.length && alive()) await new Promise((res) => setTimeout(res, 140))
      if (r === 'halted') { outcome = 'halted'; break }
      if (r === 'error') {
        // Audio element failed while still alive (not a user stop):
        // finish this and all remaining sentences via browser TTS.
        const br = await speakSentenceQueueBrowser(chunks.slice(i), { rate: vs.speed, isAlive: alive, onStart: (idx?: number) => setNowSpeaking({ text, sentence: chunks[i + (idx ?? 0)] ?? chunks[i]!, index: i + (idx ?? 0), total: chunks.length, paused: false }), claim })
        outcome = br === 'halted' ? 'halted' : 'spoken'
        if (br === 'spoken') anyPlayed = true
        break
      }
      anyPlayed = true
    }
    if (outcome === 'halted') halt()
    try { if (speakAbortRef.current === ctrl) speakAbortRef.current = null } catch { /* already detached */ }
    // v206 VOICE-FALLBACK: the fallback above makes 'failed' unreachable —
    // control-flow analysis even narrows it out of the union — but the v138
    // return-false contract stays ARMED for any future pipeline change that
    // reintroduces a hard failure; the deliberate widen keeps the literal
    // comparison honest for the compiler.
    if ((outcome as 'spoken' | 'halted' | 'failed') === 'failed') {
      // v138 contract preserved: TTS down → false so teaching chains park
      return false
    }
    // v141 STOP FIX: 'halted' must NOT read as success — chains were
    // advancing to the next part/step right after a STOP because this
    // returned true. The void return keeps callers' types simple; chains
    // gate their auto-advance on haltRef below.
    haltRef.current = outcome === 'halted'
    // v133: speech done → the mic (if live) picks up immediately. If the
    // engine DIED while the turn was busy (onend during speaking — Chrome
    // ends sessions at its own pace), re-arm it NOW: the conversation
    // must never dead-end just because an answer was playing.
    if (micLiveRef.current && !srRef.current) startLiveRef.current()
    claim.finish()
    setNowSpeaking(null)
    if (stateRef.current === 'speaking') setState(micLiveRef.current ? 'open' : 'idle')
    return true
  }, [])

  /* ---------- v131: the professor engine ---------- */

  /** Call the professor AI task and install the returned lecture. */
  const fetchLecture = useCallback(async (lessonId: string, level: string): Promise<ProfessorData | null> => {
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'professor', payload: { action: 'lecture', lessonId, level } }),
      })
      const j = (await res.json()) as { ok: boolean; source?: string; data?: ProfessorData; error?: string }
      if (!j.ok || !j.data || !j.data.parts?.length) throw new Error(j.error ?? 'the professor could not build this lecture')
      return j.data
    } catch (e) {
      setLastError(e instanceof Error ? e.message : 'the professor is unreachable')
      return null
    }
  }, [])

  const startLecture = useCallback(async (lessonId: string, courseQueue: Array<{ lessonId: string; title: string }> | null): Promise<void> => {
    setState('thinking')
    const tracks = await loadAcademyTracks()
    const track = tracks.find((t) => t.lessons.some((l) => l.id === lessonId))
    const lesson = track?.lessons.find((l) => l.id === lessonId)
    if (!track || !lesson) return
    const data = await fetchLecture(lessonId, 'auto')
    if (!data) { setState('error'); return }
    const ex = (data as ProfessorData & { example?: LectureSession['example'] }).example ?? null
    const lvl = ((data as ProfessorData & { level?: string }).level ?? 'fresher') as LectureSession['level']
    lectureRef.current = {
      lessonId,
      lessonTitle: lesson.title,
      courseCode: track.code,
      topic: data.topic,
      level: lvl,
      parts: data.parts,
      partIdx: 0,
      example: ex,
      awaitingAnswer: false,
      lastGrade: null,
      courseLessonQueue: courseQueue ?? [],
      interrupted: false,
      walkthrough: null,
      walkCheck: null,
      kc: null,
    }
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `📚 Starting your lecture: ${data.topic}, in ${track.code}. I will teach it in ${data.parts.length} parts, and check you with a question after each. ${ex ? `I will use your live alert ${ex.label} as the worked example.` : ''} Say "next" anytime.` }])
    chimeAnswer()
    const sess = lectureRef.current
    if (sess) await speakPart(sess)
  }, [fetchLecture])

  /** Speak the current part, then ask its check question and arm the
   *  answer gate — the college teacher's part-by-part loop. */
  const speakPart = useCallback(async (lec: LectureSession, force = false): Promise<void> => {
    // v138: a parked session (panel closed mid-teach) speaks nothing —
    // open() resumes the chain from exactly this part.
    if (lec.interrupted) return
    const part = lec.parts[lec.partIdx]
    if (!part) return
    const intro = lec.partIdx === 0
      ? `Part one of ${lec.parts.length}. `
      : `Part ${lec.partIdx + 1} of ${lec.parts.length}. `
    const exBlock = lec.example && lec.partIdx === 0 ? ` Our worked example for this lecture is the live alert, ${lec.example.label}.` : ''
    setTurns((ts) => [...ts.slice(-9), {
      role: 'assistant',
      text: `${intro}${part.title}. ${part.lecture}`,
      // transcript carries the options for reading
      options: part.quizOptions,
    }])
    await speak(`${intro}${part.title}. ${part.lecture}${exBlock}`, { kind: 'lecture', force })
    // v141 STOP FIX: STOP mid-lecture → the part stays open, the quiz is
    // NOT fired, and the session parks itself (say resume to re-ask it)
    if (haltRef.current) {
      lec.interrupted = true
      syncLecture()
      return
    }
    // then the check question
    const opts = part.quizOptions.map((o, i) => `${'ABCD'[i] ?? i + 1}) ${o}`).join('. ')
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Check question: ${part.quiz}`, options: part.quizOptions }])
    lec.awaitingAnswer = true
    finalRef.current = true
    await speak(`Check question. ${part.quiz} ${opts} Say the letter, or answer in your own words.`, { kind: 'question' })
  }, [speak])

  /** Grade a spoken answer (letter or freeform) against the live check. */
  const gradeAnswer = useCallback(async (lec: LectureSession, letter: string | undefined, freeform: string | undefined): Promise<void> => {
    const part = lec.parts[lec.partIdx]
    if (!part) return
    setState('thinking')
    lec.awaitingAnswer = false
    finalRef.current = false
    const idx = letter !== undefined && /^\d+$/.test(letter) ? Number(letter) : -1
    const spoken = idx >= 0
      ? part.quizOptions[idx] ?? letter ?? ''
      : (freeform ?? letter ?? '')
    try {
      // U3: the answer key lives SERVER-SIDE ONLY — the client sends the
      // part it answered and its pick; the graded verdict + the reveal
      // come back. (Before U3 the parts carried quizAnswer/quizExplain and
      // this flow even shipped the correct option text as `expected`.)
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'professor', payload: { action: 'grade', lessonId: lec.lessonId, partIndex: lec.partIdx, pick: idx, answer: spoken } }),
      })
      const j = (await res.json()) as { ok: boolean; data?: ProfessorGradeData }
      if (!j.ok || !j.data) throw new Error('grade failed')
      const g = j.data
      lec.lastGrade = { score: g.score, feedback: g.feedback, modelAnswer: g.modelAnswer }
      const verdict = g.score >= 60 ? 'Good.' : 'Not quite.'
      setTurns((ts) => [...ts.slice(-9), {
        role: 'assistant',
        text: `${verdict} ${g.feedback} The model answer: ${g.modelAnswer}`,
        score: g.score,
      }])
      await speak(`${verdict} ${g.feedback} The model answer is, ${g.modelAnswer}. ${g.explain ?? ''} ${lec.partIdx < lec.parts.length - 1 ? 'Say next when you are ready for the next part.' : 'That was the last part.'}`, { kind: 'ack' })
    } catch {
      // grading service down → honest, and NO answer reveal (U3): the
      // graded knowledge check for this lesson is still one "quiz me" away
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: 'I could not reach the grading service — say "quiz me" when you want the graded knowledge check for this lesson.' }])
      await speak('I could not reach the grading service. Say quiz me when you want the graded knowledge check.', { kind: 'ack' })
    }
  }, [speak])

  /** Lecture done: credit the lesson read, offer the course's next lesson. */
  const finishLecture = useCallback(async (lec: LectureSession): Promise<void> => {
    const tracks = await loadAcademyTracks()
    const track = tracks.find((t) => t.code === lec.courseCode)
    const lessons = track?.lessons ?? []
    const doneIdx = lessons.findIndex((l) => l.id === lec.lessonId)
    const nextLesson = lessons[doneIdx + 1]
    const wrap = `That completes ${lec.topic}. ${nextLesson ? `The next lesson in ${track?.name ?? lec.courseCode} is, ${nextLesson.title}. Say teach it, or next lesson.` : 'You have finished this course. Try the Training Lab to practice on live scenarios.'}`
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: wrap }])
    await speak(wrap, { kind: 'lecture' })
    lectureRef.current = null
    syncLecture()
  }, [speak])

  /** Re-fetch the same lecture at a new level band ("easier"/"harder"). */
  const restartLecture = useCallback(async (lessonId: string, level: string, queue: Array<{ lessonId: string; title: string }> | null): Promise<void> => {
    setState('thinking')
    const tracks = await loadAcademyTracks()
    const track = tracks.find((t) => t.lessons.some((l) => l.id === lessonId))
    const data = await fetchLecture(lessonId, level)
    if (!data || !track) { setState('error'); return }
    lectureRef.current = {
      lessonId,
      lessonTitle: lectureRef.current?.lessonTitle ?? '',
      courseCode: track.code,
      topic: data.topic,
      level: level as LectureSession['level'],
      parts: data.parts,
      partIdx: 0,
      example: (data as ProfessorData & { example?: LectureSession['example'] }).example ?? null,
      awaitingAnswer: false,
      lastGrade: null,
      courseLessonQueue: queue ?? lectureRef.current?.courseLessonQueue ?? [],
      interrupted: false,
      walkthrough: null,
      walkCheck: null,
      kc: null,
    }
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Alright — teaching ${data.topic} again at ${level} level, from the top.` }])
    const sess = lectureRef.current
    if (sess) await speakPart(sess)
  }, [fetchLecture])


  /* ---------- v137: guided walkthroughs — the automated teacher ---------- */
  /* "Teach me how to investigate an alert" (or a phishing mail, malware,
   * threat intel) → open the REAL evidence on screen, then speak the
   * method over it, step by step, with a live example the learner can
   * see. Questions mid-walkthrough are answered, then the walk resumes. */

  const speakWalkStep = useCallback(async (lec: LectureSession): Promise<void> => {
    const w = lec.walkthrough
    if (!w) return
    // v153 P1-B (live-ops audit): the walk parks when speech is unreachable
    // (v138) — but the parked state must still RENDER the current step
    // text-only when the learner says next: the old hard return here made
    // every next-affordance (→ button, chips, typed "next") silently
    // no-op while the pause message said "say next to keep going".
    // interrupted walks only hard-return when the CALLER is the auto-advance
    // chain; a manual advance clears the park first (handled by callers).
    if (lec.interrupted && !lec.manualAdvance) return // paused — 'resume' restarts the walk
    // v138: the generation this chain belongs to — a manual step control
    // bumps walkGen, which retires every in-flight chain (no double-skip)
    const myGen = walkGenRef.current
    const step = w.steps[w.stepIdx]
    if (!step) return
    const intro = w.stepIdx === 0
      ? `Guided walkthrough of ${w.label}. I have opened the evidence on your screen — follow along there while I walk you through it. Step one of ${w.steps.length}. `
      : `Step ${w.stepIdx + 1} of ${w.steps.length}. `
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `${intro}${step}` }])
    setWalkState({ topicId: w.topicId, label: w.label, stepIdx: w.stepIdx, total: w.steps.length })
    const spoke = await speak(`${intro}${step}`, { kind: 'lecture' })
    // v138: TTS down → the text is on screen but the teacher must not
    // race through the remaining steps in silence: park the walk with a
    // live notice and let 'resume'/'next' carry it when the learner is
    // ready (or the provider recovers).
    if (!spoke) {
      lec.interrupted = true
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: 'Speech service is unreachable right now — the walkthrough is paused here (the step above is on screen to read). Say next to keep going step by step, or resume when speech recovers.' }])
      syncLecture()
      return
    }
    // v138 COMPREHENSION CHECK — after step two (the method's core just
    // landed), the teacher verifies understanding before more content.
    // checkShown latches so a revisit of step 1 never re-asks.
    if (w.stepIdx === 1 && !w.checkShown) {
      w.checkShown = true
      await runWalkCheck(lec)
      if (lec.awaitingAnswer) return // grading the answer continues the walk
    }
    // v141 STOP FIX: the user stopped → the walk halts HERE (the step
    // stays on screen to read); 'resume'/'next' carries it forward.
    if (haltRef.current) return
    // a small human beat between steps (the teacher pausing to let you look)
    // v138: the gen check comes FIRST — a retired chain must not even
    // touch stepIdx (racing a manual control double-skipped steps)
    if (walkGenRef.current !== myGen) return
    if (w.stepIdx < w.steps.length - 1) {
      w.stepIdx++
      await speakWalkStep(lec)
    } else {
      await finishWalkthroughLocal(lec)
    }
  }, [speak])

  /** v138: the mid-walk comprehension check — asked + rendered as
   *  clickable options; grading continues the walkthrough. */
  const runWalkCheck = useCallback(async (lec: LectureSession): Promise<void> => {
    const w = lec.walkthrough
    if (!w) return
    // U3: the comprehension check (and its answer) is served by the
    // professor task — STRIPPED on the wire, graded server-side on the
    // answer. The answer key never ships in the client bundle.
    let check: { question: string; options: string[] } | null = null
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'professor', payload: { action: 'walk-check', topicId: w.topicId, stepIdx: w.stepIdx, evidenceLabel: w.evidenceId } }),
      })
      const j = (await res.json()) as { ok: boolean; data?: { question: string; options: string[] } }
      if (j.ok && j.data) check = j.data
    } catch { /* service down → skip the check, keep the walk moving */ }
    if (!check) return
    lec.awaitingAnswer = true
    lec.walkCheck = { question: check.question, options: check.options }
    finalRef.current = true
    syncLecture()
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Quick check before we continue — ${check.question}`, options: check.options }])
    const opts = check.options.map((o, i) => `${'ABCD'[i] ?? i + 1}) ${o}`).join('. ')
    await speak(`Quick check before we continue. ${check.question} ${opts} Say the letter, or answer in your own words.`, { kind: 'question' })
  }, [speak])

  /** v138: grade a comprehension-check answer (letter or freeform) and
   *  continue the walkthrough — praise/teach the miss, then next step. */
  const gradeWalkCheck = useCallback(async (lec: LectureSession, letter: string | undefined, freeform: string | undefined): Promise<void> => {
    const w = lec.walkthrough
    if (!w) return
    // U3: the check was captured STRIPPED at ask time (lec.walkCheck) —
    // the answer never reached the client; grading happens server-side
    // against the walk triple, and the reveal comes back with the verdict.
    const check = lec.walkCheck
    if (!check) return
    lec.awaitingAnswer = false
    lec.walkCheck = null
    finalRef.current = false
    const idx = letter !== undefined && /^\d+$/.test(letter) ? Number(letter) : -1
    const spoken = idx >= 0 ? check.options[idx] ?? letter ?? '' : (freeform ?? letter ?? '')
    setState('thinking')
    let verdict: string
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'professor',
          payload: { action: 'grade', walk: { topicId: w.topicId, stepIdx: w.stepIdx, evidenceLabel: w.evidenceId }, pick: idx, answer: spoken },
        }),
      })
      const j = (await res.json()) as { ok: boolean; data?: ProfessorGradeData }
      const g = j.ok && j.data ? j.data : null
      if (!g) throw new Error('grade failed')
      verdict = g.correct
        ? `Correct — ${g.explain ?? g.feedback}`
        : `Not quite — the answer was "${g.modelAnswer}". ${g.explain ?? g.feedback}`
    } catch {
      // grading service down → honest, NO answer reveal (U3), walk continues
      verdict = 'I could not reach the grading service — say continue when you are ready to move on.'
    }
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: verdict }])
    await speak(verdict, { kind: 'ack' })
    // CONTINUE the walk from where the check paused us
    if (w.stepIdx < w.steps.length - 1) {
      w.stepIdx++
      await speakWalkStep(lec)
    } else {
      await finishWalkthroughLocal(lec)
    }
  }, [speak])

  /** v138: shared finish path — step-controls 'next' on the last step and
   *  the natural end of the walk both land here. (Ref because routeTurn,
   *  declared later, calls it; plain fn, no cycle.) */
  const finishWalkthroughRef = useRef<(lec: LectureSession) => Promise<void>>(async () => {})
  const finishWalkthroughLocal = useCallback(async (lec: LectureSession): Promise<void> => {
    const w = lec.walkthrough
    // v146: the lesson this walkthrough taught toward — 'quiz me' after
    // the walk runs its REAL graded knowledge check (XP + completion
    // banked through /api/soc/academy/quiz), not a throwaway question.
    const lessonId = lec.lessonId && lec.lessonId !== 'walkthrough' ? lec.lessonId : lessonForTopic(w?.topicId ?? '')
    const done = `That is the full method for ${w?.label ?? 'the walkthrough'} — every step you just heard, applied to the live example still open on your screen. Want to bank it? Say quiz me and I will run the lesson's graded knowledge check right here. Or say teach me again to run another live one.`
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: done }])
    if (lec.walkthrough) lec.walkthrough = null
    setWalkState(null)
    syncLecture()
    // v146: park the offer BEFORE speaking — a learner who says
    // 'quiz me' while the offer is still being spoken (or while TTS is
    // slowly backing off) must find the offer waiting, not a rejection.
    kcOfferRef.current = lessonId
    await speak(done, { kind: 'bridge' })
  }, [speak])

  // v146 FIX: the ref was NEVER assigned — 'next' on the last step called
  // the no-op placeholder, so the voice/click finish path (offer text +
  // parked kc offer) never ran; only the TTS auto-advance chain (which
  // calls finishWalkthroughLocal directly) could finish a walk.
  finishWalkthroughRef.current = finishWalkthroughLocal

  /** Ask the current KC question (turns + options + speech). */
  const speakKcQuestion = useCallback(async (lec: LectureSession): Promise<void> => {
    const k = lec.kc
    if (!k) return
    const q = k.questions[k.idx]
    if (!q) return
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Question ${k.idx + 1} of ${k.questions.length} — ${q.q}`, options: q.options }])
    const opts = q.options.map((o, i) => `${'ABCD'[i] ?? i + 1}) ${o}`).join('. ')
    await speak(`Question ${k.idx + 1} of ${k.questions.length}. ${q.q} ${opts} Say the letter, or answer in your own words.`, { kind: 'question' })
  }, [speak])

  /** v146: the post-walkthrough GRADED knowledge check — the lesson's
   *  real quiz, asked right here in the voice panel one question at a
   *  time. Answers submit to /api/soc/academy/quiz (server-authoritative
   *  grading, XP on improvement, lesson completion on a pass) — the same
   *  path the Academy UI uses, so the voice session banks real credit.
   *  Spoken answers map to option letters through the same graded path
   *  the mid-walk check uses. */
  const runKnowledgeCheck = useCallback(async (lessonId: string): Promise<void> => {
    setState('thinking')
    // 1. fetch the questions (answers stripped server-side)
    let kc: { id: string; questions: Array<{ q: string; options: string[] }> } | null = null
    const tracks = await loadAcademyTracks()
    const lesson = tracks.flatMap((t) => t.lessons).find((l) => l.id === lessonId)
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'professor', payload: { action: 'kc', lessonId } }),
      })
      const j = (await res.json()) as { ok: boolean; data?: { id: string; questions: Array<{ q: string; options: string[] }> }; error?: string }
      if (j.ok && j.data) kc = j.data
    } catch { /* AI gateway down → honest decline below */ }
    if (!kc || !kc.questions.length || !lesson) {
      const msg = 'I could not load the knowledge check for that lesson right now — say teach me again to run another live walkthrough instead.'
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: msg }])
      await speak(msg, { kind: 'bridge' })
      return
    }
    const lec: LectureSession = {
      lessonId, lessonTitle: lesson.title,
      courseCode: tracks.find((t) => t.lessons.some((l) => l.id === lessonId))?.code ?? 'SOC',
      topic: lesson.title, level: 'fresher', parts: [], partIdx: 0, example: null,
      awaitingAnswer: true, lastGrade: null, courseLessonQueue: [], interrupted: false,
      walkthrough: null, walkCheck: null,
      kc: { lessonId, lessonTitle: lesson.title, questions: kc.questions, answers: [], idx: 0 },
    }
    lectureRef.current = lec
    syncLecture()
    chimeAnswer()
    await speakKcQuestion(lec)
  }, [speakKcQuestion])

  /** v146: one KC answer (letter index or freeform→best-match) — record
   *  it, then either ask the next question or submit the batch. */
  const submitKcAnswer = useCallback(async (lec: LectureSession, letter: string | undefined, freeform: string | undefined): Promise<void> => {
    const k = lec.kc
    if (!k) return
    const q = k.questions[k.idx]
    if (!q) return
    // letter → index; freeform → best option match (same leniency the
    // mid-walk check's grader would apply, decided locally: the graded
    // submission is server-side on the chosen index)
    let pick: number
    if (letter !== undefined && /^\d+$/.test(letter)) pick = Number(letter)
    else if (letter !== undefined && /^[a-d]$/i.test(letter)) pick = letter.toLowerCase().charCodeAt(0) - 97
    else {
      const said = (freeform ?? '').toLowerCase()
      const scored = q.options.map((o) => {
        const words = o.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3)
        const hits = words.filter((w) => said.includes(w)).length
        return { o, s: words.length ? hits / words.length : 0 }
      })
      pick = scored.sort((a, b) => b.s - a.s)[0]!.s >= 0.5 ? q.options.indexOf(scored.sort((a, b) => b.s - a.s)[0]!.o) : -1
      if (pick < 0) pick = 0 // honest miss: no match → first option recorded, server grades it wrong
    }
    k.answers[k.idx] = pick
    k.idx++
    if (k.idx < k.questions.length) {
      lec.awaitingAnswer = true
      await speakKcQuestion(lec)
      return
    }
    // all answered → submit the batch through the REAL quiz API
    lec.awaitingAnswer = false
    lec.kc = null
    setState('thinking')
    let verdict: string
    let passed = false
    try {
      const res = await fetch('/api/soc/academy/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'lesson', id: k.lessonId, answers: k.answers }),
      })
      const j = (await res.json()) as { ok: boolean; score?: number; total?: number; passed?: boolean; xpDelta?: number; results?: Array<{ correct: boolean; explain: string }> }
      if (!j.ok) throw new Error('quiz grading failed')
      passed = j.passed === true
      const misses = (j.results ?? []).map((r, i) => (r.correct ? null : `Question ${i + 1}: ${(j.results ?? [])[i]?.explain ?? ''}`)).filter(Boolean) as string[]
      verdict = j.passed
        ? `Knowledge check passed — ${j.score} of ${j.total} correct${j.xpDelta ? `, ${j.xpDelta} XP banked` : ''}. The lesson is marked complete, and the walkthrough method you just practiced is now on your record. ${misses.length ? `Worth a revisit: ${misses.join(' ')}` : ''}`
        : `${j.score} of ${j.total} — under the pass mark this time. Nothing lost: say quiz me to retry it, or teach me again to walk another live example first. ${misses.length ? `The gaps: ${misses.join(' ')}` : ''}`
    } catch {
      verdict = 'I could not reach the grader just now — the answers were not banked. Say quiz me to retry in a moment.'
    }
    setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: verdict }])
    await speak(verdict, { kind: 'ack' })
    // NEXT-LESSON suggestion — the teacher's pointer forward
    const tracks = await loadAcademyTracks()
    const track = tracks.find((t) => t.lessons.some((l) => l.id === k.lessonId))
    const doneIds = useSoc.getState().progress?.lessonsDone ?? []
    const next = track?.lessons.find((l) => !doneIds.includes(l.id) && l.id !== k.lessonId)
    if (passed && next) {
      const suggest = `Next up in ${track?.code ?? 'the track'}: "${next.title}" — say teach me when you want it.`
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: suggest }])
      await speak(suggest, { kind: 'bridge' })
    }
    // refresh the client's progress view (lessonsDone moved)
    void useSoc.getState().refresh?.()
  }, [speakKcQuestion, speak])

  /** Answer a mid-walk/mid-lecture question, then resume the teaching. */
  const answerAndResume = useCallback(async (question: string, lec: LectureSession): Promise<void> => {
    lec.interrupted = true
    const part = lec.walkthrough ? lec.walkthrough.steps[lec.walkthrough.stepIdx] : lec.parts[lec.partIdx]?.lecture ?? ''
    setState('thinking')
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [GUIDE_MODE_HEADER]: storedGuideMode() },
        body: JSON.stringify({
          task: 'ask-question',
          payload: {
            question,
            context: {
              q: `I am teaching "${lec.topic}" — the learner interrupted the ${lec.walkthrough ? `walkthrough step: "${lec.walkthrough.steps[lec.walkthrough.stepIdx].slice(0, 120)}"` : `lecture part: "${part.slice(0, 120)}"`}.`,
              a: 'Answer the interrupt question briefly (2-4 sentences), then I will resume teaching where I stopped.',
            },
          },
        }),
      })
      const j = (await res.json()) as { ok: boolean; data?: AskQuestionData; error?: string }
      const answer = j.ok && j.data ? j.data.answer : `Good question — ${question} — I will cover that as we continue.`
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: answer, study: j.data?.study, terms: j.data?.terms }])
      await speak(answer, { kind: 'ack' })
    } catch {
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Let me try that one again after the walkthrough — say it once more if it still matters.` }])
    } finally {
      // AUTO-RESUME (v138 humanized): a real teacher picks the thread back
      // up with a natural filler, not a robotic "resuming" — and the
      // filler rotates so the third interrupt in one session still sounds
      // like a person.
      lec.interrupted = false
      interruptCount.current += 1
      const filler = resumeFiller(interruptCount.current)
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: filler }])
      await speak(filler, { kind: 'bridge' })
      if (lec.walkthrough) { await speakWalkStep(lec) }
      else if (!lec.awaitingAnswer) { await speakPart(lec) }
    }
  }, [speak, speakWalkStep, speakPart])

  /* ---------- v161 THE MENTOR TURN (V4): dual-channel SSE ---------- */
  /* "Teach me how to investigate this alert" now runs through the
   *  /api/soc/tutor/stream route: the SPOKEN channel streams sentence
   *  by sentence into the same speak() pipeline (first sentence starts
   *  TTS while the rest still arrives), the DISPLAY channel renders in
   *  the panel, and the model's tool calls execute against the live
   *  UI — Tier-1 highlights/navigations run here; a Tier-2 action NEVER
   *  executes: it becomes a confirmation card with a button (or a
   *  matched voice yes) that settles through /api/soc/tutor/confirm.
   *  The old paths (walkthrough steps, ask-question) keep working —
   *  the mentor turn is the INVESTIGATION-CONTEXT question path. */

  // v161: the teaching-mode + level the dock exposes (persisted with the
  // voice settings, same key family)
  const [mentorMode, setMentorModeS] = useState<'guided' | 'hands-on'>('guided')
  const [mentorLevel, setMentorLevelS] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner')
  const [mentorStep, setMentorStep] = useState(1)
  // v161: a pending Tier-2 confirmation card (action + target + the
  // server-minted id — rendered with an explicit button)
  const [pendingConfirm, setPendingConfirm] = useState<{ id: string; tool: string; target: string; prompt: string } | null>(null)
  // v161: the last mentor display channel (markdown body for the panel)
  const [mentorDisplay, setMentorDisplay] = useState<string | null>(null)
  // v161: measured first-spoken latency of the last mentor turn (ms)
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null)
  const sessionIdRef = useRef(`vh-${Math.random().toString(36).slice(2, 10)}`)
  const mentorAbortRef = useRef<AbortController | null>(null)
  const mentorInFlightRef = useRef(false)

  const setMentorMode = useCallback((m: 'guided' | 'hands-on') => { setMentorModeS(m) }, [])
  const setMentorLevel = useCallback((l: 'beginner' | 'intermediate' | 'advanced') => { setMentorLevelS(l) }, [])

  /** Execute a Tier-1 tool call the stream emitted (highlight, navigate,
   *  prefill). All are visual/read-only and validated: highlights only
   *  fire on registered+mounted anchors; navigation uses the real view
   *  registry. Returns an honest summary for the transcript. */
  const execTier1Tool = useCallback(async (tool: string, args: Record<string, string | number | boolean>): Promise<string> => {
    try {
      if (tool === 'highlight_target') {
        const target = String(args.target ?? '')
        const { guideHighlight } = await import('../ai/guide-spotlight')
        const r = await guideHighlight(target, {
          tip: String(args.reason ?? ''),
          currentView: viewRef.current,
          navigate: (v) => setView(v as SocView),
        })
        return r.highlighted ? `spotlit ${target}${r.navigated ? ' (navigated there)' : ''}` : `could not highlight ${target} — ${r.reason ?? 'not on screen'}`
      }
      if (tool === 'navigate_module') {
        const v = String(args.view ?? '')
        const VALID_VIEWS = ASSISTANT_VIEWS
        if (VALID_VIEWS.includes(v)) { stopAllSpeech(); setView(v as SocView); window.scrollTo({ top: 0 }); return `opened ${ASSISTANT_MODULES.find((m) => m.view === v)?.label ?? v}` }
        return `refused navigation to ${v || '(none)'} — not a real view`
      }
      if (tool === 'prefill_siem_query') {
        const q = String(args.query ?? '')
        // place the query into the terminal: the shared terminal state
        // (window event) the terminal view listens for
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('soc:siem-prefill', { detail: { query: q } }))
        return `prefilled the SIEM editor — press enter in the terminal to run it`
      }
      if (tool === 'update_step') {
        const step = Math.max(1, Math.min(10, Math.round(Number(args.step ?? 1))))
        setMentorStep(step)
        return `investigation step ${step}`
      }
    } catch { /* a failed tool is a failed tool — the transcript says so */ }
    return `${tool} did not run`
  }, [setView])

  /** The mentor turn itself: POST /api/soc/tutor/stream, demux the SSE,
   *  speak the spoken channel sentence-wise, render the display channel,
   *  execute Tier-1 tools, surface Tier-2 confirmations. */
  const runMentorTurn = useCallback(async (question: string): Promise<boolean> => {
    if (mentorInFlightRef.current) return false
    mentorInFlightRef.current = true
    const st = useSoc.getState()
    const sel = st.selectedAlertId
    const ctrl = new AbortController()
    mentorAbortRef.current = ctrl
    setState('thinking')
    try {
      const res = await fetch('/api/soc/tutor/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          view: viewRef.current,
          selectionId: sel ?? '',
          selectionKind: 'alert',
          selectionLabel: sel ?? '',
          mode: mentorMode,
          difficulty: mentorLevel,
          step: mentorStep,
          sessionId: sessionIdRef.current,
          voice: { voice: voiceRef.current.voice, recognitionLang: voiceRef.current.recognitionLang },
        }),
        signal: ctrl.signal,
      })
      if (!res.ok || !res.body) throw new Error('the mentor stream is unreachable')
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      let spokenFull = ''
      let displayFull = ''
      let done = false
      // sentence-wise TTS: speak what arrived, keep reading — the first
      // sentence plays while the rest still streams
      let spokenCursor = 0
      for (;;) {
        const { value, done: rdDone } = await reader.read()
        if (rdDone) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          let ev: Record<string, unknown>
          try { ev = JSON.parse(line.slice(6)) as Record<string, unknown> } catch { continue }
          if (ev.type === 'spoken_delta') {
            spokenFull += String(ev.text ?? '')
            // speak every newly COMPLETE sentence as it lands
            const known = spokenFull.slice(0, spokenCursor)
            const fresh = spokenFull.slice(spokenCursor)
            const m = /^(?:[\s\S]*?[.!?…])[\s]*/.exec(fresh)
            if (m && m[1]) {
              spokenCursor = known.length + m[0].length
              // sentence by sentence through the existing speak pipeline
              await speak(m[1].trim(), { kind: 'lecture' })
            }
          } else if (ev.type === 'display_delta') {
            displayFull += String(ev.text ?? '')
          } else if (ev.type === 'tool_call') {
            if (ev.tier === 2 && typeof ev.confirmationId === 'string') {
              setPendingConfirm({
                id: ev.confirmationId,
                tool: String(ev.tool ?? ''),
                target: String((ev.args as Record<string, unknown>)?.target ?? ''),
                prompt: String(ev.confirmPrompt ?? 'This action needs your confirmation.'),
              })
            } else {
              const summary = await execTier1Tool(String(ev.tool ?? ''), (ev.args ?? {}) as Record<string, string | number | boolean>)
              setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `· ${summary}` }])
            }
          } else if (ev.type === 'response_complete') {
            done = true
            setLastLatencyMs(typeof ev.firstSpokenMs === 'number' ? ev.firstSpokenMs : null)
            setMentorDisplay(String(ev.display ?? displayFull))
          } else if (ev.type === 'error') {
            throw new Error(String(ev.message ?? 'the mentor errored'))
          }
        }
      }
      // whatever spoken text never hit a sentence boundary, speak the tail
      if (spokenCursor < spokenFull.length) {
        const tail = spokenFull.slice(spokenCursor).trim()
        if (tail) await speak(tail, { kind: 'lecture' })
        spokenCursor = spokenFull.length
      }
      if (!done && !displayFull && !spokenFull) throw new Error('the mentor stream closed without an answer')
      if (displayFull) setMentorDisplay(displayFull)
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      setLastError(e instanceof Error ? e.message : 'the mentor turn failed')
      return false
    } finally {
      mentorInFlightRef.current = false
      mentorAbortRef.current = null
    }
  }, [mentorMode, mentorLevel, mentorStep, speak, execTier1Tool])

  /** Human confirmation of the pending Tier-2 card (button or matched
   *  voice phrase) — settles through /api/soc/tutor/confirm, never
   *  locally: the server validates the pending record (bind, expiry,
   *  single-use) and executes inside the sandbox. */
  const settlePendingConfirm = useCallback(async (confirm: boolean): Promise<void> => {
    const pc = pendingConfirm
    if (!pc) return
    setPendingConfirm(null)
    if (!confirm) {
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Cancelled — ${pc.tool.replace('_', ' ')} did not execute.` }])
      await speak('Cancelled — nothing executed.', { kind: 'ack' })
      return
    }
    try {
      const res = await fetch('/api/soc/tutor/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', confirmationId: pc.id, sessionId: sessionIdRef.current, tool: pc.tool, targetId: pc.target }),
      })
      const j = (await res.json()) as { ok: boolean; message?: string; rejected?: boolean }
      const text = j.ok ? (j.message ?? 'executed') : `Rejected — ${j.message ?? 'the confirmation was invalid'}`
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text }])
      await speak(text, { kind: 'ack' })
    } catch {
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: 'The confirmation could not settle — nothing executed.' }])
      await speak('The confirmation could not settle. Nothing executed.', { kind: 'ack' })
    }
  }, [pendingConfirm, speak])

  /** v161: route an utterance as a MENTOR turn when the learner is
   *  asking about the thing on their screen (an investigation question).
   *  Falls back to the normal question path when the stream is not for
   *  us (returns false). */
  const tryMentorTurn = useCallback(async (question: string): Promise<boolean> => {
    // investigation-shaped questions about the live selection run the
    // mentor path; general knowledge keeps the ask-question path
    const sel = useSoc.getState().selectedAlertId
    const MENTOR_RE = /\b(teach me how to investigate|investigate this|this alert|walk me through|guide me|mentor|hands[- ]?on|show me how)\b/i
    if (!sel && !MENTOR_RE.test(question)) return false
    if (/^(what|why|how) (is|does|do|are)\b/i.test(question) && !MENTOR_RE.test(question)) return false
    const okTurn = await runMentorTurn(question)
    if (!okTurn) return false
    return true
  }, [runMentorTurn])

  /** Route a teach/walkthrough request: open the real evidence + start
   *  the walk. Called from teach-topic when the utterance matches a
   *  walkthrough topic AND asks for the how-to (default when the user
   *  says teach me how / show me / walk me through / with a live example). */
  const startWalkthrough = useCallback(async (topicId: string, lessonId: string | null): Promise<boolean> => {
    setState('thinking')
    // 1. fetch the live evidence the walk teaches with
    let evidence: { view: SocView; id: string; label: string; steps: string[] } | null = null
    try {
      // NOTE: /api/soc/state returns the full state AT TOP LEVEL (no
      // {state} envelope) and gzips it itself — fetch decomodes automatically.
      const res = await fetch('/api/soc/state', { cache: 'no-store' })
      const j = (await res.json()) as { alerts?: unknown[]; state?: { alerts?: unknown[] } }
      const alerts = (j.alerts ?? j.state?.alerts ?? []) as Array<Record<string, unknown>>
      if (topicId === 'alert-triage') {
        const pick = alerts.find((a) => ['New', 'Investigating'].includes(String(a.status))) ?? alerts[0]
        if (pick) {
          evidence = {
            view: 'triage', id: String(pick.id),
            label: `${String(pick.id)} — ${String(pick.title)}`,
            steps: alertWalkthroughSteps({
              id: String(pick.id), title: String(pick.title), severity: String(pick.severity), type: String(pick.type),
              hostname: pick.hostname as string | undefined, username: pick.username as string | undefined,
              srcIP: pick.srcIP as string | undefined, dstIP: pick.dstIP as string | undefined, protocol: pick.protocol as string | undefined,
              srcGeo: (pick.enrichment as { srcGeo?: string } | undefined)?.srcGeo,
              mitreId: pick.mitreId as string | undefined, mitreName: pick.mitreName as string | undefined, mitreTactic: pick.mitreTactic as string | undefined,
            }),
          }
        }
      } else if (topicId === 'phishing' || topicId === 'malware') {
        // /api/soc/mail also returns the wire at TOP LEVEL ({mail, malware, stats})
        const res2 = await fetch('/api/soc/mail', { cache: 'no-store' })
        const j2 = (await res2.json()) as { mail?: unknown[]; malware?: unknown[]; wire?: { mail?: unknown[]; malware?: unknown[] } }
        if (topicId === 'phishing') {
          const mail = (j2.mail ?? j2.wire?.mail ?? []) as Array<Record<string, unknown>>
          const pick = mail.find((m) => /fail/i.test(String(m.dmarc))) ?? mail.find((m) => ['High', 'Critical'].includes(String(m.severity))) ?? mail[0]
          if (pick) {
            evidence = {
              view: 'mail', id: String(pick.alertId),
              label: `${String(pick.subject)}`,
              steps: mailWalkthroughSteps({
                alertId: String(pick.alertId), subject: String(pick.subject), from: String(pick.from),
                spf: pick.spf as string | undefined, dkim: pick.dkim as string | undefined, dmarc: pick.dmarc as string | undefined,
                senderIp: pick.senderIp as string | undefined,
                attachments: ((pick.attachments ?? []) as Array<{ filename: string }>).map((x) => ({ filename: String(x.filename) })),
                urls: ((pick.urls ?? []) as string[]),
              }),
            }
          }
        } else {
          const cases = (j2.malware ?? j2.wire?.malware ?? []) as Array<Record<string, unknown>>
          const pick = cases.find((c) => c.processTree && (c.processTree as unknown[]).length) ?? cases[0]
          if (pick) {
            evidence = {
              view: 'mail', id: String(pick.alertId),
              label: `${String(pick.title)}`,
              steps: malwareWalkthroughSteps({
                alertId: String(pick.alertId), title: String(pick.title),
                hostname: pick.hostname as string | undefined, loggedInUser: pick.loggedInUser as string | undefined,
                os: pick.os as string | undefined, verdict: (pick.sandboxVerdict as string | undefined) ?? undefined,
                processTree: ((pick.processTree ?? []) as Array<{ pid: number; name?: string; cmd?: string; verdict?: string }>).slice(0, 6),
              }),
            }
          }
        }
      } else if (topicId === 'threat-intel') {
        const pick = alerts.find((a) => (a.enrichment as { intelHits?: unknown[] } | undefined)?.intelHits?.length) ?? alerts.find((a) => a.dstIP && !String(a.dstIP).startsWith('10.'))
        if (pick) {
          const value = String(pick.dstIP ?? '')
          evidence = {
            view: 'intel', id: value,
            label: value,
            steps: intelWalkthroughSteps({ value, kind: 'destination IP from your queue' }),
          }
        }
      } else if (topicId === 'network' || topicId === 'telemetry') {
        // v160: the wire walk — the Network Monitor carries its own live
        // evidence (top talkers, IOC sightings, DNS heat, anomaly) in the
        // store; teach over the numbers actually on screen.
        const st = useSoc.getState()
        const flows = (st as unknown as { logLines?: string[] }).logLines ?? []
        const netAnomaly = !!(st as unknown as { netHistory?: Array<{ anomaly?: boolean }> }).netHistory?.at(-1)?.anomaly
        // light parse of the log lines for a grounding talker + dns hit
        let topTalker: string | undefined
        let topTalkerHits: number | undefined
        const talkerCount = new Map<string, number>()
        let dnsHot: string | undefined
        for (const line of flows.slice(-200)) {
          const src = /src=([\d.]+)/.exec(line)?.[1]
          if (src && !src.startsWith('10.')) {
            talkerCount.set(src, (talkerCount.get(src) ?? 0) + 1)
            if (!topTalker || (talkerCount.get(src) ?? 0) > (talkerCount.get(topTalker) ?? 0)) topTalker = src
          }
          const q = /query=([^\s"]+)/.exec(line)?.[1]
          if (q && !dnsHot) dnsHot = q
        }
        if (topTalker) topTalkerHits = talkerCount.get(topTalker)
        const iocSightings = flows.slice(-200).filter((l) => /ioc/i.test(l)).length
        evidence = {
          view: 'network', id: 'network-monitor',
          label: 'the live wire',
          steps: topicId === 'telemetry'
            ? telemetryWalkthroughSteps()
            : networkWalkthroughSteps({ topTalker, topTalkerHits, iocSightings, anomaly: netAnomaly, dnsHot }),
        }
      } else if (topicId === 'siem') {
        evidence = {
          view: 'terminal', id: 'siem-terminal',
          label: 'the SIEM terminal',
          steps: siemWalkthroughSteps(),
        }
      } else if (topicId === 'coldcase') {
        // the cold-case board: fetch the case list, walk over the first
        // (oldest) unresolved case's real id/title/age.
        try {
          const resCC = await fetch('/api/soc/coldcase', { cache: 'no-store' })
          const jCC = (await resCC.json()) as { cases?: Array<Record<string, unknown>> }
          const cc = (jCC.cases ?? [])[0]
          if (cc) {
            evidence = {
              view: 'coldcase', id: String(cc.id ?? 'coldcase'),
              label: `${String(cc.id ?? '')}${cc.title ? ` — ${String(cc.title)}` : ''}`,
              steps: coldcaseWalkthroughSteps({
                id: cc.id ? String(cc.id) : undefined,
                title: cc.title ? String(cc.title) : undefined,
                ageDays: typeof cc.ageDays === 'number' ? cc.ageDays : undefined,
              }),
            }
          }
        } catch { /* coldcase fetch failed → the generic walk below still works */ }
        if (!evidence) {
          evidence = { view: 'coldcase', id: 'coldcase', label: 'the cold-case shelf', steps: coldcaseWalkthroughSteps({}) }
        }
      } else if (topicId === 'vulns') {
        try {
          const resV = await fetch('/api/soc/state', { cache: 'no-store' })
          const jV = (await resV.json()) as { vulns?: Array<Record<string, unknown>> }
          const vulns = (jV.vulns ?? []) as Array<Record<string, unknown>>
          const critical = vulns.filter((v) => String(v.severity) === 'Critical').length
          const kev = vulns.filter((v) => v.kev === true || v.kev === 'true').length
          const top = vulns.find((v) => v.severity === 'Critical') ?? vulns[0]
          evidence = {
            view: 'vulns', id: String(top?.cve ?? top?.id ?? 'vulns'),
            label: top ? String(top.cve ?? top.id ?? 'the vulnerability board') : 'the vulnerability board',
            steps: vulnWalkthroughSteps({ count: vulns.length || undefined, critical: critical || undefined, kev: kev || undefined, topCve: top?.cve ? String(top.cve) : undefined, topScore: top?.cvss ? String(top.cvss) : undefined }),
          }
        } catch { /* vuln fetch failed → generic walk */ }
        if (!evidence) {
          evidence = { view: 'vulns', id: 'vulns', label: 'the vulnerability board', steps: vulnWalkthroughSteps({}) }
        }
      } else if (topicId === 'ioa') {
        evidence = {
          view: 'detections', id: 'ioa-board',
          label: 'the IOA detections board',
          steps: ioaWalkthroughSteps({}),
        }
      } else if (topicId === 'playbooks') {
        evidence = {
          view: 'playbooks', id: 'playbook-library',
          label: 'the response playbook library',
          steps: playbookWalkthroughSteps({ openAlerts: alerts.filter((a) => String(a.status) !== 'Resolved').length || undefined }),
        }
      } else if (topicId === 'incidents') {
        try {
          const resI = await fetch('/api/soc/state', { cache: 'no-store' })
          const jI = (await resI.json()) as { incidents?: Array<Record<string, unknown>> }
          const incidents = (jI.incidents ?? []) as Array<Record<string, unknown>>
          const top = incidents.find((x) => String(x.status) !== 'Closed') ?? incidents[0]
          evidence = {
            view: 'incidents', id: String(top?.id ?? 'incidents'),
            label: top ? `incident ${String(top.id)}` : 'the incidents board',
            steps: incidentWalkthroughSteps({ open: incidents.filter((x) => String(x.status) !== 'Closed').length || undefined, topIncident: top ? `incident ${String(top.id)}` : undefined }),
          }
        } catch { /* incidents fetch failed → generic walk */ }
        if (!evidence) {
          evidence = { view: 'incidents', id: 'incidents', label: 'the incidents board', steps: incidentWalkthroughSteps({}) }
        }
      }
    } catch { /* state fetch failed → fall back to the plain lecture below */ }

    // 2. open the evidence on screen — the walk teaches over what you see
    if (evidence && evidence.view === 'triage') { setView('triage'); useSoc.getState().selectAlert(evidence.id) }
    else if (evidence && evidence.view === 'mail') { setView('mail') /* mail tab preselects its own rows */ }
    else if (evidence && evidence.view === 'intel') { setView('intel'); useSoc.getState().setIntelSeed({ value: evidence.id, from: 'voice-walkthrough' }) }
    // v160: the module-coverage walks land on their own boards — the
    // boards carry their own live evidence (wire/terminal/coldcase
    // shelf/vuln list/IOA fires/playbook library/incident board).
    else if (evidence && ['network', 'terminal', 'coldcase', 'vulns', 'detections', 'playbooks', 'incidents'].includes(evidence.view)) { setView(evidence.view) }

    // 3. install the session: walkthrough steps as the teaching units
    if (evidence) {
      const tracks = lessonId ? await loadAcademyTracks() : []
      const track = lessonId ? tracks.find((t) => t.lessons.some((l) => l.id === lessonId)) : null
      lectureRef.current = {
        lessonId: lessonId ?? 'walkthrough',
        lessonTitle: track?.lessons.find((l) => l.id === lessonId)?.title ?? 'Guided walkthrough',
        courseCode: track?.code ?? 'SOC',
        topic: `How to investigate — live walkthrough`,
        level: 'fresher',
        parts: [],
        partIdx: 0,
        example: null,
        awaitingAnswer: false,
        lastGrade: null,
        courseLessonQueue: [],
    kc: null,
        interrupted: false,
        walkthrough: { topicId, label: WALKTHROUGH_TOPICS.find((t) => t.id === topicId)?.label ?? topicId, steps: evidence.steps, stepIdx: 0, evidenceView: evidence.view, evidenceId: evidence.id, gen: 0 },
        walkCheck: null,
      }
      syncLecture()
      chimeAnswer()
      const sess = lectureRef.current
      if (sess) await speakWalkStep(sess)
      return true
    }
    return false
  }, [setView, speakWalkStep])

  /* ---------- v133: THE live engine — one continuous recognition ---------- */
  /* While micLive: one SpeechRecognition runs continuously with interim
   * results. The panel renders the live partial (proof the mic hears
   * you), and every FINAL result is routed as a turn immediately.
   * onend auto-restarts (Chrome ends sessions ~60 s — the loop must
   * survive), onerror with no interim in flight degrades to "still
   * listening" (no-speech between turns is NORMAL, not a failure). */

  const handleUtteranceRef = useRef<((u: string) => Promise<void>) | null>(null)
  // v133b: the engine references itself in its own onend (auto-restart) —
  // a ref breaks the declaration cycle without copying handler closures.
  const startLiveRef = useRef<() => boolean>(() => false)
  // v145: restart throttle + engine watchdog. Chrome throws 'network'
  // errors in tight loops when its speech service is unreachable; an
  // unconditional onend-restart can then spin the tab. The throttle
  // allows a burst of 5 restarts, then one per second — plenty for
  // real conversation, unspinnable for a dead service.
  const restartsRef = useRef<number[]>([])
  // v145: the watchdog — while the mic is live, an engine that dies
  // WITHOUT firing onend (tab was hidden, audio device churned, the
  // SR promise never settled) is a silent hole: nothing restarts it,
  // the user talks into dead air. The dog barks every 5 s.
  const watchdogRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startLive = useCallback(() => {
    const Ctor = getSRCtor()
    if (!Ctor) return false
    if (srRef.current) return true // already live — idempotent
    // v145 throttle: burst of 5, then at most one restart per second —
    // a dead speech service cannot spin the tab with restart loops
    const now = Date.now()
    restartsRef.current = restartsRef.current.filter((t) => now - t < 10000)
    if (restartsRef.current.length >= 5 && now - (restartsRef.current[0] ?? 0) < 1000) return false
    restartsRef.current.push(now)
    // v145 watchdog: the engine is (re)arming — ensure the dog runs.
    // It barks while micLive is true but no engine is alive: any death
    // path that skipped onend (hidden tab, device churn, hung start)
    // heals within 5 s instead of staying dead air forever.
    if (!watchdogRef.current && typeof window !== 'undefined') {
      watchdogRef.current = setInterval(() => {
        if (!micLiveRef.current) return // mic off — the dog sleeps
        if (srRef.current) return // engine alive — nothing to do
        startLiveRef.current()
      }, 5000)
    }
    const r = new Ctor()
    r.continuous = true
    r.interimResults = true
    // v160 ACCENT-AWARE RECOGNITION: the locale selects the accent
    // model the engine loads. Read from the learner's persisted settings
    // (default en-IN per the Priority-1 ask: Indian English first);
    // the en-US hardcode made every Indian-accented utterance fight
    // the wrong accent model. Changing the setting re-arms the engine
    // (startLive restarts on next turn), so it takes effect live.
    r.lang = clampRecognitionLang(voiceRef.current.recognitionLang)
    r.onresult = (e: SREvent) => {
      // collect the final + interim text of this event
      let finalTxt = ''
      let interimTxt = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        const t = res?.[0]?.transcript ?? ''
        if (!t) continue
        if (res.isFinal) finalTxt += t
        else interimTxt += t
      }
      // v143b: the DISPLAYED transcript gets the same ASR repairs as the
      // router — the mic heard "fishing in Alexis", the screen reads
      // "phishing analysis": what you SAID, not what the engine
      // mis-heard. The turn keeps routing through routeVoiceCommand's
      // own repairs either way.
      const said = repairAsrUtterance((finalTxt || interimTxt).replace(WAKE_PREFIX_RE, '').replace(/\s+/g, ' ').trim())
      // live partial → the transcript (the mic-hears-you proof)
      if (said && !busyRef.current) {
        setTurns((ts) => {
          const last = ts[ts.length - 1]
          if (last?.role === 'you' && last.partial) {
            const next = ts.slice(0, -1)
            next.push({ role: 'you', text: said, partial: true })
            return next
          }
          if (last?.role === 'you' && last.text === said) return ts // no dup
          return [...ts.slice(-9), { role: 'you', text: said, partial: !finalTxt }]
        })
        if (finalTxt) setState('listening')
      }
      // v142 BARGE-IN, PHASE 1 — INTERIM speech reacts while the
      // assistant talks. Final results arrive 1-2 s late; by then the
      // engine has talked over the user. Here a PARTIAL that classifies
      // as a real interruption (control verb, or a burst of fresh
      // vocabulary; echo streak raises the bar so the speaker's own echo
      // never trips it) cuts playback IMMEDIATELY. The engine still
      // finalizes the utterance behind this and routes it below.
      if (interimTxt && busyRef.current && stateRef.current === 'speaking' && !finalRef.current) {
        const partial = interimTxt.replace(WAKE_PREFIX_RE, '').replace(/\s+/g, ' ').trim()
        if (partial && isBargeIn({ partial, speaking: lastSpokenRef.current, echoStreak: echoStreakRef.current })) {
          echoStreakRef.current = 0
          bargedRef.current = true
          // floor to the user: kill playback + retire the sentence pipeline
          speakSeqRef.current += 1
          stopAllSpeech() // barge-in: one voice only — kill audio + browser + pending TTS
          chimeListen()
          setState('listening')
          // the partial lands visibly; the final below replaces it
          setTurns((ts) => {
            const last = ts[ts.length - 1]
            if (last?.role === 'you' && last.partial) {
              const next = ts.slice(0, -1)
              next.push({ role: 'you', text: partial, partial: true })
              return next
            }
            return [...ts.slice(-9), { role: 'you', text: partial, partial: true }]
          })
        } else if (partial && partialLooksEcho(partial, lastSpokenRef.current)) {
          echoStreakRef.current += 1 // this speech turn has heard echoes
        }
      }
      // v138/v142 BARGE-IN, PHASE 2 — the FINAL result routes the turn.
      // Two entry states, one outcome:
      //  • still 'speaking' (phase 1 never tripped): the v138 echo
      //    filter (midSpeechInterject) decides — echoes never route.
      //  • phase 1 latched a bargedRef interrupt (audio already cut,
      //    state already 'listening'): the user has the floor, so the
      //    finalized words ROUTE unconditionally — re-testing the echo
      //    filter here would drop the interrupt we already honored.
      if (finalTxt && busyRef.current && !finalRef.current
          && (stateRef.current === 'speaking' || bargedRef.current)) {
        const fromLatch = bargedRef.current
        bargedRef.current = false // served either way; do not latch twice
        const clean = finalTxt.replace(WAKE_PREFIX_RE, '').replace(/\s+/g, ' ').trim()
        if (clean && (fromLatch || midSpeechInterject(clean, lastSpokenRef.current))) {
          // duck the audio NOW — the person gets the floor (v139: the
          // sentence pipeline retires too; queued chunks never play)
          echoStreakRef.current = 0
          speakSeqRef.current += 1
          stopAllSpeech() // barge-in: one voice only — kill audio + browser + pending TTS
          chimeListen()
          setTurns((ts) => [...ts.slice(-9), { role: 'you', text: clean }])
          void handleUtteranceRef.current?.(clean)
        }
        return // echoes never route
      }
      // a FINAL result is a turn — route it now (while the mic keeps
      // running). handleUtterance replaces the live partial with the
      // final 'you' turn, so this only chimes and dispatches.
      if (finalTxt && !busyRef.current) {
        const clean = finalTxt.replace(WAKE_PREFIX_RE, '').replace(/\s+/g, ' ').trim()
        if (clean) {
          chimeListen()
          void handleUtteranceRef.current?.(clean)
        }
      }
    }
    r.onerror = (e: Event & { error?: string }) => {
      // no-speech between turns is NORMAL — clear the partial and keep
      // listening. Real failures (not-allowed / service-not-allowed /
      // audio-capture) surface once and fall back to typed input.
      const kind = e.error ?? ''
      setTurns((ts) => (ts[ts.length - 1]?.partial ? ts.slice(0, -1) : ts))
      if (kind === 'not-allowed' || kind === 'service-not-allowed' || kind === 'audio-capture') {
        // v157 FIX (phone audit IMG_0061): the error path called stopLive()
        // but never cleared the micLive REACT state — the panel kept the
        // rose "The mic is live — just talk" line above a dead mic, the
        // ERROR badge, AND the raw 'service-not-allowed' code. Three
        // contradictions in one panel. Now: the state flag clears with
        // the ref, and the message is human guidance, not an API code.
        setMicLiveS(false)
        const hint = kind === 'audio-capture'
          ? 'no microphone was found — connect one, then tap the orb to try again'
          : 'the browser blocked microphone access — allow the mic permission (the padlock icon in the address bar), then tap the orb to retry, or type below'
        setLastError(hint)
        stopLive()
        setState('error')
      }
      // 'network' during a live session → the onend restart heals it
    }
    r.onend = () => {
      // Chrome ends recognition after ~60 s of continuous audio or on
      // its own silence timeouts — if the mic should still be live,
      // restart a FRESH instance immediately. This is the fix for the
      // v130 "stuck on Listening forever with nothing running": the
      // engine can never die while the panel is open.
      // detach THIS instance first: it is dead, its handlers must go with
      // it (leaving them set is a leak — nothing could ever detach them).
      r.onresult = null
      r.onerror = null
      r.onend = null
      srRef.current = null
      // v145 ALWAYS-RESTART: while the mic is live the engine comes
      // back, busy turn or not. The old !busyRef gate starved the mic for
      // the WHOLE answer (Chrome ends the engine on its ~60 s cap or a
      // silence timeout mid-answer; the gate kept it dead until the turn
      // ended) — "it only hears for 2-3 seconds": you talk, one turn
      // routes, and the engine never returns until the answer finishes.
      // Results arriving mid-busy are already gated by busyRef inside
      // onresult (interim barge-in + the busy hold-off), and
      // handleUtterance's finally is still the second re-arm point.
      if (micLiveRef.current) {
        // startLiveRef() is idempotent and builds a CLEAN instance with its
        // own handlers (copying closures onto a hand-made instance could
        // leak an orphaned engine nothing could stop — v133b lesson).
        startLiveRef.current()
      }
    }
    srRef.current = r
    try { r.start() } catch { /* already started */ }
    // v142 TEST BRIDGE — drive the SAME onresult path the engine uses,
    // from tests/e2e (no mic in headless browsers). Feeding an event
    // here exercises the real barge-in classifiers, refs and routing;
    // nothing else in the app reads it.
    const w = window as unknown as { __socVoiceDebug?: {
      feed: (o: { interim?: string; final?: string }) => void
      kill: () => void // e2e: simulate Chrome ending the engine (onend fires, as in real timeouts)
      alive: () => boolean // e2e: is an engine instance alive right now
      dump: () => unknown // e2e: inspect the lecture session (step idx, awaiting, kc)
    } }
    w.__socVoiceDebug = {
      // e2e: end the engine the way Chrome does — handlers run, onend
      // fires, the restart path executes. This is EXACTLY the death the
      // v145 always-restart gate must heal (not a fake state flip).
      kill: () => { try { r.stop() } catch { try { r.abort() } catch { /* already dead */ } } },
      alive: () => !!srRef.current,
      dump: () => {
        const l = lectureRef.current
        return { stepIdx: l?.walkthrough?.stepIdx ?? null, steps: l?.walkthrough?.steps.length ?? null, awaiting: l?.awaitingAnswer ?? null, interrupted: l?.interrupted ?? null, kc: l?.kc?.idx ?? null, hasWalk: !!l?.walkthrough, lessonId: l?.lessonId ?? null, topicId: l?.walkthrough?.topicId ?? null, kcOffer: kcOfferRef.current }
      },
      feed: (o) => {
        const ev = {
          resultIndex: 0,
          results: [
            ...(o.interim ? [{ isFinal: false, 0: { transcript: o.interim } }] : []),
            ...(o.final ? [{ isFinal: true, 0: { transcript: o.final } }] : []),
          ],
        }
        r.onresult?.(ev as unknown as SREvent)
      },
    }
    return true
  }, [])

  const stopLive = useCallback(() => {
    const r = srRef.current
    srRef.current = null
    micLiveRef.current = false // a racing onend must not restart the engine
    // v145: the mic is going dark — the watchdog sleeps (and the
    // throttle history clears so the next session restarts freely)
    if (watchdogRef.current) { clearInterval(watchdogRef.current); watchdogRef.current = null }
    restartsRef.current = []
    if (!r) return
    r.onresult = null
    r.onerror = null
    r.onend = null // detached — no auto-restart from a deliberate stop
    try { r.abort() } catch { /* already ended */ }
    // clear any live partial so the transcript ends clean
    setTurns((ts) => (ts[ts.length - 1]?.partial ? ts.slice(0, -1) : ts))
  }, [])

  const setMicLive = useCallback((on: boolean) => {
    if (on) {
      setMicLiveS(true)
      micLiveRef.current = true
      if (srAvailable) {
        chimeListen()
        if (startLive()) setState('open')
        else setState('error')
      } else {
        // no SR (Firefox): press-to-talk through the server-ASR recorder
        setState('open')
      }
    } else {
      setMicLiveS(false)
      micLiveRef.current = false
      stopLive()
      setState('open')
    }
  }, [srAvailable, startLive, stopLive])

  /* ---------- the pipeline: utterance → intent → action → speech ---------- */

  /* v133: routeTurn is the routing body; handleUtterance wraps it with the
   * busy latch (live SR results hold off while a turn is being served) and
   * the relax back into the open+live state — so the conversation NEVER
   * dead-ends, no matter which branch the router took. */
  const routeTurn = useCallback(async (raw: string): Promise<void> => {
    const utterance = raw.trim()
    if (!utterance) return
    setState('thinking')
    const followupAnswer = voiceFollowupAnswer(utterance, { guideMode: storedGuideMode(), alertId: useSoc.getState().selectedAlertId ?? undefined, view: viewRef.current, stage: mentorStep, last: lastSpokenRef.current ?? undefined })
    if (followupAnswer) {
      appendAssistantTurn({ role: 'user', content: utterance })
      appendAssistantTurn({ role: 'assistant', content: followupAnswer, provider: 'deterministic' })
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: followupAnswer }])
      await speak(followupAnswer, { kind: 'lecture' })
      return
    }

    // 1. deterministic hop — lazy-loaded curriculum index
    const tracks = await loadAcademyTracks()
    const lessons: LessonRef[] = tracks.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))
    const narrationLive = audioRef.current?.src?.length ? true : false
    let cmd: VoiceCommand = routeVoiceCommand(utterance, lessons, {
      hasActiveNarration: narrationLive,
      currentView: viewRef.current,
      // v131: while the professor is teaching, control verbs + answers
      // belong to the lecture loop
      lectureLive: !!lectureRef.current,
      awaitingAnswer: !!lectureRef.current?.awaitingAnswer,
      dialogueState: readAssistantDialogueState(),
      history: readAssistantHistory().slice(-8),
    })

    // Conversational turns answer instantly — before walkthrough/KC/
    // mentor/question routing, with no AI call. Repeat falls through
    // so walkthrough/lecture repeat keeps its context.
    if (['hearing-check', 'greeting', 'clarify', 'thanks', 'stop', 'fresher-roadmap', 'teach-investigation', 'clarify-topic', 'correction', 'clarify-asr', 'follow-up', 'learn-topic'].includes(cmd.intent)) {
      if (cmd.intent === 'stop') {
        speakSeqRef.current += 1
        stopAllSpeech()
      }
      writeAssistantDialogueState(cmd.dialogueState)
      appendAssistantTurn({ role: 'user', content: utterance })
      appendAssistantTurn({ role: 'assistant', content: cmd.ack, provider: 'deterministic' })
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: cmd.ack }])
      await speak(cmd.ack)
      return
    }

    // 2. v138 STEP CONTROLS — a live walkthrough is paced by voice:
    //    next / previous / repeat / pause / resume. These are checked
    //    BEFORE the interrupt gate (they are commands, not questions).
    const lec = lectureRef.current
    if (lec?.walkthrough && !lec.awaitingAnswer) {
      const stepCmd = parseStepCommand(utterance)
      if (stepCmd) {
        const w = lec.walkthrough
        // v138: manual control → retire every in-flight auto-advance chain
        // FIRST (they also bump stepIdx; racing them double-skipped steps)
        walkGenRef.current += 1
        if (stepCmd === 'repeat') {
          await speak(lastSpokenRef.current ?? w.steps[w.stepIdx] ?? '', { kind: 'lecture', force: true })
        } else if (stepCmd === 'next') {
          if (w.stepIdx < w.steps.length - 1) {
            // v153 P1-B: a manual next while parked carries the walk
            // text-only — the step renders, the index advances, speech
            // rejoins if the provider recovers.
            w.stepIdx++
            lec.manualAdvance = true
            try { await speakWalkStep(lec) } finally { lec.manualAdvance = false }
          } else { await finishWalkthroughRef.current(lec) }
        } else if (stepCmd === 'prev') {
          if (w.stepIdx > 0) {
            w.stepIdx--
            lec.manualAdvance = true
            try { await speakWalkStep(lec) } finally { lec.manualAdvance = false }
          }
          else await speak('We are at the first step — say next to move ahead.', { kind: 'ack' })
        } else if (stepCmd === 'pause') {
          if (audioRef.current) audioRef.current.pause()
          setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: 'Paused. Say resume when you are ready.' }])
          lec.interrupted = true // holds the auto-advance; resume clears it
        } else if (stepCmd === 'resume') {
          lec.interrupted = false
          await speakWalkStep(lec)
        }
        syncLecture()
        return
      }
    }

    // 2a-bis v146: a live GRADED knowledge-check question — the next
    //    utterance is its answer (letters, ordinals, freeform), routed
    //    before anything else can steal it.
    if (lec?.kc && lec.awaitingAnswer && !INTERRUPT_QUESTION_RE.test(utterance)) {
      const letterIdx = spokenLetterToIndex(utterance)
      await submitKcAnswer(lec, letterIdx !== null && letterIdx < 4 ? String(letterIdx) : undefined,
        letterIdx === null || letterIdx >= 4 ? utterance : undefined)
      return
    }

    // 2b. v137: INTERRUPTIBLE TEACHING — while a lecture or walkthrough is
    //    live, a question-shaped utterance (that is not a control verb —
    //    those matched above) interrupts: answer it, then AUTO-RESUME the
    //    teaching from where it stopped. "Ask a question in the middle of
    //    the explanation, answer it, then continue."
    if (lec && !lec.awaitingAnswer && !lec.interrupted
      && INTERRUPT_QUESTION_RE.test(utterance) && !CONTROL_SHAPE_RE.test(utterance)) {
      // a bare "next/continue" already matched lecture controls above —
      // here it can only be a question, so answer + resume.
      await answerAndResume(utterance, lec)
      return
    }

    // 2c. v161: a pending Tier-2 confirmation card — the next utterance
    //     is its YES or NO (a clearly matched voice confirmation settles
    //     through the server; anything else just dismisses the card and
    //     routes normally). The server still validates the pending
    //     record: a wrong phrase never executes anything.
    if (pendingConfirm) {
      const said = utterance.trim().toLowerCase()
      if (/^(yes|yeah|yep|confirm|confirmed|do it|go ahead|approve|approved|yes please|proceed|okay do it|ok do it)\b/i.test(said)) {
        await settlePendingConfirm(true)
        return
      }
      if (/^(no|cancel|stop|don'?t|abort|nevermind|never mind|wait)\b/i.test(said)) {
        await settlePendingConfirm(false)
        return
      }
      // neither confirm nor reject → the card stays, the utterance routes
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: '(the confirmation card stays open — say yes to execute it, no to cancel)' }])
    }

    // 2d. v161: the MENTOR path — an investigation-shaped question about
    //     the live selection runs the dual-channel SSE mentor turn.
    if (!lec && /\b(this alert|this incident|teach me about this)\b/i.test(utterance)) { const a = voiceFollowupAnswer(utterance, { guideMode: storedGuideMode(), alertId: useSoc.getState().selectedAlertId ?? undefined, view: viewRef.current, stage: mentorStep }); if (a) { setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: a }]); await speak(a, { kind: 'lecture' }); return } }
    if (!lec && await tryMentorTurn(utterance)) return

    // 3. fuzzy hop — short command-like utterances the router read as
    //    questions get one AI classification before answering
    const questionish = /\?|\b(what|why|how|when|who|where|which|is|are|can|does|do|should|explain|describe|compare|difference|tell me about)\b/i.test(utterance)
    if (cmd.intent === 'ask' && !questionish && utterance.split(/\s+/).length <= 9) {
      try {
        const res = await fetch('/api/soc/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', [GUIDE_MODE_HEADER]: storedGuideMode() },
          body: JSON.stringify({ task: 'voice-command', payload: { utterance, dialogueState: readAssistantDialogueState(), history: readAssistantHistory().slice(-8) } }),
        })
        const j = (await res.json()) as { ok: boolean; data?: VoiceCommandData }
        if (j.ok && j.data && j.data.intent !== 'ask') {
          cmd = { intent: j.data.intent, target: j.data.target, question: j.data.question, ack: j.data.ack ?? '', dialogueState: j.data.dialogueState }
        }
      } catch { /* AI down — treat as question below */ }
    }

    // 4. execute
    switch (cmd.intent) {
      case 'navigate': {
        stopAllSpeech()
        setView(cmd.target as SocView)
        window.scrollTo({ top: 0 })
        appendAssistantTurn({ role: 'user', content: utterance })
        appendAssistantTurn({ role: 'assistant', content: cmd.ack, provider: 'deterministic' })
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: cmd.ack }])
        await speak(cmd.ack)
        return
      }
      case 'open-lesson': {
        const found = lessons.find((l) => l.title === cmd.target)
        if (found) {
          const track = tracks.find((t) => t.lessons.some((l) => l.title === found.title))
          const lesson = track?.lessons.find((l) => l.title === found.title)
          if (track && lesson) {
            const { setAcademySeed } = useSoc.getState()
            setAcademySeed({ trackCode: track.code, lessonId: lesson.id })
            setView('academy')
            setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Opening the lesson "${found.title}" in ${track.code}. Say "play the lesson" and I will read it aloud.` }])
            await speak(`Opening the lesson, ${found.title}. Say play the lesson, and I will read it aloud.`)
            return
          }
        }
        break // fall through to ask if the lesson vanished
      }
      case 'start-scenario': {
        setView('training')
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: cmd.ack }])
        await speak(cmd.ack)
        return
      }
      case 'narration-play':
      case 'narration-pause':
      case 'narration-resume':
      case 'narration-stop':
      case 'narration-next':
      case 'narration-prev': {
        narrationRemoteSend(cmd.intent.replace('narration-', '') as 'play' | 'pause' | 'resume' | 'stop' | 'next' | 'prev')
        const st: NarrationRemoteState = await narrationRemoteAwaitState()
        const honest = st.state === 'none'
          ? 'Nothing is playing right now. Open a lesson in the Academy and say play.'
          : cmd.ack
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: honest }])
        await speak(honest)
        return
      }
      case 'hearing-check':
      case 'greeting':
      case 'clarify':
      case 'thanks': {
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: cmd.ack }])
        await speak(cmd.ack)
        return
      }
      case 'stop': {
        speakSeqRef.current += 1
        stopAllSpeech()
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: cmd.ack || 'Stopped.' }])
        await speak(cmd.ack || 'Stopped.')
        return
      }
      case 'repeat': {
        const lec = lectureRef.current
        if (lec && !lec.walkthrough) { await speakPart(lec, true); return }
        const last = lastSpokenRef.current ?? lastAsk.current?.a
        const text = last ?? 'I have not said anything yet. Ask me a SOC question.'
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text }])
        await speak(text, { kind: 'ack', force: true }) // repeat once only
        return
      }
      case 'help': {
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: cmd.ack }])
        await speak(cmd.ack, { kind: 'lecture' })
        return
      }
      case 'dismiss': {
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: 'Okay, closing the assistant.' }])
        await speak('Okay, closing the assistant.')
        close()
        return
      }
      /* ---------- v131: the professor — college-teacher mode ---------- */
      case 'teach-course': {
        // "teach me the tier one course" → walk the WHOLE course lesson
        // by lesson from the first unfinished one
        const done = useSoc.getState().progress?.lessonsDone ?? []
        const start = firstOpenLesson(cmd.target ?? 'SOC-101', done, tracks)
          ?? { lessonId: tracks[0]!.lessons[0]!.id, title: tracks[0]!.lessons[0]!.title }
        const track = tracks.find((t) => t.code === cmd.target)
        const queue = (track?.lessons ?? []).map((l) => ({ lessonId: l.id, title: l.title }))
        await startLecture(start.lessonId, queue)
        return
      }
      case 'teach-topic': {
        // v137/v140: "teach me how to investigate an alert" (or
        // phishing / malware / threat intel / email analysis) → the
        // GUIDED WALKTHROUGH first: real evidence opened on screen, the
        // method spoken over it step by step; the course LECTURE is the
        // fallback when no live evidence exists for the topic.
        // v143: topic matching runs on the ASR-REPAIRED text — the raw
        // garble ("investigator fishing in Alexis") matches nothing;
        // the repaired ("investigate phishing analysis") matches live
        // phishing evidence and opens the real-time walkthrough.
        const wt = matchWalkthroughTopic(repairAsrUtterance(utterance) || utterance)
        const lessonCatalog: LessonRef[] = tracks.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))
        const targetLesson = findLessonByTitle(cmd.target, lessonCatalog)
        const targetLessonId = targetLesson ? lessonIdForTitle(targetLesson.title, tracks) : null
        if (wt) {
          const ok = await startWalkthrough(wt.id, targetLessonId)
          if (ok) return
          // no live evidence for that topic → fall through to the lecture
        }
        if (targetLessonId) {
          await startLecture(targetLessonId, null)
          return
        }
        // v140 NEVER DEAD-END: the router matched a teach intent but the
        // target did not resolve — pick the best lesson by title score
        // and teach it; only if the catalog itself is empty do we say so.
        const best = bestLessonForUtterance(utterance, lessonCatalog)
        const bestId = best ? lessonIdForTitle(best.title, tracks) : null
        if (best && bestId) {
          setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: `Teaching "${best.title}".` }])
          await startLecture(bestId, null)
          return
        }
        const msg = 'I could not match that to a lesson. Try "teach me phishing", "teach me alert triage", or say help.'
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: msg }])
        await speak(msg, { kind: 'bridge' })
        return
      }
      case 'lecture-next': {
        const lec = lectureRef.current
        if (!lec) break
        if (lec.partIdx < lec.parts.length - 1) {
          lec.partIdx++
          lec.awaitingAnswer = false
          finalRef.current = false
          await speakPart(lec)
        } else {
          await finishLecture(lec)
        }
        return
      }
      case 'lecture-repeat': {
        const lec = lectureRef.current
        if (lec) { await speakPart(lec, true); return }
        break
      }
      case 'lecture-easier':
      case 'lecture-harder': {
        const lec = lectureRef.current
        if (lec) {
          // re-lecture the SAME part at the adjusted level band
          lec.level = cmd.intent === 'lecture-easier'
            ? (lec.level === 'advanced' ? 'intermediate' : 'fresher')
            : (lec.level === 'fresher' ? 'intermediate' : 'advanced')
          await restartLecture(lec.lessonId, lec.level, lec.courseLessonQueue)
          return
        }
        break
      }
      case 'lecture-answer': {
        const lec = lectureRef.current
        if (lec?.awaitingAnswer) {
          // v138: a walkthrough's comprehension check grades through its
          // own path (which continues the walk); a lecture part uses the
          // lecture grader.
          if (lec.walkthrough) await gradeWalkCheck(lec, cmd.target, cmd.question)
          else await gradeAnswer(lec, cmd.target, cmd.question)
        }
        return
      }
      /* ---------- v146: the graded knowledge check ---------- */
      case 'quiz-me': {
        // a live KC session: the utterance is an ANSWER to the current question
        const lec = lectureRef.current
        if (lec?.kc && lec.awaitingAnswer) {
          const letterIdx = spokenLetterToIndex(utterance)
          await submitKcAnswer(lec, letterIdx !== null && letterIdx < 4 ? String(letterIdx) : undefined,
            letterIdx === null || letterIdx >= 4 ? utterance : undefined)
          return
        }
        // parked offer from a finished walkthrough → run that lesson's check
        const offered = kcOfferRef.current
        kcOfferRef.current = null
        if (offered) {
          await runKnowledgeCheck(offered)
          return
        }
        // no offer parked: quiz the best-matching lesson from the words
        const lessonCatalog: LessonRef[] = tracks.flatMap((t) => t.lessons.map((l) => ({ code: t.code, title: l.title })))
        const best = bestLessonForUtterance(utterance, lessonCatalog)
        if (best) {
          const id = lessonIdForTitle(best.title, tracks)
          if (id) { await runKnowledgeCheck(id); return }
        }
        const msg = 'Nothing to quiz yet — say teach me phishing first, then quiz me to bank the lesson.'
        setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: msg }])
        await speak(msg, { kind: 'bridge' })
        return
      }
      case 'ask':
      default:
        break
    }

    // 5. the question path — the ask-question tutor, with follow-up memory
    const question = cmd.question ?? utterance
    const isFollowup = FOLLOWUP_RE.test(question) && lastAsk.current
    const context = isFollowup ? lastAsk.current : undefined
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [GUIDE_MODE_HEADER]: storedGuideMode() },
        body: JSON.stringify({ task: 'ask-question', payload: { question, context, guideMode: storedGuideMode(), view: viewRef.current, seat: useSoc.getState().seatMode, alertId: useSoc.getState().selectedAlertId ?? undefined, history: readAssistantHistory().slice(-8), dialogueState: readAssistantDialogueState() } }),
      })
      const j = (await res.json()) as { ok: boolean; source?: string; data?: AskQuestionData; error?: string }
      if (!j.ok || !j.data) throw new Error(j.error ?? 'the tutor could not answer')
      lastAsk.current = { q: question, a: j.data.answer }
      appendAssistantTurn({ role: 'user', content: question })
      appendAssistantTurn({ role: 'assistant', content: j.data.answer, provider: j.data.provider })
      writeAssistantDialogueState(j.data.dialogueState)
      if (j.data.navigate) { stopAllSpeech(); setView(j.data.navigate as SocView); window.scrollTo({ top: 0 }) }
      chimeAnswer()
      setTurns((ts) => [...ts.slice(-9), {
        role: 'assistant', text: j.data!.answer,
        study: j.data!.study, terms: j.data!.terms, fallback: j.source === 'fallback' && j.data!.provider === 'deterministic' && Boolean(j.data!.providerError), providerError: j.data!.providerError,
      }])
      await speak(j.data.answer, { kind: 'ack' })
    } catch (e) {
      const fallback = socTeachingAnswer(question, { guideMode: storedGuideMode(), alertId: useSoc.getState().selectedAlertId ?? undefined, view: viewRef.current, stage: mentorStep, last: lastSpokenRef.current ?? undefined })
      setLastError(e instanceof Error ? e.message : 'the tutor could not answer')
      setTurns((ts) => [...ts.slice(-9), { role: 'assistant', text: fallback }])
      await speak(fallback, { kind: 'lecture' })
    }
     
  }, [speak, setView, startLecture, speakPart, gradeAnswer, restartLecture, finishLecture, submitKcAnswer, runKnowledgeCheck, tryMentorTurn, settlePendingConfirm, pendingConfirm])

  const handleUtterance = useCallback(async (raw: string): Promise<void> => {
    const utterance = raw.trim()
    if (!utterance) return
    stopAllSpeech() // a new question takes the floor — old voice stops now
    busyRef.current = true // one turn at a time — live results hold off
    // the final text replaces any live partial for this turn
    setTurns((ts) => {
      const last = ts[ts.length - 1]
      if (last?.role === 'you' && last.partial && utterance.startsWith(last.text.slice(0, 12))) {
        const next = ts.slice(0, -1)
        next.push({ role: 'you', text: utterance })
        return next
      }
      return [...ts.slice(-9), { role: 'you', text: utterance }]
    })
    try {
      await routeTurn(utterance)
    } finally {
      busyRef.current = false
      // v133 relax: whatever happened above, land back in a listening
      // posture — the mic (if live) keeps running; the panel never
      // dead-ends on "Listening…" with nothing behind it. If the engine
      // died mid-turn, this is the second re-arm point.
      if (micLiveRef.current && !srRef.current) startLiveRef.current()
      if (stateRef.current !== 'idle' && stateRef.current !== 'error') {
        setState('open')
      }
    }
  }, [routeTurn])

  /* ---------- orb press: toggle the live mic / press-to-talk ---------- */

  const uploadTake = useCallback(async (take: RecorderTake) => {
    setState('thinking')
    try {
      const res = await fetch('/api/soc/tutor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio_base64: take.wavBase64 }),
      })
      const j = (await res.json()) as { ok: boolean; text?: string; message?: string; code?: string }
      // 'no-speech' (silence/noise take): the server's message says the mic
      // heard nothing — re-sending the same audio can never succeed, and the
      // orb surfaces the real cause instead of a misleading retry hint.
      if (!j.ok || !j.text) {
        // v206 VOICE-FALLBACK: no AI key on this host (503 'not-configured')
        // — a retry of the SAME take can never succeed, so instead of a
        // dead "Tap to retry" the panel lands back OPEN with a hint: the
        // typed-input path stays one tap away. The cooldown flag keeps
        // the next take from paying the same 503 round-trip.
        if (j.code === 'not-configured') {
          markServerTtsDown('not-configured')
          setLastError('voice AI is not configured on this host — type your question instead')
          setState('open')
          return
        }
        throw new Error(j.message ?? 'transcription failed')
      }
      await handleUtterance(j.text)
    } catch (e) {
      setLastError(e instanceof Error ? e.message : 'transcription failed')
      setState('error')
    }
  }, [handleUtterance])

  const press = useCallback(() => {
    setLastError(null)
    if (stateRef.current === 'recording') {
      void rec.stop()
      return
    }
    if (stateRef.current === 'speaking') {
      // barge-in: pressing while speaking stops the audio immediately
      // (v139: and retires the sentence pipeline — no queued chunks)
      speakSeqRef.current += 1
      stopAllSpeech() // press barge-in kills every voice
    }
    if (srAvailable) {
      // v133: the orb IS the mic toggle — press arms the live engine
      // (the panel shows the live transcript as you speak); press while
      // already live is a no-op (the mic is already routing speech).
      chimeListen()
      setMicLive(true)
    } else {
      chimeListen()
      setState('recording')
      rec.start({ autoStop: true, onFinish: (info) => {
        if (!info?.take) {
          setState('open')
          if (info?.reason === 'nospeech') setLastError('nothing heard — hold the orb and speak')
          return
        }
        void uploadTake(info.take)
      } })
    }
  }, [srAvailable, rec, setMicLive, uploadTake])

  /* ---------- panel / mode toggles ---------- */

  const open = useCallback(() => {
    setLastError(null)
    // v138 SESSION RESUME: reopening the panel while a lecture/walkthrough
    // session is parked (closed mid-teach) resumes it — the teacher picks
    // the thread back up instead of silently forgetting the lesson.
    if (srAvailable) setMicLive(true)
    else setState('open')
    const lec = lectureRef.current
    if (lec && (lec.walkthrough || lec.parts.length) && !lec.awaitingAnswer) {
      void (async () => {
        await speak(resumeFiller(interruptCount.current + 1), { kind: 'bridge' })
        if (lec.walkthrough) await speakWalkStep(lec)
        else await speakPart(lec)
      })()
    }
  }, [srAvailable, setMicLive, speak, speakWalkStep, speakPart])

  const close = useCallback(() => {
    setMicLiveS(false)
    micLiveRef.current = false
    stopLive()
    speakSeqRef.current += 1 // retire any in-flight sentence pipeline
    stopAllSpeech() // closing the hub kills every voice
    // v138: closing mid-teach PARKS the session (does not discard it):
    // the parked chain checks this flag before each next step, and open()
    // resumes it. 'Continue teaching' = open the panel again.
    const lec = lectureRef.current
    if (lec?.walkthrough) lec.interrupted = true
    busyRef.current = false
    setNowSpeaking(null)
    setState('idle')
  }, [stopLive])

  const stopEverything = useCallback(() => {
    // v137: a REAL stop — kills the in-flight TTS fetch, the playing
    // audio AND the lecture/walkthrough quiz gate, so "stop" means
    // silence + a clean slate, not "finish what you were saying".
    // v139: halts the sentence pipeline too — later chunks never play.
    speakSeqRef.current += 1
    speakAbortRef.current?.abort()
    speakAbortRef.current = null
    stopAllSpeech() // STOP means silence: audio + browser + pending TTS, app-wide
    const lec = lectureRef.current
    if (lec) {
      lec.awaitingAnswer = false
      finalRef.current = false
      // v141 STOP FIX: the lecture PARKS (was: un-parked) — the v139
      // chains checked `interrupted` to stop advancing but stopEverything
      // cleared the flag, resurrecting the auto-advance after a stop.
      lec.interrupted = true
    }
    narrationRemoteSend('stop')
    // STOP means fully stopped: mic OFF too. Leaving recognition live let
    // echo/next speech restart the assistant, so STOP looked broken and
    // the panel stayed on MIC LIVE. User taps mic/orb to talk again.
    setMicLiveS(false)
    micLiveRef.current = false
    stopLive()
    busyRef.current = false
    bargedRef.current = false
    haltRef.current = true
    walkGenRef.current += 1
    setNowSpeaking(null)
    setState('idle')
  }, [stopLive])

  /** v137: persist the learner's persona/speed pick; takes effect on
   *  the NEXT spoken sentence (no re-fetch of anything already playing).
   *  v160: an accent (recognitionLang) change ALSO re-arms the live
   *  engine — the SR locale can only be set at construction, so the
   *  engine is stopped and restarted (if the mic is live) to load the
   *  new accent model immediately, not on the next open(). */
  const setVoiceSettings = useCallback((s: VoiceSettings) => {
    const prevLang = voiceRef.current.recognitionLang
    const clean = writeVoiceSettings(s)
    voiceRef.current = clean
    setVoiceSettingsS(clean)
    if (clean.recognitionLang !== prevLang && micLiveRef.current && srRef.current) {
      // rebuild the recognizer under the new locale: stop() runs the
      // onend auto-restart guard off, then startLive() re-arms fresh.
      try { srRef.current.onend = null; srRef.current.onresult = null; srRef.current.stop() } catch { /* already dead */ }
      srRef.current = null
      startLiveRef.current()
    }
  }, [])

  // v133: bind the engine self-reference (the onend auto-restart must
  // always call the CURRENT startLive, never a stale closure).
  useEffect(() => {
    startLiveRef.current = () => startLive()
  }, [startLive])

  // v133: bind the ref AFTER handleUtterance exists (the live engine's
  // onresult closes over the ref, not the callback, so restarts always
  // dispatch to the current routing closure).
  useEffect(() => {
    handleUtteranceRef.current = (u: string) => handleUtterance(u)
    return () => { handleUtteranceRef.current = null }
  }, [handleUtterance])

  // release the mic + audio on unmount
  useEffect(() => {
    micLiveRef.current = false // ensure the SR onend restart lets go
    stopLive()
    return () => {
      if (watchdogRef.current) { clearInterval(watchdogRef.current); watchdogRef.current = null }
      if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = '' }
    }
  }, [stopLive])

  const pauseSpeech = useCallback(() => {
    try { audioRef.current?.pause() } catch { /* noop */ }
    try { window.speechSynthesis?.pause() } catch { /* noop */ }
    setNowSpeaking((n) => (n ? { ...n, paused: true } : n))
  }, [])
  const resumeSpeech = useCallback(() => {
    try { void audioRef.current?.play() } catch { /* noop */ }
    try { window.speechSynthesis?.resume() } catch { /* noop */ }
    setNowSpeaking((n) => (n ? { ...n, paused: false } : n))
  }, [])
  const repeatLast = useCallback(() => { if (lastSpokenRef.current) void speak(lastSpokenRef.current, { kind: 'lecture', force: true }) }, [speak])

  return {
    state, turns, srAvailable, micLive, lastError,
    nowSpeaking, pauseSpeech, resumeSpeech, repeatLast,
    open, close, setMicLive, press, stopEverything,
    say: (u: string) => { void handleUtterance(u) },
    lectureLive,
    voiceSettings, setVoiceSettings,
    interruptible: !!lectureRef.current && !lectureRef.current.awaitingAnswer,
    walkthroughLive: !!lectureRef.current?.walkthrough,
    walkState,
    // v138: click-driving a live walkthrough (the buttons under the tracker)
    stepWalk: (dir) => { void handleUtterance(dir === 'next' ? 'next' : dir === 'prev' ? 'previous' : 'repeat') },
    /* ---------------- v161 V4 mentor additions ---------------- */
    mentorMode,
    setMentorMode,
    mentorLevel,
    setMentorLevel,
    mentorStep,
    setMentorStep: (n: number) => setMentorStep(Math.max(1, Math.min(10, Math.round(n)))),
    mentorDisplay,
    pendingConfirm,
    settlePendingConfirm,
    lastLatencyMs,
  }
}

/* ---------------- the UI: orb + panel ---------------- */

/** v134: mounted-gate — the portal renders only after mount. Returning
 *  `null` on the server but a button on the client's first render is a
 *  hydration mismatch (React #418); the orb appears one frame later on
 *  the very first load and never flickers after.
 *  v136: reimplemented with useSyncExternalStore — server snapshot false,
 *  client snapshot true, ZERO setState — same guarantee without the
 *  cascading render the react-hooks/set-state-in-effect rule flags. */
function useMounted(): boolean {
  const subscribeNoop = () => () => {}
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

/* ============================================================
 * v152 PhoneFabChooser — ONE floating button on phones (<sm).
 * The two assistants used to render two overlapping circles at the
 * same corner (the phone audit: voice orb + copilot orb both at
 * left=0). Instead of stacking them, this single FAB opens a small
 * chooser sheet: "Voice assistant" / "AI copilot" — the user taps
 * the one they want. 56px target, safe-area aware, sm+ hidden.
 * ============================================================ */
function PhoneFabChooser({
  openVoice,
  voiceLabel,
  voiceBusy,
  onLectureLive,
}: {
  openVoice: () => void
  voiceLabel: string
  voiceBusy: boolean
  onLectureLive: boolean
}) {
  const [open, setOpen] = useState(false)
  // dismiss on outside tap / Escape — same contract as the More sheet
  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => {
      const root = document.getElementById('phone-fab-root')
      if (root?.contains(e.target as HTMLElement)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div id="phone-fab-root" className="relative ml-auto mr-3 flex w-fit justify-end sm:hidden">
      {/* v158: the chooser sheet is a fixed-position overlay OUTSIDE the
          FloatSlot geometry — it must not inherit the slot's click-through
          band semantics; it is fully interactive on its own. */}
      {open ? (
        <div
          role="dialog"
          aria-label="Choose an assistant"
          className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),4.75rem)+3.75rem)] z-[71] overflow-hidden rounded-lg border border-sd-line bg-sd-surface shadow-[var(--shadow-elevated)] sm:hidden"
        >
          <p className="border-b border-sd-line px-4 py-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-sd-sec-dim">Choose an assistant</p>
          <div className="grid grid-cols-2 gap-1.5 p-2">
            <button
              type="button"
              onClick={() => { setOpen(false); openVoice() }}
              aria-label={voiceLabel}
              className="press flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2 py-2.5 text-center"
            >
              <Mic className={cn('h-4 w-4', voiceBusy ? 'text-sd-sevcrit' : 'text-sd-cobalt')} aria-hidden />
              <span className="text-[11.5px] font-medium leading-tight text-sd-ink">Voice assistant</span>
              <span className="text-[10px] leading-tight text-sd-sec-mid">{voiceBusy ? 'live — tap to return' : 'talk, teach, command'}</span>
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); toggleCopilot() }}
              aria-label="Open AI copilot"
              className="press flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2 py-2.5 text-center"
            >
              <Sparkles className="h-4 w-4 text-sd-sec" aria-hidden />
              <span className="text-[11.5px] font-medium leading-tight text-sd-ink">AI copilot</span>
              <span className="text-[10px] leading-tight text-sd-sec-mid">ask, analyze, advise</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* single combined FAB — restrained matte graphite/paper button */}
      <button
        type="button"
        data-testid="phone-assistant-fab"
        aria-label={open ? 'Close the assistant chooser' : 'Open the assistant chooser — voice or AI copilot'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'press relative flex h-11 w-11 items-center justify-center rounded-full border shadow-[var(--shadow-elevated)] transition-colors',
          voiceBusy
            ? 'border-sd-sevcrit bg-sd-sevcrit-btn text-white'
            : 'border-sd-line bg-sd-surface text-sd-ink hover:bg-sd-surface2',
        )}
      >
        {voiceBusy ? <AudioLines className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4 text-sd-cobalt" aria-hidden />}
      </button>
    </div>
  )
}

export function VoiceHub(): React.ReactElement | null {
  const a = useVoiceAssistant()
  const speech = useSyncExternalStore(subscribeSpeech, getSpeechSnapshot, getSpeechSnapshot)
  const mounted = useMounted()
  // PersonaPlex (optional self-hosted full-duplex) + Nemotron status.
  // Honest labelling: PersonaPlex mode is offered only when an
  // external GPU server is configured; otherwise Nemotron voice is
  // the live stack and PersonaPlex shows as not configured.
  const [pp, setPp] = useState<{ configured: boolean; sessionUrl: string | null; blockedReason: string | null; voice: string } | null>(null)
  const [ppState, setPpState] = useState<'idle' | 'connecting' | 'connected' | 'unreachable'>('idle')
  const [examLive, setExamLive] = useState(false)
  useEffect(() => {
    const check = () => setExamLive(document.documentElement.getAttribute('data-session-live') === 'exam')
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-session-live'] })
    return () => mo.disconnect()
  }, [])
  useEffect(() => {
    // Cert lock: UI hides during exam, but the hook/mic would keep
    // running behind it — stop speech + mic immediately.
    if (examLive) a.stopEverything()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examLive])
  useEffect(() => {
    let live = true
    fetch('/api/soc/voice/status', { headers: { [GUIDE_MODE_HEADER]: storedGuideMode() } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (live && j?.personaplex) setPp(j.personaplex) })
      .catch(() => { /* status is advisory; Nemotron voice still works */ })
    return () => { live = false }
  }, [])
  const tryPersonaPlex = () => {
    if (!pp?.sessionUrl) return
    setPpState('connecting')
    try {
      const ws = new WebSocket(pp.sessionUrl)
      const timer = setTimeout(() => { try { ws.close() } catch { /* noop */ } setPpState('unreachable') }, 8000)
      ws.onopen = () => { clearTimeout(timer); setPpState('connected') }
      ws.onerror = () => { clearTimeout(timer); setPpState('unreachable') }
    } catch { setPpState('unreachable') }
  }
  // v144: the transcript is a chat — new turns (answers, partials,
  // step changes) arrive at the BOTTOM; the view follows instead of
  // waiting for a manual scroll. Stick-to-bottom: if the user scrolled
  // UP to reread history, an autoscroll would yank them — so follow
  // only while they are already near the bottom.
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pinnedRef = useRef(true)
  const [pinned, setPinned] = useState(true)
  const scrollToLatest = useCallback((smooth = true) => {
    const el = scrollRef.current; if (!el) return
    pinnedRef.current = true; setPinned(true)
    requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }))
  }, [])
  useEffect(() => {
    if (!pinnedRef.current) return
    const el = scrollRef.current
    if (!el) return
    const id = requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }))
    return () => cancelAnimationFrame(id)
  }, [a.turns, a.mentorDisplay, a.state, a.nowSpeaking?.sentence])
  // v146 DRAGGABLE + MINIMIZABLE — the hub window is a floating panel,
  // not a corner fixture: pointer-drag it anywhere (position persisted
  // per-browser), and minimize it to a mini-pill while the session keeps
  // running (mic stays live, teaching keeps talking, transcript waits).
  const [hubLayout, setHubLayout] = useState<HubLayout>(() => readHubLayout())
  const layoutRef = useRef(hubLayout)
  useEffect(() => { layoutRef.current = hubLayout }, [hubLayout])
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)
  const hubRef = useRef<HTMLDivElement | null>(null)
  const onDragStart = (e: React.PointerEvent) => {
    // drag from the header bar only (buttons stay clickable); the panel
    // becomes inert while dragged so no click fires on drop
    if ((e.target as HTMLElement).closest('button, input, a, [role="button"]')) return
    const el = hubRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: rect.left, origY: rect.top }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }
  const onDragMove = (e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d) return
    setHubLayout({ ...layoutRef.current, ...clampHub(d.origX + (e.clientX - d.startX), d.origY + (e.clientY - d.startY), hubRef.current) })
  }
  const onDragEnd = () => {
    if (!dragRef.current) return
    dragRef.current = null
    setHubLayout((l) => {
      // clamp on drop too — the persisted position must re-open the
      // panel fully inside the viewport next session, on any screen
      const clean = { ...l, ...clampHub(l.x, l.y, hubRef.current) }
      writeHubLayout(clean) // persist the dropped position
      return clean
    })
  }
  // v146: a tiny threshold before a press counts as a drag vs. a click —
  // the header's click targets (minimize etc.) must stay tappable.
  const toggleMinimize = () => {
    const next = { ...layoutRef.current, minimized: !layoutRef.current.minimized }
    setHubLayout(next)
    writeHubLayout(next)
  }
  // v222 P1-5 (unified AI drawer): the Copilot drawer's "Voice practice"
  // entry opens this hub — un-minimize (and remember the layout).
  useEffect(() => {
    const open = () => {
      if (!layoutRef.current.minimized) return
      const next = { ...layoutRef.current, minimized: false }
      setHubLayout(next)
      writeHubLayout(next)
    }
    window.addEventListener('soc:voice-open', open)
    return () => window.removeEventListener('soc:voice-open', open)
  }, [setHubLayout])
  const [recLevel, setRecLevel] = useState(0)
  // v137: the voice settings popover (persona + speed)
  const [showSettings, setShowSettings] = useState(false)
  // the fallback recorder exposes a level — animate the ring with it
  // (reset happens in the cleanup, when capture ends)
  useEffect(() => {
    if (a.state !== 'recording') return
    const t = setInterval(() => setRecLevel(Math.random()), 180)
    return () => { clearInterval(t); setRecLevel(0) }
  }, [a.state])

  const pendingCardOpen = !!a.pendingConfirm
  const listening = a.state === 'listening' || a.state === 'recording' || (a.state === 'open' && a.micLive)
  const orbLabel: Record<VoiceHubState, string> = {
    idle: 'Voice assistant — tap to talk',
    open: a.micLive ? 'Listening — just talk, no wake word needed' : 'Tap to talk',
    listening: 'Heard you…',
    recording: 'Recording… tap to send',
    thinking: 'Thinking…',
    speaking: 'Speaking… tap to barge in',
    error: 'Tap to retry',
  }

  const orb = (
    <button
      onClick={() => (a.state === 'idle' ? a.open() : a.press())}
      aria-label={orbLabel[a.state]}
      data-testid="voice-hub-orb"
      // v152: below sm the combined FAB owns this corner — the direct orb
      // would duplicate/overlap it. sm+ keeps the classic voice orb.
      className={cn(
        'group relative hidden h-12 w-12 items-center justify-center rounded-full border shadow-lg transition-all duration-300 sm:flex',
        a.state === 'idle' && 'border-sd-cobalt/40 bg-sd-surface/90 text-sd-cobalt-text hover:border-sd-cobalt-deep hover:shadow-sd-cobalt/20',
        (a.state === 'listening' || a.state === 'recording' || (a.state === 'open' && a.micLive)) && 'border-sd-sevcrit bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft scale-110',
        a.state === 'thinking' && 'border-sd-sevhigh/60 bg-sd-surface/90 text-sd-sevhigh',
        a.state === 'speaking' && 'border-sd-cobalt-deep bg-sd-cobalt/15 text-sd-cobalt-pale scale-105',
        a.state === 'error' && 'border-sd-sevcrit-btn-soft/60 bg-sd-surface/90 text-sd-sevcrit',
        a.state === 'open' && !a.micLive && 'border-sd-cobalt/60 bg-sd-surface/90 text-sd-cobalt-pale',
      )}
    >
      {/* ambient pulse rings */}
      {listening ? (
        <span
          className={cn('absolute inset-0 rounded-full border-2 animate-ping', a.state === 'open' ? 'border-sd-sevcrit-btn/40' : 'border-sd-sevcrit/60')}
          style={recLevel ? { transform: `scale(${1 + recLevel * 0.35})` } : undefined}
        />
      ) : null}
      {a.state === 'speaking' ? <span className="absolute inset-0 animate-ping rounded-full border-2 border-sd-cobalt-deep/40" /> : null}
      {a.state === 'thinking' ? <span className="absolute inset-0 animate-spin rounded-full border-2 border-sd-sevhigh/30 border-t-sd-sevhigh/80" /> : null}
      {a.state === 'idle' || (a.state === 'open' && !a.micLive) ? <Mic className="h-5 w-5" /> : a.state === 'open' ? <AudioLines className="h-5 w-5 animate-pulse" /> : a.state === 'speaking' ? <Volume2 className="h-5 w-5" /> : a.state === 'thinking' ? <span className="font-mono text-[10px] font-bold">AI</span> : <Mic className="h-5 w-5 animate-pulse" />}
      {/* idle hint dot */}
      {a.state === 'idle' ? <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sd-cobalt-deep shadow shadow-sd-cobalt-deep/60" /> : null}
    </button>
  )

  const panelOpen = a.state !== 'idle'
  if (!mounted || typeof document === 'undefined' || examLive) return null
  // v135 FIX: the idle orb was portaled to <body> as a FLOW child — it
  // rendered below all content at y=viewport-height, i.e. OFF-SCREEN on
  // phones. v135 layout: phones get the orb at the BOTTOM-LEFT corner
  // (copilot keeps bottom-right above it — two corners, no stacking over
  // the Queue/Detail/Actions tab row); sm+ keeps the classic bottom-right.
  // v152: PHONES get ONE combined FAB — tap it and a chooser sheet opens
  // (Voice assistant / AI copilot), so the two circles never overlap and
  // never stack; sm+ keeps the direct voice orb (the copilot has its own
  // corner there).
  if (!panelOpen) {
    return createPortal(
      <FloatSlot>
        <div className="flex justify-start sm:justify-end">
          {orb}
          <PhoneFabChooser
            openVoice={() => (a.state === 'idle' ? a.open() : a.press())}
            voiceLabel={orbLabel[a.state]}
            voiceBusy={a.state !== 'idle'}
            onLectureLive={a.lectureLive || a.walkthroughLive}
          />
        </div>
      </FloatSlot>,
      document.body,
    )
  }

  // v146: MINIMIZED — the session stays alive (mic, teaching, quiz
  // gates) behind a mini-pill: a tap restores the full panel exactly
  // where it was. Closing/killing is the X button, as before.
  // v191 FIX (phone audit): when NO drag position was stored (x/y = -1)
  // the pill rendered with NO positioning at all — it fell into the
  // document flow at the body bottom = y=viewport-height, i.e. fully
  // OFF-SCREEN. Minimizing on a phone made the assistant vanish with
  // no way back (the FAB branch is not rendered while a session is
  // live). Now the un-dragged pill anchors to the bottom-right corner
  // like the panel itself, above the phone tab bar + safe area.
  if (hubLayout.minimized) {
    const pos = hubLayout.x >= 0 && hubLayout.y >= 0 ? { left: hubLayout.x, top: hubLayout.y } : undefined
    return createPortal(
      <div
        className="va-sheet-min flex justify-end"
        style={pos
          ? { position: 'fixed', left: pos.left, top: pos.top, bottom: 'auto', right: 'auto', zIndex: 80 }
          : { position: 'fixed', bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))', right: '1.25rem', zIndex: 80 }}
        data-testid="voice-hub"
      >
        <button
          onClick={toggleMinimize}
          title="Voice assistant is minimized — tap to restore the panel"
          aria-label="Restore the voice assistant panel"
          data-testid="voice-hub-mini"
          className={cn(
            'group flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition-all duration-200',
            listening ? 'border-sd-sevcrit bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft' : 'border-sd-line-soft bg-sd-surface/85 text-sd-cobalt-text opacity-85 hover:opacity-100 hover:border-sd-cobalt/60',
          )}
        >
          {listening ? <AudioLines className="h-4 w-4 animate-pulse" /> : a.state === 'speaking' ? <Volume2 className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {listening ? <span className="absolute inset-0 animate-ping rounded-full border-2 border-sd-sevcrit/60" /> : null}
          {a.lectureLive || a.walkthroughLive ? <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sd-cobalt-mid shadow shadow-sd-cobalt-mid/60" /> : null}
        </button>
      </div>,
      document.body,
    )
  }

  // v146: position from the LAST DRAG (persisted); no drag yet = the
  // classic bottom-right corner via the CSS classes
  // v191 PHONE SHEET: below sm the panel is a bottom SHEET — anchored
  // ABOVE the phone tab bar (56px + safe area), full 94vw width, max
  // 55vh tall — not a desktop corner widget that squats over the tab
  // bar and the last list rows. sm+ keeps the draggable corner panel.
  // (CSSProperties rejects @media keys, so the phone twin is a class.)
  const posStyle = hubLayout.x >= 0 && hubLayout.y >= 0
    ? { left: hubLayout.x, top: hubLayout.y, right: 'auto', bottom: 'auto' }
    : undefined
  return createPortal(
    <div
      ref={hubRef}
      className="fixed va-sheet flex flex-col items-end gap-3 max-[639px]:items-stretch"
      // v157 FIX (phone audit): the panel bottom sat at 1.25rem — inside
      // the browser's bottom toolbar on phones, covering the typed-input
      // row and the send button. calc() + safe-area-inset-bottom lifts
      // the whole panel above the browser chrome (0 in browsers without
      // the inset).
      style={posStyle ? posStyle : { bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))', right: '1.25rem', zIndex: 80 }}
      data-testid="voice-hub"
    >
      {/* transcript panel — v191: phone sheet width 94vw + 55vh cap */}
      <div className="flex max-h-[82vh] w-[min(94vw,440px)] flex-col overflow-hidden rounded-lg border border-sd-line bg-sd-surface shadow-lg max-[639px]:max-h-[78vh]">
        <div
          className="flex items-center gap-1.5 border-b border-sd-line/80 px-2.5 py-2 sm:gap-2 sm:px-3.5"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          style={{ touchAction: 'none', cursor: 'grab' }}
          title="Drag to move the assistant anywhere on screen"
        >
          <AudioLines className="h-4 w-4 shrink-0 text-sd-cobalt-text" aria-hidden />
          {/* v157 FIX (phone audit): the title wrapped to two lines on
              phones, pushing the header row tall and squeezing the six
              controls into wrapped, overlapping rows. Single-line ellipsis
              + a shorter xs label keeps one compact row. */}
          <span className="truncate text-xs font-bold tracking-wide text-sd-ink">SOC Voice Assistant</span>
          {/* v141: LIVE STATE MACHINE — the visual feedback every
              production voice agent shows: listening (pulsing ring) /
              thinking (spinner) / speaking (equalizer bars) / error. */}
          <span
            data-testid="voice-state"
            className={cn(
              'flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider',
              a.state === 'speaking' && 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-text',
              a.state === 'thinking' && 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-fixed-text',
              a.state === 'open' && 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint-text',
              a.state === 'error' && 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft',
              a.state === 'idle' && 'border-sd-line-soft bg-sd-surface text-sd-sec-mid',
            )}
          >
            {a.state === 'speaking' ? (
              <span className="flex h-2.5 items-end gap-[1.5px]" aria-hidden>
                <span className="animate-pulse w-[2px] bg-sd-cobalt-deep" style={{ height: '60%', animationDuration: '0.9s' }} />
                <span className="animate-pulse w-[2px] bg-sd-cobalt-deep" style={{ height: '100%', animationDuration: '0.7s' }} />
                <span className="animate-pulse w-[2px] bg-sd-cobalt-deep" style={{ height: '75%', animationDuration: '1.1s' }} />
              </span>
            ) : a.state === 'thinking' ? (
              <span className="h-2.5 w-2.5 shrink-0 animate-spin rounded-full border border-sd-cobalt-mid border-t-transparent" aria-hidden />
            ) : a.state === 'open' ? (
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sd-mint opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-sd-mint" />
              </span>
            ) : null}
            {a.state}
          </span>
          {/* v157 FIX (phone audit): the walkthrough / lecture badges join
              the "ask anytime" chip as sm+ only — six shrinking controls in
              a ~370px header wrapped rows; phones carry the info in the
              state badge + the walk tracker below. */}
          {a.walkthroughLive ? <span className="hidden rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-cobalt-fixed-text sm:inline">guided walkthrough</span> : null}
          {a.lectureLive && !a.walkthroughLive ? <span className="hidden rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sd-sevhigh sm:inline">professor lecture live</span> : null}
          {a.interruptible && a.lectureLive ? <span className="hidden rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-text sm:inline">ask anytime — I resume after</span> : null}
          {/* v137: STOP — kills speech (fetch + audio) and clears quiz gates.
              v157 FIX (phone audit): hidden in the error state — an ERROR
              badge + an active STOP button reads as two live signals at
              once; in error nothing is playing, so STOP is a no-op that
              only deepens the contradiction. */}
          {a.state !== 'error' ? (
          <button
            onClick={a.stopEverything}
            title="Stop speaking now — aborts the current sentence, pauses the lecture, clears any pending quiz answer"
            aria-label="Stop speaking"
            data-testid="voice-stop"
            disabled={a.state === 'idle'}
            className={cn(
              'ml-auto flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-mono text-[9px] font-bold uppercase tracking-wider transition-colors',
              a.state === 'speaking'
                ? 'border-sd-sevcrit-btn/60 bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft hover:bg-sd-sevcrit-btn/25'
                : 'border-sd-line-soft bg-sd-surface text-sd-sec hover:border-sd-sec-dim hover:text-sd-ink-2',
            )}
          >
            <Square className="h-2.5 w-2.5 fill-current" aria-hidden /> Stop
          </button>
          ) : null}
          {/* v146: MINIMIZE — collapse to the mini-pill; the session
              (mic, teaching, quiz) keeps running behind it. */}
          <button
            onClick={toggleMinimize}
            title="Minimize — the assistant keeps listening; tap the pill to restore"
            aria-label="Minimize the voice assistant"
            data-testid="voice-minimize"
            className="shrink-0 rounded p-1 text-sd-sec-mid transition-colors hover:text-sd-cobalt-text"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setShowSettings((v) => !v)}
            title="Voice settings — persona and talking speed"
            aria-label="Voice settings"
            aria-expanded={showSettings}
            className={cn('shrink-0 rounded p-1 transition-colors', showSettings ? 'text-sd-cobalt-text' : 'text-sd-sec-mid hover:text-sd-sec-strong')}
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={a.close} title="Close the assistant" className="shrink-0 rounded p-1 text-sd-sec-mid hover:text-sd-sec-strong">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* v137: voice settings — persona picker (the five measured voices)
            + speed slider; persisted per-browser, effective on the next
            spoken sentence. */}
        {showSettings ? (
          <div className="border-b border-sd-line/80 bg-sd-surface/60 px-3.5 py-3" data-testid="voice-settings">
            <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text"><Gauge className="h-3 w-3" /> Voice &amp; speed</div>
            <div className="mt-2 grid gap-1.5">
              {VOICE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => a.setVoiceSettings({ ...a.voiceSettings, voice: p.id })}
                  className={cn(
                    'flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors',
                    a.voiceSettings.voice === p.id ? 'border-sd-cobalt/60 bg-sd-cobalt/10' : 'border-sd-line bg-sd-base/60 hover:border-sd-line-soft',
                  )}
                >
                  <span className={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', a.voiceSettings.voice === p.id ? 'bg-sd-cobalt-deep' : 'bg-sd-sec-dim')} />
                  <span>
                    <span className={cn('text-[11px] font-bold', a.voiceSettings.voice === p.id ? 'text-sd-cobalt-pale' : 'text-sd-ink-2')}>{p.label}</span>
                    <span className="block text-[10px] leading-snug text-sd-sec-mid">{p.character}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <span className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">speed</span>
              <input
                type="range"
                min={SPEED_FLOOR}
                max={SPEED_CAP}
                step={0.05}
                value={a.voiceSettings.speed}
                aria-label="Talking speed"
                onChange={(e) => a.setVoiceSettings({ ...a.voiceSettings, speed: Number(e.target.value) })}
                className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-sd-line accent-sd-cobalt"
              />
              <span className="w-10 text-right font-mono text-[10px] font-bold text-sd-cobalt-text">{a.voiceSettings.speed.toFixed(2)}×</span>
            </div>
            {/* v160: the recognition-accent picker — which accent model
                the speech recognizer loads. Default Indian English. */}
            <div className="mt-3 border-t border-sd-line/60 pt-2.5">
              <div className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">Understands my accent</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Recognition accent">
                {RECOGNITION_ACCENTS.map((ac) => (
                  <button
                    key={ac.lang}
                    type="button"
                    role="radio"
                    aria-checked={a.voiceSettings.recognitionLang === ac.lang}
                    title={ac.hint}
                    onClick={() => a.setVoiceSettings({ ...a.voiceSettings, recognitionLang: ac.lang })}
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors',
                      a.voiceSettings.recognitionLang === ac.lang
                        ? 'border-sd-mint/60 bg-sd-mint/10 text-sd-mint-text'
                        : 'border-sd-line bg-sd-base/60 text-sd-sec hover:border-sd-line-soft hover:text-sd-ink-2',
                    )}
                  >
                    {ac.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[9px] leading-relaxed text-sd-sec-dim">
                Indian English is the default. Changing it restarts the mic with the new accent model — mid-turn it just applies on the next listening.
              </p>
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-sd-sec-dim">Takes effect on the next sentence spoken. <button type="button" onClick={() => void a.say('Say this line so I can hear your voice.')} className="text-sd-cobalt-deep underline decoration-dotted underline-offset-2 hover:text-sd-cobalt-text">Hear a sample</button></p>
          </div>
        ) : null}

        {/* v138 STEP TRACKER — the walkthrough's progress, visible as a
            progress rail: done segments dim, the CURRENT segment bright,
            upcoming dark. Click the arrows or say next / previous / repeat. */}
        {a.walkState ? (() => { const ws = a.walkState; return (
          <div className="border-b border-sd-line/80 px-3.5 py-3" data-testid="walk-tracker">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-fixed-text">
                <AudioLines className="h-3 w-3" /> {ws.label} — step {ws.stepIdx + 1}/{ws.total}
              </span>
              <span className="flex items-center gap-1">
                <button type="button" onClick={() => a.stepWalk('prev')} disabled={ws.stepIdx === 0} aria-label="Previous step" title="Previous step (say previous)" className="rounded border border-sd-line bg-sd-base/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec hover:text-sd-ink-2 disabled:opacity-40">←</button>
                <button type="button" onClick={() => a.stepWalk('repeat')} aria-label="Repeat step" title="Repeat this step (say repeat)" className="rounded border border-sd-line bg-sd-base/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec hover:text-sd-ink-2">↻</button>
                <button type="button" onClick={() => a.stepWalk('next')} aria-label="Next step" title="Next step (say next)" className="rounded border border-sd-line bg-sd-base/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec hover:text-sd-ink-2">→</button>
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1" aria-hidden>
              {Array.from({ length: ws.total }).map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-1 flex-1 rounded-full transition-colors',
                    i < ws.stepIdx ? 'bg-sd-cobalt/60'
                      : i === ws.stepIdx ? 'bg-sd-cobalt-mid'
                        : 'bg-sd-line',
                  )}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[9px] text-sd-sec-dim">Ask anything mid-walk — I answer, then continue. Voice: next · previous · repeat · pause.</p>
          </div>
        ); })() : null}

        {/* v161 V4 MENTOR ROW — guided/hands-on toggle + teaching level +
            the methodology step. Compact, one row, no layout change. */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-sd-line/80 px-3.5 py-2" data-testid="mentor-controls">
          <button
            type="button"
            onClick={() => a.setMentorMode(a.mentorMode === 'guided' ? 'hands-on' : 'guided')}
            aria-pressed={a.mentorMode === 'hands-on'}
            title={a.mentorMode === 'guided' ? 'Guided: I lead the investigation' : 'Hands-on: you lead, I coach with hints'}
            className={cn('rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors',
              a.mentorMode === 'hands-on' ? 'border-sd-mint/60 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-pale')}
          >
            {a.mentorMode === 'guided' ? 'Guided' : 'Hands-on'}
          </button>
          <span className="flex items-center gap-0.5" role="radiogroup" aria-label="Teaching level">
            {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                role="radio"
                aria-checked={a.mentorLevel === lvl}
                onClick={() => a.setMentorLevel(lvl)}
                className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase transition-colors',
                  a.mentorLevel === lvl ? 'border-sd-cobalt/60 bg-sd-cobalt/10 text-sd-cobalt-fixed-text' : 'border-sd-line bg-sd-base/60 text-sd-sec-mid hover:text-sd-sec-strong')}
              >
                {lvl.slice(0, 3)}
              </button>
            ))}
          </span>
          <span className="ml-auto flex items-center gap-1.5" title="Investigation progress">
            <span className="flex gap-0.5" aria-hidden>{Array.from({length:10}).map((_,i)=>(<span key={i} className={cn('h-1 w-2.5 rounded-full', i < a.mentorStep ? 'bg-sd-cobalt-mid' : 'bg-sd-line')} />))}</span>
            <span className="font-mono text-[9px] text-sd-sec-mid">Stage {a.mentorStep} of 10</span>
          </span>
          {a.lastLatencyMs !== null ? (
            <span className="font-mono text-[9px] text-sd-sec-dim" title="Measured: end-of-question → first spoken sentence, last mentor turn" data-testid="mentor-latency">
              {(a.lastLatencyMs / 1000).toFixed(1)}s to speech
            </span>
          ) : null}
        </div>

        {/* v161 V4 TIER-2 CONFIRMATION CARD — a state-changing action the
            mentor requested. Nothing has executed: the server holds a
            short-lived, single-use pending record bound to this session +
            action + target, and ONLY the button below (or a clearly matched
            spoken yes) settles it. Cancel discards the record. */}
        {pendingCardOpen ? (() => { const pc = a.pendingConfirm!; return (
          <div className="border-b border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/[0.06] px-3.5 py-3" data-testid="tier2-confirm">
            <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sevhigh">
              <ShieldAlert className="h-3 w-3" /> confirmation required — nothing has executed
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-sd-ink-2">{pc.prompt}</p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void a.settlePendingConfirm(true)}
                className="rounded-lg border border-sd-mint/50 bg-sd-mint/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text hover:bg-sd-mint/25"
              >
                Confirm — execute
              </button>
              <button
                type="button"
                onClick={() => void a.settlePendingConfirm(false)}
                className="rounded-lg border border-sd-line-soft bg-sd-base/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec hover:border-sd-sevcrit-btn/40 hover:text-sd-sevcrit-soft"
              >
                Cancel
              </button>
              <span className="ml-auto font-mono text-[9px] uppercase text-sd-sec-dim">say &ldquo;yes&rdquo; or &ldquo;no&rdquo;</span>
            </div>
          </div>
        ); })() : null}

        {/* v161 V4 DISPLAY CHANNEL — the mentor's detailed markdown body
            (queries, evidence rows, IOCs, checklists) rendered under the
            spoken answer; collapses away when the next turn starts. */}
        {a.mentorDisplay && !pendingCardOpen ? (
          <details className="max-h-[18vh] shrink-0 overflow-y-auto border-b border-sd-line/80 bg-sd-surface/40 px-3.5 py-2" open={a.state !== "speaking"}>
            <summary className="mb-1 cursor-pointer font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text">Mentor notes — tap to expand</summary>
            <div className="space-y-1 text-[11px] leading-relaxed text-sd-sec-strong">
              {a.mentorDisplay.split('\n').filter((ln) => ln.trim()).slice(0, 40).map((ln, i) => (
                <p key={i} className={ln.startsWith('**') ? 'font-semibold text-sd-ink-2' : undefined}>
                  {ln.replace(/\*\*/g, '').replace(/^- /, '· ')}
                </p>
              ))}
            </div>
          </details>
        ) : null}

        {/* live speaking / listening bar */}
        <div className="shrink-0 border-b border-sd-line/80 bg-sd-surface/50 px-3.5 py-2" aria-live="polite" data-testid="voice-live-bar">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
            <span className={cn('h-2 w-2 rounded-full', a.state==='speaking' ? 'animate-pulse bg-sd-cobalt-mid' : a.state==='thinking' ? 'animate-pulse bg-sd-sevhigh' : a.micLive ? 'animate-pulse bg-sd-mint' : 'bg-sd-sec-dim')} />
            <span>{a.nowSpeaking?.paused ? 'Paused' : a.state==='speaking' ? 'Speaking now' : a.state==='thinking' ? 'Thinking…' : a.micLive ? 'Listening — just talk' : 'Ready'}</span>
            {a.nowSpeaking ? <span className="ml-auto flex gap-1 normal-case tracking-normal">{a.nowSpeaking.paused ? <button type="button" onClick={a.resumeSpeech} className="rounded border border-sd-line px-2 py-0.5 text-[10px]">Resume</button> : <button type="button" onClick={a.pauseSpeech} className="rounded border border-sd-line px-2 py-0.5 text-[10px]">Pause</button>}<button type="button" onClick={a.repeatLast} className="rounded border border-sd-line px-2 py-0.5 text-[10px]">Repeat</button></span> : null}
          </div>
          {a.nowSpeaking ? <p className="mt-1 text-[11px] leading-relaxed text-sd-sec-strong"><mark className="rounded bg-sd-cobalt/25 px-1 text-sd-ink-2">{a.nowSpeaking.sentence}</mark> <span className="font-mono text-[9px] text-sd-sec-dim">{a.nowSpeaking.index+1}/{a.nowSpeaking.total}</span></p> : null}
        </div>

        {/* transcript */}
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget
            // near-bottom (< 40px up) = pinned; deliberate upward scroll unpins
            const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80; pinnedRef.current = near; setPinned(near)
          }}
          className="min-h-[180px] flex-1 space-y-2.5 overflow-y-auto scroll-smooth px-3.5 py-3"
          data-testid="voice-transcript"
        >
          {a.turns.length === 0 ? (
            <div className="space-y-3 text-[11px] leading-relaxed text-sd-sec-mid">
              <div><p className="text-[13px] font-bold text-sd-ink-2">Learn SOC by talking</p><p>Ask anything, or choose a starting point. I teach step by step and open the right module for you.</p></div>
              {[
                { title: 'Start as a fresher', items: [['What is SOC?', 'Teach me what SOC is from zero'], ['Start Training Lab', 'Open Training Lab and start from zero']] },
                { title: 'Investigate an alert', items: [['Investigate L1 alerts', 'Teach me how to investigate L1 alerts'], ['Phishing analysis', 'Teach me phishing analysis']] },
                { title: 'Learn SOC topics', items: [['Threat intel basics', 'Teach me threat intel'], ['Malware basics', 'Teach me malware']] },
                { title: 'Open a module', items: [['Academy', 'Open Academy'], ['Alert Triage', 'Open Alert Triage']] },
              ].map((g) => (
                <div key={g.title}><p className="mb-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text">{g.title}</p>
                <div className="flex flex-wrap gap-1.5">{g.items.map(([label, prompt]) => <button key={label} onClick={() => a.say(prompt)} className="rounded-full border border-sd-line bg-sd-surface/70 px-2.5 py-1.5 text-[10.5px] font-semibold text-sd-sec-strong hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text">{label}</button>)}</div></div>
              ))}
              <p className="text-[10px]">During a lesson, interrupt with a question — I answer, then continue. Say pause, repeat, next, or stop anytime.</p>
              {a.micLive ? <p className="text-sd-mint-text">Mic is live — just talk, no wake word needed.</p> : !a.srAvailable ? <p>Type below, or use press-to-talk.</p> : null}
            </div>
          ) : (
            a.turns.map((t, i) => (
              <div key={i} className={cn('max-w-[92%] rounded-xl px-3 py-2 text-[11px] leading-relaxed', t.role === 'you' ? 'ml-auto bg-sd-cobalt/15 text-sd-cobalt-text' : 'bg-sd-line/70 text-sd-ink-2', t.partial && 'border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft/90')}>
                {t.text}{t.partial ? <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-sd-sevcrit-soft align-middle" /> : null}
                {t.study?.length ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {t.study.map((s, k) => (
                      <span key={k} className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-text">{s.course} · {s.lesson}</span>
                    ))}
                  </div>
                ) : null}
                {t.terms?.length ? (
                  <ul className="mt-1.5 space-y-1">
                    {t.terms.map((tm, k) => (
                      <li key={k} className="text-[10px] text-sd-sec"><span className="font-semibold text-sd-sec-strong">{tm.term}</span> — {tm.def}</li>
                    ))}
                  </ul>
                ) : null}
                {t.fallback ? <p className="mt-1 font-mono text-[9px] uppercase text-sd-sevhigh/80">offline answer — {t.providerError ?? 'AI unreachable'}</p> : null}
                {t.options?.length ? (
                  <div className="mt-2 grid gap-1">
                    {t.options.map((o, k) => (
                      <button
                        key={k}
                        onClick={() => a.say(String(k))}
                        className="rounded-lg border border-sd-line-soft bg-sd-surface/80 px-2.5 py-1.5 text-left text-[11px] text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-cobalt-pale"
                      >
                        <span className="mr-1.5 font-mono font-bold text-sd-cobalt-deep">{String.fromCharCode(65 + k)}</span>{o}
                      </button>
                    ))}
                  </div>
                ) : null}
                {t.score !== undefined ? (
                  <span className={cn('mt-1.5 inline-block bevel-tag px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase', t.score >= 60 ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft')}>grade {t.score}/100</span>
                ) : null}
              </div>
            ))
          )}
          {a.state === 'listening' || a.state === 'recording' || (a.state === 'open' && a.micLive) ? (
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-sd-sevcrit-soft">
              <span className="flex h-2 w-2 animate-pulse rounded-full bg-sd-sevcrit" /> {a.state === 'open' ? 'Live — just talk' : orbLabel[a.state]}
            </div>
          ) : null}
          {a.lastError ? <p className="text-[10px] text-sd-sevcrit">{a.lastError}</p> : null}
        </div>

        {!pinned ? <button type="button" onClick={() => scrollToLatest()} className="mx-auto -mt-1 mb-1 shrink-0 rounded-full border border-sd-cobalt/50 bg-sd-cobalt/15 px-3 py-1 text-[10px] font-bold text-sd-cobalt-text">↓ Jump to latest</button> : null}
        {/* v133 controls: the mic toggle (the ONLY mode control now —
            hands-free wake + conversation checkboxes are gone with the
            wake word) + a typed fallback for silent environments.
            v137: the typed fallback is now ALWAYS rendered (not just
            no-SR browsers) — a quiet room, a shared office or a broken
            mic must never lock the learner out of the assistant. */}
        <div className="flex flex-wrap items-center gap-2 border-t border-sd-line/80 px-3.5 pt-2 text-[9px] font-mono uppercase tracking-wider text-sd-sec-dim">
          <span>Voice ready · Nemotron{pp?.configured ? ' + PersonaPlex' : ''}</span>
          
          {pp?.blockedReason === 'guide-off' ? <span>PersonaPlex coaching off (Guide OFF)</span> : null}
          {pp?.sessionUrl ? (
            <button onClick={tryPersonaPlex} className="rounded border border-sd-cobalt/50 bg-sd-cobalt/10 px-2 py-0.5 font-bold text-sd-cobalt-text">
              {ppState === 'connected' ? 'PersonaPlex connected' : ppState === 'connecting' ? 'Connecting…' : ppState === 'unreachable' ? 'PersonaPlex unreachable — Nemotron fallback' : `PersonaPlex full-duplex (${pp.voice})`}
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5">
          {a.state === 'recording' ? (
            <button onClick={a.press} className="rounded-lg border border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevcrit-soft">Send question</button>
          ) : (
            <button
              onClick={() => a.setMicLive(!a.micLive)}
              disabled={!a.srAvailable}
              className={cn('rounded-lg border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider disabled:opacity-50',
                a.micLive ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft' : 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-text')}
              title={a.srAvailable ? 'Toggle the live mic — while on, everything you say routes as a turn' : 'This browser has no speech recognition — use press-to-talk'}
            >
              {a.micLive ? 'Mic live — tap to mute' : 'Talk freely'}
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const el = (e.currentTarget.elements as HTMLFormControlsCollection).namedItem('typed-utterance') as HTMLInputElement | null
              if (el?.value.trim()) { a.say(el.value.trim()); el.value = '' }
            }}
            className="flex min-w-[9rem] flex-1 items-center gap-1.5"
            data-testid="voice-typed"
          >
            <input
              name="typed-utterance"
              type="text"
              placeholder={a.lectureLive ? 'Ask mid-lesson — I answer and resume' : 'Type instead of speaking…'}
              aria-label="Type an utterance to the assistant"
              className="h-8 w-full rounded-lg border border-sd-line bg-sd-base/70 px-2.5 text-[11px] text-sd-ink-2 outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt/50"
            />
            <button type="submit" aria-label="Send" className="shrink-0 rounded-lg border border-sd-line bg-sd-base/70 px-2 py-1.5 font-mono text-[9px] font-bold uppercase text-sd-sec hover:border-sd-cobalt/40 hover:text-sd-cobalt-text">send</button>
          </form>
          {!a.srAvailable ? <span className="font-mono text-[9px] uppercase text-sd-sec-dim">press-to-talk mode</span> : null}
        </div>
      </div>
      {orb}
    </div>,
    document.body,
  )
}
