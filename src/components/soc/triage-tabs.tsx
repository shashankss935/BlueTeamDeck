'use client'

// ============================================================
// SOC Simulator — Alert Triage: context-sensitive evidence tabs
// Each tab renders only when the alert actually carries that
// evidence type (email / identity / endpoint / network / cloud /
// intel / mitre / timeline / related / notes / score).
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import type { AlertView } from '@/lib/soc/store'
import type {
  CloudMeta, EmailMeta, EndpointMeta, IdentityMeta, NetworkMeta,
  ConnectionEntry, AuthEntry, SessionEntry, LogEntry, EventEntry,
  AlertEntity, HuntQuery, CorpContext,
} from '@/lib/soc/shared/ids'
import { huntQueriesFor } from '@/lib/soc/shared/siem'
import { parseRawLogFields } from './training/siem-alert-record'
import { SeverityBadge, StatusBadge, GroundTruthBadge, EmptyState } from './bits'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { TabsList } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import {
  Globe, ShieldAlert, Fingerprint, GitBranch, Clock, FolderOpen, Server,
  KeyRound, Smartphone, ShieldCheck, Link2, AlertTriangle, CircleCheck, CircleX,
  Mail, Network, FileWarning, Trophy, Scale, ExternalLink, Layers, Crosshair, Bot,
  Cloud, Search, ChevronLeft, ChevronRight, SlidersHorizontal, Terminal,
  Briefcase, TicketCheck, History, Users, Lock, ClipboardList, Copy, Check, WrapText,
} from 'lucide-react'

// ---------- primitives ----------

export function Cell({ k, v, tone, mono = true }: { k: string; v?: string | number | null; tone?: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false)
  const text = v == null || v === '' ? '' : String(v)
  const copy = () => {
    if (!text) return
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    }).catch(() => {})
  }
  return (
    <div className="group relative rounded-md border border-sd-line/85 bg-sd-surface px-2.5 py-2 transition-colors hover:border-sd-cobalt/45">
      <div className="flex items-center justify-between gap-1">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-sd-sec-dim">{k}</div>
        {text ? (
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${k}`}
            title={`Copy ${k}`}
            className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 text-sd-sec-dim hover:text-sd-cobalt-text"
          >
            {copied ? <Check className="h-3 w-3 text-sd-mint-text" /> : <Copy className="h-3 w-3" />}
          </button>
        ) : null}
      </div>
      <div className={cn('mt-0.5 break-words text-[12.5px] font-semibold leading-snug', mono && 'font-mono text-[12px]', tone ?? 'text-sd-ink')} title={text || undefined}>
        {text || '—'}
      </div>
    </div>
  )
}

function SectionTitle({ icon, children, tone }: { icon?: React.ReactNode; children: React.ReactNode; tone?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider', tone ?? 'text-sd-sec-dim')}>
      {icon}{children}
    </div>
  )
}

function VerdictPill({ v }: { v: string }) {
  const bad = /malic|c2|phish|hostile|fraud|exposed|critical|illicit|untrusted|benign scanner|unsanctioned|trojan|ransom/i.test(v)
  const good = /clean|pass|legitimate|benign(?! scanner)|sanctioned|compliant|no hits|n\/a/i.test(v)
  return (
    <span className={cn(
      'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold',
      bad ? 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit'
        : good ? 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint-text'
        : 'border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/10 text-sd-sevhigh',
    )}>{v}</span>
  )
}

const fmtTs = (iso: string) => `${new Date(iso).toISOString().replace('T', ' ').substring(0, 19)}Z`

// ---------- evidence tab strip ----------
// One row, horizontally scrollable, constant height. The previous
// strip combined flex-wrap with a fixed h-9 and overflow — tabs that
// did not fit wrapped onto clipped hidden rows and rendered as a
// broken slide-down drawer. Here every tab stays on one reachable
// row; chevrons + edge fades appear only when more tabs are
// off-screen.

export function EvidenceTabStrip({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    setEdges({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    })
  }, [])

  // re-measure on mount, on scroll, on resize and whenever the tab
  // set changes (children identity changes per render)
  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure, children])

  const nudge = (dir: -1 | 1) => ref.current?.scrollBy({ left: dir * 180, behavior: 'smooth' })

  return (
    <div className="relative">
      <TabsList
        ref={ref}
        onScroll={measure}
        className="flex h-9 w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto bg-sd-surface/80 py-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-sd-line-soft/80 [&::-webkit-scrollbar-track]:bg-transparent"
      >
        {children}
      </TabsList>
      {edges.left ? (
        <button
          type="button" tabIndex={-1} aria-label="Scroll evidence tabs left"
          onClick={() => nudge(-1)}
          className="absolute inset-y-0 left-0 flex w-7 items-center justify-center rounded-l-lg bg-gradient-to-r from-sd-surface via-sd-surface/80 to-transparent text-sd-sec hover:text-sd-ink"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {edges.right ? (
        <button
          type="button" tabIndex={-1} aria-label="Scroll evidence tabs right"
          onClick={() => nudge(1)}
          className="absolute inset-y-0 right-0 flex w-7 items-center justify-center rounded-r-lg bg-gradient-to-l from-sd-surface via-sd-surface/80 to-transparent text-sd-sec hover:text-sd-ink"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  )
}

// ---------- raw logs + related events ----------

export function LogsTab({ a }: { a: AlertView }) {
  const logs: LogEntry[] = a.evidence?.logs ?? [{ source: a.source, ts: a.createdAt, text: a.rawLog }]
  const events: EventEntry[] = a.evidence?.events ?? []
  const [filter, setFilter] = useState('')
  const [wrap, setWrap] = useState(true)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const q = filter.trim().toLowerCase()
  const filteredLogs = q ? logs.filter((l) => `${l.source} ${l.text}`.toLowerCase().includes(q)) : logs
  const copyLog = (idx: number, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedIdx(idx)
      setTimeout(() => setCopiedIdx(null), 1200)
    }).catch(() => {})
  }
  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <SectionTitle icon={<FolderOpen className="h-3.5 w-3.5" />}>Raw detection logs ({filteredLogs.length}/{logs.length})</SectionTitle>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2 h-3 w-3 text-sd-sec-dim" aria-hidden />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter logs…"
                aria-label="Filter raw detection logs"
                className="h-7 w-36 rounded-md border border-sd-line bg-sd-surface pl-6 pr-2 font-mono text-[11px] text-sd-ink placeholder:text-sd-sec-dim sm:w-44"
              />
            </label>
            <button
              type="button"
              onClick={() => setWrap((w) => !w)}
              aria-pressed={wrap}
              title={wrap ? 'Switch to horizontal scroll' : 'Wrap long log lines'}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-[10.5px] font-semibold transition-colors',
                wrap ? 'border-sd-cobalt/45 bg-sd-cobalt-wash text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec-mid hover:text-sd-ink',
              )}
            >
              <WrapText className="h-3 w-3" aria-hidden /> Wrap
            </button>
          </div>
        </div>
        <div className="mt-2 space-y-2.5">
          {filteredLogs.length === 0 ? (
            <p className="rounded-md border border-sd-line bg-sd-surface2/60 px-3 py-4 text-center text-[12px] text-sd-sec-mid">No log lines match &ldquo;{filter}&rdquo;.</p>
          ) : filteredLogs.map((l, i) => {
            const fields = parseRawLogFields(l.text, 10)
            return (
              <div key={i} className="animate-panel-in overflow-hidden rounded-xl border border-sd-line bg-sd-surface">
                <div className="flex flex-wrap items-center gap-2 border-b border-sd-line bg-sd-surface2/70 px-3 py-1.5">
                  <span className="font-mono text-[10px] font-semibold text-sd-sec-dim">#{String(i + 1).padStart(2, '0')}</span>
                  <span className="rounded-full border border-sd-cobalt/25 bg-sd-cobalt-wash px-2 py-0.5 font-mono text-[10px] font-semibold text-sd-cobalt-text">{l.source}</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-sd-sec-mid">{fmtTs(l.ts)}</span>
                  <button
                    type="button"
                    onClick={() => copyLog(i, l.text)}
                    aria-label="Copy raw log"
                    className="ml-auto inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-sd-sec transition-colors hover:border-sd-cobalt/50 hover:text-sd-ink"
                  >
                    {copiedIdx === i ? <><Check className="h-3 w-3 text-sd-mint-text" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                  </button>
                </div>
                <pre className={cn(
                  'terminal-sd max-h-64 rounded-none border-0 p-3.5 text-[11.5px] leading-relaxed',
                  wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre overflow-x-auto',
                )}>{l.text}</pre>
                {fields.length ? (
                  <div className="flex flex-wrap gap-1.5 border-t border-sd-line bg-sd-surface2/40 px-3 py-2">
                    <span className="self-center font-mono text-[9.5px] font-semibold uppercase tracking-wider text-sd-sec-dim">Parsed</span>
                    {fields.map((f) => (
                      <span key={f.key} className="inline-flex max-w-full items-center gap-1 rounded-md border border-sd-line/80 bg-sd-surface px-1.5 py-0.5 font-mono text-[10.5px]">
                        <span className="font-medium text-sd-orange-ink">{f.key}</span>
                        <span className="text-sd-sec-dim">=</span>
                        <span className="truncate text-sd-ink" title={f.value}>{f.value}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
      {events.length ? (
        <div>
          <SectionTitle icon={<Layers className="h-3.5 w-3.5" />}>Related events ({events.length})</SectionTitle>
          <div className="mt-2 space-y-1.5">
            {events.map((e, i) => (
              <div key={i} className="rounded-md border border-sd-line bg-sd-surface px-3 py-2.5 transition-colors hover:border-sd-cobalt/45">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-sd-cobalt-wash px-1.5 py-0.5 font-mono text-[10px] font-bold text-sd-cobalt-text">{e.id}</span>
                  <span className="text-[12.5px] font-semibold text-sd-ink">{e.name}</span>
                  <span className="ml-auto font-mono text-[10.5px] tabular-nums text-sd-sec-dim">{fmtTs(e.ts)}</span>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{e.details}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------- attack timeline (merged with analyst timeline) ----------

export function TimelineTab({ a }: { a: AlertView }) {
  const attack = a.evidence?.attackTimeline ?? []
  const analyst = a.timeline
  const classified = Boolean(a.classification)
  return (
    <div className="space-y-4">
      {attack.length ? (
        <div>
          <SectionTitle icon={<Clock className="h-3 w-3" />}>{classified ? 'Attack timeline (reconstructed from telemetry)' : 'Event timeline (observed telemetry)'}</SectionTitle>
          <div className="mt-1.5 space-y-1.5 border-l border-sd-line pl-3">
            {[...attack].sort((x, y) => x.ts.localeCompare(y.ts)).map((t, i) => {
              const actorLabel = !classified && (t.actor === 'attacker' || t.actor === 'insider') ? 'observed actor' : t.actor
              const dotTone = !classified
                ? (t.actor === 'user' ? 'bg-sd-cobalt-text' : 'bg-sd-sec-mid')
                : (t.actor === 'attacker' ? 'bg-sd-sevcrit-btn-soft' : t.actor === 'insider' ? 'bg-sd-orange-btn' : t.actor === 'user' ? 'bg-sd-cobalt-text' : 'bg-sd-sec-mid')
              const textTone = !classified
                ? 'text-sd-sec'
                : (t.actor === 'attacker' ? 'text-sd-sevcrit' : t.actor === 'insider' ? 'text-sd-orange-btn' : 'text-sd-sec')
              return (
                <div key={i} className="relative text-[11px] leading-snug">
                  <span className={cn('absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full', dotTone)} />
                  <span className="font-mono text-[9px] text-sd-sec-dim">{fmtTs(t.ts)}</span>{' '}
                  <span className={cn('font-semibold', textTone)}>{actorLabel}</span>
                  <span className="text-sd-sec-strong"> — {t.event}</span>
                  {t.details ? <div className="text-sd-sec-dim">{t.details}</div> : null}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
      <div>
        <SectionTitle>Investigation & analyst timeline</SectionTitle>
        <div className="mt-1.5 space-y-1 border-l border-sd-line pl-3">
          {analyst.map((t, i) => (
            <div key={i} className="relative text-[11px] leading-snug">
              <span className="absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full bg-sd-sevhigh/70" />
              <span className="font-mono text-[9px] text-sd-sec-dim">{fmtTs(t.at)}</span>{' '}
              <span className="text-sd-sec-dim">{t.by}:</span> <span className="text-sd-sec">{t.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- email evidence ----------

export function EmailTab({ e }: { e: EmailMeta }) {
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Mail className="h-3 w-3" />}>Email metadata</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        <Cell k="From" v={e.from} />
        {e.replyTo ? <Cell k="Reply-To" v={e.replyTo} tone="text-sd-sevcrit" /> : null}
        <Cell k="Message-ID" v={e.messageId} />
        <Cell k="Delivery" v={e.deliveryStatus} tone="text-sd-sevhigh" mono={false} />
      </div>
      <div>
        <SectionTitle>Subject</SectionTitle>
        <div className="mt-1 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2 text-xs font-semibold text-sd-ink-2">{e.subject}</div>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-3">
        <div className="rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-sd-sec-dim">SPF</div>
          <div className="mt-0.5 text-xs"><VerdictPill v={e.spf} /></div>
        </div>
        <div className="rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-sd-sec-dim">DKIM</div>
          <div className="mt-0.5 text-xs"><VerdictPill v={e.dkim} /></div>
        </div>
        <div className="rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-sd-sec-dim">DMARC</div>
          <div className="mt-0.5 text-xs"><VerdictPill v={e.dmarc} /></div>
        </div>
      </div>
      <div>
        <SectionTitle>Recipients ({e.recipients.length})</SectionTitle>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {e.recipients.map((r) => (
            <span key={r} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-strong">{r}</span>
          ))}
          {e.cc?.map((r) => (
            <span key={r} className="rounded border border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/10 px-1.5 py-0.5 font-mono text-[10px] text-sd-sevhigh">CC {r}</span>
          ))}
        </div>
      </div>
      {e.attachments.length ? (
        <div>
          <SectionTitle icon={<FileWarning className="h-3 w-3" />}>Attachments ({e.attachments.length})</SectionTitle>
          <div className="mt-1.5 space-y-1.5">
            {e.attachments.map((at, i) => (
              <div key={i} className="rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-sd-ink-2">{at.name}</span>
                  <span className="text-[10px] text-sd-sec-mid">{at.type} · {at.size}</span>
                  <span className="ml-auto"><VerdictPill v={at.sandboxVerdict} /></span>
                </div>
                <div className="mt-1 break-all font-mono text-[10px] text-sd-sec-mid">sha256: {at.sha256}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {e.urls.length ? (
        <div>
          <SectionTitle icon={<ExternalLink className="h-3 w-3" />}>URLs ({e.urls.length})</SectionTitle>
          <div className="mt-1.5 space-y-1.5">
            {e.urls.map((u, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2">
                <span className="break-all font-mono text-[11px] text-sd-sec-strong">{u.url}</span>
                <span className="ml-auto"><VerdictPill v={u.verdict} /></span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------- identity evidence ----------

function AuthRow({ x }: { x: AuthEntry }) {
  return (
    <div className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
      <div className="flex flex-wrap items-center gap-2">
        {x.result === 'success'
          ? <CircleCheck className="h-3 w-3 text-sd-mint" />
          : <CircleX className="h-3 w-3 text-sd-sevcrit" />}
        <span className="font-mono font-semibold text-sd-ink-2">{x.user}</span>
        <span className="text-sd-sec-mid">{x.method}</span>
        <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{fmtTs(x.ts)}</span>
      </div>
      <div className="mt-0.5 text-sd-sec-mid">{x.src} · {x.geo ?? '—'}</div>
      {x.note ? <div className="mt-0.5 text-sd-sec-dim">{x.note}</div> : null}
    </div>
  )
}

function SessionRow({ x }: { x: SessionEntry }) {
  return (
    <div className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
      <div className="flex flex-wrap items-center gap-2">
        <KeyRound className="h-3 w-3 text-sd-sec-mid" />
        <span className="font-mono font-semibold text-sd-ink-2">{x.id}</span>
        <span className={cn(
          'rounded border px-1 text-[9px] font-bold uppercase',
          x.status === 'active' ? 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit' : 'border-sd-line-soft bg-sd-line text-sd-sec',
        )}>{x.status}</span>
        <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">since {fmtTs(x.startedAt)}</span>
      </div>
      <div className="mt-0.5 text-sd-sec-mid">{x.src} · {x.geo} · {x.device}</div>
      <div className="text-sd-sec-dim">trust: {x.trust}</div>
    </div>
  )
}

export function IdentityTab({ e }: { e: IdentityMeta }) {
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Fingerprint className="h-3 w-3" />}>Account context</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Cell k="Account type" v={e.accountType} mono={false} />
        <Cell k="Privilege level" v={e.privilegeLevel} mono={false} />
        <Cell k="MFA method" v={e.mfa.method} mono={false} />
        <Cell k="MFA registered" v={e.mfa.registered ? fmtTs(e.mfa.registered) : '—'} />
        {e.passwordChangedAt ? <Cell k="Password changed" v={fmtTs(e.passwordChangedAt)} /> : null}
        {e.mfaChangedAt ? <Cell k="MFA changed" v={fmtTs(e.mfaChangedAt)} /> : null}
      </div>

      <div>
        <SectionTitle icon={<Smartphone className="h-3 w-3" />}>MFA events ({e.mfa.events.length})</SectionTitle>
        <div className="mt-1.5 space-y-1">
          {e.mfa.events.map((m, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
              <span className={cn('font-semibold', m.result.includes('DENIED') ? 'text-sd-mint' : m.result.includes('APPROVED') || m.result.includes('satisfied') ? 'text-sd-sevcrit' : 'text-sd-sevhigh')}>{m.result}</span>
              <span className="text-sd-sec-mid">{m.method}</span>
              <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{fmtTs(m.ts)}</span>
              {m.note ? <div className="w-full text-sd-sec-dim">{m.note}</div> : null}
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionTitle>Active sessions ({e.sessions.length})</SectionTitle>
        <div className="mt-1.5 space-y-1">{e.sessions.map((s, i) => <SessionRow key={i} x={s} />)}</div>
      </div>

      <div>
        <SectionTitle icon={<Clock className="h-3 w-3" />}>Authentication history (30-day sample)</SectionTitle>
        <div className="mt-1.5 space-y-1">{e.authHistory.map((x, i) => <AuthRow key={i} x={x} />)}</div>
      </div>

      <div>
        <SectionTitle icon={<AlertTriangle className="h-3 w-3" />}>Risk signals</SectionTitle>
        <ul className="mt-1.5 space-y-1">
          {e.riskSignals.map((r, i) => (
            <li key={i} className="flex gap-1.5 rounded border border-sd-sevcrit-btn-soft/20 bg-sd-sevcrit-btn-soft/5 px-2.5 py-1.5 text-[11px] text-sd-sec-strong">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-sd-sevcrit" />{r}
            </li>
          ))}
        </ul>
      </div>

      {e.oauthGrants?.length ? (
        <div>
          <SectionTitle icon={<ShieldAlert className="h-3 w-3" />}>OAuth grants</SectionTitle>
          <div className="mt-1.5 space-y-1">
            {e.oauthGrants.map((g, i) => (
              <div key={i} className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sd-ink-2">{g.app}</span>
                  <span className="ml-auto"><VerdictPill v={g.verdict} /></span>
                </div>
                <div className="text-sd-sec-mid">scope: {g.scope} · granted {fmtTs(g.grantedAt)}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {e.privilegedActivity?.length ? (
        <div>
          <SectionTitle icon={<KeyRound className="h-3 w-3" />}>Privileged activity in session</SectionTitle>
          <ul className="mt-1.5 space-y-1">
            {e.privilegedActivity.map((p, i) => (
              <li key={i} className="rounded border border-sd-orange-btn/20 bg-sd-orange-btn/5 px-2.5 py-1.5 text-[11px] text-sd-sec-strong">{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

// ---------- endpoint evidence ----------

export function EndpointTab({ e, classified = false }: { e: EndpointMeta; classified?: boolean }) {
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Server className="h-3 w-3" />}>Device context</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Cell k="Device ID" v={e.deviceId} />
        <Cell k="OS" v={e.os} mono={false} />
        <Cell k="EDR agent" v={e.agentVersion} />
        <Cell k="Logged-in user" v={e.loggedInUser} />
        {e.sandboxVerdict ? (
          classified
            ? <Cell k="Sandbox verdict" v={e.sandboxVerdict} tone="text-sd-sevcrit" mono={false} />
            : <Cell k="Sandbox status" v="Pending analyst review" tone="text-sd-sec" mono={false} />
        ) : null}
      </div>

      <div>
        <SectionTitle icon={<GitBranch className="h-3 w-3" />}>Process tree</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          {e.processTree.map((p, i) => (
            <div key={i} className={cn('rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2', i > 0 && 'ml-4')}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] text-sd-sec-dim">PID {p.pid}</span>
                <span className="font-mono text-xs font-bold text-sd-sevhigh">{p.name}</span>
                {p.user ? <span className="rounded border border-sd-line-soft bg-sd-line/70 px-1 text-[9px] text-sd-sec">{p.user}</span> : null}
                {p.parent ? <span className="font-mono text-[9px] text-sd-sec-dim">← parent {p.parent}</span> : null}
              </div>
              <div className="mt-1 break-all font-mono text-[10px] leading-relaxed text-sd-sec">{p.cmd}</div>
              {p.note ? <div className="mt-0.5 text-[10px] text-sd-sec-mid">{p.note}</div> : null}
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionTitle icon={<FileWarning className="h-3 w-3" />}>Files</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          {e.files.map((f, i) => (
            <div key={i} className="rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2">
              <div className="break-all font-mono text-[11px] text-sd-sec-strong">{f.path}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {classified ? (
                  <VerdictPill v={f.verdict} />
                ) : (
                  <span className="inline-flex items-center rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-[10px] font-medium text-sd-sec">
                    {/unclassified/i.test(f.verdict) ? f.verdict : 'artifact recorded — verify hash & signer'}
                  </span>
                )}
                <span className="text-[10px] text-sd-sec-mid">{f.action}</span>
              </div>
              <div className="mt-1 break-all font-mono text-[9px] text-sd-sec-dim">sha256: {f.sha256}</div>
            </div>
          ))}
        </div>
      </div>

      {e.registry?.length ? (
        <div>
          <SectionTitle icon={<FolderOpen className="h-3 w-3" />}>Registry artifacts</SectionTitle>
          <div className="mt-1.5 space-y-1.5">
            {e.registry.map((r, i) => (
              <div key={i} className="rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2">
                <div className="break-all font-mono text-[11px] text-sd-sec-strong">{r.key}</div>
                <div className="break-all font-mono text-[10px] text-sd-sec-mid">= {r.value}</div>
                <div className="mt-1"><VerdictPill v={r.verdict} /></div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {e.persistence?.length ? (
        <div>
          <SectionTitle icon={<ShieldAlert className="h-3 w-3" />}>Persistence mechanisms</SectionTitle>
          <ul className="mt-1.5 space-y-1">
            {e.persistence.map((p, i) => (
              <li key={i} className="rounded border border-sd-sevcrit-btn-soft/20 bg-sd-sevcrit-btn-soft/5 px-2.5 py-1.5 font-mono text-[11px] text-sd-sec-strong">{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

// ---------- network evidence ----------

export function NetworkTab({ e }: { e: NetworkMeta }) {
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Network className="h-3 w-3" />}>Network connections ({e.connections.length})</SectionTitle>
      <div className="overflow-x-auto rounded-md border border-sd-line">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-sd-line bg-sd-surface text-left text-[9px] uppercase tracking-wider text-sd-sec-dim">
              <th className="px-2.5 py-1.5">Time (UTC)</th>
              <th className="px-2.5 py-1.5">Proto</th>
              <th className="px-2.5 py-1.5">Source</th>
              <th className="px-2.5 py-1.5">Destination</th>
              <th className="px-2.5 py-1.5">Info</th>
              <th className="px-2.5 py-1.5">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {e.connections.map((c: ConnectionEntry, i) => (
              <tr key={i} className="border-b border-sd-line/60 bg-sd-surface/40">
                <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-sd-sec-mid">{fmtTs(c.ts)}</td>
                <td className="px-2.5 py-1.5 font-mono text-sd-sec-strong">{c.proto}</td>
                <td className="px-2.5 py-1.5 font-mono text-sd-orange-ink">{c.src}</td>
                <td className="px-2.5 py-1.5 font-mono text-sd-sec-strong">{c.dst}:{c.dstPort}</td>
                <td className="px-2.5 py-1.5 text-sd-sec">{c.info}</td>
                <td className="px-2.5 py-1.5">{c.verdict ? <VerdictPill v={c.verdict} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {e.dns?.length ? (
        <div>
          <SectionTitle icon={<Globe className="h-3 w-3" />}>DNS queries</SectionTitle>
          <div className="mt-1.5 space-y-1">
            {e.dns.map((q, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
                <span className="font-mono text-sd-sec-strong">{q.query}</span>
                <span className="rounded border border-sd-line-soft px-1 text-[9px] text-sd-sec-mid">{q.qtype}</span>
                <span className="font-mono text-sd-sec-mid">→ {q.answer}</span>
                {q.verdict ? <span className="ml-auto"><VerdictPill v={q.verdict} /></span> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {e.ja3 ? <Cell k="JA3 fingerprint" v={e.ja3} tone="text-sd-cobalt-fixed-text" /> : null}
        {e.userAgent ? <Cell k="User agent" v={e.userAgent} /> : null}
        {e.bytesIn != null ? <Cell k="Bytes in" v={`${(e.bytesIn / 1024).toFixed(0)} KB`} /> : null}
        {e.bytesOut != null ? <Cell k="Bytes out" v={`${(e.bytesOut / 1024).toFixed(0)} KB`} /> : null}
        {e.beacon ? <Cell k="Beacon interval" v={`${e.beacon.intervalSec}s ±${e.beacon.jitterPct}% (${e.beacon.count} obs)`} tone="text-sd-sevcrit" /> : null}
      </div>
    </div>
  )
}

// ---------- cloud evidence ----------

export function CloudTab({ e }: { e: CloudMeta }) {
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Globe className="h-3 w-3" />}>Cloud context</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        <Cell k="Provider" v={e.provider} mono={false} />
        <Cell k="Identity / account" v={e.account} />
      </div>
      <div>
        <SectionTitle>API calls ({e.apiCalls.length})</SectionTitle>
        <div className="mt-1.5 space-y-1">
          {e.apiCalls.map((c, i) => (
            <div key={i} className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-sd-cobalt-fixed-text">{c.call}</span>
                <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{fmtTs(c.ts)}</span>
              </div>
              <div className="mt-0.5 text-sd-sec-mid">{c.resource}</div>
              <div className="mt-1"><VerdictPill v={c.verdict} /></div>
            </div>
          ))}
        </div>
      </div>
      {e.resources?.length ? (
        <div>
          <SectionTitle>Reachable resources</SectionTitle>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {e.resources.map((r) => (
              <span key={r} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-strong">{r}</span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------- threat intel ----------

export function IntelTab({ a }: { a: AlertView }) {
  const en = a.enrichment
  const classified = Boolean(a.classification)
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Globe className="h-3 w-3" />}>Threat intelligence enrichment</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Cell k="GeoIP (source)" v={en.srcGeo} />
        <Cell k="ASN" v={en.srcASN} />
        <Cell k="Domain age" v={en.whoisAge} />
        <Cell k="Enriched at (UTC)" v={en.enrichedAt ? fmtTs(en.enrichedAt) : '—'} />
        <Cell k="Detection confidence" v={a.detectionConfidence ?? '—'} tone="text-sd-sevhigh" />
        <Cell
          k="IP reputation"
          v={classified ? (en.ipReputation ?? (en.intelHits[0]?.verdict ?? '—')) : (en.intelHits[0]?.source ? `check ${en.intelHits[0].source}` : 'review feed hits')}
          mono={false}
          tone={classified ? (/clean|no hits/i.test(en.intelHits[0]?.verdict ?? '') ? 'text-sd-mint-text' : 'text-sd-sevcrit') : 'text-sd-sec'}
        />
        {classified && en.domainReputation ? <Cell k="Domain reputation" v={en.domainReputation} mono={false} /> : null}
        {classified && en.fileHashReputation ? <Cell k="Hash reputation" v={en.fileHashReputation} mono={false} /> : null}
        {en.intelProvider ? <Cell k="Primary TI provider" v={en.intelProvider} mono={false} /> : null}
      </div>
      <div className="space-y-1">
        {en.intelHits.map((h, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
            <ShieldCheck className="h-3 w-3 text-sd-sec-mid" />
            <span className="font-semibold text-sd-sec-strong">{h.source}</span>
            {classified ? (
              <VerdictPill v={h.verdict} />
            ) : (
              <span className="inline-flex items-center rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-[10px] font-medium text-sd-sec">
                {h.verdict}
              </span>
            )}
            <span className="text-sd-sec-dim">confidence: {h.confidence}</span>
          </div>
        ))}
      </div>
      <p className="rounded border border-sd-line bg-sd-surface/60 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec-dim">
        Note: telemetry uses RFC 5737 documentation ranges and a simulated TI feed — verdicts are synthetic and must not be attributed to real-world infrastructure.
      </p>
    </div>
  )
}

// ---------- corporate context (v77) ----------

/** The company records a real analyst pivots through: HR status, change
 *  tickets, the CMDB asset record, prior activity on the same entities.
 *  Depth is level-gated:
 *    L1 — asset criticality + HR basics (is this person who/where we expect?)
 *    L2 — + change tickets + prior activity (the authorization pivots)
 *    L3 — + peer baseline + full CMDB notes (program-level context)      */
export function CorpContextTab({ a, level = 'L2' }: { a: AlertView; level?: 'L1' | 'L2' | 'L3' }) {
  const c = a.evidence?.corp as CorpContext | undefined
  if (!c) return <EmptyState title="No corporate context on this alert" />
  const full = level === 'L3'
  const showTickets = level !== 'L1'
  const tierTone = c.asset.criticality === 'Tier-0'
    ? 'text-sd-sevcrit'
    : c.asset.criticality === 'Tier-1' ? 'text-sd-orange-ink' : 'text-sd-sec-strong'

  return (
    <div className="space-y-4">
      {/* asset record */}
      <div>
        <SectionTitle icon={<Server className="h-3 w-3" />}>Asset record (CMDB)</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Asset" v={c.asset.name} tone="text-sd-sevhigh" />
          <Cell k="Criticality" v={c.asset.criticality} mono={false} tone={tierTone} />
          <Cell k="Data classification" v={c.asset.dataClassification} mono={false} />
          <Cell k="Environment" v={c.asset.environment} mono={false} />
          <Cell k="Business owner" v={c.asset.businessOwner} mono={false} />
          <Cell k="IT owner" v={c.asset.itOwner} mono={false} />
          <Cell k="Exposure" v={c.asset.exposure} mono={false} />
          <Cell k="Patch state" v={c.asset.patchedWithin} mono={false} />
        </div>
        {full ? (
          <ul className="mt-1.5 space-y-1">
            {c.asset.notes.map((n, i) => (
              <li key={i} className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px] text-sd-sec">{n}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* HR record */}
      <div>
        <SectionTitle icon={<Briefcase className="h-3 w-3" />}>Employee record (HR)</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Employee" v={c.hr.employee} mono={false} tone="text-sd-sevhigh" />
          <Cell k="Title" v={c.hr.title} mono={false} />
          <Cell k="Department" v={c.hr.department} mono={false} />
          <Cell k="Manager" v={c.hr.manager} mono={false} />
          <Cell k="Site" v={c.hr.site} mono={false} />
          <Cell k="Status" v={c.hr.status} mono={false} tone={/approved|on site|remote/.test(c.hr.status) && !/no travel/.test(c.hr.travelNote ?? '') ? undefined : 'text-sd-sevhigh'} />
          <Cell k="Hired" v={c.hr.hireDate} />
        </div>
        {c.hr.travelNote ? (
          <div className={cn(
            'mt-1.5 rounded border px-2.5 py-1.5 text-[11px] leading-snug',
            /NO approved travel/i.test(c.hr.travelNote)
              ? 'border-sd-sevcrit-btn-soft/25 bg-sd-sevcrit-btn-soft/5 text-sd-sevcrit-soft/90'
              : 'border-sd-mint/25 bg-sd-mint/5 text-sd-mint-text/90',
          )}>
            <span className="font-semibold">Travel: </span>{c.hr.travelNote}
          </div>
        ) : null}
        {c.hr.flags.length ? (
          <ul className="mt-1.5 space-y-1">
            {c.hr.flags.map((f, i) => (
              <li key={i} className="flex gap-1.5 rounded border border-sd-sevhigh-btn-yellow/20 bg-sd-sevhigh-btn-yellow/5 px-2.5 py-1.5 text-[11px] text-sd-sec-strong">
                <Lock className="mt-0.5 h-3 w-3 shrink-0 text-sd-sevhigh" />{f}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-dim">HR data is privacy-gated: use it to verify authorization, never quote it in alert notes — reference the ticket instead.</p>
      </div>

      {/* change tickets — L2+ */}
      {showTickets ? (
        <div>
          <SectionTitle icon={<TicketCheck className="h-3 w-3" />}>Change tickets touching this asset/user ({c.changes.length})</SectionTitle>
          {c.changes.length ? (
            <div className="mt-1.5 space-y-1.5">
              {c.changes.map((t) => (
                // v215 (A6): the ticket renders with its OWN text only —
                // no covers boolean, no pre-chewed verdict chip. Whether the
                // window/scope covers THIS event is exactly the analyst's
                // job (the discriminating check, not a served answer).
                <div key={t.id} className="rounded-md border border-sd-line-soft/60 bg-sd-surface/60 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-sd-ink-2">{t.id}</span>
                    <span className="text-[11px] text-sd-sec-strong">{t.title}</span>
                    <span className="ml-auto rounded border border-sd-sec-dim/50 px-1.5 py-px font-mono text-[9px] font-bold text-sd-sec">
                      VERIFY AGAINST THIS EVENT
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-sd-sec-mid">window: {t.window} · requested by {t.requester} · approved: {t.approver}</div>
                  <div className="mt-1 text-[11px] leading-snug text-sd-sec">{t.note}</div>
                  <div className="mt-1 text-[9px] leading-snug text-sd-sec-dim">Check the ticket's window × host × scope against THIS alert's timestamp and entities — a lookalike ticket is the classic TP tell.</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1.5 rounded border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 text-[11px] text-sd-sec-mid">
              No change tickets on file for this asset or user — for production systems that is itself an anomaly worth noting.
            </p>
          )}
        </div>
      ) : null}

      {/* prior activity — L2+ */}
      {showTickets ? (
        <div>
          <SectionTitle icon={<History className="h-3 w-3" />}>Prior SOC activity on these entities</SectionTitle>
          <div className="mt-1.5 space-y-1">
            {c.priors.map((p, i) => (
              <div key={i} className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[9px] text-sd-sec-dim">{p.when}</span>
                  <span className="text-sd-sec-strong">{p.what}</span>
                </div>
                <div className="mt-0.5 text-sd-sec-mid">outcome: {p.outcome} · matched on {p.sameEntity}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* peer baseline — L3 */}
      {full && c.peerBaseline ? (
        <div>
          <SectionTitle icon={<Users className="h-3 w-3" />}>Peer baseline — is this normal for the team?</SectionTitle>
          <p className="mt-1.5 rounded border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 text-[11px] leading-snug text-sd-sec">{c.peerBaseline}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------- MITRE ----------

export function MitreTab({ a }: { a: AlertView }) {
  const techniques = a.evidence?.mitre ?? [{
    id: a.mitreId, name: a.mitreName, tactic: a.mitreTactic,
    explanation: `${a.source} rule maps to this technique.`,
  }]
  return (
    <div className="space-y-2">
      <SectionTitle icon={<Crosshair className="h-3 w-3" />}>MITRE ATT&CK mapping ({techniques.length})</SectionTitle>
      {techniques.map((t, i) => (
        <div key={i} className={cn('rounded-md border p-3', i === 0 ? 'border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5' : 'border-sd-line bg-sd-surface/60')}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('font-mono text-xs font-bold', i === 0 ? 'text-sd-sevhigh' : 'text-sd-sec-strong')}>{t.id}</span>
            <span className={cn('text-xs font-semibold', i === 0 ? 'text-sd-sevhigh-text' : 'text-sd-ink-2')}>{t.name}</span>
            {i === 0 ? <span className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1 text-[9px] font-bold uppercase text-sd-sevhigh">primary</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
            <span className="rounded border border-sd-line-soft bg-sd-line/70 px-1.5 py-0.5 text-sd-sec">Tactic: {t.tactic}</span>
            {t.subTechnique ? <span className="rounded border border-sd-line-soft bg-sd-line/70 px-1.5 py-0.5 text-sd-sec">Sub-technique: {t.subTechnique}</span> : null}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-sd-sec">{t.explanation}</p>
        </div>
      ))}
    </div>
  )
}

// ---------- campaign / correlation ----------

export function RelatedTab({ a, all, onOpenPeer, onCreateIncident }: {
  a: AlertView
  all: AlertView[]
  onOpenPeer: (id: string) => void
  onCreateIncident: () => void
}) {
  const peers = all.filter((x) => x.chainId && x.chainId === a.chainId)
  const solo = peers.length <= 1
  const corr = a.evidence?.correlation ?? []
  const firstSeen = peers.length ? peers.reduce((m, p) => (p.createdAt < m ? p.createdAt : m), peers[0].createdAt) : a.createdAt
  const lastSeen = peers.length ? peers.reduce((m, p) => (p.createdAt > m ? p.createdAt : m), peers[0].createdAt) : a.createdAt
  const assets = new Set<string>([a.hostname])
  const users = new Set<string>([a.username])
  for (const p of peers) { assets.add(p.hostname); if (p.username) users.add(p.username) }

  if (solo) {
    return <EmptyState icon={<Link2 className="h-8 w-8" />} title="No correlated alerts" hint="No shared indicators with other open alerts right now. The correlation engine groups only on campaign evidence — a shared generic indicator alone is never enough." />
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/5 p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-sd-cobalt-fixed-text">
          <Link2 className="h-3.5 w-3.5" /> Campaign — {a.chainLabel}
          <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[10px]">{a.chainId}</span>
          <Button size="sm" variant="outline" className="ml-auto h-7 border-sd-cobalt/40 bg-transparent text-[11px] text-sd-cobalt-fixed-text hover:bg-sd-cobalt/10" onClick={onCreateIncident}>
            Open as single incident
          </Button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Alerts in campaign" v={peers.length} tone="text-sd-cobalt-fixed-text" />
          <Cell k="First observed" v={fmtTs(firstSeen)} />
          <Cell k="Last observed" v={fmtTs(lastSeen)} />
          <Cell k="Affected assets / users" v={`${assets.size} / ${users.size}`} />
        </div>
      </div>

      <div>
        <SectionTitle>Campaign alerts (click to investigate without losing this one)</SectionTitle>
        <div className="mt-1.5 space-y-1">
          {[...peers].sort((x, y) => x.createdAt.localeCompare(y.createdAt)).map((p) => (
            <button
              key={p.id}
              onClick={() => onOpenPeer(p.id)}
              className={cn(
                'flex w-full flex-wrap items-center gap-2 rounded border px-2.5 py-1.5 text-left text-[11px] transition-colors',
                p.id === a.id ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10' : 'border-sd-line bg-sd-surface/50 hover:border-sd-cobalt/40 hover:bg-sd-cobalt/5',
              )}
            >
              <span className="font-mono text-[10px] text-sd-sec-mid">{p.id}</span>
              <span className="truncate text-sd-sec-strong">{p.title}</span>
              <span className="ml-auto flex items-center gap-1.5">
                <SeverityBadge s={p.severity} />
                <StatusBadge s={p.status} />
              </span>
            </button>
          ))}
        </div>
      </div>

      {corr.length ? (
        <div>
          <SectionTitle icon={<Scale className="h-3 w-3" />}>Why these alerts are correlated</SectionTitle>
          <div className="mt-1.5 space-y-1">
            {corr.map((c, i) => (
              <div key={i} className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sd-sec-strong">{c.field}</span>
                  <span className="break-all font-mono text-sd-sec">{c.value}</span>
                  <span className={cn(
                    'ml-auto rounded border px-1 text-[9px] font-bold uppercase',
                    c.confirmed ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-sevhigh-btn-yellow/40 bg-sd-sevhigh-btn-yellow/10 text-sd-sevhigh',
                  )}>{c.confirmed ? 'confirmed' : 'suspected'}</span>
                </div>
                <div className="mt-0.5 text-sd-sec-dim">{c.note}</div>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-sd-sec-dim">
            Correlation discipline: a shared IP alone does not prove the same attacker — confirmed links share multiple strong indicators (infrastructure + identity + payload); suspected links rely on timing or single generic indicators.
          </p>
        </div>
      ) : null}
    </div>
  )
}

// ---------- score card ----------

export function ScoreCard({ a }: { a: AlertView }) {
  const s = a.investigationScore
  if (!s) return null
  return (
    <div className="rounded-lg border border-sd-mint/30 bg-sd-mint/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Trophy className="h-4 w-4 text-sd-mint-text" />
        <span className="text-sm font-bold text-sd-mint-text">Investigation score</span>
        <span className="ml-auto font-mono text-xl font-bold text-sd-mint-text">{s.total}<span className="text-xs text-sd-sec-mid">/100</span></span>
      </div>
      <div className="mt-2 space-y-1">
        {s.lines.map((l, i) => (
          <div key={i} className="text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-sd-sec-strong">{l.label}</span>
              <span className="ml-auto font-mono text-sd-sec-mid">{l.got}/{l.max}</span>
            </div>
            <div className="mt-0.5 h-1 overflow-hidden rounded bg-sd-line">
              <div
                className={cn('h-full rounded', l.got / l.max >= 0.75 ? 'bg-sd-mint' : l.got / l.max >= 0.4 ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit')}
                style={{ width: `${l.max ? Math.round((l.got / l.max) * 100) : 0}%` }}
              />
            </div>
            <div className="mt-0.5 text-[10px] text-sd-sec-dim">{l.note}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- checklist ----------

export function ChecklistPanel({ a, onToggle }: { a: AlertView; onToggle: (item: string) => void }) {
  const items = a.evidence?.checklist ?? []
  if (!items.length) return null
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Evidence checklist</div>
        <span className="font-mono text-[10px] text-sd-sec-mid">{a.checklistDone.length}/{items.length}</span>
      </div>
      <div className="space-y-1">
        {items.map((item) => {
          const done = a.checklistDone.includes(item)
          return (
            <label
              key={item}
              className={cn(
                'flex cursor-pointer items-start gap-2 rounded border px-2 py-1.5 text-[11px] leading-snug transition-colors',
                done ? 'border-sd-mint/30 bg-sd-mint/5 text-sd-mint-text dark:text-sd-mint-text' : 'border-sd-line bg-sd-surface/50 text-sd-sec hover:border-sd-sec-dim',
              )}
            >
              <Checkbox
                checked={done}
                onCheckedChange={() => onToggle(item)}
                className="mt-0.5 data-[state=checked]:border-sd-mint data-[state=checked]:bg-sd-mint"
              />
              <span className={done ? 'line-through opacity-80' : ''}>{item}</span>
            </label>
          )
        })}
      </div>
    </div>
  )
}

// ---------- v12: Sentinel-style entity pivot ----------

const ENTITY_ICON: Record<string, React.ReactNode> = {
  account: <Fingerprint className="h-3 w-3" />,
  host: <Server className="h-3 w-3" />,
  ip: <Globe className="h-3 w-3" />,
  domain: <Globe className="h-3 w-3" />,
  file: <FileWarning className="h-3 w-3" />,
  process: <Crosshair className="h-3 w-3" />,
  mailbox: <Mail className="h-3 w-3" />,
  'cloud-account': <Cloud className="h-3 w-3" />,
  container: <Layers className="h-3 w-3" />,
}
const ENTITY_COLOR: Record<string, string> = {
  account: 'text-sd-cobalt-fixed-text', host: 'text-sd-sevhigh', ip: 'text-sd-orange-ink',
  domain: 'text-sd-sevcrit', file: 'text-sd-cobalt-fixed-text', process: 'text-sd-cobalt-fixed-text',
  mailbox: 'text-sd-mint-text', 'cloud-account': 'text-sd-mint-text', container: 'text-sd-sec-strong',
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function matchesIp(text: string, ip: string): boolean {
  if (!ip) return false
  const boundary = ip.includes(':') ? '[^0-9a-fA-F:]' : '[^0-9.]'
  return new RegExp(`(^|${boundary})${escapeRegExp(ip)}($|${boundary})`, 'i').test(text)
}

function matchesDomain(text: string, domain: string): boolean {
  if (!domain) return false
  return new RegExp(`(^|[^a-zA-Z0-9-])${escapeRegExp(domain)}($|[^a-zA-Z0-9.-])`, 'i').test(text)
}

function matchesToken(text: string, token: string): boolean {
  if (!token) return false
  return new RegExp(`(^|[^a-zA-Z0-9._-])${escapeRegExp(token)}($|[^a-zA-Z0-9._-])`, 'i').test(text)
}

function entityMatches(a: AlertView, type: string, value: string): boolean {
  const v = value.toLowerCase()
  if (!v) return false
  if ((a.entities ?? []).some((e) => e.type === type && e.value.toLowerCase() === v)) return true
  const raw = a.rawLog ?? ''
  if (type === 'account') return a.username.toLowerCase() === v || (a.relatedUsers ?? []).some((u) => u.toLowerCase() === v)
  if (type === 'host') return a.hostname.toLowerCase() === v || (a.relatedAssets ?? []).some((x) => x.toLowerCase() === v)
  if (type === 'ip') {
    if (a.srcIP === value || a.dstIP === value) return true
    return matchesIp(raw, value)
  }
  if (type === 'domain') return matchesDomain(raw, value)
  if (type === 'file' || type === 'process') return matchesToken(raw, value)
  return matchesToken(raw, value)
}

export function EntitiesTab({ a, all, onPivot }: { a: AlertView; all: AlertView[]; onPivot: (value: string) => void }) {
  const fallback: AlertEntity[] = []
  if (!a.entities?.length) {
    if (a.username) fallback.push({ type: 'account', value: a.username, role: 'primary account' })
    if (a.hostname) fallback.push({ type: 'host', value: a.hostname, role: 'primary asset' })
    if (a.srcIP) fallback.push({ type: 'ip', value: a.srcIP, role: 'source' })
    if (a.dstIP) fallback.push({ type: 'ip', value: a.dstIP, role: 'target' })
  }
  const entities = a.entities?.length ? a.entities : fallback
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Fingerprint className="h-3 w-3" />}>
        Entities ({entities.length}) — click a value to pivot the queue onto it
      </SectionTitle>
      <div className="space-y-1.5">
        {entities.map((e, i) => {
          const related = all.filter((x) => x.id !== a.id && entityMatches(x, e.type, e.value)).length
          return (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
              <span className={cn('shrink-0', ENTITY_COLOR[e.type] ?? 'text-sd-sec')}>{ENTITY_ICON[e.type] ?? <Layers className="h-3 w-3" />}</span>
              <span className="rounded border border-sd-line-soft/70 bg-sd-line/60 px-1 text-[9px] font-bold uppercase tracking-wide text-sd-sec-mid">{e.type}</span>
              <button
                onClick={() => onPivot(e.value)}
                className="break-all font-mono text-[11px] font-semibold text-sd-ink-2 underline-offset-2 hover:text-sd-sevhigh hover:underline"
                title="Pivot: filter the alert queue on this entity"
              >{e.value}</button>
              {e.role ? <span className="text-[10px] text-sd-sec-dim">{e.role}</span> : null}
              {e.detail ? <span className="break-all font-mono text-[9px] text-sd-sec-dim">{e.detail}</span> : null}
              <span className="ml-auto shrink-0">
                {related > 0 ? (
                  <button
                    onClick={() => onPivot(e.value)}
                    className="rounded border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-sevhigh hover:bg-sd-sevhigh-btn/20"
                  >pivoted in {related} other alert{related > 1 ? 's' : ''}</button>
                ) : (
                  <span className="rounded border border-sd-line px-1.5 py-0.5 text-[9px] text-sd-sec-dim">only in this alert</span>
                )}
              </span>
            </div>
          )
        })}
      </div>
      <p className="rounded border border-sd-line bg-sd-surface/60 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec-dim">
        Entity-centric investigation (the Sentinel/Defender model): you do not investigate alerts one by one — you pick the strongest entity
        (external IP, file hash, account) and pivot it across every telemetry source. The count badge tells you instantly whether the story is bigger than this one alert.
      </p>
    </div>
  )
}

// ---------- v12: SIEM hunt queries (SPL / KQL) ----------

const ENGINE_BADGE: Record<string, string> = {
  'Splunk SPL': 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
  'Sentinel KQL': 'border-sd-cobalt-deep/40 bg-sd-cobalt-deep/10 text-sd-cobalt-fixed-text',
  'Pivot': 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
}

export function HuntTab({ a }: { a: AlertView }) {
  const { setView, pushNotif } = useSoc(useShallow((s) => ({ setView: s.setView, pushNotif: s.pushNotif })))
  const [copied, setCopied] = useState<string | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const queries = a.huntQueries?.length ? a.huntQueries : huntQueriesFor(a)

  useEffect(() => {
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    }
  }, [])

  async function copy(q: HuntQuery) {
    try {
      await navigator.clipboard.writeText(q.query)
      setCopied(q.label)
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopied(null), 1600)
    } catch { /* clipboard unavailable */ }
  }

  async function runInTerminal(q: HuntQuery) {
    const cmd = q.engine === 'Sentinel KQL'
      ? `kql ${q.query.replace(/\s+/g, ' ').trim()}`
      : q.engine === 'Splunk SPL'
        ? `query ${q.query.replace(/\s+/g, ' ').trim()}`
        : q.query.replace(/\s+/g, ' ').trim()
    let clipboardOk = false
    try {
      await navigator.clipboard.writeText(cmd)
      clipboardOk = true
    } catch { /* clipboard unavailable */ }
    pushNotif(
      'info',
      'Opened SIEM Terminal',
      clipboardOk
        ? `"${q.label}" copied (${q.engine}). Paste (Ctrl/Cmd+V) in the console to run.`
        : `Ready to run "${q.label}" (${q.engine}) — copy the query from Hunt if clipboard is unavailable.`,
    )
    setView('terminal')
  }

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Search className="h-3 w-3" />}>
        SIEM hunt queries ({queries.length}) — real SPL & KQL for this detection
      </SectionTitle>
      <p className="rounded border border-sd-line bg-sd-surface/60 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec-mid">
        These are the exact query patterns you would run in <span className="text-sd-mint">Splunk</span> (Search &amp; Reporting) or{' '}
        <span className="text-sd-cobalt-text">Microsoft Sentinel</span> (Logs / Advanced Hunting) against this alert — with this alert&apos;s real values
        already substituted. Copy them, learn the syntax: &quot;I pivoted on the indicator in Splunk/KQL&quot; is the single most cited skill in SOC interviews.
      </p>
      {queries.map((q, i) => (
        <div key={i} className="overflow-hidden rounded-md border border-sd-line">
          <div className="flex flex-wrap items-center gap-2 border-b border-sd-line bg-sd-surface px-2.5 py-1.5">
            <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide', ENGINE_BADGE[q.engine] ?? 'border-sd-line-soft bg-sd-line text-sd-sec')}>{q.engine}</span>
            <span className="text-[11px] font-semibold text-sd-sec-strong">{q.label}</span>
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void runInTerminal(q)}
                title="Copy query command and open the SIEM Terminal"
                className="inline-flex items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt-wash px-1.5 py-0.5 text-[9px] font-semibold text-sd-cobalt-text hover:border-sd-cobalt"
              >
                <Terminal className="h-2.5 w-2.5" aria-hidden /> Run in SIEM Terminal
              </button>
              <button
                type="button"
                onClick={() => void copy(q)}
                className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh"
              >{copied === q.label ? 'copied ✓' : 'copy'}</button>
            </div>
          </div>
          <pre className="terminal-sd overflow-x-auto whitespace-pre rounded-none border-0 p-3 text-[11px] leading-relaxed">{q.query}</pre>
          <div className="border-t border-sd-line bg-sd-surface2/55 px-3 py-1.5 text-[11px] leading-relaxed text-sd-sec-mid">
            <span className="font-semibold text-sd-ink">What this finds:</span> {q.finds}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------- AI analyst ----------

export function AiAnalystTab({ a, initialLevel }: { a: AlertView; initialLevel?: 'L1' | 'L2' | 'L3' }) {
  const guideMode = useSoc((s) => s.guideMode)
  const [reply, setReply] = useState<string | null>(null)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  // v13: coaching depth follows the analyst level (persisted locally).
  // Training workspace passes initialLevel so the mentor style matches the
  // scenario tier by default (still user-switchable).
  const [level, setLevel] = useState<'L1' | 'L2' | 'L3'>(() => {
    if (initialLevel) return initialLevel
    try {
      const saved = window.localStorage.getItem('soc-ai-level')
      if (saved === 'L1' || saved === 'L2' || saved === 'L3') return saved
    } catch { /* SSR / private mode */ }
    return 'L1'
  })

  function changeLevel(l: 'L1' | 'L2' | 'L3') {
    setLevel(l)
    try { window.localStorage.setItem('soc-ai-level', l) } catch { /* ignore */ }
  }

  async function ask(q?: string) {
    setBusy(true)
    setErr(null)
    try {
      const r = await fetch('/api/soc/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-btd-guide-mode': guideMode || 'guided' },
        body: JSON.stringify({ alertId: a.id, question: q, level }),
      })
      const d = (await r.json()) as { reply?: string; error?: string }
      if (!r.ok || !d.reply) throw new Error(d.error || 'AI assistant unavailable')
      setReply(d.reply)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'AI request failed')
    } finally {
      setBusy(false)
    }
  }

  const LEVEL_LABEL: Record<string, string> = {
    L1: 'L1 — explain how to investigate',
    L2: 'L2 — help me connect the evidence',
    L3: 'L3 — challenge my assumptions',
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2.5 rounded border border-sd-cobalt/25 bg-sd-cobalt/5 px-3 py-2.5">
        <Bot className="mt-0.5 h-4 w-4 shrink-0 text-sd-cobalt-mid" />
        <div className="text-[11px] leading-relaxed text-sd-sec">
          <span className="font-semibold text-sd-cobalt-fixed-text">AI Analyst</span> — your on-shift mentor.
          It walks you through the investigation but never reveals the verdict: the classification
          decision is yours and it is what you are graded on.
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void ask()}
          className="h-8 bg-sd-cobalt-btn px-3 text-[11px] font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
        >
          {busy ? 'Thinking…' : reply ? 'Re-analyze alert' : 'Ask the AI Analyst'}
        </Button>
        {/* v13: coaching depth — the mentor adapts to the analyst level */}
        <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5" role="group" aria-label="AI coaching level">
          {(['L1', 'L2', 'L3'] as const).map((l) => (
            <button
              key={l}
              onClick={() => changeLevel(l)}
              title={LEVEL_LABEL[l]}
              className={cn(
                'rounded px-2 py-1 text-[10px] font-bold transition-colors',
                level === l ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink-2',
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="text-[9px] text-sd-sec-dim">mentor style: {LEVEL_LABEL[level]}</span>
      </div>

      <div className="flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && question.trim() && !busy) void ask(question)
          }}
          placeholder="Ask a follow-up — e.g. how do I confirm the source host is compromised?"
          className="h-8 flex-1 rounded border border-sd-line bg-sd-surface/70 px-2.5 text-[11px] text-sd-sec-strong placeholder:text-sd-sec-dim focus:border-sd-cobalt/50 focus:outline-none"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !question.trim()}
          onClick={() => void ask(question)}
          className="h-8 border-sd-line-soft px-3 text-[11px] hover:border-sd-cobalt/50"
        >
          Send
        </Button>
      </div>

      {err ? (
        <div className="rounded border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5 px-3 py-2 text-[11px] text-sd-sevcrit">{err}</div>
      ) : null}

      {busy ? (
        <div className="space-y-1.5 rounded border border-sd-line bg-sd-surface/50 p-3">
          <div className="h-2 w-2/3 animate-pulse rounded bg-sd-line" />
          <div className="h-2 w-full animate-pulse rounded bg-sd-line" />
          <div className="h-2 w-5/6 animate-pulse rounded bg-sd-line" />
        </div>
      ) : null}

      {reply && !busy ? (
        <div className="whitespace-pre-wrap rounded border border-sd-line bg-sd-surface/50 px-3 py-2.5 text-[11px] leading-relaxed text-sd-sec-strong">
          {reply}
        </div>
      ) : null}
    </div>
  )
}

// ---------- detection engineering bench (L3) ----------

/** L3-only bench: the detection rule under review, what it fired on, the
 *  tuning levers an L3 is expected to justify, and the residual-risk line.
 *  Rendered exclusively by the Training workspace at level L3. */
export function DetectionTab({ a }: { a: AlertView }) {
  const guideMode = useSoc((s) => s.guideMode)
  const guideOff = guideMode === 'solo' || guideMode === 'review' || guideMode === 'off' || guideMode === 'certification'
  const rule = a.detectionRule ?? 'unspecified rule'
  const levers = [
    { k: 'Threshold', d: 'the condition count that must be exceeded before the rule fires — raise only with a verified benign baseline' },
    { k: 'Time window', d: 'how far the rule correlates events — widen for slow attacks, tighten to cut noise bursts' },
    { k: 'Allowlist', d: 'verified benign patterns (owners, schedules, scanner subnets) excluded without touching the malicious precondition' },
    { k: 'Enrichment gate', d: 'require a second signal (intel hit, external dst, process lineage) before firing' },
  ]
  return (
    <div className="space-y-4">
      <SectionTitle icon={<SlidersHorizontal className="h-3 w-3" />}>
        Detection engineering bench — rule under review
      </SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Cell k="Rule" v={rule} tone="text-sd-cobalt-fixed-text" />
        <Cell k="Technique" v={`${a.mitreId} · ${a.mitreTactic}`} />
        <Cell k="Source" v={a.productVendor ? `${a.productVendor} · ${a.source}` : a.source} />
        <Cell k="Risk score" v={`${a.riskScore ?? '—'}/100`} tone="text-sd-sevhigh" />
      </div>

      <div>
        <SectionTitle icon={<AlertTriangle className="h-3 w-3" />}>What it fired on here</SectionTitle>
        <p className="rounded border border-sd-line bg-sd-surface/60 px-2.5 py-2 text-[11px] leading-relaxed text-sd-sec-strong">
          {!guideOff && a.classification ? (a.why ?? a.description) : a.description}
        </p>
      </div>

      <div>
        <SectionTitle icon={<Crosshair className="h-3 w-3" />}>Tuning levers you must justify in the tuning report</SectionTitle>
        <div className="space-y-1.5">
          {levers.map((l) => (
            <div key={l.k} className="rounded-md border border-sd-line bg-sd-surface/50 px-2.5 py-2">
              <div className="text-[11px] font-semibold text-sd-ink-2">{l.k}</div>
              <div className="mt-0.5 text-[10px] leading-relaxed text-sd-sec-mid">{l.d}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded border border-sd-cobalt/25 bg-sd-cobalt/5 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec">
        <span className="font-semibold text-sd-cobalt-fixed-text">Coverage rule:</span> a tuning change must raise precision WITHOUT losing true-positive
        coverage for {a.mitreId}. Disable / threshold-down / window-widen decisions that blind the rule to the real attack pattern grade as coverage loss.
        State the residual risk you accept after tuning — senior reports always carry it.
      </div>
    </div>
  )
}

// ============================================================
// v215 BATCH 1 (A1) — the INVESTIGATION PACKET tab ("Case File").
// Renders the 6-part packet every served alert carries: intake →
// baseline + change-ticket check → 2–3 adjacent-sensor pivots →
// enrichment → evidence tension → tier actions (+ falsification
// condition). Verdict-safe by construction: the packet asks the
// discriminating question, it never answers it.
// ============================================================

export function InvestigationPacketTab({ p, alert: a }: { p: NonNullable<AlertView['packet']>; alert: AlertView }) {
  const seat = (a.levels?.[0] ?? 'L2') as 'L1' | 'L2' | 'L3'
  const tiers: Array<{ k: 'L1' | 'L2' | 'L3'; label: string }> = [
    { k: 'L1', label: 'L1 — verify, classify, escalate cleanly' },
    { k: 'L2', label: 'L2 — correlate, scope, contain proportionally' },
    { k: 'L3', label: 'L3 — chains, eviction, detection gaps' },
  ]
  return (
    <div className="space-y-3">
      {/* 1 · intake */}
      <div>
        <SectionTitle icon={<ClipboardList className="h-3 w-3" />}>1 · Intake — what fired, where</SectionTitle>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 lg:grid-cols-4">
          <Cell k="Rule" v={p.intake.rule} />
          <Cell k="Source" v={`${p.intake.source}`} />
          <Cell k="Product" v={p.intake.product} />
          <Cell k="Event time" v={new Date(p.intake.eventTime).toISOString().replace('T', ' ').slice(0, 19) + 'Z'} />
          <Cell k="Estate" v={p.intake.estate} tone="text-sd-sevhigh" mono={false} />
          <Cell k="Asset role" v={p.intake.assetRole} mono={false} />
          <Cell k="Criticality" v={p.intake.criticality} />
          <Cell k="Zone" v={p.intake.zone} mono={false} />
        </div>
      </div>

      {/* 2 · baseline + change ticket */}
      <div>
        <SectionTitle icon={<History className="h-3 w-3" />}>2 · Baseline & business context — the 30-day normal</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          <div className="rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">Actor / role</div>
            <div className="text-[11px] text-sd-sec-strong">{p.baseline.role}</div>
          </div>
          <div className="rounded-md border border-sd-line bg-sd-surface/60 px-2.5 py-2">
            <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">Normal for this estate (last 30 days)</div>
            <div className="text-[11px] leading-relaxed text-sd-sec-strong">{p.baseline.normal30d}</div>
          </div>
          <div className={cn(
            'rounded-md border px-2.5 py-2',
            p.baseline.changeTicket ? 'border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/5' : 'border-sd-sevcrit-btn-soft/25 bg-sd-sevcrit-btn-soft/5',
          )}>
            <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">Change / IT ticket check{p.baseline.changeTicket ? ` — ${p.baseline.changeTicket} on file` : ''}</div>
            <div className="text-[11px] leading-relaxed text-sd-sec-strong">{p.baseline.changeCheck}</div>
          </div>
        </div>
      </div>

      {/* 3 · evidence pivots */}
      <div>
        <SectionTitle icon={<Link2 className="h-3 w-3" />}>3 · Adjacent-sensor pivots — the correlated record</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          {p.pivots.map((pv, i) => (
            <div key={i} className="rounded-md border border-sd-line bg-sd-surface/50 px-2.5 py-2">
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-sd-line px-1 py-px font-mono text-[9px] font-bold text-sd-cobalt-text">P{i + 1}</span>
                <span className="text-[11px] font-semibold text-sd-ink-2">{pv.sensor}</span>
                <span className="text-[10px] text-sd-sec-mid">— {pv.summary}</span>
              </div>
              <pre className="mt-1 overflow-x-auto rounded bg-sd-base/80 px-2 py-1.5 font-mono text-[10px] leading-relaxed text-sd-sec">{pv.log}</pre>
            </div>
          ))}
        </div>
      </div>

      {/* 4 · enrichment */}
      <div>
        <SectionTitle icon={<Globe className="h-3 w-3" />}>4 · Enrichment</SectionTitle>
        <ul className="mt-1.5 space-y-1">
          {p.enrichment.map((e, i) => (
            <li key={i} className="rounded border border-sd-line bg-sd-surface/50 px-2.5 py-1.5 font-mono text-[10px] text-sd-sec">{e}</li>
          ))}
        </ul>
      </div>

      {/* 5 · evidence tension */}
      <div className="rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-2.5 py-2">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh">
          <Scale className="h-3 w-3" /> 5 · Evidence tension — severity is queue priority, not verdict
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-sd-sec-strong">{p.tension}</p>
      </div>

      {/* 6 · tier actions */}
      <div>
        <SectionTitle icon={<Layers className="h-3 w-3" />}>6 · What this tier does with it</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          {tiers.map((t) => (
            <div key={t.k} className={cn(
              'rounded-md border px-2.5 py-2',
              t.k === seat ? 'border-sd-cobalt/30 bg-sd-cobalt/5' : 'border-sd-line bg-sd-surface/40',
            )}>
              <div className={cn('text-[10px] font-bold', t.k === seat ? 'text-sd-cobalt-text' : 'text-sd-sec-mid')}>{t.label}{t.k === seat ? ' · your seat' : ''}</div>
              <ol className="mt-1 space-y-0.5">
                {p.tierActions[t.k].map((step, i) => (
                  <li key={i} className="text-[10px] leading-snug text-sd-sec"><span className="mr-1 font-mono text-sd-sec-dim">{i + 1}.</span>{step}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>

      {/* falsification condition */}
      <div className="rounded border border-sd-mint/25 bg-sd-mint/5 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec">
        <span className="font-semibold text-sd-mint-text">Falsification:</span> {p.falsification}
      </div>
    </div>
  )
}
