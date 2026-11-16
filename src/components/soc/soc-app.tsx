'use client'

// ============================================================
// SOC Simulator — application shell
// v35 (Slate Axiom): standard modern SaaS chrome — rounded-pill
// navigation, quiet graphite frame, indigo interaction ink.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSoc, type SocView } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { levelFor } from '@/lib/soc/academy'
import {
  LayoutDashboard, Radar, Flame, Activity, Crosshair, Bug, BookOpen,
  Terminal, GraduationCap, TrendingUp, Wifi, WifiOff, Dumbbell, ScanSearch, Search, Zap, Target, Sun, Moon, FileText, Compass, Gamepad2, Archive, Mic, Shield, Keyboard, Home, Sparkles, ChevronDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtDur } from './bits'
import { RangeMark } from './logo'
import { BootSplash } from './boot-splash'
import { OnboardingTour, startOnboardingTour, TOUR_DONE_KEY } from './onboarding-tour'
import { useCursorFX, useRipple, CommandPalette, type PaletteItem, LiveTicker, Confetti, Segmented, useTypewriter } from './interaction'
import { useLabXp } from './use-lab-xp'
import { NotifBell } from './notif-bell'
import { ThemeToggle, useThemeToggle } from './theme-toggle'
import { useDeepLinks } from './use-deeplinks'
import { ShortcutsOverlay } from './shortcuts-overlay'
import { CopilotDrawer, toggleCopilot } from './ai/copilot'
import { DashboardView } from './dashboard-view'
import { HomeView } from './home-view'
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
import { FrameworksView } from './frameworks-view'
import { AarView } from './aar-view'
import { HuntView } from './hunt-view'
import { MailView } from './mail-view'
import { ColdcaseView } from './coldcase-view'
import { InterviewView } from './interview-view'

const NAV: Array<{ id: SocView; label: string; icon: typeof LayoutDashboard; group: string }> = [
  { id: 'home', label: 'Home', icon: Home, group: 'Overview' },
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard, group: 'Operations' },
  { id: 'triage', label: 'Alert Triage', icon: Radar, group: 'Operations' },
  { id: 'incidents', label: 'Incidents', icon: Flame, group: 'Operations' },
  { id: 'coldcase', label: 'Cold Cases', icon: Archive, group: 'Operations' },
  { id: 'network', label: 'Network Monitor', icon: Activity, group: 'Operations' },
  { id: 'intel', label: 'Threat Intel', icon: Crosshair, group: 'Intelligence' },
  { id: 'hunt', label: 'Threat Hunt', icon: Target, group: 'Intelligence' },
  { id: 'mail', label: 'Mail & Malware', icon: BookOpen, group: 'Intelligence' },
  { id: 'detections', label: 'IOA Detections', icon: ScanSearch, group: 'Intelligence' },
  { id: 'vulns', label: 'Vulnerabilities', icon: Bug, group: 'Intelligence' },
  { id: 'playbooks', label: 'Playbooks', icon: BookOpen, group: 'Process' },
  { id: 'terminal', label: 'SIEM Terminal', icon: Terminal, group: 'Process' },
  { id: 'aar', label: 'After-Action Report', icon: FileText, group: 'Process' },
  { id: 'frameworks', label: 'Frameworks', icon: Target, group: 'Learn' },
  { id: 'training', label: 'Training Lab', icon: Dumbbell, group: 'Learn' },
  { id: 'academy', label: 'Academy', icon: GraduationCap, group: 'Learn' },
  { id: 'interview', label: 'Interview Room', icon: Mic, group: 'Learn' },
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
  return <span className="hidden font-mono text-xs tabular-nums text-zinc-400 sm:inline">{now}</span>
}

/* v32: raw NEW/OPEN/INC/MTTD/ACC counters removed from the chrome —
   they duplicated the Command Center KPI row (which now carries
   sparklines and movement pills) and crowded the top bar. */

// v20: floating "+N XP" toast — reward juice every time XP moves.
// `active` gates tracking until real data (engine + lab) has loaded,
// so page-load transitions never fire fake gains.
function useXpJuice(xp: number | null | undefined, active: boolean) {
  const [gain, setGain] = useState<{ id: number; amount: number } | null>(null)
  const prevXp = useRef<number | null>(null)

  useEffect(() => {
    if (!active || xp == null) return
    const prev = prevXp.current
    prevXp.current = xp
    if (prev != null && xp > prev) {
      const g = { id: Date.now(), amount: xp - prev }
      setGain(g)
      const t = setTimeout(() => setGain((cur) => (cur && cur.id === g.id ? null : cur)), 2300)
      return () => clearTimeout(t)
    }
  }, [xp, active])

  return gain
}

// v26: celebration banner — used for rank-ups AND the Konami easter egg
function CelebrationBanner({ eyebrow, title, sub, icon }: { eyebrow: string; title: string; sub: string; icon?: React.ReactNode }) {
  return (
    <div className="animate-scale-in pointer-events-none fixed left-1/2 top-16 z-50" role="status">
      <div className="edge-gradient rounded-xl px-7 py-3.5 text-center">
        <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-cyan-300">
          {icon ?? <TrendingUp className="h-3 w-3" />} {eyebrow}
        </div>
        <div className="text-neon-gradient mt-0.5 text-xl font-black tracking-wide">{title}</div>
        <div className="text-[10px] font-medium text-zinc-500">{sub}</div>
      </div>
    </div>
  )
}

export function SocApp() {
  const {
    ready, view, setView, init, refresh, progress, shift, engine,
    act, setIntensity, alerts, reconnectEngine } = useSoc()

  useEffect(() => {
    init()
  }, [init])

  // v70: Investigations moved into Training Lab → Case Room. Old deep
  // links (#/investigations) and stale store states bounce to Training
  // Lab, which hosts the Case Room wing.
  useEffect(() => {
    if (view === 'investigations') setView('training')
  }, [view, setView])

  // v33: hash deep-link routing — #/triage/alert/ALT-1024 & friends
  useDeepLinks()

  // ---- v21 advanced interaction kit ----
  useCursorFX()   // cursor spotlight + per-card glow (delegated, rAF-throttled)
  useRipple()     // click ripple on every .press / .ripple element
  const [paletteOpen, setPaletteOpen] = useState(false)
  // v83: the Detection Engine box folds away by default — its telemetry
  // (generated/uptime/clients/mix + the Alert volume control) is ops-detail,
  // not something you need staring at you all shift. One click unfolds it.
  const [engineBoxOpen, setEngineBoxOpen] = useState(false)
  const [confettiFire, setConfettiFire] = useState<number | null>(null)
  const bootLine = useTypewriter('ESTABLISHING UPLINK TO DETECTION ENGINE', 24)
  const { isDark: themeDark, toggle: toggleTheme } = useThemeToggle()

  // ⌘K / Ctrl+K toggles the command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // v26: Konami easter egg (↑↑↓↓←→←→BA) — overdrive celebration
  const [overdrive, setOverdrive] = useState(false)
  useEffect(() => {
    const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
    let idx = 0
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      idx = key === SEQ[idx] ? idx + 1 : (key === SEQ[0] ? 1 : 0)
      if (idx === SEQ.length) {
        idx = 0
        setOverdrive(true)
        setConfettiFire(Date.now())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!overdrive) return
    const t = setTimeout(() => setOverdrive(false), 4500)
    return () => clearTimeout(t)
  }, [overdrive])

  const newCount = alerts.filter((a) => a.status === 'New').length

  // v20: Investigation School XP counts toward the visible rank
  const labXp = useLabXp()
  const totalXp = (progress?.xp ?? 0) + labXp
  const totalLevel = levelFor(totalXp)
  const rankName = totalLevel?.name ?? null

  // v20 reward juice: watch XP + rank transitions (only once data is real)
  const juiceActive = ready && !!progress
  const xpGain = useXpJuice(totalXp, juiceActive)
  const [rankUp, setRankUp] = useState<string | null>(null)
  const prevRank = useRef<string | null>(null)
  useEffect(() => {
    if (!juiceActive || !rankName) return
    const prev = prevRank.current
    prevRank.current = rankName
    if (prev && prev !== rankName) {
      // schedule outside the effect body (async setState — lint-clean)
      const raf = requestAnimationFrame(() => {
        setRankUp(rankName)
        setConfettiFire(Date.now())
      })
      return () => cancelAnimationFrame(raf)
    }
    // v56.2: depend on the rank NAME (primitive) — levelFor() returns a fresh
    // object per render, so depending on the object re-ran this effect on
    // every engine tick and its cleanup kept killing the dismiss timer
  }, [juiceActive, rankName, setRankUp, setConfettiFire])

  // v56.2: dismissal keyed on the banner itself (same pattern as the overdrive
  // banner) — the 5s timer survives re-renders and always fires exactly once
  useEffect(() => {
    if (!rankUp) return
    const t = setTimeout(() => setRankUp(null), 5000)
    return () => clearTimeout(t)
  }, [rankUp])

  const groups = Array.from(new Set(NAV.map((n) => n.group)))

  // v21: command palette entries — every view + engine actions
  const paletteItems: PaletteItem[] = [
    ...NAV.map((n) => ({
      id: `view-${n.id}`,
      label: n.label,
      group: 'Go to',
      keywords: n.group,
      icon: <n.icon className="h-4 w-4" />,
      hint: n.group,
      run: () => setView(n.id),
    })),
    {
      id: 'act-tour',
      label: 'Restart the onboarding tour',
      group: 'Actions',
      keywords: 'tour onboarding intro walkthrough help guide restart first visit',
      icon: <Compass className="h-4 w-4" />,
      hint: 'help',
      run: () => startOnboardingTour(),
    },
    {
      id: 'act-shortcuts',
      label: 'Show keyboard shortcuts',
      group: 'Actions',
      keywords: 'keyboard shortcuts hotkeys keys cheat sheet help',
      icon: <Keyboard className="h-4 w-4" />,
      hint: '?',
      run: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })),
    },
    {
      id: 'act-copilot',
      label: 'Ask the AI Copilot',
      group: 'Actions',
      keywords: 'ai copilot assistant chat ask mentor help question bot',
      icon: <Sparkles className="h-4 w-4" />,
      hint: '⌘J',
      run: toggleCopilot,
    },
    {
      id: 'act-theme',
      label: themeDark ? 'Switch to light mode' : 'Switch to dark mode',
      group: 'Actions',
      keywords: 'theme light dark mode appearance toggle skin',
      icon: themeDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
      hint: themeDark ? 'dark' : 'light',
      run: toggleTheme,
    },
    ...engine.intensities.map((i) => ({
      id: `act-intensity-${i.key}`,
      label: `Set intensity: ${i.label}`,
      group: 'Actions',
      keywords: `intensity speed engine alert rate ${i.key}`,
      icon: <Zap className="h-4 w-4" />,
      // v69: highlight the tier actually driving generation
      hint: (engine.effectiveTier?.key ?? engine.intensity) === i.key ? 'current' : undefined,
      run: () => setIntensity(i.key),
    })),
  ]

  // v21: ops-floor ticker — latest alerts, newest first
  // v32: each entry now carries its detection time — the strip reads as an
  // operational feed with mono timestamps instead of a news marquee
  const tickerItems = useMemo(() => alerts.slice(0, 10).map((a) => ({
    key: a.id,
    text: `${a.severity.toUpperCase()} · ${a.title} — ${a.hostname}`,
    time: new Date(a.createdAt).toLocaleTimeString([], { hour12: false }),
    color:
      a.severity === 'Critical' ? 'bg-red-400'
      : a.severity === 'High' ? 'bg-orange-400'
      : a.severity === 'Medium' ? 'bg-yellow-400'
      : a.severity === 'Low' ? 'bg-blue-400'
      : 'bg-zinc-400',
  })), [alerts])

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-transparent font-sans text-zinc-100">
      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} items={paletteItems} />
      <ShortcutsOverlay />
      {/* v41: the global AI Copilot — one drawer on every view (⌘J / orb) */}
      {ready ? <CopilotDrawer /> : null}
      <Confetti fire={confettiFire} />
      {/* v25: first-visit onboarding tour (restartable from the ⌘K palette) */}
      {ready ? <OnboardingTour /> : null}
      {/* Zero-popup build: no Toaster, no modals on load — the bell above is the only event outlet */}
      {rankUp ? (
        <CelebrationBanner eyebrow="Rank up" title={rankUp} sub="new clearance unlocked — keep the streak alive" />
      ) : null}
      {overdrive ? (
        <CelebrationBanner
          eyebrow="Cheat code accepted"
          title="OVERDRIVE ENGAGED"
          sub="the SOC floor just got a fresh pot of coffee"
          icon={<Gamepad2 className="h-3 w-3" />}
        />
      ) : null}

      {/* ---------- Top bar ---------- */}
      {/* z-30: chrome dropdowns (notification center) must float above the
          main content — glass cards create stacking contexts via backdrop-filter */}
      <header className="glass z-30 flex h-14 shrink-0 items-center gap-3 border-b px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          {/* v36: RangeMark — hexagon range + targeting reticle */}
          <div className="ring-conic rounded-xl">
            <div className="glass-inset flex h-9 w-9 items-center justify-center rounded-xl">
              <RangeMark className="h-7 w-7" />
            </div>
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-black tracking-wide text-zinc-100">CyberRange <span className="text-neon-gradient">SOC</span></div>
            <div className="hidden text-[9px] font-semibold uppercase tracking-[0.2em] text-zinc-500 sm:block">Analyst Training Platform</div>
          </div>
        </div>

        <div className="mx-1 hidden h-6 w-px bg-zinc-800 md:block" />

        {/* Engine status — v21 CSS tooltip instead of the native one.
            v25: always names the ENGINE so the pill can't be misread as an
            alert/queue status (the bare "Offline" read like a case state). */}
        {/* v65: honest tri-state (Live / Reconnecting / Offline) — the old
            badge said "Engine Retrying" even when socket.io had given up.
            Click forces a reconnect (fresh ticket + immediate attempt). */}
        <button
          type="button"
          onClick={() => reconnectEngine()}
          className="tip hidden items-center gap-1.5 md:flex"
          data-tip={engine.connected
            ? 'Detection engine connected'
            : engine.everConnected
              ? 'Connection dropped — reconnecting automatically. Click to retry now.'
              : 'Engine not reachable. Start it with: npm run dev:all (or bun mini-services/soc-engine/index.ts). Click to retry now.'}
        >
          {engine.connected ? <Wifi className="h-3.5 w-3.5 animate-pulse-soft text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-red-400" />}
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider', engine.connected ? 'text-emerald-400' : 'text-red-400')}>
            {engine.connected ? 'Engine Live' : engine.everConnected ? 'Engine Reconnecting' : 'Engine Offline'}
          </span>
        </button>

        {/* v32: engine intensity control moved out of the chrome — it is a
            simulation setting, not an operational control. It now lives in
            the sidebar “Detection Engine” box (and the ⌘K palette). */}
        <div className="flex-1" />

        {/* v21: command-palette trigger (⌘K) */}
        <button
          onClick={() => setPaletteOpen(true)}
          aria-label="Open command palette"
          className="press glass-inset flex items-center gap-2 rounded-md border border-zinc-800/60 px-2 py-1.5 text-[11px] font-medium text-zinc-500 transition-colors hover:border-cyan-400/40 hover:text-zinc-200 md:px-2.5"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search</span>
          <kbd className="hidden rounded border border-zinc-700 bg-zinc-800/70 px-1 py-px font-mono text-[9px] md:inline">⌘K</kbd>
        </button>

        {/* v32: analyst identity chip — quiet, operational. Rank + XP stay
            accessible (tooltip + Career Progress) but no longer read as a
            game score bolted onto the console chrome. */}
        {totalLevel ? (
          <div
            className={cn(
              'tip relative hidden items-center gap-2 rounded-md border border-zinc-800/60 px-2.5 py-1 sm:flex',
              xpGain && 'animate-glow-breathe',
            )}
            data-tip={totalLevel.next ? `${totalLevel.name} — ${totalLevel.next.min - totalXp} XP to ${totalLevel.next.name}` : `${totalLevel.name} — top rank reached`}
          >
            <Shield className={cn('h-3.5 w-3.5', xpGain ? 'text-cyan-300' : 'text-zinc-500')} />
            <div className="leading-tight">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">{totalLevel.name}</div>
              <div className="font-mono text-[9px] tabular-nums text-zinc-500">{totalXp} XP</div>
            </div>
            {/* v20: "+N XP" floats up from the identity chip on gains */}
            {xpGain ? (
              <span key={xpGain.id} className="xp-float pointer-events-none absolute -top-2 right-2 font-mono text-[11px] font-black text-cyan-300">
                +{xpGain.amount} XP
              </span>
            ) : null}
          </div>
        ) : null}

        <NotifBell />
        <ThemeToggle />

        <Clock />
      </header>

      {/* v21: ops-floor live ticker — marquee of the latest alerts, pauses on hover */}
      {ready ? <LiveTicker items={tickerItems} /> : null}

      {/* ---------- Mobile nav strip ---------- */}
      <nav className="glass z-10 flex shrink-0 gap-1 overflow-x-auto border-b px-2 py-1.5 lg:hidden" aria-label="Sections">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            data-view={n.id}
            aria-current={view === n.id ? 'page' : undefined}
            className={cn(
              'press flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors',
              view === n.id
                ? 'bg-cyan-500/12 text-cyan-200 ring-1 ring-inset ring-cyan-400/30'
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
              <div className="px-5 pb-1 pt-2.5 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-600">{grp}</div>
              {NAV.filter((n) => n.group === grp).map((n) => (
                <button
                  key={n.id}
                  onClick={() => setView(n.id)}
                  data-view={n.id}
                  aria-current={view === n.id ? 'page' : undefined}
                  className={cn(
                    'mx-2 flex w-[calc(100%-16px)] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors',
                    view === n.id
                      ? 'bg-cyan-500/12 text-zinc-100 ring-1 ring-inset ring-cyan-400/25'
                      : 'text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-200',
                  )}
                >
                  <n.icon className={cn('h-4 w-4 shrink-0 transition-colors', view === n.id ? 'text-cyan-300' : 'text-zinc-500 hover:text-zinc-300')} aria-hidden />
                  <span className="flex-1">{n.label}</span>
                  {n.id === 'triage' && newCount > 0 ? (
                    <span className="rounded-full bg-rose-500 px-1.5 py-px text-[9px] font-bold leading-tight text-white">{newCount}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ))}

          <div className="sticky bottom-0 mt-auto bg-sidebar/60 px-4 pb-2 pt-3 backdrop-blur-sm">
            {/* v83: semi-hidden telemetry — the Detection Engine box folds to a
                single quiet line by default. The summary still ticks live
                (alerts · uptime) so you can tell the engine is breathing, and
                the caret says "there's more in here". Click to unfold the
                stats + Alert volume control; ⌘K can retune volume too. */}
            <button
              onClick={() => setEngineBoxOpen((v) => !v)}
              aria-expanded={engineBoxOpen}
              title={engineBoxOpen ? 'Hide engine telemetry' : 'Detection engine telemetry — generated alerts, uptime, clients, queue mix, alert volume'}
              className="glass-inset flex w-full items-center gap-2 rounded-lg border border-zinc-800/60 px-2.5 py-1.5 text-left text-[10px] leading-relaxed text-zinc-500 transition-colors hover:border-zinc-700 hover:text-zinc-300"
            >
              <Activity className="h-3 w-3 shrink-0 text-zinc-600" aria-hidden />
              <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">Engine</span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts · <span className="font-mono text-cyan-300/90">{fmtDur(engine.uptimeSec)}</span>
                {engine.mix && engine.mix.noise + engine.mix.attack + engine.mix.campaign > 0 ? (
                  <span className="text-zinc-600"> · {engine.mix.noise}N/{engine.mix.attack}A/{engine.mix.campaign}C</span>
                ) : null}
              </span>
              <ChevronDown className={cn('h-3 w-3 shrink-0 text-zinc-600 transition-transform', engineBoxOpen && 'rotate-180')} aria-hidden />
            </button>
            {engineBoxOpen ? (
              <div className="glass-inset mt-1 rounded-lg border border-zinc-800/60 p-2.5 text-[10px] leading-relaxed text-zinc-500">
                <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-zinc-600">Detection Engine</div>
                <div>generated <span className="font-mono text-cyan-300/90">{engine.generated}</span> alerts</div>
                <div>uptime <span className="font-mono text-cyan-300/90">{fmtDur(engine.uptimeSec)}</span></div>
                <div>clients <span className="font-mono text-cyan-300/90">{engine.clients}</span></div>
                {/* v59: what the queue is made of — the company-realistic mix
                    (noise dominates; attacks hide inside; campaigns cluster) */}
                {engine.mix && engine.mix.noise + engine.mix.attack + engine.mix.campaign > 0 ? (
                  <div className="mt-1" title="v59 queue model — noise/FP-benign singles vs attack singles vs campaign steps">
                    queue mix{' '}
                    <span className="font-mono text-zinc-400">
                      {engine.mix.noise}N / {engine.mix.attack}A / {engine.mix.campaign}C
                    </span>
                  </div>
                ) : null}
                {/* v32: simulation controller — alert-volume intensity lives
                    here now, out of the operational chrome (⌘K also works).
                    v69: the pill tracks the tier ACTUALLY driving generation
                    (effectiveTier — a session retune wins, admin global takes
                    the wheel back), not the global baseline. */}
                {engine.intensities.length ? (
                  <div className="mt-2 border-t border-zinc-800/60 pt-2">
                    <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-zinc-600">Alert volume</div>
                    <Segmented
                      options={engine.intensities}
                      active={engine.effectiveTier?.key ?? engine.intensity}
                      onSelect={setIntensity}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>

        {/* ---------- Main content ---------- */}
        <main className="min-w-0 flex-1 overflow-y-auto" role="main">
          {!ready ? (
            <div className="flex h-full items-center justify-center">
              {/* v26: branded power-on sequence — radar logo + staged boot log */}
              <BootSplash headline={bootLine} />
            </div>
          ) : (
            // key={view}: every section switch plays the entrance animation
            <div key={view} className="animate-fade-up mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
              {view === 'home' ? <HomeView /> : null}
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
              {view === 'frameworks' ? <FrameworksView /> : null}
              {view === 'career' ? <CareerView /> : null}
              {view === 'training' ? <TrainingView /> : null}
              {view === 'aar' ? <AarView /> : null}
              {view === 'hunt' ? <HuntView /> : null}
              {view === 'mail' ? <MailView /> : null}
              {view === 'coldcase' ? <ColdcaseView /> : null}
              {view === 'interview' ? <InterviewView /> : null}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
