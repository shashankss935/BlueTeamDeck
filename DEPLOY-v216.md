# DEPLOY-v216 — BATCH 2: Guide Mode foundation + Alert Triage

One gated workspace, one overlay generation (v216), one batched push.
Date: 2026-12-22. Base: v215 (BATCH 1 — Alert Triage + Detection
Engine flagship), GitHub HEAD `71ba5287634ab32f5f63445ea6cdf4fe1114056e`.

## Salvage note (honest delivery record)

The v216 gated tree and its payload were built in the previous
session, which crashed after uploading the payload parts to the
transport site but BEFORE updating the pins on GitHub main. This
session salvaged the work byte-exact: all five parts re-downloaded
from the live public URL, SHA-256-verified, tar byte-verified
(74,542,575 B — matches the transport site's advertised size),
extracted, synced into the workspace, and re-gated from scratch
(lint / tsc / full test suite / production build all green on the
salvaged tree). The pins below were computed from the re-downloaded
bytes and are pushed in this commit.

## What shipped

### B1 — Teaching principles (Socratic, hint ladder, zero early leaks)
- Hints are questions/directed checks, never conclusions. The exact
  4-rung ladder: H1 direction (where to look, zero evidence values,
  zero verdict lean), H2 evidence (fields/logs to compare, zero case
  interpretation), H3 interpretation (how to read findings, benign
  lookalikes, the discriminating field — never the final verdict),
  Reveal (server-only, post-submit or Learn surrender).
- Every stage names its mental model (baseline deviation, lookalike
  discrimination, blast-radius scoping, kill-chain stage, evidence
  sufficiency, severity ≠ verdict, change-window correlation,
  identity-first triage) and the falsification condition.

### B2 — The universal 8-stage loop
- Intake · Baseline & business · Evidence pivots · Enrichment ·
  Scope/blast radius · Verdict + confidence · Containment/escalation ·
  Closure notes (`src/lib/soc/shared/guide-modes.ts`).
- Unifies the v165 7-step coach and the v161 10-stage mentor tracker:
  `SEVEN_STEP_TO_LOOP` + `MENTOR_STAGE_TO_LOOP` maps keep every
  existing anchor and telemetry working; the Voice Mentor consumes
  the same GuideScript (one source for text + voice).

### B3 — Four modes (persisted + carried on every request)
- `learn` (full guidance, free ladder, Reveal on demand = surrender,
  expert path in Review, 0.6x XP), `guided` (DEFAULT, priced ladder
  H1 −2 / H2 −5 / H3 −10, surrender = 0 verdict XP + debrief XP
  only), `solo` (no hints/prompts/loop bar, debrief post-submit,
  MANDATORY for certification exams + graded panels), `review`
  (expert replay, retry same pattern new estate/seat).
- Wire keys: `x-btd-guide-mode` header / `?guideMode=` param +
  `btd-guide-mode` localStorage; legacy `cr-soc-learning-mode`
  (fresher/checklist/exam) migrates onto learn/guided/solo — no
  learner loses a setting.

### B4 — GuideScript architecture (client/server split)
- `src/lib/soc/shared/guide-script.ts`: `GuideClientScript`
  (client-safe: mentalModel, socraticPrompt, H1/H2/H3,
  evidenceRefs[] resolving to real on-screen tabs/fields,
  seatVariants{L1,L2,L3}, estateNotes{}) vs `GuideServerScript`
  (server-only: revealReasoning, expertPath[], commonMistakes[],
  discriminator — leaves the server ONLY through the reveal
  endpoint after submission or Learn surrender).
- Authored at family level: `TYPE_LADDERS` (named families) →
  `CATEGORY_LADDERS` → packet-derived generic fallback — every alert
  type resolves a ladder (100%, B6.2 target was ≥90% for Triage).
  Interpolation uses only Batch 1 packet data: placeholder-safe
  (A7.5 sanitiser) and verdict-safe by construction (the client half
  never reads groundTruth or the corp covers boolean).

### B5 — Triage wiring + the guide API
- `src/app/api/soc/guide/route.ts`: GET ?alertId= → client half +
  mode pricing + usage; POST { kind: 'stage' | 'hint' |
  'submit-check' | 'reveal' } → the event handlers. Rate-limited,
  guarded, object contract (never bare null).
- `classify` now carries guideMode + discriminatingEvidence; the
  store records stage visits, hint rungs, surrender, confidence and
  builds the debrief (calibration, learner-vs-expert path, missed
  evidence, discriminator, traps, takeaway, next rep) server-side.
- `guide-loop.tsx` renders the 8-stage loop bar with stage visits,
  hint buttons with visible XP pricing, submit-gate (discriminating
  evidence + confidence required in learn/guided), and the debrief
  panel; `triage-view.tsx` mounts it; the fresher-guide +
  guide-mode surfaces (v165/v200) resolve onto the same loop.

## Gates (all green, raw)

- `bun run lint` — 0 errors
- `bunx tsc --noEmit` — 0 errors
- `env -u DATABASE_URL bun test` — **1893 pass / 0 fail / 0 error**
  (165 files; v215 baseline was 1876 / 164 — +16 batch2-guide tests,
  +1 v165/v200 net; 574,383 expect() calls)
- `tests/batch2-guide.test.ts` — **16/16**: B6.1 hint-leak scan (H1/H2
  + 30 sampled H3 texts carry no verdict; built client scripts zero
  grading truth; bundle carries no server-half needles), B6.2 every
  alert type resolves a family ladder, B6.3 30-sample evidenceRefs
  100% real tabs + zero placeholders, B6.4 mode/XP contract (solo
  refuses hints; guided prices the ladder; cert + interview surfaces
  never touch hint endpoints), B6.5 seat/estate variance (L1≠L3
  variants, bfsi≠mnc notes), B6.6 offline proof (no AI SDK, no env
  keys, deterministic replay), B6.7 redaction keeps the learner's own
  usage/debrief on the wire + loop/mentor/7-step maps cover all 8
  stages + L1-eligible chain seat-budget regression, B6.8 legacy
  mode migration.
- `bun run build` — clean (standalone + postbuild OK).
- U3 follow-up on the NEW needles: `revealReasoning`/`expertPath`/
  `commonMistakes` appear in one client chunk only as the debrief
  renderer READING the reveal POST response (`t.reveal.revealReasoning`)
  — no server-half text baked into any chunk.
- Secret scan across the 11 changed source files: 0 matches.

## Overlay v216

- Parts `btd-v216-part-00..04` (16,777,216 × 4 + 7,433,711 B), tar
  sha256 `85957e4a94f0712239f27a9198aecf3a5f4ba1cb966e787d9a4cac5beadcd7f9`
  (74,542,575 B; full pins in `scripts/fetch-overlay.mjs`, shebang
  preserved). All five parts + the concatenated tar re-downloaded
  from the live site and byte-verified (salvage path above).
- v215 stays on the transport as the rollback generation (v214
  dropped — two-generation policy; the transport site index already
  lists v216 current / v215 rollback).
- Pre-flight: fresh `git clone` of main `71ba528` + this push's
  repo-tracked delta + the v216 overlay merge produces a tree
  byte-identical to the gated workspace (1273 files compared; the
  only 3 diffs are the gitignored `prisma/generated/sqlite` client
  files that `ensure-seed.mjs` regenerates on every build from the
  committed schemas — never shipped as-is).

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v216 pins (shebang preserved).
- `tests/v200-guide-mode.test.ts` — the v216 overlay's gated copy
  (byte-exact; repo-tracked so the checkout must win over the
  overlay).
- `DEPLOY-v216.md` — this record.

## Verification checklist (post-deploy)

- Vercel auto-deploy READY; build log shows the `[fetch-overlay]`
  v216 fetch lines; zero new runtime errors, no P2021.
- `/api/soc/guide?alertId=…&guideMode=guided` returns the client
  half + pricing (H1 −2 / H2 −5 / H3 −10) and never any
  revealReasoning/expertPath content.
- Triage: the 8-stage loop bar renders in learn/guided; hint buttons
  show XP costs; solo hides hints + the loop; debrief lands after
  classification with calibration + expert path.
- Batch 1 features non-regressed: seat/estate lane, Case File tab,
  SLA floors, new-shift queue all still working.
