'use client'

// ============================================================
// After-Action Report view (v17)
// A real SOC habit: after every shift, review what happened,
// what was done, how it went and what improves. The report is a
// fixed light "paper" document (independent of the app theme) so
// it prints identically from light and dark mode. Export PDF via
// the browser print dialog — zero heavy dependencies.
// ============================================================

import { Button } from '@/components/ui/button'
import { FileText, Printer, RefreshCw, ShieldCheck, Wrench, Quote, Loader2, Download, Braces } from 'lucide-react'
import type { AfterActionReport } from '@/lib/soc/after-action'
import { aarReportMd, downloadText } from '@/lib/soc/report-export'
import { REPORT_TEMPLATES, buildReportSkeleton } from '@/lib/soc/report-templates'
import { useState } from 'react'
import { AiButton, useAiTask } from './ai/ai-kit'
import type {  IncidentNarrativeData  } from '@/lib/soc/ai-task-types'
import { useWire, wireFailed, WireError } from './wire-gate' // v211: honest error/retry contract
import { RangeMark } from './logo'

const fmtClock = (iso: string | undefined) => (iso ? new Date(iso).toLocaleTimeString([], { hour12: false }) : '—')
const fmtDay = (iso: string | undefined) => (iso ? new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—')

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="aar-avoid-break rounded-md border border-[#D7E1EA] bg-white px-3 py-2.5">
      <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#526579]">{label}</div>
      <div className={`mt-0.5 font-mono text-xl font-black tabular-nums ${accent ? 'text-[#3661CC]' : 'text-[#172536]'}`}>{value}</div>
    </div>
  )
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="aar-avoid-break mt-6">
      <h2 className="flex items-baseline gap-2 border-b border-[#D7E1EA] pb-1.5 text-[13px] font-black uppercase tracking-[0.18em] text-[#253447]">
        <span className="font-mono text-[10px] text-[#3661CC]">{String(n).padStart(2, '0')}</span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

const VERDICT_STYLE: Record<string, string> = {
  correct: 'bg-[#E7F6EF] text-[#065F46] border-[#BFE3D2]',
  incorrect: 'bg-[#fdeaec] text-[#b42334] border-[#f5c6cd]',
  undecided: 'bg-[#fdf3dd] text-[#8A5F0D] border-[#f0dcae]',
}

export function AarView() {
  const [templateId, setTemplateId] = useState(REPORT_TEMPLATES[0].id)
  // v211: the AAR wire moves to the shared useWire gate — the old loader
  // had `finally` but NO catch, so a failed /api/soc/aar (cold serverless
  // start, 500) threw an unhandled rejection and the view spun forever.
  const aarWire = useWire<AfterActionReport>('/api/soc/aar', { timeoutMs: 12_000 })
  const report = aarWire.data
  const load = aarWire.retry
  const loading = aarWire.loading
  // v41: AI analyst narrative — the manager-voiced story of the shift, printed with the report
  const ai = useAiTask<IncidentNarrativeData>('incident-narrative')

  if (wireFailed(aarWire)) {
    return (
      <WireError
        label="After-Action Report"
        error={aarWire.error ?? 'report service unreachable'}
        onRetry={aarWire.retry}
        note="The report service did not answer — usually a cold serverless start. Auto-retries are already running."
      />
    )
  }

  if (loading && !report) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid">
        <Loader2 className="h-7 w-7 animate-spin text-sd-cobalt-mid" />
        <p className="text-sm">Assembling the after-action review from the shift record…</p>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid">
        <FileText className="h-8 w-8" />
        <p className="text-sm">No shift record yet — run a shift first, then the review assembles itself here.</p>
        <Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry</Button>
      </div>
    )
  }

  const h = report.headline
  const sevRows = Object.entries(report.bySeverity).sort((a, b) => ['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(a[0]) - ['Critical', 'High', 'Medium', 'Low', 'Info'].indexOf(b[0]))

  return (
    <div className="mx-auto max-w-4xl">
      {/* toolbar — screen only */}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink"><FileText className="h-5 w-5 text-sd-cobalt-mid" /> After-Action Report</h1>
          <p className="text-xs text-sd-sec-mid">Post-shift review in the NIST SP 800-61 lessons-learned structure — export it as PDF for the record.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 motion-reduce:animate-none ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <AiButton
            busy={ai.busy}
            label={ai.data ? 'Rewrite narrative' : 'Write AI narrative'}
            onClick={() => void ai.run({ aar: true })}
          />
          {/* v33: take the record with you — Markdown for humans, JSON for tooling */}
          <Button variant="outline" size="sm" onClick={() => downloadText(`after-action-report.md`, aarReportMd(report), 'text/markdown;charset=utf-8')} title="Download the report as Markdown">
            <Download className="mr-1.5 h-3.5 w-3.5" /> .md
          </Button>
          <Button variant="outline" size="sm" onClick={() => downloadText(`after-action-report.json`, JSON.stringify(report, null, 2), 'application/json')} title="Download the raw report data as JSON">
            <Braces className="mr-1.5 h-3.5 w-3.5" /> .json
          </Button>
          <label className="sr-only" htmlFor="aar-report-template">Report template</label>
          <select
            id="aar-report-template"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value as typeof templateId)}
            className="min-h-[44px] rounded-md border border-sd-line bg-sd-surface px-2 py-1.5 text-[12px] text-sd-ink outline-none focus:border-sd-cobalt/60"
          >
            {REPORT_TEMPLATES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <Button
            variant="outline"
            size="sm"
            className="min-h-[44px]"
            onClick={() => downloadText(`${templateId}-template.md`, buildReportSkeleton(templateId, false), 'text/markdown;charset=utf-8')}
            title="Download the selected professional report template with writing prompts and checklist"
          >
            <FileText className="mr-1.5 h-3.5 w-3.5" /> Template
          </Button>
          <Button size="sm" className="bg-sd-cobalt-btn-deep text-sd-on-cobalt hover:bg-sd-cobalt-btn" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-3.5 w-3.5" /> Export PDF
          </Button>
        </div>
      </div>

      {/* the paper document */}
      <article className="aar-print rounded-xl border border-[#D7E1EA] bg-[#F4F7FA] p-7 text-[#172536] shadow-sm print:rounded-none print:border-0 print:shadow-none sm:p-9">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#253447] pb-4">
          <div className="flex items-start gap-3">
            <RangeMark className="mt-0.5 h-10 w-10" />
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#3661CC]">BlueTeamDeck SOC — shift debrief</div>
              <h1 className="mt-1 text-2xl font-black tracking-tight">After-Action Report</h1>
              <p className="mt-1 text-xs text-[#526579]">
                Generated {new Date(report.generatedAt).toLocaleString()} · Analyst rank: <strong>{report.analystRank}</strong>
              </p>
            </div>
          </div>
          <div className="rounded-md border border-[#D7E1EA] bg-white px-3 py-2 text-right font-mono text-[11px] leading-relaxed">
            <div><span className="text-[#526579]">window</span> {report.shift.startedAt ? `${fmtDay(report.shift.startedAt)} ${fmtClock(report.shift.startedAt)}` : '—'} → {report.shift.active ? 'LIVE' : `${fmtDay(report.shift.endedAt)} ${fmtClock(report.shift.endedAt)}`}</div>
            <div><span className="text-[#526579]">duration</span> {report.shift.durationMin != null ? `${report.shift.durationMin} min` : '—'}</div>
            <div><span className="text-[#526579]">status</span> {report.shift.active ? 'shift in progress' : `shift closed (#${report.shift.shiftCount})`}</div>
          </div>
        </header>

        <Section n={1} title="What happened — shift at a glance">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Alerts faced" value={h.alertsInWindow} />
            <Stat label="Triaged" value={h.triaged} />
            {/* v222 P0-8: 0 triaged = NO DATA, never a failing 0% */}
            {h.triaged > 0
              ? <Stat label="Accuracy" value={`${h.accuracy}%`} accent />
              : <Stat label="Accuracy" value="—" />}
            {h.triaged > 0 ? null : (
              <span className="col-span-2 text-[10px] text-[#526579] sm:col-span-3 lg:col-span-6">No scored decisions yet — accuracy and the shift score appear after your first classification.</span>
            )}
            <Stat label="Escalated" value={h.escalations} />
            <Stat label="Incidents" value={`${h.incidentsClosed}/${h.incidentsOpened}`} />
            <Stat label="Mean triage" value={h.meanSecondsToClassify != null ? `${Math.floor(h.meanSecondsToClassify / 60)}m ${h.meanSecondsToClassify % 60}s` : '—'} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px]">
            <span className="rounded border border-[#f5c6cd] bg-[#fdeaec] px-2 py-1 text-[#b42334]">True positives worked: {report.byVerdict.tp}</span>
            <span className="rounded border border-[#BFE3D2] bg-[#E7F6EF] px-2 py-1 text-[#065F46]">False positives closed: {report.byVerdict.fp}</span>
            <span className="rounded border border-[#BFE3D2] bg-[#E7F6EF] px-2 py-1 text-[#065F46]">Benign TPs documented: {report.byVerdict.btp}</span>
            <span className="rounded border border-[#f0dcae] bg-[#fdf3dd] px-2 py-1 text-[#8A5F0D]">Undecided (still open): {h.alertsInWindow - h.triaged}</span>
            {report.byVerdict.undecidedTruePositive > 0 && (
              <span className="rounded border border-[#f5c6cd] bg-[#fdeaec] px-2 py-1 font-bold text-[#b42334]">⚠ {report.byVerdict.undecidedTruePositive} undecided alert(s) were REAL attacks</span>
            )}
          </div>
          {sevRows.length > 0 && (
            <p className="mt-3 text-xs text-[#526579]">Queue composition by severity: {sevRows.map(([s, n]) => `${s} ${n}`).join(' · ')}</p>
          )}
          {/* v24: composite shift score — grade + the four weighted parts */}
          <div className="aar-avoid-break mt-4 flex flex-wrap items-stretch gap-4 rounded-md border border-[#D7E1EA] bg-white p-3.5">
            <div className="flex items-center gap-3">
              <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-md border-2 text-2xl font-black ${report.score.total >= 70 ? 'border-[#065F46] text-[#065F46]' : report.score.total >= 55 ? 'border-[#8A5F0D] text-[#8A5F0D]' : 'border-[#b42334] text-[#b42334]'}`}>{report.score.grade}</div>
              <div>
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#526579]">shift score</div>
                <div className="text-xl font-black tabular-nums">{report.score.total}<span className="text-xs font-bold text-[#526579]">/100</span></div>
                <div className="text-[11px] font-bold">{report.score.label}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              {report.score.parts.map((p) => (
                <div key={p.label}>
                  <div className="flex items-baseline justify-between gap-2 text-[10px]">
                    <span className="font-bold">{p.label} <span className="font-normal text-[#526579]">· {p.weight}% weight</span></span>
                    <span className="font-mono tabular-nums text-[#526579]">{p.earned}/100</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#eaf4ee]">
                    <div className={`h-full rounded-full ${p.earned >= 70 ? 'bg-[#065F46]' : p.earned >= 50 ? 'bg-[#8A5F0D]' : 'bg-[#b42334]'}`} style={{ width: `${Math.max(2, p.earned)}%` }} />
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-[#526579]">{p.note}</div>
                </div>
              ))}
            </div>
          </div>
        </Section>

        <Section n={2} title="What was done — disposition record">
          {report.dispositions.length === 0 ? (
            <p className="text-sm text-[#526579]">No alerts were in scope for this window.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#D7E1EA] bg-white">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[#D7E1EA] bg-[#eaf4ee] font-mono text-[9px] uppercase tracking-wider text-[#526579]">
                    <th className="px-2.5 py-2">Alert</th>
                    <th className="px-2 py-2">Sev</th>
                    <th className="px-2 py-2">Disposition</th>
                    <th className="px-2 py-2">Verdict</th>
                    <th className="px-2 py-2" title="Graded investigation quality — evidence tabs opened, checklist, timeline, containment">Inv.</th>
                    <th className="px-2 py-2">Triage time</th>
                    <th className="px-2 py-2">Handling</th>
                  </tr>
                </thead>
                <tbody>
                  {report.dispositions.slice(0, 30).map((r) => (
                    <tr key={r.id} className="aar-avoid-break border-b border-[#eaf4ee] last:border-0">
                      <td className="max-w-[240px] px-2.5 py-1.5">
                        <div className="truncate font-medium" title={r.title}>{r.title}</div>
                        <div className="font-mono text-[9px] text-[#526579]">{r.id} · {r.type}</div>
                      </td>
                      <td className="px-2 py-1.5 font-mono">{r.severity.slice(0, 4)}</td>
                      <td className="px-2 py-1.5">{r.classification ?? <span className="text-[#8A5F0D]">undecided</span>}</td>
                      <td className="px-2 py-1.5">
                        <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${VERDICT_STYLE[r.verdict]}`}>{r.verdict}</span>
                      </td>
                      <td className="px-2 py-1.5 font-mono tabular-nums">{r.investigationScore != null ? <span className={r.investigationScore >= 70 ? 'font-bold text-[#065F46]' : r.investigationScore >= 50 ? 'text-[#8A5F0D]' : 'text-[#b42334]'}>{r.investigationScore}</span> : '—'}</td>
                      <td className="px-2 py-1.5 font-mono tabular-nums">{r.secondsToClassify != null ? (r.secondsToClassify >= 60 ? `${Math.floor(r.secondsToClassify / 60)}m${r.secondsToClassify % 60}s` : `${r.secondsToClassify}s`) : '—'}</td>
                      <td className="px-2 py-1.5 text-[10px] text-[#526579]">
                        {[r.escalated ? 'escalated' : null, r.contained ? 'containment' : null, r.notes ? `${r.notes} note${r.notes > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.dispositions.length > 30 && (
                <div className="border-t border-[#D7E1EA] bg-[#eaf4ee] px-2.5 py-1.5 text-[10px] text-[#526579]">+ {report.dispositions.length - 30} more rows in the full queue — see the platform record.</div>
              )}
            </div>
          )}
        </Section>

        <Section n={3} title="How it went — incident lifecycle">
          {report.incidents.length === 0 ? (
            <p className="text-sm text-[#526579]">No incidents were opened this window — escalations create incidents automatically when they reach Tier 3.</p>
          ) : (
            <div className="space-y-2">
              {report.incidents.map((i) => (
                <div key={i.id} className="aar-avoid-break rounded-md border border-[#D7E1EA] bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-bold">{i.id} — {i.title}</div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-[#526579]">
                      <span>{i.severity}</span>
                      <span className={`rounded border px-1.5 py-0.5 font-bold uppercase ${i.status === 'Closed' ? VERDICT_STYLE.correct : VERDICT_STYLE.undecided}`}>{i.status}</span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5" aria-hidden>
                    {Array.from({ length: i.phasesTotal }).map((_, idx) => (
                      <span key={idx} className={`h-1.5 flex-1 rounded-full ${idx < i.phasesDone ? 'bg-[#3661CC]' : 'bg-[#ddece2]'}`} />
                    ))}
                    <span className="ml-1.5 font-mono text-[10px] text-[#526579]">{i.phasesDone}/{i.phasesTotal} phases · {i.relatedAlerts} alert(s)</span>
                  </div>
                  {i.lessons && <p className="mt-1.5 text-[11px] italic text-[#526579]">Lessons: {i.lessons}</p>}
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section n={4} title="What improves — coaching notes">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="aar-avoid-break rounded-md border border-[#BFE3D2] bg-[#E7F6EF] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#065F46]"><ShieldCheck className="h-3.5 w-3.5" /> Strengths</div>
              <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed">
                {report.coaching.filter((c) => c.tone === 'strength').map((c, i) => <li key={i} className="flex gap-1.5"><span className="text-[#065F46]">✔</span>{c.text}</li>)}
              </ul>
            </div>
            <div className="aar-avoid-break rounded-md border border-[#f0dcae] bg-[#fdf3dd] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#8A5F0D]"><Wrench className="h-3.5 w-3.5" /> Work on next shift</div>
              <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed">
                {report.coaching.filter((c) => c.tone === 'improve').map((c, i) => <li key={i} className="flex gap-1.5"><span className="text-[#8A5F0D]">→</span>{c.text}</li>)}
              </ul>
            </div>
          </div>
          {report.lessonsLearned.length > 0 && (
            <div className="aar-avoid-break mt-3 rounded-md border border-[#D7E1EA] bg-white p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#253447]"><Quote className="h-3.5 w-3.5" /> Lessons learned (post-incident reviews)</div>
              <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-[#4a4166]">
                {report.lessonsLearned.map((l, i) => <li key={i}>“{l}”</li>)}
              </ul>
            </div>
          )}

          {/* v41: the AI analyst narrative — written from the shift record, prints with the report */}
          {(ai.data || ai.busy || ai.error) ? (
            <div className="aar-avoid-break mt-3 rounded-md border border-[#B9CFE8] bg-[#EEF4FB] p-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#1F4E8C]">
                ✦ AI analyst narrative
                <span className="rounded border border-[#B9CFE8] bg-white px-1.5 py-px font-mono text-[8.5px] font-bold uppercase text-[#526579]">
                  {ai.busy ? 'writing…' : ai.error ? 'unavailable' : ai.source === 'ai' ? 'ai-written' : 'rule-based'}
                </span>
                {ai.error ? (
                  <button className="no-print press text-[10px] font-bold underline underline-offset-2" onClick={() => void ai.run({ aar: true })}>retry</button>
                ) : null}
              </div>
              {ai.busy ? (
                <p className="no-print mt-2 flex items-center gap-2 text-[11.5px] italic text-[#526579]"><Loader2 className="h-3 w-3 animate-spin" /> writing the narrative from the shift record…</p>
              ) : ai.data ? (
                <div className="mt-2 space-y-2 text-[12px] leading-relaxed text-[#253447]">
                  <p>{ai.data.summary}</p>
                  <p><span className="font-bold">How it unfolded.</span> {ai.data.timeline}</p>
                  <p><span className="font-bold">Impact.</span> {ai.data.impact}</p>
                  <p><span className="font-bold">Closure state.</span> {ai.data.containment}</p>
                  {ai.data.recommendations.length ? (
                    <div>
                      <span className="font-bold">Recommendations.</span>
                      <ul className="mt-1 space-y-1">
                        {ai.data.recommendations.map((r, i) => <li key={i}>→ {r}</li>)}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="mt-2 text-[11.5px] italic text-[#8A5F0D]">{ai.error}</p>
              )}
            </div>
          ) : null}
        </Section>

        <Section n={5} title="Recognition & record">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Shift triages" value={`${report.shift.correctDuringShift}/${report.shift.triagedDuringShift}`} accent />
            <Stat label="Lifetime accuracy" value={`${report.metrics.accuracy}%`} />
            <Stat label="MTTD" value={report.metrics.mttdSec != null ? `${report.metrics.mttdSec}s` : '—'} />
            <Stat label="MTTR" value={report.metrics.mttrSec != null ? `${report.metrics.mttrSec}s` : '—'} />
          </div>
          {report.achievements.length > 0 && (
            <p className="mt-2.5 text-[12px] text-[#4a4166]">
              Unlocked this window: {report.achievements.map((a) => a.title).join(' · ')}
            </p>
          )}
        </Section>

        <footer className="mt-7 border-t border-[#D7E1EA] pt-3 text-[10px] leading-relaxed text-[#526579]">
          Structured per the NIST SP 800-61r2 lessons-learned phase: what happened, what was done, how it went, what improves.
          Accuracy counts decided alerts only. “Undecided” alerts remain in the queue for the next shift. Simulation record — BlueTeamDeck SOC Analyst Training Platform.
        </footer>
      </article>
    </div>
  )
}
