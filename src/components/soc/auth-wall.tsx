'use client'

// ============================================================
// v223 (AUTH WALL) — the public boundary surfaces: the landing
// page, the login page, the signup page. BlueTeamDeck identity
// (warm-paper light / stepped-ink dark), both themes, desktop-first
// with mobile collapse, reduced-motion honoured, focus-visible
// states on every control, forms fully keyboard-operable, errors
// announced inline.
//
// The three doors:
//   • email + password (always available)
//   • Continue with Google (only when configured — honest hidden state)
//   • Continue with Apple  (only when configured — honest hidden state)
// ============================================================

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Activity, Archive, ArrowRight, Check, Eye, EyeOff,
  GraduationCap, Mail, Mic, Moon, Network, Radar, ShieldCheck,
  Sun, Target, Terminal, TrendingUp, Zap,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { RangeMark } from './logo'
import { PointerRimTracker, ScrollProgressBar, ScrollRevealObserver } from './motion-engine'
import { cn } from '@/lib/utils'
import {
  bindAccountBrowserCache, clearAccountBrowserCache, signedInAsLabel,
  type AccountIdentity,
} from '@/lib/soc/account-scope'

const emptySubscribe = () => () => {}

function FrontThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)
  const isDark = mounted ? resolvedTheme === 'dark' : true
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="btd-front-ghost btd-front-theme-btn"
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      <span key={isDark ? 'dark' : 'light'} className="animate-icon-swap inline-flex items-center justify-center">
        {isDark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
      </span>
    </button>
  )
}

/* ---------------- combined front home + login design ----------------
   v10 Graphite & Paper + Dynamic Motion upgrade:
   • Frosted sticky header with live hairline scroll progress bar
   • Staggered headline rise + pointer-tracked architectural rim sheen
   • Equal-height interactive Proof Board with live verdict fill meter
   • Interactive 12-workspace explorer with cross-fading live preview
   • Anchored header and mode-aware copy on /login and /signup */

const ROTATOR_LINES = ['Search the evidence', 'Challenge the story', 'Prove the verdict']

const WORKSPACE_ITEMS = [
  { label: 'Alert Triage', icon: Radar, group: 'Operations', desc: 'Work realistic queued alerts across 1,247 templates: gather pivots, check change tickets, pin evidence, and commit calibrated verdicts.' },
  { label: 'Identity Vault', icon: ShieldCheck, group: 'Operations', desc: 'Inspect sign-in logs, session replays, MFA fatigue, conditional access policies, and risky service principals.' },
  { label: 'Mail & Malware', icon: Mail, group: 'Intelligence', desc: 'Examine raw RFC 5322 headers, SPF/DKIM/DMARC alignment, thread hijacks, QR lures, and dropped payload hashes.' },
  { label: 'Network Monitor', icon: Activity, group: 'Operations', desc: 'Spot C2 beacons, QUIC periodicity, DNS anomalies, lateral movement, and east-west baseline deviations.' },
  { label: 'Threat Hunt', icon: Target, group: 'Intelligence', desc: 'Run hypothesis-driven hunts against live estate telemetry and document cited evidence rows before closing.' },
  { label: 'Sigma Rules', icon: Zap, group: 'Intelligence', desc: 'Author, validate, and tune detection rules while tracking false-positive rates and MITRE ATT&CK coverage.' },
  { label: 'Cold Cases', icon: Archive, group: 'Operations', desc: 'Reopen archived investigations, compare historical chains, and uncover missed persistence or scope.' },
  { label: 'Link Analysis', icon: Network, group: 'Operations', desc: 'Pivot interactively across connected hosts, accounts, IPs, domains, hashes, and multi-stage attack chains.' },
  { label: 'SIEM Terminal', icon: Terminal, group: 'Process', desc: 'Query raw structured events with SPL/KQL-style workflows to confirm or falsify every claim yourself.' },
  { label: 'Academy', icon: GraduationCap, group: 'Learn', desc: 'Structured lessons, labs, and certification-mode exams covering core SOC tracks with verifiable credentials.' },
  { label: 'Interview Room', icon: Mic, group: 'Learn', desc: 'Practice L1, L2, and L3 technical rounds with an interactive AI interviewer and structured feedback.' },
  { label: 'Career Progress', icon: TrendingUp, group: 'Learn', desc: 'Track XP, rank progression, daily streaks, verdict calibration, and role readiness over time.' },
] as const

function FrontLoader() {
  return null
}

function Rotator() {
  const [idx, setIdx] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setIdx((v) => (v + 1) % ROTATOR_LINES.length), 2600)
    return () => clearInterval(t)
  }, [])
  return (
    <p className="btd-front-rotator" aria-live="polite">
      <span key={idx} className="btd-front-rotator-line">{ROTATOR_LINES[idx]}<span className="btd-front-dot">.</span></span>
    </p>
  )
}

const PROOF_SAMPLE: { head: string; cls: string; items: [string, string][] }[] = [
  { head: 'FOR', cls: 'for', items: [
    ['Second sign-in: unmanaged device, MFA not satisfied.', 'Identity log · minutes after first sign-in'],
  ] },
  { head: 'AGAINST', cls: 'against', items: [
    ['No travel record and no VPN exit explains the location.', 'Checked before any verdict is allowed'],
  ] },
  { head: 'UNKNOWN', cls: 'unknown', items: [
    ['What the second session opened is not yet scoped.', 'Session activity still to search'],
  ] },
]

function ProofPreview() {
  const [pinned, setPinned] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setPinned((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })
  const ratio = Math.min(1, pinned.size / 3)
  const ready = pinned.size > 0
  return (
    <div className="btd-front-proof" data-rim>
      <div className="btd-front-proof-head">
        <div>
          <p className="btd-front-proof-kicker">Alert Triage · Live queue · Critical</p>
          <h3>Impossible travel sign-in</h3>
          <p>Two successful sign-ins, far apart, minutes apart. Prove what happened.</p>
        </div>
        <span className="btd-front-sample">SAMPLE — NOT LIVE</span>
      </div>
      <div className="btd-front-board">
        {PROOF_SAMPLE.map((col) => (
          <div key={col.head} className={`btd-front-col ${col.cls}`}>
            <h4>{col.head}</h4>
            {col.items.map(([title, sub]) => {
              const id = `${col.head}:${title}`
              const on = pinned.has(id)
              return (
                <button key={id} type="button" className="btd-front-ev" aria-pressed={on} onClick={() => toggle(id)}>
                  {on ? <span className="btd-front-pin"><Check className="mr-1 inline h-3 w-3" aria-hidden />PINNED</span> : null}
                  <span>{title}</span>
                  <small>{sub}</small>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="btd-front-verdict" data-ready={ready ? 'true' : 'false'}>
        <div>
          <b>{pinned.size === 0 ? 'No evidence pinned yet' : `${pinned.size} of 3 pieces of evidence pinned`}</b>
          <span>{pinned.size === 3 ? 'All evidence reviewed — ready to run falsification check.' : 'Click cards above to pin proof and unlock verdict.'}</span>
        </div>
        <span className="btd-front-lock">{pinned.size === 0 ? 'Prove your verdict · LOCKED' : pinned.size === 3 ? 'Complete · READY' : 'Ready to falsify'}</span>
        <div className="btd-front-verdict-meter" aria-hidden>
          <div className="btd-front-verdict-fill" style={{ transform: `scaleX(${ratio.toFixed(3)})` }} />
        </div>
      </div>
    </div>
  )
}

export function LandingView() {
  const router = useRouter()
  const [providers, setProviders] = useState<{ google: boolean; apple: boolean }>({ google: false, apple: false })
  const [activeWs, setActiveWs] = useState(0)
  useEffect(() => {
    fetch('/api/soc/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setProviders({ google: !!d?.providers?.google, apple: !!d?.providers?.apple }))
      .catch(() => { /* provider buttons stay hidden on a failed probe */ })
  }, [])
  const go = (path: string) => {
    try {
      const ret = window.location.hash && window.location.hash.startsWith('#/')
        ? window.location.hash.slice(1)
        : ''
      if (ret) sessionStorage.setItem('btd-auth-return', ret)
    } catch { /* private mode */ }
    router.push(path)
  }
  const words = ['Learn', 'investigation', 'by', 'proving', 'verdicts,']
  const selectedWs = WORKSPACE_ITEMS[activeWs] ?? WORKSPACE_ITEMS[0]
  const SelectedIcon = selectedWs.icon

  return (
    <div className="btd-front">
      <FrontLoader />
      <ScrollRevealObserver />
      <PointerRimTracker />
      <header className="btd-front-header">
        <div className="btd-front-wrap btd-front-bar">
          <Link href="/" className="btd-front-brand">
            <RangeMark className="btd-front-brand-seal" />
            <span><b>BlueTeamDeck</b><small>SOC analyst training</small></span>
          </Link>
          <div className="btd-front-nav-links">
            <FrontThemeToggle />
            <button type="button" className="btd-front-ghost" onClick={() => go('/login')}>Log in</button>
            <button type="button" className="btd-front-ghost" onClick={() => go('/signup')}>
              <span className="hidden sm:inline">Create account</span>
              <span className="sm:hidden">Sign up</span>
            </button>
          </div>
        </div>
        <ScrollProgressBar />
      </header>
      <main className="btd-front-wrap">
        <div className="btd-front-hero">
          <div>
            <p className="btd-front-eyebrow">Hands-on SOC training</p>
            <h1 className="btd-front-h1">
              {words.map((w, i) => (
                <span key={w + i}>
                  <span className="btd-front-w" style={{ animationDelay: `${i * 0.055}s` }}>{w}</span>{' '}
                </span>
              ))}
              <span className="btd-front-w btd-front-signal" style={{ animationDelay: '0.3s' }}>not guessing them.</span>
            </h1>
            <p className="btd-front-lede">Work real-style alerts the way a SOC analyst does: search the evidence yourself, pin the proof for and against, then commit your verdict.</p>
            <ul className="btd-front-chips">
              <li>Guided or solo mode</li>
              <li>Academy + exams</li>
              <li>Interview practice</li>
            </ul>
            <div className="btd-front-cta">
              <button type="button" className="btd-front-btn-main cta-glide" onClick={() => go('/signup')}>
                Start learning <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
              </button>
              <button type="button" className="btd-front-btn-alt" onClick={() => go('/login')}>Log in</button>
            </div>
            <p className="btd-front-signin-note">
              {providers.google || providers.apple ? 'Email, Google or Apple sign-in.' : 'Email sign-in.'}{' '}
              Certificates verifiable at <Link href="/verify">/verify</Link>.
            </p>
          </div>
          <ProofPreview />
        </div>

        <section className="btd-front-section" aria-labelledby="btd-flow-title" data-reveal>
          <h2 id="btd-flow-title" className="btd-front-h2">Evidence → Proof → Verdict</h2>
          <p className="btd-front-sub">One calm loop, repeated until it becomes instinct. No answer is handed to you — you build the case.</p>
          <div className="btd-front-steps">
            <article className="btd-front-step" data-rim data-reveal style={{ ['--reveal-delay' as string]: '40ms' }}>
              <span className="btd-front-k">Stage 1 · Evidence</span>
              <h3>Search it yourself</h3>
              <p>Search identity, mail, network and logs yourself — like a real shift, not a quiz.</p>
            </article>
            <article className="btd-front-step" data-rim data-reveal style={{ ['--reveal-delay' as string]: '120ms' }}>
              <span className="btd-front-k">Stage 2 · Proof</span>
              <h3>Pin for and against</h3>
              <p>Pin what supports the alert, what argues against it, and what is still unknown.</p>
            </article>
            <article className="btd-front-step" data-rim data-reveal style={{ ['--reveal-delay' as string]: '200ms' }}>
              <span className="btd-front-k">Stage 3 · Verdict</span>
              <h3>Commit with confidence</h3>
              <p>Run the falsification check, set your confidence, then commit. Debrief follows.</p>
            </article>
          </div>
        </section>

        <section className="btd-front-section" aria-labelledby="btd-workspaces-title" data-reveal>
          <h2 id="btd-workspaces-title" className="btd-front-h2">One workspace, every analyst skill</h2>
          <p className="btd-front-sub">Select any workspace below to inspect how it fits into the same evidence-first workflow.</p>
          <ul className="btd-front-workspaces">
            {WORKSPACE_ITEMS.map((item, i) => {
              const Icon = item.icon
              const isActive = i === activeWs
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveWs(i)}
                    className="btd-front-ws-btn"
                  >
                    <span className="btd-front-ws-ico"><Icon className="h-4 w-4" aria-hidden /></span>
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div key={selectedWs.label} className="btd-front-ws-preview" role="region" aria-live="polite" aria-label={selectedWs.label}>
            <div className="flex min-w-0 items-start gap-3">
              <span className="btd-front-ws-ico"><SelectedIcon className="h-4 w-4" aria-hidden /></span>
              <div className="min-w-0">
                <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-sd-cobalt">{selectedWs.group}</div>
                <h3 className="mt-0.5 text-[16px] font-bold">{selectedWs.label}</h3>
                <p className="mt-1 max-w-[60ch] text-[13.5px] leading-relaxed text-sd-sec-mid">{selectedWs.desc}</p>
              </div>
            </div>
            <button type="button" className="btd-front-btn-alt cta-glide shrink-0" onClick={() => go('/signup')}>
              Explore in desk <ArrowRight className="cta-arrow ml-1.5 h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          <div className="btd-front-cta">
            <button type="button" className="btd-front-btn-main cta-glide" onClick={() => go('/signup')}>
              Create account <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
            </button>
            <button type="button" className="btd-front-btn-alt" onClick={() => go('/login')}>I already have an account</button>
          </div>
        </section>

        <footer className="btd-front-footer">
          <span>BlueTeamDeck — SOC Training</span>
          <span><Link href="/verify">Verify certificate</Link> · Evidence first. Verdict second.</span>
        </footer>
      </main>
    </div>
  )
}


/* ---------------- already signed in ---------------- */

export function SignedInAccountPanel({ user, compact = false }: { user: AccountIdentity; compact?: boolean }) {
  const [busy, setBusy] = useState<string | null>(null)
  const switchAccount = async (next: '/login' | '/signup') => {
    setBusy(next)
    try {
      await fetch('/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      })
    } catch { /* cookie clearing is best-effort; cache clear still runs */ }
    clearAccountBrowserCache()
    window.location.href = next
  }
  return (
    <div className={compact ? 'rounded-lg border border-sd-line-soft bg-sd-surface px-3 py-3 text-[12px]' : 'space-y-3'} role="status" data-testid="signed-in-account-panel">
      <p className="font-bold text-sd-ink">{signedInAsLabel(user)}</p>
      <p className="mt-1 text-sd-sec-mid">
        This browser already has an account session. Continuing opens <strong>that account only</strong> — a public profile link never signs you in as the profile owner.
        To use a different account, switch first; creating a learner account happens only after logout/switch.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/#/home" className="rounded-md bg-sd-orange-btn px-4 py-2 text-[12px] font-bold text-sd-on-orange">Continue to my account</Link>
        <button type="button" disabled={!!busy} onClick={() => void switchAccount('/login')} className="rounded-md border border-sd-line-soft bg-sd-surface px-4 py-2 text-[12px] font-bold hover:border-sd-cobalt-deep/50">
          {busy === '/login' ? 'Switching…' : 'Switch account'}
        </button>
        <button type="button" disabled={!!busy} onClick={() => void switchAccount('/signup')} className="rounded-md border border-sd-line-soft bg-sd-surface px-4 py-2 text-[12px] font-bold hover:border-sd-cobalt-deep/50">
          {busy === '/signup' ? 'Switching…' : 'Log out, then create learner account'}
        </button>
      </div>
    </div>
  )
}

/* ---------------- shared auth card ---------------- */

function useProviders() {
  const [providers, setProviders] = useState<{ google: boolean; apple: boolean }>({ google: false, apple: false })
  useEffect(() => {
    fetch('/api/soc/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setProviders({ google: !!d?.providers?.google, apple: !!d?.providers?.apple }))
      .catch(() => { /* hidden on probe failure */ })
  }, [])
  return providers
}

function returnToPath(): string {
  try {
    const t = sessionStorage.getItem('btd-auth-return')
    if (t && t.startsWith('/') && !t.startsWith('//') && !t.includes('\\')) return t
  } catch { /* private mode */ }
  return '/'
}

function ProviderButtons({ providers }: { providers: { google: boolean; apple: boolean } }) {
  const go = (p: 'google' | 'apple') => {
    try { sessionStorage.setItem('btd-auth-return', returnToPath()) } catch { /* private mode */ }
    window.location.href = `/api/auth/${p}/start?returnTo=${encodeURIComponent(returnToPath())}`
  }
  if (!providers.google && !providers.apple) return null
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 py-1" aria-hidden>
        <span className="h-px flex-1 bg-sd-line" />
        <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sec-dim">or continue with</span>
        <span className="h-px flex-1 bg-sd-line" />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {providers.google ? (
          <button onClick={() => go('google')} className="press inline-flex h-10 items-center justify-center gap-2 rounded-md border border-sd-line-soft bg-sd-surface px-4 text-[13px] font-semibold transition-colors hover:border-sd-cobalt-deep/40">
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.7-.2-2.5H12v4.7h6.4c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9H1.3v3.1C3.3 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.3 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4V6.5H1.3C.5 8.1 0 10 0 12s.5 3.9 1.3 5.5l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>
            Continue with Google
          </button>
        ) : null}
        {providers.apple ? (
          <button onClick={() => go('apple')} className="press inline-flex h-10 items-center justify-center gap-2 rounded-md border border-sd-line-soft bg-sd-surface px-4 text-[13px] font-semibold transition-colors hover:border-sd-cobalt-deep/40">
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden><path d="M16.4 12.9c0-2.6 2.1-3.9 2.2-3.9-1.2-1.7-3-2-3.6-2-1.6-.1-2.9.9-3.7.9s-1.9-.9-3.2-.9C6.6 7 4.8 8.4 4.8 11.3c0 3 2.1 7.7 3.9 7.7.8 0 1.6-.7 2.6-.7s1.7.7 2.6.7c1.8 0 3.4-3.6 3.4-3.6s-1-.4-1-1.5zm-2.6-6c.8-.9 1.3-2 1.1-3.2-1.1 0-2.4.8-3.1 1.7-.7.8-1.3 2-1.1 3.1 1.2.1 2.4-.7 3.1-1.6z"/></svg>
            Continue with Apple
          </button>
        ) : null}
      </div>
      {!providers.google || !providers.apple ? (
        <p className="text-center font-mono text-[9px] text-sd-sec-dim">
          {[!providers.google && 'Google', !providers.apple && 'Apple'].filter(Boolean).join(' and ')}{' '}
          sign-in not configured on this deployment yet — email sign-in works.
        </p>
      ) : null}
    </div>
  )
}

/** v224: the brand frame for PUBLIC no-login pages (the opt-in public
 *  profile). Presentation only — the privacy projection is server-side. */
export function LandingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-sd-base text-sd-ink">
      <div className="pointer-events-none fixed -left-24 -top-28 h-96 w-96 rounded-full border border-sd-line opacity-30" aria-hidden />
      <div className="pointer-events-none fixed -right-24 -bottom-28 h-96 w-96 rounded-full border border-sd-line opacity-30" aria-hidden />
      {children}
    </div>
  )
}

function AuthShell({ title, subtitle, mode, children }: { title: string; subtitle: string; mode: 'login' | 'signup'; children: React.ReactNode }) {
  const isSignup = mode === 'signup'
  return (
    <div className="btd-front btd-front-auth">
      <PointerRimTracker />
      <header className="btd-front-header">
        <div className="btd-front-wrap btd-front-bar">
          <Link href="/" className="btd-front-brand">
            <RangeMark className="btd-front-brand-seal" />
            <span><b>BlueTeamDeck</b><small>SOC analyst training</small></span>
          </Link>
          <div className="btd-front-nav-links">
            <FrontThemeToggle />
            <Link href="/" className="btd-front-ghost">← Front page</Link>
          </div>
        </div>
      </header>
      <main className="btd-front-auth-main btd-front-auth-grid">
        <section className="btd-front-welcome">
          <p className="btd-front-eyebrow">{isSignup ? 'New analyst seat' : 'Analyst desk'}</p>
          <h2>{isSignup ? 'Start your analyst desk.' : 'Welcome back to the deck.'}</h2>
          <p>
            {isSignup
              ? 'Create your account to work live-style alerts, track Academy progress, and earn verifiable credentials.'
              : 'Your queue, your progress and your next lesson are exactly where you left them.'}
          </p>
          <ul>
            <li><Check className="h-4 w-4 shrink-0 text-sd-mint" aria-hidden /> Guide mode helps — solo mode stays silent</li>
            <li><Check className="h-4 w-4 shrink-0 text-sd-mint" aria-hidden /> Progress saved across every module</li>
          </ul>
          <Rotator />
        </section>
        <div className="btd-front-login-card" data-rim>
          <RangeMark className="btd-front-login-seal" />
          <div className="btd-front-tabs" role="tablist" aria-label="Account">
            <a role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} href="/login">Log in</a>
            <a role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} href="/signup">Create account</a>
          </div>
          <h1 className="btd-front-login-title">{title}</h1>
          <p className="btd-front-login-hint">{subtitle}</p>
          {children}
          <p className="btd-front-invite-note">New here? Create a learner account above. Evaluating without an account? Ask the admin for an expiring invite link.</p>
        </div>
      </main>
    </div>
  )
}

/* ---------------- login ---------------- */

export function LoginView({ currentUser = null }: { currentUser?: AccountIdentity | null } = {}) {
  const providers = useProviders()
  const router = useRouter()
  const params = useSearchParams()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [capsOn, setCapsOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const urlError = params.get('error')
  useEffect(() => {
    if (urlError) setMsg({ kind: 'error', text: urlError })
  }, [urlError])

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const r = await fetch('/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'login', identifier, password }),
        signal: AbortSignal.timeout(20_000),
      })
      const d = (await r.json()) as { ok?: boolean; message?: string; user?: AccountIdentity | null }
      if (r.ok && d.ok) {
        bindAccountBrowserCache(d.user?.id ?? null)
        try { sessionStorage.removeItem('btd-auth-return') } catch { /* private mode */ }
        const ret = returnToPath()
        if (ret !== '/') window.location.href = ret
        else router.push('/')
        return
      }
      setMsg({ kind: 'error', text: d.message ?? 'sign-in failed' })
    } catch {
      setMsg({ kind: 'error', text: 'sign-in timed out or network error — try again' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell mode="login" title="Log in" subtitle="Continue your SOC training. You will stay signed in for at least 10 days.">
      {currentUser ? <SignedInAccountPanel user={currentUser} /> : (<>
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <label className="block">
          <span className="mb-1.5 block font-semibold">Email</span>
          <input
            type="email"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            autoFocus
            required
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-semibold">Password</span>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={(e) => setCapsOn(e.getModifierState?.('CapsLock') ?? false)}
              onBlur={() => setCapsOn(false)}
              autoComplete="current-password"
              required
              className="pr-12"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'hide password' : 'show password'} className="btd-front-pw-toggle">
              {showPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          {capsOn ? <span role="status" className="mt-1 block font-mono text-[11px] font-semibold btd-front-pw-hint">Caps Lock is on</span> : null}
        </label>
        {msg ? (
          <p role="alert" className={cn('rounded-lg border px-3 py-2 text-[13px] font-medium', msg.kind === 'ok' ? 'btd-front-msg-ok animate-fade-up' : 'animate-shake')}>
            {msg.text}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="btd-front-btn-main btd-front-submit cta-glide">
          {busy ? 'Signing in…' : 'Log in'}
        </button>
      </form>
      <div className="mt-5">
        <ProviderButtons providers={providers} />
      </div>
      </>)}
    </AuthShell>
  )
}

/* ---------------- signup ---------------- */

export function SignupView({ currentUser = null }: { currentUser?: AccountIdentity | null } = {}) {
  const providers = useProviders()
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const r = await fetch('/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'register', identifier: email, password, displayName }),
        signal: AbortSignal.timeout(20_000),
      })
      const d = (await r.json()) as { ok?: boolean; user?: AccountIdentity | null; message?: string }
      if (r.ok && d.ok && d.user) {
        bindAccountBrowserCache(d.user.id)
        const ret = returnToPath()
        window.location.href = ret
        return
      }
      // duplicate-email responses arrive as ok:true WITHOUT a user — the
      // honest "if the email is new" message, no account enumeration
      if (r.ok && d.ok && !d.user) {
        setMsg({ kind: 'ok', text: d.message ?? 'check your email and sign in' })
        return
      }
      setMsg({ kind: 'error', text: d.message ?? 'signup failed' })
    } catch {
      setMsg({ kind: 'error', text: 'sign-in timed out or network error — try again' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell mode="signup" title="Create account" subtitle="Email + password (10+ characters). Your Academy progress, exam attempts and certificates save to your account.">
      {currentUser ? <SignedInAccountPanel user={currentUser} /> : (<>
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <label className="block">
          <span className="mb-1.5 block font-semibold">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            autoFocus
            required
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-semibold">Display name <span className="btd-front-opt">(optional)</span></span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            autoComplete="nickname"
            maxLength={60}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-semibold">Password</span>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={10}
              className="pr-12"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'hide password' : 'show password'} className="btd-front-pw-toggle">
              {showPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          <span className="mt-1.5 block font-mono btd-front-pw-hint">At least 10 characters — long passphrases welcome.</span>
        </label>
        {msg ? (
          <p role="alert" className={cn('rounded-lg border px-3 py-2 text-[13px] font-medium', msg.kind === 'ok' ? 'btd-front-msg-ok animate-fade-up' : 'animate-shake')}>
            {msg.text}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="btd-front-btn-main btd-front-submit cta-glide">
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <div className="mt-5">
        <ProviderButtons providers={providers} />
      </div>
      </>)}
    </AuthShell>
  )
}
