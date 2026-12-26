// ============================================================
// v50x Part G — LEGACY SEVERITY NORMALIZATION (the chip must not
// decide the verdict), as a self-booting module.
//
// Part E equalized the wave's 13 story pairs. This module clears
// the legacy debt measured by scripts/severity-pair-audit.ts: 20
// rule-paired stories (one TP + one benign twin under the same
// KEY_META rule) fired their twin at a severity that would tip the
// verdict (draw gap > 1 step, or a Low twin against a
// High/Critical story). The pass re-stamps each violating twin
// ONE step below its story's TP — template field AND a gen
// wrapper — so every drawn alert carries the normalized severity
// everywhere the queue, SLA lanes, variants and QA sampling see it.
//
// SELF-BOOTING: importing this module first imports templates.ts
// (full 701-bank assembly + meta registration), then mutates the
// shared template objects IN PLACE — ALERT_TEMPLATES, TEMPLATE_BY_KEY
// and every later draw all observe the normalized bank. There is no
// import-order hazard: the dependency is one-directional (this
// module → templates); templates never imports back.
//
// PROCESS WIRING (every learner-facing draw path):
//   • the Next server: src/instrumentation.ts register() imports
//     this module once at server start (Next 16 stable hook);
//   • the test suite: bunfig.toml [test] preload;
//   • `bun run` processes: bunfig.toml root preload;
//   • the detection engine: mini-services/soc-engine/outbox.ts
//     imports it (index.ts imports outbox after templates).
//
// Measured pre-fix (raw evidence): 20 violating legacy pairs,
// draw-level severity-truth Cramér's V 0.500 → 0.469 post-fix
// (the residue is honest base-rate realism — pure-TP stories with
// no benign twin). The v60 P1.10 queue shape stays noise-realistic:
// no severity is lowered, no Critical is added; 11 twins rose to
// High (Low+Med 51.8-59.3% per tier, still the largest block;
// Critical 9.8-13.1%, still a minority).
// ============================================================
import { ALERT_TEMPLATES, type AlertTemplate } from './templates'
import { metaForKey } from './evidence'

const SEV_LADDER: Record<string, number> = { Info: 0, Low: 0, Medium: 1, High: 2, Critical: 3 }
const SEV_STEPS = ['Low', 'Medium', 'High', 'Critical'] as const

const truthClassOf = (g: unknown): 'TP' | 'benign' => {
  const s = String(g)
  return /^True Positive$/.test(s) ? 'TP' : 'benign'
}

/** One assembly-time pass over the whole bank: for every rule-paired
 * story whose benign twin would tip the verdict, re-stamp the twin
 * one step below its TP. Returns the number of twins re-stamped. */
export function normalizePairedTwinSeverities(): number {
  const byRule = new Map<string, AlertTemplate[]>()
  for (const t of ALERT_TEMPLATES) {
    const rule = metaForKey(t.key)?.rule
    if (!rule) continue
    byRule.set(rule, [...(byRule.get(rule) ?? []), t])
  }
  let normalized = 0
  for (const group of byRule.values()) {
    if (group.length !== 2) continue
    const a = group[0]!, b = group[1]!
    const aCls = truthClassOf(a.gen(undefined).groundTruth)
    const bCls = truthClassOf(b.gen(undefined).groundTruth)
    if (aCls === bCls) continue // not a TP + benign story pair
    const tp = aCls === 'TP' ? a : b
    const twin = aCls === 'TP' ? b : a
    const tpSev = String(tp.gen(undefined).severity)
    const twinSev = String(twin.gen(undefined).severity)
    const gap = (SEV_LADDER[tpSev] ?? 1) - (SEV_LADDER[twinSev] ?? 1)
    const tipsVerdict = gap > 1 || ((SEV_LADDER[tpSev] ?? 1) >= 2 && twinSev === 'Low')
    if (!tipsVerdict) continue
    const target = SEV_STEPS[Math.max((SEV_LADDER[tpSev] ?? 1) - 1, 0)]!
    twin.severity = target
    const twinGen = twin.gen
    twin.gen = (ctx) => {
      const drawn = twinGen(ctx)
      return { ...drawn, severity: target }
    }
    normalized++
  }
  return normalized
}

/** v50x Part G: legacy benign twins re-stamped one step below their
 * story's TP (the severity-decorrelation debt). Pinned by the P0
 * verification sweep; measured value at fix time: 20. Importing this
 * module runs the pass exactly once (module init). */
export const LEGACY_TWINS_NORMALIZED: number = normalizePairedTwinSeverities()

// v50x §2.6 — the confidence-decorrelation pass boots in the SAME
// chain (severity first: the confidence pass reads the drawn
// severity; running it here means every process that boots the
// severity pass boots this one too). Self-booting, idempotent.
import './confidence-decorrelate'
