// ============================================================
// SOC Simulator — Case Study Export (v173, P5)
// ------------------------------------------------------------
// Exports a completed learner investigation as a structured, readable
// case study: the scenario, the structured ticket, the pinned evidence,
// the actions (with authority annotations), the verification chat, the
// rubric grade with per-area breakdown, and the lessons block.
// Consumers: a Markdown export (download) and a JSON export (archive).
// Pure module — the route + UI call it with a hydrated session.
// ============================================================

import type { PinnedEvidence, StructuredTicket, GradeResult } from '@/lib/soc/investigation-session'
import { authorityOf } from '@/lib/soc/investigation-session'

export interface CaseStudyInput {
  scope: { sessionId: string; scenarioId: string; attemptId: string; mode: string }
  openedAt: string
  ticket?: StructuredTicket
  pins: PinnedEvidence[]
  actions: string[]
  chat: string[]
  grade?: GradeResult
  verdict?: string
  meta?: { learner?: string; exportedAt?: string }
}

export interface CaseStudy {
  title: string
  sections: Array<{ heading: string; lines: string[] }>
}

const fmtKind = (k: string) => k.replace(/[-_]/g, ' ')

export function buildCaseStudyMarkdown(input: CaseStudyInput): string {
  const g = input.grade
  const L: string[] = []
  L.push(`# Case study — ${input.scope.scenarioId}`)
  L.push('')
  L.push(`> attempt \`${input.scope.attemptId}\` · mode ${input.scope.mode} · opened ${input.openedAt}${input.meta?.learner ? ` · analyst ${input.meta.learner}` : ''}`)
  L.push('')
  L.push('## The ticket (as the analyst filed it)')
  if (input.ticket) {
    const t = input.ticket
    L.push(`- **Who:** ${t.who || '—'}`)
    L.push(`- **What:** ${t.what || '—'}`)
    L.push(`- **When:** ${t.when || '—'}`)
    L.push(`- **Where:** ${t.where || '—'}`)
    L.push(`- **Why:** ${t.why || '—'}`)
    L.push(`- **IOCs:** ${t.iocs.join(', ') || 'none recorded'}`)
    L.push(`- **Next action:** ${t.nextAction || '—'}`)
  } else {
    L.push('_No structured ticket saved for this attempt._')
  }
  L.push('')
  L.push('## Evidence pinned during the investigation')
  if (input.pins.length) {
    for (const p of input.pins) {
      L.push(`- **${p.label}** (${fmtKind(p.kind)}, ${p.relevance}) — ${p.detail}`)
    }
  } else {
    L.push('_No evidence pinned._')
  }
  L.push('')
  L.push('## Actions taken (authority-annotated)')
  if (input.actions.length) {
    for (const a of input.actions) {
      const auth = authorityOf(a)
      L.push(`- \`${a}\`${auth ? ` — ${auth.cls}${auth.cls === 'escalate-only' ? ' ⚠ over-authority' : ''}` : ''}`)
    }
  } else {
    L.push('_No actions recorded._')
  }
  L.push('')
  L.push('## Verification chat')
  if (input.chat.length) {
    for (const q of input.chat) L.push(`- asked \`${q}\``)
  } else {
    L.push('_No user/IT verification questions asked._')
  }
  L.push('')
  L.push('## Outcome & rubric')
  L.push(`- **Verdict:** ${input.verdict ?? (g ? (g.breakdown.find((b) => b.area === 'verdict')?.note ?? '—') : '—')}`)
  if (g) {
    L.push(`- **Total:** ${g.total}/100`)
    for (const b of g.breakdown) {
      L.push(`  - ${b.area}: ${b.score}${b.max ? `/${b.max}` : ''} — ${b.note}`)
    }
    if (g.overContainmentPenalty > 0) L.push(`- **Over-containment penalty:** −${g.overContainmentPenalty} (authority discipline)`)
  } else {
    L.push('_Not graded (attempt closed without a rubric run)._')
  }
  L.push('')
  L.push('_Exported from the BlueTeamDeck SOC training simulator — learner-produced artifacts only; grading is the server-side deterministic rubric._')
  return L.join('\n')
}

export function buildCaseStudyJson(input: CaseStudyInput): Record<string, unknown> {
  return {
    kind: 'soc-case-study',
    v: 1,
    scope: input.scope,
    openedAt: input.openedAt,
    verdict: input.verdict ?? null,
    ticket: input.ticket ?? null,
    pins: input.pins,
    actions: input.actions.map((a) => ({ action: a, authority: authorityOf(a)?.cls ?? null })),
    chat: input.chat,
    grade: input.grade ?? null,
    exportedAt: input.meta?.exportedAt ?? new Date().toISOString(),
  }
}
