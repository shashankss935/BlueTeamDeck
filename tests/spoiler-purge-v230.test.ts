import { describe, expect, test } from 'bun:test'
import { redactAlert, scrubRawLogSpoilers } from '../src/lib/soc/store'
import type { PlatformAlert } from '../src/lib/soc/store'

const SPOILER_RE = /\b(?:sandbox_verdict|feed_verdict|verdict|disposition|groundTruth)=|\bbenign=(?:true|false)\b/i

describe('Batch 2: spoiler purge & redaction boundary', () => {
  test('scrubRawLogSpoilers strips verdict/disposition/benign/groundTruth tags while keeping neutral telemetry', () => {
    const raw =
      'ts=2026-12-24 ndr src=10.0.0.5 dst=198.51.100.7:443 action=allow verdict=malicious disposition=quarantined benign=true sandbox_verdict="macro_downloads_payload" feed_verdict="c2 (historic)" groundTruth=tp | bytes_out=4200'
    const clean = scrubRawLogSpoilers(raw)
    expect(clean).not.toMatch(SPOILER_RE)
    expect(clean).toContain('src=10.0.0.5')
    expect(clean).toContain('action=allow')
    expect(clean).toContain('bytes_out=4200')
  })

  test('planted-leak test: redactAlert catches and strips injected verdict/groundTruth/log spoilers before classification', () => {
    const planted = {
      id: 'A-PLANT-1',
      title: 'Suspicious PowerShell',
      type: 'powershell',
      severity: 'High',
      source: 'EDR',
      timestamp: '2026-12-24T12:00:00Z',
      rawLog: 'ts=12:00 host=fin-01 cmd="pwsh -enc AAA" verdict=tp disposition=isolate benign=false',
      templateKey: 'ps-encoded',
      variantKey: 'ps-encoded#v1',
      variantTell: 'secret-tell',
      eventKind: 'attack',
      groundTruth: 'true_positive',
      why: 'because it is evil',
      evidence: {
        logs: [{ source: 'EDR', ts: '2026-12-24T12:00:00Z', text: 'edr event verdict=malicious disposition=block' }],
        events: [],
        attackTimeline: [],
        mitre: [],
        response: { investigate: [], contain: [], eradicate: [], recover: [], escalate: '', closure: '' },
        checklist: [],
        corp: {
          hr: { employee: 'Kim', title: 'Analyst', department: 'IT', manager: 'Mgr', site: 'HQ', hireDate: '2023-01-01', status: 'active — on site', flags: [] },
          changes: [{ id: 'CHG-1', title: 'Patch', window: 'Mon 02:00', requester: 'ops', approver: 'cab', covers: true, note: 'text' }],
          asset: { name: 'fin-01', role: 'wks', criticality: 'Tier-2', businessOwner: 'Fin', itOwner: 'IT', dataClassification: 'Internal', environment: 'Production', exposure: 'internal', patchedWithin: '9d', notes: [] },
          priors: [],
        },
      },
    } as unknown as PlatformAlert

    // Confirm the planted fixture WOULD trip the spoiler scan unredacted
    expect(planted.rawLog).toMatch(SPOILER_RE)
    expect(planted.evidence!.logs[0]!.text).toMatch(SPOILER_RE)

    const out = redactAlert(planted)
    expect(out.templateKey).toBeUndefined()
    expect(out.variantKey).toBeUndefined()
    expect(out.variantTell).toBeUndefined()
    expect(out.eventKind).toBeUndefined()
    expect(out.groundTruth).toBeUndefined()
    expect(out.why).toBeUndefined()
    expect(out.evidence?.corp?.changes[0]?.covers).toBeUndefined()
    expect(out.rawLog).not.toMatch(SPOILER_RE)
    expect(out.evidence?.logs[0]?.text).not.toMatch(SPOILER_RE)
  })
})
