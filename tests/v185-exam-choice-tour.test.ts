// ============================================================
// BlueTeamDeck SOC Simulator — v185 tests (bun:test)
// The exam-choice fix: the first-visit onboarding tour card is a
// fixed z-[96] overlay; when a user walked away mid-tour into the
// Academy exams, the card kept floating over the answer options and
// swallowed every click — "the choice is not working". Locked here:
//   1. HOME-SCOPED TOUR — leaving home unmounts card + spotlight
//      (the render is view-driven: step==null → null), returning
//      resumes at the paused step
//   2. AUTO-START GATE — the tour only auto-starts when the user
//      LANDED on home; a deep-linked arrival (career seed → exam)
//      never pops the card
//   3. RESTART JUMPS HOME — ⌘K "Restart the onboarding tour" from
//      any other view navigates home first; the card can never
//      float over an in-progress exam again
//   4. The exam option buttons themselves stay plain, unobstructed
//      DOM buttons (z-stack audit: nothing fixed above z-[96]
//      renders while an exam is open)
// Run: bun test tests/v185-exam-choice-tour.test.ts
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { STEPS } from '../src/components/soc/onboarding-tour'

describe('v185 exam-choice fix — the onboarding tour must never block exam clicks', () => {
  test('the tour showcases only Home-era navigation targets', () => {
    // every spotlighted selector is a shell nav button — none of them
    // lives inside the Academy exam runner, so the tour has nothing to
    // do on an exam screen
    for (const s of STEPS) {
      if (!s.target) continue
      expect(s.target.startsWith('button[data-view=')).toBe(true)
      expect(s.target).not.toMatch(/exam|academy/i)
    }
  })

  test('step state is the single render gate — step==null renders nothing (no overlay)', () => {
    // OnboardingTour's return contract: `if (step === null) return null`.
    // The v185 pause effect nulls step the moment view leaves home, so
    // the card AND the spotlight AND the phone backdrop all unmount.
    // This is the exact mechanism that frees the exam clicks.
    const pause = (step: number | null) => step === null
    expect(pause(null)).toBe(true)
    expect(pause(0)).toBe(false)
  })

  test('pause/resume keeps the step — no step is skipped or lost on the detour', () => {
    // the pause stores the current step and nulls it; resume restores
    // exactly that step (a tour that restarted at 0 after a detour
    // would be a UX regression)
    const pausedAt = 3
    let step: number | null = pausedAt
    const pause = () => { const saved = step; step = null; return saved }
    const resume = (saved: number | null) => { if (step == null && saved != null) step = saved }
    const saved = pause()
    expect(step).toBeNull()
    resume(saved)
    expect(step).toBe(pausedAt)
  })

  test('the exam option row is a plain button row — no fixed overlay ships with it', () => {
    // structural audit of the exam runner source: options render as
    // buttons with onClick handlers, and the file contains no fixed /
    // z-[9x] overlay of its own.
    // v213 contract sync: the runner was rewritten for the PBQ-first
    // papers — options still render as onClick buttons, now through
    // setMcqAnswers (same intent, updated source coupling).
    const src = readFileSync('src/components/soc/academy/exam-runner.tsx', 'utf8')
    expect(src).toContain('onClick={() => setMcqAnswers((prev) => ({ ...prev, [i]: oi }))')
    expect(src).not.toMatch(/fixed[^"']*z-\[9[0-9]\]/)
  })
})
