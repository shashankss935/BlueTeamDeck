// v138 ADVANCED TEACHING — regression tests for the pure halves:
//   1. parseStepCommand — walkthrough pacing commands (next/prev/
//      repeat/pause/resume) vs non-commands (questions, long text);
//   2. midSpeechInterject — the barge-in echo filter: a short real
//      interjection passes; an ASR echo of the assistant's own speech
//      is rejected; long utterances are not interjections;
//   3. walkthroughCheck — every topic has a valid comprehension check
//      (4 options, valid answer index, substantive explanation, and the
//      question tests the METHOD not the ground truth) — via the
//      SERVER-ONLY walkthrough-checks module (U3);
//   4. resumeFiller — rotates, never the same filler twice in a row for
//      consecutive seeds.
import { describe, test, expect } from 'bun:test'
import {
  parseStepCommand, midSpeechInterject, resumeFiller, RESUME_FILLERS,
} from '../src/lib/soc/walkthrough'
// U3: the comprehension checks (answer keys) moved server-only — walkthrough.ts
// is client-reachable and must stay answer-free
import { walkthroughCheck } from '../src/lib/soc/walkthrough-checks'
import { WALKTHROUGH_TOPICS } from '../src/lib/soc/walkthrough'

describe('v138 step controls', () => {
  test('the five pacing commands parse from natural phrasings', () => {
    expect(parseStepCommand('next')).toBe('next')
    expect(parseStepCommand('next step')).toBe('next')
    expect(parseStepCommand('go on')).toBe('next')
    expect(parseStepCommand('keep going')).toBe('next')
    expect(parseStepCommand('skip this one')).toBe('next')
    expect(parseStepCommand('previous')).toBe('prev')
    expect(parseStepCommand('go back')).toBe('prev')
    expect(parseStepCommand('last step')).toBe('prev')
    expect(parseStepCommand('repeat')).toBe('repeat')
    expect(parseStepCommand('say that again')).toBe('repeat')
    expect(parseStepCommand('once more')).toBe('repeat')
    expect(parseStepCommand('pause')).toBe('pause')
    expect(parseStepCommand('hold on')).toBe('pause')
    expect(parseStepCommand('resume')).toBe('resume')
    expect(parseStepCommand('keep teaching')).toBe('resume')
  })

  test('questions and long utterances are NOT step commands', () => {
    expect(parseStepCommand('what is a DMARC record')).toBeNull()
    expect(parseStepCommand('why does the MITRE mapping matter here?')).toBeNull()
    expect(parseStepCommand('stop')).toBeNull() // stop is global, not a step control
    expect(parseStepCommand('')).toBeNull()
    expect(parseStepCommand('next ' + 'word '.repeat(20))).toBeNull() // long = not a control
  })
})

describe('v138 barge-in echo filter', () => {
  test('a short genuine interjection passes', () => {
    expect(midSpeechInterject('what does that mean', 'We are looking at live alert triage step one reading the claim first')).toBe(true)
    expect(midSpeechInterject('wait why?', 'Second the five Ws from the alert row itself which host which user')).toBe(true)
    expect(midSpeechInterject('hold on', null)).toBe(true)
  })

  test('an ASR echo of the assistant speaking is rejected', () => {
    const spoken = 'We are looking at live alert titled beacon pattern severity high type command and control'
    expect(midSpeechInterject('live alert beacon pattern severity', spoken)).toBe(false)
    expect(midSpeechInterject(spoken.slice(0, 40), spoken)).toBe(false)
  })

  test('long utterances never interject (they are the full answer path)', () => {
    expect(midSpeechInterject('a'.repeat(50), null)).toBe(false)
    expect(midSpeechInterject('', null)).toBe(false)
  })
})

describe('v138 comprehension checks', () => {
  test('every topic has a valid, method-focused check', () => {
    for (const t of WALKTHROUGH_TOPICS) {
      const c = walkthroughCheck(t.id, 1, 'ALR-1')
      expect(c.question.length).toBeGreaterThan(30)
      expect(c.options.length).toBe(4)
      expect(c.answer).toBeGreaterThanOrEqual(0)
      expect(c.answer).toBeLessThan(c.options.length)
      expect(c.explain.length).toBeGreaterThan(60)
      // the check teaches the METHOD (read the claim first / corroborate /
      // parent-child shape) — never the live alert's ground-truth verdict
      const q = c.question.toLowerCase()
      expect(q).not.toMatch(/is this alert (true|false) positive|what is the verdict/)
    }
  })

  test('unknown topic ids fall back to the method default, never throw', () => {
    const c = walkthroughCheck('does-not-exist', 3, 'X')
    expect(c.question.length).toBeGreaterThan(30)
    expect(c.options.length).toBe(4)
  })
})

describe('v138 resume fillers', () => {
  test('rotates across consecutive interrupts (no robotic repetition)', () => {
    const seen = new Set<string>()
    for (let i = 1; i <= 5; i++) seen.add(resumeFiller(i))
    expect(seen.size).toBeGreaterThanOrEqual(3) // variety across 5 interrupts
    expect(RESUME_FILLERS.length).toBeGreaterThanOrEqual(5)
    for (const f of RESUME_FILLERS) {
      expect(f.length).toBeGreaterThan(5)
      expect(f).not.toMatch(/resuming/i) // human, not machine-speak
    }
  })
})
