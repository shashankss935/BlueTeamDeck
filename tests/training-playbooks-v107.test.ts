// v107 Investigation Playbooks tests — the playbook library's data
// contract and progress helpers:
//   • 11 playbooks, one per investigation type, ids matching real
//     training categories; templateKeys all exist in the catalog
//   • every playbook carries ALL three level tracks, each step
//     well-formed (question, detail, actions, teach, pitfalls)
//   • step ids unique per playbook; helpers (pbStepKey, pbStepsDone,
//     pbLevelComplete, pbResumeIdx, pbLibrary*) behave per contract
import { describe, test, expect } from 'bun:test'
import { PLAYBOOKS, pbStepKey, pbStepsDone, pbLevelComplete, pbResumeIdx, pbLibraryDone, pbLibraryTotal, pbLevelKey } from '../src/lib/soc/training/playbooks'
import { TRAINING_CATEGORIES } from '../src/lib/soc/training/types'
import type { AnalystLevel } from '../src/lib/soc/training/types'

const LEVELS: AnalystLevel[] = ['L1', 'L2', 'L3']
const EXPECTED_TYPES = ['phishing', 'malware', 'scripting', 'ransomware', 'auth-anomalies', 'bruteforce', 'priv-esc', 'persistence', 'lateral', 'dns-network', 'c2', 'exfil', 'cloud', 'insider']

describe('v107 playbook library data contract', () => {
  test('the expected investigation types are all covered', () => {
    const ids = PLAYBOOKS.map((p) => p.id)
    for (const t of EXPECTED_TYPES) expect(ids).toContain(t)
    // no duplicates
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('playbook ids match real training categories; templateKeys exist in the catalog', () => {
    const catIds = new Set(TRAINING_CATEGORIES.map((c) => c.id))
    const catTemplates = new Set(TRAINING_CATEGORIES.flatMap((c) => c.templateKeys))
    for (const pb of PLAYBOOKS) {
      expect(catIds.has(pb.id), `playbook ${pb.id} has no training category`).toBeTrue()
      expect(pb.templateKeys.length, `${pb.id} has no lab scenarios`).toBeGreaterThan(0)
      for (const tk of pb.templateKeys) {
        expect(catTemplates.has(tk), `${pb.id} references unknown template ${tk}`).toBeTrue()
      }
    }
  })

  test('every playbook carries all three level tracks with well-formed steps', () => {
    for (const pb of PLAYBOOKS) {
      for (const lvl of LEVELS) {
        const track = pb.levels[lvl]
        expect(track.angle.length, `${pb.id}/${lvl} angle`).toBeGreaterThan(10)
        expect(track.outcome.length, `${pb.id}/${lvl} outcome`).toBeGreaterThan(20)
        expect(track.steps.length, `${pb.id}/${lvl} step count`).toBeGreaterThanOrEqual(5)
        const ids = new Set<string>()
        for (const s of track.steps) {
          expect(ids.has(s.id), `duplicate step id ${s.id} in ${pb.id}/${lvl}`).toBeFalse()
          ids.add(s.id)
          expect(s.name.length).toBeGreaterThan(4)
          expect(s.question.length).toBeGreaterThan(4)
          expect(s.detail.length, `${pb.id}/${lvl}/${s.id} detail too thin`).toBeGreaterThan(60)
          expect(s.actions.length).toBeGreaterThanOrEqual(3)
          expect(s.teach.length, `${pb.id}/${lvl}/${s.id} teach too thin`).toBeGreaterThan(60)
          expect(s.pitfalls.length).toBeGreaterThanOrEqual(1)
        }
      }
    }
  })

  test('library shape: 5 L1 triage steps per playbook, 6 for L2/L3', () => {
    for (const pb of PLAYBOOKS) {
      expect(pb.levels.L1.steps.length).toBe(5)
      expect(pb.levels.L2.steps.length).toBe(6)
      expect(pb.levels.L3.steps.length).toBe(6)
    }
  })

  test('reference content: ≥3 indicators and ≥3 verdict factors per playbook', () => {
    for (const pb of PLAYBOOKS) {
      expect(pb.indicators.length).toBeGreaterThanOrEqual(3)
      expect(pb.verdicts.length).toBeGreaterThanOrEqual(3)
      expect(pb.alert.length).toBeGreaterThanOrEqual(4)
      expect(pb.blurb.length).toBeGreaterThan(60)
    }
  })
})

describe('v107 playbook helpers', () => {
  const pb = PLAYBOOKS[0]
  const empty = {}

  test('keys are namespaced and stable', () => {
    const stepId = pb.levels.L1.steps[0].id
    expect(pbStepKey(pb.id, 'L1', stepId)).toBe(`${pb.id}:L1:${stepId}`)
    expect(pbLevelKey(pb.id, 'L2')).toBe(`${pb.id}:L2`)
  })

  test('steps done / complete / resume', () => {
    expect(pbStepsDone(pb, 'L1', empty)).toBe(0)
    expect(pbLevelComplete(pb, 'L1', empty)).toBeFalse()
    expect(pbResumeIdx(pb, 'L1', empty)).toBe(0)
    const steps = pb.levels.L1.steps
    const partial = { [pbStepKey(pb.id, 'L1', steps[0].id)]: true, [pbStepKey(pb.id, 'L1', steps[1].id)]: true }
    expect(pbStepsDone(pb, 'L1', partial)).toBe(2)
    expect(pbLevelComplete(pb, 'L1', partial)).toBeFalse()
    expect(pbResumeIdx(pb, 'L1', partial)).toBe(2)
    const full = Object.fromEntries(steps.map((s) => [pbStepKey(pb.id, 'L1', s.id), true]))
    expect(pbLevelComplete(pb, 'L1', full)).toBeTrue()
    expect(pbResumeIdx(pb, 'L1', full)).toBe(0)
    // other levels untouched
    expect(pbStepsDone(pb, 'L2', full)).toBe(0)
  })

  test('library totals per level', () => {
    const totalL1 = pbLibraryTotal('L1')
    expect(totalL1).toBe(PLAYBOOKS.length * 5)
    expect(pbLibraryTotal('L2')).toBe(PLAYBOOKS.length * 6)
    expect(pbLibraryDone('L1', {})).toBe(0)
    const one = { [pbStepKey(pb.id, 'L1', pb.levels.L1.steps[0].id)]: true }
    expect(pbLibraryDone('L1', one)).toBe(1)
  })
})
