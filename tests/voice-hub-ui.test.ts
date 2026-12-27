import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
const src = readFileSync('src/components/soc/ai/voice-hub.tsx', 'utf8')
describe('voice hub dynamic UI', () => {
  test('auto-scrolls to latest and offers jump button', () => {
    expect(src).toContain('scrollToLatest')
    expect(src).toContain('Jump to latest')
    expect(src).toContain('a.nowSpeaking?.sentence')
  })
  test('live speaking bar with pause resume repeat and sentence highlight', () => {
    expect(src).toContain('voice-live-bar')
    expect(src).toContain('Speaking now')
    expect(src).toContain('pauseSpeech')
    expect(src).toContain('<mark')
  })
  test('polished grouped starters, no raw provider wording', () => {
    expect(src).toContain('Start as a fresher')
    expect(src).toContain('Investigate an alert')
    expect(src).not.toContain('PersonaPlex not configured — using Nemotron voice')
    expect(src).not.toContain('One assistant — ask anything')
  })
})
