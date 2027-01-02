// ============================================================
// Quality fix Pass 2 — MCQ + lessons (2027-01-02 counts audit
// §2 lessons, §4 MCQs). Pins, without weakening any existing test:
//   1. Separation items: the authored 0-1-2-3 answer cycle is gone
//      after assembly (deterministic seeded option shuffle), the
//      correct option TEXT is preserved item-for-item, letters stay
//      exactly 25/25/25/25, and the authored banks are not mutated.
//   2. Specialist variants: practice/cert share one pool — audited
//      honestly per variant (modeSeparated false, real expected
//      overlap), while the 7 core exams stay disjoint. Copy that
//      promises separate banks is scoped to the core exams, and the
//      variant blurb discloses the shared pool + level pass line.
//   3. Lessons: the Exam-Readiness overlay lands on its designated
//      anchor lesson (exactly one carrier per track), throws on a
//      missing anchor, is idempotent, and Security+ reads SY0-801
//      (current V8) with SY0-701 named only as the retiring exam.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  EXAM_SEPARATION_QUESTIONS, shuffleSeparationQuestions,
} from '../src/lib/soc/exam-separation'
import { EASY_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/easy'
import { MEDIUM_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/medium'
import { HARD_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/hard'
import { WIRE_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/wire'
import { CLOUD_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/cloud'
import { DET_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/det'
import { CTI_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/cti'
import type { ExamQuestion } from '../src/lib/soc/academy-types'
import {
  auditAllExamBankSplits, auditVariantBankSplits, computeExamBankSplit,
} from '../src/lib/soc/academy-exam-split'
import { examVariant } from '../src/lib/soc/academy-exam-variants'
import { buildServedPaper, modeSeparation } from '../src/lib/soc/pbq/serve'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import {
  EXAM_READINESS_SECTIONS, applyExamReadinessSections,
} from '../src/lib/soc/academy-exam-readiness-overlay'
import { STANDARDS_REGISTER } from '../src/lib/soc/academy-standards'
import { certBySlug } from '../src/lib/soc/academy-cert-catalog'

const AUTHORED: Record<string, ExamQuestion[]> = {
  easy: EASY_SEPARATION_QUESTIONS,
  medium: MEDIUM_SEPARATION_QUESTIONS,
  hard: HARD_SEPARATION_QUESTIONS,
  wire: WIRE_SEPARATION_QUESTIONS,
  cloud: CLOUD_SEPARATION_QUESTIONS,
  det: DET_SEPARATION_QUESTIONS,
  cti: CTI_SEPARATION_QUESTIONS,
}

describe('separation MCQs: answer cycle broken at assembly', () => {
  test('no 0-1-2-3 cycle survives; letters stay exactly 25 per letter', () => {
    for (const [examId, items] of Object.entries(EXAM_SEPARATION_QUESTIONS)) {
      expect(items, examId).toHaveLength(100)
      const letters = [0, 0, 0, 0]
      let plusOne = 0
      let same = 0
      items.forEach((q, i) => {
        letters[q.answer]++
        if (i > 0) {
          if (q.answer === (items[i - 1]!.answer + 1) % 4) plusOne++
          if (q.answer === items[i - 1]!.answer) same++
        }
      })
      expect(letters, examId).toEqual([25, 25, 25, 25])
      // Authored banks: 99/99 transitions are +1 mod 4. After the
      // seeded shuffle both statistics sit near the 25% chance line
      // (observed 22–31 and 20–34); 40 is a generous ceiling that a
      // reintroduced cycle (99) or a stuck letter would smash.
      expect(plusOne, examId).toBeLessThanOrEqual(40)
      expect(same, examId).toBeLessThanOrEqual(40)
    }
  })

  test('correct option text and option sets are preserved item-for-item', () => {
    for (const [examId, authored] of Object.entries(AUTHORED)) {
      const assembled = EXAM_SEPARATION_QUESTIONS[examId as keyof typeof EXAM_SEPARATION_QUESTIONS]
      expect(assembled).toHaveLength(authored.length)
      authored.forEach((raw, i) => {
        const q = assembled[i]!
        expect(q.q).toBe(raw.q)
        expect(q.explain).toBe(raw.explain)
        expect([...q.options].sort()).toEqual([...raw.options].sort())
        // the key still points at the same correct option text
        expect(q.options[q.answer]).toBe(raw.options[raw.answer])
      })
    }
  })

  test('shuffle is deterministic and never mutates the authored banks', () => {
    const once = shuffleSeparationQuestions('easy', EASY_SEPARATION_QUESTIONS)
    const twice = shuffleSeparationQuestions('easy', EASY_SEPARATION_QUESTIONS)
    expect(twice).toEqual(once)
    expect(once).toEqual(EXAM_SEPARATION_QUESTIONS.easy)
    // authored source still carries its original cycle — assembly
    // copies, it does not rewrite the bank files in place
    expect(EASY_SEPARATION_QUESTIONS.slice(0, 8).map((q) => q.answer))
      .toEqual([0, 1, 2, 3, 0, 1, 2, 3])
  })
})

describe('specialist variants: shared pool, honestly audited and disclosed', () => {
  test('core exams stay disjoint; every variant reports shared-pool truth', () => {
    for (const report of auditAllExamBankSplits()) {
      expect(report.modeSeparated, report.examId).toBe(true)
      expect(report.expectedOverlapAtTarget, report.examId).toBe(0)
    }
    const variants = auditVariantBankSplits()
    expect(variants).toHaveLength(9)
    for (const report of variants) {
      expect(report.modeSeparated, report.examId).toBe(false)
      expect(report.servingContractMet, report.examId).toBe(false)
      expect(report.fullyDisjointAtTarget, report.examId).toBe(false)
      expect(report.expectedOverlapAtTarget, report.examId).toBeGreaterThan(0)
    }
    const byId = new Map(variants.map((r) => [r.examId, r]))
    // wire@L1: the whole 36-question pool serves in both modes
    expect(byId.get('wire@L1')!.totalMcqs).toBe(36)
    expect(byId.get('wire@L1')!.servedPaperSize).toBe(36)
    expect(byId.get('wire@L1')!.expectedOverlapAtTarget).toBe(36)
    expect(byId.get('wire@L1')!.minOverlapCountAtTarget).toBe(36)
    // 115-question L3 variants: ~31 of 60 shared in expectation
    expect(byId.get('cloud@L3')!.expectedOverlapAtTarget).toBe(31.3)
    expect(byId.get('det@L3')!.expectedOverlapAtTarget).toBe(31.3)
    // overlap math uses the served size, never an impossible target
    expect(computeExamBankSplit('wire@L1', 36).minOverlapCountAtTarget).toBe(36)
  })

  test('serving reality matches the audit (wire@L1 identical pool, PBQ split)', () => {
    const variant = examVariant('wire', 'L1')!
    const practice = buildServedPaper(variant.questions, PBQ_BANKS.wire, 'L1', 'L1', 'p-seed', null, 'practice')
    const cert = buildServedPaper(variant.questions, PBQ_BANKS.wire, 'L1', 'L1', 'c-seed', null, 'cert')
    expect([...practice.mcq].sort((a, b) => a - b))
      .toEqual([...cert.mcq].sort((a, b) => a - b))
    expect(practice.mcq).toHaveLength(36)
    // PBQs do split (24-pool); MCQs do not — the flag says exactly that
    expect(modeSeparation(variant.questions.length, PBQ_BANKS.wire.length))
      .toEqual({ mcq: false, pbq: true })
    expect(practice.pbq.filter((id) => cert.pbq.includes(id))).toEqual([])
  })

  test('copy scopes separate-bank claims to the core exams', () => {
    const career = readFileSync('src/components/soc/career-view.tsx', 'utf8')
    expect(career).toContain('shared shuffled pool')
    expect(career).toContain('level checks, not unseen-paper certifications')
    expect(career).not.toContain(
      'practice and certification draw from separate question banks —',
    )
    const catalog = readFileSync('src/components/soc/academy/catalog.tsx', 'utf8')
    expect(catalog).toContain('level variants shared')
    expect(catalog).not.toContain('strict disjoint halves')
    // the variant paper itself discloses the shared pool and the
    // level pass line (L2 = 60%, not the old flat 70%)
    expect(examVariant('wire', 'L1')!.blurb).toContain('same shuffled pool')
    expect(examVariant('wire', 'L1')!.blurb).toContain('Pass line: 70%')
    expect(examVariant('cloud', 'L2')!.blurb).toContain('Pass line: 60%')
    expect(examVariant('cloud', 'L3')!.blurb).toContain('Pass line: 50%')
  })
})

describe('lessons: exam-readiness overlay anchor + Security+ blueprint', () => {
  test('overlay sits on the designated anchor lesson, exactly once per track', () => {
    expect(ACADEMY_TRACKS).toHaveLength(7)
    for (const track of ACADEMY_TRACKS) {
      const entry = EXAM_READINESS_SECTIONS[track.code]!
      expect(entry, track.code).toBeDefined()
      const carriers = track.lessons.filter((l) =>
        l.sections.some((s) => s.h === entry.section.h))
      expect(carriers.map((l) => l.id), track.code).toEqual([entry.lessonId])
    }
  })

  test('overlay throws on a missing anchor and is idempotent', () => {
    const broken = ACADEMY_TRACKS.map((t) =>
      t.code === 'SOC-101'
        ? { ...t, lessons: t.lessons.filter((l) => l.id !== EXAM_READINESS_SECTIONS['SOC-101']!.lessonId) }
        : t)
    expect(() => applyExamReadinessSections(broken)).toThrow(/anchor lesson/)
    const again = applyExamReadinessSections(ACADEMY_TRACKS)
    for (const track of again) {
      const entry = EXAM_READINESS_SECTIONS[track.code]!
      const anchor = track.lessons.find((l) => l.id === entry.lessonId)!
      expect(anchor.sections.filter((s) => s.h === entry.section.h)).toHaveLength(1)
    }
  })

  test('Security+ reads SY0-801 (current) with SY0-701 only as retiring', () => {
    const soc101 = EXAM_READINESS_SECTIONS['SOC-101']!.section
    expect(soc101.h).toContain('SY0-801')
    expect(soc101.md).toContain('SY0-801 (V8)')
    expect(soc101.md).toContain('SY0-701')
    expect(soc101.md).toContain('11 June 2027')
    const standards = STANDARDS_REGISTER.find((s) => s.name === 'CompTIA Security+')!
    expect(standards.version).toContain('SY0-801')
    expect(standards.note).toContain('SY0-701 available until 11 Jun 2027')
    // the readiness drill already drew to the SY0-801 weights; the
    // name and the weights now agree everywhere
    const securityPlus = certBySlug('security-plus')!
    expect(securityPlus.name).toContain('SY0-801')
    expect(securityPlus.domains.map((d) => d.weight)).toEqual([16, 24, 19, 27, 14])
  })
})
