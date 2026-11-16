// v63.1 — per-session adversary memory for the investigation workspace
import { describe, expect, test } from 'bun:test'
import {
  rememberSessionAdversary, sessionMemoryNote, sessionAdversaryCount,
} from '../src/lib/soc/investigation/expansion'

describe('v63.1: session adversary memory', () => {
  test('recalls infrastructure pairs across cases in the session', () => {
    rememberSessionAdversary({ extIP: '203.0.113.66', domain: 'cdn-metrics.example', caseId: 'c1', scenarioKey: 'phish-to-c2', label: 'Phishing chain' })
    const note = sessionMemoryNote('203.0.113.66', 'cdn-metrics.example')
    expect(note).toContain('encounter 1')
    expect(note).toContain('phish-to-c2')
    // second encounter on a different case
    rememberSessionAdversary({ extIP: '203.0.113.66', domain: 'cdn-metrics.example', caseId: 'c2', scenarioKey: 'brute-success', label: 'Brute chain' })
    expect(sessionMemoryNote('203.0.113.66', 'cdn-metrics.example')).toContain('encounter 2')
    // unknown infrastructure => no note (grounded only in memory)
    expect(sessionMemoryNote('198.51.100.99', 'never.example')).toBeNull()
  })

  test('capacity-bounded (LRU) like the engine memory', () => {
    for (let i = 0; i < 30; i++) rememberSessionAdversary({ extIP: `203.0.113.${i}`, domain: `d${i}.example`, caseId: `c${i}`, scenarioKey: 's', label: 'l' })
    expect(sessionAdversaryCount()).toBeLessThanOrEqual(13) // 12 cap + 1 pre-existing key
  })

  test('the note carries NO blueprint data (leak-safe by construction)', () => {
    rememberSessionAdversary({ extIP: '192.0.2.10', domain: 'q.example', caseId: 'cx', scenarioKey: 'vpn-geo-fp', label: 'x' })
    const note = sessionMemoryNote('192.0.2.10', 'q.example')!
    for (const forbidden of ['groundTruth', 'expectedFinding', 'decoy', 'stageVerdict']) {
      expect(note.includes(forbidden)).toBe(false)
    }
  })
})
