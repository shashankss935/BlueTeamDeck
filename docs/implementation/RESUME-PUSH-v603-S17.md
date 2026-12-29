# RESUME-PUSH-v603-S17 — session-17: wave-6 P2/3 LANDED (parity IDENTICAL, re-verified); P3 RESTRUCTURED + FULLY STAGED + BOTH STATES GREEN-VERIFIED — three concretized pushes remain

## Where the tree stands (verified this session — raw evidence, not assumed)

- `origin/main` HEAD: **3e08bcd** — wave-6 P2/3 landed by the prior session-17 run (its rich commit
  message is the interim handover; no S17 doc existed until this one). Remote parity re-verified
  this session: `git rev-parse origin/main:src/lib/soc/shared/patterns-l1l2-wave6.ts` =
  **f07bbd46e4f2a72ab252e1746f876eb2353106f8** = pin; mail-message.ts = eece25eb… = pin;
  siem.ts = a93f5dd9… = pin. All three IDENTICAL.
- REMOTE bank: **839 templates / 737 distinct / 0 near-dups** (by design — patterns-index.ts at
  origin still registers 839; the wave-6 module is present but un-imported).
- LOCAL main tree now mirrors the POST-P3 shape (see the restructure below): restructured
  evidence shell + both parts + the 10 completing-commit files at their manifest pins.
  Monolith byte-truth preserved at `scripts/tmp/stage-evidence.ts` (pin eb0be557…, verified).
- All 13 manifest pins re-verified MATCH via `bash scripts/verify-pins-s17.sh` (13 local files +
  2 staging sources + 3 remote blobs + the p3-ev-part1..9 concatenation == eb0be557…). exit=0.
- Worktrees: `.wt-parts` = 3e08bcd + the two un-imported part files (the P3a/P3b state);
  `.wt-final` = 3e08bcd + the two parts + the restructured completing set (the P3c state).
  Both are green-verified AND seeded (db/custom.db) — see gates below.

## THE RESTRUCTURE (this session's core work) — evidence.ts split for emission

The S16 one-shot P3 plan (ONE 266KB push_files call, 10 files) exceeds any proven single-emission
envelope (proven maxima: bec96ed ≈ 90KB, this P2 = 118,955B); evidence.ts alone at 185,498B also
exceeds it. Sanctioned by the pin protocol ("diff, fix or re-derive, record the new pin"), the
monolith was split — bytes moved by bash slicing from the hash-verified local file (zero
hand-transcription of the 185KB), only headers/imports composed new:

| file | bytes | blob sha (NEW pin) | role |
| --- | --- | --- | --- |
| src/lib/soc/shared/evidence-foundation.ts (NEW) | 91,006 | 6b3833b97c983e682fa91e64e2167282b7bb7eb8 | lines 1-1216 of the monolith + 11 `export` prefixes; holds interfaces, helpers (ev/tl/log/sha/domainFrom/hashFrom), responseFor, checklistFor, KEY_META, chainCorrelation, EMAIL_V79_KEYS + EMAIL_V79_PROFILES. `[h` count: 0 |
| src/lib/soc/shared/evidence-build.ts (NEW) | 95,529 | 6b8caad36f5ad51d9d2e7478b9a9734a249266f8 | new header/imports + lines 1217-2286 verbatim: buildEvidence + metaForKey + mergeKeyMeta. All 15 `[h` hazard lines live here (lines 177,183,417,471,484,525,545,570,630,678,781,846,972,1003,1051) |
| src/lib/soc/shared/evidence.ts (REPLACED by slim shell) | 1,083 | 9f7d6aef67e678df5a86e62a082e2ddff442ba8a | public entrypoint; re-exports the exact 7-symbol surface: `type { AlertContentLite, EvidenceInput, KeyMeta }`, `{ EMAIL_V79_KEYS }` from foundation; `{ buildEvidence, metaForKey, mergeKeyMeta }` from build |

Surface audit: the monolith has exactly 7 top-level exports (`grep -c '^export'` = 7) and the
shell re-exports exactly those 7. tsc caught and this session fixed two gaps in the first cut
(consumers import `KeyMeta` from './evidence'; buildEvidence references EMAIL_V79_KEYS) — both
now in the shell / part imports; final tsc is clean.

## Gates — raw, run THIS session on both future remote states

- `.wt-parts` (origin + the two un-imported parts = the P3a/P3b state):
  `npx tsc --noEmit` → exit 0, 0 errors · `npx eslint <the two part files>` → exit 0 ·
  `bun test` → **2818 pass / 0 fail**, 714,503 expect() calls, 230 files, 71.51s.
- `.wt-final` (the restructured P3c state — what origin looks like after the completing commit):
  `npx tsc --noEmit` → exit 0, 0 errors · `bun test` → **2827 pass / 0 fail**, 748,712 expect()
  calls, 231 files, 86.02s · `npx eslint .` → exit 0 ·
  `bun scripts/template-fingerprint.ts` → TOTAL 887 / DISTINCT 785 / NEAR-DUPLICATES 0 (gate
  passes, exit 0) · `bun run scripts/census-wave4.ts` → "bank: 887 templates, 785 distinct
  fingerprints" · content-s12 → "AUDIT PASS 1: CLEAN — zero content problems found." ·
  display-s12 → "DISPLAY AUDIT: CLEAN — no spoiler/leak paths found." · semantic-s12 → exit 0,
  matrix Info 0/1/24 · Low 11/44/42 · Medium 100/94/26 · High 299/53/5 · Critical 187/1/0,
  benign share 32.7% (identical to the S15 record) ·
  `bun test tests/l1l2-wave6.test.ts` → 9 pass / 0 fail.
- MAIN tree (swapped to the restructured shape — same content as .wt-final):
  `npx next build` → exit 0 · `node scripts/spoiler-lint.mjs` → "scanning 81 client chunks…
  CLEAN — zero leaks", exit 0.

## THE ENVIRONMENT POISONING (found + repaired this session — future sessions read this)

The recycled sandbox had been bootstrapped with `npm install` (vercel.json installCommand):
`package-lock.json` was created (fails the repo-hygiene test "ONE lockfile"), node_modules lost
`@prisma/client`, and gitignored `db/custom.db` was absent → **64-65 bun test failures with zero
content cause** (SQLiteError: unable to open database file; the failures were identical across
the parts state, the final state AND the untouched main tree). Repair recipe (all steps, in
order, per tree that needs to run tests):
1. `rm -f package-lock.json`
2. `bun install --frozen-lockfile` (restores @prisma/client stub)
3. `node_modules/.bin/prisma generate --schema prisma/schema.prisma` AND
   `… --schema prisma/schema.sqlite.prisma` (v6.19.2; fills node_modules client + prisma/generated/sqlite)
4. copy `prisma/generated/sqlite` into any worktree under test
5. `node scripts/ensure-seed.mjs` in EACH tree that runs tests (creates db/custom.db)
If tests fail broadly with DB errors again, suspect this before suspecting content.

## THE PUSH PLAN — P3 concretized into three pushes (each state green-verified above)

- **P3a** — ONE file: `src/lib/soc/shared/evidence-foundation.ts` (91,006B, pin 6b3833b9…).
  Un-imported module (the wave-4/5/6 emission precedent). State = .wt-parts = green (raw above).
- **P3b** — ONE file: `src/lib/soc/shared/evidence-build.ts` (95,529B, pin 6b8caad3…).
  Un-imported. State still .wt-parts = green.
- **P3c** — ONE push_files call, 10 files, **81,736B total** (inside the proven 90KB bec96ed
  envelope; ~23K emission tokens): the slim evidence.ts shell (1,083B, 9f7d6aef…) +
  patterns-index.ts (6,646B, 2b4f13a891e59dad9e92f84453e4d278f2e422e3) + the 8 test files:
  tests/l1l2-wave6.test.ts 11,358B 48176091e0673ac0d40cdd1e7fe8205d8b4c9cb7 ·
  tests/l1l2-wave1.test.ts 7,470B c4607c6661c2b7317e395902955ccd663b8a1982 ·
  tests/l1l2-wave2.test.ts 9,071B c4f110303e8e56588c0b758462b2f52f83ede11c ·
  tests/l1l2-wave3.test.ts 9,710B 35506b8c1cb274620ebdd4184730839b809e7e73 ·
  tests/l1l2-wave4.test.ts 9,383B af387440256ac08376a495697cbb82a1d5e92eb3 ·
  tests/l1l2-wave5.test.ts 8,989B 01ac1856ea8af8c98b1905e8dd2e771e1b97efb8 ·
  tests/v120-resolver.test.ts 13,269B f9075c8a4245b6c9aeb94c7cd712227a4430cd04 ·
  tests/v121-difficulty.test.ts 4,757B 38211d9ebdcc51903408399ae37621e328199f5c.
  This commit is irreducible (v79 registry test requires the 6 new EMAIL_V79_KEYS to be
  registered; the census pins 839→887 require the bank transition in the same commit) — with the
  restructure it now FITS one call. Bank becomes **887 / 785 / 0**.
- Commit messages: follow the P1/P2 pattern — what lands, why the state is green (raw gates),
  parity claims only AFTER verification.
- Emission protocol (SIMPLIFIED, measured this session): the **Read tool direction is CLEAN**
  for `[h` (probe file scripts/tmp/probe-read-direction.txt, Read vs od); only the bash display
  layer eats bracket+lowercase-h — never transcribe from bash output. So: Read the pinned local
  file → push_files with exact content → `git fetch origin main` → `git rev-parse
  origin/main:<path>` vs pin → re-push on drift. The staging-hash step is satisfied by pushing
  from the pinned local files themselves (their `git hash-object` IS the pin).

## Production health — NOT verified (unchanged from S16)

Vercel plugin still disconnected; no deployment URL discoverable in repo config. P1/P2 are
additive/un-imported (content-safe by construction); **P3c changes the live bank** — verify
production READY (user-side or with the plugin reconnected) after it lands, and before waves 7+.

## Next session — exact steps

1. Sync: `git fetch origin main`; confirm HEAD 3e08bcd (re-read parity lines if it moved).
   Re-verify pins: `bash scripts/verify-pins-s17.sh` (update it first: after P3c lands the
   evidence.ts check must target the SHELL pin 9f7d6aef…, and the two part pins join the manifest).
2. Push P3a (foundation) → parity. Push P3b (build) → parity. Push P3c (the 10-file completing
   commit) → parity ×10. Budget: each push is Read (~26K tokens in) + emit (~26K out); P3c is
   ~21K in + ~23K out — all three fit one session IF the conversation history is compressed.
3. Re-run the full gate battery on the synced tree (expected raws in the gates section above;
   887/785/0, 2827/0/231, all audits CLEAN, next build 0, spoiler-lint CLEAN, wave6 test 9/0).
4. Then STEP 2 of the mandate: waves 7+ authoring, +215 distinct-fingerprint templates to
   ≥1,000. Thinnest lanes per the fingerprint report: Persistence (14), Web Security (45),
   Application & API Security (20) + new sensing surfaces; every new
   (source,type,mitre,category,truth) slot genuinely empty; near-dups stay 0; L3 preserve-only.
5. Update this doc (S18) with what landed + new pins.

## Session-17 ledger

- LANDED (prior run, re-verified): P1 (mail+siem, 4914f3d), the S16 doc (8ef60c9), P2
  (wave6.ts, 3e08bcd) — all parity IDENTICAL. Remote bank 839/737/0 by design.
- STAGED THIS SESSION: the evidence restructure (3 new pins above) + both states green-verified
  with raw gates + the environment repaired (npm-poisoning recipe recorded) + this doc.
- LEFT: P3a, P3b, P3c (three pushes, fully concretized above) + the synced-tree gate run +
  waves 7+ (+215 to ≥1,000).
