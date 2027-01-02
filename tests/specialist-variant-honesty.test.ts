// ============================================================
// Specialist variant honesty (cleanup C): the 9 level variants
// (wire@L1 … cti@L3, 36–115 questions) share one shuffled pool
// between practice and the timed attempt, so they are LEVEL
// CHECKS — a pass records a completion, never a certificate,
// and never satisfies course completion. Certificates come only
// from the 7 core (bare-id) exams with disjoint pools, whose
// behaviour/counts are pinned unchanged here.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  EXAM_LEVEL_CHOICES, LEVEL_CHECK_DISCLOSURE, isLevelCheckVariant,
} from '../src/lib/soc/academy-exam-level'
import { examVariants } from '../src/lib/soc/academy-exam-variants'
import { auditAllExamBankSplits, auditVariantBankSplits } from '../src/lib/soc/academy-exam-split'
import { examPassed } from '../src/lib/soc/academy-progress'

const read = (p: string) => readFileSync(p, 'utf8')

describe('specialist variants: level checks, never certificates', () => {
  test('all 9 variants are level checks; core/gate refs are not', () => {
    const variants = examVariants()
    expect(variants).toHaveLength(9)
    for (const { examId, level } of variants) {
      expect(isLevelCheckVariant(examId, level), `${examId}@${level}`).toBe(true)
    }
    for (const core of ['easy', 'medium', 'hard', 'wire', 'cloud', 'det', 'cti']) {
      expect(isLevelCheckVariant(core, null), core).toBe(false)
    }
    expect(isLevelCheckVariant('easy', 'L1')).toBe(false) // gates have no variants
    expect(Object.values(EXAM_LEVEL_CHOICES).flat()).toHaveLength(9)
  })

  test('core pools stay disjoint (1550 MCQ); variant pools stay shared', () => {
    const core = auditAllExamBankSplits()
    expect(core).toHaveLength(7)
    expect(core.reduce((s, r) => s + r.totalMcqs, 0)).toBe(1550)
    for (const r of core) {
      expect(r.modeSeparated, r.examId).toBe(true)
      expect(r.expectedOverlapAtTarget, r.examId).toBe(0)
    }
    for (const r of auditVariantBankSplits()) {
      expect(r.modeSeparated, r.examId).toBe(false)
      expect(r.expectedOverlapAtTarget, r.examId).toBeGreaterThan(0)
    }
  })

  test('variant pass does not certify or complete; core pass still does', () => {
    const variantOnly = {
      lessonsDone: [],
      quizScores: { 'exam:wire@L1': 36, 'exam:wire@L1:v2': 100, 'exam:cloud@L3:v2': 100 },
    } as never as Parameters<typeof examPassed>[1]
    expect(examPassed('wire', variantOnly)).toBe(false)
    expect(examPassed('cloud', variantOnly)).toBe(false)
    const core = { lessonsDone: [], quizScores: { 'exam:wire:v2': 100 } } as never as Parameters<typeof examPassed>[1]
    expect(examPassed('wire', core)).toBe(true)
  })

  test('exam route gates certificate issuance to core exams', () => {
    const route = read('src/app/api/soc/academy/exam/route.ts')
    // issuance branch excludes level checks; variant outcome is a record
    expect(route).toContain("if (passed && mode === 'cert' && !levelCheck)")
    expect(route).toContain('levelCheckRecord')
    expect(route).toContain('certificateIssued: false')
    expect(route).toContain('issuesCertificate: !levelCheck')
    // the only issuance call site sits inside that gated branch
    expect(route.match(/issueCertificateFor\(/g)).toHaveLength(1)
  })

  test('printable certificate route refuses @variant ids', () => {
    // source pin (DB-free): the @variant branch returns before any
    // Certificate-row read, so a core credential can never be
    // relabelled as a variant certificate
    const route = read('src/app/api/soc/certificate/[examId]/route.ts')
    expect(route).toContain("code: 'level-check-no-certificate'")
    expect(route).toContain('No certificate is issued for the')
    expect(route.indexOf('level-check-no-certificate'))
      .toBeLessThan(route.indexOf('db.certificate.findUnique'))
    expect(route).not.toContain('certified at')
  })

  test('every user-visible surface discloses no-certificate level checks', () => {
    expect(LEVEL_CHECK_DISCLOSURE).toContain('does not issue a certificate')
    expect(LEVEL_CHECK_DISCLOSURE).toContain('7 core exams')
    for (const { exam } of examVariants()) {
      expect(exam.blurb).toContain('same shuffled pool')
      expect(exam.blurb).toContain('does not issue a certificate')
    }
    const catalog = read('src/components/soc/academy/catalog.tsx')
    expect(catalog).toContain('only they issue certificates')
    expect(catalog).toContain('record a completion, not a certificate')
    const career = read('src/components/soc/career-view.tsx')
    expect(career).toContain('does not issue a certificate')
    const runner = read('src/components/soc/academy/exam-runner.tsx')
    expect(runner).toContain('Begin level check')
    expect(runner).toContain('does not count toward a certificate')
    expect(runner).toContain('Level check passed')
    const readme = read('README.md')
    expect(readme).toContain('do not issue certificates')
    expect(readme).toContain('1,550 MCQs and 168 PBQs')
  })
})
