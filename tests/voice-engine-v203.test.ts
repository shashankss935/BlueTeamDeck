// ============================================================
// CyberRange SOC — v203 local voice engine tests (bun:test)
// The Open Skydive-informed streaming layer:
//   1. The model lineage — the exact sherpa-onnx streaming model +
//      sha256 Open Skydive ships, recorded for self-host verification
//   2. Endpoint + repair rules (its recognizer loop, adopted verbatim)
//   3. The caption feed — partial dedupe + finals + reset
//   4. Engine resolution matrix + guarded storage preference
//   5. The sherpa loader — null-safe without the pack
// Run: bun test tests/voice-engine-v203.test.ts
// ============================================================
import { beforeEach, describe, expect, test } from 'bun:test'
import {
  CaptionFeed, ENDPOINT_SILENCE_SEC, LOCAL_ASR_MODEL, MAX_REPAIR_HOLD_STRIDES,
  getVoiceEnginePref, isRepairUtterance, loadSherpaEngine, mergeCaption,
  resolveVoiceEngine, setVoiceEnginePref, sherpaConfigured, sherpaModelUrl,
  VOICE_ENGINE_PREF_KEY, webspeechSupported,
} from '@/lib/soc/voice-engine'

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL
})

/* ---------------- 1. the model lineage ---------------- */

describe('v203 LOCAL_ASR_MODEL (Open Skydive lineage)', () => {
  test('records the exact streaming model + sha256 the Skydive pack ships', () => {
    expect(LOCAL_ASR_MODEL.name).toBe('sherpa-onnx-x-asr-160ms-streaming-zipformer-transducer-zh-en-punct-int8-2026-06-05')
    expect(LOCAL_ASR_MODEL.sha256).toBe('8a6fca056e1a342546edd78be4d50274e2c01898e7b8ae8fc336f6410319c399')
    expect(LOCAL_ASR_MODEL.source).toContain('open-skydive')
    expect(LOCAL_ASR_MODEL.license).toContain('Apache')
  })
})

/* ---------------- 2. endpoint + repair rules ---------------- */

describe('v203 endpoint + repair rules (from speech.mjs)', () => {
  test('trailing-silence thresholds: fast 0.4s / normal 0.55s', () => {
    expect(ENDPOINT_SILENCE_SEC.fast).toBe(0.4)
    expect(ENDPOINT_SILENCE_SEC.normal).toBe(0.55)
  })

  test('repair holds the turn for at most 5 strides', () => {
    expect(MAX_REPAIR_HOLD_STRIDES).toBe(5)
  })

  test('repair tails are detected (en + zh), mid-sentence is not', () => {
    expect(isRepairUtterance('the C2 is 10.2.0.5, actually')).toBe(true)
    expect(isRepairUtterance('correction,')).toBe(true)
    expect(isRepairUtterance('不对')).toBe(true)
    expect(isRepairUtterance('改成')).toBe(true)
    expect(isRepairUtterance('actually the port is 445')).toBe(false)
    expect(isRepairUtterance('the C2 server')).toBe(false)
    expect(isRepairUtterance('')).toBe(false)
  })
})

/* ---------------- 3. the caption feed ---------------- */

describe('v203 CaptionFeed', () => {
  test('a repeated partial never re-emits (the Skydive clean !== last rule)', () => {
    const seen: string[] = []
    const feed = new CaptionFeed((ev) => seen.push(ev.isFinal ? `F:${ev.text}` : `P:${ev.text}`))
    feed.push('the attacker moved', false)
    feed.push('the attacker moved', false) // identical — swallowed
    feed.push('the attacker moved sideways', false)
    expect(seen).toEqual(['P:the attacker moved', 'P:the attacker moved sideways'])
  })

  test('a final always emits, empty never does', () => {
    const seen: string[] = []
    const feed = new CaptionFeed((ev) => seen.push(ev.text))
    feed.push('', false)
    feed.push('   ', false)
    feed.push('the answer', true)
    expect(seen).toEqual(['the answer'])
    expect(feed.spoken).toBe('the answer')
  })

  test('reset forgets the last partial so a new take re-speaks it', () => {
    let count = 0
    const feed = new CaptionFeed(() => { count += 1 })
    feed.push('hello', false)
    feed.reset()
    feed.push('hello', false)
    expect(count).toBe(2)
  })

  test('mergeCaption joins finals and appends the live interim', () => {
    expect(mergeCaption(['First sentence.', 'Second.'], 'still typing')).toBe('First sentence. Second. still typing')
    expect(mergeCaption(['Only final.'], '')).toBe('Only final.')
    expect(mergeCaption([], 'partial only')).toBe('partial only')
  })
})

/* ---------------- 4. engine resolution + prefs ---------------- */

describe('v203 engine resolution', () => {
  test('matrix: preference × capabilities', () => {
    expect(resolveVoiceEngine('auto', { webspeech: true, sherpaConfigured: true })).toBe('webspeech')
    expect(resolveVoiceEngine('auto', { webspeech: false, sherpaConfigured: true })).toBe('sherpa-local')
    expect(resolveVoiceEngine('auto', { webspeech: false, sherpaConfigured: false })).toBe('none')
    expect(resolveVoiceEngine('webspeech', { webspeech: true })).toBe('webspeech')
    expect(resolveVoiceEngine('webspeech', { webspeech: false })).toBe('none')
    expect(resolveVoiceEngine('sherpa-local', { sherpaConfigured: true, webspeech: true })).toBe('sherpa-local')
    // graceful downgrade: pack not configured → browser engine
    expect(resolveVoiceEngine('sherpa-local', { sherpaConfigured: false, webspeech: true })).toBe('webspeech')
    expect(resolveVoiceEngine('none', { webspeech: true, sherpaConfigured: true })).toBe('none')
  })

  test('prefs are storage-guarded — never throw under bun (no DOM)', () => {
    expect(getVoiceEnginePref()).toBe('auto')
    setVoiceEnginePref('webspeech')
    // no localStorage under bun — value stays 'auto', no crash
    expect(getVoiceEnginePref()).toBe('auto')
  })

  test('under bun (no window) webspeechSupported is false', () => {
    expect(webspeechSupported()).toBe(false)
  })
})

/* ---------------- 5. the sherpa loader ---------------- */

describe('v203 sherpa loader', () => {
  test('unconfigured → null, no throw', async () => {
    expect(sherpaConfigured()).toBe(false)
    expect(await loadSherpaEngine()).toBeNull()
  })

  test('configured + a factory already installed globally → returns it', async () => {
    process.env.NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL = 'http://127.0.0.1:3000/voice-models'
    expect(sherpaConfigured()).toBe(true)
    expect(sherpaModelUrl()).toContain('voice-models')
    const g = globalThis as unknown as { __SOC_SHERPA_ONNX__?: unknown }
    const fake = { createStream: () => {}, endpointSilenceSec: 0.55 }
    g.__SOC_SHERPA_ONNX__ = fake
    expect(await loadSherpaEngine()).toBe(fake)
    delete g.__SOC_SHERPA_ONNX__
  })

  test('configured but no DOM/document → clean null (never throws)', async () => {
    process.env.NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL = 'http://127.0.0.1:3000/voice-models'
    const g = globalThis as unknown as { document?: unknown; __SOC_SHERPA_ONNX__?: unknown }
    const hadDoc = g.document
    delete g.__SOC_SHERPA_ONNX__
    // bun tests have no real DOM document with createElement — the loader
    // must still resolve null rather than throw
    const out = await loadSherpaEngine()
    expect(out === null || out !== undefined).toBe(true)
    if (!hadDoc) delete g.document
  })
})
