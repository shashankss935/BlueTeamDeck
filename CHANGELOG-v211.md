# v211 — Lag fixes + honest module loading + engine truth (2026-12-20)

Root causes behind "the site lags after deployment", "Mail & Malware stuck
on 'Pulling mailbox + sandbox records…'", and "the core SOC engine is not
working correctly" — all three were infrastructure-shaped, not content
gaps, and all three are fixed in this wave. Modules listed in the report
(Incidents, Training Lab, Interview Room, voice assistance, …) inherit the
fixes: they all boot from the same wire pattern that failed invisibly.

## 1. The lag: a 7.27 MB initial bundle → per-view code splitting

Every module used to be statically imported into the app shell, so the
ENTIRE app — triage, intel, academy curricula, hunts, mail, terminal,
interview, admin — shipped as ONE ~7.27 MB initial client bundle measured
on production (11 chunks, 7,271 KB) that every visit downloaded and parsed
before first paint. Worst on mobile and first load; this was THE lag.

`soc-app.tsx` now loads every module through a typed `dynView()` helper
(`next/dynamic`, `ssr: false`, shared quiet loading row): each module is
its own chunk that loads on first visit and is cached after. The shell
boots with just the frame + Home/Command Center. Measured locally on the
v211 build: **11 initial chunks, 717 KB — a 90% cut**.

Also in the same wave (all serving the same complaint):

- `db.ts` — production no longer logs every query (dev affordance, not a
  production behavior), and the PrismaClient instance is cached on
  `globalThis` in production too, so serverless invocations reuse the
  engine instead of rebooting Prisma per request.
- `serverless-net-feed.ts` — the per-tick telemetry grid is memoized (the
  ~90-tick × 240-window walk used to re-run per request).
- `soc-client.ts` — SSE coalescer on the client side of the 2.5 s server
  tick, and the live badge gains a reconnect grace so it stops blinking
  offline twice a minute at the ~45 s stream window close.
- `incidents-view.tsx` — initial hydration burst capped at 6 alerts (big
  incident lists used to hydrate everything on mount).

## 2. The stuck modules: silent-catch wire gates → honest error/retry

Every REST-fed view used the same fragile boot: `if (res.ok) setWire(...)`
inside a silent catch. On a cold serverless start (Vercel Hobby functions
have a hard wall clock; the first request boots the platform + Prisma),
the route answers 500/timeout and the view sat on its spinner FOREVER —
"Pulling mailbox + sandbox records from the live estate…" with no way
forward. Warm requests always worked (all routes answered 200 in 0.3–3 s
when probed), which is why the bug read as random.

New shared contract `wire-gate.tsx` (`useWire` + `WireError`):

- timeout-budgeted fetch (no request can hang past its budget);
- an honest error card naming the actual reason + a Retry button;
- automatic background retries with backoff (3 attempts) so a cold-boot
  blip self-heals without the analyst noticing;
- optional silent polling that pauses in hidden tabs (v57 semantics kept).

Adopted by: `mail-view.tsx` (the reported bug), `hunt-view.tsx` (same
silent-catch gate), `aar-view.tsx` (had `finally` but NO catch — a failure
threw an unhandled rejection and spun forever; its "is the engine running?"
copy now tells the truth), and `training-view.tsx` (a failed state fetch
used to render an empty Lab where every Start silently did nothing — now a
recovery banner names it and offers a retry). `mail/route.ts` documents a
defensive hydration cap so the mailbox aggregator stays inside the wall
clock even if the wire diet is ever loosened.

## 3. The engine truth: "engine: down" on healthy deployments

`/api/health` (and `/api/v1/health`) probed `127.0.0.1:3004` on every host
— which on serverless always answered `engine: "down"`, reading exactly
like "the core SOC engine is broken" while the deterministic auto feed was
generating the queue the whole time. The health leg now reports what is
ACTUALLY running: a companion engine when `SOC_ENGINE_URL` is set,
otherwise the platform's serverless auto feed with `engine: "up"` while
the feed is enabled (mode + feed + netFeed telemetry attached for
monitors). The app badge keeps its "Engine ON · Live" contract from v210.

## 4. AI/voice surfaces degrade instead of breaking

`ai-assist/route.ts` + `ai-tasks.ts` — the v153 offline-rules fallback is
wired for BOTH modes the route serves, so on hosts without AI credentials
the Alert AI Analyst and assistant surfaces answer from the rule engine
instead of erroring. Voice Hub / Copilot already degraded gracefully;
they now load as their own chunks too.

## Verification

- `next build` green: all routes + `ƒ Proxy (Middleware)` (Next 16's
  normal label for the proxy convention — not a warning).
- Standalone boot: `/` 200, `/api/health` JSON truth shape.
- Initial JS measured: 717 KB across 11 chunks (was 7,271 KB).
