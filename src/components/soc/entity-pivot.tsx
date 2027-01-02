'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v105 Universal Entity Pivot Drawer
//
// The master-spec cross-platform component: click ANY entity — an IP in the
// triage headline, a host on the incident rail, a src/dst cell in the
// capture table, a watchlist value in Intel — and a 400px drawer opens with
// that entity's WHOLE story across modules:
//
//   • Alerts        — every live alert touching it (click → triage workbench)
//   • Incidents     — cases whose related alerts / narrative mention it
//   • Wire packets  — capture-ring frames to/from it (click → Network Monitor)
//
// plus the cross-module actions a real analyst reaches for:
//   Filter triage queue · View on wire (Wireshark filter) · Run in Threat Intel.
//
// Data comes ENTIRELY from the client store (alerts / incidents / packets) —
// no new API, no engine change: §1 guardrails untouched.
// ============================================================
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  X, Copy, Network, Filter, Globe, ShieldQuestion, Database, ArrowRight,
  Fingerprint, User, Server, Building2, Box, Boxes, Target, Flame,
} from 'lucide-react'
import { useSoc } from '@/store/soc-client'
import { huntQueriesFor } from '@/lib/soc/shared/siem'
import { xdrCorrelate } from '@/lib/soc/shared/xdr'
import type { XdrHit } from '@/lib/soc/shared/xdr'
import { SeverityBadge, timeAgo } from './bits'
import { Lens } from './mentor-lens'
import { cn } from '@/lib/utils'

type EntityKind = 'ip' | 'host' | 'user' | 'domain' | 'hash' | 'value'

/** classify a raw value when the caller gave no type hint */
export function classifyEntity(v: string): EntityKind {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return 'ip'
  if (/^([0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{64})$/i.test(v)) return 'hash'
  if (v.includes('@')) return 'user'
  if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(v)) return 'domain'
  if (/^[a-z0-9-]+-[a-z0-9]*-?\d+$/i.test(v)) return 'host'
  return 'value'
}

const KIND_META: Record<EntityKind, { label: string; icon: typeof Server }> = {
  ip: { label: 'IP address', icon: Network },
  host: { label: 'Host / asset', icon: Server },
  user: { label: 'User / account', icon: User },
  domain: { label: 'Domain', icon: Globe },
  hash: { label: 'File hash', icon: Fingerprint },
  value: { label: 'Indicator', icon: ShieldQuestion },
}
export function EntityPivotDrawer() {
  const pivot = useSoc((s) => s.entityPivot)
  const close = useSoc((s) => s.closeEntityPivot)
  const alerts = useSoc((s) => s.alerts)
  const incidents = useSoc((s) => s.incidents)
  const packets = useSoc((s) => s.packets)
  const setView = useSoc((s) => s.setView)
  const selectAlert = useSoc((s) => s.selectAlert)
  const selectIncident = useSoc((s) => s.selectIncident)
  const setQueueSearch = useSoc((s) => s.setQueueSearch)
  const pivotToWire = useSoc((s) => s.pivotToWire)
  const setIntelSeed = useSoc((s) => s.setIntelSeed)
  const setHuntSeed = useSoc((s) => s.setHuntSeed)
  const [copied, setCopied] = useState(false)
  // v134: mounted-gate — a portal that renders `null` on the server and
  // content on the client's first render breaks hydration (React #418);
  // the drawer only ever opens on user action anyway, but the gate keeps
  // the first client render identical to the server tree.
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  // Esc closes — one listener while open
  useEffect(() => {
    if (!pivot) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pivot, close])

  const value = pivot?.value ?? ''
  const kind: EntityKind = (pivot?.kind as EntityKind) ?? classifyEntity(value)
  const meta = KIND_META[kind] ?? KIND_META.value

  const isIp = kind === 'ip'
  const needle = value.toLowerCase()

  const alertRows = useMemo(() => {
    if (!value) return []
    return alerts.filter((a) => {
      if (isIp && (a.srcIP === value || a.dstIP === value)) return true
      if (a.hostname?.toLowerCase() === needle) return true
      if (a.username?.toLowerCase() === needle) return true
      if (a.entities?.some((e) => e.value.toLowerCase() === needle)) return true
      return a.title.toLowerCase().includes(needle) || a.description?.toLowerCase().includes(needle)
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40)
  }, [alerts, value, needle, isIp])

  const incidentRows = useMemo(() => {
    if (!value) return []
    const alertIds = new Set(alertRows.map((a) => a.id))
    return incidents.filter((i) =>
      i.relatedAlerts.some((id) => alertIds.has(id)) ||
      i.title.toLowerCase().includes(needle),
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12)
  }, [incidents, alertRows, needle, value])

  const packetRows = useMemo(() => {
    if (!value) return []
    return packets.filter((p) =>
      isIp ? (p.src === value || p.dst === value) : p.info.toLowerCase().includes(needle),
    ).slice(-24).reverse()
  }, [packets, value, needle, isIp])

  // v113 — XDR merged timeline: one entity, every domain's sightings,
  // time-ordered into a single narrative (the xdrCorrelate model, v112's
  // last unwired function — every row below already matched this entity).
  const DOMAIN_TONE: Record<string, string> = {
    endpoint: 'bg-sd-cobalt/15 text-sd-cobalt-text',
    identity: 'bg-sd-cobalt/15 text-sd-cobalt-fixed-text',
    network: 'bg-sd-sevhigh-btn/15 text-sd-sevhigh',
    mail: 'bg-sd-cobalt/15 text-sd-cobalt-fixed-text',
    siem: 'bg-sd-line text-sd-sec-strong',
    case: 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit',
  }
  const xdrTimeline = useMemo(() => {
    if (!value) return { coverage: [] as string[], timeline: [] as Array<{ t: string; domain: string; detail: string }> }
    // xdrCorrelate matches on detail embedding the entity value — guarantee it
    const withValue = (d: string) => (d.toLowerCase().includes(needle) ? d : `${value} · ${d}`)
    const hits: Record<string, XdrHit[]> = {
      siem: alertRows
        .filter((a) => !['Email Security', 'Identity Security', 'Endpoint Security'].includes(a.category ?? ''))
        .map((a) => ({ t: a.createdAt, domain: 'siem', detail: withValue(`${a.title} (${a.id})`) })),
      mail: alertRows.filter((a) => a.category === 'Email Security').map((a) => ({ t: a.createdAt, domain: 'mail', detail: withValue(`${a.username ? `${a.username} · ` : ''}${a.title}`) })),
      identity: alertRows.filter((a) => a.category === 'Identity Security').map((a) => ({ t: a.createdAt, domain: 'identity', detail: withValue(`${a.username ?? ''} — ${a.title}`) })),
      endpoint: alertRows.filter((a) => a.category === 'Endpoint Security').map((a) => ({ t: a.createdAt, domain: 'endpoint', detail: withValue(`${a.hostname ?? ''} — ${a.title}`) })),
      case: incidentRows.map((i) => ({ t: i.createdAt, domain: 'case', detail: withValue(`case ${i.id} — ${i.title} (${i.status})`) })),
      network: packetRows.slice(0, 12).map((p) => ({ t: new Date(p.t).toISOString(), domain: 'network', detail: withValue(`${p.proto} ${p.src}:${p.sport} → ${p.dst}:${p.dport} — ${p.info}`) })),
    }
    for (const k of Object.keys(hits)) if (!hits[k].length) delete hits[k]
    const merged = xdrCorrelate(value, hits)
    return { coverage: merged.coverage, timeline: merged.timeline.slice(-14).reverse() }
  }, [value, needle, alertRows, incidentRows, packetRows])

  // v122: MITRE ATT&CK coverage for THIS entity — which tactics its alerts
  // map to and how hot each cell runs (the heat map the v105 open list
  // designed but never wired). Tactic → { count, techniques }.
  const mitreHeat = useMemo(() => {
    const byTactic = new Map<string, { count: number; techniques: Set<string> }>()
    for (const a of alertRows) {
      const tactic = a.mitreTactic?.trim()
      if (!tactic) continue
      const cell = byTactic.get(tactic) ?? { count: 0, techniques: new Set<string>() }
      cell.count += 1
      if (a.mitreId) cell.techniques.add(a.mitreId)
      byTactic.set(tactic, cell)
    }
    const rows = [...byTactic.entries()].sort((x, y) => y[1].count - x[1].count)
    const max = rows[0]?.[1].count ?? 0
    return { rows, max }
  }, [alertRows])
  // v122: the hunt surface — L3-suitable alerts for this entity, each with
  // its ready-to-run hunt query (huntQueriesFor). The "Open in Hunt" action
  // lands on the hunt board where the AI hypothesis generator works the
  // same live pool these rows come from.
  const huntRows = useMemo(() => {
    return alertRows
      .filter((a) => (a.levels?.length ? a.levels : ['L1', 'L2', 'L3']).includes('L3'))
      .slice(0, 8)
      .map((a) => ({ a, queries: a.huntQueries?.length ? a.huntQueries : huntQueriesFor(a) }))
  }, [alertRows])

  if (!pivot) return null

  const resolveHuntHypothesis = (): string => {
    // Client-safe mapping to real HUNT_HYPOTHESES IDs (avoid importing server-only hunt.ts)
    const baseMap: Record<string, string> = {
      T1059: 'tech-t1059',
      T1071: 'tech-t1071',
      T1110: 'tech-t1110',
      T1048: 'tech-t1048',
      T1053: 'tech-t1053',
      T1078: 'anom-offhours',
      T1552: 'tech-t1552',
      T1021: 'anom-lateral',
    }
    for (const a of alertRows) {
      const id = a.mitreId?.trim()
      if (!id) continue
      if (id === 'T1071.004') return 'ds-dns'
      const mapped = baseMap[id.split('.')[0]]
      if (mapped) return mapped
    }
    if (kind === 'domain') return 'ds-dns'
    if (kind === 'user') return 'anom-offhours'
    if (kind === 'host') return 'anom-lateral'
    return 'intel-callbacks'
  }

  const openTriage = (id: string) => { selectAlert(id); setView('triage'); close(); }
  const openHunt = () => {
    setHuntSeed({ hypothesisId: resolveHuntHypothesis(), fromRule: `entity-pivot:${value}` })
    setView('hunt')
    close()
  }
  const openIncident = (id: string) => { selectIncident(id); setView('incidents'); close(); }
  const filterQueue = () => { setQueueSearch(value); setView('triage'); close(); }
  const viewOnWire = () => {
    pivotToWire(isIp ? `ip.addr == ${value}` : `frame contains "${value}"`)
    close()
  }
  const runIntel = () => { setIntelSeed({ value, from: 'entity-pivot' }); setView('intel'); close(); }
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200) } catch { /* clipboard unavailable */ }
  }

  const section = (
    title: ReactNode, count: number, icon: ReactNode, rows: ReactNode[], empty: string,
  ) => (
    <section className="border-t border-sd-line px-4 py-3">
      <div className="mb-2 flex items-center gap-1.5">
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid">{title}</span>
        <span className="ml-auto font-mono text-[10px] tabular-nums text-sd-sec-mid">{count}</span>
      </div>
      {rows.length ? (
        <div className="space-y-1.5">{rows}</div>
      ) : (
        <p className="text-[10px] leading-relaxed text-sd-sec-mid">{empty}</p>
      )}
    </section>
  )

  const drawer = (
    <>
      {/* backdrop — click to dismiss, lets the ops screen stay readable */}
      <div className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px]" onClick={close} aria-hidden />
      <aside
        role="dialog" aria-label={`Entity pivot — ${value}`}
        className="fixed bottom-0 right-0 top-0 z-[71] flex w-[min(400px,92vw)] flex-col border-l border-sd-line bg-sd-surface shadow-[var(--shadow-elevated)]"
      >
        {/* header — identity */}
        <div className="flex items-start gap-2.5 border-b border-sd-line px-4 py-3.5">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md border border-sd-line bg-sd-base text-sd-cobalt-text">
            <meta.icon className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-sd-sec-mid">
              <Lens k="entity-pivot">{meta.label} · entity pivot</Lens>
            </div>
            <div className="truncate font-mono text-[13px] font-bold text-sd-ink" title={value}>{value}</div>
          </div>
          <button onClick={copy} title="Copy value" className="rounded p-1.5 text-sd-sec-mid hover:bg-sd-base hover:text-sd-ink">
            <Copy className={cn('h-3.5 w-3.5', copied && 'text-sd-sevlow-deep')} />
          </button>
          <button onClick={close} aria-label="Close entity pivot" className="rounded p-1.5 text-sd-sec-mid hover:bg-sd-base hover:text-sd-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* cross-module actions */}
        <div className="flex flex-wrap gap-1.5 border-b border-sd-line px-4 py-2.5">
          <button onClick={filterQueue} className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-base px-2 py-1 text-[10px] font-semibold text-sd-ink-2 hover:border-sd-cobalt-deep hover:text-sd-cobalt-text">
            <Filter className="h-3 w-3" /> Filter queue
          </button>
          <button onClick={viewOnWire} className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-base px-2 py-1 text-[10px] font-semibold text-sd-ink-2 hover:border-sd-cobalt-deep hover:text-sd-cobalt-text">
            <Network className="h-3 w-3" /> View on wire
          </button>
          <button onClick={runIntel} className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-base px-2 py-1 text-[10px] font-semibold text-sd-ink-2 hover:border-sd-cobalt-deep hover:text-sd-cobalt-text">
            <Globe className="h-3 w-3" /> Run in Intel
          </button>
          <button onClick={openHunt} title="Open the hunt board — its hypothesis generator works this same live pool" className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-base px-2 py-1 text-[10px] font-semibold text-sd-ink-2 hover:border-sd-cobalt-deep hover:text-sd-cobalt-text">
            <Target className="h-3 w-3" /> Open in Hunt
          </button>
        </div>

        {/* cross-module timeline */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* v113 — XDR merged timeline: every domain's sightings for this
              entity in one time-ordered narrative (XDR correlation view) */}
          {section(
            'XDR merged timeline', xdrTimeline.timeline.length, <Boxes className="h-3.5 w-3.5 text-sd-sec-mid" />,
            xdrTimeline.timeline.map((r, i) => (
              <div key={`${r.t}-${i}`} className="flex items-start gap-1.5 rounded border border-sd-line bg-sd-base px-2 py-1.5 text-[10px] leading-snug">
                <span className={`shrink-0 bevel-tag px-1 py-0.5 text-[9px] font-bold uppercase ${DOMAIN_TONE[r.domain] ?? 'bg-sd-line text-sd-sec-strong'}`}>{r.domain}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-mono text-[9px] text-sd-sec-mid">{new Date(r.t).toISOString().replace('T', ' ').substring(0, 19)}Z</span>
                  <span className="mt-0.5 block truncate text-sd-ink-2" title={r.detail}>{r.detail}</span>
                </span>
              </div>
            )),
            'No cross-domain sightings to merge yet.',
          )}
          {section(
            'Live alerts', alertRows.length, <Database className="h-3.5 w-3.5 text-sd-sec-mid" />,
            alertRows.map((a) => (
              <button
                key={a.id} onClick={() => openTriage(a.id)}
                className="block w-full rounded border border-sd-line bg-sd-base px-2 py-1.5 text-left hover:border-sd-cobalt-deep"
              >
                <span className="flex items-center gap-1.5">
                  <SeverityBadge s={a.severity} />
                  <span className="font-mono text-[9px] text-sd-sec-mid">{a.id}</span>
                  <span className="ml-auto text-[9px] text-sd-sec-mid">{timeAgo(a.createdAt)}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-sd-ink-2">{a.title}</span>
              </button>
            )),
            isIp ? 'No live alert carries this IP right now (rolling retention applies).' : 'No live alert mentions this value right now (rolling retention applies).',
          )}
          {section(
            <><Lens k="mitre">MITRE ATT&CK</Lens> coverage</>, mitreHeat.rows.length, <Flame className="h-3.5 w-3.5 text-sd-sec-mid" />,
            mitreHeat.rows.map(([tactic, cell]) => {
              const ratio = mitreHeat.max ? cell.count / mitreHeat.max : 0
              const heatCls = ratio >= 0.75
                ? 'border-sd-sevcrit/60 bg-sd-sevcrit/20'
                : ratio >= 0.4
                  ? 'border-sd-sevcrit/40 bg-sd-sevcrit/12'
                  : 'border-sd-sevcrit/20 bg-sd-sevcrit/5'
              return (
              <div
                key={tactic}
                title={`${cell.count} alert(s) · techniques: ${[...cell.techniques].join(', ') || 'unmapped'}`}
                className={cn('flex items-center justify-between gap-2 rounded border px-2 py-1.5', heatCls)}
              >
                <span className="truncate text-[10px] font-semibold text-sd-ink-2">{tactic}</span>
                <span className="shrink-0 font-mono text-[9px] text-sd-sec-mid">
                  {cell.count}× {cell.techniques.size ? `· ${[...cell.techniques].slice(0, 3).join(' ')}` : ''}
                </span>
              </div>
              )
            }),
            'No ATT&CK-mapped activity for this entity yet.',
          )}
          {section(
            'Hunt-grade signals', huntRows.length, <Target className="h-3.5 w-3.5 text-sd-sec-mid" />,
            huntRows.map(({ a, queries }) => (
              <button
                key={a.id} onClick={() => openTriage(a.id)}
                className="block w-full rounded border border-sd-line bg-sd-base px-2 py-1.5 text-left hover:border-sd-cobalt-deep"
              >
                <span className="flex items-center gap-1.5">
                  <SeverityBadge s={a.severity} />
                  <span className="truncate text-[11px] leading-snug text-sd-ink-2">{a.title}</span>
                </span>
                {queries.length ? (
                  <span className="mt-1 block truncate font-mono text-[9px] text-sd-sec-mid" title={`${queries[0].engine} — ${queries[0].finds}`}>
                    {queries[0].label}: {queries[0].query}
                  </span>
                ) : null}
              </button>
            )),
            'Nothing hunt-grade (L3-suitable) references this entity right now.',
          )}
          {section(
            'Incidents', incidentRows.length, <Building2 className="h-3.5 w-3.5 text-sd-sec-mid" />,
            incidentRows.map((i) => (
              <button
                key={i.id} onClick={() => openIncident(i.id)}
                className="block w-full rounded border border-sd-line bg-sd-base px-2 py-1.5 text-left hover:border-sd-cobalt-deep"
              >
                <span className="flex items-center gap-1.5">
                  <SeverityBadge s={i.severity} />
                  <span className="truncate text-[11px] font-semibold text-sd-ink-2">{i.title}</span>
                  <span className="ml-auto shrink-0 text-[9px] text-sd-sec-mid">{i.status}</span>
                </span>
              </button>
            )),
            'No incident case links to this entity yet.',
          )}
          {section(
            'Wire packets', packetRows.length, <Box className="h-3.5 w-3.5 text-sd-sec-mid" />,
            packetRows.map((p) => (
              <button
                key={`${p.no}-${p.t}`} onClick={() => { pivotToWire(`ip.src == ${p.src} && ip.dst == ${p.dst}`); close() }}
                className="block w-full rounded border border-sd-line bg-sd-base px-2 py-1.5 text-left font-mono text-[10px] text-sd-ink-2 hover:border-sd-cobalt-deep"
              >
                <span className="flex items-center gap-1.5">
                  <span className="shrink-0 text-sd-sec-mid">#{p.no}</span>
                  <span className="shrink-0 font-bold uppercase text-sd-cobalt-text">{p.proto}</span>
                  <span className="truncate">{p.src}:{p.sport} <ArrowRight className="inline h-2.5 w-2.5 text-sd-sec-mid" /> {p.dst}:{p.dport}</span>
                  {p.ioc ? <span className="ml-auto shrink-0 rounded bg-sev-critical/15 px-1 text-[9px] font-bold uppercase text-sev-critical">ioc</span> : null}
                </span>
                <span className="mt-0.5 block truncate text-[9px] text-sd-sec-mid">{p.info}</span>
              </button>
            )),
            isIp ? 'No captured frame to/from this IP in the current ring.' : 'No captured frame mentions this value in the current ring.',
          )}
        </div>

        {/* footer — coverage line */}
        <div className="border-t border-sd-line px-4 py-2 text-[9px] text-sd-sec-mid">
          {alertRows.length + incidentRows.length + packetRows.length > 0
            ? `${alertRows.length} alert${alertRows.length === 1 ? '' : 's'} · ${incidentRows.length} incident${incidentRows.length === 1 ? '' : 's'} · ${packetRows.length} packet${packetRows.length === 1 ? '' : 's'} across modules — newest first`
            : 'No cross-module hits — a clean indicator so far. Intel lookup adds external context.'}
        </div>
      </aside>
    </>
  )

  // portal: overlays every module without any layout parent constraint
  if (typeof document === 'undefined' || !mounted) return null
  if (!pivot) return null
  return createPortal(drawer, document.body)
}

/** small helper for click-affordance styling on entity cells */
export function entityCellClass(extra?: string): string {
  return cn('cursor-pointer hover:text-sd-cobalt-text hover:underline decoration-dotted underline-offset-2', extra)
}
