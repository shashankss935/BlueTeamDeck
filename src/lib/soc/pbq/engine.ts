// ============================================================
// v213 (A1) — the PBQ engine: server-side scoring with partial
// credit + the client-safe view builder.
//
// Contract (mirrors the exam answer-key rules the U3 wave set):
//   • toView(pbq) strips the rubric — the browser NEVER sees it;
//     only the interaction payload travels.
//   • gradePbq(pbq, answer) is the ONLY grading path. Every type
//     scores per interaction and the earned fraction of `points`
//     is rounded to the nearest QUARTER (0/0.25/0.5/0.75/1 of the
//     points, no lucky-guess windfalls, no brutal all-or-nothing).
//   • answers of the wrong SHAPE score zero (defensive, never throw).
//
// Anti-exploit scoring (2027-01-02 counts-quality audit §5):
//   • contain-decide: each extra selection costs at least one credit
//     (scaled by want/distractors), so select-all scores 0 on the bank.
//   • report-fields: length cap + per-field distinctness + negation-
//     aware keyword hits + verbatim screen-paste detection, so copying
//     stem+exhibit+labels into every field scores 0.
//   • order/timeline: squared Kendall tau — chance-corrected, a random
//     permutation earns ~5–8% in expectation instead of 50%.
//   • triage-matrix: an untouched Escalate checkbox on a classified row
//     means "do not escalate" (its rendered state), not a wrong answer;
//     escalate credit still requires a classification attempt, so a
//     blank submission earns nothing.
//   • rows (triage/severity/contain) and contain choices are seed-
//     shuffled behind opaque IDs, like steps/events/picks already were.
// ============================================================
import { attemptQuestionOrder, attemptOptionOrder } from '@/lib/soc/attempt-order'
import type { Pbq, PbqView, PbqAnswer, PbqGrade } from './types'

// ---------------- deterministic seeded shuffling + opaque IDs ----------------
function seedNum(base: string, salt: string): string {
  // Deterministic positive 31-bit integer string for attemptQuestionOrder/OptionOrder
  let h = 2166136261
  const s = `${base}:${salt}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  const n = (h >>> 0) % 2147483647
  return String(n === 0 ? 1 : n)
}

function stepMap(pbq: Pbq, seed: string) {
  const steps = pbq.steps ?? []
  const order = attemptQuestionOrder(steps.length, seedNum(seed, `${pbq.id}:steps`))
  return {
    view: order.map((origIdx, dispIdx) => ({ ...steps[origIdx]!, id: `step_${dispIdx}` })),
    toCanonical: new Map<string, string>(order.map((origIdx, dispIdx) => [`step_${dispIdx}`, steps[origIdx]!.id])),
    toOpaque: new Map<string, string>(order.map((origIdx, dispIdx) => [steps[origIdx]!.id, `step_${dispIdx}`])),
  }
}

function eventMap(pbq: Pbq, seed: string) {
  const events = pbq.events ?? []
  const order = attemptQuestionOrder(events.length, seedNum(seed, `${pbq.id}:events`))
  return {
    view: order.map((origIdx, dispIdx) => ({ ...events[origIdx]!, id: `ev_${dispIdx}` })),
    toCanonical: new Map<string, string>(order.map((origIdx, dispIdx) => [`ev_${dispIdx}`, events[origIdx]!.id])),
    toOpaque: new Map<string, string>(order.map((origIdx, dispIdx) => [events[origIdx]!.id, `ev_${dispIdx}`])),
  }
}

/** Seed-shuffle + opaque IDs for any id-bearing list (rows, choices). */
function opaqueMap<T extends { id: string }>(items: T[], seed: string, salt: string, prefix: string) {
  const order = attemptQuestionOrder(items.length, seedNum(seed, salt))
  return {
    view: order.map((origIdx, dispIdx) => ({ ...items[origIdx]!, id: `${prefix}_${dispIdx}` })),
    toCanonical: new Map<string, string>(order.map((origIdx, dispIdx) => [`${prefix}_${dispIdx}`, items[origIdx]!.id])),
    toOpaque: new Map<string, string>(order.map((origIdx, dispIdx) => [items[origIdx]!.id, `${prefix}_${dispIdx}`])),
  }
}

function rowMap(pbq: Pbq, seed: string) {
  return opaqueMap(pbq.rows ?? [], seed, `${pbq.id}:rows`, 'row')
}

function choiceMap(pbq: Pbq, seed: string) {
  return opaqueMap(pbq.choices ?? [], seed, `${pbq.id}:choices`, 'act')
}

function pickMaps(pbq: Pbq, seed: string) {
  const picks = pbq.picks ?? []
  return picks.map((field) => {
    const order = attemptOptionOrder(field.options.length, seedNum(seed, `${pbq.id}:pick:${field.key}`), 0)
    return {
      field: {
        ...field,
        options: order.map((origIdx, dispIdx) => ({ ...field.options[origIdx]!, id: `opt_${dispIdx}` })),
      },
      toCanonical: new Map<string, string>(order.map((origIdx, dispIdx) => [`opt_${dispIdx}`, field.options[origIdx]!.id])),
      toOpaque: new Map<string, string>(order.map((origIdx, dispIdx) => [field.options[origIdx]!.id, `opt_${dispIdx}`])),
    }
  })
}

// ---------------- client-safe view ----------------
export function pbqToView(pbq: Pbq, seed?: string): PbqView {
  // rubric AND explanation are server-only — the explanation ships with the
  // grade result, exactly like exam/quiz `explain` fields
  const { rubric: _rubric, explain: _explain, ...view } = pbq
  if (!seed) return view
  const out: PbqView = { ...view }
  if (pbq.steps?.length && (pbq.type === 'order-steps' || pbq.type === 'timeline-build')) {
    out.steps = stepMap(pbq, seed).view
  }
  if (pbq.events?.length && pbq.type === 'rule-match') {
    out.events = eventMap(pbq, seed).view
  }
  if (pbq.picks?.length && (pbq.type === 'siem-query' || pbq.type === 'config-hardening')) {
    out.picks = pickMaps(pbq, seed).map((m) => m.field)
  }
  // rows/choices were served in authored order — position heuristics
  // (first rows escalate, A1/A2 always correct) scored 76–100% in the
  // audit. Shuffle + opaque IDs break the positional tell.
  if (pbq.rows?.length && (pbq.type === 'triage-matrix' || pbq.type === 'severity-assign' || pbq.type === 'contain-decide')) {
    out.rows = rowMap(pbq, seed).view
  }
  if (pbq.choices?.length && pbq.type === 'contain-decide') {
    out.choices = choiceMap(pbq, seed).view
  }
  return out
}

/** Invert opaque attempt IDs back to canonical bank IDs before grading. */
export function canonicalizePbqAnswer(pbq: Pbq, seed: string | undefined, answer: PbqAnswer): PbqAnswer {
  if (!seed || answer == null) return answer
  if ((pbq.type === 'order-steps' || pbq.type === 'timeline-build') && pbq.steps?.length && Array.isArray(answer)) {
    const map = stepMap(pbq, seed).toCanonical
    return answer.map((id) => (typeof id === 'string' ? (map.get(id) ?? id) : String(id)))
  }
  if (pbq.type === 'rule-match' && pbq.events?.length && Array.isArray(answer)) {
    const map = eventMap(pbq, seed).toCanonical
    return answer.map((id) => (typeof id === 'string' ? (map.get(id) ?? id) : String(id)))
  }
  if ((pbq.type === 'siem-query' || pbq.type === 'config-hardening') && pbq.picks?.length && isObj(answer)) {
    const maps = pickMaps(pbq, seed)
    const out: Record<string, unknown> = {}
    for (const m of maps) {
      const val = answer[m.field.key]
      out[m.field.key] = typeof val === 'string' ? (m.toCanonical.get(val) ?? val) : val
    }
    return out
  }
  if ((pbq.type === 'triage-matrix' || pbq.type === 'severity-assign') && pbq.rows?.length && isObj(answer)) {
    const map = rowMap(pbq, seed).toCanonical
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(answer)) out[map.get(key) ?? key] = val
    return out
  }
  if (pbq.type === 'contain-decide' && (pbq.rows?.length || pbq.choices?.length) && isObj(answer)) {
    const rows = rowMap(pbq, seed).toCanonical
    const choices = choiceMap(pbq, seed).toCanonical
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(answer)) {
      out[rows.get(key) ?? key] = Array.isArray(val)
        ? val.map((id) => (typeof id === 'string' ? (choices.get(id) ?? id) : String(id)))
        : val
    }
    return out
  }
  return answer
}

/** Map canonical bank IDs into opaque attempt IDs (for server-side tests). */
export function opaquePbqIds(pbq: Pbq, seed: string) {
  return {
    steps: pbq.steps?.length ? stepMap(pbq, seed).toOpaque : new Map<string, string>(),
    events: pbq.events?.length ? eventMap(pbq, seed).toOpaque : new Map<string, string>(),
    picks: Object.fromEntries(pickMaps(pbq, seed).map((m) => [m.field.key, m.toOpaque])),
    rows: pbq.rows?.length ? rowMap(pbq, seed).toOpaque : new Map<string, string>(),
    choices: pbq.choices?.length ? choiceMap(pbq, seed).toOpaque : new Map<string, string>(),
  }
}

// ---------------- helpers ----------------
const norm = (v: unknown): string =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').toLowerCase() : ''

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** nearest-quarter rounding of earned points */
const quarter = (fraction: number, points: number): number =>
  Math.round(fraction * points * 4) / 4

// ---------------- per-type scorers ----------------
type Scorer = (pbq: Pbq, answer: PbqAnswer) => { got: number; total: number; detail: Record<string, boolean> }

/** 1. triage-matrix — per row: class (1 pt) + escalate (1 pt).
 *  The Escalate control is a checkbox: on a row the learner classified,
 *  an untouched (missing) escalate is the rendered unchecked state —
 *  an explicit "do not escalate" — not a wrong answer (audit §5: the
 *  old explicit-boolean requirement capped perfect classification at
 *  exactly 50%). Escalate credit is gated on a classification attempt,
 *  so a blank row earns nothing either way. */
const scoreTriage: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.triage ?? {}
  const rows = pbq.rows ?? []
  const a = isObj(answer) ? answer : {}
  let got = 0, total = 0
  const detail: Record<string, boolean> = {}
  for (const row of rows) {
    const want = rubric[row.id]
    if (!want) continue
    const cell = isObj(a[row.id]) ? a[row.id] as Record<string, unknown> : null
    total += 2
    const answered = Boolean(cell && typeof cell.cls === 'string' && cell.cls.trim().length > 0)
    const clsOk = answered && cell!.cls === want.cls
    const escValue: boolean | null = !answered
      ? null
      : typeof cell!.escalate === 'boolean' ? cell!.escalate : false
    const escOk = escValue !== null && escValue === want.escalate
    if (clsOk) got++
    if (escOk) got++
    detail[`${row.id}:cls`] = clsOk
    detail[`${row.id}:escalate`] = escOk
  }
  return { got, total, detail }
}

/** 2/7. order-steps + timeline-build — chance-corrected Kendall tau.
 *  Raw pairwise credit pays a random permutation 50% in expectation
 *  (audit §5). Scoring max(0, tau)^2 keeps exact order at 100% and
 *  reversed/blank at 0%, while a random permutation earns only
 *  Var(tau)/2 in expectation (~6% at n=6, ~8% at n=5) and P(≥60%)
 *  drops from ~36–41% to under 5%. A single adjacent swap still earns
 *  high partial credit at bank sizes (n=6: tau 13/15 → 75%). */
const scoreOrder: Scorer = (pbq, answer) => {
  const want = pbq.rubric.order ?? []
  const items = pbq.steps ?? []
  const n = items.length
  const totalPairs = n >= 2 ? (n * (n - 1)) / 2 : 1
  if (!Array.isArray(answer) || answer.length !== n || new Set(answer.map(String)).size !== n) {
    return { got: 0, total: totalPairs, detail: {} }
  }
  const wantPos = new Map(want.map((id, i) => [id, i] as const))
  if (answer.some((id) => !wantPos.has(id as string))) {
    return { got: 0, total: totalPairs, detail: {} }
  }
  if (n === 0) return { got: 0, total: 1, detail: {} }
  if (n === 1) return { got: 1, total: 1, detail: { [String(answer[0])]: true } }
  let correctPairs = 0
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (wantPos.get(answer[i] as string)! < wantPos.get(answer[j] as string)!) correctPairs++
    }
  }
  const tau = (2 * correctPairs - totalPairs) / totalPairs
  const got = totalPairs * Math.max(0, tau) ** 2
  const detail: Record<string, boolean> = {}
  answer.forEach((id, i) => {
    detail[String(id)] = wantPos.get(id as string) === i
  })
  return { got, total: totalPairs, detail }
}

/** 3/4/6. typed-field extraction — per field: any accepted spelling. */
const scoreFields: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.fields ?? {}
  const a = isObj(answer) ? answer : {}
  const keys = Object.keys(rubric)
  let got = 0
  const detail: Record<string, boolean> = {}
  for (const key of keys) {
    const accepted = rubric[key]!.map(norm)
    const ok = accepted.includes(norm(a[key]))
    detail[key] = ok
    if (ok) got++
  }
  return { got, total: Math.max(1, keys.length), detail }
}

/** 5/11. option picks (siem-query blanks / hardening settings). */
const scorePicks: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.picks ?? {}
  const a = isObj(answer) ? answer : {}
  const keys = Object.keys(rubric)
  let got = 0
  const detail: Record<string, boolean> = {}
  for (const key of keys) {
    const ok = a[key] === rubric[key]
    detail[key] = ok
    if (ok) got++
  }
  return { got, total: Math.max(1, keys.length), detail }
}

/** 8. severity-assign — per row: severity (1) + handling (1). */
const scoreSeverity: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.severity ?? {}
  const rows = pbq.rows ?? []
  const a = isObj(answer) ? answer : {}
  let got = 0, total = 0
  const detail: Record<string, boolean> = {}
  for (const row of rows) {
    const want = rubric[row.id]
    if (!want) continue
    const cell = isObj(a[row.id]) ? a[row.id] as Record<string, unknown> : {}
    total += 2
    const sevOk = cell.sev === want.sev
    const actOk = cell.act === want.act
    if (sevOk) got++
    if (actOk) got++
    detail[`${row.id}:sev`] = sevOk
    detail[`${row.id}:act`] = actOk
  }
  return { got, total, detail }
}

/** 9. contain-decide — partial credit per expected action minus an
 *  overreach penalty per incorrect extra action. The penalty is at
 *  least one full credit and scales as want/distractors (the Youden
 *  TPR−FPR rate), so selecting every choice nets exactly 0 on any
 *  item with distractors — the old flat 0.5 paid select-all 75–90%
 *  (audit §5). Blank = 0, exact = 100%; honest near-misses keep
 *  partial credit (want 4 of 6, pick 3 right + none wrong = 75%). */
const scoreContain: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.contain ?? {}
  const rows = pbq.rows ?? []
  const a = isObj(answer) ? answer : {}
  let got = 0, total = 0
  const detail: Record<string, boolean> = {}
  for (const row of rows) {
    const want = rubric[row.id]
    if (!want || !want.length) continue
    const chosen = Array.isArray(a[row.id]) ? (a[row.id] as unknown[]) : []
    const wantSet = new Set(want)
    const chosenSet = new Set(chosen.map(String))
    let hits = 0, extra = 0
    for (const v of chosenSet) {
      if (wantSet.has(v)) hits++
      else extra++
    }
    const distractors = (pbq.choices?.length ?? 0) - wantSet.size
    const penalty = distractors > 0 ? Math.max(1, wantSet.size / distractors) : 2
    const rowScore = Math.max(0, hits - extra * penalty)
    got += rowScore
    total += wantSet.size
    detail[row.id] = extra === 0 && hits === wantSet.size
  }
  return { got, total: Math.max(1, total), detail }
}

/** 10. rule-match — TP minus FP over expected matches (clamped at 0).
 *  Blank submissions score 0, selecting everything scores ~0, exact = 100%. */
const scoreMatching: Scorer = (pbq, answer) => {
  const want = new Set(pbq.rubric.matching ?? [])
  const events = pbq.events ?? []
  const pickedList = Array.isArray(answer) ? answer.map(String) : []
  const chosen = new Set(pickedList)
  const detail: Record<string, boolean> = {}
  if (pickedList.length === 0 && want.size > 0) {
    for (const ev of events) detail[ev.id] = false
    return { got: 0, total: want.size, detail }
  }
  let tp = 0, fp = 0
  for (const ev of events) {
    const expected = want.has(ev.id)
    const picked = chosen.has(ev.id)
    detail[ev.id] = expected === picked
    if (expected && picked) tp++
    if (!expected && picked) fp++
  }
  if (want.size === 0) return { got: chosen.size === 0 && Array.isArray(answer) ? 1 : 0, total: 1, detail }
  const got = Math.max(0, tp - fp)
  return { got, total: want.size, detail }
}

/** 12. report-fields — a field scores when every keyword group has a
 *  non-negated hit, subject to anti-paste guards (audit §5: copying
 *  stem+exhibit+labels into every field scored mean 90.5%):
 *   • length cap — a ticket field is a line or two, not the screen;
 *   • distinctness — near-duplicate long fields (the same paste in
 *     every box) all lose credit; short fields are exempt because two
 *     honest one/two-word answers can legitimately coincide;
 *   • verbatim-paste detection — a field whose 4-word sequences mostly
 *     appear verbatim in stem/exhibit/labels is copied, not written;
 *   • negation — "no evidence of exfiltration" must not satisfy an
 *     exfiltration keyword group. */
export const REPORT_FIELD_MAX_CHARS = 300

const REPORT_NEGATIONS = new Set([
  'not', 'no', 'never', 'none', 'neither', 'nor', 'without', 'absent',
  // (tokenizer splits contractions: "isn't" arrives as isn + t)
  'isn', 'isnt', 'didn', 'didnt', 'doesn', 'doesnt', 'don', 'dont',
  'cant', 'cannot', 'wont', 'ruled', 'excluded',
])

const reportTokens = (text: string): string[] =>
  text.match(/[a-z0-9][a-z0-9._/-]*/g) ?? []

/** True when `kw` occurs in normalized `text` outside a negation scope. */
function keywordHit(text: string, kw: string): boolean {
  const needle = norm(kw)
  if (!needle) return false
  let from = 0
  for (;;) {
    const idx = text.indexOf(needle, from)
    if (idx < 0) return false
    from = idx + needle.length
    // negation before the hit, inside the same clause (last 5 tokens)
    const before = text.slice(Math.max(0, idx - 64), idx)
    const clause = (before.split(/[.;:\n]/).pop() ?? '').replace(/\bnot only\b/g, '')
    const negatedBefore = reportTokens(clause).slice(-5).some((t) => REPORT_NEGATIONS.has(t))
    // explicit retraction right after the hit ("compromise ruled out")
    const after = (text.slice(from, from + 40).split(/[.;:\n]/)[0] ?? '')
    const negatedAfter = /\b(ruled out|excluded|not (found|seen|observed|detected)|no evidence)\b/.test(after)
    if (!negatedBefore && !negatedAfter) return true
  }
}

const shingles = (tokens: string[], size = 4): string[] => {
  const out: string[] = []
  for (let i = 0; i + size <= tokens.length; i++) out.push(tokens.slice(i, i + size).join(' '))
  return out
}

const scoreReport: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.report ?? {}
  const a = isObj(answer) ? answer : {}
  const keys = Object.keys(rubric)
  const texts = new Map(keys.map((key) => [key, norm(a[key])] as const))
  const tokenLists = new Map(keys.map((key) => [key, reportTokens(texts.get(key)!)] as const))

  // distinctness: near-duplicate long fields are one paste, not N answers
  const duplicated = new Set<string>()
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const aToks = tokenLists.get(keys[i]!)!
      const bToks = tokenLists.get(keys[j]!)!
      if (aToks.length < 4 || bToks.length < 4) continue
      const aSet = new Set(aToks)
      const bSet = new Set(bToks)
      let shared = 0
      for (const t of aSet) if (bSet.has(t)) shared++
      const jaccard = shared / (aSet.size + bSet.size - shared)
      const containment = shared / Math.min(aSet.size, bSet.size)
      if (jaccard >= 0.6 || containment >= 0.85) {
        duplicated.add(keys[i]!)
        duplicated.add(keys[j]!)
      }
    }
  }

  // verbatim screen text the learner could copy instead of writing
  const screen = norm([
    pbq.stem,
    pbq.exhibit?.scenario ?? '',
    ...(pbq.exhibit?.artifacts ?? []).flatMap((art) => [art.label, art.content]),
    ...(pbq.report ?? []).map((f) => f.label),
  ].join(' '))
  const screenShingles = new Set(shingles(reportTokens(screen)))

  let got = 0
  const detail: Record<string, boolean> = {}
  for (const key of keys) {
    const groups = rubric[key]!
    const text = texts.get(key)!
    const tokens = tokenLists.get(key)!
    const fieldShingles = shingles(tokens)
    const copied = tokens.length >= 8 && fieldShingles.length > 0 &&
      fieldShingles.filter((s) => screenShingles.has(s)).length / fieldShingles.length >= 0.7
    const ok = text.length > 0 &&
      text.length <= REPORT_FIELD_MAX_CHARS &&
      !duplicated.has(key) &&
      !copied &&
      groups.every((grp) => grp.some((kw) => keywordHit(text, kw)))
    detail[key] = ok
    if (ok) got++
  }
  return { got, total: Math.max(1, keys.length), detail }
}

const SCORERS: Record<string, Scorer> = {
  'triage-matrix': scoreTriage,
  'order-steps': scoreOrder,
  'ioc-extract': scoreFields,
  'email-headers': scoreFields,
  'siem-query': scorePicks,
  'packet-read': scoreFields,
  'timeline-build': scoreOrder,
  'severity-assign': scoreSeverity,
  'contain-decide': scoreContain,
  'rule-match': scoreMatching,
  'config-hardening': scorePicks,
  'report-fields': scoreReport,
}

// ---------------- the one grading entry point ----------------
export function gradePbq(pbq: Pbq, answer: PbqAnswer): PbqGrade {
  const scorer = SCORERS[pbq.type]
  const { got, total, detail } = scorer ? scorer(pbq, answer) : { got: 0, total: 1, detail: {} }
  const earned = total > 0 ? quarter(got / total, pbq.points) : 0
  return {
    id: pbq.id,
    type: pbq.type,
    earned: Math.min(earned, pbq.points),
    possible: pbq.points,
    detail,
    explain: pbq.explain,
  }
}

/** Grade a served set of PBQs (bank keyed by id) against the answers. */
export function gradePbqSet(bank: Pbq[], answers: Record<string, PbqAnswer>): PbqGrade[] {
  return bank.map((p) => gradePbq(p, answers[p.id] ?? null))
}
