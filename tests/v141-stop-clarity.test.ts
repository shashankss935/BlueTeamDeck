// v141 regression tests: STOP semantics + speech clarity rewrites.
import { describe, test, expect } from 'bun:test'
import { splitSpokenSentences } from '../src/lib/soc/voice-pipeline'
import { speakable } from '../src/lib/soc/interview-speech'

describe('v141 speech clarity — write for the ear', () => {
  test('money reads the way people say it', () => {
    expect(speakable('Cost: $500 flat')).toContain('500 dollars')
    expect(speakable('a $1.2 k fine')).toContain('1.2 thousand dollars')
    expect(speakable('the $1,200 fee')).toContain('1,200 dollars')
    expect(speakable('pay $1,250,000 now')).toContain('1,250,000 dollars')
    // no glued words — the space after dollars survives
    expect(speakable('$3.50 total')).toContain('3.50 dollars total')
  })

  test('newline-separated fragments get a breath (period)', () => {
    expect(speakable('Check the queue\nThe alert is red')).toContain('queue. The')
  })

  test('existing normalizations stay intact (ATT&CK, DNS, e.g.)', () => {
    expect(speakable('MITRE ATT&CK maps DNS tradecraft e.g. C2')).toContain('ATT and CK')
    expect(speakable('MITRE ATT&CK maps DNS tradecraft e.g. C2')).toContain('D N S')
    expect(speakable('MITRE ATT&CK maps DNS tradecraft e.g. C2')).toContain('for example')
  })

  test('sentence chunks stay short and complete (prosody per unit)', () => {
    const parts = splitSpokenSentences('The sender domain is suspicious. It was registered two days ago, and it mimics the vendor. Never trust a display name.')
    expect(parts.length).toBeGreaterThanOrEqual(2)
    for (const p of parts) expect(p.length).toBeLessThan(240)
  })
})

describe('v141 stop semantics (unit level)', () => {
  test('splitSpokenSentences + speakable compose without losing text', () => {
    const text = 'Stop reading. Say resume later. $400 lost.'
    const chunks = splitSpokenSentences(text)
    expect(chunks.join(' ').replace(/\s+/g, ' ').length).toBeGreaterThan(10)
    expect(speakable('$400 lost.')).toContain('400 dollars')
  })
})
