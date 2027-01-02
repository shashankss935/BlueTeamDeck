// ============================================================
// v56 — Academy 2026 currency upgrade regression tests.
// Pins the invariants of the upgrade layer (academy-upgrade/):
//   1. every pre-existing lesson carries the researched
//      '2026 reality check' currency section (161 blocks)
//   2. 14 new gap lessons exist, fully structured
//   3. every new lesson has a 5-question server-side KC bank
//      and the new module has a 5-question rewind assessment
//   4. module slots cover every lesson again (166/166)
//   5. upgrade modules registered under collision-free ids
//   6. every source is a real https url, unique per track
//   7. no enrichment fields leaked onto new lessons
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { lessonQuiz, rewindQuiz } from '../src/lib/soc/academy-quiz-bank'
import { UPGRADES } from '../src/lib/soc/academy-upgrade'

const newIds = UPGRADES.flatMap((u) => u.newLessons.map((l) => l.id))
const baseCount = 161 // the v55 lesson inventory + the v134 DET bridge

describe('v56: academy currency upgrade — coverage', () => {
  test('TOTAL_LESSONS is 214 (161 base incl. M0 on-ramp + the DET bridge + 14 upgrade + 31 depth + 8 wired ghost lessons)', () => {
    expect(TOTAL_LESSONS).toBe(baseCount + 14 + 39)
  })

  test('every pre-existing lesson carries a substantive "2026 reality check" section', () => {
    for (const t of ACADEMY_TRACKS) {
      for (const l of t.lessons.filter((x) => !newIds.includes(x.id) && !/^d(101|201|301|cloud|net|cti|det)-/.test(x.id))) {
        const last = l.sections[l.sections.length - 1]
        expect(last.h).toBe('2026 reality check')
        expect(last.md.length).toBeGreaterThanOrEqual(400)
      }
    }
  })

  test('currency payload covers exactly 161 lessons', () => {
    const total = UPGRADES.reduce((n, u) => n + Object.keys(u.currency).length, 0)
    expect(total).toBe(baseCount)
  })
})

describe('v56: upgrade lesson structure', () => {
  test('14 new lessons, ids globally unique, no collision with v55 ids', () => {
    const all = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id))
    expect(all.length).toBe(baseCount + 14 + 39)
    expect(new Set(all).size).toBe(all.length)
    expect(new Set(newIds).size).toBe(14)
    for (const id of newIds) expect(id).toMatch(/u-\d\d$/)
  })

  test('each new lesson is fully structured (sections, objectives, worked, practice, takeaway, killChain)', () => {
    for (const u of UPGRADES) {
      for (const l of u.newLessons) {
        expect(l.sections.length).toBeGreaterThanOrEqual(4)
        expect(l.objectives.length).toBeGreaterThanOrEqual(3)
        expect(l.tips.length).toBeGreaterThanOrEqual(4)
        expect(l.worked?.steps.length ?? 0).toBeGreaterThanOrEqual(5)
        expect(l.practice?.guided).toBeTruthy()
        expect(l.practice?.challenge).toBeTruthy()
        expect(l.takeaway?.length ?? 0).toBeGreaterThanOrEqual(200)
        expect(l.killChain?.length ?? 0).toBeGreaterThanOrEqual(1)
        expect(l.mins).toBeGreaterThanOrEqual(10)
        expect(l.mins).toBeLessThanOrEqual(25)
      }
    }
  })

  test('new lessons carry no enrichment fields (enrichment overlay owns those)', () => {
    for (const u of UPGRADES) {
      for (const l of u.newLessons) {
        expect(l.intro).toBeUndefined()
        expect(l.baseline).toBeUndefined()
        expect(l.evidence).toBeUndefined()
        expect(l.refs).toBeUndefined()
        expect(l.summary).toBeUndefined()
      }
    }
  })
})

describe('v56: quiz banks and module registration', () => {
  test('lessonQuiz returns 5 valid questions for every new lesson', () => {
    for (const u of UPGRADES) {
      for (const l of u.newLessons) {
        const q = lessonQuiz(l.id)
        expect(q).toBeDefined()
        expect(q!.questions.length).toBe(5)
        for (const qu of q!.questions) {
          expect(qu.options.length).toBe(4)
          expect(qu.answer).toBeGreaterThanOrEqual(0)
          expect(qu.answer).toBeLessThanOrEqual(3)
          expect(qu.explain.length).toBeGreaterThan(0)
        }
      }
    }
  })

  test('each upgrade module has a 5-question rewind assessment and a collision-free id', () => {
    const known = new Set(['soc101-m14', 'soc201-m16', 'soc301-m14', 'net401-m14', 'cloud401-m9', 'det401-m8', 'cti401-m8'])
    for (const u of UPGRADES) {
      expect(known.has(u.newModule.id)).toBe(false) // the collisions that motivated m15/m17/m10
      expect(u.newModule.lessonIds).toEqual(u.newLessons.map((l) => l.id))
      const rw = rewindQuiz(u.newModule.id)
      expect(rw).toBeDefined()
      expect(rw!.questions.length).toBe(5)
    }
  })

  test('module slots cover every lesson again (the v55 invariant, now at 166)', () => {
    for (const t of ACADEMY_TRACKS) {
      const slots = new Set((trackExtras(t.code)?.modules ?? []).flatMap((m) => m.lessonIds))
      const missing = t.lessons.filter((l) => !slots.has(l.id))
      expect(missing.map((l) => l.id)).toEqual([])
    }
  })

  test('modules follow the canonical topical sequence in each track', async () => {
    // 2027-01-02: depth modules moved into topical sequence (no
    // longer appended after the upgrade module); the invariant is
    // now module order == MODULE_ORDER and flattened module order
    // == lesson order.
    const { MODULE_ORDER } = await import('../src/lib/soc/academy-lesson-sequence')
    for (const t of ACADEMY_TRACKS) {
      const mods = trackExtras(t.code)?.modules ?? []
      const upgradeId = UPGRADES.find((u) => u.trackCode === t.code)!.newModule.id
      expect(mods.some((m) => m.id === upgradeId)).toBe(true)
      expect(mods.map((m) => m.id)).toEqual(MODULE_ORDER[t.code])
      expect(mods.flatMap((m) => m.lessonIds)).toEqual(t.lessons.map((l) => l.id))
    }
  })
})

describe('v56: research provenance', () => {
  test('every source is https and unique within its track; ≥8 sources per track', () => {
    for (const u of UPGRADES) {
      expect(u.sources.length).toBeGreaterThanOrEqual(8)
      for (const s of u.sources) expect(s.startsWith('https://')).toBe(true)
      expect(new Set(u.sources).size).toBe(u.sources.length)
    }
  })

  test('currency md carries researched specifics (no placeholder text)', () => {
    for (const u of UPGRADES) {
      for (const [id, c] of Object.entries(u.currency)) {
        expect(c.md).not.toMatch(/TODO|lorem|XXX|待补充/)
        expect(c.md.length).toBeLessThanOrEqual(900)
        void id
      }
    }
  })
})
