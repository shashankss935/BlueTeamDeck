# CyberRange SOC — Analyst Training Platform

Full-stack SOC analyst training simulator: 10 operational modules (alert triage with
full investigation workflow, incidents, network monitor, threat intel, vulnerability
management, playbooks, SIEM terminal), a career Academy (L1/L2/L3 curriculum — 35 deep
lessons) and a 3-level certification exam program (Easy / Medium / Hard, 100 questions
each, answer key balanced across A–D).

## Run it locally (any laptop, ~5 minutes)

Requirements: [Node.js 18+](https://nodejs.org) (or Bun).

```bash
# 1. unzip this package, then inside the folder:
npm install

# 2. start it
npm run dev

# 3. open the app
#   http://localhost:3000
```

That's it. The SQLite database (`db/custom.db`) ships inside the package, so your
training progress, XP and certifications persist between runs.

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

## Get your own permanent public address (free)

The app is a standard Next.js project, so any Node host works.

**Vercel (easiest):**
1. Create a free account at vercel.com
2. Install the Vercel CLI: `npm i -g vercel`
3. Inside the project folder run: `vercel`
4. It prints a live URL like `https://cyberrange-soc.vercel.app`

Note: on serverless hosts the SQLite file does not persist across deployments —
fine for practice runs; keep `npm run dev` locally if you want durable progress.

**Railway / Render / a VPS:** `npm install && npm run build && npm start` (port 3000).

## Optional: the detection engine + ingest security

The alert-generation simulator is a separate mini-service:

```bash
cd mini-services/soc-engine && bun install && bun run index.ts   # port 3004
```

It pushes generated alerts into the platform at `/api/soc/ingest`.

**v60 security posture (changed):** since v60 the engine and the ingest route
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

# platform (Next.js) — terminal 1
npm run dev            # reads .env automatically

# engine — terminal 2
cd mini-services/soc-engine && bun install && bun run index.ts
# bun also auto-loads the project-root .env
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
`SOC_ALLOWED_ORIGINS`.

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
| Curriculum data (35 lessons) | `src/lib/soc/academy-curriculum-l1/l2/l3.ts` |
| Certification exams (3 × 100 Q) | `src/lib/soc/academy-exam-easy/medium/hard.ts` |
| Answer-key balancer | `src/lib/soc/exam-balance.ts` |
| Alert catalogue & engine | `src/lib/soc/` + `src/lib/soc/shared/` |
| API routes | `src/app/api/soc/` |
| Database (SQLite + Prisma) | `prisma/schema.prisma`, `db/custom.db` |

## Quality gates (all green at packaging time)

- `npm run lint` — 0 errors
- `npx tsc --noEmit` (src/) — 0 type errors
- Production build — passes
- `npx tsx scripts/audit-academy.ts` — 2,059 data-integrity checks pass
  (35 lessons, 3×100 questions, answer key ≤40% per letter, 74 glossary terms)
- E2E: full 100-question Easy exam driven in a real browser → 100/100, certified,
  persisted across reload
