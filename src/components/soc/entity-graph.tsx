'use client'

// ============================================================
// CyberRange SOC — v44: entity link-analysis graph (major upgrade)
// The v33 canvas showed every alert ALR-id at 9px — unreadable in
// a busy pool. This rewrite makes the surface a real link-analysis
// tool:
//   · readable labels — entity VALUES with dark backing strokes,
//     degree badges (×N), alert ids only when zoomed in
//   · camera — wheel zoom around the cursor, drag to pan,
//     double-click empty space / button to reset, node dragging
//   · hover neighborhoods — dim everything else, light up the
//     entity's alert cluster, rich tooltip (titles, not just ids)
//   · legend — toggle entity types on/off; top-shared chips pivot
//     the queue in one click
//   · stable — positions carry over across rebuilds (no more
//     scrambling on every new alert) and the simulation freezes
//     when settled (no idle CPU)
//   · incident-aware — alerts already inside an incident wear a
//     dashed cyan ring, so reported clusters stand out from the
//     ones still brewing
// Graph model lives in lib/soc/entity-graph-model.ts (pure, tested).
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { PlatformAlert } from '@/lib/soc/store'
import { buildGraphModel, type GraphNode } from '@/lib/soc/entity-graph-model'
import { Network, Plus, Minus, Maximize2 } from 'lucide-react'

/* ---------------- palette ---------------- */

const ENTITY_COLOR: Record<string, string> = {
  host: '#4D9FFF',
  account: '#9BB8FF',
  user: '#9BB8FF',
  ip: '#FBBF24',
  domain: '#E879F9',
  hash: '#34D399',
  file: '#34D399',
  url: '#A78BFA',
  process: '#FB923C',
  device: '#94A3B8',
  mailbox: '#F472B6',
  'cloud-account': '#22D3EE',
}

const SEV_COLOR: Record<string, string> = {
  Critical: '#F87171', High: '#FB923C', Medium: '#FBBF24', Low: '#3B82F6', Info: '#7E93A8',
}

const IN_INCIDENT = '#22D3EE'

/* ---------------- component ---------------- */

export interface EntityGraphProps {
  alerts: PlatformAlert[]
  /** entity click → pivot the triage queue */
  onPivotEntity: (value: string) => void
  /** alert click → open in triage */
  onOpenAlert: (id: string) => void
  /** hard cap on entity nodes (default 28) */
  maxEntities?: number
  height?: number
  /** alert ids already attached to an incident — drawn with a dashed ring */
  incidentAlertIds?: ReadonlySet<string>
}

interface Meta {
  alerts: number
  entities: number
  width: number
  topEntities: Array<{ type: string; value: string; degree: number }>
  typeCounts: Record<string, number>
}

const ZOOM_MIN = 0.35
const ZOOM_MAX = 3

export function EntityGraph({ alerts, onPivotEntity, onOpenAlert, maxEntities = 28, height = 420, incidentAlertIds }: EntityGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  // ---- graph state (refs are for the rAF loop; state mirrors for DOM) ----
  const nodesRef = useRef<GraphNode[]>([])
  const edgesRef = useRef<Array<{ a: number; b: number }>>([])
  const adjRef = useRef<Array<Array<{ node: number; edge: number }>>>([])
  const posMemoRef = useRef<Map<string, { x: number; y: number }>>(new Map())

  // ---- camera + simulation (mutated inside the loop only) ----
  const camRef = useRef({ x: 0, y: 0, zoom: 1 })
  const simRef = useRef({ alpha: 1, active: true })
  const dirtyRef = useRef(true)
  const rafRef = useRef(0)
  const kickRef = useRef<() => void>(() => { /* armed by the loop effect */ })
  const hoverRef = useRef<GraphNode | null>(null)

  const dragRef = useRef<{ mode: 'pan' | 'node' | null; nodeIdx: number; lastX: number; lastY: number; moved: boolean }>({ mode: null, nodeIdx: -1, lastX: 0, lastY: 0, moved: false })

  const [hover, setHover] = useState<{ x: number; y: number; node: GraphNode; titles: string[]; extra: number } | null>(null)
  const [meta, setMeta] = useState<Meta>({ alerts: 0, entities: 0, width: 0, topEntities: [], typeCounts: {} })
  const [hiddenTypes, setHiddenTypes] = useState<ReadonlySet<string>>(new Set())
  const [zoomPct, setZoomPct] = useState(100)

  // ---- rebuild keys (stable identities for the effect deps) ----
  const graphKey = useMemo(
    () => alerts.map((a) => `${a.id}:${a.severity}:${a.status}`).join('|'),
    [alerts],
  )
  const hiddenKey = useMemo(() => [...hiddenTypes].sort().join(','), [hiddenTypes])
  const incidentKey = useMemo(
    () => (incidentAlertIds ? [...incidentAlertIds].sort().join(',') : ''),
    [incidentAlertIds],
  )

  /* ---------------- graph build (position carry-over) ---------------- */
  useEffect(() => {
    // remember where everything was so the layout doesn't scramble
    const prev = posMemoRef.current
    for (const n of nodesRef.current) prev.set(n.id, { x: n.x, y: n.y })
    const model = buildGraphModel(alerts, {
      maxEntities,
      hiddenTypes,
      incidentAlertIds: incidentKey ? incidentAlertIds : undefined,
      prevPositions: prev,
      width: wrapRef.current?.clientWidth ?? 520,
      height,
    })
    nodesRef.current = model.nodes
    edgesRef.current = model.edges
    adjRef.current = model.adjacency
    simRef.current = { alpha: 1, active: true }
    dirtyRef.current = true
    kickRef.current()
    // render mirror — deferred so the cascading-render lint rule stays quiet
    const t = window.setTimeout(() => {
      setMeta({
        alerts: model.counts.alerts,
        entities: model.counts.entities,
        width: wrapRef.current?.clientWidth ?? 0,
        topEntities: model.topEntities,
        typeCounts: model.typeCounts,
      })
    }, 0)
    return () => window.clearTimeout(t)
  }, [graphKey, hiddenKey, incidentKey, maxEntities, height])

  /* ---------------- simulation + render loop (freezes when settled) ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let W = 0
    let H = height
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      W = wrap.clientWidth
      H = height
      canvas.width = W * dpr
      canvas.height = H * dpr
      canvas.style.width = `${W}px`
      canvas.style.height = `${H}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      dirtyRef.current = true
      kickRef.current()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const simulate = () => {
      const nodes = nodesRef.current
      const edges = edgesRef.current
      if (!nodes.length) return
      const sim = simRef.current
      // repulsion (O(n²) fine at ≤ ~130 nodes)
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i]!, b = nodes[j]!
          let dx = b.x - a.x, dy = b.y - a.y
          let d2 = dx * dx + dy * dy
          if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1 }
          const d = Math.sqrt(d2)
          const rep = (2600 * sim.alpha) / d2
          const fx = (dx / d) * rep, fy = (dy / d) * rep
          a.vx -= fx; a.vy -= fy
          b.vx += fx; b.vy += fy
        }
      }
      // springs along edges
      for (const e of edges) {
        const a = nodes[e.a], b = nodes[e.b]
        if (!a || !b) continue
        const dx = b.x - a.x, dy = b.y - a.y
        const d = Math.max(1, Math.sqrt(dx * dx + dy * dy))
        const f = (d - 95) * 0.014 * sim.alpha
        const fx = (dx / d) * f, fy = (dy / d) * f
        a.vx += fx; a.vy += fy
        b.vx -= fx; b.vy -= fy
      }
      // gravity + integrate + damping
      for (const n of nodes) {
        n.vx += (W / 2 - n.x) * 0.003 * sim.alpha
        n.vy += (H / 2 - n.y) * 0.003 * sim.alpha
        n.vx *= 0.85; n.vy *= 0.85
        n.x += Math.max(-6, Math.min(6, n.vx))
        n.y += Math.max(-6, Math.min(6, n.vy))
      }
      sim.alpha *= 0.994
      if (sim.alpha < 0.05) sim.active = false
    }

    const draw = () => {
      const nodes = nodesRef.current
      const edges = edgesRef.current
      const adj = adjRef.current
      const cam = camRef.current
      const hov = hoverRef.current
      const zoom = cam.zoom
      ctx.clearRect(0, 0, W, H)

      // hover neighborhood (node index set) — everything else dims
      let hood: Set<number> | null = null
      if (hov) {
        const hi = nodes.indexOf(hov)
        hood = new Set<number>([hi])
        if (hi >= 0) for (const nb of adj[hi] ?? []) hood.add(nb.node)
      }

      const sx = (x: number) => x * zoom + cam.x
      const sy = (y: number) => y * zoom + cam.y
      const dim = (i: number) => (hood && !hood.has(i) ? 0.13 : 1)

      // ---- edges ----
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i]!
        const a = nodes[e.a], b = nodes[e.b]
        if (!a || !b) continue
        const inHood = hood ? hood.has(e.a) && hood.has(e.b) : false
        const ent = a.kind === 'entity' ? a : b
        ctx.beginPath()
        ctx.moveTo(sx(a.x), sy(a.y))
        ctx.lineTo(sx(b.x), sy(b.y))
        if (inHood) {
          ctx.strokeStyle = ENTITY_COLOR[ent.etype ?? ''] ?? '#22D3EE'
          ctx.globalAlpha = 0.85
          ctx.lineWidth = 1.6
        } else {
          ctx.strokeStyle = 'rgba(113, 113, 122, 0.9)'
          ctx.globalAlpha = hood ? 0.05 : 0.16
          ctx.lineWidth = 1
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      // ---- nodes (shapes only — labels are a second, decluttered pass) ----
      const crowded = nodes.length > 45
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]!
        const alpha = dim(i)
        if (alpha < 1) ctx.globalAlpha = alpha
        const isHov = n === hov
        const px = sx(n.x), py = sy(n.y)

        if (n.kind === 'entity') {
          const r = 6 + Math.min(6, n.degree - 1)
          const col = ENTITY_COLOR[n.etype ?? ''] ?? '#94A3B8'
          // halo (stronger when hovered)
          ctx.globalAlpha = (isHov ? 0.32 : 0.16) * alpha
          ctx.fillStyle = col
          ctx.beginPath()
          ctx.arc(px, py, r + (isHov ? 10 : 6), 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = alpha
          ctx.beginPath()
          ctx.arc(px, py, r, 0, Math.PI * 2)
          ctx.fill()
          if (isHov) {
            ctx.strokeStyle = '#FFFFFF'
            ctx.lineWidth = 1.5
            ctx.stroke()
          }
        } else {
          const r = 4.5
          const c = SEV_COLOR[n.sev ?? ''] ?? '#7E93A8'
          // in-incident marker: dashed cyan ring
          if (n.inIncident) {
            ctx.setLineDash([3, 2])
            ctx.strokeStyle = IN_INCIDENT
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.arc(px, py, r + 3.5, 0, Math.PI * 2)
            ctx.stroke()
            ctx.setLineDash([])
          }
          ctx.strokeStyle = c
          ctx.lineWidth = isHov ? 2.6 : 2
          ctx.fillStyle = 'rgba(24, 24, 27, 0.92)'
          ctx.beginPath()
          ctx.arc(px, py, r, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      }

      // ---- labels: collision-aware declutter ----
      // Each label claims a rectangle; overlapping or edge-clipped labels are
      // dropped. Priority order: hovered node first, then the most-shared
      // entities — so when the pool is dense the correlation story (the big
      // shared nodes) stays readable and single stragglers yield.
      const fontPx = Math.max(9.5, Math.min(16, 10.5 * Math.pow(zoom, 0.7)))
      const badgePx = Math.max(9, fontPx - 1)
      const alertFontPx = Math.max(9, fontPx - 1.5)
      const showAlertLabels = zoom >= 1.35
      const placed: Array<[number, number, number, number]> = []
      const rectFree = (x1: number, y1: number, x2: number, y2: number) => {
        if (x1 < 2 || y1 < 2 || x2 > W - 2 || y2 > H - 2) return false // edge-clipped → drop
        for (const r of placed) {
          if (x1 < r[2] && x2 > r[0] && y1 < r[3] && y2 > r[1]) return false
        }
        return true
      }
      const labelOrder = nodes
        .map((_, i) => i)
        .sort((a, b) => {
          const na = nodes[a]!, nb = nodes[b]!
          const da = na === hov ? 1e9 : na.kind === 'entity' ? na.degree : 0
          const db = nb === hov ? 1e9 : nb.kind === 'entity' ? nb.degree : 0
          return db - da
        })

      for (const i of labelOrder) {
        const n = nodes[i]!
        const isHov = n === hov
        const px = sx(n.x), py = sy(n.y)
        const alpha = dim(i)
        if (alpha < 1) ctx.globalAlpha = alpha
        ctx.textAlign = 'left'
        ctx.lineWidth = 3
        ctx.strokeStyle = 'rgba(9, 9, 11, 0.92)'

        if (n.kind === 'entity') {
          // degree-1 stragglers only label on hover or in quiet graphs
          if (!(isHov || !crowded || n.degree >= 2)) { ctx.globalAlpha = 1; continue }
          const r = 6 + Math.min(6, n.degree - 1)
          const label = n.label.length > 18 ? `${n.label.slice(0, 17)}…` : n.label
          const ly = py + r + fontPx + 3
          ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`
          const lw = ctx.measureText(label).width
          const badge = n.degree >= 3 ? `×${n.degree}` : null
          ctx.font = `700 ${badgePx}px ui-monospace, monospace`
          const bw = badge ? ctx.measureText(badge).width + 5 : 0
          const x1 = px - lw / 2 - 1, x2 = px + lw / 2 + 2 + bw
          const y1 = ly - fontPx, y2 = ly + 3
          if (!isHov && !rectFree(x1, y1, x2, y2)) { ctx.globalAlpha = 1; continue }
          placed.push([x1, y1, x2, y2])
          ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`
          ctx.strokeText(label, px - lw / 2, ly)
          ctx.fillStyle = 'rgba(244, 244, 245, 0.95)'
          ctx.fillText(label, px - lw / 2, ly)
          if (badge) {
            ctx.font = `700 ${badgePx}px ui-monospace, monospace`
            ctx.strokeText(badge, px + lw / 2 + 5, ly)
            ctx.fillStyle = '#67E8F9'
            ctx.fillText(badge, px + lw / 2 + 5, ly)
          }
        } else if (showAlertLabels || isHov) {
          // alert ids only when the user has zoomed into the cluster
          const r = 4.5
          const c = SEV_COLOR[n.sev ?? ''] ?? '#7E93A8'
          const short = n.label.split('-').pop() ?? n.label
          const ly = py - r - 4
          ctx.font = `500 ${alertFontPx}px ui-monospace, monospace`
          const w = ctx.measureText(short).width
          const x1 = px - w / 2 - 1, x2 = px + w / 2 + 1
          const y1 = ly - alertFontPx, y2 = ly + 3
          if (!isHov && !rectFree(x1, y1, x2, y2)) { ctx.globalAlpha = 1; continue }
          placed.push([x1, y1, x2, y2])
          ctx.strokeText(short, px - w / 2, ly)
          ctx.fillStyle = c
          ctx.fillText(short, px - w / 2, ly)
        }
        ctx.globalAlpha = 1
      }
    }

    const frame = () => {
      rafRef.current = 0
      if (simRef.current.active) {
        simulate()
        dirtyRef.current = true
      }
      if (dirtyRef.current) {
        draw()
        dirtyRef.current = false
      }
      if (simRef.current.active || dirtyRef.current) rafRef.current = requestAnimationFrame(frame)
    }
    const ensureLoop = () => {
      dirtyRef.current = true
      if (!rafRef.current) rafRef.current = requestAnimationFrame(frame)
    }
    kickRef.current = ensureLoop
    ensureLoop()

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
      ro.disconnect()
    }
  }, [height])

  /* ---------------- wheel zoom (non-passive, cursor-anchored) ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const cam = camRef.current
      const rect = canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const z0 = cam.zoom
      const z1 = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z0 * Math.exp(-e.deltaY * 0.0014)))
      if (z1 === z0) return
      // keep the world point under the cursor fixed
      cam.x = mx - ((mx - cam.x) / z0) * z1
      cam.y = my - ((my - cam.y) / z0) * z1
      cam.zoom = z1
      setZoomPct(Math.round(z1 * 100))
      kickRef.current()
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [])

  /* ---------------- pointer: hover / drag / pan / click ---------------- */
  function nodeAt(mx: number, my: number): GraphNode | null {
    const cam = camRef.current
    for (const n of nodesRef.current) {
      const r = n.kind === 'entity' ? 12 + Math.min(5, n.degree - 1) : 9
      const px = n.x * cam.zoom + cam.x
      const py = n.y * cam.zoom + cam.y
      if ((px - mx) ** 2 + (py - my) ** 2 <= r * r) return n
    }
    return null
  }

  function relPos(e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const { x, y } = relPos(e)
    const n = nodeAt(x, y)
    dragRef.current = { mode: n ? 'node' : 'pan', nodeIdx: n ? nodesRef.current.indexOf(n) : -1, lastX: x, lastY: y, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const { x, y } = relPos(e)
    const d = dragRef.current
    if (!d.mode) {
      // hover only — update state just when the node changes (no render spam).
      // Neighbor titles are computed here (event handlers may read refs) so
      // render never touches the simulation's node/adjacency refs.
      const n = nodeAt(x, y)
      if ((n?.id ?? null) !== (hoverRef.current?.id ?? null)) {
        hoverRef.current = n
        setHover(n ? { x, y, node: n, ...neighborInfo(n) } : null)
        kickRef.current()
      } else if (n && hover) {
        setHover({ ...hover, x, y })
      }
      return
    }
    const dx = x - d.lastX
    const dy = y - d.lastY
    if (Math.abs(dx) + Math.abs(dy) > 0) {
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true
      if (d.mode === 'pan') {
        camRef.current.x += dx
        camRef.current.y += dy
      } else {
        const n = nodesRef.current[d.nodeIdx]
        if (n) {
          const cam = camRef.current
          n.x += dx / cam.zoom
          n.y += dy / cam.zoom
          simRef.current.alpha = Math.max(simRef.current.alpha, 0.3)
          simRef.current.active = true
        }
      }
      d.lastX = x
      d.lastY = y
      kickRef.current()
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = dragRef.current
    dragRef.current = { mode: null, nodeIdx: -1, lastX: 0, lastY: 0, moved: false }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    if (d.mode && !d.moved) {
      const { x, y } = relPos(e)
      const n = nodeAt(x, y)
      if (!n) return
      if (n.kind === 'entity') onPivotEntity(n.label)
      else onOpenAlert(n.id.slice(2))
    }
  }

  /** tooltip payload for a hovered node — called from event handlers only,
   *  where reading the live node/adjacency refs is allowed */
  function neighborInfo(n: GraphNode): { titles: string[]; extra: number } {
    if (n.kind !== 'entity') return { titles: [], extra: 0 }
    const hi = nodesRef.current.indexOf(n)
    const titles = (hi >= 0 ? adjRef.current[hi] ?? [] : [])
      .map((nb) => nodesRef.current[nb.node])
      .filter((m): m is GraphNode => !!m && m.kind === 'alert')
      .slice(0, 3)
      .map((m) => m.title ?? m.label)
    return { titles, extra: Math.max(0, n.degree - 3) }
  }

  function zoomBy(factor: number) {
    const cam = camRef.current
    const wrap = wrapRef.current
    const mx = (wrap?.clientWidth ?? 0) / 2
    const my = height / 2
    const z0 = cam.zoom
    const z1 = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z0 * factor))
    cam.x = mx - ((mx - cam.x) / z0) * z1
    cam.y = my - ((my - cam.y) / z0) * z1
    cam.zoom = z1
    setZoomPct(Math.round(z1 * 100))
    kickRef.current()
  }

  function resetView() {
    camRef.current = { x: 0, y: 0, zoom: 1 }
    setZoomPct(100)
    kickRef.current()
  }

  function toggleType(t: string) {
    setHiddenTypes((prev) => {
      const next = new Set(prev)
      if (next.has(t)) next.delete(t)
      else next.add(t)
      return next
    })
  }

  const legendTypes = useMemo(
    () => Object.entries(meta.typeCounts).sort((a, b) => b[1] - a[1]),
    [meta.typeCounts],
  )

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1"><Network className="h-3 w-3 text-cyan-300" /> link analysis — alerts and shared entities</span>
        <span className="font-mono">{meta.alerts} alerts · {meta.entities} entities</span>
        {incidentAlertIds && incidentAlertIds.size > 0 ? (
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full border border-dashed" style={{ borderColor: IN_INCIDENT }} /> in an incident
          </span>
        ) : null}
        <span className="ml-auto hidden sm:inline text-zinc-400">drag to pan · scroll to zoom · click an entity to pivot · click an alert to investigate</span>
      </div>

      {/* top shared entities — the correlation story, in readable DOM text */}
      {meta.topEntities.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">top shared</span>
          {meta.topEntities.map((e) => (
            <button
              key={`${e.type}:${e.value}`}
              onClick={() => onPivotEntity(e.value)}
              title={`Pivot the queue to ${e.value} — appears in ${e.degree} alerts`}
              className="press inline-flex items-center gap-1 rounded border border-cyan-500/25 bg-cyan-500/5 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 transition-colors hover:border-cyan-400/60 hover:bg-cyan-500/15"
            >
              {e.value.length > 22 ? `${e.value.slice(0, 21)}…` : e.value}
              <span className="font-bold text-cyan-200/80">×{e.degree}</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* legend — entity type filters */}
      {legendTypes.length ? (
        <div className="flex flex-wrap items-center gap-1">
          {legendTypes.map(([t, n]) => {
            const hidden = hiddenTypes.has(t)
            return (
              <button
                key={t}
                onClick={() => toggleType(t)}
                title={hidden ? `Show ${t} nodes` : `Hide ${t} nodes`}
                className={cn(
                  'press inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide transition-colors',
                  hidden ? 'border-zinc-800 bg-zinc-900/40 text-zinc-600 line-through' : 'border-zinc-700/70 bg-zinc-800/50 text-zinc-300 hover:border-zinc-600',
                )}
              >
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: hidden ? '#52525B' : (ENTITY_COLOR[t] ?? '#94A3B8') }} />
                {t} {n}
              </button>
            )
          })}
        </div>
      ) : null}

      <div
        ref={wrapRef}
        className="relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/60"
        style={{ height }}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none"
          style={{ cursor: hover ? 'pointer' : 'grab' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => {
            dragRef.current.mode = null
            hoverRef.current = null
            setHover(null)
            kickRef.current()
          }}
          onDoubleClick={resetView}
        />

        {/* zoom controls (touch-friendly) */}
        <div className="absolute bottom-2 right-2 z-10 flex flex-col gap-1">
          <button onClick={() => zoomBy(1.3)} title="Zoom in" className="press rounded border border-zinc-700 bg-zinc-900/90 p-1 text-zinc-300 transition-colors hover:border-cyan-400/50 hover:text-cyan-300"><Plus className="h-3.5 w-3.5" /></button>
          <button onClick={() => zoomBy(1 / 1.3)} title="Zoom out" className="press rounded border border-zinc-700 bg-zinc-900/90 p-1 text-zinc-300 transition-colors hover:border-cyan-400/50 hover:text-cyan-300"><Minus className="h-3.5 w-3.5" /></button>
          <button onClick={resetView} title="Reset view (double-click canvas)" className="press rounded border border-zinc-700 bg-zinc-900/90 p-1 text-zinc-300 transition-colors hover:border-cyan-400/50 hover:text-cyan-300"><Maximize2 className="h-3.5 w-3.5" /></button>
        </div>
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded border border-zinc-800 bg-zinc-900/80 px-1.5 py-0.5 font-mono text-[9px] text-zinc-500">{zoomPct}%</div>

        {/* tooltip */}
        {hover ? (
          <div
            className="glass-pop pointer-events-none absolute z-20 max-w-[260px] rounded-md border border-zinc-700/70 px-2.5 py-2 text-[10px]"
            style={{ left: Math.min(hover.x + 14, Math.max(8, meta.width - 230)), top: Math.max(4, hover.y - 36) }}
          >
            <div className="break-all font-mono font-bold text-zinc-100">{hover.node.label}</div>
            <div className="mt-0.5 text-zinc-500">
              {hover.node.kind === 'entity'
                ? `${hover.node.etype} · appears in ${hover.node.degree} alert${hover.node.degree === 1 ? '' : 's'}`
                : `${hover.node.sev} · ${hover.node.status}`}
            </div>
            {hover.node.kind === 'alert' && hover.node.title ? (
              <div className="mt-1 text-zinc-300">{hover.node.title}</div>
            ) : null}
            {hover.node.kind === 'alert' && hover.node.inIncident ? (
              <div className="mt-1" style={{ color: IN_INCIDENT }}>already in an incident</div>
            ) : null}
            {hover.titles.length ? (
              <div className="mt-1 space-y-0.5 border-t border-zinc-800 pt-1">
                {hover.titles.map((t, i) => (
                  <div key={i} className="truncate text-zinc-400">{t}</div>
                ))}
                {hover.extra > 0 ? <div className="text-zinc-600">+{hover.extra} more</div> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {!meta.alerts && !meta.entities ? (
          <div className="absolute inset-0 flex items-center justify-center text-[11px] text-zinc-600">
            No entities yet — the engine seeds the pool within seconds.
          </div>
        ) : null}
      </div>
    </div>
  )
}
