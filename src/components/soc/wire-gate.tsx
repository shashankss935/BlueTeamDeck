'use client'

// ============================================================
// v211 — shared wire gate for the REST-fed views.
//
// WHY: every module that boots from a fetch used the same
// fragile pattern — `if (res.ok) setWire(...)` inside a silent
// catch. On a cold serverless start (Vercel Hobby functions have
// a hard wall-clock; the first request compiles + boots the
// platform store) the route can answer 500 / 503 / timeout and
// the view sat on its spinner FOREVER — the "Pulling mailbox +
// sandbox records from the live estate…" bug. The failure was
// invisible and unrepeatable by clicking.
//
// WHAT THIS GIVES EVERY VIEW:
//   • timeout-guarded fetch (no request can hang past the budget);
//   • an honest ERROR state with the actual reason + a Retry
//     button (and the exact cause: a cold start, a 500, a drop);
//   • automatic background retries with backoff (3 attempts) so
//     a cold-boot blip self-heals without the analyst noticing;
//   • optional silent polling that pauses in hidden tabs (the
//     v57 behavior, kept) and never flashes the gate;
//   • `updatedAt` so views can keep their "refreshed HH:MM:SS" chips.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, RefreshCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface WireState<T> {
  data: T | null
  error: string | null
  loading: boolean
  /** silent reload — keeps the current data on screen, no gate flash */
  refresh: () => Promise<void>
  /** visible retry — clears the error, resets the auto-retry budget */
  retry: () => void
  /** Date.now() of the last successful payload (0 before first success) */
  updatedAt: number
}

export function useWire<T>(url: string, opts?: { intervalMs?: number; timeoutMs?: number }): WireState<T> {
  const intervalMs = opts?.intervalMs ?? 0
  const timeoutMs = opts?.timeoutMs ?? 12_000

  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [updatedAt, setUpdatedAt] = useState(0)
  const [tick, setTick] = useState(0) // forces the auto-retry effect to re-arm after each failed attempt
  const alive = useRef(true)
  const attempts = useRef(0)

  const refresh = useCallback(async (silent: boolean) => {
    if (!silent) setLoading(true)
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal })
      if (!res.ok) throw new Error(`service responded ${res.status}`)
      const json = (await res.json()) as T
      if (!alive.current) return
      setData(json)
      setError(null)
      setUpdatedAt(Date.now())
      attempts.current = 0
    } catch (e) {
      if (!alive.current) return
      setError(e instanceof DOMException && e.name === 'AbortError'
        ? `no answer within ${Math.round(timeoutMs / 1000)}s (cold start or slow service)`
        : e instanceof Error ? e.message : 'service unreachable')
    } finally {
      clearTimeout(timer)
      if (alive.current) setLoading(false)
    }
  }, [url, timeoutMs])

  // initial load + reload whenever the url changes
  useEffect(() => {
    alive.current = true
    void refresh(false)
    return () => { alive.current = false }
  }, [refresh])

  // background polling — silent, hidden tabs pause (v57 semantics kept)
  useEffect(() => {
    if (!intervalMs) return
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void refresh(true)
    }, intervalMs)
    return () => clearInterval(t)
  }, [intervalMs, refresh])

  // auto-retry with backoff — a cold serverless start or a dropped
  // request recovers without the analyst noticing. Budget: 3 tries.
  useEffect(() => {
    if (!error || attempts.current >= 3) return
    attempts.current += 1
    const t = setTimeout(() => { void refresh(true).then(() => setTick((x) => x + 1)) }, 6_000 * attempts.current)
    return () => clearTimeout(t)
  }, [error, tick, refresh])

  const retry = useCallback(() => { attempts.current = 0; void refresh(false) }, [refresh])

  return {
    data,
    error,
    loading,
    refresh: useCallback(() => refresh(true), [refresh]),
    retry,
    updatedAt,
  }
}

/** Spinner with an honest elapsed counter — after 5 s it explains that the
 *  first load on a cold host compiles + boots the platform (a few seconds),
 *  so nobody stares at a silent spinner wondering. */
export function WireLoading({ label, hint, elapsed }: { label: string; hint?: string; elapsed: number }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid">
      <Loader2 className="h-7 w-7 animate-spin text-sd-cobalt-mid" />
      <p className="text-sm">{label}</p>
      <p className="font-mono text-[11px] text-sd-sec-dim">{elapsed}s</p>
      {elapsed >= 5 && (
        <p className="max-w-md text-center text-[11px] text-sd-sec-dim">
          {hint ?? 'First load on a cold host compiles and boots the platform — this can take a few seconds. If it stalls, the error card will take over with a retry.'}
        </p>
      )}
    </div>
  )
}

/** The honest failure card — the exact reason, a Retry button, and the note
 *  that auto-retry is already running in the background. */
export function WireError({ label, error, onRetry, note }: { label: string; error: string; onRetry: () => void; note?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/10">
        <WifiOff className="h-5 w-5 text-sd-sevcrit" />
      </div>
      <p className="text-sm font-semibold text-sd-sec-strong">{label} did not load</p>
      <p className="max-w-md text-center text-[12px] text-sd-sec-mid">{error}</p>
      <p className="max-w-md text-center text-[11px] text-sd-sec-dim">
        {note ?? 'This is usually a cold serverless start — automatic retries are already running in the background.'}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry now
      </Button>
    </div>
  )
}

/** One-line drop-in for views that boot from a single GET: renders the
 *  children with the ready payload, the loading gate while fetching, and
 *  the honest error card on failure. */
export function WireGate<T>({ wire, label, hint, children, className }: {
  wire: WireState<T>
  label: string
  hint?: string
  children: (data: T) => React.ReactNode
  className?: string
}) {
  const [elapsed, setElapsed] = useState(0)
  const loading = wire.loading && !wire.data
  // reset happens inside the interval tick (async), never synchronously
  // in the effect body — synchronous setState in an effect cascades renders
  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => (loading ? s + 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [loading])
  if (wire.data) return <div className={className}>{children(wire.data)}</div>
  if (loading) return <WireLoading label={label} hint={hint} elapsed={elapsed} />
  return <WireError label={label} error={wire.error ?? 'service unreachable'} onRetry={wire.retry} />
}

/** Convenience for views that keep their own gate layout but want the
 *  honest error branch — mirrors the shape the old `if (!wire)` blocks had. */
export function wireFailed<T>(wire: WireState<T>): boolean {
  return !wire.data && !wire.loading && !!wire.error
}

export const wireGateCn = cn
