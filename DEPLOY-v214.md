# DEPLOY-v214 — Academy G-series secured + Training Lab cold-start fix

One gated workspace, one overlay generation (v214), one batched push.
Date: 2026-12-22. Base: v213 (MULTIUSER + PBQ-first exams), GitHub HEAD
1fd86ada ("v213 relay completion (part 6)").

## What shipped

### JOB 1 — Academy G-series (exam standards; NOT Guide Mode)

Built in the previous session, left uncommitted in the sandbox when the
shell died; this run's Step 0 verified the tree SURVIVED (16 modified +
8 untracked files on the v213 baseline) and finished the leftovers:

- G1 level-relative pass marks — L1 70% / L2 60% / L3 50%
  (Security+/CySA+/SC-200 style), scaled-score pass line 750 at every
  level, PBQ gate ≥60% at every level.
- G2 distractor band — every certification bank spreads the correct
  answer across A–D within ±5pp of 25% (20–30% each), deterministic,
  content-preserving (enforceAnswerBand).
- G3 + C6 certificates — issuance on pass (C6 three-in-one rule),
  credential IDs, public /verify/[credentialId] page (bank-free
  verify module — academy-verify.ts), print-optimized sheet,
  ExamCenter certificate wallet for signed-in learners.
- G4 weak-topic study plan — topic → modules remediation map +
  attempt history UI (academy-exam-remediation.ts).
- G5 glossary "Taught in" cross-links (derived matcher,
  academy-glossary-links.ts).
- G6 server-side prerequisite gates — lesson KC / taskroom /
  lesson-complete earning routes enforce module unlock chain
  (academy-prereq-gate.ts + pure rules in academy-prereqs.ts);
  module assessment IS the test-out door (≥4/5).

Leftovers completed this run:

- U2 test fixture repaired — l1u-01 sits in the LAST SOC-101 module
  (index 15 of 16); prior-module credit is now seeded through the REAL
  earning path (completeQuiz) instead of poking the non-exported
  store singleton; the broken beforeAll (ReferenceError) is gone.
- New G6 gate tests pin the behavior (exam-standards-g.test.ts):
  empty progress blocks with the honest why + test-out bar, first
  module never gated, test-out credit opens the chain, assessment
  doors stay locked until their priors are credited.
- G6 lock UI in the lesson studio — a locked lesson's checkpoint is
  replaced by the WHY (which module blocks, by name) plus BOTH ways
  through: "Open <module>" (first lesson) and "Test out — take its
  assessment" (last lesson, where the rewind sits); the module rewind
  hides while locked; the quiz client surfaces the server's 403 gate
  message inline (no silent dead clicks); footer states the honest
  reason.
- Nothing else from the Academy queue (A2–A6, C5, audit sync are the
  NEXT run, after this push verifies).

### JOB 2 — Training Lab "service did not answer" fix

Root cause (proven): the probe called `?view=state`, which returned
bare `null` when no scenario was active — the client treated that
healthy 200-null as a dead service and showed the "cold serverless
start" warning forever; retry re-fetched the same null. Real cold
starts compounded it (uncached 608 KB catalogue + Prisma/db-ensure on
every module import + short mobile timeout).

Shipped (route + client + config):

1. Object-only contract — bare GET and `?view=state` return
   `{ active: null, report: null }` (or the instance), never bare
   null. `{ active: null }` renders the normal empty lab.
2. `?view=ping` — `{ ok, ts }`, imports NOTHING heavy (no engine, no
   Prisma, no db-ensure, no catalogue). The client probe pings FIRST
   (boots the lambda), then loads state/recommend/readiness/history
   on the instance ping just warmed.
3. Catalogue summary — `?view=catalog` serves the DB-free summary
   (key/kind/title/levels/severity/categories) as positional wire
   rows from a prisma-free module (catalog-summary.ts), 73,531 bytes
   raw / 20,424 gzipped for all 626 scenarios (was 608,049 raw /
   97,819 gzipped), `Cache-Control: public, s-maxage=3600,
   stale-while-revalidate=86400` — CDN + browser cache repeat loads;
   scenario detail ships on `start` (instance + decision DTOs).
4. Client hardening — 30s timeout (AbortController), ONE automatic
   retry with 600ms backoff BEFORE any warning, banner states the
   REAL error (timeout / HTTP status / network — never a cold-start
   guess), failed scenario starts surface their error too (no dead
   clicks), catalog fetch uses default caching (CDN HIT).
5. Cold-start diet —
   - the training route lazy-imports the engine (468-byte route stub;
     ping/catalog never initialize Prisma/db-ensure),
   - scripts/ensure-seed.mjs: Vercel builds (VERCEL=1) SKIP creating
     the SQLite seed entirely — Turbopack's whole-project output
     tracing pulled db/custom.db (2.86 MB) + prisma/db/custom.db
     (1.93 MB) into EVERY /api lambda; with no seed file on the
     builder the traced paths resolve to nothing. Local/test/Docker
     builds keep the seed (all runtime consumers verified).
   - next.config.ts: outputFileTracingIncludes narrowed to
     prisma/migrations only (the runtime schema guard needs them),
   - vercel.json: /api/soc/training maxDuration 60,
   - nav prefetch — hovering/focusing the Training Lab nav warms
     ping + catalog in the background (dependency-free prefetch
     module; the code-split Lab stays out of the initial bundle).
   - Dockerfile.platform CMD repaired: first-boot `prisma db push`
     now pinned to the sqlite mirror schema with a file: URL
     (the v211 postgres-schema switch silently broke the old bare
     `bunx prisma db push` against compose's file: URL).
   - Function region NOT pinned to bom1: the Postgres region is not
     verifiable from the allowed read-only surface; a cross-region
     function→DB hop would regress every state read. The diet above
     addresses the symptom without that risk.

## Gates (all green, raw)

- `bun run lint` — 0 errors
- `bunx tsc --noEmit` — 0 errors
- `env -u DATABASE_URL bun test` — 1858 pass / 0 fail / 0 error
  (163 files; was 1844 pass + 1 unhandled beforeAll error at Step 0)
- `bun run build` — clean (standalone + postbuild OK)
- U3 bundle-leak scans (upgrade-quiz-bundle-leak-u3 + PBQ needles,
  v6011 exhaustive, v632 content-leak) — all pass against the fresh
  client build; grading proven still server-side (decide/hint/start
  contract tests through the lazy-import route)
- audit-academy: G2 band checks PASS for all 7 banks (0 "outside the
  G2 band" failures); the 58 remaining ✗ are the pre-existing stale
  v53-era expectations, out of scope this run
- Secret scan across all 38 changed files: 1 match —
  tests/db-dual-provider-u1.test.ts:45 `postgres://user:pass@host`
  — a unit-test fixture with dummy credentials (false positive)

## Overlay v214

- Parts `btd-v214-part-00..03`, tar sha256
  `db8e463bb23b6d132721a5d0cc4dcc3ad479a5b5a6c679334e8be87ba7c58cfb`
  (full pins in `scripts/fetch-overlay.mjs`). All four parts + the
  tar re-downloaded from the live site and byte-verified before push.
- v213 stays on the transport as the rollback generation (v212 dropped).
- The v214 tar EXCLUDES `db/custom.db` + `prisma/db/custom.db`
  (deliberate change vs v213: the seed never leaves the sandbox
  again; the Vercel builder never sees it, so it cannot be traced
  into any lambda).
- Pre-flight: fresh `git archive origin/main` + the v214 push set +
  overlay merge produced a tree byte-identical to the gated
  workspace (only expected runtime/non-tracked artifacts differ:
  the local `db/custom.db` files, `docs/` (excluded since v213),
  empty `data/`, and `.next`/`node_modules`).

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v214 pins (shebang preserved).
- `scripts/ensure-seed.mjs` — VERCEL=1 build skips the SQLite seed.
- `next.config.ts` — /api tracing narrowed to prisma/migrations.
- `vercel.json` — training route maxDuration 60.
- `Dockerfile.platform` — first-boot db push pinned to the sqlite
  mirror schema (repairs the v211-era silent break of compose's
  SQLite default first boot).
- `src/app/api/soc/academy/taskroom/route.ts` — G6 gate wiring
  (the other gated routes ride the overlay; this one is repo-tracked
  so the checkout must win).
- `tests/db-dual-provider-u1.test.ts` — pins the new VERCEL seed-skip
  contract.
- `DEPLOY-v214.md` — this record.

## Verification checklist (post-deploy)

- Vercel auto-deploy READY; runtime log: `[training] GET ping …`
  lines with status/ms/bytes/cold, `[db-ensure] schema ready`
  on engine views only, zero new runtime errors, no P2021.
- Training Lab loads FIRST TRY after ≥15 min idle (mobile width),
  no warning; scenario starts; second catalogue load = CDN HIT.
- Remaining queue (NEXT runs, untouched): A2–A6, C5, audit sync,
  then the re-baselined MASTER Batch 1 (do not start until the owner
  pastes the re-baselined version).
