'use client'
import { useEffect, useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { analyzeEmailHeaders, CAMPAIGNS, decodeBase64, defang, extractIocs, gradeEscalationNote, parseScenarioCsv, refang, SCENARIO_SAMPLE_CSV, searchLogs, type WorkbenchLog } from '@/lib/soc/analyst-workbench'

const s = (v: unknown, fallback = '') => typeof v === 'string' && v ? v : fallback
const KEY = 'btd-analyst-workbench-v1'

export function AnalystWorkbench() {
  const alerts = useSoc((state) => state.alerts) as unknown as Array<Record<string, unknown>>
  const [tab, setTab] = useState<'logs' | 'tools' | 'campaigns' | 'notes' | 'studio'>('logs')
  const [query, setQuery] = useState('')
  const [raw, setRaw] = useState<WorkbenchLog | null>(null)
  const [input, setInput] = useState('')
  const [note, setNote] = useState('')
  const [csv, setCsv] = useState(SCENARIO_SAMPLE_CSV)
  const [reopened, setReopened] = useState<string[]>([])
  const [started] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => { try { const saved = JSON.parse(localStorage.getItem(KEY) || '{}'); if (saved.note) setNote(saved.note); if (saved.csv) setCsv(saved.csv); if (saved.reopened) setReopened(saved.reopened) } catch {} }, [])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ note, csv, reopened })) } catch {} }, [note, csv, reopened])

  const noiseRows = useMemo<WorkbenchLog[]>(() => {
    const base = Date.now()
    return Array.from({ length: 24 }, (_, i) => ({
      id: `NOISE-${i + 1}`,
      ts: new Date(base - i * 60000).toISOString(),
      source: ['Windows Security', 'DNSMonitor', 'WebProxy', 'ChangeMgmt'][i % 4]!,
      level: 'Info',
      host: `ws-${10 + i}`,
      user: ['a.sharma', 'm.patel', 'j.lee'][i % 3]!,
      src: `10.0.1.${20 + i}`,
      dst: '10.0.0.53',
      eventId: ['4624', '4688', 'DNS-A', 'CHG-DEMO-114'][i % 4]!,
      message: 'Benign background activity — baseline noise',
      raw: `baseline event ${i + 1} result=success`,
      noise: true,
    }))
  }, [])

  const logs = useMemo<WorkbenchLog[]>(() => {
    const live = alerts.slice(0, 80).map((a, i) => ({
      id: s(a.id, `ALT-${i + 1}`), ts: s(a.createdAt, new Date().toISOString()), source: s(a.source, 'SIEM'),
      level: s(a.severity, 'Info'), host: s(a.asset, s(a.hostname, 'unknown-host')), user: s(a.username, s(a.user, 'unknown-user')),
      src: s(a.srcIp, s(a.sourceIp, '-')), dst: s(a.dstIp, s(a.destinationIp, '-')), eventId: s(a.eventId, s(a.type, 'SOC')),
      message: s(a.title, 'Neutral SIEM event'), raw: s(a.rawLog, JSON.stringify(a, null, 2)),
    }))
    return [...live, ...noiseRows]
  }, [alerts, noiseRows])
  const shown = useMemo(() => searchLogs(logs, query).slice(0, 40), [logs, query])
  const decoded = useMemo(() => { try { return input.trim() ? decodeBase64(input) : null } catch { return null } }, [input])
  const headers = useMemo(() => input.includes('Authentication-Results') || input.includes('Return-Path') ? analyzeEmailHeaders(input) : null, [input])
  const iocs = useMemo(() => extractIocs(input), [input])
  const elapsedSeconds = Math.max(0, Math.floor((now - started) / 1000))
  const elapsedMinutes = Math.round(elapsedSeconds / 60)
  const elapsedLabel = `${Math.floor(elapsedSeconds / 60)}m ${String(elapsedSeconds % 60).padStart(2, '0')}s`
  const grade = useMemo(() => gradeEscalationNote(note, elapsedMinutes), [note, elapsedMinutes])
  const scenarios = useMemo(() => { try { return parseScenarioCsv(csv) } catch { return [] } }, [csv])

  const btn = (id: typeof tab, label: string) => <button key={id} onClick={() => setTab(id)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${tab === id ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'border border-sd-line text-sd-sec-strong'}`}>{label}</button>

  return <section className="rounded-xl border border-sd-line bg-sd-surface p-4" aria-label="Analyst Workbench">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-base font-bold text-sd-ink">Analyst Workbench</h2><p className="text-xs text-sd-sec-mid">Log explorer · decoders · campaigns · graded escalation notes · Scenario Studio. Drafts autosave on this device.</p></div>
      <div className="flex flex-wrap gap-2">{btn('logs', 'SIEM Log Explorer')}{btn('tools', 'Artifact Tools')}{btn('campaigns', 'Campaigns')}{btn('notes', 'Escalation Notes')}{btn('studio', 'Scenario Studio')}</div>
    </div>

    {tab === 'logs' && <div className="mt-4 space-y-3">
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search host: user: ip: src: dst: source: event_id: level: or free text" className="w-full rounded-md border border-sd-line bg-transparent px-3 py-2 text-sm text-sd-ink" />
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead><tr className="text-sd-sec-mid"><th className="p-2">Time</th><th>Source</th><th>Level</th><th>Host / User</th><th>Src → Dst</th><th>Event</th><th>Message</th><th /></tr></thead>
      <tbody>{shown.map((log) => <tr key={log.id} className="border-t border-sd-line-soft text-sd-sec-strong"><td className="p-2 font-mono">{new Date(log.ts).toLocaleTimeString()}</td><td>{log.source}</td><td>{log.level}{log.noise ? ' · noise' : ''}</td><td>{log.host} / {log.user}</td><td className="font-mono">{log.src} → {log.dst}</td><td>{log.eventId}</td><td>{log.message}</td><td><button className="font-semibold text-sd-cobalt-deep" onClick={() => setRaw(log)}>Raw log</button></td></tr>)}</tbody></table></div>
      {raw && <aside className="rounded-lg border border-sd-line p-3"><div className="flex justify-between"><strong className="text-sm text-sd-ink">Raw log · {raw.id}</strong><button onClick={() => setRaw(null)} aria-label="Close raw log">×</button></div><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-sd-sec-strong">{raw.raw}</pre></aside>}
    </div>}

    {tab === 'tools' && <div className="mt-4 grid gap-3 lg:grid-cols-2">
      <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={10} placeholder="Paste Base64, PowerShell -EncodedCommand, raw email headers, or text with IOCs" className="rounded-md border border-sd-line bg-transparent p-3 font-mono text-xs text-sd-ink" />
      <div className="space-y-3 text-xs text-sd-sec-strong">
        {decoded && <div className="rounded-lg border border-sd-line p-3"><strong className="text-sd-ink">Decoded {decoded.looksPowerShell ? '(PowerShell UTF-16LE likely)' : ''}</strong><pre className="mt-2 whitespace-pre-wrap break-words font-mono">{decoded.looksPowerShell ? decoded.utf16le : decoded.utf8}</pre></div>}
        {headers && <div className="rounded-lg border border-sd-line p-3"><strong className="text-sd-ink">Email header checks</strong>{headers.checks.map((c) => <p key={c.name}>{c.name}: <b>{c.result}</b></p>)}</div>}
        <div className="rounded-lg border border-sd-line p-3"><strong className="text-sd-ink">IOCs</strong><pre className="mt-2 whitespace-pre-wrap font-mono">{JSON.stringify(iocs, null, 2)}</pre>
        <p className="mt-2 break-words"><b>Defanged:</b> {defang(input)}</p><p className="break-words"><b>Refanged:</b> {refang(input)}</p></div>
      </div>
    </div>}

    {tab === 'campaigns' && <div className="mt-4 grid gap-3 md:grid-cols-2">{CAMPAIGNS.map((c) => <article key={c.id} className="rounded-lg border border-sd-line p-3"><h3 className="text-sm font-bold text-sd-ink">{c.id} · {c.name}</h3><ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-sd-sec-strong">{c.stages.map((stage) => <li key={stage}>{stage}</li>)}</ol>
      <button className="mt-3 text-xs font-semibold text-sd-cobalt-deep" onClick={() => setReopened((r) => r.includes(c.id) ? r : [...r, c.id])}>{reopened.includes(c.id) ? 'Ticket reopened ✓' : 'Reopen linked ticket'}</button></article>)}</div>}

    {tab === 'notes' && <div className="mt-4 grid gap-3 lg:grid-cols-2">
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={10} placeholder="Write L1 → L2 escalation note: asset, IOC, evidence, baseline/scope, next step" className="rounded-md border border-sd-line bg-transparent p-3 text-sm text-sd-ink" />
      <div className="rounded-lg border border-sd-line p-3 text-xs text-sd-sec-strong"><p className="text-2xl font-bold text-sd-ink">{grade.score}/100</p><p className="tabular-nums">Elapsed triage: {elapsedLabel} ({grade.elapsedMinutes} min) · draft autosaved</p>
      {grade.parts.map((p) => <p key={p.name}>{p.ok ? '✓' : '○'} {p.name} ({p.points})</p>)}{grade.tips.map((t) => <p key={t} className="text-sd-orange-ink">{t}</p>)}
      <p className="mt-3"><b>Example Tier-2 handoff:</b> {grade.example}</p></div>
    </div>}

    {tab === 'studio' && <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2"><button className="rounded-md border border-sd-line px-3 py-1.5 text-xs font-semibold" onClick={() => setCsv(SCENARIO_SAMPLE_CSV)}>Load sample CSV</button>
      <label className="cursor-pointer rounded-md border border-sd-line px-3 py-1.5 text-xs font-semibold">Import CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()) }} /></label></div>
      <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={7} className="w-full rounded-md border border-sd-line bg-transparent p-3 font-mono text-[11px] text-sd-ink" />
      {scenarios.map((sc) => <article key={sc.id} className="rounded-lg border border-sd-line p-3 text-xs text-sd-sec-strong"><strong className="text-sd-ink">{sc.id} · {sc.event_type || 'Scenario'} · {sc.severity || ''}</strong><p>{sc.description}</p><pre className="mt-2 whitespace-pre-wrap font-mono">{sc.correlatedLogs.join('\n')}</pre></article>)}
    </div>}
  </section>
}
