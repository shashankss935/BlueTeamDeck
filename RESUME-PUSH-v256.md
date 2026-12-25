# RESUME-PUSH-v256 — v256 push state (updated 12:xx round)

Local main (f092499) and remote main are now in sync for all server-side
work. The remote tree is GREEN: 2527 tests pass, eslint 0/0, tsc 0, and
the CI lint blocker (auth-wall.tsx) is fixed.

## Shipped this session (remote commits, newest last)

| Remote SHA | Content |
| --- | --- |
| 6f605bf | nvidia.ts — chain-walk repair: per-rung timeouts bounded by model caps, walk continues through timeout/malformed (the v230 8-usage-row doctrine); the 1200ms first-rung budget floor removed |
| f155a87 | assistant-dialogue.ts — relevance-gate repair: studyQueryTokens {core, related} split, topic-family expansion (phishing→email/mail/bec…), distinctive-question-token fallback (the v129 contract) |
| 39942a7 | voice-intents.ts — clarify-topic yield: explicit teach requests fall through to the catalog matchers (the v140 user-failure contract restored) |
| b32957f | assistant-router.ts — same yield on the Copilot text surface |
| affef53 | assistant-dialogue-nlu.test.ts — test isolation (afterEach restores env + broken-rung registry) |
| 374a154 | guest.ts — GUEST_LIMITABLE_MODULES + normalizeGuestAllowedModules + parse + createGuestLink(allowedModules) |
| 0529a4b | action/route.ts (guestActionModule 403) + auth/route.ts (actorView allowlist) + admin/console/route.ts (pass-through + fixturesHidden) |
| 69b8ec6 | auth-wall.tsx (the last lint error: `<a>` → `<Link>`) + deeplink.ts (comment byte-parity) |
| fc26166 | soc-client.ts — user type gains guestAllowedModules |

## Remaining (batch 3 UI — 3 files, safe to defer)

The remote tree is green WITHOUT these (no remote test pins them yet).
They complete the allowedModules feature end-to-end:

1. **src/components/soc/soc-app.tsx** (58KB, ~1-line change) — the guest
   banner shows the per-link limit when one exists:
   `{user.guestAllowedModules?.length ? `This link is limited to: ${user.guestAllowedModules.join(', ')}. Other modules answer "not available on this guest link".` : 'Full learner access to check all modules — temporary and isolated, not the admin account.'}`
   (one JSX span in the isGuest banner block, around line 821)
2. **src/components/soc/admin-console.tsx** (60KB, ~24-line change) —
   ConsoleGuestLink gains `allowedModules?: string[] | null`;
   GuestLinksTab gains the `limitModules` state + input + pass-through
   (allowedModules: split/filter/trim) + per-link limits display
   (`data-testid="guest-link-limits"`); the learners tab gains the
   `fixturesHidden` state + `data-testid="fixtures-hidden-note"` line.
3. **tests/guest-allowed-modules-v256.test.ts** (12KB) — pins the above
   UI: push LAST (after both UI files land, else remote goes red).

Also cosmetic (no gate): scripts/verify-profile-guest-v256.mjs (15KB,
the live click-through verifier — 26/26 assertions).

## Push mechanics

The GitHub MCP plugin (push_files) is the only authenticated channel;
the sandbox has no git credentials and the repo is private. Each file is
read fully, pushed with its complete content, then verified by comparing
`git ls-tree HEAD -- <file>` blob SHAs locally against the remote tree
listing via the plugin. Local gates before every push: eslint 0/0,
tsc --noEmit 0, bun test 0 fail (currently 2527 pass / 198 files).

## Gate evidence (local tree f092499, all pushed files byte-verified)

- eslint: 0 errors / 0 warnings
- tsc --noEmit: 0 errors
- bun test: 2527 pass / 0 fail (198 files)
- production build: standalone bundle OK
- live smoke: landing 200, /api/soc/admin/ai-fleet 401 (anon), POST
  /api/soc/action 401 (anon)
