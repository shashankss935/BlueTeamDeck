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
            'Reset passwords first, then revoke sessions and refresh tokens once the reset tickets complete',
            'Revoke sessions and refresh tokens first, then reset credentials',
            'Wipe and reimage every host named in the dump before touching identity at all',
            'Wait for a replay or a sign-in anomaly before acting — a dump listing alone is not evidence of use',
          ],
          answer: 1,
          explain: 'T1550.004 means a replayed web session cookie survives a password change, so resets alone leave the stolen session valid. Sessions and refresh tokens go first; resets follow. Waiting for observed use burns the 48-hour window CYFIRMA measured.',
          hint: 'Think about what each artifact proves: a cookie is a live session, and a reset does not evict it.',
        },
        {
          q: 'A dormant M365 account shows a successful sign-in from a new consumer ASN with a fresh session cookie — and zero failed authentications before it. What is the correct reading?',
          options: [
            'Benign: no MFA failures means MFA was never challenged, so nothing anomalous happened',
            'Inconclusive: without a failed-login count you cannot score the risk, so archive the finding',
            'A probable T1550.004 session replay: replay bypasses MFA by construction, so success without failure is the signature, not a clean bill',
            'A brute-force success: the absence of failures indicates the adversary guessed the password on the first try',
          ],
          answer: 2,
          explain: 'Cookie replay never fails, so absence of authentication failures is exactly what a replay looks like — the lesson\'s "success without failure" pattern. Treating no failures as all-clear inverts the evidence.',
          hint: 'The pipeline\'s signature is a VALID session, not a broken one — what does MFA see when the cookie is legitimate?',
        },
        {
          q: 'Which hunt best implements the acquisition stage of the stealer pipeline at data-source level?',
          options: [
            'Sweep endpoints for the hashes of known Lumma builds from vendor IOC feeds',
            'Alert on any archive file named like a password dump written to disk',
            'Detect rare processes opening the browser cookie store or accessing browser process memory, per the DET0509 analytics (AN1402-AN1404)',
            'Watch DNS for the dump site\'s current domains and block them at the resolver',
          ],
          answer: 2,
          explain: 'The acquisition behavior — cookie-store file access and browser memory access by a rare process — is the invariant DET0509 specifies; builds churn and run fileless, so hashes and artifact names age out. DNS blocking is a control, not a hunt.',
          hint: 'Behavior over artifacts: what does the stealer do that it cannot change without losing its function?',
        },
        {
          q: 'Law-enforcement partners seize the central C2 of the stealer family in your hunts. What does a Tier-3 hunt program do with the news?',
          options: [
            'Close the standing pipeline hunts — the family is disrupted, so the hypotheses are retired',
            'Run a retrohunt over the seized infrastructure and stand up a resurgence tripwire on provider and delivery shape',
            'Immediately block every IP the seizure announcement lists and file the week\'s report',
            'Escalate to incident response, since a takedown means the estate must already be infected',
          ],
          answer: 1,
          explain: 'The Lumma case is the template: seizure in May, developer back on the XSS forum eleven days later, hosting moved to Selectel, builds gone fileless. Disruption triggers a retrohunt (who talked to it?) and a resurgence tripwire (new ASN, ClickFix shape) — never a close.',
          hint: 'Recall what the developer did eleven days after the May 2025 seizure — and what changed about the builds.',
        },
        {
          q: 'CYFIRMA reporting puts ransomware deployment frequently within 48 hours of credentials surfacing from stealer logs. What is the standing operational consequence for the hunt program?',
          options: [
            'Stealer-log exposure monitoring becomes standing telemetry, and a confirmed log hit opens a hunt with a deadline — use, replay and abuse checked inside the window',
            'The 48-hour figure is a market statistic with no per-estate meaning, so it informs nothing operational',
            'Endpoint hunting moves to a 48-hour retention schedule so evidence cannot age out',
            'Access-broker listings are watched quarterly, since 48 hours is shorter than any listing cycle',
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
          q: 'What changed structurally in ATT&CK v20 (October 28, 2025)?',
          options: [
            'Technique pages gained longer prose detection sections and a new Matrix column',
            'Detection content became first-class objects — 898 Detection Strategies and 2,032 Analytics — with Data Components reworked to v2.0 and Data Sources deprecated',
            'The technique set was frozen; only group and software profiles were refreshed',
            'Data Sources replaced Data Components, and detection guidance moved back into the matrices',
          ],
          answer: 1,
          explain: 'v18 moved detection content into Detection Strategies and Analytics as objects (691 Enterprise strategies of the 898 total, plus Mobile and ICS), bumped Data Components to v2.0, and deprecated Data Sources outright. It also added 12 Enterprise techniques including T1677 and 29 software entries.',
          hint: 'Two new object types, one deprecation — and the numbers are 898 and 2,032.',
        },
        {
          q: 'Your estate implements only the endpoint analytics of the session-cookie-theft strategy (AN1402-AN1404); the SaaS token-reuse analytic AN1406 has no rule. How is T1539 coverage scored?',
          options: [
            'Detection — three analytics implemented across platforms is a majority of the strategy',
            'None — the analytic that fires during an actual replay is missing, so nothing is covered',
            'Partial — endpoint acquisition is detected, but replay surfaces on the SaaS side, so the coverage claim is honest only at analytic grain',
            'Full — coverage is a property of the technique cell, and two rules already fire on cookie-store access',
          ],
          answer: 2,
          explain: 'v18\'s grain is the analytic: DET0509 with AN1402-AN1404 implemented but AN1406 unimplemented is partial, because T1550.004 replay — the stage that actually defeats MFA — surfaces in SaaS token reuse, not in the cookie-store read. Scoring the cell green from rule tags is coverage theater.',
          hint: 'Where does a replayed stolen cookie actually become visible — on the endpoint that lost it, or in the identity plane?',
        },
        {
          q: 'A teammate ports AN1406 into a rule by hardcoding the example cookie paths and token-reuse window copied from the strategy page. What did the port get wrong?',
          options: [
            'Nothing — mutable elements are constants every environment shares by design',
            'Mutable elements are environment parameters — cookie paths and reuse windows must be set per estate and documented in the rule, or the analytic drifts from the spec',
            'The window should always be widened to catch more, since false positives are free in hunting',
            'Analytics cannot be ported at all; only the strategy\'s prose description is implementable',
          ],
          answer: 1,
          explain: 'The strategy page marks cookie paths and token-reuse windows as mutable elements precisely because they vary per environment. A port that hardcodes the examples is a spec violation — and widening the window to dodge the question silently widens the detection.',
          hint: 'The lesson calls these "mutable" for a reason — mutable against what?',
        },
        {
          q: 'DET0080 (T1190 Exploit Public-Facing Application) is described as a multi-signal correlation strategy. What is the correct reading of its shape?',
          options: [
            'A single high-fidelity signature on the exploit request itself, tuned to zero false positives',
            'Correlation across signals: the request, the resulting error, and the post-exploitation process and egress behavior — no single signal is the detection',
            'A vulnerability-scan correlation that detects the technique before any exploit is attempted',
            'A WAF rule set that blocks the request so no post-exploitation signal is ever needed',
          ],
          answer: 1,
          explain: 'DET0080\'s value is the multi-signal pattern — request, then error, then post-exploit process and egress — because exploit attempts are noisy and individually ambiguous. It is also the stacking template for the exploit stage of any pipeline hunt.',
          hint: 'The request alone is ambiguous; where does the confidence come from?',
        },
        {
          q: 'Which migration plan for the coverage review is correct after v18?',
          options: [
            'Migrate all 898 strategies in one program so no layer is stale during the transition',
            'Keep the existing layer and add a column noting that Data Sources are deprecated, pending a future release',
            'Scope the first pass to the strategies your threat data cites, map rules to analytics with analytic IDs in metadata, regenerate the telemetry layer on Data Components v2.0, and wire regeneration into rule-merge CI',
            'Rebuild the layer from vendor product coverage matrices, since rule-tag mapping is obsolete under v18',
          ],
          answer: 2,
          explain: 'The lesson\'s plan is a scoped sprint: threat-cited strategies first (the DET0509 family for the stealer pipeline), analytic-grain mapping with IDs recorded, telemetry regenerated on Data Components v2.0 because the old Data Sources fields are deprecated, and CI-wired regeneration so the mapping cannot rot. A 898-strategy big-bang ships nothing.',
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
          'Access broker listing, stealer infection, credential sale, ransomware deployment',
          'Stealer infection (cookie/credential theft), log sale, broker listing of derived access, session replay or VPN login, ransomware deployment',
          'Ransomware deployment, credential sale, session replay, stealer infection',
          'Session replay, stealer infection, broker listing, ransomware deployment',
        ],
        answer: 1,
        explain: 'The supply chain runs: commodity infostealer acquires credentials and cookies, the log is sold, a broker lists the derived access (VPNs, M365 tenants, cookie-based access at $500-5,000), the buyer replays a session or logs into the sold VPN, and CYFIRMA\'s reporting has ransomware often deployed within 48 hours of the credentials surfacing.',
        hint: 'The infection comes first and the deployment last — what happens in between involves a market.',
      },
      {
        q: 'You need a detection for the moment a harvested session cookie is actually used against M365. Which v18 analytic is the right specification, and why?',
        options: [
          'AN1402 — it covers cookie-store file access on Windows, which is where the cookie was stolen',
          'AN1406 — the SaaS analytic for tokens reused from anomalous user agents, IPs or geolocations, including MFA-bypass attempts; replay surfaces in the identity plane',
          'AN1405 — Office macros touching browser paths are the delivery mechanism for cookie theft',
          'None of them — replay is only detectable by memory forensics on the endpoint',
        ],
        answer: 1,
        explain: 'The theft (AN1402-AN1404) and the use (AN1406) are different analytics at different data sources. A replayed cookie presents in SaaS sign-in telemetry as a valid session from anomalous context — the exact behavior AN1406 specifies — and it never trips MFA, so identity-plane analytics are where use becomes visible.',
        hint: 'The lesson\'s rule: endpoint analytics watch the theft, identity analytics watch the replay.',
      },
      {
        q: 'A stealer log containing your domain\'s accounts surfaced four hours ago. Which containment order matches the 48-hour disposition?',
        options: [
          'Revoke sessions and refresh tokens first, then reset credentials, then hunt for use and isolate confirmed acquisition hosts',
          'Reset all passwords first to lock the adversary out, then begin hunting for replay at leisure',
          'Isolate every host in the estate, then wait for the 48 hours to pass before touching identity',
          'Hunt for ransomware staging first, since encryption is imminent, and defer all credential work',
        ],
        answer: 0,
        explain: 'T1550.004 replay survives a password change, so session and token revocation come first; resets follow; the hunt for use and the isolation of confirmed acquisition hosts run in parallel against the 48-hour clock CYFIRMA measured. Hunting for staging matters, but credential work cannot wait behind it.',
        hint: 'Which containment action survives a password reset — that one goes first.',
      },
      {
        q: 'During the v18 re-base, the T1539 cell of your coverage layer was scored detection from rule tags. After mapping to DET0509, what does an analytic-grain re-score most likely reveal?',
        options: [
          'The score rises to full, because rule tags under v18 count for multiple analytics at once',
          'The score drops to partial or none where only one variant is implemented — for example two AN1402 rules with AN1406 absent — which is the coverage-theater shape at the new grain',
          'The score is unchanged; analytic mapping only renames rules for CI purposes',
          'The cell must be scored none until all five analytics are implemented simultaneously',
        ],
        answer: 1,
        explain: 'Analytic-grain scoring exposes duplicate-variant coverage: two rules implementing the same AN1402 is one variant of five, so the honest score is partial — and the worked case\'s lab replay proved the AN1406 gap was real. This is precisely the drift rule tags hide.',
        hint: 'What did the mapping script find when two rules both claimed the T1539 cell?',
      },
      {
        q: 'Eleven days after the May 2025 Lumma takedown, the developer posts a return on the XSS forum; hosting moves to Selectel; builds go fileless with AI-generated GitHub repos for distribution. What is the correct hunt response?',
        options: [
          'Retire the pipeline hunts — the seizure proved the family\'s infrastructure is permanently gone',
          'Hunt the new addresses from the forum post and keep the old retrohunt running indefinitely',
          'Key resurgence hunts on provider and delivery shape — first-seen destinations on the new ASN, ClickFix-shaped process chains, cookie-store reads — since addresses and builds rotate but the behavior holds',
          'Escalate to law enforcement and pause hunting until the family is re-disrupted',
        ],
        answer: 2,
        explain: 'The resurgence demonstrated exactly what rotates and what holds: addresses, hosting providers and delivery mechanisms change (Selectel, fileless ClickFix, AI-generated repos), while the acquisition behavior and the token-reuse pattern persist. Behavior-shaped tripwires survive the rotation; address watches do not.',
        hint: 'The lesson\'s constant refrain: which indicators survive a recompile and a hosting move?',
      },
    ],
}
