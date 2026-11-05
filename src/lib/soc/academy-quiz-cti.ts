// ============================================================
// CyberRange SOC — Academy quiz bank: CTI-401 (Cyber Threat Intelligence Analyst)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// Answer keys are deterministically balanced in the barrel
// (exam-balance.balanceQuizEntry) — see academy-quiz-bank.ts.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per lesson, in lesson order. */
export const CTI_LESSON_QUIZZES: QuizBankEntry[] = [
  {
    id: 'cti-01',
    questions: [
      {
        q: 'What is the definition of intelligence that does the work in this course?',
        options: [
          'Timely information about adversary infrastructure',
          'Information analyzed against requirements for a decision-maker — changing a decision is the test',
          'Curated indicator feeds with context tags',
          'Any vendor report mentioning the organization\'s sector',
        ],
        answer: 1,
        explain: 'Information + analysis + decision-utility. The test for any activity: which decision does this improve, and for whom? No answer means it is collection with extra steps.',
        hint: 'Three ingredients — the third one is what makes it intelligence.',
      },
      {
        q: 'Which PIR follows the strong pattern taught in the lesson?',
        options: [
          '"Understand threats to our company"',
          '"Which credential-harvesting campaigns are actively targeting our sector\'s finance teams, and do their current kits defeat our MFA?"',
          '"Monitor APT activity globally and report weekly"',
          '"Collect indicators related to ransomware"',
        ],
        answer: 1,
        explain: 'Strong PIRs name the adversary behavior, the target surface, and the decision they serve. The weak versions are topics, not requirements.',
        hint: 'A requirement has a decision attached. Which one does?',
      },
      {
        q: 'Which lifecycle stage do failing programs most consistently skip?',
        options: [
          'Collection',
          'Feedback — the consumer telling the team whether the product changed the decision',
          'Processing',
          'Direction',
        ],
        answer: 1,
        explain: 'Without feedback the cycle is a content calendar. The rebuilt program in the worked case instrumented the feedback ask on every product — and got its first "decision influenced" record.',
        hint: 'What closes the loop between product and decision?',
      },
      {
        q: 'Who is the consumer of an operational intelligence product?',
        options: [
          'The board of directors',
          'SOC leads, IR and detection engineering — driving hunts, detections and controls',
          'The general staff population',
          'External sharing partners only',
        ],
        answer: 1,
        explain: 'Three levels, three consumers: strategic (CISO/board), operational (SOC leads/IR/DE), tactical (SOC floor and tooling). Cross-breeding them is the universal failure.',
        hint: 'Which audience acts on campaign analysis and TTP inventories?',
      },
      {
        q: 'What is the diagnostic symptom of a program collecting without requirements?',
        options: [
          'Too few feeds subscribed',
          'Nobody can name the last decision the team changed',
          'Products published too frequently',
          'Analysts reading too many vendor reports',
        ],
        answer: 1,
        explain: 'The collector\'s fallacy shows up as dashboards nobody opens and reports on schedule but read by nobody. The fix is direction: PIRs from decision-maker interviews, orphan collections killed.',
        hint: 'The quarterly question to ask the team.',
      },
    ],
  },
  {
    id: 'cti-02',
    questions: [
      {
        q: 'Which source class is described as "the only source that is exactly about your environment"?',
        options: [
          'Commercial vendor reporting',
          'Internal telemetry and IR learnings — productized into structured records',
          'Open-source researcher blogs',
          'Sector ISAC channels',
        ],
        answer: 1,
        explain: 'Your incidents, your telemetry, your honeypots. The lesson\'s productizing move: IR learnings as structured actor-playbook records, so sweeps can query them.',
        hint: 'What did the ticket-comment archive become in the worked case?',
      },
      {
        q: 'Which are the four axes for evaluating a source?',
        options: [
          'Cost, speed, volume, format',
          'Precision, recency, machine-readability, and PIR coverage',
          'Vendor size, contract length, SLA, region',
          'Feed count, update frequency, sample size, price',
        ],
        answer: 1,
        explain: 'Measured, not felt: sample-audit precision quarterly, check recency behavior, test parseability, map against requirements. The scorecard drives keep/fix/drop.',
        hint: 'Two are about content quality, one about plumbing, one about fit.',
      },
      {
        q: 'What is the correct aging policy relationship for indicators?',
        options: [
          'All indicators age at the same fixed rate',
          'Decay by type — IPs in days, domains in weeks, hashes much longer — because dynamics differ by class',
          'Indicators never age; blocklists only grow',
          'Aging applies only to file hashes',
        ],
        answer: 1,
        explain: 'IPs rotate in days; a hash of a sample never stops being that sample. Type-based decay keeps watchlists trustworthy and blocklists from eating CDNs.',
        hint: 'Which indicator type survives longest — and why?',
      },
      {
        q: 'What is "the highest-value query in intelligence" per the lesson?',
        options: [
          'Correlating two feeds for deduplication',
          '"Were we ever touched?" — sweeping your own history against every new report',
          'Scoring sources by precision',
          'Tracking actor naming across vendors',
        ],
        answer: 1,
        explain: 'The first query on every new report runs against your own telemetry. The worked case\'s sweep found a 26-day-old touchpoint a narrative-based process would have missed.',
        hint: 'The first thing you do when any new report lands.',
      },
      {
        q: 'Why does normalization include keeping provenance during deduplication?',
        options: [
          'To attribute blame for duplicate entries',
          'Co-occurrence of sources is itself a signal — and provenance preserves the reliability weighting',
          'Because the pipeline requires unique authors per entry',
          'To satisfy data-retention regulations',
        ],
        answer: 1,
        explain: 'Multiple independent sources landing on the same entity raises confidence — but only if you kept who-said-what. Merge, keep provenance, then score.',
        hint: 'What does it mean when three sources independently report the same domain?',
      },
    ],
  },
  {
    id: 'cti-03',
    questions: [
      {
        q: 'In the F3EAD loop, which step belongs to IR rather than to the intel analyst?',
        options: [
          'Find',
          'Finish — the response actions (containment, blocking) owned by responders',
          'Exploit',
          'Analyze',
        ],
        answer: 1,
        explain: 'The hand-off honesty: analysts who try to "finish" become the bottleneck. Find/Fix/Exploit/Analyze/Disseminate are intel work; Finish is the responders\' step.',
        hint: 'Which step is the SOC translation of "response"?',
      },
      {
        q: 'What is the core inversion that Analysis of Competing Hypotheses performs?',
        options: [
          'It ranks hypotheses by how many sources report them',
          'It hunts evidence that DISCONFIRMS hypotheses — weighting disconfirmation first instead of seeking support',
          'It converts hypotheses into probabilities',
          'It assigns each hypothesis to a different analyst',
        ],
        answer: 1,
        explain: 'The analyst\'s default is finding support for the story formed in ten minutes. ACH builds the matrix and asks: which hypothesis does this evidence hurt most?',
        hint: 'Which evidence does the analytical work — supporting or hurting?',
      },
      {
        q: 'How do professional assessments separate evidence from judgment?',
        options: [
          'Evidence goes in the appendix, judgment in the summary',
          'Evidence quality (observed/reported/inferred) and judgment confidence (likely/moderate/…) are declared separately, per line',
          'All statements get the same confidence level',
          'Evidence is quoted verbatim from sources',
        ],
        answer: 1,
        explain: '"Single-source claim" plus "moderate confidence" is honest; the same words unmarked are a trap. The review test: a colleague can identify which is which.',
        hint: 'Two different scales, both declared — which is which?',
      },
      {
        q: 'Which bias does mirror-imaging describe, and what counters it?',
        options: [
          'Trusting the newest report — countered by source scoring',
          '"I wouldn\'t run it that way, so they don\'t" — countered by adversary-voice red-teaming of your own assessment',
          'Overweighting recent incidents — countered by PIR anchoring',
          'Preferring technical evidence — countered by strategic review',
        ],
        answer: 1,
        explain: 'Mirror-imaging assumes the adversary shares your logic. The counter: argue against your own assessment in the adversary\'s voice — "what would I have done instead, and would we have seen it?"',
        hint: 'The bias named after a reflection — and the roleplay that defeats it.',
      },
      {
        q: 'Why must an assessment include watchpoints?',
        options: [
          'They assign blame if the assessment is wrong',
          'They state what future evidence would change the judgment — making the assessment falsifiable and self-correcting',
          'They list the sources for legal review',
          'They schedule the next report',
        ],
        answer: 1,
        explain: 'The assessment that cannot say what would falsify it is a story. Watchpoints with owners make intelligence self-correcting — the worked case armed three with review times.',
        hint: 'What is the falsifiability clause of an assessment?',
      },
    ],
  },
  {
    id: 'cti-04',
    questions: [
      {
        q: 'Why does the same actor carry different vendor names?',
        options: [
          'Vendors rename actors quarterly for marketing',
          'Each vendor tracks the slice it observes — clusters differ by campaign, tooling and customer visibility',
          'Actors deliberately register with multiple vendors',
          'Translation differences between English and other languages',
        ],
        answer: 1,
        explain: 'APT-numbers, bears/kittens, silver/temp/star families — different observation windows produce different cluster boundaries. Your own cluster with vendor aliases is the professional answer.',
        hint: 'Whose observations define each vendor\'s cluster?',
      },
      {
        q: 'What is the merge authority for cluster decisions?',
        options: [
          'The largest vendor\'s taxonomy',
          'Your own cluster\'s evidence — TTP overlap, infrastructure reuse, tooling lineage — with merge rationale documented',
          'The oldest name in circulation',
          'Government advisories',
        ],
        answer: 1,
        explain: 'Vendor names are scored aliases, not ground truth. The worked case recorded "partial alignment" with rationale instead of adopting the vendor identity wholesale.',
        hint: 'Whose evidence base decides — yours or theirs?',
      },
      {
        q: 'Which three things must stay label-separated in reporting?',
        options: [
          'Campaign, malware family, CVE',
          'Activity cluster (observed intrusions), tooling cluster (malware family), actor (the inferred human organization)',
          'Tactical, operational, strategic products',
          'Attribution, intention, capability',
        ],
        answer: 1,
        explain: 'Observable, observable, inferred. Promoting a tooling overlap into an actor identity silently is how reports age badly — the promotion is an assessment.',
        hint: 'Two are observable, one is inferred — in which order of increasing inference?',
      },
      {
        q: 'What makes an actor profile "living" rather than a dossier?',
        options: [
          'It is stored in a wiki instead of a PDF',
          'Per-field confidence labels, cited evidence, versioned changelog, and armed watchpoints like split-triggers',
          'It is updated every day',
          'It contains every vendor\'s opinion',
        ],
        answer: 1,
        explain: 'Observed TTPs vs inferred objectives are different knowledge; the changelog and split-watch (v2.3 in the worked case) make the profile an operating document.',
        hint: 'What did the worked profile arm at the end?',
      },
      {
        q: 'Why use canonical cluster ids instead of vendor names as content keys?',
        options: [
          'Vendor names are trademarked',
          'Alias churn re-tags downstream content every time naming shifts — canonical ids plus alias tables keep two years of content coherent',
          'Vendor names are too long for databases',
          'Canonical ids are required by STIX',
        ],
        answer: 1,
        explain: 'The worked case re-tagged two Sigma rules and a hunt hypothesis when naming churned — because the registry keyed on the canonical id, nothing was orphaned.',
        hint: 'What survives when every vendor renames the actor?',
      },
    ],
  },
  {
    id: 'cti-05',
    questions: [
      {
        q: 'What is the professional line between technical and political attribution?',
        options: [
          'SOC analysts perform both, with caveats',
          'Analysts do technical attribution at declared confidence; political/judicial claims are reported, not adopted as their own analysis',
          'Technical attribution is only for state actors',
          'Political attribution requires a court order first',
        ],
        answer: 1,
        explain: 'Direction and intent need evidence bars most SOCs cannot reach. Report vendor claims ("vendor X attributes to Y") — keep your own voice at your own evidence.',
        hint: 'Which one can your telemetry actually speak to?',
      },
      {
        q: 'Rank the attribution evidence classes by forgery resistance (strongest first).',
        options: [
          'Tooling lineage → TTPs → infrastructure → language artifacts',
          'TTP/behavioral patterns → infrastructure patterns → tooling lineage → external factors',
          'Language artifacts → tooling → TTPs → infrastructure',
          'Infrastructure → tooling → language → TTPs',
        ],
        answer: 1,
        explain: 'Behavior is hardest to fake convincingly; infrastructure is rentable; tooling smears via leaks; language is trivially planted. Convergence of independent classes is the standard.',
        hint: 'Hardest to fake first — which class describes HOW they operate?',
      },
      {
        q: 'Why does shared/leaked tooling weaken lineage-based attribution?',
        options: [
          'Leaked tools are usually defective',
          'Code overlap routes through public leaks — many crews use the same framework, so lineage points at the tool, not the operator',
          'Leaked tools leave no forensic artifacts',
          'Shared tools are always false-flag plants',
        ],
        answer: 1,
        explain: 'The "shared malware" trap: 30% code overlap via a public leak is a weak-directive signal. The worked case priced this caveat into its insufficient-convergence verdict.',
        hint: 'Who else can run a framework that leaked publicly?',
      },
      {
        q: 'Which operational decisions genuinely need attribution?',
        options: [
          'Containment, blocking and detection priorities',
          'Executive/legal escalation, prediction (objectives inform what happens next), and strategic risk framing',
          'Alert triage and enrichment',
          'SIEM capacity planning',
        ],
        answer: 1,
        explain: 'The SOC runs on behavior; identity earns its cost in escalation, prediction and strategy. The trap is attribution as content-marketing — the "who" slide that changes no control.',
        hint: 'Which three audiences asked for identity rather than behavior?',
      },
      {
        q: 'What did the worked case log for the long game after its "insufficient convergence" verdict?',
        options: [
          'A complaint to the tooling vendor',
          'The evidence-class grading and watchpoints — a second intrusion sharing the build-line or ASN would upgrade convergence later',
          'A final attribution for the annual report',
          'A request to reset all credentials',
        ],
        answer: 1,
        explain: 'Attribution is cumulative: today\'s graded uncertainty becomes next year\'s confident cluster — but only if it was graded honestly the first time.',
        hint: 'What would make the same case easier to attribute next time?',
      },
    ],
  },
  {
    id: 'cti-06',
    questions: [
      {
        q: 'Why is the STIX relationship bundle worth more than the indicator bundle?',
        options: [
          'Relationships are smaller to transmit',
          'The graph answers "which actors use this tool, what else do they use" — context questions lists can never answer',
          'Indicators expire; relationships do not',
          'Relationships carry the TLP markings',
        ],
        answer: 1,
        explain: 'Buy the context, get the indicators free. The worked case\'s OpenCTI traversal from a shared event produced two detection candidates — a list traversal cannot do that.',
        hint: 'What kind of question does a graph answer that a list cannot?',
      },
      {
        q: 'What does TAXII provide — and what does it NOT tell you?',
        options: [
          'Quality scoring for feeds',
          'Transport (discovery, collections, streams) — it says nothing about content quality',
          'Automatic deduplication across sources',
          'Real-time blocking decisions',
        ],
        answer: 1,
        explain: 'TAXII moves STIX punctually; a TAXII collection of garbage is still garbage, just on time. Evaluate content with the cti-02 axes; TAXII only earns the "how".',
        hint: 'Transport or intelligence — which one is it?',
      },
      {
        q: 'In MISP sharing, what does the TLP tag function as?',
        options: [
          'A marketing label for the event',
          'The sharing contract, enforced mechanically — RED never leaves, AMBER stays in-community',
          'An indicator confidence score',
          'The event\'s expiry date',
        ],
        answer: 1,
        explain: 'TLP is chosen at creation and honored by the platform — the worked case enforced AMBER community-only distribution mechanically, not by policy memo.',
        hint: 'What happens to TLP:RED data in your pipeline?',
      },
      {
        q: 'Why are sinkhole-flagged domains excluded from blocking in the pipeline?',
        options: [
          'They resolve too slowly for firewalls',
          'They are research infrastructure — the researcher\'s domain appears in feeds because they sank it; blocking it blocks the defenders',
          'They are already blocked by the registrar',
          'They carry malware payloads that firewalls cannot parse',
        ],
        answer: 1,
        explain: 'The danger list: CDN/shared-hosting IPs, sinkholes, and legit-marketing domain collisions. Sinkholes stay for "did anyone visit" queries — never for blocking.',
        hint: 'Who owns that domain, and what do they use it for?',
      },
      {
        q: 'What is the pipeline\'s last stage by design?',
        options: [
          'Automatic firewall deployment',
          'A human-grade risk review gate — auto-blocking at face value is the design failure, not a bottleneck',
          'Archival for compliance',
          'Deletion of expired indicators',
        ],
        answer: 1,
        explain: 'Never auto-block: the routing stage (watchlist → risk review → block with rollback path) exists because CDN and sinkhole contamination is the median case, not the edge case.',
        hint: 'The lesson is explicit about where the human sits.',
      },
    ],
  },
  {
    id: 'cti-07',
    questions: [
      {
        q: 'What must every hunt hypothesis name before execution begins?',
        options: [
          'The vendor report it came from',
          'The query that would test it and the telemetry that would answer it',
          'The analyst\'s confidence in the actor',
          'The ATT&CK technique number',
        ],
        answer: 1,
        explain: 'The TaHiTI-style discipline: behavior-phrased question, query shape, telemetry scope — before anyone starts searching. Otherwise the hunt re-derives its question hourly and never concludes.',
        hint: 'Two things — one is a query, the other is a source.',
      },
      {
        q: 'Which three destinations does the intel router choose between?',
        options: [
          'SIEM, EDR, firewall',
          'Hunt (no coverage yet), detection (standing rule), block/watch (infrastructure decisions)',
          'Tactical, operational, strategic',
          'Collect, process, analyze',
        ],
        answer: 1,
        explain: 'Getting the destination wrong has costs: hunting what should be a rule re-searches weekly; standing rules for one-shot sweeps fill the registry with dead content.',
        hint: 'One is a search, one is a rule, one is a list.',
      },
      {
        q: 'Why was the blocking route declined in the rented-AiTM-kit case?',
        options: [
          'The kit\'s infrastructure was unreachable',
          'Rented kits churn proxy hosts in days — the IOCs age instantly; the behavior shapes are the durable part worth standing coverage',
          'Legal had not approved blocking',
          'The kit used encrypted channels',
        ],
        answer: 1,
        explain: 'The routing reason was recorded: infrastructure IOCs from a rented kit are perishable; hunt + detection addressed the durable behavior. Blocking what deserved a watchlist is the cti-06 story.',
        hint: 'How fast does rented infrastructure rotate?',
      },
      {
        q: 'What did the H2 hunt\'s single candidate turn out to be?',
        options: [
          'The kit\'s persistence mechanism',
          'The user\'s own delegation rule created during onboarding — an FP documented with owner-intent evidence',
          'A false negative in the SIEM query',
          'A second compromised mailbox',
        ],
        answer: 1,
        explain: 'One candidate, triaged to benign with evidence, feeding the exclusion logic of the shipped 60-minute inbox-rule detection. Documented FPs are deliverables, not failures.',
        hint: 'The candidate became which detection\'s negative test?',
      },
      {
        q: 'Which metrics belong on the operationalization KPI card?',
        options: [
          'Reports read, indicators consumed, dashboards built',
          'Hypotheses concluded, detections shipped, coverage moved, decisions changed, time from report to outcome',
          'Feed subscriptions, analyst certifications, budget spent',
          'Alert volume, MTTD, MTTR',
        ],
        answer: 1,
        explain: 'The vanity metrics (reads, feeds, dashboards) are deliberately excluded — the card reports outcomes the pipeline produced, including the speed metric from the worked case (6 days).',
        hint: 'Outcomes, not activity. Which one measures speed?',
      },
    ],
  },
  {
    id: 'cti-08',
    questions: [
      {
        q: 'Match the product to its consumer.',
        options: [
          'Tactical bulletin → board; strategic brief → SOC floor',
          'Tactical bulletin → SOC floor; operational report → SOC/IR/DE leads; strategic brief → CISO/board',
          'All products go to all audiences with different subject lines',
          'Operational report → HR; tactical bulletin → legal',
        ],
        answer: 1,
        explain: 'Each product names its consumer and decision on page one. The one-product-for-everyone failure was buried in cti-01\'s 4%-open-rate email.',
        hint: 'Who acts on indicator packages? Who acts on control funding?',
      },
      {
        q: 'What does BLUF-first formatting serve?',
        options: [
          'Shorter documents',
          'Every reader finds their decision in the first screen, and the skeptic can audit the evidence without leaving the page',
          'Faster email delivery',
          'Compliance with classification standards',
        ],
        answer: 1,
        explain: 'Executives and analysts share skim-reading behavior: judgment + confidence up front, evidence quality inline, implications for THIS reader, watchpoints with owners.',
        hint: 'Two readers, one behavior — what do both need first?',
      },
      {
        q: 'What is the explicit bar for flashing a product same-day?',
        options: [
          'Any new vendor report',
          'Imminent targeting or material change — with the same BLUF/judgments/watchpoints structure at flash-speed',
          'The analyst\'s judgment on interestingness',
          'Anything affecting more than one customer',
        ],
        answer: 1,
        explain: 'A flash is a product, not a mood: same structure, compressed. And the bar is written down, because a channel that flashes weekly is a digest wearing a siren.',
        hint: 'What separates a flash from a mood?',
      },
      {
        q: 'In the worked case, why was the strategic brief marked TLP:RED?',
        options: [
          'It quoted a classified report',
          'It contained control gaps and funding asks — sensitive internal content, CISO-only distribution',
          'It named a state actor',
          'Red is the default for executive products',
        ],
        answer: 1,
        explain: 'TLP chosen at creation per product: operational AMBER for the ops review, RED for the internal-gap brief. The sharing contract is part of the product.',
        hint: 'What content in the brief would hurt if it leaked?',
      },
      {
        q: 'Which metrics replace open-rates for product success?',
        options: [
          'Word count and publication cadence',
          'Decisions influenced, actions taken per product, coverage/controls changed',
          'Distribution list size',
          'Number of products per quarter',
        ],
        answer: 1,
        explain: 'The 4%-open-rate lesson generalized: measure use, not opens. The worked case logged one roadmap decision, two detections, one awareness artifact — countable value.',
        hint: 'What did the CISO actually do with the product?',
      },
    ],
  },
]

/** Module assessments (rewinds) — 5 questions per module. */
export const CTI_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'cti401-m1',
    questions: [
      {
        q: 'What replaced the weekly 4%-open-rate summary in the rebuilt program?',
        options: [
          'A daily automated digest',
          'A monthly operational brief per PIR, same-day flashes for imminent warnings, and a quarterly strategic read — each ending with "what this changes"',
          'A longer, more detailed weekly report',
          'A dashboard with real-time feed metrics',
        ],
        answer: 1,
        explain: 'The product calendar rebuilt around decisions: cadences consumers plan around, the flash reserved for material change, and every product carrying its PIR linkage.',
        hint: 'Three product types, each tied to a decision.',
      },
      {
        q: 'In source scoring, what happened to the blog that failed precision and readability?',
        options: [
          'It was subscribed at reduced rate',
          'It was bookmarked, not subscribed — evaluated onto the scorecard in 20 minutes, preventing a year of noise',
          'It was escalated to the vendor',
          'It replaced one of the feeds',
        ],
        answer: 1,
        explain: 'The keep/fix/drop verdict needs the scorecard, not instinct. Twenty minutes of sampling versus a year of consuming noise.',
        hint: 'Subscribe, bookmark, or drop — which one and why?',
      },
      {
        q: 'What does estimative language look like in practice?',
        options: [
          'Precise percentages for every claim',
          'Evidence quality and judgment confidence declared separately: "single-source claim" + "moderate confidence"',
          'Hedging every sentence with "possibly"',
          'Attributing every claim to a named vendor',
        ],
        answer: 1,
        explain: 'Two scales, both declared, per line. The false-precision trap (87%) and the vacuity trap ("there is a possibility") both fail the standard.',
        hint: 'Which two things are separated, not merged?',
      },
      {
        q: 'In the 72-hour assessment case, which evidence hurt the "targeted intrusion" hypothesis most?',
        options: [
          'The lure templates matched the paste list',
          'The ASN had served the same commodity AiTM kit across many sectors all month — undercutting organization-specific targeting',
          'The paste post said "more soon"',
          'The session was revoked in 40 minutes',
        ],
        answer: 1,
        explain: 'Disconfirmation first: commodity-kit-wide usage discriminates against the targeted story. That evidence is what moved the judgment to commodity-leading at moderate confidence.',
        hint: 'What was that ASN doing everywhere else that month?',
      },
      {
        q: 'Why do watchpoints have owners?',
        options: [
          'To distribute blame for wrong assessments',
          'Someone must check the falsifier at the stated review time — unowned watchpoints are decoration',
          'Owners write the next report',
          'Ownership satisfies the TLP policy',
        ],
        answer: 1,
        explain: 'The 48-hour watchpoint review in the worked case had a named checker. Intelligence self-corrects only when the correction is someone\'s job.',
        hint: 'What happens to an unowned watchpoint in practice?',
      },
    ],
  },
  {
    id: 'cti401-m2',
    questions: [
      {
        q: 'The vendor claimed "their" actor for your tracked cluster. What was the defensible ceiling?',
        options: [
          'Full adoption of the vendor identity',
          '"Related activity, possibly the same crew\'s current revenue arm" — partial TTP overlap, conflicting infrastructure, weak tooling link',
          'Complete rejection of any connection',
          'Attribution to a state program',
        ],
        answer: 1,
        explain: 'Merge rationale documented: moderate TTP overlap, infrastructure conflict (bulletproof ASNs vs residential proxies), tooling link only via public leak. Scored, recorded, not adopted.',
        hint: 'Which evidence conflicted — and which merely overlapped?',
      },
      {
        q: 'What operational gold did the contested vendor report still yield?',
        options: [
          'Better indicator feeds',
          'Three telemetry-feasible TTPs the team had not observed — two became hunt candidates the same week',
          'Legal grounds for takedown',
          'A correction to your cluster\'s name',
        ],
        answer: 1,
        explain: 'Disagreeing with a report\'s identity claim does not mean discarding its observations. Tag "reported, not yet observed here" and feed the hunt pipeline.',
        hint: 'What part of the report needed no identity agreement?',
      },
      {
        q: 'Which evidence class did the behavioral pattern (quiet exfil, no ransom note) discredit in the attribution case?',
        options: [
          'The UTC+8 timing pattern',
          'The ransomware-crew infrastructure overlap — the intrusion did not match their playbook at all',
          'The tooling lineage',
          'The language artifacts',
        ],
        answer: 1,
        explain: 'Convergence requires the classes to agree; the behavior disconfirmed the crew whose ASN appeared. That disconfirmation drove "insufficient convergence".',
        hint: 'The ASN said one crew; the behavior said something else. Which won?',
      },
      {
        q: 'Why are STIX relationships more valuable than raw indicators?',
        options: [
          'They are required by TAXII 2.1',
          'The graph answers context questions — which actors use this tool, what infrastructure overlaps — that lists cannot',
          'They never expire',
          'They are smaller in size',
        ],
        answer: 1,
        explain: 'Buy the context, get the indicators free. The OpenCTI traversal from the shared event produced two detection candidates — pure graph value.',
        hint: 'What kind of question does a graph answer that a list cannot?',
      },
      {
        q: 'What was excluded from blocking in the MISP event routing, and why?',
        options: [
          'The hashes — too numerous',
          'The 22 CDN-overlapping IPs and 8 sinkhole-flagged domains — contamination is the median case, not the edge case',
          'All domains — only hashes are blockable',
          'Attributes without comments',
        ],
        answer: 1,
        explain: 'CDN IPs block thousands of tenants; sinkholes belong to defenders. Both went to watchlist/exclusion with the reason recorded — the risk gate did its job.',
        hint: 'Who else uses those IPs and domains?',
      },
    ],
  },
  {
    id: 'cti401-m3',
    questions: [
      {
        q: 'In the TaHiTI-style path, what happens at the "process findings" step?',
        options: [
          'The report is archived with its indicators',
          'The hunt lands on a durable outcome: a new detection, a data-source requirement, or documented absence',
          'The hypothesis is closed as complete',
          'The intel source is notified of completion',
        ],
        answer: 1,
        explain: 'The three durable outcomes from the hunting methodology — every hunt ends in one. The worked case produced two documented absences and standing coverage.',
        hint: 'Three outcomes — none of them is "nothing".',
      },
      {
        q: 'Why does the H1 absence (zero kit matches in 30 days) still count as a deliverable?',
        options: [
          'Absences prove the intel was wrong',
          'Documented absence with scope and caveat ("30-day-scoped, kit churns hosts") is a durable win — the estate is provably clean, not hopefully clean',
          'It closes the PIR permanently',
          'It proves the detection rules work',
        ],
        answer: 1,
        explain: 'The hunt methodology\'s third outcome: documented confidence the behavior is absent — with honest scope. "Clean" backed by executed hypotheses beats hope.',
        hint: 'What is the difference between provably and hopefully clean?',
      },
      {
        q: 'What made the 60-minute inbox-rule detection\'s exclusions trustworthy?',
        options: [
          'They were copied from vendor guidance',
          'The H2 false positive — the onboarding delegation rule — became the negative test case with owner-intent evidence',
          'They excluded all inbox rules entirely',
          'They were tuned by machine learning',
        ],
        answer: 1,
        explain: 'The documented FP feeding the negative test set is the det-07 discipline applied to intel-driven content: exclusions with evidence, tested in CI.',
        hint: 'Where did the exclusion\'s evidence come from?',
      },
      {
        q: 'What is the flash bar\'s function in the product calendar?',
        options: [
          'It prioritizes analyst workload',
          'It reserves the flash channel for imminent targeting or material change — protecting its credibility',
          'It defines the monthly report length',
          'It sets TLP markings automatically',
        ],
        answer: 1,
        explain: 'A channel that flashes weekly is a digest wearing a siren. The bar is written into the runbook — the rented-kit flash met it because sector targeting was corroborated.',
        hint: 'What is lost when everything is urgent?',
      },
      {
        q: 'Which number recorded the program\'s speed for the quarter?',
        options: [
          'The feed ingestion rate',
          'Time from report to standing coverage — 6 days in the worked AiTM case',
          'The number of hypotheses per week',
          'Analyst hours per report',
        ],
        answer: 1,
        explain: 'Report-to-outcome time is the operationalization KPI that shows the pipeline is alive — alongside hypotheses concluded, detections shipped, coverage moved, decisions changed.',
        hint: 'From the flash landing to the detections arming.',
      },
    ],
  },
]
