# ROADMAP.md — Prioritized Future Work

> **PROJECT CLOSED — 2026-11-11.** The user's waiting list is empty: every update and upgrade requested since the beginning of the project has been delivered (v1 → v38 feature program incl. the Academy 5.0–6.3 curriculum program, Interview Room voice panels, Operational Console UI pass, Investigation School, Cold Case archive, Daily Challenge, calibration training, ATT&CK heatmap, live intel fan-out, VM v2, and the 7-track / 152-lesson full-book curriculum).
> **POST-CLOSE HOTFIX v39 (2026-11-11, user bug report):** "transcription unavailable" after long spoken interview answers — root cause was the upstream ASR's hard 0–30 s file limit; fixed with a four-layer segmented-ASR upgrade (server silence-aware WAV splitting ≤ 28 s, sequential per-segment ASR + retry, AudioWorklet/adaptive-VAD recorder with pipelined in-flight segmentation, room orchestration with progressive captions). Verified: suite 238 pass, live E2E transcribed a 75.1 s answer in 3 parts word-perfect. Certification at closure (`33507a3`): **bun test 231 pass / 0 fail** (12,012 expect calls, 10 files) · **lint 0 errors** · **tsc --noEmit clean** · **production build green** (26 API routes) · **curriculum audit 152/152 lessons, 0 mismatches, 0 duplicate IDs, full 13-segment coverage** · live smoke (app / state API / engine proxy all 200). Remaining entries below (R7, R8, R11, R16, R17–R20) are **optional inspection suggestions that were consciously superseded or waived** — they are not owed work; the product shipped past them (e.g. R12 seeded determinism exists where it matters: exam-balance, daily, interview bank; R15 shift debrief shipped as the `/api/soc/aar` After-Action Report).
> **POST-CLOSE HOTFIX v40 (2026-11-11, second user bug report):** "transcription came back empty — type or re-record your answer", plus two product demands: grading must not expect book word-to-word answers, and the voice should feel like talking to a high-end AI human. **Root cause (measured, not guessed):** the upstream ASR service sits on a strict quota — ~2 rapid calls, then 429 "Too many requests" for several minutes (sustainable cadence ≈ 1 call/45 s; TTS and LLM sit on separate buckets). The v39 in-flight pipeline fired one ASR call per 12–26 s part WHILE the candidate was still speaking, so a 60 s answer burned 3+ calls in a minute, tripped the quota mid-answer, and every part after it 429ed → empty text. **The v40 fix (three coordinated layers):** (1) **quota-aware mic process** — the recorder now records the WHOLE take locally and uploads it ONCE after the candidate stops (zero ASR traffic during speech; no-speech takes are detected client-side and never waste a quota slot); (2) **global ASR quota manager** (`lib/soc/asr-quota.ts`) — every ASR call in the server funnels through one token bucket (capacity 2, refill 1/45 s) with exponential 429 cool-down (60→120→240 s) and serialized acquisition; the transcribe route splits long takes server-side into ≤ 28 s parts, paces them through the bucket, returns a parts {total, done, failed} contract, and surfaces quota exhaustion as `ok:false code:'quota'` so the client KEEPS the recorded audio and offers one-tap "Try transcription again" (no re-recording); (3) **semantic grading + human conversation** — the AI panel is now instructed that paraphrases/synonyms/analogies/war stories earn FULL credit, only missing CONCEPTS lose points, and ASR-transcript artifacts (filler words, homophones) are ignored; ONE merged LLM call per answer returns score + coaching + a spoken ACK that references what the candidate actually said + the follow-up probe (was 2 calls); the offline fallback scorer gained stemming + a 36-group security-domain synonym table (`lib/soc/interview-match.ts` — "the bad guy moved sideways" hits "lateral movement"); short conversational leads are spoken before same-round questions. **Verified:** suite **251 pass / 0 fail** (13 new tests: quota manager via virtual clock, concept matching, paraphrase-vs-textbook parity, parts contract) · lint 0 · tsc clean · build green · **live E2E on real services:** a 92 s spoken answer → 4 quota-paced parts, all transcribed (93.8 s total, coherent 1412-char transcript incl. an ASR homophone the grader is told to ignore), and an LLM-written spoken-style answer with filler words ("Um, the red team is like the hacker trying to break into your house…") scored **85 — no follow-up** — with a human ack referencing the candidate's analogy. Quota findings documented in `scripts/probe-asr-limits.ts` / `probe-asr-recovery.ts` / `probe-quota-buckets.ts`.

> Built strictly from findings in this inspection (2026-11-04, git `d9535e1`). "Mandatory" = correctness/security/regression risk; "Optional" = product enhancement.
> **UPDATE 2026-11-04 (post-fix pass): R1, R2, R4, R6 and R9 are DONE** — verified by `bun test tests/` (106 pass incl. `training-api.test.ts`, `evidence-consistency.test.ts`, `siem-query.test.ts`), `npm run lint` → 0 errors, `npm run build` passing with `ignoreBuildErrors` removed, and a live browser check of the terminal `query` command and a phish-to-c2 campaign (shared payload hash, campaign clock, C2 DNS resolving to the attacker IP).
> **UPDATE 2026-11-06: R3, R5, R10, R13 and R14 are ALSO DONE** — R3 ingest gate (`SOC_INGEST_TOKEN` + `x-soc-ingest-token` header, constant-time compare, unset = local-dev open) with `tests/ingest-auth.test.ts`; R5 verified already guarded (`engine.ts` completeScenario rejects non-active instances before any DB write); R10 level-aware hints (L1 directive "Start here" scaffold / L2 baseline / L3 Socratic reframes) with route-level contract tests; R13 verified by audit script — all 90 templates reachable via category filters; R14 verified already wired (recommendation banner one-click starts a skill-filtered scenario). Suite now 125 pass.
> **UPDATE 2026-11-06 (v31): INTERVIEW ROOM — LIVE VOICE PANELS shipped** (user-selected feature, "make it more advanced"): L1/L2/L3 face-to-face interviews with a speaking AI interviewer (TTS per-level persona) and spoken candidate answers (mic capture → VAD auto-submit → ASR → editable transcript → AI grading; typed fallback always available). 119-question bank (L1 55 / L2 36 / L3 28; 61 from the user's own two study guides + 58 field-tested) ramping basic → advanced per session; weak answers (<85) earn a spoken AI-generated follow-up probe (canned track probes offline); every run persisted to `InterviewRun` with per-track report + shareable result card. Routes: `/api/soc/interview/room|voice|transcribe`. Tests: `tests/interview-room.test.ts` (23 — bank integrity, builder, WAV utils incl. TTS-chunk concat, full API contract incl. leak scans). Suite now 180 pass. Bank material (goodAnswer/rubric) is server-only by construction — the client bundle imports none of it.
> **UPDATE 2026-11-06 (v31.1): TECHNICAL-ROUNDS FRAMING + VOICE/FLOW POLISH shipped** (user feedback: "round 1 basic, round 2 midlevel, round 3 advance — this is how a technical interview happens", "voice of the question asker needs improvements", "the reply is still like typing"): (1) level choice re-framed as **Technical Round 1 · Basic / Round 2 · Mid-Level / Round 3 · Advanced** with round-segmented progress chips + round counters, and difficulty bands spoken as round bridges ("Let us step it up — round two…") inside the same utterance as the next question; (2) **interviewer voice rebuilt from measurements** — all 7 TTS voices benchmarked on the same English line (RMS 0.05..0.12, pace 9.7..17.4 s, ASR round-trip 1.00), new persona picks `chuichui`/`xiaochen`/`kazi`, server-side **loudness normalization with a tanh soft limiter** (quiet xiaochen 0.050→0.099 RMS, no clipping, post-limit ASR still 1.00) + 260 ms breathing pauses between sentence chunks + rotating ack variants (4 per persona, never repeats); (3) **true voice-first flow** — a spoken answer now submits itself right after ASR (review textarea only for typed fallback / ASR failure / explicit "fix the transcript"), "You said" live caption on the candidate side, and a transcript re-grade path (`regrade:true`) so a misheard word can be corrected and re-graded without breaking the session. Tests 28 in `interview-room.test.ts`; suite 185 pass.
> **UPDATE 2026-11-08 (v32+v33): "OPERATIONAL CONSOLE" UI PASS shipped** (user feedback: "I don't get a feeling this is a professional website", cross-checked against four external AI design reviews). Two-layer fix. **v32 — structure:** top bar decluttered (raw NEW/OPEN/INC/MTTD/ACC counters and the engine-intensity segmented control removed from the chrome; intensity now lives in the sidebar Detection Engine box and the ⌘K palette); KPI tiles gained per-tile sparklines, movement pills vs the ~5-min-ago sample and target footers with explicit empty-state copy (MTTD renders "awaiting first detect→classify" instead of a bare "—"); the SLA watchlist was rebuilt as a **priority investigation queue table** (severity rail · detection · asset · owner · age · live SLA countdown badges, capped 3×Critical/2×High/1×Medium, rows deep-link to triage); the Daily Challenge was reframed as a quiet **Shift briefing** card (left accent stripe, no arcade banner); NotifBell render-phase setState crash fixed (side effect moved out of the `setOpen` updater). **v33 — "Flat Ops" material & color recalibration** (external reviews adjudicated; the proposed cobalt-`#2563EB` rebrand was **rejected** in favour of keeping the cyan identity, restrained): dark canvas is now **neutral graphite** `#0d1117`/`#161b22` with the brand-tinted cyan/blue radial glows deleted from `body::before`; **Liquid Glass demoted to floating chrome only** — `.glass-card`/`.glass` content surfaces are now solid with a crisp 1px border and a whisper of shadow, frosted glass survives solely on `.glass-pop`/`.glass-modal` (command palette, menus, modals, tooltips); the electric accent was desaturated one step **`#22d3ee` → arctic `#45c4d1`** across the dark ramp, chart inks, sparkline default and all hardcoded hexes, and is reserved for interaction (active nav, focus, primary action, live indicators); light mode re-anchored on the neutral slate ramp (borders `#dbe2e9`, canvas `#eef1f5`) so white cards separate cleanly; panel-header hairline gradients removed, Intel Drop and analyst XP bar de-gradiented, shared card radii tightened to 8px. Severity semantics, L1/L2/L3 level inks, Inter + JetBrains Mono unchanged. Verified: lint 0, tsc clean, `bun test` 185 pass, production build green, and full dark+light screenshot review of Command Center + Alert Triage (`scripts/v33-*.png`).

## 1. Critical correctness & security fixes — **Mandatory**

### R1. Close the ground-truth leak in training start responses — ✅ DONE (2026-11-04)
- **Fix shipped:** `engine.ts` now returns a sanitized `ClientScenarioInstance` (`sanitizeInstance()` — decisions map through `toDecisionDTO`) for `startScenario`/`startFromAlert`; raw `DecisionDef[]` never crosses the API.
- **Regression test:** `tests/training-api.test.ts` drives the REAL route handlers (`POST start`, `start-alert`, `decide`, `hint`, `GET state`, `GET catalog`) and deep-scans every JSON key for `correct`/`grading`/`alertGroundTruth`/`hintPenalty`.

### R2. Fix the 5 lint errors (`react-hooks/set-state-in-effect`) — ✅ DONE (2026-11-04)
- **Fix shipped:** render-adjust pattern for palette reset (`interaction.tsx`), rAF-scheduled setState for Confetti + rank-up (`interaction.tsx`, `soc-app.tsx`), typewriter no longer resets state in the effect body. `npm run lint` → 0 errors; palette/confetti/typewriter verified in browser.

### R3. Gate `/api/soc/ingest` with a shared token (engine ↔ platform) — ✅ DONE (2026-11-06)
- **Fix shipped:** route requires `x-soc-ingest-token` to equal `SOC_INGEST_TOKEN` (constant-time compare) whenever the env var is set; unset keeps local dev open. `mini-services/soc-engine/index.ts` sends the header from its own env. Documented in `RUN-LOCALLY.md`.
- **Tests:** `tests/ingest-auth.test.ts` — no header → 401, wrong header → 401, matching header → 200, invalid payload with valid token → 400, unset → open.

### R4. Turn `typescript.ignoreBuildErrors` off — ✅ DONE (2026-11-04)
- **Fix shipped:** flag removed from `next.config.ts`; `npm run build` passes with type-checking enabled (verified).

### R5. Duplicate-`complete` guard (minor correctness) — ✅ DONE (verified 2026-11-06)
- **State:** `completeScenario()` rejects any instance whose status is not `active` BEFORE scoring or the DB write (`engine.ts`), so a second `complete` returns `{ok:false}` and inserts nothing.

## 2. Evidence integrity & scenario realism — **Mandatory (trust of the product)**

### R6. Evidence-consistency test harness — ✅ DONE (2026-11-04, supersedes the original spec)
- **Fix shipped:** `tests/evidence-consistency.test.ts` (20 tests). The GOLD-STANDARD campaign **phish-to-c2** is now genuinely coherent, not just asserted: `engine.buildCampaign()` threads ONE story ctx (victim host/user, one attacker IP/domain, one `dropperSha`) plus a campaign clock (`stageEventTs` per stage, ascending, ending before detection) through `buildAlert` → `buildEvidence`. Every stage's artifacts anchor on the same clock; `eventTime` = the stage's canonical time.
- **Also fixed along the way (all caught by the new tests):** C2/dropper DNS resolved to the victim's own IP (now the attacker IP); dropper beacon connected to itself (now `dst = attacker IP`); hardcoded `10.0.2.55` replaced with `ctx.intIP`; email purge list disagreed with the raw log `recipients=N`; EDR-log filehash could contradict `endpoint.files[0].sha256` (single `fileSha` per binary); 9 benign templates leaked the verdict label in analyst-visible `actions` ("Close as False Positive"); `pentest` leaked "Correct disposition: Benign True Positive" in `why`/actions; attackTimeline/events/logs are now chronologically sorted by construction.
- **Universal invariants:** every template × every chain — parseable timestamps never after detection, sorted chronology, unique pids + resolvable parent refs, no grading meta in analyst-visible text.
- **Note (remaining, by design):** `queue.role` ('primary'/'chain'/'noise') is still shipped and displayed — a UI product decision, not a grading field.

### R7. Template version stamping for attempts
- **Why:** attempts store `scenarioKey` only; template edits silently change what old reports refer to.
- **Files:** `templates.ts` (export `TEMPLATE_VERSION`), `training/engine.ts` (stamp instance), `prisma/schema.prisma` + `db:push` (add `templateVersion` column to `TrainingAttempt`), report display.
- **Acceptance:** existing rows read fine (nullable column); new rows carry version.
- **Risk:** SQLite migration — use `prisma db push` (project convention) with backup of `db/custom.db`.

### R8. Containment answer-set exposure (design decision)
- **Why:** `alert.actions` (shipped pre-answer) *is* the `containment-select` answer.
- **Current state:** documented in API_AND_DATA_MODELS §4.2; scenarios are "meant to be solvable", so this is a product call.
- **Options:** keep (document) or order-shuffle/redact until the containment step is active.
- **Files:** `store.ts redactAlert`, `decisions.ts:288-329`.

## 3. Core investigation & query functionality — **High value**

### R9. Make the SIEM terminal queries real (bounded) — ✅ DONE (2026-11-04)
- **Fix shipped:** `src/lib/soc/shared/siem-query.ts` — a dependency-free bounded SPL-style engine over the generated alert events (field ops `= != > < >= <=`, quoted keywords, `index=` aliases, `stats count|dc|sum|avg|min|max [as] by`, `where`, `sort`, `head`, `tail`, `dedup`, `table`, `fields`). Hard caps: 500 chars, 6 stages, 200 rows, 50 groups; descriptive errors; no eval; grading meta structurally unreachable (row allowlist).
- **Wired:** `terminal-view.tsx` `query`/`spl` command + help + quick chip (client-side over the live store — the redacted client alerts cannot leak answers either).
- **Tests:** `tests/siem-query.test.ts` (20 tests) incl. bounds enforcement, error handling and a no-leak guarantee. Verified live in the browser: `query index=* | stats count by severity`.
- **Remaining (optional):** an `/api/soc/query` route + evidence-log-level search (the current surface covers top-level alert fields + rawLog text).

## 4. L1/L2/L3 training quality

### R10. Level-aware hints — ✅ DONE (2026-11-06)
- **Fix shipped:** `decisions.ts compileScript` now levelizes every decision's hints: **L1** gets an extra directive first hint ("Start here: open the {strongest unlocked} tab…" — navigational only, no verdict content); **L2** unchanged baseline; **L3** reframes directive openers as Socratic questions via a bounded rewrite map (unmatched hints pass through, so nothing new can leak).
- **Tests:** route-level contract tests in `training-api.test.ts` (L1 starter present + leak-free, L3 no directive openers, L2 untouched).

### R11. Same-scenario cross-level replays
- **Why:** currently level changes the template pool (no key fits all three); re-running "the same incident" at L2 after L1 is impossible — a missed teaching pattern.
- **Files:** `level-fit.ts` (add a `crossLevel` flag on candidates), `engine.ts pickScenarioKey`, Training Lab UI toggle.
- **Acceptance:** user can opt into "remap this scenario to my level"; evidence identical, script recompiled.

### R22. v31 Interview Room — live voice panels — ✅ DONE (2026-11-06)
- **Shipped (user request: "interview should be like an actual interview face to face, live voice talk, not typing"):**
  - **Question bank** `lib/soc/interview-bank{,-l1,-l2,-l3}.ts` — 119 questions: L1 screening 55, L2 panel 36, L3 deep-dive 28. Sourced from the analyst's own uploads (SOC L1 Interview Guide 98-Q → `guide`; SOC Analyst Playbook 45 scenarios → `playbook`) plus real-world panel questions (`field`: triage walkthroughs, queue prioritization, "what makes a detection good", Pyramid of Pain, ITDR, detection-as-code, purple-team design…). Every entry: spoken-voice prompt + goodAnswer + ≥5-stem rubric; difficulty basic/intermediate/advanced.
  - **Sessions** `api/soc/interview/room/route.ts` — `buildPanel(level, length)` picks Quick 4 / Standard 6 / Deep 8 with a fixed difficulty mix and no consecutive same-track repeats; answer → AI panel grading (strict persona rubric, SCORE/VERDICT/NOTE protocol) with deterministic keyword-rubric fallback offline; **scores < 85 earn one follow-up probe** (AI-generated from the candidate's own words; canned track probes offline), follow-up grading merges 0.65·first + 0.35·second (+4 recovery bonus); finish persists `InterviewRun` + per-track report + verdict + share card.
  - **Voice I/O** `api/soc/interview/voice` (TTS: per-level persona voice, sentence-boundary chunking at the 1024-char limit, server-side WAV concatenation, LRU cache for instant repeats) and `api/soc/interview/transcribe` (ASR: base64 WAV → transcript). Client `components/soc/interview/voice.ts`: `useInterviewVoice` (speak/stop/barge-in, hard-fail → subtitle-only mode) and `useVoiceRecorder` (getUserMedia → ScriptProcessor → zero-gain sink (no echo) → RMS meter + VAD auto-stop after 2.6 s silence → 16 kHz downsample → client WAV encode; mic denied → typed fallback, never hangs).
  - **v31.1 voice quality (measured, not guessed):** all 7 SDK voices benchmarked on the same line — RMS 0.050 (xiaochen) to 0.123 (chuichui), pace 9.7 s to 17.4 s, all 1.00 ASR round-trip. Persona picks: L1 `chuichui` @1.05 (energetic lead), L2 `xiaochen` @1.0 (only low-pitch voice, F0 ≈ 117 Hz — fits Marcus; quietness fixed server-side), L3 `kazi` @0.98 (deliberate principal). `normalizeWavLoudness()` in `interview-wav.ts` gains every line to target RMS 0.10 with a **tanh soft limiter** (knee 0.5·cap) so high-crest-factor quiet voices reach full loudness without clip distortion — xiaochen 0.050→0.099 RMS, intelligibility unchanged (ASR 1.00 after limiting); sentence-boundary chunk splits get a 260 ms breathing pause in the concatenated stream; `ackVariants` (4 per persona) rotated deterministically per answer so the interviewer never repeats the same acknowledgement.
  - **v31.1 voice-first flow:** a spoken answer auto-submits the moment ASR returns (the review textarea is now only the typed fallback / ASR-failure path / explicit transcript fix); live "You said" caption on the candidate side while the panel grades; **transcript re-grade** — "Misheard a word?" opens the editor pre-filled and resubmits with `regrade:true` (server replaces the graded record, clears a stale pending follow-up, and a correction scoring < 85 earns a fresh probe); difficulty bands render as **Round 1 · Warm-up / Round 2 · Core / Round 3 · Deep dive** legend + segmented progress chips, and stepping up a round is spoken ("Let us step it up — round two, the core of the role.") in the same TTS utterance as the next question.
  - **Room UI** `components/soc/interview/interview-room.tsx` — technical-round level cards + length picker → live stage (persona avatar with speaking animation, typewriter subtitles, track/difficulty/source chips, pulsing mic orb driven by live RMS), voice-first answer flow (auto-submit + "You said" caption; typed review only as fallback/fix), graded card (score + panel feedback + "what a strong answer contains" + transcript re-grade affordance), follow-up card, live transcript, final report (verdict, per-track bars, share card copy, confetti ≥ 70). `interview-view.tsx` is now a two-tab shell: **Voice Panels** + **Record Grill** (v30 text grill, unchanged).
- **Leak discipline:** prompts cross the API; `goodAnswer` only AFTER grading; `rubric` never. The client bundle imports NO bank module (length options duplicated client-side) — grading material cannot ship in client JS.
- **Tests:** `tests/interview-room.test.ts` (28) — bank integrity (unique ids, rubric ≥ 5, per-level minimums, guide/playbook/field mix), builder (composition, ramp, seeded determinism), rubric scorer, WAV header/concat/downsample + TTS chunking + **loudness normalization (soft-limiter lift, peak safety, pause bytes)**, and the full route contract (start/answer/followup/skip/finish + persistence + history + leak scans + **ack rotation source + re-grade semantics**; AI forced off under `NODE_ENV=test` for determinism). Verified live in-browser: full 6-question L1 panel E2E with real AI grading (85/100 on-topic, off-topic answers correctly scored down + probed), verdict report, history persistence, mic-fail → typed fallback.

## 5. Replayability & scenario variation

### R12. Seeded generation mode (optional)
- **Why:** unseeded `Math.random()` blocks reproducible tests, bug reports ("I got this weird scenario") and replays.
- **Files:** `ids.ts` RNG helpers (accept seed), `engine.ts` (selection hash → seed).
- **Acceptance:** same seed → identical evidence + options; default remains random; tests use seeds.

### R13. Grow the benign set into `templateKeys` — ✅ DONE (verified 2026-11-06)
- **State:** audit script (`scripts/audit-r13-benign-reach.ts`) confirms **0 unlisted templates** — every one of the 90 keys is reachable through `TRAINING_CATEGORIES` (directly or via a chain).

## 6. Adaptive learning & recommendations

### R14. Weakest-skill drill generator — ✅ DONE (verified 2026-11-06)
- **State:** the Training Lab recommendation banner ("Recommended for you — targeted at your weakest skills") one-click starts `recommendNext()`'s skill-filtered selection via `start(r.selection)`; the engine honors the `skills` filter when picking the template.

## 7. SOC Shift debrief & reporting

### R15. Shift debrief artifact
- **Why:** shift mode ends with a `summary` decision, but there is no persistent handover note (a real SOC staple the exams teach).
- **Files:** `decisions.ts` shift branch (collect per-item classifications), new action `shift-debrief` persisting a report row (reuse `LessonProgress` or new model), dashboard link.
- **Acceptance:** after shift, Career shows the debrief with queue stats; survives restart (persisted).

## 8. L3 hunting & detection engineering

### R16. Detection-gap feedback loop
- **Why:** `tune`/`rule-review` decisions grade against static options; a real "gap" narrative (the noise templates that evaded rules) would teach detection engineering properly.
- **Files:** `decisions.ts` detection branch, `ioa.ts`, new report section listing which NOISE templates the "current rules" would miss.
- **Acceptance:** detection-mode report names ≥1 evaded benign/FP template and links its rule card.

## 9. Performance, accessibility, UX polish — **Optional**

### R17. Reduce lint relaxation + enable React hooks rules fully (after R2).
### R18. Accessibility pass on the triage workspace (keyboard nav through evidence tabs, focus rings — current custom interactions rely on hover).
### R19. Virtualize the alert queue >100 items and the academy exam list.
### R20. Clean unused dependencies (`next-auth` either wire up per S1 or remove; drop `@dnd-kit/*`, `@tanstack/*`, `@mdxeditor/editor`, `docx`, `framer-motion`, `next-intl`, … — install-time only, zero runtime cost).
### R21. Update stale docs/comments — ✅ DONE (verified 2026-11-06)
- `RUN-LOCALLY.md` now documents engine startup AND the `SOC_INGEST_TOKEN` shared secret; `templates.ts:3` header already reads 90; `academy-tracks.ts` no longer exists (reorganized into `academy-exam-meta.ts` etc.); `soc-client.ts` proxy comment is accurate (`/engine/` → 127.0.0.1:3004).

## Suggested order

```
Sprint 1 (safety):  R1 → R2 → R5 → R4 → R21   ✅ done except R21
Sprint 2 (trust):   R6 → R7 → R3 → R8         ✅ R6, R3 done; R7, R8, R21 open
Sprint 3 (depth):   R9 → R10 → R11            ✅ R9, R10 done; R11 open
Sprint 4 (loop):    R14 → R15 → R12 → R13 → R16   ✅ R14, R13 done; R15, R12, R16 open
Continuous:         R17-R20 polish             open
```

Each item above is sized to be one focused PR with its own tests; none requires a schema change except R7 and R15 (both additive, `prisma db push` with a `db/custom.db` backup first).

## 10. v41 — AI everywhere (2026-11-11)

### R22. Platform-wide AI layer — ✅ DONE (verified live 2026-11-11)
- **Why:** AI existed in only 4 spots (interview room, triage mentor, threat radar, world-watch); every other surface was static/rule-based.
- **Built:** shared LLM service (`lib/soc/ai.ts`: quota bucket + cache + timeouts + JSON mode), 9-task registry (`lib/soc/ai-tasks.ts`, server-side context + deterministic fallbacks), one gateway (`POST /api/soc/ai`), and 9 new surfaces: dashboard AI briefing, academy AI tutor + study plan, hunt AI hypotheses, incident + AAR AI narratives, vulns AI executive brief, career AI roadmap, terminal NL→query builder, and the global ⌘J AI Copilot.
- **Acceptance:** 25 new tests (`tests/ai-v41.test.ts`); live E2E — every task returned `source: ai` with grounded output; verdict-leak scan green; full suite 276/276; lint/tsc/build clean.

## 11. v42 — AI everywhere, phase 2 (2026-11-12)

### R23. The remaining 8 surfaces get AI — ✅ DONE (verified live 2026-11-12)
- **Why:** after v41, 8 high-value surfaces were still static: Sigma Lab, Mail & Malware, IOA Detections, Network Monitor, Playbooks, Cold Cases, Frameworks, Home. Each is a natural AI coaching moment in the SOC training loop.
- **Built (same v41 recipe — server-side context, house prompt, clamped JSON, deterministic fallback, quota/cache/timeout through `lib/soc/ai.ts`):**
  - `sigma-review` — Sigma Lab **AI rule coach**: reviews the trainee's YAML against the exercise goal; Socratic by contract (prompt hard rule + fallback assert: it never writes the corrected detection block or solution values).
  - `mail-analyst` — Mail & Malware **AI email analyst**: per selected message; `buildMailDigest()` ships headers + SPF/DKIM/DMARC + attachments/URL verdicts + detonation with verdict fields (groundTruth/why/actions) stripped — same discipline as `buildAlertDigest`.
  - `ioa-tuning` — IOA Detections **AI rule-pack tuner**: reads the analyst's localStorage rule modes + fire telemetry + confirm rates; evidence-based only (noisy → quiet, unjudged → verdict-first, never aggressive to "catch more").
  - `network-analyst` — Network Monitor **AI traffic analyst**: client-parsed wire digest (top talkers/DNS/IDS/IOC sightings — all derived from the engine log stream client-side, so the payload carries the digest).
  - `playbook-advisor` — Playbooks **AI SOAR coverage advisor**: server-side catalog ↔ live open-queue matching, covered pairs + honest gaps.
  - `coldcase-review` — Cold Cases **AI case consultant**: verdict-safe snapshot story (groundTruth/why/actions/triageGuide stripped before the prompt; the UI's "unsolved TP" framing stays public).
  - `framework-tutor` — Frameworks **AI ATT&CK tutor**: per-technique plain-English + L1/L2/L3 on-shift usage + detection angles + where it runs live in the platform.
  - `home-guide` — Home **AI range instructor**: the "what should I do right now?" answer grounded in real progress (readiness, academy position, open criticals, cold cases, streak); first-timers get an onboarding arc.
  - Copilot upgrades: view-aware context blocks for mail (selected message), coldcase (archive), detections (rule pack), playbooks (catalog + open queue); suggested chips for all 8 surfaces; alertId now passed from mail too.
- **Leak discipline (tested):** mail digest and cold-case digest carry no verdict fields; sigma-review fallback provably contains no solution YAML (`detection:` block / `ParentImage` / `FromBase64String` scan).
- **Acceptance:** 18 new tests (`tests/ai-v42.test.ts`; registry 17 tasks, fallback quality, payload guards, leak scans, route contract); full suite **294/294**; lint 0; tsc clean; build green. **Live E2E:** all 8 tasks returned `source: ai` with grounded output (quota-paced; framework-tutor verified again after upstream cool-down — the graceful fallback in between was the designed degradation). **Browser E2E:** Home instructor (3-step clickable session arc), Detections tuner panel, Sigma Lab Socratic coach panel, Mail analyst panel with auth story — zero console/page errors.

## 12. v43 — shift-window auto-arm (2026-11-12)

### R24. Make Start/End Shift honest — ✅ DONE (verified live 2026-11-12)
- **Why:** the toggle looked like a stream switch but the engine streams alerts continuously — "Shift started — the alert stream is live" was misleading, and off-shift triage was invisible to the handover card and the AAR window (new users saw a 0/0 shift score after classifying alerts). The state itself had to stay: the AAR window, handover metrics, the career "3 shifts" gate and the Shift Survivor achievement all scope to it.
- **Built:** `autoArmShift()` (pure, exported, tested) — the shift window arms itself on the analyst's first classification, and the arming triage counts into the fresh window; manual start (clock in from minute zero) and end (handover summary + achievement) unchanged. Copy made honest across every surface: start message now describes the reporting window, triage feedback carries a `· shift window armed` suffix on the arming triage only, terminal `shift` help mentions auto-arm, dashboard handover card + Home step 04 + onboarding tour + AI briefing focus line aligned.
- **Acceptance:** 4 new tests (`tests/shift-window.test.ts`, pure logic — no DB writes); full suite **298/298**; lint 0; tsc clean; build green. **Live E2E:** off-shift classify → `shift window armed — triage logs to handover` suffix, window active with 1/1 counted; `shift end` → `Shift ended — 1/1 correct triages this shift.`

## 13. v44 — link-analysis graph, major upgrade (2026-11-12)

### R25. Entity graph: from unreadable hairball to a real link-analysis tool — ✅ DONE (verified live 2026-11-12)
- **Why:** the v33 canvas labeled every alert with its full `ALR-…` id at 9px — in a busy pool (~100 alerts) the graph was an unreadable hairball (user report with screenshot). Rebuilds also rescrambled positions on every new alert and the rAF loop never slept.
- **Built:** full rewrite of `entity-graph.tsx` + a pure, tested model (`lib/soc/entity-graph-model.ts`):
  - **Readable labels** — entity VALUES (hostnames/IPs/domains) in monospace with dark backing strokes and cyan ×N degree badges; alert ids only when zoomed in (severity-colored short suffixes); degree-1 stragglers label on hover only; **collision-aware declutter** — labels claim rectangles, overlapping/edge-clipped ones drop, most-shared entities claim first.
  - **Camera** — cursor-anchored wheel zoom (35–300%), drag-to-pan, node dragging with sim re-heat, double-click/button reset, +/− touch controls, live zoom % readout.
  - **Hover neighborhoods** — dim everything else, light the entity's alert cluster in its type color, rich tooltip (entity: type + degree + up to 3 alert TITLES; alert: severity + status + title + "already in an incident").
  - **Legend + chips** — entity-type filter chips (toggle node types on/off), "top shared" pivot chips (`value ×N`) in readable DOM text above the canvas.
  - **Stable + efficient** — positions carry over across rebuilds (no scrambling on new alerts), simulation freezes when settled (no idle CPU), render only when dirty.
  - **Incident-aware** — alerts attached to an incident wear a dashed cyan ring: a ringed cluster is reported, a big ring-less cluster is a campaign still brewing.
- **Acceptance:** 7 new tests (`tests/entity-graph.test.ts` — bipartite degree, caps, type filtering, incident flags, fallbacks, position carry-over, adjacency symmetry); full suite **305/305**; lint 0; tsc clean; build green. **Live E2E (Playwright + VLM review):** pool + zoomed + panned + filtered screenshots reviewed — labels readable, no collisions, no edge clipping, alert ids appear on zoom; interaction probe — hover tooltip carries full alert story, click pivots to the triage workspace; zero console errors.
