// ============================================================
// CyberRange SOC — v49 tests (bun:test)
// Coverage:
//   1. R16 detection-gap feedback loop — coverageForTechnique
//      prefix matching, the 'detection-gap' decision compiles for
//      detection-mode runs (set-graded, correct = uncovered noise),
//      skips when unanswerable, and the completed report names the
//      gaps with their covering rule
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { coverageForTechnique } from '../src/lib/soc/ioa'
import { compileScript } from '../src/lib/soc/training/decisions'
import { startScenario, completeScenario, getScenarioState } from '../src/lib/soc/training/engine'
import type { PlatformAlert } from '../src/lib/soc/store'
import type { TrainingSelection } from '../src/lib/soc/training/types'

/* ---------------- fixtures ---------------- */

function noiseAlert(id: string, mitreId: string, gt: 'True Positive' | 'False Positive' | 'Benign True Positive'): PlatformAlert {
  return {
    id, type: 'anomaly', source: 'siem', severity: 'Low',
    title: `Noise ${id}`, description: '', category: 'noise',
    detectionRule: 'TEST-RULE', srcIP: '10.0.1.15', hostname: 'hr-wks-12',
    rawLog: `2026-11-12T08:00:00Z host=hr-wks-12 event=test match=${id}`,
    mitreId, mitreName: 'Test', mitreTactic: 'Test Tactic',
    status: 'New', createdAt: new Date().toISOString(),
    enrichment: { intelHits: [] }, classification: null,
    evidence: { checklist: ['Review the raw log line', 'Check asset criticality'] },
    groundTruth: gt,
  } as unknown as PlatformAlert
}

function primaryAlert(): PlatformAlert {
  return noiseAlert('ALT-PRIMARY', 'T1110', 'False Positive')
}

function sel(over: Partial<TrainingSelection> = {}): TrainingSelection {
  return {
    level: 'L2', mode: 'detection', categories: [], difficulty: 'standard',
    length: 'full', skills: [], ...over,
  }
}

/* ---------------- 1. R16 ---------------- */

describe('v49 R16: coverageForTechnique', () => {
  test('an exact rule id matches; sub-techniques match their parent family', () => {
    expect(coverageForTechnique('T1110').length).toBeGreaterThan(0)
    expect(coverageForTechnique('T1110.001').length).toBeGreaterThan(0) // Brute Force sub-technique
    expect(coverageForTechnique('T1566.002').length).toBeGreaterThan(0) // rule registered at sub-technique level
  })

  test('an unwatched technique returns an empty pack — the gap', () => {
    expect(coverageForTechnique('T9999')).toHaveLength(0)
    expect(coverageForTechnique('T9999.001')).toHaveLength(0)
    expect(coverageForTechnique('')).toHaveLength(0)
  })
})

describe('v49 R16: the detection-gap decision', () => {
  test('detection mode compiles a set-graded detection-gap decision when the noise carries an uncovered technique', () => {
    const primary = primaryAlert()
    const noise = [
      noiseAlert('N1', 'T9999', 'Benign True Positive'),   // uncovered → gap
      noiseAlert('N2', 'T9999.002', 'Benign True Positive'), // uncovered → gap
      noiseAlert('N3', 'T1110.001', 'Benign True Positive'), // covered by the brute-force rule → distractor
      noiseAlert('N4', 'T1053', 'False Positive'),           // covered (scheduled task) → distractor
    ]
    const decisions = compileScript({ alerts: { primary, chain: [], noise }, selection: sel() })
    const gap = decisions.find((d) => d.kind === 'detection-gap')
    expect(gap).toBeDefined()
    expect(gap!.grading).toBe('set')
    const correct = (gap!.correct as { ids: string[] }).ids
    expect(correct.sort()).toEqual(['N1', 'N2'])
    // leak discipline: the OPTIONS never carry the ground-truth verdict label
    expect(JSON.stringify(gap!.options)).not.toMatch(/Benign True Positive|False Positive/)
    // hints may reference counts but never name the alert ids outright
    expect(gap!.hints.join(' ')).toContain('2 items')
  })

  test('the decision is skipped when the noise is fully covered or fully uncovered (answerable-only discipline)', () => {
    const primary = primaryAlert()
    const allCovered = compileScript({ alerts: { primary, chain: [], noise: [noiseAlert('N1', 'T1110', 'Benign True Positive'), noiseAlert('N2', 'T1053', 'False Positive')] }, selection: sel() })
    expect(allCovered.find((d) => d.kind === 'detection-gap')).toBeUndefined()
    const allUncovered = compileScript({ alerts: { primary, chain: [], noise: [noiseAlert('N1', 'T9999', 'Benign True Positive')] }, selection: sel() })
    expect(allUncovered.find((d) => d.kind === 'detection-gap')).toBeUndefined()
    const allTruePositive = compileScript({ alerts: { primary, chain: [], noise: [noiseAlert('N1', 'T9999', 'True Positive')] }, selection: sel() })
    expect(allTruePositive.find((d) => d.kind === 'detection-gap')).toBeUndefined()
  })

  test('a live detection-mode run completes with a detectionGaps report section; guided runs do not carry it', async () => {
    startScenario(sel({ seed: 4242, length: 'standard' }))
    const done = await completeScenario()
    expect(done.ok).toBe(true)
    expect(Array.isArray(done.report?.detectionGaps)).toBe(true)
    for (const g of done.report?.detectionGaps ?? []) {
      expect(typeof g.title).toBe('string')
      expect(g.mitreId).toMatch(/^T\d{4}/)
      expect(typeof g.covered).toBe('boolean')
      if (g.covered) expect(typeof g.ruleName).toBe('string')
    }
    // the gap rows come first (uncovered sorted before covered)
    const flags = (done.report?.detectionGaps ?? []).map((g) => Number(g.covered))
    expect([...flags].sort((a, b) => a - b)).toEqual(flags)

    startScenario({ level: 'L1', mode: 'guided', categories: [], difficulty: 'standard', length: 'quick', skills: [] })
    const guided = await completeScenario()
    expect(guided.report?.detectionGaps).toBeUndefined()
    void getScenarioState()
  })
})
