'use client'

// ============================================================
// CyberRange SOC — v45: link-analysis ENTITY RAIL (left pane).
// The standard fix for "can not even see what is written in
// it": commercial workbenches never rely on canvas text alone —
// the full entity inventory lives in a searchable, sortable
// list beside the graph (Maltego's entity table, Sentinel's
// incident entities sidebar). Every value readable at any zoom.
//   · search — instant filter across type + value
//   · sort — connections (default) / name / most recent
//   · type facets — toggle entity types on/off across the
//     whole workbench (graph obeys the same set)
//   · rows show degree (×N) and last-seen; click selects the
//     node and opens the inspector
// ============================================================

import { Search, X } from 'lucide-react'
import type { EntityRecord } from '@/lib/soc/entity-graph-model'
import { entityColor } from './palette'
import { timeAgo } from '../bits'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type RailSort = 'connections' | 'name' | 'recent'

export interface EntityRailProps {
  records: EntityRecord[]
  totalRecords: number
  typeCounts: Record<string, number>
  hiddenTypes: ReadonlySet<string>
  selectedKey: string | null
  focusKey: string | null
  search: string
  sort: RailSort
  onSearch: (v: string) => void
  onSort: (s: RailSort) => void
  onToggleType: (t: string) => void
  onSelect: (key: string) => void
  onClose?: () => void
}

export function EntityRail({
  records, totalRecords, typeCounts, hiddenTypes, selectedKey, focusKey,
  search, sort, onSearch, onSort, onToggleType, onSelect, onClose,
}: EntityRailProps) {
  const facets = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])
  return (
    <div className="flex h-full min-h-0 flex-col" data-link-rail>
      {/* search + sort (stacked so nothing truncates on narrow panes) */}
      <div className="space-y-2 border-b border-sd-line bg-sd-surface p-2.5">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
            <Input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              aria-label="Search graph entities"
              placeholder="Search entities…"
              className="h-8 w-full border-sd-line bg-sd-surface2 pl-8 text-[11.5px] text-sd-ink placeholder:text-sd-sec-dim"
            />
          </div>
          {onClose ? (
            <button onClick={onClose} className="press rounded p-1 text-sd-sec-mid hover:text-sd-ink md:hidden" aria-label="Close entity list">
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">Sort by</span>
          <Select value={sort} onValueChange={(v) => onSort(v as RailSort)}>
            <SelectTrigger className="h-7 w-[132px] shrink-0 border-sd-line bg-sd-surface2 text-[11px] text-sd-ink-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-sd-line bg-sd-surface text-[11.5px] text-sd-ink-2">
              <SelectItem value="connections">Connections</SelectItem>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="recent">Last seen</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {/* type facets */}
        {facets.length ? (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {facets.map(([t, n]) => {
              const hidden = hiddenTypes.has(t)
              return (
                <button
                  key={t}
                  onClick={() => onToggleType(t)}
                  title={hidden ? `Show ${t} entities` : `Hide ${t} entities`}
                  className={cn(
                    'press inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize transition-colors',
                    hidden ? 'border-sd-line bg-transparent text-sd-sec-dim line-through opacity-60' : 'border-sd-line bg-sd-surface2 text-sd-ink-2 hover:border-sd-sec-dim',
                  )}
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: hidden ? '#52525B' : entityColor(t) }} />
                  {t.replaceAll('_', ' ')} <span className="font-mono text-sd-sec-dim">{n}</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      {/* rows */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {records.length ? records.map((r) => {
          const active = r.key === selectedKey
          const isFocus = r.key === focusKey
          return (
            <button
              key={r.key}
              onClick={() => onSelect(r.key)}
              title={`${r.type} — appears in ${r.degree} alert${r.degree === 1 ? '' : 's'} · first seen ${timeAgo(r.firstSeen)}`}
              className={cn(
                'flex w-full items-center gap-2 border-b border-sd-line-soft px-2.5 py-2 text-left transition-colors',
                active ? 'bg-sd-surface2' : 'hover:bg-sd-surface2/60',
                isFocus && 'border-l-2 border-l-sd-cobalt',
              )}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: entityColor(r.type) }} />
              <span className={cn('min-w-0 flex-1 truncate font-mono text-[11px]', active ? 'font-semibold text-sd-ink' : 'text-sd-ink-2')}>
                {r.value}
              </span>
              {r.degree >= 2 ? (
                <span className="shrink-0 font-mono text-[10px] font-medium text-sd-cobalt-text">×{r.degree}</span>
              ) : null}
              <span className="shrink-0 text-[10px] text-sd-sec-dim">{timeAgo(r.lastSeen)}</span>
            </button>
          )
        }) : (
          <div className="px-3 py-4 text-[11px] leading-relaxed text-sd-sec-dim">
            {totalRecords ? 'No entity matches this search or filter.' : 'No entities yet — alerts populate the graph automatically.'}
          </div>
        )}
      </div>

      {/* footer */}
      <div className="shrink-0 border-t border-sd-line bg-sd-surface px-2.5 py-1.5 font-mono text-[10px] text-sd-sec-dim">
        {records.length} of {totalRecords} entities
      </div>
    </div>
  )
}
