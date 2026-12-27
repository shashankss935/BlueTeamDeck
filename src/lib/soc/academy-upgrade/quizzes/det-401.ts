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
          q: 'What did MITRE ATT&CK v18 (October 28, 2025) do to per-technique detection content?',
          options: [
            'Removed all detection guidance entirely pending a future schema overhaul',
            'Replaced prose with Detection Strategies and Analytics carrying stable IDs',
            'Renamed Detections to Countermeasures without altering the underlying model',
            'Migrated every detection note exclusively into partner vendor documentation',
          ],
          answer: 1,
          explain: 'ATT&CK v18 replaced technique-page Detections with Detection Strategies (691 in Enterprise at release) and Analytics (1,739) as first-class, addressable objects — the migration target for anything that parsed the old content.',
          hint: 'Two new object types took over the job, with an object count each.',
        },
        {
          q: 'In DET0455 ("Abuse of PowerShell for Arbitrary Execution"), where do the log-source requirements now live?',
          options: [
            'Inside the legacy Enterprise Data Sources table attached to the technique',
            'Inside narrative prose paragraphs embedded within the main technique page',
            'On Data Component v2.0 rows attached to the strategy (DC0032, DC0064, DC0016)',
            'Hardcoded directly inside each published analytic pseudocode snippet block',
          ],
          answer: 2,
          explain: 'ATT&CK v18 re-keyed coverage to Data Components v2.0 with named log sources — the PowerShell strategy lists three component rows — while the old Data Sources vocabulary is deprecated.',
          hint: 'The strategy names its telemetry through component rows, not the old data-source list.',
        },
        {
          q: 'What are Mutable Elements on an analytics object, and what should you do with them?',
          options: [
            'Fields deprecated each release cycle; ignore them and draft rules from scratch',
            'Published tuning knobs (e.g. length thresholds); set deliberately and log values',
            'Licensed vendor parameters encrypted inside STIX bundles until activated locally',
            'Read-only editorial comments maintained by MITRE for historical version context',
          ],
          answer: 1,
          explain: 'Mutable Elements expose exactly where a published analytic expects tuning. Set them from staging measurements and record the values beside your exclusion rationale — inherited defaults are a tuning gap wearing a published label.',
          hint: 'They replace the magic numbers rules used to bury in comments.',
        },
        {
          q: 'Your coverage dashboard still groups techniques by ATT&CK Data Source names. What is the correct v18-era response?',
          options: [
            'Keep existing keys intact because Data Sources remain the canonical standard',
            'Retire the coverage dashboard because strategy pages replace gap tracking',
            'Export the current dashboard as static PDFs for quarterly audit compliance',
            'Re-key to Data Components v2.0 with named log sources plus a mapping table',
          ],
          answer: 3,
          explain: 'Data Sources are deprecated and log sources now hang off data components with qualified names (wineventlog:security style). Re-key the dashboard and keep a translation table so transition-quarter reports stay comparable.',
          hint: 'The zones and the logging-level ladder stay; the row keys moved.',
        },
        {
          q: 'What is the recommended posture for adopting a published strategy when your technique already has in-house content?',
          options: [
            'Discard custom rules wholesale because published analytics always beat local logic',
            'Ignore published objects because internal rules predate and outlast new releases',
            'Diff logic, merge missing variants, retain unique local joins, and tag both IDs',
            'Mirror published syntax verbatim, including unverified defaults you cannot test',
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
            'Embedded matrix payloads are asymmetrically encrypted past gateway decryption',
            'The URL exists strictly as pixels, leaving no text link to inspect or rewrite',
            'Encoded redirect links expire automatically before sandbox detonation completes',
            'Secure email gateways cannot parse raster image attachments of any file format',
          ],
          answer: 1,
          explain: 'The QR rides as an attachment or embedded graphic, so URL inspection, link rewriting and sandboxing have nothing to act on — and the fetch happens on the victim device, often an unmanaged phone (IC3 FLASH, Jan 8 2026; Proofpoint).',
          hint: 'Ask what the mail pipeline can actually see in the message body.',
        },
        {
          q: 'In the Kimsuky FLASH chain, why do attackers use device-fingerprinting redirectors?',
          options: [
            'To compress high-resolution QR graphics so embedded attachments scan cleanly',
            'To shorten lengthy phishing destinations so links fit low-density QR matrices',
            'To filter victims from sandboxes and analysts before serving harvest pages',
            'To rotate expiring TLS certificates across front-end domains automatically',
          ],
          answer: 2,
          explain: 'The redirector inspects the incoming device and serves the Microsoft 365/Okta/VPN harvest page only to plausible victims — analysts and analysis environments get a dead end. Fresh domains and fingerprint parameters are the network-visible tell.',
          hint: 'The filter has two audiences: victims and everyone else.',
        },
        {
          q: 'Which detection does the lesson rank as the highest-precision workhorse for the credential-theft wave?',
          options: [
            'Computer-vision QR signatures scanning every inline attachment image at ingress',
            'Weighted keyword scoring rules inspecting phishing lure urgency language in bodies',
            'Shannon-entropy calculations targeting every outbound recursive DNS lookup query',
            'Token-replay logic matching valid sessions to odd user agents, ASNs, or geo jumps',
          ],
          answer: 3,
          explain: 'The earliest reliably observable stage for most estates is the replay (T1550.004) — valid credentials or stolen session tokens re-used from unmatched infrastructure. Sign-in and conditional-access telemetry witness it; the QR and the phone usually do not.',
          hint: 'Where does the chain re-enter monitored space?',
        },
        {
          q: 'Per Microsoft reporting, what changed about phishing effectiveness in the AI-assisted era?',
          options: [
            'AI-assisted phishing converts ~3x more often, with synthetic forgeries up 195%',
            'AI lures lower drafting cost yet match legacy click-through effectiveness rates',
            'AI campaigns succeed only when delivered to unmanaged personal mobile devices',
            'Overall phishing click rates fell steadily as automated gateway filters matured',
          ],
          answer: 0,
          explain: 'MDDR 2025 reported AI-driven phishing roughly three times as effective and AI forgeries up 195% — with 145M+ QR attacks and 89-95% of attachments leading to credential theft in the following window. Price the queue for victims, not obvious fakes.',
          hint: 'One multiplier on effectiveness, one growth number on forgeries.',
        },
        {
          q: 'What is the honest way to handle the unmanaged-mobile stage of a quishing chain?',
          options: [
            'Exclude personal phones from coverage maps as permanently outside SOC scope',
            'Mark mobile covered based on existing desktop EDR agent efficacy estimates',
            'Pause identity rule engineering until mobile threat-defense agents deploy',
            'Log a zone-one telemetry gap and compensate with auth and IdP detections',
          ],
          answer: 3,
          explain: 'The phone is a designed blind spot. Name it on the map, file the telemetry requirement, and build high-precision content where victims re-enter monitored space — token replay and IdP events. Honest gaps beat fictional coverage.',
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
        q: 'Which pair of new object types did MITRE ATT&CK v18 introduce to carry detection content, and what happened to Data Sources?',
        options: [
          'Detection Strategies and Analytics; Data Sources deprecated under DC v2.0',
          'Detection Rules and Analytics; Data Sources renamed directly to Log Sources',
          'Detection Strategies and Playbooks; Data Sources kept unchanged in v2.0',
          'Countermeasures and Analytics; Data Sources elevated into primary techniques',
        ],
        answer: 0,
        explain: 'ATT&CK v18 (October 28, 2025) replaced technique detections with Detection Strategies (691 in Enterprise at release) and Analytics (1,739), and deprecated Data Sources — coverage now keys to Data Components v2.0 with named log sources like wineventlog:security.',
        hint: 'The release counts were 691 strategies and 1,739 analytics.',
      },
      {
        q: 'What do Mutable Elements on a published analytics represent?',
        options: [
          'Randomized STIX identifiers designed to prevent unauthorized rule copying',
          'Published tuning knobs you are expected to set deliberately and document',
          'Deprecated schema fields retained briefly until scheduled full retirement',
          'License-gated vendor export fields populated only in commercial platforms',
        ],
        answer: 1,
        explain: 'They are the analytic tuning surface — like the script-block length threshold on the PowerShell analytic. Tune them from staging measurements and record the values; untouched defaults are a tuning gap wearing a published label.',
        hint: 'DET0455\'s analytics expose one for script-block length.',
      },
      {
        q: 'Why does quishing evade URL inspection, link rewriting and sandboxing, per the FBI FLASH and Proofpoint reporting?',
        options: [
          'Embedded QR links rotate destination hosts faster than sandbox queues execute',
          'QR-bearing phishing emails arrive end-to-end encrypted by the sender server',
          'The destination rides inside an image, leaving no message URL to inspect',
          'Mobile cameras automatically suppress standard mail-gateway audit logging',
        ],
        answer: 2,
        explain: 'Image-embedded codes leave the message body URL-free — the scanner has nothing to inspect, rewrite or detonate, and the fetch happens on the victim device, frequently an unmanaged phone outside fleet telemetry.',
        hint: 'Ask what the mail pipeline can even see.',
      },
      {
        q: 'A valid session token is replayed from a new ASN and user-agent 40 minutes after a phish. What should fire, and on what telemetry?',
        options: [
          'Nothing — passing authentication flags confirms the session belongs to the user',
          'Mail QR signature rule only — replay events stay low-priority audit notes',
          'T1550.004 token-replay rule on auth logs matching valid tokens to odd context',
          'High-entropy DNS tunneling alert — session replays rely on DNS transport',
        ],
        answer: 2,
        explain: 'The replay is the MFA bypass and the earliest reliably observable stage: sign-in and conditional-access logs witness valid-token use from unmatched context. The worked case drill fired it in under a minute with correct entities.',
        hint: 'Valid token, wrong context — which logs hold both halves?',
      },
      {
        q: 'What is the 2026 program posture this module teaches, in one sentence?',
        options: [
          'Increase raw rule output each sprint to outpace AI-generated lure velocity',
          'Adopt v18+ structured objects, detect replay on IdP, log real telemetry gaps',
          'Swap the existing SIEM for an XDR console and reset all baseline detections',
          'Prioritize deepfake video detection above credential-theft identity rules',
        ],
        answer: 1,
        explain: 'Both lessons converge on the same posture: adopt the published object model (strategies, analytics, mutable elements), aim content at observable stages of the 2026 credential-theft wave, and let honest zone-one gaps drive telemetry requirements.',
        hint: 'Structured content, observable stages, honest gaps.',
      },
    ],
}
