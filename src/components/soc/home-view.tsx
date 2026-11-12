'use client'

// ============================================================
// CyberRange SOC — v37 Home view
// The platform previously booted straight into the Command
// Center — a console-first decision that left first-time
// analysts without a real entry point (no landing surface, no
// orientation, the ops floor hit you immediately). Home is the
// standard landing screen now: who you are, what is live on the
// floor, where to start, and how to reach every workspace.
// Data comes straight from the zustand store — same live
// engine the rest of the console runs on, no extra polling.
// ============================================================

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel } from './bits'
import { useSoc, type SocView } from '@/store/soc-client'
import { levelFor } from '@/lib/soc/academy'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { HomeGuideData } from '@/lib/soc/ai-tasks'
import { RangeMark } from './logo'
import { startOnboardingTour, TOUR_DONE_KEY } from './onboarding-tour'
import { useLabXp } from './use-lab-xp'
import { cn } from '@/lib/utils'
import {
  Radar, Flame, Archive, Activity, Crosshair, Target, BookOpen, ScanSearch, Bug,
  Terminal, FileText, Dumbbell, GraduationCap, Mic, TrendingUp, Compass, Zap,
  ChevronRight, Shield, Check, Play, LayoutDashboard, CircleDashed, ArrowRight, Sparkles,
} from 'lucide-react'

/* ---------------- quick launch — every workspace, one line each ---------------- */

const QUICK_GROUPS: Array<{
  group: string
  items: Array<{ view: SocView; label: string; desc: string; icon: typeof Radar }>
}> = [
  {
    group: 'Operations',
    items: [
      { view: 'dashboard', label: 'Command Center', desc: 'Live operational picture — KPIs, SLA queue, severity mix', icon: LayoutDashboard },
      { view: 'triage', label: 'Alert Triage', desc: 'Work the alert queue — classify, evidence, escalate', icon: Radar },
      { view: 'incidents', label: 'Incidents', desc: 'Run incidents through the NIST lifecycle', icon: Flame },
      { view: 'coldcase', label: 'Cold Cases', desc: 'Reopen and re-examine the archived case files', icon: Archive },
      { view: 'network', label: 'Network Monitor', desc: 'Throughput, anomalies and live traffic health', icon: Activity },
    ],
  },
  {
    group: 'Intelligence',
    items: [
      { view: 'intel', label: 'Threat Intel', desc: 'IOC lookups, threat radar, campaigns, ATT&CK matrix', icon: Crosshair },
      { view: 'hunt', label: 'Threat Hunt', desc: 'Hypothesis-driven hunting against the live estate', icon: Target },
      { view: 'mail', label: 'Mail & Malware', desc: 'Phishing mailbox and malware analysis workbench', icon: BookOpen },
      { view: 'detections', label: 'IOA Detections', desc: 'Detection rules and the detection ↔ hunt loop', icon: ScanSearch },
      { view: 'vulns', label: 'Vulnerabilities', desc: 'Scans, assignments and risk-accept decisions', icon: Bug },
    ],
  },
  {
    group: 'Process',
    items: [
      { view: 'playbooks', label: 'Playbooks', desc: 'Response playbooks with live, amendable steps', icon: BookOpen },
      { view: 'terminal', label: 'SIEM Terminal', desc: 'Query console — hunt the raw telemetry yourself', icon: Terminal },
      { view: 'aar', label: 'After-Action Report', desc: 'Structured review of a closed incident', icon: FileText },
      { view: 'frameworks', label: 'Frameworks', desc: 'MITRE ATT&CK coverage and mapping', icon: Target },
    ],
  },
  {
    group: 'Learn',
    items: [
      { view: 'training', label: 'Training Lab', desc: 'Scored hands-on scenarios — learn by doing', icon: Dumbbell },
      { view: 'academy', label: 'Academy', desc: 'Lessons, exams and certification paths', icon: GraduationCap },
      { view: 'interview', label: 'Interview Room', desc: 'AI interviewer — L1/L2/L3 job prep, separate 3-round processes', icon: Mic },
      { view: 'career', label: 'Career Progress', desc: 'Rank, XP, goal roles and your skill roadmap', icon: TrendingUp },
    ],
  },
]

/* ---------------- getting-started rail ---------------- */

const STEPS = [
  {
    key: 'tour',
    n: '01',
    title: 'Learn the console',
    desc: 'Take the 60-second guided tour of the platform.',
    cta: 'Replay tour',
    icon: Compass,
    run: 'tour' as const,
  },
  {
    key: 'triage',
    n: '02',
    title: 'Clear your first alerts',
    desc: 'Work the live triage queue — classify, comment, escalate.',
    cta: 'Open triage',
    icon: Radar,
    run: 'triage' as const,
  },
  {
    key: 'lab',
    n: '03',
    title: 'Train hands-on',
    desc: 'Run a scored scenario in the Training Lab.',
    cta: 'Enter the lab',
    icon: Dumbbell,
    run: 'training' as const,
  },
  {
    key: 'shift',
    n: '04',
    title: 'Go on shift',
    desc: 'Work the live queue — the shift window arms itself as you triage.',
    cta: 'Start shift',
    icon: Zap,
    run: 'shift' as const,
  },
]

export function HomeView() {
  const { ready, alerts, metrics, progress, shift, engine, setView, act } = useSoc()
  const labXp = useLabXp()
  const totalXp = (progress?.xp ?? 0) + labXp
  const level = levelFor(totalXp)

  const [tourDone, setTourDone] = useState(false)
  // v42: AI range instructor — the personal "what should I do right now?"
  // answer, grounded in real progress (readiness, academy, queue, streak)
  const guide = useAiTask<HomeGuideData>('home-guide')
  useEffect(() => {
    // localStorage read happens after mount, outside the synchronous effect
    // body (same pattern as the onboarding tour) — avoids cascading renders
    const t = setTimeout(() => {
      try { setTourDone(!!localStorage.getItem(TOUR_DONE_KEY)) } catch { /* private mode */ }
    }, 0)
    return () => clearTimeout(t)
  }, [])

  const doneMap: Record<string, boolean> = {
    tour: tourDone,
    triage: (progress?.totalTriages ?? 0) > 0,
    lab: labXp > 0,
    shift: (progress?.shiftCount ?? 0) > 0,
  }
  const doneCount = Object.values(doneMap).filter(Boolean).length
  const firstVisit = totalXp === 0 && doneCount === 0

  const openCriticals = alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length
  const next = level.next
  const xpInto = totalXp - level.min
  const xpSpan = next ? next.min - level.min : 1
  const xpPct = next ? Math.min(100, Math.round((xpInto / xpSpan) * 100)) : 100

  const runStep = (run: 'tour' | 'triage' | 'training' | 'shift') => {
    if (run === 'tour') startOnboardingTour()
    else if (run === 'shift') void act({ type: 'shift', action: shift?.active ? 'end' : 'start' })
    else setView(run)
  }

  return (
    <div className="space-y-4">
      {/* ---------------- hero ---------------- */}
      <section className="glass-card relative overflow-hidden rounded-xl p-5 sm:p-6">
        {/* faint scope rings — brand watermark, top-right */}
        <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-14 h-56 w-56 opacity-[0.07]">
          <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M100 4v22M100 174v22M4 100h22M174 100h22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>

        <div className="relative flex flex-wrap items-center gap-5">
          <div className="ring-conic rounded-2xl">
            <div className="glass-inset flex h-16 w-16 items-center justify-center rounded-2xl">
              <RangeMark className="h-12 w-12" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl">
              {firstVisit ? 'Welcome to CyberRange SOC' : `Welcome back, ${level.name}`}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-500 sm:text-[13px]">
              {firstVisit
                ? 'A live training security operations center: a detection engine streams real alerts, every workspace works the same estate, and everything you do is scored against how real SOC analysts are judged.'
                : `${level.role} — the floor is live and the queue is yours. Pick up where you left off or jump straight into the work.`}
            </p>
            {/* live floor status chips */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
              <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1',
                engine.connected ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-red-500/30 bg-red-500/10 text-red-400')}>
                <span className={cn('h-1.5 w-1.5 rounded-full', engine.connected ? 'animate-pulse-soft bg-emerald-400' : 'bg-red-400')} />
                {engine.connected ? 'Engine live' : 'Engine retrying'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-cyan-300">
                <Radar className="h-3 w-3" /> {metrics?.openAlerts ?? 0} open alerts
              </span>
              {openCriticals > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-red-400">
                  <Flame className="h-3 w-3" /> {openCriticals} critical
                </span>
              ) : null}
              <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1',
                shift?.active ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-zinc-700 bg-zinc-800/40 text-zinc-400')}>
                {shift?.active ? '● on shift' : '○ off shift'}
              </span>
            </div>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap gap-2">
          <Button className="press h-9 bg-cyan-500 text-xs font-bold text-zinc-950 hover:bg-cyan-400" onClick={() => setView('dashboard')}>
            <LayoutDashboard className="mr-1.5 h-4 w-4" /> Command Center <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" className="press h-9 border-zinc-700 bg-zinc-900 text-xs hover:border-cyan-400/50 hover:text-cyan-300" onClick={() => setView('triage')}>
            <Radar className="mr-1.5 h-4 w-4" /> Go to triage
          </Button>
          <Button variant="outline" className="press h-9 border-zinc-700 bg-zinc-900 text-xs hover:border-violet-400/50 hover:text-violet-300" onClick={() => void act({ type: 'shift', action: shift?.active ? 'end' : 'start' })}>
            <Play className="mr-1.5 h-3.5 w-3.5" /> {shift?.active ? 'End shift' : 'Start shift'}
          </Button>
          {!tourDone ? (
            <Button variant="ghost" className="press h-9 text-xs text-zinc-400 hover:text-zinc-200" onClick={() => startOnboardingTour()}>
              <Compass className="mr-1.5 h-4 w-4" /> Replay the intro tour
            </Button>
          ) : null}
        </div>
      </section>

      {/* ---------------- v42: AI range instructor ---------------- */}
      <section className="glass-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              <Sparkles className="h-4 w-4 text-cyan-300" /> AI range instructor
            </h2>
            <p className="mt-1 text-xs text-zinc-500">A coach that knows your numbers — ask it what today's session should be.</p>
          </div>
          <AiButton onClick={() => void guide.run({})} busy={guide.busy} label="What should I do today?" />
        </div>
        {guide.data || guide.error ? (
          <div className="mt-3">
            <AiPanel
              title="Today's session"
              busy={guide.busy}
              error={guide.error}
              source={guide.source}
              onRetry={() => void guide.run({})}
              onClose={guide.clear}
              note="grounded in your live progress"
            >
              {guide.data ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/[0.06] px-3 py-2.5">
                    <div className="text-[12.5px] font-bold text-zinc-100">{guide.data.now}</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">{guide.data.nowWhy}</p>
                  </div>
                  {guide.data.path.length ? (
                    <div className="grid gap-1.5 sm:grid-cols-3">
                      {guide.data.path.map((p, i) => (
                        <button key={i} onClick={() => p.where !== 'home' && setView(p.where as never)}
                          className="group rounded-lg border border-zinc-700/80 bg-zinc-900/50 px-2.5 py-2 text-left transition-colors hover:border-cyan-400/50">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">step {i + 1} · {p.where}</span>
                            <ChevronRight className="h-3 w-3 text-zinc-600 transition-colors group-hover:text-cyan-300" />
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold leading-snug text-zinc-200">{p.step}</div>
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-[10.5px] leading-relaxed text-zinc-500">Tip: {guide.data.tip}</p>
                </div>
              ) : null}
            </AiPanel>
          </div>
        ) : null}
      </section>

      {/* ---------------- start here ---------------- */}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-zinc-400">Start here</h2>
          <span className="font-mono text-[10px] text-zinc-600">{doneCount}/4 complete</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((s) => {
            const done = doneMap[s.key]
            return (
              <button
                key={s.key}
                onClick={() => runStep(s.run)}
                className={cn(
                  'card-hover card-spotlight glass-card group rounded-xl p-4 text-left transition-colors',
                  done ? 'opacity-80' : 'hover:border-cyan-400/40',
                )}
              >
                <div className="flex items-center justify-between">
                  <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg border',
                    done ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-zinc-800 bg-zinc-900/60 text-cyan-300')}>
                    {done ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
                  </div>
                  <span className="font-mono text-[10px] font-bold text-zinc-600">{s.n}</span>
                </div>
                <div className="mt-2.5 text-[13px] font-bold text-zinc-100">{s.title}</div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{s.desc}</p>
                <div className={cn('mt-2 inline-flex items-center gap-1 text-[11px] font-semibold',
                  done ? 'text-emerald-400' : 'text-cyan-300 group-hover:text-cyan-200')}>
                  {done ? 'done — revisit' : s.cta} <ArrowRight className="h-3 w-3" />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* ---------------- quick launch + progress ---------------- */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* quick launch — every workspace, grouped like the sidebar */}
        <div className="space-y-4 xl:col-span-2">
          <Panel title="Every workspace" right={<span className="font-mono text-[10px] text-zinc-600">18 screens — one click away</span>}>
            <div className="space-y-4">
              {QUICK_GROUPS.map((g) => (
                <div key={g.group}>
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">{g.group}</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {g.items.map((it) => (
                      <button
                        key={it.view}
                        onClick={() => setView(it.view)}
                        className="group flex items-start gap-2.5 rounded-lg border border-zinc-800/70 bg-zinc-900/40 p-2.5 text-left transition-colors hover:border-cyan-400/40 hover:bg-zinc-900/70"
                      >
                        <div className="glass-inset mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-800/60 text-zinc-400 transition-colors group-hover:text-cyan-300">
                          <it.icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-zinc-200 transition-colors group-hover:text-zinc-100">{it.label}</div>
                          <div className="truncate text-[10.5px] leading-snug text-zinc-500">{it.desc}</div>
                        </div>
                        <ChevronRight className="ml-auto mt-1 h-3.5 w-3.5 shrink-0 text-zinc-600 transition-colors group-hover:text-cyan-300" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* right rail — progress + right now */}
        <div className="space-y-4">
          <Panel
            title="Your progress"
            right={<Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-zinc-400 hover:text-zinc-200" onClick={() => setView('career')}>Career <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}
          >
            <div className="flex items-center gap-2.5">
              <div className="glass-inset flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800/60 text-cyan-300">
                <Shield className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-sm font-bold text-zinc-100">{level.name}</div>
                <div className="text-[10px] text-zinc-500">{level.role}</div>
              </div>
              <div className="ml-auto text-right">
                <div className="font-mono text-sm font-bold tabular-nums text-zinc-100">{totalXp.toLocaleString()}</div>
                <div className="text-[9px] uppercase tracking-wider text-zinc-600">XP total</div>
              </div>
            </div>
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 transition-all duration-500" style={{ width: `${xpPct}%` }} />
              </div>
              <div className="mt-1 flex justify-between font-mono text-[9px] text-zinc-600">
                <span>{level.name}</span>
                <span>{next ? `${Math.max(0, next.min - totalXp).toLocaleString()} XP → ${next.name}` : 'top rank reached'}</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-800/60 pt-3 text-[11px]">
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-zinc-100">{metrics?.accuracy ?? 0}<span className="text-[10px] text-zinc-500">%</span></div>
                <div className="text-[9px] uppercase tracking-wider text-zinc-600">triage accuracy</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-zinc-100">{progress?.totalTriages ?? 0}</div>
                <div className="text-[9px] uppercase tracking-wider text-zinc-600">alerts triaged</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-zinc-100">{progress?.incidentsClosed ?? 0}</div>
                <div className="text-[9px] uppercase tracking-wider text-zinc-600">incidents closed</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-zinc-100">{progress?.achievements.length ?? 0}</div>
                <div className="text-[9px] uppercase tracking-wider text-zinc-600">achievements</div>
              </div>
            </div>
          </Panel>

          <Panel
            title="Right now on the floor"
            right={<Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-zinc-400 hover:text-zinc-200" onClick={() => setView('dashboard')}>Command Center <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}
          >
            <div className="space-y-2 text-[11.5px]">
              {[
                { label: 'Open alerts', value: metrics?.openAlerts ?? 0, tone: 'text-cyan-300' },
                { label: 'Critical open', value: openCriticals, tone: openCriticals ? 'text-red-400' : 'text-zinc-400' },
                { label: 'Active incidents', value: metrics?.activeIncidents ?? 0, tone: metrics?.activeIncidents ? 'text-orange-300' : 'text-zinc-400' },
                { label: 'Detection engine uptime', value: engine.uptimeSec > 0 ? `${Math.floor(engine.uptimeSec / 60)}m` : '—', tone: 'text-zinc-300' },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between border-b border-zinc-800/50 pb-1.5 last:border-0 last:pb-0">
                  <span className="text-zinc-500">{r.label}</span>
                  <span className={cn('font-mono font-bold tabular-nums', r.tone)}>{r.value}</span>
                </div>
              ))}
            </div>
            {!ready ? (
              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-zinc-600">
                <CircleDashed className="h-3 w-3 animate-spin" /> syncing with the detection engine…
              </div>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  )
}
