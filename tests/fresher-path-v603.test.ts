// ============================================================
// tests/fresher-path-v603.test.ts — the Training Lab upgrade pins:
//   • 25 lessons across 4 levels (Level 0 zero-basics → L1 triage →
//     L2 investigation domains → L3 advanced craft), every lesson
//     carrying the full teaching contract (what/why/click/proof/
//     mistakes/expert/check/voice);
//   • the 8 per-alert-type playbooks teach first search, pivots,
//     TP proof, benign proof, verdict flips and expert-vs-fresher;
//   • the component: names only (no module numbers), Guide ON/OFF
//     zero-help, confidence calibration, mistake notebook, spaced
//     review, expert debrief, resume-where-you-left-off;
//   • Guide Mode v2 voice: the Socratic ladder with help decay,
//     worked examples, expert-vs-fresher lines;
//   • spoiler safety: no verdict field ever ships in the lessons.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  FRESHER_LESSONS, ALERT_PLAYBOOKS, DIAGNOSTIC, VISUAL_GLOSSARY,
  FRESHER_LEVEL_ORDER, LEVEL_LABELS, reviewDue, calibrationUpdate,
  calibrationReadout, expertDebrief, EMPTY_CALIBRATION, guideHelpAllowed,
  spacedDue, masteryMap, weakTopics,
} from '../src/lib/soc/training/fresher-path'
import { SOCRATIC_LADDER, ladderHint, workedExample, expertVsFresher, teachModule } from '../src/lib/soc/voice-teaching'

const byLevel = (lvl: string) => FRESHER_LESSONS.filter((l) => l.level === lvl)

describe('fresher path v603: the four-level lesson census', () => {
  test('25 lessons across zero/L1/L2/L3 with names only, no numbering need', () => {
    expect(FRESHER_LESSONS).toHaveLength(25)
    expect(FRESHER_LEVEL_ORDER).toEqual(['zero', 'l1', 'l2', 'l3'])
    expect(Object.keys(LEVEL_LABELS)).toHaveLength(4)
    expect(byLevel('zero')).toHaveLength(10)
    expect(byLevel('l1')).toHaveLength(7)
    expect(byLevel('l2')).toHaveLength(6)
    expect(byLevel('l3')).toHaveLength(2)
  })

  test('every lesson carries the full teaching contract', () => {
    for (const l of FRESHER_LESSONS) {
      expect(l.title.length, `${l.id} title`).toBeGreaterThan(3)
      expect(l.clickSteps.length, `${l.id} clickSteps`).toBeGreaterThanOrEqual(3)
      expect(l.proof.length, `${l.id} proof`).toBeGreaterThanOrEqual(3)
      expect(l.mistakes.length, `${l.id} mistakes`).toBeGreaterThanOrEqual(2)
      expect(l.expert, `${l.id} expert line`).toBeTruthy()
      expect(l.voiceScript, `${l.id} voiceScript`).toBeTruthy()
      expect(l.check.options.length, `${l.id} options`).toBeGreaterThanOrEqual(2)
      expect(l.check.answer, `${l.id} answer index`).toBeLessThan(l.check.options.length)
      expect(l.check.explain.length, `${l.id} explain`).toBeGreaterThan(10)
    }
  })

  test('the pinned zero-basics lesson survives byte-level teaching content', () => {
    const soc = FRESHER_LESSONS.find((l) => l.id === 'what-is-soc')!
    expect(soc.plain).toContain('control room')
    const evt = FRESHER_LESSONS.find((l) => l.id === 'event-alert-incident')!
    expect(evt.plain).toContain('Event is one log line')
  })

  test('no spoilers: lessons never carry a verdict field', () => {
    const blob = JSON.stringify(FRESHER_LESSONS)
    expect(blob).not.toContain('groundTruth')
    expect(DIAGNOSTIC.every((d) => typeof d.answer === 'number')).toBe(true)
  })

  test('mastery, weakness and glossary still derive cleanly', () => {
    expect(masteryMap([]).length).toBe(25)
    expect(weakTopics([]).length).toBe(25)
    expect(weakTopics(FRESHER_LESSONS.map((l) => l.id))).toEqual([])
    expect(VISUAL_GLOSSARY.length).toBeGreaterThanOrEqual(12)
  })
})

describe('fresher path v603: the 8 enriched alert playbooks', () => {
  test('eight playbooks, each with search-first/pivots/closure AND tp/fp/flip/expert fields', () => {
    expect(ALERT_PLAYBOOKS).toHaveLength(8)
    for (const p of ALERT_PLAYBOOKS) {
      expect(p.firstSearch.length).toBeGreaterThan(15)
      expect(p.pivots.length).toBeGreaterThanOrEqual(3)
      expect(p.tpProof.length).toBeGreaterThan(10)
      expect(p.fpProof.length).toBeGreaterThan(10)
      expect(p.flip.length).toBeGreaterThan(10)
      expect(p.expertVsFresher.length).toBeGreaterThan(10)
      expect(p.closure).toContain('residual risk')
    }
  })
})

describe('fresher path v603: calibration, spaced review, expert debrief', () => {
  test('reviewDue marks wrong answers due after a day, correct ones after a week', () => {
    expect(reviewDue([{ id: 'a', daysSince: 1, correct: false }])).toEqual(['a'])
    expect(reviewDue([{ id: 'a', daysSince: 0, correct: false }])).toEqual([])
    expect(reviewDue([{ id: 'a', daysSince: 7, correct: true }])).toEqual(['a'])
    expect(reviewDue([{ id: 'a', daysSince: 6, correct: true }])).toEqual([])
    expect(spacedDue(1, false)).toBe(true)
  })

  test('calibration math and honest readout', () => {
    let cal = calibrationUpdate(EMPTY_CALIBRATION, 90, true)
    cal = calibrationUpdate(cal, 90, true)
    cal = calibrationUpdate(cal, 90, false)
    expect(cal.asked).toBe(3)
    expect(cal.correct).toBe(2)
    expect(cal.sumConfidence).toBe(270)
    expect(cal.wrongAtHighConfidence).toBe(1)
    const out = calibrationReadout(cal)
    expect(out).toContain('claimed 90% confidence')
    expect(out).toContain('67%')
    expect(calibrationReadout(EMPTY_CALIBRATION)).toContain('No calibration data yet')
  })

  test('expert debrief praises correct answers and corrects wrong ones', () => {
    const lesson = FRESHER_LESSONS.find((l) => l.id === 'severity-vs-confidence')!
    expect(expertDebrief(lesson, true)).toContain('Right.')
    expect(expertDebrief(lesson, false)).toContain('Not yet.')
    expect(expertDebrief(lesson, false)).toContain(lesson.check.explain)
  })

  test('guide OFF still means zero help in the shared rules', () => {
    expect(guideHelpAllowed('solo')).toBe(false)
    expect(guideHelpAllowed('certification')).toBe(false)
    expect(guideHelpAllowed('guided')).toBe(true)
  })
})

describe('fresher path v603: the component contract (names only, zero-help OFF, calibration UI)', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'soc', 'training', 'fresher-path.tsx'), 'utf8')
  test('no module numbers — lesson titles render by name alone', () => {
    expect(src).not.toContain('{i+1}.')
    expect(src).not.toContain('Module ')
  })
  test('Guide ON/OFF toggle, confidence picks, mistake notebook, spaced review, debrief, resume', () => {
    expect(src).toContain('btd-fresher-guide-off')
    expect(src).toContain('Guessing')
    expect(src).toContain('Fairly sure')
    expect(src).toContain('Mistake notebook')
    expect(src).toContain('reviewDue')
    expect(src).toContain('expertDebrief')
    expect(src).toContain('Continue where you left off')
    expect(src).toContain('calibrationReadout')
  })
})

describe('Guide Mode v2 voice: Socratic ladder, worked examples, expert-vs-fresher', () => {
  test('ten investigation stages with three escalating rungs each', () => {
    expect(Object.keys(SOCRATIC_LADDER)).toHaveLength(10)
    for (const [stage, rungs] of Object.entries(SOCRATIC_LADDER)) {
      expect(rungs, `${stage} rungs`).toHaveLength(3)
      expect(rungs[2]).toContain('Rung three')
    }
  })
  test('help decays up the ladder and fuzzy stage names resolve', () => {
    expect(ladderHint('intake', 0)).toBe(SOCRATIC_LADDER.intake[0])
    expect(ladderHint('Intake', 1)).toBe(SOCRATIC_LADDER.intake[1])
    expect(ladderHint('intake', 99)).toBe(SOCRATIC_LADDER.intake[2])
    expect(ladderHint('verdict', 2)).toContain('confidence prices your proof')
    expect(ladderHint('closure', 0)).toContain('reproduce your decision')
  })
  test('worked examples teach, quiz and continue', () => {
    expect(workedExample('Intake')).toContain('worked example for Intake')
    expect(workedExample('proof')).toContain('quiz')
    expect(workedExample('nonsense')).toContain('worked example for')
  })
  test('expert-vs-fresher lines stay domain-true', () => {
    expect(expertVsFresher('phishing')).toContain('Expert:')
    expect(expertVsFresher('phishing')).toContain('Fresher trap:')
    expect(expertVsFresher('cloud IAM')).toContain('audit trail')
    expect(expertVsFresher('nothing matches here')).toContain('Expert:')
  })
  test('module teaching keeps the 5W shape', () => {
    const s = teachModule({ view: 'hunt', label: 'Hunt', blurb: 'hunt hypotheses' })
    for (const w of ['What:', 'Why:', 'Where:', 'How:', 'When:']) expect(s).toContain(w)
  })
})
