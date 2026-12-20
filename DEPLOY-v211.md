# v211 deployment record (2026-12-20)

## Shipped in v211

The v211 source payload (SHA-256-pinned on the transport site,
`btd-v211-part-00..03`, tar `1b37e65f…`) carries the full platform upgrade
on top of v209:

- **Lag fix**: all 21 nav modules code-split via `dynView()` — the initial
  client bundle measured **7,271 KB → 717 KB (90% cut)**. Every visit used
  to download and parse the entire app before first paint.
- **Stuck-module fix**: shared `wire-gate.tsx` (`useWire` + `WireError`) —
  timeout-budgeted fetches, an honest error card with Retry, 3 background
  auto-retries. Kills the eternal "Pulling mailbox + sandbox records…"
  spinner class (Mail & Malware was the reported case; Hunt and AAR had
  the same silent-catch bug, Training Lab got a recovery banner).
- **Engine truth**: `/api/health` + `/api/v1/health` now report the
  serverless auto feed as the detection engine (`engine: "up"` while the
  feed is enabled, with mode/feed/netFeed telemetry) instead of probing a
  loopback port that always answered "down" on serverless.
- **Supporting work**: AI copilot/ai-assist offline-rules fallbacks, SSE
  client coalescer + badge reconnect grace, net-feed per-tick
  memoization, Prisma production hygiene (no query logging,
  globalThis-cached client), incidents hydration cap, BootSplash retry.

See `CHANGELOG-v211.md` for the full detail.

## Deployment state

- GitHub `main` HEAD after the v211 wave: `ad2fe2d1`
- Vercel build of `ad2fe2d1`: **READY** — deployment
  `dpl_5JcX28qs3WoQDtgyY2fBn1gYSaM6`
  (https://blueteamdeck-ee0gckffj-shashank-srivatsa.vercel.app,
  alias `blueteamdeck-git-main-shashank-srivatsa.vercel.app`), built in
  3m24s. The build itself is the verification: every fetch-overlay
  SHA-256 pin (4 parts + concatenated tar) was checked against the
  transport site during the build — any mismatch fails it hard.

## Webhook status and this push

The GitHub→Vercel auto-deploy chain has been silent since the v210 set:
five pushes to `main` over 5.6 hours (`508dec23`, `a313aab`, `bc278a6`,
`728fee6`, `183ea6b`) produced **zero** deployments. The project was
re-linked via the Vercel MCP at 22:43 UTC (existing project reused,
production branch `main`), which produced the v211 preview above.

**This push is the post-relink webhook test.** If the chain re-armed,
it lands as a production deployment of current `main` (the complete
v211 tree). If it stays silent again, v211 reaches production with one
manual click instead:

- **Promote**: Vercel dashboard → Deployments → the READY `ad2fe2d1`
  build (`dpl_5JcX28q…`) → ⋯ menu → *Promote to Production*.
- **Or fix the integration**: Vercel Settings → Git (production branch
  `main`, auto-deploy enabled) + the GitHub App installation/access for
  `shashankss935/BlueTeamDeck`.
