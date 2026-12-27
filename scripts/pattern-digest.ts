// ============================================================
// v602 — Catalogue digest builder for automatic dedup screening.
//
// Maps every registered ALERT_TEMPLATES entry to a PatternDigest
// so scripts and tests can run screenPattern()/screenFeed()/selfAudit()
// against the live catalogue without duplicating build logic.
// ============================================================
import type { PatternDigest } from '../src/lib/soc/shared/pattern-ingest'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { metaForKey } from '../src/lib/soc/shared/evidence'

export function catalogueDigests(): PatternDigest[] {
  return ALERT_TEMPLATES.map((t) => {
    const a = buildAlert(t)
    const meta = metaForKey(t.key)
    const entityKinds = Array.from(
      new Set((a.entities ?? []).map((e) => e.type).filter(Boolean)),
    )
    return {
      key: t.key,
      titles: a.title ? [a.title] : [],
      category: meta?.category ?? a.category ?? '',
      type: a.type ?? t.type ?? '',
      source: a.source ?? t.source ?? '',
      mitre: a.mitreId ? [a.mitreId] : [],
      entities: entityKinds,
      groundTruth: a.groundTruth ?? '',
    }
  })
}
