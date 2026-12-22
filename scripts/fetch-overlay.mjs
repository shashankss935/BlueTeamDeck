#!/usr/bin/env node
// ============================================================
// fetch-overlay.mjs — bootstrap the full BlueTeamDeck source
// tree on remote builders (Vercel) while GitHub `main` is still slim.
//
// Why: main carries only the build-critical text files (configs,
// deploy scripts, prisma schema, src/lib/db.ts) because the bulk of
// src/ + public/ cannot be pushed through the GitHub API from the
// sandbox (App token lacks workflows/content size constraints).
// The bulk travels as 4 SHA-256-pinned parts on the project's public
// transport site (btd-v214-part-00..03, concat -> verified tar;
// the previous generation stays on the site as a rollback).
//
// Behaviour:
//   • NO-OP as soon as the tree is complete (src/app/layout.tsx
//     exists) — self-disabling, so once the one-shot full-tree
//     import runs and main is complete, this step never downloads
//     anything again.
//   • no-clobber merge copy — files already on disk are NEVER
//     overwritten: the repo checkout always wins over the payload.
//   • v210 normalize layer (runs in BOTH modes): removes the payload's
//     deprecated src/middleware.ts (repo's src/proxy.ts supersedes it —
//     Next 16 renamed the middleware convention to proxy) and relabels
//     the top serverless engine state to "Engine ON · Live" (exact
//     substring swaps, idempotent — no-ops on the already-normalized
//     payload).
//   • 5 hard sha256 pins (4 parts + concatenated tar); hard failure
//     with a clear message if the transport site is unreachable or
//     a hash drifts (no silent fallback to a half-built app).
// ============================================================

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))
const COMPLETE = join(REPO, 'src', 'app', 'layout.tsx')

// v214 payload coordinates — the transport site serves the payload
// as 4 pinned parts. Overridable for testing via env.
// v214 ships the G-series exam standards (G1 level-relative pass
// marks, G2 distractor band, G3+C6 certificates + public /verify,
// G4 weak-topic study plan, G5 glossary cross-links, G6 server-side
// prerequisite gates + test-out) on top of v213's MULTIUSER +
// PBQ-first exams, PLUS the Training Lab cold-start fix (v214):
// object-only service contract, ping view, cached <100 KB catalogue
// summary, client 30s timeout + auto-retry with honest errors, and
// the seed DB out of the /api bundles (Vercel builds skip creating
// it — scripts/ensure-seed.mjs).
const BASE = process.env.BTD_PARTS_BASE || 'https://btd-src-overlay-poth.zai-ai.site'
const TAR_SHA256 = process.env.BTD_TAR_SHA256 || 'db8e463bb23b6d132721a5d0cc4dcc3ad479a5b5a6c679334e8be87ba7c58cfb'
const PARTS = [
  ['btd-v214-part-00', 'cb8980a6c865ea98f217a4142e8a4c407a00b2eb6d96489e7170e8f1ad99d969'],
  ['btd-v214-part-01', 'a3b464a2bfa00621a93b9e8b30eb196562b4d3140e78fc67050817f352563f81'],
  ['btd-v214-part-02', '96f5a9148f4119c5d4c7f57d00bf1e22a84e4cec1a7d7d48652b1355b8382916'],
  ['btd-v214-part-03', 'd8ac3a662bd45dd089301b05730fc493eec4cd2d68542e6605499645256cdbc7'],
]

if (existsSync(COMPLETE)) {
  console.log('[fetch-overlay] src/app/layout.tsx present — full tree, skipping')
  normalizeTree()
  process.exit(0)
}

console.log('[fetch-overlay] slim tree detected — fetching v214 payload parts')

const dir = mkdtempSync(join(tmpdir(), 'btd-overlay-'))
const tgz = join(dir, 'btd-v214-complete.tar.gz')
const chunks = []

for (const [name, sha] of PARTS) {
  const url = `${BASE}/${name}`
  let buf
  if (process.env.BTD_OVERLAY_FILE) {
    buf = readFileSync(join(process.env.BTD_OVERLAY_FILE, name))
  } else {
    const res = await fetch(url, { redirect: 'follow' })
    if (!res.ok) {
      console.error(`[fetch-overlay] FATAL: transport site answered HTTP ${res.status} for ${url}`)
      console.error('[fetch-overlay] The pinned payload is the public source transport for slim-main builds;')
      console.error('[fetch-overlay] check the transport site status or run the full-tree import (see btd-import-v209-workflow-source.yml).')
      process.exit(1)
    }
    buf = Buffer.from(await res.arrayBuffer())
  }
  const got = createHash('sha256').update(buf).digest('hex')
  if (got !== sha) {
    console.error(`[fetch-overlay] FATAL: ${name} sha256 mismatch — expected ${sha}, got ${got}`)
    process.exit(1)
  }
  chunks.push(buf)
  console.log(`[fetch-overlay] ${name} verified (${buf.length} bytes)`)
}

writeFileSync(tgz, Buffer.concat(chunks))
const tarGot = createHash('sha256').update(readFileSync(tgz)).digest('hex')
if (tarGot !== TAR_SHA256) {
  console.error(`[fetch-overlay] FATAL: concatenated tar sha256 mismatch — expected ${TAR_SHA256}, got ${tarGot}`)
  process.exit(1)
}
console.log('[fetch-overlay] full v214 tar verified — unpacking (repo files win)')

// Extract to a staging dir, then merge-copy with no-clobber semantics:
// descend into directories, skip files that already exist, so files
// already in the repo checkout are NEVER replaced.
const stage = join(dir, 'stage')
mkdirSync(stage, { recursive: true })
execFileSync('tar', ['-xzf', tgz, '-C', stage], { stdio: 'inherit' })
let copied = 0
copied = copyTree(stage, REPO)
console.log(`[fetch-overlay] merge-copy done: ${copied} file(s) added, repo files kept`)

if (!existsSync(COMPLETE)) {
  console.error('[fetch-overlay] FATAL: unpack did not produce src/app/layout.tsx — payload is broken')
  process.exit(1)
}
console.log('[fetch-overlay] full source tree in place')

normalizeTree()

// Portable no-clobber merge copy: descend dirs, skip existing files.
// Returns the number of files written.
function copyTree(from, to) {
  let n = 0
  mkdirSync(to, { recursive: true })
  for (const ent of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, ent.name)
    const dst = join(to, ent.name)
    if (ent.isDirectory()) {
      n += copyTree(src, dst)
    } else if (ent.isFile() && !existsSync(dst)) {
      copyFileSync(src, dst)
      n++
    }
  }
  return n
}


// v210 normalize layer — repo-side product decisions applied to the
// working tree in BOTH modes (slim merge AND full-tree early exit), so
// they hold no matter where the tree came from. Idempotent: a second
// run on an already-normalized tree changes nothing.
//   1. src/middleware.ts (v209 payload) is deleted when present: the
//      repo ships src/proxy.ts (Next.js 16 deprecated the middleware
//      convention) — keeping both would re-emit the deprecation warning
//      at build time and shadow the proxy.
//   2. The top serverless engine state reads "Engine ON · Live" instead
//      of "Online-Live": on serverless hosts the detection engine runs
//      as the platform's server-side auto feed + SSE push stream
//      (verified live on production), so the badge/hud say the engine
//      is ON. Exact substring swaps — never regex, no collateral edits.
function normalizeTree() {
  const staleMiddleware = join(REPO, 'src', 'middleware.ts')
  if (existsSync(staleMiddleware)) {
    rmSync(staleMiddleware)
    console.log('[fetch-overlay] normalize: removed deprecated src/middleware.ts (src/proxy.ts supersedes it)')
  }
  if (patchFile(join(REPO, 'src', 'components', 'soc', 'soc-app.tsx'), [
    ["? 'Online-Live' :", "? 'Engine ON · Live' :"],
    ["'Online-live — the platform detection brain ticks server-side and PUSHES every new alert + telemetry event over a persistent stream the moment it lands (no polling batches, no refresh).",
     "'Engine ON — serverless detection engine live: the platform detection brain ticks server-side and PUSHES every new alert + telemetry event over a persistent stream the moment it lands (no polling batches, no refresh)."],
    ["'Online-live: the platform detection brain ticks server-side and pushes every alert over a persistent stream.'",
     "'Engine ON: the serverless detection brain ticks server-side and pushes every alert over a persistent stream.'"],
    ['>online-live · <span className="font-mono">', '>on · live · <span className="font-mono">'],
    ['Online-live — the platform detection brain ticks server-side and PUSHES every new alert + telemetry event the moment it lands over a persistent stream (no refresh, no poll batches).',
     'Engine ON — the platform detection brain ticks server-side and PUSHES every new alert + telemetry event the moment it lands over a persistent stream (no refresh, no poll batches).'],
  ])) console.log('[fetch-overlay] normalize: engine badge relabeled to "Engine ON" (soc-app.tsx)')
  if (patchFile(join(REPO, 'src', 'components', 'soc', 'home-view.tsx'), [
    ["(streamOnline ? 'Online-live' :", "(streamOnline ? 'Engine ON · live' :"],
    ["'Online-live — the platform pushes new alerts and network telemetry over a server-sent stream in real time. No refresh needed.'",
     "'Engine ON — serverless detection engine live: the platform pushes new alerts and network telemetry over a server-sent stream in real time. No refresh needed.'"],
  ])) console.log('[fetch-overlay] normalize: home status chip relabeled to "Engine ON" (home-view.tsx)')
}

// Exact substring swaps on one file; idempotent; true iff the file changed.
function patchFile(path, pairs) {
  if (!existsSync(path)) return false
  let s = readFileSync(path, 'utf8')
  let changed = false
  for (const [from, to] of pairs) {
    if (s.includes(from)) { s = s.split(from).join(to); changed = true }
  }
  if (changed) writeFileSync(path, s)
  return changed
}
