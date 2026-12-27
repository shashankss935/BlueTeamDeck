# RESUME — v603 push, session 9 (2026-12-27, night)

## TL;DR for the next session
Session 9 landed three major work items locally (all committed on local `main`):
wave 3 of the 1000-distinct-types mandate, a Nemotron provider-honesty BUG FIX
(mandate §3, raw evidence captured), and the E1/T1/S9 byte-exact push packages
for the two remaining large-file pushes. The GitHub plugin channel was ABSENT
this session (tool not bound, no credentials — same state as sessions 5-6), so
everything ships via the push packages below the moment a channel returns.

## What session 9 did

### 1. State audit + merges
- Merged remote waves TL-a/b1/b2/b3 (Training Lab v603, 25-lesson path) + PR #1
  (Graphite&Paper v9) + PR #2 (v10 motion design) + `b025081` (test pin).
- Remaining drift vs origin/main: `evidence.ts` (3-line EMAIL_V79_KEYS
  registration, local canonical) + `templates.ts` (10-line escaping/whitespace,
  local canonical) — plus session-9's new commits below.

### 2. v603 wave 3 — 36 genuinely-new L1/L2 alert types (commit 28ea232)
- `src/lib/soc/shared/patterns-l1l2-wave3.ts`: 18 stories × (TP + benign twin)
  on 12 previously-unrepresented enterprise sensing surfaces: UC/CDR toll
  fraud, voicemail PIN brute, OT historian writes, OT gateway firmware, DAM
  bulk-PII SELECT, after-hours DDL, Vault read-flood, Vault policy laundering,
  backup immutability-off, unregistered-destination restore, internal-PKI
  rogue SAN, wildcard private-key export, print exfil, ITSM backdated change,
  SCIM deprovision lag, feature-flag MFA bypass, PAM break-glass, repo
  branch-protection drop.
- `siem.ts`: 18 new SOURCE_PRODUCT registrations (VoIP/PSTN … Audit Board).
- Census: **779 templates / 677 distinct behaviour fingerprints / 0
  near-duplicates** (was 743/641). Gap to 1000: 323 slots (waves 4+ next).
- Tests: census pins 743→779 (4 files), `tests/l1l2-wave3.test.ts` (8 pins:
  pairing, distinctness-36-new-slots, L1/L2-only, no-spoilers, registration,
  sources, severity-normalize invariant), `p0` pin 20→29 twins (the
  severity-normalize preload correctly re-stamps 9 new Critical-story twins),
  MITRE canon T1562.001→T1685 (v215 cleanup rule).
- Full suite: **2788 pass / 0 fail** (224 files).

### 3. Nemotron honesty BUG FIX (mandate §3) — raw evidence
Repro on the dev server (localhost:3100, admin fixture session minted into
sqlite): `ask-question` with NO NVIDIA key returned `provider:"nvidia"` while
the ladder counters showed `zai:1 ok:1, nvidia:0`. Root cause: with NVIDIA
unconfigured, `chatWithLadder('nvidia-only')` falls through to the ZAI leg,
but the voice return site (`ai.ts` ~543) hard-coded `provider:'nvidia'`.
- FIX: both voice + non-voice return sites now label with the ladder's OWN
  `first.provider` verdict. Post-fix repro: `provider:"zai"` ✓.
- `tests/provider-honesty-v603.test.ts`: 2 regression pins (unconfigured arm:
  a served answer can never carry a false nvidia label).
- Fleet-check (authenticated probe) shows the honest configured-vs-working
  state: `configured:false, reason:"NVIDIA_API_KEY (or nvapi- partner key) not
  set — fleet probe skipped"`, chains resolve Ultra-first, partners unset.
- NOTE for the owner: a LIVE Ultra-served proof requires the production
  NVIDIA_API_KEY (not present in this sandbox). The contract is pinned
  hermetically; run `/api/soc/admin/ai-fleet` signed-in-as-admin on the live
  deployment for the live probe.

### 4. Gates (local merged tree)
- `tsc --noEmit`: **0 errors** · full suite: **2788/0** · eslint: **0 errors**
- build: `next build` COMPILES successfully (`✓ Compiled successfully in ~27s`)
  but the in-build TypeScript checker is OOM-KILLED by the 4GB sandbox
  (BUILD worker SIGKILL at the `Running TypeScript` step, at every
  --max-old-space-size setting). The same typecheck passes standalone in 0
  errors, and `next build --experimental-build-mode=compile` exits 0.
  On GitHub CI (7GB runner) the full build is expected to pass; if the next
  session's sandbox has more RAM, re-run `npm run build` to confirm.
- spoiler + secret scans: unchanged surfaces (no new spoilers added; the
  wave-3 no-spoiler pin asserts rawLogs carry no verdict/disposition).

### 5. Push packages (dry-run CONTRACT OK, PAT-ready)
- `scripts/push-wave-e1-evidence.py` — evidence.ts byte-exact (canonical
  blob `538249adb3654372f101c8dd5044b8f1bc549cba`)
- `scripts/push-wave-t1-templates.py` — templates.ts byte-exact (canonical
  blob `dfea641f8b1faf3d2222fb834ee62f53ee830c49`)
- `scripts/push-wave-s9-tooling.py` — the 5 tooling files
- NEW this session (add to the S9 list or push as their own waves):
  `siem.ts`, `patterns-l1l2-wave3.ts`, `patterns-index.ts`,
  `tests/l1l2-wave3.test.ts`, `tests/l1l2-wave1.test.ts`,
  `tests/l1l2-wave2.test.ts`, `tests/v120-resolver.test.ts`,
  `tests/v121-difficulty.test.ts`, `tests/p0-verification-sweep.test.ts`,
  `src/lib/soc/ai.ts`, `tests/provider-honesty-v603.test.ts` —
  all committed on local main (tip at the time of writing); push with the same
  git-plumbing protocol or the plugin when it returns.

## Protocol reminders (proven sessions 7-9)
1. Re-fetch first. 2. Push one file per commit (or the 5-file S9 wave), byte
   content from the LOCAL canonical tree (git hash-object is the truth).
3. Verify parity with blob SHAs. 4. ci.yml stays LAST (plugin lacks workflows
   permission anyway). 5. The historic "ain]" trigger was a display artifact —
   `[main]` is real byte-level in all copies.

## Next steps (in order)
1. Push E1 + T1 + S9 + the session-9 waves above (channel or PAT).
2. Waves 4+ toward 1000 distinct types (323 slots left): candidate empty
   lanes include physical-CAD/visitor systems, elevator/BMS, fleet/telematics,
   medical-device, payment-terminal/HSM, mail-flow edge cases, more DAM/
   Vault stories, national-CERT feed stories.
3. Deep Academy course/lesson update (mandate item, not yet started).
4. Guest/admin/limited-module retest fixes + Batch 13 hardening
   (authenticated screenshot matrix, performance, accessibility).
5. Live Nemotron Ultra probe once production keys are reachable.
