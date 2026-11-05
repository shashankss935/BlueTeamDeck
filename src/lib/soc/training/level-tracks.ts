// ============================================================
// CyberRange SOC — Training Lab / Level Tracks (v1)
//
// The level ladder: every operational module gets THREE tracks —
// L1 (follow the steps, one by one, zero assumptions), L2 (work
// a real case with judgment), L3 (own the outcome like the tier
// that runs the module). Each track is a shift story: you are on
// the console, this happens, walk the steps in order — every
// step names WHAT to do, WHAT you should observe, and the PASS
// criterion that says you are done with it.
//
// Pure data + localStorage progress (same store as the module
// lessons) — deep-links use the real view ids so every step can
// drop the learner straight into the live tool.
// ============================================================

import type { LessonViewId } from './module-lessons'
import { L1_TRACKS } from './level-tracks-l1'
import { L2_TRACKS } from './level-tracks-l2'
import { L3_TRACKS } from './level-tracks-l3'

/* ---------------- types ---------------- */

export type TrackLevel = 'L1' | 'L2' | 'L3'

export interface TrackStep {
  /** Short imperative title — what this step IS. */
  title: string
  /** The concrete action, one sentence, imperative voice. */
  action: string
  /** What you should see when you do it — and what it means. */
  observe: string
  /** The exit criterion — done when… */
  pass: string
  /** Optional module to open for this step. */
  linkTo?: LessonViewId
}

export interface ModuleTrack {
  id: string                  // `${lessonId}-l1|l2|l3`
  level: TrackLevel
  lessonId: string            // the module lesson this track belongs to
  view: LessonViewId          // the live module the track runs in
  name: string                // module name
  title: string               // track title — the shift story name
  /** The scenario framing: you are on shift and… */
  shift: string
  /** What walking all steps proves you can do. */
  goal: string
  steps: TrackStep[]
}

/* ---------------- level ladder ---------------- */

export interface TrackLevelSpec {
  id: TrackLevel
  name: string
  tier: string
  tagline: string
  desc: string
  stepXp: number        // XP per completed step
  bonusXp: number       // one-time bonus for finishing the whole track
}

export const TRACK_LEVELS: TrackLevelSpec[] = [
  {
    id: 'L1', name: 'L1', tier: 'Tier 1 · Follow the steps',
    tagline: 'Guided, one step at a time — zero knowledge assumed',
    desc: 'Every click is spelled out: open the module, do ONE thing, see what it shows, tick it off, move to the next. Finish a track and the module holds no surprises for you anymore.',
    stepXp: 5, bonusXp: 25,
  },
  {
    id: 'L2', name: 'L2', tier: 'Tier 2 · Work the case',
    tagline: 'Correlate, judge, and act with the clock running',
    desc: 'The hand-holding stops: you get a scenario and the ORDER of the work, but the judgment calls — what proves what, what to do next — are yours. This is daily Tier-2 work.',
    stepXp: 8, bonusXp: 40,
  },
  {
    id: 'L3', name: 'L3', tier: 'Tier 3 · Own the outcome',
    tagline: 'Proactive, adversarial, program-level',
    desc: 'Hypotheses instead of tickets, trade-offs instead of steps, program impact instead of a single verdict. Finish these and you are not working IN the module — you are running it.',
    stepXp: 12, bonusXp: 60,
  },
]

export function trackLevelSpec(level: TrackLevel): TrackLevelSpec {
  return TRACK_LEVELS.find((l) => l.id === level) ?? TRACK_LEVELS[0]
}

/* ---------------- catalog ---------------- */

export const MODULE_TRACKS: ModuleTrack[] = [...L1_TRACKS, ...L2_TRACKS, ...L3_TRACKS]

/** All tracks of one level, in module order. */
export function tracksForLevel(level: TrackLevel): ModuleTrack[] {
  return MODULE_TRACKS.filter((t) => t.level === level)
}

export function trackById(id: string): ModuleTrack | undefined {
  return MODULE_TRACKS.find((t) => t.id === id)
}

/** The next level's track for the same module (L1 → L2 → L3). */
export function nextTrack(t: ModuleTrack): ModuleTrack | undefined {
  const order: TrackLevel[] = ['L1', 'L2', 'L3']
  const next = order[order.indexOf(t.level) + 1]
  return next ? MODULE_TRACKS.find((x) => x.lessonId === t.lessonId && x.level === next) : undefined
}

export function totalTrackStepCount(): number {
  return MODULE_TRACKS.reduce((n, t) => n + t.steps.length, 0)
}
