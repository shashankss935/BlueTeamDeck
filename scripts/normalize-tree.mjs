#!/usr/bin/env node
// ============================================================
// normalize-tree.mjs — the build-side normalize layer, extracted
// from scripts/fetch-overlay.mjs in v226 when the overlay
// transport was RETIRED.
//
// v226 — OVERLAY TRANSPORT RETIRED: the complete source tree now
// ships on GitHub main (FIRST PRIORITY BYPASS complete), so the
// build has NOTHING to fetch. This script keeps the historical
// product-decision layers that used to ride the fetch step and
// applies them to the working tree on EVERY build, in EVERY
// environment (local, Docker, Vercel):
//   • v210 normalize — removes the deprecated src/middleware.ts
//     (the repo ships src/proxy.ts; Next.js 16 deprecated the
//     middleware convention) and relabels the top serverless
//     engine state to "Engine ON · Live".
//   • v220.1 hotfix — strips the 12 route-level
//     `export const maxDuration = 60` exports (see the
//     maxDurationStrip comment for the platform why).
//   • v220.2 hotfix — VERCEL builds only: removes workspace
//     artifacts no server code on the platform reads.
// Every step is existence-gated and exact-substring — idempotent,
// so on the already-normalized gated tree this script is a
// verified no-op. This script performs ZERO network access and
// reads no pins: the overlay transport (btd-src-overlay-poth
// parts + tar) is fully retired and the build can never fetch
// overlay parts again.
// ============================================================

import { existsSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))

normalizeTree()

// v210 normalize layer — repo-side product decisions applied to the
// working tree on every build, so they hold no matter where the tree
// came from. Idempotent: a second run on an already-normalized tree
// changes nothing.
//   1. src/middleware.ts (v209 payload artifact) is deleted when
//      present: the repo ships src/proxy.ts (Next.js 16 deprecated
//      the middleware convention) — keeping both would re-emit the
//      deprecation warning at build time and shadow the proxy.
//   2. The top serverless engine state reads "Engine ON · Live"
//      instead of "Online-Live": on serverless hosts the detection
//      engine runs as the platform's server-side auto feed + SSE
//      push stream (verified live on production), so the badge/hud
//      say the engine is ON. Exact substring swaps — never regex,
//      no collateral edits.
//   3. v220.1 hotfix — the 12 route-level `export const maxDuration
//      = 60` exports are stripped. A per-route maxDuration gives
//      each route its own function config fingerprint, and the
//      platform stopped merging those into the shared bundle:
//      patchBuild failed with "No more than 12 Serverless Functions
//      can be added to a Deployment on the Hobby plan" (12
//      custom-config routes + the default bundle > 12). With Fluid
//      compute the project default timeout is 300 s, so the default
//      is a strict upgrade over the 60 s pin for every stripped
//      route. Exact substring swaps — the two routes whose ceiling
//      had an explanatory comment (stream, mail) lose the comment
//      with it so the code does not lie.
//   4. v220.2 hotfix — the v220 payload tar accidentally shipped
//      ~68 MB of workspace artifacts that v219's packaging excluded
//      (upload/, download/, db/ with its .bak files, tool-results/,
//      prisma/db/ custom.db, a stray --width tar artifact).
//      Turbopack's whole-project output tracing pulls them into
//      EVERY route's trace, pushing each heavy route from ~198 MB to
//      ~263 MB — over the platform's 225 MB function-isolation
//      threshold — so every route became its own Serverless
//      Function and patchBuild failed with "No more than 12
//      Serverless Functions can be added to a Deployment on the
//      Hobby plan". Deleting them on the builder restores the v219
//      trace profile (heavy routes ~199–203 MB, union ~217 MB →
//      merged into a few functions). VERCEL-BUILDS ONLY: local/dev
//      trees legitimately keep db/ (sqlite dev store), upload/ and
//      download/ — this step must never run on a developer's
//      workspace (guarded by the VERCEL env var, same gate
//      ensure-seed.mjs uses).
function normalizeTree() {
  const staleMiddleware = join(REPO, 'src', 'middleware.ts')
  if (existsSync(staleMiddleware)) {
    rmSync(staleMiddleware)
    console.log('[normalize-tree] normalize: removed deprecated src/middleware.ts (src/proxy.ts supersedes it)')
  }
  // v220.2 hotfix (item 4 above): VERCEL-gated junk removal. rm-once
  // semantics (idempotent — a second run finds nothing to delete).
  // None of these are read by server code on the platform: production
  // runs Postgres (DATABASE_URL), public/ assets ship separately, and
  // ensure-seed.mjs already skips creating the sqlite seed on Vercel.
  if (process.env.VERCEL) {
    const buildJunk = [
      ['upload (workspace artifacts, 23 MB)', 'upload'],
      ['download (workspace deliverables, 31 MB)', 'download'],
      ['db (dev sqlite + .bak files, 9 MB)', 'db'],
      ['tool-results (3 MB)', 'tool-results'],
      ['prisma/db/custom.db (sqlite seed — Postgres on the platform)', join('prisma', 'db', 'custom.db')],
      ['--width (tar artifact)', '--width'],
    ]
    for (const [label, rel] of buildJunk) {
      const p = join(REPO, rel)
      if (existsSync(p)) {
        rmSync(p, { recursive: true, force: true })
        console.log(`[normalize-tree] normalize: build-junk removed (${label})`)
      }
    }
  }
  // v220.1 hotfix (item 3 above): one patchFile per route — stream and
  // mail lose comment+export in one block; the other ten lose the bare
  // export line. patchFile is exact-substring and idempotent, so a
  // second run on an already-normalized tree is a no-op.
  const maxDurationStrip = [
    ['stream', [['// v206: Hobby-safe ceiling. The stream closes itself at ~45 s via the\n// `bye` event so the function NEVER hits the wall clock — the client\n// reconnects cleanly instead of seeing a hard drop.\nexport const maxDuration = 60\n', '']]],
    ['mail', [["// v211: this is the heaviest data route on the platform (it materializes\n// up to 100 full-evidence records + regex IOC extraction). Without an\n// explicit maxDuration it ran on the 10 s serverless default and cold\n// isolates 504'd — while the client swallowed the failure behind a\n// spinner that can never error out.\nexport const maxDuration = 60\n", '']]],
    ['ai', [['export const maxDuration = 60\n', '']]],
    ['ai-assist', [['export const maxDuration = 60\n', '']]],
    ['tutor/voice', [['export const maxDuration = 60\n', '']]],
    ['tutor/stream', [['export const maxDuration = 60\n', '']]],
    ['tutor/ask', [['export const maxDuration = 60\n', '']]],
    ['world-watch', [['export const maxDuration = 60\n', '']]],
    ['interview', [['export const maxDuration = 60\n', '']]],
    ['interview/voice', [['export const maxDuration = 60\n', '']]],
    ['interview/transcribe', [['export const maxDuration = 60\n', '']]],
    ['interview/room', [['export const maxDuration = 60\n', '']]],
  ]
  for (const [r, pairs] of maxDurationStrip) {
    const p = join(REPO, 'src', 'app', 'api', 'soc', ...r.split('/'), 'route.ts')
    if (patchFile(p, pairs)) {
      console.log(`[normalize-tree] normalize: maxDuration=60 export stripped (${r}/route.ts) — the Fluid 300 s default applies`)
    }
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
  ])) console.log('[normalize-tree] normalize: engine badge relabeled to "Engine ON" (soc-app.tsx)')
  if (patchFile(join(REPO, 'src', 'components', 'soc', 'home-view.tsx'), [
    ["(streamOnline ? 'Online-live' :", "(streamOnline ? 'Engine ON · live' :"],
    ["'Online-live — the platform pushes new alerts and network telemetry over a server-sent stream in real time. No refresh needed.'",
     "'Engine ON — serverless detection engine live: the platform pushes new alerts and network telemetry over a server-sent stream in real time. No refresh needed.'"],
  ])) console.log('[normalize-tree] normalize: home status chip relabeled to "Engine ON" (home-view.tsx)')
  console.log('[normalize-tree] normalize layer applied (idempotent no-op on the normalized tree)')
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
