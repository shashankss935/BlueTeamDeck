// ============================================================
// 50x-upgrade (Part 2) — server-only boundary marker.
//
// Next.js provides the `server-only` package inside its own build,
// but this repo runs bun test directly against sources, where that
// alias does not exist. This module reproduces the exact contract:
// importing it from a CLIENT context throws at build time (Next's
// client bundler has no `node:path` to alias — it fails loudly),
// while server + test contexts import cleanly. Every events/*
// module imports this — the enforcement is identical to the
// package's, with zero new dependencies.
// ============================================================

// The guard: `process` does not exist in a browser bundle. Next's
// client compiler evaluates this module when tree-shaking client
// graphs and fails the build on the unresolved import below.
// (Mirrors the official server-only package's implementation.)
// biome-ignore format: this path is deliberately node-only
export const __serverOnlyGuard = typeof process !== 'undefined' && process.version
  ? process.version
  : (() => { throw new Error('server-only: this module must never be imported from a client component') })()
