# FEATURE_STATUS.md — Feature Inventory & Verification Status

> Verified 2026-11-04 at git `d9535e1`. Status vocabulary: **Verified-Auto** = covered by a passing test in `tests/` that this inspection ran; **Verified-Run** = exercised by this inspection (browser/DB/engine); **Verified-Code** = logic read and confirmed in source, not executed; **Partial** / **Absent** / **Unknown**.

## Matrix

| Feature | Status | Main files | Backend/API | DB persistence | Verification | Known gaps |
|---|---|---|---|---|---|---|
| App shell, 12-view nav, command palette (⌘K), ticker, theme v21 | Implemented | `src/components/soc/soc-app.tsx`, `interaction.tsx`, `bits.tsx`, `src/app/globals.css` | — | — | Verified-Run (desktop+mobile, palette action executed, no console errors) | ~~5 lint errors~~ **fixed 2026-11-04** (`npm run lint` → 0) |
| Dashboard (KPIs, charts, SLA watchlist, severity mix) | Implemented | `dashboard-view.tsx`, recharts | `GET /api/soc/state` metrics | memory metrics only | Verified-Run | — |
| Alert queue + filters (level-suitable, severity, search) | Implemented | `triage-view.tsx` (queue, `levelsOf`, level selector at :852) | `GET /api/soc/state` | memory | Verified-Run | queue is newest-100 of memory cap 300 |
| Alert detail: 6+ evidence tabs (overview/logs/events/timeline/identity/endpoint/network/related/AI) | Implemented | `triage-tabs.tsx` (985 ln), `GET /api/soc/alert/[id]` | `alert/[id]/route.ts` | memory | Verified-Code + partially Run | evidence blob is large; lazy-loaded per alert |
| Answer-leak redaction (groundTruth/why until classified) | Implemented | `store.ts:55-62 redactAlert` | state + alert routes | n/a | **Verified-Auto** (`tests/training.test.ts` "answer-leak protection" ×3) | `alert.actions` array still ships and *is* the containment answer set (by design; documented) |
| Classification (TP/FP/BTP) + XP + accuracy metrics | Implemented | `store.ts act()` `classify`, `XP_BY_SEV` | `/api/soc/action` | `AnalystProfile` counters | Verified-Run (browser) | — |
| Escalation → Incident creation (NIST phases) | Implemented | `store.ts:499-517`, `incidents-view.tsx` | `/api/soc/action` `escalate`, `incident-*` | memory only | Verified-Code | incidents lost on restart |
| L1/L2/L3 level selector (filters queue + coaching + practice scripts) | Implemented | `triage-view.tsx:852+`, `shared/level-fit.ts` (all 46 keys mapped) | training engine `pickScenarioKey` | n/a | Verified-Code + Auto (level-fit tests) | no template is L1∧L2∧L3 (container-escape is L3-only); fallback widens catalog |
| "Practice this alert" (graded script on a live alert) | Implemented | `triage-view.tsx:611` `POST start-alert` | reuses `training/engine.ts` | `TrainingAttempt` | Verified-Code | — |
| Training Lab config (level/mode/category/difficulty/length/skills) | Implemented | `training-view.tsx`, `training/types.ts` (MODES/DIFFICULTIES/LENGTHS/TRAINING_CATEGORIES 18) | `GET ?view=catalog` | selections persisted only inside attempt rows | Verified-Code + Auto (script-compilation tests) | skill filter exists in types; UI checkbox list; untested combinations fall back (catalog widening) |
| Scenario generation: **46 templates + 7 chains = 53 archetypes** | Implemented | `shared/templates.ts` (ATTACK 22 / CATALOGUE 13 / NOISE 11; CHAINS 7) | `startScenario` | none (memory instance) | **Verified-Code (counts recounted)** + Auto (chain/level-fit tests) | unseeded randomness; engine keeps a separate inline template copy |
| Evidence consistency engine (logs/process tree/timeline/net/identity from one ctx) | Implemented | `shared/evidence.ts buildEvidence`, `ids.ts makeCtx` | n/a | n/a | **Verified-Auto** (`tests/evidence-consistency.test.ts` ×20) + gold-standard phish-to-c2 story (`engine.buildCampaign`: shared ctx + `dropperSha` + campaign clock `stageEventTs`) | `queue.role` noise badge shown by design |
| Decision engine: **15 decision kinds**, server grading | Implemented | `training/decisions.ts gradeDecision` (663-812), `compileScript` (118-638) | `POST decide` | decisions JSON in `TrainingAttempt` | **Verified-Auto** (graders tests ×5, leak test, script tests ×3) + **route-level** (`tests/training-api.test.ts`) | ~~start responses leak raw `DecisionDef[]`~~ **fixed 2026-11-04** (`sanitizeInstance` + route tests) |
| Hints (3/decision, penalty-weighted) | Implemented | `training/engine.ts requestHint:295-307` | `POST hint` | hintsUsed count | Verified-Code | hint content identical across levels (penalty is difficulty-driven) |
| Scoring/XP/skills/readiness/recommendations | Implemented | `training/engine.ts scoreInstance/report/skillProfile/readiness/recommendNext` | `POST complete`, `GET ?view=…` | `TrainingAttempt` + `AnalystProfile` | Verified-Code + Auto (partial) + Run (DB rows exist: 2 attempts) | Investigation School XP is localStorage, merged at display |
| SOC Shift mode (queue prioritize + multi-classify + debrief) | Implemented | `decisions.ts:562-570`, `training-view.tsx` mode tab | training API | attempts | Verified-Code | singles-only catalog; L1-L2 only |
| Incident Response mode (chains: related→timeline→scope→contain→report) | Implemented | `decisions.ts:572-583` | training API | attempts | **Verified-Run historically** (DB: `identity-abuse` L2/ir 95/115 = 82.6% ≈ the claimed 83% report) | chains-only; no dedicated automated test for ir script |
| Threat Hunting mode (hypothesis→query→findings) | Implemented | `decisions.ts:585-594`, hunt queries `shared/siem.ts:138-268` | training API | attempts | Verified-Code | not exercised E2E this inspection |
| Detection Engineering mode (rule-review→tune) | Implemented | `decisions.ts:596-603` | training API | attempts | Verified-Code | not exercised E2E |
| AI Analyst / mentor tab | Implemented | `api/soc/ai-assist/route.ts`, `triage-tabs.tsx:862-985` | z-ai-web-dev-sdk | none (no history) | **Unknown (not run)** — needs SDK env | system prompt sent as `assistant` role; no timeout beyond maxDuration=60; ground truth excluded from context |
| SIEM Terminal (query engine + hunt queries + live stream) | Implemented | `terminal-view.tsx`, `shared/siem-query.ts` (v22 bounded query engine), `siem.ts` | socket `log:line`/`log:backlog` | memory | **Verified-Auto** (`tests/siem-query.test.ts` ×20) + Verified-Run (`query index=* | stats count by severity` in browser) | bounded by design: 500 chars/6 stages/200 rows/50 groups; no evidence-log-level search yet |
| Detection engine service (4 intensities, chains, telemetry) | Implemented | `mini-services/soc-engine/index.ts` (225 ln) | socket.io + HTTP ingest | none | Verified-Run (intensity switch storm→normal via palette; alerts flowed; proxy 200) | single-instance; CORS `origin:'*'`; restart resets everything |
| IOA Detections module (behavioral correlation) | Implemented | `lib/soc/ioa.ts`, `detections-view.tsx` | state/action | memory | Verified-Run (rendered) | — |
| Threat Intel module (static + deterministic enrich + live fan-out 20+ sources) | Implemented | `intel.ts`, `intel-enrich.ts`, `intel-live.ts`, `intel-view.tsx` | `GET /api/soc/intel/lookup`, `/keys` | runtime keys file `data/intel-keys.json` | Verified-Code; **live lookup not exercised** | outbound calls need internet; some sources optional-key |
| Vulnerability Management v2 (findings, VPR, SLA, scans, verification, risk acceptance) | Implemented | `lib/soc/vuln-mgmt.ts`, `vulns-view.tsx` (1138 ln) | `/api/soc/vm/tick`, `/api/soc/vuln/*` | `VulnAssignment`, `ScanRun` | **Verified-Auto** (40 VM tests: CVSS, SLA, lifecycle, VPR, scan math, metrics) | scan clock advances on poll only while UI open |
| Playbooks (fixed + amend/custom steps) | Implemented | `lib/soc/playbooks.ts`, `playbooks-view.tsx` | `/api/soc/action` `playbook-*` | `PlaybookStep` (custom steps) | Verified-Code | base playbooks are static data |
| Academy: 5 tracks, 22 lessons, 66 quiz questions | Implemented | `lib/soc/academy-curriculum*.ts`, `academy-quiz-l1/l2/l3.ts`, `academy-view.tsx` (1186 ln) | `GET/POST /api/soc/academy/quiz` (server-graded; answers only after submit) | `LessonProgress` | Verified-Code (grading route read); **not exercised now** | DB shows `LessonProgress`=0 rows currently |
| Academy certification exams (3 × 100 questions, pass 70%) | Implemented | `academy-exam-{easy,medium,hard}.ts`, `exam-balance.ts` (mulberry32 seeded), `academy-exams.ts` | same quiz route (`kind` exam handling via `SOC_EXAMS`) | via LessonProgress/quiz scores | Verified-Code; historical E2E claimed (not re-run) | `academy-tracks.ts:4` header says "30 exam questions" — stale |
| Career Progress (rank, XP, skill radar, certs, achievements, .txt report) | Implemented | `career-view.tsx` (427 ln), `lib/soc/academy.ts levelFor` | state + training views | `AnalystProfile`, `TrainingAttempt` | Verified-Run (rendered; xp=179 in DB) | report export is client-side text download |
| Investigation School (Day-0 primer, 9 modules, missions, quizzes) | Implemented | `training/module-lessons.tsx` (473 ln) + `module-lessons.ts` (936 ln data) | none (localStorage) | localStorage `soc-lab-lesson-progress-v1` | Verified-Run (rendered; 2/8 primer checks persisted from earlier session) | per-browser only; cleared on new device |
| Investigation Method track (7 steps + guided case + study cards) | Implemented | `training/investigation-method.tsx` (299 ln) + data (445 ln) | none | localStorage | Verified-Run (rendered; case "2/8 checks" state visible) | — |
| Notification bell (zero-popup design) | Implemented | `notif-bell.tsx` | — | memory (cap 100) | Verified-Run | — |
| WebSocket reconnect/resilience | Implemented | `soc-client.ts:256-336` (20 retries, HTTP polling fallback) | `/engine/` proxy | — | Verified-Code | no backoff strategy beyond fixed 1.5s |
| **Authentication / authorization / multi-user** | **Absent** | — | no middleware, no session checks (grep-verified) | no user models | Verified-Code (absence) | next-auth installed but unconfigured; single global profile |
| **Rate limiting / input validation framework** | **Absent** (ad-hoc checks only) | — | per-route manual checks | — | Verified-Code (absence) | zod installed, unused |
| Administration / scenario management UI | **Absent** | — | — | — | — | scenarios are code-defined templates |

## Features discovered beyond the brief

| Feature | Where | Note |
|---|---|---|
| Live IOC lookup with 20+ internet sources + runtime key vault | `intel-live.ts`, `intel-keys.ts`, `/api/soc/intel/*` | masked key hints only; TTL caches + token buckets |
| VM scan restart-recovery | `store.ts:1229-1240` | verification scans re-queued after restart |
| Debug "reset" action | `store.ts` via `/api/soc/action {type:'reset'}` | wipes profile state — unauthenticated (risk) |
| Career report export (.txt) | `career-view.tsx exportReport` | client-side |
| Vuln CSV export | `/api/soc/vuln/export` | filename typo "cybersrange-soc-findings.csv" |
| Exam balancing (seeded shuffle) | `exam-balance.ts` | deterministic per exam+day |
| Confetti/XP juice/rank-up celebration | `soc-app.tsx`, `interaction.tsx` | v21 |
