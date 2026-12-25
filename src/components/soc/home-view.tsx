'use client'

// ============================================================
// BlueTeamDeck SOC — v37 Home view
// The platform previously booted straight into the Command
// Center — a console-first decision that left first-time
// analysts without a real entry point (no landing surface, no
// orientation, the ops floor hit you immediately). Home is the
// standard landing screen now: who you are, what is live on the
// floor, where to start, and how to reach every workspace.
// Data comes straight from the zustand store — same live
// engine the rest of the console runs on, no extra polling.
// ============================================================

import { accountDisplayName, accountRoleLabel, PERSONAL_SCOPE_LABEL } from '@/lib/soc/account-scope'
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
import { floorCounts, alertMetrics, metricsDenominator } from '@/lib/soc/shared/floor-counts'
import { rankNextActions, type NextAction } from '@/lib/soc/shared/next-actions'
import { slaState } from '@/lib/soc/sla'
import {
  Radar, Flame, Archive, Activity, Crosshair, Target, BookOpen, ScanSearch, Bug,
  Terminal, FileText, Dumbbell, GraduationCap, Mic, TrendingUp, Compass,
  ChevronRight, Shield, Check, LayoutDashboard, CircleDashed, ArrowRight, Sparkles, Zap,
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
      { view: 'sigma', label: 'Sigma Console', desc: 'Live Sigma bench — run and tune detection rules', icon: Zap },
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
      { view: 'admin', label: 'Administration', desc: 'Intel API keys, scenario authoring, platform controls', icon: Shield },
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
    title: 'Learn the console',
    desc: 'Take the 60-second guided tour of the platform.',
    cta: 'Replay tour',
    icon: Compass,
    run: 'tour' as const,
  },
  {
    key: 'triage',
    title: 'Clear your first alerts',
    desc: 'Work the live triage queue — classify, comment, escalate.',
    cta: 'Open triage',
    icon: Radar,
    run: 'triage' as const,
  },
  {
    key: 'lab',
    title: 'Train hands-on',
    desc: 'Run a scored scenario in the Training Lab.',
    cta: 'Enter the lab',
    icon: Dumbbell,
    run: 'training' as const,
  },
  {
    key: 'hunt',
    title: 'Hunt the estate',
    desc: 'Run a TaHiTI hunt session — form hypotheses, query, prove or kill them.',
    cta: 'Open hunting',
    icon: Radar,
    run: 'hunt' as const,
  },
]

export function HomeView() {
  const { ready, alerts, metrics, progress, shift, engine, autoFeed, streamOnline, incidents, setView, act, user, selectAlert } = useSoc()
  const labXp = useLabXp()
  const totalXp = (progress?.xp ?? 0) + labXp
  const level = levelFor(totalXp)

  const [tourDone, setTourDone] = useState(false)
  // v222 P1-11: continue-where-you-left-off — the last non-home workspace
  // (recorded by soc-app on every view change; UI state only).
  const [lastView, setLastView] = useState<SocView | null>(null)
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const v = (user?.id ? localStorage.getItem(`btd-last-view:${user.id}`) : null) as SocView | null
        if (v && QUICK_GROUPS.some((g) => g.items.some((it) => it.view === v))) setLastView(v)
      } catch { /* private mode */ }
    }, 0)
    return () => clearTimeout(t)
  }, [user?.id])
  // v216 BATCH 3: today's daily-scenario state for the do-now ranking —
  // the light object route, `today` truthiness only. On a failed fetch we
  // do NOT recommend the daily (never recommend what we cannot verify).
  const [dailyDone, setDailyDone] = useState(true)
  useEffect(() => {
    fetch('/api/soc/daily', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ today?: unknown }>)
      .then((d) => setDailyDone(!!d?.today))
      .catch(() => setDailyDone(true))
  }, [])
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

  // v216 BATCH 3: floorCounts is the ONE source of truth (see
  // shared/floor-counts.ts) — Home, Command and the server's metrics
  // agree by shared selector + test, not by duplicated formulas.
  const counts = floorCounts(alerts)
  // v222 P0-4: canonical counters (same selector as the shell/Command)
  const canon = alertMetrics(alerts, { generated: metrics?.pool, pool: metrics?.pool })
  const openCriticals = counts.critical
  const slaAtRisk = alerts.filter((a) => {
    const s = slaState(a)
    return s != null && (s.breached || s.slaMin - s.ageMin <= 10)
  }).length
  // v216 BATCH 3: the single ranked next-action hierarchy — what to do
  // now and why, grounded only in real counts (never fabricates a task).
  const nextActions: NextAction[] = rankNextActions({
    criticalOpen: counts.critical,
    highOpen: counts.high,
    openAlerts: counts.open,
    slaAtRisk,
    activeIncidents: incidents.filter((i) => i.status !== 'Closed').length,
    dailyDone,
    totalTriages: progress?.totalTriages ?? 0,
    accuracy: metrics?.accuracy ?? 0,
  })
  const next = level.next
  const xpInto = totalXp - level.min
  const xpSpan = next ? next.min - level.min : 1
  const xpPct = next ? Math.min(100, Math.round((xpInto / xpSpan) * 100)) : 100

  // Approved front/login/home demo, full-stack: every number below is
  // real store data (progress/metrics/live queue), never sample data.
  const sevRank: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 }
  const queueTop = alerts
    .filter((a) => a.status !== 'Resolved')
    .slice()
    .sort((a, b) => (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9))
    .slice(0, 3)
  const firstAction = nextActions[0]
  const calibration = (progress?.totalTriages ?? 0) < 5
    ? 'Building'
    : (metrics?.accuracy ?? 0) >= 80 ? 'Good' : (metrics?.accuracy ?? 0) >= 60 ? 'Fair' : 'Review'
  const skillRows = [
    { label: 'Triage accuracy', pct: progress?.totalTriages ? (metrics?.accuracy ?? 0) : 0 },
    { label: 'Academy lessons', pct: Math.min(100, Math.round(((progress?.lessonsDone.length ?? 0) / 175) * 100)) },
    { label: 'Level progress', pct: xpPct },
    { label: 'Achievements', pct: Math.min(100, (progress?.achievements.length ?? 0) * 10) },
  ]
  const recentRows = [
    { title: `${progress?.totalTriages ?? 0} verdicts proved`, sub: progress?.totalTriages ? `${metrics?.accuracy ?? 0}% accuracy · falsification checked in triage` : 'Your first proved verdict will appear here' },
    { title: `${progress?.lessonsDone.length ?? 0} Academy lessons completed`, sub: 'Checkpoint progress saved to your profile' },
    { title: `${progress?.incidentsClosed ?? 0} incidents closed`, sub: `${progress?.achievements.length ?? 0} achievements unlocked` },
  ]

  const runStep = (run: 'tour' | 'triage' | 'training' | 'hunt') => {
    if (run === 'tour') startOnboardingTour()
    else setView(run)
  }

  return (
    <div className="space-y-4 btd-home">
      {/* Approved home-after-login demo: welcome, one next action,
          progress at a glance, live queue — real data only. */}
      <section className="btd-home-welcome">
        <div>
          <h1>Welcome back, {user ? accountDisplayName(user) : level.name}{user ? ` (${accountRoleLabel(user)})` : ''}</h1>
          <p>{PERSONAL_SCOPE_LABEL}: your progress below is only this account. The live queue is the shared simulation floor.</p>
        </div>
        <Button className="press h-10 bg-sd-orange-btn text-xs font-bold text-sd-on-orange hover:opacity-90" onClick={() => setView('triage')}>
          <Radar className="mr-1.5 h-4 w-4" /> Open Alert Triage
        </Button>
      </section>

      {firstAction ? (
        <section className="btd-home-next" aria-label="Start here">
          <div className="min-w-0">
            <p className="btd-home-kicker">Start here</p>
            <h2>{firstAction.title}</h2>
            <p>{firstAction.why}</p>
          </div>
          <div className="btd-home-next-actions">
            <Button className="press h-10 bg-sd-orange-btn text-xs font-bold text-sd-on-orange hover:opacity-90" onClick={() => setView(firstAction.view)}>
              Investigate this alert <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
            <Button variant="outline" className="press h-10 border-sd-line-soft bg-sd-surface text-xs font-bold" onClick={() => setView('academy')}>
              Continue Academy lesson
            </Button>
          </div>
        </section>
      ) : null}

      <section className="btd-home-stats" aria-label="Your personal progress">
        <article><span>Level progress</span><b>{xpPct}%</b><p>{level.name} · {level.role}</p><i><em style={{ width: `${xpPct}%` }} /></i></article>
        <article><span>Day streak</span><b>{progress?.streak ?? 0}</b><p>Short daily reps beat weekend marathons.</p></article>
        <article><span>Verdict accuracy</span><b>{progress?.totalTriages ? `${metrics?.accuracy ?? 0}%` : '—'}</b><p>{progress?.totalTriages ?? 0} verdicts committed.</p></article>
        <article><span>Confidence calibration</span><b>{calibration}</b><p>When you say 80% sure, you should be right about 8 times in 10.</p></article>
      </section>

      <div className="btd-home-grid">
        <section className="btd-home-card" aria-label="Shared simulation floor queue summary">
          <header><h2>Shared simulation floor queue</h2><span>{engine.connected || streamOnline || autoFeed?.active ? 'Feed active' : 'Queue loaded'}</span></header>
          {queueTop.length ? queueTop.map((a) => (
            <button key={a.id} type="button" className="btd-home-queue-row" onClick={() => { selectAlert(a.id); setView('triage') }}>
              <span className={cn('btd-home-sev', a.severity.toLowerCase())}>{a.severity}</span>
              <span className="min-w-0 flex-1 truncate text-left">{a.title}</span>
              <span>Investigate →</span>
            </button>
          )) : <p className="btd-home-empty">Queue is clear. New alerts will appear here as the feed runs.</p>}
        </section>

        <section className="btd-home-card" aria-label="Your personal recent activity">
          <header><h2>Your personal activity</h2><button type="button" onClick={() => setView('profile')}>View full profile</button></header>
          {recentRows.map((r) => (
            <div key={r.title} className="btd-home-recent"><Check className="h-4 w-4 shrink-0" /><div><b>{r.title}</b><p>{r.sub}</p></div></div>
          ))}
        </section>

        <section className="btd-home-card" aria-label="Skills snapshot">
          <header><h2>Skills snapshot</h2><button type="button" onClick={() => setView('academy')}>Open Academy</button></header>
          {skillRows.map((r) => (
            <div key={r.label} className="btd-home-skill"><div><span>{r.label}</span><b>{r.pct}%</b></div><i><em style={{ width: `${r.pct}%` }} /></i></div>
          ))}
        </section>
      </div>

      {/* ---------------- hero · morning edition ---------------- */}
      <section
        className="glass-card relative overflow-hidden rounded-md p-5 sm:p-6"
        style={{ backgroundImage: 'var(--grain)', backgroundSize: '22px 22px, 34px 34px' }}
      >
        {/* faint scope rings — brand watermark, top-right */}
        <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-14 h-56 w-56 opacity-[0.07]">
          <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M100 4v22M100 174v22M4 100h22M174 100h22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>

        <p className="eyebrow">{firstVisit ? 'First shift' : 'Your shift'} · Evidence first</p>
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="ring-conic rounded-md">
            <div className="glass-inset flex h-14 w-14 items-center justify-center rounded-md border border-sd-line">
              <RangeMark className="h-10 w-10" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-balance text-xl font-extrabold leading-tight tracking-[-0.02em] text-sd-ink sm:text-2xl">
              {firstVisit ? 'Learn the desk. Work the signal.' : `Welcome back, ${user ? accountDisplayName(user) : level.name}`}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-sd-sec-mid sm:text-[13px]">
              {firstVisit
                ? 'A live training security operations center: a detection engine streams real alerts, every workspace works the same estate, and everything you do is scored against how real SOC analysts are judged.'
                : `${level.role} — the floor is live and the queue is yours. Pick up where you left off or jump straight into the work.`}
            </p>
            {/* live floor status chips */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
              <span
                title={engine.unavailable ? (streamOnline
                  ? 'Engine ON — serverless detection engine live: the platform pushes new alerts and network telemetry over a server-sent stream in real time. No refresh needed.'
                  : autoFeed?.active
                    ? 'Auto feed live — the platform generates the detection queue itself over HTTP polling (no companion engine process needed).'
                    : 'No companion engine on this serverless host — live state arrives via HTTP polling. Attach a remote engine with SOC_ENGINE_URL for the realtime feed.') : undefined}
                className={cn('sev-chip',
                  engine.connected || (engine.unavailable && (streamOnline || autoFeed?.active))
                    ? 'ok'
                    : engine.unavailable ? 'high' : 'crit')}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full',
                  engine.connected || (engine.unavailable && (streamOnline || autoFeed?.active)) ? 'animate-pulse-soft'
                  : null)} aria-hidden />
                {engine.connected
                  ? '✓ Engine live'
                  : engine.unavailable
                    ? (streamOnline ? '✓ Engine ON · live' : autoFeed?.active ? '✓ Auto feed · live' : '◆ HTTP feed')
                    : engine.everConnected ? '◆ Engine reconnecting' : '▲ Engine offline'}
              </span>
              <span className="sev-chip med !normal-case">
                <Radar className="h-3 w-3" /> Shared floor: {canon.open} open · {canon.activeInWindow} active in window
              </span>
              {openCriticals > 0 ? (
                <span className="sev-chip crit !normal-case">
                  <Flame className="h-3 w-3" /> {openCriticals} critical
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap gap-2">
          {lastView ? (() => {
            const it = QUICK_GROUPS.flatMap((g) => g.items).find((x) => x.view === lastView)
            return it ? (
              <Button className="press h-9 bg-sd-cobalt text-xs font-bold text-sd-base hover:bg-sd-cobalt-deep" onClick={() => setView(lastView)}>
                <it.icon className="mr-1.5 h-4 w-4" /> Continue: {it.label} <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
              </Button>
            ) : null
          })() : null}
          <Button variant={lastView ? 'outline' : 'default'} className={cn('press h-9 text-xs font-bold', lastView ? 'border-sd-line-soft bg-sd-surface hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text' : 'bg-sd-cobalt text-sd-base hover:bg-sd-cobalt-deep')} onClick={() => setView('dashboard')}>
            <LayoutDashboard className="mr-1.5 h-4 w-4" /> Command Center {lastView ? null : <ChevronRight className="ml-0.5 h-3.5 w-3.5" />}
          </Button>
          <Button variant="outline" className="press h-9 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => setView('triage')}>
            <Radar className="mr-1.5 h-4 w-4" /> Go to triage
          </Button>
          {!tourDone ? (
            <Button variant="ghost" className="press h-9 text-xs text-sd-sec hover:text-sd-ink-2" onClick={() => startOnboardingTour()}>
              <Compass className="mr-1.5 h-4 w-4" /> Replay the intro tour
            </Button>
          ) : null}
        </div>
      </section>

      {/* ---------------- v216 BATCH 3: do now — the ranked next-action hierarchy ---------------- */}
      <section data-testid="do-now-panel" className="glass-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-sd-sec">
            <Zap className="h-4 w-4 text-sd-sevhigh" /> Do now — ranked, grounded in the live floor
          </h2>
          <span className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-dim">{nextActions.length} action{nextActions.length === 1 ? '' : 's'} · recalculated every poll</span>
        </div>
        <ol className="mt-3 space-y-2">
          {/* v222 P1-11: Do-now is capped at three — the ranked hierarchy
              keeps its order, the count above still names the full list. */}
          {nextActions.slice(0, 3).map((a, i) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2.5">
              <span className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-black',
                a.tone === 'crit' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit'
                  : a.tone === 'high' ? 'bg-sd-orange-btn/15 text-sd-orange-btn'
                  : a.tone === 'warn' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh'
                  : a.tone === 'ok' ? 'bg-sd-mint/15 text-sd-mint'
                  : 'bg-sd-cobalt-deep/15 text-sd-cobalt-text',
              )} aria-hidden>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold leading-snug text-sd-ink">{a.title}</div>
                <p className="mt-0.5 text-[11px] leading-snug text-sd-sec-mid">{a.why}</p>
              </div>
              <Button size="sm" variant="outline" className="press h-7 shrink-0 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={() => setView(a.view)}>
                Go <ChevronRight className="ml-0.5 h-3 w-3" />
              </Button>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------- v42: AI range instructor ---------------- */}
      <section className="glass-card rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-sd-sec">
              <Sparkles className="h-4 w-4 text-sd-cobalt-text" /> AI range instructor
            </h2>
            <p className="mt-1 text-xs text-sd-sec-mid">A coach that knows your numbers — ask it what today's session should be.</p>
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
                  <div className="rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/[0.06] px-3 py-2.5">
                    <div className="text-[12.5px] font-bold text-sd-ink">{guide.data.now}</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-sd-sec">{guide.data.nowWhy}</p>
                  </div>
                  {guide.data.path.length ? (
                    <div className="grid gap-1.5 sm:grid-cols-3">
                      {guide.data.path.map((p, i) => (
                        <button key={i} onClick={() => p.where !== 'home' && setView(p.where as never)}
                          className="group rounded-lg border border-sd-line-soft/80 bg-sd-surface/50 px-2.5 py-2 text-left transition-colors hover:border-sd-cobalt-deep/50">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">step {i + 1} · {p.where}</span>
                            <ChevronRight className="h-3 w-3 text-sd-sec-dim transition-colors group-hover:text-sd-cobalt-text" />
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold leading-snug text-sd-ink-2">{p.step}</div>
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <p className="text-[10.5px] leading-relaxed text-sd-sec-mid">Tip: {guide.data.tip}</p>
                </div>
              ) : null}
            </AiPanel>
          </div>
        ) : null}
      </section>

      {/* ---------------- start here ---------------- */}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 data-soc-guide="home.continue" className="text-[13px] font-bold uppercase tracking-[0.14em] text-sd-sec">Start here</h2>
          <span className="font-mono text-[10px] text-sd-sec-dim">{doneCount}/4 complete</span>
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
                  done ? 'opacity-80' : 'hover:border-sd-cobalt-deep/40',
                )}
              >
                <div className="flex items-center justify-between">
                  <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg border',
                    done ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint' : 'border-sd-line bg-sd-surface/60 text-sd-cobalt-text')}>
                    {done ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
                  </div>
                  <span className="font-mono text-[10px] font-bold text-sd-sec-dim">{done ? 'done' : 'next'}</span>
                </div>
                <div className="mt-2.5 text-[13px] font-bold text-sd-ink">{s.title}</div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-sd-sec-mid">{s.desc}</p>
                <div className={cn('mt-2 inline-flex items-center gap-1 text-[11px] font-semibold',
                  done ? 'text-sd-mint' : 'text-sd-cobalt-text group-hover:text-sd-cobalt-pale')}>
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
          <Panel title="Every workspace" right={<span className="font-mono text-[10px] text-sd-sec-dim">20 screens — one click away</span>}>
            <div className="space-y-4">
              {QUICK_GROUPS.map((g) => (
                <div key={g.group}>
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.15em] text-sd-sec-dim">{g.group}</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {g.items.map((it) => (
                      <button
                        key={it.view}
                        onClick={() => setView(it.view)}
                        className="group flex items-start gap-2.5 rounded-lg border border-sd-line/70 bg-sd-surface/40 p-2.5 text-left transition-colors hover:border-sd-cobalt-deep/40 hover:bg-sd-surface/70"
                      >
                        <div className="glass-inset mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sd-line/60 text-sd-sec transition-colors group-hover:text-sd-cobalt-text">
                          <it.icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-sd-ink-2 transition-colors group-hover:text-sd-ink">{it.label}</div>
                          <div className="truncate text-[10.5px] leading-snug text-sd-sec-mid">{it.desc}</div>
                        </div>
                        <ChevronRight className="ml-auto mt-1 h-3.5 w-3.5 shrink-0 text-sd-sec-dim transition-colors group-hover:text-sd-cobalt-text" />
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
            right={<Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-sd-sec hover:text-sd-ink-2" onClick={() => setView('career')}>Career <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}
          >
            <div className="flex items-center gap-2.5">
              <div className="glass-inset flex h-9 w-9 items-center justify-center rounded-lg border border-sd-line/60 text-sd-cobalt-text">
                <Shield className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-sm font-bold text-sd-ink">{level.name}</div>
                <div className="text-[10px] text-sd-sec-mid">{level.role}</div>
              </div>
              <div className="ml-auto text-right">
                <div className="font-mono text-sm font-bold tabular-nums text-sd-ink">{totalXp.toLocaleString()}</div>
                <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">XP total</div>
              </div>
            </div>
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-sd-line">
                <div className="h-full rounded-full bg-gradient-to-r from-sd-cobalt to-sd-cobalt transition-all duration-500" style={{ width: `${xpPct}%` }} />
              </div>
              <div className="mt-1 flex justify-between font-mono text-[9px] text-sd-sec-dim">
                <span>{level.name}</span>
                <span>{next ? `${Math.max(0, next.min - totalXp).toLocaleString()} XP → ${next.name}` : 'top rank reached'}</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-sd-line/60 pt-3 text-[11px]">
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-sd-ink">{progress?.totalTriages ? `${metrics?.accuracy ?? 0}` : '—'}{progress?.totalTriages ? <span className="text-[10px] text-sd-sec-mid">%</span> : null}</div>
                <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">triage accuracy</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-sd-ink">{progress?.totalTriages ?? 0}</div>
                <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">alerts triaged</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-sd-ink">{progress?.incidentsClosed ?? 0}</div>
                <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">incidents closed</div>
              </div>
              <div>
                <div className="font-mono text-base font-bold tabular-nums text-sd-ink">{progress?.achievements.length ?? 0}</div>
                <div className="text-[9px] uppercase tracking-wider text-sd-sec-dim">achievements</div>
              </div>
            </div>
          </Panel>

          <Panel
            title="Right now on the floor"
            right={<Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] text-sd-sec hover:text-sd-ink-2" onClick={() => setView('dashboard')}>Command Center <ChevronRight className="ml-0.5 h-3 w-3" /></Button>}
          >
            <div className="space-y-2 text-[11.5px]">
              {[
                { label: 'Open alerts (total seen: ' + canon.totalSeen + ')', value: canon.open, tone: 'text-sd-cobalt-text' },
                { label: 'Critical open', value: openCriticals, tone: openCriticals ? 'text-sd-sevcrit' : 'text-sd-sec' },
                { label: 'Active incidents', value: metrics?.activeIncidents ?? 0, tone: metrics?.activeIncidents ? 'text-sd-orange-ink' : 'text-sd-sec' },
                { label: 'Detection engine uptime', value: engine.uptimeSec > 0 ? `${Math.floor(engine.uptimeSec / 60)}m` : '—', tone: 'text-sd-sec-strong' },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between border-b border-sd-line/50 pb-1.5 last:border-0 last:pb-0">
                  <span className="text-sd-sec-mid">{r.label}</span>
                  <span className={cn('font-mono font-bold tabular-nums', r.tone)}>{r.value}</span>
                </div>
              ))}
            </div>
            {!ready ? (
              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-sd-sec-dim">
                <CircleDashed className="h-3 w-3 animate-spin" /> syncing with the detection engine…
              </div>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  )
}
