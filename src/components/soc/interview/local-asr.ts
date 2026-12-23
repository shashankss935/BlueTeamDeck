'use client'

// ============================================================
// CyberRange SOC — v203: the local streaming ASR hook.
//
// The React half of the Open Skydive voice upgrade — the pure
// rules (model lineage, endpoint/repair thresholds, caption
// discipline, engine resolution) live in @/lib/soc/voice-engine.
// This hook drives them from the interview mic:
//
//   engine 'webspeech'    — the browser's own recognizer, zero
//                           download, live partials + finals
//   engine 'sherpa-local' — the self-hosted Open Skydive speech
//                           pack (NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL)
//                           through the SherpaEngine streaming
//                           interface: push 160 ms strides, read
//                           partials, close the turn on endpoint
//   engine 'none'         — nothing local available; the cloud
//                           z-ai ASR carries the interview alone
//
// WHY IT EXISTS: the candidate sees "You said — live" captions
// WHILE speaking, and when the cloud bucket is cooling down the
// accumulated local transcript rescues the take (the cloud
// transcript stays authoritative for grading).
//
// Consumed by interview-room.tsx as:
//   const localAsr = useLocalAsr()
//   localAsr.snapshot.final | .interim | .engine
//   localAsr.supported | localAsr.pref | localAsr.setPref()
//   localAsr.start() | localAsr.stop() | localAsr.reset()
// All controls are referentially stable (useCallback, empty deps)
// — they are safe in dependency arrays.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CaptionFeed,
  MAX_REPAIR_HOLD_STRIDES,
  isRepairUtterance,
  loadSherpaEngine,
  resolveVoiceEngine,
  getVoiceEnginePref,
  setVoiceEnginePref as persistVoiceEnginePref,
  sherpaConfigured,
  webspeechSupported,
  type CaptionEvent,
  type LocalVoiceEngine,
  type VoiceEnginePref,
} from '@/lib/soc/voice-engine'

/* ---------------- public shapes ---------------- */

export interface LocalAsrSnapshot {
  /** accumulated final captions for this take (space-joined) */
  final: string
  /** the current trailing partial (empty when none) */
  interim: string
  /** the engine actually streaming right now ('none' = idle/unavailable) */
  engine: LocalVoiceEngine
}

export interface LocalAsrController {
  snapshot: LocalAsrSnapshot
  /** any local engine exists in this browser/deployment */
  supported: boolean
  /** the user's engine preference ('auto' | 'webspeech' | 'sherpa-local' | 'none') */
  pref: VoiceEnginePref
  setPref: (pref: VoiceEnginePref) => void
  /** open the mic + stream captions (no-op when unsupported/pref 'none') */
  start: () => void
  /** close the stream; a trailing partial is promoted to final so the
   *  quota-rescue paths read it (call BEFORE reading snapshot.final) */
  stop: () => void
  /** forget all captions of the current take (keep the engine warm) */
  reset: () => void
}

/* ---------------- the Web Speech driver ---------------- */

/** The recognizer surface this hook needs — structurally typed so the
 *  file compiles on any TS lib version (SpeechRecognition typings are
 *  not in older lib.dom.d.ts). */
interface SpeechRecognitionResultLike {
  isFinal: boolean
  0?: { transcript?: string }
  length: number
}
interface SpeechRecognitionEventLike {
  resultIndex?: number
  results: { length: number; [i: number]: SpeechRecognitionResultLike }
}
interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error?: string }) => void) | null
}

function speechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  try {
    const w = globalThis as unknown as Record<string, unknown>
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
    return typeof Ctor === 'function' ? (Ctor as new () => SpeechRecognitionLike) : null
  } catch {
    return null
  }
}

/* ---------------- the hook ---------------- */

/** 160 ms @ 16 kHz — the stride the Open Skydive decoder pushes. */
const SHERPA_STRIDE_SAMPLES = 2560

export function useLocalAsr(): LocalAsrController {
  const [snapshot, setSnapshot] = useState<LocalAsrSnapshot>({ final: '', interim: '', engine: 'none' })
  const [pref, setPrefState] = useState<VoiceEnginePref>('auto')
  // hydration-safe: 'auto' renders identically on server and client;
  // the stored preference is applied once on mount
  const [supported, setSupported] = useState(false)

  const runningRef = useRef(false)
  const prefRef = useRef<VoiceEnginePref>('auto')
  const engineRef = useRef<LocalVoiceEngine>('none')
  const finalsRef = useRef<string[]>([])
  const interimRef = useRef('')
  const feedRef = useRef<CaptionFeed | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const micRef = useRef<{ stop: () => void } | null>(null)

  useEffect(() => {
    const p = getVoiceEnginePref()
    prefRef.current = p
    setPrefState(p)
    setSupported(webspeechSupported() || sherpaConfigured())
  }, [])

  const publishSnapshot = useCallback(() => {
    setSnapshot({ final: finalsRef.current.join(' '), interim: interimRef.current, engine: engineRef.current })
  }, [])

  /** CaptionFeed sink — finals accumulate, partials replace the tail. */
  const onCaption = useCallback(
    (ev: CaptionEvent) => {
      if (ev.isFinal) {
        finalsRef.current = [...finalsRef.current, ev.text]
        interimRef.current = ''
      } else {
        interimRef.current = ev.text
      }
      publishSnapshot()
    },
    [publishSnapshot],
  )

  const ensureFeed = useCallback(() => {
    if (!feedRef.current) feedRef.current = new CaptionFeed(onCaption)
    return feedRef.current
  }, [onCaption])

  /* ---------- driver: webspeech ---------- */

  const startWebspeech = useCallback(() => {
    const Ctor = speechRecognitionCtor()
    if (!Ctor) {
      runningRef.current = false
      engineRef.current = 'none'
      publishSnapshot()
      return
    }
    const rec = new Ctor()
    recognitionRef.current = rec
    rec.continuous = true
    rec.interimResults = true
    try {
      rec.lang = globalThis.navigator?.language || 'en-US'
    } catch {
      /* keep the recognizer default */
    }
    rec.onresult = (e) => {
      const feed = ensureFeed()
      let interim = ''
      const from = e.resultIndex ?? 0
      for (let i = from; i < e.results.length; i++) {
        const res = e.results[i]
        const text = (res?.[0]?.transcript ?? '').trim()
        if (!text) continue
        if (res.isFinal) feed.push(text, true)
        else interim += `${text} `
      }
      const tail = interim.trim()
      if (tail) feed.push(tail, false)
    }
    rec.onerror = (e) => {
      const kind = e?.error ?? ''
      if (kind === 'not-allowed' || kind === 'service-not-allowed' || kind === 'audio-capture') {
        // the mic/engine is gone for good — stop cleanly, the cloud path
        // still carries the interview
        runningRef.current = false
        engineRef.current = 'none'
        publishSnapshot()
      }
      // 'no-speech' / 'network' — the onend restart below retries
    }
    rec.onend = () => {
      if (!runningRef.current) return
      // Chrome closes the session after trailing silence — while the take
      // is still open, restart so long answers keep streaming captions
      setTimeout(() => {
        if (!runningRef.current) return
        try {
          rec.start()
        } catch {
          /* already started — nothing to do */
        }
      }, 250)
    }
    try {
      rec.start()
    } catch {
      runningRef.current = false
      engineRef.current = 'none'
      publishSnapshot()
    }
  }, [ensureFeed, publishSnapshot])

  /* ---------- driver: sherpa-local (Open Skydive pack) ---------- */

  const startSherpa = useCallback(async () => {
    let handle: { stop: () => void } | null = null
    try {
      const eng = await loadSherpaEngine()
      if (!eng || !runningRef.current) throw new Error('pack unavailable')
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      // native 16 kHz context — no resampler needed, strides are exact
      const ctx = new AudioContext({ sampleRate: 16000 })
      const src = ctx.createMediaStreamSource(media)
      const node = ctx.createScriptProcessor(2048, 1, 1)
      const mute = ctx.createGain()
      mute.gain.value = 0
      const stream = eng.createStream()
      let buf = new Float32Array(SHERPA_STRIDE_SAMPLES * 2)
      let bufLen = 0
      let lastPartial = ''
      let holds = 0
      const feed = ensureFeed()
      node.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0)
        for (let i = 0; i < input.length; i++) {
          if (bufLen === buf.length) {
            const grown = new Float32Array(buf.length * 2)
            grown.set(buf)
            buf = grown
          }
          buf[bufLen++] = input[i]!
        }
        while (bufLen >= SHERPA_STRIDE_SAMPLES) {
          stream.push(buf.subarray(0, SHERPA_STRIDE_SAMPLES))
          const rest = new Float32Array(buf.length)
          rest.set(buf.subarray(SHERPA_STRIDE_SAMPLES, bufLen))
          buf = rest
          bufLen -= SHERPA_STRIDE_SAMPLES
          // the Skydive decoder loop: read once per stride
          const text = stream.result().trim()
          if (text && text !== lastPartial) {
            lastPartial = text
            feed.push(text, false)
          }
          if (stream.endpoint()) {
            if (isRepairUtterance(text) && holds < MAX_REPAIR_HOLD_STRIDES) {
              // "actually…" / "correction…" — the speaker is about to fix
              // the last word; hold the turn open a little longer
              holds++
            } else if (text) {
              feed.push(text, true)
              stream.reset()
              lastPartial = ''
              holds = 0
            }
          }
        }
      }
      src.connect(node)
      node.connect(mute)
      mute.connect(ctx.destination)
      handle = {
        stop: () => {
          try {
            node.disconnect()
            src.disconnect()
            mute.disconnect()
          } catch {
            /* already torn down */
          }
          try {
            media.getTracks().forEach((t) => t.stop())
          } catch {
            /* track already stopped */
          }
          try {
            void ctx.close()
          } catch {
            /* context already closed */
          }
        },
      }
      micRef.current = handle
    } catch {
      // pack absent / mic denied — downgrade exactly like the resolver
      // does at the preference level: webspeech, else nothing
      handle?.stop()
      if (runningRef.current && speechRecognitionCtor()) {
        engineRef.current = 'webspeech'
        publishSnapshot()
        startWebspeech()
      } else {
        runningRef.current = false
        engineRef.current = 'none'
        publishSnapshot()
      }
    }
  }, [ensureFeed, publishSnapshot, startWebspeech])

  /* ---------- controls (all referentially stable) ---------- */

  const start = useCallback(() => {
    if (runningRef.current) return
    const resolved = resolveVoiceEngine(prefRef.current)
    engineRef.current = resolved
    if (resolved === 'none') {
      publishSnapshot()
      return
    }
    runningRef.current = true
    publishSnapshot()
    if (resolved === 'webspeech') startWebspeech()
    else void startSherpa()
  }, [publishSnapshot, startSherpa, startWebspeech])

  const stop = useCallback(() => {
    runningRef.current = false
    // promote a trailing partial — the take is closed and the cloud
    // rescue paths read snapshot.final after this returns
    const trailing = interimRef.current.trim()
    if (trailing) {
      finalsRef.current = [...finalsRef.current, trailing]
      interimRef.current = ''
    }
    try {
      recognitionRef.current?.stop()
    } catch {
      /* not started */
    }
    recognitionRef.current = null
    micRef.current?.stop()
    micRef.current = null
    engineRef.current = 'none'
    publishSnapshot()
  }, [publishSnapshot])

  const reset = useCallback(() => {
    finalsRef.current = []
    interimRef.current = ''
    feedRef.current?.reset()
    publishSnapshot()
  }, [publishSnapshot])

  const setPref = useCallback((p: VoiceEnginePref) => {
    prefRef.current = p
    setPrefState(p)
    persistVoiceEnginePref(p)
  }, [])

  // unmount: tear the drivers down, never leak a mic/session
  useEffect(() => {
    return () => {
      runningRef.current = false
      try {
        recognitionRef.current?.abort()
      } catch {
        /* not started */
      }
      micRef.current?.stop()
    }
  }, [])

  return { snapshot, supported, pref, setPref, start, stop, reset }
}
