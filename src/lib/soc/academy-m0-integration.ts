// ============================================================
// BlueTeamDeck SOC Simulator — Academy M0 integration (2026 curriculum
// upgrade, v93). One canonical M0 shared across the Academy:
//   • SOC-101 prepends the eight lessons (curriculum-l1 splice)
//   • soc101-m0 module entry added at the head of SOC-101's
//     module list in academy-modules.ts
//   • M0_QUIZZES merged into the server-side quiz bank
//   • Specialist tracks REFERENCE M0 lessons as recommended
//     revision through their module briefs (no duplicates)
// Insertion uses the same anchored-splice contract as Academy
// 4.0: ids are never renumbered, progress keys stay valid.
// ============================================================

import type { AcademyTrack, TrackLesson } from './academy-types'
import { M0_LESSONS } from './academy-m0'

/** Prepend M0 to a track's lesson list (used for SOC-101 only). */
export function withM0(track: AcademyTrack): AcademyTrack {
  return { ...track, lessons: [...M0_LESSONS, ...track.lessons] }
}

/** The M0 lesson ids, for module/prereq wiring elsewhere. */
export const M0_LESSON_IDS: string[] = M0_LESSONS.map((l) => l.id)
