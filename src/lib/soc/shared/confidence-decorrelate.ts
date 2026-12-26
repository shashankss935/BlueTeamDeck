// ============================================================
// v50x (master-prompt §2.6) — CONFIDENCE DECORRELATION PASS.
//
// The measured defect (scripts/resume-stats-evidence.ts, raw
// evidence): Spearman ρ(severity, confidence) = 0.599 over the
// 729-template corpus — the authored KEY_META confidence tracked the
// severity mechanically (Critical→High 149/161, High→High 198/288,
// Low→Low 63/90). The §2.6 gate requires |ρ| < 0.15: severity is
// POTENTIAL IMPACT, confidence is EVIDENCE STRENGTH — a noisy
// high-impact rule (High sev / Low conf) and a well-tuned low-risk
// rule (Low sev / High conf) must both exist in the bank.
//
// The pass re-stamps the mechanical diagonal deterministically
// (FNV-1a over the template key — same key always restamps to the
// same value; seed reproducibility preserved):
//   • High/Critical + High-conf keys: a hash-selected subset
//     restamps to Medium, a further slice to Low (noisy
//     high-impact detections — realistic: severity says the blast
//     radius is big, confidence says the rule fires on shadows too).
//   • Low/Info + Low-conf keys: a hash-selected subset restamps to
//     High or Medium (tuned low-risk detections — scanner blocks,
//     policy denials: high evidence strength, low impact).
//   • Medium-severity keys keep their authored confidence (the
//     middle of the ladder was never the diagonal).
//
// Delivery: same self-booting pattern as severity-normalize.ts —
// this module mutates KEY_META in place through mergeKeyMeta BEFORE
// any alert is drawn; detectionConfidence, the enrichment block and
// riskScoreFor all read the decorrelated values. severity-normalize
// imports this module at its end, so every process that boots the
// severity pass (Next instrumentation, bunfig preloads, the engine
// outbox) boots this pass too — one wiring chain, no new call sites.
//
// Measured pre-fix: ρ = 0.599 (High 412 / Medium 152 / Low 165).
// Post-fix measurement is pinned in tests/confidence-decorrelation.test.ts.
// ============================================================
import { ALERT_TEMPLATES } from './templates'
import { metaForKey, mergeKeyMeta, type KeyMeta } from './evidence'

/** FNV-1a over the key — deterministic per-key restamp selection. */
function keyHash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

// restamp fractions (tuned by measurement to land ρ well under 0.15
// while keeping the High-plurality realism of a well-tuned estate)
const HI_TO_MEDIUM_PCT = 52 // of High/Critical+High-conf keys
const HI_MEDIUM_TO_LOW_PCT = 34 // of the restamped slice goes further down
const LO_TO_RESTAMP_PCT = 68 // of Low/Info+Low-conf keys rise
const LO_TO_HIGH_PCT = 45 // of the rising slice goes straight to High

/** One assembly-time pass: break the severity→confidence diagonal.
 * Returns the number of KEY_META entries re-stamped. */
export function decorrelateConfidence(): number {
  const overrides: Record<string, KeyMeta> = {}
  for (const t of ALERT_TEMPLATES) {
    const meta = metaForKey(t.key)
    if (!meta) continue
    const sev = String(t.gen(undefined).severity)
    const conf = String(meta.confidence ?? 'Medium')
    const r = keyHash(t.key) % 100
    if ((sev === 'High' || sev === 'Critical') && conf === 'High') {
      if (r < HI_TO_MEDIUM_PCT) {
        const target = (keyHash(`${t.key}~`) % 100) < HI_MEDIUM_TO_LOW_PCT ? 'Low' : 'Medium'
        overrides[t.key] = { ...meta, confidence: target }
      }
    } else if ((sev === 'Low' || sev === 'Info') && conf === 'Low') {
      if (r < LO_TO_RESTAMP_PCT) {
        const target = (keyHash(`${t.key}~`) % 100) < LO_TO_HIGH_PCT ? 'High' : 'Medium'
        overrides[t.key] = { ...meta, confidence: target }
      }
    }
  }
  mergeKeyMeta(overrides)
  return Object.keys(overrides).length
}

/** v50x §2.6: KEY_META confidences re-stamped off the severity
 * diagonal. Pinned by tests/confidence-decorrelation.test.ts. */
export const CONFIDENCE_RESTAMPED: number = (() => {
  // guard: the pass must be idempotent per process — running it
  // twice would re-select the same keys (hash-deterministic) but the
  // second run sees restamped values, so gate on first-run only.
  if ((globalThis as { __btdConfDecorrelated?: boolean }).__btdConfDecorrelated) return 0
  ;(globalThis as { __btdConfDecorrelated?: boolean }).__btdConfDecorrelated = true
  return decorrelateConfidence()
})()
