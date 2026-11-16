'use client'

// ============================================================
// SOC Simulator — Alert Triage: context-sensitive evidence tabs
// Each tab renders only when the alert actually carries that
// evidence type (email / identity / endpoint / network / cloud /
// intel / mitre / timeline / related / notes / score).
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import type { AlertView } from '@/lib/soc/store'
import type {
  CloudMeta, EmailMeta, EndpointMeta, IdentityMeta, NetworkMeta,
  ConnectionEntry, AuthEntry, SessionEntry, LogEntry, EventEntry,
  AlertEntity, HuntQuery, CorpContext,
} from '@/lib/soc/shared/ids'
import { huntQueriesFor } from '@/lib/soc/shared/siem'
import { SeverityBadge, StatusBadge, GroundTruthBadge, EmptyState } from './bits'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { TabsList } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import {
  Globe, ShieldAlert, Fingerprint, GitBranch, Clock, FolderOpen, Server,
  KeyRound, Smartphone, ShieldCheck, Link2, AlertTriangle, CircleCheck, CircleX,
  Mail, Network, FileWarning, Trophy, Scale, ExternalLink, Layers, Crosshair, Bot,
  Cloud, Search, ChevronLeft, ChevronRight, SlidersHorizontal,
  Briefcase, TicketCheck, History, Users, Lock,
} from 'lucide-react'

// ---------- primitives ----------

export function Cell({ k, v, tone, mono = true }: { k: string; v?: string | number | null; tone?: string; mono?: boolean }) {
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-600">{k}</div>
      <div className={cn('mt-0.5 truncate text-xs font-semibold', mono && 'font-mono', tone ?? 'text-zinc-200')} title={v != null ? String(v) : undefined}>
        {v == null || v === '' ? '—' : String(v)}
      </div>
    </div>
  )
}

function SectionTitle({ icon, children, tone }: { icon?: React.ReactNode; children: React.ReactNode; tone?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider', tone ?? 'text-zinc-600')}>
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
      bad ? 'border-red-500/30 bg-red-500/10 text-red-300'
        : good ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
        : 'border-yellow-500/30 bg-yellow-500/10 text-yellow-300',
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
        className="flex h-9 w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto bg-zinc-900/80 py-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-700/80 [&::-webkit-scrollbar-track]:bg-transparent"
      >
        {children}
      </TabsList>
      {edges.left ? (
        <button
          type="button" tabIndex={-1} aria-label="Scroll evidence tabs left"
          onClick={() => nudge(-1)}
          className="absolute inset-y-0 left-0 flex w-7 items-center justify-center rounded-l-lg bg-gradient-to-r from-zinc-900 via-zinc-900/80 to-transparent text-zinc-400 hover:text-zinc-100"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {edges.right ? (
        <button
          type="button" tabIndex={-1} aria-label="Scroll evidence tabs right"
          onClick={() => nudge(1)}
          className="absolute inset-y-0 right-0 flex w-7 items-center justify-center rounded-r-lg bg-gradient-to-l from-zinc-900 via-zinc-900/80 to-transparent text-zinc-400 hover:text-zinc-100"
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
  return (
    <div className="space-y-4">
      <div>
        <SectionTitle icon={<FolderOpen className="h-3 w-3" />}>Raw detection logs ({logs.length})</SectionTitle>
        <div className="mt-1.5 space-y-2">
          {logs.map((l, i) => (
            <div key={i} className="overflow-hidden rounded-md border border-zinc-800">
              <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-900 px-2.5 py-1">
                <span className="font-mono text-[10px] font-bold text-yellow-300/90">{l.source}</span>
                <span className="font-mono text-[9px] text-zinc-600">{fmtTs(l.ts)}</span>
              </div>
              <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-all bg-black/60 p-2.5 font-mono text-[11px] leading-relaxed text-yellow-200/90">{l.text}</pre>
            </div>
          ))}
        </div>
      </div>
      {events.length ? (
        <div>
          <SectionTitle icon={<Layers className="h-3 w-3" />}>Related events ({events.length})</SectionTitle>
          <div className="mt-1.5 space-y-1.5">
            {events.map((e, i) => (
              <div key={i} className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-bold text-sky-300">{e.id}</span>
                  <span className="text-xs font-semibold text-zinc-200">{e.name}</span>
                  <span className="ml-auto font-mono text-[9px] text-zinc-600">{fmtTs(e.ts)}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{e.details}</p>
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
  return (
    <div className="space-y-4">
      {attack.length ? (
        <div>
          <SectionTitle icon={<Clock className="h-3 w-3" />}>Attack timeline (reconstructed from telemetry)</SectionTitle>
          <div className="mt-1.5 space-y-1.5 border-l border-zinc-800 pl-3">
            {[...attack].sort((x, y) => x.ts.localeCompare(y.ts)).map((t, i) => (
              <div key={i} className="relative text-[11px] leading-snug">
                <span className={cn('absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full', t.actor === 'attacker' ? 'bg-red-500' : t.actor === 'insider' ? 'bg-orange-400' : t.actor === 'user' ? 'bg-sky-400' : 'bg-zinc-500')} />
                <span className="font-mono text-[9px] text-zinc-600">{fmtTs(t.ts)}</span>{' '}
                <span className={cn('font-semibold', t.actor === 'attacker' ? 'text-red-400' : t.actor === 'insider' ? 'text-orange-400' : 'text-zinc-400')}>{t.actor}</span>
                <span className="text-zinc-300"> — {t.event}</span>
                {t.details ? <div className="text-zinc-600">{t.details}</div> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div>
        <SectionTitle>Investigation & analyst timeline</SectionTitle>
        <div className="mt-1.5 space-y-1 border-l border-zinc-800 pl-3">
          {analyst.map((t, i) => (
            <div key={i} className="relative text-[11px] leading-snug">
              <span className="absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full bg-amber-400/70" />
              <span className="font-mono text-[9px] text-zinc-600">{fmtTs(t.at)}</span>{' '}
              <span className="text-zinc-600">{t.by}:</span> <span className="text-zinc-400">{t.text}</span>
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
        {e.replyTo ? <Cell k="Reply-To" v={e.replyTo} tone="text-red-300" /> : null}
        <Cell k="Message-ID" v={e.messageId} />
        <Cell k="Delivery" v={e.deliveryStatus} tone="text-yellow-300" mono={false} />
      </div>
      <div>
        <SectionTitle>Subject</SectionTitle>
        <div className="mt-1 rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 text-xs font-semibold text-zinc-200">{e.subject}</div>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-3">
        <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-600">SPF</div>
          <div className="mt-0.5 text-xs"><VerdictPill v={e.spf} /></div>
        </div>
        <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-600">DKIM</div>
          <div className="mt-0.5 text-xs"><VerdictPill v={e.dkim} /></div>
        </div>
        <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
          <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-600">DMARC</div>
          <div className="mt-0.5 text-xs"><VerdictPill v={e.dmarc} /></div>
        </div>
      </div>
      <div>
        <SectionTitle>Recipients ({e.recipients.length})</SectionTitle>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {e.recipients.map((r) => (
            <span key={r} className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">{r}</span>
          ))}
          {e.cc?.map((r) => (
            <span key={r} className="rounded border border-yellow-500/30 bg-yellow-500/10 px-1.5 py-0.5 font-mono text-[10px] text-yellow-300">CC {r}</span>
          ))}
        </div>
      </div>
      {e.attachments.length ? (
        <div>
          <SectionTitle icon={<FileWarning className="h-3 w-3" />}>Attachments ({e.attachments.length})</SectionTitle>
          <div className="mt-1.5 space-y-1.5">
            {e.attachments.map((at, i) => (
              <div key={i} className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-zinc-200">{at.name}</span>
                  <span className="text-[10px] text-zinc-500">{at.type} · {at.size}</span>
                  <span className="ml-auto"><VerdictPill v={at.sandboxVerdict} /></span>
                </div>
                <div className="mt-1 break-all font-mono text-[10px] text-zinc-500">sha256: {at.sha256}</div>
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
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
                <span className="break-all font-mono text-[11px] text-zinc-300">{u.url}</span>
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
    <div className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
      <div className="flex flex-wrap items-center gap-2">
        {x.result === 'success'
          ? <CircleCheck className="h-3 w-3 text-emerald-400" />
          : <CircleX className="h-3 w-3 text-red-400" />}
        <span className="font-mono font-semibold text-zinc-200">{x.user}</span>
        <span className="text-zinc-500">{x.method}</span>
        <span className="ml-auto font-mono text-[9px] text-zinc-600">{fmtTs(x.ts)}</span>
      </div>
      <div className="mt-0.5 text-zinc-500">{x.src} · {x.geo ?? '—'}</div>
      {x.note ? <div className="mt-0.5 text-zinc-600">{x.note}</div> : null}
    </div>
  )
}

function SessionRow({ x }: { x: SessionEntry }) {
  return (
    <div className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
      <div className="flex flex-wrap items-center gap-2">
        <KeyRound className="h-3 w-3 text-zinc-500" />
        <span className="font-mono font-semibold text-zinc-200">{x.id}</span>
        <span className={cn(
          'rounded border px-1 text-[9px] font-bold uppercase',
          x.status === 'active' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-zinc-700 bg-zinc-800 text-zinc-400',
        )}>{x.status}</span>
        <span className="ml-auto font-mono text-[9px] text-zinc-600">since {fmtTs(x.startedAt)}</span>
      </div>
      <div className="mt-0.5 text-zinc-500">{x.src} · {x.geo} · {x.device}</div>
      <div className="text-zinc-600">trust: {x.trust}</div>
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
            <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
              <span className={cn('font-semibold', m.result.includes('DENIED') ? 'text-emerald-400' : m.result.includes('APPROVED') || m.result.includes('satisfied') ? 'text-red-300' : 'text-yellow-300')}>{m.result}</span>
              <span className="text-zinc-500">{m.method}</span>
              <span className="ml-auto font-mono text-[9px] text-zinc-600">{fmtTs(m.ts)}</span>
              {m.note ? <div className="w-full text-zinc-600">{m.note}</div> : null}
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
            <li key={i} className="flex gap-1.5 rounded border border-red-500/20 bg-red-500/5 px-2.5 py-1.5 text-[11px] text-zinc-300">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-red-400" />{r}
            </li>
          ))}
        </ul>
      </div>

      {e.oauthGrants?.length ? (
        <div>
          <SectionTitle icon={<ShieldAlert className="h-3 w-3" />}>OAuth grants</SectionTitle>
          <div className="mt-1.5 space-y-1">
            {e.oauthGrants.map((g, i) => (
              <div key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-zinc-200">{g.app}</span>
                  <span className="ml-auto"><VerdictPill v={g.verdict} /></span>
                </div>
                <div className="text-zinc-500">scope: {g.scope} · granted {fmtTs(g.grantedAt)}</div>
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
              <li key={i} className="rounded border border-orange-500/20 bg-orange-500/5 px-2.5 py-1.5 text-[11px] text-zinc-300">{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

// ---------- endpoint evidence ----------

export function EndpointTab({ e }: { e: EndpointMeta }) {
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Server className="h-3 w-3" />}>Device context</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Cell k="Device ID" v={e.deviceId} />
        <Cell k="OS" v={e.os} mono={false} />
        <Cell k="EDR agent" v={e.agentVersion} />
        <Cell k="Logged-in user" v={e.loggedInUser} />
        {e.sandboxVerdict ? <Cell k="Sandbox verdict" v={e.sandboxVerdict} tone="text-red-300" mono={false} /> : null}
      </div>

      <div>
        <SectionTitle icon={<GitBranch className="h-3 w-3" />}>Process tree</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          {e.processTree.map((p, i) => (
            <div key={i} className={cn('rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2', i > 0 && 'ml-4')}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] text-zinc-600">PID {p.pid}</span>
                <span className="font-mono text-xs font-bold text-amber-300">{p.name}</span>
                {p.user ? <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1 text-[9px] text-zinc-400">{p.user}</span> : null}
                {p.parent ? <span className="font-mono text-[9px] text-zinc-600">← parent {p.parent}</span> : null}
              </div>
              <div className="mt-1 break-all font-mono text-[10px] leading-relaxed text-zinc-400">{p.cmd}</div>
              {p.note ? <div className="mt-0.5 text-[10px] text-zinc-500">{p.note}</div> : null}
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionTitle icon={<FileWarning className="h-3 w-3" />}>Files</SectionTitle>
        <div className="mt-1.5 space-y-1.5">
          {e.files.map((f, i) => (
            <div key={i} className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
              <div className="break-all font-mono text-[11px] text-zinc-300">{f.path}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <VerdictPill v={f.verdict} />
                <span className="text-[10px] text-zinc-500">{f.action}</span>
              </div>
              <div className="mt-1 break-all font-mono text-[9px] text-zinc-600">sha256: {f.sha256}</div>
            </div>
          ))}
        </div>
      </div>

      {e.registry?.length ? (
        <div>
          <SectionTitle icon={<FolderOpen className="h-3 w-3" />}>Registry artifacts</SectionTitle>
          <div className="mt-1.5 space-y-1.5">
            {e.registry.map((r, i) => (
              <div key={i} className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2">
                <div className="break-all font-mono text-[11px] text-zinc-300">{r.key}</div>
                <div className="break-all font-mono text-[10px] text-zinc-500">= {r.value}</div>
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
              <li key={i} className="rounded border border-red-500/20 bg-red-500/5 px-2.5 py-1.5 font-mono text-[11px] text-zinc-300">{p}</li>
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
      <div className="overflow-x-auto rounded-md border border-zinc-800">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900 text-left text-[9px] uppercase tracking-wider text-zinc-600">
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
              <tr key={i} className="border-b border-zinc-800/60 bg-zinc-900/40">
                <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-zinc-500">{fmtTs(c.ts)}</td>
                <td className="px-2.5 py-1.5 font-mono text-zinc-300">{c.proto}</td>
                <td className="px-2.5 py-1.5 font-mono text-orange-300">{c.src}</td>
                <td className="px-2.5 py-1.5 font-mono text-zinc-300">{c.dst}:{c.dstPort}</td>
                <td className="px-2.5 py-1.5 text-zinc-400">{c.info}</td>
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
              <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
                <span className="font-mono text-zinc-300">{q.query}</span>
                <span className="rounded border border-zinc-700 px-1 text-[9px] text-zinc-500">{q.qtype}</span>
                <span className="font-mono text-zinc-500">→ {q.answer}</span>
                {q.verdict ? <span className="ml-auto"><VerdictPill v={q.verdict} /></span> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {e.ja3 ? <Cell k="JA3 fingerprint" v={e.ja3} tone="text-fuchsia-300" /> : null}
        {e.userAgent ? <Cell k="User agent" v={e.userAgent} /> : null}
        {e.bytesIn != null ? <Cell k="Bytes in" v={`${(e.bytesIn / 1024).toFixed(0)} KB`} /> : null}
        {e.bytesOut != null ? <Cell k="Bytes out" v={`${(e.bytesOut / 1024).toFixed(0)} KB`} /> : null}
        {e.beacon ? <Cell k="Beacon interval" v={`${e.beacon.intervalSec}s ±${e.beacon.jitterPct}% (${e.beacon.count} obs)`} tone="text-red-300" /> : null}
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
            <div key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-fuchsia-300">{c.call}</span>
                <span className="ml-auto font-mono text-[9px] text-zinc-600">{fmtTs(c.ts)}</span>
              </div>
              <div className="mt-0.5 text-zinc-500">{c.resource}</div>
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
              <span key={r} className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">{r}</span>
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
  return (
    <div className="space-y-4">
      <SectionTitle icon={<Globe className="h-3 w-3" />}>Threat intelligence enrichment</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <Cell k="GeoIP (source)" v={en.srcGeo} />
        <Cell k="ASN" v={en.srcASN} />
        <Cell k="Domain age" v={en.whoisAge} />
        <Cell k="Enriched at (UTC)" v={en.enrichedAt ? fmtTs(en.enrichedAt) : '—'} />
        <Cell k="Detection confidence" v={a.detectionConfidence ?? '—'} tone="text-amber-300" />
        <Cell k="IP reputation" v={en.ipReputation ?? (en.intelHits[0]?.verdict ?? '—')} mono={false} tone={/clean|no hits/i.test(en.intelHits[0]?.verdict ?? '') ? 'text-emerald-300' : 'text-red-300'} />
        {en.domainReputation ? <Cell k="Domain reputation" v={en.domainReputation} mono={false} /> : null}
        {en.fileHashReputation ? <Cell k="Hash reputation" v={en.fileHashReputation} mono={false} /> : null}
        {en.intelProvider ? <Cell k="Primary TI provider" v={en.intelProvider} mono={false} /> : null}
      </div>
      <div className="space-y-1">
        {en.intelHits.map((h, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
            <ShieldCheck className="h-3 w-3 text-zinc-500" />
            <span className="font-semibold text-zinc-300">{h.source}</span>
            <VerdictPill v={h.verdict} />
            <span className="text-zinc-600">confidence: {h.confidence}</span>
          </div>
        ))}
      </div>
      <p className="rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 text-[10px] leading-relaxed text-zinc-600">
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
    ? 'text-red-300'
    : c.asset.criticality === 'Tier-1' ? 'text-orange-300' : 'text-zinc-300'

  return (
    <div className="space-y-4">
      {/* asset record */}
      <div>
        <SectionTitle icon={<Server className="h-3 w-3" />}>Asset record (CMDB)</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Asset" v={c.asset.name} tone="text-amber-300" />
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
              <li key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px] text-zinc-400">{n}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* HR record */}
      <div>
        <SectionTitle icon={<Briefcase className="h-3 w-3" />}>Employee record (HR)</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Employee" v={c.hr.employee} mono={false} tone="text-amber-300" />
          <Cell k="Title" v={c.hr.title} mono={false} />
          <Cell k="Department" v={c.hr.department} mono={false} />
          <Cell k="Manager" v={c.hr.manager} mono={false} />
          <Cell k="Site" v={c.hr.site} mono={false} />
          <Cell k="Status" v={c.hr.status} mono={false} tone={/approved|on site|remote/.test(c.hr.status) && !/no travel/.test(c.hr.travelNote ?? '') ? undefined : 'text-yellow-300'} />
          <Cell k="Hired" v={c.hr.hireDate} />
        </div>
        {c.hr.travelNote ? (
          <div className={cn(
            'mt-1.5 rounded border px-2.5 py-1.5 text-[11px] leading-snug',
            /NO approved travel/i.test(c.hr.travelNote)
              ? 'border-red-500/25 bg-red-500/5 text-red-200/90'
              : 'border-emerald-500/25 bg-emerald-500/5 text-emerald-200/90',
          )}>
            <span className="font-semibold">Travel: </span>{c.hr.travelNote}
          </div>
        ) : null}
        {c.hr.flags.length ? (
          <ul className="mt-1.5 space-y-1">
            {c.hr.flags.map((f, i) => (
              <li key={i} className="flex gap-1.5 rounded border border-yellow-500/20 bg-yellow-500/5 px-2.5 py-1.5 text-[11px] text-zinc-300">
                <Lock className="mt-0.5 h-3 w-3 shrink-0 text-yellow-400" />{f}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">HR data is privacy-gated: use it to verify authorization, never quote it in alert notes — reference the ticket instead.</p>
      </div>

      {/* change tickets — L2+ */}
      {showTickets ? (
        <div>
          <SectionTitle icon={<TicketCheck className="h-3 w-3" />}>Change tickets touching this asset/user ({c.changes.length})</SectionTitle>
          {c.changes.length ? (
            <div className="mt-1.5 space-y-1.5">
              {c.changes.map((t) => (
                <div key={t.id} className={cn(
                  'rounded-md border px-3 py-2',
                  t.covers ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-yellow-500/25 bg-zinc-900/60',
                )}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-zinc-200">{t.id}</span>
                    <span className="text-[11px] text-zinc-300">{t.title}</span>
                    <span className={cn(
                      'ml-auto rounded px-1.5 py-px font-mono text-[9px] font-bold',
                      t.covers ? 'bg-emerald-500/15 text-emerald-300' : 'bg-yellow-500/15 text-yellow-300',
                    )}>
                      {t.covers ? 'COVERS THIS ACTIVITY' : 'DOES NOT COVER'}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-zinc-500">window: {t.window} · requested by {t.requester} · approved: {t.approver}</div>
                  <div className="mt-1 text-[11px] leading-snug text-zinc-400">{t.note}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1.5 rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 text-[11px] text-zinc-500">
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
              <div key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[9px] text-zinc-600">{p.when}</span>
                  <span className="text-zinc-300">{p.what}</span>
                </div>
                <div className="mt-0.5 text-zinc-500">outcome: {p.outcome} · matched on {p.sameEntity}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* peer baseline — L3 */}
      {full && c.peerBaseline ? (
        <div>
          <SectionTitle icon={<Users className="h-3 w-3" />}>Peer baseline — is this normal for the team?</SectionTitle>
          <p className="mt-1.5 rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 text-[11px] leading-snug text-zinc-400">{c.peerBaseline}</p>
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
        <div key={i} className={cn('rounded-md border p-3', i === 0 ? 'border-amber-500/25 bg-amber-500/5' : 'border-zinc-800 bg-zinc-900/60')}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('font-mono text-xs font-bold', i === 0 ? 'text-amber-300' : 'text-zinc-300')}>{t.id}</span>
            <span className={cn('text-xs font-semibold', i === 0 ? 'text-amber-200' : 'text-zinc-200')}>{t.name}</span>
            {i === 0 ? <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1 text-[9px] font-bold uppercase text-amber-300">primary</span> : null}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
            <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1.5 py-0.5 text-zinc-400">Tactic: {t.tactic}</span>
            {t.subTechnique ? <span className="rounded border border-zinc-700 bg-zinc-800/70 px-1.5 py-0.5 text-zinc-400">Sub-technique: {t.subTechnique}</span> : null}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">{t.explanation}</p>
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
      <div className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/5 p-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-fuchsia-300">
          <Link2 className="h-3.5 w-3.5" /> Campaign — {a.chainLabel}
          <span className="rounded border border-fuchsia-500/40 bg-fuchsia-500/10 px-1.5 py-0.5 font-mono text-[10px]">{a.chainId}</span>
          <Button size="sm" variant="outline" className="ml-auto h-7 border-fuchsia-500/40 bg-transparent text-[11px] text-fuchsia-300 hover:bg-fuchsia-500/10" onClick={onCreateIncident}>
            Open as single incident
          </Button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Alerts in campaign" v={peers.length} tone="text-fuchsia-300" />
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
                p.id === a.id ? 'border-amber-500/40 bg-amber-500/10' : 'border-zinc-800 bg-zinc-900/50 hover:border-fuchsia-500/40 hover:bg-fuchsia-500/5',
              )}
            >
              <span className="font-mono text-[10px] text-zinc-500">{p.id}</span>
              <span className="truncate text-zinc-300">{p.title}</span>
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
              <div key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-zinc-300">{c.field}</span>
                  <span className="break-all font-mono text-zinc-400">{c.value}</span>
                  <span className={cn(
                    'ml-auto rounded border px-1 text-[9px] font-bold uppercase',
                    c.confirmed ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
                  )}>{c.confirmed ? 'confirmed' : 'suspected'}</span>
                </div>
                <div className="mt-0.5 text-zinc-600">{c.note}</div>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-600">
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
    <div className="rounded-lg border border-teal-500/30 bg-teal-500/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Trophy className="h-4 w-4 text-teal-300" />
        <span className="text-sm font-bold text-teal-200">Investigation score</span>
        <span className="ml-auto font-mono text-xl font-bold text-teal-300">{s.total}<span className="text-xs text-zinc-500">/100</span></span>
      </div>
      <div className="mt-2 space-y-1">
        {s.lines.map((l, i) => (
          <div key={i} className="text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300">{l.label}</span>
              <span className="ml-auto font-mono text-zinc-500">{l.got}/{l.max}</span>
            </div>
            <div className="mt-0.5 h-1 overflow-hidden rounded bg-zinc-800">
              <div
                className={cn('h-full rounded', l.got / l.max >= 0.75 ? 'bg-emerald-400' : l.got / l.max >= 0.4 ? 'bg-yellow-400' : 'bg-red-400')}
                style={{ width: `${l.max ? Math.round((l.got / l.max) * 100) : 0}%` }}
              />
            </div>
            <div className="mt-0.5 text-[10px] text-zinc-600">{l.note}</div>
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
        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Evidence checklist</div>
        <span className="font-mono text-[10px] text-zinc-500">{a.checklistDone.length}/{items.length}</span>
      </div>
      <div className="space-y-1">
        {items.map((item) => {
          const done = a.checklistDone.includes(item)
          return (
            <label
              key={item}
              className={cn(
                'flex cursor-pointer items-start gap-2 rounded border px-2 py-1.5 text-[11px] leading-snug transition-colors',
                done ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-200' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-600',
              )}
              onClick={() => onToggle(item)}
            >
              <Checkbox checked={done} className="mt-0.5 data-[state=checked]:border-emerald-500 data-[state=checked]:bg-emerald-500" />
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
  account: 'text-sky-300', host: 'text-amber-300', ip: 'text-orange-300',
  domain: 'text-red-300', file: 'text-fuchsia-300', process: 'text-violet-300',
  mailbox: 'text-teal-300', 'cloud-account': 'text-emerald-300', container: 'text-zinc-300',
}

function entityMatches(a: AlertView, type: string, value: string): boolean {
  const v = value.toLowerCase()
  if (type === 'account') return a.username.toLowerCase() === v || (a.relatedUsers ?? []).some((u) => u.toLowerCase() === v)
  if (type === 'host') return a.hostname.toLowerCase() === v || (a.relatedAssets ?? []).some((x) => x.toLowerCase() === v)
  if (type === 'ip') return a.srcIP === value || a.dstIP === value
  if (type === 'domain') return a.rawLog.toLowerCase().includes(v)
  if (type === 'file' || type === 'process') return a.rawLog.toLowerCase().includes(v)
  return a.rawLog.toLowerCase().includes(v)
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
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
              <span className={cn('shrink-0', ENTITY_COLOR[e.type] ?? 'text-zinc-400')}>{ENTITY_ICON[e.type] ?? <Layers className="h-3 w-3" />}</span>
              <span className="rounded border border-zinc-700/70 bg-zinc-800/60 px-1 text-[9px] font-bold uppercase tracking-wide text-zinc-500">{e.type}</span>
              <button
                onClick={() => onPivot(e.value)}
                className="break-all font-mono text-[11px] font-semibold text-zinc-200 underline-offset-2 hover:text-amber-300 hover:underline"
                title="Pivot: filter the alert queue on this entity"
              >{e.value}</button>
              {e.role ? <span className="text-[10px] text-zinc-600">{e.role}</span> : null}
              {e.detail ? <span className="break-all font-mono text-[9px] text-zinc-600">{e.detail}</span> : null}
              <span className="ml-auto shrink-0">
                {related > 0 ? (
                  <button
                    onClick={() => onPivot(e.value)}
                    className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300 hover:bg-amber-500/20"
                  >pivoted in {related} other alert{related > 1 ? 's' : ''}</button>
                ) : (
                  <span className="rounded border border-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-600">only in this alert</span>
                )}
              </span>
            </div>
          )
        })}
      </div>
      <p className="rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 text-[10px] leading-relaxed text-zinc-600">
        Entity-centric investigation (the Sentinel/Defender model): you do not investigate alerts one by one — you pick the strongest entity
        (external IP, file hash, account) and pivot it across every telemetry source. The count badge tells you instantly whether the story is bigger than this one alert.
      </p>
    </div>
  )
}

// ---------- v12: SIEM hunt queries (SPL / KQL) ----------

const ENGINE_BADGE: Record<string, string> = {
  'Splunk SPL': 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  'Sentinel KQL': 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  'Pivot': 'border-amber-500/40 bg-amber-500/10 text-amber-300',
}

export function HuntTab({ a }: { a: AlertView }) {
  const [copied, setCopied] = useState<string | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const queries = a.huntQueries?.length ? a.huntQueries : huntQueriesFor(a)

  async function copy(q: HuntQuery) {
    try {
      await navigator.clipboard.writeText(q.query)
      setCopied(q.label)
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopied(null), 1600)
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div className="space-y-4">
      <SectionTitle icon={<Search className="h-3 w-3" />}>
        SIEM hunt queries ({queries.length}) — real SPL & KQL for this detection
      </SectionTitle>
      <p className="rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 text-[10px] leading-relaxed text-zinc-500">
        These are the exact query patterns you would run in <span className="text-emerald-400">Splunk</span> (Search &amp; Reporting) or{' '}
        <span className="text-sky-400">Microsoft Sentinel</span> (Logs / Advanced Hunting) against this alert — with this alert&apos;s real values
        already substituted. Copy them, learn the syntax: &quot;I pivoted on the indicator in Splunk/KQL&quot; is the single most cited skill in SOC interviews.
      </p>
      {queries.map((q, i) => (
        <div key={i} className="overflow-hidden rounded-md border border-zinc-800">
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-zinc-900 px-2.5 py-1.5">
            <span className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide', ENGINE_BADGE[q.engine] ?? 'border-zinc-700 bg-zinc-800 text-zinc-400')}>{q.engine}</span>
            <span className="text-[11px] font-semibold text-zinc-300">{q.label}</span>
            <button
              onClick={() => void copy(q)}
              className="ml-auto rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[9px] font-semibold text-zinc-400 hover:border-amber-500/50 hover:text-amber-300"
            >{copied === q.label ? 'copied ✓' : 'copy'}</button>
          </div>
          <pre className="overflow-x-auto whitespace-pre bg-black/60 p-2.5 font-mono text-[10.5px] leading-relaxed text-emerald-200/90">{q.query}</pre>
          <div className="border-t border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 text-[10px] leading-relaxed text-zinc-500">
            <span className="font-semibold text-zinc-400">What this finds:</span> {q.finds}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------- AI analyst ----------

export function AiAnalystTab({ a, initialLevel }: { a: AlertView; initialLevel?: 'L1' | 'L2' | 'L3' }) {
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
        headers: { 'Content-Type': 'application/json' },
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
      <div className="flex items-start gap-2.5 rounded border border-violet-500/25 bg-violet-500/5 px-3 py-2.5">
        <Bot className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
        <div className="text-[11px] leading-relaxed text-zinc-400">
          <span className="font-semibold text-violet-300">AI Analyst</span> — your on-shift mentor.
          It walks you through the investigation but never reveals the verdict: the classification
          decision is yours and it is what you are graded on.
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void ask()}
          className="h-8 bg-violet-600 px-3 text-[11px] hover:bg-violet-500"
        >
          {busy ? 'Thinking…' : reply ? 'Re-analyze alert' : 'Ask the AI Analyst'}
        </Button>
        {/* v13: coaching depth — the mentor adapts to the analyst level */}
        <div className="flex items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-900 p-0.5" role="group" aria-label="AI coaching level">
          {(['L1', 'L2', 'L3'] as const).map((l) => (
            <button
              key={l}
              onClick={() => changeLevel(l)}
              title={LEVEL_LABEL[l]}
              className={cn(
                'rounded px-2 py-1 text-[10px] font-bold transition-colors',
                level === l ? 'bg-violet-500 text-white' : 'text-zinc-500 hover:text-zinc-200',
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="text-[9px] text-zinc-600">mentor style: {LEVEL_LABEL[level]}</span>
      </div>

      <div className="flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && question.trim() && !busy) void ask(question)
          }}
          placeholder="Ask a follow-up — e.g. how do I confirm the source host is compromised?"
          className="h-8 flex-1 rounded border border-zinc-800 bg-zinc-900/70 px-2.5 text-[11px] text-zinc-300 placeholder:text-zinc-600 focus:border-violet-500/50 focus:outline-none"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !question.trim()}
          onClick={() => void ask(question)}
          className="h-8 border-zinc-700 px-3 text-[11px] hover:border-violet-500/50"
        >
          Send
        </Button>
      </div>

      {err ? (
        <div className="rounded border border-red-500/30 bg-red-500/5 px-3 py-2 text-[11px] text-red-300">{err}</div>
      ) : null}

      {busy ? (
        <div className="space-y-1.5 rounded border border-zinc-800 bg-zinc-900/50 p-3">
          <div className="h-2 w-2/3 animate-pulse rounded bg-zinc-800" />
          <div className="h-2 w-full animate-pulse rounded bg-zinc-800" />
          <div className="h-2 w-5/6 animate-pulse rounded bg-zinc-800" />
        </div>
      ) : null}

      {reply && !busy ? (
        <div className="whitespace-pre-wrap rounded border border-zinc-800 bg-zinc-900/50 px-3 py-2.5 text-[11px] leading-relaxed text-zinc-300">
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
        <Cell k="Rule" v={rule} tone="text-fuchsia-300" />
        <Cell k="Technique" v={`${a.mitreId} · ${a.mitreTactic}`} />
        <Cell k="Source" v={a.productVendor ? `${a.productVendor} · ${a.source}` : a.source} />
        <Cell k="Risk score" v={`${a.riskScore ?? '—'}/100`} tone="text-amber-300" />
      </div>

      <div>
        <SectionTitle icon={<AlertTriangle className="h-3 w-3" />}>What it fired on here</SectionTitle>
        <p className="rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-300">
          {a.why ?? a.description}
        </p>
      </div>

      <div>
        <SectionTitle icon={<Crosshair className="h-3 w-3" />}>Tuning levers you must justify in the tuning report</SectionTitle>
        <div className="space-y-1.5">
          {levers.map((l) => (
            <div key={l.k} className="rounded-md border border-zinc-800 bg-zinc-900/50 px-2.5 py-2">
              <div className="text-[11px] font-semibold text-zinc-200">{l.k}</div>
              <div className="mt-0.5 text-[10px] leading-relaxed text-zinc-500">{l.d}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded border border-fuchsia-500/25 bg-fuchsia-500/5 px-2.5 py-2 text-[10px] leading-relaxed text-zinc-400">
        <span className="font-semibold text-fuchsia-300">Coverage rule:</span> a tuning change must raise precision WITHOUT losing true-positive
        coverage for {a.mitreId}. Disable / threshold-down / window-widen decisions that blind the rule to the real attack pattern grade as coverage loss.
        State the residual risk you accept after tuning — senior reports always carry it.
      </div>
    </div>
  )
}
