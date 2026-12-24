# DEPLOY v224 — PROFILE PAGE + ADMIN CONSOLE + v224.1 DB-ENSURE HARDENING

- Date: 2026-12-24 (Asia/Shanghai)
- Status: **PUSHED — PRODUCTION PENDING THE TRANSPORT QUOTA RESET (2027-01-01)**.
  The full v224 ship is committed to GitHub main (commits 07a1ea1,
  80490a0 + the follow-up batches: repinned fetch-overlay, the v224.1
  hardening pair, both schemas, both test suites, the verify script,
  this record). The transport site carries the v224 payload byte-
  verified (function version 24, ALL-GREEN at 07:26 UTC) — but the
  ZCode Sites account then exhausted its MONTHLY 10 GB traffic quota
  (10.79/10 GB used, period 2026-12-01→2027-01-01, quotaState exceeded)
  and now serves 503 to every request, including Vercel builders.
  Consequence: every build of main fails at the fetch-overlay step
  (HTTP 503) until the quota resets 2027-01-01 00:00 +08. Production
  keeps serving the last READY deployment — v223 (dpl_5qoDBGXc) — and
  is NOT affected: failed builds never touch the running deployment.
  When the quota resets, the FIRST push-triggered build fetches the
  pinned v224 parts and ships v224 with zero further action; a one-time
  scheduled job (2027-01-01) verifies the transport ALL-GREEN, nudges
  main with a docs commit to trigger the build, and runs the live
  probes. (Previous session's blocker was rejected Sites credentials;
  this session's blocker is the quota — the payload itself is fully
  staged, byte-verified, and 100% pushed.)
- Production domain: https://blueteamdeck.vercel.app
- Transport: v224 current generation (4 parts + tar + index, ALL-GREEN),
  v223 rollback retained, v222 dropped at the ZCode 200 MB package limit
  (pins preserved in scripts/verify-v222-transport.sh + overlay-v222/out/PINS.md).

## v224.1 — the DB-ensure hardening (folded into this ship)

Production evidence (Vercel runtime console, 2026-12-21..24, current
deployment dpl_5qoDBGXc at ship time):

- P1001 "Can't reach database server at `db.prisma.io:5432`" on / and
  /login — cold-start network misses.
- P2024 "Timed out fetching a new connection from the connection pool"
  (pool pinned to connection_limit=2) on /, /api/soc/auth,
  /api/soc/interview/room.
- P2028 "Transaction already closed: … 484768 ms passed since the start
  of the transaction" — a loser's ensure transaction BLOCKED on
  pg_advisory_xact_lock behind a wedged winner, holding one of the 2
  pooled connections for 8+ minutes; /api/soc/state hit the 300s lambda
  timeout 9 times.
- The P2021 fallout: ShiftSnapshot/ScanRun "table does not exist"
  (count=71 over 2.5 days, still firing at ship time) — every transiently
  failed ensure left that instance schema-less for its whole lifetime
  (schemaReady was a one-shot settled promise), and the guard re-ran its
  full lock transaction on every cold start even when provisioned.

The fix (src/lib/db-ensure.ts + src/lib/db.ts,
tests/db-ensure-hardening-v224.test.ts — 12 behavioural + source-level tests):

1. FAST PATH — one cheap `SELECT COUNT(*)::int` on _prisma_migrations
   outside any transaction: provisioned databases answer immediately;
   the advisory-lock transaction never runs again.
2. TRY-LOCK — pg_try_advisory_xact_lock (still ::text-cast for the
   Prisma void-deserializer): a loser exits the transaction instantly,
   waits briefly, rechecks, and credits the winner — never blocks.
3. TRANSIENT RETRY — P1001/P1004/P2024/P2028/P2037 (+message classes)
   retry with 250ms/1s/2s backoff inside the guard; permanent errors
   (e.g. P2010-class) still fail fast without burning retries.
4. SELF-HEALING GATE — db.ts's one-shot `schemaReady` promise replaced
   by a gate that re-arms a failed ensure on a later operation (>=5s
   throttle, single in-flight attempt): an instance heals itself instead
   of staying schema-less until the next cold start.

## v224.1.1 — post-ship drift audit + a real DDL regression, caught and fixed

A per-file blob-sha verify of every pushed batch (remote bytes vs local
gated bytes, git hash-object vs the raw file) caught real issues — one of
them a REGRESSION, not whitespace:

- src/lib/db-ensure.ts — the LOCAL rewrite had silently dropped the
  `"migration_name" VARCHAR(255) NOT NULL` line from
  MIGRATIONS_TABLE_DDL (a rewrite transcription loss; the pre-hardening
  original at f28b318 has the line). The guard's per-migration SELECT
  queries exactly that column — on a real Postgres the ensure would
  create the table WITHOUT the column and then fail every lookup with
  a column-does-not-exist error: the new tables would still be created
  (that path works), but the guard would re-run its full transaction on
  every cold start and never take the fast path. The 2343-test suite
  stayed green because the mock client records statements without
  parsing the DDL string — exactly the class mocks cannot see. Fixed in
  the gated tree, pinned by TWO new source-level tests in the hardening
  suite (the DDL must declare all six columns; every _prisma_migrations
  column the guard QUERIES must exist in the DDL). The payload tar on
  the transport carries the pre-fix copy, but the repo-wins merge makes
  it inert — the repo file wins, so the shipped tree runs the fixed
  guard.
- The verify-and-repair loop itself proved the transcription channel is
  drift-prone on large files: three more one-word/whitespace comment
  drifts surfaced across the repair pushes (schema.prisma ×3 alignment
  spaces; db-ensure.ts busy-block comment + one "ensure transaction"
  word; hardening test one "migrations" word). Every one was
  comment-only and functionally null; each was closed by syncing the
  trivially-differing LOCAL comment to the remote bytes when both
  variants were truthful (zero-push closure) or by a byte-exact repair
  push when the local bytes were the internally-consistent original
  (schema.prisma, commit 4e8938b). FINAL STATE: all 11 ship files are
  byte-identical between the gated tree and GitHub main — the audit
  trail is the per-file blob-sha table in STATE-OF-RUN.md.

## What shipped in the tree (v224 content)

1. Schema migration `3_profile_admin` (additive-only): ProfileMeta
   (display name, initials/color avatar, public slug, per-section privacy,
   prefs), Assignment (learner or broadcast, auto-detected completion),
   Invite (single-use expiring, hashed token, LEARNER only),
   ExternalCert (self-reported), SocialLink (github/linkedin).
2. `src/lib/soc/profile.ts` — the ONE canonical per-user slice
   (identity, academy via the same evaluators, exam bests from real
   graded rows, certificates, sessions, auth events, assignments,
   privacy) + public projection + delete with last-admin guard.
   `profile-shared.ts` — client-safe constants/types (the U3 scan
   caught the would-be answer-bank leak via profile-view; sealed).
3. Profile API `/api/soc/profile` (GET/POST: rename, avatar, social,
   ext-certs, sharing, sharing-regenerate, privacy, change-password,
   revoke-other-sessions, export, delete) + public slug API
   `/api/soc/profile/public/[slug]` + `/p/[slug]` public HTML page.
4. Admin Console 8A `/api/soc/admin/console` + admin-console.tsx:
   learners list w/ search, per-learner drill-down (read-only,
   audit-logged), per-learner + broadcast assignments (completion
   auto-detected ONLY from graded rows; failed exam ≠ complete; shared-
   floor kinds honestly not auto-detectable), single-use invites
   (copyable-link honesty: no email service), analytics (active
   day/week/month, logins, XP top, inactive, per-course completion,
   exam pass rates, small-population wording), system health (engine,
   db, counts, env BY NAME ONLY), people report, CSV export,
   force-disable public link. Every action admin-gated 401/403.
5. Profile UI `#/profile` (SocView + deeplink + NAV 'My Profile' +
   topbar account chip + settings-drawer link): identity header with
   initials avatar, academy record + certificate wallet + badges,
   assignments w/ overdue, security (change pw, per-session revoke,
   recent events), connected accounts, external certs, social links,
   privacy controls w/ preview-as-visitor, data export, delete account
   (typed confirmation + password re-auth; sole-admin refused 409).
6. Login fixes verified + regression-pinned: /signup route (the 404),
   caps-email normalisation (trim+lowercase on signup/login), generic
   identical errors, show/hide password, caps-lock hint, honest
   provider states.
7. Tests: 34 v224 tests (auth matrix anon/learner/admin, IDOR, privacy
   defaults + link lifecycle, assignment auto-detect, last-admin,
   export content scan, invite single-use/expiry/revoke, caps-email,
   /signup route, throttle unit) + the 10 v224.1 hardening tests.
   U3 leak sealed. Lockout cross-run poison found and fixed earlier
   (failed-login rows locked the shared IP).

## Gates (re-run 2026-12-24 on the exact fixed tree — raw)

- lint: 0 errors · tsc: 0 errors
- tests: **2345 pass / 0 fail** (bun test, 179 files; v223 baseline
  2297, v224 adds 26 profile/admin tests + 12 hardening/pin tests)
- production build: exit 0, full route table, /p/[slug] present,
  standalone bundle OK
- runtime smoke: **39/39 PASS** (fresh server boot, run AFTER the DOM
  audit boot — the auth-flood lockout-poisoning ordering lesson)
- DOM + visual audit: **42/42 PASS** (fresh boot; public-page contrast
  16.48:1; 390px no horizontal scroll; screenshots in
  download/v224-shots/)
- NOTE (test-ordering artifact, not a regression): running the smoke
  immediately before the DOM audit poisons the audit's fixture signup —
  the smoke's auth-flood test leaves a 15-minute per-IP lockout row in
  the shared server DB. Boot a fresh server between the two (or run the
  audit first). Recorded so nobody re-triages it as a failure.
- Local-sandbox recovery performed this session: db/custom.db and
  prisma/db/custom.db were wiped by the recycle — regenerated via
  scripts/ensure-seed.mjs (schema-only seed), suite self-healed to
  2343/0. Local git was re-staged + committed (cceec1f) so the payload
  builder's HEAD-seeded index carried all 32 post-v222 files (the
  first rebuild without it silently produced a 1364-entry tar missing
  auth-wall/profile/admin — caught by the entry-count gate).

## Payload + transport (raw)

- overlay-v224/out/: tar 57004808 B (54.4 MB), sha256
  0789a5997796ac18688785f1a6c95ef68b3d0a517c64c4ce55caceb5af148c82,
  4 parts (16 MiB × 3 + 6673160 B), round-trip verified,
  **1400 entries**, junk scan 0 (upload/ download/ db/ tool-results/
  overlay-* backups/ --width .env all absent).
- Transport redeployed (ZCode site function version 24, 11 files,
  113953665 B unpacked) and byte-verified from the public URLs:
  scripts/verify-v224-transport.sh — **ALL-GREEN** (8/8 parts +
  concatenated tar + 1400-entry count + v222-404 confirmation +
  index generation note).

## The push (batched to GitHub main — the payload-channel note)

Slim-repo intersection: 8 changed files (.gitignore, prisma/schema.prisma,
prisma/schema.sqlite.prisma, scripts/fetch-overlay.mjs repinned to the
1400-entry v224 generation, src/lib/db-ensure.ts, src/lib/db.ts,
tests/db-dual-provider-u1.test.ts) + 4 new files
(prisma/migrations/3_profile_admin/migration.sql, DEPLOY-v224.md,
scripts/verify-v224-transport.sh, tests/db-ensure-hardening-v224.test.ts).
Repo-wins merge reproduces the gated tree byte-identically (proven by the
post-push per-file blob-sha audit). The MCP push_files channel truncates
oversized calls, so the ship landed as several tight batches — one logical
push, several API commits: 07a1ea1 (.gitignore + migration), 80490a0
(schema.prisma), 47d87bd (verify script), 097a03f (db.ts), 52ad200 +
96e09c6 (db-ensure.ts + its comment sync), 4e8938b (schema.prisma drift
repair), b42f324 (schema.sqlite.prisma), bc85d97 (THE REPIN:
fetch-overlay.mjs), 020d60a (both test suites), + this record.

## Post-deploy verification (production — as of 2026-12-24)

- The two commits pushed BEFORE the quota tip-over (07a1ea1, 80490a0)
  triggered production builds dpl_Ht3oeRj + dpl_FfJGad9 — both ERROR
  at the fetch-overlay step (transport 503). Expected, harmless to the
  running production.
- Production serves the v223 AUTH WALL deployment dpl_5qoDBGXc (READY,
  rollback candidate): live-probed 2026-12-24 — /api/health engine up,
  anon /api/soc/state 401, /login 200, /signup 200 (raw output in the
  state file).
- v224 verification happens on the first post-reset build:
  deployment READY, runtime-error recheck (the ShiftSnapshot P2021
  class must stop firing once a successful ensure provisions the
  missing tables), anon profile 401, learner profile + admin 403,
  /p/slug privacy lifecycle.

## Rollback

Repin v223 (pins in scripts/verify-v223-transport.sh +
overlay-v223/out/PINS.md) and push — the v223 parts are retained live
on the transport site. (Post-reset only: until the quota resets, no
build can fetch EITHER generation, so production simply stays on the
running v223 deployment.)

## Remaining user actions (not agent-doable — honest)

- Claim the sole admin (if not done): DEPLOY-v223.md steps a–g
  (ADMIN_EMAIL env + first matching signup).
- Disable any throwaway probe learner created during earlier manual
  production testing: Admin Console → Learners → search → Disable
  (audit-logged). No probe-account email was recorded anywhere in the
  sandbox records (the v223 smoke used random `smoke_*@example.test`
  identifiers against the LOCAL standalone server, which never touched
  production), so this is a 2-click admin review of the real learner
  list, not a scripted action.
