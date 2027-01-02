// ============================================================
// CyberRange SOC — v30 #12: personal ATT&CK heatmap
// A matrix of the techniques this analyst has ACTUALLY worked
// (classified alerts + completed scenarios), built from the
// template catalog as the single source of truth. Empty cells
// in tactics you've touched are the gaps; every cell carries
// its template keys so a gap is one click from a drill.
// ============================================================

import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'
import type { TechniqueLog } from '@/lib/soc/insights'

export interface AttackCell {
  mitreId: string
  name: string
  count: number
  templates: string[]  // template keys carrying this technique (drill targets)
}

export interface AttackColumn {
  tactic: string       // ATT&CK tactic (display order = first-seen)
  cells: AttackCell[]  // techniques observed in the catalog for that tactic
}

export interface AttackMap {
  columns: AttackColumn[]
  techniqueCount: number   // distinct techniques in the catalog
  touchedCount: number     // techniques this analyst has worked
  totalEvents: number      // sum of counts
}

interface TemplateMitre { key: string; mitreId: string; mitreName: string; mitreTactic: string }

/** Static extraction: every template's technique, keyed by mitreId.
 *  v202: exported — the Sigma Console's coverage panel reuses the same
 *  catalog (technique → pool templates) for its retro-match report. */
export function catalogTechniques(): Map<string, TemplateMitre[]> {
  const byId = new Map<string, TemplateMitre[]>()
  for (const t of ALERT_TEMPLATES) {
    const g = t.gen()
    const cur: TemplateMitre = { key: t.key, mitreId: g.mitreId, mitreName: g.mitreName, mitreTactic: g.mitreTactic }
    const arr = byId.get(g.mitreId) ?? []
    arr.push(cur)
    byId.set(g.mitreId, arr)
  }
  return byId
}

/** Tactic display order — the kill-chain order the templates actually use.
 *  v202: exported alongside catalogTechniques for the Sigma coverage panel. */
export const TACTIC_ORDER = [
  'Reconnaissance', 'Resource Development', 'Initial Access', 'Execution',
  'Persistence', 'Privilege Escalation', 'Stealth', 'Defense Impairment', 'Credential Access',
  'Discovery', 'Lateral Movement', 'Collection', 'Command and Control',
  'Exfiltration', 'Impact',
  // ATT&CK v20 ICS tactics used by OT/BMS templates
  'Inhibit Response Function', 'Impair Process Control',
]

/** Build the analyst's coverage matrix. Pure — unit-tested. */
export function buildAttackMap(techniqueLog: TechniqueLog): AttackMap {
  const byId = catalogTechniques()

  // tactic → cells
  const tacticMap = new Map<string, AttackCell[]>()
  for (const [mitreId, tmpls] of byId) {
    const first = tmpls[0]!
    const tactic = first.mitreTactic || 'Uncategorized'
    const cell: AttackCell = {
      mitreId,
      name: first.mitreName || mitreId,
      count: techniqueLog[mitreId] ?? 0,
      templates: tmpls.map((t) => t.key),
    }
    const arr = tacticMap.get(tactic) ?? []
    arr.push(cell)
    tacticMap.set(tactic, arr)
  }

  const tacticOf = (t: string) => {
    const i = TACTIC_ORDER.indexOf(t)
    return i === -1 ? TACTIC_ORDER.length : i
  }
  const columns: AttackColumn[] = [...tacticMap.entries()]
    .map(([tactic, cells]) => ({ tactic, cells: cells.sort((a, b) => b.count - a.count || a.mitreId.localeCompare(b.mitreId)) }))
    .sort((a, b) => tacticOf(a.tactic) - tacticOf(b.tactic) || a.tactic.localeCompare(b.tactic))

  const allCells = columns.flatMap((c) => c.cells)
  return {
    columns,
    techniqueCount: allCells.length,
    touchedCount: allCells.filter((c) => c.count > 0).length,
    totalEvents: allCells.reduce((s, c) => s + c.count, 0),
  }
}

/** The drill target for an unworked technique: prefer a chain whose FIRST
 *  stage carries it (campaign context), else the first template. Returns a
 *  template/chain key usable as selection.templateKey. */
export function drillTargetFor(cell: AttackCell): string | null {
  return cell.templates[0] ?? null
}
