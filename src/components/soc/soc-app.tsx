'use client'

// ============================================================
// SOC Simulator — application shell
// ============================================================

import { useEffect, useState } from 'react'
import { useSoc, type SocView } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { levelFor } from '@/lib/soc/academy'
import {
  LayoutDashboard, Radar, Flame, Activity, Crosshair, Bug, BookOpen,
  Terminal, GraduationCap, TrendingUp, Shield, Play, Square, Wifi, WifiOff, Dumbbell, ScanSearch,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtDur } from './bits'
import { NotifBell } from './notif-bell'
import { DashboardView } from './dashboard-view'
import { TriageView } from './triage-view'
import { IncidentsView } from './incidents-view'
import { NetworkView } from './network-view'
import { IntelView } from './intel-view'
import { VulnsView } from './vulns-view'
import { PlaybooksView } from './playbooks-view'
import { TerminalView } from './terminal-view'
import { AcademyView } from './academy-view'
import { CareerView } from './career-view'
import { TrainingView } from './training-view'
import { DetectionsView } from './detections-view'

const NAV: Array<{ id: SocView; label: string; icon: typeof LayoutDashboard; group: string }> = [
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard, group: 'Operations' },
  { id: 'triage', label: 'Alert Triage', icon: Radar, group: 'Operations' },
  { id: 'incidents', label: 'Incidents', icon: Flame, group: 'Operations' },
  { id: 'network', label: 'Network Monitor', icon: Activity, group: 'Operations' },
  { id: 'intel', label: 'Threat Intel', icon: Crosshair, group: 'Intelligence' },
  { id: 'detections', label: 'IOA Detections', icon: ScanSearch, group: 'Intelligence' },
  { id: 'vulns', label: 'Vulnerabilities', icon: Bug, group: 'Intelligence' },
  { id: 'playbooks', label: 'Playbooks', icon: BookOpen, group: 'Process' },
  { id: 'terminal', label: 'SIEM Terminal', icon: Terminal, group: 'Process' },
  { id: 'training', label: 'Training Lab', icon: Dumbbell, group: 'Learn' },
  { id: 'academy', label: 'Academy', icon: GraduationCap, group: 'Learn' },
  { id: 'career', label: 'Career Progress', icon: TrendingUp, group: 'Learn' },
]

function Clock() {
  const [now, setNow] = useState<string>('')
  useEffect(() => {
    const f = () => setNow(new Date().toLocaleTimeString([], { hour12: false }))
    f()
    const t = setInterval(f, 1000)
    return () => clearInterval(t)
  }, [])
  return <span className="font-mono text-xs tabular-nums text-zinc-400">{now}</span>
}

function TopStat({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="hidden items-center gap-1.5 md:flex">
      <span className="text-[10px] uppercase tracking-wider text-zinc-600">{label}</span>
      <span className={cn('font-mono text-xs font-bold tabular-nums', tone ?? 'text-zinc-200')}>{value}</span>
    </div>
  )
}

export function SocApp() {
  const {
    ready, view, setView, init, refresh, metrics, progress, shift, engine,
    act, setIntensity, alerts,
  } = useSoc()

  useEffect(() => {
    init()
  }, [init])

  const level = progress ? levelFor(progress.xp) : null
  const newCount = alerts.filter((a) => a.status === 'New').length

  const groups = Array.from(new Set(NAV.map((n) => n.group)))

  return (
    <div className="dark relative flex h-screen flex-col overflow-hidden bg-transparent font-sans text-zinc-100">
      {/* Zero-popup build: no Toaster, no modals on load — the bell above is the only event outlet */}

      {/* ---------- Top bar ---------- */}
      <header className="glass z-10 flex h-14 shrink-0 items-center gap-3 border-b px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-violet-500 shadow-[0_0_18px_rgba(34,211,238,0.4)]">
            <Shield className="h-4 w-4 text-[#060a14]" aria-hidden />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-black tracking-wide text-zinc-100">CyberRange <span className="text-neon-gradient">SOC</span></div>
            <div className="hidden text-[9px] font-semibold uppercase tracking-[0.2em] text-zinc-500 sm:block">Analyst Training Platform</div>
          </div>
        </div>

        <div className="mx-1 hidden h-6 w-px bg-zinc-800 md:block" />

        {/* Engine status */}
        <div className="hidden items-center gap-1.5 md:flex" title={engine.connected ? 'Detection engine connected' : 'Detection engine offline — retrying'}>
          {engine.connected ? <Wifi className="h-3.5 w-3.5 text-emerald-400 animate-pulse-soft" /> : <WifiOff className="h-3.5 w-3.5 text-red-400" />}
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider', engine.connected ? 'text-emerald-400' : 'text-red-400')}>
            {engine.connected ? 'Engine Live' : 'Offline'}
          </span>
        </div>

        {/* Intensity — segmented control (no SSR-sensitive Radix Select in the shell) */}
        <div className="hidden items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-900/70 p-0.5 md:flex" role="group" aria-label="Engine intensity">
          {(engine.intensities.length
            ? engine.intensities
            : [{ key: 'normal', label: 'Normal', desc: '' }]
          ).map((i) => (
            <button
              key={i.key}
              onClick={() => setIntensity(i.key)}
              title={i.desc || `Intensity: ${i.label}`}
              className={cn(
                'rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors',
                engine.intensity === i.key
                  ? 'bg-gradient-to-r from-cyan-500 to-violet-500 text-white shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                  : 'text-zinc-500 hover:text-zinc-200',
              )}
            >
              {i.label}
            </button>
          ))}
        </div>

        <div className="flex-1" />

        <TopStat label="New" value={newCount} tone="text-rose-400" />
        <TopStat label="Open" value={metrics?.openAlerts ?? 0} tone="text-cyan-300" />
        <TopStat label="Inc" value={metrics?.activeIncidents ?? 0} tone="text-orange-400" />
        <TopStat label="MTTD" value={fmtDur(metrics?.mttdSec ?? null)} />
        <TopStat label="Acc" value={`${metrics?.accuracy ?? 0}%`} tone={(metrics?.accuracy ?? 0) >= 80 ? 'text-emerald-400' : 'text-yellow-400'} />

        {level ? (
          <div
            className="hidden items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 shadow-[0_0_16px_rgba(34,211,238,0.12)] sm:flex"
            title={level.next ? `Next rank at ${level.next.min} XP` : 'Top rank reached'}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">{level.name}</span>
            <span className="font-mono text-xs font-bold tabular-nums text-zinc-100">{progress!.xp} XP</span>
            <div className="h-1 w-16 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                style={{ width: `${level.next ? Math.min(100, Math.max(4, ((progress!.xp - level.min) / (level.next.min - level.min)) * 100)) : 100}%` }}
              />
            </div>
          </div>
        ) : null}

        <NotifBell />

        <Button
          size="sm"
          variant={shift?.active ? 'destructive' : 'default'}
          className={cn('h-7 gap-1.5 text-xs font-black shadow-[0_0_18px_rgba(34,211,238,0.3)]', !shift?.active && 'bg-gradient-to-r from-cyan-500 to-violet-500 text-white hover:from-cyan-400 hover:to-violet-400')}
          onClick={() => void act({ type: 'shift', action: shift?.active ? 'end' : 'start' })}
        >
          {shift?.active ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {shift?.active ? 'END SHIFT' : 'START SHIFT'}
        </Button>

        <Clock />
      </header>

      {/* ---------- Mobile nav strip ---------- */}
      <nav className="glass z-10 flex shrink-0 gap-1 overflow-x-auto border-b px-2 py-1.5 lg:hidden" aria-label="Sections">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            className={cn(
              'flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
              view === n.id
                ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/15 text-cyan-200 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.3)]'
                : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200',
            )}
          >
            <n.icon className="h-3.5 w-3.5" aria-hidden />
            {n.label}
            {n.id === 'triage' && newCount > 0 ? (
              <span className="rounded-full bg-rose-500 px-1.5 text-[9px] font-bold text-white">{newCount}</span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="z-10 flex min-h-0 flex-1">
        {/* ---------- Desktop sidebar ---------- */}
        <aside className="glass hidden w-52 shrink-0 flex-col overflow-y-auto border-r py-3 lg:flex" aria-label="Navigation">
          {groups.map((grp) => (
            <div key={grp} className="mb-1">
              <div className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">{grp}</div>
              {NAV.filter((n) => n.group === grp).map((n) => (
                <button
                  key={n.id}
                  onClick={() => setView(n.id)}
                  className={cn(
                    'flex w-full items-center gap-2.5 border-l-2 px-4 py-2 text-left text-[13px] font-medium transition-all',
                    view === n.id
                      ? 'border-cyan-400 bg-gradient-to-r from-cyan-500/15 to-violet-500/5 text-cyan-200 shadow-[inset_2px_0_12px_-6px_rgba(34,211,238,0.5)]'
                      : 'border-transparent text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200',
                  )}
                >
                  <n.icon className={cn('h-4 w-4 shrink-0', view === n.id && 'text-cyan-300')} aria-hidden />
                  <span className="flex-1">{n.label}</span>
                  {n.id === 'triage' && newCount > 0 ? (
                    <span className="rounded-full bg-rose-500 px-1.5 py-px text-[9px] font-bold leading-tight text-white">{newCount}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ))}

          <div className="mt-auto px-4 pt-4">
            <div className="rounded-md border border-zinc-800/80 bg-zinc-900/50 p-2.5 text-[10px] leading-relaxed text-zinc-500">
              <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-zinc-600">Detection Engine</div>
              <div>generated <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts</div>
              <div>uptime <span className="font-mono text-cyan-300/90">{fmtDur(engine.uptimeSec)}</span></div>
              <div>clients <span className="font-mono text-cyan-300/90">{engine.clients}</span></div>
            </div>
          </div>
        </aside>

        {/* ---------- Main content ---------- */}
        <main className="min-w-0 flex-1 overflow-y-auto" role="main">
          {!ready ? (
            <div className="flex h-full items-center justify-center">
              <div className="flex flex-col items-center gap-3 text-zinc-500">
                <Shield className="h-10 w-10 animate-pulse-soft text-cyan-400/70" />
                <div className="text-sm">Connecting to the SOC platform…</div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
              {view === 'dashboard' ? <DashboardView /> : null}
              {view === 'triage' ? <TriageView /> : null}
              {view === 'incidents' ? <IncidentsView /> : null}
              {view === 'network' ? <NetworkView /> : null}
              {view === 'intel' ? <IntelView /> : null}
              {view === 'detections' ? <DetectionsView /> : null}
              {view === 'vulns' ? <VulnsView /> : null}
              {view === 'playbooks' ? <PlaybooksView /> : null}
              {view === 'terminal' ? <TerminalView /> : null}
              {view === 'academy' ? <AcademyView /> : null}
              {view === 'career' ? <CareerView /> : null}
              {view === 'training' ? <TrainingView /> : null}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
