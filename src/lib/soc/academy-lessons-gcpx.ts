// ============================================================
// BlueTeamDeck SOC Simulator — v152 S1: GCP investigations module (2 lessons).
// The platform review found Google Cloud taught nowhere at lesson
// depth in CLOUD-401 (S1: "audit logging — Admin Activity vs Data
// Access events — and identity abuse — IAM bindings, service
// accounts, workload identity — are the natural pair"). This
// module carries exactly that pair with the full lesson arc.
// All evidence artifacts are SYNTHETIC TRAINING DATA; public
// addresses use RFC 5737 documentation ranges.
// ============================================================

import type { TrackLesson } from './academy-types'
import type { QuizBankEntry } from './academy-quiz-types'

/** GCP audit logging: the two planes and what each proves. */
export const GCPU_01: TrackLesson = {
  id: 'gcpu-01',
  title: 'GCP audit logging for investigators: Admin Activity versus Data Access',
  mins: 16,
  objectives: [
    'Read Google Cloud audit logs as two planes: Admin Activity (always-on, free) and Data Access (opt-in, sensitive, expensive).',
    'Map the four log types — ADMIN_ACTIVITY, DATA_READ, DATA_WRITE, DATA_READ_MASKED — to what each can and cannot prove in a case.',
    'Query Cloud Audit Logs like a SOC analyst: project-level vs organization-level aggregation, the org-level view as the only complete one.',
    'Investigate with the GCP evidence chain: logName/resource, the principal, the method verb, and the caller IP as the join keys.',
    'State the coverage gaps honestly: disabled Data Access logs, folder-level blind spots, and what "no logs found" really means.',
  ],
  sections: [
    { h: 'The two planes: Admin Activity and Data Access', md: `Google Cloud's audit trail splits by what was touched, not by severity. **Admin Activity events** record every control-plane mutation — IAM changes, firewall edits, service-account key creation, storage-config writes — and they are ALWAYS ON, RETAINED 400 DAYS, and FREE. **Data Access events** record reads and writes of data itself — a GCS object fetched, a BigQuery row read, a Secret accessed — and they are DISABLED BY DEFAULT except for some public data shapes, must be enabled per service, and cost money at volume. The SOC implication is sharp: on a GCP case you will always see who changed the locks (Admin Activity) but you will only see who looked through the door if someone paid for the logging beforehand. An empty Data Access result is not an absence of activity — it is a coverage statement.` },
    { h: 'The four log types and their investigative weight', md: `Four log types carry the planes. **ADMIN_ACTIVITY** — control-plane verbs: serviceAccounts.create, iam.serviceAccounts.update, firewalls.patch. Your go-to for "who changed what". **DATA_READ** — storage.objects.get, bigquery.jobs.query results, secrets access. The credential-theft detector: DATA_READ on a Secret by an unexpected principal is the GCP-shaped version of the password-file read. **DATA_WRITE** — writes to data: object overwrite, dataset mutation. Tampering and staging evidence. **DATA_READ_MASKED** — the "derived/dual view" pattern: shared or derived data whose reads are logged masked — rare but real in analytics estates. The triage reflex: mutation questions go to ADMIN_ACTIVITY first, disclosure questions to DATA_READ, integrity questions to DATA_WRITE.` },
    { h: 'Where the logs live: project, folder, organization', md: `The aggregation hierarchy decides what your query even sees. Project-level audit logs are cheap to query but blind outside the project. **Organization-level aggregation is the only complete view** — the aggregated *_required cloudaudit.googleapis.com logs at org scope — and it is where every serious investigation starts. The catch: it needs Organization Viewer (roles/viewer at org) or the audit-viewer binding, so a SOC that never arranged its own access will spend its first hour fighting IAM on the way to the logs. Get the org-level view arranged in peacetime; the incident is not the moment to discover nobody can see past their own project.` },
    { h: 'The join keys: reading a log entry like an analyst', md: `Every Cloud Audit Log entry carries the same five fields that do the joining. **logName** — the project and log type (which plane you are on). **resource** — type + labels (gcs bucket, project, instance): the WHAT. **principal** — the actor identity: user, service account, or agent: the WHO (but an SA acting for a user via impersonation chains needs the delegation fields to unwind). **methodName** — the verb: create/get/list/patch/setIamPolicy: the ACTION. **caller IP** — the FROM (a residential ASN at 03:00 is the same finding it is everywhere else in this course). The L1 habit transfers intact: time, actor, resource, verb, source — the five-tuple of the cloud audit plane.` },
    { h: 'The GCP evidence chain, walked', md: `The chain the lessons before built for Entra and AWS, on Google's shapes: a suspicious **DATA_READ** on a Secret by a service account (the credential-access finding) → the **ADMIN_ACTIVITY** event showing who granted that SA its current bindings (the persistence) → the **setIamPolicy** with the before/after bindings diff in the protoPayload (the scope change) → the org-level query for every action that principal took in the window (the blast radius) → the caller-IP pattern across all of it (the geometry). Same spine as every identity case in this course: read → grant → radius → geometry — only the log names and verbs change.` },
    { h: '2026 reality check', md: `GCP audit logging matured fast: 400-day retention is the default, org-level aggregation is stable, and log-masking behavior keeps tightening. But the 2026 estates keep growing the same blind spot: Data Access logging enabled on GCS and BigQuery (the famous, well-publicized ones) while Secrets, Spanner, and workloads stay default-off — an attacker who reads your service-account keys from a mis-scoped Secret produces zero Data Access log lines if that service was never enrolled. The SOC's audit of its own audit coverage is now a quarterly task, and the coverage statement belongs in the case file whenever "no data access events found" appears.`,
    },
  ],
  tips: [
    'Admin Activity logs are free, always on, 400-day retention — check them FIRST on every GCP case before assuming you need anything else.',
    '"No Data Access events found" is a coverage statement, not an all-clear — verify the service was enrolled before you write it.',
    'Arrange org-level audit-viewer access in peacetime; discovering the IAM gap mid-incident is an hour you do not have.',
  ],
  worked: {
    scenario: `An alert fires at 02:40: a service account read a Secret named prod-db-creds, and the reading does not match any deployment window. You hold org-level audit access and one hour before the escalation decision.`,
    steps: [
      { action: 'Confirm the read from the Data Access plane', detail: 'The DATA_READ entry: secrets.googleapis.com/projects/prod/secrets/prod-db-creds/versions/2 accessed by SA "ci-runner@build-prod" — methodName secrets.get, caller IP 203.0.113.77 (a cloud-host range, not the CI runner subnet). The timestamp 02:41:07Z sits outside every change window. This is the credential-access finding; the question is whether the SA was always this scoping or recently re-scoped.' },
      { action: 'Pull the Admin Activity history for that service account', detail: 'ADMIN_ACTIVITY events for the SA: created 14 months ago; last iam.serviceAccounts.update 11 days ago — protoPayload shows a binding change: the SA gained roles/secretAccessor on the whole project instead of the two secrets it had before. The diff in setIamPolicy is the scope change; the actor of that change is user j.reyes (a real engineer, off-hours, no change ticket).' },
      { action: `Unwind the actor: legitimate change or coerced account`, detail: `j.reyes` },
      { action: `Bound the blast radius at org level`, detail: `Org-aggregated query for every action by ci-runner@build-prod in 48h: 3 reads (2 test secrets — benign, in-window — plus prod-db-creds), no writes, no further IAM changes. The SA is scoped to the project; no cross-project actions. Blast radius stated: one secret read, no propagation — with the caveat that the DATA_READ coverage for Spanner was never enabled, so reads of that shape are invisible by construction.` },
      { action: `Write it up with the coverage statement`, detail: `Case notes: credential access via over-scoped SA (timeline + binding diff), IAM change via replayed session (geometry evidence, 20-minute gap), blast radius bounded at 3 reads with one honest coverage caveat (Spanner unenrolled). Recommended containment: rotate the secret NOW, revert the binding, revoke j.reyes' sessions. Every claim names its log type — and the one thing the logs cannot see is said out loud.` },
    ],
    verdict: `The case demonstrates the two-plane method: Data Access found the read, Admin Activity found the scope change that made it possible, and org-level aggregation bounded the radius. The join keys worked exactly like the identity logs this course built — principal, verb, resource, time, caller — with one twist the file states plainly: the "who" was a service account whose permissions were recently changed by a compromised human, so the unwind had to cross planes (cloud audit → identity) to complete. The coverage caveat (Spanner unenrolled) is part of the deliverable: a GCP investigation that does not state what its logging never saw is not finished.`,
  },
  mistakes: [
    'Treating "no Data Access events" as an all-clear — if the service was never enrolled for Data Access logging, the absence is a coverage hole, not evidence of innocence.',
    'Querying only the project-level view — the aggregated organization view is the only complete one; project queries miss cross-project and org-level actions.',
    'Reading the principal as the end of the attribution chain — service accounts act for users through impersonation; the delegation fields unwind the true actor.',
    'Skipping the setIamPolicy diff — the before/after bindings in the protoPayload are where scope changes (the actual incident) live.',
  ],
  practice: {
    guided: 'From the worked case, extract the five join fields (logName, resource, principal, method, caller IP) for the three key events — the DATA_READ, the setIamPolicy, and the org-level sweep — and write the one-paragraph summary a manager can act on, naming each claim\'s log type.',
    challenge: `You get an org-level alert: 400 storage.objects.get calls in 10 minutes on one bucket by a user you do not recognize, caller IPs from three countries. Without an answer key: decide the log types you would pull, name the two questions that separate exfiltration from a sync tool, write the coverage statement your notes must carry, and list the containment actions in order — with the one you must NOT do first (hint: what does deleting the user destroy?).`,
  },
  takeaway: 'GCP audit logging is two planes with two contracts: Admin Activity always watches the control plane (free, 400 days), Data Access watches the data plane only where someone enrolled it and paid. The investigative craft is the same five-tuple habit this course built everywhere — time, actor, resource, verb, source — plus one GCP-specific discipline: state the coverage of the audit trail itself, because "no events" on an unenrolled service is a coverage statement wearing an all-clear costume.',
  killChain: ['Exploitation', 'Command and Control'],
}

/** GCP identity abuse: service accounts, bindings and workload identity. */
export const GCPU_02: TrackLesson = {
  id: 'gcpu-02',
  title: 'GCP identity abuse: service accounts, IAM bindings and workload identity',
  mins: 16,
  objectives: [
    'Treat GCP service accounts as the IAM principals they are — and read their abuse patterns (key sprawl, impersonation chains, dormant SAs).',
    'Read the binding model: primitive roles, predefined roles, and the setIamPolicy diff as the scope-change evidence.',
    'Detect service-account impersonation chains: who acted as whom, and how the delegation chain unwinds to a human.',
    'Investigate Workload Identity and the metadata-server token path: where workload tokens are minted, stolen and replayed.',
    'Run the dormant-SA hunt and the key-sprawl audit that GCP estates actually need on a schedule.',
  ],
  sections: [
    { h: 'Service accounts are IAM principals — and attack surfaces', md: `A GCP **service account (SA)** is an identity: it has an email-shaped name, bindings, keys, and the ability to act. That dual nature makes it both the actor your logs name and the attack surface your cases chase. The three abuse patterns to know cold: **key sprawl** — user-managed SA keys created, downloaded and living in code repos, laptops and CI variables, each one a durable credential outside the org\'s key-age policy; **impersonation chains** — an actor with tokenCreator on an SA becomes that SA, so the log\'s principal is one hop from the real attacker; **dormant SAs** — identities nobody has used for months but whose bindings still reach production data, the perfect place for an intruder to quietly act. The L1 transfer: a service account is "a user you cannot phone" — every identity-discipline reflex you learned applies, with none of the human signals (no impossible travel, no off-hours pattern — SAs run at 03:00 by design).` },
    { h: 'The binding model and the setIamPolicy diff', md: `GCP authorization is **bindings** on resources: members (users, groups, SAs, domains) bound to roles at a scope (project, folder, org, resource). Investigation reads three levels of them. **Primitive roles** (Owner/Editor/Viewer) — broad, inherited, a red flag on any non-human principal. **Predefined roles** (roles/secretAccessor, roles/storage.admin) — scoped intent, the vocabulary of normal. **Custom roles** — intent made local; the definition must be read alongside the binding. The evidentiary crown is the **setIamPolicy ADMIN_ACTIVITY event**: the protoPayload carries the before and after policy, so the scope change arrives as a readable diff — "SA X gained secretAccessor on project P, granted by user Y at T". That diff line is the GCP analogue of the Entra consent-grant finding, and it is where persistence cases live.` },
    { h: 'Impersonation: reading who acted as whom', md: `The token-creator pattern: a principal with iam.serviceAccounts.getAccessToken (or the tokenCreator role) on an SA can mint that SA\'s tokens and act as it. The audit logs help — but you must ask: the ADMIN_ACTIVITY or DATA_READ event names the SA, while the **authorization field and the actor chain** name who created the token. Cloud Audit Logs record the acting principal and, for delegated flows, the delegation chain — so the read is: event principal = SA, but the token\'s firstActor (in the authentication data) = the human or the parent SA. The investigation habit: every time a service account does something surprising, look one hop up — who could mint its tokens this hour? The abuse of that hop (a compromised user quietly becoming a privileged SA) is the GCP version of the lateral movement this course has hunted on premises.` },
    { h: 'Workload Identity: tokens from the metadata server', md: `Workloads on GKE and Cloud Run do not use SA keys — they call the **metadata server** for short-lived identity tokens bound to the workload itself. That is the security win (no static keys) and the investigation twist: a stolen workload token is (a) short-lived, (b) bound to the workload\'s identity, and (c) replayable within its lifetime from anywhere — a copy taken from a compromised pod acts with the pod\'s identity from the attacker\'s IP. The detection shape: metadata-server token requests from pods, then actions by the workload SA from **caller IPs outside the cluster\'s node ranges**. The 2026 estates mix both worlds — legacy user-managed keys and modern workload identity — and the identity audit has to cover each with its own failure mode: keys leak from repos, workload tokens leak from processes.` },
    { h: 'The two scheduled hunts every GCP estate needs', md: `Two queries earn their place on a monthly schedule. **The dormant-SA hunt**: org-level sweep for service accounts with zero DATA_READ/ADMIN_ACTIVITY in 90+ days but live bindings to production resources — each hit is either deletion work (shrinking the attack surface) or a watch item (an identity an intruder could wear without tripping "new" alarms). **The key-sprawl audit**: every user-managed key older than 90 days, every key with no usage in its history, every SA with more keys than its owner can explain — because the key that lives in a repo is the credential whose theft never touches your identity logs until the moment it is used. Both hunts produce written lists with owners: the audit's output is work orders, not findings reports.` },
    { h: '2026 reality check', md: `Google has spent 2024-2026 pushing estates off user-managed keys (workload identity federation, short-lived credentials everywhere) — which shifts the abuse surface rather than removing it: the intruder of 2026 is less likely to mint a stolen SA key and more likely to ride an existing privileged SA, a federated workload token, or a quiet binding granted by a compromised engineer. The setIamPolicy diff stays the persistence finding; the impersonation hop stays the attribution question; and the scheduled hunts above remain the exact work the platform review asked for — audit logging was this lesson\'s pair, and identity abuse is its close.`,
    },
  ],
  tips: [
    'A service account is a user you cannot phone — apply every identity reflex, and expect none of the human timing tells.',
    'Read the setIamPolicy diff first on any scope question — the before/after bindings in the protoPayload are the incident in one line.',
    'When an SA does something odd, look one hop up: who could mint its tokens this hour?',
  ],
  worked: {
    scenario: `A dormant-service-account hunt (the scheduled one from the lesson) returns SA "legacy-etl@data-prod": zero activity for 6 months, bindings intact — and 40 minutes before the hunt's snapshot, its first action in half a year: a single BigQuery job query.`,
    steps: [
      { action: 'Pull the reactivation event from the org-level view', detail: 'The job event: principal legacy-etl@data-prod, DATA_READ on BigQuery (bigquery.jobs.query), 04:12:33Z, caller IP 192.0.2.200 — a range that does not belong to the estate (the ETL runner was decommissioned with its subnet). The identity is acting from infrastructure that no longer exists: the read is a resurrection.' },
      { action: 'Unwind the impersonation hop', detail: 'The SA has no user-managed keys (good). The authorization data on the event shows the token was minted by... a second SA: "build-deploy@ci-prod" with tokenCreator rights on legacy-etl. One more hop up: build-deploy acted on a workflow trigger 40 seconds earlier, from a runner IP in range. The chain so far: workflow → build-deploy → legacy-etl → data. Each hop is logged; each hop must be unwound.' },
      { action: `Find the initial foothold in the chain`, detail: `The workflow trigger came from a pull-request event on an internal repo (the CI/CD lesson's territory, arriving here). The triggering PR was merged by a user whose session geometry (checked on the identity side) matches the replayed-session shape from this course's earlier cases. The full chain: compromised human session → workflow trigger → build-deploy SA (impersonation) → legacy-etl SA (impersonation) → production data read. Four hops, every one of them in the audit logs.` },
      { action: `Contain the chain, not just the tip`, detail: `The containment order respects the chain: revoke the human's sessions first (the top of the chain keeps minting), remove build-deploy's tokenCreator right on legacy-etl, strip legacy-etl's bindings (it was dormant — nothing legitimate loses anything), rotate whatever the query results touched. Containing only the visible SA leaves the factory that minted it running.` },
      { action: `Write the case and file the two work orders`, detail: `Case notes: dormant SA resurrected via a two-hop impersonation chain initiated from a replayed human session — timeline, hops, and the log types carrying each claim. Work orders from the finding: delete legacy-etl outright (dormant + abused = no debate), and scope build-deploy's tokenCreator rights (the hop that made the chain possible). The scheduled hunt found the incident before the data reached the attacker's exfil — this time.` },
    ],
    verdict: `The dormant-SA hunt demonstrates why it belongs on the schedule: a six-month-silent identity became the middle of an impersonation chain within forty minutes. The investigation's craft was the hop-unwinding — event principal to token creator to workflow trigger to human session — each hop in a different log (Data Access, Admin Activity, CI events, identity sign-ins), and the containment ordered by the chain's topology (top first, or the factory keeps minting). The written result includes its work orders: the audit trail does not just find incidents, it shrinks the surface that makes the next one possible.`,
  },
  mistakes: [
    'Containing the visible service account only — in an impersonation chain, the SA you saw is a hop, not the root; leave the top intact and the factory keeps minting.',
    'Ignoring dormant SAs as "unused" — an identity with live bindings and no history is the quietest possible costume for an intruder.',
    'Reading the event principal as the attacker — the authorization/delegation data names who minted the token; skipping the hop means writing "the SA did it" in a case file.',
    'Treating the key-sprawl audit as a one-off — keys age into risk continuously; the audit is a schedule, not a project.',
  ],
  practice: {
    guided: 'From the worked case, draw the four-hop chain as a timeline with each hop\'s log type named (DATA_READ, ADMIN_ACTIVITY, CI trigger, identity sign-in), and write the containment order with the reason each step must precede the next.',
    challenge: `Your scheduled hunt returns: an SA with a 14-month-old user-managed key, zero usage EVER, and an Owner binding at project scope — created by an engineer who left the company. No current incident. Without an answer key: write the finding\'s blast-radius statement, the two work orders with their owners, the question you would ask before deleting (what breaks?), and the paragraph explaining to management why an identity that has never done anything is urgent.`,
  },
  takeaway: 'GCP identity abuse is chains: service accounts wearing each other, minted by humans, triggered by workflows — and the audit logs hold every hop if you unwind them. The binding diff is the persistence finding, the impersonation hop is the attribution question, and the two scheduled hunts (dormant SAs, key sprawl) are how the surface shrinks before the incident instead of after. The cloud identity discipline is one discipline: follow the chain past the principal you can see.',
  killChain: ['Installation', 'Command and Control', 'Actions on Objectives'],
}

/** Insertion: after cloud-18 (the last lesson of m9 CI/CD), where a
 *  GCP module slots naturally into the published module order. */
export const GCP_EXPANSION: Array<{ after: string; lessons: TrackLesson[] }> = [
  { after: 'cloud-18', lessons: [GCPU_01, GCPU_02] },
]

export const GCP_QUIZ: QuizBankEntry[] = [
  {
    id: 'gcpu-01',
    questions: [
      {
        q: `A GCP investigation needs to know who READ a specific Secret. Which log type carries that, and what is the catch?`,
        options: [
          `ADMIN_ACTIVITY — it records every read of every resource, always on`,
          `DATA_READ — it carries the read, but only if Data Access logging was enabled for the Secrets service`,
          `DATA_WRITE — reads of secrets are logged as writes of the access event`,
          `There is no GCP log for Secret reads; use VPC flow logs instead`,
        ],
        answer: 1,
        explain: `Data Access (DATA_READ) is the plane that records reads of data — GCS objects, BigQuery rows, Secrets — but it is opt-in per service and costs money. "No DATA_READ events" on an unenrolled service is a coverage statement, not an all-clear: the finding must verify the enrollment before treating the absence as evidence.`,
        hint: `The two planes have two contracts — one is always on, the other must be paid for in advance.`,
      },
      {
        q: `Why is the organization-level aggregated audit view the only complete one for an investigation?`,
        options: [
          `It decrypts DATA_READ payloads that project views redact`,
          `Project-level queries miss cross-project and org-level actions; org aggregation sees all scopes`,
          `It is the only view that includes Admin Activity events`,
          `It bypasses retention limits on project logs`,
        ],
        answer: 1,
        explain: `Project-level audit logs are scoped to that project's resources; an actor touching multiple projects (or acting at org/folder level) leaves fragments no single project query assembles. The aggregated organization view is the complete record — and it requires audit-viewer access arranged in peacetime.`,
        hint: `Where does an actor acting across many projects leave the whole story?`,
      },
      {
        q: `A setIamPolicy ADMIN_ACTIVITY event fires at 02:00. What does its protoPayload give you that nothing else does?`,
        options: [
          `The caller's cleartext credentials`,
          `The before/after bindings — the readable diff of the scope change and its actor`,
          `A hash of the resource's prior state only`,
          `The full 400-day activity history of the principal`,
        ],
        answer: 1,
        explain: `The setIamPolicy event carries the policy before and after the change: which member gained which role at which scope, granted by whom and when. That diff line is the GCP analogue of a consent-grant finding — the persistence and privilege-escalation evidence in one event.`,
        hint: `The event does not just say a change happened — it shows both sides.`,
      },
      {
        q: `Your query returns "no Data Access events" for a Spanner database you suspect was read. The professional conclusion is:`,
        options: [
          `The database was not read — the audit trail is complete by default`,
          `Either it was not read, OR the service was never enrolled — verify enrollment before writing either conclusion`,
          `The logs were deleted by the attacker — escalate immediately`,
          `Spanner reads are recorded only in VPC flow logs`,
        ],
        answer: 1,
        explain: `Data Access logging is per-service and opt-in; many estates enroll GCS and BigQuery and never enroll Spanner or Secrets. The absence of events on an unenrolled service carries zero evidential weight — the coverage statement belongs in the case file either way.`,
        hint: `What did nobody ever pay for?`,
      },
      {
        q: `The five join keys for reading a Cloud Audit Log entry like an analyst are:`,
        options: [
          `logName, resource, principal, methodName, caller IP`,
          `bucket, object, user, hash, timestamp`,
          `project, region, zone, label, fingerprint`,
          `authType, sessionId, tokenAge, scope, audience`,
        ],
        answer: 0,
        explain: `logName tells the plane and project; resource names the WHAT; principal the WHO (one hop from the true actor under impersonation); methodName the verb; caller IP the FROM. Time plus those five is the same five-tuple habit this course built on every other telemetry — the L1 reflexes transfer to the GCP audit plane unchanged.`,
        hint: `Time, actor, resource, verb, source.`,
      },
    ],
  },
  {
    id: 'gcpu-02',
    questions: [
      {
        q: `A service account does something surprising in the logs. What is the FIRST question a trained investigator asks?`,
        options: [
          `Which engineer owns this service account?`,
          `Who could mint this SA's tokens this hour — the impersonation hop one level up?`,
          `What is the SA's monthly cost?`,
          `Is the SA's email address well-formed?`,
        ],
        answer: 1,
        explain: `Service accounts act for someone: with tokenCreator rights, another principal can mint the SA's tokens and act as it. The event's principal is one hop from the true actor — the authorization/delegation data in the log names who created the token. Every "the SA did it" conclusion needs that hop unwound.`,
        hint: `A service account is a user you cannot phone — and it is also a costume.`,
      },
      {
        q: `The dormant-SA hunt returns an identity with zero activity in 6 months but live production bindings. Why is this urgent rather than harmless?`,
        options: [
          `Dormant SAs consume IAM quota silently`,
          `It is the quietest possible costume for an intruder — bindings reach production, and no baseline exists to alert on`,
          `GCP automatically deletes dormant SAs, losing audit history`,
          `Dormant SAs cannot be audited at org level`,
        ],
        answer: 1,
        explain: `A dormant identity with live bindings is pre-built access: an intruder wearing it generates no "new principal" signal, and there is no activity baseline against which its first real action looks anomalous. The worked case showed exactly this — a six-month-silent SA became the middle of an impersonation chain within forty minutes of the hunt's snapshot.`,
        hint: `What did nobody watch for six months — and what still works?`,
      },
      {
        q: `A workload token stolen from a compromised GKE pod is replayed from the attacker's own IP. What betrays the replay?`,
        options: [
          `The token's lifetime is permanent, so it appears in the IAM inventory`,
          `Actions by the workload SA from caller IPs outside the cluster's node ranges`,
          `Workload tokens are bound to the pod's MAC address`,
          `The metadata server logs all replays to Cloud Monitoring`,
        ],
        answer: 1,
        explain: `Workload identity tokens are short-lived and bound to the workload's identity — which makes them replayable WITHIN their lifetime from anywhere. The detection shape is geometric, like every replay in this course: the SA acts, but from infrastructure the workload would never act from — caller IPs outside the node ranges.`,
        hint: `The identity travels; what does not travel with it?`,
      },
      {
        q: `The containment order on an impersonation-chain incident (compromised human → workflow SA → dormant SA → data) is:`,
        options: [
          `Strip the dormant SA's bindings first — it touched the data`,
          `Revoke the human's sessions first — the top of the chain keeps minting the rest`,
          `Rotate the data first — the read already happened`,
          `Order is irrelevant; cloud containment is parallel-safe`,
        ],
        answer: 1,
        explain: `The chain is a factory: every contained hop below the top can be re-minted by the hop above it. Revoking the compromised human's sessions stops the minting; then the intermediate SA's token-creator rights, then the dormant SA's bindings, then rotation of what was touched. Containing only the visible SA leaves the factory running.`,
        hint: `Which end of the chain manufactures the rest?`,
      },
      {
        q: `What do the two scheduled hunts (dormant SA, key sprawl) actually produce as output — and why does that matter?`,
        options: [
          `Findings reports for the quarterly security review`,
          `Work orders with owners — the surface shrinks before incidents instead of after`,
          `New alerting rules for the SIEM`,
          `A list of GCP project IDs for inventory`,
        ],
        answer: 1,
        explain: `Both hunts enumerate risk that has not yet fired: identities that would silently work for an intruder, and keys whose theft would never touch the identity logs. Their output is deletion and rotation work with named owners — audit-logging hygiene is the other half (the paired lesson), and the hunts are how the identity surface shrinks on a schedule rather than after an incident.`,
        hint: `The hunt's deliverable is homework, not drama.`,
      },
    ],
  },
]
