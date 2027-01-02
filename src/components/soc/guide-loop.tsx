'use client'

// ============================================================
// v215 BATCH 2 (B5) — THE GUIDE LOOP PANEL.
//
// The Triage implementation of the universal 8-stage loop + the
// four-mode switcher + the hint ladder + the submit gate + the
// side-by-side debrief + the L1 escalation-summary builder. Batches
// 5-10 reuse the same contract (guide-modes.ts / guide-script.ts /
// /api/soc/guide) — this file never becomes the only home of logic.
//
// Verdict safety: everything rendered here is the CLIENT half or the
// learner's own record (usage + debrief). The server half arrives only
// through the reveal endpoint (Learn/Guided surrender) or the
// post-verdict debrief — both built server-side.
// ============================================================

import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle, BookOpen, CheckCircle2, Compass, Eye, GraduationCap, Lightbulb, ListChecks, Lock,
  MessageCircleQuestion, RotateCcw, SkipForward, Trophy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useShallow } from 'zustand/react/shallow'
import { useSoc, type SocView } from '@/store/soc-client'
import type { AlertView } from '@/lib/soc/store'
import type { GuideClientScript } from '@/lib/soc/shared/guide-script'
import {
  GUIDE_MODES, GUIDE_MODE_SPECS, type GuideDebrief,
} from '@/lib/soc/shared/guide-modes'

/* ---------------- the global 4-mode switcher ---------------- */

export function GuideModeSwitcher({ compact = false }: { compact?: boolean }) {
  const { guideMode, setGuideMode } = useSoc(useShallow((s) => ({ guideMode: s.guideMode, setGuideMode: s.setGuideMode })))
  const active = (guideMode || 'guided') as 'learn' | 'guided' | 'solo' | 'review'
  return (
    <div className={cn('flex flex-wrap items-center gap-1', compact ? 'rounded-lg border border-sd-line bg-sd-surface2/80 p-0.5' : 'rounded-xl border border-sd-line bg-sd-surface2/60 px-2 py-1')}>
      {!compact ? <Compass className="mr-0.5 h-3.5 w-3.5 text-sd-mint-text" /> : null}
      {GUIDE_MODES.map((m) => (
        <button
          key={m}
          onClick={() => setGuideMode(m)}
          title={GUIDE_MODE_SPECS[m].blurb}
          className={cn(
            'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
            active === m ? 'bg-sd-mint text-sd-on-mint shadow-sm' : 'text-sd-sec-mid hover:text-sd-ink',
          )}
        >
          {GUIDE_MODE_SPECS[m].label}
        </button>
      ))}
      {!compact ? <span className="ml-1 hidden text-[10.5px] leading-tight text-sd-sec-dim sm:block">{GUIDE_MODE_SPECS[active].blurb}</span> : null}
    </div>
  )
}

/* ---------------- guide API helper ---------------- */

async function guideFetch(alertId: string, body: Record<string, unknown>, mode: string): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch('/api/soc/guide', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-btd-guide-mode': mode },
      body: JSON.stringify({ alertId, ...body }),
    })
    const j = await r.json() as Record<string, unknown>
    return j?.ok ? j : null
  } catch { return null }
}

async function guideGet(alertId: string, mode: string): Promise<{ script: GuideClientScript; debrief: GuideDebrief | null } | null> {
  try {
    const r = await fetch(`/api/soc/guide?alertId=${encodeURIComponent(alertId)}`, {
      headers: { 'x-btd-guide-mode': mode },
      cache: 'no-store',
    })
    const j = await r.json() as { ok?: boolean; script?: GuideClientScript; debrief?: GuideDebrief | null }
    return j?.ok && j.script ? { script: j.script, debrief: j.debrief ?? null } : null
  } catch { return null }
}

/* ---------------- the submit gate ---------------- */

function SubmitGate({ alert, mode }: { alert: AlertView; mode: string }) {
  const pushNotif = useSoc((s) => s.pushNotif)
  const [answer, setAnswer] = useState(alert.guide?.discriminatingEvidence ?? '')
  const [passed, setPassed] = useState(!!alert.guide?.discriminatingEvidence)
  const [busy, setBusy] = useState(false)
  if (alert.classification) return null
  const gated = mode === 'learn' || mode === 'guided'
  if (!gated) return null
  return (
    <div className={cn('rounded-md border px-2.5 py-2', passed ? 'border-sd-mint/25 bg-sd-mint/5' : 'border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.04]')}>
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh">
        <Lock className="h-3 w-3" /> Stage 6 submit gate — name the record that decides this
      </div>
      {passed ? (
        <p className="mt-1 text-[11px] text-sd-sec">
          <span className="font-semibold text-sd-mint-text">Gate passed:</span> <span className="text-sd-sec-strong">{alert.guide?.discriminatingEvidence}</span> — the verdict controls are unlocked.
        </p>
      ) : (
        <>
          <textarea
            value={answer} onChange={(e) => setAnswer(e.target.value)}
            rows={2}
            placeholder="One specific line: a ticket window, a pivot log, a baseline volume, an intel verdict…"
            className="mt-1 w-full rounded border border-sd-line-soft bg-sd-base/70 px-2 py-1.5 text-[11px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-sevhigh-btn/50"
          />
          <div className="mt-1 flex items-center gap-2">
            <Button
              size="sm" disabled={busy || answer.trim().length < 12}
              onClick={async () => {
                setBusy(true)
                const res = await guideFetch(alert.id, { kind: 'submit-check', discriminatingEvidence: answer, confidence: null }, mode)
                setBusy(false)
                if (res?.accepted) setPassed(true)
                else pushNotif('warn', String(res?.message ?? 'Submit gate: name a specific deciding record.'))
              }}
              className="h-7 border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-[11px] text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/20"
            >
              {busy ? '…' : 'Pass the submit gate'}
            </Button>
            <span className="text-[9px] text-sd-sec-dim">Vague answers do not gate a verdict — the debrief grades this line too.</span>
          </div>
        </>
      )}
    </div>
  )
}

/* ---------------- the debrief panel ---------------- */

function DebriefPanel({ debrief, alert }: { debrief: GuideDebrief; alert: AlertView }) {
  return (
    <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-sd-mint-text">
        <Trophy className="h-3.5 w-3.5" /> Post-verdict debrief
        <span className={cn('rounded px-1.5 py-px font-mono text-[9px] font-bold',
          debrief.correct ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit')}>
          {debrief.correct ? 'CORRECT' : 'INCORRECT'} · calibration: {debrief.calibration}
        </span>
        {debrief.usage.surrendered ? <span className="rounded bg-sd-line-soft/50 px-1.5 py-px font-mono text-[9px] text-sd-sec-strong">revealed · 0 verdict XP</span> : null}
        {debrief.usage.hints.length ? <span className="rounded bg-sd-line-soft/50 px-1.5 py-px font-mono text-[9px] text-sd-sec-strong">{debrief.usage.hints.length} hint(s)</span> : null}
      </div>
      <div className="mt-2 grid gap-2 lg:grid-cols-2">
        <div className="rounded border border-sd-line bg-sd-surface/50 px-2.5 py-2">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Your path</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {debrief.learnerPath.length
              ? debrief.learnerPath.map((n, i) => (
                <span key={i} className="rounded bg-sd-line px-1.5 py-px font-mono text-[10px] text-sd-sec-strong">S{n}</span>
              ))
              : <span className="text-[10px] text-sd-sec-mid">no stages tracked — you went straight to the verdict</span>}
            {debrief.usage.stagesSkipped.length
              ? <span className="rounded bg-sd-sevcrit-btn-soft/10 px-1.5 py-px font-mono text-[10px] text-sd-sevcrit">skipped {debrief.usage.stagesSkipped.join(',')}</span>
              : null}
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-sd-sec-mid">
            Discriminating record you named: <span className="text-sd-sec-strong">{debrief.usage.discriminatingEvidence || '(none)'}</span>
          </p>
        </div>
        <div className="rounded border border-sd-line bg-sd-surface/50 px-2.5 py-2">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Expert path (evidence in order)</div>
          <ol className="mt-1 space-y-0.5">
            {debrief.expertPath.map((p) => (
              <li key={p.stage} className="text-[10px] leading-snug text-sd-sec"><span className="mr-1 font-mono text-sd-sec-dim">S{p.stage}</span>{p.note}</li>
            ))}
          </ol>
        </div>
      </div>
      {debrief.missedEvidence.length ? (
        <div className="mt-2 rounded border border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/[0.04] px-2.5 py-2">
          <div className="text-[9px] font-bold uppercase tracking-wider text-sd-sevhigh">Missed evidence</div>
          <p className="mt-1 text-[10px] leading-relaxed text-sd-sec">{debrief.missedEvidence.join(' · ')}</p>
        </div>
      ) : null}
      <div className="mt-2 rounded border border-sd-cobalt/20 bg-sd-cobalt/[0.03] px-2.5 py-2">
        <div className="text-[9px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">Traps for this family</div>
        <ul className="mt-1 space-y-0.5">
          {debrief.commonMistakes.map((m, i) => (
            <li key={i} className="text-[10px] leading-snug text-sd-sec"><span className="mr-1 text-sd-cobalt-mid/70">✗</span>{m}</li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-sd-sec-strong">
        <span className="font-bold text-sd-mint-text">Takeaway:</span> {debrief.takeaway}
      </p>
      <p className="mt-1 text-[10px] text-sd-sec-mid">
        <SkipForward className="mr-1 inline h-3 w-3 text-sd-mint" />{debrief.nextRep}
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer text-[10px] font-semibold text-sd-sec-mid hover:text-sd-sec-strong">Full reveal reasoning (evidence → inference → verdict → action)</summary>
        <p className="mt-1 rounded bg-sd-base/70 px-2 py-1.5 text-[10px] leading-relaxed text-sd-sec">
          {debrief.expertPath.length ? `Discriminating record: ${debrief.discriminator}.` : ''} {alert.why ?? ''}
        </p>
      </details>
    </div>
  )
}

/* ---------------- the L1 escalation-summary builder ---------------- */

function EscalationSummaryBuilder({ alert }: { alert: AlertView }) {
  const { act, pushNotif } = useSoc(useShallow((s) => ({ act: s.act, pushNotif: s.pushNotif })))
  const [built, setBuilt] = useState(false)
  const [text, setText] = useState('')
  const p = alert.packet
  const summary = p
    ? [
      `ESCALATION SUMMARY (${alert.severity} · ${alert.type} · ${alert.id})`,
      `What fired: ${p.intake.rule} on ${alert.hostname} (${p.intake.assetRole}, ${p.intake.criticality}, zone ${p.intake.zone}) — estate ${p.intake.estate}.`,
      `Baseline check: ${p.baseline.changeCheck}`,
      `Key pivots: ${p.pivots.slice(0, 2).map((x) => x.summary).join('; ')}.`,
      `Indicators: ${alert.entities?.slice(0, 4).map((e) => `${e.type} ${e.value}`).join(', ') || 'see alert'}.`,
      `Assessment + requested action: [state your disposition and the tier-2 action you need — e.g. revoke sessions, isolate host, disable the integration token]`,
    ].join('\n')
    : null
  if (!summary) return null
  return (
    <div className="rounded-md border border-sd-orange-btn/25 bg-sd-orange-btn/[0.04] px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-orange-ink">
        <ListChecks className="h-3 w-3" /> L1 escalation-summary builder
      </div>
      <p className="mt-1 text-[10px] text-sd-sec-mid">Escalations are graded on the handoff quality. Build the summary first, then escalate with it in the note.</p>
      <Button
        size="sm"
        onClick={async () => {
          setBuilt(true)
          setText(summary)
          await act({ type: 'note', alertId: alert.id, text: summary })
          pushNotif('ok', 'Escalation summary drafted into the notes — edit it, then Escalate to Tier 2.')
        }}
        className="mt-1.5 h-7 border-sd-orange-btn/40 bg-sd-orange-btn/10 text-[11px] text-sd-orange-text hover:bg-sd-orange-btn/20"
      >
        Draft the escalation summary
      </Button>
      {built ? (
        <textarea
          value={text} onChange={(e) => setText(e.target.value)}
          onBlur={() => void act({ type: 'note', alertId: alert.id, text })}
          rows={6} className="mt-1.5 w-full rounded border border-sd-line-soft bg-sd-base/70 px-2 py-1.5 font-mono text-[10px] text-sd-sec-strong"
        />
      ) : null}
    </div>
  )
}

/* ---------------- the main loop panel ---------------- */

export function GuideLoopPanel({ alert }: { alert: AlertView }) {
  const { guideMode, setView } = useSoc(useShallow((s) => ({ guideMode: s.guideMode, setView: s.setView })))
  const mode = (guideMode || 'guided') as 'learn' | 'guided' | 'solo' | 'review'
  const [script, setScript] = useState<GuideClientScript | null>(null)
  // v602: the selected stage drives the stage card (H1/H2/H3 per stage);
  // the loop chip click both marks visited and selects
  const [selStage, setSelStage] = useState<number>(() => {
    const visited = alert.guide?.stagesVisited ?? []
    for (let n = 1; n <= 8; n++) if (!visited.includes(n)) return n
    return 6
  })
  const [hintsOpen, setHintsOpen] = useState<Record<number, { h1?: boolean; h2?: boolean; h3?: boolean }>>({})
  const [revealed, setRevealed] = useState<string | null>(null)
  const [surrendered, setSurrendered] = useState(!!alert.guide?.surrendered)

  const loadScript = useCallback(async () => {
    const got = await guideGet(alert.id, mode)
    if (got) setScript(got.script)
  }, [alert.id, mode])

  useEffect(() => {
    const t = window.setTimeout(() => { void loadScript() }, 0)
    return () => window.clearTimeout(t)
  }, [loadScript])

  // solo = clean console; review = debrief only (no hints)
  const spec = GUIDE_MODE_SPECS[mode]
  if ((mode === 'solo' || mode === 'review') && !alert.classification) return null

  const usage = alert.guide
  const debrief = alert.guideDebrief ?? null
  const stages: number[] = (usage?.stagesVisited ?? [])

  // v602: the stage-aware layer (safe defaults until the script loads)
  const stageTitle = (n: number) => ['Intake', 'Baseline & business', 'Evidence pivots', 'Enrichment', 'Scope / blast radius', 'Verdict + confidence', 'Containment / escalation', 'Closure notes'][n - 1] ?? ''
  const stageTrapList = script?.stageTraps?.filter((t) => t.stage === selStage) ?? []

  return (
    <div data-soc-guide="triage.guide-loop" data-guide-mode={mode} className="space-y-2">
      {/* the loop bar */}
      {spec.loopVisible ? (
        <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/[0.04] px-2.5 py-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">
              <Compass className="h-3 w-3" /> 8-stage loop
            </span>
            {['Intake', 'Baseline', 'Pivots', 'Enrich', 'Scope', 'Verdict', 'Contain', 'Close'].map((t, i) => {
              const n = i + 1
              const visited = stages.includes(n)
              const selected = selStage === n
              return (
                <button
                  key={n}
                  onClick={() => {
                    setSelStage(n)
                    void guideFetch(alert.id, { kind: 'stage', stage: n }, mode).then(loadScript)
                  }}
                  title={`Stage ${n}: ${t} — click to work this stage`}
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
                    visited ? 'bg-sd-mint/70 text-sd-base' : n === 6 ? 'bg-sd-sevhigh-btn/20 text-sd-sevhigh' : 'bg-sd-line/70 text-sd-sec-mid hover:text-sd-ink-2',
                    selected && 'ring-2 ring-sd-cobalt-deep/70',
                  )}
                >
                  {n}·{t}{visited ? ' ✓' : ''}
                </button>
              )
            })}
            <span className="ml-auto text-[9px] text-sd-sec-dim">{stages.length}/8 visited{usage?.hints.length ? ` · ${usage.hints.length} hint(s)` : ''}{surrendered ? ' · revealed' : ''}</span>
          </div>
          {script ? (
            <div className="mt-1.5 space-y-1.5">
              <div className="rounded border border-sd-line bg-sd-surface/60 px-2.5 py-1.5">
                <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
                  <BookOpen className="h-3 w-3" /> Mental model · {script.category}
                </div>
                <p className="mt-0.5 text-[10px] leading-relaxed text-sd-sec-strong">{script.mentalModel}</p>
              </div>
              {Object.keys(script.estateNotes).length ? (
                <p className="text-[10px] leading-relaxed text-sd-sevhigh/80">{script.estateNotes.lookalike}</p>
              ) : null}
              {/* v602: the STAGE CARD — the selected stage's Socratic prompt,
                  per-stage H1/H2/H3 ladder, completion contract and traps */}
              <div className="rounded border border-sd-mint/20 bg-sd-base/50 px-2.5 py-1.5" data-soc-guide-stage={selStage}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-sd-cobalt/15 px-1.5 py-px font-mono text-[9px] font-bold text-sd-cobalt-fixed-text">STAGE {selStage}</span>
                  <span className="text-[10px] font-bold text-sd-ink-2">{stageTitle(selStage)}</span>
                  {stages.includes(selStage) ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-sd-mint/15 px-1.5 py-px font-mono text-[9px] font-bold text-sd-mint-text"><CheckCircle2 className="h-2.5 w-2.5" />visited</span>
                  ) : null}
                </div>
                <div className="mt-1 flex items-start gap-1.5">
                  <MessageCircleQuestion className="mt-0.5 h-3 w-3 shrink-0 text-sd-mint-text" />
                  <p className="text-[11px] leading-relaxed text-sd-ink-2">{script.stagePrompts?.[selStage] ?? script.socraticPrompt}</p>
                </div>
                <p className="mt-1 flex items-start gap-1 text-[9.5px] leading-relaxed text-sd-sec-mid">
                  <ListChecks className="mt-0.5 h-2.5 w-2.5 shrink-0 text-sd-sec-dim" />{script.stageChecklist?.[selStage] ?? ''}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {([1, 2, 3] as const).map((rung) => {
                    const price = spec.pricedLadder ? [2, 5, 10][rung - 1] : 0
                    const open = hintsOpen[selStage]?.[`h${rung}` as const]
                    return (
                      <span key={rung} className="inline-flex">
                        <Button
                          size="sm" disabled={!spec.hints}
                          onClick={() => {
                            setHintsOpen((h) => ({ ...h, [selStage]: { ...h[selStage], [`h${rung}`]: true } }))
                            void guideFetch(alert.id, { kind: 'hint', stage: selStage, rung }, mode)
                          }}
                          className="h-6 border-sd-mint/30 bg-sd-mint/5 px-1.5 text-[9px] font-bold text-sd-mint-text hover:bg-sd-mint/15"
                          title={spec.hints ? `Stage-${selStage} H${rung}: ${price ? `${price} XP` : 'free (Learn)'}` : 'No hints in this mode'}
                        >
                          <Lightbulb className="mr-0.5 h-2.5 w-2.5" />H{rung}{price ? ` −${price}` : ''}
                        </Button>
                      </span>
                    )
                  })}
                  {spec.revealAllowed && !surrendered && !alert.classification ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        const res = await guideFetch(alert.id, { kind: 'reveal' }, mode)
                        if (res) {
                          const rv = res.reveal as { revealReasoning: string } | undefined
                          setRevealed(rv?.revealReasoning ?? null)
                          setSurrendered(true)
                        }
                      }}
                      className="h-6 border-sd-sec-dim bg-sd-surface px-1.5 text-[9px] font-bold text-sd-sec hover:text-sd-ink-2"
                      title="Surrender: reveal the full reasoning now — 0 verdict XP, debrief XP only"
                    >
                      <Eye className="mr-0.5 h-2.5 w-2.5" />Reveal (surrender)
                    </Button>
                  ) : null}
                </div>
                {([1, 2, 3] as const).filter((r) => hintsOpen[selStage]?.[`h${r}` as const]).map((r) => (
                  <p key={r} className="mt-1 rounded bg-sd-mint/[0.06] px-2 py-1 text-[10px] leading-relaxed text-sd-sec-strong">
                    <span className="font-mono font-bold text-sd-mint">S{selStage}·H{r}:</span> {script.stageLadder?.[selStage]?.[r] ?? script.hints[r]}
                  </p>
                ))}
                {stageTrapList.length ? (
                  <div className="mt-1 rounded bg-sd-sevhigh-btn/[0.05] px-2 py-1">
                    {stageTrapList.map((t, i) => (
                      <p key={i} className="flex items-start gap-1 text-[10px] leading-snug text-sd-sec">
                        <AlertTriangle className="mt-0.5 h-2.5 w-2.5 shrink-0 text-sd-sevhigh" /><span><span className="font-semibold text-sd-sevhigh">Trap at this stage:</span> {t.trap}</span>
                      </p>
                    ))}
                  </div>
                ) : null}
                {revealed ? (
                  <p className="mt-1 rounded bg-sd-surface px-2 py-1 text-[10px] leading-relaxed text-sd-sec-strong">
                    <span className="font-mono font-bold text-sd-sevhigh">REVEALED (surrender — 0 verdict XP):</span> {revealed}
                  </p>
                ) : null}
              </div>
              {/* evidence refs — where the stages point */}
              <details className="rounded border border-sd-line bg-sd-surface/40 px-2.5 py-1.5">
                <summary className="cursor-pointer text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid hover:text-sd-sec-strong">Evidence map (stage → real on-screen record)</summary>
                <ul className="mt-1 space-y-0.5">
                  {script.evidenceRefs.slice(0, 6).map((r, i) => (
                    <li key={i} className="text-[10px] leading-snug text-sd-sec">
                      <span className="mr-1 font-mono text-sd-mint/70">S{r.stage}</span>
                      <span className="font-semibold text-sd-sec-strong">{r.label}</span> — {r.tab} tab · <span className="font-mono text-sd-sec-mid">{r.field}</span>
                    </li>
                  ))}
                </ul>
              </details>
              {/* seat variants */}
              <div className="flex flex-wrap gap-1 text-[10px]">
                <span className="rounded bg-sd-mint/10 px-1.5 py-0.5 text-sd-mint-text">L1: {script.seatVariants.L1}</span>
                <span className="rounded bg-sd-sevhigh-btn/10 px-1.5 py-0.5 text-sd-sevhigh-text">L2: {script.seatVariants.L2}</span>
                <span className="rounded bg-sd-cobalt/10 px-1.5 py-0.5 text-sd-cobalt-text">L3: {script.seatVariants.L3}</span>
              </div>
              <p className="text-[9px] leading-snug text-sd-sec-dim">{script.onScreenOnly}</p>
            </div>
          ) : (
            <p className="mt-1 text-[10px] text-sd-sec-mid">Loading the guide script…</p>
          )}
        </div>
      ) : null}

      {/* the submit gate (learn/guided) */}
      <SubmitGate alert={alert} mode={mode} />

      {/* the L1 escalation builder */}
      <EscalationSummaryBuilder alert={alert} />

      {/* post-verdict debrief */}
      {debrief ? <DebriefPanel debrief={debrief} alert={alert} /> : null}

      {/* review mode: jump to the next rep */}
      {mode === 'review' && debrief ? (
        <Button size="sm" variant="outline" onClick={() => setView('triage' as SocView)} className="h-7 border-sd-mint/40 text-[11px] text-sd-mint-text">
          <RotateCcw className="mr-1 h-3 w-3" /> Back to the queue for the next rep
        </Button>
      ) : null}
    </div>
  )
}

/* legacy export kept for the guided pin integration */
export function GuideHintStrip({ children }: { children: React.ReactNode }) {
  return <div className="mb-2">{children}</div>
}

export const GUIDE_MODE_ICON = { learn: GraduationCap, guided: Compass, solo: Eye, review: RotateCcw } as const
