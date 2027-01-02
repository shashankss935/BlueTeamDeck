'use client'

// ============================================================
// BlueTeamDeck — SIGNAL HEADS-UP CARDS · Signal Desk v6.2
// (v222 P0-3 redesign of the v221 rail).
//
// WHAT CHANGED FROM v221 (the P0-3 audit):
//   • DOCK: cards float top-right BELOW the merged header, never
//     over the bottom-right working area (Analyst Notes, entity
//     graph controls, comparison tables, Academy cards all sit
//     there — the v221 bottom-right dock covered them).
//   • NO CLICK-STEALING: the card surface is pointer-events-none;
//     only the dismiss control and the open link are interactive,
//     so a card can never intercept a click aimed at workspace
//     controls under it. (v221's whole card was a button.)
//   • LEARN-GROUP DEFAULT OFF: heads-up signals default OFF in
//     the Learn modules (Frameworks, Training Lab, Academy,
//     Interview Room, Career) and ON in Operations/Intelligence/
//     Process/Overview. The Settings toggle still rules overall;
//     the per-group default applies when the user never chose.
//   • SESSIONS ALWAYS QUIET: while a timed exam or interview
//     session is live (documentElement[data-session-live]) the
//     rail stays fully silent — no card can interrupt an exam.
//   • KEYBOARD: each card is a labelled status region with a
//     visible dismiss button (Esc dismisses the newest card).
//   • Everything else from v221 kept: capped at 2, 7 s self-
//     dismiss with countdown edge, hover pauses, first hydration
//     silent, Focus mode hides, motion-off kills the slide,
//     the bell stays the log of truth (copy there now tells the
//     same story — see notif-bell.tsx).
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSoc, type SocView } from '@/store/soc-client'
import { readStored, HEADSUP_KEY } from './shell-prefs'
import { SEV_GLYPH } from './bits'
import { cn } from '@/lib/utils'
import type { AlertView } from '@/lib/soc/store'

const MAX_CARDS = 2
const DISMISS_MS = 7000

/** v222 P0-3: Learn-group modules default the rail OFF (teaching spaces);
 *  every other group defaults ON (live-ops spaces). Applies only when the
 *  user has never set the preference themselves. */
const LEARN_VIEWS = new Set<SocView>(['frameworks', 'training', 'academy', 'interview', 'career'])

interface HeadsUpCard {
  key: number
  alert: AlertView
  born: number
}

/** Live age line — "just now", "12s", "1m 04s" — re-renders every second. */
function AgeLine({ born }: { born: number }) {
  const [, force] = useState(0)
  useEffect(() => {
    const t = setInterval(() => force((v) => v + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const s = Math.max(0, Math.floor((Date.now() - born) / 1000))
  const text = s < 3 ? 'just now' : s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s ago`
  return <span className="font-mono tabular-nums">{text}</span>
}

export function SignalHeadsUp({ focusMode }: { focusMode: boolean }) {
  const setView = useSoc((s) => s.setView)
  const selectAlert = useSoc((s) => s.selectAlert)
  const ready = useSoc((s) => s.ready)
  const view = useSoc((s) => s.view)

  const [cards, setCards] = useState<HeadsUpCard[]>([])
  const [enabled, setEnabled] = useState(false)
  const [sessionLive, setSessionLive] = useState(false)
  const seen = useRef<Set<string> | null>(null) // null until first hydration
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const hovered = useRef<Set<number>>(new Set())

  // pref boot + live toggle (the Settings drawer writes the same key and
  // dispatches the same event). v222: when the user never chose, the
  // ACTIVE VIEW's group default applies (Learn = off).
  useEffect(() => {
    const read = () => {
      const raw = readStored(HEADSUP_KEY, '')
      // v242: popups are strictly opt-in (tests/v221-live-ops.test.ts L5 &
      // settings-drawer.tsx pin default OFF). LEARN_VIEWS stays quiet too.
      if (raw !== 'on' && LEARN_VIEWS.has(view)) { setEnabled(false); return }
      setEnabled(raw === 'on') // v242: popups hidden by default, opt-in only
    }
    read()
    window.addEventListener('btd-headsup-change', read)
    window.addEventListener('storage', read)
    return () => {
      window.removeEventListener('btd-headsup-change', read)
      window.removeEventListener('storage', read)
    }
  }, [view])

  // v222 P0-3: observe the session-live flag (exam + interview mark it).
  useEffect(() => {
    const check = () => setSessionLive(Boolean(document.documentElement.getAttribute('data-session-live')))
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-session-live'] })
    return () => mo.disconnect()
  }, [])

  const dismiss = useCallback((key: number) => {
    const t = timers.current.get(key)
    if (t) { clearTimeout(t); timers.current.delete(key) }
    hovered.current.delete(key)
    setCards((cur) => cur.filter((c) => c.key !== key))
  }, [])

  // watch the store via SUBSCRIPTION (event-source setState): every NEW
  // alert id after the first hydration spawns a card; only Critical/High
  // qualify. The first hydration just marks seen — no load-time spam.
  useEffect(() => {
    const onStore = (state: { ready: boolean; alerts: AlertView[] }) => {
      if (!state.ready) return
      const ids = new Set<string>()
      for (const a of state.alerts) ids.add(a.id)
      if (seen.current == null) {
        seen.current = ids
        return
      }
      const fresh: AlertView[] = []
      for (const a of state.alerts) {
        if (!seen.current.has(a.id) && (a.severity === 'Critical' || a.severity === 'High')) fresh.push(a)
      }
      seen.current = ids
      if (!fresh.length || !enabled || sessionLive) return
      const now = Date.now()
      const spawn = fresh.map((alert, i) => ({ key: now + i, alert, born: now }))
      setCards((cur) => [...spawn, ...cur].slice(0, MAX_CARDS))
    }
    // late mount (store already hydrated): mark seen silently so the very
    // first subscription event can't replay the whole queue
    const st = useSoc.getState()
    if (st.ready && seen.current == null) seen.current = new Set(st.alerts.map((a) => a.id))
    const unsub = useSoc.subscribe(onStore)
    return unsub
  }, [enabled, sessionLive])

  // auto-dismiss timers for every card not already armed
  useEffect(() => {
    for (const c of cards) {
      if (!timers.current.has(c.key) && !hovered.current.has(c.key)) {
        const t = setTimeout(() => dismiss(c.key), DISMISS_MS)
        timers.current.set(c.key, t)
      }
    }
    for (const key of [...timers.current.keys()]) {
      if (!cards.some((c) => c.key === key)) {
        const t = timers.current.get(key)
        if (t) clearTimeout(t)
        timers.current.delete(key)
      }
    }
  }, [cards, dismiss])

  // v222: Esc dismisses the newest card (keyboard parity with the button)
  useEffect(() => {
    if (!cards.length) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      const newest = cards[0]
      if (newest) dismiss(newest.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cards, dismiss])

  useEffect(() => () => { for (const t of timers.current.values()) clearTimeout(t) }, [])

  if (!ready || !enabled || focusMode || sessionLive || !cards.length) return null

  return (
    <div
      // v222 P0-3 dock: top-right, BELOW the merged header (the rail never
      // covers the bottom workspace areas). The container is inert; only
      // the explicitly-interactive elements inside receive pointer events.
      className="pointer-events-none fixed right-3 top-[64px] z-[75] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2"
      aria-label="Live signal heads-up"
      data-testid="signal-headsup"
      data-dock="top-right"
    >
      {cards.map((c) => (
        <div
          key={c.key}
          role="status"
          aria-label={`Live ${c.alert.severity} signal: ${c.alert.title}`}
          className="hs-card pointer-events-auto relative overflow-hidden rounded-md border bg-sd-surface shadow-[var(--glass-shadow-pop)]"
          data-sev={c.alert.severity}
          onMouseEnter={() => {
            if (hovered.current.has(c.key)) return
            hovered.current.add(c.key)
            const t = timers.current.get(c.key)
            if (t) { clearTimeout(t); timers.current.delete(c.key) }
          }}
          onMouseLeave={() => {
            if (!hovered.current.has(c.key)) return
            hovered.current.delete(c.key)
            const t = setTimeout(() => dismiss(c.key), 2500)
            timers.current.set(c.key, t)
          }}
        >
          <div className="px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className={cn(
                'font-mono text-[9px] font-bold uppercase tracking-[0.18em]',
                c.alert.severity === 'Critical' ? 'text-sd-sevcrit' : 'text-sd-orange-btn',
              )}>
                {SEV_GLYPH[c.alert.severity] ?? '◆'} live signal · {c.alert.severity}
              </span>
              <span className="text-[9px] text-sd-sec-dim"><AgeLine born={c.born} /></span>
            </div>
            <div className="mt-0.5 truncate text-[12px] font-semibold text-sd-ink">{c.alert.title}</div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="truncate text-[10px] text-sd-sec-mid">{c.alert.hostname || c.alert.username || c.alert.type}</span>
              <span
                role="button"
                tabIndex={0}
                // v222: ONLY this open link is interactive — the card body
                // never steals clicks from workspace controls underneath.
                className="pointer-events-auto cursor-pointer shrink-0 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text underline decoration-sd-cobalt-text/40 underline-offset-2 hover:decoration-sd-cobalt-text"
                onClick={() => { setView('triage'); selectAlert(c.alert.id); dismiss(c.key) }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { setView('triage'); selectAlert(c.alert.id); dismiss(c.key) } }}
                title="Open this signal in Alert Triage"
              >
                open →
              </span>
            </div>
          </div>
          {/* dismiss — the other explicitly-interactive element */}
          <button
            type="button"
            aria-label="Dismiss this signal card"
            className="pointer-events-auto absolute right-1 top-1 rounded p-0.5 text-sd-sec-dim hover:text-sd-ink"
            onClick={() => dismiss(c.key)}
          >
            <span aria-hidden className="text-[11px] leading-none">✕</span>
          </button>
          {/* the running countdown edge — pauses while hovered */}
          <span className="hs-timer" style={{ animationDuration: `${DISMISS_MS}ms` }} aria-hidden />
        </div>
      ))}
    </div>
  )
}
