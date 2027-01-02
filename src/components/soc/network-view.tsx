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
  Globe2, ShieldAlert, Siren, Globe, Radar, Pause, Play, Search, X, FileCode2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { IOCS } from '@/lib/soc/intel'
import { csvRow } from '@/lib/soc/shared/csv'
import { PacketCapture } from './packet-capture'
// BATCH 8: the flow/DNS/IDS parsers live in the shared lib now — the
// same bytes the view ran before, extracted so direct tests can pin
// them (the audit's "client regex parsers untested" gap).
import { isPrivate, iocFor, parseFlow, parseDns, parseIds, type Flow, type DnsQuery, type IdsHit } from '@/lib/soc/shared/net-parsers'

const LOG_SOURCES = ['all', 'firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'] as const
type NetTab = 'overview' | 'pcap' | 'logs'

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

function downloadCsv(name: string, rows: unknown[][]) {
  const csv = rows.map((r) => csvRow(r)).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

function downloadJson(name: string, payload: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

function exportStamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
}

export function NetworkView() {
  const { netHistory, logLines, engine, alerts, autoFeed, streamOnline, setView, openEntityPivot, wireFilterSeed } = useSoc(
    useShallow((s) => ({
      netHistory: s.netHistory,
      logLines: s.logLines,
      engine: s.engine,
      alerts: s.alerts,
      autoFeed: s.autoFeed,
      streamOnline: s.streamOnline,
      setView: s.setView,
      openEntityPivot: s.openEntityPivot,
      wireFilterSeed: s.wireFilterSeed,
    })),
  )
  const [tab, setTab] = useState<NetTab>('overview')
  const [filter, setFilter] = useState<(typeof LOG_SOURCES)[number]>('all')
  const [search, setSearch] = useState('')
  const [paused, setPaused] = useState(false)
  const [frozenLogs, setFrozenLogs] = useState<typeof logLines | null>(null)
  const [frozenNet, setFrozenNet] = useState<typeof netHistory | null>(null)
  const [pivotForPcap, setPivotForPcap] = useState<string | null>(null)
  const logRef = useRef<HTMLDivElement>(null)

  // Consume cross-module wire filter pivots directly into the PacketCapture tab
  useEffect(() => {
    if (wireFilterSeed) {
      setPivotForPcap(wireFilterSeed)
      setTab('pcap')
      useSoc.setState({ wireFilterSeed: null })
    }
  }, [wireFilterSeed])

  const togglePause = () => {
    setPaused((p) => {
      if (!p) {
        setFrozenLogs(logLines)
        setFrozenNet(netHistory)
      } else {
        setFrozenLogs(null)
        setFrozenNet(null)
      }
      return !p
    })
  }

  const activeNetHistory = paused ? (frozenNet ?? netHistory) : netHistory
  const activeLogLines = paused ? (frozenLogs ?? logLines) : logLines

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
  }, [engine.connected, streamOnline])

  const last = activeNetHistory[activeNetHistory.length - 1]
  const anomaly = last?.anomaly

  // v222 P1-10 zero-cliff fix: cold-start samples before the FIRST real
  // reading render as nulls, so the area chart never draws a fake cliff
  // from "no telemetry yet" at 0 Mbps up to live traffic — the line
  // starts where the data starts. Zeros AFTER the first real reading
  // stay zeros (a quiet wire is an honest reading, not a gap).
  const chartData = useMemo(() => {
    const raw = activeNetHistory.map((n) => ({
      t: new Date(n.t).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
      in: n.inMbps, out: n.outMbps, pps: n.pps,
    }))
    const firstLive = raw.findIndex((p) => p.in > 0 || p.out > 0)
    if (firstLive <= 0) return raw
    return raw.map((p, i) => (i < firstLive ? { ...p, in: null, out: null } : p))
  }, [activeNetHistory])

  const qLower = search.trim().toLowerCase()

  // ---- parsed telemetry (recomputed on each log line, cheap at 1/s) ----
  const flows = useMemo(() => {
    const out: Flow[] = []
    for (let i = activeLogLines.length - 1; i >= 0 && out.length < 120; i--) {
      const f = parseFlow(activeLogLines[i])
      if (f) out.push(f)
    }
    return out.reverse()
  }, [activeLogLines])

  const filteredFlows = useMemo(() => {
    if (!qLower) return flows
    return flows.filter((f) =>
      f.src.toLowerCase().includes(qLower)
      || f.dst.toLowerCase().includes(qLower)
      || f.dport.includes(qLower)
      || f.source.toLowerCase().includes(qLower)
      || (f.rule ?? '').toLowerCase().includes(qLower)
      || (f.ioc?.value ?? '').toLowerCase().includes(qLower),
    )
  }, [flows, qLower])

  const dnsQueries = useMemo(() => {
    const out: DnsQuery[] = []
    for (let i = activeLogLines.length - 1; i >= 0 && out.length < 80; i--) {
      const q = parseDns(activeLogLines[i])
      if (q) out.push(q)
    }
    return out.reverse()
  }, [activeLogLines])

  const filteredDns = useMemo(() => {
    if (!qLower) return dnsQueries
    return dnsQueries.filter((q) =>
      q.client.toLowerCase().includes(qLower)
      || q.qname.toLowerCase().includes(qLower)
      || q.qtype.toLowerCase().includes(qLower),
    )
  }, [dnsQueries, qLower])

  const idsHits = useMemo(() => {
    const out: IdsHit[] = []
    for (let i = activeLogLines.length - 1; i >= 0 && out.length < 60; i--) {
      const h = parseIds(activeLogLines[i])
      if (h) out.push(h)
    }
    return out.reverse()
  }, [activeLogLines])

  const filteredIds = useMemo(() => {
    if (!qLower) return idsHits
    return idsHits.filter((h) =>
      h.sigId.toLowerCase().includes(qLower)
      || h.msg.toLowerCase().includes(qLower)
      || h.extIp.toLowerCase().includes(qLower)
      || h.intIp.toLowerCase().includes(qLower),
    )
  }, [idsHits, qLower])

  // ---- top talkers (external sources by total count — mirrors fw deny volume) ----
  const topTalkers = useMemo(() => {
    const agg = new Map<string, { ip: string; hits: number; denied: number; ports: Set<string>; ioc?: (typeof IOCS)[number] }>()
    for (const f of filteredFlows) {
      if (isPrivate(f.src)) continue
      const e = agg.get(f.src) ?? { ip: f.src, hits: 0, denied: 0, ports: new Set<string>() }
      e.hits += Math.max(1, f.count ?? 1)
      if (f.action === 'DENY') e.denied += Math.max(1, f.count ?? 1)
      if (f.dport !== '—') e.ports.add(f.dport)
      if (f.ioc) e.ioc = f.ioc
      agg.set(f.src, e)
    }
    return [...agg.values()]
      .map((e) => ({ ...e, ioc: e.ioc ?? iocFor(e.ip), portList: [...e.ports].slice(0, 4).join(', '), rawPorts: [...e.ports].slice(0, 4) }))
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 8)
  }, [filteredFlows])

  // ---- destination port distribution ----
  const portData = useMemo(() => {
    const by = new Map<string, number>()
    for (const f of filteredFlows) {
      if (f.dport === '—') continue
      by.set(f.dport, (by.get(f.dport) ?? 0) + 1)
    }
    return [...by.entries()]
      .map(([port, count]) => ({ rawPort: port, port: port in PORT_NAMES ? `${port} ${PORT_NAMES[port]}` : port, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7)
  }, [filteredFlows])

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

  // alerts that reference sighted IOCs (IP + DNS domain) — cross-view pivot
  const linkedAlerts = useMemo(() => {
    if (!iocSightings.length) return []
    const vals = new Set(iocSightings.map((s) => s.ioc.value.toLowerCase()))
    return alerts.filter((a) => {
      if (a.status === 'Resolved') return false
      if (vals.has(a.srcIP.toLowerCase()) || vals.has(a.dstIP.toLowerCase())) return true
      const raw = `${a.title} ${a.rawLog ?? ''}`.toLowerCase()
      for (const v of vals) {
        if (v.includes('.') && !/^\d/.test(v) && raw.includes(v)) return true
      }
      return false
    }).slice(0, 5)
  }, [iocSightings, alerts])

  const filteredLogs = useMemo(
    () => activeLogLines.filter((l) => {
      if (filter !== 'all' && l.source !== filter) return false
      if (qLower && !l.text.toLowerCase().includes(qLower) && !l.source.toLowerCase().includes(qLower)) return false
      return true
    }),
    [activeLogLines, filter, qLower],
  )

  useEffect(() => {
    if (!paused && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [filteredLogs.length, paused])

  const maxTalker = topTalkers[0]?.hits ?? 1
  const extFlows = filteredFlows.filter((f) => f.external).length
  const dnsMalRate = filteredDns.length ? Math.round((filteredDns.filter((q) => q.malicious).length / filteredDns.length) * 100) : 0

  const pivotEntity = (kind: 'ip' | 'domain', value: string) => {
    if (!value || value === '—') return
    openEntityPivot({ kind, value })
  }

  // v42: AI traffic analyst — digests the client-derived wire state
  const analyst = useAiTask<NetworkAnalystData>('network-analyst')
  const askAnalyst = () => {
    void analyst.run({
      flows: flows.length,
      dns: dnsQueries.length,
      ids: idsHits.length,
      topTalkers: topTalkers.slice(0, 6).map((t) => ({ ip: t.ip, hits: t.hits, denied: t.denied, ports: t.rawPorts })),
      dnsHot: dnsQueries.slice(-8).map((q) => ({ qname: q.qname, qtype: q.qtype, client: q.client, malicious: q.malicious })),
      idsHits: idsHits.slice(-8).map((h) => ({ sigId: h.sigId, msg: h.msg })),
      iocs: iocSightings.slice(0, 8).map((s) => ({ value: s.ioc.value, kinds: [...s.kinds] })),
      anomaly: anomaly ?? undefined,
    })
  }

  const renderLogStreamPanel = (tall: boolean) => (
    <Panel
      title="Live log stream"
      right={
        <div className="flex flex-wrap gap-1">
          {LOG_SOURCES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors', filter === s ? 'bg-sd-cobalt text-sd-base' : 'bg-sd-line text-sd-sec-mid hover:text-sd-sec-strong')}
            >
              {s}
            </button>
          ))}
        </div>
      }
    >
      <div
        ref={logRef}
        className={cn('overflow-y-auto rounded-md border border-sd-line bg-sd-surface-deep p-2 font-mono text-[10px] leading-relaxed', tall ? 'max-h-[560px]' : 'max-h-80')}
      >
        {filteredLogs.length ? (
          filteredLogs.map((l, i) => {
            const bad = l.source === 'dns' && /qname=/.test(l.text) && iocFor(/qname=([\w.-]+)/.exec(l.text)?.[1] ?? '')
            return (
              <div key={`${l.t}-${i}`} className={cn('whitespace-nowrap', bad ? 'rounded bg-sd-sevcrit-btn-soft/10' : '')}>
                <span className={cn(
                  'mr-1.5 font-bold',
                  l.source === 'firewall' ? 'text-sd-sevcrit'
                    : l.source === 'dns' ? 'text-sd-mint-text'
                      : l.source === 'proxy' ? 'text-sd-sevhigh-text'
                        : l.source === 'windows' ? 'text-sd-cobalt'
                          : l.source === 'edr' ? 'text-sd-accent-soft'
                            : 'text-sd-sec',
                )}>
                  [{l.source}]
                </span>
                <span className={bad ? 'font-bold text-sd-sevcrit-soft' : 'text-sd-sec'}>{l.text}</span>
                {bad ? <span className="ml-1.5 rounded bg-sd-sevcrit-btn-soft/15 px-1 text-[8px] font-bold uppercase text-sd-sevcrit-soft">IOC</span> : null}
              </div>
            )
          })
        ) : (
          <div className="p-4 text-center text-sd-sec-dim">
            {engine.connected ? 'Stream connected — waiting for events…' : autoFeed?.active ? 'HTTP feed connected — waiting for events…' : 'No telemetry source — connect the engine or enable the auto feed.'}
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-sd-sec-dim">
        {paused ? (
          <>
            <Pause className="h-3 w-3 text-sd-sevhigh" /> stream paused · {filteredLogs.length} lines frozen
          </>
        ) : engine.connected ? (
          <>
            <Radio className="h-3 w-3 text-sd-mint" /> streaming from detection engine · {filteredLogs.length} lines buffered
          </>
        ) : autoFeed?.active || activeLogLines.length ? (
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
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-sd-ink">Network Monitor</h1>
          <p className="text-xs text-sd-sec-mid">
            Passive full-packet analysis à la Zeek / Security Onion — flows, DNS, IDS signatures, Wireshark-grade packet capture, and IOC cross-matching.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AiButton onClick={askAnalyst} busy={analyst.busy} label="AI traffic analyst" className="border-sd-sevhigh-btn/40 text-sd-sevhigh hover:border-sd-sevhigh/70 hover:text-sd-sevhigh-text" />
          <Button
            size="sm"
            variant="outline"
            className="h-8 border-sd-line-soft bg-sd-surface text-xs"
            onClick={togglePause}
          >
            {paused ? <Play className="mr-1.5 h-3.5 w-3.5 text-sd-mint" /> : <Pause className="mr-1.5 h-3.5 w-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </Button>
          <Button
            size="sm" variant="outline"
            className="h-8 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh"
            disabled={!filteredFlows.length}
            onClick={() => downloadCsv(`flows-${exportStamp()}.csv`, [
              ['time', 'source_ip', 'src_port', 'dest_ip', 'dest_port', 'action', 'sensor', 'rule', 'ioc', 'count'],
              ...filteredFlows.map((f) => [new Date(f.t).toISOString(), f.src, f.sport, f.dst, f.dport, f.action, f.source, f.rule ?? '', f.ioc?.value ?? '', f.count ?? 1]),
            ])}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Flows CSV
          </Button>
          <Button
            size="sm" variant="outline"
            className="h-8 border-sd-line-soft bg-sd-surface text-xs"
            disabled={!filteredDns.length && !filteredIds.length && !filteredFlows.length}
            onClick={() => downloadJson(`network-snapshot-${exportStamp()}.json`, {
              exportedAt: new Date().toISOString(),
              search: search || null,
              flows: filteredFlows,
              dns: filteredDns,
              ids: filteredIds,
              iocSightings: iocSightings.map((s) => ({ value: s.ioc.value, campaign: s.ioc.campaign, kinds: [...s.kinds], last: new Date(s.last).toISOString() })),
            })}
          >
            <FileCode2 className="mr-1.5 h-3.5 w-3.5" /> JSON
          </Button>
          <div data-soc-guide="net.anomaly" className={cn('flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold', anomaly ? 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit' : 'border-sd-mint/30 bg-sd-mint/10 text-sd-mint')}>
            {anomaly ? <Zap className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
            {anomaly ? 'Traffic anomaly in progress' : 'Baseline traffic'}
          </div>
        </div>
      </div>

      {/* Mode tabs + global IP/domain search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md border border-sd-line bg-sd-surface p-0.5 text-xs">
          {([
            ['overview', 'Overview'],
            ['pcap', 'Packet Capture & Zeek'],
            ['logs', 'Live Log Stream'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                'rounded px-3 py-1 font-semibold transition-colors',
                tab === id ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {tab !== 'pcap' ? (
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-sd-sec-dim" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter IP, domain, port, SIG ID…"
              className="h-8 w-full rounded-md border border-sd-line-soft bg-sd-surface pl-8 pr-7 text-xs text-sd-ink placeholder:text-sd-sec-dim focus:border-sd-cobalt focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear network filter"
                onClick={() => setSearch('')}
                className="absolute right-2 top-2 text-sd-sec-dim hover:text-sd-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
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

      {tab === 'pcap' ? (
        <PacketCapture
          pivotFilter={pivotForPcap}
          onPivotConsumed={() => setPivotForPcap(null)}
        />
      ) : null}

      {tab === 'logs' ? renderLogStreamPanel(true) : null}

      {tab === 'overview' ? (
        <>
          {/* KPI row */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="Inbound" value={`${last?.inMbps ?? 0} Mbps`} tone="text-sd-mint-text" icon={<ArrowDownToLine className="h-4 w-4 text-sd-mint/40" />} />
            <KpiCard label="Outbound" value={`${last?.outMbps ?? 0} Mbps`} tone="text-sd-sevhigh" icon={<ArrowUpFromLine className="h-4 w-4 text-sd-sevhigh-btn/40" />} />
            <KpiCard label="Packets/sec" value={`${last?.pps?.toLocaleString?.() ?? 0}`} icon={<Activity className="h-4 w-4 text-sd-sec-dim" />} />
            <KpiCard label="Active flows" value={`${last?.conns?.toLocaleString?.() ?? 0}`} icon={<Network className="h-4 w-4 text-sd-sec-dim" />} />
            <KpiCard label="External sources" value={extFlows} sub={`${filteredFlows.length} parsed flows`} icon={<Globe className="h-4 w-4 text-sd-sec-dim" />} />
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

          {/* IOC sightings */}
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
                      <button
                        type="button"
                        onClick={() => pivotEntity(ioc.type === 'domain' ? 'domain' : 'ip', ioc.value)}
                        className="font-mono text-xs font-bold text-sd-sevcrit underline-offset-2 hover:underline"
                      >
                        {ioc.value}
                      </button>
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
                hint="The sensor keeps the last 120 lines. When a known-bad IP or domain appears in firewall, DNS or IDS telemetry it is flagged here against the IOC database automatically."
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
                          <button
                            type="button"
                            onClick={() => pivotEntity('ip', t.ip)}
                            className="font-mono font-semibold text-sd-ink-2 underline-offset-2 hover:text-sd-cobalt hover:underline"
                          >
                            {t.ip}
                          </button>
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
                          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px] text-sd-sec-dim">
                            {t.rawPorts.length ? t.rawPorts.map((p) => (
                              <span key={p} className={cn('rounded px-1 py-px', PORT_RISK[p] ?? 'bg-sd-line/60 text-sd-sec-mid')}>{p}</span>
                            )) : '—'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <EmptyState title="Waiting for flow telemetry" hint="Firewall and proxy sensors populate this within seconds of connecting." />
              )}
            </Panel>

            <Panel
              title="Destination port activity"
              right={
                <div className="flex flex-wrap gap-1">
                  {portData.filter((p) => PORT_RISK[p.rawPort]).slice(0, 3).map((p) => (
                    <span key={p.rawPort} className={cn('rounded px-1.5 py-0.5 font-mono text-[9px] font-bold', PORT_RISK[p.rawPort])}>
                      {p.rawPort} {PORT_NAMES[p.rawPort] ?? 'risk'}
                    </span>
                  ))}
                </div>
              }
            >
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
              right={
                <div className="flex items-center gap-2 text-[10px] text-sd-sec-mid">
                  <span>{filteredDns.length} queries · <span className={dnsMalRate ? 'text-sd-sevcrit' : ''}>{dnsMalRate}% malicious</span></span>
                  <button
                    type="button"
                    disabled={!filteredDns.length}
                    onClick={() => downloadCsv(`dns-${exportStamp()}.csv`, [
                      ['time', 'client', 'qname', 'qtype', 'malicious', 'campaign'],
                      ...filteredDns.map((q) => [new Date(q.t).toISOString(), q.client, q.qname, q.qtype, q.malicious ? 'yes' : 'no', q.ioc?.campaign ?? '']),
                    ])}
                    className="rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold hover:text-sd-ink disabled:opacity-40"
                  >
                    CSV
                  </button>
                </div>
              }
            >
              {filteredDns.length ? (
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
                      {filteredDns.slice(-25).reverse().map((q, i) => (
                        <tr key={`${q.t}-${i}`} className={cn('border-b border-sd-line/50 font-mono', q.malicious ? 'bg-sd-sevcrit-btn-soft/[0.05]' : '')}>
                          <td className="py-1.5 pr-2 text-sd-sec-mid">
                            <button type="button" onClick={() => pivotEntity('ip', q.client)} className="hover:text-sd-cobalt hover:underline">{q.client}</button>
                          </td>
                          <td className={cn('py-1.5 pr-2 truncate max-w-[220px]', q.malicious ? 'font-bold text-sd-sevcrit' : 'text-sd-sec-strong')}>
                            <button type="button" onClick={() => pivotEntity('domain', q.qname)} className="truncate hover:underline">{q.qname}</button>
                          </td>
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

            <Panel
              title="IDS signature hits (Emerging Threats ruleset)"
              right={
                <button
                  type="button"
                  disabled={!filteredIds.length}
                  onClick={() => downloadCsv(`ids-${exportStamp()}.csv`, [
                    ['time', 'sig_id', 'severity', 'classification', 'message', 'ext_ip', 'int_ip'],
                    ...filteredIds.map((h) => [new Date(h.t).toISOString(), h.sigId, h.severity ?? '', h.classification ?? '', h.msg, h.extIp, h.intIp]),
                  ])}
                  className="rounded border border-sd-line-soft px-1.5 py-0.5 text-[9px] font-semibold text-sd-sec-mid hover:text-sd-ink disabled:opacity-40"
                >
                  CSV
                </button>
              }
            >
              {filteredIds.length ? (
                <ScrollArea className="max-h-64 pr-1">
                  <div className="space-y-1">
                    {filteredIds.slice(-20).reverse().map((h, i) => (
                      <div key={`${h.t}-${i}`} className="flex items-center gap-2 rounded border border-sd-line/70 bg-sd-surface/50 px-2 py-1.5 font-mono text-[10px]">
                        <span className="rounded bg-sd-line px-1 py-px text-[9px] font-bold text-sd-sevhigh-text">{h.sigId}</span>
                        {h.severity ? (
                          <span className="rounded bg-sd-sevcrit-btn-soft/15 px-1 py-px text-[8px] font-bold uppercase text-sd-sevcrit">{h.severity}</span>
                        ) : null}
                        <span className="min-w-0 flex-1 truncate text-sd-sec">{h.msg}</span>
                        <button type="button" onClick={() => pivotEntity('ip', h.extIp)} className="shrink-0 text-sd-sec-dim hover:text-sd-cobalt hover:underline">{h.extIp}</button>
                        <span className="text-sd-sec-dim">→</span>
                        <button type="button" onClick={() => pivotEntity('ip', h.intIp)} className="shrink-0 text-sd-sec-dim hover:text-sd-cobalt hover:underline">{h.intIp}</button>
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
              {filteredFlows.length ? (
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
                      {filteredFlows.slice(-40).reverse().map((c, i) => (
                        <tr key={i} className={cn('border-b border-sd-line/50 font-mono', c.ioc ? 'bg-sd-sevcrit-btn-soft/[0.05]' : '')}>
                          <td className="py-1.5 pr-2 text-sd-sec-dim">{new Date(c.t).toLocaleTimeString([], { hour12: false })}</td>
                          <td className={cn('py-1.5 pr-2', c.ioc?.value === c.src ? 'font-bold text-sd-sevcrit' : 'text-sd-sec-strong')}>
                            <button type="button" onClick={() => pivotEntity('ip', c.src)} className="hover:underline">{c.src}</button>
                            <span className="text-sd-sec-dim">:{c.sport}</span>
                          </td>
                          <td className={cn('py-1.5 pr-2', c.ioc?.value === c.dst ? 'font-bold text-sd-sevcrit' : 'text-sd-sec-strong')}>
                            <button type="button" onClick={() => pivotEntity('ip', c.dst)} className="hover:underline">{c.dst}</button>
                            <span className={cn('ml-0.5 rounded px-0.5', PORT_RISK[c.dport] ?? 'text-sd-sec-dim')}>:{c.dport}</span>
                          </td>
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

            {renderLogStreamPanel(false)}
          </div>
        </>
      ) : null}
    </div>
  )
}
