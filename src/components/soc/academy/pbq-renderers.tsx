'use client'

// ============================================================
// v213 (A1/C1) — PBQ interaction renderers (client-side).
//
// Renders the 12 interaction types of the PBQ engine. Every
// component receives the CLIENT-SAFE view (rubric-free — the
// server strips grading truth before anything ships) and owns
// nothing but local answer state, lifted to the exam runner.
//
// Answer shapes mirror src/lib/soc/pbq/types.ts exactly:
//   triage   { rowId: { cls, escalate } }   order  string[]
//   fields   { key: string }                picks  { key: optionId }
//   severity { rowId: { sev, act } }        contain { rowId: string[] }
//   matching string[]                       report { key: string }
// ============================================================
import { useState } from 'react'
import type { PbqView } from '@/lib/soc/pbq/types'
import type { ExamCaseFile } from '@/lib/soc/academy-types'
import {
  ArrowDown, ArrowUp, CheckSquare, ChevronRight, ClipboardList, FileSearch, Flag,
  GripVertical, ListFilter, Mail, Radar, ShieldAlert, Square, Terminal, Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export type PbqAnswers = Record<string, unknown>

export const PBQ_TYPE_META: Record<string, { label: string; icon: typeof ClipboardList }> = {
  'triage-matrix': { label: 'Triage the queue', icon: ListFilter },
  'order-steps': { label: 'Order the workflow', icon: GripVertical },
  'ioc-extract': { label: 'Extract indicators', icon: Radar },
  'email-headers': { label: 'Read the headers', icon: Mail },
  'siem-query': { label: 'Complete the query', icon: Terminal },
  'packet-read': { label: 'Read the traffic', icon: FileSearch },
  'timeline-build': { label: 'Build the timeline', icon: ArrowDown },
  'severity-assign': { label: 'Assign severity', icon: ShieldAlert },
  'contain-decide': { label: 'Choose containment', icon: ClipboardList },
  'rule-match': { label: 'Match the rule', icon: CheckSquare },
  'config-hardening': { label: 'Harden the config', icon: Square },
  'report-fields': { label: 'Write the report', icon: FileSearch },
}

// ---------------- shared exhibit block (same visual as exam case files) ----------------
export function PbqExhibit({ exhibit }: { exhibit?: ExamCaseFile }) {
  if (!exhibit) return null
  return (
    <div className="mt-2.5 rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-fixed-text">
        <FileSearch className="h-3.5 w-3.5" /> Exhibit — synthetic evidence
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-sd-sec-strong">{exhibit.scenario}</p>
      <div className="mt-2.5 space-y-2">
        {exhibit.artifacts.map((a, ai) => (
          <div key={ai} className="overflow-hidden rounded-lg border border-sd-line bg-sd-base/80">
            <div className="flex items-center justify-between gap-2 border-b border-sd-line px-2.5 py-1.5">
              <span className="text-[10.5px] font-semibold leading-snug text-sd-sec-strong">{a.label}</span>
              <span className="shrink-0 rounded bg-sd-line px-1.5 py-px font-mono text-[9px] uppercase text-sd-sec-mid">{a.kind}</span>
            </div>
            <pre className="overflow-x-auto px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-sd-sec">{a.content}</pre>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10.5px] italic text-sd-sec-dim">All evidence above is synthetic training data authored for this exam.</p>
    </div>
  )
}

// ---------------- small shared bits ----------------
const inputCls = 'h-8 w-full rounded-lg border border-sd-line-soft bg-sd-base px-2.5 text-[12px] text-sd-ink-2 outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt/60'
const areaCls = 'min-h-16 w-full rounded-lg border border-sd-line-soft bg-sd-base p-2.5 text-[12px] leading-relaxed text-sd-ink-2 outline-none placeholder:text-sd-sec-dim focus:border-sd-cobalt/60'

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-start gap-2.5 rounded-lg border border-sd-line bg-sd-base/50 px-3 py-2.5">{children}</div>
}

// ---------------- 1. triage-matrix ----------------
function TriageMatrix({ view, value, onChange }: RendererProps) {
  const a = (value ?? {}) as Record<string, { cls?: string; escalate?: boolean }>
  const set = (rowId: string, patch: Record<string, unknown>) =>
    onChange({ ...a, [rowId]: { cls: a[rowId]?.cls, escalate: a[rowId]?.escalate, ...patch } })
  return (
    <div className="space-y-2">
      {(view.rows ?? []).map((row) => {
        const cell = a[row.id] ?? {}
        return (
          <Row key={row.id}>
            <div className="min-w-56 flex-1">
              <p className="text-[12px] font-semibold leading-snug text-sd-ink-2">{row.label}</p>
              {row.detail ? <p className="mt-0.5 text-[10.5px] text-sd-sec-mid">{row.detail}</p> : null}
            </div>
            <div className="flex gap-1.5">
              {(['tp', 'fp', 'benign'] as const).map((cls) => (
                <button key={cls} type="button"
                  onClick={() => set(row.id, { cls })}
                  className={cn('h-8 rounded-lg border px-2.5 text-[10.5px] font-bold uppercase tracking-wide transition-colors',
                    cell.cls === cls
                      ? cls === 'tp' ? 'border-sd-sevcrit-btn-soft/60 bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit'
                        : cls === 'fp' ? 'border-sd-sec-mid/60 bg-sd-sec-mid/15 text-sd-sec-strong'
                          : 'border-sd-mint/60 bg-sd-mint/15 text-sd-mint-text'
                      : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}
                >{cls === 'tp' ? 'TP' : cls === 'fp' ? 'FP' : 'Benign'}</button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-[10.5px] font-semibold text-sd-sec-strong">
              <input type="checkbox" checked={!!cell.escalate} onChange={(e) => set(row.id, { escalate: e.target.checked })} className="accent-sd-cobalt-deep" />
              Escalate
            </label>
          </Row>
        )
      })}
    </div>
  )
}

// ---------------- 2/7. order-steps + timeline-build ----------------
function OrderSteps({ view, value, onChange, timeline }: RendererProps & { timeline?: boolean }) {
  const placed = (Array.isArray(value) ? value : []) as string[]
  const [poolError, setPoolError] = useState(false)
  const place = (id: string) => {
    if (placed.includes(id)) return
    onChange([...placed, id])
  }
  const remove = (id: string) => onChange(placed.filter((p) => p !== id))
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...placed]
    const t = idx + dir
    if (t < 0 || t >= next.length) return
    ;[next[idx], next[t]] = [next[t], next[idx]]
    onChange(next)
  }
  const steps = view.steps ?? []
  const unplaced = steps.filter((s) => !placed.includes(s.id))
  const Label = timeline ? 'Timeline' : 'Sequence'
  return (
    <div className="space-y-2.5">
      {timeline ? null : (
        <p className="text-[10.5px] text-sd-sec-mid">Click steps in the order they happen. Reorder with the arrows or remove with ×.</p>
      )}
      <div className="rounded-xl border border-sd-cobalt/25 bg-sd-cobalt/[0.03] p-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sd-cobalt-text">
          {timeline ? <ArrowDown className="h-3.5 w-3.5" /> : <GripVertical className="h-3.5 w-3.5" />} Your {Label}
          <span className="font-normal text-sd-sec-dim">{placed.length}/{steps.length} placed</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {placed.length === 0 ? <p className="px-1 py-1.5 text-[11px] italic text-sd-sec-dim">Nothing placed yet — build the order below.</p> : null}
          {placed.map((id, i) => {
            const item = steps.find((s) => s.id === id)
            return (
              <div key={id} className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-base px-2.5 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sd-cobalt/15 font-mono text-[11px] font-bold text-sd-cobalt-text">{i + 1}</span>
                <span className="flex-1 text-[12px] leading-snug text-sd-sec-strong">{item?.text ?? id}</span>
                <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="rounded p-1 text-sd-sec-mid hover:text-sd-ink-2"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="rounded p-1 text-sd-sec-mid hover:text-sd-ink-2"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" aria-label="Remove" onClick={() => remove(id)} className="rounded p-1 text-sd-sec-mid hover:text-sd-sevcrit"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            )
          })}
        </div>
      </div>
      {poolError ? null : null}
      <div className="flex flex-wrap gap-1.5">
        {unplaced.map((s) => (
          <button key={s.id} type="button" onClick={() => place(s.id)}
            className="rounded-lg border border-sd-line-soft bg-sd-surface px-3 py-2 text-left text-[11.5px] leading-snug text-sd-sec-strong transition-colors hover:border-sd-cobalt/40 hover:text-sd-cobalt-pale">
            + {s.text}
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------------- 3/4/6. typed-field extraction ----------------
function ExtractFields({ view, value, onChange }: RendererProps) {
  const a = (value ?? {}) as Record<string, string>
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {(view.fields ?? []).map((f) => (
        <label key={f.key} className="flex flex-col gap-1">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-sd-sec-mid">{f.label}</span>
          <input value={a[f.key] ?? ''} onChange={(e) => onChange({ ...a, [f.key]: e.target.value })}
            placeholder={f.placeholder} className={inputCls} />
        </label>
      ))}
    </div>
  )
}

// ---------------- 5/11. option picks ----------------
function OptionPicks({ view, value, onChange }: RendererProps) {
  const a = (value ?? {}) as Record<string, string>
  return (
    <div className="space-y-2.5">
      {(view.picks ?? []).map((p) => (
        <div key={p.key} className="rounded-lg border border-sd-line bg-sd-base/50 px-3 py-2.5">
          {p.label ? <p className="mb-1.5 text-[11px] font-semibold text-sd-sec-strong">{p.label}</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {p.options.map((o) => (
              <button key={o.id} type="button" onClick={() => onChange({ ...a, [p.key]: o.id })}
                className={cn('rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] leading-snug transition-colors',
                  a[p.key] === o.id ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-pale' : 'border-sd-line-soft bg-sd-surface text-sd-sec hover:text-sd-ink-2')}
              >{o.label}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------- 8. severity-assign ----------------
function SeverityAssign({ view, value, onChange }: RendererProps) {
  const a = (value ?? {}) as Record<string, { sev?: string; act?: string }>
  const set = (rowId: string, patch: Record<string, unknown>) =>
    onChange({ ...a, [rowId]: { sev: a[rowId]?.sev, act: a[rowId]?.act, ...patch } })
  const SEVS = ['critical', 'high', 'medium', 'low'] as const
  const ACTS = ['escalate', 'monitor', 'close'] as const
  return (
    <div className="space-y-2">
      {(view.rows ?? []).map((row) => {
        const cell = a[row.id] ?? {}
        return (
          <Row key={row.id}>
            <div className="min-w-56 flex-1">
              <p className="text-[12px] font-semibold leading-snug text-sd-ink-2">{row.label}</p>
              {row.detail ? <p className="mt-0.5 text-[10.5px] text-sd-sec-mid">{row.detail}</p> : null}
            </div>
            <div className="flex flex-wrap gap-1">
              {SEVS.map((s) => (
                <button key={s} type="button" onClick={() => set(row.id, { sev: s })}
                  className={cn('h-8 rounded-lg border px-2 text-[10.5px] font-bold capitalize transition-colors',
                    cell.sev === s
                      ? s === 'critical' ? 'border-sd-sevcrit-btn-soft/60 bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit'
                        : s === 'high' ? 'border-sd-orange-btn/60 bg-sd-orange-btn/15 text-sd-orange-ink'
                          : s === 'medium' ? 'border-sd-sevhigh-btn/60 bg-sd-sevhigh-btn/15 text-sd-sevhigh'
                            : 'border-sd-sec-mid/60 bg-sd-sec-mid/15 text-sd-sec-strong'
                      : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}>{s}</button>
              ))}
            </div>
            <div className="flex gap-1">
              {ACTS.map((t) => (
                <button key={t} type="button" onClick={() => set(row.id, { act: t })}
                  className={cn('h-8 rounded-lg border px-2 text-[10.5px] font-bold capitalize transition-colors',
                    cell.act === t ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-pale' : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}>{t}</button>
              ))}
            </div>
          </Row>
        )
      })}
    </div>
  )
}

// ---------------- 9. contain-decide ----------------
function ContainDecide({ view, value, onChange }: RendererProps) {
  const a = (value ?? {}) as Record<string, string[]>
  const rowId = (view.rows ?? [])[0]?.id ?? 'actions'
  const chosen = a[rowId] ?? []
  const toggle = (id: string) =>
    onChange({ ...a, [rowId]: chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id] })
  return (
    <div className="space-y-1.5">
      {(view.choices ?? []).map((c) => (
        <label key={c.id} className={cn('flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors',
          chosen.includes(c.id) ? 'border-sd-cobalt/50 bg-sd-cobalt/[0.07]' : 'border-sd-line bg-sd-base/50 hover:border-sd-line-soft')}>
          <input type="checkbox" checked={chosen.includes(c.id)} onChange={() => toggle(c.id)} className="mt-0.5 accent-sd-cobalt-deep" />
          <div>
            <span className="font-mono text-[10px] font-bold text-sd-cobalt-text/80">{c.id}</span>
            <p className="text-[12px] leading-snug text-sd-sec-strong">{c.text}</p>
          </div>
        </label>
      ))}
      <p className="pt-1 text-[10.5px] text-sd-sec-mid">Select exactly the right-sized actions — overreach costs points (an all-of-the-above answer is never correct here).</p>
    </div>
  )
}

// ---------------- 10. rule-match ----------------
function RuleMatch({ view, value, onChange }: RendererProps) {
  const chosen = (Array.isArray(value) ? value : []) as string[]
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id])
  return (
    <div className="space-y-1.5">
      {(view.events ?? []).map((ev) => (
        <label key={ev.id} className={cn('flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors',
          chosen.includes(ev.id) ? 'border-sd-cobalt/50 bg-sd-cobalt/[0.07]' : 'border-sd-line bg-sd-base/50 hover:border-sd-line-soft')}>
          <input type="checkbox" checked={chosen.includes(ev.id)} onChange={() => toggle(ev.id)} className="mt-0.5 accent-sd-cobalt-deep" />
          <p className="text-[12px] leading-snug text-sd-sec-strong">{ev.text}</p>
        </label>
      ))}
      <p className="pt-1 text-[10.5px] text-sd-sec-mid">Pick every event that matches — leaving a non-match unchecked is also scored.</p>
    </div>
  )
}

// ---------------- 12. report-fields ----------------
function ReportFields({ view, value, onChange }: RendererProps) {
  const a = (value ?? {}) as Record<string, string>
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {(view.report ?? []).map((f) => (
        <label key={f.key} className="flex flex-col gap-1">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-sd-sec-mid">{f.label}</span>
          <textarea value={a[f.key] ?? ''} onChange={(e) => onChange({ ...a, [f.key]: e.target.value })}
            placeholder={f.placeholder} className={areaCls} rows={2} />
        </label>
      ))}
    </div>
  )
}

// ---------------- the dispatching card ----------------
export interface RendererProps {
  view: PbqView
  value: unknown
  onChange: (next: unknown) => void
}

export function PbqInteraction({ view, value, onChange }: RendererProps) {
  switch (view.type) {
    case 'triage-matrix': return <TriageMatrix view={view} value={value} onChange={onChange} />
    case 'order-steps': return <OrderSteps view={view} value={value} onChange={onChange} />
    case 'timeline-build': return <OrderSteps view={view} value={value} onChange={onChange} timeline />
    case 'ioc-extract':
    case 'email-headers':
    case 'packet-read': return <ExtractFields view={view} value={value} onChange={onChange} />
    case 'siem-query':
    case 'config-hardening': return <OptionPicks view={view} value={value} onChange={onChange} />
    case 'severity-assign': return <SeverityAssign view={view} value={value} onChange={onChange} />
    case 'contain-decide': return <ContainDecide view={view} value={value} onChange={onChange} />
    case 'rule-match': return <RuleMatch view={view} value={value} onChange={onChange} />
    case 'report-fields': return <ReportFields view={view} value={value} onChange={onChange} />
  }
  return null
}

/** One full PBQ card: header, points, stem, exhibit, interaction, flag. */
export function PbqCard({
  index, view, answer, onAnswer, flagged, onFlag,
}: {
  index: number
  view: PbqView
  answer: unknown
  onAnswer: (next: unknown) => void
  flagged: boolean
  onFlag: () => void
}) {
  const meta = PBQ_TYPE_META[view.type] ?? { label: view.type, icon: ClipboardList }
  const Icon = meta.icon
  return (
    <div className="rounded-2xl border border-sd-line bg-sd-surface/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sd-cobalt/15 font-mono text-[12px] font-bold text-sd-cobalt-fixed-text">P{index + 1}</span>
          <span className="flex items-center gap-1.5 rounded-md border border-sd-cobalt/30 bg-sd-cobalt/10 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-sd-cobalt-fixed-text">
            <Icon className="h-3.5 w-3.5" /> {meta.label}
          </span>
          <span className="rounded-md bg-sd-line px-1.5 py-px text-[10px] font-bold text-sd-sec">{view.points} pts</span>
        </div>
        <button type="button" onClick={onFlag}
          className={cn('flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition-colors',
            flagged ? 'border-sd-sevhigh-btn/60 bg-sd-sevhigh-btn/15 text-sd-sevhigh' : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid hover:text-sd-sec-strong')}>
          <Flag className="h-3.5 w-3.5" /> {flagged ? 'Flagged' : 'Flag for review'}
        </button>
      </div>
      <p className="mt-3 text-[13px] font-semibold leading-relaxed text-sd-ink">{view.stem}</p>
      <PbqExhibit exhibit={view.exhibit} />
      <div className="mt-3">
        <PbqInteraction view={view} value={answer} onChange={onAnswer} />
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-sd-sec-dim">
        <ChevronRight className="h-3 w-3" /> Partial credit: every interaction scores — unanswered fields score zero.
      </div>
    </div>
  )
}
