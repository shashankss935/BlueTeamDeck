'use client'

// ============================================================
// SOC Simulator — Vulnerability Management v2
// Tenable/Qualys-grade lifecycle: asset inventory, zone scans,
// CVSS 3.1 + EPSS/KEV threat context, SLA tracking, remediation
// workflow with verification re-scans, risk acceptance & FP.
// ============================================================

import { Fragment, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import type { VmFindingWire, VmFindingDetail } from '@/lib/soc/store'
import type { VmStatus } from '@/lib/soc/vuln-mgmt'
import { Panel, KpiCard, EmptyState } from './bits'
import { DataTable, type DtColumn, type DtFacet } from './data-table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts'
import {
  Bug, Flame, Timer, ShieldCheck, Info, Gauge, Radar, ScanLine, Server, Monitor,
  ChevronDown, ChevronRight, Download, ExternalLink, AlertTriangle, CheckCircle2,
  Clock, Lock, Wrench, FileQuestion, History, Activity, Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type {  VulnBriefData  } from '@/lib/soc/ai-task-types'

type Tab = 'overview' | 'findings' | 'assets' | 'scans'

const SEV_COLORS: Record<string, string> = {
  Critical: 'var(--sev-critical)', High: 'var(--sev-high)', Medium: 'var(--sev-medium)', Low: 'var(--sev-low)', Info: 'var(--chart-tick)',
}

function sevClass(s: string): string {
  switch (s) {
    case 'Critical': return 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit border-sd-sevcrit-btn-soft/30'
    case 'High': return 'bg-sd-orange-btn/15 text-sd-orange-btn border-sd-orange-btn/30'
    case 'Medium': return 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh border-sd-sevhigh-btn-yellow/30'
    case 'Low': return 'bg-sd-mint/15 text-sd-mint border-sd-mint/30'
    default: return 'bg-sd-sec-mid/15 text-sd-sec border-sd-sec-mid/30'
  }
}

function statusClass(s: string): string {
  switch (s) {
    case 'Open': return 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit'
    case 'Assigned': return 'bg-sd-mint/15 text-sd-mint'
    case 'Remediating': return 'bg-sd-sevhigh-btn-yellow/15 text-sd-sevhigh'
    case 'Fix-Pending-Verification': return 'bg-sd-cobalt/15 text-sd-cobalt-mid'
    case 'Fixed': return 'bg-sd-mint/15 text-sd-mint'
    case 'Risk-Accepted': return 'bg-sd-sec-mid/15 text-sd-sec'
    case 'Reopened': return 'bg-sd-sevcrit-btn/15 text-sd-sevcrit'
    case 'False-Positive': return 'bg-sd-sec-mid/15 text-sd-sec-mid'
    default: return 'bg-sd-sec-mid/15 text-sd-sec'
  }
}

/** v254: one label/value pair inside the inspection drawer. */
function DrawerField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-sd-sec-dim">{label}</div>
      <div className={cn('break-words text-[10px] text-sd-sec-strong', mono && 'font-mono tabular-nums')}>{value}</div>
    </div>
  )
}

function vprTone(v: number): string {
  if (v >= 700) return 'text-sd-sevcrit'
  if (v >= 450) return 'text-sd-orange-btn'
  if (v >= 250) return 'text-sd-sevhigh'
  return 'text-sd-sec'
}

function isTerminal(s: VmStatus): boolean {
  return s === 'Fixed' || s === 'False-Positive'
}

function fmtDay(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}

function fmtDaysLeft(d: number): string {
  if (d < 0) return `${Math.abs(Math.round(d))}d overdue`
  return `${Math.round(d)}d left`
}

/* ============================================================
   Finding detail drawer — evidence + lifecycle workflow
   ============================================================ */

function FindingSheet({ finding, onClose }: { finding: VmFindingWire | null; onClose: () => void }) {
  const { act, vm, vmDetail, loadVulnDetail, setView } = useSoc(useShallow((s) => ({ act: s.act, vm: s.vm, vmDetail: s.vmDetail, loadVulnDetail: s.loadVulnDetail, setView: s.setView })))
  const [team, setTeam] = useState<string>('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [riskOpen, setRiskOpen] = useState(false)
  const [fpOpen, setFpOpen] = useState(false)
  const [riskJust, setRiskJust] = useState('')
  const [riskDays, setRiskDays] = useState('90')
  const [riskBy, setRiskBy] = useState('')
  const [fpJust, setFpJust] = useState('')

  const id = finding?.id ?? ''
  const detail: VmFindingDetail | undefined = vmDetail[id]
  const recommended = detail?.recommendedTeam ?? finding?.ownerTeam ?? ''

  useEffect(() => {
    if (finding?.id) void loadVulnDetail(finding.id)
  }, [finding?.id, loadVulnDetail])

  // reload the detail whenever the lifecycle status changes (e.g. verification scan lands)
  useEffect(() => {
    if (finding?.status) void loadVulnDetail(finding.id)
  }, [finding?.status])

  async function run(action: Record<string, unknown>) {
    if (busy || !finding) return
    setBusy(true)
    await act(action)
    await loadVulnDetail(finding.id)
    setBusy(false)
  }

  if (!finding) return null

  const f = finding
  const d = detail
  const transitions = d?.transitions ?? []
  const teamOptions = [recommended, ...(vm?.teams ?? []).filter((t) => t !== recommended)]
  const overdue = f.dueInDays < 0 && !isTerminal(f.status) && f.status !== 'Risk-Accepted'
  const slaPct = Math.min(100, Math.round((f.ageDays / f.slaDays) * 100))
  const canAssign = !isTerminal(f.status) && f.status !== 'Fix-Pending-Verification'
  const canRemediate = transitions.includes('Remediating')
  const canVerify = f.status === 'Remediating'
  const canRisk = transitions.includes('Risk-Accepted')
  const canFp = transitions.includes('False-Positive')

  return (
    <Sheet open={!!finding} onOpenChange={(o) => { if (!o) onClose() }}>
      <SheetContent side="right" className="w-full overflow-y-auto border-sd-line bg-sd-base p-0 sm:max-w-2xl">
        <SheetHeader className="border-b border-sd-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-bold text-sd-sec">{f.cve ?? f.checkId}</span>
            <span className="rounded bg-sd-line px-1.5 py-px font-mono text-[9px] text-sd-sec-mid">{f.id}</span>
            <Badge variant="outline" className={cn('border text-[9px] font-bold uppercase', sevClass(f.severity))}>
              {f.isPolicy ? 'Policy' : `CVSS ${f.cvss.toFixed(1)}`}
            </Badge>
            {f.epss != null ? (
              <span title="Exploit Prediction Scoring System — probability of exploitation in the next 30 days" className="rounded bg-sd-line px-1.5 py-px font-mono text-[9px] font-bold text-sd-cobalt-fixed-text">
                EPSS {f.epss}%{f.epssTrend === 'rising' ? ' ↑' : f.epssTrend === 'falling' ? ' ↓' : ''}
              </span>
            ) : null}
            {f.kev ? (
              <span data-soc-guide="vulns.kev" title="CISA Known Exploited Vulnerability — actively exploited in the wild" className="rounded bg-sd-sevcrit-btn-soft/20 px-1.5 py-px text-[9px] font-bold text-sd-sevcrit">KEV · exploited in the wild</span>
            ) : null}
            {f.exploitMaturity ? (
              <span className={cn('rounded px-1.5 py-px text-[9px] font-bold', f.exploitMaturity === 'Weaponized' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : 'bg-sd-line text-sd-sec')}>
                {f.exploitMaturity === 'Weaponized' ? '⚡ Weaponized' : f.exploitMaturity === 'POC' ? 'POC public' : 'no exploit'}
              </span>
            ) : null}
            <span className={cn('ml-auto rounded px-1.5 py-px text-[10px] font-bold', statusClass(f.status))}>{f.status}</span>
          </div>
          <SheetTitle className="text-left text-sm font-semibold leading-snug text-sd-ink">{f.title}</SheetTitle>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-sd-sec-mid">
            <span className="font-mono text-sd-sec">{f.hostname}</span>
            <span className="font-mono">{f.ip}</span>
            <span className="font-mono">{f.port}/{f.proto}</span>
            <span>{f.os}</span>
            <span className="rounded bg-sd-line px-1.5 py-px font-bold text-sd-sec">{f.tier}</span>
            {f.internetFacing ? <span className="rounded bg-sd-orange-btn/15 px-1.5 py-px font-bold text-sd-orange-ink">internet-facing</span> : <span className="text-sd-sec-dim">internal</span>}
            <span className="flex items-center gap-1 font-mono font-bold text-sd-sevhigh"><Gauge className="h-3 w-3" /> VPR {f.vpr}</span>
          </div>
        </SheetHeader>

        <div className="space-y-4 p-4">
          {/* description */}
          <p className="text-xs leading-relaxed text-sd-sec">{d?.description ?? 'Loading finding detail…'}</p>

          {/* threat context */}
          {f.campaign ? (
            <div className="rounded-lg border border-sd-sevcrit-btn-soft/25 bg-sd-sevcrit-btn-soft/5 p-3 text-[11px] leading-relaxed text-sd-sec-strong">
              <div className="mb-0.5 flex items-center gap-1.5 font-semibold text-sd-sevcrit"><Flame className="h-3.5 w-3.5" /> Active campaign linkage</div>
              Abused by <span className="font-semibold">{f.campaign}</span> — correlated indicators and TTPs live in Threat Intel.
              <Button size="sm" variant="link" className="ml-1 h-auto p-0 text-[11px] text-sd-sevhigh" onClick={() => { onClose(); setView('intel') }}>
                Open Threat Intel <ExternalLink className="ml-1 h-3 w-3" />
              </Button>
            </div>
          ) : null}

          {/* CVSS vector breakdown */}
          {f.vector ? (
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span data-soc-guide="vulns.cvss" className="text-[11px] font-semibold uppercase tracking-wider text-sd-sec">CVSS 3.1 vector</span>
                <span className="font-mono text-[10px] text-sd-sec-mid">{f.cvss.toFixed(1)} · {f.severity}</span>
              </div>
              <div className="mb-2 font-mono text-[10px] text-sd-sevhigh/90">{f.vector}</div>
              <div className="flex flex-wrap gap-1">
                {(d?.vectorChips ?? []).map((chip) => (
                  <span key={chip.code} title={chip.label} className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-px font-mono text-[9px] text-sd-sec hover:border-sd-sevhigh-btn/40 hover:text-sd-sevhigh">
                    {chip.code}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[9px] text-sd-sec-dim">Hover a metric for what it means. Score computed by the platform&apos;s CVSS 3.1 engine (impact × exploitability).</p>
            </div>
          ) : (
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3 text-[10px] text-sd-sec-mid">
              <span className="font-semibold text-sd-sec">Configuration / policy plugin</span> — scanner-assigned severity {f.severity} ({f.cvss.toFixed(1)}), no CVE. Hardening baseline finding.
            </div>
          )}

          {/* SLA */}
          <div className={cn('rounded-lg border p-3', overdue ? 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5' : 'border-sd-line bg-sd-surface/40')}>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-sd-sec">Remediation SLA · {f.severity} = {f.slaDays}d</span>
              <span className={cn('font-mono font-bold', overdue ? 'text-sd-sevcrit' : 'text-sd-sec-strong')}>
                {isTerminal(f.status) ? 'closed' : f.status === 'Risk-Accepted' ? 'parked (risk accepted)' : fmtDaysLeft(f.dueInDays)}
              </span>
            </div>
            <Progress className="mt-2 h-1.5 bg-sd-line" value={f.status === 'Risk-Accepted' ? 100 : slaPct} />
            <div className="mt-1 flex justify-between font-mono text-[9px] text-sd-sec-dim">
              <span>first seen {fmtDay(f.firstSeen)} ({f.ageDays.toFixed(0)}d ago)</span>
              {f.resolvedAt ? <span>resolved {fmtDay(f.resolvedAt)}</span> : <span>last seen {fmtDay(f.lastSeen)}</span>}
            </div>
          </div>

          {/* plugin output */}
          <div className="rounded-lg border border-sd-line bg-sd-base/60">
            <div className="border-b border-sd-line px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Scanner plugin output</div>
            <pre className="overflow-x-auto p-3 font-mono text-[10px] leading-relaxed text-sd-sec-strong">
{d ? d.pluginOutput.join('\n') : 'fetching…'}
            </pre>
          </div>

          {/* remediation guidance */}
          {d ? (
            <div className="rounded-lg border border-sd-mint/20 bg-sd-mint/5 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-sd-mint-text">
                <Wrench className="h-3.5 w-3.5" /> Remediation ({d.solutionType})
              </div>
              <p className="text-[11px] leading-relaxed text-sd-sec-strong">{d.solution}</p>
              {d.references.length ? (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {d.references.map((r) => (
                    <a key={r} href={r} target="_blank" rel="noreferrer" className="font-mono text-[9px] text-sd-sevhigh/80 hover:text-sd-sevhigh">{r.replace(/^https?:\/\//, '').slice(0, 48)} ↗</a>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* lifecycle state banners */}
          {f.status === 'Fixed' ? (
            <div className="flex items-start gap-2 rounded-lg border border-sd-mint/30 bg-sd-mint/10 p-3 text-[11px] text-sd-mint-deep dark:text-sd-mint-text">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint" />
              <span><span className="font-semibold">Closed as Fixed — verified by re-scan{f.verifiedAt ? ` on ${fmtDay(f.verifiedAt)}` : ''}.</span> The plugin no longer detects the vulnerable version. This is the only path to &quot;Fixed&quot;.</span>
            </div>
          ) : null}
          {f.status === 'Fix-Pending-Verification' ? (
            <div className="flex items-start gap-2 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/10 p-3 text-[11px] text-sd-cobalt-text">
              <ScanLine className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-sd-cobalt-mid" />
              <span><span className="font-semibold">Verification scan in flight.</span> The fix is claimed but unproven — the scanner decides whether this closes as Fixed or reopens.</span>
            </div>
          ) : null}
          {f.status === 'Risk-Accepted' && d?.risk ? (
            <div className="rounded-lg border border-sd-line-soft bg-sd-surface/60 p-3 text-[11px] leading-relaxed text-sd-sec-strong">
              <div className="mb-1 font-semibold text-sd-ink-2"><Lock className="mr-1 inline h-3.5 w-3.5" />Risk accepted by {d.risk.by}</div>
              <p className="text-sd-sec">&ldquo;{d.risk.justification}&rdquo;</p>
              <div className="mt-1 font-mono text-[10px] text-sd-sec-mid">expires {fmtDay(d.risk.expiresAt)} — auto-reopens after that</div>
            </div>
          ) : null}
          {f.status === 'False-Positive' && d?.fp ? (
            <div className="rounded-lg border border-sd-line-soft bg-sd-surface/60 p-3 text-[11px] leading-relaxed text-sd-sec-strong">
              <div className="mb-1 font-semibold text-sd-ink-2"><FileQuestion className="mr-1 inline h-3.5 w-3.5" />False positive — evidence recorded</div>
              <p className="text-sd-sec">&ldquo;{d.fp}&rdquo;</p>
            </div>
          ) : null}
          {f.attempts > 0 && f.status !== 'Fixed' ? (
            <div className="flex items-start gap-2 rounded-lg border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/5 p-3 text-[11px] text-sd-sevcrit-btn dark:text-sd-sevcrit-soft">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sd-sevcrit" />
              <span>{f.attempts} prior verification attempt{f.attempts === 1 ? '' : 's'} failed — the &quot;fix&quot; did not take effect. Check whether the right component was patched and the service restarted.</span>
            </div>
          ) : null}

          {/* workflow actions */}
          <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Lifecycle workflow</div>
            <div className="flex flex-wrap items-center gap-2">
              {canAssign ? (
                <>
                  <Select value={team || recommended} onValueChange={setTeam} disabled={busy}>
                    <SelectTrigger className="h-8 w-[190px] border-sd-line-soft bg-sd-surface text-[11px]">
                      <SelectValue placeholder="Assign to…" />
                    </SelectTrigger>
                    <SelectContent className="border-sd-line-soft bg-sd-surface">
                      {teamOptions.map((t) => (
                        <SelectItem key={t} value={t} className="text-[11px]">{t}{t === recommended ? ' ✓' : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ type: 'vm-assign', findingId: f.id, team: team || recommended })}
                    className="h-8 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-mint/50 hover:text-sd-mint-text">
                    Assign {f.assignedTo ? '(reassign)' : ''}
                  </Button>
                </>
              ) : null}
              {canRemediate ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ type: 'vm-status', findingId: f.id, status: 'Remediating' })}
                  className="h-8 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-sevhigh-btn-yellow/50 hover:text-sd-sevhigh">
                  <Wrench className="mr-1 h-3 w-3" /> Start remediation
                </Button>
              ) : null}
              {canVerify ? (
                <Button size="sm" disabled={busy} onClick={() => void run({ type: 'vm-status', findingId: f.id, status: 'Fix-Pending-Verification' })}
                  className="h-8 bg-sd-cobalt text-[11px] font-bold text-sd-base hover:bg-sd-cobalt-deep">
                  <ScanLine className="mr-1 h-3 w-3" /> Submit fix for verification
                </Button>
              ) : null}
              {canRisk ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => { setRiskJust(''); setRiskOpen(true) }}
                  className="h-8 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-sec hover:text-sd-ink-2">
                  <Lock className="mr-1 h-3 w-3" /> Risk-accept…
                </Button>
              ) : null}
              {canFp ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => { setFpJust(''); setFpOpen(true) }}
                  className="h-8 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-sec hover:text-sd-ink-2">
                  <FileQuestion className="mr-1 h-3 w-3" /> False positive…
                </Button>
              ) : null}
              {f.status === 'Assigned' || f.status === 'Reopened' ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ type: 'vm-status', findingId: f.id, status: 'Open' })}
                  className="h-8 border-sd-line-soft bg-sd-surface text-[11px] text-sd-sec-mid hover:text-sd-sec-strong">
                  Unassign
                </Button>
              ) : null}
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-sd-sec-dim">
              Fixed can only be reached through a verification re-scan — the scanner decides, not the checkbox. Risk acceptances need a justification and expire automatically.
            </p>
          </div>

          {/* note */}
          {!isTerminal(f.status) ? (
            <div className="flex gap-2">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an investigation note to the activity log…"
                className="h-8 border-sd-line-soft bg-sd-surface text-[11px]" onKeyDown={(e) => { if (e.key === 'Enter' && note.trim()) { void run({ type: 'vm-note', findingId: f.id, text: note }); setNote('') } }} />
              <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={() => { void run({ type: 'vm-note', findingId: f.id, text: note }); setNote('') }}
                className="h-8 border-sd-line-soft bg-sd-surface text-[11px]">Add</Button>
            </div>
          ) : null}

          {/* activity log */}
          <div className="rounded-lg border border-sd-line bg-sd-surface/40">
            <div className="flex items-center gap-1.5 border-b border-sd-line px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
              <History className="h-3 w-3" /> Activity log
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto p-3">
              {d ? [...d.activity].reverse().map((a, i) => (
                <div key={i} className="flex gap-2 text-[11px]">
                  <span className="mt-0.5 shrink-0 font-mono text-[9px] text-sd-sec-dim">{fmtDay(a.at)}</span>
                  <span className={cn('shrink-0 font-semibold', a.by === 'you' ? 'text-sd-sevhigh' : a.by === 'automation' ? 'text-sd-mint-text' : 'text-sd-sec')}>{a.by}</span>
                  <span className="leading-relaxed text-sd-sec">{a.text}</span>
                </div>
              )) : <div className="text-[11px] text-sd-sec-dim">loading…</div>}
            </div>
          </div>
        </div>
      </SheetContent>

      {/* risk-accept dialog */}
      <Dialog open={riskOpen} onOpenChange={setRiskOpen}>
        <DialogContent className="border-sd-line bg-sd-base">
          <DialogHeader>
            <DialogTitle className="text-sm text-sd-ink">Accept risk — {f.cve ?? f.checkId} on {f.hostname}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-sd-sec-mid">
              Risk acceptance is a decision with a paper trail: what compensates for the exposure, who signs it, and when it expires. It reopens automatically — the debt stays visible.
            </p>
            <Textarea value={riskJust} onChange={(e) => setRiskJust(e.target.value)} rows={3}
              placeholder="Justification — what compensating controls make this acceptable? (25+ chars)"
              className="border-sd-line-soft bg-sd-surface text-[11px]" />
            <div className="flex gap-2">
              <Select value={riskDays} onValueChange={setRiskDays}>
                <SelectTrigger className="h-8 w-[150px] border-sd-line-soft bg-sd-surface text-[11px]"><SelectValue /></SelectTrigger>
                <SelectContent className="border-sd-line-soft bg-sd-surface">
                  {['30', '60', '90', '180'].map((v) => <SelectItem key={v} value={v} className="text-[11px]">{v}-day window</SelectItem>)}
                </SelectContent>
              </Select>
              <Input value={riskBy} onChange={(e) => setRiskBy(e.target.value)} placeholder="Approver (who signs)"
                className="h-8 flex-1 border-sd-line-soft bg-sd-surface text-[11px]" />
            </div>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setRiskOpen(false)} className="h-8 border-sd-line-soft bg-sd-surface text-[11px]">Cancel</Button>
            <Button size="sm" disabled={busy || riskJust.trim().length < 25}
              onClick={() => { setRiskOpen(false); void run({ type: 'vm-risk-accept', findingId: f.id, justification: riskJust, days: parseInt(riskDays, 10), approver: riskBy }) }}
              className="h-8 bg-sd-cobalt text-[11px] font-bold text-sd-base hover:bg-sd-cobalt-deep">Accept risk</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* false-positive dialog */}
      <Dialog open={fpOpen} onOpenChange={setFpOpen}>
        <DialogContent className="border-sd-line bg-sd-base">
          <DialogHeader>
            <DialogTitle className="text-sm text-sd-ink">Mark false positive — {f.cve ?? f.checkId} on {f.hostname}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-sd-sec-mid">
              What did you verify — the package version, not the banner? A compensating control? Evidence goes on the record; the plugin owner should hear about systematic FPs.
            </p>
            <Textarea value={fpJust} onChange={(e) => setFpJust(e.target.value)} rows={3}
              placeholder="Evidence this is a false positive… (25+ chars)"
              className="border-sd-line-soft bg-sd-surface text-[11px]" />
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setFpOpen(false)} className="h-8 border-sd-line-soft bg-sd-surface text-[11px]">Cancel</Button>
            <Button size="sm" disabled={busy || fpJust.trim().length < 25}
              onClick={() => { setFpOpen(false); void run({ type: 'vm-fp', findingId: f.id, justification: fpJust }) }}
              className="h-8 bg-sd-cobalt text-[11px] font-bold text-sd-base hover:bg-sd-cobalt-deep">Mark false positive</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  )
}

// ============================================================
// Overview tab
// ============================================================

function OverviewTab({ onOpenFinding }: { onOpenFinding: (id: string) => void }) {
  const { vm, act } = useSoc(useShallow((s) => ({ vm: s.vm, act: s.act })))
  // v41: AI executive brief — the VM lead's read of the queue, for the SOC lead
  const ai = useAiTask<VulnBriefData>('vuln-brief')
  if (!vm) return null
  const m = vm.metrics
  const donut = (['Critical', 'High', 'Medium', 'Low', 'Info'] as const).map((s) => ({ name: s, value: m.bySeverity[s] })).filter((x) => x.value > 0)
  const trend = m.trend
  const topAssets = m.topAssets.map((a) => ({ ...a, hostname: a.hostname.replace(' (2 400 endpoints)', '') }))
  const zoneScan = (zone: string): { at?: string; id?: string } => {
    const sc = vm.scans.filter((r) => r.status === 'completed' && r.type !== 'verification' && r.zone === zone).sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : -1))[0]
    return sc ? { at: sc.completedAt, id: sc.id } : {}
  }
  const kevOpenFindings = vm.findings.filter((f) => f.kev && !isTerminal(f.status)).sort((a, b) => b.vpr - a.vpr).slice(0, 5)

  return (
    <div className="space-y-4">
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Open findings" value={m.openCount} sub={`${m.total} discovered total`} icon={<Bug className="h-4 w-4" />} />
        <KpiCard label="Critical + High" value={m.bySeverity.Critical + m.bySeverity.High} sub="severity queue" tone="text-sd-orange-btn" icon={<AlertTriangle className="h-4 w-4" />} />
        <KpiCard label="KEV exploited" value={m.kevOpen} sub="patch today — attackers are already using these" tone="text-sd-sevcrit" icon={<Flame className="h-4 w-4" />} />
        <KpiCard label="SLA breached" value={m.slaBreached} sub="need escalation, not silence" tone="text-sd-orange-btn" icon={<Timer className="h-4 w-4" />} />
        <KpiCard label="MTTR (verified fixes)" value={m.mttrDays != null ? `${m.mttrDays}d` : '—'} sub={`${m.fixedVerified} fixes proven by re-scan`} tone="text-sd-mint" icon={<Clock className="h-4 w-4" />} />
        <KpiCard label="Scan coverage 7d" value={`${m.coveragePct}%`} sub={`${vm.assets.length} assets in scope`} tone={m.coveragePct >= 80 ? 'text-sd-mint' : 'text-sd-sevhigh'} icon={<Radar className="h-4 w-4" />} />
      </div>

      {/* v41: AI executive brief — what to patch first and why, board-ready */}
      {(!ai.data && !ai.busy && !ai.error) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sd-line bg-sd-surface/40 px-3.5 py-2.5">
          <span className="text-[11.5px] text-sd-sec"><span className="font-semibold text-sd-ink-2">Need the one-brief version?</span> The AI risk lead orders the patch queue and writes the board note from the live findings.</span>
          <AiButton busy={ai.busy} label="AI executive brief" onClick={() => void ai.run()} />
        </div>
      ) : (
        <AiPanel
          title="AI executive brief — vulnerability posture"
          busy={ai.busy}
          error={ai.error}
          onRetry={() => void ai.run()}
          onClose={() => ai.clear()}
          source={ai.source}
        >
          {ai.data ? (
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold leading-snug text-sd-ink">{ai.data.headline}</p>
              {ai.data.topRisks.length ? (
                <div className="space-y-1.5">
                  {ai.data.topRisks.map((r, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-px font-mono text-[10px] font-bold text-sd-sevcrit">{i + 1}.</span>
                      <p className="text-[12px] leading-snug"><span className="font-mono font-semibold text-sd-ink">{r.name}</span> <span className="text-sd-sec-mid">— {r.why}</span></p>
                    </div>
                  ))}
                </div>
              ) : null}
              {ai.data.patchOrder.length ? (
                <div className="rounded-lg border border-sd-line/70 bg-sd-base/50 px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Patch order</div>
                  <ul className="mt-1 space-y-0.5">
                    {ai.data.patchOrder.map((p, i) => <li key={i} className="font-mono text-[11px] text-sd-cobalt-pale/85">{i + 1}. {p}</li>)}
                  </ul>
                </div>
              ) : null}
              <p className="text-[11.5px] italic text-sd-sec-mid">Board note: {ai.data.boardNote}</p>
            </div>
          ) : null}
        </AiPanel>
      )}

      {/* teach banner */}
      <div className="flex items-start gap-2 rounded-lg border border-sd-mint/20 bg-sd-mint/5 p-3 text-[11px] leading-relaxed text-sd-sec">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sd-mint" />
        <div>
          <span className="font-semibold text-sd-mint-text">How to read this board:</span>{' '}
          <span className="text-sd-sevcrit">CVSS</span> measures the flaw&apos;s worst-case severity · <span className="text-sd-cobalt-fixed-text">EPSS</span> predicts the probability of exploitation · <span className="text-sd-sevcrit">KEV</span> confirms it is already exploited · <span className="text-sd-sevhigh">VPR</span> folds all three together with asset criticality, exposure and SLA pressure. Work the queue by VPR, prove every fix with a verification re-scan, and put risk acceptances on a clock — that is the whole discipline.
        </div>
      </div>

      {/* charts */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title={<span data-soc-guide="vulns.critical">Open findings by severity</span>}>
          <div className="flex h-44 items-center">
            <ResponsiveContainer width="55%" height="100%">
              <PieChart>
                <Pie data={donut} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={34} outerRadius={58} paddingAngle={2} stroke="none" rootTabIndex={-1}>
                  {donut.map((e) => <Cell key={e.name} fill={SEV_COLORS[e.name]} />)}
                </Pie>
                <RTooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-1.5 pr-1">
              {donut.map((e) => (
                <div key={e.name} className="flex items-center gap-2 text-[11px]">
                  <span className="h-2 w-2 rounded-sm" style={{ background: SEV_COLORS[e.name] }} />
                  <span className="text-sd-sec">{e.name}</span>
                  <span className="ml-auto font-mono font-bold text-sd-ink-2">{e.value}</span>
                </div>
              ))}
              <div className="mt-2 border-t border-sd-line pt-1.5 text-[10px] text-sd-sec-mid">
                <div className="flex justify-between"><span>risk-accepted (parked)</span><span className="font-mono">{m.riskAcceptedActive}</span></div>
                <div className="flex justify-between"><span>false positives (evidence)</span><span className="font-mono">{m.falsePositive}</span></div>
                <div className="flex justify-between"><span>reopened (debt returned)</span><span className="font-mono">{m.riskAcceptedExpired}</span></div>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Open exposures — 30 day trend">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="vmOpen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-sd-cobalt-deep)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-sd-cobalt-deep)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 9, fill: 'var(--chart-tick)' }} interval={4} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} />
                <YAxis tick={{ fontSize: 9, fill: 'var(--chart-tick)' }} tickLine={false} axisLine={false} />
                <RTooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 11 }} />
                <Area type="monotone" dataKey="open" stroke="var(--color-sd-cobalt-deep)" strokeWidth={1.5} fill="url(#vmOpen)" name="open" />
                <Area type="monotone" dataKey="critical" stroke="var(--sev-critical)" strokeWidth={1.5} fill="none" name="critical" />
                <Area type="monotone" dataKey="high" stroke="var(--sev-high)" strokeWidth={1.5} fill="none" name="high" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Top risky assets (Σ VPR)">
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topAssets} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fill: 'var(--chart-tick)' }} tickLine={false} axisLine={{ stroke: 'var(--chart-grid)' }} />
                <YAxis type="category" dataKey="hostname" width={104} tick={{ fontSize: 9, fill: 'var(--chart-tick-strong)' }} tickLine={false} axisLine={false} />
                <RTooltip contentStyle={{ background: 'var(--chart-tip-bg)', border: '1px solid var(--chart-tip-border)', color: 'var(--chart-tip-text)', borderRadius: 8, fontSize: 11 }} />
                <Bar dataKey="risk" fill="var(--color-sd-orange-btn)" radius={[0, 3, 3, 0]} barSize={13} name="Σ VPR" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* KEV hot list + zone coverage + scanners */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Exploited in the wild — work these first" className="lg:col-span-1">
          <div className="space-y-1.5">
            {kevOpenFindings.length ? kevOpenFindings.map((f) => (
              <button key={f.id} onClick={() => onOpenFinding(f.id)}
                className="flex w-full items-center gap-2 rounded-md border border-sd-sevcrit-btn-soft/20 bg-sd-sevcrit-btn-soft/5 px-2 py-1.5 text-left transition-colors hover:border-sd-sevcrit-btn-soft/40">
                <Flame className="h-3.5 w-3.5 shrink-0 text-sd-sevcrit" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-semibold text-sd-ink-2">{f.cve} · {f.hostname}</div>
                  <div className="truncate text-[9px] text-sd-sec-mid">{f.title}</div>
                </div>
                <span className={cn('font-mono text-[11px] font-bold', vprTone(f.vpr))}>{f.vpr}</span>
              </button>
            )) : <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="No open KEV findings" hint="Everything CISA-listed is remediated or parked." />}
          </div>
        </Panel>

        <Panel title="Zone coverage" right={<span className="text-[10px] text-sd-sec-dim">last completed zone scan</span>}>
          <div className="space-y-2">
            {vm.zones.map((z) => {
              const last = zoneScan(z.id)
              const assetCount = vm.assets.filter((a) => a.zone === z.id).length
              const stale = !last.at || Date.now() - new Date(last.at).getTime() > 7 * 86400000
              return (
                <div key={z.id} className="flex items-center gap-2 rounded-md border border-sd-line bg-sd-surface/40 px-2.5 py-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-sd-ink-2">
                      {z.name}
                      <span className="rounded bg-sd-line px-1 font-mono text-[9px] font-normal text-sd-sec-mid">{assetCount} assets</span>
                    </div>
                    <div className="truncate text-[9px] text-sd-sec-dim">{z.desc}</div>
                  </div>
                  <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold', stale ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : 'bg-sd-mint/15 text-sd-mint-text')}>
                    {last.at ? fmtDay(last.at) : 'never scanned'}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => void act({ type: 'vm-scan-start', zone: z.id, scanType: 'discovery' })}
                    className="h-6 border-sd-line-soft bg-sd-surface px-2 text-[10px] hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh">
                    <Radar className="mr-1 h-3 w-3" /> Scan
                  </Button>
                </div>
              )
            })}
          </div>
        </Panel>

        <Panel title="Scanner fleet">
          <div className="space-y-2">
            {vm.scanners.map((sc) => (
              <div key={sc.id} className="rounded-md border border-sd-line bg-sd-surface/40 px-2.5 py-2">
                <div className="flex items-center gap-2">
                  <Server className="h-3.5 w-3.5 shrink-0 text-sd-sec-mid" />
                  <span className="text-[11px] font-semibold text-sd-ink-2">{sc.name}</span>
                  <span className={cn('ml-auto rounded px-1.5 py-px text-[9px] font-bold', sc.status === 'healthy' ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-orange-btn/15 text-sd-orange-ink')}>
                    {sc.status === 'healthy' ? 'healthy' : 'degraded'}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-[9px] text-sd-sec-mid">
                  <span className="font-mono">{sc.version}</span>
                  <span>·</span>
                  <span>load {sc.load}%</span>
                </div>
                <Progress className="mt-1 h-1 bg-sd-line" value={sc.load} />
                <div className="mt-1 text-[9px] leading-relaxed text-sd-sec-dim">{sc.note}</div>
              </div>
            ))}
            <div className="rounded-md border border-sd-sevhigh-btn/20 bg-sd-sevhigh-btn/5 p-2 text-[10px] leading-relaxed text-sd-sec">
              <span className="font-semibold text-sd-sevhigh">Scan truth #1:</span> uncredentialed scans only see what the network shows. Local flaws (kernel, glibc, sudo) need credentialed scans — that is why scanner-03&apos;s blind spot matters.
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}

/* ============================================================
   Findings tab
   ============================================================ */

function FindingsTab({ onOpenFinding }: { onOpenFinding: (id: string) => void }) {
  const vm = useSoc((s) => s.vm)
  // v254: the three semantic selects stay (status / exposure / owner).
  // Search, severity + KEV facet chips, column sort and the inline
  // inspection drawer now live inside the DataTable primitive.
  const [status, setStatus] = useState('active')
  const [exposure, setExposure] = useState('all')
  const [team, setTeam] = useState('all')

  const rows = useMemo(() => {
    if (!vm) return []
    let arr = [...vm.findings]
    if (status === 'active') arr = arr.filter((f) => !isTerminal(f.status))
    else if (status !== 'all') arr = arr.filter((f) => f.status === status)
    if (exposure !== 'all') arr = arr.filter((f) => (exposure === 'internet' ? f.internetFacing : !f.internetFacing))
    if (team !== 'all') arr = arr.filter((f) => f.assignedTo === team || (!f.assignedTo && team === 'Unassigned'))
    return arr
  }, [vm, status, exposure, team])

  const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 }

  const columns: DtColumn<VmFindingWire>[] = [
    {
      key: 'finding', header: 'Finding', th: 'px-3',
      sort: (f) => f.cve ?? f.checkId,
      render: (f) => (
        <div className="max-w-[320px]">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] font-bold text-sd-sec-strong">{f.cve ?? f.checkId}</span>
            {f.credentialedOnly ? <span title="Local / credentialed check — invisible to uncredentialed scans" className="rounded bg-sd-mint/15 px-1 text-[8px] font-bold text-sd-mint-text">local</span> : null}
          </div>
          <div className="truncate text-[10px] text-sd-sec-mid">{f.title}</div>
        </div>
      ),
    },
    {
      key: 'asset', header: 'Asset',
      sort: (f) => f.hostname,
      render: (f) => (
        <div>
          <div className="text-[10px] font-medium text-sd-sec-strong">{f.hostname}</div>
          <div className="font-mono text-[9px] text-sd-sec-dim">{f.port}/{f.proto}{f.internetFacing ? ' · ext' : ''}</div>
        </div>
      ),
    },
    {
      key: 'severity', header: 'Sev',
      sort: (f) => SEV_RANK[f.severity] ?? 9,
      render: (f) => <Badge variant="outline" className={cn('border px-1.5 text-[9px] font-bold uppercase', sevClass(f.severity))}>{f.severity}</Badge>,
    },
    {
      key: 'cvss', header: 'CVSS', align: 'right',
      td: 'text-right font-mono text-[11px] font-bold text-sd-ink-2',
      sort: (f) => f.cvss,
      render: (f) => f.cvss.toFixed(1),
    },
    {
      key: 'epss', header: 'EPSS', align: 'right',
      td: 'text-right font-mono text-[11px] text-sd-cobalt-fixed-text',
      sort: (f) => f.epss ?? -1,
      render: (f) => (f.epss != null ? `${f.epss}%` : '—'),
    },
    {
      key: 'threat', header: 'Threat', align: 'center', td: 'text-center',
      render: (f) => (
        <div className="flex items-center justify-center gap-1">
          {f.kev ? <span title="CISA KEV — exploited in the wild"><Flame className="h-3.5 w-3.5 text-sd-sevcrit" /></span> : null}
          {f.campaign ? <span title={`Abused by ${f.campaign} — see Threat Intel`}><Zap className="h-3.5 w-3.5 text-sd-sevhigh" /></span> : null}
          {!f.kev && !f.campaign ? <span className="text-[9px] text-sd-sec-dim">—</span> : null}
        </div>
      ),
    },
    {
      key: 'status', header: 'Status',
      sort: (f) => f.status,
      render: (f) => (
        <div>
          <span className={cn('rounded px-1.5 py-px text-[9px] font-bold', statusClass(f.status))}>{f.status}</span>
          {f.assignedTo ? <div className="mt-0.5 truncate text-[9px] text-sd-sec-mid">{f.assignedTo}</div> : null}
        </div>
      ),
    },
    {
      key: 'sla', header: 'SLA', td: 'font-mono text-[10px]',
      sort: (f) => f.dueInDays,
      render: (f) => {
        if (isTerminal(f.status)) return <span className="text-[9px] text-sd-sec-dim">closed</span>
        if (f.status === 'Risk-Accepted') return <span className="text-[9px] text-sd-sec-mid">parked</span>
        const overdue = f.dueInDays < 0
        return (
          <span className={cn(overdue ? 'font-bold text-sd-sevcrit' : f.dueInDays < f.slaDays * 0.2 ? 'text-sd-orange-ink' : 'text-sd-sec-mid')}>
            {f.ageDays.toFixed(0)}/{f.slaDays}d{overdue ? ` · ${Math.abs(Math.round(f.dueInDays))}d over` : ''}
          </span>
        )
      },
    },
    {
      key: 'vpr', header: 'VPR', align: 'right',
      td: 'text-right font-mono text-[12px] font-bold',
      sort: (f) => f.vpr,
      render: (f) => <span className={vprTone(f.vpr)}>{f.vpr}</span>,
    },
  ]

  const facets: DtFacet<VmFindingWire>[] = [
    { key: 'severity', label: 'Severity', values: ['Critical', 'High', 'Medium', 'Low', 'Info'], get: (f) => f.severity },
    { key: 'threat', label: 'Exploited in the wild', values: ['KEV'], get: (f) => (f.kev ? 'KEV' : null) },
  ]

  /** v254: the inline inspection drawer — deep detail without leaving the screen */
  const inspectDrawer = (f: VmFindingWire) => (
    <div className="rounded-md border border-sd-line bg-sd-surface/60 p-3">
      <div className="grid gap-x-6 gap-y-2 text-[10px] sm:grid-cols-2 lg:grid-cols-3">
        <DrawerField label="CVSS vector" value={f.vector ?? '—'} mono />
        <DrawerField label="CWE" value={f.cwe ?? '—'} mono />
        <DrawerField label="EPSS" value={f.epss != null ? `${f.epss}%${f.epssTrend ? ` · ${f.epssTrend}` : ''}` : '—'} mono />
        <DrawerField label="Exploit maturity" value={f.exploitMaturity ?? '—'} />
        <DrawerField label="KEV since" value={f.kevSince ? fmtDay(f.kevSince) : '—'} />
        <DrawerField label="Campaign" value={f.campaign ?? '—'} />
        <DrawerField label="Family" value={`${f.family}${f.isPolicy ? ' · policy' : ''}`} />
        <DrawerField label="Asset" value={`${f.hostname} · ${f.ip}`} mono />
        <DrawerField label="OS / kind" value={`${f.os} · ${f.kind}`} />
        <DrawerField label="Zone / tier" value={`${f.zone} · ${f.tier}`} />
        <DrawerField label="Owner team" value={f.ownerTeam} />
        <DrawerField label="First / last seen" value={`${fmtDay(f.firstSeen)} → ${fmtDay(f.lastSeen)}`} mono />
        <DrawerField label="SLA clock" value={`${f.ageDays.toFixed(0)}/${f.slaDays}d · due in ${Math.round(f.dueInDays)}d`} mono />
        <DrawerField label="VPR" value={String(f.vpr)} mono />
      </div>
      <div className="mt-2 flex items-center gap-2 border-t border-sd-line/60 pt-2 text-[9px] text-sd-sec-dim">
        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
        Click the row (or focus it and press Enter) for the full evidence sheet, workflow and verification rescan.
      </div>
    </div>
  )

  if (!vm) return null

  return (
    <div className="space-y-3">
      {/* filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-8 w-[160px] border-sd-line-soft bg-sd-surface text-[11px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line-soft bg-sd-surface">
            <SelectItem value="active" className="text-[11px]">Active (not closed)</SelectItem>
            <SelectItem value="all" className="text-[11px]">All statuses</SelectItem>
            {['Open', 'Assigned', 'Remediating', 'Fix-Pending-Verification', 'Fixed', 'Risk-Accepted', 'Reopened', 'False-Positive'].map((s) => (
              <SelectItem key={s} value={s} className="text-[11px]">{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={exposure} onValueChange={setExposure}>
          <SelectTrigger className="h-8 w-[130px] border-sd-line-soft bg-sd-surface text-[11px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line-soft bg-sd-surface">
            <SelectItem value="all" className="text-[11px]">Any exposure</SelectItem>
            <SelectItem value="internet" className="text-[11px]">Internet-facing</SelectItem>
            <SelectItem value="internal" className="text-[11px]">Internal only</SelectItem>
          </SelectContent>
        </Select>
        <Select value={team} onValueChange={setTeam}>
          <SelectTrigger className="h-8 w-[150px] border-sd-line-soft bg-sd-surface text-[11px]"><SelectValue /></SelectTrigger>
          <SelectContent className="border-sd-line-soft bg-sd-surface">
            <SelectItem value="all" className="text-[11px]">Any owner</SelectItem>
            <SelectItem value="Unassigned" className="text-[11px]">Unassigned</SelectItem>
            {vm.teams.map((t) => <SelectItem key={t} value={t} className="text-[11px]">{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <a href="/api/soc/vuln/export" download className="ml-auto">
          <Button size="sm" variant="outline" className="h-8 border-sd-line-soft bg-sd-surface text-[11px] hover:border-sd-mint/50 hover:text-sd-mint-text">
            <Download className="mr-1 h-3 w-3" /> Export CSV
          </Button>
        </a>
      </div>

      {/* v254: the unified DataTable — sticky header, deferred search,
          severity + KEV facet chips with live counts, click-to-sort
          columns, expandable inspection drawers, 44px touch rows */}
      <DataTable
        rows={rows}
        pageSize={40}
        columns={columns}
        facets={facets}
        getRowId={(f) => f.id}
        ariaLabel="Vulnerability findings"
        search={{ placeholder: 'Search CVE, title, asset, family…', text: (f) => `${f.cve ?? ''} ${f.title} ${f.hostname} ${f.family} ${f.id}` }}
        baseSort={(a, b) => b.vpr - a.vpr}
        defaultSort={{ key: 'vpr', dir: 'desc' }}
        expanded={inspectDrawer}
        onRowClick={(f) => onOpenFinding(f.id)}
        rowTone={(f) => (f.dueInDays < 0 && !isTerminal(f.status) && f.status !== 'Risk-Accepted' ? 'bg-sd-sevcrit-btn-soft/5' : '')}
        emptyIcon={<Bug className="h-8 w-8" />}
        emptyTitle="No findings match these filters"
        emptyHint="Loosen the severity/status filters, or run a zone scan — dormant findings only surface when a scan looks."
        footer={(shown) => (
          <div className="text-[10px] text-sd-sec-dim">
            {shown} of {vm.findings.length} findings · SLA policy: Critical 7d · High 30d · Medium 90d · Low 180d · Info 365d · click a row for evidence and workflow
          </div>
        )}
      />
    </div>
  )
}

/* ============================================================
   Assets tab
   ============================================================ */

function AssetsTab({ onOpenFinding }: { onOpenFinding: (id: string) => void }) {
  const { vm, act } = useSoc(useShallow((s) => ({ vm: s.vm, act: s.act })))
  const [expanded, setExpanded] = useState<string | null>(null)

  if (!vm) return null
  const assets = [...vm.assets].sort((a, b) => {
    const ra = vm.findings.filter((f) => f.assetId === a.id && !isTerminal(f.status)).reduce((s, f) => s + f.vpr, 0)
    const rb = vm.findings.filter((f) => f.assetId === b.id && !isTerminal(f.status)).reduce((s, f) => s + f.vpr, 0)
    return rb - ra
  })

  return (
    <div className="overflow-hidden rounded-lg border border-sd-line">
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-sd-base text-[10px] uppercase tracking-wider text-sd-sec-mid">
            <tr className="border-b border-sd-line">
              <th className="w-6 px-2 py-2" />
              <th className="px-3 py-2 font-semibold">Asset</th>
              <th className="px-2 py-2 font-semibold">OS / role</th>
              <th className="px-2 py-2 font-semibold">Tier</th>
              <th className="px-2 py-2 font-semibold">Owner</th>
              <th className="px-2 py-2 font-semibold">Findings</th>
              <th className="px-2 py-2 text-right font-semibold">Σ VPR</th>
              <th className="px-2 py-2 font-semibold">Scan access</th>
              <th className="px-2 py-2 font-semibold">Last seen</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {assets.map((a) => {
              const openF = vm.findings.filter((f) => f.assetId === a.id && !isTerminal(f.status))
              const risk = openF.reduce((s, f) => s + f.vpr, 0)
              const bySev: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
              for (const f of openF) bySev[f.severity]++
              const isOpen = expanded === a.id
              return (
                <Fragment key={a.id}>
                  <tr className={cn('border-b border-sd-line/60 transition-colors hover:bg-sd-line/40', isOpen && 'bg-sd-line/30')}>
                    <td className="px-2 py-1.5">
                      <button onClick={() => setExpanded(isOpen ? null : a.id)} className="text-sd-sec-mid hover:text-sd-sevhigh" aria-label={isOpen ? 'collapse' : 'expand'}>
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sd-ink-2">
                        {a.osFamily === 'windows' ? <Monitor className="h-3 w-3 text-sd-sec-mid" /> : a.osFamily === 'appliance' ? <ShieldCheck className="h-3 w-3 text-sd-sec-mid" /> : <Server className="h-3 w-3 text-sd-sec-mid" />}
                        {a.hostname}
                      </div>
                      <div className="font-mono text-[9px] text-sd-sec-dim">{a.ip} · {a.internetFacing ? 'external' : 'internal'}</div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="text-[10px] text-sd-sec-strong">{a.kind}</div>
                      <div className="text-[9px] text-sd-sec-dim">{a.os}</div>
                    </td>
                    <td className="px-2 py-1.5">
                      <span className={cn('rounded px-1.5 py-px text-[9px] font-bold',
                        a.tier === 'Tier-0' ? 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit' : a.tier === 'Tier-1' ? 'bg-sd-orange-btn/15 text-sd-orange-ink' : 'bg-sd-line text-sd-sec')}>
                        {a.tier}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-[10px] text-sd-sec">{a.ownerTeam}</td>
                    <td className="px-2 py-1.5">
                      <div className="flex gap-1">
                        {(['Critical', 'High', 'Medium', 'Low'] as const).map((s) => bySev[s] ? (
                          <span key={s} title={`${bySev[s]} ${s} open`} className="rounded px-1.5 py-px font-mono text-[9px] font-bold" style={{ background: `${SEV_COLORS[s]}22`, color: SEV_COLORS[s] }}>
                            {bySev[s]} {s[0]}
                          </span>
                        ) : null)}
                        {!openF.length ? <span className="text-[10px] text-sd-mint/70">clean</span> : null}
                      </div>
                    </td>
                    <td className={cn('px-2 py-1.5 text-right font-mono text-[12px] font-bold', vprTone(risk))}>{risk}</td>
                    <td className="px-2 py-1.5">
                      <span className={cn('rounded px-1.5 py-px text-[9px] font-bold',
                        a.credential === 'credentialed' || a.credential === 'agent' ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-orange-btn/15 text-sd-orange-ink')}>
                        {a.credential}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 font-mono text-[9px] text-sd-sec-mid">
                      {a.lastScanDaysAgo != null ? `${a.lastScanDaysAgo}d ago` : 'never'}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => void act({ type: 'vm-scan-start', zone: a.zone, scanType: 'credentialed' })}
                        className="h-6 border-sd-line-soft bg-sd-surface px-2 text-[10px] hover:border-sd-sevhigh-btn/50 hover:text-sd-sevhigh">
                        <Radar className="mr-1 h-3 w-3" /> Scan zone
                      </Button>
                    </td>
                  </tr>
                  {isOpen ? (
                    <tr className="border-b border-sd-line/60 bg-sd-base/40">
                      <td colSpan={10} className="px-4 py-2">
                        <div className="space-y-1">
                          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
                            {openF.length} open finding{openF.length === 1 ? '' : 's'} on {a.hostname} · zone {vm.zones.find((z) => z.id === a.zone)?.name}
                          </div>
                          {openF.sort((x, y) => y.vpr - x.vpr).map((f) => (
                            <button key={f.id} onClick={() => onOpenFinding(f.id)}
                              className="flex w-full items-center gap-2 rounded border border-sd-line bg-sd-surface/50 px-2 py-1 text-left hover:border-sd-sevhigh-btn/40">
                              <span className="w-16 shrink-0 font-mono text-[9px] font-bold text-sd-sec">{f.cve ?? f.checkId}</span>
                              <span className="min-w-0 flex-1 truncate text-[10px] text-sd-sec-strong">{f.title}</span>
                              <Badge variant="outline" className={cn('border px-1 text-[8px] font-bold uppercase', sevClass(f.severity))}>{f.severity}</Badge>
                              <span className={cn('rounded px-1.5 py-px text-[9px] font-bold', statusClass(f.status))}>{f.status}</span>
                              <span className={cn('w-10 shrink-0 text-right font-mono text-[10px] font-bold', vprTone(f.vpr))}>{f.vpr}</span>
                            </button>
                          ))}
                          {!openF.length ? <div className="text-[10px] text-sd-sec-dim">No open findings — but verify with a scan: dormant and credentialed-only checks may be invisible.</div> : null}
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ============================================================
   Scans tab
   ============================================================ */

function ScansTab({ nowMs }: { nowMs: number }) {
  const { vm, act } = useSoc(useShallow((s) => ({ vm: s.vm, act: s.act })))
  const [zone, setZone] = useState('external')
  const [scanType, setScanType] = useState<'discovery' | 'credentialed'>('discovery')
  const [busy, setBusy] = useState(false)

  if (!vm) return null
  const running = vm.scans.filter((r) => r.status === 'running')
  const history = vm.scans.filter((r) => r.status !== 'running')
  const targetCount = vm.assets.filter((a) => a.zone === zone).length
  const estSec = scanType === 'credentialed' ? Math.round((15000 + targetCount * 2600) / 1000) : Math.round((12000 + targetCount * 1400) / 1000)

  async function start() {
    if (busy) return
    setBusy(true)
    await act({ type: 'vm-scan-start', zone, scanType })
    setBusy(false)
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-3">
        {/* new scan */}
        <Panel title="Launch a scan" className="lg:col-span-1">
          <div className="space-y-3">
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Target zone</div>
              <Select value={zone} onValueChange={setZone}>
                <SelectTrigger className="h-8 border-sd-line-soft bg-sd-surface text-[11px]"><SelectValue /></SelectTrigger>
                <SelectContent className="border-sd-line-soft bg-sd-surface">
                  {vm.zones.map((z) => <SelectItem key={z.id} value={z.id} className="text-[11px]">{z.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="mt-1 text-[9px] text-sd-sec-dim">{targetCount} assets · {vm.zones.find((z) => z.id === zone)?.desc}</div>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Scan type</div>
              <div className="flex gap-0.5 rounded-md border border-sd-line bg-sd-surface p-0.5" role="group" aria-label="Scan type">
                <button onClick={() => setScanType('discovery')}
                  className={cn('flex-1 rounded px-2 py-1.5 text-[10px] font-bold uppercase transition-colors', scanType === 'discovery' ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink-2')}>
                  Discovery
                </button>
                <button onClick={() => setScanType('credentialed')}
                  className={cn('flex-1 rounded px-2 py-1.5 text-[10px] font-bold uppercase transition-colors', scanType === 'credentialed' ? 'bg-sd-cobalt text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink-2')}>
                  Credentialed
                </button>
              </div>
              <div className="mt-1 text-[9px] leading-relaxed text-sd-sec-dim">
                {scanType === 'credentialed'
                  ? 'Authenticated local checks — sees kernel/glibc/sudo flaws, slower per asset.'
                  : 'Uncredentialed network checks — faster, but blind to local-only vulnerabilities.'}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border border-sd-line bg-sd-surface/50 px-2.5 py-1.5 text-[10px]">
              <span className="text-sd-sec-mid">estimated duration</span>
              <span className="font-mono font-bold text-sd-ink-2">~{estSec}s</span>
            </div>
            <Button disabled={busy || running.length >= 2} onClick={() => void start()}
              className="w-full bg-sd-cobalt text-[11px] font-bold text-sd-base hover:bg-sd-cobalt-deep">
              <ScanLine className="mr-1.5 h-3.5 w-3.5" /> Start {scanType} scan
            </Button>
            <div className="text-[9px] leading-relaxed text-sd-sec-dim">
              Two concurrent scan slots (scanner-01, scanner-02). scanner-03 is degraded and out of rotation — endpoint coverage suffers until it is upgraded.
            </div>
          </div>
        </Panel>

        {/* running scans */}
        <Panel title={`Running scans (${running.length})`} className="lg:col-span-2">
          {running.length ? (
            <div className="space-y-3">
              {running.map((r) => {
                const pct = Math.max(0, Math.min(100, Math.round(((nowMs - new Date(r.startedAt).getTime()) / r.durationMs) * 100)))
                const zoneName = vm.zones.find((z) => z.id === r.zone)?.name ?? r.zone
                return (
                  <div key={r.id} className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/5 p-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-mono font-bold text-sd-cobalt-fixed-text">{r.id}</span>
                      <span className="font-semibold text-sd-ink-2">{zoneName}</span>
                      <span className="rounded bg-sd-line px-1.5 py-px text-[9px] font-bold uppercase text-sd-sec">{r.type}</span>
                      <span className="text-sd-sec-mid">{r.targetAssets.length} assets</span>
                      <span className="ml-auto flex items-center gap-1 font-mono text-[10px] text-sd-sec"><Activity className="h-3 w-3 animate-pulse text-sd-cobalt-mid" /> {pct}%</span>
                      {r.type !== 'verification' ? (
                        <Button size="sm" variant="outline" onClick={() => void act({ type: 'vm-scan-cancel', scanId: r.id })}
                          className="h-6 border-sd-line-soft bg-sd-surface px-2 text-[10px] text-sd-sec-mid hover:text-sd-sec-strong">Cancel</Button>
                      ) : null}
                    </div>
                    <Progress className="mt-2 h-1.5 bg-sd-line" value={pct} />
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState icon={<ScanLine className="h-8 w-8" />} title="No scans running" hint="Launch a discovery or credentialed scan — dormant findings only appear when a scan looks for them." />
          )}
        </Panel>
      </div>

      {/* history */}
      <Panel title="Scan history" right={<span className="text-[10px] text-sd-sec-dim">{history.length} runs</span>}>
        <div className="max-h-[40vh] overflow-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead className="sticky top-0 bg-sd-base text-[10px] uppercase tracking-wider text-sd-sec-mid">
              <tr className="border-b border-sd-line">
                <th className="px-3 py-2 font-semibold">Scan</th>
                <th className="px-2 py-2 font-semibold">Zone</th>
                <th className="px-2 py-2 font-semibold">Type</th>
                <th className="px-2 py-2 font-semibold">Started</th>
                <th className="px-2 py-2 text-right font-semibold">Duration</th>
                <th className="px-2 py-2 text-right font-semibold">Assets</th>
                <th className="px-2 py-2 text-right font-semibold">New findings</th>
                <th className="px-2 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id} className="border-b border-sd-line/60 hover:bg-sd-line/40">
                  <td className="px-3 py-1.5 font-mono text-[10px] font-bold text-sd-sec-strong">{r.id}</td>
                  <td className="px-2 py-1.5 text-[10px] text-sd-sec-strong">{vm.zones.find((z) => z.id === r.zone)?.name ?? r.zone}</td>
                  <td className="px-2 py-1.5"><span className="rounded bg-sd-line px-1.5 py-px text-[9px] font-bold uppercase text-sd-sec">{r.type}</span></td>
                  <td className="px-2 py-1.5 font-mono text-[10px] text-sd-sec-mid">{fmtDay(r.startedAt)} {new Date(r.startedAt).toISOString().slice(11, 16)}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-[10px] text-sd-sec">{(r.durationMs / 1000).toFixed(0)}s</td>
                  <td className="px-2 py-1.5 text-right font-mono text-[10px] text-sd-sec">{r.targetAssets.length}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-[10px] font-bold text-sd-sevhigh">{r.type === 'verification' ? (r.resolvedFindingIds.length ? 'fix verified' : 'fix rejected') : r.newFindingIds.length}</td>
                  <td className="px-2 py-1.5">
                    <span className={cn('rounded px-1.5 py-px text-[9px] font-bold',
                      r.status === 'completed' ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-line text-sd-sec-mid')}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

/* ============================================================
   Root view
   ============================================================ */

export function VulnsView() {
  const { vm, vmTick } = useSoc(useShallow((s) => ({ vm: s.vm, vmTick: s.vmTick })))
  const [tab, setTab] = useState<Tab>('overview')
  const [openId, setOpenId] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const running = vm?.scans.some((r) => r.status === 'running') ?? false

  // fast poll while scans advance (progress bars + completions).
  // v57: a hidden tab pauses the tick — the scan clock advances
  // server-side and the next visible poll catches up in one shot
  // instead of burning a request every 2.5 s in the background.
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void vmTick()
    }, 2500)
    return () => clearInterval(t)
  }, [running, vmTick])

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(t)
  }, [running])

  const finding = vm?.findings.find((f) => f.id === openId) ?? null
  const openFinding = (id: string) => setOpenId(id)

  const tabs: Array<{ id: Tab; label: string; icon: typeof Bug }> = [
    { id: 'overview', label: 'Overview', icon: Gauge },
    { id: 'findings', label: `Findings${vm ? ` (${vm.metrics.openCount})` : ''}`, icon: Bug },
    { id: 'assets', label: `Assets${vm ? ` (${vm.assets.length})` : ''}`, icon: Server },
    { id: 'scans', label: 'Scans', icon: ScanLine },
  ]

  if (!vm) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-sd-sec-mid">
        <Radar className="mr-2 h-4 w-4 animate-pulse text-sd-sevhigh" /> Loading vulnerability management…
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-sd-ink">Vulnerability Management</h1>
          <p className="text-xs text-sd-sec-mid">
            Asset-based scanning · CVSS 3.1 + EPSS + KEV prioritization · SLA-driven remediation lifecycle with verification re-scans
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-sd-line bg-sd-surface2 p-0.5" role="group" aria-label="VM sections">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-label={t.label} title={t.label}
              className={cn(
                'flex min-h-[34px] items-center gap-1.5 rounded px-2.5 text-[11px] font-bold uppercase tracking-wide transition-colors',
                tab === t.id ? 'bg-sd-cobalt-btn text-sd-on-cobalt' : 'text-sd-sec-mid hover:text-sd-ink',
              )}>
              <t.icon className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {running ? (
        <div className="flex items-center gap-2 rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/5 px-3 py-1.5 text-[11px] text-sd-cobalt-text">
          <ScanLine className="h-3.5 w-3.5 animate-pulse" />
          Scan in progress — live results land in the queue when the scan completes. Watch the Scans tab.
        </div>
      ) : null}

      {tab === 'overview' ? <OverviewTab onOpenFinding={openFinding} /> : null}
      {tab === 'findings' ? <FindingsTab onOpenFinding={openFinding} /> : null}
      {tab === 'assets' ? <AssetsTab onOpenFinding={openFinding} /> : null}
      {tab === 'scans' ? <ScansTab nowMs={nowMs} /> : null}

      <FindingSheet finding={finding} onClose={() => setOpenId(null)} />
    </div>
  )
}
