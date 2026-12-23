// ============================================================
// v173 (P5) — case study export tests: markdown structure,
// authority annotations, grade breakdown rendering, JSON shape.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { buildCaseStudyMarkdown, buildCaseStudyJson, type CaseStudyInput } from '../src/lib/soc/case-study'
import { gradeInvestigation } from '../src/lib/soc/investigation-session'

const grade = gradeInvestigation({
  ticket: { who: 'j.doe', what: 'impossible travel', when: '2026-12-04T02:14Z', where: 'VPN', why: 'geo', iocs: ['198.51.100.23'], nextAction: 'escalate' },
  verdict: 'TP',
  pinned: [{ id: 'p1', kind: 'log', label: 'auth line', detail: 'geo mismatch', relevance: 'core', pinnedAt: new Date().toISOString() }],
  actions: ['disable-account', 'isolate-tier0'],
  blueprint: { expectedVerdict: 'TP', coreEvidenceKinds: ['log'], supportingEvidenceKinds: ['intel'], expectedActions: ['disable-account'], overContainmentActions: ['isolate-tier0'] },
})

const input: CaseStudyInput = {
  scope: { sessionId: 'sess-1', scenarioId: 'scn-impossible-travel', attemptId: 'att-1', mode: 'exam' },
  openedAt: '2026-12-04T02:00:00Z',
  ticket: { who: 'j.doe (finance)', what: 'impossible-travel sign-in then stager', when: '2026-12-04 02:14 UTC', where: 'VPN → Frankfurt', why: 'geo impossible vs baseline', iocs: ['198.51.100.23'], nextAction: 'disable pending L2 sign-off' },
  pins: [
    { id: 'p1', kind: 'log', label: 'auth log line', detail: '12 failed → success 02:14', relevance: 'core', pinnedAt: '2026-12-04T02:02:00Z' },
    { id: 'p2', kind: 'intel', label: 'IP rep', detail: 'malicious host', relevance: 'supporting', pinnedAt: '2026-12-04T02:05:00Z' },
  ],
  actions: ['disable-account', 'isolate-tier0'],
  chat: ['vq-active', 'vq-mfa'],
  grade,
  verdict: 'TP',
  meta: { learner: 'analyst-7' },
}

describe('v173 case study export', () => {
  test('markdown carries every section + the rubric breakdown + penalty', () => {
    const md = buildCaseStudyMarkdown(input)
    expect(md).toContain('# Case study — scn-impossible-travel')
    expect(md).toContain('## The ticket (as the analyst filed it)')
    expect(md).toContain('**Who:** j.doe (finance)')
    expect(md).toContain('198.51.100.23')
    expect(md).toContain('## Evidence pinned during the investigation')
    expect(md).toContain('auth log line')
    expect(md).toContain('## Actions taken (authority-annotated)')
    expect(md).toContain('requires-approval')
    expect(md).toContain('escalate-only') // the Tier-0 isolation annotated
    expect(md).toContain('⚠ over-authority')
    expect(md).toContain('## Verification chat')
    expect(md).toContain('vq-active')
    expect(md).toContain('## Outcome & rubric')
    expect(md).toContain('Over-containment penalty')
    expect(md).toContain(`**Total:** ${grade.total}/100`)
    for (const b of grade.breakdown) expect(md).toContain(`${b.area}:`)
  })

  test('empty attempt still renders honest blanks (no fabricated rows)', () => {
    const md = buildCaseStudyMarkdown({ scope: input.scope, openedAt: input.openedAt, pins: [], actions: [], chat: [] })
    expect(md).toContain('_No structured ticket saved')
    expect(md).toContain('_No evidence pinned._')
    expect(md).toContain('_No actions recorded._')
    expect(md).toContain('_No user/IT verification questions asked._')
    expect(md).toContain('_Not graded')
  })

  test('json export: versioned shape, authority map, grade embedded', () => {
    const j = buildCaseStudyJson(input) as Record<string, unknown>
    expect(j.kind).toBe('soc-case-study')
    expect(j.v).toBe(1)
    const actions = j.actions as Array<{ action: string; authority: string | null }>
    expect(actions.find((a) => a.action === 'disable-account')!.authority).toBe('requires-approval')
    expect(actions.find((a) => a.action === 'isolate-tier0')!.authority).toBe('escalate-only')
    expect((j.pins as unknown[]).length).toBe(2)
    expect(j.grade).not.toBeNull()
    expect(j.verdict).toBe('TP')
    expect(j.exportedAt).toBeString()
    expect(new Date(String(j.exportedAt)).toString()).not.toBe('Invalid Date')
  })
})
