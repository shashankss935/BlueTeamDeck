// ============================================================
// CyberRange SOC — v44: entity link-analysis graph model
// Pure, React-free graph construction shared by the canvas
// component (entity-graph.tsx) and the test suite: entity
// aggregation, degree ranking, type filtering, incident
// flagging and position carry-over across rebuilds.
// ============================================================

import type { PlatformAlert } from './store'

export interface GraphNode {
  /** 'e:type:value' for entities, 'a:<alertId>' for alerts */
  id: string
  kind: 'alert' | 'entity'
  label: string
  /** entity type (entity nodes) */
  etype?: string
  /** severity (alert nodes) */
  sev?: string
  /** alert title (alert nodes, tooltip + search) */
  title?: string
  /** alert lifecycle status (alert nodes) */
  status?: string
  /** entities: number of alerts sharing it · alerts: number of visible entities */
  degree: number
  /** alert already belongs to an incident (pool view) */
  inIncident?: boolean
  x: number
  y: number
  vx: number
  vy: number
}

export interface GraphEdge { a: number; b: number }

/** per-node neighbor + connecting-edge indices (hover highlighting) */
export interface GraphModel {
  nodes: GraphNode[]
  edges: GraphEdge[]
  adjacency: Array<Array<{ node: number; edge: number }>>
  counts: { alerts: number; entities: number }
  /** top shared entities by degree — the clickable pivot chips */
  topEntities: Array<{ type: string; value: string; degree: number }>
  /** entity type → how many drawn entity nodes carry it (legend) */
  typeCounts: Record<string, number>
}

/** minimal entity set when an alert carries no explicit entities */
export function fallbackEntities(a: PlatformAlert): Array<{ type: string; value: string }> {
  const out: Array<{ type: string; value: string }> = []
  if (a.username) out.push({ type: 'account', value: a.username })
  if (a.hostname) out.push({ type: 'host', value: a.hostname })
  if (a.srcIP) out.push({ type: 'ip', value: a.srcIP })
  if (a.dstIP && a.dstIP !== a.srcIP) out.push({ type: 'ip', value: a.dstIP })
  return out
}

export function entitiesOf(a: PlatformAlert): Array<{ type: string; value: string }> {
  return a.entities?.length ? a.entities : fallbackEntities(a)
}

export interface BuildGraphOpts {
  /** hard cap on entity nodes so the canvas stays readable (default 28) */
  maxEntities?: number
  /** entity types hidden via the legend — their nodes (and edges) drop out */
  hiddenTypes?: ReadonlySet<string>
  /** alert ids already attached to an incident — flagged with a dashed ring */
  incidentAlertIds?: ReadonlySet<string>
  /** previous node positions (id → x/y) so rebuilds don't scramble the layout */
  prevPositions?: ReadonlyMap<string, { x: number; y: number }>
  /** canvas size used to seed fresh positions around the center */
  width?: number
  height?: number
}

export function buildGraphModel(alerts: PlatformAlert[], opts: BuildGraphOpts = {}): GraphModel {
  const { maxEntities = 28, hiddenTypes, incidentAlertIds, prevPositions, width = 520, height = 420 } = opts

  // ---- aggregate visible entities → alert ids ----
  const entMap = new Map<string, { type: string; value: string; alertIds: string[] }>()
  for (const a of alerts) {
    for (const e of entitiesOf(a)) {
      if (hiddenTypes?.has(e.type)) continue
      const key = `${e.type}:${e.value}`
      const cur = entMap.get(key) ?? { type: e.type, value: e.value, alertIds: [] }
      if (!cur.alertIds.includes(a.id)) cur.alertIds.push(a.id)
      entMap.set(key, cur)
    }
  }

  // ---- top entities by degree (strongest correlations first) ----
  const topEnts = [...entMap.values()].sort((x, y) => y.alertIds.length - x.alertIds.length).slice(0, maxEntities)
  const entKeySet = new Set(topEnts.map((e) => `${e.type}:${e.value}`))

  const nodes: GraphNode[] = []
  const idx = new Map<string, number>()
  const typeCounts: Record<string, number> = {}
  for (const e of topEnts) {
    idx.set(`e:${e.type}:${e.value}`, nodes.length)
    nodes.push({
      id: `e:${e.type}:${e.value}`, kind: 'entity', label: e.value, etype: e.type,
      degree: e.alertIds.length, x: 0, y: 0, vx: 0, vy: 0,
    })
    typeCounts[e.type] = (typeCounts[e.type] ?? 0) + 1
  }

  const edges: GraphEdge[] = []
  for (const a of alerts) {
    const ents = entitiesOf(a).filter((e) => entKeySet.has(`${e.type}:${e.value}`))
    if (!ents.length) continue // nothing represented on the graph → stays off
    idx.set(`a:${a.id}`, nodes.length)
    nodes.push({
      id: `a:${a.id}`, kind: 'alert', label: a.id, sev: a.severity, title: a.title, status: a.status,
      degree: ents.length, inIncident: incidentAlertIds?.has(a.id) || undefined,
      x: 0, y: 0, vx: 0, vy: 0,
    })
    for (const e of ents) {
      edges.push({ a: idx.get(`e:${e.type}:${e.value}`)!, b: idx.get(`a:${a.id}`)! })
    }
  }

  // ---- adjacency (hover neighborhoods) ----
  const adjacency: Array<Array<{ node: number; edge: number }>> = nodes.map(() => [])
  edges.forEach((e, i) => {
    adjacency[e.a]?.push({ node: e.b, edge: i })
    adjacency[e.b]?.push({ node: e.a, edge: i })
  })

  // ---- positions: carry over when known, seed a circle otherwise ----
  const cx = width / 2
  const cy = height / 2
  const R = Math.min(nodes.length * 12, Math.min(width, height) * 0.42)
  nodes.forEach((n, i) => {
    const prev = prevPositions?.get(n.id)
    if (prev) {
      n.x = prev.x
      n.y = prev.y
    } else {
      const ang = (i / Math.max(1, nodes.length)) * Math.PI * 2
      n.x = cx + Math.cos(ang) * R + (Math.random() - 0.5) * 24
      n.y = cy + Math.sin(ang) * R + (Math.random() - 0.5) * 24
    }
  })

  return {
    nodes,
    edges,
    adjacency,
    counts: {
      entities: nodes.filter((n) => n.kind === 'entity').length,
      alerts: nodes.filter((n) => n.kind === 'alert').length,
    },
    topEntities: topEnts
      .filter((e) => e.alertIds.length >= 2)
      .slice(0, 3)
      .map((e) => ({ type: e.type, value: e.value, degree: e.alertIds.length })),
    typeCounts,
  }
}
