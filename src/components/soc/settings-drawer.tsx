'use client'

// ============================================================
// BlueTeamDeck SOC — SettingsDrawer · SIGNAL DESK v6.1 (BATCH 12
// deviation fix). The Section 4 SETTINGS surface: text size,
// density, motion, theme, pause/session timer, account
// (Academy carries auth), shell defaults, data/reset.
// UI-only: three new localStorage keys (btd-shell-motion,
// btd-shell-textsize, btd-shell-timer) — no core keys touched.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { Settings2, X, Type, Rows3, Gauge, Palette, Timer, RotateCcw, UserRound, Volume2, Radio } from 'lucide-react'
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
    <div className="flex items-center justify-between gap-3 border-b border-sd-line/60 py-3 last:border-b-0">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-sd-line bg-sd-surface2 text-sd-sec">{icon}</span>
        <div className="min-w-0">
          <div className="text-[12px] font-semibold text-sd-ink">{label}</div>
          {hint ? <div className="text-[10.5px] leading-snug text-sd-sec-mid">{hint}</div> : null}
        </div>
      </div>
      <div className="shrink-0">{children}</div>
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
    <div role="radiogroup" aria-label={ariaLabel} className="flex overflow-hidden rounded-md border border-sd-line bg-sd-surface">
      {options.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={value === o.v}
          aria-label={`${ariaLabel}: ${o.label}`}
          onClick={() => onChange(o.v)}
          className={cn(
            'min-h-[32px] px-2.5 text-[11px] font-semibold transition-colors',
            value === o.v ? 'bg-sd-cobalt-btn text-white' : 'text-sd-sec-mid hover:bg-sd-surface2 hover:text-sd-ink',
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
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [motion, setMotion] = useState<MotionMode>('on')
  const [textSize, setTextSize] = useState<TextSize>('md')
  const [timerOn, setTimerOn] = useState(true)
  const [soundOn, setSoundOn] = useState(false)
  const [headsupOn, setHeadsupOn] = useState(true)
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
    setHeadsupOn(readStored(HEADSUP_KEY, 'on') !== 'off')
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
    if (!timerOn) return
    startRef.current = Date.now() - elapsedRef.current * 1000
    const t = setInterval(() => {
      const e = Math.floor((Date.now() - startRef.current) / 1000)
      elapsedRef.current = e
      setElapsed(e)
    }, 1000)
    return () => clearInterval(t)
  }, [timerOn])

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
          <Row icon={<Radio className="h-3.5 w-3.5" />} label="Heads-up signals" hint="Live Critical/High cards, top-right below the header — never over your work. Default: on for Operations/Intelligence, off in Learn modules; always quiet during exams & interviews">
            <Seg
              ariaLabel="Heads-up signal cards"
              value={headsupOn ? 'on' : 'off'}
              options={[{ v: 'on', label: 'On' }, { v: 'off', label: 'Off' }]}
              onChange={(v) => changeHeadsup(v === 'on')}
            />
          </Row>
          <Row icon={<UserRound className="h-3.5 w-3.5" />} label="Account" hint="Sign-in and certificates live in Academy · Verify">
            <a
              href="#/academy"
              onClick={onClose}
              className="flex min-h-[32px] items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface px-2.5 text-[11px] font-semibold text-sd-cobalt hover:bg-sd-surface2"
            >
              Academy account
            </a>
          </Row>
          <Row icon={<RotateCcw className="h-3.5 w-3.5" />} label="Data & reset" hint="Clear this desk's local preferences (tours, layout, density)">
            <button
              onClick={() => {
                if (typeof localStorage === 'undefined') return
                // v222 P1-8: destructive action names its consequence before
                // firing — the reset clears tours/layout/density instantly.
                if (!window.confirm('Reset desk preferences? Tours you dismissed will play again, layout snaps back to comfort density, motion/text-size/sound return to defaults. Learning progress is NOT touched.')) return
                for (const k of [MOTION_KEY, TEXTSIZE_KEY, TIMER_KEY, 'btd-shell-focus', 'btd-shell-density', HEADSUP_KEY]) {
                  localStorage.removeItem(k)
                }
                setAudioCues(false)
                applyMotion('on'); applyTextSize('md')
                setMotion('on'); setTextSize('md'); setTimerOn(true); setSoundOn(false); setHeadsupOn(true)
                notifyShellPrefsChanged()
                onDensityChange('comfort')
              }}
              className="press min-h-[32px] rounded-md border border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 px-2.5 text-[11px] font-bold text-sd-sevcrit-btn hover:bg-sd-sevcrit-btn/20"
            >
              Reset desk prefs
            </button>
          </Row>
        </div>

        <div className="border-t border-sd-line bg-sd-surface2 px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.15em] text-sd-sec-mid">
          BlueTeamDeck · Signal Desk v6.2
        </div>
      </div>
    </>
  )
}
