# AUDIT 2026-12-31 — MUST-list remediation (BlueTeamDeck)

Branch `fix/audit-2026-12-31-must` on main `93bbe767`. Every MUST was re-verified
against the code before any edit. Nothing in the alert bank, academy content, L3
material, or UI structure changed. PR #4 (wave-6 registration) is untouched.

## Verification first — what the audit got right (and two corrections)

- MUST 1 CONFIRMED end-to-end: no-mode POST `/api/soc/academy/exam` returns
  `answerIndex`+`explain` for every question (all-`-1` accepted), banks under
  `exam:<id>`, and `/api/soc/certificate/[examId]` read exactly that key —
  oracle → resubmit → printable certificate, no course/PBQ/cooldown/timer.
- MUST 2 CONFIRMED: `modeBankIndices` returns the full bank for both modes
  whenever `floor(total/2) < 110`; real banks are 110–115 → separation never
  engages; the runner's entry banner claimed "Separate questions" unconditionally.
- MUST 3 CONFIRMED: the 90-minute limit was client state; POST never checked
  `startedAt`; each GET minted a fresh attempt (refresh reset clock + paper).
- MUST 4 CONFIRMED: `resolveGuideMode` failed open to `guided` (only literal
  `solo` was blocked), the tutor stream had NO guide check, landscape had none,
  and `postVerdict` / `kind:'debrief'` were client-asserted gate bypasses.
- MUST 5 CONFIRMED: pre-verdict wire kept `triageGuide` (authored prose that
  states the verdict), `actions`, `evidence.response`, `evidence.attackTimeline`.
- MUST 6 CONFIRMED: `promote` had no admin-count check — a second admin was
  one POST away.
- MUST 7 CONFIRMED: OAuth link-by-email revoked sessions but left the
  attacker-set password valid.
- MUST 8 CONFIRMED: interview sessions/rooms ownerless (GET latest-to-anyone,
  DELETE any id), learner-session scope entirely client-supplied (and POST was
  not even session-gated), training profile/history/readiness global, one
  global active scenario.
- MUST 10 CONFIRMED: 30-day clamp (spec 7), uncapped re-extension, and
  redemption was a state-changing GET.
- MUST 11 CONFIRMED: per-IP in-memory throttles only; landscape = 2 searches +
  an LLM call at 20/min/IP for any freshly-minted account.
- MUST 12 PARTIALLY confirmed — correction: the ACTION route already rejects a
  missing proof, so the learner path was gated; the store-level gate is
  conditional and pin validation was shallow (4-char claims, self-declared
  sourceKind, 12-char falsification). Hardened.
- MUST 13/14 CONFIRMED as described (static counts corroborate; fingerprint =
  5 coarse fields). Content/tooling mandates — see residuals.
- MUST 15 CONFIRMED: Vercel ran `npm install` (no lockfile → `^` re-resolution)
  while CI ran `bun install --frozen-lockfile`; CI never exercised Postgres.
- MUST 16 RESOLVED by verification: PR #4 open/unmerged, head `40a7adab` →
  base `93bbe767`, 4 commits, 10 files, mergeable_state "clean"; checks green.

## Delivered to PR #5 (branch `fix/audit-2026-12-31-must`, CI green on every pushed head)

| MUST | Fix | Files (remote) |
| --- | --- | --- |
| 1 | Certificate served ONLY from the issued `Certificate` row (cert-mode pass + course complete, G3). Legacy `exam:<id>` read retired; anonymous refused. Contract test pins the closed oracle path. | certificate route, batch9 test |
| 3 | Server-side deadline (POST grades only inside `startedAt + 90min + 60s grace`; late = timeout, nothing banked). GET reuses the open cert attempt (locked window). | exam route |
| 2 | `modeSeparation()` flag on the exam GET; runner banner no longer claims separation unconditionally (UI file pending — see remainder). | serve.ts, exam route |
| 4 (FULL) | `serverGuideGate` (fail-closed): OFF signals honoured; an OPEN CERT ATTEMPT forces Solo from ExamAttempt rows; `postVerdict` is a server fact. Wired into guide, ai-assist (both modes), tutor stream (previously ungated), reason, ai gateway (payload flags stripped). | server-guide-gate.ts + 5 routes |
| 6 | Sole-admin: `promote` refused while an admin exists; atomic `transfer-admin`. | admin/users route |
| 7 | OAuth link-by-email neutralizes the pre-existing password (takeover closed). | oauth.ts |
| 8 | Interview sessions + rooms owner-scoped (GET/POST/DELETE verify; unowned legacy rows invisible); learner-session requires a session and namespaces every persisted artifact by actor (`actorId:sessionId`); guests blocked from destructive shared-floor actions. | interview.ts, interview route, room route, learner-session, action route |
| 10 | Guest links clamp to 7 days total (create AND extend); redemption is a POST behind a NO-STATE GET interstitial (read-only `guestLinkPeek`). Lifecycle test updated. | guest.ts, guest route, auth-guest test |
| 12 | Proof-pin validation hardened: 12+ char claims, named source, KNOWN sourceKind, 20+ char falsification. | proof-board.ts |
| 15 (deps) | Vercel `bun install --frozen-lockfile` / `bun run build` (parity with CI + bun.lock). | vercel.json |

Gates on the full local fix tree (which also holds the remaining files): tsc 0 ·
bun test 2819 pass / 0 fail / 230 files · eslint 0 · fingerprint/census
839/737/0 (main bank unchanged) · content/display/semantic s12 audits CLEAN ·
next build 0 · spoiler-lint 81 chunks CLEAN. Run with `env -u DATABASE_URL`.

## Remaining — implemented + green-verified locally, NOT yet on the remote

1. **Schema + migrations (MUST 8/9 + MUST 11):** `TrainingAttempt.userId`,
   `AiUsageDay` (both schema files + migrations 8/9) + `ai-budget.ts` + the
   four AI routes re-pushed WITH budget lines. **This must land BEFORE the
   training engine** — the engine's `userId` writes/filters require the column
   (remote tsc fails otherwise; signed-in attempts would stop persisting).
2. **Training engine + route (MUST 8):** per-account instance store (`tstore(actorKey)`),
   actor-scoped `skillProfile`/`history`/`readiness`, `userId` on persisted attempts.
3. **store.ts (MUST 5):** `redactAlert` strips `triageGuide`/`actions`/
   `evidence.response`/`evidence.attackTimeline` pre-verdict (172KB file —
   dedicated push).
4. **exam-runner.tsx + exam-mode test (MUST 2 UI):** the entry banner fix +
   the `not.toContain('Separate questions.')` pin (the test also carries the
   `modeSeparation` regime tests, which already pass against the landed serve.ts).
5. **ci.yml (MUST 15 CI):** Postgres service + `prisma migrate deploy` step —
   **cannot be pushed by the GitHub App** (403 "Resource not accessible by
   integration": the App lacks the `workflows` scope; any push containing a
   `.github/workflows/` file is rejected whole). Apply via the GitHub web UI
   (edit `.github/workflows/ci.yml` on the branch) or grant the App the
   `workflows` permission. The exact content is in the local tree at
   `.github/workflows/ci.yml`.
6. Residuals (content/tooling mandates, not code): MUST 13 severity/truth
   decorrelation (needs bank re-authoring + FN/TN truth model), MUST 14
   fingerprint granularity (changing the gate changes the 737/785 counts and
   the +215-to-1,000 mandate math — a mandate-owner decision).

Delivery constraint: the sandbox has no git push credentials; delivery is via
the GitHub plugin's file emission (push_files), bounded ~90KB per call. The
remaining files total ~330KB (schemas 60KB, engine 54KB, store 172KB, exam-runner
46KB, plus small files) — 3–4 further batches.

## Recovery kit

`scripts/reconstruct-audit-fix-{1..5}.py` re-apply the COMPLETE fix
deterministically onto a clean `93bbe767` checkout (they chdir to the repo
root). After running them: regenerate both Prisma clients
(`node_modules/.bin/prisma generate --schema prisma/schema.prisma` and the
sqlite mirror), re-seed with `env -u DATABASE_URL node scripts/ensure-seed.mjs`,
gate with `env -u DATABASE_URL bun test`, then `git diff > download/audit-fix.patch`.

Sandbox hazards: worktrees under `/home/z/my-project/` get recycled (branch
refs wiped with them) — work in the MAIN tree. The shell exports `DATABASE_URL`
pointing at a stale seed — always `env -u DATABASE_URL` for tests/seed.

## Merge guidance

PR #4 (wave-6 registration, 839→887) is independent: no file overlap with this
branch. Recommended order: review + merge THIS branch (it closes the
merge-blocking MUST 1–4, 6, 7 and most of 8), land the schema + training
batches, re-run the gates on the merged main, then merge PR #4.
