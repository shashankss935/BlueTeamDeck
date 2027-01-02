import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ATTACK_TECHNIQUES, ATTACK_META } from '../src/lib/soc/frameworks'
import {
  buildFrameworkSearchIndex,
  searchFrameworks,
  buildAttackNavigatorLayer,
  D3FEND_MATRIX_ITEMS,
  computeTlpFloor,
  evaluateAdmiraltyRating,
  scoreIncidentReport,
  buildIncidentReportMarkdown,
} from '../src/lib/soc/frameworks-studio'
import { parseFrameworksProgress } from '../src/lib/soc/frameworks-advanced'

const REPO = join(import.meta.dir, '..')

describe('Frameworks Enterprise Studio (v3)', () => {
  test('global search index covers every framework and finds exact targets', () => {
    const idx = buildFrameworkSearchIndex()
    expect(idx.length).toBeGreaterThanOrEqual(100)

    const krb = searchFrameworks('T1558.003')
    expect(krb.some((e) => e.tab === 'attack' && e.target === 'T1558.003')).toBe(true)

    const hfd = searchFrameworks('honeyfile')
    expect(hfd.some((e) => e.tab === 'toolkit' && e.target === 'd3fend')).toBe(true)

    const tlp = searchFrameworks('TLP:RED')
    expect(tlp.some((e) => e.tab === 'toolkit' && e.target === 'tlp')).toBe(true)

    const picerl = searchFrameworks('PICERL')
    expect(picerl.some((e) => e.tab === 'toolkit' && e.target === 'picerl')).toBe(true)

    expect(searchFrameworks('   ')).toEqual([])
  })

  test('ATT&CK Navigator v4.5 JSON export is valid, honest, and spoiler-free', () => {
    const counts: Record<string, number> = { 'T1566.002': 4, 'T1558.003': 2 }
    const layer = buildAttackNavigatorLayer(ATTACK_TECHNIQUES, counts, ATTACK_META.version)

    expect(layer.domain).toBe('enterprise-attack')
    expect(layer.versions.navigator).toBe('4.5')
    expect(layer.versions.layer).toBe('4.5')
    expect(layer.techniques.length).toBe(ATTACK_TECHNIQUES.length)
    expect(layer.description).toContain('SIMULATED')

    const phish = layer.techniques.find((t) => t.techniqueID === 'T1566.002')
    expect(phish?.score).toBe(4)
    expect(phish?.tactic).toBe('initial-access')
  })

  test('D3FEND matrix covers all 5 tactics and uses zero retired ATT&CK IDs', () => {
    const tactics = new Set(D3FEND_MATRIX_ITEMS.map((d) => d.tactic))
    expect([...tactics].sort()).toEqual(['Deceive', 'Detect', 'Evict', 'Harden', 'Isolate'])

    const retiredRe = /\b(T1562(?:\.\d{3})?|T1086|T1064|T1075|T1076|T1077|T1085|T1117|T1170|T1173|T1028)\b/
    const dump = JSON.stringify(D3FEND_MATRIX_ITEMS)
    expect(dump).not.toContain('Defense Evasion')
    expect(retiredRe.test(dump)).toBe(false)
  })

  test('TLP 2.0 mixing rule enforces highest quoted source floor', () => {
    const blocked = computeTlpFloor('AMBER', ['GREEN', 'RED'])
    expect(blocked.allowed).toBe(false)
    expect(blocked.raisedBySource).toBe(true)
    expect(blocked.floor).toBe('RED')

    const strictBlocked = computeTlpFloor('AMBER', ['AMBER+STRICT'])
    expect(strictBlocked.allowed).toBe(false)
    expect(strictBlocked.floor).toBe('AMBER+STRICT')

    const safe = computeTlpFloor('AMBER+STRICT', ['GREEN', 'AMBER'])
    expect(safe.allowed).toBe(true)
    expect(safe.floor).toBe('AMBER+STRICT')
  })

  test('Admiralty rating combiner grades A1/B2 confirmed, C3 corroborate, E4 hypothesis, F6 unassessed', () => {
    expect(evaluateAdmiraltyRating('A', '1').tier).toBe('confirmed')
    expect(evaluateAdmiraltyRating('B', '2').tier).toBe('confirmed')
    expect(evaluateAdmiraltyRating('C', '3').tier).toBe('corroborate')
    expect(evaluateAdmiraltyRating('E', '4').tier).toBe('hypothesis')
    expect(evaluateAdmiraltyRating('F', '1').tier).toBe('unassessed')
    expect(evaluateAdmiraltyRating('A', '6').tier).toBe('unassessed')
  })

  test('Incident Brief Builder scores completeness accurately and emits SIMULATED Markdown', () => {
    const full = {
      title: 'Kerberoasting Alert on Workstation 12',
      tlp: 'AMBER+STRICT' as const,
      admiraltyRel: 'A' as const,
      admiraltyCred: '2' as const,
      picerlPhase: 'Eradication',
      stageStatuses: {
        1: 'not-observed' as const,
        2: 'not-observed' as const,
        3: 'suspected' as const,
        4: 'supported' as const,
        5: 'not-observed' as const,
        6: 'not-observed' as const,
        7: 'supported' as const,
      },
      techniqueIds: ['T1558.003'],
      d3fendIds: ['D3-URA'],
      residualRisk: 'Domain Controller event log buffer rolled over prior to 02:00Z.',
    }

    expect(scoreIncidentReport(full).score).toBe(100)
    const md = buildIncidentReportMarkdown(full)
    expect(md).toContain('SIMULATED / TRAINING')
    expect(md).toContain('TLP:AMBER+STRICT')
    expect(md).toContain('A2')
    expect(md).toContain('T1558.003')
    expect(md).toContain('D3-URA')
    expect(md).toContain('Residual Risk')

    const partial = { ...full, title: '', techniqueIds: [], residualRisk: '' }
    expect(scoreIncidentReport(partial).score).toBe(50)
  })

  test('progress parser remains backward compatible with older v1 payloads', () => {
    const legacy = parseFrameworksProgress(JSON.stringify({ tabs: ['chain', 'attack'], stages: [1, 3] }))
    expect(legacy.tabs).toEqual(['chain', 'attack'])
    expect(legacy.stages).toEqual([1, 3])
    expect(legacy.toolkit).toEqual([])
    expect(legacy.retools).toEqual([])
  })

  test('all Frameworks UI components are hex-free, preserve single role="tablist", and wire every v3 studio widget', () => {
    const viewSrc = readFileSync(join(REPO, 'src/components/soc/frameworks-view.tsx'), 'utf8')
    const advSrc = readFileSync(join(REPO, 'src/components/soc/frameworks-advanced-widgets.tsx'), 'utf8')
    const stuSrc = readFileSync(join(REPO, 'src/components/soc/frameworks-studio-widgets.tsx'), 'utf8')

    expect(viewSrc.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()
    expect(advSrc.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()
    expect(stuSrc.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull()

    expect((viewSrc.match(/role="tablist"/g) ?? []).length).toBe(1)

    for (const marker of [
      '<GlobalFrameworkSearch',
      '<AttackChainBuilder />',
      '<DiamondChainVisualizer />',
      '<D3fendCountermeasureMatrix />',
      '<TlpMixingChecker />',
      '<AdmiraltyCombiner />',
      '<UkcFlowDiagram />',
      'Export Navigator JSON',
    ]) {
      expect(viewSrc).toContain(marker)
    }
  })
})
