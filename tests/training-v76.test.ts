// ============================================================
// CyberRange SOC — v76 Training Lab upgrade tests (bun:test)
// Calibrated classification end-to-end:
//   • classify decisions carry confidenceScale where the script asks
//   • the grader grades verdict and calibration separately — a wrong call
//     with high confidence is named overconfident and costs points; a
//     correct call with honest hedging is named underconfident (small
//     penalty); correct + confident is full credit
//   • the legacy bare-string verdict still grades exactly as before
//   • the completion report aggregates calibration + pace
// Pure-logic tests only — no DB reads or writes.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { compileScript, gradeDecision, toDecisionDTO, calibrationOf } from '../src/lib/soc/training/decisions'
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import type { PlatformAlert } from '@/lib/soc/store'
import type { DecisionDef, TrainingSelection } from '../src/lib/soc/training/types'

/* ---------------- fixtures (same pattern as training.test.ts) ---------------- */

let fixtureSeq = 0
function fakeAlert(over: Partial<PlatformAlert> = {}): PlatformAlert {
  fixtureSeq += 1
  const t = ALERT_TEMPLATES[0]
  const base = t.gen()
  return {
    ...base,
    id: `ALR-V76-${String(fixtureSeq).padStart(4, '0')}-x`,
    createdAt: new Date().toISOString(),
    huntQueries: [{ engine: 'Splunk SPL', label: 'pivot', query: 'index=* | stats count by host', finds: 'scope' }],
    evidence: {
      ...(base.evidence ?? {}),
      attackTimeline: [
        { ts: '2026-01-01T10:00:00Z', actor: 'attacker', event: 'Recon: port sweep' },
        { ts: '2026-01-01T10:05:00Z', actor: 'attacker', event: 'Initial access: brute force' },
        { ts: '2026-01-01T10:10:00Z', actor: 'implant', event: 'C2 beacon' },
      ],
      checklist: ['a', 'b'],
    } as PlatformAlert['evidence'],
    riskScore: 80,
    entities: [
      { type: 'ip', value: '185.220.101.34', role: 'source' },
      { type: 'host', value: 'hr-wks-12', role: 'primary asset' },
    ],
    ...over,
  } as PlatformAlert
}

function SEL(over: Partial<TrainingSelection> = {}): TrainingSelection {
  return { level: 'L2', mode: 'ir', categories: ['c2'], difficulty: 'standard', length: 'full', skills: [], ...over }
}

/* ---------------- 1. compilation: where confidence is asked ---------------- */

describe('v76: confidenceScale compilation', () => {
  test('guided/independent/ir/hunt/detection primary classify asks for confidence', () => {
    const combos: Array<Partial<TrainingSelection>> = [
      { level: 'L1', mode: 'guided' },
      { level: 'L1', mode: 'independent' },
      { level: 'L2', mode: 'ir', length: 'full' },
      { level: 'L2', mode: 'independent' },
      { level: 'L3', mode: 'hunt', length: 'extended' },
      { level: 'L3', mode: 'detection' },
    ]
    for (const c of combos) {
      const script = compileScript({ alerts: { primary: fakeAlert(), chain: [], noise: [] }, selection: SEL(c) }) as DecisionDef[]
      const classify = script.find((d) => d.kind === 'classify')
      expect(classify).toBeDefined()
      expect(classify!.confidenceScale).toEqual([50, 60, 70, 80, 90, 95])
    }
  })

  test('shift queue items stay fast single-clicks — no confidenceScale on queue classifies', () => {
    // a real shift queue: primary + chain + noise, like an engine-started run
    const script = compileScript({
      alerts: { primary: fakeAlert(), chain: [fakeAlert(), fakeAlert()], noise: [fakeAlert(), fakeAlert()] },
      selection: SEL({ level: 'L1', mode: 'shift', length: 'standard' }),
    }) as DecisionDef[]
    const classifies = script.filter((d) => d.kind === 'classify')
    expect(classifies.length).toBeGreaterThan(1)
    for (const d of classifies) expect(d.confidenceScale).toBeUndefined()
  })

  test('the DTO ships confidenceScale but never grading material', () => {
    const script = compileScript({ alerts: { primary: fakeAlert(), chain: [], noise: [] }, selection: SEL({ level: 'L2', mode: 'guided' }) }) as DecisionDef[]
    const classify = script.find((d) => d.kind === 'classify')!
    const dto = toDecisionDTO(classify)
    expect(dto.confidenceScale).toEqual([50, 60, 70, 80, 90, 95])
    expect('correct' in dto).toBeFalse()
    expect('lastAnswer' in dto).toBeFalse()
  })
})

/* ---------------- 2. the calibration-aware grader ---------------- */

describe('v76: calibrated classify grading', () => {
  const script = compileScript({ alerts: { primary: fakeAlert(), chain: [], noise: [] }, selection: SEL({ level: 'L2', mode: 'guided' }) }) as DecisionDef[]
  const d = script.find((x) => x.kind === 'classify')!
  const gt = d.correct as 'True Positive'
  const primary = fakeAlert()

  test('correct verdict + confident = full credit, well-calibrated note', () => {
    const r = gradeDecision(d, { verdict: gt, confidence: 90 }, primary)
    expect(r.earned).toBe(d.points)
    expect(r.verdict).toBe('correct')
    expect(r.feedback.calibrationNote).toMatch(/^Calibrated/)
  })

  test('correct verdict + hedged = small penalty, underconfident note', () => {
    const r = gradeDecision(d, { verdict: gt, confidence: 60 }, primary)
    expect(r.verdict).toBe('correct')
    expect(r.earned).toBe(Math.round(d.points * 0.9)) // −10% for hedging a right call
    expect(r.feedback.calibrationNote).toMatch(/^Underconfident/)
  })

  test('wrong verdict + confident = overconfident note, extra cost vs the bare wrong answer', () => {
    const bare = gradeDecision(d, 'False Positive', primary)
    const confident = gradeDecision(d, { verdict: 'False Positive', confidence: 90 }, primary)
    expect(confident.feedback.calibrationNote).toMatch(/^Overconfident/)
    // a thoroughly-wrong call earns 0 with or without confidence (no partial
    // credit to trim) — the overconfidence cost bites on the confusion pairs,
    // covered by the next test, and always in the teaching note
    expect(bare.earned).toBe(0)
    expect(confident.earned).toBe(0)
    expect(confident.feedback.calibrationNote).toContain('90% certainty on a wrong call')
  })

  test('confident-wrong on a TP<->BTP confusion trims the partial credit', () => {
    const bare = gradeDecision(d, 'Benign True Positive', primary)
    const confident = gradeDecision(d, { verdict: 'Benign True Positive', confidence: 85 }, primary)
    expect(bare.earned).toBe(Math.round(d.points * 0.6))
    // base 0.6 − half the −0.2 overconfidence delta = 0.5 of max
    expect(confident.earned).toBe(Math.round(d.points * 0.5))
    expect(confident.earned).toBeLessThan(bare.earned)
    // 0.5 sits below the 0.6 partial bar — the ratio drop is the lesson
    expect(confident.verdict).toBe('incorrect')
    expect(confident.feedback.calibrationNote).toMatch(/^Overconfident/)
  })

  test('wrong verdict + hedged = honest uncertainty earns a little back', () => {
    const r = gradeDecision(d, { verdict: 'False Positive', confidence: 60 }, primary)
    // base 0 + half of the +0.05 hedge credit = tiny but non-zero
    expect(r.earned).toBe(Math.round(d.points * 0.025))
  })

  test('legacy bare-string verdict grades exactly as before (no confidence)', () => {
    const exact = gradeDecision(d, gt, primary)
    expect(exact.earned).toBe(d.points)
    expect(exact.feedback.calibrationNote).toBeUndefined()
    const confusion = gradeDecision(d, 'Benign True Positive', primary)
    expect(confusion.earned).toBe(Math.round(d.points * 0.6))
  })

  test('confidence is clamped to 50–100', () => {
    const r = gradeDecision(d, { verdict: gt, confidence: 999 }, primary)
    expect(r.earned).toBe(d.points) // clamped to 100: correct + confident = full
    const low = gradeDecision(d, { verdict: gt, confidence: 5 }, primary)
    expect(low.earned).toBe(Math.round(d.points * 0.9)) // clamped to 50: hedged band
  })
})

/* ---------------- 3. calibrationOf readout + leak protection ---------------- */

describe('v76: calibrationOf readout', () => {
  test('classifies verdict/confidence outcome into the three buckets', () => {
    const base = {
      kind: 'classify', confidenceScale: [50, 60, 70, 80, 90, 95], answered: true,
    } as unknown as DecisionDef
    const correct = { ...base, verdict: 'correct' as const, lastAnswer: { confidence: 90 } }
    expect(calibrationOf(correct)).toBe('well-calibrated')
    const hedged = { ...base, verdict: 'correct' as const, lastAnswer: { confidence: 60 } }
    expect(calibrationOf(hedged)).toBe('underconfident')
    const brash = { ...base, verdict: 'incorrect' as const, lastAnswer: { confidence: 85 } }
    expect(calibrationOf(brash)).toBe('overconfident')
    const cautious = { ...base, verdict: 'incorrect' as const, lastAnswer: { confidence: 60 } }
    expect(calibrationOf(cautious)).toBe('well-calibrated')
    // no confidence stated → null, never a guess
    expect(calibrationOf({ ...base, verdict: 'correct' as const, lastAnswer: {} })).toBeNull()
    // non-classify / no scale → null
    expect(calibrationOf({ ...base, kind: 'summary' as const })).toBeNull()
    expect(calibrationOf({ ...base, confidenceScale: undefined })).toBeNull()
  })
})
