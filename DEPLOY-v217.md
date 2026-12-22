# DEPLOY-v217 — BATCH 3: Home + Command Center

One gated workspace, one overlay generation (v217), one batched push.
Date: 2026-12-22. Base: v216 (BATCH 2 — Guide Mode foundation), GitHub
HEAD `48d7374543008c8c4461dc0f8106beba8935aae1`.

## What shipped

### Counts ONE source of truth
- `src/lib/soc/shared/floor-counts.ts`: `floorCounts()` — the single
  selector for open / critical-open / high-open / total. Home and the
  Command Center consume it; the duplicated inline formulas are gone
  from both views. The server's `computeMetrics().openAlerts` uses the
  same predicate, and the batch test proves the formulas agree on a
  synthetic floor (B3.1).

### Home — the "Do now" ranked next-action hierarchy
- `src/lib/soc/shared/next-actions.ts`: pure `rankNextActions()` —
  critical queue → SLA at-risk → active incidents → guided first
  triage (first visit outranks the daily) → daily scenario →
  calibration review (≥5 verdicts under 60%). Capped at three; the
  quiet floor gets an honest quiet answer (train), never a fabricated
  task; every `why` names the real count it is grounded in and none
  of the copy leaks a verdict.
- `home-view.tsx` renders the ranked panel (data-testid do-now-panel)
  fed by floorCounts + live SLA state + active incidents + the light
  `/api/soc/daily` probe (a failed probe suppresses the daily action —
  never recommend what cannot be verified).

### Daily Challenge start — silent failure repaired
- `dashboard-view.tsx` `startDaily()`: a non-OK POST now parses the
  server's error and surfaces the real cause via the notification
  bell (HTTP status + message); the network-error path lands in the
  bell too. The card subscribes through a stable selector
  (`useSoc((s) => s.pushNotif)`) — no per-tick re-renders. Same fix
  pattern as the v215 practice-start repair; both paths are now
  regression-pinned (B3.2), including the preserved Triage one.

### Command Center — the board-reading guide (B-spec)
- A mode-aware "Read the board" strip above the KPI row: the read
  order (KPI row → SLA watchlist → severity & source mix), the
  explicit SLA ≠ severity ≠ verdict distinction, and the seat/estate
  lane context (renders only when a lane is set). Solo mode hides it.
  Copy names only on-screen elements; the hint-leak test greps the
  guide segment for verdict assertions (B3.5).

### Non-regressed, verified intact
- Engine status chip's five honest states (v204) — untouched.
- Onboarding tour: dismissible, remembered (`soc-tour-done`), starts
  only after a 900 ms settle delay and renders nothing until then —
  never blocks first load; deep-link targets unchanged (B3.3).
- Quick-launch rail, XP panel, AI range instructor (offline-honest
  via the platform ai-kit), Intel Drop, sparklines, SLA queue,
  timeline, network mini-chart — all preserved.

## Gates (all green, raw)

- `bun run lint` — 0 errors
- `bunx tsc --noEmit` — 0 errors
- `env -u DATABASE_URL bun test` — **1922 pass / 0 fail / 0 error**
  (166 files; v216 baseline was 1893 / 165 — +29 batch3 tests,
  574,403 expect() calls)
- `tests/batch3-home-command.test.ts` — **29/29**: B3.1 floorCounts
  behavior + both views consume it + server-predicate agreement;
  B3.2 daily + practice bell repairs source-pinned; B3.3 tour
  contract; B3.4 ranking order/cap/orientation/calibration/quiet/
  no-early-verdict + failed-daily-probe suppression; B3.5 board guide
  mode-aware + no verdict assertions.
- `bun run build` — clean (standalone + postbuild OK).
- No new raw palette classes were introduced (semantic classes only;
  existing chart hex constants untouched per the batch rule).

## Overlay v217

- Parts `btd-v217-part-00..04` (16,777,216 × 4 + 7,464,620 B), tar
  sha256 `3f78de14ed149b9b4420ef60f4afc335be3fc72574bebef94a4ee780429a80e8`
  (74,573,484 B; full pins in `scripts/fetch-overlay.mjs`, shebang
  preserved). All five parts + the concatenated tar re-downloaded
  from the live public URL and byte-verified after upload.
- v216 stays on the transport as the rollback generation (v215
  dropped — two-generation policy; the transport site index lists
  v217 current / v216 rollback).
- Payload delta vs v216: exactly the batch (dashboard-view.tsx,
  home-view.tsx, floor-counts.ts, next-actions.ts,
  batch3-home-command.test.ts), the regenerated gitignored
  `prisma/generated/sqlite` client, `DEPLOY-v216.md` (now archived
  in the payload), and the fetch-overlay pin lag (tar carries the
  previous generation's pins by convention; the repo copy carries
  v217).
- Pre-flight: fresh `git clone` of main `48d7374` + this push's
  repo-tracked delta + the v217 overlay merge produces a tree
  byte-identical to the gated workspace (**1277 files compared, 0
  byte-diffs, 0 missing**).

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v217 pins (shebang preserved).
- `DEPLOY-v217.md` — this record.
- (Batch 3 touched no other repo-tracked files: the views, libs and
  tests travel via the overlay.)

## Verification checklist (post-deploy)

- Vercel auto-deploy READY; build log shows the `[fetch-overlay]`
  v217 fetch lines; zero new runtime errors, no P2021.
- Home: the Do-now panel renders ranked actions; quiet floor shows
  the honest train answer; first visit shows the guided-first-triage
  action first.
- Command Center: a failed daily start surfaces in the bell (e.g.
  stop the training service → click Run scenario → the bell carries
  the real cause).
- Board guide: visible in learn/guided, hidden in solo.
- Batch 1/2 features non-regressed: seat/estate lane, Case File tab,
  guide loop bar, hint pricing, debrief.
