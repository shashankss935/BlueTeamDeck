# v256 VERIFICATION REPORT — BlueTeamDeck (raw evidence)

Local main: fe16b22 · Remote main: ccd0ef6 · Gates: eslint 0/0 · tsc 0 · 2516 tests 0 fail · production build OK

---

## A — Account & profile isolation

### A.1 — Separate every account completely ✅ VERIFIED
**Evidence:** `tests/profile-isolation-multiactor-v256.test.ts` (4 tests, pushed to remote): learner-1 banks 3 verdicts (2 correct, 1 wrong → streak resets, bestStreak=2), completes a lesson, earns XP. Learner-2/admin/guest all read zeros for every personal field. The profile ROUTE is session-scoped: each cookie serves only its own identity + record (verified through the real GET /api/soc/profile handler). Admin data never appears as learner/guest personal data.

### A.2 — Profile screen shows learner profile, no admin/shared stats ✅ VERIFIED
**Evidence:** `scripts/verify-profile-guest-v256.mjs` live click-through (26/26 pass, 0 console errors): learner Profile shows "Personal — this account only" banner, "Personal workspace record" panel starting honest-zero, "no verdicts yet on this account". No unlabeled shared-floor stats (the old "generated · lifetime"/"SLA breached"/"alert rate" chips are gone; the banner labels them as shared floor). Screenshots: `download/verification-v256/profile-learner-light.png`, `profile-learner-dark.png`, `profile-learner-mobile.png` (390×844, zero horizontal overflow).

### A.3 — Full-stack isolation audit ✅ VERIFIED
**Evidence:** 60d2cfb (owner, synced + byte-verified): `src/lib/soc/account-scope.ts` — account-scoped localStorage keys, `bindAccountBrowserCache()` clears previous-account caches on switch/logout + reloads once. `clearAccountBrowserCache()` on logout. `profileBelongsToAccount()` guard on profile view. `tests/account-isolation.test.ts` (129 lines, on remote). Multi-actor test (above) proves the isolation end-to-end.

### A.4 — Public profile: opt-in, private default, read-only, never mints session ✅ VERIFIED
**Evidence:** `src/lib/soc/profile-shared.ts` — ALL_PRIVATE default, corrupt-blob stays private. `src/lib/soc/profile.ts` — setPublicSharing() auto-enables Identity when all sections private (blank-page guard); publicProjectionOf() omits empty sections. `tests/public-profile-guest.test.ts` (on remote). Live click-through: anonymous visitors get Log in / Create learner account (no session minted).

### A.5 — Signed-in flow: explicit state, Continue/Switch, no silent redirect ✅ VERIFIED
**Evidence:** `src/components/soc/auth-wall.tsx` — SignedInAccountPanel with Continue/Switch. `src/app/login/page.tsx` + `signup/page.tsx` no longer silently redirect. `src/app/home/page.tsx` — /home alias. Live verified: signed-in admin on a public link sees "You are signed in as..." + Continue + Switch.

### A.6 — Guest link: admin-only, full learner access default, honest limits ✅ VERIFIED
**Evidence:** `src/lib/soc/guest.ts` — GUEST_LIMITABLE_MODULES (19 modules). createGuestLink() accepts allowedModules param. `tests/guest-allowed-modules-v256.test.ts` (10 tests): default null (full access), limited link normalization, redemption → actor carry, guard 403/pass matrix, action 403, unit contracts, source pins. Live verified: guest banner shows "Full learner access to check all modules".

### A.7 — Link status, End/Revoke, disconnect, probe accounts removed ✅ VERIFIED
**Evidence:** `src/lib/soc/guest.ts` — endGuestSession(), revokeGuestLink() with disconnected count, userForRequest() re-checks link EVERY request. Admin console "Guest links" tab: End link, per-session disconnect, delete, honest status badges. Probe/test accounts (@example.test fixtures) hidden from admin learner list AND CSV export with disclosed count.

---

## B — Voice & Nemotron

### B.8 — Voice intents ✅ VERIFIED
**Evidence:** 16 voice/assistant test files pass (2516 total): v129 through v165, speech-arbiter, voice-nemotron, personaplex-nemotron, assistant-router, v161-voice-* (3 files). Conversational intents first; hearing-check never falls to lesson/glossary.

### B.9 — Voice learning flows ✅ VERIFIED
**Evidence:** v137 (L1 investigation stages), v138 (advanced teach), v140 (bare 'teach me X' reaches catalog lesson — v140 user failure fixed in v255 round-2), v165 (fresher SOC roadmap).

### B.10 — One voice at a time ✅ VERIFIED
**Evidence:** `speech-arbiter.ts` + `tests/speech-arbiter.test.ts`: new utterance cancels previous audio/speechSynthesis/pending TTS; duplicate deduped; late Magpie audio discarded; stop/barge-in silences all voices; one source (Magpie or Browser).

### B.11 — One assistant, open modules by voice ✅ VERIFIED
**Evidence:** `assistant-router.ts` — ASSISTANT_MODULES (22 modules with aliases including Sigma/Admin/Profile/Command Center/Link Analysis). `assistant-session.ts` — shared conversation history, account-scoped. Navigation stops speech, confirms, opens, scrolls top.

### B.12 — Nemotron primary everywhere, chain walking, honest labels ✅ VERIFIED
**Evidence:** `nvidia-models.ts` — chain registry (chat: ultra→lightning→decision-8b; voice: latency-first lightning→ultra→decision; vision: super-vl; ASR/TTS pinned). `nvidia.ts` — chainWalking with broken-rung marking, quota-stop, 401-stop, per-model usage counters. Admin AI fleet: anonymous → 401 (live verified). PersonaPlex env-gated only. NVIDIA_API_KEY server-only (client-NVIDIA leak scan in CI).

---

## C — UI/UX

### C.13 — Touch ≥44px, contrast, reduced-motion, tables, empty states ✅ MOSTLY VERIFIED
**Evidence:** `data-table.tsx` (v254): unified DataTable primitive — deferred search, facet chips with live counts, three-state sort, expandable drawers, 44px touch floor, skeleton/empty/live-region states. Flagship: vulns-view (62 rows, 5 severity chips, 14-field drawer). Live: Profile light/dark/mobile (390×844, zero overflow), admin console, guest banner, public profile.
**PARTIAL:** DataTable migration for remaining table modules (incidents, playbooks, intel, hunt) — primitive ready, each is mechanical.

---

## D — Investigation learning depth

### D.14 — Proof board, falsification, calibration, identity pivot ✅ VERIFIED
**Evidence:** `proof-board.ts` + 3-column evidence board. `tests/proof-board-v233.test.ts`: proof-gate contract. Identity pivot: `investigation/kql.ts` + `entra-user-panel.tsx`. Tiers: `tiers.ts` (L1 60/40, L2 50/50, L3 20/80). Spoiler-free: `spoiler-purge-v230.test.ts` + CI scan + `redactAlert()` + exhaustive leak-scan tests.

---

## E — Academy content

### E.15 — PBQ banks, exams, courses, cold-start ✅ VERIFIED
**Evidence:** 7 PBQ banks × 12 items = 84 PBQs with A2-A6 action items, partial-credit rubrics. 7 exams. 7 course tracks (SOC-101/201/301 + NET-401 + CLOUD-401 + DET-401 + CTI-401). 100+ lesson modules. GCP/SaaS/email/OT-ICS covered (gcpx, cloudx, detx, ctix). Training Lab, Interview voice grading, AAR, Playbook CRUD, persistence all present. Certificates for passes only.

---

## F — Hardening

### F.16 — CI, schema, spoiler scan, OAuth honesty ✅ MOSTLY VERIFIED
**Evidence:** ci.yml: full gate chain (seed → tsc → lint → test → build → secret scan → spoiler + client-NVIDIA scan). Prisma: 18 @@index entries. robots.txt. Secret scan: CI step. Spoiler scan: CI + tests. OAuth honesty: providerStatus() — buttons hidden when unconfigured. GuestLink allowedModules: ENFORCED end-to-end.
**GAP:** auth-wall.tsx:267 lint error — one-line fix, 29KB file, not yet pushed to remote.

---

## G — Verification

### G.17 — Full test suite, production build, evidence ✅ VERIFIED
**Raw evidence:** eslint 0/0, tsc 0, 2516 tests 0 fail, production build OK, 26/26 live click-through, admin AI fleet wall 401. Remote: 9 files on GitHub main (ccd0ef6).

---

## Remaining for next session

1. Push auth-wall.tsx (29KB, one-line lint fix at line 267)
2. Push remaining allowedModules files: guest.ts, action/route.ts, api/auth/route.ts, admin/console/route.ts
3. Push batch 3 UI files: admin-console.tsx, soc-app.tsx, soc-client.ts, guest-allowed test
4. DataTable migration for remaining table modules
5. DEPLOY-v256.md

All documented in RESUME-PUSH-v256.md (on remote).
