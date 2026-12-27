// ============================================================
// src/lib/soc/admin-console.ts — v224 (ADMIN CONSOLE 8A)
//
// Server-side powers for the sole admin, all called from admin-gated
// routes only. Everything here audit-logs via the caller (the route
// writes the AdminAudit row with actor/target/time) and enforces the
// absolute rules:
//   • invite role is ALWAYS 'LEARNER'
//   • assignment completion is AUTO-DETECTED from graded rows, never
//     a manual tick-box
//   • last-admin protection on every destructive lever
//   • no secrets: invite/link tokens are hashed at rest, env vars are
//     reported BY NAME ONLY (set/unset), never values
// ============================================================
import { createHash, randomUUID, randomBytes } from 'node:crypto'
import { db } from '@/lib/db'
import { normalizeEmail } from '@/lib/soc/auth'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { SOC_EXAMS } from '@/lib/soc/academy-exams'
import { profileSliceOf } from '@/lib/soc/profile'
import type { ProfileSlice } from '@/lib/soc/profile'

const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex')

// ---------------- assignments ----------------

export const ASSIGNMENT_KINDS = [
  'academy-lesson', 'academy-course', 'exam', 'training', 'hunt', 'coldcase', 'alert-set',
] as const
export type AssignmentKind = (typeof ASSIGNMENT_KINDS)[number]

/** Auto-detect completion from REAL graded rows — the never-manual rule.
 *  Returns true when the target user has real evidence of finishing the
 *  assigned item; null when the kind/refId has no detectable evidence
 *  (honest: stays incomplete, the admin sees 'not auto-detected'). */
async function assignmentDoneFor(userId: string, kind: string, refId: string): Promise<boolean | null> {
  const prefix = `user:${userId}:`
  switch (kind) {
    case 'academy-lesson': {
      const row = await db.lessonProgress.findUnique({ where: { id: prefix + refId } })
      return !!row // a lesson-completion row exists = the KC gate passed
    }
    case 'academy-course': {
      const track = ACADEMY_TRACKS.find((t) => t.code === refId)
      if (!track) return null
      const rows = await db.lessonProgress.findMany({ where: { id: { startsWith: prefix } } })
      const done = new Set(rows.map((r) => r.id.slice(prefix.length)))
      return track.lessons.every((l) => done.has(l.id))
    }
    case 'exam': {
      const passed = await db.examAttempt.findFirst({
        where: { userId, examId: refId, status: 'submitted', passed: true },
      })
      return !!passed
    }
    case 'training': {
      // Training Lab runs are graded rows keyed by scenarioKey
      const r = await db.trainingAttempt.findFirst({ where: { scenarioKey: refId } })
      return r ? true : null // shared-floor attempt exists (see Profile floor note)
    }
    case 'hunt':
    case 'coldcase':
    case 'alert-set':
      // shared-floor work has no per-user rows — completion cannot be
      // auto-detected per learner; honest null (rendered 'not auto-detected')
      return null
    default:
      return null
  }
}

export interface AssignmentInput {
  kind: AssignmentKind
  refId: string
  title: string
  note?: string | null
  dueAt?: Date | null
  learnerId?: string | null // null = broadcast to all learners
}

export async function createAssignment(adminId: string, input: AssignmentInput): Promise<{ ok: boolean; error?: string; id?: string }> {
  if (!ASSIGNMENT_KINDS.includes(input.kind)) return { ok: false, error: 'unknown assignment kind' }
  if (typeof input.refId !== 'string' || !input.refId.trim() || input.refId.length > 120) return { ok: false, error: 'a target id is required' }
  if (typeof input.title !== 'string' || !input.title.trim() || input.title.length > 140) return { ok: false, error: 'a title is required (max 140 chars)' }
  const id = randomUUID()
  if (input.learnerId) {
    const learner = await db.user.findUnique({ where: { id: input.learnerId } })
    if (!learner) return { ok: false, error: 'learner not found' }
  }
  await db.assignment.create({
    data: {
      id, learnerId: input.learnerId ?? null, kind: input.kind, refId: input.refId.trim(),
      title: input.title.trim(), note: input.note ?? null, dueAt: input.dueAt ?? null, createdBy: adminId,
    },
  })
  return { ok: true, id }
}

export async function cancelAssignment(adminId: string, assignmentId: string): Promise<{ ok: boolean; error?: string }> {
  const r = await db.assignment.updateMany({
    where: { id: assignmentId, cancelledAt: null },
    data: { cancelledAt: new Date() },
  })
  if (r.count === 0) return { ok: false, error: 'assignment not found or already cancelled' }
  return { ok: true }
}

/** Sweep auto-detectable assignments for one user (their Profile view +
 *  the admin drill-down both read through this — one truth). */
export async function syncAssignmentsFor(userId: string): Promise<number> {
  const open = await db.assignment.findMany({
    where: { OR: [{ learnerId: userId }, { learnerId: null }], cancelledAt: null, completedAt: null },
  })
  let stamped = 0
  for (const a of open) {
    if (a.learnerId !== null) {
      const done = await assignmentDoneFor(userId, a.kind, a.refId)
      if (done === true) {
        await db.assignment.update({ where: { id: a.id }, data: { completedAt: new Date() } }).catch(() => {})
        stamped++
      }
    }
  }
  return stamped
}

export async function assignmentsForAdmin(): Promise<Array<{
  id: string; learnerId: string | null; kind: string; refId: string; title: string
  note: string | null; dueAt: string | null; completedAt: string | null; cancelledAt: string | null
  createdAt: string; learnerName: string | null; autoDetectable: boolean
}>> {
  const rows = await db.assignment.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })
  const learners = new Map((await db.user.findMany({ select: { id: true, displayName: true, username: true, email: true } }))
    .map((u) => [u.id, u.displayName ?? u.email ?? u.username]))
  return rows.map((a) => ({
    id: a.id, learnerId: a.learnerId, kind: a.kind, refId: a.refId, title: a.title,
    note: a.note, dueAt: a.dueAt?.toISOString() ?? null,
    completedAt: a.completedAt?.toISOString() ?? null, cancelledAt: a.cancelledAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    learnerName: a.learnerId ? learners.get(a.learnerId) ?? null : 'All learners',
    autoDetectable: a.kind === 'academy-lesson' || a.kind === 'academy-course' || a.kind === 'exam',
  }))
}

// ---------------- invites (single-use, expiring, role ALWAYS learner) ----------------

export interface InviteResult {
  ok: boolean
  error?: string
  url?: string // copyable link — there is no email service; honest copy state
  expiresAt?: string
}

export async function createInvite(adminId: string, email: unknown): Promise<InviteResult> {
  const e = normalizeEmail(email)
  if (!e) return { ok: false, error: 'enter a valid email address' }
  const token = randomBytes(24).toString('hex')
  const expiresAt = new Date(Date.now() + 14 * 24 * 3600 * 1000) // 14 days
  await db.invite.create({
    data: { id: randomUUID(), email: e, tokenHash: sha256Hex(token), createdBy: adminId, expiresAt },
  })
  return { ok: true, url: `/signup?invite=${token}`, expiresAt: expiresAt.toISOString() }
}

export async function listInvites(): Promise<Array<{ id: string; email: string; expiresAt: string; consumedAt: string | null; createdAt: string }>> {
  const rows = await db.invite.findMany({ orderBy: { createdAt: 'desc' }, take: 50 })
  return rows.map((r) => ({
    id: r.id, email: r.email, expiresAt: r.expiresAt.toISOString(),
    consumedAt: r.consumedAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString(),
  }))
}

export async function revokeInvite(adminId: string, inviteId: string): Promise<void> {
  await db.invite.deleteMany({ where: { id: inviteId, consumedAt: null } })
}

/** Claim side (signup route): consume a valid invite. No role parameter —
 *  the row grants NOTHING except signup permission; the account is a
 *  normal LEARNER signup (admin bootstrap rules untouched). */
export async function consumeInvite(token: unknown): Promise<{ ok: boolean; email: string | null }> {
  if (typeof token !== 'string' || token.length < 20) return { ok: false, email: null }
  const hash = sha256Hex(token)
  const now = new Date()
  const row = await db.invite.findUnique({ where: { tokenHash: hash } })
  if (!row || row.consumedAt || row.expiresAt.getTime() < now.getTime()) return { ok: false, email: null }
  const updated = await db.invite.updateMany({
    where: { id: row.id, consumedAt: null, expiresAt: { gt: now } },
    data: { consumedAt: now },
  })
  if (updated.count !== 1) return { ok: false, email: null }
  return { ok: true, email: row.email }
}

// ---------------- analytics (canonical selectors, honest small-population) ----------------

export interface AdminAnalytics {
  counts: { users: number; admins: number; learners: number; disabled: number }
  active: { day: number; week: number; month: number; note: string }
  logins: { last24h: number; last7d: number; last30d: number }
  xpTop: Array<{ userId: string; name: string; xp: number }>
  inactiveLearners: Array<{ userId: string; name: string; lastActive: string | null }>
  perCourseCompletion: Array<{ code: string; title: string; enrolledProgress: number; complete: number }>
  examPassRates: Array<{ examId: string; title: string; attempts: number; passed: number }>
  population: { total: number; wording: string }
}

export async function adminAnalytics(): Promise<AdminAnalytics> {
  const now = Date.now()
  const day = now - 24 * 3600 * 1000
  const week = now - 7 * 24 * 3600 * 1000
  const month = now - 30 * 24 * 3600 * 1000
  const [users, sessions, profiles, certs, attempts] = await Promise.all([
    db.user.findMany({ select: { id: true, role: true, disabled: true, displayName: true, username: true, email: true, lastLoginAt: true } }),
    db.authSession.findMany({ where: { lastSeenAt: { gte: new Date(month) } }, select: { userId: true, lastSeenAt: true } }),
    db.analystProfile.findMany({ where: { id: { startsWith: 'user:' } }, select: { id: true, xp: true } }),
    db.certificate.findMany({ select: { userId: true, examId: true } }),
    db.examAttempt.findMany({ where: { status: 'submitted' }, select: { userId: true, examId: true, passed: true } }),
  ])
  const name = new Map(users.map((u) => [u.id, u.displayName ?? u.email ?? u.username]))
  const activeCount = (since: number) => new Set(sessions.filter((s) => s.lastSeenAt.getTime() >= since).map((s) => s.userId)).size
  const xpMap = new Map(profiles.map((p) => [p.id.slice(5), p.xp]))
  const total = users.length
  const logins = await db.authEvent.findMany({ where: { kind: 'login', ok: true, at: { gte: new Date(month) } }, select: { at: true } })
  const perCourseCompletion = ACADEMY_TRACKS.map((t) => {
    // completion = certificates issued for the track's certifying exam
    const examIds = new Set(SOC_EXAMS.filter((e) => e.tier === t.code || e.id === t.code.toLowerCase() || t.code.endsWith(e.id.toUpperCase())).map((e) => e.id))
    const holders = new Set(certs.filter((c) => examIds.has(c.examId as never)).map((c) => c.userId))
    return { code: t.code, title: t.name, enrolledProgress: total, complete: holders.size }
  })
  const examPassRates = SOC_EXAMS.map((e) => {
    const mine = attempts.filter((a) => a.examId === e.id)
    return { examId: e.id, title: e.name, attempts: mine.length, passed: mine.filter((a) => a.passed).length }
  })
  return {
    counts: {
      users: total,
      admins: users.filter((u) => u.role === 'ADMIN').length,
      learners: users.filter((u) => u.role !== 'ADMIN').length,
      disabled: users.filter((u) => u.disabled).length,
    },
    active: {
      day: activeCount(day), week: activeCount(week), month: activeCount(month),
      note: 'active = a session seen in the window (sessions table, not clicks)',
    },
    logins: {
      last24h: logins.filter((l) => l.at.getTime() >= day).length,
      last7d: logins.filter((l) => l.at.getTime() >= week).length,
      last30d: logins.filter((l) => l.at.getTime() >= month).length,
    },
    xpTop: [...xpMap.entries()]
      .map(([userId, xp]) => ({ userId, name: name.get(userId) ?? userId, xp }))
      .sort((a, b) => b.xp - a.xp).slice(0, 10),
    inactiveLearners: users
      .filter((u) => u.role !== 'ADMIN')
      .map((u) => ({ userId: u.id, name: name.get(u.id)!, lastActive: u.lastLoginAt?.toISOString() ?? null }))
      .sort((a, b) => (a.lastActive ?? '').localeCompare(b.lastActive ?? '')).slice(0, 20),
    perCourseCompletion,
    examPassRates,
    population: {
      total,
      wording: total < 5
        ? 'Rank and percentile stay hidden until more analysts train here — small-population percentages would be dishonest.'
        : 'Population is large enough for honest relative wording.',
    },
  }
}

// ---------------- the admin drill-down (read-only full record) ----------------

export async function learnerRecordFor(userId: string): Promise<ProfileSlice | null> {
  return profileSliceOf(userId, null)
}

// ---------------- people report (printable, from the same slice) ----------------

export function peopleReportOf(slice: ProfileSlice): Record<string, unknown> {
  return {
    generatedAt: new Date().toISOString(),
    identity: {
      displayName: slice.identity.displayName,
      username: slice.identity.username,
      role: slice.identity.role,
      memberSince: slice.identity.createdAt,
      lastLoginAt: slice.identity.lastLoginAt,
    },
    academy: {
      xp: slice.academy.xp,
      level: slice.academy.level,
      lessonsDone: slice.academy.lessonsDone,
      lessonsTotal: slice.academy.lessonsTotal,
      perTrack: slice.academy.perTrack,
      bestPerExam: slice.academy.bestPerExam,
      certificates: slice.academy.certificates.map((c) => ({ name: c.name, courseCode: c.courseCode, score: c.score, issuedAt: c.issuedAt })),
      achievements: slice.academy.achievements.map((a) => ({ title: a.title, unlockedAt: a.unlockedAt })),
    },
    assignments: slice.assignments,
    security: {
      // read-only summary — no session ids, no hashes, no events
      activeSessions: slice.security.sessions.length,
      providers: slice.security.providers.map((p) => p.provider),
      passwordChangedAt: slice.security.passwordChangedAt,
    },
    note: 'Floor-side work (triage, incidents, hunts) is a shared simulation; per-learner floor stats are not tracked.',
  }
}

// ---------------- CSV export (no secrets, no ground truth) ----------------

function csvEscape(v: unknown): string {
  const raw = v == null ? '' : String(v)
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function learnersCsv(users: Array<Record<string, unknown>>): string {
  if (!users.length) return ''
  const cols = Object.keys(users[0]!)
  const head = cols.join(',')
  const rows = users.map((u) => cols.map((c) => csvEscape(u[c])).join(','))
  return [head, ...rows].join('\r\n') + '\r\n'
}

// ---------------- system health + env status (BY NAME ONLY) ----------------

export interface SystemStatus {
  engine: { reachable: boolean; note: string }
  db: { ok: boolean }
  env: Record<string, 'set' | 'unset'> // names only — NEVER values
  counts: {
    users: number; examAttempts: number; certificates: number; assignments: number
    invites: number; guestLinks: number; feedbackItems: number; lessonsBank: number; examsBank: number
  }
}

export async function systemStatus(engineReachable: boolean): Promise<SystemStatus> {
  const { nvidiaStatus } = await import('@/lib/soc/nvidia')
  const nv = nvidiaStatus()
  const env: Record<string, 'set' | 'unset'> = {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL ? 'set' : 'unset',
    SOC_SESSION_SALT: process.env.SOC_SESSION_SALT ? 'set' : 'unset',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ? 'set' : 'unset',
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ? 'set' : 'unset',
    APPLE_CLIENT_ID: process.env.APPLE_CLIENT_ID ? 'set' : 'unset',
    APPLE_PRIVATE_KEY: process.env.APPLE_PRIVATE_KEY ? 'set' : 'unset',
    APPLE_TEAM_ID: process.env.APPLE_TEAM_ID ? 'set' : 'unset',
    APPLE_KEY_ID: process.env.APPLE_KEY_ID ? 'set' : 'unset',
    DATABASE_URL: process.env.DATABASE_URL ? 'set' : 'unset',
    ZAI_BASE_URL: process.env.ZAI_BASE_URL ? 'set' : 'unset',
    ZAI_API_KEY: process.env.ZAI_API_KEY ? 'set' : 'unset',
    GLM_BASE_URL: process.env.GLM_BASE_URL ? 'set' : 'unset',
    GLM_API_KEY: process.env.GLM_API_KEY ? 'set' : 'unset',
    KIMI_API_KEY: process.env.KIMI_API_KEY ? 'set' : 'unset',
    MINIMAX_API_KEY: process.env.MINIMAX_API_KEY ? 'set' : 'unset',
    ...nv.env,
  }
  let dbOk = true
  let users = 0, attempts = 0, certs = 0, assignments = 0, invites = 0, guestLinks = 0, feedbackItems = 0
  try {
    ;[users, attempts, certs, assignments, invites, guestLinks, feedbackItems] = await Promise.all([
      db.user.count(),
      db.examAttempt.count(),
      db.certificate.count(),
      db.assignment.count(),
      db.invite.count(),
      db.guestLink.count(),
      db.feedbackItem.count(),
    ])
  } catch {
    dbOk = false
  }
  return {
    engine: {
      reachable: engineReachable,
      note: 'the detection engine streams alerts on its own port; the platform records reachability per scrape',
    },
    db: { ok: dbOk },
    env,
    counts: {
      users, examAttempts: attempts, certificates: certs, assignments, invites, guestLinks, feedbackItems,
      lessonsBank: ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0),
      examsBank: SOC_EXAMS.length,
    },
  }
}
