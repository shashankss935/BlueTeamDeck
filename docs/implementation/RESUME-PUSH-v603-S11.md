# RESUME — v603 push, session 11 (2026-12-28)

## TL;DR for the next session
Session 11 cleared the ENTIRE push backlog: all 21 Wave-A files (the S9
tooling, the wave-3 module + index + siem lanes + every census pin) and
all 5 Wave-B files (the depth-aware exam-bank reconciliation + the merged
runner + both test-isolation fixes) are at BYTE PARITY on origin/main,
each verified by git blob SHA after its push. The 2 stray-byte
evidence.ts drift is closed (blob 538249ad landed first-try on the E2-fix
emission). The owner's two remote commits (cb1aafb conclusion-lab plain
language, aaf4518 Home-via-logo) were ADOPTED into the local tree with
their 4 tests. Local gates: tsc 0 errors, eslint 0, suite 2796 pass /
0 fail across 227 files. What is LEFT is the mandate backlog below —
no push debt remains.

## Push ledger (all PARITY by blob SHA, in push order)
- Wave A1/A1-fix: scripts/e1-commit-msg.txt, e1-repr-diff.py,
  push-wave-e1-evidence.py, push-wave-s9-tooling.py,
  push-wave-t1-templates.py, t1-commit-msg.txt,
  docs/implementation/RESUME-PUSH-v603-S9.md
- Wave A2: src/lib/soc/shared/patterns-index.ts (3da6d228),
  tests/v121-difficulty.test.ts, tests/l1l2-wave1/2/3.test.ts
- Wave A3/A3-fix x2: src/lib/soc/shared/siem.ts (79154c68),
  tests/p0-verification-sweep.test.ts, tests/v120-resolver.test.ts
- Wave A4/A4-fix x2: src/lib/soc/shared/patterns-l1l2-wave3.ts
  (ff770593, the 82KB NEW module)
- Wave A5: src/lib/soc/shared/evidence.ts (538249ad — canonical,
  first-try clean emission)
- Wave B part 1: src/lib/soc/pbq/serve.ts (depth-aware
  reconciliation) + tests/exam-mode-separation.test.ts (both regimes)
- Wave B part 2a/2b/2c: src/components/soc/academy/exam-runner.tsx
  (merged guard fixes + honest copy), tests/exam-certflow-v213.test.ts
  (throttle reset), tests/pbq-engine-v213.test.ts (deterministic C3)

## The emission lessons (this session's drift forensics)
1. siem.ts A3: the 50 literal backslash-n runs inside the SPL/KQL
   template literals must be written doubled (one \n decodes to a real
   newline: -1 byte each, all 18 diff blocks); A3-fix then slipped one
   token — startswith for startsWith on the 192.168 check.
2. wave-3 A4: Pii for PII (auto-capitalization), and — the trap — the
   CANONICAL file itself spells COMPLANCE (no I) exactly once, in the
   p1-backup-migration-objectlock description; two emissions
   auto-corrected it to COMPLIANCE (+1 byte). The canonical typo is
   load-bearing; mechanical string counts are the only truth, never
   eyeballs.
3. evidence.ts (181KB) landed clean on the FIRST emission once the
   marker-chunk read + hazard-scan protocol was followed: trailing
   whitespace/tabs/CR check, unicode inventory, and a backslash-context
   report (which backslash runs appear where) before every emission.

## The exam-bank reconciliation (Wave B, supersedes c78f165)
- serve.ts: modeBankIndices(total, mode, minHalf) — the practice/cert
  split engages PER CATALOGUE only when one half holds the whole learner
  contract (MCQ half >= 110 = a full 60 serve + >=50 unseen headroom;
  PBQ half >= 12 = two full serves); shallower catalogues serve the FULL
  bank in both modes; the hard 50-cap is gone; serving is MCQ_SERVE=60;
  PBQ is capped by allowedPbq.size.
- exam-runner.tsx: the remote guard fixes KEPT (cert-entry renders
  BEFORE the start screen so certification opens; fullscreen denial
  cannot block start; short cert card) with honest copy (60 scenario
  MCQs; separation described as engaging automatically on deep
  catalogues; the short card reads 90 minutes · fresh paper · no help).
- exam-mode-separation.test.ts pins BOTH regimes (deep: disjoint halves,
  0% overlap; shallow: full bank, 60-question papers, C4 <=10 repeat)
  plus the guard pins — with the indexOf fix: the c78f165-era pin used
  the nonexistent ui.index and TypeError'd on remote main.
- exam-certflow-v213.test.ts: beforeEach resetThrottlesForTests() — in
  full-suite order six earlier files burn the shared local-IP 30-per-60s
  exam-GET budget (23 GETs) before this file's 8th GET; without the
  reset that GET 429s and the row-lookup explodes (the deterministic
  full-suite red of this session).
- pbq-engine-v213.test.ts: deterministic C3 sabotage — the greedy
  perfect-points version raced the NULL answers' partial credit (per-
  cell defaults can earn 3.75 of 15) and landed >= the 60% PBQ gate on
  unlucky seeds; the fix projects the section score with the same pure
  gradePbq the route uses and picks the smallest answered-count whose
  projection sits strictly under the gate while the overall stays >= 70.

## Mandate backlog (in order)
1. Waves 4+ toward 1000 DISTINCT fingerprints: census verified 779
   templates / 677 distinct / gap 323 / 45 sources. Wave-4 candidate
   lanes (none represented yet): physical-CAD/visitor badge systems,
   BMS/elevator, fleet/telematics, medical-device/clinical engineering,
   payment-terminal/HSM, national-CERT feed stories, mail-flow edge
   cases, more DAM/Vault stories. Each wave: new PatternSpecs (stories x
   TP + benign twin), siem.ts SOURCE_PRODUCT lanes, patterns-index
   registration, census pins 779->N across the pin files, the
   distinctness gate stays 0 near-duplicates.
2. Deep Academy course/lesson update; guest/admin/limited-module retest
   (not started).
3. Batch 13 hardening: authenticated screenshot matrix, performance,
   accessibility (not started).
4. Live Nemotron Ultra probe: NO NVIDIA_API_KEY in this sandbox (env +
   .env checked, clean); the honest fallback is pinned green
   (provider-honesty-v603 2 pins + nvidia-v230 6 pins, 8/8). The LIVE
   probe is an owner action: run /api/soc/admin/ai-fleet signed-in-as-
   admin on the production deployment with the production key.

## Local state
- Local main: b12b47a (session close-out commit; ~66 ahead / 39 behind
  origin — plugin pushes never enter local history; parity is per-file
  blob SHA, verified clean for every touched path).
- Working tree: clean; suite 2796/0 across 227 files; tsc 0; eslint 0.
- Remote CI expectation: the same suite on the 7GB runner; the in-build
  TypeScript check that OOMs inside this 4GB sandbox is expected to
  pass there.

## Protocol reminders (unchanged, proven)
1. Re-fetch first; hazard-scan before every emission; verify parity by
   blob SHA after every push; byte-diff via python repr on drift.
2. Every real backslash doubled in the push JSON; quotes escaped;
   unicode raw; never join lines.
3. Mechanical counts beat eyeballs (the COMPLANCE lesson).
4. ci.yml stays last (the plugin lacks the workflows permission).

## Next steps (in order)
1. Wave 4 (mandate 1 above) — author, gate, push, parity.
2. Mandates 3-4 (Academy depth + Batch 13 hardening).
3. Owner: the production ai-fleet probe (mandate 5).
