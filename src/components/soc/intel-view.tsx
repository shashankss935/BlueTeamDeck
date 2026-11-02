'use client'

// ============================================================
// SOC Simulator — Threat Intelligence workbench (v2)
// Multi-provider IOC enrichment, live-alert pivoting, campaign
// tracking and a clickable ATT&CK coverage matrix.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { IOCS, CAMPAIGNS, MITRE_MATRIX, MITRE_LOOKUP, type Ioc } from '@/lib/soc/intel'
import {
  detectIocKind, enrichIoc, LOOKUP_SAMPLES,
  type EnrichResult, type ProviderResult,
} from '@/lib/soc/intel-enrich'
import { Panel, KpiCard, SeverityBadge, timeAgo } from './bits'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Search, Crosshair, Globe, Skull, CheckCircle2, Info, ShieldAlert, AlertTriangle,
  Radar, ChevronRight, Eye, Ban, Activity, Link2, Server } from 'lucide-react'
import { cn } from '@/lib/utils'

// ---------------- shared styling helpers ----------------

function coverageColor(c: number): string {
  if (c >= 75) return 'bg-emerald-500/70'
  if (c >= 55) return 'bg-yellow-500/70'
  if (c >= 35) return 'bg-orange-500/70'
  return 'bg-red-500/70'
}

const VERDICT_STYLE: Record<string, { banner: string; text: string; bar: string }> = {
  Malicious: { banner: 'border-red-500/40 bg-red-500/10', text: 'text-red-300', bar: 'bg-red-500' },
  Suspicious: { banner: 'border-amber-500/40 bg-amber-500/10', text: 'text-amber-300', bar: 'bg-amber-500' },
  Clean: { banner: 'border-emerald-500/40 bg-emerald-500/10', text: 'text-emerald-300', bar: 'bg-emerald-500' },
  Unknown: { banner: 'border-zinc-700 bg-zinc-800/60', text: 'text-zinc-300', bar: 'bg-zinc-600' },
}

function VerdictIcon({ v, className }: { v: string; className?: string }) {
  const cls = className ?? 'h-5 w-5'
  if (v === 'Malicious') return <ShieldAlert className={cn(cls, 'text-red-400')} />
  if (v === 'Suspicious') return <AlertTriangle className={cn(cls, 'text-amber-400')} />
  if (v === 'Clean') return <CheckCircle2 className={cn(cls, 'text-emerald-400')} />
  return <Info className={cn(cls, 'text-zinc-400')} />
}

const PROVIDER_PILL: Record<string, string> = {
  malicious: 'border-red-500/40 bg-red-500/10 text-red-300',
  suspicious: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  clean: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  info: 'border-zinc-700 bg-zinc-800/70 text-zinc-300',
}

function ScoreBar({ score, verdict }: { score: number; verdict: string }) {
  return (
    <div className="min-w-36 flex-1">
      <div className="mb-1 flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-zinc-500">
        <span>threat score</span>
        <span className="font-mono text-[10px] text-zinc-300">{score}/100</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div className={cn('h-full rounded-full transition-all duration-700', VERDICT_STYLE[verdict]?.bar ?? 'bg-zinc-600')} style={{ width: `${Math.max(2, score)}%` }} />
      </div>
    </div>
  )
}

// ---------------- enrichment result pieces ----------------

function ProviderCard({ p, revealed }: { p: ProviderResult; revealed: boolean }) {
  if (!revealed) {
    return (
      <div className="animate-pulse rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-24 rounded bg-zinc-800" />
          <div className="ml-auto h-3.5 w-14 rounded bg-zinc-800" />
        </div>
        <div className="mt-2 h-2 w-3/4 rounded bg-zinc-800/80" />
        <div className="mt-1.5 h-2 w-1/2 rounded bg-zinc-800/60" />
      </div>
    )
  }
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Server className="h-3 w-3 text-zinc-500" />
        <span className="text-xs font-bold text-zinc-200">{p.provider}</span>
        <span className={cn('ml-auto rounded border px-1.5 py-px text-[9px] font-bold uppercase tracking-wider', PROVIDER_PILL[p.status])}>{p.status}</span>
        <span className="font-mono text-[9px] text-zinc-600">{p.latencyMs}ms</span>
      </div>
      <div className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">{p.summary}</div>
      <div className="mt-1.5 space-y-0.5">
        {p.details.map((d) => (
          <div key={d.k} className="flex gap-2 text-[10px] leading-snug">
            <span className="w-28 shrink-0 text-zinc-600">{d.k}</span>
            <span className="min-w-0 flex-1 break-words text-zinc-400">{d.v}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function CuratedHitCard({ h }: { h: Ioc }) {
  return (
    <div className="rounded-md border border-red-500/30 bg-red-500/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded border border-red-500/40 px-1.5 py-px text-[9px] font-bold uppercase text-red-300">{h.type}</span>
        <span className="font-mono text-xs font-bold text-zinc-100">{h.value}</span>
        <span className="ml-auto text-[10px] text-zinc-500">confidence <span className={cn('font-bold', h.confidence === 'High' ? 'text-red-400' : 'text-yellow-400')}>{h.confidence}</span></span>
      </div>
      <div className="mt-1.5 text-[11px] text-zinc-300">{h.notes}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] text-zinc-500">
        <span>source: {h.source}</span>
        <span>· first seen {h.firstSeen}</span>
        <span>· last seen {h.lastSeen}</span>
        <span>· campaign: <span className="font-semibold text-fuchsia-300">{h.campaign}</span></span>
        {h.tags.map((t) => <span key={t} className="rounded bg-zinc-800 px-1.5 py-px text-zinc-400">{t}</span>)}
      </div>
    </div>
  )
}

function RelatedAlertRow({ id, title, severity, createdAt, onOpen }: {
  id: string; title: string; severity: string; createdAt: string; onOpen: (id: string) => void
}) {
  return (
    <button
      onClick={() => onOpen(id)}
      className="flex w-full items-center gap-2 rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 text-left transition-colors hover:border-amber-500/40"
    >
      <SeverityBadge s={severity} />
      <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-300">{title}</span>
      <span className="font-mono text-[9px] text-zinc-600">{id}</span>
      <span className="hidden text-[9px] text-zinc-600 sm:inline">{timeAgo(createdAt)}</span>
      <ChevronRight className="h-3 w-3 shrink-0 text-zinc-600" />
    </button>
  )
}

// ---------------- ATT&CK technique resolution (pure, module-level) ----------------

interface TechRef { id: string; name: string; tactic: string; description: string; coverage?: number }

/** Resolve a technique id (parent or sub-technique) to a displayable reference. */
function resolveTechRef(rawId: string | null): TechRef | null {
  if (!rawId) return null
  const up = rawId.trim().toUpperCase()
  if (!up.startsWith('T')) return null
  const dict = MITRE_LOOKUP[up]
  for (const col of MITRE_MATRIX) {
    const t = col.techniques.find((x) => x.id === up)
    if (t) return { id: up, name: t.name, tactic: col.tactic, description: dict?.description ?? '', coverage: t.detectionCoverage }
  }
  // sub-technique fallback: T1566.002 resolves to its parent T1566
  const parent = up.split('.')[0]
  if (parent !== up) {
    const pdict = MITRE_LOOKUP[parent]
    for (const col of MITRE_MATRIX) {
      const t = col.techniques.find((x) => x.id === parent)
      if (t) {
        return {
          id: up, name: pdict?.name ?? t.name, tactic: col.tactic,
          description: pdict?.description ?? `Sub-technique of ${parent} (${t.name}).`,
          coverage: t.detectionCoverage,
        }
      }
    }
    if (pdict) return { id: up, name: pdict.name, tactic: pdict.tactic, description: pdict.description }
  }
  if (dict) return { id: up, name: dict.name, tactic: dict.tactic, description: dict.description }
  return null
}

// ---------------- IOC enrichment lookup (presentational) ----------------

const KIND_CHIP: Record<string, string> = {
  IP: 'border-sky-500/40 text-sky-300', IPv6: 'border-sky-500/40 text-sky-300',
  Domain: 'border-fuchsia-500/40 text-fuchsia-300', URL: 'border-lime-500/40 text-lime-300',
  Hash: 'border-orange-500/40 text-orange-300', Email: 'border-teal-500/40 text-teal-300',
}

function IntelLookup({ q, onQChange, phase, result, visible, onRun, onOpenAlert }: {
  q: string
  onQChange: (v: string) => void
  phase: 'idle' | 'running' | 'done'
  result: EnrichResult | null
  visible: number
  onRun: (value: string) => void
  onOpenAlert: (id: string) => void
}) {
  const detected = q.trim() ? detectIocKind(q) : null
  const vs = result ? VERDICT_STYLE[result.verdict] : null
  const busy = phase === 'running'

  return (
    <Panel
      title={<span className="flex items-center gap-2"><Radar className="h-4 w-4 text-amber-400" /> IOC enrichment lookup</span>}
      right={<span className="text-[10px] text-zinc-600">simulated OTX · VirusTotal · AbuseIPDB · GreyNoise · WHOIS · PassiveDNS</span>}
    >
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            value={q}
            onChange={(e) => onQChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onRun(q) }}
            placeholder="Paste an IP, domain, hash, URL or email from your alerts…"
            className="h-9 border-zinc-700 bg-zinc-900 pr-24 font-mono text-xs placeholder:text-zinc-700"
          />
          {detected && detected !== 'Unknown' ? (
            <span className={cn('absolute right-2 top-1/2 -translate-y-1/2 rounded border bg-zinc-900 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider', KIND_CHIP[detected])}>
              {detected}
            </span>
          ) : null}
        </div>
        <Button size="sm" disabled={busy} className="h-9 gap-1.5 bg-amber-500 text-black hover:bg-amber-400 disabled:opacity-50" onClick={() => onRun(q)}>
          <Search className="h-3.5 w-3.5" /> {busy ? 'Querying…' : 'Enrich'}
        </Button>
      </div>

      {/* sample chips */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">try:</span>
        {LOOKUP_SAMPLES.map((s) => (
          <button
            key={s.value}
            onClick={() => onRun(s.value)}
            className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 transition-colors hover:border-amber-500/40 hover:text-amber-300"
          >
            {s.label}: <span className="text-zinc-300">{s.value}</span>
          </button>
        ))}
      </div>

      {result && phase !== 'idle' ? (
        <div className="mt-3 space-y-2.5">
          {/* verdict banner */}
          <div className={cn('flex flex-wrap items-center gap-3 rounded-md border p-3', vs?.banner)}>
            <VerdictIcon v={result.verdict} />
            <div className="min-w-0">
              <div className={cn('text-sm font-bold', vs?.text)}>
                {result.internal ? 'Internal address' : result.verdict}
                <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{result.kind}</span>
              </div>
              <div className="text-[11px] text-zinc-400">
                {result.internal
                  ? 'Private RFC 1918 space — reputation lookups do not apply'
                  : result.verdict === 'Malicious'
                    ? 'High-confidence hostile indicator — context below supports escalation'
                    : result.verdict === 'Suspicious'
                      ? 'Mixed signals — correlate with behaviour before classifying'
                      : 'No reputation hits — a data point, not a clean bill of health'}
              </div>
            </div>
            <ScoreBar score={result.score} verdict={result.verdict} />
          </div>

          {/* GeoIP context */}
          {result.geo ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-[10px] text-zinc-400">
              <span className="flex items-center gap-1"><Globe className="h-3 w-3 text-zinc-600" /> {result.geo.city}, {result.geo.country}</span>
              <span className="flex items-center gap-1"><Link2 className="h-3 w-3 text-zinc-600" /> {result.geo.asn} — {result.geo.org}</span>
              <span className="flex items-center gap-1"><Server className="h-3 w-3 text-zinc-600" /> {result.geo.usage}</span>
            </div>
          ) : null}

          {/* curated intel hits */}
          {result.curatedHits.map((h) => <CuratedHitCard key={h.id} h={h} />)}

          {/* provider cards */}
          <div className="grid gap-2 md:grid-cols-2">
            {result.providers.map((p, i) => <ProviderCard key={p.provider} p={p} revealed={i < visible} />)}
          </div>

          {/* recommendations */}
          {result.recommendations.length ? (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                <Ban className="h-3 w-3" /> recommended next steps
              </div>
              <ul className="mt-1.5 space-y-1">
                {result.recommendations.map((rec, i) => (
                  <li key={i} className="flex gap-2 text-[11px] leading-relaxed text-zinc-300">
                    <span className="mt-0.5 font-mono text-[9px] font-bold text-amber-400">{i + 1}.</span> {rec}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* related live alerts */}
          {result.relatedAlerts.length ? (
            <div className="rounded-md border border-amber-500/25 bg-amber-500/5 p-3">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-amber-300/90">
                <Eye className="h-3 w-3" /> seen in your live session — {result.relatedAlerts.length} alert{result.relatedAlerts.length > 1 ? 's' : ''} (click to pivot)
              </div>
              <div className="mt-1.5 space-y-1">
                {result.relatedAlerts.map((a) => (
                  <RelatedAlertRow key={a.id} {...a} onOpen={onOpenAlert} />
                ))}
              </div>
            </div>
          ) : null}

          {/* analyst tip */}
          {result.tip ? (
            <p className="flex gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-[10px] leading-relaxed text-zinc-500">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" /> {result.tip}
            </p>
          ) : null}
        </div>
      ) : phase === 'idle' ? (
        <p className="mt-3 text-[11px] leading-relaxed text-zinc-600">
          Tip: copy an external IP, C2 domain or file hash from one of your triage alerts and enrich it here — reputation + live-session pivots in one shot. Same indicator always returns the same profile (cached intel).
        </p>
      ) : null}
    </Panel>
  )
}

// ---------------- IOC feed ----------------

function IocFeed({ onPick }: { onPick: (value: string) => void }) {
  const [typeFilter, setTypeFilter] = useState('all')
  const [text, setText] = useState('')

  const filtered = useMemo(() => {
    const q = text.trim().toLowerCase()
    return IOCS.filter((i) => {
      if (typeFilter !== 'all' && i.type.toLowerCase() !== typeFilter) return false
      if (!q) return true
      return i.value.toLowerCase().includes(q) || i.tags.some((t) => t.toLowerCase().includes(q)) || i.campaign.toLowerCase().includes(q) || i.source.toLowerCase().includes(q)
    })
  }, [typeFilter, text])

  return (
    <Panel
      title={<span className="flex items-center gap-2"><Activity className="h-4 w-4 text-amber-400" /> IOC feed</span>}
      right={<span className="text-[10px] text-zinc-600">{filtered.length} / {IOCS.length} indicators · click a row to enrich</span>}
      className="lg:col-span-2"
    >
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {['all', 'ip', 'domain', 'hash', 'url', 'email'].map((f) => (
          <button
            key={f} onClick={() => setTypeFilter(f)}
            className={cn('rounded px-2 py-1 text-[10px] font-bold uppercase transition-colors', typeFilter === f ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300')}
          >
            {f}
          </button>
        ))}
        <Input
          value={text} onChange={(e) => setText(e.target.value)}
          placeholder="filter feed…"
          className="ml-auto h-7 w-40 border-zinc-800 bg-zinc-900 text-[11px] placeholder:text-zinc-700"
        />
      </div>
      <ScrollArea className="max-h-96 pr-1">
        <table className="w-full text-left text-[11px]">
          <thead>
            <tr className="border-b border-zinc-800 text-[9px] uppercase tracking-wider text-zinc-600">
              <th className="pb-1.5 pr-2 font-semibold">Type</th>
              <th className="pb-1.5 pr-2 font-semibold">Indicator</th>
              <th className="pb-1.5 pr-2 font-semibold">Tags</th>
              <th className="pb-1.5 pr-2 font-semibold">Campaign</th>
              <th className="pb-1.5 font-semibold">Conf.</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((i) => (
              <tr
                key={i.id}
                onClick={() => onPick(i.value)}
                className="cursor-pointer border-b border-zinc-800/50 align-top transition-colors hover:bg-amber-500/5"
              >
                <td className="py-2 pr-2"><span className="rounded border border-zinc-700 px-1.5 py-px text-[9px] font-bold uppercase text-zinc-400">{i.type}</span></td>
                <td className="py-2 pr-2 font-mono text-zinc-200">{i.value}</td>
                <td className="py-2 pr-2">
                  <div className="flex flex-wrap gap-1">
                    {i.tags.map((t) => <span key={t} className="rounded bg-red-500/10 px-1.5 py-px text-[9px] font-semibold text-red-400">{t}</span>)}
                  </div>
                </td>
                <td className="py-2 pr-2 text-[10px] text-fuchsia-300">{i.campaign}</td>
                <td className="py-2">
                  <span className={cn('font-semibold', i.confidence === 'High' ? 'text-red-400' : 'text-yellow-400')}>{i.confidence}</span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="py-4 text-center text-[11px] text-zinc-600">No indicators match the filter.</td></tr>
            ) : null}
          </tbody>
        </table>
      </ScrollArea>
    </Panel>
  )
}

// ---------------- campaign tracking ----------------

function CampaignCards({ onTechnique }: { onTechnique: (id: string) => void }) {
  return (
    <Panel title={<span className="flex items-center gap-2"><Skull className="h-4 w-4 text-fuchsia-400" /> Campaign tracking</span>}>
      <div className="space-y-2">
        {CAMPAIGNS.map((c) => {
          const iocs = IOCS.filter((i) => i.campaign === c.name)
          const lastSeen = iocs.reduce((m, i) => (i.lastSeen > m ? i.lastSeen : m), iocs[0]?.lastSeen ?? '')
          return (
            <div key={c.id} className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-100">{c.name}</span>
                <span className={cn('ml-auto rounded px-1.5 py-px text-[9px] font-bold', c.status === 'Active' ? 'bg-red-500/15 text-red-400' : 'bg-zinc-500/15 text-zinc-400')}>{c.status}</span>
              </div>
              <div className="mt-1 text-[10px] text-zinc-500">{c.actor} · {c.motivation}</div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-[9px] uppercase tracking-wider text-zinc-600">
                <span>{iocs.length} linked IOCs</span>
                <span>last seen {lastSeen}</span>
              </div>
              <div className="mt-1 text-[11px] leading-relaxed text-zinc-400">{c.summary}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="text-[9px] uppercase text-zinc-600">TTPs:</span>
                {c.ttps.map((t) => (
                  <button
                    key={t}
                    onClick={() => onTechnique(t)}
                    title={MITRE_LOOKUP[t]?.name ?? t}
                    className="rounded bg-amber-500/10 px-1.5 py-px font-mono text-[9px] font-bold text-amber-300 transition-colors hover:bg-amber-500/25"
                  >
                    {t}
                  </button>
                ))}
              </div>
              {iocs.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {iocs.map((i) => (
                    <span key={i.id} className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-px font-mono text-[9px] text-zinc-500" title={`${i.type} · ${i.tags.join(', ')}`}>
                      {i.value}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

// ---------------- ATT&CK coverage matrix ----------------

function AttackPanel({ selected, onSelect, onOpenAlert }: {
  selected: string | null
  onSelect: (id: string | null) => void
  onOpenAlert: (id: string) => void
}) {
  const alerts = useSoc((s) => s.alerts)
  const [query, setQuery] = useState('')

  const stats = useMemo(() => {
    const all = MITRE_MATRIX.flatMap((c) => c.techniques)
    const avg = Math.round(all.reduce((s, t) => s + t.detectionCoverage, 0) / all.length)
    const tacticAvg = MITRE_MATRIX.map((c) => ({
      tactic: c.tactic,
      avg: Math.round(c.techniques.reduce((s, t) => s + t.detectionCoverage, 0) / c.techniques.length),
    }))
    const weakest = [...tacticAvg].sort((a, b) => a.avg - b.avg)[0]
    const strongest = [...tacticAvg].sort((a, b) => b.avg - a.avg)[0]
    return { avg, weakest, strongest, total: all.length }
  }, [])

  const sightings = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of alerts) {
      const mid = (a.mitreId ?? '').toUpperCase()
      if (!mid.startsWith('T')) continue
      for (const col of MITRE_MATRIX) {
        for (const t of col.techniques) {
          if (mid === t.id || mid.startsWith(t.id + '.')) m.set(t.id, (m.get(t.id) ?? 0) + 1)
        }
      }
    }
    return m
  }, [alerts])

  // same technique family — either direction (T1566 ↔ T1566.002)
  const sightingsFor = useCallback((tid: string) => {
    const up = tid.toUpperCase()
    return alerts.filter((a) => {
      const mid = (a.mitreId ?? '').toUpperCase()
      return mid === up || mid.startsWith(up + '.') || up.startsWith(mid + '.')
    })
  }, [alerts])

  const detail = resolveTechRef(selected)

  const qUp = query.trim().toUpperCase()
  const queryResolved = qUp.startsWith('T') ? resolveTechRef(qUp) : null

  function submitQuery() {
    const up = query.trim().toUpperCase()
    if (!up.startsWith('T')) return
    if (MITRE_LOOKUP[up] || MITRE_MATRIX.some((c) => c.techniques.some((t) => t.id === up))) onSelect(up)
  }

  const detailSightings = detail ? sightingsFor(detail.id) : []

  return (
    <Panel
      title={<span className="flex items-center gap-2"><Crosshair className="h-4 w-4 text-amber-400" /> MITRE ATT&CK — detection coverage</span>}
      right={<span className="text-[10px] text-zinc-600">amber ring = seen in your live session · click any technique</span>}
    >
      {/* summary */}
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-zinc-500">
        <span>portfolio average: <span className="font-mono font-bold text-zinc-300">{stats.avg}%</span> across {stats.total} techniques</span>
        <span>strongest tactic: <span className="font-semibold text-emerald-400">{stats.strongest.tactic} ({stats.strongest.avg}%)</span></span>
        <span>weakest tactic: <span className="font-semibold text-red-400">{stats.weakest.tactic} ({stats.weakest.avg}%)</span> — prioritise detections here</span>
      </div>

      {/* matrix grid */}
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {MITRE_MATRIX.map((col) => (
          <div key={col.tactic} className="min-w-0">
            <div className="mb-1 truncate text-[9px] font-bold uppercase tracking-wider text-zinc-500" title={col.tactic}>{col.tactic}</div>
            <div className="space-y-1">
              {col.techniques.map((t) => {
                const seen = sightings.get(t.id) ?? 0
                const isSel = selected === t.id
                return (
                  <button
                    key={t.id}
                    onClick={() => onSelect(isSel ? null : t.id)}
                    className={cn(
                      'block w-full rounded border px-1.5 py-1.5 text-left transition-all',
                      isSel ? 'border-amber-400 ring-1 ring-amber-400' : 'border-zinc-800/60 hover:border-zinc-600',
                      seen > 0 && !isSel ? 'ring-1 ring-amber-500/60' : '',
                      coverageColor(t.detectionCoverage),
                    )}
                    title={`${t.id} ${t.name} — ${t.detectionCoverage}% coverage${seen ? ` · ${seen} live alert${seen > 1 ? 's' : ''}` : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9px] font-bold text-black/70">{t.id}</span>
                      {seen > 0 ? <span className="rounded bg-black/30 px-1 font-mono text-[8px] font-bold text-amber-200">{seen}</span> : null}
                    </div>
                    <div className="truncate text-[9px] font-semibold leading-tight text-black/80">{t.name}</div>
                    <div className="text-[9px] font-bold text-black/60">{t.detectionCoverage}%</div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* legend + technique lookup */}
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-zinc-800 pt-3">
        <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
          <span className="h-2.5 w-2.5 rounded bg-red-500/70" /> &lt;35%
          <span className="ml-2 h-2.5 w-2.5 rounded bg-orange-500/70" /> 35-54%
          <span className="ml-2 h-2.5 w-2.5 rounded bg-yellow-500/70" /> 55-74%
          <span className="ml-2 h-2.5 w-2.5 rounded bg-emerald-500/70" /> 75%+
        </div>
        <div className="ml-auto flex gap-2">
          <Input
            value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submitQuery() }}
            placeholder="Technique lookup (e.g. T1110)"
            className="h-8 w-44 border-zinc-700 bg-zinc-900 font-mono text-xs placeholder:text-zinc-700"
          />
          <Button size="sm" variant="outline" className="h-8 gap-1 border-zinc-700 bg-zinc-900 px-2.5 text-[11px] hover:border-amber-500/50 hover:text-amber-300" onClick={submitQuery}>
            <Search className="h-3 w-3" /> Look up
          </Button>
        </div>
      </div>
      {qUp.startsWith('T') && !queryResolved ? (
        <p className="mt-2 text-[11px] text-zinc-600"><Globe className="mr-1 inline h-3 w-3" />Not in the local technique dictionary — try T1110, T1566, T1078, T1486, T1071…</p>
      ) : null}

      {/* technique detail drawer */}
      {detail ? (
        <div className="mt-3 rounded-md border border-amber-500/25 bg-amber-500/5 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-amber-300">{detail.id}</span>
            <span className="text-xs font-bold text-zinc-100">{detail.name}</span>
            <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-zinc-400">{detail.tactic}</span>
            <button onClick={() => onSelect(null)} className="ml-auto text-[10px] text-zinc-500 hover:text-zinc-300">close</button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-300">{detail.description || 'No local description — consult MITRE ATT&CK documentation.'}</p>
          {detail.coverage != null ? (
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 w-40 overflow-hidden rounded-full bg-zinc-800">
                <div className={cn('h-full rounded-full', coverageColor(detail.coverage))} style={{ width: `${detail.coverage}%` }} />
              </div>
              <span className="text-[10px] text-zinc-500">detection coverage <span className="font-mono font-bold text-zinc-300">{detail.coverage}%</span></span>
            </div>
          ) : null}
          <div className="mt-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">live sightings ({detailSightings.length})</div>
            {detailSightings.length ? (
              <div className="mt-1 space-y-1">
                {detailSightings.slice(0, 5).map((a) => (
                  <RelatedAlertRow key={a.id} id={a.id} title={a.title} severity={a.severity} createdAt={a.createdAt} onOpen={onOpenAlert} />
                ))}
                {detailSightings.length > 5 ? <div className="text-[10px] text-zinc-600">+{detailSightings.length - 5} more in triage</div> : null}
              </div>
            ) : (
              <p className="mt-1 text-[10px] text-zinc-600">No live alerts map to this technique right now — either quiet, or a genuine detection gap (check the coverage % above).</p>
            )}
          </div>
        </div>
      ) : null}
    </Panel>
  )
}

// ---------------- main view ----------------

export function IntelView() {
  const alerts = useSoc((s) => s.alerts)
  const selectAlert = useSoc((s) => s.selectAlert)
  const setView = useSoc((s) => s.setView)

  // lookup state lives here so the IOC feed / samples / triage pivots all
  // trigger enrichment from plain event handlers (no effects, no cascades)
  const [lookupQ, setLookupQ] = useState('')
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle')
  const [result, setResult] = useState<EnrichResult | null>(null)
  const [visible, setVisible] = useState(0)
  const timers = useRef<number[]>([])

  const [selectedTech, setSelectedTech] = useState<string | null>(null)
  const attackRef = useRef<HTMLDivElement>(null)

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t)
    timers.current = []
  }, [])

  useEffect(() => () => clearTimers(), [clearTimers])

  const runLookup = useCallback((value: string) => {
    const query = value.trim()
    if (!query) return
    clearTimers()
    const res = enrichIoc(query, alerts)
    setLookupQ(query)
    setResult(res)
    setPhase('running')
    setVisible(0)
    // staged provider reveal — simulates parallel fan-out to TI providers
    res.providers.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setVisible(i + 1), 300 + i * 320))
    })
    timers.current.push(window.setTimeout(() => setPhase('done'), 380 + res.providers.length * 320))
  }, [alerts, clearTimers])

  const openAlert = useCallback((id: string) => {
    selectAlert(id)
    setView('triage')
  }, [selectAlert, setView])

  const onTechnique = useCallback((id: string) => {
    setSelectedTech(id)
    attackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  // alerts whose raw data touches a known IOC — the intel-relevant slice of the shift
  const intelMatched = useMemo(() => {
    const vals = IOCS.map((i) => i.value.toLowerCase())
    return alerts.filter((a) => {
      const hay = `${a.srcIP ?? ''} ${a.dstIP ?? ''} ${a.rawLog ?? ''}`.toLowerCase()
      return vals.some((v) => hay.includes(v))
    }).length
  }, [alerts])

  const activeCampaigns = CAMPAIGNS.filter((c) => c.status === 'Active').length
  const allTech = useMemo(() => MITRE_MATRIX.flatMap((c) => c.techniques), [])
  const avgCoverage = useMemo(() => Math.round(allTech.reduce((s, t) => s + t.detectionCoverage, 0) / allTech.length), [allTech])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Threat Intelligence</h1>
        <p className="text-xs text-zinc-500">Indicators, campaigns and ATT&CK coverage — the context layer that turns raw alerts into decisions. Enrich an indicator, pivot into the matching alerts, then act on the recommendations.</p>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Intel indicators" value={IOCS.length} sub="curated platform feed" icon={<Radar className="h-4 w-4" />} />
        <KpiCard label="Tracked campaigns" value={CAMPAIGNS.length} sub={`${activeCampaigns} active now`} tone={activeCampaigns ? 'text-fuchsia-300' : undefined} icon={<Skull className="h-4 w-4" />} />
        <KpiCard label="ATT&CK coverage" value={`${avgCoverage}%`} sub="avg detection confidence" icon={<Crosshair className="h-4 w-4" />} />
        <KpiCard label="Intel-matched alerts" value={intelMatched} sub="live alerts touching known IOCs" tone={intelMatched ? 'text-amber-300' : 'text-zinc-300'} icon={<Link2 className="h-4 w-4" />} />
      </div>

      <IntelLookup
        q={lookupQ} onQChange={setLookupQ}
        phase={phase} result={result} visible={visible}
        onRun={runLookup} onOpenAlert={openAlert}
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <IocFeed onPick={runLookup} />
        <CampaignCards onTechnique={onTechnique} />
      </div>

      <div ref={attackRef}>
        <AttackPanel selected={selectedTech} onSelect={setSelectedTech} onOpenAlert={openAlert} />
      </div>
    </div>
  )
}
