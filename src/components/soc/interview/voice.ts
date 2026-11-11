'use client'

// ============================================================
// CyberRange SOC — v39 Interview Room: voice I/O hooks
// useInterviewVoice — speaks panel lines via the TTS route
//   (WAV blob → HTMLAudioElement, replay + barge-in support).
//   A PREFETCH pipeline fetches the next line's audio in
//   the background while the current one plays, so the
//   interviewer continues speaking with zero dead air.
// useVoiceRecorder — v39 mic process (major upgrade):
//   AudioWorklet capture (no dropped frames under main-thread
//   load; ScriptProcessor only as a legacy fallback), ambient-
//   floor VAD calibration (adaptive threshold per room), min-
//   -speech arming before auto-stop, and IN-FLIGHT SEGMENTA-
//   TION: long answers are cut at natural pauses into ≤ 26 s
//   parts and streamed to the ASR route WHILE the candidate is
//   still speaking (the upstream ASR rejects > 30 s files —
//   the v38 failure "transcription unavailable" was exactly
//   that limit). Each part is silence-trimmed + peak-normalized
//   before the 16 kHz downsample and WAV encode.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { arrayBufferToBase64, downsample, encodeWav, findCutIndex } from '@/lib/soc/interview-wav'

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

/* ---------------- candidate mic (recorder + VAD) — v39 ---------------- */

export type RecorderState = 'idle' | 'requesting' | 'listening' | 'processing'

/** One completed part of a take, ready for the ASR route (16 kHz WAV). */
export interface RecorderSegment {
  wavBase64: string
  durationSec: number
  index: number
}

/** Summary of a finished take. */
export interface RecorderTakeInfo {
  segments: number
  totalSec: number
}

export interface VoiceRecorder {
  state: RecorderState
  level: number // 0..1, throttled for the UI meter
  speechStarted: boolean
  elapsedSec: number
  /** parts already cut & emitted (grows live while the candidate speaks) */
  segmentsDone: number
  error: string | null
  start: (opts?: {
    autoStop?: boolean
    /** fired for EVERY completed part in order — transcribe immediately
     *  (pipelined ASR: by the time the candidate stops talking, most of
     *  the answer is already transcribed). */
    onSegment?: (seg: RecorderSegment) => void
    onFinish?: (info: RecorderTakeInfo | null, reason: 'done' | 'cancel' | 'fail') => void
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
// in-flight segmentation (ASR upstream limit: 30 s per file)
const SEG_MIN_MS = 12_000 // earliest a natural pause closes a part
const SEG_TARGET_MS = 26_000 // hard close (server ceiling 28 s, upstream 30 s)
const SEG_PAUSE_MS = 550 // a pause this long closes the part once SEG_MIN passed
const SEG_CUT_SEARCH_SEC = 3 // hard cut searches the quietest window in this tail
const SEG_EDGE_GUARD_SEC = 0.3 // never cut closer than this to the live edge
const MIN_SEGMENT_SEC = 0.35 // a part shorter than this rolls into the next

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
  const [segmentsDone, setSegmentsDone] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  /** ScriptProcessor fallback (legacy browsers only) */
  const nodeRef = useRef<ScriptProcessorNode | null>(null)
  /** AudioWorklet capture (preferred) */
  const workletRef = useRef<AudioWorkletNode | null>(null)
  const srcRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const hpRef = useRef<BiquadFilterNode | null>(null)
  /** chunks of the CURRENT segment only — cut parts are emitted & cleared */
  const chunksRef = useRef<Float32Array[]>([])
  const segFramesRef = useRef(0) // frames in the current segment
  const totalFramesRef = useRef(0) // frames in the whole take
  const segIndexRef = useRef(0)
  const segSilentFromRef = useRef<number | null>(null) // frame idx (segment-relative) where the current pause began
  const calRef = useRef({ n: 0, minRms: 1 }) // ambient-floor calibration
  const thresholdRef = useRef(SPEECH_THRESHOLD)
  const speechRef = useRef(false)
  const speechMsRef = useRef(0)
  const lastLoudRef = useRef(0)
  const startedAtRef = useRef(0)
  const autoStopRef = useRef(true)
  const levelAccRef = useRef({ last: 0, val: 0 })
  const stoppingRef = useRef(false)
  const onFinishRef = useRef<((info: RecorderTakeInfo | null, reason: 'done' | 'cancel' | 'fail') => void) | null>(null)
  const onSegmentRef = useRef<((seg: RecorderSegment) => void) | null>(null)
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
    segFramesRef.current = 0
    totalFramesRef.current = 0
    segIndexRef.current = 0
    segSilentFromRef.current = null
    calRef.current = { n: 0, minRms: 1 }
    thresholdRef.current = SPEECH_THRESHOLD
    speechRef.current = false
    speechMsRef.current = 0
    setSpeechStarted(false)
    setSegmentsDone(0)
    setLevel(0)
  }, [])

  /** Close the current segment and emit it for transcription. Recording
   *  CONTINUES with whatever follows the cut. `mode`:
   *  - 'pause' — a natural pause ≥ SEG_PAUSE_MS landed at segSilentFrom
   *  - 'hard'  — SEG_TARGET reached; cut at the quietest window in the tail
   *  - 'tail'  — recording ended; everything remaining is the last part */
  const cutSegment = useCallback((mode: 'pause' | 'hard' | 'tail', rate: number): void => {
    const chunks = chunksRef.current
    if (!chunks.length) return
    let total = 0
    for (const c of chunks) total += c.length
    const merged = new Float32Array(total)
    let off = 0
    for (const c of chunks) {
      merged.set(c, off)
      off += c.length
    }
    let cutAt: number
    if (mode === 'tail') {
      cutAt = merged.length
    } else if (mode === 'pause') {
      cutAt = Math.max(0, Math.min(merged.length, segSilentFromRef.current ?? merged.length))
    } else {
      const endSec = Math.max(0.5, merged.length / rate - SEG_EDGE_GUARD_SEC)
      const fromSec = Math.max(0.3, endSec - SEG_CUT_SEARCH_SEC)
      cutAt = findCutIndex(merged, rate, { fromSec, toSec: endSec })
    }
    const segSamples = merged.subarray(0, cutAt)
    const remainder = merged.subarray(cutAt)
    // a too-small part (e.g. an immediate hard cut) rolls into the next
    if (segSamples.length < rate * MIN_SEGMENT_SEC) {
      chunksRef.current = [new Float32Array(merged)] // own copy; keep accumulating
      segSilentFromRef.current = null
      return
    }
    const conditioned = conditionSamples(segSamples, rate)
    if (conditioned.length >= rate * MIN_SEGMENT_SEC) {
      const pcm16k = downsample(conditioned, rate, 16000)
      const wav = encodeWav(pcm16k, 16000)
      const seg: RecorderSegment = {
        wavBase64: arrayBufferToBase64(wav),
        durationSec: conditioned.length / rate,
        index: segIndexRef.current,
      }
      segIndexRef.current += 1
      setSegmentsDone(segIndexRef.current)
      onSegmentRef.current?.(seg)
    }
    // the remainder (with any trailing pause) opens the next segment
    chunksRef.current = remainder.length ? [new Float32Array(remainder)] : []
    segFramesRef.current = remainder.length
    segSilentFromRef.current = null
  }, [])

  /** Per-block audio analysis: level meter, ambient calibration, VAD,
   *  in-flight segmentation. `owned` = the buffer is already a private copy
   *  (worklet path); otherwise we copy (ScriptProcessor reuses its buffer). */
  const onAudio = useCallback(
    (input: Float32Array, owned: boolean, rate: number) => {
      chunksRef.current.push(owned ? input : new Float32Array(input))
      const frames = input.length
      segFramesRef.current += frames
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
        thresholdRef.current = Math.max(VAD_MIN, Math.min(VAD_MAX, cal.minRms * VAD_FLOOR_MULT))
        cal.n = 0
      }
      const thr = thresholdRef.current
      if (rms > thr) {
        lastLoudRef.current = Date.now()
        speechMsRef.current += (frames / rate) * 1000
        segSilentFromRef.current = null
        if (!speechRef.current && speechMsRef.current >= 80) {
          speechRef.current = true
          setSpeechStarted(true)
        }
      } else if (segSilentFromRef.current == null) {
        segSilentFromRef.current = segFramesRef.current - frames
      }
      // in-flight segmentation — keeps every ASR call ≤ 30 s AND pipelines
      // transcription while the candidate is still speaking
      const segMs = (segFramesRef.current / rate) * 1000
      if (segMs >= SEG_TARGET_MS) {
        cutSegment('hard', rate)
      } else if (
        segMs >= SEG_MIN_MS &&
        segSilentFromRef.current != null &&
        ((segFramesRef.current - segSilentFromRef.current) / rate) * 1000 >= SEG_PAUSE_MS
      ) {
        cutSegment('pause', rate)
      }
    },
    [cutSegment],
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
    // final tail part (if any real audio remains)
    if (chunksRef.current.length) cutSegment('tail', rate)
    const info: RecorderTakeInfo = {
      segments: segIndexRef.current,
      totalSec: totalFrames / rate,
    }
    onSegmentRef.current = null
    const cb = onFinishRef.current
    onFinishRef.current = null
    resetTakeState()
    setSt('idle') // ready for another take immediately
    if (cb) cb(info, 'done')
    stoppingRef.current = false
    return info
  }, [teardown, cutSegment, resetTakeState])

  const cancel = useCallback(() => {
    if (stateRef.current === 'idle') return
    teardown()
    onSegmentRef.current = null
    onFinishRef.current = null
    resetTakeState()
    setSt('idle')
  }, [teardown, resetTakeState])

  const start = useCallback(
    (opts?: {
      autoStop?: boolean
      onSegment?: (seg: RecorderSegment) => void
      onFinish?: (info: RecorderTakeInfo | null, reason: 'done' | 'cancel' | 'fail') => void
    }) => {
      if (stateRef.current === 'listening' || stateRef.current === 'requesting') return
      setError(null)
      setSt('requesting')
      autoStopRef.current = opts?.autoStop !== false
      onSegmentRef.current = opts?.onSegment ?? null
      onFinishRef.current = opts?.onFinish ?? null
      resetTakeState()
      startedAtRef.current = Date.now()
      lastLoudRef.current = Date.now()

      navigator.mediaDevices
        ?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .then(async (stream) => {
          streamRef.current = stream
          const Ctor: typeof AudioContext =
            window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
          const ctx = new Ctor()
          ctxRef.current = ctx
          if (ctx.state === 'suspended') void ctx.resume().catch(() => {}) // mic grant should unlock it; belt & braces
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
          onSegmentRef.current = null
          if (cb) cb(null, 'fail')
        })
    },
    [stop, teardown, resetTakeState, onAudio],
  )

  // reset elapsed display when idle (derived reset — no effect needed)
  const elapsedView = state === 'idle' ? 0 : elapsedSec

  useEffect(() => () => teardown(), [teardown])

  return { state, level, speechStarted, elapsedSec: elapsedView, segmentsDone, error, start, stop, cancel }
}
