# BlueTeamDeck UI/UX Upgrade v254 — Interaction & Scannability Wave

- Date: 2026-12-25
- Scope: the five upgrade pillars (visual system, micro-interactions, data
  tables, touch ergonomics, learning UX) audited against the shipped Signal
  Desk v6.1 design system, then advanced where real gaps existed.
- Rule of the wave: additive and token-driven. No component invents a color,
  no animation invents a duration, and nothing new moves for a
  motion-sensitive user that does not already move for everyone else.

## 0. Where the deck already stood (honest inventory)

The v227–v253 waves already ship a strong interaction base; this wave builds
on it rather than replacing it:

- **Visual system**: Signal Desk v6.1 — warm-paper light / stepped-ink dark
  (dark default), cobalt + signal-orange + mint semantic accents, severity
  ink language with glyph shapes (never color alone), 4px radii, hairline
  borders, `sd-*` role tokens enforced by `tests/theme-tokens.test.ts`.
- **Learning UX**: 5-stop onboarding tour, guide-mode loops + spotlight,
  walkthrough engine, investigation coach, proof-board evidence gate,
  scenario scorecards, hint reveals, SLA gauges, density control
  (`data-density`), text-size control.
- **Motion**: one house curve `cubic-bezier(.22,.9,.28,1)`, draw-once chart
  keyframes, queue stagger, press feedback, tree-wide
  `prefers-reduced-motion` + `data-motion` guards.
- **Mobile**: 56px thumb-arc tab bar with safe-area padding, grouped More
  bottom sheet, short tab labels.

## 1. UI/UX Upgrade Blueprint (what v254 changes)

### 1.1 A unified DataTable primitive (the pillar-3 gap, closed)

`src/components/soc/data-table.tsx` is now the one scannable-data surface
for every dense list. In one generic, typed component:

- sticky header, `tabular-nums` numerals, hairline row rails, hover rails
- built-in search that is **deferred** (`useDeferredValue`) so typing into a
  100-row table never blocks rapid input
- facet chips with **live counts** (AND across groups, OR within a group),
  plus a Reset control that clears search, facets and sort in one tap
- click-to-sort columns: three-state cycle (asc → desc → caller's base
  order), `aria-sort` on the header, glyph + color indicator
- **expandable inspection drawers**: deep detail without leaving the
  screen — a pure-CSS `grid-template-rows: 0fr → 1fr` accordion on the
  spring token, single-drawer model like a GitHub PR list
- keyboard rows (Tab focuses a row, Enter activates), honest focus rings
- designed states for everything: 6-row loading skeleton, EmptyState,
  polite live region announcing result counts

### 1.2 Flagship integration: the Vulnerability findings table

`vulns-view.tsx` FindingsTab was the densest hand-rolled table (nine
columns, VPR risk ladder). It now rides the DataTable:

- the old toolbar's five controls (search box, severity select, sort select,
  KEV toggle) collapsed into the table's own search + severity/KEV facet
  chips with counts — three semantic selects (status / exposure / owner)
  stay above
- every header is now sortable (severity sorts by rank, CVSS/EPSS/VPR
  numerically, SLA by due-in-days); default order stays the VPR risk ladder
- each row expands a 14-field inspection drawer: CVSS vector, CWE, EPSS +
  trend, exploit maturity, KEV-since, campaign, family, asset context
  (ip/os/kind/zone/tier/owner), first/last seen, SLA clock, VPR — detail
  that previously required opening the full evidence sheet
- row click (or Enter on a focused row) still opens the evidence sheet;
  overdue rows keep their tinted rail
- parity guards held: CVSS / KEV / asset / scan / risk-accept / finding
  vocabulary (`tests/v220-parity-gate.test.ts` M-12) and zero hardcoded
  hexes (`tests/theme-tokens.test.ts`)

### 1.3 Motion scale + spring curve (pillar 2, specified)

The one-curve doctrine is kept and now **written down as tokens** so new
surfaces stop inventing durations (see section 2). One spring-out curve is
added, reserved strictly for enter/expand moments.

### 1.4 Touch-first ergonomics (pillar 4, hardened)

- `.touch-target` floor: coarse pointers get a **44px minimum** on every
  control that opts in; fine pointers keep compact chrome (nothing
  inflates for mouse users)
- DataTable rows are padded to the 44px floor and compose with the
  shell's existing density control (`data-density=compact` trims the
  padding back to 36px rails)
- search input, facet chips, reset, drawer chevrons all opt in

### 1.5 Interaction utilities shipped for the next waves

- `.animate-panel-in` — spring entrance for drawers/panels
- `.row-enter` — live-data pulse for freshly applied queue rows
- `.live-pulse` — decorative heartbeat dot for stream/live badges
  (freezes under reduced motion via the existing tree-wide guard)

### 1.6 What v254 deliberately does NOT touch (and why)

- The alert triage 3-column workspace, dashboard Command Center and admin
  audit tables stay on their current markup this wave: they are pinned by
  interaction tests and deserve their own migration PRs on top of the
  DataTable primitive (the migration is now mechanical — define columns,
  facets and a drawer, swap the `<table>`)
- The timed-shift training window is plumbed server-side (presets, SLA
  ladder, summary) but has no mounted UI yet; a pause/resume transport
  belongs with that UI, not before it
- No new dependencies: zero KB added to the client bundle — the accordion,
  skeleton, facets and sort are CSS + React state

## 2. Design Tokens & Motion Specs (the contract)

### 2.1 Motion tokens (globals.css, light `:root`, inherited by dark)

| Token | Value | Used for |
| --- | --- | --- |
| `--sd-dur-fast` | 120ms | press feedback, chip toggles, sort glyph swap |
| `--sd-dur-base` | 200ms | row enter, search/filter reactions, badge tone changes |
| `--sd-dur-slow` | 320ms | drawers, panels, tab sweeps |
| `--sd-dur-deliberate` | 480ms | bento tiles, hero moments (reserved) |
| `--sd-ease` | `cubic-bezier(.22,.9,.28,1)` | the house curve — everything default |
| `--sd-ease-spring` | `cubic-bezier(.34,1.56,.64,1)` | enter/expand ONLY (drawers, panels) |

Motion rules:

1. One house curve for continuous feedback; the spring is reserved for
   moments where something arrives (enters, expands). Never for loops.
2. Loops (live-pulse, pill-breathe) are decorative only and must freeze
   under `prefers-reduced-motion` / `data-motion=off` — the tree-wide guard
   already enforces this for every keyframe, old and new.
3. Nothing longer than `--sd-dur-slow` may sit between a user input and
   its first painted feedback.
4. Draw-once animations (charts, sparklines) play once and stop; infinite
   motion is a badge, not a transition.

### 2.2 Surface + ink tokens (unchanged, restated as the spec)

| Role | Light | Dark |
| --- | --- | --- |
| canvas `--bg` | `#F6F1E7` warm paper | `#12110F` ground ink |
| card `--card` / `--surface` | `#FBF7EE` | `#1B1815` |
| raised / top | `#E9DFC9` / `#F1E9D8` | `#24201B` / `#2D2821` |
| hairline `--line` / `--border` | `#C4B797` | stepped-ink equivalents |
| ink / secondary | `#16130E` / `#4A4438` | `#F5EFE3` / `#C9C0AE` |
| cobalt (evidence, links) | `#0047AB` | `#9DB8FF` |
| signal orange (action, focus) | `#B93A08` | `#FF8A3D` |
| mint (verified only) | `#065F46` | `#5ED6A5` |
| severity | crit `#BE123C/#F43F5E`, high `#92400E/#F59E0B`, med cobalt, low `#475569/#A8B3C2` |

Geometry: 4px radii (`--radius: 0.25rem`), 1px hairlines, 2px structural
rules. Type: Inter + JetBrains Mono; mono eyebrows at `.14em` uppercase
tracking; **tabular numerals everywhere numbers live** (now enforced at the
DataTable root). Contrast: focus rings and severity text meet WCAG AA on
both canvases; the v170 link-contrast guard pins the graph palette.

### 2.3 Touch token

`.touch-target` = 44px minimum width and height under
`@media (pointer: coarse)` only. Desktop chrome stays compact by design.

## 3. DataTable contract (for the next table migrations)

```ts
<DataTable
  rows={T[]}                      // pre-filtered base rows
  columns={DtColumn<T>[]}         // key, header, align, th/td, sort?, render
  facets={DtFacet<T>[]}           // key, label, values, get -> string|null
  getRowId={(row) => string}
  search={{ placeholder, text }} // deferred built-in search
  baseSort={(a, b) => number}     // the caller's order when no sort active
  defaultSort={{ key, dir }}      // the order the table opens with
  expanded={(row) => ReactNode}   // omit = no expander column
  onRowClick={(row) => void}      // rows become focusable + Enter-able
  rowTone={(row) => string}       // semantic row tint (e.g. overdue)
  loading / emptyIcon / emptyTitle / emptyHint
  footer={(shown, total) => ...}
/>
```

Pure helpers exported for tests: `dtMatchText`, `dtFacetPass`, `dtCompare`
(null-sinking), `dtCycleSort` (three-state).

## 4. Accessibility notes

- headers carry `aria-sort`; expanders carry `aria-expanded`/`aria-controls`;
  facet chips carry `aria-pressed`; search carries an `aria-label`
- result counts announce via a polite live region; severity never relies on
  color alone (glyph language retained in chips and badges)
- keyboard: Tab walks rows, Enter activates, chevron toggles the drawer;
  focus is always visible (ring + rail tint)
- reduced-motion: the tree-wide guard collapses every new keyframe and the
  drawer accordion to final states

## 5. Recommended next waves (migration backlog)

1. Dashboard Command Center queue tables → DataTable + facet chips
2. Admin console user/audit tables → DataTable + expandable audit drawer
3. Incidents lifecycle table → DataTable + drawer with NIST 800-61 trail
4. Live-feed pause/step transport for the alert queue once the server
   seam (stream-batch coalescer) grows a pause contract
5. Timed-shift UI (presets are already server-plumbed) with a pause
   clock honoring SLA fairness
