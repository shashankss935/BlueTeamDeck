// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · CTI-401
// Cyber Threat Intelligence Analyst: lifecycle and PIRs,
// collection, structured analysis, actor profiling,
// attribution, STIX/TAXII/MISP/OpenCTI, malware and
// infrastructure intel, ransomware/fraud ecosystems,
// geopolitics, OSINT, dark web, operationalization,
// products, sharing and value metrics.
// All samples are SYNTHETIC TRAINING DATA.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const CTI_ENRICH: TrackEnrichment = {

  'cti-01': {
    intro: 'Intelligence is not information; it is information collected against requirements, analyzed against alternatives, and delivered to someone who must decide. This lesson grounds the intelligence lifecycle and PIRs (priority intelligence requirements) — the mechanism that turns "we should know about threats" into a prioritized, answerable program.',
    prereqs: ['l2-05'],
    baseline: [
      { context: 'Requirements discipline', normal: 'Written PIRs tied to decisions (which stacks we run, what we must patch first, what hunts we schedule); every collection activity traceable to a requirement', suspicious: 'Collection driven by curiosity and vendor volume; "requirements" that are topic lists with no decision attached; intelligence products nobody asked for answering questions nobody has', note: 'The PIR is a question WITH a decision behind it: no decision, no requirement — and the discipline is refusing to collect what serves nothing' },
      { context: 'Lifecycle operation', normal: 'Requirements → collection → processing → analysis → dissemination cycling with feedback; each stage\'s outputs feed the next deliberately', suspicious: 'The "lifecycle" as a poster: collection without requirements, analysis without alternatives, dissemination without feedback; the loop never closing', note: 'The loop is the product: feedback from consumers reshapes requirements — an intelligence program that does not change its questions has stopped learning' },
      { context: 'Requirement-answer tracking', normal: 'Every PIR answer state current (answered, partial, open); decommissioning follows decision-death', suspicious: 'PIRs aging unanswered with no collection gap named; requirements outliving their decisions', note: 'The requirement lifecycle IS the discipline — dead questions get killed, not carried' },
    ],
    evidence: [
      {
        label: 'The PIR set, written to decision standard', source: 'Intelligence requirements document (synthetic training data)',
        kind: 'other',
        content: `PIR SET — CY20-Q1 (synthetic) [SYNTHETIC DATA]

PIR-1: Which initial-access techniques are actively used
  against organizations running our edge stack (ExampleSoft
  Gateway 4.x + Entra)?
  decision served: patch/emergency-mitigation priority;
    detection coverage order
  collection plan: vendor advisories + ISAC flash traffic +
    the retro-hunt program (our own telemetry as collection)
  answerable: YES (evidence: advisory + ISAC + telemetry
    triangulation)

PIR-2: What ransomware affiliates are targeting our
  sector's geography this quarter?
  decision served: backup-verification cadence; tabletop
    scenario selection; board risk framing
  collection: leak-site monitoring + ISAC + vendor
    ransomware reporting
  answerable: PARTIAL (leak sites show victims, not
    targeting intent — the answer ships with that caveat
    every time, per the estimative discipline)

PIR-3 (decommissioned this quarter): "what DDoS trends
  affect gaming?" — served NO current decision (we exited
  that market); the decommissioning IS the discipline:
  requirements die when their decisions die.

EEI (essential elements of information) under PIR-1:
  technique + evidence-quality + recency + sector-applic-
  ability — the four fields every collection item gets
  tagged with, or it does not count toward the answer.`,
        fields: [
          { name: 'the decision-served line', meaning: 'every PIR names its decision: the test that separates intelligence from news consumption' },
          { name: 'the decommissioned PIR-3', meaning: 'requirements have lifecycles: killing the ones whose decisions died is the discipline most programs lack' },
          { name: 'the EEI fields', meaning: 'the structure collection must produce: tagged elements or the answer cannot be assembled' },
        ],
        proves: 'The PIR discipline as decision-anchored, lifecycle-bearing, structure-producing',
        doesNotProve: 'That every PIR stays answerable — the PARTIAL honesty on PIR-2 is the point: requirements state their achievable answer quality',
        correlateWith: ['the consumer decision calendar', 'the collection plan (next lesson)', 'the feedback loop from products'],
      },
    ],
    interview: [
      'What makes a question a PIR rather than curiosity? Give the test.',
      'Why do PIRs get decommissioned, and what does a decommissioning signal?',
      'What makes a question a PIR rather than curiosity? Give the test and a decommissioning example.',
    ],
    refs: [
      { label: 'Intelligence cycle doctrine — Joint Intelligence (US JCS JP 2-0, public)', note: 'the military-origin lifecycle, public domain' },
      { label: 'Sherman Kent — Strategic Intelligence for American World Policy (the analytic tradition)', note: 'the foundational text on intelligence as decision support' },
    ],
    summary: {
      keyPoints: [
        'PIRs are questions with decisions attached; no decision, no requirement.',
        'The lifecycle loops through feedback; programs that never change their questions have stopped learning.',
        'EEIs structure collection: tagged elements or there is no answer to assemble.',
      ],
      next: 'Next: collection and sources — feeds, reporting, and the best source you own.',
    },
  },

  'cti-02': {
    intro: 'Collection is the program\'s supply chain: feeds, vendor reporting, ISAC communities, open sources, and your own telemetry — each with different reliability, latency and cost. This lesson covers building the collection plan against PIRs and evaluating sources the way an operations manager evaluates suppliers.',
    prereqs: ['cti-01'],
    baseline: [
      { context: 'Source portfolio balance', normal: 'A deliberate mix: automated feeds (breadth), vendor research (depth), ISAC/community (context), own telemetry (ground truth) — each mapped to the PIRs it serves', suspicious: 'Single-source dependence (one vendor\'s worldview as "the threat landscape"); feed volume mistaken for collection quality; the own-telemetry source never counted as collection', note: 'Your own estate is the highest-relevance source you will ever own: the retro-hunt program IS collection, often the cheapest and always the most applicable' },
      { context: 'Source evaluation cadence', normal: 'Sources scored on PIR-contribution (what answers they fed), latency and uniqueness; reviewed quarterly; the portfolio pruned and added deliberately', suspicious: 'Sources accumulated by inertia (the feed nobody remembers enabling); evaluation by volume rather than answer-contribution; no source ever decommissioned', note: 'The supplier discipline: what did this source contribute to which answer, this quarter? Silence is a cost — it eats attention that answer-bearing sources deserve' },
      { context: 'Source contribution accounting', normal: 'Quarterly scoring shows each source feeding answers; own telemetry formalized as EEIs', suspicious: 'Sources surviving on volume; the estate own telemetry never counted as collection', note: 'The portfolio budget is attention: volume spends it, answers earn it' },
    ],
    evidence: [
      {
        label: 'The collection plan, scored and pruned', source: 'Collection program records (synthetic training data)',
        kind: 'other',
        content: `COLLECTION PLAN — CY20-Q1 review [SYNTHETIC DATA]

SOURCE                    TYPE         PIRs SERVED   SCORE
vendor-A flash reporting  depth        PIR-1,2       HIGH
  (unique: campaign configs; 3 of this quarter's 5 answers
   drew on it; latency: hours; cost: $)
ISAC sector community     context      PIR-2         HIGH
  (victimology corroboration; the sharing obligation
   balances the receipt — the cti-16 lesson, in the plan)
open feed: openphish-     breadth      PIR-1 (minor) LOW
  style blocklist                       (0 PIR answers;
                                         volume-only
                                         contribution)
own telemetry (retro-     ground       ALL            HIGHEST
  hunts, the case files)  truth                       (the
                                         estate IS the
                                         answer for
                                         "what hits us")
vendor-B platform feed    breadth      PIR-1         PRUNED
                                         (duplicate of
                                         vendor-A at 4x
                                         volume, 0 unique
                                         answers, 2 yrs)

THE QUARTER\'S DECISIONS (the portfolio managed):
 1. vendor-B pruned: volume without contribution — the
    clearest pruning case in two years
 2. the own-telemetry source FORMALIZED: the retro-hunt
    program\'s outputs now tagged with EEI fields, feeding
    PIR answers as first-class collection
 3. one new source added: a malware-config sharing
    community (the l3-19 pipeline\'s peer exchange) —
    added against PIR-1\'s EEI gaps, not vendor enthusiasm

THE LESSON (the plan\'s own header): collection is a
  portfolio with a budget of attention; volume spends it;
  answers earn it.`,
        fields: [
          { name: 'the PIRs-served column', meaning: 'every source maps to the requirements it feeds — or it is inventory, not collection' },
          { name: 'the own-telemetry formalization', meaning: 'the estate as first-class source: retro-hunt outputs tagged as EEIs, the cheapest applicable collection' },
        ],
        proves: 'The collection plan as a managed portfolio: scored, pruned, formalized, budgeted by attention',
        doesNotProve: 'That scores are static — next quarter\'s answers re-score everything; the portfolio is a living instrument',
        correlateWith: ['the PIR set (cti-01)', 'the retro-hunt program', 'the sharing obligations (cti-16)'],
      },
    ],
    interview: [
      'Why is your own telemetry the best source you own, and how is it formalized as collection?',
      'What earns a source its place in the portfolio, and what gets one pruned?',
      'Why is your own telemetry the best source you own, and how is it formalized as collection?',
    ],
    refs: [
      { label: 'Intelligence collection-management doctrine (public IC literature)', note: 'the supplier-discipline tradition' },
    ],
    summary: {
      keyPoints: [
        'Portfolio: feeds (breadth), vendors (depth), community (context), own telemetry (ground truth) — each PIR-mapped.',
        'Own telemetry is first-class collection: retro-hunt outputs tagged as EEIs.',
        'Volume spends the attention budget; answers earn it — prune accordingly.',
      ],
      next: 'Next: analysis — F3EAD, structured techniques and estimative language.',
    },
  },

  'cti-03': {
    intro: 'Analysis is where information becomes intelligence: competing hypotheses tested, evidence weighted, and conclusions stated with calibrated confidence. This lesson covers the tradecraft — F3EAD for operational tempo, ACH for hypothesis discipline, and estimative language that survives scrutiny — the difference between "we think" and professional judgment.',
    prereqs: ['cti-01', 'l3-12'],
    baseline: [
      { context: 'Hypothesis discipline', normal: 'Multiple competing hypotheses stated BEFORE evidence review; each gets disconfirming tests; the survivor wins with its confidence', suspicious: 'Single-hypothesis analysis (the narrative confirmed by selection); disconfirmation skipped because "the evidence is clear"; confidence assigned by enthusiasm', note: 'ACH\'s core: try to KILL your favorite hypothesis first — the surviving explanation earned its place against alternatives, not by default' },
      { context: 'Estimative language', normal: 'Confidence terms used consistently (high/moderate/low, defined in the product\'s own lexicon); each tied to evidence structure (corroboration, quality, convergence)', suspicious: '"Very high confidence" as emphasis; confidence unmapped to evidence; the same word meaning different strengths across products', note: 'The lexicon is a contract with readers: defined once, used consistently, and every level names the evidence structure that earns it' },
      { context: 'Competing-hypothesis hygiene', normal: 'Matrices stated before evidence review; survivors carrying confidence and named gaps', suspicious: 'Single-narrative analysis; confidence assigned by enthusiasm; disconfirmation skipped', note: 'ACH core: kill your favorite first — the survivor earned it against alternatives' },
    ],
    evidence: [
      {
        label: 'An ACH matrix, worked to a defensible answer', source: 'Analysis workfile (synthetic training data)',
        kind: 'other',
        content: `QUESTION (PIR-1 fragment): is the ExampleLoader
campaign one operator or multiple? [SYNTHETIC DATA]

HYPOTHESES (stated before evidence review):
  H1: single operator, evolving tooling
  H2: multiple operators sharing a purchased loader
     (the l3-19 shared-component class)
  H3: multiple operators copying a public design

EVIDENCE × HYPOTHESIS (the matrix: C=consistent,
  I=inconsistent, N=neutral):
                      H1      H2      H3
config campaign-ids   I(2 ns) C       N
  (two namespaces)
infrastructure        I(2     C       N
 neighborhoods        disjoint)
code overlap: loader  C       C       I(direct
 module identical                     copy would
                                      diverge more)
victimology sectors  N       C(one   N
                      (we     each)
                      see 1)
published builder     N       C       I(no
 availability                    public
 (vendor reporting)              design)
slow-rate variant     C       N       N

SCORING: H2 survives with zero inconsistencies; H1 has two;
  H3 has two. The ACH answer: H2, confidence MODERATE-HIGH
  (would be HIGH with direct builder-market evidence of a
  second purchaser — the named gap).

ESTIMATIVE STATEMENT (the product\'s sentence):
"We assess with moderate-high confidence that at least two
 operators use the ExampleLoader platform independently
 (two config namespaces on disjoint infrastructure, shared
 module code consistent with a commercial builder; see
 matrix). Confidence would rise to high with direct
 evidence of builder distribution."`,
        fields: [
          { name: 'the matrix itself', meaning: 'evidence × hypothesis scoring: the discipline that makes the survivor visible instead of assumed' },
          { name: 'the named gap in the confidence', meaning: 'what would raise the confidence, stated IN the assessment — the reader learns the next collection step from the product itself' },
        ],
        proves: 'ACH worked end-to-end with estimative language tied to evidence structure',
        doesNotProve: 'That ACH guarantees truth — it guarantees the SURVIVOR is the least-inconsistent hypothesis; new evidence reopens the matrix (recorded)',
        correlateWith: ['the l3-19 config pipeline (the evidence)', 'the PIR-1 collection plan', 'the product\'s lexicon appendix'],
      },
    ],
    interview: [
      'Walk ACH: hypotheses before evidence, the matrix, the survivor. What does the survivor actually claim?',
      'Define your confidence lexicon and what evidence structure earns each level.',
      'Define your confidence lexicon: what evidence structure earns each level?',
    ],
    refs: [
      { label: 'Richards Heuer — Psychology of Intelligence Analysis (Ch. 8: Analysis of Competing Hypotheses)', note: 'the technique\'s source' },
      { label: 'ICD 203 — Analytic Standards; estimative-language conventions (US IC, public)', note: 'the professional language standard' },
    ],
    summary: {
      keyPoints: [
        'Hypotheses before evidence; the matrix kills favorites; survivors win by least-inconsistency.',
        'Confidence is a defined lexicon tied to evidence structure, with named gaps and next steps.',
        'Estimative language is a defined contract: each confidence level names its evidence structure and its gaps.',
      ],
      next: 'Next: actor profiling — clusters, names and the tracking craft.',
    },
  },

  'cti-04': {
    intro: 'Actor profiles are the intelligence product\'s protagonist pages: what the cluster does, with what tooling, against whom, with what skill and care — built from behavior, not folklore. This lesson covers the profiling craft: cluster-anchored profiles, the naming discipline, and the profile anatomy that makes tracking comparable across campaigns and quarters.',
    prereqs: ['cti-03', 'l3-05'],
    baseline: [
      { context: 'Profile anchoring', normal: 'Profiles anchored to tracked clusters (the l3-05 records) with evidence-linked attributes: TTP set, tooling, victimology, infrastructure patterns, skill indicators', suspicious: 'Profiles as mythology (the "advanced persistent" adjective as analysis); attributes inherited from vendor copy-paste without estate evidence; profiles unanchored from any specific cluster', note: 'Every profile attribute traces to evidence: observed TTPs, config extractions, infrastructure records — or the attribute is labeled as external-reporting, unverified' },
      { context: 'Naming discipline', normal: 'Internal cluster IDs as primary keys; public-alias mapping documented with the vendor\'s clustering basis noted; names neutral (no "fancy bear"-style editorializing)', suspicious: 'Public names adopted as identity (inheriting conflations across vendors); editorial names smuggling attribution judgments; renaming on vendor rebrands losing tracking continuity', note: 'The name is a foreign key, not a judgment: internal IDs keep continuity, alias tables translate, and editorializing belongs nowhere in the system of record' },
      { context: 'Profile attribute provenance', normal: 'Every attribute evidence-linked; external claims marked unverified; profiles dated', suspicious: 'Folklore attributes inherited from vendor copy; profiles without last-reviewed dates', note: 'The profile is an index into evidence — or it is mythology with formatting' },
    ],
    evidence: [
      {
        label: 'A profile, built to evidence standard', source: 'Actor registry (synthetic training data)',
        kind: 'other',
        content: `ACTOR PROFILE — internal ID: CL-118 [SYNTHETIC DATA]
public aliases: "Group Echo" (Vendor A — their cluster is
  BROADER, mapping noted), "FIN-crew-7" (Vendor B)

TRACKED SINCE: 2025-Q3 | last activity: 2026-03 (ACTIVE)
confidence in cluster coherence: HIGH (4 converging keys:
  config namespace, infrastructure pattern, TTP chain,
  victimology)

ATTRIBUTES (each with evidence links):
 TTP set: phish(lure-class: finance payroll) → ExampleLoader
  v2 (rundll32 proxy) → persistence stack (Run/task/WMI) →
  C2 720s + fallbacks [evidence: our 2 cases + 6 ISAC-shared]
 tooling skill: MODERATE — default configs common (the
  l2-22 watermark finding), but fallback-channel redundancy
  shows operational planning [evidence: the net-11 family]
 victimology: finance functions, mid-size orgs, 8 confirmed
  across the community [evidence: our 2 + ISAC corroboration]
 infrastructure: weekly-rotation disposable domains, stable
  registrar/proxy/naming PATTERN [l2-23 records]
 intent model: revenue (BEC-adjacent; the mail-rules), not
  destruction — no destructive behavior in any tracked case

WHAT THE PROFILE IS NOT (the discipline lines):
 - NOT an attribution: no organizational identity claimed;
   the alias table is translation, not identity
 - NOT static: activity level, tooling versions and the
   intent model re-assessed quarterly; the profile carries
   its last-reviewed date like every other product
 - NOT folklore: every attribute above links to the cluster
   records; inherited-from-vendor attributes are marked
   "external, unverified" and none appear in this profile
   because none were independently corroborated.`,
        fields: [
          { name: 'the attribute-evidence links', meaning: 'every claim traces to cluster records — the profile as an index into evidence, not a summary of impressions' },
          { name: 'the what-this-is-not block', meaning: 'the three discipline lines: no attribution, no stasis, no folklore — the anti-mythology standard' },
        ],
        proves: 'Actor profiles as evidence-indexed, cluster-anchored, dated intelligence products',
        doesNotProve: 'Organizational identity — deliberately; the profile stops where the evidence does, per the attribution lesson that follows',
        correlateWith: ['the cluster records (l3-05)', 'the config pipeline (l3-19)', 'the ISAC corroboration channel'],
      },
    ],
    interview: [
      'What anchors a profile attribute, and what are the three "is not" discipline lines?',
      'Why are internal IDs primary keys with alias tables, rather than public names?',
      'What are the three is-not discipline lines for actor profiles?',
    ],
    refs: [
      { label: 'MITRE ATT&CK Groups knowledge base (the public profile precedent and its own conflation cautions)', note: 'the industry practice, with its warnings attached' },
    ],
    summary: {
      keyPoints: [
        'Profiles are cluster-anchored with attribute-evidence links; external claims marked unverified.',
        'Internal IDs are primary keys; aliases translate; names never editorialize.',
        'Profiles are dated products: skill, victimology and intent re-assessed quarterly.',
      ],
      next: 'Next: attribution — what it costs, what it proves, and when you need it.',
    },
  },

  'cti-05': {
    intro: 'Attribution is intelligence\'s most expensive product: naming the organization behind a cluster, at confidence levels that courts, executives and governments can act on. Most SOC work never needs it — and pretending otherwise wastes effort. This lesson covers what attribution actually requires, its cost structure, and the honest decision of when to pursue it.',
    prereqs: ['cti-04'],
    baseline: [
      { context: 'Attribution demand triage', normal: 'Attribution requests examined for their DECISION: does any action change if the actor is named? (legal, insurance, government escalation)', suspicious: 'Attribution pursued for narrative satisfaction ("who did this to us"); executive pressure answered with certainty theater; attribution claimed from tooling alone', note: 'The decision test from cti-01, attribution-scale: if no decision changes with the name, the answer is a cluster profile — which you already have' },
      { context: 'Evidence classes for attribution', normal: 'Attribution built on converging independent classes: technical (infrastructure + tooling lineage), tradecraft signature, operational tempo, human intelligence, forensic — multiple classes required', suspicious: 'Single-class attribution (malware family as identity — the supply-chain fallacy); vendor attribution inherited wholesale; circular sourcing (two vendors citing each other)', note: 'The l3-05/l3-19 lessons compound here: shared components make tooling-based attribution the WEAKEST single class; infrastructure patterns are stronger; convergence of classes is the standard' },
      { context: 'Attribution demand triage', normal: 'Naming requests decision-tested first; profiles serving as the default answer', suspicious: 'Attribution pursued for narrative; certainty theater under executive pressure', note: 'The decision test: if no action changes with the name, the profile IS the answer' },
    ],
    evidence: [
      {
        label: 'The attribution decision, made explicitly', source: 'Program decision record (synthetic training data)',
        kind: 'other',
        content: `ATTRIBUTION DECISION RECORD — CL-118 [SYNTHETIC DATA]

THE REQUEST: "who is behind the finance campaign?"
  (executive sponsor, post-incident review)

THE DECISION TEST (does any action change with the name?):
  legal/insurance: the BEC losses do NOT hinge on actor
    identity (fraud process, not attribution claim)
  law-enforcement: reportable regardless of name; the
    evidence package helps them attribute, not us
  defensive posture: unchanged — the cluster profile
    already drives detections, hunts and sharing
  VERDICT: no decision changes. The right answer to the
    sponsor is the CL-118 profile with its intent model
    — "a revenue-motivated cluster, tracked, defended
    against" — and the honest statement that naming adds
    cost without changing action.

WHAT FULL ATTRIBUTION WOULD REQUIRE (the cost side, for
  the record):
  - infrastructure registration records beyond privacy
    proxies (legal process, provider cooperation)
  - builder-market intelligence (the H2 gap from cti-03:
    direct distribution evidence)
  - tradecraft comparison against classified/community
    libraries
  - likely external-partner engagement (months, cost,
    and STILL probabilistic at the end)

THE PRECEDENT QUOTED (the program\'s own history): the
  only attribution this program ever completed — a 2023
  insider-sale case — required 4 evidence classes, 5
  months, and external partners. It changed exactly one
  decision (prosecution). The ratio holds: attribution
  is a scalpel, not a stamp.`,
        fields: [
          { name: 'the decision-test verdict', meaning: 'the honest answer to the executive: the profile serves every action; the name would serve none' },
          { name: 'the cost side', meaning: 'what attribution actually demands, itemized — the price list most requests never see' },
        ],
        proves: 'Attribution as an explicit cost-decision with the profile as the default right answer',
        doesNotProve: 'That attribution is never worth it — prosecution and government escalation are real decisions; the test decides, case by case',
        correlateWith: ['the CL-118 profile', 'the law-enforcement reporting channel', 'the evidence-class taxonomy'],
      },
    ],
    interview: [
      'Walk the attribution decision test — when does the name change anything?',
      'Which evidence class is weakest alone, and why?',
      'Which evidence class is weakest alone for attribution, and why?',
    ],
    refs: [
      { label: 'Public attribution research (e.g., FireEye/Mandiant APT reports; Rid — Cyber War Will Not Take Place, on attribution logic)', note: 'the practice and its critique, both public' },
    ],
    summary: {
      keyPoints: [
        'Attribution is decision-tested first: if no action changes, the profile IS the answer.',
        'Multiple independent evidence classes required; tooling alone is weakest (supply chains).',
        'The cost is itemized before pursuit: legal process, partners, months — and still probabilistic.',
      ],
      next: 'Next: platforms and standards — STIX, TAXII, MISP and OpenCTI in practice.',
    },
  },

  'cti-06': {
    intro: 'Intelligence platforms are the program\'s databases: STIX for structured objects, TAXII for exchange, MISP and OpenCTI for the working environments where analysts connect indicators to campaigns to actors. This lesson covers the standards and platforms operationally — schemas used correctly, exchange maintained, and the data-hygiene that keeps a graph database from becoming a swamp.',
    prereqs: ['cti-04'],
    baseline: [
      { context: 'STIX usage', normal: 'Objects used semantically (indicator with pattern+validity, infrastructure, threat-actor, relationship edges typed correctly); timestamps and confidence fields populated', suspicious: 'Indicator dumping (everything an indicator, nothing related); relationships that misstate semantics ("indicates" where "uses" belongs); expired indicators never deprecated', note: 'STIX is a graph with a grammar: the object types and relationship vocabularies carry meaning — sloppy graphs query falsely and share worse' },
      { context: 'Platform hygiene', normal: 'Deduplication working, sightings recorded (which indicators were SEEN where), object aging enforced, taxonomy discipline (galaxy/tag conventions)', suspicious: 'The MISP instance as a bookmark graveyard (events piled, never sighted, never aged); taxonomies applied per-analyst-mood; the graph too noisy to query precisely', note: 'Sightings are the value loop: an indicator\'s history of WHERE it was observed (by us, by the community) is what makes it intelligence rather than inventory — record them' },
      { context: 'Graph hygiene', normal: 'Objects semantically typed; relationships using the grammar correctly; sightings recorded', suspicious: 'Indicator dumping grounds; indicates where uses belongs; expired objects never deprecated', note: 'STIX is a graph grammar — sloppy graphs query falsely and share worse' },
    ],
    evidence: [
      {
        label: 'The STIX bundle, built to semantic standard', source: 'Platform records (synthetic training data)',
        kind: 'other',
        content: `STIX OBJECTS — CL-118 fragment [SYNTHETIC DATA]

{
 "type": "indicator",
 "id": "indicator--a1b2...",
 "pattern": "[domain-name:value = 'cdn-stats-example.net']",
 "pattern_type": "stix",
 "valid_from": "2026-03-08T00:00:00Z",
 "valid_until": "2026-06-08T00:00:00Z",   // dated!
 "labels": ["c2", "disposable-infrastructure"],
 "confidence": 60
}
{
 "type": "infrastructure",
 "id": "infrastructure--c3d4...",
 "name": "CL-118 generation-4 C2 set",
 "infrastructure_types": ["command-and-control"]
}
{
 "type": "relationship",
 "relationship_type": "indicates",        // semantic care:
 "source_ref": "indicator--a1b2...",      // the domain
 "target_ref": "infrastructure--c3d4..."  // INDICATES the
}                                        // infrastructure
{
 "type": "intrusion-set",                 // NOT the actor
 "id": "intrusion-set--e5f6...",          // (attribution
 "name": "CL-118",                        // discipline:
 "created": "2025-09..."                  // intrusion-set
}                                        // not threat-actor
{
 "type": "relationship",
 "relationship_type": "uses",
 "source_ref": "intrusion-set--e5f6...",
 "target_ref": "malware--..."
}

THE SEMANTIC POINTS (each choice demonstrated):
 - valid_until: indicators ROT (weekly infrastructure);
   undated indicators poison future matching
 - indicates vs uses: the relationship grammar carries
   the analysis — misused edges query falsely
 - intrusion-set NOT threat-actor: STIX itself encodes
   the attribution discipline (cti-05) — an intrusion set
   is what we track; a threat-actor is what we attribute

SIGHTINGS RECORD (the value loop):
 sighting: indicator--a1b2 seen at partner-org-X
   (TLP:AMBER, 2026-03-12) — the community graph that
   sharing builds.`,
        fields: [
          { name: 'valid_until populated', meaning: 'disposable infrastructure gets dated indicators: rot is modeled, not ignored' },
          { name: 'intrusion-set vs threat-actor', meaning: 'the object-type choice encoding the attribution discipline in the schema itself' },
          { name: 'the sightings record', meaning: 'observed-where history: the difference between intelligence and inventory' },
        ],
        proves: 'STIX used to semantic standard with the discipline lessons encoded in schema choices',
        doesNotProve: 'That standards guarantee interoperability — implementations vary; TAXII feeds get tested with real exchanges before being relied on',
        correlateWith: ['the platform taxonomy conventions', 'the sharing agreements (TLP scopes)', 'the aging/sighting jobs'],
      },
    ],
    interview: [
      'Why does STIX distinguish intrusion-set from threat-actor, and which do you create?',
      'What are sightings, and why are they the value loop of a platform?',
      'Why does STIX separate intrusion-set from threat-actor, and which do you create?',
    ],
    refs: [
      { label: 'OASIS — STIX 2.1 and TAXII 2.1 specifications', note: 'the standards\' text' },
      { label: 'MISP and OpenCTI project documentation', note: 'the working platforms' },
    ],
    summary: {
      keyPoints: [
        'STIX is a graph grammar: typed objects, semantic relationships, dated indicators.',
        'Intrusion-set (tracked) versus threat-actor (attributed) — the schema encodes the discipline.',
        'Sightings and aging are the platform\'s value loop; without them it is inventory.',
      ],
      next: 'Next: malware intelligence — configs, clusters and family tracking.',
    },
  },

  'cti-09': {
    intro: 'From the CTI side, malware intelligence is the campaign lens on samples: configs as operational identifiers, clusters as tracked capability sets, families as marketable products in a supply chain. This lesson covers the intelligence consumption of malware analysis — what the analyst\'s extraction becomes when it feeds a program.',
    prereqs: ['cti-06', 'l3-19'],
    baseline: [
      { context: 'Config-to-intelligence flow', normal: 'Extracted configs (the l3-19 pipeline) flowing into the platform as structured objects: C2s as indicators, campaign-ids as clustering keys, builder versions as lineage', suspicious: 'Configs sitting in analysis notes (intelligence-blind); samples discussed without their configs (the behavior-only myth); builder-market context ignored in family assessment', note: 'The config IS the operational fingerprint: its fields are the intelligence — infrastructure, timing, identity, lineage — structured, not narrated' },
      { context: 'Family market awareness', normal: 'Family assessments framed in the supply-chain reality: builders sold, kits shared, capabilities rented — with the market reporting cited', suspicious: 'Family treated as actor identity (the l3-19 fallacy, CTI-side); "new family" claims without checking the builder/kit lineage; capability claims divorced from who-USES-the-tool economics', note: 'The fraud-economy lesson ahead: families are products; assessing a product is not assessing its customers — the distinction is the analysis' },
      { context: 'Config-flow structure', normal: 'Extracted configs entering the platform as structured objects; disagreement queues triaged', suspicious: 'Configs living in analysis notes; builder-market context ignored in family assessment', note: 'The config IS the operational fingerprint — structured, not narrated' },
    ],
    evidence: [
      {
        label: 'The sample-to-intelligence workflow', source: 'Program records (synthetic training data)',
        kind: 'other',
        content: `WORKFLOW: sample arrives → intelligence objects [SYNTHETIC]

INPUT: 3 new samples (ISAC-shared, config-extracted by the
  l3-19 pipeline overnight)

STEP 1 — CONFIG PARSE (the structured truth):
  sample-A: campaign-id H3x0R, C2 203.0.113.99,
    builder-version 2.4  → matches CL-118 (auto-joined)
  sample-B: campaign-id F1N, C2 198.51.100.44,
    builder-version 2.4  → matches CL-127 (the l3-19 split
    cluster — SAME builder, different operator)
  sample-C: campaign-id new-namespace, builder 3.1-DEV
    → the disagreement queue: a BUILDER UPGRADE sighting

STEP 2 — INTELLIGENCE OBJECTS (the platform writes):
  A: indicators (C2), sighting on CL-118's infrastructure
    object, campaign-id correlation strengthened
  B: same for CL-127; the SHARED-BUILDER relationship
    recorded (component-lineage edge: CL-118 and CL-127
    use the same commercial loader, version-tracked)
  C: the builder-v3.1-DEV sighting = market intelligence:
    the kit is being developed; expect capability drift in
    BOTH clusters — the detection teams get a heads-up
    (the det-08 feedback loop, originating CTI-side)

STEP 3 — THE PRODUCT UPDATE (what consumers see):
  CL-118/CL-127 dossiers gain: infrastructure generation
    dates, the shared-builder lineage, and the v3.1-DEV
  forecast (confidence LOW, stated: dev versions are seen
  before deployment ~60% of the time in our records).

THE WORKFLOW\'S POINT: three samples became clustering
  evidence, market intelligence and a detection heads-up
  overnight — because configs flow as STRUCTURE into the
  platform, not as prose into reports.`,
        fields: [
          { name: 'the disagreement queue hit', meaning: 'the dev-version sighting: config pipelines surface market intelligence (builder upgrades) as a by-product of clustering' },
          { name: 'the lineage edge', meaning: 'shared-builder relationships as component lineage: the supply-chain reality in the graph, separating products from customers' },
        ],
        proves: 'The sample-to-intelligence workflow: structured configs driving clustering, market intel and detection heads-ups',
        doesNotProve: 'That dev-version forecasts always materialize — confidence LOW, stated; the workflow quantifies its own uncertainty',
        correlateWith: ['the l3-19 pipeline', 'the platform objects (cti-06)', 'the det-08 detection feedback'],
      },
    ],
    interview: [
      'How does a config become intelligence objects? Walk the three steps.',
      'What is component lineage in the graph, and what confusion does it prevent?',
      'What is component lineage in the graph, and what confusion does it prevent?',
    ],
    refs: [
      { label: 'The course\'s l3-19 pipeline (the upstream) and cti-06 platforms (the downstream)', note: 'the internal lineage' },
    ],
    summary: {
      keyPoints: [
        'Configs flow as structure: C2 indicators, campaign-id keys, builder lineage.',
        'Families are products in a market; assessing the product is not assessing its customers.',
        'Dev-version sightings are market intelligence: capability-drift forecasts with stated confidence.',
      ],
      next: 'Next: infrastructure intelligence — tracking C2, domains and the hosting chain.',
    },
  },

  'cti-10': {
    intro: 'Infrastructure intelligence tracks the adversary\'s real estate: domains, IPs, hosting chains, registration patterns — the layer attackers must continuously rebuild and defenders can continuously map. This lesson covers the tracking craft: pivot methodology, infrastructure generation analysis, and the economics that make infrastructure the most durable intelligence layer.',
    prereqs: ['cti-06', 'l2-23'],
    baseline: [
      { context: 'Pivot methodology', normal: 'Pivots anchored to pattern keys (registrar+proxy+naming+hosting) with each hop logged and confidence-rated; shared-infrastructure attribution handled honestly', suspicious: 'Pivot spirals without anchor patterns; shared-hosting treated as cluster evidence (the CDN conflation); pivot chains built on single weak links', note: 'The l2-23 layers discipline, CTI-industrialized: patterns over instances, logged hops, and the shared-infrastructure discount applied to every claim' },
      { context: 'Generation analysis', normal: 'Infrastructure generations tracked per cluster (rotation cadence, pattern stability, generation transitions correlated with campaign phases)', suspicious: 'Blocklists as the only infrastructure product (instances, not patterns); rotation cadence unknown (indicators expiring randomly rather than on-model); generation transitions unexamined (missing retooling signals)', note: 'Generations are the tempo of adversary operations: rotation cadence tells you indicator shelf-life, and transitions mark campaign shifts — both are forecasts, not just records' },
      { context: 'Generation-model currency', normal: 'Rotation cadence and pattern stability tracked per cluster; forecasts carrying confidence', suspicious: 'Blocklists as the only infrastructure product; indicators expiring randomly rather than on-model', note: 'Generations model the tempo: shelf-life forecasts and transition early-warnings' },
    ],
    evidence: [
      {
        label: 'The generation model, forecasting with it', source: 'Infrastructure tracking records (synthetic training data)',
        kind: 'dns',
        content: `INFRASTRUCTURE GENERATIONS — CL-118 [SYNTHETIC DATA]

GEN-1 (2025-Q3): 3 domains, registrar-R1, naming
  {tech}{metrics}-example.net, hosting VPS-provider-A
GEN-2 (2025-Q4): 5 domains, SAME registrar+pattern,
  hosting rotated to provider-B (takedown pressure?)
GEN-3 (2026-Q1): 7 domains, registrar-R2 (R1 kicked them?
  — abuse-report correlation), pattern STABLE
GEN-4 (2026-03): 4 domains, current, same pattern keys

THE MODEL (what the tracking yields):
  rotation cadence: ~weekly per-domain, ~quarterly per-
    generation — so indicator shelf-life is DAYS; pattern
    shelf-life is QUARTERS (the det-08 pyramid argument,
    with OUR numbers)
  pattern stability: naming+proxy stable across 4
    generations; registrar rotates under abuse pressure —
    the pattern minus the registrar is the durable key
  generation transitions: correlated with campaign-phase
    shifts (GEN-3 landed 6 days before the OAuth-variant
    activity) — transitions as early-warning signals

THE FORECAST (the product\'s forward-looking edge):
  "Expect GEN-5 within 4-6 weeks, likely registrar-R3,
  naming pattern intact. Detection: pattern-watch (the
  registrar+proxy+naming compound) catches generation-5
  domains in their FIRST hours — scheduled, not hoped."
  (forecast confidence: MODERATE — 3/4 previous
  transitions matched the model; the miss documented.)`,
        fields: [
          { name: 'the model block', meaning: 'rotation cadence + pattern stability = the two forecasting numbers: indicator shelf-life and detection-key durability' },
          { name: 'the forecast with confidence', meaning: 'infrastructure intelligence as forward-looking: the next generation predicted with its catch-method attached' },
        ],
        proves: 'Generation tracking yielding cadence models, early-warning correlations and confidence-rated forecasts',
        doesNotProve: 'That patterns never break — the documented miss says they do; the model\'s value is its measured hit-rate, not certainty',
        correlateWith: ['the pattern-watch detection (det-08)', 'the abuse-report channel', 'the passive-DNS history'],
      },
    ],
    interview: [
      'What two numbers does generation tracking yield, and how do detections use them?',
      'How do you forecast the next infrastructure generation, and with what confidence discipline?',
      'What two numbers does generation tracking yield, and how do detections use them?',
    ],
    refs: [
      { label: 'Passive DNS infrastructure research; RDAP/WHOIS ecosystem documentation', note: 'the tracking sources' },
    ],
    summary: {
      keyPoints: [
        'Generations model: rotation cadence (indicator shelf-life) and pattern stability (detection-key durability).',
        'Transitions correlate with campaign phases — early-warning signals, tracked not stumbled on.',
        'Forecasts carry confidence and a catch-method: pattern-watches scheduled, not hoped for.',
      ],
      next: 'Next: ransomware ecosystems — RaaS, affiliates and initial access brokers.',
    },
  },

  'cti-11': {
    intro: 'Ransomware is an economy, not a malware family: RaaS platforms with affiliates, initial-access brokers selling footholds, negotiators, launderers — a division of labor the intelligence program must model to forecast and defend. This lesson covers the ecosystem\'s structure, the intelligence sources that track it, and the defensive implications of its economics.',
    prereqs: ['cti-09', 'cti-10', 'l2-19'],
    baseline: [
      { context: 'Ecosystem modeling', normal: 'The value chain mapped: access brokers → affiliates → RaaS platforms → leak-site press; each role\'s telemetry and intelligence sources identified', suspicious: 'Ransomware discussed as monolithic actors ("they encrypted us"); the access-broker market ignored (the initial-access economics that forecast victimhood); leak sites as the only source', note: 'The division of labor IS the model: who sold the access, who ran the encryption, who pressures via leaks — different roles, different intelligence, different defenses' },
      { context: 'Victimology analytics', normal: 'Leak-site and ISAC victimology tracked with sector/size/geography patterns; our exposure assessed against it honestly', suspicious: 'Victimology read as targeting intent (leak sites show who PAID-or-refused, not who was aimed at); our sector\'s exposure asserted without the victim data', note: 'The honest read: leak sites are the pressure channel\'s public face — victim lists evidence outcomes, not intent; the PIR-2 caveat, standing' },
      { context: 'Ecosystem-role coverage', normal: 'Intelligence sources mapped to all four roles (brokers, affiliates, platforms, launderers)', suspicious: 'Ransomware discussed as monolithic actors; the access market unmonitored', note: 'The division of labor is the model — each role has different intelligence and different defense' },
    ],
    evidence: [
      {
        label: 'The ecosystem map, with intelligence sources per role', source: 'Program reference (synthetic training data)',
        kind: 'other',
        content: `RANSOMWARE ECOSYSTEM MAP [SYNTHETIC REFERENCE]

ROLE              WHAT THEY DO          INTELLIGENCE SOURCES
access brokers    sell footholds        forum monitoring
                  (VPN creds,           (cti-15), stealer-
                  RDP, CVE-n-day        market tracking
                  access)               (cti-12)
affiliates        run intrusions:       case forensics (our
                  recon, exfil,         own + ISAC-shared),
                  encrypt               leak-site claims
RaaS platforms    provide the           malware analysis
                  encryptor, panel,     (config/builder
                  leak-site, negoti-    lineage), takedown
                  ation channel         intelligence
negotiators/lau-  payment pressure      blockchain analytics
nderers           and proceeds flow     (public), forum
                                        chatter

THE ECONOMICS (what the model forecasts):
 - access prices by vector (forum data): the broker
   market PRICES our exposure — cheap RDP access means
   cheap attacks on RDP-exposed estates (defensive
   priority, market-sourced)
 - affiliate-to-platform ratios: multi-affiliate platforms
   spread TTP variance WIDE (the l3-05 split lesson as
   economics: same encryptor, different intruders)
 - our own access-broker exposure check: the estate's
   externally-visible services vs the broker market's
   current inventory of offers = the targeting forecast
   with actual market data behind it

DEFENSIVE IMPLICATIONS (the product):
 1. broker-market pricing drives patch priority (the
    L1-23 math with market data)
 2. multi-affiliate platforms mean capability variance:
    defend the OUTCOMES (exfil-before-encrypt, backup
    targeting) not the encryptor signatures alone
 3. the leak-site monitoring feeds the notification
    posture (the l2-19 possession evidence)`,
        fields: [
          { name: 'the role-sources table', meaning: 'each ecosystem role with its intelligence channel — the program\'s coverage of the economy, mapped' },
          { name: 'the exposure check', meaning: 'estate services vs broker inventory: targeting forecasts grounded in market data rather than fear' },
        ],
        proves: 'The ransomware economy modeled with per-role intelligence sourcing and market-data-driven defensive implications',
        doesNotProve: 'Complete market visibility — forums are partial and shifting (cti-15\'s caveats); the model states its source limits',
        correlateWith: ['the cti-15 dark-web sources', 'the l2-19 response lessons', 'the estate\'s external surface inventory'],
      },
    ],
    interview: [
      'Map the ransomware value chain and name each role\'s intelligence source.',
      'How does access-broker pricing drive defensive priorities?',
      'How does access-broker pricing drive defensive priorities?',
    ],
    refs: [
      { label: 'CISA #StopRansomware program advisories; public RaaS ecosystem research (vendor reporting)', note: 'the ecosystem\'s public documentation' },
      { label: 'Public blockchain-analytics reporting on ransomware flows', note: 'the proceeds-tracking layer' },
    ],
    summary: {
      keyPoints: [
        'The economy: brokers sell access, affiliates intrude, platforms provide, leak sites pressure — model all four.',
        'Broker-market pricing is targeting data: estate exposure vs current offers forecasts victimhood.',
        'Multi-affiliate platforms spread TTP variance: defend outcomes, not encryptor signatures.',
      ],
      next: 'Next: the fraud economy — BEC, stealer markets and access sales.',
    },
  },

  'cti-12': {
    intro: 'Beneath ransomware runs the fraud economy: BEC operations, stealer-log markets, access sales — the criminal supply chain that monetizes identity at scale. This lesson covers the fraud ecosystems the SOC\'s identity cases actually intersect, and the intelligence loops (stealer-log monitoring for your own domains!) that convert the underground\'s commerce into your defensive signal.',
    prereqs: ['cti-11', 'l2-18'],
    baseline: [
      { context: 'Stealer-log awareness', normal: 'Stealer markets monitored for YOUR domains (logs containing corporate credentials = direct compromise intelligence); the monitoring loop operated per policy', suspicious: 'The stealer economy treated as background noise; corporate credentials in logs discovered only when BEC lands; the monitoring done ad hoc rather than as a standing program', note: 'Stealer logs are the upstream supply for identity crime: a log containing your domain is your NEXT incident, pre-announced — the cheapest early warning the program can buy' },
      { context: 'Fraud-ecosystem fluency', normal: 'The BEC chain understood: mule networks, bulletproof hosting for phishing, money-transfer agents — with the intelligence sources per link', suspicious: 'BEC treated as "just email"; the infrastructure chain (phish kits, mule accounts) untracked; fraud response disconnected from intelligence on the recurring actors', note: 'BEC recurs by ecosystem: the same kits, hosting, and mule structures serve many victims — tracking them converts one-off fraud response into pattern defense' },
      { context: 'Own-domain exposure watch', normal: 'The stealer-log monitoring loop running on cadence; hits workflowed pre-incident', suspicious: 'Corporate credentials surfacing in logs discovered only at incident time', note: 'A log containing your domain is your next incident, pre-announced' },
    ],
    evidence: [
      {
        label: 'The stealer-log monitoring loop, operating', source: 'Program records (synthetic training data)',
        kind: 'other',
        content: `STEALER-LOG MONITORING LOOP [SYNTHETIC DATA]

THE LOOP (weekly, per policy):
 1. monitor the stealer-log markets/channels (access via
    the cti-15 discipline: safe, legal, brokered)
 2. search new logs for our domains (corp.example + the
    SaaS subdomains we use)
 3. HITS -> the pre-incident workflow

THIS WEEK\'S HIT (the loop working):
  log batch contains corp.example credentials for 3 users
  (browser-saved passwords, cookies, and the SSO session
  artifacts)

THE PRE-INCIDENT WORKFLOW (before any incident exists):
 1. identify the affected users from the log (they are
    victims of an info-stealer infection — somewhere,
    possibly personal devices: the log\'s system metadata
    tells which)
 2. corporate-managed devices with stealer infections ->
    full endpoint case (the L1-22 stealer signature)
 3. credentials: ALL of them treated as burned (the
    l1-26 rule: resets regardless of what we cannot see)
 4. session artifacts: session revocations (the AiTM
    lesson: tokens outlive passwords)
 5. the ANALYSIS PRODUCT: which infostealer family
    (the log format identifies it), which distribution
    channel the log correlates with (CTI: the kit's
    market path), and the exposure assessment for the
    OTHER credentials in the same logs (partner
    domains present -> the sharing obligation fires,
    per cti-16 and the ISAC channel)

THE LOOP\'S VALUE, MEASURED: this cycle caught 2
  credential exposures BEFORE use (window: days-to-weeks
  between log listing and criminal use, per the market
  research) — the cheapest prevention the program runs.`,
        fields: [
          { name: 'the pre-incident framing', meaning: 'the loop\'s product: incidents handled before they exist — the timeline advantage quantified' },
          { name: 'step 5\'s sharing obligation', meaning: 'partner domains in the logs fire the community duty: the intelligence-loop ethics AND the reciprocity that keeps the channel alive' },
        ],
        proves: 'The stealer-log loop as standing early-warning: monitored, workflowed, measured',
        doesNotProve: 'That the loop sees all logs — market coverage is partial (stated); it lowers the odds, it does not abolish them',
        correlateWith: ['the cti-15 access discipline', 'the identity-response playbooks', 'the ISAC sharing channel'],
      },
    ],
    interview: [
      'Why is a stealer log containing your domain a pre-incident, and what does the workflow do?',
      'What does the fraud-economy chain for BEC look like, and what does tracking it buy a defender?',
      'Why is a stealer log with your domain a pre-incident, and what does the loop do first?',
    ],
    refs: [
      { label: 'Public stealer-market research (vendor and academic reporting on log markets)', note: 'the ecosystem\'s documentation' },
      { label: 'FBI IC3 — Internet Crime Report (annual, the fraud-economy scale)', note: 'the public measurement' },
    ],
    summary: {
      keyPoints: [
        'Stealer logs with your domain are pre-announced incidents: monitor, reset, revoke, share.',
        'The loop\'s window (log listing → criminal use) is measured prevention time.',
        'BEC recurs by ecosystem: kits, hosting, mules tracked as patterns, not one-offs.',
      ],
      next: 'Next: statecraft and geopolitics — nation-state tradecraft for analysts.',
    },
  },

  'cti-13': {
    intro: 'Nation-state activity shapes parts of the threat landscape with objectives beyond revenue: espionage, positioning, disruption — and understanding the state context (doctrine, constraints, interests) makes state-linked clusters legible. This lesson covers the geopolitics layer honestly: what state context adds to analysis, and the discipline that keeps it from becoming commentary.',
    prereqs: ['cti-04', 'cti-05'],
    baseline: [
      { context: 'State-context application', normal: 'Geopolitical context applied where it explains BEHAVIOR (targeting patterns aligned with state interests; timing correlated with policy events) — sourced and separated from technical analysis', suspicious: 'Geopolitics as vibes ("they\'re state-backed because it\'s sophisticated"); state narratives substituting for evidence; commentary drifting from analysis into politics', note: 'The separation discipline: technical findings first, state-context as an interpretive layer clearly labeled, sources cited — the reader always knows which is which' },
      { context: 'Doctrine awareness', normal: 'Familiarity with public doctrine (defensive/offensive postures, stated capabilities budgets) as context for capability and intent assessment', suspicious: 'Doctrinal name-dropping without behavioral linkage; capability claims from budget news rather than observed tradecraft; intent assessed from ideology rather than activity', note: 'Doctrine explains PLAUSIBLE intent; activity demonstrates actual intent — the analysis follows activity, with doctrine as the interpretive backdrop' },
      { context: 'Context-layer separation', normal: 'Technical findings standing alone; state-context labeled, sourced, alternatives kept', suspicious: 'Geopolitics substituting for evidence; sophistication-as-attribution reasoning', note: 'The separation test: a layer-1-only reader still holds a complete product' },
    ],
    evidence: [
      {
        label: 'The layered assessment — technical findings, then context', source: 'Analysis product (synthetic training data)',
        kind: 'other',
        content: `LAYERED ASSESSMENT — cluster CL-201 (synthetic)
[SYNTHETIC DATA]

LAYER 1 — TECHNICAL FINDINGS (self-sufficient, sourced):
 - targeting: energy-sector engineering firms, 3
   confirmed across the community (victimology: cti-04
   standard)
 - collection focus: SCADA documentation, vendor
   relationships, personnel directories (the exfil
   content classes from shared case forensics)
 - dwell: multi-quarter, low-and-slow (no monetization
   behavior in any tracked case)
 - timing: activity pauses correlating with two policy
   events in the actors' likely region (correlation
   documented; causation NOT claimed)

LAYER 2 — STATE CONTEXT (interpretive, labeled, sourced):
 - the targeting + collection + dwell pattern is
   CONSISTENT WITH positioning/espionage objectives as
   described in public doctrine analyses (sources: two
   research organizations' regional reports, cited)
 - the energy-sector focus aligns with documented state
   interests in that sector (public policy record)
 - ALTERNATIVE explanations: commercial espionage by
   competitors; criminal collection for resale —
   assessed LESS likely given no market sightings of the
   data, but NOT excluded (the ACH honesty)

THE ASSESSMENT SENTENCE (the layers, composed):
"We assess with moderate confidence that CL-201's activity
 is consistent with state-interest positioning (technical
 layer: espionage-shaped targeting/collection/dwell;
 context layer: sector and timing alignment with public
 doctrine analyses). Organizational attribution: not
 attempted (no decision requires it; cti-05 discipline)."

THE SEPARATION TEST (the product\'s own audit line):
a reader accepting ONLY layer 1 still holds a complete,
defensible intelligence product; layer 2 adds
interpretation, clearly priced as such.`,
        fields: [
          { name: 'the layer structure', meaning: 'technical findings stand alone; state context is labeled interpretation with sources — the anti-commentary discipline' },
          { name: 'the separation test', meaning: 'the product\'s audit line: layer-1-only readers are still well served — the standard that keeps geopolitics honest' },
        ],
        proves: 'State-context analysis done with separation discipline: sourced interpretation, alternatives kept, attribution still gated',
        doesNotProve: 'State sponsorship — "consistent with" is the ceiling the evidence earns; the sentence says exactly that',
        correlateWith: ['the cti-04 profile (layer 1\'s home)', 'the public doctrine sources', 'the cti-05 attribution gate'],
      },
    ],
    interview: [
      'How do you structure an assessment that uses geopolitical context without becoming commentary?',
      'What does the separation test guarantee for the reader?',
      'What does the separation test guarantee for the reader?',
    ],
    refs: [
      { label: 'Public strategic-studies literature on cyber doctrine (e.g., published analyses of national cyber strategies)', note: 'the interpretive layer\'s sources' },
    ],
    summary: {
      keyPoints: [
        'Layered assessments: technical findings self-sufficient; state context labeled, sourced, alternative-explaining.',
        'Doctrine explains plausible intent; activity demonstrates actual intent — analysis follows activity.',
        '"Consistent with" is the evidence ceiling for state linkage; attribution remains decision-gated.',
      ],
      next: 'Next: OSINT tradecraft — collection operations that stay safe and legal.',
    },
  },

  'cti-14': {
    intro: 'OSINT is collection operations in the open: domains, registrations, paste sites, public records — gathered with tradecraft that keeps the analyst safe, the evidence defensible, and the operation lawful. This lesson covers the operational discipline: source handling, identity hygiene, documentation standards, and the legal boundaries that vary by jurisdiction.',
    prereqs: ['l1-25', 'cti-02'],
    baseline: [
      { context: 'Operational security', normal: 'Dedicated research identities, separated egress, passive-first collection, no interaction with subject infrastructure', suspicious: 'OSINT from personal accounts (identity exposure to subjects and platforms); active probing without authorization (the l1-25 rules, program-scale); research footprints linking to the org', note: 'The analyst is a sensor that adversaries can observe: identity hygiene and egress separation are the collection platform, not paranoia' },
      { context: 'Evidence documentation', normal: 'OSINT findings documented to evidentiary standard: source, time, method, hash of captures; chain of custody for anything that may feed legal processes', suspicious: 'Screenshots without provenance; findings that cannot be reproduced (source changed, no capture); unhashed captures feeding assessments', note: 'OSINT rots: sources change and disappear — the capture-with-hash discipline preserves what the analysis will need to defend later' },
      { context: 'Collection-record completeness', normal: 'Every operation logged (platform, events, captures, boundary checks); negatives recorded', suspicious: 'Screenshots without provenance; findings irreproducible after sources change', note: 'OSINT rots — captures-with-hash preserve what defenses will need later' },
    ],
    evidence: [
      {
        label: 'The OSINT collection record, to evidentiary standard', source: 'Collection operations log (synthetic training data)',
        kind: 'other',
        content: `OSINT COLLECTION RECORD — op-2026-031 [SYNTHETIC DATA]

OPERATION: infrastructure research on CL-118 GEN-4 domains
 (feeds PIR-1; the cti-10 generation model)

PLATFORM (the collection setup, logged):
  identity: research-acct-7 (dedicated, no cross-use)
  egress: the CTI research network (separated, logged)
  tools: RDAP client, passive-DNS service, archive lookups
  mode: PASSIVE ONLY (no packets to subject infrastructure;
   the l1-25 rule, standing)

COLLECTION EVENTS (each: source, time, method, capture):
 1. 09:12  RDAP: cdn-stats-example.net -> registrant
    privacy-proxy, registrar-R2, created 6d ago
    capture: rdap-20260314-0912.json (sha256 e3b0...)
 2. 09:14  passive-DNS: the domain's 90d history ->
    203.0.113.99 (current), 198.51.100.7 (prior)
    capture: pdns-20260314-0914.json (sha256 ...)
 3. 09:17  archive lookup: no prior history of the domain
    in public archives (negative result, RECORDED — the
    absence matters for the generation model)
 4. 09:19  related-domains: pattern-query against the
    naming convention -> 2 sibling domains found (the
    GEN-4 expansion, feeding the pattern-watch)

LEGAL BOUNDARY CHECK (per jurisdiction policy):
  all sources public-record services; no authentication
  circumvention; no ToS-violating scraping (the collection
  plan\'s pre-cleared source list — checked BEFORE the op,
  logged here for the record)

OUTPUT: the GEN-4 expansion objects (2 new domains ->
  indicators), the generation-model update, and this
  record — reproducible by any analyst with the same
  sources, defensible if any finding feeds legal process.`,
        fields: [
          { name: 'the platform block', meaning: 'identity + egress + mode logged as the collection setup: the analyst-as-sensor made explicit' },
          { name: 'the negative-result capture', meaning: 'absence recorded with the same rigor as presence — the generation model depends on it' },
          { name: 'the legal boundary check', meaning: 'jurisdiction policy checked before the operation, logged after — lawful collection as process, not assumption' },
        ],
        proves: 'OSINT operations to evidentiary standard: platform, events, captures, boundaries — reproducible and defensible',
        doesNotProve: 'That OSINT stays reproducible without the discipline — sources rot; the captures are the insurance the record buys',
        correlateWith: ['the pre-cleared source list', 'the capture archive', 'the generation model (cti-10)'],
      },
    ],
    interview: [
      'What belongs in an OSINT collection record, and why do negative results get captured?',
      'Name the identity and egress hygiene rules and what each protects against.',
      'What belongs in an OSINT collection record, and why capture negative results?',
    ],
    refs: [
      { label: 'OSINT tradecraft literature (Bazzell — Open Source Intelligence Techniques; investigative-journalism standards)', note: 'the operational canon' },
      { label: 'Jurisdiction-specific collection law references (per your organization\'s counsel guidance)', note: 'the legal boundary, localized' },
    ],
    summary: {
      keyPoints: [
        'OSINT is collection operations: dedicated identities, separated egress, passive-first, logged platforms.',
        'Captures with hashes preserve rotting sources; negative results recorded with equal rigor.',
        'Legal boundaries are pre-cleared source lists checked before and logged after.',
      ],
      next: 'Next: dark web monitoring — sources, access and verification.',
    },
  },

  'cti-15': {
    intro: 'The dark web is a source layer like any other — with higher access cost, higher deception density, and higher operational risk. This lesson covers the monitoring discipline: what sources justify the access, how access is maintained safely and lawfully, and the verification standards that keep underground claims from laundering fiction into intelligence.',
    prereqs: ['cti-14', 'cti-11'],
    baseline: [
      { context: 'Source justification', normal: 'Dark-web collection tied to PIRs that genuinely need it (access-broker markets, leak sites, stealer markets); access costs weighed per requirement', suspicious: 'Dark-web access as prestige ("we monitor the dark web"); collection without PIR linkage; access maintained for sources that never answer anything', note: 'The cti-02 portfolio discipline at its most expensive tier: dark-web sources pay their access cost in PIR answers or they do not stay' },
      { context: 'Verification standards', normal: 'Underground claims verified before use: corroboration, consistency checks, sample-based validation; deception considered explicitly', suspicious: 'Forum claims repeated as findings; "exclusive access" theater without verification; marketing-grade threat intel laundering unverified underground claims', note: 'The underground runs on reputation AND deception: every claim gets a verification path — corroborated, sampled, or explicitly unverified — before it touches an assessment' },
      { context: 'Claim-grade discipline', normal: 'Underground claims graded through the ladder; grades traveling with claims', suspicious: 'Forum chatter repeated as findings; exclusivity theater skipping verification', note: 'The grade is welded to the claim — the anti-folklore mechanism' },
    ],
    evidence: [
      {
        label: 'The verification ladder, applied to an underground claim', source: 'Program records (synthetic training data)',
        kind: 'other',
        content: `CLAIM UNDER VERIFICATION [SYNTHETIC DATA]:
"access broker listing: VPN access to a mid-size
 logistics firm, Region-X, $4k"

THE LADDER (each rung before the claim ascends):
 RUNG 1 — provenance: the listing\'s channel, account age,
   prior listing history (account: 14 months, 9 prior
   listings, 4 independently confirmed real) -> the SELLER
   has a reputation base: NOT fiction-class
 RUNG 2 — internal consistency: the listing\'s details
   (VPN vendor, region, org size) — internally consistent,
   no contradictions with public info about the implied
   sector
 RUNG 3 — external corroboration: does ANY public signal
   corroborate? (an org matching the profile reporting
   anomalous VPN activity via the ISAC — NOT present this
   time) -> uncorroborated, currently
 RUNG 4 — the consumer-facing grade:
   "Unverified underground claim (credible seller,
   consistent details, no external corroboration): listed
   access to a logistics-firm VPN. Treatment: watch item —
   if a matching ISAC report appears, upgrade to probable;
   if our own sector matches the profile, apply the
   exposure check (cti-11)."

WHAT THE LADDER PREVENTS (the failure modes):
 - fiction laundering: invented listings serve extortion
   and market manipulation; rung-1 filtering catches most
 - certainty inflation: an uncorroborated claim graded as
   "probable" becomes folklore in one retelling; the grade
   travels WITH the claim
 - the exclusivity trap: "we saw it first" value theaters
   that skip rungs 2-4 entirely

THE ACCESS DISCIPLINE (the platform side): this monitoring
  ran on the research identity + brokered-access policy
  (cti-14); the operation logged; the legal boundaries
  pre-cleared (viewing public-to-the-forum listings — not
  participation, which our policy forbids).`,
        fields: [
          { name: 'the four rungs', meaning: 'provenance → consistency → corroboration → graded consumption: the ascent every claim must survive' },
          { name: 'the grade-travels rule', meaning: 'the verification grade is welded to the claim in every reuse — the anti-folklore mechanism' },
          { name: 'the participation line', meaning: 'viewing-listings versus participating: the legal/operational boundary our policy draws, logged' },
        ],
        proves: 'Dark-web monitoring with verification ladders and access discipline — claims graded, deception modeled, operations lawful',
        doesNotProve: 'That verification always resolves — some claims stay unverified forever; the grade says so, and the watch-item path handles them',
        correlateWith: ['the ISAC corroboration channel', 'the exposure-check workflow', 'the access-policy records'],
      },
    ],
    interview: [
      'Walk the verification rungs for an underground claim. Where do most fabrications die?',
      'What is the participation line in dark-web monitoring, and why does policy draw it there?',
      'Where do most fabricated underground claims die in the verification ladder?',
    ],
    refs: [
      { label: 'Dark-web research tradecraft literature; LEA-partnership guidance for private monitoring', note: 'the access-and-lawfulness canon' },
    ],
    summary: {
      keyPoints: [
        'Dark-web sources justify their access cost in PIR answers — prestige is not a requirement.',
        'Verification ladders: provenance, consistency, corroboration, graded consumption — the grade travels with the claim.',
        'Viewing ≠ participating: the legal/operational line, pre-cleared and logged.',
      ],
      next: 'Next: operationalizing intelligence — hunts, detections and decisions.',
    },
  },

  'cti-07': {
    intro: 'Intelligence earns its budget when it changes what the SOC does: hunts scheduled from assessments, detections born from reporting, decisions framed with confidence. This lesson covers the operationalization workflows — the CTI-to-hunt, CTI-to-detection and CTI-to-decision pipelines — and the measurement that proves the value loop actually closes.',
    prereqs: ['l3-12', 'DET-401 · intel-to-content (det-08)'],
    baseline: [
      { context: 'The three pipelines', normal: 'Every product line has its operationalization path: assessments → hunt hypotheses (the l3-12 loop), reports → detections (the det-08 worksheet), actor/eco intelligence → decisions (priorities, budgets, tabletops)', suspicious: 'Products consumed as reading; intelligence and operations meeting only in escalations; the "actionable" adjective without an action attached', note: 'Actionable means NAMED action: which hunt, which detection, which decision — written in the product\'s own recommendations' },
      { context: 'Value measurement', normal: 'The loop measured: intelligence-originated hunts/detections counted, their catches attributed, decision-quality traced to products', suspicious: 'Value argued anecdotally (the one big catch story); "informed" as the value verb; no attribution of operational work to intelligence products', note: 'The cti-16 measurement problem, operationalization-side: the program counts what its products caused — the number that renews budgets' },
      { context: 'Recommendation actionability', normal: 'Product recommendations naming hunts, detections, decisions; trails measured', suspicious: 'Actionable as adjective without named actions; products consumed as reading', note: 'Actionable means NAMED action: which hunt, which rule, which decision' },
    ],
    evidence: [
      {
        label: 'The operationalization record, one product\'s trail', source: 'Program records (synthetic training data)',
        kind: 'other',
        content: `PRODUCT: CL-118 dossier update, 2026-03-08
(the cti-04 profile + cti-10 GEN-4 forecast) [SYNTHETIC]

THE RECOMMENDATIONS (named actions, in the product):
 R1 (hunt): GEN-5 pattern-watch — the naming+registrar
   compound against passive-DNS streams [hypothesis ready]
 R2 (detection): the OAuth-consent variant head-start —
   det-08 worksheet pre-scoped for the capability drift
 R3 (decision): backup-verification cadence review for
   the finance segment (the intent model: revenue-motivated,
   BEC-adjacent; the ransomware overlap is NOT the base
   case — the framing that shapes WHERE posture spends)

THE TRAIL (what the recommendations became):
 R1 → hunt H-2026-31 (scheduled, ran, 2 GEN-5 domains
   caught in their FIRST hours — the forecast paying off
   exactly as modeled: cti-10\'s "scheduled, not hoped")
 R2 → DET-131 (drafted from the worksheet; validated;
   caught the first OAuth-variant grant 11 days later)
 R3 → the posture review ran; backup immutability
   verified for finance (the honest outcome: posture was
   already right; the product CONFIRMED rather than
   changed — recorded as such, the anti-inflation
   discipline)

THE VALUE RECORD (the loop, measured):
 intelligence-originated operational work this quarter:
   3 hunts, 2 detections, 1 posture decision
 their yield: 2 infrastructure catches (GEN-5), 1 variant
   detection (OAuth), 1 posture confirmation
 attribution: this record — the cti-16 metrics, sourced
   from trails like this one rather than anecdotes.`,
        fields: [
          { name: 'the named-action recommendations', meaning: 'R1/R2/R3 with their destinations pre-addressed: hunt, detection, decision — actionable as structure' },
          { name: 'the confirmation-honesty note', meaning: 'R3\'s outcome recorded as confirmed-not-changed: value without inflation, the credibility investment' },
          { name: 'the value record', meaning: 'the measured loop: products → named actions → counted yields — the renewal-grade evidence' },
        ],
        proves: 'Operationalization as named-action pipelines with measured trails and honest confirmation outcomes',
        doesNotProve: 'That every product operationalizes — some products inform without acting (situational awareness is a product too); the trails count what DID',
        correlateWith: ['the hunt program records', 'the det-08 worksheets', 'the posture-review minutes'],
      },
    ],
    interview: [
      'What makes a product actionable by your standard? Give the recommendation format.',
      'Why record a product that only CONFIRMED an existing posture as valuable?',
      'Why record a product that only confirmed an existing posture as valuable?',
    ],
    refs: [
      { label: 'The course\'s loops (l3-12, det-08) — the pipelines this lesson measures', note: 'the internal lineage' },
    ],
    summary: {
      keyPoints: [
        'Recommendations name their actions: which hunt, which detection, which decision.',
        'Trails measure the loop: products → actions → counted yields; confirmations recorded honestly.',
        'Value is attribution-grade (sourced from trails), not anecdotal.',
      ],
      next: 'Next: products and stakeholders — writing what each audience acts on.',
    },
  },

  'cti-08': {
    intro: 'Intelligence products are written for readers with decisions: executives who need risk framing, SOC leads who need priorities, engineers who need observables. This lesson covers the product line — the formats, cadences and audience discipline that get intelligence read AND acted on, from flash alerts to annual landscapes.',
    prereqs: ['cti-07', 'l2-11'],
    baseline: [
      { context: 'Audience fit', normal: 'Each product written to its reader: BLUF structure for executives, recommendation-first for operators, observable-rich for engineers — no format serving everyone', suspicious: 'One-size intelligence (the 40-page report nobody reads); technical depth dumped on executives; observables stripped from engineer-facing products by editing', note: 'The l2-11 three-altitude discipline, intelligence-side: the format serves the decision, and the decision names the reader' },
      { context: 'Product cadence', normal: 'Cadenced products (weekly briefs, quarterly landscapes) plus event-driven flashes; each with a stated shelf-life', suspicious: 'Cadence theater (products on schedule nobody reads); flashes for everything urgent-nothing; shelf-lives absent (stale landscapes quoted as current)', note: 'Every product carries its own expiry: intelligence ages, and the products that do not state their shelf-life get quoted stale — the cti-10 dating discipline, product-side' },
      { context: 'Product shelf-life honesty', normal: 'Every product dated with its expiry; cadenced and event-driven lines both running', suspicious: 'Undated landscapes quoted as current; cadence theater nobody reads', note: 'Intelligence ages — the product that does not state its shelf-life gets quoted stale' },
    ],
    evidence: [
      {
        label: 'The product line, one intelligence event rendered three ways', source: 'Product archive (synthetic training data)',
        kind: 'other',
        content: `EVENT: CL-118 GEN-5 confirmed + OAuth variant active
(the operationalization trail\'s source) [SYNTHETIC DATA]

PRODUCT 1 — FLASH (event-driven, SOC + engineering, 300 words):
 HEADLINE: finance-targeting campaign adds identity-
   persistence variant; new infrastructure generation live
 WHAT CHANGED: OAuth-consent persistence (survives
   credential rotation) + GEN-5 domains (2 caught by the
   pattern-watch; indicators attached)
 ACTION REQUESTED: verify consent-grant detections live;
   retro-hunt the consent-after-anomaly pattern (query
   attached)
 SHELF-LIFE: 2 weeks (infrastructure indicators rot;
   the pattern guidance stands)

PRODUCT 2 — WEEKLY BRIEF (all-SOC, 1 page):
 the flash\'s item, contextualized: campaign posture
 (dossier link), what we did (the catches), what watch-
 items persist. Five minutes of reading, one action link.

PRODUCT 3 — EXECUTIVE BRIEF (quarterly, 2 pages):
 the event as trend: "the estate\'s most active revenue-
   threat has shifted toward identity persistence — our
   detection investment tracked it (catches cited); the
   residual risk is personal-device exposure (the stealer-
   loop gap, cti-12), with a budget option attached."
 No indicators. No queries. The risk sentence a board
 can use, sourced from the trails.

THE PRODUCT LINE\'S RULE: one event, three renderings,
 zero translation loss — each carries the SAME assessment
 at its audience\'s altitude, and each names its own
 shelf-life.`,
        fields: [
          { name: 'the flash structure', meaning: 'headline/changed/action/shelf-life: the 300-word format that actually gets read and acted on' },
          { name: 'the executive rendering', meaning: 'trend + investment-confirmation + residual risk + option: the risk sentence with its budget hook — zero technical load, full sourcing' },
        ],
        proves: 'The product line: one event, three altitudes, named shelf-lives, action-links throughout',
        doesNotProve: 'That products guarantee action — they guarantee READABILITY and actionability; the cti-07 trails measure what readers did',
        correlateWith: ['the operationalization trails (cti-07)', 'the dossier and its dating', 'the audience decision-calendar'],
      },
    ],
    interview: [
      'Render one intelligence event for three audiences. What stays constant, what changes?',
      'Why does every product carry a shelf-life, and what happens without one?',
      'Render one event for three audiences: what stays constant, what changes?',
    ],
    refs: [
      { label: 'Intelligence-writing standards (public IC style guides; BLUF doctrine)', note: 'the writing canon' },
    ],
    summary: {
      keyPoints: [
        'Products are reader-shaped: flash (action), brief (context), executive (risk sentence + option).',
        'One event, three renderings, zero translation loss — same assessment, different altitude.',
        'Shelf-lives are mandatory: undated products get quoted stale.',
      ],
      next: 'Next: sharing communities and proving CTI value — ISACs, TLP and the metrics question.',
    },
  },

  'cti-16': {
    intro: 'The final lesson closes both loops: sharing (the community obligation and reciprocity that keep the intelligence flowing both ways) and value (the metrics that keep the program funded). This lesson covers TLP discipline, ISAC participation as a two-way channel, and the measurement framework that answers "what does CTI cost us and return?"',
    prereqs: ['cti-07', 'cti-08'],
    baseline: [
      { context: 'Sharing discipline', normal: 'Outbound sharing governed by TLP with the source\'s restrictions honored; contributions formatted for machine ingestion; reciprocity tracked', suspicious: 'Take-only participation (the community as a free feed); TLP violations by forwarding; contributions as unstructured heroics (analyst-to-analyst favors instead of systematic exchange)', note: 'The reciprocity ledger: what we received, what we contributed — communities quietly starve take-only members, and the ledger makes the imbalance visible before they do' },
      { context: 'Value metrics', normal: 'The program measured on: PIR answer rates, operationalization yields (the cti-07 trails), early-warning conversions (stealer-loop catches), and decision influence — reported against cost honestly', suspicious: 'Value as volume (indicators processed, reports read); the one-heroic-catch story as the annual metric; costs hidden (platforms, access, analyst hours)', note: 'The honest measurement: costs AND yields, both counted — the program that cannot state its return-on-cost in numbers will eventually have its budget stated for it' },
      { context: 'Reciprocity balance', normal: 'Contributions tracking received intelligence; net-contributor position maintained', suspicious: 'Take-only participation; sharing obligations discharged ad hoc', note: 'Communities quietly starve take-only members — the ledger makes the balance visible' },
    ],
    evidence: [
      {
        label: 'The annual value report, measured both ways', source: 'Program records (synthetic training data)',
        kind: 'other',
        content: `CTI PROGRAM — ANNUAL VALUE REPORT [SYNTHETIC DATA]

COSTS (the honest side):
 analysts: 1.4 FTE | platforms+access: $X | sharing
 memberships: $Y | TOTAL: stated plainly

YIELDS (the measured side, all trail-sourced):
 1. PIR answer rate: 11 of 14 PIRs answered at or above
    their stated quality bar (2 partial-by-design, 1 gap:
    the Azure telemetry request, open)
 2. operationalization: 9 hunts, 6 detections, 3 posture
    decisions originated from products (cti-07 trails)
 3. early warning: 2 credential exposures pre-incident
    (the stealer loop, window-days measured); 1
    infrastructure generation caught in first hours
    (GEN-5, the forecast paying off)
 4. decision influence: the executive brief\'s budget
    option (personal-device coverage) was funded — the
    product-to-decision-to-action chain, complete and
    cited

SHARING RECIPROCITY (the ledger):
 received: 6 case correlations, 14 config extractions,
    3 victimology corroborations from the community
 contributed: 2 campaign clusters (full dossiers,
    TLP:AMBER), 31 config extractions (the pipeline\'s
    surplus), 4 stealer-log partner notifications
    (cti-12\'s obligation, discharged)
 ratio: net contributor — the position that keeps the
    channel open in lean quarters

THE METRICS LESSON (the report\'s closing paragraph):
 the program costs [number] and returns [the four yield
 classes, each counted]. Next year\'s targets: PIR answer
 rate 13/14, the Azure gap closed, operationalization
 yield +20%. The numbers are the program\'s defense and
 its improvement plan — which is what measurement is FOR.`,
        fields: [
          { name: 'the costs line', meaning: 'the honest denominator: FTE, platforms, access — value is a ratio, and ratios need both terms' },
          { name: 'the reciprocity ledger', meaning: 'received vs contributed, counted: the two-way channel\'s bookkeeping — net contributor status as strategic position' },
          { name: 'the closing paragraph', meaning: 'cost-and-return stated together with next-year targets: measurement as defense AND improvement plan' },
        ],
        proves: 'The value framework: costs stated, four yield classes counted from trails, reciprocity ledged, targets set',
        doesNotProve: 'That metrics capture everything (reassurance value, deterrence value exist but resist counting) — the report notes the uncounted classes rather than inflating the counted ones',
        correlateWith: ['the cti-07 trails (the yield source)', 'the sharing agreements and TLP logs', 'the budget process'],
      },
    ],
    interview: [
      'Name the four yield classes and where each is sourced from.',
      'What is the reciprocity ledger, and what position does net-contributor status buy?',
      'What is the reciprocity ledger, and what does net-contributor status buy?',
    ],
    refs: [
      { label: 'FIRST — TLP 2.0 standard', note: 'the sharing rules' },
      { label: 'ISAC/ISAO framework documentation (public)', note: 'the community structure' },
    ],
    summary: {
      keyPoints: [
        'Value is cost-and-return: four yield classes (PIR answers, operationalization, early warning, decision influence), all trail-sourced.',
        'Sharing reciprocity is ledged: net-contributor status keeps channels open.',
        'TLP governs outbound; contributions formatted for ingestion, not heroics.',
      ],
      next: 'You have completed CTI-401 — and the full Academy curriculum. The certification exam and capstone await.',
    },
  },
}
