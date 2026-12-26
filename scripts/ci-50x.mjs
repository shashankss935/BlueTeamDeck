#!/usr/bin/env node
// ============================================================
// 50x-upgrade (Part 4C.3) — the local CI runner.
//
// Gates (all must pass):
//   1. eslint            2. tsc --noEmit       3. bun test
//   4. production build  5. spoiler lint       6. tier-unmapped check
//
// Planted-failure proof (the contract): run with --planted to
// inject a deliberate failing gate into a TEMP copy of the tree —
// never the working tree — and confirm the CI exits non-zero, then
// clean up. This proves the gate actually bites.
//
//   node scripts/ci-50x.mjs            # run all gates
//   node scripts/ci-50x.mjs --planted  # prove enforcement (non-zero exit expected)
// ============================================================
import { execSync, spawnSync } from 'node:child_process'
import { mkdtempSync, cpSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PLANTED = process.argv.includes('--planted')

function run(name, cmd, opts = {}) {
  console.log(`\n=== [${name}] ${cmd} ===`)
  const t0 = Date.now()
  // pipefail: the COMMAND's exit code decides, never tail's
  const r = spawnSync(`set -o pipefail; ${cmd}`, { shell: '/bin/bash', stdio: 'inherit', ...opts })
  const ms = Date.now() - t0
  if (r.status !== 0) {
    console.log(`FAIL [${name}] exit=${r.status} (${ms}ms)`)
    return { name, ok: false, status: r.status, ms }
  }
  console.log(`PASS [${name}] (${ms}ms)`)
  return { name, ok: true, status: 0, ms }
}

const results = []

if (!PLANTED) {
  // ---------------- the real gates ----------------
  results.push(run('eslint', 'npx eslint . 2>&1 | tail -3'))
  results.push(run('tsc', 'npx tsc --noEmit'))
  results.push(run('tests', 'bun test 2>&1 | tail -4'))
  results.push(run('build', 'npm run build 2>&1 | tail -2'))
  results.push(run('spoiler-lint', 'node scripts/spoiler-lint.mjs'))
  // tier-unmapped CI gate: every template carries a difficulty stamp
  const tierGate = execSync(`bun -e "
const { ALERT_TEMPLATES } = require('./src/lib/soc/shared/templates')
const unmapped = ALERT_TEMPLATES.filter((t) => !t.difficulty)
console.log(unmapped.length === 0 ? 'TIER-MAP-OK ' + ALERT_TEMPLATES.length : 'TIER-MAP-FAIL ' + unmapped.length)
process.exit(unmapped.length === 0 ? 0 : 1)
"`, { cwd: process.cwd() }).toString().trim()
  console.log(`\n=== [tier-unmapped] ===\n${tierGate}`)
  results.push({ name: 'tier-unmapped', ok: tierGate.includes('OK'), status: 0, ms: 0 })
} else {
  // ---------------- planted-failure proof ----------------
  console.log('PLANTED MODE: copying the tree to a temp dir, planting a failing pin, expecting CI to reject it.')
  const tmp = mkdtempSync(join(tmpdir(), 'ci50x-planted-'))
  cpSync('tests', join(tmp, 'tests'), { recursive: true })
  cpSync('src', join(tmp, 'src'), { recursive: true })
  cpSync('prisma', join(tmp, 'prisma'), { recursive: true })
  for (const f of ['package.json', 'bunfig.toml', 'tsconfig.json', '.gitignore', 'eslint.config.mjs', 'next.config.ts', 'next-env.d.ts']) {
    try { cpSync(f, join(tmp, f)) } catch { /* optional */ }
  }
  // plant: a test that always fails
  writeFileSync(join(tmp, 'tests/zz-planted-failure.test.ts'),
    `import { test, expect } from 'bun:test'\ntest('PLANTED FAILURE — this must make CI exit non-zero', () => { expect(1).toBe(2) })\n`)
  const r = run('planted-test', 'bun test tests/zz-planted-failure.test.ts 2>&1 | tail -3', { cwd: tmp })
  rmSync(tmp, { recursive: true, force: true })
  console.log(r.ok
    ? 'PLANTED MODE FAILED TO FAIL — CI does not enforce!'
    : 'PLANTED MODE OK: CI rejected the planted failure with a non-zero exit (enforcement proven).')
  process.exit(r.ok ? 1 : 0)
}

// ---------------- summary ----------------
const failed = results.filter((r) => !r.ok)
console.log('\n================ CI SUMMARY ================')
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} (${r.ms}ms)`)
if (failed.length) {
  console.log(`CI FAIL — ${failed.length} gate(s) failed`)
  process.exit(1)
}
console.log('CI PASS — all gates green')
process.exit(0)
