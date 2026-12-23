# v212 deployment record (2026-12-22)

## What ships in v212

The v212 payload carries the **SOC Academy U-series wave** on top of
v211. Local gate state at build time: `bun run lint` 0 errors ·
`bunx tsc --noEmit` clean · `env -u DATABASE_URL bun test`
**1783 pass / 0 fail** (159 files) · `bun run build` green.

- **U1 — persistence half-migration over.** `prisma/schema.prisma` is
  the PostgreSQL schema; SQLite stays as the dev/test mirror
  (`schema.sqlite.prisma`). `src/lib/db.ts` provisions the runtime
  schema when the build-time `migrate deploy` cannot run (serverless),
  guarded by an advisory lock + serverless connection cap
  (live-verified: `blueteamdeck-1bi3` provisions and serves after cold
  start with no `migrate deploy` step). Academy progress / XP / exam
  attempts / grades / certificates persist in Postgres across refreshes.
- **U2 — every exam/quiz attempt is server-seeded.** Question order AND
  option order permute per attempt (`src/lib/soc/attempt-order.ts`).
  Two consecutive attempts never see the same layout.
- **U3 — every answer key is out of the client bundle.** Upgrade-lesson
  KC banks, module assessments, guided-walk checks and the 780-question
  exam banks are server-side; `scripts/u3-answer-needles.txt` pins the
  regression scan (distinctive explanation slices that must NOT appear
  in any client chunk — enforced by
  `tests/upgrade-quiz-bundle-leak-u3.test.ts`).
- **U4 — counts and labels tell the truth everywhere.** 7 paths · 7
  courses · 175 lessons in 92 modules · 7 exams · 780 questions · 305
  glossary terms — in UI, docs and exports.
- **U5 — ATT&CK IDs and dated stats verified against primary sources**
  (attack.mitre.org + vendor bulletins); two false claims corrected and
  citations added.

## Payload coordinates (v212)

- Transport: https://btd-src-overlay-poth.zai-ai.site
- Parts: `btd-v212-part-00..03` (concat → verified gzip tar)
  - tar sha256 `b4c3c19b1645ac0002743bae4a9f01f786b07466b7752df8f0b16d3ce98849ff`
  - part-00 `e6f93aca…` · part-01 `ac454141…` · part-02 `60c37f8d…` ·
    part-03 `e7847d1a…` (full values pinned in `scripts/fetch-overlay.mjs`)
- The v211 generation stays on the transport site as the documented
  rollback (v209 dropped — two generations back, git history keeps the
  pins).
- All 4 parts + the concatenated tar were re-downloaded from the live
  site and byte-verified before this commit was pushed.
- Pre-flight: a fresh `git archive origin/main` checkout + updated
  `fetch-overlay.mjs` + `BTD_OVERLAY_FILE` merge produced a tree that is
  byte-identical to the gated local workspace except for the two files
  this commit updates (RUN-LOCALLY.md, tests/db-dual-provider-u1.test.ts).

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v212 part names + sha256 pins.
- `RUN-LOCALLY.md` — honest counts (U4).
- `tests/db-dual-provider-u1.test.ts` — U1 contract sync.
- `DEPLOY-v212.md` — this record.

## Verification plan for the auto-deploy

1. Push to `main` → `blueteamdeck-1bi3` builds (webhook proven with
   `18d852a` → `dpl_CUBJn4gG…`).
2. Live checks: `/api/health` engine truth; academy counts; exam
   attempt A vs B differ (U2); answer-key needles absent from client
   chunks (U3); academy progress survives a hard refresh (U1).
