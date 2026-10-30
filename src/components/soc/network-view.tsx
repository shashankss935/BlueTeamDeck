'use client'

// ============================================================
// SOC Simulator — Live Network Monitor
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { KpiCard, Panel, EmptyState } from './bits'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Activity, ArrowDownToLine, ArrowUpFromLine, Network, Zap, Radio } from 'lucide-react'
import { cn } from '@/lib/utils'

const LOG_SOURCES = ['all', 'firewall', 'dns', 'proxy', 'windows', 'edr', 'ids'] as const

function parseConn(line: { t: number; source: string; text: string }) {
  const m = line.text.match(/(?:src|client)=([\d.]+)(?::(\d+))?[^]*?dst=([\d.]+)(?::(\d+))?/)
  if (!m) return null
  const deny = /DENY|BLOCK/.test(line.text)
  return {
    t: line.t,
    src: m[1], sport: m[2] ?? '—',
    dst: m[3] ?? '', dport: m[4] ?? (/:(\d+)\s/.exec(line.text)?.[1] ?? '—'),
    action: deny ? 'DENY' : /ALLOW/.test(line.text) ? 'ALLOW' : 'INFO',
    source: line.source,
  }
}

export function NetworkView() {
  const { netHistory, logLines, engine } = useSoc()
  const [filter, setFilter] = useState<(typeof LOG_SOURCES)[number]>('all')
  const logRef = useRef<HTMLDivElement>(null)

  const last = netHistory[netHistory.length - 1]
  const anomaly = last?.anomaly

  const chartData = useMemo(() => netHistory.map((n) => ({
    t: new Date(n.t).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
    in: n.inMbps, out: n.outMbps, pps: n.pps,
  })), [netHistory])

  const conns = useMemo(() => {
    const out: Array<ReturnType<typeof parseConn> & object> = []
    for (let i = logLines.length - 1; i >= 0 && out.length < 40; i--) {
      const c = parseConn(logLines[i])
      if (c) out.push(c)
    }
    return out
  }, [logLines])

  const filteredLogs = useMemo(
    () => (filter === 'all' ? logLines : logLines.filter((l) => l.source === filter)),
    [logLines, filter],
  )

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [filteredLogs.length])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Network Monitor</h1>
          <p className="text-xs text-zinc-500">Live telemetry from the detection engine · reading flows, logs and anomalies fluently is the analyst superpower.</p>
        </div>
        <div className={cn('flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold', anomaly ? 'border-red-500/40 bg-red-500/10 text-red-400' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400')}>
          {anomaly ? <Zap className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
          {anomaly ? 'Traffic anomaly in progress' : 'Baseline traffic'}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Inbound" value={`${last?.inMbps ?? 0} Mbps`} tone="text-teal-300" icon={<ArrowDownToLine className="h-4 w-4 text-teal-500/40" />} />
        <KpiCard label="Outbound" value={`${last?.outMbps ?? 0} Mbps`} tone="text-amber-300" icon={<ArrowUpFromLine className="h-4 w-4 text-amber-500/40" />} />
        <KpiCard label="Packets/sec" value={`${last?.pps?.toLocaleString?.() ?? 0}`} icon={<Activity className="h-4 w-4 text-zinc-600" />} />
        <KpiCard label="Active flows" value={`${last?.conns?.toLocaleString?.() ?? 0}`} icon={<Network className="h-4 w-4 text-zinc-600" />} />
      </div>

      <Panel title="Throughput (live)" right={<span className="flex items-center gap-2 text-[10px] text-zinc-500"><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-teal-400" />in</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" />out</span></span>}>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#fbbf24" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#27272a" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="t" tick={{ fill: '#71717a', fontSize: 9 }} tickLine={false} axisLine={{ stroke: '#27272a' }} interval={14} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#111827', border: '1px solid #27272a', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="in" stroke="#2dd4bf" strokeWidth={1.5} fill="url(#gIn)" />
              <Area type="monotone" dataKey="out" stroke="#fbbf24" strokeWidth={1.5} fill="url(#gOut)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Connection table (derived from firewall/proxy telemetry)">
          {conns.length ? (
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
                  {conns.map((c, i) => (
                    <tr key={i} className="border-b border-zinc-800/50 font-mono text-zinc-400">
                      <td className="py-1.5 pr-2 text-zinc-600">{new Date(c.t).toLocaleTimeString([], { hour12: false })}</td>
                      <td className="py-1.5 pr-2 text-zinc-300">{c.src}<span className="text-zinc-600">:{c.sport}</span></td>
                      <td className="py-1.5 pr-2 text-zinc-300">{c.dst}<span className="text-zinc-600">:{c.dport}</span></td>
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
                  className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors', filter === s ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300')}
                >
                  {s}
                </button>
              ))}
            </div>
          }
        >
          <div ref={logRef} className="max-h-80 overflow-y-auto rounded-md border border-zinc-800 bg-black/60 p-2 font-mono text-[10px] leading-relaxed">
            {filteredLogs.length ? (
              filteredLogs.map((l, i) => (
                <div key={`${l.t}-${i}`} className="whitespace-nowrap">
                  <span className={cn('mr-1.5 font-bold', l.source === 'firewall' ? 'text-red-400' : l.source === 'dns' ? 'text-teal-300' : l.source === 'proxy' ? 'text-amber-300' : l.source === 'windows' ? 'text-sky-300' : l.source === 'edr' ? 'text-fuchsia-300' : 'text-zinc-400')}>
                    [{l.source}]
                  </span>
                  <span className="text-zinc-500">{l.text}</span>
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-zinc-600">Stream connected — waiting for events…</div>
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
