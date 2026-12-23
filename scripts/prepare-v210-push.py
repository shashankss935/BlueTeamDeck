#!/usr/bin/env python3
"""v210 fix-set builder for BlueTeamDeck.

Builds the 5 repo files that fix the Vercel build warnings + relabel the
top serverless engine state to "Engine ON", all byte-surgically from
verbatim base texts:

  package.json   <- v209 payload + allowScripts approvals (npm 11.16+)
  vercel.json    <- env -u cache-dir wrappers + NODE_OPTIONS=--no-deprecation
  src/proxy.ts   <- payload src/middleware.ts migrated to the Next 16 proxy
  scripts/fetch-overlay.mjs <- on-main version + normalize layer (both modes)
  btd-import-v209-workflow-source.yml <- on-main version + never land middleware.ts
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys

STAGE = '/home/z/my-project/overlay-v209/stage'
OUT = '/home/z/my-project/v210-out'

# ---------------------------------------------------------------- bases ----

# Exact on-main text of scripts/fetch-overlay.mjs (v209-parts version,
# git blob 671dfcff1ceba03f8a4d7776e8ad095b59dc0ce9)
FETCH_BASE = r'''#!/usr/bin/env node
// ============================================================
// fetch-overlay.mjs — bootstrap the full BlueTeamDeck v209 source
// tree on remote builders (Vercel) while GitHub `main` is still slim.
//
// Why: main carries only the build-critical text files (configs,
// deploy scripts, prisma schema, src/lib/db.ts) because the bulk of
// src/ + public/ cannot be pushed through the GitHub API from the
// sandbox (App token lacks workflows/content size constraints).
// The bulk travels as 4 SHA-256-pinned parts on the project's public
// transport site (btd-v209-part-00..03, concat -> verified tar).
//
// Behaviour:
//   • NO-OP as soon as the tree is complete (src/app/layout.tsx
//     exists) — self-disabling, so once the one-shot full-tree
//     import runs (btd-import-v209.yml) and main is complete,
//     this step never downloads anything again.
//   • no-clobber merge copy — files already on disk are NEVER
//     overwritten: the repo checkout always wins over the payload.
//   • 5 hard sha256 pins (4 parts + concatenated tar); hard failure
//     with a clear message if the transport site is unreachable or
//     a hash drifts (no silent fallback to a half-built app).
// ============================================================

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))
const COMPLETE = join(REPO, 'src', 'app', 'layout.tsx')

// v209 payload coordinates — the transport site serves the payload
// as 4 pinned parts. Overridable for testing via env.
const BASE = process.env.BTD_PARTS_BASE || 'https://btd-src-overlay-poth.zai-ai.site'
const TAR_SHA256 = process.env.BTD_TAR_SHA256 || '49e997a3557ee0a0fdd32e2f73e1672faaa81cb17b4e5e4232ebe22d4d7c93c3'
const PARTS = [
  ['btd-v209-part-00', '1769f2192b4a927691102d5b1ff1aa466f22d11369e8f8730a1e01a992763b2a'],
  ['btd-v209-part-01', '4dc26f96a0cd175f44d755917cc2e13624dd2979c01a3b3491c5059e47caae51'],
  ['btd-v209-part-02', '8bed5e288f63a7ab1beedd7c578835a939c348b33169d819204d3a890f4e0695'],
  ['btd-v209-part-03', '9e9bbc84fe4f0d17fd54c90fc54e573def7fc9c45e29fff2e8bc4899f20fbbe4'],
]

if (existsSync(COMPLETE)) {
  console.log('[fetch-overlay] src/app/layout.tsx present — full tree, skipping')
  process.exit(0)
}

console.log('[fetch-overlay] slim tree detected — fetching v209 payload parts')

const dir = mkdtempSync(join(tmpdir(), 'btd-overlay-'))
const tgz = join(dir, 'btd-v209-complete.tar.gz')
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
      console.error('[fetch-overlay] The v209 payload is the public source transport for slim-main builds;')
      console.error('[fetch-overlay] check the transport site status or run the full-tree import (see btd-import-v209.yml).')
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
console.log('[fetch-overlay] full v209 tar verified — unpacking (repo files win)')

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
  console.error('[fetch-overlay] FATAL: unpack did not produce src/app/layout.tsx — v209 payload is broken')
  process.exit(1)
}
console.log('[fetch-overlay] full source tree in place')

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
'''

# Exact on-main text of btd-import-v209-workflow-source.yml
WF_BASE = r'''name: BlueTeamDeck v209 full import

# Lands the complete SHA-256-verified v209 payload (1176 files, hosted on
# the transport site) into main as ONE normal commit:
#   - 5 pinned SHA-256 hashes (4 parts + full tar), hard-fail on mismatch;
#   - no-clobber merge copy: files already on main always WIN;
#   - guarded one-shot: skips itself once src/app/layout.tsx exists.
# v209 = the audited v208 tree + the verified 50-file fix set: full
# BlueTeamDeck rebrand, deterministic cross-instance alert feed,
# EROFS-safe IOC key store, 60 s maxDuration caps, seed schema sync.
# Round-trip verified before hosting: 1176/1176 files byte-identical,
# db/custom.db carries all 21 Prisma tables.
# After this commit main is complete, scripts/fetch-overlay.mjs
# self-disables, and builds are GitHub-only forever (the Dec-19
# overlay-sha-drift build failure class is eliminated).

on:
  push:
    branches: [main]
  workflow_dispatch: {}

permissions:
  contents: write

concurrency:
  group: btd-import-v209
  cancel-in-progress: true

jobs:
  import:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - name: Checkout main
        uses: actions/checkout@v4
        with:
          ref: main
          fetch-depth: 0

      - name: Skip if main is already complete
        run: |
          set -euo pipefail
          if [ -f src/app/layout.tsx ]; then
            echo "src/app/layout.tsx present — full tree already on main, nothing to import."
            exit 0
          fi

      - name: Download and verify payload parts
        env:
          B: https://btd-src-overlay-poth.zai-ai.site
          TAR_SHA256: 49e997a3557ee0a0fdd32e2f73e1672faaa81cb17b4e5e4232ebe22d4d7c93c3
        run: |
          set -euo pipefail
          sha() { echo "$2  $1" | sha256sum -c -; }
          dl() {  # dl <name> <sha256>
            curl -fSL --retry 5 --retry-delay 10 -o "$1" "$B/$1"
            sha "$1" "$2"
          }
          dl btd-v209-part-00 1769f2192b4a927691102d5b1ff1aa466f22d11369e8f8730a1e01a992763b2a
          dl btd-v209-part-01 4dc26f96a0cd175f44d755917cc2e13624dd2979c01a3b3491c5059e47caae51
          dl btd-v209-part-02 8bed5e288f63a7ab1beedd7c578835a939c348b33169d819204d3a890f4e0695
          dl btd-v209-part-03 9e9bbc84fe4f0d17fd54c90fc54e573def7fc9c45e29fff2e8bc4899f20fbbe4
          cat btd-v209-part-00 btd-v209-part-01 btd-v209-part-02 btd-v209-part-03 > btd-v209-complete.tar.gz
          sha btd-v209-complete.tar.gz "$TAR_SHA256"

      - name: Unpack payload
        run: |
          set -euo pipefail
          mkdir -p /tmp/stage && tar -xzf btd-v209-complete.tar.gz -C /tmp/stage
          N=$(find /tmp/stage -type f | wc -l)
          echo "payload unpacked: $N files"
          [ "$N" -ge 1176 ] || { echo "UNPACK COUNT TOO LOW ($N < 1176)"; exit 1; }
          test -f /tmp/stage/package.json || { echo "package.json missing at payload root"; exit 1; }
          test -f /tmp/stage/src/app/layout.tsx || { echo "MARKER src/app/layout.tsx missing"; exit 1; }

      - name: Merge-copy into checkout (repo files win)
        run: |
          set -euo pipefail
          cd /tmp/stage
          find . -type f | while read -r f; do
            rel="${f#./}"
            if [ -e "$GITHUB_WORKSPACE/$rel" ]; then
              continue
            fi
            mkdir -p "$GITHUB_WORKSPACE/$(dirname "$rel")"
            cp "$f" "$GITHUB_WORKSPACE/$rel"
            echo "added $rel"
          done

      - name: Commit and push
        run: |
          set -euo pipefail
          cd "$GITHUB_WORKSPACE"
          git config user.name "BlueTeamDeck Import"
          git config user.email "import@blueteamdeck.local"
          git add -A -f
          if git diff --cached --quiet; then
            echo "nothing to import — tree already complete"
            exit 0
          fi
          N=$(git diff --cached --name-only | wc -l)
          echo "importing $N files"
          git commit -q -m "BlueTeamDeck v209: complete project import (1176 files)

          Lands the SHA-256-verified v209 payload (transport-site hosted)
          into git on main: src (466), scripts (497), tests (157), public
          (13), docs (8), mini-services/soc-engine (8), prisma (schema +
          seeded db), db/custom.db, examples (2), 2 .github workflows and
          20 root configs.

          Excluded by design: .env (secrets), node_modules, download/,
          upload/, db-backups/, .merge-backup/, tool-results/, .zscripts/,
          *.bak, *.pyc, stray --width, all >100 MB blobs.

          Repo files were never overwritten (no-clobber merge, repo wins)."
          for i in 1 2 3 4 5; do
            if git pull --rebase origin main; then break; fi
            sleep 5
          done
          git push origin main
          echo IMPORT-PUSH-DONE
'''


def rep1(text, needle, repl, label):
    """Replace exactly-once, assert count==1."""
    n = text.count(needle)
    assert n == 1, f"{label}: expected 1 occurrence, found {n}"
    return text.replace(needle, repl, 1)


def build_all():
    os.makedirs(f'{OUT}/scripts', exist_ok=True)
    os.makedirs(f'{OUT}/src', exist_ok=True)

    # ------------------------------------------------------ package.json ----
    pkg = open(f'{STAGE}/package.json', 'rb').read().decode('utf-8')
    assert pkg.endswith('}'), 'payload package.json must end with } (no trailing newline)'
    needle = '  "private": true,\n'
    ins = ('  "private": true,\n'
           '  "allowScripts": {\n'
           '    "@prisma/client": true,\n'
           '    "@prisma/engines": true,\n'
           '    "prisma": true,\n'
           '    "sharp": true,\n'
           '    "unrs-resolver": true\n'
           '  },\n')
    pkg_new = rep1(pkg, needle, ins, 'package.json allowScripts')
    json.loads(pkg_new)  # validate
    open(f'{OUT}/package.json', 'w', encoding='utf-8').write(pkg_new)

    # ------------------------------------------------------- vercel.json ----
    vc = open(f'{STAGE}/vercel.json', 'rb').read().decode('utf-8')
    trailing_nl = vc.endswith('\n')
    vc_new = ('{\n'
              '  "$schema": "https://openapi.vercel.sh/vercel.json",\n'
              '  "installCommand": "env -u npm_config_cache_dir -u NPM_CONFIG_CACHE_DIR npm install",\n'
              '  "buildCommand": "env -u npm_config_cache_dir -u NPM_CONFIG_CACHE_DIR npm run build",\n'
              '  "env": {\n'
              '    "NODE_OPTIONS": "--no-deprecation"\n'
              '  }\n'
              '}')
    vc_new += '\n' if trailing_nl else ''
    json.loads(vc_new)  # validate
    open(f'{OUT}/vercel.json', 'w', encoding='utf-8').write(vc_new)

    # -------------------------------------------------------- src/proxy.ts ----
    mw = open(f'{STAGE}/src/middleware.ts', 'rb').read().decode('utf-8')
    p = mw
    p = rep1(
        p,
        '// middleware.ts — v202 security hardening for the public web.',
        '// proxy.ts — v202 security hardening for the public web.\n'
        '// (v210: renamed from middleware.ts — Next.js 16 deprecated the\n'
        '//  "middleware" file convention in favour of "proxy", and the\n'
        '//  per-request runtime pin went with it: proxy runs on Node.js\n'
        '//  by default, exactly what this header-only function wants.)',
        'proxy header')
    p = rep1(p, 'One middleware, applied to every request:', 'One proxy, applied to every request:', 'proxy wording')
    p = rep1(p, 'export function middleware(req: NextRequest) {', 'export function proxy(req: NextRequest) {', 'proxy fn')
    p = rep1(
        p,
        '  // Node.js runtime (Next 15.5+/16): header-only work, no Edge APIs — and\n'
        '  // the deprecated Edge runtime is rejected for anonymous/temporary Vercel\n'
        '  // deployments ("The Edge runtime is deprecated and cannot be used for\n'
        '  // anonymous deployments", 2026-12-14). Identical behavior when\n'
        '  // self-hosted.\n'
        "  runtime: 'nodejs',\n",
        '  // v210: Next.js 16 proxy is Node.js-only by default — the old\n'
        '  // `runtime: \'nodejs\'` pin went away with the middleware->proxy\n'
        '  // rename.\n',
        'proxy runtime block')
    open(f'{OUT}/src/proxy.ts', 'w', encoding='utf-8').write(p)

    # ------------------------------------------- scripts/fetch-overlay.mjs ----
    f = FETCH_BASE
    f = rep1(
        f,
        '//   • no-clobber merge copy — files already on disk are NEVER\n'
        '//     overwritten: the repo checkout always wins over the payload.\n',
        '//   • no-clobber merge copy — files already on disk are NEVER\n'
        '//     overwritten: the repo checkout always wins over the payload.\n'
        '//   • v210 normalize layer (runs in BOTH modes): removes the payload\'s\n'
        '//     deprecated src/middleware.ts (repo\'s src/proxy.ts supersedes it —\n'
        '//     Next 16 renamed the middleware convention to proxy) and relabels\n'
        '//     the top serverless engine state to "Engine ON · Live" (exact\n'
        '//     substring swaps, idempotent).\n',
        'fetch header bullet')
    f = rep1(
        f,
        "import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'",
        "import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'",
        'fetch import rmSync')
    f = rep1(
        f,
        "if (existsSync(COMPLETE)) {\n"
        "  console.log('[fetch-overlay] src/app/layout.tsx present — full tree, skipping')\n"
        '  process.exit(0)\n'
        '}',
        "if (existsSync(COMPLETE)) {\n"
        "  console.log('[fetch-overlay] src/app/layout.tsx present — full tree, skipping')\n"
        '  normalizeTree()\n'
        '  process.exit(0)\n'
        '}',
        'fetch early-exit normalize')
    f = rep1(
        f,
        "console.log('[fetch-overlay] full source tree in place')",
        "console.log('[fetch-overlay] full source tree in place')\n\nnormalizeTree()",
        'fetch post-merge normalize')
    f += r'''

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
'''
    open(f'{OUT}/scripts/fetch-overlay.mjs', 'w', encoding='utf-8').write(f)

    # --------------------------------- btd-import-v209-workflow-source.yml ----
    wf = rep1(
        WF_BASE,
        '            echo "added $rel"\n          done\n',
        '            echo "added $rel"\n'
        '          done\n'
        '          # v210: the payload\'s src/middleware.ts is superseded by the\n'
        '          # repo\'s src/proxy.ts (Next 16 proxy convention) — never land it.\n'
        '          rm -f "$GITHUB_WORKSPACE/src/middleware.ts"\n',
        'workflow rm middleware')
    open(f'{OUT}/btd-import-v209-workflow-source.yml', 'w', encoding='utf-8').write(wf)
    print('[build] all 5 files written to', OUT)


def git_blob_sha(path):
    data = open(path, 'rb').read()
    h = hashlib.sha1()
    h.update(f'blob {len(data)}\0'.encode())
    h.update(data)
    return h.hexdigest()


def verify():
    print('\n[verify] node --check on fetch-overlay.mjs:')
    r = subprocess.run(['node', '--check', f'{OUT}/scripts/fetch-overlay.mjs'],
                        capture_output=True, text=True)
    assert r.returncode == 0, f'node --check failed: {r.stderr}'
    print('  OK')

    print('[verify] proxy.ts sanity:')
    p = open(f'{OUT}/src/proxy.ts', encoding='utf-8').read()
    assert p.count('export function proxy(') == 1
    assert "  runtime: 'nodejs',\n" not in p  # the executable config line must be gone
    assert "matcher: '/((?!_next/static).*)'" in p
    assert 'export const config' in p
    print('  OK (proxy fn, no runtime pin, matcher intact)')

    print('[verify] package.json / vercel.json JSON valid:', end=' ')
    json.load(open(f'{OUT}/package.json'))
    json.load(open(f'{OUT}/vercel.json'))
    print('OK')

    print('[verify] sha256 + git blob sha for the 5 output files:')
    for rel in ['package.json', 'vercel.json', 'src/proxy.ts',
                'scripts/fetch-overlay.mjs', 'btd-import-v209-workflow-source.yml']:
        path = f'{OUT}/{rel}'
        b = git_blob_sha(path)
        s = hashlib.sha256(open(path, 'rb').read()).hexdigest()
        print(f'  {rel}\n    sha256 {s}\n    blob   {b}')


def simulate():
    print('\n[sim] slim-mode end-to-end test (local parts, no network):')
    T = '/tmp/btd-test-v210'
    shutil.rmtree(T, ignore_errors=True)
    os.makedirs(f'{T}/scripts')
    os.makedirs(f'{T}/src')
    shutil.copy(f'{OUT}/scripts/fetch-overlay.mjs', f'{T}/scripts/fetch-overlay.mjs')
    shutil.copy(f'{OUT}/src/proxy.ts', f'{T}/src/proxy.ts')
    # mirror the real slim-main repo state: package.json + vercel.json are
    # repo files (v210 versions) and must WIN over the payload copies
    shutil.copy(f'{OUT}/package.json', f'{T}/package.json')
    shutil.copy(f'{OUT}/vercel.json', f'{T}/vercel.json')
    env = dict(os.environ, BTD_OVERLAY_FILE='/home/z/my-project/overlay-v209')
    r = subprocess.run(['node', 'scripts/fetch-overlay.mjs'], cwd=T, env=env,
                        capture_output=True, text=True)
    out = r.stdout + r.stderr
    print(out)
    assert r.returncode == 0, 'slim-mode run failed'
    assert '[fetch-overlay] full source tree in place' in out
    assert 'normalize: removed deprecated src/middleware.ts' in out
    assert 'normalize: engine badge relabeled' in out
    assert 'normalize: home status chip relabeled' in out
    assert not os.path.exists(f'{T}/src/middleware.ts'), 'middleware.ts must be gone'
    assert os.path.exists(f'{T}/src/app/layout.tsx'), 'layout.tsx must exist'

    soc = open(f'{T}/src/components/soc/soc-app.tsx', encoding='utf-8').read()
    assert "? 'Engine ON · Live' :" in soc
    assert "? 'Online-Live' :" not in soc
    assert 'Engine ON — serverless detection engine live: the platform detection brain' in soc
    assert 'Engine ON: the serverless detection brain' in soc
    assert '>on · live · <span className="font-mono">' in soc
    assert 'Engine ON — the platform detection brain ticks server-side and PUSHES' in soc
    hv = open(f'{T}/src/components/soc/home-view.tsx', encoding='utf-8').read()
    assert "(streamOnline ? 'Engine ON · live' :" in hv
    assert "'Online-live — the platform pushes new alerts" not in hv
    print('[sim] badge relabels verified in merged tree')

    # diff scope: only the intended hunks may differ vs payload originals
    for rel in ['src/components/soc/soc-app.tsx', 'src/components/soc/home-view.tsx']:
        r = subprocess.run(['diff', '-U0', f'{STAGE}/{rel}', f'{T}/{rel}'],
                            capture_output=True, text=True)
        changed = [ln for ln in r.stdout.splitlines()
                   if (ln.startswith('+') or ln.startswith('-'))
                   and not ln.startswith('+++') and not ln.startswith('---')]
        assert changed, f'{rel}: expected label diffs'
        for ln in changed:
            ok = ('Online-live' in ln or 'online-live' in ln or 'Online-Live' in ln
                  or 'Engine ON' in ln or 'on · live ·' in ln)
            assert ok, f'{rel}: UNEXPECTED change: {ln[:140]}'
        print(f'[sim] {rel}: {len(changed)} changed lines, all label-only')
    # proxy.ts must be the repo one (no-clobber)
    assert open(f'{T}/src/proxy.ts', encoding='utf-8').read() == \
        open(f'{OUT}/src/proxy.ts', encoding='utf-8').read()
    # package.json must be the repo one (with allowScripts)
    assert json.load(open(f'{T}/package.json')).get('allowScripts')
    print('[sim] no-clobber verified: repo proxy.ts + package.json won')

    print('\n[sim] full-tree idempotence re-run:')
    r = subprocess.run(['node', 'scripts/fetch-overlay.mjs'], cwd=T, env=env,
                        capture_output=True, text=True)
    out = r.stdout + r.stderr
    print(out)
    assert r.returncode == 0
    assert 'full tree, skipping' in out
    assert 'normalize:' not in out, 'second run must be a no-op'
    soc2 = open(f'{T}/src/components/soc/soc-app.tsx', encoding='utf-8').read()
    assert soc2 == soc, 'idempotence broken: soc-app.tsx changed on re-run'
    print('[sim] PASS: second run is a pure no-op')


if __name__ == '__main__':
    build_all()
    verify()
    simulate()
    print('\nALL CHECKS PASSED')
