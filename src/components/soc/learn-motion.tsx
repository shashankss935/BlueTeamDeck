'use client'

/**
 * v96 motion kit for the learning surfaces.
 * CountUp — animates a number from 0 to `to` on mount (rAF, eased).
 * Values change on the server without remount, so the effect re-runs
 * on `to` and animates from the previous value.
 */
import { useEffect, useRef, useState } from 'react'
import { fmtNum } from './bits'

export function CountUp({ to, className, duration = 900 }: { to: number; className?: string; duration?: number }) {
  const [v, setV] = useState(0)
  const fromRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3) // easeOutCubic
      setV(Math.round(from + (to - from) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else fromRef.current = to
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, duration])

  return <span className={className}>{fmtNum(v)}</span>
}
