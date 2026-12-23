// ============================================================
// v213 (G6) — module prerequisites + test-out.
//
// Within a course, modules unlock in order: module N opens when
// every earlier module is COMPLETE (lessons + assessment + lab —
// the moduleStatus evaluator) OR test-out-credited (its module
// assessment passed at ≥4/5 — the classic skip-ahead: prove the
// knowledge, move on).
//
//   • moduleAssessPassed / moduleComplete — the two credit states
//   • moduleUnlocked(courseModules, moduleId, p) — the gate
//   • lessonModuleOf(courseModules, lessonId) — which module owns a
//     lesson (the server enforcement + the studio gate both use it)
//
// Client-safe (reads only the ProgressView + module metadata — the
// same pure-evaluator style as academy-progress.ts). Server
// enforcement lives in the quiz/taskroom/action routes.
// ============================================================
import { moduleStatus, ASSESS_PASS, type ProgressView } from './academy-progress'
import { rewindKey } from './academy-quiz-types'
import type { AcademyModule } from './academy-modules'

/** The module assessment (rewind) passed — the TEST-OUT credit state. */
export function moduleAssessPassed(mod: AcademyModule, p: ProgressView): boolean {
  return (p.quizScores[rewindKey(mod.id)] ?? 0) >= ASSESS_PASS
}

/** Full module completion (lessons + assessment + lab). */
export function moduleComplete(mod: AcademyModule, p: ProgressView): boolean {
  return moduleStatus(mod, p).complete
}

/** A module carries prerequisite credit when complete OR test-out passed. */
export function moduleCredited(mod: AcademyModule, p: ProgressView): boolean {
  return moduleComplete(mod, p) || moduleAssessPassed(mod, p)
}

/** The G6 gate: a module is unlocked when every EARLIER module in the
 *  course carries credit. The first module is always unlocked. */
export function moduleUnlocked(modules: AcademyModule[], moduleId: string, p: ProgressView): boolean {
  const idx = modules.findIndex((m) => m.id === moduleId)
  if (idx <= 0) return true
  for (let i = 0; i < idx; i++) {
    if (!moduleCredited(modules[i]!, p)) return false
  }
  return true
}

/** The module that owns a lesson (null when the lesson is not in the set). */
export function lessonModuleOf(modules: AcademyModule[], lessonId: string): AcademyModule | null {
  for (const m of modules) if (m.lessonIds.includes(lessonId)) return m
  return null
}

export interface ModuleGateInfo {
  locked: boolean
  /** the module you must finish (or test out of) to unlock this one */
  blockingModuleId: string | null
  blockingTitle: string | null
  /** true when the blocking module is one assessment pass away */
  testOutAvailable: boolean
}

/** Rich gate info for the client: WHY a module is locked and the
 *  shortest way through (finish the blocker, or test out of it). */
export function moduleGateInfo(modules: AcademyModule[], moduleId: string, p: ProgressView): ModuleGateInfo {
  const idx = modules.findIndex((m) => m.id === moduleId)
  if (idx <= 0) return { locked: false, blockingModuleId: null, blockingTitle: null, testOutAvailable: false }
  for (let i = idx - 1; i >= 0; i--) {
    const mod = modules[i]!
    if (!moduleCredited(mod, p)) {
      return {
        locked: true,
        blockingModuleId: mod.id,
        blockingTitle: mod.title,
        testOutAvailable: !moduleAssessPassed(mod, p),
      }
    }
  }
  return { locked: false, blockingModuleId: null, blockingTitle: null, testOutAvailable: false }
}

/** Which module a LESSON belongs to + its gate, in one call (the
 *  enforcement points in the routes and the studio gate use this). */
export function lessonGateFor(
  modules: AcademyModule[], lessonId: string, p: ProgressView,
): { module: AcademyModule | null; gate: ModuleGateInfo } {
  const mod = lessonModuleOf(modules, lessonId)
  if (!mod) return { module: null, gate: { locked: false, blockingModuleId: null, blockingTitle: null, testOutAvailable: false } }
  return { module: mod, gate: moduleGateInfo(modules, mod.id, p) }
}
