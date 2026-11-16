// v62 Phase 3 — advanced-training core tests
import { describe, expect, test } from 'bun:test'
import {
  advanceContainment, requiredApprover, applyContainmentToChain, chainProgress,
  appendAudit, auditTampered, validateScenarioQuality, replayWorld,
  CONTRADICTION_PAIRS, adaptDifficulty, interviewModeGuard, runLabRule,
  type ContainmentAction, type PendingChainStep,
} from '../src/lib/soc/investigation/advanced'
import { deriveBlueprint, deriveWorld } from '../src/lib/soc/investigation'

const act = (over: Partial<ContainmentAction> = {}): ContainmentAction => ({
  id: 'a1', kind: 'isolate-host', target: 'fin-ws-14', status: 'proposed', assetClass: 'workstation', ...over,
})

describe('v62: containment lifecycle', () => {
  test('Proposed → Authorized → Executed(sim) → Verified with tier gates', () => {
    expect(requiredApprover('domain-controller')).toBe('L3')
    expect(requiredApprover('workstation')).toBe('L2')
    const r1 = advanceContainment(act(), 'authorized', { tier: 'L2', user: 'l2-lead' })
    expect(r1.ok).toBe(true)
    expect(r1.action.status).toBe('authorized')
    const r2 = advanceContainment(r1.action, 'executed-simulated', { tier: 'L2', user: 'l2-lead' })
    expect(r2.ok).toBe(true)
    const r3 = advanceContainment(r2.action, 'verified', { tier: 'L2', user: 'l2-lead' })
    expect(r3.ok).toBe(true)
    expect(r3.action.status).toBe('verified')
  })

  test('DC containment needs L3 authorization; L1 cannot verify; no skips', () => {
    const dc = act({ assetClass: 'domain-controller' })
    expect(advanceContainment(dc, 'authorized', { tier: 'L2', user: 'x' }).ok).toBe(false)
    const exec = act({ status: 'executed-simulated' })
    const v = advanceContainment(exec, 'verified', { tier: 'L1', user: 'x' })
    expect(v.ok).toBe(false)
    expect(advanceContainment(act(), 'verified', { tier: 'L2', user: 'x' }).ok).toBe(false) // skip
  })
})

describe('v62: closed loop', () => {
  const steps = (): PendingChainStep[] => [
    { chainId: 'c1', stepIndex: 0, firesAtSec: 10, templateKey: 'phishing-attachment', targetHost: 'fin-ws-14', status: 'pending' },
    { chainId: 'c1', stepIndex: 1, firesAtSec: 20, templateKey: 'c2-beacon', targetHost: 'fin-ws-14', c2IP: '203.0.113.66', status: 'pending' },
  ]
  test('isolate-host cancels the chain steps on that host', () => {
    const r = applyContainmentToChain(steps(), act({ kind: 'isolate-host' }), () => 0)
    expect(r.steps.every((s) => s.status === 'cancelled')).toBe(true)
  })
  test('block-ip blocks beacon steps and the adversary sometimes adapts', () => {
    let adapted = 0
    for (let i = 0; i < 50; i++) {
      const r = applyContainmentToChain(steps(), act({ kind: 'block-ip', target: '203.0.113.66' }), () => i / 50)
      expect(r.steps[1]!.status).toBe('blocked')
      if (r.adversaryAdapted) adapted++
    }
    expect(adapted).toBeGreaterThan(10) // ~40% of 50
    expect(adapted).toBeLessThan(40)
  })
  test('ignored containment: pending steps fire when their time comes', () => {
    const after = chainProgress(steps(), 30)
    expect(after.every((s) => s.status === 'fired')).toBe(true)
  })
})

describe('v62: audit trail', () => {
  test('hash-chained, tamper-evident', () => {
    let trail = appendAudit([], 'l1', 'query', 'source=edr')
    trail = appendAudit(trail, 'l2', 'collect', 'evd-1')
    expect(auditTampered(trail)).toBe(false)
    const tampered = [{ ...trail[0]!, detail: 'source=iam' }, trail[1]!]
    expect(auditTampered(tampered)).toBe(true)
  })
})

describe('v62: scenario quality validator', () => {
  test('the 5 shipped scenarios pass (causal, timestamps, verdicts)', () => {
    for (const key of ['phish-to-c2', 'brute-success', 'impossible-travel', 'vpn-geo-fp', 'backup-lookalike-fp']) {
      const bp = deriveBlueprint(key, 4242)!
      const world = deriveWorld(key, 4242)!
      const report = validateScenarioQuality(
        bp.stageVerdicts.map((s) => ({ key: s.stage, sources: s.sources, expectedFinding: s.finding, verdict: s.verdict })),
        world, bp,
      )
      expect(report.ok, `${key}: ${JSON.stringify(report.errors)}`).toBe(true)
    }
  })
  test('a scenario with a missing stage event fails causal consistency', () => {
    const bp = deriveBlueprint('phish-to-c2', 1)!
    const world = deriveWorld('phish-to-c2', 1)!.filter((e) => e.stage !== 'click') // drop a stage
    const report = validateScenarioQuality(bp.stageVerdicts.map((s) => ({ key: s.stage, sources: s.sources, expectedFinding: s.finding, verdict: s.verdict })), world, bp)
    expect(report.ok).toBe(false)
    expect(report.errors[0]!.check).toBe('causal-consistency')
  })
})

describe('v62: replay + contradiction pairs', () => {
  test('replay reproduces the identical world from the seed', () => {
    const a = replayWorld('phish-to-c2', 777, deriveWorld)
    const b = replayWorld('phish-to-c2', 777, deriveWorld)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
  test('contradiction pairs ship (approved-change explains the alert)', () => {
    expect(CONTRADICTION_PAIRS.length).toBeGreaterThanOrEqual(3)
    expect(CONTRADICTION_PAIRS[0]!.where).toContain('change-management')
  })
})

describe('v62: adaptive difficulty + interview mode', () => {
  test('clamped ±1 shift per 5 evidence-gated scores, only on supported runs', () => {
    const state = { level: 5, lastShiftAt: 0, disabled: false }
    const scores = Array.from({ length: 5 }, () => ({ earned: 9, max: 10, supported: true }))
    const good = adaptDifficulty(state, scores)
    expect(good.shifts.length).toBe(1)
    expect(good.state.level).toBe(6)
    // unsupported runs never move it
    const lucky = adaptDifficulty(good.state, Array.from({ length: 5 }, () => ({ earned: 9, max: 10, supported: false })))
    expect(lucky.shifts.length).toBe(0)
  })
  test('interview mode disables adaptation and hints', () => {
    const g = interviewModeGuard('interview')
    expect(g.adaptiveDisabled).toBe(true)
    expect(g.hintsAllowed).toBe(false)
    const disabled = adaptDifficulty({ level: 5, lastShiftAt: 0, disabled: true }, Array.from({ length: 9 }, () => ({ earned: 9, max: 10, supported: true })))
    expect(disabled.shifts.length).toBe(0)
  })
})

describe('v62: L3 detection lab', () => {
  test('rule on labelled sets: hit counts, FP estimate, TP recall', () => {
    const benign = [{ event: 'update' }, { event: 'update' }, { event: 'login' }]
    const malicious = [{ event: 'beacon' }, { event: 'beacon' }]
    const r = runLabRule({ id: 'r1', when: { field: 'event', equals: 'beacon' } }, benign, malicious)
    expect(r.hits).toBe(2)
    expect(r.fpEstimate).toBe(0)
    expect(r.tpRecall).toBe(1)
    const loose = runLabRule({ id: 'r2', when: { field: 'event', contains: 'e' } }, benign, malicious)
    expect(loose.fpEstimate).toBe(2 / 3) // catches benign updates: FP visible
  })
})
