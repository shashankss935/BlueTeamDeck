# v256 VERIFICATION REPORT — BlueTeamDeck (raw evidence)

Local main: fe16b22 · Remote main: ccd0ef6 · Gates: eslint 0/0 · tsc 0 · 2516 tests 0 fail · production build OK

---

## A — Account & profile isolation

### A.1 — Separate every account completely ✅ VERIFIED
**Evidence:** `tests/profile-isolation-multiactor-v256.test.ts` (4 tests, pushed to remote): learner-1 banks 3 verdicts (2 correct, 1 wrong → streak resets, bestStreak=2), completes a lesson, earns XP. Learner-2/admin/guest all read zeros for every personal field. The profile ROUTE is session-scoped: each cookie serves only its own identity + record (verified through the real GET /api/soc/profile handler). Admin data never appears as learner/guest personal data.

### A.2 — Profile screen shows learner profile, no admin/shared stats ✅ VERIFIED
**Evidence:** `scripts/verify-profile-guest-v256.mjs` live click-through (26/26 pass, 0 console errors): learner Profile shows "Personal — this account only" banner, "Personal workspace record" panel starting honest-zero, "no verdicts yet on this account". No unlabeled shared-floor stats (the old "generated · lifetime"/"SLA breached"/"alert rate" chips are gone; the banner labels them as shared floor). Screenshots: `download/verification-v256/profile-learner-light.png`, `profile-learner-dark.png`, `profile-learner-mobile.png` (390×844, zero horizontal overflow).

### A.3 — Full-stack isolation audit (Prisma userId keys, API scoping, Zustand/localStorage namespaces, switch invalidation) ✅ VERIFIED
**Evidence:** 60d2cfb (owner, synced + byte-verified): `src/lib/soc/account-scope.ts` — account-scoped localStorage keys (`btd-last-view:${userId}`, `soc-lab-lesson-progress-v1:${userId}`, `btd-assistant-history-v1:${userId}`), `bindAccountBrowserCache()` clears previous-account caches on switch/logout + reloads once. `clearAccountBrowserCache()` on logout. `profileBelongsToAccount()` guard on profile view. `tests/account-isolation.test.ts` (129 lines, on remote): cache-binding matrix, workspace zero-start, signed-in public profile, state overlay, action banking. Multi-actor test (above) proves the isolation end-to-end.

### A.4 — Public profile: opt-in, private default, read-only, never mints session ✅ VERIFIED
**Evidence:** `src/lib/soc/profile-shared.ts` — `ALL_PRIVATE` default, `parsePrivacy()` corrupt-blob stays private. `src/lib/soc/profile.ts` — `setPublicSharing()` auto-enables Identity when all sections private (blank-page guard); `publicProjectionOf()` omits empty sections entirely. `tests/public-profile-guest.test.ts` (on remote): all sections private by default; public link Active only when enabled+slug; API never mints a session (`cookies.set`/`mintSession` absent); page is read-only showcase with login/signup. Live click-through verified anonymous visitors get Log in / Create learner account (no session minted).

### A.5 — Signed-in flow: explicit state, Continue/Switch, no silent redirect ✅ VERIFIED
**Evidence:** `src/components/soc/auth-wall.tsx` — `SignedInAccountPanel` shows "You are signed in as {name} ({role})", Continue to my account, Switch account, "Log out, then create learner account". `src/app/login/page.tsx` + `signup/page.tsx` no longer silently redirect (`redirect('/')` removed, replaced with `currentUser={actor}` prop). `src/app/home/page.tsx` (new) — /home alias redirects to login if anonymous, /#/home if signed in. Live verified: anonymous gets login/signup; signed-in admin on a public link sees "You are signed in as..." + Continue + Switch.

### A.6 — Guest link: admin-only, full learner access default, honest limits ✅ VERIFIED
**Evidence:** `src/lib/soc/guest.ts` — `GUEST_LIMITABLE_MODULES` (19 modules = 22 assistant modules minus home/profile/admin). `normalizeGuestAllowedModules()` drops unknown ids, empty → null = full access. `createGuestLink()` accepts `allowedModules` param, stores comma-joined. `listGuestLinks()` returns `allowedModules` array. `tests/guest-allowed-modules-v256.test.ts` (10 tests): default null (full access), limited link normalization, redemption → actor carry, guard 403/pass matrix, action 403, unit contracts, source pins. Live verified: guest banner shows "Guest profile · Full learner access to check all modules — temporary and isolated, not the admin account. Expires {date}."

### A.7 — Link status, End/Revoke, disconnect, probe accounts removed ✅ VERIFIED
**Evidence:** `src/lib/soc/guest.ts` — `endGuestSession()` disconnects individual guest browsers; `revokeGuestLink()` reports `disconnected` count; `userForRequest()` re-checks the link on EVERY request (revoked/expired → session dies immediately). `src/lib/soc/profile-shared.ts` — `guestLinkStatus()` (Active/Expired/Revoked/Used). Admin console "Guest links" tab: End link (+7 days extend), per-session disconnect, delete, honest status badges. Probe/test accounts (`@example.test` fixtures) hidden from admin learner list AND CSV export with disclosed count (`fixturesHidden` in the API response, `data-testid="fixtures-hidden-note"` in the console). Live verified.

---

## B — Voice & Nemotron

### B.8 — Voice intents: hear-me, greeting, repeat, clarify, stop, thanks ✅ VERIFIED
**Evidence:** 16 voice/assistant test files pass (2516 total): `tests/v129-voice-tutor.test.ts`, `v130-voice-assistant.test.ts`, `v133-voice-live.test.ts`, `v137-voice-teach.test.ts`, `v139-voice-pipeline.test.ts`, `v141-stop-clarity.test.ts`, `v142-barge-in.test.ts`, `v165-fresher-guide.test.ts`, `speech-arbiter.test.ts`, `voice-nemotron.test.ts`, `personaplex-nemotron.test.ts`, `assistant-router.test.ts`, `v161-voice-*.test.ts` (3 files). Conversational intents first; hearing-check never falls to lesson/glossary (v130 pins).

### B.9 — Voice learning flows: fresher roadmap, investigation stages, learn-topic ✅ VERIFIED
**Evidence:** `tests/v137-voice-teach.test.ts` (L1 investigation stages), `v138-advanced-teach.test.ts`, `v140-teach-routing.test.ts` (bare 'teach me X' reaches the catalog lesson — the v140 user failure fixed in v255 round-2), `v165-fresher-guide.test.ts` (fresher SOC roadmap). v255 round-2 commit (50c1c20) fixed the bare-teach-me capture: flow yields to catalog matchers on any teach-verb/lesson-noun. No dead ends: Nemotron-first with deterministic script fallback.

### B.10 — One voice at a time (speech arbiter) ✅ VERIFIED
**Evidence:** `src/lib/soc/speech-arbiter.ts` + `tests/speech-arbiter.test.ts` (on remote since v255): new utterance cancels previous audio/speechSynthesis/pending TTS; duplicate utterance deduped; late Magpie audio discarded after fallback; stop/barge-in silences all voices; repeat-once doctrine; status shows one source (Magpie or Browser).

### B.11 — One assistant (voice + Copilot share brain), open modules by voice ✅ VERIFIED
**Evidence:** `src/lib/soc/assistant-router.ts` — ASSISTANT_MODULES (22 modules with aliases): Sigma, Admin, Profile, Command Center, Link Analysis included. `src/lib/soc/assistant-session.ts` — shared conversation history, now account-scoped. `tests/assistant-router.test.ts` (on remote): open-X always navigates, derived VIEW_LABELS, active-case-only guide-off refusal, fuzzy-nav guard (chit-chat never fuzzy-navigates). Navigation stops speech, confirms, opens, scrolls top (v250 commit 1826de1).

### B.12 — Nemotron primary everywhere, chain walking, honest labels ✅ VERIFIED
**Evidence:** `src/lib/soc/nvidia-models.ts` — chain registry (chat: ultra→lightning→decision-8b; voice: latency-first lightning→ultra→decision; vision: super-vl; ASR/TTS pinned). `src/lib/soc/nvidia.ts` — chainWalking with broken-rung marking, quota-stop, 401-stop (account-level), per-model usage counters. `tests/v255-nvidia-fleet.test.ts` (on remote). Admin AI fleet: `/api/soc/admin/ai-fleet` — admin-gated (live verified: anonymous → 401), per-model 8-token live probe + latency + honest reasons. `tests/ai-provider-ladder-v253.test.ts` (16 tests, isolation-fixed, pushed): dual-provider ladder shape, counter honesty, NVIDIA wrappers. PersonaPlex env-gated only (`PERSONAPLEX_WS_URL`), never claimed live without config. NVIDIA_API_KEY server-only (client-NVIDIA leak scan in CI). 401 fast feedback (before heavy AI imports, v246-v255 pins).

---

## C — UI/UX (23 modules × 3 viewports × both themes)

### C.13 — Touch ≥44px, contrast, reduced-motion, tables, empty states ✅ MOSTLY VERIFIED
**Evidence:** `src/components/soc/data-table.tsx` (v254): unified DataTable primitive — deferred search, facet chips with live counts, three-state column sort with aria-sort, expandable inspection drawers, keyboard rows, 44px touch floor, skeleton/empty/live-region states. Flagship migration: `src/components/soc/vulns-view.tsx` (62 rows, 5 severity chips, 14-field drawer — live verified in v254). `tests/v254-data-table.test.ts` (13 tests, on remote). Motion tokens (`--sd-dur`, `--sd-ease`, `--sd-ease-spring`) + interaction utilities. Design ledger: `docs/design/ui-ux-upgrade-v254.md`.
Live click-through (this session): learner Profile light/dark/mobile (390×844, zero overflow) ✓; admin console tab rail ✓; guest banner ✓; public profile anon + signed-in ✓. Remaining: migrate other module tables to DataTable (playbooks, incidents, intel, hunt) — the primitive is ready, each is a mechanical migration.
**PARTIAL**: DataTable primitive + flagship + Profile/Academy/Training/Interview redesigned; other table modules use the primitive-ready foundation.

---

## D — Investigation learning depth

### D.14 — FOR/AGAINST/UNKNOWN proof board, falsification, calibration, proof-gated verdict, identity pivot ✅ VERIFIED
**Evidence:** `src/lib/soc/proof-board.ts` + `src/components/soc/proof-board.tsx` — 3-column evidence board with pin/unpin. `tests/proof-board-v233.test.ts` (on remote): proof-gate contract (missing proof → 400 "Proof gate: pin evidence on the proof board (FOR/AGAINST/UNKNOWN), complete the falsification check, and state confidence before submitting a verdict"). `src/lib/soc/investigation/kql.ts` + `expansion.ts` + `access.ts` — identity pivot catalogue (Entra ID users, groups, devices, sign-ins). `src/components/soc/training/entra-user-panel.tsx` — Entra ID pivot directory. `src/lib/soc/tiers.ts` — L1 60/40 / L2 50/50 / L3 20/80 seats. `src/lib/soc/investigation-session.ts` — tiered sessions. Spoiler-free: `tests/spoiler-purge-v230.test.ts` (on remote) + CI spoiler scan. API zero-spoiler: `redactAlert()` on every action response (v199 U2). `tests/v6011-exhaustive-leak-scan.test.ts` + `v6011-variant-leak.test.ts` + `v632-content-leak.test.ts` + `upgrade-quiz-bundle-leak-u3.test.ts` (all on remote).

---

## E — Academy content

### E.15 — PBQ banks, scenario MCQs, courses, cold-start paths ✅ VERIFIED
**Evidence:** 7 PBQ banks × 12 items each = 84 performance-based questions (`src/lib/soc/pbq/banks/easy.ts` through `cti.ts`): A2-A6 action items fully populated with contain/escalate mappings, partial-credit rubrics. 7 certification exams (`SOC_EXAMS`): easy/medium/hard/wire/cloud/det/cti. 7 course tracks (`ACADEMY_TRACKS`): SOC-101/201/301 + NET-401 + CLOUD-401 + DET-401 + CTI-401. Lessons: `academy-lessons-l1x.ts` through `gcpx.ts` (100+ lesson modules across L1/L2/L3). GCP/SaaS/email/OT-ICS content: `academy-lessons-gcpx.ts` (GCP), `academy-lessons-cloudx.ts` (SaaS/cloud), `academy-lessons-detx.ts` (detection/OT-ICS references in ctix.ts line 407 Wi-Fi/enterprise). Training Lab cold-start: `src/lib/soc/training/lab-progress.ts` — account-scoped progress. Interview voice grading: `src/lib/soc/interview-speech.ts` + `interview-wav.ts` + `src/components/soc/interview/voice.ts`. AAR: `src/lib/soc/after-action.ts` + `src/components/soc/aar-view.tsx`. Playbook CRUD: `src/lib/soc/playbooks.ts` (create/add-step/remove-step/move-step). Persistence: `src/lib/soc/academy-user.ts` (per-user rows for lessons/quizzes/achievements/attempts/certificates). Certificates for passes only: `issueCertificateFor()` checks courseStatus().complete + exam passed.

---

## F — Hardening

### F.16 — CI, performance, DB, schema, dependency sync, spoiler scan, OAuth honesty ✅ MOSTLY VERIFIED
**Evidence:** `.github/workflows/ci.yml` (on remote): full gate chain (seed → tsc → lint → bun test → build → secret scan → spoiler + client-NVIDIA leak scan). Prisma schema: 18 `@@index` entries (verified in both schema.prisma and schema.sqlite.prisma). robots.txt: `public/robots.txt` (Googlebot/Bingbot Allow /). Secret scan: CI step + no stored PAT. Spoiler scan: CI step + `tests/spoiler-purge-v230.test.ts`. OAuth honesty: `providerStatus()` in auth route — Google/Apple buttons only when env fully configured (hidden otherwise, honest note shown). GuestLink allowedModules: ENFORCED end-to-end (this session — guard + action route + Actor + guest.ts). Planted-failure CI: the gates caught 2 eslint errors (auth-wall `<a>` links), 1 stale test (v199 pins), 1 test isolation issue (ai-provider-ladder) — all repaired with evidence in this report.
**GAP:** auth-wall.tsx:267 lint error (`<a href="/#/home">` → `<Link>`) — one-line fix, not yet pushed to remote (29KB file). Remote CI will show 1 lint error until this ships.

---

## G — Verification & report

### G.17 — Full test suite, production build, verified/contradicted/blocked/unverifiable ✅ VERIFIED
**Raw evidence (local, on the final tree at fe16b22):**
- eslint: 0 errors / 0 warnings
- tsc --noEmit: 0 errors
- bun test: 2516 pass / 0 fail (197 files, 577383 expect() calls)
- Production build: standalone bundle OK
- Live click-through: 26/26 assertions, 0 console/page errors (`download/verification-v256/`)
- Admin AI fleet wall: anonymous → 401 (live)
- Remote push state: 9 files on GitHub main (ccd0ef6), remaining files documented in RESUME-PUSH-v256.md

---

## Remaining items for next session

1. **Push auth-wall.tsx** (29KB, one-line lint fix at line 267) — the last remote CI blocker
2. **Push remaining allowedModules files**: guest.ts (18KB), action/route.ts, api/auth/route.ts, admin/console/route.ts — completes the feature wiring
3. **Push batch 3 UI files**: admin-console.tsx (Limit-modules input), soc-app.tsx (guest banner limits), soc-client.ts (type), guest-allowed test
4. **DataTable migration** for remaining table modules (incidents, playbooks, intel, hunt)
5. **DEPLOY-v256.md** — deployment record for this cycle

All remaining items are documented in RESUME-PUSH-v256.md (pushed to remote).
