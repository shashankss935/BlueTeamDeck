'use client'

// ============================================================
// CyberRange SOC — v33: keyboard shortcuts overlay
// Press `?` anywhere (outside a text field) for the cheat sheet.
// Every entry listed here is a REAL binding — the overlay is
// generated from the same tables the views consume, so it can
// never advertise a shortcut that does not exist.
// ============================================================

import { useEffect, useState } from 'react'
import { X, Keyboard } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ShortcutDef { keys: string; label: string; where?: string }

/** Global bindings — active on every view (unless typing in a field). */
export const GLOBAL_SHORTCUTS: ShortcutDef[] = [
  { keys: '⌘K / Ctrl+K', label: 'Command palette — jump to any view or engine action' },
  { keys: '⌘J / Ctrl+J', label: 'AI Copilot — context-aware assistant on every view' },
  { keys: '?', label: 'This shortcuts sheet' },
  { keys: 'Esc', label: 'Close overlays (palette, shortcuts, dialogs)' },
]

/** Lesson Studio (Academy course reader) bindings — active inside an open course. */
export const ACADEMY_SHORTCUTS: ShortcutDef[] = [
  { keys: '← / →', label: 'Previous / next lesson (Lesson Studio)' },
  { keys: 'F', label: 'Full-page reading on / off (Lesson Studio)' },
]

/** Triage workspace bindings — active in Alert Triage (keyboard triage mode). */
export const TRIAGE_SHORTCUTS: ShortcutDef[] = [
  { keys: 'J / K', label: 'Move down / up the queue (selection follows)' },
  { keys: 'Enter', label: 'Open the selected alert in the investigation pane' },
  { keys: 'I', label: 'Start investigation on the selected alert' },
  { keys: '1 / 2 / 3', label: 'Classify: True Positive / Benign True Positive / False Positive' },
  { keys: 'E', label: 'Escalate the selected alert to Tier 2' },
  { keys: 'N', label: 'Focus the triage note box' },
  { keys: '/', label: 'Focus the queue search (entity pivot)' },
]

const SECTIONS: Array<{ title: string; items: ShortcutDef[] }> = [
  { title: 'Global', items: GLOBAL_SHORTCUTS },
  { title: 'Lesson Studio — Academy course reader', items: ACADEMY_SHORTCUTS },
  { title: 'Alert Triage — keyboard workflow', items: TRIAGE_SHORTCUTS },
]

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-200 shadow-[inset_0_-1px_0_rgba(0,0,0,0.4)]">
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
      if (e.key === '?') {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-label="Keyboard shortcuts"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-pop w-full max-w-lg rounded-xl border border-zinc-700/60 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-cyan-300" />
          <h2 className="text-sm font-bold text-zinc-100">Keyboard shortcuts</h2>
          <button onClick={() => setOpen(false)} aria-label="Close shortcuts" className="press ml-auto rounded p-1 text-zinc-500 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4">
          {SECTIONS.map((sec) => (
            <div key={sec.title}>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-500">{sec.title}</div>
              <div className="space-y-1">
                {sec.items.map((s) => (
                  <div key={s.keys + s.label} className={cn('flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-zinc-800/40')}>
                    <span className="flex w-28 shrink-0 justify-end gap-1">
                      {s.keys.split(' / ').map((k) => <Kbd key={k}>{k}</Kbd>)}
                    </span>
                    <span className="text-xs text-zinc-300">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="border-t border-zinc-800 pt-3 text-[10px] leading-relaxed text-zinc-600">
            Shortcuts pause while you type. The queue is also fully mouse-driven — the keyboard is a power lane, never a requirement.
          </p>
        </div>
      </div>
    </div>
  )
}
