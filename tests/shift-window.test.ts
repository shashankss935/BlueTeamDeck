// ============================================================
// CyberRange SOC — v43 shift-window auto-arm tests (bun:test)
// The shift window opens itself on the analyst's first triage;
// manual start/end remain available. Pure-logic tests only —
// no DB reads or writes (the profile stays untouched).
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { autoArmShift, type ShiftState } from '../src/lib/soc/store'

function idleShift(): ShiftState {
  return { active: false, triageDuringShift: 0, correctDuringShift: 0 }
}

describe('v43: shift-window auto-arm', () => {
  test('arms an idle shift and reports it', () => {
    const s = idleShift()
    const armed = autoArmShift(s, '2026-11-12T10:00:00.000Z')
    expect(armed).toBe(true)
    expect(s.active).toBe(true)
    expect(s.startedAt).toBe('2026-11-12T10:00:00.000Z')
    expect(s.triageDuringShift).toBe(0)
    expect(s.correctDuringShift).toBe(0)
    expect(s.endedAt).toBeUndefined()
  })

  test('no-ops on an already-active shift (keeps window + counters)', () => {
    const s: ShiftState = { active: true, startedAt: '2026-11-12T09:00:00.000Z', triageDuringShift: 7, correctDuringShift: 6 }
    const armed = autoArmShift(s, '2026-11-12T10:00:00.000Z')
    expect(armed).toBe(false)
    expect(s.active).toBe(true)
    expect(s.startedAt).toBe('2026-11-12T09:00:00.000Z')
    expect(s.triageDuringShift).toBe(7)
    expect(s.correctDuringShift).toBe(6)
  })

  test('re-arms after a shift ended — stale endedAt and counters cleared', () => {
    const s: ShiftState = { active: false, startedAt: '2026-11-12T08:00:00.000Z', endedAt: '2026-11-12T09:30:00.000Z', triageDuringShift: 12, correctDuringShift: 10 }
    const armed = autoArmShift(s, '2026-11-12T11:00:00.000Z')
    expect(armed).toBe(true)
    expect(s.active).toBe(true)
    expect(s.startedAt).toBe('2026-11-12T11:00:00.000Z')
    expect(s.endedAt).toBeUndefined()
    expect(s.triageDuringShift).toBe(0)
    expect(s.correctDuringShift).toBe(0)
  })

  test('the triage that arms the window counts into it — AAR window opens at first work', () => {
    // mirrors classifyAlert's ordering: autoArmShift runs BEFORE the triage
    // counters increment, so the arming triage lands inside the fresh window
    const s = idleShift()
    const armed = autoArmShift(s, '2026-11-12T10:00:00.000Z')
    if (armed && s.active) s.triageDuringShift += 1
    expect(s.triageDuringShift).toBe(1)
    expect(s.startedAt).toBe('2026-11-12T10:00:00.000Z')
  })
})
