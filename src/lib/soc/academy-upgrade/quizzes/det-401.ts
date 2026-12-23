// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the DET-401 Detection Engineering v56 upgrade.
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

export const DET401_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'detu-01',
      questions: [
        {
          q: 'What did ATT&CK v18 (October 28, 2025) do to per-technique detection content?',
          options: [
            'Removed all detection content pending a future release',
            'Replaced it with two object types — Detection Strategies and Analytics — each with its own stable id',
            'Renamed Detections to Countermeasures without structural change',
            'Moved all detection content into vendor documentation',
          ],
          answer: 1,
          explain: 'v18 replaced technique-page Detections with Detection Strategies (691 in Enterprise at release) and Analytics (1,739) as first-class, addressable objects — the migration target for anything that parsed the old content.',
          hint: 'Two new object types took over the job, with an object count each.',
        },
        {
          q: 'In DET0455 ("Abuse of PowerShell for Arbitrary Execution"), where do the log-source requirements now live?',
          options: [
            'In the deprecated Data Sources table',
            'In free prose on the technique page',
            'On Data Component rows attached to the strategy (DC0032, DC0064, DC0016)',
            'Inside the analytics code blocks',
          ],
          answer: 2,
          explain: 'v18 re-keyed coverage to Data Components v2.0 with named log sources — the PowerShell strategy lists three component rows — while the old Data Sources vocabulary is deprecated.',
          hint: 'The strategy names its telemetry through component rows, not the old data-source list.',
        },
        {
          q: 'What are Mutable Elements on an analytics object, and what should you do with them?',
          options: [
            'Fields that change per release — ignore them and author from scratch',
            'The published tuning knobs (like a script-block length threshold) — set them deliberately and record the values in the registry',
            'Encrypted configuration values requiring a license',
            'Editorial notes MITRE revises — read-only context',
          ],
          answer: 1,
          explain: 'Mutable Elements expose exactly where a published analytics expects tuning. Set them from your staging measurements and record the values beside your exclusion rationale — inherited defaults are a tuning gap wearing a published label.',
          hint: 'They replace the magic numbers rules used to bury in comments.',
        },
        {
          q: 'Your coverage dashboard still groups techniques by ATT&CK Data Source names. What is the correct v18-era response?',
          options: [
            'Leave it — Data Sources remain the canonical vocabulary',
            'Delete the dashboard; strategy pages make coverage tracking obsolete',
            'Convert the dashboard to static PDFs for audit purposes',
            'Re-key it to Data Components v2.0 with named log sources, keeping a deprecated-name translation table for the transition',
          ],
          answer: 3,
          explain: 'Data Sources are deprecated and log sources now hang off data components with qualified names (wineventlog:security style). Re-key the dashboard and keep a translation table so transition-quarter reports stay comparable.',
          hint: 'The zones and the logging-level ladder stay; the row keys moved.',
        },
        {
          q: 'What is the recommended posture for adopting a published strategy when your technique already has in-house content?',
          options: [
            'Discard in-house content wholesale — published analytics are always superior',
            'Ignore published objects — in-house content predates and outlives them',
            'Diff your logic against the published analytics, merge the variants you lack, keep what your telemetry uniquely supports, and tag with the strategy and analytics ids',
            'Mirror the published logic exactly, including values you cannot test',
          ],
          answer: 2,
          explain: 'Adaptation beats both extremes: the published strategy contributes variants, structure and log-source expectations; your telemetry context contributes terms (like SIEM-native rarity joins) it cannot express. The merge is documented and tagged both ways.',
          hint: 'The worked case merged AN1252 variants with a SIEM-native rarity term.',
        },
      ],
    },
    {
      id: 'detu-02',
      questions: [
        {
          q: 'Why do image-embedded QR codes defeat standard email security controls?',
          options: [
            'They encrypt the URL payload beyond scanner capability',
            'The URL never appears as text or a link — there is nothing to inspect, rewrite or detonate',
            'They expire before sandbox detonation can run',
            'Mail gateways cannot process image attachments at all',
          ],
          answer: 1,
          explain: 'The QR rides as an attachment or embedded graphic, so URL inspection, link rewriting and sandboxing have nothing to act on — and the fetch happens on the victim\'s device, often an unmanaged phone (IC3 FLASH, Jan 8 2026; Proofpoint).',
          hint: 'Ask what the mail pipeline can actually see in the message body.',
        },
        {
          q: 'In the Kimsuky FLASH chain, why do attackers use device-fingerprinting redirectors?',
          options: [
            'To compress QR images for faster scanning',
            'To shorten URLs so they fit inside QR codes',
            'To filter victims from analysts and sandboxes before serving the credential-harvest page',
            'To rotate expired TLS certificates automatically',
          ],
          answer: 2,
          explain: 'The redirector inspects the incoming device and serves the Microsoft 365/Okta/VPN harvest page only to plausible victims — analysts and analysis environments get a dead end. The pattern (fresh domains, fingerprint parameters) is the network-visible tell.',
          hint: 'The filter has two audiences: victims and everyone else.',
        },
        {
          q: 'Which detection does the lesson rank as the highest-precision workhorse for the credential-theft wave?',
          options: [
            'Payload signatures on QR graphics inside attachments',
            'Keyword rules on phishing lure language',
            'DNS entropy scoring on all outbound queries',
            'Token-replay detection: valid session use juxtaposed with new user-agent, ASN or impossible-travel geo',
          ],
          answer: 3,
          explain: 'The earliest reliably observable stage for most estates is the replay (T1550.004) — valid credentials or stolen session tokens re-used from unmatched infrastructure. Sign-in and conditional-access telemetry witness it; the QR and the phone usually do not.',
          hint: 'Where does the chain re-enter monitored space?',
        },
        {
          q: 'Per Microsoft reporting, what changed about phishing effectiveness in the AI-assisted era?',
          options: [
            'AI-assisted phishing is roughly three times more effective, and AI forgeries grew 195%',
            'AI phishing is cheaper but no more effective than legacy lures',
            'AI phishing only works against unmanaged mobile devices',
            'Effectiveness dropped as defenses caught up in 2025',
          ],
          answer: 0,
          explain: 'MDDR 2025 reported AI-driven phishing roughly three times as effective and AI forgeries up 195% — with 145M+ QR attacks and 89-95% of attachments leading to credential theft in the following year\'s window. Price the queue for victims, not obvious fakes.',
          hint: 'One multiplier on effectiveness, one growth number on forgeries.',
        },
        {
          q: 'What is the honest way to handle the unmanaged-mobile stage of a quishing chain?',
          options: [
            'Exclude mobile from the coverage map — it is out of scope for detection engineering',
            'Claim mobile coverage based on desktop sensor capability',
            'Wait for a mobile agent purchase before authoring any content for the chain',
            'Record it as a zone-one telemetry gap with a priced requirement and compensate with auth and identity-side content',
          ],
          answer: 3,
          explain: 'The phone is a designed blind spot. Name it on the map, file the telemetry requirement, and build the high-precision content where victims re-enter monitored space — the token replay and IdP events. Honest gaps beat fictional coverage.',
          hint: 'The det-02 zone system exists for exactly this honesty.',
        },
      ],
    },
]


  // --------------------------------------------------------
  // Module assessment (rewind) for the new module — spans both lessons
  // --------------------------------------------------------

export const DET401_NEW_REWIND: QuizBankEntry = {
    id: 'det401-m9',
    questions: [
      {
        q: 'Which pair of new object types did ATT&CK v18 introduce to carry detection content, and what happened to Data Sources?',
        options: [
          'Detection Strategies and Analytics; Data Sources deprecated with log sources re-keyed to Data Components v2.0',
          'Detection Rules and Analytics; Data Sources renamed to Log Sources',
          'Detection Strategies and Playbooks; Data Sources unchanged',
          'Countermeasures and Analytics; Data Sources promoted to techniques',
        ],
        answer: 0,
        explain: 'v18 replaced technique detections with Detection Strategies (691 in Enterprise at release) and Analytics (1,739), and deprecated Data Sources — coverage now keys to Data Components v2.0 with named log sources like wineventlog:security.',
        hint: 'The release counts were 691 strategies and 1,739 analytics.',
      },
      {
        q: 'What do Mutable Elements on a published analytics represent?',
        options: [
          'Randomized fields that defeat automation',
          'The published tuning knobs you are expected to set deliberately and record',
          'Deprecated fields scheduled for removal',
          'License-gated configuration exports',
        ],
        answer: 1,
        explain: 'They are the analytics\' tuning surface — like the script-block length threshold on the PowerShell analytics. Tune them from staging measurements and record the values; untouched defaults are a tuning gap wearing a published label.',
        hint: 'DET0455\'s analytics expose one for script-block length.',
      },
      {
        q: 'Why does quishing evade URL inspection, link rewriting and sandboxing, per the FBI FLASH and Proofpoint reporting?',
        options: [
          'QR codes rotate their payloads faster than sandboxes resolve',
          'QR mail always arrives encrypted',
          'The code rides as an attachment or embedded image, so no URL exists in the message for controls to act on',
          'Mobile devices bypass mail gateway logging entirely',
        ],
        answer: 2,
        explain: 'Image-embedded codes leave the message body URL-free — the scanner has nothing to inspect, rewrite or detonate, and the fetch happens on the victim\'s device, frequently an unmanaged phone outside fleet telemetry.',
        hint: 'Ask what the mail pipeline can even see.',
      },
      {
        q: 'A valid session token is replayed from a new ASN and user-agent 40 minutes after a phish. What should fire, and on what telemetry?',
        options: [
          'Nothing — valid credentials mean the sign-in is legitimate',
          'The QR rule only — replay is a low-severity footnote',
          'A token-replay rule (T1550.004) built on sign-in and conditional-access telemetry: valid session use juxtaposed with new device, ASN or geo context',
          'A DNS entropy rule — replay always tunnels',
        ],
        answer: 2,
        explain: 'The replay is the chain\'s MFA bypass and the earliest reliably observable stage: sign-in and conditional-access logs witness valid-token use from unmatched context. The worked case\'s drill fired it in under a minute with correct entities.',
        hint: 'Valid token, wrong context — which logs hold both halves?',
      },
      {
        q: 'What is the 2026 program posture this module teaches, in one sentence?',
        options: [
          'Author more rules per sprint to match the AI threat pace',
          'Migrate content onto ATT&CK v18\'s structured objects, detect the credential-theft wave where it re-enters monitored space, and document telemetry gaps honestly',
          'Replace the SIEM with an XDR platform and re-baseline',
          'Prioritize deepfake video detection over all phishing content',
        ],
        answer: 1,
        explain: 'Both lessons converge on the same posture: adopt the published object model (strategies, analytics, mutable elements), aim content at the observable stages of the 2026 credential-theft wave, and let honest zone-one gaps drive telemetry requirements instead of fiction.',
        hint: 'Structured content, observable stages, honest gaps.',
      },
    ],
}
