You are the coding agent for BlueTeamDeck (Next.js 16 / React 19 / TypeScript,
Tailwind 4, Radix/shadcn, Prisma, Socket.IO, hash-routed 21 modules, slim GitHub
repo + SHA-pinned overlay payload parts on a transport site, Vercel production).
The user has limited agent credits: this is ONE complete self-contained run.
Do not stop to ask questions. Do not stop for missing companion files — every
requirement you need is in this prompt. Work continuously phase by phase.
The only pauses are the user's Git action approval for each push.

STATE SAVING (mandatory): maintain download/mega-update/STATE-OF-RUN.md from the
first minute. After every completed item record: phase, item, files changed,
tests run with raw counts, commit/push status, deploy status, next step. If you
hit a step budget, stop cleanly with state saved so a follow-up "continue"
resumes exactly where you stopped. Never end with uncommitted sandbox-only work
that is not recorded in the state file.

MANDATORY CORE FIRST: in each phase, mandatory items ship before nice-to-have
items. Anything unfinished is marked DEFERRED honestly in the final report —
never claim it done. No-fabrication rule: a failed mandatory gate prohibits
pushing that phase; report BLOCKED with raw evidence instead.

DELIVERY DISCIPLINE (every phase that ships):
- Payload hygiene: overlay tar excludes workspace junk (upload/, download/, db/,
  tool-results/, sqlite seeds, backups). Keep both fetch-overlay normalize
  layers. Prove the <=12-serverless-function trace profile before pushing.
- Rebuild overlay as the next version, retain previous generation as rollback,
  byte-verify every part from its public URL (ALL-GREEN) before repinning.
- One batched push per phase (repo-tracked delta + deploy record), paused only
  for the user's Git action approval. Byte-verify pushed files against local
  gated bytes; repair any transcription drift in the same run. Beware display
  layers eating characters (e.g. "[m" in "[mitreId]") — verify with hex/grep,
  local gated tree is source of truth.
- Confirm Vercel production READY + zero new runtime errors + live probes.
- Raw verification output in the report, never checkmarks alone.
- Zero grading spoilers in APIs/client bundles; offline-first deterministic
  behaviour with zero AI/intel keys; AI is labelled enrichment only and must
  never reveal a verdict before submission.

=====================================================================
PHASE 0 — RESUME AND SHIP v224 FIRST (if not already shipped)
=====================================================================
Context: v223 auth wall is live (unauthenticated /api/soc/state = 401).
v224 (Profile page + Admin Console + login fixes) was built and gated locally
(lint 0 / tsc 0 / 2333 tests / runtime smoke 39/39 / DOM audit 42/42) with
payload staged in overlay-v224/out/ (1396 files, ~54.3 MB, round-trip
verified, 0 junk), scripts/fetch-overlay.mjs repinned, DEPLOY-v224.md and
scripts/verify-v224-transport.sh written — but the transport upload was
blocked by rejected site credentials, so it was NOT pushed. Production is
still v223. Sandbox recycles have rolled back local git before: external
state (GitHub + transport + Vercel) is authoritative; restore the local tree
byte-exact from the shipped payload if it is stale.

Steps:
1. Re-baseline: list GitHub main HEAD, transport current generation, Vercel
   production deployment + runtime errors, live probes (/, /login, /signup,
   unauthenticated /api/soc/state). Record all in the state file.
2. If v224 already shipped and is READY live, verify it (profile route,
   admin console 403 for learner, login/signup 200) and move to Phase 1.
3. If not shipped: upload staged overlay-v224 parts to the transport site,
   byte-verify ALL-GREEN from public URLs, confirm repin, run full gates on
   the exact tree to ship (lint, tsc, full test suite, production build),
   then one push paused for Git action approval, Vercel READY, live verify:
   wall 401, /login + /signup 200, profile loads for a test learner, admin
   console 403 for learner, public profile slug lifecycle.
4. Also in this phase: disable the throwaway probe learner account created
   during v223 verification (via admin tooling/seed guard, audit-logged), and
   investigate the intermittent production database errors seen since v223
   (db-ensure "can't reach database server" / connection-pool timeouts on /,
   /login, /api/soc/auth): find root cause (pool size, cold-start ensure
   transactions, connection limits), fix or mitigate honestly (retry with
   backoff, pool config, ensure idempotency), and prove with runtime-error
   check after deploy. Never claim fixed without evidence.
5. If transport credentials are still rejected, mark Phase 0 BLOCKED with raw
   error, keep production on the last READY version, and continue with local
   build/gate work for later phases that does not require pushing. Do not
   push a repin pointing at non-existent parts — that breaks the build.

=====================================================================
PHASE 1 — LOGO: MERGE AND IMPLEMENT THE FINAL SEAL
=====================================================================
The final logo is already in Git on branch assets/logo-final, folder
docs/design/logo/ (blueteamdeck-logo.svg + README.md with implementation
instructions). Read that README and follow it. The mark: circular emblem
seal, 21 ticks around the ring (one signal-orange, rest cobalt = 21 modules),
three offset deck cards, letter B formed from evidence bars, orange signal
slash + blip, mint verified accent. Signal Desk colours: ink #12110F, warm
paper #F5EFE3, cobalt #5B7CFF, signal orange #FF6B1A, mint #2EE6A8.
Wordmark: BlueTeamDeck — "LEARN THE DESK. WORK THE SIGNAL."

Implement:
- Inline SVG component, theme-aware (dark ink surface / light warm-paper),
  used in sidebar/header, login/landing, signup, profile header, admin
  console header, certificate seal, AAR header, public profile page.
- Favicon + app icons all sizes (16/32/64/128/256/512), apple-touch-icon,
  web manifest icons, Open Graph / social preview image with wordmark.
- Site intro animation: boot build -> radar scan -> threat approaches ->
  shield blocks with verified tick -> wordmark reveal. CSS/SVG only,
  max ~2.5s, skippable on click/keypress, shown once per session at most,
  never blocks login or deep links, fully disabled under
  prefers-reduced-motion (static logo instead). No layout shift after it.
- Replace every old "BT" mark everywhere (grep proof: zero old-mark assets
  referenced). Keep the SVG as the single source; do not rasterise the
  in-app mark.
- Screenshots: logo dark + light, login, sidebar, favicon at 16px legibility.
Ship per delivery discipline.

=====================================================================
PHASE 2 — WEBSITE DESIGN IMPROVEMENT (Canva reference, Signal Desk)
=====================================================================
Design authority: Signal Desk, locked. Editorial warm-paper light / stepped
warm-ink dark, cobalt = evidence, signal orange = primary/high-emphasis,
mint = verified, amber only for High-severity diamond. Numbered 01-21 module
index. Desktop/laptop-first (1280-1600px), phone collapse secondary.
Canva design references (connected to your environment — open and follow):
21-page website redesign https://canva.link/yhfyvx5dw8o8h60 , logo brand
sheet https://canva.link/je17btwdb8bgfhf , dynamic-design reference
https://canva.link/cb51tlsf5sho9nn . Use them as visual direction for every
surface, adapted to the real app, never copied as a static picture. If a
Canva reference is not reachable from your sandbox, the written spec in
this prompt is sufficient; do not stop.
Dynamic advanced design (mandatory in this phase): live alert stream with
heads-up cards, proof board drag-and-drop FOR/AGAINST/UNKNOWN, command
palette (Ctrl+K) actions, gauges and sparklines for SLA/risk/accuracy,
interactive pivot/entity graph, micro-animations with reduced-motion
respect, skeleton loading and honest empty states, full keyboard
navigation/shortcuts, mobile gestures with bottom nav, performance budget
(fast first paint, lazy modules, no layout shift). Signal Desk identity
and full parity preserved, UI/UX only.

Boundary (absolute): UI/UX only. Core code — engine, APIs, grading, data,
auth logic, Academy/Training logic, routes — must not change for design work.
Full feature parity: everything in the current website stays, nothing
dropped. Listed exceptions only where another phase of this prompt requires
behaviour change.

Audit EVERY module and surface (all 21 + login/signup/landing/profile/admin/
public profile/settings/search/notifications/AI drawer) in both themes at
1440/1280/768/390 widths, and fix every defect found:
- Contrast: measure rendered composited background (including alpha, overlays,
  hover/selected/disabled states); report fg/effective-bg/ratio/threshold/
  pass per failing node; all text WCAG AA. Known residual: Sigma guided-mode
  banner dark-teal-on-dark — fix and prove.
- Clipping/overlap: no truncated labels, no toasts covering inputs (toast
  dock top-right, dismiss-only pointer events, suppressed during live exam/
  interview), no chrome tax eating the workspace (guide strip slim/collapsed
  by default on all visits, measurable height gate).
- Density/hierarchy: one primary action per surface, cobalt standard primary
  buttons, orange high-emphasis/brand only, standardised tables/cards,
  breadcrumbs where depth > 1, pin/favourite modules, consistent empty/
  loading/error states with timeout + retry, honest zero states (never fake
  0% on 0/0, never disagreeing counters — one canonical metrics selector with
  separate named fields: generated/open/new-untriaged/active-window/
  total-seen/resolved).
- Mobile: drawer + search hold all 21 modules; bottom nav few frequent only;
  touch targets primary >=44px, compact >=24px.
- Motion: purposeful micro-animation (state change, proof pin, verdict
  reveal), all disabled under prefers-reduced-motion; no boot delay, no
  marquee/ticker.
- Light theme surface distinction equal in quality to dark; both themes
  screenshot-verified per module group.
Deliver a defect table (module, defect, severity, fix, proof) in the report.
Ship per delivery discipline; parity checklist signed off with zero dropped.

=====================================================================
PHASE 3 — INVESTIGATION UPGRADE, ALL MODULES (hands-on proof)
=====================================================================
Goal: investigation like a real company SOC analyst job. The learner searches
for information/proofs themselves to prove true positive / false positive /
benign true positive / true negative / false negative, and learns how.
Evidence is never simply presented with the disposition attached.

3A. Spoiler purge first (all modules): strip verdict/disposition/ground truth
from every API response, raw log, client bundle, guide text and action list
before submission. Known live leak: verdict= inside rawLog on some alerts.
triageGuide and suggested actions must not reveal disposition early;
enrichment is earned by running the intel query; AI analyst refuses to state
a verdict pre-submission. Automated spoiler scan over served state + bundles
= 0 hits, raw output in report.

3B. Evidence-first pivots. The learner runs searches; each pivot returns
proof pinnable to the proof board with source + timestamp + reliability:
- Identity / Entra ID: search UPN/email/employee ID -> name, department,
  manager, title, employee type, enabled/disabled, privileged roles/groups,
  licence, last password change, MFA methods + last result, ID Protection
  risk, sign-in logs (time/IP/location/device/client app/success-failure +
  reason/conditional access/session ID), login count, first/last seen,
  impossible travel, dormant check, recent changes (reset/MFA/role/mailbox
  forwarding), registered/compliant devices, peer comparison, service-account
  owner + expected hosts.
- IP: geo/ASN/reputation/first-last seen/other hosts+users touched.
- Domain/URL: age, registrar, passive DNS, category, detonation result.
- File hash: verdict, signer, prevalence, first seen, other endpoints.
- Hostname/EDR: owner, OS, criticality, process tree, command line,
  persistence, isolation state.
- Email: SPF/DKIM/DMARC, headers, attachment analysis, other recipients,
  mailbox rules.
- SIEM: raw events in a window around the alert, baseline 7/30 days.
- Network: DNS/proxy/firewall/NetFlow, beacon pattern.
- Cloud: audit log, IAM changes, storage access, region.
- Asset/CMDB: owner, service, data classification, patch/vuln state.
- Change management: approved change windows covering the activity.
- Threat intel: campaign/actor/ATT&CK mapping, confidence + freshness.
- Vulnerability: CVE/CVSS/EPSS/KEV, exposure of the asset.
- Physical/VPN: badge events, gateway, MFA push history.
- Prior cases: previous dispositions and exceptions for the same entity.
Include conflicting, stale and missing evidence on purpose; simulated data
labelled SIM, live labelled LIVE, never contradictory labels for one fact.

3C. Proof board + gated verdict (one shared component, no per-module forks):
FOR / AGAINST / UNKNOWN columns; pin proof from any pivot; minimum proof
standard by severity and seat (L1/L2/L3) enforced server-side; mandatory
falsification check ("what would prove me wrong, and did I check it?");
confidence + closure note required; verdict cannot submit below standard.
Dispositions: TP / Benign-TP / FP / Needs-More-Data / Duplicate in the live
queue; FN taught via missed-detection review exercises (which chain link
broke: collection/parsing/logic/tuning/triage; fix validated by replay);
TN taught via quiet-queue calibration drills (correctly silent).
Real-company workflow taught explicitly: read rule + documented FPs ->
validate data/log health -> identify entities -> enrich asset criticality/
identity/intel recency -> scope 30-60 min either side + peer baseline ->
decide with written evidence -> priority = severity x criticality ->
contain/escalate -> close note; FP tuning ticket; BTP narrow exception.
Scoring separated: verdict, evidence quality, pivot efficiency, proof
completeness, calibration, containment, closure. Learner-vs-expert proof
chain debrief, named misconceptions, Mistake Notebook (no fake persistence).

3D. Guide hard rule (absolute): Guide ON (Learn/Guided) helps — Socratic
hint ladder H1-H3 priced -2/-5/-10 XP, universal loop Intake -> Baseline &
business -> Evidence pivots -> Enrichment -> Scope/blast radius ->
Verdict+confidence -> Containment/escalation -> Closure notes. Guide OFF
(Solo / Certification = Solo + lock + timer / global OFF) gives ZERO help:
no hints, no guide panel/strip content, no triageGuide, no suggested
actions, no AI coaching; expert debrief only after verdict submission;
global OFF overrides first-visit auto-expansion. Prove with raw DOM + API
tests in both states. Four modes only: Learn/Guided/Solo/Review.

3E. Every module is investigation learning — apply 3A-3D per module:
- Threat Intel/IOC: search IOC, per-source confidence/freshness, LIVE vs
  SIM, IOC -> alerts/hosts/users pivot, prove malicious vs stale/shared-
  infrastructure FP, gated block/monitor/allowlist-with-expiry.
- IOA: why the behaviour rule fired, benign-behaviour comparison, sensitivity
  tuning with mandatory FN-cost proof.
- Sigma: rule/log-source/field investigation, TP/FP sample-event testing,
  measured precision/recall, improve-and-prove loop.
- Threat Hunt: hypothesis + falsifier before querying, baseline-first, TN
  discipline on empty results, gated closure.
- Network: flow/DNS/beacon pivots, baseline-deviation proof, benign
  explanations killed or confirmed with evidence.
- Mail & Malware: SPF/DKIM/DMARC chain, detonation evidence, recipient
  scope search, SEG actions proof-gated.
- Vulnerabilities: exploitability/exposure proof, KEV/EPSS reasoning,
  risk-accept requires proof + expiry.
- Incidents/Cold Cases/Link Analysis: evidence-justified graph links,
  timeline reconstruction with marked gaps, FN missed-detection review.
  Worked incident must be fully seeded (no empty tabs).
- SIEM Terminal: query-building to retrieve decisive proof (SPL + KQL),
  graded on evidence retrieved, not exact query string.
- Frameworks: ATT&CK/Kill Chain mapping only with pinned artefact proof,
  coverage/blind-spot investigation.
- Training Lab/Academy/Interview/Career/AAR: same proof board and rubric;
  exams scenario-based hands-on (PBQ first, scenario MCQ with exhibits,
  staged case, timed certification = Guide OFF); career gaps derived from
  real investigation scores; AAR proof-chain reflection + error taxonomy.
Tiered seats across the whole project: L1 60/40, L2 50/50, L3 20/80 with
adjacent-level exposure and company-estate day-to-day weighting (finance/
banking, application/API security, AI, identity, endpoint, cloud, network,
email alert types all represented).
Tests: TP/FP/BTP/FN/TN grading matrix, spoiler scan 0, Guide OFF zero-help,
proof-gate enforcement, per-module gate tests. Ship per delivery discipline
(may ship as two pushes: triage core, then remaining modules — state which).

=====================================================================
PHASE 4 — AUTH: 10-DAY LOGIN, LOGIN/SIGNUP FIXED, GOOGLE/APPLE
=====================================================================
- Session stays logged in at least 10 days for admin and learner: persistent
  session with refresh-token rotation (hashed at rest, httpOnly/Secure/
  SameSite cookies), "remember me" default on for this product, sliding
  renewal on activity so an active user is not logged out mid-work, absolute
  cap stated honestly in UI (profile sessions list shows expiry). Revoke
  single session / revoke all others from profile; logout revokes
  server-side immediately; password change revokes other sessions; admin can
  revoke any learner session. Security not weakened: CSRF checks, rate
  limiting + lockout, generic anti-enumeration errors, session fixation
  protection, token reuse detection on rotation.
- Login/signup fixed fully: every auth link audited (Create-account must go
  to /signup, no 404s — regression test), email trim+lowercase normalisation
  on signup/login/ADMIN_EMAIL/provider matching (capitalised email never
  causes invalid-login), show/hide password, caps-lock warning, password
  policy stated upfront, login-vs-signup clarity, honest rate-limit messages.
- Exactly one admin: bootstrapped only via ADMIN_EMAIL env match on first
  authenticated signup/login while no admin exists, exactly-once/atomic;
  signup by any method is LEARNER otherwise; last-admin protection absolute
  (cannot delete/demote/disable the sole admin).
- Google/Apple: Continue with Google / Continue with Apple buttons appear
  only when env configured and the flow is real (authorization code + PKCE
  where supported, state/nonce, server-side ID-token validation, verified-
  email-only account linking, Apple private-relay accepted, OAuth signup =
  LEARNER always, admin claim only via ADMIN_EMAIL match on provider-verified
  email). Missing env = honest not-configured state, never fake OAuth.
  Env names: GOOGLE_CLIENT_ID/SECRET (redirect /api/auth/google/callback),
  APPLE_CLIENT_ID/TEAM_ID/KEY_ID/PRIVATE_KEY (redirect
  /api/auth/apple/callback), server-only, never rendered/logged/committed.
- LOGOUT (mandatory, visible): Logout control in topbar, profile menu and
  settings for admin, learner and guest, both themes, desktop + mobile.
  Logout revokes the server session + refresh token, clears cookies,
  redirects to login, and back-button cannot re-enter protected pages.
- Tests: auth matrix unauth/learner/admin x routes, logout for admin/
  learner/guest with 401 after logout, 10-day session expiry/
  rotation/reuse tests with mocked clock, capitalised-email, admin-claim
  exactly-once, mocked OAuth. Ship per delivery discipline.

=====================================================================
PHASE 5 — GUEST INVITE LINK + FEEDBACK TO ADMIN
=====================================================================
Guest access ONLY via an admin-generated shareable invite link. NO public
guest button/entry anywhere on landing/login/signup/footer/search (prove by
DOM test + screenshot); unauthenticated guest creation without a token is
rejected. Purpose: the admin shares the link with specific people to check
out the website and report feedback.

Admin Console Guest Invite Links panel (sole admin, server-enforced):
- Generate link with label/note (admin-only), expiry 7 days default
  (configurable 1h-30d), max uses 1 default (configurable 1-100), copy link
  (plaintext shown once), revoke anytime (terminates live guest sessions +
  deletes their data), extend expiry, delete record.
- Usage log per link and global: generated/opened/session created/converted/
  expired/revoked/rejected, hashed IP only.
Security: >=128-bit signed/opaque token, hashed at rest, token stripped from
URL via redirect + httpOnly cookie exchange, Referrer-Policy no-referrer,
noindex/nofollow, token never in logs/analytics/bundle/errors (grep proof),
atomic use-count (concurrent opens cannot exceed max uses), per-IP/per-token/
global redemption rate limits, invalid-token throttling. Invalid/expired/
revoked/maxed links get one identical generic page ("This invite link is no
longer valid...") with login/signup actions, anti-enumeration.

Guest session: full temporary learner-level access to all 21 modules for
7 days in an isolated sandbox; persistent banner "Guest mode — create an
account to save progress" with days remaining; NO admin (403 server-side),
NO certification exam submission or certificates, NO data export, NO public
profile, NO profile persistence; per-guest data isolation; auto-delete all
guest data on expiry/revoke/logout (proven by test); no guest self-extension;
convert-to-account in the same session preserves sandbox progress exactly
once (never admin). Guide ON/OFF and spoiler rules unchanged for guests.

Feedback: guest feedback form reachable from the banner and a Feedback button
in guest mode — rating, what they tried, what worked, what was confusing,
bugs, suggestions; optional contact email; submit stores server-side tied to
the invite link label (not to any learner account), rate-limited, length-
capped, no HTML injection. Admin Feedback Inbox in Admin Console: list,
filter by link/status, mark read/actioned, delete, CSV export; new-feedback
count badge for admin. Feedback content is admin-only (learner/guest 403 on
inbox APIs). Tests: token/max-uses/revoke/expiry/isolation/feedback
submit+inbox role matrix. Ship per delivery discipline.

=====================================================================
PHASE 6 — PROFILE (all progress) + ADMIN CONSOLE (sole-admin full access)
=====================================================================
If Phase 0 shipped v224, this phase verifies and completes any DEFERRED
profile/admin items; otherwise build it fully here.

Profile (learner sees own record only; canonical selectors, honest zero
states, no second counting implementation):
- Identity: avatar/initials, editable display name, read-only email,
  ADMIN/LEARNER badge, member since, last sign-in, seat/level.
- All progress: XP/level/streak/accuracy/calibration; TP/FP/Benign-TP/TN/FN
  record + proof completeness; alerts by severity/tier/estate; incidents/
  cold cases/link; per-module progress (Network, Mail, Intel/IOC, IOA,
  Sigma, Hunt, Vulns, Playbooks, Terminal, Frameworks); Academy all 7
  courses, lessons, exams, certificates wallet + public /verify + share,
  weak topics; Training Lab, Interview, Career tracks/achievements; Mistake
  Notebook; guide-mode usage incl. zero-help Solo proof; activity/sessions.
- Benchmark profile (adapted, never copied): public profile opt-in shareable
  link, private by default, revocable/regenerable slug, per-section privacy
  controls (Public/Private, default Private), preview-as-public-visitor, no
  email/sessions/weak-topics exposed, indexing opt-in only; rank/percentile
  + level/title ladder aligned to L1/L2/L3 with honest small-population
  wording (no fake percentile); badges with criteria/earned date/rarity/
  share card; skills matrix (identity/network/email/cloud/endpoint/intel/
  hunt/detection) from real graded scores with evidence count, "not yet
  assessed" state, no self-rating; yearly activity heatmap; streak + honest
  streak-freeze; completed investigations/courses with debrief links;
  external certifications labelled self-reported, excluded from rank/skills;
  GitHub/LinkedIn social links; recruiter-view printable summary respecting
  privacy. Followers/community/leaderboards/messaging PARKED — do not build.
- Account: connected Google/Apple status + link/unlink with last-sign-in-
  method protection; change/set password; active sessions with 10-day expiry
  + revoke others; notification/theme/guide-mode preferences wired to real
  behaviour; data export (own JSON, no secrets/ground truth, content-scanned
  by test); delete account (learner; sole-admin delete blocked 409).

Admin Console (exactly ONE admin — the user; no second admin unless he
personally promotes one in-console with re-auth + typed confirmation;
LEARNER/GUEST 403 on every console page/API/export, server-enforced, never
CSS-hidden; every admin action audit-logged):
- User management: searchable learner list; click any learner for full
  profile drill-down (read-only, audit-logged); invite by email (single-use
  expiring, LEARNER-only, honest copyable-link state if no email service —
  never claim "sent"); disable/enable, delete learner, force password reset
  (never set/see a password), revoke sessions, promote/demote with absolute
  last-admin protection; force-disable a learner public profile link.
- Assignments: course/lesson/alert set/cold case/hunt/exam, per-learner or
  broadcast, due dates, reminders via existing surface, overdue list,
  completion auto-detected from graded progress only (shared-floor kinds
  honestly "not auto-detectable", never faked).
- Guest invite links + Feedback inbox (Phase 5) integrated here.
- Analytics: engagement (active users, learning time with measurement stated,
  inactive list), content completion per course/module + drop-off, exam pass
  rates, TP/FP/BTP/TN/FN mix, calibration/proof averages, skill growth +
  ATT&CK coverage (techniques practised vs catalogue, weak-topic heat list),
  honest small-population wording.
- Per-learner people report (printable/exportable, canonical data), CSV
  export, weekly digest in-console (email only if a service is actually
  configured, never fake sending).
- System: health/engine/feed/deployment status, env/provider status BY NAME
  ONLY (set/unset — values never rendered, logged or exported), scenario
  authoring create/edit/publish/unpublish versioned with preview-as-learner
  and ground truth server-only, role matrix, masked intel key vault,
  searchable audit log with CSV export.
- MFA require toggle: real TOTP + hashed recovery codes with tested
  sole-admin recovery, or honest DEFERRED — never decorative.
- Groups/cohorts PARKED: schema room only, no half-built grouping.
Tests: learner/guest 403 on all admin APIs, IDOR isolation, privacy defaults,
public-visitor isolation, no fake percentile/skills, self-reported exclusion,
invite expiry, sole-admin demote/delete blocked, assignment overdue/
completion fixtures, export secret scan. Screenshots ADMIN vs LEARNER both
themes + 390px. Ship per delivery discipline.

=====================================================================
PHASE 7 — BATCHES 5-13 COMPLETE (after Phases 0-6, continuous)
=====================================================================
Run Batches 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 13 continuously in this
same run (Batch 12 design preserve-only). One push per batch, paused only
for Git action approval. State saved per batch in
download/mega-update/STATE-OF-RUN.md (batch reached, gates, DEFERRED items)
so a step-budget stop resumes at the exact batch. Mandatory core first per
batch; deferrable items marked DEFERRED honestly; no-fabrication/no-ship
per batch (failed mandatory gate = do not push that batch).
NEVER weaken anything shipped in Phases 0-6 or earlier: auth wall, sole
admin, 10-day sessions, profile/privacy, guest invite links + feedback,
investigation proof board/Guide ON-OFF/spoiler purge, logo, Signal Desk
design. Regression-test those surfaces in every batch.

Reconciliation credits (do not redo, verify and credit): v219 (Admin/
Playbooks create-runbook/Career hydration/UX/tests/Academy leftovers),
v221 (live-ops UI layer, payload hygiene), v222 (UI refinement, Sigma
crash fix, canonical counters), v223 (auth wall), v224 (Profile/Admin
Console). Produce a reconciliation table per batch: already-done credited /
newly built / DEFERRED, with file/test evidence.

Global Learning Doctrine (every batch, 12 rules): predict-before-reveal;
worked example -> guided -> solo fading; misconception traps with named
false beliefs; confidence calibration; mistake notebook + spaced retrieval
hooks (no fake persistence); learner-vs-expert debrief; transfer checks
across estate/seat/surface; measurable per-concept mastery not clicks;
priced Socratic hint ladder; real day-to-day SOC pattern (finance/banking,
application/API security, AI, identity, cloud, email, endpoint, network);
feedback quality bar (why wrong options are wrong); tiered teaching per
seat (L1 60/40, L2 50/50, L3 20/80, adjacent-level exposure, company-
estate weighting). Every batch ends with a Teaching Report: concepts taught,
doctrine items applied, misconception traps, transfer checks, and raw
verification. Unproven "improved learning" claims are invalid.

Batch 5 — Network Monitor: server-graded beacon/jitter detection, DNS
entropy/DGA analysis, top-talker deviation vs baseline, parser tests;
teaching baseline-vs-anomaly, beacon/DNS-entropy intuition, predict-the-
top-talker, falsify-benign explanations; proof board integration.
Batch 6 — Mail & Malware + Training Lab guide: strip verdict leaks,
server grading, guide scripts both modules, preserve Training Lab
efficiency; teaching header-auth (SPF/DKIM/DMARC) reasoning, detonation
chain, BEC patterns, misconception cards; recipient scope search.
Batch 7 — Threat Intel + IOA + Sigma + Threat Hunt: full hashes, one
coverage truth, evaluateIoa direct tests, Sigma expansion + server
grading with TP/FP sample precision/recall, graded hunt closure;
teaching source confidence/freshness, precision-recall, Sigma improve-
and-prove loop, hunt falsification, IOA tuning FN-cost proof.
Batch 8 — Vulnerabilities + Playbooks + SIEM Terminal: severity chips/
mobile cards, playbook CRUD/reorder/persisted run history, new playbooks,
Terminal answer-leak strip + KQL support; teaching risk-ranking reasoning
(KEV/EPSS/exposure proof), playbook decision branching, query scaffold
graded on proof retrieved not exact string.
Batch 9 — Academy completion: A2-A6 + C5, audit script sync, legacy
certificate to per-user rows, content gaps GCP/SaaS/email forensics/
OT-ICS, NIST SP 800-61 Rev.3 + ATT&CK currency sweep, exam blueprints;
teaching worked-investigation lessons, retrieval + interleaving, PBQ
alignment (Security+/CySA+/SC-200 standard), weak-topic remediation loop.
Batch 10 — Frameworks + Interview Room + Career Progress: strip drill
answers + tests, legible ATT&CK matrix, honest interview counts, Career
hydration pinned; teaching framework application with pinned-artefact
proof, interview rubric transparency, career next-action path from real
investigation scores.
Batch 11 — AAR + Administration + embedded surfaces: no fake 0%, AAR
history/trend/print, admin UI completion, token out of NEXT_PUBLIC_,
scenario authoring persists, engine/world-watch controls, shortcuts single
source, Copilot no overlap; teaching reflection coaching, error taxonomy,
admin operator teaching. Reconcile with Phase 6 Admin Console — extend,
never duplicate or weaken.
Batch 12 — UI/UX redesign: PRESERVE ONLY. Signal Desk identity, logo,
parity 245/245, both themes. Fix only regressions found by later batches.
Batch 13 — Final hardening + full verification: lockfile + clean-install
proof, CI gates incl. planted spoiler/secret failure proof, whole-app
spoiler scan 0, rendered-composited contrast scan both themes, secret
scan names only, docs truth, env completeness report by name, scripted
learner + admin + guest journeys with data isolation, performance budget,
168-check matrix (21x2x4) + 1920/1366 spot-checks, parity zero-dropped,
screenshots, learning-effectiveness teach->practice->assess->remediate
proof per module, doctrine compliance table, reconciliation table final.
Per batch ship discipline: payload hygiene (exclude workspace junk, both
normalize layers), <=12-function trace proof before push, overlay
byte-verify ALL-GREEN, previous generation retained as rollback, Vercel
READY + zero new runtime errors, live spot-checks, raw report + Teaching
Report. Do not pause between batches except Git action approval.

=====================================================================
FINAL GATES + REPORT
=====================================================================
Per phase and overall: lint 0, tsc 0, full test suite raw pass/fail counts,
production build exit 0, runtime smoke, DOM/visual audit both themes with
contrast ratios, spoiler scan 0, secret scan names only, payload hygiene +
<=12-function proof, overlay byte-verify ALL-GREEN, Vercel READY + zero new
runtime errors, live probes (wall 401, login/signup, profile, admin 403 for
learner, logout admin/learner/guest + 401 after, guest link flow with an
admin-generated test link, feedback submit
-> admin inbox).
Final report: per phase shipped/DEFERRED/BLOCKED with raw evidence, defect
table from Phase 2, teaching/investigation verification from Phase 3, exact
user steps remaining (claim admin if not done, Google OAuth setup, Apple
optional paid, how to generate a guest link and read feedback), and the
state file path. State saved throughout; resume must be possible from
download/mega-update/STATE-OF-RUN.md alone.


NVIDIA VOICE BOT (Interview Room + Guide voice): optional env-gated NVIDIA NIM voice agent — Nemotron ASR streaming speech-to-text + LLM + Magpie TTS multilingual incl Hindi, hosted API key server-only (NVIDIA_API_KEY) or self-host endpoint, Pipecat/Riva pattern, barge-in, turn-taking, transcript shown, fallback browser speech when not configured, never fake, Guide OFF no coaching leak, rate limit + cost guard, test mocked ASR/TTS.

NVIDIA MODELS (env-gated, server-only NVIDIA_API_KEY, OpenAI-compatible https://integrate.api.nvidia.com/v1, streaming, rate/cost guard, fallback existing AI/browser, Guide OFF zero coaching, never reveal verdict pre-submit):
- nvidia/nemotron-3-ultra-550b-a55b text reasoning: Guide Socratic coaching, Interview generation/scoring, investigation debrief, Academy explanations.
- nvidia/nemotron-3.5-super-vl-120b-a12b vision: learner screenshot/log/alert image analysis in Triage/Cold Cases/Guide, image size/type limits, privacy no retention claim.
Mock tests, not-configured honest state.

OPEN-SOURCE / NVIDIA COMBINED AI STACK (all env-gated, server-only keys, fallback deterministic/browser, Guide OFF zero help, no verdict leak):
1 Nemotron 3 Ultra 550B reasoning Guide/Interview/debrief. 2 Nemotron 3.5 Super VL vision screenshot/log analysis. 3 Nemotron ASR streaming speech-to-text. 4 Magpie TTS multilingual Hindi/English text-to-speech. 5 Maxine Studio Voice mic enhancement before ASR (github.com/NVIDIA-Maxine/nim-clients studio-voice gRPC pattern, hosted preview or self-host). 6 Pipecat orchestration turn-taking/barge-in. Unified voice pipeline: mic -> Studio Voice clean -> ASR -> Ultra reasoning -> Magpie TTS -> speaker, transcript+score. Mock tests each, honest not-configured, rate/cost/privacy guards.

FIRST PRIORITY BYPASS: push FULL source tree to GitHub main and retire overlay transport dependence so Vercel deploys GitHub-only immediately, do not wait for transport quota reset. Prove clean build from GitHub alone, secret scan, payload junk excluded, <=12 functions.

PUSH ONLY: your job ends at GitHub push byte-verified. Do NOT deploy, do NOT trigger Vercel, do NOT wait for deployment. Deployment and live verification are handled separately by the user/reviewer after your push report.
