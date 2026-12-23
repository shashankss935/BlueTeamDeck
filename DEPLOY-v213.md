# v213 deployment record (2026-12-22)

## What ships in v213

Two waves on top of v212, one delivery. Local gate state at build time:
`bun run lint` 0 errors · `bunx tsc --noEmit` clean ·
`env -u DATABASE_URL bun test` **1838 pass / 0 fail** (162 files) ·
`bun run build` green.

### MULTIUSER (PRODUCT_MODE foundation)

- **Learner accounts**: `User` / `AuthSession` / `ExamAttempt` /
  `Certificate` models (both schemas, model-identical) + migration
  `1_multiuser_identity` — the runtime schema guard provisions it
  server-side when the build-time `migrate deploy` cannot run.
- **Auth surface**: `/api/soc/auth` (register / login / logout / me),
  scrypt password hashing, httpOnly 30-day session cookies,
  platform-guarded (10/min per IP).
- **Per-user academy isolation**: every academy artifact (quiz scores,
  lesson completion, XP, exam scores, achievements, exam attempts,
  certificates) banks to the signed-in learner's userId namespace;
  anonymous visitors keep the shared singleton experience; the live SOC
  floor stays a shared simulation. `tests/multiuser-isolation-v213.test.ts`
  (17 cases) pins the isolation with two cookie-jar learners.

### PBQ-first certification exams (C1–C4 + A1)

- **PBQ engine (A1)**: 12 interaction types, server-side rubric
  scoring, per-interaction partial credit (nearest quarter). Rubrics +
  explanations never ship (`pbqToView` strips them; U3 needles
  regenerated with the 168 PBQ slices — 1039 needles total).
- **Banks (A1)**: 7 pools × ≥12 PBQs = 84 authored performance tasks
  with synthetic evidence exhibits per tier.
- **Shape (C1)**: PBQ section first (L1→4 / L2→5 / L3→6), then 60
  scenario MCQs sampled from the full bank; 90-minute countdown in
  certification mode; autosave (15s, ownership-checked rows);
  flag-for-review + pre-submit review screen; result hero with scaled
  score, section breakdown, PBQ debrief.
- **Dual mode (C2)**: practice (open, untimed, unlimited) vs
  certification (signed-in, timed, official; two consecutive failed
  attempts → 24h cooldown; the cooldown counts SUBMITTED attempts only).
- **Pass rule (C3)**: ≥70% overall AND ≥60% of PBQ points — both
  gates surfaced in the result.
- **Pools (C4)**: no-replacement sampling prefers questions absent
  from the learner's previous attempt; served sets pinned per attempt.
- **Scaled score (G4 preview)**: 100–900, piecewise through
  (0→100, 70%→750, 100%→900); attempt history rows per learner;
  v2 percentage banks under `exam:<id>:v2` and the client pass logic
  prefers it.
- The legacy full-bank GET/POST stays as the programmatic contract
  (tests, voice tutor, e2e smoke) — unchanged.

## Payload coordinates (v213)

- Transport: https://btd-src-overlay-poth.zai-ai.site
- Parts `btd-v213-part-00..03`, tar sha256
  `bd6547e1f01ac8c2fdee15288c47679134b9074853c63125963edab8d80899ce`
  (full pins in `scripts/fetch-overlay.mjs`). All four parts + the
  tar re-downloaded from the live site and byte-verified before push.
- v212 stays on the transport as the rollback generation.
- Pre-flight: fresh `git archive origin/main` + the v213 push set +
  `BTD_OVERLAY_FILE` merge produced a tree byte-identical to the
  gated workspace (diff-verified).

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v213 pins.
- `prisma/schema.prisma`, `prisma/schema.sqlite.prisma`,
  `prisma/migrations/1_multiuser_identity/migration.sql` — the
  MULTIUSER models + migration (the repo checkout wins over the
  overlay, so the schema MUST ship here).
- `src/app/api/soc/academy/taskroom/route.ts`,
  `src/app/api/soc/state/route.ts` — actor wiring + the per-user
  academy progress override.
- `tests/db-dual-provider-u1.test.ts` — model coverage now spans all
  committed migrations.
- `RUN-LOCALLY.md` — byte-exact repair of a relay-dropped blockquote
  marker.
- `DEPLOY-v213.md` — this record.

## Verification plan for the auto-deploy

1. Push to `main` → `blueteamdeck` (prj_8JP2) builds.
2. Runtime logs: `[db-ensure] applied migration 1_multiuser_identity`
   then `[db-ensure] schema ready (postgres)` — the new tables
   provision server-side.
3. Live checks (SSO-protected deployment — see the note in
   DEPLOY-v211-gitimport.md): `/api/soc/auth` me flow, exam paper
   GET (PBQ section + 60 MCQs), grading with partial credit,
   isolation between two learners.
