import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { scenarioCatalog } from '../src/lib/soc/training/engine'
import { ATTACK_TACTICS } from '../src/lib/soc/frameworks'
import {
  CROSS_MAP_SCENARIOS,
  PYRAMID_RETOOL_EVENTS,
  FRAMEWORKS_PROGRESS_KEY,
  evaluatePyramidRotation,
  computeRiskPriority,
} from '../src/lib/soc/frameworks-advanced'

const REPO = join(import.meta.dir, '..')

describe('Advanced Frameworks Engine & Widgets', () => {
  test('all 5 cross-map scenarios resolve in scenarioCatalog() and use ATT&CK v20.2 naming', () => {
    expect(CROSS_MAP_SCENARIOS.length).toBe(5)
    const keys = new Set(scenarioCatalog().map((c) => c.key))
    const validTactics = new Set(ATTACK_TACTICS.map((t) => t.name))
    const retiredRe = /\b(T1562(?:\.\d{3})?|T1086|T1064|T1075|T1076|T1077|T1085|T1117|T1170|T1173|T1028)\b/

    for (const sc of CROSS_MAP_SCENARIOS) {
      expect(keys.has(sc.templateKey)).toBe(true)
      expect(sc.attck.length).toBeGreaterThanOrEqual(2)
      expect(sc.pyramid.level).toBeGreaterThanOrEqual(1)
      expect(sc.pyramid.level).toBeLessThanOrEqual(6)

      const text = JSON.stringify(sc)
      expect(text).not.toContain('Defense Evasion')
      expect(retiredRe.test(text)).toBe(false)

      for (const tech of sc.attck) {
        expect(validTactics.has(tech.tactic)).toBe(true)
      }
    }
  })

  test('PYRAMID_RETOOL_EVENTS covers all 5 attacker moves monotonically (1..5)', () => {
    expect(PYRAMID_RETOOL_EVENTS.map((e) => e.id)).toEqual(['hash', 'ip', 'domain', 'tool', 'c2'])
    expect(PYRAMID_RETOOL_EVENTS.map((e) => e.breaksUpTo)).toEqual([1, 2, 3, 4, 5])

    const afterIp = evaluatePyramidRotation(2)
    expect(afterIp.filter((x) => x.status === 'breaks').map((x) => x.level)).toEqual([1, 2])
    expect(afterIp.filter((x) => x.status === 'survives').map((x) => x.level)).toEqual([3, 4, 5, 6])

    const afterC2 = evaluatePyramidRotation(5)
    expect(afterC2.filter((x) => x.status === 'survives').map((x) => x.level)).toEqual([6])
  })

  test('computeRiskPriority ranks 7.1 internet-facing KEV strictly higher than 9.8 isolated lab', () => {
    const kevInternet = computeRiskPriority({
      cvss: 7.1,
      exposure: 'internet',
      criticality: 'crown',
      epss: 0.94,
      kev: true,
    })
    const isolatedLab = computeRiskPriority({
      cvss: 9.8,
      exposure: 'isolated',
      criticality: 'lab',
      epss: 0.02,
      kev: false,
    })

    expect(kevInternet.priority).toBe('P0')
    expect(kevInternet.label).toBe('Patch Tonight')
    expect(['P2', 'P3']).toContain(isolatedLab.priority)
    expect(kevInternet.score).toBeGreaterThan(isolatedLab.score)
    expect(kevInternet.reasons.length).toBe(4)
    expect(isolatedLab.reasons.length).toBe(4)
  })

  test('UI files stay hex-free, preserve single role="tablist", and wire all 5 upgrades', () => {
    const viewSrc = readFileSync(join(REPO, 'src/components/soc/frameworks-view.tsx'), 'utf8')
    const widgetsSrc = readFileSync(join(REPO, 'src/components/soc/frameworks-advanced-widgets.tsx'), 'utf8')

    // Zero hardcoded hex colors
    expect(viewSrc.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()
    expect(widgetsSrc.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()

    // Strictly ONE unified topic selector
    expect((viewSrc.match(/role="tablist"/g) ?? []).length).toBe(1)

    // All 5 upgrades wired
    expect(viewSrc).toContain('<CrossFrameworkMapper />')
    expect(viewSrc).toContain('<PyramidRetoolSimulator />')
    expect(viewSrc).toContain('<CvssPriorityCalculator />')
    expect(viewSrc).toContain('Tactic Coverage Heatmap')
    expect(viewSrc).toContain('Has live alerts')
    expect(viewSrc).toContain('Copy ATT&CK ID')
    expect(viewSrc).toContain('useSyncExternalStore(')
    expect(viewSrc).toContain('parseFrameworksProgress(')
    expect(FRAMEWORKS_PROGRESS_KEY).toBe('btd-frameworks-progress-v1')

    // Direct Train launch wired in CrossFrameworkMapper
    expect(widgetsSrc).toContain('launchTrainingScenario(')
    expect(widgetsSrc).toContain('Train this attack')
  })
})
