# ROADMAP.md — Prioritized Future Work

> Built strictly from findings in this inspection (2026-11-04, git `d9535e1`). "Mandatory" = correctness/security/regression risk; "Optional" = product enhancement.

## 1. Critical correctness & security fixes — **Mandatory**

### R1. Close the ground-truth leak in training start responses
- **Why:** any API consumer can read every answer key (`correct`, `grading`, `alertGroundTruth`) — invalidates the entire grading premise.
- **Current state:** `src/app/api/soc/training/route.ts:50-51,61` returns raw `instance` (`instance.decisions = DecisionDef[]`, `engine.ts:219`).
- **Files:** `route.ts` (+ new test).
- **Acceptance:** `JSON.stringify(startResponse)` contains no `"correct"`/`"grading"`/`"alertGroundTruth"` keys; add automated test; `bun test tests/` still ≥56 pass.
- **Risk:** none — shipped UI already ignores the start body.

### R2. Fix the 5 lint errors (`react-hooks/set-state-in-effect`)
- **Why:** repo claims lint-clean; these mask future real violations and break CI adoption.
- **Files:** `src/components/soc/interaction.tsx:110,118,260,322`, `soc-app.tsx:153`.
- **Acceptance:** `npm run lint` → 0 errors; ⌘K palette, confetti, typewriter, rank-up still behave (agent-browser smoke).
- **Risk:** low; watch for double-render behavior with React 19.

### R3. Gate `/api/soc/ingest` with a shared token (engine ↔ platform)
- **Why:** anonymous alert injection spoofs the training environment.
- **Files:** `ingest/route.ts`, `mini-services/soc-engine/index.ts` (add header), env var (e.g. `SOC_INGEST_TOKEN`, optional for local dev).
- **Acceptance:** POST without token → 401; engine alerts still flow (browser shows new alerts).
- **Risk:** deployment coupling — engine must be restarted with the new env.

### R4. Turn `typescript.ignoreBuildErrors` off
- **Why:** `tsc` is clean today; the flag only hides future breakage.
- **Files:** `next.config.ts`.
- **Acceptance:** `npm run build` passes with the flag removed.
- **Risk:** low now; keep `tsc --noEmit` in the loop.

### R5. Duplicate-`complete` guard (minor correctness)
- **Why:** calling `complete` twice inserts two `TrainingAttempt` rows (same instance id).
- **Files:** `training/engine.ts` (mark instance completed), `route.ts`.
- **Acceptance:** second `complete` → `{ok:false}` or idempotent same-row; test added.

## 2. Evidence integrity & scenario realism — **Mandatory (trust of the product)**

### R6. Evidence-consistency test harness
- **Why:** the whole teaching value rests on "one canonical event source"; currently nothing asserts it.
- **Current state:** consistency is structural (single `makeCtx` + `buildEvidence`), untested; noise alerts share nothing by design.
- **Files:** new `tests/evidence-consistency.test.ts` (start N scenarios per template via direct `engine.ts` calls; assert host/user/IP/timestamp ordering coherent across `logs`/`endpoint.processTree`/`network`/`identity`/`attackTimeline`; assert chain steps share `chainId` + ctx).
- **Acceptance:** 46/46 templates pass; any future template PR runs the same check.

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

### R9. Make the SIEM terminal queries real (bounded)
- **Why:** `huntQueriesFor` generates SPL/KQL per alert (`siem.ts:138-268`) but the terminal is a cosmetic stream; the biggest realism gap vs. LetsDefend-style products.
- **Current state:** terminal-view renders `log:line` socket feed; no query execution.
- **Files:** `terminal-view.tsx`, new `/api/soc/query` that greps the in-memory alert corpus (`store.ts` alerts' `rawLog` + evidence logs) with a tiny whitelist parser (index/timehost/severity filters only).
- **Acceptance:** a hunt query listed on an alert returns ≥ its own source events; unknown syntax → helpful error; no string eval.
- **Tests:** route test executing canned queries against a seeded store.

## 4. L1/L2/L3 training quality

### R10. Level-aware hints
- **Why:** hints are identical across levels (mechanism + content); L1 fresher needs more scaffolding than L3.
- **Files:** `decisions.ts` (hint text per level band), `engine.ts requestHint`.
- **Acceptance:** L1 hints more directive than L3 on the same template; no answer leakage (extend leak test to hints).

### R11. Same-scenario cross-level replays
- **Why:** currently level changes the template pool (no key fits all three); re-running "the same incident" at L2 after L1 is impossible — a missed teaching pattern.
- **Files:** `level-fit.ts` (add a `crossLevel` flag on candidates), `engine.ts pickScenarioKey`, Training Lab UI toggle.
- **Acceptance:** user can opt into "remap this scenario to my level"; evidence identical, script recompiled.

## 5. Replayability & scenario variation

### R12. Seeded generation mode (optional)
- **Why:** unseeded `Math.random()` blocks reproducible tests, bug reports ("I got this weird scenario") and replays.
- **Files:** `ids.ts` RNG helpers (accept seed), `engine.ts` (selection hash → seed).
- **Acceptance:** same seed → identical evidence + options; default remains random; tests use seeds.

### R13. Grow the benign set into `templateKeys`
- **Why:** the 6 v13 benign-lookalike templates are unreachable via category filters (not listed in any `templateKeys`), only via the intersection fallback — an inconsistency between intent and config.
- **Files:** `types.ts TRAINING_CATEGORIES` (add keys), re-run level-fit tests.
- **Acceptance:** filters "phishing"/"admin" etc. can actually select the benign lookalikes.

## 6. Adaptive learning & recommendations

### R14. Weakest-skill drill generator
- **Why:** `recommendNext` exists (engine.ts:548-572) but recommendations are static links; a one-click "drill my weakest skill" that starts a filtered scenario would close the loop.
- **Files:** training-view.tsx (button → `POST start` with `skills:[weakest]`), engine already supports skill filter.
- **Acceptance:** started scenario's skill mapping includes the target skill; attempts move `skillProfile`.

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
### R21. Update stale docs/comments: `RUN-LOCALLY.md` (add engine startup `cd mini-services/soc-engine && bun install && bun run index.ts`), `templates.ts:3` header (46), `academy-tracks.ts:4` header (300 exam questions), `soc-client.ts:253` proxy comment.

## Suggested order

```
Sprint 1 (safety):  R1 → R2 → R5 → R4 → R21
Sprint 2 (trust):   R6 → R7 → R3 → R8
Sprint 3 (depth):   R9 → R10 → R11
Sprint 4 (loop):    R14 → R15 → R12 → R13 → R16
Continuous:         R17-R20 polish
```

Each item above is sized to be one focused PR with its own tests; none requires a schema change except R7 and R15 (both additive, `prisma db push` with a `db/custom.db` backup first).
