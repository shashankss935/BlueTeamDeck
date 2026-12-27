'use client'

// ============================================================
// Onboarding tour (v25) — a first-visit, five-stop walkthrough of
// the platform. Zero dependencies: a fixed card anchored near the
// step's target element (scrollIntoView + spotlight ring), step
// state in React, completion in localStorage (`soc-tour-done`).
// Re-run anytime from the ⌘K palette action.
// ============================================================

import { useEffect, useState } from 'react'
import { Compass, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const TOUR_DONE_KEY = 'soc-tour-done'

export interface TourStep {
  title: string
  text: string
  /** CSS selector of the element to spotlight; omit for a centered welcome/close */
  target?: string
}

// v185: exported — the exam-choice test pins the tour's target contract
// (only shell nav buttons; nothing inside the Academy exam runner).
export const STEPS: TourStep[] = [
  {
    title: 'Welcome to BlueTeamDeck SOC',
    text: 'This is a live training SOC: a detection engine streams alerts continuously, and every view you see works on that live estate. Take the 60-second tour — you can restart it anytime from the ⌘K palette.',
  },
  {
    title: 'Alert Triage — the queue',
    target: 'button[data-view="triage"]',
    text: 'Your bread and butter. Every alert carries raw evidence, enrichment, MITRE mapping and a graded five-question investigation. Classify TP / FP / benign — the engine scores you and explains wrong calls.',
  },
  {
    title: 'Training Lab — learn by doing',
    target: 'button[data-view="training"]',
    text: 'Choose a level (L1 triage → L2 investigation → L3 hunt), a mode and a category, and get a scored scenario with a real decision script. L1 is guided; L3 assumes senior craft.',
  },
  {
    title: 'Threat Hunt — find what no rule caught',
    target: 'button[data-view="hunt"]',
    text: 'The TaHiTI loop: pick a hypothesis, run its query plan against the live pool, pivot on entities, triage every lead, and close with a documented outcome. Gaps you find feed the IOA rule pack.',
  },
  {
    title: 'Career — your roadmap',
    target: 'button[data-view="career"]',
    text: 'Eleven role tracks measured on what you actually did here. Set a goal role, follow the curriculum chips, and watch the skill-gap matrix shrink as you train.',
  },
  {
    title: 'Ready, analyst',
    text: 'Everything you do logs itself: a work window opens as you triage and banks into the After-Action Report when you go idle — no clock to punch, no buttons to press. Good hunting.',
  },
]

export function OnboardingTour() {
  const [step, setStep] = useState<number | null>(null)
  const [spotRect, setSpotRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null)

  // first visit only
  useEffect(() => {
    try {
      if (!localStorage.getItem(TOUR_DONE_KEY)) {
        const t = setTimeout(() => setStep(0), 900) // let the shell settle
        return () => clearTimeout(t)
      }
    } catch { /* private mode — skip the tour */ }
  }, [])

  // ⌘K palette "Restart the onboarding tour" action
  useEffect(() => {
    const restart = () => setStep(0)
    window.addEventListener('soc:restart-tour', restart)
    return () => window.removeEventListener('soc:restart-tour', restart)
  }, [])

  // spotlight tracking for steps with a target — all state updates happen
  // inside the async place() callback (DOM must settle first), never
  // synchronously in the effect body
  useEffect(() => {
    const place = () => {
      const sel = step == null ? undefined : STEPS[step]?.target
      if (!sel) { setSpotRect(null); return }
      // pick the first VISIBLE match (mobile nav strip is hidden on desktop,
      // desktop sidebar hidden on mobile) — offsetParent is null for display:none
      const el = Array.from(document.querySelectorAll(sel)).find((n) => (n as HTMLElement).offsetParent !== null) as HTMLElement | undefined
      if (!el) { setSpotRect(null); return }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      const r = el.getBoundingClientRect()
      setSpotRect({ top: r.top, left: r.left, width: r.width, height: r.height })
    }
    // step === null renders nothing, so there is no spotlight to clear
    if (step == null) return
    const t = setTimeout(place, 80)
    window.addEventListener('resize', place)
    return () => { clearTimeout(t); window.removeEventListener('resize', place) }
  }, [step])

  useEffect(() => {
    if (step === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStep(null)
        try { localStorage.setItem(TOUR_DONE_KEY, '1') } catch { /* ignore */ }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  const finish = () => {
    setStep(null)
    try { localStorage.setItem(TOUR_DONE_KEY, '1') } catch { /* ignore */ }
  }

  if (step === null) return null
  const s = STEPS[step]
  const last = step === STEPS.length - 1

  // card position: near the spotlight when there is one, centered otherwise
  const cardStyle: React.CSSProperties = spotRect
    ? spotRect.top > window.innerHeight / 2
      ? { bottom: window.innerHeight - spotRect.top + 14, left: Math.max(12, Math.min(spotRect.left, window.innerWidth - 372)) }
      : { top: spotRect.top + spotRect.height + 14, left: Math.max(12, Math.min(spotRect.left, window.innerWidth - 372)) }
    : { bottom: 96, left: '50%', transform: 'translateX(-50%)' }

  return (
    <>
      {spotRect ? (
        <span
          aria-hidden
          className="pointer-events-none fixed z-[109] rounded-md ring-2 ring-sd-cobalt transition-all duration-200"
          style={{ top: spotRect.top - 4, left: spotRect.left - 4, width: spotRect.width + 8, height: spotRect.height + 8 }}
        />
      ) : null}
      <div role="dialog" aria-label="Onboarding tour" className="fixed z-[110] w-[360px] max-w-[calc(100vw-24px)] rounded-lg border border-sd-line bg-sd-surface p-4 shadow-[var(--shadow-elevated)]" style={cardStyle}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-sd-sec-dim">
            <Compass className="h-3.5 w-3.5 text-sd-cobalt" /> Step {step + 1} of {STEPS.length}
          </div>
          <button
            type="button"
            aria-label="Skip tour"
            onClick={finish}
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-sd-sec-mid transition-colors hover:bg-sd-surface2 hover:text-sd-ink"
          >
            Skip <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <h3 className="mt-1.5 text-[14px] font-semibold text-sd-ink">{s.title}</h3>
        <p className="mt-1 text-[12px] leading-relaxed text-sd-sec">{s.text}</p>
        <div className="mt-3.5 flex items-center justify-between border-t border-sd-line-soft pt-3">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <span key={i} className={cn('h-1.5 w-1.5 rounded-full transition-colors', i === step ? 'bg-sd-cobalt' : i < step ? 'bg-sd-cobalt/40' : 'bg-sd-line')} />
            ))}
          </div>
          <div className="flex gap-1.5">
            {step > 0 ? (
              <Button size="sm" variant="outline" className="h-7 border-sd-line px-2.5 text-[11px]" onClick={() => setStep(step - 1)}>Back</Button>
            ) : null}
            <Button size="sm" className="h-7 bg-sd-cobalt-btn px-3 text-[11px] font-medium text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep" onClick={() => (last ? finish() : setStep(step + 1))}>
              {last ? 'Start working' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

/** Restart the tour programmatically (⌘K palette action / help button). */
export function startOnboardingTour(): void {
  try { localStorage.removeItem(TOUR_DONE_KEY) } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('soc:restart-tour'))
}
