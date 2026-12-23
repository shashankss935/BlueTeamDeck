// v122 — platform metrics endpoint + severity targets from live measured
// data: renderer shape, store snapshot truthfulness, and the target math.
import { describe, test, expect, beforeAll } from 'bun:test'
import { renderPlatformMetrics, type PlatformMetricsData } from '../src/lib/soc/platform-metrics'
import { storeMetrics, resetStoreForTests, ingestAlert } from '../src/lib/soc/store'
import { SEVERITY_TARGETS, mixFromCounts, severityDrift, SEVERITY_DRIFT_TOLERANCE, SEVERITY_WINDOW } from '../src/lib/soc/shared/severity-targets'
import { buildAlert, ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import type { EngineAlert } from '../src/lib/soc/shared/ids'
import type { GradingRecord } from '../src/lib/soc/store'

const fixture: PlatformMetricsData = {
  store: {
    alertsTotal: 12,
    byStatus: { New: 7, Investigating: 3, Resolved: 2 },
    bySeverity: { Critical: 2, High: 3, Medium: 4, Low: 3 },
    byTier: { L1: 9, L2: 4, L3: 2 },
    byDifficulty: { easy: 5, medium: 5, hard: 2 },
    chainsActive: 1,
    incidentsOpen: 2,
  },
  analyst: { xp: 1250, totalTriages: 40, correctTriages: 31, escalations: 6 },
  cases: {
    total: 4,
    byStatus: { open: 2, escalated: 1, closed: 1 },
    containmentByStatus: { proposed: 1, authorized: 1, 'executed-simulated': 2, verified: 1 },
    recoverySubmissions: 2,
    recoveryEarned: 9,
    recoveryMax: 12,
    scoresByKind: { verdict: 4, correlation: 2, recovery: 2 },
    scoreEarned: 41,
    scoreMax: 60,
  },
  engineReachable: 1,
}

describe('v122 platform metrics renderer', () => {
  const text = renderPlatformMetrics(fixture)

  test('renders the Prometheus text exposition format', () => {
    expect(text).toContain('# HELP soc_platform_alerts_total')
    expect(text).toContain('# TYPE soc_platform_alerts_by_severity gauge')
    expect(text).toContain('soc_platform_alerts_total 12')
    expect(text).toContain('soc_platform_alerts_by_status{status="New"} 7')
    expect(text).toContain('soc_platform_alerts_by_difficulty{difficulty="hard"} 2')
    expect(text).toContain('soc_platform_incidents_open 2')
    // recovery / eradication validation telemetry (the v62 leftover)
    expect(text).toContain('soc_platform_containment_actions{status="verified"} 1')
    expect(text).toContain('soc_platform_recovery_submissions_total 2')
    expect(text).toContain('soc_platform_recovery_score_earned 9')
    expect(text).toContain('soc_platform_case_scores_total{kind="recovery"} 2')
    // analyst career + engine reachability
    expect(text).toContain('soc_platform_analyst_xp_total 1250')
    expect(text).toContain('soc_platform_engine_reachable 1')
  })

  test('every sample line is metric{labels} number', () => {
    for (const line of text.split('\n')) {
      if (!line || line.startsWith('#')) continue
      expect(line).toMatch(/^soc_platform_[a-z_]+(\{[^}]*\})? -?\d+(\.\d+)?$/)
    }
  })

  test('degrades to 0 on missing fields (never NaN)', () => {
    const bare = renderPlatformMetrics({
      store: { alertsTotal: 0, byStatus: {}, bySeverity: {}, byTier: {}, byDifficulty: {}, chainsActive: 0, incidentsOpen: 0 },
      analyst: { xp: 0, totalTriages: 0, correctTriages: 0, escalations: 0 },
      cases: { total: 0, byStatus: {}, containmentByStatus: {}, recoverySubmissions: 0, recoveryEarned: 0, recoveryMax: 0, scoresByKind: {}, scoreEarned: 0, scoreMax: 0 },
      engineReachable: 0,
    })
    expect(bare).not.toContain('NaN')
    expect(bare).not.toContain('undefined')
    expect(bare).toContain('soc_platform_engine_reachable 0')
  })
})

describe('v122 storeMetrics: the full store, counted truthfully', () => {
  beforeAll(async () => {
    resetStoreForTests()
    // seed 6 alerts from real templates: 2 with a chainId (1 still open),
    // mixed severities/levels — and one from EVERY difficulty bucket
    // (v123 reclassification moved c2-beacon to hard; impossible-travel
    // keeps the medium bucket represented so the sum assertion can't NaN)
    const picks = ['phishing-attachment', 'ssh-bruteforce', 'c2-beacon', 'port-scan', 'p3-hunt-unicorn-compound', 'impossible-travel']
    // the tiered corpus key resolves through patterns-index; the rest are live
    const { TIERED_PATTERN_TEMPLATES: tiered } = await import('../src/lib/soc/shared/patterns-index')
    for (const key of picks) {
      const t = ALERT_TEMPLATES.find((x) => x.key === key) ?? tiered.find((x) => x.key === key)!
      const a = buildAlert(t) as EngineAlert
      if (key === 'c2-beacon' || key === 'port-scan') (a as EngineAlert & { chainId?: string }).chainId = 'chain-x'
      if (key === 'c2-beacon') (a as EngineAlert & { status?: string }).status = 'Resolved'
      ingestAlert(a, { score: 10, lines: [] } as unknown as GradingRecord)
    }
  })
  test('counts every stored alert across all gauges', async () => {
    const m = await storeMetrics()
    expect(m.alertsTotal).toBe(6)
    expect(Object.values(m.byStatus).reduce((x, y) => x + y, 0)).toBe(6)
    expect(Object.values(m.bySeverity).reduce((x, y) => x + y, 0)).toBe(6)
    // tier fit is per-level (one alert can fit several lanes) — at least L1 present
    expect(m.byTier.L1 ?? 0).toBeGreaterThan(0)
    // the v121 difficulty stamps ride through the store
    expect(m.byDifficulty.easy + m.byDifficulty.medium + m.byDifficulty.hard).toBe(6)
    expect(m.byDifficulty.easy).toBeGreaterThan(0)
    expect(m.byDifficulty.medium).toBeGreaterThan(0)
    expect(m.byDifficulty.hard).toBeGreaterThan(0)
    expect(m.byDifficulty.hard).toBeGreaterThanOrEqual(1) // the p3- hunt template
  })
  test('chainsActive counts only chains with unresolved alerts', async () => {
    const m = await storeMetrics()
    expect(m.chainsActive).toBe(1) // port-scan still open on chain-x; c2-beacon resolved
  })
})

describe('v122 severity targets (v69c-calibrated)', () => {
  test('the advance row IS the v69c live measurement', () => {
    expect(SEVERITY_TARGETS.advance).toEqual({ Critical: 0.14, High: 0.21, Medium: 0.25, Low: 0.40, Info: 0 })
  })
  test('every tier target sums to ~1; the pyramid holds below storm', () => {
    for (const [key, mix] of Object.entries(SEVERITY_TARGETS)) {
      const sum = Object.values(mix).reduce((x, y) => x + y, 0)
      expect(Math.abs(sum - 1)).toBeLessThan(0.02)
      // a real-SOC pyramid everywhere except storm, which is deliberately
      // critical-heavy (that is what a storm IS)
      if (key !== 'storm') expect(mix.Low + mix.Medium).toBeGreaterThan(mix.Critical + mix.High)
      expect(key).toBeOneOf(['calm', 'normal', 'busy', 'advance', 'storm'])
    }
    expect(SEVERITY_TARGETS.storm.Critical).toBeGreaterThan(SEVERITY_TARGETS.advance.Critical)
  })
  test('mixFromCounts: shares from counts, zeros on empty window', () => {
    const mix = mixFromCounts({ Critical: 14, High: 21, Medium: 25, Low: 40 })
    expect(mix.Low).toBeCloseTo(0.40, 5)
    expect(Object.values(mix).reduce((x, y) => x + y, 0)).toBeCloseTo(1, 5)
    const empty = mixFromCounts({})
    expect(Object.values(empty).every((v) => v === 0)).toBeTrue()
  })
  test('severityDrift is the worst share gap; the tolerance band is documented', () => {
    expect(severityDrift(SEVERITY_TARGETS.advance, SEVERITY_TARGETS.advance)).toBe(0)
    expect(severityDrift(mixFromCounts({ Low: 100 }), SEVERITY_TARGETS.advance)).toBeCloseTo(0.60, 5) // the Low share gap 1.00-0.40
    expect(SEVERITY_DRIFT_TOLERANCE).toBe(0.10)
    expect(SEVERITY_WINDOW).toBe(500)
  })
})
