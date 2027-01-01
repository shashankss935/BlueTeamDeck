'use client'

// ============================================================
// v222 P0-1 — ModuleBoundary: the in-shell route-level error
// boundary. A render/exception inside ANY module view is caught
// HERE — navigation, the rail, the shell and every other module
// keep working; the broken module shows an honest error card
// with a Retry button instead of Next.js tearing the whole SPA
// down to "Application error".
//
// Draft restore: views that hold editor text (Sigma rule YAML,
// playbook notes, mail queries…) can register their draft via
// <DraftPersistence keys> — on crash the draft is already in
// localStorage, and the boundary's Retry re-mounts the view,
// which reads the draft back. The boundary itself never touches
// core state; it is presentation-only recovery.
// ============================================================

import { Component, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

export const CHUNK_RELOAD_KEY = 'btd-chunk-reload-ts'
export const CHUNK_RELOAD_COOLDOWN_MS = 30_000

const CHUNK_ERROR_RE = /Failed to load chunk|ChunkLoadError|Loading chunk \d+ failed|dynamically imported module|Importing a module script failed/i

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  return CHUNK_ERROR_RE.test(name) || CHUNK_ERROR_RE.test(message)
}

export function shouldAutoReloadForChunkError(now = Date.now()): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_KEY)
    const last = raw ? Number(raw) : 0
    return !Number.isFinite(last) || last <= 0 || now - last > CHUNK_RELOAD_COOLDOWN_MS
  } catch {
    return false
  }
}

export function markChunkReload(now = Date.now()): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now))
  } catch { /* private mode — best-effort */ }
}

interface BoundaryProps {
  /** module id for the error header, e.g. 'sigma' */
  view: string
  children: ReactNode
}

interface BoundaryState {
  error: Error | null
  /** increments to force a clean remount of the child view */
  attempt: number
  /** true when auto-reload was skipped because a reload already ran recently */
  reloadBlocked: boolean
}

export class ModuleBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, attempt: 0, reloadBlocked: false }

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { error }
  }

  componentDidUpdate(prevProps: BoundaryProps): void {
    if (prevProps.view !== this.props.view && this.state.error) {
      this.setState({ error: null, attempt: 0, reloadBlocked: false })
    }
  }

  componentDidCatch(error: Error): void {
    // honest console evidence for the analyst / bug reports; never sent anywhere
    console.error(`[ModuleBoundary:${this.props.view}] render failed — recovered in-shell`, error)
    if (isChunkLoadError(error)) {
      if (shouldAutoReloadForChunkError()) {
        markChunkReload()
        window.location.reload()
        return
      }
      this.setState({ reloadBlocked: true })
    }
  }

  private reloadPage = () => {
    markChunkReload()
    window.location.reload()
  }

  private retry = () => {
    // Next.js/Turbopack caches rejected dynamic import() promises; an in-place
    // remount cannot re-fetch a stale or missing chunk hash, so reload cleanly.
    if (isChunkLoadError(this.state.error)) {
      this.reloadPage()
      return
    }
    this.setState((s) => ({ error: null, attempt: s.attempt + 1, reloadBlocked: false }))
  }

  render() {
    if (this.state.error) {
      const { view } = this.props
      const chunkErr = isChunkLoadError(this.state.error)
      return (
        <div role="alert" data-module-boundary={view} className="mx-auto max-w-2xl rounded-xl border border-sd-sevcrit-btn/40 bg-sd-surface/60 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sd-sevcrit-soft" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-sd-ink">
                {chunkErr ? 'This module needs a quick refresh to finish loading.' : 'This module hit an error — the rest of the desk is fine.'}
              </h2>
              <p className="mt-1 text-sm text-sd-sec">
                {chunkErr ? (
                  <>
                    The <span className="font-mono">{view}</span> bundle could not be loaded (usually after an update or brief network drop).
                    {this.state.reloadBlocked ? ' Automatic reload was paused to avoid a loop — click below to retry.' : ' Reloading fetches the latest build while keeping your saved progress and drafts intact.'}
                  </>
                ) : (
                  <>
                    The <span className="font-mono">{view}</span> view failed to render
                    ({String(this.state.error.message || this.state.error).slice(0, 140)}).
                    Nothing you did caused it, and your workspace state is untouched —
                    any unsaved editor text for this module is kept locally and comes back on retry.
                  </>
                )}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={this.retry} data-boundary-retry
                  className="inline-flex items-center gap-1.5 rounded-md border border-sd-cobalt-btn bg-sd-cobalt-btn px-3 py-1.5 text-xs font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep">
                  <RotateCcw className="h-3.5 w-3.5" /> {chunkErr ? 'Reload module' : 'Retry module'}
                </button>
                {!chunkErr ? (
                  <button type="button" onClick={this.reloadPage}
                    className="inline-flex items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface px-3 py-1.5 text-xs font-semibold text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-ink">
                    Reload page
                  </button>
                ) : null}
                <span className="text-[11px] text-sd-sec-mid">attempt {this.state.attempt + 1}</span>
              </div>
            </div>
          </div>
        </div>
      )
    }
    return <div key={this.state.attempt} data-boundary-attempt={this.state.attempt}>{this.props.children}</div>
  }
}

/* ------------------------------------------------------------
   DraftPersistence — a tiny helper hook views already call; the
   draft lives in localStorage under `btd-draft-<view>`, so a
   boundary remount (or a full reload) restores it. Pure UI state.
   ------------------------------------------------------------ */

export function saveDraft(view: string, text: string): void {
  if (typeof window === 'undefined' || !text) return
  try {
    if (text.length > 64_000) return // bounded; drafts are editor text only
    window.localStorage.setItem(`btd-draft-${view}`, text)
  } catch { /* private mode — drafts are best-effort */ }
}

export function loadDraft(view: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(`btd-draft-${view}`)
  } catch {
    return null
  }
}

export function clearDraft(view: string): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.removeItem(`btd-draft-${view}`) } catch { /* best-effort */ }
}
