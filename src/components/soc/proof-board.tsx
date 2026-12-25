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
  { id: 'for', label: 'FOR malicious', tone: 'border-sd-sevcrit-btn-soft/50 text-sd-sevcrit' },
  { id: 'against', label: 'AGAINST (benign explanation)', tone: 'border-sd-mint/50 text-sd-mint-text' },
  { id: 'unknown', label: 'UNKNOWN — needs check', tone: 'border-sd-cobalt/50 text-sd-cobalt-text' },
]

export function ProofBoardPanel({ alert, guideMode, confidence, onChange, disabled }: {
  alert: Record<string, any>
  guideMode: string
  confidence: number | null
  onChange: (sub: ProofSubmission) => void
  disabled?: boolean
}) {
  const [board, setBoard] = useState<ProofItem[]>([])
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
    setBoard((b) => b.some((x) => x.id === item.id && x.column === column) ? b : [...b, { ...item, column, why: '' }])
  }
  const move = (id: string, column: ProofColumn) => setBoard((b) => b.map((x) => x.id === id ? { ...x, column } : x))
  const remove = (id: string) => setBoard((b) => b.filter((x) => x.id !== id))
  const setWhy = (id: string, why: string) => setBoard((b) => b.map((x) => x.id === id ? { ...x, why } : x))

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
    <div data-proof-board className="space-y-2 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/[0.04] px-2.5 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec">Proof board — search, pin, prove</span>
        <span className="rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-mid">SIM data labelled</span>
        <span className={cn('ml-auto rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', gate.ok ? 'border-sd-mint/50 text-sd-mint-text' : 'border-sd-sevhigh-btn/50 text-sd-sevhigh-text')}>
          {gate.ok ? 'proof gate met' : `${gate.items}/${gate.standard.minItems} proof · ${gate.sources}/${gate.standard.minSources} sources`}
        </span>
      </div>
      <p className="text-[10px] leading-snug text-sd-sec-dim">{gate.standard.label}. Verdict is proof-gated server-side.</p>

      {guideOn ? (
        <div data-guide-help className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-sd-sec-mid">Socratic hint (never the verdict):</span>
          {([1, 2, 3] as const).map((r) => (
            <button key={r} disabled={disabled} onClick={() => void buyHint(r)}
              className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 text-[10px] font-semibold text-sd-sec hover:border-sd-cobalt/50 disabled:opacity-50">
              H{r}{guideMode === 'guided' ? ` −${[2, 5, 10][r - 1]} XP` : ' free'}
            </button>
          ))}
          {hint ? <p className="w-full text-[10px] leading-snug text-sd-cobalt-text">{hint}</p> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1" aria-label="Pivot catalogue">
        {PIVOT_CATALOGUE.map((p) => (
          <button key={p.kind} disabled={disabled} title={p.searches} onClick={() => run(p.kind)}
            className={cn('rounded border px-1.5 py-0.5 text-[9.5px] font-semibold disabled:opacity-50',
              pivotsRun.includes(p.kind) ? 'border-sd-mint/50 text-sd-mint-text' : 'border-sd-line-soft bg-sd-surface text-sd-sec hover:border-sd-cobalt/50')}>
            {p.label}{pivotsRun.filter((x) => x === p.kind).length > 1 ? ` ×${pivotsRun.filter((x) => x === p.kind).length}` : ''}
          </button>
        ))}
      </div>

      {result ? (
        <div className="rounded border border-sd-line bg-sd-surface/50 px-2 py-1.5">
          <div className="text-[10px] font-bold text-sd-sec-strong">{result.label} <span className="font-mono text-[9px] text-sd-sec-dim">SIM</span></div>
          <p className="text-[10px] text-sd-sec-dim">{result.note}</p>
          <div className="mt-1 space-y-1">
            {result.items.map((it) => (
              <div key={it.id} className="rounded border border-sd-line-soft bg-sd-base/40 px-1.5 py-1">
                <p className="text-[10.5px] leading-snug text-sd-sec-strong">{it.claim}</p>
                <p className="font-mono text-[9px] text-sd-sec-dim">{it.source} · {it.timestamp} · reliability {it.reliability} · SIM</p>
                <div className="mt-0.5 flex gap-1">
                  {COLS.map((c) => (
                    <button key={c.id} disabled={disabled} onClick={() => pin(it, c.id)}
                      className={cn('rounded border bg-sd-surface px-1.5 py-0.5 text-[9px] font-bold uppercase disabled:opacity-50', c.tone)}>
                      Pin {c.id}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-1.5 md:grid-cols-3">
        {COLS.map((c) => (
          <div key={c.id} className={cn('rounded border bg-sd-surface/40 px-1.5 py-1', c.tone)}>
            <div className="text-[9.5px] font-bold uppercase tracking-wide">{c.label} ({board.filter((x) => x.column === c.id).length})</div>
            {board.filter((x) => x.column === c.id).map((x) => (
              <div key={x.id} className="mt-1 rounded border border-sd-line-soft bg-sd-base/40 px-1.5 py-1">
                <p className="text-[10px] leading-snug text-sd-sec-strong">{x.claim}</p>
                <p className="font-mono text-[8.5px] text-sd-sec-dim">{x.source} · {x.timestamp} · {x.reliability} · SIM</p>
                <input value={x.why} disabled={disabled} onChange={(e) => setWhy(x.id, e.target.value)}
                  placeholder="Why this matters (one line)" aria-label="Why this proof matters"
                  className="mt-0.5 w-full rounded border border-sd-line-soft bg-sd-surface px-1 py-0.5 text-[10px] text-sd-ink placeholder:text-sd-sec-dim" />
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {COLS.filter((o) => o.id !== c.id).map((o) => (
                    <button key={o.id} disabled={disabled} onClick={() => move(x.id, o.id)} className="rounded border border-sd-line-soft px-1 py-0.5 text-[8.5px] font-bold uppercase text-sd-sec disabled:opacity-50">→ {o.id}</button>
                  ))}
                  <button disabled={disabled} onClick={() => remove(x.id)} className="rounded border border-sd-line-soft px-1 py-0.5 text-[8.5px] font-bold uppercase text-sd-sec disabled:opacity-50">Remove</button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="space-y-1">
        <label className="block text-[10px] font-semibold text-sd-sec" htmlFor={`falsify-${alert?.id ?? 'x'}`}>
          Falsification check — what would prove you wrong, and did you check it?
        </label>
        <textarea id={`falsify-${alert?.id ?? 'x'}`} value={falsification} disabled={disabled} rows={2}
          onChange={(e) => setFalsification(e.target.value)}
          placeholder="Strongest opposite explanation, e.g. 'approved scanner in window — checked change pivot, window does not cover this host'"
          className="w-full rounded border border-sd-line-soft bg-sd-surface px-1.5 py-1 text-[11px] text-sd-ink placeholder:text-sd-sec-dim" />
        <select value={checkedPivot} disabled={disabled} aria-label="Pivot used for falsification check"
          onChange={(e) => setCheckedPivot(e.target.value as PivotKind | '')}
          className="h-7 w-full rounded border border-sd-line-soft bg-sd-surface px-1 text-[11px] text-sd-ink">
          <option value="">Pivot I ran to check it…</option>
          {PIVOT_CATALOGUE.map((p) => <option key={p.kind} value={p.kind}>{p.label}</option>)}
        </select>
      </div>

      {!gate.ok ? (
        <ul className="list-disc pl-4 text-[10px] leading-snug text-sd-sevhigh-text">
          {gate.missing.map((m) => <li key={m}>{m}</li>)}
        </ul>
      ) : (
        <p className="text-[10px] font-semibold text-sd-mint-text">Minimum proof met — choose your disposition. FP = rule matched wrongly; Benign TP = detection right, activity authorised.</p>
      )}
    </div>
  )
}
