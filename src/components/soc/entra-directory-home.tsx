'use client'

// ============================================================
// Identity Vault — Search-First Directory Home
// & Date/Time + Location Telemetry Query Bar (v6).
//
// DESIGN PRINCIPLES:
//   • Search-and-find FIRST — never pre-dumps the alert's user,
//     sign-ins, locations, or risk events before the analyst searches.
//   • Zero culprit highlighting: every employee across the entire
//     project (USERNAMES + 6 ESTATES + org peers + queue) is equal
//     with a canonical Employee ID (EMP-XXXXX / SVC-XXXX).
//   • Calm, spacious Identity Vault × Signal Desk visual craft.
//   • Strict sd-* tokens (zero hardcoded hex) & guided={false} safe.
// ============================================================

import { useMemo, useState } from 'react'
import {
  ArrowRight, Building2, Calendar, Clock, Fingerprint, KeyRound, MapPin, Search, Shield, Users, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  searchProjectDirectory,
  type ProjectDirectoryEntry,
} from '@/lib/soc/shared/entra-investigation'
import { CopyMini } from './entra-investigation-views'

const LOCATION_SUGGESTIONS = [
  'Bengaluru', 'Hyderabad', 'Mumbai', 'London', 'Frankfurt', 'New York',
  'Seattle', 'Singapore', 'Amsterdam', 'Tokyo', 'Paris', 'Toronto', 'Sydney',
  'India', 'United Kingdom', 'Germany', 'United States', 'IN', 'GB', 'DE', 'US', 'SG',
] as const

export type TimePreset = '1h' | '6h' | '24h' | '7d' | '30d' | 'all'

export interface TelemetryFilterState {
  applied: boolean
  preset: TimePreset
  fromIso: string
  toIso: string
  location: string
  keyword: string
}

export function createEmptyTelemetryFilter(): TelemetryFilterState {
  return { applied: false, preset: '24h', fromIso: '', toIso: '', location: '', keyword: '' }
}

function toDatetimeLocalValue(ms: number): string {
  const d = new Date(ms)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 16)
}

function presetToRange(preset: TimePreset, refMs: number): { fromIso: string; toIso: string } {
  if (preset === 'all') return { fromIso: '', toIso: '' }
  const hours = preset === '1h' ? 1 : preset === '6h' ? 6 : preset === '24h' ? 24 : preset === '7d' ? 168 : 720
  return {
    fromIso: toDatetimeLocalValue(refMs - hours * 3_600_000),
    toIso: toDatetimeLocalValue(refMs + 30 * 60_000),
  }
}

/** Pure matcher checking whether a record falls inside the analyst's searched date/time, location, and keyword filter. */
export function matchesTelemetryFilter(
  ts: string,
  locationText: string,
  keywordBlob: string,
  filter: TelemetryFilterState,
): boolean {
  if (!filter.applied) return false
  const ms = Date.parse(ts)
  if (filter.fromIso) {
    const fMs = Date.parse(filter.fromIso.endsWith('Z') ? filter.fromIso : `${filter.fromIso}:00Z`)
    if (!Number.isNaN(fMs) && !Number.isNaN(ms) && ms < fMs) return false
  }
  if (filter.toIso) {
    const tMs = Date.parse(filter.toIso.endsWith('Z') ? filter.toIso : `${filter.toIso}:59Z`)
    if (!Number.isNaN(tMs) && !Number.isNaN(ms) && ms > tMs) return false
  }
  const loc = filter.location.trim().toLowerCase()
  if (loc && !locationText.toLowerCase().includes(loc)) return false
  const kw = filter.keyword.trim().toLowerCase()
  if (kw && !keywordBlob.toLowerCase().includes(kw)) return false
  return true
}

export function EntraTelemetryQueryBar({
  title,
  refTimestamp,
  filter,
  onChange,
  resultCount,
  placeholder = 'IP, app, error code, or keyword…',
  extraSlot,
}: {
  title: string
  refTimestamp: string
  filter: TelemetryFilterState
  onChange: (next: TelemetryFilterState) => void
  resultCount?: number
  placeholder?: string
  extraSlot?: React.ReactNode
}) {
  const refMs = useMemo(() => {
    const parsed = Date.parse(refTimestamp)
    return Number.isNaN(parsed) ? Date.UTC(2027, 0, 1, 12, 0, 0) : parsed
  }, [refTimestamp])

  const [draft, setDraft] = useState<TelemetryFilterState>(() => {
    if (filter.applied) return filter
    const r = presetToRange('24h', refMs)
    return { ...filter, fromIso: r.fromIso, toIso: r.toIso }
  })

  const applySearch = (override?: TelemetryFilterState) => {
    const target = override ?? draft
    onChange({ ...target, applied: true })
  }

  const pickPreset = (preset: TimePreset) => {
    const r = presetToRange(preset, refMs)
    setDraft((prev) => ({ ...prev, preset, fromIso: r.fromIso, toIso: r.toIso }))
  }

  const clearAll = () => {
    const empty = createEmptyTelemetryFilter()
    const r = presetToRange('24h', refMs)
    setDraft({ ...empty, fromIso: r.fromIso, toIso: r.toIso })
    onChange(empty)
  }

  const refLabel = new Date(refMs).toISOString().replace('T', ' ').slice(0, 16) + 'Z'

  return (
    <div className="@container vault-card rounded-2xl border border-sd-line bg-sd-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-sd-line-soft">
        <div className="flex items-center gap-2">
          <Search className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden />
          <span className="text-[12px] font-semibold text-sd-ink">{title}</span>
          <span className="rounded bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-mid">
            UTC ref {refLabel}
          </span>
        </div>
        {filter.applied && typeof resultCount === 'number' ? (
          <span className="font-mono text-[10px] font-medium text-sd-cobalt-text">
            {resultCount} matching record{resultCount === 1 ? '' : 's'}
          </span>
        ) : null}
      </div>

      {/* Time presets */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-sd-sec-dim mr-1">
          <Clock className="h-3 w-3" aria-hidden /> Window:
        </span>
        {([
          ['1h', 'Last 1h'],
          ['6h', 'Last 6h'],
          ['24h', 'Last 24h'],
          ['7d', 'Last 7d'],
          ['30d', 'Last 30d'],
          ['all', 'All time'],
        ] as Array<[TimePreset, string]>).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => pickPreset(k)}
            className={cn(
              'rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
              draft.preset === k
                ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text'
                : 'border-sd-line-soft bg-sd-base text-sd-sec hover:border-sd-line-hi hover:text-sd-ink',
            )}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Inputs row */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          applySearch()
        }}
        className="mt-2.5 grid gap-2 @lg:grid-cols-2 @3xl:grid-cols-[1fr_1fr_1fr_1fr_auto]"
      >
        <label className="block">
          <span className="mb-1 flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">
            <Calendar className="h-2.5 w-2.5" aria-hidden /> From (UTC)
          </span>
          <input
            type="datetime-local"
            value={draft.fromIso}
            onChange={(e) => setDraft((prev) => ({ ...prev, preset: 'all', fromIso: e.target.value }))}
            className="h-8 w-full rounded-md border border-sd-line bg-sd-base px-2 font-mono text-[10px] text-sd-ink outline-none focus:border-sd-cobalt"
          />
        </label>
        <label className="block">
          <span className="mb-1 flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">
            <Calendar className="h-2.5 w-2.5" aria-hidden /> To (UTC)
          </span>
          <input
            type="datetime-local"
            value={draft.toIso}
            onChange={(e) => setDraft((prev) => ({ ...prev, preset: 'all', toIso: e.target.value }))}
            className="h-8 w-full rounded-md border border-sd-line bg-sd-base px-2 font-mono text-[10px] text-sd-ink outline-none focus:border-sd-cobalt"
          />
        </label>
        <label className="block">
          <span className="mb-1 flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">
            <MapPin className="h-2.5 w-2.5" aria-hidden /> Location / Country
          </span>
          <input
            list="entra-location-suggestions"
            value={draft.location}
            onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
            placeholder="All locations (or city / CC)"
            className="h-8 w-full rounded-md border border-sd-line bg-sd-base px-2.5 text-[11px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
          />
          <datalist id="entra-location-suggestions">
            {LOCATION_SUGGESTIONS.map((loc) => <option key={loc} value={loc} />)}
          </datalist>
        </label>
        <label className="block">
          <span className="mb-1 flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">
            <Search className="h-2.5 w-2.5" aria-hidden /> Keyword / IP / Code
          </span>
          <input
            value={draft.keyword}
            onChange={(e) => setDraft((prev) => ({ ...prev, keyword: e.target.value }))}
            placeholder={placeholder}
            className="h-8 w-full rounded-md border border-sd-line bg-sd-base px-2.5 text-[11px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
          />
        </label>
        <div className="flex items-end gap-1.5">
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-sd-cobalt bg-sd-cobalt px-3 text-[11px] font-semibold text-sd-base transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
          >
            <Search className="h-3 w-3" aria-hidden /> Search
          </button>
          {filter.applied ? (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2.5 text-[11px] text-sd-sec hover:text-sd-ink"
            >
              <X className="h-3 w-3" aria-hidden /> Clear
            </button>
          ) : null}
        </div>
      </form>

      {extraSlot ? <div className="mt-2.5 border-t border-sd-line-soft pt-2">{extraSlot}</div> : null}
    </div>
  )
}

export function EntraSearchPromptState({
  heading,
  detail,
  guided,
  tip,
}: {
  heading: string
  detail: string
  guided?: boolean
  tip?: string
}) {
  return (
    <div data-vault-empty className="vault-empty flex flex-col items-center justify-center rounded-2xl border border-dashed border-sd-line px-6 py-12 text-center">
      <div className="vault-empty-icon mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt">
        <Search className="h-6 w-6" aria-hidden />
      </div>
      <h4 className="text-[15px] font-bold tracking-tight text-sd-ink">{heading}</h4>
      <p className="mt-1.5 max-w-lg text-[12px] leading-relaxed text-sd-sec-mid">{detail}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5" aria-hidden>
        {['Employee name', 'Employee ID', 'UPN', 'Object ID', 'Department', 'Office'].map((label) => (
          <span key={label} className="vault-chip">{label}</span>
        ))}
      </div>
      {guided && tip ? (
        <p className="mt-3 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/5 px-3 py-1.5 text-[11px] text-sd-cobalt-text">
          {tip}
        </p>
      ) : null}
    </div>
  )
}

// ---------- Search-First Project-Wide Identity Vault Home ----------

export function EntraDirectoryHome({
  directory,
  recentKeys,
  guided,
  onSelectUser,
}: {
  directory: ProjectDirectoryEntry[]
  recentKeys: string[]
  guided: boolean
  onSelectUser: (entry: ProjectDirectoryEntry) => void
}) {
  const [queryInput, setQueryInput] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | ProjectDirectoryEntry['employeeType']>('all')
  const [deptFilter, setDeptFilter] = useState('all')
  const [officeInput, setOfficeInput] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [browseAll, setBrowseAll] = useState(false)

  const departments = useMemo(
    () => [...new Set(directory.map((d) => d.department))].sort((a, b) => a.localeCompare(b)),
    [directory],
  )

  const results = useMemo(() => {
    if (!submitted && !browseAll) return []
    return searchProjectDirectory(directory, {
      query: queryInput,
      employeeType: typeFilter,
      department: deptFilter,
      office: officeInput,
      browseAll,
    })
  }, [directory, queryInput, typeFilter, deptFilter, officeInput, submitted, browseAll])

  const recentEntries = useMemo(
    () => recentKeys.map((k) => directory.find((d) => d.key === k)).filter(Boolean) as ProjectDirectoryEntry[],
    [recentKeys, directory],
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setBrowseAll(false)
    setSubmitted(true)
  }

  const resetSearch = () => {
    setQueryInput('')
    setTypeFilter('all')
    setDeptFilter('all')
    setOfficeInput('')
    setSubmitted(false)
    setBrowseAll(false)
  }

  return (
    <div className="space-y-4">
      {/* Premium search-first Identity Vault hero */}
      <div data-vault-hero className="vault-hero rounded-2xl border border-sd-line bg-sd-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="vault-hero-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sd-cobalt/35 bg-sd-cobalt/10 text-sd-cobalt">
                <Fingerprint className="h-5 w-5" aria-hidden />
              </div>
              <div>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text">Search-first directory</p>
                <h3 className="mt-0.5 text-[20px] font-extrabold leading-none tracking-tight text-sd-ink">Identity Vault</h3>
                <p className="mt-1.5 text-[11.5px] text-sd-sec-mid">
                  Find the person first, then query their logs by date, time, and location.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="vault-chip"><Users className="h-3 w-3" aria-hidden /> {directory.length} identities</span>
            <span className="vault-chip"><Building2 className="h-3 w-3" aria-hidden /> {departments.length} departments</span>
            <span className="vault-chip"><KeyRound className="h-3 w-3" aria-hidden /> Simulated</span>
            {!guided ? <span className="vault-chip">Guide OFF</span> : null}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-sd-cobalt" aria-hidden />
              <input
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search by employee name, Employee ID (EMP-14203 / EMP14203 / SVC-...), UPN, or Object ID…"
                aria-label="Search Identity Vault directory"
                className="vault-search-input h-12 w-full rounded-xl border border-sd-line bg-sd-base pl-10 pr-3 text-[13px] text-sd-ink placeholder:text-sd-sec-dim outline-none transition focus:border-sd-cobalt"
              />
            </div>
            <button
              type="submit"
              className="vault-primary inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sd-cobalt px-6 text-[12.5px] font-bold text-sd-base transition hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
            >
              <Search className="h-3.5 w-3.5" aria-hidden /> Search Directory
            </button>
          </div>

          <div className="vault-filter-bar flex flex-wrap items-center gap-2 rounded-xl border border-sd-line-soft bg-sd-base/60 p-2">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Account type filter">
              {([
                ['all', 'All'],
                ['Member', 'Employees'],
                ['Privileged Admin', 'Admins'],
                ['Service Account', 'Service'],
                ['Guest', 'Guests'],
              ] as Array<['all' | ProjectDirectoryEntry['employeeType'], string]>).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setTypeFilter(k)
                    if (k !== 'all') setSubmitted(true)
                  }}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    typeFilter === k
                      ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text'
                      : 'border-sd-line-soft bg-sd-base text-sd-sec hover:text-sd-ink',
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value)
                if (e.target.value !== 'all') setSubmitted(true)
              }}
              aria-label="Filter by department"
              className="h-7 rounded-md border border-sd-line bg-sd-base px-2 text-[11px] text-sd-ink outline-none focus:border-sd-cobalt"
            >
              <option value="all">All departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>

            <input
              list="entra-office-list"
              value={officeInput}
              onChange={(e) => setOfficeInput(e.target.value)}
              placeholder="Filter office / city…"
              aria-label="Filter by office location"
              className="h-7 w-40 rounded-md border border-sd-line bg-sd-base px-2.5 text-[11px] text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
            />
            <datalist id="entra-office-list">
              {LOCATION_SUGGESTIONS.map((l) => <option key={l} value={l} />)}
            </datalist>

            <button
              type="button"
              onClick={() => {
                setBrowseAll(true)
                setSubmitted(true)
              }}
              className="ml-auto inline-flex h-7 items-center gap-1 rounded-md border border-sd-line bg-sd-surface2 px-2.5 text-[11px] font-medium text-sd-ink hover:border-sd-cobalt hover:text-sd-cobalt-text"
            >
              <Users className="h-3 w-3" aria-hidden /> Browse all ({directory.length})
            </button>

            {submitted || browseAll ? (
              <button
                type="button"
                onClick={resetSearch}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-sd-line px-2 text-[11px] text-sd-sec hover:text-sd-ink"
              >
                <X className="h-3 w-3" aria-hidden /> Clear
              </button>
            ) : null}
          </div>
        </form>

        {recentEntries.length ? (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-sd-line-soft pt-3">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-sd-sec-dim">Recent lookups:</span>
            {recentEntries.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => onSelectUser(r)}
                className="rounded-md border border-sd-line-soft bg-sd-base px-2 py-0.5 font-mono text-[10px] text-sd-ink hover:border-sd-cobalt hover:text-sd-cobalt-text"
              >
                {r.employeeId} · {r.displayName}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Results area (never pre-dumps an alert user before searching!) */}
      {!submitted && !browseAll ? (
        <EntraSearchPromptState
          heading="Search the Identity Vault to begin"
          detail="No user profile or sign-in data is pre-loaded. Enter an employee name, Employee ID (EMP-XXXXX / SVC-XXXX), UPN, Object ID, department, or office location above — or browse the full tenant directory."
          guided={guided}
          tip="Investigation workflow: Check the alert's Logs or Entities tab first to note the username, time window, or IP, then search that identity here and filter logs by date/time and location."
        />
      ) : !results.length ? (
        <EntraSearchPromptState
          heading="No matching directory identities"
          detail="Try a shorter name fragment, an Employee ID prefix (EMP- or SVC-), a department, or clear one of your filters."
        />
      ) : (
        <div className="vault-card overflow-hidden rounded-2xl border border-sd-line bg-sd-surface">
          <div className="flex items-center justify-between border-b border-sd-line-soft bg-sd-surface2/40 px-4 py-2 font-mono text-[10px] text-sd-sec-mid">
            <span>{results.length} matching identit{results.length === 1 ? 'y' : 'ies'}</span>
            <span>Showing Employee ID, contact, office &amp; type only — open user to query logs</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[11.5px]">
              <thead className="border-b border-sd-line font-mono text-[9.5px] uppercase tracking-[0.06em] text-sd-sec-dim">
                <tr>
                  <th className="py-2.5 pl-4 pr-3">Employee ID</th>
                  <th className="py-2.5 pr-3">Display Name</th>
                  <th className="py-2.5 pr-3">UPN</th>
                  <th className="py-2.5 pr-3">Department / Title</th>
                  <th className="py-2.5 pr-3">Office</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sd-line-soft">
                {results.slice(0, 80).map((entry) => (
                  <tr key={entry.key} className="vault-row transition-colors hover:bg-sd-surface2/60">
                    <td className="whitespace-nowrap py-2.5 pl-4 pr-3">
                      <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-sd-ink">
                        <span>{entry.employeeId}</span>
                        <CopyMini text={entry.employeeId} label="ID" />
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span className="vault-avatar" aria-hidden>{entry.displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
                        <span>
                          <span className="block font-semibold text-sd-ink">{entry.displayName}</span>
                          <span className="block font-mono text-[9px] text-sd-sec-dim">{entry.estateLabel}</span>
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-[10.5px] text-sd-sec-strong">
                      {entry.userPrincipalName}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-sd-ink">{entry.department}</div>
                      <div className="text-[10px] text-sd-sec-dim">{entry.jobTitle}</div>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-[11px] text-sd-sec-mid">
                      {entry.officeLocation}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      <span className={cn(
                        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                        entry.employeeType === 'Privileged Admin'
                          ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed'
                          : entry.employeeType === 'Service Account'
                            ? 'border-sd-cobalt/35 bg-sd-cobalt/10 text-sd-cobalt-text'
                            : 'border-sd-line bg-sd-base text-sd-sec-mid',
                      )}>
                        {entry.employeeType === 'Privileged Admin' ? <Shield className="h-2.5 w-2.5" aria-hidden /> : null}
                        {entry.employeeType}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pl-2 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectUser(entry)}
                        className="inline-flex items-center gap-1 rounded-md border border-sd-cobalt/40 bg-sd-cobalt/10 px-2.5 py-1 text-[11px] font-semibold text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
                      >
                        Open <ArrowRight className="h-3 w-3" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {results.length > 80 ? (
            <div className="border-t border-sd-line-soft bg-sd-surface2/30 px-4 py-2 font-mono text-[10px] text-sd-sec-dim">
              Showing first 80 of {results.length} matches — refine your search query or filters to narrow further.
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
