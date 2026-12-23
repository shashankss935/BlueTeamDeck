// ============================================================
// v170 (P4) — Threat Hunt execution binding:
//   1. a TP/GAP close requires the FULL query plan executed
//   2. escalateHunt promotes a closed hunt into an incident with
//      the conclusion + journal carried as evidence/handoff
// ============================================================
import { describe, expect, test } from 'bun:test'
import { huntAction, ingestAlert, resetStoreForTests, escalateHunt, type PlatformAlert } from '../src/lib/soc/store'

/** resetStoreForTests leaves hunt sessions alive — clear them too (the
 *  module singleton spans every test in the file). */
function resetHuntState() {
  const s = resetStoreForTests()
  s.hunt.sessions = []
  s.hunt.seq = 0
}

function seedAlerts(n: number, idBase: string): PlatformAlert[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${idBase}-${i}`,
    severity: 'High',
    title: 'Encoded command execution',
    type: 'edr',
    status: 'New',
    classification: null,
    hostname: 'WKS-88',
    username: 'jdoe',
    createdAt: '2026-12-04T02:00:00Z',
    mitreId: 'T1059',
    mitreName: 'Command and Scripting Interpreter',
    rawLog: 'parent=WINWORD.EXE child=powershell.exe flags=-enc',
    evidence: {} as PlatformAlert['evidence'],
    groundTruth: 'True Positive',
    actions: [],
  } as unknown as PlatformAlert))
}

describe('v170: execution binding on hunt close', () => {
  test('TP close with an unexecuted plan is REJECTED with the run-count message', async () => {
    resetHuntState()
    for (const a of seedAlerts(6, 'AL-HUNT')) ingestAlert(a)
    const start = await huntAction({ type: 'start', hypothesisId: 'tech-t1059' })
    expect(start.ok).toBe(true)
    const huntId = (start as { hunt: { id: string } }).hunt.id
    // triage 3 findings but run ZERO plan queries
    const s = { type: 'finding' as const, huntId, alertId: 'AL-HUNT-0', call: 'suspicious' as const, note: 'encoded spawn from Office — off-baseline' }
    await huntAction(s)
    await huntAction({ ...s, alertId: 'AL-HUNT-1', call: 'suspicious', note: 'same pattern' })
    await huntAction({ ...s, alertId: 'AL-HUNT-2', call: 'suspicious', note: 'same pattern' })
    const close = await huntAction({ type: 'close', huntId, conclusion: 'x'.repeat(40), outcome: 'tp' })
    expect(close.ok).toBe(false)
    expect(close.message).toContain('Execution binding')
    expect(close.message).toMatch(/0\/\d+ planned/)
  })

  test('after running the FULL plan the TP close succeeds', async () => {
    resetHuntState()
    for (const a of seedAlerts(6, 'AL-HUNT2')) ingestAlert(a)
    const start = await huntAction({ type: 'start', hypothesisId: 'tech-t1059' })
    const huntId = (start as { hunt: { id: string } }).hunt.id
    await huntAction({ type: 'finding', huntId, alertId: 'AL-HUNT2-0', call: 'suspicious', note: 'n' })
    await huntAction({ type: 'finding', huntId, alertId: 'AL-HUNT2-1', call: 'suspicious', note: 'n' })
    await huntAction({ type: 'finding', huntId, alertId: 'AL-HUNT2-2', call: 'suspicious', note: 'n' })
    // run every planned query step (queryPlan indices 0..2)
    await huntAction({ type: 'query', huntId, qIdx: 0 })
    await huntAction({ type: 'query', huntId, qIdx: 1 })
    await huntAction({ type: 'query', huntId, qIdx: 2 })
    const close = await huntAction({ type: 'close', huntId, conclusion: 'encoded LOLBin execution confirmed on 3 hosts; ruled out the SCCM baseline by path', outcome: 'tp' })
    expect(close.ok).toBe(true)
    expect(close.message).toContain('TRUE POSITIVE')
    expect(close.message).toContain('hunt-escalate')
  })
})

describe('v170: hunt escalation into an incident', () => {
  async function closedHunt(): Promise<string> {
    resetHuntState()
    for (const a of seedAlerts(6, 'AL-ESC')) ingestAlert(a)
    const start = await huntAction({ type: 'start', hypothesisId: 'tech-t1059' })
    const huntId = (start as { hunt: { id: string } }).hunt.id
    await huntAction({ type: 'finding', huntId, alertId: 'AL-ESC-0', call: 'suspicious', note: 'Encoded spawn from WINWORD' })
    await huntAction({ type: 'finding', huntId, alertId: 'AL-ESC-1', call: 'suspicious', note: 'Repeat on second host' })
    await huntAction({ type: 'finding', huntId, alertId: 'AL-ESC-2', call: 'uncertain', note: 'Could be SCCM — needs the baseline check' })
    await huntAction({ type: 'query', huntId, qIdx: 0 })
    await huntAction({ type: 'query', huntId, qIdx: 1 })
    await huntAction({ type: 'query', huntId, qIdx: 2 })
    await huntAction({ type: 'close', huntId, conclusion: 'Encoded LOLBin execution confirmed; SCCM baseline ruled out by path and window.', outcome: 'tp' })
    return huntId
  }

  test('escalate promotes findings into an incident carrying the journal', async () => {
    const huntId = await closedHunt()
    const r = await escalateHunt(huntId)
    expect(r.ok).toBe(true)
    const inc = r.incidents![0]!
    expect(inc.relatedAlerts.length).toBe(3)
    expect(inc.carriedEvidence!.length).toBe(3)
    expect(inc.carriedEvidence![0]!.relevance).toBe('core')   // suspicious = core
    expect(inc.carriedEvidence![2]!.relevance).toBe('supporting') // uncertain = supporting
    expect(inc.handoffNote).toContain('Hunt ')
    expect(inc.handoffNote).toContain('Encoded LOLBin')
    const texts = inc.timeline.map((t) => t.text).join(' ')
    expect(texts).toContain('Carried evidence from L1')
  })

  test('escalating twice still works (a second incident), and an OPEN hunt refuses', async () => {
    const huntId = await closedHunt()
    expect((await escalateHunt(huntId)).ok).toBe(true)
    const second = await escalateHunt(huntId)
    expect(second.ok).toBe(true)
    // open hunt refuses
    resetHuntState()
    for (const a of seedAlerts(6, 'AL-ESC2')) ingestAlert(a)
    const start = await huntAction({ type: 'start', hypothesisId: 'tech-t1059' })
    const openHunt = (start as { hunt: { id: string } }).hunt.id
    expect((await escalateHunt(openHunt)).ok).toBe(false)
  })
})
