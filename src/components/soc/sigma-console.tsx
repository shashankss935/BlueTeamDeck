'use client'

// ============================================================
// sigma-console.tsx — v202: the LIVE Sigma bench (third member of
// the detection-engineering family):
//   • Sigma Lab (DET-401 lessons)     — canned events, teaching YAML
//   • IOA Detections                  — the platform's fixed rule set
//   • Sigma Console (this)             — YOUR rule against the LIVE board
//
// Loop: write a Sigma YAML → POST /api/soc/sigma → see which live
// alerts fire (and why — selection + field trace per row) → tune.
// Below it: the ATT&CK coverage matrix — IOA rules, your Sigma rules
// (saved rules carry attack.tXXXX tags), and the template catalog,
// with the zero-coverage GAPS surfaced first. That join answers the
// question a maturing SOC actually asks: not "did we detect this
// alert" but "which techniques would we MISS".
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Play, ShieldAlert, ShieldCheck, Sparkles, TrendingUp, Bug, Save, FolderOpen, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSoc } from '@/store/soc-client'
import { parseSigmaYaml } from '@/lib/soc/sigma-rule'
import type { SigmaRule } from '@/lib/soc/sigma-rule'
// v215 (A6): coverage is fetched from the API (server computes the
// matrix — the template catalogue never enters the client bundle).
import type { CoverageReport } from '@/lib/soc/sigma-ops'
import { saveDraft, loadDraft, clearDraft } from './module-boundary'

/* ---------------- saved rules (localStorage, IOA-config style) ---------------- */

const SAVED_KEY = 'SigmaConsole.saved.v1'
const MAX_SAVED = 12

interface SavedRule { title: string; yaml: string; tags: string[]; at: number }

function loadSaved(): SavedRule[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY)
    if (!raw) return []
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x) => x && typeof x.yaml === 'string').slice(0, MAX_SAVED) : []
  } catch { return [] }
}

/* ---------------- API result shapes ---------------- */

interface FiredRow { alert: { id: string; title: string; type: string; source: string; severity: string; srcIP: string; dstIP: string; hostname?: string; username?: string; mitreId?: string; mitreName?: string; createdAt: string }; why: string[] }

interface RunResponse { ok: true; rule: { title: string; level: string }; fired: FiredRow[]; firedCount: number; silentCount: number; condError?: string; evaluatedAt: string }

/* ---------------- starter rule — deliberately imperfect ---------------- */

const STARTER = `title: Live-board PowerShell encoded launcher hunt
status: experimental
description: fire on encoded PowerShell-style behavior anywhere on the live board
logsource:
  category: process_creation
  product: windows
detection:
  sel_encoded:
    raw_log|re: -enc(odedcommand)?[a-z0-9+/=]{8,}
  sel_psh:
    title|contains: powershell
  condition: sel_psh
falsepositives:
  - legitimate admin scripts
level: high
tags:
  - attack.execution
  - attack.t1059.001
`

export function SigmaConsole() {
  const alerts = useSoc((s) => s.alerts)
  const [yaml, setYaml] = useState(() => loadDraft('sigma') ?? STARTER)
  const [run, setRun] = useState<RunResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedRule[]>([])
  const [coverage, setCoverage] = useState<CoverageReport | null>(null)
  const [showGapsOnly, setShowGapsOnly] = useState(true)

  useEffect(() => { setSaved(loadSaved()) }, [])

  const parsedPreview = useMemo(() => parseSigmaYaml(yaml), [yaml])

  /* ---- the run: server matches against the LIVE board (not the canned sets) ---- */
  const fire = useCallback(async () => {
    setRunning(true); setError(null)
    clearDraft('sigma') // v222 P0-1: a clean run clears the crash-recovery draft
    try {
      const r = await fetch('/api/soc/sigma', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ yaml }),
      })
      const j = await r.json()
      if (!r.ok) { setError((j.errors ?? [j.error ?? 'rule rejected']).join(' · ')); setRun(null) }
      else setRun(j as RunResponse)
    } catch (e) {
      setError(String(e))
    } finally { setRunning(false) }
  }, [yaml])

  /* ---- coverage: overlaid matrix from the API (saved-rule tags ride
       the POST; the server joins them against the catalogue) ---- */
  useEffect(() => {
    let alive = true
    fetch('/api/soc/sigma', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rules: saved.map((s) => ({ title: s.title, tags: s.tags })) }),
    }).then(async (r) => {
      const j = await r.json()
      if (!alive || !j?.ok) return
      setCoverage(j.coverage as CoverageReport)
    }).catch(() => { /* the matrix is non-critical UI */ })
    return () => { alive = false }
    // recompute when the saved set changes (tags change coverage)
  }, [saved])

  const saveRule = () => {
    if (!parsedPreview.ok || !parsedPreview.rule) return
    const r: SavedRule = { title: parsedPreview.rule.title, yaml, tags: parsedPreview.rule.tags ?? [], at: Date.now() }
    const next = [r, ...loadSaved().filter((x) => x.yaml !== yaml)].slice(0, MAX_SAVED)
    localStorage.setItem(SAVED_KEY, JSON.stringify(next))
    setSaved(next)
  }

  const rows = useMemo(() => {
    if (!coverage) return []
    // v222 P0-1: the coverage API ships the gap FLAG on every technique
    // but not a separate gaps ARRAY — derive gaps locally so the table
    // never reads undefined (the 6/6-crash class this fix kills), and
    // stay forward-compatible with a payload that does carry gaps.
    const gaps = Array.isArray(coverage.gaps) ? coverage.gaps : coverage.techniques.filter((t) => t.gap)
    return showGapsOnly ? gaps : coverage.techniques
  }, [coverage, showGapsOnly])

  return (
    <div className="space-y-4">
      <header>
        <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink">
          <Sparkles className="h-5 w-5 text-sd-cobalt-mid" /> Sigma Console
        </h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-sd-sec">
          Write a Sigma rule, fire it against the <span className="font-semibold text-sd-ink-2">live board</span> ({alerts.length} alerts in the window), and tune it on real traffic —
          the same write-run-tune loop the Lab teaches, now on the stream the engine is actually producing. Below: the ATT&amp;CK coverage join that tells you which techniques you would <span className="font-semibold text-sd-sevcrit-soft">miss</span>.
        </p>
      </header>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* ---- editor ---- */}
        <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span data-soc-guide="ioa.sigma-editor" className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">rule (YAML) — fires against the live window</span>
            <div className="flex gap-1.5">
              <button onClick={saveRule} disabled={!parsedPreview.ok}
                className="inline-flex min-h-[24px] items-center gap-1 rounded border border-sd-line-soft px-1.5 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sec-strong disabled:opacity-40">
                <Save className="h-2.5 w-2.5" /> save
              </button>
              <button onClick={() => setYaml(STARTER)}
                className="inline-flex min-h-[24px] items-center gap-1 rounded border border-sd-line-soft px-1.5 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sec-strong">
                reset
              </button>
            </div>
          </div>
          <textarea
            value={yaml}
            onChange={(e) => { const v = e.target.value; setYaml(v); saveDraft('sigma', v) }}
            spellCheck={false}
            rows={18}
            className="w-full rounded-lg border border-sd-line-soft bg-sd-base/80 p-3 font-mono text-[11px] leading-relaxed text-sd-ink-2 focus:border-sd-cobalt/60 focus:outline-none"
          />
          {parsedPreview.ok ? (
            <p className="mt-1.5 font-mono text-[9.5px] text-sd-mint">
              parsed ✓ · {Object.keys(parsedPreview.rule?.detection.selections ?? {}).length} selection(s) · condition: {parsedPreview.rule?.detection.condition}
            </p>
          ) : (
            <ul className="mt-1.5 space-y-0.5">
              {parsedPreview.errors.slice(0, 4).map((e, i) => (
                <li key={i} className="font-mono text-[9.5px] text-sd-sevcrit">✗ {e}</li>
              ))}
            </ul>
          )}
          {saved.length ? (
            <div className="mt-2 border-t border-sd-line pt-2">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">saved rules ({saved.length}/{MAX_SAVED})</span>
                <button onClick={() => { localStorage.removeItem(SAVED_KEY); setSaved([]) }}
                  className="inline-flex items-center gap-1 text-[9px] font-bold uppercase text-sd-sec-mid hover:text-sd-sevcrit">
                  <Trash2 className="h-2.5 w-2.5" /> clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {saved.map((s, i) => (
                  <button key={i} onClick={() => setYaml(s.yaml)}
                    className="rounded border border-sd-line bg-sd-surface/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec hover:border-sd-cobalt/50 hover:text-sd-cobalt-fixed-text">
                    <FolderOpen className="mr-1 inline h-2.5 w-2.5" />{s.title.slice(0, 34)}{s.title.length > 34 ? '…' : ''}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* ---- run result ---- */}
        <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span data-soc-guide="ioa.sigma-run" className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">run result</span>
            <button onClick={fire} disabled={running || !parsedPreview.ok}
              className="inline-flex items-center gap-1.5 rounded bg-sd-cobalt-btn-deep px-3 py-1.5 text-[11px] font-bold text-sd-on-cobalt transition-colors hover:bg-sd-cobalt-btn disabled:opacity-50">
              <Play className="h-3 w-3" /> {running ? 'firing…' : 'Fire on live board'}
            </button>
          </div>
          {error ? (
            <div className="rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 p-2.5 text-[11px] text-sd-sevcrit-soft">{error}</div>
          ) : run ? (
            <div className="space-y-2">
              {run.condError ? (
                <div className="rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-2.5 py-1.5 font-mono text-[10px] text-sd-sevcrit-soft">condition error: {run.condError}</div>
              ) : null}
              <div className="flex items-center gap-3 text-[11px]">
                <span className={cn('inline-flex items-center gap-1 rounded border px-2 py-0.5 font-bold', run.firedCount ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft' : 'border-sd-line-soft text-sd-sec-mid')}>
                  <ShieldAlert className="h-3 w-3" /> {run.firedCount} fired
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-0.5 font-bold text-sd-mint-text">
                  <ShieldCheck className="h-3 w-3" /> {run.silentCount} silent
                </span>
                <span className="text-[9.5px] text-sd-sec-dim">{new Date(run.evaluatedAt).toLocaleTimeString()}</span>
              </div>
              <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
                {run.fired.slice(0, 25).map((f, i) => (
                  <div key={i} className="rounded border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/[0.05] px-2.5 py-1.5">
                    <div className="flex items-baseline gap-1.5 font-mono text-[10px]">
                      <span className="font-bold text-sd-sevcrit-soft">{f.alert.id}</span>
                      <span className="min-w-0 flex-1 truncate text-sd-sec-strong">{f.alert.title}</span>
                      {f.alert.mitreId ? <span className="shrink-0 text-[9px] text-sd-sec-mid">{f.alert.mitreId}</span> : null}
                    </div>
                    <div className="mt-0.5 pl-4 text-[9px] text-sd-sec-mid">
                      {f.alert.hostname ?? f.alert.srcIP} → {f.alert.dstIP} · matched: {f.why.join(' + ')}
                    </div>
                  </div>
                ))}
                {!run.fired.length ? (
                  <div className="rounded border border-dashed border-sd-line p-4 text-center text-[10.5px] text-sd-sec-mid">
                    No live alert matched. Loosen a selection (or wait for the engine to emit more traffic) and re-fire.
                  </div>
                ) : null}
              </div>
              <p className="text-[9.5px] leading-relaxed text-sd-sec-dim">
                The why-trace names the selection and the fields inside it that matched — that is the evidence you would attach to a detection ticket.
              </p>
            </div>
          ) : (
            <div className="rounded border border-dashed border-sd-line p-4 text-center text-[10.5px] leading-relaxed text-sd-sec-mid">
              The starter rule fires only on PowerShell-ish titles — too narrow for the live board. Widen <span className="font-mono">sel_encoded</span> into the condition, or write your own matcher and fire.
            </div>
          )}
        </section>
      </div>

      {/* ---- ATT&CK coverage join ---- */}
      <section className="rounded-xl border border-sd-line bg-sd-surface/40 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 data-soc-guide="ioa.sigma-coverage" className="flex items-center gap-2 text-sm font-bold text-sd-ink">
            <TrendingUp className="h-4 w-4 text-sd-mint" /> ATT&amp;CK coverage join
            {coverage ? (
              <span className="text-[10px] font-normal text-sd-sec-mid">
                {coverage.coveredCount}/{coverage.totalTechniques} techniques covered · <span className="font-bold text-sd-sevcrit-soft">{coverage.gapCount} gaps</span>
              </span>
            ) : null}
          </h2>
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-bold uppercase text-sd-sec-mid">
            <input type="checkbox" aria-label="Gaps only" checked={showGapsOnly} onChange={(e) => setShowGapsOnly(e.target.checked)} className="size-6 accent-sd-sevcrit-btn" />
            <Bug className="h-3 w-3" /> gaps only
          </label>
        </div>
        {coverage ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[11px]">
              <thead>
                <tr className="border-b border-sd-line text-[9px] uppercase tracking-wider text-sd-sec-dim">
                  <th className="py-1.5 pr-3">technique</th>
                  <th className="py-1.5 pr-3">tactic</th>
                  <th className="py-1.5 pr-3 text-center">IOA rules</th>
                  <th className="py-1.5 pr-3 text-center">your Sigma</th>
                  <th className="py-1.5 pr-3 text-center">catalog</th>
                  <th className="py-1.5">state</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 60).map((t) => (
                  <tr key={t.id} className={cn('border-b border-sd-surface', t.gap && 'bg-sd-sevcrit-btn/[0.04]')}>
                    <td className="py-1.5 pr-3 font-mono text-sd-sec-strong">{t.id} <span className="font-sans text-sd-sec-mid">{t.name}</span></td>
                    <td className="py-1.5 pr-3 text-sd-sec-mid">{t.tactic}</td>
                    <td className="py-1.5 pr-3 text-center font-mono text-sd-sec">{t.ioa || '—'}</td>
                    <td className="py-1.5 pr-3 text-center font-mono text-sd-cobalt-fixed-text">{t.sigma || '—'}</td>
                    <td className="py-1.5 pr-3 text-center font-mono text-sd-sec">{t.catalog || '—'}</td>
                    <td className="py-1.5">
                      {t.gap
                        ? <span className="rounded border border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-sevcrit-soft">gap</span>
                        : <span className="rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sd-mint-text">covered</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[11px] text-sd-sec-mid">loading coverage matrix…</p>
        )}
        <p className="mt-2 text-[9.5px] leading-relaxed text-sd-sec-dim">
          IOA rules: the platform&apos;s fixed detections. Your Sigma: rules you saved here (their <span className="font-mono">attack.tXXXX</span> tags). Catalog: whether the simulator can even
          exercise the technique today. A row with neither IOA nor Sigma coverage is a gap — write the rule that closes it, save it, and the join updates.
        </p>
      </section>
    </div>
  )
}
