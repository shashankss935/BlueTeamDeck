'use client'

// ============================================================
// v254 DataTable — the unified scannable-data surface for every
// dense list in the deck (findings, alerts, audits, scans).
//
// One component, five scannability pillars:
//   • sticky header + tabular numerals + hover rails — dense data
//     stays readable while it scrolls
//   • built-in search (deferred, so typing never blocks rapid
//     input), facet chips with live counts, and click-to-sort
//     columns (aria-sort, three-state cycle, caller's base order
//     preserved while no sort is active)
//   • expandable inspection drawers — deep detail WITHOUT leaving
//     the screen: a pure-CSS grid-rows accordion on the spring
//     token, honoring prefers-reduced-motion and data-density
//   • touch-first: coarse pointers get a 44px floor on every
//     control (.touch-target) and padded rows; keyboard rows
//     (Tab focuses a row, Enter activates it); honest focus rings
//   • designed states for everything: loading skeleton, EmptyState,
//     a polite live region announcing result counts
//
// Pure helpers are exported for tests (house rule: logic that can
// be pure stays pure — see packet-capture.tsx).
// ============================================================

import { Fragment, useDeferredValue, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, RotateCcw, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EmptyState } from './bits'

export type SortDir = 'asc' | 'desc'

export interface DtSortState {
  key: string
  dir: SortDir
}

export interface DtColumn<T> {
  /** stable key — also the sort identity */
  key: string
  header: ReactNode
  align?: 'left' | 'right' | 'center'
  /** extra classes for the th */
  th?: string
  /** extra classes for every td in this column */
  td?: string
  /** when present the column is click-sortable (three-state cycle) */
  sort?: (row: T) => string | number | null
  render: (row: T) => ReactNode
}

export interface DtFacet<T> {
  key: string
  /** aria label for the chip group */
  label: string
  /** ordered values offered as chips */
  values: string[]
  /** the row's value for this facet (null = in no offered chip) */
  get: (row: T) => string | null
}

/** case-insensitive substring match — the search contract */
export function dtMatchText(haystack: string, needle: string): boolean {
  const q = needle.trim().toLowerCase()
  if (!q) return true
  return haystack.toLowerCase().includes(q)
}

/** AND across facet groups, OR within a group; an empty group passes */
export function dtFacetPass<T>(row: T, active: Record<string, string[]>, facets: DtFacet<T>[]): boolean {
  for (const f of facets) {
    const sel = active[f.key]
    if (!sel || !sel.length) continue
    const v = f.get(row)
    if (v == null || !sel.includes(v)) return false
  }
  return true
}

/** null-sinking comparator: numbers numerically, strings lexically */
export function dtCompare(a: string | number | null, b: string | number | null): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

/** three-state header cycle: asc → desc → clear */
export function dtCycleSort(key: string, cur: DtSortState | null): DtSortState | null {
  if (!cur || cur.key !== key) return { key, dir: 'asc' }
  if (cur.dir === 'asc') return { key, dir: 'desc' }
  return null
}

export function DataTable<T>(props: {
  rows: T[]
  columns: DtColumn<T>[]
  getRowId: (row: T) => string
  ariaLabel: string
  /** built-in search (deferred so typing never blocks input) */
  search?: { placeholder: string; text: (row: T) => string }
  /** built-in facet chips (counts computed from rows) */
  facets?: DtFacet<T>[]
  /** caller's base order while no column sort is active */
  baseSort?: (a: T, b: T) => number
  /** the sort the table opens with (null = caller's order) */
  defaultSort?: DtSortState | null
  /** inline inspection drawer per row (omitted = no expander column) */
  expanded?: (row: T) => ReactNode
  onRowClick?: (row: T) => void
  rowTone?: (row: T) => string
  loading?: boolean
  emptyIcon?: ReactNode
  emptyTitle: string
  emptyHint?: string
  /** rendered under the table — (shown, total) */
  footer?: (shown: number, total: number) => ReactNode
  /** max height of the scroll viewport (tailwind class) */
  viewportClass?: string
  /** min width of the table (tailwind class) */
  minWidthClass?: string
  /** 50x Part 4C: bounded rendering — initial rows kept + Show-more
   *  pagination (keyboard + SR accessible). Omitted = all rows (the
   *  historical behaviour, for bounded-at-source lists). */
  pageSize?: number
}) {
  const {
    rows, columns, getRowId, ariaLabel, search, facets = [], baseSort, defaultSort = null,
    expanded, onRowClick, rowTone, loading, emptyIcon, emptyTitle, emptyHint, footer,
    viewportClass = 'md:max-h-[64vh]', minWidthClass = 'min-w-[720px] md:min-w-[880px]', pageSize,
  } = props

  const [query, setQuery] = useState('')
  const dq = useDeferredValue(query)
  const [active, setActive] = useState<Record<string, string[]>>({})
  const [sort, setSort] = useState<DtSortState | null>(defaultSort)
  const [openId, setOpenId] = useState<string | null>(null)
  // 50x Part 4C: bounded rendering — the page grows by pageSize on demand
  const [pageLimit, setPageLimit] = useState(pageSize ?? Number.POSITIVE_INFINITY)

  const toggleFacet = (key: string, v: string) => {
    setActive((prev) => {
      const cur = prev[key] ?? []
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
      return { ...prev, [key]: next }
    })
  }

  /** live counts per facet value — chips carry their evidence */
  const counts = useMemo(() => {
    const out: Record<string, Record<string, number>> = {}
    for (const f of facets) {
      const m: Record<string, number> = {}
      for (const v of f.values) m[v] = 0
      for (const r of rows) {
        const v = f.get(r)
        if (v != null && v in m) m[v]++
      }
      out[f.key] = m
    }
    return out
  }, [rows, facets])

  const visible = useMemo(() => {
    let out = rows
    if (search && dq.trim()) out = out.filter((r) => dtMatchText(search.text(r), dq))
    if (facets.length) out = out.filter((r) => dtFacetPass(r, active, facets))
    if (sort) {
      const col = columns.find((c) => c.key === sort.key)
      const sv = col?.sort
      if (sv) {
        const dir = sort.dir === 'asc' ? 1 : -1
        out = [...out].sort((a, b) => dir * dtCompare(sv(a), sv(b)))
      }
    } else if (baseSort) {
      out = [...out].sort(baseSort)
    }
    return out
  }, [rows, columns, facets, active, dq, sort, search, baseSort])

  const filtering = dq.trim() !== '' || Object.values(active).some((a) => a.length > 0)

  const reset = () => {
    setQuery('')
    setActive({})
    setSort(defaultSort)
  }

  const onRowKey = (row: T) => (e: ReactKeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === 'Enter' && onRowClick) {
      e.preventDefault()
      onRowClick(row)
    }
  }

  const hasExpander = typeof expanded === 'function'
  const colCount = columns.length + (hasExpander ? 1 : 0)

  return (
    <div className="space-y-2">
      {/* toolbar — search + facet chips + reset (the table's own controls) */}
      {search || facets.length ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {search ? (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" aria-hidden />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={search.placeholder}
                aria-label={`Search ${ariaLabel}`}
                className="touch-target h-9 w-full rounded-md border border-sd-line-soft bg-sd-surface pl-8 pr-7 text-[11px] text-sd-ink placeholder:text-sd-sec-dim focus-visible:border-sd-cobalt/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sd-cobalt/40"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="press absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-sd-sec-mid hover:text-sd-ink"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              ) : null}
            </div>
          ) : null}
          {facets.map((f) => (
            <div key={f.key} role="group" aria-label={f.label} className="flex flex-wrap items-center gap-1.5">
              {f.values.map((v) => {
                const on = (active[f.key] ?? []).includes(v)
                const count = counts[f.key]?.[v] ?? 0
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => toggleFacet(f.key, v)}
                    aria-pressed={on}
                    title={`${v} — ${count} matching rows`}
                    className={cn(
                      'press touch-target rounded-md border px-2 py-1 text-[10px] font-semibold',
                      on
                        ? 'border-sd-cobalt-deep/40 bg-sd-cobalt/12 text-sd-cobalt-fixed-text'
                        : 'border-sd-line-soft bg-sd-surface text-sd-sec hover:border-sd-sec-mid/60 hover:text-sd-sec-strong',
                    )}
                  >
                    {v}
                    <span className="ml-1 font-mono text-[9px] tabular-nums opacity-70">{count}</span>
                  </button>
                )
              })}
            </div>
          ))}
          {filtering ? (
            <button
              type="button"
              onClick={reset}
              title="Clear search, facet filters and sort"
              className="press touch-target ml-auto flex items-center gap-1 rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-semibold text-sd-sec hover:border-sd-sec-mid/60 hover:text-sd-sec-strong"
            >
              <RotateCcw className="h-3 w-3" aria-hidden /> Reset
            </button>
          ) : null}
        </div>
      ) : null}

      {/* the table — sticky header, tabular numerals, hover rails */}
      <div className="overflow-hidden rounded-lg border border-sd-line">
        <div className={cn('overflow-auto', viewportClass)}>
          <table className={cn('w-full border-collapse text-left tabular-nums', minWidthClass)} aria-label={ariaLabel}>
            <thead className="sticky top-0 z-10 bg-sd-base text-[10px] uppercase tracking-wider text-sd-sec-mid">
              <tr className="border-b border-sd-line">
                {hasExpander ? <th className="w-7 px-2 py-2" scope="col" aria-label="Expand row" /> : null}
                {columns.map((c) => {
                  const sorted = sort?.key === c.key
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={c.sort ? (sorted ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                      className={cn(
                        'px-2 py-2 font-semibold',
                        c.align === 'right' && 'text-right',
                        c.align === 'center' && 'text-center',
                        c.th,
                      )}
                    >
                      {c.sort ? (
                        <button
                          type="button"
                          onClick={() => setSort((s) => dtCycleSort(c.key, s))}
                          className="press inline-flex items-center gap-1 hover:text-sd-sec-strong"
                          title={`Sort by ${typeof c.header === 'string' ? c.header : c.key}`}
                        >
                          {c.header}
                          {sorted ? (
                            sort.dir === 'asc' ? (
                              <ArrowUp className="h-2.5 w-2.5" aria-hidden />
                            ) : (
                              <ArrowDown className="h-2.5 w-2.5" aria-hidden />
                            )
                          ) : null}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {loading && visible.length === 0
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`sk-${i}`} className="border-b border-sd-line/40">
                      {hasExpander ? <td className="dt-td px-2" /> : null}
                      {columns.map((c) => (
                        <td key={c.key} className="dt-td px-2 py-3">
                          <div className="animate-pulse-soft h-3 rounded bg-sd-line/50" style={{ width: `${55 + ((i * 13 + c.key.length * 7) % 40)}%` }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : visible.slice(0, pageLimit).map((r) => {
                    const id = getRowId(r)
                    const open = openId === id
                    return (
                      <Fragment key={id}>
                        <tr
                          tabIndex={onRowClick ? 0 : undefined}
                          onClick={onRowClick ? () => onRowClick(r) : undefined}
                          onKeyDown={onRowClick ? onRowKey(r) : undefined}
                          className={cn(
                            'border-b border-sd-line/60 transition-colors hover:bg-sd-line/40',
                            'focus-visible:bg-sd-line/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sd-cobalt/40',
                            onRowClick && 'cursor-pointer',
                            rowTone?.(r),
                            open && 'bg-sd-line/30',
                          )}
                        >
                          {hasExpander ? (
                            <td className="dt-td px-2 py-2.5">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setOpenId(open ? null : id) }}
                                aria-expanded={open}
                                aria-controls={`dt-drawer-${id}`}
                                aria-label={open ? 'Collapse row details' : 'Expand row details'}
                                className="press touch-target flex items-center justify-center rounded text-sd-sec-mid hover:text-sd-sec-strong"
                              >
                                {open ? <ChevronDown className="h-3.5 w-3.5" aria-hidden /> : <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
                              </button>
                            </td>
                          ) : null}
                          {columns.map((c) => (
                            <td key={c.key} className={cn('dt-td px-2 py-2.5 align-top', c.td)}>
                              {c.render(r)}
                            </td>
                          ))}
                        </tr>
                        {hasExpander ? (
                          <tr key={`${id}-drawer`}>
                            <td colSpan={colCount} className="dt-td p-0">
                              <div id={`dt-drawer-${id}`} className="dt-drawer" data-open={open ? 'true' : 'false'}>
                                <div>
                                  <div className="row-enter px-3 py-3">{open ? expanded(r) : null}</div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    )
                  })}
            </tbody>
          </table>
          {!loading && visible.length === 0 ? (
            <EmptyState icon={emptyIcon} title={emptyTitle} hint={emptyHint} />
          ) : null}
        </div>
      </div>
      {pageSize && Number.isFinite(pageLimit) && visible.length > pageLimit ? (
        <div className="flex items-center justify-between gap-2 border-t border-sd-line pt-2 text-xs text-sd-sec-mid">
          <span className="font-mono tabular-nums">Showing {Math.min(pageLimit, visible.length)} of {visible.length}</span>
          <button
            type="button"
            onClick={() => setPageLimit((l) => l + pageSize!)}
            className="press rounded-md border border-sd-line bg-sd-surface px-3 py-1.5 text-xs font-medium text-sd-ink hover:bg-sd-surface2"
          >
            Show {Math.min(pageSize, visible.length - pageLimit)} more — {visible.length - pageLimit} row{visible.length - pageLimit === 1 ? '' : 's'} below
          </button>
        </div>
      ) : null}
      {/* polite count + footer */}
      <span className="sr-only" aria-live="polite">
        {filtering ? `${visible.length} of ${rows.length} rows shown` : ''}
      </span>
      {footer ? footer(Math.min(visible.length, pageLimit), rows.length) : null}
    </div>
  )
}
