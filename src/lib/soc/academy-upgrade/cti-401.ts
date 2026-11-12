// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · CTI-401
// (Cyber Threat Intelligence Analyst)
//
// Researched Nov 2026 against primary reporting: the May 2025
// Lumma Stealer disruption (Microsoft DCU / DOJ / Europol) and
// its late-July 2025 resurgence (Trend Micro), Operation
// Endgame waves May 2024 → Nov 2026 (Europol/eucrim/Spamhaus/
// operation-endgame.com), ATT&CK v18 (attack.mitre.org,
// Oct 28 2025), Check Point Q2-2025 ransomware state, Flare's
// stealer-log market data, and Google Cloud/Mandiant's AI
// risk & resilience report (GTIG adversarial-misuse findings).
// Sources are listed at the bottom — all actually opened.
// ============================================================
import type { TrackLesson } from '../academy-types'
import type { QuizBankEntry } from '../academy-quiz-types'
import type { TrainingSelection } from '../training/types'

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
  pathId?: string,
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [], pathId })

export const CTI401_UPGRADE: TrackUpgrade = {
  trackCode: 'CTI-401',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing CTI-401 lesson
  // --------------------------------------------------------
  currency: {
    'cti-01': {
      h: '2026 reality check',
      md: `The 2025-2026 news cycle hands the lifecycle two new standing inputs. First, **disruption operations** — Microsoft DCU's May 2025 action against Lumma Stealer (~2,300 domains), the ongoing Endgame waves — now generate intelligence-relevant events monthly, so a PIR like "is the actor servicing my sector disrupted or rearming?" is a legitimate requirement, not a hobby. Second, **AI-accelerated processing** means collection is cheap and summaries are everywhere; Google's GTIG reporting shows even state actors using generative AI as a productivity multiplier. Your discipline does not change: an LLM-written feed summary is information, not analysis, and only a PIR decides whether it enters the corpus. Review your PIR set for a disruption-resilience question your leadership actually needs answered.`,
    },
    'cti-02': {
      h: '2026 reality check',
      md: `A new source class earned a place in the portfolio: **law-enforcement remediation data**. Operation Endgame's 2026 actions seized infrastructure holding victim credential sets and pushed them to remediation partners — operation-endgame.com documents 6.4 million victim datasets routed to Have I Been Pwned, DIVD, Sekoia, Shadowserver and NCSC channels — and Spamhaus distributed Endgame-stolen credential lists (username, endpoint, theft timestamp) for mandatory resets. These sources have unusually good provenance but a verification caveat — Spamhaus itself notes it "cannot individually verify every entry" — so they are retrohunt inputs, not auto-block lists. Score them on the same four axes as any feed, add a sweep runbook entry ("credentials dump landed — who in the estate?"), and expect the venue mix of stealer-log sources to keep shifting after every disruption.`,
    },
    'cti-03': {
      h: '2026 reality check',
      md: `**Finish grew an external arm.** F3EAD's finish step used to mean your containment; in 2025-2026 it also means coordinated takedowns you watch from the outside — Lumma's May 2025 seizure of roughly 2,300 domains including its five login panels, Endgame's May 2025 wave (300 servers, 650 domains, 20 arrest warrants). The analyst's job is the same structured discipline applied to someone else's operation: assess what the disruption actually changed (infrastructure, prices, affiliate distribution) against competing hypotheses — degraded, displaced, or marketing — and write checkable watchpoints. Trend Micro's verdict on Lumma ("even the most significant takedowns might only offer temporary relief") was testable: the family's tooling reappeared within weeks. State disruption-impact assessments at the confidence the evidence supports, and arm the falsifiers.`,
    },
    'cti-04': {
      h: '2026 reality check',
      md: `The naming maze got two new twists. ATT&CK v18 (October 28, 2025) added six Enterprise groups — Storm-0501, UNC3886, the Contagious Interview activity and others — so your alias tables and Navigator layers need a migration, not just an ingest. And **MaaS brands are not crews**: Lumma's developer is one tracked entity (Microsoft calls it Storm-2477; Trend Micro uses Water Kurita) servicing an unknown number of affiliates whose clusters are yours to build from observed infrastructure and tooling. Ransomware showed why the affiliate is the durable unit: Check Point's Q2 2025 reporting has RansomHub exiting and Qilin roughly doubling monthly victims (~35 to ~70) by absorbing its affiliates. Profile the service, its developer and its customer base as separate records with per-field confidence.`,
    },
    'cti-05': {
      h: '2026 reality check',
      md: `Disruption operations added a fourth evidence class to respect: **legal attribution** — seizure warrants, DOJ indictments, Europol press conferences and EU Most Wanted listings are state-made attribution statements with real evidentiary weight behind them, but they still name one slice of the ecosystem. The 2025 Lumma case shows the discipline: law enforcement attributed the service's developers and seized its panels, while the affiliates who actually touched victim estates remained mostly unnamed clusters. Your job stays the same — technical attribution for the crew that hit you, external claims (including legal ones) reported not adopted — with a MaaS-specific refinement: never collapse developer, affiliate and buyer into one "actor", because takedowns punish exactly one of them and the other two walk.`,
    },
    'cti-06': {
      h: '2026 reality check',
      md: `ATT&CK v18 (October 28, 2025) is the biggest structural change the standard has shipped in years: technique-page **detection content was replaced by two new object types — Detection Strategies and Analytics** (691 strategies and 1,739 analytics in Enterprise at release), **Data Sources were deprecated** (38 in Enterprise alone) with Data Components reworked, and the machine-readable representation moved to a new data model. Treat it like a schema migration: budget a mapping sprint, re-generate any Navigator layer or pipeline that parsed detections or data-source fields, and re-test downstream tooling before trusting old exports. The standards lesson of cti-06 holds — the transport will deliver whatever the publisher changes; only your mapping discipline decides whether the change reaches your detections silently or in a planned migration.`,
    },
    'cti-09': {
      h: '2026 reality check',
      md: `Lumma is the 2025-2026 casebook for malware intelligence on a MaaS family: Microsoft's teardown documents a tier-1 C2 set that is **hardcoded and regularly updated**, with fallback C2 hidden on **Steam profiles and Telegram channels** behind Cloudflare, a panel where paying affiliates build binaries, and up to six malware versions circulating. Two analyst adjustments follow. First, weight **config and network signatures over binary hashes** — the panel churns builds, so hashes age fast while the fallback-C2 pattern holds. Second, expect disruption to change extraction conditions: after the May 2025 takedown, Trend Micro observed the operator dropping public forums and hardening hosting, which raises the value of every config you can pull from your own telemetry. Track the family's config lineage the way cti-04 taught you to track a crew.`,
    },
    'cti-10': {
      h: '2026 reality check',
      md: `The Lumma resurgence is a masterclass in **infrastructure migration as a signal**. Trend Micro's July 2025 follow-up found the operator sharply reducing reliance on Cloudflare — the popular mask-and-front service that also enables monitoring — and spiking onto Russia-based Selectel hosting within days of the takedown, read as a move toward providers "perceived as less responsive to law enforcement". Law enforcement is chasing the hosting layer too: Operation Endgame's actions now target bulletproof hosters directly (a DOJ-led action was announced in late October 2026). Your cluster records should carry a **hosting-provider pattern field** next to ASN taste and registration habits: when a family's provider mix shifts after a disruption, that shift is itself campaign evidence and a hunt hypothesis — watch the migration, not just the domains.`,
    },
    'cti-11': {
      h: '2026 reality check',
      md: `Check Point's Q2 2025 state-of-ransomware reads like a churn report: 1,607 new victims listed across 75+ leak sites (down 6% against the trailing 12-month average), while RansomHub, Babuk-Babuk, FunkSec, BianLian, 8Base, Cactus and Hunters International all exited within the quarter; Qilin absorbed RansomHub affiliates and roughly doubled monthly victims, DragonForce claimed RansomHub migrations onto its "Cartel" platform, and Hunters International rebranded as **data-only extortion** (World Leaks). Estimated payment rates hit a historic low in the mid-20s percent range. The analyst takeaways: track **affiliates and their tooling as the persistent unit** while brands churn; treat leak-site volume as a lagging indicator; and expect extortion-only variants that never encrypt — your "ransomware" tracking needs a no-encryption branch.`,
    },
    'cti-12': {
      h: '2026 reality check',
      md: `Stealer-log economics are now documented well enough to teach: Flare's market guide describes logs carrying browser credentials **and session cookies that bypass MFA**, Telegram sale channels with 10-25 paid "seats" at several hundred dollars a month, autoshops like Russian Market selling a log once for about $10, and financial-credential logs commanding roughly $112 versus a ~$15 average on legacy markets — with initial access brokers buying logs in bulk and auctioning corporate access on XSS/Exploit. Flare tracks over a million new logs per week. Your moves: monitor log exposure for your domains as standing collection; treat disruption as a venue-shift, not a volume-shift (Lumma's takedown moved channels, demand kept flowing); and route a confirmed log hit to the BEC/session playbook — cookies make the "invalid credential" triage answer a lie.`,
    },
    'cti-13': {
      h: '2026 reality check',
      md: `Google's GTIG 2025 reporting gives the first broad evidence picture of **state actors using generative AI**: primarily as a productivity multiplier — translation, reconnaissance, phishing drafting, "vibe coding" of non-malicious snippets — with attempted guardrail bypasses largely failing and "no novel offensive capabilities" detected. Iranian influence operators were the heaviest Gemini users GTIG saw (75% of IO use), for persona development, messaging and translation. Later 2025 reporting crossed a line worth a profile field: GTIG documented **PROMPTSTEAL, APT28 malware that queries an LLM in live operations against Ukraine** — the first such observation. Nation-state tradecraft now includes AI-tooling lineage; your profiles should record it as a reported field with evidence dates, and your mirror-imaging checks should assume AI-accelerated reconnaissance rather than heroic autonomous hacking.`,
    },
    'cti-14': {
      h: '2026 reality check',
      md: `AI-generated content now pollutes the collection floor itself. Trend Micro documented Lumma distribution using **GitHub repositories with AI-generated READMEs** pushed by single-repo accounts — researcher-grade content shaping used as attacker camouflage. Influence-side, GTIG's reporting ties LLMs to persona development and multilingual messaging at IO scale. Your OSINT tradecraft inherits two verification duties: grade the **human provenance** of a source before trusting its content (account age, history breadth, cross-source corroboration — the sock-puppet check now must also ask "is this persona machine-written?"), and label machine-summarized or machine-translated capture in your records so downstream consumers know what was verified by a person. Passive-first discipline unchanged; synthetic-content skepticism added to it.`,
    },
    'cti-15': {
      h: '2026 reality check',
      md: `Dark web monitoring in 2026 is monitoring **venues that reconfigure after every disruption**. Lumma's post-takedown behavior (Trend Micro) shows the pattern: abandoned public underground forums for covert channels, hosting moved to providers seen as enforcement-averse, distribution pushed through closed Telegram ecosystems — where Flare describes log sellers limiting private channels to 10-25 paid seats. Two operational consequences: your monitoring stack needs seat-economics and channel-tracking coverage, not just forum scraping; and **verification discipline matters more, not less**, because venue churn produces stale data — even law-enforcement-derived credential dumps carry the caveat that entries cannot all be individually verified. Measure your dark web coverage by PIR questions answered, and expect the answer to include "the market moved" more often than it did in 2023.`,
    },
    'cti-07': {
      h: '2026 reality check',
      md: `Two 2025-2026 shifts land on the operationalization desk. First, **disruption events create standing hunt requirements**: when Lumma resurfaced within weeks of its May 2025 takedown (Trend Micro), the teams that already held resurgence tripwires — panel-domain patterns, hosting-provider pivots, ClickFix shapes — resumed coverage in hours, while everyone else started from the news. Make a "post-takedown watch" a standard play in your intel-to-hunt routing. Second, **ATT&CK v18 restructured detection guidance** into Detection Strategies and Analytics objects, so intel-to-detection mapping (the det-08 handoff) must be re-anchored on the new object types. Google/Mandiant's guidance to weight **Indicators of Activity over static IOCs** is the same behavioral-first instinct your routing rules already encode — keep routing to behavior, and treat the new v18 objects as the vocabulary for it.`,
    },
    'cti-08': {
      h: '2026 reality check',
      md: `Two product disciplines matured. First, the **disruption flash** is now a recurring product class, and it lives or dies on the evidence-inference boundary: seizure facts (domains, panels, dates, agencies) are reportable; ecosystem-impact claims need estimative language and watchpoints — Lumma's weeks-later return proved the "temporarily relieved" framing right, and your flash should have predicted the test. Second, **AI-assisted drafting is sanctioned practice**: Google/Mandiant's defender guidance explicitly lists report generation, query translation and retrospective analysis as legitimate LLM uses — but the human owns every judgment, and a product that lets generated text launder a single-source claim into confident prose loses its audience exactly once. Keep BLUF, confidence labels and the observed/reported/inferred marks; let the tool compress, never decide.`,
    },
    'cti-16': {
      h: '2026 reality check',
      md: `Sharing matured into two institutional patterns worth copying. **Public-private disruption coalitions**: the May 2025 Lumma action ran Microsoft's DCU alongside DOJ, Europol and international partners, and Operation Endgame turned seized credential troves into community remediation — its late-2026 actions routed **6.4 million victim datasets** to Have I Been Pwned, DIVD, Sekoia, Shadowserver and NCSC channels. Build intake for law-enforcement remediation feeds now (who receives them, who sweeps, who resets). **Feedback with specifics**: the communities that improved fastest told contributors exactly which attribute classes were usable and which were contaminated — reciprocity is measured in actionable feedback, not thank-yous. And keep the CVE-style concentration risk in mind when you wire critical reference data into pipelines: know your fallback when a single upstream source hiccups.`,
    },
  },
  // __PART2__
}
