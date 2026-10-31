'use client'

// ============================================================
// SOC Simulator — Threat Intelligence workbench
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { IOCS, CAMPAIGNS, MITRE_MATRIX, MITRE_LOOKUP } from '@/lib/soc/intel'
import { Panel, EmptyState } from './bits'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Search, Crosshair, Globe, Skull, CheckCircle2, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

function coverageColor(c: number): string {
  if (c >= 75) return 'bg-emerald-500/70'
  if (c >= 55) return 'bg-yellow-500/70'
  if (c >= 35) return 'bg-orange-500/70'
  return 'bg-red-500/70'
}

function IntelLookup() {
  const [q, setQ] = useState('')
  const [result, setResult] = useState<null | { query: string; hits: typeof IOCS }>(null)

  function lookup() {
    const query = q.trim().toLowerCase()
    if (!query) return
    const hits = IOCS.filter((i) => i.value.toLowerCase().includes(query))
    setResult({ query, hits })
  }

  const known = result?.hits.length ?? 0

  return (
    <Panel title="IOC enrichment lookup" right={<span className="text-[10px] text-zinc-600">simulated OTX / VirusTotal / AbuseIPDB</span>}>
      <div className="flex gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && lookup()}
          placeholder="Search an IP, domain, hash or URL from your alerts…"
          className="border-zinc-700 bg-zinc-900 font-mono text-xs placeholder:text-zinc-700"
        />
        <Button size="sm" className="h-9 gap-1.5 bg-amber-500 text-black hover:bg-amber-400" onClick={lookup}>
          <Search className="h-3.5 w-3.5" /> Enrich
        </Button>
      </div>

      {result ? (
        <div className="mt-3 space-y-2">
          {known > 0 ? (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-red-400">
                <XCircle className="h-4 w-4" /> {known} intel hit{known > 1 ? 's' : ''} for <span className="font-mono">{result.query}</span>
              </div>
              {result.hits.map((h) => (
                <div key={h.id} className="rounded-md border border-red-500/30 bg-red-500/5 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="border-red-500/40 text-[10px] text-red-300">{h.type}</Badge>
                    <span className="font-mono text-xs font-bold text-zinc-200">{h.value}</span>
                    <span className="ml-auto text-[10px] text-zinc-500">confidence {h.confidence}</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-zinc-400">{h.notes}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-zinc-500">
                    <span>source: {h.source}</span>
                    <span>· first seen {h.firstSeen}</span>
                    <span>· campaign: <span className="text-fuchsia-300">{h.campaign}</span></span>
                    {h.tags.map((t) => <span key={t} className="rounded bg-zinc-800 px-1.5 py-px text-zinc-400">{t}</span>)}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <div className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> No hits for <span className="font-mono">{result.query}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                Remember: absence of intelligence is NOT absence of threat. Check domain age, ASN reputation, and whether the asset pair makes sense — fresh infrastructure (registered days ago) is often the strongest signal of all.
              </p>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 text-[11px] leading-relaxed text-zinc-600">
          Tip: copy an external IP from one of your triage alerts and enrich it here — that is the standard first pivot.
        </p>
      )}
    </Panel>
  )
}

export function IntelView() {
  const [iocFilter, setIocFilter] = useState('all')
  const [techQuery, setTechQuery] = useState('')

  const filteredIocs = useMemo(() => {
    const q = iocFilter === 'all' ? '' : iocFilter
    return IOCS.filter((i) => i.type.toLowerCase() === q || (q === '' ))
  }, [iocFilter])

  const techResult = techQuery.trim().toUpperCase().startsWith('T')
    ? MITRE_LOOKUP[techQuery.trim().toUpperCase()]
    : null

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-zinc-100">Threat Intelligence</h1>
        <p className="text-xs text-zinc-500">Indicators, campaigns and ATT&CK coverage — the context layer that turns raw alerts into decisions.</p>
      </div>

      <IntelLookup />

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="IOC feed" className="lg:col-span-2">
          <div className="mb-2 flex flex-wrap gap-1">
            {['all', 'ip', 'domain', 'hash', 'url', 'email'].map((f) => (
              <button
                key={f} onClick={() => setIocFilter(f)}
                className={cn('rounded px-2 py-1 text-[10px] font-bold uppercase transition-colors', iocFilter === f ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300')}
              >
                {f}
              </button>
            ))}
          </div>
          <ScrollArea className="max-h-96 pr-1">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-zinc-800 text-[9px] uppercase tracking-wider text-zinc-600">
                  <th className="pb-1.5 pr-2 font-semibold">Type</th>
                  <th className="pb-1.5 pr-2 font-semibold">Indicator</th>
                  <th className="pb-1.5 pr-2 font-semibold">Tags</th>
                  <th className="pb-1.5 pr-2 font-semibold">Campaign</th>
                  <th className="pb-1.5 font-semibold">Conf.</th>
                </tr>
              </thead>
              <tbody>
                {filteredIocs.map((i) => (
                  <tr key={i.id} className="border-b border-zinc-800/50 align-top">
                    <td className="py-2 pr-2"><Badge variant="outline" className="border-zinc-700 text-[9px] uppercase text-zinc-400">{i.type}</Badge></td>
                    <td className="py-2 pr-2 font-mono text-zinc-200">{i.value}</td>
                    <td className="py-2 pr-2">
                      <div className="flex flex-wrap gap-1">
                        {i.tags.map((t) => <span key={t} className="rounded bg-red-500/10 px-1.5 py-px text-[9px] font-semibold text-red-400">{t}</span>)}
                      </div>
                    </td>
                    <td className="py-2 pr-2 text-[10px] text-fuchsia-300">{i.campaign}</td>
                    <td className="py-2">
                      <span className={cn('font-semibold', i.confidence === 'High' ? 'text-red-400' : 'text-yellow-400')}>{i.confidence}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollArea>
        </Panel>

        <Panel title="Campaign tracking">
          <div className="space-y-2">
            {CAMPAIGNS.map((c) => (
              <div key={c.id} className="rounded-md border border-zinc-800 bg-zinc-900/60 p-3">
                <div className="flex items-center gap-2">
                  <Skull className="h-4 w-4 text-fuchsia-400" />
                  <span className="text-xs font-bold text-zinc-100">{c.name}</span>
                  <span className={cn('ml-auto rounded px-1.5 py-px text-[9px] font-bold', c.status === 'Active' ? 'bg-red-500/15 text-red-400' : 'bg-zinc-500/15 text-zinc-400')}>
                    {c.status}
                  </span>
                </div>
                <div className="mt-1.5 text-[10px] text-zinc-500">{c.actor} · {c.motivation}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-zinc-400">{c.summary}</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[9px] uppercase text-zinc-600">TTPs:</span>
                  {c.ttps.map((t) => (
                    <span key={t} className="rounded bg-amber-500/10 px-1.5 py-px font-mono text-[9px] font-bold text-amber-300" title={MITRE_LOOKUP[t]?.name ?? t}>{t}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* ATT&CK matrix */}
      <Panel
        title="MITRE ATT&CK — detection coverage"
        right={<span className="text-[10px] text-zinc-600">darker = weaker coverage</span>}
      >
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {MITRE_MATRIX.map((col) => (
            <div key={col.tactic} className="min-w-0">
              <div className="mb-1 truncate text-[9px] font-bold uppercase tracking-wider text-zinc-500" title={col.tactic}>{col.tactic}</div>
              <div className="space-y-1">
                {col.techniques.map((t) => (
                  <div
                    key={t.id}
                    className={cn('rounded border border-zinc-800/60 px-1.5 py-1.5', coverageColor(t.detectionCoverage))}
                    title={`${t.id} ${t.name} — ${t.detectionCoverage}% coverage`}
                  >
                    <div className="font-mono text-[9px] font-bold text-black/70">{t.id}</div>
                    <div className="truncate text-[9px] font-semibold leading-tight text-black/80">{t.name}</div>
                    <div className="text-[9px] font-bold text-black/60">{t.detectionCoverage}%</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-zinc-800 pt-3">
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
            <span className="h-2.5 w-2.5 rounded bg-red-500/70" /> &lt;35%
            <span className="ml-2 h-2.5 w-2.5 rounded bg-orange-500/70" /> 35-54%
            <span className="ml-2 h-2.5 w-2.5 rounded bg-yellow-500/70" /> 55-74%
            <span className="ml-2 h-2.5 w-2.5 rounded bg-emerald-500/70" /> 75%+
          </div>
          <div className="ml-auto flex gap-2">
            <Input
              value={techQuery} onChange={(e) => setTechQuery(e.target.value)}
              placeholder="Technique lookup (e.g. T1110)"
              className="h-8 w-44 border-zinc-700 bg-zinc-900 font-mono text-xs placeholder:text-zinc-700"
            />
            {techResult ? (
              <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 text-xs">
                <Crosshair className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-mono font-bold text-amber-300">{techQuery.trim().toUpperCase()}</span>
                <span className="text-zinc-300">{techResult.name}</span>
                <span className="hidden text-[10px] text-zinc-500 sm:inline">· {techResult.tactic}</span>
              </div>
            ) : null}
          </div>
        </div>
        {techQuery.trim().toUpperCase().startsWith('T') && !techResult ? (
          <p className="mt-2 text-[11px] text-zinc-600"><Globe className="mr-1 inline h-3 w-3" />Not in the local technique dictionary — try T1110, T1566, T1078, T1486, T1071…</p>
        ) : null}
      </Panel>

      {IOCS.length === 0 ? <EmptyState title="No IOCs" /> : null}
    </div>
  )
}
