# AUDIT 2026-12-31 — MUST-list remediation (BlueTeamDeck)

Living record. Base for this re-land branch: main `43a1e609` (PR #9 merge).
Status below is **what is actually on main** — branch-only work is marked
"this branch, pending merge" until it is merged and deployed.

## History

- PR #5 (squash-merged from head `c541b3a`) landed the audit security core.
  Two later commits on `fix/audit-2026-12-31-must` were pushed **after** that
  squash head and never reached main: `eedda900` (interview room DELETE
  owner-check) and `3a1f216` (this record). This branch re-lands them.
- PRs #4, #6–#9 merged afterwards (wave-6 registration, voice/interview,
  academy parity, wave-7 bank 923/821, engine hardening). The alert-bank
  census pin on main is 923 templates (`tests/v120-resolver.test.ts`); the
  821 distinct count is the authored claim and was **not recounted** in this
  run — bank counts are not changed by this branch.

## Status table (verified by fix markers / tests on main)

| MUST | State on main | Notes |
| --- | --- | --- |
| 1 — cert-oracle mint | **CLOSED** (PR #5) | Certificate served only from the issued `Certificate` row; legacy `exam:<id>` read retired. |
| 2 — mode separation | flag CLOSED; UI banner **this branch, batch 5** | `modeSeparation()` on the exam GET; the runner banner still claims "Separate questions." unconditionally. |
| 3 — cert deadline / locked window | **CLOSED** (PR #5) | Server-side 90-min deadline; GET reuses the open attempt. |
| 4 — guide gate | **CLOSED** (PR #5, kept through PR #6/#9) | `serverGuideGate` fail-closed on every AI surface. |
| 5 — spoiler stripping | **this branch, batch 4** | `redactAlert` still ships `triageGuide`/`actions`/`evidence.response` pre-verdict. |
| 6 — sole admin | **CLOSED** (PR #5) | Promote refused while an admin exists; atomic `transfer-admin`. |
| 7 — OAuth takeover | **CLOSED** (PR #5) | Link-by-email neutralizes the pre-existing password. |
| 8 — cross-account isolation | partially CLOSED (PR #5: interview sessions, learner-session, guest destructive block); **room DELETE re-landed in this branch (batch 1); training lab in batch 3** | Room DELETE on main still deleted any id before this branch. |
| 9 — schema isolation | **this branch, batch 2** | `TrainingAttempt.userId` + `AiUsageDay` + migrations 8/9. |
| 10 — guest links | **CLOSED** (PR #5) | 7-day clamp; POST redemption behind a no-state interstitial. |
| 11 — AI budget | **this branch, batch 2** | No per-user daily cap on main. |
| 12 — proof pins | **CLOSED** (PR #5) | Hardened claim/source/sourceKind/falsification. |
| 13 — truth-mix decorrelation | **NOT STARTED — needs a separate mandate-owner decision** | Content mandate; out of scope for this run. |
| 14 — fingerprint granularity | **NOT STARTED — needs a separate mandate-owner decision** | Tooling/mandate decision; out of scope for this run. |
| 15 — CI/deps parity | deps CLOSED (PR #5, vercel.json bun frozen); CI Postgres **this branch, batch 6** | `ci.yml` has no Postgres step; may be blocked by the GitHub App `workflows` scope. |

## Gates

Recorded per batch in this branch's push messages; the final merge gate is the
full suite on the merged tree. Commands: `env -u DATABASE_URL npx tsc --noEmit`,
`env -u DATABASE_URL npx eslint <touched>`, `env -u DATABASE_URL bun test`.
(`DATABASE_URL` must be unset in the sandbox — the shell exports a stale seed
path that makes the suite boot against the wrong schema.)

## Out of scope for this branch

MUST 13/14 (separate decision), new alert waves, redesign work, L3 changes
(preserve-only), any design change beyond the exam-banner copy fix.
