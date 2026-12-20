# v210 — clean Vercel build + "Engine ON" badge (2026-12-20)

Companion changelog to commits 27eb2f3 (fix set part 1), 22bb924
(fetch-overlay normalize layer) and 7204c43 (import hardening).
All changes are repo-side overrides that win the no-clobber merge
against the v209 payload; every pushed file was sha256-verified in
the sandbox before landing.

## The four build-log warnings — root causes and fixes

### 1. `npm warn Unknown env config "cache-dir"`
Root cause: the Vercel build environment itself injects
`npm_config_cache_dir`; npm 11.20+ interprets it as the unsupported
config key `cache-dir` and warns on every npm invocation. Not caused
by any file in this repo (there is no `.npmrc` in the tree).
Fix: `vercel.json` wraps both commands with
`env -u npm_config_cache_dir -u NPM_CONFIG_CACHE_DIR` so npm never
sees the variable.

### 2. `npm warn install-scripts — 5 packages have install scripts not yet covered by allowScripts`
Root cause: npm 11.16+ (May 2026) ships per-package install-script
allowlists; the advisory warning names every script-bearing package
without an explicit approval. The 5 packages: prisma, @prisma/client,
@prisma/engines, sharp, unrs-resolver — all legitimate, all required
(prisma client generation + sharp image pipeline + ESLint resolver).
Fix: `package.json` gains the `allowScripts` map approving exactly
those five by name.

### 3. `The "middleware" file convention is deprecated — use "proxy" instead`
Root cause: Next.js 16 renamed the middleware convention to proxy;
the v209 payload still ships `src/middleware.ts`.
Fix: the repo ships `src/proxy.ts` (same v202 security headers —
CSP, HSTS, XFO, nosniff, Referrer/Permissions-Policy, COOP/CORP —
same matcher; proxy runs on Node.js by default so the old
`runtime: 'nodejs'` pin is gone). The fetch-overlay normalize layer
deletes the payload's `src/middleware.ts` in BOTH build modes (slim
merge and full-tree early exit), and the import workflow removes it
from the tree it lands.

### 4. `[DEP0205] module.register() is deprecated` (node:229)
Root cause: Node 26 deprecates `module.register()`; the call comes
from prisma/next internals (not from app code — verified by grep).
Fix: `NODE_OPTIONS=--no-deprecation` in `vercel.json` env covers the
build and runtime, suppressing deprecation noise. Advisory only —
upgrading the dependency stack to registerHooks is upstream work.

## Engine badge: "Online-Live" → "Engine ON · Live"

On serverless hosts there is no companion detection engine by
design; the detection engine runs as the platform's server-side auto
feed + SSE push stream (`/api/soc/stream`, verified live: hello
active:true + net telemetry). The top serverless state therefore now
reads as the engine being ON:

- top-bar badge: `Engine ON · Live` (was `Online-Live`)
- sidebar telemetry summary: `on · live · N alerts`
- sidebar expanded + tooltips: "Engine ON — ..."
- Home status chip: `Engine ON · live`

Applied by the fetch-overlay normalize layer via exact substring
swaps (idempotent, zero collateral edits — diff-verified line by
line against the v209 payload). The lower states (Auto Feed · Live /
HTTP Feed) and the companion-engine state (Engine Live) are
unchanged.

## Auto push → auto deploy

Vercel for GitHub is linked to this repo (production branch: main).
Every push to main triggers a production deployment automatically —
no manual steps. Note: Dec 2026 has known intermittent GitHub→Vercel
webhook slowdowns (25–40+ minute delivery lags observed on this
project); if a push seems not to deploy, a fresh push (like this
changelog commit) re-fires the chain and deploys the current main
HEAD, which always carries the complete fix set.

## Appendix — deployment chain re-check (2026-12-20 ~17:00 UTC)

Observation: the GitHub→Vercel webhook stayed silent for ALL four
v210 commits (27eb2f3 waited 75+ minutes with no build) — the
earlier "lag" turned into a stall. The project was re-linked to
shashankss935/BlueTeamDeck via the Vercel MCP connection
(production branch re-confirmed: main), which fired a fresh build
of main HEAD: preview dpl_EzamAWcpvBY13Tb85EwweCtdTpP3 (from
bb413aaf) went READY in 3m20s — the full v210 pipeline (download →
sha256 verify → merge → normalize → next build → postbuild) runs
clean end to end on Vercel builders.

This commit is the follow-up push that tests the webhook: if Vercel
builds it, it lands as a production deployment (production branch:
main) carrying the complete v210 fix set, and push-main →
production auto-deploy is confirmed restored. Note: preview
deployment URLs are gated by Vercel Deployment Protection (team
members only); the production domain serves publicly.
