# v67 — Full-Project Code Review: Findings & Fixes

Scope: complete reanalysis of the CyberRange SOC platform (~206K lines: `src/` 122K, engine 67K incl. deps, scripts/tests 17K). Method: three automated gates over every file (tsc, eslint, bun test), then four parallel deep-review passes (engine/runtime, domain libs, API routes, UI components), every HIGH claim re-verified by direct code inspection before fixing.

**Final gate state at commit time: `npx tsc --noEmit` → 0 errors · `bun test tests/` → 687 pass / 0 fail · eslint → 0 errors**

## Fixed (36 findings addressed)

### Correctness core
1. **pickBag stale-string bug (v66 regression, 2 failing tests)** — the anti-repeat title bag cached *resolved strings*, so a title baked with an earlier build's facts ("Hanoi, VN", "9 recipients") was served later against a fresh body saying otherwise. Rewrote `pickBag` (ids.ts) to shuffle **indices** and resolve through the current call's pool — title/body agreement is now structural. Added repro `scripts/repro-v66.ts`.
2. **44+ malformed JSON rawLogs** — missing commas (31× b4 + 31× the `}",""` variant), unclosed `ts` quotes (11× b3 + 30× across other batches), 2 missing closing braces (b2-meta), invalid JSON escapes (ransomware `\p`, admin-psexec `\a`), one concatenated-object log → ndjson (b1). New permanent gate `tests/rawlog-json.test.ts` builds every template ×4 and JSON-parses every JSON-presenting rawLog (incl. ndjson lines).
3. **Variant entity overrides contradicted evidence** — base variants replaced hostname/username *after* the description/rawLog were authored, so the entity graph pivoted on `fin-ws-14` while evidence named a different host. `applyVariant` now whole-word-rewrites drawn entities in description+rawLog (patch-authored fields win untouched; prose-like values are never touched).
4. **escalationTier scale mismatch** — store documents `1=Tier2, 2=Tier3/IR, 3=CSIRT`; tiers.ts read it as an escalation count, routing a Tier-2 escalation back into the L1 queue. Aligned tiers.ts (+ v65 test) to the store scale: 1→L2, 2→L3, 3→L3.
5. **SIEM terminal `index!=` never matched** — `slice(6)` kept the operator (`'=edr'`), so every negation silently returned zero rows. Slices after the operator; also fixed parseTerm storing the operator as `value`.

### Security / grading integrity
6. **Investigation grading keys shipped pre-verdict (HIGH)** — `stageEvents` put `finding: st.expectedFinding` (the literal grading answer) in plain-named fields; the public projections only strip `__`-prefixed keys, so any client could copy the perfect verdict. Renamed to `__stage`/`__finding`/`__detail`.
7. **Interview model answers returned before any answer (HIGH)** — GET session payload carried `goodAnswer` + rubric. Added `publicSession()` projection; the per-question POST feedback (post-answer reveal) keeps them by design.
8. **Mail-gateway action was a pre-classification verdict oracle (HIGH)** — quarantine/release/purge feedback says "this was/was NOT the malicious message" regardless of classification. Added the same classify-first gate containment uses.
9. **Client-supplied exam scores** — the action route's `quiz-complete` paid XP for any posted score; no UI caller exists (academy quiz/exam grade server-side). Removed the action.
10. **One-shot verdict TOCTOU** — two concurrent first-submits both passed the writable check. Now claimed atomically via `updateMany({ where: { id, verdict: null } })` before score records are written.
11. **GET executed case mutations** — prefetching `GET /investigation/open` minted blueprints + SimEvent worlds. GET now serves the scenarios catalog only (405 otherwise).
12. **Wrong seed world** — `kql`, `replay`, and export derived the world from a hardcoded/caller seed instead of the case's stored blueprint; all three now read the blueprint seed.
13. **Unauthenticated intel-key writes** — POST now requires `x-soc-admin-token` (timing-safe) when `SOC_ADMIN_TOKEN` is configured; stays open in the documented local-only default.
14. **Unlimited interview re-rolls** — regrade bypassed the one-shot gate without limit; capped at one re-grade per question (test updated to the new contract).
15. **Unbounded blueprint creation** — new unique seeds minted a blueprint + full SimEvent world each; capped at 500 per scenario key (429).

### UI state-integrity
16. **ActionsPane form state bled across alerts (HIGH)** — note/summary/severity/confidence persisted when switching alerts and could file alert A's closure summary into alert B. Both render sites now remount via `key={selected.id}`.
17. **IncidentDetail lessons/comment/AI narrative bled across incidents** — same `key={selected.id}` fix (both render sites).
18. **Investigations one-shot fields carried into the next case** — verdict/rationale/ticket/brief are now cleared on openCase/closeCase.
19. **Hunt journal draft + custom query leaked into the next hunt** — cleared in start/abandon/close.
20. **Confidence calibration distortion** — keyboard (1/2/3) and bulk classification hardcoded `confidence: 70`; keyboard now reads the live slider (`confByAlert`), bulk uses the documented default.
21. **Stale state poll could visually revert a just-completed action** — `refresh()` now carries an epoch guard against `act()` (skips wholesale snapshot replacement if an action applied mid-flight).
22. **Evidence permanently failed to load after a 200-without-evidence response** — `detailFetched` only cleared on network errors; now also cleared in the no-evidence path.
23. **HuntTab "copied ✓" timer cross-cleared between queries** — timer kept in a ref and cleared per copy.

### Data quality / economy
24. **Checklist XP faucet** — tick/untick/re-tick re-granted +1 XP and duplicated timeline entries; XP now grants only on an item's first-ever check.
25. **vmRiskAccept/vmFalsePositive XP not persisted** — both now call `persistProfile()` like every sibling reward path.
26. **Watchlist pin past the 60-row cap returned rows that were never stored** — `save` returns the persisted (sliced) set.
27. **SLA formatter rendered "1h 60m"** — rounds before decomposing.

## Verified clean by the review passes
Ingest auth (timing-safe, idempotent, fail-closed), seeding/RNG determinism, chain chronology, outbox retry/backoff math, public-feed allowlist, redactAlert, academy exam grading, transcript escaping, vuln/export (no traversal), entity-graph/kill-chain/campaign-plan/adversary-memory models.

## Backlog (found, triaged, NOT yet fixed — follow-up message to continue)

**Engine (all small, file:line verified):** (a) supervisor forces insecure-dev when only ONE of the two tokens is set (engine-supervisor.mjs:53-62) — require both or fail loud; (b) containment deletes pendingSteps before the victim lookup so `recordCampaignInterruption` never fires (soc-engine/index.ts:446-460) — capture victims first; (c) in insecure-dev the engine rejects platform tickets signed with the `'insecure-dev-secret'` fallback (index.ts:94 vs engine-ticket route) — verify against the same fallback; (d) supervisor wedges forever after a spawn *error* (child not cleared, 'error' doesn't always fire 'exit'); (e) outbox pending.jsonl rewrite is non-atomic (tmp+rename needed) and O(n²) under outage; (f) dead-letters are never re-driven and double-count on recovery; (g) alertSeq resets on engine restart → same-day ID collisions can drop alerts; (h) re-interrupted DAY2 campaigns reset their day counter; (i) activeChainMeta never pruned (slow leak); (j) resumed plans are consumed from disk before their steps fire (SIGKILL loses the campaign); (k) boot scripts hide supervisor launch failure + unbounded logs.

**Domain:** (a) ~40 more templates draw shared facts (counts/hosts/users) independently for title vs description vs rawLog (e.g. phish-campaign, malware-outbreak, fw-block-flood, password-spray, asrep-roasting, software-update-powershell) — hoist one const per fact like phishing-attachment/impossible-travel already do; entity helpers re-draw per call site; (b) two b1 templates have contradictory timelines (mfa-new-device-after-risk, aitm-session-theft); (c) evidence.ts DLP/insider branch fabricates reversed/malicious DNS evidence and independent facts (jitter, DDoS scale, entropy) — parse from rawLog like the bo/bi pattern does.

**API:** unauthenticated expensive AI/world-watch endpoints (per-IP throttle), ownership-less `?session=` interview lookup (in-memory IDs only), fallback dev secrets (`access.ts:65`, engine-ticket) — documented dev-mode trade-offs to gate behind a shared flag.

## Deployment state
The running stack still serves the v66b production build (site up, engine live — nothing broken). The v67 fixes are committed in source; rebuild + restart on a follow-up: `npm run build`, restart `npm start`, then `bun test tests/` + a browser pass.

Branch: `review/v60-v63` (main untouched). Commit: v67 review fixes.
