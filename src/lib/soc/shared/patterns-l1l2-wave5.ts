// ============================================================
// v603 wave 5 — L1/L2 ALERT WAVE 5 (the 1000-distinct-types mandate).
//
// 24 new PatternSpecs in THIS emission: 12 detection stories, each
// with a TP template AND a same-observable benign twin — the bank's
// pairing discipline. Every story was chosen against the FULL
// 815-template bank + the 713 distinct behaviour fingerprints to
// occupy GENUINELY EMPTY detection space (the distinctness rule:
// detection logic + telemetry source + attacker/benign behaviour +
// evidence pivots + analyst decision all differ from every existing
// template). All 12 ride EXISTING sensing surfaces (no new
// SOURCE_PRODUCT lanes needed).
//
// The 12 stories shipping in this wave (wave-5 core):
//   3  collab-channel-guest-harvest  team platform: external guest
//                                  added to the finance-ops channel,
//                                  then the channel history export ran
//   4  entra-pim-offwindow         privileged role activated outside
//                                  any change window, no ticket, then
//                                  used to read prod secrets
//   5  entra-ca-policy-carveout    conditional-access "require MFA"
//                                  policy got a group exclusion
//                                  minutes before a suspicious sign-in
//   8  edr-quarantine-restore      a quarantined infostealer was
//                                  restored and its folder added to
//                                  scan exclusions, same session
//  15  k8s-drain-sabotage          kubectl drain evicted prod pods at
//                                  business peak from a human account
//                                  with no change ticket
//  16  cloudtrail-snapshot-share   an EBS snapshot of the payments
//                                  instance was shared to an outside
//                                  account number
//  17  saas-ediscovery-harvest     compliance-search export of the
//                                  whole mailbox estate by an
//                                  account that gained the role today
//  20  api-graphql-abuse           GraphQL depth-12 batched operations
//                                  hammering the product API into
//                                  CPU exhaustion
//  22  rasp-mass-assignment       a profile-update request carrying
//                                  role=admin against a
//                                  public-facing app
//  25  atm-jackpotting             one ATM dispensed 40 times in 8
//                                  minutes; the journal and the
//                                  cassette counts disagree
//  30  sca-dependency-confusion    the internal package name was
//                                  registered publicly; CI pulled the
//                                  higher attacker version
//  36  vault-wide-grant            a one-job CI secret grant on
//                                  kv/prod/* stayed active for days
//                                  and was used from a dev laptop
//
// DEFERRED TO WAVE 6 (designed + gate-verified in this session's
// working tree, awaiting their transport lanes; see the resume doc
// docs/implementation/RESUME-PUSH-v603-S15.md): the mail-flow lane
// (mtx relay abuse + transport-rule BCC exfil + the EGW DL-abuse
// pair) which needs the v79/v80 email evidence package (evidence.ts
// EMAIL_V79_KEYS/PROFILES + mail-message body profiles), the four
// NEW sensing surfaces (Patch Management/WSUS update poisoning,
// Wireless LAN evil twin, Data Warehouse mass query, HRIS/Payroll
// diversion) and the remaining behaviour slots (stale SP secrets,
// rogue device enrolment, BYOVD, HID injection, fragmented-scan
// evasion, NTP time shift, workspace app scopes, shadow APIs, MCP
// tool poisoning, eval rigging, wire-recall fraud, clipboard sync,
// wormable-CVE probe joins, PLC firmware push, DC tailgate
// clusters, SIP hijack, reefer cold chain). Wave 6 ships those with
// their registration surface in one self-contained push.
//
// Registration is automatic (compilePattern): LEVEL_FIT, KEY_META,
// frequency class and difficulty stamp at import time, exactly like
// waves 1-4. All stories are L1/L2 (easy|medium) — no L3 content.
// ============================================================
import type { PatternSpec } from './patterns'

export const L1L2_WAVE5_PATTERNS: PatternSpec[] = [

  // ---------------- 3. Channel guest harvest ----------------
  {
    key: 'p2-collab-channel-guest-harvest', type: 'Channel Access Abuse', source: 'Collaboration', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Email Security', rule: 'COLLAB-GUEST-CHANNEL-EXPORT', zone: 'Team platform', role: 'Workspace channel ACLs', confidence: 'High', device: 'Workspace audit log watch' },
    titles: ['External guest in #finance-ops, then a full history export', 'Guest invite + channel export inside {mins} minutes', 'Workspace: {user} added a guest, the guest exported the channel', 'Finance channel harvested by a day-old guest account'],
    description: 'The workspace audit log at {company} shows account {user} adding external guest g-{n3} to the #finance-ops channel, and the same guest running the channel history export {mins} minutes later — a 40MB JSON download of every message, file link and decision thread. The guest account was created the same morning, the inviting account has no ticket for the add, and the export ran from an ASN that has never touched the workspace before.',
    rawLog: 'ts={sha8} collab rule=COLLAB-GUEST-CHANNEL-EXPORT actor={user} action="add guest g-{n3} to #finance-ops" ticket=none guest_age_hours=3 followup="channel history export (40MB JSON)" gap_min={mins} export_src_asn="first-seen" items="messages, file links, decision threads" site={host}',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'Invite-then-export is a two-step harvest: the guest had no reason to read finance history, let alone take a copy. Revoke the guest, reset the inviting account, rotate every secret ever posted in the channel, and scope what the export contained.',
    why: 'The sequence is the evidence: a hours-old guest, no ticket, and a full-history export from a first-seen network — no onboarding workflow produces this shape.',
    actions: ['Revoke guest g-{n3} and block its ASN at the workspace edge', 'Reset {user} and review how its session was obtained', 'Rotate credentials and links ever posted in #finance-ops', 'Pull the export manifest and treat contents as disclosed', 'Audit other channels for the same guest pattern'],
  },
  {
    key: 'p1-collab-channel-partner-onboarding', type: 'Channel Access Abuse', source: 'Collaboration', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Email Security', rule: 'COLLAB-GUEST-CHANNEL-EXPORT', zone: 'Team platform', role: 'Workspace channel ACLs', confidence: 'Medium', device: 'Workspace audit log watch' },
    titles: ['Partner onboarding: sponsor ticket SPD-{n3}, read-only guest', 'Auditor guest added under its sponsor ticket', 'Guest access with export limited to the shared channel', 'Onboarded partner guest — scoped channel, ticketed invite'],
    description: 'The guest add at {company} is the partner onboarding SPD-{n3}: the sponsor ticket names the guest, the channel is the shared project room (not finance-ops), the guest role is read-only for the pinned-announcement history, and the export that fired was the week-one onboarding digest the project manager generates for every new partner. The guest domain matches the signed partner contract.',
    rawLog: 'ts={sha8} collab rule=COLLAB-GUEST-CHANNEL-EXPORT actor="pm desk" action="add guest under SPD-{n3}" ticket="SPD-{n3} (sponsor)" channel="shared project room" guest_role="read-only, pinned history" export="week-one onboarding digest (PM-generated)" guest_domain="matches partner contract" site={host}',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'A ticketed guest in a shared project room with the digest the PM always generates is onboarding. Verify the sponsor ticket and the guest domain against the contract, then close.',
    why: 'The discriminators: sponsor ticket, non-sensitive channel, read-only scope, routine digest and a contract-matched domain — the harvest story has none of these.',
    actions: ['Verify sponsor ticket SPD-{n3}', 'Confirm the channel is the shared project room', 'Confirm the guest domain matches the partner contract', 'Close with the onboarding reference'],
  },

  // ---------------- 4. PIM activation off-window ----------------
  {
    key: 'p2-entra-pim-offwindow', type: 'PIM Abuse', source: 'IAM', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'IAM-PIM-ACTIVATION-OFFWINDOW', zone: 'Entra privileged plane', role: 'PIM role activations', confidence: 'High', device: 'Entra audit log watch' },
    titles: ['Privileged role activated at 03:xx with no ticket, then used', 'PIM: Global Reader role minted outside every window', 'Role activation {mins} minutes before a secrets read sweep', 'PIM activation — the requester is not the approver on file'],
    description: 'Entra PIM at {company} shows account {user} activating the Global Reader role at 03:{n2} with no change ticket, no incident reference, and the activation request coming from an IP the account never used before. Within {mins} minutes the role read {n1} production secrets from the key vault — activity the account has never performed in its two-year history. The on-call approver list shows nobody approved anything at that hour.',
    rawLog: 'ts={sha8} entra rule=IAM-PIM-ACTIVATION-OFFWINDOW actor={user} role="Global Reader" activation_time="03:{n2}" ticket=none incident_ref=none source_ip="first-seen for actor" secrets_read={n1} minutes_to_first_use={mins} approver_on_call="none at that hour" history="2y, zero prior secrets reads" site={host}',
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Privilege Escalation',
    triageGuide: 'A PIM activation with no ticket, a first-seen IP and an immediate secrets sweep means the account, not the schedule, was abused. Revoke the activation, reset the account, inventory every secret read, and re-seal what it touched.',
    why: 'The timing chain is the story: no ticket, nobody awake to approve, a brand-new source, and a secrets read {mins} minutes in — a legit activation carries its justification and its approver.',
    actions: ['Revoke the active PIM assignment and reset {user}', 'Inventory the {n1} secrets read and rotate the sensitive ones', 'Pull the sign-in trail for the first-seen IP and session token', 'Review MFA and session lifetimes for the privileged tier', 'Reconcile the approver log against the activation record'],
  },
  {
    key: 'p1-entra-pim-breakglass-approved', type: 'PIM Abuse', source: 'IAM', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'IAM-PIM-ACTIVATION-OFFWINDOW', zone: 'Entra privileged plane', role: 'PIM role activations', confidence: 'High', device: 'Entra audit log watch' },
    titles: ['Break-glass BG-{n3}: approved emergency role activation', 'Sev-1 incident INC-{n2} drives the 02:xx PIM activation', 'Emergency role use with incident + approver on record', 'Break-glass activation reviewed against the runbook'],
    description: 'The 02:{n2} PIM activation at {company} is break-glass BG-{n3} for Sev-1 incident INC-{n2}: the activation cites the incident, the on-call approver approved it inside the runbook window, the role used was the scoped Exchange Administrator (not Global Reader), and every action taken is logged against the incident timeline. The break-glass review meeting is already booked per the runbook.',
    rawLog: 'ts={sha8} entra rule=IAM-PIM-ACTIVATION-OFFWINDOW actor="oncall.engineer" role="Exchange Administrator (scoped)" activation_time="02:{n2}" incident="INC-{n2}" breakglass="BG-{n3}" approver="on-call approved, runbook window" actions="logged to incident timeline" review_meeting="booked per runbook" site={host}',
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Privilege Escalation',
    triageGuide: 'An emergency activation with incident, approver, scoped role and a booked review is the break-glass process doing its job. Verify INC-{n2} and the approval record, then close.',
    why: 'The discriminators: a real incident number, an on-record approver, a narrowly scoped role, and every use tied to the timeline — the abuse story has none of these anchors.',
    actions: ['Verify incident INC-{n2} and the break-glass BG-{n3} record', 'Confirm the approver entry inside the runbook window', 'Confirm the role scope and the logged actions', 'Confirm the review meeting is booked'],
  },

  // ---------------- 5. Conditional-access policy carve-out ----------------
  {
    key: 'p2-entra-ca-policy-carveout', type: 'CA Policy Tamper', source: 'IAM', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'IAM-CA-POLICY-EXCLUSION-ADD', zone: 'Entra conditional access', role: 'CA policy store', confidence: 'High', device: 'Entra policy diff watch' },
    titles: ['MFA policy edited: exclusion group added mid-incident', 'CA policy "require MFA" gains a group carve-out at 03:xx', 'Policy diff — the excluded group got a suspicious sign-in {mins} minutes later', 'Conditional-access change with no change request behind it'],
    description: 'The conditional-access policy CA-Baseline-MFA at {company} was edited to exclude security group SG-Stage-{n3} — a group created {mins} minutes before the edit — by an account that is not in the identity-engineering team. The edit carried no change request, landed at 03:{n2}, and within {mins} minutes a sign-in from a residential ASN hit a tenant app using a member of that very group. The policy is the only MFA control on that app.',
    rawLog: 'ts={sha8} entra rule=IAM-CA-POLICY-EXCLUSION-ADD policy="CA-Baseline-MFA" change="exclude group SG-Stage-{n3}" group_age_min={mins} edited_by={user} edited_at="03:{n2}" change_request=none editor_team="not identity-engineering" followup="sign-in via group member from residential ASN, gap {mins} min" site={host}',
    mitreId: 'T1484.002', mitreName: 'Domain or Tenant Policy Modification: Tenant Trust Modification', mitreTactic: 'Defense Impairment',
    triageGuide: 'Cutting an MFA hole and immediately walking a sign-in through it is a policy-shaped backdoor. Revert the exclusion, delete the stage group, reset the editing account, and invalidate every session minted under the carve-out.',
    why: 'The sequence convicts: a minutes-old group, an out-of-team editor at 03:xx, no change request, and a residential-ASN sign-in through the hole within the hour — pilot carve-outs carry tickets and named pilot users.',
    actions: ['Revert the CA-Baseline-MFA exclusion immediately', 'Delete group SG-Stage-{n3} and enumerate its members', 'Reset and investigate the editing account {user}', 'Revoke sessions minted via the carve-out after the edit time', 'Diff every other CA policy for unexplained changes'],
  },
  {
    key: 'p1-entra-ca-policy-pilot-carveout', type: 'CA Policy Tamper', source: 'IAM', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'IAM-CA-POLICY-EXCLUSION-ADD', zone: 'Entra conditional access', role: 'CA policy store', confidence: 'Medium', device: 'Entra policy diff watch' },
    titles: ['Pilot rollout PILOT-{n3}: staged exclusion under CR-{n2}', 'CA policy carve-out for the field-sales pilot, ticketed', 'Identity engineering stages a named pilot group exclusion', 'Exclusion group with a change request and an expiry'],
    description: 'The CA-Baseline-MFA edit at {company} is the staged field-sales pilot PILOT-{n3}: identity engineering excluded the named pilot group under change request CR-{n2}, the group membership is the published pilot roster, the exclusion carries an expiry date, and the rollout plan filed with the CR covers exactly this carve-out. The edit happened in business hours by the owning team.',
    rawLog: 'ts={sha8} entra rule=IAM-CA-POLICY-EXCLUSION-ADD policy="CA-Baseline-MFA" change="exclude named pilot group" pilot="PILOT-{n3}" change_request="CR-{n2}" edited_by="identity-engineering" edited_at="11:0{n3}" group="published pilot roster" exclusion_expiry="set" plan="filed with CR" site={host}',
    mitreId: 'T1484.002', mitreName: 'Domain or Tenant Policy Modification: Tenant Trust Modification', mitreTactic: 'Defense Impairment',
    triageGuide: 'A ticketed, expiring, roster-scoped exclusion by the owning team is a staged rollout. Verify CR-{n2}, the roster and the expiry, then close.',
    why: 'The discriminators: change request, owning-team editor, published roster, an expiry on the exclusion and business hours — the backdoor story inverts every one.',
    actions: ['Verify change request CR-{n2} and the filed plan', 'Match the group against the published pilot roster', 'Confirm the exclusion expiry is set', 'Close with the rollout reference'],
  },

  // ---------------- 8. Quarantine restore + exclusion ----------------
  {
    key: 'p2-edr-quarantine-restore', type: 'Quarantine Tamper', source: 'EDR', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'EDR-QUARANTINE-RESTORE-EXCLUDE', zone: 'Managed endpoints', role: 'Endpoint quarantine store', confidence: 'High', device: 'EDR action audit' },
    titles: ['Quarantined infostealer restored, its folder excluded — one session', 'AV restore + scan-exclusion add {mins} minutes apart', 'The stealer EDR caught yesterday is back on disk', 'Quarantine reversal by a local admin the host never had'],
    description: 'EDR at {company} recorded the restore of file rv-{sha8}.tmp — an infostealer quarantined yesterday — followed {mins} minutes later by a scan-exclusion on the very folder the file was restored to. The restore ran under a local admin account that host has never had, the session originated from an RDP hop, and the excluded path sits outside any software the endpoint runs. The restored binary attempted {n1} outbound connections after the exclusion landed.',
    rawLog: 'ts={sha8} edr rule=EDR-QUARANTINE-RESTORE-EXCLUDE action="restore rv-{sha8}.tmp (quarantined yesterday)" followed_by="scan exclusion on restore folder" gap_min={mins} actor="local admin (never previously on host)" session_src="rdp hop" excluded_path="no known software uses it" post_restore_beacons={n1} site={host}',
    mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    triageGuide: 'Undoing a quarantine and then blinding the scanner to the same path is defense tampering in two moves. Isolate the host, re-quarantine, kill the local admin, and trace the RDP hop that carried the session.',
    why: 'The pairing is the proof: nobody legitimately restores yesterday\'s stealer AND excludes its folder inside one session — the restore alone can be forensics, the exclusion alone can be ops, together they are evasion.',
    actions: ['Isolate {host} and re-quarantine the restored sample', 'Remove the scan exclusion and audit all exclusions on the fleet', 'Delete the unexpected local admin and rotate local admin secrets', 'Trace the RDP hop and the session origin', 'Sweep for the sample hash across the estate'],
  },
  {
    key: 'p1-edr-quarantine-restore-forensics', type: 'Quarantine Tamper', source: 'EDR', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'EDR-QUARANTINE-RESTORE-EXCLUDE', zone: 'Managed endpoints', role: 'Endpoint quarantine store', confidence: 'Medium', device: 'EDR action audit' },
    titles: ['DFIR case FC-{n3}: analyst restore into the sandbox, logged', 'Sanctioned sample restore with a case ID and no exclusions', 'Forensic quarantine pull under case FC-{n3}', 'Analyst restored the sample to the detonation VM — case-tagged'],
    description: 'The quarantine restore at {company} is forensic case FC-{n3}: the IR analyst pulled the quarantined file into the isolated detonation VM, every step tagged with the case ID, the restore destination is the sandbox share (not a production folder), and no scan exclusion was added anywhere — the sandbox has its own policy profile. The EDR console log shows the analyst\'s named account, not a local admin.',
    rawLog: 'ts={sha8} edr rule=EDR-QUARANTINE-RESTORE-EXCLUDE action="restore for case FC-{n3}" actor="ir.analyst (named account)" destination="sandbox detonation VM (isolated share)" scan_exclusion_added=none console_case="FC-{n3}" sandbox_policy="own profile" site={host}',
    mitreId: 'T1685', mitreName: 'Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    triageGuide: 'A case-tagged restore into an isolated sandbox by a named analyst, with zero exclusions, is DFIR process. Verify FC-{n3} and the sandbox share, then close.',
    why: 'The discriminators: named analyst, case ID, isolated destination and — decisive — no exclusion ever added; the tamper story is the exclusion.',
    actions: ['Verify case FC-{n3} in the IR system', 'Confirm the restore landed in the sandbox share', 'Confirm no scan exclusions were created', 'Close with the case reference'],
  },

  // ---------------- 15. K8s node drain sabotage ----------------
  {
    key: 'p2-k8s-drain-sabotage', type: 'Node Drain Sabotage', source: 'K8s Audit', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Cloud Security', rule: 'K8S-DRAIN-PROD-BUSINESS-PEAK', zone: 'Production cluster', role: 'Control plane audit', confidence: 'High', device: 'K8s audit sink' },
    titles: ['kubectl drain evicted prod pods at business peak — no change', '{n1} nodes drained from a human kubeconfig, PDBs overridden', 'Drain command with --disable-eviction against prod', 'Prod availability event: drain by an account with no on-call'],
    description: 'The K8s audit log at {company} shows a kubectl drain against {n1} production nodes at 14:xx — business peak — issued from a human kubeconfig with no change ticket and no on-call role, using --disable-eviction to steamroll the pod disruption budgets that would have protected the service. {n2} pods across the checkout and auth deployments went Pending; the autoscaler caught up in eleven minutes, but the same kubeconfig then queried the cluster secrets list. Deployments are drained by the CI service account during change windows only.',
    rawLog: 'ts={sha8} k8s rule=K8S-DRAIN-PROD-BUSINESS-PEAK action="kubectl drain --disable-eviction" nodes={n1} time="14:xx (business peak)" requester="human kubeconfig (no on-call role)" ticket=none pdbs="overridden via disable-eviction" pods_pending={n2} services="checkout + auth deployments" followup="cluster secrets list queried" normal_operator="CI service account, change windows only" site={host}',
    mitreId: 'T1489', mitreName: 'Service Stop', mitreTactic: 'Impact',
    triageGuide: 'A human draining prod at peak with PDBs overridden is sabotage wearing ops clothing — the secrets-list query after tells you it is also reconnaissance. Revoke the kubeconfig, restore the workloads, and pull the full command history of that identity.',
    why: 'The discriminator is the operator and the hour: drains belong to the CI account in change windows; a human kubeconfig at 14:xx with --disable-eviction and a secrets query after is someone else entirely.',
    actions: ['Revoke the human kubeconfig and audit its RBAC scope', 'Verify checkout/auth recovered; check for leftover evictions', 'Pull the identity\'s full command history in the cluster', 'Require PIM-style tickets for drain commands on prod', 'Alert on --disable-eviction outside change windows'],
  },
  {
    key: 'p1-k8s-drain-rolling-upgrade', type: 'Node Drain Sabotage', source: 'K8s Audit', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Cloud Security', rule: 'K8S-DRAIN-PROD-BUSINESS-PEAK', zone: 'Production cluster', role: 'Control plane audit', confidence: 'High', device: 'K8s audit sink' },
    titles: ['Rolling upgrade RU-{n3}: drains inside the change window', 'Node pool upgrade by the platform service account', 'Cordon+drain wave with PDBs honoured, ticketed change', 'Sculpted rollout: {n1} nodes, PDB-respecting, on-call aware'],
    description: 'The drain wave at {company} is rolling upgrade RU-{n3}: the platform service account cordoned and drained the {n1}-node pool inside the approved change window, PDBs were honoured (each drain waited for quorum), the upgrade plan on change CR-{n2} covers the exact order, and the on-call was notified. No eviction overrides, no business-peak timing, and no secrets queries — the service account\'s scope has none.',
    rawLog: 'ts={sha8} k8s rule=K8S-DRAIN-PROD-BUSINESS-PEAK wave="RU-{n3}" operator="platform service account" window="approved change window (CR-{n2})" nodes={n1} pdbs="honoured (drains waited for quorum)" overrides=none on_call="notified" secrets_queries=none site={host}',
    mitreId: 'T1489', mitreName: 'Service Stop', mitreTactic: 'Impact',
    triageGuide: 'A windowed, ticketed, PDB-honouring drain wave by the platform service account is a rolling upgrade. Verify CR-{n2} and the on-call note, then close.',
    why: 'The discriminators: service-account operator, change window, PDBs honoured and no follow-on secrets access — the sabotage story inverts every one.',
    actions: ['Verify change CR-{n2} and the upgrade plan order', 'Confirm PDBs were honoured across the wave', 'Confirm the on-call notification', 'Close with the upgrade reference'],
  },

  // ---------------- 16. EBS snapshot share ----------------
  {
    key: 'p2-cloudtrail-snapshot-share', type: 'Snapshot Share', source: 'CloudTrail', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Cloud Security', rule: 'CT-EBS-SNAPSHOT-EXTERNAL-SHARE', zone: 'Production AWS', role: 'EC2/EBS plane', confidence: 'High', device: 'CloudTrail data-event watch' },
    titles: ['Payments-instance EBS snapshot shared to an outside account', 'snapshot snap-{sha8} modifyAttribute: external 12-digit principal', 'Disk image of prod shared off-org minutes after creation', 'EBS snapshot created, KMS-wrapped, then shared to a stranger'],
    description: 'CloudTrail at {company} recorded the creation of EBS snapshot snap-{sha8} from the payments instance volume, followed {mins} minutes later by a modify-snapshot-attribute call adding an external 12-digit account to its share list — an account that appears nowhere in the org, vendor list or trusted-principal inventory. The creating role is the instance\'s own IAM role, the snapshot is KMS-encrypted under the payments key, and the same role has never created a snapshot before in its deployment history.',
    rawLog: 'ts={sha8} cloudtrail rule=CT-EBS-SNAPSHOT-EXTERNAL-SHARE event="CreateSnapshot snap-{sha8} (payments volume)" followup="ModifySnapshotAttribute + external 12-digit account" gap_min={mins} creating_role="instance IAM role (never snapshotted before)" share_target="not in org/vendor/trusted inventory" encryption="payments KMS key" site={host}',
    mitreId: 'T1537', mitreName: 'Transfer Data to Cloud Account', mitreTactic: 'Exfiltration',
    triageGuide: 'A shared snapshot IS the exfiltration — the whole disk leaves your boundary by one API call. Revoke the share, delete the snapshot, assume the volume\'s data (PCI scope!) is disclosed, and hunt how the instance role was abused.',
    why: 'The discriminator is the destination: a first-seen external account added minutes after a snapshot the role never takes — DR shares go to the org\'s own numbered accounts with change tickets.',
    actions: ['Remove the share and delete snap-{sha8} (keep a forensic copy first)', 'Treat the payments volume data as disclosed; engage PCI incident process', 'Investigate the instance IAM role: session, tokens, command history', 'Reconcile the external account number against org + vendor lists', 'Alert on any snapshot attribute change to external principals'],
  },
  {
    key: 'p1-cloudtrail-snapshot-dr-share', type: 'Snapshot Share', source: 'CloudTrail', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Cloud Security', rule: 'CT-EBS-SNAPSHOT-EXTERNAL-SHARE', zone: 'Production AWS', role: 'EC2/EBS plane', confidence: 'Medium', device: 'CloudTrail data-event watch' },
    titles: ['DR copy job shares the nightly snapshot to the org account', 'Snapshot share to the disaster-recovery account, as scheduled', 'DR-{n3} copy step: share to the org\'s own 12-digit DR account', 'Nightly snapshot, shared in-org, copy-verified, ticket on file'],
    description: 'The snapshot share at {company} is the DR copy job DR-{n3}: the nightly policy shares the payment-service snapshot to the organization\'s own disaster-recovery account — a 12-digit principal in the org inventory, listed in the DR runbook — under the change ticket that registered the job. The share is removed automatically after the copy verification completes, the job ran at its usual 02:xx slot, and the copy-verify step logged success {mins} minutes later.',
    rawLog: 'ts={sha8} cloudtrail rule=CT-EBS-SNAPSHOT-EXTERNAL-SHARE job="DR-{n3} (nightly policy)" shared_to="org DR account (org inventory + DR runbook)" change_ticket="on file (job registration)" share_window="removed after copy verify" run_slot="02:xx (usual)" copy_verify="success, {mins} min later" site={host}',
    mitreId: 'T1537', mitreName: 'Transfer Data to Cloud Account', mitreTactic: 'Exfiltration',
    triageGuide: 'A scheduled share to the org\'s own DR account, ticketed, with the share removed after verify, is resilience work. Confirm the account is the org DR principal and the runbook lists it, then close.',
    why: 'The discriminators: org-inventory destination, runbook listing, scheduled slot and self-removing share — the exfil story shares to a stranger and leaves it open.',
    actions: ['Confirm the 12-digit principal is the org DR account', 'Check the DR runbook lists this job and destination', 'Confirm the share was removed after copy verification', 'Close with the DR job reference'],
  },

  // ---------------- 17. eDiscovery harvest ----------------
  {
    key: 'p2-saas-ediscovery-harvest', type: 'eDiscovery Abuse', source: 'SaaS Security', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Cloud Security', rule: 'SAAS-EDISCOVERY-ROLE-GRANT-EXPORT', zone: 'M365 compliance plane', role: 'Purview/eDiscovery', confidence: 'High', device: 'SaaS audit log watch' },
    titles: ['Compliance-search export of the whole mailbox estate, role granted today', 'eDiscovery case exported {n1}GB the hour after role mint', 'Search "All-Mailbox-Items" run by an account new to the role', 'Mail-trawling export under a freshly self-granted case role'],
    description: 'The SaaS audit log at {company} shows account {user} receiving the eDiscovery Manager role {mins} minutes before creating case ED-{n3}, running the compliance search "All-Mailbox-Items" — scope: every mailbox, no custodian filter — and exporting {n1}GB of mailbox content to a personal OneDrive path. The role grant came from the same account, no legal matter exists for ED-{n3} in the case register, and the export ran outside any legal-hold or investigation window.',
    rawLog: 'ts={sha8} saas rule=SAAS-EDISCOVERY-ROLE-GRANT-EXPORT actor={user} role_grant="eDiscovery Manager (self-granted, {mins} min prior)" case="ED-{n3} (no matter in register)" search="All-Mailbox-Items (all mailboxes, no custodian filter)" export="{n1}GB to personal OneDrive path" legal_hold="none" window="outside any investigation" site={host}',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'A self-granted eDiscovery role followed by an everything-export is mail collection with a legal tool as the weapon. Strip the role, seal the case, treat the exported content as breached, and find how the account escalated itself.',
    why: 'The discriminator is the paper trail in reverse: real matters exist in the register with custodians and holds — this case has none, and the role was minted by the exporter.',
    actions: ['Remove the eDiscovery role and seal case ED-{n3}', 'Purge the exported copy from the personal OneDrive path', 'Treat the searched content as disclosed; notify privacy office', 'Trace the self-grant path (consent, PIM, admin theft)', 'Require dual-control for eDiscovery role assignment'],
  },
  {
    key: 'p1-saas-ediscovery-legal-export', type: 'eDiscovery Abuse', source: 'SaaS Security', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Cloud Security', rule: 'SAAS-EDISCOVERY-ROLE-GRANT-EXPORT', zone: 'M365 compliance plane', role: 'Purview/eDiscovery', confidence: 'High', device: 'SaaS audit log watch' },
    titles: ['Matter LM-{n3}: quarterly legal-hold export, custodian-scoped', 'Litigation export by the paralegal team — 12 named custodians', 'eDiscovery case with a registered matter and counsel sign-off', 'Scoped compliance export under matter LM-{n3}, ticketed'],
    description: 'The eDiscovery export at {company} is the quarterly litigation hold for matter LM-{n3}: the paralegal team — role held for two years, assigned by the compliance lead — ran the export scoped to the 12 named custodians in the matter register, with counsel sign-off on file and the export landing in the case\'s evidence vault, not a personal drive. The matter register lists LM-{n3} with its retention deadline, and the search log shows the custodian filter active.',
    rawLog: 'ts={sha8} saas rule=SAAS-EDISCOVERY-ROLE-GRANT-EXPORT case="LM-{n3} (matter registered)" actor="paralegal team (role 2y, compliance-assigned)" scope="12 named custodians (filter active)" signoff="counsel, on file" destination="case evidence vault" retention="deadline in register" role_origin="compliance lead, not self-granted" site={host}',
    mitreId: 'T1213', mitreName: 'Data from Information Repositories', mitreTactic: 'Collection',
    triageGuide: 'A registered matter, held role, custodian-scoped search and evidence-vault destination is legal process. Verify the matter register and sign-off, then close.',
    why: 'The discriminators: registered matter, assigned role, custodian filter, counsel sign-off and the evidence vault — the harvest story self-grants, scopes to everyone and exports to personal storage.',
    actions: ['Verify matter LM-{n3} in the register with its deadline', 'Confirm the custodian filter and the 12 names', 'Confirm counsel sign-off and the evidence-vault destination', 'Close with the matter reference'],
  },

  // ---------------- 20. GraphQL depth abuse ----------------
  {
    key: 'p2-api-graphql-abuse', type: 'GraphQL Abuse', source: 'API Gateway', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Application & API Security', rule: 'API-GRAPHQL-DEPTH-BATCH-DOS', zone: 'Product API edge', role: 'GraphQL resolver tier', confidence: 'High', device: 'API gateway schema watch' },
    titles: ['GraphQL depth-12 batched ops spinning the resolver tier to 100%', 'API suffocation: 400-op batches, depth 12, one token', 'Depth abuse against the product graph — resolver wall at 96% CPU', 'A single API key driving {n1} nested-query batches a minute'],
    description: 'The product API at {company} is under depth abuse: one API token is submitting batched GraphQL operations — {n1} operations per request at query depth 12, six levels past the documented client pattern — driving the resolver tier to 96% CPU and doubling p99 latency for every legitimate client. The token belongs to a partner integration whose real workload is depth-3 single ops at {n2}/min; the bursts come from two IPs in a hosting range the partner has never used, and the query shape fans out into the orders and users objects repeatedly.',
    rawLog: 'ts={sha8} api rule=API-GRAPHQL-DEPTH-BATCH-DOS token="partner integration" batch_ops={n1} depth=12 documented_depth=3 burst_rate="per-minute, sustained" resolver_cpu="96%" p99="doubled for all clients" source_ips="hosting range (first-seen for partner)" fanout="orders + users, repeated" legit_profile="depth-3 single ops, {n2}/min" site={host}',
    mitreId: 'T1499', mitreName: 'Endpoint Denial of Service: Application Exhaustion Flood', mitreTactic: 'Impact',
    triageGuide: 'One token burning your resolver tier with overdepth batches is resource exhaustion with a stolen credential. Throttle the token, enforce depth + complexity limits at the gateway, call the partner about the leaked key, and check what the fanout pattern was probing.',
    why: 'The discriminator is the profile mismatch: depth-12 batches from a partner whose real pattern is depth-3 singles, arriving from first-seen hosting IPs — load tests look like this but come from announced ranges with tickets.',
    actions: ['Throttle then rotate the partner token; inform the partner', 'Enforce depth/complexity limits + batch caps at the gateway', 'Block the hosting-range source IPs pending partner review', 'Analyze the fanout pattern for data-probing intent', 'Add resolver-CPU alerting tied to per-token query shape'],
  },
  {
    key: 'p1-api-graphql-loadtest', type: 'GraphQL Abuse', source: 'API Gateway', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'scanner', frequency: 'uncommon',
    meta: { category: 'Application & API Security', rule: 'API-GRAPHQL-DEPTH-BATCH-DOS', zone: 'Product API edge', role: 'GraphQL resolver tier', confidence: 'High', device: 'API gateway schema watch' },
    titles: ['Announced partner load test LT-{n3}: depth-8, off-peak window', 'Load test from the contracted range with a ticket and a kill switch', 'The deep-batch burst that is really LT-{n3} on the calendar', 'Partner load test — announced IPs, notified on-call, capped depth'],
    description: 'The GraphQL depth burst at {company} is the partner load test LT-{n3}: scheduled on the shared calendar, running from the partner\'s contracted IP range, with the on-call notified and a kill switch acknowledged. The test drives depth-8 batches at {n1} ops/minute for {mins} minutes — inside the agreed envelope — resolver CPU peaked at 71% under the profile the test was designed to validate, and the burst stopped exactly at the window end.',
    rawLog: 'ts={sha8} api rule=API-GRAPHQL-DEPTH-BATCH-DOS test="LT-{n3} (calendar + ticket)" source="partner contracted IP range" depth=8 ops_per_min={n1} duration_min={mins} on_call="notified, kill switch acked" envelope="agreed limits" resolver_cpu_peak="71%" stopped="exactly at window end" site={host}',
    mitreId: 'T1499', mitreName: 'Endpoint Denial of Service: Application Exhaustion Flood', mitreTactic: 'Impact',
    triageGuide: 'A calendar-listed test from contracted IPs with the on-call notified and a clean window-stop is capacity work. Verify LT-{n3} and the kill-switch ack, then close.',
    why: 'The discriminators: announced range, ticket, notified on-call, agreed envelope and a hard stop at window end — the attack neither announces nor stops.',
    actions: ['Verify test LT-{n3} on the calendar and its ticket', 'Confirm the source IPs are the contracted range', 'Confirm the on-call notification and kill-switch ack', 'Close with the test reference'],
  },

  // ---------------- 22. Mass assignment ----------------
  {
    key: 'p2-rasp-mass-assignment', type: 'Mass Assignment', source: 'AppSec/RASP', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Application & API Security', rule: 'RASP-PROFILE-UPDATE-ROLE-ELEVATION', zone: 'Public web app', role: 'RASP request inspection', confidence: 'High', device: 'RASP parameter-diff sensor' },
    titles: ['Profile-update request carrying role=admin accepted by the app', 'Mass assignment: is_admin=true rode a PUT /profile', 'A self-service form quietly minted an administrator', 'RASP: extra parameter in profile update, then admin routes used'],
    description: 'RASP at {company} flagged a PUT /profile request whose body carried an unexpected field — role:"admin" — that the application accepted, elevating the requesting account {user} to administrator within the web app. In the {mins} minutes that followed, the account hit {n1} admin-only routes, exported the user list, and changed a payout setting. The profile form has no visible role control; the parameter was added manually to the request, the account was created last week from the public signup, and the app\'s ORM binds request fields to the user model without a field allowlist.',
    rawLog: 'ts={sha8} rasp rule=RASP-PROFILE-UPDATE-ROLE-ELEVATION request="PUT /profile" extra_param="role:admin (accepted)" form_control="no visible role field (manual param)" account={user} account_age="1 week, public signup" followup="admin routes hit {n1}, user list export, payout setting change" gap_min={mins} orm_binding="no field allowlist" site={host}',
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    triageGuide: 'A self-service endpoint that will bind role fields is a privilege-escalation hole with a signup form in front. Strip the elevated role now, revert the payout change, and push the field-allowlist fix — then quantify what the new admin did.',
    why: 'The discriminator is the accepted parameter: the form never offers role, so its presence in the request is authored, and the admin-route usage {mins} minutes later proves intent.',
    actions: ['Demote {user} and suspend the account pending review', 'Revert the payout-setting change and audit the export', 'Add the profile endpoint to a field allowlist (ORM bind fix)', 'Review every model that binds request bodies without allowlists', 'Alert on any accepted field outside the documented form set'],
  },
  {
    key: 'p1-rasp-bulk-role-tool', type: 'Mass Assignment', source: 'AppSec/RASP', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Application & API Security', rule: 'RASP-PROFILE-UPDATE-ROLE-ELEVATION', zone: 'Public web app', role: 'RASP request inspection', confidence: 'High', device: 'RASP parameter-diff sensor' },
    titles: ['The admin console\'s bulk-role job hits the same endpoint shape', 'Bulk role assignment by the staff tool, allowlisted', 'Profile writes carrying role — from the staff operator', 'Mass role change with an operator, an approval and an allowlist'],
    description: 'The role-bearing profile writes at {company} came from the staff console\'s bulk-role tool: operator {user} (staff role, on the admin-plane allowlist) processed the department access refresh under approval AP-{n3}, the writes went through the staff API surface (separate from the public PUT /profile), the role values match the approved matrix, and RASP\'s parameter-diff flagged them only because the field name overlaps the public form. The public endpoint, checked again, still rejects role fields.',
    rawLog: 'ts={sha8} rasp rule=RASP-PROFILE-UPDATE-ROLE-ELEVATION surface="staff console bulk-role tool" operator={user} role_check="staff role on admin-plane allowlist" approval="AP-{n3}" api="staff API surface (not public PUT)" values="match approved matrix" public_endpoint_recheck="still rejects role fields" flag_reason="field-name overlap with public form" site={host}',
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    triageGuide: 'Role writes from the staff surface by an allowlisted operator under an approval, with the public endpoint still rejecting role fields, are governance working. Verify AP-{n3} and the recheck, then close.',
    why: 'The discriminators: staff API surface, allowlisted operator, approval record, matrix-matched values and a public endpoint that still says no.',
    actions: ['Verify approval AP-{n3} and the access-refresh context', 'Confirm the writes used the staff API surface', 'Re-verify the public endpoint rejects role fields', 'Close with the approval reference'],
  },

  // ---------------- 25. ATM jackpotting ----------------
  {
    key: 'p2-atm-jackpotting', type: 'ATM Cash-out', source: 'Core Banking', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'CB-ATM-DISPENSE-JOURNAL-MISMATCH', zone: 'ATM fleet', role: 'ATM journal + cassette', confidence: 'High', device: 'ATM telemetry reconciliation' },
    titles: ['One ATM dispensed 40 times in 8 minutes — journal disagrees', 'Jackpot pattern: dispense burst, three cards, cassette short', 'ATM-{n3}: journal says 40 dispenses, cash count says {n1}', 'Dispense burst at 02:xx with the anti-skim cover reported open'],
    description: 'ATM-{n3} at {company} logged {n1} cash dispenses in 8 minutes starting 02:xx — across only three cards, each hitting the per-transaction ceiling — and the end-of-day cassette count is short against the journal by the exact dispensed total. The machine\'s anti-skim cover sent an open event {mins} minutes before the burst, the dispenser firmware reports a maintenance-mode entry nobody scheduled, and the branch camera for that wall was obscured at the time. Two of the three cards were reported skim-compromised last month at a neighboring branch.',
    rawLog: 'ts={sha8} corebank rule=CB-ATM-DISPENSE-JOURNAL-MISMATCH atm="ATM-{n3}" dispenses={n1} window="8 min from 02:xx" cards=3 per_txn="ceiling hits" cassette_vs_journal="short by exact dispensed total" antiskim="cover open event, {mins} min prior" firmware="maintenance mode entered (unscheduled)" camera="wall obscured" cards_prior="2 of 3 skim-flagged last month" site={host}',
    mitreId: 'T1565', mitreName: 'Data Manipulation', mitreTactic: 'Impact',
    triageGuide: 'A dispense burst on three skim-linked cards with a journal-to-cassette gap and an unscheduled maintenance entry is a jackpotting, not a fault. Freeze the ATM, preserve the journal and firmware state, pull the two cards\' full history, and get the branch team to the machine.',
    why: 'The reconciliation gap is the physical fact: money left the cassette in a pattern the journal recorded but no legitimate flow authorizes — faults do not hit per-transaction ceilings on skim-flagged cards.',
    actions: ['Take ATM-{n3} out of service and preserve journal + firmware images', 'Pull full history on the three cards and their companion accounts', 'Review the maintenance-mode entry source and dispenser commands', 'Check the anti-skim cover and camera timeline with the branch', 'Sweep the fleet for the same firmware/maintenance signature'],
  },
  {
    key: 'p1-atm-promo-cashback', type: 'ATM Cash-out', source: 'Core Banking', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'CB-ATM-DISPENSE-JOURNAL-MISMATCH', zone: 'ATM fleet', role: 'ATM journal + cassette', confidence: 'Medium', device: 'ATM telemetry reconciliation' },
    titles: ['Cash-back promo day: legitimate dispense burst, counts reconcile', 'Branch promo PR-{n3}: elevated withdrawals, journal matches cash', 'The dispense spike that is the festival promotion', 'ATM-{n3} volume day — every count reconciles to the rupee'],
    description: 'The dispense burst at {company} is the cash-back promotion PR-{n3}: the branch festival promo drove {n1} withdrawals in the day at ATM-{n3}, many at the promo cap, but the pattern is business-hours traffic across {n2} distinct cards with normal per-card limits, the journal and the cassette reconcile to the rupee at close, no maintenance-mode entries appear, and the branch confirmed the promo queue at the machine on camera.',
    rawLog: 'ts={sha8} corebank rule=CB-ATM-DISPENSE-JOURNAL-MISMATCH atm="ATM-{n3}" promo="PR-{n3} (branch festival)" dispenses={n1} window="business hours" cards={n2} per_txn="promo cap, normal limits" reconciliation="journal == cassette at close" maintenance_entries=none camera="promo queue visible" site={host}',
    mitreId: 'T1565', mitreName: 'Data Manipulation', mitreTactic: 'Impact',
    triageGuide: 'A business-hours burst across many cards with perfect reconciliation and a confirmed promo is marketing working. Verify PR-{n3} and the reconciliation, then close.',
    why: 'The discriminators: many distinct cards, per-card limits, perfect counts and a visible queue — the jackpot story uses three cards, ceiling hits and a count gap.',
    actions: ['Verify promo PR-{n3} and the branch confirmation', 'Confirm journal-to-cassette reconciliation at close', 'Confirm no maintenance-mode entries', 'Close with the promo reference'],
  },

  // ---------------- 30. Dependency confusion ----------------
  {
    key: 'p2-sca-dependency-confusion', type: 'Dependency Confusion', source: 'SCA', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Vulnerability', rule: 'SCA-INTERNAL-NAME-PUBLIC-REG', zone: 'CI/CD supply chain', role: 'Package registries', confidence: 'High', device: 'Registry mirror diff' },
    titles: ['Internal package name registered publicly; CI pulled the higher version', 'The namespace collision: corp-utils exists in both registries now', 'Dependency confusion: semver race won by the attacker build', 'Build log shows the public registry won on version 4.0.1'],
    description: 'The internal package name corp-utils-{n3} — never published outside {company}\'s private registry — was registered on the public npm registry by a new account yesterday at version 4.0.1, one patch above the internal 4.0.0. CI builds resolved the higher public version and {n2} pipeline runs executed its postinstall hook, which reaches out to a staging domain and reads the build environment. The internal scope was never registered as an organization on the public registry, and the package\'s public description mirrors the internal README wording.',
    rawLog: 'ts={sha8} sca rule=SCA-INTERNAL-NAME-PUBLIC-REG package="corp-utils-{n3}" public_reg="registered yesterday, new account" version_race="public 4.0.1 vs internal 4.0.0" ci_runs_affected={n2} postinstall="executed (staging-domain fetch + env read)" internal_scope="never registered publicly" readme="mirrors internal wording" site={host}',
    mitreId: 'T1195.001', mitreName: 'Supply Chain Compromise: Compromise Software Dependencies', mitreTactic: 'Initial Access',
    triageGuide: 'Dependency confusion is your CI executing attacker code with your secrets in scope. Kill the resolution path (pin to the private registry), purge the package from caches and the public registry, and treat every affected build\'s environment as exposed.',
    why: 'The discriminator is the namespace theft: an internal-only name appearing publicly one version up, with a postinstall that phones home — nobody inside publishes a mirror of their own README a patch above internal.',
    actions: ['Pin resolution to the private registry; remove the public fallback', 'Purge the package from caches; request registry takedown', 'Treat {n2} affected builds\' secrets as exposed; rotate CI credentials', 'Analyze the postinstall payload and staging domain', 'Register internal scopes on public registries defensively'],
  },
  {
    key: 'p1-sca-registry-mirror-sync', type: 'Dependency Confusion', source: 'SCA', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Vulnerability', rule: 'SCA-INTERNAL-NAME-PUBLIC-REG', zone: 'CI/CD supply chain', role: 'Package registries', confidence: 'High', device: 'Registry mirror diff' },
    titles: ['The registry mirror republishing open-source deps under their own names', 'Mirror sync MS-{n3}: public packages cached, hashes intact', 'The same-name package that is the approved mirror copy', 'Internal mirror published the upstream artifact, verified byte-identical'],
    description: 'The package-name overlap at {company} is the registry mirror doing its job: the internal mirror caches public open-source packages under their real names so builds never hit the internet, the sync job MS-{n3} published upstream artifact pkg-{n3} with its hash verified byte-identical against the public registry, no postinstall behaviour differs from upstream, and the mirror\'s allowlist policy documents exactly this package. No internal-only name was involved anywhere.',
    rawLog: 'ts={sha8} sca rule=SCA-INTERNAL-NAME-PUBLIC-REG event="mirror sync MS-{n3}" package="pkg-{n3} (public open-source)" artifact="upstream, hash verified byte-identical" postinstall="unchanged from upstream" allowlist="package documented in mirror policy" internal_name_overlap=none source="approved mirror sync job" site={host}',
    mitreId: 'T1195.001', mitreName: 'Supply Chain Compromise: Compromise Software Dependencies', mitreTactic: 'Initial Access',
    triageGuide: 'A mirror republishing an upstream artifact with verified hashes and allowlist documentation is caching, not confusion. Verify MS-{n3} and the hash check, then close.',
    why: 'The discriminators: public open-source name, verified identical artifact, upstream-identical behaviour and allowlist documentation — the confusion story steals an internal name and adds a postinstall.',
    actions: ['Verify mirror sync job MS-{n3} and its allowlist entry', 'Confirm the artifact hash matches upstream byte-identical', 'Confirm no internal-only names were involved', 'Close with the mirror reference'],
  },

  // ---------------- 36. Wide vault grant never reclaimed ----------------
  {
    key: 'p2-vault-wide-grant', type: 'Wide Grant', source: 'Secrets Vault', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'VAULT-POLICY-GRANT-NO-TTL', zone: 'Secrets plane', role: 'Vault policies', confidence: 'High', device: 'Vault policy audit' },
    titles: ['A one-job grant on kv/prod/* still active days later, used from a laptop', 'Vault policy GR-{n3}: no TTL, no reclaim, human client', 'The CI secret grant that never expired — now reading from a desk', 'kv/prod/* read by a grant with no expiry, from a dev laptop'],
    description: 'Vault policy GR-{n3} at {company} — created for a one-off CI job needing kv/prod/* read — carries no TTL and was never reclaimed after the job finished. {mins} days later the grant authenticated from a developer laptop (the CI runner lives on a different subnet and identifies with the AppRole metadata), read {n1} production secrets including the database credential set, and the client string shows a human CLI session, not the CI agent. The engineer who created the grant left the rotation review that week.',
    rawLog: 'ts={sha8} vault rule=VAULT-POLICY-GRANT-NO-TTL policy="GR-{n3} (kv/prod/* read, one-off CI job)" ttl=none reclaim=never days_since_job={mins} last_auth="developer laptop (CI runner is a different subnet + AppRole metadata)" secrets_read={n1} client_string="human CLI session" review="creator skipped that week\'s rotation review" site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Privilege Escalation',
    triageGuide: 'A production-wide grant without expiry, used from a human laptop, is standing privilege in hostile hands. Revoke the grant now, rotate every secret it could read, and move CI secret access to short-lived dynamic credentials.',
    why: 'The discriminator is the client: a one-job grant serving a human CLI from a laptop subnet is not the job — and no-TTL policies outlive their purpose by design until someone revokes them.',
    actions: ['Revoke GR-{n3} immediately and audit all no-TTL policies', 'Rotate the {n1} secrets the grant could reach', 'Investigate the laptop session and the CLI client identity', 'Convert CI grants to dynamic, TTL-bound credentials', 'Add policy-age alerting for kv/prod/* scopes'],
  },
  {
    key: 'p1-vault-jit-grant-revoked', type: 'Wide Grant', source: 'Secrets Vault', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'VAULT-POLICY-GRANT-NO-TTL', zone: 'Secrets plane', role: 'Vault policies', confidence: 'High', device: 'Vault policy audit' },
    titles: ['Just-in-time grant minted, used once, revoked at job close', 'JIT grant GR-{n3}: TTL bound, auto-revoked, from the CI subnet', 'The wide-scope grant that expired exactly on schedule', 'CI job\'s temporary policy: TTL on record, revoke logged'],
    description: 'Grant GR-{n3} at {company} is the just-in-time pattern working: the CI job\'s policy was minted with a 2-hour TTL bound to the job token, every authentication came from the CI runner subnet with the AppRole metadata intact, the job read only the {n1} secrets its manifest lists, and the policy revoked itself at TTL expiry with the revoke logged {mins} minutes after job close. The audit shows no human CLI session anywhere in the grant\'s life.',
    rawLog: 'ts={sha8} vault rule=VAULT-POLICY-GRANT-NO-TTL policy="GR-{n3} (JIT, 2h TTL bound to job token)" auth_source="CI runner subnet, AppRole metadata intact" secrets_read="manifest-listed ({n1})" revoke="self-revoked at TTL, logged {mins} min after job close" human_sessions=none site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Privilege Escalation',
    triageGuide: 'A TTL-bound JIT grant, CI-subnet-only access, manifest-limited reads and a logged self-revoke is the design goal. Verify the TTL record and the revoke log, then close.',
    why: 'The discriminators: TTL from birth, CI-only source, manifest-scoped reads and a logged revoke — the standing-grant story has no TTL and a human on the client end.',
    actions: ['Verify the TTL binding on the job token', 'Confirm all auth came from the CI subnet with AppRole metadata', 'Confirm the revoke log entry after job close', 'Close with the JIT reference'],
  },
]
