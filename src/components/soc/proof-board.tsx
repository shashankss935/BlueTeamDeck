'use client'
// v233 — Shared hands-on proof board. Reusable across modules: pass the
// public (redacted) alert/case record, guide mode, and onChange. Guide
// OFF (solo/review) renders zero help: no hints, no suggestions — only
// pivots, evidence, and the learner's own board. Guide ON hints go
// through the priced /api/soc/guide ladder when an alertId is present.
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PIVOT_CATALOGUE, runPivot, evaluateProofGate, socraticHint,
  type PivotKind, type ProofColumn, type ProofItem, type ProofSubmission, type PivotResult,
} from '@/lib/soc/proof-board'
import { cn } from '@/lib/utils'

const COLS: Array<{ id: ProofColumn; label: string; tone: string }> = [
  { id: 'for', label: 'FOR — looks bad', tone: 'border-sd-sevcrit-btn-soft/50 text-sd-sevcrit' },
  { id: 'against', label: 'AGAINST — looks safe', tone: 'border-sd-mint/50 text-sd-mint-text' },
  { id: 'unknown', label: 'UNKNOWN — not sure yet', tone: 'border-sd-cobalt/50 text-sd-cobalt-text' },
]

export function ProofBoardPanel({ alert, guideMode, confidence, onChange, disabled, externalBoard, onExternalBoardChange }: {
  alert: Record<string, any>
  guideMode: string
  confidence: number | null
  onChange: (sub: ProofSubmission) => void
  disabled?: boolean
  externalBoard?: ProofItem[]
  onExternalBoardChange?: (items: ProofItem[]) => void
}) {
  const [localBoard, setLocalBoard] = useState<ProofItem[]>([])
  const board = externalBoard ?? localBoard
  const updateBoard = (updater: (prev: ProofItem[]) => ProofItem[]) => {
    if (externalBoard && onExternalBoardChange) onExternalBoardChange(updater(externalBoard))
    else setLocalBoard(updater)
  }
  const [pivotsRun, setPivotsRun] = useState<PivotKind[]>([])
  const [result, setResult] = useState<PivotResult | null>(null)
  const [falsification, setFalsification] = useState('')
  const [checkedPivot, setCheckedPivot] = useState<PivotKind | ''>('')
  const [hint, setHint] = useState<string | null>(null)
  const guideOn = guideMode === 'learn' || guideMode === 'guided'
  const sub = useMemo<ProofSubmission>(() => ({
    board, pivotsRun, confidence,
    falsification: { statement: falsification, checkedPivot },
  }), [board, pivotsRun, confidence, falsification, checkedPivot])
  const gate = evaluateProofGate(sub, String(alert?.severity ?? 'Medium'))
  // v253 lint fix (react-hooks/refs): keep the latest onChange in a ref
  // via an effect instead of assigning during render; effects run in
  // declaration order, so cb.current is fresh before the subscriber
  // effect below fires.
  const cb = useRef(onChange)
  useEffect(() => { cb.current = onChange }, [onChange])
  useEffect(() => { cb.current(sub) }, [sub])

  const run = (kind: PivotKind) => {
    setResult(runPivot(alert, kind))
    setPivotsRun((p) => [...p, kind])
  }
  const pin = (item: PivotResult['items'][number], column: ProofColumn) => {
    updateBoard((b) => {
      const existing = b.find((x) => x.id === item.id)
      if (existing) {
        if (existing.column === column) return b
        return b.map((x) => (x.id === item.id ? { ...x, column } : x))
      }
      return [...b, { ...item, column, why: '' }]
    })
  }
  const move = (id: string, column: ProofColumn) => updateBoard((b) => b.map((x) => x.id === id ? { ...x, column } : x))
  const remove = (id: string) => updateBoard((b) => b.filter((x) => x.id !== id))
  const setWhy = (id: string, why: string) => updateBoard((b) => b.map((x) => x.id === id ? { ...x, why } : x))

  async function buyHint(rung: 1 | 2 | 3) {
    if (!guideOn) return
    // Priced ladder via the existing guide API when this is a real alert;
    // generic Socratic text only as the offline fallback label.
    try {
      const r = await fetch('/api/soc/guide', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-btd-guide-mode': guideMode },
        body: JSON.stringify({ alertId: alert.id, kind: 'hint', stage: 3, rung }),
      })
      const j = await r.json() as { hint?: string; message?: string }
      setHint(j.hint ?? j.message ?? socraticHint(guideMode, rung)?.text ?? null)
    } catch {
      setHint(socraticHint(guideMode, rung)?.text ?? null)
    }
  }

  return (
    <div data-proof-board className="@container space-y-2.5 rounded-lg border border-sd-cobalt/35 bg-sd-surface2/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-sd-ink">Proof board</span>
        <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-mid">SIM</span>
        <span className={cn(
          'ml-auto rounded border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors',
          gate.ok ? 'border-sd-mint/50 bg-sd-mint-wash text-sd-mint-text' : 'border-sd-sevhigh/45 bg-sd-sevhigh/10 text-sd-sevhigh',
        )}>
          {gate.ok ? 'Enough proof ✓' : `${gate.items}/${gate.standard.minItems} proof · ${gate.sources}/${gate.standard.minSources} sources`}
        </span>
      </div>
      {guideOn ? <p className="text-[11px] leading-snug text-sd-sec-mid">Run checks, pin facts into FOR / AGAINST / UNKNOWN, then decide. {gate.standard.label}.</p> : null}

      {guideOn ? (
        <div data-guide-help className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-cobalt/25 bg-sd-surface px-2 py-1.5">
          <span className="text-[11px] font-medium text-sd-sec">Hint:</span>
          {([1, 2, 3] as const).map((r) => (
            <button key={r} type="button" disabled={disabled} onClick={() => void buyHint(r)}
              className="rounded border border-sd-line bg-sd-surface2 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-sd-ink transition-colors hover:border-sd-cobalt disabled:opacity-50">
              H{r}{guideMode === 'guided' ? ` −${[2, 5, 10][r - 1]} XP` : ' free'}
            </button>
          ))}
          {hint ? <p className="animate-panel-in w-full pt-1 text-[11.5px] leading-relaxed text-sd-cobalt-text">{hint}</p> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5" aria-label="Pivot catalogue">
        {PIVOT_CATALOGUE.map((p) => (
          <button key={p.kind} type="button" disabled={disabled} title={p.searches} onClick={() => run(p.kind)}
            className={cn(
              'rounded border px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50',
              pivotsRun.includes(p.kind)
                ? 'border-sd-mint/50 bg-sd-mint-wash text-sd-mint-text'
                : 'border-sd-line bg-sd-surface text-sd-sec-strong hover:border-sd-cobalt hover:text-sd-cobalt-text',
            )}>
            {p.label}{pivotsRun.filter((x) => x === p.kind).length > 1 ? ` ×${pivotsRun.filter((x) => x === p.kind).length}` : ''}
          </button>
        ))}
      </div>

      {result ? (
        <div className="animate-panel-in rounded-md border border-sd-line bg-sd-surface p-2.5">
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-sd-ink">
            <span>{result.label}</span>
            <span className="font-mono text-[10px] font-normal text-sd-sec-dim">SIM</span>
          </div>
          <p className="mt-0.5 text-[11px] text-sd-sec-mid">{result.note}</p>
          <div className="mt-2 space-y-1.5">
            {result.items.map((it) => (
              <div key={it.id} className="rounded border border-sd-line/80 bg-sd-surface2/70 p-2">
                <p className="text-[11.5px] leading-snug text-sd-ink">{it.claim}</p>
                <p className="mt-0.5 font-mono text-[10px] text-sd-sec-dim">{it.source} · {it.timestamp} · {it.reliability} · SIM</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {COLS.map((c) => (
                    <button key={c.id} type="button" disabled={disabled} onClick={() => pin(it, c.id)}
                      className={cn('rounded border bg-sd-surface px-2 py-0.5 font-mono text-[10px] font-bold uppercase transition-colors hover:bg-sd-surface2 disabled:opacity-50', c.tone)}>
                      + {c.id}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-2 @xl:grid-cols-3">
        {COLS.map((c) => (
          <div key={c.id} data-proof={c.id} className="rounded-md border border-sd-line bg-sd-surface p-2">
            <div className={cn('font-mono text-[10.5px] font-bold uppercase tracking-wider', c.id === 'for' ? 'text-sd-sevcrit' : c.id === 'against' ? 'text-sd-mint-text' : 'text-sd-cobalt-text')}>
              {c.label} ({board.filter((x) => x.column === c.id).length})
            </div>
            {board.filter((x) => x.column === c.id).length === 0 ? (
              <p className="mt-1.5 text-[11px] italic text-sd-sec-dim">Nothing here yet.</p>
            ) : null}
            {board.filter((x) => x.column === c.id).map((x) => (
              <div key={x.id} className="animate-panel-in mt-2 rounded border border-sd-line/80 bg-sd-surface2/70 p-2">
                <p className="text-[11.5px] leading-snug text-sd-ink">{x.claim}</p>
                <p className="mt-0.5 font-mono text-[10px] text-sd-sec-dim">{x.source} · {x.timestamp} · {x.reliability} · SIM</p>
                <input value={x.why} disabled={disabled} onChange={(e) => setWhy(x.id, e.target.value)}
                  placeholder="Why does this fact matter? (one line)" aria-label="Why this proof matters"
                  className="mt-1.5 h-8 w-full rounded border border-sd-line bg-sd-surface px-2 text-[11.5px] text-sd-ink placeholder:text-sd-sec-dim" />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {COLS.filter((o) => o.id !== c.id).map((o) => (
                    <button key={o.id} type="button" disabled={disabled} onClick={() => move(x.id, o.id)} className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-sd-sec hover:border-sd-cobalt disabled:opacity-50">→ {o.id}</button>
                  ))}
                  <button type="button" disabled={disabled} onClick={() => remove(x.id)} className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-sd-sevcrit hover:border-sd-sevcrit disabled:opacity-50">Remove</button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="space-y-1.5 border-t border-sd-line/70 pt-2.5">
        <label className="block text-[11.5px] font-semibold text-sd-ink" htmlFor={`falsify-${alert?.id ?? 'x'}`}>
          Try to prove yourself wrong
        </label>
        <textarea id={`falsify-${alert?.id ?? 'x'}`} value={falsification} disabled={disabled} rows={2}
          onChange={(e) => setFalsification(e.target.value)}
          placeholder="Write one safe explanation, e.g. approved scanner — then check it below"
          className="w-full rounded border border-sd-line bg-sd-surface px-2 py-1.5 text-[12px] text-sd-ink placeholder:text-sd-sec-dim" />
        <select value={checkedPivot} disabled={disabled} aria-label="Pivot used for falsification check"
          onChange={(e) => setCheckedPivot(e.target.value as PivotKind | '')}
          className="h-8 w-full rounded border border-sd-line bg-sd-surface px-2 text-[12px] text-sd-ink">
          <option value="">Which check did you run to test it?</option>
          {PIVOT_CATALOGUE.map((p) => <option key={p.kind} value={p.kind}>{p.label}</option>)}
        </select>
      </div>

      {!gate.ok ? (
        <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-sd-sevhigh">
          {gate.missing.map((m) => <li key={m}>{m}</li>)}
        </ul>
      ) : (
        <p className="rounded border border-sd-mint/40 bg-sd-mint-wash px-2 py-1.5 text-[11px] font-semibold text-sd-mint-text">
          Enough proof — now choose your answer below.
        </p>
      )}
    </div>
  )
}
