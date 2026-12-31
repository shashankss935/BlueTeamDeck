// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment overlay
//
// The curriculum redesign adds seven dimensions to every lesson
// (practical intro, prerequisite chain, normal-vs-suspicious
// baseline, evidence artifacts, interview prep, references,
// structured summary) WITHOUT rewriting the existing course
// source: the enrichment lives in per-track overlay files
// (academy-enrich-<track>.ts) and is merged here, exactly like
// insertLessons() splices expansion lessons.
//
// Guarantees:
//   • Existing lesson ids, content, quiz banks and progress
//     keys are untouched — enrichment only adds optional fields.
//   • An enrichment for an unknown lesson id throws loudly, so
//     a renamed id can never silently drop content.
//   • The enriched tracks are the single source of truth for
//     the app AND the PDF export (extract-courses.ts reads the
//     same merged objects).
// ============================================================

import type {
  AcademyTrack, TrackLesson, BaselineRow, EvidenceArtifact, LessonRef, LessonSummary,
} from './academy-types'
import { L1_ENRICH } from './academy-enrich-l1'
import { L2_ENRICH } from './academy-enrich-l2'
import { L3_ENRICH } from './academy-enrich-l3'
import { NET_ENRICH } from './academy-enrich-net'
import { CLOUD_ENRICH } from './academy-enrich-cloud'
import { DET_ENRICH } from './academy-enrich-det'
import { CTI_ENRICH } from './academy-enrich-cti'
import { M0_ENRICH } from './academy-enrich-m0'
import {
  SOC101_WAVE_ENRICH, SOC201_WAVE_ENRICH, SOC301_WAVE_ENRICH,
  NET401_WAVE_ENRICH, CLOUD401_WAVE_ENRICH, DET401_WAVE_ENRICH, CTI401_WAVE_ENRICH,
} from './academy-enrich-wave'

/** The seven enrichment dimensions, authored per lesson. */
export interface LessonEnrichment {
  /** why this lesson exists: the on-shift problem it solves (2–4 sentences) */
  intro: string
  /** prerequisite lesson ids in this course, or short free-text pointers */
  prereqs?: string[]
  /** normal vs suspicious comparison rows — baseline thinking */
  baseline?: BaselineRow[]
  /** realistic synthetic evidence artifacts with field-by-field reading */
  evidence?: EvidenceArtifact[]
  /** interview preparation questions at the lesson's level */
  interview?: string[]
  /** authoritative references (RFCs, NIST, vendor documentation, research) */
  refs?: LessonRef[]
  /** structured summary and the connection to the next lesson */
  summary?: LessonSummary
}

/** lesson id → enrichment, applied to one track. */
export type TrackEnrichment = Record<string, LessonEnrichment>

export const TRACK_ENRICHMENTS: Record<string, TrackEnrichment> = {
  'SOC-101': L1_ENRICH,
  'SOC-201': L2_ENRICH,
  'SOC-301': L3_ENRICH,
  'NET-401': NET_ENRICH,
  'CLOUD-401': CLOUD_ENRICH,
  'DET-401': DET_ENRICH,
  'CTI-401': CTI_ENRICH,
}

/** Field names an enrichment may add — guarded so an overlay can never overwrite core content. */
const ENRICH_FIELDS = ['intro', 'prereqs', 'baseline', 'evidence', 'interview', 'refs', 'summary'] as const

/**
 * Merge a track's enrichment overlay onto its lessons. Throws on unknown
 * lesson ids (typo guard) and refuses to overwrite any non-enrichment field.
 */
export function enrichTrack(track: AcademyTrack, enrichment: TrackEnrichment): AcademyTrack {
  const lessons = track.lessons.map((l): TrackLesson => {
    const e = enrichment[l.id]
    if (!e) return l
    return { ...l, ...pickEnrichFields(e) }
  })

  const known = new Set(track.lessons.map((l) => l.id))
  const unknown = Object.keys(enrichment).filter((id) => !known.has(id))
  if (unknown.length) {
    throw new Error(`enrichTrack(${track.code}): enrichment references unknown lesson ids: ${unknown.join(', ')}`)
  }
  return { ...track, lessons }
}

function pickEnrichFields(e: LessonEnrichment): Partial<TrackLesson> {
  const src = e as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const f of ENRICH_FIELDS) {
    const v = src[f]
    if (v !== undefined) out[f] = v
  }
  return out as Partial<TrackLesson>
}

export const LATE_ENRICHMENTS: Record<string, TrackEnrichment> = {
  'SOC-101': { ...M0_ENRICH, ...SOC101_WAVE_ENRICH },
  'SOC-201': SOC201_WAVE_ENRICH,
  'SOC-301': SOC301_WAVE_ENRICH,
  'NET-401': NET401_WAVE_ENRICH,
  'CLOUD-401': CLOUD401_WAVE_ENRICH,
  'DET-401': DET401_WAVE_ENRICH,
  'CTI-401': CTI401_WAVE_ENRICH,
}

/** Apply every authored overlay. Used by the curriculum barrel. */
export function enrichAll(tracks: AcademyTrack[]): AcademyTrack[] {
  return tracks.map((t) => {
    const en = TRACK_ENRICHMENTS[t.code]
    return en ? enrichTrack(t, en) : t
  })
}

/**
 * Apply M0 and 2026-wave overlays AFTER applyUpgrades() so spliced
 * lessons (m0-01..m0-08, l1u/l2u/l3u/netu/cloudu/detu/ctiu, det-bridge-01)
 * receive their full intro/baseline/evidence/interview/refs/summary panels.
 * Skips consolidated legacy keys (e.g. l1x-script / l3x-script) cleanly.
 */
export function enrichLateAdditions(tracks: AcademyTrack[]): AcademyTrack[] {
  return tracks.map((t) => {
    const late = LATE_ENRICHMENTS[t.code]
    if (!late) return t
    const lessons = t.lessons.map((l): TrackLesson => {
      const e = late[l.id]
      if (!e || l.intro) return l
      return { ...l, ...pickEnrichFields(e) }
    })
    return { ...t, lessons }
  })
}

/** Coverage stats for the audit script and the export manifest. */
export function enrichmentCoverage(track: AcademyTrack): {
  total: number
  enriched: number
  withBaseline: number
  withEvidence: number
  withInterview: number
  withRefs: number
  withSummary: number
} {
  const ls = track.lessons
  return {
    total: ls.length,
    enriched: ls.filter((l) => l.intro).length,
    withBaseline: ls.filter((l) => (l.baseline?.length ?? 0) > 0).length,
    withEvidence: ls.filter((l) => (l.evidence?.length ?? 0) > 0).length,
    withInterview: ls.filter((l) => (l.interview?.length ?? 0) > 0).length,
    withRefs: ls.filter((l) => (l.refs?.length ?? 0) > 0).length,
    withSummary: ls.filter((l) => !!l.summary).length,
  }
}
