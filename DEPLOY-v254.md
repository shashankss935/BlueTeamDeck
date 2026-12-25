# DEPLOY v254 — UI/UX INTERACTION WAVE: UNIFIED DATA-TABLE PRIMITIVE, MOTION TOKEN SCALE, 44PX TOUCH FLOOR

- Date: 2026-12-25 (Asia/Calcutta session; record dates follow the repo's UTC ship log)
- Status: **SHIPPING in the git push this record rides.** Builds directly
  on v253 (`aa140b7` — AI model fleet upgrade, verified 100% parity with
  remote main before this session started).
- Deployment deliberately NOT touched ("leave deployment from now"):
  production stays v223 `dpl_5qoDBGXc` (READY) until the owner ships from
  GitHub.

## What ships

1. **Unified DataTable primitive (`src/components/soc/data-table.tsx`)**
   — one generic, typed, zero-dependency surface for every dense list:
   sticky header + tabular numerals + hover rails; **deferred** built-in
   search (`useDeferredValue` — typing never blocks rapid input); facet
   chips with **live counts** (AND across groups, OR within a group) plus a
   one-tap Reset; **click-to-sort columns** (three-state cycle asc → desc →
   caller's base order, `aria-sort`, glyph+color indicator); **expandable
   inspection drawers** (pure-CSS `grid-template-rows` accordion on the
   spring token — no JS height math, works with reduced-motion collapse);
   keyboard rows (Tab focus, Enter activates); loading skeleton rows,
   EmptyState, and a polite live region announcing result counts.
   Pure helpers (`dtMatchText`, `dtFacetPass`, `dtCompare` null-sinking,
   `dtCycleSort`) exported for tests, packet-capture.tsx style.
2. **Flagship migration: the Vulnerability findings table
   (`src/components/soc/vulns-view.tsx` FindingsTab)** — the densest
   hand-rolled table now rides the primitive: severity + KEV facet chips
   with live counts replace the severity select + KEV toggle (the three
   semantic selects — status / exposure / owner — and CSV export stay);
   every column sorts (severity by rank, CVSS/EPSS/VPR numeric, SLA by
   due-in-days, default stays the VPR risk ladder); each row expands a
   14-field inspection drawer (CVSS vector, CWE, EPSS+trend, exploit
   maturity, KEV-since, campaign, family, asset ip/os/kind/zone/tier/owner,
   first/last seen, SLA clock, VPR); row click / Enter still opens the
   evidence sheet; overdue rows keep their tinted rail. Parity vocabulary
   (CVSS/KEV/asset/scan/risk-accept/finding, v220 gate M-12) and the
   hex-free doctrine (v105 theme-tokens) both held with zero allowlist
   edits.
3. **Motion token scale + interaction layer (`src/app/globals.css`)** —
   `--sd-dur-fast/base/slow/deliberate` (120/200/320/480ms), `--sd-ease`
   (the house curve, aliased), `--sd-ease-spring` (cubic-bezier with
   overshoot, **reserved for enter/expand only**); utilities
   `.animate-panel-in`, `.row-enter` (live-data pulse for fresh queue
   rows), `.live-pulse` (decorative heartbeat dot). All keyframes sit
   inside the pre-existing tree-wide reduced-motion / data-motion guards —
   no new guard was needed or claimed.
4. **Touch floor** — `.touch-target` (44px minimum) applies under
   `@media (pointer: coarse)` only, so desktop chrome stays compact;
   search input, facet chips, Reset and drawer chevrons opt in; DataTable
   rows pad to the floor and compose with the shell's existing
   `data-density=compact` setting.
5. **Design ledger (`docs/design/ui-ux-upgrade-v254.md`)** — the full
   blueprint (what changed, what already existed honestly, what was
   deliberately not touched), the token + motion spec tables, the DataTable
   contract, accessibility notes, and the migration backlog for the next
   waves (dashboard queues, admin audit, incidents, feed transport).
6. **Tests (`tests/v254-data-table.test.ts`, 13 new)** — pure-logic units
   (search semantics, facet AND/OR, null-sinking comparator, three-state
   cycle), token/utility presence guards, the integration scan, and the
   hex-free guard on the new primitive.

## Gates (on the exact ship tree)

- `eslint .` — **0 errors, 0 warnings**
- `tsc --noEmit` — **0 errors**
- `bun test` — **2431 pass / 0 fail** (188 files; +13 from
  tests/v254-data-table.test.ts; up from v253's 2418)
- `npm run build` (normalize-tree → ensure-seed → next build →
  postbuild-standalone) — **success**; production smoke on the standalone
  server: `/`, `/login`, `/signup`, `/api/v1/health` all **200**

## Honesty ledger

- The alert-triage queue, dashboard Command Center and admin tables are
  **not** migrated this wave — the primitive plus one flagship is the
  honest scope; the rest is a documented mechanical migration, not shipped
  work.
- The timed-shift training window still has no mounted UI (presets + SLA
  ladder live server-side); a pause/step transport belongs with that UI.
- No new dependencies; the accordion, skeleton, facets and sort are CSS +
  React state (no client-bundle weight beyond one component).
- Vercel deployment untouched; Canva design references remain Phase 2
  (no canva.link supplied for this wave).
- The GitHub PAT used for this push was pasted in chat by the owner —
  **revoke/rotate it after use** (recommended at every ship since v226).
