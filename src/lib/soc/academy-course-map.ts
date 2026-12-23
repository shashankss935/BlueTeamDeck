// ============================================================
// BlueTeamDeck SOC Simulator — v179 Course Map model.
//
// The seven courses' teaching structure already exists as
// AcademyModule groups (id, title, blurb, lessonIds, lab,
// labTitle, milestone) in academy-modules.ts — every lesson of
// every course belongs to exactly one module, and modules follow
// the track lesson order (verified by scripts/audit-course-map-
// coverage.ts). This file reshapes that structure into the
// chapter-by-chapter "Course Map" the learner asked for:
//
//   01 · Chapter title                     0/N
//     1  Lesson  title
//     2  Lesson  title
//        Lab     lab title            ← the module's hands-on lab
//
// Each chapter entry is typed Lesson or Lab, numbered per
// chapter, and carries done/current flags from the same
// progress keys the rest of the Academy reads. The map is
// DERIVED — never hand-maintained — so it can never drift from
// the curriculum barrel.
// ============================================================

import type { AcademyTrack } from './academy-types'
import type { AcademyModule, TrackExtras } from './academy-modules'

export type MapEntryKind = 'lesson' | 'lab'

/** One numbered row of a chapter in the Course Map. */
export interface MapEntry {
  /** row number within the chapter (1-based, lesson rows only share the count) */
  n: number
  kind: MapEntryKind
  /** lesson id (lesson rows) or the module id (lab rows, used as row key suffix) */
  id: string
  title: string
  /** reading minutes for lesson rows (labs carry no read time) */
  mins?: number
  /** resolved from the server-backed progress store by the caller */
  done: boolean
  current?: boolean
}

/** One chapter (an AcademyModule) with its numbered Lesson/Lab rows. */
export interface CourseChapter {
  /** chapter position, 1-based (same as the module's) */
  n: number
  id: string
  title: string
  blurb?: string
  /** the skill milestone this chapter earns (navigator badge text) */
  milestone?: string
  entries: MapEntry[]
  /** how many of the chapter's lessons are read */
  doneCount: number
  /** total lessons in the chapter (labs excluded — reading progress) */
  total: number
}

export interface CourseMapData {
  track: AcademyTrack
  chapters: CourseChapter[]
  /** chapters fully read (all lessons done) */
  chaptersDone: number
  totalChapters: number
  /** every lesson of every chapter, in order — flat for prev/next math */
  lessonCount: number
  lessonsDone: number
}

/**
 * Build the Course Map for one track from its module structure.
 * `done` is the list of read lesson ids; `currentLessonId` marks the row
 * the studio is on (render-time accent). `scores` resolves Lab rows: a
 * chapter's hands-on lab shows its pass state from the `lab:<modId>`
 * score the Training Lab writes (≥70 = passed), so the map reflects
 * every part of the chapter, reading AND practice.
 */
export function buildCourseMap(
  track: AcademyTrack,
  extras: TrackExtras | undefined,
  done: string[],
  currentLessonId?: string,
  scores?: Record<string, number>,
): CourseMapData {
  const chapters: CourseChapter[] = (extras?.modules ?? []).map((mod: AcademyModule, i) => {
    const lessons = mod.lessonIds
      .map((id) => track.lessons.find((l) => l.id === id))
      .filter((l): l is AcademyTrack['lessons'][number] => Boolean(l))
    const entries: MapEntry[] = lessons.map((l, li) => ({
      n: li + 1,
      kind: 'lesson' as const,
      id: l.id,
      title: l.title,
      mins: l.mins,
      done: done.includes(l.id),
      current: currentLessonId === l.id,
    }))
    // the chapter's hands-on lab closes it (like the example map: every
    // chapter ends with its Lab row) — v182: done reflects the lab score
    entries.push({
      n: lessons.length + 1,
      kind: 'lab' as const,
      id: mod.id,
      title: mod.labTitle,
      done: scores ? (scores[`lab:${mod.id}`] ?? 0) >= 70 : false,
    })
    const doneCount = lessons.filter((l) => done.includes(l.id)).length
    return {
      n: i + 1,
      id: mod.id,
      title: mod.title,
      blurb: mod.blurb,
      milestone: mod.milestone,
      entries,
      doneCount,
      total: lessons.length,
    }
  })
  const lessonsDone = track.lessons.filter((l) => done.includes(l.id)).length
  const chaptersDone = chapters.filter((c) => c.total > 0 && c.doneCount === c.total).length
  return {
    track,
    chapters,
    chaptersDone,
    totalChapters: chapters.length,
    lessonCount: track.lessons.length,
    lessonsDone,
  }
}
