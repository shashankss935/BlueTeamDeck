'use client'

// ============================================================
// BlueTeamDeck — application shell · BlueTeamDeck
//
// Redesigned from upload/BlueTeamDeck-signal-desk-v6-1-design-preview.html:
//   • Numbered rail 01–21 with mono group labels, the cobalt
//     two-digit number, and the orange active marker.
//   • shellhead: topbar (brand · search · engine pill · controls)
//     + contextbar (crumb · seat/estate lane · route chip) —
//     the desk's address bar, from the REAL store state.
//   • sidefoot: seat + estate + streak, engine box (intensity).
//   • Dark is the default identity; light/dark toggle kept.
// Every functional contract (views, lazy loading, deep links,
// palette, copilot, voice, tour, konami, XP juice) is preserved.
//
// v221 LIVE-OPS LAYER (UI-only):
//   • SignalHeadsUp — capped live-alert cards, bottom-right
//     (Settings toggle, focus mode hides, bell stays the log).
//   • SlaGauge — the worst-open-alert SLA arc in the rail.
//   • Rail live hints — hover swaps the module icon for the
//     module's real numbers (queue/incidents/streak).
//   • Ambient desk layer — drifting glows + grid + engine scanline
//     + critical-edge pulse (CSS, data-motion gated).
//   • Two-key goto (g + letter) with the GOTO_KEYS shared map.
//   • Desk sound cues: rank-up fanfare (cueRankUp) on rank-ups.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useShallow } from 'zustand/react/shallow'
import { useSoc, type SocView } from '@/store/soc-client'
import { levelFor } from '@/lib/soc/academy'
import { GLOBAL_KEYBINDS, GOTO_KEYS } from '@/lib/soc/shared/shortcuts'
import { cueRankUp } from '@/lib/soc/audio-cue'
import { SEATS } from '@/lib/soc/shared/seat-modes'
import { ESTATES, type EstateMode } from '@/lib/soc/shared/estates'
import {
  LayoutDashboard, Radar, Flame, Activity, Crosshair, Bug, BookOpen,
  Terminal, GraduationCap, TrendingUp, Wifi, WifiOff, Dumbbell, ScanSearch, Search, Zap, Target, Sun, Moon, FileText, Compass, Gamepad2, Archive, Mic, Shield, Keyboard, Home, Sparkles, ChevronDown, Loader2, Maximize2, Minimize2, Rows3, Rows4, Settings2, UserRound, LogOut,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtDur, Spark } from './bits'
import { alertMetrics, metricsDenominator } from '@/lib/soc/shared/floor-counts'
import { clearAccountBrowserCache, SHARED_FLOOR_LABEL } from '@/lib/soc/account-scope'
import { RangeMark } from './logo'
import { BootSplash } from './boot-splash'
import { ModuleBoundary } from './module-boundary'
import { OnboardingTour, startOnboardingTour, TOUR_DONE_KEY } from './onboarding-tour'
import { useCursorFX, useRipple, CommandPalette, type PaletteItem, Confetti, Segmented } from './interaction'
import { useLabXp } from './use-lab-xp'
import { NotifBell } from './notif-bell'
import { ThemeToggle, useThemeToggle } from './theme-toggle'
import { useDeepLinks } from './use-deeplinks'
import { ShortcutsOverlay } from './shortcuts-overlay'
import { CopilotDrawer, toggleCopilot } from './ai/copilot'
import { prefetchTrainingLab } from './training/prefetch'
import { registerViewWarmers, warmView, warmLikelyViews } from './view-warmer'

/* ---- BATCH 12 · desk-level controls (persisted locally) ----
   Keys + readStored live in shell-prefs.ts (shared with the
   Settings drawer). */
import { FOCUS_KEY, DENSITY_KEY, readStored, type ShellDensity } from './shell-prefs'
import { SettingsDrawer, useShellPrefsSync } from './settings-drawer'
import { SignalHeadsUp } from './signal-headsup'
import { SlaGauge } from './sla-gauge'
import { CountUp } from './learn-motion'

// ============================================================
// v211 PERF — lazy module loading (unchanged contract).
// ============================================================
const ViewLoading = () => (
  <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid" aria-label="Loading module">
    <Loader2 className="h-6 w-6 animate-spin text-sd-cobalt-deep motion-reduce:animate-none" />
    <div className="w-full max-w-xl space-y-2 px-4" aria-hidden>
      <div className="h-4 w-1/3 rounded bg-sd-line-soft motion-safe:animate-pulse" />
      <div className="h-24 w-full rounded bg-sd-line-soft/70 motion-safe:animate-pulse" />
      <div className="h-4 w-2/3 rounded bg-sd-line-soft/70 motion-safe:animate-pulse" />
    </div>
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-sd-sec-mid">loading module…</p>
  </div>
)
const dynView = <T, K extends keyof T>(load: () => Promise<T>, key: K) =>
  dynamic(() => load().then((m) => ({ default: m[key] as React.ComponentType })), { ssr: false, loading: ViewLoading })

const VoiceHub = dynamic(() => import('./ai/voice-hub').then((m) => ({ default: m.VoiceHub })), { ssr: false })
const GuidePin = dynamic(() => import('./guide-overlay').then((m) => ({ default: m.GuidePin })), { ssr: false })
const GuideOverlay = dynamic(() => import('./guide-overlay').then((m) => ({ default: m.GuideOverlay })), { ssr: false })
// v200 teaching layer: the hint strip mounts on every module (self-gating,
// guidedMode OFF renders null inside the component) — restored after the
// design sweep accidentally dropped the mount.
const GuideHint = dynamic(() => import('./guide-overlay').then((m) => ({ default: m.GuideHint })), { ssr: false })

const DashboardView = dynView(() => import('./dashboard-view'), 'DashboardView')
const HomeView = dynView(() => import('./home-view'), 'HomeView')
const TriageView = dynView(() => import('./triage-view'), 'TriageView')
const IncidentsView = dynView(() => import('./incidents-view'), 'IncidentsView')
const NetworkView = dynView(() => import('./network-view'), 'NetworkView')
const IntelView = dynView(() => import('./intel-view'), 'IntelView')
const VulnsView = dynView(() => import('./vulns-view'), 'VulnsView')
const PlaybooksView = dynView(() => import('./playbooks-view'), 'PlaybooksView')
const TerminalView = dynView(() => import('./terminal-view'), 'TerminalView')
const AnalystWorkbench = dynView(() => import('./analyst-workbench'), 'AnalystWorkbench')
const AcademyView = dynView(() => import('./academy-view'), 'AcademyView')
const CareerView = dynView(() => import('./career-view'), 'CareerView')
const TrainingView = dynView(() => import('./training-view'), 'TrainingView')
const DetectionsView = dynView(() => import('./detections-view'), 'DetectionsView')
const SigmaConsole = dynView(() => import('./sigma-console'), 'SigmaConsole')
const FrameworksView = dynView(() => import('./frameworks-view'), 'FrameworksView')
const AarView = dynView(() => import('./aar-view'), 'AarView')
const HuntView = dynView(() => import('./hunt-view'), 'HuntView')
const MailView = dynView(() => import('./mail-view'), 'MailView')
const ColdcaseView = dynView(() => import('./coldcase-view'), 'ColdcaseView')
const InterviewView = dynView(() => import('./interview-view'), 'InterviewView')
const AdminView = dynView(() => import('./admin-view'), 'AdminView')
const ProfileView = dynView(() => import('./profile-view'), 'ProfileView')

// 50x-upgrade (Part 1.2): expose the same dynamic loaders to the hover/idle
// warmer — one registry, no duplicate chunk imports, no anonymous-bundle cost.
registerViewWarmers({
  dashboard: () => import('./dashboard-view'),
  triage: () => import('./triage-view'),
  incidents: () => import('./incidents-view'),
  network: () => import('./network-view'),
  intel: () => import('./intel-view'),
  vulns: () => import('./vulns-view'),
  playbooks: () => import('./playbooks-view'),
  terminal: () => import('./terminal-view'),
  academy: () => import('./academy-view'),
  career: () => import('./career-view'),
  training: () => import('./training-view'),
  detections: () => import('./detections-view'),
  sigma: () => import('./sigma-console'),
  frameworks: () => import('./frameworks-view'),
  aar: () => import('./aar-view'),
  hunt: () => import('./hunt-view'),
  mail: () => import('./mail-view'),
  coldcase: () => import('./coldcase-view'),
  interview: () => import('./interview-view'),
  profile: () => import('./profile-view'),
  home: () => import('./home-view'),
})
// v234 (Batches 5-11): proof-board conclusion lab mounted under each
// module view; renders nothing for modules without labs.
const ModuleConclusionLab = dynamic(() => import('./module-conclusion-lab').then((m) => ({ default: m.ModuleConclusionLab })), { ssr: false })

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
  { id: 'sigma', label: 'Sigma Console', icon: Zap, group: 'Intelligence' },
  { id: 'vulns', label: 'Vulnerabilities', icon: Bug, group: 'Intelligence' },
  { id: 'playbooks', label: 'Playbooks', icon: BookOpen, group: 'Process' },
  { id: 'terminal', label: 'SIEM Terminal', icon: Terminal, group: 'Process' },
  { id: 'aar', label: 'After-Action Report', icon: FileText, group: 'Process' },
  { id: 'admin', label: 'Administration', icon: Shield, group: 'Process' },
  { id: 'profile', label: 'My Profile', icon: UserRound, group: 'Process' },
  { id: 'frameworks', label: 'Frameworks', icon: Target, group: 'Learn' },
  { id: 'training', label: 'Training Lab', icon: Dumbbell, group: 'Learn' },
  { id: 'academy', label: 'Academy', icon: GraduationCap, group: 'Learn' },
  { id: 'interview', label: 'Interview Room', icon: Mic, group: 'Learn' },
  { id: 'career', label: 'Career Progress', icon: TrendingUp, group: 'Learn' },
]

/** hash route per view — deep links (use-deeplinks parses the same routes)
 *  + the context-bar crumb (S-07): the raw hash is an internal label per
 *  the design-sweep audit, so it surfaces only as the crumb tooltip and
 *  screen-reader text, never as a visible chip. */
const ROUTES: Record<SocView, string> = {
  home: '#/home', dashboard: '#/command', triage: '#/triage', incidents: '#/incidents',
  coldcase: '#/cold-cases', network: '#/network', intel: '#/intel', hunt: '#/hunt',
  mail: '#/mail', detections: '#/ioa', sigma: '#/sigma', vulns: '#/vuln',
  playbooks: '#/playbooks', terminal: '#/terminal', aar: '#/aar', admin: '#/admin',
  frameworks: '#/frameworks', training: '#/training', academy: '#/academy',
  interview: '#/interview', career: '#/career', investigations: '#/training',
  profile: '#/profile',
}

function Clock() {
  const [now, setNow] = useState<string>('')
  useEffect(() => {
    const f = () => setNow(new Date().toLocaleTimeString([], { hour12: false }))
    f()
    const t = setInterval(f, 1000)
    return () => clearInterval(t)
  }, [])
  return <span className="hidden font-mono text-xs tabular-nums text-sd-sec-mid sm:inline">{now}</span>
}

// v20: floating "+N XP" toast — reward juice every time XP moves.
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
    <div className="animate-scale-in pointer-events-none fixed left-1/2 top-16 -translate-x-1/2 w-[min(92vw,480px)] z-50" role="status">
      <div className="edge-gradient rounded-md px-7 py-3.5 text-center">
        <div className="eyebrow flex items-center justify-center gap-2 !text-[10px] !tracking-[0.3em] text-sd-orange-btn">
          {icon ?? <TrendingUp className="h-3 w-3" />} {eyebrow}
        </div>
        <div className="text-neon-gradient mt-0.5 text-xl font-black tracking-wide">{title}</div>
        <div className="text-[10px] font-medium text-sd-sec-mid">{sub}</div>
      </div>
    </div>
  )
}

/** The BlueTeamDeck engine pill — 6 honest states (v203.3/v204/v206). */
function EnginePill({ connected, unavailable, everConnected, autoFeed, streamOnline, onClick }: {
  connected: boolean
  unavailable: boolean | undefined
  everConnected: boolean | undefined
  autoFeed: { active: boolean } | null
  streamOnline: boolean
  onClick: () => void
}) {
  const state =
    connected ? 'Engine Live'
    : unavailable
      ? streamOnline && autoFeed?.active ? 'Engine ON · Live'
      : autoFeed?.active ? 'Auto Feed · Live' : 'HTTP Feed'
    : everConnected ? 'Engine Reconnecting' : 'Engine Offline'
  const live = connected || (unavailable && autoFeed?.active)
  return (
    <button
      type="button"
      onClick={onClick}
      title="Engine status — click to reconnect engine + stream"
      className="press inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-[11px] font-bold tracking-wide transition-colors"
      style={{ borderColor: live ? 'var(--mint)' : unavailable ? 'var(--sev-high)' : 'var(--sev-critical)', color: live ? 'var(--mint)' : unavailable ? 'var(--sev-high)' : 'var(--sev-critical)' }}
    >
      <span
        className={cn('h-2 w-2 rounded-full', live ? 'pill-live-dot' : '')}
        style={{ background: live ? 'var(--mint)' : unavailable ? 'var(--sev-high)' : 'var(--sev-critical)' }}
        aria-hidden
      />
      ● {state}
    </button>
  )
}

/* ---- BATCH 12 · XpRing — the analyst's rank progress, animated ---- */
function XpRing({ xp, level, gain }: { xp: number; level: ReturnType<typeof levelFor>; gain: { id: number; amount: number } | null }) {
  const R = 15
  const C = 2 * Math.PI * R
  const frac = level.next ? Math.min(1, Math.max(0, (xp - level.min) / (level.next.min - level.min))) : 1
  return (
    <div
      className="tip relative hidden shrink-0 lg:block"
      data-tip={level.next ? `${level.name} — ${level.next.min - xp} XP to ${level.next.name}` : `${level.name} — top rank reached`}
    >
      <svg viewBox="0 0 40 40" width="36" height="36" className="h-9 w-9 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={R} fill="none" stroke="var(--soft)" strokeWidth="3" />
        <circle
          cx="20" cy="20" r={R} fill="none"
          stroke={gain ? 'var(--orange)' : 'var(--cobalt)'}
          strokeWidth="3" strokeLinecap="round"
          className="xp-ring"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-[9px] font-bold tabular-nums text-sd-sec-strong">
        {Math.round(frac * 100)}%
      </span>
      {gain ? (
        <span key={gain.id} className="xp-float pointer-events-none absolute -top-2 right-0 font-mono text-[11px] font-black text-sd-orange-btn">+{gain.amount} XP</span>
      ) : null}
    </div>
  )
}

/* ---- BATCH 12 · RateSpark — live alert-rate sparkline in the rail.
 * Real data: the age distribution of the current queue, resampled
 * to per-minute counts over the last hour. Redraws (draw-once)
 * whenever the queue changes. No fabricated numbers. ---- */
function RateSpark({ alerts }: { alerts: Array<{ createdAt: string }> }) {
  const points = useMemo(() => {
    const now = Date.now()
    const buckets = new Array<number>(30).fill(0)
    for (const a of alerts) {
      const ageMin = (now - new Date(a.createdAt).getTime()) / 60000
      if (ageMin < 0 || ageMin >= 30) continue
      buckets[29 - Math.floor(ageMin)] += 1
    }
    const max = Math.max(1, ...buckets)
    return buckets.map((v, i) => ({ x: 2 + (i * 96) / 29, y: 30 - (v / max) * 24 - 3 }))
  }, [alerts])
  const d = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const latest = useMemo(() => {
    const now = Date.now()
    return alerts.filter((a) => now - new Date(a.createdAt).getTime() < 60000).length
  }, [alerts])
  return (
    <div className="mx-3 mb-2 mt-1 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="eyebrow !text-[9px]">Alert rate · 30m</span>
        <span className="font-mono text-[10px] font-bold tabular-nums text-sd-cobalt-deep">{latest}/min</span>
      </div>
      <svg viewBox="0 0 100 32" className="h-8 w-full" role="img" aria-label={`Alert rate last 30 minutes, currently ${latest} per minute`}>
        <polyline points={d} fill="none" stroke="var(--cobalt)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" className="spark-draw" />
        <line x1="0" y1="30" x2="100" y2="30" stroke="var(--soft)" strokeWidth="1" />
      </svg>
    </div>
  )
}

export function SocApp() {
  const {
    ready, view, setView, init, refresh, progress, shift, engine, autoFeed,
    act, setIntensity, alerts, reconnectEngine, reconnectStream, streamOnline,
    seatMode, setSeatMode, estateMode, setEstateMode, guideMode, setGuideMode,
    selectAlert, setAcademySeed,
    metrics, incidents, user, setUser } = useSoc(
    useShallow((s) => ({
      ready: s.ready, view: s.view, setView: s.setView, init: s.init, refresh: s.refresh,
      progress: s.progress, shift: s.shift, engine: s.engine, autoFeed: s.autoFeed,
      act: s.act, setIntensity: s.setIntensity, alerts: s.alerts,
      reconnectEngine: s.reconnectEngine, reconnectStream: s.reconnectStream,
      streamOnline: s.streamOnline,
      seatMode: s.seatMode, setSeatMode: s.setSeatMode,
      estateMode: s.estateMode, setEstateMode: s.setEstateMode,
      guideMode: s.guideMode, setGuideMode: s.setGuideMode,
      selectAlert: s.selectAlert, setAcademySeed: s.setAcademySeed,
      metrics: s.metrics, incidents: s.incidents,
      user: s.user, setUser: s.setUser,
    })),
  )

  // 50x-upgrade (Part 1.2): idle-warm the two most-likely next views
  // (triage + dashboard) once the shell is mounted — first click is warm.
  useEffect(() => { warmLikelyViews() }, [])

  // v223 (AUTH WALL): role-honest navigation — learners never see the
  // Administration entry; the server guard is the real boundary, this
  // is presentation. Numbering stays the canonical 01-21 (the admin
  // module keeps its number whether rendered or not).
  const navItems = user?.role === 'ADMIN' ? NAV : NAV.filter((n) => n.id !== 'admin')
  const navIndexOf = (id: SocView) => NAV.findIndex((n) => n.id === id)

  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  // v250: every page/module starts at the beginning. The <main>
  // scroll container persists across view changes (only its inner
  // content remounts via key={view}), so without this reset a new
  // page opened at the previous page's end scroll position.
  const mainRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const toTop = () => {
      if (mainRef.current) {
        mainRef.current.scrollTop = 0
        mainRef.current.scrollLeft = 0
      }
      window.scrollTo(0, 0)
    }
    toTop()
    const raf = requestAnimationFrame(toTop)
    return () => cancelAnimationFrame(raf)
  }, [view])

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    if (view === 'investigations') setView('training')
  }, [view, setView])

  // v222 P1-11: record the last non-home workspace the analyst worked in,
  // so Home can offer a true "Continue where you left off" (the storage
  // key is UI state only — no progress data, safe to clear with prefs).
  useEffect(() => {
    if (view === 'home' || view === 'investigations') return
    try { if (user?.id) localStorage.setItem(`btd-last-view:${user.id}`, view) } catch { /* private mode */ }
  }, [view, user?.id])

  // ---- BATCH 12 desk-level controls: focus mode + shell density ----
  const [focusMode, setFocusMode] = useState(false)
  const [shellDensity, setShellDensity] = useState<ShellDensity>('comfort')
  const [settingsOpen, setSettingsOpen] = useState(false)
  // apply persisted motion/text-size prefs to <html> (settings drawer keys)
  useShellPrefsSync()
  useEffect(() => {
    setFocusMode(readStored(FOCUS_KEY, 'off') === 'on')
    setShellDensity(readStored(DENSITY_KEY, 'comfort') === 'compact' ? 'compact' : 'comfort')
  }, [])
  const toggleFocus = useCallback((next?: boolean) => {
    setFocusMode((cur) => {
      const v = next ?? !cur
      if (typeof localStorage !== 'undefined') localStorage.setItem(FOCUS_KEY, v ? 'on' : 'off')
      return v
    })
  }, [])
  const toggleDensity = useCallback(() => {
    setShellDensity((cur) => {
      const v: ShellDensity = cur === 'comfort' ? 'compact' : 'comfort'
      if (typeof localStorage !== 'undefined') localStorage.setItem(DENSITY_KEY, v)
      return v
    })
  }, [])
  const setDensity = useCallback((d: ShellDensity) => {
    setShellDensity(d)
    if (typeof localStorage !== 'undefined') localStorage.setItem(DENSITY_KEY, d)
  }, [])

  // v33: hash deep-link routing
  useDeepLinks()

  useCursorFX()
  useRipple()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [engineBoxOpen, setEngineBoxOpen] = useState(false)
  const [confettiFire, setConfettiFire] = useState<number | null>(null)
  // ---- v221 Live-Ops: goto-arm state (g pressed, waiting for the letter) ----
  const [gotoArmed, setGotoArmed] = useState(false)
  const gotoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const armGoto = useCallback(() => {
    setGotoArmed(true)
    if (gotoTimer.current) clearTimeout(gotoTimer.current)
    gotoTimer.current = setTimeout(() => setGotoArmed(false), 1600)
  }, [])
  useEffect(() => () => { if (gotoTimer.current) clearTimeout(gotoTimer.current) }, [])
  // BATCH 12 deviation fix: no typewriter boot line — the connect state
  // renders its static label immediately (no artificial boot delay).
  const bootLine = 'ESTABLISHING UPLINK TO DETECTION ENGINE'
  const { isDark: themeDark, toggle: toggleTheme } = useThemeToggle()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === GLOBAL_KEYBINDS.palette) {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
      // BATCH 12: Escape leaves focus mode (the one-key exit)
      if (e.key === 'Escape' && focusMode) {
        const tag = (e.target as HTMLElement | null)?.tagName
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') toggleFocus(false)
      }
      // ---- v221 Live-Ops: two-key goto (g then a module letter) ----
      // The GOTO_KEYS map is the shared source of truth (shortcuts.ts)
      // — the '?' sheet advertises the same table.
      const tgt = (e.target as HTMLElement | null)
      const tag = tgt?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tgt?.isContentEditable === true
      if (e.metaKey || e.ctrlKey || e.altKey || typing) return
      const k = e.key.toLowerCase()
      if (gotoArmed) {
        setGotoArmed(false)
        if (gotoTimer.current) { clearTimeout(gotoTimer.current); gotoTimer.current = null }
        const dest = GOTO_KEYS[k as keyof typeof GOTO_KEYS]
        if (dest) {
          e.preventDefault()
          setView(dest)
        }
        return // the armed state is consumed by exactly one key — mapped or not
      }
      if (k === 'g') armGoto()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusMode, toggleFocus, gotoArmed, armGoto, setView])

  // v26: Konami easter egg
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

  const newCount = useMemo(() => alerts.filter((a) => a.status === 'New').length, [alerts])
  // v222 P0-4: the ONE canonical counter derivation for every shell
  // surface (top bar, rail hints, heads-up context) — same
  // selector Home/Command use, so identical fields can't drift.
  const canon = useMemo(
    () => alertMetrics(alerts, { generated: autoFeed?.generated, pool: metrics?.pool }),
    [alerts, autoFeed?.generated, metrics?.pool],
  )

  // ---- v221 Live-Ops: honest shell-state derivatives ----
  // crit-edge: at least one UNSEEN Critical in the queue → the desk's
  // top edge carries the SOC-wall pulse (CSS owns the motion).
  const critEdge = useMemo(
    () => alerts.some((a) => a.status === 'New' && a.severity === 'Critical'),
    [alerts],
  )
  // engine-live: the same honesty rule the EnginePill uses
  const engineLive = engine.connected || (engine.unavailable && autoFeed?.active)

  const labXp = useLabXp()
  const totalXp = (progress?.xp ?? 0) + labXp
  const totalLevel = levelFor(totalXp)
  const rankName = totalLevel?.name ?? null

  // rail live hints — REAL per-module numbers, swapped in on hover
  // (lives after totalXp by necessity — the hint strings read it)
  const railHints = useMemo(() => {
    const h: Partial<Record<SocView, string>> = {}
    if (ready) {
      if (progress) h.home = `streak ${progress.streak ?? 0} · ${totalXp} xp`
      if (metrics) h.dashboard = `${canon.open} open · ${metrics.activeIncidents} active · ${canon.totalSeen} pool`
      const openNew = alerts.filter((a) => a.status === 'New')
      const oldestSec = openNew.length
        ? Math.max(0, Math.round((Date.now() - Math.min(...openNew.map((a) => new Date(a.createdAt).getTime()))) / 1000))
        : 0
      h.triage = openNew.length ? `${canon.newCount} new · oldest ${fmtDur(oldestSec)}` : 'queue clear'
      const openInc = incidents.filter((i) => i.status !== 'Closed').length
      h.incidents = openInc ? `${openInc} open` : 'no open incidents'
    }
    return h
  }, [ready, progress, metrics, alerts, newCount, incidents, totalXp, canon])

  const juiceActive = ready && !!progress
  const xpGain = useXpJuice(totalXp, juiceActive)
  const [rankUp, setRankUp] = useState<string | null>(null)
  const prevRank = useRef<string | null>(null)
  useEffect(() => {
    if (!juiceActive || !rankName) return
    const prev = prevRank.current
    prevRank.current = rankName
    if (prev && prev !== rankName) {
      const raf = requestAnimationFrame(() => {
        setRankUp(rankName)
        setConfettiFire(Date.now())
      })
      return () => cancelAnimationFrame(raf)
    }
  }, [juiceActive, rankName, setRankUp, setConfettiFire])

  useEffect(() => {
    if (!rankUp) return
    const t = setTimeout(() => setRankUp(null), 5000)
    return () => clearTimeout(t)
  }, [rankUp])

  // v221 Live-Ops: the rank-up fanfare rides the same celebration
  // (opt-in via the Settings > Sound cues row — off by default)
  useEffect(() => {
    if (rankUp) cueRankUp()
  }, [rankUp])

  const [bootSlow, setBootSlow] = useState(false)
  useEffect(() => {
    if (ready) { setBootSlow(false); return }
    const t = setTimeout(() => setBootSlow(true), 20000)
    return () => clearTimeout(t)
  }, [ready])

  const groups = Array.from(new Set(navItems.map((n) => n.group)))
  const currentNav = navItems.find((n) => n.id === view)
  // S-07 contract: the context bar keeps its route wiring — but per the
  // design-sweep audit the raw hash is an internal label, so it rides the
  // crumb as a hover tooltip + screen-reader text instead of a visible chip.
  const routeHash = ROUTES[view]

  // BlueTeamDeck: seat/estate chips for the contextbar (real store values)
  const seatSpec = SEATS[(seatMode as keyof typeof SEATS) in SEATS ? (seatMode as keyof typeof SEATS) : 'MIXED']
  const estateSpec = estateMode !== 'all_rotating' ? ESTATES[estateMode as keyof typeof ESTATES] : null

  // v222 P1-6 (SEARCH DEPTH): the palette searches what its trigger
  // promises — modules, ALERTS and LESSONS. The lesson index is fetched
  // once (compact route, no curriculum in the shell bundle); alert items
  // deep-link into Triage via the store selection; lesson items open the
  // exact lesson in Academy via academySeed.
  const [lessonIndex, setLessonIndex] = useState<Array<{ id: string; title: string; track: string; mins: number }>>([])
  useEffect(() => {
    let alive = true
    fetch('/api/soc/academy/lessons-index').then((r) => r.json()).then((d) => {
      if (alive && Array.isArray(d?.lessons)) setLessonIndex(d.lessons)
    }).catch(() => { /* the palette still works without lesson depth */ })
    return () => { alive = false }
  }, [])

  const paletteItems: PaletteItem[] = [
    ...navItems.map((n) => ({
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
      id: 'act-guide-toggle',
      label: progress?.guidedMode ? 'Guide mode: turn OFF (exam conditions)' : 'Guide mode: turn ON (teaching)',
      group: 'Actions',
      keywords: 'guide mode teaching hints coach learn exam conditions how it works investigate',
      icon: <BookOpen className="h-4 w-4" />,
      hint: progress?.guidedMode ? 'ON' : 'OFF',
      run: () => {
        const next = !(progress?.guidedMode ?? true)
        if (next) void import('./guide-overlay').then((m) => m.reopenGuide(view))
        void act({ type: 'guided-mode', enabled: next })
      },
    },
    {
      id: 'act-guide-reopen',
      label: 'Re-open this module\'s guide',
      group: 'Actions',
      keywords: 'guide overlay teaching card reopen dismiss how it works investigate',
      icon: <BookOpen className="h-4 w-4" />,
      hint: 'guide',
      run: () => { void import('./guide-overlay').then((m) => m.reopenGuide(view)) },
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
      hint: (engine.effectiveTier?.key ?? engine.intensity) === i.key ? 'current' : undefined,
      run: () => setIntensity(i.key),
    })),
    // ---- v222 P1-6: OPEN ALERTS — the newest 40, searchable by title/desc ----
    ...alerts.slice(0, 40).map((a) => ({
      id: `alert-${a.id}`,
      label: a.title || a.id,
      group: 'Alerts',
      keywords: `${a.id} ${a.severity} ${a.category ?? ''} ${a.description ?? ''}`,
      icon: <Radar className="h-4 w-4" />,
      hint: a.severity,
      run: () => { selectAlert(a.id); setView('triage') },
    })),
    // ---- v222 P1-6: ACADEMY LESSONS — deep-open the exact lesson ----
    ...lessonIndex.map((l) => ({
      id: `lesson-${l.id}`,
      label: l.title,
      group: 'Academy',
      keywords: `lesson study learn ${l.track} ${l.mins} min`,
      icon: <GraduationCap className="h-4 w-4" />,
      hint: l.track,
      run: () => { setView('academy'); setAcademySeed({ lessonId: l.id, trackCode: l.track }) },
    })),
  ]

  // BATCH 12 deviation fix: the live ticker marquee is retired — the
  // latest-10 alerts live in the notifications bell and Command Center,
  // and the Critical pill in the context bar links into Triage.

  return (
    <>
      {/* skip-to-content — one keystroke past the shell (Section 4) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:border focus:border-sd-orange-btn focus:bg-sd-surface focus:px-3 focus:py-2 focus:text-[12px] focus:font-bold focus:text-sd-ink"
      >
        Skip to content
      </a>
    <div
      data-shell={focusMode ? 'focus' : 'desk'}
      data-density={shellDensity}
      data-critedge={critEdge ? '1' : undefined}
      data-engine-live={engineLive ? '1' : undefined}
      className="relative flex h-dvh flex-col overflow-hidden bg-transparent font-sans text-sd-ink"
    >
      {/* v221 Live-Ops: the ambient desk layer — drifting glows + faint
          grid + engine scanline + critical-edge pulse. CSS-owned motion,
          aria-hidden, gone under data-motion=off and reduced-motion. */}
      <div aria-hidden className="desk-ambient" />
      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} items={paletteItems} />
      <ShortcutsOverlay />
      {ready ? <CopilotDrawer /> : null}
      {mounted ? <VoiceHub /> : null}
      <Confetti fire={confettiFire} />
      {ready ? <OnboardingTour /> : null}
      {focusMode ? (
        <div className="animate-fade-up pointer-events-none fixed left-1/2 top-3 z-50 -translate-x-1/2">
          <span className="kbd-sd font-mono text-[10px] text-sd-sec">FOCUS MODE · Esc to exit</span>
        </div>
      ) : null}
      {gotoArmed ? (
        <div className="animate-fade-up pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2">
          <span className="kbd-sd font-mono text-[10px] text-sd-cobalt-text" data-testid="goto-armed">
            GOTO · h c t i n l v p s a r
          </span>
        </div>
      ) : null}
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

      {/* ---------- shellhead: topbar + contextbar (BlueTeamDeck) ---------- */}
      <div className="glass z-30 shrink-0 border-b">
        <header className="flex h-[52px] items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <div className="flex shrink-0 items-center gap-2">
            <RangeMark className="h-8 w-8 shrink-0 text-sd-ink sm:h-9 sm:w-9" />
            <div className="leading-tight">
              <div className="whitespace-nowrap text-[15px] font-extrabold tracking-tight text-sd-ink">BlueTeam<span className="text-sd-orange-btn">Deck</span></div>
              <div className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sec-mid sm:block">Learn the desk. Work the signal.</div>
            </div>
          </div>

          <div className="mx-1 hidden h-6 w-px bg-sd-line md:block" />

          {/* global search trigger → the palette */}
          <button
            onClick={() => setPaletteOpen(true)}
            aria-label="Search modules, alerts, lessons… (Ctrl K)"
            className="press glass-btn ml-auto flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-md border px-0 text-left text-[12px] text-sd-sec-mid hover:text-sd-sec-strong md:ml-0 md:w-[min(360px,32vw)] md:min-w-[220px] md:justify-start md:px-3"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden whitespace-nowrap md:inline">Search</span>
            <kbd className="kbd-sd ml-auto hidden shrink-0 md:inline">Ctrl K</kbd>
          </button>

          {/* Engine pill — 6 honest states, click reconnects */}
          <div className="hidden md:block">
            <EnginePill
              connected={engine.connected}
              unavailable={engine.unavailable}
              everConnected={engine.everConnected}
              autoFeed={autoFeed}
              streamOnline={streamOnline}
              onClick={() => { reconnectEngine(); reconnectStream() }}
            />
          </div>

          {/* analyst identity — animated rank ring (BlueTeamDeck) */}
          {totalLevel ? <XpRing xp={totalXp} level={totalLevel} gain={xpGain} /> : null}

          {/* v223 account chip — the signed-in identity + role; click opens
              Profile (v224), the full own-record surface. The chip never
              renders for an unauthenticated visitor (the server wall has
              already redirected those to the landing page). */}
          {user ? (
            <button
              onClick={() => setView('profile')}
              aria-label="Open my profile"
              data-tip={`${user.displayName ?? user.email ?? user.username} · ${user.isGuest ? 'Guest' : user.role === 'ADMIN' ? 'Admin' : 'Learner'} · click for your full record`}
              data-testid="topbar-account-chip"
              className="press tip glass-inset hidden h-8 items-center gap-1.5 rounded-md border border-sd-line/60 px-2 font-mono text-[9px] uppercase tracking-wider text-sd-sec transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-ink-2 sm:flex"
            >
              <UserRound className="h-3 w-3" aria-hidden />
              <span className="max-w-[130px] truncate">{user.displayName ?? user.email ?? user.username}</span>
              {user?.isGuest ? <span className="rounded bg-sd-cobalt/15 px-1 text-sd-cobalt-text">guest</span> : user?.role === 'ADMIN' ? <span className="rounded bg-sd-orange-btn/15 px-1 text-sd-orange-ink">admin</span> : <span className="rounded bg-sd-cobalt/15 px-1 text-sd-cobalt-text">learner</span>}
            </button>
          ) : null}
          <NotifBell />
          <GuidePin />
          <ThemeToggle />
          {/* Settings — the Section 4 settings surface (drawer) */}
          <button
            onClick={() => setSettingsOpen(true)}
            aria-label="Open desk settings"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            data-tip="Settings"
            className="press tip glass-inset flex h-8 w-8 items-center justify-center rounded-md border border-sd-line/60 text-sd-sec transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-ink-2"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden />
          </button>
          {user ? (
            <button
              onClick={() => {
                void fetch('/api/soc/auth', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ action: 'logout' }),
                }).finally(() => { clearAccountBrowserCache(); window.location.href = '/login' })
              }}
              aria-label="Log out"
              data-tip="Log out"
              data-testid="topbar-logout"
              className="press tip glass-inset flex h-8 items-center gap-1 rounded-md border border-sd-line/60 px-2 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec transition-colors hover:border-sd-sevcrit-btn/50 hover:text-sd-sevcrit"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden lg:inline">Logout</span>
            </button>
          ) : null}
          <Clock />
        </header>

        {user?.isGuest ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-sd-cobalt/30 bg-sd-cobalt/10 px-3 py-1.5 text-[11.5px] sm:px-4" role="status">
            <span className="font-bold">Guest profile</span>
            <span className="text-sd-sec-mid">{user.guestAllowedModules?.length ? `This link is limited to: ${user.guestAllowedModules.map((id) => navItems.find((n) => n.id === id)?.label ?? id).join(', ')}. Other modules answer "not available on this guest link".` : 'Full learner access to check all modules — temporary and isolated, not the admin account.'}{user.guestExpiresAt ? ` Expires ${new Date(user.guestExpiresAt).toLocaleString()}.` : ''}</span>
            <button
              className="ml-auto rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 text-[10px] font-semibold hover:border-sd-cobalt-deep/50"
              onClick={async () => {
                const note = window.prompt('Feedback for the admin — what did you try, what worked, what was confusing?')
                if (!note?.trim()) return
                const r = await fetch('/api/soc/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'feedback', tried: note.trim() }) })
                window.alert(r.ok ? 'Feedback sent to the admin. Thank you.' : 'Feedback could not be sent — please try again.')
              }}
            >
              Send feedback to admin
            </button>
          </div>
        ) : null}

        <SettingsDrawer
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          density={shellDensity}
          onDensityChange={setDensity}
        />

        {/* contextbar — the desk's address bar: crumb · seat/estate · route */}
        <div className="sd-focus-hide flex flex-wrap items-center gap-2 border-t border-sd-line/70 bg-sd-surface/50 px-3 py-1.5 text-[11.5px] sm:px-4" aria-label="Case context bar">
          <span className="font-extrabold tracking-tight text-sd-ink-2" title={routeHash} data-route-hash={routeHash}>{currentNav ? currentNav.label : 'Home'}</span>
          <span className="sr-only">Current route {routeHash}</span>
          {/* seat lane — real store value, rides every state request.
              v222 P1-2/P1-4: THE one seat selector (the triage pills were the
              duplicate, now retired); the mix teaching tooltips ride the
              options. */}
          <label className="flex items-center gap-1.5 text-sd-sec-mid" title="Seat mix — the at-level/adjacent training ratio the queue serves">
            <span className="hidden sm:inline">Seat</span>
            <span className="font-mono text-sd-sec-dim sm:hidden">S</span>
            <select
              aria-label="Seat mode"
              value={seatMode}
              onChange={(e) => setSeatMode(e.target.value)}
              className="h-8 max-w-[112px] cursor-pointer rounded border border-sd-line bg-sd-surface px-1.5 text-[12px] font-semibold text-sd-ink-2 sm:max-w-none"
            >
              <option value="MIXED" title="Balanced legacy queue">Mixed</option>
              <option value="L1_60_40" title="L1 seat: 60% at-level + 40% adjacent (30% L2 + 10% L3·basic)">L1 · 60/40</option>
              <option value="L2_50_50" title="L2 seat: 50% at-level + 50% adjacent">L2 · 50/50</option>
              <option value="L3_20_80" title="L3 seat: 20% escalations + 80% deep/stealth + chains">L3 · 20/80</option>
            </select>
          </label>
          {/* estate lane — real store value (THE one estate selector) */}
          <label className="flex items-center gap-1.5 text-sd-sec-mid" title="Company estate — pin the queue to one estate, or rotate across all six">
            <span className="hidden sm:inline">Estate</span>
            <span className="font-mono text-sd-sec-dim sm:hidden">E</span>
            <select
              aria-label="Company estate"
              value={estateMode}
              onChange={(e) => setEstateMode(e.target.value as EstateMode)}
              className="h-8 max-w-[132px] cursor-pointer sm:max-w-[180px] rounded border border-sd-line bg-sd-surface px-1.5 text-[11px] font-semibold text-sd-ink-2"
            >
              <option value="all_rotating" title="Rotates across all six estates, every alert tagged with its company">All estates · rotating</option>
              {Object.values(ESTATES).map((es) => <option key={es.key} value={es.key} title={`Pin the queue to the ${es.key} company estate`}>{es.key}</option>)}
            </select>
          </label>
          {/* engine-generated count + estate context (honest, live) */}
          {autoFeed?.active && view !== 'profile' && view !== 'home' ? (
            <span className="sev-chip ok hidden lg:inline-flex" title={`${SHARED_FLOOR_LABEL}. ${metricsDenominator(canon)}`}>Shared floor · {canon.generated} generated</span>
          ) : null}
          {/* shift window + estate context (honest, live) */}
          {shift?.active && view !== 'profile' ? (
            <span className="sev-chip high hidden lg:inline-flex">◆ shared shift window open</span>
          ) : null}
          <span className="ml-auto hidden items-center gap-2 text-sd-sec-mid md:flex">
            {estateSpec ? <span className="font-mono text-[10.5px]">{estateSpec.domain}</span> : null}
            {seatSpec ? <span className="font-mono text-[10.5px]">{seatSpec.label}</span> : null}
          </span>
        </div>
      </div>


      {/* ---------- Mobile nav strip ---------- */}
      <nav className="sd-focus-hide glass z-10 flex shrink-0 gap-1 overflow-x-auto border-b px-2 py-1.5 lg:hidden" aria-label="Sections">
        {navItems.map((n, i) => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            onMouseEnter={() => { if (n.id === 'training') prefetchTrainingLab(); warmView(n.id) }}
            onFocus={() => { if (n.id === 'training') prefetchTrainingLab(); warmView(n.id) }}
            data-view={n.id}
            aria-current={view === n.id ? 'page' : undefined}
            className={cn(
              'press flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors',
              view === n.id
                ? 'border-sd-cobalt-btn bg-sd-surface text-sd-cobalt-text'
                : 'border-transparent text-sd-sec hover:bg-sd-line/60 hover:text-sd-ink-2',
            )}
          >
            {n.label}
            {n.id === 'triage' && newCount > 0 ? (
              <span className="rounded-full bg-sd-sevcrit-btn px-1.5 text-[9px] font-bold text-white" title={SHARED_FLOOR_LABEL} aria-label={`${newCount} shared new alerts`}>{newCount} shared</span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="z-10 flex min-h-0 flex-1">
        {/* ---------- Desktop rail — numbered 01–21 (BlueTeamDeck) ---------- */}
        <aside className="sd-focus-hide glass rail-wrap hidden w-60 shrink-0 flex-col overflow-y-auto border-r py-3 lg:flex" aria-label="Navigation">
          {view === 'profile' ? (
            <div className="mx-3 mb-2 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec-mid">
              <span className="eyebrow !text-[9px]">Personal profile</span>
              <p className="mt-1">This page shows only your account. Live queue, SLA and generated counts live on the shared simulation floor (Command Center / Alert Triage), not in your record.</p>
            </div>
          ) : ready ? (
            <>
              <div className="mx-3 mb-1 font-mono text-[9px] uppercase tracking-wider text-sd-sec-dim" title={SHARED_FLOOR_LABEL}>Shared simulation floor</div>
              <RateSpark alerts={alerts} />
              <SlaGauge />
            </>
          ) : null}
          {groups.map((grp) => (
            <div key={grp} className="mb-0.5">
              <div className="navgroup">{grp}</div>
              {navItems.map((n, i) => ({ ...n, n0: i })).filter((n) => n.group === grp).map((n) => (
                <button
                  key={n.id}
                  onClick={() => setView(n.id)}
                  onMouseEnter={() => { if (n.id === 'training') prefetchTrainingLab(); warmView(n.id) }}
                  onFocus={() => { if (n.id === 'training') prefetchTrainingLab(); warmView(n.id) }}
                  data-view={n.id}
                  aria-current={view === n.id ? 'page' : undefined}
                  className="rail-btn mx-2 mb-0.5 w-[calc(100%-1rem)]"
                >
                  <span className="min-w-0 truncate">{n.label}</span>
                  {/* v221 Live-Ops: hover swaps icon (or new-count badge)
                      for the module's REAL live numbers — the rail becomes
                      a live ops board, not just navigation */}
                  {n.id === 'triage' && newCount > 0 ? (
                    <span className="rm rm-badge !text-[10px] font-bold text-sd-sevcrit" title={SHARED_FLOOR_LABEL}>{newCount} shared new</span>
                  ) : (
                    <n.icon className="rm rm-ico h-3.5 w-3.5 shrink-0 text-sd-sec-mid" aria-hidden />
                  )}
                  {railHints[n.id] ? <span className="rm rm-hint">{railHints[n.id]}</span> : null}
                </button>
              ))}
            </div>
          ))}

          {/* sidefoot — seat · estate · streak + the engine box */}
          <div className="mt-auto px-3 pb-2 pt-3">
            <div className="mb-2 border-t border-sd-line/70 pt-2 text-[11px] text-sd-sec-mid">
              <p className="flex items-center gap-1.5 font-mono">
                <Flame
                  className={cn('h-3 w-3 shrink-0', (progress?.streak ?? 0) >= 3 ? 'flame-flicker text-sd-orange-btn' : 'text-sd-sec-dim')}
                  aria-hidden
                />
                Seat <strong className="text-sd-sec-strong">{seatSpec?.label ?? 'Mixed'}</strong> · Estate <strong className="text-sd-sec-strong">{estateSpec ? estateSpec.key.replaceAll('_', ' ') : 'All estates'}</strong>
              </p>
              <p>Streak <strong className="text-sd-sec-strong">{progress?.streak ?? 0}</strong> · XP <strong className="font-mono tabular-nums text-sd-sec-strong"><CountUp to={totalXp} /></strong></p>
            </div>
            {view !== 'profile' ? (<>
            <button
              onClick={() => setEngineBoxOpen((v) => !v)}
              aria-expanded={engineBoxOpen}
              title={engineBoxOpen ? 'Hide engine telemetry' : 'Detection engine telemetry — generated alerts, uptime, clients, queue mix, alert volume'}
              className="glass-inset flex w-full items-center gap-2 rounded-md border border-sd-line px-2.5 py-1.5 text-left text-[10px] leading-relaxed text-sd-sec-mid transition-colors hover:border-sd-sec-dim hover:text-sd-sec-strong"
            >
              <Activity className="h-3 w-3 shrink-0 text-sd-sec-mid" aria-hidden />
              <span className="font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">Engine</span>
              <span className="min-w-0 flex-1 truncate">
                {engine.unavailable ? (
                  streamOnline && autoFeed?.active ? (
                    <span className="text-sd-mint/90">on · live · <span className="font-mono">{autoFeed.generated}</span> alerts</span>
                  ) : autoFeed?.active ? (
                    <span className="text-sd-mint/90">auto feed · <span className="font-mono">{autoFeed.generated}</span> alerts</span>
                  ) : (
                    <span className="text-sd-sevhigh/90">no companion engine · HTTP feed</span>
                  )
                ) : (
                  <>
                    <span className="font-mono text-sd-cobalt">{engine.generated}</span> alerts · <span className="font-mono text-sd-cobalt">{fmtDur(engine.uptimeSec)}</span>
                  </>
                )}
                {engine.mix && engine.mix.noise + engine.mix.attack + engine.mix.campaign > 0 ? (
                  <span className="text-sd-sec-dim"> · {engine.mix.noise}N/{engine.mix.attack}A/{engine.mix.campaign}C</span>
                ) : null}
              </span>
              <ChevronDown className={cn('h-3 w-3 shrink-0 text-sd-sec-mid transition-transform', engineBoxOpen && 'rotate-180')} aria-hidden />
            </button>
            {engineBoxOpen ? (
              <div className="glass-inset mt-1 rounded-md border border-sd-line p-2.5 text-[10px] leading-relaxed text-sd-sec-mid">
                <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">Detection Engine</div>
                {engine.unavailable ? (
                  streamOnline && autoFeed?.active ? (
                    <div className="mb-1.5 rounded border border-sd-mint-deep bg-sd-mint-wash/30 px-1.5 py-1 leading-snug text-sd-mint-text">Engine ON — the platform detection brain ticks server-side and PUSHES every new alert + telemetry event the moment it lands over a persistent stream (no refresh, no poll batches).</div>
                  ) : autoFeed?.active ? (
                    <div className="mb-1.5 rounded border border-sd-mint-deep bg-sd-mint-wash/30 px-1.5 py-1 leading-snug text-sd-mint-text">Built-in auto feed is live — the platform generates this queue itself over HTTP polling (no companion engine process needed). The live push stream is connecting…</div>
                  ) : (
                    <div className="mb-1.5 rounded border border-sd-sevhigh-text bg-sd-sevhigh-ink/30 px-1.5 py-1 leading-snug text-sd-sevhigh">No companion engine on this host (serverless) — the platform streams live state over HTTP. The live feed reconnects automatically when available.</div>
                  )
                ) : null}
                <div>generated <span className="font-mono text-sd-cobalt">{engine.generated}</span> alerts</div>
                <div>uptime <span className="font-mono text-sd-cobalt">{fmtDur(engine.uptimeSec)}</span></div>
                <div>clients <span className="font-mono text-sd-cobalt">{engine.clients}</span></div>
                {engine.mix && engine.mix.noise + engine.mix.attack + engine.mix.campaign > 0 ? (
                  <div className="mt-1">queue mix <span className="font-mono text-sd-sec">{engine.mix.noise}N / {engine.mix.attack}A / {engine.mix.campaign}C</span></div>
                ) : null}
                {engine.intensities.length ? (
                  <div className="mt-2 border-t border-sd-line pt-2">
                    <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-sd-sec-mid">Alert volume</div>
                    <Segmented
                      options={engine.intensities}
                      active={engine.effectiveTier?.key ?? engine.intensity}
                      onSelect={setIntensity}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
            </>) : null}
          </div>
        </aside>

        {/* ---------- Main content ---------- */}
        <main ref={mainRef} id="main-content" className="min-w-0 flex-1 overflow-y-auto" role="main">
          {!ready ? (
            <div className="flex h-full flex-col items-center justify-center gap-4">
              <BootSplash headline={bootLine} />
              {bootSlow ? (
                <div className="glass-inset flex max-w-md flex-col items-center gap-2 rounded-md border border-sd-line px-5 py-4 text-center">
                  <p className="text-xs leading-relaxed text-sd-sec">
                    Still connecting — the serverless platform is waking a fresh instance. This can take a few seconds after a new deployment or a quiet period.
                  </p>
                  <button
                    onClick={() => void refresh()}
                    className="press rounded-md border border-sd-orange-btn/60 bg-sd-orange-btn/10 px-3 py-1.5 text-xs font-bold text-sd-orange-ink hover:bg-sd-orange-btn/20"
                  >
                    Retry connection
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div key={view} className="view-sweep mx-auto max-w-[1600px] p-3 sm:p-4 lg:p-5">
              {view !== 'investigations' ? <GuideOverlay view={view} /> : null}
              {view !== 'investigations' && view !== 'home' ? <GuideHint view={view} /> : null}
              <div className="mt-3 space-y-3">
                <ModuleBoundary view={view}>{view === 'home' ? <HomeView /> : null}
                {view === 'dashboard' ? <DashboardView /> : null}
                {view === 'triage' ? <TriageView /> : null}
                {view === 'incidents' ? <IncidentsView /> : null}
                {view === 'network' ? <NetworkView /> : null}
                {view === 'intel' ? <IntelView /> : null}
                {view === 'detections' ? <DetectionsView /> : null}
                {view === 'sigma' ? <SigmaConsole /> : null}
                {view === 'vulns' ? <VulnsView /> : null}
                {view === 'playbooks' ? <PlaybooksView /> : null}
                {view === 'terminal' ? <><TerminalView /><AnalystWorkbench /></> : null}
                {view === 'academy' ? <AcademyView /> : null}
                {view === 'frameworks' ? <FrameworksView /> : null}
                {view === 'career' ? <CareerView /> : null}
                {view === 'training' ? <TrainingView /> : null}
                {view === 'aar' ? <AarView /> : null}
                {view === 'hunt' ? <HuntView /> : null}
                {view === 'mail' ? <MailView /> : null}
                {view === 'coldcase' ? <ColdcaseView /> : null}
                {view === 'interview' ? <InterviewView /> : null}
                {view === 'profile' ? <ProfileView /> : null}</ModuleBoundary>
                {view === 'admin' ? <AdminView /> : null}
                <ModuleConclusionLab module={view} guideMode={guideMode} />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* v221 Live-Ops: the heads-up signal rail (bottom-right) */}
      <SignalHeadsUp focusMode={focusMode} />
    </div>
    </>
  )
}
