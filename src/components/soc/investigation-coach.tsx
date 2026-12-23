'use client'

// ============================================================
// v165 (P2) — Unified 3-level Mode Switcher + compact, tab-following
// Investigation Coach bar.
// ------------------------------------------------------------
// Replaces the tall pinned "L1 Alert Triage Analyst" method card
// (~30% of the center height) with a collapsible one-step-at-a-time
// coach (max ~10-12% height) + a ? Role Scope popover.
//
// The mode is persisted per session (localStorage, same key family
// the old GUIDED toggle / practice-level card used, so existing
// learners keep their settings).
//
// Ground-truth safety: this component renders ONLY process coaching
// (the 7-step methodology). Verdicts, root-cause answers and worked
// Response-Plan references are NOT here — they render in the
// post-verdict Debrief, on the backend's word.
// ============================================================

import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Compass, GraduationCap, Info, Lightbulb, ListChecks, RotateCcw, TimerReset } from 'lucide-react'
import { cn } from '@/lib/utils'
import { INVESTIGATION_STEPS, MODE_META, type LearningMode } from '@/lib/soc/investigation-method'

const MODE_KEY = 'cr-soc-learning-mode'
const STEP_KEY = 'cr-soc-coach-step'
const COLLAPSED_KEY = 'cr-soc-coach-collapsed'

export function loadLearningMode(): LearningMode {
  if (typeof window === 'undefined') return 'fresher'
  const v = window.localStorage.getItem(MODE_KEY)
  return v === 'checklist' || v === 'exam' || v === 'fresher' ? v : 'fresher'
}

export function InvestigationCoach({ roleScope }: { roleScope?: { l1: string; l2: string; l3: string } }) {
  const [mode, setMode] = useState<LearningMode>('fresher')
  const [stepIdx, setStepIdx] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [scopeOpen, setScopeOpen] = useState(false)

  // localStorage is only safe after mount; render defaults first, hydrate after.
  // (lint: the hydration setStates are batched into one microtask via
  // setTimeout 0 — no synchronous setState inside the effect body.)
  useEffect(() => {
    const t = window.setTimeout(() => {
      setMode(loadLearningMode())
      const s = window.localStorage.getItem(STEP_KEY)
      const n = s ? parseInt(s, 10) : 0
      if (Number.isFinite(n) && n >= 0 && n < INVESTIGATION_STEPS.length) setStepIdx(n)
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === '1')
    }, 0)
    return () => window.clearTimeout(t)
  }, [])

  const persist = (m: LearningMode) => {
    setMode(m)
    window.localStorage.setItem(MODE_KEY, m)
  }
  const goStep = (n: number) => {
    const c = Math.max(0, Math.min(INVESTIGATION_STEPS.length - 1, n))
    setStepIdx(c)
    window.localStorage.setItem(STEP_KEY, String(c))
  }

  const step = INVESTIGATION_STEPS[stepIdx]
  // exam mode = clean console: the coach hides entirely
  if (mode === 'exam') return null

  return (
    <div
      data-soc-guide="triage.coach"
      data-learning-mode={mode}
      className="rounded-lg border border-sd-mint/25 bg-sd-mint/[0.04]"
    >
      {/* --- compact header: mode switcher + step position + collapse --- */}
      <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5">
        <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">
          {mode === 'fresher' ? <Compass className="h-3.5 w-3.5" /> : <ListChecks className="h-3.5 w-3.5" />}
          {mode === 'fresher' ? 'Investigation coach' : 'Triage checklist'}
        </span>
        {/* unified 3-level mode switcher */}
        <div className="flex items-center gap-0.5 rounded-md border border-sd-line-soft/70 bg-sd-surface/70 p-0.5" role="group" aria-label="Learning mode">
          {(Object.keys(MODE_META) as LearningMode[]).map((m) => (
            <button
              key={m}
              onClick={() => persist(m)}
              title={MODE_META[m].blurb}
              data-testid={`mode-${m}`}
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
                mode === m ? 'bg-sd-mint text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink-2',
              )}
            >
              {m === 'fresher' ? 'L1 · Fresher' : m === 'checklist' ? 'L2 · Checklist' : 'L3 · Exam'}
            </button>
          ))}
        </div>
        {mode === 'fresher' ? (
          <span className="font-mono text-[10px] text-sd-sec-mid">{stepIdx + 1}/{INVESTIGATION_STEPS.length} · {step.id.replace(/-/g, ' ')}</span>
        ) : null}
        <button
          onClick={() => { setScopeOpen((v) => !v) }}
          aria-expanded={scopeOpen}
          title="What L1 / L2 / L3 may decide in this scenario"
          className="ml-auto flex items-center gap-1 rounded border border-sd-line-soft/70 px-1.5 py-0.5 text-[10px] text-sd-sec hover:border-sd-sec hover:text-sd-ink-2"
        >
          <Info className="h-3 w-3" /> Role scope
        </button>
        <button
          onClick={() => { const v = !collapsed; setCollapsed(v); window.localStorage.setItem(COLLAPSED_KEY, v ? '1' : '0') }}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand the coach' : 'Collapse the coach'}
          className="rounded border border-sd-line-soft/70 p-0.5 text-sd-sec hover:text-sd-ink-2"
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* --- role scope popover --- */}
      {scopeOpen ? (
        <div className="border-t border-sd-line/60 px-2.5 py-2 text-[10px] leading-relaxed text-sd-sec">
          <div className="mb-1 font-bold uppercase tracking-wider text-sd-sec-mid">Authority matrix</div>
          <ul className="space-y-1">
            <li><span className="font-bold text-sd-sevhigh">L1</span> — {roleScope?.l1 ?? 'validate, classify, document; propose containment; never isolate Tier-0 alone'}</li>
            <li><span className="font-bold text-sd-mint-text">L2</span> — {roleScope?.l2 ?? 'execute containment (isolate host, disable account, block IP), scope the incident'}</li>
            <li><span className="font-bold text-sd-sevcrit-soft">L3</span> — {roleScope?.l3 ?? 'hunt, forensics, detection tuning; IR decisions on Critical incidents'}</li>
          </ul>
        </div>
      ) : null}

      {/* --- checklist mode: the 7 steps as an auto-ticking checklist --- */}
      {mode === 'checklist' && !collapsed ? (
        <ol className="space-y-0.5 border-t border-sd-line/60 px-2.5 py-2">
          {INVESTIGATION_STEPS.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1.5 text-[10px] leading-snug text-sd-sec">
              <span className={cn('rounded px-1 font-mono text-[9px]', i < stepIdx ? 'bg-sd-mint/15 text-sd-mint' : 'bg-sd-line text-sd-sec-mid')}>{i + 1}</span>
              <span className={i < stepIdx ? 'text-sd-sec-mid line-through' : undefined}>{s.title.replace(/^\d+ · /, '')}</span>
              {i === stepIdx ? <Lightbulb className="ml-auto h-3 w-3 shrink-0 text-sd-sevhigh/80" aria-label={s.where} /> : null}
            </li>
          ))}
        </ol>
      ) : null}

      {/* --- fresher mode: ONE step at a time, process-not-verdict --- */}
      {mode === 'fresher' && !collapsed ? (
        <div className="border-t border-sd-line/60 px-2.5 py-2">
          <div className="text-[11px] font-semibold text-sd-ink-2">{step.title}</div>
          <div className="mt-1 grid gap-1.5 text-[10px] leading-relaxed md:grid-cols-2">
            <div className="space-y-1">
              <p className="text-sd-sec"><span className="font-semibold text-sd-mint-text/80">Where to look:</span> {step.where}</p>
              <p className="text-sd-sec"><span className="font-semibold text-sd-mint-text/80">Why analysts check this:</span> {step.why}</p>
              <p className="rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-1.5 py-1 text-sd-sevhigh-text/90"><span className="font-semibold">Micro-check:</span> {step.microCheck}</p>
            </div>
            <div className="space-y-1">
              <p className="rounded border border-sd-mint/25 bg-sd-mint/5 px-1.5 py-1 text-sd-mint-wash/90"><span className="font-semibold">Normal:</span> {step.normalVs.normal}</p>
              <p className="rounded border border-sd-sevcrit-btn/25 bg-sd-sevcrit-btn/5 px-1.5 py-1 text-sd-sevcrit-soft/90"><span className="font-semibold">Suspicious:</span> {step.normalVs.suspicious}</p>
              <button
                onClick={() => {
                  const el = document.querySelector(`[data-soc-guide="${step.anchor}"]`)
                  if (!el) return
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  el.classList.add('coach-spotlight')
                  window.setTimeout(() => el.classList.remove('coach-spotlight'), 2200)
                }}
                className="flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-0.5 text-[10px] font-semibold text-sd-mint-text hover:bg-sd-mint/20"
              >
                Take me there → <span className="font-mono text-[9px] text-sd-mint/60">{step.anchor}</span>
              </button>
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <button disabled={stepIdx === 0} onClick={() => goStep(stepIdx - 1)} className="rounded border border-sd-line-soft px-2 py-0.5 text-[10px] text-sd-sec disabled:opacity-40 hover:border-sd-sec-mid hover:text-sd-ink-2">Back</button>
            <button disabled={stepIdx === INVESTIGATION_STEPS.length - 1} onClick={() => goStep(stepIdx + 1)} className="rounded border border-sd-mint/40 bg-sd-mint/15 px-2 py-0.5 text-[10px] font-semibold text-sd-mint-wash disabled:opacity-40 hover:bg-sd-mint/25">Done — next step</button>
            <button onClick={() => goStep(0)} title="Restart the walkthrough" className="ml-auto flex items-center gap-1 bevel-tag px-1.5 py-0.5 text-[10px] text-sd-sec-mid hover:text-sd-sec-strong"><RotateCcw className="h-3 w-3" /> restart</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Exam-mode SLA timer chip (Phase 5 shift mode reuses this). */
export function ExamSlaTimer({ seconds }: { seconds: number }) {
  const late = seconds > 0
  return (
    <span className={cn('flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold', late ? 'border-sd-sevcrit-btn/40 text-sd-sevcrit-soft' : 'border-sd-line-soft text-sd-sec-mid')}>
      <TimerReset className="h-3 w-3" /> SLA {seconds}s
    </span>
  )
}

export const CoachIcons = { GraduationCap }
