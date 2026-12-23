// ============================================================
// v166 (P3) tests — per-learner session isolation, evidence pinning,
// the rubric grader (partial credit / alt paths / over-containment),
// authority matrix, and scenario-grounded verification chat.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  openSession, sessionExists, pinEvidence, listPins, saveTicket, recordAction, recordChat,
  resetAttempt, gradeInvestigation, authorityOf, AUTHORITY_MATRIX, VERIFICATION_QUESTIONS,
  type SessionScope, type GraderBlueprint, type StructuredTicket,
} from '../src/lib/soc/investigation-session'

const scope = (n: number): SessionScope => ({ sessionId: `sess-${n}`, scenarioId: 'scn-impossible-travel', attemptId: `att-${n}`, mode: 'checklist' })

const ticket = (over: Partial<StructuredTicket> = {}): StructuredTicket => ({
  who: 'j.doe (finance)', what: 'impossible travel sign-in', when: '2026-12-04 02:14 UTC',
  where: 'VPN gateway → Frankfurt IP', why: 'geo impossible vs. baseline', iocs: ['198.51.100.23'], nextAction: 'disable account pending L2',
  ...over,
})

const blueprint: GraderBlueprint = {
  expectedVerdict: 'TP',
  coreEvidenceKinds: ['log', 'hr-cmdb'],
  supportingEvidenceKinds: ['intel', 'change-ticket'],
  expectedActions: ['disable-account'],
  overContainmentActions: ['isolate-tier0'],
}

describe('per-learner session isolation', () => {
  test('two sessions are isolated; cross-session reads see nothing', () => {
    const a = scope(1), b = scope(2)
    openSession(a); openSession(b)
    pinEvidence(a, { kind: 'log', label: 'auth log line', detail: 'failed 12x then ok', relevance: 'core' })
    expect(listPins(a).length).toBe(1)
    expect(listPins(b).length).toBe(0) // b cannot see a's pin
  })
  test('attempt ids isolate replays of the same learner+scenario', () => {
    const a1 = { ...scope(3), attemptId: 'att-A' }
    const a2 = { ...scope(3), attemptId: 'att-B' }
    openSession(a1); openSession(a2)
    pinEvidence(a1, { kind: 'intel', label: 'IP rep', detail: 'malicious', relevance: 'supporting' })
    expect(listPins(a2).length).toBe(0)
  })
  test('resetAttempt drops artifacts; other attempts survive (history preserved)', () => {
    const a = { ...scope(4), attemptId: 'att-X' }
    const b = { ...scope(4), attemptId: 'att-Y' }
    openSession(a); openSession(b)
    pinEvidence(a, { kind: 'log', label: 'l', detail: 'd', relevance: 'core' })
    expect(resetAttempt(a)).toBe(true)
    expect(listPins(a).length).toBe(0)     // X reset…
    expect(listPins(b).length).toBe(0)      // Y never had pins; open+empty
    pinEvidence(b, { kind: 'log', label: 'l', detail: 'd', relevance: 'core' })
    expect(listPins(b).length).toBe(1)      // …but Y keeps working
  })
})

describe('rubric grader: partial credit + alternative paths + over-containment', () => {
  test('perfect investigation scores 100', () => {
    const s = scope(5); openSession(s)
    pinEvidence(s, { kind: 'log', label: 'auth', detail: 'geo mismatch', relevance: 'core' })
    pinEvidence(s, { kind: 'intel', label: 'IP rep', detail: 'known-malicious host', relevance: 'supporting' })
    recordAction(s, 'disable-account')
    const r = gradeInvestigation({ ticket: ticket(), verdict: 'TP', pinned: listPins(s), actions: ['disable-account'], blueprint })
    expect(r.total).toBe(100)
    expect(r.overContainmentPenalty).toBe(0)
  })
  test('alternative valid evidence path (hr-cmdb instead of log) earns the same core credit', () => {
    const s = scope(6); openSession(s)
    pinEvidence(s, { kind: 'hr-cmdb', label: 'HR record', detail: 'terminated last week', relevance: 'core' })
    const r = gradeInvestigation({ ticket: ticket(), verdict: 'TP', pinned: listPins(s), actions: ['disable-account'], blueprint })
    expect(r.evidenceScore).toBe(25)
  })
  test('supporting-only evidence earns partial, not core credit', () => {
    const s = scope(7); openSession(s)
    pinEvidence(s, { kind: 'intel', label: 'rep', detail: 'bad IP', relevance: 'supporting' })
    pinEvidence(s, { kind: 'change-ticket', label: 'CHG', detail: 'unrelated window', relevance: 'supporting' })
    const r = gradeInvestigation({ ticket: ticket(), verdict: 'TP', pinned: listPins(s), actions: ['disable-account'], blueprint })
    expect(r.evidenceScore).toBe(10) // 2 supporting × 5, no core
    expect(r.total).toBeLessThan(100)
  })
  test('over-containment is penalized (isolating a Tier-0 asset on this story)', () => {
    const s = scope(8); openSession(s)
    pinEvidence(s, { kind: 'log', label: 'auth', detail: 'geo', relevance: 'core' })
    const r = gradeInvestigation({ ticket: ticket(), verdict: 'TP', pinned: listPins(s), actions: ['disable-account', 'isolate-tier0'], blueprint })
    expect(r.overContainmentPenalty).toBe(15)
    expect(r.total).toBeLessThan(100)
  })
  test('INSUFFICIENT verdict earns half credit, never zero (defensible path)', () => {
    const s = scope(9); openSession(s)
    const r = gradeInvestigation({ ticket: ticket(), verdict: 'INSUFFICIENT', pinned: [], actions: [], blueprint })
    expect(r.verdictScore).toBe(20)
  })
  test('empty documentation scores low but not zero-guaranteed; determinism holds', () => {
    const t = ticket({ who: '', what: '', when: '', where: '', why: '', nextAction: '', iocs: [] })
    const r1 = gradeInvestigation({ ticket: t, verdict: 'FP', pinned: [], actions: [], blueprint })
    const r2 = gradeInvestigation({ ticket: t, verdict: 'FP', pinned: [], actions: [], blueprint })
    expect(r1.total).toBe(r2.total)
    expect(r1.docScore).toBe(0)
  })
})

describe('authority matrix', () => {
  test('L1-approved / requires-approval / escalate-only classes all present', () => {
    const classes = new Set(AUTHORITY_MATRIX.map((r) => r.cls))
    expect(classes.has('approved-l1')).toBe(true)
    expect(classes.has('requires-approval')).toBe(true)
    expect(classes.has('escalate-only')).toBe(true)
    expect(authorityOf('isolate-tier0')!.cls).toBe('escalate-only')
    expect(authorityOf('block-ip')!.cls).toBe('approved-l1')
    expect(authorityOf('disable-account')!.cls).toBe('requires-approval')
  })
})

describe('simulated user/IT verification chat', () => {
  test('questions return scenario-grounded replies with benign/hositle signal', () => {
    const s = scope(10); openSession(s)
    const active = recordChat(s, 'vq-active')
    expect(active?.reply).toContain('migration ticket')
    expect(active?.benignSignal).toBe(true)
    const mfa = recordChat(s, 'vq-mfa')
    expect(mfa?.benignSignal).toBe(false)
  })
  test('unknown question id gets no reply', () => {
    expect(VERIFICATION_QUESTIONS.length).toBeGreaterThanOrEqual(5)
    const s = scope(11); openSession(s)
    expect(recordChat(s, 'vq-nope')).toBeUndefined()
  })
})
