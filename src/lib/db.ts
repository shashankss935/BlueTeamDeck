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
    if (existsSync(seed)) {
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
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
