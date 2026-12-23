// v118 tests — interactive practice tasks: the per-step task builders,
// the deterministic seeding, and the coach checker (select / choice /
// order / text) plus the progress storage shapes.
import { describe, test, expect } from 'bun:test'
import {
  practiceTaskFor, checkTask, namedEntities, CANON_ORDER,
  walkedOf, scoreOf,
  type TaskAlert, type TaskAnswer,
} from '../src/lib/soc/training/practice-tasks'
import { practiceStepsFor, lensFor, INVESTIGATION_PLAYBOOK } from '../src/lib/soc/training/methodology'

const alert: TaskAlert = {
  id: 'ALR-TEST-1',
  title: 'Cleartext POST to amaz0n-secure.org',
  category: 'phishing',
  source: 'Darktrace · NDR',
  severity: 'High',
  username: 'j.tanaka',
  hostname: 'fin-ws-14',
  srcIP: '10.0.2.10',
  entities: [{ value: '185.156.73.54', type: 'ip' }],
  description: 'Repeated cleartext POSTs carrying credential-shaped form data.',
}

const plan = practiceStepsFor(alert)
const lens = lensFor(alert.category ?? '')

describe('v118 task builders', () => {
  test('every playbook step gets a task, one per kind contract', () => {
    const tasks = plan.map((s) => practiceTaskFor(alert, s, lens))
    expect(tasks).toHaveLength(7)
    expect(tasks.map((t) => t.stepId)).toEqual(INVESTIGATION_PLAYBOOK.map((s) => s.id))
    for (const t of tasks) {
      expect(t.prompt.length).toBeGreaterThan(20)
      expect(t.coachNote.length).toBeGreaterThan(20)
      if (t.kind === 'select' || t.kind === 'choice') {
        expect((t.options ?? []).length).toBeGreaterThanOrEqual(3)
        expect((t.options ?? []).filter((o) => o.truthy).length).toBeGreaterThanOrEqual(1)
        for (const o of t.options ?? []) expect(o.note.length).toBeGreaterThan(10)
      }
      if (t.kind === 'order') expect((t.orderItems ?? []).length).toBe(CANON_ORDER.length)
      if (t.kind === 'text') {
        expect((t.textMinWords ?? 0)).toBeGreaterThanOrEqual(5)
        expect((t.textKeywords ?? []).length).toBeGreaterThan(0)
      }
    }
  })

  test('the four interaction kinds are all present', () => {
    const kinds = new Set(plan.map((s) => practiceTaskFor(alert, s, lens).kind))
    expect(kinds.has('select')).toBe(true)
    expect(kinds.has('choice')).toBe(true)
    expect(kinds.has('order')).toBe(true)
    expect(kinds.has('text')).toBe(true)
  })

  test('deterministic: same alert → same shuffled presentation', () => {
    const a = plan.map((s) => practiceTaskFor(alert, s, lens))
    const b = plan.map((s) => practiceTaskFor(alert, s, lens))
    expect(a[0].options?.map((o) => o.id)).toEqual(b[0].options?.map((o) => o.id))
    expect(a[3].orderItems?.map((o) => o.id)).toEqual(b[3].orderItems?.map((o) => o.id))
    // …and a different alert reshuffles (seeded by id)
    const other = { ...alert, id: 'ALR-OTHER-9' }
    const c = plan.map((s) => practiceTaskFor(other, s, lens))
    const sameOrder = a[3].orderItems?.map((o) => o.id).join() === c[3].orderItems?.map((o) => o.id).join()
    expect(sameOrder).toBe(false)
  })

  test('step 1 options carry exactly the real entities as truthy', () => {
    const t = practiceTaskFor(alert, plan[0], lens)
    const truthy = (t.options ?? []).filter((o) => o.truthy).map((o) => o.label)
    for (const e of namedEntities(alert)) {
      expect(truthy.some((l) => l.includes(e.value))).toBe(true)
    }
    // distractors exist and are marked not-truthy
    expect((t.options ?? []).some((o) => !o.truthy)).toBe(true)
  })

  test('namedEntities dedupes and includes top-level user/host/ip', () => {
    const ents = namedEntities(alert)
    const values = ents.map((e) => e.value)
    expect(values).toContain('j.tanaka')
    expect(values).toContain('fin-ws-14')
    expect(values).toContain('10.0.2.10')
    expect(values).toContain('185.156.73.54')
    expect(new Set(values.map((v) => v.toLowerCase())).size).toBe(values.length)
  })

  test('step 6 is a single-choice task with one proportionate option', () => {
    const t = practiceTaskFor(alert, plan[5], lens)
    expect(t.kind).toBe('choice')
    expect((t.options ?? []).filter((o) => o.truthy)).toHaveLength(1)
  })
})

describe('v118 checker', () => {
  const steps = () => practiceStepsFor(alert)

  test('select: full hit passes, inventions are penalized', () => {
    const t = practiceTaskFor(alert, steps()[0], lens)
    const truthy = (t.options ?? []).filter((o) => o.truthy).map((o) => o.id)
    const perfect = checkTask(t, { picked: truthy })
    expect(perfect.passed).toBe(true)
    expect(perfect.score).toBe(1)
    const withFake = checkTask(t, { picked: [...truthy, (t.options ?? []).find((o) => !o.truthy)!.id] })
    expect(withFake.passed).toBe(false)
    expect(withFake.score).toBeLessThan(1)
    expect(withFake.wrong.length).toBe(1)
    const missed = checkTask(t, { picked: truthy.slice(1) })
    expect(missed.passed).toBe(false)
    expect(missed.missed.length).toBe(1)
  })

  test('choice: right option passes, wrong fails with the why shown', () => {
    const t = practiceTaskFor(alert, steps()[5], lens)
    const right = (t.options ?? []).find((o) => o.truthy)!.id
    expect(checkTask(t, { choice: right }).passed).toBe(true)
    const wrong = (t.options ?? []).find((o) => !o.truthy)!.id
    const res = checkTask(t, { choice: wrong })
    expect(res.passed).toBe(false)
    expect(res.missed.length).toBe(1)
  })

  test('order: canonical order passes, partial scores are fractional', () => {
    const t = practiceTaskFor(alert, steps()[3], lens)
    const canon = CANON_ORDER.map((o) => o.id)
    expect(checkTask(t, { order: canon }).passed).toBe(true)
    // swap the first two actions: 5 of 7 stay in place
    const swapped = [...canon]
    ;[swapped[0], swapped[1]] = [swapped[1], swapped[0]]
    const res = checkTask(t, { order: swapped })
    expect(res.passed).toBe(false)
    expect(res.score).toBeCloseTo(5 / 7, 5)
    // a full rotation puts nothing in place
    const rotated = [...canon.slice(1), canon[0]]
    expect(checkTask(t, { order: rotated }).score).toBe(0)
  })

  test('text: needs both length and a real entity', () => {
    const t = practiceTaskFor(alert, steps()[4], lens)
    const good = { text: 'The attacker harvested credentials from j.tanaka by POSTing login forms to a lookalike domain repeatedly tonight.' }
    expect(checkTask(t, good).passed).toBe(true)
    expect(checkTask(t, { text: 'short but names j.tanaka' }).passed).toBe(false)
    expect(checkTask(t, { text: 'a very long sentence with many words but no entity from this alert at all whatsoever' }).passed).toBe(false)
    expect(checkTask(t, { text: '' }).score).toBe(0)
  })

  test('empty answers never pass', () => {
    for (const s of steps()) {
      const t = practiceTaskFor(alert, s, lens)
      expect(checkTask(t, {}).passed).toBe(false)
    }
  })
})

describe('v118 progress shapes', () => {
  test('walkedOf / scoreOf read both storage generations', () => {
    expect(walkedOf(undefined)).toBe(0)
    expect(walkedOf(['read', 'enrich'])).toBe(2)
    expect(walkedOf({ steps: ['read'], score: 0.5, at: 1 })).toBe(1)
    expect(scoreOf(undefined)).toBeUndefined()
    expect(scoreOf(['read'])).toBeUndefined()
    expect(scoreOf({ steps: ['read'], score: 0.873, at: 1 })).toBe(87)
  })
})
