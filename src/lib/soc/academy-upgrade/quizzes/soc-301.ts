// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the SOC-301 Hunting / Forensics / Detection v56 upgrade.
//
// These knowledge-check and module-assessment banks carry the answer
// indices and explanations. Before U3 they lived inside the upgrade
// payload file — which the CLIENT imports (academy-curriculum -> the
// academy-upgrade barrel) — so every answer key shipped in the
// client JS bundle. They are now served exclusively through
// /api/soc/academy/quiz (GET strips answers; POST grades server-side).
//
// NEVER import this file from a client component or from any module
// the client reaches: tests/upgrade-quiz-bundle-leak-u3.test.ts scans
// both the sources and the built client chunks for these strings.
// ============================================================
import type { QuizBankEntry } from '../../academy-quiz-types'

export const SOC301_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'l3u-01',
      questions: [
        {
          q: 'Exposure monitoring confirms your domain\'s credentials in a fresh stealer dump, with session cookies attached. Containment is starting now. Per the 48-hour disposition, which order is correct?',
          options: [
            'Rotate passwords first, then revoke sessions and refresh tokens once resets propagate',
            'Revoke active sessions and refresh tokens first, then immediately rotate credentials',
            'Wipe and reimage every listed host before performing any identity-layer containment',
            'Defer action until replay appears, because a dump listing alone lacks proof of use',
          ],
          answer: 1,
          explain: 'T1550.004 means a replayed web session cookie survives a password change, so resets alone leave the stolen session valid. Sessions and refresh tokens go first; resets follow. Waiting for observed use burns the 48-hour window CYFIRMA measured.',
          hint: 'Think about what each artifact proves: a cookie is a live session, and a reset does not evict it.',
        },
        {
          q: 'A dormant M365 account shows a successful sign-in from a new consumer ASN with a fresh session cookie — and zero failed authentications before it. What is the correct reading?',
          options: [
            'Benign event: zero MFA failures means no challenge failed, indicating normal user activity',
            'Inconclusive alert: absent failure volume prevents risk scoring, warranting quiet closure',
            'Likely T1550.004 replay: stolen cookies bypass MFA, so zero failures fits the signature',
            'First-try password guess: zero failures suggests the attacker guessed credentials directly',
          ],
          answer: 2,
          explain: 'Cookie replay never fails, so absence of authentication failures is exactly what a replay looks like — the lesson "success without failure" pattern. Treating no failures as all-clear inverts the evidence.',
          hint: 'The pipeline\'s signature is a VALID session, not a broken one — what does MFA see when the cookie is legitimate?',
        },
        {
          q: 'Which hunt best implements the acquisition stage of the stealer pipeline at data-source level?',
          options: [
            'Sweep endpoints for static file hashes of known Lumma builds pulled from IOC feeds',
            'Alert whenever any compressed archive matching password-dump naming lands on disk',
            'Hunt rare processes touching browser cookie stores or memory (DET0509: AN1402-AN1404)',
            'Track DNS queries toward known dump-site domains and sinkhole them at the resolver',
          ],
          answer: 2,
          explain: 'The acquisition behavior — cookie-store file access and browser memory access by a rare process — is the invariant DET0509 specifies; builds churn and run fileless, so hashes and artifact names age out. DNS blocking is a control, not a hunt.',
          hint: 'Behavior over artifacts: what does the stealer do that it cannot change without losing its function?',
        },
        {
          q: 'Law-enforcement partners seize the central C2 of the stealer family in your hunts. What does a Tier-3 hunt program do with the news?',
          options: [
            'Retire standing pipeline hunts because the takedown neutralized the family permanently',
            'Run seized-infra retrohunts and arm resurgence tripwires on hosting and delivery shape',
            'Block every IP cited in the seizure advisory and archive the weekly threat briefing',
            'Declare a major incident immediately, assuming seizure proves confirmed local infection',
          ],
          answer: 1,
          explain: 'The Lumma case is the template: seizure in May, developer back on the XSS forum eleven days later, hosting moved to Selectel, builds gone fileless. Disruption triggers a retrohunt (who talked to it?) and a resurgence tripwire (new ASN, ClickFix shape) — never a close.',
          hint: 'Recall what the developer did eleven days after the May 2025 seizure — and what changed about the builds.',
        },
        {
          q: 'CYFIRMA reporting puts ransomware deployment frequently within 48 hours of credentials surfacing from stealer logs. What is the standing operational consequence for the hunt program?',
          options: [
            'Monitor stealer logs continuously; hits trigger urgent hunts checking replay and abuse',
            'Log the 48-hour figure as market context only with no change to internal hunt SLAs',
            'Shorten endpoint telemetry retention to 48 hours so aging artifacts purge automatically',
            'Review access-broker listings quarterly, since broker sales exceed a 48-hour timeframe',
          ],
          answer: 0,
          explain: 'The clock converts exposure monitoring from curiosity into a standing trigger: a log hit is a hunt with a deadline, run before encryption rather than after. The statistic is market-scale, but the response to a hit is per-estate and immediate.',
          hint: 'The lesson\'s whole disposition section is ordered around one clock — where does it start?',
        },
      ],
    },
    {
      id: 'l3u-02',
      questions: [
        {
          q: 'What changed structurally in MITRE ATT&CK v18 (October 28, 2025)?',
          options: [
            'Technique pages expanded narrative detection guidance and added a new Matrix column',
            '898 Detection Strategies and 2,032 Analytics launched; Data Sources were deprecated',
            'All Enterprise techniques froze while only group and software profiles were updated',
            'Data Sources replaced Data Components and detection logic moved back to matrices',
          ],
          answer: 1,
          explain: 'ATT&CK v18 moved detection content into Detection Strategies and Analytics as first-class objects (691 Enterprise strategies of the 898 total, plus Mobile and ICS), bumped Data Components to v2.0, and deprecated Data Sources outright. It also added 12 Enterprise techniques including T1677 and 29 software entries.',
          hint: 'Two new object types, one deprecation — and the numbers are 898 and 2,032.',
        },
        {
          q: 'Your estate implements only the endpoint analytics of the session-cookie-theft strategy (AN1402-AN1404); the SaaS token-reuse analytic AN1406 has no rule. How is T1539 coverage scored?',
          options: [
            'Detection — three platform analytics live constitutes a majority of the strategy',
            'None — omitting the SaaS replay analytic invalidates the entire technique cell',
            'Partial — endpoint theft is covered, yet SaaS replay lacks rule coverage today',
            'Full — technique scoring evaluates rule tags, and two rules cover cookie access',
          ],
          answer: 2,
          explain: 'v18 grain is the analytic: DET0509 with AN1402-AN1404 implemented but AN1406 unimplemented is partial, because T1550.004 replay — the stage that actually defeats MFA — surfaces in SaaS token reuse, not in the cookie-store read. Scoring the cell green from rule tags is coverage theater.',
          hint: 'Where does a replayed stolen cookie actually become visible — on the endpoint that lost it, or in the identity plane?',
        },
        {
          q: 'A teammate ports AN1406 into a rule by hardcoding the example cookie paths and token-reuse window copied from the strategy page. What did the port get wrong?',
          options: [
            'Nothing — published mutable elements represent universal constants across estates',
            'Mutable elements need estate-specific tuning and documentation to avoid rule drift',
            'Example windows should always expand broadly because hunt false positives carry zero cost',
            'Analytic objects serve as non-runnable reference text; only strategy prose deploys',
          ],
          answer: 1,
          explain: 'The strategy page marks cookie paths and token-reuse windows as mutable elements precisely because they vary per environment. A port that hardcodes the examples is a spec violation — and widening the window to dodge the question silently widens the detection.',
          hint: 'The lesson calls these "mutable" for a reason — mutable against what?',
        },
        {
          q: 'DET0080 (T1190 Exploit Public-Facing Application) is described as a multi-signal correlation strategy. What is the correct reading of its shape?',
          options: [
            'Single-event exploit payload signature engineered to achieve zero false positives',
            'Correlated request, error, and post-exploit process/egress signals working together',
            'Pre-exploit vulnerability scan correlation catching flaws before attempts arrive',
            'Perimeter WAF blocking signature removing the need for post-exploit monitoring',
          ],
          answer: 1,
          explain: 'DET0080 value is the multi-signal pattern — request, then error, then post-exploit process and egress — because exploit attempts are noisy and individually ambiguous. It is also the stacking template for the exploit stage of any pipeline hunt.',
          hint: 'The request alone is ambiguous; where does the confidence come from?',
        },
        {
          q: 'Which migration plan for the coverage review is correct after ATT&CK v18?',
          options: [
            'Migrate all 898 strategies simultaneously so no Navigator layer drifts mid-quarter',
            'Freeze existing layers and append one note stating Data Sources became deprecated',
            'Scope threat-cited strategies first, map analytic IDs, use DC v2.0, wire into CI',
            'Substitute vendor product coverage matrices because rule-tag mapping is retired',
          ],
          answer: 2,
          explain: 'The lesson plan is a scoped sprint: threat-cited strategies first (the DET0509 family for the stealer pipeline), analytic-grain mapping with IDs recorded, telemetry regenerated on Data Components v2.0 because Data Sources fields are deprecated, and CI-wired regeneration so the mapping cannot rot.',
          hint: 'Feasibility ranking applies to migrations too — what did the worked case scope its first pass to?',
        },
      ],
    },
]

  // --------------------------------------------------------
  // Module assessment (rewind) for soc301-m15 — spans both lessons
  // --------------------------------------------------------

export const SOC301_NEW_REWIND: QuizBankEntry = {
    id: 'soc301-m15',
    questions: [
      {
        q: 'Place the 2025-2026 stealer-to-ransomware pipeline stages in the order the telemetry actually appears: which sequence is correct?',
        options: [
          'Broker listing, stealer infection, credential dump sale, and ransomware launch',
          'Stealer theft, log sale, broker listing, replay or VPN login, then ransomware',
          'Ransomware launch, credential dump sale, session replay, and stealer infection',
          'Session replay, stealer infection, broker listing, and final ransomware launch',
        ],
        answer: 1,
        explain: 'The supply chain runs: commodity infostealer acquires credentials and cookies, the log is sold, a broker lists the derived access (VPNs, M365 tenants, cookie-based access at $500-5,000), the buyer replays a session or logs into the sold VPN, and CYFIRMA reporting shows ransomware often deployed within 48 hours of credentials surfacing.',
        hint: 'The infection comes first and the deployment last — what happens in between involves a market.',
      },
      {
        q: 'You need a detection for the moment a harvested session cookie is actually used against M365. Which v18 analytic is the right specification, and why?',
        options: [
          'AN1402 — tracks local cookie-store reads on Windows where the theft occurred',
          'AN1406 — flags SaaS token reuse from odd IP, geo, or user agent in auth logs',
          'AN1405 — tracks Office macro executions touching browser credential folders',
          'None — session-cookie replay surfaces only inside endpoint RAM acquisitions',
        ],
        answer: 1,
        explain: 'The theft (AN1402-AN1404) and the use (AN1406) are different analytics at different data sources. A replayed cookie presents in SaaS sign-in telemetry as a valid session from anomalous context — the exact behavior AN1406 specifies — and it never trips MFA.',
        hint: 'The lesson\'s rule: endpoint analytics watch the theft, identity analytics watch the replay.',
      },
      {
        q: 'A stealer log containing your domain\'s accounts surfaced four hours ago. Which containment order matches the 48-hour disposition?',
        options: [
          'Revoke sessions/tokens first, rotate passwords, hunt use, isolate source hosts',
          'Rotate passwords first to block access, then schedule replay hunts for later',
          'Isolate every domain host immediately and defer identity resets for 48 hours',
          'Hunt ransomware staging first because encryption looms; defer token revocation',
        ],
        answer: 0,
        explain: 'T1550.004 replay survives a password change, so session and token revocation come first; resets follow; the hunt for use and the isolation of confirmed acquisition hosts run in parallel against the 48-hour clock CYFIRMA measured.',
        hint: 'Which containment action survives a password reset — that one goes first.',
      },
      {
        q: 'During the v18 re-base, the T1539 cell of your coverage layer was scored detection from rule tags. After mapping to DET0509, what does an analytic-grain re-score most likely reveal?',
        options: [
          'Coverage elevates to full because legacy tags automatically satisfy all analytics',
          'Score drops to partial/none when rules duplicate AN1402 while skipping AN1406',
          'Score stays identical because analytic mapping only renames metadata in rule CI',
          'Score resets to none until every single analytic under DET0509 ships at once',
        ],
        answer: 1,
        explain: 'Analytic-grain scoring exposes duplicate-variant coverage: two rules implementing the same AN1402 is one variant of five, so the honest score is partial — and the worked case lab replay proved the AN1406 gap was real.',
        hint: 'What did the mapping script find when two rules both claimed the T1539 cell?',
      },
      {
        q: 'Eleven days after the May 2025 Lumma takedown, the developer posts a return on the XSS forum; hosting moves to Selectel; builds go fileless with AI-generated GitHub repos for distribution. What is the correct hunt response?',
        options: [
          'Retire standing pipeline hunts since seizure wiped out legacy infrastructure permanently',
          'Track only newly posted forum IPs while leaving legacy retrohunts running indefinitely',
          'Hunt ASN pivots, ClickFix chains, and cookie-store reads — behaviors survive churn',
          'Hand the entire case to law enforcement and pause hunting until another seizure hits',
        ],
        answer: 2,
        explain: 'The resurgence demonstrated what rotates and what holds: addresses, hosting providers and delivery mechanisms change (Selectel, fileless ClickFix, AI-generated repos), while acquisition behavior and token-reuse patterns persist. Behavior-shaped tripwires survive rotation.',
        hint: 'The lesson\'s constant refrain: which indicators survive a recompile and a hosting move?',
      },
    ],
}
