// ============================================================
// BlueTeamDeck SOC Simulator — v177 lesson-ladder upgrade payload.
//
// The v177 basic→advanced audit found four lessons published
// WITHOUT the Academy 5.0 enrichment overlay (l1q-01/02 from
// the m17 splice, gcpu-01/02 from the GCP expansion): no intro,
// no prerequisite chain, no interview prep — the full-dimension
// ladder every other lesson of the seven courses carries. This
// file authors exactly those missing dimensions, applied as an
// overlay in academy-curriculum.ts right after the wave merge
// (same merge pattern, same typo guards).
//
// The overlay deliberately matches the authored depth of the
// existing entries: intro (the on-shift problem the lesson
// solves), prereqs (the course-internal chain), baseline rows,
// evidence artifacts, interview questions at the lesson's level,
// authoritative references, and the structured summary.
// All artifacts are SYNTHETIC TRAINING DATA; public addresses
// use RFC 5737 documentation ranges, internal use RFC 1918.
// ============================================================

import type { TrackEnrichment } from '../academy-enrich'

/** SOC-101 — the m17 daily-operations lessons (l1q-01/02). */
export const L1_LADDER_ENRICH: TrackEnrichment = {
  'l1q-01': {
    intro: 'Every skill this course built assumed one alert at a time; a real shift hands you fourteen at 07:55, correlated, aged, and half-explained by a handover you have not read yet. This lesson is where the individual crafts become a queue discipline: ordering by severity, decay and blast radius, batching correlated tickets into campaigns, and ending the day with dispositions a metric can actually use.',
    prereqs: ['l1-01', 'l1-19'],
    baseline: [
      { context: 'Queue ordering at shift start', normal: 'Handover read first; remainder ordered by severity/decay/radius; pre-explained items watched, not re-worked', suspicious: 'Oldest-first or loudest-first working; settled items re-investigated because the handover was skipped', note: 'Arrival order has nothing to do with case value — the ranking decision is the first triage act' },
      { context: 'Correlated tickets', normal: 'Near-identical alerts recognized as one campaign: one investigation, N linked dispositions, purge-and-block once', suspicious: 'N similar alerts worked as N separate investigations, or closed as duplicates with no shared evidence package', note: 'The count says volume; the correlation says how many cases it really is' },
      { context: 'Stuck-case handling', normal: '15 minutes without progress → park with reason + re-trigger condition, rotate to next case', suspicious: 'One case eating a morning; silent deprioritization with no note', note: 'A parked case with a sentence survives the shift; a silently skipped one re-arrives as a stranger' },
    ],
    evidence: [
      {
        label: 'The 07:55 queue, as the L1 received it', source: 'SOC queue export (synthetic training data)',
        kind: 'other',
        content: `OPEN QUEUE @ 07:55 — 14 items [SYNTHETIC]

09× phishing reports  subject "benefits enrollment"
    sender dom reg 4 days ago; same decoded QR →
    same redirect host 203.0.113.9
01× "suspicious DNS volume" (night-shift holdover,
    note: held for sensor check; volume flat)
02× failed-login storm  jump host — handover:
    "expected, vendor push window until 09:30"
01× EDR behavioral     WKS-FIN-12  excel.exe →
    powershell -enc 07:41, Temp write, 1 conn
    203.0.113.99:443
01× DLP               4 MB source code → personal
    cloud storage, user a.chen

HANDOVER (read at 07:58): vendor window; DNS holdover
note; watch-item "if volume doubles, escalate".`,
        fields: [
          { name: 'the handover lines', meaning: 'two of fourteen pre-explained and one watch trigger — the document is a triage input, not paperwork' },
          { name: 'the nine-report cluster', meaning: 'same sender/same lure/same redirect — one campaign with nine linked dispositions' },
          { name: 'the 07:41 spawn chain', meaning: 'live-adversary shape, evidence decaying as the host runs — the severity/decay winner' },
        ],
        proves: 'Queue hygiene is a ranking discipline the evidence itself supports: pre-explained, correlated, decaying — three different triage decisions in one glance',
        doesNotProve: 'Any single verdict — the EDR chain still needs bounding and the DLP still needs its loop closed; ordering is triage, not conclusion',
        correlateWith: ['the gateway recipient list for the campaign', 'the EDR host timeline for the behavioral case'],
      },
    ],
    interview: [
      'Walk me through ordering a 14-alert queue where two items are pre-explained by the handover and nine are one phishing campaign.',
      'Severity, decay, blast radius — define each and give the ranking of a live EDR detection versus a completed 4 MB exfil versus vendor-window logins.',
      'A case hits 15 minutes with no progress. What exactly do you write down before rotating?',
    ],
    refs: [
      { label: 'SOC - Security Operations Center metrics and KPIs (SOC-CMM / industry references)', note: 'queue health as a measurable, not a feeling' },
      { label: 'MITRE ATT&CK — Deception and Defender-focused guidance', note: 'the defender-side trade-craft framing of triage order' },
    ],
    summary: {
      keyPoints: [
        'Read the handover before the queue: pre-explained items are watched, never re-worked.',
        'Order by severity, decay and blast radius — never arrival order or loudness.',
        'Nine correlated tickets are one campaign with one evidence package and nine linked dispositions.',
        'Timebox the stuck, log the skipped, close the loop with every reporter.',
      ],
      next: 'Next: tool handling and ticket discipline — keeping the evidence admissible while the queue runs.',
    },
  },

  'l1q-02': {
    intro: 'The second half of the L1 working day is about what your hands do to evidence: read-only first, change-with-ticket, verify after — because every SOC tool can destroy the case as easily as build it. This lesson carries the ticket discipline that survives audit, the cognitive-load habits that survive a shift, and the 2026 truth that the SOC\'s own tooling is attack surface: tamper alerts outrank content alerts.',
    prereqs: ['l1q-01', 'l1-02'],
    baseline: [
      { context: 'First-pass actions on a host', normal: 'Read-only queries, timelines and lookups; any action waits for its ticket', suspicious: 'Isolation, resets or cleanup inside minute one, ticket written afterwards (or never)', note: 'Evidence destroyed in minute one is evidence L2 never receives' },
      { context: 'Detection-rule changes', normal: 'Every disable/enable rides the tuning process: reason, duration, approver, FP-evidence attached', suspicious: 'Console clicks between colleagues; rules disabled socially and never re-enabled', note: 'Blind spots created outside process are the ones nobody documents until the incident walks through them' },
      { context: 'EDR agent health', normal: 'Tamper-protection events triaged top-of-queue, agent state verified against the console claim', suspicious: 'Tamper alerts dismissed as tool noise; "contained" status trusted while the agent is under attack', note: 'When the detection layer is the target, nothing it reports is trustworthy until the tamper case is closed' },
    ],
    evidence: [
      {
        label: 'The 14:20 triple-event, as the ticket saw it', source: 'SOC ticket excerpt (synthetic training data)',
        kind: 'other',
        content: `14:20 TUESDAY — three simultaneous [SYNTHETIC]

T1 EDR behavioral  WKS-FIN-12: flagged spawn chain,
   no persistence writes yet, 1 outbound conn
T2 EDR TAMPER      WKS-OPS-07: "service restart attempted
   14:18", agent state: protected
T3 COLLEAGUE REQUEST (verbal): "disable that noisy rule
   you don't recognize — just for today"

ORDER CHOSEN: T2 first (visibility under attack),
T1 read-only pass then contained with ticket, T3
redirected to the tuning queue with FP-evidence.

ACTIONS + VERIFICATION LEDGER:
  14:26 T2 raised P2, EDR-admin channel copied,
        host + timestamps pasted
  14:33 T1 evidence pasted (process tree, net rows)
  14:35 T1 isolate executed — ticket: UTC time,
        heartbeat change CONFIRMED (verify-after)
  14:41 T3 reply sent: rule explanation offered,
        FP-reason evidence written to tuning queue`,
        fields: [
          { name: 'the 14:18 service-restart attempt', meaning: 'the tamper tell — attacker probing the sensing layer before the payload story' },
          { name: 'the verify-after ledger', meaning: 'every action paired with its confirmation heartbeat — the difference between contained and contained-and-verified' },
          { name: 'the tuning-queue redirect', meaning: 'the socially-requested disable became documented detection-engineering work instead of an untracked blind spot' },
        ],
        proves: 'Tool handling is evidence handling: the action/verification ledger is the case\'s spine and the audit trail in one artifact',
        doesNotProve: 'That the tamper attempt was hostile rather than a misconfigured admin script — the P2 carries exactly that open question to the endpoint team',
        correlateWith: ['the EDR admin-channel response on the P2', 'the tuning queue\'s FP-reason evidence item'],
      },
    ],
    interview: [
      'A colleague asks you to "quickly disable" a detection rule you do not recognize. What do you do — and why is the console the wrong place for that answer?',
      'An EDR tamper-protection alert fires while you are mid-case on something else. Where does it rank and what does it change about everything the console tells you?',
      'Walk me through read-only first, change-with-ticket, verify after — and the failure each rule prevents.',
    ],
    refs: [
      { label: 'NIST SP 800-86 — Guide to Integrating Forensic Techniques into Incident Response', note: 'evidence-handling discipline as process, not folklore' },
      { label: 'CISA — Enhancing Resilience: EDR Tamper-Defense guidance', note: 'the watcher-being-watched pattern in current practice' },
    ],
    summary: {
      keyPoints: [
        'Read-only first, change-with-ticket, verify after — the threefold rule that keeps evidence admissible.',
        'Tamper alerts outrank content alerts: an agent under attack makes every console claim provisional.',
        'Rule changes ride the tuning process with FP-reason evidence; console clicks between friends create undocumented blind spots.',
        'The two-minute note rule and the fifteen-minute help threshold are professional norms, not weakness.',
      ],
      next: 'The L1 craft is complete — SOC-201 turns it into investigation at depth.',
    },
  },
}

/** CLOUD-401 — the GCP expansion lessons (gcpu-01/02). */
export const GCP_LADDER_ENRICH: TrackEnrichment = {
  'gcpu-01': {
    intro: 'CLOUD-401 built its evidence chain on Entra and AWS; real 2026 estates are three-cloud, and a GCP case arrives with its own audit contract: Admin Activity always-on and free, Data Access opt-in and metered — which means "no events" is a coverage statement, not an all-clear. This lesson ports the plane-reading craft to Google\'s two-plane audit log, closing the coverage gap the platform review flagged.',
    prereqs: ['cloud-01', 'cloud-02'],
    baseline: [
      { context: 'Data Access logging posture', normal: 'Enrolled on the data services that matter (GCS, BigQuery, Secrets) with cost windows known; coverage documented per service', suspicious: 'Only the famous services enrolled; Secrets/Spanner default-off discovered mid-case', note: 'The absence of DATA_READ lines is evidence about logging, not about activity' },
      { context: 'Query scope on a GCP case', normal: 'Organization-level aggregation as the first stop; project views only for scoped follow-ups', suspicious: 'Project-level queries as the whole investigation — cross-project actions invisible by construction', note: 'The org-level view is the only complete one; arrange the access in peacetime' },
      { context: 'Principal reading', normal: 'The event principal unwound one hop up (who could mint its tokens) before any attribution is written', suspicious: 'The SA in the log named as the attacker in the case file', note: 'A service account is a costume — the delegation fields say who wore it' },
    ],
    evidence: [
      {
        label: 'The 02:41 Secret read, two planes joined', source: 'Cloud Audit Logs excerpt (synthetic training data)',
        kind: 'other',
        content: `LOG 1 — DATA_READ (secrets.googleapis.com) [SYNTHETIC]
  ts 02:41:07Z
  principal: ci-runner@build-prod.iam
  resource: secrets/prod-db-creds/versions/2
  methodName: secrets.get
  callerIP: 203.0.113.77  (cloud-host ASN — NOT the CI
    runner subnet 10.0.8.0/22)

LOG 2 — ADMIN_ACTIVITY (iam) 11 days prior
  principal: user j.reyes (off-hours, no change ticket)
  methodName: iam.serviceAccounts.update
  protoPayload setIamPolicy DIFF:
    before: secretAccessor on 2 secrets
    after : secretAccessor on WHOLE PROJECT
    (scope change — the actual incident)

LOG 3 — org-aggregated sweep, ci-runner, 48h
  3 reads total (2 test secrets benign in-window
  + prod-db-creds), no writes, no further IAM
  COVERAGE NOTE: Spanner never enrolled for
  DATA_READ — reads of that shape are invisible`,
        fields: [
          { name: 'the caller-IP mismatch', meaning: 'the geometry finding — an SA acting from infrastructure it never runs from' },
          { name: 'the setIamPolicy diff', meaning: 'the persistence/scope change in one readable before-after line — the GCP analogue of the consent-grant finding' },
          { name: 'the coverage note', meaning: 'the honest boundary of the blast-radius claim, stated in the deliverable itself' },
        ],
        proves: 'The two-plane method: Data Access found the read, Admin Activity found the scope change that made it possible, org-level aggregation bounded the radius',
        doesNotProve: 'Anything about Spanner-shaped reads — an unenrolled service is invisible by construction, and the case file says so out loud',
        correlateWith: ['the j.reyes sign-in geometry (cloud-02 craft)', 'the CI runner schedule for the in-window baseline'],
      },
    ],
    interview: [
      'GCP Admin Activity versus Data Access: what does each cost, what is on by default, and what does "no Data Access events found" actually prove?',
      'A service account reads a Secret at 02:41 from a caller IP it never uses. Name your first three queries and the log type each rides on.',
      'Why is the organization-level aggregated view the only complete one — and what does that mean for how a SOC arranges its GCP access in peacetime?',
    ],
    refs: [
      { label: 'Google Cloud — Cloud Audit Logs documentation (Admin Activity vs Data Access)', note: 'the two-plane contract from the source' },
      { label: 'Google Cloud — IAM audit logging configuration', note: 'enrollment, retention (400d), and the org-level aggregation view' },
    ],
    summary: {
      keyPoints: [
        'Two planes: Admin Activity (always-on, free, 400 days) and Data Access (opt-in, metered) — check the enrollment before reading absence.',
        'The five join keys: logName, resource, principal, methodName, caller IP — the same five-tuple habit this course built everywhere.',
        'The setIamPolicy diff in the protoPayload is the scope-change evidence — persistence cases live there.',
        'State the audit trail\'s own coverage in the case file; "no events" on an unenrolled service is a coverage statement.',
      ],
      next: 'Next: GCP identity abuse — service accounts, impersonation chains and the dormant-SA hunt.',
    },
  },

  'gcpu-02': {
    intro: 'GCP cases end at identity: the principal in the log is usually a service account, and the case is not closed until the chain is unwound — who minted the SA\'s token, who triggered that minter, and which human session started it. This lesson carries the impersonation-chain craft, the setIamPolicy-diff persistence reading, and the two scheduled hunts (dormant SAs, key sprawl) that shrink the surface before the incident instead of after.',
    prereqs: ['gcpu-01', 'cloud-09'],
    baseline: [
      { context: 'Service-account activity', normal: 'SAs acting on schedules from their own runner ranges; token mints traceable to workflow triggers with owners', suspicious: 'A dormant SA\'s first action in months; SA activity from caller IPs outside every range it runs from', note: 'SAs have no impossible-travel — geometry (IP/range mismatch) and cadence (resurrection) are the tells' },
      { context: 'Token-creator rights', normal: 'tokenCreator scoped to the exact SAs a pipeline needs, inventoried and reviewable', suspicious: 'Broad tokenCreator on privileged SAs — the one-hop costume factory for any foothold', note: 'Every surprising SA action deserves the look-one-hop-up question: who could mint its tokens this hour?' },
      { context: 'SA key inventory', normal: 'User-managed keys under 90 days old with usage history; workloads on workload-identity federation', suspicious: '14-month-old unused keys, keys in repos/CI variables, Owner-role bindings on non-human principals', note: 'A key that never authenticated still authenticates — key-sprawl is latent access, not hygiene trivia' },
    ],
    evidence: [
      {
        label: 'The four-hop resurrection chain, unwound', source: 'Multi-log reconstruction (synthetic training data)',
        kind: 'other',
        content: `CHAIN — legacy-etl@data-prod (dormant 6mo) [SYNTHETIC]

HOP 1  DATA_READ bigquery.jobs.query  04:12:33Z
       principal: legacy-etl@data-prod
       callerIP: 192.0.2.200 (subnet decommissioned
       WITH the ETL runner — infra that no longer exists)

HOP 2  token mint — ADMIN_ACTIVITY auth data
       minted by: build-deploy@ci-prod
       (tokenCreator on legacy-etl)

HOP 3  workflow trigger — CI event log
       build-deploy acted 40s earlier, runner IP
       in-range; trigger = pull-request merge

HOP 4  the human — Entra sign-ins (cloud-02 craft)
       PR author session geometry matches the
       replayed-session shape (20-min gap, same
       device, IP jump)

CONTAINMENT ORDER (top of chain first):
  1 revoke human sessions       (the mint source)
  2 remove tokenCreator right   (the hop factory)
  3 strip legacy-etl bindings    (dormant → delete)
  4 rotate what the query touched`,
        fields: [
          { name: 'hop 2\'s authorization data', meaning: 'the delegation fields that prevent writing "the SA did it" in a case file' },
          { name: 'the containment order', meaning: 'containing the visible SA leaves the factory running — topology decides the sequence' },
          { name: 'the 04:12:33 callerIP', meaning: 'resurrection geometry: an identity acting from infrastructure that no longer exists' },
        ],
        proves: 'Every hop of an impersonation chain is in the logs — cloud audit, CI events and identity sign-ins join into one timeline when unwound hop by hop',
        doesNotProve: 'Initial access detail beyond the session-geometry match — the full foothold story is the identity team\'s case, handed off with the chain documented',
        correlateWith: ['the PR author\'s sign-in geometry', 'the dormant-SA hunt list this alert originated from'],
      },
    ],
    interview: [
      'A dormant service account with live production bindings just ran its first action in six months. Walk me through the unwind — what do you pull, in what order, and why does the containment start at the human?',
      'What is a setIamPolicy diff, where does it live, and why is it the persistence finding on GCP?',
      'Name the two scheduled hunts every GCP estate needs and what each produces as work orders.',
    ],
    refs: [
      { label: 'Google Cloud — Service account impersonation and token creation (iam.serviceAccounts.getAccessToken)', note: 'the delegation mechanics the unwinding reads' },
      { label: 'Google Cloud — Workload Identity Federation documentation', note: 'the short-lived-token world and its theft/replay shape' },
      { label: 'MITRE ATT&CK T1078.004 (Cloud Accounts) / T1098 (Account Manipulation)', note: 'the chain mapped to the standard language interviews expect' },
    ],
    summary: {
      keyPoints: [
        'A service account is a user you cannot phone — identity reflexes apply, human timing tells do not.',
        'Unwind the chain past the visible principal: delegation fields name the token minter; CI events name the trigger; sign-in geometry names the human.',
        'The setIamPolicy before/after diff is the scope-change evidence — persistence lives there.',
        'Dormant-SA and key-sprawl hunts run on a schedule and output work orders, not findings reports.',
      ],
      next: 'The cloud-identity discipline is one craft across three providers. DET-401 turns to building the detections that catch these chains.',
    },
  },
}
