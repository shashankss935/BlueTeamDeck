// ============================================================
// v197 COVERAGE CLOSURE — splice a final "cert-alignment" section
// onto the last lesson of every module the true-depth audit
// flagged: the missing keywords are taught IN CONTEXT (why the
// concept matters on-shift, how it joins the module's craft),
// never bare keyword mentions.
//
// Mechanism: a post-upgrade overlay (runs after applyUpgrades in
// academy-curriculum.ts) — same pattern as WAVE_ENRICHMENTS, so
// the section order stays: core sections → currency section →
// cert-alignment section (last, as the "which certs this feeds"
// closer each flagged lesson gets).
// ============================================================
import { CERT_ALIGN } from './academy-cert-align'

/** Append the cert-alignment section to flagged lessons (by id). */
export function applyCertAlign(tracks: import('./academy-types').AcademyTrack[]): import('./academy-types').AcademyTrack[] {
  return tracks.map((t) => ({
    ...t,
    lessons: t.lessons.map((l) => {
      const block = CERT_ALIGN[l.id]
      if (!block) return l
      if (!block.h || !block.md) throw new Error(`applyCertAlign(${t.code}): empty block for ${l.id}`)
      return { ...l, sections: [...l.sections, { h: block.h, md: block.md }] }
    }),
  }))
}
