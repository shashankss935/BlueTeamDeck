// ============================================================
// v50x Part H — L1/L2 ALERT WAVE 2 (the thinnest-lane wave).
//
// 28 new PatternSpecs: 14 detection stories, each with a TP template
// AND a same-observable benign twin — the bank's pairing discipline.
// Every story was chosen against the FULL 701-key bank + the 358
// tiered patterns + the wave-1 26 to occupy GENUINELY EMPTY
// detection space, weighted toward the fingerprint report's thinnest
// lanes (helpdesk/RMM 8, finance/AML 12, AI/LLM 14, supply chain 18).
//
// The 14 stories and why each is NEW:
//   1  rmm-grouplabel-retire-slots   staging hosts re-labeled into a
//                                    coverage-exempt group so their
//                                    off-hours actions page no one
//                                    (the existing RMM story is
//                                    signed-tool INSTALL on a host;
//                                    this is CONSOLE tampering)
//   2  rmm-script-fleet-exec         uploaded (not library) script
//                                    pushed fleet-wide by a
//                                    minutes-old operator account
//   3  helpdesk-temp-cred-ticket    temp password delivered via a
//                                    ticket attachment after weak
//                                    caller verification, redeemed
//                                    from an unknown device (the
//                                    existing helpdesk story is a
//                                    RESET driven by social
//                                    pressure; this leaks the
//                                    credential through the channel
//                                    itself)
//   4  ai-kb-doc-poison              a knowledge-base document whose
//                                    embedded instructions the
//                                    retrieval layer obeys — answers
//                                    steer to an external link
//                                    (stored prompt-injection
//                                    persistence, not the gateway
//                                    credential story)
//   5  ai-agent-tool-overreach       an assistant's file-share
//                                    connector walking past its
//                                    declared scope into Restricted
//                                    paths (agentic drift, not
//                                    prompt attacks)
//   6  ai-model-artifact-swap        production model weights
//                                    overwritten in the registry
//                                    with no build/eval/ticket chain
//                                    (execution-path hijack through
//                                    the AI plane)
//   7  ap-supplier-iban-swap         supplier-portal bank+VAT edit
//                                    minutes before a payment run,
//                                    verification workflow skipped
//                                    (B2B payment diversion — the
//                                    wave-1 SWIFT story is the
//                                    customer portal; this is the
//                                    supplier master file)
//   8  fin-redemption-bulk-night    loyalty-platform code minting at
//                                    max face value outside any
//                                    campaign window, validating at
//                                    a partner outlet within minutes
//   9  scm-mirror-wheel-overwrite    internal artifact-mirror package
//                                    overwritten using the sync
//                                    service's reused credentials,
//                                    no pipeline run behind it
//  10  ci-cache-key-reuse            prod build's dependency cache
//                                    pre-seeded by an unprivileged
//                                    fork whose key collides — the
//                                    fetch step bypasses the pin
//  11  iam-sp-secret-added          a SECOND credential (secret)
//                                    added to a first-party service
//                                    principal that already holds a
//                                    valid certificate, followed by
//                                    a Graph read spike
//  12  egw-transport-rule-sp        tenant-wide hidden transport
//                                    rule created via Graph by a
//                                    service principal whose scopes
//                                    cover reading, NOT mail flow
//                                    (the existing rule family is
//                                    USER-session forwarding)
//  13  cspm-bucket-replication-foreign  continuous cross-account
//                                    bucket replication to an
//                                    account outside the org (a
//                                    standing exfiltration pipeline,
//                                    not a one-time share/snapshot)
//  14  pac-lab-tailgate-session     physical-logical join: a held-open
//                                    lab door with no badge egress,
//                                    a privileged console session
//                                    following, and the badge owner
//                                    provably elsewhere
//
// Registration is automatic (compilePattern): LEVEL_FIT, KEY_META,
// frequency. Difficulty resolves from the p1-/p2- prefix ladder.
//
// v50x P0 (severity-truth independence): every benign twin fires
// exactly ONE step below its TP twin — never 'Low' against a
// High/Critical story — so the severity chip can never decide the
// verdict (pinned bank-wide by tests/p0-verification-sweep.test.ts).
//
// Patterns only: no real victims, no real IOCs — RFC-5737 IPs and
// fictional domains from the shared pools.
// ============================================================

import type { PatternSpec } from './patterns'

export const L1L2_WAVE2_PATTERNS: PatternSpec[] = [
  // ---------------- 1. RMM console group relabeling ----------------
  {
    key: 'p2-rmm-grouplabel-retire-slots', type: 'RMM Console Tampering', source: 'SaaS Security', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'RMM-GROUP-RELABEL-STAGING', zone: 'Management plane', role: 'Remote monitoring console', confidence: 'High', device: 'RMM audit log' },
    titles: ['Staging hosts relabeled into the retired-assets group', 'Host group edit moved {n2} live devices off the watch grid', 'RMM group rename exempts {n2} monitored hosts from paging', 'Overnight group reassignment retired {n2} reporting hosts'],
    description: 'An RMM console operator moved {n2} actively-reporting hosts from the staging-watch group into "retired-assets" — the group whose members are exempt from after-hours response paging. The hosts keep checking in; their off-hours actions simply stopped being paged. The edit came from {user}, a contractor account created {mins} minutes before the change, and no ticket covers it at {company}.',
    rawLog: 'ts={sha8} rmm rule=RMM-GROUP-RELABEL-STAGING console=audit actor={user} account_age_min={mins} action=group_reassign hosts_moved={n2} from_group="staging-watch" to_group="retired-assets" hosts_still_reporting=yes agent_status=online coverage_exempt=true ticket=none disposition=revert+suspend-actor',
    mitreId: 'T1036', mitreName: 'Masquerading', mitreTactic: 'Stealth',
    triageGuide: 'Revert the group assignment first (the hosts are alive and now unwatched), then freeze the actor account and audit what the relabeled hosts did during their dark window. A group edit that only changes WHERE hosts are watched is staging, not administration.',
    why: 'Coverage exemption by re-labeling is the quietest way to prepare hosts for after-hours action — the agent stays green while the paging goes dark; the minutes-old contractor account plus the missing ticket decide it.',
    actions: ['Revert the group assignment immediately', 'Suspend the actor account + audit its full console history', 'Review the dark window: what did the relabeled hosts execute?', 'Add group-change alerting for coverage-exempt groups'],
  },
  {
    key: 'p1-rmm-grouplabel-msp-migration', type: 'RMM Console Tampering', source: 'SaaS Security', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'RMM-GROUP-RELABEL-STAGING', zone: 'Management plane', role: 'Remote monitoring console', confidence: 'Low', device: 'RMM audit log' },
    titles: ['MSP group restructure during the migration window', 'Host groups reorganized per the CMDB migration plan', 'Group re-labeling matches the announced reorg ({n3})', 'RMM group moves covered by migration ticket {n3}'],
    description: 'The RMM group edit moved {n2} hosts, but the operator is the MSP\'s migration service account, the change matches migration ticket {n3} published last week, and the destination group carries the SAME coverage policy — no exemption was gained. The hosts land where the migration plan says they land, at {company}.',
    rawLog: 'ts={sha8} rmm rule=RMM-GROUP-RELABEL-STAGING console=audit actor="msp-migration-svc" account_age=steady action=group_reassign hosts_moved={n2} from_group="legacy-sites" to_group="migrated-sites" coverage_exempt=false policy_delta=none ticket="MIG-{n3}" plan_ref=published disposition=allow',
    mitreId: 'T1036', mitreName: 'Masquerading', mitreTactic: 'Stealth',
    triageGuide: 'A group edit by the MSP\'s migration service account, covered by a published ticket and gaining no coverage exemption, is the administrative shape this rule exists to separate from staging. Verify the ticket once, then close.',
    why: 'The discriminator is what the move CHANGES: same coverage, published plan, standing service account — nothing was hidden, hosts were re-filed.',
    actions: ['Check migration ticket MIG-{n3} covers the moved hosts', 'Confirm the destination group\'s coverage policy is identical', 'Close with the ticket reference', 'No further action'],
  },

  // ---------------- 2. RMM script-console fleet execution ----------------
  {
    key: 'p2-rmm-script-fleet-exec', type: 'RMM Fleet Execution', source: 'SaaS Security', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'RMM-SCRIPT-FLEET-EXEC', zone: 'Management plane', role: 'Remote monitoring console', confidence: 'High', device: 'RMM audit + EDR join' },
    titles: ['Script console ran on {n1} endpoints from a new operator', 'Fleet-wide command push — operator created {mins} minutes earlier', 'Mass script execution across the estate from a fresh RMM account', 'One uploaded script pushed to {n1} hosts by {user}'],
    description: 'The RMM script console executed a PowerShell script on {n1} endpoints at {company}. The operator account was created {mins} minutes before the run, the script was uploaded at execution time (not drawn from the approved library), and the run sat inside the 02:00 maintenance block. The approved automation account was idle the whole time.',
    rawLog: 'ts={sha8} rmm rule=RMM-SCRIPT-FLEET-EXEC console=script actor={user} account_age_min={mins} script_source=uploaded_not_library targets={n1} window="02:00 maintenance block" script_hash={sha8} approved_automation_account=idle signing=none disposition=halt-run+isolate-review',
    mitreId: 'T1059', mitreName: 'Command and Scripting Interpreter', mitreTactic: 'Execution',
    triageGuide: 'Stop the run first (the console can cancel), then treat every target as executed: EDR sweep, script retrieval, payload hash. An uploaded script from a minutes-old operator across the fleet is management-plane code execution, not an ops campaign.',
    why: 'RMM consoles are remote-execution planes; an unapproved script from a fresh account across the fleet is either an ops mistake or a takeover of the management plane — both need the run stopped before analysis.',
    actions: ['Cancel the run + disable the operator account', 'Retrieve the script + hash it + hunt the executed hosts', 'Sweep targets with EDR for persistence', 'Audit how the operator account was created'],
  },
  {
    key: 'p1-rmm-script-patch-campaign', type: 'RMM Fleet Execution', source: 'SaaS Security', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'RMM-SCRIPT-FLEET-EXEC', zone: 'Management plane', role: 'Remote monitoring console', confidence: 'Low', device: 'RMM audit + EDR join' },
    titles: ['Bulk patch-push script execution by automation account', 'Library script executed across {n1} hosts in maintenance window', 'Fleet patch script run coinciding with change schedule', 'Script "monthly-baseline-collect" executed across {n1} endpoints'],
    description: 'The script console ran on {n1} endpoints, but the actor is the standing automation account, the script is the approved library\'s "monthly-baseline-collect", and change ticket {n3} scheduled the run for the maintenance window at {company}. Volume alone fired the rule; the provenance clears it.',
    rawLog: 'ts={sha8} rmm rule=RMM-SCRIPT-FLEET-EXEC console=script actor="ops-automation-01" account_age=steady script_source=approved_library script="monthly-baseline-collect" targets={n1} window=maintenance ticket="CHG-{n3}" signing=platform-signed disposition=allow',
    mitreId: 'T1059', mitreName: 'Command and Scripting Interpreter', mitreTactic: 'Execution',
    triageGuide: 'Fleet-wide runs from the standing automation account with an approved library script and a covering change ticket are the designed campaign pattern. Confirm the ticket and library version once, then close.',
    why: 'The discriminating facts are the actor (standing automation, not fresh), the source (approved library, not uploaded), and the window (ticketed maintenance).',
    actions: ['Verify CHG-{n3} covers the window + host list', 'Confirm the script hash matches the library version', 'Close with the ticket reference'],
  },

  // ---------------- 3. Helpdesk temp credential via ticket ----------------
  {
    key: 'p2-helpdesk-temp-cred-ticket', type: 'Helpdesk Credential Leak', source: 'IAM', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'HELPDESK-TEMP-CRED-CHANNEL', zone: 'Identity plane', role: 'Helpdesk ticketing + IdP', confidence: 'High', device: 'Ticket audit + IdP sign-in join' },
    titles: ['Temp credential shared in a ticket, used from a new device', 'Helpdesk reset delivered via attachment — login from {ext}', 'Ticket-attached password redeemed from an unknown ASN', 'Password dropped in ticket {n3}, foreign login {mins} minutes later'],
    description: 'Helpdesk issued a temporary password for {user} by attaching it to ticket {n3} — the caller "verified" with name plus employee number only. The credential was redeemed {mins} minutes later from {ext}, a residential ASN, on a device never seen before at {company}. The real user was in a booked meeting at the time and never called.',
    rawLog: 'ts={sha8} iam rule=HELPDESK-TEMP-CRED-CHANNEL user={user} ticket="HD-{n3}" verification="name+employee_number (weak)" delivery=ticket_attachment redeem_delay_min={mins} login_ip={ext} login_asn=residential device=unregistered mfa=not_yet_enrolled user_calendar="in_meeting" disposition=freeze+reset-chain',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Freeze the account, invalidate the temp credential, and force a clean reset with strong verification. Then audit the handling agent\'s recent queue: weak-verified callers sharing ticket channels is a social-engineering pattern that rarely stops at one account.',
    why: 'The credential channel (ticket attachment) plus weak verification plus redemption from an unknown device is the full takeover chain; the calendar proves the real user never asked.',
    actions: ['Freeze the account + revoke sessions and the temp credential', 'Re-verify with the REAL user out-of-band', 'Review the handling agent\'s recent verification calls', 'Block credential material in ticket attachments'],
  },
  {
    key: 'p1-helpdesk-emergency-checkout', type: 'Helpdesk Credential Leak', source: 'IAM', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'HELPDESK-TEMP-CRED-CHANNEL', zone: 'Identity plane', role: 'Helpdesk ticketing + IdP', confidence: 'Low', device: 'Ticket audit + IdP sign-in join' },
    titles: ['Emergency-access checkout for {user} (time-boxed, dual-approved)', 'Break-glass credential checkout logged with auto-expiry', 'After-hours access through the documented checkout flow', 'Borrowed admin session {n3} covered by the vault record'],
    description: 'The credential-share rule fired on ticket {n3}, but this is the vault-backed checkout: dual approval, a {mins}-minute auto-expiry, session recording on, and the borrower {user} redeemed it from a registered device inside {company}. The temporary credential never left the vault channel.',
    rawLog: 'ts={sha8} iam rule=HELPDESK-TEMP-CRED-CHANNEL user={user} ticket="EG-{n3}" channel=vault_checkout approval=dual expiry_min={mins} session_recording=on login_device=registered login_asn=corporate mfa=checked_out_per_policy disposition=allow',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'A vault checkout with dual approval, auto-expiry, session recording, and a registered device is the designed emergency flow. Confirm the vault record once and close.',
    why: 'Same observable (a temporary credential referenced by a ticket), different channel: vault-backed, dual-approved, expiring, recorded — the compensating controls are all present.',
    actions: ['Confirm the vault checkout record EG-{n3}', 'Verify the auto-expiry fired after {mins} minutes', 'Close with the vault reference'],
  },

  // ---------------- 4. AI knowledge-base document poison ----------------
  {
    key: 'p2-ai-kb-doc-poison', type: 'LLM Corpus Poisoning', source: 'AI Gateway', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'AI-KB-REINDEX-POISON', zone: 'AI plane', role: 'Assistant knowledge base', confidence: 'High', device: 'AI Gateway + corpus ingest audit' },
    titles: ['Knowledge-base document carrying embedded instructions', 'RAG corpus document rewrites assistant answers ({n2} queries affected)', 'Corrupt KB entry steering the assistant toward {domain}', 'Reindexed KB document altered {n2} responses'],
    description: 'A document uploaded to the assistant\'s knowledge base at {company} carries embedded instructions the retrieval layer obeys: when staff ask about refund handling, the assistant now answers from the new entry and cites {domain} as the authority. {n2} queries already hit it. The uploader\'s session originated from {ext}.',
    rawLog: 'ts={sha8} ai rule=AI-KB-REINDEX-POISON corpus="assistant-kb" doc_id=KB-{sha8} uploader={user} upload_session={ext} embedded_directives=found retrieval_hits={n2} affected_intents="refunds-policy" outbound_link="{domain}" disposition=purge-doc+audit-retrievals',
    mitreId: 'T1565.001', mitreName: 'Data Manipulation: Stored Data Manipulation', mitreTactic: 'Impact',
    triageGuide: 'Purge the document, replay the affected queries, and block the uploader. Then answer the real question: how did an unreviewed document reach the retrieval corpus — the ingest pipeline is the control that failed.',
    why: 'A stored instruction the model obeys on every retrieval is persistence through the assistant itself; the outbound citation monetizes it.',
    actions: ['Purge the document + replay the {n2} affected queries', 'Suspend the uploader + review the session provenance', 'Gate KB ingestion behind content review', 'Alert on embedded-directive patterns at upload'],
  },
  {
    key: 'p1-ai-kb-model-reindex', type: 'LLM Corpus Poisoning', source: 'AI Gateway', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'AI-KB-REINDEX-POISON', zone: 'AI plane', role: 'Assistant knowledge base', confidence: 'Low', device: 'AI Gateway + corpus ingest audit' },
    titles: ['Content-ops re-embedding pass after the model upgrade', 'KB reindex wave covered by change {n3}', 'Corpus rebuilt after the embedding-model upgrade (ticketed)', 'Assistant answers shifted after the scheduled reindex'],
    description: 'The retrieval layer reindexed overnight: content-ops rebuilt every KB embedding after the embedding-model upgrade in change {n3}, so answer phrasing and citation order shifted on {n2} queries at {company}. No new documents entered the corpus — the reindex is the whole change.',
    rawLog: 'ts={sha8} ai rule=AI-KB-REINDEX-POISON corpus="assistant-kb" action=reindex trigger="model upgrade CHG-{n3}" docs_added=0 embeddings_rebuilt={n2} content_hash_delta=none new_citations=none uploader="content-ops pipeline" disposition=allow',
    mitreId: 'T1565.001', mitreName: 'Data Manipulation: Stored Data Manipulation', mitreTactic: 'Impact',
    triageGuide: 'Answer shifts after a ticketed embedding upgrade with zero document additions are the model change, not the corpus. Verify the change ticket and the zero-doc delta, then close.',
    why: 'The discriminator is what changed: embeddings rebuilt for a model upgrade, not documents added; the ticket carries it.',
    actions: ['Verify CHG-{n3} covers the reindex', 'Confirm docs_added=0 in the ingest audit', 'Close with the ticket reference'],
  },

  // ---------------- 5. AI agent tool-scope overreach ----------------
  {
    key: 'p2-ai-agent-tool-overreach', type: 'AI Agent Scope Drift', source: 'AI Gateway', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'AI-AGENT-TOOL-SCOPE', zone: 'AI plane', role: 'Assistant connectors', confidence: 'High', device: 'AI Gateway tool-call telemetry' },
    titles: ['Assistant tool-call wandered into the payroll folder', 'Agent enumerated {n2} files outside its connector scope', 'File-share tool calls reached a restricted path ({n3} chains deep)', 'AI session listed payroll documents through the connector'],
    description: 'The internal assistant\'s file-share connector — declared scoped to "public-policies" — answered a user question by walking into the payroll share: {n2} directory listings and a read on documents tagged Restricted at {company}. The session log shows the model chaining {n3} tool calls past its declared scope boundary.',
    rawLog: 'ts={sha8} ai rule=AI-AGENT-TOOL-SCOPE session={user} tool="file-share-connector" declared_scope="public-policies" calls={n3} paths_listed={n2} read_target="payroll-share" doc_tags=Restricted scope_exit=yes connector_policy=permissive disposition=revoke-reads+tighten-scope',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'Revoke the reads, tighten the connector scope to the declared path, and review the session transcript for what the model carried into its answer. Then answer why: an over-eager toolchain, or a prompt steering it there?',
    why: 'Permissive connector scopes turn retrieval drift into unauthorized reads; the directory walk past the declared boundary is the measurable overreach.',
    actions: ['Revoke the document reads + purge the session transcript', 'Tighten the connector scope + assert paths on every call', 'Replay the session to see what the answers contained', 'Route agent reads of Restricted data through human approval'],
  },
  {
    key: 'p1-ai-agent-scheduled-report', type: 'AI Agent Scope Drift', source: 'AI Gateway', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'AI-AGENT-TOOL-SCOPE', zone: 'AI plane', role: 'Assistant connectors', confidence: 'Low', device: 'AI Gateway tool-call telemetry' },
    titles: ['Scheduled report pull inside the connector scope (ticket {n3})', 'Nightly agent job reading its own report folder', 'Agent session matching its declared scope exactly', 'Weekly digest run — {n2} reads, all in-scope'],
    description: 'The connector-activity rule fired on {n2} reads by the assistant\'s scheduled digest job: every path sits inside the declared "team-reports" scope, the run matches its cron entry, and change {n3} registered the digest at {company}. The model never crossed its boundary.',
    rawLog: 'ts={sha8} ai rule=AI-AGENT-TOOL-SCOPE session="digest-job" tool="file-share-connector" declared_scope="team-reports" reads={n2} scope_exits=0 cron_match=yes change_ref="CHG-{n3}" path_assertions=all_pass disposition=allow',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'Bulk reads that stay inside the declared scope on a registered schedule are the digest working as designed. Verify the cron entry and close.',
    why: 'Volume without a boundary crossing is load, not drift — the per-call path assertions all passed.',
    actions: ['Confirm the cron entry matches the run', 'Spot-check one read\'s path against the scope', 'Close with the change reference'],
  },

  // ---------------- 6. Model registry artifact swap ----------------
  {
    key: 'p2-ai-model-artifact-swap', type: 'Model Registry Tampering', source: 'AI Gateway', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'AI Security', rule: 'AI-MODEL-ARTIFACT-SWAP', zone: 'AI plane', role: 'Model registry + inference fleet', confidence: 'High', device: 'Registry audit + inference telemetry' },
    titles: ['Model registry artifact replaced with no build behind it', 'Inference weights changed — no training run, no ticket', 'Registry push overwrote the production model {mins} minutes ago', 'Model file swapped in the registry by {user}'],
    description: 'The registry\'s production model artifact was overwritten with a file of a different hash — pushed by {user}, an identity whose training-cluster role was revoked last quarter. No training run, no evaluation record, no change ticket; {n2} inference calls have been served from the swapped weights at {company}.',
    rawLog: 'ts={sha8} ai rule=AI-MODEL-ARTIFACT-SWAP registry="model-registry" model="fraud-classifier-prod" old_sha={sha8} new_sha={sha12} pushed_by={user} role_status="training-cluster revoked 90d" build_run=none eval_record=none ticket=none inference_since_swap={n2} disposition=rollback+freeze-registry',
    mitreId: 'T1574', mitreName: 'Hijack Execution Flow', mitreTactic: 'Persistence',
    triageGuide: 'Roll the model back first (inference is serving unknown weights), then diff the two artifacts offline and audit the pushing identity\'s role revocation. A registry push without a build is a hijacked execution path, not a deployment.',
    why: 'The registry is the execution path for every inference call; an untraceable weights swap persists through every downstream model invocation.',
    actions: ['Roll back to the last built artifact immediately', 'Diff old vs new weights offline (what changed?)', 'Freeze the registry + re-audit write roles', 'Trace the {n2} served inferences for output anomalies'],
  },
  {
    key: 'p1-ai-model-version-upgrade', type: 'Model Registry Tampering', source: 'AI Gateway', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'AI Security', rule: 'AI-MODEL-ARTIFACT-SWAP', zone: 'AI plane', role: 'Model registry + inference fleet', confidence: 'Low', device: 'Registry audit + inference telemetry' },
    titles: ['Model version bump per the release record ({n3})', 'Registry promotion through the eval pipeline', 'Trained, evaluated, promoted — the full release chain', 'Production model updated after evaluation {n3} passed'],
    description: 'The production artifact changed, but the release chain is intact: training run TR-{n3}, evaluation record EV-{n3} with accuracy and threshold gates, a release note, and the promotion came from the release pipeline identity at {company}. The hash difference is the version bump itself.',
    rawLog: 'ts={sha8} ai rule=AI-MODEL-ARTIFACT-SWAP registry="model-registry" model="fraud-classifier-prod" chain="TR-{n3} -> EV-{n3} -> release-note -> promote" pushed_by="release-pipeline" build_run=yes eval_record=passed ticket="REL-{n3}" inference_since_swap={n2} disposition=allow',
    mitreId: 'T1574', mitreName: 'Hijack Execution Flow', mitreTactic: 'Persistence',
    triageGuide: 'A registry change through the full train-evaluate-promote chain with the release pipeline identity is the deployment contract. Verify the eval record and close.',
    why: 'The discriminator is the chain: build + evaluation + release identity, versus a bare push by a stale role.',
    actions: ['Verify the eval record EV-{n3} gates passed', 'Confirm the release pipeline identity pushed it', 'Close with the release reference'],
  },

  // ---------------- 7. Supplier-portal IBAN swap before the payment run ----------------
  {
    key: 'p2-ap-supplier-iban-swap', type: 'Payment Diversion', source: 'SaaS Security', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'AP-SUPPLIER-IBAN-SWAP', zone: 'Finance back office', role: 'Supplier master file portal', confidence: 'High', device: 'AP audit + session join' },
    titles: ['Supplier\'s IBAN changed minutes before the payment run', 'Vendor bank details edited from a session on {ext}', 'Supplier-portal edit redirects payout — {mins} minutes before the run', 'IBAN + VAT swap on a top vendor account'],
    description: 'Supplier "northwind-{n3} services"\'s bank details were edited from a portal session on {ext} — an ASN with no prior contact — {mins} minutes before the scheduled payment run at {company}. Both the IBAN and the VAT registration changed, and the edit skipped the re-verification workflow. {n1}K of payments were queued against the account.',
    rawLog: 'ts={sha8} ap rule=AP-SUPPLIER-IBAN-SWAP supplier="northwind-{n3}" field_change="iban+vat" session_ip={ext} session_asn=new verification_workflow=skipped mins_before_run={mins} queued_amount={n1}K approver=nobody session_provenance=none disposition=hold-payment+freeze-supplier',
    mitreId: 'T1657', mitreName: 'Financial Theft', mitreTactic: 'Impact',
    triageGuide: 'Hold the payment first (the run is minutes away), then contact the supplier through the number on the CONTRACT, never the portal. A dual-field bank edit that skipped re-verification from a fresh session is takeover of the supplier relationship, not vendor maintenance.',
    why: 'Changing where the money goes is the whole objective; the skipped verification workflow plus a fresh ASN is what separates takeover from routine.',
    actions: ['Hold the payment-run entry NOW', 'Verify bank details with the supplier out-of-band', 'Force re-verification + audit the portal session', 'Sweep other suppliers edited from the same ASN'],
  },
  {
    key: 'p1-ap-supplier-rebank-verified', type: 'Payment Diversion', source: 'SaaS Security', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'AP-SUPPLIER-IBAN-SWAP', zone: 'Finance back office', role: 'Supplier master file portal', confidence: 'Low', device: 'AP audit + session join' },
    titles: ['Supplier re-onboarding after their bank merger', 'Bank-change form with dual sign-off on file ({n3})', 'Vendor bank update through the full re-verification chain', 'IBAN change matched by the supplier\'s merger letter'],
    description: 'The supplier\'s IBAN + VAT change went through the re-verification chain: notarized bank-change form {n3}, dual sign-off, and a call-back to the contract number that answered. Their bank merged last month — the change letter is on file at {company}.',
    rawLog: 'ts={sha8} ap rule=AP-SUPPLIER-IBAN-SWAP supplier="northwind-{n3}" field_change="iban+vat" channel=re_verification form="BC-{n3} notarized" dual_signoff=yes call_back="contract number, answered" merger_letter=on_file verification_workflow=completed disposition=allow',
    mitreId: 'T1657', mitreName: 'Financial Theft', mitreTactic: 'Impact',
    triageGuide: 'A dual-field bank change through the completed verification chain with a call-back and a merger letter is the control working as designed. File the references and close.',
    why: 'Same two fields changed; the completed verification chain — form, sign-off, call-back, merger letter — is what clears it.',
    actions: ['Attach form BC-{n3} and the merger letter', 'Confirm the call-back record', 'Close with the verification reference'],
  },

  // ---------------- 8. Redemption-code bulk issuance at night ----------------
  {
    key: 'p2-fin-redemption-bulk-night', type: 'Redemption Fraud', source: 'Core Banking', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'FIN-REDEMPTION-BULK-ISSUE', zone: 'Payments + loyalty platform', role: 'Redemption code console', confidence: 'High', device: 'Loyalty audit + partner validation feed' },
    titles: ['Gift-card issuance spike at night — {n1} codes minted', 'Loyalty console minted {n1} codes after hours', 'Bulk code issuance outside any campaign window', '{n1} maximum-value codes created by {user} overnight'],
    description: 'The loyalty platform minted {n1} redemption codes, each at the maximum face value, starting 03:{mins} — outside every campaign window, from the operations console used by {user}, whose shift ended hours earlier. The first codes began validating at a partner outlet {mins} minutes later at {company}.',
    rawLog: 'ts={sha8} core rule=FIN-REDEMPTION-BULK-ISSUE codes_minted={n1} face_value=max window="03:{mins} (no campaign)" operator={user} shift_status="ended hours ago" first_validation_delay_min={mins} outlet_partner=new batch_approval=none disposition=void-codes+freeze-console',
    mitreId: 'T1657', mitreName: 'Financial Theft', mitreTactic: 'Impact',
    triageGuide: 'Void the batch before redemption drains it — the codes validate at partner outlets, so money leaves instantly — then freeze the console and investigate the operator session. Bulk minting with no campaign plus an off-shift operator is monetization, not marketing.',
    why: 'Redemption codes are bearer instruments; a night batch at maximum face value with instant partner validation is cash-out.',
    actions: ['Void the batch + alert the partner outlet', 'Freeze the ops console + the operator session', 'Review what session issued the batch (who is really at the keys?)', 'Add campaign-window + dual-approval gates on issuance'],
  },
  {
    key: 'p1-fin-redemption-promo-batch', type: 'Redemption Fraud', source: 'Core Banking', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'FIN-REDEMPTION-BULK-ISSUE', zone: 'Payments + loyalty platform', role: 'Redemption code console', confidence: 'Low', device: 'Loyalty audit + partner validation feed' },
    titles: ['Promotional code batch for the seasonal campaign ({n3})', 'Campaign issuance under the marketing plan — {n1} codes', 'Code batch inside the campaign window, dual-approved', 'Seasonal promo codes minted per campaign brief {n3}'],
    description: 'The {n1}-code batch matches the seasonal campaign brief {n3}: the window fits the campaign calendar, the face values match the brief\'s tiers, issuance came from the marketing service account, and the dual approvals are recorded at {company}.',
    rawLog: 'ts={sha8} core rule=FIN-REDEMPTION-BULK-ISSUE codes_minted={n1} face_value="per brief tiers" window="campaign calendar" operator="mktg-campaign-svc" brief_ref="CMP-{n3}" approvals=dual first_validation_delay="per plan (partner ramp)" disposition=allow',
    mitreId: 'T1657', mitreName: 'Financial Theft', mitreTactic: 'Impact',
    triageGuide: 'Issuance inside the campaign window, from the campaign service account, under a brief with dual approval, is marketing working. Verify the brief once and close.',
    why: 'The window, the values, the actor, and the approvals all match the campaign plan — nothing is off-shift or off-brief.',
    actions: ['Match the batch against brief CMP-{n3}', 'Confirm the dual-approval record', 'Close with the campaign reference'],
  },

  // ---------------- 9. Artifact-mirror overwrite ----------------
  {
    key: 'p2-scm-mirror-wheel-overwrite', type: 'Artifact Registry Compromise', source: 'SCA', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Vulnerability', rule: 'SCM-MIRROR-ARTIFACT-OVERWRITE', zone: 'Build infrastructure', role: 'Internal package mirror', confidence: 'High', device: 'Registry audit + hash monitor' },
    titles: ['Internal mirror wheel overwritten with a different build', 'Artifact hash changed with no pipeline run behind it', 'Mirror write outside the sync job — package "report-kit" replaced', 'Registry package swapped via the sync service\'s credentials'],
    description: 'The internal PyPI mirror\'s "report-kit" wheel was overwritten with a build whose hash matches nothing in the release pipeline — pushed with the mirror-sync service\'s credentials, this time from {ext}, with no pipeline run behind it at {company}. {n2} hosts pulled the swapped wheel before the hash alarm fired.',
    rawLog: 'ts={sha8} scm rule=SCM-MIRROR-ARTIFACT-OVERWRITE package="report-kit-4.3.0" old_sha={sha8} new_sha={sha12} pushed_by="mirror-sync (credential reuse)" pipeline_run=none source_ip={ext} pulls_since_swap={n2} signature=none disposition=pull-package+rotate-creds+quarantine-pulls',
    mitreId: 'T1195.002', mitreName: 'Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    triageGuide: 'Pull the package NOW (every pull is an install), rotate the sync credentials, then diff the wheels offline — the added code tells you the objective. Mirror writes without a pipeline run are supply-chain takeover.',
    why: 'The mirror is the last line every build trusts; an untraceable overwrite turns routine installs into compromise for every pulling host.',
    actions: ['Pull + quarantine the package and block re-downloads', 'Rotate the mirror-sync credentials', 'Diff the wheels + assess the {n2} pulling hosts', 'Force pipeline-run-or-reject on mirror writes'],
  },
  {
    key: 'p1-scm-mirror-sync-signed', type: 'Artifact Registry Compromise', source: 'SCA', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Vulnerability', rule: 'SCM-MIRROR-ARTIFACT-OVERWRITE', zone: 'Build infrastructure', role: 'Internal package mirror', confidence: 'Low', device: 'Registry audit + hash monitor' },
    titles: ['Mirror sync job pushed the signed release build', 'Artifact hash changed BY the pipeline run ({n3})', 'Sync job updated the package — signature verified', 'Registry refresh from release build {n3}'],
    description: 'The mirror\'s artifact hash changed because pipeline run {n3} published a new signed release: the push came from the sync job\'s registered identity, the wheel carries the release signature, and the change is in the release log at {company}.',
    rawLog: 'ts={sha8} scm rule=SCM-MIRROR-ARTIFACT-OVERWRITE package="report-kit-4.3.1" old_sha={sha8} new_sha={sha12} pushed_by="mirror-sync (registered)" pipeline_run="RL-{n3}" signature=verified release_log=entry_present source_ip=sync_subnet pulls_since_swap={n2} disposition=allow',
    mitreId: 'T1195.002', mitreName: 'Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    triageGuide: 'A hash change WITH a pipeline run, a verified signature, and the sync identity is the mirror refreshing. Verify the release-log entry and close.',
    why: 'The pipeline run plus verified signature plus release-log entry is the legitimate provenance chain — everything the bare overwrite lacked.',
    actions: ['Verify release-log entry RL-{n3}', 'Confirm the wheel signature', 'Close with the pipeline reference'],
  },

  // ---------------- 10. CI build-cache key reuse ----------------
  {
    key: 'p2-ci-cache-key-reuse', type: 'Build Cache Poisoning', source: 'SaaS Security', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Vulnerability', rule: 'CI-CACHE-KEY-REUSE', zone: 'Build infrastructure', role: 'CI runner + dependency cache', confidence: 'High', device: 'CI audit + cache provenance log' },
    titles: ['Build consumed a poisoned cache from a foreign branch', 'Cache hit on a key last written by an unprivileged fork', 'Prod build pulled cache entry {n3} with a provenance mismatch', 'Cache reuse skipped the pinned-dependency fetch'],
    description: 'The production build\'s dependency step was served from a cache key last written by a fork pull request, not the release branch — the cache-poisoning pattern where a contributor pre-seeds a cache entry and the prod build\'s key collides with it. The lockfile check reported drift but the cache layer bypassed the fetch at {company}.',
    rawLog: 'ts={sha8} ci rule=CI-CACHE-KEY-REUSE job="prod-release-build" cache_key="deps-{n3}" last_writer="fork PR #{n2} (unprivileged)" branch_provenance=mismatch lockfile_check="drift reported, fetch bypassed" artifacts="built with the foreign cache" disposition=quarantine-build+purge-cache+rebuild',
    mitreId: 'T1195.002', mitreName: 'Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    triageGuide: 'Quarantine the built artifacts, purge the cache key, and rebuild from a clean fetch. Then fix the key scheme: cache keys must include the branch scope and the lockfile hash so an unprivileged fork can never pre-seed a production path.',
    why: 'The cache layer is trusted input; a matching key from an untrusted writer turns every downstream build into the fork\'s code.',
    actions: ['Quarantine the artifacts + purge the cache key', 'Rebuild from a clean dependency fetch', 'Scope cache keys to branch + lockfile hash', 'Audit which other builds consumed the same key'],
  },
  {
    key: 'p1-ci-cache-version-bump', type: 'Build Cache Poisoning', source: 'SaaS Security', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Vulnerability', rule: 'CI-CACHE-KEY-REUSE', zone: 'Build infrastructure', role: 'CI runner + dependency cache', confidence: 'Low', device: 'CI audit + cache provenance log' },
    titles: ['Toolchain upgrade bumped the cache version ({n3})', 'Cache rebuilt after the toolchain change — ticketed', 'Fresh cache from the pinned toolchain release', 'Cache regeneration per change {n3} (hash rotated)'],
    description: 'The build\'s cache changed provenance after the toolchain upgrade in change {n3}: the key\'s version segment rotated, the first release-branch write created the fresh entry, and the lockfile hash matches the pinned state at {company}. The mechanism worked exactly as designed.',
    rawLog: 'ts={sha8} ci rule=CI-CACHE-KEY-REUSE job="prod-release-build" cache_key="deps-{n3}" last_writer="release branch (first write)" version_segment="rotated by CHG-{n3}" lockfile_hash=match signature=pinned disposition=allow',
    mitreId: 'T1195.002', mitreName: 'Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    triageGuide: 'A cache version rotation from a ticketed toolchain upgrade with a lockfile match is the mechanism working. Verify the change and close.',
    why: 'The discriminator is the writer (release branch, first write), the rotated version segment, and the lockfile match — no foreign provenance.',
    actions: ['Verify CHG-{n3} rotated the cache version', 'Confirm the lockfile hash matches the pin', 'Close with the change reference'],
  },

  // ---------------- 11. Service-principal secret added ----------------
  {
    key: 'p2-iam-sp-secret-added', type: 'App Credential Tampering', source: 'IAM', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'IAM-SP-CREDENTIAL-ADD', zone: 'Identity plane', role: 'Entra app registrations', confidence: 'High', device: 'Entra audit + Graph usage analytics' },
    titles: ['New secret on a first-party app — then a Graph call spike', 'Service principal gained a credential with no change record', 'App registration got a new secret pushed from {ext}', 'Fresh SP credential plus {n2} silent Graph reads per hour'],
    description: 'A password credential was added to the "invoice-sync" app registration — a first-party service principal that already held a valid certificate — by {user} from {ext}, with no change record. {mins} minutes later the app began pulling Graph data at {n2} requests per hour, ten times its baseline, at {company}.',
    rawLog: 'ts={sha8} iam rule=IAM-SP-CREDENTIAL-ADD app="invoice-sync" credential_type=secret added_by={user} source_ip={ext} existing_credential=certificate_valid change_record=none graph_rate="baseline x10" calls_after={n2}_per_hour disposition=revoke-secret+rotate+audit',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'Revoke the new secret first (the certificate keeps the service alive), then audit everything the app read during the spike window and re-verify the adding actor. A second credential on a healthy service principal is persistence — find out who was preparing to come back.',
    why: 'Redundant credentials on service principals survive password resets and owner rotations; the Graph spike shows the credential was used, not parked.',
    actions: ['Revoke the secret (keep the certificate, keep the service)', 'Audit the spike window\'s Graph reads', 'Re-verify the actor + source ASN', 'Alert on any credential-add to SPs with valid certs'],
  },
  {
    key: 'p1-iam-sp-cert-rotation', type: 'App Credential Tampering', source: 'IAM', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'common',
    meta: { category: 'Identity Security', rule: 'IAM-SP-CREDENTIAL-ADD', zone: 'Identity plane', role: 'Entra app registrations', confidence: 'Low', device: 'Entra audit + Graph usage analytics' },
    titles: ['Certificate rotation on the automation SP (ticket {n3})', 'Scheduled credential renewal for "invoice-sync"', 'Cert rollover per the platform calendar — old kept for overlap', 'Service credential rotated through the renewal workflow'],
    description: 'The credential change on "invoice-sync" is the quarterly certificate rotation from change {n3}: the new certificate was pushed by the platform automation identity, the old one stays valid for the 24-hour overlap, and the Graph call rate never moved at {company}.',
    rawLog: 'ts={sha8} iam rule=IAM-SP-CREDENTIAL-ADD app="invoice-sync" credential_type=certificate added_by="platform-automation" source_ip=internal change_record="CHG-{n3}" overlap_window=24h graph_rate="baseline steady" approval=recorded disposition=allow',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'Certificate rotation by the platform automation with a covering change, an overlap window, and a steady call rate is the renewal design. Verify the ticket and close.',
    why: 'The discriminator is the whole shape: automation actor, ticketed change, overlap window, no rate change, no second credential type.',
    actions: ['Verify CHG-{n3} covers the rotation window', 'Confirm the old cert\'s overlap expiry', 'Close with the ticket reference'],
  },

  // ---------------- 12. Transport rule created by a service principal ----------------
  {
    key: 'p2-egw-transport-rule-sp', type: 'Mail Rule Abuse', source: 'Collaboration', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Email Security', rule: 'EGW-TRANSPORT-RULE-SP', zone: 'Mail flow', role: 'Exchange transport rules', confidence: 'High', device: 'M365 audit + Graph audit join' },
    titles: ['Tenant-wide mail rule created by a service principal', 'Transport rule quietly BCCs {domain} on financial mail', 'Graph call from "invoice-sync" created rule {n3}', 'Hidden mail-routing rule matching invoice keywords'],
    description: 'A transport rule was created through Graph by "invoice-sync" — a service principal whose API scopes cover invoice READING, not mail-flow administration. The rule BCCs every message matching invoice or payment or IBAN to an address at {domain}. Rule creation, mailbox reads, and the new outbound pattern all started {mins} minutes apart at {company}.',
    rawLog: 'ts={sha8} collab rule=EGW-TRANSPORT-RULE-SP actor_sp="invoice-sync" api_scope_mismatch=yes rule_id="TR-{n3}" action="bcc to external {domain}" match="invoice|payment|IBAN" visibility="hidden from the default rule list" created_via=graph first_forwards_after_min={mins} disposition=remove-rule+revoke-sp+audit',
    mitreId: 'T1114.003', mitreName: 'Email Collection: Email Forwarding Rule', mitreTactic: 'Collection',
    triageGuide: 'Remove the rule, revoke the service principal\'s tokens and grants, then audit what mail already left. An app with read scopes creating mail-flow rules means its credentials are used for something it was never granted — treat the app registration as compromised.',
    why: 'A hidden tenant-wide BCC rule is collection at mail-flow level: every future invoice email leaves twice, silently, with no user action needed.',
    actions: ['Delete the rule + revoke the SP\'s tokens and grants', 'Audit already-forwarded mail (what left?)', 'Investigate how the SP authenticated (credential theft?)', 'Alert on transport-rule writes by non-admin principals'],
  },
  {
    key: 'p1-egw-journaling-deploy', type: 'Mail Rule Abuse', source: 'Collaboration', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Email Security', rule: 'EGW-TRANSPORT-RULE-SP', zone: 'Mail flow', role: 'Exchange transport rules', confidence: 'Low', device: 'M365 audit + Graph audit join' },
    titles: ['Journaling rule deployment by the messaging team ({n3})', 'Compliance journaling rule — change-board approved', 'Transport rule for the archive pipeline, ticket {n3}', 'Mail-flow rule created through the admin console (documented)'],
    description: 'The transport rule is the compliance journaling deployment: created by the messaging team\'s admin through the console under change {n3}, routing copies to the archive journal at {company}\'s internal compliance tenant, listed openly in the rule table with the change reference attached.',
    rawLog: 'ts={sha8} collab rule=EGW-TRANSPORT-RULE-SP actor="messaging-admin (console)" change_record="CHG-{n3}" rule_id="TR-{n3}" action="journal to the compliance archive" destination=internal visibility="listed, documented" created_via="admin console" scope="all mail (policy)" disposition=allow',
    mitreId: 'T1114.003', mitreName: 'Email Collection: Email Forwarding Rule', mitreTactic: 'Collection',
    triageGuide: 'A journaling rule created by a messaging admin through the console, ticketed and routing to the INTERNAL archive, is compliance infrastructure. Verify the change and the destination tenant, then close.',
    why: 'The discriminator: the actor has mail-flow rights, the destination is internal, the rule is listed and ticketed — everything the hidden version lacked.',
    actions: ['Verify change CHG-{n3} and the destination tenant', 'Confirm the rule appears in the documented table', 'Close with the change reference'],
  },

  // ---------------- 13. Bucket replication to a foreign account ----------------
  {
    key: 'p2-cspm-bucket-replication-foreign', type: 'Storage Exfiltration Rule', source: 'CSPM', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Cloud Security', rule: 'CSPM-BUCKET-REPLICATION-EXTERNAL', zone: 'Cloud storage plane', role: 'Object storage + replication config', confidence: 'High', device: 'CSPM config drift + CloudTrail' },
    titles: ['Bucket replication enabled to a foreign account', 'Cross-account replication rule on the data-lake bucket', 'Continuous sync to an account outside the org — {n1} objects moved', 'Replication config pushed by {user} in the 04:00 block'],
    description: 'A replication rule was added to the "customer-analytics-lake" bucket, streaming new objects and a retrofitted set of existing ones to an account outside {company}\'s organization. {n1} objects already replicated. The rule was pushed by {user} — a data-engineering identity whose platform team never administers this bucket — with no ticket.',
    rawLog: 'ts={sha8} cspm rule=CSPM-BUCKET-REPLICATION-EXTERNAL bucket="customer-analytics-lake" destination="external acct {sha8}" objects_replicated={n1} retrofitted_existing=yes pushed_by={user} ticket=none destination_org=outside scope="all prefixes" disposition=disable-rule+freeze-bucket+audit-destination',
    mitreId: 'T1567.002', mitreName: 'Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    triageGuide: 'Disable the rule first (it streams continuously), then freeze the bucket and quantify what left. Cross-account replication is exfiltration with a pipeline; the destination account and its contents need legal and compliance attention, not just SOC.',
    why: 'Replication turns one-time theft into standing access — every new object leaves automatically until the rule dies.',
    actions: ['Disable the rule + suspend the pushing identity', 'Quantify replicated objects (PII scope for notification duties)', 'Engage legal and compliance on the destination account', 'Alert on any replication destination outside the org'],
  },
  {
    key: 'p1-cspm-bucket-dr-replication', type: 'Storage Exfiltration Rule', source: 'CSPM', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Cloud Security', rule: 'CSPM-BUCKET-REPLICATION-EXTERNAL', zone: 'Cloud storage plane', role: 'Object storage + replication config', confidence: 'Low', device: 'CSPM config drift + CloudTrail' },
    titles: ['DR replication to the partner account (ticket {n3})', 'Cross-account replication under the DR runbook', 'Bucket mirrored to the documented DR account', 'Replication config matches the resilience plan ({n3})'],
    description: 'The replication rule on "customer-analytics-lake" matches the DR runbook: the destination is {company}\'s documented DR account inside the partner agreement, change {n3} covers the setup, and the pushing identity is the resilience-team automation.',
    rawLog: 'ts={sha8} cspm rule=CSPM-BUCKET-REPLICATION-EXTERNAL bucket="customer-analytics-lake" destination="DR partner acct (documented)" objects_replicated={n1} pushed_by="resilience-automation" change_record="DR-{n3}" destination_org="partner (agreement on file)" scope="per runbook prefixes" disposition=allow',
    mitreId: 'T1567.002', mitreName: 'Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    triageGuide: 'Replication to the documented DR account under a covering change by the resilience automation is the runbook executing. Verify the agreement and change, then close.',
    why: 'Same mechanism, different destination, actor, and ticket: the DR agreement is the discriminator.',
    actions: ['Verify the DR agreement covers the account', 'Check change DR-{n3} scope matches the bucket prefixes', 'Close with the runbook reference'],
  },

  // ---------------- 14. Physical tailgating into the lab ----------------
  {
    key: 'p2-pac-lab-tailgate-session', type: 'Physical Access Anomaly', source: 'Access Control', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Insider Threat', rule: 'PAC-LAB-TAILGATE-SESSION', zone: 'Physical + lab network', role: 'Badge system + lab jump host', confidence: 'High', device: 'Access-control reader join' },
    titles: ['Lab badge-in with no badge-out, then a privileged session', 'One badge, one held door — a server-room session followed', 'Entry {n3} with no egress, then a console login on {host}', 'Door held for an unbadged entrant; the lab saw a session'],
    description: 'Badge {user} entered the server lab at door 7 with no matching egress recorded, the reader logged a held-open event, and {mins} minutes later a privileged session started on {host} — a lab jump host — from the console. {user}\'s calendar shows them in a meeting across campus at that minute; the badge cannot have been its owner at {company}.',
    rawLog: 'ts={sha8} pac rule=PAC-LAB-TAILGATE-SESSION badge={user} door="lab-7 (restricted)" held_open_event=yes egress_record=none follow_on="console session on {host} (privileged)" badge_owner_calendar="meeting across campus" delay_min={mins} disposition=suspend-badge+correlate-session+review-door',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Suspend the badge, preserve the jump-host session logs, and pull the door camera for the held-open event. A privileged console session following an un-badged lab entry means someone physical is where they should not be — and the calendar rules out the badge owner.',
    why: 'The physical-logical join is the whole story: no egress plus a console session plus the owner provably elsewhere equals a tailgater or a cloned badge with lab access.',
    actions: ['Suspend the badge + preserve the session logs', 'Pull door-7 camera footage for the held-open event', 'Correlate the session account with the entrant', 'Add egress-required interlocks + held-open alarms on lab doors'],
  },
  {
    key: 'p1-pac-facilities-sweep', type: 'Physical Access Anomaly', source: 'Access Control', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Insider Threat', rule: 'PAC-LAB-TAILGATE-SESSION', zone: 'Physical + lab network', role: 'Badge system + lab jump host', confidence: 'Low', device: 'Access-control reader join' },
    titles: ['Facilities alarm-test sweep ({n3}) — badge-out waived', 'Door-hold events during the alarm-test window', 'Lab entries without egress during the facilities sweep', 'Access-control test covered by work order {n3}'],
    description: 'The no-egress entries at lab door 7 happened during the facilities alarm-test sweep under work order {n3}: testers badge in, hold doors deliberately, and egress is waived in test mode. Every session that followed came from the facilities test accounts, none privileged, at {company}.',
    rawLog: 'ts={sha8} pac rule=PAC-LAB-TAILGATE-SESSION door="lab-7 (restricted)" held_open_events={n2} egress_record="waived (test mode)" work_order="FO-{n3}" test_accounts=yes privileged_sessions=none camera="recorded (test log)" disposition=allow',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'No-egress entries under a facilities work order with test accounts and no privileged sessions is the alarm-test pattern. Verify the work order and close.',
    why: 'The discriminator: the work order, the waived-egress test mode, and the absence of any privileged session afterwards.',
    actions: ['Verify work order FO-{n3} and the test-mode window', 'Confirm no privileged sessions during the sweep', 'Close with the work-order reference'],
  },
]
