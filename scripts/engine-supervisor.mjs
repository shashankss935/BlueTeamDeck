#!/usr/bin/env bun
// ============================================================
// CyberRange v65b — ENGINE SUPERVISOR.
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
//   2. if absent, spawn `bun mini-services/soc-engine/index.ts`;
//   3. if the child dies (crash, OOM, port stolen, sandbox recycle),
//      restart it FOREVER with a capped backoff (1s→15s);
//   4. without SOC_INGEST_TOKEN / SOC_ENGINE_SECRET it exports
//      SOC_ALLOW_INSECURE_DEV=1 for the child (LOCAL ONLY — loud
//      warning printed once), exactly like scripts/dev-all.sh.
//
// Token policy is unchanged: real deployments set real tokens in .env.
// ============================================================

import { spawn } from 'node:child_process'
import net from 'node:net'

const PORT = Number(process.env.SOC_ENGINE_PORT || 3004)
const ENGINE_CMD = process.env.SOC_ENGINE_CMD || 'bun'
const ENGINE_ARGS = (process.env.SOC_ENGINE_ARGS || 'mini-services/soc-engine/index.ts').split(' ').filter(Boolean)
const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000]

let child = null
let restarting = false
let attempt = 0
let adopting = false
// v70b: consecutive fast-exit counter. A crash loop used to restart
// forever with no signal that the CAUSE was fatal (e.g. missing deps
// after a sandbox recycle re-provisioned node_modules). After N
// instant deaths, run ONE repair pass (bun install at the repo root —
// where the engine actually resolves its deps from) and reset the
// counter; if the repair does not help, keep backoff-restarting as
// before but say so loudly every cycle.
const FAST_EXIT_MS = 5000
const REPAIR_AFTER = 4
let fastExits = 0
let lastSpawnAt = 0
let repairing = false

function log(...args) { console.error('[engine-supervisor]', new Date().toISOString(), ...args) }

function probe(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port, timeout: 1500 })
    s.once('connect', () => { s.destroy(); resolve(true) })
    s.once('timeout', () => { s.destroy(); resolve(false) })
    s.once('error', () => resolve(false))
  })
}

function childEnv() {
  const env = { ...process.env }
  // v67 security fix: tokens are a PAIR. The old check forced insecure-dev
  // whenever EITHER token was missing — a half-configured deployment
  // (exactly one token set) silently ran with auth fully disabled. Fail
  // closed instead: BOTH tokens (real deployment) or NEITHER (local dev).
  // SOC_ALLOW_INSECURE_DEV remains the explicit operator opt-out, matching
  // the engine's own boot check.
  const hasIngest = Boolean(process.env.SOC_INGEST_TOKEN)
  const hasSecret = Boolean(process.env.SOC_ENGINE_SECRET)
  if (hasIngest !== hasSecret && !process.env.SOC_ALLOW_INSECURE_DEV) {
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
    if (!process.env.SOC_ALLOW_INSECURE_DEV) {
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

function spawnEngine() {
  log(`spawning engine: ${ENGINE_CMD} ${ENGINE_ARGS.join(' ')} (port ${PORT})`)
  lastSpawnAt = Date.now()
  child = spawn(ENGINE_CMD, ENGINE_ARGS, { env: childEnv(), stdio: ['ignore', 'inherit', 'inherit'] })
  // v67 restart-loop fix: a spawn 'error' (missing bun binary, EACCES) used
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
 *  UI showing offline/retrying forever. `bun install` at the root makes
 *  the tree match the (now complete) lockfile; it is a no-op when the
 *  tree is already correct. */
async function repairDeps() {
  if (repairing) return
  repairing = true
  try {
    log(`engine died at boot ${fastExits}x in a row — running one repair pass: bun install (repo root)`)
    await new Promise((resolve) => {
      const p = spawn('bun', ['install'], { cwd: process.cwd(), stdio: ['ignore', 'inherit', 'inherit'] })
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
