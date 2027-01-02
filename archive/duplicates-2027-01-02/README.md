# Duplicates collected & merged — 2027-01-02

Owner direction: do not delete; collect and merge duplicates, archive
instead of deleting where possible. The files in this folder are preserved
copies of duplicate/dead files removed from their original locations on
branch `fix/cleanup-duplicates-quality`. Nothing here is imported, built,
linted, or type-checked (`archive/**` is excluded in tsconfig, ESLint and
Next output tracing). To restore any file, copy it back to its original
path shown below.

## Collected files (original path → canonical / merged into)

| Archived original path | Bytes | SHA-256 (16) | Canonical / merged into |
|---|---:|---|---|
| `public/logo.svg` | 3016 | 93c1a24b06aaaf15 | Identical to `public/blueteamdeck-logo.svg` (referenced favicon) |
| `public/range-mark.svg` | 3016 | 93c1a24b06aaaf15 | Identical to `public/blueteamdeck-logo.svg` |
| `public/trace-mark.svg` | 3016 | 93c1a24b06aaaf15 | Identical to `public/blueteamdeck-logo.svg` |
| `scripts/DEPLOY-v211-gitimport.md` | 2343 | 8b3a01ba7841f827 | Identical to root `DEPLOY-v211-gitimport.md` |
| `src/lib/soc/academy-lessons-v197/net-401.ts` | 687 | 0db6afb3681d7298 | Identical retired stub ×4; live v197 files are cloud/det/cti + index |
| `src/lib/soc/academy-lessons-v197/soc-101.ts` | 687 | 0db6afb3681d7298 | Identical retired stub ×4 |
| `src/lib/soc/academy-lessons-v197/soc-201.ts` | 687 | 0db6afb3681d7298 | Identical retired stub ×4 |
| `src/lib/soc/academy-lessons-v197/soc-301.ts` | 687 | 0db6afb3681d7298 | Identical retired stub ×4 |
| `src/lib/soc/academy-tracks.ts` | 95213 | 12b8f060994840a0 | Legacy 22-lesson ghost; live curriculum is `src/lib/soc/academy-curriculum.ts` (214 lessons). Probe/GDPR references repointed there / to glossary |
| `scripts/wire-v197-curricula.ts` | 3517 | 94472bbf9518be51 | Already-applied one-shot wiring script for the stubs above |
| `overlay-v222/out/PINS.md` | 543 | f360233a4fc6de89 | Dead overlay snapshot; canonical configs at repo root |
| `overlay-v222/out/.tmp-index` | 133795 | 9b70fdd9e750a10d | Dead overlay snapshot index; binary, preserved here as `.tmp-index.b64` (base64, decode to restore byte-exact) |

## Retained in place (not deleted, not moved)

- `v210-out/` (6 files) — retained snapshot; build excludes kept in
  tsconfig / ESLint / Next tracing.
- All 35 branches — preserved. Branch audit classified 22 safe-archive
  candidates, 4 superseded (owner-confirm), 9 do-not-touch (incl.
  `feat/all-modules-upgrade` PR #38 preserved). No branch was deleted;
  see the cleanup report for the exact list before any future archiving.

## Helper consolidation (merged, not duplicated)

- `mulberry32` → `src/lib/soc/shared/prng.ts`
- `tokenEq` → `src/lib/soc/token-eq.ts`
- `KC_PASS`/`REWIND_PASS` → `src/lib/soc/academy-quiz-types.ts`
- `SEV_ORDER` → `src/lib/soc/shared/severity.ts`
