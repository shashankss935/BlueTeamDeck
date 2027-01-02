'use client'

// ============================================================
// CyberRange SOC — v30 #11: Cold Case archive
// The drawer of unsolved cases: unclassified TRUE-POSITIVE
// alerts that aged out of the live pool. Reopen one and a
// fresh copy re-enters the queue with a NEW intel hit —
// the domain got flagged by a feed after the fact.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Panel, SeverityBadge, EmptyState, timeAgo } from './bits'
import { AiPanel, useAiTask } from './ai/ai-kit'
import type {  ColdcaseReviewData  } from '@/lib/soc/ai-task-types'
import { downloadText } from '@/lib/soc/report-export'
import { cn } from '@/lib/utils'
import {
  Archive, RotateCcw, Snowflake, CheckCircle2, Lock, ChevronRight, FileSearch, Search, Sparkles,
  Download, FileJson, FileText, AlertTriangle,
} from 'lucide-react'

interface ColdCaseDTO {
  id: string
  templateKey: string
  title: string
  severity: string
  category: string
  reason: string
  sealedAt: string
  status: 'cold' | 'reopened' | 'resolved'
  reopenedAt: string | null
  resolvedAt: string | null
  ageDays: number
  reopenedAlertId?: string | null
  /** v216 BATCH 4: seat/estate lane chips (verdict-free). */
  tierBand?: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP' | null
  estate?: string | null
}

function buildArchiveMarkdown(cases: ColdCaseDTO[]): string {
  const lines: string[] = [
    '# Cold Case Archive Export',
    '',
    `- Exported: ${new Date().toISOString()}`,
    `- Cases included: ${cases.length}`,
    '',
    '| ID | Status | Severity | Category | Title | Age (d) | Sealed | Reason |',
    '|---|---|---|---|---|---:|---|---|',
  ]
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ')
  for (const c of cases) {
    lines.push(`| ${esc(c.id)} | ${c.status} | ${c.severity} | ${esc(c.category)} | ${esc(c.title)} | ${c.ageDays} | ${c.sealedAt} | ${esc(c.reason)} |`)
  }
  return lines.join('\n')
}

export function ColdcaseView() {
  const { setView, pushNotif, selectAlert } = useSoc(useShallow((s) => ({ setView: s.setView, pushNotif: s.pushNotif, selectAlert: s.selectAlert })))
  const [cases, setCases] = useState<ColdCaseDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [dossierId, setDossierId] = useState<string | null>(null)
  // v42: AI case consultant — per case, verdict-safe snapshot story
  const consult = useAiTask<ColdcaseReviewData>('coldcase-review')
  const [consultId, setConsultId] = useState<string | null>(null)
  const askConsult = (id: string) => {
    setConsultId(id)
    void consult.run({ id })
  }
  // v33: the archive gets a real workbench — search, status/severity filters, age sort
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'cold' | 'reopened' | 'resolved'>('all')
  const [sevFilter, setSevFilter] = useState('all')
  const [sort, setSort] = useState<'oldest' | 'newest' | 'severity'>('oldest')

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const r = await fetch('/api/soc/coldcase', { cache: 'no-store' })
      const j = (await r.json().catch(() => ({}))) as { cases?: ColdCaseDTO[]; error?: string; message?: string }
      if (!r.ok) {
        const msg = j.message ?? j.error ?? `Failed to load archive (HTTP ${r.status})`
        setLoadError(msg)
        setCases([])
        pushNotif('warn', msg)
        return
      }
      setCases(j.cases ?? [])
      setSelectedIds((prev) => {
        const coldIds = new Set((j.cases ?? []).filter((c) => c.status === 'cold').map((c) => c.id))
        const next = new Set<string>()
        for (const id of prev) if (coldIds.has(id)) next.add(id)
        return next
      })
    } catch {
      const msg = 'Failed to load cold case archive — the API did not respond.'
      setLoadError(msg)
      setCases([])
    } finally {
      setLoading(false)
    }
  }, [pushNotif])

  useEffect(() => { void load() }, [load])

  async function reopen(id: string) {
    if (busyId || bulkBusy) return
    setBusyId(id)
    try {
      const r = await fetch('/api/soc/coldcase', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'reopen', id }),
      })
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string; alertId?: string }
      if (!r.ok || !j.ok) {
        pushNotif('warn', j.message ?? j.error ?? `Reopen failed (HTTP ${r.status})`)
        void load()
        return
      }
      pushNotif('info', j.message ?? 'Cold case reopened and added to triage queue.')
      // v33: deep-link — reopen lands you IN the fresh alert, not just the queue
      if (j.alertId) selectAlert(j.alertId)
      setView('triage')
    } catch {
      pushNotif('warn', 'Reopen failed — the archive API did not respond.')
    } finally {
      setBusyId(null)
    }
  }

  async function bulkReopen() {
    const ids = [...selectedIds]
    if (!ids.length || bulkBusy || busyId) return
    setBulkBusy(true)
    let okCount = 0
    const errors: string[] = []
    for (const id of ids) {
      try {
        const r = await fetch('/api/soc/coldcase', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ type: 'reopen', id }),
        })
        const j = (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string }
        if (r.ok && j.ok) okCount++
        else errors.push(j.message ?? j.error ?? `${id}: HTTP ${r.status}`)
      } catch {
        errors.push(`${id}: network error`)
      }
    }
    setBulkBusy(false)
    setSelectedIds(new Set())
    if (okCount > 0) {
      pushNotif('info', `Bulk reopened ${okCount}/${ids.length} cold case${ids.length === 1 ? '' : 's'}${errors.length ? ` (${errors.length} failed: ${errors[0]})` : ''}`)
    } else {
      pushNotif('warn', `Bulk reopen failed — ${errors[0] ?? 'no cases could be reopened'}`)
    }
    await load()
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const cold = cases.filter((c) => c.status === 'cold')
  const open = cases.filter((c) => c.status === 'reopened')
  const done = cases.filter((c) => c.status === 'resolved')

  // v33: filter + search + sort — the archive is a workbench now
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = cases.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false
      if (sevFilter !== 'all' && c.severity !== sevFilter) return false
      if (needle && !`${c.title} ${c.category} ${c.reason} ${c.severity}`.toLowerCase().includes(needle)) return false
      return true
    })
    const sevRank = (s: string) => {
      const idx = ['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(s)
      return idx === -1 ? 99 : idx
    }
    if (sort === 'oldest') list = [...list].sort((a, b) => a.sealedAt.localeCompare(b.sealedAt))
    else if (sort === 'newest') list = [...list].sort((a, b) => b.sealedAt.localeCompare(a.sealedAt))
    else list = [...list].sort((a, b) => sevRank(a.severity) - sevRank(b.severity) || a.sealedAt.localeCompare(b.sealedAt))
    return list
  }, [cases, q, statusFilter, sevFilter, sort])

  const visibleColdIds = useMemo(() => visible.filter((c) => c.status === 'cold').map((c) => c.id), [visible])
  const allVisibleColdSelected = visibleColdIds.length > 0 && visibleColdIds.every((id) => selectedIds.has(id))

  const exportMarkdown = () => {
    downloadText(`cold-cases-${new Date().toISOString().slice(0, 10)}.md`, buildArchiveMarkdown(visible), 'text/markdown;charset=utf-8')
  }
  const exportJson = () => {
    downloadText(
      `cold-cases-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), count: visible.length, cases: visible }, null, 2),
      'application/json;charset=utf-8',
    )
  }

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
            <Archive className="h-5 w-5 text-sd-cobalt-text" /> Cold Cases
          </h1>
          <p className="text-xs text-sd-sec-mid">
            Unresolved alerts sealed from the live queue across all verdict types — stale IOCs, evidence that went quiet. Reopen one and it comes back with fresh intel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-sd-sec-mid">
          <span className="rounded border border-sd-line bg-sd-surface/60 px-2 py-1">{cold.length} cold</span>
          <span className="rounded border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/5 px-2 py-1 text-sd-cobalt-text">{open.length} reopened</span>
          <span className="rounded border border-sd-mint/25 bg-sd-mint/5 px-2 py-1 text-sd-mint">{done.length} resolved</span>
          <Button
            size="sm" variant="outline" disabled={!visible.length}
            onClick={exportMarkdown}
            className="h-7 gap-1 border-sd-line-soft bg-sd-surface px-2 font-sans text-[10px] hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
          >
            <Download className="h-3 w-3" /> Export .md
          </Button>
          <Button
            size="sm" variant="outline" disabled={!visible.length}
            onClick={exportJson}
            className="h-7 gap-1 border-sd-line-soft bg-sd-surface px-2 font-sans text-[10px] hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
          >
            <FileJson className="h-3 w-3" /> Export .json
          </Button>
        </div>
      </div>

      {loading ? (
        <Panel><p className="p-4 text-center text-xs text-sd-sec-mid">Opening the archive…</p></Panel>
      ) : loadError ? (
        <Panel>
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <AlertTriangle className="h-7 w-7 text-sd-sevcrit" />
            <div className="text-xs font-semibold text-sd-ink">{loadError}</div>
            <Button size="sm" variant="outline" onClick={() => void load()} className="h-7 text-xs">Retry</Button>
          </div>
        </Panel>
      ) : !cases.length ? (
        <Panel>
          <EmptyState
            icon={<Snowflake className="h-8 w-8" />}
            title="No cold cases yet"
            hint="Unclassified alerts the shift never finished slide out of the live queue and get sealed here — the drawer is mixed-verdict by design, and opening a case never implies one."
          />
        </Panel>
      ) : (
        <>
          {/* v33: workbench controls */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the archive — title, category, reason…"
                className="h-8 border-sd-line-soft bg-sd-surface pl-7 text-xs placeholder:text-sd-sec-dim" />
            </div>
            <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5">
              {(['all', 'cold', 'reopened', 'resolved'] as const).map((s) => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  className={cn('rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors',
                    statusFilter === s ? 'bg-sd-cobalt/20 text-sd-cobalt-pale' : 'text-sd-sec-mid hover:text-sd-sec-strong')}>
                  {s}
                </button>
              ))}
            </div>
            <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value)} aria-label="Filter by severity"
              className="h-8 rounded border border-sd-line-soft bg-sd-surface px-2 text-[10px] text-sd-sec-strong">
              <option value="all">All severities</option>
              {['Critical', 'High', 'Medium', 'Low'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort cases"
              className="h-8 rounded border border-sd-line-soft bg-sd-surface px-2 text-[10px] text-sd-sec-strong">
              <option value="oldest">Sort: oldest first</option>
              <option value="newest">Sort: newest first</option>
              <option value="severity">Sort: severity</option>
            </select>
            <span className="font-mono text-[9px] text-sd-sec-dim">{visible.length}/{cases.length} shown</span>
          </div>

          {visible.length ? (
            <div data-soc-guide="coldcase.shelf" className="stagger-children grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((c) => (
            <div
              key={c.id}
              className={cn(
                'border border-sd-line bg-sd-surface transition-colors hover:border-sd-sec-dim relative overflow-hidden rounded-xl p-3.5',
                c.status === 'reopened' && 'border-sd-cobalt-deep/30',
                c.status === 'resolved' && 'opacity-70',
              )}
            >
              {/* status ribbon */}
              <div className={cn(
                'absolute right-0 top-0 rounded-bl-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider',
                c.status === 'cold' && 'bg-sd-line-soft/60 text-sd-sec-strong',
                c.status === 'reopened' && 'bg-sd-cobalt-deep/15 text-sd-cobalt-text',
                c.status === 'resolved' && 'bg-sd-mint/15 text-sd-mint',
              )}>
                {c.status === 'cold' ? <><Lock className="mr-1 inline h-2.5 w-2.5" />cold</> : null}
                {c.status === 'reopened' ? <><FileSearch className="mr-1 inline h-2.5 w-2.5" />reopened</> : null}
                {c.status === 'resolved' ? <><CheckCircle2 className="mr-1 inline h-2.5 w-2.5" />resolved</> : null}
              </div>

              <div className="flex items-center gap-2">
                <SeverityBadge s={c.severity} />
                <span className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-dim">{c.category}</span>
                {/* v216 BATCH 4: the seat/estate lane chips — verdict-free */}
                {c.tierBand ? <span className="rounded border border-sd-line-soft px-1 font-mono text-[8px] font-bold uppercase tracking-wider text-sd-cobalt-text/80">{c.tierBand}</span> : null}
                {c.estate ? <span className="rounded border border-sd-line-soft px-1 font-mono text-[8px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text/80">{c.estate}</span> : null}
              </div>
              <h3 className="mt-1.5 pr-14 text-[13px] font-bold leading-snug text-sd-ink">{c.title}</h3>
              {/* v222 P1-11: kill the repeated boilerplate subtitle (the canned
                  "aged out unclassified" line was 1 of 2 strings on every card).
                  The visible line carries the UNIQUE discriminating telemetry
                  the DTO has — aged-out delta, seal age, estate lane — and the
                  original reason moves into the tooltip. Host / retro-IOC /
                  verdict stay withheld by design (verdict-free drawer, grading
                  integrity) — recorded as a deferred core-data follow-up. */}
              <p data-soc-guide="coldcase.timeline" className="mt-1 text-[10px] leading-relaxed text-sd-sec-mid" title={c.reason}>
                <span className="font-mono font-bold text-sd-sec-strong">{c.ageDays}d</span> in the drawer · sealed {timeAgo(c.sealedAt)}{c.estate ? <> · <span className="font-mono">{c.estate}</span> estate</> : ''}
              </p>

              <div className="mt-2 flex items-center justify-between border-t border-sd-line/70 pt-2">
                <span data-soc-guide="coldcase.evidence" className="font-mono text-[9px] text-sd-sec-dim">
                  {c.status === 'resolved' && c.resolvedAt ? `closed ${timeAgo(c.resolvedAt)}` : c.status === 'reopened' && c.reopenedAt ? `reopened ${timeAgo(c.reopenedAt)}` : 'sealed, unjudged'}
                </span>
                {c.status === 'cold' ? (
                  <Button
                    size="sm" variant="outline" disabled={busyId === c.id}
                    className="press h-7 border-sd-line-soft bg-sd-surface px-2 text-[10px] hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text"
                    onClick={() => void reopen(c.id)}
                  >
                    <RotateCcw className="mr-1 h-3 w-3" /> {busyId === c.id ? 'Reopening…' : 'Reopen case'}
                  </Button>
                ) : c.status === 'reopened' ? (
                  <Button
                    size="sm" variant="outline"
                    className="press h-7 border-sd-cobalt-deep/30 bg-sd-cobalt-deep/5 px-2 text-[10px] text-sd-cobalt-text hover:border-sd-cobalt-deep/60"
                    onClick={() => {
                      // v33: work-it deep-links into the reopened alert itself
                      if (c.reopenedAlertId) selectAlert(c.reopenedAlertId)
                      setView('triage')
                    }}
                  >
                    work it <ChevronRight className="ml-0.5 h-3 w-3" />
                  </Button>
                ) : null}
                <button
                  onClick={() => (consultId === c.id ? (setConsultId(null), consult.clear()) : askConsult(c.id))}
                  className={cn('press inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[9px] font-bold uppercase tracking-wide transition-colors',
                    consultId === c.id ? 'border-sd-cobalt-deep/60 text-sd-cobalt-text' : 'border-sd-line-soft text-sd-sec-mid hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text')}
                  title="AI case consultant — reconstruct the story from the sealed snapshot"
                >
                  <Sparkles className="h-3 w-3" /> AI consult
                </button>
              </div>

              {/* v42: AI case consultant panel (inside the card) */}
              {consultId === c.id ? (
                <div className="mt-2">
                  <AiPanel
                    title="AI case consultant"
                    busy={consult.busy}
                    error={consult.error}
                    source={consult.source}
                    onRetry={() => askConsult(c.id)}
                    onClose={() => { setConsultId(null); consult.clear() }}
                    note="verdict-safe — telemetry, not truth"
                  >
                    {consult.data ? (
                      <div className="space-y-2">
                        <p className="text-[11px] leading-relaxed text-sd-sec-strong">{consult.data.story}</p>
                        {consult.data.leads.length ? (
                          <div className="space-y-1">
                            {consult.data.leads.map((l, i) => (
                              <div key={i} className="rounded border border-sd-line-soft/70 bg-sd-surface/40 px-2 py-1.5">
                                <div className="text-[10.5px] font-semibold text-sd-ink-2">{l.lead}</div>
                                <div className="mt-0.5 text-[10px] leading-relaxed text-sd-sec-mid">{l.why}</div>
                              </div>
                            ))}
                          </div>
                        ) : null}
                        <p className="text-[10px] leading-relaxed text-sd-sevhigh-text dark:text-sd-sevhigh/90">Lesson: {consult.data.lesson}</p>
                        <p className="text-[10px] leading-relaxed text-sd-cobalt-btn-deep dark:text-sd-cobalt-text/90">{consult.data.reopen}</p>
                      </div>
                    ) : null}
                  </AiPanel>
                </div>
              ) : null}
            </div>
          ))}
            </div>
          ) : (
            <Panel>
              <EmptyState
                icon={<Search className="h-8 w-8" />}
                title="No cases match"
                hint="Adjust the search or filters — the archive keeps every sealed case until it is reopened and resolved."
              />
            </Panel>
          )}
        </>
      )}

      {/* how it works */}
      <Panel title={<span className="flex items-center gap-2"><Snowflake className="h-4 w-4 text-sd-cobalt-deep" /> How cases go cold</span>}>
        <div className="grid gap-3 p-1 text-[11px] leading-relaxed text-sd-sec sm:grid-cols-3">
          <div>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">1 · It gets away</div>
            An alert lands in the queue, the shift gets busy, and the alert ages past the rolling window without a disposition — true positive, benign or false, nobody knows. Presence here never implies a verdict: it means the shift ran out of clock before the evidence decided. The pool forgets it — the archive does not.
          </div>
          <div>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">2 · Evidence goes stale</div>
            IOCs that were unknown at detection time sometimes get flagged by feeds days later. A cold case keeps the original snapshot exactly as it was sealed.
          </div>
          <div>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">3 · You inherit it</div>
            Reopen a case and a fresh copy re-enters the queue at the top — with a retro intel hit attached. Classify it correctly and the case closes for good.
          </div>
        </div>
      </Panel>
    </div>
  )
}
