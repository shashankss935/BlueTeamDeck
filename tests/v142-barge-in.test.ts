// v142 barge-in unit tests — interruption classification on interim speech.
import { describe, test, expect } from 'bun:test'
import { isBargeIn, partialLooksEcho } from '../src/lib/soc/barge-in'

const SPEAKING = 'Step one of three. Read the sender address and check the domain age before anything else.'

describe('v142 isBargeIn — real interruptions trip the gate fast', () => {
  test('control verbs barge in at one word', () => {
    expect(isBargeIn({ partial: 'stop', speaking: SPEAKING })).toBe(true)
    expect(isBargeIn({ partial: 'wait', speaking: SPEAKING })).toBe(true)
    expect(isBargeIn({ partial: 'hold on', speaking: SPEAKING })).toBe(true)
    expect(isBargeIn({ partial: 'pause', speaking: SPEAKING })).toBe(true)
  })

  test('fresh content burst (≥2 distinctive words) barge in', () => {
    expect(isBargeIn({ partial: 'what about attachments', speaking: SPEAKING })).toBe(true)
    expect(isBargeIn({ partial: 'spoofed domain looks', speaking: SPEAKING })).toBe(true)
  })

  test('short backchannels do NOT barge in (stray "okay")', () => {
    expect(isBargeIn({ partial: 'okay', speaking: SPEAKING })).toBe(false)
    expect(isBargeIn({ partial: 'mm', speaking: SPEAKING })).toBe(false)
    expect(isBargeIn({ partial: 'yeah right', speaking: SPEAKING })).toBe(false) // all stopwords
  })

  test('echo of the playing sentence does NOT barge in', () => {
    expect(isBargeIn({ partial: 'read the sender address', speaking: SPEAKING })).toBe(false)
    expect(isBargeIn({ partial: 'check the domain age', speaking: SPEAKING })).toBe(false)
  })

  test('echo streak raises the bar — looped partial echoes never finally trip', () => {
    // 2 fresh words pass the default bar (2) but not the streaked bar (3)
    expect(isBargeIn({ partial: 'ransomware quarantine', speaking: SPEAKING, echoStreak: 1 })).toBe(false)
    expect(isBargeIn({ partial: 'ransomware quarantine', speaking: SPEAKING })).toBe(true)
    // control verbs still win regardless of streak
    expect(isBargeIn({ partial: 'wait', speaking: SPEAKING, echoStreak: 3 })).toBe(true)
  })

  test('degenerate inputs are safe', () => {
    expect(isBargeIn({ partial: '', speaking: SPEAKING })).toBe(false)
    expect(isBargeIn({ partial: 'x'.repeat(90), speaking: SPEAKING })).toBe(false)
  })
})

describe('v142 partialLooksEcho', () => {
  test('partial made only of playing-sentence words reads as echo', () => {
    expect(partialLooksEcho('sender address domain', SPEAKING)).toBe(true)
    expect(partialLooksEcho('totally unrelated words', SPEAKING)).toBe(false)
    expect(partialLooksEcho('uh', SPEAKING)).toBe(true) // nothing distinctive
    expect(partialLooksEcho('words', null)).toBe(false)
  })
})
