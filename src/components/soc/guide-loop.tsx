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
  AlertTriangle, BookOpen, CheckCircle2, Compass, Eye, GraduationCap, History, Lightbulb, ListChecks, Lock,
  MessageCircleQuestion, RotateCcw, ShieldOff, SkipForward, Trophy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useShallow } from 'zustand/react/shallow'
import { useSoc, type SocView } from '@/store/soc-client'
import type { AlertView } from '@/lib/soc/store'
import type { GuideClientScript } from '@/lib/soc/shared/guide-script'
import {
  GUIDE_MODES, GUIDE_MODE_SPECS, type GuideDebrief, type GuideMode,
} from '@/lib/soc/shared/guide-modes'

/* ---------------- the global 4-mode switcher ---------------- */

const MODE_UI: Record<GuideMode, {
  short: string
  activeClass: string
  Icon: typeof Compass
}> = {
  learn: {
    short: 'Free hints · 0.6× XP · Reveal allowed',
    activeClass: 'bg-sd-mint text-sd-on-mint shadow-sm',
    Icon: BookOpen,
  },
  guided: {
    short: 'H1 −2 / H2 −5 / H3 −10 XP · 1× XP · Stage 6 gate',
    activeClass: 'bg-sd-cobalt text-sd-on-cobalt shadow-sm',
    Icon: Compass,
  },
  solo: {
    short: 'Exam conditions · zero hints, zero AI · debrief after submit',
    activeClass: 'bg-sd-sevhigh-btn text-white shadow-sm',
    Icon: ShieldOff,
  },
  review: {
    short: 'Replay completed alerts · your path vs expert path · 0× XP',
    activeClass: 'bg-sd-ink text-sd-base shadow-sm',
    Icon: History,
  },
}

export function GuideModeSwitcher({ compact = false }: { compact?: boolean }) {
  const { guideMode, setGuideMode, progress, act } = useSoc(
    useShallow((s) => ({
      guideMode: s.guideMode,
      setGuideMode: s.setGuideMode,
      progress: s.progress,
      act: s.act,
    })),
  )
  const raw = (GUIDE_MODES.includes(guideMode as GuideMode) ? guideMode : 'guided') as GuideMode
  // Keep visually honest with the header Guide master switch (progress.guidedMode)
  const masterOff = progress?.guidedMode === false
  const active: GuideMode = masterOff && (raw === 'learn' || raw === 'guided') ? 'solo' : raw

  const selectMode = (m: GuideMode) => {
    const wantsTeaching = m === 'learn' || m === 'guided'
    setGuideMode(m)
    // Bidirectional sync with persisted profile flag so header switch,
    // GuideOverlay, GuideHint, ProofBoard, and Identity Vault stay aligned.
    if ((progress?.guidedMode ?? true) !== wantsTeaching) {
      void act({ type: 'guided-mode', enabled: wantsTeaching })
    }
  }

  const onKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % GUIDE_MODES.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + GUIDE_MODES.length) % GUIDE_MODES.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = GUIDE_MODES.length - 1
    if (nextIdx >= 0) {
      e.preventDefault()
      selectMode(GUIDE_MODES[nextIdx]!)
      const group = e.currentTarget.parentElement
      const target = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIdx]
      target?.focus()
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div
        role="radiogroup"
        aria-label="Investigation guide mode"
        className={cn(
          'flex flex-wrap items-center gap-0.5',
          compact ? 'rounded-lg border border-sd-line bg-sd-surface2/80 p-0.5' : 'rounded-xl border border-sd-line bg-sd-surface2/60 px-2 py-1',
        )}
      >
        {GUIDE_MODES.map((m, idx) => {
          const ui = MODE_UI[m]
          const Icon = ui.Icon
          const isActive = active === m
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => selectMode(m)}
              onKeyDown={(e) => onKeyDown(e, idx)}
              title={`${GUIDE_MODE_SPECS[m].label}: ${GUIDE_MODE_SPECS[m].blurb}`}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sd-cobalt-deep/70',
                isActive ? ui.activeClass : 'text-sd-sec-mid hover:bg-sd-surface hover:text-sd-ink',
              )}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden />
              <span>{GUIDE_MODE_SPECS[m].label}</span>
            </button>
          )
        })}
      </div>
      {!compact ? (
        <span className="ml-1 hidden text-[10.5px] leading-tight text-sd-sec-dim sm:block">
          {MODE_UI[active].short}
        </span>
      ) : null}
    </div>
  )
}

/* ---------------- guide API helper ---------------- */

async function guideFetch(alertId: string, body: Record<string, unknown>, mode: string): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  try {
    const r = await fetch('/api/soc/guide', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-btd-guide-mode': mode },
      body: JSON.stringify({ alertId, ...body }),
    })
    const j = await r.json() as Record<string, unknown>
    return { ok: r.ok && Boolean(j?.ok), status: r.status, data: j }
  } catch {
    return { ok: false, status: 0, data: null }
  }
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
  const { pushNotif, refresh } = useSoc(useShallow((s) => ({ pushNotif: s.pushNotif, refresh: s.refresh })))
  const [answer, setAnswer] = useState(alert.guide?.discriminatingEvidence ?? '')
  const [localPassed, setLocalPassed] = useState(false)
  const [passedText, setPassedText] = useState('')
  const [busy, setBusy] = useState(false)
  if (alert.classification) return null
  const gated = mode === 'learn' || mode === 'guided'
  if (!gated) return null
  const passed = localPassed || Boolean(alert.guide?.discriminatingEvidence)
  const shownText = alert.guide?.discriminatingEvidence || passedText
  return (
    <div className={cn('rounded-md border px-2.5 py-2', passed ? 'border-sd-mint/25 bg-sd-mint/5' : 'border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.04]')}>
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sevhigh">
        <Lock className="h-3 w-3" /> Stage 6 submit gate — name the record that decides this
      </div>
      {passed ? (
        <p className="mt-1 text-[11px] text-sd-sec">
          <span className="font-semibold text-sd-mint-text">Gate passed:</span> <span className="text-sd-sec-strong">{shownText}</span> — the verdict controls are unlocked.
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
                if (res.ok && res.data?.accepted) {
                  setLocalPassed(true)
                  setPassedText(answer.trim())
                  pushNotif('ok', 'Stage 6 gate passed', 'Verdict controls are unlocked.')
                  await refresh()
                } else {
                  pushNotif('warn', 'Submit gate', String(res.data?.message ?? res.data?.error ?? 'Name a specific deciding record.'))
                }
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
  return <GuideLoopPanelInner key={alert.id} alert={alert} />
}

function GuideLoopPanelInner({ alert }: { alert: AlertView }) {
  const { guideMode, setGuideMode, progress, alerts, selectAlert, act, pushNotif, refresh, setView } = useSoc(
    useShallow((s) => ({
      guideMode: s.guideMode,
      setGuideMode: s.setGuideMode,
      progress: s.progress,
      alerts: s.alerts,
      selectAlert: s.selectAlert,
      act: s.act,
      pushNotif: s.pushNotif,
      refresh: s.refresh,
      setView: s.setView,
    })),
  )
  const rawMode = (GUIDE_MODES.includes(guideMode as GuideMode) ? guideMode : 'guided') as GuideMode
  const masterOff = progress?.guidedMode === false
  const mode: GuideMode = masterOff && (rawMode === 'learn' || rawMode === 'guided') ? 'solo' : rawMode
  const [script, setScript] = useState<GuideClientScript | null>(null)
  const [selStage, setSelStage] = useState<number>(() => {
    const visited = alert.guide?.stagesVisited ?? []
    for (let n = 1; n <= 8; n++) if (!visited.includes(n)) return n
    return 6
  })
  const [hintsOpen, setHintsOpen] = useState<Record<number, { h1?: boolean; h2?: boolean; h3?: boolean }>>({})
  const [hintTexts, setHintTexts] = useState<Record<string, string>>({})
  const [hintBusy, setHintBusy] = useState<number | null>(null)
  const [revealed, setRevealed] = useState<string | null>(null)
  const [surrendered, setSurrendered] = useState(!!alert.guide?.surrendered)

  const loadScript = useCallback(async () => {
    const got = await guideGet(alert.id, mode)
    if (got) setScript(got.script)
  }, [alert.id, mode])

  useEffect(() => {
    if (mode === 'solo' || mode === 'review') return
    const t = window.setTimeout(() => { void loadScript() }, 0)
    return () => window.clearTimeout(t)
  }, [loadScript, mode])

  const spec = GUIDE_MODE_SPECS[mode]
  const effectiveSurrendered = surrendered || Boolean(alert.guide?.surrendered)

  if (mode === 'solo' && !alert.classification) {
    return (
      <div
        data-soc-guide="triage.guide-loop"
        data-guide-mode="solo"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/[0.05] px-3 py-2 text-[11px] text-sd-sec"
      >
        <span className="flex items-center gap-1.5 font-medium text-sd-ink-2">
          <ShieldOff className="h-3.5 w-3.5 shrink-0 text-sd-sevhigh" aria-hidden />
          Solo mode (exam conditions): zero hints, zero AI coaching, no loop bar. Full debrief unlocks after you submit.
        </span>
      </div>
    )
  }

  if (mode === 'review' && !alert.classification) {
    const nextClassified = alerts.find((x) => x.classification && x.id !== alert.id)
    return (
      <div
        data-soc-guide="triage.guide-loop"
        data-guide-mode="review"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[11px] text-sd-sec"
      >
        <span className="flex items-center gap-1.5 text-sd-ink-2">
          <History className="h-3.5 w-3.5 shrink-0 text-sd-sec-mid" aria-hidden />
          Review replays completed alerts (your path vs expert path, missed evidence, traps). This alert is still open.
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {nextClassified ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => selectAlert(nextClassified.id)}
              className="h-6 border-sd-line-soft bg-sd-base px-2 text-[10.5px] font-semibold text-sd-ink hover:bg-sd-surface2"
            >
              Open classified ({nextClassified.id})
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setGuideMode('guided')
              if (masterOff) void act({ type: 'guided-mode', enabled: true })
            }}
            className="h-6 border-sd-cobalt/40 bg-sd-cobalt/10 px-2 text-[10.5px] font-semibold text-sd-cobalt-text hover:bg-sd-cobalt/20"
          >
            Switch to Guided
          </Button>
        </div>
      </div>
    )
  }

  const usage = alert.guide
  const debrief = alert.guideDebrief ?? null
  const stages: number[] = (usage?.stagesVisited ?? [])

  const stageTitle = (n: number) => ['Intake', 'Baseline & business', 'Evidence pivots', 'Enrichment', 'Scope / blast radius', 'Verdict + confidence', 'Containment / escalation', 'Closure notes'][n - 1] ?? ''
  const stageTrapList = script?.stageTraps?.filter((t) => t.stage === selStage) ?? []
  const showLoopCard = spec.loopVisible && (mode === 'learn' || mode === 'guided') && !alert.classification

  return (
    <div data-soc-guide="triage.guide-loop" data-guide-mode={mode} className="space-y-2">
      {/* the loop bar (teaching modes before verdict; post-verdict replay lives in DebriefPanel) */}
      {showLoopCard ? (
        <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/[0.04] px-2.5 py-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">
              <Compass className="h-3 w-3" /> 8-stage loop
              <span className="ml-1 rounded bg-sd-surface px-1 py-px font-mono text-[8.5px] font-semibold text-sd-sec-mid">
                {mode === 'learn' ? 'LEARN · 0.6× XP · free hints' : 'GUIDED · 1× XP · paid hints'}
              </span>
            </span>
            {['Intake', 'Baseline', 'Pivots', 'Enrich', 'Scope', 'Verdict', 'Contain', 'Close'].map((t, i) => {
              const n = i + 1
              const visited = stages.includes(n)
              const selected = selStage === n
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setSelStage(n)
                    void guideFetch(alert.id, { kind: 'stage', stage: n }, mode).then((res) => {
                      if (res.ok) void loadScript()
                    })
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
            <span className="ml-auto text-[9px] text-sd-sec-dim">{stages.length}/8 visited{usage?.hints.length ? ` · ${usage.hints.length} hint(s)` : ''}{effectiveSurrendered ? ' · revealed' : ''}</span>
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
                    const isOpen = Boolean(
                      hintsOpen[selStage]?.[`h${rung}` as const]
                      || usage?.hints?.some((h) => h.stage === selStage && h.rung === rung),
                    )
                    return (
                      <span key={rung} className="inline-flex">
                        <Button
                          size="sm"
                          disabled={!spec.hints || hintBusy === rung}
                          onClick={async () => {
                            // Double-spend guard: already unlocked on this stage
                            if (isOpen) return
                            setHintBusy(rung)
                            const res = await guideFetch(alert.id, { kind: 'hint', stage: selStage, rung }, mode)
                            setHintBusy(null)
                            if (!res.ok) {
                              pushNotif('warn', 'Hint unavailable', String(res.data?.error ?? res.data?.message ?? 'Guide is off on the server.'))
                              return
                            }
                            const serverHint = typeof res.data?.hint === 'string' ? res.data.hint : ''
                            setHintsOpen((h) => ({ ...h, [selStage]: { ...h[selStage], [`h${rung}`]: true } }))
                            if (serverHint) setHintTexts((prev) => ({ ...prev, [`${selStage}:${rung}`]: serverHint }))
                            pushNotif(price ? 'info' : 'ok', `Hint S${selStage}·H${rung}`, price ? `Unlocked (−${price} XP).` : 'Unlocked (free in Learn mode).')
                            if (price) void refresh()
                          }}
                          className={cn(
                            'h-6 border-sd-mint/30 px-1.5 text-[9px] font-bold hover:bg-sd-mint/15',
                            isOpen ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-mint/5 text-sd-mint-text',
                          )}
                          title={spec.hints ? `Stage-${selStage} H${rung}: ${isOpen ? 'already unlocked' : price ? `${price} XP` : 'free (Learn)'}` : 'No hints in this mode'}
                        >
                          <Lightbulb className="mr-0.5 h-2.5 w-2.5" />H{rung}{isOpen ? ' ✓' : price ? ` −${price}` : ''}
                        </Button>
                      </span>
                    )
                  })}
                  {spec.revealAllowed && !effectiveSurrendered && !alert.classification ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        const res = await guideFetch(alert.id, { kind: 'reveal' }, mode)
                        if (!res.ok) {
                          pushNotif('warn', 'Reveal unavailable', String(res.data?.error ?? res.data?.message ?? 'Reveal is locked in this mode.'))
                          return
                        }
                        const rv = res.data?.reveal as { revealReasoning: string } | undefined
                        setRevealed(rv?.revealReasoning ?? null)
                        setSurrendered(true)
                        pushNotif('info', 'Reasoning revealed (surrender)', '0 verdict XP on this alert — debrief credit still applies.')
                        void refresh()
                      }}
                      className="h-6 border-sd-sec-dim bg-sd-surface px-1.5 text-[9px] font-bold text-sd-sec hover:text-sd-ink-2"
                      title="Surrender: reveal the full reasoning now — 0 verdict XP, debrief XP only"
                    >
                      <Eye className="mr-0.5 h-2.5 w-2.5" />Reveal (surrender)
                    </Button>
                  ) : null}
                </div>
                {([1, 2, 3] as const).filter((r) => (
                  Boolean(hintsOpen[selStage]?.[`h${r}` as const] || usage?.hints?.some((h) => h.stage === selStage && h.rung === r))
                )).map((r) => (
                  <p key={r} className="mt-1 rounded bg-sd-mint/[0.06] px-2 py-1 text-[10px] leading-relaxed text-sd-sec-strong">
                    <span className="font-mono font-bold text-sd-mint">S{selStage}·H{r}:</span> {script.stageLadder?.[selStage]?.[r] ?? hintTexts[`${selStage}:${r}`] ?? script.hints[r]}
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

      {/* the L1 escalation builder (hidden in post-verdict Review replay) */}
      {!(mode === 'review' && alert.classification) ? <EscalationSummaryBuilder alert={alert} /> : null}

      {/* post-verdict debrief */}
      {debrief ? <DebriefPanel debrief={debrief} alert={alert} /> : null}

      {/* review mode: jump to the next rep */}
      {mode === 'review' && debrief ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const nextOpen = alerts.find((x) => !x.classification && x.id !== alert.id)
            if (nextOpen) {
              selectAlert(nextOpen.id)
              setGuideMode('guided')
              if (masterOff) void act({ type: 'guided-mode', enabled: true })
            } else {
              setView('triage' as SocView)
            }
          }}
          className="h-7 border-sd-mint/40 text-[11px] text-sd-mint-text"
        >
          <RotateCcw className="mr-1 h-3 w-3" /> {alerts.some((x) => !x.classification && x.id !== alert.id) ? 'Next open alert (Guided)' : 'Back to the queue for the next rep'}
        </Button>
      ) : null}
    </div>
  )
}

/* legacy export kept for the guided pin integration */
export function GuideHintStrip({ children }: { children: React.ReactNode }) {
  return <div className="mb-2">{children}</div>
}

export const GUIDE_MODE_ICON = { learn: GraduationCap, guided: Compass, solo: ShieldOff, review: History } as const
