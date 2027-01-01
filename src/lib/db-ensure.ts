// ============================================================
// U1 hardening (v211.2.1) — the RUNTIME schema guard.
// v224.1 hardening: fast path + try-lock + transient retry.
// v232 hardening: busy losers poll until the budget deadline (never
// give up after 2 backoffs while a winner is still provisioning —
// that surfaced P2021 on guest redeem, 2026-12-24), the fast path
// verifies sentinel tables actually exist (a recorded migration
// whose tables are missing is repaired with additive-only DDL),
// and the provisioning transaction carries lock/statement timeouts
// so a lock-blocked ALTER cannot hold the advisory lock hostage.
//
// Why this exists: the v211.2 root fix provisions the production
// Postgres at BUILD time (scripts/ensure-seed.mjs runs `prisma
// migrate deploy`), but that step only runs when DATABASE_URL is
// available in the build environment — on the 2026-12-21 production
// deploy chain the env var was NOT reachable at build time (builds
// went READY with the step skipped), so the runtime connected to a
// schema-less database and every persistence call died with
// P2021 "table does not exist" (verified in the Vercel runtime
// error console, 16:04–16:30 UTC).
//
// v224.1 — the cold-start failure chain seen live since v223
// (runtime console 2026-12-24, deployment dpl_5qoDBGXc):
//   • P1001 "Can't reach database server at db.prisma.io:5432" on /
//     and /login, P2024 "Timed out fetching a new connection" on /,
//     /api/soc/auth, /api/soc/interview/room — transient cold-start
//     network/pool misses (pool is pinned to connection_limit=2 on
//     the connection-capped plan; several instances cold-starting at
//     once briefly saturate it).
//   • The guard ran ONE blocking advisory-lock transaction per cold
//     start even on a fully provisioned database, so every instance
//     paid the lock+tx cost, and a transient miss left that instance
//     schema-less FOR ITS WHOLE LIFETIME (schemaReady was a single
//     settled promise; the P2021 ShiftSnapshot/ScanRun errors kept
//     firing for hours afterwards — count=71).
//   • P2028 evidence ("484768 ms passed since the start of the
//     transaction") — a loser's ensure transaction BLOCKED on
//     pg_advisory_xact_lock behind a wedged winner connection for
//     8+ minutes, holding a pooled connection (limit 2) and freezing
//     the route until the lambda died at 300s.
//
// The v224.1 contract, each item aimed at one observed failure:
//   • FAST PATH — one cheap COUNT(*) on _prisma_migrations outside
//     any transaction: a provisioned database returns immediately
//     (no lock, no tx, no pool pressure). Post-first-boot cold
//     starts never touch the lock at all.
//   • TRY-LOCK — pg_try_advisory_xact_lock instead of the blocking
//     variant: a loser exits the transaction instantly ('busy'),
//     rechecks after a short wait, and never holds a pooled
//     connection hostage behind a wedged peer (kills P2028/300s).
//   • TRANSIENT RETRY — P1001/P1004/P2024/P2028/P2037 (and the
//     equivalent message classes) are retried with backoff inside
//     the guard; a cold-start blip no longer permanently bricks the
//     instance. Permanent errors still give up immediately.
//   • SELF-HEALING GATE — ensureSchema now reports success/failure
//     (boolean, still never throws); db.ts re-arms a failed gate on
//     later operations with a >=5s throttle, so a warm instance
//     recovers without waiting for the next cold start.
//
// Failure contract (unchanged): the guard NEVER rejects — on any
// error it logs loudly and resolves (false), so the app degrades
// exactly as before (the first model query surfaces P2021 in the
// runtime console) instead of bricking the route. sqlite (dev/test)
// never enters this path.
// ============================================================
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Structural slice of the RAW (un-extended) client the guard needs. */
type TxLike = {
  $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>
  $queryRawUnsafe(query: string, ...values: unknown[]): Promise<unknown>
}
type ClientLike = {
  $transaction(fn: (tx: TxLike) => Promise<void>, options?: { timeout?: number; maxWait?: number }): Promise<unknown>
  $queryRawUnsafe(query: string, ...values: unknown[]): Promise<unknown>
}

/** Arbitrary cross-process lock id (never reuse for anything else). */
const ADVISORY_LOCK_ID = 380039481

/** Postgres errors that mean "this object already exists" — the guard's
 *  idempotency contract (concurrent cold starts + re-runs after partial
 *  provisioning both land here). */
const TOLERATED_CODES = new Set(['42P07', '42710', '42701'])

/** Prisma error codes that mean "the database was briefly unreachable
 *  or the tiny serverless pool was busy" — the retry classes. Every
 *  one was observed in the production runtime console. */
const TRANSIENT_CODES = new Set(['P1001', 'P1004', 'P2024', 'P2028', 'P2037'])

/** Message-level fallbacks: transient engine errors that arrive without
 *  a Prisma error code (network stack classes seen in the same logs). */
const TRANSIENT_MESSAGE_RE =
  /Can't reach database server|Timed out fetching a new connection|too many connections|Connection terminated|Connection closed|ECONNRESET|ETIMEDOUT|socket hang up|Connection ended unexpectedly|lock timeout|deadlock detected|canceling statement due to lock timeout/i

/** Postgres SQLSTATEs (surfaced via Prisma meta.code) that mean
 *  "retry shortly": lock_not_available, deadlock_detected,
 *  query_canceled (statement_timeout). */
const TRANSIENT_PG_CODES = new Set(['55P03', '40P01', '57014'])

/** True when the error is a cold-start blip worth retrying, false when
 *  it is permanent (bad DDL, auth, config). Exported for unit tests. */
export function prismaErrorCode(e: unknown): string {
  const err = e as { code?: string; meta?: { code?: string } }
  return err?.meta?.code ?? err?.code ?? 'unknown'
}
export function isTransientDbError(e: unknown): boolean {
  const err = e as { code?: string; message?: string }
  if (err?.code && TRANSIENT_CODES.has(err.code)) return true
  if (TRANSIENT_PG_CODES.has(prismaErrorCode(e))) return true
  return !!(err?.message && TRANSIENT_MESSAGE_RE.test(err.message))
}
/** Make DDL idempotent so a partially-applied migration can finish and
 *  be recorded instead of failing forever on already-exists. */
export function idempotentStatement(stmt: string): string {
  return stmt
    .replace(/CREATE TABLE (?!IF NOT EXISTS)/i, 'CREATE TABLE IF NOT EXISTS ')
    .replace(/CREATE UNIQUE INDEX (?!IF NOT EXISTS)/i, 'CREATE UNIQUE INDEX IF NOT EXISTS ')
    .replace(/CREATE INDEX (?!IF NOT EXISTS)/i, 'CREATE INDEX IF NOT EXISTS ')
    .replace(/(ALTER TABLE\s+"[^"]+"\s+ADD COLUMN\s+)(?!IF NOT EXISTS)/gi, '$1IF NOT EXISTS ')
}

/** True when a statement is purely additive DDL that is safe to
 *  re-run against a live database (idempotentStatement makes each
 *  one IF NOT EXISTS). Anything else — DELETE/UPDATE/DROP/data
 *  backfills — is NEVER replayed by the repair path. */
export function isAdditiveStatement(stmt: string): boolean {
  const sql = stmt.replace(/^(?:\s*--[^\n]*\n)+/, '').trim()
  return (
    /^CREATE TABLE (IF NOT EXISTS )?"[^"]+"/i.test(sql) ||
    /^CREATE (UNIQUE )?INDEX (IF NOT EXISTS )?"[^"]+"/i.test(sql) ||
    /^ALTER TABLE "[^"]+" ADD COLUMN (IF NOT EXISTS )?"[^"]+"/i.test(sql)
  )
}

/** Table names a migration creates (its sentinel tables). */
export function createdTables(sql: string): string[] {
  const out: string[] = []
  for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"([^"]+)"/gi)) out.push(m[1]!)
  return out
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** One committed migration, read from the repo's prisma/migrations. */
export interface MigrationFile {
  name: string
  sql: string
}

/** Read every committed migration in lexicographic (= application) order.
 *  The prisma/migrations directory is shipped inside every /api/* function
 *  bundle by next.config.ts outputFileTracingIncludes. */
export function migrationFiles(migrationsDir = join(process.cwd(), 'prisma', 'migrations')): MigrationFile[] {
  if (!existsSync(migrationsDir)) return []
  const out: MigrationFile[] = []
  for (const entry of readdirSync(migrationsDir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (!entry.isDirectory()) continue // migration_lock.toml etc.
    const sqlPath = join(migrationsDir, entry.name, 'migration.sql')
    if (!existsSync(sqlPath)) continue
    out.push({ name: entry.name, sql: readFileSync(sqlPath, 'utf8') })
  }
  return out
}

/** Split a migration into single statements (the file interleaves `--`
 *  comment lines and statements, each statement ending with `;\n`).
 *  Leading comments stay attached to their statement — postgres accepts
 *  them in the simple-query protocol. No string literal in the committed
 *  migrations contains a `;` boundary; if one ever does, the migration
 *  must be hand-split into steps (documented prisma convention). */
export function splitStatements(sql: string): string[] {
  return sql
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

/** The checksum prisma migrate deploy records: sha256 hex of the file
 *  content. Computed from the same bytes the guard applies, so a later
 *  build-time migrate deploy accepts the row as authentic. */
export function checksumOf(sql: string): string {
  return createHash('sha256').update(sql, 'utf8').digest('hex')
}

/** A deterministic, uuid-shaped row id per migration name — concurrent
 *  cold starts produce the SAME id, so the `ON CONFLICT (id)` insert
 *  deduplicates them instead of leaving duplicate rows. */
export function deterministicId(migrationName: string): string {
  const h = createHash('md5').update(`blueteamdeck:${migrationName}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}

/** Prisma's own migrations-table shape (varchar(36) id, varchar(64)
 *  checksum, timestamptz, varchar(255) name, text logs, int steps) —
 *  created with IF NOT EXISTS so the guard is safe to re-enter. */
const MIGRATIONS_TABLE_DDL = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" VARCHAR(36) PRIMARY KEY NOT NULL,
    "checksum" VARCHAR(64) NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "migration_name" VARCHAR(255) NOT NULL,
    "logs" TEXT,
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
)`

/** How many committed migrations are recorded as applied.
 *  null = "cannot tell" (table missing on a fresh database, or a
 *  transient error) — callers fall through to the full path. */
export async function recordedMigrationCount(client: ClientLike): Promise<number | null> {
  try {
    const rows = (await client.$queryRawUnsafe(
      'SELECT COUNT(*)::int AS n FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL',
    )) as Array<{ n?: number }>
    const n = Number(rows?.[0]?.n)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

/** Exact set of applied migration names (prevents old/duplicate rows from
 *  fooling a count-only fast path). Returns null when unknown. */
export async function recordedMigrationNames(client: ClientLike): Promise<Set<string> | null> {
  try {
    const rows = (await client.$queryRawUnsafe(
      'SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL',
    )) as Array<{ migration_name?: string }>
    return new Set(rows.map((r) => String(r?.migration_name ?? '')).filter(Boolean))
  } catch {
    return null
  }
}

/** Which of the given tables are MISSING from the public schema.
 *  null = cannot tell (transient error) — callers treat that as
 *  "unknown", never as "present", when deciding the fast path. */
export async function missingTables(client: ClientLike, tables: string[]): Promise<string[] | null> {
  if (!tables.length) return []
  try {
    const rows = (await client.$queryRawUnsafe(
      `SELECT "tablename" FROM "pg_tables" WHERE "schemaname" = 'public'`,
    )) as Array<{ tablename?: string }>
    const present = new Set(rows.map((r) => String(r?.tablename ?? '')).filter(Boolean))
    return tables.filter((t) => !present.has(t))
  } catch {
    return null
  }
}

/** Columns the AiUsageDay ledger must have. A preview/branch build once
 *  provisioned this table with a different shape, so migration 9's
 *  CREATE TABLE IF NOT EXISTS was a no-op in production and every
 *  aiUsageDay.upsert died with column "calls" does not exist while the
 *  table-existence sentinel read "ready". Column presence is therefore
 *  part of readiness, and the 9z repair migration's additive ALTERs are
 *  replayed when any are missing. */
export const AI_USAGE_DAY_COLUMNS = ['id', 'userId', 'day', 'calls', 'tokens', 'updatedAt'] as const
export const AI_USAGE_DAY_REPAIR_MIGRATION = '9z_ai_usage_day_calls_repair'

/** Which required AiUsageDay columns are missing. [] when the table is
 *  absent (the table sentinel/repair path owns that case) or complete;
 *  null = cannot tell. */
export async function missingAiUsageDayColumns(client: ClientLike): Promise<string[] | null> {
  try {
    const rows = (await client.$queryRawUnsafe(
      `SELECT "column_name" FROM "information_schema"."columns" WHERE "table_schema" = 'public' AND "table_name" = 'AiUsageDay'`,
    )) as Array<{ column_name?: string }>
    if (!rows.length) return []
    const present = new Set(rows.map((r) => String(r?.column_name ?? '')).filter(Boolean))
    return AI_USAGE_DAY_COLUMNS.filter((c) => !present.has(c))
  } catch {
    return null
  }
}

// Non-secret diagnostic summary (outcome, counts, Prisma error code, migration folder name).
let lastEnsureDiag = 'unrun'
export function getLastEnsureDiag(): string {
  return lastEnsureDiag
}

/** Result vocabulary of one provisioning attempt. */
type EnsureAttempt = 'ready' | 'busy' | 'transient' | 'permanent'

/**
 * One provisioning attempt: the transactional apply path behind the
 * fast path. Try-locks; a loser exits instantly instead of blocking
 * behind the winner (P2028 class). Returns the attempt outcome.
 */
async function provisionOnce(
  client: ClientLike,
  files: MigrationFile[],
  repairNames: ReadonlySet<string> = new Set(),
): Promise<EnsureAttempt> {
  let currentFile = 'lock'
  try {
    let lockHeld = false
    await client.$transaction(
      async (tx) => {
        // NOTE the ::text cast — pg_try_advisory_xact_lock returns a
        // BOOLEAN-or-void column family and Prisma's raw-query
        // deserializer rejects void (verified live in production
        // 2026-12-21: "Failed to deserialize column of type 'void'",
        // P2010); casting makes the single-cell result a normal text
        // value we can read without deserializer trouble.
        const got = (await tx.$queryRawUnsafe(
          `SELECT pg_try_advisory_xact_lock(${ADVISORY_LOCK_ID})::text AS lock`,
        )) as Array<{ lock?: string }>
        const lv = String(got?.[0]?.lock ?? '').trim().toLowerCase()
        lockHeld = lv === 't' || lv === 'true'
        if (!lockHeld) return // another instance is provisioning — leave NOW
        // Bound every DDL wait: an ALTER TABLE queued behind live
        // AuthSession traffic must fail fast (55P03, transient) and
        // release the advisory lock for a retry, instead of holding
        // it while every other instance reports 'busy' and serves
        // P2021. Best-effort: a proxy rejecting SET LOCAL must not
        // block provisioning itself.
        await tx.$executeRawUnsafe(`SET LOCAL lock_timeout = '2500ms'`).catch(() => 0)
        await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '12000ms'`).catch(() => 0)
        currentFile = 'migrations_table'
        await tx.$executeRawUnsafe(MIGRATIONS_TABLE_DDL)
        for (const file of files) {
          currentFile = file.name
          const applied = (await tx.$queryRawUnsafe(
            'SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = $1 AND "finished_at" IS NOT NULL LIMIT 1',
            file.name,
          )) as unknown[]
          const repairing = applied.length > 0 && repairNames.has(file.name)
          if (applied.length && !repairing) continue
          // A row with finished_at NULL is a FAILED migration attempt
          // (e.g. build-time `prisma migrate deploy` P3018). It must not
          // count as applied: clear it so the fixed migration below can
          // apply and record a clean row.
          if (!repairing) {
            await tx.$executeRawUnsafe(
              'DELETE FROM "_prisma_migrations" WHERE "migration_name" = $1 AND "finished_at" IS NULL',
              file.name,
            )
          }
          // Repair of a recorded-but-missing migration replays ONLY
          // its additive DDL (CREATE TABLE/INDEX, ADD COLUMN — all
          // IF NOT EXISTS after idempotentStatement); data statements
          // such as 2_email_roles' DELETE are never replayed.
          const statements = splitStatements(file.sql).filter(
            (stmt) => !repairing || isAdditiveStatement(stmt),
          )
          let tolerated = 0
          for (const stmt of statements) {
            const sql = idempotentStatement(stmt).replace(/^(?:\s*--[^\n]*\n)+/, '').trim()
            if (!sql) continue
            let useSavepoint = true
            try {
              await tx.$executeRawUnsafe('SAVEPOINT btd_stmt')
            } catch {
              // Pooled Postgres proxies that disallow SAVEPOINT fall through to direct idempotent DDL.
              useSavepoint = false
            }
            try {
              await tx.$executeRawUnsafe(sql)
              if (useSavepoint) await tx.$executeRawUnsafe('RELEASE SAVEPOINT btd_stmt')
            } catch (e) {
              const code = prismaErrorCode(e)
              if (TOLERATED_CODES.has(code) || /already exists/i.test((e as Error)?.message ?? '')) {
                if (useSavepoint) {
                  await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT btd_stmt')
                  await tx.$executeRawUnsafe('RELEASE SAVEPOINT btd_stmt')
                }
                tolerated++
                continue
              }
              if (useSavepoint) await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT btd_stmt').catch(() => {})
              throw e
            }
          }
          if (repairing) {
            console.log(`[db-ensure] repaired recorded migration ${file.name}: additive DDL re-applied (sentinel table was missing)`)
            continue
          }
          await tx.$executeRawUnsafe(
            `INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "applied_steps_count")
             VALUES ($1, $2, now(), $3, $4)
             ON CONFLICT ("id") DO NOTHING`,
            deterministicId(file.name),
            checksumOf(file.sql),
            file.name,
            statements.length,
          )
          console.log(
            `[db-ensure] applied migration ${file.name}: ${statements.length} statements` +
              (tolerated ? `, ${tolerated} already present (idempotent re-run)` : '') +
              ' — schema is now provisioned for this database',
          )
        }
      },
      { timeout: 15_000, maxWait: 2_000 },
    )
    if (lockHeld) lastEnsureDiag = `ready:${files.length}`
    else lastEnsureDiag = `busy:${files.length}`
    return lockHeld ? 'ready' : 'busy'
  } catch (e) {
    const code = prismaErrorCode(e)
    if (isTransientDbError(e)) {
      lastEnsureDiag = `transient:${code}:${currentFile}`
      console.error(`[db-ensure] transient error code=${code} during schema ensure (will retry):`, (e as Error)?.message ?? e)
      return 'transient'
    }
    // NEVER throw: log loudly and give up — the next model query
    // surfaces the underlying problem (e.g. P2021) in the runtime
    // console, same behavior as before the guard.
    lastEnsureDiag = `permanent:${code}:${currentFile}`
    console.error(`[db-ensure] schema ensure failed code=${code} file=${currentFile} — persistence errors will follow until fixed:`, (e as Error)?.message ?? e)
    return 'permanent'
  }
}

export interface EnsureOptions {
  backoffs?: number[]
  busyWaitMs?: number
  /** Hard wall-clock budget; gate must never stall a request beyond it. */
  budgetMs?: number
}

/**
 * Provision the schema if (and only if) any committed migration is not
 * yet recorded in _prisma_migrations. FAST PATH first (no lock, no
 * transaction); the transactional path try-locks so concurrent cold
 * starts serialize without ever blocking; transient errors retry with
 * backoff. Resolves TRUE when the schema is confirmed ready, FALSE
 * when it gave up. Never throws — see the failure contract above.
 */
export async function ensureSchema(rawClient: unknown, opts: EnsureOptions = {}): Promise<boolean> {
  let files: MigrationFile[]
  try {
    files = migrationFiles()
  } catch (e) {
    lastEnsureDiag = 'read-err'
    console.error('[db-ensure] could not read the committed migrations (schema stays as-is):', e)
    return false
  }
  if (!files.length) {
    lastEnsureDiag = 'no-files'
    return true // nothing to provision — trivially ready
  }
  const client = rawClient as ClientLike
  const backoffs = opts.backoffs ?? [250, 750, 1_500]
  const busyWaitMs = opts.busyWaitMs ?? 500
  const deadline = Date.now() + (opts.budgetMs ?? 10_000)

  // Sentinel tables = every table any committed migration creates.
  // The fast path must verify they EXIST, not only that migration
  // names are recorded: a recorded-but-missing table (restore,
  // manual drop, a record written without its DDL) otherwise reads
  // as "ready" forever and every query on it dies with P2021.
  const sentinel = [...new Set(files.flatMap((f) => createdTables(f.sql)))]
  const repairNamesFor = (missing: string[] | null, missingCols: string[] | null = []): Set<string> => {
    const names = new Set(
      missing?.length
        ? files.filter((f) => createdTables(f.sql).some((t) => missing.includes(t))).map((f) => f.name)
        : [],
    )
    if (missingCols?.length) names.add(AI_USAGE_DAY_REPAIR_MIGRATION)
    return names
  }
  const confirmedReady = async (): Promise<boolean> => {
    const recorded = await recordedMigrationNames(client)
    if (recorded === null || !files.every((f) => recorded.has(f.name))) return false
    const missing = await missingTables(client, sentinel)
    if (missing === null || missing.length !== 0) return false
    const missingCols = await missingAiUsageDayColumns(client)
    return missingCols !== null && missingCols.length === 0
  }

  // ---- fast path: every migration recorded AND its tables present ----
  {
    const recorded = await recordedMigrationNames(client)
    if (recorded !== null && files.every((f) => recorded.has(f.name))) {
      const missing = await missingTables(client, sentinel)
      const missingCols = missing?.length === 0 ? await missingAiUsageDayColumns(client) : null
      if (missing !== null && missing.length === 0 && missingCols !== null && missingCols.length === 0) {
        lastEnsureDiag = `fast-path:${recorded.size}:${files.length}`
        console.log('[db-ensure] schema ready (postgres, fast path — all migrations recorded, sentinel tables present)')
        return true
      }
      if (missing?.length) {
        console.error(`[db-ensure] migrations recorded but sentinel tables missing (${missing.join(', ')}) — repairing with additive DDL`)
      }
      if (missingCols?.length) {
        console.error(`[db-ensure] AiUsageDay columns missing (${missingCols.join(', ')}) — repairing with additive DDL`)
      }
    }
  }

  // ---- full path: try-lock transaction + bounded retries ----
  // 'busy' is NOT a failure and must not exhaust the transient
  // backoff budget: another instance is provisioning right now, so
  // poll for its result until the wall-clock deadline. Giving up
  // after ~3s of busy (the v230 behaviour) is what surfaced P2021
  // to guest redeem while the winner was still working.
  let transientAttempts = 0
  for (;;) {
    if (Date.now() > deadline) {
      lastEnsureDiag = `budget:${files.length}`
      console.error('[db-ensure] budget exceeded — proceeding degraded, gate re-arms after throttle')
      return false
    }
    const missing = await missingTables(client, sentinel)
    const missingCols = await missingAiUsageDayColumns(client)
    const outcome = await provisionOnce(client, files, repairNamesFor(missing, missingCols))
    if (outcome === 'ready') {
      // Trust, but verify: a repair/apply that still leaves a
      // sentinel table missing must not confirm the gate.
      if (await confirmedReady()) {
        console.log('[db-ensure] schema ready (postgres)')
        return true
      }
      lastEnsureDiag = `unverified:${files.length}`
      console.error('[db-ensure] provisioning ran but sentinel tables are still missing — gate stays unconfirmed')
      return false
    }
    if (outcome === 'permanent') return false
    if (outcome === 'busy') {
      await sleep(Math.min(busyWaitMs, Math.max(0, deadline - Date.now())))
      if (await confirmedReady()) {
        lastEnsureDiag = `busy-done:${files.length}`
        console.log('[db-ensure] schema ready (postgres — the concurrent provisioner finished first)')
        return true
      }
      continue // keep polling until the deadline; busy never gives up early
    }
    // transient
    if (transientAttempts >= backoffs.length) {
      lastEnsureDiag = `gave-up:${lastEnsureDiag}`
      console.error(
        '[db-ensure] schema ensure gave up after transient failures — the gate re-arms on the next operation; persistence errors surface until then',
      )
      return false
    }
    await sleep(backoffs[transientAttempts++]!)
  }
}
