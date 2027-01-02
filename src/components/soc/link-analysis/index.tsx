'use client'

// ============================================================
// CyberRange SOC — v45: LINK ANALYSIS WORKBENCH.
// Full redesign of the link-analysis surface to the industry
// standard (Microsoft Sentinel investigation graph / Maltego /
// i2 Analyst's Notebook): a three-pane workbench instead of a
// standalone canvas —
//   ┌──────────┬────────────────────────────┬──────────┐
//   │ ENTITY   │  GRAPH (SVG, zoom/pan,     │ INSPECTOR│
//   │ RAIL     │  focus-expand, find-path)  │ (detail) │
//   └──────────┴────────────────────────────┴──────────┘
//   · rail — searchable/sortable FULL inventory: text is
//     always readable no matter how dense the graph gets
//   · inspector — the clicked record in full, with actions
//     (investigate / pivot / path / open-in-triage)
//   · investigate mode — grow the graph from one focal
//     entity, +/− per node (Sentinel "expand entity")
//   · find path — i2-style BFS: how are two entities
//     connected through shared alerts?
//   · AI correlation desk — leak-safe digest read of the
//     board's clusters (same discipline as v41/v42)
//   · overview mode keeps the v44 whole-pool picture
// Pure graph model: lib/soc/entity-graph-model.ts (tested).
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import type { AlertView } from '@/lib/soc/store'
import {
  buildEntityIndex, buildGraphModel, buildInvestigation, findEntityPath,
  type EntityRecord, type PathStep,
} from '@/lib/soc/entity-graph-model'
import type {  GraphCorrelatorData  } from '@/lib/soc/ai-task-types'
import { downloadText } from '@/lib/soc/report-export'
import { useAiTask, AiPanel } from '../ai/ai-kit'
import { GraphCanvas, type Selection } from './graph-canvas'
import { EntityRail, type RailSort } from './entity-rail'
import { Inspector } from './inspector'
import { SEV_ORDER, sevColor, entityColor, IN_INCIDENT, PATH_COLOR, STRENGTH_COLOR, ENTITY_LEGEND, shapeGlyph, entityShape } from './palette'
import { Crosshair, Link2, Sparkles, X, ListTree, ArrowRightLeft, Network, Download, FileJson } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export interface LinkAnalysisScope {
  kind: 'pool' | 'incident'
  id?: string
  title?: string
}

export interface LinkAnalysisProps {
  alerts: AlertView[]
  /** entity click → pivot the triage queue */
  onPivotEntity: (value: string) => void
  /** alert click → open in triage */
  onOpenAlert: (id: string) => void
  /** alert ids already attached to an incident (pool view) */
  incidentAlertIds?: ReadonlySet<string>
  /** total workbench height (default 480) */
  height?: number
  /** AI read scope — pool (default) or a specific incident */
  scope?: LinkAnalysisScope
}

const MAX_SELECT_ENTITIES = 150

export function LinkAnalysis({
  alerts, onPivotEntity, onOpenAlert, incidentAlertIds, height = 480, scope,
}: LinkAnalysisProps) {
  const resolvedScope: LinkAnalysisScope = scope ?? { kind: 'pool' }
  const rootRef = useRef<HTMLDivElement>(null)

  /* ---------------- workbench state ---------------- */
  const [mode, setMode] = useState<'overview' | 'investigate'>('overview')
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [selected, setSelected] = useState<Selection>(null)
  const [hiddenTypes, setHiddenTypes] = useState<ReadonlySet<string>>(new Set())
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<RailSort>('connections')
  const [railOpen, setRailOpen] = useState(false)
  const [pathPanel, setPathPanel] = useState(false)
  // v216 BATCH 4: the workbench legend (shape + colour + label grammar)
  const [legendOpen, setLegendOpen] = useState(false)
  const [pathFrom, setPathFrom] = useState<string | null>(null)
  const [pathTo, setPathTo] = useState<string | null>(null)
  const [pathResult, setPathResult] = useState<PathStep[] | null | undefined>(undefined)
  const [aiOpen, setAiOpen] = useState(false)

  const ai = useAiTask<GraphCorrelatorData>('graph-correlator')

  /* ---------------- Esc closes overlays ---------------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (pathPanel) { setPathPanel(false); return }
      if (aiOpen) { setAiOpen(false); return }
      if (legendOpen) { setLegendOpen(false); return }
      if (railOpen) { setRailOpen(false); return }
      if (selected) { setSelected(null) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pathPanel, aiOpen, legendOpen, railOpen, selected])

  /* ---------------- derived data ---------------- */
  const index = useMemo(() => buildEntityIndex(alerts, incidentAlertIds), [alerts, incidentAlertIds])

  const overviewModel = useMemo(
    () => buildGraphModel(alerts, {
      maxEntities: 30,
      hiddenTypes: hiddenTypes.size ? hiddenTypes : undefined,
      incidentAlertIds,
    }),
    [alerts, hiddenTypes, incidentAlertIds],
  )

  const investigateModel = useMemo(
    () => (focusKey ? buildInvestigation(index, {
      focusKey,
      expanded,
      hiddenTypes: hiddenTypes.size ? hiddenTypes : undefined,
      incidentAlertIds,
    }) : null),
    [index, focusKey, expanded, hiddenTypes, incidentAlertIds],
  )

  const model = mode === 'investigate' ? (investigateModel ?? overviewModel) : overviewModel

  const railRecords = useMemo(() => {
    const q = search.trim().toLowerCase()
    let rows = index.records.filter((r) => !hiddenTypes.has(r.type))
    if (q) rows = rows.filter((r) => r.value.toLowerCase().includes(q) || r.type.toLowerCase().includes(q))
    const sorted = [...rows]
    if (sort === 'name') sorted.sort((a, b) => a.value.localeCompare(b.value))
    else if (sort === 'recent') sorted.sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : -1))
    else sorted.sort((a, b) => b.degree - a.degree || a.value.localeCompare(b.value))
    return sorted
  }, [index, hiddenTypes, search, sort])

  const pathKeys = useMemo(
    () => (pathResult?.length
      ? new Set(pathResult.map((s) => (s.kind === 'entity' ? `e:${s.key}` : `a:${s.alertId}`)))
      : null),
    [pathResult],
  )

  /* ---------------- actions ---------------- */
  function selectEntity(key: string) {
    setSelected({ kind: 'entity', key })
  }

  function toggleType(t: string) {
    setHiddenTypes((prev) => {
      const next = new Set(prev)
      if (next.has(t)) next.delete(t)
      else next.add(t)
      return next
    })
  }

  function investigateFrom(key: string) {
    setMode('investigate')
    setFocusKey(key)
    setExpanded(new Set([`e:${key}`])) // auto 1-hop — Sentinel expands the focus node
    setSelected({ kind: 'entity', key })
    setPathResult(undefined)
    setPathPanel(false)
    setRailOpen(false)
  }

  function clearInvestigate() {
    setMode('overview')
    setFocusKey(null)
    setExpanded(new Set())
  }

  function toggleExpand(nodeId: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId)
      else next.add(nodeId)
      return next
    })
  }

  function enterInvestigate() {
    if (mode === 'investigate') return
    // no focus yet → start from the strongest correlation
    const seed = index.records[0]?.key
    if (seed) investigateFrom(seed)
    else setMode('investigate')
  }

  function openPathPanel(fromKey?: string) {
    setPathPanel(true)
    setPathResult(undefined)
    const from = fromKey ?? (selected?.kind === 'entity' ? selected.key : null) ?? index.records[0]?.key ?? null
    setPathFrom(from)
    const recs = index.records
    const to = recs.find((r) => r.key !== from && r.degree >= 2)?.key ?? recs.find((r) => r.key !== from)?.key ?? null
    setPathTo(to)
  }

  function runFindPath() {
    if (!pathFrom || !pathTo || pathFrom === pathTo) { setPathResult(null); return }
    setPathResult(findEntityPath(index, pathFrom, pathTo))
  }

  function runAi() {
    setAiOpen(true)
    void ai.run({
      scope: resolvedScope.kind,
      ...(resolvedScope.kind === 'incident' && resolvedScope.id ? { incidentId: resolvedScope.id } : {}),
    })
  }

  function exportSlug(): string {
    const base = resolvedScope.kind === 'incident' && resolvedScope.id ? resolvedScope.id : 'queue'
    return base.replace(/[^A-Za-z0-9-]/g, '') || 'graph'
  }

  function exportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      scope: resolvedScope,
      mode,
      focusKey,
      counts: model.counts,
      nodes: model.nodes,
      edges: model.edges,
      path: pathResult ?? null,
    }
    downloadText(`link-graph-${exportSlug()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8')
  }

  function exportSvg() {
    const svgEl = rootRef.current?.querySelector('[data-link-graph] svg') as SVGSVGElement | null
    if (!svgEl || typeof XMLSerializer === 'undefined') return
    const clone = svgEl.cloneNode(true) as SVGSVGElement
    const styles = getComputedStyle(svgEl)
    const bg = styles.getPropertyValue('--la-bg').trim() || getComputedStyle(rootRef.current!).backgroundColor || 'white'
    const w = Math.max(1, svgEl.clientWidth || 800)
    const h = Math.max(1, svgEl.clientHeight || 400)
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(w))
    clone.setAttribute('height', String(h))
    clone.setAttribute('viewBox', `0 0 ${w} ${h}`)
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    bgRect.setAttribute('width', '100%')
    bgRect.setAttribute('height', '100%')
    bgRect.setAttribute('fill', bg)
    clone.insertBefore(bgRect, clone.firstChild)
    let serialized = new XMLSerializer().serializeToString(clone)
    serialized = serialized.replace(/var\((--[a-zA-Z0-9-]+)\)/g, (full, name: string) => {
      const val = styles.getPropertyValue(name).trim()
      return val || full
    })
    downloadText(`link-graph-${exportSlug()}.svg`, serialized, 'image/svg+xml;charset=utf-8')
  }

  const focusRecord: EntityRecord | null = focusKey ? index.byKey.get(focusKey) ?? null : null
  const resetKey = `${mode}:${focusKey ?? ''}`
  const selectEntities = index.records.slice(0, MAX_SELECT_ENTITIES)

  /* ---------------- render ---------------- */
  return (
    <div ref={rootRef} className="overflow-hidden rounded-lg border border-sd-line bg-sd-base/60" style={{ height }} data-link-workbench>
      {/* ---- toolbar ---- */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-sd-line px-2">
        <div className="flex overflow-hidden rounded border border-sd-line-soft" data-mode-segment>
          <button
            onClick={() => { if (mode !== 'overview') clearInvestigate() }}
            className={cn('px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors', mode === 'overview' ? 'bg-sd-cobalt/10 text-sd-cobalt-text' : 'bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}
          >
            <Network className="mr-1 inline h-3 w-3" />Overview
          </button>
          <button
            onClick={enterInvestigate}
            className={cn('px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors', mode === 'investigate' ? 'bg-sd-cobalt/10 text-sd-cobalt-text' : 'bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}
          >
            <Crosshair className="mr-1 inline h-3 w-3" />Investigate
          </button>
        </div>

        {mode === 'investigate' && focusRecord ? (
          <div className="flex min-w-0 items-center gap-1 rounded border border-sd-cobalt/30 bg-sd-cobalt/5 px-1.5 py-0.5" data-investigating>
            <Crosshair className="h-3 w-3 shrink-0 text-sd-cobalt-text" />
            <span className="max-w-[160px] truncate font-mono text-[10px] font-semibold text-sd-cobalt-pale" title={focusRecord.value}>{focusRecord.value}</span>
            <span className="font-mono text-[9px] text-sd-sec-mid">· {model.counts.alerts}a/{model.counts.entities}e</span>
            <button onClick={clearInvestigate} className="press ml-0.5 text-sd-sec-mid hover:text-sd-ink-2" aria-label="Back to overview">
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}

        <span className="flex-1" />

        <button
          onClick={exportSvg}
          title="Export graph as SVG"
          disabled={!model.nodes.length}
          className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 text-[10px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-text disabled:opacity-40"
        >
          <Download className="h-3 w-3" />SVG
        </button>
        <button
          onClick={exportJson}
          title="Export graph nodes, edges, and active path as JSON"
          disabled={!model.nodes.length}
          className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 text-[10px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-text disabled:opacity-40"
        >
          <FileJson className="h-3 w-3" />JSON
        </button>
        <button
          onClick={() => (pathPanel ? setPathPanel(false) : openPathPanel())}
          title="Find how two entities connect through shared alerts"
          className={cn(
            'press inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors',
            pathPanel || pathResult?.length ? 'border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/10 text-sd-sevhigh' : 'border-sd-line-soft bg-sd-surface text-sd-sec-strong hover:border-sd-sevhigh/50 hover:text-sd-sevhigh',
          )}
        >
          <Link2 className="h-3 w-3" />Path
        </button>
        <button
          onClick={runAi}
          disabled={ai.busy}
          className="press inline-flex items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-surface px-2 py-0.5 text-[10px] font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep/70 hover:text-sd-cobalt-pale disabled:opacity-60"
        >
          <Sparkles className="h-3 w-3" />AI correlation
        </button>
        <button
          onClick={() => setRailOpen((v) => !v)}
          className="press rounded border border-sd-line-soft bg-sd-surface p-1 text-sd-sec-strong md:hidden"
          aria-label="Toggle entity list"
        >
          <ListTree className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* ---- the three panes ---- */}
      <div className="relative flex min-h-0" style={{ height: height - 36 - 28 }}>
        {/* left rail */}
        <aside
          className={cn(
            'w-60 shrink-0 flex-col border-r border-sd-line bg-sd-base/95 backdrop-blur md:bg-transparent md:backdrop-blur-none',
            railOpen ? 'absolute inset-y-0 left-0 z-30 flex' : 'hidden md:flex',
          )}
        >
          <EntityRail
            records={railRecords}
            totalRecords={index.records.length}
            typeCounts={index.typeCounts}
            hiddenTypes={hiddenTypes}
            selectedKey={selected?.kind === 'entity' ? selected.key : null}
            focusKey={focusKey}
            search={search}
            sort={sort}
            onSearch={setSearch}
            onSort={setSort}
            onToggleType={toggleType}
            onSelect={(key) => { selectEntity(key); setRailOpen(false) }}
            onClose={() => setRailOpen(false)}
          />
        </aside>

        {/* center canvas */}
        <div className="relative min-w-0 flex-1">
          <GraphCanvas
            model={model}
            resetKey={resetKey}
            mode={mode}
            selectedKey={selected}
            pathKeys={pathKeys}
            onSelect={setSelected}
            onExpand={toggleExpand}
            onPivotEntity={onPivotEntity}
            onOpenAlert={onOpenAlert}
          />

          {/* v216 BATCH 4: the workbench legend — one visual grammar
              (shape + colour + label for every entity type) plus the
              evidence-vs-coincidence rule the pivoting guide teaches. */}
          <div className="absolute bottom-2 left-2 z-10 max-w-[min(430px,92%)] rounded-lg border border-sd-line bg-sd-base/95 px-2 py-1.5 backdrop-blur" data-graph-legend>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <button
                onClick={() => setLegendOpen((v) => !v)}
                aria-label={legendOpen ? 'Collapse the workbench legend' : 'Expand the workbench legend'}
                className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec transition-colors hover:text-sd-ink-2"
              >
                <Network className="h-3 w-3 text-sd-cobalt-deep" /> Legend {legendOpen ? '−' : '+'}
              </button>
              {legendOpen ? (
                <>
                  {ENTITY_LEGEND.map((e) => (
                    <span key={e.type} className="flex items-center gap-1" title={e.label}>
                      <svg width="9" height="9" viewBox="-6 -6 12 12" style={{ color: entityColor(e.type) }} aria-hidden>
                        {shapeGlyph(entityShape(e.type), 4.2)}
                      </svg>
                      <span className="text-[9px] text-sd-sec-mid">{e.label}</span>
                    </span>
                  ))}
                  <span className="flex items-center gap-1" title="Find-path highlight">
                    <svg width="9" height="9" viewBox="-6 -6 12 12" aria-hidden><circle r={4} fill="none" stroke={PATH_COLOR} strokeWidth={1.4} strokeDasharray="3 2" /></svg>
                    <span className="text-[9px] text-sd-sec-mid">path</span>
                  </span>
                </>
              ) : null}
            </div>
            <div className="mt-1 border-t border-sd-line/70 pt-1 text-[9px] leading-snug text-sd-sec-dim">
              Evidence vs coincidence: a shared sighting is weak until two independent records agree — expand the entity, check who else touches it, and ask what would make this link benign before you pivot the queue on it.
            </div>
          </div>

          {/* find-path overlay */}
          {pathPanel ? (
            <div className="absolute left-2 top-2 z-20 w-[min(430px,92%)] rounded-lg border border-sd-sevhigh-btn/30 bg-sd-base/95 p-2 backdrop-blur" data-path-panel>
              <div className="mb-1.5 flex items-center gap-1.5">
                <Link2 className="h-3 w-3 text-sd-sevhigh" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh">find path</span>
                <span className="text-[9px] text-sd-sec-dim">how are these two connected?</span>
                <span className="flex-1" />
                <button onClick={() => { setPathPanel(false); setPathResult(undefined) }} className="press text-sd-sec-mid hover:text-sd-ink-2" aria-label="Close path finder">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <PathSelect entities={selectEntities} value={pathFrom} onChange={setPathFrom} placeholder="from entity" />
                <button
                  onClick={() => { setPathFrom(pathTo); setPathTo(pathFrom) }}
                  className="press rounded border border-sd-line-soft bg-sd-surface p-1 text-sd-sec hover:text-sd-sevhigh"
                  aria-label="Swap endpoints"
                  title="Swap endpoints"
                >
                  <ArrowRightLeft className="h-3 w-3" />
                </button>
                <PathSelect entities={selectEntities} value={pathTo} onChange={setPathTo} placeholder="to entity" />
                <button
                  onClick={runFindPath}
                  disabled={!pathFrom || !pathTo || pathFrom === pathTo}
                  className="press rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-2 py-1 text-[10px] font-bold text-sd-sevhigh transition-colors hover:bg-sd-sevhigh-btn/20 disabled:opacity-40"
                >
                  Find
                </button>
              </div>
              {pathResult === null ? (
                <div className="mt-1.5 text-[10px] text-sd-sec-mid">
                  No shared alerts between these two — they sit in disjoint clusters on this board.
                </div>
              ) : null}
              {pathResult?.length ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-sd-line pt-1.5" data-path-result>
                  <span className="font-mono text-[9px] text-sd-sec-dim">{Math.max(0, pathResult.filter((s) => s.kind === 'alert').length)} hop{pathResult.filter((s) => s.kind === 'alert').length === 1 ? '' : 's'}</span>
                  {pathResult.map((s, i) => {
                    if (s.kind === 'entity') {
                      const [type, ...rest] = s.key.split(':')
                      const value = rest.join(':')
                      return (
                        <span key={i} className="inline-flex items-center gap-1">
                          {i > 0 ? <span className="text-sd-line-soft">→</span> : null}
                          <button
                            onClick={() => selectEntity(s.key)}
                            className="press rounded border border-sd-line-soft bg-sd-line/60 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-ink-2 hover:border-sd-sec-mid"
                            style={{ color: entityColor(type) }}
                            title={`${type}:${value}`}
                          >
                            {value.length > 16 ? `${value.slice(0, 15)}…` : value}
                          </button>
                        </span>
                      )
                    }
                    const a = index.alertsById.get(s.alertId)
                    return (
                      <span key={i} className="inline-flex items-center gap-1">
                        <span className="text-sd-line-soft">→</span>
                        <button
                          onClick={() => setSelected({ kind: 'alert', key: s.alertId })}
                          className="press rounded border px-1.5 py-0.5 font-mono text-[9.5px]"
                          style={{ borderColor: `color-mix(in srgb, ${sevColor(a?.severity)} 35%, transparent)`, color: sevColor(a?.severity) }}
                          title={a?.title ?? s.alertId}
                        >
                          {s.alertId.split('-').pop()}
                        </button>
                      </span>
                    )
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* AI correlation desk overlay — solid backing so graph edges
              never run through the text */}
          {aiOpen ? (
            <div className="absolute bottom-2 left-2 z-20 max-h-[88%] w-[min(400px,92%)] overflow-y-auto rounded-xl bg-sd-base/97 shadow-xl shadow-black/40" data-ai-correlation>
              <AiPanel
                title="AI correlation desk"
                busy={ai.busy}
                error={ai.error}
                onRetry={runAi}
                onClose={() => setAiOpen(false)}
                source={ai.source}
                note={resolvedScope.kind === 'incident' ? `incident: ${resolvedScope.title ?? ''}` : 'live queue'}
                className="border-sd-line bg-transparent"
              >
                {ai.data ? (
                  <div className="space-y-2.5">
                    <p className="text-[11.5px] font-semibold leading-snug text-sd-ink">{ai.data.headline}</p>
                    {ai.data.clusters.map((c, i) => (
                      <div key={i} className="rounded border border-sd-line bg-sd-surface/50 p-2">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STRENGTH_COLOR[c.strength] ?? STRENGTH_COLOR.low }} />
                          <span className="break-all font-mono text-[10.5px] font-bold text-sd-ink">{c.entities}</span>
                          <span className="ml-auto shrink-0 rounded border border-sd-line-soft px-1 text-[8.5px] font-bold uppercase text-sd-sec">{c.strength}</span>
                        </div>
                        <p className="mt-1 text-[10px] leading-relaxed text-sd-sec">{c.read}</p>
                      </div>
                    ))}
                    {ai.data.pivots.length ? (
                      <div>
                        <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">next pivots</div>
                        <ul className="space-y-1">
                          {ai.data.pivots.map((p, i) => (
                            <li key={i} className="flex gap-1.5 text-[10px] leading-relaxed text-sd-sec-strong">
                              <span className="text-sd-cobalt">▸</span>{p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    <div className="rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 p-2 text-[10px] leading-relaxed text-sd-sevhigh-text/90">
                      <b className="uppercase tracking-wider">caution</b> — {ai.data.caution}
                    </div>
                  </div>
                ) : null}
              </AiPanel>
            </div>
          ) : null}
        </div>

        {/* right inspector */}
        {selected ? (
          <aside className="absolute inset-y-0 right-0 z-20 flex w-72 shrink-0 flex-col border-l border-sd-line bg-sd-base/95 backdrop-blur md:relative md:z-0 md:bg-transparent md:backdrop-blur-none">
            <Inspector
              index={index}
              selected={selected}
              topEntities={model.topEntities}
              onClose={() => setSelected(null)}
              onSelectEntity={selectEntity}
              onOpenAlert={onOpenAlert}
              onPivotEntity={onPivotEntity}
              onInvestigate={investigateFrom}
              onFindPathFrom={(key) => openPathPanel(key)}
            />
          </aside>
        ) : null}
      </div>

      {/* ---- status bar ---- */}
      <div className="flex h-7 shrink-0 items-center gap-x-3 overflow-x-auto border-t border-sd-line px-2 text-[9px] text-sd-sec-mid" data-link-status>
        {SEV_ORDER.map((s) => (
          <span key={s} className="inline-flex shrink-0 items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: sevColor(s) }} />{s}
          </span>
        ))}
        {incidentAlertIds?.size ? (
          <span className="inline-flex shrink-0 items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full border border-dashed" style={{ borderColor: IN_INCIDENT }} />in an incident
          </span>
        ) : null}
        {pathResult?.length ? (
          <span className="inline-flex shrink-0 items-center gap-1" style={{ color: PATH_COLOR }}>
            <span className="h-2 w-2 rounded-full" style={{ background: PATH_COLOR }} />path
          </span>
        ) : null}
        <span className="flex-1" />
        <span className="shrink-0 font-mono">
          {model.counts.alerts} alerts · {model.counts.entities} entities{railRecords.length !== index.records.length ? ` · rail: ${railRecords.length}` : ''}
        </span>
        <span className="hidden shrink-0 sm:inline">scroll zoom · drag pan · click select · dbl-click pivot</span>
      </div>
    </div>
  )
}

/* ---------------- path endpoint select ---------------- */

function PathSelect({
  entities, value, onChange, placeholder,
}: {
  entities: Array<{ key: string; type: string; value: string; degree: number }>
  value: string | null
  onChange: (k: string) => void
  placeholder: string
}) {
  return (
    <Select value={value ?? ''} onValueChange={onChange}>
      <SelectTrigger className="h-7 min-w-0 flex-1 border-sd-line-soft bg-sd-surface text-[10px] text-sd-ink-2">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-64 border-sd-line-soft bg-sd-surface text-[10px] text-sd-ink-2">
        {entities.map((e) => (
          <SelectItem key={e.key} value={e.key} className="font-mono">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: entityColor(e.type) }} />
              {e.value.length > 26 ? `${e.value.slice(0, 25)}…` : e.value}
              {e.degree >= 2 ? <span className="text-sd-cobalt-deep">×{e.degree}</span> : null}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
