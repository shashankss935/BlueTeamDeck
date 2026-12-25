# RESUME-PUSH-v256 — v256 work → GitHub main push state

Local main carries the complete v256 work (all gates green). The remote
main (60d2cfb) receives it in batches through the GitHub MCP plugin
(push_files — the only authenticated channel; the sandbox has no git
credentials and the repo is private).

## Local commit chain (oldest → newest)

| SHA | Content |
| --- | --- |
| 6875e35 | mirror of remote 9cc1faa (public profile + guest isolation) — tree byte-verified against GitHub blob SHAs |
| cc61543 | mirror of remote 60d2cfb (account/profile isolation) — tree byte-verified against GitHub blob SHAs |
| 6ecb1b0 | gate repair: 2 eslint Link fixes (p/[slug], auth-wall), v199-admin-gate pin refresh, db re-provisioned |
| 866bebb | GuestLink allowedModules enforcement end to end + 10 tests |
| e669834 | multi-actor isolation tests (admin + 2 learners + guest) + fixture-account hiding |
| 23321d4 | live click-through verification script (26/26 pass, 0 console errors) + admin deeplink parity |

## Push batches

**Batch 1 — remote-green essentials (remote lint + stale-pin repair):**
- src/app/p/[slug]/page.tsx (lint fix: `<a>` → `Link`) — PUSHED ✓
- src/components/soc/auth-wall.tsx (lint fix: `<a>` → `Link`) — PUSHED ✓
- tests/v199-admin-gate.test.ts (pins refreshed to the bank() patterns) — PUSHED ✓
- src/lib/soc/deeplink.ts (`admin` deep-link parity) — PUSHED ✓
- tests/profile-isolation-multiactor-v256.test.ts — PUSHED ✓

**Batch 2 — allowedModules feature core (server-side, self-contained):**
- src/lib/soc/auth.ts (Actor.guestAllowedModules, re-read per request)
- src/lib/soc/guest.ts (GUEST_LIMITABLE_MODULES + normalize/parse + create/list)
- src/lib/soc/request-guard.ts (GUEST_MODULE_OF_ROUTE + guard 403)
- src/app/api/soc/action/route.ts (per-action module enforcement)
- src/lib/soc/actor-page.ts (allowedModules carry)
- src/app/api/soc/auth/route.ts (actorView surfaces the allowlist)
- src/app/api/soc/admin/console/route.ts (allowedModules pass-through + fixturesHidden)

**Batch 3 — REMAINING (next session):**
- src/components/soc/admin-console.tsx (Limit-modules input + per-link limits + fixtures note)
- src/components/soc/soc-app.tsx (honest banner when a link is limited)
- src/store/soc-client.ts (user type: guestAllowedModules)
- tests/guest-allowed-modules-v256.test.ts (pins the Batch-3 UI — push last)
- scripts/verify-profile-guest-v256.mjs (verification script — cosmetic to remote gates)

Batch 3 is safe to defer: the remote tree stays green without it (the
server feature is complete; the UI input + banner + their test follow).
Verification after each batch: compare `git ls-tree HEAD -- <file>` blob
SHAs locally against the remote tree listing via the plugin.

## Gate evidence (local, on the final tree)

- eslint: 0 errors / 0 warnings
- tsc --noEmit: 0 errors
- bun test: 2516 pass / 0 fail (195→197 files, +24 new v256 tests)
- production build: standalone bundle OK (built at 10:06, includes all shipped code)
- live click-through: 26/26 assertions, 0 console/page errors
  (download/verification-v256/ — screenshots + JSON summary)
- admin AI fleet wall (live): anonymous → 401
