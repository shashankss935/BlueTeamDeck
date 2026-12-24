# DEPLOY v222 — UI/UX REFINEMENT (P0 + P1 batches) — Signal Desk v6.2 preserved

- Date: 2026-12-24 (Asia/Shanghai)
- Ship: v222 payload generation, ONE push to GitHub main (this commit), Vercel auto-deploy.
- Production domain: https://blueteamdeck.vercel.app (unchanged)
- Transport: https://btd-src-overlay-poth.zai-ai.site (v222 current, v221 rollback retained)

## What shipped (local WIP commits)

1. `7cd8743` — v222 P0 batch: P0-1 Sigma crash fix (gaps fallback + ModuleBoundary
   all views + draft persistence), P0-3 heads-up redesign (top-right dock,
   dismiss-only pointers, Learn default off, session suppression), P0-8
   zero-data honesty (Command/AAR/Career/Home), P0-4 canonical alertMetrics
   selector wired topbar/Home/Command/Triage, P0-2 first token repairs.
2. `d8c0e89` — P0-2 residual contrast: systemic scan 0 failing text nodes both
   themes (dark 0/2101, light 0/2101); token + component repairs; NEW
   on-accent tokens.
3. `0a5664a` — P0-5 Intel LIVE/SIM separation (simulated-estate chips, honest
   KPI subs), P0-6 INC-WORKED seed moved out of the try block, P0-7
   clipping/collision/tour audit v2 — 172 checks ALL CLEAN at 1440/1280/768/390
   both themes.
4. `dcc1234` — P1-1 guide slim strip (42px header row), P1-2 header declutter,
   P1-3 Triage evidence-first tabs, P1-4 control de-duplication, P1-5 unified
   AI drawer, P1-6 search depth (alerts + lessons-index route), P1-7 + P1-12
   responsive/a11y (86-check audit 0 findings, WCAG 2.2 2.5.8 tap targets).
5. `13e430d` — P1 deferrable batch (this ship's payload):
   - P1-10 chart palette sweep: 52 raw-hex replacements across
     dashboard/vulns/network/detections to sd-*/sev-* tokens; SEV_COLORS
     canonicalized; network zero-cliff fix (leading cold-start samples null);
     Command board-guide SLA explanation moved to tooltip; vulns 30-day trend
     verified full-width (path/wrapper 0.88); priority queue above the fold.
   - P1-9 queue-row badge de-noise: 3 scannable signals (severity glyph, R:
     risk, SLA clock); campaign/tier/status/repeat/level-fit → one muted
     middot metadata run, tooltips kept.
   - P1-8 destructive-action confirmation added to desk-prefs reset
     (3rd consequence-naming confirm in the app).
   - P1-11 partial: Mail SPF/DKIM/DMARC 3-pill strip + drill-down link; Home
     Continue-where-you-left-off (btd-last-view) + Do-now capped at 3; Cold
     Cases boilerplate subtitle killed (per-case fact line); Playbooks
     next-up step state.
   - Verified already-present (no change needed): Hunt UNTESTED/VALIDATED/
     BASELINED/GAP-FOUND states, Vulns CVSS/EPSS/KEV/VPR hover explanations,
     boot timeout + retry + honest disconnected card, Admin retry + error
     rows, IOA no-detections window explanation, Mail/Incidents/Playbooks
     no-selection states, Mail primary button already cobalt since v220.

## DEFERRED (recorded honestly, not silently skipped)

- P1-11 remaining module quick wins: Terminal (autocomplete/history/saved
  searches), Academy reading mode + course filters, Incidents graph
  labels/layout toggle/table alternative, Network time-range/filters +
  chart-to-table drill-down, IOA layout dead-area, Training Lab station
  de-emphasis, Career score explanations per metric, Interview timer/progress
  chips, AAR export tidy, Frameworks cross-links.
- P1-11 Cold-Cases host/retro-IOC/verdict telemetry on cards: requires a DTO
  extension (core data change); the drawer stays verdict-free by design
  (grading integrity) — UI-side equivalent shipped (fact line + tooltip).
- P1-13 glossary/MITRE lazy-load search indices (alerts + lessons search
  shipped in P1-6).
- P1-8 full per-state screenshot inventory (named cases verified by code
  inspection + DOM probes instead).

## Gates (this ship, raw)

- lint: 0 errors, 0 warnings (eslint .)
- tsc: 0 errors (src tree)
- tests: **2286 pass / 0 fail** (bun test, 176 files; seed restored from the
  gated 26-table seed after a sandbox recycle wiped db/)
- production build: exit 0, full route table, standalone bundle OK
- DOM probe: **26/26 PASS** (scripts/v222-dom-verify.mjs — changed modules
  live-verified in the browser, both themes; charts carry var() tokens, zero
  raw neon hexes in rendered SVG)
- screenshots: 30 shots (1440 + 390, dark + light) — download/v222-ship/shots/
- grep bans: live marquee 0 (one retirement comment), boot-radar 0
- theme-tokens allowlist lowered: dashboard 36→0, vulns 10→0, detections 6→0,
  network 17→10 (terminal console inks remain — dedicated terminal identity)
- payload hygiene: 1362 tracked files; **0** upload/download/db/tool-results/
  backups/transport-stage entries in the tar; tar 56893793 B (54.3 MB), parts
  4; round-trip sha verified pre-upload.
- function profile: unchanged route set (no new API routes; the
  P1-6 lessons-index route shipped in the prior commit `dcc1234` and the build
  output shows no per-route maxDuration fingerprints — the v220.1 strip holds;
  route count 50+ merged under the Fluid default, heaviest route identical to
  v221's profile ± 0.1 MB tree delta).

## Ship (both steps, scripted, both DONE)

1. Transport redeployed: v222 parts `btd-v222-part-00..03` (tar 56893793 B,
   sha256 3996e711f13eaa8bc7875c97bc634ee4a3fbfc673860318644d9d1ce0c3ddc27)
   + v221 parts retained as rollback; v220 parts dropped from the site this
   generation (ZCode 200 MB package limit; pins preserved in
   scripts/verify-v220-transport.sh + overlay-v220 PINS for byte-exact
   re-upload if ever needed). Byte-verified via
   scripts/verify-v222-transport.sh — **ALL-GREEN** (8/8 parts + concatenated
   tar + index generation).
2. ONE push of the repinned scripts/fetch-overlay.mjs + this record to
   GitHub main. Vercel rebuilds main; the overlay fetch self-disables when
   the tree is complete. Rollback = repin v221 coordinates (pins in
   scripts/verify-v221-transport.sh + overlay-v221/out/PINS.md) and push.

## Local tree == shipped tree

Working tree clean after commit `48a9cef`; the payload was built from the
committed tree (git-archive-faithful staging of all 1362 tracked files).
