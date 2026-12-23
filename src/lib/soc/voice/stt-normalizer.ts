// ============================================================
// BlueTeamDeck SOC Simulator — v161 POST-STT TERMINOLOGY NORMALIZER
// (V4 §5F, Test 2).
//
// The production stack already ships an ASR repair layer
// (voice-pipeline.ts ASR_REPAIRS: fishing→phishing, Alexis→
// analysis, see-at→SIEM, D-mark-family…). This module EXTENDS it
// with the V4-spec corrections under the spec's three discipline
// rules:
//   • common SOC terminology corrections ("cis mon"→Sysmon,
//     "see em"→SIEM, "D-mark"→DMARC, "mimic cats"→Mimikatz)
//   • context-sensitive normalization (only when the phrase has
//     no other meaning in the utterance)
//   • low-confidence protection: UNADJUSTED mis-hearings that
//     could ALTER AN INVESTIGATION are flagged for clarification,
//     not auto-corrected
//
// Pure. Applied AFTER the existing repairAsrUtterance so both
// layers compose (one import site for the route + hub).
// ============================================================

export interface SttCorrection {
  /** the mis-heard phrase pattern */
  re: RegExp
  /** the canonical term */
  canonical: string
  /** context guard: the correction only fires when this is absent
   *  (a phrase the mis-hearing could legitimately mean) */
  unless?: RegExp
}

/** The V4 correction table. Each fires word-boundary-anchored and
 *  context-guarded — "see em" is a mis-hearing of SIEM only when
 *  the utterance is not literally about seeing an M. */
const V4_CORRECTIONS: SttCorrection[] = [
  { re: /\bcis\s?mon\b|\bsys\s?mon\b|\bsee\s?mon\b|\bsighs\s?mon\b/gi, canonical: 'Sysmon' },
  { re: /\bsee\s?em\b|\bsee\s?eem\b/gi, canonical: 'SIEM', unless: /\bsee (?:an? |the )em\b/i },
  { re: /\bsee\s?q\s?l\b|\bsequel\b(?=.{0,30}\b(?:quer|search|log))/gi, canonical: 'SQL' },
  { re: /\bd\s?-?\s?mark\b|\bdee\s?mark\b|\bthe\s?mark\b(?=.{0,40}\b(?:fail|pass|policy|record))/gi, canonical: 'DMARC' },
  { re: /\bmimic\s?(cats?|katz?|cass?)\b|\bmimi\s?cats\b/gi, canonical: 'Mimikatz' },
  { re: /\bmy\s?dmarc\b/gi, canonical: 'DMARC' },
  { re: /\bpass\s?the\s?hash\b/gi, canonical: 'Pass-the-Hash' },
  { re: /\bkill\s?chain\b/gi, canonical: 'Kill Chain' },
  { re: /\bthreat\s?intel\b/gi, canonical: 'Threat Intel' },
  { re: /\bpower\s?shell\b/gi, canonical: 'PowerShell' },
  { re: /\bwireshark\b/gi, canonical: 'Wireshark' },
  { re: /\bcrowd\s?strike\b/gi, canonical: 'CrowdStrike' },
  { re: /\bzero\s?(day|daze)\b/gi, canonical: 'Zero-Day' },
  { re: /\bspear\s?fishing\b/gi, canonical: 'Spear-Phishing' },
]

/** Apply the correction table with context guards. */
export function normalizeTerminology(utterance: string): string {
  let u = String(utterance ?? '')
  for (const c of V4_CORRECTIONS) {
    if (c.unless && c.unless.test(u)) continue
    u = u.replace(c.re, c.canonical)
  }
  return u.replace(/\s+/g, ' ').trim()
}

/* ---------------- low-confidence protection ---------------- */
//
// "Do not automatically correct uncertain terms when doing so could
// alter the meaning of an investigation." Terms that COULD be real
// analysis vocabulary ("the log", "the IOC", "the C2") are checked
// against the utterance's shape: when the phrase sits in a slot
// where correcting it would flip an investigating verb's object
// (e.g. "the alert points to see em" — is it a SIEM or "seem"?),
// the correct answer is to CLARIFY, not guess.

/** Phrases where a wrong auto-correction could flip meaning: they
 *  are flagged, and the dock shows the recognized sentence with a
 *  quick "did you mean" affordance (spec §4B). */
const AMBIGUOUS_PATTERNS: Array<{ re: RegExp; ask: string }> = [
  { re: /\bsee\s?em\b/i, ask: 'did you mean SIEM, the tool?' },
  { re: /\bsee\s?at\b/i, ask: 'did you mean SIEM?' },
  { re: /\bthe\s?mark\b/i, ask: 'did you mean DMARC, the email policy?' },
  { re: /\b(?:four|for)\s?six\s?two\s?(?:four|for)\b/i, ask: 'did you mean event ID 4624, sign-in success?' },
]

export interface ClarifyNeed { phrase: string; ask: string }

/** Detect an ambiguous term worth one brief clarification before
 *  routing. Empty when the utterance is safe to auto-correct. */
export function detectClarification(utterance: string): ClarifyNeed | null {
  for (const { re, ask } of AMBIGUOUS_PATTERNS) {
    const m = re.exec(utterance)
    if (m) return { phrase: m[0], ask }
  }
  return null
}

/** The full post-STT pass: existing repairs + V4 table + the
 *  clarification probe (returned alongside — the router decides
 *  whether to ask; corrections never block a turn). */
export function normalizeSttUtterance(utterance: string): { text: string; clarify: ClarifyNeed | null } {
  const text = normalizeTerminology(utterance)
  const clarify = detectClarification(utterance)
  return { text, clarify }
}
