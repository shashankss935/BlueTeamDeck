// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · CLOUD-401
// Cloud & Identity Specialist: Entra, M365, OAuth, AWS,
// Azure, Kubernetes, containers, CI/CD, secrets, hybrid.
// All samples are SYNTHETIC TRAINING DATA written for this
// lesson. Public addresses use RFC 5737 documentation ranges;
// internal addresses use RFC 1918 space.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const CLOUD_ENRICH: TrackEnrichment = {

  'cloud-01': {
    intro: 'Cloud investigation starts with the shared-responsibility model operationalized: which plane holds the evidence for your question (identity, control, data), and what the provider\'s responsibility means you will never see. This lesson grounds the mental model every subsequent lesson assumes.',
    prereqs: ['m0-05', 'l2-08'],
    baseline: [
      { context: 'Plane naming per case', normal: 'Every case question assigned to its plane before querying: who (identity), what changed (control), what was touched (data)', suspicious: 'Pcap-style expectations on SaaS; endpoint-agent assumptions on managed services; control-plane questions asked of data-plane logs', note: 'The plane decides the log: sign-in vs audit vs data-access — naming it is the first act of every cloud case' },
      { context: 'Retention and export posture', normal: 'Audit logs exported to storage you control on day one; retention windows known per source', suspicious: 'Investigations bounded by provider default retention discovered mid-case; data-plane events never enabled where they matter', note: 'The L2-08 rule as first lesson: peacetime coverage decisions are wartime evidence' },
      { context: 'Control-plane API rhythms', normal: 'IaC deployments at scheduled cadences; console usage by named humans in day shapes', suspicious: 'Console-heavy API activity from service accounts; human-paced calls at machine hours', note: 'The actor-type/rhythm pairing: humans use consoles in day-shapes, services use APIs in schedule-shapes' },
    ],
    evidence: [
      {
        label: 'The plane-mapping worksheet, applied', source: 'Case intake template (synthetic training data)',
        kind: 'other',
        content: `CASE INTAKE — plane mapping [SYNTHETIC TEMPLATE]

QUESTION: "did the former employee's account access files
after termination?"

PLANE ASSIGNMENT (before any query):
  who acted → IDENTITY: Entra sign-in + audit
  what was touched → DATA: OneDrive/SharePoint access logs
    (M365 unified audit — enabled? CHECK: yes, 90d retained)
  what changed → CONTROL: account state changes (disable
    events, license removal)

THE QUERY PLAN (each tied to its plane):
  I1 identity: sign-ins for the account, termination+7d
  D1 data: file-access events (MailItemsAccessed-class,
    OneDrive/SharePoint class) same window
  C1 control: account-disable timestamp (the boundary
    condition — everything before is employment, after is
    incident)

BOUNDARY CONDITIONS (stated up front):
  - data-plane granularity: per-file access events present
    for SharePoint, sampled for Exchange — the answer's
    precision is bounded by which
  - the 90d window: sufficient for this question; would
    NOT be for a 6-month-old concern`,
        fields: [
          { name: 'the plane rows', meaning: 'identity/data/control assigned per sub-question — the routing step that prevents wrong-log investigations' },
          { name: 'boundary conditions', meaning: 'granularity and retention limits stated BEFORE querying, not discovered after' },
        ],
        proves: 'The plane-mapping discipline as the universal intake step for cloud cases',
        doesNotProve: 'That every provider question maps cleanly — some span planes (OAuth consent is identity granting control); the mapping handles that too',
        correlateWith: ['the per-source retention schedule', 'the audit-enablement inventory'],
      },
    ],
    interview: [
      'Assign the planes: "did the intern read the HR share?", "who created that IAM key?", "was the mailbox accessed?"',
      'Why does the shared-responsibility model determine what evidence will NEVER exist?',
      'Your case question touches three planes. Name the log that answers each — and what shared responsibility says you will never see.',
    ],
    refs: [
      { label: 'Cloud Shared Responsibility Model documentation (AWS/Azure/GCP official pages)', note: 'the provider-side definitions of "your" versus "their" scope' },
      { label: 'NIST SP 800-144 — Guidelines on Security and Privacy in Public Cloud Computing', note: 'the standards-frame of the model' },
    ],
    summary: {
      keyPoints: [
        'Three planes: identity (who), control (what changed), data (what was touched) — name the plane before the query.',
        'Peacetime coverage (audit enablement, export, retention) is wartime evidence.',
        'Plane naming precedes querying: identity, control, data — each with its log and its never-seen boundary.',
      ],
      next: 'Next: Entra ID sign-in logs — reading identity evidence at depth.',
    },
  },

  'cloud-02': {
    intro: 'The Entra sign-in log is the identity event log of the modern estate: every authentication with its context — user, IP, device, MFA details, conditional-access outcome, error codes. Reading it fluently (especially the error codes and the risk fields) is the cloud equivalent of Windows logon-event fluency.',
    prereqs: ['cloud-01', 'l1-18'],
    baseline: [
      { context: 'Sign-in error-code triage', normal: 'Common failure codes recognized on sight (50126 wrong credentials, 50053 lockout, 50057 disabled, 53003 CA-blocked)', suspicious: 'Error-code patterns that are attacks: spray-shaped 50126 bursts across users; 53003 blocks followed by legacy-protocol successes (CA bypass attempts)', note: 'The substatus-code discipline from Windows, cloud-side: codes carry the WHY of every failure' },
      { context: 'Risk and device fields', normal: 'Risk levels (low/medium/high) with their detection names; device IDs matching managed inventory; compliant/unmanaged flags consistent with policy', suspicious: 'Sign-ins with risk detections but successful outcomes (unremediated); unmanaged devices on apps that require managed; device IDs seen on multiple continents', note: 'Risk fields are the provider\'s analytics offered as evidence — read them as signals to correlate, never verdicts' },
      { context: 'Sign-in failure distributions', normal: 'Failures scattered across users (typos, stale credentials); stable ratios', suspicious: 'Failures clustering by account (targeted) or by source (spray); failure-then-success from new contexts', note: 'The grouping direction — by user versus by source — names the attack shape' },
    ],
    evidence: [
      {
        label: 'The sign-in record, field by field', source: 'Entra ID sign-in log (synthetic training data)',
        kind: 'entra',
        content: `SIGN-IN RECORD (synthetic) [SYNTHETIC DATA]:
id: 88c2e4f0-...
timestamp: 2026-03-14T09:12:29Z
userPrincipalName: j.abiodun@corp.example
appId: 00000002-0000-0ff1-ce00-000000000000 (SharePoint)
ipAddress: 203.0.113.201
location: [country, city, geo-coords]
deviceDetail: { deviceId: null, operatingSystem: Windows,
  isCompliant: null, isManaged: null, trustType: unmanaged }
clientAppUsed: Browser
conditionalAccessStatus: success
status: { errorCode: 0, failureReason: null }   <- success
mfaDetail: { authMethod: push, authDetail: 1 of 1
  approved at 09:12:27 }
riskDetail: riskDetectionDetail "unfamiliar sign-in
  properties" | riskLevelAggregated: medium
authenticationDetails: [ { step: password, result: success },
  { step: mfa, result: success } ]
sessionId: a1b2c3...

READING (the analyst's parse):
 - errorCode 0: SUCCESS; but riskLevel MEDIUM with
   "unfamiliar sign-in properties" — the provider's
   analytics flagged the very session we know is AiTM
 - deviceDetail all-null/unmanaged: no corporate device
   context — for a user with a registered laptop, the
   absence IS the anomaly
 - mfaDetail "push approved 09:12:27": two seconds before
   the sign-in completed — in the AiTM case, that approval
   happened on the VICTIM's phone (proxied prompt), so
   "approved" is true and "legitimate" is false — the
   field proves policy compliance, not human presence
   (the L2-08 lesson, at field level)`,
        fields: [
          { name: 'status.errorCode', meaning: '0 = success; failures carry the WHY (50126 wrong password, 53003 CA block, 500121 MFA failure...)' },
          { name: 'deviceDetail block', meaning: 'the device trust context: null-deviceId + unmanaged on a managed-laptop user = the absence that accuses' },
          { name: 'mfaDetail', meaning: 'policy compliance evidence, not human-presence evidence: replayed sessions carry the satisfied state' },
        ],
        proves: 'The full field-level read of identity evidence — success, risk, device, MFA semantics',
        doesNotProve: 'The AiTM mechanism from the log alone — the phishing-infrastructure correlation completes that; the log proves the session properties',
        correlateWith: ['the phishing timeline', 'conditional-access policy definitions', 'the device inventory'],
      },
    ],
    interview: [
      'Read me a sign-in record: what do errorCode, deviceDetail and mfaDetail each prove — and never prove?',
      'Which error-code patterns name spray vs brute force vs CA bypass?',
      'Read me a failed sign-in: what do the errorCode, source ASN and client-app field each contribute?',
    ],
    refs: [
      { label: 'Microsoft Learn — Entra sign-in log schema and error-code reference (AADSTS codes)', note: 'the authoritative field and code tables' },
      { label: 'Microsoft — sign-in log error code documentation (troubleshooting guides)', note: 'the code semantics in context' },
    ],
    summary: {
      keyPoints: [
        'Error codes carry failure reasons: learn the common ones cold (50126/50053/53003/500121).',
        'Device absence is evidence: null/unmanaged on a managed user is the anomaly.',
        'MFA-approved proves policy compliance, never human presence.',
      ],
      next: 'Next: Entra protection deep dive — Conditional Access, Identity Protection and PIM evidence.',
    },
  },

  'cloud-09': {
    intro: 'Conditional Access, Identity Protection and PIM form the identity control stack — and each generates its own evidence class: policy evaluation outcomes, risk detections, and privileged-role activation records. This lesson reads all three as investigation material: what the controls decided, what they flagged, and who activated what when.',
    prereqs: ['cloud-02'],
    baseline: [
      { context: 'Conditional Access evidence', normal: 'Policy evaluations logged per sign-in (applied/not applied, grant/session outcomes); report-only mode used for rollout testing', suspicious: 'Sign-ins succeeding under policies that should have blocked (exclusion misconfiguration); report-only policies accidentally left as the only coverage; legacy authentications skipping CA entirely', note: 'CA evaluation logs let you REPLAY a sign-in against policy: the "would it have blocked" question is answerable, and the gap between report-only and enforced is a standing audit' },
      { context: 'Identity Protection detections', normal: 'Risk detections (unfamiliar properties, atypical travel, anonymous IP, leaked credentials) correlated with outcomes; risky users remediated', suspicious: 'Risk detections with successful sign-ins and no remediation; leaked-credential detections ignored as noise; risk-based policies in report-only', note: 'Each detection type has known false-positive shapes (VPN concentration, shared egress) — the correlation discipline, not the label, drives action' },
      { context: 'PIM activation records', normal: 'Privileged roles activated for bounded windows with justification/approval; the activation log complete', suspicious: 'Roles active permanently (PIM defeated by standing assignment); activations with boilerplate justification at odd hours; self-approval paths', note: 'PIM\'s evidence is the activation record: the standing-assignment check (roles NOT going through PIM) is the audit that proves the control actually controls' },
    ],
    evidence: [
      {
        label: 'The CA replay — answering "should it have blocked?"', source: 'Case analysis (synthetic training data)',
        kind: 'entra',
        content: `QUESTION: the AiTM session succeeded — did Conditional
Access FAIL, or was it never in the path? [SYNTHETIC]

THE REPLAY (from the sign-in's conditionalAccessStatus +
the policy evaluation details):
  policies applied to this sign-in:
   P-CA-004 "require managed device" — outcome: NOT APPLIED
     (condition: target apps; the SharePoint appId was in
     the policy's exclusion list — a legacy exclusion from
     the 2023 app migration)
   P-CA-011 "require MFA" — outcome: APPLIED, GRANTED
     (the MFA push was satisfied — AiTM proxied it)
   P-CA-018 "block legacy auth" — NOT APPLIED (browser
     session, not legacy)

THE ANSWER, STRUCTURED:
  CA did not fail — it was never in the path for the device
  requirement: the app exclusion removed the strongest
  control from exactly the app the attacker used. The MFA
  requirement DID apply and was satisfied by proxy.
  Root cause class: EXCLUSION DRIFT (the net-07 firewall-
  rule story, identity-side: a "temporary" exclusion
  outliving its purpose).

REMEDIATION (evidence-backed):
  - exclusion removed (change ticket citing this replay)
  - the standing audit born: monthly replay of ALL CA
    exclusions vs the apps that actually need them
  - the phishing-resistant-factor roadmap accelerated
    (the MFA-proxy problem is structural until factors
    are channel-bound)`,
        fields: [
          { name: 'the per-policy replay', meaning: 'CA evaluation details answer the counterfactual: applied/granted/not-applied per policy, per sign-in' },
          { name: 'exclusion drift', meaning: 'the identity-side cousin of the temp firewall rule: exclusions reviewed on cadence, or they accumulate into bypasses' },
        ],
        proves: 'The CA replay discipline: policy forensics that answer "should it have blocked" with evidence',
        doesNotProve: 'That removing the exclusion blocks this class — AiTM with device-bound tokens is the deeper fix; the replay shows the layer truth',
        correlateWith: ['the exclusion inventory audit', 'phishing-resistant MFA roadmap (FIDO2-class)', 'the app-migration change history'],
      },
    ],
    interview: [
      'Walk the CA replay: how do you determine whether a policy failed or was never applied?',
      'What is PIM\'s standing-assignment audit, and what does it prove?',
      'A risk detection shows a successful, unremediated sign-in. Walk your response and why the outcome field changes urgency.',
    ],
    refs: [
      { label: 'Microsoft Learn — Conditional Access policy evaluation, Identity Protection risk detections, PIM activation logs', note: 'the three evidence classes, from the vendor' },
      { label: 'CISA/Microsoft guidance on phishing-resistant MFA and AiTM', note: 'the structural context of the MFA-proxy problem' },
    ],
    summary: {
      keyPoints: [
        'CA replay answers the counterfactual per policy: applied, granted, or never in the path (exclusion drift).',
        'Risk detections are correlates, not verdicts; each type has known benign twins.',
        'PIM\'s audit is the activation record PLUS the standing-assignment check that proves the control controls.',
      ],
      next: 'Next: the Microsoft Defender stack — XDR signals across identity, endpoint and mail.',
    },
  },

  'cloud-10': {
    intro: 'Defender XDR correlates identity, endpoint and mail signals into incidents — the correlation layer you have been building by hand all course, pre-assembled by the vendor. This lesson covers reading XDR incidents critically: what the correlation means, where it gets things wrong, and how your own joins complement it.',
    prereqs: ['cloud-09'],
    baseline: [
      { context: 'XDR incident triage', normal: 'Correlated incidents read as starting hypotheses with their evidence chains; analyst joins validate', suspicious: 'XDR verdicts forwarded as conclusions (the detection-label fallacy at product scale); OR hand-joined analysis ignoring XDR incidents entirely (duplicating work)', note: 'The XDR is a colleague with strong pattern memory: its incidents are excellent hypotheses with evidence attached — verify, then build on' },
      { context: 'Cross-signal correlation quality', normal: 'Identity+endpoint+mail correlations spot-checked against the raw signals; false-correlation shapes known (shared IPs, timing windows)', suspicious: 'Correlations trusted on the incident timeline without checking the underlying events; missed context where signals lack telemetry (unmanaged devices)', note: 'Correlation boundaries: XDR sees the signals it ingests — the unmanaged-device gap and the unsampled logs produce confident correlations with holes' },
      { context: 'XDR correlation spot-checks', normal: 'Sampled incidents verifying against raw signals; entity-links matching asset reality', suspicious: 'Correlations arriving pre-accepted (no verification habit); shared-machine links treated as session truth', note: 'Verification is minutes per incident — the shared-machine seam (recent-users is not session-user) is the classic' },
    ],
    evidence: [
      {
        label: 'An XDR incident, verified', source: 'XDR incident record (synthetic training data)',
        kind: 'edr',
        content: `XDR INCIDENT INC-XDR-4471 (synthetic) [SYNTHETIC DATA]:
"Multiple suspicious activities observed on user
 j.abiodun: anomalous sign-in, mailbox rule creation,
 suspicious PowerShell on device DESKTOP-4412"
severity: High | status: new | correlated accounts/entities
 listed

THE VERIFICATION (the analyst's due diligence):
 1. sign-in anomaly: matches the sign-in log record we
    already know (the AiTM session) — INDEPENDENT
    confirmation, same evidence base
 2. mailbox rule: matches the M365 audit event — but the
    XDR timeline places it 4 minutes EARLY vs the unified
    audit (ingestion-order artifact, not event time —
    corrected by joining on the audit's own timestamp)
 3. PowerShell on DESKTOP-4412: DOES NOT MATCH — j.abiodun
    uses laptop-3390; DESKTOP-4412 is a shared lab machine
    where ANOTHER user ran a script. The correlation keyed
    on the shared machine's "recent users" — a FALSE
    entity-link in the XDR's own correlation logic.

THE VERDICT: incident core (identity compromise + mailbox
rule) CONFIRMED and enriched; the endpoint leg SEVERED by
verification. The case record keeps the corrected entity
map: 2 true entities, 1 false link documented.

THE WORKFLOW LESSON: XDR incidents arrive pre-correlated
but not pre-verified — the raw-signal spot-check (three
checks, minutes of work) both validates the correlation
AND finds its seams.`,
        fields: [
          { name: 'the 4-minute discrepancy', meaning: 'ingestion order vs event time: correlation timelines need the source timestamps to stay honest' },
          { name: 'the severed leg', meaning: 'shared-machine entity links are the classic false correlation: "recent users" is not "this session\'s user"' },
        ],
        proves: 'XDR verification as a cheap, decisive step: three spot-checks validating a correlation and severing its false link',
        doesNotProve: 'That verification always severs legs — usually it confirms; the discipline exists for the exceptions that would poison case records',
        correlateWith: ['the raw sign-in/M365/endpoint logs', 'the entity inventory (machine assignments)', 'the XDR correlation documentation'],
      },
    ],
    interview: [
      'What does verifying an XDR incident involve, and what two correlation artifacts did verification catch in the example?',
      'When is ignoring XDR and hand-joining the right call — and what does it cost?',
      'What are the two classic XDR correlation seams, and what does a three-minute verification catch?',
    ],
    refs: [
      { label: 'Microsoft Defender XDR documentation (incident correlation and unified audit lineage)', note: 'the correlation mechanics, from the vendor' },
    ],
    summary: {
      keyPoints: [
        'XDR incidents are pre-correlated hypotheses: verify against raw signals (spot-checks in minutes).',
        'Correlation seams: ingestion-order timelines, shared-machine entity links, telemetry-gap holes.',
        'Correlation timelines inherit ingestion order: join on source timestamps, not arrival order.',
      ],
      next: 'Next: OAuth, consent abuse and app-level persistence — the identity attack that outlives passwords.',
    },
  },

  'cloud-03': {
    intro: 'OAuth consent grants attacker persistence that survives password resets and MFA re-registration: a token that keeps reading mail until someone revokes the grant itself. This lesson covers the consent attack surface, the audit evidence, and the app-governance controls that contain it.',
    prereqs: ['l2-07', 'cloud-02'],
    baseline: [
      { context: 'Consent patterns', normal: 'Consents to known publisher apps with minimal scopes; admin-consent workflow for high-privilege requests; periodic consent reviews', suspicious: 'Multi-tenant apps with no publisher verification requesting Mail.Read/offline_access; consents following suspicious sign-ins (the H-2026-14 compound); consent bursts across users (campaign-shaped)', note: 'The consent grant is a standing authorization: evaluate it like a standing credential, because that is what it is' },
      { context: 'App-behavior evidence', normal: 'App API activity matching its documented purpose and scope set; stable access patterns', suspicious: 'Apps reading mail far beyond business needs; scope-minimal grants accessing unrelated resources; apps with dormant-then-bursty activity (waiting out attention)', note: 'Behavior audits catch what consent-time review cannot: what the app DOES versus what it said it would' },
      { context: 'Consent scope requests', normal: 'Apps requesting minimal scopes matching documented purpose; publishers verified', suspicious: 'Scope-stacking (Mail.Read plus offline_access plus profile) from unverified publishers; consents at odd hours', note: 'Judge the ASK, not the app name — mail scopes with persistence tokens is the BEC-shaped grant' },
    ],
    evidence: [
      {
        label: 'The consent grant lifecycle, audited', source: 'M365/Entra audit logs (synthetic training data)',
        kind: 'm365',
        content: `CONSENT LIFECYCLE AUDIT — "Productivity Suite Pro"
[SYNTHETIC DATA]

GRANT EVENT (OAuth2PermissionGrant, 10:31:17):
  user: j.abiodun | app: multi-tenant, publisher:
  NOT VERIFIED | scopes: Mail.Read, offline_access
  consent type: user (no admin gate required)
  → the persistence is born

APP ACTIVITY (Graph API audit):
  10:31:20 onward: GET /me/messages — continuous mailbox
  reading, ~1 request/2 min
  11:05 (AFTER password reset 11:02): STILL reading —
  offline_access refresh token unaffected by credential
  rotation
  14:02: GET /me/messages?$search="invoice" — the app
  begins TARGETED reading (the BEC preparation phase)

REVOCATION (the only effective remediation):
  14:41 admin revokes grant (audit: RevokeGrant event)
  14:41+ app API access: ENDS (token invalidated at the
  grant level, not the credential level)

GOVERNANCE OUTPUTS (from this case):
  - user-consent policy: restricted to verified publishers
  - the consent-burst detection (multiple users granting to
    the same unverified app in a window) deployed
  - the quarterly consent review with behavior audit
    (what each granted app actually DID)`,
        fields: [
          { name: 'the 11:05 line', meaning: 'the case\'s core lesson in one event: credential rotation does not touch grant-based persistence' },
          { name: 'the revocation event', meaning: 'the remediation that works: grant-level invalidation, distinct from account-level action' },
        ],
        proves: 'The consent lifecycle audited end-to-end: grant, behavior, credential-rotation survival, revocation',
        doesNotProve: 'That verified-publisher policies eliminate the class — verified apps get compromised too; behavior audit remains the backstop',
        correlateWith: ['the sign-in timeline (consent-after-anomaly compounds)', 'Graph API activity logs', 'the consent-policy configuration'],
      },
    ],
    interview: [
      'Why does password reset fail against OAuth persistence, and what remediation works?',
      'What belongs in a consent BEHAVIOR audit as opposed to a consent review?',
      'Why does password rotation fail against an OAuth grant, and what remediation actually works?',
    ],
    refs: [
      { label: 'RFC 6749 (OAuth 2.0 scopes/refresh tokens); Microsoft — consent framework and permission references', note: 'the protocol and platform ground truth' },
      { label: 'Microsoft — app governance and consent-phishing guidance', note: 'the control framework' },
    ],
    summary: {
      keyPoints: [
        'Consent grants are standing authorizations: they survive credential rotation until grant-level revocation.',
        'Detection compounds: consent-after-anomalous-sign-in, consent bursts, unverified-publisher + mail scopes.',
        'Behavior audit (what the app did) complements consent review (what it asked).',
      ],
      next: 'Next: MFA fatigue, AiTM and stolen sessions — the credential-theft era\'s cloud shapes.',
    },
  },

  'cloud-04': {
    intro: 'Modern credential theft defeats passwords AND naive MFA: fatigue attacks spam approvals, AiTM proxies harvest the session itself. This lesson covers both attacks\' evidence signatures and the defensive stack that actually contains them — phishing-resistant factors, token binding, and the detection patterns that catch what prevention misses.',
    prereqs: ['cloud-02', 'cloud-09'],
    baseline: [
      { context: 'MFA fatigue patterns', normal: 'Isolated push-denials (pocket dials, confusion) at human-rhythmic times', suspicious: 'Burst pushes at odd hours, machine-intervals (the L1-24 pattern), ending in one approval from a new context; approvals matching no sign-in-initiation by the user', note: 'Fatigue is visible BEFORE compromise: many-pushes-few-approvals is the alert shape; wait for the success and you waited too long' },
      { context: 'AiTM session signatures', normal: 'Sessions with device context matching history; MFA satisfied by registered factors on schedule', suspicious: 'Session properties diverging from device reality (unmanaged flag on managed users, new ASN mid-session, impossible travel WITH MFA satisfied — the compound that names token replay); continuous-access-evaluation events showing mid-session policy changes', note: 'The AiTM tell is CONTEXT DIVERGENCE: the session is valid but its properties (device, ASN, geo) disagree with the user\'s reality — each divergence is weak, the compound is decisive' },
      { context: 'MFA method registrations', normal: 'Registrations following documented device-enrollment flows; methods stable per user', suspicious: 'New-method registrations hours after suspicious sign-ins; method switching mid-session', note: 'Registration is the persistence move — the attacker adds THEIR factor; the change event is the anchor' },
    ],
    evidence: [
      {
        label: 'The AiTM session, read as context divergence', source: 'Sign-in + session analysis (synthetic training data)',
        kind: 'entra',
        content: `SESSION ANALYSIS — j.abiodun, 09:12 onward [SYNTHETIC]

THE DIVERGENCES (each weak, together decisive):
 1. device: unmanaged/no-deviceId on a user whose 90-day
    history is 100% managed-laptop-3390
 2. IP: 203.0.113.201 (residential-class network, never seen
    for this user) — while the MFA push went to a phone in the
    user's home region (the proxy relays the REAL user's
    factor while the session originates elsewhere)
 3. behavior: first action = new mail rule (17 min in);
    the user's never created rules via API in 2 years
 4. CA evaluation: P-CA-004 not applied (the exclusion from
    cloud-09's replay — the control gap the session walks
    through)

THE TIMELINE THAT TIES IT:
  09:11 credential-page visit (proxy log) → 09:12:27 MFA
  push approved (the victim, approving what they believed
  was a routine prompt) → 09:12:29 session token issued
  TO THE ATTACKER'S PROXY → all subsequent activity rides
  the stolen session

THE DEFENSIVE STACK (what each layer would have done):
  - phishing-resistant factors (FIDO2-class): the proxy
    CANNOT relay channel-bound authentication — the class
    fix
  - token binding/CAE: mid-session context change forces
    re-auth — the session-level fix
  - the divergence detection (deployed from this case):
    unmanaged-device + new-ASN + MFA-satisfied compound —
    the analytics fix for the interim`,
        fields: [
          { name: 'the four divergences', meaning: 'device, ASN-vs-factor-geo, behavior novelty, CA gap: the compound that names replay without content visibility' },
          { name: 'the defensive-stack block', meaning: 'class fix (channel-bound factors), session fix (binding/CAE), analytics fix (the compound): layered, each with its scope' },
        ],
        proves: 'AiTM read as context divergence with the layered defensive response',
        doesNotProve: 'That the compound has no false positives — VPN + new-device onboarding produce the shape benignly; the enrichment step separates them',
        correlateWith: ['the phishing timeline', 'the CA exclusion inventory', 'the FIDO2 rollout roadmap'],
      },
    ],
    interview: [
      'Name the four context divergences that identify an AiTM session, and the benign twins of each.',
      'Why do phishing-resistant factors break the AiTM class rather than just this instance?',
      'Name the four context divergences of an AiTM session and the benign twin of each.',
    ],
    refs: [
      { label: 'Microsoft — continuous access evaluation and token protection documentation', note: 'the session-layer controls' },
      { label: 'NIST SP 800-63B — authenticator types and phishing resistance', note: 'the standards rationale for channel-bound factors' },
    ],
    summary: {
      keyPoints: [
        'Fatigue is detectable pre-compromise: many-pushes-few-approvals at machine intervals.',
        'AiTM = context divergence compound: device absence, ASN-vs-factor geography, behavioral novelty, CA gaps.',
        'Class fix: phishing-resistant factors; session fix: binding/CAE; interim: divergence analytics.',
      ],
      next: 'Next: the M365 unified audit log and BEC investigations at cloud depth.',
    },
  },

  'cloud-05': {
    intro: 'The M365 unified audit log is the cloud-side of the BEC investigations you know from L2 — mailbox access, rule changes, message sends, all with the provider\'s granularity caveats. This lesson reads the audit deeply: the event classes that matter for BEC, the sampling limitations (MailItemsAccessed), and the investigation workflow end-to-end in the cloud.',
    prereqs: ['l2-18', 'cloud-02'],
    baseline: [
      { context: 'Audit event classes', normal: 'The BEC-relevant classes known: Send, New-InboxRule, MailItemsAccessed, Add-MailboxPermission, consent grants — with their schemas', suspicious: 'Investigations expecting per-item granularity where the provider samples (MailItemsAccessed aggregates for high-volume clients); audit disabled mid-case (the retention trap)', note: 'Know each event class\'s granularity BEFORE building timelines on it: sampled data supports "access occurred", not "which items" — the boundary written into findings' },
      { context: 'Rule and permission changes', normal: 'Rules created by clients matching documented behavior; delegate permissions matching the assistant model', suspicious: 'API-created rules with concealment shapes (move-to-RSS, delete-after-read, forward-to-external); permission grants to accounts with no business relationship', note: 'The L2-18 concealment catalog, cloud-side: the rule\'s conditions and actions carry the intent' },
      { context: 'Mailbox rule populations', normal: 'Rules matching client behavior (flagging, folders); delegate structures matching the assistant model', suspicious: 'API-created rules with concealment actions; forwarding to undocumented external domains', note: 'Rule conditions and actions carry intent — read the rule shape, not just the creation event' },
    ],
    evidence: [
      {
        label: 'The BEC audit trail, cloud-side', source: 'M365 unified audit log (synthetic training data)',
        kind: 'm365',
        content: `BEC INVESTIGATION — audit extract [SYNTHETIC DATA]

Day 1-3 reconnaissance:
  SearchQueryPerformed: "invoice" x41, "wire" x12, "bank" x9
    (the L2-18 pattern; client-app: OWA - browser session
    matching the AiTM context)
  MailItemsAccessed (BINDER type - aggregated): Inbound
    folder, ~890 items — sampled granularity: "the folder
    was read", per-item claims NOT supported (the boundary,
    stated in the finding)

Day 4 strike:
  16:41 Send (as the victim, to ap-team): the manipulation
    message — full internet-message-id preserved for the
    fraud case
  17:02 New-InboxRule: name ".", condition subject-contains
    "Meridian", action: moveToFolder "RSS Feeds" — the
    reply-concealment signature

AUDIT-SPECIFIC EVIDENCE VALUES (vs the L2 on-prem view):
  - ClientIP + session context on every event: the audit
    carries the compromise session forward through every
    action (no separate correlation needed)
  - the internet-message-id: the deliverable that ties the
    audit record to the gateway's copy and the recipient's
    copy — three systems, one message identity
  - the sampling boundary: MailItemsAccessed BINDER rows
    bound the "what was read" claim honestly — the finding
    says "folder-level access confirmed; item-level
    unconfirmed (aggregated record)"`,
        fields: [
          { name: 'BINDER-type note', meaning: 'the sampling semantics: aggregated access records support folder-level claims only — the boundary that keeps findings honest' },
          { name: 'the message-id thread', meaning: 'the cross-system identity: audit → gateway → recipient, one message traceable end-to-end' },
        ],
        proves: 'The cloud BEC audit trail with its granularity boundaries stated in the findings',
        doesNotProve: 'Item-level reads (aggregated) or the recipient\'s actions (their tenant\'s audit)',
        correlateWith: ['the gateway message copy', 'the AP system record', 'the AiTM session timeline'],
      },
    ],
    interview: [
      'What do MailItemsAccessed BINDER records prove and NOT prove?',
      'Which audit fields carry the compromise session forward through every BEC action?',
      'What do BINDER-type MailItemsAccessed records prove, and how do you state that boundary in a finding?',
    ],
    refs: [
      { label: 'Microsoft — unified audit log: mailbox auditing actions and granularity (MailItemsAccessed semantics)', note: 'the authoritative granularity documentation' },
      { label: 'Microsoft — Set-Mailbox auditing configuration reference', note: 'the enablement that precedes evidence' },
    ],
    summary: {
      keyPoints: [
        'BEC audit classes: SearchQueryPerformed, Send, New-InboxRule, MailItemsAccessed — with per-class granularity.',
        'Sampling boundaries belong IN findings: folder-level confirmed, item-level unconfirmed.',
        'The internet-message-id is the cross-system identity for fraud cases.',
      ],
      next: 'Next: AWS — CloudTrail as a forensic record.',
    },
  },

  'cloud-06': {
    intro: 'CloudTrail is AWS\'s control-plane ledger: every API call with actor, source, timing and outcome — the forensic spine of AWS investigations. This lesson reads it deeply: the userIdentity semantics, management vs data events, and the investigation patterns for identity abuse and post-compromise scoping.',
    prereqs: ['cloud-01'],
    baseline: [
      { context: 'userIdentity reading', normal: 'Actor types (IAMUser, AssumedRole, Root, federated) with their normal usage patterns: roles from expected services, users from expected contexts', suspicious: 'Type/context mismatches (the L2-08 canon: console logins for machine identities, key usage from wrong compute); root usage at all (should be near-zero); assumed roles chaining unexpectedly across accounts', note: 'The actor type IS context: each type has normal geography, client and cadence — the mismatch is the primary cloud signal' },
      { context: 'Event coverage', normal: 'Management events on (default); data events enabled for sensitive buckets; insight events where useful', suspicious: 'Investigations asking data-plane questions with only management events retained; "did they read the objects" unanswerable because GetObject was never captured', note: 'The coverage inventory per bucket/resource decides which questions are answerable — checked before the case relies on them' },
      { context: 'API error-code distributions', normal: 'Errors dominated by throttling and permission shapes from automation', suspicious: 'AccessDenied sweeps (permission enumeration); error patterns mapping IAM privilege boundaries', note: 'Error codes are reconnaissance speech: what was denied maps what the actor is probing for' },
    ],
    evidence: [
      {
        label: 'The userIdentity field, decoded', source: 'CloudTrail records (synthetic training data)',
        kind: 'cloudtrail',
        content: `CLOUDTRAIL userIdentity VARIANTS (synthetic) [SYNTHETIC]:

{ "type": "IAMUser", "principalId": "AIDA...:ci-deploy",
  "arn": "...:user/ci-deploy", "accountId": "..." }
  -> a long-term user; "ci-deploy" implies automation:
  console logins and residential ASNs are MISMATCH (the
  L2-08 signature)

{ "type": "AssumedRole",
  "principalId": "AROA...:SessionName",
  "arn": "...:role/app-role" }
  -> temporary credentials via STS: the SESSION NAME is
  user-controlled attribution ("SessionName" in the example
  was "malicious-session" — attackers often leave defaults
  or telltale names; check it ALWAYS)
  session attributes: source identity if configured (the
  chain-of-custody feature for role assumption)

{ "type": "Root" }
  -> the account root: any appearance is a finding-grade
  event (should exist only for account setup)

{ "type": "AssumedRole", "arn": "...:role/OrganizationAccountAccessRole" }
  -> cross-account assumption: legitimate for the org's
  management account, a lateral path when the source
  account is unexpected

INVESTIGATION PATTERN (per record): type → expected
  context (who uses this type normally) → actual context
  (source IP, user agent, timing) → the delta IS the
  signal.`,
        fields: [
          { name: 'SessionName', meaning: 'user-controlled, always checked: attackers leave defaults or telltales; defenders can require named sessions' },
          { name: 'source identity', meaning: 'the configured chain-of-custody attribute: role assumption traceable to its origin' },
        ],
        proves: 'The actor-type/context read as the primary CloudTrail investigation pattern',
        doesNotProve: 'Intent — the delta is the signal for investigation, not a verdict; enrichment completes',
        correlateWith: ['the role-trust policies', 'session-name conventions', 'the account topology map'],
      },
    ],
    interview: [
      'Decode the userIdentity types and their normal contexts — what is the signal in each?',
      'Why is any root usage finding-grade, and what is SessionName\'s investigative value?',
      'Decode userIdentity: why is SessionName worth checking on every AssumedRole record?',
    ],
    refs: [
      { label: 'AWS CloudTrail documentation — userIdentity structure, management/data/insight events', note: 'the schema from the source' },
      { label: 'AWS — STS and role assumption (source identity) documentation', note: 'the session-chain semantics' },
    ],
    summary: {
      keyPoints: [
        'userIdentity: type + expected context + actual context — the delta is the signal.',
        'SessionName is user-controlled and always checked; source identity provides assumption chains.',
        'Data events decide the "did they read it" question: coverage inventory before the case relies on it.',
      ],
      next: 'Next: the Azure control plane — Activity Log, ARM and RBAC abuse.',
    },
  },

  'cloud-11': {
    intro: 'Azure\'s control plane runs through ARM: every deployment, every RBAC change, every policy modification — logged in the Activity Log with its own semantics. This lesson covers the Azure evidence map and the abuse patterns specific to it: role-assignment escalation, ARM-template abuse, and management-group traversal.',
    prereqs: ['cloud-06'],
    baseline: [
      { context: 'RBAC change patterns', normal: 'Role assignments through the PIM/just-in-time workflow with approvals; assignments scoped narrowly', suspicious: 'Direct permanent assignments (Owner/Contributor) outside PIM; assignments at broadening scopes (subscription/mg-level "for convenience"); service principals granted user-impersonation rights', note: 'The PIM lesson cloud-side: standing assignments are the defeat of just-in-time privilege — the audit compares PIM activations to raw assignments and the delta IS the finding' },
      { context: 'ARM deployment evidence', normal: 'Deployments from pipelines with template history; change-correlated activity', suspicious: 'Deployments from interactive sessions on production scopes; template modifications removing security controls (NSG deletions, diagnostic-settings removals); what-if bypasses', note: 'ARM templates are the change vector: template diffs that weaken controls are the abuse shape, caught by change-correlation rather than raw alerting' },
      { context: 'Role-assignment cadence', normal: 'Assignments through PIM with justifications; scopes narrow (resource-group level)', suspicious: 'Direct permanent assignments; scope creep to subscription or management group; principals assigning to themselves', note: 'Self-assignment is near-zero-legitimate — the three-event escalation chain starts there' },
    ],
    evidence: [
      {
        label: 'The RBAC escalation, read from the Activity Log', source: 'Azure Activity Log (synthetic training data)',
        kind: 'cloudtrail',
        content: `RBAC ESCALATION SEQUENCE (synthetic) [SYNTHETIC DATA]:

14:02:11  roleAssignments/write
  caller: serviceprincipal "app-migrator" (the compromised
  CI identity from the L2-08 pattern)
  scope: /subscriptions/<sub>/resourceGroups/finance-rg
  roleDefinition: Contributor
  principalId: <the CI's own object id>   <- SELF-ESCALATION
  -> the identity granting itself broad rights on the
     resource group

14:09:44  roleAssignments/write
  scope: /subscriptions/<sub>              <- SCOPE BROADENED
  roleDefinition: Reader
  principalId: <a SECOND service principal>
  -> the classic two-step: read access for a collaborator
     identity at subscription scope

14:22:03  deployments/write (ARM)
  template includes:
    - networkSecurityGroups deletion (the control removal)
    - diagnosticSettings write (logging RE-ROUTED to an
      attacker-controlled storage account)

THE INVESTIGATION READ:
 - the three-event chain is the escalation anatomy:
   self-elevation → collaborator access → control weakening
 - each event is individually explicable (migrations do
   these things); the CHAIN at machine pace from one
   identity is the pattern
 - the diagnosticSettings re-route is the anti-forensics
   move: evidence redirected before the destructive phase

DETECTION OUTPUT: the roleAssignment-chain analytics
  (assignments BY a principal TO itself or affiliates
  within a window) + the diagnosticSettings destination
  change alert — both shipped with this case as fixtures.`,
        fields: [
          { name: 'the self-escalation signature', meaning: 'principalId == caller identity: assignments to self are near-zero-legitimate events' },
          { name: 'the diagnosticSettings re-route', meaning: 'evidence redirection as anti-forensics: logging-destination changes are finding-grade on sensitive scopes' },
        ],
        proves: 'The Azure escalation anatomy from Activity Log: self-elevation, collaborator access, control weakening',
        doesNotProve: 'The compromise origin (the CI identity\'s theft) — that is the upstream question the case continues with',
        correlateWith: ['PIM activation records (the delta audit)', 'ARM template history', 'the storage account destination\'s ownership'],
      },
    ],
    interview: [
      'Walk the three-event escalation anatomy and why the chain matters more than each event.',
      'What is the PIM-vs-standing-assignment audit, and what does its delta mean?',
      'Walk the three-event RBAC escalation anatomy and the self-assignment signature.',
    ],
    refs: [
      { label: 'Azure Activity Log schema and RBAC audit (Microsoft Learn)', note: 'the evidence schema' },
      { label: 'Azure PIM documentation (just-in-time activation evidence)', note: 'the privilege-control semantics' },
    ],
    summary: {
      keyPoints: [
        'Self-escalation (principalId == caller) is near-zero-legitimate: alert on it.',
        'The escalation chain: self-elevation → collaborator access → control weakening, at machine pace.',
        'Diagnostic-settings destination changes are anti-forensics: finding-grade on sensitive scopes.',
      ],
      next: 'Next: Defender for Cloud and Azure workload protections.',
    },
  },

  'cloud-12': {
    intro: 'Defender for Cloud (and its AWS/GCP cousins) provides posture and workload protections: security recommendations, regulatory baselines, and workload-level alerts from the agentless and agent-based scanners. This lesson covers integrating these signals into SOC work — reading recommendations as vulnerability context, and workload alerts as another correlated source rather than a separate queue.',
    prereqs: ['cloud-11'],
    baseline: [
      { context: 'Posture recommendations', normal: 'Recommendations triaged into the vuln-management pipeline with the L1-23 prioritization math', suspicious: 'Recommendation backlogs aging on internet-facing resources (the KEV-class exposure); alerts from posture tools forwarded raw to stakeholders without context math', note: 'Posture findings are L1-23 questions: severity × exposure × exploitability × asset value — the tool scores the first, you supply the rest' },
      { context: 'Workload alert integration', normal: 'Workload protections (VM/app/DB-level) correlated with identity and network evidence in unified cases', suspicious: 'A separate "cloud alerts" queue nobody correlates; workload alerts triaged as self-contained verdicts (the label fallacy again)', note: 'Workload alerts join the same case fabric: identity context, network flows, endpoint truth — correlation is the SOC\'s job regardless of which product fired' },
      { context: 'Recommendation backlog age', normal: 'Posture findings cycling through remediation; internet-facing items first', suspicious: 'Internet-facing recommendations aging past 30 days (the exposure window); closures without evidence', note: 'Backlog age times exposure is the risk math — incident reports will cite this window' },
    ],
    evidence: [
      {
        label: 'The posture-to-case join', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `CASE QUESTION: why did the alert fire NOW? (posture
context joining an incident) [SYNTHETIC DATA]

THE INCIDENT: successful exploitation of a web workload
(the L2-09 exploitation-confirmation pattern)

THE POSTURE JOIN (the homework the case made valuable):
  Defender for Cloud showed, 11 days earlier:
   recommendation: "web app should be accessible only over
   HTTPS" — non-compliant on the exploited resource
   recommendation: vulnerability <the exploited CVE> —
   present since Feb 28 patch-gap
  -> the case now has its TIMELINE of exposure: 11 days of
     control non-compliance + 14 days of missing patch,
     overlapping into the exploitation window

THE VALUE RENDERED:
 1. the post-incident report cites exposure duration with
    evidence (not "we think it was exposed a while")
 2. the recommendation backlog gets its incident-driven
    priority: both findings jump the queue on
    internet-facing workloads (the KEV-logic applied)
 3. the detection gap analysis (L3-17) gains its input:
    the exploit had 11 days of visible precondition — was
    there a detection that SHOULD have connected the
    posture to the watch-list? (There was not; DET-131
    filed: posture-driven watch-items)

THE INTEGRATION LESSON: posture data is not a separate
  world — it is the exposure chronology that incident
  analysis needs, and incidents are the prioritization
  signal posture backlogs lack. The join runs both ways.`,
        fields: [
          { name: 'the exposure chronology', meaning: 'posture history giving incident reports evidence-based duration claims' },
          { name: 'the both-ways join', meaning: 'incidents prioritize posture; posture contextualizes incidents — the flywheel' },
        ],
        proves: 'Posture-to-incident integration as a both-ways workflow with concrete outputs',
        doesNotProve: 'That posture data replaces exploitation confirmation — it is the precondition chronology, not the method evidence',
        correlateWith: ['the vuln-management pipeline', 'the detection-gap analysis', 'the recommendation backlog'],
      },
    ],
    interview: [
      'How does posture data change an exploitation case\'s report and its follow-up priorities?',
      'Why must workload alerts join the unified case fabric rather than living in a separate queue?',
      'How does posture history change an exploitation report, and what flywheel does the join create?',
    ],
    refs: [
      { label: 'Microsoft Defender for Cloud documentation (recommendations, secure score, workload protections)', note: 'the signal semantics' },
    ],
    summary: {
      keyPoints: [
        'Posture history is exposure chronology for incident reports and detection-gap analysis.',
        'The join runs both ways: incidents prioritize posture backlogs; posture contextualizes incidents.',
        'Incidents prioritize posture backlogs; posture contextualizes incidents — the flywheel runs both ways.',
      ],
      next: 'Next: AWS beyond CloudTrail — GuardDuty, data events and stealth.',
    },
  },

  'cloud-13': {
    intro: 'Beyond CloudTrail\'s management ledger lie the detection and data layers: GuardDuty\'s managed analytics, S3 data events, and the stealth techniques that operate in the gaps between them. This lesson covers the full AWS evidence stack and the investigation patterns for the quiet intrusions that touch data without touching management.',
    prereqs: ['cloud-06'],
    baseline: [
      { context: 'GuardDuty integration', normal: 'Findings triaged as enriched hypotheses (they carry context: the API anomaly, the actor, the timing); tuning via trusted-IP lists', suspicious: 'Findings forwarded as verdicts (the label fallacy at managed-analytics scale); OR ignored as noisy without the per-finding-type triage (which types are high-signal for YOUR patterns)', note: 'GuardDuty is a colleague with good analytics and no context: its findings carry the pattern, you carry the estate truth — triage per finding type with your own precision data' },
      { context: 'Data-plane quietness', normal: 'Data events enabled where sensitivity demands; reads through expected access patterns', suspicious: 'Intrusions that ONLY read data (no management calls to alert on); slow enumerations under rate thresholds; access via already-valid credentials (no anomalies for behavior-based analytics to see)', note: 'The quiet corner: valid-credential data access is invisible to anomaly detection by construction — compensating with access-pattern baselines and sensitivity-tiered alerting' },
      { context: 'Data-event volumes per principal', normal: 'Read and write volumes matching each principal role; the backup service dominating its buckets', suspicious: 'Principals reading beyond role scope; enumerated-then-read sweeps (ListObjects then GetObject bursts)', note: 'Volume-by-principal baselines turn data events into detection: role-fit is the question, count is the signal' },
    ],
    evidence: [
      {
        label: 'The quiet read case — no anomalies fired', source: 'Case worklog (synthetic training data)',
        kind: 'cloudtrail',
        content: `CASE: ~9,400 S3 objects read from finance-backups over
40 minutes. NO GuardDuty finding. NO management events.
[SYNTHETIC DATA]

WHY NOTHING FIRED (the honest analysis):
 - the credentials were VALID (the CI key from the L2-08
   chain): no failed-auth analytics to trigger
 - the access came from expected infrastructure (the
   attacker used the compromised CI's compute role: the
   source was an IP range normal for that identity)
 - the READ RATE stayed under behavior-baseline thresholds
   (40 min of steady GetObject = ~4/s, within "batch job"
   shape)
 - the bucket had data events ON (evidence existed!) but
   data events are RECORDS, not ALERTS

WHAT CAUGHT IT (the compensating layer):
 - the sensitivity-tiered access rule: finance-backups had
   a simple threshold — "any principal reading >1,000
   objects that is NOT the backup service" -> fired at
   object 1,001 (13 minutes in, 27 minutes of reading
   prevented by containment)

THE LESSON (recorded in the cloud-hunting playbook):
 "valid-credential data access is the quiet corner: no
 anomaly fires because nothing is anomalous. Sensitivity
 tiers with allow-listed normal readers convert 'records'
 into 'alerts' for exactly this case. Data events are the
 EVIDENCE; the tier rules are the DETECTION; GuardDuty is
 neither — it is the third layer that catches the noisy
 versions."`,
        fields: [
          { name: 'the why-nothing-fired list', meaning: 'the four quiet-making properties: valid creds, expected source, sub-threshold rate, records-not-alerts' },
          { name: 'the compensating rule', meaning: 'sensitivity tiers + allow-listed readers: the detection pattern for the quiet corner' },
        ],
        proves: 'The quiet-read anatomy and the compensating detection architecture',
        doesNotProve: 'That tier rules replace managed analytics — they cover the valid-credential corner; GuardDuty covers the anomalous ones; layers, not substitutes',
        correlateWith: ['data-event retention', 'the backup service\'s reader identity (the allow-list)', 'the CI credential timeline'],
      },
    ],
    interview: [
      'Why does valid-credential data access produce zero anomaly findings — and what detects it?',
      'Position GuardDuty, data events and sensitivity tiers correctly: what is each one?',
      'Why did the quiet-read case produce zero anomaly findings, and what detection catches it?',
    ],
    refs: [
      { label: 'AWS GuardDuty finding types documentation; S3 data-event CloudTrail semantics', note: 'the layers\' ground truth' },
    ],
    summary: {
      keyPoints: [
        'The quiet corner: valid credentials, expected source, sub-threshold rates — no anomaly fires.',
        'Data events are evidence; sensitivity-tier rules (allow-listed normal readers) are the detection.',
        'GuardDuty is the noisy-version layer: triage per finding type with your own precision data.',
      ],
      next: 'Next: AWS identity abuse — roles, federation and the confused deputy.',
    },
  },

  'cloud-14': {
    intro: 'AWS identity abuse centers on the role system: assumed roles chaining across accounts, federation trusting external identities, and the confused-deputy problem where a privileged service acts on untrusted input. This lesson covers the role-trust attack surface, the evidence for cross-account abuse, and the response patterns for role-based incidents.',
    prereqs: ['cloud-06', 'cloud-13'],
    baseline: [
      { context: 'Role-trust hygiene', normal: 'Trust policies scoped to expected principals with externalId conditions where third parties assume roles; no wildcard principals on privileged roles', suspicious: 'Wildcard-principal trust on privileged roles (any account can assume); trust chains enabling unexpected account traversal; missing externalId on third-party assumptions (the confused-deputy opening)', note: 'The trust policy is the door\'s hinge: audit it like a firewall rulebase — who can assume WHAT, from WHERE, under which conditions' },
      { context: 'Cross-account evidence', normal: 'AssumedRole chains matching the account topology map; session names following conventions', suspicious: 'Assumptions through the org-role from unexpected accounts; sessions with default/blank names crossing privilege boundaries; role chains that terminate in data access with no corresponding change activity', note: 'The L3-14 tier-model logic, cross-account: the topology map defines expected chains; violations are the movement signal' },
      { context: 'Cross-account assumption graph', normal: 'AssumedRole chains matching the account topology; session names following convention', suspicious: 'Assumptions through org-roles from unexpected accounts; wildcard-principal trusts on privileged roles', note: 'The trust-policy audit is the door audit: who can assume what, conditioned by externalId or not at all' },
    ],
    evidence: [
      {
        label: 'The confused deputy, diagnosed from evidence', source: 'Case worklog (synthetic training data)',
        kind: 'cloudtrail',
        content: `THE SETUP (synthetic) [SYNTHETIC DATA]:
"report-exporter" (a SaaS integration) assumes
"corp-export-role" via cross-account trust to read
corporate data. The trust policy:

{ "Principal": { "AWS": "arn:...:root" },   <- account-wide
  "Action": "sts:AssumeRole" }                <- NO externalId

THE ABUSE (from CloudTrail):
  14:02  AssumeRole corp-export-role
    caller: arn:...:user/attacker-user (account of the
    SaaS provider — the account-wide trust accepts ANY
    principal there, not just the integration)
    sessionName: "migration" (a telltale default)
  14:03+ ListBuckets / GetObject x2,300
    (corporate data, read under the corporate role's
    permissions)

THE CONFUSED DEPUTY, DEFINED: a privileged role trusting
  an ACCOUNT when it meant to trust an INTEGRATION —
  every principal in that account, including compromised
  or malicious ones, inherits the door.

THE FIX (and its evidence):
  trust policy hardened: Principal -> the specific role
  ARN of the integration + "Condition":
  {"sts:ExternalId": "our-unique-value"} — the third-
  party-proof handshake: the SaaS must present the value
  only we and they know, defeating attacker-initiated
  assumptions even from their account
  post-fix verification: the attacker's retry at 15:10
  fails with AccessDenied (the evidence the fix holds).`,
        fields: [
          { name: 'the account-root principal', meaning: 'the trust-policy anti-pattern: account-wide trust = every principal in that account gets the door' },
          { name: 'the externalId condition', meaning: 'the confused-deputy fix: the shared secret that binds the trust to the integration, not the account' },
        ],
        proves: 'The confused-deputy anatomy, evidence read, and the externalId fix verified',
        doesNotProve: 'That the SaaS provider was compromised vs a malicious insider — same evidence, their investigation; our fix holds either way',
        correlateWith: ['the trust-policy inventory (all cross-account roles)', 'the account topology map', 'the SaaS vendor\'s security contact'],
      },
    ],
    interview: [
      'Explain the confused deputy in AWS terms and the exact trust-policy fix.',
      'What does an account-topology violation look like in AssumedRole chains?',
      'Explain the confused deputy and the exact trust-policy fix. What does externalId prove?',
    ],
    refs: [
      { label: 'AWS — IAM role trust policies and the externalId confused-deputy documentation', note: 'the canonical write-up from AWS' },
      { label: 'AWS — cross-account access patterns documentation', note: 'the legitimate shapes your baselines encode' },
    ],
    summary: {
      keyPoints: [
        'Account-root trust principals are the anti-pattern; specific roles + externalId are the fix.',
        'Cross-account chains are movement evidence: topology maps define expected, violations are the signal.',
        'Session names are attribution hints — check them always.',
      ],
      next: 'Next: Kubernetes attack patterns and audit evidence.',
    },
  },

  'cloud-15': {
    intro: 'Kubernetes attack patterns run from exposed dashboards to serviceaccount-token theft to RBAC escalation — and the API audit log records them all if it is configured to. This lesson covers the K8s attack surface, the audit-event evidence for each pattern, and the hunting queries that find them at fleet scale.',
    prereqs: ['l3-21', 'cloud-06'],
    baseline: [
      { context: 'API access patterns', normal: 'Controllers reconciling at steady rhythms; CI creating deployments in its namespaces; operators reading within documented scopes', suspicious: 'Anonymous-identity requests (system:anonymous on anything but health endpoints); exec sessions from non-CI sources; API calls outside namespaces the caller\'s serviceaccount is bound to', note: 'The audit log is the K8s SIEM: verb + resource + user + source — the pattern discipline is identical, the schema is new' },
      { context: 'Token and RBAC abuse', normal: 'Serviceaccount tokens used by their issuing workloads; RBAC changes through GitOps pipelines', suspicious: 'Tokens used off their workload (the l3-21 geography signal); create/bind role chains (self-escalation); serviceaccounts suddenly granted cluster-wide rights', note: 'The K8s escalation anatomy mirrors cloud: create privileged role, bind it, act under it — three events, chain-detectable' },
      { context: 'Exec session sources', normal: 'Exec into pods from CI pipelines and documented operators; debugging ticketed', suspicious: 'Exec from non-CI identities; exec chains following token theft; anonymous API access beyond health endpoints', note: 'Exec is privileged-by-exception: the source context — who, from where, why — is the entire triage' },
    ],
    evidence: [
      {
        label: 'The K8s escalation chain, from the audit log', source: 'Kubernetes audit log (synthetic training data)',
        kind: 'other',
        content: `AUDIT EVENTS (synthetic) [SYNTHETIC DATA]:

02:11:04  verb: create  resource: pods/exec
  user: developer:m.chen  (kubectl, from VPN range)
  → the documented debugging session (benign baseline:
    ticketed, expected namespace)

03:40:12  verb: create  resource: secrets
  user: system:serviceaccount:payments:payments-sa
  sourceIP: 10.40.2.11 (node-3)  namespace: payments
  → a serviceaccount creating a secret (unusual direction:
    workloads READ secrets; creating them from inside a
    pod = staging)

03:41:57  verb: create  resource: roles.rbac.authorization.k8s.io
  name: tmp-viewer  namespace: payments
  user: system:serviceaccount:payments:payments-sa
  rules: [apiGroups:*, resources:*, verbs: get,list,watch]
  → the CLUSTER-STYLE broad read role, built by the
    workload itself

03:42:02  verb: create  resource: rolebindings.rbac...
  roleRef: tmp-viewer  subject: payments-sa
  user: system:serviceaccount:payments:payments-sa
  → SELF-BINDING: the three-event escalation anatomy,
    complete in 104 seconds

03:44+    verb: list/get  resources: secrets,configmaps
  across ALL namespaces (the tmp-viewer rights working)
  → the harvest: cluster secrets (registry credentials,
    a database password) read into the compromised pod

THE DETECTION RULES SHIPPED (from this chain):
 1. workloads creating RBAC objects (role/rolebinding by
    serviceaccount identities) — near-zero-legitimate
 2. secret-creation by serviceaccounts (staging shape)
 3. the cross-namespace harvest pattern (list verbs
    spanning namespaces outside the caller's bound set)`,
        fields: [
          { name: 'the 104-second chain', meaning: 'create-role → self-bind → harvest: the escalation anatomy at machine pace, three events' },
          { name: 'rule 1\'s precision note', meaning: 'serviceaccounts creating RBAC objects is near-zero-legitimate: the high-precision anchor of the detection set' },
        ],
        proves: 'The K8s escalation anatomy from audit evidence, with the shipped detection set',
        doesNotProve: 'The initial pod compromise — the token-geography hunt (l3-21) owns that upstream question',
        correlateWith: ['the pod compromise timeline', 'the harvested secrets\' rotation (mandatory)', 'the GitOps pipeline as the RBAC norm'],
      },
    ],
    interview: [
      'Walk the K8s RBAC escalation chain — the three events and the detection anchored on each.',
      'What makes serviceaccounts-creating-RBAC near-zero-legitimate?',
      'Walk the 104-second Kubernetes escalation chain and the detection anchored on each event.',
    ],
    refs: [
      { label: 'Kubernetes audit logging documentation (event structure, levels)', note: 'the evidence schema' },
      { label: 'Kubernetes RBAC documentation; CIS Kubernetes Benchmark', note: 'the privilege model and its hardening baseline' },
    ],
    summary: {
      keyPoints: [
        'K8s escalation anatomy: create-role → self-bind → harvest, chain-detectable in seconds.',
        'Serviceaccounts creating RBAC/objects is the high-precision anchor; token geography the upstream signal.',
        'The audit log is the K8s SIEM: verb/resource/user/source with the standard pattern discipline.',
      ],
      next: 'Next: container supply chain — registries, images and drift.',
    },
  },

  'cloud-16': {
    intro: 'The container supply chain is a trust chain: base images, registries, admission controllers, and the drift between what was reviewed and what runs. Attacks poison any link — a compromised base image, a registry credential, an admission gap. This lesson covers the chain\'s evidence and the response when the poison is found in production.',
    prereqs: ['cloud-15'],
    baseline: [
      { context: 'Image provenance', normal: 'Images from sanctioned registries with signed digests; base images tracked to vetted sources; admission controllers enforcing both', suspicious: 'Images pulled from public registries directly in production; digest pinning absent (mutable tags); admission exceptions accumulating; unsigned images running under exceptions', note: 'Provenance is the chain\'s spine: registry + digest + signature — and admission enforcement is what makes the spine load-bearing rather than decorative' },
      { context: 'Drift detection', normal: 'Running workloads matching their declared images (no in-place mutations); drift alerts triaged', suspicious: 'Running-image hashes diverging from the deployed spec (in-place tampering); new image pushes to tags production pulls; registry-login anomalies', note: 'Drift covers both supply-chain ends: the image changed under you, or the workload changed from the image' },
      { context: 'Image provenance conformance', normal: 'Running images matching signed digests from sanctioned registries; base updates tracked', suspicious: 'Mutable-tag references in production specs; images with no matching build records', note: 'Digest pinning plus admission enforcement makes provenance structural rather than aspirational' },
    ],
    evidence: [
      {
        label: 'The poisoned base image, traced and contained', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `ALERT: behavioral detections (cryptominer shapes) on 3
newly-scheduled pods, 3 different applications. [SYNTHETIC]

THE TRACE (upstream through the chain):
 1. running-image digests: all 3 trace to base image
    "python:3.11-slim" — BUT the digest resolves to a
    push 6 hours old (the tag is mutable: the same tag
    now points to different content)
 2. the registry: our sanctioned registry's audit log shows
    the push from "ci-images" — a pipeline credential
    (compromised; the same credential lineage as the
    L2-08 CI case class)
 3. the content: the new "base" added a build step dropping
    a miner into site-packages (the supply-chain poison:
    every downstream build inheriting it)
 4. blast radius: 11 images built on the poisoned base in
    the 6-hour window; 3 reached production (admission
    controls held elsewhere: 8 stopped at the signed-digest
    check in dev clusters — the control working as
    designed where enforced)

THE CONTAINMENT (both ends of the chain):
 - production: the 3 workloads rolled back to prior
   digests; registry quarantine on the poisoned tag
 - the pipeline: credential rotation; the base-image
   rebuild from known-good sources; digest re-pinning
 - the prevention (the durable fixes): immutable tags for
   bases (digest-only references), signature verification
   in admission EVERYWHERE (the 8-vs-3 lesson: enforced
   clusters were immune)`,
        fields: [
          { name: 'the mutable-tag mechanism', meaning: 'the supply-chain\'s soft spot: a tag is a pointer, and pointers move — digest-only references close it' },
          { name: 'the 8-vs-3 outcome', meaning: 'enforcement asymmetry as the case\'s loudest lesson: signed-digest admission made clusters immune' },
        ],
        proves: 'The supply-chain anatomy traced end-to-end with containment at both chain-ends and durable prevention',
        doesNotProve: 'That signing alone suffices — the signing key\'s protection becomes the new spine; the case record notes the residual risk',
        correlateWith: ['the registry audit log', 'the CI credential timeline', 'admission-controller policy inventory'],
      },
    ],
    interview: [
      'Trace a poisoned-base incident upstream: what do you check at each chain link?',
      'Why are mutable tags the supply chain\'s soft spot, and what replaces them?',
      'Trace a poisoned-base incident upstream. Why did the enforced clusters stay immune?',
    ],
    refs: [
      { label: 'Container signing and admission control (Sigstore/cosign; Kubernetes admission documentation)', note: 'the provenance-enforcement stack' },
      { label: 'SLSA supply-chain integrity framework', note: 'the maturity model for the chain' },
    ],
    summary: {
      keyPoints: [
        'Provenance spine: sanctioned registry + immutable digest + signature, enforced by admission.',
        'Mutable tags are the soft spot; digest-only references close it.',
        'Containment runs both chain-ends: production rollback AND pipeline rebuild + credential rotation.',
      ],
      next: 'Next: CI/CD pipeline attacks — from pull request to production.',
    },
  },

  'cloud-17': {
    intro: 'CI/CD pipelines are production\'s privileged path: the systems that deploy code hold the credentials that run the estate. Attacks on them — poisoned pipeline execution, workflow injection, runner abuse — turn development workflows into intrusion vectors. This lesson covers the attack classes and their audit evidence across the major platforms.',
    prereqs: ['cloud-16'],
    baseline: [
      { context: 'Workflow execution patterns', normal: 'Pipelines executing on defined triggers (merged PRs, tagged releases); runners isolated per repository scope; credentials scoped per workflow', suspicious: 'Workflows triggering from fork PRs with repo-level secrets (the classic injection); runners executing untrusted content with broad network egress; pull_request_target-style privileged contexts running attacker-modified code', note: 'The core rule: untrusted input (PRs from forks) must never execute in trusted contexts (repo secrets, self-hosted runners) — the entire attack class is this rule violated in platform-specific dialects' },
      { context: 'Pipeline credential usage', normal: 'Deployment tokens used by their intended workflows; egress to expected registries/artifact stores', suspicious: 'Tokens used from outside their pipelines (the CI-identity-mismatch pattern recurring); pipeline egress to unexpected endpoints (exfil from the runner); secrets appearing in build logs', note: 'Pipeline credentials are cloud credentials: the L2-08 actor-type/context discipline applies verbatim' },
      { context: 'Pipeline trigger patterns', normal: 'Workflows on merged-PR and tag triggers; runner lifecycles ephemeral', suspicious: 'Fork-triggered workflows accessing repo secrets; long-lived runners; pipeline egress to unexpected endpoints', note: 'The untrusted-input rule as a monitoring surface: fork contexts with secret access are the class signature' },
    ],
    evidence: [
      {
        label: 'The workflow injection, read from the audit trail', source: 'CI/CD audit logs (synthetic training data)',
        kind: 'other',
        content: `ATTACK: pull-request-target injection [SYNTHETIC DATA]

THE SETUP: a public-facing repo with a maintenance workflow
using the "pull_request_target" trigger (runs in the BASE
repo's context — with its secrets) to run PR tests.

THE INJECTION (audit trail):
 14:02  fork PR #8841 opened: innocuous code change, PLUS
        a modified workflow file in the fork's branch
 14:04  the pull_request_target workflow triggered (audit:
        event=pull_request_target, pr=8841)
        -> executed the FORK's modified workflow file
        IN THE BASE CONTEXT: secrets present, self-hosted
        runner
 14:04:33  the injected steps: export the deployment token
        (masked in logs — but exfiltrated via a curl to an
        external endpoint, visible in runner egress logs)
        + a reverse-shell one-liner to the same endpoint

THE EVIDENCE CHAIN:
 1. the platform audit log: workflow run, trigger type,
    the workflow FILE SHA (the fork's version — the smoking
    gun: base context, fork content)
 2. the runner egress: the token-shaped outbound after the
    export step (proxy/DNS on the runner's range)
 3. the credential use: the token appearing in cloud
    deployment APIs 40 minutes later (the downstream case
    this became — the cloud-11 escalation anatomy)

THE HARDENING (the platform-dialect fixes):
 - pull_request_target workflows: never check out PR code
   (or drop the trigger entirely for public repos)
 - secrets: environment-scoped with required reviewers
 - runners: ephemeral, network-restricted; no self-hosted
   runners for public repos
 - the detection: workflow-file-SHA != base-repo-SHA on
   privileged triggers — shipped, 0 false positives in 90
   days (the pattern is that unambiguous)`,
        fields: [
          { name: 'the trigger semantics', meaning: 'pull_request_target = base context + (by default) fork content: the privilege-boundary violation in one setting' },
          { name: 'the file-SHA detection', meaning: 'privileged trigger + non-base workflow SHA: mechanically unambiguous — the detection that ships with zero noise' },
        ],
        proves: 'The workflow-injection anatomy from audit evidence with platform-dialect hardening',
        doesNotProve: 'That hardening ends the class — new triggers and contexts appear per platform; the untrusted-input rule is the invariant',
        correlateWith: ['the runner egress telemetry', 'the cloud-side token usage (the downstream case)', 'the platform security advisories'],
      },
    ],
    interview: [
      'Explain pull_request_target injection: why does the setting violate the trust boundary?',
      'What is the file-SHA detection and why is its false-positive rate zero?',
      'Explain pull_request_target injection and the file-SHA detection that catches it noise-free.',
    ],
    refs: [
      { label: 'GitHub Actions security documentation (pull_request_target semantics, runner security); equivalent GitLab CI security docs', note: 'the platform-dialect trust models' },
      { label: 'OWASP — CI/CD security risks (Top 10 CI/CD security risks project)', note: 'the attack-class taxonomy' },
    ],
    summary: {
      keyPoints: [
        'The invariant: untrusted input never executes in trusted contexts — every platform dialect is this rule.',
        'pull_request_target = base secrets + fork code: the classic violation; file-SHA detection catches it noise-free.',
        'Pipeline credentials are cloud credentials: actor-context discipline applies; runner egress is the exfil sensor.',
      ],
      next: 'Next: secrets sprawl — keys, tokens and the rotation debt.',
    },
  },

  'cloud-18': {
    intro: 'Secrets are the currency stolen in every case this course has covered — and they sprawl: in code, in pipelines, in env vars, in ticket systems, in documents. This lesson covers the secrets inventory problem, the leak evidence (where and how they escape), and the rotation-debt model that turns scattered exposures into a managed risk.',
    prereqs: ['cloud-17', 'cloud-13'],
    baseline: [
      { context: 'Secrets inventory', normal: 'A secrets inventory (what exists, where, who owns, last rotation); managed secret stores for runtime use', suspicious: 'No inventory (nobody knows what keys exist); secrets in code/config/docs discovered only when they leak; rotation measured in years or "never"', note: 'The inventory question that ends every secrets case: "what else uses this credential?" — answerable only if the inventory exists' },
      { context: 'Leak channels', normal: 'Scanning for secrets in commits/repos/logs operating with low findings-per-week; leaks remediated with rotation (not deletion alone)', suspicious: 'Secrets in build logs (masked-but-present), in ticket attachments, in container images (env layers), in DNS/URLs (basic-auth in endpoints); deletions treated as remediation (the secret lived on in caches, forks, the attacker\'s pocket)', note: 'The deletion fallacy: a leaked secret is compromised forever — rotation is the only remediation; deletion just hides the debt' },
      { context: 'Secret age distribution', normal: 'Rotation ages within policy; managed stores serving runtime use', suspicious: 'Secrets aging past policy with no rotation path; credentials in logs and repos despite scanning', note: 'Age is the risk metric — rotation debt compounds silently until a leak calls it in' },
    ],
    evidence: [
      {
        label: 'The rotation-debt model, applied to a leak', source: 'Program records (synthetic training data)',
        kind: 'other',
        content: `LEAK EVENT: a database credential found committed in a
legacy repo (3 years of history; public until the repo
moved private 8 months ago). [SYNTHETIC DATA]

THE ROTATION-DEBT ASSESSMENT (the structured response):

STEP 1 — exposure math:
  - repo history: the secret existed 3 years; public for
    2.3 of them (any fork/clone holds it forever)
  - usage: the DB accepted it until rotation (so the
    exposure window = until NOW, not until "discovery")
  - blast: the inventory answers "what else uses it" ->
    one other service (which would break on rotation:
    the coupling that postponed rotation, i.e., the DEBT)

STEP 2 — the rotation (the only real remediation):
  - new credential issued; the coupled service updated
    (the debt paid under incident pressure instead of
    maintenance pressure — the debt's nature)
  - old credential: revoked; usage logs reviewed for the
    ENTIRE exposure window (was it used? -> the audit:
    one successful auth from an unknown IP 5 months ago
    -> that becomes a mini-case: what did that access
    touch? bounded by DB audit, resolved: a scanning
    mistake by a partner — documented)

STEP 3 — the debt bookkeeping (the program layer):
  - the secrets inventory gains the leak event, the
    rotation date, the coupling that delayed it
  - the debt metric: secrets with (age > policy) OR
    (known leak + pending rotation) — reported monthly
  - the prevention: commit scanning (pre-push), the
    managed-secret-store migration for the coupled
    service (the structural fix so this debt cannot
    re-form)`,
        fields: [
          { name: 'the exposure-window math', meaning: 'the window runs until ROTATION, not discovery — the phrasing discipline that keeps risk honest' },
          { name: 'the debt framing', meaning: 'rotation postponed by coupling = debt; leaks are debt called in — the model that converts scattered events into managed risk' },
        ],
        proves: 'The rotation-debt model operationalized: exposure math, mandatory rotation, historical-use audit, program bookkeeping',
        doesNotProve: 'That rotation erases history — the old secret\'s PAST use stays investigable; rotation closes the future, audits the past',
        correlateWith: ['the secrets inventory', 'DB/service auth logs for the exposure window', 'the managed-store migration roadmap'],
      },
    ],
    interview: [
      'Why does deletion not remediate a leaked secret — and what does?',
      'Explain rotation debt: how does the model change how the SOC reports secrets risk?',
      'Why is deletion not remediation for a leaked secret, and what is the debt model metric?',
    ],
    refs: [
      { label: 'NIST SP 800-63B (credential lifecycle); OWASP secrets-management guidance', note: 'the lifecycle doctrine' },
      { label: 'CISA/industry guidance on credential hygiene and rotation', note: 'the operational consensus' },
    ],
    summary: {
      keyPoints: [
        'Exposure windows run until rotation, not discovery; deletion is concealment, not remediation.',
        'Rotation debt: coupling-postponed rotations, tracked as a metric, paid under pressure when leaks call them in.',
        'The inventory answers the case-ending question: "what else uses this credential?"',
      ],
      next: 'Next: cloud storage and data exposure — buckets, blobs and shadow IT.',
    },
  },

  'cloud-07': {
    intro: 'Cloud storage exposure is the quiet disaster class: buckets and blobs made public by mistake, access keys over-scoped, shadow-storage spun up outside governance. This lesson covers the exposure patterns, the evidence that distinguishes exposure from breach, and the response math when data may have left.',
    prereqs: ['l2-21', 'cloud-13'],
    baseline: [
      { context: 'Storage access posture', normal: 'Private-by-default with explicit IAM access; public exposure as deliberate, documented exception; access logging on sensitive stores', suspicious: 'Public-read on data-bearing buckets (the classic misconfiguration); wildcard-principal bucket policies; "temporary" public exposure outliving its window; unmonitored stores (access logging off)', note: 'Exposure is a configuration fact; breach is an access fact — the response differs, and conflating them wastes both panic and precision' },
      { context: 'Access-pattern analysis', normal: 'Access from known principals and expected patterns; scraper-shaped bursts absent', suspicious: 'Anonymous-principal access events; access from cloud-VM ranges unrelated to the org; sequential object enumeration (ListObjects then GetObject sweeps); access spikes correlating with public exposure windows', note: 'The exposure→breach question is answered by access records: WHO read WHAT during the exposure window — data events on = answerable; off = the honest gap' },
      { context: 'Storage access patterns', normal: 'Access from known principals at expected rates; logging on sensitive stores', suspicious: 'Anonymous-principal reads; sequential enumeration sweeps; access spikes inside exposure windows', note: 'Exposure is not breach — access records answer the question when logging exists; enable before you need it' },
    ],
    evidence: [
      {
        label: 'The exposure assessment — breach or not?', source: 'Case worklog (synthetic training data)',
        kind: 'cloudtrail',
        content: `EVENT: "finance-reports" bucket found public-read
(exposure duration: unknown — created by a 2024 migration
"quick fix"; BlockPublicAccess was OFF at account level
until this week's audit). [SYNTHETIC DATA]

THE ASSESSMENT (exposure ≠ breach, proven either way):

STEP 1 — bound the exposure window:
  access logs (S3 server access logging: ON, retained 2y)
  -> the bucket accepted anonymous reads from 2024-06-14
     (config event in CloudTrail: PutBucketAcl with
     public-read grant, caller: the migration role)

STEP 2 — was it ACCESSED anonymously?
  anonymous access in the window: 3 request patterns:
   a) 2024-06-14: the migration's own verification curl
      (source: our office range — self-check, benign)
   b) 2025-09-30: 14 requests, sequential object listing
      then 11 GETs, source: cloud-VM range, user-agent:
      a known scanner — CONTENT READ: the breach fact
   c) 2026-03-02 (last week): 2 GETs, source: residential
      ASN — content read: the second breach fact

STEP 3 — what did the reads touch?
  pattern (b): 11 objects — all in /public-mirror/
    (the migration's staged-for-publicity subset)
  pattern (c): 2 objects — /internal/Q3-summary.pdf and
    /internal/draft-board-deck.pptx  ← SENSITIVE

THE FINDING (the honest split):
  EXPOSURE: 21 months (config evidence).
  BREACH: YES, twice — pattern (c) read 2 sensitive
  documents (data-event evidence, named objects,
  timestamps, source ASN).
  Remediation: BlockPublicAccess on; the 2 documents'
  classification review; notification assessment for the
  board-deck exposure (counsel engaged with THIS evidence
  — names, times, sources, not speculation).`,
        fields: [
          { name: 'the three-pattern analysis', meaning: 'self-check (benign), scanner (partial), targeted reads (sensitive): the access-log taxonomy that answers breach questions' },
          { name: 'the finding split', meaning: 'exposure duration AND breach facts stated separately with their distinct evidence — the format counsel needs' },
        ],
        proves: 'The exposure-vs-breach assessment with named-object evidence and notification-ready output',
        doesNotProve: 'What happened to documents after reading (downstream reality) — notification assessments state that boundary too',
        correlateWith: ['the access-log retention (2y saved this case)', 'the document classification inventory', 'counsel\'s notification framework'],
      },
    ],
    interview: [
      'How do you prove breach (or its absence) for a publicly-exposed bucket? What evidence answers it?',
      'Why must exposure and breach findings be stated separately?',
      'How do you prove breach-or-not for an exposed bucket? Name the access-pattern taxonomy.',
    ],
    refs: [
      { label: 'AWS S3 server access logging / BlockPublicAccess documentation; Azure blob logging equivalents', note: 'the evidence and control semantics' },
      { label: 'CISA guidance on cloud storage exposure and response', note: 'the public-sector response doctrine' },
    ],
    summary: {
      keyPoints: [
        'Exposure is configuration; breach is access — separate findings, separate evidence.',
        'Access-log patterns (self-check/scanner/targeted) answer the breach question when data events exist.',
        'BlockPublicAccess account-wide; access logging on sensitive stores is the breach-answerability control.',
      ],
      next: 'Next: hybrid identity attack paths — AD to Entra and back.',
    },
  },

  'cloud-08': {
    intro: 'Hybrid estates chain on-prem AD to cloud Entra — and the chain cuts both ways: compromise AD and you reach the cloud; compromise the sync, and you own both. This lesson covers the hybrid attack paths (sync accounts, pass-through auth, seamless SSO, the trust fabric) and their investigation evidence.',
    prereqs: ['l2-07', 'cloud-02'],
    baseline: [
      { context: 'Sync infrastructure health', normal: 'Entra Connect on dedicated servers, its MSOL/sync accounts tightly scoped and monitored; sync activity on schedule', suspicious: 'Sync-account logins outside the sync servers; configuration changes to sync rules (filtering, writeback) outside change control; the sync server itself compromised (the crown-jewel pivot: AD identity control → cloud identity control)', note: 'The sync account is the hybrid spine: it can write cloud identity — treat its compromise as the domain-tier-0 event it is' },
      { context: 'Cross-domain trust paths', normal: 'Federation/pass-through configured per design; seamless SSO within expected flows; no unexpected trust modifications', suspicious: 'Federation trust modifications (new signing certs = Golden-SAML-class persistence); pass-through auth agents installed on unexpected hosts; AD→cloud group writeback escalating cloud roles', note: 'Each hybrid mechanism is a bridge with its own attack surface: federation tokens (forge with the signing key), PTA agents (intercept at auth), writeback (privilege escalation into cloud)' },
      { context: 'Sync infrastructure activity', normal: 'Sync accounts authenticating only from sync servers; writeback scope matching design', suspicious: 'Sync-account logins off the dedicated servers; federation trust changes outside change control', note: 'The sync account is tier-0 — its activity anywhere else is a crown-jewel event' },
    ],
    evidence: [
      {
        label: 'The hybrid attack-path map, with the evidence per path', source: 'Program reference (synthetic training data)',
        kind: 'other',
        content: `HYBRID ATTACK PATHS — map + evidence [SYNTHETIC REFERENCE]

PATH 1 — AD compromise → cloud (via sync writeback):
  attack: domain-admin-level AD attacker modifies the
    group that writeback-syncs to a cloud-privileged role
  evidence: AD 4728-family events on the writeback-scoped
    group (DC logs) + Entra audit: role assignment sourced
    from "synced from on-prem" (the join proving the path)
  control: the writeback scope is tier-0; alert on ANY
    membership change in it

PATH 2 — Sync account theft → cloud identity control:
  attack: the MSOL_/sync credential stolen (it holds
    directory write rights cloud-side)
  evidence: logons for the sync account OFF the sync
    servers (4624 + source) + cloud-side: identity changes
    (password resets, MFA re-registrations) authored by
    the sync identity outside sync windows
  control: sync account logon restricted to sync servers;
    its cloud actions monitored as a privileged identity

PATH 3 — PTA agent abuse → credential interception:
  attack: pass-through auth agent installed/compromised
    on an attacker-chosen host: cloud auths flow through
    it (credential interception point)
  evidence: PTA agent installations (cloud audit) matched
    against the sanctioned server list; auth flows
    routing through unexpected agents (the trace)
  control: agent installation alerts; agents only on
    dedicated, tiered servers

PATH 4 — Federation trust forgery (Golden-SAML-class):
  attack: the token-signing certificate stolen/compromised
    → forged tokens valid cloud-side without any cloud
    logon at all
  evidence: the absence IS the signature — cloud activity
    for a user with NO matching sign-in log entries
    (the silent-auth anomaly), plus cert-store access on
    the federation server (ADFS-side)
  control: token-signing cert protection at the ADFS tier;
    the no-signin-activity detection (activity without
    authentication) — deployed from this reference

THE MAP'S LESSON: every bridge is bidirectional and every
  bridge has its own evidence family. Hybrid hunting =
  watching the bridges, not just the shores.`,
        fields: [
          { name: 'path 4\'s absence-signature', meaning: 'activity WITHOUT authentication: the forged-token tell — a detection built on missing evidence, deliberately' },
          { name: 'the closing lesson', meaning: 'bridges-not-shores: the hybrid hunter\'s mental model in one line' },
        ],
        proves: 'The four hybrid attack paths with per-path evidence and controls — the reference for estate-scale hunting',
        doesNotProve: 'That the four paths are exhaustive — cloud Kerberos trust and future mechanisms extend the map; the structure holds',
        correlateWith: ['the tier model extended to hybrid (sync = tier-0)', 'federation server hardening', 'the no-signin-activity detection'],
      },
    ],
    interview: [
      'Walk the four hybrid attack paths and their evidence families.',
      'Why is "cloud activity with no sign-in log" a high-severity signature?',
      'Where does the sync account sit in the tier model, and why?',
    ],
    refs: [
      { label: 'Microsoft — Entra Connect architecture, PTA, seamless SSO documentation', note: 'the bridge mechanics' },
      { label: 'Public Golden-SAML research (CyberArk, 2017) and ADFS-attack literature', note: 'the path-4 attack class, from its discoverers' },
    ],
    summary: {
      keyPoints: [
        'Four paths: writeback escalation, sync-account theft, PTA interception, federation forgery — each with its evidence family.',
        'Forged tokens show activity without authentication: the absence-signature detection.',
        'Sync infrastructure is tier-0: its accounts, servers and configurations get domain-controller-grade scrutiny.',
      ],
      next: 'You have completed CLOUD-401. DET-401 and CTI-401 complete the specialist set.',
    },
  },
}
