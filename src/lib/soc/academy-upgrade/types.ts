// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade contract (v56)
//
// The upgrade layer that keeps the Academy CURRENT: per-track
// data modules author (a) one researched "2026 reality check"
// section for every existing lesson, (b) brand-new lessons for
// topics that emerged after the core curriculum was written,
// with server-side knowledge checks, (c) the closing module that
// slots those lessons into the navigator, and (d) the real web
// sources the content was researched from.
//
// Contract rules (enforced by applyUpgrades + tests):
//   • `currency` must cover EVERY existing lesson id of the
//     track — a missing or unknown id throws loudly.
//   • `newLessons` ids must be globally unique (`<prefix>u-NN`).
//   • every new lesson needs 5 KC questions and the new module
//     needs its module-assessment quiz — authored in ./quizzes/
//     (server-only since U3; never inside this client-reachable
//     payload type).
//   • `sources` are REAL urls the author actually opened —
//     fabricated references are worse than none.
// ============================================================
import type { TrackLesson } from '../academy-types'
import type { TrainingSelection } from '../training/types'

/** One researched currency block appended to an existing lesson's sections. */
export interface UpgradeCurrencyBlock {
  h: string
  md: string
}

/** Structurally identical to AcademyModule (kept local to avoid an import cycle). */
export interface UpgradeModule {
  /** also the module-assessment (rewind-quiz) id, e.g. 'soc101-m15' */
  id: string
  title: string
  blurb: string
  lessonIds: string[]
  /** hands-on lab preset — launches the Training Lab with this selection */
  lab: TrainingSelection
  labTitle: string
  /** v93: skill milestone label (derived at merge when absent) */
  milestone?: string
}

/** The per-track upgrade payload authored by the research agents. */
export interface TrackUpgrade {
  /** e.g. 'SOC-101' — must match an AcademyTrack.code */
  trackCode: string
  /** one block per EXISTING lesson id of this track (all of them, no exceptions) */
  currency: Record<string, UpgradeCurrencyBlock>
  /** 2 new full lessons (core fields; enrichment is not required) */
  newLessons: TrackLesson[]
  // U3 (v211.2): newQuiz/newRewind moved OUT of the client-reachable
  // payload into ./quizzes/<track>.ts (server-only). Keeping answer
  // data here shipped every answer key in the client JS bundle.
  /** the closing module that slots the new lessons into the navigator */
  newModule: UpgradeModule
  /** real sources opened during research — https urls */
  sources: string[]
}
