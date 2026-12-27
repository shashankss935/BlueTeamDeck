import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  buildServedPaper, modeBankIndices, MCQ_MODE_SPLIT_MIN, PBQ_MODE_SPLIT_MIN,
} from '../src/lib/soc/pbq/serve'

const mkBank = (n: number) => Array.from({ length: n }, (_, i) => ({
  q: `q${i}`, options: ['a', 'b'], answer: 0, explain: '', topic: 't',
})) as never[]
const mkPbq = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` })) as never[]

// v603 reconciliation: the c78f165 pins (a forced even/odd split on every
// catalogue, hard-capped 50-question papers) contradicted the certified
// v213 learner contract (60-question papers, ≤10 repeat across attempts)
// on the real 110-question banks. The separation now engages PER CATALOGUE
// the moment one half can hold every contract (≥110 MCQ slots / ≥12 PBQ
// slots). These pins hold BOTH regimes honest.
describe('practice/certification separation', () => {
  test('deep catalogue: disjoint halves, overlap <=10%, PBQs disjoint', () => {
    const bank = mkBank(MCQ_MODE_SPLIT_MIN * 2) // both halves exactly at the engagement line
    const pbq = mkPbq(PBQ_MODE_SPLIT_MIN * 2)
    const practice = buildServedPaper(bank, pbq, 'L1', 'L1', 'seed-a', null, 'practice')
    const cert = buildServedPaper(bank, pbq, 'L1', 'L1', 'seed-a', null, 'cert')
    const overlap = practice.mcq.filter((i) => cert.mcq.includes(i))
    expect(overlap.length / cert.mcq.length).toBeLessThanOrEqual(0.1)
    expect(overlap).toEqual([]) // even/odd halves are fully disjoint
    expect(practice.pbq.filter((id) => cert.pbq.includes(id))).toEqual([])
    const pIdx = modeBankIndices(bank.length, 'practice')
    const cIdx = modeBankIndices(bank.length, 'cert')
    expect(pIdx).toHaveLength(MCQ_MODE_SPLIT_MIN)
    expect(cIdx).toHaveLength(MCQ_MODE_SPLIT_MIN)
    expect(pIdx.every((i) => i % 2 === 0)).toBe(true)
    expect(cIdx.every((i) => i % 2 === 1)).toBe(true)
  })
  test('shallow catalogue: the certified 60-question paper survives untouched', () => {
    const bank = mkBank(110) // the real 'easy' depth: half 55 < 110 → full bank both modes
    const pbq = mkPbq(12)
    const practice = buildServedPaper(bank, pbq, 'L1', null, 'seed-a', null, 'practice')
    const cert = buildServedPaper(bank, pbq, 'L1', null, 'seed-b', null, 'cert')
    expect(practice.mcq).toHaveLength(60) // the v213 learner contract holds in both modes
    expect(cert.mcq).toHaveLength(60)
    expect(practice.pbq).toHaveLength(4)
    expect(modeBankIndices(100, 'practice')).toHaveLength(100) // no split below the line
    expect(modeBankIndices(100, 'cert')).toHaveLength(100)
    // consecutive same-mode attempts keep the C4 no-repeat margin (<=10)
    const second = buildServedPaper(bank, pbq, 'L1', null, 'seed-c', practice, 'practice')
    const repeat = second.mcq.filter((i) => practice.mcq.includes(i)).length
    expect(repeat).toBeLessThanOrEqual(10)
  })
  test('cert secure entry and locked window present', () => {
    const ui = readFileSync('src/components/soc/academy/exam-runner.tsx', 'utf8')
    expect(ui).toContain('Certification exam — secure entry')
    expect(ui).toContain('requestFullscreen')
    expect(ui).toContain('beforeunload')
    expect(ui).toContain('separate question banks') // honest depth-aware copy, not an unconditional claim
    expect(ui).toContain('60 scenario MCQs') // the certified paper size, never the capped 50
    expect(ui).not.toContain('50 scenario MCQs')
  })
})

describe('certification entry opens (v603 merge keeps the remote guard fixes)', () => {
  test('cert-entry phase is reachable and fullscreen cannot block start', () => {
    const ui = readFileSync('src/components/soc/academy/exam-runner.tsx', 'utf8')
    // regression: start screen must not swallow cert-entry while exam is null
    // (remote c78f165-era test used the nonexistent ui.index — TypeError; indexOf is the real API)
    expect(ui.indexOf("if (phase === 'cert-entry')")).toBeLessThan(ui.indexOf('START SCREEN'))
    // fullscreen denial/undefined return must not throw before startExam
    expect(ui).toContain('fullscreen denied — exam still opens')
    expect(ui).not.toContain('requestFullscreen?.().catch')
    // short cert card stays short
    expect(ui).not.toContain('the official record your certificate draws from')
    expect(ui).toContain('90 minutes · fresh paper · no help') // honest: no unconditional separation claim
  })
})
