// v106 The 3 Core Skills framework tests:
//   • the mapping is TOTAL — every module in the (upgrade-completed)
//     catalogue has a pillar decision, every lesson lands in exactly one
//     pillar, and the three pillars add up to the full 175-lesson count
//   • pillar content is sane (each pillar non-empty; pillar 1 includes the
//     absolute-beginner M0 module; pillar 2 includes the SIEM craft modules)
//   • progress math: read/KC-complete counting and percentages
//   • START_HERE_LESSON exists in pillar 1
// A new module added without a pillar decision fails these tests — the
// framework can never silently drift out of coverage.
import { describe, test, expect } from 'bun:test'
import { ACADEMY_MODULES } from '../src/lib/soc/academy-modules'
import { ACADEMY_TRACKS, TOTAL_LESSONS } from '../src/lib/soc/academy-curriculum'
import {
  PILLARS, lessonsByPillar, pillarProgress,
  START_HERE_LESSON, PILLAR_ADVICE,
} from '../src/lib/soc/academy-pillars'
import { lessonKcKey } from '../src/lib/soc/academy-quiz-types'

describe('v106 pillar mapping is total and disjoint', () => {
  test('pillar lesson counts add up to the full catalogue (175)', () => {
    const groups = lessonsByPillar()
    const mapped = Object.values(groups).reduce((s, ids) => s + ids.length, 0)
    expect(mapped).toBe(TOTAL_LESSONS)
  })

  test('no lesson appears in two pillars', () => {
    const groups = lessonsByPillar()
    const seen = new Set<string>()
    for (const ids of Object.values(groups)) {
      for (const id of ids) {
        expect(seen.has(id), `lesson ${id} mapped twice`).toBeFalse()
        seen.add(id)
      }
    }
    expect(seen.size).toBe(TOTAL_LESSONS)
  })

  test('every catalogue lesson id is covered (no orphan)', () => {
    const groups = lessonsByPillar()
    const mapped = new Set(Object.values(groups).flat())
    for (const t of ACADEMY_TRACKS) {
      for (const l of t.lessons) {
        expect(mapped.has(l.id), `lesson ${l.id} (${t.code}) has no pillar`).toBeTrue()
      }
    }
  })

  test('each pillar is non-empty and sane', () => {
    const groups = lessonsByPillar()
    expect(groups['it-fundamentals'].length).toBeGreaterThan(10)
    expect(groups['log-analysis'].length).toBeGreaterThan(10)
    expect(groups['alert-investigation'].length).toBeGreaterThan(50)
    // the absolute-beginner on-ramp is pillar 1
    expect(groups['it-fundamentals']).toContain('m0-01')
    // SIEM craft is pillar 2
    expect(groups['log-analysis']).toContain('l1-07') // SOC-101 M4 lesson
  })

  test('upgrade (2026) modules are included', () => {
    const groups = lessonsByPillar()
    // soc101-m15 (The 2026 Threat Landscape) lessons land in pillar 3
    const soc101m15 = ACADEMY_MODULES['SOC-101'].modules.find((m) => m.id === 'soc101-m15')
    expect(soc101m15).toBeDefined()
    for (const id of soc101m15!.lessonIds) {
      expect(groups['alert-investigation']).toContain(id)
    }
  })

  test('pillar metadata is complete', () => {
    expect(PILLARS.length).toBe(3)
    for (const p of PILLARS) {
      expect(p.title.length).toBeGreaterThan(3)
      expect(p.skills.length).toBeGreaterThanOrEqual(4)
      expect(p.why.length).toBeGreaterThan(40)
    }
    expect(PILLAR_ADVICE.length).toBeGreaterThan(30)
  })

  test('START_HERE_LESSON exists and is pillar-1', () => {
    const groups = lessonsByPillar()
    expect(groups['it-fundamentals']).toContain(START_HERE_LESSON)
  })
})

describe('v106 pillar progress math', () => {
  const empty = { lessonsDone: [], quizScores: {} }

  test('empty progress → 0% everywhere', () => {
    const pp = pillarProgress(empty)
    expect(pp.length).toBe(3)
    for (const p of pp) {
      expect(p.read).toBe(0)
      expect(p.complete).toBe(0)
      expect(p.pct).toBe(0)
      expect(p.total).toBeGreaterThan(0)
    }
  })

  test('read-only lessons count as read but not complete', () => {
    const groups = lessonsByPillar()
    const some = groups['it-fundamentals'].slice(0, 3)
    const pp = pillarProgress({ lessonsDone: some, quizScores: {} })
    const p1 = pp[0]
    expect(p1.read).toBe(3)
    expect(p1.complete).toBe(0)
    expect(p1.pct).toBe(0)
  })

  test('read + KC passed → complete and pct rises', () => {
    const groups = lessonsByPillar()
    const ids = groups['it-fundamentals']
    const scores: Record<string, number> = {}
    for (const id of ids.slice(0, 4)) scores[lessonKcKey(id)] = 5
    const pp = pillarProgress({ lessonsDone: ids.slice(0, 4), quizScores: scores })
    expect(pp[0].complete).toBe(4)
    expect(pp[0].pct).toBe(Math.round((4 / ids.length) * 100))
  })

  test('KC passed without reading does not count (platform contract)', () => {
    const groups = lessonsByPillar()
    const ids = groups['log-analysis']
    const scores: Record<string, number> = {}
    for (const id of ids.slice(0, 5)) scores[lessonKcKey(id)] = 5
    const pp = pillarProgress({ lessonsDone: [], quizScores: scores })
    expect(pp[1].read).toBe(0)
    expect(pp[1].complete).toBe(0)
  })
})
