// ============================================================
// v222 P0-4 — canonical alert-metrics selector: the counter
// consistency test. Every surface (top bar "generated", Home
// "open", sidebar "new", Command "open / total seen", Triage
// status chips) must consume alertMetrics() fields; identical
// metrics agree everywhere and distinct metrics stay distinct
// with documented denominators.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  floorCounts, alertMetrics, metricsDenominator,
  type CountableAlert,
} from '../src/lib/soc/shared/floor-counts'

const mk = (severity: string, status: string): CountableAlert => ({ severity, status })

describe('P0-4 — alertMetrics canonical fields', () => {
  const window: CountableAlert[] = [
    mk('Critical', 'New'),
    mk('High', 'New'),
    mk('Medium', 'Investigating'),
    mk('Low', 'Classified'),
    mk('Critical', 'Resolved'),
    mk('High', 'Escalated'),
    mk('Info', 'New'),
    mk('Medium', 'Resolved'),
  ]

  test('open counts not-Resolved regardless of triage progress', () => {
    const m = alertMetrics(window)
    // 8 total; 2 resolved → 6 open (Investigating/Classified/Escalated are still open)
    expect(m.open).toBe(6)
  })

  test('new counts exactly status New (the sidebar badge field)', () => {
    const m = alertMetrics(window)
    expect(m.newCount).toBe(3)
    // agrees with the shell's own derivation over the same list
    expect(window.filter((a) => a.status === 'New').length).toBe(m.newCount)
  })

  test('activeInWindow excludes resolved; totalSeen floors at lifetime pool', () => {
    const m = alertMetrics(window, { generated: 900, pool: 270 })
    expect(m.activeInWindow).toBe(6)
    expect(m.totalSeen).toBe(270)
    expect(m.generated).toBe(900)
    // pool < window length never shrinks the truth (defensive Math.max)
    const m2 = alertMetrics(window, { pool: 3 })
    expect(m2.totalSeen).toBe(8)
  })

  test('identical fields agree across every consumer shape', () => {
    // the four surfaces all call the same selector with the same inputs →
    // same numbers. Simulated: Home (no lifetime), shell + Command (with pool).
    const home = alertMetrics(window)
    const shell = alertMetrics(window, { generated: 900, pool: 270 })
    expect(home.open).toBe(shell.open)
    expect(home.newCount).toBe(shell.newCount)
    expect(home.activeInWindow).toBe(shell.activeInWindow)
  })

  test('floorCounts agreement (the B3.1 pin still holds through the new API)', () => {
    const m = alertMetrics(window)
    const fc = floorCounts(window)
    expect(m.open).toBe(fc.open)
    expect(m.totalSeen).toBe(Math.max(fc.total, fc.total))
  })

  test('metricsDenominator reads with the standardised window/pool wording', () => {
    const m = alertMetrics(window, { pool: 270 })
    expect(metricsDenominator(m)).toBe('6 active in window · 270 total pool')
  })

  test('0/0 no-data shape stays honest (feeds P0-8)', () => {
    const m = alertMetrics([])
    expect(m.open).toBe(0)
    expect(m.newCount).toBe(0)
    expect(m.activeInWindow).toBe(0)
    expect(m.totalSeen).toBe(0)
  })
})
