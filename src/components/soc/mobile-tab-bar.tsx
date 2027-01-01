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
import { warmView } from './view-warmer'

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
        <div className="animate-fade-in fixed inset-0 z-[97] bg-sd-base/65 backdrop-blur-[2px] lg:hidden" onClick={() => setMoreOpen(false)} aria-hidden />
      ) : null}

      {/* the More bottom sheet — grouped, icons, big rows (thumb-first) */}
      {moreOpen ? (
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="All sections"
          className="animate-sheet-up fixed inset-x-0 bottom-0 z-[98] max-h-[76vh] overflow-y-auto rounded-t-xl border-t border-sd-line bg-sd-surface pb-[max(env(safe-area-inset-bottom),14px)] shadow-[var(--glass-shadow-pop)] lg:hidden"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-sd-line bg-sd-surface2 px-4 py-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-sd-sec">All modules</span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {groups.map((g) => (
            <div key={g} className="border-b border-sd-line/60 last:border-0">
              <p className="px-4 pb-1 pt-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">{g}</p>
              <div className="grid grid-cols-2 gap-1.5 px-2.5 pb-2.5">
                {moreItems.filter((m) => m.group === g).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => go(m.id)}
                    onTouchStart={() => warmView(m.id)}
                    aria-current={current === m.id ? 'page' : undefined}
                    className={cn(
                      'flex min-h-[46px] items-center gap-2 rounded-md border px-3 text-left text-[12.5px] font-semibold transition-colors',
                      current === m.id
                        ? 'border-sd-cobalt/45 bg-sd-surface2 text-sd-cobalt-text'
                        : 'border-transparent text-sd-sec-strong hover:bg-sd-surface2/70',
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
        data-mobile-nav
        aria-label="Primary"
        className="glass fixed inset-x-0 bottom-0 z-[90] flex h-14 shrink-0 items-stretch border-t border-sd-line pb-[max(env(safe-area-inset-bottom),0px)] lg:hidden"
      >
        {items.map((t) => {
          const active = current === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              onTouchStart={() => warmView(t.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={t.label}
              className={cn(
                'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 transition-colors',
                active ? 'text-sd-cobalt-text' : 'text-sd-sec-mid active:text-sd-ink',
              )}
            >
              {active ? <span aria-hidden className="absolute top-0 h-[2px] w-8 rounded-full bg-sd-orange-btn" /> : null}
              <t.icon className="h-5 w-5" aria-hidden />
              <span className="max-w-full truncate text-[10.5px] font-semibold tracking-wide">{t.short ?? t.label}</span>
              {t.id === 'triage' && triageCount > 0 ? (
                <span className="absolute right-2 top-1 min-w-[17px] rounded-full bg-sd-sevcrit-btn px-1 text-center font-mono text-[10px] font-bold leading-[17px] text-sd-on-sevcrit">{triageCount > 99 ? '99+' : triageCount}</span>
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
          className={cn('relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 transition-colors', onMore || moreOpen ? 'text-sd-cobalt-text' : 'text-sd-sec-mid active:text-sd-ink')}
        >
          {onMore || moreOpen ? <span aria-hidden className="absolute top-0 h-[2px] w-8 rounded-full bg-sd-orange-btn" /> : null}
          <Grid3x3 className="h-5 w-5" aria-hidden />
          <span className="text-[10.5px] font-semibold tracking-wide">More</span>
        </button>
      </nav>
    </>,
    document.body,
  )
}
