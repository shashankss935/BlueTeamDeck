// ============================================================
// v63.2 ITEM 8 — gap-closing tests: features that SHIPPED in Phases
// 2–4 whose claims had no pinning test:
//   1. the scenario quality validator actually runs on the 5 shipped
//      scenarios and they all pass (the advanced.ts header claims it;
//      nothing verified it)
//   2. contradiction pairs reference REAL catalogue templates
//   3. interview mode disables adaptive difficulty AND hints (integration
//      of the two guards)
//   4. detection-lab rule contract: caller-supplied sets only (no hidden
//      totals to leak) and the math (fp estimate / tp recall)
//   5. refire grading bands (XP once per cluster)
//   6. CEF/NDJSON export shape
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  SCENARIOS, scenarioFor, deriveBlueprint, deriveWorld,
} from '../src/lib/soc/investigation'
import {
  validateScenarioQuality, CONTRADICTION_PAIRS, interviewModeGuard,
  adaptDifficulty, runLabRule, type DifficultyState,
} from '../src/lib/soc/investigation/advanced'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { gradeRefire, toCef, toNdjson } from '../src/lib/soc/investigation/expansion'

describe('v63.2 gap: scenario quality validator on the SHIPPED scenarios', () => {
  test('all 7 shipped scenarios (incl. v70 Realistic/Interview) pass every quality check', () => {
    expect(SCENARIOS.length).toBe(7)
    for (const sc of SCENARIOS) {
      const bp = deriveBlueprint(sc.key, 424242)!
      const world = deriveWorld(sc.key, 424242)!
      const r = validateScenarioQuality(sc.stages, world, bp)
      expect(r.ok, `${sc.key} quality: ${JSON.stringify(r.errors)}`).toBe(true)
    }
  })

  test('the validator FAILS a synthetic broken scenario (it has teeth)', () => {
    const sc = SCENARIOS[0]!
    const bp = deriveBlueprint(sc.key, 424242)!
    // a stage with no ground-truth events
    const broken = [...sc.stages, { key: 'nonexistent-stage', sources: ['edr'], expectedFinding: 'x', verdict: 'attack' }]
    const r = validateScenarioQuality(broken, deriveWorld(sc.key, 424242)!, bp)
    expect(r.ok).toBe(false)
    expect(r.errors.some((e) => e.check === 'causal-consistency')).toBe(true)
  })
})

describe('v63.2 gap: contradiction pairs reference real templates', () => {
  test('every pair names an existing catalogue template', () => {
    expect(CONTRADICTION_PAIRS.length).toBeGreaterThanOrEqual(3)
    for (const p of CONTRADICTION_PAIRS) {
      const t = ALERT_TEMPLATES.find((x) => x.key === p.alertTemplateKey)
      expect(t, `contradiction pair references missing template ${p.alertTemplateKey}`).toBeTruthy()
      expect(p.explanation.length).toBeGreaterThan(20)
      expect(p.where.length).toBeGreaterThan(3)
    }
  })
})

describe('v63.2 gap: interview mode integration (adaptive off + hints off)', () => {
  test('interview disables adaptive difficulty at the integration point', () => {
    const guard = interviewModeGuard('interview')
    expect(guard.adaptiveDisabled).toBe(true)
    expect(guard.hintsAllowed).toBe(false)
    // and the adaptive engine honors it: a DifficultyState with disabled=true
    // never shifts even on 5 straight 100% scores
    const state: DifficultyState = { level: 5, lastShiftAt: 0, disabled: guard.adaptiveDisabled }
    const { state: s2, shifts } = adaptDifficulty(state, Array.from({ length: 5 }, () => ({ earned: 100, max: 100, supported: true })))
    expect(shifts).toEqual([])
    expect(s2.level).toBe(5)
  })

  test('training mode keeps both on', () => {
    const guard = interviewModeGuard('training')
    expect(guard.adaptiveDisabled).toBe(false)
    expect(guard.hintsAllowed).toBe(true)
  })
})

describe('v63.2 gap: detection-lab contract (caller-supplied sets, no hidden totals)', () => {
  test('the lab sees ONLY the sets the caller provides; math is exact', () => {
    const benign = [{ proc: 'chrome.exe', zone: 'corp' }, { proc: 'chrome.exe', zone: 'vpn' }, { proc: 'explorer.exe', zone: 'corp' }]
    const malicious = [{ proc: 'powershell.exe', zone: 'corp' }, { proc: 'powershell.exe', zone: 'vpn' }]
    const r = runLabRule({ id: 'r1', when: { field: 'proc', equals: 'powershell.exe' } }, benign, malicious)
    // hits derive exclusively from the caller's arrays — there is no server-
    // side hidden malicious total this could reveal
    expect(r.benignHits).toBe(0)
    expect(r.maliciousHits).toBe(2)
    expect(r.hits).toBe(2)
    expect(r.fpEstimate).toBe(0)
    expect(r.tpRecall).toBe(1)
  })

  test('a noisy rule shows its FP cost', () => {
    const benign = [{ zone: 'vpn' }, { zone: 'vpn' }, { zone: 'vpn' }]
    const malicious = [{ zone: 'vpn' }]
    const r = runLabRule({ id: 'r2', when: { field: 'zone', contains: 'v' } }, benign, malicious)
    expect(r.benignHits).toBe(3)
    expect(r.fpEstimate).toBe(1) // matched EVERY benign row
    expect(r.tpRecall).toBe(1)
  })
})

describe('v63.2 gap: refire + export contract pins', () => {
  test('refire: dedupe earns once per cluster regardless of copy count', () => {
    const a = gradeRefire({ action: 'dedupe-and-close' }, 3)
    const b = gradeRefire({ action: 'dedupe-and-close' }, 12)
    expect(a.earned).toBeGreaterThan(0)
    expect(a.earned).toBe(b.earned) // copies do not multiply XP
    const ignore = gradeRefire({ action: 'ignore' }, 3)
    expect(ignore.earned).toBe(0)
  })

  test('CEF/NDJSON exports are well-formed', () => {
    const ev = { ts: '2026-11-14T05:00:00Z', source: 'edr', host: 'ws-1', action: 'process', outcome: 'blocked' }
    const cef = toCef(ev)
    expect(cef.startsWith('CEF:0')).toBe(true)
    const nd = toNdjson([ev])
    expect(() => JSON.parse(nd)).not.toThrow()
    expect(JSON.parse(nd).source).toBe('edr')
  })
})
