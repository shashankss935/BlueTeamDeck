// ============================================================
// v224.1 — db-ensure hardening regression suite.
//
// Root cause being pinned here (production runtime console,
// 2026-12-21..24, deployments up to dpl_5qoDBGXc):
//   • P1001 "Can't reach database server at db.prisma.io:5432" (/, /login)
//   • P2024 "Timed out fetching a new connection from the pool"
//     (connection_limit 2) (/, /api/soc/auth, /api/soc/interview/room)
//   • P2028 "Transaction already closed: … 484768 ms passed" — a loser's
//     ensure transaction BLOCKED on pg_advisory_xact_lock behind a
//     wedged winner, holding one of the 2 pooled connections for 8+
//     minutes until the lambda died at 300s.
//   • The P2021 fallout (ShiftSnapshot/ScanRun "table does not exist",
//     count=71 over 2.5 days): a transiently-failed ensure left the
//     instance schema-less for its WHOLE LIFETIME (schemaReady was a
//     one-shot settled promise, and the guard re-ran its full lock
//     transaction on every cold start even when provisioned).
//
// These tests make the v224.1 contract structural:
//   1. isTransientDbError classifies exactly the observed classes.
//   2. FAST PATH — a provisioned database is confirmed with ONE cheap
//      COUNT query; the lock transaction never runs again.
//   3. TRY-LOCK — a lock loser exits instantly ('busy') and never
//      blocks; it waits briefly, rechecks, and credits the winner.
//   4. TRANSIENT RETRY — P1001/P2024-style failures back off and retry;
//      the instance heals instead of staying broken.
//   5. PERMANENT errors fail fast without burning retries.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  createdTables,
  ensureSchema,
  isTransientDbError,
  migrationFiles,
  recordedMigrationCount,
} from '../src/lib/db-ensure'

/** Shape mirrors the structural client slice db-ensure talks to. */
type Tx = {
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>
  $queryRawUnsafe(query: string, ...values: unknown[]): Promise<unknown>
}
type Client = {
  $transaction(fn: (tx: Tx) => Promise<void>, options?: unknown): Promise<unknown>
  $queryRawUnsafe(query: string, ...values: unknown[]): Promise<unknown>
}

interface MockCfg {
  /** Fast-path COUNT result by call index (default: [{n: 0}] unless thrown). */
  count?: (call: number) => Array<{ n?: number; migration_name?: string }> | { __throw: unknown }
  /** pg_try_advisory_xact_lock result by transaction attempt (default 't'). */
  lock?: (txAttempt: number) => string
  /** Extra error to raise inside $transaction by attempt (undefined = none). */
  txFail?: (txAttempt: number) => unknown
}

/** Stateful mock: records every statement, tracks applied migrations. */
class MockClient implements Client {
  txCalls = 0
  countCalls = 0
  executed: string[] = []
  appliedNames = new Set<string>()
  constructor(private cfg: MockCfg = {}) {}

  private tx(): Tx {
    return {
      $executeRawUnsafe: async (query: string, ...values: unknown[]) => {
        this.executed.push(query)
        // a real database records the migration row the INSERT writes
        if (query.includes('INSERT INTO "_prisma_migrations"')) {
          this.appliedNames.add(String(values[2]))
        }
        return 1
      },
      $queryRawUnsafe: async (query: string, ...values: unknown[]) => {
        if (query.includes('pg_try_advisory_xact_lock')) {
          return [{ lock: this.cfg.lock?.(this.txCalls) ?? 't' }]
        }
        if (query.includes('SELECT 1 FROM "_prisma_migrations"')) {
          return this.appliedNames.has(String(values[0])) ? [1] : []
        }
        return []
      },
    }
  }

  async $transaction(fn: (tx: Tx) => Promise<void>): Promise<unknown> {
    this.txCalls++
    const fail = this.cfg.txFail?.(this.txCalls)
    if (fail) throw fail
    return fn(this.tx())
  }

  async $queryRawUnsafe(query: string): Promise<unknown> {
    // v232 sentinel check: this mock database has every table the
    // committed migrations create (recorded-but-missing is pinned
    // in tests/db-ensure-guestlink-v232.test.ts)
    if (query.includes('pg_tables')) {
      const tables = [...new Set(migrationFiles().flatMap((f) => createdTables(f.sql)))]
      return tables.map((tablename) => ({ tablename }))
    }
    if (query.includes('SELECT "migration_name"') && this.appliedNames.size) {
      return [...this.appliedNames].map((migration_name) => ({ migration_name }))
    }
    if (query.includes('COUNT(*)') || query.includes('SELECT "migration_name"')) {
      this.countCalls++
      const r = this.cfg.count?.(this.countCalls) ?? [{ n: 0 }]
      if (r && typeof r === 'object' && '__throw' in (r as Record<string, unknown>)) {
        throw (r as { __throw: unknown }).__throw
      }
      if (query.includes('SELECT "migration_name"')) {
        const arr = r as Array<{ n?: number; migration_name?: string }>
        if (arr.length && 'migration_name' in arr[0]!) return arr
        const count = Number(arr[0]?.n ?? 0)
        return migrationFiles().slice(0, count).map((f) => ({ migration_name: f.name }))
      }
      return r
    }
    return []
  }

  /** Simulate a successful full apply (for post-busy rechecks). */
  markAllApplied() {
    for (const f of migrationFiles()) this.appliedNames.add(f.name)
  }
}

// fast timers for the retry paths
const FAST = { backoffs: [1, 1, 1], busyWaitMs: 1 }

// ---------- 1. the transient classifier ----------
describe('v224.1 isTransientDbError: exactly the observed production classes', () => {
  test('cold-start pool/network codes are transient', () => {
    for (const code of ['P1001', 'P1004', 'P2024', 'P2028', 'P2037']) {
      expect(isTransientDbError({ code, message: 'x' })).toBe(true)
    }
  })
  test('the live message classes are transient even without a code', () => {
    expect(isTransientDbError({ message: "PrismaClientInitializationError: Can't reach database server at `db.prisma.io:5432`" })).toBe(true)
    expect(isTransientDbError({ message: 'Timed out fetching a new connection from the connection pool' })).toBe(true)
    expect(isTransientDbError({ message: 'FATAL: too many connections for role "prisma_migration"' })).toBe(true)
    expect(isTransientDbError({ message: 'Connection terminated unexpectedly' })).toBe(true)
  })
  test('permanent errors are NOT transient (no retry)', () => {
    expect(isTransientDbError({ code: 'P2021', message: 'table does not exist' })).toBe(false)
    expect(isTransientDbError({ code: 'P2010', message: "Failed to deserialize column of type 'void'" })).toBe(false)
    expect(isTransientDbError({ code: 'P1002', message: 'x' })).toBe(false)
    expect(isTransientDbError(new TypeError('bad mock'))).toBe(false)
  })
})

// ---------- 2. fast path ----------
describe('v224.1 fast path: a provisioned database costs ONE query', () => {
  test('all migrations recorded → true, transaction never opened', async () => {
    const n = migrationFiles().length
    const c = new MockClient({ count: () => [{ n }] })
    const t0 = Date.now()
    const ok = await ensureSchema(c)
    expect(ok).toBe(true)
    expect(c.txCalls).toBe(0)
    expect(c.countCalls).toBe(1)
    expect(Date.now() - t0).toBeLessThan(1_000)
  })
  test('recordedMigrationCount: rows → number, any error → null', async () => {
    const okClient = new MockClient({ count: () => [{ n: 4 }] })
    expect(await recordedMigrationCount(okClient as unknown as Client)).toBe(4)
    const throwClient = new MockClient({ count: () => ({ __throw: Object.assign(new Error('P2021 table does not exist'), { code: 'P2021' }) }) })
    expect(await recordedMigrationCount(throwClient as unknown as Client)).toBe(null)
  })
  test('stale/extra rows matching count do NOT skip a missing committed migration name', async () => {
    const files = migrationFiles()
    const stale = [...files.slice(0, -1).map((f) => ({ migration_name: f.name })), { migration_name: '99_retired_old_row' }]
    const c = new MockClient({ count: () => stale })
    const ok = await ensureSchema(c, FAST)
    expect(ok).toBe(true)
    expect(c.txCalls).toBe(1)
  })
})

// ---------- 3. full provisioning path ----------
describe('v224.1 full path: fresh database gets every migration applied once', () => {
  test('missing table → try-lock wins → all migrations applied + recorded → true', async () => {
    const c = new MockClient({
      count: () => ({ __throw: Object.assign(new Error('P2021 table does not exist'), { code: 'P2021' }) }),
      lock: () => 't',
    })
    // record applied names when the INSERT runs
    const origTx = c.$transaction.bind(c)
    ;(c as unknown as { $transaction: unknown }).$transaction = async (fn: (tx: Tx) => Promise<void>) => {
      return origTx(async (tx) => {
        const origExec = tx.$executeRawUnsafe.bind(tx)
        tx.$executeRawUnsafe = async (query: string, ...values: unknown[]) => {
          if (query.includes('INSERT INTO "_prisma_migrations"')) {
            c.appliedNames.add(String(values[2]))
          }
          return origExec(query, ...values)
        }
        return fn(tx)
      })
    }
    const ok = await ensureSchema(c, FAST)
    expect(ok).toBe(true)
    expect(c.txCalls).toBe(1)
    // every committed migration got its INSERT row
    for (const f of migrationFiles()) {
      expect(c.appliedNames.has(f.name)).toBe(true)
    }
    // and the migrations-table DDL ran exactly once inside the tx
    expect(c.executed.filter((q) => q.includes('CREATE TABLE IF NOT EXISTS "_prisma_migrations"')).length).toBe(1)
  })
  test('real Postgres ::text cast returning "true" acquires the lock and applies migrations', async () => {
    const c = new MockClient({
      count: () => ({ __throw: Object.assign(new Error('P2021 table does not exist'), { code: 'P2021' }) }),
      lock: () => 'true',
    })
    const ok = await ensureSchema(c, FAST)
    expect(ok).toBe(true)
    expect(c.txCalls).toBe(1)
    expect(c.executed.filter((q) => q.includes('CREATE TABLE IF NOT EXISTS "_prisma_migrations"')).length).toBe(1)
  })
})

// ---------- 4. busy loser never blocks ----------
describe('v224.1 try-lock: a loser exits instantly and credits the winner', () => {
  test('lock busy → brief wait → winner finished → true (no second apply attempt)', async () => {
    const c = new MockClient({
      count: (call) => {
        if (call === 1) {
          // fast path: table missing → full provisioning path
          return { __throw: Object.assign(new Error('P2021'), { code: 'P2021' }) }
        }
        // after the busy wait the WINNER finished provisioning
        return [{ n: migrationFiles().length }]
      },
      // our instance loses the try-lock on its only tx attempt
      lock: (txAttempt) => (txAttempt === 1 ? 'f' : 't'),
    })
    const ok = await ensureSchema(c, FAST)
    expect(ok).toBe(true)
    // the loser NEVER re-ran the provisioning transaction: one tx call, two
    // cheap COUNT queries, zero blocking
    expect(c.txCalls).toBe(1)
    expect(c.countCalls).toBe(2)
  })
})

// ---------- 5. transient retry heals the instance ----------
describe('v224.1 transient retry: P1001/P2024-style cold-start blips heal', () => {
  test('two pool-timeout failures then success → true after retries', async () => {
    const c = new MockClient({
      count: () => ({ __throw: Object.assign(new Error('P2021 table missing'), { code: 'P2021' }) }),
      txFail: (attempt) =>
        attempt <= 2
          ? Object.assign(new Error("PrismaClientInitializationError: Can't reach database server at `db.prisma.io:5432`"), { code: 'P1001' })
          : undefined,
    })
    // record applied names on INSERT like the full-path test
    const origTx = c.$transaction.bind(c)
    ;(c as unknown as { $transaction: unknown }).$transaction = async (fn: (tx: Tx) => Promise<void>) => {
      return origTx(async (tx) => {
        const origExec = tx.$executeRawUnsafe.bind(tx)
        tx.$executeRawUnsafe = async (query: string, ...values: unknown[]) => {
          if (query.includes('INSERT INTO "_prisma_migrations"')) c.appliedNames.add(String(values[2]))
          return origExec(query, ...values)
        }
        return fn(tx)
      })
    }
    const ok = await ensureSchema(c, FAST)
    expect(ok).toBe(true)
    expect(c.txCalls).toBe(3) // fail, fail, heal
  })
  test('all-transient failures → false after the bounded budget (never hangs)', async () => {
    const c = new MockClient({
      count: () => ({ __throw: Object.assign(new Error('P2021'), { code: 'P2021' }) }),
      txFail: () =>
        Object.assign(new Error('Timed out fetching a new connection from the connection pool'), { code: 'P2024' }),
    })
    const ok = await ensureSchema(c, { backoffs: [1, 1], busyWaitMs: 1 })
    expect(ok).toBe(false)
    expect(c.txCalls).toBe(3) // 1 + 2 retries, then honest give-up
  })
})

// ---------- 6. permanent errors fail fast ----------
describe('v224.1 permanent errors: no retry storm', () => {
  test('P2010-style deserialize bug → false after exactly ONE attempt', async () => {
    const c = new MockClient({
      count: () => ({ __throw: Object.assign(new Error('P2021'), { code: 'P2021' }) }),
      txFail: () => Object.assign(new Error("Failed to deserialize column of type 'void'"), { code: 'P2010' }),
    })
    const ok = await ensureSchema(c, FAST)
    expect(ok).toBe(false)
    expect(c.txCalls).toBe(1)
  })
})

// ---------- 7. the migrations-table DDL pins the full column set ----------
// The mock suite never parses the DDL string, so a dropped column would sail
// through every behavioural test and only explode on a real Postgres (the
// per-migration SELECT references "migration_name" — verified 2026-12-24:
// a rewrite of this file silently dropped the migration_name line and 2343
// tests stayed green). This source-level pin closes that class.
describe('v224.1 the DDL declares the full _prisma_migrations column set', () => {
  test('MIGRATIONS_TABLE_DDL carries all six columns incl. migration_name', () => {
    const guardSrc = readFileSync(join(import.meta.dir, '..', 'src', 'lib', 'db-ensure.ts'), 'utf8')
    const ddl = guardSrc.match(/const MIGRATIONS_TABLE_DDL = `([^`]+)`/)?.[1] ?? ''
    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS "_prisma_migrations"')
    for (const col of [
      '"id" VARCHAR(36) PRIMARY KEY NOT NULL',
      '"checksum" VARCHAR(64) NOT NULL',
      '"finished_at" TIMESTAMPTZ',
      '"migration_name" VARCHAR(255) NOT NULL',
      '"logs" TEXT',
      '"applied_steps_count" INTEGER NOT NULL DEFAULT 0',
    ]) {
      expect(ddl).toContain(col)
    }
  })
  test('every column the guard QUERIES exists in the DDL (SELECT/INSERT reference check)', () => {
    const guardSrc = readFileSync(join(import.meta.dir, '..', 'src', 'lib', 'db-ensure.ts'), 'utf8')
    const ddl = guardSrc.match(/const MIGRATIONS_TABLE_DDL = `([^`]+)`/)?.[1] ?? ''
    // the two statements that address _prisma_migrations by column must
    // reference only columns the DDL creates
    const referenced = [
      ...guardSrc.matchAll(/FROM "_prisma_migrations" WHERE "([a-z_]+)"/g),
      ...guardSrc.matchAll(/INSERT INTO "_prisma_migrations" \(([^)]+)\)/g),
    ]
    expect(referenced.length).toBeGreaterThan(0)
    for (const m of referenced) {
      for (const col of (m[1] ?? '')
        .split(',')
        .map((s) => s.trim().split(' ')[0].replace(/"/g, ''))
        .filter(Boolean)) {
        expect(ddl).toContain(`"${col}"`)
      }
    }
  })
})
