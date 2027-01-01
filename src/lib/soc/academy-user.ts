// ============================================================
// v213 (MULTIUSER) — per-user academy data layer.
//
// PRODUCT_MODE=MULTIUSER isolation: every academy artifact of a
// signed-in learner lives in a userId-keyed namespace:
//   profile row   user:<userId>                (AnalystProfile)
//   lesson row    user:<userId>:<lessonId>     (LessonProgress, done)
//   quiz row      user:<userId>:<key>:quiz      (LessonProgress, score)
//   achievement   user:<userId>:<achId>         (Achievement)
//   exam attempt  ExamAttempt rows (userId column)
//   certificate   Certificate rows (userId column)
//
// Row-id scoping + request-scoped reads give isolation without
// touching the shared SOC workspace (the live simulation floor —
// alerts, incidents, vulnerability state — stays shared by design).
//
// Completion semantics are THE SAME code as the singleton path:
// this layer writes raw rows, and every completion/graduation
// judgment goes through the pure evaluators in academy-progress.ts
// operating on the user's OWN slice — no drifted copy of the rules.
//
// Anonymous requests never enter this module (callers pass null and
// keep the singleton store behavior exactly as before).
// ============================================================
import { randomBytes, randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { ACHIEVEMENTS } from '@/lib/soc/academy'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import {
  lessonKcKey, rewindKey, LESSON_KC_QUESTIONS, REWIND_QUESTIONS, QUIZ_PASS_PCT,
} from '@/lib/soc/academy-quiz-types'
import { lessonStatus, moduleStatus, courseStatus, capstoneKey, KC_PASS, ASSESS_PASS, LAB_PASS_PCT,
  type ProgressView } from '@/lib/soc/academy-progress'
import { SOC_EXAMS, examById, examKey, passMark } from '@/lib/soc/academy-exams'
import { examMetaById } from '@/lib/soc/academy-exam-meta'
import { passPctForLevel, paperLevel } from '@/lib/soc/pbq/exam-shape'
import type { Actor } from '@/lib/soc/auth'
import { workspaceSliceOf } from '@/lib/soc/profile-shared'
export { workspaceSliceOf }

// ---------------- row-id conventions ----------------
export const userProfileRowId = (userId: string) => `user:${userId}`
const userLessonRowId = (userId: string, lessonId: string) => `user:${userId}:${lessonId}`
const userQuizRowId = (userId: string, key: string) => `user:${userId}:${key}:quiz`
const userAchievementRowId = (userId: string, achievementId: string) => `user:${userId}:${achievementId}`
const userPrefix = (userId: string) => `user:${userId}:`

/** The user's academy slice — the ProgressView every pure evaluator takes. */
export interface UserWorkspaceSlice {
  totalTriages: number
  correctTriages: number
  accuracy: number
  escalations: number
  incidentsClosed: number
  playbooksUsed: number
  shiftCount: number
  streak: number
  bestStreak: number
  guidedMode: boolean
  targetTrack: string | null
}

export interface UserAcademySlice extends ProgressView {
  xp: number
  achievements: Array<{ id: string; unlockedAt: string }>
  workspace: UserWorkspaceSlice
}

// ---------------- reads ----------------
export async function academySliceOf(user: Actor): Promise<UserAcademySlice> {
  const prefix = userPrefix(user.id)
  const [profile, rows, achievements] = await Promise.all([
    db.analystProfile.findUnique({ where: { id: userProfileRowId(user.id) } }),
    db.lessonProgress.findMany({ where: { id: { startsWith: prefix } } }),
    db.achievement.findMany({ where: { id: { startsWith: prefix } } }),
  ])
  const quizScores: Record<string, number> = {}
  const lessonsDone: string[] = []
  for (const r of rows) {
    const stripped = r.id.slice(prefix.length)
    if (r.id.endsWith(':quiz')) {
      if (r.quizScore != null) quizScores[stripped.replace(/:quiz$/, '')] = r.quizScore
    } else if (!stripped.includes(':')) {
      // lesson-completion rows carry no colon (same rule as the
      // singleton hydration filter — quiz/rewind keys never bank)
      lessonsDone.push(stripped)
    }
  }
  return {
    xp: profile?.xp ?? 0,
    lessonsDone,
    quizScores,
    achievements: achievements.map((a) => ({ id: a.id.slice(prefix.length), unlockedAt: a.unlockedAt.toISOString() })),
    workspace: workspaceSliceOf(profile),
  }
}

// ---------------- writes: XP + quiz scores ----------------
async function bumpUserXp(userId: string, delta: number): Promise<void> {
  if (delta <= 0) return
  await db.analystProfile.upsert({
    where: { id: userProfileRowId(userId) },
    create: { id: userProfileRowId(userId), xp: delta },
    update: { xp: { increment: delta } },
  })
}

/**
 * Per-user mirror of store.completeQuiz: best score kept, only the
 * improvement pays XP, scholar + graduation achievements re-checked
 * against the user's OWN slice. Returns the same ActionResult shape.
 */
export async function recordQuizFor(
  user: Actor, key: string, score: number, total: number, xpPerCorrect: number,
): Promise<{ ok: boolean; kind: 'info' | 'good' | 'achievement'; xpDelta?: number; message: string }> {
  const prior = await quizScoreFor(user, key)
  if (prior != null && prior >= score) {
    return { ok: true, kind: 'info', message: `Scored ${score}/${total} — your best remains ${prior}/${total}.` }
  }
  await db.lessonProgress.upsert({
    where: { id: userQuizRowId(user.id, key) },
    create: { id: userQuizRowId(user.id, key), quizScore: score },
    update: { quizScore: score },
  }).catch(() => {})
  const exam = key.startsWith('exam:') ? examById(key.slice(5)) : undefined
  const per = exam?.xpPerCorrect ?? xpPerCorrect
  const xp = (score - (prior ?? 0)) * per
  await bumpUserXp(user.id, xp)
  await checkScholarAchievementsFor(user)
  await checkPathGraduateFor(user)
  const perfect = score === total
  const noun = key.startsWith('exam:') ? 'Exam' : key.startsWith('rewind:') ? 'Module assessment' : key.startsWith('lab:') ? 'Hands-on lab' : 'Knowledge check'
  return { ok: true, kind: perfect ? 'achievement' : 'good', xpDelta: xp, message: `${noun} scored ${score}/${total}.${xp > 0 ? ` +${xp} XP` : ''}${perfect ? ' — perfect run!' : ''}` }
}

export async function quizScoreFor(user: Actor, key: string): Promise<number | null> {
  const row = await db.lessonProgress.findUnique({ where: { id: userQuizRowId(user.id, key) } })
  return row?.quizScore ?? null
}

// ---------------- writes: lessons + achievements ----------------
/** Per-user mirror of store.completeLesson — the KC gate uses the user's OWN score. */
export async function completeLessonFor(user: Actor, lessonId: string): Promise<{ ok: boolean; kind: 'info' | 'good' | 'bad'; message: string }> {
  const kc = await quizScoreFor(user, lessonKcKey(lessonId))
  if (kc == null || kc < KC_PASS) {
    return { ok: false, kind: 'bad', message: `Checkpoint not passed yet (${kc ?? 0}/${LESSON_KC_QUESTIONS}) — pass the knowledge check to complete this lesson.` }
  }
  const rowId = userLessonRowId(user.id, lessonId)
  const exists = await db.lessonProgress.findUnique({ where: { id: rowId } })
  if (exists) return { ok: true, kind: 'info', message: 'Lesson already completed.' }
  await db.lessonProgress.create({ data: { id: rowId } }).catch(() => {})
  await checkScholarAchievementsFor(user)
  await checkPathGraduateFor(user)
  return { ok: true, kind: 'good', message: 'Lesson verified — checkpoint passed.' }
}

async function unlockFor(user: Actor, achievementId: string): Promise<string | null> {
  const meta = ACHIEVEMENTS.find((a) => a.id === achievementId)
  if (!meta) return null
  const rowId = userAchievementRowId(user.id, achievementId)
  const existing = await db.achievement.findUnique({ where: { id: rowId }, select: { id: true } })
  if (existing) return null
  try {
    await db.achievement.create({ data: { id: rowId } })
  } catch {
    return null // concurrent unlock race
  }
  await bumpUserXp(user.id, meta.xp)
  return meta.title
}

/** Scholar ranks count VERIFIED lessons (KC passed), same rule as the singleton path. */
export async function checkScholarAchievementsFor(user: Actor): Promise<void> {
  const slice = await academySliceOf(user)
  const verified = slice.lessonsDone.filter(
    (id) => (slice.quizScores[lessonKcKey(id)] ?? 0) >= KC_PASS,
  ).length
  if (verified >= 1) await unlockFor(user, 'scholar-1')
  if (verified >= 10) await unlockFor(user, 'scholar-10')
  const examAch: Record<string, string> = {
    easy: 'scholar-l1', medium: 'scholar-l2', hard: 'scholar-l3',
    wire: 'scholar-net', cloud: 'scholar-cloud', det: 'scholar-det', cti: 'scholar-cti',
  }
  for (const exam of SOC_EXAMS) {
    if (examPassedFor(exam.id, slice)) await unlockFor(user, examAch[exam.id])
  }
  if (SOC_EXAMS.every((e) => examPassedFor(e.id, slice))) await unlockFor(user, 'scholar-all')
}

/** Course graduation achievements — the SAME pure courseStatus evaluator,
 *  run against the user's slice (no rule drift possible). */
export async function checkPathGraduateFor(user: Actor): Promise<void> {
  const slice = await academySliceOf(user)
  const certAch: Record<string, string> = {
    'SOC-101': 'cert-soc-foundations', 'SOC-201': 'cert-soc-investigation',
    'SOC-301': 'cert-path-specialist', 'NET-401': 'cert-net-monitor',
    'CLOUD-401': 'cert-cloud-identity', 'DET-401': 'cert-detection-engineer',
    'CTI-401': 'cert-threat-intel',
  }
  for (const track of ACADEMY_TRACKS) {
    const extras = trackExtras(track.code)
    if (!extras) continue
    const status = courseStatus(track, slice)
    if (!status.complete) continue
    await unlockFor(user, certAch[track.code] ?? `cert-${track.code.toLowerCase()}`)
  }
}

// ---------------- personal workspace counters ----------------
export type WorkspaceOutcomeKind = 'classify' | 'escalate' | 'incident-close' | 'playbook-step' | 'shift-end' | 'goal-track' | 'guided-mode'

/**
 * Bank one workspace outcome to THIS actor's AnalystProfile row
 * (user:<userId>). The live alert/incident queue remains the shared
 * simulation floor, but verdicts, accuracy, streak, incidents closed,
 * playbooks, shifts and XP shown as personal progress are per-account.
 * A new learner therefore starts at zero even when the shared floor
 * already has generated alerts and history.
 */
export async function recordWorkspaceOutcomeFor(
  user: Actor,
  outcome: { kind: WorkspaceOutcomeKind; correct?: boolean; xpDelta?: number; targetTrack?: string | null; guidedMode?: boolean },
): Promise<UserWorkspaceSlice> {
  const id = userProfileRowId(user.id)
  const existing = await db.analystProfile.findUnique({ where: { id } }).catch(() => null)
  const before = workspaceSliceOf(existing)
  const streak = outcome.kind === 'classify'
    ? (outcome.correct ? before.streak + 1 : 0)
    : before.streak
  const bestStreak = Math.max(before.bestStreak, streak)
  const xpDelta = Math.trunc(outcome.xpDelta ?? 0)
  const data = {
    xp: Math.max(0, (existing?.xp ?? 0) + xpDelta),
    totalTriages: before.totalTriages + (outcome.kind === 'classify' ? 1 : 0),
    correctTriages: before.correctTriages + (outcome.kind === 'classify' && outcome.correct ? 1 : 0),
    escalations: before.escalations + (outcome.kind === 'escalate' ? 1 : 0),
    incidentsClosed: before.incidentsClosed + (outcome.kind === 'incident-close' ? 1 : 0),
    playbooksUsed: before.playbooksUsed + (outcome.kind === 'playbook-step' ? 1 : 0),
    shiftCount: before.shiftCount + (outcome.kind === 'shift-end' ? 1 : 0),
    guidedMode: outcome.kind === 'guided-mode' ? !!outcome.guidedMode : before.guidedMode,
    targetTrack: outcome.kind === 'goal-track' ? (outcome.targetTrack ?? null) : before.targetTrack,
    calibrationLog: JSON.stringify({ workspaceStreak: streak, workspaceBestStreak: bestStreak }),
  }
  const row = await db.analystProfile.upsert({
    where: { id },
    create: { id, ...data },
    update: data,
  })
  return workspaceSliceOf(row)
}

// ---------------- exam pass checks (slice-driven) ----------------
export function examPassedFor(examId: string, slice: ProgressView): boolean {
  const exam = examById(examId)
  if (!exam) return false
  // v213 + G1: the v2 raw percentage wins with a LEVEL-relative pass line
  // (L1 70 / L2 60 / L3 50); the legacy raw count stays as the fallback.
  const meta = examMetaById(examId)
  const lvl = meta ? paperLevel(meta.tier, null) : 'L1'
  const v2 = slice.quizScores[`exam:${examId}:v2`]
  if (v2 != null) return v2 >= Math.round(100 * passPctForLevel(lvl))
  const best = slice.quizScores[examKey(exam)]
  return best != null && best >= passMark(exam)
}

// ---------------- exam attempts (ExamAttempt rows) ----------------
export interface ExamAttemptGrade {
  score: number
  total: number
  pbqScore: number
  pbqTotal: number
  passed: boolean
  scaledScore: number
  sections: unknown
  topicBreakdown: unknown
  durationSec: number
}

export async function createExamAttempt(user: Actor, examId: string, mode: 'practice' | 'cert', seed: string, served: { mcq: number[]; pbq: string[] }): Promise<string> {
  const id = randomUUID()
  await db.examAttempt.create({ data: { id, userId: user.id, examId, mode, seed, served: JSON.stringify(served) } })
  return id
}

/** Autosave — ownership-checked (id AND userId) so one user can never touch another's draft. */
export async function saveExamDraft(user: Actor, attemptId: string, answers: unknown, flags: unknown, elapsedSec: number, pbqDraft?: unknown): Promise<boolean> {
  const r = await db.examAttempt.updateMany({
    where: { id: attemptId, userId: user.id, status: 'open' },
    data: {
      answers: JSON.stringify(answers),
      flags: JSON.stringify(flags),
      elapsedSec,
      ...(pbqDraft !== undefined ? { pbqDraft: JSON.stringify(pbqDraft) } : {}),
    },
  })
  return r.count > 0
}

export async function finishExamAttempt(user: Actor, attemptId: string, grade: ExamAttemptGrade): Promise<boolean> {
  const r = await db.examAttempt.updateMany({
    where: { id: attemptId, userId: user.id, status: 'open' },
    data: {
      status: 'submitted',
      score: grade.score,
      total: grade.total,
      pbqScore: grade.pbqScore,
      pbqTotal: grade.pbqTotal,
      passed: grade.passed,
      scaledScore: grade.scaledScore,
      sections: JSON.stringify(grade.sections),
      topicBreakdown: JSON.stringify(grade.topicBreakdown),
      submittedAt: new Date(),
      durationSec: grade.durationSec,
    },
  })
  return r.count > 0
}

export async function examAttemptsFor(user: Actor, examId?: string) {
  return db.examAttempt.findMany({
    where: examId ? { userId: user.id, examId } : { userId: user.id },
    orderBy: { startedAt: 'desc' },
  })
}

export async function openExamAttemptFor(user: Actor, attemptId: string) {
  const rows = await db.examAttempt.findMany({ where: { id: attemptId, userId: user.id, status: 'open' }, take: 1 })
  return rows[0] ?? null
}

// ---------------- certificates ----------------
/** CRED-XXXXXXXXXX — public credential id (CSPRNG uppercase hex, collision-safe by PK). */
function newCredentialId(): string {
  return `CRED-${randomBytes(5).toString('hex').toUpperCase()}`
}

export async function issueCertificateFor(
  user: Actor, examId: string, name: string, courseCode: string, score: number, scaledScore: number | null, attemptId?: string,
): Promise<{ id: string; issuedAt: Date; isNew: boolean }> {
  const existing = await db.certificate.findUnique({ where: { userId_examId: { userId: user.id, examId } } })
  if (existing) {
    // keep the FIRST issue date + credential id; refresh score to the best
    if (score > existing.score) {
      await db.certificate.update({
        where: { userId_examId: { userId: user.id, examId } },
        data: { score, scaledScore: scaledScore ?? existing.scaledScore, attemptId: attemptId ?? existing.attemptId },
      })
    }
    return { id: existing.id, issuedAt: existing.issuedAt, isNew: false }
  }
  const row = await db.certificate.create({
    data: { id: newCredentialId(), userId: user.id, examId, name, courseCode, score, scaledScore, attemptId },
  })
  return { id: row.id, issuedAt: row.issuedAt, isNew: true }
}

export async function certificatesFor(user: Actor) {
  return db.certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: 'desc' } })
}


