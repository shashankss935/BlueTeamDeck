// ============================================================
// CyberRange SOC — v44 link-analysis graph model tests (bun:test)
// Pure logic: entity aggregation, degree ranking + caps, type
// filtering, incident flagging, fallback entities and position
// carry-over. No DOM, no DB.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { buildGraphModel, entitiesOf, fallbackEntities } from '../src/lib/soc/entity-graph-model'
import type { PlatformAlert } from '../src/lib/soc/store'

function alert(p: Partial<PlatformAlert>): PlatformAlert {
  return {
    id: 'ALT-1', title: 't', severity: 'High', status: 'New', groundTruth: 'True Positive',
    createdAt: new Date().toISOString(), timeline: [], ...p,
  } as PlatformAlert
}

describe('v44: entity graph model', () => {
  test('builds a bipartite graph — shared entity connects two alerts with degree 2', () => {
    const alerts = [
      alert({ id: 'A1', hostname: 'web-prod-01', username: 'svc-backup' }),
      alert({ id: 'A2', hostname: 'web-prod-01', username: 'admin.kim' }),
    ]
    const m = buildGraphModel(alerts)
    const host = m.nodes.find((n) => n.id === 'e:host:web-prod-01')
    expect(host).toBeDefined()
    expect(host!.degree).toBe(2)
    // both alerts are on the graph and each links to the shared host
    expect(m.counts.alerts).toBe(2)
    const a1 = m.nodes.findIndex((n) => n.id === 'a:A1')
    const a2 = m.nodes.findIndex((n) => n.id === 'a:A2')
    expect(a1).toBeGreaterThanOrEqual(0)
    expect(a2).toBeGreaterThanOrEqual(0)
    expect(m.adjacency[a1].some((nb) => nb.node === m.nodes.indexOf(host!))).toBe(true)
    expect(m.adjacency[a2].some((nb) => nb.node === m.nodes.indexOf(host!))).toBe(true)
  })

  test('caps entities at maxEntities by degree — strongest correlations win', () => {
    const alerts: PlatformAlert[] = []
    for (let i = 0; i < 8; i++) alerts.push(alert({ id: `A${i}`, hostname: `h${i}`, username: `u${i}` }))
    // one high-degree entity touches everything
    for (let i = 8; i < 14; i++) alerts.push(alert({ id: `A${i}`, hostname: 'crown-host', username: `u${i}` }))
    const m = buildGraphModel(alerts, { maxEntities: 4 })
    expect(m.counts.entities).toBe(4)
    const crown = m.nodes.find((n) => n.id === 'e:host:crown-host')
    expect(crown).toBeDefined()
    expect(crown!.degree).toBe(6)
    // topEntities chips: shared entities only, crown first
    expect(m.topEntities[0]).toEqual({ type: 'host', value: 'crown-host', degree: 6 })
  })

  test('hidden types drop out — and alerts left with no visible entities leave the graph', () => {
    const alerts = [
      alert({ id: 'A1', hostname: 'web-prod-01', srcIP: '10.0.0.5' }),
      alert({ id: 'A2', hostname: 'web-prod-02', srcIP: '10.0.0.9' }),
      alert({ id: 'A3', srcIP: '10.0.0.9' }), // no hostname once 'host' is hidden
    ]
    const m = buildGraphModel(alerts, { hiddenTypes: new Set(['host']) })
    expect(m.nodes.some((n) => n.etype === 'host')).toBe(false)
    expect(m.nodes.some((n) => n.id === 'a:A3')).toBe(true) // still linked by its IP
    const allHidden = buildGraphModel(alerts, { hiddenTypes: new Set(['host', 'ip']) })
    expect(allHidden.counts.alerts).toBe(0) // nothing visible to attach to
    expect(allHidden.counts.entities).toBe(0)
  })

  test('incidentAlertIds flags alert nodes for the dashed-ring marker', () => {
    const alerts = [
      alert({ id: 'A1', hostname: 'web-prod-01' }),
      alert({ id: 'A2', hostname: 'web-prod-02' }),
    ]
    const m = buildGraphModel(alerts, { incidentAlertIds: new Set(['A2']) })
    expect(m.nodes.find((n) => n.id === 'a:A1')!.inIncident).toBeUndefined()
    expect(m.nodes.find((n) => n.id === 'a:A2')!.inIncident).toBe(true)
  })

  test('fallback entities used when an alert carries none', () => {
    const a = alert({ id: 'A1', hostname: 'fin-dc-02', username: 'svc.sql', srcIP: '10.1.1.7', dstIP: '10.1.1.8' })
    expect(a.entities).toBeUndefined()
    expect(entitiesOf(a)).toEqual([
      { type: 'account', value: 'svc.sql' },
      { type: 'host', value: 'fin-dc-02' },
      { type: 'ip', value: '10.1.1.7' },
      { type: 'ip', value: '10.1.1.8' },
    ])
    const explicit = alert({ id: 'A2', entities: [{ type: 'domain', value: 'cdn.evil.io', role: 'c2' }] })
    expect(entitiesOf(explicit)).toEqual([{ type: 'domain', value: 'cdn.evil.io', role: 'c2' }] as never)
    const withDomain = buildGraphModel([explicit])
    expect(withDomain.typeCounts['domain']).toBe(1)
  })

  test('position carry-over — rebuilds keep known node positions instead of rescrambling', () => {
    const alerts = [alert({ id: 'A1', hostname: 'web-prod-01' }), alert({ id: 'A2', hostname: 'web-prod-02' })]
    const prev = new Map([
      ['e:host:web-prod-01', { x: 111, y: 222 }],
      ['a:A1', { x: 55, y: 66 }],
    ])
    const m = buildGraphModel(alerts, { prevPositions: prev })
    expect(m.nodes.find((n) => n.id === 'e:host:web-prod-01')!).toMatchObject({ x: 111, y: 222 })
    expect(m.nodes.find((n) => n.id === 'a:A1')!).toMatchObject({ x: 55, y: 66 })
    // unknown nodes seed inside the canvas bounds (default 520×420)
    const fresh = m.nodes.find((n) => n.id === 'a:A2')!
    expect(fresh.x).toBeGreaterThanOrEqual(0)
    expect(fresh.x).toBeLessThanOrEqual(520)
    expect(fresh.y).toBeGreaterThanOrEqual(0)
    expect(fresh.y).toBeLessThanOrEqual(420)
  })

  test('adjacency is symmetric and edge-indexed for hover highlighting', () => {
    const alerts = [
      alert({ id: 'A1', hostname: 'web-prod-01', username: 'svc' }),
      alert({ id: 'A2', hostname: 'web-prod-01' }),
    ]
    const m = buildGraphModel(alerts)
    for (let i = 0; i < m.nodes.length; i++) {
      for (const nb of m.adjacency[i]) {
        expect(m.adjacency[nb.node].some((back) => back.node === i)).toBe(true)
        expect(m.edges[nb.edge]).toBeDefined()
      }
    }
  })
})
