#!/usr/bin/env node
// ============================================================
// serve-standalone.mjs — runtime-agnostic launcher for the Next.js
// standalone production server (.next/standalone/server.js).
//
// WHY (v71 any-environment): `npm run start:web` used to hard-code
// `bun --smol .next/standalone/server.js` — fine where Bun is
// installed, a hard stop everywhere else. The standalone server.js is
// plain CommonJS that plain Node runs identically, so:
//
//   • Bun on PATH → `bun --smol` (more frequent GC — keeps the heap
//     low on small-memory hosts/containers);
//   • otherwise   → plain `node`;
//   • overrides: SOC_WEB_CMD (e.g. "node --max-old-space-size=512"),
//     HOSTNAME/PORT flow through to the server as before.
//
// Runs the server as a foreground child and forwards SIGINT/SIGTERM,
// so Ctrl-C behaves exactly like the raw command.
// ============================================================

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = fileURLToPath(new URL('..', import.meta.url))
const SERVER = join(REPO, '.next', 'standalone', 'server.js')

if (!existsSync(SERVER)) {
  console.error('[serve-standalone] FATAL: .next/standalone/server.js not found — run `npm run build` first.')
  process.exit(1)
}

function hasBinary(name) {
  const pathDirs = (process.env.PATH || '').split(':').filter(Boolean)
  return pathDirs.some((dir) => existsSync(join(dir, name)))
}

let argv
if (process.env.SOC_WEB_CMD) {
  // operator override, e.g. SOC_WEB_CMD="node --max-old-space-size=512"
  argv = process.env.SOC_WEB_CMD.split(' ').filter(Boolean)
} else if (hasBinary('bun')) {
  argv = ['bun', '--smol', SERVER]
} else {
  argv = [process.execPath || 'node', SERVER]
}

const env = { ...process.env, NODE_ENV: process.env.NODE_ENV || 'production' }
const child = spawn(argv[0], argv.slice(1), { stdio: 'inherit', env })

console.log(`[serve-standalone] ${argv.join(' ')} (pid ${child.pid})`)
child.on('exit', (code, signal) => {
  if (signal) process.exit(0)
  process.exit(code ?? 0)
})
const forward = (sig) => child.kill(sig)
process.on('SIGINT', () => forward('SIGINT'))
process.on('SIGTERM', () => forward('SIGTERM'))
