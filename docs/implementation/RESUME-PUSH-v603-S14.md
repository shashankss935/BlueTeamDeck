# RESUME-PUSH-v603-S14 — session-14 close-out: the S100 site test COMPLETE, one real defect found and fixed, full tree parity

## Where the tree stands (verified, not assumed)

- `origin/main` HEAD: **23fa13f** (session-14 push 4/4). Local main synced; `git diff origin/main` is **EMPTY** — full tree parity, content and mode.
- Session-12's outstanding S12-b wave verified at session open, before any new work:
  - `scripts/push-wave-s12-audit.py` — remote `55631929000d08b617f59bd9897ed72140aeb8e3` == local (IDENTICAL)
  - `docs/implementation/RESUME-PUSH-v603-S12.md` — remote `934c080f2c92b9c1b8ad89ecc40ad35b8eecbe89` == local (IDENTICAL, matches the pinned expectation)
- Wave 4 had already landed remotely before this session: bank **815 templates / 713 distinct fingerprints** (was 779/677). Wave-3 canonical blob is now **20fa7162** (the TOLLFRAUD source fix, superseding ff770593 from the S12 record). Census pins live in `tests/l1l2-wave4.test.ts` + the five bank-integrity files (v120-resolver, v121-difficulty etc.).

## The S100 site test — "[Plugin:github] after pushing start testing the website 100%"

Executed in full this session. Production `next build` (exit 0, standalone bundle) + `node scripts/serve-standalone.mjs`; a fresh LEARNER account was registered through the real auth API and used for every phase.

### Phase results

| Phase | Result |
| --- | --- |
| Baseline gates (pre-test) | tsc 0 · **2808 pass / 0 fail** · eslint 0 · spoiler-lint CLEAN |
| API sweep — 33 endpoints | all healthy; `/home` 307→`/#/home` is the SPA-root alias; tiny bodies (`{"active":false}`, `{"reports":[]}`) are honest empty states; **403/400/405 verified as by-design gates** (ADMIN wall on `intel/keys` + `export`, `guideMode` param on `guide`, POST-only `search`) |
| Flow suite — 31 checks | **31/31 PASS**: investigate / note / classify-TP-with-proof / classify-BTP / escalate / resolve; lesson-complete; quiz serve (answers stripped) + grade + reveal-after-submit; practice paper (60 MCQ + 4 PBQ) + grade with attemptId; cert attempt mint / autosave / reopen-draft / submit / history; incident create/comment/lessons/close; playbook create; vm note/assign/status |
| Browser UI — 22 routes | **22/22 PASS, zero console errors**: Home + Command Center + Triage + Incidents + Cold Cases + Network + Intel + Hunt + Mail + IOA + Sigma + Vulns + Playbooks + Terminal + AAR + Admin + Profile + Frameworks + Training + Academy + Interview + Career |
| In-UI deep-dives | alert detail: 11-tab evidence surface, deep-link `#/triage/alert/<id>`, note save 0→1 logged, classify panel shows proof board + 3 verdicts + falsification + confidence (verdict correctly gated behind the proof). Academy: lesson reader opens, checkpoint quiz answered 5/5 in-UI, server-graded with explanations revealed. Exam runner: practice run live (timer, Performance 0/4 + MCQs 0/60, Tasks/MCQs/Review tabs, pass rule displayed), PBQ P1 renders (15 pts). Public: `/verify` 200, `/p/<unknown>` 404. **Admin role wall: 4 admin APIs 403 for the LEARNER session, no admin surfaces render** |

### THE ONE REAL DEFECT — found, fixed, regression-pinned, verified in-browser

**The deep-link alias split.** The shell header tooltip + screen-reader text (ROUTES in soc-app.tsx) advertised `#/command`, `#/cold-cases`, `#/ioa`, `#/vuln` for four modules, but `parseHash` (deeplink.ts) only knew the store ids `dashboard` / `coldcase` / `detections` / `vulns`. Consequence: refresh, bookmark, browser-back, or any shared link using the ADVERTISED slug dumped the visitor on Home for 4 of 21 modules. Found by the 22-route sweep (4 routes showed the Home hero), root-caused in `src/lib/soc/deeplink.ts` + `src/components/soc/soc-app.tsx`.

Fix (both vocabularies now deep-link; no saved link breaks either way):
- `src/lib/soc/deeplink.ts` — `HASH_ALIASES` (read-only: command→dashboard, cold-cases→coldcase, ioa→detections, vuln→vulns) + `resolveDeepView()` resolved inside `parseHash`. `hashFor` unchanged — still writes ONLY canonical (pinned by tests since v33).
- `src/components/soc/soc-app.tsx` — ROUTES aligned to the canonical slugs the address bar actually writes (tooltip + SR parity).
- `tests/v33-features.test.ts` — two new regression tests: alias parsing (+ composition with `/alert/<id>`, + bad-trailing-segment guard) and canonical-only serialization.

Verified after rebuild + fresh server: cold-loading `#/command`, `#/cold-cases`, `#/ioa`, `#/vuln` each lands on the correct module with the URL normalizing to the canonical slug; full 22-route sweep re-run 22/22.

### Test-infrastructure fix (same emission)

`tests/pattern-ingest-v602.test.ts` — the catalogue self-audit (digests all 815 templates, ~330k pair scores) crossed bun's 5000ms default after the wave-4 bank growth on loaded machines. The audit gets an explicit **30_000ms budget** — the test is valuable exactly as-is; it just needed an honest limit ahead of the 1000-fingerprint mandate.

### QA hygiene note (for any future automated site test)

The flow tests write REAL rows into the dev SQLite (`db/custom.db`) — 3× `CustomPlaybook` "QA S100 playbook" from repeated runs tripped `tests/batch6-playbooks-career.test.ts` B6.3 (it counts CustomPlaybook rows). Cleanup performed (3 playbooks + 3 steps deleted; batch6 re-green 8/8). **Rule: any DB-writing QA sweep must delete its own rows afterward** (pattern: `DELETE FROM PlaybookStep WHERE playbookId IN (SELECT id FROM CustomPlaybook WHERE title='QA …')` then the playbooks). Per-user rows (LessonProgress / ExamAttempt / sessions for the QA account) are scoped and harmless.

## Session-14 emission — 4 pushes, every one parity-verified IDENTICAL

| Commit | Files | Blobs (all remote==local, byte-exact) |
| --- | --- | --- |
| 594af2d (1/4) | deeplink.ts · pattern-ingest-v602.test.ts | `4284372819c04586537d5bde63a8639377a1d01f` · `33011058b5d9acc7a85ddd21b8ad475c4d0f16f2` |
| f164364 (2/4) | v33-features.test.ts | `b25a0525999efd3a178cc0935f9eea3da985e824` |
| f92649a (3/4) | soc-app.tsx | `972584cb8f926d49ad1870d311e43ca22d6d6a0b` |
| 23fa13f (4/4) | api-sweep-s100.py · flow-tests-s100.py · ui-sweep-s100.sh | `17d1dc872137d4834f16f39c674aaff1ed4d406f` · `4351a65c39acdde7199d731bb61c578c311f2be7` · `3cc6040253d0a0a37c4585f02d49187bcbc71a25` |

Ordering kept remote CI green at every commit (source fix → its tests → display alignment → tooling). Emission channel: `[Plugin:github] push_files` (verified the only channel again: no credential helper, no gh, git push refused).

## Gates on the FINAL session-14 tree

tsc 0 · **2810 pass / 0 fail** (229 files, was 228/2808 — +2 alias regression tests) · eslint 0 · spoiler-lint CLEAN (81 chunks, zero leaks) · `next build` exit 0 · full-tree `git diff origin/main` EMPTY.

## State going forward (the next session picks up here)

1. **Mandate 2 — the 1000-distinct-fingerprints bank**: 815 templates / 713 distinct now; **+287 to go**. Each new wave must (a) add specs with TP+benign twins, evidence, level-fit, KEY_META, LEVEL_FIT + variant gates, (b) update the census pins (bank=815 → new total) in `tests/l1l2-wave4.test.ts` AND the five bank-integrity files, (c) run the dedup self-audit (now budgeted 30s) before pushing. The wave-4 emission pattern (d58fb95 → 8f7b253 → ad54372 → fcfc225 → 96a3eba → 871a035) is the template to follow.
2. **Mandate 3 — Academy depth**: course/lesson depth updates, then re-test guest / admin / limited-module flows.
3. **Mandate 4 — Batch 13 hardening**: screenshot matrix, performance, a11y.
4. **Mandate 5 — live Nemotron Ultra probe** or verify the honest fallback (needs the owner key).
5. **Standing rule**: verify the push channel first each session (availability changes); hazard-scan every file (CR/tabs/trailing-ws/backslashes/non-ASCII) before push_files transcription; parity-check every pushed blob immediately (`git fetch` + `git rev-parse origin/main:<path>` vs `git hash-object`), re-push on drift.

The site itself is tested, fixed, and green end-to-end. The deck is clear for the content mandates.
