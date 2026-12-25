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

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { RangeMark } from './logo'
import { cn } from '@/lib/utils'
import {
  bindAccountBrowserCache, clearAccountBrowserCache, signedInAsLabel,
  type AccountIdentity,
} from '@/lib/soc/account-scope'


/* ---------------- combined front home + login design ----------------
   Approved combined demo (Gemini placement + ChatGPT honesty/spacing +
   Muse minimal/trust direction) implemented full-stack: presentation
   only — every auth handler, provider gate and return-path below is
   unchanged. Palette: deep navy trust, cobalt evidence, mint verified,
   warm paper reading, orange main action only. */

const ROTATOR_LINES = ['Search the evidence', 'Challenge the story', 'Prove the verdict']

function FrontLoader() {
  const [pct, setPct] = useState(0)
  const [done, setDone] = useState(true)
  useEffect(() => {
    try {
      if (sessionStorage.getItem('btd-front-loader')) return
      sessionStorage.setItem('btd-front-loader', '1')
    } catch { /* private mode: still show once */ }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let raf = 0
    const step = (ts: number) => {
      const p = Math.min(100, Math.round((ts - start) / 5.2))
      setPct(p)
      if (p >= 100) setTimeout(() => setDone(true), 160)
      else raf = requestAnimationFrame(step)
    }
    const arm = requestAnimationFrame(() => {
      setDone(false)
      raf = requestAnimationFrame(step)
    })
    const cap = setTimeout(() => setDone(true), 1600)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDone(true) }
    window.addEventListener('keydown', esc)
    return () => { cancelAnimationFrame(arm); cancelAnimationFrame(raf); clearTimeout(cap); window.removeEventListener('keydown', esc) }
  }, [])
  if (done) return null
  return (
    <div className="btd-front-loader" role="status" aria-label="Loading BlueTeamDeck" onClick={() => setDone(true)}>
      <div className="btd-front-loader-inner">
        <RangeMark className="btd-front-loader-seal" animated />
        <div className="btd-front-loader-name">BlueTeamDeck</div>
        <div className="btd-front-loader-bar" aria-hidden><i style={{ width: `${pct}%` }} /></div>
        <div className="btd-front-loader-pct">{pct}%</div>
        <button type="button" className="btd-front-loader-skip" onClick={() => setDone(true)}>Skip</button>
      </div>
    </div>
  )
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
    ['Second sign-in: unmanaged device, MFA not satisfied.', 'Identity log · minutes after the first sign-in'],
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
  return (
    <div className="btd-front-proof">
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
                  {on ? <span className="btd-front-pin">PINNED</span> : null}
                  {title}
                  <small>{sub}</small>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="btd-front-verdict">
        <div>
          <b>{pinned.size === 0 ? 'No evidence pinned yet' : `${pinned.size} piece${pinned.size === 1 ? '' : 's'} of evidence pinned`}</b>
          <span>Verdict unlocks after proof is pinned — never before.</span>
        </div>
        <span className="btd-front-lock">Prove your verdict · LOCKED</span>
      </div>
    </div>
  )
}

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
  const words = ['Learn', 'investigation', 'by', 'proving', 'verdicts,']
  return (
    <div className="btd-front">
      <FrontLoader />
      <header className="btd-front-header">
        <div className="btd-front-wrap btd-front-bar">
          <div className="btd-front-brand">
            <RangeMark className="btd-front-brand-seal" />
            <span><b>BlueTeamDeck</b><small>SOC analyst training</small></span>
          </div>
          <button type="button" className="btd-front-ghost" onClick={() => go('/login')}>Log in</button>
          <button type="button" className="btd-front-ghost" onClick={() => go('/signup')}>Create account</button>
        </div>
      </header>
      <main className="btd-front-wrap">
        <div className="btd-front-hero">
          <div>
            <p className="btd-front-eyebrow">Hands-on SOC training</p>
            <h1 className="btd-front-h1">
              {words.map((w, i) => (
                <span key={w + i} className="btd-front-w" style={{ animationDelay: `${i * 0.11}s` }}>{w} </span>
              ))}
              <span className="btd-front-w btd-front-signal" style={{ animationDelay: '0.58s' }}>not guessing them.</span>
            </h1>
            <p className="btd-front-lede">Work real-style alerts the way a SOC analyst does: search the evidence yourself, pin the proof for and against, then commit your verdict.</p>
            <ul className="btd-front-chips">
              <li>✓ Guided or solo mode</li>
              <li>✓ Academy + exams</li>
              <li>✓ Interview practice</li>
            </ul>
            <div className="btd-front-cta">
              <button type="button" className="btd-front-btn-main" onClick={() => go('/signup')}>Start learning →</button>
              <button type="button" className="btd-front-btn-alt" onClick={() => go('/login')}>Log in</button>
            </div>
            <p className="btd-front-signin-note">{providers.google || providers.apple ? 'Email, Google or Apple sign-in.' : 'Email sign-in.'} Certificates verifiable at /verify.</p>
          </div>
          <ProofPreview />
        </div>

        <section className="btd-front-section" aria-labelledby="btd-flow-title">
          <h2 id="btd-flow-title" className="btd-front-h2">Evidence → Proof → Verdict</h2>
          <p className="btd-front-sub">One calm loop, repeated until it becomes instinct. No answer is handed to you — you build the case.</p>
          <div className="btd-front-steps">
            <article className="btd-front-step"><span className="btd-front-k">Evidence</span><h3>Search it yourself</h3>
              <p>Search identity, mail, network and logs yourself — like a real shift, not a quiz.</p></article>
            <article className="btd-front-step"><span className="btd-front-k">Proof</span><h3>Pin for and against</h3>
              <p>Pin what supports the alert, what argues against it, and what is still unknown.</p></article>
            <article className="btd-front-step"><span className="btd-front-k">Verdict</span><h3>Commit with confidence</h3>
              <p>Run the falsification check, set your confidence, then commit. Debrief follows.</p></article>
          </div>
        </section>

        <section className="btd-front-section" aria-labelledby="btd-workspaces-title">
          <h2 id="btd-workspaces-title" className="btd-front-h2">One workspace, every analyst skill</h2>
          <p className="btd-front-sub">Alerts, identity, mail, network, detection rules, academy lessons and spoken interview practice — all built around the same evidence-first habit.</p>
          <ul className="btd-front-workspaces">
            {['Alert Triage','Identity & Entra ID','Mail & Malware','Network Monitor','Threat Hunt','Sigma Rules','Cold Cases','Link Analysis','SIEM Terminal','Academy','Interview Room','Career Progress'].map((w) => <li key={w}>{w}</li>)}
          </ul>
          <div className="btd-front-cta">
            <button type="button" className="btd-front-btn-main" onClick={() => go('/signup')}>Create free account</button>
            <button type="button" className="btd-front-btn-alt" onClick={() => go('/login')}>I already have an account</button>
          </div>
        </section>

        <footer className="btd-front-footer">
          <span>BlueTeamDeck — SOC Training</span>
          <span>Evidence first. Verdict second.</span>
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
  return (
    <div className="btd-front btd-front-auth">
      <FrontLoader />
      <main className="btd-front-auth-main btd-front-auth-grid">
        <section className="btd-front-welcome">
          <div className="btd-front-brand">
            <RangeMark className="btd-front-brand-seal" />
            <span><b>BlueTeamDeck</b><small>SOC analyst training</small></span>
          </div>
          <h2>Welcome back to the deck.</h2>
          <p>Your queue, your progress and your next lesson are exactly where you left them.</p>
          <ul>
            <li>✓ Guide mode helps — solo mode stays silent</li>
            <li>✓ Progress saved across every module</li>
          </ul>
          <Rotator />
          <p className="btd-front-back"><Link href="/">← Back to front page</Link></p>
        </section>
        <div className="btd-front-login-card">
          <RangeMark className="btd-front-login-seal" />
          <div className="btd-front-tabs" role="tablist" aria-label="Account">
            <a role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} href="/login">Log in</a>
            <a role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} href="/signup">Create account</a>
          </div>
          <h1 className="btd-front-login-title">{title}</h1>
          <p className="btd-front-login-hint">{subtitle}</p>
          {children}
          <p className="btd-front-invite-note">Seats are invite-only — there is no public try-it button; ask the admin for an expiring link.</p>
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
      <form onSubmit={submit} className="space-y-3" noValidate>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-sd-sec-mid">Email</span>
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
        <button type="submit" disabled={busy} className="btd-front-btn-main btd-front-submit">
          {busy ? 'Signing in…' : 'Log in'}
        </button>
      </form>
      <div className="mt-5">
        <ProviderButtons providers={providers} />
      </div>
      <p className="mt-5 border-t border-sd-line pt-3 text-center text-[12px] text-sd-sec-mid">
        New to the range? <a href="/signup" className="font-semibold text-sd-cobalt-text underline decoration-sd-cobalt/40 underline-offset-2 hover:decoration-sd-cobalt-deep">Create an account</a>
      </p>
      </>)}
    </AuthShell>
  )
}

/* ---------------- signup ---------------- */

export function SignupView({ currentUser = null }: { currentUser?: AccountIdentity | null } = {}) {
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
        <button type="submit" disabled={busy} className="btd-front-btn-main btd-front-submit">
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <div className="mt-5">
        <ProviderButtons providers={providers} />
      </div>
      <p className="mt-5 border-t border-sd-line pt-3 text-center text-[12px] text-sd-sec-mid">
        Already registered? <a href="/login" className="font-semibold text-sd-cobalt-text underline decoration-sd-cobalt/40 underline-offset-2 hover:decoration-sd-cobalt-deep">Log in</a>
      </p>
      </>)}
    </AuthShell>
  )
}
