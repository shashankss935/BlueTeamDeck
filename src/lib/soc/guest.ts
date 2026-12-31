// ============================================================
// src/lib/soc/guest.ts — v230 Guest Invite Links, Sandbox &
// Feedback Inbox (sole-admin gated, hashed high-entropy tokens).
//
// Security contract:
//   • NO public guest button anywhere — guest sessions can ONLY
//     start from an admin-generated shareable link.
//   • Tokens are 192-bit random hex, SHA-256 hashed at rest,
//     returned in plaintext ONCE at link creation.
//   • Atomic use-count increment prevents concurrent races from
//     exceeding maxUses.
//   • Expired/revoked guests are purged lazily (sessions + sandbox
//     user data deleted).
//   • Guests are strictly LEARNER-role isolated accounts (never
//     ADMIN); admin routes reject them with 403.
// ============================================================
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { guestLinkStatus } from '@/lib/soc/profile-shared'
import {
  hashPassword, mintSessionPair, normalizeEmail, validateNewPassword,
  bootstrapAdminIfNeeded, authEvent,
} from '@/lib/soc/auth'

const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex')

function csvEscape(v: unknown): string {
  const raw = v == null ? '' : String(v)
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

async function logGuestEvent(kind: string, opts: { guestLinkId?: string | null; ipHash?: string | null; detail?: string }) {
  await db.guestEvent.create({
    data: {
      id: randomUUID(),
      guestLinkId: opts.guestLinkId ?? null,
      kind,
      ipHash: opts.ipHash ?? null,
      detail: opts.detail ?? null,
    },
  }).catch(() => {})
}

// ---------------- lazy purge ----------------

export async function purgeExpiredOrRevokedGuests(): Promise<number> {
  const now = new Date()
  const staleLinks = await db.guestLink.findMany({
    where: { OR: [{ expiresAt: { lte: now } }, { revokedAt: { not: null } }] },
    select: { id: true },
  })
  const linkIds = staleLinks.map((l) => l.id)
  if (!linkIds.length) return 0
  const guestSessions = await db.authSession.findMany({
    where: { isGuest: true, guestLinkId: { in: linkIds } },
    select: { userId: true },
  })
  const userIds = [...new Set(guestSessions.map((s) => s.userId))]
  await db.authSession.deleteMany({ where: { isGuest: true, guestLinkId: { in: linkIds } } })
  if (userIds.length) {
    for (const uid of userIds) {
      const prefix = `user:${uid}:`
      await db.lessonProgress.deleteMany({ where: { id: { startsWith: prefix } } }).catch(() => {})
      await db.achievement.deleteMany({ where: { id: { startsWith: prefix } } }).catch(() => {})
      await db.analystProfile.deleteMany({ where: { id: `user:${uid}` } }).catch(() => {})
      await db.examAttempt.deleteMany({ where: { userId: uid } }).catch(() => {})
      await db.user.deleteMany({ where: { id: uid, email: null } }).catch(() => {})
    }
  }
  return guestSessions.length
}

// ---------------- admin guest link CRUD ----------------

/**
 * Modules an admin may LIMIT a guest link to. The DEFAULT is always
 * full learner-level access to every module — an admin must explicitly
 * name modules here to restrict a specific link. home/profile are
 * always available (the guest needs them to navigate and read their
 * own temporary record) and admin is never reachable by a guest at
 * all (role wall), so none of the three is limitable.
 */
export const GUEST_LIMITABLE_MODULES = [
  'dashboard', 'triage', 'incidents', 'network', 'intel', 'vulns', 'playbooks',
  'terminal', 'academy', 'career', 'training', 'detections', 'sigma',
  'frameworks', 'aar', 'hunt', 'mail', 'coldcase', 'interview',
] as const
export type GuestLimitableModule = (typeof GUEST_LIMITABLE_MODULES)[number]

/** Normalize raw admin input into a stored allowlist (comma-joined).
 * Unknown ids are dropped; empty result = null = full access. */
export function normalizeGuestAllowedModules(raw: unknown): string | null {
  let items: string[]
  if (Array.isArray(raw)) {
    items = raw.filter((x): x is string => typeof x === 'string')
  } else if (typeof raw === 'string' && raw.trim()) {
    items = raw.split(',')
  } else {
    return null
  }
  const wanted = new Set<string>()
  for (const item of items) {
    const id = item.trim().toLowerCase()
    if ((GUEST_LIMITABLE_MODULES as readonly string[]).includes(id)) wanted.add(id)
  }
  if (!wanted.size) return null
  return [...wanted].sort().join(',')
}

export function parseGuestAllowedModules(stored: string | null | undefined): string[] | null {
  if (!stored) return null
  const ids = stored.split(',').map((s) => s.trim()).filter(Boolean)
  return ids.length ? ids : null
}

export interface CreateGuestLinkInput {
  label?: unknown
  note?: unknown
  expiresInHours?: unknown
  maxUses?: unknown
  allowedModules?: unknown
}

export async function createGuestLink(adminId: string, input: CreateGuestLinkInput) {
  const label = typeof input.label === 'string' && input.label.trim() ? input.label.trim().slice(0, 80) : ''
  if (!label) return { ok: false as const, error: 'label is required (max 80 chars)' }
  const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim().slice(0, 400) : null
  // AUDIT 2026-12-31 (MUST 10 — spec clamp): a guest link lives at most
  // SEVEN days, total, from creation. The old clamp allowed 30 days and
  // the extend action could push expiry out repeatedly past that.
  const GUEST_LINK_MAX_HOURS = 24 * 7
  const rawHours = Number(input.expiresInHours ?? 168) // default 7 days
  const hours = Number.isFinite(rawHours) ? Math.min(GUEST_LINK_MAX_HOURS, Math.max(1, Math.round(rawHours))) : 168
  const rawUses = Number(input.maxUses ?? 1)
  const maxUses = Number.isFinite(rawUses) ? Math.min(100, Math.max(1, Math.round(rawUses))) : 1

  const token = randomBytes(24).toString('hex') // 192-bit entropy
  const expiresAt = new Date(Date.now() + hours * 3600 * 1000)
  const id = randomUUID()
  const allowedModules = normalizeGuestAllowedModules(input.allowedModules) // null = full access

  await db.guestLink.create({
    data: {
      id,
      label,
      note,
      tokenHash: sha256Hex(token),
      createdBy: adminId,
      expiresAt,
      maxUses,
      ...(allowedModules ? { allowedModules } : {}),
    },
  })
  await logGuestEvent('generated', { guestLinkId: id, detail: `maxUses=${maxUses} hours=${hours}${allowedModules ? ` limited modules=${allowedModules}` : ''}` })
  return {
    ok: true as const,
    id,
    label,
    url: `/api/soc/guest?token=${encodeURIComponent(token)}`,
    expiresAt: expiresAt.toISOString(),
    maxUses,
    allowedModules,
  }
}

export { guestLinkStatus }

export async function listGuestLinks() {
  await purgeExpiredOrRevokedGuests().catch(() => {})
  const now = new Date()
  const [rows, sessions] = await Promise.all([
    db.guestLink.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    db.authSession.findMany({
      where: { isGuest: true, expiresAt: { gt: now }, refreshRotatedAt: null },
      select: { userId: true, guestLinkId: true, createdAt: true, lastSeenAt: true, expiresAt: true },
      orderBy: { lastSeenAt: 'desc' },
    }),
  ])
  const guestUsers = sessions.length
    ? await db.user.findMany({ where: { id: { in: [...new Set(sessions.map((s) => s.userId))] } }, select: { id: true, username: true, displayName: true } })
    : []
  const nameOf = new Map(guestUsers.map((u) => [u.id, u.displayName ?? u.username]))
  return rows.map((r) => {
    const mine = sessions.filter((s) => s.guestLinkId === r.id)
    return {
      id: r.id,
      label: r.label,
      note: r.note,
      status: guestLinkStatus(r, now),
      maxUses: r.maxUses,
      usedCount: r.usedCount,
      usesLeft: Math.max(0, r.maxUses - r.usedCount),
      expiresAt: r.expiresAt.toISOString(),
      revokedAt: r.revokedAt?.toISOString() ?? null,
      lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      allowedModules: parseGuestAllowedModules(r.allowedModules),
      connectedSessions: mine.length,
      sessions: mine.map((s) => ({
        guestUserId: s.userId,
        guestName: nameOf.get(s.userId) ?? 'Guest',
        connectedAt: s.createdAt.toISOString(),
        lastSeenAt: s.lastSeenAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
      })),
    }
  })
}

/** Admin disconnect: end one guest browser/session immediately. */
export async function endGuestSession(guestUserId: string) {
  if (!guestUserId) return { ok: false as const, error: 'guest user id required' }
  const sessions = await db.authSession.findMany({ where: { userId: guestUserId, isGuest: true }, select: { guestLinkId: true } })
  if (!sessions.length) return { ok: false as const, error: 'no active guest session for that guest' }
  await db.authSession.deleteMany({ where: { userId: guestUserId, isGuest: true } })
  await logGuestEvent('revoked', { guestLinkId: sessions[0]?.guestLinkId ?? null, detail: 'guest browser/session disconnected by admin' })
  return { ok: true as const, disconnected: sessions.length }
}

export async function revokeGuestLink(id: string) {
  const row = await db.guestLink.findUnique({ where: { id } })
  if (!row) return { ok: false as const, error: 'guest link not found' }
  const live = await db.authSession.count({ where: { isGuest: true, guestLinkId: id } }).catch(() => 0)
  await db.guestLink.update({ where: { id }, data: { revokedAt: new Date() } })
  await purgeExpiredOrRevokedGuests().catch(() => {})
  await logGuestEvent('revoked', { guestLinkId: id, detail: 'link ended by admin — live guest sessions disconnected' })
  return { ok: true as const, disconnected: live }
}

export async function extendGuestLink(id: string, extraHoursRaw: unknown) {
  const row = await db.guestLink.findUnique({ where: { id } })
  if (!row || row.revokedAt) return { ok: false as const, error: 'active guest link not found' }
  // AUDIT 2026-12-31 (MUST 10 — spec clamp): extension can never push a
  // link past SEVEN days from its creation — the total lifetime cap holds
  // no matter how many times the admin extends.
  const GUEST_LINK_MAX_MS = 24 * 7 * 3600 * 1000
  const h = Number(extraHoursRaw ?? 168)
  const addHours = Number.isFinite(h) ? Math.min(24 * 7, Math.max(1, Math.round(h))) : 168
  const base = Math.max(Date.now(), row.expiresAt.getTime())
  const cap = row.createdAt.getTime() + GUEST_LINK_MAX_MS
  const expiresAt = new Date(Math.min(base + addHours * 3600 * 1000, cap))
  if (expiresAt.getTime() <= row.expiresAt.getTime()) {
    return { ok: false as const, error: 'this link has reached its 7-day maximum lifetime — create a new link instead' }
  }
  await db.guestLink.update({ where: { id }, data: { expiresAt } })
  return { ok: true as const, expiresAt: expiresAt.toISOString() }
}

export async function deleteGuestLink(id: string) {
  await revokeGuestLink(id).catch(() => {})
  await db.guestEvent.deleteMany({ where: { guestLinkId: id } }).catch(() => {})
  await db.guestLink.deleteMany({ where: { id } })
  return { ok: true as const }
}

// ---------------- guest token redemption ----------------

/** AUDIT 2026-12-31 (MUST 10): READ-ONLY link check for the GET
 *  interstitial — same validation as redeemGuestLink but consumes NO
 *  use and writes nothing (a prefetch/scanner/embedded image cannot
 *  burn the link). */
export async function guestLinkPeek(token: string): Promise<boolean> {
  if (!token || token.length < 24 || token.length > 128) return false
  const row = await db.guestLink.findUnique({ where: { tokenHash: sha256Hex(token) } }).catch(() => null)
  if (!row || row.revokedAt) return false
  if (row.expiresAt.getTime() <= Date.now()) return false
  if (row.usedCount >= row.maxUses) return false
  return true
}

export async function redeemGuestLink(token: string, ipHash: string | null) {
  await purgeExpiredOrRevokedGuests().catch(() => {})
  if (!token || token.length < 24 || token.length > 128) {
    await logGuestEvent('rejected', { ipHash, detail: 'malformed token' })
    return { ok: false as const }
  }
  const now = new Date()
  const hash = sha256Hex(token)
  const row = await db.guestLink.findUnique({ where: { tokenHash: hash } })
  if (!row) {
    await logGuestEvent('rejected', { ipHash, detail: 'unknown token' })
    return { ok: false as const }
  }
  if (row.revokedAt) {
    await logGuestEvent('rejected', { guestLinkId: row.id, ipHash, detail: 'revoked link' })
    return { ok: false as const }
  }
  if (row.expiresAt.getTime() <= now.getTime()) {
    await logGuestEvent('expired', { guestLinkId: row.id, ipHash, detail: 'expired link' })
    return { ok: false as const }
  }
  if (row.usedCount >= row.maxUses) {
    await logGuestEvent('rejected', { guestLinkId: row.id, ipHash, detail: 'max uses reached' })
    return { ok: false as const }
  }

  // Atomic check-and-increment so concurrent opens cannot exceed maxUses
  const inc = await db.guestLink.updateMany({
    where: { id: row.id, revokedAt: null, expiresAt: { gt: now }, usedCount: { lt: row.maxUses } },
    data: { usedCount: { increment: 1 }, lastUsedAt: now },
  })
  if (inc.count !== 1) {
    await logGuestEvent('rejected', { guestLinkId: row.id, ipHash, detail: 'concurrent max-use race rejected' })
    return { ok: false as const }
  }

  const guestId = randomUUID()
  const guestUser = await db.user.create({
    data: {
      id: guestId,
      username: `guest.${randomBytes(6).toString('hex')}`,
      email: null,
      passwordHash: hashPassword(randomBytes(32).toString('hex')),
      displayName: `Guest (${row.label.slice(0, 24)})`,
      role: 'LEARNER',
    },
  })
  const pair = await mintSessionPair(guestUser.id, {
    isGuest: true,
    guestLinkId: row.id,
    expiresAt: row.expiresAt,
  })
  await logGuestEvent('session-created', { guestLinkId: row.id, ipHash, detail: 'isolated guest session created' })
  return { ok: true as const, user: guestUser, ...pair, label: row.label, linkExpiresAt: row.expiresAt }
}

// ---------------- convert guest to real learner account ----------------

export async function convertGuestToAccount(
  guestUserId: string,
  emailRaw: unknown,
  passwordRaw: unknown,
  displayNameRaw: unknown,
  ipHash: string | null,
) {
  const email = normalizeEmail(emailRaw)
  if (!email) return { ok: false as const, error: 'enter a valid email address', status: 400 as const }
  const pwErr = validateNewPassword(passwordRaw)
  if (pwErr) return { ok: false as const, error: pwErr, status: 400 as const }

  const existing = await db.user.findUnique({ where: { email } })
  if (existing) return { ok: false as const, error: 'that email is already registered — sign in instead', status: 409 as const }

  const guest = await db.user.findUnique({ where: { id: guestUserId } })
  if (!guest || guest.email) return { ok: false as const, error: 'not a guest session', status: 400 as const }

  const local = email.split('@')[0]!.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 20) || 'learner'
  const username = `${local}.${sha256Hex(email).slice(0, 6)}`
  const displayName = typeof displayNameRaw === 'string' && displayNameRaw.trim()
    ? displayNameRaw.trim().slice(0, 60)
    : null

  const activeGuestSessions = await db.authSession.findMany({
    where: { userId: guestUserId, isGuest: true },
    select: { guestLinkId: true },
  })
  const linkId = activeGuestSessions[0]?.guestLinkId ?? null

  const updated = await db.user.update({
    where: { id: guestUserId },
    data: {
      username,
      email,
      passwordHash: hashPassword(passwordRaw as string),
      displayName,
      role: 'LEARNER',
    },
  })
  await db.authSession.deleteMany({ where: { userId: guestUserId } })
  await bootstrapAdminIfNeeded(email)
  const fresh = await mintSessionPair(updated.id)
  if (linkId) await logGuestEvent('converted', { guestLinkId: linkId, ipHash, detail: 'guest converted to learner account' })
  await authEvent('signup', { identifier: email, userId: updated.id, ipHash, ok: true, detail: 'converted from guest' })
  return { ok: true as const, user: updated, ...fresh }
}

// ---------------- feedback inbox ----------------

const cap = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null

export async function submitFeedback(opts: {
  source: 'guest' | 'learner'
  userId?: string | null
  guestLinkId?: string | null
  guestLabel?: string | null
  body: Record<string, unknown>
}) {
  const b = opts.body
  const ratingNum = Number(b.rating)
  const rating = Number.isInteger(ratingNum) && ratingNum >= 1 && ratingNum <= 5 ? ratingNum : null
  const tried = cap(b.tried, 1000)
  const worked = cap(b.worked, 1000)
  const confusing = cap(b.confusing, 1000)
  const bugs = cap(b.bugs, 1000)
  const suggestions = cap(b.suggestions, 1000)
  if (!tried && !worked && !confusing && !bugs && !suggestions && rating === null) {
    return { ok: false as const, error: 'include a rating or at least one feedback note' }
  }
  const email = opts.body.contactEmail ? normalizeEmail(opts.body.contactEmail) : null
  const id = randomUUID()
  await db.feedbackItem.create({
    data: {
      id,
      source: opts.source,
      userId: opts.userId ?? null,
      guestLinkId: opts.guestLinkId ?? null,
      guestLabel: opts.guestLabel ?? null,
      module: cap(b.module, 64),
      rating,
      tried,
      worked,
      confusing,
      bugs,
      suggestions,
      contactEmail: email,
      status: 'new',
    },
  })
  return { ok: true as const, id }
}

export async function listFeedback(filters?: { status?: string | null; source?: string | null }) {
  const where: Record<string, string> = {}
  if (filters?.status && ['new', 'read', 'actioned'].includes(filters.status)) where.status = filters.status
  if (filters?.source && ['guest', 'learner'].includes(filters.source)) where.source = filters.source
  const [rows, unread] = await Promise.all([
    db.feedbackItem.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200 }),
    db.feedbackItem.count({ where: { status: 'new' } }),
  ])
  return {
    unread,
    items: rows.map((r) => ({
      id: r.id,
      source: r.source,
      guestLabel: r.guestLabel,
      module: r.module,
      rating: r.rating,
      tried: r.tried,
      worked: r.worked,
      confusing: r.confusing,
      bugs: r.bugs,
      suggestions: r.suggestions,
      contactEmail: r.contactEmail,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
  }
}

export async function updateFeedbackStatus(id: string, status: string) {
  if (!['new', 'read', 'actioned'].includes(status)) return { ok: false as const, error: 'invalid status' }
  const r = await db.feedbackItem.updateMany({ where: { id }, data: { status } })
  return r.count ? { ok: true as const } : { ok: false as const, error: 'feedback not found' }
}

export async function deleteFeedback(id: string) {
  await db.feedbackItem.deleteMany({ where: { id } })
  return { ok: true as const }
}

export function feedbackToCsv(items: Array<Record<string, unknown>>): string {
  const cols = ['id', 'source', 'guestLabel', 'module', 'rating', 'status', 'tried', 'worked', 'confusing', 'bugs', 'suggestions', 'contactEmail', 'createdAt']
  const head = cols.join(',')
  const rows = items.map((row) => cols.map((c) => csvEscape(row[c])).join(','))
  return [head, ...rows].join('\r\n') + '\r\n'
}
