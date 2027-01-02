// ============================================================
// v139 VOICE PIPELINE — the pure halves of two upgrades:
//
//  RESPONSE TIMING
//    1. sentence chunking: one answer = N short TTS requests; the
//       FIRST sentence starts speaking while later sentences still
//       synthesize (time-to-first-audio ≈ time of ONE short sentence,
//       not the whole answer). Chunk boundaries respect abbreviations
//       (e.g. "T 1046", "ATT and CK") so a synthesis split never lands
//       mid-acronym.
//    2. sequence semantics: 'spoken' (played to its natural end),
//       'halted' (user interrupt/stop — later chunks are dropped,
//       NOT failures), 'failed' (TTS route errored). The teaching
//       chains pace on these instead of fire-and-forget.
//
//  ANSWER ACCURACY (ASR side)
//    3. spoken-letter homophones: users answering quiz letters say
//       "ay", "bee", "see" — ASR returns words, not letters. The
//       mapping recovers the intended option from raw transcript.
//    4. filler stripping: spoken "um", "uh", "erm", "like" add noise
//       that derails intent classification and question routing.
// ============================================================

/** Split spoken text into TTS-sized sentences (40-160 chars preferred).
 *  Pure. Keeps abbreviations intact (no split inside "T 1046" or
 *  "ATT and CK" style compounds); a very long unbreakable span is
 *  split at word boundaries as a last resort. */
export function splitSpokenSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  // protect abbreviation dots so they never read as sentence ends
  const GUARD = [
    [/\bT\s*(\d{4})\b/g, 'T\u0001$1'], // T 1046
    [/\bCVE[- ](\d{4})[- ](\d+)\b/gi, 'CVE\u0001$1\u0001$2'],
    [/\bATT\s*(?:and|&)\s*CK\b/gi, 'ATTandCK\u0001'],
    [/\b(\d+)\s*(?:x|by)\s*(\d+)\b/gi, '$1\u0001$2'],
    [/\b(\d+)\s+(?=%|percent|million|billion|thousand)\b/gi, '$1\u0001'],
    [/\b(\d+)\s+(?=hours?|minutes?|seconds?|days?|weeks?|alerts?|ports?)\b/gi, '$1\u0001'],
  ] as const
  let s = clean
  for (const [re, rep] of GUARD) s = s.replace(re, rep as unknown as string)
  // split at sentence enders + question marks, keeping the punctuation
  const parts = s.split(/(?<=[.!?])\s+/).map((p) => p.trim()).filter(Boolean)
  const out: string[] = []
  // Chunk cap 150, not 200: Chrome's remote voices silently cut long
  // utterances (colon/comma-heavy teaching sentences) and may never
  // fire onend, stalling the queue mid-paragraph. Shorter chunks also
  // synthesize faster server-side, so prefetch stays ahead of playback.
  const MAX_CHUNK = 150
  const pushWords = (span: string): void => {
    // last resort for an unbreakable span: word-boundary split
    let buf = ''
    for (const w of span.split(' ')) {
      if (buf && (buf + ' ' + w).length > MAX_CHUNK) { out.push(buf); buf = w }
      else buf = buf ? `${buf} ${w}` : w
    }
    if (buf.trim()) out.push(buf)
  }
  for (const p of parts) {
    if (p.length <= MAX_CHUNK) { out.push(p); continue }
    // long span: split at commas / semicolons / colons, packing to cap
    const pieces = p.split(/(?<=[,;:])\s+/)
    let buf = ''
    for (const piece of pieces) {
      if (piece.length > MAX_CHUNK) {
        if (buf) { out.push(buf); buf = '' }
        pushWords(piece)
      } else if ((buf + ' ' + piece).trim().length > MAX_CHUNK && buf) {
        out.push(buf)
        buf = piece
      } else {
        buf = buf ? `${buf} ${piece}` : piece
      }
    }
    if (buf.trim()) out.push(buf)
  }
  return out.map((x) => x.replace(/ATTandCK\u0001/g, 'ATT and CK').replace(/\u0001/g, ' ')).filter((x) => x.length > 0)
}

/** Guarded compounds joined back for display (rarely needed — kept for
 *  symmetric round-trips in tests). */
export function joinSpokenSentences(chunks: string[]): string {
  return chunks.join(' ').replace(/\s+/g, ' ').trim()
}

/** The lifecycle states of one synthesized-and-played chunk / sequence.
 *  'halted' is a USER action (interrupt/stop/pause): later chunks are
 *  dropped by design. 'failed' is the provider erroring. */
export type SpeakOutcome = 'spoken' | 'halted' | 'failed'

/** Spoken letter → option index. Chrome SR returns the LETTER for
 *  "B" but the word for "bee"; server ASR can return either. Both
 *  spellings map to the same option. Pure, order-free. */
const LETTER_WORDS: Record<string, number> = {
  a: 0, ay: 0, 'a.': 0, eh: 0, 'ay.': 0,
  b: 1, bee: 1, be: 1, 'b.': 1, 'be.': 1, 'bee.': 1,
  c: 2, see: 2, sea: 2, 'c.': 2, 'see.': 2, si: 2,
  d: 3, dee: 3, 'd.': 3, 'dee.': 3,
  e: 4, ee: 4, 'e.': 4,
}

/** Recover a letter answer (0-based option index) from a spoken
 *  utterance, or null when the utterance is not letter-shaped.
 *  Handles: "B", "bee", "option B", "B.", "the letter B",
 *  "answer B please", and leading fillers ("um, I'd say B"). */
export function spokenLetterToIndex(utterance: string): number | null {
  let u = utterance.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!u) return null
  // loop the leading hedge strip — "um, option C" needs several passes
  for (let i = 0; i < 4; i++) {
    const before = u
    u = u.replace(/^(?:um+|uh+|erm+|er|hm+|like|so|well|i'?d say|i would say|i think|my answer is|is it|it'?s|it is|it was|the answer is|answer|option|choosing|choose|pick|picking|letter|the)\b[\s,.:']*/i, '').trim()
    if (u === before) break
  }
  // trailing politeness: "B please" / "B i think" / "the letter B"
  u = u.replace(/\s*\b(?:please|thanks|thank you|i think|i guess|that'?s my answer|final answer)\b.*$/i, '').trim()
  if (!u) return null
  // the first remaining token is the candidate letter
  const first = u.split(/\s+/)[0] ?? ''
  const bare = first.replace(/[.,!?']+/g, '')
  if (bare in LETTER_WORDS) return LETTER_WORDS[bare] ?? null
  if (/^[a-e]$/i.test(bare)) return bare.toLowerCase().charCodeAt(0) - 97
  // "B." style survived tokenization weirdly — try the whole string
  const whole = u.replace(/[.,!?']+/g, '')
  if (whole in LETTER_WORDS) return LETTER_WORDS[whole] ?? null
  return null
}

/** Remove spoken fillers from an utterance before routing/classification.
 *  "um what is a SIEM" → "what is a SIEM". Pure; collapses the spaces. */
export function stripSpokenFillers(utterance: string): string {
  let u = utterance.toLowerCase()
  // True non-lexical disfluencies anywhere (with adjacent commas).
  // \b anchors keep mid-word hits out: "never" must not lose its "er".
  for (let i = 0; i < 3; i++) {
    const before = u
    u = u.replace(/[,\s]*\b(?:uh+|um+|erm+|er+|hmm+|hm+|ah+|oh+|you know|i mean)\b[,\s]*/g, ' ')
    if (u === before) break
  }
  // Discourse markers only at the start — mid-sentence "like", "right",
  // "ok", "well", "so" carry meaning ("looks like phishing", "right click").
  for (let i = 0; i < 3; i++) {
    const before = u
    u = u.replace(/^[,\s]*(?:(?:like|so|well|okay|ok)\b|right\s*,)[,\s]*/g, '')
    if (u === before) break
  }
  // orphan punctuation from removed fillers
  u = u.replace(/\s*,\s*,+/g, ', ').replace(/^[,\s]+/, '')
  return u.replace(/\s+/g, ' ').trim()
}

/** ASR repair for common mis-hearings in THIS platform's vocabulary.
 *  Applied after filler stripping; each repair is conservative (only
 *  fires when the phrase has no other meaning in the utterance). */
const ASR_REPAIRS: Array<[RegExp, string]> = [
  [/\bsee\s?at\s?and\s?ck\b|\bsee?\s?att\b|\bsi\s?at\b/gi, 'SIEM'], // "see-at" mis-hears
  [/\batt\s?and\s?see\b/gi, 'ATT&CK'],
  [/\bsick\s?attack\b/gi, 'ATT&CK'],
  [/\bdns\b/gi, 'DNS'],
  [/\bi\s?o\s?c\b/gi, 'IOC'],
  [/\bmy\s?dmarc\b/gi, 'DMARC'],
  // v143 PHISHING HOMOPHONES — the highest-traffic teach request in
  // live ASR came back garbled: "teach me how to investigator fishing
  // in Alexis" for "teach me how to investigate phishing analysis".
  // Repaired BEFORE intent routing, topic matching and concept aliases
  // see the text, so all of them read the corrected phrase.
  [/\bfishing\b/gi, 'phishing'], // "fishing"/"phishing" are homophones
  [/\bin\s+alex(?:i|is|ia|a)\b/gi, 'analysis'], // "in Alexis/alexia" ← "analysis"
  [/\balex(?:i|is|ia|a)\b/gi, 'analysis'],
  [/\bstock analyst\b/gi, 'SOC analyst'],
  [/\bhow to investment\b/gi, 'how to investigate'],
  [/\bteach me investment\b/gi, 'teach me investigation'],
  [/\blearn investment\b/gi, 'learn investigation'],
  [/\bs\s+o\s+c\s+l\s+m\b/gi, 'soclm'],
  [/\bs\s+o\s+c\s+l\s+1\b/gi, 'SOC L1'],
  [/\bsoc l one\b/gi, 'SOC L1'],
  // 2026 SOC / SC-200 / ATT&CK v20.2 speech vocabulary repairs
  [/\benter(?:a)?\s+(?:i\s*d|eye\s*dee)\b/gi, 'Entra ID'],
  [/\bdefender\s+x\s*d\s*r\b/gi, 'Defender XDR'],
  [/\bclick\s+fix\b/gi, 'ClickFix'],
  [/\bquish(?:ing)?\b/gi, 'quishing'],
  [/\ba\s*i\s*t\s*m\b/gi, 'AiTM'],
  [/\bd\s*c\s*sync\b/gi, 'DCSync'],
  [/\bkerb(?:ero|era)\s*roasting\b/gi, 'Kerberoasting'],
  [/\bj\s*a\s*4(?:\s*plus)?\b/gi, 'JA4+'],
  [/\byara\s*(?:ex|x)\b/gi, 'YARA-X'],
  [/\bk\s*q\s*l\b/gi, 'KQL'],
  [/\bs\s*p\s*l\b/gi, 'SPL'],
  [/\bcloud\s+trail\b/gi, 'CloudTrail'],
  [/\bsys\s+mon\b/gi, 'Sysmon'],
  [/\bblood\s+hound\b/gi, 'BloodHound'],
  [/\bsuri\s+cata\b/gi, 'Suricata'],
  [/\bzeek\s+log\b/gi, 'Zeek log'],
  [/\bmitre\s+attack\b/gi, 'MITRE ATT&CK'],
  [/\btlp\s+amber\s+strict\b/gi, 'TLP:AMBER+STRICT'],
]

/** Apply ASR repairs (accuracy pass). Returns the cleaned utterance. */
export function repairAsrUtterance(utterance: string): string {
  let u = utterance
  for (const [re, rep] of ASR_REPAIRS) u = u.replace(re, rep)
  return u.replace(/\s+/g, ' ').trim()
}
