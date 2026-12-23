// ============================================================
// tests/seed-guard.mjs — bun test preload (see bunfig.toml [test]).
//
// WHY: the sandbox recycle restores db/custom.db from snapshots that
// predate schema generations (observed twice: an 11-table seed under a
// 26-table schema). The BUILD path self-heals (ensure-seed.mjs prisma
// db push), but `env -u DATABASE_URL bun test` boots straight against
// the stale seed and 39 DB-backed tests phantom-fail with
// "table does not exist" — a broken-looking suite that is really a
// local-seed problem, never a code problem.
//
// WHAT (cheap + idempotent, runs once per test file invocation):
//   • counts tables in db/custom.db vs the gated seed
//     (prisma/db/custom.db — the 26-table copy of record);
//   • if the local seed carries FEWER tables than the gated seed,
//     restores it with a byte copy (keeps the gated seed's data rows:
//     levels, playbooks, catalogue — a bare `prisma db push` would
//     only add empty tables);
//   • otherwise a no-op (two sqlite count queries).
// ============================================================

import { Database } from 'bun:sqlite'
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const seed = join(root, 'db', 'custom.db')
const gated = join(root, 'prisma', 'db', 'custom.db')

function tableCount(p) {
  try {
    const db = new Database(p, { readonly: true })
    const row = db.query("SELECT count(*) AS c FROM sqlite_master WHERE type='table'").get()
    db.close()
    return Number(row?.c ?? 0)
  } catch {
    return 0
  }
}

if (existsSync(gated) && existsSync(seed)) {
  const want = tableCount(gated)
  const got = tableCount(seed)
  if (want > 0 && got < want) {
    copyFileSync(gated, seed)
    console.warn(`[seed-guard] local db/custom.db was stale (${got}/${want} tables) — restored from the gated seed`)
  }
}
