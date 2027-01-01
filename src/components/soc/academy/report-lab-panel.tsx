'use client'

import { useState } from 'react'
import { CheckCircle2, FileText, RotateCcw, Sparkles, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { REPORT_SCENARIOS, gradeIncidentReport, type ReportGrade } from '@/lib/soc/academy-report-lab'
import { cn } from '@/lib/utils'

export function ReportLabPanel() {
  const [scenarioId, setScenarioId] = useState(REPORT_SCENARIOS[0].id)
  const [draft, setDraft] = useState('')
  const [grade, setGrade] = useState<ReportGrade | null>(null)
  const [showOutline, setShowOutline] = useState(false)

  const scenario = REPORT_SCENARIOS.find((s) => s.id === scenarioId) ?? REPORT_SCENARIOS[0]

  const switchScenario = (id: string) => {
    setScenarioId(id)
    setDraft('')
    setGrade(null)
    setShowOutline(false)
  }

  return (
    <section className="rounded-lg border border-sd-line bg-sd-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sd-line pb-3">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-sd-cobalt" aria-hidden />
            <h3 className="text-[14px] font-semibold text-sd-ink">Incident Report Writing Lab</h3>
            <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-sd-sec-mid">
              Practice · SAL2 / BTL2 / CDSA
            </span>
          </div>
          <p className="mt-1 text-[12px] text-sd-sec-mid">
            Draft an evidence-backed SOC handoff or executive brief. Graded locally against structured reporting criteria (no XP/cert impact).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {REPORT_SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => switchScenario(s.id)}
              className={cn(
                'rounded-md border px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors',
                s.id === scenario.id
                  ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text'
                  : 'border-sd-line bg-sd-surface2 text-sd-sec hover:text-sd-ink',
              )}
            >
              {s.tier} · {s.title.split('—')[0].trim()}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="space-y-2.5">
          <div className="rounded-md border border-sd-line-soft bg-sd-surface2/60 p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-sd-sec-dim">
              Audience: {scenario.audience} · {scenario.alignment}
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-sd-ink">{scenario.brief}</p>
            <ul className="mt-2.5 space-y-1 border-t border-sd-line-soft pt-2 font-mono text-[11px] text-sd-sec-strong">
              {scenario.evidenceFacts.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>

          <textarea
            rows={8}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write BLUF, UTC timeline, scope/blast radius, evidence citations, containment steps, and hardening follow-up..."
            className="w-full rounded-md border border-sd-line bg-sd-bg p-3 text-[12.5px] leading-relaxed text-sd-ink outline-none focus:border-sd-cobalt"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setGrade(gradeIncidentReport(scenario.id, draft))}>
              <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Grade report
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setDraft(''); setGrade(null) }}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Clear
            </Button>
            <button
              type="button"
              onClick={() => setShowOutline((v) => !v)}
              className="ml-auto text-[11.5px] font-medium text-sd-cobalt-text underline underline-offset-2"
            >
              {showOutline ? 'Hide model outline' : 'Show model outline'}
            </button>
          </div>
          {showOutline ? (
            <pre className="whitespace-pre-wrap rounded-md border border-sd-line bg-sd-surface2 p-3 font-mono text-[11px] leading-relaxed text-sd-sec-strong">
              {scenario.modelOutline}
            </pre>
          ) : null}
        </div>

        <div className="space-y-2.5">
          {!grade ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-md border border-dashed border-sd-line bg-sd-surface2/30 p-5 text-center">
              <FileText className="h-5 w-5 text-sd-sec-dim" aria-hidden />
              <p className="mt-2 text-[12.5px] font-medium text-sd-ink">Submit a draft to score all 6 rubric dimensions</p>
              <p className="mt-1 text-[11.5px] text-sd-sec-mid">BLUF · UTC Timeline · Scope · Evidence · Containment · Hardening (pass: 75/100, ≥40 words)</p>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-md border border-sd-line bg-sd-surface2/40 p-3">
              <div className="flex items-center justify-between gap-2 border-b border-sd-line-soft pb-2">
                <div>
                  <p className="text-[13px] font-semibold text-sd-ink">
                    Score: {grade.totalScore}/{grade.maxScore} · <span className={grade.passed ? 'text-sd-mint-text' : 'text-sd-sevmed'}>{grade.passed ? 'PASS' : 'REVISE'}</span>
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-sd-sec-mid">
                    Band: {grade.band} · {grade.wordCount} words
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5">
                {grade.criteria.map((c) => (
                  <li key={c.id} className="rounded border border-sd-line-soft bg-sd-surface px-2.5 py-2 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-medium text-sd-ink">
                        {c.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-sd-mint-text" aria-hidden /> : <XCircle className="h-3.5 w-3.5 text-sd-sevmed" aria-hidden />}
                        {c.label}
                      </span>
                      <span className="font-mono text-[10.5px] tabular-nums text-sd-sec-strong">{c.score}/{c.weight}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-sd-sec-mid">{c.feedback}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
