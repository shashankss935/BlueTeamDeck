// ============================================================
// v214 — Training Lab catalog summary (DB-FREE, cold-start diet).
//
// Why this module exists: /api/soc/training?view=catalog used to
// serialize the FULL ScenarioSpecDTO bank (626 entries, ~0.61 MB —
// briefs + tier-tagged objectives + skills per scenario) through a
// route that statically imports the training engine → Prisma →
// db-ensure on EVERY cold instance. A cold mobile first load paid
// Node boot + schema guard + 0.61 MB of JSON, and the Lab's state
// probe treated a perfectly healthy `200 null` as a dead service.
//
// This module is the catalog's LIGHT half:
//   • imports ONLY the shared template library + shared meta — no
//     db, no store, no engine (verified: the whole import chain is
//     prisma-free), so ?view=catalog and ?view=ping answer without
//     paying db-ensure on cold start;
//   • serves a summary DTO (key/kind/title/levels/severity/
//     categories) — the fields the Scenario Library actually
//     renders and searches; scenario detail (objectives, brief,
//     skills) still ships on `start`, which returns the instance
//     and its decision DTOs;
//   • carries the shared catalog logic (CHAIN_FIT +
//     categoriesForTemplate) so the engine and this module read
//     the SAME source of truth — the engine re-exports both.
// ============================================================
import { ALERT_TEMPLATES, CHAINS } from '@/lib/soc/shared/templates'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { LEVEL_FIT as LEVEL_FIT_MAP } from '@/lib/soc/shared/level-fit'
import { TRAINING_CATEGORIES, type AnalystLevel } from './types'

const LEVEL_FIT = LEVEL_FIT_MAP as Record<string, AnalystLevel[]>

/** Which analyst levels each multi-stage chain is tiered for
 *  (moved from engine.ts v214 — engine re-exports it unchanged). */
export const CHAIN_FIT: Record<string, AnalystLevel[]> = {
  'recon-to-breach': ['L2', 'L3'], 'phish-to-c2': ['L1', 'L2'], 'ransomware-kill-chain': ['L2', 'L3'],
  'insider-departure': ['L1', 'L2'], 'cloud-key-chain': ['L2', 'L3'],
  'identity-abuse': ['L2', 'L3'], 'cloud-takeover': ['L2', 'L3'],
}

/** Training categories a template belongs to (moved from engine.ts
 *  v214 — single source of truth for catalog + engine). */
export function categoriesForTemplate(key: string): string[] {
  const meta = metaForKey(key)
  if (!meta) return ['dns-network']
  return TRAINING_CATEGORIES.filter((c) => c.systemCategories.includes(meta.category) || c.templateKeys.includes(key)).map((c) => c.id)
}

/** The library-card summary row: everything the Scenario Library
 *  renders/searches, nothing the run itself doesn't re-ship on start. */
export interface ScenarioSummaryDTO {
  key: string                 // template key or chain key
  kind: 'single' | 'chain'
  title: string
  levels: AnalystLevel[]
  severity: string
  categories: string[]
}

/** The catalog summary — same walk the engine's full catalog performs
 *  (templates first, then chains), trimmed to the summary row.
 *  Regenerated per deploy, never per user. */
export function scenarioCatalogSummary(): ScenarioSummaryDTO[] {
  const out: ScenarioSummaryDTO[] = []
  for (const t of ALERT_TEMPLATES) {
    out.push({
      key: t.key,
      kind: 'single',
      title: t.gen().title,
      levels: LEVEL_FIT[t.key] ?? ['L1', 'L2', 'L3'],
      severity: t.severity,
      categories: categoriesForTemplate(t.key),
    })
  }
  for (const c of CHAINS) {
    out.push({
      key: c.key,
      kind: 'chain',
      title: `Campaign: ${c.label}`,
      levels: CHAIN_FIT[c.key] ?? ['L2', 'L3'],
      severity: 'Critical',
      categories: ['multi-stage', ...categoriesForTemplate(c.steps[0].template)],
    })
  }
  return out
}

/* ---------------- wire encoding (v214 size budget) ----------------
 *
 * The named-object form measured 132,387 bytes for the 626-entry
 * bank — over the <100 KB cold-start budget even with 1-char keys.
 * The wire therefore ships POSITIONAL rows (measured: 73,433 bytes,
 * 20,234 gzipped — vs the old full-spec catalog's 608,049 raw /
 * 97,819 gzipped). Private contract between this route and its own
 * client; the field order is pinned by tests/training-api.test.ts.
 *
 *   [0] key        string   template key or chain key
 *   [1] kind       's' | 'c'   single | chain
 *   [2] title      string
 *   [3] levels     number   L1=1, L2=2, L3=4 bitmask (1..7)
 *   [4] severity   string
 *   [5] categories string   first 3 category ids, '|' — joined
 */
export type ScenarioSummaryWireRow = [string, 's' | 'c', string, number, string, string]

const LEVEL_BIT: Record<AnalystLevel, number> = { L1: 1, L2: 2, L3: 4 }

/** The compact wire form of the summary (see schema above). */
export function scenarioCatalogSummaryWire(): ScenarioSummaryWireRow[] {
  return scenarioCatalogSummary().map((e) => [
    e.key,
    e.kind === 'chain' ? 'c' : 's',
    e.title,
    e.levels.reduce((mask, l) => mask | (LEVEL_BIT[l] ?? 7), 0),
    e.severity,
    e.categories.slice(0, 3).join('|'),
  ] as ScenarioSummaryWireRow)
}
