# BlueTeamDeck — Blue-Team SOC Analyst Training Platform

> The product name **BlueTeamDeck** is used everywhere the user can see it:
> the browser tab, the app shell, exports, transcripts, and the AI prompts.

Full-stack blue-team / SOC analyst training simulator: a realistic alert queue
driven by a live detection engine, a 19-module analyst workspace (triage,
incidents, network monitoring, threat intel, vulnerability management,
playbooks, SIEM terminal, threat hunting, Sigma engineering), a career Academy
with L1/L2/L3 curricula and certification exams, a voice-enabled AI interview
room, cold cases, link analysis, guided-mode mentoring, and a full
after-action-review loop.

The stack is **environment-agnostic**: run it with plain Node, with Bun, or
fully self-contained under Docker — no vendor-specific deployment features.

## Run it locally (~5 minutes)

Requirements: **Node.js 22.15+** (any current LTS), or [Bun 1.x](https://bun.sh),
or just [Docker](https://docs.docker.com/get-docker/). One of the three is
enough; the scripts auto-detect what is installed.

```bash
# 1. clone / unzip, then inside the folder:
npm install

# 2. start the full stack (web + supervised detection engine)
npm run dev

# 3. open the app
#   http://localhost:3000
```

Production: `npm run build && npm start` (runs both processes and keeps them
alive). Docker (self-contained, SQLite + engine state in named volumes):

```bash
cp .env.example .env    # set SOC_INGEST_TOKEN + SOC_ENGINE_SECRET
docker compose up --build
```

The SQLite database (`db/custom.db`) is created automatically on the first
build/run (`scripts/ensure-seed.mjs` provisions the full schema + seed), so
training progress, XP and certifications persist between runs — no binary
database file is needed from the repo.

## Enable the AI features + voice (interview, copilot, threat radar)

The app boots fine without AI; the AI Copilot, AI Threat Radar, interview
grading and the voice pipeline need a provider key. Copy
`.z-ai-config.example` to `.z-ai-config` and fill in `baseUrl` + `apiKey`
(or set `ZAI_BASE_URL` / `ZAI_API_KEY`), then restart. See `RUN-LOCALLY.md`
for details, including the browser requirements for the interview microphone.

**On Vercel / serverless deploys** the config file is not shipped, so add
`ZAI_BASE_URL` and `ZAI_API_KEY` as project Environment Variables in the
Vercel dashboard (Storage → Env Vars) and redeploy. Until they are set the
voice routes answer `503 code: "not-configured"` and the UI falls back to
subtitles — a handled state, not a bug.

## What's inside

| Area | Where |
|---|---|
| App entry | `src/app/page.tsx` |
| SOC modules (UI) | `src/components/soc/` |
| Alert catalogue, engine types, shared models | `src/lib/soc/` + `src/lib/soc/shared/` |
| Academy curriculum + exams + mentor | `src/lib/soc/academy*` |
| Interview / voice pipeline | `src/lib/soc/interview*`, `src/lib/soc/voice/` |
| API routes | `src/app/api/soc/` |
| Detection engine (separate process, port 3004) | `mini-services/soc-engine/` |
| Database (SQLite + Prisma) | `prisma/schema.prisma`, `db/custom.db` |
| Tests (unit + regression) | `tests/` |
| Dev/ops scripts | `scripts/`, `.zscripts/` |
| Deep documentation | `docs/` (HANDOVER, ARCHITECTURE, FEATURE_STATUS, ROADMAP, API_AND_DATA_MODELS, TESTING_AND_SECURITY, TRAINING_ENGINE, AI_CODING_GUIDE) |

## The detection engine

The alert-generation simulator runs as a supervised second process on port
3004 and pushes generated alerts into the platform at `/api/soc/ingest`. Since
v59 the queue model is company-realistic: noise-dominated (most alerts are
false positives and benign true positives), burst families (phishing wave,
patch storm, scanner sweep), rules that refire as near-duplicates, and five
intensity tiers (Calm → Normal → Busy → Advance (default) → Storm).

Security posture: the engine and the ingest route refuse open configurations —
`SOC_INGEST_TOKEN` + `SOC_ENGINE_SECRET` are required (see `.env.example`);
optional admin/instructor tokens enable elevated roles.

## Quality gates (green at packaging time)

- `npm run lint` — 0 errors; `npx tsc --noEmit` — 0 type errors
- Production build passes; `bun test` suites green
- Academy data integrity audits (`scripts/audit-academy.ts` and friends)
- E2E smoke: `npm run e2e`

## Repository sync note

This repository is continuously synced from the development workspace by
`scripts/btd-git-sync.py` (+ `scripts/btd-git-sync-RUNBOOK.md`), which pushes
source code, docs and text assets through the GitHub API. Large binary
artifacts (course PDFs in `public/courses/`, screenshots, the SQLite database,
workspace archives) are not part of that text channel — see
`download/SYNC-LOG.md` for sync status.
