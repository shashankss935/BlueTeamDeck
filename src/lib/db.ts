import { PrismaClient } from '@prisma/client'
import { copyFileSync, existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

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

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    // v211: query logging is a dev affordance — in production it logged
    // EVERY query to stdout on every request (runtime-log noise + real
    // serialization CPU on the hottest routes). Errors still log in prod.
    log: process.env.NODE_ENV === 'development' ? ['query'] : ['error'],
  })

// v211: cache on globalThis in production too. On serverless each
// isolate has its own globalThis (no cross-instance leakage), and a
// warm invocation reusing the client/connection beats re-instantiating
// PrismaClient per module import per cold boot.
globalForPrisma.prisma = db
