#!/usr/bin/env node
// ============================================================
// ensure-seed.mjs — build-time bootstrap BEFORE `next build`:
//
//   1. `prisma generate` — ALWAYS. On a fresh remote builder the
//      overlay delivers prisma/schema.prisma only AFTER npm install,
//      so @prisma/client's own postinstall generate ran without a
//      schema and silently skipped. Without this step the first
//      `import { PrismaClient } from '@prisma/client'` fails the
//      build. Idempotent and cheap when the client is current.
//
//   2. make db/custom.db exist, because next.config.ts
//      outputFileTracingIncludes ships that file into every /api/*
//      function bundle on serverless hosts (Vercel). The real seed
//      (with the operator's training history) is a binary that never
//      leaves the sandbox, so on a serverless builder we generate an
//      EMPTY seed straight from the schema instead: `prisma db push`
//      creates prisma/db/custom.db (DATABASE_URL is schema-relative),
//      then we copy it to db/custom.db.
//
// Serverless data contract (matches DEPLOY.md): user progress is
// temporary — every instance/recycle starts from the seed, and on
// serverless the seed is empty by design. Fully usable either way.
//
// Locally (db/custom.db already present) step 2 is a no-op.
// ============================================================

import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))
const SEED = join(REPO, 'db', 'custom.db')
const SCHEMA_DB = join(REPO, 'prisma', 'db', 'custom.db')
const SCHEMA = join(REPO, 'prisma', 'schema.prisma')
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

if (!existsSync(SCHEMA)) {
  console.error('[ensure-seed] FATAL: prisma/schema.prisma not found')
  process.exit(1)
}

// 1. Generate the Prisma client (idempotent; skips fast when current).
console.log('[ensure-seed] generating Prisma client from schema')
execFileSync(npx, ['prisma', 'generate', '--schema', 'prisma/schema.prisma'], {
  cwd: REPO,
  stdio: 'inherit',
})

// 2. Empty seed for the serverless function bundles.
if (existsSync(SEED)) {
  // v209: schema-sync the EXISTING seed (non-fatal). Older seeds shipped
  // as few as 11 of the 21 Prisma tables — every investigation / learner
  // / tutor route then 500'd with "no such table" on serverless. `prisma
  // db push` is a no-op when the seed already matches schema.prisma, and
  // adds only the missing tables otherwise. DATABASE_URL is resolved
  // relative to the schema file, so ../db lands on the root seed.
  console.log('[ensure-seed] db/custom.db present — syncing seed schema (no-op when current)')
  try {
    execFileSync(
      npx,
      ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss', '--schema', 'prisma/schema.prisma'],
      { cwd: REPO, stdio: 'inherit', env: { ...process.env, DATABASE_URL: 'file:../db/custom.db' } }
    )
  } catch (e) {
    console.warn('[ensure-seed] seed schema sync skipped (non-fatal):', e?.message ?? e)
  }
  process.exit(0)
}

console.log('[ensure-seed] db/custom.db missing — creating empty seed from prisma/schema.prisma')

// DATABASE_URL is resolved relative to the schema file: this creates
// prisma/db/custom.db with the full 21-table schema, zero rows.
execFileSync(
  npx,
  ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss', '--schema', 'prisma/schema.prisma'],
  { cwd: REPO, stdio: 'inherit', env: { ...process.env, DATABASE_URL: 'file:./db/custom.db' } }
)

if (!existsSync(SCHEMA_DB)) {
  console.error('[ensure-seed] FATAL: prisma db push did not produce prisma/db/custom.db')
  process.exit(1)
}
mkdirSync(join(REPO, 'db'), { recursive: true })
copyFileSync(SCHEMA_DB, SEED)
console.log('[ensure-seed] empty seed ready at db/custom.db (schema only, 0 rows)')
