// ============================================================
// CyberRange SOC — v203 incident SLA tests (bun:test)
// The Incident Room inherits the platform's response-time contract:
//   1. incidentSlaState — severity-driven clock, closes at Closed,
//      Low/Info incidents carry no target
//   2. incidentMttaMin — creation → first analyst action
//   3. incidentMttrMin — creation → close, open incidents null
// Run: bun test tests/incident-sla-v203.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { fmtSlaMin, incidentMttaMin, incidentMttrMin, incidentSlaState, SLA_MIN, slaTone } from '@/lib/soc/sla'
import type { Incident } from '@/lib/soc/store'

function inc(over: Partial<Incident> = {}): Incident {
  return {
    id: 'INC-2026-0001',
    title: 'Phishing campaign → C2',
    severity: 'Critical',
    status: 'Open',
    phaseIdx: 0,
    phases: [],
    relatedAlerts: [],
    createdBy: 'you',
    createdAt: new Date('2026-12-18T08:00:00Z').toISOString(),
    timeline: [],
    lessons: '',
    ...over,
  }
}

const T0 = new Date('2026-12-18T09:00:00Z').getTime() // one hour after creation

/* ---------------- 1. the incident SLA clock ---------------- */

describe('v203 incidentSlaState', () => {
  test('an open Critical at age 60m against a 30m target is breached', () => {
    const s = incidentSlaState(inc(), T0)!
    expect(s.slaMin).toBe(SLA_MIN.Critical)
    expect(s.ageMin).toBe(60)
    expect(s.breached).toBe(true)
    expect(s.pct).toBe(100)
    expect(slaTone(s)).toBe('breached')
  })

  test('an open High at age 60m is inside its 240m window (ok tone)', () => {
    const s = incidentSlaState(inc({ severity: 'High' }), T0)!
    expect(s.breached).toBe(false)
    expect(s.pct).toBe(25)
    expect(slaTone(s)).toBe('ok')
    expect(fmtSlaMin(s.slaMin - s.ageMin)).toBe('3h 0m')
  })

  test('a Medium at 1440m sits exactly at the breach boundary', () => {
    const s = incidentSlaState(inc({ severity: 'Medium' }), T0 + (1380 * 60000))!
    expect(s.breached).toBe(true)
  })

  test('a closed incident carries no clock', () => {
    expect(incidentSlaState(inc({ status: 'Closed', closedAt: new Date(T0).toISOString() }), T0)).toBeNull()
  })

  test('Low/Info incidents carry no target (industry contracts stop at Medium)', () => {
    expect(incidentSlaState(inc({ severity: 'Low' as Incident['severity'] }), T0)).toBeNull()
  })
})

/* ---------------- 2. MTTA ---------------- */

describe('v203 incidentMttaMin', () => {
  test('creation → first analyst action on the record', () => {
    const i = inc({ timeline: [
      { at: new Date('2026-12-18T08:03:00Z').toISOString(), by: 'you', text: 'opened the case' },
    ] })
    expect(incidentMttaMin(i)).toBe(3)
  })

  test('system-only timelines and untouched cases read as null', () => {
    const i = inc({ timeline: [{ at: new Date('2026-12-18T08:02:00Z').toISOString(), by: 'system', text: 'created' }] })
    expect(incidentMttaMin(i)).toBeNull()
    expect(incidentMttaMin(inc())).toBeNull()
  })

  test('an impossible negative gap (backdated entry) reads as null, never a lie', () => {
    const i = inc({ timeline: [{ at: new Date('2026-12-18T07:00:00Z').toISOString(), by: 'you', text: '??' }] })
    expect(incidentMttaMin(i)).toBeNull()
  })
})

/* ---------------- 3. MTTR ---------------- */

describe('v203 incidentMttrMin', () => {
  test('creation → close, rounded to 0.1m', () => {
    const i = inc({ status: 'Closed', closedAt: new Date('2026-12-18T08:10:00Z').toISOString() })
    expect(incidentMttrMin(i)).toBe(10)
    const j = inc({ status: 'Closed', closedAt: new Date('2026-12-18T08:00:06Z').toISOString() })
    expect(incidentMttrMin(j)).toBe(0.1)
  })

  test('open incidents read as null — the SLA chip carries the pressure instead', () => {
    expect(incidentMttrMin(inc())).toBeNull()
  })

  test('a Closed status without a timestamp cannot invent an MTTR', () => {
    expect(incidentMttrMin(inc({ status: 'Closed', closedAt: undefined }))).toBeNull()
  })
})
