// Public profile vs guest invite separation + link status.
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ALL_PRIVATE, parsePrivacy, publicLinkStatus, sharedSectionCount, guestLinkStatus } from '../src/lib/soc/profile-shared'

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('public profile privacy defaults', () => {
  test('all sections private by default; corrupt privacy stays private', () => {
    expect(sharedSectionCount(ALL_PRIVATE)).toBe(0)
    expect(sharedSectionCount(parsePrivacy(null))).toBe(0)
    expect(sharedSectionCount(parsePrivacy('not json'))).toBe(0)
    expect(parsePrivacy('{"identity":1,"rank":true,"badges":0}').identity).toBe(1)
  })
  test('public link status is Active only when enabled with slug', () => {
    expect(publicLinkStatus(true, 'abc123abc123')).toBe('Active')
    expect(publicLinkStatus(false, 'abc123abc123')).toBe('Off')
    expect(publicLinkStatus(true, null)).toBe('Off')
  })
  test('public API never mints a session; projection omits private identity/email', () => {
    const route = src('src/app/api/soc/profile/public/[slug]/route.ts')
    expect(route).not.toContain('cookies.set')
    expect(route).not.toContain('mintSession')
    const profile = src('src/lib/soc/profile.ts')
    expect(profile).toContain('displayName: on.identity ?')
    expect(profile).not.toContain('email: slice.identity.email')
  })
  test('public page is read-only showcase; signed-in state is explicit', () => {
    const page = src('src/app/p/[slug]/page.tsx')
    expect(page).toContain('href="/login"')
    expect(page).toContain('href="/signup"')
    expect(page).toContain('SignedInAccountPanel')
    expect(page).toContain('Continue to my account')
    expect(page).toContain('does not sign you in')
    expect(page).not.toContain('Visit the range')
  })
})

describe('guest link status + isolation', () => {
  const now = new Date('2026-12-25T00:00:00Z')
  test('status Active/Expired/Revoked/Used', () => {
    expect(guestLinkStatus({ revokedAt: null, expiresAt: '2026-12-26T00:00:00Z', usedCount: 0, maxUses: 1 }, now)).toBe('Active')
    expect(guestLinkStatus({ revokedAt: null, expiresAt: '2026-12-24T00:00:00Z', usedCount: 0, maxUses: 1 }, now)).toBe('Expired')
    expect(guestLinkStatus({ revokedAt: now, expiresAt: '2026-12-26T00:00:00Z', usedCount: 0, maxUses: 1 }, now)).toBe('Revoked')
    expect(guestLinkStatus({ revokedAt: null, expiresAt: '2026-12-26T00:00:00Z', usedCount: 1, maxUses: 1 }, now)).toBe('Used')
  })
  test('guest is learner-role, link rechecked per request, revoke disconnects', () => {
    const auth = src('src/lib/soc/auth.ts')
    expect(auth).toContain("role: session.isGuest ? 'LEARNER'")
    expect(auth).toContain('Guest access ends with its link')
    const guest = src('src/lib/soc/guest.ts')
    expect(guest).toContain("displayName: `Guest (")
    expect(guest).toContain('endGuestSession')
    expect(guest).toContain('connectedSessions')
  })
  test('guest cannot public profile/export/certificates; admin guard stays admin-only', () => {
    expect(src('src/app/api/soc/profile/route.ts')).toContain("actor.isGuest && ['sharing'")
    expect(src('src/app/api/soc/certificates/route.ts')).toContain('actor.isGuest')
    expect(src('src/app/api/soc/admin/console/route.ts')).toContain("auth: 'admin'")
    expect(src('src/components/soc/soc-app.tsx')).toContain('Guest profile')
    expect(src('src/components/soc/soc-app.tsx')).toContain('Full learner access to check all modules')
  })
})
