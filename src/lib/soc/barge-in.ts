/* v142 BARGE-IN — interruption while the assistant speaks.
 *
 *  RESEARCH → PRACTICE (production voice-agent patterns):
 *  • real barge-in reacts to INTERIM (partial) speech, not final results
 *    (finalization adds 1-2 s — the assistant talks over you otherwise)
 *  • classify real interruption vs. noise/backchannel: a stray "okay"
 *    is not an interruption; "stop", "wait", "hold on" and any burst of
 *    ≥2 distinctive words is
 *  • interrupting = stop playback NOW + the pending turn routes; the
 *    trimmed (never-played) remainder stays out of history
 *
 *  Pure functions, no React — the hub wires them into the live engine.
 */

/** words that mean "give me the floor" even at 1 word — a control verb
 *  spoken while we talk is the clearest interruption signal there is */
const CONTROL_VERBS = new Set([
  'stop', 'wait', 'hold', 'pause', 'no', 'shh', 'hush', 'quiet', 'enough',
  'actually', 'question', 'sorry', 'excuse',
])

/** Soft control words also occur INSIDE teaching text ("Check question:
 *  what three facts…", "sorry" in an example). Their echo must never
 *  kill the paragraph that contains them — only hard stop verbs barge
 *  unconditionally. */
const HARD_CONTROL_VERBS = new Set([
  'stop', 'wait', 'hold', 'pause', 'no', 'shh', 'hush', 'quiet', 'enough',
])

/** fills that trail control verbs ("hold on", "wait a second") — not
 *  distinct content, but they prove the control verb is real */
const GLUE = new Set(['on', 'a', 'the', 'up', 'second', 'sec', 'there', 'it', 'just', 'me', 'please', 'one', 'moment'])

/** words that cannot distinguish echo from user — drop them everywhere */
const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'and', 'or', 'of', 'to', 'in', 'on',
  'it', 'that', 'this', 'we', 'you', 'i', 'for', 'with', 'as', 'at', 'be',
  'not', 'step', 'the', 'uh', 'um', 'oh', 'ah', 'hm', 'okay', 'ok', 'yeah',
  'yes', 'right', 'sure', 'like',
])

export interface BargeContext {
  /** the partial (interim) transcript the mic just produced */
  partial: string
  /** the text of the sentence the assistant is CURRENTLY playing */
  speaking: string | null
  /** how many interim events already ruled echo this turn (escalates the bar) */
  echoStreak?: number
}

/** Is this partial a REAL interruption worth stopping playback for?
 *
 *  Three tests, cheapest first:
 *  1. CONTROL VERB — "stop", "wait", "hold on…" → immediate barge-in.
 *  2. CONTENT BURST — ≥2 distinctive words NOT in the playing sentence
 *     (fresh vocabulary = a human cut in, not the speaker's own echo).
 *  3. ESCALATION — every echo we ruled this turn raises the bar, so a
 *     loop of partial echoes never finally trips the gate.
 */
export function isBargeIn(ctx: BargeContext): boolean {
  const words = (ctx.partial ?? '').toLowerCase().replace(/[.!?]+$/, '').split(/[^a-z0-9']+/).filter(Boolean)
  if (words.length < 1) return false
  if (words.length > 12) return false // long partials = the echo of a long sentence

  const spokenWords = new Set(
    (ctx.speaking ?? '').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean),
  )
  const distinctive = words.filter((w) => w.length > 2 && !STOPWORDS.has(w))
  const fresh = distinctive.filter((w) => !spokenWords.has(w))
  const bar = 2 + (ctx.echoStreak ?? 0)

  // 1. control verb (with its glue, so "hold on" and "wait a second" count)
  for (let i = 0; i < Math.min(3, words.length); i++) {
    if (HARD_CONTROL_VERBS.has(words[i]!)) return true
    if (CONTROL_VERBS.has(words[i]!)) {
      // Soft verb ("question", "sorry", "actually", "excuse"): barge only
      // when it brings fresh content with it. Echo of teaching text that
      // itself says "Check question: what three facts…" carries no fresh
      // words — killing playback there truncated the paragraph mid-way.
      const freshBeyondVerb = fresh.filter((w) => w !== words[i])
      if (words.length === 1) return !spokenWords.has(words[i]!)
      return freshBeyondVerb.length >= 1 && !spokenWords.has(words[i]!)
        ? true
        : freshBeyondVerb.length >= bar
    }
    if (!CONTROL_VERBS.has(words[i]!) && !GLUE.has(words[i]!)) break // leading glue only
  }

  // 2. content burst: distinctive words not present in the playing
  // sentence. Ratio guard: ASR mishears its own echo ("intake" →
  // "in take", "write" → "bright"), minting 2 "fresh" words inside an
  // otherwise verbatim echo. A real interruption is MOSTLY fresh
  // vocabulary; a misheard echo is mostly matching words.
  if (!distinctive.length) return false
  return fresh.length >= bar && fresh.length / distinctive.length >= 0.5
}

/** v142: ECHO check for a partial against the playing sentence — weaker
 *  than the final-result filter (a 2-word partial might legitimately
 *  match), so the caller counts streaks instead of hard-dropping. */
export function partialLooksEcho(partial: string, speaking: string | null): boolean {
  const words = (partial ?? '').toLowerCase().split(/[^a-z0-9']+/).filter((w) => w.length > 2 && !STOPWORDS.has(w))
  if (!words.length) return true // nothing distinctive — treat as noise/echo
  const spoken = new Set((speaking ?? '').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean))
  let hits = 0
  for (const w of words) if (spoken.has(w)) hits++
  return hits === words.length // every distinctive word is in the playing sentence
}
