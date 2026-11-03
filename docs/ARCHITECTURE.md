# ARCHITECTURE.md — System Architecture & Data Flow

> Verified against the working tree at git `d9535e1` (2026-11-04). All file references are real paths.

## 1. Technology stack (from `package.json` + configs, version-pinned facts)

| Layer | Technology | Evidence / notes |
|---|---|---|
| Framework | **Next.js `^16.1.1`** (App Router), `output: "standalone"` | `package.json`, `next.config.ts` |
| Rendering | One client-side SPA-style page: `src/app/page.tsx` renders `<SocApp/>` (`'use client'`); API routes are the "backend" | `src/app/page.tsx`, `src/components/soc/soc-app.tsx:1` |
| React / TS | `react`/`react-dom` `^19`, `typescript ^5` (`strict: true` but `noImplicitAny: false`) | `package.json`, `tsconfig.json` |
| State | **zustand ^5** client store; **globalThis singletons** on the server | `src/store/soc-client.ts`, `src/lib/soc/store.ts:204-232`, `src/lib/soc/training/engine.ts:165-169` |
| Styling | **Tailwind CSS v4** (`@import "tailwindcss"` + `@theme` token remaps), `tw-animate-css`, custom CSS kit | `src/app/globals.css` |
| UI kit | shadcn/radix wrappers in `src/components/ui/*` (only a subset actually used: button, tabs, progress, badge, tooltip…); `lucide-react` icons; `recharts` charts | `components.json`, imports in `src/components/soc/*` |
| DB / ORM | **Prisma 6.11 + SQLite** (`db/custom.db`, `DATABASE_URL=file:...`) | `prisma/schema.prisma`, `src/lib/db.ts` |
| Realtime | **Socket.IO 4.8** — server in engine (bun), `socket.io-client` in browser | `mini-services/soc-engine/package.json`, `src/store/soc-client.ts:256-264` |
| Detection engine | **Bun** microservice (`bun --hot index.ts`), port **3004**, no DB | `mini-services/soc-engine/` |
| AI | **`z-ai-web-dev-sdk ^0.0.18`** (only import: `src/app/api/soc/ai-assist/route.ts:2`) | no env vars required by app code |
| Auth | **None.** `next-auth ^4.24.11` is installed but **never imported** (grep-verified); no `middleware.ts`; no session models | — |
| Validation | **None.** `zod` installed but never imported; hand-rolled checks only | per-route checks, e.g. `api/soc/ingest/route.ts:11-13` |
| Tests | **`bun test`** over `tests/*.test.ts` (no test runner in package.json — bun is implicit) | `tests/training.test.ts`, `tests/vuln-mgmt.test.ts` |
| Lint/type | eslint 9 (`eslint.config.mjs`, next preset, ~30 rules relaxed); `tsc --noEmit` run manually; **`typescript.ignoreBuildErrors: true`** in prod builds | `next.config.ts:2` |
| Proxy/host | Caddyfile `:81 → :3000`; dev `next dev -p 3000`; prod `bun .next/standalone/server.js` | `Caddyfile`, `package.json` scripts |

**Unused / duplicated / risky dependencies** (installed, zero SOC imports — grep-verified): `@dnd-kit/*`, `@tanstack/react-query`, `@tanstack/react-table`, `@mdxeditor/editor`, `docx`, `framer-motion`, `next-auth`, `next-intl`, `react-hook-form`, `@hookform/resolvers`, `react-markdown`, `react-syntax-highlighter`, `embla-carousel-react`, `react-day-picker`, `input-otp`, `vaul`, `cmdk`, `date-fns`, `uuid` (code uses its own `hex()` id helpers), `sharp`. Removing them is optional cleanup; they inflate install time only, not the bundle (tree-shaken).

## 2. Process topology

Two processes, one browser:

```
┌──────────────────────────── Browser ────────────────────────────┐
│  <SocApp/>  (src/components/soc/soc-app.tsx)                    │
│  zustand store (src/store/soc-client.ts)                         │
└─────┬──────────────────────────────┬─────────────────────────────┘
      │ HTTP (fetch)                 │ Socket.IO (polling transport)
      │ /api/soc/*                   │ path /engine/  ← trailing slash matters
      ▼                              ▼
┌─────────────────────────────┐   ┌──────────────────────────────┐
│ Next.js server (:3000)      │   │ /engine/[[...path]]/route.ts │
│  • 14 API route handlers    │   │  streaming proxy (duplex:'half')│
│  • store.ts singleton state │   └──────────────┬───────────────┘
│  • Prisma → SQLite          │                  │
└─────▲───────────────────────┘                  ▼
      │ HTTP POST /api/soc/ingest   ┌──────────────────────────────┐
      │ (engine → platform)         │ soc-engine (Bun, :3004)      │
      └─────────────────────────────┤  socket.io (origin:'*')      │
                                    │  in-memory only              │
                                    └──────────────────────────────┘
```

- **Next.js** owns: truth for alerts/incidents/progress (memory + SQLite), all grading, all persistence.
- **soc-engine** owns: alert *generation* (templates imported? No — **engine has its own inline CHAINS + weightedTemplate copy**, see §5), telemetry random-walk, fake SIEM log lines, intensity. It is stateless across restarts by design.
- The engine is **single-instance** (fixed port, fixed upstream `localhost:3000`, memory adapter, no redis). Two Next instances would also be unsafe (in-memory alert maps, singleton profile upserts).

## 3. End-to-end data flows

### 3.1 Boot
1. `SocApp` mounts → `useSoc().init()` (`src/store/soc-client.ts`) → `GET /api/soc/state`.
2. `state/route.ts` → `store.getFullState()` (`store.ts:1677-1703`): first call runs `loadPersisted()` (6 Prisma models in parallel, `store.ts:240-247`), then returns newest 100 alerts (`evidence` stripped, `groundTruth`/`why` redacted pre-classification), incidents, metrics, progress, shift, vm, playbooks, levels. Response is hand-gzipped (level 6).
3. Simultaneously the client opens Socket.IO via `io({ path:'/engine/', transports:['polling'] })`; `/engine/[[...path]]/route.ts` proxies to `127.0.0.1:3004`. Engine answers `engine:status`, replays `log:backlog` (last 40 lines).
4. While disconnected from the socket, a 3s→10s HTTP polling fallback on `/api/soc/state` keeps the UI alive (`soc-client.ts:319-326`).

### 3.2 Alert lifecycle (ops flow)
1. Engine `scheduleNextAlert()` loop fires (calm 14–26s → storm 1.6–3.6s; chain chance 8–30%): builds an alert (own inline template copy), `io.emit('alert:new', a)` **and** `POST {NEXT_INGEST}/api/soc/ingest` (4s timeout, failures silent).
2. `ingest/route.ts` validates only `id`+`title` strings → `store.ingestAlert()` (dedup by id, cap 300/trim 250).
3. Browser receives `alert:new` → optimistic local prepend + bell notification + debounced refresh.
4. Analyst opens alert → lazy `GET /api/soc/alert/[id]` returns the full `PlatformAlert` **with evidence blob**; `groundTruth`/`why` still redacted until classified (`redactAlert`, `store.ts:55-62`).
5. Decisions (classify/note/escalate/contain/resolve/…) → `POST /api/soc/action {type,…}` → `act()` mutates memory, updates metrics, persists what's persistable, returns `ActionOutcome{ok,message,xpDelta,alert(redacted),progress,…}`.
6. Escalation tier ≥2 auto-creates an Incident (NIST phases) in memory (`store.ts:499-517`).

### 3.3 Training scenario flow (grading flow)
1. `POST /api/soc/training {type:'start', selection}` (or `start-alert` from triage) → `training/engine.ts startScenario()`:
   pick archetype → `makeCtx()` shared entity context → `buildAlert()` + `buildEvidence()` (one consistent world) → inject noise alerts → compile decision script → store instance in `globalThis.__socTraining`.
2. UI renders steps from decision **DTOs** (`toDecisionDTO` strips `correct/grading/alertGroundTruth/hintPenalty`).
3. `POST …{type:'decide', decisionId, value}` → `gradeDecision()` server-side → feedback + earned points; `{type:'hint'}` reveals one of 3 hints (penalty applied at scoring).
4. `POST …{type:'complete'}` → `scoreInstance()` → report (strengths, mistakes, missed evidence, verdict) → **Prisma `TrainingAttempt` insert** → XP → `grantTrainingRewards()` → `AnalystProfile` upsert + achievements.
5. `GET ?view=history|profile|readiness|recommend` power the Career/skill dashboards (recency-weighted skill profile, prerequisite-gated readiness, weakest-skill recommendations).

### 3.4 AI mentor flow
`POST /api/soc/ai-assist {alertId, question?, level?}` → builds context from the alert (title/severity/logs 10/events 10/timeline 8/mitre 5/correlation 5 — **ground truth deliberately excluded**, `ai-assist/route.ts:8-10,22-48`) → `ZAI.create().chat.completions.create({messages:[{role:'assistant',content:system},{role:'user',content:user}], thinking:{type:'disabled'}})` → `{reply}` rendered as plain text (`triage-tabs.tsx:979`). No timeout besides `maxDuration=60`; errors → 500 `'AI assistant unavailable'`. AI output **never affects grading**.

### 3.5 Realtime telemetry
Engine emits `net:tick` (1/s), `log:line` (~1.1s), `alert:new`, `engine:status`; client caps (net 90, logs 120) and renders in Dashboard/Network/Terminal. `intensity:set` is the only client→engine message.

## 4. In-memory vs persistent state (authoritative table)

| State | Location | Survives restart? | Code |
|---|---|---|---|
| Alerts (≤300) + order | `globalThis.__socStore` memory Map | ❌ | `store.ts:204-232,366-369` |
| Incidents, shift, notifications, metrics, vm.events | same memory | ❌ | `store.ts` |
| Active training instance + its decisions | `globalThis.__socTraining` | ❌ (abandoned = gone) | `training/engine.ts:165-169` |
| Engine telemetry/log buffer/intensity/counter | engine memory | ❌ | `mini-services/soc-engine/index.ts` |
| AnalystProfile (xp/counters/guidedMode) | Prisma `AnalystProfile` (id `"singleton"`) | ✅ | `store.ts:302-322` |
| Achievements | Prisma `Achievement` | ✅ | `store.ts:332` |
| Lesson completions + quiz scores | Prisma `LessonProgress` | ✅ | `store.ts:1514,1534` |
| Amended playbook steps | Prisma `PlaybookStep` | ✅ | `store.ts:905,917` |
| VM finding lifecycle (assignment/status/activity/risk) | Prisma `VulnAssignment` | ✅ | `store.ts:996` |
| VM scan runs | Prisma `ScanRun` (+ restart re-queue logic `store.ts:1229-1240`) | ✅ | `store.ts:1001-1016` |
| Training attempts (score/skills/decisions JSON) | Prisma `TrainingAttempt` | ✅ | `training/engine.ts:400-417` |
| Investigation School progress (xp/stages/quizzes) | **localStorage** `soc-lab-lesson-progress-v1` | ✅ (per-browser only) | `training/module-lessons.ts:868-898` |
| AI chat level pref | localStorage `soc-ai-level` | ✅ per-browser | `triage-tabs.tsx` |
| TI runtime API keys | `data/intel-keys.json` (mode 0600, gitignored) | ✅ | `intel-keys.ts` |

## 5. Duplicate / legacy notes

- **Templates exist twice by design:** the platform's canonical 46-template library is `src/lib/soc/shared/templates.ts`; the engine (`mini-services/soc-engine/index.ts`) carries a **smaller inline copy** (a few templates + the 7 chains) so it can generate alerts even when the platform hasn't asked for a scenario. They are not synced programmatically — changing one does not change the other.
- `examples/websocket/` is an unused scaffold sample (eslint-ignored).
- `scripts/` contains one-off audit/report/E2E helpers (python/js/png artifacts) — not product code, not imported by `src/`.
- `dev.log`, `server.log`, `tool-results/` are runtime artifacts.

## 6. Mermaid: component + sequence overview

```mermaid
flowchart LR
  subgraph Browser
    UI["SocApp shell + 12 views"]
    Z["zustand soc-client"]
    UI <--> Z
  end
  subgraph NextServer["Next.js :3000"]
    API["/api/soc/* routes"]
    STORE["store.ts singleton\nalerts/incidents/shift/vm"]
    TENG["training/engine.ts\nscenario lifecycle + grading"]
    DB[("SQLite via Prisma\ndb/custom.db")]
    PROXY["/engine/[[...path]] proxy"]
  end
  subgraph Engine["soc-engine Bun :3004"]
    GEN["alert generator\n(templates copy + 7 chains)"]
    TEL["telemetry + log lines"]
  end
  Z -->|fetch /api/soc/*| API
  API --> STORE
  API --> TENG
  STORE <--> DB
  TENG --> DB
  Z -->|socket.io polling /engine/| PROXY --> GEN
  PROXY --> TEL
  GEN -->|HTTP POST /api/soc/ingest| API
```

```mermaid
sequenceDiagram
  participant E as soc-engine (:3004)
  participant N as Next API (:3000)
  participant B as Browser
  E->>N: POST /api/soc/ingest (EngineAlert)
  N->>N: store.ingestAlert (dedup, cap 300)
  E-->>B: socket alert:new (via /engine/ proxy)
  B->>N: GET /api/soc/alert/[id] (lazy, evidence)
  N-->>B: PlatformAlert (groundTruth/why redacted)
  B->>N: POST /api/soc/action {classify…}
  N->>N: act() mutate + persist + redact
  N-->>B: ActionOutcome (xpDelta, redacted alert)
```

## 7. Ports, env, config facts

| Thing | Value | Source |
|---|---|---|
| Next dev/prod | `:3000` | package.json scripts |
| Engine | `:3004` (hardcoded) + pushes to `http://localhost:3000/api/soc/ingest` | `mini-services/soc-engine/index.ts:16-17` |
| Caddy preview | `:81 → :3000` (+ `?XTransformPort=` escape hatch) | `Caddyfile` |
| Env vars | `DATABASE_URL` (required, `file:` SQLite → `db/custom.db`); optional TI keys read dynamically: `VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`, `OTX_API_KEY`, `GREYNOISE_API_KEY` (or set at runtime via `/api/soc/intel/keys`) | `.env` (name-only verified), `intel-keys.ts:80` |
| AI env vars | **none required by app code** (SDK-internal config) | grep of `process.env` in `src/` |
| React strict mode | **off** (`reactStrictMode: false`) | `next.config.ts` |
| TS build guard | **off** (`ignoreBuildErrors: true`) — run `npx tsc --noEmit` manually | `next.config.ts` |
