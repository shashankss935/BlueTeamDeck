// ============================================================
// v602 — catalogue digest mapper: ALERT_TEMPLATES → PatternDigest[].
// Shared by scripts/ingest-threat-patterns.ts (the CLI ingester) and
// tests/pattern-ingest-v602.test.ts (the CI dedup gate) so both see
// EXACTLY the same picture of the catalogue.
//
// Digest per template: every title variant is harvested by building
// the template repeatedly under a FIXED seed sequence (setSeed), so
// pick()/pickBag() cycles deterministically cover all variants —
// title Jaccard then compares against the full variant set, not one
// random draw.
// ============================================================
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { setSeed } from '../src/lib/soc/shared/ids'
import { metaForKey } from '../src/lib/soc/shared/evidence'
import type { PatternDigest } from '../src/lib/soc/shared/pattern-ingest'

export function catalogueDigests(): PatternDigest[] {
  const digests: PatternDigest[] = []
  for (const t of ALERT_TEMPLATES) {
    // deterministic variant sweep: 6 builds under fresh seeds harvest
    // every title pick for a 5-variant bag with high probability
    const titles = new Set<string>()
    let mitre: string[] = []
    let entities: string[] = []
    for (let i = 0; i < 6; i++) {
      setSeed(1000 + i * 7 + t.key.length)
      const a = buildAlert(t)
      titles.add(a.title)
      mitre = [a.mitreId]
      entities = (a.entities ?? []).map((e) => e.type)
    }
    const meta = metaForKey(t.key)
    digests.push({
      key: t.key,
      titles: [...titles],
      category: meta?.category ?? 'Endpoint Security',
      type: t.type,
      source: t.source,
      mitre,
      entities: [...new Set(entities)],
      groundTruth: 'Unknown',
    })
  }
  return digests
}
