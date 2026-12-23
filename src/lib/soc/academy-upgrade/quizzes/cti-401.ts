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
            'Auto-block the credentials at authentication gateways — law-enforcement provenance makes them authoritative',
            'Sweep the estate with them as retrohunt inputs and force resets per policy — provenance is high but the entries cannot all be individually verified',
            'Discard them — victim credential data is outside CTI scope and creates liability',
            'Publish them internally as a raw dump so every employee can check their own accounts',
          ],
          answer: 1,
          explain: 'Remediation data has unusually good provenance, but the distributors themselves (Spamhaus) note they cannot individually verify every entry — so it is retrohunt/sweep input driving mandatory resets, never an auto-block list and never a raw dump.',
          hint: 'Good provenance, imperfect per-entry verification.',
        },
        {
          q: 'Two months after a major stealer takedown, telemetry shows the family\'s new builds arriving through fileless ClickFix delivery, hosting moved to a Russia-based provider, and public forum channels abandoned. Which hypothesis does this evidence best support?',
          options: [
            'Degraded — the operation collapsed and the activity is residual copycats',
            'Marketing — the family never really existed; the takedown was theater',
            'Displaced with adjustments — capability and demand persisted; hosting, venues and delivery shape changed',
            'Attribution failure — the seizure targeted the wrong infrastructure entirely',
          ],
          answer: 2,
          explain: 'Trend Micro\'s Lumma follow-up (Selectel pivot, Cloudflare reduction, ClickFix fileless delivery, closed channels) fits displaced-with-adjustments: tooling and affiliate demand survived while the observable surface moved. Degraded would require sustained capability loss, and the evidence shows migration, not loss.',
          hint: 'The tooling returned within weeks — what changed was where and how.',
        },
        {
          q: 'After RansomHub\'s exit, Qilin roughly doubled its monthly victims (~35 to ~70). What does this teach about the persistent unit to track in ransomware intelligence?',
          options: [
            'The brand — leak-site names are the durable tracking identifier',
            'The affiliate — crews and their tooling migrate between brands, so affiliate-level tracking survives brand churn',
            'The encryptor binary — hash families outlive the crews that deploy them',
            'The country of registration — legal jurisdiction predicts affiliate movement',
          ],
          answer: 1,
          explain: 'Check Point\'s Q2 2025 data shows the affiliate as the durable unit: brands (RansomHub, Hunters International/World Leaks) churned within a single quarter while their crews and tooling moved to platforms like Qilin and DragonForce. Tracking the brand orphans your content on every rebrand.',
          hint: 'What walked away from the collapsed brand?',
        },
        {
          q: 'Your disruption flash must ship within the hour with partial evidence. Which line respects the evidence-inference boundary?',
          options: [
            '"VaultStealer is dismantled; the threat is neutralized per the law-enforcement statement"',
            '"Panel and domain seizures are confirmed facts; I assess the ecosystem is displaced rather than degraded — moderate confidence, watchpoints armed, review in 30 days"',
            '"We estimate 80% probability the family returns within 45 days, based on precedent alone"',
            '"No assessment until all seizure details are public — issue nothing today"',
          ],
          answer: 1,
          explain: 'Seizure facts (domains, panels, dates, agencies) are reportable; ecosystem-impact claims need estimative language, confidence labels, armed falsifiers and a review date. Option 1 adopts an external claim as fact; option 2 is false precision from precedent alone; option 3 abandons the decision-support duty.',
          hint: 'Report the facts, estimate the impact, arm the falsifiers.',
        },
        {
          q: 'Designing the standing "post-takedown watch" for a MaaS stealer, which tripwire set best matches the documented Lumma resurgence pattern?',
          options: [
            'New CVE mentions, press-release keyword alerts and logo monitoring on social media',
            'Panel-domain naming patterns, hosting-provider migration toward enforcement-averse ASNs, delivery-shape changes such as ClickFix, and venue shifts in log markets',
            'Binary hash watchlists built from the pre-takedown builds, refreshed monthly',
            'Sentiment analysis of underground forums for mentions of the family brand',
          ],
          answer: 1,
          explain: 'The documented resurgence moved hosting (Selectel), delivery (ClickFix fileless) and venues (closed Telegram) while keeping tooling patterns — those behavioral and infrastructure shapes are what tripwires should watch. Panel builds churn hashes faster than monthly refreshes; brand sentiment rebrands itself away.',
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
            'Autonomous AI hacking agents conducting intrusions without human operators',
            'A productivity multiplier — translation, reconnaissance, phishing drafting, debugging — with no novel offensive capabilities documented',
            'Mass-scale zero-day discovery through automated vulnerability scanning',
            'Self-replicating AI worms spreading autonomously across networks',
          ],
          answer: 1,
          explain: 'GTIG observed AI as an accelerator of existing workflows — with Iranian IO accounting for roughly 75% of documented Gemini abuse for personas, messaging and translation — largely failed guardrail bypasses, and no novel offensive capabilities. The exceptions were in-the-loop cases like PROMPTSTEAL. Plan for faster humans, not autonomous agents.',
          hint: 'Faster humans, not autonomous agents.',
        },
        {
          q: 'A researcher account posts detailed "campaign analysis" of a stealer family. Which check set best grades authorship provenance for the AI era?',
          options: [
            'Verify the writing has no spelling errors — AI text is error-free',
            'Run a single stylometric detector and accept its verdict as conclusive',
            'Account age, posting-history breadth, cross-source corroboration, plus a machine-authorship check — the sock-puppet test extended for synthetic personas',
            'Check whether the account has a verified email and a real profile photo',
          ],
          answer: 2,
          explain: 'The documented contamination — LLM-built personas at IO scale and AI-generated GitHub READMEs — is defeated by layered provenance grading: how old, how broad, corroborated where, and is the persona machine-written. Grammar checks and single-tool verdicts are exactly what synthetic content defeats.',
          hint: 'Layer the checks; no single detector decides.',
        },
        {
          q: 'Your pipeline ingests an LLM-summarized feed item whose confident prose claims infrastructure is "exclusively hosted" on one ASN. What is the professional handling?',
          options: [
            'Block the ASN range immediately — the summary is confident and specific',
            'Label it machine-summarized, trace the claim to its primary source, restate it at behavior level (hosting migration toward enforcement-averse providers), and enter it at low confidence pending corroboration',
            'Reject all AI-summarized content categorically — machine steps always disqualify a source',
            'Forward it to the hunt team as verified, since the aggregator already vetted it',
          ],
          answer: 1,
          explain: 'Machine summaries launder confidence — the model\'s prose is not the source\'s evidence. Label the machine step, trace to primary, prefer the behavior-level claim (which survives churn) over the literal IOC-grade claim, and gate entry on the PIR and corroboration. Categorical rejection throws away usable signal.',
          hint: 'Label, trace, restate at behavior level, gate.',
        },
        {
          q: 'Why does the IOA-over-IOC shift matter more after AI entered the collection floor?',
          options: [
            'IOCs are legally restricted while IOAs are not',
            'AI-generated content churns domains, hashes and infrastructure faster than IOC lists can age them, while behavior and TTP patterns survive the churn — and ATT&CK v18\'s Detection Strategies and Analytics provide the vocabulary',
            'IOAs require no tooling investment while IOCs need pipelines',
            'Vendors stopped publishing IOCs entirely in 2025',
          ],
          answer: 1,
          explain: 'Machine-generated infrastructure has the shortest IOC half-life in the field\'s history; behavioral indicators — and v18\'s Detection Strategies and Analytics objects, which replaced technique detections with Data Sources deprecated — stay actionable across the churn. The routing discipline already favored behavior; the ecosystem confirmed it.',
          hint: 'Half-life: IOCs churn, behaviors persist.',
        },
        {
          q: 'Where does the analyst\'s authority end in an LLM-assisted workflow, per the sanctioned-use pattern?',
          options: [
            'The LLM drafts the report and assigns the confidence labels; the analyst reviews for tone',
            'The LLM decides which sources enter the corpus if its summary cites two or more feeds',
            'The analyst owns every judgment — corpus entry, confidence labels and product decisions — while the LLM compresses, translates, clusters and drafts',
            'The analyst only approves the final PDF; intermediate judgments are delegated for speed',
          ],
          answer: 2,
          explain: 'Every documented failure mode reduces to generated text making a decision: confidence laundering, single-source claims promoted to confident prose, corpus gates delegated. The sanctioned pattern is compression and drafting by the tool, judgment by the analyst — recorded in the product\'s provenance line.',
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
          'The press release named the developer, so the family is finished',
          'Resurgence tripwires fired (new panel domains, an enforcement-averse hosting pivot, ClickFix delivery) while market prices for the family\'s logs stayed stable',
          'The family\'s Telegram channels were deleted, so collection is impossible',
          'VirusTotal submissions dropped 50% in the first week',
        ],
        answer: 1,
        explain: 'Displaced means capability and demand persisted while the surface moved: hosting pivot, new delivery shape and venue shift are migration evidence, and stable log prices show demand intact. A submission dip alone is consistent with migration; channel deletion is a venue move, not capability loss.',
        hint: 'Migration evidence plus intact demand.',
      },
      {
        q: 'Which pairing of takedown facts versus impact claims is correctly separated?',
        options: [
          'Facts: "roughly 2,300 domains were seized"; claim needing confidence language: "the top infostealer ecosystem is significantly degraded"',
          'Facts: "the family is dismantled"; claims: "300 servers were taken"',
          'Facts: "affiliates were arrested worldwide"; claims: "domains were seized"',
          'Facts: "the threat is neutralized"; claims: "the login panels were seized"',
        ],
        answer: 0,
        explain: 'Seizure facts — domains, servers, panels, warrants, funds (Lumma\'s ~2,300 domains; Endgame\'s 300 servers and 650 domains) — are reportable as observed; ecosystem-impact statements are estimates requiring estimative language and watchpoints. Options 2-4 each promote an inference into the facts column.',
        hint: 'Observed seizures versus ecosystem conclusions.',
      },
      {
        q: 'Spamhaus distributes seized credential lists (username, endpoint, theft timestamp) after an Endgame action. What is the runbook?',
        options: [
          'Mandatory reset sweep driven by the lists, with the "cannot individually verify every entry" caveat recorded — retrohunt input, never auto-block',
          'Direct auto-block of all listed usernames on the identity provider',
          'Archive for threat-landscape reporting only; no operational action',
          'Public republishing to warn affected third parties immediately',
        ],
        answer: 0,
        explain: 'Law-enforcement remediation data has unusually good provenance, but per-entry verification is impossible by the distributor\'s own note: sweep and reset, record the caveat on the runbook entry, and never auto-block or republish victim data.',
        hint: 'Good provenance, sweep not block.',
      },
      {
        q: 'GTIG\'s 2025 evidence picture of AI misuse implies which collection-planning adjustment?',
        options: [
          'Deprioritize influence-operations collection — AI made it too noisy to be usable',
          'Assume AI-accelerated reconnaissance and persona-building in mirror-imaging, and keep state IO use (~75% of documented Gemini abuse) in collection plans as gradable reporting',
          'Treat all state phishing as AI-generated and retire lure-shape analysis',
          'Fund autonomous AI threat-hunting agents to counter AI threat actors',
        ],
        answer: 1,
        explain: 'The documented picture is productivity multiplication — translation, persona development, messaging, reconnaissance — not autonomy. Mirror-imaging updates for speed, state IO reporting stays collectible and gradeable, and lure-shape analysis survives because the delivery end is still human-reviewed output.',
        hint: 'Plan for speed, not autonomy.',
      },
      {
        q: 'An intel-to-detection handoff must be re-anchored after ATT&CK v18. What is the correct 2026 mapping practice?',
        options: [
          'Keep parsing technique detections and data-source fields — v18 is additive',
          'Map to Detection Strategies and Analytics objects, treat Data Sources as deprecated, and prefer behavioral indicators over IOC-only products churned by AI-generated infrastructure',
          'Abandon ATT&CK mapping — AI summaries replaced structured techniques',
          'Convert all detections to hash watchlists, since behavior is unfeasible at scale',
        ],
        answer: 1,
        explain: 'v18 replaced technique-page detections with Detection Strategies and Analytics (691 strategies and 1,739 analytics in Enterprise at release) and deprecated Data Sources — a schema migration, not an addition — and it lands exactly where the IOA-over-IOC guidance points: behavior-first vocabulary.',
        hint: 'A schema migration toward behavior.',
      },
    ],
}
