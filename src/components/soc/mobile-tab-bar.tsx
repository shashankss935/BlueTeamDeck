'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v132 MobileTabBar
// The phone (<640px) primary navigation. Four patterns that make a
// console app usable one-handed:
//   • 56px touch targets in the THUMB ARC (bottom, not top)
//   • 4 primary tabs + a More sheet (a 19-view app cannot fit in 5 —
//     More is honest about it and keeps the primaries one tap away)
//   • safe-area padding (env(safe-area-inset-bottom)) for notched phones
//   • the live triage badge rides on the queue tab
// The More sheet is a bottom sheet (not a dropdown — dropdowns near
// the screen edge are a thumb hazard), grouped by hub with icons.
// ============================================================

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { LucideIcon } from 'lucide-react'
import { Grid3x3, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SocView } from '@/store/soc-client'

interface TabItem { id: SocView; label: string; short?: string; icon: LucideIcon }
interface MoreItem { id: SocView; label: string; icon: LucideIcon; group: string }

export function MobileTabBar({
  current,
  items,
  moreItems,
  onNavigate,
  triageCount,
}: {
  current: SocView
  items: TabItem[]
  moreItems: MoreItem[]
  onNavigate: (v: SocView) => void
  triageCount: number
}) {
  const [moreOpen, setMoreOpen] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const onMore = moreItems.some((m) => m.id === current)

  // tap outside / Escape closes the sheet
  useEffect(() => {
    if (!moreOpen) return
    const onDoc = (e: PointerEvent) => {
      if (sheetRef.current?.contains(e.target as HTMLElement)) return
      if ((e.target as HTMLElement).closest('[data-more-toggle]')) return
      setMoreOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false) }
    document.addEventListener('pointerdown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  // navigating anywhere closes the sheet
  const go = (v: SocView) => {
    onNavigate(v)
    setMoreOpen(false)
  }

  // group the More list by hub label for scannability
  const groups = Array.from(new Set(moreItems.map((m) => m.group)))

  // v174 (hydration fix): mounted-gate — the OLD guard was only
  // `typeof document === 'undefined'`, which passes on the CLIENT's first
  // render (hydration pass), so the portaled <nav> entered the tree while
  // React was still comparing against the server HTML → React #418
  // "Hydration failed because the server rendered HTML didn't match the
  // client" → the whole app crashed to the error page on EVERY load.
  // useSyncExternalStore keeps server tree = null and first client
  // render = null (identical trees → hydration passes); the portal mounts
  // a frame later.
  const mounted = useSyncExternalStore(
    () => () => {},               // no-op subscribe — the value flips once
    () => true,                   // client snapshot
    () => false,                  // server snapshot
  )
  if (!mounted || typeof document === 'undefined') return null
  return createPortal(
    <>
      {/* the sheet backdrop — below the bar, above content */}
      {moreOpen ? (
        <div className="fixed inset-0 z-[97] bg-black/60 backdrop-blur-[2px] sm:hidden" onClick={() => setMoreOpen(false)} aria-hidden />
      ) : null}

      {/* the More bottom sheet — grouped, icons, big rows (thumb-first) */}
      {moreOpen ? (
        <div
          ref={sheetRef}
          role="dialog"
          aria-label="All sections"
          className="fixed inset-x-0 bottom-0 z-[98] max-h-[70vh] overflow-y-auto rounded-t-2xl border-t border-sd-line-soft/80 bg-sd-surface/95 pb-[max(env(safe-area-inset-bottom),12px)] shadow-2xl sm:hidden"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-sd-line bg-sd-surface/95 px-4 py-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-sd-sec">All sections</span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close"
              className="press flex h-8 w-8 items-center justify-center rounded-lg text-sd-sec-mid hover:bg-sd-line hover:text-sd-ink-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {groups.map((g) => (
            <div key={g} className="border-b border-sd-line/60 last:border-0">
              <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">{g}</p>
              <div className="grid grid-cols-2 gap-1 px-2 pb-2">
                {moreItems.filter((m) => m.group === g).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => go(m.id)}
                    aria-current={current === m.id ? 'page' : undefined}
                    className={cn(
                      'press flex min-h-[48px] items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium',
                      current === m.id ? 'bg-sd-cobalt/12 text-sd-cobalt-pale ring-1 ring-inset ring-sd-cobalt-deep/30' : 'text-sd-sec-strong active:bg-sd-line',
                    )}
                  >
                    <m.icon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="truncate">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* the bar itself */}
      <nav
        aria-label="Primary"
        className="glass fixed inset-x-0 bottom-0 z-[110] flex h-14 shrink-0 items-stretch border-t pb-[max(env(safe-area-inset-bottom),0px)] sm:hidden"
      >
        {items.map((t) => {
          const active = current === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={t.label}
              className={cn(
                'press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5',
                active ? 'text-sd-cobalt-text' : 'text-sd-sec-mid active:text-sd-sec-strong',
              )}
            >
              {active ? <span aria-hidden className="absolute top-0 h-[2px] w-8 rounded-full bg-sd-cobalt-deep" /> : null}
              <t.icon className="h-5 w-5" aria-hidden />
              {/* v135: SHORT phone labels (2–4 chars) — the full names
                  ("Alert Triage", "SIEM Terminal") truncated mid-word at
                  69px/tab on iPhones; short labels never wrap or clip. */}
              <span className="max-w-full truncate text-[10px] font-semibold tracking-wide">{t.short ?? t.label}</span>
              {t.id === 'triage' && triageCount > 0 ? (
                // v192 light pass: solid rose block → deep brick pill with
                // white text (outlined twin of the desktop badge, sized for
                // the tab bar) so it doesn't shout on the cream chrome.
                <span className="absolute right-2 top-1.5 min-w-[16px] rounded-full bg-sd-sevcrit-btn px-1 text-center text-[9px] font-bold leading-4 text-white dark:bg-sd-sevcrit-btn">{triageCount > 99 ? '99+' : triageCount}</span>
              ) : null}
            </button>
          )
        })}
        <button
          type="button"
          data-more-toggle
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-current={onMore ? 'page' : undefined}
          className={cn('press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5', onMore || moreOpen ? 'text-sd-cobalt-text' : 'text-sd-sec-mid active:text-sd-sec-strong')}
        >
          {moreOpen ? <span aria-hidden className="absolute top-0 h-[2px] w-8 rounded-full bg-sd-cobalt-deep" /> : null}
          <Grid3x3 className="h-5 w-5" aria-hidden />
          <span className="text-[9px] font-semibold tracking-wide">More</span>
        </button>
      </nav>
    </>,
    document.body,
  )
}
