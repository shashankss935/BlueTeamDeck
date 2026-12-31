// ============================================================
// SOC Simulator — evidence builder (v10 investigation model)
// Public entrypoint — the exported surface is unchanged. The
// wave-6 emission restructure (see
// docs/implementation/RESUME-PUSH-v603-S17.md) moves the
// implementation into two focused modules so the content can
// land in reviewable slices:
//   ./evidence-foundation — content/evidence types, log and
//     timeline helpers, response plans, KEY_META, chain
//     correlation and the email v79 profile registry
//     (EMAIL_V79_KEYS included).
//   ./evidence-build — the buildEvidence engine plus the
//     metaForKey / mergeKeyMeta accessors.
// Every consumer (app routes, tests, the detection-engine
// mini-service) keeps importing from './evidence' as before.
// ============================================================

export type { AlertContentLite, EvidenceInput, KeyMeta } from './evidence-foundation'
export { EMAIL_V79_KEYS } from './evidence-foundation'
export { buildEvidence, metaForKey, mergeKeyMeta } from './evidence-build'
