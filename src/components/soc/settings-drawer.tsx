'use client'

// ============================================================
// BlueTeamDeck SOC — SettingsDrawer · BlueTeamDeck v6.1 (BATCH 12
// deviation fix). The Section 4 SETTINGS surface: text size,
// density, motion, theme, pause/session timer, account
// (Academy carries auth), shell defaults, data/reset.
// UI-only: three new localStorage keys (btd-shell-motion,
// btd-shell-textsize, btd-shell-timer) — no core keys touched.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useDeskDialog } from './confirm-dialog'
import { Settings2, X, Type, Rows3, Gauge, Palette, Timer, RotateCcw, UserRound, Volume2, Radio, KeyRound, LogOut } from 'lucide-react'
import { useSoc } from '@/store/soc-client'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'
import { readStored, HEADSUP_KEY, type ShellDensity } from './shell-prefs'
import { audioCuesEnabled, setAudioCues } from '@/lib/soc/audio-cue'

export const MOTION_KEY = 'btd-shell-motion'
export const TEXTSIZE_KEY = 'btd-shell-textsize'
export const TIMER_KEY = 'btd-shell-timer'

type MotionMode = 'on' | 'reduced' | 'off'
type TextSize = 'sm' | 'md' | 'lg'

function applyMotion(mode: MotionMode) {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-motion', mode)
}

function applyTextSize(size: TextSize) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-textsize', size)
}

export function useShellPrefsSync() {
  // one-shot boot: read persisted prefs → apply to <html>
  useEffect(() => {
    applyMotion((readStored(MOTION_KEY, 'on') as MotionMode))
    applyTextSize((readStored(TEXTSIZE_KEY, 'md') as TextSize))
  }, [])
}

/** v221 Live-Ops: settings surfaces outside the drawer re-read these
 * prefs by listening for the event — ONE change notification channel. */
export function notifyShellPrefsChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('btd-headsup-change'))
}

function Row({ icon, label, children, hint }: { icon: React.ReactNode; label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-sd-line/60 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sd-line bg-sd-surface2 text-sd-sec">{icon}</span>
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-sd-ink">{label}</div>
          {hint ? <div className="text-[11px] leading-snug text-sd-sec-mid">{hint}</div> : null}
        </div>
      </div>
      <div className="w-full shrink-0 sm:w-auto">{children}</div>
    </div>
  )
}

function Seg<T extends string>({ value, options, onChange, ariaLabel }: {
  value: T
  options: Array<{ v: T; label: string }>
  onChange: (v: T) => void
  ariaLabel: string
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex w-full overflow-hidden rounded-md border border-sd-line bg-sd-surface sm:w-auto">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          aria-label={`${ariaLabel}: ${o.label}`}
          onClick={() => onChange(o.v)}
          className={cn(
            'min-h-[34px] flex-1 px-2.5 text-[11.5px] font-semibold transition-colors sm:flex-none',
            value === o.v ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:bg-sd-surface2 hover:text-sd-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SettingsDrawer({ open, onClose, density, onDensityChange }: {
  open: boolean
  onClose: () => void
  density: ShellDensity
  onDensityChange: (d: ShellDensity) => void
}) {
  const desk = useDeskDialog()
  const { theme, setTheme, resolvedTheme } = useTheme()
  // v223 (AUTH WALL): the signed-in identity + self-service rows.
  const user = useSoc((st) => st.user)
  const setView = useSoc((st) => st.setView)
  const [pwBusy, setPwBusy] = useState(false)
  const [pwMsg, setPwMsg] = useState<string | null>(null)
  const [sessions, setSessions] = useState<Array<{ id: string; createdAt: string; lastSeenAt: string; expiresAt: string }> | null>(null)
  const loadSessions = useCallback(() => {
    fetch('/api/soc/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'sessions' }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('sessions failed'))))
      .then((d) => setSessions(d?.sessions ?? []))
      .catch(() => setSessions([]))
  }, [])
  useEffect(() => { if (open) loadSessions() }, [open, loadSessions])
  async function changePassword(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const fd = new FormData(ev.currentTarget)
    const current = String(fd.get('current') ?? '')
    const next = String(fd.get('next') ?? '')
    setPwBusy(true); setPwMsg(null)
    try {
      const r = await fetch('/api/soc/auth', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'change-password', current, next }),
      })
      const d = (await r.json()) as { ok?: boolean; message?: string }
      setPwMsg(d.message ?? (r.ok ? 'Password changed.' : 'change failed'))
      if (r.ok) { ev.currentTarget.reset(); loadSessions() }
    } catch { setPwMsg('network error — try again') } finally { setPwBusy(false) }
  }
  async function revokeOthers() {
    await fetch('/api/soc/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'revoke-other-sessions' }) }).catch(() => {})
    loadSessions()
  }
  function signOut() {
    fetch('/api/soc/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) })
      .catch(() => {})
      .finally(() => { window.location.href = '/' })
  }
  const [mounted, setMounted] = useState(false)
  const [motion, setMotion] = useState<MotionMode>('on')
  const [textSize, setTextSize] = useState<TextSize>('md')
  const [timerOn, setTimerOn] = useState(true)
  const [soundOn, setSoundOn] = useState(false)
  const [headsupOn, setHeadsupOn] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if (!mounted) return
    setMotion(readStored(MOTION_KEY, 'on') as MotionMode)
    setTextSize(readStored(TEXTSIZE_KEY, 'md') as TextSize)
    setTimerOn(readStored(TIMER_KEY, 'on') === 'on')
    setSoundOn(audioCuesEnabled())
    setHeadsupOn(readStored(HEADSUP_KEY, 'off') === 'on')
  }, [mounted, open])

  // session timer — honest wall-clock since the drawer's session
  // start (the shell never had a shift-pause hook; this is the
  // desk-side session timer the spec's Settings row names)
  const startRef = useRef<number>(Date.now())
  // elapsed lives in a ref mirror so the interval effect can rebase the
  // clock on toggle WITHOUT listing the ticking state in its deps (deps
  // stay honest: [timerOn] is the only reactive input the effect reads)
  const elapsedRef = useRef(0)
  useEffect(() => {
    if (!open || !timerOn) return
    startRef.current = Date.now() - elapsedRef.current * 1000
    const t = setInterval(() => {
      const e = Math.floor((Date.now() - startRef.current) / 1000)
      elapsedRef.current = e
      setElapsed(e)
    }, 1000)
    return () => clearInterval(t)
  }, [open, timerOn])

  const changeMotion = useCallback((m: MotionMode) => {
    setMotion(m)
    if (typeof localStorage !== 'undefined') localStorage.setItem(MOTION_KEY, m)
    applyMotion(m)
  }, [])
  const changeTextSize = useCallback((s: TextSize) => {
    setTextSize(s)
    if (typeof localStorage !== 'undefined') localStorage.setItem(TEXTSIZE_KEY, s)
    applyTextSize(s)
  }, [])
  const changeTimer = useCallback((v: boolean) => {
    setTimerOn(v)
    if (typeof localStorage !== 'undefined') localStorage.setItem(TIMER_KEY, v ? 'on' : 'off')
  }, [])
  // v221 Live-Ops: sound cues (the v33 opt-in audio flag gets its desk
  // surface here) + heads-up signal cards
  const changeSound = useCallback((v: boolean) => {
    setSoundOn(v)
    setAudioCues(v)
  }, [])
  const changeHeadsup = useCallback((v: boolean) => {
    setHeadsupOn(v)
    if (typeof localStorage !== 'undefined') localStorage.setItem(HEADSUP_KEY, v ? 'on' : 'off')
    notifyShellPrefsChanged()
  }, [])

  // focus trap + Esc (drawer contract)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return }
      if (e.key === 'Tab' && panelRef.current) {
        const els = panelRef.current.querySelectorAll<HTMLElement>(
          'button, select, input, textarea, [href], [tabindex]:not([tabindex="-1"])',
        )
        if (!els.length) return
        const first = els[0]; const last = els[els.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const fmtTimer = () => {
    const h = Math.floor(elapsed / 3600), m = Math.floor((elapsed % 3600) / 60), s = elapsed % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  return (
    <>
      {open ? <button aria-hidden className="fixed inset-0 z-[95] bg-sd-base/60 backdrop-blur-[2px]" onClick={onClose} tabIndex={-1} /> : null}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal={open}
        aria-label="Desk settings"
        className={cn(
          'fixed inset-y-0 right-0 z-[96] flex w-[min(400px,94vw)] flex-col border-l border-sd-line bg-sd-surface shadow-[var(--glass-shadow-pop)] transition-transform duration-200',
          open ? 'translate-x-0' : 'pointer-events-none translate-x-full',
        )}
        tabIndex={-1}
      >
        <div className="flex items-center justify-between border-b border-sd-line bg-sd-surface2 px-4 py-3">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-sd-cobalt" />
            <span className="text-[13px] font-extrabold tracking-tight text-sd-ink">Settings</span>
          </div>
          <button onClick={onClose} aria-label="Close settings" className="press flex h-8 w-8 items-center justify-center rounded-md border border-sd-line text-sd-sec hover:text-sd-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-1">
          <Row icon={<Type className="h-3.5 w-3.5" />} label="Text size" hint="Desk-wide reading size">
            <Seg
              ariaLabel="Text size"
              value={textSize}
              options={[{ v: 'sm', label: 'S' }, { v: 'md', label: 'M' }, { v: 'lg', label: 'L' }]}
              onChange={changeTextSize}
            />
          </Row>
          <Row icon={<Rows3 className="h-3.5 w-3.5" />} label="Density" hint="Row height across queues and cards">
            <Seg
              ariaLabel="Density"
              value={density}
              options={[{ v: 'comfort', label: 'Comfort' }, { v: 'compact', label: 'Compact' }]}
              onChange={(d) => onDensityChange(d)}
            />
          </Row>
          <Row icon={<Gauge className="h-3.5 w-3.5" />} label="Motion" hint="Animation across the desk (system preference is always honoured)">
            <Seg
              ariaLabel="Motion"
              value={motion}
              options={[{ v: 'on', label: 'On' }, { v: 'reduced', label: 'Reduced' }, { v: 'off', label: 'Off' }]}
              onChange={changeMotion}
            />
          </Row>
          <Row icon={<Palette className="h-3.5 w-3.5" />} label="Theme" hint={mounted ? (resolvedTheme === 'light' ? 'Currently light' : 'Currently dark') : undefined}>
            <Seg
              ariaLabel="Theme"
              value={(mounted ? (theme ?? 'dark') : 'dark') as 'light' | 'dark' | 'system'}
              options={[{ v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }, { v: 'system', label: 'System' }]}
              onChange={(t) => setTheme(t)}
            />
          </Row>
          <Row icon={<Timer className="h-3.5 w-3.5" />} label="Session timer" hint={timerOn ? `Elapsed ${fmtTimer()} — pauses when off` : 'Paused'}>
            <Seg
              ariaLabel="Session timer"
              value={timerOn ? 'on' : 'off'}
              options={[{ v: 'on', label: 'Run' }, { v: 'off', label: 'Pause' }]}
              onChange={(v) => changeTimer(v === 'on')}
            />
          </Row>
          <Row icon={<Volume2 className="h-3.5 w-3.5" />} label="Sound cues" hint="Off by default — critical page, rank-up, SLA breach">
            <Seg
              ariaLabel="Sound cues"
              value={soundOn ? 'on' : 'off'}
              options={[{ v: 'on', label: 'On' }, { v: 'off', label: 'Off' }]}
              onChange={(v) => changeSound(v === 'on')}
            />
          </Row>
          <Row icon={<Radio className="h-3.5 w-3.5" />} label="Heads-up signals" hint="Off by default — popups never disturb. Turn on only if you want live Critical/High cards.">
            <Seg
              ariaLabel="Heads-up signal cards"
              value={headsupOn ? 'on' : 'off'}
              options={[{ v: 'on', label: 'On' }, { v: 'off', label: 'Off' }]}
              onChange={(v) => changeHeadsup(v === 'on')}
            />
          </Row>
          {/* v223 (AUTH WALL): account self-service — identity + role,
              change password (revokes other sessions), active sessions
              with revoke, one obvious log out. Admins see the ADMIN tag;
              the Administration module itself is admin-only server-side. */}
          <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-sd-ink-2">
                  <UserRound className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" aria-hidden />
                  <span className="shrink-0">Account</span>
                  <span className="truncate font-normal text-sd-sec-mid" data-testid="account-identity">{user ? (user.email ?? user.username) : 'signed out'}</span>
                </div>
                <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sec-dim">
                  {user ? `${user.role === 'ADMIN' ? 'admin' : 'learner'} · ${user.username}` : 'no session'}
                </div>
              </div>
              <button
                onClick={() => void signOut()}
                className="press inline-flex min-h-[32px] items-center gap-1 rounded-md border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-2.5 text-[11px] font-bold text-sd-sevcrit hover:bg-sd-sevcrit-btn/20"
              >
                <LogOut className="h-3 w-3" aria-hidden /> Log out
              </button>
            </div>
            {user ? (
              <button
                onClick={() => { setView('profile'); onClose() }}
                data-testid="drawer-open-profile"
                className="press mt-2.5 inline-flex min-h-[32px] w-full items-center justify-center gap-1 rounded-md border border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 px-2.5 text-[11px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt-deep/20"
              >
                <UserRound className="h-3 w-3" aria-hidden /> Open my full profile — progress, badges, privacy
              </button>
            ) : null}
            {user ? (
              <>
                <form onSubmit={changePassword} className="mt-3 space-y-1.5 border-t border-sd-line/70 pt-2.5">
                  <div className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sec-dim">
                    <KeyRound className="h-3 w-3" aria-hidden /> change password (10+ chars — signs out other tabs)
                  </div>
                  <input name="current" type="password" placeholder="current password" autoComplete="current-password" required
                    className="h-8 w-full rounded border border-sd-line-soft bg-sd-surface px-2 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
                  <input name="next" type="password" placeholder="new password (min 10)" autoComplete="new-password" required minLength={10}
                    className="h-8 w-full rounded border border-sd-line-soft bg-sd-surface px-2 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70" />
                  {pwMsg ? <p role="alert" className="text-[10px] text-sd-sec-strong">{pwMsg}</p> : null}
                  <button type="submit" disabled={pwBusy} className="press h-8 w-full rounded border border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 text-[11px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt-deep/20 disabled:opacity-50">
                    {pwBusy ? 'Changing…' : 'Change password'}
                  </button>
                </form>
                {sessions ? (
                  <div className="mt-3 border-t border-sd-line/70 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-sd-sec-dim">active sessions · {sessions.length}</span>
                      {sessions.length > 1 ? (
                        <button onClick={() => void revokeOthers()} className="press rounded border border-sd-line px-1.5 py-0.5 text-[9.5px] font-bold text-sd-sec hover:border-sd-sevcrit-btn/40 hover:text-sd-sevcrit">
                          sign out other devices
                        </button>
                      ) : null}
                    </div>
                    <ul className="mt-1.5 space-y-1">
                      {sessions.map((ss) => (
                        <li key={ss.id} className="flex items-center justify-between font-mono text-[9.5px] text-sd-sec-mid">
                          <span>device ····{ss.id}</span>
                          <span title={`expires ${new Date(ss.expiresAt).toLocaleString()}`}>last seen {new Date(ss.lastSeenAt).toLocaleTimeString()}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
          <Row icon={<RotateCcw className="h-3.5 w-3.5" />} label="Data & reset" hint="Clear this desk's local preferences (tours, layout, density)">
            <button
              onClick={async () => {
                if (typeof localStorage === 'undefined') return
                // v222 P1-8: destructive action names its consequence before
                // firing — the reset clears tours/layout/density instantly.
                if (!(await desk.confirm({ title: 'Reset desk preferences', message: 'Tours you dismissed will play again, layout snaps back to comfort density, motion/text-size/sound return to defaults. Learning progress is NOT touched.', confirmLabel: 'Reset preferences', tone: 'danger' }))) return
                for (const k of [MOTION_KEY, TEXTSIZE_KEY, TIMER_KEY, 'btd-shell-focus', 'btd-shell-density', HEADSUP_KEY]) {
                  localStorage.removeItem(k)
                }
                setAudioCues(false)
                applyMotion('on'); applyTextSize('md')
                setMotion('on'); setTextSize('md'); setTimerOn(true); setSoundOn(false); setHeadsupOn(false)
                notifyShellPrefsChanged()
                onDensityChange('comfort')
              }}
              className="press min-h-[32px] rounded-md border border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 px-2.5 text-[11px] font-bold text-sd-sevcrit hover:bg-sd-sevcrit-btn/20"
            >
              Reset desk prefs
            </button>
          </Row>
        </div>

        <div className="border-t border-sd-line bg-sd-surface2 px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.15em] text-sd-sec-mid">
          BlueTeamDeck
        </div>
      </div>
      {desk.dialog}
    </>
  )
}
