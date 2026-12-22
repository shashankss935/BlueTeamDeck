# DEPLOY-v215 — BATCH 1: Alert Triage + Detection Engine (flagship)

One gated workspace, one overlay generation (v215), one batched push.
Date: 2026-12-22. Base: v214 (Academy G-series secured + Training Lab
cold-start fix), GitHub HEAD `12a7eb644b0b6d4e9ef64146823f3a191491e318`.

## What shipped

### A1 — Investigation packets on every served alert (retrofit all 609 + authored into all new)
- New `src/lib/soc/shared/packet.ts` builds a verdict-safe 6-part packet
  on every alert through the single construction path (`buildAlert`):
  intake (rule/source/product/event time/estate/asset role/criticality
  tier/zone) → baseline + 30-day normal (estate-aware) → change/IT
  ticket check (reuses the v77 corp polarity; text only) → 2–3
  correlated adjacent-sensor pivots per category family (IdP + OAuth
  consent + mailbox audit; API GW + JWT trace + DB audit; OTel GenAI
  span + agent tool timeline + egress proxy; EDR process tree + Sysmon
  DNS + file audit; …) → enrichment lines → evidence tension framing
  → tier actions L1/L2/L3 + falsification condition.
- Rendered in Triage as the new "Case File" tab (`InvestigationPacketTab`
  in triage-tabs.tsx); rides the DETAIL fetch only — the state wire diet
  keeps packets off the queue list.
- 66 new templates registered in the v79 email registry
  (`bec-vendor-bank-detail`), evidence response plans + checklists for
  the three new categories (AI Security, Application & API Security,
  Detection & Hunting).

### A2 — Seat sampler (deterministic, SOC_SESSION_SEED-pinned)
- `src/lib/soc/shared/seats.ts`: `SeatRatioSampler` with exact band
  quotas per 20 unique singles — L1_60_40 (12/6/2/0), L2_50_50
  (5/13/2/0), L3_20_80 (2/2/2/14), MIXED (legacy weighted lane).
- `src/lib/soc/shared/tier-band.ts`: tierBand for all 675 templates —
  L1/L2 from the level-fit table, L3-only split into a curated 33-key
  L3_BASIC set (canary trips, signed LOLBin fetches, obvious C2
  fingerprints, container escapes, OT one-tell events) and L3_DEEP
  (stealth chains, DE, APT, banking forensics, hunt findings).
- Hard 15-alert cooldown per template key (degrades deterministically
  on tiny pools, never throws); anti-repeat window; refires excluded
  from ratio accounting by construction (the sampler only sees unique
  singles).
- Campaigns seat-budgeted: an L1 seat NEVER draws L3-only chains
  (`chainBandOf` + `chainEligibleForSeat`); authored bands on every
  ChainDef (L1: phish-to-c2, insider-departure; L2: recon-to-breach,
  identity-abuse, cloud-key-chain; L3: ransomware, cloud-takeover,
  poisoned-pr-ai-exfil).
- Bursts seat-filtered (zero L3_DEEP keys inside an L1/L2 burst) +
  estate-filtered; emptied families skip deterministically.
- The local engine shares the same modules (env: SOC_SEAT/SOC_ESTATE).

### A3 — Six company estates + all_rotating
- `src/lib/soc/shared/estates.ts`: bfsi, bigtech, startup, scaleup,
  mnc, legacy_ot — realistic host/user/service/domain/app/critical-
  asset/zone pools, attacker-ASN pairs, 30-day-normal lines, benign-
  noise lookalike references, and category/type weight profiles
  (0.4x–2.5x).
- The feed pins ONE concrete estate per slot (all_rotating cycles all
  six deterministically); every ChainContext draws estate-pooled
  entities so alerts carry `companyEstate`.
- Triage detail header now shows the estate, asset role, criticality
  tier, zone and tier band; the queue control bar exposes seat +
  estate selectors (server-authoritative lane in `feed.seat/estate`).

### A4 — Authentic sources + new sensing surfaces
- 24 authored sources preserved verbatim; 4 new surfaces: API Gateway,
  AI Gateway, Core Banking, AppSec/RASP (plus full labels for the
  previously label-less SaaS/Collaboration/Cloud Security/Data
  Security/Threat Intel/VPN entries).
- Estate-aware product labels (`productLabelForEstate`): the SAME
  sensor class runs Proofpoint at the bank, EOP at the MNC, Gmail at
  the startup; Apigee/Kong/AWS APIGW per estate; OTel GenAI at
  bigtech, LiteLLM at scaleup/bfsi, Helicone at the startup. The
  authentic SOURCE never changes — only the product line retunes.

### A5 — 66 new templates + 3 campaign chains
- Finance/BFSI 17 (payout API velocity, weekend penny-drop, statement-
  API BOLA, refund race, ACH structuring, CNP carding, partner-bank
  token leak, SWIFT four-eyes bypass, SIM-swap ATO chain, whitelisted-
  lane payout fraud, exposed edge appliance, vendor bank-detail BEC +
  5 benign twins), AppSec/API 13 (JWT alg=none, cross-tenant replay,
  SSRF→169.254.169.254, GraphQL alias-batching + introspection, PAN
  echo in error bodies, credential stuffing T1696 + CAPTCHA-solver
  signature, webhook replay, deser gadget chain, public Swagger admin
  surface, app-password bypass T1697 + 2 benign), AI/agentic 13
  (direct injection T1699, indirect T1698, agentic exfil T1700, impair-
  AI-defense T1685.007, MCP result poisoning T1608.007, Shadow AI DLP,
  leaked LLM key, runaway agent loop, unauthorised tool call L3_BASIC
  + 3 benign/FP twins), Endpoint/Cloud/MNC/OT 23 (ClickFix ×3
  T1204.004 incl. macOS Terminal, Keychain/browser infostealers,
  unsigned-DMG LaunchAgent persistence, GCP SA key mint, public PII
  bucket, audit-sink deletion T1685, IAM self-grant, helpdesk MFA
  social engineering, SMBv1 exploit + successful session, FT-appliance
  CVE probing, backup-retention tampering precursor + cross-estate
  benign twins + honest health-probe FP).
- Chains: exposed-api-payout-fraud (L2), poisoned-pr-ai-exfil (L3),
  clickfix-stealer-c2 (L2).
- Weight caps applied (≤3) so the catalogue keeps the measured
  noise-shaped severity mix.

### A6 — Integrity + UI
- `eventKind` never rides the public wire (redactAlert + toPublicAlert
  both strip it; burst grouping stays via burstId).
- The corp change-ticket `covers` boolean never rides the wire (text
  ships); the "COVERS THIS ACTIVITY / DOES NOT COVER" verdict chip is
  GONE from the Context tab — replaced with the ticket's own text +
  a "VERIFY AGAINST THIS EVENT" prompt (the discriminating check is
  the analyst's job again).
- Placeholder sanitiser in buildAlert (title/description/rawLog/
  triageGuide/why/actions) — 21 authored skeleton braces found and
  neutralised by the A7.5 scan ({domain}, {n1}, {n3} in pre-v215
  tiered templates); REST route syntax uses `:id`, never `{id}`.
- SLA timers start when the alert ENTERS THE ACTIVE SHIFT VIEW
  (`setSlaClockFloor`, sessionStorage-backed per browser session,
  server/tests keep the historical behavior) — no boot breaches.
- Triage control bar: Seat selector + Estate selector + "New Shift
  Queue" button (`new-shift-queue` action: clears unclassified
  alerts, keeps classified history/XP/incidents).
- MITRE canon cleanup: T1562.* → T1685 "Disable or Modify Tools"
  under Defense Impairment (26× T1562.001 + 1× .002 + 1× .004 + 2×
  .008), remaining 'Defense Evasion' tactics → Stealth, 3 invalid
  'Supply Chain' tactics → Initial Access, 26 Detection/Hunt
  Vulnerability-category templates → the new Detection & Hunting
  category, types renamed off the retired tactic labels.
- Drift fixes: noise-bulk-onboarding template severity `'Info' as
  never` → 'Low'; insider-share-deletion content source 'Data
  Security' → 'DLP'.
- Sigma Console (the batch's ONE named exception): the client no
  longer imports `sigmaCoverage` (which transitively bundled the whole
  template catalogue + ground truths via attack-map). The overlay
  moved server-side: `PUT /api/soc/sigma` overlays the analyst's
  saved-rule tags; the console fetches the matrix. Bundle greps for
  verdict data stay clean.
- Practice-start button: failed POSTs now surface the REAL error via
  the notification bell (HTTP status + server message, network error
  path) — no more silent dead clicks.

## Gates (all green, raw)

- `bun run lint` — 0 errors
- `bunx tsc --noEmit` — 0 errors
- `env -u DATABASE_URL bun test` — **1876 pass / 0 fail / 0 error**
  (164 files; v214 baseline was 1858 — +18 Batch 1 A7 tests)
- `bun run build` — clean (standalone + postbuild OK)
- U3 + v6011-exhaustive + v632 content-leak scans — 17/17 pass against
  the fresh client build; chunk grep: zero grading data in client JS
  (the remaining 'groundTruth' strings are the post-reveal badge code
  and the classify buttons' vocabulary)
- Secret scan across the 30 changed files: 21 matches, all false
  positives (security-scenario prose: 'password spray', 'token leak',
  field names, env-var reads). No credentials anywhere.
- A7 verification suite (`tests/batch1-seats-estates.test.ts`, 18/18):
  1. seeded ratio table SEED=42, 200 unique/mode × 7 estate modes —
     band splits inside ±5pp everywhere, zero L3_DEEP in L1 seats,
     cooldown holds for every seat, refire exclusion pinned,
     TP/BTP/FP reported per seat (console output);
  2. packet completeness sampled across the whole catalogue — 100%
     baseline/ticket/>=2 pivots/enrichment/tier actions, zero
     verdict-phrase leakage;
  3. estate differentiation — >=3 distinct top-5 category profiles;
     estate-specific templates never serve outside their estate;
  4. distinct authentic sources in 200 rotating draws >= 20 (exact);
  5. placeholder regex over all templates × estates = 0 hits;
  6. public-wire spoiler greps (groundTruth/why/eventKind/covers) = 0;
  8. MITRE canon (0 T1562.*, 0 Defense Evasion, 0 Supply Chain
     tactic, v215-canonical IDs present);
  9. SLA floor model (never-backdated proof);
  10. estate-aware product labels + authentic-source preservation.

## Overlay v215

- Parts `btd-v215-part-00..04` (16,777,216 × 4 + 7,532,999 B), tar
  sha256 `434dbcdb61bd1c9937765d713f10d3d55ec9a3d37488888265f1eed74859e715`
  (74,641,863 B; full pins in `scripts/fetch-overlay.mjs`, shebang
  preserved). All five parts + the concatenated tar re-downloaded
  from the live site and byte-verified before push.
- v214 stays on the transport as the rollback generation (v213
  dropped — two-generation policy).
- Pre-flight: fresh `git clone` of main `12a7eb6` + this push's
  repo-tracked delta + the v215 overlay merge produces a tree
  byte-identical to the gated workspace (1235 files, 0 byte
  differences; only expected runtime / non-tracked artifacts differ:
  db/custom.db, .next, node_modules, bun.lock, tsconfig.tsbuildinfo).
- Post-push byte-verification: the pushed `scripts/fetch-overlay.mjs`
  re-derived mechanically from the overlay original + the exact pin
  edits = byte-identical (transcription-clean); the pushed state
  route = the overlay's gated copy, byte-exact.

## Repo files updated by this push

- `scripts/fetch-overlay.mjs` — v215 pins (shebang preserved).
- `src/app/api/soc/state/route.ts` — the seat/estate lane: every
  stateless request carries `?seat=` + `?estate=` (params or
  x-btd-seat/x-btd-estate headers), last-write-wins server-side, the
  active lane rides `feed` in the response (repo-tracked, so the
  checkout must win over the overlay).
- `DEPLOY-v215.md` — this record.

## Verification checklist (post-deploy)

- Vercel auto-deploy READY; runtime logs show `[fetch-overlay] v215`
  boot lines on the build, zero new runtime errors, no P2021.
- `/api/soc/state?seat=L1_60_40&estate=bfsi` returns queue with
  tierBand + companyEstate honored (stateless lane switching).
- Triage: control bar visible; Case File tab renders the packet;
  Context tab shows tickets WITHOUT the covers chip; SLA chips start
  at fresh clocks after a new session; practice-start failure paths
  surface in the bell.
- Sigma Console coverage matrix loads from the API (PUT overlay).
