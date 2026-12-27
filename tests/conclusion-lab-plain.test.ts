import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const lab = readFileSync('src/components/soc/module-conclusion-lab.tsx', 'utf8')
const board = readFileSync('src/components/soc/proof-board.tsx', 'utf8')

describe('conclusion lab plain language', () => {
  test('fresher explainer: steps, example, mistakes, guide-gated', () => {
    expect(lab).toContain('New here? How this works (1 minute)')
    expect(lab).toContain('FOR = looks bad')
    expect(lab).toContain('AGAINST = looks safe')
    expect(lab).toContain('UNKNOWN = not sure yet')
    expect(lab).toContain('Common mistakes')
    expect(lab).toContain('How sure are you?')
    // explainer only when guide on (Guide OFF = zero help)
    expect(lab).toMatch(/\{guideOn \? \(\s*<details data-guide-help/)
  })
  test('proof board labels are plain', () => {
    expect(board).toContain('FOR — looks bad')
    expect(board).toContain('AGAINST — looks safe')
    expect(board).toContain('UNKNOWN — not sure yet')
    expect(board).toContain('Try to prove yourself wrong')
    expect(board).not.toContain('Falsification check')
  })
  test('proof gate logic untouched', () => {
    expect(lab).toContain('disabled={!gate.ok || busy}')
    expect(board).toContain('evaluateProofGate')
  })
})
