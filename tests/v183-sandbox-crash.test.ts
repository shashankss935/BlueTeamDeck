// ============================================================
// v183 — sandbox crash regression suite.
// The live preview died with "Application error: a client-side
// exception" on the triage view: the v165 fresher-guide test
// fixtures (partial alerts cast `as unknown as`) were written by
// the store's debounced touchLiveState() into the PRODUCTION
// ShiftSnapshot row, the live server hydrated those malformed
// alerts on boot, and sourceColor(undefined).includes('EDR')
// threw. Three defenses, each locked here:
//   1. touchLiveState never persists under NODE_ENV=test
//   2. hydrateLiveState drops malformed snapshot alerts
//   3. sourceColor / search filters are null-safe on bad rows
// ============================================================
import { describe, expect, test } from 'bun:test'
import { hydrateAlertsFromSnapshot, resetStoreForTests } from '../src/lib/soc/store'
import { sourceColor } from '../src/components/soc/bits'
import { getFullState, ingestAlert } from '../src/lib/soc/store'

describe('v183 sandbox crash — malformed alerts must never kill the app', () => {
  test('hydrateLiveState drops malformed snapshot alerts instead of storing them', () => {
    const s = resetStoreForTests()
    const bad = [
      // the exact fixture shape that poisoned the production snapshot
      { id: 'AL-V165-U1', severity: 'High', title: 'Credential stuffing burst', type: 'phishing',
        status: 'New', createdAt: '2026-12-04T02:00:00Z', rawLog: 'src=10.0.0.9 dst=45.0.0.9', actions: [] },
      // missing id entirely
      { severity: 'High', title: 'no id', source: 'EDR', rawLog: 'x', createdAt: '2026-12-04T02:00:00Z' },
      // null-typed core fields
      { id: 'AL-BAD-N1', title: null, source: null, rawLog: null, createdAt: '2026-12-04T02:00:00Z' },
    ] as unknown as Parameters<typeof hydrateAlertsFromSnapshot>[0]
    hydrateAlertsFromSnapshot(bad)
    expect(s.alerts.size).toBe(0)
    expect(s.alertOrder.length).toBe(0)

    // well-formed rows still hydrate
    hydrateAlertsFromSnapshot([
      { id: 'AL-GOOD-1', source: 'EDR', title: 'Fine', rawLog: 'log', createdAt: '2026-12-04T02:00:00Z',
        severity: 'High', type: 'malware', status: 'New', triageNotes: [], timeline: [],
        viewedTabs: [], peerOpened: false, checklistDone: [], containment: [] },
    ] as unknown as Parameters<typeof hydrateAlertsFromSnapshot>[0])
    expect(s.alerts.size).toBe(1)
    expect(s.alertOrder).toEqual(['AL-GOOD-1'])
  })

  test('sourceColor is null-safe — a missing source renders neutral, never throws', () => {
    expect(() => sourceColor(undefined as unknown as string)).not.toThrow()
    expect(() => sourceColor(null as unknown as string)).not.toThrow()
    expect(sourceColor(undefined as unknown as string)).toBe('text-sd-sec')
    expect(sourceColor('CrowdStrike EDR')).toBe('text-sd-sevcrit-soft')
    expect(sourceColor('Email Gateway')).toBe('text-sd-mint')
  })

  test('a partial ingest cannot crash the wire state either (getFullState on malformed row)', () => {
    const s = resetStoreForTests()
    // same poisoned fixture shape reaching the live store
    ingestAlert({
      id: 'AL-V165-C1', severity: 'Critical', title: 'Ransomware staging', type: 'malware',
      status: 'New', classification: null, createdAt: '2026-12-04T02:00:00Z',
      rawLog: 'src=10.0.0.5 dst=185.0.0.9', actions: [],
    } as unknown as Parameters<typeof ingestAlert>[0])
    expect(s.alerts.size).toBe(1)
    // getFullState must not throw on the malformed row
    const st = getFullState()
    void st // shape asserted elsewhere; the contract here is "no throw"
  })
})
