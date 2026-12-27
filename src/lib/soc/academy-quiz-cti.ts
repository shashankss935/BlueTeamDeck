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
          'Timely raw alerts describing adversary IP addresses, domains, and infrastructure',
          'Information analyzed against requirements to inform a stakeholder decision',
          'Curated commercial indicator feeds enriched with context tags and malware labels',
          'Any public vendor research report referencing the organization industry vertical',
        ],
        answer: 1,
        explain: 'Intelligence equals information plus analysis plus decision utility. If a product cannot name which decision it improves and for whom, it is simply collection with extra steps.',
        hint: 'Three ingredients — the third one is what makes it intelligence.',
      },
      {
        q: 'Which PIR follows the strong pattern taught in the lesson?',
        options: [
          '"Which credential-harvesting campaigns hit finance teams and defeat our MFA?"',
          '"Maintain broad visibility into emerging cybersecurity threats facing our company"',
          '"Monitor global nation-state APT activity continuously and publish weekly notes"',
          '"Aggregate newly reported file hashes and C2 domains tied to ransomware crews"',
        ],
        answer: 0,
        explain: 'Strong Priority Intelligence Requirements specify the adversary behavior, target surface, and decision supported (such as MFA hardening). Broad topics without decisions cannot guide collection.',
        hint: 'A requirement has a decision attached. Which one does?',
      },
      {
        q: 'Which lifecycle stage do failing programs most consistently skip?',
        options: [
          'Collection across external commercial feeds, OSINT blogs, and internal telemetry',
          'Processing and normalization converting raw vendor advisories into STIX objects',
          'Feedback where consumers report whether the product actually changed a decision',
          'Direction setting initial requirements before subscribing to new threat feeds',
        ],
        answer: 2,
        explain: 'Without consumer feedback, the intelligence cycle collapses into a content calendar. Asking on every delivery whether it shaped a decision keeps collection aligned with real value.',
        hint: 'What closes the loop between product and decision?',
      },
      {
        q: 'Who is the primary consumer of an operational intelligence product?',
        options: [
          'The executive board evaluating multi-year enterprise risk and insurance posture',
          'All non-technical staff receiving quarterly phishing awareness reminder emails',
          'External sector-ISAC partner organizations ingesting automated STIX 2.1 bundles',
          'SOC leads, IR, and detection engineering steering hunts, rules, and controls',
        ],
        answer: 3,
        explain: 'Three intelligence levels serve three audiences: strategic (CISO/board), operational (SOC/IR/detection engineering leads), and tactical (SOC floor and automated tooling). Mixing them dilutes utility.',
        hint: 'Which audience acts on campaign analysis and TTP inventories?',
      },
      {
        q: 'What is the diagnostic symptom of a program collecting without requirements?',
        options: [
          'Subscribing to too few paid feeds relative to peer organizations in the sector',
          'Publishing finished intelligence briefs more frequently than stakeholders read',
          'Nobody on the team can name the last concrete decision their work influenced',
          'Analysts spending too much shift time reading open-source malware write-ups',
        ],
        answer: 2,
        explain: 'The collector fallacy produces unused dashboards and unread scheduled reports. Resetting direction through stakeholder PIR interviews lets teams cut orphan collections with confidence.',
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
          'Commercial vendor threat reporting tracking sector-wide intrusion campaigns',
          'Internal telemetry and IR learnings structured into queryable playbook records',
          'Independent open-source researcher blogs reverse-engineering commodity loaders',
          'Sector ISAC sharing channels distributing peer-observed campaign advisories',
        ],
        answer: 1,
        explain: 'Internal incidents, telemetry, and honeypots reflect your exact attack surface and controls. Turning closed IR tickets into structured records makes them immediately searchable during sweeps.',
        hint: 'What did the ticket-comment archive become in the worked case?',
      },
      {
        q: 'When building a quarterly source scorecard, which four axes evaluate a threat feed?',
        options: [
          'Precision, recency, machine-readability, and alignment to active PIR coverage',
          'Annual contract cost, ingestion throughput, raw event volume, and vendor format',
          'Vendor headcount, contract duration, support SLA targets, and hosting region',
          'Daily feed count, polling interval, indicator volume, and seat-licensing price',
        ],
        answer: 0,
        explain: 'Evaluate sources empirically with Admiralty-style reliability checks: sample-audit precision, inspect recency, verify machine-readability (e.g., STIX 2.1/TAXII 2.1), and score PIR fit.',
        hint: 'Two are about content quality, one about plumbing, one about fit.',
      },
      {
        q: 'What is the correct aging policy relationship for indicators?',
        options: [
          'Expire every indicator type uniformly after a fixed thirty-day retention clock',
          'Never auto-expire published indicators so historical blocklists stay permanent',
          'Apply aging policies strictly to static file hashes while keeping network IOCs',
          'Decay by class — IPs in days, domains in weeks, and static hashes much longer',
        ],
        answer: 3,
        explain: 'Dynamic cloud/VPS IPs rotate within days, whereas a malware sample hash stays true indefinitely (even as operational relevance fades). Type-based decay stops stale watchlists from blocking legitimate CDNs.',
        hint: 'Which indicator type survives longest — and why?',
      },
      {
        q: 'What is "the highest-value query in intelligence" per the lesson?',
        options: [
          'Cross-joining two commercial feeds to count duplicate IP addresses per quarter',
          'Measuring each vendor feed precision rate against internal sandbox verdicts',
          '"Were we ever touched?" — sweeping internal history against every new report',
          'Reconciling competing actor alias names across three commercial taxonomies',
        ],
        answer: 2,
        explain: 'Whenever a relevant report lands, immediately sweep your own historical telemetry. Retroactive hits uncover prior compromises that purely narrative analysis would never catch.',
        hint: 'The first thing you do when any new report lands.',
      },
      {
        q: 'Why does normalization include keeping provenance during deduplication?',
        options: [
          'To assign blame to upstream feeds that submit overlapping duplicate artifacts',
          'Independent co-occurrence lifts confidence and preserves Admiralty source grades',
          'Because JSON schemas mandate exactly one author string per merged STIX record',
          'To satisfy external privacy retention rules governing shared community telemetry',
        ],
        answer: 1,
        explain: 'Merging identical observables across independent sources increases confidence — but only if you preserve who reported what so Admiralty reliability weighting stays auditable.',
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
          'Finish — executing containment, account revocation, and blocking actions',
          'Find — identifying anomalous activity or relevant adversary campaigns early',
          'Exploit — gathering deeper technical context and observables from artifacts',
          'Analyze — synthesizing findings into structured assessments with confidence',
        ],
        answer: 0,
        explain: 'Clean handoffs prevent bottlenecks: intelligence analysts own Find, Fix, Exploit, Analyze, and Disseminate; incident responders and SOC operators own Finish (containment and remediation).',
        hint: 'Which step is the SOC translation of "response"?',
      },
      {
        q: 'What is the core inversion that Analysis of Competing Hypotheses performs?',
        options: [
          'Ranking competing explanations solely by total count of supporting reports',
          'Converting every qualitative analytical judgment into a fixed numeric score',
          'Assigning each competing hypothesis permanently to a separate shift analyst',
          'Seeking evidence that disconfirms hypotheses over confirming a favorite',
        ],
        answer: 3,
        explain: 'Confirmation bias pulls analysts toward supporting their first guess. ACH reverses the workflow: build an evidence matrix and evaluate which observations hurt or falsify each competing hypothesis.',
        hint: 'Which evidence does the analytical work — supporting or hurting?',
      },
      {
        q: 'How do professional assessments separate evidence from judgment?',
        options: [
          'Moving raw evidence to an appendix while placing judgments inside summaries',
          'Applying an identical blanket confidence tag to every paragraph in the brief',
          'Declaring evidence quality and judgment confidence separately on key claims',
          'Quoting source paragraphs verbatim without adding analytical interpretation',
        ],
        answer: 2,
        explain: 'Separating evidence grade (e.g., Admiralty A–F / 1–6, observed vs reported) from analytical confidence (low/moderate/high) prevents a weak single-source rumor from masquerading as settled fact.',
        hint: 'Two different scales, both declared — which is which?',
      },
      {
        q: 'Which bias does mirror-imaging describe, and what counters it?',
        options: [
          'Trusting the newest publication — countered by Admiralty source reliability',
          'Assuming actors think like you — countered by adversary-voice red-teaming',
          'Overweighting recent incidents — countered by strict alignment to written PIRs',
          'Favoring technical logs over context — countered by executive peer reviews',
        ],
        answer: 1,
        explain: 'Mirror-imaging assumes adversaries share your incentives and constraints. Counter it by arguing your own assessment from the adversary perspective: what alternative path would they take?',
        hint: 'The bias named after a reflection — and the roleplay that defeats it.',
      },
      {
        q: 'Before publishing an assessment, why must analysts include explicit watchpoints?',
        options: [
          'They state what future evidence would overturn the call, keeping it falsifiable',
          'They allocate formal accountability if an analytical assessment proves wrong',
          'They document every raw vendor citation required for corporate legal reviews',
          'They lock the recurring calendar publication cadence for next month report',
        ],
        answer: 0,
        explain: 'Assessments without falsifiers are unfalsifiable stories. Named watchpoints specify what incoming observation would force a judgment change, making intelligence self-correcting.',
        hint: 'What is the falsifiability clause of an assessment?',
      },
    ],
  },
  {
    id: 'cti-04',
    questions: [
      {
        q: 'Why does the same threat actor frequently carry different names across vendors?',
        options: [
          'Commercial vendors rename tracked actors quarterly to refresh press headlines',
          'Threat actors intentionally submit distinct aliases across vendor portals',
          'Each vendor clusters only the visibility slice its telemetry and cases see',
          'Cross-vendor discrepancies stem mainly from regional language translations',
        ],
        answer: 2,
        explain: 'Different customer bases and observation windows yield different cluster boundaries. Maintain your own internal cluster IDs mapped to scored vendor aliases rather than treating vendor names as ground truth.',
        hint: 'Whose observations define each vendor\'s cluster?',
      },
      {
        q: 'When deciding whether to merge two clusters, what serves as the merge authority?',
        options: [
          'Adopting whichever taxonomy belongs to the largest commercial threat vendor',
          'Adopting the earliest public alias published across community blog threads',
          'Following government advisory naming labels automatically with no local check',
          'Your own documented TTP, infrastructure, and tooling evidence justifying merges',
        ],
        answer: 3,
        explain: 'Treat external names as aliases, not authority. Merge decisions belong to your own Diamond Model evidence — TTP overlap, infrastructure reuse, and tooling lineage — with rationale logged.',
        hint: 'Whose evidence base decides — yours or theirs?',
      },
      {
        q: 'Which three things must stay label-separated in reporting?',
        options: [
          'Campaign timeline, malware family binary hash, and associated CVE number',
          'Activity cluster (observed), tooling (observed), and actor (inferred)',
          'Tactical alert feeds, operational hunt briefs, and strategic board decks',
          'Attribution certainty, adversary intent estimate, and technical capability',
        ],
        answer: 1,
        explain: 'Activity and tooling clusters describe observed events and malware; naming the human actor behind them is an analytical inference. Never promote tooling overlap silently into actor identity.',
        hint: 'Two are observable, one is inferred — in which order of increasing inference?',
      },
      {
        q: 'What makes an actor profile "living" rather than a dossier?',
        options: [
          'Per-field confidence grades, cited evidence, changelogs, and split watchpoints',
          'Hosting the static profile text inside a wiki instead of exporting a PDF copy',
          'Editing profile summary paragraphs daily regardless of new verified evidence',
          'Concatenating every commercial vendor summary verbatim into one master record',
        ],
        answer: 0,
        explain: 'Living profiles distinguish observed TTPs from inferred intent field by field, track versioned updates with citations, and arm split-triggers when divergent behavior appears.',
        hint: 'What did the worked profile arm at the end?',
      },
      {
        q: 'Why use canonical cluster ids instead of vendor names as content keys?',
        options: [
          'Commercial actor names carry trademark limits restricting internal tagging',
          'Vendor strings exceed standard character limits inside relational SIEM tables',
          'Alias churn re-tags content constantly; canonical IDs keep history coherent',
          'Canonical internal identifiers are mandatory under the STIX 2.1 specification',
        ],
        answer: 2,
        explain: 'Keying Sigma rules, hunts, and reports on stable internal cluster IDs paired with an alias lookup table protects years of historical tagging whenever vendors rename or split groups.',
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
          'Enterprise SOC analysts routinely author both technical and political claims',
          'Technical attribution is reserved strictly for suspected nation-state actors',
          'Political attribution requires a subpoena or court order before publication',
          'Analysts own graded technical attribution; political claims are only reported',
        ],
        answer: 3,
        explain: 'Political direction and legal culpability require evidence beyond enterprise telemetry. Report external claims with attribution ("Vendor X assesses…") while keeping your own voice bound to your evidence.',
        hint: 'Which one can your telemetry actually speak to?',
      },
      {
        q: 'Rank the attribution evidence classes by forgery resistance (strongest first).',
        options: [
          'Tooling lineage, then TTP behavior, then infrastructure, then language clues',
          'TTP behavior, then infrastructure patterns, then tooling, then external clues',
          'Language artifacts, then tooling lineage, then TTP behavior, then hosting IPs',
          'Infrastructure IPs, then tooling lineage, then language clues, then TTP behavior',
        ],
        answer: 1,
        explain: 'Operational TTP behavior is hardest to fake convincingly; infrastructure can be rented; tooling leaks and gets reused; language strings are trivial to plant as false flags. Look for independent convergence.',
        hint: 'Hardest to fake first — which class describes HOW they operate?',
      },
      {
        q: 'Why does shared/leaked tooling weaken lineage-based attribution?',
        options: [
          'Multiple crews run leaked frameworks, pointing to the tool, not one operator',
          'Publicly leaked frameworks typically ship broken with unreliable C2 modules',
          'Shared commercial pentest tools leave zero recoverable forensic host traces',
          'Any reused codebase automatically indicates a deliberate state false flag',
        ],
        answer: 0,
        explain: 'Code overlap through public leaks or cracked frameworks is shared across unrelated crews, making it weak attribution evidence unless corroborated by independent behavioral and infrastructure classes.',
        hint: 'Who else can run a framework that leaked publicly?',
      },
      {
        q: 'Which operational decisions genuinely need attribution?',
        options: [
          'Immediate endpoint containment, firewall blocking, and Sigma rule priority',
          'Routine Tier-1 alert triage, log enrichment, and IOC watchlist formatting',
          'Executive/legal escalation, next-step prediction, and strategic risk framing',
          'Quarterly SIEM ingestion licensing and cold-tier storage capacity planning',
        ],
        answer: 2,
        explain: 'Tactical containment runs on behavior, not identity. Attribution earns its analytical cost in executive/legal escalation, anticipating actor objectives, and strategic risk decisions.',
        hint: 'Which three audiences asked for identity rather than behavior?',
      },
      {
        q: 'What did the worked case log for the long game after its "insufficient convergence" verdict?',
        options: [
          'A formal escalation sent directly to the commercial malware framework vendor',
          'A finalized actor identity published anyway inside the annual security brief',
          'An emergency tenant-wide password reset across all privileged user accounts',
          'Graded evidence classes plus watchpoints so later cases raise convergence',
        ],
        answer: 3,
        explain: 'Attribution builds cumulatively over time: documenting honest uncertainty and armed watchpoints today lets a second corroborating intrusion upgrade confidence cleanly later.',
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
          'Relationship objects compress into smaller JSON payloads during TAXII polls',
          'Graphs answer actor-tool-infra context questions that flat IOC lists cannot',
          'Relationship objects remain permanent while indicator observables auto-expire',
          'Only relationship objects support TLP 2.0 marking definitions inside STIX 2.1',
        ],
        answer: 1,
        explain: 'STIX 2.1 graphs connect intrusion sets, malware, infrastructure, and observables (such as `mutex:name`), letting analysts traverse pivots and uncover detection candidates flat indicator lists miss.',
        hint: 'What kind of question does a graph answer that a list cannot?',
      },
      {
        q: 'What does TAXII 2.1 provide — and what does it NOT tell you?',
        options: [
          'Transport via discovery, collections, and streams — not content quality',
          'Automated Admiralty scoring weighing reliability across ingested vendor feeds',
          'Built-in graph deduplication reconciling conflicting actor aliases on ingest',
          'Autonomous firewall enforcement pushing high-confidence blocks in real time',
        ],
        answer: 0,
        explain: 'TAXII 2.1 is strictly the HTTPS transport protocol for moving STIX 2.1 objects. Low-quality indicators delivered punctually over TAXII remain low-quality — evaluate content separately.',
        hint: 'Transport or intelligence — which one is it?',
      },
      {
        q: 'Under TLP 2.0 in MISP sharing, how does the TLP tag actually function?',
        options: [
          'An optional visual header assisting marketing teams sorting public advisories',
          'A dynamic indicator confidence score replacing Admiralty credibility ratings',
          'An enforceable sharing contract: RED named-only; AMBER+STRICT org-only bounds',
          'An automated indicator time-to-live clock triggering watchlist deletion dates',
        ],
        answer: 2,
        explain: 'Under TLP 2.0 (FIRST), platforms enforce sharing boundaries mechanically: TLP:RED stays with named recipients, TLP:AMBER+STRICT stays inside the organization, TLP:AMBER covers org and clients, TLP:GREEN covers community peers, and TLP:CLEAR is unrestricted.',
        hint: 'What happens to TLP:RED data in your pipeline?',
      },
      {
        q: 'Why are sinkhole-flagged domains excluded from blocking in the pipeline?',
        options: [
          'Sinkhole records suffer excessive DNS latency that degrades proxy throughput',
          'Regional domain registrars automatically suspend sinkholed hostnames globally',
          'Sinkhole endpoints serve active binary exploits unsafe for firewall parsers',
          'Defenders operate them for research; blocking blinds tracking and hits allies',
        ],
        answer: 3,
        explain: 'Sinkholes, shared CDNs, and benign hosting IPs must never hit auto-blocklists. Keep sinkhole domains strictly for detection/investigation ("who beaconed here?") rather than blocking.',
        hint: 'Who owns that domain, and what do they use it for?',
      },
      {
        q: 'In a mature IOC pipeline, what serves as the mandatory final stage before blocking?',
        options: [
          'Unattended automated firewall pushes maximizing speed over false-positive checks',
          'A human-grade risk review gate checking CDN, sinkhole, and rollback impacts',
          'Long-term cold archival storage satisfying annual audit-compliance retention',
          'Automatic deletion of every indicator exceeding a seven-day sighting window',
        ],
        answer: 1,
        explain: 'Auto-blocking raw feed indicators breaks production because CDN and sinkhole collisions are routine. Routing through a risk-review gate with rollback paths keeps blocks safe.',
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
          'The specific query logic testing it plus the telemetry source answering it',
          'The commercial vendor blog publication date and marketing actor name cited',
          'A numeric percentage confidence estimate assigned before touching any data',
          'The exact MITRE ATT&CK sub-technique identifier mapped in external matrices',
        ],
        answer: 0,
        explain: 'TaHiTI-style discipline fixes the behavioral question, test query shape, and required telemetry scope before searching begins — preventing aimless queries that never conclude.',
        hint: 'Two things — one is a query, the other is a source.',
      },
      {
        q: 'Which three destinations does the intel router choose between?',
        options: [
          'Endpoint SIEM correlation, cloud EDR isolation, and perimeter firewall ACLs',
          'Tactical indicator packages, operational briefs, and strategic board decks',
          'Threat hunt (uncovered), standing detection (rule), or block/watch (infra)',
          'Raw source collection, STIX 2.1 normalization, and executive dissemination',
        ],
        answer: 2,
        explain: 'Routing accurately avoids wasted effort: hunting repeatable behaviors wastes shifts weekly, while writing permanent rules for ephemeral one-off IOCs bloats detection registries.',
        hint: 'One is a search, one is a rule, one is a list.',
      },
      {
        q: 'Why was the blocking route declined in the rented-AiTM-kit case?',
        options: [
          'The reverse-proxy hosts rejected inbound ICMP health-check probes entirely',
          'Corporate legal policy prohibited blocking external TLS web hosting ranges',
          'The phishing kit used encrypted HTTPS channels blocking proxy inspection',
          'Rented kits churn proxy hosts in days, making durable behavior rules smarter',
        ],
        answer: 3,
        explain: 'Rented AiTM proxy domains rotate rapidly, turning static blocklists stale overnight. Focusing effort on hunting and detecting durable session/auth behaviors outlives infrastructure churn.',
        hint: 'How fast does rented infrastructure rotate?',
      },
      {
        q: 'What did the H2 hunt\'s single candidate turn out to be?',
        options: [
          'Confirmed persistence planted silently by the rented phishing kit operator',
          'A user onboarding delegation rule logged as a documented FP with owner proof',
          'A parser truncation bug producing a false negative inside the SIEM search',
          'A second compromised executive mailbox sharing the same suspicious proxy ASN',
        ],
        answer: 1,
        explain: 'Investigating the sole hit uncovered a legitimate onboarding delegation rule. Recording it with owner-intent evidence fed directly into the negative test case of the shipped detection.',
        hint: 'The candidate became which detection\'s negative test?',
      },
      {
        q: 'Which metrics belong on the operationalization KPI card?',
        options: [
          'Hypotheses closed, rules shipped, coverage moved, decisions, report-to-action',
          'Total vendor reports read, raw indicators ingested, and widget counts built',
          'Active feed subscriptions, analyst certifications, and annual budget spent',
          'Raw alert ticket volume, average login count, and baseline SIEM disk usage',
        ],
        answer: 0,
        explain: 'Outcome KPIs track closed hypotheses, shipped detections, validated coverage gains, influenced decisions, and turnaround speed (report to outcome) — leaving activity vanity counts out.',
        hint: 'Outcomes, not activity. Which one measures speed?',
      },
    ],
  },
  {
    id: 'cti-08',
    questions: [
      {
        q: 'When disseminating threat intelligence, which product-to-consumer mapping is correct?',
        options: [
          'Tactical bulletin to board; strategic brief to Tier-1 SOC triage floor',
          'Identical full report to every audience differentiated by subject-line tags',
          'Tactical to SOC floor; operational to SOC/IR/DE leads; strategic to CISO/board',
          'Operational report to HR staff; tactical indicator bulletin to outside counsel',
        ],
        answer: 2,
        explain: 'Each intelligence product declares its reader and supported decision up front. Sending one dense template to everyone recreates the 4%-open-rate failure mode.',
        hint: 'Who acts on indicator packages? Who acts on control funding?',
      },
      {
        q: 'In intelligence writing, what operational purpose does BLUF-first formatting serve?',
        options: [
          'Reducing total page count solely to fit rigid quarterly printing budgets',
          'Accelerating SMTP mail relay throughput across restricted internal subnets',
          'Satisfying statutory marking mandates for public regulatory disclosures',
          'Putting the decision first while keeping inline evidence auditable',
        ],
        answer: 3,
        explain: 'Bottom Line Up Front lets busy executives and analysts grasp the judgment, confidence, and action in the first screen while keeping evidence quality inline for skeptical reviewers.',
        hint: 'Two readers, one behavior — what do both need first?',
      },
      {
        q: 'What is the explicit bar for flashing a product same-day?',
        options: [
          'Every newly published commercial vendor advisory mentioning popular software',
          'Imminent targeting or material change using the full BLUF/watchpoint format',
          'Individual analyst curiosity regarding unusually novel reverse-engineering notes',
          'Any medium-severity CVE (CVSS 6+) lacking active KEV or EPSS exploitation proof',
        ],
        answer: 1,
        explain: 'Reserve flash channels strictly for imminent targeting or material shifts (such as active KEV/EPSS-high exposure). Frequent non-urgent flashes turn emergency channels into ignored noise.',
        hint: 'What separates a flash from a mood?',
      },
      {
        q: 'In the worked case, why was the strategic brief marked TLP:RED?',
        options: [
          'Control gaps and funding asks were restricted to named briefing recipients only',
          'The brief reproduced verbatim passages from a foreign classified intelligence memo',
          'The assessment attributed the campaign explicitly to a named nation-state group',
          'TLP:RED serves as the mandatory default marking on every executive presentation',
        ],
        answer: 0,
        explain: 'Under TLP 2.0, TLP:RED limits sensitive material strictly to named individual recipients (the CISO/briefing room), whereas broader internal-only sharing uses TLP:AMBER+STRICT.',
        hint: 'What content in the brief would hurt if it leaked?',
      },
      {
        q: 'After rebuilding a CTI program, which metrics replace open-rates for product success?',
        options: [
          'Total published word count paired with weekly calendar release regularity',
          'Total subscriber count listed inside corporate email distribution aliases',
          'Decisions influenced, concrete actions taken, and coverage or control changes',
          'Gross count of PDF briefs uploaded into the internal portal every quarter',
        ],
        answer: 2,
        explain: 'Opens measure curiosity, not impact. Track decisions influenced, hunts/rules launched, and controls funded (including vulnerability prioritization informed by KEV and EPSS).',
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
          'A daily automated digest bundling uncurated RSS items and raw indicator lists',
          'A longer weekly PDF narrative expanding page count and raw malware appendices',
          'A wallboard dashboard displaying real-time global indicator ingestion metrics',
          'Monthly PIR briefs, same-day imminent flashes, and quarterly strategic reads',
        ],
        answer: 3,
        explain: 'Rebuilding the calendar around consumer decisions pairs predictable cadences with reserved flashes for material change, linking every product explicitly to its PIR.',
        hint: 'Three product types, each tied to a decision.',
      },
      {
        q: 'In source scoring, what happened to the blog that failed precision and readability?',
        options: [
          'It was added as a paid subscription at a negotiated discounted annual rate',
          'It was bookmarked for manual checks instead of ingested into noisy pipelines',
          'It was escalated formally to the external vendor account management team',
          'It replaced an existing curated threat feed inside automated ingestion jobs',
        ],
        answer: 1,
        explain: 'Twenty minutes of structured source scoring prevents a year of pipeline noise: keep strong feeds, fix promising ones, and bookmark or drop poor performers.',
        hint: 'Subscribe, bookmark, or drop — which one and why?',
      },
      {
        q: 'In structured CTI reporting, what does sound estimative language look like in practice?',
        options: [
          'Separating evidence grade from confidence — e.g., single-source, moderate',
          'Assigning fabricated exact percentages such as 87 percent to every judgment',
          'Softening every claim vaguely using repetitive qualifiers like "possibly"',
          'Repeating every analytical claim solely under a commercial vendor brand name',
        ],
        answer: 0,
        explain: 'Keep evidence reliability (Admiralty/source quality) separate from judgment confidence. Avoid both false precision ("87%") and empty hedging ("there is a possibility").',
        hint: 'Which two things are separated, not merged?',
      },
      {
        q: 'In the 72-hour assessment case, which evidence hurt the "targeted intrusion" hypothesis most?',
        options: [
          'The phishing lure HTML templates matched phrasing posted on a public paste site',
          'The paste thread author appended a brief anonymous comment promising "more soon"',
          'The same ASN served identical commodity AiTM kits broadly across sectors',
          'Responders revoked the hijacked session token within forty minutes of alerting',
        ],
        answer: 2,
        explain: 'Applying ACH disconfirmation first highlights diagnostic evidence: widespread commodity-kit reuse across many sectors undercuts the tailored-targeting hypothesis most strongly.',
        hint: 'What was that ASN doing everywhere else that month?',
      },
      {
        q: 'When drafting intelligence watchpoints, why must each one carry a named owner?',
        options: [
          'To assign formal blame during post-mortems whenever an estimate turns wrong',
          'To draft next quarter recurring strategic intelligence summaries in advance',
          'To satisfy external TLP 2.0 marking compliance audits on shared STIX feeds',
          'So someone actively checks the falsifier at review time instead of forgetting',
        ],
        answer: 3,
        explain: 'Unowned watchpoints become decorative text. Assigning a named checker and review deadline makes analytical self-correction an operational habit.',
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
          'Immediate wholesale adoption of the commercial vendor actor name and dossier',
          'Related activity with caveats — partial TTP overlap, conflicting infra, weak link',
          'Blanket rejection denying any possible overlap between both observed cases',
          'Escalation straight to formal nation-state attribution citing leaked binaries',
        ],
        answer: 1,
        explain: 'Calibrate claims strictly to your evidence: partial TTP overlap paired with conflicting bulletproof-vs-residential infrastructure and leaked tooling supports only a cautious link.',
        hint: 'Which evidence conflicted — and which merely overlapped?',
      },
      {
        q: 'What operational gold did the contested vendor report still yield?',
        options: [
          'Three telemetry-feasible TTPs not yet seen locally, yielding two hunt plans',
          'A higher-volume static IP blocklist replacing internal DNS sinkhole lists',
          'Sufficient evidentiary proof supporting immediate domain-registrar takedowns',
          'Official external authorization to rename internal canonical cluster identifiers',
        ],
        answer: 0,
        explain: 'Even when disputing a report attribution claim, its observed behaviors remain valuable — label them "reported, not observed locally" and route feasible TTPs into hunts.',
        hint: 'What part of the report needed no identity agreement?',
      },
      {
        q: 'Which evidence class did the behavioral pattern (quiet exfil, no ransom note) discredit in the attribution case?',
        options: [
          'The UTC+8 working-hours timestamp cluster observed across operator sessions',
          'The shared public tooling lineage linking two distinct loader implementations',
          'The ransomware-crew ASN overlap, since quiet exfil clashed with their playbook',
          'The embedded Cyrillic debug string artifacts extracted from packed binaries',
        ],
        answer: 2,
        explain: 'Strong attribution demands convergence across evidence classes. When behavior (quiet exfil, no ransom) contradicts the crew tied to the hosting ASN, downgrade to insufficient convergence.',
        hint: 'The ASN said one crew; the behavior said something else. Which won?',
      },
      {
        q: 'Why are STIX relationships more valuable than raw indicators?',
        options: [
          'STIX relationship objects are strictly mandated by TAXII 2.1 transport specs',
          'Relationship objects never age out across automated feed retention windows',
          'Relationship bundles serialize into substantially smaller JSON payloads',
          'Graph links answer tool-and-infra context queries that flat lists cannot',
        ],
        answer: 3,
        explain: 'Indicators expire rapidly, but STIX 2.1 relationship graphs let analysts traverse from an event or observable (like `mutex:name`) straight to linked tools and detection ideas.',
        hint: 'What kind of question does a graph answer that a list cannot?',
      },
      {
        q: 'What was excluded from blocking in the MISP event routing, and why?',
        options: [
          'File hashes exclusively, because total hash counts exceeded firewall limits',
          '22 shared CDN IPs and 8 sinkhole domains — collateral risk hits real traffic',
          'Every extracted domain indicator, leaving only static SHA-256 file hashes',
          'Every MISP attribute uploaded without free-text analyst comment annotations',
        ],
        answer: 1,
        explain: 'Shared CDN IPs and defender-run sinkhole domains routinely appear in shared events. Routing both to watchlists/exclusions prevents self-inflicted outages.',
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
          'Lands a durable outcome: new detection, telemetry ask, or documented absence',
          'Archives the source vendor advisory along with its attached raw IOC strings',
          'Marks the tracking ticket closed without documenting coverage or blind spots',
          'Notifies the external upstream sharing partner that internal checks finished',
        ],
        answer: 0,
        explain: 'Every structured hunt concludes with one of three durable outcomes: a new detection rule, a priced data-source requirement, or a scoped documented absence.',
        hint: 'Three outcomes — none of them is "nothing".',
      },
      {
        q: 'Why does the H1 absence (zero kit matches in 30 days) still count as a deliverable?',
        options: [
          'Zero internal hits proves the external threat intelligence report was false',
          'It permanently retires the governing PIR from future intelligence planning',
          'Scoped absence gives provable confidence — clean within stated log limits',
          'Zero matches automatically confirms deployed SIEM detections work perfectly',
        ],
        answer: 2,
        explain: 'Documenting absence honestly ("zero hits across 30 days; kit rotates hosts") turns hope into verified coverage scope — one of the core outcomes of structured hunting.',
        hint: 'What is the difference between provably and hopefully clean?',
      },
      {
        q: 'What made the 60-minute inbox-rule detection\'s exclusions trustworthy?',
        options: [
          'They copied standard baseline suppression templates straight from vendors',
          'The H2 onboarding delegation FP became a CI negative test with owner proof',
          'They suppressed every newly created user inbox rule across all departments',
          'They relied on unsupervised machine learning tuning thresholds automatically',
        ],
        answer: 1,
        explain: 'Encoding verified hunt false positives directly into CI negative tests pairs CTI hunt output with detection-as-code discipline: narrow, evidenced, and regression-guarded.',
        hint: 'Where did the exclusion\'s evidence come from?',
      },
      {
        q: 'What is the flash bar\'s function in the product calendar?',
        options: [
          'Ranking daily routine ticket queues across shift analysts automatically',
          'Standardizing word-count length limits for recurring monthly ops reports',
          'Applying TLP 2.0 sharing labels automatically without analyst review steps',
          'Protecting flash credibility by reserving it for imminent material threats',
        ],
        answer: 3,
        explain: 'Written flash criteria keep urgent channels trustworthy: if everything gets flashed, leadership stops treating flashes as urgent. The rented-kit alert met the bar due to sector targeting.',
        hint: 'What is lost when everything is urgent?',
      },
      {
        q: 'Which number recorded the program\'s speed for the quarter?',
        options: [
          'Time from report landing to standing coverage — six days in the AiTM case',
          'Raw hourly count of indicators pulled from external TAXII 2.1 collections',
          'Average count of draft hunt hypotheses opened per analyst shift per week',
          'Gross staff hours logged reading vendor PDF reports prior to prioritization',
        ],
        answer: 0,
        explain: 'Report-to-outcome latency measures operational pipeline speed directly alongside concluded hypotheses, shipped detections, coverage movement, and decisions influenced.',
        hint: 'From the flash landing to the detections arming.',
      },
    ],
  },
]
