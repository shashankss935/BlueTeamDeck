# RESUME-PUSH-v603-S16 — session-16: wave-6 push 1/3 LANDED (parity IDENTICAL); P2+P3 remain under a CORRECTED order + a hardened emission protocol

## Where the tree stands (verified this session — raw evidence, not assumed)

- `origin/main` HEAD: **4914f3d** — push 1/3 of wave 6 landed and parity-verified IDENTICAL
  (mail-message.ts remote blob = eece25eb7cffae37b15a5af74967fc540f003ebf = pin; siem.ts remote
  blob = a93f5dd9f013612e6df2a2558a5ce769bf72a3f2 = pin; parent fbde412 = the S15 close-out).
- REMOTE bank: **839 templates / 737 distinct fingerprints / 0 near-dups** — re-measured at session
  open on the fbde412 tree and re-confirmed after P1 at the P1/P2 state. Raw:
  `bank: 839 templates, 737 distinct fingerprints`; `TOTAL 839 / DISTINCT 737 / NEAR-DUPLICATES 0
  (clean — gate passes)` exit 0. P1 is phantom at the bank by design (classifier rules no existing
  message hits; SOURCE_PRODUCT entries unreferenced until registration), so the census did not move.
- ALL 13 wave-6 blob pins re-verified with `git hash-object` at session open — **ALL 13 MATCH** the
  S15 manifest (f07bbd46 wave6, 2b4f13a8 index, a93f5dd9 siem, eb0be557 evidence, eece25eb
  mail-message, 48176091 wave6.test, c4607c66 wave1, c4f11030 wave2, 35506b8c wave3, af387440
  wave4, 01ac1856 wave5, f9075c8a v120, 38211d9e v121). Two of them (mail-message, siem) are now
  landed; eleven remain.
- LOCAL prepared tree intact: commit 8b19263 (child of bec96ed) holds the 13 files; the worktree
  `.wt-landed/` (inside the sandbox repo — node_modules resolves upward) is at exactly the P2 state
  (= origin + the un-imported wave6 file) and was green-verified THIS session: `tsc 0 · bun test
  2818 pass / 0 fail (230 files, 71.43s) · eslint 0`.
- Sandbox facts re-confirmed: NO git-push credentials (no gh, no tokens, `git push --dry-run` fails
  with "could not read Username"); **push_files is the only push channel**; **subagents have NO
  GitHub plugin access** (probe returned NO-PLUGIN) — every push must be a main-session push_files
  call, one approval tap per push.

## THE ORDER CORRECTION — the S15 "Commit A first" plan is RED (measured, not assumed)

- PROOF: at the state origin+evidence.ts+mail-message.ts (the S15 doc's "Commit A"), running
  `bun test tests/mail-evidence-v79.test.ts tests/mail-message-v80.test.ts` gives **17 pass / 1
  fail**: the test `v79: the v79 registry covers the templates the v18 block missed` iterates
  EMAIL_V79_KEYS and requires EVERY key to exist in ALERT_TEMPLATES; the 6 new keys are not
  registered at the 839 bank → `Received: false`. So evidence.ts can never land before the
  registration. The S15 greenness claim for Commit A was wrong; trust this measurement.
- CORRECTED 3-push order, each state green-verified in a fresh worktree BEFORE pushing (raw gates):
  - **P1 = mail-message.ts + siem.ts → LANDED at 4914f3d** (tsc 0 · 2818 pass / 0 fail · eslint 0).
  - **P2 = + patterns-l1l2-wave6.ts** (un-imported module; the wave-4/5 emission precedent) —
    verified green this session (tsc 0 · 2818/0 · eslint 0), NOT yet pushed.
  - **P3 = evidence.ts + patterns-index.ts + the 7 census-pin test files + tests/l1l2-wave6.test.ts
    — MUST be ONE commit** (irreducible): the 6 new EMAIL_V79_KEYS entries require the bank
    registration in the same commit (v79 registry test); the census pins 839→887 require the bank
    transition in the same commit (any state where pins ≠ bank size is red); wave6.test requires
    the evidence keys. NOT yet pushed.
- P2 and P3 are the ONLY pushes left for wave 6. After P3: bank 887/785/0.

## THE EMISSION PROTOCOL — hard-won this session; MUST follow for P2/P3

1. **READ-DIRECTION CORRUPTION**: the bash-to-context display layer silently EATS the two-character
   sequence open-bracket+lowercase-h. Probes: 'A [head, B [hello' arrives as 'A ead, B ello'; the
   real bytes `return [head,` displayed as `return ead,` (od -c proved the file valid; parse+ tsc
   pass). Capital bracket-H survives; bracket-0/a/x survive. Hazard counts via `grep -c '\[h'`:
   mail-message.ts 1 (landed — the line needed an od repair), **evidence.ts 15**, every other
   wave-6 file 0.
2. **EMISSION DIRECTIONS ARE CLEAN**: Write-tool to filesystem verified by od on a probe file
   (scripts/tmp/probe-write-direction.txt); push_files to GitHub verified by P1 post-push parity —
   the `[head` line arrived intact, remote blob = pin.
3. **PROTOCOL** (P1 followed it end-to-end with zero drift; one siem repair before push):
   - Read in chunks under the 30,000-char bash cap: `sed -n 'X,Yp' <file>`.
   - For evidence.ts FIRST run `grep -n '\[h' <file>` and `sed -n '<line>p' <file> | od -c` each of
     the 15 hits to load the true bytes BEFORE transcribing (avoids repair loops).
   - Write the transcription to `scripts/tmp/stage-<name>` (or verify the existing staged file).
   - `git hash-object` the staged file — it MUST equal the pin BEFORE pushing. On mismatch:
     `cmp` gives the byte offset, `sed -n` + `od -c` the region, `Edit` the staging, re-hash.
     (This session: stage-mail-message.ts matched first try; stage-siem.ts needed one Edit —
     `severity: Severity` — then matched.)
   - push_files ONCE with the full verified content of every file in that commit. NEVER push
     partial content; if the full call does not fit, STOP and record EMISSION-TOO-LARGE.
   - Post-push parity: `git fetch origin main` then `git rev-parse origin/main:<path>` per file vs
     the pin. Re-push on drift.
4. **NEVER push unverified bytes** — the staging hash check is the enforcement mechanism.

## What remains for wave 6 (11 files, two pushes)

- **P2** — src/lib/soc/shared/patterns-l1l2-wave6.ts (118,955 B, 738 lines, blob
  f07bbd46e4f2a72ab252e1746f876eb2353106f8). Un-imported module; the .wt-landed worktree already
  IS this exact state, green-verified. Budget ~100K session tokens (read 4-5 chunks + staging +
  one push_files call).
- **P3** — ONE call, 266,151 B total (~73K output tokens — LARGER than any proven single emission;
  proven envelope: bec96ed ≈ 90KB, this session's P1 = 68KB):
  - src/lib/soc/shared/evidence.ts — 185,498 B, 2,285 lines, eb0be557c4600ba4a44cf9557567f083b7015da4, 15 hazard spots
  - src/lib/soc/shared/patterns-index.ts — 6,646 B, 2b4f13a891e59dad9e92f84453e4d278f2e422e3
  - tests/l1l2-wave1.test.ts 7,470 B c4607c6661c2b7317e395902955ccd663b8a1982 · wave2 9,071 B c4f110303e8e56588c0b758462b2f52f83ede11c · wave3 9,710 B 35506b8c1cb274620ebdd4184730839b809e7e73 · wave4 9,383 B af387440256ac08376a495697cbb82a1d5e92eb3 · wave5 8,989 B 01ac1856ea8af8c98b1905e8dd2e771e1b97efb8 · tests/v120-resolver.test.ts 13,269 B f9075c8a4245b6c9aeb94c7cd712227a4430cd04 · tests/v121-difficulty.test.ts 4,757 B 38211d9ebdcc51903408399ae37621e328199f5c · tests/l1l2-wave6.test.ts 11,358 B 48176091e0673ac0d40cdd1e7fe8205d8b4c9cb7
  - **Fallback if the single 266KB call cannot fit the message cap**: re-derive evidence.ts into a
    slim shell + 2-3 un-imported profile-chunk files (each ≤ ~90KB, each green as an un-imported
    module), record the new pins, run the FULL gate suite on the restructured tree, then land the
    completing commit (~96KB). Sanctioned by the pin protocol ("stop that file, diff, fix or
    re-derive, record the new pin") — but only exercise it AFTER (a) the direct call empirically
    fails.
- Commit messages: follow the P1 pattern — what lands, why the state is green (raw gates), the
  order-correction context, and parity claims stated only AFTER verification.

## Production health — NOT re-verified this session (honest)

- The Vercel plugin is disconnected. Probes through a fetch proxy were inconclusive: the root URL
  shows Vercel's own platform login wall; /login returned 408 once and an unparseable response
  once; /api/v1/health returned non-HTML (consistent with a JSON health endpoint, unconfirmed).
- NO "production READY" claim is made for 4914f3d. NEXT SESSION: verify production READY
  (user-side or with the plugin reconnected) BEFORE P2. If the deployment errors: stop pushing,
  fix the blocker first, verify READY, then resume. (P1 itself is additive, gate-green, and
  parity-identical, so a deployment failure would point at the platform, not the content.)

## Next session — exact steps

1. Sync: `git fetch origin main`; confirm HEAD is 4914f3d (if it moved, re-read the parity lines
   above before anything else). Re-verify the 11 remaining blob pins with `git hash-object`.
2. Re-measure census on the landed tree (expect 839/737/0 — P1 does not move the bank).
3. Verify production READY (see above).
4. Push P2 (wave6.ts, single-file commit) under the emission protocol; parity-verify.
5. Push P3 (the ONE 10-file completing commit) under the protocol; parity-verify all ten blobs.
6. Full gates on the synced 887 tree — raw output for: `npx tsc --noEmit` (0), `bun test` (expect
   2827 pass / 0 fail, 231 files), `npx eslint .` (0), `node scripts/spoiler-lint.mjs` (CLEAN),
   `bun scripts/template-fingerprint.ts` (887/785/0, exit 0), `bun run scripts/census-wave4.ts`
   (887/785), the three s12 audits (content/display/semantic), `npx next build` (exit 0),
   `bun test tests/l1l2-wave6.test.ts` (9 pass).
   - Worktree note: any fresh worktree needs `prisma/generated` (23MB, gitignored) copied in
     before tsc; `.wt-landed` already has it.
7. Then STEP 2 of the mandate: waves 7+ authoring, +215 more distinct-fingerprint templates to
   reach ≥1,000. Weight the thinnest lanes per the fingerprint report — Persistence (14),
   Web Security (45), Application & API Security (20) — plus new sensing surfaces; every new
   (source,type,mitre,category,truth) slot genuinely empty; near-dups stay 0; L3 preserve-only
   (patterns-l3a/b, L3 seats, chain bands untouched).

## Session-16 ledger

- LANDED: P1 — 2 of 13 wave-6 files at commit 4914f3d, parity IDENTICAL, remote green (bank
  839/737/0 unchanged by design).
- LOCAL: prepared tree intact (8b19263); `.wt-landed` at the green-verified P2 state;
  hash-verified staging files scripts/tmp/stage-mail-message.ts + stage-siem.ts; the write-direction
  probe file scripts/tmp/probe-write-direction.txt.
- LEFT: P2 (1 file) + P3 (10 files, one commit) + the full 887 gate run; then waves 7+ (+215).
