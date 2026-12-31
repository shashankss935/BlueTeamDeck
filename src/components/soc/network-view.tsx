'use client'

// ============================================================
// SOC Simulator — Network Monitor v2 (v14)
// Zeek / Security Onion-grade passive analysis: flow table,
// top talkers, DNS monitoring, IDS signature hits, port
// distribution, IOC cross-flagging and CSV export.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { KpiCard, Panel, EmptyState } from './bits'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type {  NetworkAnalystData  } from '@/lib/soc/ai-task-types'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, Network, Zap, Radio, Download,
  Globe2, ShieldAlert, Siren, Globe, Radar,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { IOCS } from '@/lib/soc/intel'
// BATCH 8: the flow/DNS/IDS parsers live in the shared lib now — the
// same bytes the view ran before, extracted so direct tests can pin
// them (the audit's "client regex parsers untested" gap).
import { isPrivate, iocFor, parseFlow, parseDns, parseIds, type Flow, type DnsQuery, type IdsHit } from '@/lib/soc/shared/net-parsers'

const LOG_SOURCES = ['all', 'firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'] as const

const PORT_NAMES: Record<string, string> = {
  '21': 'FTP', '22': 'SSH', '23': 'Telnet', '25': 'SMTP', '53': 'DNS', '80': 'HTTP',
  '443': 'HTTPS', '445': 'SMB', '1433': 'MSSQL', '3306': 'MySQL', '3389': 'RDP',
  '5900': 'VNC', '61616': 'ActiveMQ', '8080': 'HTTP-alt', '8443': 'HTTPS-alt', '9092': 'Kafka',
}

const PORT_RISK: Record<string, string> = {
  '23': 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit', // telnet — plaintext
  '445': 'bg-sd-orange-btn/15 text-sd-orange-btn', // SMB — EternalBlue / lateral movement
  '3389': 'bg-sd-orange-btn/15 text-sd-orange-btn', // RDP — brute-force magnet
  '5900': 'bg-sd-orange-btn/15 text-sd-orange-btn', // VNC
  '22': 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh',
}

// (isPrivate / iocFor / parseFlow / parseDns / parseIds live in lib/soc/shared/net-parsers.ts — imported above.)

function downloadCsv(name: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

export function NetworkView() {
  const { netHistory, logLines, engine, alerts, autoFeed, streamOnline, setView } = useSoc(
    useShallow((s) => ({ netHistory: s.netHistory, logLines: s.logLines, engine: s.engine, alerts: s.alerts, autoFeed: s.autoFeed, streamOnline: s.streamOnline, setView: s.setView })),
  )
  const [filter, setFilter] = useState<(typeof LOG_SOURCES)[number]>('all')
  const logRef = useRef<HTMLDivElement>(null)

  // v206 NET HEARTBEAT — Network Monitor's dedicated telemetry poll
  // (src/app/api/soc/net/route.ts). The engine socket (1 s net:tick) and
  // the online-live SSE stream (2.5 s net events) are the primary feeds;
  // this 3 s poll is the belt-and-braces path that keeps the throughput
  // chart, flows, DNS, IDS and log stream advancing when BOTH push
  // channels are down (engineless host + stream reconnecting). Pure
  // deterministic snapshot — replace the rings, same merge rules as the
  // state-poll path.
  useEffect(() => {
    if (engine.connected) return // socket is authoritative
    let stop = false
    let busy = false
    const tick = async () => {
      if (stop || busy) return
      // v206 cost guard: while the online-live stream is delivering net
      // events every 2.5 s tick, this heartbeat fetch is pure duplicate
      // cost — stay armed, fetch nothing; the streamOnline dep re-arms
      // the fetches the moment the stream drops.
      if (streamOnline) return
      busy = true
      try {
        const r = await fetch('/api/soc/net', { cache: 'no-store' })
        if (!r.ok) return
        const snap = (await r.json()) as { active: boolean; netHistory?: typeof netHistory; logLines?: typeof logLines }
        if (!snap.active || stop) return
        useSoc.setState((s) => {
          if (s.engine.connected) return s // engine came back mid-fetch — socket wins
          const patch: Record<string, unknown> = {}
          if (Array.isArray(snap.netHistory)) patch.netHistory = snap.netHistory
          if (Array.isArray(snap.logLines)) patch.logLines = snap.logLines
          return { ...s, ...patch } as typeof s
        })
      } catch {
        /* heartbeat is best-effort */
      } finally {
        busy = false
      }
    }
    void tick()
    const t = setInterval(tick, 3000)
    return () => { stop = true; clearInterval(t) }
    // streamOnline: while the SSE stream is pushing net events every tick
    // the heartbeat skips its fetches (see the guard inside tick); the dep
    // re-arms them instantly when the stream drops.
  }, [engine.connected, streamOnline])

  const last = netHistory[netHistory.length - 1]
  const anomaly = last?.anomaly

  // v222 P1-10 zero-cliff fix: cold-start samples before the FIRST real
  // reading render as nulls, so the area chart never draws a fake cliff
  // from "no telemetry yet" at 0 Mbps up to live traffic — the line
  // starts where the data starts. Zeros AFTER the first real reading
  // stay zeros (a quiet wire is an honest reading, not a gap).
  const chartData = useMemo(() => {
    const raw = netHistory.map((n) => ({
      t: new Date(n.t).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
      in: n.inMbps, out: n.outMbps, pps: n.pps,
    }))
    const firstLive = raw.findIndex((p) => p.in > 0 || p.out > 0)
    if (firstLive <= 0) return raw
    return raw.map((p, i) => (i < firstLive ? { ...p, in: null, out: null } : p))
  }, [netHistory])

  // ---- parsed telemetry (recomputed on each log line, cheap at 1/s) ----
  const flows = useMemo(() => {
    const out: Flow[] = []
    for (let i = logLines.length - 1; i >= 0 && out.length < 120; i--) {
      const f = parseFlow(logLines[i])
      if (f) out.push(f)
    }
    return out.reverse()
  }, [logLines])

  const dnsQueries = useMemo(() => {
    const out: DnsQuery[] = []
    for (let i = logLines.length - 1; i >= 0 && out.length < 80; i--) {
      const q = parseDns(logLines[i])
      if (q) out.push(q)
    }
    return out.reverse()
  }, [logLines])

  const idsHits = useMemo(() => {
    const out: IdsHit[] = []
    for (let i = logLines.length - 1; i >= 0 && out.length < 60; i--) {
      const h = parseIds(logLines[i])
      if (h) out.push(h)
    }
    return out.reverse()
  }, [logLines])

  // ---- top talkers (external sources by total count — mirrors fw deny volume) ----
  const topTalkers = useMemo(() => {
    const agg = new Map<string, { ip: string; hits: number; denied: number; ports: Set<string>; ioc?: (typeof IOCS)[number] }>()
    for (const f of flows) {
      if (isPrivate(f.src)) continue
      const e = agg.get(f.src) ?? { ip: f.src, hits: 0, denied: 0, ports: new Set<string>() }
      e.hits += Math.max(1, f.count ?? 1)
      if (f.action === 'DENY') e.denied += Math.max(1, f.count ?? 1)
      if (f.dport !== '—') e.ports.add(f.dport)
      if (f.ioc) e.ioc = f.ioc
      agg.set(f.src, e)
    }
    return [...agg.values()]
      .map((e) => ({ ...e, ioc: e.ioc ?? iocFor(e.ip), portList: [...e.ports].slice(0, 4).join(', ') }))
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 8)
  }, [flows])

  // ---- destination port distribution ----
  const portData = useMemo(() => {
    const by = new Map<string, number>()
    for (const f of flows) {
      if (f.dport === '—') continue
      by.set(f.dport, (by.get(f.dport) ?? 0) + 1)
    }
    return [...by.entries()]
      .map(([port, count]) => ({ port: port in PORT_NAMES ? `${port} ${PORT_NAMES[port]}` : port, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7)
  }, [flows])

  // ---- intel-matched telemetry (the SOC money shot: which IOCs are live on the wire) ----
  const iocSightings = useMemo(() => {
    const map = new Map<string, { ioc: (typeof IOCS)[number]; kinds: Set<string>; last: number; refs: string[] }>()
    for (const f of flows) {
      const ioc = f.ioc ?? iocFor(f.src) ?? iocFor(f.dst)
      if (!ioc) continue
      const e = map.get(ioc.id) ?? { ioc, kinds: new Set<string>(), last: f.t, refs: [] }
      e.kinds.add('Firewall flow'); e.last = Math.max(e.last, f.t)
      if (f.src === ioc.value && e.refs.length < 3 && !e.refs.includes(f.dst)) e.refs.push(`→ ${f.dst}:${f.dport}`)
      map.set(ioc.id, e)
    }
    for (const q of dnsQueries) {
      if (!q.ioc) continue
      const e = map.get(q.ioc.id) ?? { ioc: q.ioc, kinds: new Set<string>(), last: q.t, refs: [] }
      e.kinds.add('DNS resolution'); e.last = Math.max(e.last, q.t)
      if (e.refs.length < 3 && !e.refs.includes(`query from ${q.client}`)) e.refs.push(`query from ${q.client}`)
      map.set(q.ioc.id, e)
    }
    for (const h of idsHits) {
      const ioc = iocFor(h.extIp)
      if (!ioc) continue
      const e = map.get(ioc.id) ?? { ioc, kinds: new Set<string>(), last: h.t, refs: [] }
      e.kinds.add('IDS signature'); e.last = Math.max(e.last, h.t)
      map.set(ioc.id, e)
    }
    return [...map.values()].sort((a, b) => b.last - a.last)
  }, [flows, dnsQueries, idsHits])

  // alerts that reference sighted IOCs — cross-view pivot
  const linkedAlerts = useMemo(() => {
    if (!iocSightings.length) return []
    const vals = new Set(iocSightings.map((s) => s.ioc.value))
    return alerts.filter((a) => !['Resolved'].includes(a.status) && (vals.has(a.srcIP) || vals.has(a.dstIP))).slice(0, 5)
  }, [iocSightings, alerts])

  const filteredLogs = useMemo(
    () => (filter === 'all' ? logLines : logLines.filter((l) => l.source === filter)),
    [logLines, filter],
  )

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [filteredLogs.length])

  const maxTalker = topTalkers[0]?.hits ?? 1
  const extFlows = flows.filter((f) => f.external).length
  const dnsMalRate = dnsQueries.length ? Math.round((dnsQueries.filter((q) => q.malicious).length / dnsQueries.length) * 100) : 0

  // v42: AI traffic analyst — digests the client-derived wire state
  // (flows / top talkers / DNS / IDS / IOC sightings are all parsed from
  // the engine log stream client-side, so the payload carries the digest)
  const analyst = useAiTask<NetworkAnalystData>('network-analyst')
  const askAnalyst = () => {
    void analyst.run({
      flows: flows.length,
      dns: dnsQueries.length,
      ids: idsHits.length,
      topTalkers: topTalkers.slice(0, 6).map((t) => ({ ip: t.ip, hits: t.hits, denied: t.denied, ports: [...t.ports].slice(0, 6) })),
      dnsHot: dnsQueries.slice(-8).map((q) => ({ qname: q.qname, qtype: q.qtype, client: q.client, malicious: q.malicious })),
      idsHits: idsHits.slice(-8).map((h) => ({ sigId: h.sigId, msg: h.msg })),
      iocs: iocSightings.slice(0, 8).map((s) => ({ value: s.ioc.value, kinds: [...s.kinds] })),
      anomaly: anomaly ?? undefined,
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-sd-ink">Network Monitor</h1>
          <p className="text-xs text-sd-sec-mid">
            Passive full-packet analysis à la Zeek / Security Onion — flows, DNS, IDS signatures and IOC cross-matching from the live sensor stream.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AiButton onClick={askAnalyst} busy={analyst.busy} label="AI traffic analyst" className="border-sd-sevhigh-btn/40 text-sd-sevhigh hover:border-sd-sevhigh/70 hover:text-sd-sevhigh-text" />
          <Button
            size="sm" variant="outline"
            className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh"
            disabled={!flows.length}
            onClick={() => downloadCsv(`flows-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`, [
              ['time', 'source_ip', 'src_port', 'dest_ip', 'dest_port', 'action', 'sensor', 'rule', 'count'],
              ...flows.map((f) => [new Date(f.t).toISOString(), f.src, f.sport, f.dst, f.dport, f.action, f.source, f.rule ?? '', String(f.count ?? 1)]),
            ])}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export flows (CSV)
          </Button>
          <div data-soc-guide="net.anomaly" className={cn('flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold', anomaly ? 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit' : 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint')}>
            {anomaly ? <Zap className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
            {anomaly ? 'Traffic anomaly in progress' : 'Baseline traffic'}
          </div>
        </div>
      </div>

      {/* v42: AI traffic analyst panel */}
      {analyst.data || analyst.error ? (
        <AiPanel
          title="AI traffic analyst"
          busy={analyst.busy}
          error={analyst.error}
          source={analyst.source}
          onRetry={askAnalyst}
          onClose={analyst.clear}
          note="grounded in the parsed wire"
        >
          {analyst.data ? (
            <div className="space-y-2.5">
              <p className="text-[11.5px] font-semibold text-sd-ink-2">{analyst.data.headline}</p>
              {analyst.data.findings.length ? (
                <div className="space-y-1.5">
                  {analyst.data.findings.map((f, i) => (
                    <div key={i} className="rounded border border-sd-line-soft/70 bg-sd-surface/40 px-2.5 py-1.5">
                      <div className="flex items-center gap-2">
                        <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase',
                          f.severity === 'high' ? 'bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft' : f.severity === 'medium' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'bg-sd-line-soft/50 text-sd-sec')}>{f.severity}</span>
                        <span className="text-[11px] font-semibold text-sd-ink-2">{f.title}</span>
                      </div>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-sd-sec-mid">{f.detail}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {analyst.data.pivots.length ? (
                <ul className="space-y-1">
                  {analyst.data.pivots.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-sd-sec">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sd-cobalt-deep" /> {p}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </AiPanel>
      ) : null}

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Inbound" value={`${last?.inMbps ?? 0} Mbps`} tone="text-sd-mint-text" icon={<ArrowDownToLine className="h-4 w-4 text-sd-mint/40" />} />
        <KpiCard label="Outbound" value={`${last?.outMbps ?? 0} Mbps`} tone="text-sd-sevhigh" icon={<ArrowUpFromLine className="h-4 w-4 text-sd-sevhigh-btn/40" />} />
        <KpiCard label="Packets/sec" value={`${last?.pps?.toLocaleString?.() ?? 0}`} icon={<Activity className="h-4 w-4 text-sd-sec-dim" />} />
        <KpiCard label="Active flows" value={`${last?.conns?.toLocaleString?.() ?? 0}`} icon={<Network className="h-4 w-4 text-sd-sec-dim" />} />
        <KpiCard label="External sources" value={extFlows} sub={`${flows.length} parsed flows`} icon={<Globe className="h-4 w-4 text-sd-sec-dim" />} />
        <KpiCard label="IOC sightings" value={iocSightings.length} tone={iocSightings.length ? 'text-sd-sevcrit' : 'text-sd-ink'} sub="intel-matched activity" icon={<Siren className={cn('h-4 w-4', iocSightings.length ? 'text-sd-sevcrit-btn-soft/60' : 'text-sd-sec-dim')} />} />
      </div>

      {/* throughput */}
      <Panel title="Throughput (live)" right={<span className="flex items-center gap-2 text-[10px] text-sd-sec-mid"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-cobalt-deep" />in</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-cobalt-mid" />out</span></span>}>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-sd-cobalt-deep)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-sd-cobalt-deep)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-sd-cobalt-mid)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-sd-cobalt-mid)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 9 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval={14} />
              <YAxis tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="in" stroke="var(--color-sd-cobalt-deep)" strokeWidth={1.5} fill="url(#gIn)" />
              <Area type="monotone" dataKey="out" stroke="var(--color-sd-cobalt-mid)" strokeWidth={1.5} fill="url(#gOut)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {/* IOC sightings — the intel-crossmatched layer */}
      <Panel
        title={
          <span className="flex items-center gap-2">
            <Siren className="h-4 w-4 text-sd-sevcrit" /> <span data-soc-guide="net.ioc-sightings">IOC sightings on the wire</span>
            <span className="text-[10px] font-normal text-sd-sec-mid">intel database × live telemetry cross-match</span>
          </span>
        }
        right={linkedAlerts.length ? (
          <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-sd-sec-mid hover:text-sd-sevhigh" onClick={() => setView('triage')}>
            {linkedAlerts.length} linked alert{linkedAlerts.length > 1 ? 's' : ''} → triage
          </Button>
        ) : null}
      >
        {iocSightings.length ? (
          <div className="space-y-2">
            {iocSightings.slice(0, 6).map(({ ioc, kinds, last: seen, refs }) => (
              <div key={ioc.id} className="rounded-lg border border-sd-sevcrit-btn-soft/25 bg-sd-sevcrit-btn-soft/[0.04] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-sd-sevcrit" />
                  <span className="font-mono text-xs font-bold text-sd-sevcrit">{ioc.value}</span>
                  <span className="rounded bg-sd-sevcrit-btn-soft/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sevcrit">{ioc.type}</span>
                  {ioc.tags.slice(0, 3).map((t) => <span key={t} className="rounded bg-sd-line px-1.5 py-0.5 text-[9px] text-sd-sec">{t}</span>)}
                  <span className="ml-auto text-[10px] text-sd-sec-mid">{kinds.size > 1 ? [...kinds].join(' + ') : [...kinds][0]} · seen {new Date(seen).toLocaleTimeString([], { hour12: false })}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-sd-sec-mid">
                  <span>campaign: <span className="font-semibold text-sd-sevhigh/90">{ioc.campaign}</span></span>
                  <span>source: {ioc.source}</span>
                  {refs.slice(0, 2).map((r, i) => <span key={`${ioc.id}-ref-${i}`} className="font-mono">{r}</span>)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Radar className="h-8 w-8" />}
            title="No intel-matched activity in the current buffer"
            hint="The sensor keeps the last ~100 lines. When a known-bad IP or domain appears in firewall, DNS or IDS telemetry it is flagged here against the IOC database automatically."
          />
        )}
      </Panel>

      {/* talkers + ports + dns + ids */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title={<span data-soc-guide="net.top-talkers">Top talkers (external → internal)</span>}>
          {topTalkers.length ? (
            <ScrollArea className="max-h-72 pr-1">
              <div className="space-y-1.5">
                {topTalkers.map((t) => (
                  <div key={t.ip} className="rounded border border-sd-line/70 bg-sd-surface/50 px-2.5 py-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-sd-ink-2">{t.ip}</span>
                      {t.ioc ? <span className="rounded bg-sd-sevcrit-btn-soft/15 px-1 py-px text-[8px] font-bold uppercase text-sd-sevcrit">IOC · {t.ioc.campaign}</span> : null}
                      <span className="ml-auto font-mono text-sd-sec-mid">{t.hits} hits · {t.denied} denied</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-sd-line">
                        <div
                          className={cn('h-full rounded-full', t.ioc ? 'bg-sd-sevcrit' : t.denied / Math.max(1, t.hits) > 0.8 ? 'bg-sd-orange-btn' : 'bg-sd-mint')}
                          style={{ width: `${Math.max(6, (t.hits / maxTalker) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[9px] text-sd-sec-dim">ports {t.portList || '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <EmptyState title="Waiting for flow telemetry" hint="Firewall and proxy sensors populate this within seconds of connecting." />
          )}
        </Panel>

        <Panel title="Destination port activity">
          {portData.length ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={portData} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="port" width={104} tick={{ fill: 'var(--chart-tick-strong)', fontSize: 10, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} cursor={{ fill: 'var(--chart-cursor)' }} />
                  <Bar dataKey="count" fill="var(--color-sd-orange-btn)" radius={[0, 3, 3, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No destination ports parsed yet" />
          )}
        </Panel>

        <Panel
          title={<span data-soc-guide="net.dns" className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-sd-mint" /> DNS query monitor</span>}
          right={<span className="text-[10px] text-sd-sec-mid">{dnsQueries.length} queries · <span className={dnsMalRate ? 'text-sd-sevcrit' : ''}>{dnsMalRate}% malicious</span></span>}
        >
          {dnsQueries.length ? (
            <ScrollArea className="max-h-64 pr-1">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-sd-line text-[9px] uppercase tracking-wider text-sd-sec-dim">
                    <th className="pb-1.5 pr-2 font-semibold">Client</th>
                    <th className="pb-1.5 pr-2 font-semibold">Query</th>
                    <th className="pb-1.5 pr-2 font-semibold">Type</th>
                    <th className="pb-1.5 font-semibold">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {dnsQueries.slice(-25).reverse().map((q, i) => (
                    <tr key={`${q.t}-${i}`} className={cn('border-b border-sd-line/50 font-mono', q.malicious ? 'bg-sd-sevcrit-btn-soft/[0.05]' : '')}>
                      <td className="py-1.5 pr-2 text-sd-sec-mid">{q.client}</td>
                      <td className={cn('py-1.5 pr-2 truncate max-w-[220px]', q.malicious ? 'font-bold text-sd-sevcrit' : 'text-sd-sec-strong')}>{q.qname}</td>
                      <td className="py-1.5 pr-2 text-sd-sec-dim">{q.qtype}</td>
                      <td className="py-1.5">
                        {q.malicious ? (
                          <span className="rounded bg-sd-sevcrit-btn-soft/15 px-1 py-px text-[9px] font-bold text-sd-sevcrit">KNOWN-BAD · {q.ioc?.campaign}</span>
                        ) : (
                          <span className="text-sd-sec-dim">no hits</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          ) : (
            <EmptyState title="DNS sensor warming up" hint="Resolver telemetry streams every few seconds." />
          )}
        </Panel>

        <Panel title="IDS signature hits (Emerging Threats ruleset)">
          {idsHits.length ? (
            <ScrollArea className="max-h-64 pr-1">
              <div className="space-y-1">
                {idsHits.slice(-20).reverse().map((h, i) => (
                  <div key={`${h.t}-${i}`} className="flex items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/50 px-2 py-1.5 font-mono text-[10px]">
                    <span className="rounded bg-sd-line px-1 py-px text-[9px] font-bold text-sd-sevhigh-text">{h.sigId}</span>
                    <span className="min-w-0 flex-1 truncate text-sd-sec">{h.msg}</span>
                    <span className="shrink-0 text-sd-sec-dim">{h.extIp} → {h.intIp}</span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <EmptyState title="No IDS events in buffer" hint="The ET-open sensor emits informational signature hits continuously." />
          )}
        </Panel>
      </div>

      {/* connection table + log stream */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title={<span data-soc-guide="net.flows">Connection table (derived from firewall/proxy telemetry)</span>}>
          {flows.length ? (
            <ScrollArea className="max-h-80 pr-1">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-sd-line text-[9px] uppercase tracking-wider text-sd-sec-dim">
                    <th className="pb-1.5 pr-2 font-semibold">Time</th>
                    <th className="pb-1.5 pr-2 font-semibold">Source</th>
                    <th className="pb-1.5 pr-2 font-semibold">Destination</th>
                    <th className="pb-1.5 pr-2 font-semibold">Sensor</th>
                    <th className="pb-1.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {flows.slice(-40).reverse().map((c, i) => (
                    <tr key={i} className={cn('border-b border-sd-line/50 font-mono', c.ioc ? 'bg-sd-sevcrit-btn-soft/[0.05]' : '')}>
                      <td className="py-1.5 pr-2 text-sd-sec-dim">{new Date(c.t).toLocaleTimeString([], { hour12: false })}</td>
                      <td className={cn('py-1.5 pr-2', c.ioc?.value === c.src ? 'font-bold text-sd-sevcrit' : 'text-sd-sec-strong')}>{c.src}<span className="text-sd-sec-dim">:{c.sport}</span></td>
                      <td className={cn('py-1.5 pr-2', c.ioc?.value === c.dst ? 'font-bold text-sd-sevcrit' : 'text-sd-sec-strong')}>{c.dst}<span className="text-sd-sec-dim">:{c.dport}</span></td>
                      <td className="py-1.5 pr-2 text-sd-sec-dim">{c.source}</td>
                      <td className="py-1.5">
                        <span className={cn('rounded px-1 py-px text-[9px] font-bold', c.action === 'DENY' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : c.action === 'ALLOW' ? 'bg-sd-mint/15 text-sd-mint' : 'bg-sd-sec-mid/15 text-sd-sec')}>
                          {c.action}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          ) : (
            <EmptyState title="No parsed connections yet" hint="Firewall and proxy telemetry populate this table within seconds." />
          )}
        </Panel>

        <Panel
          title="Live log stream"
          right={
            <div className="flex flex-wrap gap-1">
              {LOG_SOURCES.map((s) => (
                <button
                  key={s} onClick={() => setFilter(s)}
                  className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors', filter === s ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec-mid hover:text-sd-sec-strong')}
                >
                  {s}
                </button>
              ))}
            </div>
          }
        >
          <div ref={logRef} className="max-h-80 overflow-y-auto rounded-md border border-[#20304E] bg-black/60 p-2 font-mono text-[10px] leading-relaxed">
            {filteredLogs.length ? (
              filteredLogs.map((l, i) => {
                const bad = l.source === 'dns' && /qname=/.test(l.text) && iocFor(/qname=([\w.-]+)/.exec(l.text)?.[1] ?? '')
                return (
                  <div key={`${l.t}-${i}`} className={cn('whitespace-nowrap', bad ? 'rounded bg-sd-sevcrit-btn-soft/10' : '')}>
                    <span className={cn('mr-1.5 font-bold', l.source === 'firewall' ? 'text-sd-sevcrit' : l.source === 'dns' ? 'text-[#6ee7b7]' : l.source === 'proxy' ? 'text-[#fcd34d]' : l.source === 'windows' ? 'text-[#8cc6ff]' : l.source === 'edr' ? 'text-[#c084fc]' : 'text-[#9DAAC6]')}>
                      [{l.source}]
                    </span>
                    <span className={bad ? 'font-bold text-[#fca5a5]' : 'text-[#9DAAC6]'}>{l.text}</span>
                    {bad ? <span className="ml-1.5 rounded bg-sd-sevcrit-btn-soft/15 px-1 text-[8px] font-bold uppercase text-[#fca5a5]">IOC</span> : null}
                  </div>
                )
              })
            ) : (
              <div className="p-4 text-center text-[#64798D]">
                {engine.connected ? 'Stream connected — waiting for events…' : autoFeed?.active ? 'HTTP feed connected — waiting for events…' : 'No telemetry source — connect the engine or enable the auto feed.'}
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-sd-sec-dim">
            {engine.connected ? (
              <>
                <Radio className="h-3 w-3 text-sd-mint" /> streaming from detection engine · {filteredLogs.length} lines buffered
              </>
            ) : autoFeed?.active || logLines.length ? (
              <>
                <Radio className="h-3 w-3 text-sd-mint" /> streaming over HTTP feed (no companion engine) · {filteredLogs.length} lines buffered
              </>
            ) : (
              <>
                <Radio className="h-3 w-3 text-sd-sec-mid" /> no telemetry source · {filteredLogs.length} lines buffered
                <span className="text-sd-sevcrit">· engine disconnected</span>
              </>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}
