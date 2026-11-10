// ============================================================
// CyberRange SOC — Academy 4.0 quiz bank expansion · CLOUD-401
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the new lesson content.
// ============================================================
import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per new lesson; ids = lesson ids. */
export const CLOUDX_KC: QuizBankEntry[] = [
  {
    id: 'cloud-09',
    questions: [
      {
        q: 'At 21:47 a sign-in for a payment-operations analyst is blocked by policy CA-BlockLegacyVPN with error 53003, yet at 22:31 the same account performs mailbox reads through the non-interactive stream. What explains the continuing activity?',
        options: [
          'The Conditional Access policy is misconfigured and only appears to block',
          'The block stopped new authentication, but tokens already issued keep the stolen session alive',
          'The non-interactive stream bypasses all Conditional Access policies permanently',
          'The 22:31 activity belongs to a different user with the same display name',
        ],
        answer: 1,
        explain: 'A Conditional Access block evaluates at authentication time; refresh-token redemptions by an already-stolen session continue until sessions and refresh tokens are revoked. The worked case separates the blocked attempt (the control working) from the live session (the incident).',
        hint: 'Re-read the Conditional Access section: what does a block never touch?',
      },
      {
        q: 'Identity Protection raises atypical travel for user dana.reyes: successful sign-ins from Lisbon and Seoul 55 minutes apart. What does this detection actually measure?',
        options: [
          'Two successful authentications from geographically impossible locations within the window',
          'A failed brute-force attempt from one of the two cities',
          'A password found in a public leak and used from a new country',
          'A token issued to a different device than the one that requested it',
        ],
        answer: 0,
        explain: 'Atypical travel compares two successful sign-ins against physical travel feasibility, computed offline with possible delay. Failed attempts never generate it, and leaked credentials are a separate detection about the password itself rather than any session.',
        hint: 'The risk-detections section distinguishes what each detection measures — is it success-based or not?',
      },
      {
        q: 'A user shows risk state dismissed three times in two weeks, re-entering at-risk state days later, and every dismissal carries no comment. What is the strongest next step?',
        options: [
          'Close the case: dismissed means the risk engine cleared it',
          'Disable the account pending password reset in all cases',
          'Identify who dismissed the detections and pull their role and activity alongside the user risk timeline',
          'Raise the user risk level manually and wait for the next detection',
        ],
        answer: 2,
        explain: 'The dismissed state is a workflow claim, not a verdict: repeated dismissals without remediation or comments mean either the cause was never fixed or the dismisser is involved. Audit names who dismissed, when and from what role — dismissal authority is identity-plane privilege.',
        hint: 'The risk states section tells you what to hunt in the transitions — who dismissed what?',
      },
      {
        q: 'The audit log shows a PIM activation of Exchange Administrator at 02:10, approved by an approver who is on leave, justification urgent fix with no ticket, followed by transport-rule changes inside the eight-hour window. What does PIM contribute to the investigation?',
        options: [
          'Nothing: PIM activations are routine administrative noise',
          'Only the password reset history of the activating user',
          'The activation request, the approver identity, the duration window and the actions inside it — the escalation record',
          'Proof that the activation was legitimate because it was approved',
        ],
        answer: 2,
        explain: 'PIM logs the request (who, role, scope, duration, justification), the approval chain and the window boundaries; the directory actions inside the window are then compared against the justification. An off-shift approver and ticket-less urgency are findings, not legitimacy.',
        hint: 'The PIM section: what records does every activation leave behind, and what do you compare inside the window?',
      },
      {
        q: 'At 23:58 an audit row shows Update conditional access policy: a group of 12 accounts was excluded from the MFA requirement, with no change ticket, by an actor who PIM-activated Global Administrator 20 minutes earlier. Why is this called the kill-switch change?',
        options: [
          'It only affects the 12 excluded accounts, so the blast radius is small',
          'It silently removes the enforcement every CA-dependent detection presumes, while looking like routine change',
          'It disables the sign-in log for the excluded group members',
          'It downgrades the entire tenant license from E5 to E3',
        ],
        answer: 1,
        explain: 'Excluding a group from MFA degrades the control every downstream detection assumes, and the single modest audit row looks like routine tuning. Combined with a fresh PIM activation and no ticket, this is the modern equivalent of cutting the alarm before the break-in.',
        hint: 'The policy-change section names the highest-value audit operations — and why they are the kill-switch.',
      },
    ],
  },
  {
    id: 'cloud-10',
    questions: [
      {
        q: 'XDR incident INC-4471 groups a phish delivered to 12 recipients, a Word-to-powershell execution on device NW-LT-4412, and an atypical-travel detection on svc-portal-sync, a service account that never signed in from that device. What shared element most likely holds the grouping together?',
        options: [
          'A validated user-device ownership edge from inventory',
          'A shared corporate egress proxy IP linking the device traffic and the service account',
          'A common mailbox delegate relationship',
          'The same malware family verdict on all three alerts',
        ],
        answer: 1,
        explain: 'Shared infrastructure — a NAT or proxy address — is the weakest edge type and a classic false stitch. The service account never owned the device; only the egress IP overlapped. Validate each edge (ownership, sign-ins, attribution) before treating the incident graph as ground truth.',
        hint: 'The stitching section names the two structural lies — which one joins unrelated entities here?',
      },
      {
        q: 'You need the delivery record and verdict for an invoice-themed phish that reached 12 mailboxes before any endpoint activity appeared. Which advanced hunting table answers first?',
        options: [
          'DeviceProcessEvents',
          'IdentityLogonEvents',
          'CloudAppEvents',
          'EmailEvents',
        ],
        answer: 3,
        explain: 'EmailEvents carries delivery and verdict records — the phish before it landed. DeviceProcessEvents is the process tree, IdentityLogonEvents the on-prem logon story, and CloudAppEvents the SaaS activity feed; the mail-to-endpoint chain starts in EmailEvents joined by recipient within a tight window.',
        hint: 'The four-horsemen section assigns each table a plane — which one watches the mail plane?',
      },
      {
        q: 'Automated investigation soft-deleted an invoice-template email across the tenant after a phish verdict, but finance reports the template was legitimate. What is the review obligation on the analyst?',
        options: [
          'None: automated actions carry their own approval',
          'Only review automated actions when severity is High',
          'Restore the mail and disable the automation level permanently',
          'Review every automated action — automated containment of a false positive is business impact at machine speed',
        ],
        answer: 3,
        explain: 'Every automated action needs analyst review regardless of automation level: read the investigation summary, check the cited evidence, confirm the containment was proportionate. Disabling automation outright throws away the speed that contains real attacks; the review is the safeguard.',
        hint: 'The automation section explains why your signature still belongs on every action taken.',
      },
      {
        q: 'Your tenant is E3-only and leadership asks for the stitched mail-to-endpoint investigations a vendor demo showed. What is the honest design answer?',
        options: [
          'Buy the E5 add-on silently and absorb the cost',
          'Export mail verdicts, endpoint detections and the unified audit log into the SIEM, build the correlation manually, and document the E5 gap with a cost line',
          'Tell leadership that XDR correlation is impossible without third-party tools',
          'Run the same investigations from the Azure portal instead',
        ],
        answer: 1,
        explain: 'E3 lacks automated investigation, advanced hunting over mail tables, real-time Identity Protection detections and the on-prem identity sensor — but the underlying signals can be exported to a SIEM and correlated by hand. Name the gap with a cost line: an unnameable gap never gets funded.',
        hint: 'The licensing section: what does the honest E3 plan export, and what does it document for leadership?',
      },
      {
        q: 'A hybrid estate runs without Defender for Identity sensors on its domain controllers. Which part of an identity attack is invisible to the SOC?',
        options: [
          'Cloud sign-ins from new geographies',
          'The on-prem protocol story: Kerberos ticket abuse, NTLM relay and directory-sync reconnaissance before they become cloud events',
          'OAuth consent grants in the tenant',
          'Conditional Access policy changes',
        ],
        answer: 1,
        explain: 'The identity sensor parses identity protocols at the domain controllers — the on-prem half of hybrid identity attacks. Cloud sign-ins, consents and policy changes are all visible from Entra logs without it; the Kerberos and NTLM prelude is the blind spot.',
        hint: 'The signal-quality section explains why identity attacks start on-prem — which sensor watches that half?',
      },
    ],
  },
  {
    id: 'cloud-11',
    questions: [
      {
        q: 'An investigator needs to know who granted Contributor at subscription scope to service principal deploy-worker-b7, and when. Which log answers?',
        options: [
          'The Entra ID sign-in log only',
          'The Azure Activity Log: Microsoft.Authorization/roleAssignments/write rows',
          'The resource provider diagnostic settings of the virtual machines',
          'The Azure resource health events',
        ],
        answer: 1,
        explain: 'RBAC changes are control-plane events written to the Activity Log with operation roleAssignments/write, naming the caller, the principal, the role and the scope. The Entra audit log tells you who created the principal; the Activity Log tells you what it was granted.',
        hint: 'The RBAC section names the two operation families that matter — which one records a grant?',
      },
      {
        q: 'At 03:12 a service principal nobody recognizes deploys a VM with a public IP into rg-prod-payroll-eu. After establishing the timeline, what is the first pivot?',
        options: [
          'Delete the VM immediately to prevent data loss',
          'Trace the principal to its origin: creation event, credential additions and the actor behind them, across the Entra audit log',
          'Reboot the subscription quota monitor',
          'Open a ticket for the platform team to rename the principal',
        ],
        answer: 1,
        explain: 'The control-plane timeline anchors the incident; the identity plane explains it. Pull when the SPN was created, when its certificate was added, by which actor and from where — in the worked case the credential traced to a certificate committed to a public repository, which is the root cause.',
        hint: 'The worked investigation traces the principal first — which log holds its creation and credential events?',
      },
      {
        q: 'An Automation Account in the platform subscription suddenly runs a new runbook that enumerates storage accounts, and the runbook inherits a managed identity with broad data rights. Which escalation pattern is this?',
        options: [
          'Self-grant loop on the subscription',
          'Managed-identity hijack through the automation path',
          'Confused deputy in the resource provider',
          'Impossible travel on the automation identity',
        ],
        answer: 1,
        explain: 'Automation accounts run code under a trusted managed identity: compromising the account, or planting a runbook inside it, inherits its permissions without touching a credential. The self-grant loop is a different pattern, and the confused deputy is an IAM-trust concept, not this.',
        hint: 'The escalation-patterns section names four shapes — which one runs code under an inherited identity?',
      },
      {
        q: 'Twelve days before a suspicious deployment, the policy assignment that blocked public IPs on rg-prod-payroll-eu was deleted, and a CanNotDelete lock on a database was removed two days later. How should the investigation read this?',
        options: [
          'Unrelated hygiene work by the platform team',
          'Coincidence: policy changes are routine in large subscriptions',
          'Guardrail tampering preceding the heist — pull a wider Activity Log window and read backwards from the incident',
          'Evidence of a failed deployment attempt only',
        ],
        answer: 2,
        explain: 'Sophisticated actors remove the guardrails before using their privileges: policy assignments, locks, protection plans and diagnostic settings — the last one being anti-forensics. Tamper rows precede the main event by hours or days, so the timeline must extend well before the alert timestamp.',
        hint: 'The guardrail-tampering section tells you how far back to read — and in which direction.',
      },
      {
        q: 'Your standing hunt counts roleAssignments/write per caller per day. One caller shows 14 writes in a day against a 90-day baseline of zero. What is the correct disposition?',
        options: [
          'Auto-close: automation performs role changes all the time',
          'Escalate to critical without further checks',
          'Treat as role churn: verify against change tickets and the caller identity — reorganization or attack, both deserve a look',
          'Suppress the caller from the hunt permanently',
        ],
        answer: 2,
        explain: 'Role churn above baseline is either an organizational change or an attack; the discriminator is the change ticket and the caller identity. Never auto-close (the pattern has caught real self-grants) and never blanket-suppress — suppression must be documented, expiring and scoped.',
        hint: 'The recurring-hunts section defines the role-churn hunt — what decides reorganization versus attack?',
      },
    ],
  },
  {
    id: 'cloud-12',
    questions: [
      {
        q: 'A secure-score recommendation about an exposed RDP port on VM az-legacy-sql02 arrives in the same feed as a runtime alert about a sudoers modification on the same VM. How should the two be handled?',
        options: [
          'Both page the on-call analyst with equal priority',
          'Both go to the weekly posture review',
          'The runtime alert pages the SOC now; the port recommendation routes to posture triage with an owner and a fix SLA',
          'The recommendation is dismissed because a runtime alert supersedes it',
        ],
        answer: 2,
        explain: 'Runtime alerts are incidents today; posture findings are risk tomorrow. Split the feeds: runtime to the SOC queue with severity mapping, posture to a weekly triage. When a posture finding is exploited in a runtime alert, the incident report should cite it — that citation is how posture work gets prioritized.',
        hint: 'The queueing-discipline section draws the risk-tomorrow versus incident-today line.',
      },
      {
        q: 'Defender for Cloud flags a sudoers modification on az-legacy-sql02 by process /usr/sbin/visudo from an ops jump host, with no change ticket in 90 days and no CMDB entry for the added account dbmaint2. What is the next evidence set?',
        options: [
          'The subscription billing records',
          'On-box session evidence plus the Activity Log join: who logged in, what script ran, and whether any control-plane event correlates',
          'The VM availability state and resource health',
          'A support case with the cloud provider',
        ],
        answer: 1,
        explain: 'The runtime alert names the process; the investigation needs the session (login records, shell history, the script and its provenance) and the control plane (no JIT request, no runbook). In the worked case the on-box versus repository diff and an admitting operator separated unauthorized change from attacker persistence.',
        hint: 'The worked investigation cross-checks two planes — which log proves no management-plane path was used?',
      },
      {
        q: 'A just-in-time access request at 03:00 opens RDP on a production VM for an engineer whose team has no change window. What does the JIT record itself provide the investigator?',
        options: [
          'The full packet capture of the session',
          'The named principal, the requested port and duration, the source IP and the approval trail — a time-boxed window to correlate against on-box sessions',
          'Nothing: JIT only configures the firewall',
          'The disk encryption state of the VM',
        ],
        answer: 1,
        explain: 'JIT events are control-plane evidence: who asked, for which port on which VM, from which IP, for how long, approved by whom. An unexpected JIT request is either pre-compromise reconnaissance or the access itself — and it joins cleanly to on-box session logs inside the window.',
        hint: 'The JIT section describes what every request logs — think named principal plus time box.',
      },
      {
        q: 'After wiring Defender for Cloud into the SIEM, runtime alerts arrive without the resource-group field, and analysts cannot join them to Activity Log context. What is the failure?',
        options: [
          'The protection plan on the subscription expired',
          'Connector anatomy: the export dropped a join key — test the pipeline with a sample alert before trusting it',
          'Azure Activity Log retention of 90 days',
          'The VMs are agentless-scanned only',
        ],
        answer: 1,
        explain: 'The connector decides what survives: severity mapping, feed splitting and — critically — the fields that make alerts actionable (resource ID, severity, intent, remediation). An alert that cannot be joined back to its control plane generates tickets that bounce. Test with a sample alert before trusting the pipeline.',
        hint: 'The connector section names the fields whose loss breaks the join back to the control plane.',
      },
      {
        q: 'A subscription reports 40 percent of VMs without the protection agent. During an investigation with no detections on those VMs, what does that number mean?',
        options: [
          'The VMs are protected at runtime by agentless scanning',
          'Silence from the unagented third is not evidence — it is the confidence interval on every no-detection conclusion',
          'Agentless scanning covers runtime behavior with a 24-hour delay',
          'Only the agented VMs generate posture findings',
        ],
        answer: 1,
        explain: 'Agentless scanning sees configuration and package inventories, not behavior — runtime detection requires the agent. Know the onboarding percentage per subscription and treat it as the confidence interval on every no-detection conclusion; never let a dashboard imply runtime parity it does not have.',
        hint: 'The honest-limits section: what exactly does agentless coverage see, and what does it never see?',
      },
    ],
  },
  {
    id: 'cloud-13',
    questions: [
      {
        q: 'CloudTrail shows nothing while the finance-reports-prod bucket was swept overnight with 5,412 GetObject calls, yet the role had read access. What is the most likely cause of the silence?',
        options: [
          'The trail was tampered with by the attacker',
          'S3 data events were never enabled for the bucket — object-level reads are opt-in and off by default',
          'CloudTrail only records writes to S3 by design',
          'The bucket is encrypted with a customer-managed key',
        ],
        answer: 1,
        explain: 'Data events are off by default, billed per event, and enabled per event source — the most common AWS blind spot. Management events show which role could read the bucket but not whether it did; S3 server access logs are the clunky fallback record when data events were never switched on.',
        hint: 'The management-versus-data section names the single most common AWS blind spot — check the trail configuration.',
      },
      {
        q: 'GuardDuty raises CredentialAccess:IAMUser/AnomalousBehavior at 02:44, but the CloudTrail window shows the deviant behavior began at 02:31. What is the correct division of labor between the two sources?',
        options: [
          'GuardDuty is the record; CloudTrail only confirms delivery',
          'Both sources are redundant — use whichever loads faster',
          'GuardDuty is the tripwire that marks where behavior deviated; CloudTrail supplies the verb-by-verb record before, during and after',
          'CloudTrail anomalies always lag GuardDuty by 24 hours',
        ],
        answer: 2,
        explain: 'GuardDuty is the managed anomaly layer: it flags that a principal broke its 90-day profile. CloudTrail is the forensic record: what was enumerated, read and changed, and when the behavior actually started — thirteen minutes before the tripwire fired in the worked case.',
        hint: 'The correlation-workflow section: which source finds the anomaly and which supplies the record?',
      },
      {
        q: 'To quiet a recurring GuardDuty finding from a scheduled pentest, an engineer archives the entire finding type across all accounts with no owner and no review date. What is wrong with this suppression?',
        options: [
          'Nothing: archive rules are the intended workflow',
          'Only high-severity findings can be archived',
          'Suppression must be documented, expiring and scoped to the specific finding type, account and resource — never blanket',
          'The rule will expire automatically after 30 days',
        ],
        answer: 2,
        explain: 'Blanket archive rules on whole finding families are the decay pattern attackers benefit from most — especially anomalies on privileged roles. Done right, suppression carries a written reason, an owner, a review date and a tight scope. Archive rules do not expire on their own; the discipline is yours.',
        hint: 'The suppression section defines the three properties of suppression done right.',
      },
      {
        q: 'An attacker holding a long-lived IAM user key calls get-session-token, then chains three AssumeRole hops, then signs in to the console from a region the account never used. What does each maneuver achieve?',
        options: [
          'It disables CloudTrail for the session',
          'It adds MFA requirements to the session automatically',
          'It layers session identities over the original key and moves activity outside the profiled region and MFA baseline',
          'It extends the role maximum session duration to 24 hours',
        ],
        answer: 2,
        explain: 'Temporary credentials hide the original access-key lineage behind session identities; assumed-role chains add more nesting, visible only in the session-issuer lineage; new-region console access sits outside geo baselines, often without MFA. Detection: baseline session-issuer depth and flag first-seen regions and MFA-less console logins.',
        hint: 'The stealth-patterns section explains what get-session-token does to attribution.',
      },
      {
        q: 'A Kubernetes incident on an EKS cluster produces no control-plane evidence. What should have been checked before the incident?',
        options: [
          'Nothing: EKS audit logs are on by default with every trail',
          'EKS audit logs are enabled per cluster and shipped separately from CloudTrail — plus VPC DNS logs and Lambda data events per function',
          'The org trail automatically includes all member-account data events',
          'GuardDuty covers EKS audit events natively with no configuration',
        ],
        answer: 1,
        explain: 'EKS audit logs are a per-cluster enablement shipped to CloudWatch — not part of the trail. VPC DNS logs are per-VPC, Lambda data events opt-in per function, and org trails cover management events only unless data events are explicitly configured. The coverage audit decides what every future investigation can know.',
        hint: 'The coverage-gaps section lists what to check before you need it — where do EKS logs land?',
      },
    ],
  },
  {
    id: 'cloud-14',
    questions: [
      {
        q: 'At 02:14 CloudTrail records UpdateAssumeRolePolicy on svc-lambda-invoicer-prod adding an unknown external account to the trust policy, followed by two AssumeRole events from that account. What is the attack pattern?',
        options: [
          'Password spraying against the Lambda service',
          'Role-jacking: the trust-policy edit re-addresses an existing trusted role to the attacker account',
          'A confused deputy caused by a cloud provider bug',
          'Credential exfiltration from the Lambda environment only',
        ],
        answer: 1,
        explain: 'Role-jacking edits the role rather than stealing a credential: the trust-policy change makes the role work for the attacker by design. The confused deputy is the underlying trust problem (a policy wider than intended use); the CloudTrail evidence is the UpdateAssumeRolePolicy event and the source account of the subsequent assumptions.',
        hint: 'The role-jacking section names three shapes — which one edits an existing role trust?',
      },
      {
        q: 'A privileged role in the payments account carries a trust policy admitting any principal in a partner organization, though only one partner service was ever intended. What is this design smell called?',
        options: [
          'Privilege escalation via role chaining',
          'The confused deputy problem: over-permissive trust letting external principals invoke your privileged role',
          'Resource-based policy inheritance',
          'Cross-account replication misconfiguration',
        ],
        answer: 1,
        explain: 'The deputy holds real power; the confusion is about whose request it serves. Trust policies wider than the legitimate use requirement — wildcards, unscoped principals — are the detectable evidence: pull trust-policy versions and the source accounts of actual assumptions against design intent.',
        hint: 'One section is dedicated to this problem — what does the trust policy admit that it should not?',
      },
      {
        q: 'A three-year-old CI access key is used at 02:14 from a VPS range never seen before for that user. Why does detecting this differ from detecting abused temporary credentials?',
        options: [
          'Both are detected identically by finding severity',
          'Long-lived key compromise shows usage-context anomaly and key age; session abuse shows session-context deviation per role profile',
          'Temporary credentials cannot be abused, only leaked',
          'Long-lived keys are logged only in CloudWatch, not CloudTrail',
        ],
        answer: 1,
        explain: 'The two credential worlds fail differently: static keys leak as standing secrets and surface as new ASN, new API mix, first-use-in-months and age; temporary credentials are normal short-lived objects whose abuse is session-shaped — unusual issuance time, chain depth, duration. Key-style rules on session traffic produce noise, not detections.',
        hint: 'The long-lived versus temporary section: what shape does each failure mode take?',
      },
      {
        q: 'A jacked role is being assumed live. The trust policy has been reverted, but sessions issued before the revert are still active. What ends them?',
        options: [
          'Waiting for the 12-hour maximum session duration',
          'An inline deny policy conditioned on aws:TokenIssueTime earlier than the revocation moment',
          'Rebooting the EC2 instances in the account',
          'Rotating the password of the IAM user who edited the policy',
        ],
        answer: 1,
        explain: 'Credentials already issued survive the trust revert. The documented mechanism: attach an inline deny conditioned on token issue time earlier than the revocation moment — every prior session fails on next use. The key that performed the edit still rotates afterward, but the deny is what clears the room.',
        hint: 'The containment section gives the order: close the door, then clear the room — with what condition?',
      },
      {
        q: 'While reconstructing a three-hop role chain across accounts, what does the nested sessionContext and sessionIssuer data in each AssumeRole event provide?',
        options: [
          'The password of the originating user',
          'The lineage: source account and principal of each hop, MFA state and the issuer of the calling session — readable like a stack trace',
          'Only the final role ARN and nothing about the origin',
          'The CloudWatch logs of the Lambda functions involved',
        ],
        answer: 1,
        explain: 'Each event carries the role ARN, the session name, the source IP and the userIdentity block whose nested session context preserves the chain origin across hops. Read it like a stack trace: each hop is a privilege boundary question — what the caller could do before and after.',
        hint: 'The AssumeRole-chain section tells you how to walk hops — what reads like a stack trace?',
      },
    ],
  },
  {
    id: 'cloud-15',
    questions: [
      {
        q: 'The audit log shows 41 create pods/exec calls by svc-ledger-reconciler against payment pods from source IP 203.0.113.44 with user-agent python-client, though the account normally runs one cron job at 04:00 from in-cluster IPs. What does the mismatch indicate?',
        options: [
          'The cron job was rescheduled to a new cluster',
          'Service-account token theft and replay: the right identity acting from the wrong source with the wrong client',
          'A Kubernetes version upgrade changing user-agents',
          'The audit level was switched to Metadata mid-run',
        ],
        answer: 1,
        explain: 'Projected tokens live in the pod; stealing one gives an external actor the identity without any credential event. The combination — external source IP, foreign user-agent, no owning workload, no new pods — is the theft signature. Confirm by finding the process inside the pod that read the token file.',
        hint: 'The attack-patterns section: which pattern is visible as the right identity from the wrong source?',
      },
      {
        q: 'Beyond the verb and the object, which set of fields makes the Kubernetes audit log decisive for attribution?',
        options: [
          'The container image size and pull duration',
          'The user, the sourceIPs and the userAgent of every call — plus the authorization decision and its reason',
          'The node CPU and memory limits',
          'The etcd storage backend version',
        ],
        answer: 1,
        explain: 'Attribution rests on who (user, groups, service account), from where (sourceIPs), with what client (userAgent — kubectl announces itself) and whether authorization said yes and why. The verb-object pair without those fields names the action but not the actor, and the actor is the investigation.',
        hint: 'The audit-log section lists the fields per event — which three identify the caller?',
      },
      {
        q: 'A developer applies a pod spec with privileged true, hostPID and a hostPath mount of the root filesystem. Why does the SOC treat this as an escape attempt?',
        options: [
          'It is only a performance tuning pattern',
          'Those flags hand the pod the node itself: kernel interfaces, host processes and the host filesystem — a pre-built container escape',
          'It disables the audit log for that namespace',
          'It is required by all monitoring agents and always benign',
        ],
        answer: 1,
        explain: 'Privileged pods with hostPID, hostNetwork or hostPath root mounts are the standing escape primitives — after escape, the node is the story and the audit log goes quiet, which is why admission controls reject them and their creation is alertable. Some agents legitimately need host access; the discriminators are workload identity and change record.',
        hint: 'The attack-patterns section: which pod creation flags are pre-built escapes?',
      },
      {
        q: 'Six hours after an exec spike into payment pods, the SOC opens the case — but two of the implicated pods have restarted. What anchors the durable record?',
        options: [
          'The replacement pods, which contain the same evidence',
          'Nothing: restarted pods mean the case cannot proceed',
          'The control-plane audit log, which survives pod churn, while node snapshots capture what the pods lost',
          'The cluster DNS cache',
        ],
        answer: 2,
        explain: 'The ephemeral-fingerprint problem: pods die and filesystems vanish, but the audit log lives outside the cluster lifecycle. Build timelines from control-plane records; use node and runtime evidence for depth captured fast at detection time — spec, logs, image reference and node, captured immediately on suspicion.',
        hint: 'The ephemeral-fingerprint section: where does permanence live when pods do not?',
      },
      {
        q: 'On EKS, an analyst needs exec command detail for a payment-namespace incident, but the audit records show only metadata. What is the constraint?',
        options: [
          'Enable RequestResponse audit level in the EKS console per namespace',
          'EKS audit depth is fixed: control-plane logs ship to CloudWatch at a depth you cannot configure per namespace',
          'Exec commands are never logged in Kubernetes',
          'Install the Kubernetes dashboard to read exec history',
        ],
        answer: 1,
        explain: 'EKS control-plane audit logs are enabled per cluster and shipped to CloudWatch with fixed depth — metadata-level detail, with payload-level logging not configurable there. AKS ships audit logs with level options via diagnostic settings; GKE splits always-on admin activity from opt-in data access.',
        hint: 'The EKS-AKS-GKE section compares where the logs land — and what depth you control.',
      },
    ],
  },
  {
    id: 'cloud-16',
    questions: [
      {
        q: 'At 01:58 the internal registry records a push of payments/reconciler:1.4.7 by build-bot-qa, an account that has never pushed to that repository, and at 02:30 the production cluster pulls it on a rolling update. What are the first three evidence sources to correlate?',
        options: [
          'The VM sizes, the network load balancer logs and the billing export',
          'Registry push and pull logs, the Kubernetes audit and admission logs, and the image layer inspection by digest',
          'The developer HR records, the office badge system and the VPN logs',
          'Only the container runtime logs on a single node',
        ],
        answer: 1,
        explain: 'The registry names who pushed which digest when; admission logs show why the pull was allowed (a name-based allowlist with no digest validation); the audit log shows the deployment update that triggered the rollout from a commit that never merged. Layer inspection then reveals the payload and any embedded credential without running the image.',
        hint: 'The worked investigation correlates three logs before touching the image — which three?',
      },
      {
        q: 'Secret scanning of image digest sha256:9f3a finds a registry token in plaintext inside an intermediate layer, though the final image configuration shows no token. Why does the secret still count as exposed?',
        options: [
          'Tokens in images are automatically rotated by the runtime',
          'A secret removed in a later layer still exists in the earlier one — layers are immutable and the credential is readable by anyone holding the digest',
          'Container registries encrypt all layers at rest, hiding the token',
          'The token only works inside the cluster network',
        ],
        answer: 1,
        explain: 'Image layers are immutable: deleting a file or a secret in a later layer masks it in the running container, but the earlier layer still carries it, extractable by anyone who can pull the digest. Embedded credentials persist forever — rotation is the only fix, and the digest is the blast-radius query.',
        hint: 'The risk-surface section explains layer immutability — what does removing a secret in a later layer really do?',
      },
      {
        q: 'A workload spec references an image by tag, but the pod imageID reports a digest different from what the spec pointed at when it was written. What is this condition and its common causes?',
        options: [
          'Registry corruption; restore from backup',
          'Image drift — floating tags, cache misconfiguration, node-level pulls or deliberate replacement; each is a finding until explained',
          'A Kubernetes API server bug; restart the controller',
          'Normal behavior: digests change on every pod start',
        ],
        answer: 1,
        explain: 'Drift is the gap between the expected image identity and the running one. Comparing the spec digest with the runtime imageID per pod is cheap enough to run continuously; tag floats are an invisible change channel into production, which is why pinning by digest is the boundary.',
        hint: 'The drift-detection section: what gap does the digest comparison expose, and how often should it run?',
      },
      {
        q: 'A critical CVE lands in a logging package and the platform team must answer which running workloads carry it. What makes that answer possible, and what anchors the running-versus-expected comparison?',
        options: [
          'The cluster DNS records and service catalog',
          'SBOMs generated at build — the inventory query — plus digest comparison between the spec and the runtime imageID per pod',
          'The container registry tag list alone',
          'Developer interviews and the release calendar',
        ],
        answer: 1,
        explain: 'The SBOM turns which shipped images contain the package into one query; drift detection compares expected digests with running imageIDs to establish what is actually executing. Together they scope both the artifact fleet and the running fleet — and post-incident the same pair scopes a planted dependency.',
        hint: 'The admission-and-SBOM section: what question becomes one query instead of a week?',
      },
      {
        q: 'A registry tag on a production repository was deleted at 03:40, and a new image was pushed under the same tag 20 minutes later. What forensic property of registries helps the investigation?',
        options: [
          'Tag deletion is logged but manifests are erased immediately',
          'Deleting a tag does not delete the manifest: the digest remains queryable, so both content versions can be compared and attributed',
          'Registries keep no record of tag operations',
          'The new push inherits the old image signature automatically',
        ],
        answer: 1,
        explain: 'Untagged-image forensics: the manifest survives under its digest until garbage collection, so you can reconstruct exactly what content lived under the deleted tag, who deleted it and what replaced it. Anchor identity on digests — tags are labels humans move.',
        hint: 'The registry-evidence section covers tag deletions — what remains queryable after the tag is gone?',
      },
    ],
  },
  {
    id: 'cloud-17',
    questions: [
      {
        q: 'A pull request modifying one line of a build script executes in a workflow that uses pull_request_target with a checkout of the PR head, and a long-lived package-registry token leaves the runner toward a paste service. Why did the untrusted code see the secret?',
        options: [
          'The CI platform shares all secrets with all workflows by design',
          'pull_request_target runs in the privileged base-repo context with secrets available — checking out the PR head then executes attacker code with that privilege',
          'The PR author was an organization member with read access to secrets',
          'The runner was compromised separately before the pull request',
        ],
        answer: 1,
        explain: 'The trap flips the safe default: the plain pull_request trigger runs untrusted code without secrets; pull_request_target grants the privileged context, and a checkout of the untrusted ref executes attacker-controlled code inside it. The remediation is architectural — never check out untrusted refs in privileged workflows.',
        hint: 'The pull_request_target section explains exactly which context the workflow runs in.',
      },
      {
        q: 'A self-hosted runner executing pull-request code initiates SMB connections to internal file servers minutes after a build. Why is the runner called the beachhead into the corporate network?',
        options: [
          'Runners hold the source code of the company',
          'It sits inside the corporate network with pipeline privileges, so code execution on it reaches internal resources no hosted runner could',
          'SMB is required for build artifacts by the CI platform',
          'The runner shares credentials with every employee laptop',
        ],
        answer: 1,
        explain: 'A self-hosted runner is a corporate-network machine that executes semi-trusted code: compromise reaches internal file shares, databases and directories directly. Detection: runner IPs appearing in corporate ranges doing unexpected protocols; the structural fix: hosted runners or hardened, isolated runner pools.',
        hint: 'The attack-surface section: what does a self-hosted runner have that a hosted one never does?',
      },
      {
        q: 'A pipeline uses a long-lived cloud deploy key stored as a runner environment variable. Why is this described as a standing breach?',
        options: [
          'Environment variables are encrypted at rest in the CI system',
          'Whoever reads the environment once holds the credential until rotation — the exfiltration need not coincide with the intrusion',
          'Long-lived keys are physically copied to every build machine',
          'CI systems log all environment variables by default',
        ],
        answer: 1,
        explain: 'A static secret is compromised once and usable until rotated: the intrusion (reading the environment) and the damage (using the key) can be months apart. OIDC federation removes the secret — the runner exchanges a short-lived, audience-bound token for cloud roles pinned to repository and ref.',
        hint: 'The secrets-in-CI section contrasts the two storage patterns — what does federation remove?',
      },
      {
        q: 'Which signal combination most strongly indicates workflow-file tampering in a repository?',
        options: [
          'A new workflow file committed by an account outside the platform team, plus first-time secret access from that workflow, plus runner egress to a paste service',
          'An increase in fork count and star count over a week',
          'A failed login to the CI web console',
          'Slower build times reported by developers',
        ],
        answer: 0,
        explain: 'The pipeline detections: new or modified workflow files outside the owning team; first-time secret access by a job; runner egress anomalies (paste services, tunnels — any external destination on self-hosted runners); build anomalies breaking baselines. The combination separates tampering from routine platform work.',
        hint: 'The detection section lists the pipeline signals — which combination names tampering?',
      },
      {
        q: 'A pipeline compromise is confirmed: a runner environment was readable for six hours. What is the correct response scope?',
        options: [
          'Rotate only the one token seen in the exfiltrated logs',
          'Revoke everything the pipeline can reach, rebuild artifacts from known-good commits, and treat every artifact built in the window as suspect until verified',
          'Wait for evidence of artifact poisoning before rotating anything',
          'Delete the repository and recreate it from a mirror',
        ],
        answer: 1,
        explain: 'You cannot prove what was read from a compromised environment, so everything reachable rotates; the signing ledger then scopes trust — artifacts after the compromise are rebuilt from verified commits and re-signed. The pipeline is not clean because the attacker left; it is clean because it was rebuilt.',
        hint: 'The response section gives the unforgiving order — revoke, rebuild, then what?',
      },
    ],
  },
  {
    id: 'cloud-18',
    questions: [
      {
        q: 'The stledgerarchive storage account, a four-year-old archive whose keys were never rotated, shows overnight blob reads from a hosting-provider ASN with an SDK user-agent the estate never deployed, plus ListBlobs sweeps where only PutBlob ever appeared. What is the triage rule at work?',
        options: [
          'Any single anomaly pages the SOC as critical',
          'Age alone proves compromise; open a breach notification immediately',
          'Aligned anomalies in usage grammar — new ASN, new user-agent, new operation mix on one identity — make confirmed credential misuse',
          'Storage diagnostic logs cannot record user-agents, so the alert is unreliable',
        ],
        answer: 2,
        explain: 'The grammar of a stolen key: new user-agent, new ASN, new operation mix. Any one is noise; the combination on a stable identity is a finding. In the worked case, three-of-three plus no change record and no approved new consumer made it confirmed misuse rather than a new integration.',
        hint: 'The detection-signals section: how many aligned anomalies convert noise into a finding?',
      },
      {
        q: 'A storage account that has authenticated with key version v1 for a year suddenly shows v2 SAS tokens in the logs, with no rotation ticket anywhere. What is the correct reading?',
        options: [
          'The provider rotated the key automatically; no action needed',
          'Version skew on a stable identity demands a change record — no record makes it an incident candidate',
          'SAS versions change every month by design',
          'The v1 key has expired and v2 is the automatic replacement',
        ],
        answer: 1,
        explain: 'Key versioning is an underrated detection: a new version appearing after a long stable history means somebody rotated. Either an administrator with a reason, or an attacker minting access — and the change events decide which. No change record: treat it as an incident candidate, not a mystery.',
        hint: 'The versioning section asks the question — a v2 after a year of v1 means who did that?',
      },
      {
        q: 'Which metrics make up the rotation-debt audit for secrets in an estate?',
        options: [
          'Encryption algorithm, key length and certificate authority',
          'Age per secret, last-use, scope breadth and copy count across locations',
          'Number of vaults, their regions and their availability zones',
          'Password complexity policy and reset intervals for humans',
        ],
        answer: 1,
        explain: 'The debt audit: how old (the four-year storage key), when last used (unused keys are suspendable), how broad (account-wide keys where a scoped grant would do), how many copies (code, CI, images, tickets). Reported quarterly like vulnerability counts — every overdue key is a vulnerability with an owner and a due date.',
        hint: 'The debt-audit section: which four metrics per secret feed the quarterly report?',
      },
      {
        q: 'A compromised storage account key is in active exfiltration use right now, and no legitimate consumer holds that key — the backup service uses the other key. What is the correct runbook move?',
        options: [
          'Rotate-then-revoke: mint new credentials and migrate consumers before killing the old key',
          'Do nothing until the data owner approves rotation',
          'Regenerate the compromised key immediately — revoke-first is correct under active use, and no outage exists because no consumer holds it',
          'Disable the storage account entirely',
        ],
        answer: 2,
        explain: 'The order decision keys on attacker activity level: active exfiltration gets revoke-first; a historical leak with no current use gets the staged rotation. Here regeneration is instant containment with zero outage — the consumer check (which key the backup service uses) is the runbook step that makes it safe.',
        hint: 'The runbook section: what input decides rotate-then-revoke versus revoke-then-rotate?',
      },
      {
        q: 'A platform team reports 40 new managed identities created this quarter, but the count of static storage account keys is unchanged. What is the honest assessment?',
        options: [
          'Great progress: identities created is the goal',
          'The identities replaced the keys in use; the count simply lags',
          'Half-migration trap: identities created beside still-valid static secrets is posture theater — the metric is secrets deleted',
          'Managed identities cannot replace storage account keys',
        ],
        answer: 2,
        explain: 'A managed identity added beside a still-valid key changes nothing an attacker would notice. The migration metric is static secrets deleted: convert consumers by blast radius, then delete the key — the deletion is the deliverable. Otherwise the sprawl audit simply grows a second column.',
        hint: 'The structural-fix section names the metric that matters — created or deleted?',
      },
    ],
  },
]

/** Module assessments — 5 questions per new module; ids = module ids. */
export const CLOUDX_REWIND: QuizBankEntry[] = [
  {
    // cloud401-m5 · Identity Protection and the Defender Stack (cloud-09, cloud-10)
    id: 'cloud401-m5',
    questions: [
      {
        q: 'A blocked 53003 sign-in for analyst amara.okoye is followed an hour later by non-interactive mailbox reads from a different ASN. Beyond the password reset, what must containment include?',
        options: [
          'Re-enabling legacy authentication for the account',
          'Revoking refresh tokens and invalidating sessions — the block never touched the already-issued token',
          'Deleting the Conditional Access policy that fired',
          'Raising the user risk level to high and waiting',
        ],
        answer: 1,
        explain: 'The block is the control working on new authentication; the live stolen session survives until sessions and refresh tokens are revoked. Containment that starts with the password leaves the token session alive to re-mint persistence while the checklist is worked.',
        hint: 'Cloud-09 meets the CA block: re-read what a Conditional Access block never touches.',
      },
      {
        q: 'At 02:10 a PIM activation of Application Administrator is approved by an on-leave approver with a two-word justification, and app registrations follow inside the window. What evidence chain does PIM provide?',
        options: [
          'Only the final role name',
          'The request with justification, the approver identity, the duration window — plus the directory actions inside the window to compare against the stated reason',
          'The password hash of the activating user',
          'Nothing beyond what the sign-in log already shows',
        ],
        answer: 1,
        explain: 'PIM logs the request, the approval chain and the window boundaries; the investigation compares actions inside the window against the justification. Standing assignments that bypass PIM entirely are the adjacent pattern to check in the same sweep.',
        hint: 'Cloud-09 covers PIM as what kind of trail — and what do you compare inside the window?',
      },
      {
        q: 'XDR incident INC-4471 stitches a phish, a Word-to-powershell execution on NW-LT-4412, and an atypical-travel hit on svc-portal-sync, which never used that device. What validates or breaks the endpoint-to-identity edge?',
        options: [
          'The severity of the travel detection',
          'Independent checks: user-device ownership from inventory truth and actual sign-ins — a shared egress proxy IP is the weakest edge',
          'The number of alerts grouped in the incident',
          'Whether the mail verdict is high-confidence phish',
        ],
        answer: 1,
        explain: 'Grouping is a hypothesis per edge. The device chain validated with query joins; the identity signal joined only via a shared proxy IP — coincidental grouping. Validate each edge with ownership and sign-in evidence before treating the incident as one story.',
        hint: 'Cloud-10 teaches edge validation — which edge type is the structural lie?',
      },
      {
        q: 'An E3-only tenant wants automated containment of phish like the vendor demo showed. What is the honest plan?',
        options: [
          'Purchase a standalone email gateway and hope for parity',
          'Export the mail verdicts, endpoint detections and unified audit log to the SIEM, build the correlation and containment playbooks manually, and document the E5 gap with a cost line',
          'Disable all mail delivery until E5 is procured',
          'Automated investigation works identically on E3 tenants',
        ],
        answer: 1,
        explain: 'Automated investigation, advanced hunting over mail tables, real-time Identity Protection detections and the on-prem identity sensor are E5 surface. The E3 answer: export the signals you have, correlate in the SIEM, automate containment there — and name the gap so it can be funded rather than discovered mid-incident.',
        hint: 'Cloud-10 names the licensing gap honestly — what does the E3 plan export and what does it document?',
      },
      {
        q: 'A break-glass account signs in at 03:00 during a declared outage. What is the correct SOC disposition?',
        options: [
          'Silence: break-glass accounts are excluded from monitoring',
          'Immediate disable of the account pending review',
          'A verification event on a short clock: call the named owner, confirm against the emergency log and the declared incident',
          'Treat as confirmed compromise and rotate all directory credentials',
        ],
        answer: 2,
        explain: 'Break-glass activity is almost never an intrusion — but almost never is not never, and attackers target exactly the exclusion list. The disposition is neither silence nor paging: verify against the emergency log with a short clock, and hunt any change to the account that does not correlate with a declared incident.',
        hint: 'Cloud-09 covers the emergency doors — what disposition fits almost-never?',
      },
    ],
  },
  {
    // cloud401-m6 · Azure Control Plane Defense (cloud-11, cloud-12)
    id: 'cloud401-m6',
    questions: [
      {
        q: 'At 03:12 service principal deploy-worker-b7 deploys a VM with a public IP into rg-prod-payroll-eu, and the 30-day Activity Log shows the policy assignment blocking public IPs was deleted 12 days earlier. How should the timeline be read?',
        options: [
          'Two unrelated events separated by coincidence',
          'Guardrail tampering preceding the heist — the deletion is the prologue, and the identity plane (who created the principal, who added its certificate) completes the story',
          'A failed platform automation with no security relevance',
          'Evidence that the VM deployment was authorized',
        ],
        answer: 1,
        explain: 'Sophisticated actors remove guardrails before using privileges; tamper rows precede the main event by days. The two-log discipline applies: the Activity Log tells what was done to resources, and the Entra audit log tells which identity gained the power — in the worked case the certificate traced to a public repository.',
        hint: 'Cloud-11: read the resource-group log backwards — and bring which second log?',
      },
      {
        q: 'Which Azure Activity Log operation family is the highest-value evidence for privilege-escalation investigations?',
        options: [
          'Microsoft.Authorization roleAssignments and roleDefinitions writes — grants, custom role creation, scope',
          'Microsoft.Insights diagnosticSettings reads',
          'Microsoft.Resources subscriptions locations reads',
          'Microsoft.Consumption usage details queries',
        ],
        answer: 0,
        explain: 'Role assignments name who granted which role to which principal at which scope; custom role definition writes are the quiet way to mint Owner-equivalent privilege. Subscription-scope grants outrank their resource-group appearances, and self-grants are the discriminator between automation and intrusion.',
        hint: 'Cloud-11 calls RBAC changes the keys to the kingdom — which operations write them?',
      },
      {
        q: 'Defender for Cloud flags a sudoers modification on az-legacy-sql02 at 14:12; change control has no ticket and the CMDB does not know the added account dbmaint2. What distinguishes attacker persistence from a rogue configuration script?',
        options: [
          'Nothing: both require the same response',
          'The session evidence and provenance: who logged in, what script ran, whether the on-box script matches the repository version — the worked case closed as unauthorized change, not intrusion',
          'The VM age: legacy VMs are always compromised',
          'The alert severity alone decides',
        ],
        answer: 1,
        explain: 'The runtime alert is the event; the discrimination comes from session evidence (a jump-host login, an admitting operator, a hand-edited script versus the repository version) plus the control-plane absence (no JIT, no runbook). Same alert shape, opposite dispositions — the evidence decides, not the severity.',
        hint: 'Cloud-12 worked case: what separated persistence from a rogue script?',
      },
      {
        q: 'A just-in-time access request opens RDP on a production VM at 03:00 for an engineer whose team has no change window. What does the JIT record give the investigation?',
        options: [
          'The payload of the RDP session',
          'The named principal, the port, the duration, the source IP and the approval trail — a time-boxed window to correlate against on-box sessions',
          'Only the fact that a firewall rule changed',
          'The disk image of the VM automatically',
        ],
        answer: 1,
        explain: 'JIT is control-plane evidence: who asked, for what, from where, for how long, approved by whom. An unexpected request is pre-compromise reconnaissance or the access itself, and it joins cleanly to on-box session logs inside the window.',
        hint: 'Cloud-12 treats JIT as forensic evidence — what five attributes does each request carry?',
      },
      {
        q: 'How should posture findings and runtime alerts be routed, and why?',
        options: [
          'One merged queue with severity as the only sort key',
          'Runtime alerts page the SOC now (incident today); posture findings feed a weekly triage with owner and fix SLA (risk tomorrow) — and incident reports cite exploited posture findings',
          'Both batch to a weekly review to save analyst attention',
          'Posture findings page the on-call; runtime alerts wait for correlation',
        ],
        answer: 1,
        explain: 'A runtime alert is an event that happened; a posture finding is a condition that persists. Mixing them burns SOC credibility on score drift while real alerts drown. The bridge: when a posture finding is exploited in a runtime alert, the incident report cites it — that citation is how posture work gets prioritized.',
        hint: 'Cloud-12 draws the queueing line — what clock does each feed run on?',
      },
    ],
  },
  {
    // cloud401-m7 · AWS Beyond CloudTrail (cloud-13, cloud-14)
    id: 'cloud401-m7',
    questions: [
      {
        q: 'An assumed-role chain (IdentityCenterReadWrite to OrgDeploymentRole to prod-db-admin) is followed by a 5,412-object GetObject sweep on finance-reports-prod, and GuardDuty fired 13 minutes after the behavior began. What does each source contribute?',
        options: [
          'GuardDuty provides the object list; CloudTrail the anomaly timing',
          'GuardDuty is the tripwire marking the anomaly; CloudTrail is the verb-by-verb record, with data events naming the objects and flow logs the destination',
          'Neither source can establish exfiltration',
          'CloudTrail only records the role chain, not the object reads',
        ],
        answer: 1,
        explain: 'GuardDuty flags that a principal broke its profile; CloudTrail reconstructs the chain and — with data events enabled — enumerates exactly which objects were read; flow logs establish where the bytes went. The combination produced a defensible exfiltration statement in the worked case.',
        hint: 'Cloud-13 gives each source a role — tripwire, record, and the third source for exfil?',
      },
      {
        q: 'Why can a 5,000-object S3 GetObject sweep leave CloudTrail completely silent?',
        options: [
          'S3 operations are never logged',
          'Data events are opt-in per event source and off by default — management events only show who could read, not who did',
          'The attacker disabled the trail first in all cases',
          'GetObject is a write operation and writes are not logged',
        ],
        answer: 1,
        explain: 'Object-level activity is data-plane: recorded only when data events are enabled per event source, billed per event. The first act of any AWS investigation is auditing trail configuration; S3 server access logs are the fallback record when the enablement never happened.',
        hint: 'Cloud-13 names this the most common AWS blind spot — what is off by default?',
      },
      {
        q: 'At 02:14 the trust policy of svc-lambda-invoicer-prod is edited to admit an unknown external account, which then assumes it twice. What is the full containment sequence?',
        options: [
          'Rotate the Lambda function code and redeploy',
          'Revert the trust policy, revoke live sessions via a token-issue-time deny, then rotate the long-lived key that performed the edit and hunt its leak path',
          'Delete the Lambda function to remove the role',
          'Reboot the EC2 instances in the account and wait for session expiry',
        ],
        answer: 1,
        explain: 'Closing the door (the trust revert) stops new assumptions but not issued credentials — the inline deny conditioned on token issue time clears the room. The root cause is the standing CI key that performed the edit: it rotates (or becomes federation) and its leak path gets its own case.',
        hint: 'Cloud-14 containment order: close the door, clear the room — then what?',
      },
      {
        q: 'What evidence in a chain of AssumeRole events lets you reconstruct a cross-account escalation that spans three hops?',
        options: [
          'Only the final role ARN in the headline fields',
          'The nested sessionContext and sessionIssuer lineage: source account and principal per hop, MFA state and session names — read like a stack trace',
          'The EC2 instance type of the caller',
          'The CloudWatch alarm history for the roles',
        ],
        answer: 1,
        explain: 'Each event carries the role ARN, the session name, the source IP and the userIdentity block whose nested context preserves the chain origin. Each hop is a privilege boundary question — what the caller could do before and after — and the MFA flag shows where multifactor silently disappeared.',
        hint: 'Cloud-14 reads chains like stack traces — where in the event does the lineage live?',
      },
      {
        q: 'A GuardDuty finding family keeps firing during a scheduled pentest. What does suppression done right look like?',
        options: [
          'Archive the entire finding type org-wide until the pentest ends, then leave the rule in place',
          'A blanket rule on all anomaly findings for the pentest accounts only',
          'A documented reason, a named owner, a review date and a filter scoped to the specific finding type, account and resource',
          'No suppression: assign an analyst to close each finding manually',
        ],
        answer: 2,
        explain: 'Suppression done right is documented, expiring and scoped — never blanket, never unowned. Quarterly, re-read every archive rule as an attacker would: each is a hole in the tripwire, and the ones suppressing anomalies on privileged roles are the ones attackers would thank you for.',
        hint: 'Cloud-13 defines the three properties of suppression — what are they?',
      },
    ],
  },
  {
    // cloud401-m8 · Kubernetes and Container Security (cloud-15, cloud-16)
    id: 'cloud401-m8',
    questions: [
      {
        q: 'svc-ledger-reconciler executes 41 pods/exec calls into payment pods from external IP 203.0.113.44 with user-agent python-client, and the audit log shows list secrets enumeration of 19 secrets. What is the confirmed attack and its tell?',
        options: [
          'A compromised kubelet on the node, visible only in runtime logs',
          'Service-account token theft: the right identity from the wrong source with the wrong client — confirmed by the source-IP mismatch and the missing owning workload',
          'A Kubernetes API server exploit bypassing RBAC',
          'A misconfigured cron job running early',
        ],
        answer: 1,
        explain: 'Projected tokens live in the pod; theft gives the identity without a credential event. The signature: external source IP, foreign user-agent, no owning workload, no new pods. Blast radius scopes by image and node; in the worked case the token was read by a planted dependency inside the pod.',
        hint: 'Cloud-15: what combination of audit fields confirms token theft over credential misuse?',
      },
      {
        q: 'A pod pulls image digest sha256:9f3a pushed at 01:58 by build-bot-qa, an account that never pushed to that repository. Admission allowed the pull because the repository name matched the allowlist. What gate would have stopped it?',
        options: [
          'A larger worker node pool',
          'Tag-based allowlisting with weekly reviews',
          'Signature verification plus digest pinning — only images signed by known signers, referenced by immutable digest, may run',
          'Disabling the cluster autoscaler',
        ],
        answer: 2,
        explain: 'A name-based allowlist is a suggestion; signed images with digest pinning are a boundary. The worked case also found an embedded registry token in the added layer — layer inspection is non-destructive and should be the standard first move on any image suspect.',
        hint: 'Cloud-16: name-based allowlist versus what — and which one is a boundary?',
      },
      {
        q: 'A developer pod spec requests privileged true, hostPID and a hostPath mount of the host root filesystem. Why is this treated as a pre-built escape?',
        options: [
          'It only affects the developer namespace',
          'Those flags hand the pod the node: kernel interfaces, host processes and the host filesystem — after escape the audit log goes quiet and runtime telemetry takes over',
          'Privileged pods cannot execute code',
          'hostPath is required by all log collectors and therefore always safe',
        ],
        answer: 1,
        explain: 'The privileged-pod family — privileged, hostPID, hostNetwork, hostPath root — is the standing escape primitive, which is why PodSecurity admission rejects them by policy level and their creation is alertable. Legitimate host access exists for some agents; the discriminators are workload identity and change record.',
        hint: 'Cloud-15 attack patterns: which pod creation flags hand over the node?',
      },
      {
        q: 'A critical CVE lands in a package and the platform team must answer which running workloads carry it. What makes the answer possible, and what anchors the running-versus-expected comparison?',
        options: [
          'The cluster DNS records and service catalog',
          'SBOMs generated at build — the inventory query — plus digest comparison between the spec and the runtime imageID per pod, which is drift detection',
          'The container registry tag list alone',
          'Developer interviews and the release calendar',
        ],
        answer: 1,
        explain: 'The SBOM turns which shipped images contain the package into one query; drift detection compares expected digests with running imageIDs to establish what is actually executing. Together they scope the artifact fleet and the running fleet — post-incident the same pair scopes a planted dependency.',
        hint: 'Cloud-16 pairs two tools: the inventory that answers queries and the gap that detects drift.',
      },
      {
        q: 'Two implicated pods restarted before capture, and one node is still running. What is the correct evidence strategy?',
        options: [
          'Reopen the case from the replacement pods, which contain identical state',
          'Abandon the runtime evidence; the audit log alone suffices',
          'Anchor the timeline in the control-plane audit log (which survives churn), snapshot the running node now, and never restart what you have not yet captured',
          'Restart the node to clear the compromise before evidence collection',
        ],
        answer: 2,
        explain: 'Ephemerality cuts both ways: dead pods lose their filesystems, but the audit log lives outside the cluster lifecycle. Capture fast on suspicion — spec, logs, image reference, node — snapshot node disks, export images by digest, and let remediation follow capture, never precede it.',
        hint: 'Cloud-15 ephemerality plus cloud-16 forensics: where does permanence live, and what comes first?',
      },
    ],
  },
  {
    // cloud401-m9 · CI/CD and Secrets Compromise (cloud-17, cloud-18)
    id: 'cloud401-m9',
    questions: [
      {
        q: 'A one-line build-script change in an open pull request runs under pull_request_target with a checkout of the PR head, and a registry token leaves the runner toward a paste service. What is the root cause category?',
        options: [
          'A compromised developer laptop with stealer malware',
          'The pull_request_target footgun: privileged context executing untrusted code',
          'A dependency-confusion attack on the build environment',
          'An insider with write access abusing review approval',
        ],
        answer: 1,
        explain: 'pull_request_target grants the base-repo context with secrets available; checking out the untrusted ref executes pull-request code inside it. The remediation is architectural: never check out untrusted refs in privileged workflows, scope tokens per job, and lint workflows for the pattern — it is statically detectable.',
        hint: 'Cloud-17 dedicates a section to this classic footgun — which trigger and which checkout?',
      },
      {
        q: 'After a confirmed pipeline incident, what defines the boundary of what must be rotated and rebuilt?',
        options: [
          'Only the credentials visible in the exfiltration logs',
          'Everything the pipeline can reach rotates; every artifact built after the compromise is suspect until rebuilt from known-good commits and verified through the signing ledger',
          'Only artifacts deployed to production',
          'Nothing: short-lived runner tokens expire by themselves',
        ],
        answer: 1,
        explain: 'You cannot prove what a compromised runner environment read, so the reachable set rotates in full. Trust is restored by rebuilding from verified commits and re-signing — the signing ledger is the scope of what still deserves trust. The pipeline is clean when rebuilt, not when the attacker leaves.',
        hint: 'Cloud-17 response order: revoke everything reachable, rebuild from known-good, then what?',
      },
      {
        q: 'The four-year-old key1 on stledgerarchive is used overnight from a hosting ASN with a new SDK user-agent for ListBlobs and GetBlob sweeps. Which telemetry combination confirmed the compromise before rotation?',
        options: [
          'A single failed sign-in from a new region',
          'Aligned usage-grammar anomalies on one identity: a new ASN, a new user-agent and a new operation mix, with no change record or approved new consumer',
          'The key age alone, independent of any usage',
          'An antivirus detection on a build server',
        ],
        answer: 1,
        explain: 'The grammar of a stolen key is deviation from a per-identity history: any one signal is noise, the aligned trio is a finding. The diagnostic logs carried the user-agent and source IP per operation, and the absence of a change record plus the changed operation mix closed the confirmation.',
        hint: 'Cloud-18: which three nouns form the anomaly grammar of a stolen key?',
      },
      {
        q: 'In the same incident, the backup service uses key2, no legitimate consumer holds key1, and key1 is in active exfiltration use. What is the correct rotation order and why?',
        options: [
          'Rotate-then-revoke, because availability always wins',
          'Regenerate key1 immediately: revoke-first under active use, safe here because the consumer check proved no outage path',
          'Regenerate key2 first to preserve symmetry',
          'Wait for the data owner to approve any key change',
        ],
        answer: 1,
        explain: 'The runbook decision input is attacker activity level: active exfiltration gets revoke-first; a historical leak gets staged rotation. The consumer inventory (the backup service on key2) is what makes immediate regeneration zero-outage — and the end state is no account keys at all, via managed identity.',
        hint: 'Cloud-18 runbook: what input chooses the order, and what check makes revoke-first safe?',
      },
      {
        q: 'A quarterly report shows 40 workload identity federations created but the count of long-lived CI deploy keys unchanged. What is the honest conclusion and the correct metric?',
        options: [
          'Strong progress: federation creation is the goal metric',
          'Half-migration trap: identities beside still-valid keys change nothing an attacker notices — the metric is static secrets deleted',
          'The keys are now safe because federation exists elsewhere',
          'Rotation debt is irrelevant once federation exists',
        ],
        answer: 1,
        explain: 'A federation added beside a still-valid static secret is posture theater: the sprawl audit just grows a second column. Sequence migration by blast radius, convert each consumer, then delete the static secret — the deletion is the deliverable and the deleted count is the metric.',
        hint: 'Cloud-18 names the trap and the metric — created versus what?',
      },
    ],
  },
]
