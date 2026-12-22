# DEPLOY-v218 — BATCH 4: Incidents + Cold Cases + Link Analysis

One gated workspace, one overlay generation (v218), one batched push.
Date: 2026-12-22. Base: v217 (BATCH 3 — Home + Command Center), GitHub
HEAD `944d8c60ffa681c37d7dd23c9a85bfab21eacabf`.

## What shipped

### The demonstrable floor — a worked incident
- `src/lib/soc/shared/case-seeds.ts`: `workedIncidentSeed()` — ONE
  fully-worked incident (id `INC-WORKED`, system-authored, Closed with
  closedAt, EVERY NIST phase step done, a six-entry timeline that reads
  detection → triage → containment → recovery → lessons, written
  lessons + handoff note, tierBand L2 + mnc estate). The store seeds it
  idempotently after persistence load (`i.id === WORKED_INCIDENT_ID`
  guard), so the lifecycle, the phase stepper, the timeline, the
  lessons and the export are demonstrable in Review from the first
  session on.
- `Incident` gains optional `tierBand` + `estate` fields (additive;
  snapshot hydration merges cleanly).

### The mixed-verdict cold case drawer
- Sealing rules (`sealCandidates`) now accept ANY ground truth — the
  drawer is mixed-verdict by design: TP, BTP and FP cases all haunt a
  real SOC, and presence NEVER implies a verdict. Classified and
  keyless alerts still never seal; the cap, the one-per-template rule
  and the severity/age ranking are unchanged (regression-pinned).
- `seedColdCases()`: when the drawer has never held a case, six
  exemplars seed it (2 TP / 2 BTP / 2 FP — the honest distribution
  table comes from the templates' own ground truths). Snapshots are
  REAL `buildAlert()` output from six real templates (c2-beacon, bec,
  pentest, authorized-scan, batch-logins, backup-exfil-lookalike) with
  tierBand + estate pinned, so reopening + grading work exactly like a
  live seal. Idempotent by count; a live-sealed case disables it.
- The public `reason` lines are verdict-FREE copy — the learner
  inherits an UNFINISHED alert, not a verdict (test-pinned).
- `ColdCaseDTO` gains `tierBand` + `estate` — extracted from the
  server-side snapshot, verdict-free by construction; the grading
  truth never crosses the API. The view renders seat/estate chips.
- Honest copy throughout coldcase-view: "Presence here never implies a
  verdict", the old TP-only empty-state and "real attack" framing are
  gone.

### The positional-selection bug
- `createManualIncident` + `createCampaignIncident` return
  `incidentId`; `ActionResponse` carries it; the view selects BY ID.
  The old `incidents[0]` positional assumption — which silently
  selected the wrong case whenever list order shifted (snapshot
  merge, second incident, sort change) — is dead and source-pinned.

### Link analysis — one visual grammar
- `palette.tsx`: `ENTITY_SHAPE` + `entityShape()` + `shapeGlyph()` —
  every one of the twelve entity types is now distinct THREE ways:
  shape (square/circle/triangle/diamond/hex/ring — six glyphs),
  colour (the existing palette) and label. The canvas renders the
  glyph tables; the new collapsible `GraphLegend` (mounted bottom-left
  in the workbench, `data-graph-legend`) renders from the SAME tables,
  so legend, rail and canvas can never drift apart.
- The legend carries the evidence-vs-coincidence pivoting rule: "a
  shared sighting is weak until two independent records agree."
- `theme-tokens` hex allowlist updated for the palette.ts→tsx rename
  (graph DATA palette, exempt by design).

## Gates (all green, raw)

- `bun run lint` — 0 errors
- `bunx tsc --noEmit` — 0 errors
- `env -u DATABASE_URL bun test` — **1946 pass / 0 fail / 0 error**
  (167 files; v217 baseline was 1922 / 166 — +24 batch4 tests, the v30
  seal-rule pin updated to mixed verdicts; 574,518 expect() calls)
- `tests/batch4-cases.test.ts` — **24/24**: B4.1 worked incident
  (fixed id, every step done, readable timeline, lane tags, store
  seeding source-pinned); B4.2 six seeds + 2/2/2 verdict distribution +
  determinism + verdict-free copy + mixed sealing rules + count-guard
  + DTO lane-chip extraction; B4.3 honest copy pins; B4.4 selection
  by id; B4.5 shape+colour+label grammar + legend + evidence rule;
  B4.6 seal-ranking regression.
- `bun run build` — clean (standalone + postbuild OK).

## Overlay v218

- Parts `btd-v218-part-00..04` (16,777,216 × 4 + 7,471,029 B), tar
  sha256 `e4ba2c0bc3676054a120c382fd58430ac1363cc47be3aa01aaf4df216e1afc85`
  (74,579,893 B; full pins in `scripts/fetch-overlay.mjs`, shebang
  preserved). All five parts + the concatenated tar re-downloaded
  from the live public URL and byte-verified after upload.
- v217 stays on the transport as the rollback generation (v216
  dropped — two-generation policy; the index lists v218 current /
  v217 rollback; the v217 rollback part-00 re-verified 200 live).
- Payload delta vs v217: exactly the batch (case-seeds.ts,
  coldcase.ts, coldcase-view.tsx, incidents-view.tsx, store.ts,
  soc-client.ts, graph-canvas.tsx, link index + palette.tsx rename,
  batch4-cases.test.ts, theme-tokens + v30 test updates),
  `DEPLOY-v217.md` (now archived in the payload), and the fetch-overlay
  pin lag (tar carries v217 pins by convention; the repo copy carries
  v218).
- Pre-flight: fresh `git clone` of main `944d8c6` + this push's
  repo-tracked delta (fetch-overlay pins, the updated v30 seal test,
  DEPLOY-v218.md) + the v218 overlay merge produces a tree
  byte-identical to the gated workspace (**1280 files compared, 0
  byte-diffs, 0 missing**). The pre-flight also caught and killed a
  real pin-transcription error (part-02) before it ever reached the
  repo — pins are now rewritten mechanically from the computed
  hashes, never retyped.

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v218 pins (shebang preserved).
- `tests/v30-features.test.ts` — the mixed-verdict seal-rule update
  (repo-tracked, so the checkout must win over the overlay).
- `DEPLOY-v218.md` — this record.

## Verification checklist (post-deploy)

- Vercel auto-deploy READY; build log shows the `[fetch-overlay]`
  v218 fetch lines; zero new runtime errors, no P2021.
- Incidents: the worked exemplar renders first-session (closed, all
  phases done); creating an incident selects the NEW one even when
  the list reorders.
- Cold Cases: the drawer shows six seeded cases with tier/estate
  chips on first visit; the copy never implies a verdict; reopen
  classifies against the snapshot's real ground truth.
- Link Analysis: nodes render per-type shapes; the legend lists all
  twelve types with the same glyphs; the evidence-vs-coincidence rule
  is visible.
- Batches 1-3 non-regressed: seats/estates, packets, guide loop,
  do-now panel, bell repairs.
