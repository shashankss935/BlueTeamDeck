// ============================================================
// Academy Live Examples — CTI-401 (18 lessons · CTI Specialist)
// Simulated artifacts aligned to GCTI, Centri BTL1/BTL2, CCTIM & CySA+.
// Lazy-loaded only when a learner opens a CTI-401 lesson.
// ============================================================
import type { LiveExampleMap } from './types'

export const LIVE_EXAMPLES: LiveExampleMap = {
  'cti-01': {
    title: 'Writing a decision-linked PIR (not vague news)',
    format: 'json',
    source: 'PIR Intake Sheet · Q1-2027 (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "bad_pir":  "Tell us everything about ransomware gangs.",
  "good_pir": "Are infostealer-stolen M365 session cookies for @meridianfreight.example appearing in criminal markets within 48h, so IAM can revoke tokens proactively?",
  "decision_owner": "SOC Lead / IAM Manager",
  "feedback_loop":  "Monthly hit-to-revoke count"
}`,
    spots: [
      { field: 'specific + time-bounded', value: 'within 48h', tone: 'normal', why: 'Good PIRs name exact stack (M365), asset (@meridianfreight.example), and decision window.' },
      { field: 'decision_owner', value: 'IAM Manager', tone: 'pivot', why: 'Every intel requirement must tie to one named human who acts differently on the answer.' },
      { field: 'bad_pir too broad', value: 'everything about ransomware', tone: 'signal', why: 'Vague PIRs cause the collector’s fallacy — endless unread PDFs with zero action.' },
      { field: 'feedback_loop', value: 'hit-to-revoke', tone: 'context', why: 'Closes the intelligence cycle by measuring whether collection prevented real impact.' },
    ],
    steps: [
      'Interview consumers first: what decision changes if this question is Yes vs No?',
      'Scope PIR to your exact tech stack, region, sector, and SLA window.',
      'Reject "tell me everything" wish lists.',
      'Track concrete actions driven by each answered PIR.',
    ],
    baseline: 'Lean CTI teams answer 5–8 decision-linked PIRs deeply instead of summarizing 100 news headlines.',
    pivotQuery: { dialect: 'Audit', label: 'Measure closed-loop CTI action rate', query: 'jq "[.[] | select(.pir_id != null and .defender_action != null)] | length" cti_products.json' },
    trap: { myth: 'Publishing a 20-page weekly cybersecurity news roundup counts as CTI.', reality: 'News without tailored relevance and a concrete decision owner is just entertainment.' },
    takeaway: 'Every great PIR names: Stack · Threat · Time window · Decision owner · Feedback metric.',
    tryView: { view: 'intel', label: 'Review PIRs in Intel' },
  },
  'cti-02': {
    title: 'Grading source reliability & info credibility (Admiralty A1–F6)',
    format: 'table',
    source: 'Source Triage Ledger (SIMULATED)',
    tier: 'Specialist',
    artifact: `SOURCE                         GRADE  MEANING                           ACTION
Internal EDR / Zeek telemetry  A1     Completely reliable + confirmed   Act immediately
Trusted ISAC peer alert        B2     Usually reliable + probably true  Validate & hunt
Anonymous forum leak claim     E4     Unreliable + doubtful             Corroborate first!`,
    spots: [
      { field: 'E4 forum claim', value: 'E4', tone: 'signal', why: 'Unverified paste/forum claim may be recycled old data, hoax, or extortion marketing!' },
      { field: 'A1 internal telemetry', value: 'A1', tone: 'normal', why: 'Your own verified sensors provide highest-trust primary evidence.' },
      { field: 'B2 ISAC peer', value: 'B2', tone: 'pivot', why: 'Strong lead to turn into an internal hypothesis hunt right away.' },
      { field: 'Letters vs Numbers', value: 'Usually reliable + probably true', tone: 'context', why: 'Letters (A–F) grade the *source*; Numbers (1–6) grade *this specific claim*.' },
    ],
    steps: [
      'Grade Source Reliability (A–F) independently from Claim Credibility (1–6).',
      'Treat single anonymous E4/F6 claims as uncorroborated — never send executive panic emails!',
      'Cross-check every external claim against your own internal telemetry.',
      'Expire raw indicator feeds automatically on valid_until.',
    ],
    baseline: 'Even an A-rated vendor can publish an unconfirmed rumor (A4) — grade both axes independently.',
    pivotQuery: { dialect: 'SPL', label: 'Sweep B2 peer IOCs inside internal logs', query: 'index=dns earliest=-30d query IN ("peer-ioc-1.example","peer-ioc-2.example") | stats count by src_ip, query' },
    trap: { myth: 'A high-reputation news site or vendor makes every single claim inside it 100% confirmed.', reality: 'A reliable source repeating a forum rumor is still a doubtful claim until independently corroborated.' },
    takeaway: 'Grade source (A–F) and claim (1–6) separately — corroborate E4/F6 before escalating.',
    tryView: { view: 'intel', label: 'Grade Sources in Intel' },
  },
  'cti-03': {
    title: 'Using ACH & three-bucket estimative language',
    format: 'table',
    source: 'ACH Matrix · INC-4410 (SIMULATED)',
    tier: 'Specialist',
    artifact: `EVIDENCE                          H1: External AiTM   H2: Misconfigured SSO   H3: Insider
Replayed SessionId across 2 ASNs  Consistent          INCONSISTENT!           Consistent
Unseen external residential IP    Consistent          INCONSISTENT!           Neutral
No local VPN / corporate laptop   Consistent          Neutral                 INCONSISTENT!`,
    spots: [
      { field: 'INCONSISTENT disproof', value: 'INCONSISTENT!', tone: 'signal', why: 'In ACH, evidence that *disproves* rival hypotheses matters far more than confirming piles!' },
      { field: 'H2 eliminated', value: 'Misconfigured SSO', tone: 'normal', why: 'Two strong inconsistencies knock down the benign misconfiguration theory.' },
      { field: 'H1 vs H3 still open', value: 'Consistent', tone: 'pivot', why: 'Seek diagnostic evidence separating External AiTM from Insider (email phish lure / MFA push!).' },
      { field: 'Three-bucket prose', value: 'H1: External AiTM', tone: 'context', why: 'Report separately: Observed facts · Assessed judgment (+confidence) · Unknowns.' },
    ],
    steps: [
      'List all plausible competing hypotheses (including benign IT mistake!).',
      'Score each evidence item as Consistent / Neutral / Inconsistent.',
      'Hunt specifically for the diagnostic fact that breaks ties between survivors.',
      'Write Observed · Assessed (with confidence word) · Unknown separately.',
    ],
    baseline: 'Objective analysis fights confirmation bias by trying hardest to disprove your favorite theory.',
    pivotQuery: { dialect: 'KQL', label: 'Find diagnostic email lure separating H1 vs H3', query: 'EmailEvents | where RecipientEmailAddress == "a.patel@meridianfreight.example" and Timestamp > ago(48h) | project Timestamp, SenderFromAddress, Subject, DeliveryAction' },
    trap: { myth: 'Collecting 10 pieces of consistent evidence proves your hypothesis.', reality: 'If 9 of those fit every rival explanation equally, only the *inconsistent* evidence narrows truth.' },
    takeaway: 'Weight disproof above confirmation — separate Observed, Assessed (+confidence), and Unknown.',
    tryView: { view: 'intel', label: 'Practice ACH Analysis' },
  },
  'cti-04': {
    title: 'Maintaining an immutable internal actor cluster dossier',
    format: 'json',
    source: 'Actor Dossier · UNC-4410 (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "internal_id": "UNC-4410",
  "vendor_aliases": ["VelvetCrane (VendorA)", "StormMoth (VendorB)"],
  "behavioral_envelope": ["ClickFix mshta", "Lumma-class stealer", "Entra device-code"],
  "last_split_merge": "2026-11: split off affiliate subgroup UNC-4410-B",
  "operational_link": "DET0509 · CA Block DeviceCode · Hunt H-2027-14"
}`,
    spots: [
      { field: 'immutable internal_id', value: 'UNC-4410', tone: 'normal', why: 'Prevents re-writing history every time vendors rename or merge groups.' },
      { field: 'vendor_aliases mapped', value: 'StormMoth', tone: 'context', why: 'Translates conflicting threat reports cleanly for analysts and executives.' },
      { field: 'affiliate subgroup split', value: 'UNC-4410-B', tone: 'signal', why: 'Clusters are NOT always single actors — ransomware affiliates share tooling freely!' },
      { field: 'operational_link', value: 'CA Block DeviceCode', tone: 'pivot', why: 'A good profile links directly to active defenses, never sits static.' },
    ],
    steps: [
      'Assign one stable internal ID; store vendor names strictly as aliases.',
      'Capture the durable behavioral envelope (TTPs, rare certs, target sectors).',
      'Version every cluster merge or split with explicit technical rationale.',
      'Link every dossier directly to active hunts and detection strategies.',
    ],
    baseline: 'Profiles stay living documents tied to detections and current observed tradecraft.',
    pivotQuery: { dialect: 'Audit', label: 'Look up vendor alias inside local cluster map', query: 'jq ".[] | select(.vendor_aliases[] | contains(\\"StormMoth\\"))" clusters.json' },
    trap: { myth: 'Every intrusion using the same stealer belongs to one single hacker group.', reality: 'Commodity Malware-as-a-Service lets dozens of unrelated operators share identical builders.' },
    takeaway: 'Clusters are evidence groupings, not actors — track aliases and tie profiles straight to defenses.',
    tryView: { view: 'intel', label: 'Open Actor Profiles' },
  },
  'cti-05': {
    title: 'Calibrating attribution claims & spotting false flags',
    format: 'json',
    source: 'Attribution Discipline Review (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "observed_tells": ["Cyrillic debug string inside PDB path", "Compile time 09:00 UTC+3"],
  "forgery_resistance": "LOW — both trivial to spoof or inherit from leaked source!",
  "assessed_attribution": "UNATTRIBUTED (insufficient high-cost evidence for nation-state claim)",
  "defender_action": "Same regardless of flag: revoke tokens, block infra, patch KEV!"
}`,
    spots: [
      { field: 'LOW forgery resistance', value: 'LOW', tone: 'signal', why: 'Language strings, timezone compile timestamps, and copied tools are cheap false-flag lures!' },
      { field: 'UNATTRIBUTED honest call', value: 'UNATTRIBUTED', tone: 'normal', why: 'Withholding unproven blame protects legal, exec, and geopolitical credibility.' },
      { field: 'Same defender action', value: 'Same regardless of flag', tone: 'pivot', why: 'Most enterprise defenders need *capability/TTP defense*, rarely geopolitical blame.' },
      { field: 'Cyrillic string', value: 'Cyrillic debug string', tone: 'context', why: 'Single weak artifact — never jump straight to country naming!' },
    ],
    steps: [
      'Ask FIRST: do we even need attribution to defend ourselves effectively?',
      'Rank evidence by forgery cost (long-term rare infra/opsec mistakes > PDB strings/timestamps).',
      'Always evaluate deliberate false-flag hypotheses.',
      'Separate Observed artifacts from Assessed confidence explicitly.',
    ],
    baseline: 'SOC teams prioritize intrusion stopping and TTP defense over premature flag-waving.',
    pivotQuery: { dialect: 'Audit', label: 'Check confidence calibration checklist', query: 'echo "1) Forgery cost? 2) False-flag test? 3) Two independent sources? 4) Needed for action?"' },
    trap: { myth: 'A foreign keyboard layout or compile timestamp proves which country attacked you.', reality: 'Attackers routinely spoof timestamps and plant foreign-language strings as cheap misdirection.' },
    takeaway: 'PDB strings and timestamps are trivially forged — never over-attribute when defense stays identical.',
    tryView: { view: 'intel', label: 'Review Attribution Briefs' },
  },
  'cti-06': {
    title: 'Operationalizing a STIX 2.1 bundle safely (with valid_until)',
    format: 'stix',
    source: 'STIX 2.1 / TAXII 2.1 Export (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "type": "bundle",
  "objects": [
    { "type": "indicator", "pattern": "[domain-name:value = 'sync-c2.example']",
      "valid_until": "2027-02-12T00:00:00Z", "confidence": 80,
      "object_marking_refs": ["marking-definition--tlp-amber-strict"] },
    { "type": "relationship", "relationship_type": "indicates", "source_ref": "indicator--1", "target_ref": "campaign--9" }
  ]
}`,
    spots: [
      { field: 'valid_until expiry', value: '2027-02-12T00:00:00Z', tone: 'normal', why: 'Stops stale cloud/CDN indicators from blocking legitimate business sites months later!' },
      { field: 'tlp-amber-strict', value: 'tlp-amber-strict', tone: 'signal', why: 'TLP 2.0 AMBER+STRICT limits sharing strictly to own organization (zero external clients).' },
      { field: 'relationship edge', value: 'indicates', tone: 'context', why: 'Turns dead IOC lists into queryable STIX graphs (OpenCTI/MISP) linked to campaigns.' },
      { field: 'confidence: 80', value: '"confidence": 80', tone: 'pivot', why: 'Feeds auto-block vs alert-only routing policies cleanly.' },
    ],
    steps: [
      'Include `valid_until`, `confidence`, and TLP 2.0 marking on every exported STIX indicator.',
      'Link indicators via `relationship` objects to `attack-pattern`, `malware`, or `campaign`.',
      'Watch out for CDN/shared SaaS indicators before automating blocking!',
      'Transport cleanly via TAXII 2.1 into MISP/OpenCTI/SIEM threat-intel tables.',
    ],
    baseline: 'Bare IPs without expiry, context, or TLP labels poison threat-intel pipelines.',
    pivotQuery: { dialect: 'Audit', label: 'Validate STIX indicators include expiry & TLP', query: 'jq ".objects[] | select(.type==\\"indicator\\") | {pattern, valid_until, confidence}" bundle.json' },
    trap: { myth: 'TAXII is an intelligence format and STIX is the transport protocol.', reality: 'Reversed! STIX 2.1 is the JSON object/graph format; TAXII 2.1 is the HTTPS transport.' },
    takeaway: 'Ship STIX indicators with valid_until, confidence, TLP 2.0, and graph relationships — never bare IPs.',
    tryView: { view: 'intel', label: 'Inspect STIX/IOCs' },
  },
  'cti-09': {
    title: 'Clustering malware builds carefully (family vs operator)',
    format: 'table',
    source: 'Malware Intelligence Cluster (SIMULATED)',
    tier: 'Specialist',
    artifact: `SAMPLE   FAMILY        PACKER    C2_HOST             MUTEX               BUILDER_TAG
s01      Lumma-class   CustomA   alpha-sync.example  Global\\L_441       op_77
s02      Lumma-class   CustomB   beta-sync.example   Global\\L_441       op_77
s03      Lumma-class   CustomA   unrelated.example   Global\\X_999       op_12 (diff buyer!)`,
    spots: [
      { field: 's01 & s02 share op_77 + mutex', value: 'op_77', tone: 'signal', why: 'Consistent build tag + unique mutex links s01 and s02 to the same operator!' },
      { field: 's03 diff buyer op_12', value: 'op_12', tone: 'normal', why: 'Same family & packer yet DIFFERENT operator — MaaS buyers overlap on tooling.' },
      { field: 'beta-sync.example', value: 'beta-sync.example', tone: 'pivot', why: 'Feed linked C2 domain into passive DNS + org sweep immediately.' },
      { field: 'CustomA/B packer', value: 'CustomA', tone: 'context', why: 'Packer reuse reflects shared crypter vendor, not always shared operator.' },
    ],
    steps: [
      'Separate hierarchy clearly: Family/Toolkit → Crypter/Packer → Build/Tag → Operator/Campaign.',
      'Pivot on operator-level artifacts (unique mutexes, build tags, C2 configs) over shared packers.',
      'Author YARA clusters targeting invariant core code, not changing packers.',
      'Apply attribution brake before claiming two buyers are the same actor.',
    ],
    baseline: 'MaaS ecosystems rent identical builders/crypters to unrelated criminal crews.',
    pivotQuery: { dialect: 'CLI', label: 'Cluster samples with YARA ruleset', query: 'yara -r -m family_clusters.yar ./samples/' },
    trap: { myth: 'Two samples sharing the same packer or malware family came from the same actor.', reality: 'Shared crypters and rented stealer builders serve dozens of unrelated buyers.' },
    takeaway: 'Separate Family vs Packer vs Operator build tags before drawing campaign edges.',
    tryView: { view: 'intel', label: 'Compare Malware Clusters' },
  },
  'cti-10': {
    title: 'Evaluating aged vs newly registered C2 infrastructure',
    format: 'table',
    source: 'Infrastructure Risk Review (SIMULATED)',
    tier: 'Specialist',
    artifact: `DOMAIN                      DOMAIN_AGE  REG_CHANGE    TLS_CERT       ASSESSMENT
updates-cdn[.]example       4 days      Fresh         Let's Encrypt  High-risk staging
legacy-florist[.]example    11 years    WP hacked!    Shared CDN     Compromised legitimate site!`,
    spots: [
      { field: '11-year hacked WP site', value: 'WP hacked!', tone: 'signal', why: 'Aged domains bypass "newly registered domain" rules when attackers compromise innocent sites!' },
      { field: '4-day fresh domain', value: '4 days', tone: 'signal', why: 'Classic disposable phishing/C2 staging domain.' },
      { field: 'Shared CDN', value: 'Shared CDN', tone: 'context', why: 'Careful blocking whole shared CDN IPs — block exact FQDN/URL path instead.' },
      { field: 'updates-cdn[.]example', value: 'updates-cdn[.]example', tone: 'pivot', why: 'Check passive DNS history for sudden A-record/hosting ASN shifts.' },
    ],
    steps: [
      'Check domain age AND recent hosting/DNS/ASN ownership flips (compromised aged sites!).',
      'Distinguish dedicated attacker staging vs compromised innocent small businesses.',
      'Block narrow FQDNs/URIs (not innocent shared CDNs) and set valid_until expiry.',
      'Track hosting providers abusing bulletproof policies across campaigns.',
    ],
    baseline: 'Domain age alone helps triage yet never clears compromised aged WordPress/SaaS sites.',
    pivotQuery: { dialect: 'SPL', label: 'Find connections to domains < 30 days old', query: 'index=dns | lookup whois_age domain OUTPUT age_days | where age_days < 30 | stats count by src_ip, domain' },
    trap: { myth: 'A 10-year-old domain is always trustworthy.', reality: 'Attackers actively compromise aged SMB sites specifically to sail past domain-age allowlists.' },
    takeaway: 'Check sudden DNS/ASN/CMS flips alongside domain age — aged sites get hacked constantly.',
    tryView: { view: 'intel', label: 'Pivot Infrastructure' },
  },
  'cti-11': {
    title: 'Mapping RaaS affiliates, IABs & data-only extortion',
    format: 'json',
    source: 'Ransomware Ecosystem Brief (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "initial_access_broker": "Sold VPN cred access to corp perimeter (Day 0)",
  "affiliate":             "Deployed Lock-class encryptor OR data-theft-only extortion!",
  "leak_site_caveat":      "Counts reflect victim *disclosure/marketing*, NOT full global attacks!",
  "action":                "Watch IAB access sales + MFA gaps + pre-encryption egress"
}`,
    spots: [
      { field: 'data-theft-only extortion', value: 'data-theft-only', tone: 'signal', why: 'Zero file encryption! Traditional anti-ransomware canary files miss pure extortion thefts!' },
      { field: 'leak_site_caveat', value: 'disclosure/marketing', tone: 'context', why: 'Leak sites under-count paid silent victims and inflate recycled claims.' },
      { field: 'IAB VPN access', value: 'IAB', tone: 'pivot', why: 'Cutting MFA/cookie theft kills the initial-access broker supply chain.' },
      { field: 'affiliate model', value: 'affiliate', tone: 'normal', why: 'One affiliate switches ransomware brands rapidly — track TTPs, not just brand logos.' },
    ],
    steps: [
      'Model the RaaS franchise honestly: IAB → Affiliate → RaaS Developer.',
      'Defend pure data-theft extortion (egress/DLP/SaaS monitoring), not just encryptors.',
      'Quote leak-site statistics with explicit selection-bias caveats.',
      'Track affiliate TTP continuity across brand renames.',
    ],
    baseline: 'Stopping IABs at MFA/VPN/cookie layers prevents downstream ransomware entirely.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt mass cloud/SharePoint staging without encryption', query: 'CloudAppEvents | where ActionType == "FileDownloaded" and Timestamp > ago(24h) | summarize Files=count() by AccountDisplayName, IPAddress | where Files > 150' },
    trap: { myth: 'Ransomware leak-site charts measure true global ransomware attack counts.', reality: 'Silent victims who pay and fake/recycled extortion claims skew leak-site metrics heavily.' },
    takeaway: 'Track the IAB → Affiliate → Extortion supply chain and defend data-theft-only intrusions.',
    tryView: { view: 'intel', label: 'Open Ransomware Briefs' },
  },
  'cti-12': {
    title: 'Turning stealer-market intelligence into defensive action',
    format: 'json',
    source: 'Fraud Economy Intake · TLP:AMBER+STRICT (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "signal": "Fresh stealer log posted containing @meridianfreight.example session cookies + VPN URL",
  "legal_boundary": "Use authorized vendor monitoring — DO NOT buy/solicit stolen creds directly!",
  "immediate_action": ["Revoke Entra refresh tokens", "Isolate infected host", "Rotate VPN & SaaS creds"]
}`,
    spots: [
      { field: 'session cookies exposed', value: 'session cookies', tone: 'signal', why: 'Exposes live MFA-authenticated sessions — faster priority than stale 2019 password dumps!' },
      { field: 'DO NOT buy stolen creds', value: 'DO NOT buy', tone: 'normal', why: 'Strict legal/ethics boundary — rely on vetted monitoring services.' },
      { field: 'Revoke refresh tokens', value: 'Revoke Entra refresh tokens', tone: 'pivot', why: 'Turns dark-web warning into real intrusion prevention within hours.' },
      { field: 'Isolate infected host (TLP:AMBER+STRICT)', value: 'Isolate infected host', tone: 'context', why: 'Exposed employee records stay strictly internal (org only) while IR isolates the infostealer host.' },
    ],
    steps: [
      'Separate fresh stealer logs (contains active session cookies!) from old credential breaches.',
      'Respect legal boundaries — never purchase or engage criminal markets directly.',
      'Trigger immediate endpoint wipe check + Entra token revocation + password reset.',
      'Track remediation SLA inside CTI value metrics.',
    ],
    baseline: 'Fresh stealer-log alerts execute within 2 hours to beat 48h access-broker resale.',
    pivotQuery: { dialect: 'KQL', label: 'Check if exposed user had unfamiliar sign-ins', query: 'SigninLogs | where UserPrincipalName == "affected@meridianfreight.example" and TimeGenerated > ago(7d) | summarize count() by IPAddress, AutonomousSystemNumber, ResultType' },
    trap: { myth: 'Password reset alone handles a fresh infostealer log.', reality: 'Active session cookies and infected home/BYOD devices remain compromised until tokens are revoked & device cleaned.' },
    takeaway: 'Act on fresh stealer cookies in hours — never buy illicit data; track host cleanup + token revoke.',
    tryView: { view: 'intel', label: 'Review Fraud Economy' },
  },
  'cti-13': {
    title: 'Keeping geopolitical CTI products objective & apolitical',
    format: 'table',
    source: 'Strategic Warning Brief (SIMULATED)',
    tier: 'Specialist',
    artifact: `FACTOR            SOURCE                          DEFENDER IMPLICATION
Sanctions / DoJ   Public court indictment (A1)    Verified infra TTPs & aliases
Sector spillover  NotPetya-style worm lesson      Segment regional partner VPNs!
Political rumor   Unverified social post (E5)     Exclude from action decisions`,
    spots: [
      { field: 'Public indictment A1', value: 'Public court indictment', tone: 'normal', why: 'Free primary-source technical details (TTPs, tradecraft, timelines).' },
      { field: 'Sector spillover risk', value: 'Segment regional partner VPNs', tone: 'pivot', why: 'Even non-targets take collateral hits through shared accounting/IT vendors.' },
      { field: 'Political rumor E5', value: 'E5', tone: 'signal', why: 'Strip emotional/political speculation — focus strictly on risk to our org!' },
      { field: 'apolitical framing', value: 'Verified infra TTPs', tone: 'context', why: 'Boardroom credibility depends on neutral, evidence-grounded intelligence.' },
    ],
    steps: [
      'Translate geopolitical shifts strictly into concrete business/supply-chain risk.',
      'Mine public indictments and advisories for durable TTPs.',
      'Plan collateral-damage defenses (vendor VPN segmentation, offline backups).',
      'Keep executive language strictly apolitical and confidence-graded.',
    ],
    baseline: 'Strategic warning briefs inform resilience budgets and tabletop exercises objectively.',
    pivotQuery: { dialect: 'Audit', label: 'Review third-party regional partner connections', query: 'echo "Verify partner VPN VLAN ACLs, MFA enforcement, and emergency kill-switch contacts."' },
    trap: { myth: '"We are not a government target, so nation-state spillover cannot hit us."', reality: 'Supply-chain updates and wiper spillover hit commercial manufacturers, freight, and hospitals indiscriminately.' },
    takeaway: 'Stay apolitical, mine primary indictments, and prepare supply-chain spillover controls.',
    tryView: { view: 'intel', label: 'Read Strategic Intel' },
  },
  'cti-14': {
    title: 'Maintaining passive-first OSINT collection OPSEC',
    format: 'json',
    source: 'OSINT Architecture Checklist (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "approved_passive": ["Certificate Transparency logs", "Passive DNS", "Archived WHOIS"],
  "isolation":        "Dedicated research VM + non-attribution egress (zero corp cookies!)",
  "prohibited":       "Messaging threat actors, fake social engineering, visiting live victim URLs"
}`,
    spots: [
      { field: 'passive-first sources', value: 'Certificate Transparency', tone: 'normal', why: 'Discovers sibling phishing domains silently with zero direct contact.' },
      { field: 'Dedicated research VM', value: 'zero corp cookies!', tone: 'context', why: 'Prevents drive-by exploits or tracking pixels leaking corporate identity/IP.' },
      { field: 'prohibited active contact', value: 'Messaging threat actors', tone: 'signal', why: 'Crosses legal/policy/OPSEC boundaries and burns active investigations!' },
      { field: 'non-attribution egress', value: 'non-attribution egress', tone: 'pivot', why: 'Separate analyst research egress completely from production office IP space.' },
    ],
    steps: [
      'Exhaust passive cached records before touching any live suspicious host.',
      'Isolate browsing strictly inside disposable research VMs / remote browser isolation.',
      'Record source URL, archive hash, and UTC capture time for provenance.',
      'Never interact with or message threat actors without explicit legal/LE mandate.',
    ],
    baseline: 'Passive-first OPSEC keeps analysts safe, legal, and invisible.',
    pivotQuery: { dialect: 'Audit', label: 'Passive CT log subdomain discovery (example)', query: 'curl -s "https://crt.sh/?q=%25.meridianfreight.example&output=json" | jq -r ".[].name_value" | sort -u' },
    trap: { myth: 'Checking a phishing site from your work laptop VPN is normal CTI research.', reality: 'It exposes corporate egress, triggers unique-link alerts, and risks browser zero-day infection.' },
    takeaway: 'Passive first, isolated research VM always, zero direct actor engagement.',
    tryView: { view: 'intel', label: 'Enrich Passively' },
  },
  'cti-15': {
    title: 'Triage decision tree for dark-web mentions',
    format: 'table',
    source: 'Dark-Web Verification Playbook (SIMULATED)',
    tier: 'Specialist',
    artifact: `MENTION TYPE              VERIFY FIRST                         ACTION
Old combo-list recycled   Compare breach date vs pwd resets    Low — verify rotation
Fresh internal screenshot Validate unique doc hash/watermark     P1 IR — activate IC!
Vague "500GB corp leak"   Demand no sample; check DLP/egress   Monitor & brief Legal`,
    spots: [
      { field: 'Fresh internal screenshot', value: 'Validate unique doc hash', tone: 'signal', why: 'Authentic current internal files confirm live/recent breach — escalate immediately!' },
      { field: 'Old recycled dump', value: 'Compare breach date', tone: 'normal', why: 'Recycled 2021 breaches trigger false panics if dates go unchecked.' },
      { field: 'check DLP/egress', value: 'check DLP/egress', tone: 'pivot', why: 'Validate internal telemetry independently before believing extortion marketing.' },
      { field: 'Legal brief', value: 'brief Legal', tone: 'context', why: 'Executive/PR communications run through Legal, never solo CTI posts.' },
    ],
    steps: [
      'Check authenticity & freshness first (old recycled dump vs new internal data).',
      'Cross-verify against internal DLP, SharePoint, VPN, and egress logs.',
      'Escalate verified fresh leaks to IR + Legal under TLP:AMBER+STRICT/RED.',
      'Do NOT engage, pay, or download massive un-vetted archives onto corp hosts.',
    ],
    baseline: 'Verification beats speed when extortion forums recycle hype.',
    pivotQuery: { dialect: 'SPL', label: 'Check egress for claimed leaked dataset window', query: 'index=proxy earliest=-30d bytes_out>500000000 | stats sum(bytes_out) by src_ip, dst_domain | sort -sum(bytes_out)' },
    trap: { myth: 'Every dark-web forum post claiming your company was hacked is a new breach.', reality: 'Actors routinely repackage old third-party breaches or fabricate claims for extortion clout.' },
    takeaway: 'Verify freshness + match internal telemetry before pulling the P1 dark-web alarm.',
    tryView: { view: 'intel', label: 'Review Leak Triage' },
  },
  'cti-07': {
    title: 'Routing one CTI finding into Hunts, Rules & Decisions',
    format: 'table',
    source: 'Operationalization Router (SIMULATED)',
    tier: 'Specialist',
    artifact: `ARTIFACT EXTRACTED            ROUTE TO          WHY
Rare 60s TLS JA4 + pipe       Detection Eng     Durable rule (high precision)
Broad industry TTP guess      Threat Hunt       Hypothesis needs testing first
Critical public KEV + VPN     Vuln / Infra Team Patch / compensating control now!`,
    spots: [
      { field: 'Detection Eng durable rule', value: 'Detection Eng', tone: 'normal', why: 'Sharp verified signatures convert directly into alerting.' },
      { field: 'Threat Hunt hypothesis', value: 'Threat Hunt', tone: 'pivot', why: 'Ambiguous leads belong in hunts first — avoid noisy L1 paging!' },
      { field: 'Vuln / Infra Team patch', value: 'Vuln / Infra Team', tone: 'signal', why: 'Closes the entry door proactively before any alert even needs to fire.' },
      { field: 'cradle-to-grave tracking', value: 'high precision', tone: 'context', why: 'Measure whether routed outputs actually fired, hunted, or patched.' },
    ],
    steps: [
      'Split every intel report into 3 exact outputs: Hunt · Detection · Decision/Patch.',
      'Route sharp behaviors to Detection Engineering; noisy/uncertain behaviors to Threat Hunt.',
      'Send KEV/exposure actions straight to IT/Vuln management.',
      'Track completion rate cradle-to-grave so zero briefs vanish into PDF graveyards.',
    ],
    baseline: 'Great CTI never stops at sharing a link — it routes one measurable action per team.',
    pivotQuery: { dialect: 'Audit', label: 'Verify action tickets created from latest brief', query: 'jq "{brief: .id, hunts: .hunt_ids, rules: .rule_ids, patches: .cve_ids}" latest_brief.json' },
    trap: { myth: 'Emailing the vendor PDF to #security-all operationalizes threat intel.', reality: 'Passive broadcasts create zero rules, zero hunts, and zero patches.' },
    takeaway: 'Turn every report into tracked Hunt, Detection, and Control tickets — kill PDF graveyards.',
    tryView: { view: 'hunt', label: 'Convert Intel to Hunt' },
  },
  'cti-08': {
    title: 'Writing a BLUF brief executives read in 20 seconds',
    format: 'log',
    source: 'Executive Flash Brief · TLP:AMBER (SIMULATED)',
    tier: 'Specialist',
    artifact: `BLUF: A ClickFix + AiTM campaign targeting freight firms poses HIGH risk (moderate confidence)
to M365 AP mailboxes over the next 30 days. Decision needed: approve CA device-code block by Fri.
OBSERVED: 3 sector peers reported identical mshta->cookie chains (B2 ISAC).
ASSESSED: Moderate confidence our Finance team faces similar lures (similar public stack).
UNKNOWN: Whether existing employee laptops already hold dormant stealer infections (Hunt H-14 open).`,
    spots: [
      { field: 'BLUF leads with decision', value: 'Decision needed:', tone: 'normal', why: 'Busy leaders skim line 1–2 — put impact, confidence, and decision right up front!' },
      { field: 'OBSERVED vs ASSESSED', value: 'ASSESSED:', tone: 'context', why: 'Strict separation prevents conflating facts with analyst estimates.' },
      { field: 'UNKNOWN stated openly', value: 'UNKNOWN:', tone: 'signal', why: 'Honest unknowns earn executive trust and fund proactive hunting (Hunt H-14).' },
      { field: 'approve CA block', value: 'approve CA device-code block', tone: 'pivot', why: 'Specific dated action rather than vague "stay vigilant".' },
    ],
    steps: [
      'Start every product with BLUF: Impact · Confidence · Exact decision needed.',
      'Tailor depth to audience (Exec = 1 page; SOC = IOCs/KQL/STIX).',
      'Separate Observed, Assessed, and Unknown cleanly.',
      'Include a 1-line feedback link and retire unused recurring briefs.',
    ],
    baseline: 'Executives act fast when briefs answer "So what?" and "What do you need me to approve?" immediately.',
    pivotQuery: { dialect: 'Audit', label: 'Self-check BLUF brief quality', query: 'echo "BLUF? Confidence word? Observed/Assessed/Unknown split? Single dated decision?"' },
    trap: { myth: 'Burying the conclusion on page 6 builds suspense and proves rigor.', reality: 'Executives close the email after 15 seconds — lead with the bottom line.' },
    takeaway: 'BLUF first, three buckets below, one dated decision asked — zero filler.',
    tryView: { view: 'aar', label: 'Draft Executive Brief' },
  },
  'cti-16': {
    title: 'Sanitizing indicators safely with TLP 2.0 before ISAC sharing',
    format: 'table',
    source: 'ISAC Sharing Sanitization Gate (SIMULATED)',
    tier: 'Specialist',
    artifact: `FIELD               RAW INTERNAL              SHARED TO ISAC (TLP:GREEN)
Sender IP / Hash    198.51.100.77 / 9f82..    198.51.100.77 / 9f82.. (Keep!)
Victim employee     a.patel@meridianfreight   <REMOVED — PII!>
Internal hostname   FIN-PAY-01 (10.24.5.9)    <REMOVED — internal topology!>
TLP marking         TLP:AMBER+STRICT draft    TLP:GREEN (community-wide, NO WHITE!)`,
    spots: [
      { field: 'TLP:GREEN replaces WHITE', value: 'NO WHITE!', tone: 'context', why: 'TLP 1.0 WHITE is retired — TLP 2.0 uses CLEAR for public sharing.' },
      { field: 'PII removed', value: '<REMOVED — PII!>', tone: 'normal', why: 'Sanitization lets peers defend without leaking victim employee names or internal subnets.' },
      { field: 'IOC kept defanged', value: '198.51.100.77', tone: 'pivot', why: 'Retains actionable attacker infrastructure peers can immediately hunt.' },
      { field: 'AMBER+STRICT -> GREEN', value: 'TLP:AMBER+STRICT', tone: 'signal', why: 'Never downgrade a partner’s TLP marking without explicit originator permission!' },
    ],
    steps: [
      'Strip internal employee emails, hostnames, RFC 1918 IPs, and ticket IDs before external sharing.',
      'Apply correct TLP 2.0 level: RED, AMBER+STRICT, AMBER, GREEN, or CLEAR.',
      'Never share onward past the originator’s stated TLP boundary.',
      'Track reciprocal sharing outcomes (prevented peer/org hits) to prove CTI program ROI.',
    ],
    baseline: 'Sanitized community sharing lifts the whole industry safely without leaking internal secrets.',
    pivotQuery: { dialect: 'Audit', label: 'Scan outbound share file for accidental internal IPs', query: 'rg -n "10\\.|192\\.168\\.|@meridianfreight" outbound_isac_share.json' },
    trap: { myth: 'Marking everything `TLP:WHITE` is standard public labeling.', reality: 'TLP 2.0 retired `WHITE` — use `TLP:CLEAR`, and sanitize internal topology first.' },
    takeaway: 'Keep attacker indicators, scrub victim identity/topology, and obey TLP 2.0 strictly.',
    tryView: { view: 'intel', label: 'Check TLP 2.0 Sharing' },
  },
  'ctiu-01': {
    title: 'Tracking post-takedown resurgence (Endgame model)',
    format: 'table',
    source: 'Post-Disruption Tracker (SIMULATED)',
    tier: 'Specialist',
    artifact: `PHASE         WEEK    METRIC                        INTERPRETATION
Pre-Takedown  W-1     120 active C2 domains/wk      Peak stealer volume
Takedown      W+0     Seizure of 2,300 domains      Temporary infrastructure cost spike!
Resurgence    W+4     42 new domains + TG bot C2    Displaced & adapting — NOT extinct!`,
    spots: [
      { field: 'W+4 Telegram adaptation', value: 'TG bot C2', tone: 'signal', why: 'Post-takedown crews shift to resilient SaaS/bot infrastructure quickly!' },
      { field: 'NOT extinct', value: 'NOT extinct!', tone: 'signal', why: 'Closing hunts after headlines declare "gang dismantled" leaves orgs blind during rebound.' },
      { field: 'cost spike', value: 'Temporary infrastructure cost spike!', tone: 'normal', why: 'Disruption buys real breathing room and raises attacker friction — realistic expectation.' },
      { field: 'keep behavioral tripwires', value: '42 new domains', tone: 'pivot', why: 'Monitor behavioral TTPs (cookie access, ClickFix), not seized old domains.' },
    ],
    steps: [
      'Measure what got seized actually (domains? servers? keys? arrests?) vs marketing headlines.',
      'Expect temporary dip followed by infrastructure displacement over 2–8 weeks.',
      'Keep behavioral tripwires (cookie-store reads, Telegram API scripts) armed continuously.',
      'Update stakeholders realistically: degraded ≠ eliminated.',
    ],
    baseline: 'Honest CTI resists declaring permanent victory after domain seizures alone.',
    pivotQuery: { dialect: 'KQL', label: 'Keep cookie-read behavioral tripwire armed', query: 'DeviceFileEvents | where FolderPath has "Network\\\\Cookies" and InitiatingProcessFileName !in~ ("chrome.exe","msedge.exe")' },
    trap: { myth: 'A headline saying law enforcement seized 2,000 domains removes the threat forever.', reality: 'Unless core operators and funding stop, crews spin replacement infrastructure inside weeks.' },
    takeaway: 'Takedowns raise cost and buy time — keep behavioral tripwires armed for resurgence.',
    tryView: { view: 'intel', label: 'Track Resurgence Trends' },
  },
  'ctiu-02': {
    title: 'Preventing LLM confidence laundering across CTI feeds',
    format: 'json',
    source: 'AI Provenance Check (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "feed_a": "Original blog: 'Unconfirmed rumor (E4) — possible exploit'",
  "feed_b": "LLM summary scraped A -> 'Likely active exploit (C3)'",
  "feed_c": "LLM summary scraped B -> 'Confirmed widespread exploit (B2)!'",
  "audit_rule": "Trace primary source! 3 paraphrased copies = STILL 1 E4 source!"
}`,
    spots: [
      { field: 'Confidence laundering E4 -> B2', value: '(B2)!', tone: 'signal', why: 'Automated AI scrapers paraphrase one weak rumor across blogs until it looks independently confirmed!' },
      { field: '1 E4 source', value: 'STILL 1 E4 source!', tone: 'signal', why: 'Circular citation adds ZERO new evidentiary weight.' },
      { field: 'trace primary source', value: 'Trace primary source!', tone: 'normal', why: 'Always follow links back to original telemetry, advisory, or CVE maintainer.' },
      { field: 'indicators of behavior', value: 'feed_a', tone: 'pivot', why: 'Pair machine-speed triage with verified human judgment and primary citations.' },
    ],
    steps: [
      'Trace every high-confidence AI-summarized CTI claim back to its primary original source.',
      'Collapse circular AI-paraphrased copies down to 1 source count.',
      'Flag synthetic/deepfake personas and hallucinated IOC hashes before ingesting blocks.',
      'Keep human analysts strictly owning confidence grading and executive escalations.',
    ],
    baseline: 'Independent corroboration means two *separate* primary sensors or teams — never two summaries of one blog.',
    pivotQuery: { dialect: 'Audit', label: 'Verify IOCs aren’t hallucinated or dead before blocking', query: 'jq ".[] | {ioc, primary_source_url, verified_by_human}" incoming_ai_cti.json' },
    trap: { myth: 'Three different websites reporting the same threat means it is triple-confirmed.', reality: 'In the LLM era, three sites often recycled the exact same unverified E4 paragraph.' },
    takeaway: 'Never confuse 3 AI paraphrases with 3 independent witnesses — always trace primary provenance.',
    tryView: { view: 'intel', label: 'Verify CTI Provenance' },
  },
}
