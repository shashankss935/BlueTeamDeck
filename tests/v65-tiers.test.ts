// ============================================================
// v65 — OPERATIONAL TIER ROUTING tests: deterministic routing from
// public fields, per-tier queue composition, stats, badge classes.
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  TIER_DEFS, tierForAlert, tierQueue, tierStats, tierBadgeClass,
} from '../src/lib/soc/tiers'

const base = { severity: 'Medium', createdAt: '2026-11-14T10:00:00Z', id: 'a1' }

describe('v65: tier routing (real-SOC ownership)', () => {
  test('noise/attack singles -> L1 first response', () => {
    expect(tierForAlert({ ...base, eventKind: 'noise' }).tier).toBe('L1')
    expect(tierForAlert({ ...base, eventKind: 'attack-single' }).tier).toBe('L1')
    expect(tierForAlert({ ...base, eventKind: 'duplicate' }).tier).toBe('L1')
    expect(tierForAlert({ ...base, eventKind: 'attack-single' }).reason).toBe('first-response queue')
  })

  test('campaigns and storms -> L2 correlation work', () => {
    expect(tierForAlert({ ...base, eventKind: 'campaign', chainId: 'CHAIN-1234' }).tier).toBe('L2')
    expect(tierForAlert({ ...base, eventKind: 'campaign', chainId: 'CHAIN-1234' }).reason).toContain('campaign')
    expect(tierForAlert({ ...base, eventKind: 'burst' }).tier).toBe('L2')
  })

  test('P1 criticals bypass the L1 queue -> L2 on-call', () => {
    const r = tierForAlert({ ...base, severity: 'Critical', eventKind: 'attack-single' })
    expect(r.tier).toBe('L2')
    expect(r.reason).toContain('P1')
  })

  test('returning adversaries -> L3 hunt continuity', () => {
    const r = tierForAlert({ ...base, chainId: 'RETURN-ABCD', campaignNote: 'campaign day 2: activity resumed…' })
    expect(r.tier).toBe('L3')
    expect(r.reason).toContain('returning adversary')
  })

  test('explicit escalation wins over routing (handoff flag, store scale 1=Tier2/2=Tier3/3=CSIRT)', () => {
    // v67: escalationTier follows the STORE's documented scale — 1=Tier2
    // (senior analyst → L2), 2=Tier3/IR (→ L3), 3=CSIRT (→ L3)
    const e1 = tierForAlert({ ...base, eventKind: 'noise', escalationTier: 1 })
    expect(e1.tier).toBe('L2')
    expect(e1.handedOff).toBe(true)
    const e2 = tierForAlert({ ...base, eventKind: 'noise', escalationTier: 2 })
    expect(e2.tier).toBe('L3')
    expect(e2.handedOff).toBe(true)
    const e3 = tierForAlert({ ...base, chainId: 'CHAIN-1', escalationTier: 3 })
    expect(e3.tier).toBe('L3')
    expect(e3.handedOff).toBe(true)
    // escalation beats even the returning-adversary route (workflow moved it)
    expect(tierForAlert({ ...base, campaignNote: 'x', escalationTier: 1 }).tier).toBe('L2')
  })

  test('tier defs: real-company seats, workflows, boundaries, SLA', () => {
    expect(TIER_DEFS.L1.seat).toContain('Triage')
    expect(TIER_DEFS.L2.seat).toContain('Responder')
    expect(TIER_DEFS.L3.seat).toContain('Hunter')
    // L1 has no containment authority — it is a stated boundary
    expect(TIER_DEFS.L1.boundaries.join(' ')).toContain('containment')
    // L2's method contains containment; L3's contains detection engineering
    expect(TIER_DEFS.L2.workflow.join(' ')).toContain('Contain')
    expect(TIER_DEFS.L3.workflow.join(' ')).toContain('Detection engineering')
    // every tier documents an SLA expectation
    for (const t of ['L1', 'L2', 'L3'] as const) expect(TIER_DEFS[t].sla.length).toBeGreaterThan(10)
  })
})

describe('v65: per-tier queue composition', () => {
  const alerts = [
    { ...base, id: 'n1', eventKind: 'noise' },
    { ...base, id: 's1', eventKind: 'attack-single' },
    { ...base, id: 'c1', severity: 'High', chainId: 'CHAIN-A', createdAt: '2026-11-14T10:01:00Z' },
    { ...base, id: 'c2', severity: 'High', chainId: 'CHAIN-A', createdAt: '2026-11-14T10:02:00Z' },
    { ...base, id: 'b1', eventKind: 'burst' },
    { ...base, id: 'p1', severity: 'Critical', eventKind: 'attack-single' },
    { ...base, id: 'h1', severity: 'High', chainId: 'RETURN-Z', campaignNote: 'day 2', createdAt: '2026-11-14T09:00:00Z' },
  ]

  test('L1 queue: first-response volume only (no chains/criticals/returners)', () => {
    const q = tierQueue(alerts, 'L1')
    expect(q.map((a) => a.id).sort()).toEqual(['n1', 's1'])
    for (const a of q) expect(a.routing.tier).toBe('L1')
  })

  test('L2 queue: chains, storms, P1 criticals', () => {
    const q = tierQueue(alerts, 'L2')
    expect(q.map((a) => a.id).sort()).toEqual(['b1', 'c1', 'c2', 'p1'])
  })

  test('L3 hunt backlog: EVERYTHING, ranked by hunt value (returners first)', () => {
    const q = tierQueue(alerts, 'L3')
    expect(q.length).toBe(alerts.length)
    expect(q[0]!.id).toBe('h1') // returning adversary tops the hunt backlog
    // chains outrank singles in the ranking
    const ranks = q.map((a) => a.id)
    expect(ranks.indexOf('c1')).toBeLessThan(ranks.indexOf('n1'))
  })

  test('tierStats counts ownership + open per tier', () => {
    const st = tierStats(alerts.map((a) => ({ ...a, status: 'New' })))
    expect(st.L1.total).toBe(2)
    expect(st.L2.total).toBe(4)
    expect(st.L3.total).toBe(1)
    expect(st.L1.open).toBe(2)
    // resolved alerts leave the open count but stay in total
    const st2 = tierStats(alerts.map((a) => ({ ...a, status: 'Resolved' })))
    expect(st2.L1.total).toBe(2)
    expect(st2.L1.open).toBe(0)
  })

  test('badge classes differ per tier', () => {
    expect(tierBadgeClass('L1')).not.toBe(tierBadgeClass('L2'))
    expect(tierBadgeClass('L2')).not.toBe(tierBadgeClass('L3'))
  })
})
