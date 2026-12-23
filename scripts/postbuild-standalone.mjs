#!/usr/bin/env node
// ============================================================
// postbuild-standalone.mjs — portable replacement for the Unix-only
//   cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/
// post-build step of `npm run build`.
//
// WHY (v71 any-environment): `cp -r` only exists on Unix-like systems;
// on a plain Windows Node install `npm run build` died AFTER a
// successful `next build`. Node's fs.cpSync does the same job on every
// platform Node runs on. It also FAILS LOUDLY when the standalone
// output is missing (a half-finished build used to produce a
// server.js with no static assets — a server that boots and serves a
// broken page).
// ============================================================

import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))

function mustExist(path, label) {
  if (!existsSync(path)) {
    console.error(`[postbuild] FATAL: ${label} missing at ${path} — did \`next build\` (output: 'standalone') succeed?`)
    process.exit(1)
  }
}

const standalone = join(REPO, '.next', 'standalone')
const staticDir = join(REPO, '.next', 'static')
const publicDir = join(REPO, 'public')

mustExist(join(standalone, 'server.js'), 'standalone server')
mustExist(staticDir, '.next/static')
mustExist(publicDir, 'public')

mkdirSync(join(standalone, '.next'), { recursive: true })
cpSync(staticDir, join(standalone, '.next', 'static'), { recursive: true })
cpSync(publicDir, join(standalone, 'public'), { recursive: true })

console.log('[postbuild] standalone bundle completed: static assets + public copied into .next/standalone')
