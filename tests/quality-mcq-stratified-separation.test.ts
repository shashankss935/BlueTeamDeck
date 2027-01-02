// ============================================================
// Quality fix MCQ-B (2027-01-02 counts audit §4):
//   1. cloud/det/cti separation banks de-templated: 100 distinct
//      evidence-driven items each (no 50x2 concept frames, no
//      filler explanation endings, no shared option sets),
//      authored difficulty balanced across practice/cert halves,
//      answer letters exactly 25 per letter.
//   2. Stratified paper assembly: every served 60-question paper
//      mixes topics (all bank topics represented where the half
//      allows) and difficulty, stays deterministic, keeps the
//      disjoint practice/cert halves and the C4 repeat margin,
//      and never leaks difficulty onto the wire.
//   3. SC-200 exhibit patches balanced 5 even / 5 odd per exam
//      so the certification half is not systematically weaker.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { SC200_EXAM_UPGRADES } from '../src/lib/soc/academy-exam-sc200-upgrades'
import { CLOUD_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/cloud'
import { DET_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/det'
import { CTI_SEPARATION_QUESTIONS } from '../src/lib/soc/exam-separation/cti'
import { PBQ_BANKS } from '../src/lib/soc/pbq'
import {
  buildServedPaper, mcqWire, questionDifficulty,
} from '../src/lib/soc/pbq/serve'

const BANKS = {
  cloud: CLOUD_SEPARATION_QUESTIONS,
  det: DET_SEPARATION_QUESTIONS,
  cti: CTI_SEPARATION_QUESTIONS,
}

describe('MCQ-B: de-templated separation banks (cloud/det/cti)', () => {
  test('100 distinct evidence-driven items per bank, no template residue', () => {
    for (const [name, items] of Object.entries(BANKS)) {
      expect(items, name).toHaveLength(100)
      // distinct stems and distinct option sets (was ~50 shared sets)
      expect(new Set(items.map((q) => q.q)).size, name).toBe(100)
      expect(
        new Set(items.map((q) => [...q.options].sort().join('|'))).size, name,
      ).toBe(100)
      // no filler explanation endings from the templated bank
      for (const q of items) {
        expect(q.explain, name).not.toContain('defining sign')
        expect(q.explain, name).not.toContain('neighbouring problem')
        expect(q.explain.length, name).toBeGreaterThanOrEqual(80)
        expect(q.options, name).toHaveLength(4)
        expect(new Set(q.options).size, name).toBe(4)
        expect(q.caseFile, name).toBeUndefined()
      }
      // evidence in stems: concrete numbers/artifacts, not bare concepts
      const withDigits = items.filter((q) => /\d/.test(q.q)).length
      expect(withDigits, name).toBeGreaterThanOrEqual(40)
      // closing-question templates: was exactly 10 per bank
      const closings = new Set(items.map((q) => q.q.split('. ').pop()))
      expect(closings.size, name).toBeGreaterThanOrEqual(80)
      // answer letters exactly balanced, no deterministic cycle
      const letters = [0, 0, 0, 0]
      let plusOne = 0
      items.forEach((q, i) => {
        letters[q.answer]++
        if (i > 0 && q.answer === (items[i - 1]!.answer + 1) % 4) plusOne++
      })
      expect(letters, name).toEqual([25, 25, 25, 25])
      expect(plusOne, name).toBeLessThanOrEqual(40)
      // correct option is not systematically the longest
      const longest = items.filter(
        (q) => q.options[q.answer]!.length
          === Math.max(...q.options.map((o) => o.length)),
      ).length
      expect(longest, name).toBeLessThanOrEqual(55)
    }
  })

  test('authored difficulty on every item, balanced across halves', () => {
    for (const [name, items] of Object.entries(BANKS)) {
      for (const q of items) {
        expect([1, 2, 3], name).toContain(q.difficulty)
      }
      // each mode half (even/odd slots) carries a similar mix, so
      // neither practice nor certification is systematically harder
      for (const half of [0, 1]) {
        const mix = [0, 0, 0]
        items.forEach((q, i) => {
          if (i % 2 === half) mix[q.difficulty! - 1]++
        })
        expect(mix[0], `${name} half ${half}`).toBeGreaterThanOrEqual(8)
        expect(mix[1], `${name} half ${half}`).toBeGreaterThanOrEqual(18)
        expect(mix[2], `${name} half ${half}`).toBeGreaterThanOrEqual(8)
      }
      // five topics of twenty, ten per topic in each half
      const topics = new Map<string, number>()
      for (const q of items) topics.set(q.topic, (topics.get(q.topic) ?? 0) + 1)
      expect([...topics.values()], name).toEqual([20, 20, 20, 20, 20])
    }
    // SC-200 configuration gap filled inside the cloud bank
    const sc200 = CLOUD_SEPARATION_QUESTIONS.filter(
      (q) => q.topic === 'Azure, GCP & SC-200 Configuration',
    )
    expect(sc200).toHaveLength(20)
    const configStems = sc200.filter((q) => /Sentinel|Purview|ASR|UEBA|watchlist|Conditional Access|PIM/.test(q.q))
    expect(configStems.length).toBeGreaterThanOrEqual(8)
  })
})

describe('MCQ-B: stratified paper assembly', () => {
  test('papers mix topics and difficulty, deterministically, disjoint, C4 intact', () => {
    for (const exam of SOC_EXAMS) {
      const pbq = PBQ_BANKS[exam.id]
      for (const mode of ['practice', 'cert'] as const) {
        for (let s = 0; s < 10; s++) {
          const paper = buildServedPaper(
            exam.questions, pbq, exam.tier, null, `strat-${s}`, null, mode,
          )
          const again = buildServedPaper(
            exam.questions, pbq, exam.tier, null, `strat-${s}`, null, mode,
          )
          expect(again).toEqual(paper)
          expect(paper.mcq).toHaveLength(60)
          expect(new Set(paper.mcq).size).toBe(60)
          // disjoint half membership preserved
          expect(paper.mcq.every((i) => (mode === 'practice' ? i % 2 === 0 : i % 2 === 1))).toBe(true)
          // topic mix: near-total representation of the half's topics
          const halfTopics = new Set(
            exam.questions.filter((_, i) => (mode === 'practice' ? i % 2 === 0 : i % 2 === 1))
              .map((q) => q.topic),
          )
          const paperTopics = new Set(paper.mcq.map((i) => exam.questions[i]!.topic))
          expect(paperTopics.size).toBeGreaterThanOrEqual(halfTopics.size - 1)
          // difficulty mix: all three bands present in every paper
          const mix = [0, 0, 0]
          paper.mcq.forEach((i) => mix[questionDifficulty(exam.questions[i]!) - 1]++)
          expect(mix[0]).toBeGreaterThanOrEqual(5)
          expect(mix[1]).toBeGreaterThanOrEqual(25)
          expect(mix[2]).toBeGreaterThanOrEqual(2)
          // C4: consecutive attempt repeats at most 10 of 60
          const second = buildServedPaper(
            exam.questions, pbq, exam.tier, null, `strat2-${s}`, paper, mode,
          )
          const repeat = second.mcq.filter((i) => paper.mcq.includes(i)).length
          expect(repeat).toBeLessThanOrEqual(10)
        }
        // practice/cert disjointness across independent draws
        const practice = buildServedPaper(exam.questions, pbq, exam.tier, null, 'p-x', null, 'practice')
        const cert = buildServedPaper(exam.questions, pbq, exam.tier, null, 'c-x', null, 'cert')
        expect(practice.mcq.filter((i) => cert.mcq.includes(i))).toEqual([])
      }
    }
  })

  test('difficulty derivation: authored wins, structural proxy otherwise, never on wire', () => {
    const base = { q: 'short?', options: ['a', 'b', 'c', 'd'], answer: 0, explain: 'x', topic: 'T' }
    expect(questionDifficulty({ ...base, difficulty: 3 })).toBe(3)
    expect(questionDifficulty({ ...base, difficulty: 1, caseFile: { scenario: 's', artifacts: [] } })).toBe(1)
    expect(questionDifficulty({ ...base, caseFile: { scenario: 's', artifacts: [] } })).toBe(3)
    expect(questionDifficulty(base)).toBe(1)
    expect(questionDifficulty({
      ...base,
      options: ['a'.repeat(60), 'b'.repeat(60), 'c'.repeat(60), 'd'.repeat(60)],
    })).toBe(2)
    // wire view carries no difficulty field
    const exam = SOC_EXAMS.find((e) => e.id === 'cloud')!
    const paper = buildServedPaper(exam.questions, PBQ_BANKS.cloud, exam.tier, null, 'wire-1', null, 'cert')
    for (const { view } of mcqWire(exam.questions, paper, 'wire-1')) {
      expect(view).not.toHaveProperty('difficulty')
      expect(view).not.toHaveProperty('answer')
      expect(view).not.toHaveProperty('explain')
    }
  })

  test('shallow pool still serves whole (specialist variant contract)', () => {
    const bank = Array.from({ length: 36 }, (_, i) => ({
      q: `q${i}`, options: ['a', 'b', 'c', 'd'], answer: 0,
      explain: 'x', topic: `t${i % 5}`, difficulty: ((i % 3) + 1) as 1 | 2 | 3,
    }))
    const practice = buildServedPaper(bank, [], 'L1', 'L1', 's1', null, 'practice')
    const cert = buildServedPaper(bank, [], 'L1', 'L1', 's2', null, 'cert')
    expect([...practice.mcq].sort((a, b) => a - b))
      .toEqual([...cert.mcq].sort((a, b) => a - b))
    expect(practice.mcq).toHaveLength(36)
  })
})

describe('MCQ-B: SC-200 exhibit patches balanced across halves', () => {
  test('every exam carries five practice-half and five cert-half patches', () => {
    for (const [examId, patches] of Object.entries(SC200_EXAM_UPGRADES)) {
      expect(patches, examId).toHaveLength(10)
      const even = patches.filter((p) => p.index % 2 === 0).length
      const odd = patches.filter((p) => p.index % 2 === 1).length
      expect({ even, odd }, examId).toEqual({ even: 5, odd: 5 })
      // no two patches collide on one slot
      expect(new Set(patches.map((p) => p.index)).size, examId).toBe(10)
    }
  })
})
