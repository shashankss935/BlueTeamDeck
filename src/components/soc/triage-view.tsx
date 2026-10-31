'use client'

// ============================================================
// SOC Simulator — Alert Triage (queue | detail | actions)
// ============================================================

import { useMemo, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { SeverityBadge, StatusBadge, GroundTruthBadge, EmptyState, timeAgo, fmtClock, sourceColor } from './bits'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Radar, FileSearch, ArrowUpRight, CheckCircle2, StickyNote, Lightbulb, Crosshair,
  Link2, MapPin, Globe, SearchCheck, BookOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PlatformAlert } from '@/lib/soc/store'
import type { GroundTruth } from '@/lib/soc/shared/ids'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'investigating', label: 'Investigating' },
  { id: 'classified', label: 'Classified' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'resolved', label: 'Resolved' },
]

function InfoCell({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-600">{k}</div>
      <div className={cn('mt-0.5 truncate font-mono text-xs font-semibold', tone ?? 'text-zinc-200')} title={v}>{v}</div>
    </div>
  )
}

function QueueItem({ a, selected, onClick }: { a: PlatformAlert; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full border-b border-zinc-800/70 px-3 py-2.5 text-left transition-colors',
        selected ? 'border-l-2 border-l-amber-400 bg-zinc-800/60' : 'border-l-2 border-l-transparent hover:bg-zinc-800/30',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9px] text-zinc-600">{a.id}</span>
        {a.chainId ? (
          <span className="inline-flex items-center gap-0.5 rounded border border-fuchsia-500/30 bg-fuchsia-500/10 px-1 text-[9px] font-semibold text-fuchsia-300" title={`Correlated campaign: ${a.chainLabel}`}>
            <Link2 className="h-2.5 w-2.5" /> chain
          </span>
        ) : null}
        <span className="ml-auto font-mono text-[9px] text-zinc-600">{timeAgo(a.createdAt)}</span>
      </div>
      <div className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-zinc-200">{a.title}</div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <SeverityBadge s={a.severity} />
        <StatusBadge s={a.status} />
        <span className={cn('font-mono text-[9px]', sourceColor(a.source))}>{a.source}</span>
      </div>
    </button>
  )
}

function DetailPane({ alert, guided }: { alert: PlatformAlert; guided: boolean }) {
  const allAlerts = useSoc((s) => s.alerts)
  const chainPeers = useMemo(
    () => allAlerts.filter((x) => x.chainId && x.chainId === alert.chainId && x.id !== alert.id).slice(0, 4),
    [allAlerts, alert.chainId, alert.id],
  )
  return (
    <div className="space-y-4">
      {/* headline */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-zinc-500">{alert.id}</span>
          <SeverityBadge s={alert.severity} />
          <StatusBadge s={alert.status} />
          <span className={cn('font-mono text-[10px]', sourceColor(alert.source))}>{alert.source} · {alert.type}</span>
          <span className="ml-auto font-mono text-[10px] text-zinc-500">{fmtClock(alert.createdAt)}</span>
        </div>
        <h2 className="mt-1.5 text-base font-bold leading-snug text-zinc-100">{alert.title}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{alert.description}</p>
      </div>

      {/* chain correlation */}
      {alert.chainId && chainPeers.length ? (
        <div className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-fuchsia-300">
            <Link2 className="h-3.5 w-3.5" /> Correlated campaign — {alert.chainLabel}
          </div>
          <div className="mt-1.5 space-y-1">
            {chainPeers.map((p) => (
              <div key={p.id} className="flex items-center gap-2 text-[11px]">
                <span className="font-mono text-zinc-500">{p.id}</span>
                <span className="truncate text-zinc-400">{p.title}</span>
                <StatusBadge s={p.status} />
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-500">
            These alerts share attacker infrastructure — triage them as one story, not isolated events. Chain awareness is what separates Tier 1 operators from ticket-closers.
          </p>
        </div>
      ) : null}

      {/* connection grid */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Connection & context</div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <InfoCell k="Source IP" v={alert.srcIP} tone="text-orange-300" />
          <InfoCell k="Dest IP" v={alert.dstIP} tone="text-zinc-200" />
          <InfoCell k="Src Port" v={alert.srcPort != null ? String(alert.srcPort) : '—'} />
          <InfoCell k="Dst Port" v={alert.dstPort != null ? String(alert.dstPort) : '—'} />
          <InfoCell k="Protocol" v={alert.protocol} />
          <InfoCell k="Host" v={alert.hostname} />
          <InfoCell k="User" v={alert.username} />
          <InfoCell k="Asset role" v={alert.source} />
        </div>
      </div>

      {/* enrichment */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Enrichment (auto)</div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
            <div className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-600"><MapPin className="h-3 w-3" /> Geo / ASN</div>
            <div className="mt-1 text-xs text-zinc-300">{alert.enrichment.srcGeo}</div>
            <div className="font-mono text-[10px] text-zinc-500">{alert.enrichment.srcASN}</div>
            <div className="font-mono text-[10px] text-zinc-600">domain age: {alert.enrichment.whoisAge}</div>
          </div>
          <div className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-2">
            <div className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-600"><Globe className="h-3 w-3" /> Threat intel</div>
            {alert.enrichment.intelHits.map((h, i) => (
              <div key={i} className="mt-1 text-[11px] leading-snug">
                <span className="font-semibold text-zinc-300">{h.source}:</span>{' '}
                <span className={h.verdict.includes('no hits') || h.verdict.includes('clean') ? 'text-emerald-400' : 'text-red-400'}>{h.verdict}</span>{' '}
                <span className="text-zinc-600">({h.confidence})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* raw log */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Raw detection log</div>
        <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-md border border-zinc-800 bg-black/60 p-3 font-mono text-[11px] leading-relaxed text-yellow-200/90">
{alert.rawLog}
        </pre>
      </div>

      {/* MITRE */}
      <div className="flex items-center gap-3 rounded-md border border-amber-500/25 bg-amber-500/5 px-3 py-2.5">
        <Crosshair className="h-5 w-5 shrink-0 text-amber-400" />
        <div className="min-w-0">
          <div className="font-mono text-xs font-bold text-amber-300">{alert.mitreId} — {alert.mitreName}</div>
          <div className="text-[11px] text-zinc-400">Tactic: {alert.mitreTactic}</div>
        </div>
      </div>

      {/* guided hints */}
      {guided && !alert.classification ? (
        <div className="rounded-lg border border-teal-500/25 bg-teal-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
            <Lightbulb className="h-3.5 w-3.5" /> Triage guide (Guided mode)
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{alert.triageGuide}</p>
        </div>
      ) : null}

      {/* post-decision learning card */}
      {alert.classification ? (
        <div className={cn(
          'rounded-lg border p-3',
          alert.classification === alert.groundTruth ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5',
        )}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <SearchCheck className="h-3.5 w-3.5 text-zinc-400" />
            <span className="text-zinc-400">Your call:</span>
            <GroundTruthBadge g={alert.classification} />
            <span className="text-zinc-500">·</span>
            <span className="text-zinc-400">Answer:</span>
            <GroundTruthBadge g={alert.groundTruth} />
            <span className={cn('ml-auto font-mono text-[10px]', alert.classification === alert.groundTruth ? 'text-emerald-400' : 'text-red-400')}>
              {alert.classification === alert.groundTruth ? 'CORRECT' : 'REVIEW'}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400"><span className="font-semibold text-zinc-300">Why:</span> {alert.why}</p>
        </div>
      ) : null}

      {/* recommended actions (guided) */}
      {guided && alert.groundTruth === 'True Positive' ? (
        <div>
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Response actions (reference)</div>
          <ol className="space-y-1">
            {alert.actions.map((a, i) => (
              <li key={i} className="flex gap-2 rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px] leading-snug text-zinc-400">
                <span className="font-mono font-bold text-amber-400/80">{i + 1}</span> {a}
              </li>
            ))}
          </ol>
          <p className="mt-1.5 text-[10px] text-zinc-600">Shown in Guided mode. Execute them by escalating/resolving appropriately.</p>
        </div>
      ) : null}

      {/* notes + timeline */}
      {alert.triageNotes.length ? (
        <div>
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Investigation notes</div>
          <div className="space-y-1">
            {alert.triageNotes.map((n, i) => (
              <div key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px] text-zinc-300">
                <span className="font-mono text-[9px] text-zinc-600">{fmtClock(n.at)} · {n.by}</span>
                <div>{n.text}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Alert timeline</div>
        <div className="space-y-1 border-l border-zinc-800 pl-3">
          {alert.timeline.map((t, i) => (
            <div key={i} className="relative text-[11px] leading-snug">
              <span className="absolute -left-[17px] top-1 h-1.5 w-1.5 rounded-full bg-zinc-600" />
              <span className="font-mono text-[9px] text-zinc-600">{fmtClock(t.at)}</span>{' '}
              <span className="text-zinc-600">{t.by}:</span> <span className="text-zinc-400">{t.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ActionsPane({ alert }: { alert: PlatformAlert }) {
  const { act, progress } = useSoc()
  const [tier, setTier] = useState('1')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const done = alert.status === 'Resolved'

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    await act(action)
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">1 · Investigate</div>
        <Button
          variant="outline" size="sm" disabled={busy || done || alert.status !== 'New'}
          className="h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-yellow-500/50 hover:text-yellow-300"
          onClick={() => void run({ type: 'investigate', alertId: alert.id })}
        >
          <FileSearch className="h-3.5 w-3.5" /> Begin investigation
        </Button>
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">Read the log, check enrichment, query context — then classify.</p>
      </div>

      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">2 · Classify</div>
        <div className="space-y-1.5">
          {(['True Positive', 'False Positive', 'Benign True Positive'] as GroundTruth[]).map((g) => (
            <Button
              key={g} variant="outline" size="sm" disabled={busy || done || !!alert.classification}
              className={cn(
                'h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs',
                g === 'True Positive' && 'hover:border-red-500/60 hover:text-red-300',
                g === 'False Positive' && 'hover:border-zinc-400/60 hover:text-zinc-200',
                g === 'Benign True Positive' && 'hover:border-teal-500/60 hover:text-teal-300',
              )}
              onClick={() => void run({ type: 'classify', alertId: alert.id, classification: g })}
            >
              {g === 'True Positive' ? <Radar className="h-3.5 w-3.5 text-red-400" /> : g === 'False Positive' ? <CheckCircle2 className="h-3.5 w-3.5 text-zinc-400" /> : <BookOpen className="h-3.5 w-3.5 text-teal-400" />}
              {g}
            </Button>
          ))}
        </div>
        {alert.classification ? (
          <div className="mt-1.5 rounded border border-zinc-800 bg-zinc-900/50 px-2 py-1.5 text-[10px] text-zinc-500">
            Classified: <span className="font-semibold text-zinc-300">{alert.classification}</span> — see the learning card in the detail pane.
          </div>
        ) : null}
      </div>

      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">3 · Escalate</div>
        <Select value={tier} onValueChange={setTier} disabled={busy || done}>
          <SelectTrigger className="h-8 w-full border-zinc-700 bg-zinc-900 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            <SelectItem value="1" className="text-xs">Tier 2 — Senior Analyst</SelectItem>
            <SelectItem value="2" className="text-xs">Tier 3 — IR Team (opens incident)</SelectItem>
            <SelectItem value="3" className="text-xs">CSIRT — Emergency (opens incident)</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline" size="sm" disabled={busy || done} onClick={() => void run({ type: 'escalate', alertId: alert.id, tier: parseInt(tier) })}
          className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-orange-500/60 hover:text-orange-300"
        >
          <ArrowUpRight className="h-3.5 w-3.5" /> Escalate
        </Button>
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">Escalating a Critical true positive to IR/CSIRT earns bonus XP. Over-escalating benign noise burns emergency capacity.</p>
      </div>

      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">4 · Resolve</div>
        <Button
          variant="outline" size="sm" disabled={busy || done} onClick={() => void run({ type: 'resolve', alertId: alert.id })}
          className="h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-emerald-500/60 hover:text-emerald-300"
        >
          <CheckCircle2 className="h-3.5 w-3.5" /> Mark resolved
        </Button>
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">Requires classification first — closures without disposition destroy triage-quality data.</p>
      </div>

      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Add note</div>
        <Textarea
          value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What did you check? (e.g. '0 successful logins from src, IP on AbuseIPDB')"
          className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-700"
        />
        <Button
          variant="outline" size="sm" disabled={busy || !note.trim()} onClick={() => { void run({ type: 'note', alertId: alert.id, text: note.trim() }); setNote('') }}
          className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-zinc-400 hover:text-zinc-100"
        >
          <StickyNote className="h-3.5 w-3.5" /> Save note (+1 XP)
        </Button>
      </div>
    </div>
  )
}

export function TriageView() {
  const { alerts, selectedAlertId, selectAlert, triageFilter, setTriageFilter, progress, act } = useSoc()

  const filtered = useMemo(() => {
    switch (triageFilter) {
      case 'new': return alerts.filter((a) => a.status === 'New')
      case 'investigating': return alerts.filter((a) => a.status === 'Investigating')
      case 'classified': return alerts.filter((a) => a.status === 'Classified')
      case 'escalated': return alerts.filter((a) => a.status === 'Escalated')
      case 'resolved': return alerts.filter((a) => a.status === 'Resolved')
      default: return alerts
    }
  }, [alerts, triageFilter])

  const selected = alerts.find((a) => a.id === selectedAlertId) ?? null
  const guided = progress?.guidedMode ?? true

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Alert Triage</h1>
          <p className="text-xs text-zinc-500">Read → enrich → query → classify → act. Accuracy and judgment earn XP.</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-1.5">
          <Lightbulb className={cn('h-3.5 w-3.5', guided ? 'text-teal-400' : 'text-zinc-600')} />
          <span className="text-[11px] text-zinc-400">Guided mode</span>
          <Switch
            checked={guided}
            onCheckedChange={(v) => void act({ type: 'guided-mode', enabled: v })}
            aria-label="Toggle guided mode"
            className="data-[state=checked]:bg-teal-500"
          />
        </div>
      </div>

      {/* Desktop 3-pane */}
      <div className="hidden gap-3 xl:grid xl:grid-cols-[300px_minmax(0,1fr)_270px]">
        <div className="flex max-h-[calc(100vh-190px)] flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/40">
          <div className="border-b border-zinc-800 p-2.5">
            <div className="flex flex-wrap gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id} onClick={() => setTriageFilter(f.id)}
                  className={cn(
                    'rounded px-2 py-1 text-[10px] font-semibold transition-colors',
                    triageFilter === f.id ? 'bg-amber-500 text-black' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            {filtered.length ? (
              filtered.map((a) => <QueueItem key={a.id} a={a} selected={a.id === selectedAlertId} onClick={() => selectAlert(a.id)} />)
            ) : (
              <EmptyState title="No alerts in this filter" hint="New detections arrive continuously from the engine." />
            )}
          </ScrollArea>
          <div className="border-t border-zinc-800 px-3 py-1.5 text-[10px] text-zinc-600">{filtered.length} alerts</div>
        </div>

        <div className="max-h-[calc(100vh-190px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          {selected ? <DetailPane alert={selected} guided={guided} /> : (
            <EmptyState icon={<Radar className="h-10 w-10" />} title="Select an alert from the queue" hint="Work top-down: Critical and ongoing first. Use filters to manage the flow." />
          )}
        </div>

        <div className="max-h-[calc(100vh-190px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40 p-3.5">
          {selected ? <ActionsPane alert={selected} /> : <EmptyState title="Actions appear here" hint="Investigate → classify → escalate/resolve." />}
        </div>
      </div>

      {/* Mobile / tablet tabs */}
      <div className="xl:hidden">
        <Tabs defaultValue="queue">
          <TabsList className="grid h-9 w-full grid-cols-3 bg-zinc-900">
            <TabsTrigger value="queue" className="text-xs">Queue ({filtered.length})</TabsTrigger>
            <TabsTrigger value="detail" className="text-xs">Detail</TabsTrigger>
            <TabsTrigger value="actions" className="text-xs">Actions</TabsTrigger>
          </TabsList>
          <TabsContent value="queue" className="mt-2">
            <div className="flex flex-wrap gap-1 pb-2">
              {FILTERS.map((f) => (
                <button
                  key={f.id} onClick={() => setTriageFilter(f.id)}
                  className={cn(
                    'rounded px-2 py-1 text-[10px] font-semibold transition-colors',
                    triageFilter === f.id ? 'bg-amber-500 text-black' : 'bg-zinc-800/70 text-zinc-400',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="max-h-[60vh] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40">
              {filtered.length ? (
                filtered.map((a) => <QueueItem key={a.id} a={a} selected={a.id === selectedAlertId} onClick={() => selectAlert(a.id)} />)
              ) : (
                <EmptyState title="No alerts in this filter" />
              )}
            </div>
          </TabsContent>
          <TabsContent value="detail" className="mt-2">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
              {selected ? <DetailPane alert={selected} guided={guided} /> : <EmptyState title="Pick an alert from the Queue tab first" />}
            </div>
          </TabsContent>
          <TabsContent value="actions" className="mt-2">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3.5">
              {selected ? <ActionsPane alert={selected} /> : <EmptyState title="Pick an alert first" />}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
