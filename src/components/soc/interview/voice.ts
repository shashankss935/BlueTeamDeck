'use client'

// ============================================================
// CyberRange SOC — v31 Interview Room: voice I/O hooks
// useInterviewVoice — speaks panel lines via the TTS route
//   (WAV blob → HTMLAudioElement, replay + barge-in support).
// useVoiceRecorder — mic capture via AudioContext +
//   ScriptProcessor, live RMS level meter, voice-activity
//   detection (auto-stop after silence), 16 kHz downsample and
//   client-side WAV encoding for the ASR route.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { arrayBufferToBase64, downsample, encodeWav } from '@/lib/soc/interview-wav'

/* ---------------- interviewer voice (TTS) ---------------- */

export interface InterviewVoiceState {
  speaking: boolean
  loading: boolean
  error: string | null
  speak: (text: string, level: string, onDone?: () => void) => void
  stop: () => void
  unavailable: boolean
}

export function useInterviewVoice(): InterviewVoiceState {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const onDoneRef = useRef<(() => void) | null>(null)
  const unavailableRef = useRef(false)
  const [speaking, setSpeaking] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  const cleanup = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ''
      audioRef.current = null
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    cleanup()
    setSpeaking(false)
    setLoading(false)
    const cb = onDoneRef.current
    onDoneRef.current = null
    if (cb) cb()
  }, [cleanup])

  const speak = useCallback(
    (text: string, level: string, onDone?: () => void) => {
      onDoneRef.current = onDone ?? null
      // once the voice route has failed hard, run subtitle-only without
      // re-paying a network round-trip on every line
      if (unavailableRef.current) {
        const cb = onDoneRef.current
        onDoneRef.current = null
        if (cb) cb()
        return
      }
      cleanup()
      setError(null)
      onDoneRef.current = onDone ?? null
      setLoading(true)
      fetch('/api/soc/interview/voice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, level }),
      })
        .then(async (r) => {
          if (!r.ok) throw new Error('voice route unavailable')
          const blob = await r.blob()
          if (!blob.size) throw new Error('empty audio')
          const url = URL.createObjectURL(blob)
          urlRef.current = url
          const audio = new Audio(url)
          audioRef.current = audio
          audio.onended = () => {
            setSpeaking(false)
            if (urlRef.current) {
              URL.revokeObjectURL(urlRef.current)
              urlRef.current = null
            }
            const cb = onDoneRef.current
            onDoneRef.current = null
            if (cb) cb()
          }
          audio.onerror = () => {
            setSpeaking(false)
            setError('playback failed')
            const cb = onDoneRef.current
            onDoneRef.current = null
            if (cb) cb()
          }
          setLoading(false)
          setSpeaking(true)
          await audio.play().catch(() => {
            // autoplay blocked — fire the callback so the flow continues
            setSpeaking(false)
            const cb = onDoneRef.current
            onDoneRef.current = null
            if (cb) cb()
          })
        })
        .catch(() => {
          setLoading(false)
          setSpeaking(false)
          unavailableRef.current = true
          setUnavailable(true)
          setError('interviewer voice unavailable — subtitles only')
          const cb = onDoneRef.current
          onDoneRef.current = null
          if (cb) cb()
        })
    },
    [cleanup],
  )

  useEffect(() => cleanup, [cleanup])

  return { speaking, loading, error, speak, stop, unavailable }
}

/* ---------------- candidate mic (recorder + VAD) ---------------- */

export type RecorderState = 'idle' | 'requesting' | 'listening' | 'processing'

export interface RecorderResult {
  wavBase64: string
  durationSec: number
}

export interface VoiceRecorder {
  state: RecorderState
  level: number // 0..1, throttled for the UI meter
  speechStarted: boolean
  elapsedSec: number
  error: string | null
  start: (opts?: { autoStop?: boolean; onFinish?: (res: RecorderResult | null, reason: 'done' | 'cancel' | 'fail') => void }) => void
  stop: () => Promise<RecorderResult | null>
  cancel: () => void
}

const SPEECH_THRESHOLD = 0.012 // RMS above this counts as speech
const SILENCE_STOP_MS = 2600 // auto-stop after this much trailing silence
const MAX_RECORD_MS = 150_000 // hard cap

export function useVoiceRecorder(): VoiceRecorder {
  const [state, setState] = useState<RecorderState>('idle')
  const [level, setLevel] = useState(0)
  const [speechStarted, setSpeechStarted] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const nodeRef = useRef<ScriptProcessorNode | null>(null)
  const srcRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const chunksRef = useRef<Float32Array[]>([])
  const speechRef = useRef(false)
  const lastLoudRef = useRef(0)
  const startedAtRef = useRef(0)
  const autoStopRef = useRef(true)
  const levelAccRef = useRef({ last: 0, val: 0 })
  const stoppingRef = useRef(false)
  const onFinishRef = useRef<((res: RecorderResult | null, reason: 'done' | 'cancel' | 'fail') => void) | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stateRef = useRef<RecorderState>('idle')

  const setSt = (s: RecorderState) => {
    stateRef.current = s
    setState(s)
  }

  const teardown = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (nodeRef.current) {
      nodeRef.current.onaudioprocess = null
      nodeRef.current.disconnect()
      nodeRef.current = null
    }
    srcRef.current?.disconnect()
    srcRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    ctxRef.current?.close().catch(() => {})
    ctxRef.current = null
  }, [])

  const finalize = useCallback((): { wavBase64: string; durationSec: number } | null => {
    const ctx = ctxRef.current
    const chunks = chunksRef.current
    teardown()
    setSt('processing')
    setLevel(0)
    if (!ctx || !chunks.length) {
      setSt('idle')
      return null
    }
    const rate = ctx.sampleRate
    let total = 0
    for (const c of chunks) total += c.length
    const merged = new Float32Array(total)
    let off = 0
    for (const c of chunks) {
      merged.set(c, off)
      off += c.length
    }
    const durationSec = total / rate
    const pcm16k = downsample(merged, rate, 16000)
    const wav = encodeWav(pcm16k, 16000)
    return { wavBase64: arrayBufferToBase64(wav), durationSec }
  }, [teardown])

  const stop = useCallback(async (): Promise<RecorderResult | null> => {
    if (stateRef.current !== 'listening' || stoppingRef.current) return null
    stoppingRef.current = true
    const out = finalize()
    const cb = onFinishRef.current
    onFinishRef.current = null
    stoppingRef.current = false
    setSt('idle') // ready for another take immediately
    if (cb) cb(out, 'done')
    return out
  }, [finalize])

  const cancel = useCallback(() => {
    if (stateRef.current === 'idle') return
    teardown()
    chunksRef.current = []
    speechRef.current = false
    onFinishRef.current = null
    setSpeechStarted(false)
    setLevel(0)
    setSt('idle')
  }, [teardown])

  const start = useCallback((opts?: { autoStop?: boolean; onFinish?: (res: RecorderResult | null, reason: 'done' | 'cancel' | 'fail') => void }) => {
    if (stateRef.current === 'listening' || stateRef.current === 'requesting') return
    setError(null)
    setSt('requesting')
    autoStopRef.current = opts?.autoStop !== false
    onFinishRef.current = opts?.onFinish ?? null
    chunksRef.current = []
    speechRef.current = false
    setSpeechStarted(false)
    startedAtRef.current = Date.now()
    lastLoudRef.current = Date.now()

    navigator.mediaDevices
      ?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then((stream) => {
        streamRef.current = stream
        const Ctor: typeof AudioContext =
          window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const ctx = new Ctor()
        ctxRef.current = ctx
        const src = ctx.createMediaStreamSource(stream)
        srcRef.current = src
        const node = ctx.createScriptProcessor(4096, 1, 1)
        nodeRef.current = node
        node.onaudioprocess = (ev) => {
          const input = ev.inputBuffer.getChannelData(0)
          chunksRef.current.push(new Float32Array(input))
          // RMS
          let sum = 0
          for (let i = 0; i < input.length; i++) sum += input[i]! * input[i]!
          const rms = Math.sqrt(sum / input.length)
          levelAccRef.current.val = Math.min(1, rms * 8)
          if (rms > SPEECH_THRESHOLD) {
            lastLoudRef.current = Date.now()
            if (!speechRef.current) {
              speechRef.current = true
              setSpeechStarted(true)
            }
          }
        }
        src.connect(node)
        // ScriptProcessor only fires when connected toward destination —
        // route through a zero-gain node so the mic is NEVER audible
        // (direct connection would echo the interviewer's voice back).
        const mute = ctx.createGain()
        mute.gain.value = 0
        node.connect(mute)
        mute.connect(ctx.destination)
        setSt('listening')
        startedAtRef.current = Date.now()
        // meter + elapsed + VAD + hard cap, all on one interval
        timerRef.current = setInterval(() => {
          const now = Date.now()
          const acc = levelAccRef.current
          if (now - acc.last > 90) {
            acc.last = now
            setLevel(acc.val)
          }
          setElapsedSec(Math.floor((now - startedAtRef.current) / 1000))
          if (
            autoStopRef.current &&
            speechRef.current &&
            now - lastLoudRef.current > SILENCE_STOP_MS &&
            now - startedAtRef.current > 3000
          ) {
            void stop()
          }
          if (now - startedAtRef.current > MAX_RECORD_MS) {
            void stop()
          }
        }, 120)
      })
      .catch(() => {
        teardown()
        setError('microphone unavailable — permission denied or no device. Use "type instead".')
        setSt('idle')
        // let the component drop into typed input instead of hanging on a dead mic
        const cb = onFinishRef.current
        onFinishRef.current = null
        if (cb) cb(null, 'fail')
      })
  }, [stop, teardown])

  // reset elapsed display when idle (derived reset — no effect needed)
  const elapsedView = state === 'idle' ? 0 : elapsedSec

  useEffect(() => () => teardown(), [teardown])

  return { state, level, speechStarted, elapsedSec: elapsedView, error, start, stop, cancel }
}
