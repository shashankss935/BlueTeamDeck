'use client'

// ============================================================
// CyberRange SOC — v40 Interview Room: voice I/O hooks
// useInterviewVoice — speaks panel lines via the TTS route
//   (WAV blob → HTMLAudioElement, replay + barge-in support).
//   A PREFETCH pipeline fetches the next line's audio in
//   the background while the current one plays, so the
//   interviewer continues speaking with zero dead air.
// v46: every line carries a delivery KIND (question / ack /
//   bridge) — the server paces acks slightly faster and round
//   bridges slightly slower, like a human panelist. The kind
//   rides through speak() and prefetch() and is part of the
//   prefetch cache key so a line is always replayed at the
//   pace it was requested with.
// useVoiceRecorder — v40 mic process (the quota-aware redesign):
//   AudioWorklet capture (no dropped frames under main-thread
//   load; ScriptProcessor only as a legacy fallback), ambient-
//   floor VAD calibration (adaptive threshold per room), min-
//   -speech arming before auto-stop — and ONE TAKE, ONE UPLOAD:
//   the whole answer is recorded locally (silence-trimmed, peak-
//   normalized and downsampled to 16 kHz at stop) and sent to
//   the ASR route exactly ONCE, AFTER the candidate finishes.
//   The v39 design streamed one ASR call per 12–26 s part while
//   the candidate was still speaking, which tripped the upstream
//   service's rate limit mid-answer (the "transcription came
//   back empty" failure). Splitting long takes into ≤ 28 s parts
//   is now the SERVER's job, paced by the global quota bucket.
//   A no-speech take is detected locally and never wastes an ASR
//   call on silence.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { arrayBufferToBase64, downsample, encodeWav } from '@/lib/soc/interview-wav'

/* ---------------- interviewer voice (TTS) ---------------- */

import { isSpeechKind, type SpeechKind } from '@/lib/soc/interview-speech'
// v211: shared server-TTS health flag (same one the voice hub uses) — the
// interviewer's background PREFETCH used to fire on every idle-screen
// level switch even after the TTS route had answered 503 not-configured,
// paying one doomed request each time on AI-less hosts.
import { isServerTtsDown, markServerTtsDown } from '@/lib/soc/browser-tts'
import { claimSpeech, stopAllSpeech, shouldDiscardLateAudio, type SpeechClaim } from '@/lib/soc/speech-arbiter'

export interface InterviewVoiceState {
  speaking: boolean
  loading: boolean
  error: string | null
  /** `kind` paces the delivery server-side (v46): 'ack' lines are quicker,
   *  'bridge' lines deliberate; questions (the default) keep the persona's
   *  measured speed. */
  speak: (text: string, level: string, onDone?: () => void, kind?: SpeechKind) => void
  /** Background-fetch a line's audio so the next utterance starts instantly. */
  prefetch: (text: string, level: string, kind?: SpeechKind) => void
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
    stopAllSpeech() // interrupt kills every voice app-wide
    cleanup()
    setSpeaking(false)
    setLoading(false)
    const cb = onDoneRef.current
    onDoneRef.current = null
    if (cb) cb()
  }, [cleanup])

  /** Play a blob URL through the shared audio element. `cacheKey` is the
   *  prefetch-map key to consume when this audio came from the cache. */
  const playBlob = useCallback(
    (url: string, consumePrefetch: boolean, cacheKey?: string, claim?: SpeechClaim) => {
      if (claim && shouldDiscardLateAudio(claim.id)) return
      cleanup()
      claim?.setSource('magpie')
      urlRef.current = url
      const audio = new Audio(url)
      audioRef.current = audio
      claim?.registerAudio(audio)
      audio.onended = () => { claim?.finish()
        setSpeaking(false)
        if (consumePrefetch && cacheKey) {
          prefetchRef.current.delete(cacheKey)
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
        if (consumePrefetch && cacheKey) prefetchRef.current.delete(cacheKey)
        const cb = onDoneRef.current
        onDoneRef.current = null
        if (cb) cb()
      }
      setLoading(false)
      setSpeaking(true)
      void audio.play().catch(() => {
        // autoplay blocked — fire the callback so the flow continues
        setSpeaking(false)
        if (consumePrefetch && cacheKey) prefetchRef.current.delete(cacheKey)
        const cb = onDoneRef.current
        onDoneRef.current = null
        if (cb) cb()
      })
    },
    [cleanup],
  )

  const speak = useCallback(
    (text: string, level: string, onDone?: () => void, kind?: SpeechKind) => {
      const k: SpeechKind = isSpeechKind(kind) ? kind : 'question'
      const cacheKey = `${k}|${text}`
      const claim = claimSpeech(text, { owner: 'interview', dedupeMs: 800, onSuperseded: () => { setSpeaking(false); setLoading(false); onDoneRef.current = null } })
      if (!claim) return // duplicate line dropped — one voice only
      onDoneRef.current = onDone ?? null
      // once the voice route has failed repeatedly, run subtitle-only without
      // re-paying a network round-trip on every line — but a single failure
      // never latches: the next successful speak clears it
      if (unavailableRef.current) {
        const cb = onDoneRef.current
        onDoneRef.current = null
        // v206 VOICE-FALLBACK: the server TTS route latched down — speak
        // through the browser's built-in speechSynthesis (zero keys) so
        // the panel keeps TALKING instead of going subtitle-only.
        // FAIL-OPEN by design: no window / no engine (SSR, Firefox
        // Android) resolves instantly and the room paces on subtitles
        // exactly as before.
        setSpeaking(true)
        void import('@/lib/soc/browser-tts')
          .then((m) => m.speakViaBrowser(text, { rate: k === 'bridge' ? 0.9 : 1, claim }))
          .catch(() => { /* subtitles still carry the line */ })
          .finally(() => { if (claim.isCurrent()) { claim.finish(); setSpeaking(false); if (cb) cb() } })
        return
      }
      setError(null)
      onDoneRef.current = onDone ?? null
      // prefetched? play instantly — zero network, zero gap
      const cached = prefetchRef.current.get(cacheKey)
      if (cached) {
        playBlob(cached, true, cacheKey, claim)
        return
      }
      setLoading(true)
      const ctrl = new AbortController(); claim.registerAbort(ctrl)
      const fetchVoice = (): Promise<Blob> =>
        fetch('/api/soc/interview/voice', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text, level, kind: k }),
          signal: ctrl.signal,
        }).then(async (r) => {
          if (!r.ok) {
            // v57: surface the server's setup guidance (AI config
            // missing) instead of a generic failure
            let msg = 'voice route unavailable'
            try {
              const j = (await r.clone().json()) as { message?: string }
              if (typeof j?.message === 'string' && j.message) msg = j.message
            } catch { /* non-JSON body — keep the generic message */ }
            throw new Error(msg)
          }
          const blob = await r.blob()
          if (!blob.size) throw new Error('empty audio')
          return blob
        })
      // two tries: the TTS backend throttles in bursts, and one retry with
      // backoff absorbs the vast majority of transient failures — but NOT a
      // setup problem (v57: retrying "not configured" is pure waste)
      fetchVoice()
        .catch((firstErr: Error) => {
          if (!claim.isCurrent() || /not configured|\.z-ai-config/i.test(firstErr.message)) throw firstErr
          return new Promise<Blob>((resolve, reject) =>
            setTimeout(() => fetchVoice().then(resolve, reject), 1100),
          )
        })
        .then((blob) => {
          if (shouldDiscardLateAudio(claim.id)) return // superseded — discard late audio
          unavailableRef.current = false
          setUnavailable(false)
          playBlob(URL.createObjectURL(blob), false, undefined, claim)
        })
        .catch((err: Error) => {
          if (!claim.isCurrent()) return // superseded/aborted — no browser splice-over
          setLoading(false)
          unavailableRef.current = true
          setUnavailable(true)
          // v206 VOICE-FALLBACK: the server TTS route failed (no AI key,
          // quota, outage) — speak THIS line through the browser engine
          // too, so the candidate never hears a gap. No engine → the
          // promise resolves instantly and subtitles carry the line.
          setSpeaking(true)
          void import('@/lib/soc/browser-tts')
            .then((m) => m.speakViaBrowser(text, { rate: k === 'bridge' ? 0.9 : 1, claim }))
            .catch(() => { /* best-effort */ })
            .finally(() => {
              if (!claim.isCurrent()) return
              claim.finish()
              setSpeaking(false)
              const cb = onDoneRef.current
              onDoneRef.current = null
              if (cb) cb()
            })
          // v57: pass the server's setup guidance through when present;
          // v206: name the active fallback instead of implying silence.
          setError(
            /not configured|\.z-ai-config/i.test(err?.message ?? '')
              ? `${err.message} — using the browser voice`
              : 'interviewer voice unavailable — using the browser voice',
          )
        })
    },
    [playBlob],
  )

  /** Background-fetch a line's audio. The room calls this for the NEXT line
   *  (next question, round bridge) the moment the current one starts — by
   *  the time it is needed, playback begins with no loading gap. The
   *  prefetch map is keyed by `kind|text` so a line is replayed at exactly
   *  the pace it was requested with. */
  const prefetch = useCallback((text: string, level: string, kind?: SpeechKind) => {
    if (!text || unavailableRef.current || isServerTtsDown()) return
    const k: SpeechKind = isSpeechKind(kind) ? kind : 'question'
    const cacheKey = `${k}|${text}`
    if (prefetchRef.current.has(cacheKey) || inFlightRef.current.has(cacheKey)) return
    if (prefetchRef.current.size >= PREFETCH_CAP) {
      // FIFO trim — revoke the oldest blob
      const oldest = prefetchRef.current.keys().next().value as string | undefined
      if (oldest !== undefined) {
        const u = prefetchRef.current.get(oldest)
        if (u) URL.revokeObjectURL(u)
        prefetchRef.current.delete(oldest)
      }
    }
    inFlightRef.current.add(cacheKey)
    fetch('/api/soc/interview/voice', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, level, kind: k }),
    })
      .then(async (r) => {
        // v211: a 503 here means the route is not-configured on this host —
        // latch the shared down-flag so the idle screen never spams it again.
        if (!r.ok) {
          if (r.status === 503) markServerTtsDown()
          return
        }
        const blob = await r.blob()
        if (blob.size) prefetchRef.current.set(cacheKey, URL.createObjectURL(blob))
      })
      .catch(() => {
        /* prefetch is best-effort — speak() still fetches on demand */
      })
      .finally(() => inFlightRef.current.delete(cacheKey))
  }, [])

  useEffect(() => cleanup, [cleanup])

  return { speaking, loading, error, speak, prefetch, stop, unavailable }
}

/* ---------------- candidate mic (recorder + VAD) — v40 ---------------- */

export type RecorderState = 'idle' | 'requesting' | 'listening' | 'processing'

/** A finished take, ready for ONE upload to the ASR route (16 kHz WAV). */
export interface RecorderTake {
  wavBase64: string
  durationSec: number
}

/** Why a take ended. 'nospeech' = nothing above the VAD threshold was said —
 *  the client refuses to waste an ASR call on silence. */
export type TakeEndReason = 'done' | 'cancel' | 'fail' | 'nospeech'

/** Summary of a finished take. */
export interface RecorderTakeInfo {
  segments: number
  totalSec: number
  take: RecorderTake | null
  reason: TakeEndReason
}

export interface VoiceRecorder {
  state: RecorderState
  level: number // 0..1, throttled for the UI meter
  speechStarted: boolean
  elapsedSec: number
  error: string | null
  start: (opts?: {
    autoStop?: boolean
    onFinish?: (info: RecorderTakeInfo | null, reason: TakeEndReason) => void
  }) => void
  stop: () => Promise<RecorderTakeInfo | null>
  cancel: () => void
}

const SPEECH_THRESHOLD = 0.012 // VAD threshold before ambient calibration
const VAD_CAL_MS = 700 // ambient-floor measurement window from take start
const VAD_MIN = 0.012 // threshold clamps — never below the default
const VAD_MAX = 0.06 // ...never so high soft speech is lost in a loud room
const VAD_FLOOR_MULT = 3 // threshold = quietest-frame level × this
const SILENCE_STOP_MS = 2600 // auto-stop after this much trailing silence
const MIN_SPEECH_MS = 400 // auto-stop only arms after this much actual speech
const MAX_RECORD_MS = 150_000 // hard cap
const TRIM_THRESHOLD = 0.008 // |sample| below this counts as silence when trimming
const TRIM_PAD_SEC = 0.3 // keep this much breathing room around the speech
const PEAK_TARGET = 0.85 // normalize the recording's peak here (quiet mics)
const PEAK_GAIN_MAX = 4.0 // never boost pure noise by more than this
const MIN_TAKE_SEC = 0.4 // below this the take counts as "no speech" — never hits ASR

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

/** AudioWorklet capture processor — modern capture path (no dropped frames
 *  when the main thread is busy rendering, unlike ScriptProcessor). Posted
 *  buffers are fresh copies, so the main thread owns them outright. */
const WORKLET_SRC =
  'class SocRecProc extends AudioWorkletProcessor{process(inputs){const c=inputs[0]&&inputs[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor("soc-rec-proc",SocRecProc)'

export function useVoiceRecorder(): VoiceRecorder {
  const [state, setState] = useState<RecorderState>('idle')
  const [level, setLevel] = useState(0)
  const [speechStarted, setSpeechStarted] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  /** ScriptProcessor fallback (legacy browsers only) */
  const nodeRef = useRef<ScriptProcessorNode | null>(null)
  /** AudioWorklet capture (preferred) */
  const workletRef = useRef<AudioWorkletNode | null>(null)
  const srcRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const hpRef = useRef<BiquadFilterNode | null>(null)
  /** the WHOLE take accumulates here — v40 keeps one buffer, no cutting */
  const chunksRef = useRef<Float32Array[]>([])
  const totalFramesRef = useRef(0) // frames in the whole take
  const calRef = useRef({ n: 0, minRms: 1 }) // ambient-floor calibration
  const thresholdRef = useRef(SPEECH_THRESHOLD)
  const speechRef = useRef(false)
  const speechMsRef = useRef(0)
  const lastLoudRef = useRef(0)
  const startedAtRef = useRef(0)
  const autoStopRef = useRef(true)
  const levelAccRef = useRef({ last: 0, val: 0 })
  const stoppingRef = useRef(false)
  const onFinishRef = useRef<((info: RecorderTakeInfo | null, reason: TakeEndReason) => void) | null>(null)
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
    if (workletRef.current) {
      workletRef.current.port.onmessage = null
      workletRef.current.disconnect()
      workletRef.current = null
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

  const resetTakeState = useCallback(() => {
    chunksRef.current = []
    totalFramesRef.current = 0
    calRef.current = { n: 0, minRms: 1 }
    thresholdRef.current = SPEECH_THRESHOLD
    speechRef.current = false
    speechMsRef.current = 0
    setSpeechStarted(false)
    setLevel(0)
  }, [])

  /** Merge the accumulated chunks into one conditioned 16 kHz WAV take.
   *  Returns null when the take holds no real speech (VAD never armed) or
   *  is too short to bother the ASR service with — the caller shows
   *  "no speech detected" instead of wasting a quota slot on silence. */
  const buildTake = useCallback((rate: number): RecorderTake | null => {
    const chunks = chunksRef.current
    if (!chunks.length || !rate) return null
    let total = 0
    for (const c of chunks) total += c.length
    const merged = new Float32Array(total)
    let off = 0
    for (const c of chunks) {
      merged.set(c, off)
      off += c.length
    }
    if (merged.length < rate * MIN_TAKE_SEC) return null
    const conditioned = conditionSamples(merged, rate)
    if (conditioned.length < rate * MIN_TAKE_SEC) return null
    const pcm16k = downsample(conditioned, rate, 16000)
    const wav = encodeWav(pcm16k, 16000)
    return { wavBase64: arrayBufferToBase64(wav), durationSec: conditioned.length / rate }
  }, [])

  /** Per-block audio analysis: level meter, ambient calibration, VAD.
   *  `owned` = the buffer is already a private copy (worklet path);
   *  otherwise we copy (ScriptProcessor reuses its buffer). */
  const onAudio = useCallback(
    (input: Float32Array, owned: boolean, rate: number) => {
      chunksRef.current.push(owned ? input : new Float32Array(input))
      const frames = input.length
      totalFramesRef.current += frames
      let sum = 0
      for (let i = 0; i < frames; i++) sum += input[i]! * input[i]!
      const rms = Math.sqrt(sum / frames)
      levelAccRef.current.val = Math.min(1, rms * 8)
      // ambient-floor calibration (first VAD_CAL_MS of the take) — the
      // threshold adapts to the room so a noisy desk never disarms the VAD
      // and a quiet one never fires on hiss
      const cal = calRef.current
      if (cal.n >= 0 && Date.now() - startedAtRef.current <= VAD_CAL_MS) {
        cal.n += 1
        if (rms < cal.minRms) cal.minRms = rms
      } else if (cal.n > 0) {
        // Guard: if speech started immediately during calibration (no quiet
        // floor observed), keep the default threshold instead of spiking to
        // VAD_MAX and cutting off quieter words.
        if (!speechRef.current || cal.minRms < SPEECH_THRESHOLD * 1.5) {
          thresholdRef.current = Math.max(VAD_MIN, Math.min(VAD_MAX, cal.minRms * VAD_FLOOR_MULT))
        }
        cal.n = 0
      }
      const thr = thresholdRef.current
      if (rms > thr) {
        lastLoudRef.current = Date.now()
        speechMsRef.current += (frames / rate) * 1000
        if (!speechRef.current && speechMsRef.current >= 80) {
          speechRef.current = true
          setSpeechStarted(true)
        }
      }
    },
    [],
  )

  const stop = useCallback(async (): Promise<RecorderTakeInfo | null> => {
    if (stateRef.current !== 'listening' || stoppingRef.current) return null
    stoppingRef.current = true
    const rate = ctxRef.current?.sampleRate ?? 0
    const totalFrames = totalFramesRef.current
    teardown() // stops the audio callbacks FIRST — no splice races
    setSt('processing')
    setLevel(0)
    if (!rate) {
      resetTakeState()
      setSt('idle')
      const cb = onFinishRef.current
      onFinishRef.current = null
      if (cb) cb(null, 'done')
      stoppingRef.current = false
      return null
    }
    // ONE take, ONE upload — the whole answer as a single conditioned WAV
    const take = buildTake(rate)
    const reason: TakeEndReason = take ? 'done' : 'nospeech'
    const info: RecorderTakeInfo = {
      segments: take ? Math.max(1, Math.ceil(take.durationSec / 28)) : 0,
      totalSec: totalFrames / rate,
      take,
      reason,
    }
    const cb = onFinishRef.current
    onFinishRef.current = null
    resetTakeState()
    setSt('idle') // ready for another take immediately
    if (cb) cb(info, reason)
    stoppingRef.current = false
    return info
  }, [teardown, buildTake, resetTakeState])

  const cancel = useCallback(() => {
    if (stateRef.current === 'idle') return
    teardown()
    onFinishRef.current = null
    resetTakeState()
    setSt('idle')
  }, [teardown, resetTakeState])

  const start = useCallback(
    (opts?: {
      autoStop?: boolean
      onFinish?: (info: RecorderTakeInfo | null, reason: TakeEndReason) => void
    }) => {
      if (stateRef.current === 'listening' || stateRef.current === 'requesting') return
      setError(null)
      setSt('requesting')
      autoStopRef.current = opts?.autoStop !== false
      onFinishRef.current = opts?.onFinish ?? null
      resetTakeState()
      startedAtRef.current = Date.now()
      lastLoudRef.current = Date.now()

      // v57: browsers only expose mediaDevices on SECURE origins
      // (localhost / 127.0.0.1 / HTTPS). On http://<lan-ip> or any
      // non-secure host navigator.mediaDevices is undefined — the old
      // optional-chain + .then combination turned that into a TypeError
      // inside this async path and the recorder hung on "requesting"
      // FOREVER with no error (user-reported: "voice record is not
      // working even once"). Guard FIRST, with a clear message.
      const media = navigator.mediaDevices
      if (!media?.getUserMedia) {
        const secure = typeof window !== 'undefined' && (window.isSecureContext ?? false)
        setError(
          secure
            ? 'this browser cannot access the microphone — use Chrome/Edge/Firefox, or type your answer'
            : 'microphone needs a secure origin — open the app on http://localhost:3000 (or HTTPS), not a network IP',
        )
        setSt('idle')
        const cb = onFinishRef.current
        onFinishRef.current = null
        if (cb) cb(null, 'fail')
        return
      }
      media
        .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .then(async (stream) => {
          streamRef.current = stream
          const Ctor: typeof AudioContext =
            window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
          const ctx = new Ctor()
          ctxRef.current = ctx
          if (ctx.state === 'suspended') {
            try { await ctx.resume() } catch { /* autoplay policy / restricted env — proceed with capture */ }
          }
          if (stateRef.current !== 'requesting') {
            teardown()
            return
          }
          const rate = ctx.sampleRate
          const src = ctx.createMediaStreamSource(stream)
          srcRef.current = src
          // 85 Hz high-pass — kills desk rumble/hum before the ASR
          const hp = ctx.createBiquadFilter()
          hp.type = 'highpass'
          hp.frequency.value = 85
          hp.Q.value = 0.7
          hpRef.current = hp
          src.connect(hp)
          // zero-gain sink — the mic must NEVER be audible (it would echo
          // the interviewer's voice straight back into the recording)
          const mute = ctx.createGain()
          mute.gain.value = 0
          mute.connect(ctx.destination)
          // capture: AudioWorklet (modern, no dropped frames), with a
          // ScriptProcessor fallback for legacy browsers
          let captured = false
          if (ctx.audioWorklet) {
            const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }))
            try {
              await ctx.audioWorklet.addModule(url)
              URL.revokeObjectURL(url)
              const node = new AudioWorkletNode(ctx, 'soc-rec-proc', {
                numberOfInputs: 1,
                numberOfOutputs: 1,
                outputChannelCount: [1],
              })
              node.port.onmessage = (ev: MessageEvent<Float32Array>) => {
                if (stateRef.current === 'listening' && ctxRef.current) onAudio(ev.data, true, ctxRef.current.sampleRate)
              }
              hp.connect(node)
              node.connect(mute)
              workletRef.current = node
              captured = true
            } catch {
              URL.revokeObjectURL(url) // fall through to ScriptProcessor
            }
          }
          if (!captured) {
            const node = ctx.createScriptProcessor(4096, 1, 1)
            nodeRef.current = node
            node.onaudioprocess = (ev) => {
              if (stateRef.current === 'listening' && ctxRef.current) onAudio(ev.inputBuffer.getChannelData(0), false, ctxRef.current.sampleRate)
            }
            hp.connect(node)
            node.connect(mute)
          }
          // cancelled/discarded while the worklet module was loading
          if (stateRef.current !== 'requesting') {
            teardown()
            return
          }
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
              speechMsRef.current >= MIN_SPEECH_MS &&
              now - lastLoudRef.current > SILENCE_STOP_MS
            ) {
              void stop()
            }
            if (now - startedAtRef.current > MAX_RECORD_MS) {
              void stop()
            }
          }, 120)
        })
        .catch((err: unknown) => {
          teardown()
          const name = (err as { name?: string } | null)?.name ?? ''
          setError(
            name === 'NotAllowedError'
              ? 'microphone blocked — allow mic access in the browser, or type your answer'
              : name === 'NotFoundError' || name === 'OverconstrainedError'
                ? 'no microphone found — connect one, or type your answer'
                : 'microphone unavailable — permission denied or no device. Type your answer instead.',
          )
          setSt('idle')
          // let the component drop into typed input instead of hanging on a dead mic
          const cb = onFinishRef.current
          onFinishRef.current = null
          if (cb) cb(null, 'fail')
        })
    },
    [stop, teardown, resetTakeState, onAudio],
  )

  // reset elapsed display when idle (derived reset — no effect needed)
  const elapsedView = state === 'idle' ? 0 : elapsedSec

  useEffect(() => () => teardown(), [teardown])

  return { state, level, speechStarted, elapsedSec: elapsedView, error, start, stop, cancel }
}
