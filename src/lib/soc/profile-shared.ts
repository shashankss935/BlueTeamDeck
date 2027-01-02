// ============================================================
// src/lib/soc/profile-shared.ts — v224 (PROFILE PAGE)
//
// The CLIENT-SAFE half of the profile surface: pure types + the
// privacy-section constants + the avatar palette + display-name
// validation. Deliberately imports NOTHING server-side (no db, no
// academy banks) so client components (profile-view, the public
// page) can share the exact shapes without pulling answer banks
// into the client graph — the U3 source scan enforces this.
// ============================================================

export const PUBLIC_SECTIONS = [
  'identity', 'rank', 'badges', 'skills', 'activity', 'completions',
  'certificates', 'extCerts', 'social', 'streak', 'recruiter',
] as const
export type PublicSection = (typeof PUBLIC_SECTIONS)[number]

export const ALL_PRIVATE: Record<PublicSection, 0 | 1> = {
  identity: 0, rank: 0, badges: 0, skills: 0, activity: 0, completions: 0,
  certificates: 0, extCerts: 0, social: 0, streak: 0, recruiter: 0,
}

/** parse a stored privacy JSON blob — unknown keys dropped, all sections default private */
export function parsePrivacy(raw: string | null | undefined): Record<PublicSection, 0 | 1> {
  const out = { ...ALL_PRIVATE }
  if (!raw) return out
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    for (const key of PUBLIC_SECTIONS) {
      const v = parsed[key]
      out[key] = v === 1 || v === true ? 1 : 0
    }
  } catch { /* corrupt blob -> all private */ }
  return out
}

export type PublicLinkStatus = 'Active' | 'Off'
export function publicLinkStatus(publicEnabled: boolean, publicSlug: string | null): PublicLinkStatus {
  return publicEnabled && publicSlug ? 'Active' : 'Off'
}
export type GuestLinkStatus = 'Active' | 'Expired' | 'Revoked' | 'Used'
export function guestLinkStatus(r: { revokedAt: Date | string | null; expiresAt: Date | string; usedCount: number; maxUses: number }, now = new Date()): GuestLinkStatus {
  if (r.revokedAt) return 'Revoked'
  if (new Date(r.expiresAt).getTime() <= now.getTime()) return 'Expired'
  if (r.usedCount >= r.maxUses) return 'Used'
  return 'Active'
}
export function sharedSectionCount(sections: Record<PublicSection, 0 | 1>): number {
  return PUBLIC_SECTIONS.filter((k) => sections[k] === 1).length
}

/** deterministic Signal Desk palette ring per user, readable both themes */
export const AVATAR_COLORS = [
  'sd-cobalt', 'sd-mint', 'sd-orange', 'sd-sevcrit', 'sd-amber', 'sd-cobalt-deep',
] as const

export interface AvatarView {
  initials: string
  color: string
}

export function initialsFor(name: string | null | undefined, fallback: string): string {
  const src = (name ?? '').trim()
  if (!src) return fallback.slice(0, 2).toUpperCase()
  const parts = src.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
  // single word or email local-part: first two alphanumerics
  const alnum = src.replace(/[^a-zA-Z0-9]/g, '')
  return (alnum.slice(0, 2) || src.slice(0, 2)).toUpperCase()
}

/** server-side display-name policy — shared by the route + UI hint text */
export function validateDisplayName(name: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof name !== 'string') return { ok: false, error: 'display name is required' }
  const t = name.trim()
  if (t.length === 0) return { ok: false, error: 'display name cannot be empty' }
  if (t.length > 60) return { ok: false, error: 'display name must be at most 60 characters' }
  if (/[<>]/.test(t)) return { ok: false, error: 'display name cannot contain markup characters' }
  return { ok: true, value: t }
}

// ---------------- the canonical slice SHAPES (types only) ----------------
// The server builds the values (src/lib/soc/profile.ts); the client only
// consumes JSON. Keeping the interfaces here lets the UI import the
// shapes without any server module entering the client import graph.

export interface ProfileIdentity {
  id: string
  username: string
  email: string | null
  displayName: string | null
  role: 'ADMIN' | 'LEARNER'
  disabled: boolean
  createdAt: string
  lastLoginAt: string | null
  avatar: AvatarView
}

export interface AcademyRecord {
  xp: number
  level: { title: string; role: string; min: number; next?: { title: string; min: number } }
  lessonsDone: number
  lessonsTotal: number
  perTrack: Array<{
    code: string
    title: string
    lessonsDone: number
    lessonsTotal: number
    complete: boolean
    modulesDone: number
    modulesTotal: number
  }>
  examAttempts: Array<{
    id: string
    examId: string
    mode: string
    score: number | null
    total: number | null
    passed: boolean | null
    scaledScore: number | null
    startedAt: string
    submittedAt: string | null
  }>
  bestPerExam: Array<{ examId: string; title: string; tier: string; bestScore: number | null; bestScaled: number | null; passed: boolean; attempts: number }>
  certificates: Array<{ id: string; examId: string; name: string; courseCode: string; score: number; scaledScore: number | null; issuedAt: string }>
  achievements: Array<{ id: string; title: string; desc: string; icon: string; xp: number; unlockedAt: string }>
}

export interface WorkspaceRecord {
  /** Personal counters for THIS account only — never shared-floor totals. */
  totalTriages: number
  correctTriages: number
  accuracy: number
  escalations: number
  incidentsClosed: number
  playbooksUsed: number
  shiftCount: number
  streak: number
  bestStreak: number
  targetTrack: string | null
}

export function workspaceSliceOf(profile: {
  totalTriages?: number; correctTriages?: number; escalations?: number; incidentsClosed?: number
  playbooksUsed?: number; shiftCount?: number; guidedMode?: boolean; targetTrack?: string | null
  calibrationLog?: string | null
} | null): WorkspaceRecord & { guidedMode: boolean } {
  const totalTriages = profile?.totalTriages ?? 0
  const correctTriages = profile?.correctTriages ?? 0
  let streak = 0
  let bestStreak = 0
  try {
    const parsed = JSON.parse(profile?.calibrationLog ?? '{}') as { workspaceStreak?: unknown; workspaceBestStreak?: unknown }
    streak = typeof parsed.workspaceStreak === 'number' ? Math.max(0, Math.floor(parsed.workspaceStreak)) : 0
    bestStreak = typeof parsed.workspaceBestStreak === 'number' ? Math.max(streak, Math.floor(parsed.workspaceBestStreak)) : streak
  } catch { /* corrupt blob -> zero streak */ }
  return {
    totalTriages,
    correctTriages,
    accuracy: totalTriages ? Math.round((correctTriages / totalTriages) * 100) : 0,
    escalations: profile?.escalations ?? 0,
    incidentsClosed: profile?.incidentsClosed ?? 0,
    playbooksUsed: profile?.playbooksUsed ?? 0,
    shiftCount: profile?.shiftCount ?? 0,
    streak,
    bestStreak,
    guidedMode: profile?.guidedMode ?? true,
    targetTrack: profile?.targetTrack ?? null,
  }
}

export interface SecurityRecord {
  sessions: Array<{ id: string; createdAt: string; lastSeenAt: string; expiresAt: string; current: boolean }>
  hasPassword: boolean
  providers: Array<{ provider: string; email: string; lastUsedAt: string }>
  recentEvents: Array<{ kind: string; ok: boolean; detail: string | null; at: string }>
  passwordChangedAt: string | null
}

export interface ProfileSkillSummary {
  domain: string
  label: string
  score: number // 0-100 derived mastery percentage
  evidence: number // count of graded items / lessons contributing
}

export interface ProfileActivityDay {
  date: string // YYYY-MM-DD (UTC)
  count: number
}

export interface ProfileSlice {
  identity: ProfileIdentity
  workspace: WorkspaceRecord
  academy: AcademyRecord
  security: SecurityRecord
  extCerts: Array<{ id: string; name: string; issuer: string; obtainedAt: string; verifyUrl: string | null }>
  social: Array<{ provider: string; url: string }>
  assignments: Array<{ id: string; kind: string; refId: string; title: string; note: string | null; dueAt: string | null; completedAt: string | null; cancelledAt: boolean; createdAt: string }>
  privacy: { publicEnabled: boolean; publicSlug: string | null; sections: Record<PublicSection, 0 | 1> }
  /** Derived domain mastery from training attempts, exams, and lesson progress. */
  skills?: ProfileSkillSummary[]
  /** Last 12 weeks (84 UTC days) daily activity counts from training/exams/lessons. */
  activity?: ProfileActivityDay[]
  /** honest flags: live queue/SLA/generated counts are shared simulation state */
  floor: { perUser: false; sharedSimulation: true; label: string }
}
