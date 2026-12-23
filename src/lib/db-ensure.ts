// ============================================================
// U1 hardening (v211.2.1) — the RUNTIME schema guard.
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
// This guard makes the data layer SELF-HEALING: on the first DB call
// after a cold start it checks _prisma_migrations and, inside ONE
// transaction pinned by a Postgres advisory lock, applies every
// committed migration in order — idempotently (42P07/42710
// already-exists errors are tolerated statement-by-statement) —
// then records each migration in _prisma_migrations with the TRUE
// sha256 checksum of its file, byte-compatible with `prisma migrate
// deploy` (a later build-time deploy that reaches the same database
// sees the migrations as applied and no-ops; it never re-runs DDL
// that the guard already applied).
//
// Failure contract: the guard NEVER rejects — on any error it logs
// loudly and resolves, so the app degrades exactly as before (the
// first model query surfaces P2021 in the runtime console) instead
// of bricking the route. sqlite (dev/test) never enters this path.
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
}

/** Arbitrary cross-process lock id (never reuse for anything else). */
const ADVISORY_LOCK_ID = 380039481

/** Postgres errors that mean "this object already exists" — the guard's
 *  idempotency contract (concurrent cold starts + re-runs after partial
 *  provisioning both land here). */
const TOLERATED_CODES = new Set(['42P07', '42710'])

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

/**
 * Provision the schema if (and only if) any committed migration is not
 * yet recorded in _prisma_migrations. Runs entirely inside ONE
 * transaction holding pg_advisory_xact_lock, so concurrent cold starts
 * serialize and the loser re-checks (and no-ops) after the winner
 * commits. Never throws — see the failure contract in the header.
 */
export async function ensureSchema(rawClient: unknown): Promise<void> {
  let files: MigrationFile[]
  try {
    files = migrationFiles()
  } catch (e) {
    console.error('[db-ensure] could not read the committed migrations (schema stays as-is):', e)
    return
  }
  if (!files.length) return
  const client = rawClient as ClientLike
  try {
    await client.$transaction(async (tx) => {
      // serialize concurrent provisioners; released automatically at commit.
      // NOTE the ::text cast — pg_advisory_xact_lock returns a VOID column and
      // Prisma's raw-query deserializer rejects void (verified live in
      // production 2026-12-21: "Failed to deserialize column of type 'void'"
      // P2010); casting makes the single-cell result a normal text value.
      await tx.$queryRawUnsafe(`SELECT pg_advisory_xact_lock(${ADVISORY_LOCK_ID})::text AS lock`)
      await tx.$executeRawUnsafe(MIGRATIONS_TABLE_DDL)
      for (const file of files) {
        const applied = (await tx.$queryRawUnsafe(
          'SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = $1 LIMIT 1',
          file.name,
        )) as unknown[]
        if (applied.length) continue
        const statements = splitStatements(file.sql)
        let tolerated = 0
        for (const stmt of statements) {
          try {
            await tx.$executeRawUnsafe(stmt)
          } catch (e) {
            const code = (e as { code?: string })?.code
            if (code && TOLERATED_CODES.has(code)) {
              tolerated++
              continue
            }
            throw e
          }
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
    }, { timeout: 30_000, maxWait: 5_000 })
    console.log('[db-ensure] schema ready (postgres)')
  } catch (e) {
    // NEVER reject: the app must not brick on a guard failure. The next
    // model query surfaces the underlying problem (e.g. P2021) in the
    // runtime console — same behavior as before the guard, loudly logged.
    console.error('[db-ensure] schema ensure failed — persistence errors will follow until fixed:', e)
  }
}
