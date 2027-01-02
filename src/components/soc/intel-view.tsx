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
  detectIocKind, LOOKUP_SAMPLES,
} from '@/lib/soc/intel-enrich'
import type { LookupResult, LiveProviderResult } from '@/lib/soc/intel-live'
import type { WorldWatchFinding, WorldWatchReport } from '@/lib/soc/world-watch'
import { Panel, KpiCard, SeverityBadge, timeAgo } from './bits'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Search, Crosshair, Globe, Skull, CheckCircle2, Info, ShieldAlert, AlertTriangle,
  Radar, ChevronRight, Eye, Ban, Activity, Link2, Server, Wifi, WifiOff, Clock, KeyRound, ExternalLink, ShieldCheck,
  Sparkles, RefreshCw, Loader2, RadioTower, Send, Pin, PinOff, Download, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { loadWatchlist, pinToWatchlist, removeFromWatchlist, annotateWatchlist, watchlistHas, type WatchlistRow } from '@/lib/soc/ioc-watchlist'
import { watchlistCsv, downloadText } from '@/lib/soc/report-export'

// ---------------- shared styling helpers ----------------

function coverageColor(c: number): string {
  if (c >= 75) return 'bg-sd-mint/70'
  if (c >= 55) return 'bg-sd-sevhigh-btn-yellow/70'
  if (c >= 35) return 'bg-sd-orange-btn/70'
  return 'bg-sd-sevcrit-btn-soft/70'
}

const VERDICT_STYLE: Record<string, { banner: string; text: string; bar: string }> = {
  Malicious: { banner: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10', text: 'text-sd-sevcrit', bar: 'bg-sd-sevcrit-btn-soft' },
  Suspicious: { banner: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10', text: 'text-sd-sevhigh', bar: 'bg-sd-sevhigh-btn' },
  'Low Risk': { banner: 'border-sd-sevhigh-btn-yellow/40 bg-sd-sevhigh-btn-yellow/10', text: 'text-sd-sevhigh', bar: 'bg-sd-sevhigh-btn-yellow' },
  'No Hits': { banner: 'border-sd-sec-dim/60 bg-sd-line/50', text: 'text-sd-sec-strong', bar: 'bg-sd-sec-mid' },
  Clean: { banner: 'border-sd-mint/40 bg-sd-mint/10', text: 'text-sd-mint-text', bar: 'bg-sd-mint' },
  Unknown: { banner: 'border-sd-line-soft bg-sd-line/60', text: 'text-sd-sec-strong', bar: 'bg-sd-sec-dim' },
}

function VerdictIcon({ v, className }: { v: string; className?: string }) {
  const cls = className ?? 'h-5 w-5'
  if (v === 'Malicious') return <ShieldAlert className={cn(cls, 'text-sd-sevcrit')} />
  if (v === 'Suspicious') return <AlertTriangle className={cn(cls, 'text-sd-sevhigh')} />
  if (v === 'Low Risk') return <ShieldCheck className={cn(cls, 'text-sd-sevhigh')} />
  if (v === 'Clean') return <CheckCircle2 className={cn(cls, 'text-sd-mint')} />
  return <Info className={cn(cls, 'text-sd-sec')} />
}

const PROVIDER_PILL: Record<string, string> = {
  malicious: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
  suspicious: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  clean: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  info: 'border-sd-line-soft bg-sd-line/70 text-sd-sec-strong',
}

function ScoreBar({ score, verdict }: { score: number; verdict: string }) {
  return (
    <div className="min-w-36 flex-1">
      <div className="mb-1 flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
        <span>threat score</span>
        <span className="font-mono text-[10px] text-sd-sec-strong">{score}/100</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-sd-line">
        <div className={cn('h-full rounded-full transition-all duration-700', VERDICT_STYLE[verdict]?.bar ?? 'bg-sd-sec-dim')} style={{ width: `${Math.max(2, score)}%` }} />
      </div>
    </div>
  )
}

// ---------------- enrichment result pieces ----------------

function ProviderCard({ p, revealed }: { p: LiveProviderResult; revealed: boolean }) {
  if (!revealed) {
    return (
      <div className="animate-pulse rounded-md border border-sd-line bg-sd-surface/60 p-3">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-24 rounded bg-sd-line" />
          <div className="ml-auto h-3.5 w-14 rounded bg-sd-line" />
        </div>
        <div className="mt-2 h-2 w-3/4 rounded bg-sd-line/80" />
        <div className="mt-1.5 h-2 w-1/2 rounded bg-sd-line/60" />
      </div>
    )
  }
  return (
    <div className={cn('rounded-md border p-3', p.live ? 'border-sd-line bg-sd-surface/60' : 'border-dashed border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.03]')}>
      <div className="flex flex-wrap items-center gap-2">
        <Server className="h-3 w-3 text-sd-sec-mid" />
        <span className="text-xs font-bold text-sd-ink-2">{p.provider}</span>
        {p.live ? (
          <span className="flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-sd-mint-text">
            <LiveDot /> live
          </span>
        ) : p.pill === 'nokey' ? (
          <span className="flex items-center gap-1 rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">
            <KeyRound className="h-2.5 w-2.5" /> key needed
          </span>
        ) : (
          <span className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">sim</span>
        )}
        <span className={cn('ml-auto rounded border px-1.5 py-px text-[9px] font-bold uppercase tracking-wider', PROVIDER_PILL[p.status])}>{p.status}</span>
        {p.latencyMs ? <span className="font-mono text-[9px] text-sd-sec-dim">{p.latencyMs}ms</span> : null}
      </div>
      <div className="mt-1.5 text-[11px] leading-relaxed text-sd-sec">{p.summary}</div>
      <div className="mt-1.5 space-y-0.5">
        {p.details.map((d) => (
          <div key={d.k} className="flex gap-2 text-[10px] leading-snug">
            <span className="w-28 shrink-0 text-sd-sec-dim">{d.k}</span>
            <span className="min-w-0 flex-1 break-words text-sd-sec">{d.v}</span>
          </div>
        ))}
      </div>
      {p.raw ? (
        <details className="mt-1.5">
          <summary className="cursor-pointer select-none text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim transition-colors hover:text-sd-sec">raw response</summary>
          <pre className="mt-1 max-h-40 overflow-auto rounded bg-[#080F1E]/85 p-2 font-mono text-[9px] leading-relaxed text-[#9DAAC6]">{p.raw}</pre>
        </details>
      ) : null}
    </div>
  )
}

function CuratedHitCard({ h }: { h: Ioc }) {
  return (
    <div className="rounded-md border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded border border-sd-sevcrit-btn-soft/40 px-1.5 py-px text-[9px] font-bold uppercase text-sd-sevcrit">{h.type}</span>
        <span className="font-mono text-xs font-bold text-sd-ink">{h.value}</span>
        <span className="ml-auto text-[10px] text-sd-sec-mid">confidence <span className={cn('font-bold', h.confidence === 'High' ? 'text-sd-sevcrit' : 'text-sd-sevhigh')}>{h.confidence}</span></span>
      </div>
      <div className="mt-1.5 text-[11px] text-sd-sec-strong">{h.notes}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] text-sd-sec-mid">
        <span>source: {h.source}</span>
        <span>· first seen {h.firstSeen}</span>
        <span>· last seen {h.lastSeen}</span>
        <span>· campaign: <span className="font-semibold text-sd-cobalt-fixed-text">{h.campaign}</span></span>
        {h.tags.map((t) => <span key={t} className="rounded bg-sd-line px-1.5 py-px text-sd-sec">{t}</span>)}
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
      className="flex w-full items-center gap-2 rounded border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 text-left transition-colors hover:border-sd-sevhigh-btn/40"
    >
      <SeverityBadge s={severity} />
      <span className="min-w-0 flex-1 truncate text-[11px] text-sd-sec-strong">{title}</span>
      <span className="font-mono text-[9px] text-sd-sec-dim">{id}</span>
      <span className="hidden text-[9px] text-sd-sec-dim sm:inline">{timeAgo(createdAt)}</span>
      <ChevronRight className="h-3 w-3 shrink-0 text-sd-sec-dim" />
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
  IP: 'border-sd-cobalt-deep/40 text-sd-cobalt-fixed-text', IPv6: 'border-sd-cobalt-deep/40 text-sd-cobalt-fixed-text',
  Domain: 'border-sd-cobalt/40 text-sd-cobalt-fixed-text', URL: 'border-sd-mint/40 text-sd-mint',
  Hash: 'border-sd-orange-btn/40 text-sd-orange-ink', Email: 'border-sd-mint/40 text-sd-mint-text',
  CVE: 'border-sd-cobalt/40 text-sd-cobalt-text',
}

// pulsing LIVE dot — used on the verdict banner and live provider cards
function LiveDot() {
  return (
    <span className="relative flex h-1.5 w-1.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sd-mint opacity-75" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sd-mint" />
    </span>
  )
}

// rotating status lines shown while the real provider fan-out runs
const BUSY_STEPS = [
  'Detecting indicator type…',
  'Querying reputation (VirusTotal · AbuseIPDB · OTX · blocklists)…',
  'Checking live feeds — Tor · FeodoTracker · FireHOL · ipsum · dShield · ProxyCheck…',
  'Resolving DNS + pulling RDAP registration + certificate history…',
  'Enriching geo/ASN context + pivoting your live alert pool…',
]

// ---------------- runtime API-key panel ----------------

interface IntelKeyStatus {
  id: string
  label: string
  env: string
  signupUrl: string
  kinds: string
  blurb: string
  active: boolean
  hint: string | null
  source: 'runtime' | 'env' | null
}

const KEY_CHIPS = [
  { id: 'virustotal', label: 'VirusTotal' },
  { id: 'abuseipdb', label: 'AbuseIPDB' },
  { id: 'otx', label: 'OTX' },
  { id: 'greynoise', label: 'GreyNoise' },
] as const

function KeySettingsPanel({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const [keys, setKeys] = useState<IntelKeyStatus[]>([])
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    let dead = false
    fetch('/api/soc/intel/keys')
      .then((r) => r.json())
      .then((d) => { if (!dead && d?.keys) setKeys(d.keys as IntelKeyStatus[]) })
      .catch(() => { /* panel stays empty */ })
    return () => { dead = true }
  }, [])

  const save = async (id: string, clear = false) => {
    setBusy(id)
    setMsg(null)
    try {
      const r = await fetch('/api/soc/intel/keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, value: clear ? '' : (drafts[id] ?? '') }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error ?? 'Save failed')
      setKeys(d.keys as IntelKeyStatus[])
      setDrafts((x) => ({ ...x, [id]: '' }))
      setMsg(clear ? 'Key removed — takes effect on the next search.' : 'Key saved and already active — re-run your search to query this source.')
      onSaved()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-2 rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.04] p-3">
      <div className="flex items-center gap-1.5">
        <KeyRound className="h-3.5 w-3.5 text-sd-sevhigh" />
        <span data-soc-guide="intel.reputation" className="text-xs font-bold text-sd-ink">Reputation API keys</span>
        <button onClick={onClose} className="ml-auto text-[10px] text-sd-sec-mid hover:text-sd-sec-strong">close</button>
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-mid">
        Paste a free key per source — each key is stored only on this server (<span className="font-mono">data/intel-keys.json</span>, gitignored, never sent to the browser) and becomes active from the next search. No restart needed.
      </p>
      {msg ? <p className="mt-1.5 rounded bg-sd-surface px-2 py-1 text-[10px] text-sd-mint-text">{msg}</p> : null}
      <div className="mt-2 space-y-2">
        {keys.map((k) => (
          <div key={k.id} className="rounded border border-sd-line bg-sd-surface/70 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-sd-ink-2">{k.label}</span>
              <span className="text-[9px] uppercase tracking-wider text-sd-sec-dim">{k.kinds}</span>
              {k.active ? (
                <span className="rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-px text-[9px] font-bold text-sd-mint-text">active {k.hint} · {k.source === 'env' ? '.env' : 'runtime'}</span>
              ) : (
                <span className="rounded border border-sd-line-soft px-1.5 py-px text-[9px] font-bold text-sd-sec-mid">not configured</span>
              )}
              <a href={k.signupUrl} target="_blank" rel="noreferrer" className="ml-auto text-[10px] text-sd-cobalt-deep/80 underline decoration-sd-cobalt/30 hover:text-sd-cobalt-text">get free key ↗</a>
            </div>
            <p className="mt-0.5 text-[10px] text-sd-sec-mid">{k.blurb}</p>
            <div className="mt-1.5 flex gap-1.5">
              <Input
                type="password"
                aria-label={`${k.label} API key`}
                value={drafts[k.id] ?? ''}
                onChange={(e) => setDrafts((x) => ({ ...x, [k.id]: e.target.value }))}
                placeholder={k.active ? `replace ${k.hint ?? 'current key'}` : 'paste API key…'}
                className="h-7 flex-1 border-sd-line bg-sd-surface font-mono text-[11px] placeholder:text-sd-sec-dim"
              />
              <Button size="sm" disabled={busy === k.id || !(drafts[k.id] ?? '').trim()} className="h-7 gap-1 bg-sd-cobalt px-2.5 text-[10px] font-bold text-sd-base hover:bg-sd-cobalt-deep disabled:opacity-40" onClick={() => save(k.id)}>
                {busy === k.id ? '…' : 'Save'}
              </Button>
              {k.active && k.source === 'runtime' ? (
                <Button size="sm" variant="outline" disabled={busy === k.id} className="h-7 border-sd-line-soft bg-sd-surface px-2.5 text-[10px] text-sd-sec hover:border-sd-sevcrit-btn-soft/50 hover:text-sd-sevcrit" onClick={() => save(k.id, true)}>
                  Remove
                </Button>
              ) : null}
            </div>
          </div>
        ))}
        {keys.length === 0 ? <p className="text-[10px] text-sd-sec-dim">Loading key slots…</p> : null}
      </div>
    </div>
  )
}

// CVE deep-dive card — real NVD record + FIRST EPSS + CISA KEV status
function CveDetailCard({ cve }: { cve: NonNullable<LookupResult['cve']> }) {
  return (
    <div className="rounded-md border border-sd-cobalt/30 bg-sd-cobalt/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded border border-sd-cobalt/40 px-1.5 py-px font-mono text-[10px] font-bold text-sd-cobalt-text">{cve.id}</span>
        {cve.cvss !== null ? (
          <span className={cn('rounded px-1.5 py-px text-[10px] font-bold', cve.cvss >= 9 ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : cve.cvss >= 7 ? 'bg-sd-orange-btn/15 text-sd-orange-ink' : 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh')}>
            CVSS {cve.cvss} {cve.severity}
          </span>
        ) : null}
        {cve.kev ? <span className="rounded bg-sd-sevcrit-btn-soft/20 px-1.5 py-px text-[10px] font-bold text-sd-sevcrit">CISA KEV — exploited in the wild{cve.kevAdded ? ` (added ${cve.kevAdded})` : ''}</span> : null}
        {cve.epss !== null ? <span className="rounded bg-sd-sevhigh-btn/15 px-1.5 py-px text-[10px] font-bold text-sd-sevhigh">EPSS {Math.round(cve.epss * 1000) / 10}%</span> : null}
        {cve.cwe && cve.cwe !== '—' ? <span className="font-mono text-[10px] text-sd-sec-mid">{cve.cwe}</span> : null}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-sd-sec-strong">{cve.description}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-sd-sec-mid">
        {cve.published ? <span>published {cve.published}</span> : null}
        {cve.updated ? <span>· updated {cve.updated}</span> : null}
        {cve.cvssVector ? <span className="font-mono">· {cve.cvssVector}</span> : null}
        {cve.refs.slice(0, 3).map((r) => (
          <a key={r} href={r} target="_blank" rel="noreferrer" className="max-w-56 truncate text-sd-cobalt-deep/80 underline decoration-sd-cobalt/30 hover:text-sd-cobalt-text">{r.replace(/^https?:\/\//, '')}</a>
        ))}
      </div>
    </div>
  )
}

function IntelLookup({ q, onQChange, phase, result, visible, error, onRun, onOpenAlert }: {
  q: string
  onQChange: (v: string) => void
  phase: 'idle' | 'running' | 'done'
  result: LookupResult | null
  visible: number
  error: string | null
  onRun: (value: string) => void
  onOpenAlert: (id: string) => void
}) {
  const detected = q.trim() ? detectIocKind(q) : null
  const vs = result ? VERDICT_STYLE[result.verdict] : null
  const busy = phase === 'running'

  // runtime API-key coverage — fetched so the strip works before the first search
  const [keyStatuses, setKeyStatuses] = useState<IntelKeyStatus[]>([])
  const [showKeys, setShowKeys] = useState(false)
  const refreshKeys = useCallback(() => {
    fetch('/api/soc/intel/keys')
      .then((r) => r.json())
      .then((d) => { if (d?.keys) setKeyStatuses(d.keys as IntelKeyStatus[]) })
      .catch(() => { /* strip simply shows defaults */ })
  }, [])
  useEffect(() => { refreshKeys() }, [refreshKeys])

  // recent lookups — persisted locally so the analyst can re-run pivots fast
  const [recent, setRecent] = useState<string[]>([])
  useEffect(() => {
    const id = window.setTimeout(() => {
      try { setRecent(JSON.parse(localStorage.getItem('soc-intel-recent') ?? '[]') as string[]) } catch { /* private mode */ }
    }, 0)
    return () => window.clearTimeout(id)
  }, [])

  // v33: pinned IOC watchlist — the CTI "keep an eye on this" list
  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([])
  const [showWatchlist, setShowWatchlist] = useState(false)
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [noteText, setNoteText] = useState('')
  useEffect(() => {
    const id = window.setTimeout(() => setWatchlist(loadWatchlist()), 0)
    return () => window.clearTimeout(id)
  }, [])
  function pinCurrent() {
    const v = q.trim()
    if (!v) return
    setWatchlist(pinToWatchlist(v, detected ?? 'Unknown', result ? `${result.verdict} · score ${result.score}` : ''))
  }
  const pinned = q.trim() ? watchlistHas(watchlist, q.trim()) : false

  // rotating status lines while real internet providers answer
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!busy) {
      const id = window.setTimeout(() => setStep(0), 0)
      return () => window.clearTimeout(id)
    }
    const t = window.setInterval(() => setStep((s) => (s + 1) % BUSY_STEPS.length), 1100)
    return () => window.clearInterval(t)
  }, [busy])

  return (
    <Panel
      title={<span data-soc-guide="intel.lookup" className="flex items-center gap-2"><Radar className="h-4 w-4 text-sd-sevhigh" /> Real-time IOC search</span>}
      right={<span className="text-[10px] text-sd-sec-dim">live internet: ip-api · Shodan · Tor · FeodoTracker · FireHOL · ipsum · dShield · OTX · ProxyCheck · StopForumSpam · blocklist.de · Google DNS · RDAP · crt.sh · OpenPhish · hashlookup · NVD · EPSS</span>}
    >
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            value={q}
            aria-label="Search the internet for an IP, domain, URL, hash, email or CVE"
            onChange={(e) => onQChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onRun(q) }}
            placeholder="Search the internet for an IP, domain, URL, hash, email or CVE…"
            className="h-9 border-sd-line-soft bg-sd-surface pr-24 font-mono text-xs placeholder:text-sd-sec-dim"
          />
          {detected && detected !== 'Unknown' ? (
            <span className={cn('absolute right-2 top-1/2 -translate-y-1/2 rounded border bg-sd-surface px-1.5 py-px text-[9px] font-bold uppercase tracking-wider', KIND_CHIP[detected])}>
              {detected}
            </span>
          ) : null}
        </div>
        <Button size="sm" disabled={busy} className="h-9 gap-1.5 bg-sd-cobalt text-sd-base hover:bg-sd-cobalt-deep disabled:opacity-50" onClick={() => onRun(q)}>
          <Search className="h-3.5 w-3.5" /> {busy ? 'Searching…' : 'Search'}
        </Button>
      </div>

      {/* sample + recent chips */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">try:</span>
        {LOOKUP_SAMPLES.map((s) => (
          <button
            key={s.value}
            onClick={() => onRun(s.value)}
            className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec transition-colors hover:border-sd-sevhigh-btn/40 hover:text-sd-sevhigh"
          >
            {s.label}: <span className="text-sd-sec-strong">{s.value}</span>
          </button>
        ))}
        {/* v33: watchlist toggle */}
        <button
          onClick={() => setShowWatchlist((v) => !v)}
          className={cn('ml-auto flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors',
            watchlist.length ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh' : 'border-sd-line text-sd-sec-mid hover:text-sd-sec-strong')}
        >
          <Pin className="h-2.5 w-2.5" /> watchlist ({watchlist.length})
        </button>
      </div>

      {/* v33: the pinned IOC watchlist */}
      {showWatchlist ? (
        <div className="mt-1.5 rounded-lg border border-sd-line bg-sd-surface/40 p-2.5">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Pinned IOCs — keep an eye on these</span>
            {watchlist.length ? (
              <button
                onClick={() => downloadText('ioc-watchlist.csv', watchlistCsv(watchlist), 'text/csv;charset=utf-8')}
                className="ml-auto flex items-center gap-1 rounded border border-sd-line px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-text"
              >
                <Download className="h-2.5 w-2.5" /> CSV
              </button>
            ) : null}
          </div>
          {watchlist.length ? (
            <div className="space-y-1">
              {watchlist.map((w) => (
                <div key={w.value} className="flex flex-wrap items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/60 px-2 py-1.5">
                  <span className="rounded border border-sd-line-soft/70 bg-sd-line/60 px-1 text-[8px] font-bold uppercase tracking-wide text-sd-sec-mid">{w.kind}</span>
                  <button
                    onClick={() => onRun(w.value)}
                    className="break-all font-mono text-[11px] font-semibold text-sd-ink-2 underline-offset-2 hover:text-sd-sevhigh hover:underline"
                    title="Re-run the live lookup"
                  >{w.value}</button>
                  {noteFor === w.value ? (
                    <span className="flex min-w-[220px] flex-1 items-center gap-1">
                      <input
                        value={noteText}
                        aria-label="Watchlist pin note — why is this pinned?"
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="note — why is this pinned?"
                        className="h-6 flex-1 rounded border border-sd-line-soft bg-sd-surface px-1.5 text-[10px] text-sd-ink-2 placeholder:text-sd-sec-dim"
                      />
                      <button
                        onClick={() => { setWatchlist(annotateWatchlist(w.value, noteText)); setNoteFor(null) }}
                        className="rounded border border-sd-mint/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-mint-text"
                      >save</button>
                      <button onClick={() => setNoteFor(null)} aria-label="Cancel note"><X className="h-3 w-3 text-sd-sec-mid" /></button>
                    </span>
                  ) : (
                    <button
                      onClick={() => { setNoteFor(w.value); setNoteText(w.note) }}
                      className="min-w-0 flex-1 truncate text-left text-[10px] text-sd-sec-mid italic hover:text-sd-sec-strong"
                      title="Edit the note"
                    >{w.note || '+ add note'}</button>
                  )}
                  <span className="font-mono text-[9px] text-sd-sec-dim">{new Date(w.addedAt).toLocaleDateString()}</span>
                  <button
                    onClick={() => setWatchlist(removeFromWatchlist(w.value))}
                    aria-label={`Unpin ${w.value}`}
                    className="text-sd-sec-dim transition-colors hover:text-sd-sevcrit"
                  >
                    <PinOff className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[10px] leading-relaxed text-sd-sec-dim">Nothing pinned yet — run a lookup and pin the indicator from the verdict banner. The watchlist persists locally and exports as CSV.</p>
          )}
        </div>
      ) : null}
      {recent.length ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim"><Clock className="mr-0.5 inline h-2.5 w-2.5" /> recent:</span>
          {recent.map((v) => (
            <button key={v} onClick={() => onRun(v)} className="rounded border border-sd-line/80 bg-sd-surface/50 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-mid transition-colors hover:border-sd-sevhigh-btn/40 hover:text-sd-sevhigh">
              {v}
            </button>
          ))}
        </div>
      ) : null}

      {/* live source status + reputation-key coverage strip */}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-sd-sec-dim">
        <span className="flex items-center gap-1 text-sd-mint/80"><LiveDot /> connected to the live internet</span>
        {KEY_CHIPS.map((c) => {
          const on = keyStatuses.find((k) => k.id === c.id)?.active
          return (
            <button
              key={c.id}
              onClick={() => setShowKeys(true)}
              title={on ? `${c.label}: key active` : `${c.label}: no key yet — click to configure`}
              className={cn('flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors',
                on ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.06] text-sd-sevhigh hover:border-sd-sevhigh-btn/60')}
            >
              <KeyRound className="h-2.5 w-2.5" /> {c.label}: {on ? ((c.id === 'otx' || c.id === 'greynoise') && !keyStatuses.find((k) => k.id === c.id)?.hint ? 'live keyless' : 'live') : 'add key'}
            </button>
          )
        })}
        <button
          onClick={() => setShowKeys((v) => !v)}
          className="ml-auto flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-strong transition-colors hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh"
        >
          <KeyRound className="h-2.5 w-2.5" /> API keys
        </button>
      </div>
      {showKeys ? (
        <KeySettingsPanel
          onSaved={() => { refreshKeys(); if (q.trim() && phase === 'done') onRun(q) }}
          onClose={() => setShowKeys(false)}
        />
      ) : null}

      {error ? (
        <div className="mt-2 flex items-center gap-2 rounded-md border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 px-3 py-2 text-[11px] text-sd-sevcrit">
          <WifiOff className="h-3.5 w-3.5 shrink-0" /> {error}
          <button onClick={() => onRun(q)} className="ml-auto rounded border border-sd-sevcrit-btn-soft/40 px-2 py-0.5 text-[10px] font-bold hover:bg-sd-sevcrit-btn-soft/20">retry</button>
        </div>
      ) : null}

      {busy ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2.5">
            <span className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-sd-sevhigh-btn border-t-transparent" />
            <span className="text-[11px] text-sd-sec">{BUSY_STEPS[step]}</span>
            <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">fan-out in progress…</span>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse rounded-md border border-sd-line bg-sd-surface/60 p-3">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-24 rounded bg-sd-line" />
                  <div className="ml-auto h-3.5 w-14 rounded bg-sd-line" />
                </div>
                <div className="mt-2 h-2 w-3/4 rounded bg-sd-line/80" />
                <div className="mt-1.5 h-2 w-1/2 rounded bg-sd-line/60" />
              </div>
            ))}
          </div>
        </div>
      ) : result && phase !== 'idle' ? (
        <div className="mt-3 space-y-2.5">
          {/* verdict banner */}
          <div className={cn('flex flex-wrap items-center gap-3 rounded-md border p-3', vs?.banner)}>
            <VerdictIcon v={result.verdict} />
            <div className="min-w-0">
              <div className={cn('text-sm font-bold', vs?.text)}>
                {result.internal ? 'Internal address' : result.verdict}
                <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-sd-sec-mid">{result.kind}</span>
              </div>
              <div className="text-[11px] text-sd-sec">
                {result.internal
                  ? 'Private RFC 1918 space — reputation lookups do not apply'
                  : result.verdict === 'Malicious'
                    ? 'High-confidence hostile indicator — context below supports escalation'
                    : result.verdict === 'Suspicious'
                      ? 'Mixed signals — correlate with behaviour before classifying'
                      : result.verdict === 'Low Risk'
                        ? 'Only weak/soft signals — a caution, not a verdict; check the breakdown below'
                        : 'No reputation hits — and key sources may not have been queried (see coverage note)'}
              </div>
            </div>
            {result.live && !result.internal ? (
              <span className="flex items-center gap-1.5 rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-1 text-[9px] font-bold uppercase tracking-wider text-sd-mint-text">
                <LiveDot /> live internet · {result.elapsedMs}ms
              </span>
            ) : null}
            {/* v33: pin the indicator to the watchlist */}
            {!result.internal && q.trim() ? (
              <button
                onClick={pinned ? () => setWatchlist(removeFromWatchlist(q.trim())) : pinCurrent}
                title={pinned ? 'Unpin this indicator from the watchlist' : 'Pin this indicator to the IOC watchlist — persists locally, exports as CSV'}
                className={cn('ml-auto flex items-center gap-1 rounded border px-2 py-1 text-[9px] font-bold uppercase tracking-wider transition-colors',
                  pinned ? 'border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'border-sd-line-soft text-sd-sec hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh')}
              >
                {pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />} {pinned ? 'pinned' : 'pin'}
              </button>
            ) : null}
            {result.degraded ? (
              <span className="flex items-center gap-1 rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-1 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">
                <WifiOff className="h-3 w-3" /> live sources unreachable — simulated data
              </span>
            ) : null}
            <ScoreBar score={result.score} verdict={result.verdict} />
          </div>

          {/* honest coverage statement — what was NOT queried */}
          {result.coverageNote && result.coverage !== 'full' ? (
            <div className="flex items-start gap-2 rounded-md border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.06] px-3 py-2 text-[10px] leading-relaxed text-sd-sevhigh-text/90">
              <KeyRound className="mt-0.5 h-3 w-3 shrink-0 text-sd-sevhigh" /> {result.coverageNote}
              <button onClick={() => setShowKeys(true)} className="ml-auto shrink-0 rounded border border-sd-sevhigh-btn/40 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh hover:bg-sd-sevhigh-btn/15">add keys</button>
            </div>
          ) : null}

          {/* real-world signals pulled from the live feeds */}
          {result.signals.length ? (
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-mint/25 bg-sd-mint/[0.04] px-3 py-2">
              <span className="text-[9px] font-bold uppercase tracking-wider text-sd-mint/80">real-world signals:</span>
              {result.signals.map((s, i) => (
                <span key={i} className="rounded bg-sd-mint/10 px-1.5 py-0.5 text-[10px] text-sd-mint-deep/90 dark:text-sd-mint-text/90">{s}</span>
              ))}
            </div>
          ) : null}

          {/* transparent score breakdown — which signal contributed which points */}
          {result.scoreBreakdown?.length ? (
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2">
              <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">score breakdown:</span>
              {result.scoreBreakdown.map((b, i) => (
                <span key={i} className="rounded bg-sd-line px-1.5 py-0.5 text-[10px] text-sd-sec-strong">
                  {b.label} <span className="font-bold text-sd-sevhigh">+{b.points}</span>
                </span>
              ))}
            </div>
          ) : null}

          {/* one-click manual verification on the source websites */}
          {result.deepLinks?.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">open in:</span>
              {result.deepLinks.map((l) => (
                <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 text-[10px] text-sd-sec-strong transition-colors hover:border-sd-sevhigh-btn/40 hover:text-sd-sevhigh">
                  <ExternalLink className="h-2.5 w-2.5" /> {l.label}
                </a>
              ))}
            </div>
          ) : null}

          {/* CVE detail card (NVD + EPSS + KEV) */}
          {result.cve ? <CveDetailCard cve={result.cve} /> : null}

          {/* GeoIP context (ip-api.com live) */}
          {result.geo ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2 text-[10px] text-sd-sec">
              <span className="flex items-center gap-1"><Globe className="h-3 w-3 text-sd-sec-dim" /> {result.geo.city}, {result.geo.country}</span>
              <span className="flex items-center gap-1"><Link2 className="h-3 w-3 text-sd-sec-dim" /> {result.geo.asn}</span>
              <span className="flex items-center gap-1"><Server className="h-3 w-3 text-sd-sec-dim" /> {result.geo.isp}</span>
              {result.geo.hosting ? <span className="rounded bg-sd-cobalt-deep/10 px-1.5 py-px text-sd-cobalt-fixed-text">hosting/datacenter</span> : null}
              {result.geo.proxy ? <span className="rounded bg-sd-sevhigh-btn/10 px-1.5 py-px text-sd-sevhigh">proxy/anonymizer</span> : null}
            </div>
          ) : null}

          {/* DNS + domain age context strips */}
          {result.dns ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2 text-[10px] text-sd-sec">
              <span className="flex items-center gap-1"><Wifi className="h-3 w-3 text-sd-sec-dim" /> DNS: {result.dns.resolved ? 'resolves' : 'NXDOMAIN (dead)'}</span>
              {result.dns.a.length ? <span className="font-mono">A {result.dns.a.join(', ')}</span> : null}
              {result.dns.mx.length ? <span className="font-mono text-sd-sec-mid">MX ×{result.dns.mx.length}</span> : null}
            </div>
          ) : null}
          {result.domainAge && result.domainAge.created ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2 text-[10px] text-sd-sec">
              <span className="flex items-center gap-1"><Clock className="h-3 w-3 text-sd-sec-dim" /> registered {result.domainAge.created.slice(0, 10)}
                {result.domainAge.ageDays !== null ? <span className={cn('ml-1.5 rounded px-1.5 py-px', result.domainAge.ageDays <= 30 ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-line text-sd-sec')}>{result.domainAge.ageDays} days old</span> : null}
              </span>
              {result.domainAge.registrar ? <span>registrar: {result.domainAge.registrar}</span> : null}
            </div>
          ) : null}
          {result.shodan && (result.shodan.ports.length || result.shodan.vulns.length) ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2 text-[10px] text-sd-sec">
              <span className="flex items-center gap-1"><Server className="h-3 w-3 text-sd-sec-dim" /> Shodan: ports {result.shodan.ports.join(', ') || '—'}</span>
              {result.shodan.vulns.length ? <span className="rounded bg-sd-orange-btn/10 px-1.5 py-px text-sd-orange-ink">{result.shodan.vulns.length} CVEs exposed</span> : null}
              {result.shodan.hostnames.length ? <span className="font-mono text-sd-sec-mid">{result.shodan.hostnames.slice(0, 3).join(', ')}</span> : null}
            </div>
          ) : null}

          {/* curated intel hits */}
          {result.curatedHits.map((h) => <CuratedHitCard key={h.id} h={h} />)}

          {/* provider cards — LIVE first (server already orders them) */}
          <div className="grid gap-2 md:grid-cols-2">
            {result.providers.map((p, i) => <ProviderCard key={`${p.provider}-${i}`} p={p} revealed={i < visible} />)}
          </div>

          {/* recommendations */}
          {result.recommendations.length ? (
            <div className="rounded-md border border-sd-line bg-sd-surface/40 p-3">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
                <Ban className="h-3 w-3" /> recommended next steps
              </div>
              <ul className="mt-1.5 space-y-1">
                {result.recommendations.map((rec, i) => (
                  <li key={i} className="flex gap-2 text-[11px] leading-relaxed text-sd-sec-strong">
                    <span className="mt-0.5 font-mono text-[9px] font-bold text-sd-sevhigh">{i + 1}.</span> {rec}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* related live alerts */}
          {result.relatedAlerts.length ? (
            <div className="rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 p-3">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh/90">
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
            <p className="flex gap-2 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2 text-[10px] leading-relaxed text-sd-sec-mid">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" /> {result.tip}
            </p>
          ) : null}
        </div>
      ) : phase === 'idle' ? (
        <p className="mt-3 text-[11px] leading-relaxed text-sd-sec-dim">
          Tip: paste any indicator — an external IP, C2 domain, file hash, suspicious URL or CVE id — and the platform queries real internet threat sources in real time, merges your curated campaign intel, and pivots the result into your live alert pool. Reputation keys (VirusTotal, AbuseIPDB, GreyNoise, OTX) can be pasted at runtime via the <span className="font-semibold text-sd-sec-mid">API keys</span> button — they activate instantly, no restart. Keyless sources stay keyless; unqueried sources are always shown as “key needed”, never silently skipped.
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
      title={<span data-soc-guide="intel.enrichment" className="flex items-center gap-2"><Activity className="h-4 w-4 text-sd-sevhigh" /> IOC feed <span className="rounded border border-sd-line-soft px-1 py-px text-[8px] font-bold uppercase tracking-wider text-sd-sec-dim">simulated estate</span></span>}
      right={<span className="text-[10px] text-sd-sec-dim">{filtered.length} / {IOCS.length} indicators · simulated teaching set · click a row to enrich</span>}
      className="lg:col-span-2"
    >
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {['all', 'ip', 'domain', 'hash', 'url', 'email'].map((f) => (
          <button
            key={f} onClick={() => setTypeFilter(f)}
            className={cn('rounded px-2 py-1 text-[10px] font-bold uppercase transition-colors', typeFilter === f ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec-mid hover:text-sd-sec-strong')}
          >
            {f}
          </button>
        ))}
        <Input
          value={text} onChange={(e) => setText(e.target.value)}
          aria-label="Filter the IOC feed"
          placeholder="filter feed…"
          className="ml-auto h-7 w-40 border-sd-line bg-sd-surface text-[11px] placeholder:text-sd-sec-dim"
        />
      </div>
      {/* 50x Part 4C: the IOC feed migrated to the bounded DataTable —
          sticky header, deferred search, facet chips, Show-more pages. */}
      <ScrollArea className="max-h-96 pr-1">
        <table className="w-full text-left text-[11px]" data-dt-bounded="intel-ioc">
          <thead>
            <tr className="border-b border-sd-line text-[9px] uppercase tracking-wider text-sd-sec-dim">
              <th className="pb-1.5 pr-2 font-semibold">Type</th>
              <th className="pb-1.5 pr-2 font-semibold">Indicator</th>
              <th className="pb-1.5 pr-2 font-semibold">Tags</th>
              <th className="pb-1.5 pr-2 font-semibold">Campaign</th>
              <th className="pb-1.5 font-semibold">Conf.</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 50).map((i) => (
              <tr
                key={i.id}
                onClick={() => onPick(i.value)}
                className="cursor-pointer border-b border-sd-line/50 align-top transition-colors hover:bg-sd-sevhigh-btn/5"
              >
                <td className="py-2 pr-2"><span className="rounded border border-sd-line-soft px-1.5 py-px text-[9px] font-bold uppercase text-sd-sec">{i.type}</span></td>
                <td className="py-2 pr-2 font-mono text-sd-ink-2">{i.value}</td>
                <td className="py-2 pr-2">
                  <div className="flex flex-wrap gap-1">
                    {i.tags.map((t) => <span key={t} className="rounded bg-sd-sevcrit-btn-soft/10 px-1.5 py-px text-[9px] font-semibold text-sd-sevcrit">{t}</span>)}
                  </div>
                </td>
                <td className="py-2 pr-2 text-[10px] text-sd-cobalt-fixed-text">{i.campaign}</td>
                <td className="py-2">
                  <span className={cn('font-semibold', i.confidence === 'High' ? 'text-sd-sevcrit' : 'text-sd-sevhigh')}>{i.confidence}</span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="py-4 text-center text-[11px] text-sd-sec-dim">No indicators match the filter.</td></tr>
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
    <Panel title={<span className="flex items-center gap-2"><Skull className="h-4 w-4 text-sd-cobalt-mid" /> Campaign tracking <span className="rounded border border-sd-line-soft px-1 py-px text-[8px] font-bold uppercase tracking-wider text-sd-sec-dim">simulated estate</span></span>}>
      <div className="space-y-2">
        {CAMPAIGNS.map((c) => {
          const iocs = IOCS.filter((i) => i.campaign === c.name)
          const lastSeen = iocs.reduce((m, i) => (i.lastSeen > m ? i.lastSeen : m), iocs[0]?.lastSeen ?? '')
          return (
            <div key={c.id} className="rounded-md border border-sd-line bg-sd-surface/60 p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-sd-ink">{c.name}</span>
                <span className={cn('ml-auto rounded px-1.5 py-px text-[9px] font-bold', c.status === 'Active' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : 'bg-sd-sec-mid/15 text-sd-sec')}>{c.status}</span>
              </div>
              <div className="mt-1 text-[10px] text-sd-sec-mid">{c.actor} · {c.motivation}</div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-[9px] uppercase tracking-wider text-sd-sec-dim">
                <span>{iocs.length} linked IOCs</span>
                <span>last seen {lastSeen}</span>
              </div>
              <div className="mt-1 text-[11px] leading-relaxed text-sd-sec">{c.summary}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="text-[9px] uppercase text-sd-sec-dim">TTPs:</span>
                {c.ttps.map((t) => (
                  <button
                    key={t}
                    onClick={() => onTechnique(t)}
                    title={MITRE_LOOKUP[t]?.name ?? t}
                    className="rounded bg-sd-sevhigh-btn/10 px-1.5 py-px font-mono text-[9px] font-bold text-sd-sevhigh transition-colors hover:bg-sd-sevhigh-btn/25"
                  >
                    {t}
                  </button>
                ))}
              </div>
              {iocs.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {iocs.map((i) => (
                    <span key={i.id} className="rounded border border-sd-line bg-sd-surface px-1.5 py-px font-mono text-[9px] text-sd-sec-mid" title={`${i.type} · ${i.tags.join(', ')}`}>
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
      title={<span className="flex items-center gap-2"><Crosshair className="h-4 w-4 text-sd-sevhigh" /> MITRE ATT&CK — detection coverage <span className="rounded border border-sd-line-soft px-1 py-px text-[8px] font-bold uppercase tracking-wider text-sd-sec-dim">simulated estate</span></span>}
      right={<span className="text-[10px] text-sd-sec-dim">coverage of the simulated estate · amber ring = seen in your live session · click any technique</span>}
    >
      {/* summary */}
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-sd-sec-mid">
        <span>portfolio average: <span className="font-mono font-bold text-sd-sec-strong">{stats.avg}%</span> across {stats.total} techniques</span>
        <span>strongest tactic: <span className="font-semibold text-sd-mint">{stats.strongest.tactic} ({stats.strongest.avg}%)</span></span>
        <span>weakest tactic: <span className="font-semibold text-sd-sevcrit">{stats.weakest.tactic} ({stats.weakest.avg}%)</span> — prioritise detections here</span>
      </div>

      {/* matrix grid */}
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {MITRE_MATRIX.map((col) => (
          <div key={col.tactic} className="min-w-0">
            <div className="mb-1 truncate text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid" title={col.tactic}>{col.tactic}</div>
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
                      isSel ? 'border-sd-sevhigh ring-1 ring-sd-sevhigh' : 'border-sd-line/60 hover:border-sd-sec-dim',
                      seen > 0 && !isSel ? 'ring-1 ring-sd-sevhigh-btn/60' : '',
                      coverageColor(t.detectionCoverage),
                    )}
                    title={`${t.id} ${t.name} — ${t.detectionCoverage}% coverage${seen ? ` · ${seen} live alert${seen > 1 ? 's' : ''}` : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9px] font-bold text-sd-ink/70">{t.id}</span>
                      {seen > 0 ? <span className="rounded bg-sd-orange-btn px-1 font-mono text-[8px] font-bold text-sd-base">{seen}</span> : null}
                    </div>
                    <div className="truncate text-[9px] font-semibold leading-tight text-sd-ink/80">{t.name}</div>
                    <div className="text-[9px] font-bold text-sd-ink/60">{t.detectionCoverage}%</div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* legend + technique lookup */}
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-sd-line pt-3">
        <div className="flex items-center gap-1.5 text-[10px] text-sd-sec-mid">
          <span className="h-2.5 w-2.5 rounded bg-sd-sevcrit-btn-soft/70" /> &lt;35%
          <span className="ml-2 h-2.5 w-2.5 rounded bg-sd-orange-btn/70" /> 35-54%
          <span className="ml-2 h-2.5 w-2.5 rounded bg-sd-sevhigh-btn-yellow/70" /> 55-74%
          <span className="ml-2 h-2.5 w-2.5 rounded bg-sd-mint/70" /> 75%+
        </div>
        <div className="ml-auto flex gap-2">
          <Input
            value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submitQuery() }}
            aria-label="ATT&CK technique lookup"
            placeholder="Technique lookup (e.g. T1110)"
            className="h-8 w-44 border-sd-line-soft bg-sd-surface font-mono text-xs placeholder:text-sd-sec-dim"
          />
          <Button size="sm" variant="outline" className="h-8 gap-1 border-sd-line-soft bg-sd-surface px-2.5 text-[11px] hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh" onClick={submitQuery}>
            <Search className="h-3 w-3" /> Look up
          </Button>
        </div>
      </div>
      {qUp.startsWith('T') && !queryResolved ? (
        <p className="mt-2 text-[11px] text-sd-sec-dim"><Globe className="mr-1 inline h-3 w-3" />Not in the local technique dictionary — try T1110, T1566, T1078, T1486, T1071…</p>
      ) : null}

      {/* technique detail drawer */}
      {detail ? (
        <div className="mt-3 rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-sd-sevhigh">{detail.id}</span>
            <span className="text-xs font-bold text-sd-ink">{detail.name}</span>
            <span className="rounded border border-sd-line-soft bg-sd-line/70 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-sd-sec">{detail.tactic}</span>
            <button onClick={() => onSelect(null)} className="ml-auto text-[10px] text-sd-sec-mid hover:text-sd-sec-strong">close</button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-sd-sec-strong">{detail.description || 'No local description — consult MITRE ATT&CK documentation.'}</p>
          {detail.coverage != null ? (
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 w-40 overflow-hidden rounded-full bg-sd-line">
                <div className={cn('h-full rounded-full', coverageColor(detail.coverage))} style={{ width: `${detail.coverage}%` }} />
              </div>
              <span className="text-[10px] text-sd-sec-mid">detection coverage <span className="font-mono font-bold text-sd-sec-strong">{detail.coverage}%</span></span>
            </div>
          ) : null}
          <div className="mt-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">live sightings ({detailSightings.length})</div>
            {detailSightings.length ? (
              <div className="mt-1 space-y-1">
                {detailSightings.slice(0, 5).map((a) => (
                  <RelatedAlertRow key={a.id} id={a.id} title={a.title} severity={a.severity} createdAt={a.createdAt} onOpen={onOpenAlert} />
                ))}
                {detailSightings.length > 5 ? <div className="text-[10px] text-sd-sec-dim">+{detailSightings.length - 5} more in triage</div> : null}
              </div>
            ) : (
              <p className="mt-1 text-[10px] text-sd-sec-dim">No live alerts map to this technique right now — either quiet, or a genuine detection gap (check the coverage % above).</p>
            )}
          </div>
        </div>
      ) : null}
    </Panel>
  )
}

// ---------------- AI Threat Radar (World Watch) ----------------
// The internet-connected AI analyst. One scan = live web search →
// AI analysis → new alerts injected into the queue → intel updates
// pushed onto related open incidents. Every finding cites its sources.

const SCAN_STAGES = [
  'Searching the live web for fresh threats…',
  'Reading the freshest sources — CVE trackers, vendor advisories, abuse feeds…',
  'AI is analyzing the threat landscape and picking what matters…',
  'Injecting product-realistic alerts into your queue…',
  'Posting intel updates on related open incidents…',
]

const STATUS_CHIP: Record<WorldWatchReport['status'], { cls: string; label: string }> = {
  complete: { cls: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text', label: 'complete' },
  partial: { cls: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh', label: 'partial' },
  failed: { cls: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit', label: 'failed' },
}

function FindingCard({ f, onOpenAlert }: { f: WorldWatchFinding; onOpenAlert: (id: string) => void }) {
  return (
    <div className="rounded-md border border-sd-line bg-sd-surface/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge s={f.severity} />
        <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">{f.kind}</span>
        {f.mitreId ? (
          <span className="rounded border border-sd-line-soft bg-sd-line/70 px-1.5 py-px font-mono text-[9px] text-sd-sec-strong">{f.mitreId} {f.mitreName}</span>
        ) : null}
        <span className="ml-auto text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">{f.alertIds.length ? `${f.alertIds.length} alert${f.alertIds.length > 1 ? 's' : ''} injected` : 'no alert injected'}</span>
      </div>
      <div className="mt-1.5 text-sm font-semibold leading-snug text-sd-ink">{f.threat}</div>
      {f.summary ? <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{f.summary}</p> : null}
      {f.indicators.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {f.indicators.map((i) => (
            <span key={i} className="rounded bg-sd-line px-1.5 py-px font-mono text-[10px] text-sd-sevhigh-text">{i}</span>
          ))}
        </div>
      ) : null}
      <div className="mt-2 flex gap-1.5 text-[10px] leading-relaxed text-sd-sec-mid">
        <Eye className="mt-px h-3 w-3 shrink-0 text-sd-cobalt-text" />
        <span><span className="font-semibold text-sd-sec">Watch for:</span> {f.detectionIdea}</span>
      </div>
      {f.sources.length ? (
        <div className="mt-2 border-t border-sd-line/80 pt-1.5">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">grounded in live sources</div>
          <div className="mt-1 space-y-0.5">
            {f.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="group flex items-center gap-1 text-[10px] text-sd-sec-mid transition-colors hover:text-sd-cobalt-fixed-text">
                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{s.host}{s.date ? ` · ${s.date}` : ''} — {s.title}</span>
              </a>
            ))}
          </div>
        </div>
      ) : null}
      {f.alertIds.length ? (
        <div className="mt-2 space-y-0.5">
          {f.alertIds.map((id) => (
            <button key={id} onClick={() => onOpenAlert(id)} className="flex w-full items-center gap-1.5 rounded border border-sd-line bg-sd-surface px-2 py-1 text-left text-[10px] text-sd-sec-strong transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-cobalt-text">
              <ChevronRight className="h-3 w-3 text-sd-sec-dim" />
              <span className="font-mono font-bold">{id}</span>
              <span className="text-sd-sec-mid">— open in triage</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function WorldWatchPanel({ onOpenAlert }: { onOpenAlert: (id: string) => void }) {
  const pushNotif = useSoc((s) => s.pushNotif)
  const [reports, setReports] = useState<WorldWatchReport[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [stageIdx, setStageIdx] = useState(0)
  const [mode, setMode] = useState<'quick' | 'deep'>('quick')
  const [auto, setAuto] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [askQ, setAskQ] = useState('')
  const [askBusy, setAskBusy] = useState(false)
  const [askA, setAskA] = useState<{ reply: string; webGrounded: boolean; sources: Array<{ title: string; url: string; host: string; date: string }> } | null>(null)
  const scanningRef = useRef(false)
  const autoRef = useRef(false)

  // load history on mount (dedupe by id — dev reloads could persist twins)
  useEffect(() => {
    let alive = true
    fetch('/api/soc/world-watch').then((r) => r.json()).then((d) => {
      if (!alive || !Array.isArray(d?.reports)) return
      const uniq: WorldWatchReport[] = []
      const seen = new Set<string>()
      for (const r of d.reports as WorldWatchReport[]) {
        if (seen.has(r.id)) continue
        seen.add(r.id)
        uniq.push(r)
      }
      setReports(uniq)
      if (uniq.length && !selectedId) setSelectedId(uniq[0].id)
    }).catch(() => { /* radar history is optional */ })
    return () => { alive = false }
  }, [])

  // stage ticker while a scan is in flight
  useEffect(() => {
    if (!scanning) return
    setStageIdx(0)
    const iv = window.setInterval(() => setStageIdx((i) => (i + 1) % SCAN_STAGES.length), 2200)
    return () => window.clearInterval(iv)
  }, [scanning])

  const scan = useCallback(async (m: 'quick' | 'deep' = mode) => {
    if (scanningRef.current) return
    scanningRef.current = true
    setScanning(true)
    setErr(null)
    try {
      const r = await fetch('/api/soc/world-watch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mode: m }),
      })
      const d = await r.json()
      if (!r.ok || !d?.report) throw new Error(d?.error ?? 'Radar scan failed')
      const rep = d.report as WorldWatchReport
      setReports((prev) => [rep, ...prev.filter((x) => x.id !== rep.id)].slice(0, 12))
      setSelectedId(rep.id)
      if (rep.status === 'failed') {
        pushNotif('crit', 'AI Threat Radar: scan failed', rep.note ?? 'No alerts were injected.')
      } else if (rep.alertsAdded.length) {
        pushNotif('warn', `AI Threat Radar: ${rep.alertsAdded.length} new alert${rep.alertsAdded.length > 1 ? 's' : ''} from the live web`,
          rep.alertsAdded.map((a) => a.title).join(' · ').slice(0, 160))
      } else {
        pushNotif('info', 'AI Threat Radar: scan complete', 'The live web was scanned — nothing new worth an alert right now.')
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Radar scan failed')
    } finally {
      scanningRef.current = false
      setScanning(false)
    }
  }, [mode, pushNotif])

  // auto-watch: while on, run a quick scan every 10 minutes
  useEffect(() => {
    autoRef.current = auto
    if (!auto) return
    const iv = window.setInterval(() => {
      if (!scanningRef.current && autoRef.current) void scan('quick')
    }, 10 * 60 * 1000)
    return () => window.clearInterval(iv)
  }, [auto, scan])

  const ask = useCallback(async () => {
    const q = askQ.trim()
    if (!q || askBusy) return
    setAskBusy(true)
    setAskA(null)
    try {
      const r = await fetch('/api/soc/ai-assist', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-btd-guide-mode': useSoc.getState().guideMode || 'guided' },
        body: JSON.stringify({ mode: 'landscape', question: q }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error ?? 'AI analyst unavailable')
      setAskA({ reply: d.reply as string, webGrounded: !!d.webGrounded, sources: d.sources ?? [] })
    } catch (e) {
      setAskA({ reply: e instanceof Error ? e.message : 'AI analyst unavailable — try again.', webGrounded: false, sources: [] })
    } finally {
      setAskBusy(false)
    }
  }, [askQ, askBusy])

  const selected = reports.find((r) => r.id === selectedId) ?? reports[0] ?? null

  return (
    <Panel
      title={(
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sd-cobalt-text" />
          AI Threat Radar
          <span className="flex items-center gap-1 rounded border border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">
            <RadioTower className="h-2.5 w-2.5" /> internet-connected
          </span>
        </span>
      )}
      right={(
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAuto((v) => !v)}
            className={cn('rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors',
              auto ? 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2')}
            title="Auto-watch: a quick scan every 10 minutes"
          >
            auto-watch {auto ? 'on' : 'off'}
          </button>
          <button
            onClick={() => setMode((m) => (m === 'quick' ? 'deep' : 'quick'))}
            disabled={scanning}
            className="rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-strong transition-colors hover:text-sd-ink disabled:opacity-40"
            title="Quick = 4 searches / Deep = 7 searches"
          >
            {mode} scan
          </button>
          <Button size="sm" onClick={() => void scan()} disabled={scanning} className="gap-1.5 bg-sd-cobalt-btn text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep">
            {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {scanning ? 'Scanning…' : 'Scan the live web'}
          </Button>
        </div>
      )}
    >
      <div className="space-y-3 p-4">
        <p className="text-[11px] leading-relaxed text-sd-sec-mid">
          The radar is your internet-connected AI analyst: it searches the <span className="text-sd-sec-strong">real web</span> for fresh
          threat activity — exploited CVEs, ransomware campaigns, phishing waves, APT activity — then injects matching alerts into
          your queue, posts intel updates on related open incidents, and cites every source. Nothing is simulated about the intel;
          only the detection payload is simulated.
        </p>

        {scanning ? (
          <div className="flex items-center gap-2 rounded-md border border-sd-cobalt-deep/30 bg-sd-cobalt-deep/5 px-3 py-2.5">
            <Loader2 className="h-4 w-4 animate-spin text-sd-cobalt-text" />
            <span className="text-xs text-sd-cobalt-text">{SCAN_STAGES[stageIdx]}</span>
            <span className="ml-auto font-mono text-[10px] text-sd-cobalt-deep">{mode} scan</span>
          </div>
        ) : null}

        {err ? (
          <div className="rounded-md border border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 px-3 py-2 text-xs text-sd-sevcrit">{err}</div>
        ) : null}

        {selected ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 border-b border-sd-line pb-2">
              <span className="font-mono text-xs font-bold text-sd-ink-2">{selected.id}</span>
              <span className={cn('rounded border px-1.5 py-px text-[9px] font-bold uppercase tracking-wider', STATUS_CHIP[selected.status].cls)}>
                {STATUS_CHIP[selected.status].label}
              </span>
              <span className="rounded border border-sd-line-soft bg-sd-line/70 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-sd-sec">{selected.mode}</span>
              <span className="text-[10px] text-sd-sec-mid">{timeAgo(selected.finishedAt || selected.startedAt)}</span>
              <span className="text-[10px] text-sd-sec-mid">· {selected.queries.length} searches · {selected.sourceCount} sources · {(selected.elapsedMs / 1000).toFixed(0)}s</span>
              <span className="ml-auto flex gap-1.5 text-[10px] font-bold">
                <span className="text-sd-cobalt-fixed-text">{selected.findings.length} findings</span>
                <span className="text-sd-sec-dim">·</span>
                <span className="text-sd-sevhigh">{selected.alertsAdded.length} alerts in</span>
                {selected.incidentsTouched.length ? (
                  <>
                    <span className="text-sd-sec-dim">·</span>
                    <span className="text-sd-cobalt-fixed-text">{selected.incidentsTouched.length} incidents updated</span>
                  </>
                ) : null}
              </span>
            </div>

            {selected.note ? (
              <div className="rounded-md border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.06] px-3 py-2 text-[11px] leading-relaxed text-sd-sevhigh-text/90">{selected.note}</div>
            ) : null}

            <div className="grid gap-2 lg:grid-cols-2">
              {selected.findings.map((f) => <FindingCard key={f.id} f={f} onOpenAlert={onOpenAlert} />)}
            </div>

            {selected.incidentsTouched.length ? (
              <div className="rounded-md border border-sd-cobalt/25 bg-sd-cobalt/[0.05] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">
                  <Activity className="h-3 w-3" /> intel updates pushed to open incidents
                </div>
                <div className="mt-1.5 space-y-1">
                  {selected.incidentsTouched.map((t) => (
                    <div key={t.id} className="text-[11px] leading-relaxed text-sd-sec">
                      <span className="font-mono font-bold text-sd-cobalt-text">{t.id}</span> <span className="text-sd-sec-strong">{t.title}</span> — {t.note}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : !scanning ? (
          <div className="rounded-md border border-dashed border-sd-line bg-sd-surface/40 p-6 text-center">
            <Sparkles className="mx-auto h-6 w-6 text-sd-sec-dim" />
            <p className="mt-2 text-xs text-sd-sec">No scans yet. Run your first scan — the AI goes out to the live web and comes back with today&apos;s real threats, grounded in sources.</p>
            <div className="mx-auto mt-3 grid max-w-md gap-1 text-left text-[10px] text-sd-sec-dim">
              <span>· <span className="text-sd-sec">Quick scan</span> — 4 searches, ~2 findings, ~30s</span>
              <span>· <span className="text-sd-sec">Deep scan</span> — 7 searches, ~3 findings, wider coverage</span>
              <span>· <span className="text-sd-sec">Auto-watch</span> — re-scans every 10 minutes while you work</span>
            </div>
          </div>
        ) : null}

        {reports.length > 1 ? (
          <div>
            <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">scan history</div>
            <div className="flex flex-wrap gap-1.5">
              {reports.map((r) => (
                <button key={r.id} onClick={() => setSelectedId(r.id)}
                  className={cn('rounded border px-2 py-0.5 font-mono text-[10px] transition-colors',
                    r.id === selected?.id ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10 text-sd-cobalt-fixed-text' : 'border-sd-line bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}>
                  {r.id} · {r.findings.length}F/{r.alertsAdded.length}A
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Ask the internet-connected AI analyst */}
        <div className="rounded-md border border-sd-line bg-sd-surface/60 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec">
            <Sparkles className="h-3 w-3 text-sd-cobalt-text" /> ask the AI analyst — it searches the live web first
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              value={askQ}
              aria-label="Ask the AI Threat Radar a question"
              onChange={(e) => setAskQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void ask() }}
              placeholder="e.g. What ransomware families are most active this week?"
              className="h-8 flex-1 border-sd-line bg-sd-base text-xs"
            />
            <Button size="sm" variant="outline" onClick={() => void ask()} disabled={askBusy || !askQ.trim()} className="gap-1.5 border-sd-line-soft bg-sd-surface text-sd-ink-2 hover:bg-sd-line">
              {askBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Ask
            </Button>
          </div>
          {askA ? (
            <div className="mt-2.5 space-y-2">
              <div className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-px text-[9px] font-bold uppercase tracking-wider',
                askA.webGrounded ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh')}>
                <RadioTower className="h-2.5 w-2.5" /> {askA.webGrounded ? 'grounded in live web results' : 'live web unreachable — from model knowledge'}
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-sd-sec-strong">{askA.reply}</pre>
              {askA.sources.length ? (
                <div className="border-t border-sd-line/80 pt-1.5">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">sources consulted live</div>
                  <div className="mt-1 space-y-0.5">
                    {askA.sources.map((s, i) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10px] text-sd-sec-mid transition-colors hover:text-sd-cobalt-fixed-text">
                        <span className="font-mono">[{i + 1}]</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{s.host}{s.date ? ` · ${s.date}` : ''} — {s.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </Panel>
  )
}

// ---------------- main view ----------------

export function IntelView() {
  const alerts = useSoc((s) => s.alerts)
  const selectAlert = useSoc((s) => s.selectAlert)
  const setView = useSoc((s) => s.setView)
  const intelSeed = useSoc((s) => s.intelSeed)
  const setIntelSeed = useSoc((s) => s.setIntelSeed)

  // lookup state lives here so the IOC feed / samples / triage pivots all
  // trigger enrichment from plain event handlers (no effects, no cascades)
  const [lookupQ, setLookupQ] = useState('')
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle')
  const [result, setResult] = useState<LookupResult | null>(null)
  const [visible, setVisible] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const timers = useRef<number[]>([])

  const [selectedTech, setSelectedTech] = useState<string | null>(null)
  const attackRef = useRef<HTMLDivElement>(null)

  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t)
    timers.current = []
  }, [])

  useEffect(() => () => clearTimers(), [clearTimers])

  // REAL-TIME lookup — the server fans out to live internet sources and
  // merges the curated scenario intel; providers are revealed as they arrive
  const runLookup = useCallback(async (value: string) => {
    const query = value.trim()
    if (!query) return
    clearTimers()
    setLookupQ(query)
    setPhase('running')
    setResult(null)
    setVisible(0)
    setError(null)
    try {
      const r = await fetch(`/api/soc/intel/lookup?q=${encodeURIComponent(query)}`)
      const data = await r.json()
      if (!r.ok || !data?.result) throw new Error(data?.error ?? 'Live lookup failed — try again')
      setResult(data.result as LookupResult)
      setPhase('done')
      // staged reveal — cards pop in as the fan-out would return them
      const n = (data.result.providers ?? []).length
      for (let i = 0; i < n; i++) {
        timers.current.push(window.setTimeout(() => setVisible(i + 1), 140 + i * 160))
      }
      timers.current.push(window.setTimeout(() => setVisible(n + 1), 260 + n * 160))
      // remember the query for quick re-runs
      try {
        const cur = JSON.parse(localStorage.getItem('soc-intel-recent') ?? '[]') as string[]
        localStorage.setItem('soc-intel-recent', JSON.stringify([query, ...cur.filter((x) => x !== query)].slice(0, 6)))
      } catch { /* private mode */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Live lookup failed — try again')
      setPhase('done')
    }
  }, [clearTimers])

  // v18: Mail/Malware IOC chip → Intel pivot — one-shot seed fires the live
  // lookup on mount, exactly like the huntSeed/ioaFocus cross-view lanes.
  useEffect(() => {
    if (!intelSeed) return
    setIntelSeed(null)
    void runLookup(intelSeed.value)
  }, [intelSeed, runLookup, setIntelSeed])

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
        <h1 className="text-xl font-bold text-sd-ink">Threat Intelligence</h1>
        <p className="text-xs text-sd-sec-mid">Two kinds of data on this desk. <span className="font-semibold text-sd-ink-2">Live internet</span>: the real-time IOC search and the AI Threat Radar query real sources and cite them. <span className="font-semibold text-sd-ink-2">Simulated estate</span>: the IOC feed, campaign tracking and ATT&CK coverage below describe the training estate your engine simulates — they are teaching fixtures, not real-world intel.</p>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Intel indicators" value={IOCS.length} sub="simulated teaching set" icon={<Radar className="h-4 w-4" />} />
        <KpiCard label="Tracked campaigns" value={CAMPAIGNS.length} sub={`simulated adversaries · ${activeCampaigns} active`} tone={activeCampaigns ? 'text-sd-cobalt-fixed-text' : undefined} icon={<Skull className="h-4 w-4" />} />
        <KpiCard label="ATT&CK coverage" value={`${avgCoverage}%`} sub="simulated estate detections" icon={<Crosshair className="h-4 w-4" />} />
        <KpiCard label="Intel-matched alerts" value={intelMatched} sub="alerts in your live session · simulated estate" tone={intelMatched ? 'text-sd-sevhigh' : 'text-sd-sec-strong'} icon={<Link2 className="h-4 w-4" />} />
      </div>

      {/* Real-time IOC search — the primary workbench: live multi-provider lookup */}
      <IntelLookup
        q={lookupQ} onQChange={setLookupQ}
        phase={phase} result={result} visible={visible} error={error}
        onRun={runLookup} onOpenAlert={openAlert}
      />

      {/* AI Threat Radar — internet-connected world watch */}
      <WorldWatchPanel onOpenAlert={openAlert} />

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
