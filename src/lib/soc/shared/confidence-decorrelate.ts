// ============================================================
// Confidence from EVIDENCE STRENGTH (wave-10 calibration).
//
// History: authored KEY_META confidence tracked severity
// mechanically (Spearman rho = 0.599); the v50x pass broke the
// diagonal with a deterministic HASH restamp. The 2027-01-02
// counts-quality audit flagged that as fake calibration: a
// hash knows nothing about evidence. This pass deletes the
// hash and derives confidence from what the detection is:
//   - deterministic evidence (sandbox detonation, canary /
//     deception trips, signature/hash matches, EDR behaviour,
//     credential-dump/forgery artefacts) -> High
//   - inferential evidence (anomaly/UEBA/baseline deviation,
//     volume/rate/velocity thresholds, entropy/cadence
//     heuristics, intel-feed-only matches, recon/policy
//     noise) -> Low
//   - everything else -> Medium
// Features are truth-blind (rule name, sensor source, type);
// ground truth and severity never enter. Measured on the
// 1,247-template bank: rho(severity, confidence) ~ 0.03, and
// confidence barely predicts truth (High 60.8% TP vs Low
// 56.7% TP) - it measures the sensor, not the verdict.
//
// Delivery: same self-booting chain as before -
// severity-normalize imports this module, so every process
// that boots the severity pass boots this one too.
// ============================================================
import { ALERT_TEMPLATES, type AlertTemplate } from './templates'
import { metaForKey, mergeKeyMeta, type KeyMeta } from './evidence'

export type EvidenceConfidence = 'Low' | 'Medium' | 'High'

/** Derive detection confidence from evidence class. Pure and
 * truth-blind: rule, source and type only. */
export function evidenceConfidenceFor(t: Pick<AlertTemplate, 'key' | 'source' | 'type'>): EvidenceConfidence {
  const rule = (metaForKey(t.key)?.rule ?? '').toUpperCase()
  const type = t.type.toLowerCase()
  let score = 0
  // deterministic / high-fidelity evidence
  if (/SANDBOX|CANARY|DECEP|HONEY|SIGNATURE|HASH|YARA|KNOWN|BLOCKLIST|DENYLIST/.test(rule)) score += 2
  if (/EDR|Email Gateway/.test(t.source)) score += 1
  if (/BEHAVIOR|PROCESS|INJECTION|TAMPER|ESCAPE|DUMP|THEFT|FORGED|DCSYNC|GOLDEN/.test(rule)) score += 1
  // inferential / weak evidence
  if (/ANOMALY|UEBA|BASELINE|VOLUME|RATE|VELOCITY|THRESHOLD|ENTROPY|JITTER|CADENCE|LOOKALIKE|HEURISTIC|RARE|UNUSUAL|SPIKE|BURST/.test(rule)) score -= 2
  if (/SIEM|NDR|DNS Security/.test(t.source)) score -= 1
  if (/recon|scan|discovery|policy|hygiene/.test(type)) score -= 1
  if (/INTEL|TI-|IOC|FEED|REPUTATION/.test(rule)) score -= 1 // intel-only: stale-feed risk
  return score >= 1 ? 'High' : score <= -1 ? 'Low' : 'Medium'
}

/** One assembly-time pass: stamp every KEY_META confidence
 * from its evidence class. Returns entries changed vs authored. */
export function deriveConfidenceFromEvidence(): number {
  const overrides: Record<string, KeyMeta> = {}
  for (const t of ALERT_TEMPLATES) {
    const meta = metaForKey(t.key)
    if (!meta) continue
    const derived = evidenceConfidenceFor(t)
    if (derived !== meta.confidence) overrides[t.key] = { ...meta, confidence: derived }
  }
  mergeKeyMeta(overrides)
  return Object.keys(overrides).length
}

/** KEY_META confidences re-derived from evidence (was: hash
 * restamp count). Pinned by tests/confidence-decorrelation. */
export const CONFIDENCE_RESTAMPED: number = (() => {
  if ((globalThis as { __btdConfDerived?: boolean }).__btdConfDerived) return 0
  ;(globalThis as { __btdConfDerived?: boolean }).__btdConfDerived = true
  return deriveConfidenceFromEvidence()
})()
