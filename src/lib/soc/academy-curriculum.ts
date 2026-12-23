// ============================================================
// CyberRange SOC — Academy curriculum barrel
// 3 career tracks (L1 Foundations → L2 Investigation → L3 Hunting)
// + 4 specialist electives (NET-401 Networking, CLOUD-401 Cloud &
// Identity, DET-401 Detection Engineering, CTI-401 Threat Intel).
// No per-lesson quizzes, no per-track exams — the certification
// exams live in academy-exams.ts (incl. the 40-question specialist
// assessments for NET/CLOUD/DET/CTI)
// ============================================================
import type { AcademyTrack } from './academy-types'
import { L1_TRACK } from './academy-curriculum-l1'
import { L2_TRACK } from './academy-curriculum-l2'
import { L3_TRACK } from './academy-curriculum-l3'
import { NET_TRACK } from './academy-curriculum-net'
import { CLOUD_TRACK } from './academy-curriculum-cloud'
import { DET_TRACK } from './academy-curriculum-det'
import { CTI_TRACK } from './academy-curriculum-cti'
import { enrichAll } from './academy-enrich'
import { attachLessonGlossary } from './academy-glossary-terms'
import { applyUpgrades } from './academy-upgrade'

// Academy 5.0: the enrichment overlay (intro, prereqs, baseline,
// evidence artifacts, interview prep, references, summary) is merged
// here — the app and the PDF export read the SAME enriched tracks.
// v56: the 2026 currency upgrade (web-researched reality-check sections
// on every lesson + new gap lessons) is spliced on top of that.
export const ACADEMY_TRACKS: AcademyTrack[] = (() => {
  // v152: attach per-lesson glossary metadata in place (idempotent) on the
  // enriched tracks — one source of truth for lesson-studio + decorators.
  const enriched = enrichAll([L1_TRACK, L2_TRACK, L3_TRACK, NET_TRACK, CLOUD_TRACK, DET_TRACK, CTI_TRACK])
  for (const t of enriched) attachLessonGlossary(t.lessons)
  return applyUpgrades(enriched)
})()

export const TOTAL_LESSONS = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)

export const TOTAL_MINUTES = ACADEMY_TRACKS.reduce(
  (s, t) => s + t.lessons.reduce((n, l) => n + l.mins, 0),
  0,
)

export function trackByCode(code: string): AcademyTrack | undefined {
  return ACADEMY_TRACKS.find((t) => t.code === code)
}
