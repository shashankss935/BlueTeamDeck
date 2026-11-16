'use client'

// ============================================================
// SOC Simulator — Alert Triage v10 (queue | investigation | actions)
// Left: filterable, searchable, sortable queue with campaign chips
// Centre: context-sensitive tabbed investigation workspace
// Right: evidence checklist, classification, severity adjustment,
//        containment, escalation, closure summary + score
// ============================================================

import { useMemo, useRef, useState, useEffect } from 'react'
import { useSoc } from '@/store/soc-client'
import { SeverityBadge, StatusBadge, GroundTruthBadge, EmptyState, timeAgo, fmtClock, sourceColor, SEV_ORDER } from './bits'
import {
  LogsTab, TimelineTab, EmailTab, IdentityTab, EndpointTab, NetworkTab, CloudTab,
  IntelTab, MitreTab, RelatedTab, ScoreCard, ChecklistPanel, Cell, AiAnalystTab,
  EntitiesTab, HuntTab, EvidenceTabStrip, CorpContextTab,
} from './triage-tabs'
import { riskTone, productFor } from '@/lib/soc/shared/siem'
import type { AlertEntity } from '@/lib/soc/shared/ids'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Radar, FileSearch, ArrowUpRight, CheckCircle2, StickyNote, Lightbulb, Crosshair,
  Link2, SearchCheck, BookOpen, Search, ChevronLeft, ChevronDown, ChevronUp, ShieldCheck, SlidersHorizontal,
  Inbox, ArrowLeftRight, X, GraduationCap, Route, Users, Flame,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AlertView } from '@/lib/soc/store'
import type { GroundTruth, Severity } from '@/lib/soc/shared/ids'
import type { AnalystLevel } from '@/lib/soc/training/types'
import { tierBadgeClass, tierForAlert, tierQueue } from '@/lib/soc/tiers'
import { TierSwitcher, TierWorkbench, loadTierSeat, saveTierSeat, type TierSeat } from './tier-workbench'
import { slaState, fmtSlaMin, slaTone } from '@/lib/soc/sla'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'investigating', label: 'Investigating' },
  { id: 'classified', label: 'Classified' },
  { id: 'escalated', label: 'Escalated' },
  { id: 'resolved', label: 'Resolved' },
]

// v13 — analyst-level training focus: the queue can be filtered to alerts
// SUITABLE for the chosen level, and the workspace adapts its coaching.
type LevelFocus = 'all' | AnalystLevel
const LEVEL_FOCUS: LevelFocus[] = ['all', 'L1', 'L2', 'L3']
const LEVEL_HINTS: Record<Exclude<LevelFocus, 'all'>, string> = {
  L1: 'Fundamentals: phishing, brute force, malware, obvious noise — guided method, hints on.',
  L2: 'Correlation work: identity attacks, persistence, lateral movement, campaign scoping.',
  L3: 'Hunting-grade: C2, tunneling, Kerberoasting, cloud keys — no guides, hunt-first workflow.',
}
const levelsOf = (a: AlertView): string[] => (a.levels?.length ? a.levels : ['L1', 'L2', 'L3'])
// v65: seat names for the queue empty-state copy
const TIER_SEAT_LABEL: Record<'L1' | 'L2' | 'L3', string> = {
  L1: 'L1 first-response triage',
  L2: 'L2 incident response',
  L3: 'L3 hunt backlog',
}

// fallback risk score when the alert predates the v12 product-realism engine
const RISK_FALLBACK: Record<string, number> = { Critical: 88, High: 72, Medium: 46, Low: 20, Info: 8 }
const riskOf = (a: { riskScore?: number; severity: string }) => a.riskScore ?? RISK_FALLBACK[a.severity] ?? 30

// ---------------- queue item ----------------

/** v33: SLA countdown chip — same clock as the Command Center queue. */
function SlaChip({ a }: { a: AlertView }) {
  const s = slaState(a)
  if (!s) return null
  const tone = slaTone(s)
  return (
    <span
      title={`Response-time target ${fmtSlaMin(s.slaMin)} — ${s.breached ? `breached ${fmtSlaMin(s.ageMin - s.slaMin)} ago` : `${fmtSlaMin(s.slaMin - s.ageMin)} left`}`}
      className={cn(
        'rounded px-1 font-mono text-[9px] font-bold tabular-nums',
        tone === 'breached' ? 'bg-red-500/15 text-red-400' : tone === 'warn' ? 'bg-orange-500/10 text-orange-300' : 'bg-emerald-500/10 text-emerald-400',
      )}
    >
      {s.breached ? `SLA+${fmtSlaMin(s.ageMin - s.slaMin)}` : `⏱${fmtSlaMin(s.slaMin - s.ageMin)}`}
    </span>
  )
}

function QueueItem({ a, selected, onClick, level, checked, onToggleCheck }: { a: AlertView; selected: boolean; onClick: () => void; level: LevelFocus; checked: boolean; onToggleCheck: () => void }) {
  const risk = riskOf(a)
  const fits = levelsOf(a)
  return (
    <button
      onClick={onClick}
      data-alert-row={a.id}
      // v48 R18: keyboard focus must be visible on queue rows (Tab cycles
      // the queue; Enter/Space opens the alert in the workspace)
      className={cn(
        'w-full border-b border-zinc-800/70 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400/70',
        selected ? 'border-l-2 border-l-amber-400 bg-zinc-800/60' : 'border-l-2 border-l-transparent hover:bg-zinc-800/30',
      )}
    >
      <div className="flex items-center gap-2">
        {/* v33: bulk-select checkbox — span, not input, so it nests legally
            inside the row button; clicks stop propagation */}
        <span
          role="checkbox"
          aria-checked={checked}
          aria-label={`Select ${a.id} for bulk action`}
          tabIndex={0}
          onClick={(e) => { e.stopPropagation(); onToggleCheck() }}
          onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onToggleCheck() } }}
          className={cn(
            'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70',
            checked ? 'border-cyan-400 bg-cyan-400/90 text-zinc-950' : 'border-zinc-600 bg-zinc-900 text-transparent hover:border-cyan-400/60',
          )}
        >
          <CheckCircle2 className="h-2.5 w-2.5" aria-hidden />
        </span>
        <span className="font-mono text-[9px] text-zinc-600">{a.id}</span>
        {a.chainId ? (
          <span className="inline-flex items-center gap-0.5 rounded border border-fuchsia-500/30 bg-fuchsia-500/10 px-1 text-[9px] font-semibold text-fuchsia-300" title={`Correlated campaign: ${a.chainLabel}`}>
            <Link2 className="h-2.5 w-2.5" /> campaign
          </span>
        ) : null}
        {level !== 'all' && fits.includes(level) ? (
          <span className="inline-flex items-center gap-0.5 rounded border border-teal-500/30 bg-teal-500/10 px-1 text-[9px] font-bold text-teal-300" title={`Recommended for ${level} training`}>
            <GraduationCap className="h-2.5 w-2.5" /> {level} fit
          </span>
        ) : null}
        {(() => {
          // v65: the OPERATIONAL tier that owns this alert (badge tooltip
          // explains the routing rule — real-SOC queue ownership)
          const r = tierForAlert({ ...a, escalationTier: undefined })
          return (
            <span className={cn('rounded border px-1 font-mono text-[9px] font-bold', tierBadgeClass(r.tier))} title={`Owned by ${r.tier}: ${r.reason}`}>
              {r.tier}
            </span>
          )
        })()}
        <span className="ml-auto font-mono text-[9px] text-zinc-600">{timeAgo(a.createdAt)}</span>
      </div>
      <div className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-zinc-200">{a.title}</div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <SeverityBadge s={a.severity} />
        <StatusBadge s={a.status} />
        <span className={cn('rounded border px-1 font-mono text-[9px] font-bold', riskTone(risk))} title="Risk score (Splunk RBA-style: severity + intel + asset criticality + confidence)">R:{risk}</span>
        <SlaChip a={a} />
        <span className={cn('font-mono text-[9px]', sourceColor(a.source))} title={`${a.productVendor ?? ''} — ${a.productName ?? a.source}`}>{a.productVendor ? `${a.productVendor} · ${a.source}` : a.source}</span>
        <span className="font-mono text-[9px] text-zinc-600" title="MITRE ATT&CK technique">{a.mitreId}</span>
        <span className="ml-auto font-mono text-[9px] text-zinc-600" title="Suitable analyst levels">{fits.join('/')}</span>
      </div>
    </button>
  )
}

// ---------------- scenario challenge (from the SOC Analyst Playbook) ----------------

function ScenarioCard({ a }: { a: AlertView }) {
  // v60 P1.1: the scenario is resolved SERVER-side (templateKey never ships)
  const sc = a.scenario
  const [open, setOpen] = useState(false)
  if (!sc) return null
  return (
    <div className="rounded-lg border border-violet-500/30 bg-violet-500/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <Crosshair className="h-3.5 w-3.5 text-violet-300" />
        <span className="text-[11px] font-bold text-violet-300">Scenario challenge</span>
        <span className="rounded bg-violet-500/15 px-1.5 py-px font-mono text-[9px] font-bold text-violet-300" title="MITRE ATT&CK technique from the playbook scenario">{sc.mitre}</span>
        <span className="ml-auto text-[9px] text-zinc-600">SOC Analyst Playbook · scenario {sc.n}</span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">{sc.question}</p>
      <p className="mt-1 text-[10px] text-zinc-600">Work the evidence tabs and form your own answer — then compare it with the model response.</p>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="mt-2 inline-flex items-center gap-1 rounded border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[10px] font-bold text-violet-300 transition-colors hover:bg-violet-500/20"
      >
        {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {open ? 'Hide model response' : 'Reveal model response'}
      </button>
      {open ? (
        <div className="mt-2.5 space-y-2.5 border-t border-violet-500/20 pt-2.5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300/80">How a strong analyst works it</div>
            <ol className="mt-1 space-y-1">
              {sc.investigation.map((step, i) => (
                <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-zinc-300">
                  <span className="mt-px shrink-0 font-mono text-[9px] font-bold text-violet-400/80">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-1.5">
            <div>
              <div className="mb-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">Splunk SPL</div>
              <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded-md border border-[#20304E] bg-black/60 p-2 font-mono text-[10.5px] leading-relaxed text-amber-300/90">{sc.spl}</pre>
            </div>
            <div>
              <div className="mb-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">Microsoft Sentinel KQL</div>
              <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded-md border border-[#20304E] bg-black/60 p-2 font-mono text-[10.5px] leading-relaxed text-sky-200/90">{sc.kql}</pre>
            </div>
            <p className="text-[10px] leading-relaxed text-zinc-500"><span className="font-semibold text-zinc-400">What it reveals:</span> {sc.explains}</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------------- overview tab ----------------

function OverviewTab({ alert: a, guided }: { alert: AlertView; guided: boolean }) {
  const prod = productFor(a.source)
  return (
    <div className="space-y-4">
      {/* identification */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Alert identification</div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Alert ID" v={a.id} tone="text-amber-300" />
          <Cell k="Detection product" v={a.productName ?? `${prod.vendor} — ${a.source}`} mono={false} />
          <Cell k="Detection rule" v={a.detectionRule ?? '—'} />
          <Cell k="Risk score (RBA)" v={`${riskOf(a)} / 100`} tone="text-amber-300" />
          <Cell k="Category" v={a.category ?? '—'} mono={false} />
          <Cell k="Created (UTC)" v={a.createdAt.replace('T', ' ').substring(0, 19) + 'Z'} />
          <Cell k="Original event (UTC)" v={a.eventTime ? a.eventTime.replace('T', ' ').substring(0, 19) + 'Z' : '—'} />
          <Cell k="Detection confidence" v={a.detectionConfidence ?? '—'} tone="text-amber-300" />
        </div>
        <p className="mt-1 text-[10px] text-zinc-600">Risk score is Splunk risk-based-alerting style: severity + threat-intel verdict + asset criticality + detection confidence. Original event time precedes detection latency.</p>
      </div>

      {/* description */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">What happened</div>
        <p className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2.5 text-xs leading-relaxed text-zinc-300">{a.description}</p>
      </div>

      {/* connection & asset context */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Connection & asset context</div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Source IP" v={a.srcIP} tone="text-orange-300" />
          <Cell k="Dest IP" v={a.dstIP} />
          <Cell k="Src Port" v={a.srcPort ?? '—'} />
          <Cell k="Dst Port" v={a.dstPort ?? '—'} />
          <Cell k="Protocol" v={a.protocol} />
          <Cell k="Host" v={a.hostname} />
          <Cell k="User" v={a.username} />
          <Cell k="Network zone" v={a.networkZone ?? '—'} mono={false} />
          <Cell k="Asset role" v={a.assetRole ?? '—'} mono={false} />
          <Cell k="Device" v={a.deviceInfo ?? '—'} mono={false} />
        </div>
        {(a.relatedUsers?.length || a.relatedAssets?.length) ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {a.relatedUsers?.map((u) => (
              <span key={u} className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">user: {u}</span>
            ))}
            {a.relatedAssets?.map((x) => (
              <span key={x} className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">asset: {x}</span>
            ))}
          </div>
        ) : null}
      </div>

      {/* scenario challenge — playbook question bound to this alert type */}
      <ScenarioCard a={a} />

      {/* guided hint */}
      {guided && !a.classification ? (
        <div className="rounded-lg border border-teal-500/25 bg-teal-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
            <Lightbulb className="h-3.5 w-3.5" /> Triage guide (Guided mode)
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{a.triageGuide}</p>
        </div>
      ) : null}

      {/* learning card */}
      {a.classification ? (
        <div className={cn(
          'rounded-lg border p-3',
          a.classificationCorrect ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5',
        )}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <SearchCheck className="h-3.5 w-3.5 text-zinc-400" />
            <span className="text-zinc-400">Your call:</span>
            <GroundTruthBadge g={a.classification} />
            <span className="text-zinc-500">·</span>
            <span className="text-zinc-400">Answer:</span>
            {a.groundTruth ? <GroundTruthBadge g={a.groundTruth} /> : null}
            <span className={cn('ml-auto font-mono text-[10px]', a.classificationCorrect ? 'text-emerald-400' : 'text-red-400')}>
              {a.classificationCorrect ? 'CORRECT' : 'REVIEW'}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400"><span className="font-semibold text-zinc-300">Why:</span> {a.why ?? 'revealed at debrief'}</p>
        </div>
      ) : null}

      {/* response plan reference (guided) */}
      {guided && a.evidence ? (
        <div>
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Response plan (NIST-aligned reference)</div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {([
              ['Investigate', a.evidence.response.investigate],
              ['Contain', a.evidence.response.contain],
              ['Eradicate', a.evidence.response.eradicate],
              ['Recover', a.evidence.response.recover],
            ] as const).map(([phase, items]) => (
              <div key={phase} className="rounded-md border border-zinc-800 bg-zinc-900/50 px-2.5 py-2">
                <div className="text-[9px] font-bold uppercase tracking-wider text-amber-400/80">{phase}</div>
                <ul className="mt-1 space-y-0.5">
                  {items.slice(0, 3).map((x, i) => (
                    <li key={i} className="text-[11px] leading-snug text-zinc-400">• {x}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-600"><span className="font-semibold text-zinc-500">Escalation:</span> {a.evidence.response.escalate}</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-600"><span className="font-semibold text-zinc-500">Closure requires:</span> {a.evidence.response.closure.replace(/^Closure requires:\s*/i, '')}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------- notes tab ----------------

function NotesTab({ a }: { a: AlertView }) {
  return (
    <div className="space-y-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Investigation notes ({a.triageNotes.length})</div>
      {a.triageNotes.length ? (
        <div className="space-y-1.5">
          {a.triageNotes.map((n, i) => (
            <div key={i} className="rounded border border-zinc-800/70 bg-zinc-900/40 px-2.5 py-1.5 text-[11px] text-zinc-300">
              <span className="font-mono text-[9px] text-zinc-600">{fmtClock(n.at)} · {n.by}</span>
              <div>{n.text}</div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No notes yet" hint="Document what you checked and what you concluded — use the Add note box in the Actions pane." />
      )}
      {a.closureSummary ? (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Closure summary</div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">{a.closureSummary}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------- detail pane with context-sensitive tabs ----------------

function DetailPane({ alert: a, guided, level, all, onOpenPeer, onCreateIncident, onPivot }: {
  alert: AlertView
  guided: boolean
  level: LevelFocus
  all: AlertView[]
  onOpenPeer: (id: string) => void
  onCreateIncident: () => void
  onPivot: (value: string) => void
}) {
  const { act } = useSoc()
  const ev = a.evidence
  const hasPeers = !!a.chainId && all.some((x) => x.chainId === a.chainId)

  // context-sensitive tab list — never render empty/irrelevant tabs
  const tabs = useMemo(() => {
    const t: Array<{ id: string; label: string }> = [{ id: 'overview', label: 'Overview' }]
    t.push({ id: 'entities', label: 'Entities' })
    t.push({ id: 'logs', label: 'Logs' })
    if (ev?.corp) t.push({ id: 'context', label: 'Context (HR/CMDB)' })
    if (ev?.email) t.push({ id: 'email', label: 'Email' })
    if (ev?.identity) t.push({ id: 'identity', label: 'Identity' })
    if (ev?.endpoint) t.push({ id: 'endpoint', label: 'Endpoint' })
    if (ev?.network) t.push({ id: 'network', label: 'Network' })
    if (ev?.cloud) t.push({ id: 'cloud', label: 'Cloud' })
    t.push({ id: 'timeline', label: 'Timeline' })
    t.push({ id: 'intel', label: 'Threat Intel' })
    t.push({ id: 'hunt', label: 'Hunt (SPL/KQL)' })
    t.push({ id: 'mitre', label: 'MITRE' })
    t.push({ id: 'ai', label: 'AI Analyst' })
    if (hasPeers) t.push({ id: 'related', label: `Campaign (${all.filter((x) => x.chainId === a.chainId).length})` })
    t.push({ id: 'notes', label: `Notes (${a.triageNotes.length})` })
    return t
  }, [ev, hasPeers, all, a.chainId, a.triageNotes.length])

  // track evidence viewing server-side (drives investigation scoring)
  const tracked = useRef<Set<string>>(new Set())
  useEffect(() => {
    tracked.current = new Set()
  }, [a.id])
  function handleTabChange(id: string) {
    if (id === 'ai') return // AI mentor is coaching, not evidence — not scored
    if (!tracked.current.has(id)) {
      tracked.current.add(id)
      void act({ type: 'track-view', alertId: a.id, tab: id })
    }
  }

  return (
    <Tabs key={a.id} defaultValue={level === 'L3' ? 'hunt' : level === 'L2' && hasPeers ? 'related' : 'overview'} onValueChange={handleTabChange}>
      {level !== 'all' ? <div className="mb-2"><LevelCoach level={level} guided={guided} a={a} all={all} onOpenPeer={onOpenPeer} /></div> : null}
      <EvidenceTabStrip>
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="whitespace-nowrap px-2.5 text-[11px]">{t.label}</TabsTrigger>
        ))}
      </EvidenceTabStrip>

      <div className="mt-3">
        <TabsContent value="overview"><OverviewTab alert={a} guided={guided} /></TabsContent>
        <TabsContent value="entities"><EntitiesTab a={a} all={all} onPivot={onPivot} /></TabsContent>
        <TabsContent value="logs"><LogsTab a={a} /></TabsContent>
        {ev?.email ? <TabsContent value="email"><EmailTab e={ev.email} /></TabsContent> : null}
        {ev?.identity ? <TabsContent value="identity"><IdentityTab e={ev.identity} /></TabsContent> : null}
        {ev?.endpoint ? <TabsContent value="endpoint"><EndpointTab e={ev.endpoint} /></TabsContent> : null}
        {ev?.network ? <TabsContent value="network"><NetworkTab e={ev.network} /></TabsContent> : null}
        {ev?.cloud ? <TabsContent value="cloud"><CloudTab e={ev.cloud} /></TabsContent> : null}
        {ev?.corp ? <TabsContent value="context"><CorpContextTab a={a} level={level === 'all' ? 'L2' : (level as 'L1' | 'L2' | 'L3')} /></TabsContent> : null}
        <TabsContent value="timeline"><TimelineTab a={a} /></TabsContent>
        <TabsContent value="intel"><IntelTab a={a} /></TabsContent>
        <TabsContent value="hunt"><HuntTab a={a} /></TabsContent>
        <TabsContent value="mitre"><MitreTab a={a} /></TabsContent>
        <TabsContent value="ai"><AiAnalystTab a={a} /></TabsContent>
        {hasPeers ? (
          <TabsContent value="related">
            <RelatedTab a={a} all={all} onOpenPeer={onOpenPeer} onCreateIncident={onCreateIncident} />
          </TabsContent>
        ) : null}
        <TabsContent value="notes"><NotesTab a={a} /></TabsContent>
      </div>
    </Tabs>
  )
}

// ---------------- actions pane ----------------

// ---------------- v66 ACTIONS WORKFLOW — the redesigned stepper ----------------
// The four phases (Investigate → Classify → Escalate → Resolve) now render
// as ONE state-aware workflow: a numbered rail with per-step status chips
// (checklist progress, disposition, containment count, closure), an
// auto-following "you are here" recommendation, and collapsible steps so
// the pane shows where you ARE instead of fourteen equal boxes. Every
// action and grading rule is unchanged — this is structure, not rules.

type StepState = 'done' | 'active' | 'available'

const STEP_TONE: Record<StepState, { ring: string; dot: string; label: string }> = {
  done: { ring: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', dot: 'bg-emerald-400', label: 'text-emerald-300' },
  active: { ring: 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300', dot: 'bg-cyan-400', label: 'text-cyan-200' },
  available: { ring: 'border-zinc-700 bg-zinc-900/60 text-zinc-500', dot: 'bg-zinc-600', label: 'text-zinc-400' },
}

// v67: the live confidence-slider value per alert, so the keyboard (1/2/3)
// classification records the confidence the analyst actually stated instead
// of a hardcoded number that skews the calibration report (Career view).
const confByAlert = new Map<string, number>()
// bulk close-as-FP has no per-alert slider — it states the default
const BULK_CONFIDENCE = 75

function ActionsPane({ alert: a }: { alert: AlertView }) {
  const { act } = useSoc()
  const [tier, setTier] = useState('1')
  const [note, setNote] = useState('')
  const [newSev, setNewSev] = useState<string>('unchanged')
  const [sevJust, setSevJust] = useState('')
  const [summary, setSummary] = useState('')
  const [conf, setConf] = useState(() => confByAlert.get(a.id) ?? 75) // v30 #10 — pre-disposition confidence (v67: remembers per alert)
  const [busy, setBusy] = useState(false)
  // v66: which step the analyst pinned open (null = follow the workflow)
  const [pinned, setPinned] = useState<number | null>(null)

  const done = a.status === 'Resolved'
  const escalated = a.status === 'Escalated'
  const checklistTotal = a.evidence?.checklist?.length ?? 0
  const checklistDone = a.checklistDone.length
  const containmentDone = a.containment.length
  const containmentTotal = a.evidence?.response?.contain?.length ?? 0

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    await act(action)
    setBusy(false)
  }

  async function runSeverity() {
    if (busy || newSev === 'unchanged') return
    setBusy(true)
    const r = await act({ type: 'adjust-severity', alertId: a.id, severity: newSev, justification: sevJust })
    if (r?.ok) { setNewSev('unchanged'); setSevJust('') }
    setBusy(false)
  }

  // workflow position: what the alert state says the analyst is doing now
  const stepId = done ? 4 : escalated ? 4 : a.classification ? 3 : a.status !== 'New' ? 2 : 1
  const expanded = pinned ?? stepId

  const steps: Array<{ id: number; title: string; icon: typeof FileSearch; state: StepState; chip?: string }> = [
    {
      id: 1, title: 'Investigate', icon: FileSearch,
      state: a.status !== 'New' ? 'done' : 'active',
      chip: a.status !== 'New' && checklistTotal ? `checklist ${checklistDone}/${checklistTotal}` : undefined,
    },
    {
      id: 2, title: 'Classify', icon: Radar,
      state: a.classification ? 'done' : a.status !== 'New' ? 'active' : 'available',
      chip: a.classification,
    },
    {
      id: 3, title: 'Escalate', icon: ArrowUpRight,
      state: escalated ? 'done' : a.classification ? 'active' : 'available',
      chip: escalated ? 'escalated' : containmentDone ? `${containmentDone}/${containmentTotal} contained` : undefined,
    },
    {
      id: 4, title: 'Resolve', icon: CheckCircle2,
      state: done ? 'done' : 'available',
      chip: done ? 'closed' : undefined,
    },
  ]
  const finished = steps.filter((x) => x.state === 'done').length

  function stepShell(id: number, title: string, icon: typeof FileSearch, state: StepState, chip: string | undefined, hint: string, children: React.ReactNode) {
    const tone = STEP_TONE[state]
    const open = expanded === id
    const Icon = icon
    return (
      <div className={cn('overflow-hidden rounded-lg border transition-colors', open ? 'border-zinc-700 bg-zinc-900/60' : 'border-zinc-800 bg-zinc-900/30')}>
        <button
          onClick={() => setPinned(pinned === id ? null : id)}
          aria-expanded={open}
          className="flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-zinc-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
        >
          <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-bold', tone.ring)}>
            {state === 'done' ? <CheckCircle2 className="h-3 w-3" /> : id}
          </span>
          <Icon className={cn('h-3.5 w-3.5 shrink-0', tone.label)} />
          <span className={cn('text-xs font-semibold', open ? 'text-zinc-100' : 'text-zinc-400')}>{title}</span>
          {chip ? (
            <span className="rounded border border-zinc-700 bg-zinc-950/60 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">{chip}</span>
          ) : null}
          <span className="ml-auto flex items-center gap-1.5">
            {state === 'active' && !open ? <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} /> : null}
            {open ? <ChevronUp className="h-3 w-3 text-zinc-600" /> : <ChevronDown className="h-3 w-3 text-zinc-600" />}
          </span>
        </button>
        {open ? (
          <div className="border-t border-zinc-800 px-3 py-2.5">
            {hint ? <p className="mb-2 text-[10px] leading-relaxed text-zinc-600">{hint}</p> : null}
            {children}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* workflow header: practice entry + live position in the 4-phase run */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Response workflow</div>
            <div className="text-xs font-semibold text-zinc-200">
              {done ? 'Workflow complete — review the scorecard below' : `Step ${stepId} of 4 · ${steps[stepId - 1]!.title}`}
            </div>
          </div>
          <span className="font-mono text-[10px] text-zinc-500">{finished}/4 done</span>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {steps.map((x) => (
            <div key={x.id} className={cn('h-1 flex-1 rounded-full', x.state === 'done' ? 'bg-emerald-500/70' : x.id === stepId ? 'bg-cyan-500/80' : 'bg-zinc-800')} />
          ))}
        </div>
        <div className="mt-2"><PracticeButton alertId={a.id} /></div>
      </div>

      {/* 1 · investigate */}
      {stepShell(1, 'Investigate', FileSearch, steps[0]!.state, steps[0]!.chip,
        'Work the checklist against the evidence tabs — every tab you open is scored.',
        <>
          <Button
            variant="outline" size="sm" disabled={busy || done || a.status !== 'New'}
            className="h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-yellow-500/50 hover:text-yellow-300"
            onClick={() => void run({ type: 'investigate', alertId: a.id })}
          >
            <FileSearch className="h-3.5 w-3.5" /> {a.status === 'New' ? 'Begin investigation' : 'Investigation started'}
          </Button>
          {a.status !== 'New' ? (
            <div className="mt-2">
              <ChecklistPanel a={a} onToggle={(item) => void run({ type: 'check-item', alertId: a.id, item })} />
            </div>
          ) : null}
        </>,
      )}

      {/* 2 · classify (+ severity adjustment — disposition work) */}
      {stepShell(2, 'Classify', Radar, steps[1]!.state, steps[1]!.chip,
        'Your disposition + stated confidence feed the calibration report (Career view).',
        <>
          {!a.classification ? (
            <div className="mb-2 rounded-md border border-zinc-800 bg-zinc-900/50 px-2.5 py-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-zinc-400">Your confidence</span>
                <span className={cn('font-mono text-[11px] font-bold tabular-nums', conf >= 90 ? 'text-amber-300' : 'text-cyan-300')}>{conf}%</span>
              </div>
              <input
                type="range" min={50} max={100} step={5} value={conf}
                aria-label="Confidence in your disposition"
                onChange={(e) => { const v = Number(e.target.value); setConf(v); confByAlert.set(a.id, v) }}
                className="mt-1 h-1 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-cyan-400"
              />
              <p className="mt-1 text-[9px] leading-snug text-zinc-600">Stated before you see the verdict — accuracy vs confidence is your calibration report (Career view).</p>
            </div>
          ) : null}
          <div className="space-y-1.5">
            {(['True Positive', 'False Positive', 'Benign True Positive'] as GroundTruth[]).map((g) => (
              <Button
                key={g} variant="outline" size="sm" disabled={busy || done || !!a.classification}
                className={cn(
                  'h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs',
                  g === 'True Positive' && 'hover:border-red-500/60 hover:text-red-300',
                  g === 'False Positive' && 'hover:border-zinc-400/60 hover:text-zinc-200',
                  g === 'Benign True Positive' && 'hover:border-teal-500/60 hover:text-teal-300',
                )}
                onClick={() => void run({ type: 'classify', alertId: a.id, classification: g, confidence: conf })}
              >
                {g === 'True Positive' ? <Radar className="h-3.5 w-3.5 text-red-400" /> : g === 'False Positive' ? <CheckCircle2 className="h-3.5 w-3.5 text-zinc-400" /> : <BookOpen className="h-3.5 w-3.5 text-teal-400" />}
                {g}
              </Button>
            ))}
          </div>
          {a.classification ? (
            <div className="mt-1.5 rounded border border-zinc-800 bg-zinc-900/50 px-2 py-1.5 text-[10px] text-zinc-500">
              Classified: <span className="font-semibold text-zinc-300">{a.classification}</span>
            </div>
          ) : null}

          {/* severity adjustment — part of the disposition, not a loose box */}
          <div className="mt-3 border-t border-zinc-800 pt-2">
            <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
              <SlidersHorizontal className="h-3 w-3" /> Severity adjustment
            </div>
            {a.severityAdjust ? (
              <div className="rounded border border-zinc-800 bg-zinc-900/50 px-2 py-1.5 text-[10px] text-zinc-400">
                {a.severityAdjust.from} → <span className="font-semibold text-zinc-200">{a.severityAdjust.to}</span> — {a.severityAdjust.justification}
              </div>
            ) : (
              <>
                <Select value={newSev} onValueChange={setNewSev} disabled={busy || done}>
                  <SelectTrigger className="h-8 w-full border-zinc-700 bg-zinc-900 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-zinc-700 bg-zinc-900">
                    <SelectItem value="unchanged" className="text-xs">Keep {a.severity}</SelectItem>
                    {SEV_ORDER.filter((s) => s !== a.severity).map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  value={sevJust} onChange={(e) => setSevJust(e.target.value)} rows={2}
                  placeholder="Justification (required) — e.g. 'asset is a lab VM, no prod data'"
                  className="mt-1.5 border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600"
                />
                <Button
                  variant="outline" size="sm" disabled={busy || done || newSev === 'unchanged' || sevJust.trim().length < 10}
                  onClick={() => void runSeverity()}
                  className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-amber-500/60 hover:text-amber-300"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" /> Apply severity change
                </Button>
              </>
            )}
          </div>
        </>,
      )}

      {/* 3 · escalate (+ containment — the response actions) */}
      {stepShell(3, 'Escalate', ArrowUpRight, steps[2]!.state, steps[2]!.chip,
        'Containment on a false positive costs XP — verify first, then act. Escalating a Critical TP to IR/CSIRT earns bonus XP; over-escalating benign noise burns emergency capacity.',
        <>
          {a.evidence && !done ? (
            <div className="mb-3">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Containment (simulated)</div>
              <div className="space-y-1">
                {a.evidence.response.contain.map((c, i) => {
                  const executed = a.containment.includes(c)
                  return (
                    <button
                      key={i}
                      disabled={busy || done || executed}
                      onClick={() => void run({ type: 'contain', alertId: a.id, action: c })}
                      className={cn(
                        'flex w-full items-start gap-2 rounded border px-2.5 py-1.5 text-left text-[11px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70',
                        executed ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-orange-500/50 hover:text-orange-200',
                      )}
                    >
                      {executed ? <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" /> : <Crosshair className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />}
                      <span>{c}</span>
                      {executed ? <span className="ml-auto shrink-0 font-mono text-[9px] uppercase">done</span> : null}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
          <Select value={tier} onValueChange={setTier} disabled={busy || done}>
            <SelectTrigger className="h-8 w-full border-zinc-700 bg-zinc-900 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="border-zinc-700 bg-zinc-900">
              <SelectItem value="1" className="text-xs">Tier 2 — Senior Analyst</SelectItem>
              <SelectItem value="2" className="text-xs">Tier 3 — IR Team (opens incident)</SelectItem>
              <SelectItem value="3" className="text-xs">CSIRT — Emergency (opens incident)</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline" size="sm" disabled={busy || done} onClick={() => void run({ type: 'escalate', alertId: a.id, tier: parseInt(tier) })}
            className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-orange-500/60 hover:text-orange-300"
          >
            <ArrowUpRight className="h-3.5 w-3.5" /> {escalated ? 'Escalated' : 'Escalate'}
          </Button>
        </>,
      )}

      {/* 4 · resolve */}
      {stepShell(4, 'Resolve', CheckCircle2, steps[3]!.state, steps[3]!.chip,
        'Closures without disposition destroy triage-quality data — classify first.',
        <>
          {!done ? (
            <>
              <Textarea
                value={summary} onChange={(e) => setSummary(e.target.value)} rows={3}
                placeholder="Closure summary (30+ chars): what happened, what you did, outcome."
                className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600"
              />
              <Button
                variant="outline" size="sm" disabled={busy || !a.classification || summary.trim().length < 30}
                onClick={() => void run({ type: 'closure-summary', alertId: a.id, summary })}
                className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-zinc-400 hover:text-zinc-100"
              >
                <StickyNote className="h-3.5 w-3.5" /> Save closure summary
              </Button>
            </>
          ) : null}
          <Button
            variant="outline" size="sm" disabled={busy || done || !a.classification} onClick={() => void run({ type: 'resolve', alertId: a.id })}
            className={cn('h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs', !done && 'hover:border-emerald-500/60 hover:text-emerald-300')}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> {done ? 'Resolved' : 'Mark resolved'}
          </Button>
          {!a.classification && !done ? (
            <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">Requires classification first.</p>
          ) : null}
          {done ? <div className="mt-2"><ScoreCard a={a} /></div> : null}
        </>,
      )}

      {/* analyst notes — always available, not part of the phase flow */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 px-3 py-2.5">
        <div className="mb-1.5 flex items-center gap-1.5">
          <StickyNote className="h-3 w-3 text-zinc-500" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Analyst notes</span>
          <span className="ml-auto font-mono text-[9px] text-zinc-600">{a.triageNotes.length} logged</span>
        </div>
        <Textarea
          id="triage-note-input"
          value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What did you check? (e.g. '0 successful logins from src, IP on AbuseIPDB')"
          className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600"
        />
        <Button
          variant="outline" size="sm" disabled={busy || !note.trim()} onClick={() => { void run({ type: 'note', alertId: a.id, text: note.trim() }); setNote('') }}
          className="mt-1.5 h-7 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-[11px] hover:border-zinc-400 hover:text-zinc-100"
        >
          <StickyNote className="h-3 w-3" /> Save note (+1 XP)
        </Button>
      </div>
    </div>
  )
}

// ---------------- v13 level coach + practice entry ----------------

const LEVEL_METHOD: Record<Exclude<LevelFocus, 'all'>, { icon: typeof Route; title: string; steps: string[] }> = {
  L1: {
    icon: BookOpen,
    title: 'L1 method — the first five minutes',
    steps: [
      'READ the alert: what fired, on which asset and account, at what confidence.',
      'ENRICH: asset role, threat intel on the indicator, authentication history.',
      'EXAMINE the raw log and the category evidence tabs before any judgment.',
      'DECIDE the disposition: True Positive / False Positive / Benign True Positive.',
      'DOCUMENT what you checked and escalate with your evidence attached.',
    ],
  },
  L2: {
    icon: Users,
    title: 'L2 method — correlate and scope',
    steps: [
      'CORRELATE: open the Campaign tab — shared IP/domain/hash/user across alerts.',
      'PIVOT on the strongest entity and rebuild the process tree and attack timeline.',
      'SCOPE: every affected host, account and external infrastructure — nothing more, nothing less.',
      'DISTINGUISH observed stages from inferred stages in your assessment.',
      'RECOMMEND containment proportionate to confirmed (not assumed) impact.',
    ],
  },
  L3: {
    icon: Flame,
    title: 'L3 method — hunt and validate',
    steps: [
      'HYPOTHESIS first: what would this technique look like across the estate?',
      'QUERY: use the Hunt tab — SPL/KQL templates, then adapt them yourself.',
      'VALIDATE the detection: would the rule fire on the benign lookalike too?',
      'TUNE: propose threshold/allowlist changes that keep true-positive coverage.',
      'DOCUMENT assumptions, limitations and residual risk — senior reports carry caveats.',
    ],
  },
}

function LevelCoach({ level, guided, a, all, onOpenPeer }: { level: LevelFocus; guided: boolean; a: AlertView; all: AlertView[]; onOpenPeer: (id: string) => void }) {
  if (level === 'all') return null
  const m = LEVEL_METHOD[level]
  const Icon = m.icon
  const pointer = level === 'L1'
    ? `Start with the Logs tab — the raw record behind rule ${a.detectionRule ?? a.id} — then check the ${a.category ?? 'evidence'} tabs.`
    : level === 'L2'
      ? `Open the Entities tab and pivot: ${a.entities?.slice(0, 2).map((e) => e.value).join(', ') || `${a.username} / ${a.hostname}`}.`
      : `Hunt tab ships ${a.huntQueries?.length ?? 0} real SPL/KQL queries for ${a.mitreId} — run the pivot, then write your own variant.`
  const peers = a.chainId ? all.filter((x) => x.chainId === a.chainId && x.id !== a.id) : []
  return (
    <div className="rounded-lg border border-teal-500/25 bg-teal-500/5 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
        <Icon className="h-3.5 w-3.5" /> {m.title}
      </div>
      <ol className="mt-1.5 space-y-0.5">
        {m.steps.map((s, i) => (
          <li key={i} className="text-[11px] leading-snug text-zinc-400"><span className="mr-1 font-mono text-teal-500/70">{i + 1}.</span>{s}</li>
        ))}
      </ol>
      <p className="mt-1.5 border-t border-teal-500/15 pt-1.5 text-[10px] leading-relaxed text-zinc-500">
        <span className="font-semibold text-teal-400/80">This alert:</span> {pointer}
      </p>
      {level === 'L1' && guided && a.triageGuide ? (
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-400"><span className="font-semibold text-teal-400/80">Triage guide:</span> {a.triageGuide}</p>
      ) : null}
      {level === 'L2' ? (
        peers.length ? (
          <div className="mt-1.5 border-t border-teal-500/15 pt-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wider text-amber-500/80">Correlation board — {peers.length} campaign alert{peers.length === 1 ? '' : 's'} share infrastructure with this one</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {peers.slice(0, 4).map((p) => (
                <button key={p.id} onClick={() => onOpenPeer(p.id)} title={p.title}
                  className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-200 transition-colors hover:border-amber-400/60 hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70">
                  {p.severity} · {p.type}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-500"><span className="font-semibold text-amber-400/80">Correlation:</span> no campaign peers in the queue yet — pivot on the entities above before concluding this is isolated.</p>
        )
      ) : null}
      {level === 'L3' ? (
        <div className="mt-1.5 border-t border-teal-500/15 pt-1.5">
          <div className="text-[9px] font-bold uppercase tracking-wider text-fuchsia-500/80">Hunter bench</div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="rounded border border-fuchsia-500/25 bg-fuchsia-500/5 px-1.5 py-0.5 font-mono text-[9px] text-fuchsia-200/90">technique {a.mitreId} · {a.mitreTactic}</span>
            <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">{a.huntQueries?.length ?? 0} staged queries</span>
            {a.detectionRule ? <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">validate: {a.detectionRule}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function PracticeButton({ alertId }: { alertId: string }) {
  const { setView } = useSoc()
  const [busy, setBusy] = useState<AnalystLevel | null>(null)
  async function start(level: AnalystLevel) {
    setBusy(level)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start-alert', alertId, level }),
      })
      if (r.ok) setView('training')
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="rounded-lg border border-teal-500/25 bg-teal-500/5 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
        <GraduationCap className="h-3.5 w-3.5" /> Practice this alert — pick your level
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
        Same alert, three different graded investigations: <span className="text-teal-400">L1</span> runs the triage script (evidence → disposition → escalation), <span className="text-amber-400">L2</span> adds intermediate difficulty with correlation, timeline and scoping decisions, <span className="text-fuchsia-400">L3</span> runs advanced hunting (hypothesis → staged queries → findings → rule tuning). Grading is server-side; wrong answers teach.
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((lvl) => (
          <Button
            key={lvl} size="sm" variant="outline" disabled={busy !== null}
            onClick={() => void start(lvl)}
            className={cn(
              'h-8 border-zinc-700 bg-zinc-900 text-xs font-bold',
              lvl === 'L1' && 'hover:border-teal-500/60 hover:text-teal-300',
              lvl === 'L2' && 'hover:border-amber-500/60 hover:text-amber-300',
              lvl === 'L3' && 'hover:border-fuchsia-500/60 hover:text-fuchsia-300',
            )}
          >
            {busy === lvl ? '…' : lvl}
          </Button>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] text-zinc-600">
        <span><span className="text-teal-400">L1</span> guided triage</span>
        <span><span className="text-amber-400">L2</span> correlation & scoping</span>
        <span><span className="text-fuchsia-400">L3</span> hunting & detection</span>
      </div>
    </div>
  )
}

// ---------------- main view ----------------

export function TriageView() {
  const { alerts, selectedAlertId, selectAlert, triageFilter, setTriageFilter, progress, act, triageNavStack, pushTriageNav, popTriageNav, queueSearch, setQueueSearch, pushNotif } = useSoc()
  const search = queueSearch
  const setSearch = setQueueSearch
  const [sevFilter, setSevFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [catFilter, setCatFilter] = useState('all')
  const [sort, setSort] = useState('priority')
  // v33: bulk-selection set (alert ids)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const guided = progress?.guidedMode ?? true
  // v13: analyst-level focus — persisted locally, changes queue filtering + coaching
  // (lazy initializer reads localStorage — safe on client components)
  const [level, setLevel] = useState<LevelFocus>(() => {
    try {
      const saved = window.localStorage.getItem('soc-triage-level')
      if (saved === 'L1' || saved === 'L2' || saved === 'L3' || saved === 'all') return saved
    } catch { /* private mode / SSR */ }
    return 'all'
  })
  function changeLevel(v: LevelFocus) {
    setLevel(v)
    try { window.localStorage.setItem('soc-triage-level', v) } catch { /* private mode */ }
  }
  // v65: operational seat (L1/L2/L3) — the real-SOC queue ownership layer
  const [seat, setSeat] = useState<TierSeat>(() => loadTierSeat())
  function changeSeat(v: TierSeat) {
    setSeat(v)
    saveTierSeat(v)
  }

  const sources = useMemo(() => [...new Set(alerts.map((a) => a.source))].sort(), [alerts])
  const categories = useMemo(() => [...new Set(alerts.map((a) => a.category).filter(Boolean))].sort() as string[], [alerts])

  // v73d: live per-level lane depth (seat-aware) — the L1/L2/L3 chips double
  // as gauges. With levels back on the wire (v58/v59 behavior restored) each
  // chip shows how many alerts in this seat's pool fit that tier; the
  // levelsOf fallback (all levels) only fires for pre-level-fit alerts.
  const levelCounts = useMemo(() => {
    const base = seat !== 'off' ? tierQueue([...alerts], seat) : alerts
    const counts: Record<string, number> = { L1: 0, L2: 0, L3: 0 }
    for (const a of base) for (const lv of levelsOf(a)) if (lv in counts) counts[lv] += 1
    return counts
  }, [alerts, seat])

  const filtered = useMemo(() => {
    let list = [...alerts]
    switch (triageFilter) {
      case 'new': list = list.filter((a) => a.status === 'New'); break
      case 'investigating': list = list.filter((a) => a.status === 'Investigating'); break
      case 'classified': list = list.filter((a) => a.status === 'Classified'); break
      case 'escalated': list = list.filter((a) => a.status === 'Escalated'); break
      case 'resolved': list = list.filter((a) => a.status === 'Resolved'); break
    }
    if (sevFilter !== 'all') list = list.filter((a) => a.severity === sevFilter)
    if (sourceFilter !== 'all') list = list.filter((a) => a.source === sourceFilter)
    if (catFilter !== 'all') list = list.filter((a) => a.category === catFilter)
    // v65: operational seat — the queue becomes what THIS tier owns
    // (L3 sees the ranked hunt backlog instead of a filter)
    if (seat !== 'off') {
      list = tierQueue(list, seat)
    }
    // v13: level-suitable queue — alerts recommended for the chosen level first
    if (level !== 'all') {
      list = list.filter((a) => levelsOf(a).includes(level))
    }
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((a) =>
        a.id.toLowerCase().includes(q)
        || a.title.toLowerCase().includes(q)
        || a.username.toLowerCase().includes(q)
        || a.hostname.toLowerCase().includes(q)
        || a.srcIP.toLowerCase().includes(q)
        || a.dstIP.toLowerCase().includes(q)
        || (a.chainId ?? '').toLowerCase().includes(q)
        || (a.chainLabel ?? '').toLowerCase().includes(q)
        || (a.detectionRule ?? '').toLowerCase().includes(q)
        || (a.productVendor ?? '').toLowerCase().includes(q)
        || (a.productName ?? '').toLowerCase().includes(q)
        || (a.entities ?? []).some((e) => e.value.toLowerCase().includes(q) || e.type.includes(q)),
      )
    }
    if (sort === 'priority') {
      // Splunk RBA-style: risk score first, then open status, then recency
      list.sort((x, y) => {
        const rk = riskOf(y) - riskOf(x)
        if (rk !== 0) return rk
        const st = ['New', 'Investigating', 'Classified', 'Escalated'].indexOf(x.status) - ['New', 'Investigating', 'Classified', 'Escalated'].indexOf(y.status)
        if (st !== 0) return st
        return y.createdAt.localeCompare(x.createdAt)
      })
    } else if (sort === 'newest') {
      list.sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    } else if (sort === 'oldest') {
      list.sort((x, y) => x.createdAt.localeCompare(y.createdAt))
    } else if (sort === 'campaign') {
      list.sort((x, y) => (x.chainId ?? 'zzz').localeCompare(y.chainId ?? 'zzz') || y.createdAt.localeCompare(x.createdAt))
    }
    return list
  }, [alerts, triageFilter, sevFilter, sourceFilter, catFilter, search, sort, level, seat])

  const selected = alerts.find((a) => a.id === selectedAlertId) ?? null

  // ---- v33: keyboard triage workflow ----
  // j/k walk the filtered queue, Enter opens, i investigates, 1/2/3 classify,
  // e escalates, n focuses the note box, / focuses search. All keys are
  // disabled while typing (inputs/textareas/contentEditable) and when a
  // modifier is held, so they never fight the browser or the palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (typing) return
      const key = e.key.toLowerCase()
      if (key === '/') {
        e.preventDefault()
        document.getElementById('queue-search-input')?.focus()
        return
      }
      if (key === 'j' || key === 'k') {
        e.preventDefault()
        const ids = filtered.map((a) => a.id)
        if (!ids.length) return
        const cur = ids.indexOf(selectedAlertId ?? '')
        const next = key === 'j'
          ? (cur < 0 ? 0 : Math.min(ids.length - 1, cur + 1))
          : (cur < 0 ? 0 : Math.max(0, cur - 1))
        selectAlert(ids[next])
        document.querySelector(`[data-alert-row="${ids[next]}"]`)?.scrollIntoView({ block: 'nearest' })
        return
      }
      if (!selectedAlertId) return
      const sel = useSoc.getState().alerts.find((a) => a.id === selectedAlertId)
      if (!sel) return
      if (key === 'enter') {
        // selection already opens the pane — but ensure evidence detail loads
        e.preventDefault()
        document.querySelector(`[data-alert-row="${selectedAlertId}"]`)?.scrollIntoView({ block: 'nearest' })
      } else if (key === 'i') {
        if (sel.status === 'New') void act({ type: 'investigate', alertId: sel.id })
      } else if (key === '1' || key === '2' || key === '3') {
        if (!sel.classification && sel.status !== 'Resolved') {
          const classification = key === '1' ? 'True Positive' : key === '2' ? 'Benign True Positive' : 'False Positive'
          void act({ type: 'classify', alertId: sel.id, classification, confidence: confByAlert.get(sel.id) ?? 75 })
        }
      } else if (key === 'e') {
        if (sel.status !== 'Resolved' && sel.status !== 'Escalated') {
          void act({ type: 'escalate', alertId: sel.id, tier: 1 })
        }
      } else if (key === 'n') {
        e.preventDefault()
        document.getElementById('triage-note-input')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filtered, selectedAlertId, selectAlert, act])

  // ---- v33: bulk operations ----
  // Sequential graded actions, then one summary notification in the bell
  // (zero-popup discipline applies to bulk too).
  const checkedList = useMemo(() => alerts.filter((a) => checked.has(a.id)), [alerts, checked])

  async function runBulk(kind: 'fp' | 'escalate') {
    if (bulkBusy) return
    const targets = kind === 'fp'
      ? checkedList.filter((a) => !a.classification && a.status !== 'Resolved')
      : checkedList.filter((a) => a.status !== 'Resolved' && a.status !== 'Escalated')
    if (!targets.length) return
    setBulkBusy(true)
    let ok = 0
    for (const a of targets) {
      const r = kind === 'fp'
        ? await act({ type: 'classify', alertId: a.id, classification: 'False Positive', confidence: BULK_CONFIDENCE })
        : await act({ type: 'escalate', alertId: a.id, tier: 1 })
      if (r?.ok) ok += 1
    }
    setBulkBusy(false)
    setChecked(new Set())
    pushNotif('info', `Bulk ${kind === 'fp' ? 'close-as-FP' : 'escalation'} complete`, `${ok}/${targets.length} applied — each alert carries its own graded verdict in the record.`)
  }

  function toggleCheck(id: string) {
    setChecked((cur) => {
      const n = new Set(cur)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  const bulkBar = checked.size ? (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/[0.06] px-3 py-2">
      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">{checked.size} selected</span>
      <Button
        size="sm" variant="outline" disabled={bulkBusy || !checkedList.some((a) => !a.classification && a.status !== 'Resolved')}
        onClick={() => void runBulk('fp')}
        className="h-7 border-zinc-700 bg-zinc-900 text-[11px] hover:border-zinc-400 hover:text-zinc-100"
      >
        {bulkBusy ? '…' : 'Close as False Positive'}
      </Button>
      <Button
        size="sm" variant="outline" disabled={bulkBusy || !checkedList.some((a) => a.status !== 'Resolved' && a.status !== 'Escalated')}
        onClick={() => void runBulk('escalate')}
        className="h-7 border-zinc-700 bg-zinc-900 text-[11px] hover:border-orange-500/60 hover:text-orange-300"
      >
        {bulkBusy ? '…' : 'Escalate to Tier 2'}
      </Button>
      <span className="text-[9px] text-zinc-600">each action is graded individually</span>
      <button onClick={() => setChecked(new Set())} className="ml-auto rounded px-1.5 py-0.5 text-[10px] text-zinc-500 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70">clear</button>
    </div>
  ) : null

  // open a campaign peer while keeping the current investigation recoverable
  function openPeer(id: string) {
    if (!selected) return
    if (selected.chainId) void act({ type: 'open-peer', alertId: selected.id })
    pushTriageNav(selected.id)
    selectAlert(id)
  }
  function back() {
    const prev = popTriageNav()
    if (prev) selectAlert(prev)
  }
  function createIncident() {
    if (selected?.chainId) void act({ type: 'campaign-incident', chainId: selected.chainId })
  }
  // Sentinel-style entity pivot: focus the queue on one entity value
  function pivot(value: string) {
    setQueueSearch(value)
    setTriageFilter('all')
  }
  const selectedEntities: AlertEntity[] = selected?.entities ?? []

  const filterBar = (
    <>
      {search ? (
        <button
          onClick={() => setSearch('')}
          className="flex w-full items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-left text-[10px] font-semibold text-amber-300 hover:bg-amber-500/20"
          title="Clear the pivot and show the full queue"
        >
          <Crosshair className="h-3 w-3 shrink-0" />
          <span className="truncate">Pivot: {search}</span>
          <X className="ml-auto h-3 w-3 shrink-0" />
        </button>
      ) : null}
      <div className="relative">
        <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
        <Input
          id="queue-search-input"
          value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ID, IP, user, host, entity, product…  ( / )"
          className="h-8 border-zinc-700 bg-zinc-900 pl-7 text-xs placeholder:text-zinc-600"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.id} onClick={() => setTriageFilter(f.id)}
            className={cn(
              'rounded px-2 py-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70',
              triageFilter === f.id ? 'bg-cyan-500 text-zinc-950' : 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Select value={sevFilter} onValueChange={setSevFilter}>
          <SelectTrigger className="h-7 border-zinc-800 bg-zinc-900 text-[10px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            <SelectItem value="all" className="text-[11px]">All severities</SelectItem>
            {SEV_ORDER.map((s) => <SelectItem key={s} value={s} className="text-[11px]">{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="h-7 border-zinc-800 bg-zinc-900 text-[10px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            <SelectItem value="all" className="text-[11px]">All sources</SelectItem>
            {sources.map((s) => <SelectItem key={s} value={s} className="text-[11px]">{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="h-7 border-zinc-800 bg-zinc-900 text-[10px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            <SelectItem value="all" className="text-[11px]">All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c} className="text-[11px]">{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-7 border-zinc-800 bg-zinc-900 text-[10px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-zinc-700 bg-zinc-900">
            <SelectItem value="priority" className="text-[11px]">Sort: priority</SelectItem>
            <SelectItem value="newest" className="text-[11px]">Sort: newest</SelectItem>
            <SelectItem value="oldest" className="text-[11px]">Sort: oldest</SelectItem>
            <SelectItem value="campaign" className="text-[11px]">Sort: campaign</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </>
  )

  const queueList = (
    <>
      {/* v33: bulk-actions bar (appears when rows are checked) */}
      {bulkBar}
      {filtered.length ? (
        /* R19 (shipped v84): the queue virtualizes via CSS — each row is
           content-visibility:auto with a reserved intrinsic box, so the
           browser skips layout/paint for rows scrolled out of the 60vh
           window. No JS windowing, no scroll jank, selection and anchors
           keep working (QueueItem already has its own key/id wiring). */
        <div className="cv-list">
          {filtered.map((a) => <QueueItem key={a.id} a={a} level={level} selected={a.id === selectedAlertId} checked={checked.has(a.id)} onToggleCheck={() => toggleCheck(a.id)} onClick={() => selectAlert(a.id)} />)}
        </div>
      ) : (
        <EmptyState icon={<Inbox className="h-8 w-8" />} title={seat !== 'off' ? `${seat} queue clear` : level !== 'all' ? `No ${level}-suitable alerts right now` : 'No alerts match'} hint={seat !== 'off' ? `Nothing currently owned by ${TIER_SEAT_LABEL[seat]} — switch seats or check the full queue. The engine keeps generating.` : level !== 'all' ? 'The engine generates level-tagged alerts continuously — or switch to All to see the full queue.' : 'Adjust filters or search — new detections arrive continuously from the engine.'} />
      )}
    </>
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">Alert Triage</h1>
          <p className="text-xs text-zinc-500">Evidence-driven investigation workspace: read → enrich → correlate → classify → contain → resolve. Scored on methodology, not clicks.</p>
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

      {/* v13: analyst level selector — filters the queue to level-suitable alerts and adapts coaching */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
          <GraduationCap className="h-3.5 w-3.5 text-teal-400" />
          <span className="uppercase tracking-wider">Train at level</span>
        </div>
        <div className="flex items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-900 p-0.5" role="group" aria-label="Analyst level">
          {LEVEL_FOCUS.map((l) => (
            <button
              key={l}
              onClick={() => changeLevel(l)}
              title={l === 'all' ? 'Show the full live queue' : LEVEL_HINTS[l]}
              className={cn(
                'rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors',
                level === l ? 'bg-teal-500 text-black' : 'text-zinc-500 hover:text-zinc-200',
              )}
            >
              {l === 'all' ? 'All' : (
                <>
                  {l}
                  <span className="ml-1 font-mono opacity-70" aria-label={`${levelCounts[l] ?? 0} alerts fit ${l}`}>{levelCounts[l] ?? 0}</span>
                </>
              )}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-zinc-600">{level === 'all' ? 'Full live queue — every level, every source.' : LEVEL_HINTS[level]} Practice any alert at a chosen level with the button in the Actions pane.</span>
        {/* v33: keyboard lane hint — full sheet under ? */}
        <span className="ml-auto hidden font-mono text-[9px] text-zinc-600 xl:inline">j/k move · 1/2/3 classify · e escalate · ? all shortcuts</span>
      </div>

      {/* v65: operational seat — queue composition + method + boundaries */}
      <TierSwitcher seat={seat} onChange={changeSeat} />

      {/* Desktop 3-pane */}
      <div className="hidden gap-3 xl:grid xl:grid-cols-[310px_minmax(0,1fr)_290px]">
        <div className="flex max-h-[calc(100vh-190px)] flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/40">
          <div className="space-y-2 border-b border-zinc-800 p-2.5">{filterBar}</div>
          <ScrollArea className="min-h-0 flex-1">{queueList}</ScrollArea>
          <div className="border-t border-zinc-800 px-3 py-1.5 text-[10px] text-zinc-600">{filtered.length} alerts</div>
        </div>

        <div className="max-h-[calc(100vh-190px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
          {selected ? (
            <>
              {/* headline + breadcrumb for peer navigation */}
              <div className="mb-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-500">{selected.id}</span>
                  <SeverityBadge s={selected.severity} />
                  <StatusBadge s={selected.status} />
                  <span className={cn('rounded border px-1 font-mono text-[10px] font-bold', riskTone(riskOf(selected)))} title="Risk score (Splunk RBA-style)">risk {riskOf(selected)}</span>
                  <span className={cn('font-mono text-[10px]', sourceColor(selected.source))}>{selected.productVendor ?? ''}{selected.productVendor ? ' · ' : ''}{selected.source} · {selected.type}</span>
                  {selected.chainId ? (
                    <span className="inline-flex items-center gap-0.5 rounded border border-fuchsia-500/30 bg-fuchsia-500/10 px-1.5 text-[9px] font-semibold text-fuchsia-300">
                      <Link2 className="h-2.5 w-2.5" /> {selected.chainLabel}
                    </span>
                  ) : null}
                  <span className="ml-auto font-mono text-[10px] text-zinc-500">{fmtClock(selected.createdAt)}</span>
                </div>
                <h2 className="text-base font-bold leading-snug text-zinc-100">{selected.title}</h2>
                <div className="flex flex-wrap items-center gap-1 text-[10px] text-zinc-500">
                  <span className="font-semibold">{selected.productName ?? 'Detection product unavailable'}</span>
                  {selected.detectionRule ? <><span className="text-zinc-600">·</span><span className="font-mono">rule {selected.detectionRule}</span></> : null}
                </div>
                {selectedEntities.length ? (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-600">Entities:</span>
                    {selectedEntities.slice(0, 6).map((e) => (
                      <button
                        key={`${e.type}:${e.value}`}
                        onClick={() => pivot(e.value)}
                        className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 hover:border-amber-500/50 hover:text-amber-300"
                        title={`Pivot the queue on this ${e.type}`}
                      >{e.type === 'account' ? 'user:' : e.type === 'host' ? 'host:' : `${e.type.slice(0, 3)}:`} {e.value}</button>
                    ))}
                  </div>
                ) : null}
                {triageNavStack.length ? (
                  <button onClick={back} className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-400 hover:border-amber-500/50 hover:text-amber-300">
                    <ChevronLeft className="h-3 w-3" /> Back to investigation of {triageNavStack[triageNavStack.length - 1]}
                  </button>
                ) : null}
              </div>
              {seat !== 'off' ? <div className="mb-3"><TierWorkbench seat={seat} alert={selected} /></div> : null}
              <DetailPane
                alert={selected} guided={guided} level={level} all={alerts}
                onOpenPeer={openPeer} onCreateIncident={createIncident} onPivot={pivot}
              />
            </>
          ) : (
            <EmptyState icon={<Radar className="h-10 w-10" />} title="Select an alert from the queue" hint="Work top-down: Critical and ongoing first. Use the priority sort and filters to manage the flow." />
          )}
        </div>

        <div className="max-h-[calc(100vh-190px)] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40 p-3.5">
          {selected ? <ActionsPane key={selected.id} alert={selected} /> : <EmptyState title="Actions appear here" hint="Investigate → classify → contain → escalate/resolve." />}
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
            <div className="space-y-2 pb-2">{filterBar}</div>
            <div className="max-h-[60vh] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/40">{queueList}</div>
          </TabsContent>
          <TabsContent value="detail" className="mt-2">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
              {selected ? (
                <>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] text-zinc-500">{selected.id}</span>
                    <SeverityBadge s={selected.severity} />
                    <StatusBadge s={selected.status} />
                  </div>
                  <h2 className="mb-2 text-sm font-bold text-zinc-100">{selected.title}</h2>
                  {seat !== 'off' ? <div className="mb-2"><TierWorkbench seat={seat} alert={selected} /></div> : null}
                  <DetailPane alert={selected} guided={guided} level={level} all={alerts} onOpenPeer={openPeer} onCreateIncident={createIncident} onPivot={pivot} />
                </>
              ) : <EmptyState title="Pick an alert from the Queue tab first" />}
            </div>
          </TabsContent>
          <TabsContent value="actions" className="mt-2">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3.5">
              {selected ? <ActionsPane key={selected.id} alert={selected} /> : <EmptyState title="Pick an alert first" />}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
