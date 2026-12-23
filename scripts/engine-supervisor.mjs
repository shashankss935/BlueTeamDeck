#!/usr/bin/env node
// ============================================================
// CyberRange v65b (v71: any-environment) — ENGINE SUPERVISOR.
//
// WHY THIS EXISTS ("Engine Offline" — the 100% fix):
// The platform (Next) and the detection engine (port 3004) are two
// processes. Nothing used to keep them together: run `npm run dev` or
// `npm start` alone, or let the sandbox/VM recycle the platform while
// the engine stayed dead, and the app sat on "Engine Offline" forever.
// The badge was honest — but the OPERATIONS were wrong.
//
// This supervisor runs next to the platform server (dev AND standalone
// production) and makes "no engine" a self-healing condition:
//   1. probe the engine port — if an engine is already there, ADOPT it
//      (no port fight, no crash loop); keep probing and take over
//      spawning if it disappears;
//   2. if absent, spawn the engine;
//   3. if the child dies (crash, OOM, port stolen, sandbox recycle),
//      restart it FOREVER with a capped backoff (1s→15s);
//   4. without SOC_INGEST_TOKEN / SOC_ENGINE_SECRET it exports
//      SOC_ALLOW_INSECURE_DEV=1 for the child (LOCAL ONLY — loud
//      warning printed once), exactly like scripts/dev-all.sh.
//
// v71 ANY-ENVIRONMENT RUNTIME MODEL (the big change):
//   • The engine is TypeScript. Bun runs it natively; plain Node can
//     too (>= 22.15, via type stripping + the resolve hook in
//     scripts/node-ts-resolve.mjs — Node ESM needs fully-specified
//     specifiers, the hook supplies the missing extensions).
//   • Runtime auto-detection, in order:
//       1. SOC_ENGINE_CMD override (operator's explicit choice — used
//          as-is; args still default to the engine entry);
//       2. Bun, when the `bun` binary is on PATH (preferred — zero
//          extra machinery, auto .env);
//       3. Node >= 22.15, with the TS resolve hook (+ the strip-types
//          flag on 22.x/23.0-23.5);
//       4. NEITHER → refuse to start (loud, actionable).
//   • .env parity: Bun auto-loads the repo-root .env; Node does not.
//     The supervisor now parses .env itself (same precedence as Bun
//     and Next: real environment variables win over file values) and
//     injects it into the child — so the engine behaves IDENTICALLY
//     under both runtimes. No dotenv dependency, ~30 lines.
//   • Repair pass uses whichever package manager it detected
//     (bun install / npm install) instead of hard-coding bun.
//
// Token policy is unchanged: real deployments set real tokens in .env.
// ============================================================

import { spawn } from 'node:child_process'
import { existsSync, accessSync, constants } from 'node:fs'
import { readFileSync } from 'node:fs'
import net from 'node:net'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PORT = Number(process.env.SOC_ENGINE_PORT || 3004)
const ENGINE_ENTRY = process.env.SOC_ENGINE_ENTRY || 'mini-services/soc-engine/index.ts'

const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000]

let child = null
let restarting = false
let attempt = 0
let adopting = false
// v70b: consecutive fast-exit counter. A crash loop used to restart
// forever with no signal that the CAUSE was fatal (e.g. missing deps
// after a sandbox recycle re-provisioned node_modules). After N
// instant deaths, run ONE repair pass (package install at the repo
// root — where the engine actually resolves its deps from) and reset
// the counter; if the repair does not help, keep backoff-restarting
// as before but say so loudly every cycle.
const FAST_EXIT_MS = 5000
const REPAIR_AFTER = 4
let fastExits = 0
let lastSpawnAt = 0
let repairing = false

function log(...args) { console.error('[engine-supervisor]', new Date().toISOString(), ...args) }

// ------------------------------------------------------------
// v71: runtime detection — Bun preferred, plain Node as the
// any-environment fallback, SOC_ENGINE_CMD as the escape hatch.
// ------------------------------------------------------------

/** true when an executable `name` sits on PATH (or is an absolute
 *  path to an executable file). */
function hasBinary(name) {
  try {
    if (name.includes('/')) {
      accessSync(name, constants.X_OK)
      return true
    }
    const pathDirs = (process.env.PATH || '').split(':').filter(Boolean)
    for (const dir of pathDirs) {
      const p = join(dir, name)
      if (existsSync(p)) {
        try { accessSync(p, constants.X_OK); return true } catch { /* keep scanning */ }
      }
    }
    return false
  } catch {
    return false
  }
}

/** Node version gate for running the engine's TypeScript directly:
 *  type stripping exists since 22.6 (flagged) and is unflagged from
 *  23.6; module.register is unflagged from 22.12. Gate at >= 22.15
 *  (first 22.x LTS line with both) — every Node from 2025 on passes.
 *
 *  --disable-warning=MODULE_TYPELESS_PACKAGE_JSON: the root package.json
 *  must stay typeless (the standalone build copies it verbatim over its
 *  CommonJS server.js — adding "type":"module" there would break the
 *  server), so Node notes the engine's ESM .ts files parse as ESM only
 *  on second attempt. Purely cosmetic, hidden here to keep operator
 *  boot logs clean. */
function nodeTsSupport() {
  const m = /^(\d+)\.(\d+)/.exec(process.versions.node || '')
  if (!m) return null
  const major = Number(m[1])
  const minor = Number(m[2])
  const cosmetic = ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON']
  if (major > 23) return { flags: cosmetic }
  if (major === 23) return minor >= 6 ? { flags: cosmetic } : { flags: ['--experimental-strip-types', ...cosmetic] }
  if (major === 22) return minor >= 15 ? { flags: ['--experimental-strip-types', ...cosmetic] } : null
  return null
}

/** Which package manager installs deps in this environment (for the
 *  v70b repair pass)? Mirrors the runtime choice: bun when present,
 *  otherwise npm (ships with every Node install). */
function detectedPackageManager() {
  return hasBinary('bun') ? 'bun' : 'npm'
}

function resolveEngineRuntime() {
  // 1. operator override — used verbatim (must be a single executable;
  //    pass arguments via SOC_ENGINE_ARGS if needed).
  if (process.env.SOC_ENGINE_CMD) {
    return { cmd: process.env.SOC_ENGINE_CMD, args: [], note: 'operator override (SOC_ENGINE_CMD)' }
  }
  // 2. Bun — zero extra machinery.
  if (hasBinary('bun')) return { cmd: 'bun', args: [], note: 'bun on PATH' }
  // 3. plain Node with the TS strip + extensionless resolve hook.
  const ts = nodeTsSupport()
  if (ts) {
    return {
      cmd: process.execPath || 'node',
      args: [...ts.flags, '--import', pathToFileURL(join(ROOT, 'scripts', 'node-ts-register.mjs')).href],
      note: `node ${process.versions.node} + type stripping`,
    }
  }
  return null
}

// ------------------------------------------------------------
// v71: .env parity for the engine child.
// Bun auto-loads <cwd>/.env; Node does not. The supervisor parses the
// repo-root .env itself (same shape Bun/Next accept: KEY=value,
// quoted values, # comments, `export ` prefix) and merges it into the
// child environment. Precedence matches Bun and Next: REAL environment
// variables always win over file values — a deployment that sets its
// tokens in the platform's env panel keeps working identically.
// ------------------------------------------------------------

function parseDotEnv(text) {
  const out = {}
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    line = line.replace(/^export\s+/, '')
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    const quote = value[0]
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) {
      value = value.slice(1, -1)
    } else {
      // unquoted: strip trailing inline comment
      const hash = value.indexOf(' #')
      if (hash !== -1) value = value.slice(0, hash).trim()
    }
    out[key] = value
  }
  return out
}

function dotEnvForChild() {
  const file = join(ROOT, '.env')
  if (!existsSync(file)) return {}
  try {
    return parseDotEnv(readFileSync(file, 'utf8'))
  } catch (e) {
    log(`could not read .env (${e?.message ?? e}) — child gets process env only`)
    return {}
  }
}

function probe(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port, timeout: 1500 })
    s.once('connect', () => { s.destroy(); resolve(true) })
    s.once('timeout', () => { s.destroy(); resolve(false) })
    s.once('error', () => resolve(false))
  })
}

let engineRuntime = resolveEngineRuntime()

function childEnv() {
  const env = { ...dotEnvForChild(), ...process.env } // real env wins over file
  // v67 security fix: tokens are a PAIR. The old check forced insecure-dev
  // whenever EITHER token was missing — a half-configured deployment
  // (exactly one token set) silently ran with auth fully disabled. Fail
  // closed instead: BOTH tokens (real deployment) or NEITHER (local dev).
  // SOC_ALLOW_INSECURE_DEV remains the explicit operator opt-out, matching
  // the engine's own boot check.
  const hasIngest = Boolean(env.SOC_INGEST_TOKEN)
  const hasSecret = Boolean(env.SOC_ENGINE_SECRET)
  if (hasIngest !== hasSecret && !env.SOC_ALLOW_INSECURE_DEV) {
    console.error('==============================================================')
    console.error(' engine-supervisor: REFUSING TO START — partial token config.')
    console.error(` SOC_INGEST_TOKEN is ${hasIngest ? 'SET' : 'NOT set'} while SOC_ENGINE_SECRET is ${hasSecret ? 'SET' : 'NOT set'}.`)
    console.error(' Set BOTH tokens (real deployment) or NEITHER (local dev).')
    console.error(' A half-configured boot used to force SOC_ALLOW_INSECURE_DEV=1')
    console.error(' and silently disable auth — that fail-open no longer happens.')
    console.error('==============================================================')
    process.exit(1)
  }
  if (!hasIngest || !hasSecret) {
    if (!env.SOC_ALLOW_INSECURE_DEV) {
      console.error('==============================================================')
      console.error(' engine-supervisor: SOC_INGEST_TOKEN / SOC_ENGINE_SECRET not set.')
      console.error(' Booting the engine with SOC_ALLOW_INSECURE_DEV=1 (LOCAL ONLY).')
      console.error(' For anything shared: set real tokens in .env first.')
      console.error('==============================================================')
    }
    env.SOC_ALLOW_INSECURE_DEV = '1'
  }
  return env
}

const ENGINE_ARGS = (process.env.SOC_ENGINE_ARGS || ENGINE_ENTRY).split(' ').filter(Boolean)

function spawnEngine() {
  // Re-resolve each spawn: an operator can install bun mid-flight, and
  // the PATH rarely shrinks. A previously-failed detection is also
  // retried on every spawn — but a genuinely missing runtime keeps the
  // loud once-per-cycle warning instead of a spawn error loop.
  if (!engineRuntime) engineRuntime = resolveEngineRuntime()
  if (!engineRuntime) {
    log('FATAL: no runtime can run the TypeScript engine: bun is not on PATH and ' +
      `node ${process.versions.node || '?'} lacks type-stripping support (need >= 22.15).` +
      ' Install Bun (https://bun.sh) or Node.js >= 22.15, or point SOC_ENGINE_CMD at a runtime.')
    return
  }
  const { cmd, args, note } = engineRuntime
  const argv = [...args, ...ENGINE_ARGS]
  log(`spawning engine: ${cmd} ${argv.join(' ')} (port ${PORT}, runtime: ${note})`)
  lastSpawnAt = Date.now()
  child = spawn(cmd, argv, { cwd: ROOT, env: childEnv(), stdio: ['ignore', 'inherit', 'inherit'] })
  // v67 restart-loop fix: a spawn 'error' (missing binary, EACCES) used
  // to leave the dead child referenced and never schedule a restart — and
  // 'exit' does not reliably fire after 'error', so the supervisor wedged
  // forever with a dead child. Treat both as "child gone", guarded against
  // the double-fire ('error' then 'exit') with a per-child flag.
  let gone = false
  const childGone = (why) => {
    if (gone) return
    gone = true
    child = null
    // v70b: an exit within FAST_EXIT_MS of spawn is a boot failure, not a
    // runtime crash — count it; healthy long runs reset the counter
    if (Date.now() - lastSpawnAt < FAST_EXIT_MS) fastExits += 1
    else fastExits = 0
    if (restarting) return
    log(`${why} — restarting`)
    scheduleRestart()
  }
  child.once('exit', (code, signal) => childGone(`engine exited (code=${code} signal=${signal})`))
  child.once('error', (e) => childGone(`spawn error: ${e.message}`))
}

/** v70b: one repair pass when the engine keeps dying at boot. The engine
 *  resolves its imports from the ROOT node_modules (its own dir has none),
 *  so a sandbox recycle that re-provisioned deps from the lockfile can
 *  leave an undeclared import unresolvable — exactly the v70 incident:
 *  `Cannot find package 'socket.io'`, crash-looping every 15s with the
 *  UI showing offline/retrying forever. The package manager picked by
 *  the SAME detection as the engine runtime (bun install, or npm install
 *  when only Node exists) makes the tree match the lockfile; it is a
 *  no-op when the tree is already correct. */
async function repairDeps() {
  if (repairing) return
  repairing = true
  try {
    const pm = detectedPackageManager()
    log(`engine died at boot ${fastExits}x in a row — running one repair pass: ${pm} install (repo root)`)
    await new Promise((resolve) => {
      const p = spawn(pm, ['install'], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] })
      p.once('exit', () => resolve(undefined))
      p.once('error', () => resolve(undefined))
    })
    fastExits = 0
    attempt = 0
    log('repair pass finished — retrying the engine with a clean backoff')
  } finally {
    repairing = false
  }
}

function scheduleRestart() {
  if (restarting) return
  restarting = true
  // v70b: crash-loop self-heal — after REPAIR_AFTER consecutive boot
  // deaths, fix the likely cause (stale/incomplete node_modules) before
  // the next spawn instead of retrying the same broken state forever
  if (fastExits >= REPAIR_AFTER) {
    void repairDeps().then(() => {
      restarting = false
      void ensureEngine()
    })
    return
  }
  const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]
  attempt += 1
  setTimeout(async () => {
    restarting = false
    await ensureEngine()
  }, delay)
}

async function ensureEngine() {
  const up = await probe(PORT)
  if (up) {
    if (child) return // ours, healthy
    if (!adopting) {
      adopting = true
      attempt = 0
      log(`port ${PORT} already serves an engine — adopting it (no spawn)`)
    }
    return
  }
  adopting = false
  if (child) return // ours is starting; exit event handles failure
  spawnEngine()
}

// main loop: ensure now, then re-check every 10s forever (catches adopted
// engines disappearing, failed spawns, and anything the events missed)
await ensureEngine()
setInterval(() => {
  if (!restarting) void ensureEngine()
}, 10_000)

// die with the platform server (npm run dev / npm start are our parents)
process.on('SIGINT', () => { child?.kill('SIGINT'); process.exit(0) })
process.on('SIGTERM', () => { child?.kill('SIGTERM'); process.exit(0) })
