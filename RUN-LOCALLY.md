# BlueTeamDeck SOC — Analyst Training Platform

Full-stack SOC analyst training simulator: 10 operational modules (alert triage with
full investigation workflow, incidents, network monitor, threat intel, vulnerability
management, playbooks, SIEM terminal), a career Academy (L1/L2/L3 curriculum — 35 deep
lessons) and a 3-level certification exam program (Easy / Medium / Hard, 100 questions
each, answer key balanced across A–D).

## Run it locally (any laptop, ~5 minutes)

Requirements: **Node.js 22.15+** (any current LTS) — or [Bun 1.x](https://bun.sh),
or just [Docker](https://docs.docker.com/get-docker/). One of the three is
enough; the stack auto-detects what is installed (Bun preferred, plain Node
as the fallback, Docker as the fully self-contained option).

```bash
# 1. unzip this package, then inside the folder:
npm install

# 2. start it (full stack: web + detection engine, both supervised)
npm run dev

# 3. open the app
#   http://localhost:3000
```

That's it. The SQLite database (`db/custom.db`) ships inside the package, so your
training progress, XP and certifications persist between runs.

> Windows note: `npm run dev` / `npm start` are bash stack scripts — run them
> from WSL, or use `npm run dev:web` (plain Next.js) + `npm run dev:engine`
> (supervised engine, runs anywhere Node runs), or the Docker path below.

## Enable the AI features + voice (interview, copilot, threat radar)

The app boots fine without AI — but the AI Copilot, the AI Threat Radar (live web
scan), interview grading, the interviewer's voice and speech-to-text all need an
AI provider key. On a freshly downloaded copy they are OFF, because the config
file that stores the key is deliberately excluded from the download (a key should
never travel inside a zip). You will see honest "not configured" messages until
you add one.

**Option A — config file (recommended):**

```bash
# 1. copy the template
cp .z-ai-config.example .z-ai-config

# 2. edit .z-ai-config — replace baseUrl and apiKey with your own values

# 3. restart the dev server
```

**Option B — environment variables (`.env.local`):**

```
ZAI_BASE_URL=https://your-endpoint.example.com/v1
ZAI_API_KEY=your-key
```

Env variables win over the file. Either way, restart `npm run dev` afterwards —
the config is read once at first use.

**About the voice interview specifically (two separate things):**

1. *The interviewer speaking (TTS)* and *your speech being transcribed (ASR)* are
   AI services — they need the key above. Without it the interview runs in
   subtitle/typing mode (by design, not a bug).
2. *The microphone itself* needs a **secure origin**: open the app at
   `http://localhost:3000` (or `127.0.0.1:3000`), or serve it over HTTPS. If you
   open it via a network IP like `http://192.168.x.x:3000`, Chrome blocks mic
   access entirely — use `localhost` or an HTTPS tunnel (e.g. `ngrok http 3000`).
   Also allow the microphone when the browser asks, and check the icon in the
   address bar if recording never starts.

## v203: which AI models serve you (+ the voice connection test)

Every AI call now names its model explicitly — no more silently riding the
provider's oldest default:

| Call | Model (v203) |
| --- | --- |
| Teaching / grading / mentor / briefings (`teach` tier) | **glm-5.3** — newest generation, probe-verified 2026-12-18 |
| Bulk / tagging (`fast` tier) | glm-4.5-air |
| Interviewer speech (TTS engine) | glm-4-voice |
| Speech-to-text (ASR engine) | glm-4-asr |

- **Pin or opt out:** set `SOC_AI_MODEL=glm-5.3` (or any id, or `none` to use
  the provider default everywhere) in `.env`.
- **Self-healing:** if the gateway ever hard-rejects an id, the next call
  silently steps down to the provider default — a feature never looks broken.
- **See it live:** the Interview Room shows a `voice check · <model>` chip on
  mount — one free read of `GET /api/soc/interview/voice-check` that reports
  AI configuration, the serving chat model, and the live speech quota state
  (Open-Skydive-style connection test).

**v203 local streaming captions (zero-quota speaking):** while you speak, the
room now streams live captions locally — your browser's built-in speech
recognition (Chrome/Edge/Safari, no download) or, if you self-host the Open
Skydive speech pack (a sherpa-onnx streaming zipformer; set
`NEXT_PUBLIC_SOC_LOCAL_ASR_MODEL_URL`, model + sha256 in
`src/lib/soc/voice-engine.ts`), a fully offline engine. The cloud transcript
remains the authoritative one; when the cloud speech quota is cooling down,
your local captions rescue the answer for review instead of losing it.

## Get your own permanent public address

The app is a standard Next.js (standalone output) project plus a small companion
process, so any Node host works. Two supported topologies:

**Full stack (web + live engine) — any Node host / VPS / container:**

```bash
npm install && npm run build && npm start   # port 3000 (set PORT to change)
```

`npm start` runs BOTH processes (web server + supervised detection engine) and
keeps them alive. Works with Bun or Node ≥ 22.15 — the scripts auto-detect what
is installed. `npm run start:web` runs the web server alone.

**Docker (self-contained, no host runtime needed):**

```bash
cp .env.example .env    # set SOC_INGEST_TOKEN + SOC_ENGINE_SECRET
docker compose up --build
```

**Platform-only (no companion engine) — any serverless host:** the app runs
fine without the engine; the live-feed badge shows offline and the UI falls
back to HTTP polling of `/api/soc/state`. Set `SOC_SERVERLESS_SQLITE=1` on
hosts with a read-only filesystem (the bundled SQLite seed is copied to the
temp dir per instance), and `SOC_ENGINE_DISABLED=1` so the socket proxy
short-circuits instead of timing out. To keep the live feed, host the engine
anywhere that allows a long-running process and point the platform at it with
`SOC_ENGINE_URL`.

Note: on serverless hosts the SQLite file does not persist between
deployments/instances — fine for practice runs; keep a local or Docker run if
you want durable progress.

## Optional: the detection engine + ingest security

The alert-generation simulator runs as a second process on port 3004. The
default stack (`npm run dev` / `npm start`) starts and supervises it for you —
to run it on its own:

```bash
npm run dev:engine     # supervised engine alone (port 3004)
```

It pushes generated alerts into the platform at `/api/soc/ingest`.

**v71 runtime note:** the engine is TypeScript run straight from source. The
supervisor auto-detects the runtime — Bun when installed, otherwise plain
Node ≥ 22.15 (native type stripping; a tiny resolve hook supplies the
extensionless imports Bun/bundlers normally resolve). Override with
`SOC_ENGINE_CMD` if you need a specific runtime.

**v60 security posture (unchanged):** the engine and the ingest route
**refuse open configurations**. The engine exits at boot without
`SOC_INGEST_TOKEN` + `SOC_ENGINE_SECRET`, and the ingest route answers
`503`/`401` unless the shared secret matches. For a local single-user dev box
you can opt out explicitly with `SOC_ALLOW_INSECURE_DEV=1` (a loud warning is
logged — never use it on anything shared). The recommended setup is one `.env`
file in the project root that BOTH processes read (see `.env.example`):

```bash
cp .env.example .env
# edit .env: set SOC_INGEST_TOKEN and SOC_ENGINE_SECRET
#   (openssl rand -hex 32 for each), optionally SOC_ADMIN_TOKEN /
#   SOC_INSTRUCTOR_TOKEN for elevated roles

# start the full stack — .env is picked up by BOTH processes
npm run dev            # or: npm run build && npm start (production)
```

Optional roles: browsers are anonymous analysts by default; posting the admin
token to `/api/soc/engine-ticket` upgrades a session to admin (global tier
control), the instructor token to instructor (per-session tier). The
`adversary:force-return` dev hook additionally requires `SOC_ALLOW_DEV_TOOLS=1`.

Other v60 engine variables (all optional, defaults in `.env.example`):
`SOC_ENGINE_INTENSITY` (boot tier), `SOC_DIFFICULTY` (training/standard/
realistic/interview — what the live feed reveals), `SOC_ACTIVITY_RHYTHM`
(on = business-day tempo + night-automation noise; off by default — flat
tempo, intervals as written), `SOC_SESSION_SEED` (fixed-seed replay),
`SOC_PLATFORM_URL`, `SOC_ENGINE_PORT`, `SOC_ENGINE_STATE_DIR`,
`SOC_ALLOWED_ORIGINS`, `SOC_ENGINE_BIND` (bind interface — `0.0.0.0` when the
engine runs in its own container/box).

**Docker (new):** `docker compose up --build` runs both services with the same
`.env`, SQLite in a named volume (`dbdata`), engine state in another
(`enginedata`), and the engine pointed at `http://platform:3000/api/soc/ingest`
by default.

### Alert volume — intensity tiers & the company-realistic queue model (v59)

The engine ships **five intensity tiers** and defaults to **Advance**. Since v59 the
generation model itself is company-realistic: the queue is **noise-dominated**
(most alerts are false positives and benign true positives — VPN/MFA quirks,
scheduled scans, patch storms, stale threat intel, bulk mail), attack singles and
multi-step campaigns hide inside it, **burst families** storm the queue (mass
phishing wave, patch-Tuesday storm, scanner sweep, commodity-malware cluster),
rules **refire as near-duplicates** on the same entity, and the tempo follows a
**business-day rhythm** (office hours peak, nights run automation noise,
weekends quiet). The sidebar's Detection Engine box shows the live queue mix
(`noise/attack/campaign`). Switch tiers in the sidebar or ⌘K; the choice is
**persisted** to `mini-services/soc-engine/intensity.json` and survives restarts.

| Tier | Base interval | Noise share (singles) | Campaign / burst chance | Character |
| --- | --- | --- | --- | --- |
| Calm | 14–26 s | 70% | 4.5% / 3% | quiet shift — mostly automation noise |
| Normal | 7–14 s | 64% | 6% / 5% | standard noise-heavy queue |
| Busy | 3.5–7 s | 56% | 7.5% / 6% | high volume — triage ruthlessly |
| **Advance (default)** | 2.6–5.2 s | 52% | 4.5% / 3.5% | advanced adversaries hiding in the noise |
| Storm | 1.6–3.6 s | 40% | 5% / 5% | incident-day flood — attacks pile on |

To pin a tier regardless of the persisted choice (e.g. a demo laptop):

```bash
SOC_ENGINE_INTENSITY=busy bun run index.ts
```

## What's inside

| Area | Where |
|---|---|
| App entry | `src/app/page.tsx` |
| SOC modules (UI) | `src/components/soc/` |
| Curriculum data (175 lessons · 92 modules) | `src/lib/soc/academy-curriculum-*.ts` |
| Certification exams (7 exams · 780 Q) | `src/lib/soc/academy-exam-{easy,medium,hard,wire,cloud,det,cti}.ts` |
| Answer-key balancer | `src/lib/soc/exam-balance.ts` |
| Alert catalogue & engine | `src/lib/soc/` + `src/lib/soc/shared/` |
| API routes | `src/app/api/soc/` |
| Database (SQLite + Prisma) | `prisma/schema.prisma`, `db/custom.db` |

## Quality gates (all green at packaging time)

- `npm run lint` — 0 errors
- `npx tsc --noEmit` (src/) — 0 type errors
- Production build — passes
- `npx tsx scripts/audit-academy.ts` — 2,059 data-integrity checks pass
  (175 lessons, 7 exams · 780 questions, answer key ≤40% per letter, 305 glossary terms)
- E2E: full 100-question Easy exam driven in a real browser → 100/100, certified,
  persisted across reload
