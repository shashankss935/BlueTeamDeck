'use client'

// ============================================================
// SOC Simulator — Alert Triage v10 (queue | investigation | actions)
// Left: filterable, searchable, sortable queue with campaign chips
// Centre: context-sensitive tabbed investigation workspace
// Right: evidence checklist, classification, severity adjustment,
//        containment, escalation, closure summary + score
// ============================================================

import { useMemo, useRef, useState, useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { SeverityBadge, StatusBadge, GroundTruthBadge, EmptyState, timeAgo, fmtClock, sourceColor, SEV_ORDER } from './bits'
import {
  LogsTab, TimelineTab, EmailTab, IdentityTab, EndpointTab, NetworkTab, CloudTab,
  IntelTab, MitreTab, RelatedTab, ScoreCard, ChecklistPanel, Cell, AiAnalystTab,
  EntitiesTab, HuntTab, EvidenceTabStrip, CorpContextTab, InvestigationPacketTab,
} from './triage-tabs'
import { riskTone, productFor } from '@/lib/soc/shared/siem'
import { triageActionFor } from '@/lib/soc/shared/shortcuts'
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
  Inbox, ArrowLeftRight, X, GraduationCap, Route, Users, Flame, RotateCcw, Circle, ListChecks, Fingerprint,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AlertView } from '@/lib/soc/store'
import { InvestigationCoach } from './investigation-coach'
import { ProofBoardPanel } from './proof-board'
import { evaluateProofGate, type ProofItem, type ProofSubmission } from '@/lib/soc/proof-board'
import { GuideLoopPanel, GuideModeSwitcher } from './guide-loop'
import { EntraInvestigationPanel } from './entra-investigation-panel'
import type { GroundTruth, Severity } from '@/lib/soc/shared/ids'
import type { AnalystLevel } from '@/lib/soc/training/types'
import { tierForAlert, tierQueue } from '@/lib/soc/tiers'
import { TierSwitcher, TierWorkbench, loadTierSeat, saveTierSeat, type TierSeat } from './tier-workbench'
import { slaState, fmtSlaMin, slaTone } from '@/lib/soc/sla'
import { alertMetrics } from '@/lib/soc/shared/floor-counts'
import { useDeskDialog } from './confirm-dialog'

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
        tone === 'breached' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : tone === 'warn' ? 'bg-sd-orange-btn/10 text-sd-orange-ink' : 'bg-sd-mint/10 text-sd-mint',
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
        'w-full border-b border-sd-line/70 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sd-cobalt-deep/70',
        selected ? 'border-l-2 border-l-sd-sevhigh bg-sd-line/60' : 'border-l-2 border-l-transparent hover:bg-sd-line/30',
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
            'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
            checked ? 'border-sd-cobalt-deep bg-sd-cobalt-deep/90 text-sd-base' : 'border-sd-sec-dim bg-sd-surface text-transparent hover:border-sd-cobalt-deep/60',
          )}
        >
          <CheckCircle2 className="h-2.5 w-2.5" aria-hidden />
        </span>
        <span className="font-mono text-[9px] text-sd-sec-dim">{a.id}</span>
        {/* v222 P1-9 badge de-noise: campaign/tier/status/repeat/level-fit
            demote from the badge chorus to ONE muted middot metadata run —
            the row keeps at most three SCANNABLE signals (severity glyph,
            risk score, SLA clock, on the second line); everything else is
            quiet text. Every fragment keeps its teaching tooltip. */}
        {(() => {
          const meta: Array<{ key: string; text: string; title: string; strong?: boolean }> = []
          if (a.chainId) meta.push({ key: 'c', text: 'campaign', title: `Correlated campaign: ${a.chainLabel}` })
          const r = tierForAlert({ ...a, escalationTier: undefined })
          meta.push({ key: 't', text: r.tier, title: `Owned by ${r.tier}: ${r.reason}` })
          if (a.status !== 'New') meta.push({ key: 's', text: a.status.toLowerCase(), title: `Status: ${a.status}` })
          if ((a.repeatCount ?? 1) > 1) {
            meta.push({
              key: 'r', text: `×${a.repeatCount}`,
              title: `Repeat alert: the same detection on the same entity fired ${a.repeatCount} times this shift. Triage it once, then consider a suppression note.`,
            })
          }
          if (level !== 'all' && fits.includes(level)) meta.push({ key: 'l', text: `${level} fit`, title: `Recommended for ${level} training` })
          if (!meta.length) return null
          return (
            <span className="min-w-0 truncate text-[9px] text-sd-sec-mid">
              {meta.map((m, i) => (
                <span key={m.key} title={m.title}>
                  {i > 0 ? <span className="mx-1 text-sd-sec-dim" aria-hidden>·</span> : null}
                  {m.text}
                </span>
              ))}
            </span>
          )
        })()}
        <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{timeAgo(a.createdAt)}</span>
      </div>
      <div className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-sd-ink-2">{a.title}</div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        {/* the three scannable signals: severity glyph, risk score, SLA clock */}
        <SeverityBadge s={a.severity} />
        <span className={cn('rounded border px-1 font-mono text-[9px] font-bold', riskTone(risk))} title="Risk score (Splunk RBA-style: severity + intel + asset criticality + confidence)">R:{risk}</span>
        <SlaChip a={a} />
        {/* sensor/source + technique stay, but muted — metadata, not signals */}
        <span className={cn('font-mono text-[9px]', sourceColor(a.source))} title={`${a.productVendor ?? ''} — ${a.productName ?? a.source}`}>{a.productVendor ? `${a.productVendor} · ${a.source}` : a.source}</span>
        <span className="font-mono text-[9px] text-sd-sec-dim" title="MITRE ATT&CK technique">{a.mitreId}</span>
        <span className="ml-auto font-mono text-[9px] text-sd-sec-dim" title="Suitable analyst levels">{fits.join('/')}</span>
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
    <div className="rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <Crosshair className="h-3.5 w-3.5 text-sd-cobalt-fixed-text" />
        <span className="text-[11px] font-bold text-sd-cobalt-fixed-text">Scenario challenge</span>
        <span className="rounded bg-sd-cobalt/15 px-1.5 py-px font-mono text-[9px] font-bold text-sd-cobalt-fixed-text" title="MITRE ATT&CK technique from the playbook scenario">{sc.mitre}</span>
        <span className="ml-auto text-[9px] text-sd-sec-dim">SOC Analyst Playbook · scenario {sc.n}</span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-sd-ink-2">{sc.question}</p>
      {a.classification && sc.investigation?.length ? (
        <>
          <p className="mt-1 text-[10px] text-sd-sec-dim">Compare your verdict and reasoning with the model response below.</p>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="mt-2 inline-flex items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-1 text-[10px] font-bold text-sd-cobalt-fixed-text transition-colors hover:bg-sd-cobalt/20"
          >
            {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {open ? 'Hide model response' : 'Reveal model response'}
          </button>
          {open ? (
            <div className="mt-2.5 space-y-2.5 border-t border-sd-cobalt/20 pt-2.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text/80">How a strong analyst works it</div>
                <ol className="mt-1 space-y-1">
                  {sc.investigation.map((step, i) => (
                    <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-sd-sec-strong">
                      <span className="mt-px shrink-0 font-mono text-[9px] font-bold text-sd-cobalt-mid/80">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="space-y-2">
            <div>
              <div className="mb-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-sd-sec-mid">Splunk SPL</div>
              <pre className="terminal-sd max-h-36 overflow-auto p-2.5 text-[11.5px] leading-relaxed">{sc.spl}</pre>
            </div>
            <div>
              <div className="mb-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-sd-sec-mid">SIEM KQL</div>
              <pre className="terminal-sd max-h-36 overflow-auto p-2.5 text-[11.5px] leading-relaxed">{sc.kql}</pre>
            </div>
            <p className="text-[11px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-ink">What it reveals:</span> {sc.explains}</p>
          </div>
        </div>
      ) : null}
        </>
      ) : (
        <p className="mt-1 text-[10px] text-sd-sec-dim">Submit your verdict first to unlock the model response and sample queries.</p>
      )}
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
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Alert identification</div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Alert ID" v={a.id} tone="text-sd-sevhigh" />
          <Cell k="Detection product" v={a.productName ?? `${prod.vendor} — ${a.source}`} mono={false} />
          <Cell k="Detection rule" v={a.detectionRule ?? '—'} />
          <Cell k="Risk score (RBA)" v={`${riskOf(a)} / 100`} tone="text-sd-sevhigh" />
          <Cell k="Category" v={a.category ?? '—'} mono={false} />
          <Cell k="Created (UTC)" v={a.createdAt.replace('T', ' ').substring(0, 19) + 'Z'} />
          <Cell k="Original event (UTC)" v={a.eventTime ? a.eventTime.replace('T', ' ').substring(0, 19) + 'Z' : '—'} />
          <Cell k="Detection confidence" v={a.detectionConfidence ?? '—'} tone="text-sd-sevhigh" />
        </div>
        <p className="mt-1 text-[10px] text-sd-sec-dim">Risk score is Splunk risk-based-alerting style: severity + threat-intel verdict + asset criticality + detection confidence. Original event time precedes detection latency.</p>
      </div>

      {/* description */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">What happened</div>
        <p className="rounded-md border border-sd-line bg-sd-surface/60 px-3 py-2.5 text-xs leading-relaxed text-sd-sec-strong">{a.description}</p>
      </div>

      {/* connection & asset context */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Connection & asset context</div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <Cell k="Source IP" v={a.srcIP} tone="text-sd-orange-ink" />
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
              <span key={u} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-strong">user: {u}</span>
            ))}
            {a.relatedAssets?.map((x) => (
              <span key={x} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-strong">asset: {x}</span>
            ))}
          </div>
        ) : null}
      </div>

      {/* scenario challenge — playbook question bound to this alert type */}
      <ScenarioCard a={a} />

      {/* guided hint */}
      {guided && !a.classification ? (
        <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/5 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sd-mint-text">
            <Lightbulb className="h-3.5 w-3.5" /> Triage guide (Guided mode)
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-sd-sec">{a.triageGuide}</p>
        </div>
      ) : null}

      {/* learning card */}
      {a.classification ? (
        <div className={cn(
          'rounded-lg border p-3',
          a.classificationCorrect ? 'border-sd-mint/30 bg-sd-mint/5' : 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5',
        )}>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <SearchCheck className="h-3.5 w-3.5 text-sd-sec" />
            <span className="text-sd-sec">Your call:</span>
            <GroundTruthBadge g={a.classification} />
            <span className="text-sd-sec-mid">·</span>
            <span className="text-sd-sec">Answer:</span>
            {a.groundTruth ? <GroundTruthBadge g={a.groundTruth} /> : null}
            <span className={cn('ml-auto font-mono text-[10px]', a.classificationCorrect ? 'text-sd-mint' : 'text-sd-sevcrit')}>
              {a.classificationCorrect ? 'CORRECT' : 'REVIEW'}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-sd-sec"><span className="font-semibold text-sd-sec-strong">Why:</span> {a.why ?? 'revealed at debrief'}</p>
        </div>
      ) : null}

      {/* response plan reference (guided) */}
      {guided && a.evidence ? (
        <div>
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Response plan (NIST-aligned reference)</div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {([
              ['Investigate', a.evidence.response.investigate],
              ['Contain', a.evidence.response.contain],
              ['Eradicate', a.evidence.response.eradicate],
              ['Recover', a.evidence.response.recover],
            ] as const).map(([phase, items]) => (
              <div key={phase} className="rounded-md border border-sd-line bg-sd-surface/50 px-2.5 py-2">
                <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh/80">{phase}</div>
                <ul className="mt-1 space-y-0.5">
                  {items.slice(0, 3).map((x, i) => (
                    <li key={i} className="text-[11px] leading-snug text-sd-sec">• {x}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-dim"><span className="font-semibold text-sd-sec-mid">Escalation:</span> {a.evidence.response.escalate}</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-sd-sec-dim"><span className="font-semibold text-sd-sec-mid">Closure requires:</span> {a.evidence.response.closure.replace(/^Closure requires:\s*/i, '')}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------- notes tab ----------------

function NotesTab({ a }: { a: AlertView }) {
  return (
    <div className="space-y-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Investigation notes ({a.triageNotes.length})</div>
      {a.triageNotes.length ? (
        <div className="space-y-1.5">
          {a.triageNotes.map((n, i) => (
            <div key={i} className="rounded border border-sd-line/70 bg-sd-surface/40 px-2.5 py-1.5 text-[11px] text-sd-sec-strong">
              <span className="font-mono text-[9px] text-sd-sec-dim">{fmtClock(n.at)} · {n.by}</span>
              <div>{n.text}</div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No notes yet" hint="Document what you checked and what you concluded — use the Add note box in the Actions pane." />
      )}
      {a.closureSummary ? (
        <div className="rounded-md border border-sd-mint/30 bg-sd-mint/5 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sd-mint">Closure summary</div>
          <p className="mt-1 text-[11px] leading-relaxed text-sd-sec-strong">{a.closureSummary}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------- detail pane with context-sensitive tabs ----------------

function DetailPane({ alert: a, guided, level, all, onOpenPeer, onCreateIncident, onPivot, activeTab, onActiveTabChange, onSendToProofBoard }: {
  alert: AlertView
  guided: boolean
  level: LevelFocus
  all: AlertView[]
  onOpenPeer: (id: string) => void
  onCreateIncident: () => void
  onPivot: (value: string) => void
  activeTab?: string
  onActiveTabChange?: (tab: string) => void
  onSendToProofBoard?: (item: ProofItem) => void
}) {
  // Part 1.4: granular per-field selectors — this pane re-renders only when
  // its own two slices change, never on every unrelated store set().
  const { act, pushNotif } = useSoc(
    useShallow((s) => ({ act: s.act, pushNotif: s.pushNotif })),
  )
  const ev = a.evidence
  const hasPeers = !!a.chainId && all.some((x) => x.chainId === a.chainId)

  // context-sensitive tab list — never render empty/irrelevant tabs.
  // v222 P1-3 EVIDENCE-FIRST: the Case File (intake → baseline → change
  // ticket → pivots) and the raw Logs lead; the identification summary
  // (Overview) follows the evidence instead of preceding it — the analyst
  // reads what happened before reading what the product thinks.
  const tabs = useMemo(() => {
    const t: Array<{ id: string; label: string }> = []
    // v215 (A1): the investigation packet rides first-class — the intake →
    // baseline → change-ticket → pivots → enrichment → tier-actions flow
    // a real analyst walks, every served alert carries it.
    if (a.packet) t.push({ id: 'packet', label: 'Case File' })
    t.push({ id: 'logs', label: 'Logs' })
    t.push({ id: 'overview', label: 'Overview' })
    t.push({ id: 'entities', label: 'Entities' })
    t.push({ id: 'entra', label: 'Identity Vault' })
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
  }, [ev, hasPeers, all, a.chainId, a.triageNotes.length, a.packet])

  const defaultTab = level === 'L3' ? 'hunt' : level === 'L2' && hasPeers ? 'related' : a.packet ? 'packet' : 'logs'
  const currentTab = activeTab && tabs.some((t) => t.id === activeTab) ? activeTab : defaultTab

  // track evidence viewing server-side (drives investigation scoring)
  const tracked = useRef<Set<string>>(new Set())
  useEffect(() => {
    tracked.current = new Set([defaultTab])
    void act({ type: 'track-view', alertId: a.id, tab: defaultTab })
  }, [a.id])
  function handleTabChange(id: string) {
    onActiveTabChange?.(id)
    if (id === 'ai') return // AI mentor is coaching, not evidence — not scored
    if (!tracked.current.has(id)) {
      tracked.current.add(id)
      void act({ type: 'track-view', alertId: a.id, tab: id })
    }
  }

  return (
    <Tabs key={a.id} value={currentTab} onValueChange={handleTabChange}>
      {/* v215 BATCH 2 (B5): the per-alert guide loop — 8-stage bar, hint
          ladder with XP pricing, submit gate, debrief, escalation builder */}
      <div className="mb-2"><GuideLoopPanel alert={a} /></div>
      {level !== 'all' ? <div className="mb-2"><LevelCoach level={level} guided={guided} a={a} all={all} onOpenPeer={onOpenPeer} /></div> : null}
      <EvidenceTabStrip>
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="whitespace-nowrap px-2.5 text-[11px]">{t.label}</TabsTrigger>
        ))}
      </EvidenceTabStrip>

      <div className="mt-3">
        {a.packet ? <TabsContent value="packet"><InvestigationPacketTab p={a.packet} alert={a} /></TabsContent> : null}
        <TabsContent value="logs"><LogsTab a={a} /></TabsContent>
        <TabsContent value="overview"><OverviewTab alert={a} guided={guided} /></TabsContent>
        <TabsContent value="entities"><EntitiesTab a={a} all={all} onPivot={onPivot} /></TabsContent>
        {ev?.email ? <TabsContent value="email"><EmailTab e={ev.email} /></TabsContent> : null}
        {ev?.identity ? <TabsContent value="identity"><IdentityTab e={ev.identity} /></TabsContent> : null}
        <TabsContent value="entra">
          <EntraInvestigationPanel
            alert={a}
            allAlerts={all}
            onPivot={onPivot}
            onOpenAlert={onOpenPeer}
            onSendToProofBoard={onSendToProofBoard}
            onSaveNote={(text) => {
              void act({ type: 'note', alertId: a.id, text }).then(() => {
                pushNotif('info', 'Identity Vault summary saved', `Logged to ${a.id} Notes.`)
              })
            }}
            guided={guided}
          />
        </TabsContent>
        {ev?.endpoint ? <TabsContent value="endpoint"><EndpointTab e={ev.endpoint} classified={Boolean(a.classification)} /></TabsContent> : null}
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
  done: { ring: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text', dot: 'bg-sd-mint', label: 'text-sd-mint-text' },
  active: { ring: 'border-sd-cobalt/50 bg-sd-cobalt/10 text-sd-cobalt-text', dot: 'bg-sd-cobalt-deep', label: 'text-sd-cobalt-pale' },
  available: { ring: 'border-sd-line-soft bg-sd-surface/60 text-sd-sec-mid', dot: 'bg-sd-sec-dim', label: 'text-sd-sec' },
}

// v67: the live confidence-slider value per alert, so the keyboard (1/2/3)
// classification records the confidence the analyst actually stated instead
// of a hardcoded number that skews the calibration report (Career view).
const confByAlert = new Map<string, number>()
// Remember the selected escalation target tier per alert so keyboard `e`
// respects the analyst's chosen tier instead of hardcoding Tier 2.
const tierByAlert = new Map<string, string>()

/** Shared parser for closure-contract requirements so the x/Y badge,
 *  checkbox list, and Resolve button gate all use the exact same items. */
export function parseClosureRequirements(closure: string): string[] {
  return closure
    .replace(/^Closure requires:?\s*/i, '')
    .split(/, (?=[a-z])|\./)
    .map((s) => s.trim())
    .filter((s) => s.length > 3)
}

// ---------------- v602 Response Desk: the phased response workflow ----------------
// The response plan (evidence.response) carries THREE acting phases —
// contain / eradicate / recover — plus the escalate line and the closure
// contract. Before v602 the desk rendered only the CONTAIN list as flat
// buttons. The upgrade:
//   * three phased blocks in IR order, with doctrine chips
//     (REVERSIBLE / VERIFY / DISRUPTIVE) on every action
//   * phase sequencing: eradicate unlocks after the first containment,
//     recover after the first eradication — the doctrine taught as
//     structure, not prose
//   * a live phase-coverage bar (x/y per phase)
//   * the same XP rules as before (grading unchanged: containment array
//     stores every executed response action)

const REVERSIBLE_RE = /block|revoke|rotate|rate.?limit|quarantine|sinkhole|disable|watchlist|reset|purge|remove|untick|restrict|fence|gate|force|suspend|denied|deny/i
const VERIFY_RE = /\b(re-?check|check|review|confirm|inspect|monitor|verify|search|query|correlate|hunt|audit|validate|capture|collect|enumerate|re-?scan|heightened|document|assess|compare|analyze|read-?only|watch)\b/i

function actionDoctrine(action: string): 'reversible' | 'verify' | 'disruptive' {
  if (REVERSIBLE_RE.test(action)) return 'reversible'
  if (VERIFY_RE.test(action)) return 'verify'
  return 'disruptive'
}

function ResponseDesk({ a, busy, onRun }: { a: AlertView; busy: boolean; onRun: (action: Record<string, unknown>) => Promise<void> | void }) {
  const plan = a.evidence?.response
  const done = a.status === 'Resolved'
  if (!plan) return null

  const phases = [
    { key: 'contain' as const, label: 'Contain', list: plan.contain ?? [], blurb: 'Stop the bleeding — reversible actions first.' },
    { key: 'eradicate' as const, label: 'Eradicate', list: plan.eradicate ?? [], blurb: 'Remove the root cause — after the blast radius is contained.' },
    { key: 'recover' as const, label: 'Recover', list: plan.recover ?? [], blurb: 'Restore + verify — only after eradication began.' },
  ]

  // phase sequencing: counts of executed actions per phase
  const countDone = (list: string[]) => list.filter((c) => a.containment.includes(c)).length
  const containDone = countDone(plan.contain ?? [])
  const eradicateDone = countDone(plan.eradicate ?? [])

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Response Desk (simulated)</span>
        <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">
          {phases.map((p) => `${p.label.toLowerCase()} ${countDone(p.list)}/${p.list.length}`).join(' · ')}
        </span>
      </div>
      {phases.map((phase, pi) => {
        const gated =
          phase.key === 'eradicate' && containDone === 0 ? 'Contain before you eradicate — stop the active blast radius first.' :
          phase.key === 'recover' && eradicateDone === 0 ? 'Eradication has not begun — recovery before removal just re-infects.' :
          null
        const executed = countDone(phase.list)
        return (
          <div key={phase.key} className={cn('rounded border px-2 py-1.5', executed === phase.list.length && phase.list.length ? 'border-sd-mint/25 bg-sd-mint/[0.03]' : 'border-sd-line bg-sd-surface/40')}>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold',
                phase.key === 'contain' ? 'bg-sd-orange-btn/15 text-sd-orange-text' : phase.key === 'eradicate' ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh-text' : 'bg-sd-mint/15 text-sd-mint-text')}>
                {pi + 1}·{phase.label.toUpperCase()}
              </span>
              <span className="text-[9.5px] text-sd-sec-mid">{phase.blurb}</span>
              <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{executed}/{phase.list.length}</span>
            </div>
            <div className="mt-1 space-y-1">
              {phase.list.map((c, i) => {
                const isDone = a.containment.includes(c)
                const doctrine = actionDoctrine(c)
                return (
                  <button
                    key={i}
                    disabled={busy || done || isDone || !!gated}
                    onClick={() => void onRun({ type: 'contain', alertId: a.id, action: c, phase: phase.key })}
                    title={gated ?? (doctrine === 'reversible'
                      ? 'Reversible-first doctrine: this action can be undone cleanly'
                      : doctrine === 'verify'
                        ? 'Verify (read-only) doctrine: gather evidence or confirm state without operational disruption'
                        : 'Disruptive action: expect operational impact — verify before executing')}
                    className={cn(
                      'flex w-full items-start gap-2 rounded border px-2 py-1.5 text-left text-[11px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
                      isDone ? 'border-sd-mint/30 bg-sd-mint/5 text-sd-mint-text' : gated ? 'border-sd-line/50 bg-sd-surface/30 text-sd-sec-dim' : 'border-sd-line bg-sd-surface/50 text-sd-sec hover:border-sd-orange-btn/50 hover:text-sd-orange-text',
                    )}
                  >
                    {isDone ? <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" /> : <Crosshair className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />}
                    <span className="min-w-0">{c}</span>
                    {!isDone ? (
                      <span className={cn('ml-auto shrink-0 rounded px-1 py-px font-mono text-[8px] font-bold uppercase',
                        doctrine === 'reversible'
                          ? 'bg-sd-cobalt/10 text-sd-cobalt-fixed-text'
                          : doctrine === 'verify'
                            ? 'bg-sd-mint/10 text-sd-mint-text'
                            : 'bg-sd-sevhigh-btn/10 text-sd-sevhigh-text')}>
                        {doctrine}
                      </span>
                    ) : (
                      <span className="ml-auto shrink-0 font-mono text-[9px] uppercase">done</span>
                    )}
                  </button>
                )
              })}
            </div>
            {gated ? (
              <p className="mt-1 rounded bg-sd-sevhigh-btn/[0.06] px-1.5 py-1 text-[9.5px] leading-snug text-sd-sevhigh">
                {phase.key === 'eradicate' ? 'Locked' : 'Locked'} — {gated}
              </p>
            ) : null}
          </div>
        )
      })}
      {plan.escalate ? (
        <p className="rounded bg-sd-surface/60 px-2 py-1 text-[9.5px] leading-relaxed text-sd-sec-mid">
          <span className="font-bold text-sd-sevhigh-text">Escalation trigger:</span> {plan.escalate}
        </p>
      ) : null}
    </div>
  )
}

function ActionsPane({ alert: a, externalBoard, onExternalBoardChange }: {
  alert: AlertView
  externalBoard?: ProofItem[]
  onExternalBoardChange?: (items: ProofItem[]) => void
}) {
  const { act, guideMode, progress } = useSoc(useShallow((s) => ({ act: s.act, guideMode: s.guideMode, progress: s.progress })))
  const guided = (guideMode === 'learn' || guideMode === 'guided') && (progress?.guidedMode ?? true)
  const [tier, setTier] = useState(() => tierByAlert.get(a.id) ?? '1')
  const [note, setNote] = useState('')
  const [newSev, setNewSev] = useState<string>('unchanged')
  const [sevJust, setSevJust] = useState('')
  const [summary, setSummary] = useState('')
  const [conf, setConf] = useState(() => confByAlert.get(a.id) ?? 75) // v30 #10 — pre-disposition confidence (v67: remembers per alert)
  const [busy, setBusy] = useState(false)
  // v66: which step the analyst pinned open (null = follow the workflow)
  const [pinned, setPinned] = useState<number | null>(null)
  const [proof, setProof] = useState<ProofSubmission | null>(null)
  const proofGate = evaluateProofGate(proof ? { ...proof, confidence: conf } : null, a.severity)

  const done = a.status === 'Resolved'
  const escalated = a.status === 'Escalated'
  const checklistTotal = a.evidence?.checklist?.length ?? 0
  const checklistDone = a.checklistDone.length
  const responseActions = [
    ...(a.evidence?.response?.contain ?? []),
    ...(a.evidence?.response?.eradicate ?? []),
    ...(a.evidence?.response?.recover ?? []),
  ]
  const containmentTotal = responseActions.length
  const containmentDone = containmentTotal
    ? responseActions.filter((item) => a.containment.includes(item)).length
    : a.containment.length
  const closureReqs = a.evidence?.response?.closure ? parseClosureRequirements(a.evidence.response.closure) : []
  const closureTicked = closureReqs.filter((req) => (a.closureChecks ?? []).includes(req)).length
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
      chip: escalated ? 'escalated' : containmentDone ? (containmentTotal ? `${containmentDone}/${containmentTotal} response` : `${containmentDone} response`) : undefined,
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
      <div className={cn('overflow-hidden rounded-lg border transition-colors', open ? 'border-sd-line-soft bg-sd-surface/60' : 'border-sd-line bg-sd-surface/30')}>
        <button
          onClick={() => setPinned(pinned === id ? null : id)}
          aria-expanded={open}
          className="flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-sd-line/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70"
        >
          <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-bold', tone.ring)}>
            {state === 'done' ? <CheckCircle2 className="h-3 w-3" /> : id}
          </span>
          <Icon className={cn('h-3.5 w-3.5 shrink-0', tone.label)} />
          <span className={cn('text-xs font-semibold', open ? 'text-sd-ink' : 'text-sd-sec')}>{title}</span>
          {chip ? (
            <span className="rounded border border-sd-line-soft bg-sd-base/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{chip}</span>
          ) : null}
          <span className="ml-auto flex items-center gap-1.5">
            {state === 'active' && !open ? <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} /> : null}
            {open ? <ChevronUp className="h-3 w-3 text-sd-sec-dim" /> : <ChevronDown className="h-3 w-3 text-sd-sec-dim" />}
          </span>
        </button>
        {open ? (
          <div className="border-t border-sd-line px-3 py-2.5">
            {hint ? <p className="mb-2 text-[10px] leading-relaxed text-sd-sec-dim">{hint}</p> : null}
            {children}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* workflow header: practice entry + live position in the 4-phase run */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Response workflow</div>
            <div className="text-xs font-semibold text-sd-ink-2">
              {done ? 'Workflow complete — review the scorecard below' : `Step ${stepId} of 4 · ${steps[stepId - 1]!.title}`}
            </div>
          </div>
          <span className="font-mono text-[10px] text-sd-sec-mid">{finished}/4 done</span>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {steps.map((x) => (
            <div key={x.id} className={cn('h-1 flex-1 rounded-full', x.state === 'done' ? 'bg-sd-mint/70' : x.id === stepId ? 'bg-sd-cobalt/80' : 'bg-sd-line')} />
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
            className="h-8 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh-btn-yellow/50 hover:text-sd-sevhigh"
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
            <div className="mb-2 rounded-md border border-sd-line bg-sd-surface/50 px-2.5 py-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-sd-sec">Your confidence</span>
                <span className={cn('font-mono text-[11px] font-bold tabular-nums', conf >= 90 ? 'text-sd-sevhigh' : 'text-sd-cobalt-text')}>{conf}%</span>
              </div>
              <input
                type="range" min={50} max={100} step={5} value={conf}
                aria-label="Confidence in your disposition"
                onChange={(e) => { const v = Number(e.target.value); setConf(v); confByAlert.set(a.id, v) }}
                className="mt-1 h-1 w-full cursor-pointer appearance-none rounded-full bg-sd-line-soft accent-sd-cobalt-deep"
              />
              <p className="mt-1 text-[9px] leading-snug text-sd-sec-dim">Stated before you see the verdict — accuracy vs confidence is your calibration report (Career view).</p>
            </div>
          ) : null}
          {!a.classification ? (
            <div className="mb-2">
              <ProofBoardPanel
                alert={a as unknown as Record<string, any>}
                guideMode={guided ? (guideMode || 'guided') : (guideMode === 'review' ? 'review' : 'solo')}
                confidence={conf}
                disabled={busy || done}
                onChange={setProof}
                externalBoard={externalBoard}
                onExternalBoardChange={onExternalBoardChange}
              />
            </div>
          ) : a.proof?.grade ? (
            <div className="mb-2 rounded border border-sd-line bg-sd-surface/50 px-2 py-1.5 text-[10px] text-sd-sec-mid">
              Proof-chain grade: evidence {a.proof.grade.evidenceQuality}/100 · pivot efficiency {a.proof.grade.pivotEfficiency}/100 · calibration {a.proof.grade.calibration}/100. {a.proof.grade.explanation}
            </div>
          ) : null}
          <div className="space-y-1.5">
            {(['True Positive', 'False Positive', 'Benign True Positive'] as GroundTruth[]).map((g) => (
              <Button
                key={g} variant="outline" size="sm"
                disabled={busy || done || !!a.classification || !proofGate.ok || (guided && !a.guide?.discriminatingEvidence)}
                title={!proofGate.ok ? `Proof gate: ${proofGate.missing[0] ?? 'pin proof first'}` : (guided && !a.guide?.discriminatingEvidence) ? 'Learn/Guided: pass the stage-6 submit gate in the guide panel first' : undefined}
                className={cn(
                  'h-8 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-xs',
                  g === 'True Positive' && 'hover:border-sd-sevcrit-btn-soft/60 hover:text-sd-sevcrit',
                  g === 'False Positive' && 'hover:border-sd-sec/60 hover:text-sd-ink-2',
                  g === 'Benign True Positive' && 'hover:border-sd-mint/60 hover:text-sd-mint-text',
                )}
                onClick={() => void run({ type: 'classify', alertId: a.id, classification: g, confidence: conf, proof: proof ? { ...proof, confidence: conf } : null })}
              >
                {g === 'True Positive' ? <Radar className="h-3.5 w-3.5 text-sd-sevcrit" /> : g === 'False Positive' ? <CheckCircle2 className="h-3.5 w-3.5 text-sd-sec" /> : <BookOpen className="h-3.5 w-3.5 text-sd-mint" />}
                {g}
              </Button>
            ))}
          </div>
          {a.classification ? (
            <div className="mt-1.5 rounded border border-sd-line bg-sd-surface/50 px-2 py-1.5 text-[10px] text-sd-sec-mid">
              Classified: <span className="font-semibold text-sd-sec-strong">{a.classification}</span>
            </div>
          ) : null}

          {/* severity adjustment — part of the disposition, not a loose box */}
          <div className="mt-3 border-t border-sd-line pt-2">
            <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">
              <SlidersHorizontal className="h-3 w-3" /> Severity adjustment
            </div>
            {a.severityAdjust ? (
              <div className="rounded border border-sd-line bg-sd-surface/50 px-2 py-1.5 text-[10px] text-sd-sec">
                {a.severityAdjust.from} → <span className="font-semibold text-sd-ink-2">{a.severityAdjust.to}</span> — {a.severityAdjust.justification}
              </div>
            ) : (
              <>
                <Select value={newSev} onValueChange={setNewSev} disabled={busy || done}>
                  <SelectTrigger className="h-8 w-full border-sd-line-soft bg-sd-surface text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-sd-line-soft bg-sd-surface">
                    <SelectItem value="unchanged" className="text-xs">Keep {a.severity}</SelectItem>
                    {SEV_ORDER.filter((s) => s !== a.severity).map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  value={sevJust} onChange={(e) => setSevJust(e.target.value)} rows={2}
                  placeholder="Justification (required) — e.g. 'asset is a lab VM, no prod data'"
                  className="mt-1.5 border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim"
                />
                <Button
                  variant="outline" size="sm" disabled={busy || done || newSev === 'unchanged' || sevJust.trim().length < 10}
                  onClick={() => void runSeverity()}
                  className="mt-1.5 h-8 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sevhigh-btn/60 hover:text-sd-sevhigh"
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
            <ResponseDesk a={a} busy={busy} onRun={run} />
          ) : null}
          <Select value={tier} onValueChange={(v) => { setTier(v); tierByAlert.set(a.id, v) }} disabled={busy || done}>
            <SelectTrigger className="h-8 w-full border-sd-line-soft bg-sd-surface text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="border-sd-line-soft bg-sd-surface">
              <SelectItem value="1" className="text-xs">Tier 2 — Senior Analyst</SelectItem>
              <SelectItem value="2" className="text-xs">Tier 3 — IR Team (opens incident)</SelectItem>
              <SelectItem value="3" className="text-xs">CSIRT — Emergency (opens incident)</SelectItem>
            </SelectContent>
          </Select>
          {/* v602: the handoff preview — what the escalation carries */}
          {!done ? (
            <p className="mt-1 rounded bg-sd-surface/60 px-2 py-1 text-[9.5px] leading-relaxed text-sd-sec-mid">
              Handoff packet: <span className="font-semibold text-sd-sec-strong">{a.classification ?? 'UNCLASSIFIED — classify before escalating'}</span> · {a.severity} · {a.containment.length} response action(s) executed{a.closureSummary ? ' · closure summary attached' : ''}.
            </p>
          ) : null}
          <Button
            variant="outline" size="sm" disabled={busy || done} onClick={() => void run({ type: 'escalate', alertId: a.id, tier: parseInt(tier, 10) })}
            className="mt-1.5 h-8 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-orange-btn/60 hover:text-sd-orange-ink"
          >
            <ArrowUpRight className="h-3.5 w-3.5" /> {escalated ? 'Escalated' : 'Escalate'}
          </Button>
        </>,
      )}

      {/* 4 · resolve — v602: the closure contract gate */}
      {stepShell(4, 'Resolve', CheckCircle2, steps[3]!.state, steps[3]!.chip,
        'Closures without disposition destroy triage-quality data — classify first.',
        <>
          {!done ? (
            <>
              {/* v602: the closure contract — the response plan's closure
                  requirements as checkable items; a TP-classified alert
                  resolves only when every requirement is ticked */}
              {closureReqs.length > 0 && a.classification === 'True Positive' ? (
                <div className="mb-2 rounded border border-sd-cobalt/20 bg-sd-cobalt/[0.03] px-2 py-1.5">
                  <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">
                    <ListChecks className="h-3 w-3" /> Closure contract (tick all to resolve)
                    <span className="ml-auto font-mono">{closureTicked}/{closureReqs.length}</span>
                  </div>
                  <div className="mt-1 space-y-1">
                    {closureReqs.map((req, i) => {
                      const ticked = (a.closureChecks ?? []).includes(req)
                      return (
                        <button
                          key={i}
                          disabled={busy}
                          onClick={() => void run({ type: 'closure-check', alertId: a.id, item: req })}
                          className={cn(
                            'flex w-full items-start gap-1.5 rounded px-1.5 py-1 text-left text-[10px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
                            ticked ? 'bg-sd-mint/10 text-sd-mint-text' : 'text-sd-sec-mid hover:bg-sd-surface/70 hover:text-sd-sec',
                          )}
                        >
                          {ticked ? <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint" /> : <Circle className="mt-0.5 h-3 w-3 shrink-0 text-sd-sec-dim" />}
                          <span>{req}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : null}
              <Textarea
                value={summary} onChange={(e) => setSummary(e.target.value)} rows={3}
                placeholder="Closure summary (30+ chars): what happened, what you did, outcome."
                className="border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim"
              />
              <Button
                variant="outline" size="sm" disabled={busy || !a.classification || summary.trim().length < 30}
                onClick={() => void run({ type: 'closure-summary', alertId: a.id, summary })}
                className="mt-1.5 h-8 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-xs hover:border-sd-sec hover:text-sd-ink"
              >
                <StickyNote className="h-3.5 w-3.5" /> Save closure summary
              </Button>
            </>
          ) : null}
          <Button
            variant="outline" size="sm"
            disabled={busy || done || !a.classification
              || (a.classification === 'True Positive' && closureReqs.length > 0 && closureTicked < closureReqs.length)}
            onClick={() => void run({ type: 'resolve', alertId: a.id })}
            className={cn('h-8 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-xs', !done && 'hover:border-sd-mint/60 hover:text-sd-mint-text')}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> {done ? 'Resolved' : 'Mark resolved'}
          </Button>
          {!a.classification && !done ? (
            <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-dim">Requires classification first.</p>
          ) : null}
          {a.classification === 'True Positive' && !done && closureReqs.length > 0 && closureTicked < closureReqs.length ? (
            <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-dim">True-positive closures tick all closure contract items above ({closureTicked}/{closureReqs.length}) — it is what the next analyst inherits.</p>
          ) : null}
          {done ? <div className="mt-2"><ScoreCard a={a} /></div> : null}
        </>,
      )}

      {/* analyst notes — always available, not part of the phase flow */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/30 px-3 py-2.5">
        <div className="mb-1.5 flex items-center gap-1.5">
          <StickyNote className="h-3 w-3 text-sd-sec-mid" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Analyst notes</span>
          <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">{a.triageNotes.length} logged</span>
        </div>
        <Textarea
          id="triage-note-input"
          value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What did you check? (e.g. '0 successful logins from src, IP on AbuseIPDB')"
          className="border-sd-line-soft bg-sd-surface text-xs placeholder:text-sd-sec-dim"
        />
        <Button
          variant="outline" size="sm" disabled={busy || !note.trim()} onClick={() => { void run({ type: 'note', alertId: a.id, text: note.trim() }); setNote('') }}
          className="mt-1.5 h-7 w-full justify-start gap-2 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-sec hover:text-sd-ink"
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
  if (level === 'all' || (!guided && !a.classification)) return null
  const m = LEVEL_METHOD[level]
  const Icon = m.icon
  const pointer = level === 'L1'
    ? `Start with the Logs tab — the raw record behind rule ${a.detectionRule ?? a.id} — then check the ${a.category ?? 'evidence'} tabs.`
    : level === 'L2'
      ? `Open the Entities tab and pivot: ${a.entities?.slice(0, 2).map((e) => e.value).join(', ') || `${a.username} / ${a.hostname}`}.`
      : `Hunt tab ships ${a.huntQueries?.length ?? 0} real SPL/KQL queries for ${a.mitreId} — run the pivot, then write your own variant.`
  const peers = a.chainId ? all.filter((x) => x.chainId === a.chainId && x.id !== a.id) : []
  return (
    <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/5 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sd-mint-text">
        <Icon className="h-3.5 w-3.5" /> {m.title}
      </div>
      <ol className="mt-1.5 space-y-0.5">
        {m.steps.map((s, i) => (
          <li key={i} className="text-[11px] leading-snug text-sd-sec"><span className="mr-1 font-mono text-sd-mint/70">{i + 1}.</span>{s}</li>
        ))}
      </ol>
      <p className="mt-1.5 border-t border-sd-mint/15 pt-1.5 text-[10px] leading-relaxed text-sd-sec-mid">
        <span className="font-semibold text-sd-mint/80">This alert:</span> {pointer}
      </p>
      {level === 'L1' && guided && a.triageGuide ? (
        <p className="mt-1 text-[10px] leading-relaxed text-sd-sec"><span className="font-semibold text-sd-mint/80">Triage guide:</span> {a.triageGuide}</p>
      ) : null}
      {level === 'L2' ? (
        peers.length ? (
          <div className="mt-1.5 border-t border-sd-mint/15 pt-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh-btn/80">Correlation board — {peers.length} campaign alert{peers.length === 1 ? '' : 's'} share infrastructure with this one</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {peers.slice(0, 4).map((p) => (
                <button key={p.id} onClick={() => onOpenPeer(p.id)} title={p.title}
                  className="rounded border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-sevhigh-text transition-colors hover:border-sd-sevhigh/60 hover:bg-sd-sevhigh-btn/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70">
                  {p.severity} · {p.type}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-mid"><span className="font-semibold text-sd-sevhigh/80">Correlation:</span> no campaign peers in the queue yet — pivot on the entities above before concluding this is isolated.</p>
        )
      ) : null}
      {level === 'L3' ? (
        <div className="mt-1.5 border-t border-sd-mint/15 pt-1.5">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-cobalt/80">Hunter bench</div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt-wash px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sd-cobalt-text">technique {a.mitreId} · {a.mitreTactic}</span>
            <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{a.huntQueries?.length ?? 0} staged queries</span>
            {a.detectionRule ? <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">validate: {a.detectionRule}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function PracticeButton({ alertId }: { alertId: string }) {
  const { setView, pushNotif } = useSoc(useShallow((s) => ({ setView: s.setView, pushNotif: s.pushNotif })))
  const [busy, setBusy] = useState<AnalystLevel | null>(null)
  async function start(level: AnalystLevel) {
    setBusy(level)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start-alert', alertId, level }),
      })
      // v215 (A6): a failed start SURFACES its real cause in the bell —
      // never a silent dead click (the reader must know why nothing
      // happened: rate limit, service warming, bad id, network).
      if (r.ok) {
        try {
          const j = (await r.json()) as { instance?: Record<string, unknown>; decisions?: unknown[]; alerts?: Record<string, unknown> }
          if (j?.instance) {
            useSoc.getState().setTrainingLaunchCache({
              active: { ...j.instance, decisions: j.decisions ?? j.instance.decisions ?? [] },
              alerts: j.alerts ?? {},
            })
          }
        } catch { /* fall back to normal TrainingView load */ }
        setView('training')
      } else {
        let detail = `HTTP ${r.status}`
        try {
          const j = (await r.json()) as { error?: string; message?: string }
          if (j?.error || j?.message) detail = `${detail} — ${j.error ?? j.message}`
        } catch { /* body was not json — keep the status line */ }
        pushNotif('crit', `Practice start failed (${level}): ${detail}`)
      }
    } catch (err) {
      pushNotif('crit', `Practice start failed (${level}): ${err instanceof Error ? err.message : 'network error — is the platform reachable?'}`)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/5 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sd-mint-text">
        <GraduationCap className="h-3.5 w-3.5" /> Practice this alert — pick your level
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-mid">
        Same alert, three different graded investigations: <span className="text-sd-mint">L1</span> runs the triage script (evidence → disposition → escalation), <span className="text-sd-sevhigh">L2</span> adds intermediate difficulty with correlation, timeline and scoping decisions, <span className="text-sd-cobalt-mid">L3</span> runs advanced hunting (hypothesis → staged queries → findings → rule tuning). Grading is server-side; wrong answers teach.
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((lvl) => (
          <Button
            key={lvl} size="sm" variant="outline" disabled={busy !== null}
            onClick={() => void start(lvl)}
            className={cn(
              'h-8 border-sd-line-soft bg-sd-surface text-xs font-bold',
              lvl === 'L1' && 'hover:border-sd-mint/60 hover:text-sd-mint-text',
              lvl === 'L2' && 'hover:border-sd-sevhigh-btn/60 hover:text-sd-sevhigh',
              lvl === 'L3' && 'hover:border-sd-cobalt/60 hover:text-sd-cobalt-fixed-text',
            )}
          >
            {busy === lvl ? '…' : lvl}
          </Button>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] text-sd-sec-dim">
        <span><span className="text-sd-mint">L1</span> guided triage</span>
        <span><span className="text-sd-sevhigh">L2</span> correlation & scoping</span>
        <span><span className="text-sd-cobalt-mid">L3</span> hunting & detection</span>
      </div>
    </div>
  )
}

// ---------------- main view ----------------

export function TriageView() {
  // Part 1.4: shallow field pick — the view still sees everything it uses,
  // but an unrelated store set() (e.g. netHistory ring churn) no longer
  // re-renders the whole 1,200-line triage tree.
  const { alerts, selectedAlertId, selectAlert, triageFilter, setTriageFilter, progress, act, triageNavStack, pushTriageNav, popTriageNav, queueSearch, setQueueSearch, pushNotif, seatMode, estateMode, autoFeed, refresh, guideMode } = useSoc(
    useShallow((s) => ({
      alerts: s.alerts, selectedAlertId: s.selectedAlertId, selectAlert: s.selectAlert,
      triageFilter: s.triageFilter, setTriageFilter: s.setTriageFilter, progress: s.progress,
      act: s.act, triageNavStack: s.triageNavStack, pushTriageNav: s.pushTriageNav,
      popTriageNav: s.popTriageNav, queueSearch: s.queueSearch, setQueueSearch: s.setQueueSearch,
      pushNotif: s.pushNotif, seatMode: s.seatMode, estateMode: s.estateMode,
      autoFeed: s.autoFeed, refresh: s.refresh, guideMode: s.guideMode,
    })),
  )
  const search = queueSearch
  const setSearch = setQueueSearch
  const [sevFilter, setSevFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [catFilter, setCatFilter] = useState('all')
  const [sort, setSort] = useState('priority')
  // v33: bulk-selection set (alert ids)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const { confirm, dialog } = useDeskDialog()
  const [proofBoardsByAlert, setProofBoardsByAlert] = useState<Record<string, ProofItem[]>>({})
  const [detailTabByAlert, setDetailTabByAlert] = useState<Record<string, string>>({})
  const guided = (guideMode === 'learn' || guideMode === 'guided') && (progress?.guidedMode ?? true)
  const [entraOpen, setEntraOpen] = useState(false)
  const openEntra = () => {
    setEntraOpen(true)
    const id = selectedAlertId ?? alerts[0]?.id
    if (id) void act({ type: 'track-view', alertId: id, tab: 'entra' })
  }
  useEffect(() => {
    const onOpen = () => setEntraOpen(true)
    window.addEventListener('btd:open-entra', onOpen)
    let timer: number | undefined
    try {
      if (window.sessionStorage.getItem('btd-open-entra') === '1') {
        window.sessionStorage.removeItem('btd-open-entra')
        timer = window.setTimeout(() => setEntraOpen(true), 0)
      }
    } catch { /* private mode */ }
    return () => {
      window.removeEventListener('btd:open-entra', onOpen)
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    if (!entraOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setEntraOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [entraOpen])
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

  // v222 P0-4: the queue-count strip reads the canonical selector (same
  // fields as Home/Command/top bar) — status counts over the window.
  const canonCounts = useMemo(() => {
    const m = alertMetrics(alerts)
    const by: Record<string, number> = {
      all: alerts.length, new: m.newCount,
      investigating: 0, classified: 0, escalated: 0, resolved: m.resolved,
    }
    for (const a of alerts) {
      if (a.status === 'Investigating') by.investigating += 1
      else if (a.status === 'Classified') by.classified += 1
      else if (a.status === 'Escalated') by.escalated += 1
    }
    return by
  }, [alerts])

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
      // Splunk RBA-style: open alerts before Resolved, then risk score, then status order, then recency
      const statusOrder = ['New', 'Investigating', 'Classified', 'Escalated', 'Resolved']
      const statusRank = (status: string) => {
        const idx = statusOrder.indexOf(status)
        return idx === -1 ? statusOrder.length : idx
      }
      list.sort((x, y) => {
        const xResolved = x.status === 'Resolved' ? 1 : 0
        const yResolved = y.status === 'Resolved' ? 1 : 0
        if (xResolved !== yResolved) return xResolved - yResolved
        const rk = riskOf(y) - riskOf(x)
        if (rk !== 0) return rk
        const st = statusRank(x.status) - statusRank(y.status)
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
  // j/k walk the filtered queue, Enter opens, i investigates, 1/2/3 classify
  // (proof-gated reminder), e confirms escalation to selected tier, n focuses
  // the note box, / focuses search. All keys are disabled while typing
  // (inputs/textareas/contentEditable) and when a modifier is held.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (typing) return
      const key = e.key.toLowerCase()
      // BATCH 7: the dispatcher consumes the SAME machine map the
      // shortcuts overlay renders — the cheat sheet can never lie
      // about a binding the view dropped (or hide one it gained).
      const action = triageActionFor(key)
      if (action === 'search') {
        e.preventDefault()
        const vis = [...document.querySelectorAll('[data-queue-search]')].find((el) => (el as HTMLElement).offsetParent !== null)
        ;(vis as HTMLInputElement | undefined)?.focus()
        return
      }
      if (action === 'down' || action === 'up') {
        e.preventDefault()
        const ids = filtered.map((a) => a.id)
        if (!ids.length) return
        const cur = ids.indexOf(selectedAlertId ?? '')
        const next = action === 'down'
          ? (cur < 0 ? 0 : Math.min(ids.length - 1, cur + 1))
          : (cur < 0 ? 0 : Math.max(0, cur - 1))
        selectAlert(ids[next])
        document.querySelector(`[data-alert-row="${ids[next]}"]`)?.scrollIntoView({ block: 'nearest' })
        return
      }
      if (!selectedAlertId) return
      const sel = useSoc.getState().alerts.find((a) => a.id === selectedAlertId)
      if (!sel) return
      if (action === 'open') {
        // selection already opens the pane — but ensure evidence detail loads
        e.preventDefault()
        document.querySelector(`[data-alert-row="${selectedAlertId}"]`)?.scrollIntoView({ block: 'nearest' })
      } else if (action === 'investigate') {
        if (sel.status === 'New') void act({ type: 'investigate', alertId: sel.id })
      } else if (action === 'tp' || action === 'btp' || action === 'fp') {
        if (!sel.classification && sel.status !== 'Resolved') {
          const label = action === 'tp' ? 'True Positive' : action === 'btp' ? 'Benign True Positive' : 'False Positive'
          pushNotif('warn', `Proof gate (${label}): direct verdict shortcut is disabled — pin evidence on the proof board, complete the falsification check, and submit from Step 2 · Classify.`)
        }
      } else if (action === 'escalate') {
        if (sel.status !== 'Resolved' && sel.status !== 'Escalated') {
          const targetTier = Number(tierByAlert.get(sel.id) ?? '1') || 1
          const tierLabel = targetTier === 3
            ? 'CSIRT — Emergency (opens incident)'
            : targetTier === 2
              ? 'Tier 3 — IR Team (opens incident)'
              : 'Tier 2 — Senior Analyst'
          void confirm({
            title: 'Escalate alert?',
            message: `Escalate ${sel.id} (${sel.severity}) to ${tierLabel}?`,
            confirmLabel: 'Escalate',
            cancelLabel: 'Cancel',
          }).then((ok) => {
            if (ok) void act({ type: 'escalate', alertId: sel.id, tier: targetTier })
          })
        }
      } else if (action === 'note') {
        e.preventDefault()
        document.getElementById('triage-note-input')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filtered, selectedAlertId, selectAlert, act, pushNotif, confirm])

  // ---- v33: bulk operations ----
  // Sequential graded actions, then one summary notification in the bell
  // (zero-popup discipline applies to bulk too).
  const checkedList = useMemo(() => alerts.filter((a) => checked.has(a.id)), [alerts, checked])

  async function runBulkEscalate() {
    if (bulkBusy) return
    const targets = checkedList.filter((a) => a.status !== 'Resolved' && a.status !== 'Escalated')
    if (!targets.length) return
    setBulkBusy(true)
    let ok = 0
    for (const a of targets) {
      const r = await act({ type: 'escalate', alertId: a.id, tier: 1 })
      if (r?.ok) ok += 1
    }
    setBulkBusy(false)
    setChecked(new Set())
    pushNotif('info', 'Bulk escalation complete', `${ok}/${targets.length} applied.`)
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
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/[0.06] px-3 py-2">
      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-text">{checked.size} selected</span>
      <span title="Proof-gated triage required: each False Positive verdict needs its own pinned proof board and falsification check in Step 2 · Classify.">
        <Button
          size="sm" variant="outline" disabled
          className="h-7 cursor-not-allowed border-sd-line-soft bg-sd-surface text-[11px] opacity-60"
        >
          Close as False Positive (proof-gated)
        </Button>
      </span>
      <Button
        size="sm" variant="outline" disabled={bulkBusy || !checkedList.some((a) => a.status !== 'Resolved' && a.status !== 'Escalated')}
        onClick={() => void runBulkEscalate()}
        className="h-7 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-orange-btn/60 hover:text-sd-orange-ink"
      >
        {bulkBusy ? '…' : 'Escalate to Tier 2'}
      </Button>
      <span className="text-[9px] text-sd-sec-dim">each action is graded individually</span>
      <button onClick={() => setChecked(new Set())} className="ml-auto rounded px-1.5 py-0.5 text-[10px] text-sd-sec-mid hover:text-sd-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70">clear</button>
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
          className="flex w-full items-center gap-1.5 rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-2 py-1 text-left text-[10px] font-semibold text-sd-sevhigh hover:bg-sd-sevhigh-btn/20"
          title="Clear the pivot and show the full queue"
        >
          <Crosshair className="h-3 w-3 shrink-0" />
          <span className="truncate">Pivot: {search}</span>
          <X className="ml-auto h-3 w-3 shrink-0" />
        </button>
      ) : null}
      <div className="relative">
        <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
        <Input
          data-queue-search
          aria-label="Search the alert queue"
          value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ID, IP, user, host, entity, product…  ( / )"
          className="h-8 border-sd-line-soft bg-sd-surface pl-7 text-xs placeholder:text-sd-sec-dim"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.id} onClick={() => setTriageFilter(f.id)}
            className={cn(
              'rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
              triageFilter === f.id ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:bg-sd-surface2 hover:text-sd-ink',
            )}
          >
            {f.label} <span className="font-mono tabular-nums opacity-70">{canonCounts[f.id] ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        <Select value={sevFilter} onValueChange={setSevFilter}>
          <SelectTrigger className="h-7 border-sd-line bg-sd-base text-[10.5px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line bg-sd-surface">
            <SelectItem value="all" className="text-[11px]">All severities</SelectItem>
            {SEV_ORDER.map((s) => <SelectItem key={s} value={s} className="text-[11px]">{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="h-7 border-sd-line bg-sd-base text-[10.5px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line bg-sd-surface">
            <SelectItem value="all" className="text-[11px]">All sources</SelectItem>
            {sources.map((s) => <SelectItem key={s} value={s} className="text-[11px]">{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="h-7 border-sd-line bg-sd-base text-[10.5px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line bg-sd-surface">
            <SelectItem value="all" className="text-[11px]">All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c} className="text-[11px]">{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="h-7 border-sd-line bg-sd-base text-[10.5px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line bg-sd-surface">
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
      {bulkBar}
      {filtered.length ? (
        <div className="cv-list">
          {filtered.map((a) => <QueueItem key={a.id} a={a} level={level} selected={a.id === selectedAlertId} checked={checked.has(a.id)} onToggleCheck={() => toggleCheck(a.id)} onClick={() => selectAlert(a.id)} />)}
        </div>
      ) : (
        <EmptyState icon={<Inbox className="h-8 w-8" />} title={seat !== 'off' ? `${seat} queue clear` : level !== 'all' ? `No ${level}-suitable alerts right now` : 'No alerts match'} hint={seat !== 'off' ? `Nothing currently owned by ${TIER_SEAT_LABEL[seat]} — switch seats or check the full queue. The engine keeps generating.` : level !== 'all' ? 'The engine generates level-tagged alerts continuously — or switch to All to see the full queue.' : 'Adjust filters or search — new detections arrive continuously from the engine.'} />
      )}
    </>
  )

  return (
    <div className="space-y-2.5">
      {/* Compact single workspace bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-sd-line pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h1 className="text-[18px] font-semibold tracking-tight text-sd-ink">Alert Triage</h1>
          <span className="font-mono text-[10.5px] text-sd-sec-dim" title="Active lane — change Seat or Estate in the bar above">
            {(seatMode ?? 'MIXED') === 'MIXED' ? 'Mixed' : seatMode === 'L1_60_40' ? 'L1 · 60/40' : seatMode === 'L2_50_50' ? 'L2 · 50/50' : 'L3 · 20/80'}
            {' · '}
            {(estateMode ?? 'all_rotating') === 'all_rotating' ? 'all estates' : estateMode}
          </span>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <GuideModeSwitcher compact />
          <Button
            type="button" size="sm" data-entra-button
            onClick={openEntra}
            aria-haspopup="dialog" aria-expanded={entraOpen}
            className="h-7 rounded-md bg-sd-cobalt px-3 text-[11px] font-bold text-sd-base hover:opacity-90"
            title="Open Identity Vault search workbench"
          >
            <Users className="mr-1.5 h-3.5 w-3.5" /> Identity Vault
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={() => {
              const openCount = alerts.filter((a) => !a.classification && a.status !== 'Resolved').length
              void confirm({
                title: 'Start a new shift queue?',
                message: openCount > 0
                  ? `This clears ${openCount} unclassified alert${openCount === 1 ? '' : 's'} and starts a fresh queue. Classified history, incidents, and XP are kept.`
                  : 'This clears every unclassified alert and starts a fresh queue. Classified history, incidents, and XP are kept.',
                confirmLabel: 'Start New Shift',
                cancelLabel: 'Keep current queue',
                tone: 'danger',
              }).then((ok) => {
                if (ok) void act({ type: 'new-shift-queue' }).then(() => refresh())
              })
            }}
            className="h-7 rounded-md border-sd-line bg-sd-surface text-[11px] font-medium text-sd-ink hover:bg-sd-surface2"
            title="Clear every unclassified alert and start a fresh queue (classified history, incidents and XP are kept)"
          >
            <RotateCcw className="mr-1.5 h-3 w-3" /> New Shift
          </Button>
        </div>
      </div>

      {autoFeed && ((autoFeed.seat && autoFeed.seat !== (seatMode || 'MIXED')) || (autoFeed.estate && autoFeed.estate !== (estateMode || 'all_rotating'))) ? (
        <p className="rounded border border-sd-line bg-sd-surface px-3 py-1.5 text-[11px] text-sd-sec-mid">
          Lane switching… serving <span className="font-mono text-sd-ink-2">{autoFeed.seat ?? 'MIXED'}</span> / <span className="font-mono text-sd-ink-2">{autoFeed.estate ?? 'all_rotating'}</span> until the next tick.
        </p>
      ) : null}

      {/* Flat level + operational seat bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-sd-line bg-sd-surface px-3 py-1.5">
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-sd-sec-dim">
          <GraduationCap className="h-3.5 w-3.5 text-sd-sec-mid" />
          <span>Level</span>
        </div>
        <div className="flex items-center gap-0.5 rounded-md border border-sd-line bg-sd-base p-0.5" role="group" aria-label="Analyst level">
          {LEVEL_FOCUS.map((l) => (
            <button
              key={l}
              onClick={() => changeLevel(l)}
              title={l === 'all' ? 'Show the full live queue' : LEVEL_HINTS[l]}
              className={cn(
                'min-h-[22px] rounded px-2 text-[10.5px] font-medium uppercase tracking-wide transition-colors',
                level === l ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink',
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
        <span className="hidden h-4 w-px bg-sd-line md:inline-block" aria-hidden />
        <div className="w-full sm:w-auto sm:min-w-0 sm:flex-1">
          <TierSwitcher seat={seat} onChange={changeSeat} />
        </div>
        <span
          className="hidden font-mono text-[10px] text-sd-sec-dim 2xl:inline"
          title="j/k move · i investigate · 1/2/3 proof-gate reminder (submit from Step 2 · Classify) · e confirm escalation to selected tier · n note · / search · ? all shortcuts"
        >
          j/k · 1/2/3 (proof-gated) · e · ?
        </span>
      </div>

      {/* Desktop 3-pane — widened center pane + container query context */}
      <div className="hidden gap-3 xl:grid xl:grid-cols-[270px_minmax(0,1fr)_310px] 2xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <div className="flex max-h-[calc(100vh-170px)] flex-col overflow-hidden rounded-lg border border-sd-line bg-sd-surface">
          <div className="space-y-2 border-b border-sd-line bg-sd-surface2/60 p-2.5">{filterBar}</div>
          <ScrollArea className="min-h-0 flex-1">{queueList}</ScrollArea>
          <div className="border-t border-sd-line bg-sd-surface2/50 px-3 py-1.5 font-mono text-[10.5px] text-sd-sec-mid">{filtered.length} shown · {alerts.length} active</div>
        </div>

        <div className="@container max-h-[calc(100vh-170px)] overflow-y-auto rounded-lg border border-sd-line bg-sd-surface p-4 sm:p-5">
          {selected ? (
            <div key={selected.id} className="animate-panel-in">
              {/* headline + breadcrumb for peer navigation */}
              <div className="mb-4 space-y-2 border-b border-sd-line/80 pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-sd-surface2 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-sd-sec">{selected.id}</span>
                  <SeverityBadge s={selected.severity} />
                  <StatusBadge s={selected.status} />
                  <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums', riskTone(riskOf(selected)))} title="Risk score (Splunk RBA-style)">risk {riskOf(selected)}</span>
                  <span className={cn('font-mono text-[11px] font-medium', sourceColor(selected.source))}>{selected.productVendor ?? ''}{selected.productVendor ? ' · ' : ''}{selected.source} · {selected.type}</span>
                  {selected.chainId ? (
                    <span className="inline-flex items-center gap-1 rounded border border-sd-cobalt/35 bg-sd-cobalt-wash px-1.5 py-0.5 text-[10.5px] font-semibold text-sd-cobalt-text">
                      <Link2 className="h-3 w-3" /> {selected.chainLabel}
                    </span>
                  ) : null}
                  <span className="ml-auto font-mono text-[10.5px] tabular-nums text-sd-sec-mid">{fmtClock(selected.createdAt)}</span>
                </div>
                <h2 className="text-[17px] font-extrabold leading-snug tracking-[-0.015em] text-sd-ink">{selected.title}</h2>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-sd-sec-mid">
                  <span className="font-semibold text-sd-ink-2">{selected.productName ?? 'Detection product unavailable'}</span>
                  {selected.detectionRule ? <><span className="text-sd-sec-dim">·</span><span className="font-mono">rule {selected.detectionRule}</span></> : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                  {selected.companyEstate ? (
                    <span className="rounded border border-sd-sevhigh/30 bg-sd-sevhigh/10 px-1.5 py-0.5 font-semibold text-sd-sevhigh" title="Company estate this alert was generated against">
                      {selected.packet?.intake.estate ?? selected.companyEstate}
                    </span>
                  ) : null}
                  {selected.packet?.intake.criticality ? (
                    <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-sd-sec" title="Asset criticality tier (CMDB)">
                      {selected.packet.intake.criticality}
                    </span>
                  ) : null}
                  {selected.assetRole ? (
                    <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 text-sd-sec" title="CMDB asset role">
                      {selected.assetRole}
                    </span>
                  ) : null}
                  {selected.networkZone ? (
                    <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 text-sd-sec" title="Network zone">
                      {selected.networkZone}
                    </span>
                  ) : null}
                  {selected.tierBand ? (
                    <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt-wash px-1.5 py-0.5 font-mono font-bold text-sd-cobalt-text" title="Seat-sampling difficulty band (never a verdict)">
                      band {selected.tierBand}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Pivot:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailTabByAlert((prev) => ({ ...prev, [selected.id]: 'entra' }))
                      void act({ type: 'track-view', alertId: selected.id, tab: 'entra' })
                    }}
                    className="inline-flex items-center gap-1 rounded border border-sd-cobalt/45 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/20"
                    title="Open Identity Vault search portal to look up users by name, Employee ID, time, or location"
                  >
                    <Fingerprint className="h-3 w-3" aria-hidden />
                    Search Identity Vault
                  </button>
                  {selectedEntities.slice(0, 6).map((e) => (
                    <button
                      key={`${e.type}:${e.value}`}
                      type="button"
                      onClick={() => pivot(e.value)}
                      className="rounded border border-sd-line bg-sd-surface2 px-2 py-0.5 font-mono text-[10.5px] font-medium text-sd-ink transition-colors hover:border-sd-cobalt hover:text-sd-cobalt-text"
                      title={`Pivot the queue on this ${e.type}`}
                    >{e.type === 'account' ? 'user:' : e.type === 'host' ? 'host:' : `${e.type.slice(0, 3)}:`} {e.value}</button>
                  ))}
                </div>
                {triageNavStack.length ? (
                  <button type="button" onClick={back} className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface2 px-2.5 py-1 text-[11px] font-medium text-sd-sec hover:border-sd-cobalt hover:text-sd-cobalt-text">
                    <ChevronLeft className="h-3.5 w-3.5" /> Back to investigation of {triageNavStack[triageNavStack.length - 1]}
                  </button>
                ) : null}
              </div>
              {seat !== 'off' ? <div className="mb-3"><TierWorkbench seat={seat} alert={selected} /></div> : null}
              <DetailPane
                alert={selected} guided={guided} level={level} all={alerts}
                onOpenPeer={openPeer} onCreateIncident={createIncident} onPivot={pivot}
                activeTab={detailTabByAlert[selected.id]}
                onActiveTabChange={(tab) => setDetailTabByAlert((prev) => ({ ...prev, [selected.id]: tab }))}
                onSendToProofBoard={(item) => {
                  setProofBoardsByAlert((prev) => {
                    const cur = prev[selected.id] ?? []
                    const idx = cur.findIndex((x) => x.id === item.id)
                    const next = idx >= 0 ? cur.map((x, i) => i === idx ? { ...x, column: item.column } : x) : [...cur, item]
                    return { ...prev, [selected.id]: next }
                  })
                  pushNotif('info', 'Pinned to Proof Board', `${item.column.toUpperCase()}: ${item.claim.slice(0, 64)}`)
                }}
              />
            </div>
          ) : (
            <EmptyState icon={<Radar className="h-10 w-10" />} title="Select an alert from the queue" hint="Work top-down: Critical and ongoing first. Use the priority sort and filters to manage the flow." />
          )}
        </div>

        <div className="max-h-[calc(100vh-170px)] overflow-y-auto rounded-lg border border-sd-line bg-sd-surface p-3.5">
          {selected ? (
            <ActionsPane
              key={selected.id}
              alert={selected}
              externalBoard={proofBoardsByAlert[selected.id] ?? []}
              onExternalBoardChange={(items) => setProofBoardsByAlert((prev) => ({ ...prev, [selected.id]: items }))}
            />
          ) : <EmptyState title="Actions appear here" hint="Investigate → classify → contain → escalate/resolve." />}
        </div>
      </div>

      {/* Mobile / tablet tabs */}
      <div className="xl:hidden">
        <Tabs defaultValue="queue">
          <TabsList className="grid h-10 w-full grid-cols-3 border border-sd-line bg-sd-surface2 p-1">
            <TabsTrigger value="queue" className="text-xs font-semibold">Queue ({filtered.length})</TabsTrigger>
            <TabsTrigger value="detail" className="text-xs font-semibold">Detail</TabsTrigger>
            <TabsTrigger value="actions" className="text-xs font-semibold">Actions</TabsTrigger>
          </TabsList>
          <TabsContent value="queue" className="mt-2.5">
            <div className="space-y-2 pb-2">{filterBar}</div>
            <div className="max-h-[64vh] overflow-y-auto rounded-lg border border-sd-line bg-sd-surface">{queueList}</div>
          </TabsContent>
          <TabsContent value="detail" className="mt-2.5">
            <div className="@container rounded-lg border border-sd-line bg-sd-surface p-4">
              {selected ? (
                <div key={selected.id} className="animate-panel-in">
                  <div className="mb-3 space-y-2 border-b border-sd-line/80 pb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-sd-surface2 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-sd-sec">{selected.id}</span>
                      <SeverityBadge s={selected.severity} />
                      <StatusBadge s={selected.status} />
                      <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums', riskTone(riskOf(selected)))}>risk {riskOf(selected)}</span>
                    </div>
                    <h2 className="text-[15.5px] font-extrabold leading-snug text-sd-ink">{selected.title}</h2>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-sd-sec-mid">
                      <span className={cn('font-mono font-medium', sourceColor(selected.source))}>{selected.source} · {selected.type}</span>
                      {selected.companyEstate ? <span className="rounded border border-sd-sevhigh/30 bg-sd-sevhigh/10 px-1.5 py-0.5 text-[10px] font-semibold text-sd-sevhigh">{selected.packet?.intake.estate ?? selected.companyEstate}</span> : null}
                      {selected.assetRole ? <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 text-[10px] text-sd-sec">{selected.assetRole}</span> : null}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDetailTabByAlert((prev) => ({ ...prev, [selected.id]: 'entra' }))
                          void act({ type: 'track-view', alertId: selected.id, tab: 'entra' })
                        }}
                        className="inline-flex items-center gap-1 rounded border border-sd-cobalt/45 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sd-cobalt-text"
                      >
                        <Fingerprint className="h-2.5 w-2.5" aria-hidden />
                        Search Identity Vault
                      </button>
                      {selectedEntities.slice(0, 4).map((e) => (
                        <button key={`${e.type}:${e.value}`} type="button" onClick={() => pivot(e.value)} className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[10px] text-sd-ink">
                          {e.value}
                        </button>
                      ))}
                    </div>
                  </div>
                  {seat !== 'off' ? <div className="mb-3"><TierWorkbench seat={seat} alert={selected} /></div> : null}
                  <DetailPane
                    alert={selected} guided={guided} level={level} all={alerts}
                    onOpenPeer={openPeer} onCreateIncident={createIncident} onPivot={pivot}
                    activeTab={detailTabByAlert[selected.id]}
                    onActiveTabChange={(tab) => setDetailTabByAlert((prev) => ({ ...prev, [selected.id]: tab }))}
                    onSendToProofBoard={(item) => {
                      setProofBoardsByAlert((prev) => {
                        const cur = prev[selected.id] ?? []
                        const idx = cur.findIndex((x) => x.id === item.id)
                        const next = idx >= 0 ? cur.map((x, i) => i === idx ? { ...x, column: item.column } : x) : [...cur, item]
                        return { ...prev, [selected.id]: next }
                      })
                      pushNotif('info', 'Pinned to Proof Board', `${item.column.toUpperCase()}: ${item.claim.slice(0, 64)}`)
                    }}
                  />
                </div>
              ) : <EmptyState title="Pick an alert from the Queue tab first" />}
            </div>
          </TabsContent>
          <TabsContent value="actions" className="mt-2.5">
            <div className="rounded-lg border border-sd-line bg-sd-surface p-3.5">
              {selected ? (
                <ActionsPane
                  key={selected.id}
                  alert={selected}
                  externalBoard={proofBoardsByAlert[selected.id] ?? []}
                  onExternalBoardChange={(items) => setProofBoardsByAlert((prev) => ({ ...prev, [selected.id]: items }))}
                />
              ) : <EmptyState title="Pick an alert first" />}
            </div>
          </TabsContent>
        </Tabs>
      </div>
      {dialog}
      {entraOpen ? (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Identity Vault workbench">
          <button type="button" aria-label="Close Identity Vault workbench" onClick={() => setEntraOpen(false)} className="vault-backdrop absolute inset-0 h-full w-full cursor-default bg-black/55 backdrop-blur-[2px]" />
          <aside data-entra-drawer className="vault-drawer absolute inset-y-0 left-0 flex w-[min(1040px,97vw)] flex-col overflow-hidden rounded-r-[20px] border-r border-sd-line bg-sd-base shadow-2xl">
            <div className="vault-drawer-head flex items-center gap-3 border-b border-sd-line bg-sd-surface px-4 py-3.5 sm:px-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sd-cobalt/35 bg-sd-cobalt/10 text-sd-cobalt"><Users className="h-4.5 w-4.5" aria-hidden /></span>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold tracking-tight text-sd-ink">Identity Vault</div>
                <div className="truncate text-[11px] text-sd-sec-mid">
                  {selected
                    ? 'Project-wide directory · search by name, Employee ID, UPN, or Object ID'
                    : 'Select an alert first'}
                </div>
              </div>
              <span className="ml-auto hidden rounded-md border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-sec-dim sm:inline">Esc</span>
              <button type="button" onClick={() => setEntraOpen(false)} aria-label="Close Identity Vault" className="inline-flex items-center gap-1.5 rounded-lg border border-sd-line bg-sd-surface2 px-2.5 py-1.5 text-[11px] font-semibold text-sd-sec transition hover:border-sd-cobalt hover:text-sd-ink"><X className="h-4 w-4" aria-hidden /> Close</button>
            </div>
            <div className="vault-shell min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5">
              {selected ? (
                <EntraInvestigationPanel alert={selected}
                  allAlerts={alerts}
                  onPivot={(v) => { pivot(v); setEntraOpen(false) }}
                  onOpenAlert={(id) => { openPeer(id); setEntraOpen(false) }}
                  onSendToProofBoard={(item) => {
                    setProofBoardsByAlert((prev) => {
                      const cur = prev[selected.id] ?? []
                      const idx = cur.findIndex((x) => x.id === item.id)
                      const next = idx >= 0 ? cur.map((x, i) => i === idx ? { ...x, column: item.column } : x) : [...cur, item]
                      return { ...prev, [selected.id]: next }
                    })
                    pushNotif('info', 'Pinned to Proof Board', `${item.column.toUpperCase()}: ${item.claim.slice(0, 64)}`)
                  }}
                  onSaveNote={(text) => {
                    void act({ type: 'note', alertId: selected.id, text }).then(() => {
                      pushNotif('info', 'Identity Vault summary saved', `Logged to ${selected.id} Notes.`)
                    })
                  }}
                  guided={guided}
                />
              ) : (
                <EmptyState title="Pick an alert first" hint="Select any alert in the queue, then press Identity Vault." />
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
