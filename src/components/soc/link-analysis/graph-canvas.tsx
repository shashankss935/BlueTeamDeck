'use client'

// ============================================================
// CyberRange SOC — v45: link-analysis graph canvas.
// The v44 canvas drew labels at 9-10px into a bitmap — zooming
// blurred them and the camera even shrank font growth, so text
// never became readable. Industry tools (Sentinel investigation
// graph, Maltego, i2) render the graph as vector with labels
// that scale WITH the camera, and keep the heavy reading in
// side panels. This canvas follows that standard:
//   · SVG — crisp text at any zoom/DPI, DOM hit-testing
//   · labels scale with the camera; LOD hides noise when
//     zoomed out (degree-ranked priority), full text always
//     lives in the rail + inspector
//   · click = select (inspector), double-click = pivot/open
//   · hover = neighborhood highlight + rich tooltip
//   · investigate mode: +/− expand buttons per node
//     (Sentinel-style progressive investigation)
//   · find-path mode: amber flowing chain, rest dimmed
//   · stable layout (position carry-over) + simulation that
//     sleeps when settled — no idle CPU
// Architecture note: the rAF loop mutates node positions in
// refs (loop/handler land) and publishes a state snapshot each
// frame — render never reads refs (react-hooks/refs).
// Pure model: lib/soc/entity-graph-model.ts (tested).
// ============================================================

import { useEffect, useRef, useState } from 'react'
import type { GraphModel, GraphNode } from '@/lib/soc/entity-graph-model'
import { entityColor, sevColor, IN_INCIDENT, PATH_COLOR, shapeGlyph, entityShape } from './palette'
import { Plus, Minus, Maximize2 } from 'lucide-react'

const ZOOM_MIN = 0.25
const ZOOM_MAX = 4

export type Selection = { kind: 'entity' | 'alert'; key: string } | null

export interface GraphCanvasProps {
  model: GraphModel
  /** change → fit view (mode switch / focus change), not on every alert */
  resetKey: string
  mode: 'overview' | 'investigate'
  selectedKey: Selection
  pathKeys: ReadonlySet<string> | null
  onSelect: (sel: Selection) => void
  onExpand: (nodeId: string) => void
  onPivotEntity: (value: string) => void
  onOpenAlert: (id: string) => void
}

interface HoverState {
  sx: number
  sy: number
  id: string
  label: string
  kind: 'entity' | 'alert'
  etype?: string
  sev?: string
  status?: string
  title?: string
  degree: number
  inIncident?: boolean
  titles: string[]
  extra: number
}

/** the render-side snapshot of the live simulation */
interface ViewState {
  nodes: GraphNode[]
  edges: GraphModel['edges']
  adjacency: GraphModel['adjacency']
}

export function GraphCanvas({
  model, resetKey, mode, selectedKey, pathKeys, onSelect, onExpand, onPivotEntity, onOpenAlert,
}: GraphCanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const nodesRef = useRef<GraphNode[]>([])
  const edgesRef = useRef<GraphModel['edges']>([])
  const adjRef = useRef<GraphModel['adjacency']>([])
  const posRef = useRef(new Map<string, { x: number; y: number }>())
  const simRef = useRef({ alpha: 1, active: true })
  const rafRef = useRef(0)
  const camRef = useRef({ x: 0, y: 0, k: 1 })
  const dragRef = useRef({ mode: null as null | 'pan' | 'node', nodeId: null as string | null, lastX: 0, lastY: 0, moved: false })
  const kickRef = useRef<() => void>(() => { /* armed by the loop effect */ })

  const [cam, setCam] = useState({ x: 0, y: 0, k: 1 })
  const [view, setView] = useState<ViewState>({ nodes: [], edges: [], adjacency: [] })
  const [size, setSize] = useState({ w: 800, h: 400 })
  const [hover, setHover] = useState<HoverState | null>(null)
  const [panning, setPanning] = useState(false)

  /* ---------------- size tracking ---------------- */
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const ro = new ResizeObserver(() => {
      setSize({ w: wrap.clientWidth || 800, h: wrap.clientHeight || 400 })
    })
    ro.observe(wrap)
    // initial read deferred — setState must not run synchronously in effects
    const t = window.setTimeout(() => setSize({ w: wrap.clientWidth || 800, h: wrap.clientHeight || 400 }), 0)
    return () => { window.clearTimeout(t); ro.disconnect() }
  }, [])

  /* ---------------- simulation loop (sleeps when settled) ----------------
     Owns every mutation: physics, node dragging feedback, camera-free
     layout settling. Publishes a state snapshot per frame so render
     stays pure (react-hooks/refs compliant). */
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    let W = wrap.clientWidth || 800
    let H = wrap.clientHeight || 400
    const readSize = () => { W = wrap.clientWidth || 800; H = wrap.clientHeight || 400 }

    const publish = () => {
      setView({ nodes: nodesRef.current.slice(), edges: edgesRef.current, adjacency: adjRef.current })
    }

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
          if (d2 < 1) {
            const s1 = `${a.id}|${b.id}|1`
            const s2 = `${a.id}|${b.id}|2`
            let h1 = 2166136261
            let h2 = 2166136261
            for (let k = 0; k < s1.length; k++) { h1 ^= s1.charCodeAt(k); h1 = Math.imul(h1, 16777619) }
            for (let k = 0; k < s2.length; k++) { h2 ^= s2.charCodeAt(k); h2 = Math.imul(h2, 16777619) }
            dx = ((h1 >>> 0) / 0xffffffff) - 0.5
            dy = ((h2 >>> 0) / 0xffffffff) - 0.5
            d2 = dx * dx + dy * dy || 1
          }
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
      if (sim.alpha < 0.05) {
        sim.active = false
        for (const n of nodes) posRef.current.set(n.id, { x: n.x, y: n.y })
      }
    }

    const frame = () => {
      rafRef.current = 0
      readSize()
      if (simRef.current.active) {
        simulate()
        publish()
        rafRef.current = requestAnimationFrame(frame)
      }
    }
    const ensureLoop = () => {
      if (!rafRef.current) rafRef.current = requestAnimationFrame(frame)
    }
    kickRef.current = ensureLoop
    ensureLoop()
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
  }, [])

  /* ---------------- model swap: keep positions, re-heat ---------------- */
  useEffect(() => {
    // carry over every known position so streaming alerts never scramble
    const pos = posRef.current
    for (const n of nodesRef.current) pos.set(n.id, { x: n.x, y: n.y })
    nodesRef.current = model.nodes.map((n) => {
      const p = pos.get(n.id)
      return p ? { ...n, x: p.x, y: p.y } : n
    })
    edgesRef.current = model.edges
    adjRef.current = model.adjacency
    simRef.current = { alpha: 1, active: true }
    // the rAF loop publishes the first snapshot on its next frame — no
    // synchronous setState in effects
    kickRef.current()
  }, [model])

  /* ---------------- camera ---------------- */
  function applyCam(next: { x: number; y: number; k: number }) {
    camRef.current = next
    setCam(next)
  }

  function zoomAt(mx: number, my: number, factor: number) {
    const cam = camRef.current
    const k1 = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.k * factor))
    if (k1 === cam.k) return
    applyCam({
      k: k1,
      x: mx - ((mx - cam.x) / cam.k) * k1,
      y: my - ((my - cam.y) / cam.k) * k1,
    })
  }

  function fitView() {
    const nodes = nodesRef.current
    if (!nodes.length) { applyCam({ x: 0, y: 0, k: 1 }); return }
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity
    for (const n of nodes) {
      const r = n.kind === 'entity' ? 14 : 10
      x1 = Math.min(x1, n.x - r); y1 = Math.min(y1, n.y - r)
      x2 = Math.max(x2, n.x + r); y2 = Math.max(y2, n.y + r)
    }
    const { w, h } = size
    const bw = Math.max(40, x2 - x1), bh = Math.max(40, y2 - y1)
    const k = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.min((w - 120) / bw, (h - 90) / bh, 1.5)))
    applyCam({ k, x: w / 2 - ((x1 + x2) / 2) * k, y: h / 2 - ((y1 + y2) / 2) * k })
  }

  // fit when the investigation context changes (mode/focus), after the
  // layout has had a moment to spread — a second pass catches the settled
  // bbox so the pool doesn't sit in 2/3 of the canvas
  useEffect(() => {
    const t1 = window.setTimeout(() => fitView(), 900)
    const t2 = window.setTimeout(() => fitView(), 2400)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2) }
  }, [resetKey, size.w, size.h])

  /* ---------------- wheel zoom (native listener — must be non-passive) ---------------- */
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = svg.getBoundingClientRect()
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0014))
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  /* ---------------- pointer: hover / pan / node-drag / click ---------------- */
  function nodeFromEvent(e: React.PointerEvent | React.MouseEvent): GraphNode | null {
    const el = (e.target as Element).closest('[data-node]')
    const id = el?.getAttribute('data-node')
    if (!id) return null
    return nodesRef.current.find((n) => n.id === id) ?? null
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if ((e.target as Element).closest('[data-expand]')) return // expand buttons own their clicks
    const n = nodeFromEvent(e)
    dragRef.current = { mode: n ? 'node' : 'pan', nodeId: n?.id ?? null, lastX: e.clientX, lastY: e.clientY, moved: false }
    if (!n) setPanning(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const d = dragRef.current
    if (!d.mode) {
      // hover — only swap state when the node changes (no render spam)
      const n = nodeFromEvent(e)
      const id = n?.id ?? null
      if (id !== (hover?.id ?? null)) {
        if (!n) { setHover(null); return }
        const rect = e.currentTarget.getBoundingClientRect()
        const titles: string[] = []
        if (n.kind === 'entity') {
          const hi = nodesRef.current.indexOf(n)
          for (const nb of hi >= 0 ? adjRef.current[hi] ?? [] : []) {
            const m = nodesRef.current[nb.node]
            if (m?.kind === 'alert' && titles.length < 3) titles.push(m.title ?? m.label)
          }
        }
        setHover({
          sx: e.clientX - rect.left, sy: e.clientY - rect.top,
          id: n.id, label: n.label, kind: n.kind, etype: n.etype, sev: n.sev,
          status: n.status, title: n.title, degree: n.degree, inIncident: n.inIncident,
          titles, extra: Math.max(0, n.degree - titles.length),
        })
      } else if (n && hover) {
        // same node — let the tooltip follow the cursor
        const rect = e.currentTarget.getBoundingClientRect()
        setHover({ ...hover, sx: e.clientX - rect.left, sy: e.clientY - rect.top })
      }
      return
    }
    const dx = e.clientX - d.lastX
    const dy = e.clientY - d.lastY
    if (dx || dy) {
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true
      if (d.mode === 'pan') {
        applyCam({ ...camRef.current, x: camRef.current.x + dx, y: camRef.current.y + dy })
      } else if (d.nodeId) {
        const n = nodesRef.current.find((x) => x.id === d.nodeId)
        if (n) {
          n.x += dx / camRef.current.k
          n.y += dy / camRef.current.k
          simRef.current.alpha = Math.max(simRef.current.alpha, 0.3)
          simRef.current.active = true
          kickRef.current()
        }
      }
      d.lastX = e.clientX
      d.lastY = e.clientY
    }
  }

  function onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    const d = dragRef.current
    dragRef.current = { mode: null, nodeId: null, lastX: 0, lastY: 0, moved: false }
    setPanning(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    if (d.mode && !d.moved) {
      const n = nodeFromEvent(e)
      if (!n) { onSelect(null); return }
      if (n.kind === 'entity') onSelect({ kind: 'entity', key: n.id.slice(2) })
      else onSelect({ kind: 'alert', key: n.id.slice(2) })
    }
  }

  function onDoubleClick(e: React.MouseEvent<SVGSVGElement>) {
    if ((e.target as Element).closest('[data-expand]')) return
    const n = nodeFromEvent(e)
    if (!n) { fitView(); return }
    if (n.kind === 'entity') onPivotEntity(n.label)
    else onOpenAlert(n.id.slice(2))
  }

  /* ---------------- render (state only — no refs) ---------------- */
  const { nodes, edges, adjacency } = view
  const k = cam.k
  const invK = 1 / k // screen-constant label sizing (map-style)

  // highlight sets: path mode takes precedence over neighborhood mode
  const pathMode = !!pathKeys && pathKeys.size > 0
  const focusIdx = hover ? nodes.findIndex((n) => n.id === hover.id) : -1
  const selIdx = selectedKey
    ? nodes.findIndex((n) => n.id === (selectedKey.kind === 'entity' ? `e:${selectedKey.key}` : `a:${selectedKey.key}`))
    : -1
  let hood: Set<number> | null = null
  if (!pathMode) {
    const hi = focusIdx >= 0 ? focusIdx : selIdx
    if (hi >= 0) {
      hood = new Set<number>([hi])
      for (const nb of adjacency[hi] ?? []) hood.add(nb.node)
    }
  }

  const nodeInPath = (i: number) => pathMode && pathKeys!.has(nodes[i]!.id)
  const nodeDim = (i: number) => (pathMode ? !nodeInPath(i) : hood ? !hood.has(i) : false)

  const entityR = (n: GraphNode) => 5.5 + Math.min(5.5, Math.max(0, n.degree - 1) * 1.1)
  const selNodeId = selectedKey ? (selectedKey.kind === 'entity' ? `e:${selectedKey.key}` : `a:${selectedKey.key}`) : null

  /* ---- label pass: LOD by zoom + degree, then screen-space collision
     declutter in priority order (lit > degree). Labels are sized in
     SCREEN pixels (÷ camera scale) — the map-tool standard — so they
     stay readable at any zoom instead of shrinking into noise.
     Coverage rules: the top-10 hubs by degree are ALWAYS labeled (they
     are the correlation story), investigate mode labels every entity
     (its graphs are small), and labels near the right edge flip to the
     left of their node so nothing clips mid-glyph. ---- */
  const ENTITY_FONT = 11.5
  const ALERT_FONT = 9.5
  const CHAR_W = 0.62 // monospace advance ≈ 0.62em
  const labelOn: boolean[] = new Array(nodes.length).fill(false)
  const labelLeft: boolean[] = new Array(nodes.length).fill(false)
  {
    const topEnt = new Set<number>()
    nodes
      .map((n, i) => ({ n, i }))
      .filter((x) => x.n.kind === 'entity')
      .sort((a, b) => b.n.degree - a.n.degree)
      .slice(0, 10)
      .forEach((x) => topEnt.add(x.i))
    const lit = (i: number) => hover?.id === nodes[i]!.id || nodes[i]!.id === selNodeId || nodeInPath(i)
    const lodOk = (n: GraphNode, i: number, isLit: boolean) => {
      if (isLit) return true
      if (mode === 'investigate') {
        if (n.kind === 'entity') return true // small graph — always labeled
        return k >= 0.9
      }
      if (n.kind === 'alert') return k >= 1.25
      if (topEnt.has(i)) return true // the hubs are the story
      if (k >= 1) return true
      if (k >= 0.7) return n.degree >= 3
      if (k >= 0.5) return n.degree >= 4
      return n.degree >= 5
    }
    const rects: Array<[number, number, number, number]> = []
    const order = nodes.map((_, i) => i).sort((a, b) => {
      const na = nodes[a]!, nb = nodes[b]!
      const pa = lit(a) ? 1e9 : na.kind === 'entity' ? na.degree : 0
      const pb = lit(b) ? 1e9 : nb.kind === 'entity' ? nb.degree : 0
      return pb - pa
    })
    for (const i of order) {
      const n = nodes[i]!
      const isLit = lit(i)
      if (!lodOk(n, i, isLit)) continue
      const font = n.kind === 'entity' ? ENTITY_FONT : ALERT_FONT
      const text = n.kind === 'entity'
        ? (n.label.length > 24 ? `${n.label.slice(0, 23)}…` : n.label)
        : (n.label.split('-').pop() ?? n.label)
      const badgeW = n.kind === 'entity' && n.degree >= 2 ? (` ×${n.degree}`.length * font * CHAR_W) : 0
      const r = n.kind === 'entity' ? entityR(n) : 4.5
      const sx = (n.x + r + 5) * k + cam.x
      const sy = n.y * k + cam.y
      const w = text.length * font * CHAR_W + 4 + badgeW
      // near the right edge → flip the label to the left of the node
      const flip = sx + w > size.w - 6
      const rect: [number, number, number, number] = flip
        ? [sx - w - (r * 2 + 10) * k - 2, sy - font / 2 - 1, sx - (r * 2 + 10) * k + 2, sy + font / 2 + 1]
        : [sx - 2, sy - font / 2 - 1, sx + w + 2, sy + font / 2 + 1]
      if (!isLit) {
        // clipped at the canvas edge → drop (lit labels may overflow visually)
        if (rect[0] < 2 || rect[2] > size.w - 2 || rect[1] < 2 || rect[3] > size.h - 2) continue
        let blocked = false
        for (const rr of rects) {
          if (rect[0] < rr[2] && rect[2] > rr[0] && rect[1] < rr[3] && rect[3] > rr[1]) { blocked = true; break }
        }
        if (blocked) continue
      }
      rects.push(rect)
      labelOn[i] = true
      labelLeft[i] = flip
    }
  }

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-sd-base/70" data-link-graph>
      <svg
        ref={svgRef}
        className="h-full w-full touch-none select-none"
        style={{ cursor: panning ? 'grabbing' : hover ? 'pointer' : 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => { dragRef.current.mode = null; setPanning(false); setHover(null) }}
        onDoubleClick={onDoubleClick}
      >
        <g transform={`translate(${cam.x} ${cam.y}) scale(${k})`}>
          {/* ---- edges ---- */}
          {edges.map((e, i) => {
            const a = nodes[e.a], b = nodes[e.b]
            if (!a || !b) return null
            const bothPath = pathMode && pathKeys!.has(a.id) && pathKeys!.has(b.id)
            const bothHood = !!hood && hood.has(e.a) && hood.has(e.b)
            const ent = a.kind === 'entity' ? a : b
            let stroke = 'var(--la-edge)'
            let width = 1
            let opacity = 0.42
            let dash: string | undefined
            if (bothPath) {
              stroke = PATH_COLOR; width = 2.4; opacity = 0.95; dash = '7 5'
            } else if (bothHood) {
              stroke = entityColor(ent.etype); width = 1.6; opacity = 0.88
            } else if (pathMode) {
              opacity = 0.08
            } else if (hood) {
              opacity = 0.1
            }
            return (
              <line
                key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={stroke} strokeWidth={width} opacity={opacity}
                strokeDasharray={dash} className={bothPath ? 'la-flow' : undefined}
              />
            )
          })}

          {/* ---- nodes ---- */}
          {nodes.map((n, i) => {
            const dim = nodeDim(i)
            const isHover = hover?.id === n.id
            const isSel = n.id === selNodeId
            const lit = isHover || isSel || nodeInPath(i)
            if (n.kind === 'entity') {
              const r = entityR(n)
              const col = entityColor(n.etype)
              const label = n.label.length > 24 ? `${n.label.slice(0, 23)}…` : n.label
              return (
                <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={dim ? 0.14 : 1} data-node={n.id} className="cursor-pointer">
                  <circle r={Math.max(r, 11)} fill="transparent" />
                  <circle r={r + (isHover ? 9 : 5)} fill={col} opacity={isHover ? 0.3 : 0.15} />
                  <g style={{ color: col }} fill={col}>{shapeGlyph(entityShape(n.etype), r)}</g>
                  {isSel ? <circle r={r + 3.5} fill="none" stroke="var(--la-ring)" strokeWidth={1.7} /> : null}
                  {nodeInPath(i) ? <circle r={r + 3.5} fill="none" stroke={PATH_COLOR} strokeWidth={1.4} strokeDasharray="3 2" /> : null}
                  {labelOn[i] ? (
                    <text
                      x={labelLeft[i] ? -(r + 5) : r + 5} y={0}
                      textAnchor={labelLeft[i] ? 'end' : 'start'}
                      className="font-mono"
                      fontSize={ENTITY_FONT * invK} fontWeight={lit ? 700 : 600}
                      fill="var(--la-label)"
                      stroke="var(--la-stroke)" strokeWidth={3 * invK} paintOrder="stroke" strokeLinejoin="round"
                    >
                      <tspan>{label}</tspan>
                      {n.degree >= 2 ? <tspan fill="var(--la-tag)" fontWeight={700}>{` ×${n.degree}`}</tspan> : null}
                    </text>
                  ) : null}
                  {mode === 'investigate' && (n.expandable || n.expanded) ? (
                    <ExpandButton nodeId={n.id} y={r + 13} expanded={!!n.expanded} onExpand={onExpand} />
                  ) : null}
                </g>
              )
            }
            // alert node
            const r = 4.5
            const col = sevColor(n.sev)
            const short = n.label.split('-').pop() ?? n.label
            return (
              <g key={n.id} transform={`translate(${n.x} ${n.y})`} opacity={dim ? 0.14 : 1} data-node={n.id} className="cursor-pointer">
                <circle r={Math.max(r, 10)} fill="transparent" />
                {n.inIncident ? (
                  <circle r={r + 3.5} fill="none" stroke={IN_INCIDENT} strokeWidth={1.3} strokeDasharray="3 2" />
                ) : null}
                <circle r={r} fill="var(--la-bg)" stroke={col} strokeWidth={isHover || isSel ? 2.4 : 1.7} />
                {isSel ? <circle r={r + 6.5} fill="none" stroke="var(--la-ring)" strokeWidth={1.5} /> : null}
                {labelOn[i] ? (
                  <text
                    x={labelLeft[i] ? -(r + 5) : r + 5} y={0}
                    textAnchor={labelLeft[i] ? 'end' : 'start'}
                    className="font-mono"
                    fontSize={ALERT_FONT * invK} fontWeight={600} fill={col}
                    stroke="var(--la-stroke)" strokeWidth={3 * invK} paintOrder="stroke" strokeLinejoin="round"
                  >
                    {short}
                  </text>
                ) : null}
                {mode === 'investigate' && (n.expandable || n.expanded) ? (
                  <ExpandButton nodeId={n.id} y={r + 12} expanded={!!n.expanded} onExpand={onExpand} />
                ) : null}
              </g>
            )
          })}
        </g>
      </svg>

      {/* zoom controls + scale readout (one stack, no collisions) */}
      <div className="absolute bottom-2 right-2 z-10 flex flex-col items-end gap-1">
        <div className="pointer-events-none rounded border border-sd-line bg-sd-surface/80 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-mid">{Math.round(k * 100)}%</div>
        <button onClick={() => zoomAt(size.w / 2, size.h / 2, 1.3)} title="Zoom in" className="press rounded border border-sd-line-soft bg-sd-surface/90 p-1 text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"><Plus className="h-3.5 w-3.5" /></button>
        <button onClick={() => zoomAt(size.w / 2, size.h / 2, 1 / 1.3)} title="Zoom out" className="press rounded border border-sd-line-soft bg-sd-surface/90 p-1 text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"><Minus className="h-3.5 w-3.5" /></button>
        <button onClick={fitView} title="Fit view" className="press rounded border border-sd-line-soft bg-sd-surface/90 p-1 text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"><Maximize2 className="h-3.5 w-3.5" /></button>
      </div>

      {/* hover tooltip — titles, not just ids */}
      {hover ? (
        <div
          className="glass-pop pointer-events-none absolute z-20 max-w-[280px] rounded-md border border-sd-line-soft/70 px-2.5 py-2 text-[10px]"
          style={{ left: Math.min(hover.sx + 14, Math.max(8, size.w - 250)), top: Math.max(4, hover.sy - 20) }}
        >
          <div className="break-all font-mono font-bold text-sd-ink">{hover.label}</div>
          <div className="mt-0.5 text-sd-sec-mid">
            {hover.kind === 'entity'
              ? `${hover.etype} · appears in ${hover.degree} alert${hover.degree === 1 ? '' : 's'}`
              : `${hover.sev} · ${hover.status}`}
          </div>
          {hover.kind === 'alert' && hover.title ? <div className="mt-1 text-sd-sec-strong">{hover.title}</div> : null}
          {hover.kind === 'alert' && hover.inIncident ? <div className="mt-1" style={{ color: IN_INCIDENT }}>already in an incident</div> : null}
          {hover.titles.length ? (
            <div className="mt-1 space-y-0.5 border-t border-sd-line pt-1">
              {hover.titles.map((t, i) => <div key={i} className="truncate text-sd-sec">{t}</div>)}
              {hover.extra > 0 ? <div className="text-sd-sec-dim">+{hover.extra} more</div> : null}
            </div>
          ) : null}
          <div className="mt-1 border-t border-sd-line pt-1 text-[9px] text-sd-sec-dim">click to inspect · double-click to {hover.kind === 'entity' ? 'pivot the queue' : 'open in triage'}</div>
        </div>
      ) : null}

      {!nodes.length ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-[11px] text-sd-sec-dim">
          {mode === 'investigate'
            ? 'Nothing expanded yet — tap the + buttons to grow the investigation.'
            : 'No entities yet — the engine seeds the pool within seconds.'}
        </div>
      ) : null}
    </div>
  )
}

/* ---------------- the +/− expand affordance (investigate mode) ---------------- */

function ExpandButton({ nodeId, y, expanded, onExpand }: { nodeId: string; y: number; expanded: boolean; onExpand: (id: string) => void }) {
  return (
    <g
      data-expand={nodeId}
      className="cursor-pointer"
      onClick={(e) => { e.stopPropagation(); onExpand(nodeId) }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <rect x={-9} y={y - 9} width={18} height={18} rx={9} fill="transparent" />
      <circle cy={y} r={6.5} fill="var(--la-bg)" stroke="var(--la-expand)" strokeWidth={1.2} opacity={0.95} />
      <text
        y={y + 3.2} textAnchor="middle" fontSize={10} fontWeight={800}
        fill="var(--la-expand)" className="font-mono pointer-events-none"
      >
        {expanded ? '−' : '+'}
      </text>
    </g>
  )
}
