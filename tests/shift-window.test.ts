// ============================================================
// CyberRange SOC — v43/v75 shift-window tests (bun:test)
// The shift window is a BACKGROUND construct (v75): it arms itself
// on the analyst's work (v43: first triage; v75: every work action)
// and closes itself after idle. The manual START/END SHIFT controls
// are retired from the UI. Pure-logic tests only — no DB reads or
// writes (the profile stays untouched).
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { autoArmShift, autoCloseShiftIfIdle, SHIFT_IDLE_CLOSE_MS, type ShiftState } from '../src/lib/soc/store'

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


describe('v75: idle auto-close — the background window banks itself', () => {
  test('closes an active window once idle passes the threshold, stamping endedAt', () => {
    const s: ShiftState = { active: true, startedAt: '2026-11-15T09:00:00.000Z', triageDuringShift: 5, correctDuringShift: 4 }
    const start = Date.parse('2026-11-15T09:00:00.000Z')
    // 1ms under: stays open
    expect(autoCloseShiftIfIdle(s, start + SHIFT_IDLE_CLOSE_MS - 1, start)).toBe(false)
    expect(s.active).toBe(true)
    // 1ms over: closes, endedAt stamped, counters preserved for the bank
    expect(autoCloseShiftIfIdle(s, start + SHIFT_IDLE_CLOSE_MS + 1, start)).toBe(true)
    expect(s.active).toBe(false)
    expect(s.endedAt).toBe(new Date(start + SHIFT_IDLE_CLOSE_MS + 1).toISOString())
    expect(s.triageDuringShift).toBe(5)
    expect(s.correctDuringShift).toBe(4)
  })

  test('never closes an inactive window or one with fresh activity', () => {
    const idle: ShiftState = { active: false, triageDuringShift: 0, correctDuringShift: 0 }
    expect(autoCloseShiftIfIdle(idle, 9_000_000, null)).toBe(false)
    const active: ShiftState = { active: true, startedAt: '2026-11-15T09:00:00.000Z', triageDuringShift: 1, correctDuringShift: 1 }
    const now = Date.parse('2026-11-15T09:30:00.000Z')
    // fresh heartbeat 2 minutes ago: stays open
    expect(autoCloseShiftIfIdle(active, now, now - 2 * 60_000)).toBe(false)
    // no heartbeat recorded: stays open (fail-safe, never banks on unknown)
    expect(autoCloseShiftIfIdle(active, now, null)).toBe(false)
  })

  test('the cycle re-arms after an idle close — background, hands-off', () => {
    const s: ShiftState = { active: true, startedAt: '2026-11-15T09:00:00.000Z', triageDuringShift: 5, correctDuringShift: 4 }
    const start = Date.parse('2026-11-15T09:00:00.000Z')
    autoCloseShiftIfIdle(s, start + SHIFT_IDLE_CLOSE_MS + 1, start)
    expect(s.active).toBe(false)
    // the next work action opens a fresh window with clean counters (v43 semantics)
    const reArmed = autoArmShift(s, '2026-11-15T11:00:00.000Z')
    expect(reArmed).toBe(true)
    expect(s.active).toBe(true)
    expect(s.startedAt).toBe('2026-11-15T11:00:00.000Z')
    expect(s.triageDuringShift).toBe(0)
    expect(s.correctDuringShift).toBe(0)
  })

  test('custom idle threshold honored (opts.idleMs)', () => {
    const s: ShiftState = { active: true, startedAt: '2026-11-15T09:00:00.000Z', triageDuringShift: 1, correctDuringShift: 0 }
    const start = Date.parse('2026-11-15T09:00:00.000Z')
    expect(autoCloseShiftIfIdle(s, start + 60_000, start, { idleMs: 30_000 })).toBe(true)
  })
})
