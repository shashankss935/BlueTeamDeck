import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  PIVOT_CATALOGUE, PROOF_EXERCISES, evaluateProofGate, gradeDisposition,
  proofStandard, runPivot, socraticHint, spoilerScan, type ProofSubmission,
} from '../src/lib/soc/proof-board'
import { gradeProofExercise } from '../src/lib/soc/proof-exercises-server'
import { classifyAlert, redactAlert, resetStoreForTests, ingestAlert } from '../src/lib/soc/store'

const alert: any = {
  id: 'A-PROOF-1', severity: 'High', username: 'r.das', hostname: 'teller-wks-14',
  srcIP: '203.0.113.45', dstIP: '10.0.1.15', dstPort: 443, protocol: 'tcp',
  eventTime: '2026-12-24T10:00:00Z', createdAt: '2026-12-24T10:01:00Z', repeatCount: 3,
  entities: [{ type: 'ip', value: '203.0.113.45' }, { type: 'account', value: 'r.das' }],
  enrichment: { srcGeo: 'Example City', srcASN: 'AS64500 Example', intelHits: [{ source: 'FeedA', verdict: 'listed', confidence: 'medium', lastSeen: '2026-12-20' }] },
  packet: { intake: { estate: 'bfsi', assetRole: 'teller workstation', criticality: 'Tier-1', zone: 'branch' },
    baseline: { role: 'teller', normal30d: 'branch hours only', changeCheck: 'No matching change ticket found' } },
  evidence: {
    logs: [{ source: 'IdP', ts: '2026-12-24T10:00:00Z', text: 'sign-in success asn=AS64500' }],
    corp: {
      hr: { employee: 'R Das', title: 'Teller', department: 'Retail Banking', manager: 'Mgr', site: 'HQ', hireDate: '2023-01-01', status: 'active — on site', flags: [] },
      changes: [{ id: 'CHG-9', title: 'Scanner', window: 'Sun 02:00-04:00', requester: 'ops', approver: 'cab', covers: true, note: 'scanner window' }],
      asset: { name: 'teller-wks-14', role: 'teller workstation', criticality: 'Tier-1', businessOwner: 'Retail', itOwner: 'IT', dataClassification: 'Confidential', environment: 'Production', exposure: 'internal', patchedWithin: '9d', notes: [] },
      priors: [{ when: '3 weeks ago', what: 'similar sign-in', outcome: 'closed benign (travel)', sameEntity: 'r.das' }],
      peerBaseline: 'tellers sign in 08:00-18:00 from branch ASN',
    },
    identity: { accountType: 'user', privilegeLevel: 'standard', authHistory: [{ ts: '2026-12-24T10:00:00Z', user: 'r.das', result: 'success', method: 'password+MFA', src: '203.0.113.45', geo: 'Example City' }],
      sessions: [], mfa: { method: 'authenticator', registered: '2024-01-01', events: [] }, riskSignals: [] },
  },
}

function goodProof(sev = 'High'): ProofSubmission {
  const kinds = sev === 'Critical' ? ['identity', 'change', 'scope', 'baseline'] as const : ['identity', 'change', 'scope', 'baseline'] as const
  return {
    board: kinds.map((k, i) => ({
      id: `${k}:x`, claim: `${k} record checked against the alert story`, source: `${k} (SIM)`,
      sourceKind: k, timestamp: '2026-12-24T10:00:00Z', reliability: 'high' as const, simulated: true,
      column: i === 1 ? 'against' as const : 'for' as const, why: 'decides authorisation',
    })),
    falsification: { statement: 'approved change window could explain this — checked change pivot, window does not cover', checkedPivot: 'change' },
    confidence: 80, pivotsRun: [...kinds],
  }
}

describe('v233 proof board core', () => {
  test('pivot catalogue covers identity/Entra + full catalogue, all SIM-labelled', () => {
    const kinds = PIVOT_CATALOGUE.map((p) => p.kind)
    for (const k of ['identity', 'ip', 'domain', 'hash', 'host', 'email', 'siem', 'network', 'cloud', 'cmdb', 'change', 'intel', 'vuln', 'prior-cases', 'scope', 'baseline'])
      expect(kinds).toContain(k as never)
    const idn = runPivot(alert, 'identity')
    expect(idn.simulated).toBeTrue()
    expect(idn.items.some((i) => i.claim.includes('Retail Banking'))).toBeTrue()
    expect(idn.items.some((i) => i.claim.includes('MFA'))).toBeTrue()
    expect(runPivot(alert, 'cloud').empty).toBeTrue() // honest empty, no fabrication
    expect(runPivot(alert, 'cloud').note).toContain('No records')
  })

  test('proof gate scales by severity and requires falsification actually checked + confidence', () => {
    expect(proofStandard('Medium').minItems).toBe(2)
    expect(proofStandard('High').minItems).toBe(3)
    expect(proofStandard('Critical').minItems).toBe(4)
    expect(evaluateProofGate(null, 'High').ok).toBeFalse()
    expect(evaluateProofGate(goodProof(), 'High').ok).toBeTrue()
    expect(evaluateProofGate(goodProof(), 'Critical').ok).toBeTrue()
    const lying = goodProof(); lying.pivotsRun = ['identity']; lying.board = lying.board.filter((b) => b.sourceKind !== 'change')
    expect(evaluateProofGate(lying, 'High').missing.join(' ')).toContain('falsification')
    const noConf = goodProof(); noConf.confidence = null
    expect(evaluateProofGate(noConf, 'High').ok).toBeFalse()
  })

  test('grading TP/FP/BTP + FP-vs-BTP explanation + calibration', () => {
    expect(gradeDisposition('True Positive', 'True Positive', 80, goodProof()).correct).toBeTrue()
    expect(gradeDisposition('False Positive', 'Benign True Positive', 95).explanation).toContain('Benign TP')
    expect(gradeDisposition('Benign True Positive', 'False Positive', 95).explanation).toContain('FP')
    expect(gradeDisposition('True Positive', 'False Positive', 100).calibration).toBeLessThan(gradeDisposition('True Positive', 'False Positive', 55).calibration)
  })

  test('FN/TN exercises graded server-side; prompts carry no answer key', () => {
    expect(PROOF_EXERCISES.filter((e) => e.kind === 'false-negative').length).toBeGreaterThanOrEqual(4)
    expect(PROOF_EXERCISES.filter((e) => e.kind === 'true-negative').length).toBeGreaterThanOrEqual(2)
    expect(gradeProofExercise('tn-quiet-1', 'Prove known-good per pattern (window+owner+baseline), close as TN/no incident', 70).correct).toBeTrue()
    expect(gradeProofExercise('fn-finance-1', 'Block all cloud storage', 90).correct).toBeFalse()
    const clientLib = readFileSync(join(process.cwd(), 'src/lib/soc/proof-board.ts'), 'utf8')
    expect(clientLib).not.toContain('KEYS')
    const comp = readFileSync(join(process.cwd(), 'src/components/soc/proof-board.tsx'), 'utf8')
    expect(comp).not.toContain('proof-exercises-server')
  })

  test('Guide ON Socratic priced, never verdict; Guide OFF zero help', () => {
    expect(socraticHint('solo', 1)).toBeNull()
    expect(socraticHint('review', 2)).toBeNull()
    expect(socraticHint('off', 3)).toBeNull()
    expect(socraticHint('guided', 1)?.priceXp).toBe(2)
    expect(socraticHint('guided', 3)?.priceXp).toBe(10)
    expect(socraticHint('learn', 2)?.priceXp).toBe(0)
    for (const r of [1, 2, 3] as const) expect(socraticHint('guided', r)!.text).not.toMatch(/true positive|false positive|benign true/i)
    const comp = readFileSync(join(process.cwd(), 'src/components/soc/proof-board.tsx'), 'utf8')
    expect(comp).toContain("guideMode === 'learn' || guideMode === 'guided'")
    expect(comp).toContain('data-guide-help')
  })

  test('spoiler scan zero on pivot results + redacted alert', () => {
    for (const p of PIVOT_CATALOGUE) expect(spoilerScan(runPivot(alert, p.kind)).hits).toBe(0)
    const planted: any = { ...alert, rawLog: 'x verdict=tp groundTruth=tp', groundTruth: 'True Positive', eventKind: 'attack', triageNotes: [], timeline: [], viewedTabs: [], peerOpened: false, checklistDone: [], containment: [], status: 'New' }
    const out = redactAlert(planted)
    expect(spoilerScan({ rawLog: out.rawLog, groundTruth: out.groundTruth, eventKind: out.eventKind }).hits).toBe(0)
  })

  test('server-side gate: classifyAlert rejects insufficient proof, accepts sufficient', async () => {
    resetStoreForTests()
    const a: any = {
      ...alert, title: 'Proof gate test', type: 'identity', source: 'IdP', description: 'x',
      srcPort: null, dstPort: 443, protocol: 'tcp', rawLog: 'sign-in', mitreId: 'T1078', mitreName: 'Valid Accounts',
      mitreTactic: 'Persistence', groundTruth: 'True Positive', triageGuide: '', why: 'test', actions: [],
      enrichment: alert.enrichment, createdAt: alert.createdAt,
    }
    ingestAlert(a)
    const bad = await classifyAlert(a.id, 'True Positive', 80, { mode: 'solo', proof: { board: [], falsification: { statement: '', checkedPivot: '' }, confidence: 80, pivotsRun: [] } })
    expect(bad.ok).toBeFalse()
    expect(bad.message).toContain('Proof gate')
    const good = await classifyAlert(a.id, 'True Positive', 80, { mode: 'solo', proof: goodProof() })
    expect(good.ok).toBeTrue()
    expect((good.alert as any)?.proof?.grade?.correct).toBeTrue()
  })

  test('action API requires proof; triage + mail wire the shared board', () => {
    const route = readFileSync(join(process.cwd(), 'src/app/api/soc/action/route.ts'), 'utf8')
    expect(route).toContain('if (!body.proof)')
    const triage = readFileSync(join(process.cwd(), 'src/components/soc/triage-view.tsx'), 'utf8')
    expect(triage).toContain('ProofBoardPanel')
    expect(triage).not.toContain("type: 'classify', alertId: a.id, classification: 'False Positive'")
    const mail = readFileSync(join(process.cwd(), 'src/components/soc/mail-view.tsx'), 'utf8')
    expect(mail).toContain('ProofBoardPanel')
  })
})
