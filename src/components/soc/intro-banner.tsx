'use client'

// BlueTeamDeck non-blocking intro banner (once per session, <=2.4s,
// skippable by click/Escape, disabled under prefers-reduced-motion).
// Never covers or blocks login/signup inputs — forms are interactive at t=0.
import { useEffect, useState } from 'react'
import { RangeMark } from './logo'

const SESSION_KEY = 'btd-intro-seen-v1'

export function IntroBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
      if (sessionStorage.getItem(SESSION_KEY)) return
      sessionStorage.setItem(SESSION_KEY, '1')
    } catch {
      return
    }
    const showTimer = window.setTimeout(() => setVisible(true), 0)
    const hideTimer = window.setTimeout(() => setVisible(false), 2400)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVisible(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(showTimer)
      window.clearTimeout(hideTimer)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={() => setVisible(false)}
      className="fixed bottom-4 right-4 z-40 flex max-w-xs cursor-pointer items-center gap-3 rounded-xl border border-sd-line-soft bg-sd-surface/95 px-3.5 py-2.5 shadow-lg backdrop-blur"
    >
      <RangeMark className="h-9 w-9 text-sd-ink" animated />
      <div className="min-w-0">
        <div className="text-[12px] font-extrabold tracking-tight text-sd-ink">
          BlueTeam<span className="text-sd-orange-btn">Deck</span>
        </div>
        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-sd-mint-text">
          Shield ready · click/Esc to skip
        </div>
      </div>
    </div>
  )
}
