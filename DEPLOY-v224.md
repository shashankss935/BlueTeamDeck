# DEPLOY v224 — PROFILE PAGE + ADMIN CONSOLE (add-on on v223)

- Date: 2026-12-24 (Asia/Shanghai)
- Status: **CODE COMPLETE + ALL LOCAL GATES GREEN — TRANSPORT/PUSH BLOCKED**
  (ZCode Sites credentials rejected this session: `UNAUTHENTICATED` on
  `zcode-site list`; the v224 parts cannot be uploaded, so the repin was
  NOT pushed — the no-fabrication rule prohibits a push whose build would
  fetch parts that are not live. v223 stays the live generation, verified.)
- Production domain: https://blueteamdeck.vercel.app (unchanged, on v223)
- Transport: v223 current + byte-verified (parts 200); v224 parts staged
  at overlay-v224/out/ with PINS.md + scripts/verify-v224-transport.sh ready.

## What shipped in the tree (commits 5d1f13d + the gates commits)

1. Schema migration `3_profile_admin` (additive-only): ProfileMeta
   (display name, initials/color avatar, public slug, per-section privacy,
   prefs), Assignment (learner or broadcast, auto-detected completion),
   Invite (single-use expiring, hashed token, LEARNER only),
   ExternalCert (self-reported), SocialLink (github/linkedin).
2. `src/lib/soc/profile.ts` — the ONE canonical per-user slice
   (identity, academy via the same evaluators, exam bests from real
   graded rows, certificates, sessions, auth events, assignments,
   privacy) + public projection + delete with last-admin guard.
   `profile-shared.ts` — client-safe constants/types (the U3 scan
   caught the would-be answer-bank leak via profile-view; sealed).
3. Profile API `/api/soc/profile` (GET/POST: rename, avatar, social,
   ext-certs, sharing, sharing-regenerate, privacy, change-password,
   revoke-other-sessions, export, delete) + public slug API
   `/api/soc/profile/public/[slug]` + `/p/[slug]` public HTML page.
4. Admin Console 8A `/api/soc/admin/console` + admin-console.tsx:
   learners list w/ search, per-learner drill-down (read-only,
   audit-logged), per-learner + broadcast assignments (completion
   auto-detected ONLY from graded rows; failed exam ≠ complete; shared-
   floor kinds honestly not auto-detectable), single-use invites
   (copyable-link honesty: no email service), analytics (active
   day/week/month, logins, XP top, inactive, per-course completion,
   exam pass rates, small-population wording), system health (engine,
   db, counts, env BY NAME ONLY), people report, CSV export,
   force-disable public link. Every action admin-gated 401/403.
5. Profile UI `#/profile` (SocView + deeplink + NAV 'My Profile' +
   topbar account chip + settings-drawer link): identity header with
   initials avatar, academy record + certificate wallet + badges,
   assignments w/ overdue, security (change pw, per-session revoke,
   recent events), connected accounts, external certs, social links,
   privacy controls w/ preview-as-visitor, data export, delete account
   (typed confirmation + password re-auth; sole-admin refused 409).
6. Login fixes verified + regression-pinned: /signup route (the 404),
   caps-email normalisation (trim+lowercase on signup/login), generic
   identical errors, show/hide password, caps-lock hint, honest
   provider states.
7. Tests: 34 new (auth matrix anon/learner/admin, IDOR, privacy
   defaults + link lifecycle, assignment auto-detect, last-admin,
   export content scan, invite single-use/expiry/revoke, caps-email,
   /signup route, throttle unit). U3 leak sealed. Lockout cross-run
   poison found and fixed (failed-login rows locked the shared IP).

## Gates (raw)

- lint: 0 errors · tsc: 0 errors · tests: **2333 pass / 0 fail**
  (v223 baseline 2297) · build: exit 0, /p/[slug] in the route table
- runtime smoke: **39/39 PASS** (12 new v224 probes)
- DOM + visual audit: **42/42 PASS**; contrast evidence light 17.33:1 /
  dark 15.44:1 / public 16.48:1; 390px no horizontal scroll;
  screenshots in download/v224-shots/ (8 files)
- payload: 1396 files, 54.3 MB tar, 4 parts, round-trip verified,
  0 junk entries. Pins in overlay-v224/out/PINS.md; fetch-overlay.mjs
  repinned to v224 (v223 retained as rollback in the script comments +
  verify-v224-transport.sh pins).

## TO FINISH THE SHIP (next session, ~10 min)

1. `node skills/site-deploy/scripts/zcode-site.mjs deploy .zcode-site/stage`
   — needs working Sites credentials (this session: UNAUTHENTICATED).
   Stage layout = transport site: parts at site root. Upload the four
   btd-v224-part-00..03 (from overlay-v224/out/) next to the existing
   v223 parts, update the index HTML generation note to v224.
2. `bash scripts/verify-v224-transport.sh` → expect ALL-GREEN (10 OK).
3. ONE push of the repo delta (fetch-overlay repin + this record +
   verify script + DEPLOY-v224) to GitHub main via the GitHub MCP
   push_files path (btd-git-sync). Vercel rebuilds; the overlay fetch
   self-disables when the tree is complete.
4. Confirm Vercel READY + zero runtime errors + live proof:
   anon profile 401, /login Create-account → /signup 200,
   #/profile renders signed-in, /p/<slug> honors privacy.
5. Rollback = repin v223 (pins inside verify-v224-transport.sh) + push.
