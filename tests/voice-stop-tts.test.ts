// Regression: browser-TTS fallback spoke only sentence one then went
// silent, and STOP left the mic live. Root cause: each sentence claimed
// speech anew, superseding the voice-hub claim, so the queue read
// itself as halted after the first chunk.
import { describe, test, expect, beforeEach } from 'bun:test'
import { readFileSync } from 'node:fs'
import { speakSentenceQueueBrowser } from '../src/lib/soc/browser-tts'
import { claimSpeech, stopAllSpeech, __resetSpeechArbiterForTests } from '../src/lib/soc/speech-arbiter'

class FakeUtterance {
  rate = 1; pitch = 1; lang = ''; voice: unknown = null
  onend: (() => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  constructor(public text: string) {}
}

function installEngine(mode: 'end' | 'cancel-on-stop' = 'end') {
  const spoken: string[] = []
  let current: FakeUtterance | null = null
  const engine = {
    speaking: false, paused: false,
    getVoices: () => [],
    resume: () => { engine.paused = false },
    pause: () => { engine.paused = true },
    cancel: () => {
      engine.speaking = false
      if (mode === 'cancel-on-stop' && current) current.onerror?.({ error: 'canceled' })
    },
    speak: (u: FakeUtterance) => {
      spoken.push(u.text); current = u; engine.speaking = true
      if (mode === 'end') queueMicrotask(() => { engine.speaking = false; u.onend?.() })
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
