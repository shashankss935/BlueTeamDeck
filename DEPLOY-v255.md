# DEPLOY v255 — NVIDIA MODEL FLEET EXPANSION: CHAIN REGISTRY, INTER-MODEL FAILOVER, AI FLEET CHECK

- Date: 2026-12-25 (Asia/Shanghai)
- Status: **SHIPPING in the git push this record rides.** Builds directly
  on the owner's Nemotron-first chain (`1c76b59` — verified 100% parity
  with remote main before this session's work).
- Deployment deliberately NOT touched ("leave deployment from now"):
  production stays v223 `dpl_5qoDBGXc` (READY) until the owner ships
  from GitHub.

## Context: what the owner had already shipped (v253 → 1c76b59)

The owner connected NVIDIA via Vercel env vars and made Nemotron PRIMARY
everywhere: the ai.ts two-provider ladder (Nemotron-first, bounded ZAI
fallback, deterministic last), Parakeet/Magpie voice rungs ahead of ZAI,
PersonaPlex env-gated GPU voice, conversational intents first. The
remaining gap this release closes: **one env var = one model** — if the
single pinned Nemotron id 404s or degrades, every model feature fails
together, and there was no way to CHECK which models actually work.

## What ships

1. **The model registry (`src/lib/soc/nvidia-models.ts`)** — every
   capability resolves to an ORDERED CHAIN probed from the LIVE gateway
   catalog (GET /v1/models — 33 ids, anonymous, 2026-12-25):
   - chat deep: `nemotron-3-ultra-550b-a55b` → `nemotron-3.5-lightning-30b-a3b`
     → `nemotron-3.5-decision-8b`
   - voice chat (latency-first for the 12 s spoken-turn budget):
     `lightning-30b` → `ultra-550b` → `decision-8b`
   - vision: `nemotron-3.5-super-vl-120b-a12b` (the only hosted VL id)
   - ASR/TTS stay PINNED (`parakeet-ctc-1.1b`, `magpie-tts-multilingual`)
     — audio ids do not list in /v1/models and no hosted alternatives
     exist; env overrides unchanged.
   - Env contract: legacy single-id vars (NVIDIA_REASON_MODEL,
     NVIDIA_REASONING_MODEL, NVIDIA_VOICE_MODEL, NVIDIA_VISION_MODEL,
     NVIDIA_ASR_MODEL, NVIDIA_TTS_MODEL) keep working as CHAIN HEADS
     (existing Vercel config unchanged); NEW full-chain overrides
     NVIDIA_CHAT_CHAIN / NVIDIA_VOICE_CHAIN (comma-separated).
   - Broken-rung marking (the ai-model.ts v203 pattern, ported): a
     HARD error (404/403 class) retires an id in-process for one hour;
     quota/timeout/malformed never do (busy ≠ dead).

2. **Chain-walking chat core (`src/lib/soc/nvidia.ts`)** —
   `chatChainCall` walks the resolved chain per call: rung 1 answers →
   done; hard 404/403 → mark broken, next rung; quota (per-account) →
   stop the walk immediately (walking cannot help); the LAST rung's real
   error class propagates (timeout stays timeout, malformed stays
   malformed). `nvidiaReason`, `nvidiaChatText`, `nvidiaVoiceChat` and
   `nvidiaVisionAnalyze` all walk their chains; usage counters record
   PER MODEL, so the fleet surfaces show which rungs actually served.

3. **AI fleet check (`src/app/api/soc/admin/ai-fleet/route.ts`)** — the
   "are my models actually working?" surface: admin-gated (401
   anonymous / 403 learner), one 8-token probe per pinned chat+voice+
   vision id (4 ids, parallel, 15 s cap each, 3/min route throttle),
   honest per-model latency + ok/fail + reason, merged with the
   in-process per-model usage counters and the ZAI ladder stats. When
   NVIDIA_API_KEY is unset it reports not-configured with the resolved
   chains and spends ZERO upstream calls.

4. **voice-check v255** — the interview voice connection test now
   reports the full `nvidiaChains` block (chatDeep/voice/vision/asr/
   tts + currently-broken ids) instead of a single model per feature.

5. **Two pre-existing tsc errors fixed** (present on the owner's
   pristine 1c76b59 tree): the stale `aiProviderStatus` ladder literal
   type (`primary: 'zai'` vs the Nemotron-first flip) and the
   `voice/status` route's `session.reason` access without narrowing.

6. **Five stale tests repaired to deliberate owner decisions** (the
   v253 precedent — test-vs-code drift from the owner's latest pushes,
   confirmed failing on the PRISTINE tree before any v255 change):
   - `nvidia-v230`: usage-counter pins updated to chain semantics (8
     calls / 7 errors — one row per rung walked)
   - `voice-nemotron` hearing-check: ASR-normalized lowercase echo
   - `v131-professor`: "say that again" is a conversational `repeat`
     under the 1e06784 intents-first doctrine, and its handler
     re-speaks the live lecture part anyway (verified in voice-hub)
   - `personaplex-nemotron`: URLSearchParams `+`-encoding decode
   - `v129-voice-tutor`: grounding probe question now names a real
     glossary term (relevance-only doctrine grounds zero terms for the
     old phrase)

## Gates (on the exact ship tree)

- `eslint .` → 0 errors, 0 warnings
- `tsc --noEmit` → 0 errors (was 2 on the owner's tree — fixed here)
- `bun test tests/` → **2472 pass / 0 fail** (was 2467/5 on the owner's
  tree; +15 new v255 fleet tests)
- `npm run build` → exit 0 (full route table, standalone bundle)
- Production smoke: `/` 200, `/login` 200, `/api/v1/health` 200,
  `/api/soc/admin/ai-fleet` → **401 anonymous** (admin wall live)

## Post-ship operator notes

- To try more models: set `NVIDIA_CHAT_CHAIN` / `NVIDIA_VOICE_CHAIN`
  in Vercel env with any comma-separated ids from the catalog
  (candidates probed live: `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`,
  `nvidia/nemotron-3.5-bolt-e4b`, `z-ai/glm-5.3-flash` — all listed
  by /v1/models; note glm-5.3-flash is also reachable through your
  existing ZAI config, so it is left OFF the default chains).
- Check the fleet any time: sign in as ADMIN →
  `GET /api/soc/admin/ai-fleet` (or the admin console health view).
