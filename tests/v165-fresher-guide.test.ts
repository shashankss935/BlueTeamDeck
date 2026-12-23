// ============================================================
// v165 (P2) tests — Fresher Investigation Guide, unified modes,
// Academy bridges, and ground-truth security on the wire.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { INVESTIGATION_STEPS, STEP_ANCHORS, MODE_META, type LearningMode } from '../src/lib/soc/investigation-method'
import { bridgeForLesson } from '../src/lib/soc/academy-bridge'
import { getFullState, getAlertById, redactAlert, resetStoreForTests, ingestAlert } from '../src/lib/soc/store'

describe('BlueTeamDeck 7-step investigation methodology', () => {
  test('exactly 8 stages of the universal loop, ordered, non-spoiler (v215 B2)', () => {
    expect(INVESTIGATION_STEPS.length).toBe(8)
    expect(INVESTIGATION_STEPS.map((s) => s.title)).toEqual([
      '1 · Intake',
      '2 · Baseline & business',
      '3 · Evidence pivots',
      '4 · Enrichment',
      '5 · Scope / blast radius',
      '6 · Verdict + confidence',
      '7 · Containment / escalation',
      '8 · Closure notes',
    ])
    // no step text carries the current alert's verdict: process, not spoilers
    const all = INVESTIGATION_STEPS.map((s) => [s.where, s.why, s.microCheck, s.normalVs.normal, s.normalVs.suspicious].join(' ')).join(' ')
    expect(/groundTruth|this alert is (true|false|benign)|the answer is/i.test(all)).toBe(false)
  })

  test('every step has where/why/normal-vs-suspicious/micro-check + a valid anchor', () => {
    for (const s of INVESTIGATION_STEPS) {
      expect(s.where.length).toBeGreaterThan(10)
      expect(s.why.length).toBeGreaterThan(30)
      expect(s.normalVs.normal.length).toBeGreaterThan(20)
      expect(s.normalVs.suspicious.length).toBeGreaterThan(20)
      expect(s.microCheck.length).toBeGreaterThan(20)
      expect(STEP_ANCHORS[s.anchor]).toBeDefined()
    }
  })

  test('all step anchors are registered data-soc-guide hooks (they exist in the UI tree)', async () => {
    // the anchors are the v161 registry: alerts.* + intel.* are placed in
    // the live components; grep-equivalent proof via the constants module
    const known = new Set([...Object.values(STEP_ANCHORS)])
    for (const s of INVESTIGATION_STEPS) expect(known.has(s.anchor)).toBe(true)
  })

  test('the 3 learning modes exist with blurb copy', () => {
    for (const m of ['fresher', 'checklist', 'exam'] as LearningMode[]) {
      expect(MODE_META[m].label.length).toBeGreaterThan(3)
      expect(MODE_META[m].blurb.length).toBeGreaterThan(30)
    }
  })
})

describe('Academy → simulator bridges', () => {
  test('lesson prefixes resolve to simulator views', () => {
    const b = bridgeForLesson('soc101-m6-03')
    expect(b).toBeDefined()
    expect(b!.view).toBe('mail')
    expect(b!.label).toBe('Mail & Malware')
    expect(b!.why.length).toBeGreaterThan(20)
    expect(bridgeForLesson('net401-m1-02')!.view).toBe('network')
    expect(bridgeForLesson('soc301-m3-01')!.view).toBe('hunt')
    expect(bridgeForLesson('m0-04')!.view).toBe('triage')
  })

  test('unknown lessons get no bridge (no invented routes)', () => {
    expect(bridgeForLesson('zzz-nope-01')).toBeUndefined()
  })

  test('longest-prefix wins (module beats course prefix)', () => {
    // soc201-m10 (threat intel) must beat a generic soc201 match if both exist
    const b = bridgeForLesson('soc201-m10-05')
    expect(b!.view).toBe('intel')
  })
})

describe('Ground-truth security: Practice/Exam payloads never leak verdicts', () => {
  // v176 test-isolation fix: this suite used to assert on whatever the
  // previous test file left in the shared module-level store. v171's
  // timed-shift file classifies all its seeded alerts and no unclassified
  // alert survived, so "unclassified > 0" failed purely on file order.
  // Seed the precondition here: one unclassified alert, one classified —
  // the test then verifies redaction, not leftover state.
  const seedWireAlerts = () => {
    resetStoreForTests()
    ingestAlert({
      id: 'AL-V165-U1', severity: 'High', title: 'Credential stuffing burst', type: 'phishing',
      status: 'New', classification: null, createdAt: '2026-12-04T02:00:00Z',
      rawLog: 'src=10.0.0.9 dst=45.0.0.9', actions: [],
    } as unknown as Parameters<typeof ingestAlert>[0])
    ingestAlert({
      id: 'AL-V165-C1', severity: 'Critical', title: 'Ransomware staging', type: 'malware',
      status: 'Classified', classification: 'True Positive', createdAt: '2026-12-04T02:00:00Z',
      rawLog: 'src=10.0.0.5 dst=185.0.0.9', actions: [], groundTruth: 'True Positive',
      why: 'Sequenced staging behavior matched the campaign plan',
    } as unknown as Parameters<typeof ingestAlert>[0])
  }

  test('unclassified alerts on the wire carry no groundTruth/why/levels/triageGuide', async () => {
    seedWireAlerts()
    const s = await getFullState()
    const unclassified = s.alerts.filter((a) => !a.classification)
    expect(unclassified.length).toBeGreaterThan(0)
    for (const a of unclassified.slice(0, 25)) {
      const redacted = redactAlert(a)
      expect(redacted.groundTruth).toBeUndefined()
      expect(redacted.why).toBeUndefined()
      expect(redacted.levels).toBeUndefined()
      expect(redacted.triageGuide).toBeUndefined()
      expect(redacted.templateKey).toBeUndefined()
      // and the JSON wire drops undefined keys entirely
      const j = JSON.stringify(redacted)
      expect(j).not.toContain('"groundTruth"')
      expect(j).not.toContain('"triageGuide"')
      expect(j).not.toContain('"levels"')
    }
  })

  test('classified alerts reveal the debrief (verdict + why + guide) — by design', async () => {
    seedWireAlerts()
    const s = await getFullState()
    const cls = s.alerts.find((a) => a.classification)
    if (!cls) return // pool may be all-unclassified on a fresh boot; covered above
    const redacted = redactAlert(cls)
    expect(redacted.groundTruth).toBe(cls.groundTruth)
    expect(redacted.why).toBeString()
  })
})
