'use client'

// ============================================================
// SOC Simulator — v21 advanced interaction kit
// Cursor spotlight, per-card glow, ripples, command palette,
// confetti, 3D tilt, text reveal, segmented control (ticker retired).
// Pure client JS — zero dependencies, tiny payload.
// ============================================================

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

import { motionAllowed } from './learn-motion'

export function useCursorFX() {
  // Retired: spotlight layers are hidden in Signal Desk; keeping export for callers.
}

// ------------------------------------------------------------
// useRipple — delegated pointerdown: any .press / .ripple host
// gets a quiet Signal Orange wash at the click point.
// ------------------------------------------------------------
export function useRipple() {
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!motionAllowed()) return
      const host = (e.target as Element | null)?.closest?.('.press, .ripple')
      if (!(host instanceof HTMLElement)) return
      const r = host.getBoundingClientRect()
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
        className="absolute inset-0 cursor-default bg-sd-base/65 backdrop-blur-md"
        onClick={() => setOpen(false)}
      />
      <div className="glass-pop animate-palette-in relative mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl border border-sd-line">
        <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sd-cobalt via-sd-orange-btn to-sd-cobalt opacity-80" />
        <div className="flex items-center gap-2.5 border-b border-sd-line/80 px-4">
          <span className="font-mono text-[11px] font-bold text-sd-cobalt-text">▸</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a view or run an action…"
            className="h-12 w-full bg-transparent text-sm text-sd-ink outline-none placeholder:text-sd-sec-dim"
          />
          <kbd className="kbd-sd">esc</kbd>
        </div>

        <div ref={listRef} role="listbox" aria-label="Commands" className="max-h-[58vh] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-sd-sec-mid">No commands match “{query}”</div>
          ) : (
            results.map((it, idx) => {
              const header = it.group !== lastGroup ? it.group : null
              lastGroup = it.group
              return (
                <div key={it.id}>
                  {header ? (
                    <div className="px-3 pb-1 pt-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-sd-sec-dim">{header}</div>
                  ) : null}
                  <button
                    role="option"
                    aria-selected={idx === active}
                    data-idx={idx}
                    onMouseMove={() => setActive(idx)}
                    onClick={() => { setOpen(false); it.run() }}
                    className={cn(
                      'flex min-h-[38px] w-full items-center gap-2.5 rounded-md border border-transparent px-3 py-2 text-left text-[13px] transition-colors',
                      idx === active
                        ? 'border-sd-cobalt/35 bg-sd-surface2 text-sd-ink font-medium'
                        : 'text-sd-sec hover:text-sd-ink',
                    )}
                  >
                    {it.icon ? <span className="shrink-0 text-sd-cobalt-text">{it.icon}</span> : null}
                    <span className="flex-1 truncate">{it.label}</span>
                    {it.hint ? <span className="font-mono text-[10.5px] text-sd-sec-dim">{it.hint}</span> : null}
                    {idx === active ? <kbd className="kbd-sd text-[10px]">↵</kbd> : null}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-sd-line/80 bg-sd-surface2/60 px-4 py-2 text-[10.5px] text-sd-sec-mid">
          <span><kbd className="kbd-sd mr-1 text-[10px]">↑↓</kbd>navigate</span>
          <span><kbd className="kbd-sd mr-1 text-[10px]">↵</kbd>run</span>
          <span className="ml-auto font-mono tracking-[0.12em] text-sd-sec-dim">BLUETEAMDECK</span>
        </div>
      </div>
    </div>
  )
}


// ------------------------------------------------------------
// Confetti — fires a Signal Desk burst under the header
// whenever `fire` changes to a new id (honors reduced motion).
// ------------------------------------------------------------
const CONFETTI_COLORS = ['#0047AB', '#FF7A29', '#5ED6A5', '#F59E0B', '#9DB8FF']

export function Confetti({ fire }: { fire: number | null }) {
  const [bits, setBits] = useState<Array<{ id: number; tx: number; ty: number; rot: number; color: string; delay: number }>>([])

  useEffect(() => {
    if (fire == null || !motionAllowed()) return
    let t: ReturnType<typeof setTimeout> | undefined
    const raf = requestAnimationFrame(() => {
      setBits(Array.from({ length: 28 }, (_, i) => ({
        id: fire * 100 + i,
        tx: Math.round((Math.random() - 0.5) * 440),
        ty: Math.round(60 + Math.random() * 280),
        rot: Math.round((Math.random() - 0.5) * 900),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.round(Math.random() * 110),
      })))
      t = setTimeout(() => setBits([]), 1700)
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
// Tilt — pointer-driven card wrapper (kept flat per Signal Desk).
// ------------------------------------------------------------
export function Tilt({ children, className }: {
  children: ReactNode
  className?: string
  max?: number
}) {
  return <div className={cn('tilt card-spotlight', className)}>{children}</div>
}


// ------------------------------------------------------------
// useRevealText — progressive text reveal (interview subtitle).
// Respects reduced motion and resets cleanly on text change.
// ------------------------------------------------------------
export function useRevealText(text: string, speed = 26) {
  const [state, setState] = useState({ text, n: 0 })
  const n = state.text === text ? state.n : 0
  useEffect(() => {
    if (!motionAllowed()) {
      const raf = requestAnimationFrame(() => setState({ text, n: text.length }))
      return () => cancelAnimationFrame(raf)
    }
    const t = setInterval(() => {
      setState((cur) => {
        const curN = cur.text === text ? cur.n : 0
        if (curN >= text.length) { clearInterval(t); return { text, n: curN } }
        return { text, n: curN + 1 }
      })
    }, speed)
    return () => clearInterval(t)
  }, [text, speed])
  return text.slice(0, n)
}

// ------------------------------------------------------------
// Segmented — sliding-pill segmented control. Active button stays
// transparent so the underlying pill glides smoothly between items.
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
    const t = setTimeout(measure, 60)
    window.addEventListener('resize', measure)
    return () => { clearTimeout(t); window.removeEventListener('resize', measure) }
  }, [active, options.length])

  return (
    <div ref={wrapRef} className={cn('glass-inset relative flex flex-wrap items-center gap-0.5 rounded-md border border-sd-line p-0.5', className)} role="group">
      {pill ? (
        <span
          aria-hidden
          className="absolute rounded-[4px] bg-sd-cobalt-btn transition-all duration-200 ease-[var(--sd-ease)]"
          style={{ left: pill.left, top: pill.top, width: pill.width, height: pill.height }}
        />
      ) : null}
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          data-key={o.key}
          aria-pressed={active === o.key}
          title={o.desc || o.label}
          onClick={() => onSelect(o.key)}
          className={cn(
            'relative z-10 rounded-[4px] px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wide transition-colors duration-150',
            active === o.key
              ? pill ? 'text-sd-on-cobalt' : 'bg-sd-cobalt-btn text-sd-on-cobalt'
              : 'text-sd-sec-mid hover:text-sd-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
