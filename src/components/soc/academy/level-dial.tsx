// ============================================================
// BlueTeamDeck SOC Simulator — Academy learning-level dial (v96.2)
// Redesign of the v93 flat segmented control: the three levels
// were labels-only — the difference between them was invisible
// until you happened to flip one. The dial makes the mechanism
// legible: a notch-meter trigger shows where you are, and the
// popover spells out what each level actually changes (same copy
// as LEVELS — the honest, implemented behavior) plus the one
// fact people keep asking about: levels are presentation state,
// progress is shared, nothing is gated.
// Presentation state only — see academy-level.ts. The real
// course gate is the checkpoint (server-graded), untouched here.
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, GraduationCap, Sprout, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LEVELS } from '@/lib/soc/academy-level'
import type { LearningLevel } from '@/lib/soc/academy-types'

/** per-level voice: icon, chip tone, meter fill — utilities are
 *  mapped to sd-* role tokens so both themes render correctly */
const LEVEL_FACE: Record<LearningLevel, {
  icon: typeof Sprout
  trigger: string   // active trigger chip
  ink: string       // icon ink inside the chip
  chip: string      // icon-chip tone variant
  notches: string   // lit meter notches
}> = {
  beginner: {
    icon: Sprout,
    trigger: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
    ink: 'text-sd-mint-text',
    chip: 'icon-chip-teal',
    notches: 'bg-sd-mint',
  },
  mid: {
    icon: GraduationCap,
    trigger: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text',
    ink: 'text-sd-cobalt-text',
    chip: 'icon-chip',
    notches: 'bg-sd-cobalt-deep',
  },
  high: {
    icon: Zap,
    trigger: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
    ink: 'text-sd-sevhigh',
    chip: 'icon-chip-amber',
    notches: 'bg-sd-sevhigh',
  },
}

const NOTCH_LIT: Record<LearningLevel, number> = { beginner: 1, mid: 2, high: 3 }

export function LevelDial({ level, onChange }: {
  /** level state is OWNED by lesson-studio (one useLearningLevel instance)
   *  — a second instance here would write localStorage without re-rendering
   *  the reader, so the lesson would ignore the switch */
  level: LearningLevel
  onChange: (l: LearningLevel) => void
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const face = LEVEL_FACE[level]

  // v136: anchor the popover to the trigger at OPEN TIME (event-driven)
  // instead of a useLayoutEffect — measuring in the click handler gives
  // the same fresh geometry with no cascading render, and the closed
  // state no longer needs a setState to clear the anchor (pos is simply
  // recomputed on every open; the popover renders only open && pos).
  // Clamped to the viewport — fixed (not absolute) so no
  // overflow-hidden ancestor can clip it.
  const togglePop = () => {
    if (open) { setOpen(false); return }
    const r = btnRef.current?.getBoundingClientRect()
    if (!r) return
    const width = Math.min(340, window.innerWidth - 24)
    setPos({
      left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)),
      top: r.bottom + 6,
    })
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!popRef.current?.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const reflow = () => setOpen(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    // any scroll (the app scrolls <main>, not window) dismisses the popover
    document.addEventListener('scroll', reflow, true)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
      document.removeEventListener('scroll', reflow, true)
    }
  }, [open])

  const lit = NOTCH_LIT[level]

  return (
    <>
      <button
        ref={btnRef}
        onClick={togglePop}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Change learning level"
        title="Learning level — presentation only; progress is shared across levels"
        className={cn(
          'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition-colors',
          open ? face.trigger : 'border-sd-line bg-sd-surface/60 text-sd-sec hover:border-sd-cobalt/40 hover:text-sd-cobalt-text',
        )}
      >
        {/* notch meter: 1 / 2 / 3 lit by level */}
        <span aria-hidden className="flex items-end gap-[3px]">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={cn('w-[3px] rounded-sm transition-colors duration-200', i < lit ? face.notches : 'bg-sd-line-soft')}
              style={{ height: 5 + i * 3 }}
            />
          ))}
        </span>
        <face.icon aria-hidden className="h-3.5 w-3.5" />
        <span>{LEVELS.find((l) => l.id === level)?.label}</span>
        <ChevronDown aria-hidden className={cn('h-3 w-3 opacity-60 transition-transform duration-200', open && 'rotate-180')} />
      </button>

      {open && pos ? (
        <>
          {/* click-away layer (transparent) */}
          <div aria-hidden className="fixed inset-0 z-40" onPointerDown={() => setOpen(false)} />
          <div
            ref={popRef}
            role="dialog"
            aria-label="Learning level"
            style={{ left: pos.left, top: pos.top, width: 'min(340px, calc(100vw - 1.5rem))' }}
            className="g-card rise fixed z-50 p-1.5"
          >
            {LEVELS.map((l, i) => {
              const f = LEVEL_FACE[l.id]
              const Icon = f.icon
              const active = level === l.id
              return (
                <button
                  key={l.id}
                  onClick={() => { onChange(l.id); setOpen(false) }}
                  aria-pressed={active}
                  className={cn(
                    'rise flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                    active ? 'border-sd-cobalt/40 bg-sd-cobalt/10' : 'border-transparent hover:border-sd-line-soft hover:bg-sd-line/40',
                  )}
                  style={{ animationDelay: `${i * 55}ms` }}
                >
                  <span aria-hidden className={cn('icon-chip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', f.chip)}>
                    <Icon className={cn('h-4 w-4', f.ink)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-sd-ink">
                      {l.label}
                      {l.id === 'mid' ? (
                        <span className="rounded border border-sd-line-soft px-1 py-px text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">default</span>
                      ) : null}
                      {active ? <Check aria-hidden className="h-3 w-3 text-sd-cobalt-text" /> : null}
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-relaxed text-sd-sec-mid">{l.blurb}</span>
                  </span>
                </button>
              )
            })}
            <p className="mt-1 border-t border-sd-line px-3 py-2.5 text-[9px] leading-relaxed text-sd-sec-dim">
              Presentation only — one lesson, three readings. Progress, XP and checkpoints are shared across all levels; nothing is locked.
            </p>
          </div>
        </>
      ) : null}
    </>
  )
}
