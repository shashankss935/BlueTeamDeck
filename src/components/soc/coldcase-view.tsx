'use client'

// ============================================================
// CyberRange SOC — v30 #11: Cold Case archive
// The drawer of unsolved cases: unclassified TRUE-POSITIVE
// alerts that aged out of the live pool. Reopen one and a
// fresh copy re-enters the queue with a NEW intel hit —
// the domain got flagged by a feed after the fact.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { Panel, SeverityBadge, EmptyState, timeAgo } from './bits'
import { cn } from '@/lib/utils'
import {
  Archive, RotateCcw, Snowflake, CheckCircle2, Lock, ChevronRight, FileSearch,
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
}

export function ColdcaseView() {
  const { setView, pushNotif } = useSoc()
  const [cases, setCases] = useState<ColdCaseDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetch('/api/soc/coldcase', { cache: 'no-store' })
      const j = (await r.json()) as { cases?: ColdCaseDTO[] }
      setCases(j.cases ?? [])
    } catch {
      setCases([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function reopen(id: string) {
    if (busyId) return
    setBusyId(id)
    try {
      const r = await fetch('/api/soc/coldcase', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'reopen', id }),
      })
      const j = (await r.json()) as { ok: boolean; message: string }
      if (j.ok) {
        pushNotif('info', j.message)
        setView('triage')
      } else {
        pushNotif('warn', j.message)
        void load()
      }
    } catch {
      pushNotif('warn', 'Reopen failed — the archive API did not respond.')
    } finally {
      setBusyId(null)
    }
  }

  const cold = cases.filter((c) => c.status === 'cold')
  const open = cases.filter((c) => c.status === 'reopened')
  const done = cases.filter((c) => c.status === 'resolved')

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
            <Archive className="h-5 w-5 text-cyan-300" /> Cold Cases
          </h1>
          <p className="text-xs text-zinc-500">
            True positives that aged out of the queue unresolved — stale IOCs, evidence that went quiet. Reopen one and it comes back with fresh intel.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-500">
          <span className="rounded border border-zinc-800 bg-zinc-900/60 px-2 py-1">{cold.length} cold</span>
          <span className="rounded border border-cyan-400/25 bg-cyan-400/5 px-2 py-1 text-cyan-300">{open.length} reopened</span>
          <span className="rounded border border-emerald-500/25 bg-emerald-500/5 px-2 py-1 text-emerald-400">{done.length} resolved</span>
        </div>
      </div>

      {loading ? (
        <Panel><p className="p-4 text-center text-xs text-zinc-500">Opening the archive…</p></Panel>
      ) : !cases.length ? (
        <Panel>
          <EmptyState
            icon={<Snowflake className="h-8 w-8" />}
            title="No cold cases yet"
            hint="Unclassified true-positive alerts that slide out of the live queue get sealed here — keep the queue clean and the drawer stays empty."
          />
        </Panel>
      ) : (
        <div className="stagger-children grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[...open, ...cold, ...done].map((c) => (
            <div
              key={c.id}
              className={cn(
                'glass-card card-hover relative overflow-hidden rounded-xl p-3.5',
                c.status === 'reopened' && 'border-cyan-400/30',
                c.status === 'resolved' && 'opacity-70',
              )}
            >
              {/* status ribbon */}
              <div className={cn(
                'absolute right-0 top-0 rounded-bl-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider',
                c.status === 'cold' && 'bg-zinc-700/60 text-zinc-300',
                c.status === 'reopened' && 'bg-cyan-400/15 text-cyan-300',
                c.status === 'resolved' && 'bg-emerald-500/15 text-emerald-400',
              )}>
                {c.status === 'cold' ? <><Lock className="mr-1 inline h-2.5 w-2.5" />cold</> : null}
                {c.status === 'reopened' ? <><FileSearch className="mr-1 inline h-2.5 w-2.5" />reopened</> : null}
                {c.status === 'resolved' ? <><CheckCircle2 className="mr-1 inline h-2.5 w-2.5" />resolved</> : null}
              </div>

              <div className="flex items-center gap-2">
                <SeverityBadge s={c.severity} />
                <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">{c.category}</span>
              </div>
              <h3 className="mt-1.5 pr-14 text-[13px] font-bold leading-snug text-zinc-100">{c.title}</h3>
              <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{c.reason}</p>

              <div className="mt-2 flex items-center justify-between border-t border-zinc-800/70 pt-2">
                <span className="font-mono text-[9px] text-zinc-600">
                  sealed {timeAgo(c.sealedAt)}
                  {c.ageDays > 0 ? ` · ${c.ageDays}d old` : ''}
                  {c.status === 'resolved' && c.resolvedAt ? ` · closed ${timeAgo(c.resolvedAt)}` : ''}
                </span>
                {c.status === 'cold' ? (
                  <Button
                    size="sm" variant="outline" disabled={busyId === c.id}
                    className="press h-7 border-zinc-700 bg-zinc-900 px-2 text-[10px] hover:border-cyan-400/50 hover:text-cyan-300"
                    onClick={() => void reopen(c.id)}
                  >
                    <RotateCcw className="mr-1 h-3 w-3" /> {busyId === c.id ? 'Reopening…' : 'Reopen case'}
                  </Button>
                ) : c.status === 'reopened' ? (
                  <Button
                    size="sm" variant="outline"
                    className="press h-7 border-cyan-400/30 bg-cyan-400/5 px-2 text-[10px] text-cyan-300 hover:border-cyan-400/60"
                    onClick={() => setView('triage')}
                  >
                    work it <ChevronRight className="ml-0.5 h-3 w-3" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* how it works */}
      <Panel title={<span className="flex items-center gap-2"><Snowflake className="h-4 w-4 text-cyan-400" /> How cases go cold</span>}>
        <div className="grid gap-3 p-1 text-[11px] leading-relaxed text-zinc-400 sm:grid-cols-3">
          <div>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-300">1 · It gets away</div>
            A real attack lands in the queue, the shift gets busy, and the alert ages past the rolling window without a disposition. The pool forgets it — the archive does not.
          </div>
          <div>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-300">2 · Evidence goes stale</div>
            IOCs that were unknown at detection time sometimes get flagged by feeds days later. A cold case keeps the original snapshot exactly as it was sealed.
          </div>
          <div>
            <div className="mb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-300">3 · You inherit it</div>
            Reopen a case and a fresh copy re-enters the queue at the top — with a retro intel hit attached. Classify it correctly and the case closes for good.
          </div>
        </div>
      </Panel>
    </div>
  )
}
