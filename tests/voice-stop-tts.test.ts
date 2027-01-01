// Regression: browser-TTS fallback spoke only sentence one then went
// silent, and STOP left the mic live. Root cause: each sentence claimed
// speech anew, superseding the voice-hub claim, so the queue read
// itself as halted after the first chunk.
import { describe, test, expect, beforeEach } from 'bun:test'
import { readFileSync } from 'node:fs'
import { speakSentenceQueueBrowser } from '../src/lib/soc/browser-tts'
import { claimSpeech, stopAllSpeech, __resetSpeechArbiterForTests } from '../src/lib/soc/speech-arbiter'
import { splitSpokenSentences } from '../src/lib/soc/voice-pipeline'
import { isBargeIn } from '../src/lib/soc/barge-in'

class FakeUtterance {
  rate = 1; pitch = 1; lang = ''; voice: unknown = null
  onend: (() => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  constructor(public text: string) {}
}

function installEngine(mode: 'end' | 'cancel-on-stop' | 'cancel-first' = 'end') {
  const spoken: string[] = []
  let current: FakeUtterance | null = null
  const engine = {
    speaking: false, paused: false, pending: false,
    getVoices: () => [],
    resume: () => { engine.paused = false },
    pause: () => { engine.paused = true },
    cancel: () => {
      engine.speaking = false
      if (mode === 'cancel-on-stop' && current) current.onerror?.({ error: 'canceled' })
    },
    speak: (u: FakeUtterance) => {
      spoken.push(u.text); current = u; engine.speaking = true
      if (mode === 'cancel-first' && spoken.length === 1) {
        // Chrome cancel-then-speak race: new utterance errors canceled
        queueMicrotask(() => { engine.speaking = false; u.onerror?.({ error: 'canceled' }) })
      } else if (mode !== 'cancel-on-stop') {
        queueMicrotask(() => { engine.speaking = false; u.onend?.() })
      }
    },
  }
  ;(globalThis as Record<string, unknown>).window = {
    speechSynthesis: engine,
    setTimeout, clearTimeout,
  }
  ;(globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance
  return { spoken, engine }
}

describe('voice TTS queue + STOP regression', () => {
  beforeEach(() => __resetSpeechArbiterForTests())

  test('long answer speaks every sentence under one claim', async () => {
    const { spoken } = installEngine()
    const claim = claimSpeech('full answer', { owner: 'voice-hub' })!
    const starts: number[] = []
    const r = await speakSentenceQueueBrowser(
      ['SOC operations.', 'A SOC monitors alerts in shifts.', 'L1 triages and raises.', 'Say explain more.'],
      { claim, isAlive: () => claim.isCurrent(), onStart: (i) => starts.push(i) },
    )
    expect(r).toBe('spoken')
    expect(spoken).toEqual(['SOC operations.', 'A SOC monitors alerts in shifts.', 'L1 triages and raises.', 'Say explain more.'])
    expect(starts).toEqual([0, 1, 2, 3])
    expect(claim.isCurrent()).toBe(true)
  })

  test('stop cancels queue and remaining sentences never speak', async () => {
    const { spoken } = installEngine('cancel-on-stop')
    const claim = claimSpeech('full answer', { owner: 'voice-hub' })!
    const p = speakSentenceQueueBrowser(['One.', 'Two.', 'Three.'], { claim, isAlive: () => claim.isCurrent() })
    await Promise.resolve()
    stopAllSpeech()
    expect(await p).toBe('halted')
    expect(spoken).toEqual(['One.'])
  })


  const PARAGRAPH = 'Stage one, intake: write what fired, when, which user and host, and the exact evidence. Do not judge yet. Keep proof in three columns: for, against, and unknown. Check question: what three facts do you record before forming a verdict? Say next, example, or quiz.'

  test('exact reported paragraph speaks every sentence, not just till exact evidence', async () => {
    const { spoken } = installEngine()
    const chunks = splitSpokenSentences(PARAGRAPH)
    expect(chunks.length).toBe(5)
    expect(chunks[0]).toContain('exact evidence.')
    const claim = claimSpeech(PARAGRAPH, { owner: 'voice-hub' })!
    const r = await speakSentenceQueueBrowser(chunks, { claim, isAlive: () => claim.isCurrent() })
    expect(r).toBe('spoken')
    expect(spoken).toEqual(chunks)
    expect(spoken[spoken.length - 1]).toBe('Say next, example, or quiz.')
  })

  test('cancel-race on first fallback utterance retries instead of truncating', async () => {
    const { spoken } = installEngine('cancel-first')
    const chunks = splitSpokenSentences(PARAGRAPH)
    const claim = claimSpeech(PARAGRAPH, { owner: 'voice-hub' })!
    const r = await speakSentenceQueueBrowser(chunks, { claim, isAlive: () => claim.isCurrent() })
    expect(r).toBe('spoken')
    // first sentence attempted twice (race + retry), rest once each
    expect(spoken).toEqual([chunks[0]!, ...chunks])
  })

  test('echo of the paragraph does not barge in and kill playback', () => {
    // soft control word inside the teaching text itself
    expect(isBargeIn({ partial: 'question what three facts do you record', speaking: PARAGRAPH })).toBe(false)
    expect(isBargeIn({ partial: 'check question what three facts', speaking: PARAGRAPH })).toBe(false)
    // ASR-misheard echo minting fresh words
    expect(isBargeIn({ partial: 'stage one in take bright what fired', speaking: PARAGRAPH })).toBe(false)
    // real interruptions still barge
    expect(isBargeIn({ partial: 'stop', speaking: PARAGRAPH })).toBe(true)
    expect(isBargeIn({ partial: 'what about attachments', speaking: PARAGRAPH })).toBe(true)
  })

  test('voice-hub STOP turns mic off and cert lock stops everything', () => {
    const src = readFileSync(new URL('../src/components/soc/ai/voice-hub.tsx', import.meta.url), 'utf8')
    const stop = src.slice(src.indexOf('const stopEverything'), src.indexOf('const setVoiceSettings'))
    expect(stop).toContain('setMicLiveS(false)')
    expect(stop).toContain('stopLive()')
    expect(stop).toContain('setNowSpeaking(null)')
    expect(stop).toContain("setState('idle')")
    expect(src).toContain('if (examLive) a.stopEverything()')
    // remaining sentences fall back instead of truncating after chunk one
    expect(src).toContain('Completeness beats voice purity')
  })
})
