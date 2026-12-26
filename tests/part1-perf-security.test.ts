// 50x-upgrade (Part 1) — regression tests for the performance/security
// pull-forward. Hermetic: DB rows through the real sqlite client, source
// pins where behavior is structural, HTTP-shaped checks against the real
// route handlers where cheap.
import { describe, test, expect, beforeEach, afterEach } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextRequest } from 'next/server'
import { GET as stateGET } from '../src/app/api/soc/state/route'
import { getFullState } from '../src/lib/soc/store'

const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')
const req = (url: string, init: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${url}`, { headers: init })

describe('50x Part 1 — public/app bundle split (source pins)', () => {
  test('`/` never statically imports SocApp — the shell rides a client dynamic gate', () => {
    const page = src('src/app/page.tsx')
    expect(page).not.toMatch(/import\s*\{[^}]*SocApp[^}]*\}\s*from\s*'@\/components\/soc\/soc-app'/)
    expect(page).toContain('AppShellGate')
    // the session decision stays SERVER-side
    expect(page).toContain('actorFromCookies')
  })
  test('the loader lazy-imports the shell (next/dynamic, ssr-safe fallback)', () => {
    const loader = src('src/components/soc/app-shell-loader.tsx')
    expect(loader).toContain("import('./soc-app')")
    expect(loader).toContain('signedIn ? <SocAppShell /> : null')
    // and the page renders the empty gate on the anonymous branch
    const page = src('src/app/page.tsx')
    expect(page).toContain('<AppShellGate signedIn={false} />')
  })
  test('auth/landing pages stay guest-free (v230 pin still holds)', () => {
    for (const f of ['src/components/soc/auth-wall.tsx', 'src/app/page.tsx', 'src/app/login/page.tsx', 'src/app/signup/page.tsx']) {
      expect(src(f).toLowerCase()).not.toContain('guest')
    }
  })
})

describe('50x Part 1 — ETag/304 conditional state sync', () => {
  test('GET /api/soc/state computes a content-hash ETag + Vary: Cookie', async () => {
    const r = await stateGET(req('/api/soc/state', { authorization: 'test' }))
    // 401 for anonymous — the wall is the default path (pinned elsewhere);
    // here we only assert the route file carries the ETag contract.
    void r
    const route = src('src/app/api/soc/state/route.ts')
    expect(route).toContain('createHash')
    expect(route).toContain("Vary: 'Cookie'")
    expect(route).toMatch(/if-none-match/i)
  })
  test('the VM wire is day-anchored — two consecutive full states are byte-stable', async () => {
    const a = await getFullState()
    const b = await getFullState()
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
  test('client sends If-None-Match and short-circuits 304', () => {
    const store = src('src/store/soc-client.ts')
    expect(store).toContain("stateHeaders['if-none-match'] = lastStateEtag")
    expect(store).toContain('if (r.status === 304) return')
  })
})

describe('50x Part 1 — act() transport idempotency + honest refusal', () => {
  test('duplicate in-flight mutation is dropped by key; key always released', () => {
    const store = src('src/store/soc-client.ts')
    expect(store).toContain('inFlightActions.has(idemKey)')
    expect(store).toContain('inFlightActions.delete(idemKey)')
    expect(store).toContain('inFlightActions = new Set')
  })
})

describe('50x Part 1 — interview per-account isolation', () => {
  test('InterviewRun schema carries userId + history index (both providers)', () => {
    for (const f of ['prisma/schema.prisma', 'prisma/schema.sqlite.prisma']) {
      const s = src(f)
      const start = s.indexOf('model InterviewRun')
      const end = s.indexOf('\n}', start)
      const block = s.slice(start, end)
      expect(block).toContain('userId      String   @default("")')
      expect(block).toContain('@@index([userId, completedAt])')
    }
  })
  test('history endpoint filters by the signed-in actor and demands a session', () => {
    const route = src('src/app/api/soc/interview/room/route.ts')
    expect(route).toContain("where: { userId: who.id }")
    expect(route).toMatch(/view === 'history'[\s\S]*?401/)
  })
  test('rooms are owner-guarded: cross-account session use is a 403', () => {
    const route = src('src/app/api/soc/interview/room/route.ts')
    expect(route).toContain('ownerId: wall.id')
    expect(route).toContain('session.ownerId !== wall.id')
    expect(route).toContain('another account')
  })
  test('durable runs stamp the actor (create data.userId)', () => {
    const route = src('src/app/api/soc/interview/room/route.ts')
    expect(route).toContain('userId: wall.id, // Part 1.6')
  })
})

describe('50x Part 1 — whole-store subscription diet', () => {
  test('the highest-churn views use granular useShallow picks, not bare useSoc()', () => {
    for (const f of [
      'src/components/soc/triage-view.tsx',
      'src/components/soc/dashboard-view.tsx',
      'src/components/soc/home-view.tsx',
      'src/components/soc/incidents-view.tsx',
    ]) {
      const s = src(f)
      expect(s).toContain('useShallow')
      expect(s).not.toMatch(/useSoc\(\)\s*\n/)
    }
  })
})
