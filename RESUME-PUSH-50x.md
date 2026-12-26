# RESUME-PUSH-50x — push state after the v50x L1/L2 session (2026-12-26)

Local `main` is the authoritative tree: **all 6 CI gates green** (eslint 0/0,
tsc 0, bun test 2691/0 across 210 files, production build OK, spoiler-lint
CLEAN over 80 chunks, tier-map 701/701). Bank: **701 alert templates**,
602 distinct behaviour fingerprints, 0 near-duplicates
(`scripts/template-fingerprint.ts` — the dedup gate + report).

## Shipped to GitHub main this session (22 plugin commits, all blob-verified)

**Part A — backlog batches 1+2 (the small libs + scripts):**
`3081ec1-ish` batch: app-shell-loader.tsx, view-warmer.ts, seat-modes.ts,
gen-ai-task-types.mjs, ai-task-types.ts, incidents-depth.ts,
spoiler-lint.mjs, ci-50x.mjs, batch13-matrix.mjs, verify-split-etag.mjs.

**Part B — P0 fixes:** Sigma PUT guarded (was a bare `req.json()` — session
wall 401 / 30-per-min throttle / 64KiB cap 413 / JSON-shape 400, 6 new tests
in sigma-put-guard.test.ts). L1→L3 break-glass REMOVED from the learner
workflow — L3 is reachable only through L2 confirm-incident (pin inverted in
part3-workflow.test.ts); L3 states unchanged (preserved).

**Part C — the Workflow Desk (L1 raises, L2 validates):** three desk views on
/api/soc/workflow (?view=intake deterministic truth-BLIND severity,
?view=queue the analyst's own rows + raise packets + QA + handover,
?view=bundle the tier-VISIBLE slice + business context — never fullChain,
never truth). REAL BUG FIXED: the workflow POST re-read `req.json()` after
the guard consumed the body — every POST transition 500'd with "Body already
used" since Part 3 (shipped with zero POST coverage; the new desk tests caught
it instantly). Tier-fair raise validation: the L1 packet is judged against
the band-visible slice. The WorkflowBoard component + the standalone
session-walled /workflow page (sd-token palette, S-36 clean). 6 desk tests.

**Part D — alert wave 1 (bank 675 → 701):** 26 genuinely distinct new
PatternSpecs (13 stories × TP + same-observable benign twin), each chosen
against the FULL bank + 358 tiered patterns to occupy empty detection space:
CI lifecycle-script exfiltration, SWIFT beneficiary-swap fraud window, KYC
risk re-attach + withdrawal, IDS-exploit-vs-scanner-aging join, API key swap
mid-burst, AI gateway credential-extraction prompts, DNS NS/MX registrar
flip, OTP resend bombing, VPN device-cert fingerprint mismatch, UEBA
cross-tenant hop, collaboration retention purge before legal hold, catalog
label-strip before bulk export, EPSS spike on an unpatched fleet.
Platform MITRE canon honoured (Stealth/Initial Access/Impact/Exfiltration
display tactics; no Defense Evasion, no T1562.*). NEW tooling:
scripts/template-fingerprint.ts (dedup GATE + report →
download/l1l2-alert-report-wave1.txt) + tests/l1l2-wave1.test.ts (701 pin,
pairing discipline, whole-bank distinctness gate, zero occupied-space
collisions) + 675→701 pins in v120/v121.

**Part E — the P0 verification sweep:** tests/p0-verification-sweep.test.ts
pins every remaining P0 with measured numbers: L2 queue benign share ≥35%
at draw level (measured 49.3% L2 / 47.5% L1 / 67.3% MIXED); severity-truth
independence structural half (every wave pair fires within ONE step of its
TP twin, never Low against High/Critical); title neutrality both ways over
all drawn variants; FN lanes excluded from intake with zero truth fields;
real parseable ISO timestamps, chronological chains; interview/training mode
isolation + 4 distinct seat quotas; practice-never-certifies (zero cert-mode
rows + the pass-mark DB precondition).

## The honest measurement: the legacy severity debt (NEXT templates.ts push)

41 of 42 story pairs in the LEGACY bank carry a benign twin at LOWER
severity than the TP (measured draw-level Cramér's V ≈ 0.45 — the severity
chip was a verdict shortcut). The wave is equalized; the legacy fix is ONE
assembly-time pass in templates.ts (~234KB push): after ALERT_TEMPLATES
assembly + meta registration, for every rule-paired (metaForKey rule) story
with one TP + one benign, set the benign twin's severity (template field +
a gen wrapper overriding the alert's severity) to within one step below the
TP twin — never Low against a High/Critical story. Re-run
p0-verification-sweep + v60 P1.10 (queue shape: Critical must stay a
minority per tier — full equalization trips it; the one-step-down form
passes both).

## Remaining delta vs origin/main (~60 files, dependency-ordered)

The remaining local-vs-remote delta is the v256/50x UI backlog — everything
pushed this session is already remote-green. Push in this order (each batch
keeps remote green; blob-SA-verify after EVERY push, ground truth = local):

1. **Both prisma schemas** (whitespace-drift zeroing — 11 alignment lines each)
2. **PBQ depth batch:** the 7 `src/lib/soc/pbq/banks/*.ts` + `seats.ts` +
   `tests/part4b-modules.test.ts`
3. **Modified API routes:** `health`, `state`, `interview/room`, `src/app/page.tsx`
4. **Store + client:** `src/lib/soc/store.ts` (170KB — one call fits it) +
   `src/store/soc-client.ts`
5. **Views (~1.3MB, order within batch free):** soc-app.tsx (imports the
   pushed view-warmer + app-shell-loader), data-table, dashboard, triage,
   home, intel, hunt, vulns, mail, career, frameworks, admin-console,
   auth-wall, case-room, coldcase, detections, incidents, network,
   playbooks, sigma-lab, terminal, link-analysis/index, aar, academy-view,
   academy/exam-runner, academy/quiz, ai/voice-hub (170KB),
   ai/voice-tutor, interview/interview-room
6. **Remaining tests LAST:** part1-perf-security, part4c-hardening,
   guest-allowed-modules-v256, pbq-engine-v213, v124-bands + VERIFICATION-REPORT-v256.md
7. **Do NOT push bun.lock** (1-line inert drift).

**Wave-2 targets for the 1000-type goal (701 → ~1000):** helpdesk/RMM lane
is the thinnest (8 templates) + the remaining near-empty slots from the
fingerprint report. Same discipline: full-bank collision scan BEFORE
authoring, TP + benign twin per story, one-step-down severity, platform
MITRE canon, fingerprint gate green, statistical re-run (draw-level benign
share ≥35%, v60 queue shape, distinctness gate).

## Local-only items the plugin channel CANNOT push

- **`.github/workflows/ci.yml`** — the install step still runs `npm ci` which
  hard-fails without package-lock.json (retired). The fix is committed
  locally (commit 5c6cbed): `bun install --frozen-lockfile` + drop the npm
  cache config. The GitHub App lacks workflow-file write permission —
  apply this one file via the GitHub web editor or a local git push, or
  grant the App workflow permissions. Remote CI stays red at install until
  then; every source gate is green locally.
- **`RESUME-PUSH-50x.md`** (this file) + `VERIFICATION-REPORT-v256.md` —
  push when convenient; zero code impact.

## Push mechanics (the transcription-channel lessons, all learned twice)

- Blob-SHA verification after EVERY push: `git fetch origin && git diff
  --name-only origin/main HEAD` — the runbook's verification loop caught 4
  transcription drifts this session (a doubled apostrophe breaking a TS
  type, dropped '•' bullets, comment re-wraps, and header rephrasings),
  each repaired in a follow-up commit. The channel rephrases long
  comments: verify, re-push, repeat until parity.
- When the diff direction matters: `git diff HEAD:file origin/main:file`
  shows HEAD as `-` and origin as `+`. The LOCAL tree is ground truth.
- A single push_files call carries ~50KB comfortably; 170KB files
  (voice-hub, store.ts) fit one call.
- `scenarios[h % …]` renders with the `[h` eaten in Bash display — the
  Read tool shows true bytes. The 40x-draw title scan catches per-draw
  variants a single gen() misses.
