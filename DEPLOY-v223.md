# DEPLOY v223 — AUTH WALL: admin + user login (ships on v222)

- Date: 2026-12-24 (Asia/Shanghai)
- Ship: v223 payload generation, ONE push to GitHub main (this commit), Vercel auto-deploy.
- Production domain: https://blueteamdeck.vercel.app (unchanged, stays public at the Vercel layer)
- Transport: https://btd-src-overlay-poth.zai-ai.site (v223 current, v222 rollback retained;
  v221 parts dropped this generation — SHAs preserved in scripts/verify-v221-transport.sh and
  a byte-exact local safety copy lives at overlay-v221/out/ for re-upload if ever needed)

## What shipped (local WIP commits)

1. `d69db2c` — the v223 AUTH WALL batch (102 files, +3482/-522):
   - **Identity + roles**: User gains role (ADMIN/LEARNER, default LEARNER),
     case-normalised unique email, passwordHash, disabled; migration
     `prisma/migrations/2_email_roles` (additive-only, safe on live Postgres);
     OAuth provider identities; AdminAudit ledger.
   - **Sole-admin bootstrap**: ADMIN_EMAIL env (set BY THE USER in Vercel);
     the first authenticated signup/login with that exact email while no ADMIN
     exists is promoted; never again after; promotion never happens
     unauthenticated; unset env → nobody promoted, app still works.
   - **Login doors**: email+password (min 10 chars, per-user salt), Continue
     with Google, Continue with Apple — proper OAuth 2.0 code flow + PKCE,
     server-side ID-token validation (JWKS/iss/aud/exp/nonce/state), verified
     email only, linking by verified email, unverified refused, LEARNER always
     via OAuth, env-gated with honest not-configured button states.
   - **Sessions**: httpOnly, Secure-in-prod, SameSite=Lax, Path=/, 30d,
     ≥128-bit opaque token stored HASHED in AuthSession; logout revokes
     server-side; password change revokes other sessions; admin disable
     revokes immediately.
   - **The wall**: public set = landing (module teaser, names only) + /login +
     /signup + /verify + static assets; everything else — all 21 modules and
     every app API — 401s (JSON) / server-redirects unauthenticated visitors;
     deep links remembered and returned to after login (in-app path
     validation only).
   - **Server enforcement**: guard() is the DEFAULT path (auth:'user');
     admin-grade routes auth:'admin' (401/403); the v199 shared admin-token
     gate is RETIRED — SOC_ADMIN_TOKEN is absent from the source AND the
     client bundle (grep 0); CSRF origin checks on cookie-authenticated
     state changes; rate limiting + DB-backed temporary lockout; generic
     no-enumeration errors with dummy-hash timing; 413 body caps.
   - **Admin tools** (Administration module, role-gated server-side): user
     list (email/role/created/last-login/disabled/XP/attempts, search),
     disable/enable, temporary-password reset (shown once, hashed),
     promote/demote (LAST-admin protected, including self), revoke sessions,
     admin action audit ledger; learner self-service: change password, own
     session list, revoke others.
2. `48d6e5b` — gates green: 4 test repairs (pbq exam tests wipe the
   throwaway learner's attempt history before the no-history rebuild;
   v199 admin posture repinned to the v223 role-gate reality) +
   lessons-index force-static → force-dynamic (the guard's session DB read
   broke the static prerender).
3. `535a5…→(this)` — landing provider copy made honest (unconfigured
   providers no longer named), v223 runtime smoke script, transport repin,
   this record.

## Gates (this ship, raw)

- lint: 0 errors, 0 warnings (eslint .)
- tsc: 0 errors
- tests: **2297 pass / 0 fail** (bun test, 177 files; v222 was 2286 — the +11
  delta is the v223 auth matrix: wall/bootstrap/lockout/IDOR/enumeration/
  CSRF/session/social-mocked tests, plus repinned exam/posture tests)
- production build: exit 0, full route table (all app APIs ƒ dynamic; /login,
  /signup, /verify pages; proxy headers), standalone bundle OK
- **runtime wall smoke: 28/28 PASS** (scripts/v223-smoke.mjs against the
  built standalone server: server-side /, /login, /signup wall; public
  verify + honest provider flags; 401 app APIs zero-leak; LEARNER signup +
  httpOnly SameSite=Lax cookie; duplicate-signup indistinguishable;
  learner→403 admin; cross-origin POST→403; generic identical login
  errors; logout server-side revocation; 413 body cap; 429 flood)
- bundle scan (client chunks): SOC_ADMIN_TOKEN / ADMIN_TOKEN / answerKey /
  passwordHash = 0; eventKind + groundTruth appear only in the
  post-classification debrief renderers (server strips them pre-verdict —
  v215 A6 redaction pinned by tests); ADMIN_EMAIL appears only as
  admin-posture documentation text; NEXT_PUBLIC = ASR model URL + comments
- payload hygiene: 1382 tracked files; 0 upload/download/db/tool-results/
  backups/overlay entries in the tar; tar 56841662 B (54.2 MB), parts 4;
  round-trip sha verified pre-upload; repo-vs-slim intersection: 18 changed
  + 3 new files pushed (schemas, migration, guarded routes, tests, repin,
  this record, verify script)
- function profile: new auth routes (google/apple start+callback,
  admin/audit) merge under the Fluid default function (no maxDuration
  overrides on them) — the named-function count is unchanged (default +
  training@60), well under the Hobby 12-function limit

## Ship (both steps, scripted, both DONE)

1. Transport redeployed: v223 parts `btd-v223-part-00..03` (tar 56841662 B,
   sha256 01812308da37e26a3d4c23950932b9bae1191e77cd4d75110e959884d00b8295)
   + v222 parts retained as rollback; v221 dropped (ZCode 200 MB package
   limit discipline; pins + local byte-exact copy preserved). Byte-verified
   via scripts/verify-v223-transport.sh — **ALL-GREEN** (8/8 parts +
   concatenated tar + index generation + v221-404 confirmation).
2. ONE push of the slim-repo intersection (18 changed + 3 new files,
   single commit) to GitHub main. Vercel rebuilds main; the overlay fetch
   self-disables when the tree is complete. Rollback = repin v222
   coordinates (pins in scripts/verify-v222-transport.sh +
   overlay-v222/out/PINS.md) and push.

## The user's admin claim steps (verbatim in the final report)

a. Vercel → project BlueTeamDeck → Settings → Environment Variables → add
   `ADMIN_EMAIL` = <your own email> (Production) → Save.
b. Redeploy production once so the running build picks it up.
c. Open the site → Create account with that same email + a strong password
   (or log in if the account exists; Continue with Google/Apple with that
   verified email works too). The first successful signup/login becomes the
   one admin.
d. Verify: Administration module visible, user list loads, role ADMIN.
   Then optionally delete ADMIN_EMAIL from Vercel — the admin already
   exists, the bootstrap path is closed, safest end state.
e. Until (c) is done, whoever signs up first with that email claims admin —
   set the variable and claim it in the same sitting.
f. Google setup (optional): Google Cloud Console → OAuth consent screen
   (External, scopes openid/email/profile) → Credentials → OAuth client ID
   (Web application) → Authorized JavaScript origins:
   https://blueteamdeck.vercel.app → Authorized redirect URIs:
   https://blueteamdeck.vercel.app/api/auth/google/callback → copy Client
   ID/Secret into Vercel env GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET →
   redeploy.
g. Apple setup (optional, PAID Apple Developer Program required — no free
   route): create a Services ID (APPLE_CLIENT_ID), enable Sign in with
   Apple, configure domain + Return URL
   https://blueteamdeck.vercel.app/api/auth/apple/callback, create a key,
   set APPLE_TEAM_ID / APPLE_KEY_ID / APPLE_PRIVATE_KEY (.p8 contents) in
   Vercel env → redeploy.
