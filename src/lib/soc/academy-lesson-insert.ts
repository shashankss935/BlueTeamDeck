// ============================================================
// CyberRange SOC — Academy 4.0 lesson insertion helper
//
// The course expansions (Academy 4.0) add new lessons at
// pedagogically correct positions inside the existing reading
// order. Existing lesson ids are NEVER renumbered (progress,
// quiz scores and module mappings are keyed by id), so each
// expansion file declares insertion blocks: "after lesson X,
// splice these new lessons". The audit script enforces that
// module lesson order still matches the final track order.
// ============================================================

import type { TrackLesson } from './academy-types'

/** Insert the given lessons directly after the anchor lesson id. */
export interface LessonInsertion {
  /** lesson id in the base (or already-expanded) array to insert after */
  after: string
  lessons: TrackLesson[]
}

/**
 * Apply insertion blocks in order. Each block anchors on a lesson id that
 * exists in the array — including lessons inserted by an earlier block, so
 * chained insertions ("after the one I just added") work. Throws loudly on
 * an unknown anchor so a typo can never silently reorder a course.
 */
export function insertLessons(base: TrackLesson[], insertions: LessonInsertion[]): TrackLesson[] {
  const out = [...base]
  for (const ins of insertions) {
    // v134: the __head__ anchor inserts BEFORE the first lesson — used by
    // the DET-401 bridge so the bridge leads the course.
    if (ins.after === '__head__') {
      out.unshift(...ins.lessons)
      continue
    }
    const i = out.findIndex((l) => l.id === ins.after)
    if (i === -1) throw new Error(`insertLessons: anchor lesson "${ins.after}" not found`)
    out.splice(i + 1, 0, ...ins.lessons)
  }
  return out
}
