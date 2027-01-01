'use client'

// ============================================================
// v213 (MULTIUSER) — Academy account bar.
//
// The identity surface of PRODUCT_MODE=MULTIUSER:
//   • signed out → "Sign in" opens a compact inline form
//     (login / register toggle, scrypt-hashed server-side, httpOnly
//     30-day session cookie minted by /api/soc/auth)
//   • signed in → username chip + Sign out
//   • after every auth transition the caller refreshes the platform
//     state, because the server swaps the academy progress fields to
//     the learner's own namespace (private Academy, shared SOC floor).
// ============================================================
import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LogIn, LogOut, ShieldCheck, UserRound } from 'lucide-react'

export function AcademyAccountBar() {
  const { user, setUser, refresh } = useSoc(useShallow((s) => ({ user: s.user, setUser: s.setUser, refresh: s.refresh })))
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (busy) return
    setBusy(true); setError(null)
    try {
      const r = await fetch('/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: mode,
          username: username.trim(),
          password,
          ...(mode === 'register' && displayName.trim() ? { displayName: displayName.trim() } : {}),
        }),
      })
      const d = (await r.json()) as { ok?: boolean; user?: { id: string; username: string; displayName: string | null } | null; message?: string }
      if (r.ok && d.ok && d.user) {
        setUser(d.user)
        setOpen(false)
        setPassword('')
        void refresh() // academy progress swaps to the learner's namespace
      } else {
        setError(d.message ?? 'Authentication failed.')
      }
    } catch {
      setError('Network error — try again.')
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    setBusy(true)
    try {
      const r = await fetch('/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      })
      if (r.ok) {
        setUser(null)
        setOpen(false)
        void refresh() // back to the shared singleton experience
      }
    } finally {
      setBusy(false)
    }
  }

  if (user) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Badge className="gap-1.5 border-sd-mint/40 bg-sd-mint/10 px-2.5 py-1 text-[11px] font-bold text-sd-mint-text hover:bg-sd-mint/15">
          <ShieldCheck className="h-3.5 w-3.5" /> {user.displayName || user.username}
          <span className="font-normal text-sd-mint/70">· private Academy</span>
        </Badge>
        <Button
          size="sm" variant="outline" disabled={busy}
          className="h-8 border-sd-line-soft bg-sd-surface px-2.5 text-[11px] hover:text-sd-ink"
          onClick={() => void signOut()}
        >
          <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sign out
        </Button>
      </div>
    )
  }

  if (!open) {
    return (
      <div className="flex items-center justify-end gap-2">
        <Button
          size="sm" variant="outline"
          className="h-8 border-sd-cobalt/40 bg-sd-cobalt/10 px-2.5 text-[11px] font-bold text-sd-cobalt-text hover:border-sd-cobalt-deep hover:text-sd-cobalt-pale"
          onClick={() => setOpen(true)}
        >
          <UserRound className="mr-1.5 h-3.5 w-3.5" /> Sign in — save your Academy progress
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text">
          <LogIn className="h-3.5 w-3.5" /> {mode === 'login' ? 'Sign in' : 'Create your learner account'}
        </div>
        <button className="text-[11px] font-semibold text-sd-sec-mid hover:text-sd-sec-strong" onClick={() => { setOpen(false); setError(null) }}>
          Cancel
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap items-end gap-2.5">
        <label className="flex min-w-36 flex-1 flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-sd-sec-mid">Username</span>
          <input
            value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username"
            placeholder="e.g. analyst_kim" maxLength={32}
            className="h-9 rounded-lg border border-sd-line-soft bg-sd-base px-2.5 text-[12.5px] text-sd-ink-2 outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt/60"
          />
        </label>
        <label className="flex min-w-36 flex-1 flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-sd-sec-mid">Password</span>
          <input
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void submit() }}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder={mode === 'register' ? 'min 8 characters' : undefined}
            className="h-9 rounded-lg border border-sd-line-soft bg-sd-base px-2.5 text-[12.5px] text-sd-ink-2 outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt/60"
          />
        </label>
        {mode === 'register' ? (
          <label className="flex min-w-36 flex-1 flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-sd-sec-mid">Display name <span className="text-sd-sec-dim">(optional)</span></span>
            <input
              value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60}
              placeholder="shows on certificates" autoComplete="nickname"
              className="h-9 rounded-lg border border-sd-line-soft bg-sd-base px-2.5 text-[12.5px] text-sd-ink-2 outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt/60"
            />
          </label>
        ) : null}
        <Button
          size="sm" disabled={busy} onClick={() => void submit()}
          className="h-9 bg-sd-cobalt px-3.5 text-[12px] font-bold text-sd-base hover:bg-sd-cobalt-deep"
        >
          {busy ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </Button>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <button
          className="text-[11px] font-semibold text-sd-cobalt-deep hover:text-sd-cobalt-text"
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null) }}
        >
          {mode === 'login' ? 'No account yet? Create one' : 'Already registered? Sign in'}
        </button>
        {error ? <span className="text-[11px] font-semibold text-sd-sevcrit">{error}</span> : null}
      </div>
      <p className="mt-2 text-[10.5px] leading-relaxed text-sd-sec-dim">
        Your lessons, scores, exam attempts and certificates save to your account only — the live SOC floor stays a shared simulation.
      </p>
    </div>
  )
}
