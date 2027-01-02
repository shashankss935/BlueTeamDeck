// Client-safe account isolation helpers.
//
// BlueTeamDeck has two different kinds of numbers and they must never
// be presented as the same thing:
//   • PERSONAL — this signed-in account only (profile, Academy,
//     verdict/incident/playbook counters, certificates, settings).
//   • SHARED SIMULATION FLOOR — the live queue everyone on the range
//     can see (generated alerts, SLA pressure, new-alert counts).
// Browser caches are account-owned too: lab XP, assistant history,
// last view, seat/estate/guide choices and tour state from one
// account must never hydrate into another account in the same browser.

export interface AccountIdentity {
  id: string
  username: string
  email?: string | null
  displayName?: string | null
  role?: 'ADMIN' | 'LEARNER'
  isGuest?: boolean
}

export const PERSONAL_SCOPE_LABEL = 'Personal — this account only'
export const SHARED_FLOOR_LABEL = 'Shared simulation floor — not your personal record'
export const ACCOUNT_OWNER_KEY = 'btd-account-owner-v1'

export function accountDisplayName(user: AccountIdentity | null | undefined): string {
  return user?.displayName?.trim() || user?.username || user?.email || 'your account'
}

export function accountRoleLabel(user: AccountIdentity | null | undefined): 'Admin' | 'Learner' | 'Guest' {
  if (user?.isGuest) return 'Guest'
  return user?.role === 'ADMIN' ? 'Admin' : 'Learner'
}

export function signedInAsLabel(user: AccountIdentity): string {
  return `You are signed in as ${accountDisplayName(user)} (${accountRoleLabel(user)})`
}

/** Storage-like shape so the cache rules are unit-testable without a DOM. */
export interface AccountStorage {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const SENSITIVE_EXACT_KEYS = new Set([
  ACCOUNT_OWNER_KEY,
  'btd-last-view',
  'btd-seat-mode',
  'btd-estate-mode',
  'btd-guide-mode',
  'cr-soc-learning-mode',
  'btd-assistant-history-v1',
  'btd-assistant-dialogue-state-v1',
  'soc-lab-lesson-progress-v1',
  'btd-auth-return',
  'btd-sla-clock',
  'btd-front-loader',
])

const SENSITIVE_PREFIXES = [
  'btd-assistant-history-v1:',
  'btd-assistant-dialogue-state-v1:',
  'soc-lab-lesson-progress-v1:',
  'btd-last-view:',
  'btd-tour',
  'soc-tour',
  'btd-engine-session',
  'soc-engine-session',
  'btd-profile',
  'soc-profile',
]

export function isAccountSensitiveCacheKey(key: string): boolean {
  return SENSITIVE_EXACT_KEYS.has(key) || SENSITIVE_PREFIXES.some((p) => key.startsWith(p))
}

function browserStorage(kind: 'localStorage' | 'sessionStorage'): AccountStorage | null {
  try {
    if (typeof window === 'undefined') return null
    return window[kind]
  } catch {
    return null
  }
}

export function clearAccountStorage(storage: AccountStorage | null | undefined): string[] {
  if (!storage) return []
  const removed: string[] = []
  try {
    for (let i = storage.length - 1; i >= 0; i -= 1) {
      const key = storage.key(i)
      if (key && isAccountSensitiveCacheKey(key)) {
        storage.removeItem(key)
        removed.push(key)
      }
    }
  } catch { /* private mode */ }
  return removed
}

/** Logout / switch-account: remove every account-owned browser cache. */
export function clearAccountBrowserCache(): void {
  clearAccountStorage(browserStorage('localStorage'))
  clearAccountStorage(browserStorage('sessionStorage'))
}

export interface InstantLogoutDeps {
  fetchFn?: typeof fetch
  clearCache?: () => void
  navigate?: (href: string) => void
}

let logoutInFlight = false

/**
 * Optimistic logout: start the server session revoke with keepalive,
 * clear account-owned browser state, and navigate in the SAME click
 * handler. The UI must never wait on the database-backed revoke
 * (cold serverless + pool waits made this take 10-15s). keepalive lets
 * the revoke finish after navigation; ?loggedOut=1 stops the login /
 * signup page flashing the still-revoking session as signed in.
 */
export function instantLogout(next: '/login' | '/signup' = '/login', deps: InstantLogoutDeps = {}): boolean {
  if (logoutInFlight) return false
  logoutInFlight = true
  const fetchFn = deps.fetchFn ?? (typeof fetch !== 'undefined' ? fetch : undefined)
  try {
    void fetchFn?.('/api/soc/auth', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
      keepalive: true,
    }).catch(() => { /* server revoke is best-effort; UI already left */ })
  } catch { /* ignore — navigation below still runs */ }
  ;(deps.clearCache ?? clearAccountBrowserCache)()
  const href = `${next}?loggedOut=1`
  if (deps.navigate) deps.navigate(href)
  else if (typeof window !== 'undefined') window.location.href = href
  return true
}

export function cachedAccountOwner(storage: AccountStorage | null | undefined = browserStorage('localStorage')): string | null {
  try { return storage?.getItem(ACCOUNT_OWNER_KEY) ?? null } catch { return null }
}

/**
 * Bind browser caches to one account. Returns true when a different
 * account owned the cache and it was cleared (caller should reload /
 * re-fetch so no previous-account state remains mounted).
 */
export function bindAccountBrowserCache(
  userId: string | null | undefined,
  local: AccountStorage | null | undefined = browserStorage('localStorage'),
  session: AccountStorage | null | undefined = browserStorage('sessionStorage'),
): boolean {
  if (!local) return false
  const previous = cachedAccountOwner(local)
  if (!userId) {
    if (previous) {
      clearAccountStorage(local)
      clearAccountStorage(session)
      return true
    }
    return false
  }
  if (previous && previous !== userId) {
    clearAccountStorage(local)
    clearAccountStorage(session)
    try { local.setItem(ACCOUNT_OWNER_KEY, userId) } catch { /* private mode */ }
    return true
  }
  try { local.setItem(ACCOUNT_OWNER_KEY, userId) } catch { /* private mode */ }
  return false
}

/** Namespaced key for per-account browser data (lab XP, assistant history). */
export function accountScopedKey(base: string, userId?: string | null): string {
  const owner = userId ?? cachedAccountOwner()
  return owner ? `${base}:${owner}` : `${base}:anonymous`
}

export function profileBelongsToAccount(
  profileIdentityId: string | null | undefined,
  userId: string | null | undefined,
): boolean {
  return !!profileIdentityId && !!userId && profileIdentityId === userId
}
