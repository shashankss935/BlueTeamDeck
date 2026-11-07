'use client'

// ============================================================
// Notification Center bell — the ONLY event outlet (zero popups).
// Nothing ever appears on screen by itself: every alert, action
// result and achievement is logged here, silently, and rendered
// only when the analyst opens this panel.
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { useSoc, type NotifSev } from '@/store/soc-client'
import { Bell } from 'lucide-react'
import { cn } from '@/lib/utils'

const DOT: Record<NotifSev, string> = {
  crit: 'bg-red-500',
  high: 'bg-orange-400',
  warn: 'bg-amber-400',
  ok: 'bg-emerald-400',
  info: 'bg-sky-400',
  achievement: 'bg-violet-400',
}

const fmtTime = (t: number) => new Date(t).toLocaleTimeString([], { hour12: false })

export function NotifBell() {
  const { notifs, notifUnread, markNotifsRead, clearNotifs } = useSoc()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)

  // close when clicking anywhere outside the panel
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  return (
    <div className="relative" ref={wrap}>
      <button
        onClick={() => {
          // side effects must stay OUT of the setState updater — React runs
          // updater functions during render, so calling the store's
          // markNotifsRead() there triggers "setState during render".
          const next = !open
          setOpen(next)
          if (next) markNotifsRead()
        }}
        aria-label={`Notification center — ${notifUnread} unread events`}
        title="Notification Center — every event is logged here silently"
        className={cn(
          'relative flex h-7 w-7 items-center justify-center rounded-md border transition-colors',
          open
            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            : 'glass-inset border-zinc-800/60 text-zinc-400 hover:text-zinc-200',
        )}
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
        {notifUnread > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
            {notifUnread > 99 ? '99+' : notifUnread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="glass-pop absolute right-0 top-9 z-50 w-80 overflow-hidden rounded-xl border border-zinc-800 sm:w-96"
          role="dialog"
          aria-label="Notification Center"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2.5">
            <div className="text-xs font-bold text-zinc-100">Notification Center</div>
            <button
              onClick={clearNotifs}
              className="text-[10px] text-zinc-500 transition-colors hover:text-red-400"
            >
              Clear all
            </button>
          </div>
          <div className="flex items-start gap-1.5 border-b border-zinc-800 px-3 py-2 text-[10px] leading-snug text-zinc-600">
            <Bell className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" aria-hidden />
            Zero popups — every event is logged here silently. Nothing ever appears on screen.
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifs.length === 0 ? (
              <div className="px-3 py-8 text-center text-[11px] text-zinc-600">No notifications yet</div>
            ) : (
              notifs.slice(0, 40).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start gap-2.5 border-b border-zinc-800/60 px-3 py-2 last:border-b-0 hover:bg-zinc-800/40"
                >
                  <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', DOT[n.sev])} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold leading-snug text-zinc-200">{n.title}</div>
                    {n.msg ? <div className="mt-0.5 text-[10px] leading-snug text-zinc-500">{n.msg}</div> : null}
                  </div>
                  <span className="shrink-0 font-mono text-[9px] tabular-nums text-zinc-600">{fmtTime(n.t)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
