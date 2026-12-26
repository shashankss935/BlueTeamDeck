# BLUETEAMDECK — L1/L2 upgrade implementation resume (master-prompt §6)

The durable progress record for the L1/L2 upgrade programme. A future run
must be able to resume from this file and verify the actual GitHub state
without repeating completed work or trusting unsupported claims.

Status words used below: `VERIFIED COMPLETE` (implemented + tested + gates
green + pushed + remote blob-SHA parity), `IMPLEMENTED` (local commit
only), `BLOCKED` (exact external dependency documented).

## 0. Current position (2026-12-26, session 5)

| Item | Value |
| --- | --- |
| Branch | `main` (local `/home/z/my-project`) |
| Latest remote SHA | `50c953aaba9e6ffd9b34c263c523c071b0016ac3` (origin/main, after session-5 batches 1-5) |
| Latest local SHA | `231da0a` (session-5 docs: the addendum registration; hygiene = `84731f4`, Part J = `cd5c126`) |
| Local commits ahead of origin | 39 (blob-parity is the ground truth — plugin commits are remote-only) |
| Files still to push | 61 modified + 2 new = 63 (see §4 push queue) |
| Push channel | **ACTIVE** (session 5: 5 batches, 11 files, all PARITY OK); `.github/workflows/ci.yml` remains App-403 — see §3 |

Local gates (run after Part J): **all 6 green** — eslint 0/0 (43.6 s),
tsc 0 (4.8 s), bun test **2714/0 across 213 files** (51.1 s, 625k expect
calls), production build OK (61.5 s), spoiler-lint CLEAN (80 chunks),
tier-map 729/729. (The Part J commit message cites 2710/212 — that was
the count before the new confidence-decorrelation gate file added its 4
tests; the post-fix suite is 2714/213, verified by a fresh full run.)

## 1. Parts completed and pushed (VERIFIED COMPLETE on origin/main)

All pushes this programme went through the GitHub-plugin `push_files`
tool (the only authenticated channel; direct git push has no credentials
in this sandbox). Every batch was verified with the blob-SHA parity
loop (`git fetch origin && git hash-object <file>` vs
`git rev-parse origin/main:<file>`) — `scripts/push-parity-check.sh`.

Session 1–2 (Parts A–F, 22 plugin commits, runbook `RESUME-PUSH-50x.md`):
Sigma PUT guard, L1→L3 break-glass removal, the Workflow Desk (3 route
views + `workflow-board.tsx`), wave-1 (+26 templates, 675→701), the
fingerprint dedup gate (`scripts/template-fingerprint.ts`), the P0
verification sweep suite.

Session 3 (Parts G–I, 11 plugin commits, runbook `RESUME-PUSH-50x-GHI.md`):
severity P0 closed bank-wide (`severity-normalize.ts`, 20 legacy pairs,
Cramér's V 0.500→0.469), the L2-desk pickup fix (openL2 fires
`l2-pickup`; STALE_VERSION loops fixed both ways; l2 evidence-contrast
block), wave-2 (+28 templates, 701→729), the ATT&CK v20 course sweep +
needle generator repair.

Session 4 (this session, 13 plugin commits, remote tip `87a6ede`):
- G0 `dfc48c1` — bunfig.toml (severity pass preloaded into every bun process)
- G1 `b1c3db8` — severity-normalize.ts, instrumentation.ts, outbox import,
  severity-preload-pin.test.ts, severity-pair-audit.ts, p110-remeasure.ts
- G2 `0a52237` — workflow engine (RETURNED_BY_L2 bounced-version contract),
  p0-verification-sweep, workflow-desk tests, v60 P1.10 per-tier split
- G3 `6313e39` — workflow-board.tsx (the l2-pickup + evidence-contrast UI)
- H1 `9c19a98` — patterns-l1l2-wave2.ts + patterns-index.ts
- H2 `9ed88f2` — l1l2-wave2/wave1, v120-resolver, v121-difficulty tests
- I0 `5043a58` + repairs — page.tsx, health route, seats.ts (3 repair
  pushes), academy-exam-meta.ts, part4c + part1 test suites
- Runbook `87a6ede` — RESUME-PUSH-50x-GHI.md session-3 update

Session-4 local commits (push deferred — see §3): Part J
`cd5c126` — the §2.6 confidence-independence fix (ρ 0.599→0.109).

Session 5 (this session — plugin RECONNECTED, all batches blob-verified):
- Hygiene `84731f4` — adopted remote bytes for the inert-drift trio
  (bun.lock, both prisma schemas) and dropped the page.tsx /
  academy-exam-meta.ts exec bits — 5 zero-content deltas closed
- Batch 1 `bb172b3` — Part J core ships: confidence-decorrelate.ts +
  severity-normalize.ts (the chain line) + confidence-decorrelation.test.ts
  + push-parity-check.sh + resume-stats-evidence.ts — PARITY OK
- Batch 2 `d81affa` — the v206 tick-before-snapshot state route
  (account scope + ETag 304 + opt-in gzip) + VERIFICATION-REPORT-v256.md
  — PARITY OK
- Batch 3 `00d3473` — auth-wall.tsx (the v256 GAP lint fix ships;
  landing/login/signup boundary) — PARITY OK
- ci.yml probe — **403 reproduced on the `.github/workflows/` path
  only** (every other write succeeds) — see §3
- Batch 4 `db3cdd1` — this resume doc (the Advanced Addendum §8
  registration) — PARITY OK
- Batch 5 `50c953a` — the two verified-independent Gate suites:
  tests/part2-events-stats (20k-draw statistical acceptance) +
  tests/part4a-siem-core (AST safety, correlation, RBA, blind-spot
  trap) — both pin only already-synced modules — PARITY OK

## 2. Statistical evidence (raw, regenerated this session)

`bun scripts/template-fingerprint.ts` (exit 0):
- **729 templates / 630 distinct behaviour fingerprints / 0 near-dupes**
- TP 515 / BTP 124 / FP 90 (FN/TN exist as the hunt-lane families —
  excluded from L1 intake by design, observable as source-health gaps)
- 13 required lanes all covered (identity 129, endpoint 142, network 123,
  cloud 85, email 53, DLP/insider 53, web/API 49, AI/LLM 20, supply chain
  20, helpdesk/RMM 14, finance/AML 14, infostealer/AiTM/OAuth 15, vuln 23)

`bun scripts/resume-stats-evidence.ts`:
- Spearman **ρ(severity, confidence) = 0.599 → 0.109** after Part J
  (target |ρ| < 0.15 — §2.6 gate now PASSES; pinned by
  `tests/confidence-decorrelation.test.ts`)
- Severity (impact): High 288 / Medium 165 / Critical 161 / Low 90 / Info 25
- Confidence (evidence strength, independent axis): Medium 306 / High 262 /
  Low 161 — both realism poles present (High-sev+Low-conf, Low-sev+High-conf)
- Level fit: L1 274 / L2 180 / L1+L2 99 / L3-incl 176 (L3 preserved)
- Difficulty: easy 290 / medium 315 / hard 124

`bun scripts/severity-pair-audit.ts`: 42 rule-paired stories, **0 mispaired**
(one-step discipline bank-wide), severity↔truth Cramér's V 0.469
(residue = honest base-rate: pure-TP stories with no twin).

`bun scripts/p110-remeasure.ts`: Low+Med 51.7–59.3% per tier, Critical
9.8–13.1% — inside the P1.10 guards (queue shape stays noise-realistic).

L2 queue benign share at draw level: 49.3% (L1 47.5%, MIXED 67.3%) —
pinned ≥ 35% in the P0 sweep (part2-events-stats pins the events pool).

## 3. The push channel (current state)

**The plugin is RECONNECTED and writing** — session 5 shipped 8 files
across 3 blob-verified commits (`bb172b3`, `d81affa`, `00d3473`). The
session-4 disconnect is closed.

**The one remaining blocked path: `.github/workflows/ci.yml`.** The
GitHub App returns `403 Resource not accessible by integration` on
the `.github/workflows/` path — re-probed this session with a
ci.yml-only probe; every non-workflow write to the same repo succeeds,
so it is the workflows permission specifically. The fixed file is
committed locally (`5c6cbed`): `bun install --frozen-lockfile` instead
of the hard-failing `npm ci`. Remote CI stays red at install until
this lands. Apply it via the GitHub web editor, a local git push, or
grant the App workflow-file write permission. Do NOT re-push it through
the plugin with the same parameters (the API error explicitly says not
to retry).

## 4. Remaining push queue (63 files, dependency-ordered)

True content delta (`scripts/push-true-delta.sh`): 61 modified + 2 new
(part2/part4a tests shipped early — verified independent). Batches in
order (one commit per batch; parity-check each):

1. **This resume doc** (new, 12KB) — ships the Advanced Addendum
   registration (§8) so the requirement set is durable on GitHub.
2. **U3 sync set** (16, ONE atomic series — the needle-sync test pins
   EXACT-SET equality between `scripts/u3-answer-needles.txt` and the
   live answer data; needles.txt LAST): `scripts/gen-u3-needles.ts`,
   the 7 `pbq/banks/*.ts` (~156KB), the 5 `academy-upgrade/quizzes/
   {cloud-401,cti-401,det-401,soc-101,soc-301}.ts` (~92KB),
   `academy-exam-det.ts` (84KB), `academy-exam-medium.ts` (44KB),
   `scripts/u3-answer-needles.txt` (64KB, LAST). Remote CI cannot
   observe intermediate states while ci.yml stays red-at-install, but
   keep the series tight anyway.
3. **Academy course content** (7, ~356KB): `academy-upgrade/{soc-101,
   soc-201,soc-301,net-401,cti-401,cloud-401,det-401}.ts`
4. **Frameworks + enrich wave** (4, ~256KB): `frameworks.ts`,
   `frameworks-extra.ts`, `framework-drills.ts`, `academy-enrich-wave.ts`
5. **Route** (1, 40KB): `api/soc/interview/room/route.ts`
6. **Store + client** (2, ~220KB): `src/store/soc-client.ts`,
   `src/lib/soc/store.ts` (one call fits it)
7. **Views** (28, ~1.3MB, order free within the wave; `soc-app.tsx`
   LAST — it mounts everything): data-table, coldcase, academy/quiz,
   voice-tutor, sigma-lab, aar-view, link-analysis/index, academy-view,
   network, home, playbooks, detections, terminal, academy/exam-runner,
   incidents, case-room, career, mail, vulns, hunt, intel,
   frameworks-view, dashboard, triage, admin-console,
   interview/interview-room (100KB), ai/voice-hub (168KB), soc-app
8. **Tests** (4, ~72KB): v124-bands, pbq-engine-v213 (modified);
   part4b-modules (new — AFTER the sync set: it imports
   academy-exam-det/medium + the PBQ barrel), guest-allowed-modules-v256
   (new — WITH the views wave: its source pins assert the un-pushed
   admin-console Limit-modules input + soc-app guest banner)
9. **Blocked** (1): `.github/workflows/ci.yml` — see §3

Session-5 progress vs this queue: state route + VERIFICATION-REPORT
(batch 4 item 4 state route ✓, tests/docs item ✓ partially),
auth-wall.tsx (views item ✓), Part J core (the post-queue item ✓),
the inert-drift trio + 2 exec bits (item 9 hygiene ✓), part2/part4a
tests (item 8, shipped early as verified-independent ✓).

## 5. Remaining programme work after the queue

- **Wave 3+ toward 1000 distinct types**: 729 banked, ~271 to go,
  ~5 more Part-H-sized waves. The fingerprint gate + lane report make
  each wave's distinctness provable before it ships.
- **Voice assistant (master prompt Part 6)**: the audit inventory +
  transcript tests + the Nemotron verification pass remain unstarted —
  the largest untouched part.
- **L1/L2 workflow modules deep-pass (Part 4/5)**: the component wave
  above pushes the existing upgrades; a fresh functional audit of each
  module against the master-prompt acceptance criteria comes after.
- **Perf baseline (Part 7)**: measure, then optimize; the DataTable
  pagination + bundle-split work is already in the queue's component wave.

## 6. Key decisions

- **Push channel**: plugin `push_files` only; blob-SHA parity loop after
  every batch (transcription drift was real — 3 repair commits in
  session 4 alone; the trailing-newline + per-line comment-spacing
  lessons are in the GHI runbook).
- **Decorrelation passes are self-booting modules** chained through
  severity-normalize — one wiring chain covers every draw process
  (instrumentation, both bunfig preloads, engine outbox). templates.ts
  stays byte-identical to origin/main.
- **Confidence is an independent axis** (§2.6): restamp is
  hash-deterministic per key (seed reproducibility preserved), realistic
  poles both ways.
- **L3 untouched**: no L3-only content added; level-fit L3-incl 176
  preserved; break-glass removed from the LEARNER path only (engine
  hop deleted; L3 states unchanged).

## 7. Precise next action

Run the §4 push queue in order (the plugin writes fine outside
`.github/workflows/`): this resume doc first, then the 16-file U3 sync
set (needles.txt LAST), then batches 3-8. Verify each batch with
`bash scripts/push-parity-check.sh <files...>`. ci.yml stays the one
web-editor/manual item.

## 8. ADVANCED ADDENDUM — registered requirements (2026-12-26)

The user extended the master prompt with an Advanced Addendum (A-I),
accepted this session as a cross-cutting engineering + quality
extension. It sharpens the master prompt; it does not replace it. All
locked decisions stand: L1/L2 first with L3 preserved; Guide OFF
default (zero proactive hints); server-side scoring with raw evidence;
sequential implementation with Git Action approval after each part;
GitHub-only delivery (no Vercel).

Status words: ACHIEVED (measured + pinned) / EXISTS (shipped in an
earlier part, extend later) / PARTIAL (anchors exist, named gaps
remain) / NEW (not started).

### A — Enterprise-grade daily SOC operations
- A1 shift-workload simulation (handovers, realistic 8h cadence):
  PARTIAL — timed-shift engine + shift-window tests (v171); handover
  packets + queue ageing model NOT started.
- A2 SLA countdowns & escalation: PARTIAL — vm-sla-escalation-v203 +
  incident-sla-v203 tests; full enterprise escalation matrix NOT started.
- A3 queue-noise realism (dedup, cluster explanations): PARTIAL —
  alert-cluster-v203 + adversary-memory exist; enrich-failure frequency
  + cluster-characteristic stats NOT started.

### B — Progressive teaching & memory
- B1 Fresher→L1→L2 progression: PARTIAL — bands (v124), competency
  (v172), fresher guide (v165); per-skill gating NOT started.
- B2 worked examples before independent practice: PARTIAL — case-study
  (v173); a worked-example layer per new skill NOT started.
- B3 progressive hint fading: PARTIAL — guide modes (v200); explicit
  fading policy NOT started.
- B4 mistake notebook: NEW — per-account wrong-answer capture + review.
- B5 spaced repetition: NEW — SM-2-style scheduling on B4 + quiz misses.
- B6 calibration: PARTIAL — triage confidence recorded (v30); the
  stated-vs-actual calibration report NOT started.

### C — Detection engineering
- C1 Sigma authoring: EXISTS — sigma-lab + sigma-put-guard (401/413/
  30-per-min) + validation; broader rule grammar NOT started.
- C2 IOA authoring: EXISTS — batch8a ioa-engine; IOA coverage reports
  NOT started.
- C3 blind-spot hunting: PARTIAL — hunting-labs; systematic lane ×
  tactic coverage-gap reports NOT started.
- C4 detection lifecycle (tune/retire/version): NEW.

### D — Five-domain depth
- D1 identity/Entra ID: PARTIAL — 129 identity templates + the Entra
  pivot catalogue (kql/expansion/access); deeper identity labs NOT started.
- D2 cloud (Azure/AWS/GCP): PARTIAL — 85 cloud templates + cloud
  lessons; multi-org/tenant models NOT started.
- D3 AI/LLM security: PARTIAL — 20 AI templates + AI-gateway prompts
  (wave 2); prompt-injection labs NOT started.
- D4 AppSec: PARTIAL — catalogue-v215-appsec-ai; SSDLC/threat-modeling
  exercises NOT started.
- D5 financial (SWIFT/AML): PARTIAL — 14 finance templates + the SWIFT
  beneficiary-swap story; full AML typology set NOT started.

### E — Voice assistant (advanced)
- E1 word-for-word voice teaching: PARTIAL — v137/v138 teach suite;
  the full word-for-word doctrine per new lesson NOT started.
- E2 one voice at a time: EXISTS — speech-arbiter (cancel/dedup/late-audio).
- E3 barge-in: EXISTS — v142.
- E4 streaming ASR/TTS: PARTIAL — SSE protocol + voice pipeline exist;
  chunked streaming grading NOT started.
- E5 word-error-rate gate: NEW — WER measurement for the teaching corpus.

### F — Performance & accessibility
- F1 perf measurement: PARTIAL — part1-perf-security (bounded
  rendering, ETag/304, subscription diet); baseline dashboards NOT started.
- F2 bundle: PARTIAL — app-shell split + view-warmer; per-view bundle
  audit NOT started.
- F3 a11y: PARTIAL — p1-7 a11y audit + 44px floor + aria in data-table;
  full-module sweeps NOT started.

### G — Security & data integrity
- G1 input validation: EXISTS — request-guard on every route.
- G2 authz matrix: EXISTS — account-isolation + admin gates + guest
  allowedModules end-to-end (v256).
- G3 secrets: EXISTS — CI secret scan (names-only), no stored PAT,
  NVIDIA key server-only + the client leak scan.
- G4 injection: EXISTS — Prisma parameterized queries, no raw-SQL
  interpolation (v60-security-regression audit).
- G5 backups: NEW — SQLite backup/export tooling.
- G6 privacy: EXISTS — public-profile opt-in projection, probe accounts
  hidden from lists/CSV.

### H — Statistical gates (raw evidence in §2)
- Spearman |ρ(severity, confidence)| < 0.15: **ACHIEVED** — 0.599 →
  0.109 (Part J; pinned by tests/confidence-decorrelation.test.ts;
  both realism poles exist).
- TP/BTP/FP/FN/TN counts, difficulty/severity/confidence splits,
  event-source & lane diversity, whole-bank distinctness: **ACHIEVED**
  — §2 raw evidence (729 templates, 630 distinct fingerprints, 0
  near-dupes, 13 lanes, TP 515 / BTP 124 / FP 90; FN/TN as hunt-lane
  families).
- entity diversity, sequence diversity, enrichment-failure frequency,
  incident-cluster characteristics, missing-telemetry frequency:
  NEW — extend `scripts/resume-stats-evidence.ts`.

### I — Execution order (standing)
L1/L2 first, L3 preserved; Guide OFF; server-side scoring; sequential
+ Git Action approval per part; GitHub-only; raw evidence for every
claim. Addendum work enters the queue AFTER the §4 push queue clears.

### Addendum sequencing plan (post-push)
1. §4 push queue completion (this file, §4)
2. Wave 3+ toward 1000 distinct types (§5) — seeds the thinnest lanes
   (helpdesk/RMM 14, finance 14, AI 20, supply chain 20) + D3/D5/D4
3. B4 mistake notebook + B5 spaced repetition (one coherent part;
   both ride the per-account store that already exists)
4. A1/A2 shift simulation + SLA depth (handover packets, ageing model,
   escalation matrix)
5. C3/C4 blind-spot reports + detection lifecycle
6. E5 WER gate + E4 streaming grading
7. H extensions to resume-stats-evidence.ts (entity/sequence diversity,
   enrich-failure, cluster characteristics, missing telemetry)
8. F1/F3 sweeps (perf baselines, full a11y)
