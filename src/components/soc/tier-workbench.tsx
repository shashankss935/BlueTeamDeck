'use client'

// ============================================================
// CyberRange SOC — v65: TIER WORKBENCH.
// The operational tier layer for Alert Triage: pick the seat you
// work (L1 first response / L2 investigate & contain / L3 hunt &
// engineer) and the queue, stats, method and boundaries change to
// match what that seat does in a real company's SOC.
// ============================================================

import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { TIER_DEFS, tierStats, tierForAlert, type SocTier } from '@/lib/soc/tiers'
import { cn } from '@/lib/utils'
import { CheckCircle2, Circle, Terminal, ArrowUpCircle, Lock } from 'lucide-react'
import type { AlertView } from '@/lib/soc/store'

export type TierSeat = SocTier | 'off'
const TIER_KEY = 'soc-triage-seat'

export function loadTierSeat(): TierSeat {
  try {
    const v = window.localStorage.getItem(TIER_KEY)
    if (v === 'L1' || v === 'L2' || v === 'L3' || v === 'off') return v
  } catch { /* private mode / SSR */ }
  return 'off'
}

export function saveTierSeat(v: TierSeat): void {
  try { window.localStorage.setItem(TIER_KEY, v) } catch { /* private mode */ }
}

/** Seat switcher + live per-tier queue stats. */
export function TierSwitcher({ seat, onChange }: { seat: TierSeat; onChange: (v: TierSeat) => void }) {
  const { alerts, setView } = useSoc(useShallow((s) => ({ alerts: s.alerts, setView: s.setView })))
  const stats = useMemo(() => {
    const st = tierStats(alerts.map((a) => ({ ...a, escalationTier: undefined })))
    // L3 works the BACKLOG (everything, ranked by hunt value) — its chip
    // shows the whole open queue over total queue (not st.L3.total=0).
    const allOpen = (['L1', 'L2', 'L3'] as const).reduce((sum, t) => sum + st[t].open, 0)
    const allTotal = (['L1', 'L2', 'L3'] as const).reduce((sum, t) => sum + st[t].total, 0)
    return { ...st, L3: { total: allTotal, open: allOpen }, l3Owned: st.L3.total }
  }, [alerts])
  const seats: Array<{ v: TierSeat; label: string }> = [
    { v: 'off', label: 'Full queue' },
    { v: 'L1', label: 'L1 Triage' },
    { v: 'L2', label: 'L2 Responder' },
    { v: 'L3', label: 'L3 Hunter' },
  ]
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <div className="flex max-w-full flex-wrap items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface2 p-0.5" role="group" aria-label="Operational tier seat">
        {seats.map((s) => (
          <button
            key={s.v}
            onClick={() => onChange(s.v)}
            className={cn(
              'shrink-0 rounded px-2.5 min-h-[28px] text-[11px] font-medium transition-colors whitespace-nowrap',
              seat === s.v ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="hidden items-center gap-1.5 font-mono text-[10.5px] text-sd-sec-dim sm:flex">
        {(['L1', 'L2', 'L3'] as const).map((t) => (
          <button
            key={t}
            onClick={() => onChange(t)}
            title={
              t === 'L3'
                ? `${TIER_DEFS[t].seat} — backlog ${stats.L3.open} open of ${stats.L3.total} (${stats.l3Owned} L3-owned)`
                : `${TIER_DEFS[t].seat} — ${stats[t].open} open of ${stats[t].total}`
            }
            className={cn(
              'rounded px-1.5 py-0.5 tabular-nums transition-colors hover:bg-sd-surface2 hover:text-sd-ink',
              seat === t && 'bg-sd-surface2 font-semibold text-sd-ink',
            )}
          >
            {t} {stats[t].open}/{stats[t].total}
          </button>
        ))}
      </div>
      {seat === 'L3' ? (
        <button onClick={() => setView('terminal')} className="ml-auto inline-flex items-center gap-1 rounded-md border border-sd-line bg-sd-surface px-2.5 py-1 text-[11px] font-medium text-sd-ink hover:bg-sd-surface2">
          <Terminal className="h-3 w-3 text-sd-sec-mid" /> SIEM Terminal
        </button>
      ) : null}
    </div>
  )
}

/** The seat's method card: compact collapsible guide with clean hairline rules. */
export function TierWorkbench({ seat, alert }: { seat: TierSeat; alert: AlertView | null }) {
  if (seat === 'off') return null
  const def = TIER_DEFS[seat]
  const routing = alert ? tierForAlert({ ...alert, escalationTier: undefined }) : null
  const doneLower = (alert?.checklistDone ?? []).map((s) => s.toLowerCase())
  const hasKeyword = (...words: string[]) => doneLower.some((d) => words.some((w) => d.includes(w)))
  const viewed = new Set(alert?.viewedTabs ?? [])
  const stepState = (i: number): boolean => {
    if (!alert) return false
    if (doneLower.includes(`step-${i + 1}`)) return true
    if (seat === 'L1') {
      if (i === 0) return hasKeyword('validate', 'identify', 'verify', 'collect', 'extract', 'pull') || alert.status !== 'New' || viewed.has('logs') || viewed.has('packet') || viewed.has('overview')
      if (i === 1) return hasKeyword('reputation', 'intel', 'geo', 'whois', 'enrich', 'domain', 'sandbox', 'hash', 'auth', 'baseline', 'criticality', 'exposure') || viewed.has('intel')
      if (i === 2) return Boolean(alert.classification) || hasKeyword('classif', 'verdict')
      if (i === 3) return alert.triageNotes.length > 0 || Boolean(alert.closureSummary) || hasKeyword('document', 'note', 'summary')
      if (i === 4) return alert.status === 'Escalated' || alert.status === 'Resolved' || Boolean(alert.escalationTier)
    }
    if (seat === 'L2') {
      if (i === 0) return hasKeyword('scope', 'related', 'campaign', 'host', 'recipient', 'source') || alert.peerOpened || viewed.has('related') || viewed.has('entities')
      if (i === 1) return hasKeyword('timeline', 'history', 'session', 'process tree', 'flow', 'api') || viewed.has('timeline')
      if (i === 2) return alert.containment.length > 0 || hasKeyword('contain', 'isolate', 'block', 'disable', 'revoke', 'capture pcap')
      if (i === 3) return hasKeyword('impact', 'data', 'credential', 'privilege', 'exposed', 'blast', 'access') || Boolean(alert.severityAdjust)
      if (i === 4) return alert.status === 'Escalated' || alert.status === 'Resolved' || Boolean(alert.closureSummary) || alert.triageNotes.length > 0
    }
    if (seat === 'L3') {
      if (i === 0) return hasKeyword('hypothesis', 'anomaly', 'signal', 'baseline', 'pattern') || alert.status !== 'New'
      if (i === 1) return hasKeyword('hunt', 'query', 'estate', 'same hash', 'same-pattern', 'same sender') || viewed.has('hunt')
      if (i === 2) return hasKeyword('artifact', 'persistence', 'binary', 'registry', 'forensic', 'process', 'chain-of-custody', 'preserve') || viewed.has('endpoint') || viewed.has('timeline')
      if (i === 3) return hasKeyword('detection', 'rule', 'tuning', 'gap', 'mitre', 'compensating') || viewed.has('mitre') || viewed.has('detection')
      if (i === 4) return hasKeyword('intel', 'ioc', 'adversary', 'reputation') || (viewed.has('intel') && alert.triageNotes.length > 0) || Boolean(alert.closureSummary)
    }
    return false
  }
  return (
    <details className="group rounded-md border border-sd-line bg-sd-surface2/60">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2 text-[12px]">
        <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-px font-mono text-[10.5px] font-semibold text-sd-ink">{seat}</span>
        <span className="font-medium text-sd-ink">{def.seat}</span>
        {routing && alert ? (
          <span className="font-mono text-[10.5px] text-sd-sec-dim" title={routing.reason}>
            · suggested {routing.tier}
          </span>
        ) : null}
        <span className="ml-auto text-[11px] text-sd-sec-dim group-open:hidden">Show checklist</span>
        <span className="ml-auto hidden text-[11px] text-sd-sec-dim group-open:inline">Hide checklist</span>
      </summary>
      <div className="space-y-3 border-t border-sd-line px-3 py-3">
        <p className="text-[12px] leading-relaxed text-sd-sec">{def.mission}</p>
        <ol className="divide-y divide-sd-line-soft border-y border-sd-line-soft">
          {def.workflow.map((w, i) => (
            <li key={i} className="flex items-start gap-2 py-1.5 text-[11.5px] leading-snug text-sd-ink-2">
              {alert
                ? (stepState(i) ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-sec-dim/50" />)
                : <span className="mt-0.5 font-mono text-[10px] text-sd-sec-dim">{i + 1}.</span>}
              <span>{w}</span>
            </li>
          ))}
        </ol>
        <div className="space-y-1">
          <div className="flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wider text-sd-sec-dim">
            <Lock className="h-3 w-3" /> Boundaries
          </div>
          <ul className="space-y-0.5 text-[11px] text-sd-sec-mid">
            {def.boundaries.map((b, i) => <li key={i}>— {b}</li>)}
          </ul>
        </div>
        {seat === 'L1' && alert?.severity === 'Critical' ? (
          <div className="rounded-md border border-sd-sevcrit/30 bg-sd-sevcrit-btn/10 px-2.5 py-1.5 text-[11px] font-medium text-sd-sevcrit">
            Critical in L1 seat: escalate for an L2 second opinion before closing.
          </div>
        ) : null}
        {seat === 'L2' && routing?.tier === 'L2' && alert && !alert.containment.length ? (
          <div className="flex items-center gap-1.5 rounded-md border border-sd-cobalt/30 bg-sd-cobalt-wash px-2.5 py-1.5 text-[11px] font-medium text-sd-cobalt-text">
            <ArrowUpCircle className="h-3.5 w-3.5" /> No containment recorded yet.
          </div>
        ) : null}
      </div>
    </details>
  )
}
