# AI_CODING_GUIDE.md — Durable Rules for Future AI Coding Assistants

> Distilled from a full repository inspection (2026-11-04, git `d9535e1`). These rules are project-specific; they exist to prevent the failure modes this codebase is actually prone to. Read `docs/HANDOVER.md` first; this file is the operating manual.

## A. Before you change anything

1. **Read before writing.** Inspect the existing implementation of any feature you touch. Canonical implementations (do NOT create parallel ones):
   - Scenario generation/grading: `src/lib/soc/training/engine.ts`, `decisions.ts`
   - Evidence building: `src/lib/soc/shared/evidence.ts` (`buildEvidence`)
   - Alert state + mutations: `src/lib/soc/store.ts` (`act()` — the single write path behind `/api/soc/action`)
   - Entity pools / RNG / ids: `src/lib/soc/shared/ids.ts`
   - Level suitability: `src/lib/soc/shared/level-fit.ts`
   - Client state/socket: `src/store/soc-client.ts`
2. **The repo is the source of truth.** Chat history and even these docs can drift; verify against code. Stale comments already exist (`templates.ts:3` "28 scenarios", `academy-tracks.ts:4` "30 exam questions", `soc-client.ts:253` "Next rewrites").

## B. Hard invariants (breaking these is a regression)

1. **Grading is server-side and stays server-side.** `DecisionDef.correct/grading/alertGroundTruth/hintPenalty` (`src/lib/soc/training/types.ts:168-174`) must never reach the client: not in API responses, page props, HTML, logs, error messages, or AI context. Use `toDecisionDTO` (`decisions.ts:89-95`). *Known open bug:* start responses leak raw `instance.decisions` — fix it (ROADMAP R1), don't copy the pattern.
2. **`redactAlert()` (`store.ts:55-62`) must keep stripping `groundTruth`/`why` until classification.** Any new alert-bearing response must go through it.
3. **Server validation is authoritative.** Client-side checks are UX only. Any new input (route or action type) needs server-side validation — note zod is installed but unused; existing routes use manual checks.
4. **Persistence boundary:** memory-only (alerts, incidents, shift, notifications, active scenario instance) vs Prisma-persisted (`AnalystProfile`, `Achievement`, `LessonProgress`, `PlaybookStep`, `VulnAssignment`, `ScanRun`, `TrainingAttempt`) is a deliberate design (see `docs/ARCHITECTURE.md §4`). Do not silently move state across that line.
5. **Socket path:** the browser connects with `path:'/engine/'` (trailing slash) and `transports:['polling']`; this depends on `skipTrailingSlashRedirect:true` in `next.config.ts` and the streaming route handler `src/app/engine/[[...path]]/route.ts`. Do not "simplify" to a Next rewrite — polling POSTs need body streaming (`duplex:'half'`).
6. **Three XP ledgers** (triage+academy+training → Prisma `AnalystProfile`; Investigation School → localStorage `soc-lab-lesson-progress-v1`; display merge via `useLabXp`). Don't unify without a product decision, and don't double-grant.
7. **Progress-sync event:** Investigation School mutations must call `saveLabProgress()` then `window.dispatchEvent(new Event('soc-lab-progress'))` **eagerly (outside React setState updaters)** — see `investigation-method.tsx mutate()` and `use-lab-xp.ts`. This avoids setState-during-render warnings and cross-component sync bugs.
8. **Alert IDs are engine-authoritative.** The engine POSTs to `/api/soc/ingest` and dedup is by `id` (cap 300). Never mutate `alert.id`; never assume ids are ordered.
9. **Severity taxonomy is fixed** (`Severity` in `shared/ids.ts`) and semantic colors (red/orange/yellow/emerald) are reserved for it — theme remaps live in `src/app/globals.css @theme` and intentionally repurpose legacy `cyan-*`/`violet-*`/`teal-*` class names. Read that file before "fixing" color classes that look wrong.
10. **DB changes:** additive only, via `npm run db:push` (project convention, `--accept-data-loss` is in the script — so **back up `db/custom.db` first**). No destructive migrations, no dropping columns that hold attempt history.

## C. Working rules

1. **Do not rebuild implemented features.** Check `docs/FEATURE_STATUS.md` first; if a variant is needed, extend the existing module.
2. **Preserve historical training attempts.** `TrainingAttempt` rows are append-only. Changing decision kinds/points changes future grading only; never rewrite or delete old rows. When altering templates, consider `templateVersion` stamping (ROADMAP R7).
3. **Timestamps:** everything sim-time is derived from one `createdAt` via `isoMinus()` (`evidence.ts:60-70`) and stored as ISO-UTC; display formatting is client-side. Keep it that way — no timezone mixing in evidence.
4. **Don't fabricate results.** Never claim a test/build/lint result you didn't run. The verification commands:
   ```bash
   bun test tests/        # expect ≥106 pass, 0 fail
   npx tsc --noEmit       # expect exit 0
   npm run lint           # expect 0 errors (was 5 — fixed 2026-11-04; keep it at 0)
   npm run build          # standalone build + static copy; TS errors now FAIL the build
   ```
5. **Scope discipline:** report exactly which files changed, whether the DB schema changed, which tests were run and their results, and what remains risky. Do not refactor unrelated code "while you're there".
6. **No machine-specific paths or undocumented env assumptions.** Env vars in play: `DATABASE_URL` (required); `VIRUSTOTAL_API_KEY` / `ABUSEIPDB_API_KEY` / `OTX_API_KEY` / `GREYNOISE_API_KEY` (optional TI keys, read dynamically, or set at runtime via `/api/soc/intel/keys`). The AI SDK needs no app-level env var. Never print secret values.
7. **Testing expectations for changes:**
   - Training engine change → extend `tests/training.test.ts` (runners: `bun test`).
   - New decision kind → add grader test + script-compilation test + leak assertion.
   - New route → manual curl + consider a route test; remember **no auth exists** (don't rely on session).
   - UI change → agent-browser smoke at 1440×900 and 390×844; check console for errors; the app text is case-transformed by CSS (`uppercase`) so DOM probes must be case-insensitive.
8. **Browser-testing gotchas:** refs drift between snapshots — prefer `eval` + DOM queries; socket events are asynchronous — wait after actions; the dev server must be running (`npm run dev`, port 3000) and the engine separately (`cd mini-services/soc-engine && bun run index.ts`, port 3004) or the UI degrades to HTTP polling (works, but no live stream).
9. **Single-instance reality:** two Next processes or two engine processes are unsupported (globalThis singletons, fixed ports, memory adapter). Don't "fix" concurrency issues by assuming multi-instance; if multi-tenant is ever required, that's a roadmap project (auth + user scoping), not a patch.
10. **Lint rules are deliberately relaxed** (~30 disabled in `eslint.config.mjs`). New code should still avoid `any`, unused vars, and synchronous setState-in-effect (the 5 v21 errors were fixed 2026-11-04 via render-adjust/rAF patterns — don't add more).

## D. Known open items at time of writing (do not re-report as discoveries; do close them)

- ~~R1 ground-truth leak~~ **CLOSED 2026-11-04** (`sanitizeInstance` + `tests/training-api.test.ts`).
- ~~R2 five lint errors~~ **CLOSED 2026-11-04** (`npm run lint` → 0).
- ~~R4 `ignoreBuildErrors:true`~~ **CLOSED 2026-11-04** (build type-checks).
- ~~R6 evidence-consistency tests~~ **CLOSED 2026-11-04** (`tests/evidence-consistency.test.ts` + gold-standard phish-to-c2 story in `engine.buildCampaign`).
- ~~R9 cosmetic SIEM terminal~~ **CLOSED 2026-11-04** (`shared/siem-query.ts` + terminal `query` command + `tests/siem-query.test.ts`).
- R3 open `/api/soc/ingest`; R5 duplicate `complete` rows.
- Stale docs: `RUN-LOCALLY.md` missing engine startup; three stale header comments (§A.2).
- Untracked runtime dirs: `data/` (TI keys), `dev.log`, `tool-results/` — gitignored or ephemeral; don't commit them.
- Working tree may show mode-only diffs (`100644→100755`) on `src/components/soc/interaction.tsx` and `use-lab-xp.ts` — sandbox artifact, zero content change.

## E. Quick orientation checklist for a new session

1. `git log --oneline -10` — see where HEAD is.
2. Skim `docs/HANDOVER.md` §2 (repo map) and `docs/ARCHITECTURE.md` §4 (memory vs DB).
3. `bun test tests/ && npx tsc --noEmit` — establish baseline before touching anything.
4. Identify the subsystem (training → `docs/TRAINING_ENGINE.md`; API/DB → `docs/API_AND_DATA_MODELS.md`; security → `docs/TESTING_AND_SECURITY.md`; planned work → `docs/ROADMAP.md`).
5. Make the change additive, test it, report facts.
