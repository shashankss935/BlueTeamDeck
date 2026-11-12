'use client'

// ============================================================
// CyberRange SOC — v41: client AI kit.
// Shared plumbing for every AI surface on the platform:
//   callAi     — one fetch against /api/soc/ai
//   useAiTask  — busy/error/source state machine per feature
//   AiPanel    — the shared AI response shell (loading, error
//                + retry, source badge) so every AI feature
//                looks and behaves the same
// Features never break when AI is down: the server returns a
// rule-based fallback and the panel says so honestly.
// ============================================================

import { useCallback, useRef, useState } from 'react'
import { Loader2, RotateCcw, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

export type AiTask =
  | 'briefing' | 'quiz-coach' | 'study-plan' | 'hunt-hypotheses'
  | 'incident-narrative' | 'vuln-brief' | 'career-roadmap'
  | 'nl-query' | 'copilot'
  | 'sigma-review' | 'mail-analyst' | 'ioa-tuning' | 'network-analyst'
  | 'playbook-advisor' | 'coldcase-review' | 'framework-tutor' | 'home-guide'
  | 'graph-correlator'
  | 'handover-writer' | 'hunt-report' | 'interview-coach'

export interface AiOutcome<T> {
  ok: boolean
  source: 'ai' | 'fallback' | 'error'
  data: T | null
  retryInSec?: number
  error?: string
}

export async function callAi<T>(task: AiTask, payload?: unknown, signal?: AbortSignal): Promise<AiOutcome<T>> {
  try {
    const res = await fetch('/api/soc/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, payload: payload ?? {} }),
      signal,
    })
    return (await res.json()) as AiOutcome<T>
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    return { ok: false, source: 'error', data: null, error: 'AI service unreachable' }
  }
}

/** Per-feature AI state machine. Each surface mounts its own
 *  instance — requests abort when the component unmounts. */
export function useAiTask<T>(task: AiTask) {
  const [data, setData] = useState<T | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<'ai' | 'fallback' | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const run = useCallback(async (payload?: unknown): Promise<T | null> => {
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    setError(null)
    try {
      const out = await callAi<T>(task, payload, ac.signal)
      if (out.ok) {
        setData(out.data)
        setSource(out.source === 'error' ? null : out.source)
        return out.data
      }
      setError(out.error ?? 'AI request failed')
      return null
    } catch {
      return null // aborted — the new request owns the UI
    } finally {
      if (abortRef.current === ac) setBusy(false)
    }
  }, [task])

  const clear = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setData(null)
    setError(null)
    setSource(null)
    setBusy(false)
  }, [])

  return { data, busy, error, source, run, clear }
}

/* ---------------- shared AI panel shell ---------------- */

export function AiPanel({
  title, busy, error, onRetry, onClose, source, children, className, note,
}: {
  title: string
  busy?: boolean
  error?: string | null
  onRetry?: () => void
  onClose?: () => void
  source?: 'ai' | 'fallback' | null
  children?: React.ReactNode
  className?: string
  note?: string
}) {
  return (
    <div className={cn('rounded-xl border border-cyan-500/25 bg-cyan-500/[0.03] p-4', className)} data-ai-panel>
      <div className="mb-2.5 flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">{title}</span>
        {source ? (
          <span className={cn('rounded px-1.5 py-px font-mono text-[9px] uppercase',
            source === 'ai' ? 'bg-cyan-500/15 text-cyan-300' : 'bg-zinc-700/50 text-zinc-400')}>
            {source === 'ai' ? 'ai' : 'offline rules'}
          </span>
        ) : null}
        {note ? <span className="hidden text-[10px] text-zinc-500 sm:inline">{note}</span> : null}
        <span className="flex-1" />
        {onRetry && !busy ? (
          <button onClick={onRetry} className="press rounded p-1 text-zinc-500 transition-colors hover:text-cyan-300" aria-label="Retry AI request">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        ) : null}
        {onClose ? (
          <button onClick={onClose} className="press rounded p-1 text-zinc-500 transition-colors hover:text-zinc-200" aria-label="Dismiss AI panel">
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {busy ? (
        <div className="space-y-2">
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-zinc-800/70" />
          <div className="h-3.5 w-1/2 animate-pulse rounded bg-zinc-800/70" />
          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-zinc-500">
            <Loader2 className="h-3 w-3 animate-spin text-cyan-300" />
            thinking — grounded in live simulation data…
          </div>
        </div>
      ) : error ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[12px] text-red-400">{error}</p>
          {onRetry ? (
            <Button size="sm" variant="outline" className="press h-7 border-zinc-700 bg-zinc-900 text-[11px] hover:border-cyan-400/50 hover:text-cyan-300" onClick={onRetry}>
              <RotateCcw className="mr-1 h-3 w-3" /> Retry
            </Button>
          ) : null}
        </div>
      ) : (
        children
      )}
    </div>
  )
}

/** Small AI trigger button — consistent across every surface. */
export function AiButton({
  onClick, busy, label, className,
}: {
  onClick: () => void
  busy?: boolean
  label: string
  className?: string
}) {
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={onClick}
      className={cn(
        'press h-8 gap-1.5 border-cyan-500/40 bg-zinc-900 text-xs font-semibold text-cyan-300 transition-colors hover:border-cyan-400/70 hover:text-cyan-200',
        className,
      )}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
      {busy ? 'Thinking…' : label}
    </Button>
  )
}
