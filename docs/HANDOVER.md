# BlueTeamDeck SOC — Technical Handover

> **Repository-verified:** 2026-11-04, at git `d9535e1` ("v21 ULTRAVIOLET theme + advanced interaction kit", main branch).
> Every claim below was checked against the current working tree. Verification status vocabulary: **Implemented** (code exists) / **Functionally verified** (exercised during this inspection) / **Automated-test verified** (named test in `tests/`, run by this inspection) / **Partial** / **Planned** (discussed historically, absent in code) / **Unknown**.

---

## 1. What this project is

A **single-tenant, browser-based SOC analyst training simulator**: a production-styled Security Operations Center workspace where a live detection engine streams simulated telemetry, real-looking alerts arrive continuously, and the user triages, investigates and closes them. On top of the workspace sit three learning layers:

1. **Training Lab** — generated, graded scenario investigations (6 modes, 4 difficulties, L1/L2/L3) with server-side scoring, hints, XP and skill profiles.
2. **Investigation School** — fresher-oriented teaching tracks (Day-0 primer, 9 module lessons, a 7-step investigation method with a guided case simulation) with localStorage progress.
3. **Academy** — 5 tier tracks (SOC-100 → SOC-501), 22 lessons, 66 lesson quizzes and 3 × 100-question certification exams, graded server-side.

Intended users: one learner at a time (progress is a global singleton — see §7 "Security"). There is **no authentication**; anyone who can reach the app shares the same analyst profile.

What makes it different from a dashboard or static quiz: alerts are **generated continuously by a separate Bun microservice** (`mini-services/soc-engine`), pushed over HTTP + Socket.IO, and every training scenario is **assembled at request time from 46 detection templates and 7 multi-stage chains** with internally-consistent evidence (raw logs, process trees, timelines, network flows, identity data all derived from one shared entity context). Grading, hints and ground truth are server-side only.

## 2. Where things live (repository map, condensed)

```
/home/z/my-project
├─ prisma/schema.prisma          # 8 models (SQLite) — see API_AND_DATA_MODELS.md
├─ db/custom.db                  # shipped SQLite database (pre-populated)
├─ mini-services/soc-engine/     # Bun + Socket.IO detection engine, port 3004 (225 lines, index.ts)
├─ src/app/
│  ├─ page.tsx                   # renders <SocApp/> — the whole UI is one page
│  ├─ globals.css                # design tokens + interaction CSS (v21 "Ultraviolet" theme)
│  ├─ engine/[[...path]]/route.ts# HTTP/WS proxy → 127.0.0.1:3004
│  └─ api/soc/…                  # 14 route handlers (see API_AND_DATA_MODELS.md)
├─ src/components/soc/           # 18 view/shell components + training/ subfolder (see below)
├─ src/lib/soc/                  # domain logic (the heart of the app)
│  ├─ store.ts (1735 ln)         # server-side singleton state + all mutations + Prisma persistence
│  ├─ shared/                    # ids.ts (RNG, pools), templates.ts (46 archetypes), evidence.ts
│  │                             #   (evidence builder), siem.ts (risk/entities/hunt queries), level-fit.ts
│  ├─ training/                  # types.ts (config/DTOs), engine.ts (scenario lifecycle), decisions.ts
│  │                             #   (15 decision kinds + grading), module-lessons.ts, investigation-method.ts
│  ├─ academy*.ts                # curriculum, quiz banks, 3×100-question exams, glossary
│  ├─ intel*.ts                  # static intel, deterministic enrichment, live internet TI (20+ sources)
│  ├─ ioa.ts, vuln-mgmt.ts, playbooks.ts
├─ src/store/soc-client.ts       # zustand client store + Socket.IO client + polling fallback
├─ src/components/soc/           # soc-app.tsx (shell/nav), dashboard/triage/incidents/network/intel/
│  │                             # detections/vulns/playbooks/terminal/academy/career/training views,
│  │                             # triage-tabs.tsx (evidence tabs), bits.tsx (shared UI), interaction.tsx (v21 kit)
│  └─ training/                  # scenario-workspace.tsx, module-lessons.tsx, investigation-method.tsx
├─ tests/                        # training.test.ts, vuln-mgmt.test.ts (bun test) + 3 container scripts
├─ scripts/                      # one-off audit/report/e2e helper scripts (not product code)
├─ RUN-LOCALLY.md                # setup doc (does NOT mention the engine service — gap)
├─ Caddyfile                     # :81 reverse proxy → :3000 (sandbox preview helper)
└─ docs/                         # this handover (8 files)
```

Entry points: `src/app/page.tsx` → `src/components/soc/soc-app.tsx` (client shell); server logic starts at the API routes; engine starts at `mini-services/soc-engine/index.ts`.

Canonical implementations (do not duplicate):
- Scenario generation/grading: `src/lib/soc/training/engine.ts` + `decisions.ts`. The triage "practice this alert" flow reuses the same engine via `POST /api/soc/training {type:'start-alert'}` — it is *not* a second engine.
- Alert state/mutations: `src/lib/soc/store.ts` `act()` dispatcher (31 action types) — the single write path behind `POST /api/soc/action`.
- Evidence building: `src/lib/soc/shared/evidence.ts` `buildEvidence()` — the only place evidence tabs' content is produced.

## 3. Feature inventory (status matrix)

Full matrix with per-feature verification: see **[FEATURE_STATUS.md](./FEATURE_STATUS.md)**. Headline:

| Area | Status |
|---|---|
| 12-view SOC workspace (dashboard, triage, incidents, network, intel, IOA detections, vulns, playbooks, SIEM terminal, training, academy, career) | Implemented; functionally verified this inspection (browser) |
| Live detection engine (Bun:3004, 4 intensities, chains, telemetry) | Implemented; functionally verified (alerts flowed, intensity switch worked) |
| Training Lab: 53 archetypes, 6 modes, 15 decision kinds, server grading | Implemented; **56/56 automated tests pass**; counts verified in code |
| Triage flow: redaction, evidence tabs, guided practice, escalation→incidents | Implemented; partially verified (browser + DB) |
| Academy: 22 lessons, 66 quiz questions, 3×100-question exams | Implemented; server-side quiz grading verified in code; exam E2E historically claimed (not re-run now) |
| Career: XP/rank, skill radar, certifications, achievements, report export | Implemented; verified in browser; XP persisted (Prisma `AnalystProfile.xp=179`) |
| Vulnerability management (VPR, SLA, scans, verification) | Implemented; **its own test file passes** (56 total includes 40 VM tests) |
| AI mentor (`/api/soc/ai-assist`, z-ai-web-dev-sdk) | Implemented; **not exercised** in this inspection (needs working SDK env) |
| Live threat intel fan-out (20+ internet sources) | Implemented; **not exercised** (needs network + optional API keys) |
| Authentication / multi-user | **Absent** (next-auth installed but unconfigured) |
| i18n (next-intl), dnd-kit, react-query, mdxeditor, docx… | **Unused dependencies** (installed, not imported by SOC code) |

## 4. Recent implementation history (git-verified)

```
d9535e1 v21 ULTRAVIOLET theme + advanced interaction kit      ← HEAD (2026-11-04)
c020d55 v20 'advanced interaction' pass (motion, XP juice)
aed1074 v19 'Neon SOC' theme (navy/cyan)
61dd73b v18 Investigation Method track (7 steps + guided case)
877b59c v17 Investigation School fresher track (Day-0 primer)
d8f7f91 v16 Training Lab Investigation School (9 modules)
01844cf v15 IOA detection engine (behavioral correlation)
0ac2972 v14 full-spectrum upgrade of 5 thin modules
1ba7e4d/164111e intel: live IOC engine + runtime API keys
9a3d75d Vulnerability Management v2
b8aeb4c Academy v2 (TryHackMe-style)
77b360a v13 level-based training (L1/L2/L3 + Training Lab)
0b847b5 v12 SIEM/XDR-grade alerts & incidents
```

- v19–v21 are **pure presentation/interaction** layers (CSS remap + client interaction kit in `src/components/soc/interaction.tsx`). They did not touch training logic, API contracts, or the DB.
- v13 introduced the L1/L2/L3 training model; v16–v18 layered the teaching tracks on top. The training engine (`src/lib/soc/training/*`, `shared/*`) predates v21 and is stable.
- Interim commits with UUID-looking messages (`0cb6dca`, `a89fe5a`, …) are system checkpoints.
- **Uncommitted right now:** only file-mode changes (`chmod +x`) on `src/components/soc/interaction.tsx` and `use-lab-xp.ts` — zero content diff, safe to ignore or commit as mode fix.
- **Documentation drift found:** `RUN-LOCALLY.md` omits the engine service; `src/lib/soc/shared/templates.ts:3` still says "28 scenarios" (actual 46); `src/lib/soc/academy-tracks.ts:4` says "30 exam questions" (actual 300); `src/store/soc-client.ts:253` comment claims Next rewrites handle the WS proxy (it's actually the route handler).

## 5. Verification performed during this inspection (2026-11-04)

| Check | Command | Result |
|---|---|---|
| Unit/integration tests | `bun test tests/` | **56 pass, 0 fail** (2 files, 1084 expect calls) — run by this inspection |
| Type check | `npx tsc --noEmit` | **exit 0, clean** |
| Lint | `npm run lint` | **5 errors** (`react-hooks/set-state-in-effect`: `interaction.tsx:110,118,260,322`, `soc-app.tsx:153`) — v20/v21 interaction code; runtime impact none observed |
| Production build | `npm run build` | **passed** (2026-11-04, same tree) |
| Browser smoke | agent-browser @1440×900 + 390×844 | boot → dashboard, ⌘K palette (filter + action exec), intensity pill, ticker, career & training views, mobile layout — all rendered, no console errors |
| DB read (Prisma) | read-only node script | `TrainingAttempt`=2, `AnalystProfile.xp`=179, `Achievement`=2, `VulnAssignment`=2, `ScanRun`=5, `LessonProgress`=0, `PlaybookStep`=0 |
| Engine liveness | `GET /engine/socket.io/?EIO=4&transport=polling` | HTTP 200 through the Next proxy |

Not exercised (see TESTING_AND_SECURITY.md for why/how): AI mentor round-trip, live TI lookups, exam E2E, multi-instance behavior, full L1→L3 progression across all modes.

## 6. Non-negotiable invariants for future work

1. **Server-side grading authority.** `DecisionDef.correct/grading/alertGroundTruth` (`src/lib/soc/training/types.ts:168-174`) must never be serialized to the client. Enforced since 2026-11-04: `sanitizeInstance()` in `training/engine.ts` is the only sanctioned projection; `tests/training-api.test.ts` deep-scans the real route handlers.
2. **`redactAlert()`** (`src/lib/soc/store.ts:55-62`) must keep stripping `groundTruth`/`why` until classification.
3. **Persistence boundary:** alerts/incidents/shift/notifications are intentionally memory-only (reset on restart); profile/achievements/lessons/playbook-steps/VM-lifecycle/scan-runs/training-attempts persist via Prisma. Don't "fix" one into the other without a product decision.
4. **Socket path `/engine/`** requires `skipTrailingSlashRedirect: true` in `next.config.ts` and the route-handler proxy — don't replace with a rewrite.
5. **XP systems are three separate ledgers:** triage XP + academy quiz XP → `AnalystProfile` (Prisma); Training Lab XP → same profile via `grantTrainingRewards` (`store.ts:1665-1675`); Investigation School XP → **localStorage only** (`soc-lab-lesson-progress-v1`), merged at display time (`useLabXp`, `soc-app.tsx`).
6. Progress sync event: `soc-lab-progress` window event must stay eager (outside React updaters) — see AI_CODING_GUIDE.md.

## 7. Key risks (details in TESTING_AND_SECURITY.md)

- **No auth anywhere** incl. `/api/soc/action` (31 mutation types) and `reset`; single global profile; `/api/soc/ingest` accepts anonymous alerts.
- ~~**Ground-truth leak** in `POST /api/soc/training` start responses~~ **FIXED 2026-11-04** (`sanitizeInstance()` + route-level regression tests).
- ~~`next.config.ts` sets `typescript.ignoreBuildErrors: true`~~ **REMOVED 2026-11-04** — type-check now gates `npm run build`.
- Alerts/incidents lost on restart (by design, but must be stated in any product claim).

## 8. Where to go next

Read in this order: **ARCHITECTURE.md** (how it runs) → **TRAINING_ENGINE.md** (how scenarios work) → **API_AND_DATA_MODELS.md** (contracts) → **FEATURE_STATUS.md** (what exists) → **TESTING_AND_SECURITY.md** (what's proven/broken) → **ROADMAP.md** (what to do) → **AI_CODING_GUIDE.md** (rules of engagement).

---

## 9. Post-fix update — 2026-11-04 (the ChatGPT fix list, all five shipped)

| # | Fix | Where | Proof |
|---|---|---|---|
| 1 | **Secure the training response** — hidden grading fields (`correct`/`grading`/`alertGroundTruth`/`hintPenalty`) stripped from scenario-start via `sanitizeInstance()`; contract pinned by driving the REAL route handlers | `training/engine.ts`, `tests/training-api.test.ts` (10 tests) | live `POST start` JSON contains none of the 4 keys; 106/106 tests |
| 2 | **One gold-standard investigation** — `engine.buildCampaign()` threads ONE story through every stage: shared victim host/user, one attacker IP/domain, one `dropperSha`, campaign clock (`stageEventTs` ascending, pre-detection) | `engine.ts`, `templates.ts`, `evidence.ts`, `ids.ts` | live phish-to-c2: dropped-file hash == dropper rawLog == dropper file hash; C2 domain → attacker IP; beacon dwell == campaign clock |
| 3 | **Evidence-consistency tests** — 20 tests: gold campaign coherence, all 7 chains' clocks, universal invariants (timestamps ≤ detection, sorted chronology, process-tree integrity, benign coherence, no verdict leaks in description/actions) | `tests/evidence-consistency.test.ts` | caught & fixed 10 real contradictions (DNS→self, hardcoded IPs, recipient mismatch, hash drift, verdict-label leaks) |
| 4 | **Bounded SIEM query execution** — dependency-free SPL-style engine over generated events (`stats/where/sort/head/tail/dedup/table/fields`, `index=` aliases), wired into the terminal as `query`/`spl` + chip | `shared/siem-query.ts`, `terminal-view.tsx`, `tests/siem-query.test.ts` (20 tests) | browser: `query index=* | stats count by severity` renders a live table |
| 5 | **Quality gates** — `typescript.ignoreBuildErrors` removed (build type-checks); 5 `set-state-in-effect` lint errors fixed (render-adjust + rAF patterns) | `next.config.ts`, `interaction.tsx`, `soc-app.tsx` | `npm run build` passes with gate on; `npm run lint` → 0 errors |

Suite is now **106 tests / 0 fail** across 5 files; lint 0; build green. Remaining top risks unchanged: no auth, open ingest, duplicate `complete` (ROADMAP R3/R5).
