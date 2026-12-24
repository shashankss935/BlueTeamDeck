#!/usr/bin/env node
// ============================================================
// ensure-seed.mjs — build-time bootstrap BEFORE `next build`:
//
//   1. `prisma generate` for BOTH schemas. On a fresh remote
//      builder the overlay delivers the working tree only AFTER
//      npm install, so @prisma/client's own postinstall generate
//      ran without a schema and silently skipped. Without this
//      step the first `import { PrismaClient } from '@prisma/client'`
//      fails the build. Idempotent and cheap when the client is
//      current.
//
//      a. prisma/schema.prisma (PostgreSQL — production datasource)
//         → @prisma/client (the postgres engine client)
//      b. prisma/schema.sqlite.prisma (SQLite — dev/test mirror,
//         pinned model-identical by tests/db-dual-provider-u1.test.ts)
//         → prisma/generated/sqlite (used by src/lib/db.ts when
//         DATABASE_URL is unset or a file: URL)
//
//   2. Production PostgreSQL: `prisma migrate deploy` applies the
//      committed migrations under prisma/migrations to the
//      DATABASE_URL Postgres. A failed deploy FAILS local/self-hosted
//      builds; on Vercel it warns and continues (v227) because the
//      runtime db-ensure guard provisions/recovers the schema on first
//      request — a builder-side DB miss must not block shipping code.
//
//   3. Make db/custom.db exist for LOCAL + self-hosted runs (Vercel
//      builds SKIP this step — v214 cold-start diet: the lambdas run
//      Postgres, and Turbopack's whole-project output tracing pulled
//      the seed into EVERY /api function bundle as dead weight; with
//      no seed file on the builder the traced paths resolve to
//      nothing). The real seed (with the operator's training history)
//      is a binary that never leaves the sandbox, so a fresh clone
//      gets an EMPTY seed straight from the sqlite mirror schema:
//      `prisma db push` creates prisma/db/custom.db, then we copy it
//      to db/custom.db. The child prisma db push is pinned to the
//      sqlite schema with a file: URL override, so it never touches
//      the production Postgres.
//
// Serverless data contract (matches DEPLOY.md): user progress is
// temporary on the fallback path — every instance/recycle starts
// from the seed. With a real DATABASE_URL (Postgres) progress
// persists across restarts and instances.
//
// Locally (db/custom.db already present) step 3 is a no-op.
// ============================================================

import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))
const SEED = join(REPO, 'db', 'custom.db')
const SCHEMA_DB = join(REPO, 'prisma', 'db', 'custom.db')
const SCHEMA = join(REPO, 'prisma', 'schema.prisma')
const SCHEMA_SQLITE = join(REPO, 'prisma', 'schema.sqlite.prisma')
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

if (!existsSync(SCHEMA)) {
  console.error('[ensure-seed] FATAL: prisma/schema.prisma not found')
  process.exit(1)
}
if (!existsSync(SCHEMA_SQLITE)) {
  console.error('[ensure-seed] FATAL: prisma/schema.sqlite.prisma not found')
  process.exit(1)
}

// Which engine does the runtime DATABASE_URL select? (mirror of
// src/lib/db.ts dbKindFor — keep both in sync.)
function dbKindFor(url) {
  if (!url) return 'sqlite'
  if (url.startsWith('file:')) return 'sqlite'
  if (/^postgres(ql)?:\//.test(url)) return 'postgres'
  return null
}

const runtimeKind = dbKindFor(process.env.DATABASE_URL)
if (runtimeKind === null) {
  console.error(
    `[ensure-seed] FATAL: unsupported DATABASE_URL protocol "${String(process.env.DATABASE_URL).split(':')[0]}:" — expected file: (SQLite) or postgres:// (production). Fix the env var by name (DATABASE_URL).`,
  )
  process.exit(1)
}

// 1a. Generate the PostgreSQL client (idempotent).
console.log('[ensure-seed] generating Prisma client (PostgreSQL — prisma/schema.prisma)')
execFileSync(npx, ['prisma', 'generate', '--schema', 'prisma/schema.prisma'], {
  cwd: REPO,
  stdio: 'inherit',
})

// 1b. Generate the SQLite mirror client (idempotent).
console.log('[ensure-seed] generating Prisma client (SQLite mirror — prisma/schema.sqlite.prisma → prisma/generated/sqlite)')
execFileSync(npx, ['prisma', 'generate', '--schema', 'prisma/schema.sqlite.prisma'], {
  cwd: REPO,
  stdio: 'inherit',
})

// 2. Production PostgreSQL: apply committed migrations, LOUDLY.
if (runtimeKind === 'postgres') {
  console.log('[ensure-seed] DATABASE_URL is PostgreSQL — running prisma migrate deploy')
  const onVercel = process.env.VERCEL === '1' || !!process.env.VERCEL_ENV
  try {
    execFileSync(npx, ['prisma', 'migrate', 'deploy', '--schema', 'prisma/schema.prisma'], {
      cwd: REPO,
      stdio: 'inherit',
    })
  } catch (e) {
    if (!onVercel) throw e
    // Vercel build: a migrate failure (DB unreachable from the builder,
    // or a previously failed migration row awaiting recovery) must not
    // block shipping code. The runtime schema guard (src/lib/db-ensure.ts)
    // applies committed migrations on first request, clears failed
    // migration rows, and logs loudly if it cannot. Local/self-hosted
    // builds keep the fatal behaviour above.
    console.warn(
      '[ensure-seed] WARNING: prisma migrate deploy failed on Vercel build — continuing; runtime db-ensure will provision/recover the schema on first request:',
      e?.message ?? e,
    )
  }
}

// 3. Empty seed for local/self-hosted runs (SQLite mirror).
// v214: Vercel builds SKIP the seed entirely. Production lambdas run
// Postgres (DATABASE_URL set at runtime — the fallback copy flow never
// runs there), and Turbopack's conservative whole-project output
// tracing pulled the seed into EVERY /api bundle (measured 2026-12-22:
// the 2.86 MB file rode every cold start, including the Training Lab
// lambda the cold-start fix targets). With no seed on the builder the
// traced db/custom.db + prisma/db/custom.db paths resolve to nothing.
if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) {
  console.log('[ensure-seed] Vercel build - skipping the SQLite seed (Postgres runtime; the seed stays out of /api bundles)')
  process.exit(0)
}

if (existsSync(SEED)) {
  // v209: schema-sync the EXISTING seed (non-fatal). Older seeds shipped
  // as few as 11 of the 21 Prisma tables — every investigation / learner
  // / tutor route then 500'd with "no such table" on serverless. `prisma
  // db push` is a no-op when the seed already matches the mirror schema,
  // and adds only the missing tables otherwise. DATABASE_URL is resolved
  // relative to the schema file AND pinned to a file: URL override, so
  // this can never reach the production Postgres.
  console.log('[ensure-seed] db/custom.db present — syncing seed schema against the SQLITE mirror (no-op when current)')
  try {
    execFileSync(
      npx,
      ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss', '--schema', 'prisma/schema.sqlite.prisma'],
      { cwd: REPO, stdio: 'inherit', env: { ...process.env, DATABASE_URL: 'file:../db/custom.db' } }
    )
  } catch (e) {
    console.warn('[ensure-seed] seed schema sync skipped (non-fatal):', e?.message ?? e)
  }
  process.exit(0)
}

console.log('[ensure-seed] db/custom.db missing — creating empty seed from prisma/schema.sqlite.prisma')

// DATABASE_URL is resolved relative to the schema file: this creates
// prisma/db/custom.db with the full 21-table schema, zero rows.
execFileSync(
  npx,
  ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss', '--schema', 'prisma/schema.sqlite.prisma'],
  { cwd: REPO, stdio: 'inherit', env: { ...process.env, DATABASE_URL: 'file:./db/custom.db' } }
)

if (!existsSync(SCHEMA_DB)) {
  console.error('[ensure-seed] FATAL: prisma db push did not produce prisma/db/custom.db')
  process.exit(1)
}
mkdirSync(join(REPO, 'db'), { recursive: true })
copyFileSync(SCHEMA_DB, SEED)
console.log('[ensure-seed] empty seed ready at db/custom.db (schema only, 0 rows)')
