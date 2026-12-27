# RESUME — v603 push, session 10 (2026-12-27, late)

## TL;DR for the next session
Session 10 landed **templates.ts at byte parity** (the T1 push drifted,
the T1-fix re-push landed clean) and pushed evidence.ts twice; evidence.ts
is now **2 cosmetic bytes away from parity** — the exact fix is below.
The transport was **calibrated with a probe**: what you write in the
push_files JSON `content` parameter is stored byte-for-byte, provided
every real backslash is written doubled (`\\` → stores `\`) and every real
double-quote is written escaped (`\"`). Long repeated-character runs and
nearby-line token bleed are the two remaining error modes: T1-fix and the
E1-fix emissions each drifted ~1-2 bytes in 180-236KB files.

## Push state (all parity-checked against git blob SHAs)

| file | state |
| --- | --- |
| `src/lib/soc/shared/templates.ts` | **PARITY** — remote blob `dfea641f8b1faf3d2222fb834ee62f53ee830c49` == canonical (commit 80d02ea) |
| `src/lib/soc/shared/evidence.ts` | **2 bytes drift** — remote `5704e0b7205011a598069be98432a84722a3740a`, canonical `538249adb3654372f101c8dd5044b8f1bc549cba` |
| everything else | per the table below |

### The evidence.ts 2-byte fix (remote → canonical)
1. In `EMAIL_V79_PROFILES['p1-extortion-scam-email']`: remote has
   `from: 'm.patel@{d}>'` — remove the stray `>` → `from: 'm.patel@{d}'`.
2. In the `/* ---- gold-standard campaign clock ---- */` comment block:
   remote line reads `n   * campaign tells the same chronological story.
   Singles anchor on createdAt` — remove the stray leading `n` (the line
   starts with three spaces like every other comment line).
Both stray bytes are inside string/comment context (remote compiles and
the suite logic is unaffected), but byte parity is the mandate: re-emit
the full file (marker-chunk read protocol, § below) with both fixes, or
wait for a channel that can patch. Target blob:
`538249adb3654372f101c8dd5044b8f1bc549cba`.

## Pending push files (canonical blobs re-verified this session)
Core sources (push together — patterns-index imports the wave-3 module):
- `src/lib/soc/shared/patterns-l1l2-wave3.ts` — `ff7705933d9b7f6962233953a3207b48952934c9` (82KB, NEW)
- `src/lib/soc/shared/patterns-index.ts` — `3da6d22842e73377d80cbc5d173cb0511b38e142`
- `src/lib/soc/shared/siem.ts` — `79154c6866d2b28e7194a4bfcfe4122e3e288f05`
- `src/lib/soc/ai.ts` — `6e6cc721b2d1c46df279c39ca2dc0e992d495956` (Nemotron provider-honesty fix)
Tests (pin the 779-template census + honesty contract):
- `tests/l1l2-wave1.test.ts` — `c146cf03646567bbe97e63bc38ca66f98368a0e2`
- `tests/l1l2-wave2.test.ts` — `0bff810e1b6fc13c961a59f72bb655b15363f95b`
- `tests/l1l2-wave3.test.ts` — `5a1ac0792e6941a20dca38388426f8242460098a` (NEW)
- `tests/p0-verification-sweep.test.ts` — `d20980a3aad4cd31b6327b63afa15bf9c5f80b10`
- `tests/v120-resolver.test.ts` — `217aef0c5f5bf181aab9e7d13000840f61c085d9`
- `tests/v121-difficulty.test.ts` — `e068d2e19b37919428aa53ecb212257303401947`
- `tests/provider-honesty-v603.test.ts` — `aeced557218bca767a53c0556c4cbcb41ae8c9dc` (NEW)
Docs + tooling:
- `docs/implementation/RESUME-PUSH-v603-S9.md` — `b0b1f0792580441b54b1b7f7f78780d1738aa7af`
- `scripts/e1-commit-msg.txt` `5a3b571b9c16e5a73de23d46466f49d107708278`,
  `scripts/e1-repr-diff.py` `bb0dad84ffacb53aca180bb73b6e1dca281b8a5a`,
  `scripts/push-wave-e1-evidence.py` `a606c55f3daebbf38eef526aaf4b59f6c7d2b9fa`,
  `scripts/push-wave-s9-tooling.py` `b922a216c49d2d35f18442a48a6cd363da69ebaf`,
  `scripts/push-wave-t1-templates.py` `323919d2d718dc944cc7a955976a17cfaf1ef322`,
  `scripts/t1-commit-msg.txt` `03ecea11800a7282eac4edf6b8416dd5ed954d74`

## Known remote regressions to re-land (work was lost in a sandbox recycle)
- `src/lib/soc/pbq/serve.ts`: the remote c78f165 exam-bank change hard-caps
  serving at `Math.min(50, MCQ_SERVE, allowedMcq.size)` and forces even/odd
  mode splits on 110-question banks → 55-question papers, breaking 5 v213
  pins (pbq-engine-v213 + exam-certflow-v213: 60-question papers, ≤10
  repeat, cert 90-min window). The reconciliation designed in session 10
  (lost to the recycle): depth-aware `modeBankIndices(total, mode, minHalf)`
  — split engages per-catalogue only when one half holds the whole learner
  contract (MCQ half ≥ 110 = 60 serve + ≥50 unseen headroom; PBQ half
  ≥ 12 = two full serves), else serve the FULL bank in both modes; drop the
  hard 50; cap PBQ by `allowedPbq.size`; honest runner copy. Session 9's
  exam-mode-separation test rewrite pinned both regimes. REDO on the CURRENT
  remote serve.ts + the newer remote exam commits (4e1a840/9656c60/cb1aafb/
  aaf4518) and re-run the gates before pushing.
- `tests/exam-mode-separation.test.ts` + `src/components/soc/academy/
  exam-runner.tsx` copy line (~"50 scenario MCQs") go with that fix.

## The proven read-emission protocol (sessions 9-10)
1. `python3` chunk-dump each file with display-proof markers:
   `[`→`⟦`, `]`→`⟧`, lines joined by `␤` (U+2415) — the raw Bash/Read
   rendering EATS `[h` sequences and sometimes joins long lines; python
   repr / marked dumps are the only trusted intake.
2. Emit push_files with: every real backslash doubled, every `"` escaped,
   one line per line (never join), unicode raw.
3. `git fetch` + `git rev-parse origin/main:<path>` vs `git hash-object`
   — parity loop; `git diff origin/main -- <path>` + python byte-diff
   pinpoints drift for surgical re-push.
4. Never trust cross-turn rendering of backslash counts; only blob SHAs
   and python repr are truth.

## Remaining mandate backlog (after pushes land)
1. evidence.ts 2-byte convergence (above).
2. Waves 4+ toward 1000 distinct L1/L2 behaviour fingerprints (currently
   779 templates / 677 distinct — 323 slots left).
3. Deep Academy course/lesson update; guest/admin/limited-module retest.
4. Batch 13 hardening (authenticated screenshot matrix, perf, a11y).
5. Live Nemotron Ultra probe (needs production NVIDIA_API_KEY; the honest
   fallback + hermetic pins are already authored — see session-9 notes).
