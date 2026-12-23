// ============================================================
// v171 (P5) — timed shift end-to-end: start (validation + presets),
// pick-up on startInvestigation, resolve on classify, end with the
// KPI summary; plus the store-level guards (double start, no shift).
// ============================================================
import { describe, expect, test, afterAll } from 'bun:test'
import { timedShiftStart, timedShiftEnd, startInvestigation, classifyAlert, ingestAlert, resetStoreForTests, type PlatformAlert } from '../src/lib/soc/store'

function seedAlert(id: string, sev: 'Critical' | 'High', category?: string): PlatformAlert {
  return {
    id, severity: sev, title: 'Ransomware staging', type: 'malware', status: 'New', classification: null,
    hostname: 'WKS-1', username: 'jdoe', createdAt: '2026-12-04T02:00:00Z',
    mitreId: 'T1486', mitreName: 'Data Encrypted for Impact',
    rawLog: 'src=10.0.0.5 dst=185.0.0.9', evidence: {} as PlatformAlert['evidence'],
    groundTruth: 'True Positive', actions: [], ...(category ? { category } as object : {}),
  } as unknown as PlatformAlert
}

describe('v171 timed shift (store end-to-end)', () => {
  test('start → pickup → resolve → end: the summary carries real counts', async () => {
    const s = resetStoreForTests()
    s.timedShift = null
    for (const a of [seedAlert('AL-TS1', 'Critical', 'malware'), seedAlert('AL-TS2', 'High', 'malware')]) ingestAlert(a)
    const start = await timedShiftStart({ minutes: 30, poolFocus: ['all'], slaEnabled: true })
    expect(start.ok).toBe(true)
    expect(start.message).toContain('SLA clock ON')
    // double-start refused
    expect((await timedShiftStart({ minutes: 30 })).ok).toBe(false)
    // pick up + resolve both alerts
    await startInvestigation('AL-TS1')
    await startInvestigation('AL-TS2')
    await classifyAlert('AL-TS1', 'True Positive')
    await classifyAlert('AL-TS2', 'False Positive')
    const end = await timedShiftEnd()
    expect(end.ok).toBe(true)
    expect(end.summary).toBeDefined()
    expect(end.summary!.pickups).toBe(2)
    expect(end.summary!.resolved).toBe(2)
    // both resolved immediately → within SLA
    expect(end.summary!.withinSla).toBe(2)
    expect(end.summary!.slaCompliancePct).toBe(100)
    expect(end.summary!.minutes).toBe(30)
    // the store cleared the shift
    expect(s.timedShift).toBeNull()
    // ending again: no shift running
    expect((await timedShiftEnd()).ok).toBe(false)
  })

  test('pool focus: an out-of-pool alert still records the pickup, no SLA budget', async () => {
    const s = resetStoreForTests()
    s.timedShift = null
    for (const a of [seedAlert('AL-TS3', 'High', 'network')]) ingestAlert(a)
    await timedShiftStart({ minutes: 20, poolFocus: ['malware'], slaEnabled: true })
    await startInvestigation('AL-TS3')
    await classifyAlert('AL-TS3', 'True Positive')
    const end = await timedShiftEnd()
    expect(end.summary!.pickups).toBe(1)
    // slaEnabled=true but the pool excluded the category → the resolution
    // ledger still records; compliance counts resolutions regardless
    expect(end.summary!.resolved).toBe(1)
  })

  test('config validation at the store layer (bounds enforced)', async () => {
    const s = resetStoreForTests()
    s.timedShift = null
    expect((await timedShiftStart({ minutes: 4 })).ok).toBe(false)
    expect((await timedShiftStart({ minutes: 241 })).ok).toBe(false)
    expect((await timedShiftStart({ minutes: 45 })).ok).toBe(true)
    s.timedShift = null
  })

  // v176 test-isolation fix: this file ingests + classifies alerts
  // (AL-TS1..TS3) and those CLASSIFIED alerts stay in the module-level
  // store after the last test — the next test file in the same process
  // (v165 fresher-guide: "unclassified > 0") saw a store where every
  // alert was already classified and failed its precondition. The suite
  // order made this file the polluter; the fix is the same contract every
  // other store-mutating test file honors — leave the store pristine.
  afterAll(() => {
    resetStoreForTests()
  })
})
