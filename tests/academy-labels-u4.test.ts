// ============================================================
// U4 (v211.2) — canonical counts + labels regression suite.
//
// The product audit (2026-12-21) found stale counts and labels
// everywhere: docs claiming 35 lessons / 74 glossary terms / 3×100
// exams, the SOC-101 entry exam labeled 'Hard', and the medium/hard
// exam blurbs advertising 10 investigation cases while the actual
// papers carry 15. This suite pins the REAL numbers so they can
// never silently drift again:
//   7 career paths · 7 courses · 202 lessons · 100 modules
//   7 exams · 1550 questions · 305 glossary terms
//   difficulty: easy='Easy', the six tier/specialist gates='Hard'
//   medium/hard caseCount = 15 and their blurbs say 15
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { CAREER_PATHS } from '../src/lib/soc/academy-paths'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { ACADEMY_EXAM_META } from '../src/lib/soc/academy-exam-meta'
import { SOC_EXAMS, TOTAL_EXAM_QUESTIONS } from '../src/lib/soc/academy-exams'
import { FIELD_GLOSSARY } from '../src/lib/soc/academy-glossary'

describe('U4 canonical counts', () => {
  test('7 career paths · 7 courses · 202 lessons', () => {
    expect(CAREER_PATHS.length).toBe(7)
    expect(ACADEMY_TRACKS.length).toBe(7)
    expect(TOTAL_LESSONS).toBe(202)
  })
  test('100 modules across the 7 courses', () => {
    expect(ACADEMY_TRACKS.reduce((s, t) => s + trackExtras(t.code).modules.length, 0)).toBe(100)
  })
  test('7 exams · 1550 questions', () => {
    expect(ACADEMY_EXAM_META.length).toBe(7)
    expect(SOC_EXAMS.length).toBe(7)
    expect(ACADEMY_EXAM_META.reduce((s, m) => s + m.count, 0)).toBe(1550)
    expect(TOTAL_EXAM_QUESTIONS).toBe(1550)
    expect(SOC_EXAMS.reduce((s, e) => s + e.questions.length, 0)).toBe(1550)
  })
  test('305 glossary terms', () => {
    expect(FIELD_GLOSSARY.length).toBe(305)
  })
})

describe('U4 difficulty labels', () => {
  test("the L1 entry gate (id 'easy') reads Easy — the v156 'Hard everywhere' sweep over-applied there", () => {
    expect(ACADEMY_EXAM_META.find((m) => m.id === 'easy')?.difficulty).toBe('Easy')
    expect(SOC_EXAMS.find((e) => e.id === 'easy')?.difficulty).toBe('Easy')
  })
  test("the six tier/specialist gates keep the honest hard-at-tier label", () => {
    for (const m of ACADEMY_EXAM_META) {
      if (m.id !== 'easy') expect(m.difficulty).toBe('Hard')
    }
  })
})

describe('U4 case counts (medium/hard papers carry 15)', () => {
  test('medium: caseCount 15, blurb advertises 15', () => {
    const m = ACADEMY_EXAM_META.find((x) => x.id === 'medium')!
    expect(m.caseCount).toBe(15)
    expect(m.blurb).toContain('plus 15 hands-on investigation cases')
  })
  test('hard: caseCount 15, blurb advertises 15', () => {
    const m = ACADEMY_EXAM_META.find((x) => x.id === 'hard')!
    expect(m.caseCount).toBe(15)
    expect(m.blurb).toContain('plus 15 hands-on investigation cases')
  })
})
