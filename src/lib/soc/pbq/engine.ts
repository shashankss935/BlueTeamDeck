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
  return answer
}

/** Map canonical bank IDs into opaque attempt IDs (for server-side tests). */
export function opaquePbqIds(pbq: Pbq, seed: string) {
  return {
    steps: pbq.steps?.length ? stepMap(pbq, seed).toOpaque : new Map<string, string>(),
    events: pbq.events?.length ? eventMap(pbq, seed).toOpaque : new Map<string, string>(),
    picks: Object.fromEntries(pickMaps(pbq, seed).map((m) => [m.field.key, m.toOpaque])),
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
 *  Blank/missing escalate NEVER earns default credit for false rows. */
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
    const escOk = cell !== null && typeof cell.escalate === 'boolean' && cell.escalate === want.escalate
    if (clsOk) got++
    if (escOk) got++
    detail[`${row.id}:cls`] = clsOk
    detail[`${row.id}:escalate`] = escOk
  }
  return { got, total, detail }
}

/** 2/7. order-steps + timeline-build — Kendall-tau pairwise relative-order
 *  credit: every pair (i < j) ordered correctly earns 1 point (exact order
 *  scores 100%, blank or reversed scores 0%, a single adjacent swap gets
 *  fair high partial credit instead of losing two exact slots). */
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
  let got = 0
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (wantPos.get(answer[i] as string)! < wantPos.get(answer[j] as string)!) got++
    }
  }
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

/** 9. contain-decide — partial credit per expected action minus a 0.5
 *  overreach penalty per incorrect extra action (blank = 0, exact = 100%). */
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
    const rowScore = Math.max(0, hits - extra * 0.5)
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

/** 12. report-fields — a field scores when every keyword group has a hit. */
const scoreReport: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.report ?? {}
  const a = isObj(answer) ? answer : {}
  const keys = Object.keys(rubric)
  let got = 0
  const detail: Record<string, boolean> = {}
  for (const key of keys) {
    const groups = rubric[key]!
    const text = norm(a[key])
    const ok = groups.every((grp) => grp.some((kw) => text.includes(norm(kw))))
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
