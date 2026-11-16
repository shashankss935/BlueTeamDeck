// ============================================================
// CyberRange SOC — v33: IOC watchlist
// The analyst's pinned indicators: saved from live lookups with
// a note, re-searchable in one click, exportable as CSV. This is
// the "keep an eye on this" list every CTI workflow starts with.
// localStorage-backed, browser-guarded, pure helpers for tests.
// ============================================================

import type { WatchlistRow } from '@/lib/soc/report-export'

export type { WatchlistRow }

const KEY = 'soc-ioc-watchlist-v1'
const MAX_ROWS = 60

export function loadWatchlist(): WatchlistRow[] {
  if (typeof window === 'undefined') return []
  try {
    const rows = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as WatchlistRow[]
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

function save(rows: WatchlistRow[]): WatchlistRow[] {
  // v67: return the PERSISTED set — the caller previously received the
  // unsliced array while storage held the capped one, and the extra oldest
  // row vanished on next load (in-memory set diverged from localStorage)
  const capped = rows.slice(0, MAX_ROWS)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(capped))
  } catch {
    /* private mode — session-only watchlist */
  }
  return capped
}

export function watchlistHas(rows: WatchlistRow[], value: string): boolean {
  return rows.some((r) => r.value === value)
}

/** Pin an indicator (deduped by value). Returns the new row set. */
export function pinToWatchlist(value: string, kind: string, note = ''): WatchlistRow[] {
  const v = (value ?? '').trim()
  if (!v) return loadWatchlist()
  const rows = loadWatchlist()
  if (watchlistHas(rows, v)) return rows
  return save([{ value: v, kind, note, addedAt: Date.now() }, ...rows])
}

/** Update the note on a pinned row. Returns the new row set. */
export function annotateWatchlist(value: string, note: string): WatchlistRow[] {
  const rows = loadWatchlist()
  return save(rows.map((r) => (r.value === value ? { ...r, note } : r)))
}

export function removeFromWatchlist(value: string): WatchlistRow[] {
  const rows = loadWatchlist()
  return save(rows.filter((r) => r.value !== value))
}
