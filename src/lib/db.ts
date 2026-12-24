import { PrismaClient as PostgresClient } from '@prisma/client'
import { PrismaClient as SqliteClient } from '../../prisma/generated/sqlite'
import { copyFileSync, existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ensureSchema } from './db-ensure'

// ────────────────────────────────────────────────────────────────
// U1 (v211.2): dual-provider data layer.
//
// Production runs PostgreSQL (prisma/schema.prisma + the postgres://
// DATABASE_URL set on the deployment); local dev and the test suite
// run the bundled SQLite seed. Prisma fixes the engine per generated
// client, so BOTH clients are generated at build time
// (scripts/ensure-seed.mjs):
//
//   • @prisma/client                      → PostgreSQL engine
//   • prisma/generated/sqlite             → SQLite engine
//     (from prisma/schema.sqlite.prisma, the model-identical mirror)
//
// The URL protocol picks the client at import time. A wrong
// protocol is a configuration error and THROWS — before v211.2 the
// sqlite client silently rejected the production postgres:// URL on
// every call (400+ runtime errors/hour, all persistence lost).
// ────────────────────────────────────────────────────────────────

/** Pure helper (unit-tested): which client kind a DATABASE_URL selects.
 *  Exported for tests; the runtime path below is the only caller. */
export function dbKindFor(url: string | undefined): 'sqlite' | 'postgres' {
  if (!url) return 'sqlite' // serverless fallback flow (seed file below)
  if (url.startsWith('file:')) return 'sqlite'
  if (/^postgres(ql)?:\/\//.test(url)) return 'postgres'
  throw new Error(
    `[db] unsupported DATABASE_URL protocol: "${url.split(':')[0]}:" — expected "file:" (SQLite dev/test) or "postgres://" / "postgresql://" (production). Fix the env var by name (DATABASE_URL).`,
  )
}

// ────────────────────────────────────────────────────────────────
// Serverless seed fallback (v71 design, restored in v203.2).
//
// Why: on serverless hosts (Vercel was the original 2026-12-14 case)
// there is no committed .env, the filesystem is read-only except the
// OS temp dir, and every cold start needs a writable SQLite file.
// next.config.ts ships `db/custom.db` inside every /api/* function
// bundle via outputFileTracingIncludes; at first import we copy that
// bundled seed to the OS temp dir and point DATABASE_URL at the copy.
// Without this, Prisma dies with "Unable to open the database file"
// on the first query.
//
// Contract:
//   • if the operator set DATABASE_URL we NEVER touch it (self-hosted
//     runs, docker-compose, the ZCode stage — all unaffected);
//   • if the seed is missing too, we leave DATABASE_URL unset and let
//     Prisma surface its own error (misconfigured host).
// ────────────────────────────────────────────────────────────────
if (!process.env.DATABASE_URL) {
  for (const seed of [join(process.cwd(), 'db', 'custom.db')]) {
    // turbopackIgnore: the seed path is fully static (cwd + fixed name) but
    // Turbopack's conservative analysis traces the WHOLE project into every
    // /api bundle because of this probe. The file itself is already shipped
    // explicitly via next.config.ts outputFileTracingIncludes ("/api/**/*"
    // -> ./db/custom.db), so whole-project tracing here only bloats bundles.
    if (existsSync(/* turbopackIgnore: true */ seed)) {
      try {
        const dir = mkdtempSync(join(tmpdir(), 'btd-db-'))
        const live = join(dir, 'custom.db')
        copyFileSync(seed, live)
        // SQLite file: URLs need forward slashes on every platform.
        process.env.DATABASE_URL = 'file:' + live.split('\\').join('/')
        console.log('[db] serverless fallback: seed copied to', live)
      } catch (err) {
        console.error('[db] serverless fallback failed:', err)
      }
      break
    }
  }
}

const kind = dbKindFor(process.env.DATABASE_URL)

// ────────────────────────────────────────────────────────────────
// v211.2.1 serverless connection cap: Prisma's default pool is
// num_cpus*2+1 (~5 on a serverless instance) — a handful of
// concurrent instances exhausted the Hobby-plan Postgres connection
// limit in production (verified live 2026-12-21: P2037 "too many
// connections for role prisma_migration" on /api/soc/state and
// /api/soc/stream). connection_limit=2 per instance is Prisma's own
// serverless guidance; an operator-pinned connection_limit= is never
// overridden. The store's Promise.all hydration queues briefly on
// the smaller pool (pool_timeout stays at the 10s default) — that is
// the correct trade on a connection-capped plan.
// ────────────────────────────────────────────────────────────────
if (kind === 'postgres' && process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('connection_limit=')) {
  process.env.DATABASE_URL += (process.env.DATABASE_URL.includes('?') ? '&' : '?') + 'connection_limit=2'
}

const globalForPrisma = globalThis as unknown as {
  prisma: PostgresClient | undefined
}

// ────────────────────────────────────────────────────────────────
// v224.1 runtime schema guard + SELF-HEALING GATE: on production
// (postgres) the first model operation triggers ensureSchema(), which
// provisions any committed migration the database is missing — see
// db-ensure.ts for why the build-time migrate deploy alone was not
// enough. The gate differs from the old one-shot promise in the ways
// the 2026-12-24 runtime console proved necessary:
//   • CONFIRMED READY → a boolean check, zero overhead, no re-runs;
//   • FAILED TRANSIENTLY (P1001/P2024 cold-start blips on a pool
//     pinned to connection_limit=2) → re-arms on a later operation
//     after a >=5s throttle, so the instance heals itself instead of
//     staying schema-less for its whole life (the v223 failure mode:
//     a transient ensure miss left P2021 firing for hours);
//   • CONCURRENT OPERATIONS await the single in-flight attempt.
// The guard still NEVER rejects — a failed gate lets the query run and
// surface the real error, exactly as before. sqlite (dev/test) never
// enters this path (the seed is schema-complete by construction).
// Raw queries are NOT intercepted — nothing in src/ uses them.
// ────────────────────────────────────────────────────────────────
const baseClient: PostgresClient =
  kind === 'postgres'
    ? new PostgresClient({
      // v211: query logging is a dev affordance — in production it logged
      // EVERY query to stdout on every request (runtime-log noise + real
      // serialization CPU on the hottest routes). Errors still log in prod.
      log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
    })
    : (new SqliteClient({
      log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
    }) as unknown as PostgresClient)

// v224.1 SELF-HEALING GATE — see the block comment above. sqlite starts
// confirmed (the seed is schema-complete); postgres confirms via the
// guard. v232: throttle is 5s (a 60s throttle left a warm instance
// serving P2021 for a minute after a busy/gave-up ensure — guest
// redeem, 2026-12-24), concurrent operations AWAIT the in-flight
// attempt instead of racing ahead to a missing table, and the wait
// budget is 10s: it is only ever spent when the schema is genuinely
// unprovisioned, where proceeding anyway is a guaranteed P2021.
// A confirmed schema costs one boolean check, as before.
const ENSURE_RETRY_THROTTLE_MS = 5_000
const ENSURE_BUDGET_MS = 10_000
let schemaConfirmed = kind !== 'postgres'
let ensureInflight: Promise<boolean> | null = null
let ensureLastStart = 0

async function schemaGate(): Promise<void> {
  if (schemaConfirmed) return
  if (ensureInflight) {
    // Await the single in-flight attempt (capped): racing ahead is
    // how concurrent cold-start operations hit the not-yet-created
    // table (P2021) while provisioning was still running.
    const ok = await Promise.race([
      ensureInflight,
      new Promise<false>((r) => setTimeout(() => r(false), ENSURE_BUDGET_MS)),
    ]).catch(() => false)
    if (ok) schemaConfirmed = true
    return
  }
  if (Date.now() - ensureLastStart < ENSURE_RETRY_THROTTLE_MS) return
  ensureLastStart = Date.now()
  const attempt = ensureSchema(baseClient, { budgetMs: ENSURE_BUDGET_MS })
  ensureInflight = attempt
  attempt
    .then((ok) => { if (ok) schemaConfirmed = true })
    .catch(() => {})
    .finally(() => {
      if (ensureInflight === attempt) ensureInflight = null
    })
  try {
    // Cap how long any single operation waits on provisioning; the
    // attempt continues in background and confirms schema when done.
    const ok = await Promise.race([
      attempt,
      new Promise<false>((r) => setTimeout(() => r(false), ENSURE_BUDGET_MS)),
    ])
    if (ok) schemaConfirmed = true
  } catch {
    // never happens (ensureSchema never rejects) — belt and braces.
  }
}

// The extended client's model surface is type-identical for every
// call site (db.<model>.<op>()); the extension only inserts the
// self-healing schema await in front of each operation.
const guardedClient: PostgresClient = baseClient.$extends({
  query: {
    $allModels: {
      async $allOperations({ query, args }) {
        await schemaGate()
        return query(args)
      },
    },
  },
}) as unknown as PostgresClient

// The two generated clients share one model surface (the mirror schema
// is pinned model-identical by tests/db-dual-provider-u1.test.ts), so the
// sqlite instance is typed as the postgres client — callers keep the
// exact same types they always had, and a drifting schema fails tests
// long before it type-fails here. One client per process, cached on
// globalThis: a warm invocation reusing the client/connection beats
// re-instantiating PrismaClient per module import per cold boot.
export const db: PostgresClient = globalForPrisma.prisma ?? guardedClient

globalForPrisma.prisma = db
