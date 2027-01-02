// Batch D — labs 13 -> 43, artifact packs wired Guide OFF, timed
// capstone certification gate with semantic/anti-stuffing grading,
// deeper SOC-301/CLOUD-401/DET-401/CTI-401 lessons, stale counts.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ACADEMY_CAPSTONES, ACADEMY_LABS, LAB_TOTALS } from '../src/lib/soc/academy-labs/catalog'
import { LAB_DATASETS, runLabTool } from '../src/lib/soc/academy-labs/engine'
import {
  capstoneIntegrity, gradeCapstone, gradeLab, issueCapstoneAttempt,
  labHints, verifyCapstoneAttempt, LAB_GRADING,
} from '../src/lib/soc/academy-labs/server'
import { ARTIFACT_PACKS } from '../src/lib/soc/academy-artifact-packs'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'

const GOOD_REPORT = [
  'Executive summary: this was a high severity incident and I escalate to the shift lead with a full handover because the evidence shows a real attack.',
  'Evidence timeline: svc.backup took 17 failures with EventCode 4625 from 203.0.113.77 overnight and then one success, which indicates credential compromise.',
  'The finance user a.rahman opened invoice.docm and WINWORD spawned encoded PowerShell, therefore the document chain is malicious and scoped to WS-FIN-014.',
  'Classification: the spray and the document chain are a true positive because independent auth and process evidence corroborate each other.',
  'The normal morning logons are a false positive and benign noise because they match the baseline hosts, users and working hours.',
  'Escalation and containment: disable and reset svc.backup, isolate WS-FIN-014, block 203.0.113.77, and escalate to Level 2 for scope hunting.',
  'Handover: open questions and next checks are listed with timeline times so the next analyst can follow the overnight window without repeating work.',
  'We preserved the auth log, process tree and browser download evidence and noted exact hosts, users, timestamps and counts for every claim made.',
  'We separated what we observed from what we inferred, compared activity against the peer baseline, and recorded confidence for each conclusion reached.',
  'The finance user confirmed the invoice arrived by email, the endpoint team captured evidence, and the network team retained proxy and DNS logs.',
  'Scope remains open until the fleet hunt for certutil and encoded PowerShell completes, because one host proven does not prove one host total.',
  'Recommendations include MFA enforcement for VPN, macro blocking for finance, and a detection rule for success after repeated failures from one source.',
  'Detection improvements were proposed with tuning notes because a rule for encoded PowerShell from Office parents would have caught this chain earlier.',
  'Residual risk remains until credential resets complete and the mailbox rules of affected users are reviewed, therefore the incident stays open with the shift lead.',
].join(' ')

describe('Batch D labs expansion', () => {
  test('86 labs, every course covered, grading complete, starters execute', () => {
    expect(ACADEMY_LABS.length).toBe(86)
    expect(LAB_TOTALS.labs).toBe(86)
    expect(new Set(ACADEMY_LABS.map((l) => l.id)).size).toBe(86)
    expect(new Set(ACADEMY_LABS.map((l) => l.course)).size).toBe(7)
    for (const lab of ACADEMY_LABS) {
      expect(LAB_DATASETS[lab.datasetId]).toBeTruthy()
      expect(LAB_GRADING[lab.id]).toBeTruthy()
      expect(labHints(lab.id)?.length).toBe(3)
      expect(LAB_GRADING[lab.id].checks.reduce((s, c) => s + c.weight, 0)).toBe(100)
      expect(runLabTool(lab.tool, lab.starter, lab.datasetId).ok).toBe(true)
    }
    for (const ds of ['email', 'vuln', 'cloud', 'mailbox', 'identity', 'flow', 'cti']) {
      expect(LAB_DATASETS[ds]).toBeTruthy()
    }
  })

  test('new labs grade correct submissions', () => {
    const email = gradeLab('spl-email-campaign',
      'index=email sender_domain=payroll-verify.example | stats count by action | sort -count',
      'payroll-verify.example campaign: a.rahman clicked, so reset and revoke sessions and purge the mail.')
    expect(email.passed).toBe(true)
    const cloud = gradeLab('kql-cloud-role',
      'AzureActivity | where OperationName contains "roleAssignments" | project TimeGenerated, Caller, OperationName, IpAddress, Status',
      'cloud.admin@example.com granted a role from 203.0.113.201; remove the assignment, revoke sessions and review grants.')
    expect(cloud.passed).toBe(true)
  })
})

describe('Batch D artifact packs wired Guide OFF', () => {
  test('UI and API expose all 7 packs with no hints/AI path', () => {
    expect(ARTIFACT_PACKS.length).toBe(7)
    const panel = readFileSync('src/components/soc/academy/labs-panel.tsx', 'utf8')
    expect(panel).toContain('ARTIFACT_PACKS')
    expect(panel).toContain('ArtifactPackRunner')
    expect(panel).toContain('ArtifactPacksSection')
    const route = readFileSync('src/app/api/soc/academy/labs/route.ts', 'utf8')
    expect(route).toContain("action === 'grade-artifact-pack'")
    expect(route).toContain("action === 'grade-pack'")
    expect(route).toContain('gradeArtifactPack')
    expect(route).toContain('guideOff: true')
    // answers never ship to the client
    expect(panel).not.toContain('academy-artifact-packs-server')
    expect(panel).not.toContain('ACCEPTED')
  })
})

describe('Batch D timed capstone cert gate', () => {
  test('every capstone is a timed gate for its course', () => {
    expect(ACADEMY_CAPSTONES.length).toBe(7)
    for (const cap of ACADEMY_CAPSTONES) {
      expect(cap.certGate).toBe(true)
      expect(cap.timedMinutes).toBeGreaterThanOrEqual(90)
      expect(cap.trackCode).toMatch(/^(SOC|NET|CLOUD|DET|CTI)-/)
    }
    expect(new Set(ACADEMY_CAPSTONES.map((c) => c.trackCode)).size).toBe(7)
  })

  test('attempt tokens bind actor, capstone and window', () => {
    const attempt = issueCapstoneAttempt('user-1', 'capstone-l1-shift', 1_000_000)!
    expect(attempt.timedMinutes).toBe(90)
    const ok = verifyCapstoneAttempt('user-1', 'capstone-l1-shift', attempt.token, 1_000_000 + 60_000)
    expect(ok.ok).toBe(true)
    expect(ok.withinWindow).toBe(true)
    expect(ok.elapsedSec).toBe(60)
    expect(verifyCapstoneAttempt('user-2', 'capstone-l1-shift', attempt.token).ok).toBe(false)
    expect(verifyCapstoneAttempt('user-1', 'capstone-cti', attempt.token).ok).toBe(false)
    const late = verifyCapstoneAttempt('user-1', 'capstone-l1-shift', attempt.token, attempt.deadlineAt + 1000)
    expect(late.ok).toBe(true)
    expect(late.withinWindow).toBe(false)
  })

  test('semantic grading passes analysis and caps keyword stuffing', () => {
    const good = gradeCapstone('capstone-l1-shift', GOOD_REPORT, { certGate: true, withinWindow: true, elapsedSec: 3600 })
    expect(good.integrity?.stuffing).toBe(false)
    expect(good.passed).toBe(true)
    expect(good.certGate?.trackCode).toBe('SOC-101')
    const stuffed = Array.from({ length: 30 }, () =>
      'svc.backup 203.0.113.77 invoice.docm severity escalate disable reset isolate block true positive false positive benign handover timeline').join(' ')
    const bad = gradeCapstone('capstone-l1-shift', stuffed, { certGate: true, withinWindow: true })
    expect(bad.integrity?.stuffing).toBe(true)
    expect(bad.score).toBeLessThanOrEqual(49)
    expect(bad.passed).toBe(false)
    const late = gradeCapstone('capstone-l1-shift', GOOD_REPORT, { certGate: true, withinWindow: false })
    expect(late.passed).toBe(false)
    const integrity = capstoneIntegrity(GOOD_REPORT, { x: [['svc.backup']] })
    expect(integrity.semanticRatio).toBe(1)
  })

  test('route records the gate score and AI judge cannot rescue stuffing', () => {
    const route = readFileSync('src/app/api/soc/academy/labs/route.ts', 'utf8')
    expect(route).toContain("action === 'start-capstone'")
    expect(route).toContain('consumeCapstoneAttemptFor')
    expect(route).toContain('capstoneKey(capstone.trackCode)')
    expect(route).toContain('aiCapstoneJudge')
    const server = readFileSync('src/lib/soc/academy-labs/server.ts', 'utf8')
    expect(server).toContain('verifyCapstoneAttempt')
    expect(server).toContain('integrity.stuffing || args.deterministicScore < 60')
  })
})

describe('Batch D deeper tracks and honest counts', () => {
  test('214 lessons; SOC-301/CLOUD/DET/CTI deepened', () => {
    expect(TOTAL_LESSONS).toBe(214)
    const counts = Object.fromEntries(ACADEMY_TRACKS.map((t) => [t.code, t.lessons.length]))
    expect(counts).toEqual({
      'SOC-101': 42, 'SOC-201': 31, 'SOC-301': 35, 'NET-401': 32,
      'CLOUD-401': 29, 'DET-401': 22, 'CTI-401': 23,
    })
    const ids = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id))
    // 2027-01-02: dcloud-07/08/09, ddet-02, dcti-03 retired as thin
    // duplicates; GCP/scripting/queue/deception ghosts wired in.
    for (const id of ['d301-07', 'd301-08', 'd301-09', 'gcpu-01', 'gcpu-02', 'cloud-19707',
      'ddet-01', 'det-19702', 'ddet-03', 'dcti-04', 'dcti-05', 'cti-19701',
      'l1q-01', 'l1x-script', 'l3x-script']) {
      expect(ids).toContain(id)
    }
    const readme = readFileSync('README.md', 'utf8')
    expect(readme).toContain('214 lessons in 104 modules')
    expect(readme).toContain('86 executable labs')
    const docs = readFileSync('docs/academy-labs-capstones.md', 'utf8')
    expect(docs).toContain('86 executable')
    expect(docs).not.toContain('13 executable')
  })
})
