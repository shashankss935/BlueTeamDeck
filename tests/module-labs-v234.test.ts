import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  MODULE_LABS, LAB_MODULES, beaconRegularity, dnsLabelRisk, honestPercent,
  shannonEntropy, sigmaMetrics, vulnPriority,
} from '../src/lib/soc/module-labs'
import { gradeModuleLab, LAB_KEY_IDS } from '../src/lib/soc/module-labs-server'
import { spoilerScan, runPivot, type ProofSubmission } from '../src/lib/soc/proof-board'

function goodProof(): ProofSubmission {
  const kinds = ['network', 'change', 'scope', 'baseline'] as const
  return {
    board: kinds.map((k, i) => ({
      id: `${k}:x`, claim: `${k} record checked against the module story`, source: `${k} (SIM)`,
      sourceKind: k, timestamp: '2026-12-24T09:00:00Z', reliability: 'high' as const, simulated: true,
      column: i === 1 ? 'against' as const : 'for' as const, why: 'decides the conclusion',
    })),
    pivotsRun: [...kinds],
    falsification: { statement: 'approved change window would prove this benign', checkedPivot: 'change' },
    confidence: 80,
  }
}

describe('module labs coverage (Batches 5-11 proof mounts)', () => {
  test('every lab has a server key and >=3 choices', () => {
    for (const lab of MODULE_LABS) {
      expect(LAB_KEY_IDS).toContain(lab.id)
      expect(lab.choices.length).toBeGreaterThanOrEqual(3)
    }
  })
  test('proof-mounted modules present', () => {
    for (const m of ['network', 'intel', 'detections', 'sigma', 'hunt', 'vulns', 'incidents', 'training', 'playbooks', 'terminal', 'academy', 'frameworks', 'interview', 'career', 'aar', 'admin'])
      expect(LAB_MODULES).toContain(m as never)
  })
  test('public lab payloads carry no spoilers or answer keys', () => {
    expect(spoilerScan(MODULE_LABS).hits).toBe(0)
    const src = readFileSync(join(import.meta.dir, '../src/lib/soc/module-labs.ts'), 'utf8')
    expect(src).not.toMatch(/^\s*debrief:/m)
    expect(src).not.toMatch(/^\s*answer:/m)
  })
  test('each lab record yields pivot evidence (searchable proof)', () => {
    for (const lab of MODULE_LABS) {
      const kinds = ['network', 'siem', 'change', 'baseline', 'scope', 'intel', 'identity'] as const
      const total = kinds.reduce((n, k) => n + runPivot(lab.record as never, k).items.length, 0)
      expect(total).toBeGreaterThanOrEqual(4)
    }
  })
})

describe('proof-gated grading', () => {
  test('no proof = rejected, no debrief leak', () => {
    const r = gradeModuleLab('net-beacon-1', MODULE_LABS[0].choices[0], 80, null) as any
    expect(r.ok).toBe(false)
    expect(r.debrief).toBeUndefined()
  })
  test('thin proof = rejected with missing list', () => {
    const r = gradeModuleLab('vuln-kev-1', 'Patch B first — KEV + internet exposure + EPSS proof', 80,
      { board: [], pivotsRun: [], falsification: { statement: '', checkedPivot: '' }, confidence: 80 }) as any
    expect(r.ok).toBe(false)
    expect(r.missing.length).toBeGreaterThan(0)
  })
  test('full proof grades + debriefs only after submission', () => {
    const r = gradeModuleLab('net-talker-1', 'Benign-explained — proven backup replication, close with note', 80, goodProof()) as any
    expect(r.ok).toBe(true)
    expect(r.correct).toBe(true)
    expect(r.debrief).toContain('baseline')
    expect(r.calibration).toBeGreaterThan(90)
  })
  test('unknown lab / bogus choice rejected', () => {
    expect((gradeModuleLab('nope', 'x', 50, goodProof()) as any).ok).toBe(false)
    expect((gradeModuleLab('net-dns-1', 'invented', 50, goodProof()) as any).ok).toBe(false)
  })
})

describe('teaching calculators', () => {
  test('beacon regularity: periodic beats jittery', () => {
    expect(beaconRegularity([300, 302, 299, 301]).score).toBeGreaterThan(0.9)
    expect(beaconRegularity([60, 900, 120, 1400]).score).toBeLessThan(0.2)
  })
  test('DNS entropy: DGA label riskier than structured label', () => {
    expect(shannonEntropy('xq7zvk2m9p')).toBeGreaterThan(shannonEntropy('updates'))
    expect(dnsLabelRisk('xq7zvk2m9p')).toBeGreaterThan(dnsLabelRisk('updates'))
  })
  test('honest percent: 0/0 is null, never fake 0%', () => {
    expect(honestPercent(0, 0)).toBeNull()
    expect(honestPercent(1, 4)).toBe(25)
    expect(sigmaMetrics(2, 118, 0).precision).toBe(2)
  })
  test('vuln priority: KEV exposed beats isolated CVSS 9.8', () => {
    const a = vulnPriority({ cvss: 9.8, kev: false, epss: 0.01, internetFacing: false, criticalityTier: 3 })
    const b = vulnPriority({ cvss: 7.5, kev: true, epss: 0.62, internetFacing: true, criticalityTier: 1 })
    expect(b).toBeGreaterThan(a)
  })
})
