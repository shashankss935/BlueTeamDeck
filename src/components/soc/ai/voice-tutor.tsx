'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v129 VOICE TUTOR client kit.
//
// Shared by BOTH learning surfaces (Academy Lesson Studio and
// Training Lab) so the feature behaves identically wherever it
// mounts:
//   • useNarrationPlayer — course narration mode ("just course
//     mode"): plays a list of chapters (lessonNarration() /
//     scenarioNarration() output) through /api/soc/tutor/voice,
//     with play/pause, skip, chapter index, and the lesson
//     player synced so the section on screen tracks the chapter
//     being spoken;
//   • useVoiceTutor — the voice Q&A mode: REUSES the interview's
//     battle-tested useVoiceRecorder (VAD, silence auto-stop,
//     peak-normalized 16 kHz WAV — no new capture code), sends
//     ONE take to /api/soc/tutor/ask, then runs the ask-question
//     AI task and SPEAKS the answer through the same TTS route.
// Everything degrades honestly: AI down → the panel shows the
// typed fallback and the answer text; mic denied → typed input.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useVoiceRecorder, type RecorderTake, type RecorderState } from '../interview/voice'
import type {  AskQuestionData  } from '@/lib/soc/ai-task-types'
import { readVoiceSettings } from '@/lib/soc/tutor-voice'
// v206 VOICE-FALLBACK: browser-native speechSynthesis TTS + the server-route
// health flag — narration must keep SPEAKING when the paid TTS route is not
// configured (503 on keyless hosts) or unreachable.
import { speakSentenceQueueBrowser, isServerTtsDown, markServerTtsDown } from '@/lib/soc/browser-tts'
import { storedGuideMode, GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
// v206 VOICE-FALLBACK: a chapter speaks as SENTENCES in the browser engine —
// speechSynthesis can die silently on very long single utterances (Chrome's
// remote-voice cutoff) and pause/stop only land between chunks.
import { splitSpokenSentences } from '@/lib/soc/voice-pipeline'
import { claimSpeech, stopAllSpeech, pauseSpeech, resumeSpeech, shouldDiscardLateAudio } from '@/lib/soc/speech-arbiter'

/* ---------------- TTS fetch + playback ---------------- */

const audioEl = () => (typeof Audio !== 'undefined' ? new Audio() : null)

export interface NarrationChapter {
  /** TTS input text */
  text: string
  /** human label for the chapter list */
  label: string
}

export type NarrationState = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export interface NarrationPlayer {
  state: NarrationState
  /** 0-based chapter currently spoken */
  chapter: number
  total: number
  label: string
  error: string | null
  /** the lesson-section index this chapter corresponds to (optional sync) */
  sectionIdx: number | null
  play: (fromChapter?: number) => void
  pause: () => void
  resume: () => void
  stop: () => void
  skip: (dir: 1 | -1) => void
}

/** Play a chapter list through the tutor TTS route. One Audio element
 *  at a time; chapter ends → next chapter until the list is done. */
export function useNarrationPlayer(chapters: NarrationChapter[], opts?: { onChapter?: (i: number) => void }): NarrationPlayer {
  const [state, setState] = useState<NarrationState>('idle')
  const [chapter, setChapter] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playingRef = useRef(false)
  const chapterRef = useRef(0)
  const onChapterRef = useRef(opts?.onChapter)
  onChapterRef.current = opts?.onChapter
  // v206 VOICE-FALLBACK: the current chapter is spoken by the BROWSER engine
  // (server route down) — pause/resume must drive speechSynthesis, not a
  // stale audio element holding the last server chapter's blob.
  const browserTtsRef = useRef(false)
  // v206 VOICE-FALLBACK: chapter generation token — a skip() retires the
  // previous chapter's browser queue mid-speech exactly the way assigning
  // el.src retires an audio chapter; without it two queues would interleave
  // on the one global engine.
  const chapterSeqRef = useRef(0)

  useEffect(() => {
    // chapters changed (new lesson / new scenario) → full reset
    playingRef.current = false
    chapterRef.current = 0
    setChapter(0)
    setState('idle')
    stopAllSpeech() // two-voices fix: old lesson voice dies app-wide
    browserTtsRef.current = false
  }, [chapters])

  const speakChapter = useCallback(async (idx: number) => {
    const ch = chapters[idx]
    if (!ch) { playingRef.current = false; setState('idle'); return }
    chapterRef.current = idx
    setChapter(idx)
    setState('loading')
    onChapterRef.current?.(idx)
    // v206 VOICE-FALLBACK: the browser-speech chapter path, used at the two
    // sites below (route flagged down / route failed). Mirrors the audio
    // path exactly: state 'playing' while speaking, then the SAME
    // chain-to-next-chapter-or-idle epilogue el.onended runs — chapter
    // advance, stop and the lesson-view sync behave identically whichever
    // engine spoke.
    const mySeq = ++chapterSeqRef.current
    // Two-voices fix: narration claims the one app-wide voice;
    // claiming silences hub/Q&A/browser speech, and being
    // superseded parks this player instead of overlapping.
    const claim = claimSpeech(ch.text, { owner: 'narration', onSuperseded: () => { if (chapterSeqRef.current === mySeq) { playingRef.current = false; setState('idle') } } })
    if (!claim) return
    const speakChapterInBrowser = async (): Promise<void> => {
      browserTtsRef.current = true
      setState('playing')
      // rate stays at the helper's default 1 — speechSynthesis pacing already
      // lands close to the tutor's lecture register.
      const r = await speakSentenceQueueBrowser(splitSpokenSentences(ch.text), { isAlive: () => playingRef.current && chapterSeqRef.current === mySeq, claim })
      if (r === 'halted') return // stop()/skip()/new lesson retired it — that path owns the state
      if (!playingRef.current) { setState('idle'); return }
      const next = chapterRef.current + 1
      if (next < chapters.length) void speakChapter(next)
      else { playingRef.current = false; setState('idle') }
    }
    try {
      // v206 VOICE-FALLBACK: the health flag says the route is DOWN (a recent
      // 503/fetch failure, inside the cooldown window) — skip the doomed fetch
      // and speak this chapter locally right away.
      if (isServerTtsDown()) { await speakChapterInBrowser(); return }
      browserTtsRef.current = false // the audio element owns pause/resume again
      // v137: the learner's persona + speed ride on narration requests
      // too — course mode speaks in the chosen voice at the chosen pace.
      const vs = readVoiceSettings()
      const ctrl = new AbortController(); claim.registerAbort(ctrl)
      const res = await fetch('/api/soc/tutor/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ch.text, kind: 'lecture', voice: vs.voice, speed: vs.speed }),
        signal: ctrl.signal,
      })
      if (!res.ok) throw new Error(`voice route ${res.status}`)
      const blob = await res.blob()
      if (shouldDiscardLateAudio(claim.id)) return // superseded while synthesizing
      const url = URL.createObjectURL(blob)
      const el = audioRef.current ?? audioEl()
      if (!el) throw new Error('audio unavailable in this browser')
      audioRef.current = el
      claim.registerAudio(el); claim.setSource('magpie')
      el.src = url
      el.onended = () => {
        URL.revokeObjectURL(url); claim.finish()
        if (!playingRef.current) return
        const next = chapterRef.current + 1
        if (next < chapters.length) void speakChapter(next)
        else { playingRef.current = false; setState('idle') }
      }
      await el.play()
      setState('playing')
    } catch {
      if (!claim.isCurrent()) return // superseded — never splice browser voice over the new claim
      // v206 VOICE-FALLBACK: the route failed (the keyless 503, a network
      // drop, a decode/play refusal) → mark it down and speak the chapter
      // through the BROWSER engine — the lesson keeps talking instead of
      // dead-ending on 'error'. Fail-open: no speechSynthesis → the queue
      // resolves 'spoken' and the chapter chain settles on 'idle'.
      markServerTtsDown()
      await speakChapterInBrowser()
    }
  }, [chapters])

  const play = useCallback((from?: number) => {
    playingRef.current = true
    void speakChapter(from ?? 0)
  }, [speakChapter])

  // v206 VOICE-FALLBACK: the buttons drive BOTH engines — a browser-TTS
  // chapter (server route down) pauses/resumes/stops through
  // speechSynthesis, an audio chapter through the element.
  const pause = useCallback(() => { pauseSpeech(); setState('paused') }, [])
  const resume = useCallback(() => {
    // browser-mode chapter → resume the synth; NEVER el.play() there: the
    // element holds the last server chapter's blob and would double-speak.
    resumeSpeech() // resumes the one active voice, whichever engine
    setState('playing')
  }, [])
  const stop = useCallback(() => {
    playingRef.current = false
    stopAllSpeech() // STOP silences every voice app-wide
    setState('idle')
    setChapter(0)
    chapterRef.current = 0
  }, [])
  const skip = useCallback((dir: 1 | -1) => {
    const next = Math.min(chapters.length - 1, Math.max(0, chapterRef.current + dir))
    if (playingRef.current) void speakChapter(next)
    else { chapterRef.current = next; setChapter(next) }
  }, [chapters.length, speakChapter])

  return { state, chapter, total: chapters.length, label: chapters[chapter]?.label ?? '', error, sectionIdx: null, play, pause, resume, stop, skip }
}

/* ---------------- voice Q&A ---------------- */

export type TutorQaState = 'idle' | 'recording' | 'transcribing' | 'thinking' | 'speaking' | 'error'

export interface VoiceTutorQa {
  state: TutorQaState
  recState: RecorderState
  level: number
  elapsedSec: number
  /** the transcribed question (shown while waiting) */
  question: string
  /** the last answer (text always shown under the player) */
  answer: AskQuestionData | null
  source: 'ai' | 'fallback' | null
  error: string | null
  /** typed fallback: ask without the mic */
  askTyped: (question: string) => void
  startRecording: () => void
  cancelRecording: () => void
  finishRecording: () => void
  clear: () => void
}

/** One Q&A round: record (or type) → transcribe → ask-question AI →
 *  speak the answer. The recorder is the interview's own hook — VAD,
 *  silence auto-stop, peak-normalized WAV, ONE upload per take. */
export function useVoiceTutor(): VoiceTutorQa {
  const [state, setState] = useState<TutorQaState>('idle')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<AskQuestionData | null>(null)
  const [source, setSource] = useState<'ai' | 'fallback' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const answerAudioRef = useRef<HTMLAudioElement | null>(null)
  const rec = useVoiceRecorder()

  const speakAnswer = useCallback(async (data: AskQuestionData) => {
    const claim = claimSpeech(data.answer, { owner: 'voice-qa' })
    if (!claim) { setState('idle'); return } // duplicate utterance dropped
    setState('speaking')
    try {
      // v137: Q&A answers speak in the learner's chosen voice + speed
      const vs = readVoiceSettings()
      const ctrl = new AbortController(); claim.registerAbort(ctrl)
      const res = await fetch('/api/soc/tutor/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: data.answer, kind: 'ack', voice: vs.voice, speed: vs.speed }),
        signal: ctrl.signal,
      })
      if (!res.ok) throw new Error('voice route failed')
      const blob = await res.blob()
      if (shouldDiscardLateAudio(claim.id)) return
      const url = URL.createObjectURL(blob)
      const el = answerAudioRef.current ?? audioEl()
      if (!el) throw new Error('audio unavailable')
      answerAudioRef.current = el
      claim.registerAudio(el); claim.setSource('magpie')
      el.src = url
      el.onended = () => { URL.revokeObjectURL(url); claim.finish(); setState('idle') }
      await el.play()
    } catch {
      claim.finish()
      // the answer text is already on screen — voice failing is
      // a downgrade, not a failure
      // v206 VOICE-FALLBACK: mark the route down so the narration player
      // skips it for the cooldown window (this Q&A voice stays a silent
      // downgrade by design — the text is right there to read).
      markServerTtsDown()
      setState('idle')
    }
  }, [])

  const runAnswer = useCallback(async (q: string) => {
    if (!q.trim()) return
    stopAllSpeech() // new question takes the floor
    setQuestion(q)
    setAnswer(null)
    setError(null)
    setState('thinking')
    try {
      const res = await fetch('/api/soc/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [GUIDE_MODE_HEADER]: storedGuideMode() },
        body: JSON.stringify({ task: 'ask-question', payload: { question: q, guideMode: storedGuideMode() } }),
      })
      const j = (await res.json()) as { ok: boolean; source?: 'ai' | 'fallback' | 'error'; data?: AskQuestionData; error?: string }
      if (!j.ok || !j.data) throw new Error(j.error ?? 'the tutor could not answer')
      setAnswer(j.data)
      setSource(j.source === 'fallback' && j.data.provider === 'deterministic' ? 'fallback' : 'ai')
      await speakAnswer(j.data)
    } catch (e) {
      setState('error')
      setError(e instanceof Error ? e.message : 'the tutor could not answer')
    }
  }, [speakAnswer])

  const uploadTake = useCallback(async (take: RecorderTake) => {
    setState('transcribing')
    try {
      const res = await fetch('/api/soc/tutor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio_base64: take.wavBase64 }),
      })
      const j = (await res.json()) as { ok: boolean; text?: string; code?: string; message?: string }
      if (!j.ok || !j.text) throw new Error(j.message ?? j.code ?? 'transcription failed')
      await runAnswer(j.text)
    } catch (e) {
      setState('error')
      setError(e instanceof Error ? e.message : 'transcription failed')
    }
  }, [runAnswer])

  const startRecording = useCallback(() => {
    stopAllSpeech() // mic live: assistant voice stops
    setError(null); setQuestion(''); setAnswer(null)
    setState('recording')
    rec.start({ autoStop: true, onFinish: (info) => {
      if (!info?.take) { setState(info?.reason === 'nospeech' ? 'idle' : 'error'); if (info?.reason === 'fail') setError('microphone capture failed'); return }
      void uploadTake(info.take)
    } })
  }, [rec, uploadTake])

  const cancelRecording = useCallback(() => { rec.cancel(); setState('idle') }, [rec])
  const finishRecording = useCallback(() => { void rec.stop() }, [rec])
  const askTyped = useCallback((q: string) => { void runAnswer(q) }, [runAnswer])
  const clear = useCallback(() => {
    stopAllSpeech()
    setState('idle'); setQuestion(''); setAnswer(null); setError(null); setSource(null)
  }, [])

  return {
    state, recState: rec.state, level: rec.level, elapsedSec: rec.elapsedSec,
    question, answer, source, error,
    askTyped, startRecording, cancelRecording, finishRecording, clear,
  }
}
