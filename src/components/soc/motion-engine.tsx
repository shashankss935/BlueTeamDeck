'use client'

// ============================================================
// BlueTeamDeck v10 — Motion Engine (zero dependencies)
//
// Lightweight, GPU-only dynamic interaction primitives:
//   • ScrollRevealObserver: wires [data-reveal] elements to
//     smoothly enter once as they intersect the viewport.
//   • PointerRimTracker: updates --mx / --my CSS custom props
//     on [data-rim] cards for an architectural hairline sheen
//     that follows the cursor without heavy glow blobs.
//   • ScrollProgressBar: hairline cobalt indicator pinned to
//     sticky headers showing real vertical scroll progress.
//   • RoutePulseBar: subtle top hairline sweep triggered each
//     time the active SOC view changes.
//
// Every helper respects BOTH prefers-reduced-motion AND the
// in-app data-motion="off" | "reduced" preference.
// ============================================================

import { useEffect, useState, type RefObject } from 'react'
import { motionAllowed } from './learn-motion'

export function ScrollRevealObserver({
  rootRef,
  watchKey,
}: {
  rootRef?: RefObject<HTMLElement | null>
  watchKey?: string
} = {}) {
  useEffect(() => {
    const scope = rootRef?.current ?? document
    const nodes = Array.from(scope.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (!nodes.length) return

    if (!motionAllowed() || typeof IntersectionObserver === 'undefined') {
      for (const el of nodes) el.setAttribute('data-revealed', 'true')
      return
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-revealed', 'true')
            io.unobserve(entry.target)
          }
        }
      },
      {
        root: rootRef?.current ?? null,
        threshold: 0.08,
        rootMargin: '0px 0px -24px 0px',
      },
    )

    for (const el of nodes) {
      if (el.getAttribute('data-revealed') === 'true') continue
      const rect = el.getBoundingClientRect()
      const rootHeight = rootRef?.current?.clientHeight ?? window.innerHeight
      // Reveal immediately if already inside or above the initial viewport
      if (rect.top < rootHeight * 0.96) {
        el.setAttribute('data-revealed', 'true')
      } else {
        io.observe(el)
      }
    }

    return () => io.disconnect()
  }, [rootRef, watchKey])

  return null
}

export function PointerRimTracker() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches
    if (isCoarse) return

    let activeEl: HTMLElement | null = null
    let raf = 0
    let lastX = 0
    let lastY = 0

    const flush = () => {
      raf = 0
      if (!activeEl || !motionAllowed()) return
      const rect = activeEl.getBoundingClientRect()
      const x = lastX - rect.left
      const y = lastY - rect.top
      activeEl.style.setProperty('--mx', `${x.toFixed(1)}px`)
      activeEl.style.setProperty('--my', `${y.toFixed(1)}px`)
    }

    const onMove = (e: PointerEvent) => {
      if (!motionAllowed()) return
      const target = (e.target as Element | null)?.closest?.('[data-rim]') as HTMLElement | null
      if (activeEl && activeEl !== target) {
        activeEl.removeAttribute('data-rim-active')
      }
      activeEl = target
      if (!target) return
      target.setAttribute('data-rim-active', 'true')
      lastX = e.clientX
      lastY = e.clientY
      if (!raf) raf = requestAnimationFrame(flush)
    }

    const onLeave = () => {
      if (activeEl) {
        activeEl.removeAttribute('data-rim-active')
        activeEl = null
      }
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave, { passive: true })
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return null
}

export function ScrollProgressBar({
  targetRef,
  className = '',
}: {
  targetRef?: RefObject<HTMLElement | null>
  className?: string
}) {
  const [pct, setPct] = useState(0)

  useEffect(() => {
    const el = targetRef?.current ?? null
    let raf = 0

    const calc = () => {
      raf = 0
      if (el) {
        const max = Math.max(0, el.scrollHeight - el.clientHeight)
        setPct(max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0)
      } else {
        const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        setPct(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0)
      }
    }

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(calc)
    }

    const target: EventTarget = el ?? window
    target.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    raf = requestAnimationFrame(calc)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      target.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [targetRef])

  return (
    <span
      aria-hidden
      className={`btd-scroll-rail ${className}`}
      style={{ transform: `scaleX(${pct.toFixed(4)})` }}
    />
  )
}

export function RoutePulseBar({ routeKey }: { routeKey: string }) {
  return <span key={routeKey} aria-hidden className="btd-route-pulse" />
}
