import { PrismaClient as PostgresClient } from '@prisma/client'
import { PrismaClient as SqliteClient } from '../../prisma/generated/sqlite'
import { copyFileSync, existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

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

const globalForPrisma = globalThis as unknown as {
  prisma: PostgresClient | undefined
}

// The two generated clients share one model surface (the mirror schema
// is pinned model-identical by tests/db-dual-provider-u1.test.ts), so the
// sqlite instance is typed as the postgres client — callers keep the
// exact same types they always had, and a drifting schema fails tests
// long before it type-fails here.
export const db: PostgresClient =
  globalForPrisma.prisma ??
  (kind === 'postgres'
    ? new PostgresClient({
      // v211: query logging is a dev affordance — in production it logged
      // EVERY query to stdout on every request (runtime-log noise + real
      // serialization CPU on the hottest routes). Errors still log in prod.
      log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
    })
    : (new SqliteClient({
      log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
    }) as unknown as PostgresClient))

globalForPrisma.prisma = db
