// ============================================================
// v60 P1.1 — server-side catalogue metadata.
//
// The 98-template catalogue (with its ground truths) must never be
// bundled into client JS: two "use client" components imported
// ALERT_TEMPLATES directly, which shipped every template — grading
// key included — to the browser (verified in the V2 check). This
// module computes the metadata those views actually need, ONCE, on
// the server, and it deliberately contains NO ground-truth field.
// ============================================================
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'

export interface CatalogueTemplateMeta {
  key: string
  type: string
  title: string
  severity: string
  source: string
  mitreId: string
}

export interface CatalogueSummary {
  totalTemplates: number
  totalTypes: number
  /** per-template metadata for the frameworks / coverage views */
  templates: CatalogueTemplateMeta[]
  generatedAt: string
}

let _cache: CatalogueSummary | null = null

export function catalogueSummary(): CatalogueSummary {
  if (!_cache) {
    const templates: CatalogueTemplateMeta[] = ALERT_TEMPLATES.map((t) => {
      const g = t.gen()
      return {
        key: t.key,
        type: t.type,
        title: g.title,
        severity: g.severity,
        source: g.source,
        mitreId: g.mitreId,
      }
    })
    _cache = {
      totalTemplates: ALERT_TEMPLATES.length,
      totalTypes: new Set(ALERT_TEMPLATES.map((t) => t.type)).size,
      templates,
      generatedAt: new Date().toISOString(),
    }
  }
  return _cache
}
