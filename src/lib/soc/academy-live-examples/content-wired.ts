// ============================================================
// Live Examples for the 8 ghost lessons wired into the curriculum
// by academy-lesson-sequence.ts (2027-01-02). Keeps Live Examples
// 1:1 with the 214 lessons. All artifacts SIMULATED (RFC 5737 /
// RFC 1918 / .example).
// ============================================================
import type { LiveExampleMap } from './types'

export const WIRED_LIVE_EXAMPLES: LiveExampleMap = {
  'l1q-01': {
    title: 'Ordering the 07:00 queue by severity, decay and blast radius',
    format: 'table',
    source: 'SIEM queue export (SIMULATED)',
    attck: ['T1078'],
    tier: 'L1',
    artifact: `07:00 QUEUE (SIMULATED)
#1 CRIT impossible travel, finance admin   age 12m  blast payments
#2 HIGH EDR tamper attempt, WS-0142        age 40m  blast one host
#3 MED  password spray, no success         age 3h   blast tenant, decaying
tail: 9 LOW informational, oldest 26h, unreviewed`,
    spots: [
      { field: 'CRIT finance admin', value: 'impossible travel, finance admin', tone: 'signal', why: 'Live compromise sign on a payments identity — first, regardless of arrival order.' },
      { field: 'age 3h decaying', value: 'password spray, no success', tone: 'context', why: 'No success and source blocked: risk decays with time, so it queues behind live signs.' },
      { field: 'tail oldest 26h', value: 'oldest 26h, unreviewed', tone: 'pivot', why: 'The aging tail is owned explicitly at shift start, not discovered by the next analyst.' },
    ],
    steps: [
      'Order by severity, decay and blast radius — state the ordering in the handover note.',
      'Work the critical identity case; timebox the host tamper attempt next.',
      'Review the tail: close known-benign with notes, escalate anything unexplained.',
    ],
    baseline: 'Normal queue: criticals young and worked first, tail reviewed daily, nothing aging silently.',
    pivotQuery: { dialect: 'KQL', label: 'Aging tail census', query: 'SecurityAlert | where TimeGenerated < ago(24h) | summarize count() by AlertSeverity' },
    trap: { myth: 'First in, first out is the fair way to work a queue.', reality: 'FIFO lets a critical alert age behind password resets; ordering is a risk decision.' },
    takeaway: 'Order is a stated risk decision: severity, decay, blast radius — then own the tail.',
    tryView: { view: 'triage', label: 'Open Alert Triage' },
  },
  'l1x-script': {
    title: 'A parse script that proves its own numbers',
    format: 'cli',
    source: 'Analyst workstation (SIMULATED)',
    attck: ['T1059.001'],
    tier: 'L1',
    artifact: `# get_failed_logons.ps1 — SIMULATED
$in = Import-Csv .\\auth.csv
$failed = $in | Where-Object { $_.outcome -eq "failure" }
$failed | Export-Csv .\\failed.csv -NoTypeInformation
"input=auth.csv rows=$($in.Count) failed=$($failed.Count)" | Add-Content .\\run.log
# run.log: input=auth.csv rows=4103 failed=297 (identical across 3 runs)`,
    spots: [
      { field: 'rows/failed counters', value: 'rows=4103 failed=297', tone: 'signal', why: 'The parse audit trail: anyone can reproduce the number from the stated input.' },
      { field: 'copy, not live file', value: 'Import-Csv .\\auth.csv', tone: 'normal', why: 'Parsing a copy keeps the original evidence immutable.' },
      { field: 'identical across runs', value: 'identical across 3 runs', tone: 'context', why: 'Determinism check: changing counts on identical input means a bug, not a finding.' },
    ],
    steps: [
      'Read the script line by line before running anything you did not write.',
      'Parse from a copy; write output to files with provenance counters.',
      'Re-run once: identical counters or the numbers do not go in the ticket.',
    ],
    baseline: 'Normal: versioned script, copy input, provenance header, deterministic output.',
    pivotQuery: { dialect: 'CLI', label: 'Count failures by user', query: 'Import-Csv .\\failed.csv | Group-Object user | Sort-Object Count -Descending' },
    trap: { myth: 'The script ran without errors, so the output is complete.', reality: 'Silent stops on malformed lines produce complete-looking partial output; count skipped lines.' },
    takeaway: 'Script the boring middle; provenance counters make the result evidence.',
    tryView: { view: 'terminal', label: 'Open Terminal' },
  },
  'l3x-script': {
    title: 'A hunt script: hypothesis as filters plus one join',
    format: 'cli',
    source: 'Hunt workstation (SIMULATED)',
    attck: ['T1059.006'],
    tier: 'L3',
    artifact: `# hunt_unsigned.py — SIMULATED
procs = fetch("process_events", days=30)          # 4,000 rows
survivors = [p for p in procs if not p.signed
             and p.path.startswith(USER_WRITABLE)] # 41 binaries, 17 hosts
joined = join_flows(survivors, window_min=5)      # network within 5m of exec
emit_queue(joined, "hunt-2026-12-28.csv")         # rerunnable artifact`,
    spots: [
      { field: 'unsigned + user-writable', value: 'not p.signed', tone: 'signal', why: 'The hypothesis as a filter: unsigned code from writable paths is the rare, risky shape.' },
      { field: 'join window', value: 'window_min=5', tone: 'pivot', why: 'Joining flows within 5 minutes of execution separates droppers from dormant files.' },
      { field: 'rerunnable artifact', value: 'hunt-2026-12-28.csv', tone: 'context', why: 'The hunt becomes reviewable code a detection engineer can productionise.' },
    ],
    steps: [
      'State the hypothesis before the filters; record what would falsify it.',
      'Collapse volume in stages and report survivors at each stage.',
      'Emit a triage queue with provenance; archive the script with the hunt report.',
    ],
    baseline: 'Normal: signed binaries from program paths, network joins explained by known updaters.',
    pivotQuery: { dialect: 'CLI', label: 'Re-run last quarter', query: 'python hunt_unsigned.py --days 90 --out hunt-q1.csv' },
    trap: { myth: 'A hunt is done when the console query returns something interesting.', reality: 'Without a rerunnable artifact the method cannot be reviewed, repeated or turned into a detection.' },
    takeaway: 'The script is the hunt record: hypothesis, filters, join, queue.',
    tryView: { view: 'hunt', label: 'Open Hunt' },
  },
  'gcpu-01': {
    title: 'Admin Activity proves the change; Data Access was never enrolled',
    format: 'json',
    source: 'Cloud Audit Logs export (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1070'],
    artifact: `{
  "logName": "projects/fin-prod/logs/cloudaudit.googleapis.com%2Factivity",
  "protoPayload": {
    "methodName": "storage.buckets.update",
    "authenticationInfo": { "principalEmail": "svc-deploy@fin-prod.iam.gserviceaccount.com" },
    "resourceName": "projects/_/buckets/fin-exports"
  }
}
# Data Access log for fin-exports: NOT ENROLLED (SIMULATED)`,
    spots: [
      { field: 'methodName', value: 'storage.buckets.update', tone: 'signal', why: 'Management verb: bucket configuration changed — the Admin Activity plane speaking.' },
      { field: 'principalEmail', value: 'svc-deploy@fin-prod.iam.gserviceaccount.com', tone: 'pivot', why: 'Service-account actor: join to key age and impersonation chain next.' },
      { field: 'NOT ENROLLED', value: 'NOT ENROLLED', tone: 'context', why: 'Object reads are unprovable; the blind spot is stated, not hidden by a clean search.' },
    ],
    steps: [
      'Confirm the policy change and actor from Admin Activity.',
      'Check Data Access enrolment before claiming anything about reads.',
      'Report the enrolment gap as a finding with an owner and a fix date.',
    ],
    baseline: 'Normal: bucket changes ticketed, Data Access enrolled on sensitive buckets, org-level sink.',
    pivotQuery: { dialect: 'Audit', label: 'Bucket policy changes, 30d', query: 'protoPayload.methodName="storage.buckets.update" AND resourceName:"fin-exports"' },
    trap: { myth: 'No Data Access rows means nobody read the objects.', reality: 'The plane was never collected; absence proves nothing.' },
    takeaway: 'Admin Activity proves configuration; only enrolled Data Access proves reads.',
    tryView: { view: 'academy', label: 'Open Academy' },
  },
  'gcpu-02': {
    title: 'Dormant key, new ASN, impersonation chain to storage admin',
    format: 'table',
    source: 'GCP IAM census (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1078.004', 'T1098'],
    artifact: `IAM CENSUS (SIMULATED)
binding roles/storage.admin -> serviceAccount:etl@fin-prod.iam.gserviceaccount.com
key etl created 2024-03-11, last used 2026-12-30 from ASN never seen before
binding roles/iam.serviceAccountTokenCreator -> user:contractor@example.com
  contractor can impersonate etl@ -> storage.admin on fin-exports`,
    spots: [
      { field: 'dormant key wakes', value: 'last used 2026-12-30 from ASN never seen before', tone: 'signal', why: 'A years-old key resurrecting from new geography is the finding.' },
      { field: 'TokenCreator', value: 'roles/iam.serviceAccountTokenCreator', tone: 'pivot', why: 'The impersonation join turning a contractor login into storage admin.' },
      { field: 'storage.admin scope', value: 'roles/storage.admin', tone: 'context', why: 'Project-wide admin, not one bucket: blast radius set by the binding.' },
    ],
    steps: [
      'Disable the key and revoke sessions before deleting anything.',
      'Census every binding and impersonation chain touching the account.',
      'Replace standing keys with workload identity federation; re-run the census.',
    ],
    baseline: 'Normal: keyless federation, least-privilege bindings, impersonation rare and logged.',
    pivotQuery: { dialect: 'Audit', label: 'Token creator grants', query: 'protoPayload.methodName="SetIamPolicy" AND binding.role="roles/iam.serviceAccountTokenCreator"' },
    trap: { myth: 'Deleting the leaked key closes the incident.', reality: 'Bindings and impersonation chains remain; the next credential inherits the same path.' },
    takeaway: 'Audit bindings, keys and impersonation joins as one surface.',
    tryView: { view: 'academy', label: 'Open Academy' },
  },
  'cloud-19707': {
    title: 'Monthly GCP surface review: the diff is the detection',
    format: 'table',
    source: 'Cloud asset inventory (SIMULATED)',
    attck: ['T1098'],
    tier: 'Specialist',
    artifact: `MONTHLY GCP REVIEW (SIMULATED)
paths-to-admin: 13 -> 17 (4 explained: time-boxed migration grants, ticketed)
service-account keys older than 180d: 6
Data Access enrolment gaps: 2 sensitive services
org-policy exemptions granted: 1 (no ticket reference)`,
    spots: [
      { field: 'paths-to-admin diff', value: '13 -> 17', tone: 'signal', why: 'Growth decomposed into explained and unexplained; unexplained growth is the alert.' },
      { field: 'exemption, no ticket', value: 'no ticket reference', tone: 'pivot', why: 'A guardrail hole with an actor and timestamp but no owner — investigate first.' },
      { field: 'keys older than 180d', value: 'older than 180d: 6', tone: 'context', why: 'Standing credentials made visible before abuse, with ages attached.' },
    ],
    steps: [
      'Decompose every diff line into ticketed or unexplained.',
      'Chase the unticketed exemption to an owner or revoke it.',
      'Publish the census versioned, so next month diffs against it.',
    ],
    baseline: 'Normal: paths-to-admin stable or shrinking, exemptions ticketed and time-boxed.',
    pivotQuery: { dialect: 'Audit', label: 'Exemption grants', query: 'protoPayload.methodName="google.cloud.orgpolicy.v2.OrgPolicy.UpdatePolicy"' },
    trap: { myth: 'The dashboard is green, so the estate is monitored.', reality: 'Unenrolled Data Access and unticketed exemptions are invisible to green dashboards.' },
    takeaway: 'Diff the surface monthly; unexplained growth is the detection.',
    tryView: { view: 'academy', label: 'Open Academy' },
  },
  'det-19702': {
    title: 'Data-quality gate: populated fields, cost, schema change',
    format: 'table',
    source: 'SIEM ingestion report (SIMULATED)',
    attck: ['T1070'],
    tier: 'Specialist',
    artifact: `WEEKLY DATA-QUALITY GATE (SIMULATED)
edr_process  process.command_line  populated 98.2%  cost $1,840/mo  rules fired 41
proxy        url.category          populated 61.0%  cost $2,310/mo  rules fired 3
schema change: auth.result -> auth.outcome (collector v9); 6 rules join on old name`,
    spots: [
      { field: 'populated 61.0%', value: 'populated 61.0%', tone: 'signal', why: 'Below the gate, rules joining on this field are fiction for 39% of events.' },
      { field: 'cost vs rules fired', value: 'cost $2,310/mo  rules fired 3', tone: 'pivot', why: 'The economics sentence: fix the source, scope it, or cut it deliberately.' },
      { field: 'schema change', value: 'auth.result -> auth.outcome', tone: 'context', why: 'A renamed field silently empties six rules unless contract review catches it.' },
    ],
    steps: [
      'Gate rule promotion on field-population rates for joined fields.',
      'Price each source against detections fired; fix or cut the worst ratio.',
      'Wire schema-change review into collector updates before rollout.',
    ],
    baseline: 'Normal: joined fields above 95% populated, schema changes reviewed, cost per detection known.',
    pivotQuery: { dialect: 'SPL', label: 'Field population check', query: 'index=proxy | stats count, dc(url_category) AS populated BY sourcetype' },
    trap: { myth: 'The rule is deployed, so the technique is covered.', reality: 'If the joined field is 61% populated, coverage is a claim about 61% of events.' },
    takeaway: 'Schema contracts and population gates keep detections meaning something.',
    tryView: { view: 'detections', label: 'Open Detections' },
  },
  'cti-19701': {
    title: 'Honeytoken trip: expected silence, broken once',
    format: 'log',
    source: 'Deception platform alert (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1078'],
    artifact: `2026-12-28T02:14Z canary credential used: AKIA-CANARY-EXAMPLE from 203.0.113.44 (SIMULATED)
planted: repo wiki page, owner cti-team, expected silence total
first use since planting (74 days) — page SOC, preserve source, hunt sibling tokens`,
    spots: [
      { field: 'canary credential used', value: 'canary credential used', tone: 'signal', why: 'A credential that exists only to be stolen was used: near-zero legitimate explanation.' },
      { field: 'expected silence total', value: 'expected silence total', tone: 'context', why: 'The fidelity mechanism: silence by construction makes one trip meaningful.' },
      { field: 'hunt sibling tokens', value: 'hunt sibling tokens', tone: 'pivot', why: 'One trip means check the whole deception layer for the same actor.' },
    ],
    steps: [
      'Page the SOC and preserve the source evidence before touching the token.',
      'Hunt sibling tokens and the planting location for the same actor.',
      'Grade the tripwire: time-to-page, false-trigger history, register updated.',
    ],
    baseline: 'Normal: total silence; scheduled self-tests are the only expected trips.',
    pivotQuery: { dialect: 'Audit', label: 'Canary use in cloud audit', query: 'principal="AKIA-CANARY-EXAMPLE" OR userIdentity.accessKeyId="AKIA-CANARY-EXAMPLE"' },
    trap: { myth: 'Planting honeytokens is the control.', reality: 'Unmonitored or backup-triggered tokens become muted noise; grading makes it a sensor.' },
    takeaway: 'Expected silence is the fidelity mechanism; grade deception like a sensor.',
    tryView: { view: 'intel', label: 'Open Intel' },
  },
}
