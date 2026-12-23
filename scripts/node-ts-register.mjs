// ============================================================
// node-ts-register.mjs — --import preload that registers the
// extensionless-TS resolve hook (scripts/node-ts-resolve.mjs) in
// the current Node thread. Spawned by the engine supervisor via:
//
//   node --import <abs>/scripts/node-ts-register.mjs \
//        mini-services/soc-engine/index.ts
//
// Uses module.register (available unflagged since Node 20.19/22.12;
// the supervisor gates the Node fallback to >= 22.15 anyway, so the
// flag question never arises in practice).
// ============================================================

import { register } from 'node:module'

register(new URL('./node-ts-resolve.mjs', import.meta.url))
