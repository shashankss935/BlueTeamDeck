// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the CTI-401 Threat Intelligence v56 upgrade.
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

export const CTI401_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'ctiu-01',
      questions: [
        {
          q: 'An Operation Endgame action seized infrastructure holding victim credential sets and routed 6.4 million datasets to remediation partners (Have I Been Pwned, DIVD, Sekoia, Shadowserver). What is the correct handling of those credential dumps in your pipeline?',
          options: [
            'Feed credentials into auth auto-blocks because police provenance proves validity',
            'Use as retrohunt/reset sweep inputs; provenance is high yet unverified per row',
            'Discard datasets outright because victim dumps sit outside CTI program liability',
            'Share the raw credential archive internally so employees self-audit passwords',
          ],
          answer: 1,
          explain: 'Remediation data has unusually good provenance, yet distributors themselves (Spamhaus) note they cannot individually verify every entry — so treat it as retrohunt/sweep input driving mandatory resets, never an auto-block list and never a raw dump.',
          hint: 'Good provenance, imperfect per-entry verification.',
        },
        {
          q: 'Two months after a major stealer takedown, telemetry shows the family\'s new builds arriving through fileless ClickFix delivery, hosting moved to a Russia-based provider, and public forum channels abandoned. Which hypothesis does this evidence best support?',
          options: [
            'Degraded — core capacity collapsed and remaining traffic reflects stray copycats',
            'Marketing — claimed scale was exaggerated and the enforcement action was theater',
            'Displaced with adjustments — demand held while hosting, venues, delivery moved',
            'Attribution miss — law enforcement seized unrelated third-party infrastructure',
          ],
          answer: 2,
          explain: 'Trend Micro Lumma follow-up (Selectel pivot, Cloudflare reduction, ClickFix fileless delivery, closed channels) fits displaced-with-adjustments: tooling and affiliate demand survived while observable surfaces moved.',
          hint: 'The tooling returned within weeks — what changed was where and how.',
        },
        {
          q: 'After RansomHub\'s exit, Qilin roughly doubled its monthly victims (~35 to ~70). What does this teach about the persistent unit to track in ransomware intelligence?',
          options: [
            'The leak-site brand, because extortion portal names stay most durable over time',
            'The affiliate crew, because operators and tooling migrate across rebranded RaaS',
            'The encryptor binary, because static PE hashes outlive affiliate crew turnovers',
            'The registrar nation, because hosting jurisdiction predicts crew migration paths',
          ],
          answer: 1,
          explain: 'Check Point Q2 2025 data shows the affiliate as the durable unit: brands (RansomHub, Hunters International/World Leaks) churned within one quarter while crews moved to Qilin and DragonForce. Tracking the brand orphans detections on rebrand.',
          hint: 'What walked away from the collapsed brand?',
        },
        {
          q: 'Your disruption flash must ship within the hour with partial evidence. Which line respects the evidence-inference boundary?',
          options: [
            'VaultStealer is dismantled and neutralized per the official enforcement statement',
            'Seizures confirmed; assess displaced (moderate confidence), review due in 30 days',
            'We assign 80% probability of return in 45 days derived purely from past seizures',
            'Withhold all flashes until full court filings publish; issue zero guidance today',
          ],
          answer: 1,
          explain: 'Seizure facts (domains, panels, dates, agencies) are reportable; ecosystem-impact claims require estimative language, confidence labels, armed falsifiers, and a review date. Claiming neutralization adopts an external statement as fact; assigning 80% from precedent alone is false precision; issuing nothing abandons decision support.',
          hint: 'Report the facts, estimate the impact, arm the falsifiers.',
        },
        {
          q: 'Designing the standing "post-takedown watch" for a MaaS stealer, which tripwire set best matches the documented Lumma resurgence pattern?',
          options: [
            'New CVE mentions, press-release keyword feeds, and public social logo monitoring',
            'Panel-domain patterns, enforcement-averse ASNs, ClickFix lures, market venues',
            'Pre-takedown binary hash watchlists scheduled for one monthly feed refresh cycle',
            'Underground forum sentiment scores tracking brand mentions after the disruption',
          ],
          answer: 1,
          explain: 'The documented resurgence moved hosting (Selectel), delivery (ClickFix fileless) and venues (closed Telegram) while retaining tooling patterns — those infrastructure and delivery shapes are what tripwires watch.',
          hint: 'Watch the migration, not the name.',
        },
      ],
    },
    {
      id: 'ctiu-02',
      questions: [
        {
          q: 'Per GTIG\'s January 2025 findings, what was the dominant documented pattern of generative AI misuse by threat actors?',
          options: [
            'Autonomous AI intrusion agents executing end-to-end breaches without operators',
            'Productivity multiplier (recon, translation, lures) lacking novel capabilities',
            'Mass automated zero-day discovery via LLM-driven binary fuzzing at global scale',
            'Self-propagating AI worms rewriting payloads across segmented enterprise LANs',
          ],
          answer: 1,
          explain: 'GTIG observed AI accelerating existing workflows — Iranian IO accounted for roughly 75% of documented Gemini abuse for personas, messaging and translation — with mostly failed guardrail bypasses and no novel offensive capabilities. Plan for faster humans, not autonomous agents.',
          hint: 'Faster humans, not autonomous agents.',
        },
        {
          q: 'A researcher account posts detailed "campaign analysis" of a stealer family. Which check set best grades authorship provenance for the AI era?',
          options: [
            'Verify spelling and punctuation quality, since LLM prose avoids basic mistakes',
            'Submit text to one stylometric detector and record its score as definitive proof',
            'Check account age, posting breadth, corroboration, and machine-authorship clues',
            'Confirm email verification badges and high-resolution headshot profile pictures',
          ],
          answer: 2,
          explain: 'Documented contamination — LLM-built personas at IO scale and AI-generated GitHub READMEs — is countered by layered provenance grading: account age, history breadth, cross-source corroboration, and machine-authorship checks.',
          hint: 'Layer the checks; no single detector decides.',
        },
        {
          q: 'Your pipeline ingests an LLM-summarized feed item whose confident prose claims infrastructure is "exclusively hosted" on one ASN. What is the professional handling?',
          options: [
            'Auto-block the full ASN range immediately given confident summary language',
            'Tag machine-summarized, verify primary source, keep low-confidence behavior',
            'Reject all LLM-summarized feeds categorically to prevent automated errors',
            'Escalate straight to hunting as verified since the feed vendor vetted text',
          ],
          answer: 1,
          explain: 'Machine summaries launder confidence — model prose is not source evidence. Label the machine step, trace to primary, prefer the behavior-level claim (which survives churn), and gate entry on PIR and corroboration.',
          hint: 'Label, trace, restate at behavior level, gate.',
        },
        {
          q: 'Why does the IOA-over-IOC shift matter more after AI entered the collection floor?',
          options: [
            'Static IOCs face strict cross-border privacy bans that behavioral IOAs bypass',
            'AI churns domains/hashes fast; behaviors and ATT&CK v18+ strategies endure churn',
            'Behavioral IOAs need zero SIEM investment while IOC lists demand heavy tooling',
            'Major commercial threat-intel vendors halted static IOC feed publishing in 2025',
          ],
          answer: 1,
          explain: 'Machine-generated infrastructure has the shortest IOC half-life on record; behavioral indicators — and ATT&CK v18+ Detection Strategies and Analytics objects, which replaced technique detections with Data Sources deprecated — stay actionable across the churn.',
          hint: 'Half-life: IOCs churn, behaviors persist.',
        },
        {
          q: 'Where does the analyst\'s authority end in an LLM-assisted workflow, per the sanctioned-use pattern?',
          options: [
            'LLM writes drafts and sets confidence tags; analyst reviews readability and tone',
            'LLM approves corpus entry whenever a summary blends two or more upstream feeds',
            'Analyst owns corpus, confidence, and judgments; LLM compresses, clusters, drafts',
            'Analyst signs off the final PDF while delegating intermediate ratings for speed',
          ],
          answer: 2,
          explain: 'Every documented failure mode reduces to generated text making a decision: confidence laundering, single-source promotion, delegated corpus gates. The sanctioned pattern is compression and drafting by the tool, judgment by the analyst.',
          hint: 'The tool compresses; it never decides.',
        },
      ],
    },
]

  // --------------------------------------------------------
  // Module assessment — spans both new lessons
  // --------------------------------------------------------

export const CTI401_NEW_REWIND: QuizBankEntry = {
    id: 'cti401-m9',
      questions: [
        {
          q: 'A disruption assessment concluded "displaced with adjustments, moderate confidence" two weeks after a stealer takedown. Which combined evidence set justifies that verdict?',
          options: [
            'Press release named the lead developer, establishing permanent gang shutdown',
            'Tripwires fired (new panels, ASN pivot, ClickFix) while log prices held steady',
            'Public Telegram channels closed down, ending adversary operational recruiting',
            'Global VirusTotal submission counts dipped 50 percent during the initial week',
          ],
          answer: 1,
          explain: 'Displaced means capability and demand persisted while surfaces moved: hosting pivot, new delivery shape and venue shift prove migration, while stable log prices prove demand intact. Submission dips or channel deletions alone do not prove capability loss.',
          hint: 'Migration evidence plus intact demand.',
        },
        {
          q: 'Which pairing of takedown facts versus impact claims is correctly separated?',
          options: [
            'Fact: "~2,300 domains seized"; estimate: "ecosystem significantly degraded"',
            'Fact: "family dismantled"; estimate: "300 backend servers seized by police"',
            'Fact: "all affiliates arrested"; estimate: "domains seized under warrants"',
            'Fact: "threat neutralized"; estimate: "operator login panels taken offline"',
          ],
          answer: 0,
          explain: 'Seizure facts — domains, servers, panels, warrants, funds (Lumma ~2,300 domains; Endgame 300 servers and 650 domains) — are reportable as observed; ecosystem-impact statements are estimates requiring estimative language and watchpoints. Each distractor promotes an inference into the facts column.',
          hint: 'Observed seizures versus ecosystem conclusions.',
        },
        {
          q: 'Spamhaus distributes seized credential lists (username, endpoint, theft timestamp) after an Endgame action. What is the runbook?',
          options: [
            'Run mandatory reset sweeps; log unverified-row caveat; never auto-block list',
            'Import listed usernames straight into IdP auto-block policies for isolation',
            'Archive solely for quarterly trend reports with zero operational triage steps',
            'Publish raw credential dumps publicly to notify affected external partners',
          ],
          answer: 0,
          explain: 'Law-enforcement remediation data has high provenance, yet per-entry verification is impossible by distributor caveat: sweep and reset, record the caveat in the runbook, and never auto-block or republish victim data.',
          hint: 'Good provenance, sweep not block.',
        },
        {
          q: 'GTIG\'s 2025 evidence picture of AI misuse implies which collection-planning adjustment?',
          options: [
            'Drop influence-operations tracking because synthetic noise ruined collection',
            'Expect faster recon/personas (~75% Gemini IO); keep state IO in graded plans',
            'Label all state phishing synthetic and retire manual lure-shape inspection',
            'Replace analyst hunt queues with autonomous AI agents matching threat actors',
          ],
          answer: 1,
          explain: 'The documented picture is productivity multiplication — translation, persona development, messaging, reconnaissance — not autonomy. Update mirror-imaging for speed, keep state IO reporting in graded plans, and maintain lure-shape analysis.',
          hint: 'Plan for speed, not autonomy.',
        },
        {
          q: 'An intel-to-detection handoff must be re-anchored after ATT&CK v18. What is the correct 2026 mapping practice?',
          options: [
            'Keep parsing prose detections and Data Sources — ATT&CK v18 is purely additive',
            'Map to Strategies/Analytics, retire Data Sources, prioritize behavioral IOAs',
            'Drop ATT&CK mapping altogether since LLM summaries replaced structured IDs',
            'Convert every handoff into static hash lists since behavior cannot scale',
          ],
          answer: 1,
          explain: 'ATT&CK v18 (October 28, 2025) replaced technique-page detections with Detection Strategies (691 Enterprise) and Analytics (1,739) and deprecated Data Sources — a schema migration favoring behavior-first IOA vocabulary.',
          hint: 'A schema migration toward behavior.',
        },
      ],
    }
