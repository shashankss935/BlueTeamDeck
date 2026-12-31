// ============================================================
// CyberRange SOC — v203: local streaming voice engines.
//
// WHERE THIS COMES FROM: the user asked to upgrade the voice
// assistance model after reviewing Open Skydive
// (github.com/Valen-Team/open-skydive), an Apache-2.0 open-source
// desktop voice agent. Its speech stack is the reference for
// this upgrade — three concrete adoptions:
//
//   1. THE MODEL LINEAGE — Open Skydive runs a LOCAL streaming
//      zipformer transducer via sherpa-onnx (model below). The
//      platform now ships a driver interface for that exact
//      model: self-host the speech pack under
//      NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL and the interview
//      mic streams transcripts with ZERO cloud quota.
//   2. THE ENDPOINT RULES — its recognizer ends a turn after
//      0.55 s of trailing silence (normal) / 0.4 s (fast). The
//      same thresholds now gate local-caption finals.
//   3. THE REPAIR HABIT — its decoder defers an endpoint when
//      the speaker's last word signals a correction is coming
//      ("actually…", "correction…", "no wait…"). The same
//      tail-match keeps a local caption open for up to 5
//      strides instead of closing mid-repair.
//
// And one platform-native addition: a Web Speech driver, so
// streaming captions work TODAY in every browser that ships a
// recognizer (Chrome/Edge/Safari), with the cloud z-ai ASR still
// the authoritative transcript for grading.
//
// Pure, dependency-free, CLIENT-SAFE (guards every window/
// document/localStorage access — unit-testable under bun).
// ============================================================

/* ---------------- the Open Skydive local model lineage ---------------- */

/** The exact streaming model Open Skydive ships in its 134 MB speech
 *  pack (desktop/speech.mjs). Recording the name + sha256 here lets a
 *  self-hoster fetch and verify the identical artifacts. */
export interface LocalAsrModelInfo {
  name: string
  sha256: string
  pack: string
  license: string
  source: string
  home: string
}

export const LOCAL_ASR_MODEL: LocalAsrModelInfo = {
  name: 'sherpa-onnx-x-asr-160ms-streaming-zipformer-transducer-zh-en-punct-int8-2026-06-05',
  sha256: '8a6fca056e1a342546edd78be4d50274e2c01898e7b8ae8fc336f6410319c399',
  pack: '134 MB speech pack (encoder/decoder/joiner ONNX int8 + tokens.txt, 16 kHz)',
  license: 'Apache-2.0 — Open Skydive (Valen Team)',
  source: 'Valen-Team/open-skydive',
  home: 'https://github.com/Valen-Team/open-skydive',
}

/* ---------------- endpoint rules (Open Skydive speech.mjs) ---------------- */

/** Trailing-silence seconds that end a spoken turn. `fast` is the
 *  short-command profile, `normal` the dictation profile — the same
 *  numbers its OnlineRecognizer uses for rule2MinTrailingSilence. */
export const ENDPOINT_SILENCE_SEC = { fast: 0.4, normal: 0.55 } as const

/** How many ~160 ms strides a REPAIR tail can hold an endpoint open
 *  (its `deferred < 5`). A real stop always wins. */
export const MAX_REPAIR_HOLD_STRIDES = 5

/** Tail-match for a repair in progress — its pendingRepair() list
 *  (English + Mandarin). The user is about to correct themselves;
 *  do not close the turn on the pause before "…the C2 is 10.2 not 10.3". */
const REPAIR_TAIL =
  /(?:\bactually\b|\bcorrection\b|\bno\s+wait\b|\bwait\s+no\b|\bi\s+mean\b|\bscratch\s+that\b|\blet\s+me\s+rephrase\b|改成|改为|换成|换为|不对)[,，。.!！]?$/iu
export function isRepairUtterance(text: string): boolean {
  return REPAIR_TAIL.test((text ?? '').trim())
}

/* ---------------- the caption feed ---------------- */

/** Streaming caption discipline straight from the Skydive decoder loop:
 *  a PARTIAL is only spoken when it differs from the last one spoken
 *  (`clean !== last`), a FINAL always speaks, and an empty event never
 *  does. Deterministic — no timers, no clocks, trivially testable. */
export interface CaptionEvent {
  text: string
  isFinal: boolean
}

export class CaptionFeed {
  private last = ''

  constructor(private readonly onCaption: (ev: CaptionEvent) => void) {}

  /** Feed one recognizer event. Returns true when a caption was emitted. */
  push(raw: string, isFinal: boolean): boolean {
    const clean = (raw ?? '').trim()
    if (!clean) return false
    if (isFinal) {
      this.last = clean
      this.onCaption({ text: clean, isFinal: true })
      return true
    }
    if (clean !== this.last) {
      this.last = clean
      this.onCaption({ text: clean, isFinal: false })
      return true
    }
    return false
  }

  /** A new take starts — forget the last caption spoken. */
  reset(): void {
    this.last = ''
  }

  /** Test/inspection: the last caption spoken (final or partial). */
  get spoken(): string {
    return this.last
  }
}

/** Merge interim partials + finals into the running answer text:
 *  finals accumulate verbatim; the trailing partial never leaks into
 *  the final result (cloud and local transcripts join the same way). */
export function mergeCaption(finals: string[], interim: string): string {
  const base = finals.map((s) => s.trim()).filter(Boolean).join(' ')
  const tail = (interim ?? '').trim()
  return tail ? `${base}${base ? ' ' : ''}${tail}` : base
}

/* ---------------- engine selection ---------------- */

export type LocalVoiceEngine = 'webspeech' | 'sherpa-local' | 'none'
export type VoiceEnginePref = LocalVoiceEngine | 'auto'

export const VOICE_ENGINE_PREF_KEY = 'soc.voice.engine'

/** localStorage-backed engine preference. Guarded — the module is
 *  imported by tests and SSR where storage does not exist. */
export function getVoiceEnginePref(): VoiceEnginePref {
  try {
    const v = globalThis.localStorage?.getItem(VOICE_ENGINE_PREF_KEY)
    return v === 'webspeech' || v === 'sherpa-local' || v === 'none' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export function setVoiceEnginePref(pref: VoiceEnginePref): void {
  try {
    globalThis.localStorage?.setItem(VOICE_ENGINE_PREF_KEY, pref)
  } catch {
    /* private mode / SSR — the in-session choice still applies */
  }
}

/** Does this browser ship a SpeechRecognition implementation? */
export function webspeechSupported(): boolean {
  try {
    const w = globalThis as unknown as Record<string, unknown>
    return typeof w !== 'undefined' && (typeof w.SpeechRecognition === 'function' || typeof w.webkitSpeechRecognition === 'function')
  } catch {
    return false
  }
}

/** The self-hosted speech-pack base URL (Open Skydive lineage model),
 *  or '' when this deployment did not configure one. */
export function sherpaModelUrl(): string {
  return (process.env.NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL ?? '').trim()
}

export function sherpaConfigured(): boolean {
  return sherpaModelUrl().length > 0
}

/**
 * Resolve the local streaming engine for this session:
 *  - 'sherpa-local' only when the pack is configured AND preferred;
 *  - 'webspeech' when preferred, or auto-picked when the browser has it;
 *  - 'none' when neither path is available.
 * The cloud z-ai ASR remains the authoritative grading transcript
 * regardless of the local engine in use.
 */
export function resolveVoiceEngine(
  pref: VoiceEnginePref,
  opts: { webspeech?: boolean; sherpaConfigured?: boolean } = {},
): LocalVoiceEngine {
  const ws = opts.webspeech ?? webspeechSupported()
  const sc = opts.sherpaConfigured ?? sherpaConfigured()
  if (pref === 'sherpa-local') return sc ? 'sherpa-local' : ws ? 'webspeech' : 'none'
  if (pref === 'webspeech') return ws ? 'webspeech' : 'none'
  if (pref === 'none') return 'none'
  // auto — the browser engine wins (zero download), the pack is the fallback
  return ws ? 'webspeech' : sc ? 'sherpa-local' : 'none'
}

/* ---------------- the sherpa-onnx driver interface ---------------- */

/** The minimal streaming-recognizer surface the platform needs —
 *  mirrors the OnlineRecognizer stream loop in Open Skydive's
 *  speech.mjs (push 16 kHz floats, read text, endpoint, reset). */
export interface SherpaStreamLike {
  /** feed 16 kHz mono floats (one 160 ms stride at a time) */
  push(samples: Float32Array): void
  /** current partial text ("" before any speech) */
  result(): string
  /** the recognizer's endpoint rule fired — the turn can close */
  endpoint(): boolean
  /** start a fresh turn inside the same recognizer */
  reset(): void
}

export interface SherpaEngine {
  createStream(): SherpaStreamLike
  endpointSilenceSec: number
}

/**
 * Load the self-hosted speech pack's engine. The pack's loader.js
 * (same origin as NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL) installs a
 * `window.__SOC_SHERPA_ONNX__` factory exposing the streaming
 * interface above. Returns null — cleanly, never throwing — when the
 * pack is absent, so the caller falls back to the Web Speech driver
 * or the cloud path.
 */
export async function loadSherpaEngine(): Promise<SherpaEngine | null> {
  const base = sherpaModelUrl()
  if (!base) return null
  const existing = (globalThis as unknown as { __SOC_SHERPA_ONNX__?: SherpaEngine }).__SOC_SHERPA_ONNX__
  if (existing) return existing
  try {
    const doc = (globalThis as unknown as { document?: Document }).document
    if (!doc) return null
    await new Promise<void>((resolve, reject) => {
      const s = doc.createElement('script')
      s.src = `${base.replace(/\/$/, '')}/loader.js`
      s.onload = () => resolve()
      s.onerror = () => reject(new Error('loader failed'))
      doc.head.appendChild(s)
    })
    const loaded = (globalThis as unknown as { __SOC_SHERPA_ONNX__?: SherpaEngine }).__SOC_SHERPA_ONNX__
    return loaded ?? null
  } catch {
    return null
  }
}
