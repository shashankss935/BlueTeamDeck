'use client'

// ============================================================
// After-Action Report view (v17)
// A real SOC habit: after every shift, review what happened,
// what was done, how it went and what improves. The report is a
// fixed light "paper" document (independent of the app theme) so
// it prints identically from light and dark mode. Export PDF via
// the browser print dialog — zero heavy dependencies.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileText, Printer, RefreshCw, ShieldCheck, Wrench, Quote, Loader2 } from 'lucide-react'
import type { AfterActionReport } from '@/lib/soc/after-action'

const fmtClock = (iso: string | undefined) => (iso ? new Date(iso).toLocaleTimeString([], { hour12: false }) : '—')
const fmtDay = (iso: string | undefined) => (iso ? new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—')

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="aar-avoid-break rounded-md border border-[#d8d0ee] bg-white px-3 py-2.5">
      <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#8478ab]">{label}</div>
      <div className={`mt-0.5 font-mono text-xl font-black tabular-nums ${accent ? 'text-[#7c3aed]' : 'text-[#2a2440]'}`}>{value}</div>
    </div>
  )
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="aar-avoid-break mt-6">
      <h2 className="flex items-baseline gap-2 border-b border-[#d8d0ee] pb-1.5 text-[13px] font-black uppercase tracking-[0.18em] text-[#3d3560]">
        <span className="font-mono text-[10px] text-[#7c3aed]">{String(n).padStart(2, '0')}</span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

const VERDICT_STYLE: Record<string, string> = {
  correct: 'bg-[#e5f5ec] text-[#1a7a4a] border-[#bfe6d0]',
  incorrect: 'bg-[#fdeaec] text-[#b42334] border-[#f5c6cd]',
  undecided: 'bg-[#fdf3dd] text-[#96690f] border-[#f0dcae]',
}

export function AarView() {
  const [report, setReport] = useState<AfterActionReport | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/soc/aar', { cache: 'no-store' })
      if (res.ok) setReport(await res.json())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  if (loading && !report) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-zinc-500">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
        <p className="text-sm">Assembling the after-action review from the shift record…</p>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-zinc-500">
        <FileText className="h-8 w-8" />
        <p className="text-sm">Report unavailable — is the engine running?</p>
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
          <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100"><FileText className="h-5 w-5 text-violet-400" /> After-Action Report</h1>
          <p className="text-xs text-zinc-500">Post-shift review in the NIST SP 800-61 lessons-learned structure — export it as PDF for the record.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" className="bg-violet-600 text-white hover:bg-violet-500" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-3.5 w-3.5" /> Export PDF
          </Button>
        </div>
      </div>

      {/* the paper document */}
      <article className="aar-print rounded-xl border border-[#d8d0ee] bg-[#f7f5fd] p-7 text-[#2a2440] shadow-sm print:rounded-none print:border-0 print:shadow-none sm:p-9">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#3d3560] pb-4">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.3em] text-[#7c3aed]">CyberRange SOC — shift debrief</div>
            <h1 className="mt-1 text-2xl font-black tracking-tight">After-Action Report</h1>
            <p className="mt-1 text-xs text-[#6b6191]">
              Generated {new Date(report.generatedAt).toLocaleString()} · Analyst rank: <strong>{report.analystRank}</strong>
            </p>
          </div>
          <div className="rounded-md border border-[#d8d0ee] bg-white px-3 py-2 text-right font-mono text-[11px] leading-relaxed">
            <div><span className="text-[#8478ab]">window</span> {report.shift.startedAt ? `${fmtDay(report.shift.startedAt)} ${fmtClock(report.shift.startedAt)}` : '—'} → {report.shift.active ? 'LIVE' : `${fmtDay(report.shift.endedAt)} ${fmtClock(report.shift.endedAt)}`}</div>
            <div><span className="text-[#8478ab]">duration</span> {report.shift.durationMin != null ? `${report.shift.durationMin} min` : '—'}</div>
            <div><span className="text-[#8478ab]">status</span> {report.shift.active ? 'shift in progress' : `shift closed (#${report.shift.shiftCount})`}</div>
          </div>
        </header>

        <Section n={1} title="What happened — shift at a glance">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Alerts faced" value={h.alertsInWindow} />
            <Stat label="Triaged" value={h.triaged} />
            <Stat label="Accuracy" value={`${h.accuracy}%`} accent />
            <Stat label="Escalated" value={h.escalations} />
            <Stat label="Incidents" value={`${h.incidentsClosed}/${h.incidentsOpened}`} />
            <Stat label="Mean triage" value={h.meanSecondsToClassify != null ? `${Math.floor(h.meanSecondsToClassify / 60)}m ${h.meanSecondsToClassify % 60}s` : '—'} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px]">
            <span className="rounded border border-[#f5c6cd] bg-[#fdeaec] px-2 py-1 text-[#b42334]">True positives worked: {report.byVerdict.tp}</span>
            <span className="rounded border border-[#bfe6d0] bg-[#e5f5ec] px-2 py-1 text-[#1a7a4a]">False positives closed: {report.byVerdict.fp}</span>
            <span className="rounded border border-[#bfe6d0] bg-[#e5f5ec] px-2 py-1 text-[#1a7a4a]">Benign TPs documented: {report.byVerdict.btp}</span>
            <span className="rounded border border-[#f0dcae] bg-[#fdf3dd] px-2 py-1 text-[#96690f]">Undecided (still open): {h.alertsInWindow - h.triaged}</span>
            {report.byVerdict.undecidedTruePositive > 0 && (
              <span className="rounded border border-[#f5c6cd] bg-[#fdeaec] px-2 py-1 font-bold text-[#b42334]">⚠ {report.byVerdict.undecidedTruePositive} undecided alert(s) were REAL attacks</span>
            )}
          </div>
          {sevRows.length > 0 && (
            <p className="mt-3 text-xs text-[#6b6191]">Queue composition by severity: {sevRows.map(([s, n]) => `${s} ${n}`).join(' · ')}</p>
          )}
          {/* v24: composite shift score — grade + the four weighted parts */}
          <div className="aar-avoid-break mt-4 flex flex-wrap items-stretch gap-4 rounded-md border border-[#d8d0ee] bg-white p-3.5">
            <div className="flex items-center gap-3">
              <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-md border-2 text-2xl font-black ${report.score.total >= 70 ? 'border-[#1a7a4a] text-[#1a7a4a]' : report.score.total >= 55 ? 'border-[#96690f] text-[#96690f]' : 'border-[#b42334] text-[#b42334]'}`}>{report.score.grade}</div>
              <div>
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#8478ab]">shift score</div>
                <div className="text-xl font-black tabular-nums">{report.score.total}<span className="text-xs font-bold text-[#8478ab]">/100</span></div>
                <div className="text-[11px] font-bold">{report.score.label}</div>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              {report.score.parts.map((p) => (
                <div key={p.label}>
                  <div className="flex items-baseline justify-between gap-2 text-[10px]">
                    <span className="font-bold">{p.label} <span className="font-normal text-[#8478ab]">· {p.weight}% weight</span></span>
                    <span className="font-mono tabular-nums text-[#6b6191]">{p.earned}/100</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#efeaf9]">
                    <div className={`h-full rounded-full ${p.earned >= 70 ? 'bg-[#1a7a4a]' : p.earned >= 50 ? 'bg-[#96690f]' : 'bg-[#b42334]'}`} style={{ width: `${Math.max(2, p.earned)}%` }} />
                  </div>
                  <div className="mt-0.5 text-[9.5px] text-[#6b6191]">{p.note}</div>
                </div>
              ))}
            </div>
          </div>
        </Section>

        <Section n={2} title="What was done — disposition record">
          {report.dispositions.length === 0 ? (
            <p className="text-sm text-[#6b6191]">No alerts were in scope for this window.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-[#d8d0ee] bg-white">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[#d8d0ee] bg-[#efeaf9] font-mono text-[9px] uppercase tracking-wider text-[#6b6191]">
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
                    <tr key={r.id} className="aar-avoid-break border-b border-[#efeaf9] last:border-0">
                      <td className="max-w-[240px] px-2.5 py-1.5">
                        <div className="truncate font-medium" title={r.title}>{r.title}</div>
                        <div className="font-mono text-[9px] text-[#8478ab]">{r.id} · {r.type}</div>
                      </td>
                      <td className="px-2 py-1.5 font-mono">{r.severity.slice(0, 4)}</td>
                      <td className="px-2 py-1.5">{r.classification ?? <span className="text-[#96690f]">undecided</span>}</td>
                      <td className="px-2 py-1.5">
                        <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${VERDICT_STYLE[r.verdict]}`}>{r.verdict}</span>
                      </td>
                      <td className="px-2 py-1.5 font-mono tabular-nums">{r.investigationScore != null ? <span className={r.investigationScore >= 70 ? 'font-bold text-[#1a7a4a]' : r.investigationScore >= 50 ? 'text-[#96690f]' : 'text-[#b42334]'}>{r.investigationScore}</span> : '—'}</td>
                      <td className="px-2 py-1.5 font-mono tabular-nums">{r.secondsToClassify != null ? (r.secondsToClassify >= 60 ? `${Math.floor(r.secondsToClassify / 60)}m${r.secondsToClassify % 60}s` : `${r.secondsToClassify}s`) : '—'}</td>
                      <td className="px-2 py-1.5 text-[10px] text-[#6b6191]">
                        {[r.escalated ? 'escalated' : null, r.contained ? 'containment' : null, r.notes ? `${r.notes} note${r.notes > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.dispositions.length > 30 && (
                <div className="border-t border-[#d8d0ee] bg-[#efeaf9] px-2.5 py-1.5 text-[10px] text-[#6b6191]">+ {report.dispositions.length - 30} more rows in the full queue — see the platform record.</div>
              )}
            </div>
          )}
        </Section>

        <Section n={3} title="How it went — incident lifecycle">
          {report.incidents.length === 0 ? (
            <p className="text-sm text-[#6b6191]">No incidents were opened this window — escalations create incidents automatically when they reach Tier 3.</p>
          ) : (
            <div className="space-y-2">
              {report.incidents.map((i) => (
                <div key={i.id} className="aar-avoid-break rounded-md border border-[#d8d0ee] bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[13px] font-bold">{i.id} — {i.title}</div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-[#8478ab]">
                      <span>{i.severity}</span>
                      <span className={`rounded border px-1.5 py-0.5 font-bold uppercase ${i.status === 'Closed' ? VERDICT_STYLE.correct : VERDICT_STYLE.undecided}`}>{i.status}</span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5" aria-hidden>
                    {Array.from({ length: i.phasesTotal }).map((_, idx) => (
                      <span key={idx} className={`h-1.5 flex-1 rounded-full ${idx < i.phasesDone ? 'bg-[#7c3aed]' : 'bg-[#e2daf4]'}`} />
                    ))}
                    <span className="ml-1.5 font-mono text-[10px] text-[#6b6191]">{i.phasesDone}/{i.phasesTotal} phases · {i.relatedAlerts} alert(s)</span>
                  </div>
                  {i.lessons && <p className="mt-1.5 text-[11px] italic text-[#6b6191]">Lessons: {i.lessons}</p>}
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section n={4} title="What improves — coaching notes">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="aar-avoid-break rounded-md border border-[#bfe6d0] bg-[#e5f5ec] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#1a7a4a]"><ShieldCheck className="h-3.5 w-3.5" /> Strengths</div>
              <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed">
                {report.coaching.filter((c) => c.tone === 'strength').map((c, i) => <li key={i} className="flex gap-1.5"><span className="text-[#1a7a4a]">✔</span>{c.text}</li>)}
              </ul>
            </div>
            <div className="aar-avoid-break rounded-md border border-[#f0dcae] bg-[#fdf3dd] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#96690f]"><Wrench className="h-3.5 w-3.5" /> Work on next shift</div>
              <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed">
                {report.coaching.filter((c) => c.tone === 'improve').map((c, i) => <li key={i} className="flex gap-1.5"><span className="text-[#96690f]">→</span>{c.text}</li>)}
              </ul>
            </div>
          </div>
          {report.lessonsLearned.length > 0 && (
            <div className="aar-avoid-break mt-3 rounded-md border border-[#d8d0ee] bg-white p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#3d3560]"><Quote className="h-3.5 w-3.5" /> Lessons learned (post-incident reviews)</div>
              <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-[#4a4166]">
                {report.lessonsLearned.map((l, i) => <li key={i}>“{l}”</li>)}
              </ul>
            </div>
          )}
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

        <footer className="mt-7 border-t border-[#d8d0ee] pt-3 text-[10px] leading-relaxed text-[#8478ab]">
          Structured per the NIST SP 800-61r2 lessons-learned phase: what happened, what was done, how it went, what improves.
          Accuracy counts decided alerts only. “Undecided” alerts remain in the queue for the next shift. Simulation record — CyberRange SOC Analyst Training Platform.
        </footer>
      </article>
    </div>
  )
}
