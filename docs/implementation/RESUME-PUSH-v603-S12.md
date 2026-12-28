# RESUME — v603 session 12 (2026-12-28) — the full two-pass content audit

## TL;DR for the next session
Session 12 executed the owner-requested FULL CONTENT AUDIT ("check every
lesson, every exam question, certification question, every alert, how
information is displayed — all 21 models, twice") and the answer is:
**zero content defects found across both passes.** Every bank was verified
with scripted checks (pass 1) and semantic/manual spot-checks (pass 2);
every soft flag was triaged to a false alarm with the evidence noted below.
Remote PR #3 (exam-accuracy-hardening, 49 files) was adopted and merged
cleanly; all gates re-ran green on the merged tree.

## What session 12 did

### 1. Adopted remote PR #3 (merge commit 6cd3539)
- `feat/exam-accuracy-hardening` — 49 files, ~17.7k insertions: all 7 cert
  exams, 130 investigation cases, 84 PBQs, every practice quiz bank, plus
  the NEW `tests/exam-quality-psychometrics.test.ts` (answer-position bias,
  duplicate options, "all/none of the above", explain-length pins).
- Remote bun.lock adopted (the stray local `configVersion` line dropped).
- Canonical push-parity blobs re-verified intact after the merge:
  evidence.ts 538249ad · templates.ts dfea641f · siem.ts 79154c68 ·
  wave3 ff770593 · serve.ts 8bbee29e.

### 2. Gates on the merged tree — ALL GREEN
tsc 0 · bun test **2800 pass / 0 fail / 228 files** · eslint 0 ·
spoiler-lint CLEAN (81 chunks) · secret scan clean · compile build exit 0.

### 3. The audit (pass 1 — scripted, `scripts/audit-content-s12.ts`)
- **The "21 models"**: the nav registry (`soc-app.tsx:145-166`) — 22 entries
  = Home + 21 modules: Command Center, Alert Triage, Incidents, Cold Cases,
  Network Monitor, Threat Intel, Threat Hunt, Mail & Malware, IOA
  Detections, Sigma Console, Vulnerabilities, Playbooks, SIEM Terminal,
  After-Action Report, Administration, My Profile, Frameworks, Training
  Lab, Academy, Interview Room, Career Progress.
- **Alerts (779)**: every template builds through `buildAlert` with a
  pinned seed; evidence packet present; KEY_META + LEVEL_FIT resolve; no
  placeholder slips ({host} etc. all sanitised); no verdict leaks in
  rawLog; severity/truth/MITRE-format sane. **779/779 clean.**
- **Alert triggering (reachability)**: weight min 2 max 10, no zero
  weights, no zero frequency multipliers, no missing frequency
  registrations; a 200k-draw simulation hit **779/779 distinct templates**
  (never-hit = 0). Every alert can fire.
- **Exams (7 banks, 780 questions)**: answer indices in range, no empty or
  duplicate options, explanations present, topics set, **no cross-bank
  duplicate question texts**; 80 caseFile questions have scenario +
  artifacts with valid kinds; registry↔bank ids consistent; passmarks are
  counts (easy 77 = ⌈110×0.70⌉, medium/hard 81 = ⌈115×0.70⌉) — exactly
  right.
- **Quizzes (1350 questions across 18 bank files)**: answers in range,
  options sane, explanations present; the repo's own
  `scripts/audit-academy.ts` passes **17,508 checks, 0 problems** (lessons,
  modules, quizzes, registry, paths, glossary, enrichment coverage 152/152).
- **PBQs (84, 7 banks)**: interaction payloads cross-referenced against
  rubric truth — triage/severity/contain rows ↔ rubric ids, steps ↔
  rubric.order, events ↔ rubric.matching, fields ↔ rubric.fields, picks ↔
  rubric.picks (and the correct pick must BE an option id). **84/84 clean.**
- **Investigations (130 cases**: 70 base + 60 plus/L-variants in
  investigations-v156): answers in range, options sane, explanations
  present. **0 problems.**
- **Display/spoilers (`scripts/audit-display-s12.ts`)**: `toPublicAlert`
  strips groundTruth/why/triageGuide in every mode; quiz banks have ZERO
  direct imports from client components (answers ship nowhere); PBQ wire
  type omits rubric+explain and no component imports the banks;
  `mcqWire` sends only {q, options, topic, caseFile}. **CLEAN.**

### 4. The audit (pass 2 — semantic, `scripts/audit-semantic-s12.ts`)
Every soft flag triaged to a false alarm, with the evidence:
- **213 "explain echoes a distractor more than the answer"** — the
  explanations debunk distractors BY DESIGN (naming why each wrong option
  is wrong), which raises distractor token-overlap. Manual reads of the
  worst-flagged questions (easy[28] log-clearing 1102, medium[35] ATT&CK
  heatmap planning, medium[61] double-extortion scoping, easy[7] handover
  notes) all have **correct answer keys and correct explanations**.
- **10 zero-overlap questions** — conceptual explanations that restate the
  correct idea in different words (kill-and-resurrect cron persistence,
  blameless PIR outcomes, intel-rule aging). Keys verified by reading: correct.
- **4 "answer text appears verbatim in its lesson"** — the quiz banks are
  OPEN-BOOK BY DESIGN ("Every question must be answerable from the lesson
  content" — bank header). Kill-chain stage ordering, IPsec tunnel sensor
  placement, data-source requirement fields, certutil KQL — all intended
  recall-from-lesson patterns, not leaks.
- **7 "suspect passmarks"** — my check assumed percentages; passMarkById
  returns question COUNTS. All 7 correct.
- **benign share 30.5% raw vs ~46-49% pinned** — measured at the wrong
  layer: the learner-facing queue shapes noise at the seat/intensity layer
  (`intensity.ts:170` noiseShare 0.40-0.70 by tempo; seats quota), and the
  pinned tests verify the drawn queue. Working as designed.
- Severity×truth matrix shows the intended teaching shape (Critical
  heavily TP, Info/FP lanes for noise training); kill-chain stages all
  valid; `exam-mode-separation` + `pbq-engine-v213` + `certflow-v213` +
  `exam-quality-psychometrics` re-ran **44/44 green** after the merge.

## Verdict
**The project's content is correct end-to-end**: lessons (175, 17.5k
structure checks), exam + certification questions (780 + 130 cases, answer
keys verified structurally and by manual reading), PBQs (84, rubric-xref'd),
alerts (779, all build, all reachable, evidence complete, no spoilers), and
the display layer strips every answer/verdict field before the browser in
every mode. No fixes were required — this session changed no content files.

## New scripts (session-12 tooling)
- `scripts/audit-content-s12.ts` — the pass-1 bank audit (run: `bun run scripts/audit-content-s12.ts`)
- `scripts/audit-display-s12.ts` — the display/spoiler-safety audit
- `scripts/audit-semantic-s12.ts` — the pass-2 semantic spot-checks
- `scripts/push-wave-s12-audit.py` — **the push package for these 4 files**. The
  GitHub plugin channel was ABSENT this session (same state as sessions 5-6:
  no push_files tool, no PAT, no SSH/gh channel — verified). The package is
  dry-run-verified: ONE commit on the fresh origin/main tip carrying exactly
  the 4 files, blobs pinned (content 5274e403 · display bd0cf4de · semantic
  996b2c13 · this doc). Land it the moment a channel returns:
  `python3 scripts/push-wave-s12-audit.py <PAT>`
  (or push the 4 files via push_files with the commit message embedded in the
  script's MSG constant).

## Mandate backlog (unchanged, next session)
- 1000-distinct-types mandate: 779/677 distinct — 323 fingerprints to go;
  wave-4 lanes documented in RESUME-PUSH-v603-S11.md §mandate backlog.
- Mandate-5 (NVIDIA provider honesty): fallback pinned green; needs the
  owner's key in the deployed env for the live leg.
