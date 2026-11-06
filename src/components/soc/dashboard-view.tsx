'use client'

// ============================================================
// SOC Simulator — Command Center v2 (v14, SOC-manager grade)
// KPIs, SLA breach watchlist, top attack types, live stream,
// severity mix, network, shift-handover summary and queue
// health — the dashboard a SOC lead actually runs the floor
// from.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { KpiCard, Panel, SeverityBadge, StatusBadge, EmptyState, timeAgo, fmtDur, fmtClock, sourceColor } from './bits'
import { useLabXp } from './use-lab-xp'
import { levelFor } from '@/lib/soc/academy'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts'
import {
  Flame, Radar, Timer, Target, TrendingUp, ChevronRight, Zap, ShieldCheck,
  AlarmClock, Hourglass, Activity, ClipboardList, BookMarked, CalendarDays, Share2, Check, Play,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PlatformAlert } from '@/lib/soc/store'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import type { TrainingSelection } from '@/lib/soc/training/types'

const SEV_COLORS: Record<string, string> = {
  Critical: '#F87171', High: '#FB923C', Medium: '#FBBF24', Low: '#3B82F6', Info: '#7E93A8',
}

/* ---------------- v30 #5: Daily Challenge card ---------------- */

interface DailyResp {
  spec: { date: string; dayNumber: number; key: string; kind: 'single' | 'chain'; title: string; blurb: string; level: 'L1' | 'L2' | 'L3'; mode: string; length: string }
  today: { pct: number; hintsUsed: number; durationSec: number } | null
  streak: number
  best: number
  share: string | null
}

function DailyChallengeCard({ setView }: { setView: (v: 'training') => void }) {
  const [data, setData] = useState<DailyResp | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetch('/api/soc/daily', { cache: 'no-store' }).then((r) => r.json() as Promise<DailyResp>).then(setData).catch(() => setData(null))
  }, [])

  if (!data?.spec) return null
  const { spec, today, streak } = data

  async function startDaily() {
    if (busy || today) return
    setBusy(true)
    try {
      // dailySelection() inlined — the lib pulls the whole engine into the
      // client bundle; the payload is five fields.
      const selection: TrainingSelection = {
        level: spec.level,
        mode: spec.mode as TrainingSelection['mode'],
        categories: [],
        difficulty: spec.level === 'L3' ? 'advanced' : spec.level === 'L2' ? 'intermediate' : 'standard',
        length: spec.length as TrainingSelection['length'],
        skills: [],
        templateKey: spec.key,
        daily: spec.date,
      }
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', selection }),
      })
      if (r.ok) setView('training')
    } finally {
      setBusy(false)
    }
  }

  async function share() {
    const text = data?.share
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard blocked — the text is also selectable in the card */ }
  }

  const modeLabel = spec.mode === 'ir' ? 'Incident Response' : spec.mode === 'hunt' ? 'Threat Hunt' : spec.mode === 'shift' ? 'Shift Triage' : spec.mode === 'independent' ? 'Independent' : 'Guided'

  return (
    <div className="glass-card card-spotlight relative overflow-hidden rounded-xl p-4">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-cyan-400/[0.06] to-transparent" aria-hidden />
      <div className="relative flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10">
          <CalendarDays className="h-5 w-5 text-cyan-300" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">Daily Challenge #{spec.dayNumber}</span>
            {streak > 0 ? <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">🔥 {streak}-day streak</span> : null}
            {data.best > 1 ? <span className="text-[9px] text-zinc-600">best {data.best}</span> : null}
          </div>
          <div className="mt-0.5 truncate text-sm font-bold text-zinc-100">{spec.title}</div>
          <p className="mt-0.5 text-[10px] leading-snug text-zinc-500">{spec.level} · {modeLabel} — {spec.blurb}</p>
        </div>
        {today ? (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className={cn('font-mono text-lg font-black leading-none', today.pct >= 80 ? 'text-emerald-400' : today.pct >= 60 ? 'text-yellow-400' : 'text-orange-400')}>{today.pct}%</div>
              <div className="mt-0.5 text-[9px] text-zinc-600">{today.hintsUsed} hint{today.hintsUsed === 1 ? '' : 's'} · {Math.max(1, Math.round(today.durationSec / 60))} min</div>
            </div>
            <Button size="sm" variant="outline" className="press h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={() => void share()}>
              {copied ? <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="mr-1.5 h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Share'}
            </Button>
          </div>
        ) : (
          <Button size="sm" className="press h-9 bg-cyan-400 font-bold text-zinc-950 hover:bg-cyan-300" disabled={busy} onClick={() => void startDaily()}>
            <Play className="mr-1.5 h-3.5 w-3.5" /> {busy ? 'Starting…' : "Run today's challenge"}
          </Button>
        )}
      </div>
    </div>
  )
}

// SOC response-time targets (minutes) — mirrors industry-grade queue SLAs
const SLA_MIN: Record<string, number> = { Critical: 30, High: 240, Medium: 1440 }

interface SlaRow {
  alert: PlatformAlert
  ageMin: number
  slaMin: number
  pct: number
  breached: boolean
}

function ageMinutes(a: PlatformAlert): number {
  return (Date.now() - new Date(a.createdAt).getTime()) / 60000
}

export function DashboardView() {
  const { alerts, metrics, metricsHistory, progress, incidents, netHistory, engine, setView, act, shift } = useSoc()
  const labXp = useLabXp()
  // v25: switchable trend series — all 8 sampled metrics, toggleable
  const [trendSeries, setTrendSeries] = useState<Set<'open' | 'critical' | 'accuracy' | 'incidents' | 'mttdSec' | 'mttrSec' | 'pool' | 'xp'>>(new Set(['open', 'critical', 'accuracy']))

  // keep relative ages fresh
  const [, setTick] = useState(0)
  useEffect(() => {
    const iv = setInterval(() => setTick((t) => t + 1), 15000)
    return () => clearInterval(iv)
  }, [])

  const sevData = useMemo(() => {
    const by = metrics?.bySeverity ?? {}
    return ['Critical', 'High', 'Medium', 'Low', 'Info'].filter((s) => by[s]).map((s) => ({ name: s, value: by[s] }))
  }, [metrics])

  const srcData = useMemo(() => {
    const by = metrics?.bySource ?? {}
    return Object.entries(by).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8)
  }, [metrics])

  // v14: top attack types across the session (what is actually hitting us)
  const typeData = useMemo(() => {
    const by = new Map<string, number>()
    for (const a of alerts) by.set(a.type, (by.get(a.type) ?? 0) + 1)
    return [...by.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 7)
  }, [alerts])

  // v14: SLA watchlist — open Critical/High sorted by most-aged
  const slaRows = useMemo<SlaRow[]>(() => {
    const open = alerts.filter((a) => !['Resolved'].includes(a.status) && SLA_MIN[a.severity])
    return open
      .map((a) => {
        const slaMin = SLA_MIN[a.severity]
        const ageMin = ageMinutes(a)
        const pct = Math.min(100, (ageMin / slaMin) * 100)
        return { alert: a, ageMin, slaMin, pct, breached: ageMin >= slaMin }
      })
      .sort((x, y) => y.pct - x.pct)
      .slice(0, 5)
  }, [alerts])

  const slaBreaches = slaRows.filter((r) => r.breached).length

  const timeline = useMemo(() => {
    // bucket alerts per 15s for last 5 min
    const now = Date.now()
    const buckets = new Map<number, number>()
    for (let i = 19; i >= 0; i--) buckets.set(Math.floor(now / 15000) - i, 0)
    for (const a of alerts) {
      const b = Math.floor(new Date(a.createdAt).getTime() / 15000)
      if (buckets.has(b)) buckets.set(b, buckets.get(b)! + 1)
    }
    return [...buckets.entries()].map(([b, count]) => ({
      t: new Date(b * 15000).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
      alerts: count,
    }))
  }, [alerts])

  const level = progress ? levelFor(progress.xp + labXp) : null
  const recent = alerts.slice(0, 12)
  const activeIncidents = incidents.filter((i) => i.status !== 'Closed')
  const critical = alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length
  const high = alerts.filter((a) => a.severity === 'High' && a.status !== 'Resolved').length

  // v26: Intel Drop — one glossary term per calendar day, deterministic so
  // everyone sees the same word and it actually rotates daily
  const intelDropIndex = Math.floor(Date.now() / 86400000) % FIELD_GLOSSARY.length
  const intelDrop = FIELD_GLOSSARY[intelDropIndex]

  // v14: queue health — open ratio + oldest open alert
  const queueHealth = useMemo(() => {
    const open = alerts.filter((a) => !['Resolved'].includes(a.status)).length
    const ratio = alerts.length ? Math.round((open / alerts.length) * 100) : 0
    const oldest = alerts
      .filter((a) => !['Resolved'].includes(a.status))
      .reduce<PlatformAlert | null>((acc, a) => (!acc || new Date(a.createdAt) < new Date(acc.createdAt) ? a : acc), null)
    return { open, ratio, oldest }
  }, [alerts])

  const netData = netHistory.slice(-60).map((n) => ({
    t: new Date(n.t).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
    in: n.inMbps, out: n.outMbps,
  }))

  return (
    <div className="space-y-4">
      {/* v30 #5 — daily challenge banner */}
      <DailyChallengeCard setView={setView} />

      {/* header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Command Center</h1>
          <p className="text-xs text-zinc-500">
            Live security operations overview · engine intensity <span className="font-semibold text-amber-300">{engine.intensityLabel}</span>
            {shift?.active ? <span className="ml-2 text-emerald-400">● ON SHIFT</span> : <span className="ml-2 text-zinc-500">○ off shift</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="press h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={() => setView('triage')}>
            <Radar className="mr-1.5 h-3.5 w-3.5" /> Go triage
          </Button>
          <Button size="sm" variant="outline" className="press h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-violet-400/50 hover:text-violet-300" onClick={() => void act({ type: 'shift', action: shift?.active ? 'end' : 'start' })}>
            <Zap className="mr-1.5 h-3.5 w-3.5" /> {shift?.active ? 'End shift' : 'Start shift'}
          </Button>
        </div>
      </div>

      {/* KPI row */}
      <div className="stagger-children grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Critical open" value={critical} tone="text-red-400" sub="act now" icon={<Flame className="h-4 w-4 text-red-500/50" />} />
        <KpiCard label="High open" value={high} tone="text-orange-400" sub="investigate < 4h" />
        <KpiCard label="Open alerts" value={metrics?.openAlerts ?? 0} sub={`${alerts.length} total seen`} icon={<Radar className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="Active incidents" value={metrics?.activeIncidents ?? 0} tone="text-orange-300" sub={`${progress?.incidentsClosed ?? 0} closed`} />
        <KpiCard label="MTTD" value={fmtDur(metrics?.mttdSec ?? null)} sub="detect→classify" icon={<Timer className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="Accuracy" value={`${metrics?.accuracy ?? 0}%`} tone={(metrics?.accuracy ?? 0) >= 80 ? 'text-emerald-400' : 'text-yellow-400'} sub={`${progress?.correctTriages ?? 0}/${progress?.totalTriages ?? 0} correct`} icon={<Target className="h-4 w-4 text-zinc-600" />} />
      </div>

      {/* v14: SLA watchlist */}
      <Panel
        title={
          <span className="flex items-center gap-2">
            <AlarmClock className="h-4 w-4 text-amber-400" /> SLA watchlist
            <span className="text-[10px] font-normal text-zinc-500">Critical 30 min · High 4 h · Medium 24 h — time-to-triage targets</span>
          </span>
        }
        right={slaBreaches ? <span className="rounded bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-red-300">{slaBreaches} breached</span> : <span className="text-[10px] text-emerald-400">all within SLA</span>}
      >
        {slaRows.length ? (
          <div className="space-y-2">
            {slaRows.map((r) => (
              <button
                key={r.alert.id}
                onClick={() => setView('triage')}
                className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left transition-colors hover:border-amber-500/40"
              >
                <SeverityBadge s={r.alert.severity} />
                <span className="min-w-0 flex-1 truncate text-xs text-zinc-200">{r.alert.title}</span>
                <span className={cn('shrink-0 font-mono text-[10px] font-bold', r.breached ? 'text-red-400' : r.pct > 60 ? 'text-orange-300' : 'text-zinc-400')}>
                  {r.breached ? '⚠ BREACHED' : ''} {r.ageMin < 60 ? `${Math.round(r.ageMin)}m` : `${Math.floor(r.ageMin / 60)}h ${Math.round(r.ageMin % 60)}m`} / {r.slaMin < 60 ? `${r.slaMin}m` : `${r.slaMin / 60}h`}
                </span>
                <div className="h-1 w-28 shrink-0 overflow-hidden rounded-full bg-zinc-800">
                  <div className={cn('h-full rounded-full', r.breached ? 'bg-red-500' : r.pct > 60 ? 'bg-orange-400' : 'bg-emerald-400')} style={{ width: `${r.pct}%` }} />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState icon={<ShieldCheck className="h-7 w-7" />} title="No time-sensitive alerts open" hint="Critical and High alerts land here with live SLA countdowns." />
        )}
      </Panel>

      {/* charts row */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Alert stream (last 5 min)" className="lg:col-span-2">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gAlerts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval={4} />
                <YAxis tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} labelStyle={{ color: 'var(--chart-tick-strong)' }} />
                <Area type="monotone" dataKey="alerts" stroke="#22D3EE" strokeWidth={1.5} fill="url(#gAlerts)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Severity mix">
          {sevData.length ? (
            <div className="flex h-44 items-center gap-2">
              <ResponsiveContainer width="55%" height="100%">
                <PieChart>
                  <Pie data={sevData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={3} stroke="none">
                    {sevData.map((d) => <Cell key={d.name} fill={SEV_COLORS[d.name]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-1.5">
                {sevData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <span className="h-2 w-2 rounded-full" style={{ background: SEV_COLORS[d.name] }} />
                    <span className="flex-1 text-zinc-400">{d.name}</span>
                    <span className="font-mono font-bold text-zinc-200">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState title="No alerts yet" hint="The detection engine streams alerts continuously — your queue is about to get busy." />
          )}
        </Panel>
      </div>

      {/* v14: queue health strip + v26 Intel Drop (one glossary term per day) */}
      <div className="stagger-children grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <Hourglass className="h-5 w-5 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="text-zinc-400">Queue backlog</span>
              <span className="font-mono font-bold text-zinc-100">{queueHealth.ratio}% open</span>
            </div>
            <Progress value={queueHealth.ratio} className="mt-1.5 h-1.5 bg-zinc-800" />
            <div className="mt-1 text-[10px] text-zinc-600">{queueHealth.open} of {alerts.length} alerts awaiting resolution</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <Activity className="h-5 w-5 shrink-0 text-teal-400" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-zinc-400">Oldest open alert</div>
            <div className="truncate text-xs font-semibold text-zinc-200">{queueHealth.oldest ? queueHealth.oldest.title : '—'}</div>
            <div className="text-[10px] text-zinc-600">{queueHealth.oldest ? `${timeAgo(queueHealth.oldest.createdAt)} · ${queueHealth.oldest.severity}` : 'queue is clear'}</div>
          </div>
        </div>
        {/* v14: shift handover summary */}
        <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <ClipboardList className={cn('h-5 w-5 shrink-0', shift?.active ? 'text-emerald-400' : 'text-zinc-600')} />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-zinc-400">Shift handover</div>
            {shift?.active ? (
              <>
                <div className="text-xs font-semibold text-zinc-200">On shift since {shift.startedAt ? fmtClock(shift.startedAt) : '—'}</div>
                <div className="text-[10px] text-zinc-600">triaged {shift.triageDuringShift} · correct {shift.correctDuringShift} — logs into the handover report</div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-zinc-200">Off shift · {progress?.shiftCount ?? 0} completed</div>
                <div className="text-[10px] text-zinc-600">start a shift to track triage against handover metrics</div>
              </>
            )}
          </div>
        </div>
        {/* v26: Intel Drop — deterministic daily glossary term, a learning hook that refreshes every day */}
        <div className="card-hover flex items-start gap-3 rounded-lg border border-cyan-500/25 bg-gradient-to-br from-cyan-500/[0.07] to-violet-500/[0.04] p-4">
          <BookMarked className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
              <span>Intel drop · term of the day</span>
              <span className="font-mono text-zinc-600">{intelDropIndex + 1}/{FIELD_GLOSSARY.length}</span>
            </div>
            <div className="mt-0.5 text-sm font-bold text-zinc-100">{intelDrop.term}</div>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{intelDrop.def}</p>
            <button onClick={() => setView('academy')} className="press mt-1.5 text-[10px] font-semibold text-violet-300 transition-colors hover:text-violet-200">
              full field glossary in the Academy →
            </button>
          </div>
        </div>
      </div>

      {/* v17 — metrics over time (server-sampled every 60s, survives restarts).
          v25: the full 8-series sample set is switchable — MTTD/MTTR/pool/XP
          were sampled and persisted but never rendered. */}
      <Panel
        title="Estate trends — metrics over time"
        right={(
          <span className="text-[10px] text-zinc-600">
            {metricsHistory.length > 1
              ? `${metricsHistory.length} samples · 1/min · since ${new Date(metricsHistory[0].t).toLocaleTimeString([], { hour12: false })}`
              : 'sampling every 60s — first samples forming'}
          </span>
        )}
      >
        {metricsHistory.length > 1 ? (
          <>
            <div className="mb-1.5 flex flex-wrap gap-1">
              {([
                ['open', 'Open alerts', 'text-violet-300'],
                ['critical', 'Open criticals', 'text-rose-300'],
                ['accuracy', 'Accuracy %', 'text-cyan-300'],
                ['incidents', 'Active incidents', 'text-orange-300'],
                ['mttdSec', 'MTTD (s)', 'text-emerald-300'],
                ['mttrSec', 'MTTR (s)', 'text-lime-300'],
                ['pool', 'Pool size', 'text-fuchsia-300'],
                ['xp', 'XP total', 'text-amber-300'],
              ] as const).map(([key, label, tone]) => (
                <button key={key} onClick={() => setTrendSeries((cur) => { const n = new Set(cur); if (n.has(key)) n.delete(key); else n.add(key); return n.size ? n : cur })}
                  className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors',
                    trendSeries.has(key) ? cn('border-zinc-500/60 bg-zinc-800/60', tone) : 'border-zinc-800 text-zinc-600 hover:text-zinc-400')}>
                  {trendSeries.has(key) ? '● ' : '○ '}{label}
                </button>
              ))}
            </div>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metricsHistory.map((s) => ({
                  t: new Date(s.t).toLocaleTimeString([], { hour12: false, minute: '2-digit' }),
                  open: s.open,
                  critical: s.critical,
                  accuracy: s.accuracy,
                  incidents: s.incidents,
                  mttdSec: s.mttdSec ?? 0,
                  mttrSec: s.mttrSec ?? 0,
                  pool: s.pool,
                  xp: s.xp,
                }))} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradOpen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 9 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval="preserveStartEnd" minTickGap={28} />
                  <YAxis yAxisId="left" tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} width={30} />
                  <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} />
                  {trendSeries.has('open') ? <Area yAxisId="left" type="monotone" dataKey="open" name="Open alerts" stroke="#22D3EE" strokeWidth={1.5} fill="url(#gradOpen)" /> : null}
                  {trendSeries.has('critical') ? <Area yAxisId="left" type="monotone" dataKey="critical" name="Open Criticals" stroke="#F87171" strokeWidth={1.5} fill="#F87171" fillOpacity={0.05} /> : null}
                  {trendSeries.has('accuracy') ? <Area yAxisId="right" type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#22d3ee" strokeWidth={1.5} fill="#22d3ee" fillOpacity={0.04} /> : null}
                  {trendSeries.has('incidents') ? <Area yAxisId="left" type="monotone" dataKey="incidents" name="Active incidents" stroke="#fb923c" strokeWidth={1.5} fill="#fb923c" fillOpacity={0.05} /> : null}
                  {trendSeries.has('mttdSec') ? <Area yAxisId="left" type="monotone" dataKey="mttdSec" name="MTTD (s)" stroke="#34d399" strokeWidth={1.5} fill="#34d399" fillOpacity={0.04} /> : null}
                  {trendSeries.has('mttrSec') ? <Area yAxisId="left" type="monotone" dataKey="mttrSec" name="MTTR (s)" stroke="#34D399" strokeWidth={1.5} fill="#34D399" fillOpacity={0.04} /> : null}
                  {trendSeries.has('pool') ? <Area yAxisId="left" type="monotone" dataKey="pool" name="Pool size" stroke="#3B82F6" strokeWidth={1.5} fill="#3B82F6" fillOpacity={0.04} /> : null}
                  {trendSeries.has('xp') ? <Area yAxisId="left" type="monotone" dataKey="xp" name="XP total" stroke="#fbbf24" strokeWidth={1.5} fill="#fbbf24" fillOpacity={0.04} /> : null}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <EmptyState icon={<Activity className="h-7 w-7" />} title="Building the trend baseline" hint="The estate is sampled once per minute — open alerts, criticals, accuracy, incidents, MTTD/MTTR, pool and XP. The chart fills in as the shift runs (and survives restarts)." />
        )}
      </Panel>

      {/* network + attack types + analyst */}
      <div className="stagger-children grid gap-3 lg:grid-cols-3">
        <Panel title="Network throughput (live)" right={<span className="text-[10px] text-zinc-600">Mbps</span>}>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={netData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 9 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval={9} />
                <YAxis tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="in" stroke="#22D3EE" strokeWidth={1.5} fill="#22D3EE" fillOpacity={0.08} />
                <Area type="monotone" dataKey="out" stroke="#3B82F6" strokeWidth={1.5} fill="#3B82F6" fillOpacity={0.08} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* v14: top attack types */}
        <Panel title="Top attack types" right={<span className="text-[10px] text-zinc-600">session total</span>}>
          {typeData.length ? (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeData} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fill: 'var(--chart-tick-strong)', fontSize: 9 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} cursor={{ fill: 'var(--chart-cursor)' }} />
                  <Bar dataKey="count" fill="#3B82F6" radius={[0, 3, 3, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No alerts classified yet" />
          )}
        </Panel>

        <Panel title="Alerts by sensor">
          {srcData.length ? (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={srcData} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={86} tick={{ fill: 'var(--chart-tick-strong)', fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} cursor={{ fill: 'var(--chart-cursor)' }} />
                  <Bar dataKey="count" fill="#22D3EE" radius={[0, 3, 3, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="Waiting for sensor data" />
          )}
        </Panel>
      </div>

      {/* career mini */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Analyst standing" className="lg:col-span-1">
          {progress && level ? (
            <div className="flex h-40 flex-col justify-center gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-cyan-300">{level.name}</span>
                <span className="font-mono text-xs text-zinc-400">{progress.xp + labXp} XP{labXp ? <span className="text-[10px] text-cyan-400/80"> · +{labXp} school</span> : null}</span>
              </div>
              <div className="xp-shimmer h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-700"
                  style={{ width: `${level.next ? Math.min(100, ((progress.xp + labXp - level.min) / (level.next.min - level.min)) * 100) : 100}%` }}
                />
              </div>
              <div className="text-[10px] text-zinc-500">
                {level.next ? `${level.next.min - progress.xp - labXp} XP to ${level.next.name} (${level.next.role})` : 'Top rank achieved'}
              </div>
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <div className="text-zinc-500">Streak <span className="font-mono font-bold text-zinc-200">{progress.streak}</span></div>
                <div className="text-zinc-500">Best <span className="font-mono font-bold text-zinc-200">{progress.bestStreak}</span></div>
                <div className="text-zinc-500">Escalations <span className="font-mono font-bold text-zinc-200">{progress.escalations}</span></div>
                <div className="text-zinc-500">Achievements <span className="font-mono font-bold text-zinc-200">{progress.achievements.length}</span></div>
              </div>
              <Button size="sm" variant="ghost" className="press mt-1 h-7 justify-start px-2 text-xs text-zinc-400 hover:text-cyan-300" onClick={() => setView('career')}>
                <TrendingUp className="mr-1 h-3.5 w-3.5" /> View career report
              </Button>
            </div>
          ) : null}
        </Panel>

        {/* recent alerts (wide) */}
        <Panel className="lg:col-span-2" title="Recent alerts" right={<Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-zinc-500 hover:text-amber-300" onClick={() => setView('triage')}>open triage <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}>
          <ScrollArea className="max-h-72 pr-2">
            {recent.length ? (
              <div className="space-y-1">
                {recent.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setView('triage')}
                    className="press flex w-full items-center gap-2 rounded px-1.5 py-1.5 text-left transition-colors hover:bg-zinc-800/50"
                  >
                    <SeverityBadge s={a.severity} />
                    <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{a.title}</span>
                    <StatusBadge s={a.status} />
                    <span className={`shrink-0 font-mono text-[10px] ${sourceColor(a.source)}`}>{a.source}</span>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-600">{fmtClock(a.createdAt)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState title="Queue is empty" hint="Alerts stream in every few seconds at normal intensity." />
            )}
          </ScrollArea>
        </Panel>
      </div>

      {/* active incidents */}
      <Panel title="Active incidents" right={<Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-zinc-500 hover:text-amber-300" onClick={() => setView('incidents')}>incident room <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}>
        <ScrollArea className="max-h-72 pr-2">
          {activeIncidents.length ? (
            <div className="grid gap-2 md:grid-cols-2">
              {activeIncidents.slice(0, 6).map((i) => (
                <button key={i.id} onClick={() => setView('incidents')} className="card-hover w-full rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5 text-left transition-colors">
                  <div className="flex items-center gap-2">
                    <SeverityBadge s={i.severity} />
                    <span className="font-mono text-[10px] text-zinc-500">{i.id}</span>
                    <span className="ml-auto text-[10px] text-zinc-500">{timeAgo(i.createdAt)}</span>
                  </div>
                  <div className="mt-1 truncate text-xs font-medium text-zinc-200">{i.title}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-zinc-500">
                    <span className="font-semibold text-amber-300/90">{i.phases[i.phaseIdx]?.name}</span>
                    <span>· phase {i.phaseIdx + 1}/{i.phases.length}</span>
                    <span className="ml-auto">{i.phases.reduce((s, p) => s + p.steps.filter((st) => st.done).length, 0)}/{i.phases.reduce((s, p) => s + p.steps.length, 0)} steps</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title="No active incidents" hint="Escalate a Critical/High true positive to Tier 3 or CSIRT to open one." />
          )}
        </ScrollArea>
      </Panel>
    </div>
  )
}
