// ============================================================
// BATCH 8 (v219) — direct tests for evaluateIoa, the 1088-line
// behavioral matching engine (the audit's "highest test-value
// single addition in the codebase"). The engine is pure — alerts
// in, matches out — so every behavior is pinned deterministically
// with a fixed nowMs.
//
// B8.1  auth-fail-success fires on fails→success for the SAME
//       targeted account from one source; Critical; ids carry
//       both stages; deterministic given nowMs.
// B8.2  negatives: no success → no match; success for an account
//       never targeted → no match; below the event floor → no
//       match; everything outside the window → no match.
// B8.3  modes: ruleWindowMs/ruleMinEvents math pinned; through
//       evaluateIoa an AGGRESSIVE rule fires a 2-event chain the
//       BALANCED rule's floor rejects.
// B8.4  configs {enabled:false} silences a rule exactly.
// B8.5  phish-payload: lure→click→exec chains on one identity
//       (3-stage with a click; 2-stage without, when the group
//       carries >= 2 events); different identities never chain.
// B8.6  a rule that THROWS never breaks the view — other rules'
//       matches still come back.
// B8.7  score discipline: 5..100 clamp, intel-hostile and campaign
//       events raise the score, ordering is score-desc.
// B8.8  every rule in the pack is structurally sound (id, name,
//       severity, window > 0, minEvents >= 1, mitre, evaluate fn,
//       howToConfirm/detectNext guidance) — the pack the view
//       renders can never ship a broken entry.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  evaluateIoa, IOA_RULES, ruleWindowMs, ruleMinEvents, type IoaRule,
} from '../src/lib/soc/ioa'
import type { AlertView } from '../src/lib/soc/store'

const NOW = 1_800_000_000_000 // fixed epoch ms — deterministic windows

function mk(id: string, over: Partial<AlertView> & { ageMin?: number }): AlertView {
  const { ageMin = 5, ...rest } = over
  return {
    id, type: 'anomaly', source: 'siem', severity: 'Medium',
    title: `T ${id}`, description: '', category: 'test',
    detectionRule: 'TEST-RULE', srcIP: '203.0.113.9', hostname: 'wks-01', username: 'jdoe',
    rawLog: '', mitreId: 'T0000', mitreName: 'Test', mitreTactic: 'Test Tactic',
    status: 'New', createdAt: new Date(NOW - ageMin * 60_000).toISOString(),
    enrichment: { intelHits: [] },
    ...rest,
  } as unknown as AlertView
}

const authFail = (id: string, over: Partial<AlertView> = {}) =>
  mk(id, { type: 'Brute Force', severity: 'Medium', ...over })
const authWin = (id: string, over: Partial<AlertView> = {}) =>
  mk(id, { type: 'Account Compromise', severity: 'High', ...over })

describe('BATCH 8 — evaluateIoa direct tests', () => {
  test('B8.1 auth-fail-success: fails → success on the targeted account fires, deterministic', () => {
    const alerts = [
      authFail('A1', { username: 'jdoe' }),
      authFail('A2', { username: 'jdoe' }),
      authFail('A3', { username: 'svc-backup' }),
      authWin('A4', { username: 'jdoe', ageMin: 1 }),
    ]
    const m = evaluateIoa(alerts, { nowMs: NOW })
    const hit = m.find((x) => x.ruleId === 'auth-fail-success')
    expect(hit).toBeDefined()
    expect(hit!.severity).toBe('Critical')
    expect(hit!.entity).toContain('jdoe')
    expect(hit!.entityKey).toBe('src:203.0.113.9')
    expect(hit!.eventIds).toContain('A1')
    expect(hit!.eventIds).toContain('A4')
    expect(hit!.detail).toContain('3 failed auths')
    // deterministic: same input, same output
    expect(evaluateIoa(alerts, { nowMs: NOW })).toEqual(m)
  })

  test('B8.2 negatives: no success / wrong account / below floor / out of window', () => {
    const noSuccess = [authFail('B1'), authFail('B2'), authFail('B3')]
    expect(evaluateIoa(noSuccess, { nowMs: NOW }).find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()

    const wrongAccount = [authFail('B4'), authFail('B5'), authFail('B6'), authWin('B7', { username: 'admin' })]
    expect(evaluateIoa(wrongAccount, { nowMs: NOW }).find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()

    // 1 fail + 1 win = 2 events < balanced floor 3 → no match
    const belowFloor = [authFail('B8'), authWin('B9', { username: 'jdoe' })]
    expect(evaluateIoa(belowFloor, { nowMs: NOW }).find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()

    // everything older than the 30-min window → nothing in window at all
    const stale = [
      authFail('B10', { ageMin: 45 }), authFail('B11', { ageMin: 46 }),
      authFail('B12', { ageMin: 47 }), authWin('B13', { ageMin: 40, username: 'jdoe' }),
    ]
    expect(evaluateIoa(stale, { nowMs: NOW }).find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()
  })

  test('B8.3 modes: window math pinned; aggressive fires a 2-event chain balanced rejects', () => {
    const rule = IOA_RULES.find((r) => r.id === 'auth-fail-success')!
    expect(ruleWindowMs(rule, 'quiet')).toBe(rule.windowMin * 60_000 * 0.75)
    expect(ruleWindowMs(rule, 'aggressive')).toBe(rule.windowMin * 60_000 * 1.5)
    expect(ruleWindowMs(rule, 'balanced')).toBe(rule.windowMin * 60_000)
    expect(ruleMinEvents(rule, 'quiet')).toBe(rule.minEvents + 1)
    expect(ruleMinEvents(rule, 'aggressive')).toBe(rule.minEvents - 1)
    expect(ruleMinEvents(rule, 'balanced')).toBe(rule.minEvents)

    const two = [authFail('C1'), authWin('C2', { username: 'jdoe' })]
    expect(evaluateIoa(two, { nowMs: NOW }).find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()
    const aggressive = evaluateIoa(two, { nowMs: NOW, configs: { 'auth-fail-success': { mode: 'aggressive' } } })
      .find((x) => x.ruleId === 'auth-fail-success')
    expect(aggressive).toBeDefined()
  })

  test('B8.4 an explicitly disabled rule is silent', () => {
    const alerts = [authFail('D1'), authFail('D2'), authFail('D3'), authWin('D4', { username: 'jdoe' })]
    const silenced = evaluateIoa(alerts, { nowMs: NOW, configs: { 'auth-fail-success': { enabled: false } } })
    expect(silenced.find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()
    const on = evaluateIoa(alerts, { nowMs: NOW })
    expect(on.find((x) => x.ruleId === 'auth-fail-success')).toBeDefined()
  })

  test('B8.5 phish-payload: the identity chain fires with and without the click', () => {
    const lure = (id: string, u: string) => mk(id, { type: 'Phishing', username: u })
    const click = (id: string, u: string) => mk(id, { type: 'Web Attack', username: u })
    const exec = (id: string, u: string) => mk(id, { type: 'Malware', username: u })

    const three = evaluateIoa([lure('E1', 'kim'), click('E2', 'kim'), exec('E3', 'kim')], { nowMs: NOW })
    const hit3 = three.find((x) => x.ruleId === 'phish-payload')
    expect(hit3).toBeDefined()
    expect(hit3!.detail).toContain('3-stage chain')

    const two = evaluateIoa([lure('E4', 'sam'), exec('E5', 'sam')], { nowMs: NOW })
    const hit2 = two.find((x) => x.ruleId === 'phish-payload')
    expect(hit2).toBeDefined()
    expect(hit2!.detail).toContain('2-stage chain')

    // different identities never chain into one match
    const split = evaluateIoa([lure('E6', 'alex'), exec('E7', 'blake')], { nowMs: NOW })
    expect(split.find((x) => x.ruleId === 'phish-payload')).toBeUndefined()
  })

  test('B8.6 a throwing rule never breaks the view', () => {
    const alerts = [authFail('F1'), authFail('F2'), authFail('F3'), authWin('F4', { username: 'jdoe' })]
    const rule = IOA_RULES.find((r) => r.id === 'auth-fail-success')!
    const original = rule.evaluate
    try {
      ;(rule as { evaluate: IoaRule['evaluate'] }).evaluate = () => { throw new Error('boom') }
      const out = evaluateIoa(alerts, { nowMs: NOW })
      expect(Array.isArray(out)).toBe(true)
      expect(out.find((x) => x.ruleId === 'auth-fail-success')).toBeUndefined()
    } finally {
      rule.evaluate = original
    }
    // restored: the rule fires again
    expect(evaluateIoa(alerts, { nowMs: NOW }).find((x) => x.ruleId === 'auth-fail-success')).toBeDefined()
  })

  test('B8.7 score discipline: 5..100 clamp, intel/campaign lift, score-desc ordering', () => {
    const hostile = (id: string) => mk(id, {
      type: 'Brute Force',
      enrichment: { intelHits: [{ provider: 'OTX', verdict: 'malicious — known C2', ioc: '1.2.3.4' }] as never },
      chainId: 'camp-1',
    })
    const plain = (id: string) => mk(id, { type: 'Brute Force' })
    const winH = (id: string) => mk(id, { type: 'Account Compromise', severity: 'High', username: 'jdoe', chainId: 'camp-1' })
    const winP = (id: string) => mk(id, { type: 'Account Compromise', severity: 'High', username: 'jdoe' })

    const withLift = evaluateIoa([hostile('G1'), hostile('G2'), hostile('G3'), winH('G4')], { nowMs: NOW })
    const without = evaluateIoa([plain('G5'), plain('G6'), plain('G7'), winP('G8')], { nowMs: NOW })
    const lift = withLift.find((x) => x.ruleId === 'auth-fail-success')
    const base = without.find((x) => x.ruleId === 'auth-fail-success')
    expect(lift!.score).toBeGreaterThan(base!.score)
    expect(lift!.score).toBeLessThanOrEqual(100)
    expect(base!.score).toBeGreaterThanOrEqual(5)
    // ordering: higher score first
    const all = evaluateIoa([
      hostile('G9'), hostile('G10'), hostile('G11'), winH('G12'),
      plain('G13'), plain('G14'), plain('G15'), winP('G16'),
    ], { nowMs: NOW })
    for (let i = 1; i < all.length; i++) expect(all[i - 1]!.score).toBeGreaterThanOrEqual(all[i]!.score)
  })

  test('B8.8 the whole rule pack is structurally sound', () => {
    expect(IOA_RULES.length).toBeGreaterThanOrEqual(15)
    const ids = new Set<string>()
    for (const r of IOA_RULES) {
      expect(r.id.length).toBeGreaterThan(0)
      expect(ids.has(r.id)).toBe(false)
      ids.add(r.id)
      expect(r.name.length).toBeGreaterThan(0)
      expect(['Critical', 'High', 'Medium']).toContain(r.severity)
      expect(r.windowMin).toBeGreaterThan(0)
      expect(r.minEvents).toBeGreaterThanOrEqual(1)
      expect(r.mitre.id).toMatch(/^T\d{4}(\.\d{3})?$/)
      expect(typeof r.evaluate).toBe('function')
      expect(r.howToConfirm.length).toBeGreaterThan(0)
      expect(r.detectNext.length).toBeGreaterThan(0)
      expect(r.behavior.length).toBeGreaterThan(0)
      expect(r.whyItMatters.length).toBeGreaterThan(0)
    }
  })
})
