'use client'

// ============================================================
// CyberRange SOC — v33: entity link-analysis graph
// A canvas force-graph connecting alerts ↔ entities (accounts,
// hosts, IPs, domains, artifacts) across the live pool. This is
// the "link analysis" surface every mature SOC platform has:
// shared infrastructure between otherwise unrelated alerts pops
// out visually instead of hiding in a pivot search.
// Custom lightweight force simulation — no graph library added.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import type { PlatformAlert } from '@/lib/soc/store'
import { Network } from 'lucide-react'

/* ---------------- graph model ---------------- */

type NodeKind = 'alert' | 'entity'

interface GNode {
  id: string
  kind: NodeKind
  label: string
  /** entity type (entity nodes) */
  etype?: string
  /** severity color (alert nodes) */
  sev?: string
  degree: number
  x: number
  y: number
  vx: number
  vy: number
}

interface GEdge { a: number; b: number }

const ENTITY_COLOR: Record<string, string> = {
  host: '#45C4D1',
  account: '#38BDF8',
  user: '#38BDF8',
  ip: '#FBBF24',
  domain: '#E879F9',
  hash: '#34D399',
  file: '#34D399',
  url: '#A78BFA',
  process: '#FB923C',
  device: '#94A3B8',
}

const SEV_COLOR: Record<string, string> = {
  Critical: '#F87171', High: '#FB923C', Medium: '#FBBF24', Low: '#3B82F6', Info: '#7E93A8',
}

function fallbackEntities(a: PlatformAlert): Array<{ type: string; value: string }> {
  const out: Array<{ type: string; value: string }> = []
  if (a.username) out.push({ type: 'account', value: a.username })
  if (a.hostname) out.push({ type: 'host', value: a.hostname })
  if (a.srcIP) out.push({ type: 'ip', value: a.srcIP })
  if (a.dstIP && a.dstIP !== a.srcIP) out.push({ type: 'ip', value: a.dstIP })
  return out
}

export interface EntityGraphProps {
  alerts: PlatformAlert[]
  /** entity click → pivot the triage queue */
  onPivotEntity: (value: string) => void
  /** alert click → open in triage */
  onOpenAlert: (id: string) => void
  /** hard cap on nodes so the canvas stays readable + fast */
  maxEntities?: number
  height?: number
}

export function EntityGraph({ alerts, onPivotEntity, onOpenAlert, maxEntities = 28, height = 420 }: EntityGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ x: number; y: number; node: GNode } | null>(null)
  // render-safe mirror of the graph size/shape (refs are for the rAF loop only)
  const [meta, setMeta] = useState({ entities: 0, alerts: 0, width: 0 })
  const nodesRef = useRef<GNode[]>([])
  const edgesRef = useRef<GEdge[]>([])

  // ---- build the graph (memo on the alert pool identity) ----
  const graphKey = useMemo(
    () => alerts.map((a) => `${a.id}:${a.severity}:${a.status}`).join('|'),
    [alerts],
  )

  useEffect(() => {
    // aggregate entities → alert ids
    const entMap = new Map<string, { type: string; value: string; alertIds: string[] }>()
    for (const a of alerts) {
      const ents = a.entities?.length ? a.entities : fallbackEntities(a)
      for (const e of ents) {
        const key = `${e.type}:${e.value}`
        const cur = entMap.get(key) ?? { type: e.type, value: e.value, alertIds: [] }
        if (!cur.alertIds.includes(a.id)) cur.alertIds.push(a.id)
        entMap.set(key, cur)
      }
    }
    // top entities by degree — the graph shows the strongest correlations
    const topEnts = [...entMap.values()].sort((x, y) => y.alertIds.length - x.alertIds.length).slice(0, maxEntities)
    const entKeySet = new Set(topEnts.map((e) => `${e.type}:${e.value}`))

    const nodes: GNode[] = []
    const idx = new Map<string, number>()
    for (const e of topEnts) {
      idx.set(`e:${e.type}:${e.value}`, nodes.length)
      nodes.push({
        id: `e:${e.type}:${e.value}`, kind: 'entity', label: e.value, etype: e.type,
        degree: e.alertIds.length, x: 0, y: 0, vx: 0, vy: 0,
      })
    }
    const edges: GEdge[] = []
    for (const a of alerts) {
      const ents = (a.entities?.length ? a.entities : fallbackEntities(a)).filter((e) => entKeySet.has(`${e.type}:${e.value}`))
      if (!ents.length) continue // alert with no represented entities stays off the graph
      idx.set(`a:${a.id}`, nodes.length)
      nodes.push({
        id: `a:${a.id}`, kind: 'alert', label: a.id, sev: a.severity,
        degree: ents.length, x: 0, y: 0, vx: 0, vy: 0,
      })
      for (const e of ents) {
        edges.push({ a: idx.get(`e:${e.type}:${e.value}`)!, b: idx.get(`a:${a.id}`)! })
      }
    }
    // seed positions in a circle (deterministic-ish; the sim relaxes fast)
    const R = Math.min(nodes.length * 12, 260)
    nodes.forEach((n, i) => {
      const ang = (i / Math.max(1, nodes.length)) * Math.PI * 2
      n.x = Math.cos(ang) * R + (Math.random() - 0.5) * 24
      n.y = Math.sin(ang) * R + (Math.random() - 0.5) * 24
    })
    nodesRef.current = nodes
    edgesRef.current = edges
    // render mirror — deferred so the linter's cascading-render rule stays quiet
    const t = window.setTimeout(() => {
      setMeta({
        entities: nodes.filter((n) => n.kind === 'entity').length,
        alerts: nodes.filter((n) => n.kind === 'alert').length,
        width: wrapRef.current?.clientWidth ?? 0,
      })
    }, 0)
    return () => window.clearTimeout(t)
  }, [graphKey, alerts, maxEntities])

  // ---- simulation + render loop ----
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    let raf = 0
    let running = true
    let alpha = 1
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const w = wrap.clientWidth
      const h = height
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const step = () => {
      if (!running) return
      const nodes = nodesRef.current
      const edges = edgesRef.current
      const W = wrap.clientWidth
      const H = height
      if (nodes.length) {
        // repulsion (O(n²) fine at ≤ ~80 nodes)
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i], b = nodes[j]
            let dx = b.x - a.x, dy = b.y - a.y
            let d2 = dx * dx + dy * dy
            if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1 }
            const d = Math.sqrt(d2)
            const rep = (2400 * alpha) / d2
            const fx = (dx / d) * rep, fy = (dy / d) * rep
            a.vx -= fx; a.vy -= fy
            b.vx += fx; b.vy += fy
          }
        }
        // springs along edges
        for (const e of edges) {
          const a = nodes[e.a], b = nodes[e.b]
          const dx = b.x - a.x, dy = b.y - a.y
          const d = Math.max(1, Math.sqrt(dx * dx + dy * dy))
          const rest = 92
          const f = ((d - rest) * 0.012 * alpha)
          const fx = (dx / d) * f, fy = (dy / d) * f
          a.vx += fx; a.vy += fy
          b.vx -= fx; b.vy -= fy
        }
        // center gravity + integrate + damping
        for (const n of nodes) {
          n.vx += (W / 2 - n.x) * 0.0025 * alpha
          n.vy += (H / 2 - n.y) * 0.0025 * alpha
          n.vx *= 0.86; n.vy *= 0.86
          n.x += Math.max(-6, Math.min(6, n.vx))
          n.y += Math.max(-6, Math.min(6, n.vy))
        }
        alpha = Math.max(0.05, alpha * 0.995)
      }

      // ---- draw ----
      ctx.clearRect(0, 0, W, H)
      for (const e of edges) {
        const a = nodes[e.a], b = nodes[e.b]
        if (!a || !b) continue
        ctx.strokeStyle = 'rgba(113, 113, 122, 0.22)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
      for (const n of nodes) {
        const r = n.kind === 'entity' ? 5 + Math.min(4, n.degree - 1) : 4.5
        if (n.kind === 'entity') {
          ctx.fillStyle = ENTITY_COLOR[n.etype ?? ''] ?? '#94A3B8'
          ctx.globalAlpha = 0.18
          ctx.beginPath()
          ctx.arc(n.x, n.y, r + 5, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = 1
          ctx.beginPath()
          ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
          ctx.fill()
        } else {
          const c = SEV_COLOR[n.sev ?? ''] ?? '#7E93A8'
          ctx.strokeStyle = c
          ctx.lineWidth = 2
          ctx.fillStyle = 'rgba(24, 24, 27, 0.9)'
          ctx.beginPath()
          ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        }
        // label
        ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace'
        ctx.fillStyle = 'rgba(228, 228, 231, 0.75)'
        ctx.textAlign = 'center'
        const label = n.label.length > 18 ? `${n.label.slice(0, 17)}…` : n.label
        ctx.fillText(label, n.x, n.y + r + 10)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      running = false
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [height, graphKey])

  // ---- hover + click hit-testing ----
  function nodeAt(mx: number, my: number): GNode | null {
    for (const n of nodesRef.current) {
      const r = n.kind === 'entity' ? 10 + Math.min(4, n.degree - 1) : 9
      if ((n.x - mx) ** 2 + (n.y - my) ** 2 <= r * r) return n
    }
    return null
  }

  function relPos(e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const nodes = nodesRef.current
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1"><Network className="h-3 w-3 text-cyan-300" /> link analysis — alerts and shared entities</span>
        <span className="font-mono">{meta.alerts} alerts · {meta.entities} entities</span>
        <span className="ml-auto hidden sm:inline">click an entity to pivot the queue · click an alert to investigate</span>
      </div>
      <div
        ref={wrapRef}
        className="relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/60"
        style={{ height }}
      >
        <canvas
          ref={canvasRef}
          className={cn('block h-full w-full', hover && 'cursor-pointer')}
          onMouseMove={(e) => {
            const { x, y } = relPos(e)
            const n = nodeAt(x, y)
            setHover(n ? { x, y, node: n } : null)
          }}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const { x, y } = relPos(e)
            const n = nodeAt(x, y)
            if (!n) return
            if (n.kind === 'entity') onPivotEntity(n.label)
            else onOpenAlert(n.id.slice(2))
          }}
        />
        {hover ? (
          <div
            className="glass-pop pointer-events-none absolute z-10 max-w-[220px] rounded-md border border-zinc-700/70 px-2 py-1.5 text-[10px]"
            style={{ left: Math.min(hover.x + 12, Math.max(8, meta.width - 200)), top: Math.max(4, hover.y - 34) }}
          >
            <div className="font-mono font-bold text-zinc-100">{hover.node.label}</div>
            <div className="text-zinc-500">
              {hover.node.kind === 'entity'
                ? `${hover.node.etype} · appears in ${hover.node.degree} alert${hover.node.degree === 1 ? '' : 's'}`
                : `alert · ${hover.node.sev}`}
            </div>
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
