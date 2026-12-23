# DEPLOY-v219 — BATCHES 5-9: the audit's full remaining upgrade list

One gated workspace, one overlay generation (v219), ONE batched push
(the owner's directive: complete every remaining batch first, then
push once — one approval, not one per batch).
Date: 2026-12-23. Base: v218 (BATCH 4 — Incidents + Cold Cases +
Link Analysis), GitHub HEAD `aca3bd2b64b50499656706c590cf623137688c83`.

## What shipped

### BATCH 5 — Administration (the audit's only PARTIAL module)
- `GET/POST /api/soc/admin/users` — learner + session management:
  every registered account with active-session count (passwordHash
  NEVER on the wire), `revoke-sessions` by user or session id
  (admin-gated, timing-safe, both reads and writes). The revoke scope
  is honest in the API and the UI: sessions die, progress rows (quiz
  scores, XP, exam attempts, certificates) are NEVER touched.
- The read-only roles API finally has a UI consumer: the
  Administration view renders the five training-side roles with
  their permission lists exactly as `/api/soc/roles` serves them.
- The admin token is OFF the `NEXT_PUBLIC` pattern (which embedded the
  token in the client bundle, defeating the gate it documented):
  `/api/soc/intel/keys` GET now reports `adminTokenRequired`, and the
  operator PRESENTS the token per-session in a password field that
  lives in component state only, riding the `x-soc-admin-token`
  header on writes. Server-side timing-safe check unchanged.
- `tests/batch5-admin.test.ts` (6): local-default listing + hash
  absence, 403/200/403 token matrix, revoke-vs-progress isolation
  through the REAL quiz route, contract edges, the keys flag in both
  states, and source pins (no `process.env.NEXT_PUBLIC`, roles
  consumer present, honest scope copy).

### BATCH 6 — Playbooks authoring + Career hydration
- The v14 amendment-merge bug REPAIRED: `playbookStepsFor` used to
  REPLACE the whole canonical step list with the amendment rows the
  moment one custom step existed — adding step 1 to a 6-step runbook
  made the view show 1 step. Canonical steps stay; amendments append
  by order (pinned).
- Full create-new-runbook flow: `playbook-create` persists a
  `CustomPlaybook` row (title/description/severity/appliesTo) + its
  steps in the existing `PlaybookStep` table; authored runbooks ride
  the same state slice with full metadata, appear in the library
  with an "authored" tag, match live alerts by their appliesTo tags,
  +25 XP, and can be deleted (base library canonical — refused with
  the honest why). Reorder: authored steps move up/down among
  themselves (custom runbooks fully reorderable); honest
  already-first/last answers at the edges.
- New Prisma model `CustomPlaybook` in BOTH schemas + migration
  `prisma/migrations/2_custom_playbooks` (postgres DDL; runtime schema
  guard applies it on cold start; the bundled sqlite seeds carry the
  table; both clients regenerated). Dual-provider parity pinned.
- Career per-user hydration PINNED: the state route's actor swap
  (XP, lessonsDone, quizScores, achievements — the Career metric-bag
  inputs) is now route-level tested — the signed-in learner's poll
  carries THEIR values, the second learner never sees them, the
  anonymous poll keeps the shared floor.
- `tests/batch6-playbooks-career.test.ts` (8).

### BATCH 7 — Shortcuts single source + wire-gate adoption
- The overlay's honesty claim is now ENFORCED: `lib/soc/shared/
  shortcuts.ts` is the ONE source — display tables + machine maps +
  `shortcutTablesConsistent()`. The overlay renders the tables; the
  triage dispatcher, the Lesson Studio, the ⌘K palette and the ⌘J
  copilot all dispatch on the same module's key values. The cheat
  sheet can no longer advertise a shortcut a view dropped, or hide
  one a view gained.
- Career's insight panels adopt the shared wire gate (`useWire` +
  `wireFailed`): a cold start / 500 no longer makes the calibration +
  ATT&CK section silently vanish — the real reason surfaces with a
  working Retry, background auto-retry keeps running. The remaining
  hand-rolled fetches stay deliberate and documented (network-view's
  socket fallback, the intel radar's optional history, sigma's
  non-critical coverage overlay) — pinned as such.
- `tests/batch7-ux-integrity.test.ts` (8).

### BATCH 8 — the audit's test investments (Priority 2)
- `evaluateIoa` — the 1088-line behavioral engine, "highest
  test-value single addition in the codebase" — now has direct tests:
  the auth-fail-success chain (fires / four negatives / mode math /
  disabled rules / determinism), the phish-payload identity chains,
  a throwing rule never breaking the view, score clamps + intel/campaign
  lift + ordering, and a structural sweep of the whole rule pack.
- Network Monitor parsers extracted VERBATIM to `lib/soc/shared/
  net-parsers.ts` (flow/DNS/IDS regexes + isPrivate/iocFor) and
  pinned: full-line parsing, DENY/ALLOW/INFO, port/rule/count fields,
  RFC1918 edge octets, IOC exact + domain-suffix matches, and the
  view now consumes the extracted module.
- All 12 framework drills structurally verified (ids, answer-in-range
  against the exact option pool, prompts/whys/takeaways), the Toll
  case data (triage targets, technique tags, 4-option verdicts,
  timeline/senior notes), and AAR builder supplements (honest empty
  shifts, verdict counting, incident lessons) —
  `tests/batch8a-ioa-engine.test.ts` (8) +
  `tests/batch8b-parsers-drills-aar.test.ts` (15).

### BATCH 9 — Academy leftovers (the audit's queued remainder)
- The legacy printable certificate route reads the SIGNED-IN
  learner's own exam rows (`quizScoreFor(actor, …)`): a learner who
  passed on their account no longer sees "not earned" from the shared
  singleton, and the sheet gains an "awarded to <name>" line for
  signed-in visitors. Anonymous requests keep the exact legacy
  shared-floor contract (pinned conditionally on the floor's own
  state — never the per-user name line).
- THE AUDIT SYNC: `scripts/audit-academy.ts` now audits the COMPOSED
  curriculum (`ACADEMY_TRACKS` = base + enrich + applyUpgrades — what
  the app ships) instead of the raw v53-era base tracks; stale
  expectation tables updated (lessons 36/26/26/30/20/19/18, modules
  16/17/15/15/10/10/9, MEDIUM/HARD 115q/15 cases); the quiz-bank
  filter fixed to membership (the m0 lessons never matched the 'l1-'
  prefix guess); the m0 orientation module documented as the one
  module with no test-out door (its own lessons' KCs are the path);
  the 23 bridge/orientation lessons documented under the lab content
  model (enrich-intro is a teaching-lesson field); and the one real
  content gap repaired (ctiu-02 q4's 10-char hint failed the >10
  check — now a meaningful hint). **Result: 17,508 checks passed,
  0 problems** (was 58 ✗).
- `tests/batch9-academy-legacy.test.ts` (6): the per-user certificate
  behavior, isolation between learners, the hint repair, the audit
  running CLEAN end-to-end as a subprocess, and the source pins.

## Gates (all green, raw)

- `bun run lint` — 0 errors
- `bunx tsc --noEmit` — 0 errors
- `env -u DATABASE_URL bun test` — **1997 pass / 0 fail / 0 error**
  (173 files; v218 baseline was 1946 / 167 — exactly +51 batch tests
  across five new suite files; 575,627 expect() calls)
- `bun run build` — clean (standalone + postbuild OK)
- U3 + v6011-exhaustive + v632 content-leak scans — 17/17 pass
  against the fresh client build (70 chunks needle-free)
- `scripts/audit-academy.ts` — 17,508 checks, 0 problems

## Overlay v219

- Parts `btd-v219-part-00..04` (16,777,216 × 4 + 7,338,793 B), tar
  sha256 `9ccf0fca1580a6fc434e14e219490b4fb7c19f10e36047e623405c103a787291`
  (74,447,657 B; full pins in `scripts/fetch-overlay.mjs`, shebang
  preserved, pins rewritten mechanically from the computed hashes).
- All five parts + the concatenated tar re-downloaded from the live
  public URL and byte-verified after upload; the dry-run merge in a
  clean directory unpacks all 1300 files with the v219 pins.
- v218 stays on the transport as the rollback generation (v217
  dropped — two-generation policy; the rollback part-00 re-verified
  byte-exact against its pin after the redeploy).
- Payload delta vs v218: exactly the five batches (admin route +
  admin-view, CustomPlaybook model/migration + store + action route +
  playbooks-view + soc-client slice, shortcuts module + five consumers,
  net-parsers module + network-view, career-view wire gate, the five
  batch test files, the synced audit-academy + the cti-401 hint,
  `DEPLOY-v218.md` now archived in the payload), the regenerated
  gitignored `prisma/generated/sqlite` client (CustomPlaybook), and
  the fetch-overlay pin lag (tar carries v218 pins by convention;
  the repo copy carries v219).
- Pre-flight: fresh clone of main `aca3bd2` + this push's
  repo-tracked delta + the v219 overlay merge produces a tree
  byte-identical to the gated workspace (0 byte-diffs, 0 missing —
  figures in the push commit message).

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v219 pins (shebang preserved).
- `prisma/schema.prisma` + `prisma/schema.sqlite.prisma` — the
  CustomPlaybook model (model-identical in both).
- `prisma/migrations/2_custom_playbooks/migration.sql` — NEW: the
  postgres DDL the build-time `migrate deploy` (and, on an
  unreachable-at-build database, the runtime schema guard) applies.
- `DEPLOY-v219.md` — this record.

## Verification checklist (post-deploy)

- Vercel auto-deploy READY; build log shows the `[fetch-overlay]`
  v219 fetch lines; zero new runtime errors, no P2021.
- Administration: learner list loads (admin token panel appears only
  when SOC_ADMIN_TOKEN is configured); revoke signs a learner out
  everywhere without touching their Academy progress; the role
  matrix panel renders.
- Playbooks: "New runbook" authoring creates a runbook that appears
  with the authored tag; its steps reorder; delete removes it;
  amending a base runbook no longer hides its canonical steps.
- Shortcuts: press `?` anywhere — the sheet's triage section matches
  the live J/K/1/2/3/I/E/N// bindings.
- Career: with the platform offline the insight panels show the
  honest error + Retry instead of silently disappearing.
- Academy: a signed-in learner who passed a cert can print its
  certificate (their name on the sheet); `bun run
  scripts/audit-academy.ts` ends `ALL ACADEMY DATA VALID ✓`.
- Batches 1-4 non-regressed: seats/estates, guide loop, Do-now panel,
  worked incident, mixed-verdict cold drawer, link grammar.
