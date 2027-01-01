'use client'

// ============================================================
// v200 — Guide Mode, the platform-wide teaching layer.
// ------------------------------------------------------------
// THE CONTRACT (per the upgrade request):
//   Guide mode ON  → every module teaches: a "How this works"
//                    card (mechanics, scoring, feature surface)
//                    + a step-by-step "How to investigate here"
//                    walkthrough (where/why/normal-vs-suspicious/
//                    micro-check, with "Take me there" spotlight
//                    on the real data-soc-guide anchors).
//   Guide mode OFF → NOTHING renders anywhere: no cards, no
//                    coach, no hints, no guides — exam conditions.
//
// One flag governs all of it: progress.guidedMode (persisted in
// the analyst profile, toggled by the SAME 'guided-mode' action
// the triage switch uses — header pin, triage switch, and any
// other mount stay in sync automatically through the store).
//
//   • GuidePin      — the master ON/OFF switch for the app-shell
//                     header (label "Guide mode", explicit switch,
//                     aria + data-testid).
//   • GuideOverlay  — per-module teaching card: collapsible
//                     "How this works" + expandable walkthrough.
//                     Mounted ONCE by the shell above every view;
//                     self-gating on guidedMode.
//   • GuideHint     — the one-line strip (curriculum-sourced copy
//                     replaces the v88 static strings).
//   • guideHidden   — per-view dismissal (localStorage), so the
//                     overlay does not re-open on every visit.
// ============================================================

import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { BookOpen, ChevronDown, ChevronRight, Compass, Lightbulb, RotateCcw, X } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useSoc, type SocView } from '@/store/soc-client'
import { GUIDES } from '@/lib/soc/guide-curriculum'
import { cn } from '@/lib/utils'

const HIDDEN_KEY = 'cr-soc-guide-hidden-views'

function loadHidden(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(HIDDEN_KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch { return new Set() }
}

function saveHidden(s: Set<string>) {
  try { window.localStorage.setItem(HIDDEN_KEY, JSON.stringify([...s])) } catch { /* ignore */ }
}

/** v200 — master Guide-mode switch for the header. Same persisted flag +
 *  action as every other mount; the label says what it governs.
 *  Turning ON also un-dismisses the current module's guide so "ON"
 *  always means "teaching is visible" again. */
export function GuidePin() {
  // v211 PERF: selective subscription (was selector-less → re-rendered on
  // every telemetry tick; renders only these slices).
  const { progress, act, view, guideMode, setGuideMode } = useSoc(
    useShallow((s) => ({
      progress: s.progress,
      act: s.act,
      view: s.view,
      guideMode: s.guideMode,
      setGuideMode: s.setGuideMode,
    })),
  )
  const soloOrReview = guideMode === 'solo' || guideMode === 'review'
  const guided = (progress?.guidedMode ?? true) && !soloOrReview
  const toggle = (v: boolean) => {
    if (v) reopenGuide(view)
    setGuideMode(v ? 'guided' : 'solo')
    void act({ type: 'guided-mode', enabled: v })
  }
  return (
    <div
      data-testid="guide-mode-switch"
      className="tip flex shrink-0 items-center gap-1 rounded-md border border-sd-line/60 bg-sd-surface/60 px-1 py-0.5 sm:gap-1.5 sm:px-2 sm:py-1"
      data-tip={guided
        ? 'Guide mode ON — every module teaches: how it works + how to investigate. Click the switch for exam conditions.'
        : 'Guide mode OFF — exam conditions, no guides anywhere. Click the switch to turn teaching back on.'}
    >
      <BookOpen className={cn('hidden h-3.5 w-3.5 shrink-0 sm:block', guided ? 'text-sd-mint' : 'text-sd-sec-dim')} />
      <span className="hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-sd-sec xl:inline">Guide mode</span>
      <Switch
        checked={guided}
        onCheckedChange={toggle}
        aria-label={guided ? 'Turn guide mode off (exam conditions)' : 'Turn guide mode on (teaching)'}
        className="h-5 w-9 data-[state=checked]:bg-sd-mint sm:h-6 sm:w-10"
      />
    </div>
  )
}

/** v200 — the per-module teaching overlay. Mounted once by the shell,
 *  above every view; renders NOTHING when guide mode is off or the
 *  analyst dismissed it for this view (re-open via the Guide button). */
export function GuideOverlay({ view }: { view: SocView }) {
  const { progress, guideMode } = useSoc(
    useShallow((s) => ({ progress: s.progress, guideMode: s.guideMode })),
  )
  const soloOrReview = guideMode === 'solo' || guideMode === 'review'
  const guided = (progress?.guidedMode ?? true) && !soloOrReview
  const cur = GUIDES[view]
  const [dismissed, setDismissed] = useState(false)
  const [restored, setRestored] = useState(false)
  const [open, setOpen] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)

  // localStorage only after mount (SSR-safe hydrate; batched per the house
  // lint pattern — no synchronous setState inside the effect body).
  // v201 lint fix: hydrate + walkthrough-reset share ONE deferred timer —
  // no synchronous setState in the effect body (cascading-render lint), and
  // the reset rides the same 0ms tick as the localStorage hydrate so the
  // overlay never flashes step 3 of the previous module.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDismissed(loadHidden().has(view))
      setRestored(true)
      setStepIdx(0)
      setOpen(false)
    }, 0)
    return () => window.clearTimeout(t)
  }, [view])

  // v200: a dismissed guide re-opens when reopenGuide fires (switch turned
  // ON, or the ⌘K palette action) — localStorage only after mount
  useEffect(() => {
    const onReopen = () => setDismissed(false)
    window.addEventListener('cr-soc-guide-reopen', onReopen)
    return () => window.removeEventListener('cr-soc-guide-reopen', onReopen)
  }, [])

  if (!guided || !cur) return null
  if (restored && dismissed) return null

  const steps = cur.steps ?? []
  const step = steps[stepIdx]

  const dismiss = () => {
    const s = loadHidden()
    s.add(view)
    saveHidden(s)
    setDismissed(true)
  }

  const takeMeThere = (anchor: string | undefined) => {
    if (!anchor) return
    const el = document.querySelector(`[data-soc-guide="${anchor}"]`) as HTMLElement | null
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.add('coach-spotlight')
    window.setTimeout(() => el.classList.remove('coach-spotlight'), 2200)
  }

  return (
    <section
      data-testid={`guide-overlay-${view}`}
      aria-label={`Guide: ${cur.title}`}
      className="rounded-lg border border-sd-mint/25 bg-sd-mint/[0.04]"
    >
      {/* v222 P1-1 SLIM STRIP: the module guide is ONE header row by default
          — the teaching body (how this module works + the step walkthrough)
          unfolds in place. Every module keeps its guide; the desk stops
          paying 8+ lines of layout for it on every view. */}
      <div className="flex min-h-8 flex-nowrap items-center gap-2 px-3 py-0.5">
        <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">
          <Compass className="h-3 w-3" /> Guide · {cur.title}
        </span>
        <button
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title={open ? 'Fold the guide strip' : 'How this module works — the teaching walkthrough'}
          className="flex min-h-[24px] min-w-0 flex-1 items-center gap-1 rounded text-left"
        >
          {open ? <ChevronDown className="h-3 w-3 shrink-0 text-sd-mint-text" /> : <ChevronRight className="h-3 w-3 shrink-0 text-sd-mint-text" />}
          <span className="truncate text-[11px] font-medium text-sd-sec-strong">How this module works{steps.length ? ` · ${steps.length}-step walkthrough` : ''}</span>
        </button>
        {open && steps.length ? (
          <span className="font-mono text-[10px] text-sd-sec-mid">{stepIdx + 1}/{steps.length}</span>
        ) : null}
        <button
          onClick={() => { setOpen(false); dismiss() }}
          aria-label="Dismiss the guide for this module"
          title="Hide the guide for this module (re-open with the header Guide button)"
          className="ml-auto rounded-md p-1 text-sd-sec-dim transition-colors hover:bg-sd-surface2 hover:text-sd-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {open ? (
      <div className="space-y-2 border-t border-sd-line/60 px-2.5 py-2">
      {/* how this works */}
      <div>
        <div className="text-[11px] font-semibold text-sd-ink-2">How this module works</div>
        <p className="mt-1 text-[11px] leading-relaxed text-sd-sec">{cur.works}</p>
        {cur.mechanics?.length ? (
          <ul className="mt-1.5 space-y-0.5">
            {cur.mechanics.map((m, i) => (
              <li key={i} className="text-[10px] leading-snug text-sd-sec-mid">• {m}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* how to investigate here — the step walkthrough */}
      {steps.length ? (
        <div className="border-t border-sd-line/60 pt-2">
          <div className="text-[11px] font-semibold text-sd-ink-2">How to investigate here — {steps.length}-step walkthrough</div>
          {step ? (
            <div className="mt-1.5">
              <div className="text-[11px] font-semibold text-sd-ink-2">{stepIdx + 1} · {step.title}</div>
              <div className="mt-1 grid gap-1.5 text-[10px] leading-relaxed md:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-sd-sec"><span className="font-semibold text-sd-mint-text/80">Where to look:</span> {step.where}</p>
                  <p className="text-sd-sec"><span className="font-semibold text-sd-mint-text/80">Why analysts check this:</span> {step.why}</p>
                  <p className="rounded border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/5 px-1.5 py-1 text-sd-sevhigh-text/90"><span className="font-semibold">Micro-check:</span> {step.microCheck}</p>
                  {step.anchor ? (
                    <button
                      onClick={() => takeMeThere(step.anchor)}
                      className="flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-0.5 text-[10px] font-semibold text-sd-mint-text hover:bg-sd-mint/20"
                    >
                      Take me there →
                    </button>
                  ) : null}
                </div>
                <div className="space-y-1">
                  <p className="rounded border border-sd-mint/25 bg-sd-mint/5 px-1.5 py-1 text-sd-mint-text/90"><span className="font-semibold">Normal:</span> {step.normalVs.normal}</p>
                  <p className="rounded border border-sd-sevcrit-btn/25 bg-sd-sevcrit-btn/5 px-1.5 py-1 text-sd-sevcrit-soft/90"><span className="font-semibold">Suspicious:</span> {step.normalVs.suspicious}</p>
                </div>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx(stepIdx - 1)}
                  className="rounded border border-sd-line-soft px-2 py-0.5 text-[10px] text-sd-sec disabled:opacity-40 hover:border-sd-sec-mid hover:text-sd-ink-2"
                >
                  Back
                </button>
                <button
                  disabled={stepIdx === steps.length - 1}
                  onClick={() => setStepIdx(stepIdx + 1)}
                  className="rounded border border-sd-mint/40 bg-sd-mint/15 px-2 py-0.5 text-[10px] font-semibold text-sd-mint-text disabled:opacity-40 hover:bg-sd-mint/25"
                >
                  Done — next step
                </button>
                <button
                  onClick={() => setStepIdx(0)}
                  title="Restart the walkthrough"
                  className="ml-auto flex items-center gap-1 bevel-tag px-1.5 py-0.5 text-[10px] text-sd-sec-mid hover:text-sd-sec-strong"
                >
                  <RotateCcw className="h-3 w-3" /> restart
                </button>
              </div>
              {/* step dots */}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {steps.map((_, i) => (
                  <span key={i} className={cn('h-1.5 w-1.5 rounded-full transition-colors', i === stepIdx ? 'bg-sd-mint' : i < stepIdx ? 'bg-sd-mint/50' : 'bg-sd-line-soft')} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      </div>
      ) : null}
    </section>
  )
}

/** v200 → v222 P1-1: the shell strip is RETIRED — the v200 GuideHint and the
 *  v88 GuidedHint were two thin hint surfaces never mounted in the current
 *  shell (the v215 4-mode Guide Loop carries per-alert coaching; the module
 *  guide is the slim strip above). Kept for the v200 test contract (the
 *  early-return is pinned); do not mount it anywhere. */
export function GuideHint({ view }: { view: SocView }) {
  const { progress, guideMode } = useSoc(
    useShallow((s) => ({ progress: s.progress, guideMode: s.guideMode })),
  )
  if (!(progress?.guidedMode ?? true)) return null
  if (guideMode === 'solo' || guideMode === 'review') return null
  const cur = GUIDES[view]
  if (!cur) return null
  return (
    <div data-testid="guided-hint" className="flex items-start gap-2 rounded-lg border border-sd-mint/25 bg-sd-mint/5 px-3 py-2">
      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint" />
      <p className="text-[11px] leading-snug text-sd-mint-text/80">{cur.hint}</p>
    </div>
  )
}

/** v200 — programmatic re-open of a dismissed guide (the header Guide button
 *  calls this before toggling the switch, so ON always means visible). */
export function reopenGuide(view: SocView): void {
  const s = loadHidden()
  if (s.delete(view)) saveHidden(s)
  window.dispatchEvent(new CustomEvent('cr-soc-guide-reopen', { detail: view }))
}
