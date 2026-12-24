// ============================================================
// v64-D — MULTI-DAY CAMPAIGNS + RECOVERY VALIDATION tests.
// Pure model (campaign-plan.ts) + route-level recovery grading +
// the engine's durable-plan behavior (in-process, no sockets).
// ============================================================
import { describe, expect, test, afterAll } from 'bun:test'
import {
  recordInterruption, duePlans, consumePlan, planNote,
  recoveryChecklist, gradeRecovery, readExtension, writeExtension,
  MAX_PLANS, type CampaignPlan,
} from '../src/lib/soc/shared/campaign-plan'
import { emptyMemory } from '../src/lib/soc/shared/adversary-memory'
import { db } from '../src/lib/db'
import { TEST_COOKIE } from './authed'

type Ctx = { params: Promise<{ action: string[] }> }

async function inv(action: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const { POST } = await import('../src/app/api/soc/investigation/[...action]/route.ts')
  const req = new Request('http://local/api/soc/investigation', {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: TEST_COOKIE, ...headers }, body: JSON.stringify(body),
  })
  const res = await POST(req as never, { params: Promise.resolve({ action: action.split('/') }) })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

const createdCases: string[] = []
afterAll(async () => {
  for (const id of createdCases) {
    await db.scoreRecord.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.evidenceItem.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.actionRecord.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.handoff.deleteMany({ where: { caseId: id } }).catch(() => {})
    await db.case.deleteMany({ where: { id } }).catch(() => {})
  }
})

const NOW = new Date('2026-11-14T10:00:00Z')
const DAY = 86_400_000

function mkPlan(overrides: Partial<CampaignPlan> = {}): Omit<CampaignPlan, 'createdAt' | 'expiresAt' | 'day'> & { day?: number } {
  return {
    id: 'CHAIN-AAAA',
    chainKey: 'phish-to-c2',
    label: 'Phishing to C2',
    steps: [
      { template: 'phish-campaign', delaySec: 0 },
      { template: 'edr-encoded-powershell', delaySec: 300 },
    ],
    ctx: { extIP: '203.0.113.9', intIP: '10.0.2.55', host: 'fin-wks-04', user: 'j.chen', domain: 'cdn-metrics.example' },
    interrupted: { at: '2026-11-13T09:00:00Z', reason: 'containment', containedBy: 'isolate-host fin-wks-04', firedSteps: 2, cancelledSteps: 2 },
    ...overrides,
  }
}

describe('v64-D: durable campaign plans (pure model)', () => {
  test('an interruption records the plan; day boundary gates the resume', () => {
    let plans: CampaignPlan[] = []
    plans = recordInterruption(plans, mkPlan(), NOW)
    expect(plans.length).toBe(1)
    expect(plans[0]!.day).toBe(1)
    expect(plans[0]!.steps.length).toBe(2)
    // same day: not due
    expect(duePlans(plans, new Date(NOW.getTime() - 2 * DAY)).length).toBe(0)
    // interruption was > 1 day ago (13th 09:00 vs 14th 10:00): due
    expect(duePlans(plans, NOW).length).toBe(1)
  })

  test('expired plans never resume (TTL 7 days)', () => {
    const plans = recordInterruption([], { ...mkPlan(), interrupted: { at: '2026-11-01T00:00:00Z', reason: 'containment', firedSteps: 2, cancelledSteps: 2 } }, NOW)
    expect(duePlans(plans, NOW).length).toBe(0)
  })

  test('bounded: MAX_PLANS with oldest-interrupted eviction; re-interruption replaces by id', () => {
    let plans: CampaignPlan[] = []
    for (let i = 0; i < MAX_PLANS + 2; i++) {
      plans = recordInterruption(plans, mkPlan({ id: `CHAIN-${i}000`, interrupted: { at: new Date(NOW.getTime() - (20 - i) * DAY).toISOString(), reason: 'containment', firedSteps: 1, cancelledSteps: 1 } }), NOW)
    }
    expect(plans.length).toBe(MAX_PLANS)
    // the oldest (CHAIN-0000) was evicted, the newest survive
    expect(plans.some((p) => p.id === 'CHAIN-0000')).toBe(false)
    // re-interruption of the same id replaces (no duplicate)
    const before = plans.length
    plans = recordInterruption(plans, mkPlan({ id: plans[plans.length - 1]!.id }), NOW)
    expect(plans.length).toBe(before)
  })

  test('consumePlan removes the resumed plan; planNote carries the day + infra continuity', () => {
    let plans = recordInterruption([], mkPlan(), NOW)
    const [p] = duePlans(plans, NOW)
    plans = consumePlan(plans, p!.id)
    expect(plans.length).toBe(0)
    expect(planNote(p!)).toContain('campaign day 1')
    expect(planNote(p!)).toContain('203.0.113.9')
  })

  test('memory.json round-trip: extension rides alongside adversary memory (back-compat with old files)', () => {
    const legacy = emptyMemory() // pre-v64 file: no plans key
    expect(readExtension(legacy as never).plans).toEqual([])
    const withPlans = writeExtension(legacy, { plans: recordInterruption([], mkPlan(), NOW) })
    expect((withPlans as { plans?: CampaignPlan[] }).plans!.length).toBe(1)
    expect(readExtension(withPlans as never).plans.length).toBe(1)
  })
})

describe('v64-D: recovery validation (checklists + grading)', () => {
  test('checklists scale with asset class (DC is the strictest)', () => {
    expect(recoveryChecklist('workstation').length).toBe(3)
    const dc = recoveryChecklist('domain-controller')
    expect(dc.length).toBe(5)
    expect(dc.some((c) => c.key === 'credential-hygiene')).toBe(true)
    expect(recoveryChecklist('cloud-account').some((c) => c.key === 'keys-rotated')).toBe(true)
    expect(recoveryChecklist('network-edge').some((c) => c.key === 'rule-verified')).toBe(true)
  })

  test('evidence-cited checks earn credit; blanket "looks fine" does not', () => {
    const cl = recoveryChecklist('workstation')
    const good = gradeRecovery({
      checks: [
        { key: 'host-restored', evidence: 'edr heartbeat resumed 14:02, host ws-1 back in inventory' },
        { key: 'clean-telemetry', evidence: 'no recurrence of powershell persistence across 2h post-restore' },
        { key: 'timeline-documented', evidence: 'closure note carries containment 13:47 + restoration 14:02' },
      ],
      closureNote: 'restored and verified',
    }, cl)
    expect(good.earned).toBe(3)
    expect(good.missing).toEqual([])
    expect(good.blanket).toBe(false)

    const bare = gradeRecovery({
      checks: [{ key: 'host-restored', evidence: 'ok' }, { key: 'clean-telemetry', evidence: 'fine' }],
      closureNote: 'looks fine',
    }, cl)
    expect(bare.earned).toBe(0)
    expect(bare.missing.length).toBe(3)
    expect(bare.blanket).toBe(true)
  })
})

describe('v64-D: recovery action (route-level)', () => {
  test('422 without a verified containment; graded + persisted with one', async () => {
    const open = await inv('open', { scenarioKey: 'phish-to-c2', seed: 646464, analyst: 'rec-tester' })
    createdCases.push(String(open.body.caseId))
    const as = { 'x-soc-analyst-token': String(open.body.analystToken) }

    const early = await inv('recovery', { caseId: open.body.caseId, checks: [], closureNote: 'x' }, as)
    expect(early.status).toBe(422)

    // climb to L3, contain the case-world host, then verify recovery
    await inv('handoff', { caseId: open.body.caseId, toTier: 'L2', ticket: 'T-1' }, as)
    const col = await inv('collect', { caseId: open.body.caseId, query: { source: 'edr' }, label: 'e' }, as)
    await inv('handoff', { caseId: open.body.caseId, toTier: 'L3', brief: 'C2 containment authority for recovery validation test.', citedEvidenceIds: [String(col.body.evidenceId)] }, as)
    const { deriveBlueprint } = await import('../src/lib/soc/investigation')
    const host = deriveBlueprint('phish-to-c2', 646464)!.entities.host
    const cont = await inv('containment', { caseId: open.body.caseId, kind: 'isolate-host', target: host, assetClass: 'workstation', user: 'rec-tester' }, as)
    expect(cont.status).toBe(200)

    const rec = await inv('recovery', {
      caseId: open.body.caseId,
      checks: [
        { key: 'host-restored', evidence: 'edr heartbeat resumed; host back in service at 14:02' },
        { key: 'clean-telemetry', evidence: '2h clean post-restoration, no indicator recurrence' },
        { key: 'timeline-documented', evidence: 'closure note carries containment + restoration timestamps' },
      ],
      closureNote: 'Restored and verified with telemetry evidence.',
    }, as)
    expect(rec.status).toBe(200)
    const r = rec.body.recovery as { earned: number; max: number; perAction: Array<{ earned: number; missing: string[] }> }
    expect(r.max).toBeGreaterThanOrEqual(3)
    expect(r.earned).toBe(r.max)
    expect(r.perAction[0]!.missing).toEqual([])

    // the recovery score persisted on the case
    const scores = await db.scoreRecord.findMany({ where: { caseId: String(open.body.caseId), kind: 'recovery' } })
    expect(scores.length).toBe(1)
    expect(scores[0]!.max).toBe(r.max)
  })
})
