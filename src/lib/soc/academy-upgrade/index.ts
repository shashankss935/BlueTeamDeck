// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade aggregator (v56)
// Merges the per-track upgrade payloads into the curriculum:
//   • currency blocks append as the closing section of each lesson
//   • new lessons append to the track (enrichment is optional for
//     them — enrichTrack skips lessons without an authored overlay)
//   • quizzes feed the server-side banks; modules feed the navigator
// This file must NOT import the curriculum barrel or academy-modules
// (they import FROM here — importing back would be a cycle).
//
// U3 (v211.2): this barrel is CLIENT-REACHABLE (academy-curriculum
// imports applyUpgrades from here), so it must stay ANSWER-FREE —
// the upgrade quizzes (answer indices + explanations) live in
// ./quizzes (server-only, imported exclusively by academy-quiz-bank).
// tests/upgrade-quiz-bundle-leak-u3.test.ts scans the client bundle
// for those strings and fails the suite if they ever come back.
// ============================================================
import type { AcademyTrack } from '../academy-types'
import { SOC101_UPGRADE } from './soc-101'
import { SOC201_UPGRADE } from './soc-201'
import { SOC301_UPGRADE } from './soc-301'
import { NET401_UPGRADE } from './net-401'
import { CLOUD401_UPGRADE } from './cloud-401'
import { DET401_UPGRADE } from './det-401'
import { CTI401_UPGRADE } from './cti-401'
import type { TrackUpgrade, UpgradeModule } from './types'

export const UPGRADES: TrackUpgrade[] = [
  SOC101_UPGRADE, SOC201_UPGRADE, SOC301_UPGRADE,
  NET401_UPGRADE, CLOUD401_UPGRADE, DET401_UPGRADE, CTI401_UPGRADE,
]

/**
 * Splice every upgrade into its track. Throws loudly on a currency
 * block for an unknown lesson id (typo guard, same philosophy as
 * enrichTrack) and on duplicate lesson ids anywhere in the payload.
 */
export function applyUpgrades(tracks: AcademyTrack[]): AcademyTrack[] {
  const seenNew = new Set<string>()
  for (const up of UPGRADES) {
    for (const nl of up.newLessons) {
      if (seenNew.has(nl.id)) throw new Error(`applyUpgrades: duplicate new lesson id ${nl.id}`)
      seenNew.add(nl.id)
    }
  }
  return tracks.map((t) => {
    const up = UPGRADES.find((u) => u.trackCode === t.code)
    if (!up) throw new Error(`applyUpgrades: no authored upgrade for track ${t.code}`)
    const known = new Set(t.lessons.map((l) => l.id))
    for (const nl of up.newLessons) {
      if (known.has(nl.id)) throw new Error(`applyUpgrades(${t.code}): new lesson id collides with an existing lesson: ${nl.id}`)
    }
    const lessons = t.lessons.map((l) => {
      const c = up.currency[l.id]
      if (!c) throw new Error(`applyUpgrades(${t.code}): currency upgrade missing for lesson ${l.id}`)
      if (!c.h || !c.md) throw new Error(`applyUpgrades(${t.code}): empty currency block for ${l.id}`)
      return { ...l, sections: [...l.sections, { h: c.h, md: c.md }] }
    })
    const unknown = Object.keys(up.currency).filter((id) => !known.has(id))
    if (unknown.length) throw new Error(`applyUpgrades(${t.code}): currency blocks reference unknown lesson ids: ${unknown.join(', ')}`)
    return { ...t, lessons: [...lessons, ...up.newLessons] }
  })
}

/** The new navigator modules, keyed by track code — consumed by academy-modules. */
export const UPGRADE_MODULES: Record<string, UpgradeModule> = Object.fromEntries(
  UPGRADES.map((u) => [u.trackCode, u.newModule]),
)

/** Every web source the upgrade content was researched from. */
export const UPGRADE_SOURCES: string[] = UPGRADES.flatMap((u) => u.sources)
