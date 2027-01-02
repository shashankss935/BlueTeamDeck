# Git-import record + push-side webhook proof (2026-12-21)

## Import result

After the original project's GitHub webhook stayed silent across two
re-links (see DEPLOY-v211.md), the repo was re-imported from Git via
the Vercel dashboard ("Import Git Repository"):

- New project: **blueteamdeck-1bi3**
  (https://blueteamdeck-1bi3.vercel.app), Git-linked to
  github.com/shashankss935/BlueTeamDeck, production branch `main`.
- The import auto-built `main` HEAD `55aeff50` (the complete v211
  tree) as production deployment `dpl_HH7X6Mot2BnphSD2QVqwavqkvzyi` —
  READY at 2026-12-21 ~07:08 UTC.
- Verified live at 07:11 UTC: `/api/health` and `/api/v1/health`
  both return `engine: "up"` with `mode: "serverless-auto-feed"`,
  feed active (intensity `advance`), `netFeed: true` — the v211
  engine-truth leg. Root `/` returns 200.
- The ORIGINAL project (blueteamdeck.vercel.app) still serves the
  pre-v211 build (`engine: "down"`, no telemetry).

## This push = the push-side webhook proof

An import build proves Vercel can build from the repo; it does NOT
prove push events fire (the original project's import-era builds
also worked, then went silent for five pushes). This docs-only
commit tests the fresh integration: if the webhook is armed, a new
production build of blueteamdeck-1bi3 appears within minutes.

## Open items after the import

1. TWO projects are now Git-linked to the same repo — every push
   may build twice (split brain, double build minutes on the hobby
   plan). Decide which project is canonical, move
   `blueteamdeck.vercel.app` to it (Vercel → old project → Settings →
   Domains → remove; new project → Settings → Domains → add), and
   disconnect the other (Settings → Git → Disconnect, or delete the
   project).
2. A fresh import starts with an EMPTY environment. Production vars
   the old project had must be re-added BY NAME to the new project
   (Vercel → blueteamdeck-1bi3 → Settings → Environment Variables).
   From .env.example, production-relevant names: DATABASE_URL,
   SOC_INGEST_TOKEN, SOC_ENGINE_SECRET; optional AI names:
   ZAI_BASE_URL, ZAI_API_KEY, ZAI_CHAT_ID, ZAI_USER_ID, ZAI_TOKEN.
   SOC_ALLOW_INSECURE_DEV must stay UNSET on anything exposed.
3. Until item 1 is decided, https://blueteamdeck-1bi3.vercel.app is
   the only build serving current main.
