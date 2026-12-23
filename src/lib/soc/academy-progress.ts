// ============================================================
// CyberRange SOC — Academy 2.0 completion rules (client-safe)
//
// ONE authoritative definition of lesson / module / course
// completion, shared by the UI and mirrored by the server store.
// Reads only client-safe sources: curriculum, modules, exam
// META (never the server-side exam/quiz banks).
//
// Rules (master curriculum):
//   Lesson  = read  AND  knowledge check passed  (≥70%)
//   Module  = every lesson complete  AND  module assessment
//             passed (≥70%)  AND  module lab passed (≥70%)
//   Course  = every module complete  AND  capstone passed
//             (≥70%)  AND  final exam passed (≥70%)
//   Certificate = course complete, with the exact course name
// ============================================================

import { ACADEMY_TRACKS } from './academy-curriculum'
import { trackExtras, type AcademyModule } from './academy-modules'
import {
  lessonKcKey, rewindKey, LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT,
} from './academy-quiz-types'
import { ACADEMY_EXAM_META } from './academy-exam-meta'
import { EXAM_VARIANT_COUNTS, EXAM_LEVEL_CHOICES } from './academy-exam-level'
import { passPctForLevel, paperLevel } from './pbq/exam-shape'
import type { AcademyTrack } from './academy-types'

/** Knowledge-check pass mark (questions, e.g. 4 of 5). */
export const KC_PASS = Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT)
/** Module-assessment pass mark (questions, e.g. 4 of 5). */
export const ASSESS_PASS = Math.ceil(REWIND_QUESTIONS * QUIZ_PASS_PCT)
/** Percentage required to pass a hands-on lab / capstone scenario. */
export const LAB_PASS_PCT = 70

/** progress slices this module reads (subset of the app's SocProgress) */
export interface ProgressView {
  lessonsDone: string[]
  quizScores: Record<string, number>
}

export function labKey(moduleId: string): string {
  return `lab:${moduleId}`
}
export function capstoneKey(trackCode: string): string {
  // v71: case-proof the capstone key. The training engine writes the score
  // under the preset id from academy-modules ('soc101-capstone'), while older
  // readers constructed 'lab:SOC-101-capstone' — two spellings that never
  // matched, so capstone completion silently never registered. Normalizing to
  // lowercase on BOTH sides makes every historical and new spelling of the
  // same capstone resolve to one key.
  return `lab:${trackCode.toLowerCase()}-capstone`
}

export interface LessonStatus {
  id: string
  read: boolean
  kcPassed: boolean
  complete: boolean
}

export function lessonStatus(lessonId: string, p: ProgressView): LessonStatus {
  const read = p.lessonsDone.includes(lessonId)
  const kcPassed = (p.quizScores[lessonKcKey(lessonId)] ?? 0) >= KC_PASS
  return { id: lessonId, read, kcPassed, complete: read && kcPassed }
}

export interface ModuleStatus {
  mod: AcademyModule
  lessonsTotal: number
  lessonsRead: number
  kcsPassed: number
  assessPassed: boolean
  labPassed: boolean
  complete: boolean
}

export function moduleStatus(mod: AcademyModule, p: ProgressView): ModuleStatus {
  const lessons = mod.lessonIds.map((id) => lessonStatus(id, p))
  const lessonsRead = lessons.filter((l) => l.read).length
  const kcsPassed = lessons.filter((l) => l.kcPassed).length
  const assessPassed = (p.quizScores[rewindKey(mod.id)] ?? 0) >= ASSESS_PASS
  const labPassed = (p.quizScores[labKey(mod.id)] ?? 0) >= LAB_PASS_PCT
  return {
    mod,
    lessonsTotal: mod.lessonIds.length,
    lessonsRead,
    kcsPassed,
    assessPassed,
    labPassed,
    complete: lessonsRead === mod.lessonIds.length && kcsPassed === mod.lessonIds.length && assessPassed && labPassed,
  }
}

export interface CapstoneStatus {
  required: boolean
  passed: boolean
}

export interface CourseStatus {
  code: string
  track: AcademyTrack
  modules: ModuleStatus[]
  modulesComplete: number
  capstone: CapstoneStatus
  examId: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti' | undefined
  examPassed: boolean
  complete: boolean
  /** 0–100 overall course progress across every requirement */
  pct: number
  certificate: string
}

export function examPassed(examId: 'easy' | 'medium' | 'hard' | 'wire' | 'cloud' | 'det' | 'cti', p: ProgressView): boolean {
  const meta = ACADEMY_EXAM_META.find((e) => e.id === examId)
  if (!meta) return false
  // v213 + G1: the PBQ-first papers bank the RAW percentage under
  // exam:<id>:v2; the pass line is LEVEL-relative (L1 70 / L2 60 / L3 50)
  // — the tier gates sit at their tier, the specialists at their offered
  // paper levels.
  const baseMark = Math.round(100 * passPctForLevel(paperLevel(meta.tier, null)))
  const v2 = p.quizScores[`exam:${examId}:v2`]
  if (v2 != null && v2 >= baseMark) return true
  const best = p.quizScores[`exam:${examId}`]
  if (best != null && best >= Math.ceil(meta.count * meta.passPct)) return true
  // v156: course completion also accepts a LEVEL paper — a specialist
  // exam certifies when any of its offered level papers passes (the
  // base paper and the variants are one program). Tier gates have no
  // level variants, so phantom keys (exam:medium@L2) can never help —
  // the variant check is bounded by what the program actually OFFERS.
  for (const lvl of EXAM_LEVEL_CHOICES[examId] ?? []) {
    const v2Key = `exam:${examId}@${lvl}:v2`
    const v2v = p.quizScores[v2Key]
    if (v2v != null && v2v >= Math.round(100 * passPctForLevel(lvl))) return true
    const key = `exam:${examId}@${lvl}`
    const v = p.quizScores[key]
    if (v != null) {
      const variantCount = EXAM_VARIANT_COUNTS[`${examId}@${lvl}`]
      const mark = variantCount != null ? Math.ceil(variantCount * meta.passPct) : Math.ceil(meta.count * meta.passPct)
      if (v >= mark) return true
    }
  }
  return false
}

export function courseStatus(track: AcademyTrack, p: ProgressView): CourseStatus {
  const extras = trackExtras(track.code)
  const modules = (extras?.modules ?? []).map((m) => moduleStatus(m, p))
  const modulesComplete = modules.filter((m) => m.complete).length
  const capstoneRequired = !!extras
  // v71: exam-only capstones (no lab, e.g. NET-401) complete through the exam
  // itself; lab capstones read the case-normalized key plus the legacy
  // uppercase spelling so historical scores still count.
  const capstoneHasLab = !!extras?.capstone?.lab
  const capstoneScore = Math.max(
    p.quizScores[capstoneKey(track.code)] ?? 0,
    p.quizScores[`lab:${track.code}-capstone`] ?? 0,
  )
  const examId = track.examId
  const examOk = examId ? examPassed(examId, p) : false
  const capstonePassed = !capstoneRequired ? true
    : capstoneHasLab ? capstoneScore >= LAB_PASS_PCT
      : examOk
  const complete = capstoneRequired
    ? modulesComplete === modules.length && capstonePassed && examOk
    : modulesComplete === modules.length

  // weighted progress: lessons 30% (read+kc), assessments 20%, labs 15%,
  // capstone 15%, exam 20%
  const totalLessons = modules.reduce((s, m) => s + m.lessonsTotal, 0)
  const readPts = modules.reduce((s, m) => s + m.lessonsRead, 0)
  const kcPts = modules.reduce((s, m) => s + m.kcsPassed, 0)
  const lessonPct = totalLessons ? (readPts + kcPts) / (2 * totalLessons) : 1
  const assessPct = modules.length ? modules.filter((m) => m.assessPassed).length / modules.length : 1
  const labPct = modules.length ? modules.filter((m) => m.labPassed).length / modules.length : 1
  const pct = Math.round(
    100 * (0.30 * lessonPct + 0.20 * assessPct + 0.15 * labPct + 0.15 * (capstonePassed ? 1 : 0) + 0.20 * (examOk ? 1 : 0)),
  )
  return {
    code: track.code,
    track,
    modules,
    modulesComplete,
    capstone: { required: capstoneRequired, passed: capstonePassed },
    examId,
    examPassed: examOk,
    complete,
    pct,
    certificate: track.meta.certificate,
  }
}

/** all four course statuses, in path order */
export function allCourseStatuses(p: ProgressView): CourseStatus[] {
  return ACADEMY_TRACKS.map((t) => courseStatus(t, p))
}

/** the next activity the learner should open in a course (continue-learning) */
export function nextActivity(
  track: AcademyTrack,
  p: ProgressView,
): { kind: 'lesson' | 'kc' | 'assessment' | 'lab' | 'capstone' | 'exam'; label: string; lessonId?: string; moduleId?: string } {
  const extras = trackExtras(track.code)
  if (!extras) return { kind: 'lesson', label: track.lessons[0]?.title ?? '' }
  for (const mod of extras.modules) {
    const st = moduleStatus(mod, p)
    for (const lid of mod.lessonIds) {
      const ls = lessonStatus(lid, p)
      if (!ls.read) {
        const lesson = track.lessons.find((l) => l.id === lid)
        return { kind: 'lesson', label: lesson?.title ?? lid, lessonId: lid, moduleId: mod.id }
      }
      if (!ls.kcPassed) {
        const lesson = track.lessons.find((l) => l.id === lid)
        return { kind: 'kc', label: `Knowledge check — ${lesson?.title ?? lid}`, lessonId: lid, moduleId: mod.id }
      }
    }
    if (!st.assessPassed) return { kind: 'assessment', label: `Module assessment — ${mod.title}`, moduleId: mod.id }
    if (!st.labPassed) return { kind: 'lab', label: mod.labTitle, moduleId: mod.id }
  }
  const cs = courseStatus(track, p)
  if (!cs.capstone.passed) return { kind: 'capstone', label: extras.capstone.title }
  if (!cs.examPassed && track.examId) return { kind: 'exam', label: 'Final assessment' }
  return { kind: 'lesson', label: 'Course complete — review any lesson', lessonId: track.lessons[0]?.id }
}

/* ---------------- v93: three-state completion + practical mastery ----------------
 * The 2026 curriculum upgrade's progress contract:
 *   NOT_STARTED — anything without read AND KC-pass together
 *   COMPLETED   — read + KC pass (the classic pair; migration-safe:
 *                 pre-upgrade progress derives to COMPLETED, never rewritten)
 *   TESTED_OUT  — COMPLETED plus the explicit test-out marker
 * Mastery is SEPARATE and only the module lab ≥70 can award it —
 * checkpoints (read + KC) NEVER award mastery, by design.
 * ---------------- */
export function testedOutKey(lessonId: string): string {
  return `testedout:${lessonId}`
}

export interface LessonStatusV93 {
  id: string
  read: boolean
  kcPassed: boolean
  complete: boolean
  /** NOT_STARTED | COMPLETED | TESTED_OUT */
  completion: 'NOT_STARTED' | 'COMPLETED' | 'TESTED_OUT'
  /** NOT_ASSESSED | PRACTICALLY_MASTERED — only the module lab awards it */
  mastery: 'NOT_ASSESSED' | 'PRACTICALLY_MASTERED'
}

export function lessonStatusV93(lessonId: string, moduleId: string, p: ProgressView): LessonStatusV93 {
  const read = p.lessonsDone.includes(lessonId)
  const kcPassed = (p.quizScores[lessonKcKey(lessonId)] ?? 0) >= KC_PASS
  const testedOut = (p.quizScores[testedOutKey(lessonId)] ?? 0) > 0
  const complete = read && kcPassed
  const completion: LessonStatusV93['completion'] = !complete ? 'NOT_STARTED' : testedOut ? 'TESTED_OUT' : 'COMPLETED'
  const labScore = p.quizScores[labKey(moduleId)] ?? 0
  const mastery: LessonStatusV93['mastery'] = labScore >= LAB_PASS_PCT ? 'PRACTICALLY_MASTERED' : 'NOT_ASSESSED'
  return { id: lessonId, read, kcPassed, complete, completion, mastery }
}
