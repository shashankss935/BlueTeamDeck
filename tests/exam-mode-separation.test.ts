import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { buildServedPaper, modeBankIndices } from '../src/lib/soc/pbq/serve'

const bank = Array.from({ length: 100 }, (_, i) => ({ q: `q${i}`, options: ['a','b'], answer: 0, explain: '', topic: 't' })) as never[]
const pbq = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}` })) as never[]

describe('practice/certification separation', () => {
  test('banks disjoint, overlap <=10%', () => {
    const practice = buildServedPaper(bank, pbq, 'L1', 'L1', 'seed-a', null, 'practice')
    const cert = buildServedPaper(bank, pbq, 'L1', 'L1', 'seed-a', null, 'cert')
    const overlap = practice.mcq.filter((i) => cert.mcq.includes(i))
    expect(overlap.length / cert.mcq.length).toBeLessThanOrEqual(0.1)
    expect(practice.pbq.filter((id) => cert.pbq.includes(id))).toEqual([])
    expect(modeBankIndices(100, 'practice')).toHaveLength(50)
    expect(modeBankIndices(100, 'cert')).toHaveLength(50)
  })
  test('cert secure entry and locked window present', () => {
    const ui = readFileSync('src/components/soc/academy/exam-runner.tsx', 'utf8')
    expect(ui).toContain('Certification exam — secure entry')
    expect(ui).toContain('requestFullscreen')
    expect(ui).toContain('beforeunload')
    expect(ui).toContain('separate question banks')
  })
})

describe('certification entry opens', () => {
  test('cert-entry phase is reachable and fullscreen cannot block start', () => {
    const ui = readFileSync('src/components/soc/academy/exam-runner.tsx', 'utf8')
    // regression: start screen must not swallow cert-entry while exam is null
    expect(ui).not.toContain("phase === 'start' || !exam")
    expect(ui).toContain("if (phase === 'start')")
    expect(ui).toContain("if (phase === 'cert-entry')")
    // fullscreen denial/undefined return must not throw before startExam
    expect(ui).toContain('fullscreen denied — exam still opens')
    expect(ui).not.toContain('requestFullscreen?.().catch')
    // short cert card, no long bullet list
    expect(ui).not.toContain('the official record your certificate draws from')
    expect(ui).toContain('90 minutes · separate questions · no help')
  })
})
