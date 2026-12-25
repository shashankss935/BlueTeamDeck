import { describe, expect, test } from 'bun:test'
import { generateKeyPairSync, createSign, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { idempotentStatement, ensureSchema } from '../src/lib/db-ensure'
import { learnersCsv, systemStatus, consumeInvite, createInvite } from '../src/lib/soc/admin-console'
import { newOAuthState, oauthStateCookieOptions, validateIdToken } from '../src/lib/soc/oauth'
import { registerWithEmail, mintSession, SESSION_COOKIE } from '../src/lib/soc/auth'
import { deleteAccount, newPublicSlug } from '../src/lib/soc/profile'
import { POST as authPOST } from '../src/app/api/soc/auth/route'
import { POST as profilePOST } from '../src/app/api/soc/profile/route'
import { db } from '../src/lib/db'
import { fixtureUserId } from './authed'

const REPO = join(import.meta.dir, '..')

describe('audit fixes: db-ensure DDL idempotency & savepoints', () => {
  test('idempotentStatement rewrites ALTER TABLE ADD COLUMN to IF NOT EXISTS', () => {
    const sql = 'ALTER TABLE "User" ADD COLUMN "email" TEXT;'
    expect(idempotentStatement(sql)).toBe('ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email" TEXT;')
    expect(idempotentStatement('ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email" TEXT;')).toBe(
      'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email" TEXT;',
    )
  })

  test('ensureSchema wraps DDL in SAVEPOINT and rolls back to savepoint on tolerated error', async () => {
    const log: string[] = []
    let threwOnce = false
    // v253 repair: emulate a real Postgres closely enough for the v230
    // batch-5 TRUST-BUT-VERIFY gate — applied migrations get recorded in
    // _prisma_migrations, created tables become visible in pg_tables, and
    // the FIRST CREATE TABLE answers 42P07 (the pooled-proxy case the
    // savepoint ladder exists for) while the IF NOT EXISTS semantics
    // still create the table. The pre-v230 mock never recorded applied
    // rows, so the (correct, stricter) verification correctly failed it.
    // State lives above the client so the post-provision confirmation
    // queries see it too.
    const recorded = new Set<string>()
    const tables = new Set<string>()
    const query = (q: string, ...args: unknown[]): unknown[] => {
      if (q.includes('pg_try_advisory_xact_lock')) return [{ lock: 't' }]
      if (q.includes('SELECT "migration_name"')) return [...recorded].map((migration_name) => ({ migration_name }))
      if (q.includes('SELECT "tablename"')) return [...tables].map((tablename) => ({ tablename }))
      if (q.includes('SELECT 1 FROM "_prisma_migrations"')) {
        return recorded.has(String(args[0] ?? '')) ? [{ ok: 1 }] : []
      }
      return []
    }
    const client = {
      async $queryRawUnsafe(q: string, ...args: unknown[]) {
        return query(q, ...args)
      },
      async $transaction(fn: (tx: unknown) => Promise<void>) {
        await fn({
          async $queryRawUnsafe(q: string, ...args: unknown[]) {
            return query(q, ...args)
          },
          async $executeRawUnsafe(q: string, ...args: unknown[]) {
            log.push(q)
            if (/INSERT INTO "_prisma_migrations"/.test(q)) {
              recorded.add(String(args[2] ?? ''))
              return 1
            }
            if (q.includes('CREATE TABLE') && !q.includes('_prisma_migrations')) {
              const m = /CREATE TABLE (?:IF NOT EXISTS )?"([^"]+)"/i.exec(q)
              if (m) tables.add(m[1]!)
              if (!threwOnce) {
                threwOnce = true
                throw Object.assign(new Error('relation already exists'), { code: '42P07' })
              }
              return 0
            }
            return 0
          },
        })
      },
    }
    const ok = await ensureSchema(client, { backoffs: [], busyWaitMs: 1 })
    expect(ok).toBe(true)
    expect(log).toContain('SAVEPOINT btd_stmt')
    expect(log).toContain('ROLLBACK TO SAVEPOINT btd_stmt')
    expect(log).toContain('RELEASE SAVEPOINT btd_stmt')
  })
})

describe('audit fixes: admin-console CSV, env check, atomic invite', () => {
  test('learnersCsv neutralizes formula injection prefixes', () => {
    const csv = learnersCsv([
      { displayName: '=cmd|"/C calc"!A0', email: '+bad@x.test', note: '-1+1', tag: '@sum(1)' },
    ])
    expect(csv).toContain(`"'=cmd|""/C calc""!A0"`)
    expect(csv).toContain("'+bad@x.test")
    expect(csv).toContain("'-1+1")
    expect(csv).toContain("'@sum(1)")
  })

  test('systemStatus reports APPLE_PRIVATE_KEY (not APPLE_CLIENT_SECRET)', async () => {
    const status = await systemStatus(false)
    expect('APPLE_PRIVATE_KEY' in status.env).toBe(true)
    expect('APPLE_CLIENT_SECRET' in status.env).toBe(false)
  })

  test('consumeInvite handles concurrent redemption atomically (exactly one wins)', async () => {
    const inv = await createInvite(fixtureUserId('admin'), `race_${Date.now()}@example.test`)
    expect(inv.ok).toBe(true)
    const token = inv.url!.split('invite=')[1]!
    const [a, b] = await Promise.all([consumeInvite(token), consumeInvite(token)])
    expect([a.ok, b.ok].filter(Boolean).length).toBe(1)
    await db.invite.deleteMany({ where: { email: { startsWith: 'race_' } } }).catch(() => {})
  })
})

describe('audit fixes: OAuth hardening', () => {
  test('newOAuthState rejects backslashes and protocol-relative returnTo', () => {
    expect(newOAuthState('google', '//evil.com').returnTo).toBe('/')
    expect(newOAuthState('google', '/\\evil.com').returnTo).toBe('/')
    expect(newOAuthState('google', '/dashboard').returnTo).toBe('/dashboard')
  })

  test('oauthStateCookieOptions sets SameSite=None; Secure for Apple in production', () => {
    const orig = process.env.NODE_ENV
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'production'
    try {
      const apple = oauthStateCookieOptions('apple')
      const google = oauthStateCookieOptions('google')
      expect(apple.sameSite).toBe('none')
      expect(apple.secure).toBe(true)
      expect(google.sameSite).toBe('lax')
      expect(google.secure).toBe(true)
    } finally {
      ;(process.env as Record<string, string | undefined>).NODE_ENV = orig
    }
  })

  test('validateIdToken verifies ES256 JWS signatures encoded as IEEE P1363', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    const jwk = { ...(publicKey.export({ format: 'jwk' }) as Record<string, string>), kid: 'apple-test-1', alg: 'ES256' }
    const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid: 'apple-test-1' })).toString('base64url')
    const now = Math.floor(Date.now() / 1000)
    const payload = Buffer.from(JSON.stringify({
      iss: 'https://appleid.apple.com',
      aud: 'com.blueteamdeck.app',
      exp: now + 300,
      sub: '001234.abcdef',
      email: 'alice@example.test',
      email_verified: true,
      nonce: 'n-123',
    })).toString('base64url')
    const signer = createSign('SHA256')
    signer.update(`${header}.${payload}`)
    const der = signer.sign(privateKey)
    let off = 3 // SEQUENCE + len + INTEGER tag
    const rLen = der[off++]!
    let r = der.subarray(off, off + rLen)
    off += rLen + 1 // skip INTEGER tag
    const sLen = der[off++]!
    let sv = der.subarray(off, off + sLen)
    if (r[0] === 0) r = r.subarray(1)
    if (sv[0] === 0) sv = sv.subarray(1)
    const sig = Buffer.concat([Buffer.alloc(32 - r.length), r, Buffer.alloc(32 - sv.length), sv]).toString('base64url')
    const idToken = `${header}.${payload}.${sig}`

    const origFetch = globalThis.fetch
    globalThis.fetch = (async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })) as typeof fetch
    try {
      const claims = await validateIdToken(idToken, 'https://jwks.audit-test.local/keys', {
        iss: 'https://appleid.apple.com',
        aud: 'com.blueteamdeck.app',
        nonce: 'n-123',
      })
      expect(claims?.email).toBe('alice@example.test')
      expect(claims?.emailVerified).toBe(true)
    } finally {
      globalThis.fetch = origFetch
    }
  })
})

describe('audit fixes: session revocation, invite defer, slug CSPRNG, account deletion', () => {
  test('newPublicSlug returns 12-char unambiguous alphabet strings', () => {
    const slugs = new Set(Array.from({ length: 20 }, () => newPublicSlug()))
    expect(slugs.size).toBe(20)
    for (const s of slugs) expect(s).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{12}$/)
  })

  test('profile revoke-other-sessions keeps current session; auth revoke-session accepts 6-char suffix', async () => {
    const tag = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`
    const r = await registerWithEmail(`sessfix_${tag}@example.test`, 'strong-password-123', 'Sess Fix')
    if ('error' in r || 'duplicate' in r || !r.user) throw new Error('signup failed')
    const s1 = await mintSession(r.user.id)
    const s2 = await mintSession(r.user.id)
    const s3 = await mintSession(r.user.id)
    const testIp = '198.51.100.229'
    try {
      // revoke s3 via 6-char device hint from action:'sessions'
      const listRes = await authPOST(new Request('http://localhost/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: `${SESSION_COOKIE}=${s1}`, 'x-forwarded-for': testIp },
        body: JSON.stringify({ action: 'sessions' }),
      }) as never)
      const listJson = (await listRes.json()) as { sessions: Array<{ id: string }> }
      expect(listJson.sessions.length).toBe(3)
      const s3Hint = listJson.sessions.find((x) => {
        const h = new Bun.CryptoHasher('sha256').update(s3).digest('hex')
        return h.endsWith(x.id)
      })
      expect(s3Hint).toBeDefined()
      const revOne = await authPOST(new Request('http://localhost/api/soc/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: `${SESSION_COOKIE}=${s1}`, 'x-forwarded-for': testIp },
        body: JSON.stringify({ action: 'revoke-session', sessionId: s3Hint!.id }),
      }) as never)
      expect(((await revOne.json()) as { revoked: number }).revoked).toBe(1)

      // profile revoke-other-sessions must delete s2 and keep s1
      const revOthers = await profilePOST(new Request('http://localhost/api/soc/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: `${SESSION_COOKIE}=${s1}`, 'x-forwarded-for': testIp },
        body: JSON.stringify({ action: 'revoke-other-sessions' }),
      }) as never)
      expect(((await revOthers.json()) as { revoked: number }).revoked).toBe(1)
      expect(await db.authSession.count({ where: { userId: r.user.id } })).toBe(1)

      // verify deleteAccount anonymises authEvent rows instead of deleting them
      await db.authEvent.create({
        data: { id: randomUUID(), kind: 'login', identifier: `sessfix_${tag}@example.test`, userId: r.user.id, ipHash: 'hash', ok: true, detail: 'test' },
      })
      const del = await deleteAccount(r.user.id)
      expect(del.ok).toBe(true)
      expect(await db.authEvent.count({ where: { userId: r.user.id } })).toBe(0)
      const anonEvents = await db.authEvent.findMany({ where: { detail: 'account deleted (anonymised)' } })
      expect(anonEvents.length).toBeGreaterThanOrEqual(1)
      await db.authEvent.deleteMany({ where: { id: { in: anonEvents.map((e) => e.id) } } }).catch(() => {})
    } finally {
      await db.authSession.deleteMany({ where: { userId: r.user.id } }).catch(() => {})
      await db.userIdentity.deleteMany({ where: { userId: r.user.id } }).catch(() => {})
      await db.authEvent.deleteMany({ where: { userId: r.user.id } }).catch(() => {})
      await db.user.deleteMany({ where: { id: r.user.id } }).catch(() => {})
    }
    void s2
  })

  test('verify page uses BlueTeamDeck branding and guards decodeURIComponent', () => {
    const src = readFileSync(join(REPO, 'src/app/verify/[credentialId]/page.tsx'), 'utf8')
    expect(src).not.toContain('CyberRange SOC')
    expect(src).toContain('BlueTeamDeck')
    expect(src).toContain('try { decodedId = decodeURIComponent(credentialId) } catch')
  })
})
