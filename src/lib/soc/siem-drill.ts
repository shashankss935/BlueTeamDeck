// ============================================================
// SOC Simulator — SIEM fill-in-the-blank drills (v169, P4)
// ------------------------------------------------------------
// Teaches query-crafting the way blue-team leads actually drill it:
// an English detection goal, a query with BLANKS, and deterministic
// grading of what the learner typed. No AI-only grading — the grader
// canonicalizes whitespace/casing and accepts listed equivalents.
//
// The drills run against the SAME runSiemQuery engine the terminal
// uses, so a completed drill is a real, runnable query.
// ============================================================

import { runSiemQuery, type QueryableAlert } from './shared/siem-query'

export interface DrillBlank {
  /** canonical answer (what makes the query work). */
  answer: string
  /** accepted alternates (SPL vs KQL spellings etc.). */
  alternates?: string[]
  /** the hint shown after a wrong attempt (never the answer). */
  hint: string
}

export interface SiemDrill {
  id: string
  /** the detection goal, in analyst English. */
  goal: string
  /** the query template with ___ blanks. */
  template: string
  blanks: DrillBlank[]
  /** what the completed query should return — the checkable effect. */
  expectMatched: (n: number) => boolean
  level: 'L1' | 'L2' | 'L3'
}

export const SIEM_DRILLS: SiemDrill[] = [
  {
    id: 'drill-sev-count',
    goal: 'Count every alert by severity — the first report every SOC lead asks for.',
    template: 'index=* | stats ___ by ___',
    blanks: [
      { answer: 'count', hint: 'the stats aggregation that tallies rows' },
      { answer: 'severity', hint: 'the grouping field — the severity column' },
    ],
    expectMatched: (n) => n >= 1,
    level: 'L1',
  },
  {
    id: 'drill-critical-only',
    goal: 'Filter to Critical alerts only — the queue you work first.',
    template: 'index=* ___=Critical',
    blanks: [
      { answer: 'severity', alternates: ['sev'], hint: 'which field holds Critical?' },
    ],
    expectMatched: (n) => n >= 0, // depends on pool; effect checked by query validity + grading
    level: 'L1',
  },
  {
    id: 'drill-failed-logins',
    goal: 'Find failed authentication events in the auth index.',
    template: 'index=auth ___=Failed',
    blanks: [
      { answer: 'status', alternates: ['result', 'action'], hint: 'auth logs carry a status/result field' },
    ],
    expectMatched: (n) => n >= 0,
    level: 'L2',
  },
  {
    id: 'drill-top-hosts',
    goal: 'Rank hosts by alert volume — top talkers for the daily standup.',
    template: 'index=* | stats count by host | sort -___',
    blanks: [
      { answer: 'count', hint: 'sort by the aggregated tally column, descending' },
    ],
    expectMatched: (n) => n >= 1,
    level: 'L2',
  },
  {
    id: 'drill-beacon-dedup',
    goal: 'Deduplicate recurring beacon alerts so the queue shows one row per source.',
    template: 'index=net | stats count by srcIP | ___ 1',
    blanks: [
      { answer: 'limit', alternates: ['head', 'top'], hint: 'cap the result rows' },
    ],
    expectMatched: (n) => n >= 1,
    level: 'L3',
  },
]

/** Canonicalize a typed answer: case, padding, and inner runs of spaces. */
function canon(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

export interface BlankGrade {
  index: number
  correct: boolean
  /** feedback WITHOUT revealing the answer when wrong. */
  feedback: string
}

export function gradeBlank(blank: DrillBlank, typed: string): BlankGrade {
  const c = canon(typed)
  const ok = c === canon(blank.answer) || (blank.alternates ?? []).some((a) => canon(a) === c)
  return {
    index: -1,
    correct: ok,
    feedback: ok
      ? 'correct'
      : typed.trim().length === 0
        ? 'blank — type the field or command this gap needs'
        : `not quite — ${blank.hint}`,
  }
}

export interface DrillGrade {
  allCorrect: boolean
  blanks: BlankGrade[]
  /** the fully-assembled query after filling (only meaningful when allCorrect). */
  assembled: string
  /** running the assembled query over the pool — effect check. */
  runs: boolean
  matched: number
}

/** Fill the template with typed answers (___ → typed text). */
export function assembleQuery(template: string, typed: string[]): string {
  let i = 0
  return template.replace(/___/g, () => typed[i++] ?? '')
}

export function gradeDrill(drill: SiemDrill, typed: string[], pool: QueryableAlert[]): DrillGrade {
  const blanks = drill.blanks.map((b, i) => {
    const g = gradeBlank(b, typed[i] ?? '')
    return { ...g, index: i }
  })
  const allCorrect = blanks.every((b) => b.correct)
  const assembled = assembleQuery(drill.template, typed)
  let runs = false
  let matched = -1
  if (allCorrect) {
    const r = runSiemQuery(pool, assembled)
    runs = r.ok
    if (r.ok) {
      matched = r.meta.matched
      // effect check: the drill's stated expectation against the real pool
      runs = drill.expectMatched(matched)
    }
  }
  return { allCorrect, blanks, assembled, runs, matched }
}
