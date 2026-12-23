'use client'

// ============================================================
// BlueTeamDeck — SIGNAL HEADS-UP CARDS · Signal Desk v6.2
// (v221 Live-Ops). The bottom-right live-signal rail.
//
// WHY (the doctrine, evolved, in the open): v33 built the desk
// around a zero-popup philosophy — every event lands silently in
// the Notification Center. v221's owner brief asked for a more
// alive, more reactive desk, so the loudest events (live Critical
// and High alerts) now ALSO surface as transient heads-up cards.
// The philosophy's core is kept intact:
//   • every event is still logged in the bell — cards are an
//     ADDITIONAL surface, never the record of truth;
//   • strictly capped (max 2 cards), self-dismissing (7 s),
//     one-click to the signal, hover pauses the countdown;
//   • Focus mode hides the rail entirely (single-signal work);
//   • the Settings drawer turns the rail off (persisted);
//   • motion off / prefers-reduced-motion → no slide animation;
//   • only NEW alerts push a card (store arrivals — both the
//     engine stream and the serverless auto feed land in the same
//     alerts array), and the FIRST hydration never fires cards
//     (you don't get spammed on page load).
// Implementation note: arrivals are watched via a zustand
// subscription (event-source setState, not effect-body setState —
// the react-hooks/set-state-in-effect contract).
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { readStored, HEADSUP_KEY } from './shell-prefs'
import { SEV_GLYPH } from './bits'
import { cn } from '@/lib/utils'
import type { AlertView } from '@/lib/soc/store'

const MAX_CARDS = 2
const DISMISS_MS = 7000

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

  const [cards, setCards] = useState<HeadsUpCard[]>([])
  const [enabled, setEnabled] = useState(false)
  const seen = useRef<Set<string> | null>(null) // null until first hydration
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const hovered = useRef<Set<number>>(new Set())

  // pref boot + live toggle (the Settings drawer writes the same key
  // and dispatches the same event)
  useEffect(() => {
    const read = () => setEnabled(readStored(HEADSUP_KEY, 'on') !== 'off')
    read()
    window.addEventListener('btd-headsup-change', read)
    window.addEventListener('storage', read)
    return () => {
      window.removeEventListener('btd-headsup-change', read)
      window.removeEventListener('storage', read)
    }
  }, [])

  const dismiss = useCallback((key: number) => {
    const t = timers.current.get(key)
    if (t) { clearTimeout(t); timers.current.delete(key) }
    hovered.current.delete(key)
    setCards((cur) => cur.filter((c) => c.key !== key))
  }, [])

  // watch the store via SUBSCRIPTION (event-source setState): every
  // NEW alert id after the first hydration spawns a card; only
  // Critical/High qualify. The first hydration just marks `seen` —
  // no cards, no load-time spam.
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
      if (!fresh.length || !enabled) return
      const now = Date.now()
      const spawn = fresh.map((alert, i) => ({ key: now + i, alert, born: now }))
      setCards((cur) => [...spawn, ...cur].slice(0, MAX_CARDS))
    }
    // late mount (store already hydrated): mark seen silently so the
    // very first subscription event can't replay the whole queue
    const st = useSoc.getState()
    if (st.ready && seen.current == null) seen.current = new Set(st.alerts.map((a) => a.id))
    const unsub = useSoc.subscribe(onStore)
    return unsub
  }, [enabled])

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

  useEffect(() => () => { for (const t of timers.current.values()) clearTimeout(t) }, [])

  if (!ready || !enabled || focusMode || !cards.length) return null

  return (
    <div
      // v221 stack contract: the float band (float-slot, z-[70] — voice orb,
      // copilot orb, phone FAB, LiveStream) owns the bottom corner, so the
      // heads-up rail sits ABOVE the band (z-[75], cleared bottom) — cards
      // never fight the floats for clicks and stay under dialogs (z-[90+]).
      className="pointer-events-none fixed bottom-[6.75rem] right-3 z-[75] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2 max-[639px]:bottom-[8.25rem]"
      aria-label="Live signal heads-up"
      data-testid="signal-headsup"
    >
      {cards.map((c) => (
        <div
          key={c.key}
          role="status"
          className="hs-card pointer-events-auto group relative overflow-hidden rounded-md border bg-sd-surface shadow-[var(--glass-shadow-pop)]"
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
          <button
            type="button"
            onClick={() => { setView('triage'); selectAlert(c.alert.id); dismiss(c.key) }}
            className="block w-full px-3 py-2.5 text-left"
            title="Open this signal in Alert Triage"
          >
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
              <span className="hs-go shrink-0 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-text">open →</span>
            </div>
          </button>
          {/* the running countdown edge — pauses while hovered */}
          <span className="hs-timer" style={{ animationDuration: `${DISMISS_MS}ms` }} aria-hidden />
        </div>
      ))}
    </div>
  )
}
