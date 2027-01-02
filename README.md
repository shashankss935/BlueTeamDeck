# BlueTeamDeck — Blue-Team SOC Analyst Training Platform

**Live demo:** https://blueteamdeck.vercel.app

A hands-on training platform that teaches a complete fresher to work a real SOC shift: triage live alerts, search for proof, decide true/false positive, and escalate like an L1 analyst — then grow toward L2.

## Highlights

- **21 analyst modules** — Alert Triage, Incidents, Cold Cases, Threat Hunt, Mail & Malware, SIEM Terminal, Academy, Interview Room, and more (names-only navigation, no module numbers)
- **1,247 alert templates** across L1/L2, each with its own detection logic, telemetry, and investigation pivots — not copies renamed
- **Search-and-find investigation** — Identity Vault directory search by name or employee ID, filtered by date, time, and location; proof is found by the learner, never handed over in the alert
- **FOR / AGAINST / UNKNOWN proof board** — verdicts are proof-gated, with a falsification check before any conclusion unlocks
- **Guide Mode hard rule** — Guide ON teaches with a Socratic ladder; Guide OFF (Solo/Certification) gives zero hints, coaching, or AI help
- **Academy** — 7 courses (SOC-101/201/301, NET-401, CLOUD-401, DET-401, CTI-401), 214 lessons in 104 modules, 86 executable labs across 21 noisy datasets and 19 VM files (EVTX, Volatility3 memory, RFC 5322 `.eml`, Active Directory/ADCS, MISP, OpenCTI STIX 2.1, Detection-as-Code CI/CD pipelines, Sigma→SPL/KQL transpiler, YARA v2), 7 Guide-OFF graded artifact packs (288 haystack lines, 33 tasks), 7 multi-stage timed practical capstones gating certification with anti-stuffing & brief-echo detection, and scenario-based hands-on certification exams with 1,550 MCQs and 168 PBQs across the 7 core exams (disjoint practice/certification pools; the smaller specialist level variants share one shuffled pool, so they are level checks that record a completion and do not issue certificates)
- **Voice AI teacher** — ask SOC questions by voice in any module; env-gated NVIDIA Nemotron with honest browser-speech fallback
- **Sole-admin access model** — one admin, everyone else learner; expiring guest invite links; no public guest button

> The product name **BlueTeamDeck** is used everywhere the user can see it:
> the browser tab, the app shell, exports, transcripts, verification pages, and AI prompts.

Full-stack blue-team / SOC analyst training platform built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Prisma** (PostgreSQL in production, SQLite locally), **Socket.IO**, and a companion detection engine (`mini-services/soc-engine/` locally; deterministic serverless auto-feed on Vercel).

The Signal Desk analyst workspace ships **21 modules** (plus `Home` overview), shown by name only in the sidebar (no module numbers): Command Center, Alert Triage, Incidents, Cold Cases, Network Monitor, Threat Intel, Threat Hunt, Mail & Malware, IOA Detections, Sigma Console, Vulnerabilities, Playbooks, SIEM Terminal, After-Action Report, Administration, My Profile, Frameworks, Training Lab, Academy, Interview Room, and Career Progress. Identity Vault opens exclusively inside Alert Triage as a search-first drawer (not in the sidebar navigation).

## Security, Auth & Access Model

- **Login wall:** Protected app and API routes enforce httpOnly session cookies (`btd_session` + rotating `btd_refresh`) hashed with SHA-256 at rest, sliding 14-day renewal (30-day ceiling), and reuse detection that revokes the entire session family.
- **Sole admin:** Exactly one admin account, bootstrapped once when the first account matching `ADMIN_EMAIL` registers/signs in while zero `ADMIN` rows exist. Every other signup is `LEARNER`-only.
- **Visible Logout:** Accessible in the topbar and Profile header; revokes the session family server-side immediately.
- **Optional OAuth:** Google Sign-In (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) and Apple Sign In (`APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`) appear only when configured.
- **Admin-only guest access:** There is no public guest button. The admin generates expiring, use-limited guest invite links (`/api/soc/guest?token=...`) with 192-bit hashed tokens, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`, token stripping via redirect, isolated `LEARNER`-role sandboxes, lazy purge on expiry/revocation, account conversion, and an admin Feedback Inbox with CSV export.
- **Guide OFF hard rule:** In Solo / Certification mode, Guide Mode APIs and NVIDIA AI coaching refuse pre-verdict help (`403` / `guide-off`), and `redactAlert()` scrubs raw-log spoiler tags (`verdict=`, `sandbox_verdict=`, `feed_verdict=`, `disposition=`, `benign=`, `groundTruth=`, `confidence=feed_stale`) before delivery.
- **Proof-gated module conclusions (v234+):** Network, Threat Intel, IOA Detections, Sigma, Threat Hunt, Vulnerabilities, Incidents, Training Lab, Playbooks, SIEM Terminal, Academy, Frameworks, Interview, Career, AAR, and Administration each mount a conclusion lab on the shared FOR/AGAINST/UNKNOWN proof board. Conclusions unlock only after pinned multi-source proof, a falsification check, and stated confidence; grading and debriefs are server-side (`module-labs-server.ts` keys never ship to the client). See `docs/BATCHES-5-13-TEACHING-REPORT.md`.

## Run it locally

Requirements: **Node.js 22.15+**, **Bun 1.2+**, or **Docker**.

```bash
# 1. Install cleanly from the committed lockfile
npm ci

# 2. Generate both Prisma clients and initialize local SQLite db/custom.db
node scripts/ensure-seed.mjs

# 3. Start web + supervised detection engine
npm run dev
```

Production build: `npm run build && npm start`. Docker: copy `.env.example` to `.env`, set `SOC_INGEST_TOKEN` + `SOC_ENGINE_SECRET`, and run `docker compose up --build`.

## Environment Configuration (names only)

See `.env.example` for the full grouped list (no values committed):

- **Database:** `DATABASE_URL` (`file:./db/custom.db` locally, `postgres://` or `postgresql://` in production).
- **Auth & Admin:** `ADMIN_EMAIL`, `SOC_SESSION_SALT`, optional `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, optional `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY`.
- **Detection Engine:** `SOC_INGEST_TOKEN`, `SOC_ENGINE_SECRET`, optional `SOC_ADMIN_TOKEN`, `SOC_INSTRUCTOR_TOKEN`, `SOC_ENGINE_URL`, `SOC_ENGINE_DISABLED`.
- **NVIDIA AI (optional, server-only, env-gated):** `NVIDIA_API_KEY`, optional `NVIDIA_BASE_URL`, per-feature kill switches (`NVIDIA_ENABLE_REASONING`, `NVIDIA_ENABLE_VISION`, `NVIDIA_ENABLE_ASR`, `NVIDIA_ENABLE_TTS`, `NVIDIA_PIPECAT_ENABLED`), optional model overrides (`NVIDIA_REASONING_MODEL`, `NVIDIA_VISION_MODEL`, `NVIDIA_ASR_MODEL`, `NVIDIA_TTS_MODEL`, `NVIDIA_TTS_VOICE`), and optional hosted `NVIDIA_MAXINE_ENDPOINT`. When unset, features degrade honestly with `not-configured` and deterministic/browser fallbacks (SpeechRecognition, speechSynthesis, push-to-talk).
- **Legacy AI provider (optional):** `ZAI_BASE_URL`, `ZAI_API_KEY`.
- **AI provider ladder (v253):** every model feature funnels through one gateway. The primary talk-back provider is the ZAI GLM tier (`glm-5.3` teach / `glm-4.5-air` fast); when it fails (quota, outage, hard model error) and `NVIDIA_API_KEY` is configured, the call falls through to NVIDIA Nemotron reasoning before the deterministic task fallback fires. Voice runs the same discipline: server ASR (`glm-4-asr`) falls through to NVIDIA Parakeet, TTS (`glm-4-voice`) to NVIDIA Magpie, with browser speech as the final honest fallback. The `/api/soc/interview/voice-check` health report shows the ladder, the last provider that served, and each voice fallback's state.

The Admin Console → **System & health** tab reports configured/unset status **by variable name only** — values are never exposed or logged.

## Branding & Assets

- Master seal mark: `docs/design/logo/blueteamdeck-logo.svg` (implemented via `<RangeMark />` across shell, auth, profile, admin, AAR, public profile, and verification views; legacy `BT` text mark removed).
- Icons & social metadata: `public/favicon.ico`, `public/icon-{16,32,48,64,128,192,256,512}.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png`, `public/og-image.png`, and `public/manifest.webmanifest`.
- Intro overlay: non-blocking, skippable (`Esc` / click), ≤2.4 s, once per session, respects `prefers-reduced-motion`.

## Architecture & Repository Layout

| Area | Location |
|---|---|
| App routes & SSR pages | `src/app/` |
| API route handlers (66 `route.ts` files; 1 route override in `vercel.json`) | `src/app/api/` |
| SOC UI modules (Signal Desk theme tokens) | `src/components/soc/` |
| Shared domain logic, auth, guest sandbox, NVIDIA client | `src/lib/soc/` |
| Dual-provider Prisma schemas & Postgres migrations | `prisma/schema.prisma`, `prisma/schema.sqlite.prisma`, `prisma/migrations/` |
| Companion detection engine (port 3004, local/Docker) | `mini-services/soc-engine/` |
| Unit, regression & security tests (183 files) | `tests/` |
| CI workflow (install, seed, tsc, lint, tests, build, secret/spoiler scans) | `.github/workflows/ci.yml` |

The full source tree lives directly on `main`. The former overlay tarball transport is retired — builds do not fetch or require overlay archives.

## Quality Gates

```bash
npx tsc --noEmit
npm run lint
bun test
npm run build
npm audit --omit=dev
```

## Known Deferred / Env-Gated Items

- **Admin TOTP MFA:** Not yet implemented (no fake toggle shipped).
- **Maxine Studio Voice live NIM gRPC:** Client transport deferred until a hosted `NVIDIA_MAXINE_ENDPOINT` + sidecar is supplied; raw microphone audio remains unmodified.
- **Pipecat live barge-in:** Defaults to push-to-talk until enabled (`NVIDIA_PIPECAT_ENABLED`).
- **Full 168-cell visual screenshot matrix** (`21 modules × 2 themes × 4 modes`) and deep content-pack rewrites (e.g. expanded Academy tracks, PBQ banks, network/mail/vuln server-graded labs beyond existing tests) are tracked in the run state logs as follow-on work.
