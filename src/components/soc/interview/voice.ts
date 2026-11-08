'use client'

// ============================================================
// CyberRange SOC — v38 Interview Room: voice I/O hooks
// useInterviewVoice — speaks panel lines via the TTS route
//   (WAV blob → HTMLAudioElement, replay + barge-in support).
//   v38: a PREFETCH pipeline fetches the next line's audio in
//   the background while the current one plays, so the
//   interviewer continues speaking with zero dead air — the
//   single biggest "smooth as Siri" win.
// useVoiceRecorder — mic capture via AudioContext (85 Hz
//   high-pass to kill rumble), live RMS level meter, voice-
//   activity detection (auto-stop after silence), then finalize:
//   silence trim + peak normalization before the 16 kHz
//   downsample and WAV encode for the ASR route. Cleaner input
//   = correct transcripts.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { arrayBufferToBase64, downsample, encodeWav } from '@/lib/soc/interview-wav'

/* ---------------- interviewer voice (TTS) ---------------- */

export interface InterviewVoiceState {
  speaking: boolean
  loading: boolean
  error: string | null
  speak: (text: string, level: string, onDone?: () => void) => void
  /** Background-fetch a line's audio so the next utterance starts instantly. */
  prefetch: (text: string, level: string) => void
  stop: () => void
  unavailable: boolean
}

const PREFETCH_CAP = 10

export function useInterviewVoice(): InterviewVoiceState {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const onDoneRef = useRef<(() => void) | null>(null)
  const unavailableRef = useRef(false)
  /** prefetched line text → blob URL (consumed by speak) */
  const prefetchRef = useRef<Map<string, string>>(new Map())
  const inFlightRef = useRef<Set<string>>(new Set())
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

  /** Play a blob URL through the shared audio element. */
  const playBlob = useCallback(
    (url: string, consumePrefetch: boolean, text?: string) => {
      cleanup()
      urlRef.current = url
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => {
        setSpeaking(false)
        if (consumePrefetch && text) {
          prefetchRef.current.delete(text)
        }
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
        if (consumePrefetch && text) prefetchRef.current.delete(text)
        const cb = onDoneRef.current
        onDoneRef.current = null
        if (cb) cb()
      }
      setLoading(false)
      setSpeaking(true)
      void audio.play().catch(() => {
        // autoplay blocked — fire the callback so the flow continues
        setSpeaking(false)
        if (consumePrefetch && text) prefetchRef.current.delete(text)
        const cb = onDoneRef.current
        onDoneRef.current = null
        if (cb) cb()
      })
    },
    [cleanup],
  )

  const speak = useCallback(
    (text: string, level: string, onDone?: () => void) => {
      onDoneRef.current = onDone ?? null
      // once the voice route has failed repeatedly, run subtitle-only without
      // re-paying a network round-trip on every line — but a single failure
      // never latches: the next successful speak clears it
      if (unavailableRef.current) {
        const cb = onDoneRef.current
        onDoneRef.current = null
        if (cb) cb()
        return
      }
      setError(null)
      onDoneRef.current = onDone ?? null
      // prefetched? play instantly — zero network, zero gap
      const cached = prefetchRef.current.get(text)
      if (cached) {
        playBlob(cached, true, text)
        return
      }
      setLoading(true)
      const fetchVoice = (): Promise<Blob> =>
        fetch('/api/soc/interview/voice', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text, level }),
        }).then(async (r) => {
          if (!r.ok) throw new Error('voice route unavailable')
          const blob = await r.blob()
          if (!blob.size) throw new Error('empty audio')
          return blob
        })
      // two tries: the TTS backend throttles in bursts, and one retry with
      // backoff absorbs the vast majority of transient failures
      fetchVoice()
        .catch(() => new Promise<Blob>((resolve, reject) =>
          setTimeout(() => fetchVoice().then(resolve, reject), 1100),
        ))
        .then((blob) => {
          unavailableRef.current = false
          setUnavailable(false)
          playBlob(URL.createObjectURL(blob), false)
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
    [playBlob],
  )

  /** Background-fetch a line's audio. The room calls this for the NEXT line
   *  (next question, round bridge) the moment the current one starts — by
   *  the time it is needed, playback begins with no loading gap. */
  const prefetch = useCallback((text: string, level: string) => {
    if (!text || unavailableRef.current) return
    if (prefetchRef.current.has(text) || inFlightRef.current.has(text)) return
    if (prefetchRef.current.size >= PREFETCH_CAP) {
      // FIFO trim — revoke the oldest blob
      const oldest = prefetchRef.current.keys().next().value as string | undefined
      if (oldest !== undefined) {
        const u = prefetchRef.current.get(oldest)
        if (u) URL.revokeObjectURL(u)
        prefetchRef.current.delete(oldest)
      }
    }
    inFlightRef.current.add(text)
    fetch('/api/soc/interview/voice', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, level }),
    })
      .then(async (r) => {
        if (!r.ok) return
        const blob = await r.blob()
        if (blob.size) prefetchRef.current.set(text, URL.createObjectURL(blob))
      })
      .catch(() => {
        /* prefetch is best-effort — speak() still fetches on demand */
      })
      .finally(() => inFlightRef.current.delete(text))
  }, [])

  useEffect(() => cleanup, [cleanup])

  return { speaking, loading, error, speak, prefetch, stop, unavailable }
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
const TRIM_THRESHOLD = 0.008 // |sample| below this counts as silence when trimming
const TRIM_PAD_SEC = 0.3 // keep this much breathing room around the speech
const PEAK_TARGET = 0.85 // normalize the recording's peak here (quiet mics)
const PEAK_GAIN_MAX = 4.0 // never boost pure noise by more than this

/** Trim leading/trailing silence and peak-normalize — cleaner ASR input. */
function conditionSamples(x: Float32Array, rate: number): Float32Array {
  // speech bounds: first/last sample above the threshold (20 ms smoothing)
  const win = Math.max(1, Math.floor(rate * 0.02))
  let first = -1
  let last = -1
  for (let i = 0; i < x.length; i += win) {
    let peak = 0
    for (let j = i; j < Math.min(x.length, i + win); j++) peak = Math.max(peak, Math.abs(x[j] ?? 0))
    if (peak > TRIM_THRESHOLD) {
      if (first < 0) first = i
      last = Math.min(x.length - 1, i + win - 1)
    }
  }
  const pad = Math.floor(rate * TRIM_PAD_SEC)
  const s = first < 0 ? 0 : Math.max(0, first - pad)
  const e = last < 0 ? x.length : Math.min(x.length, last + pad)
  const trimmed = x.slice(s, e)
  // peak normalization (capped gain)
  let peak = 0
  for (let i = 0; i < trimmed.length; i++) peak = Math.max(peak, Math.abs(trimmed[i] ?? 0))
  if (peak > 1e-4) {
    const gain = Math.min(PEAK_GAIN_MAX, PEAK_TARGET / peak)
    if (Math.abs(gain - 1) > 0.05) {
      for (let i = 0; i < trimmed.length; i++) trimmed[i] = Math.max(-1, Math.min(1, (trimmed[i] ?? 0) * gain))
    }
  }
  return trimmed
}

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
  const hpRef = useRef<BiquadFilterNode | null>(null)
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
    hpRef.current?.disconnect()
    hpRef.current = null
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
    // v38: silence trim + peak normalize before encode — measurably better
    // transcription, especially for quiet/distant mics
    const conditioned = conditionSamples(merged, rate)
    const durationSec = conditioned.length / rate
    const pcm16k = downsample(conditioned, rate, 16000)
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
        // v38: 85 Hz high-pass — kills desk rumble/hum before it reaches the
        // ASR, measurably fewer misheard words
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 85
        hp.Q.value = 0.7
        hpRef.current = hp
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
        src.connect(hp)
        hp.connect(node)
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
