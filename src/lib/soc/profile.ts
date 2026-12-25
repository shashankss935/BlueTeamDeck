// ============================================================
// src/lib/soc/profile.ts — v224 (PROFILE PAGE + ADMIN CONSOLE 8A)
//
// The ONE canonical per-user record. Both surfaces read from here:
//   • the learner's own Profile page (self view — everything)
//   • the Admin Console drill-down (read-only, same builder)
// No second counting implementation: academy numbers come from
// academy-user.ts slices + the SAME pure evaluators (academy-progress),
// exam numbers from ExamAttempt rows, certificates from Certificate
// rows. Floor-side work (triage alerts, incidents, hunts) is a SHARED
// simulation with no per-user classification rows — those sections are
// reported as floor state with an explicit `perUser: false` flag, never
// faked as personal numbers.
//
// Privacy model (benchmark profile): every account is PRIVATE by
// default. A learner may enable ONE opaque public slug and switch
// individual sections public. The public view is a DERIVED, redacted
// projection of this same slice — never a separate data path.
//
// Zero spoilers: ground truth, verdicts, rubrics, answer keys never
// appear in any shape this module returns (ExamAttempt returns score /
// passed / sections only — served/answers drafts stay server-side).
// ============================================================
import { randomBytes, randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { ACHIEVEMENTS, levelFor } from '@/lib/soc/academy'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { trackExtras } from '@/lib/soc/academy-modules'
import { courseStatus } from '@/lib/soc/academy-progress'
import { SOC_EXAMS, examById } from '@/lib/soc/academy-exams'
import { academySliceOf, examPassedFor, userProfileRowId } from '@/lib/soc/academy-user'
import type { Actor } from '@/lib/soc/auth'
// v224 U3-safe: the CLIENT-SAFE constants/types live in profile-shared
// (no db, no banks) — client components import THERE, never here. The
// U3 source scan enforces this split (this file reaches academy-exams).
import {
  PUBLIC_SECTIONS, parsePrivacy, initialsFor, AVATAR_COLORS, validateDisplayName,
  type PublicSection, type AvatarView,
} from '@/lib/soc/profile-shared'

// re-exported for the API routes' convenience (server-side callers)
export { PUBLIC_SECTIONS, parsePrivacy, type PublicSection, type AvatarView }

// ---------------- public sections (privacy) ----------------
// PUBLIC_SECTIONS / parsePrivacy live in profile-shared.ts (client-safe).

// ---------------- display identity ----------------
// initialsFor / avatarFor below; AVATAR_COLORS + AvatarView are shared.

export function avatarFor(user: { id: string; displayName?: string | null; email?: string | null; username: string }, meta: { avatarInitials?: string | null; avatarColor?: string | null } | null): AvatarView {
  const colorIdx = [...user.id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length
  return {
    initials: (meta?.avatarInitials?.trim() || initialsFor(user.displayName, user.email ?? user.username)).slice(0, 3).toUpperCase(),
    color: AVATAR_COLORS.includes(meta?.avatarColor as never) ? meta!.avatarColor! : AVATAR_COLORS[colorIdx]!,
  }
}

// ---------------- the canonical slice ----------------
// The SHAPES live in profile-shared.ts (client-safe, no server imports);
// this module re-exports them so server callers keep one import path.

export type { ProfileIdentity, AcademyRecord, SecurityRecord, ProfileSlice } from '@/lib/soc/profile-shared'
import type { ProfileSlice, AcademyRecord } from '@/lib/soc/profile-shared'

// ---------------- helpers ----------------

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null)

/** Build the full canonical slice for one user. ALL reads are scoped to the
 *  passed user id — callers never pass a client-supplied id. */
export async function profileSliceOf(userId: string, currentSessionHash: string | null = null): Promise<ProfileSlice | null> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return null
  const [meta, identities, sessions, events, extCerts, social, assignments, certs, attempts] = await Promise.all([
    db.profileMeta.findUnique({ where: { id: user.id } }),
    db.userIdentity.findMany({ where: { userId: user.id } }),
    db.authSession.findMany({ where: { userId: user.id }, orderBy: { lastSeenAt: 'desc' }, take: 50 }),
    db.authEvent.findMany({ where: { userId: user.id }, orderBy: { at: 'desc' }, take: 15 }),
    db.externalCert.findMany({ where: { userId: user.id }, orderBy: { obtainedAt: 'desc' } }),
    db.socialLink.findMany({ where: { userId: user.id } }),
    db.assignment.findMany({
      where: { OR: [{ learnerId: user.id }, { learnerId: null }], cancelledAt: null },
      orderBy: { createdAt: 'desc' }, take: 30,
    }),
    db.certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: 'desc' } }),
    db.examAttempt.findMany({ where: { userId: user.id }, orderBy: { startedAt: 'desc' }, take: 100 }),
  ])

  const actorLike: Actor = { id: user.id, username: user.username, role: user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER' }
  const slice = await academySliceOf(actorLike)

  // per-track course statuses from the SAME pure evaluator the Academy uses
  const perTrack: AcademyRecord['perTrack'] = []
  let lessonsTotal = 0
  let modulesTotal = 0
  for (const track of ACADEMY_TRACKS) {
    const status = courseStatus(track, slice)
    const lessons = track.lessons.length
    lessonsTotal += lessons
    const extras = trackExtras(track.code)
    const mods = extras?.modules?.length ?? 0
    modulesTotal += mods
    // lessonsDone per track: completion rows intersect this track's lesson ids
    const done = track.lessons.filter((l) => slice.lessonsDone.includes(l.id)).length
    perTrack.push({
      code: track.code,
      title: track.name,
      lessonsDone: done,
      lessonsTotal: lessons,
      complete: !!status.complete,
      modulesDone: status.modulesComplete,
      modulesTotal: mods,
    })
  }

  // best score per exam from real graded rows
  const bestPerExam: AcademyRecord['bestPerExam'] = []
  for (const exam of SOC_EXAMS) {
    const mine = attempts.filter((a) => a.examId === exam.id)
    const graded = mine.filter((a) => a.status === 'submitted' && a.score != null)
    const bestScaled = graded.length ? Math.max(...graded.map((a) => a.scaledScore ?? 0)) : null
    bestPerExam.push({
      examId: exam.id,
      title: examById(exam.id)?.name ?? exam.id,
      tier: exam.tier,
      bestScore: graded.length ? Math.max(...graded.map((a) => a.score!)) : null,
      bestScaled: bestScaled && bestScaled > 0 ? bestScaled : null,
      passed: examPassedFor(exam.id, slice),
      attempts: graded.length,
    })
  }

  const unlocked = new Map(slice.achievements.map((a) => [a.id, a.unlockedAt]))
  const achievements: AcademyRecord['achievements'] = ACHIEVEMENTS
    .filter((a) => unlocked.has(a.id))
    .map((a) => ({ ...a, unlockedAt: unlocked.get(a.id)! }))

  const level = levelFor(slice.xp)

  return {
    identity: {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: meta?.displayName ?? user.displayName,
      role: user.role === 'ADMIN' ? 'ADMIN' : 'LEARNER',
      disabled: user.disabled,
      createdAt: iso(user.createdAt)!,
      lastLoginAt: iso(user.lastLoginAt),
      avatar: avatarFor(user, meta),
    },
    workspace: slice.workspace,
    academy: {
      xp: slice.xp,
      level: { title: level.name, role: level.role, min: level.min, next: level.next ? { title: level.next.name, min: level.next.min } : undefined },
      lessonsDone: slice.lessonsDone.length,
      lessonsTotal,
      perTrack,
      examAttempts: attempts.map((a) => ({
        id: a.id, examId: a.examId, mode: a.mode, score: a.score, total: a.total,
        passed: a.passed, scaledScore: a.scaledScore,
        startedAt: iso(a.startedAt)!, submittedAt: iso(a.submittedAt),
      })),
      bestPerExam,
      certificates: certs.map((c) => ({
        id: c.id, examId: c.examId, name: c.name, courseCode: c.courseCode,
        score: c.score, scaledScore: c.scaledScore, issuedAt: iso(c.issuedAt)!,
      })),
      achievements,
    },
    security: {
      sessions: sessions.map((s) => ({
        id: s.id, createdAt: iso(s.createdAt)!, lastSeenAt: iso(s.lastSeenAt)!, expiresAt: iso(s.expiresAt)!,
        current: currentSessionHash ? s.id === currentSessionHash : false,
      })),
      hasPassword: identities.some((i) => i.provider === 'password'),
      providers: identities.filter((i) => i.provider !== 'password').map((i) => ({
        provider: i.provider, email: i.email, lastUsedAt: iso(i.lastUsedAt)!,
      })),
      recentEvents: events.map((e) => ({ kind: e.kind, ok: e.ok, detail: e.detail, at: iso(e.at)! })),
      passwordChangedAt: iso(user.passwordChangedAt),
    },
    extCerts: extCerts.map((c) => ({ id: c.id, name: c.name, issuer: c.issuer, obtainedAt: iso(c.obtainedAt)!, verifyUrl: c.verifyUrl })),
    social: social.map((s) => ({ provider: s.provider, url: s.url })),
    assignments: assignments.map((a) => ({
      id: a.id, kind: a.kind, refId: a.refId, title: a.title, note: a.note,
      dueAt: iso(a.dueAt), completedAt: iso(a.completedAt),
      cancelledAt: !!a.cancelledAt, createdAt: iso(a.createdAt)!,
    })),
    privacy: {
      publicEnabled: !!meta?.publicEnabled,
      publicSlug: meta?.publicSlug ?? null,
      sections: parsePrivacy(meta?.privacy),
    },
    floor: { perUser: false, sharedSimulation: true, label: 'Shared simulation floor — live queue, SLA and generated counts are not this account\'s personal record' },
  }
}

// ---------------- public projection (privacy-filtered) ----------------

/** The public view: ONLY sections switched public, and NO email, sessions,
 *  events, weak topics, or identity beyond what 'identity' allows. */
export function publicProjectionOf(slice: ProfileSlice): Record<string, unknown> {
  if (!slice.privacy.publicEnabled || !slice.privacy.publicSlug) {
    return { enabled: false }
  }
  const on = slice.privacy.sections
  const out: Record<string, unknown> = {
    enabled: true,
    // Identity is opt-in. When shared, show the chosen name (username
    // fallback), avatar and headline — never email/role/session data.
    displayName: on.identity ? (slice.identity.displayName ?? slice.identity.username) : null,
    memberSince: on.identity ? slice.identity.createdAt : null,
    avatar: on.identity ? slice.identity.avatar : null,
    headline: on.identity ? slice.academy.level.title : null,
    sharedSections: PUBLIC_SECTIONS.filter((k) => on[k] === 1),
  }
  if (on.rank) out.rank = { title: slice.academy.level.title, xp: slice.academy.xp }
  if (on.badges && slice.academy.achievements.length) out.badges = slice.academy.achievements
  // skills/activity/streak have no per-user evidence yet — omit empty sections entirely
  if (on.completions && (slice.academy.lessonsDone > 0 || slice.academy.bestPerExam.some((e) => e.passed))) out.completions = {
    lessonsDone: slice.academy.lessonsDone,
    lessonsTotal: slice.academy.lessonsTotal,
    perTrack: slice.academy.perTrack.map((t) => ({ code: t.code, title: t.title, lessonsDone: t.lessonsDone, lessonsTotal: t.lessonsTotal, complete: t.complete })),
    bestPerExam: slice.academy.bestPerExam.map((e) => ({ examId: e.examId, title: e.title, passed: e.passed, bestScaled: e.bestScaled })),
  }
  if (on.certificates && slice.academy.certificates.length) out.certificates = slice.academy.certificates
  if (on.extCerts && slice.extCerts.length) out.extCerts = slice.extCerts
  if (on.social && slice.social.length) out.social = slice.social
  if (on.recruiter) out.recruiter = {
    title: slice.academy.level.title,
    lessonsDone: slice.academy.lessonsDone,
    certificates: slice.academy.certificates.length,
  }
  return out
}

// ---------------- profile meta writes ----------------

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export function newPublicSlug(): string {
  const limit = Math.floor(256 / SLUG_ALPHABET.length) * SLUG_ALPHABET.length
  let out = ''
  while (out.length < 12) {
    for (const b of randomBytes(16)) {
      if (b < limit && out.length < 12) out += SLUG_ALPHABET[b % SLUG_ALPHABET.length]!
    }
  }
  return out
}

export async function ensureProfileMeta(userId: string) {
  return db.profileMeta.upsert({
    where: { id: userId },
    create: { id: userId },
    update: {},
  })
}

export async function setPublicSharing(userId: string, enabled: boolean): Promise<{ slug: string | null }> {
  const meta = await ensureProfileMeta(userId)
  if (enabled && PUBLIC_SECTIONS.every((k) => parsePrivacy(meta.privacy)[k] === 0)) {
    // Avoid a blank "An analyst" page: first enable shares identity only;
    // every other section stays private until explicitly switched on.
    await db.profileMeta.update({ where: { id: userId }, data: { privacy: JSON.stringify({ ...parsePrivacy(meta.privacy), identity: 1 }) } })
  }
  if (enabled && !meta.publicSlug) {
    const slug = newPublicSlug()
    await db.profileMeta.update({ where: { id: userId }, data: { publicSlug: slug, publicEnabled: true } })
    return { slug }
  }
  await db.profileMeta.update({ where: { id: userId }, data: { publicEnabled: enabled } })
  return { slug: enabled ? meta.publicSlug : null }
}

export async function regenerateSlug(userId: string): Promise<string> {
  const slug = newPublicSlug()
  await ensureProfileMeta(userId)
  await db.profileMeta.update({ where: { id: userId }, data: { publicSlug: slug, publicEnabled: true } })
  return slug
}

export async function setSectionPrivacy(userId: string, sections: Partial<Record<PublicSection, 0 | 1>>): Promise<Record<PublicSection, 0 | 1>> {
  const meta = await ensureProfileMeta(userId)
  const cur = parsePrivacy(meta.privacy)
  const next = { ...cur, ...sections }
  await db.profileMeta.update({ where: { id: userId }, data: { privacy: JSON.stringify(next) } })
  return next
}

/** admin abuse lever: force a learner's public link off (audit-logged by the caller) */
export async function adminForceDisablePublic(userId: string): Promise<void> {
  await db.profileMeta.updateMany({ where: { id: userId }, data: { publicEnabled: false, publicSlug: null } })
}

// ---------------- self-service writes ----------------

export async function updateDisplayName(userId: string, name: unknown): Promise<{ ok: boolean; error?: string; displayName?: string | null }> {
  const v = validateDisplayName(name)
  if (!v.ok) return { ok: false, error: v.error }
  await db.user.update({ where: { id: userId }, data: { displayName: v.value } })
  return { ok: true, displayName: v.value }
}

export async function updateAvatar(userId: string, initials: unknown, color: unknown): Promise<{ ok: boolean; error?: string }> {
  await ensureProfileMeta(userId)
  if (initials !== undefined) {
    if (typeof initials !== 'string') return { ok: false, error: 'initials must be text' }
    const t = initials.trim()
    if (t.length > 3) return { ok: false, error: 'initials must be at most 3 characters' }
    if (t && /[<>]/.test(t)) return { ok: false, error: 'initials cannot contain markup characters' }
    await db.profileMeta.update({ where: { id: userId }, data: { avatarInitials: t || null } })
  }
  if (color !== undefined) {
    if (typeof color !== 'string') return { ok: false, error: 'color must be a token name' }
    if (!AVATAR_COLORS.includes(color as never)) return { ok: false, error: 'unknown color token' }
    await db.profileMeta.update({ where: { id: userId }, data: { avatarColor: color } })
  }
  return { ok: true }
}

const HTTPS_URL_RE = /^https:\/\/[\w.-]+\.[a-z]{2,}(\/[\w\-./?%&=]*)?$/i

export async function upsertSocialLink(userId: string, provider: unknown, url: unknown): Promise<{ ok: boolean; error?: string }> {
  if (provider !== 'github' && provider !== 'linkedin') return { ok: false, error: 'provider must be github or linkedin' }
  if (typeof url !== 'string' || !HTTPS_URL_RE.test(url) || url.length > 200) return { ok: false, error: 'enter a valid https URL (https://…)' }
  await db.socialLink.upsert({
    where: { userId_provider: { userId, provider } },
    create: { id: randomUUID(), userId, provider, url },
    update: { url },
  })
  return { ok: true }
}

export async function removeSocialLink(userId: string, provider: unknown): Promise<void> {
  if (provider === 'github' || provider === 'linkedin') {
    await db.socialLink.deleteMany({ where: { userId, provider } })
  }
}

export async function addExternalCert(userId: string, body: { name?: unknown; issuer?: unknown; obtainedAt?: unknown; verifyUrl?: unknown }): Promise<{ ok: boolean; error?: string }> {
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) return { ok: false, error: 'certification name is required (max 80 chars)' }
  if (typeof body.issuer !== 'string' || !body.issuer.trim() || body.issuer.trim().length > 80) return { ok: false, error: 'issuer is required (max 80 chars)' }
  const when = typeof body.obtainedAt === 'string' && !Number.isNaN(Date.parse(body.obtainedAt)) ? new Date(body.obtainedAt) : new Date()
  if (when.getTime() > Date.now() + 86_400_000) return { ok: false, error: 'the obtained date cannot be in the future' }
  const verify = typeof body.verifyUrl === 'string' && body.verifyUrl ? body.verifyUrl : null
  if (verify && (!HTTPS_URL_RE.test(verify) || verify.length > 200)) return { ok: false, error: 'verify URL must be a valid https URL' }
  await db.externalCert.create({
    data: { id: randomUUID(), userId, name: body.name.trim(), issuer: body.issuer.trim(), obtainedAt: when, verifyUrl: verify },
  })
  return { ok: true }
}

export async function removeExternalCert(userId: string, id: unknown): Promise<void> {
  if (typeof id === 'string') await db.externalCert.deleteMany({ where: { id, userId } })
}

// ---------------- account deletion ----------------

/** Hard-delete a LEARNER account + all its rows. Refuses the last admin
 *  (the caller must also check — this is the deep guard). */
export async function deleteAccount(userId: string): Promise<{ ok: boolean; error?: string; status?: number }> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { ok: false, error: 'account not found', status: 404 }
  if (user.role === 'ADMIN') {
    const admins = await db.user.count({ where: { role: 'ADMIN' } })
    if (admins <= 1) return { ok: false, error: 'the sole admin account cannot be deleted — promote another admin first, in Administration', status: 409 }
  }
  const prefix = `user:${userId}:`
  await db.$transaction([
    db.authSession.deleteMany({ where: { userId } }),
    db.userIdentity.deleteMany({ where: { userId } }),
    db.authEvent.updateMany({
      where: { userId },
      data: { userId: null, identifier: null, ipHash: null, detail: 'account deleted (anonymised)' },
    }),
    db.examAttempt.deleteMany({ where: { userId } }),
    db.certificate.deleteMany({ where: { userId } }),
    db.externalCert.deleteMany({ where: { userId } }),
    db.socialLink.deleteMany({ where: { userId } }),
    db.profileMeta.deleteMany({ where: { id: userId } }),
    db.lessonProgress.deleteMany({ where: { id: { startsWith: prefix } } }),
    db.achievement.deleteMany({ where: { id: { startsWith: prefix } } }),
    db.analystProfile.deleteMany({ where: { id: userProfileRowId(userId) } }),
    db.assignment.deleteMany({ where: { learnerId: userId } }),
    db.user.delete({ where: { id: userId } }),
  ])
  return { ok: true }
}
