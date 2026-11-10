#!/usr/bin/env python3
# Academy 5.0 enrichment top-up: adds the third baseline row / interview
# question / keyPoint where the later tracks fell short of the 3-minimum,
# and converts cross-course prereq ids into text pointers.
# Run once from the project root: python3 scripts/enrich_topup.py
import re, sys

BASE = 'src/lib/soc/academy-enrich-{}.ts'

# (file, lessonId) -> {'baseline': row-dict, 'interview': str, 'keyPoint': str}
TOPUP: dict = {}

def B(context, normal, suspicious, note):
    return f"      {{ context: {context!r}, normal: {normal!r}, suspicious: {suspicious!r}, note: {note!r} }},"

# ---------------- NET-401 ----------------
TOPUP[('net', 'net-01')] = dict(
    baseline=B('MTU and fragmentation', 'Path-MTU discovery working; fragmentation rare on healthy links',
               'Excessive small fragments (signature-evasion shapes); all-fragment traffic patterns',
               'Fragmentation itself is normal — per-flow fragment volume and size distribution decide'),
)
TOPUP[('net', 'net-02')] = dict(
    baseline=B('Broadcast and network addresses in use', 'Gateway at .1; no traffic sourced from network/broadcast addresses',
               'Traffic sourcing FROM .0 or .255 addresses — structurally wrong, spoofing-shaped',
               'Source-address sanity is the cheapest high-signal check in any capture or flow review'),
)
TOPUP[('net', 'net-18')] = dict(
    baseline=B('Routing-protocol chatter', 'Stable neighbor adjacencies; keepalives at protocol cadence',
               'New adjacencies from unexpected peers; advertisements for networks nobody deployed',
               'Routing protocols trust their peers — an unauthorized adjacency is the network accepting a liar'),
    interview='Why does asymmetric routing produce one-sided captures, and how do you verify the explanation?',
)
TOPUP[('net', 'net-13')] = dict(
    baseline=B('STARTTLS adoption at the boundary', 'Sending servers negotiating TLS; internal relays cleartext by documented design',
               'Downgrade shapes: STARTTLS offered then cleartext continues (interception); cleartext submission on public ports',
               'The STARTTLS negotiation is wire-visible even when content is not — the negotiation itself is the evidence'),
)
TOPUP[('net', 'net-09')] = dict(
    baseline=B('Capture sample health', 'Both directions present; retransmission ratios under 1%',
               'One-direction captures (vantage or mirror misconfig); retransmission above 5% concentrated on one path',
               'Capture-quality checks precede analysis: what you can see is bounded by how it was collected'),
)
TOPUP[('net', 'net-27')] = dict(
    baseline=B('Test-traffic visibility', 'Active probing isolated to the test LAN; exercise windows on the SOC calendar',
               'Crafted-packet shapes (odd TTLs, impossible flag combos) on production segments, unannounced',
               'Authorization calendars prevent friendly fire — crafted packets on production without notice get investigated'),
    interview='What must exist before the first active probe leaves your station, and why is scope time-boxed?',
)
TOPUP[('net', 'net-24')] = dict(
    baseline=B('Encrypted-resolver destinations', 'Clients reaching the sanctioned DoH endpoint or policy-pinned resolvers',
               'DoH to unsanctioned endpoints; DoT (port 853) to unknown servers — policy-evasion shapes',
               'The sanctioned-destination list IS the policy: encrypted DNS to anywhere else is the bypass signal'),
    interview='Which DNS detections die when clients move to DoH, and what compensates?',
)
TOPUP[('net', 'net-25')] = dict(
    baseline=B('Canary interaction rates', 'Zero interactions by construction; occasional documented scanner touches',
               'Any human-pattern interaction (slow enumeration, repeat visits); honeytoken use anywhere',
               'The canary contract: nothing legitimate touches it — one touch is a finding, either attacker or placement leak'),
    interview='Why are canary alerts near-zero-false-positive by construction? Explain the epistemology.',
)
TOPUP[('net', 'net-10')] = dict(
    baseline=B('Port-sweep follow-up behavior', 'Background sweeps moving on after probing; no return visits',
               'Sweeps that pause at your actual services, then return with version-specific probes',
               'The return visit separates cartography from preparation — the discriminator that earns lead time'),
    interview='Design a detection that fires at reconnaissance rather than exploitation: the compound signal.',
)
TOPUP[('net', 'net-07')] = dict(
    baseline=B('Rulebase change cadence', 'Changes through review at change-window rhythm; hit-rates reviewed quarterly',
               'Rules added at incident pace, never revisited; any-any rules appearing; zero-hit rules aging silently',
               'The temp-rule graveyard grows one urgent change at a time — the recurring architecture lesson'),
    interview='What does the as-built audit method produce, and why does a proven isolation count as a finding?',
)
TOPUP[('net', 'net-08')] = dict(
    baseline=B('Source freshness agreement', 'All five sources current within expected latencies; clocks NTP-disciplined',
               'One source silent while others show activity for the same asset — the pipeline SLO breach',
               'Cross-source freshness is the cheapest integrity check: a lagging source lies by omission'),
    interview='Route these questions to their sources: blocked? which user? how much left? what protocol? which process?',
)
TOPUP[('net', 'net-16')] = dict(
    baseline=B('Per-request verification load', 'Policy decisions at expected volumes and latencies; exceptions counted and few',
               'Exception rates climbing (the soft perimeter forming); verification latencies spiking under load',
               'Exception rate is the zero-trust health metric: every exception is a small legacy perimeter returning'),
    interview='Where do zero-trust deployments actually leak, and what is the perimeter-era equivalent?',
)
TOPUP[('net', 'net-19')] = dict(
    baseline=B('Security-group rule hygiene', 'SGs scoped to ports and protocols per service; flow logs on sensitive subnets',
               '0.0.0.0/0 ingress outside the DMZ pattern; SG changes outside IaC review',
               'Security groups are cloud firewalls: same rulebase discipline, doubly change-controlled because API-mutable'),
    interview='Why do VPC flow logs not answer pod-to-pod questions, and which log does?',
)
TOPUP[('net', 'net-21')] = dict(
    baseline=B('Sensor throughput headroom', 'Sensors under 70% capacity; drops below 0.1%; rule updates on cadence',
               'Drop rates rising after new rules (cost regressions); saturation at peak hours (quiet blindness)',
               'A saturated sensor is a confident blind spot — capacity metrics are detection-reliability metrics'),
    interview='Walk a rule from hypothesis to deployment: the narrowing steps and the measured cost.',
)
TOPUP[('net', 'net-22')] = dict(
    baseline=B('Stack-census stability', 'The estate fingerprint distribution stable week over week; new stacks only with new software',
               'Fingerprint churn without software changes (tool rotation); single-use fingerprints (compiled-per-run malware)',
               'Census diffs are the signal: what changed in the stack inventory, joined to what changed in software'),
    interview='What does a JA3/JA4 fingerprint hash, and what can it NEVER tell you?',
)
TOPUP[('net', 'net-23')] = dict(
    baseline=B('Long-connection population', 'Expected long flows (backups, tunnels, DB sessions) dominating the over-one-hour set',
               'New long-connections from servers to external destinations; long flows on ports no service should hold',
               'Long-connection analytics catch what burst detection misses: the slow channel below rate thresholds'),
    interview='Which question belongs to RITA, which to Zeek logs, and which to the SIEM join?',
)
TOPUP[('net', 'net-28')] = dict(
    baseline=B('NDR alert triage health', 'Alerts first-touched within SOC SLAs; precision tracked per detection family',
               'NDR alerts aging past SLA (the ignored-appliance failure); precision assumptions never re-validated',
               'The NDR is a SOC queue like any other: SLAs and precision apply, or it becomes wallpaper'),
)
TOPUP[('net', 'net-20')] = dict(
    baseline=B('Reconstruction join quality', 'Wire-to-identity and wire-to-endpoint joins resolving within stated tolerances',
               'Joins producing contradictions — investigate vantage and clock discipline before believing either side',
               'Contradictory joins mean measurement error until proven otherwise: fix the reference frames first'),
    interview='Structure the network annex of a major case: the phases, per-line sourcing, and the boundaries block.',
)

# ---------------- CLOUD-401 ----------------
TOPUP[('cloud', 'cloud-01')] = dict(
    baseline=B('Control-plane API rhythms', 'IaC deployments at scheduled cadences; console usage by named humans in day shapes',
               'Console-heavy API activity from service accounts; human-paced calls at machine hours',
               'The actor-type/rhythm pairing: humans use consoles in day-shapes, services use APIs in schedule-shapes'),
    interview='Your case question touches three planes. Name the log that answers each — and what shared responsibility says you will never see.',
    keyPoint='Plane naming precedes querying: identity, control, data — each with its log and its never-seen boundary.',
)
TOPUP[('cloud', 'cloud-02')] = dict(
    baseline=B('Sign-in failure distributions', 'Failures scattered across users (typos, stale credentials); stable ratios',
               'Failures clustering by account (targeted) or by source (spray); failure-then-success from new contexts',
               'The grouping direction — by user versus by source — names the attack shape'),
    interview='Read me a failed sign-in: what do the errorCode, source ASN and client-app field each contribute?',
)
TOPUP[('cloud', 'cloud-09')] = dict(
    interview='A risk detection shows a successful, unremediated sign-in. Walk your response and why the outcome field changes urgency.',
)
TOPUP[('cloud', 'cloud-10')] = dict(
    baseline=B('XDR correlation spot-checks', 'Sampled incidents verifying against raw signals; entity-links matching asset reality',
               'Correlations arriving pre-accepted (no verification habit); shared-machine links treated as session truth',
               'Verification is minutes per incident — the shared-machine seam (recent-users is not session-user) is the classic'),
    interview='What are the two classic XDR correlation seams, and what does a three-minute verification catch?',
    keyPoint='Correlation timelines inherit ingestion order: join on source timestamps, not arrival order.',
)
TOPUP[('cloud', 'cloud-03')] = dict(
    baseline=B('Consent scope requests', 'Apps requesting minimal scopes matching documented purpose; publishers verified',
               'Scope-stacking (Mail.Read plus offline_access plus profile) from unverified publishers; consents at odd hours',
               'Judge the ASK, not the app name — mail scopes with persistence tokens is the BEC-shaped grant'),
    interview='Why does password rotation fail against an OAuth grant, and what remediation actually works?',
)
TOPUP[('cloud', 'cloud-04')] = dict(
    baseline=B('MFA method registrations', 'Registrations following documented device-enrollment flows; methods stable per user',
               'New-method registrations hours after suspicious sign-ins; method switching mid-session',
               'Registration is the persistence move — the attacker adds THEIR factor; the change event is the anchor'),
    interview='Name the four context divergences of an AiTM session and the benign twin of each.',
)
TOPUP[('cloud', 'cloud-05')] = dict(
    baseline=B('Mailbox rule populations', 'Rules matching client behavior (flagging, folders); delegate structures matching the assistant model',
               'API-created rules with concealment actions; forwarding to undocumented external domains',
               'Rule conditions and actions carry intent — read the rule shape, not just the creation event'),
    interview='What do BINDER-type MailItemsAccessed records prove, and how do you state that boundary in a finding?',
)
TOPUP[('cloud', 'cloud-06')] = dict(
    baseline=B('API error-code distributions', 'Errors dominated by throttling and permission shapes from automation',
               'AccessDenied sweeps (permission enumeration); error patterns mapping IAM privilege boundaries',
               'Error codes are reconnaissance speech: what was denied maps what the actor is probing for'),
    interview='Decode userIdentity: why is SessionName worth checking on every AssumedRole record?',
)
TOPUP[('cloud', 'cloud-11')] = dict(
    baseline=B('Role-assignment cadence', 'Assignments through PIM with justifications; scopes narrow (resource-group level)',
               'Direct permanent assignments; scope creep to subscription or management group; principals assigning to themselves',
               'Self-assignment is near-zero-legitimate — the three-event escalation chain starts there'),
    interview='Walk the three-event RBAC escalation anatomy and the self-assignment signature.',
)
TOPUP[('cloud', 'cloud-12')] = dict(
    baseline=B('Recommendation backlog age', 'Posture findings cycling through remediation; internet-facing items first',
               'Internet-facing recommendations aging past 30 days (the exposure window); closures without evidence',
               'Backlog age times exposure is the risk math — incident reports will cite this window'),
    interview='How does posture history change an exploitation report, and what flywheel does the join create?',
    keyPoint='Incidents prioritize posture backlogs; posture contextualizes incidents — the flywheel runs both ways.',
)
TOPUP[('cloud', 'cloud-13')] = dict(
    baseline=B('Data-event volumes per principal', 'Read and write volumes matching each principal role; the backup service dominating its buckets',
               'Principals reading beyond role scope; enumerated-then-read sweeps (ListObjects then GetObject bursts)',
               'Volume-by-principal baselines turn data events into detection: role-fit is the question, count is the signal'),
    interview='Why did the quiet-read case produce zero anomaly findings, and what detection catches it?',
)
TOPUP[('cloud', 'cloud-14')] = dict(
    baseline=B('Cross-account assumption graph', 'AssumedRole chains matching the account topology; session names following convention',
               'Assumptions through org-roles from unexpected accounts; wildcard-principal trusts on privileged roles',
               'The trust-policy audit is the door audit: who can assume what, conditioned by externalId or not at all'),
    interview='Explain the confused deputy and the exact trust-policy fix. What does externalId prove?',
)
TOPUP[('cloud', 'cloud-15')] = dict(
    baseline=B('Exec session sources', 'Exec into pods from CI pipelines and documented operators; debugging ticketed',
               'Exec from non-CI identities; exec chains following token theft; anonymous API access beyond health endpoints',
               'Exec is privileged-by-exception: the source context — who, from where, why — is the entire triage'),
    interview='Walk the 104-second Kubernetes escalation chain and the detection anchored on each event.',
)
TOPUP[('cloud', 'cloud-16')] = dict(
    baseline=B('Image provenance conformance', 'Running images matching signed digests from sanctioned registries; base updates tracked',
               'Mutable-tag references in production specs; images with no matching build records',
               'Digest pinning plus admission enforcement makes provenance structural rather than aspirational'),
    interview='Trace a poisoned-base incident upstream. Why did the enforced clusters stay immune?',
)
TOPUP[('cloud', 'cloud-17')] = dict(
    baseline=B('Pipeline trigger patterns', 'Workflows on merged-PR and tag triggers; runner lifecycles ephemeral',
               'Fork-triggered workflows accessing repo secrets; long-lived runners; pipeline egress to unexpected endpoints',
               'The untrusted-input rule as a monitoring surface: fork contexts with secret access are the class signature'),
    interview='Explain pull_request_target injection and the file-SHA detection that catches it noise-free.',
)
TOPUP[('cloud', 'cloud-18')] = dict(
    baseline=B('Secret age distribution', 'Rotation ages within policy; managed stores serving runtime use',
               'Secrets aging past policy with no rotation path; credentials in logs and repos despite scanning',
               'Age is the risk metric — rotation debt compounds silently until a leak calls it in'),
    interview='Why is deletion not remediation for a leaked secret, and what is the debt model metric?',
)
TOPUP[('cloud', 'cloud-07')] = dict(
    baseline=B('Storage access patterns', 'Access from known principals at expected rates; logging on sensitive stores',
               'Anonymous-principal reads; sequential enumeration sweeps; access spikes inside exposure windows',
               'Exposure is not breach — access records answer the question when logging exists; enable before you need it'),
    interview='How do you prove breach-or-not for an exposed bucket? Name the access-pattern taxonomy.',
)
TOPUP[('cloud', 'cloud-08')] = dict(
    baseline=B('Sync infrastructure activity', 'Sync accounts authenticating only from sync servers; writeback scope matching design',
               'Sync-account logins off the dedicated servers; federation trust changes outside change control',
               'The sync account is tier-0 — its activity anywhere else is a crown-jewel event'),
)

# ---------------- DET-401 ----------------
DET_ROWS = {
  'det-01': ('State hygiene across rules', 'Every rule registry state current; validation dates inside the 90-day window',
             'States stale after team churn; validations predating telemetry changes; temporary states permanent',
             'The state IS governance: unowned content is the graveyard inventory'),
  'det-02': ('Field-population reality', 'Documented fields verified populated in weekly samples; levels audited per source',
             'Fields documented but empty; detections querying verbose-only events on standard-level hosts',
             'Verify against events, not docs — the empty claimed-field is the inventory silent lie'),
  'det-09': ('Rule readability review', 'Staged logic a reviewer follows in one read; thresholds citing provenance',
             'Nested-subquery cleverness; magic values with no distribution behind them',
             'The reviewer test: logic AND threshold origins understandable in one pass'),
  'det-10': ('Sensor-source enablement', 'Required providers and probes enabled per the map; source-layer choice recorded per rule',
             'Detections assuming unenabled providers; rules silent about their source layer',
             'The config is the menu — providers are ordered explicitly or the class is invisible'),
  'det-03': ('Converter health', 'CI regenerates all backends on merge; field-mapping tables versioned and current',
             'Hand-edited backends drifting from source; conversion failures ignored as noise',
             'One source, N artifacts, zero forks — CI enforcement is the portability contract'),
  'det-04': ('Reconciliation cleanliness', 'Weekly repo-versus-SIEM comparison clean; production writes pipeline-only',
             'Drift between registry and SIEM; urgent direct-to-production changes accumulating',
             'Structural enforcement beats policy: RBAC the write path, reconcile weekly'),
  'det-11': ('Script state budgets', 'Zeek tables aging deliberately; notices consumed by policy; signatures protocol-anchored',
             'State-growing scripts (the slow leak); notice spam without consumers; raw-content matches',
             'Streaming costs differ from batch — every table ages or it leaks'),
  'det-12': ('Pattern-parameter reuse', 'Same concept, same parameters across rules; sensitivity notes on every card',
             'Parameters reinvented per rule with unexplained variance; blind spots undocumented',
             'Shared vocabulary: the library parameters are the team calibration'),
  'det-13': ('Mapping freshness', 'Field-population verification running weekly on core fields; mappings versioned',
             'Mappings rotting after source changes; rules querying normalized fields that no longer populate',
             'A mapping is a living interface — or the inventory-lie problem, schema-shaped'),
  'det-14': ('Ledger discipline', 'Per-rule costs recorded at authoring; quarterly capacity trades made with numbers',
             'Cost invisible until renewal; optimizations that delete precision to win speed',
             'The ledger prices coverage ambitions — decisions carry the tag'),
  'det-05': ('Scan-target fit', 'Rules scanned where their target class lives; cadence matched to value',
             'Family rules sweeping the whole estate hourly (cost blindness); memory rules on disk-only corpora',
             'Where and how often a rule runs is rule design, recorded in meta'),
  'det-06': ('Validation currency', 'All three test layers current; validation dates inside the expiry window',
             'Fixtures never refreshed as benign evolves; coverage claimed on unvalidated rules',
             'Coverage expires without re-validation — the metric that makes expiry visible'),
  'det-07': ('Exclusion list hygiene', 'Every exclusion narrow, justified and priced; quarterly reclamation happening',
             'Broad exclusions aging past their cause; the list growing without audit',
             'Exclusions are inverse rules: same lifecycle, or the blind-spot inventory grows'),
  'det-08': ('Buildability gate function', 'TTPs paired with telemetry before authoring; unbuildable outcomes recorded',
             'Authoring attempts on telemetry-less observables; the same dead ends re-attempted quarterly',
             'The honest gate: not-buildable-here is a recorded result, not a failure'),
  'det-15': ('Tag-claim accuracy', 'ATT&CK tags verified at authoring and on version changes; sub-techniques earned',
             'Tag decoration for searchability; mappings haunting after technique retirement',
             'Tags are evidence claims — coverage analytics believe them downstream'),
  'det-16': ('Registry-SIEM truth', 'Weekly reconciliation clean; lifecycle states driving the review queue',
             'Shadow rules in the SIEM; retired entries cluttering active views',
             'If it is not registered, it is an accident — and reconciliation finds accidents'),
}
DET_INTERVIEW = {
  'det-01': 'What evidence does each lifecycle transition require, and why does provenance drive retirement?',
  'det-02': 'How do you verify a coverage inventory, and which two silent failures did the example catch?',
  'det-09': 'Why does the cost ledger record no-action-needed decisions?',
  'det-10': 'Which ETW provider powers image-load detections, and why do most estates lack it?',
  'det-03': 'Where do field mappings live, and what changes when a backend schema evolves?',
  'det-04': 'How is drift prevented structurally rather than by policy?',
  'det-11': 'Why does one network threat need both a signature and a script? What does each see?',
  'det-12': 'Choose patterns for beaconing, upload-heavy hosts and consent spreads — card and parameters each.',
  'det-13': 'What are the two schema taxes, and what does the core-field middle buy?',
  'det-14': 'Why is window-shrinking the wrong fix for rarity rules, and what is the right one?',
  'det-05': 'What do the three validation corpora each prove, and what is the packed-sample limit?',
  'det-06': 'Which test layer measures non-coverage, and what does it hand off?',
  'det-07': 'What does an exclusion spend, and what does the quarterly audit reclaim?',
  'det-08': 'What does the feedback loop tell the intelligence team, and why does the loop matter?',
  'det-15': 'Why does declining a sub-technique tag with a reason prevent a class of error?',
  'det-16': 'Why is retirement rate a health metric while rule-count is not?',
}
for lid, (ctx, n, s, note) in DET_ROWS.items():
    TOPUP[('det', lid)] = dict(baseline=B(ctx, n, s, note), interview=DET_INTERVIEW[lid])

# ---------------- CTI-401 ----------------
CTI_ROWS = {
  'cti-01': ('Requirement-answer tracking', 'Every PIR answer state current (answered, partial, open); decommissioning follows decision-death',
             'PIRs aging unanswered with no collection gap named; requirements outliving their decisions',
             'The requirement lifecycle IS the discipline — dead questions get killed, not carried'),
  'cti-02': ('Source contribution accounting', 'Quarterly scoring shows each source feeding answers; own telemetry formalized as EEIs',
             'Sources surviving on volume; the estate own telemetry never counted as collection',
             'The portfolio budget is attention: volume spends it, answers earn it'),
  'cti-03': ('Competing-hypothesis hygiene', 'Matrices stated before evidence review; survivors carrying confidence and named gaps',
             'Single-narrative analysis; confidence assigned by enthusiasm; disconfirmation skipped',
             'ACH core: kill your favorite first — the survivor earned it against alternatives'),
  'cti-04': ('Profile attribute provenance', 'Every attribute evidence-linked; external claims marked unverified; profiles dated',
             'Folklore attributes inherited from vendor copy; profiles without last-reviewed dates',
             'The profile is an index into evidence — or it is mythology with formatting'),
  'cti-05': ('Attribution demand triage', 'Naming requests decision-tested first; profiles serving as the default answer',
             'Attribution pursued for narrative; certainty theater under executive pressure',
             'The decision test: if no action changes with the name, the profile IS the answer'),
  'cti-06': ('Graph hygiene', 'Objects semantically typed; relationships using the grammar correctly; sightings recorded',
             'Indicator dumping grounds; indicates where uses belongs; expired objects never deprecated',
             'STIX is a graph grammar — sloppy graphs query falsely and share worse'),
  'cti-09': ('Config-flow structure', 'Extracted configs entering the platform as structured objects; disagreement queues triaged',
             'Configs living in analysis notes; builder-market context ignored in family assessment',
             'The config IS the operational fingerprint — structured, not narrated'),
  'cti-10': ('Generation-model currency', 'Rotation cadence and pattern stability tracked per cluster; forecasts carrying confidence',
             'Blocklists as the only infrastructure product; indicators expiring randomly rather than on-model',
             'Generations model the tempo: shelf-life forecasts and transition early-warnings'),
  'cti-11': ('Ecosystem-role coverage', 'Intelligence sources mapped to all four roles (brokers, affiliates, platforms, launderers)',
             'Ransomware discussed as monolithic actors; the access market unmonitored',
             'The division of labor is the model — each role has different intelligence and different defense'),
  'cti-12': ('Own-domain exposure watch', 'The stealer-log monitoring loop running on cadence; hits workflowed pre-incident',
             'Corporate credentials surfacing in logs discovered only at incident time',
             'A log containing your domain is your next incident, pre-announced'),
  'cti-13': ('Context-layer separation', 'Technical findings standing alone; state-context labeled, sourced, alternatives kept',
             'Geopolitics substituting for evidence; sophistication-as-attribution reasoning',
             'The separation test: a layer-1-only reader still holds a complete product'),
  'cti-14': ('Collection-record completeness', 'Every operation logged (platform, events, captures, boundary checks); negatives recorded',
             'Screenshots without provenance; findings irreproducible after sources change',
             'OSINT rots — captures-with-hash preserve what defenses will need later'),
  'cti-15': ('Claim-grade discipline', 'Underground claims graded through the ladder; grades traveling with claims',
             'Forum chatter repeated as findings; exclusivity theater skipping verification',
             'The grade is welded to the claim — the anti-folklore mechanism'),
  'cti-07': ('Recommendation actionability', 'Product recommendations naming hunts, detections, decisions; trails measured',
             'Actionable as adjective without named actions; products consumed as reading',
             'Actionable means NAMED action: which hunt, which rule, which decision'),
  'cti-08': ('Product shelf-life honesty', 'Every product dated with its expiry; cadenced and event-driven lines both running',
             'Undated landscapes quoted as current; cadence theater nobody reads',
             'Intelligence ages — the product that does not state its shelf-life gets quoted stale'),
  'cti-16': ('Reciprocity balance', 'Contributions tracking received intelligence; net-contributor position maintained',
             'Take-only participation; sharing obligations discharged ad hoc',
             'Communities quietly starve take-only members — the ledger makes the balance visible'),
}
CTI_INTERVIEW = {
  'cti-01': 'What makes a question a PIR rather than curiosity? Give the test and a decommissioning example.',
  'cti-02': 'Why is your own telemetry the best source you own, and how is it formalized as collection?',
  'cti-03': 'Define your confidence lexicon: what evidence structure earns each level?',
  'cti-04': 'What are the three is-not discipline lines for actor profiles?',
  'cti-05': 'Which evidence class is weakest alone for attribution, and why?',
  'cti-06': 'Why does STIX separate intrusion-set from threat-actor, and which do you create?',
  'cti-09': 'What is component lineage in the graph, and what confusion does it prevent?',
  'cti-10': 'What two numbers does generation tracking yield, and how do detections use them?',
  'cti-11': 'How does access-broker pricing drive defensive priorities?',
  'cti-12': 'Why is a stealer log with your domain a pre-incident, and what does the loop do first?',
  'cti-13': 'What does the separation test guarantee for the reader?',
  'cti-14': 'What belongs in an OSINT collection record, and why capture negative results?',
  'cti-15': 'Where do most fabricated underground claims die in the verification ladder?',
  'cti-07': 'Why record a product that only confirmed an existing posture as valuable?',
  'cti-08': 'Render one event for three audiences: what stays constant, what changes?',
  'cti-16': 'What is the reciprocity ledger, and what does net-contributor status buy?',
}
for lid, (ctx, n, s, note) in CTI_ROWS.items():
    TOPUP[('cti', lid)] = dict(baseline=B(ctx, n, s, note), interview=CTI_INTERVIEW[lid])
TOPUP[('cti', 'cti-03')]['keyPoint'] = 'Estimative language is a defined contract: each confidence level names its evidence structure and its gaps.'

# cross-course prereqs -> text pointers
PREREQ_FIXES = {
    ('det', 'det-11'): ("'net-21'", "'NET-401 · IDS rule craft (net-21)'"),
    ('cti', 'cti-07'): ("'det-08'", "'DET-401 · intel-to-content (det-08)'"),
}

def lesson_bounds(src: str, lid: str):
    start = src.index(f"'{lid}': {{")
    nxt = re.search(r"\n  '[a-z]+-\d+': \{", src[start + 10:])
    end = (start + 10 + nxt.start()) if nxt else len(src)
    return start, end

def insert_in_block(src: str, start: int, end: int, array_key: str, insertion: str, close_indent: str):
    """Find `array_key: [` within bounds, append insertion before its closing `],`."""
    m = re.search(rf"( {array_key}: \[\n)", src[start:end])
    if not m:
        raise RuntimeError(f'{array_key} not found in bounds')
    a = start + m.end()
    # find the closing line at this indent: `    ],` for arrays at 4-space indent
    cm = re.compile(rf"^{close_indent}\\],", re.M).search(src, a)
    if not cm or cm.start() > end:
        raise RuntimeError(f'closing bracket for {array_key} not found in bounds')
    return src[:cm.start()] + insertion + '\n' + src[cm.start():]

def main():
    by_file: dict = {}
    for (fname, lid), adds in TOPUP.items():
        by_file.setdefault(fname, []).append((lid, adds))

    for fname, items in by_file.items():
        path = BASE.format(fname)
        src = open(path, encoding='utf-8').read()
        # apply prereq fixes first
        for (f2, lid2), (old, new) in PREREQ_FIXES.items():
            if f2 != fname:
                continue
            s, e = lesson_bounds(src, lid2)
            seg = src[s:e]
            if old in seg:
                src = src[:s] + seg.replace(old, new, 1) + src[e:]
        for lid, adds in sorted(items, key=lambda x: -x[0].__len__()):
            s, e = lesson_bounds(src, lid)
            seg = src[s:e]
            if 'baseline' in adds:
                # baseline rows are inside `baseline: [` at 4-space indent within the lesson
                m = re.search(r"(    baseline: \[\n)", seg)
                if not m:
                    raise RuntimeError(f'{fname}/{lid}: baseline array not found')
                a = s + m.end()
                cm = re.compile(r"^    \],", re.M).search(src, a)
                seg2 = src[a:cm.start()]
                # insertion point: before the last row's trailing? simplest: before `    ],`
                src = src[:cm.start()] + adds['baseline'] + '\n' + src[cm.start():]
            if 'interview' in adds:
                m = re.search(r"(    interview: \[\n)", seg)
                # recompute bounds after prior edits
                s, e = lesson_bounds(src, lid)
                seg = src[s:e]
                m = re.search(r"(    interview: \[\n)", seg)
                if not m:
                    raise RuntimeError(f'{fname}/{lid}: interview array not found')
                a = s + m.end()
                cm = re.compile(r"^    \],", re.M).search(src, a)
                q = adds['interview'].replace("'", "\\'")
                src = src[:cm.start()] + f"      '{q}',\n" + src[cm.start():]
            if 'keyPoint' in adds:
                s, e = lesson_bounds(src, lid)
                seg = src[s:e]
                m = re.search(r"(      keyPoints: \[\n)", seg)
                if not m:
                    raise RuntimeError(f'{fname}/{lid}: keyPoints array not found')
                a = s + m.end()
                cm = re.compile(r"^      \],", re.M).search(src, a)
                k = adds['keyPoint'].replace("'", "\\'")
                src = src[:cm.start()] + f"        '{k}',\n" + src[cm.start():]
        open(path, 'w', encoding='utf-8').write(src)
        print(f'{fname}: topped up {len(items)} lessons')

if __name__ == '__main__':
    main()
