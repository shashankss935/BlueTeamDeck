# PersonaPlex + Nemotron voice in BlueTeamDeck

BlueTeamDeck uses **both** NVIDIA voice paths:

| Path | What it is | Where it runs |
| --- | --- | --- |
| Nemotron voice stack (live default) | Parakeet ASR → Nemotron LLM (`NVIDIA_VOICE_MODEL`, default `nvidia/nemotron-3-ultra-550b-a55b`) → Magpie TTS, browser speech fallback | Hosted NVIDIA API via server-only `NVIDIA_API_KEY` |
| PersonaPlex (optional full-duplex) | NVIDIA PersonaPlex 7B speech-to-speech, listens + speaks simultaneously, persona + voice control | **Self-hosted GPU server only** — gated weights, no hosted API-key endpoint |

PersonaPlex code: https://github.com/NVIDIA/personaplex
Model: `nvidia/personaplex-7b-v1` (Hugging Face, license-gated)

## Enable PersonaPlex

1. On a GPU host (A100/H100-class recommended), clone the repo:
   `git clone https://github.com/NVIDIA/personaplex`
2. Log in to Hugging Face and accept the PersonaPlex model license
   for `nvidia/personaplex-7b-v1`.
3. On the GPU server only, set `HF_TOKEN` (never in chat, never in
   the browser, never committed to Git).
4. Install and run the PersonaPlex/Moshi server per the repo README,
   behind TLS, and expose its WebSocket endpoint as `wss://…`.
5. In Vercel (Production + Preview), set:
   - `PERSONAPLEX_WS_URL=wss://<your-gpu-host>/<path>`
   - optional `PERSONAPLEX_VOICE=NATF0` (presets NATF/NATM/VARF/VARM 0–4)
   - optional `PERSONAPLEX_ROLE=mentor|interviewer|guide`
   - optional `PERSONAPLEX_PERSONA=<text prompt override>`
   - optional `PERSONAPLEX_API_KEY` if your GPU server requires one
     (server-side only; it is never sent to the browser)
6. Redeploy. The voice hub then offers PersonaPlex full-duplex mode;
   `GET /api/soc/voice/status` (signed in) shows configured state.

Until `PERSONAPLEX_WS_URL` is set and reachable, the UI honestly
shows PersonaPlex as not configured and voice uses the Nemotron
stack. Do not add model weights or large binaries to this repo.

## Learning-integrity rules (both paths)

- Guide OFF / Solo / Certification: zero hints, suggested actions,
  or AI coaching before verdict submission — PersonaPlex sessions
  are not started for coaching in that state.
- No verdict/disposition reveal before submission.
- AI output is labelled enrichment, with provider shown
  (`nvidia` / `zai` / `deterministic` / `guide-off`).

## Nemotron across the project

Nemotron is the primary AI provider for Copilot, voice Q&A, guide
help, interview coach, academy explanation/practice, investigation
debrief, closure/handover writing, alert/log summarisation, AAR and
career feedback (all `runAiTask` tasks funnel through `aiChat`).
Vision stays on Nemotron 3.5 Super VL (`NVIDIA_VISION_MODEL`),
deep reasoning on Nemotron 3 Ultra (`NVIDIA_REASON_MODEL` /
`NVIDIA_REASONING_MODEL`), voice on `NVIDIA_VOICE_MODEL`.
ZAI is a bounded fallback only; deterministic fallback is last.
