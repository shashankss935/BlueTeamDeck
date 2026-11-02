'use client'

// ============================================================
// SOC Simulator — Incident Room (v12, Microsoft Sentinel-style)
// Incident = a group of correlated alerts + shared entities, driven
// through the NIST 800-61 lifecycle. Tabs: Overview (lifecycle) ·
// Alerts · Entities (pivot) · Attack story (merged kill-chain
// timeline) · Activity (audit trail + analyst comments).
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { SeverityBadge, EmptyState, timeAgo, fmtClock } from './bits'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Flame, CheckCircle2, Circle, ChevronRight, ShieldCheck, NotebookPen, Lock,
  Link2, BookOpenText, MessageSquarePlus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Incident, PlatformAlert } from '@/lib/soc/store'
import type { AlertEntity, TimelineEvent } from '@/lib/soc/shared/ids'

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
            {done || inc.status === 'Closed' ? <CheckCircle2 className="ml-auto h-3 w-3 shrink-0" /> : active ? <Circle className="ml-auto h-3 w-3 shrink-0" /> : null}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- entity aggregation across related alerts ---------------- */

function fallbackEntities(a: PlatformAlert): AlertEntity[] {
  const out: AlertEntity[] = []
  if (a.username) out.push({ type: 'account', value: a.username, role: 'primary account' })
  if (a.hostname) out.push({ type: 'host', value: a.hostname, role: 'primary asset' })
  if (a.srcIP) out.push({ type: 'ip', value: a.srcIP, role: 'source' })
  if (a.dstIP && a.dstIP !== a.srcIP) out.push({ type: 'ip', value: a.dstIP, role: 'target' })
  return out
}

interface AggEntity { type: string; value: string; alertIds: string[]; roles: string[] }

function aggregateEntities(alerts: PlatformAlert[]): AggEntity[] {
  const map = new Map<string, AggEntity>()
  for (const a of alerts) {
    for (const e of (a.entities?.length ? a.entities : fallbackEntities(a))) {
      const key = `${e.type}:${e.value}`
      const cur = map.get(key) ?? { type: e.type, value: e.value, alertIds: [], roles: [] }
      if (!cur.alertIds.includes(a.id)) cur.alertIds.push(a.id)
      if (e.role && !cur.roles.includes(e.role)) cur.roles.push(e.role)
      map.set(key, cur)
    }
  }
  return [...map.values()].sort((x, y) => y.alertIds.length - x.alertIds.length || x.type.localeCompare(y.type))
}

/* ---------------- merged attack story ---------------- */

interface StoryEntry extends TimelineEvent { alertId?: string }

function buildAttackStory(alerts: PlatformAlert[]): StoryEntry[] {
  const out: StoryEntry[] = []
  const seenEvent = new Set<string>()
  for (const a of alerts) {
    const tl = a.evidence?.attackTimeline ?? []
    if (tl.length) {
      for (const t of tl) {
        // member alerts of one campaign share overlapping kill-chain steps —
        // keep the earliest sighting of each distinct step for a clean story
        const key = t.event.trim().toLowerCase()
        if (seenEvent.has(key)) continue
        seenEvent.add(key)
        out.push({ ...t, alertId: a.id })
      }
    } else {
      out.push({ ts: a.createdAt, actor: 'detection', event: `${a.title} (detected by ${a.source})`, alertId: a.id })
    }
  }
  return out.sort((x, y) => x.ts.localeCompare(y.ts))
}

const ACTOR_DOT: Record<string, string> = {
  attacker: 'bg-red-500', insider: 'bg-orange-400', user: 'bg-sky-400',
  detection: 'bg-amber-400/80', system: 'bg-zinc-500',
}
const ACTOR_TEXT: Record<string, string> = {
  attacker: 'text-red-400', insider: 'text-orange-400', user: 'text-sky-400',
  detection: 'text-amber-300', system: 'text-zinc-500',
}

/* ---------------- incident detail ---------------- */

function IncidentDetail({ inc }: { inc: Incident }) {
  const { act, alerts, selectAlert, setView, setQueueSearch, setTriageFilter, loadAlertDetail } = useSoc()
  const [lessons, setLessons] = useState(inc.lessons)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const related = useMemo(
    () => inc.relatedAlerts.map((id) => alerts.find((a) => a.id === id)).filter(Boolean) as PlatformAlert[],
    [inc.relatedAlerts, alerts],
  )
  // pull the full evidence blob for every member alert so the attack story
  // and entity map show real telemetry, not just detection markers
  useEffect(() => {
    for (const a of related) if (!a.evidence) void loadAlertDetail(a.id)
  }, [related, loadAlertDetail])
  const entities = useMemo(() => aggregateEntities(related), [related])
  const story = useMemo(() => buildAttackStory(related), [related])
  const phase = inc.phases[inc.phaseIdx]
  const closed = inc.status === 'Closed'
  const totalSteps = inc.phases.reduce((s, p) => s + p.steps.length, 0)
  const doneSteps = inc.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)
  const tactics = useMemo(
    () => [...new Set(related.map((a) => a.mitreTactic).filter(Boolean))].slice(0, 5),
    [related],
  )
  const categories = useMemo(
    () => [...new Set(related.map((a) => a.category).filter(Boolean))].slice(0, 5),
    [related],
  )
  const firstSeen = related.length ? related.reduce((m, a) => (a.createdAt < m ? a.createdAt : m), related[0].createdAt) : inc.createdAt
  const lastSeen = related.length ? related.reduce((m, a) => (a.createdAt > m ? a.createdAt : m), related[0].createdAt) : inc.createdAt

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    await act(action)
    setBusy(false)
  }

  function openInTriage(id: string) {
    selectAlert(id)
    setView('triage')
  }
  function pivotEntity(value: string) {
    setQueueSearch(value)
    setTriageFilter('all')
    setView('triage')
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'alerts', label: `Alerts (${related.length})` },
    { id: 'entities', label: `Entities (${entities.length})` },
    { id: 'story', label: 'Attack story' },
    { id: 'activity', label: 'Activity' },
  ]

  return (
    <div className="space-y-4">
      {/* Sentinel-style header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-zinc-500">{inc.id}</span>
          <SeverityBadge s={inc.severity} />
          <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-semibold', closed ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-orange-500/30 bg-orange-500/10 text-orange-400')}>
            {inc.status}
          </span>
          <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
            owner: {inc.createdBy === 'you' ? 'you (Tier 1)' : inc.createdBy}
          </span>
          <span className="rounded border border-fuchsia-500/30 bg-fuchsia-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-300">
            {related.length} correlated alert{related.length === 1 ? '' : 's'}
          </span>
          <span className="ml-auto font-mono text-[9px] text-zinc-600">
            {new Date(firstSeen).toISOString().replace('T', ' ').substring(0, 19)}Z → {new Date(lastSeen).toISOString().replace('T', ' ').substring(0, 19)}Z
          </span>
        </div>
        <h2 className="text-base font-bold text-zinc-100">{inc.title}</h2>
        {/* auto tags — Sentinel derives tactics/categories from member alerts */}
        {(categories.length || tactics.length) ? (
          <div className="flex flex-wrap items-center gap-1">
            {categories.map((c) => (
              <span key={c} className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 text-[10px] text-zinc-400">{c}</span>
            ))}
            {tactics.map((t) => (
              <span key={t} className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">ATT&amp;CK: {t}</span>
            ))}
          </div>
        ) : null}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex h-9 w-full flex-wrap items-center gap-1 overflow-x-auto bg-zinc-900/80 py-1">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="whitespace-nowrap px-2.5 text-[11px]">{t.label}</TabsTrigger>
          ))}
        </TabsList>

        {/* ---------- Overview: NIST lifecycle ---------- */}
        <TabsContent value="overview" className="mt-3 space-y-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
              <span>Lifecycle progress</span>
              <span className="font-mono">{doneSteps}/{totalSteps} steps</span>
            </div>
            <Progress value={(doneSteps / totalSteps) * 100} className="h-1.5 bg-zinc-800" />
          </div>

          <PhaseStepper inc={inc} />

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

          {!closed ? (
            <Button
              size="sm" disabled={busy} onClick={() => void run({ type: 'incident-close', incidentId: inc.id })}
              variant="outline" className="h-8 gap-1.5 border-emerald-600/50 bg-emerald-950/40 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/40"
            >
              <Lock className="h-3.5 w-3.5" /> Close incident
            </Button>
          ) : null}
        </TabsContent>

        {/* ---------- Alerts: member alerts ---------- */}
        <TabsContent value="alerts" className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-relaxed text-zinc-600">
            Correlated alerts grouped into this incident — in Sentinel these are the incident&apos;s member alerts. Click one to investigate its full evidence in Triage.
          </p>
          {related.map((a) => (
            <button
              key={a.id}
              onClick={() => openInTriage(a.id)}
              className="flex w-full flex-wrap items-center gap-2 rounded border border-zinc-800 bg-zinc-900/50 px-2.5 py-2 text-left text-[11px] transition-colors hover:border-fuchsia-500/40 hover:bg-fuchsia-500/5"
            >
              <span className="font-mono text-[10px] text-zinc-500">{a.id}</span>
              <SeverityBadge s={a.severity} />
              <span className="truncate text-zinc-300">{a.title}</span>
              <span className="ml-auto flex shrink-0 items-center gap-1.5">
                <span className={cn('font-mono text-[9px]', 'text-zinc-600')}>{a.source}</span>
                {a.status === 'Resolved'
                  ? <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1 text-[9px] font-bold uppercase text-emerald-300">resolved</span>
                  : <span className="rounded border border-zinc-700 bg-zinc-800 px-1 text-[9px] font-bold uppercase text-zinc-400">{a.status}</span>}
                <ChevronRight className="h-3 w-3 text-zinc-600" />
              </span>
            </button>
          ))}
        </TabsContent>

        {/* ---------- Entities: aggregate + pivot ---------- */}
        <TabsContent value="entities" className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-relaxed text-zinc-600">
            Every account, host, IP, domain and artifact across the member alerts — the incident&apos;s entity map (Sentinel shows exactly this on the incident sidebar).
            The count tells you how many alerts share each entity: shared attacker infrastructure is the strongest correlation signal.
          </p>
          {entities.map((e, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
              <span className="rounded border border-zinc-700/70 bg-zinc-800/60 px-1 text-[9px] font-bold uppercase tracking-wide text-zinc-500">{e.type}</span>
              <button
                onClick={() => pivotEntity(e.value)}
                className="break-all font-mono text-[11px] font-semibold text-zinc-200 underline-offset-2 hover:text-amber-300 hover:underline"
                title="Pivot: search the alert queue for this entity"
              >{e.value}</button>
              {e.roles[0] ? <span className="text-[10px] text-zinc-600">{e.roles[0]}</span> : null}
              <span className="ml-auto shrink-0 rounded border border-fuchsia-500/30 bg-fuchsia-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-fuchsia-300">
                in {e.alertIds.length} alert{e.alertIds.length > 1 ? 's' : ''}
              </span>
            </div>
          ))}
        </TabsContent>

        {/* ---------- Attack story: merged kill chain ---------- */}
        <TabsContent value="story" className="mt-3 space-y-3">
          <p className="text-[10px] leading-relaxed text-zinc-600">
            The member alerts&apos; pre-detection telemetry merged into one kill-chain narrative — Sentinel&apos;s &quot;attack story&quot;. Read it top-down:
            how the actor moved from first touch to the detection that opened this incident.
          </p>
          {story.length ? (
            <div className="space-y-1.5 border-l border-zinc-800 pl-3">
              {story.map((t, i) => (
                <div key={i} className="relative text-[11px] leading-snug">
                  <span className={cn('absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full', ACTOR_DOT[t.actor] ?? 'bg-zinc-500')} />
                  <span className="font-mono text-[9px] text-zinc-600">{new Date(t.ts).toISOString().replace('T', ' ').substring(0, 19)}Z</span>{' '}
                  <span className={cn('font-semibold', ACTOR_TEXT[t.actor] ?? 'text-zinc-400')}>{t.actor}</span>
                  <span className="text-zinc-300"> — {t.event}</span>
                  {t.details ? <div className="text-zinc-600">{t.details}</div> : null}
                  {t.alertId ? <div className="font-mono text-[9px] text-zinc-700">from {t.alertId}</div> : null}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<BookOpenText className="h-8 w-8" />} title="No attack story yet" hint="Open the member alerts in Triage first — the story is reconstructed from their attack-timeline telemetry." />
          )}
        </TabsContent>

        {/* ---------- Activity: audit trail + comments ---------- */}
        <TabsContent value="activity" className="mt-3 space-y-3">
          {!closed ? (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
                <MessageSquarePlus className="h-3.5 w-3.5" /> Add activity comment
              </div>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                placeholder="e.g. 'IR isolated fin-wks-04, memory capture taken, awaiting forensic triage'"
                className="border-zinc-800 bg-zinc-900/60 text-xs placeholder:text-zinc-700"
              />
              <Button
                size="sm" variant="outline" disabled={busy || comment.trim().length < 3}
                onClick={() => { void run({ type: 'incident-comment', incidentId: inc.id, text: comment }); setComment('') }}
                className="mt-1.5 h-7 border-zinc-700 bg-zinc-900 text-xs hover:text-zinc-100"
              >
                Post comment
              </Button>
            </div>
          ) : null}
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
        </TabsContent>
      </Tabs>
    </div>
  )
}

/* ---------------- incident list item ---------------- */

function IncidentListItem({ inc, selected, onClick, related }: { inc: Incident; selected: boolean; onClick: () => void; related: number }) {
  const doneSteps = inc.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)
  const totalSteps = inc.phases.reduce((s, p) => s + p.steps.length, 0)
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full border-b border-zinc-800/70 border-l-2 px-3 py-2.5 text-left transition-colors',
        selected ? 'border-l-amber-400 bg-zinc-800/60' : 'border-l-transparent hover:bg-zinc-800/30',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9px] text-zinc-600">{inc.id}</span>
        <SeverityBadge s={inc.severity} />
        <span className="ml-auto text-[9px] text-zinc-600">{timeAgo(inc.createdAt)}</span>
      </div>
      <div className="mt-1 line-clamp-2 text-xs font-medium text-zinc-200">{inc.title}</div>
      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-zinc-500">
        <Link2 className="h-2.5 w-2.5 text-fuchsia-400/70" />
        <span>{related} alert{related === 1 ? '' : 's'}</span>
        <span>·</span>
        <span>{inc.status === 'Closed' ? '✓ Closed' : `${doneSteps}/${totalSteps} lifecycle steps`}</span>
      </div>
    </button>
  )
}

/* ---------------- main view ---------------- */

export function IncidentsView() {
  const { incidents, selectedIncidentId, selectIncident, alerts } = useSoc()
  const selected = incidents.find((i) => i.id === selectedIncidentId) ?? null

  const alertCount = (inc: Incident) =>
    inc.relatedAlerts.filter((id) => alerts.some((a) => a.id === id)).length || inc.relatedAlerts.length

  const openCount = incidents.filter((i) => i.status !== 'Closed').length

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Incident Room</h1>
        <p className="text-xs text-zinc-500">
          Sentinel-style incident management: correlated alerts grouped with a shared entity map and merged attack story, driven through the NIST 800-61 lifecycle.
          Escalate a true positive to Tier 3 / CSIRT in Triage — or open a whole campaign as one incident. {openCount ? `${openCount} open incident${openCount === 1 ? '' : 's'}.` : 'No open incidents.'}
        </p>
      </div>

      <div className="hidden gap-3 lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="max-h-[calc(100vh-210px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40">
          {incidents.length ? (
            incidents.map((i) => (
              <IncidentListItem key={i.id} inc={i} selected={i.id === selectedIncidentId} onClick={() => selectIncident(i.id)} related={alertCount(i)} />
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
                  <IncidentListItem key={i.id} inc={i} selected={i.id === selectedIncidentId} onClick={() => selectIncident(i.id)} related={alertCount(i)} />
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
