// ============================================================
// U1 (v211.2) — dual-provider data layer regression suite.
//
// Root cause being pinned here: prisma/schema.prisma shipped with
// provider = "sqlite" while production ran a postgres://
// DATABASE_URL — every Prisma call rejected the URL protocol and
// ALL persistence (profile, lessons, exams, achievements,
// snapshots) failed silently in production (400+ runtime
// errors/hour, Vercel runtime error console, 2026-12-21).
//
// These tests make the fix structural:
//   1. dbKindFor picks the client by URL protocol (and THROWS on
//      unknown protocols — loud config errors, never silent).
//   2. The sqlite mirror schema (prisma/schema.sqlite.prisma) is
//      MODEL-IDENTICAL to the production postgres schema — the
//      two generated clients must never drift apart.
//   3. The committed baseline migration covers every model and
//      the migration lock says postgresql — `prisma migrate
//      deploy` at build time is what provisions production.
//   4. The build bootstrap (scripts/ensure-seed.mjs) generates
//      both clients, runs migrate deploy for postgres URLs, and
//      keeps the SQLite seed path pinned to the mirror schema.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { dbKindFor } from '../src/lib/db'
import { migrationFiles, splitStatements, checksumOf, deterministicId } from '../src/lib/db-ensure'

const REPO = join(import.meta.dir, '..')

// ---------- 1. URL → client kind ----------
describe('U1 dbKindFor: URL protocol selects the client', () => {
  test('unset DATABASE_URL means the sqlite serverless fallback', () => {
    expect(dbKindFor(undefined)).toBe('sqlite')
    expect(dbKindFor('')).toBe('sqlite')
  })
  test('file: URLs are sqlite', () => {
    expect(dbKindFor('file:./db/custom.db')).toBe('sqlite')
    expect(dbKindFor('file:/tmp/btd-db-x/custom.db')).toBe('sqlite')
    expect(dbKindFor('file:C:/dev/db.sqlite')).toBe('sqlite')
  })
  test('postgres:// and postgresql:// are postgres', () => {
    expect(dbKindFor('postgres://user:pass@host:5432/soc')).toBe('postgres')
    expect(dbKindFor('postgresql://user@host/soc?sslmode=require')).toBe('postgres')
  })
  test('unknown protocols throw loudly (never silently mis-route)', () => {
    expect(() => dbKindFor('mysql://user@host/soc')).toThrow(/unsupported DATABASE_URL protocol/)
    expect(() => dbKindFor('sqlserver://host;database=soc')).toThrow(/unsupported DATABASE_URL protocol/)
    expect(() => dbKindFor('garbage')).toThrow(/unsupported DATABASE_URL protocol/)
  })
})

// ---------- 2. schema parity ----------
function normalizedModels(path: string): string {
  let s = readFileSync(path, 'utf8')
  // strip comments (line + trailing), generator + datasource blocks,
  // then collapse ALL whitespace — only model declarations remain.
  s = s
    .replace(/generator\s+client\s*\{[^}]*\}/g, '')
    .replace(/datasource\s+db\s*\{[^}]*\}/g, '')
    .split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n')
  return s.replace(/\s+/g, ' ').trim()
}

describe('U1 schema parity: the sqlite mirror never drifts from the postgres schema', () => {
  test('both schema files exist', () => {
    expect(existsSync(join(REPO, 'prisma/schema.prisma'))).toBe(true)
    expect(existsSync(join(REPO, 'prisma/schema.sqlite.prisma'))).toBe(true)
  })
  test('production schema provider is postgresql (the half-migration is over)', () => {
    const s = readFileSync(join(REPO, 'prisma/schema.prisma'), 'utf8')
    expect(/datasource\s+db\s*\{[^}]*provider\s*=\s*"postgresql"/.test(s)).toBe(true)
  })
  test('mirror schema provider is sqlite with its own generated output', () => {
    const s = readFileSync(join(REPO, 'prisma/schema.sqlite.prisma'), 'utf8')
    expect(/datasource\s+db\s*\{[^}]*provider\s*=\s*"sqlite"/.test(s)).toBe(true)
    expect(/generator\s+client\s*\{[^}]*output\s*=\s*"\.\/generated\/sqlite"/.test(s)).toBe(true)
  })
  test('model surface is byte-equivalent after normalization', () => {
    const pg = normalizedModels(join(REPO, 'prisma/schema.prisma'))
    const lite = normalizedModels(join(REPO, 'prisma/schema.sqlite.prisma'))
    expect(lite).toBe(pg)
  })
})

// ---------- 3. committed baseline migration ----------
describe('U1 baseline migration provisions production Postgres', () => {
  const lock = readFileSync(join(REPO, 'prisma/migrations/migration_lock.toml'), 'utf8')
  const allSql = migrationFiles().map((f) => f.sql).join('\n')
  const schema = readFileSync(join(REPO, 'prisma/schema.prisma'), 'utf8')

  test('migration lock targets postgresql', () => {
    expect(/provider\s*=\s*"postgresql"/.test(lock)).toBe(true)
  })
  test('every schema model has its CREATE TABLE in the committed migrations', () => {
    const models = [...schema.matchAll(/^model\s+(\w+)\s*\{/gm)].map((m) => m[1])
    expect(models.length).toBeGreaterThanOrEqual(21)
    for (const name of models) {
      // v213: models may span several committed migrations (0_init +
      // 1_multiuser_identity) — the runtime guard applies them all in order
      const re = new RegExp(`CREATE TABLE (?:IF NOT EXISTS )?"${name}"`, 'i')
      expect(re.test(allSql)).toBe(true)
    }
  })
  test('baseline SQL is not an empty stub', () => {
    expect(allSql.length).toBeGreaterThan(5000)
    expect((allSql.match(/CREATE TABLE/g) ?? []).length).toBeGreaterThanOrEqual(21)
  })
})

// ---------- 4. build bootstrap contract ----------
describe('U1 ensure-seed: build-time bootstrap does the four required steps', () => {
  const seedScript = readFileSync(join(REPO, 'scripts/ensure-seed.mjs'), 'utf8')
  test('generates BOTH clients (postgres + sqlite mirror)', () => {
    expect(seedScript).toContain("['prisma', 'generate', '--schema', 'prisma/schema.prisma']")
    expect(seedScript).toContain("['prisma', 'generate', '--schema', 'prisma/schema.sqlite.prisma']")
  })
  test('runs prisma migrate deploy for postgres URLs — fatal locally, non-fatal on Vercel', () => {
    const deploy = seedScript.match(/\[\s*'prisma',\s*'migrate',\s*'deploy',\s*'--schema',\s*'prisma\/schema\.prisma'\s*,?\s*\]/)
    expect(deploy).not.toBeNull()
    // v227: on Vercel a migrate failure must not block shipping code —
    // the runtime db-ensure guard provisions/recovers on first request.
    // Local/self-hosted builds keep the loud fatal failure.
    expect(seedScript).toContain('if (!onVercel) throw e')
    expect(seedScript).toContain('runtime db-ensure will provision/recover')
  })
  test('seed db push is pinned to the sqlite mirror schema with a file: URL override', () => {
    const pushes = seedScript.match(/\[\s*'prisma',\s*'db',\s*'push'[^$]*?--schema',\s*'prisma\/schema\.sqlite\.prisma'/g) ?? []
    expect(pushes.length).toBeGreaterThanOrEqual(2) // sync-existing + create-missing paths
    expect(seedScript).toContain("DATABASE_URL: 'file:../db/custom.db'")
    expect(seedScript).toContain("DATABASE_URL: 'file:./db/custom.db'")
    // and never the postgres schema against a file: URL
    expect(seedScript).not.toContain("'db', 'push', '--skip-generate', '--accept-data-loss', '--schema', 'prisma/schema.prisma'")
  })
  test('v214: Vercel builds SKIP the seed entirely (it was dead weight traced into every /api lambda on Postgres)', () => {
    // the skip must fire BEFORE the existsSync(SEED) sync branch and
    // before the create-missing push, so no seed file ever exists on the
    // Vercel builder (Turbopack's whole-project tracing then resolves the
    // traced seed paths to nothing).
    const skipIdx = seedScript.indexOf("process.env.VERCEL === '1' || process.env.VERCEL_ENV")
    expect(skipIdx).toBeGreaterThan(0)
    const syncIdx = seedScript.indexOf('if (existsSync(SEED))')
    const createIdx = seedScript.indexOf('db/custom.db missing — creating empty seed')
    expect(syncIdx).toBeGreaterThan(skipIdx)
    expect(createIdx).toBeGreaterThan(skipIdx)
    expect(seedScript).toContain('skipping the SQLite seed')
  })
})

// ---------- 5. db.ts wiring ----------
describe('U1 db.ts: dual client import + single cache', () => {
  const dbSrc = readFileSync(join(REPO, 'src/lib/db.ts'), 'utf8')
  test('imports both generated clients and picks by kind', () => {
    expect(dbSrc).toContain("from '@prisma/client'")
    expect(dbSrc).toContain("from '../../prisma/generated/sqlite'")
    expect(dbSrc).toContain('dbKindFor(process.env.DATABASE_URL)')
  })
  test('the fallback seed flow is intact (unset DATABASE_URL → bundled seed copy)', () => {
    expect(dbSrc).toContain("if (!process.env.DATABASE_URL)")
    expect(dbSrc).toContain('copyFileSync(seed, live)')
  })
})

// ---------- 6. v211.2.1 runtime schema guard ----------
describe('U1 db-ensure: the runtime schema guard provisions unreachable-at-build databases', () => {
  test('migrationFiles() reads the committed baseline from prisma/migrations', () => {
    const files = migrationFiles()
    expect(files.length).toBeGreaterThanOrEqual(1)
    expect(files[0]!.name).toBe('0_init')
    expect(files[0]!.sql).toContain('CREATE TABLE "AnalystProfile"')
  })
  test('splitStatements() carves the baseline into single statements', () => {
    const stmts = splitStatements(migrationFiles()[0]!.sql)
    // 21 CREATE TABLE + 7 indexes + 5 FKs
    expect(stmts.length).toBeGreaterThanOrEqual(30)
    expect(stmts.every((s) => s.length > 0)).toBe(true)
    expect(stmts.filter((s) => s.includes('CREATE TABLE')).length).toBeGreaterThanOrEqual(21)
    // leading comments stay attached (postgres simple-query protocol)
    expect(stmts[0]!.startsWith('--')).toBe(true)
  })
  test('checksumOf() is prisma-compatible sha256 hex of the file content', () => {
    const sql = migrationFiles()[0]!.sql
    expect(checksumOf(sql)).toBe(createHash('sha256').update(sql, 'utf8').digest('hex'))
    expect(checksumOf(sql)).toMatch(/^[a-f0-9]{64}$/)
  })
  test('deterministicId() is uuid-shaped and stable (concurrent cold starts dedupe)', () => {
    const a = deterministicId('0_init')
    const b = deterministicId('0_init')
    expect(a).toBe(b)
    expect(a).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
    expect(deterministicId('1_other')).not.toBe(a)
  })
  test('db.ts wires the guard: postgres operations pass the self-healing ensure gate first', () => {
    const dbSrc = readFileSync(join(REPO, 'src/lib/db.ts'), 'utf8')
    expect(dbSrc).toContain("from './db-ensure'")
    expect(dbSrc).toContain('ensureSchema(baseClient, { budgetMs: ENSURE_BUDGET_MS })')
    expect(dbSrc).toContain('$allOperations')
    expect(dbSrc).toContain('await schemaGate()')
    // sqlite stays guard-free (the seed is schema-complete)
    expect(dbSrc).toContain("kind !== 'postgres'")
    // a transiently-failed gate re-arms instead of staying broken for the
    // instance lifetime (the v223 production failure mode)
    expect(dbSrc).toContain('ENSURE_RETRY_THROTTLE_MS')
    expect(dbSrc).toContain('.finally(() => {')
  })
  test('next.config ships the migrations inside every /api bundle', () => {
    const cfg = readFileSync(join(REPO, 'next.config.ts'), 'utf8')
    expect(cfg).toContain('"./prisma/migrations/**/*"')
  })
  test('the advisory lock NEVER blocks (try-lock) and stays cast to text (prisma raw deserializer rejects void columns)', () => {
    const guardSrc = readFileSync(join(REPO, 'src/lib/db-ensure.ts'), 'utf8')
    expect(guardSrc).toContain('pg_try_advisory_xact_lock(')
    expect(guardSrc).toContain('::text AS lock')
    // the transient classes seen live in production drive the retry path
    expect(guardSrc).toContain("'P1001'")
    expect(guardSrc).toContain("'P2024'")
  })
  test('postgres URLs gain a serverless connection_limit unless the operator pinned one', () => {
    const dbSrc = readFileSync(join(REPO, 'src/lib/db.ts'), 'utf8')
    expect(dbSrc).toContain('connection_limit=2')
    expect(dbSrc).toContain("includes('connection_limit=")
  })
})
