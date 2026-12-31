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
      {/* search + sort (stacked so nothing clips) */}
      <div className="space-y-2 border-b border-sd-line p-2.5">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
            <Input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              aria-label="Search graph entities"
              placeholder="Search entities…"
              className="h-7.5 border-sd-line bg-sd-surface pl-8 text-[11.5px] text-sd-ink placeholder:text-sd-sec-dim"
            />
          </div>
          {onClose ? (
            <button onClick={onClose} className="press rounded p-1 text-sd-sec-mid hover:text-sd-ink md:hidden" aria-label="Close entity list">
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <Select value={sort} onValueChange={(v) => onSort(v as RailSort)}>
          <SelectTrigger className="h-7 w-full border-sd-line bg-sd-surface text-[11px] text-sd-sec-strong">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-sd-line bg-sd-surface text-[11.5px] text-sd-ink">
            <SelectItem value="connections">Sort: most connected</SelectItem>
            <SelectItem value="name">Sort: name (A–Z)</SelectItem>
            <SelectItem value="recent">Sort: last seen</SelectItem>
          </SelectContent>
        </Select>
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
                    'press inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-wide transition-colors',
                    hidden ? 'border-sd-line bg-transparent text-sd-sec-dim line-through opacity-60' : 'border-sd-line bg-sd-surface2 text-sd-sec-strong hover:border-sd-soft',
                  )}
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: hidden ? 'var(--sec)' : entityColor(t) }} />
                  {t} <span className="font-mono text-sd-sec-dim">{n}</span>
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
                'flex w-full items-center gap-1.5 border-b border-sd-surface px-2 py-1.5 text-left transition-colors',
                active ? 'bg-sd-cobalt/10' : 'hover:bg-sd-surface/60',
                isFocus && 'border-l-2 border-l-sd-cobalt-deep',
              )}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: entityColor(r.type) }} />
              <span className={cn('min-w-0 flex-1 truncate font-mono text-[10.5px]', active ? 'font-semibold text-sd-cobalt-pale' : 'text-sd-sec-strong')}>
                {r.value}
              </span>
              {r.degree >= 2 ? (
                <span className="shrink-0 font-mono text-[9.5px] font-bold text-sd-cobalt-text/80">×{r.degree}</span>
              ) : null}
              <span className="shrink-0 text-[8.5px] text-sd-sec-dim">{timeAgo(r.lastSeen)}</span>
            </button>
          )
        }) : (
          <div className="px-2 py-3 text-[10px] leading-relaxed text-sd-sec-dim">
            {totalRecords ? 'No entity matches this search / filter.' : 'No entities yet — the engine seeds the pool within seconds.'}
          </div>
        )}
      </div>

      {/* footer */}
      <div className="shrink-0 border-t border-sd-line px-2 py-1 text-[9px] text-sd-sec-dim">
        {records.length} of {totalRecords} entities · shared values carry ×N
      </div>
    </div>
  )
}
