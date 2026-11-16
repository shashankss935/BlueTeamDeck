// ============================================================
// v60.1 P1B — VARIANT SYSTEM (data-driven, single-sourced)
//
// A variant is a declared RE-PRESENTATION of an existing template:
// the same surface alert (same template key, same rule) can appear
// with different entity context, detection wording, presentation,
// cause/technique, subtlety, and severity jitter. Variants are DATA
// (applied by applyVariant) — never a fork of the catalogue.
//
// Ground truth rule (1B.1): every variant declares its own
// groundTruth. A TP variant must contain a defensible indicator in
// its evidence tell; an FP/benign variant must contain its tell.
// Look-alike pairs: same surface, opposite truth, separable only
// through evidence.
// ============================================================
import type { AlertContent, AlertTemplate } from './templates'
import type { Severity } from './ids'

/** Frequency class — sets the sampling weight of a template so rare
 *  high-impact alerts (golden ticket, wiper) appear occasionally and
 *  routine ones often. common = weight as authored, uncommon = x0.5,
 *  rare = x0.2 (applied at pick time by weightedTemplate, NOT by
 *  rewriting the catalogue). */
export type FrequencyClass = 'common' | 'uncommon' | 'rare'

export interface VariantSpec {
  /** variant id, unique within the template */
  key: string
  /** 1: entity context — department, user role, host role/OS, region */
  entity?: Partial<Pick<AlertContent, 'hostname' | 'username'>>
  /** 2: detection source + rule wording (product styles) */
  detection?: { source?: string; detectionRule?: string }
  /** 3: presentation — log formats / field presence (applied by patch) */
  patch?: Partial<AlertContent>
  /** 4: cause or technique — the tell that makes THIS variant what it is.
   *  Free-text narrative used by the grading record and the validator. */
  technique: string
  /** 5: subtlety — obvious / moderate / subtle (feeds the difficulty dial) */
  subtlety: 'obvious' | 'moderate' | 'subtle'
  /** 6: severity and confidence jitter */
  severity?: Severity
  confidence?: 'Low' | 'Medium' | 'High'
  /** 7: look-alike pairing — variant keys that share the SURFACE but
   *  opposite ground truth (separable only through evidence) */
  looksLike?: string
  /** each variant declares its OWN ground truth — or 'inherit' to take
   *  the template's authored truth at pick time (base variants) */
  groundTruth: 'True Positive' | 'False Positive' | 'Benign True Positive' | 'inherit'
  /** defensible indicator (TP) or tell (FP/benign) — must appear in the
   *  built alert's evidence surfaces; the validator enforces it */
  tell: string
}

/** Template-level variant registry: templateKey -> variants. A template
 *  with no entry has exactly one presentation (its authored gen()). */
export const VARIANTS: Record<string, VariantSpec[]> = {}

/** Look-alike pairs resolved across templates (populated by
 *  registerLookAlike below): each entry names two variant keys with the
 *  same surface and opposite ground truth. */
export interface LookAlikePair {
  a: { template: string; variant: string }
  b: { template: string; variant: string }
  surface: string
  note: string
}
export const LOOK_ALIKE_PAIRS: LookAlikePair[] = []

/** register templates' variant lists at module load (call from the
 *  catalogue module so the registry stays single-sourced) */
export function registerVariants(key: string, variants: VariantSpec[]): void {
  VARIANTS[key] = variants
}

export function variantsFor(key: string): VariantSpec[] {
  return VARIANTS[key] ?? []
}

/** Register a look-alike pair (same surface, opposite ground truth). */
export function registerLookAlike(a: LookAlikePair['a'], b: LookAlikePair['b'], surface: string, note: string): void {
  LOOK_ALIKE_PAIRS.push({ a, b, surface, note })
}

/** Frequency classes per template key (defaults to 'common'). */
const FREQ: Record<string, FrequencyClass> = {}
export function setFrequency(key: string, f: FrequencyClass): void {
  FREQ[key] = f
}
export function frequencyOf(key: string): FrequencyClass {
  return FREQ[key] ?? 'common'
}

/** The weight multiplier a frequency class applies. */
export function frequencyMultiplier(f: FrequencyClass): number {
  return f === 'common' ? 1 : f === 'uncommon' ? 0.5 : 0.2
}

// ------------------------------------------------------------
// Applying a variant to built content — pure
// ------------------------------------------------------------

/** Resolve an 'inherit' variant truth against the template's authored
 *  groundTruth (used by buildAlert; keeps FP templates FP under variants). */
export function resolveVariantTruth(v: VariantSpec, templateTruth: string): 'True Positive' | 'False Positive' | 'Benign True Positive' {
  if (v.groundTruth === 'inherit') {
    if (templateTruth === 'False Positive') return 'False Positive'
    if (templateTruth === 'Benign True Positive') return 'Benign True Positive'
    return 'True Positive'
  }
  return v.groundTruth
}

/** v67: rewrite whole-word occurrences of a drawn entity so a variant's
 *  entity override agrees with the visible story. Only token-like values
 *  (hostnames, usernames) are rewritten — prose values like "azure-ad / SSO"
 *  never match the token rule and are left alone. */
function replaceEntity(text: string | undefined, from: string, to: string): string | undefined {
  if (!text || !from || !to || from === to) return text
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(from)) return text
  const esc = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.replace(new RegExp(`\\b${esc}\\b`, 'g'), to)
}

/** Apply a VariantSpec to template content. Pure: returns a NEW object.
 *  Fields the variant declares override the authored presentation; the
 *  tell/technique are appended to description so they are visible in
 *  evidence (the validator checks tell presence in the built alert). */
export function applyVariant(content: AlertContent, v: VariantSpec): AlertContent {
  const out: AlertContent = {
    ...content,
    ...(v.entity ?? {}),
    ...(v.severity ? { severity: v.severity } : {}),
    ...(v.detection?.source ? { source: v.detection.source } : {}),
    ...(v.patch ?? {}),
    ...(v.detection?.detectionRule ? { detectionRule: v.detection.detectionRule } : {}),
    // groundTruth: the VARIANT's truth (look-alike pairs differ here);
    // 'inherit' resolves against the template's own authored truth
    groundTruth: v.groundTruth === 'inherit'
      ? (content.groundTruth as 'True Positive' | 'False Positive' | 'Benign True Positive')
      : v.groundTruth,
    // v60.1.1 LEAK FIX: the analyst-visible description is NOT touched by
    // the tell/technique (grading-side only, stripped by toPublicAlert).
  }
  // v67: entity overrides previously swapped hostname/username AFTER the
  // description/rawLog were authored — the entity graph then pivoted on an
  // entity (fin-ws-14) the evidence text never named. Rewrite the drawn
  // entities inside the visible story so the variant stays coherent.
  // A patch that authors its own description/rawLog wins untouched.
  if (v.entity) {
    const descPatched = !!(v.patch && 'description' in v.patch)
    const rawPatched = !!(v.patch && 'rawLog' in v.patch)
    if (!descPatched && v.entity.hostname && content.hostname) {
      out.description = replaceEntity(out.description, content.hostname, v.entity.hostname) ?? content.description
    }
    if (!descPatched && v.entity.username && content.username) {
      out.description = replaceEntity(out.description, content.username, v.entity.username) ?? content.description
    }
    if (!rawPatched && v.entity.hostname && content.hostname) {
      out.rawLog = replaceEntity(out.rawLog, content.hostname, v.entity.hostname) ?? content.rawLog
    }
    if (!rawPatched && v.entity.username && content.username) {
      out.rawLog = replaceEntity(out.rawLog, content.username, v.entity.username) ?? content.rawLog
    }
  }
  return out
}

/** Pick a variant for a template deterministically (rng injected);
 *  templates without variants return null (= authored presentation). */
export function pickVariant(key: string, rng: () => number): VariantSpec | null {
  const vs = VARIANTS[key]
  if (!vs || !vs.length) return null
  return vs[Math.floor(rng() * vs.length)] ?? null
}
