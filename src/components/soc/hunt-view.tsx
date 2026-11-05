'use client'

// ============================================================
// Threat Hunt view (v17) — TaHiTI hunting workflow over the live
// simulated estate: Target → Hypothesis → Investigate → Triage.
// The hunt scans the live alert pool for candidates matching the
// hypothesis, the analyst triages each one, and the session ends
// with a documented outcome (TP found / gap documented / benign
// proven) — the PEAK outcome loop.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Crosshair, Loader2, FlaskConical, Ban, CheckCircle2, AlertTriangle, HelpCircle, History, ChevronDown, ChevronUp, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { HuntCandidate, HuntHypothesis, HuntSession } from '@/lib/soc/hunt'
import { useSoc, type HuntSeed } from '@/store/soc-client'

interface HuntWire {
  hypotheses: HuntHypothesis[]
  sessions: HuntSession[]
  active: HuntSession | null
  poolSize: number
}

const KIND_META: Record<string, { label: string; tone: string }> = {
  intel: { label: 'Intel-driven', tone: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
  technique: { label: 'TTP-driven', tone: 'text-violet-300 border-violet-500/40 bg-violet-500/10' },
  anomaly: { label: 'Anomaly-driven', tone: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
  'data-source': { label: 'Data-source-driven', tone: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10' },
}

const OUTCOME_META: Record<string, { label: string; tone: string }> = {
  tp: { label: 'TRUE POSITIVE FOUND', tone: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
  gap: { label: 'DETECTION GAP DOCUMENTED', tone: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
  bp: { label: 'BENIGN PROVEN', tone: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' },
}

const CALL_META = {
  suspicious: { icon: AlertTriangle, tone: 'border-rose-500/50 text-rose-300 hover:bg-rose-500/15' },
  benign: { icon: CheckCircle2, tone: 'border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/15' },
  uncertain: { icon: HelpCircle, tone: 'border-amber-500/50 text-amber-300 hover:bg-amber-500/15' },
} as const

const TAHITI_STEPS = ['Target', 'Hypothesis', 'Investigate', 'Triage']

export function HuntView() {
  const { huntSeed, setHuntSeed, setIoaFocus, setView } = useSoc()
  const [wire, setWire] = useState<HuntWire | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [noteText, setNoteText] = useState('')
  const [openPlan, setOpenPlan] = useState<string | null>(null)
  const [conclusion, setConclusion] = useState('')
  const [outcome, setOutcome] = useState<'tp' | 'gap' | 'bp'>('tp')
  // one-shot seed from IOA Detections ("hunt this behavior") — consumed after the wire loads
  const [seeded, setSeeded] = useState<HuntSeed | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/soc/hunt', { cache: 'no-store' })
      if (res.ok) setWire(await res.json())
    } catch { /* retried by refresh */ }
  }, [])

  useEffect(() => { void load() }, [load])

  // ---- the detection ↔ hunt loop, direction A: an IOA rule seeded this hunt ----
  useEffect(() => {
    if (!wire || !huntSeed) return
    setSeeded(huntSeed)
    setHuntSeed(null)
    if (!wire.active) setOpenPlan(huntSeed.hypothesisId)
    const t = setTimeout(() => document.getElementById(`hyp-${huntSeed.hypothesisId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250)
    return () => clearTimeout(t)
  }, [wire, huntSeed, setHuntSeed])

  const act = useCallback(async (body: Record<string, unknown>, okMsg?: (r: { message: string }) => string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/soc/hunt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const r = await res.json()
      setStatus(r.ok ? (okMsg ? okMsg(r) : r.message) : r.message)
      await load()
      return r.ok
    } finally {
      setBusy(false)
    }
  }, [load])

  if (!wire) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-zinc-500">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
        <p className="text-sm">Loading the hunting workbench…</p>
      </div>
    )
  }

  const active = wire.active

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
            <Crosshair className="h-5 w-5 text-fuchsia-400" /> Threat Hunt
            <span className="rounded border border-fuchsia-500/40 bg-fuchsia-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-fuchsia-300">TaHiTI</span>
          </h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-zinc-500">
            Hunt what no rule caught: pick a targeted hypothesis, investigate it against the <strong className="text-zinc-300">live estate</strong> ({wire.poolSize} alerts in the pool),
            triage every candidate, and close with a documented outcome — the loop that separates Tier 3 from Tier 2.
          </p>
        </div>
      </header>

      {status ? (
        <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3.5 py-2.5 text-xs text-violet-200">{status}</div>
      ) : null}

      {/* one-shot banner: seeded from the IOA rule pack */}
      {seeded ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-3.5 py-2.5 text-xs text-fuchsia-800 dark:text-fuchsia-200">
          <Crosshair className="h-4 w-4 shrink-0" />
          <span className="font-bold">Hunt seeded from IOA rule:</span>
          <span className="min-w-0 flex-1 text-fuchsia-800/90 dark:text-fuchsia-200/85">
            {seeded.fromRule}{active
              ? ' — close the active hunt first; the matching hypothesis stays highlighted in the catalog below.'
              : ' — the matching hypothesis is highlighted below. Rules sequence what they know; hunting finds what no rule catches yet.'}
          </span>
          <button aria-label="Dismiss seed note" className="shrink-0 text-fuchsia-600/70 transition-colors hover:text-fuchsia-800 dark:text-fuchsia-300/60 dark:hover:text-fuchsia-200" onClick={() => setSeeded(null)}><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : null}

      {/* ---------------- active hunt ---------------- */}
      {active ? (
        <div className="space-y-4 rounded-xl border border-fuchsia-500/30 bg-zinc-900/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FlaskConical className="h-5 w-5 text-fuchsia-400" />
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-fuchsia-300">hunt {active.id} · in progress</div>
                <h2 className="text-sm font-bold text-zinc-100">{active.title}</h2>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {TAHITI_STEPS.map((s, i) => (
                <span key={s} className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
                  i === 2 ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-500/50' : 'bg-zinc-800/60 text-zinc-500',
                )}>{s}</span>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            {/* candidates */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Candidates from the live pool ({active.candidates.length})</h3>
                <span className="text-[10px] text-zinc-600">{active.findings.length} triaged</span>
              </div>
              {active.candidates.length === 0 ? (
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-6 text-center text-xs text-zinc-500">
                  No live-pool activity matches this hypothesis right now — that is a legitimate hunt result. Close the hunt as <span className="text-emerald-300">benign proven</span> and record the baseline you checked.
                </div>
              ) : (
                <div className="max-h-[430px] space-y-2 overflow-y-auto pr-1">
                  {active.candidates.map((c: HuntCandidate) => {
                    const f = active.findings.find((x) => x.alertId === c.alertId)
                    return (
                      <div key={c.alertId} className={cn(
                        'rounded-lg border bg-zinc-950/40 p-3 transition-colors',
                        f?.call === 'suspicious' ? 'border-rose-500/40' : f?.call === 'benign' ? 'border-emerald-500/30' : f?.call === 'uncertain' ? 'border-amber-500/30' : 'border-zinc-800',
                      )}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold text-zinc-200">{c.title}</div>
                            <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                              {c.alertId} · {c.source} · {c.type}{c.attackId ? ` · ATT&CK ${c.attackId}` : ''} · {new Date(c.createdAt).toLocaleTimeString([], { hour12: false })}
                            </div>
                            <div className="mt-1 text-[11px] italic text-fuchsia-300/80">match: {c.reason}</div>
                            {f?.note ? <div className="mt-1 text-[11px] text-zinc-400">note: {f.note}</div> : null}
                          </div>
                          <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase', c.severity === 'Critical' ? 'border-rose-500/50 text-rose-300' : c.severity === 'High' ? 'border-amber-500/50 text-amber-300' : 'border-zinc-700 text-zinc-400')}>{c.severity}</span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {(Object.keys(CALL_META) as Array<keyof typeof CALL_META>).map((call) => {
                            const M = CALL_META[call]
                            const chosen = f?.call === call
                            return (
                              <button
                                key={call}
                                disabled={busy}
                                onClick={() => { if (chosen) { void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call, note: f?.note ?? '' }) } else { setNoteFor(noteFor === c.alertId ? null : c.alertId); setNoteText(f?.note ?? '') } }}
                                className={cn('inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50', M.tone, chosen && 'opacity-100 ring-1 ring-current')}
                              >
                                <M.icon className="h-3 w-3" /> {call}{chosen ? ' ✓' : ''}
                              </button>
                            )
                          })}
                          {f ? <span className="ml-auto font-mono text-[9px] uppercase text-zinc-600">triaged {new Date(f.at).toLocaleTimeString([], { hour12: false })}</span> : null}
                        </div>
                        {noteFor === c.alertId ? (
                          <div className="mt-2 flex gap-1.5">
                            <input
                              value={noteText}
                              onChange={(e) => setNoteText(e.target.value)}
                              placeholder="Why this call? (hunt note — goes in the report)"
                              className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:border-fuchsia-500/50 focus:outline-none"
                            />
                            <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" disabled={busy}
                              onClick={() => { void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call: 'suspicious', note: noteText }).then(() => setNoteFor(null)) }}>
                              Save as suspicious
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" disabled={busy}
                              onClick={() => { void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call: 'benign', note: noteText }).then(() => setNoteFor(null)) }}>
                              Save as benign
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" disabled={busy}
                              onClick={() => { void act({ type: 'finding', huntId: active.id, alertId: c.alertId, call: 'uncertain', note: noteText }).then(() => setNoteFor(null)) }}>
                              Save as uncertain
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* hypothesis + close panel */}
            <div className="space-y-3">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">hypothesis under test</div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-300">{wire.hypotheses.find((h) => h.id === active.hypothesisId)?.statement}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {wire.hypotheses.find((h) => h.id === active.hypothesisId)?.dataSources.map((d) => (
                    <span key={d} className="rounded bg-zinc-800/70 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">{d}</span>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">close the hunt — the PEAK outcome loop</div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {([['tp', 'TP found'], ['gap', 'Gap found'], ['bp', 'Benign proven']] as const).map(([v, label]) => (
                    <button key={v} onClick={() => setOutcome(v)}
                      className={cn('rounded border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
                        outcome === v ? OUTCOME_META[v].tone + ' ring-1 ring-current' : 'border-zinc-700 text-zinc-400 hover:border-zinc-500')}>
                      {label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={conclusion}
                  onChange={(e) => setConclusion(e.target.value)}
                  rows={4}
                  placeholder="Hunt report conclusion: what the hunt found, what it ruled out (baseline checked), and any detection gap to hand to engineering…"
                  className="mt-2 w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:border-fuchsia-500/50 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Button variant="ghost" size="sm" className="text-[10px] text-zinc-500" disabled={busy}
                    onClick={() => void act({ type: 'abandon', huntId: active.id }).then(() => { setConclusion(''); })}>
                    <Ban className="mr-1 h-3 w-3" /> Abandon
                  </Button>
                  <Button size="sm" className="bg-fuchsia-600 text-white hover:bg-fuchsia-500" disabled={busy || conclusion.trim().length < 30}
                    onClick={() => void act({ type: 'close', huntId: active.id, conclusion, outcome }).then(() => setConclusion(''))}>
                    Close hunt & file report
                  </Button>
                </div>
                {conclusion.trim().length > 0 && conclusion.trim().length < 30 && (
                  <p className="mt-1 text-[10px] text-amber-400/80">{30 - conclusion.trim().length} more characters — a hunt report must be actionable.</p>
                )}
                {outcome === 'gap' ? (() => {
                  const hyp = wire.hypotheses.find((h) => h.id === active.hypothesisId)
                  return (
                    <div className="mt-2 rounded-md border border-amber-500/25 bg-amber-500/5 px-2.5 py-2">
                      <div className="text-[10px] leading-relaxed text-amber-800 dark:text-amber-200/90">
                        <span className="font-bold uppercase tracking-wider">the loop:</span> a documented gap becomes tomorrow&apos;s detection — hand it to the IOA rule pack
                        {hyp?.attackId ? <> and check which rules already cover <span className="font-mono">{hyp.attackId}</span></> : null}.
                      </div>
                      <Button size="sm" variant="outline" className="mt-1.5 h-6 border-amber-500/50 px-2 text-[10px] text-amber-700 hover:bg-amber-500/15 dark:text-amber-300" disabled={busy}
                        onClick={() => {
                          setIoaFocus({ hypothesisId: active.hypothesisId, technique: hyp?.attackId ?? '', fromHunt: active.id, huntTitle: active.title })
                          setView('detections')
                        }}>
                        Hand gap to detection engineering →
                      </Button>
                    </div>
                  )
                })() : null}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ---------------- hypothesis catalog ---------------- */
        <div>
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Targeted hypotheses</h2>
            <span className="rounded bg-zinc-800/70 px-2 py-0.5 font-mono text-[9px] uppercase text-zinc-500">pick one → hunt runs against the live pool</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {wire.hypotheses.map((h) => {
              const km = KIND_META[h.kind]
              const done = wire.sessions.filter((s) => s.hypothesisId === h.id && s.status === 'closed').length
              return (
                <div key={h.id} id={`hyp-${h.id}`} className={cn('flex flex-col rounded-xl border bg-zinc-900/50 p-4 transition-colors hover:border-fuchsia-500/40', seeded?.hypothesisId === h.id ? 'border-fuchsia-500/60 ring-1 ring-fuchsia-500/40' : 'border-zinc-800')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide', km.tone)}>{km.label}</span>
                    {h.attackId ? <span className="font-mono text-[10px] text-zinc-500">{h.attackId}</span> : null}
                  </div>
                  <h3 className="mt-2 text-[13px] font-bold leading-snug text-zinc-100">{h.title}</h3>
                  <p className="mt-1.5 flex-1 text-[11px] leading-relaxed text-zinc-400">{h.statement}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {h.dataSources.slice(0, 3).map((d) => (
                      <span key={d} className="rounded bg-zinc-800/70 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">{d}</span>
                    ))}
                  </div>
                  <button
                    className="mt-2 flex items-center gap-1 text-left text-[10px] font-semibold text-cyan-300/80 hover:text-cyan-200"
                    onClick={() => setOpenPlan(openPlan === h.id ? null : h.id)}
                  >
                    {openPlan === h.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    query plan ({h.queryPlan.length}) & benign baseline
                  </button>
                  {openPlan === h.id ? (
                    <div className="mt-2 space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5">
                      {h.queryPlan.map((q, i) => (
                        <pre key={i} className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[9.5px] leading-relaxed text-cyan-200/90">{q}</pre>
                      ))}
                      <p className="border-t border-zinc-800 pt-1.5 text-[10px] leading-relaxed text-amber-200/80"><span className="font-bold uppercase">benign baseline:</span> {h.baseline}</p>
                    </div>
                  ) : null}
                  <div className="mt-3 flex items-center justify-between">
                    {done > 0 ? <span className="font-mono text-[9px] uppercase text-zinc-600">{done} closed hunt{done > 1 ? 's' : ''}</span> : <span />}
                    <Button size="sm" variant="outline" className="border-fuchsia-500/50 text-[11px] text-fuchsia-300 hover:bg-fuchsia-500/15" disabled={busy}
                      onClick={() => void act({ type: 'start', hypothesisId: h.id })}>
                      <Crosshair className="mr-1 h-3 w-3" /> Start hunt
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ---------------- hunt archive ---------------- */}
      {wire.sessions.filter((s) => s.status !== 'active').length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400"><History className="h-3.5 w-3.5" /> Hunt archive</h2>
          <div className="space-y-2">
            {wire.sessions.filter((s) => s.status !== 'active').map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-zinc-800 bg-zinc-950/40 px-3.5 py-2.5">
                <span className="font-mono text-[11px] font-bold text-zinc-300">{s.id}</span>
                <span className="min-w-0 flex-1 truncate text-[12px] text-zinc-400">{s.title}</span>
                {s.outcome ? (
                  <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', OUTCOME_META[s.outcome].tone)}>{OUTCOME_META[s.outcome].label}</span>
                ) : s.status === 'abandoned' ? (
                  <span className="rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-500">abandoned</span>
                ) : null}
                {s.outcome === 'gap' ? (
                  <button className="rounded border border-amber-500/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
                    title="Open the IOA rule pack on this hunt's technique — which rules cover it, and what's missing"
                    onClick={() => {
                      setIoaFocus({ hypothesisId: s.hypothesisId, technique: wire.hypotheses.find((h) => h.id === s.hypothesisId)?.attackId ?? '', fromHunt: s.id, huntTitle: s.title })
                      setView('detections')
                    }}>
                    → IOA pack
                  </button>
                ) : null}
                <span className="font-mono text-[9px] text-zinc-600">{s.candidates.length} cand · {s.findings.length} triaged</span>
                {s.conclusion ? <p className="w-full text-[11px] italic leading-relaxed text-zinc-500">“{s.conclusion}”</p> : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
