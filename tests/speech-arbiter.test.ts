// Two-voices fix — single speech arbiter: one active voice
// app-wide, new claim cancels previous audio/fetch, duplicates
// dropped, late audio discarded, stop silences everything.
import { describe, test, expect, beforeEach } from 'bun:test'
import {
  claimSpeech, stopAllSpeech, shouldDiscardLateAudio,
  getSpeechSnapshot, __resetSpeechArbiterForTests,
} from '../src/lib/soc/speech-arbiter'

beforeEach(() => __resetSpeechArbiterForTests())

const fakeAudio = () => {
  const el = { paused: false, src: 'blob:x', pause() { el.paused = true } }
  return el
}

describe('speech arbiter', () => {
  test('new claim cancels previous audio + pending TTS fetch', () => {
    const a = claimSpeech('first answer', { owner: 'voice-hub', now: 1000 })!
    const el = fakeAudio(); a.registerAudio(el)
    let aborted = false; a.registerAbort({ abort: () => { aborted = true } })
    const superseded = false
    const a2 = claimSpeech('second answer', { owner: 'narration', now: 2000 })!
    expect(el.paused).toBeTrue()
    expect(el.src).toBe('')
    expect(aborted).toBeTrue()
    expect(a.isCurrent()).toBeFalse()
    expect(a2.isCurrent()).toBeTrue()
    expect(getSpeechSnapshot().owner).toBe('narration')
    void superseded
  })

  test('onSuperseded fires for the retired claim', () => {
    let fired = false
    claimSpeech('lecture part', { now: 1000, onSuperseded: () => { fired = true } })
    claimSpeech('assistant answer', { now: 2000 })
    expect(fired).toBeTrue()
  })

  test('duplicate utterance within window is dropped; repeat force once', () => {
    const a = claimSpeech('Yes, I can hear you.', { now: 1000 })!
    expect(claimSpeech('yes, i can hear you.', { now: 1500 })).toBeNull()
    expect(a.isCurrent()).toBeTrue()
    // explicit repeat after the rapid-double window speaks once…
    const r = claimSpeech('Yes, I can hear you.', { now: 2000, force: true })
    expect(r).not.toBeNull()
    // …but a rapid second repeat invocation is deduped
    expect(claimSpeech('Yes, I can hear you.', { now: 2200, force: true })).toBeNull()
  })

  test('late Magpie audio discarded after fallback/supersede', () => {
    const a = claimSpeech('answer', { now: 1000 })!
    a.setSource('browser') // browser fallback already spoke
    claimSpeech('next answer', { now: 2000 })
    expect(shouldDiscardLateAudio(a.id)).toBeTrue()
  })

  test('stop silences audio, aborts fetch, clears snapshot', () => {
    const a = claimSpeech('speaking now', { now: 1000 })!
    const el = fakeAudio(); a.registerAudio(el)
    let aborted = false; a.registerAbort({ abort: () => { aborted = true } })
    stopAllSpeech()
    expect(el.paused).toBeTrue()
    expect(aborted).toBeTrue()
    expect(a.isCurrent()).toBeFalse()
    expect(getSpeechSnapshot()).toEqual({ id: null, text: null, source: null, owner: null })
    expect(shouldDiscardLateAudio(a.id)).toBeTrue()
  })

  test('source label is exactly one of magpie/browser', () => {
    const a = claimSpeech('hello', { now: 1000 })!
    expect(getSpeechSnapshot().source).toBe('pending')
    a.setSource('magpie')
    expect(getSpeechSnapshot().source).toBe('magpie')
    const b = claimSpeech('hello again', { now: 2000 })!
    b.setSource('browser')
    expect(getSpeechSnapshot().source).toBe('browser')
    a.setSource('magpie') // stale claim cannot relabel
    expect(getSpeechSnapshot().source).toBe('browser')
  })
})
