'use client'

// ============================================================
// SOC Simulator — Incident Room (v12, Microsoft Sentinel-style)
// Incident = a group of correlated alerts + shared entities, driven
// through the NIST 800-61 lifecycle. Tabs: Overview (lifecycle) ·
// Alerts · Entities (pivot) · Attack story (merged kill-chain
// timeline) · Activity (audit trail + analyst comments).
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { SeverityBadge, EmptyState, timeAgo, fmtClock } from './bits'
import { EvidenceTabStrip } from './triage-tabs'
import { LinkAnalysis } from './link-analysis'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Flame, CheckCircle2, Circle, ChevronRight, ShieldCheck, NotebookPen, Lock,
  Link2, BookOpenText, MessageSquarePlus, Plus, Download, Network, X, Sparkles, Loader2,
  Search, FileJson,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Incident, AlertView } from '@/lib/soc/store'
import type { AlertEntity, TimelineEvent, Severity } from '@/lib/soc/shared/ids'
import { incidentReportMd, downloadText } from '@/lib/soc/report-export'
import { incidentSlaState, incidentMttaMin, incidentMttrMin, fmtSlaMin, slaTone } from '@/lib/soc/sla'
import { useAiTask } from './ai/ai-kit'
import type {  IncidentNarrativeData  } from '@/lib/soc/ai-task-types'

const OWNERS_STORAGE_KEY = 'soc-incident-owners'
const OWNER_PRESETS = ['you (Tier 1)', 'Tier 2 Lead', 'Tier 3 / IR', 'CSIRT Commander', 'Detection Eng'] as const
const ALERTS_PAGE_SIZE = 25
const SEV_ORDER: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 }

function loadOwnerMap(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(OWNERS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function saveOwnerMap(map: Record<string, string>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(OWNERS_STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* ignore storage quota / privacy mode errors */
  }
}

function defaultOwnerLabel(inc: Incident): string {
  return inc.createdBy === 'you' ? 'you (Tier 1)' : inc.createdBy
}

function safeFileSlug(id: string): string {
  return id.replace(/[^A-Za-z0-9-]/g, '') || 'incident'
}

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
              inc.status === 'Closed' || done ? 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint'
                : active ? 'border-sd-sevhigh/60 bg-sd-sevhigh-btn/15 text-sd-sevhigh'
                : 'border-sd-line bg-sd-surface/60 text-sd-sec-dim',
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

function fallbackEntities(a: AlertView): AlertEntity[] {
  const out: AlertEntity[] = []
  if (a.username) out.push({ type: 'account', value: a.username, role: 'primary account' })
  if (a.hostname) out.push({ type: 'host', value: a.hostname, role: 'primary asset' })
  if (a.srcIP) out.push({ type: 'ip', value: a.srcIP, role: 'source' })
  if (a.dstIP && a.dstIP !== a.srcIP) out.push({ type: 'ip', value: a.dstIP, role: 'target' })
  return out
}

interface AggEntity { type: string; value: string; alertIds: string[]; roles: string[] }

function aggregateEntities(alerts: AlertView[]): AggEntity[] {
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

function buildAttackStory(alerts: AlertView[]): StoryEntry[] {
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
  attacker: 'bg-sd-sevcrit-btn-soft', insider: 'bg-sd-orange-btn', user: 'bg-sd-cobalt-text',
  detection: 'bg-sd-sevhigh/80', system: 'bg-sd-sec-mid',
}
const ACTOR_TEXT: Record<string, string> = {
  attacker: 'text-sd-sevcrit', insider: 'text-sd-orange-btn', user: 'text-sd-cobalt-text',
  detection: 'text-sd-sevhigh', system: 'text-sd-sec-mid',
}

/* ---------------- incident detail ---------------- */

function IncidentDetail({ inc, owner, onReassignOwner }: { inc: Incident; owner: string; onReassignOwner: (incidentId: string, nextOwner: string) => void }) {
  const { act, alerts, selectAlert, setView, setQueueSearch, setTriageFilter, loadAlertDetail } = useSoc(
    useShallow((s) => ({
      act: s.act,
      alerts: s.alerts,
      selectAlert: s.selectAlert,
      setView: s.setView,
      setQueueSearch: s.setQueueSearch,
      setTriageFilter: s.setTriageFilter,
      loadAlertDetail: s.loadAlertDetail,
    })),
  )
  const [lessons, setLessons] = useState(inc.lessons)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [showAllAlerts, setShowAllAlerts] = useState(false)
  // v41: AI case narrative — the IR writer's draft of what happened and what remains
  const ai = useAiTask<IncidentNarrativeData>('incident-narrative')
  const related = useMemo(
    () => inc.relatedAlerts.map((id) => alerts.find((a) => a.id === id)).filter(Boolean) as AlertView[],
    [inc.relatedAlerts, alerts],
  )
  // pull the full evidence blob for every member alert present in the pool
  // so the attack story and entity map show real telemetry for all members
  useEffect(() => {
    for (const a of related) {
      if (a.evidence) continue
      void loadAlertDetail(a.id)
    }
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

  async function run(action: Record<string, unknown>): Promise<boolean> {
    if (busy) return false
    setBusy(true)
    const r = await act(action)
    setBusy(false)
    return Boolean(r?.ok)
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
  function exportReport() {
    const byId = Object.fromEntries(alerts.map((a) => [a.id, a]))
    downloadText(`incident-${safeFileSlug(inc.id)}.md`, incidentReportMd(inc, byId), 'text/markdown;charset=utf-8')
  }
  function exportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      incident: { ...inc, owner },
      memberAlerts: related,
      entities,
      attackStory: story,
    }
    downloadText(`incident-${safeFileSlug(inc.id)}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8')
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'alerts', label: `Alerts (${related.length})` },
    { id: 'entities', label: `Entities (${entities.length})` },
    { id: 'graph', label: 'Entity graph' },
    { id: 'story', label: 'Attack story' },
    { id: 'activity', label: 'Activity' },
  ]
  const visibleAlerts = showAllAlerts ? related : related.slice(0, ALERTS_PAGE_SIZE)

  return (
    <div className="space-y-4">
      {/* Sentinel-style header */}
      <div className="relative space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-sd-sec-mid">{inc.id}</span>
          <SeverityBadge s={inc.severity} />
          <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-semibold', closed ? 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint' : 'border-sd-orange-btn/30 bg-sd-orange-btn/10 text-sd-orange-btn')}>
            {inc.status}
          </span>
          <label className="inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 text-[10px] font-semibold text-sd-sec">
            <span>owner:</span>
            <select
              aria-label="Reassign incident owner"
              value={owner}
              onChange={(e) => onReassignOwner(inc.id, e.target.value)}
              className="bg-transparent text-[10px] font-semibold text-sd-ink-2 outline-none"
            >
              {[...new Set([owner, ...OWNER_PRESETS])].map((opt) => (
                <option key={opt} value={opt} className="bg-sd-surface text-sd-ink">{opt}</option>
              ))}
            </select>
          </label>
          <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 text-[10px] font-semibold text-sd-cobalt-fixed-text">
            {related.length} correlated alert{related.length === 1 ? '' : 's'}
          </span>
          {/* v203: the incident's SLA clock + MTTA/MTTR readout — the same
              response-time contract the queue uses, applied to the case */}
          {(() => {
            const sla = incidentSlaState(inc)
            const mttr = incidentMttrMin(inc)
            const mtta = incidentMttaMin(inc)
            if (!sla && mttr == null) return null
            return (
              <span
                title={sla
                  ? `Incident SLA target ${fmtSlaMin(sla.slaMin)} — ${sla.breached ? `breached ${fmtSlaMin(sla.ageMin - sla.slaMin)} ago` : `${fmtSlaMin(sla.slaMin - sla.ageMin)} left`}`
                  : `Closed in ${fmtSlaMin(mttr!)}${mtta != null ? ` · first touch ${fmtSlaMin(mtta)}` : ''}`}
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums',
                  !sla ? 'border border-sd-mint/30 bg-sd-mint/10 text-sd-mint'
                    : slaTone(sla) === 'breached' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit'
                      : slaTone(sla) === 'warn' ? 'bg-sd-orange-btn/10 text-sd-orange-ink'
                        : 'bg-sd-mint/10 text-sd-mint',
                )}
              >
                {sla
                  ? sla.breached ? `SLA+${fmtSlaMin(sla.ageMin - sla.slaMin)}` : `⏱${fmtSlaMin(sla.slaMin - sla.ageMin)}`
                  : `MTTR ${fmtSlaMin(mttr!)}`}
                {mtta != null ? <span className="ml-1 font-normal text-sd-sec">MTTA {fmtSlaMin(mtta)}</span> : null}
              </span>
            )
          })()}
          <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">
            {new Date(firstSeen).toISOString().replace('T', ' ').substring(0, 19)}Z → {new Date(lastSeen).toISOString().replace('T', ' ').substring(0, 19)}Z
          </span>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 flex-1 text-base font-bold text-sd-ink">{inc.title}</h2>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {/* v41: AI case narrative — written from the live case record */}
            <Button
              size="sm" variant="ghost"
              onClick={() => void (ai.data ? ai.clear() : ai.run({ incidentId: inc.id }))}
              className="h-7 gap-1.5 px-2 text-[10px] text-sd-cobalt-deep hover:text-sd-cobalt-text dark:text-sd-cobalt-text"
              title="Draft an AI case narrative from the live incident record"
            >
              <Sparkles className={cn('h-3 w-3', ai.busy ? 'animate-pulse' : '')} />
              {ai.busy ? 'Writing…' : ai.data ? 'Hide narrative' : 'AI narrative'}
            </Button>
            {/* v33: take the case away with you — Markdown closure report */}
            <Button
              size="sm" variant="ghost"
              onClick={exportReport}
              className="h-7 gap-1.5 px-2 text-[10px] text-sd-sec-mid hover:text-sd-cobalt-text"
              title="Download the incident report (Markdown) — open cases export as interim reports"
            >
              <Download className="h-3 w-3" /> Export .md
            </Button>
            <Button
              size="sm" variant="ghost"
              onClick={exportJson}
              className="h-7 gap-1.5 px-2 text-[10px] text-sd-sec-mid hover:text-sd-cobalt-text"
              title="Download the full incident record, correlated alerts, entities, and attack story as JSON"
            >
              <FileJson className="h-3 w-3" /> Export .json
            </Button>
          </div>
        </div>
        {/* auto tags — Sentinel derives tactics/categories from member alerts */}
        {(categories.length || tactics.length) ? (
          <div className="flex flex-wrap items-center gap-1">
            {categories.map((c) => (
              <span key={c} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 text-[10px] text-sd-sec">{c}</span>
            ))}
            {tactics.map((t) => (
              <span key={t} className="rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 text-[10px] text-sd-sevhigh">ATT&amp;CK: {t}</span>
            ))}
          </div>
        ) : null}
      </div>

      <Tabs defaultValue="overview">
        <EvidenceTabStrip>
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="whitespace-nowrap px-2.5 text-[11px]">{t.label}</TabsTrigger>
          ))}
        </EvidenceTabStrip>

        {/* ---------- Overview: NIST lifecycle ---------- */}
        <TabsContent value="overview" className="mt-3 space-y-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] text-sd-sec-mid">
              <span>Lifecycle progress</span>
              <span className="font-mono">{doneSteps}/{totalSteps} steps</span>
            </div>
            <Progress value={totalSteps > 0 ? (doneSteps / totalSteps) * 100 : 0} className="h-1.5 bg-sd-line" />
          </div>

          <PhaseStepper inc={inc} />

          {!closed ? (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sd-sevhigh">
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
                      s.done ? 'border-sd-mint/25 bg-sd-mint/5 opacity-70' : 'border-sd-line bg-sd-surface/50 hover:border-sd-sevhigh-btn/40',
                    )}
                  >
                    {s.done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-sd-sec-dim" />}
                    <div className="min-w-0">
                      <div className={cn('text-xs font-semibold', s.done ? 'text-sd-sec-mid' : 'text-sd-ink-2')}>{s.title}</div>
                      <div className="mt-0.5 text-[11px] leading-relaxed text-sd-sec-mid">{s.description}</div>
                    </div>
                    {!s.done ? <ChevronRight className="ml-auto mt-0.5 h-4 w-4 shrink-0 text-sd-sec-dim" /> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/5 p-3 text-xs text-sd-mint-text">
              <ShieldCheck className="mr-1.5 inline h-4 w-4" /> Incident closed after full lifecycle — eradication verified, recovery validated, lessons recorded.
            </div>
          )}

          {/* v41: the AI case narrative — summary, timeline, impact, containment */}
          {(ai.data || ai.busy || ai.error) ? (
            <div className="rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-4">
              <div className="mb-2 flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-sd-cobalt-text" />
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sd-cobalt-text">AI case narrative</span>
                {ai.source ? (
                  <span className={cn('rounded px-1.5 py-px font-mono text-[9px] uppercase', ai.source === 'ai' ? 'bg-sd-cobalt/15 text-sd-cobalt-text' : 'bg-sd-line-soft/50 text-sd-sec')}>
                    {ai.source === 'ai' ? 'ai' : 'offline rules'}
                  </span>
                ) : null}
                <span className="flex-1" />
                {ai.error ? <button className="press text-[10px] font-bold text-sd-cobalt-deep underline underline-offset-2" onClick={() => void ai.run({ incidentId: inc.id })}>retry</button> : null}
                <button onClick={() => ai.clear()} className="press text-sd-sec-mid hover:text-sd-ink-2" aria-label="Dismiss narrative">✕</button>
              </div>
              {ai.busy ? (
                <p className="flex items-center gap-2 text-[12px] text-sd-sec-mid"><Loader2 className="h-3.5 w-3.5 animate-spin text-sd-cobalt-text" /> writing the case narrative from the live record…</p>
              ) : ai.error ? (
                <p className="text-[12px] text-sd-sevcrit">{ai.error}</p>
              ) : ai.data ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] leading-relaxed text-sd-ink-2">{ai.data.summary}</p>
                  {ai.data.timeline ? (
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Timeline</div>
                      <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{ai.data.timeline}</p>
                    </div>
                  ) : null}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-lg border border-sd-line/70 bg-sd-base/50 p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Impact</div>
                      <p className="mt-1 text-[12px] leading-relaxed text-sd-sec-strong">{ai.data.impact}</p>
                    </div>
                    <div className="rounded-lg border border-sd-line/70 bg-sd-base/50 p-2.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Containment</div>
                      <p className="mt-1 text-[12px] leading-relaxed text-sd-sec-strong">{ai.data.containment}</p>
                    </div>
                  </div>
                  {ai.data.recommendations.length ? (
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Recommendations</div>
                      <ul className="mt-1 space-y-1">
                        {ai.data.recommendations.map((r, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-[12px] leading-relaxed text-sd-sec-strong"><ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-cobalt-deep" /> {r}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* lessons learned */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">
              <NotebookPen className="h-3.5 w-3.5" /> Lessons learned (required to close)
            </div>
            <Textarea
              value={lessons}
              onChange={(e) => setLessons(e.target.value)}
              disabled={closed}
              rows={4}
              aria-label="Closure notes — root cause, detection gaps, playbook updates, action owners"
              placeholder="Root cause? What did detection miss? Which detections/playbooks need updates? Who owns each action item?"
              className="border-sd-line bg-sd-surface/60 text-xs placeholder:text-sd-sec-dim"
            />
            {!closed ? (
              <Button
                size="sm" variant="outline" disabled={busy || lessons.trim().length < 2} onClick={() => void run({ type: 'incident-lessons', incidentId: inc.id, lessons })}
                className="mt-1.5 h-7 border-sd-line-soft bg-sd-surface text-xs hover:text-sd-ink"
              >
                Save lessons
              </Button>
            ) : null}
          </div>

          {!closed ? (
            <Button
              size="sm" disabled={busy} onClick={() => void run({ type: 'incident-close', incidentId: inc.id })}
              variant="outline" className="h-8 gap-1.5 border-sd-mint/40 bg-sd-mint/10 text-xs font-semibold text-sd-mint-text hover:bg-sd-mint/15 dark:text-sd-mint-text"
            >
              <Lock className="h-3.5 w-3.5" /> Close incident
            </Button>
          ) : null}
        </TabsContent>

        {/* ---------- Alerts: member alerts ---------- */}
        <TabsContent value="alerts" className="mt-3 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] leading-relaxed text-sd-sec-dim">
              Correlated alerts grouped into this incident — in Sentinel these are the incident&apos;s member alerts. Click one to investigate its full evidence in Triage.
            </p>
            {related.length > ALERTS_PAGE_SIZE ? (
              <div className="flex items-center gap-2 text-[10px]">
                <span className="font-mono text-sd-sec-dim">
                  Showing {visibleAlerts.length} of {related.length}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllAlerts((v) => !v)}
                  className="rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt/50"
                >
                  {showAllAlerts ? `Show first ${ALERTS_PAGE_SIZE}` : `Show all ${related.length}`}
                </button>
              </div>
            ) : null}
          </div>
          {(() => {
            const renderAlertRow = (a: AlertView) => (
              <button
                key={a.id}
                onClick={() => openInTriage(a.id)}
                className="flex w-full flex-wrap items-center gap-2 rounded border border-sd-line bg-sd-surface/50 px-2.5 py-2 text-left text-[11px] transition-colors hover:border-sd-cobalt/40 hover:bg-sd-cobalt/5"
              >
                <span className="font-mono text-[10px] text-sd-sec-mid">{a.id}</span>
                <SeverityBadge s={a.severity} />
                <span className="truncate text-sd-sec-strong">{a.title}</span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5">
                  <span className="font-mono text-[9px] text-sd-sec-dim">{a.source}</span>
                  {a.status === 'Resolved'
                    ? <span className="rounded border border-sd-mint/30 bg-sd-mint/10 px-1 text-[9px] font-bold uppercase text-sd-mint-text">resolved</span>
                    : <span className="rounded border border-sd-line-soft bg-sd-line px-1 text-[9px] font-bold uppercase text-sd-sec">{a.status}</span>}
                  <ChevronRight className="h-3 w-3 text-sd-sec-dim" />
                </span>
              </button>
            )
            return showAllAlerts ? related.map(renderAlertRow) : related.slice(0, 25).map(renderAlertRow)
          })()}
        </TabsContent>

        {/* ---------- Entities: aggregate + pivot ---------- */}
        <TabsContent value="entities" className="mt-3 space-y-1.5">
          <p className="text-[10px] leading-relaxed text-sd-sec-dim">
            Every account, host, IP, domain and artifact across the member alerts — the incident&apos;s entity map (Sentinel shows exactly this on the incident sidebar).
            The count tells you how many alerts share each entity: shared attacker infrastructure is the strongest correlation signal.
          </p>
          {entities.map((e, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
              <span className="rounded border border-sd-line-soft/70 bg-sd-line/60 px-1 text-[9px] font-bold uppercase tracking-wide text-sd-sec-mid">{e.type}</span>
              <button
                onClick={() => pivotEntity(e.value)}
                className="break-all font-mono text-[11px] font-semibold text-sd-ink-2 underline-offset-2 hover:text-sd-sevhigh hover:underline"
                title="Pivot: search the alert queue for this entity"
              >{e.value}</button>
              {e.roles[0] ? <span className="text-[10px] text-sd-sec-dim">{e.roles[0]}</span> : null}
              <span className="ml-auto shrink-0 rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-fixed-text">
                in {e.alertIds.length} alert{e.alertIds.length > 1 ? 's' : ''}
              </span>
            </div>
          ))}
        </TabsContent>

        {/* ---------- Entity graph: link analysis ---------- */}
        <TabsContent value="graph" className="mt-3">
          <p className="mb-2 text-[10px] leading-relaxed text-sd-sec-dim">
            Link-analysis workbench across the member alerts — the industry-standard layout: searchable entity inventory on the left,
            the correlation graph in the middle, the full record of whatever you click on the right. Investigate mode grows the graph
            from one focal entity; find-path shows how two entities connect through shared alerts.
          </p>
          <LinkAnalysis
            alerts={related}
            onPivotEntity={pivotEntity}
            onOpenAlert={openInTriage}
            height={440}
            scope={{ kind: 'incident', id: inc.id, title: inc.title }}
          />
        </TabsContent>

        {/* ---------- Attack story: merged kill chain ---------- */}
        <TabsContent value="story" className="mt-3 space-y-3" data-soc-guide="incidents.evidence">
          <p className="text-[10px] leading-relaxed text-sd-sec-dim">
            The member alerts&apos; pre-detection telemetry merged into one kill-chain narrative — Sentinel&apos;s &quot;attack story&quot;. Read it top-down:
            how the actor moved from first touch to the detection that opened this incident.
          </p>
          {story.length ? (
            <div className="space-y-1.5 border-l border-sd-line pl-3">
              {story.map((t, i) => (
                <div key={i} className="relative text-[11px] leading-snug">
                  <span className={cn('absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full', ACTOR_DOT[t.actor] ?? 'bg-sd-sec-mid')} />
                  <span className="font-mono text-[9px] text-sd-sec-dim">{new Date(t.ts).toISOString().replace('T', ' ').substring(0, 19)}Z</span>{' '}
                  <span className={cn('font-semibold', ACTOR_TEXT[t.actor] ?? 'text-sd-sec')}>{t.actor}</span>
                  <span className="text-sd-sec-strong"> — {t.event}</span>
                  {t.details ? <div className="text-sd-sec-dim">{t.details}</div> : null}
                  {t.alertId ? <div className="font-mono text-[9px] text-sd-sec-dim">from {t.alertId}</div> : null}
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
              <div data-soc-guide="incidents.notes" className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">
                <MessageSquarePlus className="h-3.5 w-3.5" /> Add activity comment
              </div>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                aria-label="Containment note"
                placeholder="e.g. 'IR isolated fin-wks-04, memory capture taken, awaiting forensic triage'"
                className="border-sd-line bg-sd-surface/60 text-xs placeholder:text-sd-sec-dim"
              />
              <Button
                size="sm" variant="outline" disabled={busy || comment.trim().length < 3}
                onClick={() => {
                  const text = comment
                  void run({ type: 'incident-comment', incidentId: inc.id, text }).then((ok) => {
                    if (ok) setComment('')
                  })
                }}
                className="mt-1.5 h-7 border-sd-line-soft bg-sd-surface text-xs hover:text-sd-ink"
              >
                Post comment
              </Button>
            </div>
          ) : null}
          <div>
            <div data-soc-guide="incidents.timeline" className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Incident timeline</div>
            <div className="space-y-1 border-l border-sd-line pl-3">
              {inc.timeline.map((t, i) => (
                <div key={i} className="relative text-[11px] leading-snug">
                  <span className="absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full bg-sd-sec-dim" />
                  <span className="font-mono text-[9px] text-sd-sec-dim">{fmtClock(t.at)}</span>{' '}
                  <span className="text-sd-sec-dim">{t.by}:</span> <span className="text-sd-sec">{t.text}</span>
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

function IncidentListItem({ inc, owner, selected, onClick, related }: { inc: Incident; owner: string; selected: boolean; onClick: () => void; related: number }) {
  const doneSteps = inc.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)
  const totalSteps = inc.phases.reduce((s, p) => s + p.steps.length, 0)
  // v203: the incident's own SLA clock — same tone buckets as the queue chips
  const sla = incidentSlaState(inc)
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full border-b border-sd-line/70 border-l-2 px-3 py-2.5 text-left transition-colors',
        selected ? 'border-l-sd-sevhigh bg-sd-line/60' : 'border-l-transparent hover:bg-sd-line/30',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9px] text-sd-sec-dim">{inc.id}</span>
        <SeverityBadge s={inc.severity} />
        {sla ? (
          <span
            title={`Incident SLA target ${fmtSlaMin(sla.slaMin)} — ${sla.breached ? `breached ${fmtSlaMin(sla.ageMin - sla.slaMin)} ago` : `${fmtSlaMin(sla.slaMin - sla.ageMin)} left`}`}
            className={cn(
              'rounded px-1 font-mono text-[9px] font-bold tabular-nums',
              slaTone(sla) === 'breached' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : slaTone(sla) === 'warn' ? 'bg-sd-orange-btn/10 text-sd-orange-ink' : 'bg-sd-mint/10 text-sd-mint',
            )}
          >
            {sla.breached ? `SLA+${fmtSlaMin(sla.ageMin - sla.slaMin)}` : `⏱${fmtSlaMin(sla.slaMin - sla.ageMin)}`}
          </span>
        ) : null}
        <span className="ml-auto text-[9px] text-sd-sec-dim">{timeAgo(inc.createdAt)}</span>
      </div>
      <div className="mt-1 line-clamp-2 text-xs font-medium text-sd-ink-2">{inc.title}</div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-sd-sec-mid">
        <Link2 className="h-2.5 w-2.5 text-sd-cobalt-mid/70" />
        <span>{related} alert{related === 1 ? '' : 's'}</span>
        <span>·</span>
        <span>{inc.status === 'Closed' ? '✓ Closed' : `${doneSteps}/${totalSteps} steps`}</span>
        <span>·</span>
        <span className="truncate text-[9px] text-sd-sec-dim">{owner}</span>
        {inc.status === 'Closed' && incidentMttrMin(inc) != null ? (
          <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">MTTR {fmtSlaMin(incidentMttrMin(inc)!)}</span>
        ) : null}
      </div>
    </button>
  )
}

/* ---------------- v33: manual incident creation ---------------- */

function NewIncidentForm({ onDone, onCreated }: { onDone: () => void; onCreated: (incidentId: string, owner: string) => void }) {
  const { act, alerts, selectIncident } = useSoc(
    useShallow((s) => ({ act: s.act, alerts: s.alerts, selectIncident: s.selectIncident })),
  )
  const [title, setTitle] = useState('')
  const [severity, setSeverity] = useState<string>('High')
  const [owner, setOwner] = useState<string>(OWNER_PRESETS[0])
  const [linkSearch, setLinkSearch] = useState('')
  const [linked, setLinked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  const candidates = useMemo(() => {
    const q = linkSearch.trim().toLowerCase()
    return alerts
      .filter((a) => a.status !== 'Resolved')
      .filter((a) => !q
        || a.id.toLowerCase().includes(q)
        || a.title.toLowerCase().includes(q)
        || a.hostname.toLowerCase().includes(q)
        || a.username.toLowerCase().includes(q)
        || a.srcIP.toLowerCase().includes(q)
        || (a.entities ?? []).some((e) => e.value.toLowerCase().includes(q)))
      .slice(0, 12)
  }, [alerts, linkSearch])

  async function create() {
    if (busy) return
    setBusy(true)
    const r = await act({ type: 'incident-create', title: title.trim(), severity, alertIds: [...linked] })
    setBusy(false)
    if (r?.ok) {
      // v216 BATCH 4: select BY ID from the response — the old
      // positional first-in-list assumption broke whenever list order
      // shifted (a second incident, a snapshot merge, a sort change
      // silently selected the wrong case). List order is not a
      // selection contract.
      const resolvedOwner = owner.trim() || OWNER_PRESETS[0]
      if (r.incidentId) onCreated(r.incidentId, resolvedOwner)
      if (r.incidentId) selectIncident(r.incidentId)
      onDone()
    }
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sd-cobalt-text">
        <Plus className="h-3.5 w-3.5" /> Open a new incident
      </div>
      <p className="text-[10px] leading-relaxed text-sd-sec-mid">
        For cases the engine did not correlate: a single critical alert, a hunt finding, or a judgment call. Links are optional —
        you can attach member alerts now or grow the case from triage later.
      </p>
      <Input
        value={title} onChange={(e) => setTitle(e.target.value)}
        aria-label="Incident title"
        placeholder="Incident title — e.g. 'Suspected credential compromise: finance department'"
        className="h-8 border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim"
      />
      <div className="grid grid-cols-2 gap-2">
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="h-8 border-sd-line-soft bg-sd-surface text-xs"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line-soft bg-sd-surface">
            {(['Critical', 'High', 'Medium', 'Low', 'Info'] as Severity[]).map((s) => (
              <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          list="incident-owner-presets"
          aria-label="Incident owner"
          placeholder="Assign owner…"
          className="h-8 border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim"
        />
        <datalist id="incident-owner-presets">
          {OWNER_PRESETS.map((p) => <option key={p} value={p} />)}
        </datalist>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1" />
        <Button size="sm" variant="ghost" onClick={onDone} className="h-8 gap-1 px-2 text-[11px] text-sd-sec-mid hover:text-sd-ink-2">
          <X className="h-3.5 w-3.5" /> Cancel
        </Button>
        <Button
          size="sm" disabled={busy || title.trim().length < 5} onClick={() => void create()}
          className="h-8 gap-1.5 bg-sd-cobalt text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep"
        >
          {busy ? 'Opening…' : 'Open incident'}
        </Button>
      </div>
      {/* optional member-alert linking */}
      <div className="space-y-1.5">
        <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">Link member alerts (optional)</div>
        <Input
          value={linkSearch} onChange={(e) => setLinkSearch(e.target.value)}
          aria-label="Search open alerts to link as members"
          placeholder="Search open alerts by id, host, user, IP, entity…"
          className="h-7 border-sd-line bg-sd-surface text-[11px] placeholder:text-sd-sec-dim"
        />
        {linked.size ? (
          <div className="flex flex-wrap gap-1">
            {[...linked].map((id) => (
              <button
                key={id}
                onClick={() => setLinked((cur) => { const n = new Set(cur); n.delete(id); return n })}
                className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-text hover:border-sd-sevcrit/50 hover:text-sd-sevcrit"
                title="Remove from the incident"
              >
                {id} ✕
              </button>
            ))}
          </div>
        ) : null}
        <div className="max-h-40 space-y-1 overflow-y-auto">
          {candidates.map((a) => {
            const on = linked.has(a.id)
            return (
              <button
                key={a.id}
                onClick={() => setLinked((cur) => { const n = new Set(cur); if (n.has(a.id)) n.delete(a.id); else n.add(a.id); return n })}
                className={cn(
                  'flex w-full items-center gap-2 rounded border px-2 py-1 text-left text-[10px] transition-colors',
                  on ? 'border-sd-cobalt/40 bg-sd-cobalt/10' : 'border-sd-line bg-sd-surface/50 hover:border-sd-sec-dim',
                )}
              >
                <span className={cn('h-2 w-2 shrink-0 rounded-full', on ? 'bg-sd-cobalt-deep' : 'bg-sd-line-soft')} aria-hidden />
                <span className="font-mono text-sd-sec-mid">{a.id}</span>
                <SeverityBadge s={a.severity} />
                <span className="min-w-0 flex-1 truncate text-sd-sec">{a.title}</span>
              </button>
            )
          })}
          {!candidates.length ? <div className="px-1 text-[10px] text-sd-sec-dim">No matching open alerts.</div> : null}
        </div>
      </div>
    </div>
  )
}

/* ---------------- main view ---------------- */

type IncidentSort = 'newest' | 'severity' | 'sla'

export function IncidentsView() {
  const { incidents, selectedIncidentId, selectIncident, alerts, selectAlert, setView, setQueueSearch, setTriageFilter } = useSoc(
    useShallow((s) => ({
      incidents: s.incidents,
      selectedIncidentId: s.selectedIncidentId,
      selectIncident: s.selectIncident,
      alerts: s.alerts,
      selectAlert: s.selectAlert,
      setView: s.setView,
      setQueueSearch: s.setQueueSearch,
      setTriageFilter: s.setTriageFilter,
    })),
  )
  const [creating, setCreating] = useState(false)
  const [ownerMap, setOwnerMap] = useState<Record<string, string>>(() => loadOwnerMap())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'Open' | 'Closed'>('all')
  const [sevFilter, setSevFilter] = useState<'all' | Severity>('all')
  const [sortBy, setSortBy] = useState<IncidentSort>('newest')

  const ownerFor = (inc: Incident) => ownerMap[inc.id] ?? defaultOwnerLabel(inc)

  function assignOwner(incidentId: string, nextOwner: string) {
    setOwnerMap((prev) => {
      const next = { ...prev, [incidentId]: nextOwner }
      saveOwnerMap(next)
      return next
    })
  }

  const visibleIncidents = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = incidents.filter((inc) => {
      if (statusFilter === 'Open' && inc.status === 'Closed') return false
      if (statusFilter === 'Closed' && inc.status !== 'Closed') return false
      if (sevFilter !== 'all' && inc.severity !== sevFilter) return false
      if (q) {
        const owner = (ownerMap[inc.id] ?? defaultOwnerLabel(inc)).toLowerCase()
        const hay = `${inc.id} ${inc.title} ${inc.severity} ${inc.status} ${owner}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    return [...filtered].sort((a, b) => {
      if (sortBy === 'severity') {
        return (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) || b.createdAt.localeCompare(a.createdAt)
      }
      if (sortBy === 'sla') {
        const sa = incidentSlaState(a)
        const sb = incidentSlaState(b)
        const ra = sa ? sa.slaMin - sa.ageMin : Number.POSITIVE_INFINITY
        const rb = sb ? sb.slaMin - sb.ageMin : Number.POSITIVE_INFINITY
        return ra - rb || b.createdAt.localeCompare(a.createdAt)
      }
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [incidents, search, statusFilter, sevFilter, sortBy, ownerMap])

  const selected = incidents.find((i) => i.id === selectedIncidentId) ?? null

  // v44: pool-wide link analysis marks alerts already attached to an incident
  // (dashed cyan ring) — a cluster wearing rings is reported, a big cluster
  // without them is a campaign still brewing. That difference IS the hunt.
  const incidentAlertIds = useMemo(
    () => new Set(incidents.flatMap((i) => i.relatedAlerts)),
    [incidents],
  )

  const alertCount = (inc: Incident) =>
    inc.relatedAlerts.filter((id) => alerts.some((a) => a.id === id)).length || inc.relatedAlerts.length

  const openCount = incidents.filter((i) => i.status !== 'Closed').length

  function pivotEntity(value: string) {
    setQueueSearch(value)
    setTriageFilter('all')
    setView('triage')
  }
  function openInTriage(id: string) {
    selectAlert(id)
    setView('triage')
  }

  const createBtn = (
    <button
      onClick={() => setCreating((v) => !v)}
      className="press flex w-full items-center gap-1.5 border-b border-sd-line px-3 py-2 text-left text-[11px] font-semibold text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/5"
    >
      <Plus className="h-3.5 w-3.5" /> {creating ? 'Close the form' : 'Open a new incident…'}
    </button>
  )

  const filterBar = (
    <div className="space-y-1.5 border-b border-sd-line bg-sd-surface/50 px-2.5 py-2">
      <div className="relative">
        <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-sd-sec-dim" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search incidents"
          placeholder="Search id, title, owner…"
          className="h-7 border-sd-line-soft bg-sd-surface pl-6 text-[11px] placeholder:text-sd-sec-dim"
        />
      </div>
      <div className="grid grid-cols-3 gap-1">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'Open' | 'Closed')}
          aria-label="Filter incidents by status"
          className="h-6 rounded border border-sd-line-soft bg-sd-surface px-1 text-[10px] text-sd-sec-strong"
        >
          <option value="all">All status</option>
          <option value="Open">Open</option>
          <option value="Closed">Closed</option>
        </select>
        <select
          value={sevFilter}
          onChange={(e) => setSevFilter(e.target.value as 'all' | Severity)}
          aria-label="Filter incidents by severity"
          className="h-6 rounded border border-sd-line-soft bg-sd-surface px-1 text-[10px] text-sd-sec-strong"
        >
          <option value="all">All sev</option>
          {(['Critical', 'High', 'Medium', 'Low', 'Info'] as Severity[]).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as IncidentSort)}
          aria-label="Sort incidents"
          className="h-6 rounded border border-sd-line-soft bg-sd-surface px-1 text-[10px] text-sd-sec-strong"
        >
          <option value="newest">Newest</option>
          <option value="severity">Severity</option>
          <option value="sla">SLA</option>
        </select>
      </div>
      <div className="flex items-center justify-between font-mono text-[9px] text-sd-sec-dim">
        <span>{visibleIncidents.length}/{incidents.length} incidents</span>
        {(search || statusFilter !== 'all' || sevFilter !== 'all') ? (
          <button
            type="button"
            onClick={() => { setSearch(''); setStatusFilter('all'); setSevFilter('all') }}
            className="text-sd-cobalt-text hover:underline"
          >
            clear
          </button>
        ) : null}
      </div>
    </div>
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
        <h1 className="text-xl font-bold text-sd-ink">Incident Room</h1>
        <p className="text-xs text-sd-sec-mid">
          Sentinel-style incident management: correlated alerts grouped with a shared entity map and merged attack story, driven through the NIST 800-61 lifecycle.
          Escalate a true positive to Tier 3 / CSIRT in Triage — or open a whole campaign as one incident. {openCount ? `${openCount} open incident${openCount === 1 ? '' : 's'}.` : 'No open incidents.'}
        </p>
        </div>
        <a
          href="/workflow"
          className="press inline-flex shrink-0 items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface px-3 py-2 text-xs font-semibold text-sd-ink no-underline transition-colors hover:bg-sd-cobalt/5"
          title="Open the Workflow Desk: triage raises, validation deepens, response leads"
        >
          <Network className="h-3.5 w-3.5 text-sd-cobalt-text" aria-hidden />
          Workflow Desk
        </a>
      </div>

      <div className="hidden gap-3 lg:grid lg:grid-cols-[310px_minmax(0,1fr)]">
        <div className="flex max-h-[calc(100vh-210px)] flex-col overflow-hidden rounded-lg border border-sd-line bg-sd-surface/40">
          {/* v33: manual incident creation entry */}
          {createBtn}
          {creating ? <div className="border-b border-sd-line p-2"><NewIncidentForm onDone={() => setCreating(false)} onCreated={assignOwner} /></div> : null}
          {incidents.length ? filterBar : null}
          <div data-soc-guide="incidents.board" className="min-h-0 flex-1 overflow-y-auto">
            {visibleIncidents.length ? (
              visibleIncidents.map((i) => (
                <IncidentListItem key={i.id} inc={i} owner={ownerFor(i)} selected={i.id === selectedIncidentId} onClick={() => selectIncident(i.id)} related={alertCount(i)} />
              ))
            ) : incidents.length ? (
              <EmptyState icon={<Search className="h-8 w-8" />} title="No matching incidents" hint="Adjust search or filters to see more cases." />
            ) : (
              <EmptyState icon={<Flame className="h-10 w-10" />} title="No incidents yet" hint="Escalate a Critical/High true positive to Tier 3 (IR Team) or CSIRT from the triage view — or open a case manually above." />
            )}
          </div>
        </div>
        <div className="max-h-[calc(100vh-210px)] overflow-y-auto rounded-lg border border-sd-line bg-sd-surface/40 p-4">
          {selected ? <IncidentDetail key={selected.id} inc={selected} owner={ownerFor(selected)} onReassignOwner={assignOwner} /> : (
            <div className="space-y-3">
              <EmptyState title="Select an incident" />
              {/* v33: pool-wide link analysis — the room is useful even with
                  nothing selected: hunt correlations across the live queue.
                  v45: industry-standard workbench — entity rail + SVG graph
                  + inspector, investigate mode, find-path, AI correlation. */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sd-sec-mid">
                  <Network className="h-3.5 w-3.5 text-sd-cobalt-text" /> Live queue — link analysis workbench
                </div>
                <LinkAnalysis alerts={alerts} onPivotEntity={pivotEntity} onOpenAlert={openInTriage} incidentAlertIds={incidentAlertIds} height={520} />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="lg:hidden">
        <Tabs defaultValue="list">
          <TabsList className="grid h-9 w-full grid-cols-2 bg-sd-surface">
            <TabsTrigger value="list" className="text-xs">Incidents ({visibleIncidents.length})</TabsTrigger>
            <TabsTrigger value="detail" className="text-xs">Detail</TabsTrigger>
          </TabsList>
          <TabsContent value="list" className="mt-2">
            {createBtn}
            {creating ? <div className="mb-2 p-2"><NewIncidentForm onDone={() => setCreating(false)} onCreated={assignOwner} /></div> : null}
            {incidents.length ? <div className="rounded-t-lg border border-b-0 border-sd-line">{filterBar}</div> : null}
            <ScrollArea className="max-h-[55vh] rounded-b-lg border border-sd-line bg-sd-surface/40">
              {visibleIncidents.length ? (
                visibleIncidents.map((i) => (
                  <IncidentListItem key={i.id} inc={i} owner={ownerFor(i)} selected={i.id === selectedIncidentId} onClick={() => selectIncident(i.id)} related={alertCount(i)} />
                ))
              ) : incidents.length ? (
                <EmptyState icon={<Search className="h-8 w-8" />} title="No matching incidents" hint="Adjust search or filters to see more cases." />
              ) : (
                <EmptyState title="No incidents yet" hint="Escalate a Critical true positive to IR to open one." />
              )}
            </ScrollArea>
          </TabsContent>
          <TabsContent value="detail" className="mt-2">
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
              {selected ? <IncidentDetail key={selected.id} inc={selected} owner={ownerFor(selected)} onReassignOwner={assignOwner} /> : <EmptyState title="Select an incident from the list" />}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
