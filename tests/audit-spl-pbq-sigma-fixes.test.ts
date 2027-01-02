// ============================================================
// Regression suite for the 3 real bugs caught by the full
// word-by-word Academy / Exam / PBQ / VM-lab audit:
//   1. runSpl missing `continue` after `index=` (10/86 labs returned 0 rows)
//      + space-separated `| table a b c` column parsing
//   2. gradePbq awarding free credit on completely blank triage-matrix
//      (25%) and rule-match (40-60%) PBQs (28/168 PBQs affected)
//   3. runSigma silently ignoring OR conditions (`sel1 or sel2`)
// ============================================================

import { describe, expect, test } from 'bun:test'
import { ACADEMY_LABS } from '../src/lib/soc/academy-labs/catalog'
import { LAB_DATASETS, runLabTool, runSigma, runSpl } from '../src/lib/soc/academy-labs/engine'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { pbqBankFor } from '../src/lib/soc/pbq'
import { gradePbq } from '../src/lib/soc/pbq/engine'

describe('Audit fixes: SPL, Sigma OR, and PBQ blank-answer grading', () => {
  test('all 86 VM lab starters execute with ok=true AND return >= 1 row', () => {
    expect(ACADEMY_LABS.length).toBe(86)
    for (const lab of ACADEMY_LABS) {
      const r = runLabTool(lab.tool, lab.starter, lab.datasetId)
      expect(r.ok).toBe(true)
      expect(r.rows.length).toBeGreaterThanOrEqual(1)
    }
  })

  test('runSpl handles index= on enterprise datasets and space-separated | table', () => {
    const misp = runSpl('index=misp warninglist=none toIds=true | where decayScore > 70', LAB_DATASETS.misp)
    expect(misp.ok).toBe(true)
    expect(misp.rows.length).toBe(6)
    const eml = runSpl('index=eml dmarc=fail | table time from replyTo subject', LAB_DATASETS.eml)
    expect(eml.ok).toBe(true)
    expect(eml.rows.length).toBeGreaterThanOrEqual(3)
    expect(eml.columns).toEqual(['time', 'from', 'replyTo', 'subject'])
  })

  test('all 168 PBQs across all 7 exams award 0 points on blank answers', () => {
    let checked = 0
    for (const exam of SOC_EXAMS) {
      const bank = pbqBankFor(exam.id) ?? []
      for (const pbq of bank) {
        checked++
        expect(gradePbq(pbq, {} as never).earned).toBe(0)
        expect(gradePbq(pbq, [] as never).earned).toBe(0)
        expect(gradePbq(pbq, null).earned).toBe(0)
      }
    }
    expect(checked).toBe(168)
  })

  test('runSigma evaluates OR conditions and 1 of prefix*', () => {
    const orRule = [
      'title: PowerShell or Certutil',
      'logsource:',
      '    product: windows',
      'detection:',
      '    sel1:',
      "        Image|endswith: '\\powershell.exe'",
      '    sel2:',
      "        Image|endswith: '\\certutil.exe'",
      '    condition: sel1 or sel2',
      'level: medium',
    ].join('\n')
    const psOnly = runSigma(orRule.replace('sel1 or sel2', 'sel1'), LAB_DATASETS.process)
    const both = runSigma(orRule, LAB_DATASETS.process)
    const oneOf = runSigma(orRule.replace('sel1 or sel2', '1 of sel*'), LAB_DATASETS.process)
    expect(both.ok).toBe(true)
    expect(both.rows.length).toBeGreaterThan(psOnly.rows.length)
    expect(oneOf.rows.length).toBe(both.rows.length)
  })
})
