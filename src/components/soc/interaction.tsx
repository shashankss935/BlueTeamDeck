'use client'

// ============================================================
// SOC Simulator — v21 advanced interaction kit
// Cursor spotlight, per-card glow, ripples, command palette,
// confetti, 3D tilt, text reveal, segmented control (ticker retired).
// Pure client JS — zero dependencies, tiny payload.
// ============================================================

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

// ------------------------------------------------------------
// useCursorFX — one rAF-throttled pointermove listener that:
//   1. feeds --mx/--my to the app-shell spotlight layer
//   2. feeds --gx/--gy to whichever .card-spotlight is hovered
// ------------------------------------------------------------
export function useCursorFX() {
  useEffect(() => {
    let raf = 0
    let mx = 0
    let my = 0
    const move = (e: PointerEvent) => {
      mx = e.clientX
      my = e.clientY
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const root = document.documentElement
        root.style.setProperty('--mx', `${mx}px`)
        root.style.setProperty('--my', `${my}px`)
        const card = (e.target as Element | null)?.closest?.('.card-spotlight')
        if (card instanceof HTMLElement) {
          const r = card.getBoundingClientRect()
          card.style.setProperty('--gx', `${mx - r.left}px`)
          card.style.setProperty('--gy', `${my - r.top}px`)
        }
      })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
}

// ------------------------------------------------------------
// useRipple — delegated pointerdown: any .press / .ripple host
// gets a soft violet ripple at the click point.
// ------------------------------------------------------------
export function useRipple() {
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const host = (e.target as Element | null)?.closest?.('.press, .ripple')
      if (!(host instanceof HTMLElement)) return
      const r = host.getBoundingClientRect()
      // make sure the ripple clips inside the host
      if (getComputedStyle(host).position === 'static') host.classList.add('relative')
      if (getComputedStyle(host).overflow !== 'hidden') host.classList.add('overflow-hidden')
      const span = document.createElement('span')
      span.className = 'ripple-span'
      const size = Math.max(r.width, r.height) * 2.2
      span.style.width = `${size}px`
      span.style.height = `${size}px`
      span.style.left = `${e.clientX - r.left}px`
      span.style.top = `${e.clientY - r.top}px`
      span.addEventListener('animationend', () => span.remove())
      host.appendChild(span)
    }
    window.addEventListener('pointerdown', down, { passive: true })
    return () => window.removeEventListener('pointerdown', down)
  }, [])
}

// ------------------------------------------------------------
// CommandPalette — ⌘K / Ctrl+K launcher (Linear-style).
// Generic: soc-app passes views + engine actions as items.
// ------------------------------------------------------------
export type PaletteItem = {
  id: string
  label: string
  group: string
  icon?: ReactNode
  keywords?: string
  hint?: string
  run: () => void
}

export function CommandPalette({ open, setOpen, items }: {
  open: boolean
  setOpen: (v: boolean) => void
  items: PaletteItem[]
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const results = (() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((it) =>
      `${it.label} ${it.group} ${it.keywords ?? ''}`.toLowerCase().includes(q),
    )
  })()

  // render-adjust pattern (react.dev/you-might-not-need-an-effect): reset the
  // palette's local state when it (re)opens and clamp the cursor on a new query
  const [prevOpen, setPrevOpen] = useState(open)
  const [prevQuery, setPrevQuery] = useState(query)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) { setQuery(''); setActive(0) }
  }
  if (query !== prevQuery) {
    setPrevQuery(query)
    setActive(0)
  }

  useEffect(() => {
    if (!open) return
    // focus after mount so the scale-in doesn't eat the caret
    const t = setTimeout(() => inputRef.current?.focus(), 30)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
      else if (e.key === 'Enter') {
        e.preventDefault()
        const it = results[active]
        if (it) { setOpen(false); it.run() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, results, active, setOpen])

  // keep the active row in view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Command palette">
      <button
        aria-label="Close command palette"
        className="absolute inset-0 cursor-default bg-black/45 backdrop-blur-md"
        onClick={() => setOpen(false)}
      />
      <div className="glass-pop animate-palette-in relative mx-auto mt-[14vh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-sd-line-soft/70">
        {/* top hairline */}
        <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sd-cobalt-deep/50 to-transparent" />
        <div className="flex items-center gap-2.5 border-b border-sd-line/80 px-4">
          <span className="font-mono text-[11px] font-bold text-sd-cobalt-text/80">▸</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a view or run an action…"
            className="h-12 w-full bg-transparent text-sm text-sd-ink outline-none placeholder:text-sd-sec-mid"
          />
          <kbd className="rounded border border-sd-line-soft bg-sd-line/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec">esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[46vh] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-sd-sec-mid">nothing matches “{query}”</div>
          ) : (
            results.map((it, idx) => {
              const header = it.group !== lastGroup ? it.group : null
              lastGroup = it.group
              return (
                <div key={it.id}>
                  {header ? (
                    <div className="px-3 pb-1 pt-2.5 text-[9px] font-bold uppercase tracking-[0.18em] text-sd-sec-mid">{header}</div>
                  ) : null}
                  <button
                    data-idx={idx}
                    onMouseMove={() => setActive(idx)}
                    onClick={() => { setOpen(false); it.run() }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition-colors',
                      idx === active
                        ? 'bg-sd-cobalt-deep/10 text-sd-ink shadow-[inset_0_0_0_1px_rgba(129,140,248,0.3)]'
                        : 'text-sd-sec',
                    )}
                  >
                    {it.icon ? <span className="shrink-0 text-sd-cobalt-text">{it.icon}</span> : null}
                    <span className="flex-1 truncate">{it.label}</span>
                    {it.hint ? <span className="font-mono text-[10px] text-sd-sec-mid">{it.hint}</span> : null}
                    {idx === active ? <kbd className="rounded border border-sd-line-soft bg-sd-line/70 px-1 font-mono text-[9px] text-sd-sec">↵</kbd> : null}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-sd-line/80 px-4 py-2 text-[10px] text-sd-sec-mid">
          <span><kbd className="font-mono text-sd-sec">↑↓</kbd> navigate</span>
          <span><kbd className="font-mono text-sd-sec">↵</kbd> run</span>
          <span className="ml-auto font-mono text-sd-sec-dim">BLUETEAMDECK SOC</span>
        </div>
      </div>
    </div>
  )
}


// ------------------------------------------------------------
// Confetti — fires a lime/mint/gold burst under the header
// whenever `fire` changes to a new id.
// ------------------------------------------------------------
const CONFETTI_COLORS = ['#4D9FFF', '#8A7CF6', '#34D399', '#FBBF24', '#E6EDF7']

export function Confetti({ fire }: { fire: number | null }) {
  const [bits, setBits] = useState<Array<{ id: number; tx: number; ty: number; rot: number; color: string; delay: number }>>([])

  useEffect(() => {
    if (fire == null) return
    let t: ReturnType<typeof setTimeout> | undefined
    // schedule outside the effect body (async setState — lint-clean)
    const raf = requestAnimationFrame(() => {
      setBits(Array.from({ length: 30 }, (_, i) => ({
        id: fire * 100 + i,
        tx: Math.round((Math.random() - 0.5) * 460),
        ty: Math.round(60 + Math.random() * 300),
        rot: Math.round((Math.random() - 0.5) * 900),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.round(Math.random() * 120),
      })))
      t = setTimeout(() => setBits([]), 1800)
    })
    return () => { cancelAnimationFrame(raf); if (t) clearTimeout(t) }
  }, [fire])

  if (bits.length === 0) return null
  return (
    <div className="confetti-layer" aria-hidden>
      {bits.map((b) => (
        <span
          key={b.id}
          className="confetti-bit"
          style={{
            background: b.color,
            animationDelay: `${b.delay}ms`,
            ['--tx' as string]: `${b.tx}px`,
            ['--ty' as string]: `${b.ty}px`,
            ['--rot' as string]: `${b.rot}deg`,
          }}
        />
      ))}
    </div>
  )
}

// ------------------------------------------------------------
// Tilt — pointer-driven 3D card. Subtle by default (5deg).
// Also feeds --gx/--gy so card-spotlight glare follows along.
// ------------------------------------------------------------
export function Tilt({ children, className, max = 5 }: {
  children: ReactNode
  className?: string
  max?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const onMove = useCallback((e: React.PointerEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    el.style.transform = `perspective(750px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translateY(-2px)`
    el.style.setProperty('--gx', `${e.clientX - r.left}px`)
    el.style.setProperty('--gy', `${e.clientY - r.top}px`)
  }, [max])
  const onLeave = useCallback(() => {
    const el = ref.current
    if (el) el.style.transform = ''
  }, [])
  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={cn('tilt card-spotlight', className)}>
      {children}
    </div>
  )
}


// ------------------------------------------------------------
// useRevealText — progressive text reveal (interview subtitle).
// NOT boot flavor: a question-delivery interaction, never a gate.
// ------------------------------------------------------------
export function useRevealText(text: string, speed = 26) {
  const [n, setN] = useState(0)
  useEffect(() => {
    // reveals once on mount from the initial 0 — no sync setState in the body
    const t = setInterval(() => {
      setN((cur) => {
        if (cur >= text.length) { clearInterval(t); return cur }
        return cur + 1
      })
    }, speed)
    return () => clearInterval(t)
  }, [text, speed])
  return text.slice(0, n)
}

// ------------------------------------------------------------
// Segmented — sliding-pill segmented control. The indicator is
// positioned from the active button's offset, so it glides.
// v58: wraps into multiple rows when options don't fit one line
// (the intensity ladder grew to 5 tiers) — the pill measures all
// four coordinates so it lands correctly on any row.
// ------------------------------------------------------------
export function Segmented<T extends { key: string; label: string; desc?: string }>({ options, active, onSelect, className }: {
  options: T[]
  active: string
  onSelect: (key: string) => void
  className?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ left: number; top: number; width: number; height: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const el = wrapRef.current?.querySelector<HTMLElement>(`[data-key="${active}"]`)
      if (el) setPill({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight })
    }
    measure()
    // re-measure once fonts settle
    const t = setTimeout(measure, 60)
    return () => clearTimeout(t)
  }, [active, options.length])

  return (
    <div ref={wrapRef} className={cn('glass-inset relative flex flex-wrap items-center gap-0.5 rounded-lg border border-sd-line/60 p-0.5', className)} role="group">
      {pill ? (
        <span
          aria-hidden
          className="absolute rounded-[6px] bg-sd-cobalt shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_3px_rgba(11,17,24,0.3)] transition-all duration-300 ease-out"
          style={{ left: pill.left, top: pill.top, width: pill.width, height: pill.height }}
        />
      ) : null}
      {options.map((o) => (
        <button
          key={o.key}
          data-key={o.key}
          title={o.desc || o.label}
          onClick={() => onSelect(o.key)}
          className={cn(
            'press relative z-10 rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors duration-200',
            active === o.key ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink-2',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
