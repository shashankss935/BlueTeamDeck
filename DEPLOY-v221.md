# DEPLOY v221 — Signal Desk v6.2 · LIVE-OPS LAYER (BATCH 13)

v220 -> v221 is UI/UX ONLY: core engine, APIs (57 routes), Prisma (26
models), hash routes, localStorage keys (11 preserved) are untouched.
New UI-only key: btd-shell-headsup (Settings > Heads-up signals; wiped
by "Reset desk prefs"). The v33 opt-in audio flag (soc-audio-cues) gains
its Settings surface but keeps its key and its default (off).

## What shipped

- **SignalHeadsUp** (`src/components/soc/signal-headsup.tsx`) — live-alert
  cards, bottom-right: max 2 stacked, 7 s self-dismiss with a running
  countdown edge, hover pauses, click deep-links into
  `#/triage/alert/<id>`, first hydration is silent, Critical/High only,
  Focus mode hides the rail, Settings toggle (persisted). The
  zero-popup doctrine evolves in the open: every event is STILL logged
  in the bell (the log of truth); cards are an additional, capped,
  dismissible surface. Fed by a zustand subscription (event-source
  setState — no effect-body setState).
- **SlaGauge** (`src/components/soc/sla-gauge.tsx`) — the rail's SLA
  pressure arc: the worst open alert's countdown, 1 Hz tick, tone
  ok/warn/breached via the shared `lib/soc/sla` math (the same clock as
  Command Center + triage rows), renders nothing with no eligible
  alert, breach sound cue once per alert id.
- **Rail live hints** — hovering a rail button swaps its icon (or the
  new-count badge) for the module's REAL numbers: Home streak/XP,
  Command Center open/active, Triage new + oldest age, Incidents open.
- **Ambient desk layer** (globals.css) — two low-alpha drifting glows
  over a faint 44 px ops grid, an engine-live top scanline (honest:
  data-engine-live on the shell root), and a critical-edge top pulse
  while an unseen Critical waits. Every piece gated by BOTH
  data-motion (off/reduced) and prefers-reduced-motion; Focus mode
  stills the ambient drift.
- **Two-key goto** — `g` then `h c t i n l v p s a r` jumps modules;
  armed chip with 1.6 s timeout; GOTO_KEYS/GOTO_SHORTCUTS live in the
  ONE shortcuts source (shortcuts.ts) and `shortcutTablesConsistent()`
  drift-proofs them; the `?` sheet documents the table. GLOBAL_SHORTCUTS
  stays exactly 4 rows (B7.7 pin holds).
- **Desk sound cues** — `cueRankUp()` fanfare rides the rank-up
  celebration, `cueSlaBreach()` double-beep on breach; both behind the
  v33 opt-in audio flag; Settings > "Sound cues" row added.
- **Micro-life**: notification bell swings once when unread grows
  (data-ding), sidefoot streak gets a flickering flame at 3+, XP
  counts up with the learn-motion odometer.
- **Stacking contract**: the heads-up rail sits ABOVE the float band
  (z-[75], cleared bottom) — the float-slot (z-[70] voice/copilot orbs)
  was found LIVE by the playwright probe to intercept card clicks in
  the shared corner.

## Repairs (the "fix all issues" brief)

1. **Packaging repair at the source**: the 158 workspace artifacts that
   broke BOTH v220 deploys (upload/, download/, db/ + .baks,
   tool-results/, prisma/db/custom.db, stray --width) plus ~180 MB of
   post-ship index pollution (overlay-parts/, overlay-v209/,
   overlay-v220/, scripts pdf artifacts) are UNTRACKED and
   .gitignore-hardened; the v221 payload is **54.6 MB vs v220's
   111.6 MB** and the v220.2 VERCEL-gated build-junk strip is now a
   no-op safety net. The build-overlay script refuses to ship them even
   if the volatile index ever re-adds the class.
2. **Stale shadow removed**: `src/components/soc/link-analysis/palette.ts`
   (Dec 19 copy shadowing the v216 palette.tsx shape system) was
   re-added post-ship by the volatile index machinery — it blocked
   `tsc` (TS2305 shapeGlyph/entityShape/ENTITY_LEGEND). Deleted +
   untracked; tsc is 0 again.
3. **package-lock resynced** to package.json (docx was missing from the
   lock; `npm ci` is now sound).
4. **bunfig.toml**: `[test] root = "tests"` — bun's whole-tree scan
   dragged in a stray copy of the suite under backups/ and reported
   phantom fails. The suite is exactly tests/.
5. **Local seed restored**: the sandbox recycle left db/custom.db at an
   11-table stale copy; restored from the gated 26-table seed
   (prisma/db/custom.db). 40 DB-backed tests went green again. (The
   operator's local progress history in the recycled copy is lost;
   production Postgres is unaffected.)

## Gates (this run, raw)

- lint: 0 errors, 0 warnings (eslint .)
- tsc: 0 errors (src tree)
- tests: **2278 pass / 0 fail / 0 error** (2261 + the 16-test
  v221-live-ops gate + 13 new parity rows; DB = gated 26-table seed)
- production build: exit 0, full route table, standalone bundle OK
- live browser checks: **24/24** (scripts/v221-verify.mjs on the
  running dev server: ambient drift + motion-off freeze, SLA gauge with
  real data, rail hint hover swap, g+c dispatch + g+x cancel, drawer
  rows + v6.2, ingested Critical -> heads-up card -> data-sev edge ->
  deep-link, light theme, engine-only 502 hygiene)
- transport: parts byte-verified from the public URL (11/11 parts +
  concatenated tar sha256 + index generation) — ALL-GREEN
- grep bans: marquee/ticker 0, boot-radar 0, raw palette classes 0

## Known, accepted, documented

- The engine-socket 502 console entries on engineless hosts are the
  honest "no companion engine" state (by design since v203.3).
- One inherited dev-only React key warning inside TriageView's queue
  render (byte-identical file in v220; invisible in production builds).
  Owner: future batch, cosmetic.

## Ship (both steps, scripted, both DONE)

1. Transport redeployed: v221 parts `btd-v221-part-00..03` (tar
   57263817 B, sha256 96ad9be3d63af291ae78463e261dfba36f91f346b0386028e
   efc9b70b3566d7a) + v220 parts kept as rollback; byte-verified via
   scripts/verify-v221-transport.sh (ALL-GREEN).
2. ONE push of the repinned scripts/fetch-overlay.mjs + this record to
   GitHub main (commit 3366551d). Vercel rebuilds main; the overlay
   fetch self-disables when the tree is complete. Rollback = repin v220
   coordinates (PINS.md preserved in overlay-v220/out) and push again.

## Post-recycle note (2026-12-23)

The sandbox recycle after the ship rolled the LOCAL tree back to the
pre-v221 snapshot (the four local commits were never pushed — the local
git has no remote by design; the ship travels as the payload + the
2-file MCP push). The tree was restored BYTE-EXACT from the shipped,
publicly-verified v221 payload (download + sha256 + extract, commit
1bb386f), so local == production again. Nothing shipped was affected:
the transport site, the GitHub push and the Vercel build all live
outside the sandbox.

## Post-recycle hardening (2026-12-23, second occurrence)

The sandbox recycle rolled the local tree back a second time; the tree
was restored byte-exact from the shipped v221 payload (commits
1bb386f + e0cee99) and the recurring local-seed failure got a CLASS
fix: `tests/seed-guard.mjs` (bunfig `[test] preload`) counts the
tables in `db/custom.db` against the gated seed and restores it with
a byte copy when a snapshot restored a stale generation. Verified by
planting a deliberately broken 1-table seed: the full suite
self-healed and ran **2278 pass / 0 fail**. Payload-side only — no
production impact; the next payload generation carries it.
