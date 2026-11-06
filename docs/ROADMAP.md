# ROADMAP.md — Prioritized Future Work

> Built strictly from findings in this inspection (2026-11-04, git `d9535e1`). "Mandatory" = correctness/security/regression risk; "Optional" = product enhancement.
> **UPDATE 2026-11-04 (post-fix pass): R1, R2, R4, R6 and R9 are DONE** — verified by `bun test tests/` (106 pass incl. `training-api.test.ts`, `evidence-consistency.test.ts`, `siem-query.test.ts`), `npm run lint` → 0 errors, `npm run build` passing with `ignoreBuildErrors` removed, and a live browser check of the terminal `query` command and a phish-to-c2 campaign (shared payload hash, campaign clock, C2 DNS resolving to the attacker IP).
> **UPDATE 2026-11-06: R3, R5, R10, R13 and R14 are ALSO DONE** — R3 ingest gate (`SOC_INGEST_TOKEN` + `x-soc-ingest-token` header, constant-time compare, unset = local-dev open) with `tests/ingest-auth.test.ts`; R5 verified already guarded (`engine.ts` completeScenario rejects non-active instances before any DB write); R10 level-aware hints (L1 directive "Start here" scaffold / L2 baseline / L3 Socratic reframes) with route-level contract tests; R13 verified by audit script — all 90 templates reachable via category filters; R14 verified already wired (recommendation banner one-click starts a skill-filtered scenario). Suite now 125 pass.

## 1. Critical correctness & security fixes — **Mandatory**

### R1. Close the ground-truth leak in training start responses — ✅ DONE (2026-11-04)
- **Fix shipped:** `engine.ts` now returns a sanitized `ClientScenarioInstance` (`sanitizeInstance()` — decisions map through `toDecisionDTO`) for `startScenario`/`startFromAlert`; raw `DecisionDef[]` never crosses the API.
- **Regression test:** `tests/training-api.test.ts` drives the REAL route handlers (`POST start`, `start-alert`, `decide`, `hint`, `GET state`, `GET catalog`) and deep-scans every JSON key for `correct`/`grading`/`alertGroundTruth`/`hintPenalty`.

### R2. Fix the 5 lint errors (`react-hooks/set-state-in-effect`) — ✅ DONE (2026-11-04)
- **Fix shipped:** render-adjust pattern for palette reset (`interaction.tsx`), rAF-scheduled setState for Confetti + rank-up (`interaction.tsx`, `soc-app.tsx`), typewriter no longer resets state in the effect body. `npm run lint` → 0 errors; palette/confetti/typewriter verified in browser.

### R3. Gate `/api/soc/ingest` with a shared token (engine ↔ platform) — ✅ DONE (2026-11-06)
- **Fix shipped:** route requires `x-soc-ingest-token` to equal `SOC_INGEST_TOKEN` (constant-time compare) whenever the env var is set; unset keeps local dev open. `mini-services/soc-engine/index.ts` sends the header from its own env. Documented in `RUN-LOCALLY.md`.
- **Tests:** `tests/ingest-auth.test.ts` — no header → 401, wrong header → 401, matching header → 200, invalid payload with valid token → 400, unset → open.

### R4. Turn `typescript.ignoreBuildErrors` off — ✅ DONE (2026-11-04)
- **Fix shipped:** flag removed from `next.config.ts`; `npm run build` passes with type-checking enabled (verified).

### R5. Duplicate-`complete` guard (minor correctness) — ✅ DONE (verified 2026-11-06)
- **State:** `completeScenario()` rejects any instance whose status is not `active` BEFORE scoring or the DB write (`engine.ts`), so a second `complete` returns `{ok:false}` and inserts nothing.

## 2. Evidence integrity & scenario realism — **Mandatory (trust of the product)**

### R6. Evidence-consistency test harness — ✅ DONE (2026-11-04, supersedes the original spec)
- **Fix shipped:** `tests/evidence-consistency.test.ts` (20 tests). The GOLD-STANDARD campaign **phish-to-c2** is now genuinely coherent, not just asserted: `engine.buildCampaign()` threads ONE story ctx (victim host/user, one attacker IP/domain, one `dropperSha`) plus a campaign clock (`stageEventTs` per stage, ascending, ending before detection) through `buildAlert` → `buildEvidence`. Every stage's artifacts anchor on the same clock; `eventTime` = the stage's canonical time.
- **Also fixed along the way (all caught by the new tests):** C2/dropper DNS resolved to the victim's own IP (now the attacker IP); dropper beacon connected to itself (now `dst = attacker IP`); hardcoded `10.0.2.55` replaced with `ctx.intIP`; email purge list disagreed with the raw log `recipients=N`; EDR-log filehash could contradict `endpoint.files[0].sha256` (single `fileSha` per binary); 9 benign templates leaked the verdict label in analyst-visible `actions` ("Close as False Positive"); `pentest` leaked "Correct disposition: Benign True Positive" in `why`/actions; attackTimeline/events/logs are now chronologically sorted by construction.
- **Universal invariants:** every template × every chain — parseable timestamps never after detection, sorted chronology, unique pids + resolvable parent refs, no grading meta in analyst-visible text.
- **Note (remaining, by design):** `queue.role` ('primary'/'chain'/'noise') is still shipped and displayed — a UI product decision, not a grading field.

### R7. Template version stamping for attempts
- **Why:** attempts store `scenarioKey` only; template edits silently change what old reports refer to.
- **Files:** `templates.ts` (export `TEMPLATE_VERSION`), `training/engine.ts` (stamp instance), `prisma/schema.prisma` + `db:push` (add `templateVersion` column to `TrainingAttempt`), report display.
- **Acceptance:** existing rows read fine (nullable column); new rows carry version.
- **Risk:** SQLite migration — use `prisma db push` (project convention) with backup of `db/custom.db`.

### R8. Containment answer-set exposure (design decision)
- **Why:** `alert.actions` (shipped pre-answer) *is* the `containment-select` answer.
- **Current state:** documented in API_AND_DATA_MODELS §4.2; scenarios are "meant to be solvable", so this is a product call.
- **Options:** keep (document) or order-shuffle/redact until the containment step is active.
- **Files:** `store.ts redactAlert`, `decisions.ts:288-329`.

## 3. Core investigation & query functionality — **High value**

### R9. Make the SIEM terminal queries real (bounded) — ✅ DONE (2026-11-04)
- **Fix shipped:** `src/lib/soc/shared/siem-query.ts` — a dependency-free bounded SPL-style engine over the generated alert events (field ops `= != > < >= <=`, quoted keywords, `index=` aliases, `stats count|dc|sum|avg|min|max [as] by`, `where`, `sort`, `head`, `tail`, `dedup`, `table`, `fields`). Hard caps: 500 chars, 6 stages, 200 rows, 50 groups; descriptive errors; no eval; grading meta structurally unreachable (row allowlist).
- **Wired:** `terminal-view.tsx` `query`/`spl` command + help + quick chip (client-side over the live store — the redacted client alerts cannot leak answers either).
- **Tests:** `tests/siem-query.test.ts` (20 tests) incl. bounds enforcement, error handling and a no-leak guarantee. Verified live in the browser: `query index=* | stats count by severity`.
- **Remaining (optional):** an `/api/soc/query` route + evidence-log-level search (the current surface covers top-level alert fields + rawLog text).

## 4. L1/L2/L3 training quality

### R10. Level-aware hints — ✅ DONE (2026-11-06)
- **Fix shipped:** `decisions.ts compileScript` now levelizes every decision's hints: **L1** gets an extra directive first hint ("Start here: open the {strongest unlocked} tab…" — navigational only, no verdict content); **L2** unchanged baseline; **L3** reframes directive openers as Socratic questions via a bounded rewrite map (unmatched hints pass through, so nothing new can leak).
- **Tests:** route-level contract tests in `training-api.test.ts` (L1 starter present + leak-free, L3 no directive openers, L2 untouched).

### R11. Same-scenario cross-level replays
- **Why:** currently level changes the template pool (no key fits all three); re-running "the same incident" at L2 after L1 is impossible — a missed teaching pattern.
- **Files:** `level-fit.ts` (add a `crossLevel` flag on candidates), `engine.ts pickScenarioKey`, Training Lab UI toggle.
- **Acceptance:** user can opt into "remap this scenario to my level"; evidence identical, script recompiled.

## 5. Replayability & scenario variation

### R12. Seeded generation mode (optional)
- **Why:** unseeded `Math.random()` blocks reproducible tests, bug reports ("I got this weird scenario") and replays.
- **Files:** `ids.ts` RNG helpers (accept seed), `engine.ts` (selection hash → seed).
- **Acceptance:** same seed → identical evidence + options; default remains random; tests use seeds.

### R13. Grow the benign set into `templateKeys` — ✅ DONE (verified 2026-11-06)
- **State:** audit script (`scripts/audit-r13-benign-reach.ts`) confirms **0 unlisted templates** — every one of the 90 keys is reachable through `TRAINING_CATEGORIES` (directly or via a chain).

## 6. Adaptive learning & recommendations

### R14. Weakest-skill drill generator — ✅ DONE (verified 2026-11-06)
- **State:** the Training Lab recommendation banner ("Recommended for you — targeted at your weakest skills") one-click starts `recommendNext()`'s skill-filtered selection via `start(r.selection)`; the engine honors the `skills` filter when picking the template.

## 7. SOC Shift debrief & reporting

### R15. Shift debrief artifact
- **Why:** shift mode ends with a `summary` decision, but there is no persistent handover note (a real SOC staple the exams teach).
- **Files:** `decisions.ts` shift branch (collect per-item classifications), new action `shift-debrief` persisting a report row (reuse `LessonProgress` or new model), dashboard link.
- **Acceptance:** after shift, Career shows the debrief with queue stats; survives restart (persisted).

## 8. L3 hunting & detection engineering

### R16. Detection-gap feedback loop
- **Why:** `tune`/`rule-review` decisions grade against static options; a real "gap" narrative (the noise templates that evaded rules) would teach detection engineering properly.
- **Files:** `decisions.ts` detection branch, `ioa.ts`, new report section listing which NOISE templates the "current rules" would miss.
- **Acceptance:** detection-mode report names ≥1 evaded benign/FP template and links its rule card.

## 9. Performance, accessibility, UX polish — **Optional**

### R17. Reduce lint relaxation + enable React hooks rules fully (after R2).
### R18. Accessibility pass on the triage workspace (keyboard nav through evidence tabs, focus rings — current custom interactions rely on hover).
### R19. Virtualize the alert queue >100 items and the academy exam list.
### R20. Clean unused dependencies (`next-auth` either wire up per S1 or remove; drop `@dnd-kit/*`, `@tanstack/*`, `@mdxeditor/editor`, `docx`, `framer-motion`, `next-intl`, … — install-time only, zero runtime cost).
### R21. Update stale docs/comments — ✅ DONE (verified 2026-11-06)
- `RUN-LOCALLY.md` now documents engine startup AND the `SOC_INGEST_TOKEN` shared secret; `templates.ts:3` header already reads 90; `academy-tracks.ts` no longer exists (reorganized into `academy-exam-meta.ts` etc.); `soc-client.ts` proxy comment is accurate (`/engine/` → 127.0.0.1:3004).

## Suggested order

```
Sprint 1 (safety):  R1 → R2 → R5 → R4 → R21   ✅ done except R21
Sprint 2 (trust):   R6 → R7 → R3 → R8         ✅ R6, R3 done; R7, R8, R21 open
Sprint 3 (depth):   R9 → R10 → R11            ✅ R9, R10 done; R11 open
Sprint 4 (loop):    R14 → R15 → R12 → R13 → R16   ✅ R14, R13 done; R15, R12, R16 open
Continuous:         R17-R20 polish             open
```

Each item above is sized to be one focused PR with its own tests; none requires a schema change except R7 and R15 (both additive, `prisma db push` with a `db/custom.db` backup first).
