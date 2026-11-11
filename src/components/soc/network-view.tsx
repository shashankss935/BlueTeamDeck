'use client'

// ============================================================
// SOC Simulator — Network Monitor v2 (v14)
// Zeek / Security Onion-grade passive analysis: flow table,
// top talkers, DNS monitoring, IDS signature hits, port
// distribution, IOC cross-flagging and CSV export.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { KpiCard, Panel, EmptyState } from './bits'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { NetworkAnalystData } from '@/lib/soc/ai-tasks'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, Network, Zap, Radio, Download,
  Globe2, ShieldAlert, Siren, Globe, Radar,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { IOCS } from '@/lib/soc/intel'

const LOG_SOURCES = ['all', 'firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'] as const

const PORT_NAMES: Record<string, string> = {
  '21': 'FTP', '22': 'SSH', '23': 'Telnet', '25': 'SMTP', '53': 'DNS', '80': 'HTTP',
  '443': 'HTTPS', '445': 'SMB', '1433': 'MSSQL', '3306': 'MySQL', '3389': 'RDP',
  '5900': 'VNC', '61616': 'ActiveMQ', '8080': 'HTTP-alt', '8443': 'HTTPS-alt', '9092': 'Kafka',
}

const PORT_RISK: Record<string, string> = {
  '23': 'bg-red-500/15 text-red-400', // telnet — plaintext
  '445': 'bg-orange-500/15 text-orange-400', // SMB — EternalBlue / lateral movement
  '3389': 'bg-orange-500/15 text-orange-400', // RDP — brute-force magnet
  '5900': 'bg-orange-500/15 text-orange-400', // VNC
  '22': 'bg-yellow-500/15 text-yellow-400',
}

function isPrivate(ip: string): boolean {
  return /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|127\./.test(ip)
}

// IOC index for O(1) lookups against parsed flow values
const IOC_BY_VALUE = new Map(IOCS.map((i) => [i.value, i]))
function iocFor(ipOrDomain: string): typeof IOCS[number] | undefined {
  const exact = IOC_BY_VALUE.get(ipOrDomain)
  if (exact) return exact
  // suffix match for domains / URLs in IOC values
  for (const i of IOCS) {
    if ((i.type === 'Domain' || i.type === 'URL') && ipOrDomain.includes(i.value.replace(/^https?:\/\//, '').split('/')[0])) return i
  }
  return undefined
}

interface Flow {
  t: number
  src: string; sport: string
  dst: string; dport: string
  action: 'DENY' | 'ALLOW' | 'INFO'
  source: string
  external: boolean
  ioc?: (typeof IOCS)[number]
  rule?: string
  count?: number
}

function parseFlow(line: { t: number; source: string; text: string }): Flow | null {
  const m = line.text.match(/(?:src|client)=([\d.]+)(?::(\d+))?[\s\S]*?dst=([\d.]+)(?::(\d+))?/)
  if (!m) return null
  const deny = /DENY|BLOCK/.test(line.text)
  const rule = /rule=([\w-]+)/.exec(line.text)?.[1]
  const count = Number(/count=(\d+)/.exec(line.text)?.[1] ?? 1)
  return {
    t: line.t,
    src: m[1], sport: m[2] ?? '—',
    dst: m[3] ?? '', dport: m[4] ?? (/:(\d+)\s/.exec(line.text)?.[1] ?? '—'),
    action: deny ? 'DENY' : /ALLOW/.test(line.text) ? 'ALLOW' : 'INFO',
    source: line.source,
    external: !isPrivate(m[1]),
    rule,
    count,
  }
}

interface DnsQuery {
  t: number
  qname: string
  qtype: string
  client: string
  malicious: boolean
  ioc?: (typeof IOCS)[number]
}

function parseDns(line: { t: number; source: string; text: string }): DnsQuery | null {
  if (line.source !== 'dns') return null
  const qname = /qname=([\w.-]+)/.exec(line.text)?.[1] ?? ''
  if (!qname) return null
  const ioc = iocFor(qname)
  return {
    t: line.t,
    qname,
    qtype: /qtype=(\w+)/.exec(line.text)?.[1] ?? 'A',
    client: /client=([\d.]+)/.exec(line.text)?.[1] ?? '—',
    malicious: Boolean(ioc),
    ioc,
  }
}

interface IdsHit {
  t: number
  sigId: string
  msg: string
  extIp: string
  intIp: string
}

function parseIds(line: { t: number; source: string; text: string }): IdsHit | null {
  if (line.source !== 'ids') return null
  const m = line.text.match(/\[1:(\d+):(\d+)\]\s+(.*?)\s+([\d.]+)\s+->\s+([\d.]+)/)
  if (!m) return null
  return { t: line.t, sigId: `1:${m[1]}:${m[2]}`, msg: m[3], extIp: m[4], intIp: m[5] }
}

function downloadCsv(name: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

export function NetworkView() {
  const { netHistory, logLines, engine, alerts, setView } = useSoc()
  const [filter, setFilter] = useState<(typeof LOG_SOURCES)[number]>('all')
  const logRef = useRef<HTMLDivElement>(null)

  const last = netHistory[netHistory.length - 1]
  const anomaly = last?.anomaly

  const chartData = useMemo(() => netHistory.map((n) => ({
    t: new Date(n.t).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
    in: n.inMbps, out: n.outMbps, pps: n.pps,
  })), [netHistory])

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
          <h1 className="text-xl font-bold text-zinc-100">Network Monitor</h1>
          <p className="text-xs text-zinc-500">
            Passive full-packet analysis à la Zeek / Security Onion — flows, DNS, IDS signatures and IOC cross-matching from the live sensor stream.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AiButton onClick={askAnalyst} busy={analyst.busy} label="AI traffic analyst" className="border-amber-500/40 text-amber-300 hover:border-amber-400/70 hover:text-amber-200" />
          <Button
            size="sm" variant="outline"
            className="h-8 border-zinc-700 bg-zinc-900 text-xs hover:border-amber-500/50 hover:text-amber-300"
            disabled={!flows.length}
            onClick={() => downloadCsv(`flows-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`, [
              ['time', 'source_ip', 'src_port', 'dest_ip', 'dest_port', 'action', 'sensor', 'rule', 'count'],
              ...flows.map((f) => [new Date(f.t).toISOString(), f.src, f.sport, f.dst, f.dport, f.action, f.source, f.rule ?? '', String(f.count ?? 1)]),
            ])}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export flows (CSV)
          </Button>
          <div className={cn('flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold', anomaly ? 'border-red-500/40 bg-red-500/10 text-red-400' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400')}>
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
              <p className="text-[11.5px] font-semibold text-zinc-200">{analyst.data.headline}</p>
              {analyst.data.findings.length ? (
                <div className="space-y-1.5">
                  {analyst.data.findings.map((f, i) => (
                    <div key={i} className="rounded border border-zinc-700/70 bg-zinc-900/40 px-2.5 py-1.5">
                      <div className="flex items-center gap-2">
                        <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase',
                          f.severity === 'high' ? 'bg-rose-500/15 text-rose-300' : f.severity === 'medium' ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-700/50 text-zinc-400')}>{f.severity}</span>
                        <span className="text-[11px] font-semibold text-zinc-200">{f.title}</span>
                      </div>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-zinc-500">{f.detail}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {analyst.data.pivots.length ? (
                <ul className="space-y-1">
                  {analyst.data.pivots.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-400">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" /> {p}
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
        <KpiCard label="Inbound" value={`${last?.inMbps ?? 0} Mbps`} tone="text-teal-300" icon={<ArrowDownToLine className="h-4 w-4 text-teal-500/40" />} />
        <KpiCard label="Outbound" value={`${last?.outMbps ?? 0} Mbps`} tone="text-amber-300" icon={<ArrowUpFromLine className="h-4 w-4 text-amber-500/40" />} />
        <KpiCard label="Packets/sec" value={`${last?.pps?.toLocaleString?.() ?? 0}`} icon={<Activity className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="Active flows" value={`${last?.conns?.toLocaleString?.() ?? 0}`} icon={<Network className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="External sources" value={extFlows} sub={`${flows.length} parsed flows`} icon={<Globe className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="IOC sightings" value={iocSightings.length} tone={iocSightings.length ? 'text-red-400' : 'text-zinc-100'} sub="intel-matched activity" icon={<Siren className={cn('h-4 w-4', iocSightings.length ? 'text-red-500/60' : 'text-zinc-600')} />} />
      </div>

      {/* throughput */}
      <Panel title="Throughput (live)" right={<span className="flex items-center gap-2 text-[10px] text-zinc-500"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-cyan-400" />in</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-violet-400" />out</span></span>}>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4D9FFF" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#4D9FFF" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8A7CF6" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#8A7CF6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="t" tick={{ fill: 'var(--chart-tick)', fontSize: 9 }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} interval={14} />
              <YAxis tick={{ fill: 'var(--chart-tick)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="in" stroke="#4D9FFF" strokeWidth={1.5} fill="url(#gIn)" />
              <Area type="monotone" dataKey="out" stroke="#8A7CF6" strokeWidth={1.5} fill="url(#gOut)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      {/* IOC sightings — the intel-crossmatched layer */}
      <Panel
        title={
          <span className="flex items-center gap-2">
            <Siren className="h-4 w-4 text-red-400" /> IOC sightings on the wire
            <span className="text-[10px] font-normal text-zinc-500">intel database × live telemetry cross-match</span>
          </span>
        }
        right={linkedAlerts.length ? (
          <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-zinc-500 hover:text-amber-300" onClick={() => setView('triage')}>
            {linkedAlerts.length} linked alert{linkedAlerts.length > 1 ? 's' : ''} → triage
          </Button>
        ) : null}
      >
        {iocSightings.length ? (
          <div className="space-y-2">
            {iocSightings.slice(0, 6).map(({ ioc, kinds, last: seen, refs }) => (
              <div key={ioc.id} className="rounded-lg border border-red-500/25 bg-red-500/[0.04] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                  <span className="font-mono text-xs font-bold text-red-300">{ioc.value}</span>
                  <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-red-300">{ioc.type}</span>
                  {ioc.tags.slice(0, 3).map((t) => <span key={t} className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-400">{t}</span>)}
                  <span className="ml-auto text-[10px] text-zinc-500">{kinds.size > 1 ? [...kinds].join(' + ') : [...kinds][0]} · seen {new Date(seen).toLocaleTimeString([], { hour12: false })}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-zinc-500">
                  <span>campaign: <span className="font-semibold text-amber-300/90">{ioc.campaign}</span></span>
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
        <Panel title="Top talkers (external → internal)">
          {topTalkers.length ? (
            <ScrollArea className="max-h-72 pr-1">
              <div className="space-y-1.5">
                {topTalkers.map((t) => (
                  <div key={t.ip} className="rounded border border-zinc-800/70 bg-zinc-900/50 px-2.5 py-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-zinc-200">{t.ip}</span>
                      {t.ioc ? <span className="rounded bg-red-500/15 px-1 py-px text-[8px] font-bold uppercase text-red-300">IOC · {t.ioc.campaign}</span> : null}
                      <span className="ml-auto font-mono text-zinc-500">{t.hits} hits · {t.denied} denied</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={cn('h-full rounded-full', t.ioc ? 'bg-red-400' : t.denied / Math.max(1, t.hits) > 0.8 ? 'bg-orange-400' : 'bg-teal-400')}
                          style={{ width: `${Math.max(6, (t.hits / maxTalker) * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[9px] text-zinc-600">ports {t.portList || '—'}</span>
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
                  <Bar dataKey="count" fill="#fbbf24" radius={[0, 3, 3, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No destination ports parsed yet" />
          )}
        </Panel>

        <Panel
          title={<span className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-teal-400" /> DNS query monitor</span>}
          right={<span className="text-[10px] text-zinc-500">{dnsQueries.length} queries · <span className={dnsMalRate ? 'text-red-400' : ''}>{dnsMalRate}% malicious</span></span>}
        >
          {dnsQueries.length ? (
            <ScrollArea className="max-h-64 pr-1">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-zinc-800 text-[9px] uppercase tracking-wider text-zinc-600">
                    <th className="pb-1.5 pr-2 font-semibold">Client</th>
                    <th className="pb-1.5 pr-2 font-semibold">Query</th>
                    <th className="pb-1.5 pr-2 font-semibold">Type</th>
                    <th className="pb-1.5 font-semibold">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {dnsQueries.slice(-25).reverse().map((q, i) => (
                    <tr key={`${q.t}-${i}`} className={cn('border-b border-zinc-800/50 font-mono', q.malicious ? 'bg-red-500/[0.05]' : '')}>
                      <td className="py-1.5 pr-2 text-zinc-500">{q.client}</td>
                      <td className={cn('py-1.5 pr-2 truncate max-w-[220px]', q.malicious ? 'font-bold text-red-300' : 'text-zinc-300')}>{q.qname}</td>
                      <td className="py-1.5 pr-2 text-zinc-600">{q.qtype}</td>
                      <td className="py-1.5">
                        {q.malicious ? (
                          <span className="rounded bg-red-500/15 px-1 py-px text-[9px] font-bold text-red-300">KNOWN-BAD · {q.ioc?.campaign}</span>
                        ) : (
                          <span className="text-zinc-600">no hits</span>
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
                  <div key={`${h.t}-${i}`} className="flex items-center gap-2 rounded border border-zinc-800/70 bg-zinc-900/50 px-2 py-1.5 font-mono text-[10px]">
                    <span className="rounded bg-zinc-800 px-1 py-px text-[9px] font-bold text-amber-300">{h.sigId}</span>
                    <span className="min-w-0 flex-1 truncate text-zinc-400">{h.msg}</span>
                    <span className="shrink-0 text-zinc-600">{h.extIp} → {h.intIp}</span>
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
        <Panel title="Connection table (derived from firewall/proxy telemetry)">
          {flows.length ? (
            <ScrollArea className="max-h-80 pr-1">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-zinc-800 text-[9px] uppercase tracking-wider text-zinc-600">
                    <th className="pb-1.5 pr-2 font-semibold">Time</th>
                    <th className="pb-1.5 pr-2 font-semibold">Source</th>
                    <th className="pb-1.5 pr-2 font-semibold">Destination</th>
                    <th className="pb-1.5 pr-2 font-semibold">Sensor</th>
                    <th className="pb-1.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {flows.slice(-40).reverse().map((c, i) => (
                    <tr key={i} className={cn('border-b border-zinc-800/50 font-mono', c.ioc ? 'bg-red-500/[0.05]' : '')}>
                      <td className="py-1.5 pr-2 text-zinc-600">{new Date(c.t).toLocaleTimeString([], { hour12: false })}</td>
                      <td className={cn('py-1.5 pr-2', c.ioc?.value === c.src ? 'font-bold text-red-300' : 'text-zinc-300')}>{c.src}<span className="text-zinc-600">:{c.sport}</span></td>
                      <td className={cn('py-1.5 pr-2', c.ioc?.value === c.dst ? 'font-bold text-red-300' : 'text-zinc-300')}>{c.dst}<span className="text-zinc-600">:{c.dport}</span></td>
                      <td className="py-1.5 pr-2 text-zinc-600">{c.source}</td>
                      <td className="py-1.5">
                        <span className={cn('rounded px-1 py-px text-[9px] font-bold', c.action === 'DENY' ? 'bg-red-500/15 text-red-400' : c.action === 'ALLOW' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-zinc-500/15 text-zinc-400')}>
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
                  className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors', filter === s ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300')}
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
                  <div key={`${l.t}-${i}`} className={cn('whitespace-nowrap', bad ? 'rounded bg-red-500/10' : '')}>
                    <span className={cn('mr-1.5 font-bold', l.source === 'firewall' ? 'text-red-400' : l.source === 'dns' ? 'text-[#6ee7b7]' : l.source === 'proxy' ? 'text-[#fcd34d]' : l.source === 'windows' ? 'text-[#8cc6ff]' : l.source === 'edr' ? 'text-[#c084fc]' : 'text-[#9DAAC6]')}>
                      [{l.source}]
                    </span>
                    <span className={bad ? 'font-bold text-[#fca5a5]' : 'text-[#9DAAC6]'}>{l.text}</span>
                    {bad ? <span className="ml-1.5 rounded bg-red-500/15 px-1 text-[8px] font-bold uppercase text-[#fca5a5]">IOC</span> : null}
                  </div>
                )
              })
            ) : (
              <div className="p-4 text-center text-[#64798D]">Stream connected — waiting for events…</div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-zinc-600">
            <Radio className="h-3 w-3 text-emerald-400" /> streaming from detection engine · {filteredLogs.length} lines buffered
            {engine.connected ? null : <span className="text-red-400">· engine disconnected</span>}
          </div>
        </Panel>
      </div>
    </div>
  )
}
