// ============================================================
// v213 (A1) — PBQ (performance-based question) types.
//
// The 12 interaction types of the PBQ engine, the bank shape and
// the CLIENT-SAFE view (everything the browser may see — the
// rubric NEVER ships; grading is 100% server-side, mirroring the
// exam/quiz answer-key contract the U3 wave established).
//
// Partial credit is the norm: every type scores per interaction
// (per row, per field, per blank, per event…) and the earned
// fraction of a PBQ's `points` is rounded to the nearest quarter.
// ============================================================
import type { ExamCaseFile } from '@/lib/soc/academy-types'

export const PBQ_TYPES = [
  'triage-matrix', 'order-steps', 'ioc-extract', 'email-headers', 'siem-query',
  'packet-read', 'timeline-build', 'severity-assign', 'contain-decide',
  'rule-match', 'config-hardening', 'report-fields',
] as const
export type PbqType = (typeof PBQ_TYPES)[number]

// ---------------- per-type interaction payloads ----------------

/** 1. triage-matrix — classify N alerts (TP / FP / benign) + escalate. */
export interface TriageRow { id: string; label: string; detail?: string }

/** 2. order-steps / 7. timeline-build — sequence items into the correct order. */
export interface OrderItem { id: string; text: string }

/** 3. ioc-extract / 6. packet-read / 4. email-headers (text fields) —
 *  extract typed values from an exhibit. */
export interface ExtractField { key: string; label: string; placeholder?: string }

/** 5. siem-query / 11. config-hardening — pick per blank/setting from options. */
export interface OptionPickField { key: string; label?: string; options: Array<{ id: string; label: string }> }

/** 8. severity-assign — per incident: severity + handling. */
export interface SeverityRow { id: string; label: string; detail?: string }

/** 9. contain-decide — per scenario: choose any of the proposed actions. */
export interface ContainRow { id: string; label: string; detail?: string }
/** structured choice items for contain-decide (A1/A2/… pick lists) */
export interface ContainChoice { id: string; text: string }

/** 10. rule-match — which of the given events match the rule. */
export interface RuleEvent { id: string; text: string }

/** 12. report-fields — structured incident ticket from evidence. */
export interface ReportField { key: string; label: string; placeholder?: string }

// ---------------- bank shape (SERVER-ONLY — the rubric lives here) ----------------
export interface PbqRubric {
  /** triage-matrix: expected class + escalate per row */
  triage?: Record<string, { cls: 'tp' | 'fp' | 'benign'; escalate: boolean }>
  /** order-steps / timeline-build: the correct order (ids) */
  order?: string[]
  /** ioc-extract / packet-read / email-headers: accepted answers per field.
   *  Case-insensitive; whitespace-normalized exact match on ANY of the
   *  accepted strings. */
  fields?: Record<string, string[]>
  /** siem-query / config-hardening: correct option id per blank */
  picks?: Record<string, string>
  /** severity-assign: severity + handling per row */
  severity?: Record<string, { sev: 'critical' | 'high' | 'medium' | 'low'; act: 'escalate' | 'monitor' | 'close' }>
  /** contain-decide: chosen action ids per row (the expected set) */
  contain?: Record<string, string[]>
  /** rule-match: the event ids that match */
  matching?: string[]
  /** report-fields: per field, keyword groups — a field scores when at
   *  least one keyword of EVERY group appears (case-insensitive). */
  report?: Record<string, string[][]>
}

export interface Pbq {
  id: string
  type: PbqType
  topic: string
  /** points this PBQ is worth (fraction earned by partial credit) */
  points: number
  /** the task instruction, e.g. "Classify each alert from the queue below." */
  stem: string
  /** optional scenario + synthetic evidence artifacts (same shape as the
   *  exam case files — the UI already renders it) */
  exhibit?: ExamCaseFile
  /** interaction payload (per type, see the view builders) */
  rows?: Array<TriageRow | SeverityRow | ContainRow>
  choices?: ContainChoice[]
  steps?: OrderItem[]
  events?: RuleEvent[]
  fields?: ExtractField[]
  picks?: OptionPickField[]
  blanks?: Array<{ key: string; before: string; after: string }>
  report?: ReportField[]
  /** SERVER-ONLY explanation shown after grading (with the rubric, never before) */
  explain: string
  /** SERVER-ONLY grading truth — NEVER reaches the browser */
  rubric: PbqRubric
}

export type PbqBank = Pbq[]

// ---------------- client-safe view ----------------
export type PbqView = Omit<Pbq, 'rubric' | 'explain'>

// ---------------- answer shape ----------------
/** One learner's answers for one PBQ. Shape depends on the type:
 *  triage:    { rowId: { cls, escalate } }
 *  order:     string[] (ordered ids)
 *  fields:    { key: string } (free text)
 *  picks:     { key: optionId }
 *  severity:  { rowId: { sev, act } }
 *  contain:   { rowId: string[] }
 *  matching:  string[]
 *  report:    { key: string }
 */
export type PbqAnswer = Record<string, unknown> | string[] | null

export type PbqAnswers = Record<string, PbqAnswer>

// ---------------- grade result ----------------
export interface PbqGrade {
  id: string
  type: PbqType
  earned: number
  possible: number
  /** per-interaction correctness map (row/field/blank ids) */
  detail: Record<string, boolean>
  /** server-authored explanation, unlocked by grading (never before) */
  explain: string
}
