'use client'

// ============================================================
// SOC Simulator — Incident Room (NIST 800-61 lifecycle)
// ============================================================

import { useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { SeverityBadge, EmptyState, timeAgo, fmtClock } from './bits'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Flame, CheckCircle2, Circle, ChevronRight, ShieldCheck, NotebookPen, Lock,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Incident } from '@/lib/soc/store'

function PhaseStepper({ inc }: { inc: Incident }) {
  return (
    <div className="flex flex-wrap gap-1">
      {inc.phases.map((p, i) => {
        const done = p.steps.every((s) => s.done)
        const active = i === inc.phaseIdx && inc.status !== 'Closed'
        return (
          <div
            key={p.name}
            className={cn(
              'flex min-w-[120px] flex-1 items-center gap-1.5 rounded border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide',
              inc.status === 'Closed' || done ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : active ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                : 'border-zinc-800 bg-zinc-900/60 text-zinc-600',
            )}
          >
            <span className="font-mono">{i + 1}</span>
            <span className="truncate normal-case tracking-normal">{p.name}</span>
            {done || inc.status === 'Closed' ? <CheckCircle2 className="ml-auto h-3 w-3 shrink-0" /> : active ? <Circle className="ml-auto h-3 w-3 shrink-0 animate-pulse" /> : null}
          </div>
        )
      })}
    </div>
  )
}

function IncidentDetail({ inc }: { inc: Incident }) {
  const { act } = useSoc()
  const [lessons, setLessons] = useState(inc.lessons)
  const [busy, setBusy] = useState(false)
  const phase = inc.phases[inc.phaseIdx]
  const closed = inc.status === 'Closed'
  const totalSteps = inc.phases.reduce((s, p) => s + p.steps.length, 0)
  const doneSteps = inc.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    await act(action)
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] text-zinc-500">{inc.id}</span>
            <SeverityBadge s={inc.severity} />
            <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-semibold', closed ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-orange-500/30 bg-orange-500/10 text-orange-400')}>
              {inc.status}
            </span>
          </div>
          <h2 className="mt-1 text-base font-bold text-zinc-100">{inc.title}</h2>
          <div className="mt-0.5 text-[11px] text-zinc-500">
            Opened {timeAgo(inc.createdAt)} from {inc.relatedAlerts.join(', ')} · NIST 800-61 lifecycle
          </div>
        </div>
        <Button
          size="sm" disabled={busy || closed} onClick={() => void run({ type: 'incident-close', incidentId: inc.id })}
          variant="outline" className="h-8 gap-1.5 border-emerald-600/50 bg-emerald-950/40 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/40"
        >
          <Lock className="h-3.5 w-3.5" /> Close incident
        </Button>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
          <span>Lifecycle progress</span>
          <span className="font-mono">{doneSteps}/{totalSteps} steps</span>
        </div>
        <Progress value={(doneSteps / totalSteps) * 100} className="h-1.5 bg-zinc-800" />
      </div>

      <PhaseStepper inc={inc} />

      {/* current phase steps */}
      {!closed ? (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Flame className="h-3.5 w-3.5" /> Current phase: {phase.name}
          </div>
          <div className="space-y-1.5">
            {phase.steps.map((s) => (
              <button
                key={s.id}
                disabled={s.done || busy}
                onClick={() => void run({ type: 'incident-step', incidentId: inc.id, stepId: s.id })}
                className={cn(
                  'flex w-full gap-3 rounded-lg border p-3 text-left transition-colors',
                  s.done ? 'border-emerald-500/25 bg-emerald-500/5 opacity-70' : 'border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40',
                )}
              >
                {s.done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-600" />}
                <div className="min-w-0">
                  <div className={cn('text-xs font-semibold', s.done ? 'text-zinc-500' : 'text-zinc-200')}>{s.title}</div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{s.description}</div>
                </div>
                {!s.done ? <ChevronRight className="ml-auto mt-0.5 h-4 w-4 shrink-0 text-zinc-700" /> : null}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs text-emerald-300">
          <ShieldCheck className="mr-1.5 inline h-4 w-4" /> Incident closed after full lifecycle — eradication verified, recovery validated, lessons recorded.
        </div>
      )}

      {/* lessons learned */}
      <div>
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
          <NotebookPen className="h-3.5 w-3.5" /> Lessons learned (required to close)
        </div>
        <Textarea
          value={lessons}
          onChange={(e) => setLessons(e.target.value)}
          disabled={closed}
          rows={4}
          placeholder="Root cause? What did detection miss? Which detections/playbooks need updates? Who owns each action item?"
          className="border-zinc-800 bg-zinc-900/60 text-xs placeholder:text-zinc-700"
        />
        {!closed ? (
          <Button
            size="sm" variant="outline" disabled={busy || lessons.trim().length < 2} onClick={() => void run({ type: 'incident-lessons', incidentId: inc.id, lessons })}
            className="mt-1.5 h-7 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100"
          >
            Save lessons
          </Button>
        ) : null}
      </div>

      {/* timeline */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Incident timeline</div>
        <div className="space-y-1 border-l border-zinc-800 pl-3">
          {inc.timeline.map((t, i) => (
            <div key={i} className="relative text-[11px] leading-snug">
              <span className="absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full bg-zinc-600" />
              <span className="font-mono text-[9px] text-zinc-600">{fmtClock(t.at)}</span>{' '}
              <span className="text-zinc-600">{t.by}:</span> <span className="text-zinc-400">{t.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function IncidentsView() {
  const { incidents, selectedIncidentId, selectIncident } = useSoc()
  const selected = incidents.find((i) => i.id === selectedIncidentId) ?? null

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Incident Room</h1>
        <p className="text-xs text-zinc-500">
          Escalations to Tier 3 / CSIRT open incidents here. Drive each through the NIST lifecycle — incomplete incidents teach incomplete response.
        </p>
      </div>

      <div className="hidden gap-3 lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="max-h-[calc(100vh-210px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40">
          {incidents.length ? (
            incidents.map((i) => (
              <button
                key={i.id}
                onClick={() => selectIncident(i.id)}
                className={cn(
                  'w-full border-b border-zinc-800/70 border-l-2 px-3 py-2.5 text-left transition-colors',
                  i.id === selectedIncidentId ? 'border-l-amber-400 bg-zinc-800/60' : 'border-l-transparent hover:bg-zinc-800/30',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9px] text-zinc-600">{i.id}</span>
                  <SeverityBadge s={i.severity} />
                  <span className="ml-auto text-[9px] text-zinc-600">{timeAgo(i.createdAt)}</span>
                </div>
                <div className="mt-1 line-clamp-2 text-xs font-medium text-zinc-200">{i.title}</div>
                <div className="mt-1 text-[10px] text-zinc-500">
                  {i.status === 'Closed' ? '✓ Closed' : `${i.phases[i.phaseIdx]?.name} · ${i.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)}/${i.phases.reduce((s, p) => s + p.steps.length, 0)}`}
                </div>
              </button>
            ))
          ) : (
            <EmptyState icon={<Flame className="h-10 w-10" />} title="No incidents yet" hint="Escalate a Critical/High true positive to Tier 3 (IR Team) or CSIRT from the triage view — a well-justified escalation opens a real incident to command." />
          )}
        </div>
        <div className="max-h-[calc(100vh-210px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          {selected ? <IncidentDetail inc={selected} /> : <EmptyState title="Select an incident" />}
        </div>
      </div>

      <div className="lg:hidden">
        <Tabs defaultValue="list">
          <TabsList className="grid h-9 w-full grid-cols-2 bg-zinc-900">
            <TabsTrigger value="list" className="text-xs">Incidents ({incidents.length})</TabsTrigger>
            <TabsTrigger value="detail" className="text-xs">Detail</TabsTrigger>
          </TabsList>
          <TabsContent value="list" className="mt-2">
            <ScrollArea className="max-h-[55vh] rounded-lg border border-zinc-800 bg-zinc-900/40">
              {incidents.length ? (
                incidents.map((i) => (
                  <button
                    key={i.id}
                    onClick={() => selectIncident(i.id)}
                    className={cn('w-full border-b border-zinc-800/70 px-3 py-2.5 text-left', i.id === selectedIncidentId && 'bg-zinc-800/60')}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[9px] text-zinc-600">{i.id}</span>
                      <SeverityBadge s={i.severity} />
                    </div>
                    <div className="mt-1 line-clamp-2 text-xs font-medium text-zinc-200">{i.title}</div>
                  </button>
                ))
              ) : (
                <EmptyState title="No incidents yet" hint="Escalate a Critical true positive to IR to open one." />
              )}
            </ScrollArea>
          </TabsContent>
          <TabsContent value="detail" className="mt-2">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
              {selected ? <IncidentDetail inc={selected} /> : <EmptyState title="Select an incident from the list" />}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
