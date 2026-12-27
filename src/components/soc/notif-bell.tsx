'use client'

// ============================================================
// Notification Center bell — the ONLY event outlet (zero popups).
// Nothing ever appears on screen by itself: every alert, action
// result and achievement is logged here, silently, and rendered
// only when the analyst opens this panel.
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc, type NotifSev } from '@/store/soc-client'
import { Bell, Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { audioCuesEnabled, setAudioCues } from '@/lib/soc/audio-cue'

const DOT: Record<NotifSev, string> = {
  crit: 'bg-sd-sevcrit-btn-soft',
  high: 'bg-sd-orange-btn',
  warn: 'bg-sd-sevhigh',
  ok: 'bg-sd-mint',
  info: 'bg-sd-cobalt-text',
  achievement: 'bg-sd-cobalt-mid',
}

/** v33: severity filter chips — scan the feed the way an analyst scans a queue. */
const SEV_FILTERS: Array<{ key: NotifSev | 'all'; label: string; dot: string }> = [
  { key: 'all', label: 'All', dot: 'bg-sd-sec' },
  { key: 'crit', label: 'Crit', dot: DOT.crit },
  { key: 'high', label: 'High', dot: DOT.high },
  { key: 'warn', label: 'Med', dot: DOT.warn },
  { key: 'ok', label: 'OK', dot: DOT.ok },
  { key: 'achievement', label: 'Wins', dot: DOT.achievement },
]

const fmtTime = (t: number) => new Date(t).toLocaleTimeString([], { hour12: false })

export function NotifBell() {
  // v211 PERF: selective subscription — the selector-less call re-rendered
  // the bell on every 2.5 s telemetry tick; it only displays notifs.
  const { notifs, notifUnread, markNotifsRead, clearNotifs } = useSoc(
    useShallow((s) => ({
      notifs: s.notifs,
      notifUnread: s.notifUnread,
      markNotifsRead: s.markNotifsRead,
      clearNotifs: s.clearNotifs,
    })),
  )
  const [open, setOpen] = useState(false)
  const [sevFilter, setSevFilter] = useState<NotifSev | 'all'>('all')
  const [audio, setAudio] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  // v221 Live-Ops: the bell swings once when new events land —
  // a data attribute held for the swing's duration so the CSS owns
  // the motion and the data-motion off / reduced-motion gates still apply.
  const prevUnread = useRef(0)
  useEffect(() => {
    const grew = notifUnread > prevUnread.current
    prevUnread.current = notifUnread
    if (!grew || !btnRef.current) return
    const el = btnRef.current
    el.setAttribute('data-ding', '1')
    const t = setTimeout(() => el.removeAttribute('data-ding'), 700)
    return () => clearTimeout(t)
  }, [notifUnread])

  // close when clicking anywhere outside the panel
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const filtered = sevFilter === 'all' ? notifs : notifs.filter((n) => n.sev === sevFilter)

  return (
    <div className="relative shrink-0" ref={wrap}>
      <button
        ref={btnRef}
        onClick={() => {
          // side effects must stay OUT of the setState updater — React runs
          // updater functions during render, so calling the store's
          // markNotifsRead() there triggers "setState during render".
          const next = !open
          setOpen(next)
          if (next) {
            markNotifsRead()
            // sync the audio-cue flag from localStorage on open (render-safe:
            // the panel is only visible after this click, never during SSR)
            setAudio(audioCuesEnabled())
          }
        }}
        aria-label={`Notification center — ${notifUnread} unread events`}
        title="Notification Center — every event is logged here silently"
        className={cn(
          'relative flex h-8 w-7 shrink-0 items-center justify-center rounded-md border transition-colors sm:w-8',
          open
            ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh'
            : 'bg-sd-surface2 border-sd-line/60 text-sd-sec hover:text-sd-ink-2',
        )}
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
        {notifUnread > 0 ? (
          <span className="pill-live-dot absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-sd-sevcrit-btn-soft px-0.5 text-[8px] font-bold leading-none text-sd-base">
            {notifUnread > 9 ? '9+' : notifUnread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="glass-pop animate-pop-in absolute right-0 top-9 z-50 max-h-[min(32rem,calc(100dvh-5rem))] w-[min(20rem,calc(100vw-1rem))] overflow-y-auto rounded-lg border border-sd-line sm:w-96"
          role="dialog"
          aria-label="Notification Center"
        >
          <div className="flex items-center justify-between border-b border-sd-line px-3 py-2.5">
            <div className="text-xs font-bold text-sd-ink">Notification Center</div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => { const next = !audio; setAudio(next); setAudioCues(next) }}
                title={audio ? 'Critical-alert audio page: ON — a short beep plays when a Critical alert lands' : 'Critical-alert audio page: OFF'}
                className={cn('flex items-center gap-1 text-[10px] font-semibold transition-colors', audio ? 'text-sd-cobalt-text' : 'text-sd-sec-mid hover:text-sd-sec-strong')}
              >
                {audio ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                audio cue
              </button>
              <button
                onClick={clearNotifs}
                className="text-[10px] text-sd-sec-mid transition-colors hover:text-sd-sevcrit"
              >
                Clear all
              </button>
            </div>
          </div>
          {/* v33: severity filter chips */}
          <div className="flex flex-wrap gap-1 border-b border-sd-line px-3 py-2">
            {SEV_FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setSevFilter(f.key)}
                className={cn(
                  'flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide transition-colors',
                  sevFilter === f.key
                    ? 'border-sd-sec-mid/60 bg-sd-line/70 text-sd-ink'
                    : 'border-sd-line text-sd-sec-mid hover:text-sd-sec-strong',
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', f.dot)} aria-hidden />
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-start gap-1.5 border-b border-sd-line px-3 py-2 text-[10px] leading-snug text-sd-sec-dim">
            <Bell className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" aria-hidden />
            Every event is logged here — this panel is the record of truth. Critical/High signals may also
            appear briefly as dismissible heads-up cards (top-right; off in Learn modules and during exams — toggle in Settings).
          </div>
          <div className="max-h-80 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-8 text-center text-[11px] text-sd-sec-dim">{notifs.length ? 'No notifications at this severity' : 'No notifications yet'}</div>
            ) : (
              filtered.slice(0, 40).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start gap-2.5 border-b border-sd-line/60 px-3 py-2 last:border-b-0 hover:bg-sd-line/40"
                >
                  <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', DOT[n.sev])} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold leading-snug text-sd-ink-2">{n.title}</div>
                    {n.msg ? <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{n.msg}</div> : null}
                  </div>
                  <span className="shrink-0 font-mono text-[9px] tabular-nums text-sd-sec-dim">{fmtTime(n.t)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
