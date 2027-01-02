# BlueTeamDeck Architecture & Verification Status

Concise operational snapshot — key **names only** (never secret values), raw counts from the live codebase.

## Exam Bank Separation & Exact Thresholds
- Source of truth: `src/lib/soc/pbq/serve.ts`
  - `MCQ_MODE_SPLIT_MIN = 110` per mode half (`>= 220` MCQs per exam for disjoint even/odd `practice` vs `cert` pools with `modeSeparation().mcq === true`).
  - `PBQ_MODE_SPLIT_MIN = 12` per mode half (`>= 24` PBQs per exam for disjoint `practice` vs `cert` PBQ pools with `modeSeparation().pbq === true`).
- Current unique MCQ counts (`780` total, `0` duplicates, `passPct = 0.7` base paper):
  - `easy` (`SOC-101`): `110`
  - `medium` (`SOC-201`): `115`
  - `hard` (`SOC-301`): `115`
  - `wire` (`NET-401`): `110`
  - `cloud` (`CLOUD-401`): `110`
  - `det` (`DET-401`): `110`
  - `cti` (`CTI-401`): `110`
- Because `Math.floor(115 / 2) = 57 < 110`, both modes currently serve the full bank with per-attempt shuffling, and the UI discloses this honestly.
- Specialist level variants (`wire@L1` … `cti@L3`, 36–115 questions) remain shared-pool **level checks** even at current core depth: passing one records a level-check completion only — it issues no certificate and does not satisfy course completion. Certificates come only from the 7 core (bare-id) exams.
- **Options to enable `modeSeparation().mcq === true`:**
  1. Lower `MCQ_MODE_SPLIT_MIN` from `110` to `60` (matches the `60`-question served paper contract) and add `+10` MCQs to `easy/wire/cloud/det/cti` and `+5` MCQs to `medium/hard` (`840` total), updating the `780`-count test pins.
  2. Keep `MCQ_MODE_SPLIT_MIN = 110` and author `+105` to `+110` new MCQs per exam (`1,540+` total) plus double PBQ banks to `24` per exam.

## Bundle & Performance State
- `src/lib/soc/academy-track-meta.ts` decouples non-Academy views (`career-view`, `cert-drills`, `terminal-view`, `voice-hub`) from the `3.0 MB` enriched `academy-curriculum` chunk (`e160313cdfe8c233.js`), which is now loaded dynamically only when opening Academy, invoking a VoiceHub lecture/lesson command, or running the `academy` terminal command.
- `ModuleBoundary` (`src/components/soc/module-boundary.tsx`), `src/app/error.tsx`, and `src/app/global-error.tsx` detect `ChunkLoadError` / Turbopack dynamic chunk failures, perform a loop-guarded reload (`sessionStorage` key `btd-chunk-reload-ts`, `30s` cooldown preserving `#/<module>`), and render accessible `text-sd-on-cobalt` button contrast.
- All 27 former bare `useSoc()` subscriptions in `src/components/soc/` now use `useShallow` / single-slice selectors.
- `probeEngineUnavailable()` checks `/api/health` (`HTTP 200`, cached `60s`) before `/engine/` to avoid spurious `503` console errors on serverless hosts.

## AI Routes, Budget & Env Matrix (Names Only)
- Daily AI budget (`AiUsageDay` via `checkAndConsumeAiBudget`) is enforced across:
  - `/api/soc/ai` (checks `NVIDIA_API_KEY`, `ZAI_API_KEY`, `GLM_API_KEY`, `KIMI_API_KEY`, `MINIMAX_API_KEY`)
  - `/api/soc/ai-assist`, `/api/soc/reason`, `/api/soc/vision`
  - `/api/soc/interview` (via `aiChatDetailed` with actor identity)
  - `/api/soc/interview/room` (answer grading + `readResume` AI re-read with actor identity)
  - `/api/soc/interview/transcribe` (ASR)
  - `/api/soc/interview/voice`, `/api/soc/tutor/ask` (ASR), `/api/soc/tutor/voice`
- Recommended production env vars (names only): `DATABASE_URL`, `SOC_SESSION_SALT`, `ADMIN_EMAIL`, and any active AI provider keys (`NVIDIA_API_KEY`, `GLM_API_KEY`, `KIMI_API_KEY`, `MINIMAX_API_KEY`, `ZAI_API_KEY`).

## CI Verification
- `.github/workflows/ci.yml`:
  - `verify`: `ensure-seed`, PostgreSQL `prisma validate`, `tsc --noEmit`, `eslint`, full `bun test`, `npm run build`, secret scan, spoiler & client-NVIDIA scan.
  - `postgres-migrations`: ephemeral `postgres:16-alpine` service running `prisma migrate deploy`, `prisma migrate status`, and verifying core public tables (`User`, `TrainingAttempt`, `AiUsageDay`, `ExamAttempt`, `InterviewRun`, `_prisma_migrations`).
