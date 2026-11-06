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

It pushes generated alerts into the platform at `/api/soc/ingest`. On any shared
deployment, set the same shared secret in BOTH processes so anonymous callers
cannot inject fake alerts:

```bash
# platform (Next.js)
SOC_INGEST_TOKEN=some-long-random-value npm start

# engine (separate terminal)
SOC_INGEST_TOKEN=some-long-random-value bun run index.ts
```

Without the variable (local dev) the ingest endpoint stays open — zero-config.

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
