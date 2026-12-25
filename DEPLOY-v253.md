# DEPLOY v253 — AI MODEL FLEET UPGRADE: DUAL-PROVIDER TALK-BACK LADDER, NVIDIA VOICE FAILOVER, ALERT-GENERATOR FAMILIES, LANDING REDESIGN, GATES FULLY GREEN

- Date: 2026-12-25 (Asia/Shanghai)
- Status: **SHIPPING in the git push this record rides.** Builds directly
  on the owner's v227–v252 work (remote main was 31 commits ahead of the
  sandbox after the v226 full-tree push; this session fast-forward-synced
  the sandbox to `2331f65`, verified 100% parity, then layered this work
  on top).
- Deployment deliberately NOT touched ("leave deployment from now"):
  production stays v223 `dpl_5qoDBGXc` (READY) until the owner ships from
  GitHub.

## What ships

1. **Dual-provider talk-back ladder (`src/lib/soc/ai.ts`)** — every model
   feature (all 25 gateway tasks: briefing, copilot, professor,
   quiz-coach, alert narratives, handover writer, … — plus the voice
   tutor's spoken answers) now runs a two-rung provider ladder: ZAI GLM
   (`glm-5.3` teach / `glm-4.5-air` fast) first, then **NVIDIA Nemotron
   reasoning** when `NVIDIA_API_KEY` is configured, before the
   deterministic task fallback fires. Semantics preserved exactly: the ZAI
   error still drives the 429 bucket + one retry; a NVIDIA success inside
   the failed attempt short-circuits the retry. Provider stats (counts
   only, never prompt content) exposed via `aiProviderStatus()`.
2. **NVIDIA voice failover (`src/lib/soc/nvidia.ts` + 4 routes)** —
   - `nvidiaChatText` (ladder rung 2, task prompts pass through verbatim),
   - `nvidiaAsrTranscribe` (Parakeet CTC via the OpenAI-compatible
     `/audio/transcriptions` endpoint) wired as rung 2 in
     `/api/soc/tutor/ask` + `/api/soc/interview/transcribe`,
   - `nvidiaTtsSynthesize` (Magpie TTS via `/audio/speech`, RIFF-checked)
     wired as rung 2 in `/api/soc/tutor/voice` +
     `/api/soc/interview/voice` (browser speechSynthesis stays the final
     honest fallback),
   - all env-gated (`NVIDIA_ENABLE_ASR` / `NVIDIA_ENABLE_TTS`), honest
     `not-configured` no-ops when unset — local/test behavior unchanged.
3. **Voice health report v253 (`/api/soc/interview/voice-check`)** — now
   reports the chat ladder (primary/fallback/fallbackConfigured/
   lastServed/calls/ok) and per-channel NVIDIA fallback states, so the UI
   can show which models are actually connected.
4. **Alert generator: three new burst families
   (`src/lib/soc/shared/intensity.ts`)** — `identity-risk-wave`
   (impossible-travel / cloud-suspicious-login / mfa-fatigue),
   `c2-callback-cluster` (c2-beacon / dga-callback / nonstd-port),
   `exfil-rush` (data-exfil / fw-exfil-volume / mass-download). Existing
   template keys only; families stay seat-filtered + estate-filtered by
   the deterministic feed (an ineligible mix simply draws fewer members).
5. **Landing major UI/UX upgrade (`src/components/soc/auth-wall.tsx` +
   `src/app/canva-dynamic.css`)** — on top of the owner's v251/v252
   design: an honest stats band (21 modules · 7 course tracks · 80+
   lessons · 2,300+ automated tests — all verified numbers), the full
   21-module grid grouped Operations/Intelligence/Process/Learn, an
   "AI mentor that teaches, never spoils" band (Speak/Ask/See/Think cards
   with the honest key-gated note), and a three-column footer.
   Auth handlers, provider gates and return paths untouched.
6. **Real product bug fixed (`src/lib/soc/shared/guide-script.ts`)** —
   `firstPivotLabel` crashed with a TypeError when a packet existed
   without pivots, killing the whole classify/debrief flow
   (proof-board-v233 gate test caught it). Deep-safe access added to
   `buildGuideServer` (pivots/baseline/intake/enrichment).
7. **Test-suite repairs (stale tests vs deliberate owner product
   decisions; zero shipped-guarantee weakening):**
   - `audit-fixes-v229` db-ensure mock upgraded for the v230 batch-5
     trust-but-verify gate (emulates recorded migrations + visible
     tables; savepoint ladder still asserted).
   - `v199-admin-gate` byte pattern updated to the v233 proof-gated
     classify case (invariant strengthened: classify carries the proof
     gate and NO admin gate).
   - `v220-parity-gate` S-51 updated to the v248 decision (version label
     removed from the settings drawer, identity kept in code comments);
     P-05 scoped to the Mail module (the shipped proof-board legitimately
     mentions the priced guide API ladder).
   - `v221-live-ops` L5 updated to the v242 opt-in-only heads-up doctrine
     (`setEnabled(raw === 'on')`).
   - auth-wall guest-note copy/class renamed invite-note (the v230 guard
     scanning client components for "guest" is respected again — the
     owner's v252 note tripped it).
8. **Lint repairs (pre-existing from v227–v252):** FrontLoader arms via
   rAF (react-hooks/set-state-in-effect), back-link uses `next/link`
   (no-html-link-for-pages), proof-board keeps the latest onChange in a
   ref via effect (react-hooks/refs).
9. **README** — NVIDIA voice model overrides documented + the v253
   provider-ladder section.

## Gates (on the exact ship tree)

- `eslint .` — **0 errors, 0 warnings** (3 pre-existing errors repaired)
- `tsc --noEmit` — **0 errors**
- `bun test` — **2418 pass / 0 fail** (16 new tests in
  `tests/ai-provider-ladder-v253.test.ts`; 7 stale/pre-existing failures
  repaired — this run is fully green, better than the v226 record's
  2345/0 on a smaller tree)
- `npm run build` (normalize-tree → ensure-seed → next build →
  postbuild-standalone) — **success**; production smoke test: `/`,
  `/login`, `/signup`, `/api/v1/health` all 200; new landing sections
  render server-side (stats band, module grid, AI mentor band, footer)

## Honesty ledger

- NVIDIA ASR/TTS rungs are implemented against the OpenAI-compatible
  NVIDIA endpoints and are **env-gated OFF until the owner sets
  `NVIDIA_API_KEY` (+ the per-feature switches)**; unprobed upstreams
  degrade as hard errors → the honest fallback chain, never fake output.
- Vercel deployment untouched; Canva design references remain Phase 2.
- The GitHub PAT used for this push was pasted in chat by the owner —
  **revoke/rotate it after use** (recommended at every ship since v226).
