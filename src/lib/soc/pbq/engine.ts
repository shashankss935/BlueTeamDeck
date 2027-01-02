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
import type { Pbq, PbqView, PbqAnswer, PbqGrade } from './types'

// ---------------- client-safe view ----------------
export function pbqToView(pbq: Pbq): PbqView {
  // rubric AND explanation are server-only — the explanation ships with the
  // grade result, exactly like exam/quiz `explain` fields
  const { rubric: _rubric, explain: _explain, ...view } = pbq
  return view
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

/** 1. triage-matrix — per row: class (1 pt) + escalate (1 pt). */
const scoreTriage: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.triage ?? {}
  const rows = pbq.rows ?? []
  const a = isObj(answer) ? answer : {}
  let got = 0, total = 0
  const detail: Record<string, boolean> = {}
  for (const row of rows) {
    const want = rubric[row.id]
    if (!want) continue
    const cell = isObj(a[row.id]) ? a[row.id] as Record<string, unknown> : {}
    total += 2
    const clsOk = cell.cls === want.cls
    const escOk = !!cell.escalate === want.escalate
    if (clsOk) got++
    if (escOk) got++
    detail[`${row.id}:cls`] = clsOk
    detail[`${row.id}:escalate`] = escOk
  }
  return { got, total, detail }
}

/** 2/7. order-steps + timeline-build — adjacent-pair partial credit:
 *  each correctly adjacent pair in the submitted sequence earns one
 *  step (M-1 pairs + first-position bonus; a perfect order is full). */
const scoreOrder: Scorer = (pbq, answer) => {
  const want = pbq.rubric.order ?? []
  const items = pbq.steps ?? []
  const total = Math.max(1, items.length)
  if (!Array.isArray(answer) || answer.length !== items.length || items.length === 0) {
    return { got: 0, total, detail: {} }
  }
  const pos = new Map(want.map((id, i) => [id, i] as const))
  const seen = new Set<string>()
  for (const raw of answer) {
    const id = String(raw)
    if (!pos.has(id) || seen.has(id)) return { got: 0, total, detail: {} }
    seen.add(id)
  }
  let got = 0
  const detail: Record<string, boolean> = {}
  // First-position bonus (1 step) + each correctly adjacent pair (M-1 steps)
  const firstId = String(answer[0])
  const firstOk = pos.get(firstId) === 0
  detail[firstId] = firstOk
  if (firstOk) got++
  for (let i = 1; i < answer.length; i++) {
    const prevPos = pos.get(String(answer[i - 1]))!
    const curId = String(answer[i])
    const curPos = pos.get(curId)!
    const ok = curPos === prevPos + 1
    detail[curId] = ok
    if (ok) got++
  }
  return { got, total, detail }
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

/** 9. contain-decide — per row: the chosen set vs the expected set. */
const scoreContain: Scorer = (pbq, answer) => {
  const rubric = pbq.rubric.contain ?? {}
  const rows = pbq.rows ?? []
  const a = isObj(answer) ? answer : {}
  let got = 0, total = 0
  const detail: Record<string, boolean> = {}
  for (const row of rows) {
    const want = rubric[row.id]
    if (!want) continue
    total++
    const chosen = Array.isArray(a[row.id]) ? (a[row.id] as unknown[]) : []
    const wantSet = new Set(want)
    const chosenSet = new Set(chosen.map(String))
    const ok = wantSet.size === chosenSet.size && [...wantSet].every((v) => chosenSet.has(v))
    detail[row.id] = ok
    if (ok) got++
  }
  return { got, total, detail }
}

/** 10. rule-match — per event: in the matching set or not. */
const scoreMatching: Scorer = (pbq, answer) => {
  const want = new Set(pbq.rubric.matching ?? [])
  const events = pbq.events ?? []
  const chosen = new Set((Array.isArray(answer) ? answer : []).map(String))
  let got = 0
  const detail: Record<string, boolean> = {}
  for (const ev of events) {
    const expected = want.has(ev.id)
    const picked = chosen.has(ev.id)
    const ok = expected === picked
    detail[ev.id] = ok
    if (ok) got++
  }
  return { got, total: Math.max(1, events.length), detail }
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
