'use client'

import { useEffect, useRef, useState } from 'react'
import { AudioLines, Mic, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toggleCopilot } from './copilot'

/* ============================================================
 * PhoneFabChooser — ONE floating button on phones (<sm).
 * Avoids stacking voice + copilot orbs at the same corner:
 * opens a restrained chooser sheet for Voice assistant / AI copilot.
 * ============================================================ */
export function PhoneFabChooser({
  openVoice,
  voiceLabel,
  voiceBusy,
  onLectureLive,
}: {
  openVoice: () => void
  voiceLabel: string
  voiceBusy: boolean
  onLectureLive?: boolean
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} id="phone-fab-root" className="pointer-events-auto relative ml-auto mr-3 flex w-fit justify-end sm:hidden">
      {open ? (
        <div
          role="dialog"
          aria-label="Choose an assistant"
          className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),4.75rem)+3.75rem)] z-[71] overflow-hidden rounded-lg border border-sd-line bg-sd-surface shadow-[var(--shadow-elevated)] sm:hidden"
        >
          <p className="border-b border-sd-line px-4 py-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-sd-sec-dim">Choose an assistant</p>
          <div className="grid grid-cols-2 gap-1.5 p-2">
            <button
              type="button"
              onClick={() => { setOpen(false); openVoice() }}
              aria-label={voiceLabel}
              className="press flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2 py-2.5 text-center"
            >
              <Mic className={cn('h-4 w-4', voiceBusy ? 'text-sd-sevcrit' : 'text-sd-cobalt')} aria-hidden />
              <span className="text-[11.5px] font-medium leading-tight text-sd-ink">Voice assistant</span>
              <span className="text-[10px] leading-tight text-sd-sec-mid">{voiceBusy ? 'live — tap to return' : 'talk, teach, command'}</span>
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); toggleCopilot() }}
              aria-label="Open AI copilot"
              className="press flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2 py-2.5 text-center"
            >
              <Sparkles className="h-4 w-4 text-sd-sec" aria-hidden />
              <span className="text-[11.5px] font-medium leading-tight text-sd-ink">AI copilot</span>
              <span className="text-[10px] leading-tight text-sd-sec-mid">ask, analyze, advise</span>
            </button>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        data-testid="phone-assistant-fab"
        aria-label={open ? 'Close the assistant chooser' : 'Open the assistant chooser — voice or AI copilot'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'press relative flex h-11 w-11 items-center justify-center rounded-full border shadow-[var(--shadow-elevated)] transition-colors',
          voiceBusy
            ? 'border-sd-sevcrit bg-sd-sevcrit-btn text-white'
            : 'border-sd-line bg-sd-surface text-sd-ink hover:bg-sd-surface2',
        )}
      >
        {voiceBusy ? <AudioLines className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4 text-sd-cobalt" aria-hidden />}
        {onLectureLive ? (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-sd-surface bg-sd-cobalt-mid"
          />
        ) : null}
      </button>
    </div>
  )
}
