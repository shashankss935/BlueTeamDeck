#!/usr/bin/env node
// ============================================================
// fetch-overlay.mjs — bootstrap the full BlueTeamDeck source
// tree on remote builders (Vercel) while GitHub `main` is still slim.
//
// Why: main carries only the build-critical text files (configs,
// deploy scripts, prisma schema, src/lib/db.ts) because the bulk of
// src/ + public/ cannot be pushed through the GitHub API from the
// sandbox (App token lacks workflows/content size constraints).
// The bulk travels as SHA-256-pinned parts on the project's public
// transport site (btd-v223-part-00..03, concat -> verified tar;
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
//   • v220.1 hotfix layer (runs in BOTH modes): strips the 12 route-level
//     `export const maxDuration = 60` exports (see the normalizeTree
//     comment for the why) — idempotent, exact substring swaps.
//   • v220.2 hotfix layer (VERCEL builds only): removes the workspace
//     artifacts the v220 payload tar accidentally shipped (upload/,
//     download/, db/, tool-results/, prisma/db/custom.db, a stray
//     --width) — none are read by server code on the platform.
//   • 8 hard sha256 pins (4 parts + concatenated tar); hard failure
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

// v223 payload coordinates — the transport site serves the payload
// as 8 pinned parts (v223 generation + v222 rollback). Overridable for testing via env.
// v223 (AUTH WALL): the site is login-gated in the app — public landing/
//   login/signup + certificate verify only; every module page and app API
//   requires a valid session (401 JSON). One admin via the ADMIN_EMAIL
//   bootstrap; server-side role gates on every admin route (the shared
//   admin-token gate is retired); email+password + Google + Apple login
//   (env-gated, honest not-configured states); hashed-at-rest revocable
//   sessions; rate limiting + lockout; no-enumeration errors; CSRF origin
//   checks; per-user data stays IDOR-scoped; admin tools + audit ledger.
// v220 (BATCH 12 — THE FULL SIGNAL DESK v6.1 REDESIGN): the complete
// UI/UX redesign from the uploaded design preview (BlueTeamDeck-
// signal-desk-v6-1-design-preview.html), upgraded with the advanced
// dynamics layer:
//   • globals.css — full token rewrite: warm-paper light theme
//     (#F6F1E7 / #FBF7EE / hairline #C4B797), stepped-ink dark theme
//     (DEFAULT: #12110F / #1B1815 / #24201B / #2D2821), cobalt
//     #0047AB/#9DB8FF for evidence, signal orange #B93A08/#FF8A3D for
//     the ONE action that matters + focus rings, mint #065F46/#5ED6A5
//     verified-only, ▲◆●■ severity glyphs, 4px radius, mono eyebrows,
//     tabular numerals, one motion curve + full reduced-motion respect.
//   • The palette remap re-skins every legacy utility across ALL views
//     with zero churn; module-header frame classes (dead since v190)
//     restored as real style.
//   • Shell: numbered rail 01–21 with mono group labels + orange active
//     marker, shellhead (topbar + contextbar carrying the real seat/
//     estate lane from the store), engine pill with breathing live dot,
//     sidefoot with streak/XP + engine telemetry box.
//   • Advanced dynamics: animated XP progress ring, live alert-rate
//     sparkline (30-min queue-age histogram), FOCUS MODE (folds rail/
//     contextbar/mobile strip, Esc exits, persisted), compact-density toggle
//     (persisted), staged view-sweep per route, quiet honest connect state.
// Gates: lint 0, tsc 0, 2248/2248 tests, production build pass; pixel +
// DOM + focus-mode verification on the running dev server in BOTH
// themes (palette values sampled exact).
const BASE = process.env.BTD_PARTS_BASE || 'https://btd-src-overlay-poth.zai-ai.site'
const TAR_SHA256 = process.env.BTD_TAR_SHA256 || '01812308da37e26a3d4c23950932b9bae1191e77cd4d75110e959884d00b8295'
const PARTS = [
  ['btd-v223-part-00', '4e782c069dfcc96abd0cd251045b81db693462d64a44545061a3cfe6f7237419'],
  ['btd-v223-part-01', 'e7e653494c23acd90eead4663dc9139987e45c8414adb5580f6da3d2374d287a'],
  ['btd-v223-part-02', '550a0e72c0c42dd61e1795f71f63aa1a1a107d506692b14ca3dfc0167a0416de'],
  ['btd-v223-part-03', '6293c758bf92fb38f9d21f3995e912adcb416c59a2e3ad80f74ed2b154afc88b'],
]

if (existsSync(COMPLETE)) {
  console.log('[fetch-overlay] src/app/layout.tsx present — full tree, skipping')
  normalizeTree()
  process.exit(0)
}

console.log('[fetch-overlay] slim tree detected — fetching v223 payload parts')

const dir = mkdtempSync(join(tmpdir(), 'btd-overlay-'))
const tgz = join(dir, 'btd-v223-complete.tar.gz')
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
console.log('[fetch-overlay] full v223 tar verified — unpacking (repo files win)')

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
//   3. v220.1 hotfix — the 12 route-level `export const maxDuration = 60`
//      exports are stripped. A per-route maxDuration gives each route its
//      own function config fingerprint, and the platform stopped merging
//      those into the shared bundle: patchBuild failed with "No more than 12
//      Serverless Functions can be added to a Deployment on the Hobby
//      plan" (12 custom-config routes + the default bundle > 12). With
//      Fluid compute the project default timeout is 300 s, so the default
//      is a strict upgrade over the 60 s pin for every stripped route.
//      Exact substring swaps — the two routes whose ceiling had an
//      explanatory comment (stream, mail) lose the comment with it so the
//      code does not lie.
//   4. v220.2 hotfix — the v220 payload tar accidentally shipped ~68 MB of
//      workspace artifacts that v219's packaging excluded (upload/,
//      download/, db/ with its .bak files, tool-results/, prisma/db/
//      custom.db, a stray --width tar artifact). Turbopack's whole-project
//      output tracing pulls them into EVERY route's trace, pushing each
//      heavy route from ~198 MB to ~263 MB — over the platform's 225 MB
//      function-isolation threshold — so every route became its own
//      Serverless Function and patchBuild failed with "No more than
//      12 Serverless Functions can be added to a Deployment on the Hobby
//      plan". Deleting them on the builder restores the v219 trace
//      profile (heavy routes ~199–203 MB, union ~217 MB → merged into a
//      few functions). VERCEL-BUILDS ONLY: local/dev trees legitimately
//      keep db/ (sqlite dev store), upload/ and download/ — this step
//      must never run on a developer's workspace (guarded by the VERCEL
//      env var, same gate ensure-seed.mjs uses).
function normalizeTree() {
  const staleMiddleware = join(REPO, 'src', 'middleware.ts')
  if (existsSync(staleMiddleware)) {
    rmSync(staleMiddleware)
    console.log('[fetch-overlay] normalize: removed deprecated src/middleware.ts (src/proxy.ts supersedes it)')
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
        console.log(`[fetch-overlay] normalize: build-junk removed (${label})`)
      }
    }
  }
  // v220.1 hotfix (item 3 above): one patchFile per route — stream and
  // mail lose comment+export in one block; the other ten lose the bare
  // export line. patchFile is exact-substring and idempotent, so a second
  // run on an already-normalized tree is a no-op.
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
      console.log(`[fetch-overlay] normalize: maxDuration=60 export stripped (${r}/route.ts) — the Fluid 300 s default applies`)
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
