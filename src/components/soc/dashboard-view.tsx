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
import { KpiCard, Panel, SeverityBadge, StatusBadge, EmptyState, timeAgo, fmtDur, fmtClock, sourceColor, type KpiDelta } from './bits'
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
  AlarmClock, Hourglass, Activity, ClipboardList, BookMarked, Share2, Check, Play,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PlatformAlert } from '@/lib/soc/store'
import { SLA_MIN, ageMinutes, fmtSlaMin as fmtMin } from '@/lib/soc/sla'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import type { TrainingSelection } from '@/lib/soc/training/types'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { BriefingData, HandoverWriterData } from '@/lib/soc/ai-tasks'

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
  // v41: AI shift briefing — the queue picture, spoken by the AI shift lead,
  // grounded in the live metrics (rule-based fallback keeps it alive offline)
  const ai = useAiTask<BriefingData>('briefing')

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

  // v32: reframed as the analyst's shift briefing — a queued scenario from
  // the training programme, not an arcade banner. Same feature, enterprise
  // framing: quiet ink, no emoji, no cyan blast competing with the queue.
  return (
    <div className="glass-card card-spotlight relative overflow-hidden rounded-lg border-l-2 border-l-cyan-500/40 p-4">
      <div className="relative flex flex-wrap items-center gap-3">
        <div className="glass-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800/60">
          <ClipboardList className="h-5 w-5 text-zinc-400" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">Shift briefing — daily scenario #{spec.dayNumber}</span>
            {streak > 0 ? <span className="rounded bg-zinc-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-zinc-400">{streak}d streak</span> : null}
            {data.best > 1 ? <span className="text-[9px] text-zinc-600">best x{data.best}</span> : null}
          </div>
          <div className="mt-0.5 truncate text-sm font-semibold text-zinc-100">{spec.title}</div>
          <p className="mt-0.5 text-[10px] leading-snug text-zinc-500">{spec.level} · {modeLabel} — {spec.blurb}</p>
        </div>
        {today ? (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className={cn('font-mono text-lg font-black leading-none tabular-nums', today.pct >= 80 ? 'text-emerald-400' : today.pct >= 60 ? 'text-yellow-400' : 'text-orange-400')}>{today.pct}%</div>
              <div className="mt-0.5 text-[9px] text-zinc-600">{today.hintsUsed} hint{today.hintsUsed === 1 ? '' : 's'} · {Math.max(1, Math.round(today.durationSec / 60))} min</div>
            </div>
            <AiButton busy={ai.busy} label="AI briefing" onClick={() => void (ai.data ? ai.clear() : ai.run())} />
            <Button size="sm" variant="outline" className="press h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={() => void share()}>
              {copied ? <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="mr-1.5 h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Share'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <AiButton busy={ai.busy} label="AI briefing" onClick={() => void (ai.data ? ai.clear() : ai.run())} />
            <Button size="sm" className="press h-8 text-xs font-bold" disabled={busy} onClick={() => void startDaily()}>
              <Play className="mr-1.5 h-3.5 w-3.5" /> {busy ? 'Starting…' : 'Run scenario'}
            </Button>
          </div>
        )}
      </div>

      {/* v41: the AI shift lead's read of the live queue */}
      {(ai.data || ai.busy || ai.error) ? (
        <AiPanel
          title="AI shift briefing"
          className="mt-3 border-l-cyan-500/30 bg-zinc-950/40"
          busy={ai.busy}
          error={ai.error}
          onRetry={() => void ai.run()}
          onClose={() => ai.clear()}
          source={ai.source}
        >
          {ai.data ? (
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold leading-snug text-zinc-100">{ai.data.headline}</p>
              {ai.data.focus.length ? (
                <ul className="space-y-1">
                  {ai.data.focus.map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[12px] text-zinc-300">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" /> {f}
                    </li>
                  ))}
                </ul>
              ) : null}
              {ai.data.actions.length ? (
                <div className="space-y-1.5 border-t border-zinc-800/60 pt-2.5">
                  {ai.data.actions.map((a, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-px font-mono text-[10px] font-bold text-cyan-400">{i + 1}.</span>
                      <p className="text-[12px] leading-snug"><span className="font-semibold text-zinc-100">{a.title}</span> <span className="text-zinc-500">— {a.why}</span></p>
                    </div>
                  ))}
                </div>
              ) : null}
              {ai.data.watch ? (
                <p className="text-[11px] italic text-zinc-500">Watch: {ai.data.watch}</p>
              ) : null}
            </div>
          ) : null}
        </AiPanel>
      ) : null}
    </div>
  )
}

// SOC response-time targets live in lib/soc/sla.ts (shared with the triage
// queue rows) — re-exported here for the SlaRow math below.

interface SlaRow {
  alert: PlatformAlert
  ageMin: number
  slaMin: number
  pct: number
  breached: boolean
}

/** v32: working status → queue-owner readout (who is holding the alert) */
function ownerOf(a: PlatformAlert): { label: string; tone: string } {
  switch (a.status) {
    case 'New': return { label: 'unassigned', tone: 'text-amber-300/90' }
    case 'Investigating': return { label: 'you', tone: 'text-cyan-300' }
    case 'Classified': return { label: 'tier 2 queue', tone: 'text-zinc-400' }
    case 'Escalated': return { label: 'escalated', tone: 'text-orange-300' }
    default: return { label: '—', tone: 'text-zinc-500' }
  }
}

const RAIL: Record<string, string> = {
  Critical: 'bg-red-500',
  High: 'bg-orange-400',
  Medium: 'bg-yellow-400',
}

export function DashboardView() {
  const { alerts, metrics, metricsHistory, progress, incidents, netHistory, engine, setView, act, shift, selectAlert, selectIncident } = useSoc()
  // v47: AI handover writer — the relief-shift note drafted from the live
  // window record + queue (rule-based fallback keeps it alive offline)
  const handover = useAiTask<HandoverWriterData>('handover-writer')
  const labXp = useLabXp()
  // v25: switchable trend series — all 8 sampled metrics, toggleable
  const [trendSeries, setTrendSeries] = useState<Set<'open' | 'critical' | 'accuracy' | 'incidents' | 'mttdSec' | 'mttrSec' | 'pool' | 'xp'>>(new Set(['open', 'critical', 'accuracy']))
  // v33: trend window — 30m / 1h / 4h / everything retained (samples are 1/min)
  const [trendRange, setTrendRange] = useState<'30m' | '1h' | '4h' | 'all'>('all')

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
  // v32: priority queue — capped per severity (3× Critical, 2× High,
  // 1× Medium) so the top of the queue mirrors a real floor’s mix instead
  // of five near-identical rows, then ranked by SLA pressure.
  const slaRows = useMemo<SlaRow[]>(() => {
    const open = alerts.filter((a) => !['Resolved'].includes(a.status) && SLA_MIN[a.severity])
    const rows = open
      .map((a) => {
        const slaMin = SLA_MIN[a.severity]
        const ageMin = ageMinutes(a)
        const pct = Math.min(100, (ageMin / slaMin) * 100)
        return { alert: a, ageMin, slaMin, pct, breached: ageMin >= slaMin }
      })
    const cap: Record<string, number> = { Critical: 3, High: 2, Medium: 1 }
    const picked: SlaRow[] = []
    for (const sev of ['Critical', 'High', 'Medium']) {
      picked.push(...rows.filter((r) => r.alert.severity === sev).sort((x, y) => y.pct - x.pct).slice(0, cap[sev]))
    }
    return picked.sort((x, y) => y.pct - x.pct)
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

  // ---- v32: KPI telemetry — sparklines + movement vs the ~5-min-ago sample.
  // The 1/min server samples are the source of truth; with fewer than two
  // samples the deltas stay hidden instead of showing fake movement.
  const hist = metricsHistory
  // v33: windowed view of the same samples (1/min → plain tail slice)
  const trendWindow = useMemo(() => {
    const n = trendRange === '30m' ? 30 : trendRange === '1h' ? 60 : trendRange === '4h' ? 240 : Infinity
    return metricsHistory.slice(-n)
  }, [metricsHistory, trendRange])
  const winMin = Math.min(5, Math.max(1, hist.length - 1))
  const sparkOf = (key: 'open' | 'critical' | 'accuracy' | 'incidents'): number[] =>
    hist.slice(-20).map((s) => s[key] as number)
  const deltaOf = (key: 'open' | 'critical' | 'accuracy' | 'incidents', goodWhenUp: boolean): KpiDelta | undefined => {
    if (hist.length < 2) return undefined
    const last = hist[hist.length - 1][key] as number
    const base = hist[Math.max(0, hist.length - 6)][key] as number
    const diff = last - base
    if (diff === 0) return { text: `0 / ${winMin}m`, dir: 'flat' }
    return {
      text: `${diff > 0 ? '+' : '−'}${Math.abs(diff)} / ${winMin}m`,
      dir: diff > 0 ? 'up' : 'down',
      good: goodWhenUp ? diff > 0 : diff < 0,
    }
  }
  const mttdSpark = hist.slice(-20).map((s) => s.mttdSec).filter((v): v is number => v != null)

  return (
    <div className="space-y-4">
      {/* header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Command Center</h1>
          <p className="flex items-center gap-1.5 text-xs text-zinc-500">
            <span
              aria-hidden
              className={cn('h-1.5 w-1.5 rounded-full', engine.connected ? 'animate-pulse-soft bg-emerald-400' : 'bg-red-400')}
            />
            SOC environment online · engine intensity <span className="font-semibold text-amber-300">{engine.intensityLabel}</span>
            {shift?.active ? <span className="ml-1 text-emerald-400">● ON SHIFT</span> : <span className="ml-1 text-zinc-500">○ off shift</span>}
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

      {/* KPI row — v32: each tile carries its own trend line, a movement
          pill vs the ~5-min-ago sample and an explicit target, so the row
          answers “what is happening / what is getting worse” at a glance. */}
      <div className="stagger-children grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Critical open"
          value={critical}
          tone="text-red-400"
          sub={critical ? 'act now — top of queue' : 'none open — floor quiet'}
          icon={<Flame className="h-4 w-4 text-red-500/50" />}
          spark={sparkOf('critical')}
          sparkColor="#f87171"
          delta={deltaOf('critical', false)}
          target="triage < 30m"
        />
        <KpiCard
          label="High open"
          value={high}
          tone="text-orange-400"
          sub={high ? 'investigate < 4h' : 'none open'}
          target="SLA 4h"
        />
        <KpiCard
          label="Open alerts"
          value={metrics?.openAlerts ?? 0}
          sub={`${alerts.length} total seen`}
          icon={<Radar className="h-4 w-4 text-zinc-600" />}
          spark={sparkOf('open')}
          sparkColor="#818cf8"
          delta={deltaOf('open', false)}
          target="live backlog"
        />
        <KpiCard
          label="Active incidents"
          value={metrics?.activeIncidents ?? 0}
          tone={metrics?.activeIncidents ? 'text-orange-300' : undefined}
          sub={metrics?.activeIncidents ? `${progress?.incidentsClosed ?? 0} closed` : 'none open — floor quiet'}
          spark={sparkOf('incidents')}
          sparkColor="#fb923c"
          delta={deltaOf('incidents', false)}
        />
        <KpiCard
          label="MTTD"
          value={fmtDur(metrics?.mttdSec ?? null)}
          sub={metrics?.mttdSec == null ? 'awaiting first detect→classify' : 'detect→classify'}
          icon={<Timer className="h-4 w-4 text-zinc-600" />}
          spark={mttdSpark.length > 1 ? mttdSpark : undefined}
          sparkColor="#34d399"
          target="target < 10m"
        />
        <KpiCard
          label="Accuracy"
          value={`${metrics?.accuracy ?? 0}%`}
          tone={(metrics?.accuracy ?? 0) >= 80 ? 'text-emerald-400' : 'text-yellow-400'}
          sub={`${progress?.correctTriages ?? 0}/${progress?.totalTriages ?? 0} correct`}
          icon={<Target className="h-4 w-4 text-zinc-600" />}
          spark={sparkOf('accuracy')}
          sparkColor="#34d399"
          delta={deltaOf('accuracy', true)}
          target="keep ≥ 80%"
        />
      </div>

      {/* v32: priority investigation queue — a dense operational table
          (severity rail · detection · asset · owner · age · SLA countdown),
          not a stack of look-alike progress bars. Rows deep-link to triage. */}
      <Panel
        title={
          <span className="flex items-center gap-2">
            <AlarmClock className="h-4 w-4 text-amber-400" /> Priority investigation queue
            <span className="hidden text-[10px] font-normal text-zinc-500 sm:inline">time-to-triage targets — Critical 30 min · High 4 h · Medium 24 h</span>
          </span>
        }
        right={slaBreaches ? <span className="rounded bg-red-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-red-300">{slaBreaches} breached</span> : <span className="text-[10px] text-emerald-400">all within SLA</span>}
      >
        {slaRows.length ? (
          <div>
            {/* column header */}
            <div className="grid grid-cols-[84px_1fr_128px] items-center gap-x-3 border-b border-zinc-800/80 px-3 pb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600 md:grid-cols-[86px_1fr_110px_96px_150px]">
              <span>Severity</span>
              <span>Detection</span>
              <span className="text-right md:hidden">SLA</span>
              <span className="hidden md:block">Asset</span>
              <span className="hidden md:block">Owner</span>
              <span className="hidden text-right md:block">Age · SLA</span>
            </div>
            {slaRows.map((r) => {
              const owner = ownerOf(r.alert)
              return (
                <button
                  key={r.alert.id}
                  onClick={() => { selectAlert(r.alert.id); setView('triage') }}
                  title={`Open ${r.alert.id} in the triage workspace`}
                  className="group relative grid w-full grid-cols-[84px_1fr_128px] items-center gap-x-3 border-b border-zinc-800/40 px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-zinc-800/30 md:grid-cols-[86px_1fr_110px_96px_150px]"
                >
                  {/* severity rail */}
                  <span aria-hidden className={cn('absolute inset-y-0 left-0 w-0.5', RAIL[r.alert.severity] ?? 'bg-zinc-600')} />
                  <span><SeverityBadge s={r.alert.severity} /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium text-zinc-200">{r.alert.title}</span>
                    {/* mobile: asset/sensor ride along under the detection name */}
                    <span className="block truncate font-mono text-[10px] text-zinc-600 md:hidden">{r.alert.hostname} · {r.alert.source}</span>
                  </span>
                  {/* mobile SLA cell (compact) */}
                  <span className="flex items-center justify-end gap-1.5 md:hidden">
                    <span className="font-mono text-[10px] tabular-nums text-zinc-500">{fmtMin(r.ageMin)}</span>
                    {r.breached ? (
                      <span className="rounded bg-red-500/15 px-1 py-0.5 font-mono text-[9px] font-bold text-red-400">BRCH</span>
                    ) : (
                      <span className={cn('rounded px-1 py-0.5 font-mono text-[9px] font-bold tabular-nums', r.pct > 60 ? 'bg-orange-500/10 text-orange-300' : 'bg-emerald-500/10 text-emerald-400')}>
                        {fmtMin(r.slaMin - r.ageMin)}
                      </span>
                    )}
                  </span>
                  {/* desktop columns */}
                  <span className="hidden truncate font-mono text-[11px] text-zinc-400 md:block">{r.alert.hostname}</span>
                  <span className={cn('hidden text-[11px] font-medium md:block', owner.tone)}>{owner.label}</span>
                  <span className="hidden items-center justify-end gap-2 md:flex">
                    <span className="font-mono text-[10px] tabular-nums text-zinc-500">{fmtMin(r.ageMin)}</span>
                    {r.breached ? (
                      <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-red-400">BREACHED +{fmtMin(r.ageMin - r.slaMin)}</span>
                    ) : (
                      <span className={cn('rounded px-1.5 py-0.5 font-mono text-[9px] font-bold tabular-nums', r.pct > 60 ? 'bg-orange-500/10 text-orange-300' : 'bg-emerald-500/10 text-emerald-400')}>
                        {fmtMin(r.slaMin - r.ageMin)} left
                      </span>
                    )}
                    <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-zinc-800 lg:block">
                      <span
                        className={cn('block h-full rounded-full', r.breached ? 'bg-red-500' : r.pct > 60 ? 'bg-orange-400' : 'bg-emerald-400')}
                        style={{ width: `${r.pct}%` }}
                      />
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-cyan-300 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </span>
                </button>
              )
            })}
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
                    <stop offset="0%" stopColor="#4D9FFF" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#4D9FFF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval={4} />
                <YAxis tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} labelStyle={{ color: 'var(--chart-tick-strong)' }} />
                <Area type="monotone" dataKey="alerts" stroke="#4D9FFF" strokeWidth={1.5} fill="url(#gAlerts)" />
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

      {/* v32: shift briefing (the daily scenario, de-gamified) — training
          sits below the operational story, where it belongs on a SOC floor */}
      <DailyChallengeCard setView={setView} />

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
        <div className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <Activity className="h-5 w-5 shrink-0 text-teal-400" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-zinc-400">Oldest open alert</div>
            <button
              onClick={() => { if (queueHealth.oldest) { selectAlert(queueHealth.oldest.id); setView('triage') } }}
              disabled={!queueHealth.oldest}
              className="block w-full truncate text-left text-xs font-semibold text-zinc-200 transition-colors hover:text-cyan-300 disabled:hover:text-zinc-200"
              title={queueHealth.oldest ? `Open ${queueHealth.oldest.id} in the triage workspace` : undefined}
            >
              {queueHealth.oldest ? queueHealth.oldest.title : '—'}
            </button>
            <div className="text-[10px] text-zinc-600">{queueHealth.oldest ? `${timeAgo(queueHealth.oldest.createdAt)} · ${queueHealth.oldest.severity}` : 'queue is clear'}</div>
          </div>
        </div>
        {/* v14: shift handover summary — v47: AI handover draft */}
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
                <div className="text-[10px] text-zinc-600">triage auto-arms the shift window — work logs into the handover report</div>
              </>
            )}
            <AiButton
              className="mt-1.5 h-7 px-2 text-[10px]"
              busy={handover.busy}
              label="AI handover draft"
              onClick={() => void (handover.data ? handover.clear() : handover.run())}
            />
          </div>
        </div>
        {/* v26: Intel Drop — deterministic daily glossary term, a learning hook that refreshes every day.
            v33: standard flat card + a left accent stripe — no gradient panel competing with operations. */}
        <div className="card-hover flex items-start gap-3 rounded-lg border border-zinc-800 border-l-2 border-l-cyan-500/40 bg-zinc-900/60 p-4">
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

      {/* v47: the AI handover note — full width below the strip so the
          relief-shift paragraph gets the room the compact card cannot give */}
      {(handover.data || handover.busy || handover.error) ? (
        <AiPanel
          title="AI handover draft — for the next window"
          busy={handover.busy}
          error={handover.error}
          onRetry={() => void handover.run()}
          onClose={() => handover.clear()}
          source={handover.source}
        >
          {handover.data ? (
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold leading-snug text-zinc-100">{handover.data.headline}</p>
              <p className="text-[12.5px] leading-relaxed text-zinc-300">{handover.data.note}</p>
              {handover.data.carryover.length ? (
                <div className="space-y-1.5 border-t border-zinc-800/60 pt-2.5">
                  <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-300">Carryover</div>
                  {handover.data.carryover.map((c, i) => (
                    <p key={i} className="flex items-start gap-1.5 text-[12px] leading-snug text-zinc-300">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" /> {c}
                    </p>
                  ))}
                </div>
              ) : null}
              {handover.data.risks.length ? (
                <p className="text-[11px] italic text-amber-300/80">Watch: {handover.data.risks.join(' · ')}</p>
              ) : null}
            </div>
          ) : null}
        </AiPanel>
      ) : null}

      {/* v17 — metrics over time (server-sampled every 60s, survives restarts).
          v25: the full 8-series sample set is switchable — MTTD/MTTR/pool/XP
          were sampled and persisted but never rendered. */}
      <Panel
        title="Estate trends — metrics over time"
        right={(
          <div className="flex items-center gap-2">
            {/* v33: time-range picker — the samples are 1/min, so windows are plain slices */}
            <div className="flex items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-900/70 p-0.5" role="group" aria-label="Trend window">
              {(['30m', '1h', '4h'] as const).map((label) => (
                <button
                  key={label}
                  onClick={() => setTrendRange(label)}
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors',
                    trendRange === label ? 'bg-cyan-500/20 text-cyan-200' : 'text-zinc-500 hover:text-zinc-300',
                  )}
                >
                  {label}
                </button>
              ))}
              <button
                onClick={() => setTrendRange('all')}
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors',
                  trendRange === 'all' ? 'bg-cyan-500/20 text-cyan-200' : 'text-zinc-500 hover:text-zinc-300',
                )}
              >
                ALL
              </button>
            </div>
            <span className="hidden text-[10px] text-zinc-600 sm:inline">
              {metricsHistory.length > 1
                ? `${trendWindow.length} samples · 1/min · since ${new Date(trendWindow[0].t).toLocaleTimeString([], { hour12: false })}`
                : 'sampling every 60s — first samples forming'}
            </span>
          </div>
        )}
      >
        {trendWindow.length > 1 ? (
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
                <AreaChart data={trendWindow.map((s) => ({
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
                      <stop offset="0%" stopColor="#4D9FFF" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#4D9FFF" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 9 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval="preserveStartEnd" minTickGap={28} />
                  <YAxis yAxisId="left" tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} width={30} />
                  <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} />
                  {trendSeries.has('open') ? <Area yAxisId="left" type="monotone" dataKey="open" name="Open alerts" stroke="#4D9FFF" strokeWidth={1.5} fill="url(#gradOpen)" /> : null}
                  {trendSeries.has('critical') ? <Area yAxisId="left" type="monotone" dataKey="critical" name="Open Criticals" stroke="#F87171" strokeWidth={1.5} fill="#F87171" fillOpacity={0.05} /> : null}
                  {trendSeries.has('accuracy') ? <Area yAxisId="right" type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#4D9FFF" strokeWidth={1.5} fill="#4D9FFF" fillOpacity={0.04} /> : null}
                  {trendSeries.has('incidents') ? <Area yAxisId="left" type="monotone" dataKey="incidents" name="Active incidents" stroke="#fb923c" strokeWidth={1.5} fill="#fb923c" fillOpacity={0.05} /> : null}
                  {trendSeries.has('mttdSec') ? <Area yAxisId="left" type="monotone" dataKey="mttdSec" name="MTTD (s)" stroke="#34d399" strokeWidth={1.5} fill="#34d399" fillOpacity={0.04} /> : null}
                  {trendSeries.has('mttrSec') ? <Area yAxisId="left" type="monotone" dataKey="mttrSec" name="MTTR (s)" stroke="#34D399" strokeWidth={1.5} fill="#34D399" fillOpacity={0.04} /> : null}
                  {trendSeries.has('pool') ? <Area yAxisId="left" type="monotone" dataKey="pool" name="Pool size" stroke="#8A7CF6" strokeWidth={1.5} fill="#8A7CF6" fillOpacity={0.04} /> : null}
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
                <Area type="monotone" dataKey="in" stroke="#4D9FFF" strokeWidth={1.5} fill="#4D9FFF" fillOpacity={0.08} />
                <Area type="monotone" dataKey="out" stroke="#8A7CF6" strokeWidth={1.5} fill="#8A7CF6" fillOpacity={0.08} />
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
                  <Bar dataKey="count" fill="#8A7CF6" radius={[0, 3, 3, 0]} barSize={12} />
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
                  <Bar dataKey="count" fill="#4D9FFF" radius={[0, 3, 3, 0]} barSize={12} />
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
                  className="h-full rounded-full bg-cyan-500 transition-all duration-700"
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
                    onClick={() => { selectAlert(a.id); setView('triage') }}
                    title={`Open ${a.id} in the triage workspace`}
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
              <EmptyState title="Queue is empty" hint="Alerts stream in every few seconds at advance intensity." />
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
                <button key={i.id} onClick={() => { selectIncident(i.id); setView('incidents') }} title={`Open incident room for ${i.id}`} className="card-hover w-full rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5 text-left transition-colors">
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
