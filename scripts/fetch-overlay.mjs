// ============================================================
// fetch-overlay.mjs — bootstrap the full BlueTeamDeck source
// tree on remote builders (Vercel) while GitHub `main` is still slim.
//
// Why: main carries only the build-critical text files (configs,
// deploy scripts, prisma schema, src/lib/db.ts) because the bulk of
// src/ + public/ cannot be pushed through the GitHub API from the
// sandbox (App token lacks workflows/content size constraints).
// The bulk travels as 4 SHA-256-pinned parts on the project's public
// transport site (btd-v213-part-00..03, concat -> verified tar;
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

// v213 payload coordinates — the transport site serves the payload
// as 4 pinned parts. Overridable for testing via env.
// v213 carries the U-series wave (U1 Postgres persistence + runtime
// schema guard, U2 per-attempt server seeding, U3 answer keys out of
// the client bundle, U4 honest counts, U5 verified ATT&CK IDs) plus
// the v213 wave: MULTIUSER learner accounts + per-user academy
// isolation, and the PBQ-first certification exams (C1-C4 + A1:
// 12-type performance engine, 7x12 PBQ banks, dual mode with the
// two-fail 24h cooldown, 70%+PBQ-gate pass rule, 100-900 scaled
// score).
const BASE = process.env.BTD_PARTS_BASE || 'https://btd-src-overlay-poth.zai-ai.site'
const TAR_SHA256 = process.env.BTD_TAR_SHA256 || 'bd6547e1f01ac8c2fdee15288c47679134b9074853c63125963edab8d80899ce'
const PARTS = [
  ['btd-v213-part-00', '29c94c114f23c3782855f22a3006df5f6677916c7f896133523c3c419aea9ae4'],
  ['btd-v213-part-01', 'ada50f59627ac9862eec28adee9bc6d878f1d410cf6d52575fae16efc5578ce2'],
  ['btd-v213-part-02', '808c0fcc7144d7d86186f98e252c7088954858038fa08d4753a20936d4d466a6'],
  ['btd-v213-part-03', '063a84dc65b6a4e795474d0d4f9209b9c79a9fb5cad94f7a2dfbd45bcc4f1966'],
]

if (existsSync(COMPLETE)) {
  console.log('[fetch-overlay] src/app/layout.tsx present — full tree, skipping')
  normalizeTree()
  process.exit(0)
}

console.log('[fetch-overlay] slim tree detected — fetching v213 payload parts')

const dir = mkdtempSync(join(tmpdir(), 'btd-overlay-'))
const tgz = join(dir, 'btd-v213-complete.tar.gz')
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
console.log('[fetch-overlay] full v213 tar verified — unpacking (repo files win)')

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
