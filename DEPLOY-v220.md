# DEPLOY v220 — Signal Desk v6.1 full-website redesign (BATCH 12 finish)

v219 -> v220 is UI/UX ONLY: core engine, APIs (57 routes), Prisma (26 models),
hash routes, localStorage keys (11 preserved), grading and persistence are
byte-identical. New UI-only keys: btd-shell-motion, btd-shell-textsize,
btd-shell-timer (settings drawer).

## What this run fixed on top of the gated v220 tree
1. BootSplash cinematic radar + typewriter boot theater removed — the desk
   renders immediately; connect state is a quiet honest loader.
2. Ticker marquee (LiveTicker + .ticker CSS + ticker-slide animation) deleted;
   latest-10 lives in the bell + Command Center; Critical pill links to Triage.
3. Palette-remap @theme hack deleted. 11,085 legacy palette classes in 90
   files migrated by codemod to 44 sd-* semantic role tokens with EXACT
   value-pair preservation (67/67 pair-proof green) + 126 raw-Tailwind leaks
   (never-remapped long-tail shades) mapped to nearest role tokens.
4. Parity gate built and run: tests/v220-parity-gate.test.ts — 249 rows
   generated from the current tree (shell 40, modules 01-21, embedded 29,
   planned-with-owner 16, excluded-dead 6), all green.
5. Section-4 gaps closed: Settings drawer (text size S/M/L, density, motion
   On/Reduced/Off wired to data-motion, theme Light/Dark/System, session
   timer, account link, desk-prefs reset), skip-to-content, 52px topbar row.
6. Stale shadowing file src/components/soc/link-analysis/palette.ts removed
   (the gated palette.tsx with the v216 shape system is restored).

## Gates (this run, raw)
- lint: 0 errors (eslint .)
- tsc: 0 errors (src tree)
- tests: 2248 pass / 0 fail (1997 gated suite + 251 parity rows; DB = gated
  26-table seed at prisma/db/custom.db)
- production build: exit 0, full route table, standalone bundle OK
- grep bans: marquee/ticker 0, boot-radar 0, top:65px 0, raw palette classes 0,
  palette-remap 0, max-height:460px 0

## Ship (two steps, both scripted)
1. Upload the 9 payload parts to the transport site
   (btd-src-overlay-poth.zai-ai.site) via `node skills/site-deploy/scripts/zcode-site.mjs`
   with the parts as the stage; byte-verify each part's sha256 from its public URL
   against download/v220-ship/PINS.md. Keep v219 parts on the site as rollback.
2. ONE git push of this commit (repinned scripts/fetch-overlay.mjs + this file)
   to GitHub main — the user approves the push. Vercel rebuilds main, the overlay
   fetch self-disables when the tree is complete.
