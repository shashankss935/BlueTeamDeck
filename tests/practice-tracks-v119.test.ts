// v119 tests — level tracks (L1/L2/L3 step lists), worked examples (21
// types), and the level-aware task builders.
import { describe, test, expect } from 'bun:test'
import {
  LEVEL_PLAYBOOKS, TRACK_META, trackStepsFor, practiceStepsForLevel,
} from '../src/lib/soc/training/practice-tracks'
import {
  WORKED_EXAMPLES, WORKED_EXAMPLE_COUNT, exampleFor, exampleAlerts, workedNotesFor,
} from '../src/lib/soc/training/practice-examples'
import { practiceTaskFor, type TaskAlert } from '../src/lib/soc/training/practice-tasks'
import { practiceStepsFor, lensFor } from '../src/lib/soc/training/methodology'
import { TRAINING_CATEGORIES } from '../src/lib/soc/training/types'

const l1Alert: TaskAlert = {
  id: 'ALR-L1-1', title: 'Credential-harvest link clicked by finance user',
  category: 'phishing', source: 'Proofpoint', severity: 'High',
  username: 'j.tanaka', hostname: 'fin-ws-14', entities: [{ value: 'amaz0n-secure.org', type: 'domain' }],
}
const l2Alert: TaskAlert = {
  id: 'ALR-L2-1', title: 'Canary files modified en masse + vssadmin shadow delete',
  category: 'ransomware', source: 'CrowdStrike', severity: 'Critical', hostname: 'fs-02',
}
// impact / lotl / multi-stage are the L3 lenses
const l3Alert: TaskAlert = {
  id: 'ALR-L3-1', title: 'Production database dropped', category: 'impact',
  source: 'DB Audit', severity: 'Critical', hostname: 'prod-db-01',
}

describe('v119 level tracks', () => {
  test('three tracks with the right depth: L1=5, L2=7, L3=9', () => {
    expect(LEVEL_PLAYBOOKS.L1).toHaveLength(5)
    expect(LEVEL_PLAYBOOKS.L2).toHaveLength(7)
    expect(LEVEL_PLAYBOOKS.L3).toHaveLength(9)
    for (const lv of ['L1', 'L2', 'L3'] as const) {
      const ids = LEVEL_PLAYBOOKS[lv].map((s) => s.id)
      expect(new Set(ids).size).toBe(ids.length) // no dupes
      for (const s of LEVEL_PLAYBOOKS[lv]) {
        expect(s.name.length).toBeGreaterThan(3)
        expect(s.how.length).toBeGreaterThan(30)
        expect(s.pitfall.length).toBeGreaterThan(20)
      }
    }
  })

  test('L1 triage drops timeline/hypotheses; L3 adds hunt + eradicate', () => {
    const l1Ids = LEVEL_PLAYBOOKS.L1.map((s) => s.id)
    expect(l1Ids).not.toContain('timeline')
    expect(l1Ids).not.toContain('hypotheses')
    const l3Ids = LEVEL_PLAYBOOKS.L3.map((s) => s.id)
    expect(l3Ids).toContain('hunt')
    expect(l3Ids).toContain('eradicate')
    expect(l3Ids.indexOf('hunt')).toBeLessThan(l3Ids.indexOf('decide'))
    expect(l3Ids.indexOf('decide')).toBeLessThan(l3Ids.indexOf('eradicate'))
  })

  test('practiceStepsForLevel returns the alert’s level track, interpolated', () => {
    const p1 = practiceStepsForLevel(l1Alert)
    expect(p1).toHaveLength(5)
    expect(p1.map((s) => s.stepId)).toEqual(LEVEL_PLAYBOOKS.L1.map((s) => s.id))
    expect(p1[0].what).toContain('Credential-harvest link clicked')

    const p3 = practiceStepsForLevel(l3Alert)
    expect(p3).toHaveLength(9)
    expect(p3.map((s) => s.stepId)).toContain('hunt')
    // every step carries teaching content
    for (const s of p3) {
      expect(s.what.length).toBeGreaterThan(20)
      expect(s.why.length).toBeGreaterThan(20)
      expect(s.how.length).toBeGreaterThan(20)
    }
  })

  test('L2 track is the universal loop (v114 parity)', () => {
    const p2 = practiceStepsForLevel(l2Alert)
    expect(p2.map((s) => s.stepId)).toEqual(practiceStepsFor(l2Alert).map((s) => s.stepId))
    expect(TRACK_META.L2.level).toBe('L2')
    for (const lv of ['L1', 'L2', 'L3'] as const) {
      expect(TRACK_META[lv].name.length).toBeGreaterThan(5)
      expect(TRACK_META[lv].mission.length).toBeGreaterThan(20)
    }
  })
})

describe('v119 worked examples', () => {
  test('one worked example per investigation type (all registered)', () => {
    // v120: the taxonomy grew to 23 (detection-engineering + hunt-finding)
    expect(WORKED_EXAMPLE_COUNT).toBe(TRAINING_CATEGORIES.length)
    expect(WORKED_EXAMPLE_COUNT).toBeGreaterThanOrEqual(23)
    const catIds = TRAINING_CATEGORIES.map((c) => c.id)
    expect(WORKED_EXAMPLES.map((e) => e.typeId).sort()).toEqual([...catIds].sort())
    const ids = exampleAlerts().map((a) => a.id)
    expect(new Set(ids).size).toBe(WORKED_EXAMPLE_COUNT)
    for (const id of ids) expect(id.startsWith('EXAMPLE-')).toBe(true)
  })

  test('every example is complete: alert fields + worked content', () => {
    for (const e of WORKED_EXAMPLES) {
      expect(e.alert.title.length).toBeGreaterThan(15)
      expect(e.alert.description.length).toBeGreaterThan(30)
      expect(e.alert.source.length).toBeGreaterThan(3)
      expect(['Low', 'Medium', 'High', 'Critical']).toContain(e.alert.severity)
      expect((e.alert.entities ?? []).length).toBeGreaterThanOrEqual(1)
      for (const field of [e.intel, e.scope, e.timeline, e.malicious, e.benign, e.separator, e.containment, e.handover] as string[]) {
        expect(field.length).toBeGreaterThan(40)
      }
      expect(['True Positive', 'False Positive', 'Benign True Positive']).toContain(e.disposition)
    }
    // L3 types carry hunt + eradication content
    for (const e of WORKED_EXAMPLES.filter((x) => lensFor(x.typeId).level === 'L3')) {
      expect((e.hunt ?? '').length).toBeGreaterThan(40)
      expect((e.eradication ?? '').length).toBeGreaterThan(40)
    }
  })

  test('workedNotesFor maps every step of the example’s level track', () => {
    for (const e of WORKED_EXAMPLES) {
      const level = lensFor(e.typeId).level
      const notes = workedNotesFor(e, level)
      const trackIds = trackStepsFor(level).map((s) => s.id)
      expect(Object.keys(notes).sort()).toEqual([...trackIds].sort())
      for (const [id, note] of Object.entries(notes)) {
        expect((note as string).length).toBeGreaterThan(30)
        expect((note as string).length).toBeLessThan(1200)
      }
    }
    // L1 examples do not get timeline/hunt notes
    const phish = exampleFor('phishing')!
    const notes = workedNotesFor(phish, 'L1')
    expect(notes.timeline).toBeUndefined()
    expect(notes.hunt).toBeUndefined()
  })
})

describe('v119 level-aware tasks', () => {
  test('L1 decide task is the routing call (escalate with evidence)', () => {
    const lens = lensFor(l1Alert.category ?? '')
    const plan = practiceStepsForLevel(l1Alert)
    const decide = plan.find((s) => s.stepId === 'decide')!
    const task = practiceTaskFor(l1Alert, decide, lens)
    expect(task.options?.map((o) => o.id)).toContain('esc')
    expect(task.options?.find((o) => o.id === 'esc')?.truthy).toBe(true)
    expect(task.coachNote).toContain('L1')
  })

  test('L2 decide task stays the proportionate-containment choice', () => {
    const lens = lensFor(l2Alert.category ?? '')
    const plan = practiceStepsForLevel(l2Alert)
    const decide = plan.find((s) => s.stepId === 'decide')!
    const task = practiceTaskFor(l2Alert, decide, lens)
    expect(task.options?.map((o) => o.id)).toContain('iso')
  })

  test('L3 track gets hunt and eradicate tasks', () => {
    const lens = lensFor(l3Alert.category ?? '')
    const plan = practiceStepsForLevel(l3Alert)
    const hunt = plan.find((s) => s.stepId === 'hunt')!
    const erad = plan.find((s) => s.stepId === 'eradicate')!
    const huntTask = practiceTaskFor(l3Alert, hunt, lens)
    const eradTask = practiceTaskFor(l3Alert, erad, lens)
    expect(huntTask.kind).toBe('select')
    expect(huntTask.options?.filter((o) => o.truthy).length).toBe(3)
    expect(huntTask.options?.map((o) => o.id)).toContain('hu-hist')
    expect(eradTask.kind).toBe('select')
    expect(eradTask.options?.map((o) => o.id)).toContain('er-img')
    expect(eradTask.options?.filter((o) => o.truthy).length).toBe(3)
  })

  test('example alerts work through the same task engine (study mode)', () => {
    const ex = exampleFor('multi-stage')!
    const lens = lensFor(ex.alert.category)
    const plan = practiceStepsForLevel(ex.alert)
    expect(plan).toHaveLength(9)
    for (const step of plan) {
      const task = practiceTaskFor(ex.alert, step, lens)
      expect(task.prompt.length).toBeGreaterThan(20)
    }
  })
})
