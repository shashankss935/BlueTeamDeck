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
import type { TrackUpgrade } from './types'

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
      md: `Google's GTIG 2025 reporting gives the first broad evidence picture of **state actors using generative AI**: primarily as a productivity multiplier — translation, reconnaissance, phishing drafting, "vibe coding" of non-malicious snippets — with attempted guardrail bypasses largely failing and "no novel offensive capabilities" detected. Iranian influence operators were the heaviest Gemini users GTIG saw (75% of IO use), for persona development, messaging and translation. Later 2025 reporting crossed a line worth a profile field: GTIG documented **PROMPTSTEAL, APT28 malware that queries an LLM in live operations against Ukraine** — the first such observation. Nation-state tradecraft now includes AI-tooling lineage: record it in profiles as a reported field with evidence dates, and assume AI-accelerated reconnaissance in mirror-imaging checks — not heroic autonomous hacking.`,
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
  // --------------------------------------------------------
  // New lessons — 2026 emergent topics
  // --------------------------------------------------------
  newLessons: [
    {
      id: 'ctiu-01',
      title: 'Disruption operations and the post-takedown ecosystem: what Lumma-class actions actually change',
      mins: 18,
      objectives: [
        'Dissect a takedown announcement into seizure facts (domains, panels, servers, warrants, funds) versus impact claims, and state each at the confidence the evidence supports.',
        'Apply the degraded/displaced/marketing hypothesis tree to a post-takedown ecosystem and arm the falsifiers that decide between the branches.',
        'Track resurgence signals — hosting-provider pivots, venue migration, delivery-shape changes, market price stability — as time-series evidence rather than one-off news items.',
        'Integrate law-enforcement remediation data (Endgame, Spamhaus, HIBP channels) into collection and sweeping with its verification caveats intact.',
        'Produce a disruption flash and a standing post-takedown watch that turns a headline into hunt tripwires and a review schedule.',
      ],
      sections: [
        {
          h: 'Anatomy of a takedown: what actually gets seized',
          md: `On May 21, 2025 Microsoft's Digital Crimes Unit, the DOJ and Europol seized roughly **2,300 Lumma domains**, including the five login panels affiliates used to build and manage payloads; Europol counted **394,000 infected Windows machines** between March 16 and May 16, 2025, and the developer Microsoft tracks as **Storm-2477** lost its service desk, not its binaries. Operation Endgame shows the other shape: the May 2025 wave took **300 servers, 650 domains and 20 arrest warrants**, seized **EUR 3.5 million in crypto**, and hit Bumblebee, Latrodectus, Qakbot, DanaBot, Trickbot and WarmCookie; by November 2026 its "Season 4" entry logged another 235 servers and 257 domains. Read the seizure list precisely: domains, panels and hosting are gone, but builders sitting on affiliate machines, victim data already exfiltrated and the crews themselves mostly are not. That asymmetry is the whole prediction problem.`,
        },
        {
          h: 'The resurgence pattern: degraded, displaced or marketing',
          md: `Two months after the takedown, Trend Micro's July 22, 2025 follow-up found Lumma operating again: the operator pivoted to **Selectel**, a Russia-based host read as perceived as less responsive to law enforcement, sharply cut its Cloudflare reliance, pushed malware through **ClickFix fileless delivery**, and seeded GitHub repositories with **AI-generated READMEs**. The analyst discipline is the three-hypothesis tree from cti-03: **degraded** (capability lost and stays lost), **displaced** (moved venues, same capability) and **marketing** (a rebrand or claimed return held to keep attention). Lumma's data supports displaced-with-adjustments: distribution, hosting and forum posture all changed; the core tooling and affiliate demand did not. Trend Micro's own verdict — even the most significant takedowns might only offer temporary relief — was a falsifiable claim, and the falsifier fired within weeks. Score every post-takedown announcement against that tree instead of against the press release.`,
        },
        {
          h: 'Prices and venues: the measurable aftermath',
          md: `Disruption moves venues, rarely demand. The stealer-log economy stayed liquid through the Lumma action: Flare's market data shows autoshops like **Russian Market** selling a log once for about **$10**, private Telegram sale channels renting **10-25 paid seats at $200-500 a month**, initial access brokers buying logs in bulk and auctioning corporate access on XSS and Exploit forums, and roughly **1.3 million new logs a week** entering the market. Ransomware shows the affiliate-side version: Check Point's Q2 2025 report counts **1,607 victims**, has RansomHub, BianLian, Cactus, 8Base, FunkSec and Hunters International exiting within the quarter, and Qilin roughly doubling monthly victims (~35 to ~70) by absorbing RansomHub affiliates — Hunters rebranded as data-only extortion (**World Leaks**). Track the migration of hosting, channels and brands as a time series: the shift itself is campaign evidence.`,
        },
        {
          h: 'How disruption lands in CTI products',
          md: `Three product habits make disruption intelligence usable. First, the **disruption flash** with a hard evidence-inference line: seizure facts (domains, panels, dates, agencies) are reportable; impact claims ("the top stealer is gone") are estimates that need confidence language and watchpoints. Second, **remediation data as a new source class**: Operation Endgame routed **6.4 million victim datasets** to Have I Been Pwned, DIVD, Sekoia, Shadowserver and NCSC channels, and Spamhaus distributed seized credential lists (username, endpoint, theft timestamp) for mandatory resets — unusually good provenance, with the caveat Spamhaus itself prints that it cannot individually verify every entry, so retrohunt input, never auto-block. Third, a standing **post-takedown watch play**: panel-domain patterns, hosting-provider pivots and delivery-shape changes tripwired before the resurgence, so coverage resumes in hours instead of starting from the news.`,
        },
        {
          h: 'What the Endgame model teaches',
          md: `Operation Endgame is the longitudinal case: a standing operation (the May 2024 wave hit IcedID, Smokeloader, SystemBC, Pikabot and Bumblebee) that iterates in waves, publishes on **operation-endgame.com**, and now pairs infrastructure seizure with victim remediation. The 2026 lesson is that "finish" for an outside observer is a monitoring problem: you track what each wave changed, which loaders re-armed, which affiliates migrated, and how long relief lasted per family. Keep a **per-family disruption ledger** — date, action, hypothesis verdict, review date — and feed the pattern back into risk assessments: a market that re-arms within weeks has priced disruption into its business model, which is exactly the strategic read your leadership brief needs.`,
        },
      ],
      tips: [
        'Read the seizure list against the ecosystem map: what was taken (infrastructure, panels) tells you what survives (builders, affiliates, exfiltrated data).',
        'Never report "the family is gone" without a review date — Lumma\'s return within weeks is the baseline case, not the exception.',
        'Treat venue and hosting migration as campaign evidence: a Selectel pivot or a Cloudflare reduction is a hunt hypothesis, not trivia.',
        'Remediation credential dumps are retrohunt inputs with good provenance and unverifiable entries — sweep, never auto-block.',
        'Keep a per-family disruption ledger (action, verdict, review date); the pattern across families is the strategic product.',
      ],
      worked: {
        scenario: 'A Tuesday morning: news breaks that an international operation seized the domains and login panels of "VaultStealer", a MaaS stealer your sector logged 14 incidents from this year. Leadership wants a same-day assessment ("are we still at risk?") and the hunt queue wants to know what to watch. You own the disruption assessment.',
        steps: [
          { action: 'Separate facts from claims in the primary reporting', detail: 'The primary sources yield: domains and five login panels seized, warrants issued, agencies named, an infection window quoted from telemetry. No affiliate arrests, no builder seizures, and the claim "primary distribution infrastructure dismantled" appears in one agency quote only. Facts go into the flash verbatim; the claim becomes a hypothesis — the two never share a sentence.' },
          { action: 'Build the hypothesis tree and name the falsifiers', detail: 'Degraded: capability lost and stays lost — falsified if any new build appears. Displaced: tooling and demand persist, surface moves — supported by the absence of affiliate or builder seizures and by 14 incidents whose payloads came from a panel, not the operator. Marketing: a rebrand to keep attention — watch for a "new family" with VaultStealer fingerprints. Each branch gets its deciding observation in writing.' },
          { action: 'Tripwire the likely resurgence shapes', detail: 'Standing hunts armed before the news cycle moves: panel-domain naming patterns (the old panels followed a compound convention), hosting-provider migration watch (an enforcement-averse ASN appearing next to known builder artifacts), ClickFix-style fileless delivery shapes, and single-repo GitHub accounts with unusually polished documentation. Each tripwire gets an owner and a query.' },
          { action: 'Check the market layer', detail: 'Log autoshop listings and Telegram seat pricing for the family\'s logs: prices stable, listings continuing, an IAB thread already auctioning corporate access stolen pre-takedown. Demand is intact — this alone falsifies "degraded" at high confidence, because a dead family\'s logs would decay in price and listing velocity within days.' },
          { action: 'Run the remediation sweep', detail: 'Seized victim datasets were routed to Have I Been Pwned and partner channels. The sweep: estate-wide retrohunt against the credential lists, mandatory resets for hits per policy, the Spamhaus-style caveat ("entries cannot all be individually verified") recorded on the runbook entry. Three hits, three resets, one BEC-session lesson repeated — cookies, not just passwords.' },
          { action: 'Write the disruption flash with the boundary intact', detail: 'BLUF: risk continues; ecosystem assessed displaced rather than degraded, moderate confidence; operational adjustments expected (hosting, venues, delivery shape). Seizure facts reported; impact stated at estimative language; watchpoints listed; review date set. The one-sentence leadership version: "the tool was arrested, the workforce was not."' },
          { action: 'Schedule the review and open the ledger', detail: 'Ledger entry: date, action, hypothesis verdict (provisional), review in 30 days, falsifier owners assigned. The review fires regardless of news — the quiet weeks after a takedown are exactly when the resurgence actually happens, and the ledger is what keeps coverage alive through them.' },
        ],
        verdict: 'A same-day disruption assessment delivered at professional standard: seizure facts separated from impact claims, the degraded/displaced/marketing tree built with named falsifiers (market stability already falsifying "degraded"), four resurgence tripwires armed with owners, the remediation sweep run with caveats recorded, a flash shipped with the evidence-inference line intact, and a ledger opened with a 30-day review — coverage designed to survive the news cycle, not to follow it.',
      },
      mistakes: [
        'Treating the press release as the assessment. Seizure facts are the input; the impact claim is your analysis and needs its own evidence and confidence label.',
        'Hunting only for the old infrastructure. The documented resurgence changed hosting, venues and delivery shape — the tooling persisted while the observable surface moved.',
        'Auto-blocking law-enforcement credential dumps. Provenance is high, per-entry verification is impossible; route to sweep and reset, not to blocklists.',
        'Stopping the watch when the news cycle moves. The ledger and the review date are what keep coverage through the quiet weeks when resurgence actually happens.',
        'Collapsing developer, affiliates and buyers into one "family disrupted" verdict. The takedown punished one node; the other two kept the demand flowing.',
      ],
      practice: {
        guided: 'Using the worked case, write the three-hypothesis tree for a real takedown announcement from the last 12 months: the seizure facts you can verify from primary sources, the evidence that would confirm each branch, and the one falsifier you would tripwire first.',
        challenge: 'Draft the 90-day post-takedown watch for your own estate: the three tripwires (panel-domain patterns, hosting pivots, delivery shapes), who receives each, the remediation-sweep trigger, and the ledger format with its review date and falsifier owners.',
      },
      takeaway: 'A takedown is an intelligence event, not a conclusion: seizures name the infrastructure and panels that died, while builders, affiliates and demand survive and re-arm — often within weeks, on enforcement-averse hosting, through new venues and delivery shapes. Your product is the hypothesis tree (degraded, displaced, marketing) with armed falsifiers, the post-takedown tripwires that decide it, the remediation sweep that mines the collateral with its caveats intact, and the ledger that keeps watching after the news cycle moves.',
      killChain: ['Delivery', 'Command and Control'],
    },

    // ----------------------------------------------------------
    {
      id: 'ctiu-02',
      title: 'AI in the intelligence cycle: LLM-assisted collection and analysis, deepfake-aware tracking, AI-sourced reliability',
      mins: 16,
      objectives: [
        'Explain where AI demonstrably helps the intelligence cycle — triage, translation, clustering, query and report drafting — and where it is documented attacker infrastructure (persona development, lure drafting, PROMPTFLUX and PROMPTSTEAL-style in-the-loop use).',
        'Grade the human provenance of machine-written sources — synthetic personas, AI-generated documentation, LLM-summarized reporting — by extending the sock-puppet check for machine authorship.',
        'Label machine steps (summarized, translated, clustered) in collection records so downstream consumers know what a person verified.',
        'Route behavioral indicators (IOA, ATT&CK v18 Detection Strategies and Analytics) above static IOCs that AI-generated infrastructure churns faster.',
        'Keep the analyst as the decision point: audit products for confidence laundering and record AI assistance in provenance.',
      ],
      sections: [
        {
          h: 'Where AI helps: the documented picture on both sides',
          md: `Google's GTIG January 2025 reporting is the first broad evidence base: **Iranian information operations accounted for about 75 percent of observed Gemini abuse**, using it for persona development, messaging and translation, while threat actors overall used generative AI as a **productivity multiplier** — reconnaissance, phishing drafting, debugging, "vibe coding" non-malicious snippets — with attempted guardrail bypasses largely failing and **no novel offensive capabilities** documented. The edge cases matter more than the averages: **PROMPTFLUX** is malware that rewrites its own scripts via LLM APIs, and **PROMPTSTEAL** is APT28 malware that generated one-off LLM queries during live operations against Ukraine — the first documented in-the-loop use. Defender-side, the sanctioned uses are equally concrete: triage summarization, translation, log clustering, query generation and report drafting, with the analyst owning every judgment.`,
        },
        {
          h: 'Where AI poisons the collection floor',
          md: `Two contamination paths hit CTI directly. **Synthetic personas**: influence operations use LLMs to build and sustain fake researchers, journalists and insiders at scale — the sock-puppet check (account age, history breadth, cross-source corroboration) must now add "is this persona machine-written?" — and the heaviest documented abuser class was state IO, not scammers. **Machine-written reporting**: Trend Micro documented Lumma distribution through GitHub repositories whose READMEs were **AI-generated** — researcher-grade prose used as attacker camouflage — and your feeds increasingly carry LLM-summarized intelligence whose confidence reads higher than its sources earn. The trap is symmetric: the same model class that drafts your report also drafts the attacker\'s lure and the third-party "exclusive" your pipeline ingested this morning. Provenance of authorship is now a collection attribute, not a nice-to-have.`,
        },
        {
          h: 'Reliability grading for machine-sourced intelligence',
          md: `The four-axis source evaluation from cti-01 gains a question: **who — or what — wrote this?** Grade human provenance before content: account age, posting history, corroboration across independent sources, and now machine-authorship checks for synthetic text, audio and video. Label machine steps in your records — "machine-summarized from vendor X", "machine-translated, unreviewed" — so downstream consumers know what a person verified. Deepfake-aware tracking belongs here too: synthetic audio in executive-fraud attempts and video in influence operations is now a collection problem, and "we verified the voice" is no longer a complete statement. The GTIG finding cuts both ways: AI lowered the cost of producing *plausible* content for everyone, so reliability grading — not model detection — is the durable defense. An ungraded machine-written feed item is information; a graded one can become intelligence.`,
        },
        {
          h: 'From IOC over-reliance to indicators of behavior',
          md: `AI-generated content churns IOCs faster than blocklists can age them — domain lists, hash sets and README-linked infrastructure now have the shortest half-lives in the field\'s history. Google/Mandiant\'s guidance draws the conclusion explicitly: weight **indicators of activity (IOA)** — behaviors, TTPs, detection strategies — over static IOCs, because behavior survives infrastructure churn and machine-generated noise. ATT&CK v18 (October 28, 2025) supplies the vocabulary: technique-page detections were replaced by **Detection Strategies and Analytics** objects (691 strategies and 1,739 analytics in Enterprise at release) and **Data Sources were deprecated**. Your routing rules already favor behavior; the 2026 move is anchoring intel-to-detection handoffs on the new object types and treating IOC-only products as the aging tier of the corpus, not the actionable one.`,
        },
        {
          h: 'The analyst stays the judgment',
          md: `Every documented failure mode reduces to one design error: letting generated text make a decision. The sanctioned pattern keeps the human owning the judgment — the LLM compresses, translates, clusters and drafts; the analyst decides what enters the corpus, what confidence label it carries and what the product says. Audit your pipeline for the laundering failure: a single-source claim summarized by a model into confident prose, ingested, then cited by your own report — provenance eroded twice in one hop. Keep the observed/reported/inferred marks, keep BLUF, and record AI assistance in the product\'s provenance line the way you record a source\'s TLP. The 2026 intelligence cycle runs faster because machines moved the middle; the front (what matters, per the PIR) and the back (the judgment, per the analyst) are unchanged.`,
        },
      ],
      tips: [
        'Grade who wrote it before you grade what it says — authorship provenance is now a collection attribute alongside reliability and credibility.',
        'Label every machine step in your records ("machine-summarized from X"); unlabeled machine capture quietly becomes "verified" downstream.',
        'Assume AI-accelerated reconnaissance in mirror-imaging: GTIG found productivity-multiplier use, not autonomous hacking — plan for speed, not autonomy.',
        'Anchor intel-to-detection handoffs on ATT&CK v18 Detection Strategies and Analytics; IOC-only feeds are the aging tier of the corpus.',
        'Let the model compress, never decide — the corpus gate, the confidence label and the product judgment stay human.',
      ],
      worked: {
        scenario: 'Your aggregation pipeline ingests a machine-summarized feed item claiming "VaultStealer affiliate infrastructure is now hosted exclusively on Selectel", alongside a fresh GitHub repository with a polished, AI-generated README documenting the same campaign. A hunt request against the literal claim is already queued. You own deciding what enters the corpus and what the hunt gets.',
        steps: [
          { action: 'Trace the claim chain before touching the hunt', detail: 'The feed item resolves to a machine summary of a single researcher thread; the GitHub account is three days old with one repository and README prose matching the AI-generated pattern Trend Micro documented for Lumma. Neither source is rejected yet — both are now in provenance grading instead of the corpus.' },
          { action: 'Grade provenance of both sources', detail: 'Researcher thread: account age two years, broad posting history, no cross-source corroboration yet — single-source, human-written. Repository: machine-written documentation on a throwaway account — the documented camouflage pattern; the repo is a distribution artifact, not a source. Both graded before any content judgement: authorship first, content second.' },
          { action: 'Check AI-tooling lineage and behavior markers', detail: 'Does the claim match observed behavior? Your own telemetry shows the family\'s hosting mix shifting toward a new ASN after the takedown — migration behavior is real. The "exclusively" quantifier has no observed support. No in-the-loop LLM markers (PROMPTSTEAL-style query shapes) in any artifact. Record what was checked, not just what was found.' },
          { action: 'Prefer the behavior-level claim over the IOC-level one', detail: 'Restate "hosted exclusively on Selectel" as "hosting migrated toward providers perceived as enforcement-averse" — a behavioral claim that survives churn and matches the IOA guidance, with the literal ASN claim demoted to a low-confidence watch item. The hunt request is rewritten on the behavior: hosting-migration patterns and new-panel domain shapes, not a literal ASN match.' },
          { action: 'Label and route the records', detail: 'Feed item labeled "machine-summarized, single-source, unverified" and held at low confidence pending corroboration. Repository filed as a distribution artifact with the camouflage pattern noted — it becomes evidence of delivery technique, not intelligence about the claim. The PIR gate decides: the behavior claim answers a standing PIR question; the ASN claim does not.' },
          { action: 'Feed back the reliability verdict', detail: 'Annotate the feed item in the aggregator so the next consumer inherits the grading, send specific feedback to the feed source (which claim, what failed, what would corroborate), and log the laundering near-miss in the team ledger: a confident machine summary one hop from becoming a confident hunt. The pipeline learns; the ledger remembers.' },
        ],
        verdict: 'A machine-summarized, single-source IOC claim and an AI-camouflaged repository were both graded on authorship before content, demoted to their honest levels — behavior claim at low confidence pending corroboration, repo filed as a delivery artifact — the hunt rewritten from a literal ASN match to hosting-migration behavior, machine-step labels applied, and the reliability verdict fed back so the next consumer inherits the grading instead of repeating the near-miss.',
      },
      mistakes: [
        'Ingesting a machine summary at face value — the model\'s confident prose is not the source\'s evidence, and one hop can launder a rumor into a "fact".',
        'Running a model-detection tool as the defense instead of provenance grading — stylometric verdicts miss as often as the old sock-puppet checks did.',
        'Treating "AI-generated" as disqualifying by itself. Grade it: a machine translation with provenance beats a human-written rumor without one.',
        'Mapping intel to detections via pre-v18 detections and data-source fields — the v18 objects replaced them, and old exports break silently.',
        'Letting the LLM write the confidence label. Generated text does not hold estimative language; the analyst does.',
      ],
      practice: {
        guided: 'Take the last five machine-summarized items your pipeline ingested: grade authorship provenance for each, add the machine-step labels, and mark which one would have reached your report unverified without the check.',
        challenge: 'Write your team\'s AI-use provenance standard: the labels for machine-summarized, machine-translated and machine-clustered capture; the sock-puppet-plus check for synthetic personas; the rule for what an LLM may never decide; and the audit step that catches confidence laundering.',
      },
      takeaway: 'AI moved the middle of the intelligence cycle: collection is cheaper, summaries are instant, and both defenders and attackers run documented LLM workflows — from GTIG\'s 75-percent Iranian IO share of Gemini abuse to PROMPTSTEAL\'s in-the-loop queries and Lumma\'s AI-written README camouflage. The discipline that survives is the oldest one in the trade, extended by one question: grade who wrote it, label what the machine touched, anchor detections on behavior (IOA and ATT&CK v18 Detection Strategies) rather than churned IOCs, and keep the corpus gate, the confidence label and the product judgment human.',
      killChain: ['Reconnaissance', 'Weaponization', 'Delivery'],
    },
  ],
  // --------------------------------------------------------
  // Knowledge checks — 5 questions per new lesson
  // --------------------------------------------------------
  newQuiz: [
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
          hint: 'Half-life.',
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
  ],

  // --------------------------------------------------------
  // Module assessment — spans both new lessons
  // --------------------------------------------------------
  newRewind: {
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
  },

  // --------------------------------------------------------
  // Closing module — slots the new lessons into the navigator
  // --------------------------------------------------------
  newModule: {
    id: 'cti401-m9',
    title: 'The 2026 Intelligence Cycle',
    blurb: 'The cycle as 2026 reshaped it. Disruption operations as standing intelligence events: takedown anatomy, the degraded/displaced/marketing verdict, resurgence tripwires, remediation data as a source class — and AI across every stage, from sanctioned LLM-assisted triage, clustering and drafting to synthetic personas, machine-written reporting and the behavior-first response (IOA, ATT&CK v18) that keeps the analyst the judgment.',
    lessonIds: ['ctiu-01', 'ctiu-02'],
    lab: lab('L3', 'hunt', ['phishing', 'c2'], 'advanced', 'standard', 'academy-lab:cti401-m9'),
    labTitle: 'Run the post-takedown watch and grade AI-sourced reporting',
  },

  // --------------------------------------------------------
  // Sources — actually opened during the Nov 2026 research pass
  // --------------------------------------------------------
  sources: [
    // Microsoft Threat Intelligence teardown of Lumma (May 21, 2025): tiered C2,
    // Steam/Telegram fallback, panel mechanics, Storm-2477 tracking.
    'https://www.microsoft.com/en-us/security/blog/2025/05/21/lumma-stealer-breaking-down-the-delivery-techniques-and-capabilities-of-a-prolific-infostealer',
    // Microsoft DCU legal action announcement (May 21, 2025): ~2,300 domains seized.
    'https://blogs.microsoft.com/on-the-issues/2025/05/21/microsoft-leads-global-action-against-favored-cybercrime-tool',
    // Europol press release: ~394,000 infected Windows machines, Mar 16 - May 16 2025.
    'https://www.europol.europa.eu/media-press/newsroom/news/europol-and-microsoft-disrupt-world%E2%80%99s-largest-infostealer-lumma',
    // Trend Micro (Jul 22, 2025): Lumma resurgence — Selectel pivot, Cloudflare
    // reduction, AI-generated GitHub READMEs, ClickFix fileless delivery.
    'https://www.trendmicro.com/en/research/25/g/lumma-stealer-returns.html',
    // eucrim: Operation Endgame May 2025 wave — 300 servers, 650 domains,
    // 20 warrants, EUR 3.5M crypto; Bumblebee, Latrodectus, Qakbot, DanaBot.
    'https://eucrim.eu/news/operation-endgame-targets-initial-access-malware',
    // Europol: Operation Endgame strikes again — ransomware kill-chain broken at its source.
    'https://www.europol.europa.eu/media-press/newsroom/news/operation-endgame-strikes-again-ransomware-kill-chain-broken-its-source',
    // Spamhaus: Endgame remediation data — credential lists for mandatory resets,
    // with the cannot-individually-verify-every-entry caveat.
    'https://www.spamhaus.org/endgame-3',
    // operation-endgame.com: wave ledger including the Nov 2026 "Season 4" entry
    // (235 servers, 257 domains, 6.4M victim datasets to HIBP/DIVD/Sekoia/Shadowserver).
    'https://operation-endgame.com/',
    // Check Point: The State of Ransomware Q2 2025 — 1,607 victims, Qilin absorbing
    // RansomHub affiliates (~35 -> ~70 monthly), exits and the World Leaks rebrand.
    'https://research.checkpoint.com/2025/the-state-of-ransomware-q2-2025',
    // Flare glossary: stealer-log market economics — Russian Market pricing,
    // Telegram seat costs, IAB auctions, ~1.3M new logs/week.
    'https://flare.io/glossary/stealer-logs',
    // Google Cloud/GTIG: adversarial misuse of generative AI (Jan 2025 findings) —
    // Iranian IO ~75% of Gemini abuse, PROMPTFLUX and PROMPTSTEAL named.
    'https://cloud.google.com/blog/topics/threat-intelligence/adversarial-misuse-generative-ai',
    // MITRE ATT&CK: October 2025 update notes — v18 Detection Strategies and
    // Analytics objects replace technique detections; Data Sources deprecated.
    'https://attack.mitre.org/resources/updates/updates-october-2025/',
  ],
}
