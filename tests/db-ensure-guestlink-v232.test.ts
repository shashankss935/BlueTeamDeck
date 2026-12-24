// ============================================================
// v232 — GuestLink P2021 / db-ensure 'busy' regression suite.
//
// Production evidence (2026-12-24, /api/soc/guest):
//   • P2021 "The table `public.GuestLink` does not exist" count=4,
//     14:49–14:51Z, and `ensure=busy:6` / `gave-up:busy:6` at 15:03Z.
//   • GuestLink model + migration 4_refresh_guest_feedback existed
//     with correct Postgres TIMESTAMP(3) DDL, and all 6 migrations
//     were present in the function bundle (busy:6) — the table was
//     missing because provisioning never completed on the instances
//     serving redeem: busy losers exhausted 2 backoffs in ~3s and
//     gave up, the schema gate did not await the in-flight attempt,
//     and a 60s throttle then skipped re-ensure while queries kept
//     hitting the missing table.
//
// Pinned here:
//   1. busy polls until the winner finishes (never exhausts the
//      transient backoff budget), bounded by the wall-clock budget.
//   2. recorded-but-missing sentinel table (GuestLink) is repaired
//      by replaying ONLY additive DDL — never DELETE/data statements.
//   3. lock-timeout / deadlock SQLSTATEs are transient (retryable).
//   4. migration 4 DDL shape: GuestLink/GuestEvent/FeedbackItem,
//      TIMESTAMP(3) (never DATETIME), IF NOT EXISTS idempotency.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  createdTables,
  ensureSchema,
  isAdditiveStatement,
  isTransientDbError,
  migrationFiles,
} from '../src/lib/db-ensure'

type Tx = {
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>
  $queryRawUnsafe(query: string, ...values: unknown[]): Promise<unknown>
}

/** Stateful mock database: recorded migrations + present tables. */
class MockDb {
  txCalls = 0
  executed: string[] = []
  recorded = new Set<string>()
  tables = new Set<string>()
  /** lock result per tx attempt (default: acquired) */
  lock: (attempt: number) => string = () => 'true'
  /** run when a busy attempt happens (simulate the winner) */
  onBusy: ((attempt: number) => void) | null = null

  markAllRecordedAndPresent() {
    for (const f of migrationFiles()) {
      this.recorded.add(f.name)
      for (const t of createdTables(f.sql)) this.tables.add(t)
    }
  }

  private tx(): Tx {
    return {
      $executeRawUnsafe: async (query: string, ...values: unknown[]) => {
        this.executed.push(query)
        if (query.includes('INSERT INTO "_prisma_migrations"')) {
          this.recorded.add(String(values[2]))
        }
        for (const t of createdTables(query)) this.tables.add(t)
        return 1
      },
      $queryRawUnsafe: async (query: string, ...values: unknown[]) => {
        if (query.includes('pg_try_advisory_xact_lock')) {
          const lock = this.lock(this.txCalls)
          if (lock !== 'true' && lock !== 't') this.onBusy?.(this.txCalls)
          return [{ lock }]
        }
        if (query.includes('SELECT 1 FROM "_prisma_migrations"')) {
          return this.recorded.has(String(values[0])) ? [1] : []
        }
        return []
      },
    }
  }

  async $transaction(fn: (tx: Tx) => Promise<void>): Promise<unknown> {
    this.txCalls++
    return fn(this.tx())
  }

  async $queryRawUnsafe(query: string): Promise<unknown> {
    if (query.includes('pg_tables')) {
      return [...this.tables].map((tablename) => ({ tablename }))
    }
    if (query.includes('SELECT "migration_name"')) {
      return [...this.recorded].map((migration_name) => ({ migration_name }))
    }
    return []
  }
}

const FAST = { backoffs: [1, 1], busyWaitMs: 1, budgetMs: 5_000 }

describe('v232 busy loser polls until the winner finishes', () => {
  test('busy x5 then winner done → true (backoff budget not exhausted by busy)', async () => {
    const db = new MockDb()
    db.lock = () => 'false'
    db.onBusy = (attempt) => {
      if (attempt >= 5) db.markAllRecordedAndPresent()
    }
    const ok = await ensureSchema(db, FAST)
    expect(ok).toBe(true)
    expect(db.txCalls).toBeGreaterThanOrEqual(5)
    // the loser never applied DDL itself
    expect(db.executed.filter((q) => q.includes('CREATE TABLE'))).toEqual([])
  })

  test('busy forever → false at the wall-clock budget, never hangs', async () => {
    const db = new MockDb()
    db.lock = () => 'false'
    const t0 = Date.now()
    const ok = await ensureSchema(db, { backoffs: [1], busyWaitMs: 5, budgetMs: 60 })
    expect(ok).toBe(false)
    expect(Date.now() - t0).toBeLessThan(2_000)
    expect(db.txCalls).toBeGreaterThan(2)
  })
})

describe('v232 recorded-but-missing GuestLink is repaired additively', () => {
  test('all recorded, GuestLink/GuestEvent/FeedbackItem missing → recreated, no DELETE replayed', async () => {
    const db = new MockDb()
    db.markAllRecordedAndPresent()
    db.tables.delete('GuestLink')
    db.tables.delete('GuestEvent')
    db.tables.delete('FeedbackItem')
    const ok = await ensureSchema(db, FAST)
    expect(ok).toBe(true)
    expect(db.tables.has('GuestLink')).toBe(true)
    expect(db.tables.has('GuestEvent')).toBe(true)
    expect(db.tables.has('FeedbackItem')).toBe(true)
    const ddl = db.executed.join('\n')
    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS "GuestLink"')
    // repair must never replay data statements from any migration
    expect(ddl).not.toMatch(/DELETE FROM "(?!_prisma_migrations)|UPDATE "|DROP TABLE/i)
    // provisioning tx is lock-bounded
    expect(ddl).toContain("SET LOCAL lock_timeout = '2500ms'")
  })

  test('fully provisioned → fast path, no transaction', async () => {
    const db = new MockDb()
    db.markAllRecordedAndPresent()
    const ok = await ensureSchema(db, FAST)
    expect(ok).toBe(true)
    expect(db.txCalls).toBe(0)
  })
})

describe('v232 lock contention is transient', () => {
  test('55P03 / 40P01 / lock-timeout message retry; P2021 does not', () => {
    expect(isTransientDbError({ code: 'P2010', meta: { code: '55P03' }, message: 'x' })).toBe(true)
    expect(isTransientDbError({ code: 'P2010', meta: { code: '40P01' }, message: 'x' })).toBe(true)
    expect(isTransientDbError({ message: 'canceling statement due to lock timeout' })).toBe(true)
    expect(isTransientDbError({ code: 'P2021', message: 'table does not exist' })).toBe(false)
  })
  test('additive classifier: DDL yes, data statements no', () => {
    expect(isAdditiveStatement('CREATE TABLE IF NOT EXISTS "GuestLink" ("id" TEXT)')).toBe(true)
    expect(isAdditiveStatement('ALTER TABLE "AuthSession" ADD COLUMN IF NOT EXISTS "isGuest" BOOLEAN')).toBe(true)
    expect(isAdditiveStatement('DELETE FROM "AuthSession"')).toBe(false)
    expect(isAdditiveStatement('DROP TABLE "GuestLink"')).toBe(false)
  })
})

describe('v232 migration 4 DDL shape (Postgres, idempotent)', () => {
  const sql = readFileSync(
    join(import.meta.dir, '..', 'prisma', 'migrations', '4_refresh_guest_feedback', 'migration.sql'),
    'utf8',
  )
  test('creates GuestLink/GuestEvent/FeedbackItem with TIMESTAMP(3), never DATETIME', () => {
    for (const t of ['GuestLink', 'GuestEvent', 'FeedbackItem']) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS "${t}"`)
    }
    expect(sql).toContain('"expiresAt" TIMESTAMP(3) NOT NULL')
    expect(sql).not.toMatch(/DATETIME/i)
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "GuestLink_tokenHash_key"')
  })
  test('schema.prisma GuestLink model matches the migration columns', () => {
    const schema = readFileSync(join(import.meta.dir, '..', 'prisma', 'schema.prisma'), 'utf8')
    const model = schema.match(/model GuestLink \{([^}]+)\}/)?.[1] ?? ''
    for (const col of ['id', 'label', 'tokenHash', 'createdBy', 'expiresAt', 'maxUses', 'usedCount', 'createdAt']) {
      expect(model).toContain(col)
      expect(sql).toContain(`"${col}"`)
    }
  })
})
