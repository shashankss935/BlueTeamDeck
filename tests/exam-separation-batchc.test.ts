// ============================================================
// Batch C — practice/certification separation on the REAL banks.
//
// +100 MCQs and +12 PBQs per exam take every bank to 220/225 MCQs
// and 24 PBQs, engaging the disjoint even/odd serving split in
// pbq/serve.ts. These pins prove, on the composed banks:
//   • modeSeparation reports true for MCQ and PBQ on all 7 exams
//   • served practice and certification papers share 0 MCQs/PBQs
//     across many seeds (independent draws, <=10% required)
//   • consecutive same-mode attempts keep the C4 repeat margin
//   • the new items are unique, balanced and rubric-well-formed
// ============================================================
import { describe, expect, test } from 'bun:test'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { EXAM_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { buildServedPaper, modeBankIndices, modeSeparation } from '../src/lib/soc/pbq/serve'
import { gradePbq } from '../src/lib/soc/pbq/engine'
import type { Pbq } from '../src/lib/soc/pbq/types'

function perfectAnswer(p: Pbq): Record<string, unknown> | string[] {
  switch (p.type) {
    case 'triage-matrix': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.triage ?? {})) out[k] = { cls: v.cls, escalate: v.escalate }
      return out
    }
    case 'order-steps':
    case 'timeline-build':
      return p.rubric.order ?? []
    case 'ioc-extract':
    case 'packet-read':
    case 'email-headers': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.fields ?? {})) out[k] = v[0]
      return out
    }
    case 'siem-query':
    case 'config-hardening': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.picks ?? {})) out[k] = v
      return out
    }
    case 'severity-assign': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.severity ?? {})) out[k] = { sev: v.sev, act: v.act }
      return out
    }
    case 'contain-decide': {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(p.rubric.contain ?? {})) out[k] = v
      return out
    }
    case 'rule-match':
      return p.rubric.matching ?? []
    case 'report-fields': {
      const out: Record<string, unknown> = {}
      for (const [k, groups] of Object.entries(p.rubric.report ?? {})) out[k] = groups.map((g) => g[0]).join(' ')
      return out
    }
  }
  return {}
}

describe('batch C: disjoint practice/certification pools on real banks', () => {
  test('every exam: 220/225 MCQs, 24 PBQs, separation engaged both sections', () => {
    expect(SOC_EXAMS).toHaveLength(7)
    for (const exam of SOC_EXAMS) {
      const pbq = PBQ_BANKS[exam.id]
      expect(exam.questions.length).toBe(exam.id === 'medium' || exam.id === 'hard' ? 225 : 220)
      expect(pbq).toHaveLength(24)
      expect(EXAM_SEPARATION_QUESTIONS[exam.id]).toHaveLength(100)
      const sep = modeSeparation(exam.questions.length, pbq.length)
      expect(sep).toEqual({ mcq: true, pbq: true })
      const practice = modeBankIndices(exam.questions.length, 'practice')
      const cert = modeBankIndices(exam.questions.length, 'cert')
      expect(practice.length).toBeGreaterThanOrEqual(110)
      expect(cert.length).toBeGreaterThanOrEqual(110)
      expect(practice.filter((i) => cert.includes(i))).toEqual([])
    }
  })

  test('independent practice/cert draws overlap 0% across seeds and levels', () => {
    for (const exam of SOC_EXAMS) {
      const pbq = PBQ_BANKS[exam.id]
      for (let s = 0; s < 25; s++) {
        const practice = buildServedPaper(exam.questions, pbq, exam.tier, null, `p-${s}`, null, 'practice')
        const cert = buildServedPaper(exam.questions, pbq, exam.tier, null, `c-${s}`, null, 'cert')
        expect(practice.mcq).toHaveLength(60)
        expect(cert.mcq).toHaveLength(60)
        const mcqOverlap = practice.mcq.filter((i) => cert.mcq.includes(i)).length
        expect(mcqOverlap / cert.mcq.length).toBeLessThanOrEqual(0.1)
        expect(mcqOverlap).toBe(0)
        expect(practice.pbq.filter((id) => cert.pbq.includes(id))).toEqual([])
        expect(practice.mcq.every((i) => i % 2 === 0)).toBe(true)
        expect(cert.mcq.every((i) => i % 2 === 1)).toBe(true)
      }
    }
  })

  test('consecutive same-mode attempts keep the C4 repeat margin (<=10 of 60)', () => {
    for (const exam of SOC_EXAMS) {
      const pbq = PBQ_BANKS[exam.id]
      for (const mode of ['practice', 'cert'] as const) {
        const first = buildServedPaper(exam.questions, pbq, exam.tier, null, 'first', null, mode)
        const second = buildServedPaper(exam.questions, pbq, exam.tier, null, 'second', first, mode)
        const repeat = second.mcq.filter((i) => first.mcq.includes(i)).length
        expect(repeat).toBeLessThanOrEqual(10)
        expect(second.pbq.filter((id) => first.pbq.includes(id))).toEqual([])
      }
    }
  })

  test('separation items: unique stems, 25 answers per letter, clean explanations', () => {
    const all = SOC_EXAMS.flatMap((e) => e.questions.map((q) => q.q))
    expect(new Set(all).size).toBe(all.length)
    for (const exam of SOC_EXAMS) {
      const items = EXAM_SEPARATION_QUESTIONS[exam.id]
      const letters = [0, 0, 0, 0]
      for (const q of items) {
        letters[q.answer]++
        expect(q.options).toHaveLength(4)
        expect(new Set(q.options).size).toBe(4)
        expect(q.explain.length).toBeGreaterThanOrEqual(60)
        expect(q.caseFile).toBeUndefined()
      }
      expect(letters).toEqual([25, 25, 25, 25])
    }
  })

  test('separation PBQs: ids 13-24, all types per half, perfect answers score full', () => {
    for (const [examId, bank] of Object.entries(PBQ_BANKS)) {
      const fresh = bank.slice(12)
      expect(fresh.map((p) => p.id)).toEqual(
        Array.from({ length: 12 }, (_, i) => `${examId}-pbq-${13 + i}`),
      )
      for (const half of [bank.filter((_, i) => i % 2 === 0), bank.filter((_, i) => i % 2 === 1)]) {
        expect(new Set(half.map((p) => p.type)).size).toBe(12)
      }
      for (const p of fresh) {
        expect(p.points).toBeGreaterThanOrEqual(4)
        expect(p.explain.length).toBeGreaterThan(20)
        expect(gradePbq(p, perfectAnswer(p)).earned).toBe(p.points)
      }
    }
  })
})
