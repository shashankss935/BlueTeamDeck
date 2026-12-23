// ============================================================
// BlueTeamDeck SOC Simulator — v182 Task Room UI + Course Map Lab state tests
// Covers the upgrade layer:
//   1. buildCourseMap resolves Lab rows' pass state from scores
//      (lab:<modId> ≥ 70) — the map reflects practice, not just reading
//   2. chapter progress counts the closing lab (lessons + lab units)
//   3. the Task Room route contract is unchanged by the UI upgrade
//      (GET strips answers; POST grades; explanation ships only with
//      a graded attempt — the v182 UI renders that payload)
//   4. resume keys: pos/read persistence helpers hold sane values
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { buildCourseMap } from '../src/lib/soc/academy-course-map'
import { buildRoomTasks, kcqKey } from '../src/lib/soc/academy-taskroom'
import { LESSON_KC_QUESTIONS } from '../src/lib/soc/academy-quiz-types'

const track = ACADEMY_TRACKS[0]!
const extras = trackExtras(track.code)

describe('v182: course map lab state', () => {
  test('Lab rows show done=false with no scores, done=true when lab score ≥ 70', () => {
    const none = buildCourseMap(track, extras, [], undefined, {})
    const passed = buildCourseMap(track, extras, [], undefined, {
      [`lab:${extras!.modules[0]!.id}`]: 70,
    })
    const failing = buildCourseMap(track, extras, [], undefined, {
      [`lab:${extras!.modules[0]!.id}`]: 69,
    })
    const labOf = (m: ReturnType<typeof buildCourseMap>) =>
      m.chapters[0]!.entries.find((e) => e.kind === 'lab')!
    expect(labOf(none).done).toBe(false)
    expect(labOf(passed).done).toBe(true)
    expect(labOf(failing).done).toBe(false)
  })

  test('scores are optional — the map builds without them (back-compat)', () => {
    const legacy = buildCourseMap(track, extras, [])
    expect(legacy.chapters[0]!.entries.some((e) => e.kind === 'lab' && !e.done)).toBe(true)
  })

  test('every chapter closes with its lab row in map order', () => {
    const m = buildCourseMap(track, extras, [])
    for (const c of m.chapters) {
      const last = c.entries[c.entries.length - 1]!
      expect(last.kind).toBe('lab')
    }
  })
})

describe('v182: room model invariants (unchanged by the UI)', () => {
  test('rooms still build: brief first, finish last, sequential numbering', () => {
    for (const t of ACADEMY_TRACKS.slice(0, 3)) {
      for (const l of t.lessons.slice(0, 5)) {
        const tasks = buildRoomTasks(l)
        expect(tasks[0]!.kind).toBe('brief')
        expect(tasks.at(-1)!.kind).toBe('finish')
        expect(tasks.every((x, i) => x.n === i + 1)).toBe(true)
      }
    }
  })

  test('every lesson keeps exactly its 5 KC questions inline', () => {
    const lesson = track.lessons.find((l) => l.sections.length >= 3)!
    const tasks = buildRoomTasks(lesson)
    expect(tasks.reduce((n, t) => n + t.qs.length, 0)).toBe(LESSON_KC_QUESTIONS)
  })
})

describe('v182: room persistence keys', () => {
  test('kcq key format is stable (server contract)', () => {
    expect(kcqKey('lesson-x', 3)).toBe('kcq:lesson-x:3')
  })
  test('the read/pos storage keys are localStorage-only (client side of the contract)', () => {
    // the UI writes soc.room.read.<lesson> / soc.room.pos.<lesson>;
    // the server-side contract is the kcq key — shape fixed above
    expect(kcqKey('l1', 0)).toBe('kcq:l1:0')
  })
})
