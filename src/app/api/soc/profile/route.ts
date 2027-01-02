import { NextRequest, NextResponse } from 'next/server'
import { guard } from '@/lib/soc/request-guard'
import { changePassword, revokeUserSessions, authEvent, ipHashFor, SESSION_COOKIE, sessionCookieOptions, sessionExpiry } from '@/lib/soc/auth'
import { createHash } from 'node:crypto'
import {
  profileSliceOf, updateDisplayName, updateAvatar, upsertSocialLink, removeSocialLink,
  addExternalCert, removeExternalCert, setPublicSharing, regenerateSlug, setSectionPrivacy,
  deleteAccount, PUBLIC_SECTIONS, type PublicSection,
} from '@/lib/soc/profile'

export const dynamic = 'force-dynamic'

/**
 * v224 (PROFILE PAGE) — the learner's own profile surface.
 * GET  → the full canonical slice (identity, academy, security, privacy,
 *        assignments, external certs, social links). Session-scoped:
 *        there is NO userId parameter anywhere — the actor IS the user.
 * POST { action } — self-service mutations, all session-scoped:
 *   rename            { displayName }
 *   avatar            { initials?, color? }
 *   social-upsert     { provider, url } / social-remove { provider }
 *   extcert-add       { name, issuer, obtainedAt?, verifyUrl? }
 *   extcert-remove    { id }
 *   sharing           { enabled }  — on = mint/regenerate-free slug reuse
 *   sharing-regenerate{}           — new slug, old slug dead immediately
 *   privacy           { sections: { identity?: 0|1, … } }
 *   export            → the account's own data as JSON download
 *   delete            { password } — hard delete (re-auth required);
 *                      the sole admin is refused (last-admin protection).
 *
 * Zero spoilers: the slice and the export never contain ground truth,
 * rubrics, answer keys, or another user's data. Change-password and
 * session management stay on /api/soc/auth (one surface per concern),
 * but this GET returns their STATE so the profile page renders them.
 */

function sessionTokenOf(req: NextRequest): string | null {
  const header = req.headers.get('cookie') ?? ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === SESSION_COOKIE && v.length) return v.join('=')
  }
  return null
}

function sessionHashOf(req: NextRequest): string | null {
  const tok = sessionTokenOf(req)
  return tok ? createHash('sha256').update(tok).digest('hex') : null
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'profile', auth: 'user' })
  if (!g.ok) return g.response!
  const actor = g.actor!
  const slice = await profileSliceOf(actor.id, sessionHashOf(req))
  if (!slice) return NextResponse.json({ ok: false, message: 'account not found' }, { status: 404 })
  return NextResponse.json({ ok: true, profile: slice })
}

export async function POST(req: NextRequest) {
  const g = await guard(req, { route: 'profile', auth: 'user' })
  if (!g.ok) return g.response!
  const actor = g.actor!
  const b = (g.body ?? {}) as Record<string, unknown>
  const action = typeof b.action === 'string' ? b.action : ''
  const ip = ipHashFor(req)
  if (actor.isGuest && ['sharing', 'sharing-regenerate', 'privacy', 'export', 'delete', 'change-password'].includes(action)) {
    return NextResponse.json({ ok: false, message: 'Guest profile is temporary and isolated — public profile, export and account actions need a full learner account.' }, { status: 403 })
  }

  switch (action) {
    case 'rename': {
      const r = await updateDisplayName(actor.id, b.displayName)
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      return NextResponse.json({ ok: true, displayName: r.displayName })
    }
    case 'avatar': {
      const r = await updateAvatar(actor.id, b.initials, b.color)
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      return NextResponse.json({ ok: true })
    }
    case 'identity': {
      const avatarInput = (b.avatar && typeof b.avatar === 'object' ? b.avatar : {}) as Record<string, unknown>
      const hasName = 'displayName' in b && b.displayName !== undefined
      const hasAvatar = 'initials' in avatarInput || 'color' in avatarInput
      if (!hasName && !hasAvatar) {
        return NextResponse.json({ ok: false, message: 'provide displayName and/or avatar fields to update' }, { status: 400 })
      }
      const { db } = await import('@/lib/db')
      const { validateDisplayName, AVATAR_COLORS } = await import('@/lib/soc/profile-shared')
      let nextName: string | undefined
      if (hasName) {
        const v = validateDisplayName(b.displayName)
        if (!v.ok) return NextResponse.json({ ok: false, message: v.error }, { status: 400 })
        nextName = v.value
      }
      let nextInitials: string | null | undefined
      if ('initials' in avatarInput && avatarInput.initials !== undefined) {
        if (typeof avatarInput.initials !== 'string') return NextResponse.json({ ok: false, message: 'initials must be text' }, { status: 400 })
        const t = avatarInput.initials.trim()
        if (t.length > 3) return NextResponse.json({ ok: false, message: 'initials must be at most 3 characters' }, { status: 400 })
        if (t && /[<>]/.test(t)) return NextResponse.json({ ok: false, message: 'initials cannot contain markup characters' }, { status: 400 })
        nextInitials = t || null
      }
      let nextColor: string | undefined
      if ('color' in avatarInput && avatarInput.color !== undefined) {
        if (typeof avatarInput.color !== 'string' || !AVATAR_COLORS.includes(avatarInput.color as never)) {
          return NextResponse.json({ ok: false, message: 'unknown color token' }, { status: 400 })
        }
        nextColor = avatarInput.color
      }
      await db.$transaction(async (tx) => {
        if (nextName !== undefined) {
          await tx.user.update({ where: { id: actor.id }, data: { displayName: nextName } })
        }
        if (nextInitials !== undefined || nextColor !== undefined) {
          const metaData = {
            ...(nextInitials !== undefined ? { avatarInitials: nextInitials } : {}),
            ...(nextColor !== undefined ? { avatarColor: nextColor } : {}),
          }
          await tx.profileMeta.upsert({
            where: { id: actor.id },
            create: { id: actor.id, ...metaData },
            update: metaData,
          })
        }
      })
      return NextResponse.json({
        ok: true,
        ...(nextName !== undefined ? { displayName: nextName } : {}),
      })
    }
    case 'social-upsert': {
      const r = await upsertSocialLink(actor.id, b.provider, b.url)
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: 'social link updated' })
      return NextResponse.json({ ok: true })
    }
    case 'social-remove': {
      await removeSocialLink(actor.id, b.provider)
      return NextResponse.json({ ok: true })
    }
    case 'extcert-add': {
      const r = await addExternalCert(actor.id, b)
      if (!r.ok) return NextResponse.json({ ok: false, message: r.error }, { status: 400 })
      return NextResponse.json({ ok: true })
    }
    case 'extcert-remove': {
      await removeExternalCert(actor.id, b.id)
      return NextResponse.json({ ok: true })
    }
    case 'sharing': {
      const enabled = b.enabled === true
      const r = await setPublicSharing(actor.id, enabled)
      await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: `public profile sharing ${enabled ? 'enabled' : 'disabled'}` })
      return NextResponse.json({ ok: true, slug: r.slug, enabled })
    }
    case 'sharing-regenerate': {
      const slug = await regenerateSlug(actor.id)
      await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: 'public profile slug regenerated' })
      return NextResponse.json({ ok: true, slug })
    }
    case 'privacy': {
      const raw = (b.sections ?? {}) as Record<string, unknown>
      const wanted: Partial<Record<PublicSection, 0 | 1>> = {}
      for (const key of PUBLIC_SECTIONS) {
        if (key in raw) wanted[key] = raw[key] === 1 || raw[key] === true ? 1 : 0
      }
      const sections = await setSectionPrivacy(actor.id, wanted)
      return NextResponse.json({ ok: true, sections })
    }
    case 'change-password': {
      // proxied here so the Profile page is one surface; the logic is
      // the SAME changePassword from auth.ts (revokes ALL sessions —
      // including this one — then we mint the acting session fresh so
      // the user stays signed in on THIS device only).
      const r = await changePassword(actor.id, b.current, b.next, null)
      if ('error' in r) return NextResponse.json({ ok: false, message: r.error }, { status: r.status })
      await authEvent('password-change', { userId: actor.id, ipHash: ip, ok: true, detail: `revoked ${r.revokedOtherSessions} other session(s)` })
      const { mintSession } = await import('@/lib/soc/auth')
      const fresh = await mintSession(actor.id)
      const res = NextResponse.json({ ok: true, message: `Password changed — all other sessions (${r.revokedOtherSessions}) signed out.` })
      res.cookies.set(SESSION_COOKIE, fresh, sessionCookieOptions(sessionExpiry()))
      return res
    }
    case 'revoke-other-sessions': {
      const revoked = await revokeUserSessions(actor.id, sessionTokenOf(req))
      await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: `self-revoked ${revoked} other session(s)` })
      return NextResponse.json({ ok: true, revoked })
    }
    case 'export': {
      // rate-limited (guard), audit-logged, own data only
      const slice = await profileSliceOf(actor.id, sessionHashOf(req))
      if (!slice) return NextResponse.json({ ok: false, message: 'account not found' }, { status: 404 })
      await authEvent('session', { userId: actor.id, ipHash: ip, ok: true, detail: 'data export requested' })
      const payload = JSON.stringify({ exportedAt: new Date().toISOString(), profile: slice }, null, 2)
      return new NextResponse(payload, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'content-disposition': `attachment; filename="blueteamdeck-profile-${actor.username}.json"`,
        },
      })
    }
    case 'delete': {
      // re-auth: the CURRENT PASSWORD must be presented
      const { verifyPassword } = await import('@/lib/soc/auth')
      const user = await (await import('@/lib/db')).db.user.findUnique({ where: { id: actor.id } })
      if (!user) return NextResponse.json({ ok: false, message: 'account not found' }, { status: 404 })
      if (typeof b.password !== 'string' || !verifyPassword(b.password, user.passwordHash)) {
        await authEvent('session', { userId: actor.id, ipHash: ip, ok: false, detail: 'account deletion refused — bad password' })
        return NextResponse.json({ ok: false, message: 'password is required to delete the account' }, { status: 401 })
      }
      const typed = typeof b.confirm === 'string' ? b.confirm.trim().toUpperCase() : ''
      if (typed !== 'DELETE MY ACCOUNT') {
        return NextResponse.json({ ok: false, message: 'type DELETE MY ACCOUNT to confirm' }, { status: 400 })
      }
      const del = await deleteAccount(actor.id)
      if (!del.ok) return NextResponse.json({ ok: false, message: del.error }, { status: del.status ?? 400 })
      await authEvent('session', { userId: null, ipHash: ip, ok: true, detail: 'account deleted (self-service)' })
      const res = NextResponse.json({ ok: true, message: 'Account deleted. Progress, sessions and personal rows are gone; the audit trail keeps anonymised event rows.' })
      res.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), expires: new Date(0) })
      return res
    }
    default:
      return NextResponse.json({ ok: false, message: 'unknown action' }, { status: 400 })
  }
}
