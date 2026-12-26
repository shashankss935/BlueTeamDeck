'use client'

/**
 * Motion kit for Signal Desk learning surfaces.
 * Exports motionAllowed() so every JS animation respects BOTH
 * prefers-reduced-motion AND the in-app data-motion preference.
 */
import { useEffect, useRef, useState } from 'react'
import { fmtNum } from './bits'

export function motionAllowed(): boolean {
  if (typeof window === 'undefined') return false
  const dm = document.documentElement.dataset.motion
  if (dm === 'off' || dm === 'reduced') return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  return true
}

export function CountUp({ to, className, duration = 700 }: { to: number; className?: string; duration?: number }) {
  const [v, setV] = useState(to)
  const fromRef = useRef(0)

  useEffect(() => {
    if (!motionAllowed() || fromRef.current === to) {
      fromRef.current = to
      const raf = requestAnimationFrame(() => setV(to))
      return () => cancelAnimationFrame(raf)
    }
    const from = fromRef.current
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setV(Math.round(from + (to - from) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else fromRef.current = to
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, duration])

  return <span className={className}>{fmtNum(v)}</span>
}
