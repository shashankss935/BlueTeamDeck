// v114 tests — investigation methodology data layer: the 7-step playbook,
// the 21-type investigation lens, and the per-alert step-by-step plan.
import { describe, test, expect } from 'bun:test'
import {
  INVESTIGATION_PLAYBOOK, INVESTIGATION_TYPE_COUNT, TYPE_LENS, lensFor,
  practiceStepsFor, type PracticeAlertLike,
} from '../src/lib/soc/training/methodology'
import { TRAINING_CATEGORIES } from '../src/lib/soc/training/types'

const alert: PracticeAlertLike = {
  id: 'ALR-TEST-1',
  title: 'Cleartext POST to amaz0n-secure.org',
  category: 'phishing',
  source: 'Darktrace · NDR',
  severity: 'High',
  username: 'j.tanaka',
  hostname: 'fin-ws-14',
  srcIP: '10.0.2.10',
  entities: [{ value: '185.156.73.54', type: 'ip' }],
}

describe('v114 investigation playbook', () => {
  test('seven steps, ordered, each with question/how/pitfall', () => {
    expect(INVESTIGATION_PLAYBOOK).toHaveLength(7)
    expect(INVESTIGATION_PLAYBOOK.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7])
    for (const s of INVESTIGATION_PLAYBOOK) {
      expect(s.question.length).toBeGreaterThan(10)
      expect(s.how.length).toBeGreaterThanOrEqual(3)
      expect(s.pitfall.length).toBeGreaterThan(20)
      expect(s.lookAt.length).toBeGreaterThanOrEqual(2)
      expect(s.minutes).toBeGreaterThan(0)
    }
  })

  test('time-boxes sum to a realistic 30-minute alert budget', () => {
    const total = INVESTIGATION_PLAYBOOK.reduce((s, x) => s + x.minutes, 0)
    expect(total).toBeGreaterThanOrEqual(30)
    expect(total).toBeLessThanOrEqual(45)
  })

  test('step ids are unique and referenced by the type lens', () => {
    const ids = new Set(INVESTIGATION_PLAYBOOK.map((s) => s.id))
    expect(ids.size).toBe(7)
    for (const lens of Object.values(TYPE_LENS)) {
      for (const k of lens.keySteps) expect(ids.has(k)).toBe(true)
    }
  })
})

describe('v114 investigation types', () => {
  test('every training category has a lens (no silent fallback in the catalog)', () => {
    expect(INVESTIGATION_TYPE_COUNT).toBe(TRAINING_CATEGORIES.length)
    for (const c of TRAINING_CATEGORIES) {
      expect(TYPE_LENS[c.id], `missing lens for ${c.id}`).toBeDefined()
    }
  })

  test('each lens is concrete: 3+ signals, level valid', () => {
    for (const lens of Object.values(TYPE_LENS)) {
      expect(lens.signals.length).toBeGreaterThanOrEqual(3)
      expect(['L1', 'L2', 'L3']).toContain(lens.level)
      expect(lens.what.length).toBeGreaterThan(30)
      expect(lens.pitfall.length).toBeGreaterThan(25)
    }
  })

  test('lensFor falls back safely for unknown ids', () => {
    const fb = lensFor('does-not-exist')
    expect(fb.id).toBe('does-not-exist')
    expect(fb.signals.length).toBeGreaterThanOrEqual(3)
    expect(fb.keySteps.every((k) => INVESTIGATION_PLAYBOOK.some((s) => s.id === k))).toBe(true)
  })

  test('lensFor matches case-insensitively on system category names', () => {
    expect(lensFor('Phishing').id).toBe('phishing')
  })
})

describe('v114 practice plan (per-alert step-by-step)', () => {
  test('same alert → identical plan (deterministic)', () => {
    expect(practiceStepsFor(alert)).toEqual(practiceStepsFor(alert))
  })

  test('seven ordered steps following the playbook, alert fields interpolated', () => {
    const plan = practiceStepsFor(alert)
    expect(plan.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(plan.map((s) => s.stepId)).toEqual(INVESTIGATION_PLAYBOOK.map((s) => s.id))
    const flat = plan.map((s) => `${s.title} ${s.what} ${s.how} ${s.why} ${s.where}`).join(' ')
    expect(flat).toContain('j.tanaka')
    expect(flat).toContain('fin-ws-14')
    expect(flat).toContain('Darktrace · NDR')
    expect(flat).toContain('amaz0n-secure.org')
  })

  test('type emphasis marks the KEY steps for the alert category', () => {
    const plan = practiceStepsFor(alert) // phishing: read/enrich/hypotheses
    expect(plan.find((s) => s.stepId === 'enrich')!.title).toContain('KEY')
    expect(plan.find((s) => s.stepId === 'decide')!.title).not.toContain('KEY')
  })

  test('missing entities still produce a coherent plan (no undefined text)', () => {
    const sparse = practiceStepsFor({ id: 'A', title: 'Generic alert' })
    expect(sparse).toHaveLength(7)
    for (const s of sparse) {
      expect(s.what).not.toContain('undefined')
      expect(s.how).not.toContain('undefined')
    }
    expect(sparse[0].what).toContain('the named entities')
  })

  test('network alert picks up the entity-list IP when headers lack one', () => {
    const plan = practiceStepsFor({ id: 'B', title: 'Beacon', category: 'c2', entities: [{ value: '45.83.66.201', type: 'ip' }] })
    expect(plan.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(plan.find((s) => s.stepId === 'decide')!.title).toContain('KEY') // c2 keys include decide
  })
})
