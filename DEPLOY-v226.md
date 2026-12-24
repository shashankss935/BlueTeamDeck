# DEPLOY v226 — FIRST PRIORITY BYPASS COMPLETE: FULL TREE PUSHED TO GITHUB, OVERLAY TRANSPORT RETIRED

- Date: 2026-12-24 (Asia/Shanghai)
- Status: **SHIPPING in the one git push this record rides.** This is the
  completion of the mega-prompt's FIRST PRIORITY BYPASS ("push FULL source
  tree to GitHub main and retire overlay transport dependence so builds are
  GitHub-only") — executed via user-supplied fine-grained PAT (Path A of
  DEPLOY-v225.md), a single authenticated `git push` to `main`.
- Deployment deliberately NOT touched this session ("leave deployment from
  now"): production stays v223 `dpl_5qoDBGXc` (READY) until the owner ships
  from GitHub; the transport quota (10.79/10 GB, resets 2027-01-01) is now
  irrelevant — nothing fetches it anymore.

## What ships (one push, three commits)

1. `7364fe0` — overlay retirement part 1:
   - `package.json` build chain now runs `scripts/normalize-tree.mjs`
     (the v210/v220 normalize layer extracted VERBATIM from
     fetch-overlay.mjs — same idempotent product decisions, ZERO network
     code, zero transport parts/pins/URLs).
   - `scripts/normalize-tree.mjs` added (verified no-op on the normalized
     gated tree; eslint 0).
   - README docs-truth fix: `db/custom.db` no longer "ships with the repo"
     — `scripts/ensure-seed.mjs` provisions it on first build, so a fresh
     GitHub clone boots with zero binary database blobs.
   - Logo assets landed on main from branch `assets/logo-final`
     (`docs/design/logo/blueteamdeck-logo.svg` + `README.md` — the locked
     21-tick seal: one signal-orange tick, 20 cobalt, deck cards, B from
     evidence bars, Signal Desk palette).
2. `b7d7e1d` — merge of the remote API-relay history (95 files) into the
   gated full tree. Content-neutral by construction: every common path was
   byte-identical + mode-identical on both sides (git diff showed zero M/D;
   zero mode diffs). Only README.md + package.json needed add/add
   resolution — ours (the v226 retirement superseded the relay's pre-v226
   bytes, which the gated tree had already adopted). The v225 relay commits
   (ca17787..d044c9d) are preserved as ancestors.
3. This commit — `scripts/fetch-overlay.mjs` deleted (the fetcher itself:
   the build can never fetch overlay parts again, unconditionally — not
   merely self-disabling) + this record.

Result: GitHub main carries the complete gated tree — 1,408 tracked files
(all core code, src/, app routes, components, lib, prisma schemas +
migrations, public assets incl. all 8 course PDFs, scripts, tests, config,
package files, both lockfiles, docs, deploy records, logo assets).
(Count arithmetic: 1,405 before v226 + normalize-tree.mjs + 2 logo files
- fetch-overlay.mjs + this record = 1,408.)

## Overlay retirement proof (raw)

- `package.json` build: `node scripts/normalize-tree.mjs && node
  scripts/ensure-seed.mjs && next build && node scripts/postbuild-
  standalone.mjs` — no fetch step exists anywhere in the chain.
- `scripts/normalize-tree.mjs` contains zero network APIs, zero transport
  URLs, zero pins (grep-verified).
- `scripts/fetch-overlay.mjs` is deleted from the tree; the transport
  verify scripts (`scripts/verify-v*-transport.sh`), `overlay-v222/out/
  PINS.md` and the import workflow sources REMAIN as inert historical
  records (nothing references them at build time).
- Production build on this exact tree (fetcher deleted): **exit 0**,
  standalone bundle completed, seed provisioned — no network fetch needed.

## Gates (exact ship tree, raw counts)

- lint: **0** (`npx eslint .`)
- tsc: **0** (`npx tsc --noEmit`)
- tests: **2345 pass / 0 fail** across 179 files, 576,250 expect() calls
  (`bash scripts/run-real-test-suite.sh`, sqlite mode — the suite contract;
  `.env` (local PG pointer, untracked) hidden during the run and restored;
  seed provisioned by the build's ensure-seed step exactly as a fresh clone
  does)
- production build: **exit 0** (`bun run build`, `.env` hidden so ensure-
  seed runs the Vercel-equivalent path; postbuild standalone bundle OK)
- no app-file content drift: the only changed app-facing files are
  `package.json` (one build-chain line) + `README.md` (one docs-truth
  paragraph); everything else is new docs/scripts.

## Post-push verification (executed after this push; raw outputs preserved
in download/mega-update/STATE-OF-RUN.md)

- `git fetch origin` → `git diff main origin/main` empty; remote HEAD ==
  local HEAD; remote tracked-file count == 1,408.
- Fresh public clone (`git clone --depth 1`) → file count + spot byte
  hashes match → `bun install` → `bun run build` from GitHub alone
  (proves: nothing fetched, seed provisions, build exits 0).

## Credential hygiene

- The user-supplied fine-grained PAT was used ONLY as an ephemeral git
  askpass (in-memory, deleted immediately after the push). It is not in
  any tracked file, not in .git/config, not in the remote URL, not in any
  log or record (secret scan by name only — this file).

## Resume contract

- Mega-prompt phases (Phase 0 v224 ship, Phase 1 logo implementation,
  Phase 2 design, Phase 3 investigation, Phases 4-7) remain the queued
  roadmap: `docs/MEGA-UPDATE-PROMPT.md` (byte-identical to the uploaded
  source) is the full contract; live state:
  `download/mega-update/STATE-OF-RUN.md`.
- With the full tree on main, every future build (local, Docker, Vercel)
  is GitHub-only: `npm install && npm run build` — the Jan-1 2027 quota
  reset no longer gates anything.
- The v224 import workflow (`btd-import-v224-workflow-source.yml`) is now
  a HISTORICAL record — the full-tree push supersedes it; do not paste it.
