// ============================================================
// CyberRange SOC — v45 link-analysis workbench tests (bun:test)
// Coverage:
//   1. buildEntityIndex — full inventory: degree, first/last
//      seen, incident exposure, sort order
//   2. findEntityPath — i2-style BFS: shortest chain through
//      shared alerts, unreachable pairs, guards
//   3. buildInvestigation — Sentinel-style focus + expand:
//      1-hop auto-expansion, sibling entities, expandable/
//      expanded flags, collapse, hidden types
//   4. buildGraphDigest — leak-safety (verdict fields never
//      enter the AI payload), caps, newest-first, topShared
//   5. graph-correlator AI task — registry, deterministic
//      fallback (AI forced off in tests), payload guards
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import {
  buildEntityIndex, findEntityPath, buildInvestigation, buildGraphDigest,
} from '../src/lib/soc/entity-graph-model'
import { runAiTask, graphCorrelatorFallback, AI_TASKS } from '../src/lib/soc/ai-tasks'
import type { PlatformAlert } from '../src/lib/soc/store'

function alert(p: Partial<PlatformAlert>): PlatformAlert {
  return {
    id: 'ALT-1', title: 't', severity: 'High', status: 'New', groundTruth: 'True Positive',
    createdAt: new Date().toISOString(), timeline: [], ...p,
  } as PlatformAlert
}

const T = (n: number) => new Date(Date.UTC(2026, 10, 12, 9, 0, n)).toISOString()

/* ---------------- 1. entity index ---------------- */

describe('v45: buildEntityIndex', () => {
  test('aggregates degree, first/last seen and incident exposure — sorted by degree', () => {
    const alerts = [
      alert({ id: 'A1', hostname: 'web-prod-01', username: 'svc', createdAt: T(10) }),
      alert({ id: 'A2', hostname: 'web-prod-01', username: 'kim', createdAt: T(20) }),
      alert({ id: 'A3', hostname: 'web-prod-01', username: 'kim', createdAt: T(30) }),
      alert({ id: 'A4', hostname: 'fin-dc-02', createdAt: T(40) }),
    ]
    const idx = buildEntityIndex(alerts, new Set(['A3']))
    const host = idx.byKey.get('host:web-prod-01')!
    expect(host.degree).toBe(3)
    expect(host.firstSeen).toBe(T(10))
    expect(host.lastSeen).toBe(T(30))
    expect(host.incidentCount).toBe(1) // only A3 is in an incident
    expect(host.alertIds).toEqual(['A1', 'A2', 'A3'])
    // sorted: degree 3 host first, then degree 2 account, then the rest
    expect(idx.records[0]!.key).toBe('host:web-prod-01')
    expect(idx.records[1]!.degree).toBe(2)
    expect(idx.typeCounts['host']).toBe(2)
    expect(idx.totalAlerts).toBe(4)
    expect(idx.alertsById.size).toBe(4)
  })

  test('explicit entities and fallback entities land in the same index', () => {
    const alerts = [
      alert({ id: 'A1', hostname: 'fin-wks-04' }),
      alert({ id: 'A2', entities: [{ type: 'domain', value: 'cdn.evil.io', role: 'c2' }] }),
    ]
    const idx = buildEntityIndex(alerts)
    expect(idx.byKey.has('host:fin-wks-04')).toBe(true)
    expect(idx.byKey.has('domain:cdn.evil.io')).toBe(true)
  })
})

/* ---------------- 2. find path ---------------- */

describe('v45: findEntityPath (i2-style BFS)', () => {
  const alerts = [
    alert({ id: 'A1', hostname: 'h1', username: 'u1' }),
    alert({ id: 'A2', hostname: 'h1', username: 'u2' }),
    alert({ id: 'A3', entities: [{ type: 'account', value: 'u2' }, { type: 'domain', value: 'd3', role: 'c2' }] }),
    alert({ id: 'A9', hostname: 'lonely-host' }),
  ]
  const idx = buildEntityIndex(alerts)

  test('shortest chain hops entity → alert → entity through shared alerts', () => {
    const path = findEntityPath(idx, 'host:h1', 'domain:d3')!
    expect(path).toEqual([
      { kind: 'entity', key: 'host:h1' },
      { kind: 'alert', alertId: 'A2' },
      { kind: 'entity', key: 'account:u2' },
      { kind: 'alert', alertId: 'A3' },
      { kind: 'entity', key: 'domain:d3' },
    ])
  })

  test('direct 1-hop connection is the whole path', () => {
    const path = findEntityPath(idx, 'host:h1', 'account:u1')!
    expect(path).toEqual([
      { kind: 'entity', key: 'host:h1' },
      { kind: 'alert', alertId: 'A1' },
      { kind: 'entity', key: 'account:u1' },
    ])
  })

  test('disjoint clusters → null; same key → the single node; unknown keys → null', () => {
    expect(findEntityPath(idx, 'host:h1', 'host:lonely-host')).toBeNull()
    expect(findEntityPath(idx, 'host:h1', 'host:h1')).toEqual([{ kind: 'entity', key: 'host:h1' }])
    expect(findEntityPath(idx, 'host:nope', 'host:h1')).toBeNull()
    expect(findEntityPath(idx, 'host:h1', 'host:nope')).toBeNull()
  })
})

/* ---------------- 3. investigation subgraph ---------------- */

describe('v45: buildInvestigation (focus + expand)', () => {
  const alerts = [
    alert({ id: 'A1', hostname: 'h1', username: 'u1' }),
    alert({ id: 'A2', hostname: 'h1', username: 'u2' }),
    alert({ id: 'A3', username: 'u2', entities: [{ type: 'domain', value: 'd3', role: 'c2' }] }),
  ]
  const idx = buildEntityIndex(alerts)

  test('focus + 1-hop auto-expansion shows the entity and its alerts; alerts carry + flags', () => {
    const m = buildInvestigation(idx, { focusKey: 'host:h1', expanded: new Set(['e:host:h1']) })
    expect(m.counts.entities).toBe(1)
    expect(m.counts.alerts).toBe(2) // A1 + A2
    const host = m.nodes.find((n) => n.id === 'e:host:h1')!
    expect(host.expanded).toBe(true)
    expect(host.expandable).toBeUndefined()
    const a1 = m.nodes.find((n) => n.id === 'a:A1')!
    expect(a1.expandable).toBe(true) // u1 is still hidden
    expect(m.edges.length).toBe(2)
  })

  test('expanding an alert pulls its sibling entities in — and collapse walks it back', () => {
    const m = buildInvestigation(idx, { focusKey: 'host:h1', expanded: new Set(['e:host:h1', 'a:A2']) })
    expect(m.nodes.some((n) => n.id === 'e:account:u2')).toBe(true)
    const a2 = m.nodes.find((n) => n.id === 'a:A2')!
    expect(a2.expanded).toBe(true)
    expect(a2.expandable).toBeUndefined()
    // entity degree stays the FULL board degree (context), not visible edges
    expect(m.nodes.find((n) => n.id === 'e:host:h1')!.degree).toBe(2)
    // collapse the focus entity: only u2's alerts stay reachable
    const collapsed = buildInvestigation(idx, { focusKey: 'host:h1', expanded: new Set(['a:A2']) })
    expect(collapsed.nodes.some((n) => n.id === 'a:A1')).toBe(false)
    expect(collapsed.nodes.some((n) => n.id === 'a:A2')).toBe(true)
    expect(collapsed.counts.entities).toBe(2) // focus + u2
  })

  test('hidden types never enter the investigation — and a hidden focus yields nothing', () => {
    const m = buildInvestigation(idx, {
      focusKey: 'account:u2', hiddenTypes: new Set(['domain']), expanded: new Set(['e:account:u2', 'a:A3']),
    })
    expect(m.nodes.some((n) => n.etype === 'domain')).toBe(false)
    const hiddenFocus = buildInvestigation(idx, { focusKey: 'domain:d3', hiddenTypes: new Set(['domain']), expanded: new Set() })
    expect(hiddenFocus.counts.entities).toBe(0)
    expect(hiddenFocus.counts.alerts).toBe(0)
  })

  test('incident rings follow the investigation subgraph', () => {
    const withInc = buildEntityIndex(alerts, new Set(['A2']))
    const m = buildInvestigation(withInc, { focusKey: 'host:h1', expanded: new Set(['e:host:h1']), incidentAlertIds: new Set(['A2']) })
    expect(m.nodes.find((n) => n.id === 'a:A2')!.inIncident).toBe(true)
    expect(m.nodes.find((n) => n.id === 'a:A1')!.inIncident).toBeUndefined()
  })
})

/* ---------------- 4. AI digest (leak-safe by construction) ---------------- */

describe('v45: buildGraphDigest', () => {
  function poisonAlert(p: Partial<PlatformAlert>): PlatformAlert {
    return {
      ...alert(p),
      groundTruth: 'tp', why: 'POISON_WHY', triageGuide: 'POISON_GUIDE',
      actions: ['POISON_ACT'], description: 'POISON_DESC',
    } as PlatformAlert
  }

  test('verdict fields NEVER cross into the AI payload — shared entities and titles do', () => {
    const alerts = [
      poisonAlert({ id: 'A1', hostname: 'web-prod-01', username: 'svc', createdAt: T(10), title: 'Brute force surge' }),
      poisonAlert({ id: 'A2', hostname: 'web-prod-01', createdAt: T(20), title: 'Implant beacon' }),
    ]
    const d = buildGraphDigest('pool', alerts)
    const json = JSON.stringify(d)
    expect(json).not.toContain('POISON_WHY')
    expect(json).not.toContain('POISON_GUIDE')
    expect(json).not.toContain('POISON_ACT')
    expect(json).not.toContain('POISON_DESC')
    expect(json).not.toContain('groundTruth')
    // the useful story survives
    expect(d.alerts[0]!.title).toBe('Implant beacon') // newest first
    expect(d.alerts[0]!.entities).toContain('host:web-prod-01')
    expect(d.topShared[0]).toEqual({ key: 'host:web-prod-01', degree: 2, incidentCount: 0 })
  })

  test('caps the alert slice, flags incident membership, carries the incident title', () => {
    const many: PlatformAlert[] = []
    for (let i = 0; i < 45; i++) many.push(alert({ id: `A${i}`, hostname: `h${i % 10}`, createdAt: T(i) }))
    const d = buildGraphDigest('incident', many, { incidentTitle: 'Web campaign', incidentAlertIds: new Set(['A44', 'A43']), maxAlerts: 40 })
    expect(d.alerts.length).toBe(40)
    expect(d.alertCount).toBe(45) // full-board count preserved
    expect(d.incidentTitle).toBe('Web campaign')
    expect(d.alerts.find((a) => a.id === 'A44')!.inIncident).toBe(true) // newest = index 0
    expect(d.alerts[0]!.id).toBe('A44')
    expect(d.topShared[0]!.degree).toBe(5) // h4 covers A4,14,24,34,44
  })
})

/* ---------------- 5. the graph-correlator AI task ---------------- */

describe('v45: graph-correlator AI task', () => {
  test('registered — 21 tasks total (after v47 audit close-out)', () => {
    expect(AI_TASKS).toContain('graph-correlator')
    expect(AI_TASKS.length).toBe(25) // Dec-12: registry grew to 25 after v128/v129/v131 additions
  })

  test('deterministic fallback reads the digest — clusters, pivots, caution', () => {
    const d = buildGraphDigest('pool', [
      alert({ id: 'A1', hostname: 'web-prod-01', createdAt: T(10) }),
      alert({ id: 'A2', hostname: 'web-prod-01', createdAt: T(20) }),
      alert({ id: 'A3', hostname: 'web-prod-01', createdAt: T(30) }),
      alert({ id: 'A4', hostname: 'fin-dc-02', createdAt: T(40) }),
    ], { incidentAlertIds: new Set(['A3']) })
    const fb = graphCorrelatorFallback(d)
    expect(fb.headline).toContain('4 alerts')
    expect(fb.headline).toContain('web-prod-01 ×3')
    expect(fb.clusters[0]!.entities).toBe('web-prod-01 (host)')
    expect(fb.clusters[0]!.strength).toBe('high')
    expect(fb.clusters[0]!.read).toContain('1 of them already sit in an incident') // A3 reported
    expect(fb.caution.length).toBeGreaterThan(10)
    expect(fb.pivots.length).toBeGreaterThanOrEqual(2)
    // empty board still answers honestly
    const empty = graphCorrelatorFallback(buildGraphDigest('pool', []))
    expect(empty.clusters.length).toBe(1)
    expect(empty.clusters[0]!.strength).toBe('low')
  })

  test('pool scope answers through the fallback when AI is off; payload guards reject garbage', async () => {
    const out = await runAiTask('graph-correlator', { scope: 'pool' })
    expect(out.ok).toBe(true)
    expect(out.source).toBe('fallback')
    const d = out.data as { headline: string; clusters: unknown[]; caution: string }
    expect(typeof d.headline).toBe('string')
    expect(d.headline.length).toBeGreaterThan(0)
    expect(d.clusters.length).toBeGreaterThanOrEqual(1)
    expect(typeof d.caution).toBe('string')

    expect((await runAiTask('graph-correlator', {})).ok).toBe(false)
    expect((await runAiTask('graph-correlator', { scope: 'nonsense' })).ok).toBe(false)
    const unknownIncident = await runAiTask('graph-correlator', { scope: 'incident', incidentId: 'INC-DOES-NOT-EXIST' })
    expect(unknownIncident.ok).toBe(false)
  })
})
