'use client'
// v234+ — Module conclusion lab: mounts the shared proof board in modules
// whose conclusions were ungated (Network/Intel/IOA/Sigma/Hunt/Vuln/
// Incidents, then Training/Playbooks/Terminal/Academy/Frameworks/
// Interview/Career/AAR/Admin). Conclusion buttons stay disabled until the
// proof gate is met locally AND the server re-checks it. Guide OFF renders
// zero help: no teaching line, no hints (ProofBoardPanel enforces hints).
// Dynamic layer: live proof gauge, pivot-graph of pinned sources, skeleton
// while grading — all reduced-motion safe, Signal Desk tokens only.
import { useMemo, useState } from 'react'
import { labsForModule, labStandard, type ModuleLab } from '@/lib/soc/module-labs'
import { evaluateProofGate, type ProofSubmission } from '@/lib/soc/proof-board'
import { ProofBoardPanel } from './proof-board'
import { cn } from '@/lib/utils'

interface Grade { ok: boolean; correct?: boolean; message: string; debrief?: string; remediation?: string; calibration?: number; evidenceQuality?: number; xp?: number }

function ProofGauge({ pct, ok }: { pct: number; ok: boolean }) {
  const r = 16; const c = 2 * Math.PI * r
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" role="img" aria-label={`Proof completeness ${pct}%`} className="shrink-0">
      <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-sd-line" />
      <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, pct)) / 100}
        transform="rotate(-90 22 22)"
        className={cn('transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none', ok ? 'stroke-sd-mint' : 'stroke-sd-cobalt')} />
      <text x="22" y="26" textAnchor="middle" className="fill-sd-sec-strong font-mono text-[10px] font-bold">{pct}%</text>
    </svg>
  )
}

function PivotGraph({ proof }: { proof: ProofSubmission | null }) {
  const kinds = useMemo(() => [...new Set((proof?.board ?? []).map((p) => String(p.sourceKind)))], [proof])
  if (kinds.length === 0) return null
  return (
    <div aria-label="Pinned proof sources graph" className="flex flex-wrap items-center gap-1">
      <span className="rounded-full border border-sd-cobalt/50 px-2 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-text">conclusion</span>
      {kinds.map((k) => (
        <span key={k} className="flex items-center gap-1">
          <span aria-hidden className="h-px w-3 bg-sd-line" />
          <span className="rounded-full border border-sd-line-soft bg-sd-surface px-2 py-0.5 font-mono text-[9px] text-sd-sec">{k}</span>
        </span>
      ))}
    </div>
  )
}

export function ModuleConclusionLab({ module, guideMode }: { module: string; guideMode: string }) {
  const labs = labsForModule(module)
  const [labId, setLabId] = useState<string | null>(null)
  const lab: ModuleLab | undefined = labs.find((l) => l.id === labId) ?? labs[0]
  const [confidence, setConfidence] = useState<number | null>(null)
  const [proof, setProof] = useState<ProofSubmission | null>(null)
  const [grade, setGrade] = useState<Grade | null>(null)
  const [busy, setBusy] = useState(false)
  const guideOn = guideMode === 'learn' || guideMode === 'guided'
  if (!lab) return null
  const gate = evaluateProofGate(proof, lab.severity, lab.seat)
  const std = labStandard(module)
  const pct = gate.ok ? 100 : Math.min(95, Math.round(((gate.items / gate.standard.minItems) + (gate.sources / gate.standard.minSources)) * 50))

  async function submit(choice: string) {
    if (!gate.ok || busy) return
    setBusy(true); setGrade(null)
    try {
      const r = await fetch('/api/soc/action', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'module-lab', labId: lab!.id, choice, confidence, proof }),
      })
      setGrade((await r.json()) as Grade)
    } catch {
      setGrade({ ok: false, message: 'Grading request failed — your proof board is unchanged; retry.' })
    } finally { setBusy(false) }
  }

  return (
    <section data-module-lab={module} aria-label={`${module} conclusion lab`}
      className="space-y-2 rounded-lg border border-sd-line bg-sd-surface/40 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <ProofGauge pct={pct} ok={gate.ok} />
        <div className="min-w-0">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-sd-sec-strong">
            Conclusion lab — check proof before you decide <span className="font-mono text-[9px] text-sd-sec-dim">{lab.seat} role · {lab.estate} · practice data</span>
          </h3>
          <p className="text-[10px] text-sd-sec-dim">Collect proof first, then choose your answer. Goal: {std.conclusion}.</p>
        </div>
        {labs.length > 1 ? (
          <div className="ml-auto flex flex-wrap gap-1" role="tablist" aria-label="Lab exercises">
            {labs.map((l, i) => (
              <button key={l.id} role="tab" aria-selected={l.id === lab.id}
                onClick={() => { setLabId(l.id); setGrade(null); setProof(null); setConfidence(null) }}
                className={cn('rounded border px-2 py-1 text-[10px] font-semibold', l.id === lab.id ? 'border-sd-cobalt/60 text-sd-cobalt-text' : 'border-sd-line-soft text-sd-sec hover:border-sd-cobalt/40')}>
                Exercise {i + 1}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div key={lab.id} className="space-y-2">
        <p className="text-[12px] font-semibold text-sd-sec-strong">{lab.title}</p>
        <p className="text-[11.5px] leading-snug text-sd-sec">{lab.brief}</p>
        {guideOn ? <p data-guide-help className="rounded border border-sd-cobalt/30 bg-sd-cobalt/[0.04] px-2 py-1 text-[10.5px] leading-snug text-sd-cobalt-text">{lab.teach}</p> : null}
        {guideOn ? (
          <details data-guide-help className="rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-[11px] leading-snug text-sd-sec">
            <summary className="cursor-pointer font-bold text-sd-sec-strong">New here? How this works (1 minute)</summary>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li><b>Check:</b> click the check buttons below (identity, host, network…). Each check shows facts.</li>
              <li><b>Sort facts:</b> FOR = looks bad. AGAINST = looks safe / normal. UNKNOWN = not sure yet, check more.</li>
              <li><b>Try to prove yourself wrong:</b> write one safe explanation and check it. This stops guessing.</li>
              <li><b>Decide:</b> set confidence (how sure you are), then pick your answer. Buttons unlock when you have enough proof.</li>
            </ol>
            <p className="mt-1.5"><b>Example:</b> login from a new country (FOR) + user on approved travel (AGAINST) + device unknown (UNKNOWN) → check the device before deciding.</p>
            <p className="mt-1"><b>Common mistakes:</b> deciding from the alert name alone · only collecting FOR facts · picking 100% confidence when unknowns remain.</p>
          </details>
        ) : null}

        <ProofBoardPanel alert={lab.record as Record<string, any>} guideMode={guideMode} confidence={confidence} onChange={setProof} disabled={busy} />
        <PivotGraph proof={proof} />

        <label className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-sd-sec">
          How sure are you? {confidence === null ? '(move the slider)' : `${confidence}%`}
          <input type="range" min={0} max={100} step={5} value={confidence ?? 50} disabled={busy}
            aria-label="Confidence percent"
            onChange={(e) => setConfidence(Number(e.target.value))} className="w-44 accent-sd-cobalt" />
        </label>

        <div className="flex flex-wrap gap-1.5">
          {lab.choices.map((c) => (
            <button key={c} disabled={!gate.ok || busy} onClick={() => void submit(c)}
              title={gate.ok ? 'Submit your answer' : 'Locked: collect proof first'}
              className="rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-left text-[11px] font-semibold text-sd-sec-strong hover:border-sd-cobalt/60 disabled:cursor-not-allowed disabled:opacity-45">
              {c}
            </button>
          ))}
        </div>
        {!gate.ok ? <p className="text-[10px] text-sd-sec-dim">Answer buttons unlock once you pin enough proof above. Proof first, decision second.</p> : null}

        {busy ? (
          <div aria-label="Grading in progress" className="space-y-1.5">
            <div className="h-3 w-2/3 rounded bg-sd-line-soft motion-safe:animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-sd-line-soft motion-safe:animate-pulse" />
          </div>
        ) : null}
        {grade ? (
          <div role="status" className={cn('rounded border px-2.5 py-2 text-[11.5px] leading-snug', grade.correct ? 'border-sd-mint/50 text-sd-mint-text' : 'border-sd-sevhigh-btn/50 text-sd-sevhigh-text')}>
            <p className="font-bold">{grade.message}{grade.xp ? ` +${grade.xp} XP` : ''}</p>
            {grade.debrief ? <p className="mt-1 text-sd-sec-strong"><span className="font-bold">Why:</span> {grade.debrief}</p> : null}
            {grade.remediation ? <p className="mt-1 text-sd-sec"><span className="font-bold">Next:</span> {grade.remediation}</p> : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}
