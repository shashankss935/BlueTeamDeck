// Account/profile isolation: personal record vs shared simulation floor.
import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  bindAccountBrowserCache, clearAccountStorage, accountScopedKey,
  profileBelongsToAccount, signedInAsLabel, type AccountStorage,
} from '../src/lib/soc/account-scope'
import { workspaceSliceOf } from '../src/lib/soc/profile-shared'

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

function fakeStorage(initial: Record<string, string> = {}): AccountStorage & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial))
  return {
    map,
    get length() { return map.size },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}

describe('browser cache account binding', () => {
  test('switching accounts clears lab XP, assistant history, last view and seat/guide caches', () => {
    const local = fakeStorage({
      'btd-account-owner-v1': 'admin-1',
      'soc-lab-lesson-progress-v1:admin-1': '{"xp":999}',
      'btd-assistant-history-v1:admin-1': '[]',
      'btd-last-view:admin-1': 'admin',
      'btd-seat-mode': 'L3_20_80',
      'btd-guide-mode': 'solo',
      'theme': 'dark',
    })
    const session = fakeStorage({ 'btd-auth-return': '/profile', 'btd-sla-clock': '123' })
    expect(bindAccountBrowserCache('learner-2', local, session)).toBe(true)
    expect(local.getItem('btd-account-owner-v1')).toBe('learner-2')
    expect(local.getItem('soc-lab-lesson-progress-v1:admin-1')).toBeNull()
    expect(local.getItem('btd-assistant-history-v1:admin-1')).toBeNull()
    expect(local.getItem('btd-last-view:admin-1')).toBeNull()
    expect(local.getItem('btd-seat-mode')).toBeNull()
    expect(local.getItem('btd-guide-mode')).toBeNull()
    expect(session.getItem('btd-auth-return')).toBeNull()
    expect(local.getItem('theme')).toBe('dark')
  })
  test('same account keeps cache; logout clears sensitive keys', () => {
    const local = fakeStorage({ 'btd-account-owner-v1': 'learner-2', 'soc-lab-lesson-progress-v1:learner-2': '{"xp":5}' })
    expect(bindAccountBrowserCache('learner-2', local, fakeStorage())).toBe(false)
    expect(local.getItem('soc-lab-lesson-progress-v1:learner-2')).toContain('5')
    clearAccountStorage(local)
    expect(local.getItem('soc-lab-lesson-progress-v1:learner-2')).toBeNull()
    expect(local.getItem('btd-account-owner-v1')).toBeNull()
  })
  test('namespaced keys and identity guard separate admin/learner/guest', () => {
    expect(accountScopedKey('soc-lab-lesson-progress-v1', 'a')).not.toBe(accountScopedKey('soc-lab-lesson-progress-v1', 'b'))
    expect(profileBelongsToAccount('learner-2', 'learner-2')).toBe(true)
    expect(profileBelongsToAccount('admin-1', 'learner-2')).toBe(false)
    expect(signedInAsLabel({ id: '1', username: 'srivatsa', displayName: 'srivatsa', role: 'LEARNER' })).toContain('srivatsa (Learner)')
    expect(signedInAsLabel({ id: '2', username: 'guest', displayName: 'Guest', role: 'LEARNER', isGuest: true })).toContain('(Guest)')
  })
})

describe('personal workspace counters', () => {
  test('new learner starts at zero even when shared floor has history', () => {
    const w = workspaceSliceOf(null)
    expect(w.totalTriages).toBe(0)
    expect(w.correctTriages).toBe(0)
    expect(w.accuracy).toBe(0)
    expect(w.incidentsClosed).toBe(0)
    expect(w.streak).toBe(0)
  })
  test('workspace slice derives personal accuracy/streak from actor row only', () => {
    const w = workspaceSliceOf({
      totalTriages: 4, correctTriages: 3, escalations: 1, incidentsClosed: 2,
      playbooksUsed: 5, shiftCount: 1, guidedMode: false, targetTrack: 'L2',
      calibrationLog: JSON.stringify({ workspaceStreak: 3, workspaceBestStreak: 7 }),
    })
    expect(w.accuracy).toBe(75)
    expect(w.streak).toBe(3)
    expect(w.bestStreak).toBe(7)
  })
})

describe('signed-in public profile and home identity', () => {
  test('public page shows signed-in account with Continue/Switch, unauthenticated gets login/signup', () => {
    const page = src('src/app/p/[slug]/page.tsx')
    expect(page).toContain('actorFromCookies')
    expect(page).toContain('SignedInAccountPanel')
    expect(page).toContain('Continue to my account')
    expect(page).toContain('Create learner account')
    const wall = src('src/components/soc/auth-wall.tsx')
    expect(wall).toContain('signedInAsLabel(user)')
    expect(src('src/lib/soc/account-scope.ts')).toContain('You are signed in as')
    expect(wall).toContain('Switch account')
    expect(wall).toContain('Log out, then create learner account')
    expect(wall).toContain('clearAccountBrowserCache')
  })
  test('login/signup do not silently redirect signed-in browsers; /home respects session', () => {
    expect(src('src/app/login/page.tsx')).toContain('currentUser={actor}')
    expect(src('src/app/login/page.tsx')).not.toContain("redirect('/')")
    expect(src('src/app/signup/page.tsx')).toContain('currentUser={actor}')
    const home = src('src/app/home/page.tsx')
    expect(home).toContain("redirect('/login')")
    expect(home).toContain("redirect('/#/home')")
  })
  test('state overlays personal progress and labels shared floor; profile hides shared stats', () => {
    const state = src('src/app/api/soc/state/route.ts')
    expect(state).toContain('totalTriages: slice.workspace.totalTriages')
    expect(state).toContain('accuracy: slice.workspace.accuracy')
    expect(state).toContain('Shared simulation floor — not your personal record')
    const shell = src('src/components/soc/soc-app.tsx')
    expect(shell).toContain("view !== 'profile'")
    expect(shell).toContain('Personal profile')
    expect(shell).not.toContain('Shared floor ·')
    expect(shell).not.toContain('generated · lifetime')
    const profile = src('src/components/soc/profile-view.tsx')
    expect(profile).toContain('Personal workspace record')
    expect(profile).toContain('profileBelongsToAccount')
  })
  test('actions bank personal counters to actor row', () => {
    const action = src('src/app/api/soc/action/route.ts')
    expect(action).toContain('recordWorkspaceOutcomeFor')
    expect(action).toContain("bank('classify'")
    expect(action).toContain("bank('incident-close'")
    const academy = src('src/lib/soc/academy-user.ts')
    expect(academy).toContain('userProfileRowId(user.id)')
    expect(academy).toContain('recordWorkspaceOutcomeFor')
  })
})
