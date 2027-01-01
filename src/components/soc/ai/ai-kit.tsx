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
import { storedGuideMode, GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'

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
  code?: string
  certAttempt?: { id: string; examId: string; remainingSec: number } | null
}

export async function callAi<T>(task: AiTask, payload?: unknown, signal?: AbortSignal): Promise<AiOutcome<T>> {
  try {
    const res = await fetch('/api/soc/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [GUIDE_MODE_HEADER]: storedGuideMode() },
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
  const [certLock, setCertLock] = useState<{ id: string; examId: string; remainingSec: number } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const run = useCallback(async (payload?: unknown): Promise<T | null> => {
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    setError(null)
    setCertLock(null)
    try {
      const out = await callAi<T>(task, payload, ac.signal)
      if (out.ok) {
        setData(out.data)
        setSource(out.source === 'error' ? null : out.source)
        return out.data
      }
      setError(out.error ?? 'AI request failed')
      if (out.certAttempt) setCertLock(out.certAttempt)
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
    setCertLock(null)
    setBusy(false)
  }, [])

  return { data, busy, error, source, certLock, run, clear }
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
    <div className={cn('rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.03] p-4', className)} data-ai-panel>
      <div className="mb-2.5 flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-text" />
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sd-cobalt-text">{title}</span>
        {source ? (
          <span className={cn('rounded px-1.5 py-px font-mono text-[9px] uppercase',
            source === 'ai' ? 'bg-sd-cobalt/15 text-sd-cobalt-text' : 'bg-sd-line-soft/50 text-sd-sec')}>
            {source === 'ai' ? 'ai' : 'offline rules'}
          </span>
        ) : null}
        {note ? <span className="hidden text-[10px] text-sd-sec-mid sm:inline">{note}</span> : null}
        <span className="flex-1" />
        {onRetry && !busy ? (
          <button onClick={onRetry} className="press rounded p-1 text-sd-sec-mid transition-colors hover:text-sd-cobalt-text" aria-label="Retry AI request">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        ) : null}
        {onClose ? (
          <button onClick={onClose} className="press rounded p-1 text-sd-sec-mid transition-colors hover:text-sd-ink-2" aria-label="Dismiss AI panel">
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {busy ? (
        <div className="space-y-2">
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-sd-line/70" />
          <div className="h-3.5 w-1/2 animate-pulse rounded bg-sd-line/70" />
          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-sd-sec-mid">
            <Loader2 className="h-3 w-3 animate-spin text-sd-cobalt-text" />
            thinking — grounded in live simulation data…
          </div>
        </div>
      ) : error ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[12px] text-sd-sevcrit">{error}</p>
          {onRetry ? (
            <Button size="sm" variant="outline" className="press h-7 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-cobalt-deep/50 hover:text-sd-cobalt-text" onClick={onRetry}>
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
        'press h-8 gap-1.5 border-sd-cobalt/40 bg-sd-surface text-xs font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep/70 hover:text-sd-cobalt-pale',
        className,
      )}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
      {busy ? 'Thinking…' : label}
    </Button>
  )
}
