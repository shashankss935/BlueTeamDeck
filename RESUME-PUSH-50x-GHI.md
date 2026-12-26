# RESUME-PUSH-50x-GHI — push state after Parts G/H/I (2026-12-26, session 3)

This is the CURRENT entry point. The 403 write blocker from session 2
is RESOLVED — the plugin channel writes again (10 commits shipped this
session, every batch blob-verified against the local tree).

## Shipped to origin/main this session (876fa99 → 68e787b, all PARITY OK)

- **G0** bunfig.toml (severity-normalize preloads, root + [test])
- **G1** severity-normalize core: src/instrumentation.ts,
  src/lib/soc/shared/severity-normalize.ts,
  tests/severity-preload-pin.test.ts, mini-services/soc-engine/outbox.ts,
  scripts/p110-remeasure.ts, scripts/severity-pair-audit.ts
- **G2** src/lib/soc/workflow/engine.ts (RETURNED_BY_L2 carries the
  bounced version) + tests/p0-verification-sweep, tests/workflow-desk,
  tests/v60-security-regression (per-tier severity split)
- **G3** src/components/soc/workflow-board.tsx (l2-pickup fires before
  the bundle load; evidence contrast block)
- **H1** src/lib/soc/shared/patterns-l1l2-wave2.ts (28 specs, 14
  stories) + patterns-index.ts (bank 701 → 729)
- **H2** tests/l1l2-wave2, tests/l1l2-wave1 (re-pinned 729),
  tests/v120-resolver, tests/v121-difficulty (729)
- **I0** src/app/page.tsx, src/app/api/health/route.ts,
  src/lib/soc/shared/seats.ts (after 3 repairs — see lessons),
  src/lib/soc/academy-exam-meta.ts, tests/part4c-hardening,
  tests/part1-perf-security

templates.ts stays byte-identical to origin — the Part G pass needs no
core-file edit. Local main is the ground truth; all 6 gates were green
at bcfc333 (2710/0 across 212 files, bank 729/630/0).

## The one item the plugin channel still CANNOT push

`.github/workflows/ci.yml` — the App still lacks workflow-file write
(403 "Resource not accessible by integration" reproduced today on the
`.github/workflows/` path only; every other write works). The fixed
file is committed locally (5c6cbed): `bun install --frozen-lockfile`
instead of the hard-failing `npm ci`. Apply via the GitHub web editor,
a local git push, or grant the App workflow permission. Remote CI stays
red at install until then.

## Remaining toward full parity (70 pushable files, dependency order)

1. **Docs:** VERIFICATION-REPORT-v256.md (14.6KB)
2. **Modified routes:** src/app/api/soc/state/route.ts (7.1KB),
   src/app/api/soc/interview/room/route.ts (38.5KB)
3. **Both prisma schemas** (whitespace-drift zeroing, 30KB each)
4. **PBQ depth batch:** the 7 src/lib/soc/pbq/banks/*.ts (~140KB) +
   tests/part4b-modules.test.ts (9KB, local-only)
5. **Part I core:** scripts/gen-u3-needles.ts (3.7KB) +
   scripts/u3-answer-needles.txt (63.5KB, 1047 lines — push WITH the
   academy banks below, the U3 sync test compares them)
6. **Academy/framework content (19 files, ~950KB):**
   academy-enrich-wave, academy-exam-det/medium/meta* (meta pushed),
   academy-upgrade/{cloud-401,cti-401,det-401,net-401,soc-101,soc-201,
   soc-301}, academy-upgrade/quizzes/{cloud-401,cti-401,det-401,
   soc-101,soc-301}, framework-drills, frameworks-extra, frameworks
7. **Store + client:** src/lib/soc/store.ts (170KB — one call fits it)
   + src/store/soc-client.ts (51.5KB)
8. **Views (~1.3MB, order free):** soc-app, data-table, dashboard,
   triage, home, intel, hunt, vulns, mail, career, frameworks-view,
   admin-console, auth-wall, case-room, coldcase, detections,
   incidents, network, playbooks, sigma-lab, terminal,
   link-analysis/index, aar, academy-view, academy/exam-runner,
   academy/quiz, ai/voice-hub (170KB), ai/voice-tutor,
   interview/interview-room (99KB)
9. **Remaining tests:** tests/v124-bands (14.4KB),
   tests/pbq-engine-v213 (24.6KB), tests/part2-events-stats (12KB,
   local-only), tests/part4a-siem-core (16KB, local-only),
   tests/guest-allowed-modules-v256 (12.3KB, local-only)
10. **Do NOT push bun.lock** (1-line inert drift).

## Transcription-channel lessons (all learned THIS session)

- **Trailing newline:** some local files have NO final newline
  (seats.ts ends `}` without `\n` — `tail -c | od -c` it before
  pushing; every other file so far ends `\n`). A push that adds the
  newline is a parity fail.
- **Comment spacing:** never trust the visual ` * ` pattern — the local
  seats.ts uses `* text` (single space) in some block comments and
  `*  text` in others. Verify with `cat -A` per line before
  transcribing; over-applying the majority pattern drifted 6 lines.
- **Diff direction:** `git diff origin/main:file local-file` shows the
  REMOTE as `-` and LOCAL as `+` — read the direction before
  "repairing", or you push the same wrong bytes twice (seats.ts took
  3 attempts for exactly this reason).
- **Mode-only diffs:** `git diff --name-only origin/main..main`
  over-counts — files whose content is synced but whose local exec bit
  (755) differs from remote (644) still appear. The TRUE content-delta
  is `git ls-tree` + join on blob SHAs (the /tmp/content_delta.txt
  loop used this session).

## Push mechanics (unchanged)

Blob-SHA verify after every batch: `git fetch origin && git hash-object
<file>` vs `git rev-parse origin/main:<file>`; re-push drifted files
until parity. A single push_files call carries ~50KB comfortably;
170KB files (store.ts, voice-hub) fit one call. The local tree is
ground truth; never push bun.lock.

## Remaining toward the 1000-type goal

729 → 1000 needs ~271 more templates (~135 stories × TP + twin), ~5
waves of the Part-H size, seeding the thinnest lanes (finance 14,
helpdesk 15, AI 20, supply chain 20) + near-empty fingerprint slots
from download/l1l2-alert-report-wave1.txt. Same discipline: full-bank
collision scan BEFORE authoring, one-step-down severity, platform
MITRE canon, fingerprint gate, P1.10 + benign-share re-run.
