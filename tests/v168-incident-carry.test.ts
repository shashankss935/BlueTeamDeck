// ============================================================
// v168 (P4) — Alert→Incident lifecycle carries evidence + handoff.
// The L2/IR reviewer inherits the L1 reasoning, not an empty board.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { createManualIncident, ingestAlert, resetStoreForTests, type PlatformAlert } from '../src/lib/soc/store'

function seedOneAlert(id: string): PlatformAlert {
  return {
    id,
    severity: 'Critical',
    title: 'Dropper executed on FIN-WS-112',
    type: 'malware',
    status: 'New',
    classification: null,
    hostname: 'FIN-WS-112',
    username: 'amara',
    createdAt: '2026-12-04T02:20:00Z',
    mitreId: 'T1204.002',
    mitreName: 'User Execution: Malicious File',
    rawLog: 'src=10.0.1.55 dst=185.34.12.9 beacon=60s',
    evidence: {} as PlatformAlert['evidence'],
    groundTruth: 'True Positive',
    actions: [],
  } as unknown as PlatformAlert
}

describe('v168: incident creation carries pinned evidence + handoff', () => {
  test('evidence and note travel with the case and enter the timeline', async () => {
    resetStoreForTests()
    const { alert } = ingestAlert(seedOneAlert('AL-16801'))
    const r = await createManualIncident('Ransomware staging on FIN-WS-112', 'Critical', [alert.id], {
      carriedEvidence: [
        { kind: 'log', label: 'auth log line', detail: '12 failed → success 02:14 UTC, geo Frankfurt vs HQ baseline', relevance: 'core' },
        { kind: 'intel', label: 'C2 IP reputation', detail: '198.51.100.23 — known Emotet stager', relevance: 'supporting' },
      ],
      handoffNote: 'L1: geo-impossible sign-in then stager download within 9 min. disable-account requires your sign-off; do NOT isolate the Tier-0 share without IR approval.',
    })
    expect(r.ok).toBe(true)
    const inc = r.incidents![0]!
    expect(inc.carriedEvidence!.length).toBe(2)
    expect(inc.carriedEvidence![0]!.label).toBe('auth log line')
    expect(inc.carriedEvidence![1]!.relevance).toBe('supporting')
    expect(inc.handoffNote).toContain('disable-account')
    const texts = inc.timeline.map((t) => t.text).join(' | ')
    expect(texts).toContain('Carried evidence from L1')
    expect(texts).toContain('Handoff note:')
    expect(texts).toContain('stager download')
  })

  test('without opts the behavior is the legacy shape (additive contract)', async () => {
    resetStoreForTests()
    const { alert } = ingestAlert(seedOneAlert('AL-16802'))
    const r = await createManualIncident('A second plain incident', 'High', [alert.id])
    expect(r.ok).toBe(true)
    const inc = r.incidents![0]!
    expect(inc.carriedEvidence).toBeUndefined()
    expect(inc.handoffNote).toBeUndefined()
  })

  test('carried artifacts are bounded and sanitized (20 pins, 600-char note)', async () => {
    resetStoreForTests()
    const { alert } = ingestAlert(seedOneAlert('AL-16803'))
    const many = Array.from({ length: 30 }, (_, i) => ({ kind: 'intel', label: `pin-${i}`, detail: 'd', relevance: 'supporting' }))
    const r = await createManualIncident('Bounded carry incident', 'Medium', [alert.id], {
      carriedEvidence: many,
      handoffNote: 'x'.repeat(2000),
    })
    expect(r.ok).toBe(true)
    const inc = r.incidents![0]!
    expect(inc.carriedEvidence!.length).toBe(20)
    expect(inc.handoffNote!.length).toBeLessThanOrEqual(600)
  })

  test('legacy validation still enforced (title/severity guards intact)', async () => {
    resetStoreForTests()
    expect((await createManualIncident('ab', 'High', [])).ok).toBe(false)
    expect((await createManualIncident('A perfectly good title', 'Nope' as never, [])).ok).toBe(false)
  })
})
