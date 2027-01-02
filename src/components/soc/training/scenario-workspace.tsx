'use client'

// ============================================================
// CyberRange SOC — Training scenario workspace (v13)
// Alert evidence tabs (reused from triage) + the graded decision
// script + completion report. Correct answers live server-side;
// this UI only renders DTOs.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsTrigger } from '@/components/ui/tabs'
import {
  LogsTab, TimelineTab, EmailTab, IdentityTab, EndpointTab, NetworkTab, CloudTab,
  IntelTab, MitreTab, EntitiesTab, HuntTab, AiAnalystTab, DetectionTab, Cell, EvidenceTabStrip,
  CorpContextTab,
} from '../triage-tabs'
import { SeverityBadge } from '../bits'
import type { PlatformAlert } from '@/lib/soc/store'
import type { AlertEntity } from '@/lib/soc/shared/ids'
import type {
  AnalystLevel, DecisionDTO, ScenarioReport, ScenarioInstance, ScenarioQueueItem,
} from '@/lib/soc/training/types'
import { difficultySpec, lengthSpec, modeSpec, skillName } from '@/lib/soc/training/types'
import { cn } from '@/lib/utils'
import {
  GraduationCap, Lightbulb, CheckCircle2, XCircle, AlertTriangle, ChevronUp, ChevronDown,
  Send, Flag, ArrowLeft, Trophy, Target, BookMarked, Sparkles, TrendingUp,
  BookOpen, Users, Crosshair, Lock, ShieldAlert, Gauge, Timer,
} from 'lucide-react'

/* ---------------- per-level tone + briefing ---------------- */

const LEVEL_TONE: Record<AnalystLevel, { chip: string; icon: string; border: string }> = {
  L1: { chip: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text', icon: 'text-sd-mint', border: 'border-sd-mint/30' },
  L2: { chip: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh', icon: 'text-sd-sevhigh', border: 'border-sd-sevhigh-btn/30' },
  L3: { chip: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text', icon: 'text-sd-cobalt-mid', border: 'border-sd-cobalt/30' },
}

const LEVEL_MISSION: Record<AnalystLevel, { icon: typeof BookOpen; title: string; blurb: string }> = {
  L1: {
    icon: BookOpen,
    title: 'L1 triage mission — classify with evidence',
    blurb: 'First line of defense: verify what fired on the raw log, disposition True Positive / False Positive / Benign True Positive, contain proportionately and escalate with context.',
  },
  L2: {
    icon: Users,
    title: 'L2 investigation mission — correlate, timeline, scope',
    blurb: 'Investigator tier: find related activity in the queue, pivot on the strongest entity, rebuild the attack timeline, scope every affected asset and recommend proportionate containment.',
  },
  L3: {
    icon: Crosshair,
    title: 'L3 hunt mission — hypothesize, query, validate, tune',
    blurb: 'Senior tier: state a testable hypothesis, run the staged queries across telemetry, separate attack rows from baseline noise, validate the detection rule and tune it without losing coverage.',
  },
}

/** Level-specific information panel — each tier sees a different working
 *  brief built from the live scenario data (not just different wording). */
function LevelBriefing({ sel, queue, alerts }: { sel: AnalystLevel; queue: ScenarioQueueItem[]; alerts: Record<string, PlatformAlert> }) {
  const primary = alerts[queue.find((q) => q.role === 'primary')?.alertId ?? '']
  if (!primary) return null
  const m = LEVEL_MISSION[sel]
  const Icon = m.icon
  return (
    <div className={cn('rounded-lg border bg-sd-surface/40 p-3', LEVEL_TONE[sel].border)}>
      <div className={cn('flex items-center gap-1.5 text-[11px] font-semibold', LEVEL_TONE[sel].chip.split(' ').pop())}>
        <Icon className={cn('h-3.5 w-3.5', LEVEL_TONE[sel].icon)} /> {m.title}
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-sd-sec">{m.blurb}</p>
      {sel === 'L1' && (primary.evidence?.checklist?.length ?? 0) > 0 ? (
        <div className="mt-2">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Verify on this alert before deciding</div>
          <ul className="mt-1 space-y-0.5">
            {primary.evidence!.checklist!.slice(0, 4).map((c, i) => (
              <li key={i} className="flex gap-1.5 text-[10px] leading-snug text-sd-sec"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint/60" />{c}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {sel === 'L1' ? <L1ArtifactChips primary={primary} /> : null}
      {sel === 'L2' ? <L2CorrelationBoard primary={primary} queue={queue} alerts={alerts} /> : null}
      {sel === 'L3' ? <L3HuntBench primary={primary} /> : null}
    </div>
  )
}

/** L1: the concrete artifacts sitting on THIS alert — the triage tier works
 *  from raw artifacts, so name them before any decision is graded. */
function L1ArtifactChips({ primary }: { primary: PlatformAlert }) {
  const hash = primary.rawLog.match(/[a-f0-9]{64}/)?.[0]
  const domain = primary.rawLog.match(/(?:hxxp:\/\/|https?:\/\/|qname="|ssl_cn:)([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i)?.[1]
  const chips = [
    primary.hostname ? `host ${primary.hostname}` : null,
    primary.username && !/^\d+ accounts/.test(primary.username) ? `user ${primary.username}` : null,
    primary.srcIP ? `src ${primary.srcIP}` : null,
    primary.dstIP && !primary.dstIP.startsWith('10.') && !primary.dstIP.startsWith('192.168.') ? `dst ${primary.dstIP}` : null,
    domain ? `domain ${domain}` : null,
    hash ? `sha256 ${hash.slice(0, 12)}…` : null,
  ].filter((x): x is string => Boolean(x))
  if (!chips.length) return null
  return (
    <div className="mt-2">
      <div className="text-[9px] font-bold uppercase tracking-wider text-sd-mint/70">Artifacts on this alert — cite these in your disposition</div>
      <div className="mt-1 flex flex-wrap gap-1">
        {chips.slice(0, 6).map((c) => (
          <span key={c} className="rounded border border-sd-mint/25 bg-sd-mint/5 px-1.5 py-0.5 font-mono text-[9px] text-sd-mint-text/90">{c}</span>
        ))}
      </div>
    </div>
  )
}

function L2CorrelationBoard({ primary, queue, alerts }: { primary: PlatformAlert; queue: ScenarioQueueItem[]; alerts: Record<string, PlatformAlert> }) {
  const pEnts = new Set((primary.entities ?? []).map((e) => e.value))
  const linked = queue
    .filter((q) => q.alertId !== primary.id && alerts[q.alertId] && q.role !== 'noise')
    .filter((q) => (alerts[q.alertId].entities ?? []).some((e) => pEnts.has(e.value)) || (q.role === 'chain' && alerts[q.alertId].chainId === primary.chainId))
  const sharedBy = (a: PlatformAlert) => (a.entities ?? []).filter((e) => pEnts.has(e.value)).map((e) => e.value).slice(0, 2).join(', ')
  const scope = new Set<string>()
  for (const q of queue.filter((x) => x.role !== 'noise')) {
    const a = alerts[q.alertId]
    if (!a) continue
    if (a.hostname && !/internal-scan/.test(a.hostname)) scope.add(a.hostname)
    if (a.username && !/\d+ accounts/.test(a.username)) scope.add(a.username)
    if (a.dstIP && !a.dstIP.startsWith('10.') && !a.dstIP.startsWith('192.168.')) scope.add(a.dstIP)
  }
  return (
    <div className="mt-2 space-y-2">
      <div>
        <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh-btn/80">Pivot candidates — entities on the primary alert</div>
        <div className="mt-1 flex flex-wrap gap-1">
          {(primary.entities ?? []).slice(0, 4).map((e) => (
            <span key={`${e.type}-${e.value}`} className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{e.type}: {e.value}</span>
          ))}
          {(primary.entities ?? []).length === 0 ? <span className="text-[10px] text-sd-sec-mid">no structured entities — work from the raw log</span> : null}
        </div>
      </div>
      <div>
        <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh-btn/80">Correlation board — activity linked to the primary</div>
        {linked.length ? (
          <div className="mt-1 flex flex-wrap gap-1">
            {linked.slice(0, 5).map((q) => (
              <span key={q.alertId} className="rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-1.5 py-0.5 font-mono text-[9px] text-sd-sevhigh-text/90">
                {q.role} · {alerts[q.alertId].type}{sharedBy(alerts[q.alertId]) ? ` · ${sharedBy(alerts[q.alertId])}` : ''}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-1 text-[10px] text-sd-sec-mid">No linked queue activity yet — check the Entities tab and pivot before concluding this is isolated.</p>
        )}
      </div>
      {scope.size ? (
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh-btn/80">Scope checklist ({scope.size}) — every asset the evidence touches</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {Array.from(scope).slice(0, 8).map((s) => (
              <span key={s} className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{s}</span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function L3HuntBench({ primary }: { primary: PlatformAlert }) {
  return (
    <div className="mt-2 space-y-1.5">
      <div className="text-[9px] font-bold uppercase tracking-wider text-sd-cobalt/80">Hunter bench</div>
      <div className="flex flex-wrap gap-1">
        <span className="rounded border border-sd-cobalt/25 bg-sd-cobalt/5 px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-text/90">technique {primary.mitreId} · {primary.mitreTactic}</span>
        <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{primary.huntQueries?.length ?? 0} staged queries in Hunt tab</span>
        {primary.detectionRule ? <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">rule under review: {primary.detectionRule} — bench in Detection tab</span> : null}
      </div>
      <p className="text-[10px] leading-relaxed text-sd-sec-mid">Senior reports carry caveats: state what the telemetry could NOT show and the residual risk you accept.</p>
    </div>
  )
}

/* ---------------- helpers ---------------- */

function ScenarioAlertSummary({ a, role }: { a: PlatformAlert; role: string }) {
  return (
    <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[9px] text-sd-sec-dim">{a.id}</span>
        <SeverityBadge s={a.severity} />
        <span className="rounded border border-sd-mint/30 bg-sd-mint/10 px-1 text-[9px] font-bold uppercase text-sd-mint-text">{role}</span>
        <span className="font-mono text-[9px] text-sd-sec-dim">{a.productVendor ? `${a.productVendor} · ` : ''}{a.source} · {a.type}</span>
      </div>
      <div className="mt-1 text-xs font-medium leading-snug text-sd-ink-2">{a.title}</div>
      <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-sd-sec-mid">{a.description}</p>
    </div>
  )
}

/* ---------------- decision input renderers ---------------- */

function OptionCard({ label, detail, selected, onClick, disabled, tone }: {
  label: string; detail?: string; selected: boolean; onClick: () => void; disabled?: boolean; tone?: string
}) {
  return (
    <button
      onClick={onClick} disabled={disabled}
      className={cn(
        'w-full rounded-md border p-2.5 text-left text-[11px] leading-snug transition-colors',
        selected
          ? tone ?? 'border-sd-mint/60 bg-sd-mint/10 text-sd-ink'
          : 'border-sd-line bg-sd-surface/60 text-sd-sec-strong hover:border-sd-sec-dim hover:bg-sd-surface',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <div className="font-medium">{label}</div>
      {detail ? <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">{detail}</div> : null}
    </button>
  )
}

function DecisionInput({ d, onSubmit, busy }: { d: DecisionDTO; onSubmit: (answer: unknown) => void; busy: boolean }) {
  // NOTE: parent remounts this component per decision (key={d.id}), so local
  // state naturally resets — no effect-based reset needed.
  const [single, setSingle] = useState<string>('')
  const [multi, setMulti] = useState<string[]>([])
  const [order, setOrder] = useState<string[]>(d.options?.map((o) => o.id) ?? [])
  const [text, setText] = useState('')
  // v76: calibrated classification — verdict + confidence band, submitted
  // together once both are chosen.
  const [verdict, setVerdict] = useState<string>('')
  const [confidence, setConfidence] = useState<number | null>(null)

  const isMulti = d.kind === 'evidence-select' || d.kind === 'scope-select' || d.kind === 'containment-select'
    || d.kind === 'related-select' || d.kind === 'findings' || d.kind === 'rule-review' || d.kind === 'detection-gap'

  if (d.kind === 'classify') {
    const tones: Record<string, string> = {
      'True Positive': 'border-sd-sevcrit/60 bg-sd-sevcrit-btn-soft/10',
      'False Positive': 'border-sd-sec-strong/50 bg-sd-sec-mid/10',
      'Benign True Positive': 'border-sd-mint/60 bg-sd-mint/10',
    }
    const options: Array<{ id: string; label: string; detail?: string }> = d.options?.length
      ? d.options.map((o) => ({ id: o.id, label: o.label, detail: o.detail }))
      : [
          { id: 'True Positive', label: 'True Positive — malicious activity' },
          { id: 'False Positive', label: 'False Positive — detection logic is wrong' },
          { id: 'Benign True Positive', label: 'Benign True Positive — real but authorized' },
        ]
    // v76 confidence-band path: pick the verdict, then state your confidence
    // in it — graded for calibration (honesty beats bravado).
    if (d.confidenceScale?.length) {
      const bandLabel = (v: number) => v >= 90 ? 'certain — defensible to an auditor' : v >= 75 ? 'high — strong evidence behind it' : v >= 60 ? 'moderate — leaning, gaps remain' : 'low — genuinely unsure'
      return (
        <div className="space-y-2">
          <div className="space-y-1.5">
            {options.map((o) => (
              <OptionCard key={o.id} label={o.label} detail={o.detail} selected={verdict === o.id} tone={tones[o.id]}
                onClick={() => setVerdict(o.id)} disabled={busy} />
            ))}
          </div>
          <div className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5">
            <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
              {verdict ? 'Confidence in that call — graded for calibration: honesty beats bravado' : 'Confidence — pick a verdict first'}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {d.confidenceScale.map((v) => (
                <button
                  key={v} disabled={!verdict || busy}
                  onClick={() => setConfidence(v)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                    confidence === v ? 'border-sd-cobalt-deep/60 bg-sd-cobalt-deep/15 text-sd-cobalt-pale' : 'border-sd-line bg-sd-surface text-sd-sec hover:border-sd-sec-dim',
                  )}
                  title={`${v}% — ${bandLabel(v)}`}
                >
                  {v}%
                </button>
              ))}
            </div>
            {confidence != null ? (
              <div className="mt-1.5 text-[10px] leading-snug text-sd-sec-mid">
                {confidence}% — {bandLabel(confidence)}. Confidence high on a wrong call costs points; honest hedging when the evidence is thin earns a little back.
              </div>
            ) : null}
          </div>
          <Button
            size="sm" disabled={!verdict || confidence == null || busy}
            onClick={() => onSubmit({ verdict, confidence })}
            className="h-8 w-full bg-sd-mint-btn text-xs font-bold text-sd-on-mint hover:bg-sd-mint"
          >
            <Send className="mr-1 h-3 w-3" /> Submit disposition{verdict ? ` · ${verdict.split(' ')[0]} ${verdict.split(' ')[1] ?? ''}` : ''}{confidence != null ? ` · ${confidence}%` : ''}
          </Button>
        </div>
      )
    }
    return (
      <div className="space-y-1.5">
        {options.map((o) => (
          <OptionCard key={o.id} label={o.label} detail={o.detail} selected={single === o.id} tone={tones[o.id]}
            onClick={() => { setSingle(o.id); onSubmit(o.id) }} disabled={busy} />
        ))}
      </div>
    )
  }

  if (d.kind === 'summary') {
    const ok = text.trim().length >= (d.minLength ?? 60)
    return (
      <div className="space-y-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder={d.placeholder ?? 'Write your conclusion…'} className="border-sd-line-soft bg-sd-surface text-xs" />
        <div className="flex items-center justify-between">
          <span className={cn('font-mono text-[10px]', ok ? 'text-sd-mint' : 'text-sd-sec-dim')}>{text.trim().length}/{d.minLength ?? 60} chars</span>
          <Button size="sm" disabled={!ok || busy} onClick={() => onSubmit(text.trim())} className="h-7 bg-sd-mint-btn text-xs text-sd-on-mint hover:bg-sd-mint">
            <Send className="mr-1 h-3 w-3" /> Submit report
          </Button>
        </div>
      </div>
    )
  }

  if (d.kind === 'timeline-order') {
    const items = d.options ?? []
    const move = (idx: number, dir: -1 | 1) => {
      const next = [...order]
      const j = idx + dir
      if (j < 0 || j >= next.length) return
      ;[next[idx], next[j]] = [next[j], next[idx]]
      setOrder(next)
    }
    const label = (id: string) => items.find((o) => o.id === id)?.label ?? id
    return (
      <div className="space-y-2">
        <div className="space-y-1">
          {order.map((id, idx) => (
            <div key={id} className="flex items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface/60 px-2 py-1.5">
              <span className="font-mono text-[10px] text-sd-mint">{idx + 1}.</span>
              <span className="flex-1 text-[11px] leading-snug text-sd-sec-strong">{label(id)}</span>
              <button onClick={() => move(idx, -1)} className="rounded p-0.5 text-sd-sec-mid hover:bg-sd-line hover:text-sd-ink-2" aria-label="Move earlier"><ChevronUp className="h-3.5 w-3.5" /></button>
              <button onClick={() => move(idx, 1)} className="rounded p-0.5 text-sd-sec-mid hover:bg-sd-line hover:text-sd-ink-2" aria-label="Move later"><ChevronDown className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
        <Button size="sm" disabled={busy} onClick={() => onSubmit(order)} className="h-7 w-full bg-sd-mint-btn text-xs text-sd-on-mint hover:bg-sd-mint">
          <Send className="mr-1 h-3 w-3" /> Submit timeline
        </Button>
      </div>
    )
  }

  if (isMulti) {
    const toggle = (id: string) => setMulti((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
    return (
      <div className="space-y-2">
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {d.options?.map((o) => (
            <OptionCard key={o.id} label={o.label} detail={o.detail} selected={multi.includes(o.id)} onClick={() => toggle(o.id)} disabled={busy}
              tone="border-sd-mint/60 bg-sd-mint/10 text-sd-ink" />
          ))}
        </div>
        <Button
          size="sm" disabled={multi.length < (d.minSelections ?? 1) || busy}
          onClick={() => onSubmit(multi)}
          className="h-7 w-full bg-sd-mint-btn text-xs text-sd-on-mint hover:bg-sd-mint"
        >
          <Send className="mr-1 h-3 w-3" /> Submit {multi.length} selection{multi.length === 1 ? '' : 's'}
        </Button>
      </div>
    )
  }

  // default: single choice
  return (
    <div className="space-y-1.5">
      {d.options?.map((o) => (
        <OptionCard key={o.id} label={o.label} detail={o.detail} selected={single === o.id}
          onClick={() => { setSingle(o.id); onSubmit(o.id) }} disabled={busy} />
      ))}
    </div>
  )
}

/* ---------------- feedback card ---------------- */

function FeedbackCard({ d }: { d: DecisionDTO }) {
  if (!d.feedback) return null
  const f = d.feedback
  const icon = f.verdict === 'correct'
    ? <CheckCircle2 className="h-4 w-4 text-sd-mint" />
    : f.verdict === 'partial'
      ? <AlertTriangle className="h-4 w-4 text-sd-sevhigh" />
      : <XCircle className="h-4 w-4 text-sd-sevcrit" />
  const tone = f.verdict === 'correct'
    ? 'border-sd-mint/30 bg-sd-mint/5'
    : f.verdict === 'partial'
      ? 'border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/5'
      : 'border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/5'
  return (
    <div className={cn('rounded-lg border p-3', tone)}>
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
        {icon}
        <span className="text-sd-ink-2">{f.headline}</span>
        <span className="ml-auto font-mono text-[10px] text-sd-sec-mid">+{d.earned ?? 0} / {d.points} pts</span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-sd-sec">{f.explanation}</p>
      {f.evidenceRefs.filter(Boolean).length ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {f.evidenceRefs.filter(Boolean).map((r, i) => (
            <span key={i} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{r}</span>
          ))}
        </div>
      ) : null}
      {f.missed.length ? (
        <div className="mt-1.5 rounded border border-sd-line bg-sd-surface/60 p-2">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh-btn-yellow/80">A complete answer also included</div>
          <ul className="mt-1 space-y-0.5">
            {f.missed.map((m, i) => <li key={i} className="text-[10px] leading-snug text-sd-sec">• {m}</li>)}
          </ul>
        </div>
      ) : null}
      {f.calibrationNote ? (
        <div className={cn(
          'mt-1.5 rounded border px-2 py-1.5 text-[10px] leading-snug',
          f.calibrationNote.startsWith('Calibrated')
            ? 'border-sd-mint/25 bg-sd-mint/5 text-sd-mint-text/90'
            : f.calibrationNote.startsWith('Overconfident')
              ? 'border-sd-sevcrit-btn-soft/25 bg-sd-sevcrit-btn-soft/5 text-sd-sevcrit-soft/90'
              : 'border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/5 text-sd-sevhigh-text/90',
        )}>
          <span className="font-bold uppercase tracking-wider">{f.calibrationNote.split(' — ')[0]}:</span> {f.calibrationNote.split(' — ').slice(1).join(' — ')}
        </div>
      ) : null}
      {f.skillNotes.length ? (
        <div className="mt-1.5 flex flex-wrap gap-x-3 text-[9px] text-sd-sec-dim">
          {f.skillNotes.map((s, i) => <span key={i}><span className="font-semibold text-sd-sec-mid">{skillName(s.skill)}:</span> {s.note}</span>)}
        </div>
      ) : null}
    </div>
  )
}

/* ---------------- report card ---------------- */

export function ReportCard({ report, onBack, onRetry, onOpenDetections, onFollow }: {
  report: ScenarioReport
  onBack: () => void
  onRetry: () => void
  onOpenDetections?: () => void
  onFollow: (sel: ScenarioReport['nextUp'][number]['selection']) => void
}) {
  const tone = report.pct >= 85 ? 'text-sd-mint' : report.pct >= 65 ? 'text-sd-mint' : report.pct >= 40 ? 'text-sd-sevhigh' : 'text-sd-sevcrit'
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-sd-line bg-sd-surface/50 p-4">
        <Trophy className={cn('h-8 w-8', tone)} />
        <div>
          <div className="text-lg font-bold text-sd-ink">{report.pct}% <span className="text-sm font-normal text-sd-sec-mid">· {report.title}</span></div>
          <div className="text-[11px] text-sd-sec-mid">{report.score}/{report.maxScore} points · {Math.round(report.durationSec / 60)} min · {report.selection.level} · {modeSpec(report.selection.mode).name} · {difficultySpec(report.selection.difficulty).name}{report.templateVersion ? <span className="ml-1 rounded bg-sd-line px-1 py-px font-mono text-[9px] text-sd-sec-mid" title="Template library version this run was graded against">tpl {report.templateVersion}</span> : null}{report.selection.crossLevel ? <span className="ml-1 rounded bg-sd-mint/15 px-1 py-px font-mono text-[9px] text-sd-mint/80" title="Cross-level replay of another tier's scenario">cross-level</span> : null}</div>
        </div>
        <Button size="sm" variant="outline" onClick={onBack} className="ml-auto border-sd-line-soft bg-sd-surface text-xs">
          <ArrowLeft className="mr-1 h-3 w-3" /> Learning Center
        </Button>
        <Button size="sm" variant="outline" onClick={onRetry} className="border-sd-line-soft bg-sd-surface text-xs">Retry same setup</Button>
      </div>

      {/* v48 R11: cross-level replays — re-run THIS scenario at another tier.
          Same evidence generator, same decision script family; the new level
          recompiles hints (L1 directive / L3 Socratic), noise mix and the
          difficulty spec, so the same incident teaches a different tier. */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Remap this scenario to</span>
        {(['L1', 'L2', 'L3'] as const).map((lv) => {
          const isSame = lv === report.selection.level
          const diff = lv === 'L3' ? 'advanced' : lv === 'L2' ? 'intermediate' : 'standard'
          return (
            <button
              key={lv}
              disabled={isSame}
              onClick={() => onFollow({
                level: lv,
                mode: report.selection.mode,
                categories: [],
                difficulty: diff,
                length: report.selection.length,
                skills: [],
                templateKey: report.scenarioKey,
                crossLevel: true,
              })}
              className={cn(
                'rounded-md border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors',
                isSame
                  ? 'cursor-not-allowed border-sd-line bg-sd-surface/60 text-sd-sec-dim'
                  : 'border-sd-line-soft bg-sd-surface text-sd-sec-strong hover:border-sd-mint/60 hover:text-sd-mint-text',
              )}
              title={isSame ? `Already graded at ${lv}` : `Re-run this scenario at ${lv} — same evidence family, ${lv} script`}
            >
              {lv}{isSame ? ' · current' : ''}
            </button>
          )
        })}
      </div>

      <p className={cn('rounded-lg border border-sd-line bg-sd-surface/40 p-3 text-xs leading-relaxed text-sd-sec-strong', 'border-l-2 border-l-sd-mint/60')}>{report.verdictLine}</p>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Target className="h-3 w-3" /> Skill breakdown</div>
          <div className="space-y-2">
            {Object.entries(report.skillScores).map(([k, v]) => {
              const pct = v && v.max ? Math.round((v.got / v.max) * 100) : 0
              return (
                <div key={k}>
                  <div className="flex justify-between text-[10px] text-sd-sec"><span>{skillName(k as never)}</span><span className="font-mono">{pct}%</span></div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-sd-line">
                    <div className={cn('h-full rounded', pct >= 80 ? 'bg-sd-mint' : pct >= 50 ? 'bg-sd-mint' : pct >= 30 ? 'bg-sd-sevhigh-btn-yellow' : 'bg-sd-sevcrit-btn-soft')} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <div className="space-y-3">
          {report.mistakes.length ? (
            <div className="rounded-lg border border-sd-sevcrit-btn-soft/20 bg-sd-sevcrit-btn-soft/5 p-3">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sevcrit/80">Decisions to review</div>
              <ul className="space-y-0.5">{report.mistakes.map((m, i) => <li key={i} className="text-[10px] leading-snug text-sd-sec">• {m}</li>)}</ul>
            </div>
          ) : null}
          {report.missedEvidence.length ? (
            <div className="rounded-lg border border-sd-sevhigh-btn-yellow/20 bg-sd-sevhigh-btn-yellow/5 p-3">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh-btn-yellow/80">Missed evidence</div>
              <ul className="space-y-0.5">{report.missedEvidence.map((m, i) => <li key={i} className="text-[10px] leading-snug text-sd-sec">• {m}</li>)}</ul>
            </div>
          ) : null}
          {report.correctEvidence.length ? (
            <div className="rounded-lg border border-sd-mint/20 bg-sd-mint/5 p-3">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint/80">Correctly identified</div>
              <div className="flex flex-wrap gap-1">{report.correctEvidence.map((m, i) => <span key={i} className="rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">{m}</span>)}</div>
            </div>
          ) : null}
        </div>
      </div>

      {/* v76: judgment calibration — how stated confidence sat against the
          outcomes. The teachable moment: right + honest confidence is the
          goal, not maximum confidence. */}
      {report.calibration ? (
        <div className={cn(
          'rounded-lg border p-3',
          report.calibration.overconfident > 0 ? 'border-sd-sevcrit-btn-soft/25 bg-sd-sevcrit-btn-soft/5'
            : report.calibration.underconfident > 0 ? 'border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/5'
            : 'border-sd-mint/25 bg-sd-mint/5',
        )}>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-sd-ink-2">
            <Gauge className="h-3.5 w-3.5 text-sd-cobalt-text" /> Judgment calibration
            <span className="ml-auto font-mono text-[10px] font-normal text-sd-sec-mid">
              {report.calibration.correctVerdicts}/{report.calibration.answered} correct · mean confidence {report.calibration.meanConfidence ?? '—'}%
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="font-mono text-sm font-bold text-sd-mint">{report.calibration.wellCalibrated}</div>
              <div className="text-[9px] uppercase tracking-wider text-sd-sec-mid">well calibrated</div>
              <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">confidence matched the evidence</div>
            </div>
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="font-mono text-sm font-bold text-sd-sevcrit">{report.calibration.overconfident}</div>
              <div className="text-[9px] uppercase tracking-wider text-sd-sec-mid">overconfident</div>
              <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">≥75% on a wrong or partial call</div>
            </div>
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="font-mono text-sm font-bold text-sd-sevhigh">{report.calibration.underconfident}</div>
              <div className="text-[9px] uppercase tracking-wider text-sd-sec-mid">underconfident</div>
              <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">right call, hedged below 75%</div>
            </div>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-sd-sec-mid">
            {report.calibration.overconfident > 0
              ? 'Confident-wrong calls are the expensive ones in a real SOC: they stop the investigation. Reserve ≥75% for evidence you have actually verified.'
              : report.calibration.underconfident > 0
                ? 'You are getting these right — trust verified evidence with the confidence it deserves. Chronic hedging buries real signal under "possible" language.'
                : 'Your confidence tracks your evidence. That is exactly what escalation notes, handovers and court-ready reports need.'}
          </p>
        </div>
      ) : null}

      {/* v76: decision pace — speed vs accuracy, the trade the report names */}
      {report.pace ? (
        <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-sd-ink-2">
            <Timer className="h-3.5 w-3.5 text-sd-cobalt-text" /> Pace
            <span className="ml-auto font-mono text-[10px] font-normal text-sd-sec-mid">
              ~{report.pace.medianSecPerDecision}s median per decision · {Math.round(report.pace.totalSec / 60)} min of work
            </span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] leading-snug text-sd-sec-mid">
            {report.pace.slowestKind ? <span>longest deliberation: <span className="font-mono text-sd-sec-strong">{report.pace.slowestKind}</span></span> : null}
            {report.pace.writtenMinLen ? <span>written report bar: <span className="font-mono text-sd-sec-strong">{report.pace.writtenMinLen}+ chars</span></span> : null}
            {report.pace.fastestWrong ? (
              <span className="text-sd-sevcrit/80">fastest wrong call: <span className="font-mono">{report.pace.fastestWrong}</span> under 60s — read the evidence tabs before deciding, not after</span>
            ) : (
              <span className="text-sd-mint-text/80">no snap wrong calls — your mistakes, if any, were deliberate ones</span>
            )}
          </div>
        </div>
      ) : null}

      {/* v48 R16: the detection-gap loop — the report NAMES what the current
          rule pack would miss, each with the covering rule card to open. */}
      {report.detectionGaps?.length ? (
        <div className="rounded-lg border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sd-sevhigh"><ShieldAlert className="h-3.5 w-3.5" /> Detection gap — what your current rules would miss</div>
            {onOpenDetections ? (
              <Button size="sm" variant="outline" onClick={onOpenDetections} className="h-7 border-sd-sevhigh-btn/40 bg-sd-surface px-2 text-[10px] text-sd-sevhigh hover:border-sd-sevhigh/60 hover:text-sd-sevhigh-text">
                Open IOA Detections
              </Button>
            ) : null}
          </div>
          <div className="space-y-1.5">
            {report.detectionGaps.map((g, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-[11px] leading-snug">
                <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase', g.covered ? 'bg-sd-mint/15 text-sd-mint' : 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit')}>
                  {g.covered ? 'covered' : 'gap'}
                </span>
                <span className="font-mono text-[9px] text-sd-sec-mid">{g.mitreId}</span>
                <span className="min-w-0 flex-1 truncate text-sd-sec-strong" title={g.title}>{g.title}</span>
                <span className="text-[10px] text-sd-sec-mid">{g.covered && g.ruleName ? `${g.ruleName} watches this family` : 'no behavioral rule — cover it or document the risk'}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-snug text-sd-sec-mid">A real attacker picks the gap, not the noise. Every `gap` row here is a detection-engineering ticket: write the rule, or write down why you accept the risk.</p>
        </div>
      ) : null}

      <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/5 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-sd-mint-text"><Sparkles className="h-3.5 w-3.5" /> Recommended next — targeted at your weakest skills</div>
        <div className="grid gap-2 sm:grid-cols-3">
          {report.nextUp.map((n, i) => (
            <button key={i} onClick={() => onFollow(n.selection)} className="rounded-md border border-sd-line bg-sd-surface/60 p-2.5 text-left transition-colors hover:border-sd-mint/50">
              <div className="text-[11px] font-semibold text-sd-ink-2">{n.label}</div>
              <div className="mt-0.5 text-[10px] leading-snug text-sd-sec-mid">{n.reason}</div>
              <div className="mt-1 font-mono text-[9px] text-sd-mint/70">{n.selection.level} · {modeSpec(n.selection.mode).name} · {difficultySpec(n.selection.difficulty).name}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------------- main workspace ---------------- */

const HINT_STORAGE_PREFIX = 'soc-training-hints-v1:'

function readStoredHints(instanceId: string): Record<string, string[]> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(`${HINT_STORAGE_PREFIX}${instanceId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, string[]> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) out[k] = v.filter((item): item is string => typeof item === 'string')
    }
    return out
  } catch {
    return {}
  }
}

function writeStoredHints(instanceId: string, hints: Record<string, string[]>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(`${HINT_STORAGE_PREFIX}${instanceId}`, JSON.stringify(hints))
  } catch {
    /* ignore quota / private mode */
  }
}

function clearStoredHints(instanceId: string) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(`${HINT_STORAGE_PREFIX}${instanceId}`)
  } catch {
    /* ignore */
  }
}

function inferEntityPivotKind(value: string, focus?: PlatformAlert): 'ip' | 'host' | 'user' | 'domain' | 'hash' {
  const match = focus?.entities?.find((e) => e.value === value)
  if (match) {
    if (match.type === 'ip') return 'ip'
    if (match.type === 'host' || match.type === 'container') return 'host'
    if (match.type === 'account' || match.type === 'mailbox' || match.type === 'cloud-account') return 'user'
    if (match.type === 'domain') return 'domain'
    if (match.type === 'file' && /^[a-f0-9]{32,64}$/i.test(value)) return 'hash'
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return 'ip'
  if (/^[a-f0-9]{32,64}$/i.test(value)) return 'hash'
  if (value.includes('@') || (focus?.username && value === focus.username)) return 'user'
  if (value.includes('.') && !/\s/.test(value)) return 'domain'
  return 'host'
}

export function ScenarioWorkspace({ instance, initialAlerts, onAbandon, onBack }: {
  instance: ScenarioInstance & { decisions: DecisionDTO[] }
  initialAlerts?: Record<string, PlatformAlert>
  onAbandon: () => void
  onBack: () => void | Promise<void>
}) {
  const [alerts, setAlerts] = useState<Record<string, PlatformAlert>>(() => initialAlerts ?? {})
  const [alertErrors, setAlertErrors] = useState<Record<string, string>>({})
  const loadingRef = useRef<Set<string>>(new Set())
  const alertsRef = useRef<Record<string, PlatformAlert>>(initialAlerts ?? {})
  const [focusId, setFocusId] = useState<string>(instance.primaryAlertId)
  const [busy, setBusy] = useState(false)
  const [hints, setHints] = useState<Record<string, string[]>>({})
  const [report, setReport] = useState<ScenarioReport | null>(null)
  const [decisions, setDecisions] = useState<DecisionDTO[]>(instance.decisions)
  const { refresh, setView, openEntityPivot } = useSoc(useShallow((s) => ({
    refresh: s.refresh,
    setView: s.setView,
    openEntityPivot: s.openEntityPivot,
  })))
  const sel = instance.selection
  const answered = decisions.filter((d) => d.answered)
  const current = decisions.find((d) => !d.answered)
  const totalPts = decisions.reduce((s, d) => s + d.points, 0)
  const earnedPts = answered.reduce((s, d) => s + (d.earned ?? 0), 0)
  const allAnswered = !current

  useEffect(() => {
    const t = window.setTimeout(() => {
      setHints(readStoredHints(instance.id))
    }, 0)
    return () => window.clearTimeout(t)
  }, [instance.id])

  useEffect(() => {
    alertsRef.current = alerts
  }, [alerts])

  const loadAlert = useCallback(async (id: string, force = false) => {
    if (!id) return
    if (!force && (alertsRef.current[id] || loadingRef.current.has(id))) return
    loadingRef.current.add(id)
    setAlertErrors((e) => {
      if (!e[id]) return e
      const next = { ...e }
      delete next[id]
      return next
    })
    try {
      const r = await fetch(`/api/soc/alert/${id}`, { cache: 'no-store' })
      if (!r.ok) {
        setAlertErrors((e) => ({ ...e, [id]: `HTTP ${r.status} — alert not yet available on this server instance` }))
        return
      }
      const a = (await r.json()) as PlatformAlert
      alertsRef.current = { ...alertsRef.current, [id]: a }
      setAlerts((m) => ({ ...m, [id]: a }))
    } catch (err) {
      setAlertErrors((e) => ({ ...e, [id]: err instanceof Error ? err.message : 'network error' }))
    } finally {
      loadingRef.current.delete(id)
    }
  }, [])

  useEffect(() => { void loadAlert(focusId) }, [focusId, loadAlert])
  useEffect(() => {
    for (const q of instance.queue) if (q.role !== 'noise') void loadAlert(q.alertId)
  }, [instance.id, instance.queue, loadAlert])

  async function submitAnswer(d: DecisionDTO, answer: unknown) {
    setBusy(true)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'decide', decisionId: d.id, answer }),
      })
      const res = (await r.json()) as { ok: boolean; decision?: DecisionDTO }
      if (res.ok && res.decision) {
        setDecisions((list) => list.map((x) => (x.id === res.decision!.id ? res.decision! : x)))
      }
    } finally {
      setBusy(false)
    }
  }

  async function requestHint(d: DecisionDTO) {
    setBusy(true)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'hint', decisionId: d.id }),
      })
      const res = (await r.json()) as { ok: boolean; hint?: string; used?: number }
      if (res.ok && res.hint) {
        setHints((h) => {
          const next = { ...h, [d.id]: [...(h[d.id] ?? []), res.hint!] }
          writeStoredHints(instance.id, next)
          return next
        })
        setDecisions((list) => list.map((x) => (x.id === d.id ? { ...x, hintsRevealed: res.used } : x)))
      }
    } finally {
      setBusy(false)
    }
  }

  async function complete() {
    setBusy(true)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'complete' }),
      })
      const res = (await r.json()) as { ok: boolean; report?: ScenarioReport }
      if (res.ok && res.report) {
        clearStoredHints(instance.id)
        setReport(res.report)
      }
      void refresh()
    } finally {
      setBusy(false)
    }
  }

  function handleEntityPivot(value: string) {
    const trimmed = value.trim()
    if (!trimmed) return
    const target = Object.values(alerts).find((a) => {
      if (a.id === focusId) return false
      if (a.srcIP === trimmed || a.dstIP === trimmed || a.hostname === trimmed || a.username === trimmed) return true
      if ((a.entities ?? []).some((e) => e.value === trimmed)) return true
      return Boolean(a.rawLog?.includes(trimmed))
    })
    if (target) {
      setFocusId(target.id)
      return
    }
    openEntityPivot({ kind: inferEntityPivotKind(trimmed, alerts[focusId]), value: trimmed })
  }

  function handleAbandon() {
    clearStoredHints(instance.id)
    onAbandon()
  }

  async function handleFollow(selection: ScenarioReport['nextUp'][number]['selection']) {
    if (busy) return
    setBusy(true)
    try {
      const r = await fetch('/api/soc/training', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'start', selection }),
      })
      if (!r.ok) return
      clearStoredHints(instance.id)
      setHints({})
      setReport(null)
      await onBack()
    } finally {
      setBusy(false)
    }
  }

  const focus = alerts[focusId]
  const ev = focus?.evidence
  const defaultTab = sel.level === 'L3' ? 'hunt' : sel.level === 'L2' ? (ev?.attackTimeline?.length ? 'timeline' : 'entities') : 'overview'

  // Tier-gated investigation tooling: the evidence surface GROWS with the
  // analyst level instead of showing the full workbench to every tier.
  //   L1 triage   — raw artifacts, entities, intel verdict, MITRE
  //   L2 investig. — + timeline reconstruction (Threat Intel deep pivots)
  //   L3 hunt      — + hunt queries (SPL/KQL) + detection-engineering bench
  const lockedTabs: Record<AnalystLevel, Set<string>> = {
    L1: new Set(['timeline', 'hunt']),
    L2: new Set(['hunt']),
    L3: new Set([]),
  }
  const unlockNote: Record<string, string> = {
    timeline: 'Timeline reconstruction unlocks at L2',
    hunt: 'Hunt queries (SPL/KQL) + detection bench unlock at L3',
  }

  const alertTabs = useMemo(() => {
    if (!focus) return []
    const t: Array<{ id: string; label: string }> = [{ id: 'overview', label: 'Overview' }, { id: 'entities', label: 'Entities' }, { id: 'logs', label: 'Logs' }]
    if (ev?.corp) t.push({ id: 'context', label: 'Context (HR/CMDB)' })
    if (ev?.email) t.push({ id: 'email', label: 'Email' })
    if (ev?.identity) t.push({ id: 'identity', label: 'Identity' })
    if (ev?.endpoint) t.push({ id: 'endpoint', label: 'Endpoint' })
    if (ev?.network) t.push({ id: 'network', label: 'Network' })
    if (ev?.cloud) t.push({ id: 'cloud', label: 'Cloud' })
    t.push({ id: 'intel', label: 'Threat Intel' }, { id: 'mitre', label: 'MITRE' }, { id: 'ai', label: 'AI Analyst' })
    t.push({ id: 'timeline', label: 'Timeline' })
    t.push({ id: 'hunt', label: 'Hunt (SPL/KQL)' })
    if (sel.level === 'L3') t.push({ id: 'detection', label: 'Detection' })
    return t
  }, [focus, ev, sel.level])

  if (report) {
    return (
      <ReportCard
        report={report}
        onBack={() => void onBack()}
        onRetry={() => { setReport(null); void onBack() }}
        onOpenDetections={() => { setView('detections') }}
        onFollow={(selection) => { void handleFollow(selection) }}
      />
    )
  }

  return (
    <div className="space-y-3">
      {/* header */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/50 p-3">
        <GraduationCap className={cn('h-5 w-5', LEVEL_TONE[sel.level].icon)} />
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-sd-ink">Training scenario · {instance.scenarioKey}</div>
          <div className="flex flex-wrap gap-1 text-[9px]">
            {[sel.level, modeSpec(sel.mode).name, difficultySpec(sel.difficulty).name, lengthSpec(sel.length).name, `${sel.categories?.[0] ?? 'all categories'}`].map((c, i) => (
              <span key={i} className={cn('rounded border px-1.5 py-0.5 font-mono', i === 0 ? LEVEL_TONE[sel.level].chip : 'border-sd-line bg-sd-surface text-sd-mint-text/80')}>{c}</span>
            ))}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="text-right">
            <div className="font-mono text-sm font-bold text-sd-mint-text">{answered.length}/{decisions.length} <span className="text-[10px] text-sd-sec-dim">decisions</span></div>
            <div className="font-mono text-[10px] text-sd-sec-mid">{earnedPts}/{totalPts} pts</div>
          </div>
          <Button size="sm" variant="outline" onClick={handleAbandon} className="h-7 border-sd-line-soft bg-sd-surface text-[10px] text-sd-sec hover:border-sd-sevcrit-btn-soft/50 hover:text-sd-sevcrit">
            <Flag className="mr-1 h-3 w-3" /> Abandon
          </Button>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* LEFT: alert evidence */}
        <div className="space-y-3">
          {/* per-level mission brief — different data per tier */}
          <LevelBriefing sel={sel.level} queue={instance.queue} alerts={alerts} />

          {/* scenario queue */}
          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Scenario queue ({instance.queue.length}) — click to examine evidence</div>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {instance.queue.map((q) => {
                const a = alerts[q.alertId]
                return a ? (
                  <button key={q.alertId} onClick={() => setFocusId(q.alertId)} className={cn('w-full text-left', focusId === q.alertId && 'ring-1 ring-sd-mint/60 rounded-md')}>
                    <ScenarioAlertSummary a={a} role={q.role} />
                  </button>
                ) : (
                  <div key={q.alertId} className="rounded-md border border-sd-line bg-sd-surface/40 p-2.5 text-[10px] text-sd-sec-dim">loading {q.alertId}…</div>
                )
              })}
            </div>
          </div>

          {/* evidence tabs for focused alert */}
          {focus ? (
            <Tabs key={`${focusId}-${sel.level}`} defaultValue={defaultTab}>
              <EvidenceTabStrip>
                {alertTabs.map((t) => {
                  const locked = lockedTabs[sel.level].has(t.id)
                  return locked ? (
                    <TabsTrigger
                      key={t.id} value={t.id} disabled
                      title={unlockNote[t.id] ?? 'Unlocks at a higher analyst level'}
                      className="whitespace-nowrap px-2.5 text-[11px] text-sd-sec-dim data-[state=inactive]:opacity-70"
                    >
                      <Lock className="mr-1 inline h-3 w-3" />{t.label}
                    </TabsTrigger>
                  ) : (
                    <TabsTrigger key={t.id} value={t.id} className="whitespace-nowrap px-2.5 text-[11px]">{t.label}</TabsTrigger>
                  )
                })}
              </EvidenceTabStrip>
              {sel.level !== 'L3' ? (
                <p className="mt-1 flex items-center gap-1 text-[9px] text-sd-sec-dim">
                  <Lock className="h-2.5 w-2.5" />
                  {sel.level === 'L1'
                    ? 'Tier tooling — timeline reconstruction unlocks at L2; hunt queries (SPL/KQL) and the detection-engineering bench unlock at L3.'
                    : 'Tier tooling — hunt queries (SPL/KQL) and the detection-engineering bench unlock at L3.'}
                </p>
              ) : null}
              <div className="mt-3">
                <TabsContent value="overview">
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      <Cell k="Alert ID" v={focus.id} tone="text-sd-sevhigh" />
                      <Cell k="Severity" v={focus.severity} />
                      <Cell k="Detection rule" v={focus.detectionRule ?? '—'} />
                      <Cell k="Risk score" v={`${focus.riskScore ?? '—'}/100`} tone="text-sd-sevhigh" />
                      <Cell k="Source IP" v={focus.srcIP} tone="text-sd-orange-ink" />
                      <Cell k="Dest IP" v={focus.dstIP} />
                      <Cell k="Host" v={focus.hostname} />
                      <Cell k="User" v={focus.username} />
                    </div>
                    <p className="rounded-md border border-sd-line bg-sd-surface2/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-sd-ink">{focus.description}</p>
                    <pre className="terminal-sd max-h-48 overflow-auto whitespace-pre-wrap p-3 text-[11px] leading-relaxed">{focus.rawLog}</pre>
                  </div>
                </TabsContent>
                <TabsContent value="entities"><EntitiesTab a={focus} all={Object.values(alerts)} onPivot={handleEntityPivot} /></TabsContent>
                <TabsContent value="logs"><LogsTab a={focus} /></TabsContent>
                {ev?.email ? <TabsContent value="email"><EmailTab e={ev.email} /></TabsContent> : null}
                {ev?.identity ? <TabsContent value="identity"><IdentityTab e={ev.identity} /></TabsContent> : null}
                {ev?.endpoint ? <TabsContent value="endpoint"><EndpointTab e={ev.endpoint} classified={Boolean(focus.classification)} /></TabsContent> : null}
                {ev?.network ? <TabsContent value="network"><NetworkTab e={ev.network} /></TabsContent> : null}
                {ev?.cloud ? <TabsContent value="cloud"><CloudTab e={ev.cloud} /></TabsContent> : null}
                {ev?.corp ? <TabsContent value="context"><CorpContextTab a={focus} level={sel.level} /></TabsContent> : null}
                <TabsContent value="timeline"><TimelineTab a={focus} /></TabsContent>
                <TabsContent value="intel"><IntelTab a={focus} /></TabsContent>
                <TabsContent value="hunt"><HuntTab a={focus} /></TabsContent>
                {sel.level === 'L3' ? <TabsContent value="detection"><DetectionTab a={focus} /></TabsContent> : null}
                <TabsContent value="mitre"><MitreTab a={focus} /></TabsContent>
                <TabsContent value="ai"><AiAnalystTab a={focus} initialLevel={sel.level} /></TabsContent>
              </div>
            </Tabs>
          ) : alertErrors[focusId] ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-sd-sevcrit-btn-soft/30 bg-sd-surface/40 p-6 text-center text-xs text-sd-sevcrit">
              <span>Could not load evidence for {focusId}: {alertErrors[focusId]}</span>
              <button type="button" onClick={() => void loadAlert(focusId, true)} className="rounded-md border border-sd-line bg-sd-base px-3 py-1 text-[11px] font-semibold text-sd-ink hover:border-sd-cobalt/60">Retry loading evidence</button>
            </div>
          ) : (
            <div className="rounded-lg border border-sd-line bg-sd-surface/40 p-6 text-center text-xs text-sd-sec-dim">Loading alert evidence…</div>
          )}
        </div>

        {/* RIGHT: decision rail */}
        <div className="space-y-3">
          <div className="xl:max-h-[calc(100vh-200px)] xl:overflow-y-auto xl:pr-1">
            {/* progress */}
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-sd-surface3">
              <div className="h-full rounded-full bg-sd-mint transition-[width] duration-300" style={{ width: `${(answered.length / Math.max(1, decisions.length)) * 100}%` }} />
            </div>

            {/* answered history */}
            <div className="mb-3 space-y-2">
              {answered.map((d) => (
                <details key={d.id} className="rounded-lg border border-sd-line bg-sd-surface/40">
                  <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-[11px]">
                    <span className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      d.verdict === 'correct' ? 'bg-sd-mint' : d.verdict === 'partial' ? 'bg-sd-sevhigh' : 'bg-sd-sevcrit',
                    )} />
                    <span className="font-mono text-[9px] text-sd-sec-dim">step {d.step}</span>
                    <span className="truncate text-sd-sec">{d.kind.replace(/-/g, ' ')}</span>
                    <span className="ml-auto font-mono text-[9px] text-sd-sec-dim">+{d.earned ?? 0}/{d.points}</span>
                  </summary>
                  <div className="px-2 pb-2"><FeedbackCard d={d} /></div>
                </details>
              ))}
            </div>

            {/* current decision */}
            {current ? (
              <div className="rounded-lg border border-sd-mint/30 bg-sd-mint/[0.04] p-3">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-sd-mint/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-mint-text">STEP {current.step}/{decisions.length}</span>
                  <span className="font-mono text-[9px] text-sd-sec-dim">{current.kind.replace(/-/g, ' ')} · {current.points} pts</span>
                  {current.hintsRevealed ? <span className="font-mono text-[9px] text-sd-sevhigh-btn-yellow/70">hints used {current.hintsRevealed}</span> : null}
                </div>
                <p className="mt-2 text-xs font-semibold leading-snug text-sd-ink">{current.prompt}</p>
                {current.context ? <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-mid">{current.context}</p> : null}

                {/* hints */}
                {(hints[current.id]?.length ?? 0) < current.hints.length ? (
                  <button
                    onClick={() => void requestHint(current)}
                    disabled={busy}
                    className="mt-2 inline-flex items-center gap-1 rounded border border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/10 px-2 py-1 text-[10px] font-semibold text-sd-sevhigh hover:bg-sd-sevhigh-btn-yellow/20"
                  >
                    <Lightbulb className="h-3 w-3" /> Request hint ({Math.max(hints[current.id]?.length ?? 0, current.hintsRevealed ?? 0)}/{current.hints.length})
                  </button>
                ) : null}
                {(current.hintsRevealed ?? 0) > (hints[current.id]?.length ?? 0) ? (
                  <p className="mt-1 text-[9.5px] text-sd-sec-dim">
                    {current.hintsRevealed! - (hints[current.id]?.length ?? 0)} earlier hint{(current.hintsRevealed! - (hints[current.id]?.length ?? 0)) === 1 ? '' : 's'} used in a previous browser session.
                  </p>
                ) : null}
                {(hints[current.id] ?? []).map((h, i) => (
                  <p key={i} className="mt-1.5 rounded border border-sd-sevhigh-btn-yellow/20 bg-sd-sevhigh-btn-yellow/5 px-2 py-1.5 text-[10px] leading-relaxed text-sd-sec"><span className="font-semibold text-sd-sevhigh-btn-yellow/80">Hint {i + 1}:</span> {h}</p>
                ))}

                <div className="mt-2.5">
                  <DecisionInput key={current.id} d={current} onSubmit={(answer) => void submitAnswer(current, answer)} busy={busy} />
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {current.skills.map((s) => (
                    <span key={s} className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-[9px] text-sd-sec-mid" title={skillName(s)}>{skillName(s)}</span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-sd-mint/30 bg-sd-mint/5 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sd-mint-text"><BookMarked className="h-4 w-4" /> All decisions complete</div>
                <p className="mt-1 text-[10px] leading-relaxed text-sd-sec-mid">Submit to score the investigation, see the skill breakdown and get your next recommendation.</p>
                <Button size="sm" disabled={busy} onClick={() => void complete()} className="mt-2 h-8 w-full bg-sd-mint-btn text-xs font-bold text-sd-on-mint hover:bg-sd-mint">
                  <TrendingUp className="mr-1 h-3.5 w-3.5" /> Submit investigation & grade
                </Button>
              </div>
            )}

            {allAnswered && !current ? null : (
              <p className="mt-2 text-center text-[10px] text-sd-sec-dim">Grading is server-side — investigate the evidence before you decide.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
