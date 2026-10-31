'use client'

// ============================================================
// SOC Simulator — Command Center (dashboard)
// ============================================================

import { useMemo } from 'react'
import { useSoc } from '@/store/soc-client'
import { KpiCard, Panel, SeverityBadge, StatusBadge, EmptyState, timeAgo, fmtDur, fmtClock, sourceColor } from './bits'
import { levelFor } from '@/lib/soc/academy'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts'
import {
  Flame, Radar, Timer, Target, TrendingUp, ChevronRight, Zap, ShieldCheck,
} from 'lucide-react'

const SEV_COLORS: Record<string, string> = {
  Critical: '#f87171', High: '#fb923c', Medium: '#facc15', Low: '#34d399', Info: '#2dd4bf',
}

export function DashboardView() {
  const { alerts, metrics, progress, incidents, netHistory, engine, setView, act, shift } = useSoc()

  const sevData = useMemo(() => {
    const by = metrics?.bySeverity ?? {}
    return ['Critical', 'High', 'Medium', 'Low', 'Info'].filter((s) => by[s]).map((s) => ({ name: s, value: by[s] }))
  }, [metrics])

  const srcData = useMemo(() => {
    const by = metrics?.bySource ?? {}
    return Object.entries(by).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8)
  }, [metrics])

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

  const level = progress ? levelFor(progress.xp) : null
  const recent = alerts.slice(0, 12)
  const activeIncidents = incidents.filter((i) => i.status !== 'Closed')
  const critical = alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length
  const high = alerts.filter((a) => a.severity === 'High' && a.status !== 'Resolved').length

  const netData = netHistory.slice(-60).map((n) => ({
    t: new Date(n.t).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
    in: n.inMbps, out: n.outMbps,
  }))

  return (
    <div className="space-y-4">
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
          <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-amber-500/50 hover:text-amber-300" onClick={() => setView('triage')}>
            <Radar className="mr-1.5 h-3.5 w-3.5" /> Go triage
          </Button>
          <Button size="sm" variant="outline" className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-amber-500/50 hover:text-amber-300" onClick={() => void act({ type: 'shift', action: shift?.active ? 'end' : 'start' })}>
            <Zap className="mr-1.5 h-3.5 w-3.5" /> {shift?.active ? 'End shift' : 'Start shift'}
          </Button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Critical open" value={critical} tone="text-red-400" sub="act now" icon={<Flame className="h-4 w-4 text-red-500/50" />} />
        <KpiCard label="High open" value={high} tone="text-orange-400" sub="investigate < 1h" />
        <KpiCard label="Open alerts" value={metrics?.openAlerts ?? 0} sub={`${alerts.length} total seen`} icon={<Radar className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="Active incidents" value={metrics?.activeIncidents ?? 0} tone="text-orange-300" sub={`${progress?.incidentsClosed ?? 0} closed`} />
        <KpiCard label="MTTD" value={fmtDur(metrics?.mttdSec ?? null)} sub="detect→classify" icon={<Timer className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="Accuracy" value={`${metrics?.accuracy ?? 0}%`} tone={(metrics?.accuracy ?? 0) >= 80 ? 'text-emerald-400' : 'text-yellow-400'} sub={`${progress?.correctTriages ?? 0}/${progress?.totalTriages ?? 0} correct`} icon={<Target className="h-4 w-4 text-zinc-600" />} />
      </div>

      {/* charts row */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Alert stream (last 5 min)" className="lg:col-span-2">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gAlerts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#27272a" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: '#71717a', fontSize: 10 }} tickLine={false} axisLine={{ stroke: '#27272a' }} interval={4} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #27272a', borderRadius: 8, fontSize: 12 }} labelStyle={{ color: '#a1a1aa' }} />
                <Area type="monotone" dataKey="alerts" stroke="#fbbf24" strokeWidth={1.5} fill="url(#gAlerts)" />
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
                  <Tooltip contentStyle={{ background: '#111827', border: '1px solid #27272a', borderRadius: 8, fontSize: 12 }} />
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

      {/* network + sources */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Network throughput (live)" right={<span className="text-[10px] text-zinc-600">Mbps</span>}>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={netData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#27272a" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: '#71717a', fontSize: 9 }} tickLine={false} axisLine={{ stroke: '#27272a' }} interval={9} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #27272a', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="in" stroke="#2dd4bf" strokeWidth={1.5} fill="#2dd4bf" fillOpacity={0.08} />
                <Area type="monotone" dataKey="out" stroke="#fbbf24" strokeWidth={1.5} fill="#fbbf24" fillOpacity={0.08} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Alerts by sensor">
          {srcData.length ? (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={srcData} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={86} tick={{ fill: '#a1a1aa', fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#111827', border: '1px solid #27272a', borderRadius: 8, fontSize: 12 }} cursor={{ fill: '#ffffff08' }} />
                  <Bar dataKey="count" fill="#fbbf24" radius={[0, 3, 3, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="Waiting for sensor data" />
          )}
        </Panel>

        {/* career mini */}
        <Panel title="Analyst standing">
          {progress && level ? (
            <div className="flex h-40 flex-col justify-center gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-amber-300">{level.name}</span>
                <span className="font-mono text-xs text-zinc-400">{progress.xp} XP</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-300 transition-all"
                  style={{ width: `${level.next ? Math.min(100, ((progress.xp - level.min) / (level.next.min - level.min)) * 100) : 100}%` }}
                />
              </div>
              <div className="text-[10px] text-zinc-500">
                {level.next ? `${level.next.min - progress.xp} XP to ${level.next.name} (${level.next.role})` : 'Top rank achieved'}
              </div>
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <div className="text-zinc-500">Streak <span className="font-mono font-bold text-zinc-200">{progress.streak}</span></div>
                <div className="text-zinc-500">Best <span className="font-mono font-bold text-zinc-200">{progress.bestStreak}</span></div>
                <div className="text-zinc-500">Escalations <span className="font-mono font-bold text-zinc-200">{progress.escalations}</span></div>
                <div className="text-zinc-500">Achievements <span className="font-mono font-bold text-zinc-200">{progress.achievements.length}</span></div>
              </div>
              <Button size="sm" variant="ghost" className="mt-1 h-7 justify-start px-2 text-xs text-zinc-400 hover:text-amber-300" onClick={() => setView('career')}>
                <TrendingUp className="mr-1 h-3.5 w-3.5" /> View career report
              </Button>
            </div>
          ) : null}
        </Panel>
      </div>

      {/* recent alerts + incidents */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Recent alerts" right={<Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-zinc-500 hover:text-amber-300" onClick={() => setView('triage')}>open triage <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}>
          <ScrollArea className="max-h-72 pr-2">
            {recent.length ? (
              <div className="space-y-1">
                {recent.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setView('triage')}
                    className="flex w-full items-center gap-2 rounded px-1.5 py-1.5 text-left transition-colors hover:bg-zinc-800/50"
                  >
                    <SeverityBadge s={a.severity} />
                    <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{a.title}</span>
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

        <Panel title="Active incidents" right={<Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-zinc-500 hover:text-amber-300" onClick={() => setView('incidents')}>incident room <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}>
          <ScrollArea className="max-h-72 pr-2">
            {activeIncidents.length ? (
              <div className="space-y-2">
                {activeIncidents.slice(0, 6).map((i) => (
                  <button key={i.id} onClick={() => setView('incidents')} className="w-full rounded-md border border-zinc-800 bg-zinc-900/60 p-2.5 text-left transition-colors hover:border-orange-500/40">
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
    </div>
  )
}
