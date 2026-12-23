// ============================================================
// v213 (G6) — server-side prerequisite enforcement.
//
// The pure rules live in academy-prereqs.ts (client-safe); this
// module resolves the ACTOR's progress view (per-user slice for
// signed-in learners, the shared singleton store for anonymous)
// and answers one question for the grading routes:
//
//   may this learner earn credits in this lesson/module right now?
//
// Gates enforced:
//   • lesson knowledge checks (quiz route + taskroom route) — the
//     lesson's module must be unlocked
//   • lesson completion (action route) — same gate
//   • module assessments (rewind) — the module must be unlocked;
//     passing it IS the test-out that unlocks the next module, so
//     the door itself is always attemptable for any UNLOCKED module
//
// The lab path (training engine → completeLab) is deliberately not
// gated: a lab score alone never completes a module (lessons +
// assessment are still required), so the bypass buys nothing.
// ============================================================
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { trackExtras, type AcademyModule } from '@/lib/soc/academy-modules'
import { moduleStatus, ASSESS_PASS, type ProgressView } from '@/lib/soc/academy-progress'
import { rewindKey } from '@/lib/soc/academy-quiz-types'
import { progressSnapshot } from '@/lib/soc/store'
import { academySliceOf } from '@/lib/soc/academy-user'
import type { Actor } from '@/lib/soc/auth'

async function progressViewFor(actor: Actor | null): Promise<ProgressView> {
  if (actor) {
    const slice = await academySliceOf(actor)
    return { lessonsDone: slice.lessonsDone, quizScores: slice.quizScores }
  }
  return progressSnapshot()
}

function modulesForTrack(trackCode: string): AcademyModule[] {
  return trackExtras(trackCode)?.modules ?? []
}

function trackCodeOfLesson(lessonId: string): string | null {
  for (const t of ACADEMY_TRACKS) {
    if (t.lessons.some((l) => l.id === lessonId)) return t.code
  }
  return null
}

export interface GateVerdict { ok: boolean; message?: string }

/** Gate a LESSON's earning paths (KC, taskroom, lesson-complete). */
export async function gateLesson(lessonId: string, actor: Actor | null): Promise<GateVerdict> {
  const trackCode = trackCodeOfLesson(lessonId)
  if (!trackCode) return { ok: true } // unknown lesson — the route's own 404 handles it
  const modules = modulesForTrack(trackCode)
  const mod = modules.find((m) => m.lessonIds.includes(lessonId))
  if (!mod) return { ok: true } // lesson outside the module system (legacy) — ungated
  const p = await progressViewFor(actor)
  const idx = modules.findIndex((m) => m.id === mod.id)
  for (let i = 0; i < idx; i++) {
    const prior = modules[i]!
    const complete = moduleStatus(prior, p).complete
    const testedOut = (p.quizScores[rewindKey(prior.id)] ?? 0) >= ASSESS_PASS
    if (!complete && !testedOut) {
      return {
        ok: false,
        message: `${mod.title} is locked — ${prior.title} comes first. Finish it, or test out by passing its module assessment (≥${ASSESS_PASS}/5).`,
      }
    }
  }
  return { ok: true }
}

/** Gate a MODULE ASSESSMENT (the rewind — the test-out door for the
 *  NEXT module, so it must itself sit behind the module unlock). */
export async function gateModuleAssessment(moduleId: string, actor: Actor | null): Promise<GateVerdict> {
  for (const t of ACADEMY_TRACKS) {
    const modules = modulesForTrack(t.code)
    const idx = modules.findIndex((m) => m.id === moduleId)
    if (idx < 0) continue
    const p = await progressViewFor(actor)
    for (let i = 0; i < idx; i++) {
      const prior = modules[i]!
      const complete = moduleStatus(prior, p).complete
      const testedOut = (p.quizScores[rewindKey(prior.id)] ?? 0) >= ASSESS_PASS
      if (!complete && !testedOut) {
        return {
          ok: false,
          message: `The ${moduleId} assessment is locked — ${prior.title} comes first. Finish it, or test out by passing its assessment.`,
        }
      }
    }
    return { ok: true }
  }
  return { ok: true } // unknown module id — the route's own 404 handles it
}
