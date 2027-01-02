'use client'

// ============================================================
// BlueTeamDeck SOC — Signal Desk v7 Home
// One cohesive landing workspace: single welcome header, ranked
// next-action focus card, 4-KPI strip, live queue + activity +
// skills bento, compact AI instructor, 4-step checklist, and
// role-filtered workspace launcher. Granular useShallow store
// picks (satisfies part1-perf-security subscription diet).
// ============================================================

import { accountDisplayName, accountRoleLabel, PERSONAL_SCOPE_LABEL } from '@/lib/soc/account-scope'
import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { Panel, SeverityBadge } from './bits'
import { useSoc, type SocView } from '@/store/soc-client'
import { levelFor } from '@/lib/soc/academy'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { HomeGuideData } from '@/lib/soc/ai-tasks'
import { RangeMark } from './logo'
import { startOnboardingTour, TOUR_DONE_KEY } from './onboarding-tour'
import { useLabXp } from './use-lab-xp'
import { CountUp } from './learn-motion'
import { cn } from '@/lib/utils'
import { floorCounts, alertMetrics } from '@/lib/soc/shared/floor-counts'
import { rankNextActions, type NextAction } from '@/lib/soc/shared/next-actions'
import { slaState } from '@/lib/soc/sla'
import {
  Radar, Flame, Archive, Activity, Crosshair, Target, BookOpen, ScanSearch, Bug,
  Terminal, FileText, Dumbbell, GraduationCap, Mic, TrendingUp, Compass,
  ChevronRight, Shield, Check, LayoutDashboard, CircleDashed, ArrowRight, Sparkles, Zap,
} from 'lucide-react'

const QUICK_GROUPS: Array<{
  group: string
  items: Array<{ view: SocView; label: string; desc: string; icon: typeof Radar; adminOnly?: boolean }>
}> = [
  {
    group: 'Operations',
    items: [
      { view: 'dashboard', label: 'Command Center', desc: 'Live operational picture — KPIs, SLA queue, severity mix', icon: LayoutDashboard },
      { view: 'triage', label: 'Alert Triage', desc: 'Work the alert queue — classify, evidence, escalate', icon: Radar },
      { view: 'incidents', label: 'Incidents', desc: 'Run incidents through the NIST lifecycle', icon: Flame },
      { view: 'coldcase', label: 'Cold Cases', desc: 'Reopen and re-examine archived case files', icon: Archive },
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
      { view: 'admin', label: 'Administration', desc: 'Intel API keys, scenario authoring, platform controls', icon: Shield, adminOnly: true },
    ],
  },
  {
    group: 'Learn',
    items: [
      { view: 'training', label: 'Training Lab', desc: 'Scored hands-on scenarios — learn by doing', icon: Dumbbell },
      { view: 'academy', label: 'Academy', desc: 'Lessons, exams and certification paths', icon: GraduationCap },
      { view: 'interview', label: 'Interview Room', desc: 'AI interviewer — L1/L2/L3 job prep, 3-round process', icon: Mic },
      { view: 'career', label: 'Career Progress', desc: 'Rank, XP, goal roles and your skill roadmap', icon: TrendingUp },
    ],
  },
]

const STEPS = [
  { key: 'tour', title: 'Learn the console', desc: 'Take the 60-second guided tour of the platform.', cta: 'Start tour', icon: Compass, run: 'tour' as const },
  { key: 'triage', title: 'Clear your first alerts', desc: 'Work the live triage queue — gather proof, commit verdict.', cta: 'Open triage', icon: Radar, run: 'triage' as const },
  { key: 'lab', title: 'Train hands-on', desc: 'Run a scored scenario in the Training Lab.', cta: 'Enter lab', icon: Dumbbell, run: 'training' as const },
  { key: 'hunt', title: 'Hunt the estate', desc: 'Form hypotheses, query telemetry, prove or falsify them.', cta: 'Open hunt', icon: Target, run: 'hunt' as const },
]

const VIEW_CTA: Partial<Record<SocView, string>> = {
  triage: 'Open Alert Triage',
  incidents: 'Open Incidents',
  dashboard: 'Open Command Center',
  academy: 'Continue Academy',
  training: 'Enter Training Lab',
  hunt: 'Start Threat Hunt',
}

export function HomeView() {
  const { ready, alerts, metrics, progress, engine, autoFeed, streamOnline, incidents, setView, user, selectAlert } = useSoc(
    useShallow((s) => ({
      ready: s.ready,
      alerts: s.alerts,
      metrics: s.metrics,
      progress: s.progress,
      engine: s.engine,
      autoFeed: s.autoFeed,
      streamOnline: s.streamOnline,
      incidents: s.incidents,
      setView: s.setView,
      user: s.user,
      selectAlert: s.selectAlert,
    })),
  )
  const labXp = useLabXp()
  const totalXp = (progress?.xp ?? 0) + labXp
  const level = levelFor(totalXp)

  const [tourDone, setTourDone] = useState(false)
  const [lastView, setLastView] = useState<SocView | null>(null)
  const [dailyDone, setDailyDone] = useState(true)
  const [huntDone, setHuntDone] = useState(false)
  const guide = useAiTask<HomeGuideData>('home-guide')

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setTourDone(!!localStorage.getItem(TOUR_DONE_KEY))
        const v = (user?.id ? localStorage.getItem(`btd-last-view:${user.id}`) : null) as SocView | null
        if (v && QUICK_GROUPS.some((g) => g.items.some((it) => it.view === v))) setLastView(v)
      } catch { /* private mode */ }
    }, 0)
    return () => clearTimeout(t)
  }, [user?.id])

  useEffect(() => {
    fetch('/api/soc/daily', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ today?: unknown }>)
      .then((d) => setDailyDone(!!d?.today))
      .catch(() => setDailyDone(true))
  }, [])

  useEffect(() => {
    let alive = true
    fetch('/api/soc/hunt', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() as Promise<{ sessions?: unknown[]; active?: unknown }> : null))
      .then((d) => {
        if (!alive) return
        setHuntDone(Boolean(d?.active) || (Array.isArray(d?.sessions) && d.sessions.length > 0))
      })
      .catch(() => { if (alive) setHuntDone(false) })
    return () => { alive = false }
  }, [])

  const isAdmin = user?.role === 'ADMIN'
  const visibleGroups = QUICK_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => !it.adminOnly || isAdmin),
  })).filter((g) => g.items.length > 0)

  const doneMap: Record<string, boolean> = {
    tour: tourDone,
    triage: (progress?.totalTriages ?? 0) > 0,
    lab: labXp > 0,
    hunt: huntDone,
  }
  const doneCount = Object.values(doneMap).filter(Boolean).length
  const firstVisit = totalXp === 0 && doneCount === 0

  const counts = floorCounts(alerts)
  const canon = alertMetrics(alerts, { generated: metrics?.pool, pool: metrics?.pool })
  const openCriticals = counts.critical
  const slaAtRisk = alerts.filter((a) => {
    const s = slaState(a)
    return s != null && (s.breached || s.slaMin - s.ageMin <= 10)
  }).length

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
  const firstAction = nextActions[0]

  const next = level.next
  const xpInto = totalXp - level.min
  const xpSpan = next ? next.min - level.min : 1
  const xpPct = next ? Math.min(100, Math.round((xpInto / xpSpan) * 100)) : 100

  const sevRank: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 }
  const queueTop = alerts
    .filter((a) => a.status !== 'Resolved')
    .slice()
    .sort((a, b) => (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9))
    .slice(0, 4)

  const triages = progress?.totalTriages ?? 0
  const lessonsCount = progress?.lessonsDone.length ?? 0
  const calibration = triages < 5
    ? 'Building'
    : (metrics?.accuracy ?? 0) >= 80 ? 'Strong' : (metrics?.accuracy ?? 0) >= 60 ? 'Fair' : 'Review'

  const feedLive = engine.connected || (engine.unavailable && (streamOnline || autoFeed?.active))
  const runStep = (run: 'tour' | 'triage' | 'training' | 'hunt') => {
    if (run === 'tour') startOnboardingTour()
    else setView(run)
  }

  return (
    <div className="space-y-5 view-sweep">
      {/* ---------------- Single Editorial Welcome Header ---------------- */}
      <section data-rim className="rounded-lg border border-sd-line bg-sd-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-md border border-sd-line bg-sd-surface2 sm:flex">
              <RangeMark className="h-7 w-7 text-sd-ink" animated />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-sd-sec-dim">
                {firstVisit ? 'First shift' : 'Active shift'} · {PERSONAL_SCOPE_LABEL}
              </p>
              <h1 className="mt-1 text-balance text-2xl font-semibold tracking-tight text-sd-ink sm:text-[26px]">
                {firstVisit
                  ? 'Learn the desk. Work the signal.'
                  : `Welcome back, ${user ? accountDisplayName(user) : level.name}`}
              </h1>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-sd-sec-mid">
                {level.role}{user ? ` · ${accountRoleLabel(user)}` : ''}. Evidence first, verdict second — progress is scoped to this account while the alert floor stays live.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className={cn('inline-flex items-center gap-1.5 rounded border border-sd-line bg-sd-surface2 px-2 py-0.5', feedLive ? 'text-sd-mint-text' : engine.unavailable ? 'text-sd-sevhigh' : 'text-sd-sevcrit')}>
                  <span className={cn('h-1.5 w-1.5 rounded-full', feedLive ? 'pill-live-dot bg-sd-mint' : engine.unavailable ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit')} />
                  {engine.connected ? 'Engine live'
                    : engine.unavailable ? (streamOnline ? 'Stream live' : autoFeed?.active ? 'Auto feed live' : 'HTTP feed')
                    : engine.everConnected ? 'Reconnecting' : 'Engine offline'}
                </span>
                <span className="text-sd-sec-mid">{canon.open} open · {canon.activeInWindow} in window</span>
                {openCriticals > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-sd-sevcrit"><Flame className="h-3 w-3" /> {openCriticals} critical</span>
                ) : null}
                {!ready ? (
                  <span className="inline-flex items-center gap-1 text-sd-sec-dim">
                    <CircleDashed className="h-3 w-3 animate-spin motion-reduce:animate-none" /> Syncing…
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <Button className="cta-glide press h-9 bg-sd-cobalt-btn px-4 text-[12.5px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep" onClick={() => setView('triage')}>
              <Radar className="mr-1.5 h-4 w-4" /> Open Alert Triage
            </Button>
            {lastView && lastView !== 'triage' ? (() => {
              const it = visibleGroups.flatMap((g) => g.items).find((x) => x.view === lastView)
              return it ? (
                <Button variant="outline" className="press h-9 border-sd-line bg-sd-surface text-[12.5px] font-medium text-sd-ink hover:bg-sd-surface2" onClick={() => setView(lastView)}>
                  <it.icon className="mr-1.5 h-4 w-4 text-sd-sec-mid" /> Resume {it.label}
                </Button>
              ) : null
            })() : (
              <Button variant="outline" className="press h-9 border-sd-line bg-sd-surface text-[12.5px] font-medium text-sd-ink hover:bg-sd-surface2" onClick={() => setView('dashboard')}>
                <LayoutDashboard className="mr-1.5 h-4 w-4 text-sd-sec-mid" /> Command Center
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- 4-KPI Strip (unified hairline bar) ---------------- */}
      <section className="stagger-children grid grid-cols-2 divide-y divide-sd-line overflow-hidden rounded-lg border border-sd-line bg-sd-surface lg:grid-cols-4 lg:divide-x lg:divide-y-0" aria-label="Your personal progress">
        <article className="p-4 transition-colors hover:bg-sd-surface2/50">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Level progress</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-sd-ink"><CountUp to={xpPct} />%</span>
            <span className="font-mono text-[11px] text-sd-cobalt-text">{totalXp.toLocaleString()} XP</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sd-surface2">
            <div className="xp-shimmer h-full rounded-full bg-sd-cobalt transition-[width] duration-700 ease-[var(--sd-ease)]" style={{ width: `${xpPct}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-sd-sec-mid">
            {next ? `${Math.max(0, next.min - totalXp).toLocaleString()} XP to ${next.name}` : 'Top rank reached'}
          </p>
        </article>

        <article className="p-4 transition-colors hover:bg-sd-surface2/50">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Day streak</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-sd-ink"><CountUp to={progress?.streak ?? 0} /></span>
            <span className="text-[12px] text-sd-sec-mid">days</span>
          </div>
          <p className="mt-2 text-[11px] text-sd-sec-mid">Short daily reps beat weekend cramming.</p>
        </article>

        <article className="p-4 transition-colors hover:bg-sd-surface2/50">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Verdict accuracy</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-sd-ink">
            {triages ? <><CountUp to={metrics?.accuracy ?? 0} />%</> : '—'}
          </div>
          <p className="mt-2 text-[11px] text-sd-sec-mid">
            {triages ? `${triages} proved verdict${triages === 1 ? '' : 's'} recorded` : 'No verdicts submitted yet'}
          </p>
        </article>

        <article className="p-4 transition-colors hover:bg-sd-surface2/50">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-sd-sec-dim">Calibration</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-sd-ink">{calibration}</div>
          <p className="mt-2 text-[11px] text-sd-sec-mid">
            {triages < 5 ? `${5 - triages} more verdict${5 - triages === 1 ? '' : 's'} to unlock signal` : 'Confidence vs accuracy alignment'}
          </p>
        </article>
      </section>

      {/* ---------------- Ranked Do-Now Focus Card ---------------- */}
      {firstAction ? (
        <section data-testid="do-now-panel" data-rim className="rounded-lg border border-sd-line bg-sd-surface p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                <Zap className="h-3.5 w-3.5 text-sd-cobalt-text" />
                <span className="font-medium text-sd-cobalt-text">Recommended next</span>
                <span className="text-sd-sec-dim">· {nextActions.length} ranked</span>
              </div>
              <h2 className="mt-1.5 text-[17px] font-semibold tracking-tight text-sd-ink">{firstAction.title}</h2>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-sd-sec-mid">{firstAction.why}</p>
            </div>
            <div className="flex flex-wrap gap-2 lg:shrink-0">
              <Button className="cta-glide press h-9 bg-sd-cobalt-btn px-4 text-[12.5px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep" onClick={() => setView(firstAction.view)}>
                {VIEW_CTA[firstAction.view] ?? 'Open workspace'} <ArrowRight className="cta-arrow ml-1.5 h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" className="press h-9 border-sd-line bg-sd-surface text-[12.5px] font-medium text-sd-ink hover:bg-sd-surface2" onClick={() => setView('academy')}>
                Academy
              </Button>
            </div>
          </div>

          {nextActions.length > 1 ? (
            <ol className="stagger-children mt-4 divide-y divide-sd-line-soft border-t border-sd-line pt-1 sm:grid sm:grid-cols-2 sm:gap-4 sm:divide-y-0 sm:pt-3">
              {nextActions.slice(1, 3).map((a, i) => (
                <li key={a.id} className="tile-lift flex items-center justify-between gap-3 py-2 sm:rounded-md sm:border sm:border-sd-line-soft sm:bg-sd-surface2/50 sm:px-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono text-[11px] font-semibold text-sd-sec-dim">{i + 2}</span>
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-medium text-sd-ink">{a.title}</div>
                      <p className="truncate text-[11px] text-sd-sec-mid">{a.why}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="cta-glide h-7 shrink-0 px-2 text-[11.5px] font-medium text-sd-cobalt-text hover:text-sd-ink" onClick={() => setView(a.view)}>
                    Go <ChevronRight className="cta-arrow ml-0.5 h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}

      {/* ---------------- Live Queue · Activity · Readiness ---------------- */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel
          title="Priority queue snapshot"
          right={<Button variant="ghost" size="sm" className="h-7 px-2 text-[11.5px] font-semibold text-sd-cobalt-text" onClick={() => setView('triage')}>View all <ChevronRight className="ml-0.5 h-3.5 w-3.5" /></Button>}
        >
          {queueTop.length ? (
            <div className="divide-y divide-sd-line/60">
              {queueTop.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { selectAlert(a.id); setView('triage') }}
                  className="group flex min-h-[48px] w-full items-center gap-2.5 py-2.5 text-left transition-colors hover:bg-sd-surface2/60"
                >
                  <SeverityBadge s={a.severity} className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-sd-ink group-hover:text-sd-cobalt-text">{a.title}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim group-hover:text-sd-cobalt-text" />
                </button>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-[12.5px] text-sd-sec-mid">Queue is clear. New alerts stream in as the feed runs.</p>
          )}
        </Panel>

        <Panel
          title="Your activity & floor"
          right={<Button variant="ghost" size="sm" className="h-7 px-2 text-[11.5px] font-semibold text-sd-cobalt-text" onClick={() => setView('profile')}>Profile <ChevronRight className="ml-0.5 h-3.5 w-3.5" /></Button>}
        >
          <div className="divide-y divide-sd-line/60 text-[12.5px]">
            {[
              { label: 'Verdicts proved', value: triages, tone: 'text-sd-ink' },
              { label: 'Academy lessons completed', value: lessonsCount, tone: 'text-sd-cobalt-text' },
              { label: 'Incidents closed', value: progress?.incidentsClosed ?? 0, tone: 'text-sd-mint-text' },
              { label: 'Achievements unlocked', value: progress?.achievements.length ?? 0, tone: 'text-sd-ink' },
              { label: 'Engine uptime', value: engine.uptimeSec > 0 ? `${Math.floor(engine.uptimeSec / 60)}m` : '—', tone: 'text-sd-sec-strong' },
            ].map((r) => (
              <div key={r.label} className="flex items-center justify-between py-2.5">
                <span className="text-sd-sec-mid">{r.label}</span>
                <span className={cn('font-mono font-bold tabular-nums', r.tone)}>{r.value}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="AI range instructor"
          right={<AiButton onClick={() => void guide.run({})} busy={guide.busy} label="Plan session" />}
        >
          {guide.data || guide.error ? (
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
                <div className="space-y-2.5">
                  <div className="rounded-md border border-sd-cobalt/30 bg-sd-surface2 px-3 py-2">
                    <div className="text-[12.5px] font-bold text-sd-ink">{guide.data.now}</div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-sd-sec-mid">{guide.data.nowWhy}</p>
                  </div>
                  <div className="space-y-1.5">
                    {guide.data.path.slice(0, 3).map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => p.where !== 'home' && setView(p.where as never)}
                        className="flex w-full items-center justify-between gap-2 rounded-md border border-sd-line/70 px-2.5 py-2 text-left text-[12px] hover:border-sd-cobalt"
                      >
                        <span className="truncate font-medium text-sd-ink">{i + 1}. {p.step}</span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sd-sec-dim" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </AiPanel>
          ) : (
            <div className="flex flex-col items-start gap-2 py-2">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-sd-ink">
                <Sparkles className="h-4 w-4 text-sd-cobalt-text" /> Coach grounded in your stats
              </div>
              <p className="text-[12px] leading-relaxed text-sd-sec-mid">
                Ask what today&apos;s highest-leverage shift should be based on your accuracy, open queue, streak, and Academy progress.
              </p>
              <button
                type="button"
                onClick={() => setView('career')}
                className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-sd-cobalt-text hover:underline"
              >
                Open Career roadmap <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </Panel>
      </div>

      {/* ---------------- 4-Step Getting Started ---------------- */}
      <section>
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 data-soc-guide="home.continue" className="eyebrow">Getting started</h2>
          <span className="font-mono text-[11px] font-semibold text-sd-sec-mid">{doneCount}/4 complete</span>
        </div>
        <div className="stagger-children grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((s) => {
            const done = doneMap[s.key]
            return (
              <button
                key={s.key}
                type="button"
                data-rim
                onClick={() => runStep(s.run)}
                className={cn(
                  'cta-glide group rounded-lg border bg-sd-surface p-4 text-left',
                  done ? 'border-sd-mint/45' : 'border-sd-line',
                )}
              >
                <div className="flex items-center justify-between">
                  <div className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-md border transition-transform duration-200 group-hover:scale-105',
                    done ? 'border-sd-mint/45 bg-sd-mint-wash text-sd-mint-text' : 'border-sd-line bg-sd-surface2 text-sd-cobalt-text',
                  )}>
                    {done ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
                  </div>
                  <span className={cn('font-mono text-[10.5px] font-bold uppercase tracking-wider', done ? 'text-sd-mint-text' : 'text-sd-sec-dim')}>
                    {done ? 'done' : 'next'}
                  </span>
                </div>
                <div className="mt-3 text-[13.5px] font-bold text-sd-ink">{s.title}</div>
                <p className="mt-1 text-[12px] leading-relaxed text-sd-sec-mid">{s.desc}</p>
                <div className={cn('mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold', done ? 'text-sd-mint-text' : 'text-sd-cobalt-text')}>
                  {done ? 'Revisit' : s.cta} <ArrowRight className="cta-arrow h-3 w-3" />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* ---------------- Workspace Launcher ---------------- */}
      <Panel
        title="Every workspace"
        right={<span className="font-mono text-[11px] text-sd-sec-dim">{visibleGroups.reduce((n, g) => n + g.items.length, 0)} modules</span>}
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {visibleGroups.map((g) => (
            <div key={g.group}>
              <div className="eyebrow mb-2.5">{g.group}</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {g.items.map((it) => (
                  <button
                    key={it.view}
                    type="button"
                    onClick={() => setView(it.view)}
                    className="tile-lift cta-glide group flex items-start gap-2.5 rounded-md border border-sd-line/80 bg-sd-surface2/50 p-2.5 text-left hover:bg-sd-surface2"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-sd-line bg-sd-surface text-sd-sec transition-transform duration-200 group-hover:scale-105 group-hover:text-sd-cobalt-text">
                      <it.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-bold text-sd-ink">{it.label}</span>
                      <span className="block truncate text-[11px] text-sd-sec-mid">{it.desc}</span>
                    </span>
                    <ChevronRight className="cta-arrow mt-1 h-3.5 w-3.5 shrink-0 text-sd-sec-dim group-hover:text-sd-cobalt-text" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  )
}
