// ============================================================
// CyberRange SOC — v44/v45: entity link-analysis graph model
// Pure, React-free graph construction shared by the link-analysis
// workbench (components/soc/link-analysis) and the test suite:
//   v44 — entity aggregation, degree ranking, type filtering,
//         incident flagging, position carry-over (overview graph)
//   v45 — full entity INDEX (uncapped, temporal, searchable),
//         find-path BFS (i2-style "how are these connected?"),
//         focus+expand INVESTIGATION subgraphs (Sentinel/Maltego
//         style) and the leak-safe AI correlation digest.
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
  /** v45 investigate mode: node can reveal its other side (+ button) */
  expandable?: boolean
  /** v45 investigate mode: node already expanded (− button) */
  expanded?: boolean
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

/* ============================================================
 * v45 — the entity INDEX: the full, uncapped inventory behind
 * the workbench's left rail. Everything the analyst can read
 * (values, degrees, first/last seen, incident exposure) lives
 * here in DOM text — no label can ever be unreadable.
 * ============================================================ */

export interface EntityRecord {
  /** 'type:value' — the canonical entity key */
  key: string
  type: string
  value: string
  alertIds: string[]
  /** number of alerts sharing this entity */
  degree: number
  /** min/max createdAt across the member alerts */
  firstSeen: string
  lastSeen: string
  /** member alerts already attached to an incident (pool view) */
  incidentCount: number
}

export interface EntityIndex {
  /** sorted by degree desc, then value — the rail's default order */
  records: EntityRecord[]
  byKey: Map<string, EntityRecord>
  alertsById: Map<string, PlatformAlert>
  /** entity type → count across ALL entities (facet chips, uncapped) */
  typeCounts: Record<string, number>
  totalAlerts: number
}

export function buildEntityIndex(alerts: PlatformAlert[], incidentAlertIds?: ReadonlySet<string>): EntityIndex {
  const byKey = new Map<string, EntityRecord>()
  const alertsById = new Map<string, PlatformAlert>()
  const typeCounts: Record<string, number> = {}

  for (const a of alerts) {
    alertsById.set(a.id, a)
    for (const e of entitiesOf(a)) {
      const key = `${e.type}:${e.value}`
      let rec = byKey.get(key)
      if (!rec) {
        rec = { key, type: e.type, value: e.value, alertIds: [], degree: 0, firstSeen: a.createdAt, lastSeen: a.createdAt, incidentCount: 0 }
        byKey.set(key, rec)
        typeCounts[e.type] = (typeCounts[e.type] ?? 0) + 1
      }
      if (!rec.alertIds.includes(a.id)) {
        rec.alertIds.push(a.id)
        rec.degree = rec.alertIds.length
        if (a.createdAt < rec.firstSeen) rec.firstSeen = a.createdAt
        if (a.createdAt > rec.lastSeen) rec.lastSeen = a.createdAt
        if (incidentAlertIds?.has(a.id)) rec.incidentCount++
      }
    }
  }

  const records = [...byKey.values()].sort((x, y) => y.degree - x.degree || x.value.localeCompare(y.value))
  return { records, byKey, alertsById, typeCounts, totalAlerts: alerts.length }
}

/* ---------------- find path (i2 "Find Path" / "common connections") ---------------- */

export type PathStep =
  | { kind: 'entity'; key: string }
  | { kind: 'alert'; alertId: string }

/** BFS shortest chain between two entities through the bipartite
 *  entity↔alert graph: entity → shared alert → sibling entity → …
 *  Returns null when the two share no alerts (disjoint clusters). */
export function findEntityPath(index: EntityIndex, fromKey: string, toKey: string): PathStep[] | null {
  if (!index.byKey.has(fromKey) || !index.byKey.has(toKey)) return null
  if (fromKey === toKey) return [{ kind: 'entity', key: fromKey }]

  // BFS over alternating layers: entity keys and alert ids
  const visitedEntities = new Set<string>([fromKey])
  const visitedAlerts = new Set<string>()
  const prev = new Map<string, { node: string; via: 'entity' | 'alert' }>() // node → predecessor
  let queue: string[] = [fromKey] // entity keys at even depth, alert ids at odd
  let depthIsAlert = false

  while (queue.length) {
    const next: string[] = []
    for (const cur of queue) {
      if (depthIsAlert) {
        // alert → its entities
        const alert = index.alertsById.get(cur)
        if (!alert) continue
        for (const e of entitiesOf(alert)) {
          const key = `${e.type}:${e.value}`
          if (visitedEntities.has(key)) continue
          visitedEntities.add(key)
          prev.set(`e:${key}`, { node: cur, via: 'alert' })
          if (key === toKey) return tracePath(prev, fromKey, toKey)
          next.push(key)
        }
      } else {
        // entity → its alerts
        const rec = index.byKey.get(cur)
        if (!rec) continue
        for (const aid of rec.alertIds) {
          if (visitedAlerts.has(aid)) continue
          visitedAlerts.add(aid)
          prev.set(`a:${aid}`, { node: cur, via: 'entity' })
          next.push(aid)
        }
      }
    }
    queue = next
    depthIsAlert = !depthIsAlert
  }
  return null
}

/** walk the predecessor chain back from `toKey` and flip it around */
function tracePath(prev: Map<string, { node: string; via: 'entity' | 'alert' }>, fromKey: string, toKey: string): PathStep[] {
  const steps: PathStep[] = [{ kind: 'entity', key: toKey }]
  let cursor = `e:${toKey}`
  while (cursor !== `e:${fromKey}`) {
    const p = prev.get(cursor)
    if (!p) break // defensive — BFS guarantees a chain
    if (p.via === 'alert') {
      // cursor is an ENTITY discovered from alert p.node → step to that alert
      steps.push({ kind: 'alert', alertId: p.node })
      cursor = `a:${p.node}`
    } else {
      // cursor is an ALERT discovered from entity p.node → step to that entity
      steps.push({ kind: 'entity', key: p.node })
      cursor = `e:${p.node}`
    }
  }
  steps.reverse()
  return steps
}

/* ============================================================
 * v45 — the INVESTIGATION subgraph (Sentinel investigation
 * graph / Maltego transform pattern): start from a focal entity,
 * expand node by node. Only expanded nodes reveal their other
 * side, so the analyst grows the picture deliberately.
 * ============================================================ */

export interface InvestigationOpts {
  focusKey: string
  /** node ids ('e:type:value' / 'a:alertId') the analyst expanded */
  expanded: ReadonlySet<string>
  /** entity types hidden via the facet chips */
  hiddenTypes?: ReadonlySet<string>
  /** alert ids already attached to an incident (dashed ring) */
  incidentAlertIds?: ReadonlySet<string>
  prevPositions?: ReadonlyMap<string, { x: number; y: number }>
  width?: number
  height?: number
}

export function buildInvestigation(index: EntityIndex, opts: InvestigationOpts): GraphModel {
  const { focusKey, expanded, hiddenTypes, incidentAlertIds, prevPositions, width = 520, height = 420 } = opts
  const hidden = (t: string) => hiddenTypes?.has(t) ?? false

  // ---- closure: what is visible? ----
  const visibleEntities = new Map<string, EntityRecord>()
  const focusRec = index.byKey.get(focusKey)
  if (focusRec && !hidden(focusRec.type)) visibleEntities.set(focusRec.key, focusRec)

  const visibleAlerts = new Map<string, PlatformAlert>()
  // alerts revealed by expanded entities
  for (const [ek, rec] of index.byKey) {
    if (!expanded.has(`e:${ek}`) || hidden(rec.type)) continue
    if (!visibleEntities.has(ek)) visibleEntities.set(ek, rec)
    for (const aid of rec.alertIds) {
      const a = index.alertsById.get(aid)
      if (a) visibleAlerts.set(aid, a)
    }
  }
  // entities revealed by expanded alerts
  for (const [aid, a] of index.alertsById) {
    if (!expanded.has(`a:${aid}`)) continue
    visibleAlerts.set(aid, a)
    for (const e of entitiesOf(a)) {
      if (hidden(e.type)) continue
      const rec = index.byKey.get(`${e.type}:${e.value}`)
      if (rec && !visibleEntities.has(rec.key)) visibleEntities.set(rec.key, rec)
    }
  }

  // ---- assemble nodes ----
  const nodes: GraphNode[] = []
  const idx = new Map<string, number>()
  const typeCounts: Record<string, number> = {}
  for (const rec of visibleEntities.values()) {
    const id = `e:${rec.key}`
    idx.set(id, nodes.length)
    const isExpanded = expanded.has(id)
    nodes.push({
      id, kind: 'entity', label: rec.value, etype: rec.type,
      degree: rec.degree, // full-board degree — context, not just visible edges
      expanded: isExpanded || undefined,
      expandable: (!isExpanded && rec.degree > 0) || undefined,
      x: 0, y: 0, vx: 0, vy: 0,
    })
    typeCounts[rec.type] = (typeCounts[rec.type] ?? 0) + 1
  }
  for (const a of visibleAlerts.values()) {
    const id = `a:${a.id}`
    const ents = entitiesOf(a).filter((e) => visibleEntities.has(`${e.type}:${e.value}`))
    const isExpanded = expanded.has(id)
    const hasMore = entitiesOf(a).some((e) => !hidden(e.type) && !visibleEntities.has(`${e.type}:${e.value}`))
    idx.set(id, nodes.length)
    nodes.push({
      id, kind: 'alert', label: a.id, sev: a.severity, title: a.title, status: a.status,
      degree: ents.length,
      inIncident: incidentAlertIds?.has(a.id) || undefined,
      expanded: isExpanded || undefined,
      expandable: (!isExpanded && hasMore) || undefined,
      x: 0, y: 0, vx: 0, vy: 0,
    })
  }

  // ---- edges: induced bipartite over the visible sets ----
  const edges: GraphEdge[] = []
  for (const a of visibleAlerts.values()) {
    for (const e of entitiesOf(a)) {
      const ei = idx.get(`e:${e.type}:${e.value}`)
      const ai = idx.get(`a:${a.id}`)
      if (ei === undefined || ai === undefined) continue
      edges.push({ a: ei, b: ai })
    }
  }

  return finalizeGraph(nodes, edges, {
    prevPositions, width, height,
    focusId: focusRec ? `e:${focusKey}` : undefined,
    topEntities: [...visibleEntities.values()]
      .filter((r) => r.degree >= 2)
      .sort((x, y) => y.degree - x.degree)
      .slice(0, 3)
      .map((r) => ({ type: r.type, value: r.value, degree: r.degree })),
    typeCounts,
  })
}

/* ============================================================
 * v44 — the OVERVIEW graph (kept verbatim in behavior): top-N
 * entities by degree + every alert that touches one of them.
 * ============================================================ */

export interface BuildGraphOpts {
  /** hard cap on entity nodes so the canvas stays readable (default 30) */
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
  const { maxEntities = 30, hiddenTypes, incidentAlertIds, prevPositions, width = 520, height = 420 } = opts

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

  return finalizeGraph(nodes, edges, {
    prevPositions, width, height,
    topEntities: topEnts
      .filter((e) => e.alertIds.length >= 2)
      .slice(0, 3)
      .map((e) => ({ type: e.type, value: e.value, degree: e.alertIds.length })),
    typeCounts,
  })
}

/* ---------------- shared assembly tail (both graphs) ---------------- */

interface FinalizeOpts {
  prevPositions?: ReadonlyMap<string, { x: number; y: number }>
  width: number
  height: number
  focusId?: string
  topEntities: Array<{ type: string; value: string; degree: number }>
  typeCounts: Record<string, number>
}

function finalizeGraph(nodes: GraphNode[], edges: GraphEdge[], opts: FinalizeOpts): GraphModel {
  const { prevPositions, width, height, focusId, topEntities, typeCounts } = opts

  // ---- adjacency (hover neighborhoods) ----
  const adjacency: Array<Array<{ node: number; edge: number }>> = nodes.map(() => [])
  edges.forEach((e, i) => {
    adjacency[e.a]?.push({ node: e.b, edge: i })
    adjacency[e.b]?.push({ node: e.a, edge: i })
  })

  // ---- positions: carry over when known, seed a circle otherwise ----
  // (investigate mode: the focus entity claims the center)
  const cx = width / 2
  const cy = height / 2
  const fresh = nodes.filter((n) => !prevPositions?.has(n.id))
  const R = Math.min(Math.max(60, fresh.length * 11), Math.min(width, height) * 0.42)
  fresh.forEach((n, i) => {
    const baseAng = (i / Math.max(1, fresh.length)) * Math.PI * 2
    const ang = focusId ? baseAng + Math.PI / 2 : baseAng
    n.x = cx + Math.cos(ang) * R + (Math.random() - 0.5) * 24
    n.y = cy + Math.sin(ang) * R + (Math.random() - 0.5) * 24
  })
  for (const n of nodes) {
    const prev = prevPositions?.get(n.id)
    if (prev) {
      n.x = prev.x
      n.y = prev.y
    }
  }
  if (focusId) {
    const f = nodes.find((n) => n.id === focusId)
    if (f && !prevPositions?.has(focusId)) {
      f.x = cx
      f.y = cy
    }
  }

  return {
    nodes,
    edges,
    adjacency,
    counts: {
      entities: nodes.filter((n) => n.kind === 'entity').length,
      alerts: nodes.filter((n) => n.kind === 'alert').length,
    },
    topEntities,
    typeCounts,
  }
}

/* ============================================================
 * v45 — the AI correlation digest (verdict-safe by construction):
 * only the fields the analyst can already see on the board.
 * groundTruth / why / actions / triageGuide never enter it.
 * ============================================================ */

export interface GraphDigestAlert {
  id: string
  sev: string
  status: string
  type: string
  title: string
  createdAt: string
  inIncident?: boolean
  entities: string[]
}

export interface GraphDigest {
  scope: 'pool' | 'incident'
  incidentTitle?: string
  alertCount: number
  entityCount: number
  /** newest-first slice, capped — enough signal for correlation reads */
  alerts: GraphDigestAlert[]
  /** entities shared by 2+ alerts, strongest first (capped 8) */
  topShared: Array<{ key: string; degree: number; incidentCount: number }>
}

export function buildGraphDigest(
  scope: 'pool' | 'incident',
  alerts: PlatformAlert[],
  opts: { incidentTitle?: string; incidentAlertIds?: ReadonlySet<string>; maxAlerts?: number } = {},
): GraphDigest {
  const { incidentTitle, incidentAlertIds, maxAlerts = 40 } = opts
  const index = buildEntityIndex(alerts, incidentAlertIds)
  // newest first, capped — the freshest activity carries the story
  const slice = [...alerts]
    .sort((x, y) => (x.createdAt < y.createdAt ? 1 : x.createdAt > y.createdAt ? -1 : 0))
    .slice(0, maxAlerts)

  return {
    scope,
    incidentTitle: incidentTitle || undefined,
    alertCount: alerts.length,
    entityCount: index.records.length,
    alerts: slice.map((a) => ({
      id: a.id,
      sev: a.severity,
      status: a.status,
      type: a.type,
      title: a.title,
      createdAt: a.createdAt,
      inIncident: (incidentAlertIds?.has(a.id) || undefined) as boolean | undefined,
      entities: entitiesOf(a).map((e) => `${e.type}:${e.value}`),
    })),
    topShared: index.records
      .filter((r) => r.degree >= 2)
      .slice(0, 8)
      .map((r) => ({ key: r.key, degree: r.degree, incidentCount: r.incidentCount })),
  }
}
