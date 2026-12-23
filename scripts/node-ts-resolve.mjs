// ============================================================
// node-ts-resolve.mjs — ESM resolve hook for the detection engine
// under plain Node.js (the "any environment" runtime fallback).
//
// WHY: the engine (mini-services/soc-engine/index.ts) and the shared
// pure library it imports (src/lib/soc/shared/*) are TypeScript with
// BUNDLER-style extensionless relative imports ('./outbox',
// '../../src/lib/soc/shared/ids'). Bun and the Next bundler resolve
// those natively; Node ESM does NOT — it requires fully-specified
// specifiers and would die with ERR_MODULE_NOT_FOUND on every import.
//
// Node >= 23.6 (and 22.6+ behind --experimental-strip-types) can strip
// types from .ts files itself — it just can't FIND them extensionless.
// This hook closes that gap: for relative specifiers it tries
//   <specifier> → <specifier>.ts → <specifier>.tsx → .js→.ts
//   → <specifier>/index.ts
// and hands the first existing candidate to Node's own resolver, so
// Node still picks the correct module format (module-typescript,
// strip-types) for each file. Bare specifiers (socket.io, node:*)
// pass through untouched.
//
// Registered by scripts/node-ts-register.mjs (the --import preload)
// from scripts/engine-supervisor.mjs whenever the engine must run on
// Node instead of Bun. No bundler, no build step, no tsc — the engine
// still runs from source, single-sourced with the platform.
// ============================================================

import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

function candidatesFor(specifier, fromDir) {
  const tries = [
    join(fromDir, specifier), // exact (real .ts entry, or an extensioned import)
    join(fromDir, `${specifier}.ts`),
    join(fromDir, `${specifier}.tsx`),
    join(fromDir, specifier.replace(/\.js$/, '.ts')), // TS-style ".js" specifiers
    join(fromDir, specifier.replace(/\.mjs$/, '.mts')),
    join(fromDir, specifier, 'index.ts'),
  ]
  return [...new Set(tries)]
}

export async function resolve(specifier, context, nextResolve) {
  // Only rewrite RELATIVE specifiers ('./x', '../x'). Absolute URLs,
  // bare packages and node: builtins go to Node untouched.
  const isRelative = specifier.startsWith('./') || specifier.startsWith('../')
  if (!isRelative || !context.parentURL) {
    return nextResolve(specifier, context)
  }
  const fromDir = dirname(fileURLToPath(context.parentURL))
  for (const candidate of candidatesFor(specifier, fromDir)) {
    if (!existsSync(candidate)) continue
    try {
      return await nextResolve(candidate, context)
    } catch {
      // exists but Node refused it (odd format?) — keep trying, then
      // fall through to the original specifier for a real error.
    }
  }
  return nextResolve(specifier, context)
}
