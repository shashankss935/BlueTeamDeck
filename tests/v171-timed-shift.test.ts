// ============================================================
// v171 (P5) — configurable timed-shift tests: presets, SLA budgets,
// pick-up/resolve accounting, summaries, and config validation.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { SHIFT_PRESETS, slaFor, recordPickup, recordResolve, remainingMs, expired, summarize, normalizeShiftConfig, type TimedShiftState } from '../src/lib/soc/timed-shift'

function st(minutes = 30, slaEnabled = true): TimedShiftState {
  return { config: { minutes, poolFocus: ['all'], slaEnabled }, startedAt: new Date(Date.now() - 60_000).toISOString(), pickups: {}, resolved: {} }
}

describe('v171 configurable timed shift', () => {
  test('four presets with distinct durations; SLA on except extended', () => {
    expect(SHIFT_PRESETS.length).toBe(4)
    expect(new Set(SHIFT_PRESETS.map((p) => p.minutes))).toEqual(new Set([15, 30, 60, 90]))
    expect(SHIFT_PRESETS.find((p) => p.id === 'extended')!.slaEnabled).toBe(false)
    for (const p of SHIFT_PRESETS) expect(p.blurb.length).toBeGreaterThan(10)
  })

  test('SLA ladder is monotonic: Critical tightest → Info loosest', () => {
    const sevs = ['Critical', 'High', 'Medium', 'Low', 'Info']
    for (let i = 1; i < sevs.length; i++) {
      expect(slaFor(sevs[i]!).resolve).toBeGreaterThan(slaFor(sevs[i - 1]!).resolve)
    }
    expect(slaFor('Critical').pickup).toBe(60)
    expect(slaFor('Weird')).toEqual(slaFor('Info'))
  })

  test('pick-up returns the SLA budget; sla-off returns null', () => {
    const s = st(30, true)
    const b = recordPickup(s, 'A1', 'Critical', Date.now(), 'malware')
    expect(b).toEqual({ pickup: 60, resolve: 1800 })
    expect(s.pickups.A1).toBeDefined()
    const off = st(30, false)
    expect(recordPickup(off, 'A1', 'Critical', Date.now(), 'malware')).toBeNull()
  })

  test('pool focus filters the SLA clock to the chosen categories', () => {
    const s = st(30, true)
    s.config.poolFocus = ['malware', 'phishing']
    expect(recordPickup(s, 'A1', 'High', Date.now(), 'malware')).not.toBeNull()
    expect(recordPickup(s, 'A2', 'High', Date.now(), 'network')).toBeNull()
  })

  test('resolve within/over the SLA budget; summary computes compliance', () => {
    const s = st(30, true)
    const t0 = Date.now()
    recordPickup(s, 'A1', 'High', t0, 'malware')
    recordPickup(s, 'A2', 'High', t0, 'malware')
    expect(recordResolve(s, 'A1', 'High', t0 + 60_000)).toBe(true)   // 60s ≤ 3600s
    expect(recordResolve(s, 'A2', 'High', t0 + 4000_000)).toBe(false) // way over
    const sum = summarize(s)
    expect(sum.pickups).toBe(2)
    expect(sum.resolved).toBe(2)
    expect(sum.withinSla).toBe(1)
    expect(sum.slaCompliancePct).toBe(50)
  })

  test('sla-off summary reports null compliance, counts still real', () => {
    const s = st(30, false)
    recordPickup(s, 'A1', 'Low', Date.now(), 'net')
    recordResolve(s, 'A1', 'Low', Date.now() + 1000)
    const sum = summarize(s)
    expect(sum.slaCompliancePct).toBeNull()
    expect(sum.resolved).toBe(1)
  })

  test('clock math: remaining/expired; expiredPickups surfaces the leftovers', () => {
    const s = st(1) // 1-minute shift started 60s ago
    expect(expired(s, Date.now())).toBe(true)
    expect(remainingMs(s, Date.now())).toBe(0)
    const fresh = st(30)
    expect(remainingMs(fresh, Date.now() + 0)).toBe(29 * 60_000)
    recordPickup(fresh, 'A9', 'High', Date.now(), 'net')
    expect(summarize(fresh).expiredPickups).toBe(1)
  })

  test('config validation: bounds, pool normalization, defaults', () => {
    expect(normalizeShiftConfig({ minutes: 30 }).ok).toBe(true)
    expect(normalizeShiftConfig({ minutes: 4 }).ok).toBe(false)
    expect(normalizeShiftConfig({ minutes: 300 }).ok).toBe(false)
    const r = normalizeShiftConfig({ minutes: 45, poolFocus: [' malware ', '', 'phishing'], slaEnabled: false }) as { ok: true; config: { minutes: number; poolFocus: string[]; slaEnabled: boolean } }
    expect(r.config.minutes).toBe(45)
    expect(r.config.poolFocus).toEqual(['malware', 'phishing'])
    expect(r.config.slaEnabled).toBe(false)
    expect(normalizeShiftConfig({ minutes: 30 }).config?.poolFocus).toEqual(['all'])
  })
})
