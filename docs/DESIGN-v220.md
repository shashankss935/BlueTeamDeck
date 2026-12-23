# BlueTeamDeck — Signal Desk v6.1: The Complete Design & Upgrade Record

**Version:** v220 (BATCH 12 finish + ship) · **Scope:** design/interface layer ONLY —
core engine, APIs, grading, data, auth, exam engines, persistence and hash routes untouched.
**Sources of authority:** the Signal Desk v6.1 design preview (this repo, `upload/`),
the locked v6.1 addendum, and this record. Where they disagree, the addendum wins, then this record.

---

## 1. The design in one paragraph

Every module is a learning workspace on the same editorial desk. **Warm paper in light,
stepped ink surfaces in dark. Cobalt for evidence, signal orange for the ONE action that
matters, mint only when verified.** Severity is ink, never neon: ▲ critical `#BE123C/#F43F5E`,
◆ high `#92400E/#F59E0B`, ● medium `#0047AB/#9DB8FF`, ■ low `#475569/#A8B3C2`.
Geometry is 4px radii, hairline borders, 2px structural rules; zero shadows for depth
(borders ARE the depth). Type is Inter + JetBrains Mono, mono eyebrows at .14em tracking,
tabular numerals everywhere numbers live. Motion is ONE curve — `.28s cubic-bezier(.22,.9,.28,1)` —
used for view sweeps, queue staggers and draw-once charts, with full reduced-motion respect
(via both `data-motion` and the media query). The desk never delays boot: the shell renders
immediately and the connect state is a quiet, honest loader.

## 2. The token architecture (what v220 changed)

v219-and-earlier re-skinned 11,085 legacy Tailwind palette classes (`bg-zinc-900`,
`text-cyan-300`, …) through a single `@theme` palette-remap hack — one indirection layer
that silently rewired every color, invisible to grep, untypeable, and impossible to audit.

v220 deletes the hack and migrates all 11,085 classes (90 files) by codemod to **44 semantic
`sd-*` role tokens**, registered three ways in `src/app/globals.css`:

```css
@theme inline { --color-sd-ink: var(--color-sd-ink); /* Tailwind utility mapping */ }
:root      { --color-sd-ink: #16130E; /* light pair value */ }
html.dark  { --color-sd-ink: #F5EFE3; /* dark pair value  */ }
```

The token families (every one is a ROLE, never a color name):

| Family | Tokens | Meaning (the only questions they answer) |
|---|---|---|
| Neutrals | `ink` `ink-2` `sec-strong` `sec` `sec-mid` `sec-dim` `line-soft` `line` `surface` `base` | text hierarchy, hairlines, card/canvas |
| Cobalt | `cobalt` `-btn` `-btn-deep` `-text` `-deep` `-mid` `-pale` `-wash` `-wash-2` `-fixed*` `-dim*` `-ink` | evidence, identity, live data, links |
| Mint | `mint` `-btn` `-text` `-wash` `-deep` | verified-only. Never decorative |
| Severity | `sevcrit*` `sevhigh*` `sevlow*` | critical / high / low inks (medium = cobalt) |
| Signal | `orange` `-btn` `-text` `-ink` | the ONE action, focus rings, current step |

**Zero-drift guarantee:** every token's (light, dark) pair is byte-identical to the pair the
old remap produced for the classes it replaced — proven by `scripts/v220-pair-proof.py`
(67/67 mappings, 0 mismatches). The migration was value-preserving, not a re-skin.
126 long-tail shades the remap never covered (`amber-600+`, `red-600+`, `teal-600+`,
`emerald-600+`, `rose-600+`, `fuchsia-700/800`, `violet-700`, `sky-800`, `yellow-200`…)
previously rendered **raw Tailwind neon** — they are now mapped to the nearest role token,
which fixes live "no teal / no neon" violations in Playbooks, Hunt, Sigma Lab, Detections,
Mail, Training and Cold Cases.

## 3. The shell (global chrome)

- **52px topbar, one row** — brand chip, global search (Ctrl+K), engine pill, XP ring,
  density/focus buttons, bell, guide pin, theme, settings, clock. No wrap, no second row.
- **Context bar** — the desk's address bar: `01–21` crumb, seat/estate selects (server-authoritative
  lane chips), hash-route chip, engine/shift honesty chips.
- **01–21 numbered rail** — grouped (Overview / Operations / Intelligence / Process / Learn),
  orange active marker, auto-collapse, collapsed state hides group labels.
- **Focus mode** (`data-shell="focus"`) — folds rail, context bar, mobile strip; Esc exits; persisted.
- **Density** comfort/compact (`data-density`), persisted; rows tighten everywhere.
- **Motion On/Reduced/Off** — settings drawer writes `data-motion` on `<html>`; CSS honors
  it plus `prefers-reduced-motion` (belt and braces).
- **Text size S/M/L** — `data-textsize` scales the root font (14/16/17.5px); px-locked data
  glyphs (charts, kbd) keep their geometry.
- **Theme Light/Dark/System** — dark default, persisted, `enableSystem` wired.
- **Settings drawer** (new in v220) — text size, density, motion, theme, session timer,
  Academy account link, desk-prefs reset. Focus-trapped, Esc-closable, `role="dialog"`.
- **Skip-to-content** — one keystroke past the shell to `#main-content` (a11y contract).
- **NO boot theater** — no radar sweep, no staged boot log, no typewriter. The desk renders
  immediately; `BootSplash` is a quiet connect state with the real handshake line and a
  Retry affordance that appears only when the serverless platform is genuinely slow.
- **NO ticker marquee** — retired. The latest-10 alerts live in the bell and Command Center;
  the Critical pill in the context bar links into Triage.

New UI-only localStorage keys (the 11 core keys are untouched): `btd-shell-motion`,
`btd-shell-textsize`, `btd-shell-timer`. Shell keys from the gated tree: `btd-shell-focus`,
`btd-shell-density`.

## 4. The 21 modules (same learning loop, each true to its craft)

`01 Home` rhythm blocks + Next Best Action (grounded in YOUR last 3 mistakes) + Daily
Challenge + streak · `02 Command Center` SLA bar, KPI row, sparklines, Intel Drop ·
`03 Alert Triage` 8-stage loop, discriminating-evidence tabs (Packet/Enrichment/Hunt/MITRE),
sticky verdict bar, confidence + baseline · `04 Incidents` INC-IDs, SLA/MTTA/MTTR, members,
comments · `05 Cold Cases` reopen-with-verdict, AI consultant, retro intel ·
`06 Network Monitor` throughput, DNS/IDS/IOC rings, top talkers · `07 Threat Intel`
watchlist, campaigns, lookup, Radar/World-Watch · `08 Threat Hunt` hypotheses, TaHiTI
discipline, journal, graded closure · `09 Mail & Malware` SPF/DKIM/DMARC, SEG actions,
raw MIME · `10 IOA Detections` Quiet/Balanced/Aggressive ladders, promote-to-Sigma ·
`11 Sigma Console` YAML editor, why-trace, coverage, saved rules · `12 Vulnerabilities`
CVSS, KEV, assets, scans · `13 Playbooks` steps, live matches, amend, history ·
`14 SIEM Terminal` SPL/KQL transcript, history, help · `15 After-Action Report` score
anatomy, accuracy, AI narrative, export/print · `16 Administration` vault, rotate,
roles, users · `17 Frameworks` Kill Chain, ATT&CK, Diamond, Pyramid, CRIMSON TOLL drills ·
`18 Training Lab` School / Case Room / Scenario Lab, catalogue, chains · `19 Academy`
Paths, Exams, PBQ, TaskRoom, Lesson Studio, Glossary, cert wallet · `20 Interview Room`
Voice Panel, Record Grill, personas, scorecards, resume desk · `21 Career Progress`
radar, readiness, achievements, roadmap, calibration.

## 5. Embedded surfaces (cross-module)

Link Analysis workbench (≥520px canvas, 12 entity types × shape+colour, zoom/fit/path/inspector,
pivot to any module) · Copilot drawer (Ctrl+J, 21 AI-assist kinds) · Voice Mentor (docked,
personas, stage tracker) · Certificate wallet + `/verify/[credentialId]` public page ·
Notifications bell (severity filters) · Command palette (Ctrl+K, go-to + actions) ·
Settings drawer · Shortcuts overlay (?) · Onboarding tour (6 steps, dismissible, remembered,
restartable from the palette) · Guide modes (Learn / Guided / Solo / Review) with
Socratic hint ladders (H1/H2/H3, XP-priced) · Exports everywhere (MD/JSON/TXT/CSV/print).

**Spoiler-safety invariant:** AI tasks never receive `groundTruth`/`why`/verdict fields —
the assist teaches HOW to decide, never the graded answer (locked in `tests/` and the parity gate).

## 6. Honest states (no fake data, ever)

Skeleton shimmer for loading · wire-gate panels with explicit failure + retry (never spun
success) · offline AI fallback (typed, no fake streaming) · empty states that explain the
 WHY and the next action · PLANNED features carry their owner (Batch 5–13 chips) — the 16
deferred items are named in the parity gate and nowhere claimed as present.

## 7. The parity gate (the redesign's own auditor)

`tests/v220-parity-gate.test.ts` generates its inventory FROM THE CURRENT TREE and signs
off **249 rows**: shell 40 · modules 01–21 (7 keys each + academy/interview wings) ·
embedded 29 · planned-with-owner 16 (asserted ABSENT, never faked) · excluded-dead 6
(with reasons). Zero rows dropped; every row explains itself. Coverage-complete vs the
245-row v218 baseline plus v220 additions.

## 8. Gates (this run, raw)

| Gate | Result |
|---|---|
| `bun test tests/` | **2248 pass / 0 fail** (174 files, 575,876 expects; 26-table gated seed) |
| `tsc --noEmit` | **0 errors** |
| `eslint .` | **0 errors** |
| `npm run build` | **exit 0** — 60 routes, standalone bundle |
| grep bans (marquee, boot-radar, top:65px, 460px trap, raw palette, remap vars, LiveTicker/typewriter) | **all 0** |
| pair-proof | **67/67 exact value pairs** |
| core-untouched | 56 route files, 26 tables, 11 core keys + 3 new UI-only |
| fetch-overlay round-trip | 7/7 parts hash-verified, full tree extracted |

## 9. Advanced upgrade directions (designed-for, next batches)

1. **Command palette → operations console** — natural-language actions ("promote this rule",
   "open INC-118") backed by the existing action API; recent + suggested rows.
2. **Graph everywhere** — promote Link Analysis from a view into a pivot primitive: any
   alert/incident/vuln can open the workbench pre-seeded with its entities (the palette +
   entity-pivot plumbing already exists).
3. **Adaptive Next Best Action** — the Home NBA currently reads the last 3 mistakes;
   wire it to the calibration log (already persisted) for a per-technique weakness model.
4. **Live collaboration surfaces** — the seat/estate lane already rides every request;
   presence chips + shared-queue locks are the natural next layer for team training.
5. **Sigma round-trip** — promote-to-Sigma exists one way; the reverse (deploy a saved rule
   into the live engine tier) completes the detection-engineering loop (PLANNED owner Batch 7).
6. **Mastery heatmap → curriculum** — Career's ATT&CK grid + Academy's 305-term glossary +
   the streak calendar compose into a per-learner curriculum map (PLANNED owner Batch 9).

## 10. Ship coordinates

- Payload: `btd-v220-part-00..06` (tar 116,117,425 B, sha256 `a754ae56…`) — pins in
  `scripts/fetch-overlay.mjs` (commit `1e15653`), `download/v220-ship/PINS.md`, `SHA256SUMS.txt`.
- Transport: `https://btd-src-overlay-poth.zai-ai.site` (v219 parts retained as rollback).
- Runbook: `download/v220-ship/FINISH-SHIP.md` (2 steps: site deploy + git push, both scripted).
