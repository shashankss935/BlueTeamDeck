'use client'

// ============================================================
// v223 (AUTH WALL) — the public boundary surfaces: the landing
// page, the login page, the signup page. Signal Desk identity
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

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { RangeMark } from './logo'
import { IntroBanner } from './intro-banner'
import { cn } from '@/lib/utils'

/* ---------------- the 21-module public teaser (names/numbers only —
   no live data, no counts, nothing operational) ---------------- */
const MODULES: Array<[string, string]> = [
  ['01', 'Home'], ['02', 'Command Center'], ['03', 'Alert Triage'], ['04', 'Incidents'],
  ['05', 'Cold Cases'], ['06', 'Network Monitor'], ['07', 'Threat Intel'], ['08', 'Threat Hunt'],
  ['09', 'Mail & Malware'], ['10', 'IOA Detections'], ['11', 'Sigma Console'], ['12', 'Vulnerabilities'],
  ['13', 'Playbooks'], ['14', 'SIEM Terminal'], ['15', 'After-Action Report'], ['16', 'Administration'],
  ['17', 'Frameworks'], ['18', 'Training Lab'], ['19', 'Academy'], ['20', 'Interview Room'], ['21', 'Career Progress'],
]

export function LandingView() {
  const router = useRouter()
  const [providers, setProviders] = useState<{ google: boolean; apple: boolean }>({ google: false, apple: false })
  useEffect(() => {
    fetch('/api/soc/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setProviders({ google: !!d?.providers?.google, apple: !!d?.providers?.apple }))
      .catch(() => { /* provider buttons stay hidden on a failed probe */ })
  }, [])
  const go = (path: string) => {
    // remember the deep link so login returns the visitor to it
    try {
      const ret = window.location.hash && window.location.hash.startsWith('#/')
        ? window.location.hash.slice(1)
        : ''
      if (ret) sessionStorage.setItem('btd-auth-return', ret)
    } catch { /* private mode */ }
    router.push(path)
  }
  return (
    <div className="min-h-dvh bg-sd-base text-sd-ink">
      {/* faint scope rings — brand watermark */}
      <div className="pointer-events-none fixed -right-24 -top-28 h-96 w-96 rounded-full border border-sd-line opacity-40" aria-hidden />
      <div className="pointer-events-none fixed -right-8 -top-12 h-52 w-52 rounded-full border border-sd-line opacity-30" aria-hidden />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-16">
        <header className="flex items-center gap-3">
          <RangeMark className="h-9 w-9" />
          <div>
            <div className="text-lg font-extrabold tracking-tight">BlueTeamDeck</div>
            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-sd-sec-mid">Signal Desk · SOC Training</div>
          </div>
        </header>

        <section className="mt-12 max-w-2xl">
          <p className="eyebrow">Blue-team training range</p>
          <h1 className="mt-2 text-balance text-3xl font-extrabold leading-tight tracking-[-0.02em] sm:text-4xl">
            Work a live security operations floor — triage real alert streams, run incidents, and level up from Trainee to SOC Architect.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-sd-sec sm:text-[15px]">
            BlueTeamDeck is a training security operations center: a detection engine streams alerts continuously,
            every workspace works the same estate, and everything you do is scored the way real SOC analysts are judged.
            21 workspaces — from first triage to threat hunting, malware analysis and incident command.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <button onClick={() => go('/login')} className="press h-10 rounded-md bg-sd-cobalt-btn px-5 text-sm font-bold text-sd-base transition-colors hover:bg-sd-cobalt-btn-deep">
              Log in
            </button>
            <button onClick={() => go('/signup')} className="press h-10 rounded-md border border-sd-line-soft bg-sd-surface px-5 text-sm font-bold transition-colors hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text">
              Create account
            </button>
          </div>
          <p className="mt-3 font-mono text-[10px] text-sd-sec-dim">
            {providers.google || providers.apple
              ? `Sign in with email — or Continue with ${[providers.google && 'Google', providers.apple && 'Apple'].filter(Boolean).join(' / ')} — to enter the floor.`
              : 'Sign in with your email and password to enter the floor.'}
          </p>
        </section>

        <section className="mt-14">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-sd-sec">The 21 workspaces</h2>
            <span className="font-mono text-[10px] text-sd-sec-dim">log in to open the floor</span>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {MODULES.map(([n, label]) => (
              <li key={n} className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/40 px-2.5 py-2">
                <span className="font-mono text-[10px] font-bold text-sd-cobalt-text">{n}</span>
                <span className="truncate text-[12px] font-medium text-sd-sec-strong">{label}</span>
              </li>
            ))}
          </ol>
        </section>

        <footer className="mt-14 border-t border-sd-line pt-4 font-mono text-[9.5px] uppercase tracking-[0.2em] text-sd-sec-dim">
          Credentials are verifiable by anyone at /verify — the floor itself is for signed-in learners.
        </footer>
      </main>
      <IntroBanner />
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

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-sd-base px-4 py-10 text-sd-ink">
      <main className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <RangeMark className="h-8 w-8" />
          <div>
            <div className="text-base font-extrabold tracking-tight">BlueTeamDeck</div>
            <div className="font-mono text-[8.5px] uppercase tracking-[0.3em] text-sd-sec-mid">Signal Desk · SOC Training</div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-5 sm:p-6">
          <h1 className="text-lg font-bold">{title}</h1>
          <p className="mt-1 text-xs leading-relaxed text-sd-sec-mid">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
      </main>
      <IntroBanner />
    </div>
  )
}

/* ---------------- login ---------------- */

export function LoginView() {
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
      const d = (await r.json()) as { ok?: boolean; message?: string }
      if (r.ok && d.ok) {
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
    <AuthShell title="Log in" subtitle="Your email and password open the floor. Sessions are httpOnly and revocable.">
      <form onSubmit={submit} className="space-y-3" noValidate>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Email or username</span>
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            autoFocus
            required
            className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Password</span>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={(e) => setCapsOn(e.getModifierState?.('CapsLock') ?? false)}
              onBlur={() => setCapsOn(false)}
              autoComplete="current-password"
              required
              className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-surface px-3 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'hide password' : 'show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-sd-sec-mid hover:text-sd-ink">
              {showPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          {capsOn ? <span role="status" className="mt-1 block font-mono text-[9.5px] text-sd-orange-ink">caps lock is on</span> : null}
        </label>
        {msg ? (
          <p role="alert" className={cn('rounded border px-3 py-2 text-[12px]', msg.kind === 'error' ? 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 text-sd-sevcrit' : 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text')}>
            {msg.text}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="press h-10 w-full rounded-md bg-sd-cobalt-btn text-sm font-bold text-sd-base transition-colors hover:bg-sd-cobalt-btn-deep disabled:opacity-50">
          {busy ? 'Signing in…' : 'Log in'}
        </button>
      </form>
      <div className="mt-5">
        <ProviderButtons providers={providers} />
      </div>
      <p className="mt-5 border-t border-sd-line pt-3 text-center text-[12px] text-sd-sec-mid">
        New to the range? <a href="/signup" className="font-semibold text-sd-cobalt-text underline decoration-sd-cobalt/40 underline-offset-2 hover:decoration-sd-cobalt-deep">Create an account</a>
      </p>
    </AuthShell>
  )
}

/* ---------------- signup ---------------- */

export function SignupView() {
  const providers = useProviders()
  const router = useRouter()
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
      const d = (await r.json()) as { ok?: boolean; user?: unknown; message?: string }
      if (r.ok && d.ok && d.user) {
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
    <AuthShell title="Create your account" subtitle="Email + password (10+ characters). Your Academy progress, exam attempts and certificates save to your account.">
      <form onSubmit={submit} className="space-y-3" noValidate>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            autoFocus
            required
            className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Display name <span className="text-sd-sec-dim">(optional)</span></span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            autoComplete="nickname"
            maxLength={60}
            className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Password</span>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={10}
              className="h-10 w-full rounded-md border border-sd-line-soft bg-sd-surface px-3 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'hide password' : 'show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-sd-sec-mid hover:text-sd-ink">
              {showPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          <span className="mt-1 block font-mono text-[9.5px] text-sd-sec-dim">at least 10 characters — long passphrases welcome</span>
        </label>
        {msg ? (
          <p role="alert" className={cn('rounded border px-3 py-2 text-[12px]', msg.kind === 'error' ? 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 text-sd-sevcrit' : 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text')}>
            {msg.text}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="press h-10 w-full rounded-md bg-sd-cobalt-btn text-sm font-bold text-sd-base transition-colors hover:bg-sd-cobalt-btn-deep disabled:opacity-50">
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <div className="mt-5">
        <ProviderButtons providers={providers} />
      </div>
      <p className="mt-5 border-t border-sd-line pt-3 text-center text-[12px] text-sd-sec-mid">
        Already registered? <a href="/login" className="font-semibold text-sd-cobalt-text underline decoration-sd-cobalt/40 underline-offset-2 hover:decoration-sd-cobalt-deep">Log in</a>
      </p>
    </AuthShell>
  )
}

