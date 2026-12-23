'use client'

// ============================================================
// BlueTeamDeck — keyboard shortcuts overlay (v33; BATCH 7 honest).
// Press `?` anywhere (outside a text field) for the cheat sheet.
// Every entry listed here is a REAL binding: the overlay and the
// views both consume the ONE shared source (lib/soc/shared/
// shortcuts.ts) — the overlay renders the display tables, the
// views dispatch on the same module's machine maps, and
// shortcutTablesConsistent() (pinned by tests) proves the two
// halves can never drift.
// ============================================================

import { useEffect, useState } from 'react'
import { X, Keyboard } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  GLOBAL_SHORTCUTS, ACADEMY_SHORTCUTS, TRIAGE_SHORTCUTS, GOTO_SHORTCUTS,
  GLOBAL_KEYBINDS, type ShortcutDef,
} from '@/lib/soc/shared/shortcuts'

const SECTIONS: Array<{ title: string; items: ShortcutDef[] }> = [
  { title: 'Global', items: GLOBAL_SHORTCUTS },
  { title: 'Go to module — two-key sequences (v221)', items: GOTO_SHORTCUTS },
  { title: 'Lesson Studio — Academy course reader', items: ACADEMY_SHORTCUTS },
  { title: 'Alert Triage — keyboard workflow', items: TRIAGE_SHORTCUTS },
]

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded border border-sd-line-soft bg-sd-line/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sd-ink-2 shadow-[inset_0_-1px_0_rgba(0,0,0,0.4)]">
      {children}
    </kbd>
  )
}

export function ShortcutsOverlay() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (typing) return
      if (e.key === GLOBAL_KEYBINDS.shortcuts) {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key.toLowerCase() === GLOBAL_KEYBINDS.close) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-sd-base/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-label="Keyboard shortcuts"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-pop w-full max-w-lg rounded-xl border border-sd-line-soft/60 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-sd-cobalt-text" />
          <h2 className="text-sm font-bold text-sd-ink">Keyboard shortcuts</h2>
          <button onClick={() => setOpen(false)} aria-label="Close shortcuts" className="press ml-auto rounded p-1 text-sd-sec-mid hover:text-sd-ink-2">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4">
          {SECTIONS.map((sec) => (
            <div key={sec.title}>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-sd-sec-mid">{sec.title}</div>
              <div className="space-y-1">
                {sec.items.map((s) => (
                  <div key={s.keys + s.label} className={cn('flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-sd-line/40')}>
                    <span className="flex w-28 shrink-0 justify-end gap-1">
                      {s.keys.split(' / ').map((k) => <Kbd key={k}>{k}</Kbd>)}
                    </span>
                    <span className="text-xs text-sd-sec-strong">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="border-t border-sd-line pt-3 text-[10px] leading-relaxed text-sd-sec-dim">
            Shortcuts pause while you type. The queue is also fully mouse-driven — the keyboard is a power lane, never a requirement.
          </p>
        </div>
      </div>
    </div>
  )
}
