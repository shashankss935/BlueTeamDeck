// ============================================================
// CyberRange SOC — Academy 4.0 course expansion · CLOUD-401
// 10 new lessons: Entra ID protection depth, the Defender
// stack, Azure control plane, AWS beyond CloudTrail, IAM role
// abuse, Kubernetes and container security, CI/CD pipeline
// attacks, and secrets sprawl.
// ============================================================
import type { TrackLesson } from './academy-types'
import type { LessonInsertion } from './academy-lesson-insert'

// ------------------------------------------------------------
// cloud-09 · Identity Protection depth (after cloud-02)
// ------------------------------------------------------------
const cloud09: TrackLesson = {
  id: 'cloud-09',
  title: 'Entra ID protection deep dive: Conditional Access, Identity Protection and PIM evidence',
  mins: 14,
  objectives: [
    'Read the Conditional Access block of a sign-in record as evidence: which policy fired, which control applied, and what the outcome does and does not prove.',
    'Explain what each Identity Protection risk detection actually measures and where it overlaps with token theft and MFA fatigue.',
    'Track a user risk through its states and levels, including who dismissed a detection and on what justification.',
    'Reconstruct privilege escalation from PIM evidence: activation requests, approvers, duration and the actions taken inside the window.',
    'Investigate Conditional Access policy changes in the audit log as the silent kill-switch that degrades every other identity detection.',
  ],
  sections: [
    {
      h: 'Conditional Access: the policy is in the log',
      md: `Every sign-in record carries a Conditional Access verdict, and — more valuable than the verdict — the list of policies that evaluated and the result each returned. Read the detail, not the boolean. The fields that matter: **ConditionalAccessStatus** (success, failure, or not applied), the per-policy result with the policy display name, the granted controls (require MFA, require compliant device, sign-in frequency) and, on failures, the control that blocked. A **53003** block is only a headline; the named policy tells you which population the tenant believed this user belongs to, and a result of **not applied** means the identity fell outside every rule you assumed protected it.

Report-only mode deserves respect: policies in report-only evaluate and log without enforcing — gold for tuning, and a favorite quiet rollback target. And when you investigate a two-month-old incident, remember the policies that evaluated at 03:00 last quarter are not the policies in the console today. Pull the audit history of the policy itself, not its current definition.`,
    },
    {
      h: 'Identity Protection: what each detection really measures',
      md: `Risk detections are measurements, not verdicts, and each measures something different. **Unfamiliar sign-in properties** compares this sign-in against a rolling baseline of properties — IP, ASN, device, browser — for that user; it fires on novelty, not malice, which is why a new phone or a VPN change produces it. **Atypical travel** requires two successful sign-ins from geographically impossible locations within the window; it is computed offline and can lag by hours, so treat its timestamp with care. **Anomalous token usage** and **token issuer anomaly** are the token-theft family: they measure a token used in a way inconsistent with how it was issued, and they live on the non-interactive stream. **Leaked credentials** means Microsoft observed the exact password in threat-intelligence or dump data — it says the credential is burned, nothing about any session.

The overlap trap: MFA fatigue produces no risk detection at all until the attacker finally succeeds from novel properties. If your case starts with 500121 denials, the risk engine is blind until the compromise lands — correlate the failure sequence yourself, because no detection will do it for you.`,
    },
    {
      h: 'Risk levels and risk states: the lifecycle you read',
      md: `Separate two axes. The **risk level** — low, medium, high — aggregates detection severity and drives automation thresholds. The **risk state** is workflow: **at risk**, **remediated** (a password reset or MFA re-registration actually completed), **dismissed** (someone closed it), **auto-remediated**. The dismissed state is where investigations are won: the audit trail names who dismissed, when, and ideally why. A user who re-enters at-risk state three times after three dismissals is telling you either the remediation never addressed the cause — or the person dismissing the detections is the person causing them.

Hunt the transitions, not the snapshots. Pull the risk-detection timeline for the user and overlay the audit log: dismissals with no comment, dismissals outside business hours by identities with no incident-response role, or risk levels that drop without a corresponding remediation event are escalation-grade findings. Dismissal authority is identity-plane privilege — treat it exactly that way.`,
    },
    {
      h: 'PIM: escalation with a paper trail',
      md: `Privileged Identity Management converts standing roles into just-in-time activations, and every activation leaves a chain of audit events: the **request** (who, target role, scope, duration, justification, ticket reference), the **approval** (approver identity and time), the **completion** (the elevated-access window opens) and the end of the window. Read activations as windows: an analyst activating **Exchange Administrator** at 02:10 for eight hours with justification "urgent mailbox fix" and no linked ticket is a finding regardless of what happened next — but what happened next decides severity. Pull every directory action inside the window and compare it against the justification.

Two adjacent patterns complete the picture. Standing assignments that bypass PIM entirely — a role granted directly instead of via eligibility — are a posture regression worth alerting on. And activation-abuse chains, where an attacker with stolen admin credentials uses PIM exactly as designed to open a tidy eight-hour window, are why PIM is not only a control: in the audit log it is the most honest escalation record the tenant produces.`,
    },
    {
      h: 'The kill-switch: Conditional Access policy changes',
      md: `No identity-plane change degrades your posture faster than a Conditional Access edit, because every detection that presumes enforcement goes quiet at once. The high-value audit operations: **Update conditional access policy**, **Delete conditional access policy**, changes to named locations, and edits to the MFA registration policy. The classic malicious edits: move a policy to report-only, exclude a group from the MFA requirement, widen a location condition to all locations, delete a block rule. Each one is a single modest audit row followed by the quiet disappearance of enforcement you thought you had.

Investigate these changes with a diff, not a glance: pull the policy state before and after from the audit event details, name exactly what changed, identify the actor (the initiated-by field, including service principals), the source, and whether a change ticket exists. An exclusion group created the same evening as the policy edit is the modern equivalent of cutting the alarm before the break-in — the intrusion that follows will look unremarkable precisely because the control that would have flagged it no longer fires.`,
    },
    {
      h: 'Break-glass accounts: the doors everyone forgets to watch',
      md: `Break-glass accounts are cloud-only emergency administrators: excluded from Conditional Access and MFA (or secured with hardware keys), passwords sealed in a vault, and intentionally almost never used. The SOC must know them by name, because a 03:00 break-glass sign-in is usually an outage-driven emergency, not an intrusion. But usually is not always: an attacker who learns the exclusion list targets exactly these accounts, precisely because detections may be tuned to ignore them.

The correct disposition is neither silence nor paging: treat any break-glass activity as a **verification event** on a short clock — call the named owner, check the emergency log, confirm the declared incident — and treat changes to the accounts themselves as high-severity findings. An MFA method added to an account that should have none is a page, not a ticket. The pattern to hunt is any break-glass change that does not correlate with a declared incident, and any use of the exclusion expectation as cover.`,
    },
  ],
  tips: [
    'A Conditional Access block stops new authentication, not live tokens — after any block, sweep the non-interactive stream for the same user before calling it contained.',
    'Overlay PIM activation windows on the directory audit log: actions during the window are the story, and the justification is just the cover story.',
    'Alert on Update and Delete conditional access policy with a before/after diff — single-row audit events are how detection coverage dies quietly.',
  ],
  worked: {
    scenario: '21:47 — the SOC sees a sign-in for a payment-operations analyst blocked by Conditional Access policy CA-BlockLegacyVPN, error 53003, source a hosting-provider ASN. At 22:31 the same account generates anomalous-token and unfamiliar-sign-in-properties detections while mailbox reads and a consent-grant attempt run through the non-interactive stream from a different ASN. The user is off shift and unreachable, and the tenant licenses Identity Protection at P2 depth.',
    steps: [
      {
        action: 'Read the block in full before celebrating it',
        detail: 'The 53003 record names CA-BlockLegacyVPN, control: block, client Exchange ActiveSync, source a hosting ASN no employee population uses. The block proves the policy worked on this authentication attempt — and proves nothing about any session already holding tokens, which is exactly where the 22:31 activity lives. Two ASNs, two record types: the blocked attempt and the live session are separate objects that need separate containment.',
      },
      {
        action: 'Pull the non-interactive stream and the token lineage',
        detail: 'Non-interactive sign-ins for the account show refresh-token redemptions every hour since 14:05 two days earlier — the stolen session predates the block by roughly 48 hours. The originating interactive sign-in was 09:12 two days ago from the corporate VPN, client a browser, MFA satisfied. Correlate with mail flow: a credential-harvest phish landed at 08:47 that morning and was never reported. The shape is adversary-in-the-middle session theft, not password reuse — the session was already authenticated when it was stolen.',
      },
      {
        action: 'Timeline what the live session did',
        detail: 'The mailbox audit shows read-only enumeration of payment-status threads beginning 22:31, then an attempted consent grant to an unverified multi-tenant app at 22:58 requesting Mail.ReadWrite. The grant fails only because a tenant policy requires admin consent. The attacker holds a working session and is pivoting toward durable persistence — this upgrades the case from suspicious to active intrusion with a clock on it.',
      },
      {
        action: 'Contain at the session layer, in the right order',
        detail: 'Revoke refresh tokens and invalidate all sessions for the account first — this kills the live stolen session regardless of the password. Then reset the password, remove any attacker-added MFA method, block the unverified app at the service-principal level, and purge the phish from all mailboxes. Containment that starts with the password leaves the token session alive to re-mint persistence while you work through the checklist.',
      },
      {
        action: 'Verify the guardrails were not already dead',
        detail: 'Sweep the audit log for Conditional Access policy changes in the prior 30 days: one update at 19:03 the previous evening moved CA-BlockLegacyVPN from report-only to enforced — meaning the tenant had been silently unenforced for a window nobody measured. Check the break-glass list for changes (none found), file the phish domain into mail-block lists, and write the residual question into the report: what did the session read between the theft and the revocation?',
      },
    ],
    verdict: 'Confirmed token-theft intrusion distinct from the blocked attempts: the 53003 block stopped new legacy-protocol authentication but could not touch a session stolen roughly 48 hours earlier through an AiTM phish at 09:12, which ran mailbox enumeration at 22:31 and attempted OAuth persistence at 22:58. Contained by session revocation, password reset and app block, in that order. Unknowns for follow-up: the full contents of the mailbox reads before revocation, and whether the report-only window of CA-BlockLegacyVPN was exploited against other accounts — both flagged for a tenant-wide sweep.',
  },
  mistakes: [
    'Treating a Conditional Access block as containment. The block is the control working; the live stolen session is the incident.',
    'Dismissing risk detections without reading the dismissal history — a pattern of dismissals with no remediation is itself the finding.',
    'Ignoring PIM activations as routine admin noise. The window is noise only until you compare the actions inside it against the justification.',
  ],
  practice: {
    guided: 'Using the scenario above (or your own tenant), take one blocked sign-in and extract: policy name, control that fired, client app, source ASN and exact timestamp. Then pull every non-interactive sign-in for the same account over the following 24 hours and write the query you would use to prove or disprove a live stolen session — name the fields you group and sort on, and the originating interactive sign-in you would hunt backwards for.',
    challenge: 'Draft the detection specification for Conditional Access tampering in your estate: the exact audit operations to alert on, the before/after fields you would diff, the join to your change-control system, and the escalation path when the actor is a PIM-activated Global Administrator at 02:00 with a two-word justification. Include the one false positive you must design around — policy tuning during a declared migration window.',
  },
  takeaway: 'Conditional Access, Identity Protection and PIM are one system seen from three angles: the policy that should have stopped the attacker, the risk engine that noticed the anomaly, and the privilege log that records what the attacker did with what they stole. Read blocks as evidence rather than containment, treat dismissals as claims that need audit, and treat every CA policy edit as the kill-switch it is. The strongest identity SOCs are the ones that can reconstruct, from logs alone, exactly what the tenant believed at every minute of the incident.',
}

// ------------------------------------------------------------
// cloud-10 · The Defender stack (after cloud-02)
// ------------------------------------------------------------
const cloud10: TrackLesson = {
  id: 'cloud-10',
  title: 'The Microsoft Defender stack: XDR signals across identity, endpoint and mail',
  mins: 13,
  objectives: [
    'Map the Defender family to its sensor surface and state the one job of each product: endpoint, mail, on-prem identity, cloud posture, app posture.',
    'Validate an XDR incident by checking each correlation edge between mail, endpoint and identity signals before treating the grouping as ground truth.',
    'Write KQL across the four core advanced-hunting tables: DeviceProcessEvents, EmailEvents, IdentityLogonEvents and CloudAppEvents.',
    'Review automated investigation and response output critically: what it contains automatically, what it escalates and why every action still needs analyst sign-off.',
    'State honestly which detections require E5 licensing and design an export-and-correlate plan for the E3 gap.',
  ],
  sections: [
    {
      h: 'Five sensors, one story',
      md: `The Defender family is one XDR fabric wearing five hats, and each hat watches a different plane:

| Product | Watches | The one-line job |
| --- | --- | --- |
| Defender for Endpoint | The device | Processes, files and network behavior on every onboarded machine |
| Defender for Office 365 | Mail and collaboration | Delivery verdicts, detonation, URL and attachment reputation |
| Defender for Identity | On-prem identity traffic | Kerberos, NTLM and LDAP conversations parsed at the domain controllers |
| Defender for Cloud | Cloud posture | Misconfiguration and runtime signals across Azure, AWS and GCP |
| Defender for Cloud Apps | The app plane | SaaS usage, OAuth grants and session anomalies |

When an incident fires, your first question is which sensors contributed evidence — and, just as important, which plane of the attack has no sensor at all. The map above is also a blind-spot map: an estate without MDI has an invisible on-prem identity story, and one without MDCA watches its SaaS plane through the audit log alone.`,
    },
    {
      h: 'Incident stitching: correlation is a hypothesis',
      md: `An XDR incident is a graph: entities (users, devices, mailboxes, IPs, files) joined by asserted edges. The stitching engine groups alerts that share entities — the same user opened the mail and ran the process; the same IP touched the mailbox and the server. Treat every edge as a hypothesis to validate, because the two classic lies are structural. **Shared infrastructure**: an egress proxy or NAT address links a service account to a laptop that never touched it. **Entity aliasing**: matching on display names or normalized identifiers that collide across tenants or systems.

The discipline: list the entities and edges of any multi-signal incident, then verify each edge independently — device ownership from inventory truth, user-device mapping from actual sign-ins, IP attribution from your own network model. One validated chain of three signals is an incident; three signals sharing one lazy IP edge is a queue artifact with a scary title and a misleading name.`,
    },
    {
      h: 'The four horsemen of advanced hunting',
      md: `Advanced hunting is KQL over the XDR data lake, and four tables carry most investigations. **DeviceProcessEvents**: one row per process creation — the process tree of the endpoint. **EmailEvents**: delivery and verdict records — the phish before it landed. **IdentityLogonEvents**: on-prem and federated logon events harvested by the identity sensor — the NTLM and Kerberos story. **CloudAppEvents**: the SaaS and cloud-plane activity feed — OAuth grants, mailbox rules, admin actions in audited apps.

The craft is the joins: EmailEvents to DeviceProcessEvents on the recipient identifier within a tight window; process events to network events on the device id; CloudAppEvents as the audit trail for what a compromised session did after the phish landed. Timestamp discipline keeps joins honest — use tight windows, 60 to 90 minutes for mail-to-endpoint chains — and always verify the join produced exactly the relationships you assumed, not more and not fewer.`,
    },
    {
      h: 'AIR: automation that still needs your signature',
      md: `Automated investigation and response runs playbooks against qualified alerts: it can soft-delete mail across a tenant, quarantine files, block indicators and — with device groups set to full automation — isolate machines without asking anyone first. What it escalates instead depends on your automation levels: pending actions sit in the action center until a human approves. What it investigates is the alert graph it was given, which is only as complete as the sensors that fed it.

The analyst rule: review every automated action, because automated containment of a false positive is business impact at machine speed. AIR purged the invoice template finance actually needed; AIR isolated the CFO laptop during the earnings call. Your review is not bureaucracy — it is the difference between an automated defense and an automated outage. Read the investigation summary, check the evidence cited, confirm the containment was proportionate, and put your verdict on the record.`,
    },
    {
      h: 'Signal quality: servers, workstations and the MDI story',
      md: `Not all endpoints are equal sources. **Workstations** produce rich user-behavior signal: browser chains, user process trees, removable-media and clipboard context. **Servers** produce service-shaped telemetry: scheduled tasks, service accounts, high-volume noise — and far fewer of the user-context signals detections are tuned for. Expect more tuning debt on server fleets, and weight accordingly: a server alert that fires despite server-tuned thresholds is disproportionately real.

MDI is the quiet crown jewel of the stack: its sensors parse identity protocols on the domain controllers, which is why identity attacks start on-prem. Kerberos ticket abuse, NTLM relay and directory-synchronization reconnaissance are all on-prem protocol events long before they become cloud sign-ins. If your estate is hybrid and MDI is absent, the on-prem half of every identity attack is invisible and the cloud SOC sees only the aftermath — a phish with no prelude.`,
    },
    {
      h: 'The licensing reality, named honestly',
      md: `No marketing: what you can query depends on what you licensed. **E3** gets you endpoint protection with core next-generation signals, mail protection at the P1 tier (basic verdicts and safe-links behavior, no automated investigation, no advanced hunting over mail tables), no real-time Identity Protection detections, no MDI sensors, and thin cloud-app activity coverage. **E5** unlocks the XDR fabric this lesson describes: automated investigation, advanced hunting across the mail and cloud-app tables, real-time risk detections, the identity sensor and the full app feed.

The honest planning consequence: an E3 tenant cannot run the stitched investigations this lesson teaches from the vendor console alone. Export the signals you do have — mail verdicts, endpoint detections, the audit log — into your SIEM and build the correlation yourself. Then write the gap down for leadership with a cost line attached. An unnameable gap never gets funded; a named one sometimes does.`,
    },
  ],
  tips: [
    'Validate XDR edges individually — shared egress IPs and display-name collisions are the two structural lies that hold false incidents together.',
    'AIR actions need review with the same rigor as your own: automated containment of a false positive is business impact at machine speed.',
    'Before writing KQL, confirm the table is licensed — cloud-app depth and mail-table hunting are E5 surface; plan E3 correlation in your SIEM instead.',
  ],
  worked: {
    scenario: 'XDR incident INC-4471 groups three alerts: a phishing verdict on an invoice-themed message delivered to 12 recipients at 09:02; an endpoint alert at 09:19 — Word spawning powershell.exe on device NW-LT-4412 with a base64 command line; and an atypical-travel detection at 09:24 on svc-portal-sync, a service account belonging to a completely different team. The incident reads like a clean kill chain. Your job is to decide which parts actually belong together.',
    steps: [
      {
        action: 'Draw the incident as entities and edges',
        detail: 'List the entities first: the message, its 12 recipients, device NW-LT-4412, the user assigned to it, and the svc-portal-sync identity. Then list the edges the stitching engine asserted: a mail-to-user edge (recipient), a user-to-device edge (assignment), and an identity edge joining the travel detection to the incident. Correlation is a hypothesis per edge — this drawing exercise takes two minutes and decides the next hour of work.',
      },
      {
        action: 'Validate the mail-to-endpoint edge with KQL',
        detail: 'EmailEvents filtered to the phish subject and verdict, joined to DeviceProcessEvents on the recipient identifier within a 90-minute window: the join returns the user assigned to NW-LT-4412 as the recipient who opened the attachment. The process tree confirms the chain — Word, then powershell with an encoded command at 09:19. Network events from the same device show beacons to the lure infrastructure minutes later. This edge is real, timestamped and reproducible.',
      },
      {
        action: 'Validate the endpoint-to-identity edge',
        detail: 'The atypical-travel detection belongs to svc-portal-sync, which never signed in from NW-LT-4412 and has no mailbox. The only shared element between the device traffic and the service account is the corporate egress proxy IP that both used. Shared egress infrastructure is the weakest edge type in XDR stitching — it joins entities that have nothing to do with each other except a common exit door.',
      },
      {
        action: 'Re-group the incident and disposition the orphan',
        detail: 'Split the case: the real chain is phish delivered to one recipient, opened on one device, executing one payload — one incident. The svc-portal-sync travel detection becomes a separate investigation, which resolves quickly: the integration was migrated to a new cloud region overnight, matching a change ticket, with the new region explaining the novel sign-in properties. Coincidental grouping by shared proxy infrastructure, not a second attack.',
      },
      {
        action: 'Contain the real chain and audit what AIR already did',
        detail: 'Automated investigation has already soft-deleted the message from 4 of 12 mailboxes and quarantined the attachment. Verify the remaining 8, isolate NW-LT-4412, reset the affected user, collect the beacon indicators, and confirm whether the powershell payload established command and control or failed. Then review the AIR actions on the record: proportionate, evidence-cited, correctly scoped — with your signature next to them.',
      },
    ],
    verdict: 'One confirmed phishing-to-execution chain on a single device, and one coincidentally grouped identity signal held together only by a shared egress IP. The XDR grouping was directionally useful but structurally lazy: edges built on shared infrastructure are the weakest form of correlation and must be validated individually. Containment: message purged across all 12 mailboxes, device isolated and rebuilt, no persistence found on box, svc-portal-sync cleared via change-ticket correlation. Unknown flagged for follow-up: whether any other recipient previewed the attachment on an unmanaged device, which endpoint telemetry cannot answer.',
  },
  mistakes: [
    'Treating the XDR incident grouping as ground truth. Grouping is a per-edge hypothesis; shared proxies and name collisions manufacture false chains.',
    'Skipping AIR action review because the automation is trusted. Trusted automation purging legitimate business mail is still your outage to explain.',
    'Writing detections that assume E5 tables in an E3 tenant. The gap named honestly gets funded; the gap discovered mid-incident gets blamed.',
  ],
  practice: {
    guided: 'Write the KQL skeleton for the worked case in your tenant: the email table filtered to the phish subject and verdict, joined to the process table on the recipient identifier within a 90-minute window, then extended to network events for the same device. Name the exact join keys you use and the timestamp discipline that keeps the join honest — and the one validation query that proves the join returned only real relationships.',
    challenge: 'Your tenant is E3-only. Design the detection plan for the same attack using only what E3 licenses: which signals you export (mail verdicts, endpoint detections, the unified audit log) into your SIEM, how you reconstruct the mail-to-endpoint edge without advanced hunting, and the two detection gaps you document for leadership with an E5 cost line attached.',
  },
  takeaway: 'The Defender stack is one detection fabric with five sensors, and its power is stitching — but stitching is a set of hypotheses, not a conclusion. Validate every edge of an XDR incident the way you validate a correlation in any other log family, review every automated action as if your name were on it, and learn the four hunting tables until joins across them are muscle memory. Know your licensing honestly, too: an E3 tenant can still run this discipline through its SIEM, but only if someone names the gap and builds the export. The analyst who can walk mail to endpoint to identity with queries is the analyst the E5 money was buying anyway.',
}

// ------------------------------------------------------------
// cloud-11 · Azure control plane (after cloud-06)
// ------------------------------------------------------------
const cloud11: TrackLesson = {
  id: 'cloud-11',
  title: 'Azure control plane: Activity Log, ARM and RBAC abuse',
  mins: 14,
  objectives: [
    'Separate the two Azure control planes — Resource Manager and Entra ID — and route each investigation question to the log that answers it.',
    'Read the Azure Activity Log as a forensic record: operation, caller, timestamp, correlation ID and deployment context.',
    'Treat RBAC changes as primary evidence: role grants, custom role creation and subscription-scope assignments.',
    'Recognize privilege-escalation patterns in ARM telemetry: self-grants, new service principals, automation accounts and managed-identity hijack.',
    'Hunt AzureActivity with KQL for deployments outside change windows, role churn and first-time deployers.',
  ],
  sections: [
    {
      h: 'Two control planes, two logs',
      md: `Azure has two control planes, and confusing them wastes the first hour of every investigation. **Azure Resource Manager (ARM)** is the resource control plane: everything that creates, changes or deletes resources, and its forensic record is the **Azure Activity Log**. **Entra ID** is the identity control plane: who exists, what they can do, what they authenticated with — recorded in the sign-in and audit logs.

The division of questions: what deployed this VM, when, from where is Activity Log territory; who created this service principal and added its certificate is Entra audit; what role the principal holds is RBAC, written to the Activity Log when it changes. Most Azure intrusions walk both planes — the identity plane mints the capability, the resource plane uses it — so every control-plane case is a two-log correlation anchored on the caller identity.`,
    },
    {
      h: 'The Activity Log as a forensic record',
      md: `Each Activity Log row is a sworn statement about one ARM call: **OperationName** (Microsoft.Resources/deployments/write, Microsoft.Compute/virtualMachines/write), **caller** (a user UPN or a service principal object id), **callerIpAddress**, **eventTimestamp**, **status** — Succeeded or Failed, and failures are reconnaissance too — the **httpRequest** user-agent (portal, Terraform, CLI, SDK) and the **correlationId** that groups every call inside one deployment. Deployment events carry the template reference: read what the template would have built, not merely that a write occurred.

The analyst habits that pay: pull by correlationId first, because one incident is one story told across many rows; keep a working vocabulary of the operation names that matter in your estate; and treat the caller field as the join key into Entra — the principal that acted is where every privilege question gets answered.`,
    },
    {
      h: 'RBAC: the keys to the kingdom, logged',
      md: `Role changes are the highest-value rows in the Activity Log. **Microsoft.Authorization/roleAssignments/write** records who granted which role to which principal at which scope. **Microsoft.Authorization/roleDefinitions/write** records custom role creation — the quiet way to mint a role that looks innocuous by name and carries Owner-equivalent actions inside. The severity ladder is about scope: Contributor on one resource group is contained; the same grant at **subscription scope** is the keys to everything in it; **Owner** or **User Access Administrator** at subscription scope means the principal can grant anything to anyone, including itself.

Two special rows complete the family: the **elevateAccess** operation — a Global Administrator switching on subscription-wide User Access Administrator — and role assignments a principal makes to itself. Self-grants are legitimate in automation flows and damning in intrusions; the discriminator is whether a change ticket and an owner exist behind the assignment.`,
    },
    {
      h: 'Escalation patterns in the wild',
      md: `Four patterns cover most Azure privilege escalations you will investigate. The **self-grant loop**: a compromised principal with User Access Administrator grants itself Owner, then deletes the assignment after use — hunt for assignment-delete pairs. The **new service principal plus role**: the attacker mints an SPN, adds a certificate credential, grants it a role — three audit rows across two logs, minutes apart, producing a brand-new identity nobody will recognize in the resource log. The **automation account**: an Automation Account runs runbooks under its managed identity, so compromising the account — or planting a runbook inside it — inherits an identity platform teams already trust. The **managed-identity hijack**: code running on a resource inherits that resource identity — steal code execution on the box and you hold its cloud permissions without ever touching a credential.`,
    },
    {
      h: 'Guardrail tampering before the heist',
      md: `Sophisticated actors disable the guardrails before they use their privileges: deleting the policy assignment that blocks public IPs, removing a **CanNotDelete** lock from a database, disabling a Defender plan, or removing a diagnostic setting — the last one is anti-forensics, killing the log feed you would investigate with. These tamper rows precede the main event by hours or days, which makes wide-window timeline reconstruction the skill: pull the Activity Log for the resource group over a longer window than the incident and read backwards.

Administrative units deserve one honest paragraph: scoping an administrator to an AU limits where they can assign roles, but it does not shrink the real power exercised over the objects inside the unit. The illusion is thinking scope equals safety; the audit log still needs to watch what happens inside every scope, and the unit boundary is a visibility boundary first and a safety boundary second.`,
    },
    {
      h: 'Recurring hunts over AzureActivity',
      md: `Three standing hunts keep the Azure control plane honest. **Deployments outside change windows**: filter to deployments/write where the hour falls inside the freeze window and no change ticket matches the correlationId — the highest-yield single pattern in this lesson. **Role churn**: count roleAssignments/write per caller per day against a 90-day baseline — a caller at ten times baseline is either reorganizing or attacking, and both deserve eyes. **First-time deployers and first-time principals**: distinct caller values on sensitive operations compared against history — the brand-new SPN deploying to production at 03:00 is the canonical catch.

Each hunt is a KQL query plus a triage rule, not a dashboard nobody opens: name the owner, the cadence and the escalation path. A hunt without an owner is a query you run once and forget.`,
    },
  ],
  tips: [
    'Pull the correlationId before anything else in an Azure deployment case — one deployment is one story told across many API rows.',
    'Treat roleAssignments/write at subscription scope as the single most important event family in the Azure Activity Log.',
    'When a runtime incident fires, read the resource-group Activity Log backwards for two weeks — guardrail tampering usually precedes the heist.',
  ],
  worked: {
    scenario: '03:12 — the Azure Activity Log records a successful deployment named vm-fleet-77 creating a Standard_D4s_v5 VM with a public IP in rg-prod-payroll-eu. The caller is a service principal, deploy-worker-b7, that nobody on the platform team recognizes, and the template was pulled from a public storage blob. The morning change-freeze review starts in 40 minutes, and you hold the subscription scope.',
    steps: [
      {
        action: 'Build the control-plane timeline first',
        detail: 'Filter AzureActivity by the deployment correlationId: the first API call lands at 03:04 from 198.51.100.23, the VM write succeeds at 03:12, and one earlier deployment in the sandbox subscription failed at 02:58 — same principal, rehearsing. Failures are part of the story: the failed run shows someone testing the credential before touching production. Record caller, source IP, user-agent (an SDK, not the portal) and status for every row in the set.',
      },
      {
        action: 'Trace the principal to its origin in the identity plane',
        detail: 'Switch logs: the Entra audit log shows deploy-worker-b7 was created 11 days ago by an app-administration account, and its certificate credential was added 9 days ago at 02:41 by the same actor from a developer VPN range. The certificate thumbprint matches a key committed to a public code repository — the leaked credential is the root-cause candidate. The identity plane mints capability and the resource plane uses it; you needed both logs to see either half.',
      },
      {
        action: 'Scope what the principal could touch',
        detail: 'RBAC assignments for the principal: Contributor on rg-prod-payroll-eu, granted 10 days ago in a self-assignment, plus Reader at subscription scope. No Owner, no other resource groups — the blast radius is one resource group plus read visibility over the subscription. The self-grant row matters most: roleAssignments/write performed by the principal on itself is the escalation signature, and there is no change ticket behind it.',
      },
      {
        action: 'Contain without destroying the evidence',
        detail: 'Deallocate but do not delete the VM — capture the disk image for forensics first. Disable the service principal, revoke the certificate, remove both role assignments, and force a credential reset on the app-administration account that created the SPN, because that account is now suspect too. Order matters: disable the principal before cleaning its assignments, or the credential keeps working while you tidy up behind it.',
      },
      {
        action: 'Hunt the pattern and read the guardrail story backwards',
        detail: 'Sweep for other deployments by the principal across subscriptions (the sandbox attempt at 02:58 is the only sibling), other SPNs created by the same admin account in 30 days, and — the prologue — the resource-group Activity Log over two weeks: the policy assignment that blocked public IPs on rg-prod-payroll-eu was deleted 12 days ago, one day after the certificate leaked. That sequence, not the VM itself, is the finding leadership needs.',
      },
    ],
    verdict: 'Confirmed control-plane intrusion via a leaked service-principal certificate: a 12-day-old SPN with a self-granted Contributor role deployed a VM with a public IP at 03:12, after the blocking policy assignment was deleted a day earlier and a rehearsal deployment failed at 02:58. Contained by disabling the principal, revoking the credential, removing assignments and imaging the VM before remediation. Unknowns for follow-up: what the deployed VM was intended for (no outbound activity yet observed) and whether the app-administration account that minted the SPN was itself compromised — handed to identity IR with the full timeline.',
  },
  mistakes: [
    'Investigating the resource plane only. Without the Entra audit log you see the deployment but never learn who minted the principal that made it.',
    'Reading scope at face value — a single resource-group grant means little until you check the subscription-scope Reader and the assignment history behind it.',
    'Ignoring failed operations. The failed 02:58 sandbox deployment is the same actor rehearsing for the 03:12 production deployment.',
  ],
  practice: {
    guided: 'Rebuild the worked case as a timeline table with four columns — time, log, operation, evidence established — covering the certificate leak, the SPN creation, the credential add, the self-grant, the policy deletion, the rehearsal failure and the production deployment. Then mark which rows came from which of the two logs, and which single row you would alert on first if you had to choose.',
    challenge: 'Write the three standing hunts for your estate in KQL over AzureActivity: deployments inside the change freeze without tickets, role churn per caller against a 90-day baseline, and first-time deployers on production resource groups. For each, name the owner, the cadence, the escalation path and the one false positive your triage rule must survive.',
  },
  takeaway: 'Azure control-plane investigations are two-log stories: the Activity Log tells you what was done to resources, and the Entra audit log tells you which identity gained the power to do it. Anchor on the caller, hunt RBAC changes first, and read guardrail tampering as the prologue to the main event. The recurring hunts — deployments outside change windows, role churn, first-time principals — are cheap queries that catch expensive intrusions. And remember the scoping illusions: subscription-scope grants outrank their resource-group appearances, and an administrative unit is a boundary of visibility before it is a boundary of safety.',
}

// ------------------------------------------------------------
// cloud-12 · Defender for Cloud and workload protections
// ------------------------------------------------------------
const cloud12: TrackLesson = {
  id: 'cloud-12',
  title: 'Defender for Cloud and Azure workload protections',
  mins: 12,
  objectives: [
    'Separate Defender for Cloud posture findings from workload-protection runtime alerts and queue them on different clocks.',
    'Triage the main CSPM and workload-protection alert families: exposed ports, missing encryption, vulnerable extensions and runtime anomalies.',
    'Use just-in-time VM access events and file-integrity signals as investigation evidence rather than pure controls.',
    'Explain connector anatomy and severity mapping when wiring Defender for Cloud into the SOC queue.',
    'State the honest coverage limits: agentless scanning gaps and the multi-cloud extension reality.',
  ],
  sections: [
    {
      h: 'Two jobs: posture and runtime',
      md: `Defender for Cloud does two fundamentally different jobs under one console. As a **CSPM**, it scores posture: recommendations like close this management port, encrypt this disk, enable MFA on this subscription — a threat-informed prioritization of what to fix before attackers use it. As a **workload protection** platform, it produces runtime alerts: a suspicious process on a server, an anomalous SQL access pattern, container runtime behavior — an incident feed for what is happening now.

The SOC value of the posture half is not compliance theater. Secure-score recommendations are the pre-written incident list for the attacker who arrives tomorrow: when a runtime alert fires on a VM that has been flashing three critical recommendations for six months, those recommendations are the origin story. Read posture as threat intelligence about your own estate, because that is what it is.`,
    },
    {
      h: 'The alert families you will actually see',
      md: `The runtime families worth naming: **suspicious execution on servers** — an unexpected sudoers modification, an anomalous cron entry, hidden files created in temp paths; **SQL protections** — potential injection, anomalous access patterns, brute force on database logins; **container runtime** — a privileged container started, escape indicators, an executable dropped inside a running container. The posture families run alongside: **exposed management ports**, **missing encryption**, **vulnerable VM extensions installed**, and identity-access findings like accounts holding standing Owner rights.

Each family carries different evidentiary weight. A runtime alert is an event that happened; a posture finding is a condition that persists. The runtime feed pages the SOC; the posture feed fills the hardening backlog — and the most dangerous corner of any estate is a resource that keeps generating both, because it is simultaneously the next incident and the scene of the current one.`,
    },
    {
      h: 'Risk tomorrow versus incident today: queueing discipline',
      md: `Posture findings and runtime alerts must not share a queue, because they compete for attention on unequal terms. A runtime alert is an **incident today** — someone may be inside a workload right now, and the response clock is minutes. A posture finding is **risk tomorrow** — the exposure the next incident will exploit, and its clock is the change window.

Mixing them produces the worst of both: analysts burn credibility dismissing port-exposure recommendations as noise while the runtime alerts that matter drown in score drift. Split the feeds at the connector: runtime alerts to the SOC queue with severity mapping; posture findings to a weekly triage review with an owner and a fix SLA. The bridge between the two: when a posture finding is exploited in a runtime alert, the incident report should cite it — that citation is how posture work gets prioritized, and how the SOC earns its seat in the hardening conversation.`,
    },
    {
      h: 'JIT access and file-integrity as evidence',
      md: `Two Defender for Cloud features double as forensic evidence. **Just-in-time VM access** logs every request: who asked for which port on which VM, from which IP, for how long, approved by whom. An unexpected JIT request at 03:00 is either pre-compromise reconnaissance — someone preparing access — or the access itself, and either way it gives you a named principal, an approval trail and a time-boxed window to correlate against on-box sessions.

**File-integrity monitoring** and **adaptive application control** tell you what changed and what should never run. A sudoers modification caught by file-integrity monitoring is persistence evidence; an adaptive-control alert — a binary outside the allowlist executed — is execution evidence. On the box, these signals anchor timelines that process logs alone cannot: pair each integrity event with the process that wrote the file and the session that spawned the process, and the control-plane context from the Activity Log decides which story the timeline tells.`,
    },
    {
      h: 'Wiring findings into the SOC queue',
      md: `The connector anatomy: Defender for Cloud exports to Event Hub, a Log Analytics workspace or your SIEM, and the SOC receives whatever the export filter passes. Two decisions dominate the outcome. **Severity mapping**: map product severities honestly — High and Medium runtime alerts page; Low runtime alerts batch into shift review; recommendations route to posture triage, never to the pager. **Field preservation**: keep the resource ID (the join key back to the Activity Log), the computed severity, the intent taxonomy and the remediation steps — an alert that arrives without remediation context generates tickets that bounce between teams.

Test the pipeline with a sample alert before trusting it. The classic failure is quiet: a connector drops the resource-group field, and runtime alerts arrive that cannot be joined back to the control plane they occurred in — which is precisely the join the worked case depends on.`,
    },
    {
      h: 'The honest limits',
      md: `Two limits to state plainly, because they decide how much silence is evidence. **Agentless coverage**: agentless scanning for VMs finds vulnerabilities and package inventories without an agent, but it sees configuration, not behavior — runtime detection still requires the agent. A fleet that is 40 percent unagented is 40 percent blind at runtime: know your onboarding percentage per subscription and treat it as the confidence interval on every no-detection conclusion.

**The multi-cloud extension**: the AWS and GCP connectors import posture findings and some workload signals, but depth differs from the Azure-native experience — plan coverage per cloud honestly and never let a dashboard imply parity the data does not support. The discipline: name which resources in which clouds generate which signal families, and write the gaps into the runbooks so nobody investigates a blind spot expecting evidence that was never collected.`,
    },
  ],
  tips: [
    'Split the feeds at the connector: runtime alerts page the SOC, posture findings feed a weekly triage — never one queue for both.',
    'Join every workload alert back to the Activity Log by resource ID: the control plane gives the runtime alert its change-ticket context.',
    'Know your agent onboarding percentage per subscription — it is the confidence interval on every no-detection conclusion you write.',
  ],
  worked: {
    scenario: '14:20 — Defender for Cloud raises a High-severity runtime alert on az-legacy-sql02, a 2019-era VM still in production: the sudoers file was modified, adding the account dbmaint2 to passwordless sudo. The modifying process is /usr/sbin/visudo. Change control has no ticket for this VM in 90 days, and dbmaint2 appears nowhere in the configuration-management database.',
    steps: [
      {
        action: 'Anchor the alert in process and session context',
        detail: 'The workload-protection agent names the modifying process and its parent: /usr/sbin/visudo spawned from an sshd session on the box. On-box evidence agrees: login records show a session from 10.9.2.44 — an ops jump host — starting at 13:58, and shell history shows the user executing a script named /opt/scripts/harden-legacy.sh at 14:11. The file-integrity signal and the session evidence converge on the same twenty-minute window, which becomes the timeline anchor for everything that follows.',
      },
      {
        action: 'Cross-check the Azure control plane',
        detail: 'AzureActivity for az-legacy-sql02 in the window: no just-in-time access request, no serial-console use, no runbook execution touching the box. Whoever made the change came through an operational path — the jump host — not through the Azure management plane. The absence is evidence: it rules out the runbook-abuse and console paths and points at a human holding legitimate jump-host access, which narrows the story considerably.',
      },
      {
        action: 'Diff the script against its source of truth',
        detail: 'The configuration-management agent pushed the original harden-legacy.sh eight months ago, per the agent log. The on-box copy carries a modification time of 14:11 that the agent does not claim, and a diff against the repository version shows one added line — the sudoers entry for dbmaint2, which the repository version does not contain. Someone hand-edited the script on the box and ran it through visudo minutes later. The script is the delivery mechanism; the question is whose hands were on the keyboard.',
      },
      {
        action: 'Resolve the human and the intent',
        detail: 'The jump-host session belongs to ops-support, working a weekend ticket queue. The session owner confirms a contractor executed an old copy of the script stored on the jump host, edited it on the fly to work around a permission error, and left the sudoers line behind as a workaround. dbmaint2 is the contractor account. No command-and-control, no persistence tooling, no lateral movement — the full timeline is explained by the interview plus evidence already collected, and the explanation survives every check.',
      },
      {
        action: 'Disposition, remediate and close the process gap',
        detail: 'Classify as unauthorized change rather than intrusion, remove the sudoers entry, revoke the contractor path, and require change tickets for legacy-server work. Then ship the detection: sudoers modifications without a linked change ticket page the SOC — the identical alert with no contractor story behind it would have been a real persistence event. The case closes with the discrimination rule written down, which is the reusable part of the work.',
      },
    ],
    verdict: 'Unauthorized configuration change by a contractor, not attacker persistence: the sudoers modification traces to a hand-edited legacy script executed at 14:11 through an ops jump host, confirmed by session evidence, the on-box versus repository diff and an admitting operator. The control plane was clean — no JIT, runbook or console activity — which ruled out the management-plane paths. Residual unknown: whether the edited script was also run on other legacy hosts — a fleet sweep by script digest is queued. The runtime alert was correct to fire; the missing change ticket was the discriminator.',
  },
  mistakes: [
    'Queueing posture recommendations into the SOC alert stream — analyst attention is the scarcest resource in the building; do not spend it on score drift.',
    'Investigating a runtime alert without the Activity Log join — the change-ticket context is the fastest discriminator between incident and unauthorized change.',
    'Trusting agentless coverage as runtime coverage. The unagented third of the fleet cannot page you, no matter what the dashboard implies.',
  ],
  practice: {
    guided: 'Rebuild the worked case as a two-plane evidence table: on one side the runtime and session evidence (process, parent, session source, script mtime, diff result), on the other the control-plane evidence (JIT, console, runbooks — all absent). Mark the single field that discriminated attacker persistence from a rogue script, and write the detection rule that would fire only when that field is missing.',
    challenge: 'Design the connector for a subscription with 200 VMs, 60 percent agented: which alert families page, which batch, which route to posture triage; how you map severities; which fields you require the export to preserve; and the exact wording of the caveat you put on every no-detection conclusion covering the unagented 40 percent.',
  },
  takeaway: 'Defender for Cloud gives you two feeds that must never share a queue: posture findings are the incident list for tomorrow, runtime alerts are the incident today. Wire them separately, map severity honestly, and keep the join keys — resource IDs, timestamps, process context — intact through every connector. JIT and file-integrity evidence turn posture data into forensic timelines. Know the honest limits too: the unagented fraction of the fleet and the thinner multi-cloud depth decide how much silence is evidence and how much is blindness. Posture is threat intelligence about your own estate; read it that way and every runtime alert gets an origin story.',
}

// ------------------------------------------------------------
// cloud-13 · AWS beyond CloudTrail
// ------------------------------------------------------------
const cloud13: TrackLesson = {
  id: 'cloud-13',
  title: 'AWS beyond CloudTrail: GuardDuty, data events and stealth',
  mins: 14,
  objectives: [
    'Distinguish CloudTrail management events from data events and articulate the S3 GetObject blind spot.',
    'Triage GuardDuty finding families and match each to the CloudTrail evidence that confirms or clears it.',
    'Suppress findings correctly: documented, expiring and scoped — never blanket.',
    'Audit AWS logging coverage: EKS audit logs, VPC DNS logs, Lambda data events and org versus account trails.',
    'Detect modern stealth patterns: get-session-token credentials, assumed-role chains and new-region console access.',
  ],
  sections: [
    {
      h: 'Management events versus data events',
      md: `CloudTrail management events record the control plane: every create, modify and describe call on AWS resources. **Data events** record the data plane: object-level S3 activity, Lambda invocations, DynamoDB item operations — and they are **off by default, billed per event, and enabled per event source**. This is the single most common AWS blind spot:

| Event class | Records | Default |
| --- | --- | --- |
| Management | Control-plane API calls | On, free |
| Data (S3) | GetObject, PutObject per object | Off, opt-in per bucket or all |
| Data (Lambda) | Invoke per function | Off, opt-in per function |
| Data (DynamoDB) | Item-level operations | Off, opt-in per table |

The investigative consequence is brutal: without data events you know which role could read the bucket, but not whether it did. When you inherit an AWS investigation, the first act is auditing trail configuration — which trails exist, org or account, which event sources have data events enabled, read-write scope, and where the trail delivers. The second act is checking S3 server access logs as the fallback record: clunkier, but often the only object-level evidence that exists.`,
    },
    {
      h: 'GuardDuty finding families',
      md: `GuardDuty is the managed anomaly layer, and its finding types are a vocabulary worth learning in families. **Credential-behavior anomalies** (CredentialAccess:IAMUser/AnomalousBehavior, unusual console logins): the principal did things its profile does not contain. **EC2 compromise signals** (unusual network ports, runtime detections on the instance): the workload itself is misbehaving. **IAM policy changes** (Policy:IAMUser/ManagedPolicyChange): standing privilege being reshaped. **S3 ransomware-behavior detections** (Impact:S3/RansomwareBehavior): mass delete or overwrite patterns — and they require S3 protection enabled per account.

Every finding carries a severity between 0.2 and 10, the affected resource, the actor and the API calls that generated it. GuardDuty is a tripwire, not a record: it tells you the anomaly started; CloudTrail tells you everything the principal did before, during and after. A GuardDuty deployment without CloudTrail depth behind it is a doorbell with no house behind it — loud, and useless for the questions that follow.`,
    },
    {
      h: 'Suppression done right',
      md: `Noisy findings get suppressed; the question is whether suppression is discipline or decay. Done right, suppression is **documented, expiring and scoped**: a written reason (the pentest, the scheduled job from a new region), a named owner, a review date, and a filter scoped to the specific finding type, account and resource — never a blanket rule across a finding family.

The decay pattern to hunt in your own environment: archive rules with no owner, suppressions of whole finding families, and rules older than the personnel who wrote them. Quarterly, re-read every suppression as an attacker would: each one is a hole in the tripwire, and the rules that suppress anomaly findings on privileged roles are the ones an attacker would thank you for. The product will not expire your rules for you — the discipline is entirely yours, which is why it must live in process, not memory.`,
    },
    {
      h: 'Coverage gaps to check first',
      md: `Before trusting silence in an AWS investigation, check the plumbing. **EKS audit logs** are not part of the trail — they are enabled per cluster and shipped to CloudWatch separately; a Kubernetes incident with no control-plane evidence usually means nobody switched them on. **VPC DNS logs** (Route 53 resolver query logs) are per-VPC — exfil over DNS and C2 domain resolution are invisible without them. **Lambda data events** are opt-in per function. And **org trails versus account trails**: an org trail covers management events in member accounts, but data events and several non-default configurations still need explicit setup — an account with only an org trail is not as covered as the dashboard implies.

The coverage audit is a one-hour exercise that decides what every future investigation can know: trails, data events per event source, DNS logs per VPC, EKS logging per cluster, retention and delivery targets. Do it before you need it, because during the incident is exactly when you cannot.`,
    },
    {
      h: 'Stealth patterns in the modern AWS intrusion',
      md: `Modern AWS intrusions prefer **temporary credentials** to long-lived keys. An attacker holding an IAM user key calls **get-session-token** to mint temporary credentials, and subsequent CloudTrail events show a session identity rather than the original access key — one layer between the leak and the attribution. **Assumed-role chains** compound this: each AssumeRole hop writes a new session context, and by the third hop the events name only the final role, with the origin visible only in the session-issuer lineage inside the userIdentity block.

Add **new-region console access**: console sign-in events from a geography the account never used, MFAUsed marked No where the user profile says MFA always. None of these are exotic — they are the default behavior of an attacker who has read the same documentation you have. The detection answer: baseline session-issuer depth per role, flag first-seen regions and console logins without MFA, and treat get-session-token calls from unusual sources as an event worth pulling the complete record for.`,
    },
    {
      h: 'The CloudTrail plus GuardDuty correlation workflow',
      md: `The two-source workflow that closes most AWS cases: **GuardDuty finds the anomaly, CloudTrail supplies the record**. Start from the finding: note the principal, the API calls it cites and the timestamp. Pull the CloudTrail history for that principal over a window that starts well before the finding — the anomaly is where behavior changed, not where the intrusion began. Reconstruct verb by verb: what was enumerated (ListBuckets, GetBucketPolicy), what was read (GetObject against which prefixes), what was changed (policies, roles, trail configuration).

Then join the third source where exfiltration matters: data events for the what and the how much, VPC flow logs for the where-to. An object count plus a byte total plus an external destination equals a defensible exfiltration statement. The workflow ends by writing the timeline in CloudTrail verbs, because that is the record the data owner, the auditors and legal can all read without translation.`,
    },
  ],
  tips: [
    'Before concluding anything in AWS, check whether data events were enabled on the bucket — silence is not evidence when the trail never recorded the verb.',
    'Reconstruct role chains by walking the session-issuer lineage across AssumeRole events — the origin hides in the nesting, not the headline fields.',
    'Re-read your GuardDuty archive rules quarterly as an attacker would: every suppression is a hole in the tripwire with a name on it.',
  ],
  worked: {
    scenario: '02:31 — an assumed-role chain crosses three roles in four minutes: IdentityCenterReadWrite, then OrgDeploymentRole, then prod-db-admin. Between 02:35 and 03:10 the prod-db-admin session makes 5,412 GetObject calls against the finance-reports-prod bucket from EC2 instance i-0b41 in a dev subnet. GuardDuty raised CredentialAccess:IAMUser/AnomalousBehavior on the originating identity at 02:44. The finance data owner needs an exfiltration answer by 09:00.',
    steps: [
      {
        action: 'Reconstruct the chain from CloudTrail',
        detail: 'The AssumeRole events name the source account, the source identity, each role ARN, the session names and the MFA state — No on the very first hop. The source IP of the first hop is i-0b41 in a dev subnet, not any human network. The chain crosses three roles to inherit prod-db-admin, which holds S3 read on the finance buckets. The nested session-issuer lineage in the userIdentity blocks preserves the full chain — this is the verb-by-verb record GuardDuty cannot give you.',
      },
      {
        action: 'Confirm with GuardDuty and establish when behavior deviated',
        detail: 'The finding detail lists the unusual APIs against a 90-day profile: an AssumeRole spike and GetObject volume with no precedent. GuardDuty fired at 02:44; CloudTrail shows the deviation beginning at 02:31 — the tripwire lagged the behavior by thirteen minutes. This is the division of labor working as designed: GuardDuty marks where the profile broke, and the CloudTrail window before the finding is where the intrusion actually began.',
      },
      {
        action: 'Enumerate the data events',
        detail: 'S3 data events were enabled on finance-reports-prod during last year audit — the control that saves this case. The records show 5,412 GetObject calls naming exact keys: payroll exports, accounts-receivable aging, bank reconciliation files. The byte total across the sweep is 38 GB. Data events answer the what and the how much; the next step answers the where-to, and only the combination answers the data owner.',
      },
      {
        action: 'Establish exfiltration with the flow-log combination',
        detail: 'VPC flow logs for i-0b41 show 38 GB outbound to a single external IP over port 443 between 02:35 and 03:14 — matching the GetObject byte total within three percent. Instance-metadata service access precedes the chain start, meaning the instance was likely compromised first and its role credentials hijacked into the chain. Object list plus byte total plus destination equals the defensible exfiltration statement, and every element is log-backed.',
      },
      {
        action: 'Contain, then fix the architecture',
        detail: 'Isolate i-0b41, revoke the assumed-role sessions by denying on token issue time, reset the compromised dev role credentials, and tighten the trust chain — OrgDeploymentRole should never have trusted a dev-role principal. Enable data events on the remaining finance buckets. Then draft the statement for the data owner from the object list: what was read, how much, where it went, and what remains unknown.',
      },
    ],
    verdict: 'Confirmed data exfiltration: a compromised EC2 instance in a dev subnet chained three role assumptions to reach prod-db-admin, then swept 5,412 objects totaling 38 GB from finance-reports-prod and pushed them to a single external IP — data events and flow logs agree within three percent. GuardDuty flagged the behavioral anomaly thirteen minutes into the attack; CloudTrail supplied the complete record. Unknowns: the initial-access vector on i-0b41 (patch audit in progress) and whether the external destination retained or redistributed the data — the notification decision was made on the object list, not on assumptions.',
  },
  mistakes: [
    'Concluding no exfiltration because CloudTrail shows no object reads — data events are opt-in; silence may simply mean the trail never recorded the verbs.',
    'Reading a GuardDuty finding as the whole incident. The finding marks where behavior deviated; the CloudTrail window before it is where the intrusion began.',
    'Suppressing findings with blanket archive rules — every undocumented, unexpiring suppression is a tripwire hole with your team name on it.',
  ],
  practice: {
    guided: 'Write the coverage audit for an AWS account you can touch: trails (org or account), data events per event source, DNS logs per VPC, EKS logging per cluster, delivery target and retention. Then answer the two questions the audit exists for: what object-level question can you not answer today, and which single enablement fixes it first.',
    challenge: 'Given the worked scenario, draft the 09:00 statement for the data owner in five sentences: what was accessed, how much, where it went, what is confirmed versus unknown, and what containment has already happened. Every sentence must cite the log that proves it — no adjectives without evidence.',
  },
  takeaway: 'CloudTrail is the record, GuardDuty is the tripwire, and data events are the difference between knowing an attack happened and knowing what it took. Audit the coverage before the incident — data events per bucket, EKS audit logs, DNS logs, org-trail gaps — because the missing log is the question you cannot answer at 09:00 for the data owner. Modern AWS intrusions hide in temporary credentials and assumed-role chains, so learn the session-issuer lineage and the new-region tells. And keep suppression honest: documented, expiring and scoped, or the tripwire you disabled becomes the story of how the next incident went unseen.',
}

// ------------------------------------------------------------
// cloud-14 · AWS identity abuse
// ------------------------------------------------------------
const cloud14: TrackLesson = {
  id: 'cloud-14',
  title: 'AWS identity abuse: roles, federation and the confused deputy',
  mins: 13,
  objectives: [
    'Explain why roles and federation dominate modern AWS estates — and why they dominate modern AWS attacks.',
    'Read sts:AssumeRole chains in CloudTrail across accounts and reconstruct the session lineage.',
    'Diagnose the confused deputy problem from trust-policy evidence and name the preventive conditions.',
    'Detect role-jacking patterns: trust-policy edits, backdoor role creation and AdministratorAccess attachment.',
    'Contain at the identity layer: revert trusts, revoke sessions, apply SCP guardrails and permission boundaries.',
  ],
  sections: [
    {
      h: 'Users, roles and federation: why roles won',
      md: `Modern AWS identity is roles, and so are modern AWS attacks. **IAM users** hold long-lived credentials: access keys that never expire and passwords that depend on humans. **Roles** hold no credentials at all: they are assumed, producing **temporary credentials** with a lifetime from 15 minutes to 12 hours — the security argument in one sentence. **Federation** removes even the AWS-side identity: users from the workforce directory assume roles via SAML or OIDC, and the directory becomes the source of truth.

Attackers followed the architecture. A leaked key is a standing breach, but a stolen or re-addressed role is a session — renewable, harder to attribute, and blessed by the same design that makes roles safe when used correctly. The detection consequence: long-lived-key compromise looks like key age and usage anomalies; role abuse looks like session-context anomalies — who assumed, from where, how deep the chain, how long the session. Your detections must speak both grammars.`,
    },
    {
      h: 'Reading AssumeRole chains in CloudTrail',
      md: `Every sts:AssumeRole event is a lineage document. The fields that matter: **requestParameters.roleArn** (which role), **roleSessionName** (who the caller claims to be), **sourceIPAddress**, and the **userIdentity** block — for cross-account assumptions it names the source account and principal, and its sessionContext shows the issuer of the calling session when the caller is itself an assumed role. Chain three hops and the event still carries the full lineage in nested session-issuer data: read it like a stack trace.

Analyst habits: reconstruct chains by walking role ARN to role ARN across events; note where MFA was present — the MFAAuthenticated flag in the session context — and where it silently was not; and treat each hop as a privilege boundary question: what could the caller do before the hop, and what more after. The chain is either an attacker climbing or automation being automation, and the discriminators are source account, session name and time of day.`,
    },
    {
      h: 'The confused deputy',
      md: `The confused deputy problem: your privileged role trusts a principal — a service, an account, a role — and something tricks or abuses that trusted principal into invoking your role on behalf of an attacker. In AWS the classic shape is an **over-permissive trust policy**: Principal entries wider than the legitimate use requires, or a wildcard principal held in place by weak conditions. The deputy holds real power; the confusion is about whose request it serves.

Investigation evidence: trust-policy change history (CloudTrail UpdateAssumeRolePolicy events), the principals that actually assumed the role (the source accounts in AssumeRole events), and whether the pattern of assumption matches design intent. Prevention evidence: external conditions such as aws:SourceAccount or aws:SourceOrgID on service trusts, and role-tagging discipline. When you find a role whose trust policy admits an account nobody in the organization recognizes, you have found either shadow architecture or a backdoor — and only the change history tells you which.`,
    },
    {
      h: 'Long-lived keys versus temporary credentials',
      md: `The two credential worlds fail differently, and detections must match the failure mode. A **long-lived access key** is a static secret: compromise detection is usage-context anomaly — a new ASN, a new region, a new API mix, first use in months — plus hygiene signals: key age (a three-year-old key used at 02:14 is a finding on age alone), unused keys, and keys on principals that should use federation instead.

**Temporary credentials** cannot leak as standing secrets; their abuse is session-shaped: a session issued at an unusual time, from an unusual source, assuming an unusual chain, or running to the edge of its maximum duration. The telemetry differs too — key events carry the access-key lineage; session events carry the session context and issuer. The detection mistake is running key-style rules against session traffic — flagging every short-lived credential as anomalous because it is short-lived — instead of baselining session context per role and flagging deviation from the role profile.`,
    },
    {
      h: 'Role-jacking patterns and anomalous principal usage',
      md: `Role-jacking is the theft of a role rather than a credential, and it comes in three shapes. The **trust-policy edit**: UpdateAssumeRolePolicy adds an external account to the trust, and the role now works for the attacker by design. The **backdoor role**: CreateRole with a trust to attacker space plus AttachRolePolicy AdministratorAccess — a brand-new role that looks like infrastructure but answers to nobody internal. The **policy attachment**: an existing, trusted role gains AdministratorAccess it never needed — privilege inflation in place, wearing a familiar name.

The detection baselines: a **new source account** assuming an existing role (first-seen caller), an **MFA state change** (a role whose sessions always carried MFA suddenly does not), **unusual session duration** (a role used to fifteen-minute tasks running eleven-hour sessions), and trust-policy edits as critical-severity events by default. Role-jacking survives detection programs that only watch authentication, because nothing was stolen — the role was re-addressed.`,
    },
    {
      h: 'Containment at the identity layer',
      md: `Containing role abuse is identity-layer work with a specific order. **Stop new assumptions**: revert the trust policy to its legitimate principals — the UpdateAssumeRolePolicy that opened the door closes it. **Kill live sessions**: credentials already issued survive the revert; attach an inline deny policy conditioned on **aws:TokenIssueTime** earlier than the revocation moment, and every prior session fails on next use — the documented mechanism for revoking temporary credentials on users and roles. **Rotate the root cause**: if a long-lived key performed the edit, that key rotates or dies, and the compromise path — repository, laptop, CI — gets its own case.

Then the preventive layer: **service control policies** that deny UpdateAssumeRolePolicy and CreateRole on production accounts outside break-glass conditions; **permission boundaries** so even a jacked role cannot reach administrative actions; and organization-level alerts on trust-policy edits. The incident is closed when each containment step is documented with timestamps — the timeline is the deliverable, and the hardening backlog is the payment.`,
    },
  ],
  tips: [
    'Alert on UpdateAssumeRolePolicy as critical by default — a trust-policy edit is either change control or a backdoor, and the diff decides which.',
    'Reverting the trust policy stops new assumptions but kills nothing already issued — follow with a token-issue-time deny to end live sessions.',
    'Baseline MFA state per role: a session without MFA on a role whose history always shows MFA is a stronger signal than any geo rule.',
  ],
  worked: {
    scenario: '02:14 — CloudTrail records UpdateAssumeRolePolicy on svc-lambda-invoicer-prod, a Lambda execution role in the payments account: the trust policy now includes an external account nobody in the organization recognizes. At 03:02 and 03:41 the role is assumed twice from that external account, with sessions of 55 and 70 minutes. The Lambda itself has not run since 22:00 the previous evening. You take the case at 04:05.',
    steps: [
      {
        action: 'Freeze the trust policy first',
        detail: 'With a role being assumed live, containment precedes forensics: revert the trust policy to its original principals, removing the external account. That stops new assumptions immediately — but it stops nothing already issued. Temporary credentials from the two earlier sessions survive the revert until their expiry, which is why the next step exists. Document the revert timestamp: it becomes the boundary for every revocation that follows.',
      },
      {
        action: 'Revoke the live sessions',
        detail: 'Attach an inline deny policy to the role conditioned on aws:TokenIssueTime earlier than the revocation moment: every session issued before the policy lands fails on next use. Verify in CloudTrail that subsequent calls from the external account fail with AccessDenied — in this case at 04:19, fourteen minutes after you took the case. The revert closed the door; the token-issue-time deny cleared the room.',
      },
      {
        action: 'Establish who edited the policy and how',
        detail: 'The UpdateAssumeRolePolicy event at 02:14 names the caller: an IAM user, ci-deployer, whose access key is three years old. The key was used at 02:14 from a VPS range never seen before for that user, and the same key made GetSecretValue calls to two secrets twenty minutes earlier. The standing long-lived key is the compromised root of the chain — the trust-policy edit is what the key was used for, not the breach itself.',
      },
      {
        action: 'Scope what the sessions touched',
        detail: 'CloudTrail for the two assumed sessions: ListBuckets, GetBucketPolicy on the invoicing buckets, GetObject on a configuration archive, and one CreateUser attempt that failed — the role lacks iam:CreateUser, so least-privilege design capped the blast radius at exactly that moment. The attacker mapped the invoicing data plane and read one archive. No write operations succeeded, no persistence was created inside the account.',
      },
      {
        action: 'Fix the prevention layer and write the backlog',
        detail: 'Delete the ci-deployer long-lived key and replace it with OIDC federation from the CI system, with trust bound to repository and ref. Add an SCP denying UpdateAssumeRolePolicy on production roles outside a break-glass tag. Alert on trust-policy edits as critical by default, and schedule the permission-boundary review. The hardening backlog is the deliverable the incident pays for — federation, guardrails, and the alert that would have caught the edit in minutes.',
      },
    ],
    verdict: 'Confirmed role-jacking via trust-policy edit: a three-year-old standing CI access key, compromised and used from a VPS range, edited the Lambda role trust at 02:14 to admit an external account, which assumed it twice. Contained in fourteen minutes by trust revert plus token-issue-time denial; blast radius limited by least-privilege design — the single CreateUser attempt failed. Root cause: a long-lived key where federation belonged. Unknowns: how the key leaked (repository sweep running) and the intent behind the configuration-archive read — no exfiltration confirmed, monitoring retained.',
  },
  mistakes: [
    'Reverting the trust policy and calling it contained — active sessions survive the revert until a token-issue-time deny or natural expiry ends them.',
    'Running key-style anomaly rules against session traffic. Temporary credentials are normal short-lived objects; the anomaly grammar is context, not lifetime.',
    'Ignoring who can edit trust policies. The UpdateAssumeRolePolicy caller is the real root cause; the external account is just the beneficiary.',
  ],
  practice: {
    guided: 'Rebuild the worked case as an ordered containment runbook with timestamps: trust revert, session revocation, credential rotation, scoping queries, preventive controls. For each step, name the CloudTrail event that proves it worked — the revert event, the AccessDenied failures, the key deletion — and write the two-minute version you would hand a teammate at 04:05.',
    challenge: 'Audit one role in an account you can touch: its trust policy principals against actual assumers over 90 days, its MFA state history, its session durations, and the CloudTrail history of trust-policy edits. Identify one trust wider than the use requires and write the preventive fix — condition, boundary or SCP — in the language of your change process.',
  },
  takeaway: 'Roles are the center of gravity of modern AWS attacks because they are the center of gravity of modern AWS architecture. Read AssumeRole chains like stack traces, treat trust-policy edits as critical events by default, and remember that containing a role means both closing the door — reverting the trust — and clearing the room — denying by token issue time. The confused deputy problem is a design smell you can detect: trust policies wider than the use they serve. And convert every long-lived key you find into a debt entry with an owner, because federation is not a modernization project — it is the deletion of an entire incident class.',
}

// ------------------------------------------------------------
// cloud-15 · Kubernetes attack patterns
// ------------------------------------------------------------
const cloud15: TrackLesson = {
  id: 'cloud-15',
  title: 'Kubernetes attack patterns and audit evidence',
  mins: 15,
  objectives: [
    'Describe Kubernetes in analyst terms: API server, kubelet, pods, nodes, service accounts and RBAC.',
    'Read the Kubernetes audit log: user, verb, object, source IP and the user-agent fingerprints left by kubectl.',
    'Recognize the attack patterns the audit log exposes: pod exec, privileged pods, hostPath mounts, token theft and secret enumeration.',
    'Map control-plane audit to node-level and runtime telemetry on EKS, AKS and GKE.',
    'Apply ephemeral-fingerprint discipline: capture fast, anchor permanence in control-plane logs.',
  ],
  sections: [
    {
      h: 'Kubernetes in analyst terms',
      md: `The mental model that carries every Kubernetes investigation: the **API server is the kernel** — every meaningful action is an API call somebody authenticated for. The **kubelet is the hands** — the node agent that turns API decisions into running containers. The nouns: **pods** (running workloads), **nodes** (machines), **service accounts** (pod identities), **RBAC** (which identity may call which verb on which object).

Everything an attacker does in a cluster is a verb on an object through the API server, or an escape below it. The audit log records the API-server half of that sentence. When you read a Kubernetes incident, you are reading who called what on whom — exactly like reading process trees, except the objects are cluster resources and the subjects are identities: humans, service accounts and controllers. The vocabulary is small; the discipline is learning which verbs are dangerous and which subjects are liars.`,
    },
    {
      h: 'The audit log and the kubectl fingerprint',
      md: `Each audit event records: the **user** (username, groups, service-account name), the **verb** (get, list, create, update, patch, delete — and the dangerous ones: impersonate, bind, escalate), the **objectRef** (resource, namespace, name — pods, secrets, roles), the **sourceIPs**, the **userAgent**, and the authorization decision with its reason. Audit levels matter: **Metadata** — the default — records the who-what-where; **Request** and **RequestResponse** add payloads, and without them you cannot read exec commands or secret values in the record.

The fingerprints are reliable. kubectl announces itself in the user-agent with version, OS and architecture; in-cluster controllers use client libraries with their own signatures; attackers using raw clients or python libraries stand out immediately. A service account whose user-agent is python-client at 23:47, when its workload sleeps until 04:00 — that mismatch is a detection you can write before finishing the coffee.`,
    },
    {
      h: 'The attack patterns the audit log exposes',
      md: `Six patterns cover the Kubernetes attacks a SOC can actually catch. **Exec into pods**: create on the pods/exec subresource — interactive shells inside production workloads, the Kubernetes equivalent of remote administration. **Privileged pod creation**: pods with privileged true, hostPID, hostNetwork or hostPath mounts — pre-built container escapes, because those flags hand the pod the node. **Service-account token theft**: projected tokens stolen from a compromised pod and replayed from outside — visible as the right identity calling from the wrong source with the wrong client. **Secret enumeration**: list and get on secrets across namespaces — reconnaissance for credentials. **RBAC escalation**: impersonate, bind and escalate verbs — minting or borrowing privilege through the authorization system itself. **Container escape**: after escape, the node is the story and the audit log goes quiet — runtime telemetry takes over.`,
    },
    {
      h: 'EKS, AKS, GKE: where the logs land',
      md: `The plumbing differs enough to matter mid-incident. **EKS**: control-plane logs — API server, audit, authenticator, controller manager, scheduler — are enabled per cluster and shipped to CloudWatch, with audit depth fixed: you get metadata-level detail, and payload-level logging is not yours to configure. **AKS**: diagnostic settings ship kube-audit (and the lighter kube-audit-admin) to Log Analytics, with level options you control. **GKE**: admin-activity audit logs are always on; data-access audit logs are opt-in per service.

In all three, the **node-level evidence** — kubelet logs, container runtime events, filesystem state — is separate plumbing entirely: node logs, runtime sockets, agent-based collection. The recurring gap is a cluster where the control-plane audit is on but nobody collects node evidence, so the audit log names the pod and the node, and the node tells you nothing back. Know which of your clusters have both halves before the incident asks.`,
    },
    {
      h: 'Admission, PodSecurity and runtime signals',
      md: `Preventive controls leave evidence too. **Admission controllers** — validating webhooks, policy engines — log their allow and deny decisions, and a denial is an attacker probing the fence: the same request will come back through a different path if it was serious. A change to admission rules is the Kubernetes version of guardrail tampering and deserves the same severity. **PodSecurity admission** namespaces reject privileged pods, hostPath volumes and host networking by policy level — the rejects are reconnaissance you can alert on.

Below the API server, **runtime signals** complement the audit log: syscall-level telemetry from container sensors sees execution inside containers that the API never knew about — a shell in a pod that was never granted exec, a file dropped by a sidecar, a kernel interface touched by a container attempting escape. The pairing is the full picture: the audit log says what was authorized; the runtime says what actually executed. An investigation with only one half is an investigation with a blind side.`,
    },
    {
      h: 'The ephemeral-fingerprint problem',
      md: `Kubernetes evidence evaporates: pods restart, containers rotate, filesystems are ephemeral by design — and the attacker knows it. The discipline has two halves. **Capture fast**: when a pod is implicated, grab the spec, the logs, the image reference and the node name immediately; by the time the case review happens, the pod is gone and its replacement is innocent. Do not restart or delete anything you may need, and use debug containers for live inspection rather than exec into the suspect.

**Anchor permanence in the control plane**: the audit log lives outside the cluster lifecycle and survives pod death and node churn. Build timelines from the audit log, use node and runtime evidence for depth, and treat every conclusion that rests solely on ephemeral evidence as provisional until control-plane records corroborate it. The cluster that can answer who-did-what in minutes is the cluster where this plumbing was decided long before the incident.`,
    },
  ],
  tips: [
    'User-agents are fingerprints: kubectl announces itself, controllers use library signatures, and raw clients stand out — baseline them per service account.',
    'Request payload-level audit on secrets-heavy namespaces, or exec sessions will be metadata-only exactly when you need the commands.',
    'When a pod is implicated, capture spec, logs, image reference and node immediately — the replacement pod is innocent and unhelpful.',
  ],
  worked: {
    scenario: 'The audit log for cluster payments-prod-eu shows a six-minute spike beginning 23:47: 41 create pods/exec calls by service account svc-ledger-reconciler against payment-processing pods, interleaved with list secrets calls enumerating 19 of 22 secrets in the payments namespace. The account normally runs one cron job at 04:00 from the reconciler worker nodes. The exec source IPs sit outside the cluster network.',
    steps: [
      {
        action: 'Read the audit rows for identity and origin',
        detail: 'Each exec row carries the same three anchors: user svc-ledger-reconciler, verb create on the pods/exec subresource, and source IP 203.0.113.44 — external to the cluster. The user-agent is python-client, not the in-cluster client library the cron job uses and not kubectl. Legitimate executions of this service account originate from in-cluster IPs with the job controller signature. The mismatch of source and client against a stable identity is the theft signal.',
      },
      {
        action: 'Confirm token theft over credential misuse',
        detail: 'The service account authenticates with a projected token bound to the reconciler pod. No new pods were created by the account, no new credentials were issued, nothing about the identity changed — yet the identity is acting from outside. That combination is replay, not compromise of the credential store. On the node running the reconciler pod, runtime telemetry shows an unexpected process reading the projected token file at 23:31 — a planted dependency inside the image, which chains this case directly into the supply-chain investigation.',
      },
      {
        action: 'Enumerate what the exec sessions did',
        detail: 'Where the namespace logs at RequestResponse level, the exec commands are readable: environment dumps, config-map reads, and a pg_dump invocation against the ledger database using one of the enumerated secrets. The 19 enumerated secrets are the exposure list — every one of them requires rotation, and the audit rows name exactly which. Where the audit level was Metadata only, the commands are invisible — a coverage gap this case converts into a configuration ticket.',
      },
      {
        action: 'Scope the blast radius by image and node',
        detail: 'The reconciler image runs on three nodes in the worker group; only one — ip-10-44-2-17 — shows the token-reading process, which bounds the runtime compromise. The image digest matches the registry and the deployment spec, so the image itself was not swapped — the malicious code arrived as a dependency inside a legitimate image, which is lesson sixteen territory. Cordon the node, snapshot it, then drain: snapshot before drain, always.',
      },
      {
        action: 'Contain, rotate and restore',
        detail: 'Restarting the reconciler pod re-mints the projected token, ending the replayed credential. Rotate all 19 exposed secrets on the enumerated timeline, rebuild the reconciler pod from a clean image with the dependency pinned to a safe version, and keep the node snapshot for forensics. Ship the detection: exec calls by service accounts from non-cluster source IPs page immediately — it is a two-line rule that would have caught this at minute one instead of minute six.',
      },
    ],
    verdict: 'Confirmed service-account token theft with in-pod execution: an external actor replayed the reconciler token from 203.0.113.44 with a python client, executed 41 pod sessions and enumerated 19 secrets, extracting ledger data via pg_dump. The token was read from the pod at 23:31 by a planted dependency — runtime supply-chain initial access, not a modified image. Contained by token re-mint, secret rotation and node quarantine. Unknowns: the full command inventory for the sessions logged at Metadata level only, and whether the extracted ledger data left the environment — egress review queued with the snapshot.',
  },
  mistakes: [
    'Reading the audit log without source IPs and user-agents — the verb may be legitimate while the requester is not.',
    'Assuming RequestResponse detail exists. Default audit levels record metadata only; exec commands are invisible without the payload level.',
    'Restarting or deleting implicated pods before capture — the ephemeral filesystem is the evidence, and a restart is evidence destruction by reflex.',
  ],
  practice: {
    guided: 'Write the detection query for the worked case against your audit-log store: create on pods/exec grouped by service account, joined to a lookup of expected source ranges and expected user-agents. Name the three fields that must survive into your SIEM for the rule to work, and the baseline table it learns from.',
    challenge: 'Design the evidence-capture checklist for an implicated pod: what you collect in the first five minutes, in what order, through which interface — and the two things you must not do. Then write the control-plane query that reconstructs the same incident after the pod is gone, and mark which conclusions survive pod death and which do not.',
  },
  takeaway: 'Kubernetes gives the SOC something beautifully centralized: an audit log where every action is a subject, a verb and an object, with a source IP and a user-agent to catch the liars. Learn the dangerous verbs — exec, escalate, bind, impersonate — and the fingerprints of the tools that issue them. Pair the control-plane record with node and runtime telemetry, because escapes happen below the API server, and respect the ephemerality: capture fast, anchor in the audit log, never restart what you have not captured. The cluster that answers who-did-what in minutes is the one where the plumbing was decided before the incident, not during it.',
}

// ------------------------------------------------------------
// cloud-16 · Container supply chain
// ------------------------------------------------------------
const cloud16: TrackLesson = {
  id: 'cloud-16',
  title: 'Container supply chain: registries, images and drift',
  mins: 13,
  objectives: [
    'Explain why the container image is the attack delivery vehicle: code, dependencies and secrets in one artifact.',
    'Investigate registry evidence: push and pull patterns, unknown pushers and tag-deletion forensics.',
    'Assess the image risk surface: base-image CVEs, embedded credentials, latest-tag drift and Dockerfile history abuse.',
    'Use admission control, digest pinning and SBOM inventory to gate deployments and scope a supply-chain response.',
    'Detect and respond to image drift between running digests and expected digests.',
  ],
  sections: [
    {
      h: 'The image as the delivery vehicle',
      md: `A container image is code, dependencies, configuration and — too often — secrets in one immutable artifact, which makes it the perfect attack delivery vehicle. The artifact inherits every trust decision made about the pipeline that built it: if the build was poisoned, the poison ships with a valid signature, a plausible version number and a clean name. An attacker who can place one layer in one image acquires execution on every node that ever runs it — supply-chain leverage a single exploited host cannot match.

The investigative framing follows: when a workload misbehaves, the image is a suspect, not a given. What was in it, who pushed it, when was it built, from what source, with which dependencies — the registry and the build system hold these answers, and the discipline is knowing where to look before the incident chooses the timing for you.`,
    },
    {
      h: 'Registry evidence: pushes, pulls and deletions',
      md: `The registry logs are the airport manifests of container traffic. Push records name the account, repository, tag and **digest** — the sha256 identity of the actual content — plus the time. Pull records name the pulling identity: a node, a kubelet, a service or a human. The high-yield anomalies: an **unknown pusher** to a production repository (the credentials and the intent both need explaining), **pulls of a brand-new digest at unusual hours** (the rollout nobody scheduled), and **tag deletions** — the quiet way to force a re-pull of different content under a familiar name.

Untagged-image forensics: deleting a tag does not delete the manifest. The digest remains queryable until garbage collection runs, so you can reconstruct exactly what content lived under a deleted tag, who deleted it and what replaced it. Anchor identity on digests, never tags — tags are labels humans move; digests are the content itself, and every serious conversation about images is a conversation about digests.`,
    },
    {
      h: 'The image risk surface',
      md: `Four risk families live inside images. **Base-image CVEs**: the shared foundation every layer stands on — a vulnerable base makes every descendant vulnerable, which is why which images inherit this base is a registry query, not a mystery. **Embedded credentials**: secrets baked into layers — environment blocks, configuration files, private keys — and persistent forever, because a secret removed in a later layer still exists in the earlier one. **Latest-tag drift**: workloads pinned to a floating tag get whatever the tag points to today — an invisible change channel straight into production. **Dockerfile abuse**: the image history records every instruction — a fetch-and-execute, an added package, a modified entrypoint — readable without ever running the image.

Layer analysis is non-destructive and fast: pull the digest, read the history, extract the layers, scan them. Make it the standard first move of any image-suspect case, because it answers what changed without giving the artifact a chance to execute anything.`,
    },
    {
      h: 'Build-pipeline compromise: the trusted builder',
      md: `The CI runner is a trusted builder: it holds registry credentials, signing keys or federation rights, and every artifact it produces inherits that trust. Compromise the runner and the attacker does not need to defeat admission control — they ship through it, because the poisoned artifact arrives signed, named and versioned like everything else the pipeline ever produced.

The evidence of builder compromise lives between systems: the workflow or pipeline audit log (what job ran, from which commit), the git history (which commits exist, who authored them, what merged), and the registry (what the job pushed). The mismatch pattern is the tell: an image pushed by an account that never pushes, from a commit that exists only on an unmerged branch, at a time no schedule explains. Treat the pipeline as production infrastructure in every risk review — because functionally, it is: it is the machine that makes the machines.`,
    },
    {
      h: 'Admission control, signatures and the SBOM',
      md: `Admission control is the gate between the registry and the cluster, and its strictness decides how much supply-chain damage is possible. The baseline gate: **allowed registries** — only images from named repositories may run. The strong gate: **signed images with digest pinning** — only images signed by known signers, referenced by immutable digest, may run. A tag-based allowlist is a suggestion; a signature-plus-digest policy is a boundary, and the difference is exactly the gap an attacker needs.

The **SBOM** is the inventory that makes response possible: the list of every package in the artifact, generated at build and stored with it. When the next log4j-class disclosure lands, the question which shipped images contain the vulnerable package is one query with an SBOM — and a week of guessing without one. Post-incident, the SBOM is how you scope a planted dependency to the exact images that carry it: lesson fifteen and lesson sixteen meet at the SBOM, and it is the bridge between the runtime case and the artifact case.`,
    },
    {
      h: 'Drift detection and container forensics',
      md: `**Drift** is the gap between the image a workload should be running and the image it is running: compare the digest the specification expects with the imageID the runtime reports per pod. Drift appears on tag floats, cache misconfiguration, node-level pulls and deliberate replacement — each is a finding until explained, and the comparison is cheap enough to run continuously rather than on demand.

**Container forensics** respects the ephemerality: filesystems die with the pod, so evidence must be captured, not visited. Snapshot the node disk; export the image from the node or registry by digest; capture runtime state — processes, network, mounts — through debug containers or the runtime socket; and do **not restart** the suspect container, because restart destroys the memory and filesystem state you have not yet collected. The order of operations is the evidence: snapshot, export, capture, then remediate — never the reverse.`,
    },
  ],
  tips: [
    'Anchor every image conversation on digests, never tags — tags are labels humans move; digests are the content itself.',
    'Pull the digest and read the layer history before running anything: Dockerfile abuse and embedded secrets are visible without execution.',
    'Keep an SBOM per shipped image — when a dependency is implicated, the blast radius becomes one query instead of one week.',
  ],
  worked: {
    scenario: '01:58 — the internal registry records a push of payments/reconciler:1.4.7 by account build-bot-qa, which has never pushed to that repository. At 02:30 the payments-prod-eu cluster pulls digest sha256:9f3a on a rolling update; the admission log shows the pull allowed because the repository name matched the allowlist, which is name-based, not digest-based. By 06:00 three pods run the new image and one shows outbound connections the previous version never made.',
    steps: [
      {
        action: 'Correlate registry, admission and audit evidence',
        detail: 'Registry log: push at 01:58 by build-bot-qa from the CI egress range, and the same account pulled the base image forty minutes earlier — a build-shaped sequence with the wrong actor. Admission log: pull allowed at 02:30 into the payments namespace, image referenced by tag, digest recorded but not validated. Kubernetes audit: the deployment update that triggered the rollout came from a commit hash that does not exist on the main branch — a branch build promoted without merge. Three logs, one story: an unmerged, unreviewed image reached production.',
      },
      {
        action: 'Inspect the image layers before anything runs wider',
        detail: 'Pull the digest into a sandbox. The layer history shows one added layer containing a fetch of a script from a paste site, and an environment block carrying a registry token in plaintext — an embedded credential. Scanning confirms the base is clean; the added layer is the payload. Diff against the last known-good image (1.4.6): one layer added, one dependency version bumped — the planted dependency from the token-theft case in lesson fifteen. Two incidents, one campaign.',
      },
      {
        action: 'Establish blast radius by digest',
        detail: 'Query the cluster for pods whose imageID matches sha256:9f3a: three pods on two nodes in payments-prod-eu, nothing elsewhere in the fleet. The embedded registry token, however, grants push across the whole payments repository family — the image is the delivery vehicle, but the token is the crown jewel. Rotate the token immediately: the digest bounds what executed, but the token bounds what the attacker can still ship.',
      },
      {
        action: 'Execute the response sequence',
        detail: 'Roll the deployment back to the 1.4.6 digest. Quarantine — do not delete — the poisoned image: re-tag it as evidence and deny pulls, because the manifest and its provenance are needed for scope and attribution. Rotate the embedded token, disable build-bot-qa, and sweep its usage: the attacker used it once more at 05:12 to push a second image that was never pulled. Snapshot both nodes that ran the payload.',
      },
      {
        action: 'Close the gate and the process hole',
        detail: 'Move admission to digest pinning with signature verification — only signed images from merged commits may run. Make branch builds unable to push to production repositories at all. Ship the detection: a push to a production repository by an account with no prior push history pages the SOC. Generate SBOMs at build so the next planted dependency is scoped by query, not by archaeology — the prevention handoff that makes this incident worth its cost.',
      },
    ],
    verdict: 'Confirmed supply-chain compromise: an unknown CI account pushed a poisoned image at 01:58 that rolled out at 02:30 through a name-based admission gate and executed on three pods before detection. Blast radius bounded by digest match; an embedded registry token rotated before further attacker use beyond one unpulled push. Root cause: an unmerged branch build promoted without review plus a leaked CI credential with push rights. Unknowns: how the build-bot-qa credential leaked (under investigation) and whether the second pushed image reached any other cluster — fleet-wide digest sweep clean as of 07:30.',
  },
  mistakes: [
    'Trusting tag-based admission as a supply-chain control — tags move; only digest pinning plus signature verification is a boundary.',
    'Deleting a poisoned image on discovery. Quarantine it — the manifest, its layers and its provenance are the evidence for scope and attribution.',
    'Treating the build as clean because the code was clean. The runner, the dependencies and the base image are all part of the artifact you shipped.',
  ],
  practice: {
    guided: 'Write the three queries for the worked case against your own stack: the registry query for first-time pushers to production repositories, the cluster query matching running imageIDs against expected digests, and the audit query for deployment updates whose commit does not exist on the main branch. Name the fields each query needs that your pipeline must preserve.',
    challenge: 'Design the admission policy that would have stopped this rollout: allowed registries, digest pinning, signature verification, provenance requirements — and the developer-experience cost of each. Then write the rollback drill: how long your platform takes from poisoned-digest detection to clean rollout, measured, with the two steps that dominate the time.',
  },
  takeaway: 'The image is the delivery vehicle of cloud-native compromise: one poisoned layer ships everywhere the digest is trusted. Investigate images like suspects — registry manifests for who pushed and pulled, layer history for what changed, admission logs for why it ran — and anchor identity on digests, never tags. The strong gates are signed images and digest pinning; the strong inventory is the SBOM that turns the next disclosure into a query instead of a guessing week. In forensics the order is the evidence: snapshot, export, capture — never restart the thing you still need to read.',
}

// ------------------------------------------------------------
// cloud-17 · CI/CD pipeline attacks
// ------------------------------------------------------------
const cloud17: TrackLesson = {
  id: 'cloud-17',
  title: 'CI/CD pipeline attacks: from pull request to production',
  mins: 14,
  objectives: [
    'Explain the code-build-deploy trust chain and why owning any stage of the pipeline equals owning production.',
    'Recognize the pipeline attack surface: workflow injection, malicious workflow files, dependency confusion and typosquats.',
    'Contrast OIDC federation with long-lived pipeline credentials and explain why the latter is a standing breach.',
    'Locate pipeline evidence: workflow audit logs, git events, artifact signing logs and runner session logs.',
    'Run the pipeline-compromise response: revoke reachable secrets, rebuild from known-good, treat post-event artifacts as suspect.',
  ],
  sections: [
    {
      h: 'The pipeline as crown jewel',
      md: `A CI/CD pipeline is a trust chain: code is authored, reviewed, built, tested, signed and deployed — each stage trusting the ones before it. Own any stage and you own production: a malicious commit becomes a built artifact becomes a deployed workload, and every downstream control blesses it because it arrived through the trusted channel. That is why pipeline compromise outranks most host compromises in severity — it is not one machine, it is the machine that makes machines.

For the SOC this redefines the attack surface. The crown jewels are not only production credentials but the workflow files, the runner environments, the package feeds and the signing keys — the machinery of trust itself. Evidence about that machinery is distributed across the code platform, the CI system and the artifact stores, and pipeline incidents are multi-system correlations by definition. Learn the layout before the incident, because during it you will be reading four log families at once.`,
    },
    {
      h: 'The attack surface: injection, confusion, typosquats',
      md: `The surface comes in four families. **Workflow injection**: pull-request triggers that execute untrusted input in a privileged context — a branch name, a title, a script variable that ends up interpreted as commands. **Malicious workflow files**: a committed workflow modification that runs attacker commands on the next trigger — it requires write access or a review bypass, but it pays in persistence. **Dependency confusion**: an internal package name that also resolves publicly, so the build fetches the attacker version because the public registry sorts higher. **Typosquats and fork tricks**: lookalike package names, and forks that inherit CI configuration an attacker then probes.

Each family leaves a distinctive trail: injection shows in runner logs as commands referencing PR-controlled strings; confusion shows in the resolver logs as the source registry of the fetched version; typosquats show in manifest diffs as near-miss names. Learn the trails now — pipeline forensics rewards preparation unusually well, and punishes improvisation unusually hard.`,
    },
    {
      h: 'Secrets in CI: the standing breach',
      md: `Pipelines hold secrets: registry tokens, cloud deploy keys, package-publish credentials, environment variables scoped per workflow. The storage pattern decides the risk. **Long-lived keys** in runner environments are a standing breach: whoever reads the environment once holds the credential until rotation, which means the exfiltration need not coincide with the intrusion — read it in March, use it in October. **Runner caches** leak across jobs and repositories in misconfigured setups. **OIDC federation** is the structural fix: the runner exchanges a short-lived, audience-bound token for cloud roles, with trust pinned to the repository and the ref — nothing to steal, nothing to rotate, and it expires in minutes.

The migration question for every pipeline: which of these credentials could be federation instead? Every converted credential deletes an entire incident class. Every unconverted one is a debt entry with a blast radius attached, and the audit that lists them is the cheapest risk reduction in this entire lesson.`,
    },
    {
      h: 'Evidence sources: workflow, git, signing and runner logs',
      md: `Four log families reconstruct any pipeline incident. **Workflow audit logs**: which workflows ran, triggered by what, with which permissions — plus the platform audit trail of workflow file changes: who committed, who approved. **Git events**: commit existence, authorship, branch topology — the ground truth of what code was where, including commits that exist only on attacker-controlled branches and never merged. **Artifact signing logs**: what was signed, by which key, when — the integrity ledger that scopes trust after a compromise. **Runner session logs**: the environment, the network egress, the executed steps — where exfiltration becomes visible in plain text.

The correlation pattern: anchor on the artifact. Start from what shipped or almost shipped, walk backwards through signing to build to commit to author, and at each step verify the link is legitimate — the same edge-validation discipline as XDR incidents, applied to a different graph. One tampered link anywhere in the chain and everything downstream inherits the suspicion.`,
    },
    {
      h: 'The pull_request_target trap',
      md: `The classic GitHub Actions footgun deserves its own section because it keeps producing incidents. The **pull_request** trigger runs workflow steps against the pull-request code but with **no access to repository secrets** — safe by default. **pull_request_target** flips it: the workflow runs in the context of the base repository, **with secrets available**, because it was designed for trusted maintenance tasks on foreign code. The trap springs when such a workflow checks out the pull-request head: attacker-controlled code now executes in the privileged context, and the runner environment — tokens included — is readable by that code.

One line in a pull request, one checkout step in a base workflow, and the registry token leaves the building. The remediation is architectural, not vigilance: never check out untrusted refs in privileged workflows; prefer the plain pull_request trigger for untrusted builds; scope every token to the job that needs it. Lint your workflows for the pattern — it is statically detectable, which makes every remaining instance a choice rather than an accident.`,
    },
    {
      h: 'Detection and response: revoke, rebuild, distrust',
      md: `The detections that catch pipeline attacks: **new workflow files or workflow modifications** committed outside the platform team; **first-time secret access** — a job touching a credential it never touched before; **runner egress anomalies** — self-hosted runners talking to paste services, tunnel endpoints, or any external destination they have no reason to reach; **runner IPs appearing in corporate ranges** doing unexpected protocols, the self-hosted beachhead signature; and **build anomalies** — durations, artifact sizes, package names that break baselines.

The response order is unforgiving. **Revoke everything the pipeline can reach** — registry, package, cloud, signing credentials — because you cannot know what was read from a compromised environment. **Rebuild from known-good** — verified commits, clean runners, re-signed artifacts. **Treat every artifact built after the compromise window as suspect** until rebuilt or verified through the signing ledger. The pipeline is not clean because the attacker left; it is clean because you rebuilt it — and the ledger is the proof.`,
    },
  ],
  tips: [
    'Lint workflows for pull_request_target combined with checkout of untrusted refs — the footgun is statically detectable, so every instance is a choice.',
    'Anchor pipeline investigations on the artifact and walk backwards through signing, build, commit and author — verify each link like an XDR edge.',
    'Assume runner environments are compromised in any pipeline incident: rotate everything the runner ever saw before you trust any artifact.',
  ],
  worked: {
    scenario: 'A public repository for an internal tooling package receives a pull request at 16:40 titled fix: handle empty manifest, modifying one line of the build script. The base workflow uses the pull_request_target trigger and checks out the pull-request head before running the build. At 16:52 the workflow runs, and the runner session logs show a curl to an external paste service carrying the package-registry token from the runner environment. At 21:15 someone attempts to publish version 2.3.9 of the internal package to the public registry under the org namespace.',
    steps: [
      {
        action: 'Confirm the exfil path in the runner session logs',
        detail: 'The workflow run logs for the pull request build show the added line in the build script piping the environment to curl. The runner executed it in the privileged context because pull_request_target grants the base-repo secrets to the workflow, and the checkout step had already pulled the attacker-controlled head. The token in the environment was a long-lived package-registry credential with publish rights — the exact class of secret the trigger was never supposed to expose to foreign code.',
      },
      {
        action: 'Establish the scope of what the pipeline can reach',
        detail: 'Inventory the secrets referenced by the workflow: the registry token — now public, effectively — plus an OIDC cloud role scoped to deploys from the protected branch only, unusable from this context because the ref conditions exclude pull-request runs. The signing keys live in a separate service this workflow never touches, so artifact signing survived. The scoping work matters: it converts an unknown blast radius into one credential, one blocked path and one intact ledger.',
      },
      {
        action: 'Revoke first, investigate second',
        detail: 'Revoke the registry token immediately — the 21:15 publish attempt proves active use, not just theft. Audit publishes under the org namespace for the exposure window and block the paste domain at egress. Then preserve the evidence chain: the fork account, the pull request, the run logs and the exact commit, all snapshot for the abuse report and any legal follow-up. Revocation stops the bleeding; preservation keeps the case viable.',
      },
      {
        action: 'Contain the artifact channel',
        detail: 'The attacker held the ability to publish under the org namespace only through the revoked token. Verify no poisoned version exists in the internal feed, and add resolver rules that pin internal package names to the internal registry — the structural fix for dependency confusion, had the 21:15 attempt succeeded. Remediate the workflow itself: replace pull_request_target with the plain pull_request trigger for foreign code, and never check out untrusted refs in privileged contexts.',
      },
      {
        action: 'Rebuild trust in the pipeline',
        detail: 'Treat every artifact built after 16:52 as suspect until rebuilt from known-good commits with the fixed workflow. Re-run the last three releases from signed tags and verify against the signing ledger. Rotate every secret the runner environment has ever held — assume environment compromise as the default posture. Publish the hardening backlog: workflow linting that rejects the footgun pattern, least-privilege job tokens, OIDC everywhere, no long-lived credentials in runner environments.',
      },
    ],
    verdict: 'Confirmed CI/CD compromise via the pull_request_target footgun: a one-line pull-request modification executed with base-repo privileges at 16:52 and exfiltrated a long-lived package-registry token, which was used at 21:15 to attempt a poisoned publish under the org namespace. Containment: token revoked before any successful publish, egress blocked, artifacts rebuilt from known-good commits and verified through the signing ledger. Root cause: privileged context executing untrusted code. Unknowns: whether the paste service retained the token (assume yes — rotation complete) and whether the fork account probed other repositories (org-wide workflow audit found no further pull_request_target-with-checkout instances).',
  },
  mistakes: [
    'Assuming the pipeline is clean once the attacker is out — it is clean when it is rebuilt from known-good and the signing ledger agrees.',
    'Rotating only the exfiltrated token. Everything the runner environment could read must rotate, because you cannot prove what was read.',
    'Reviewing pull-request code but not workflow modifications — a one-line workflow edit is a persistence mechanism wearing a contribution costume.',
  ],
  practice: {
    guided: 'Audit one repository you can touch for the footgun pattern: list every workflow using pull_request_target, mark which ones check out the pull-request head, and identify what secrets each privileged context can read. For each finding, write the one-line remediation and the trigger that replaces it.',
    challenge: 'Write the pipeline-compromise runbook for your platform: the revocation list (which systems hold which credentials), the rebuild procedure from signed tags, the signing-ledger verification query, and the communication template for the two worst moments — the initial suspect notification and the all-clear. Rehearse it against a tabletop of the worked scenario.',
  },
  takeaway: 'The pipeline is the crown jewel because it is the machinery of trust: whoever owns a stage owns production, with every downstream control vouching for the result. Learn the four evidence families — workflow audit, git events, signing ledgers, runner logs — and anchor investigations on the artifact, walking backwards link by link. The pull_request_target trap is statically detectable, which makes every remaining instance a choice rather than an accident. And when compromise lands, the order is unforgiving: revoke everything the pipeline can reach, rebuild from known-good, and treat every post-event artifact as suspect until the signing ledger says otherwise.',
}

// ------------------------------------------------------------
// cloud-18 · Secrets sprawl
// ------------------------------------------------------------
const cloud18: TrackLesson = {
  id: 'cloud-18',
  title: 'Secrets sprawl: keys, tokens and the rotation debt',
  mins: 12,
  objectives: [
    'Build the honest secrets inventory: environment variables, config files, code history, CI, ticketing, vaults and images.',
    'Enumerate the leak paths: committed history, build logs, image layers, support attachments and stealer malware.',
    'Detect key compromise from usage telemetry: new user-agent, new ASN, new operation mix and version skew.',
    'Run a rotation-debt audit: key age, unused keys, over-broad scope and copy count.',
    'Execute the emergency rotation runbook in the correct order and hand off the managed-identity migration.',
  ],
  sections: [
    {
      h: 'Where secrets actually live',
      md: `The honest inventory, because detection quality is bounded by inventory quality: **environment variables** on hosts, in CI jobs, in container specifications; **configuration files** on servers and in home directories; **code history** — the secret removed from the current branch that lives forever in the object store; **CI systems** — variables, protected environments, runner caches; **ticketing and wikis** — attachments and snippets nobody classified; **vaults** — the managed minority; **container images** and their layers; **build logs** that echo environments on verbose settings.

Every one of these is a location an incident must sweep, and every one absent from your inventory is a location the attacker may know better than you do. Start from the secrets your services actually use at runtime and work backwards to every copy: the count of copies per secret is the sprawl metric, and the trend of that count is the posture. When the count only ever grows, you are not managing secrets — you are curating them.`,
    },
    {
      h: 'How they leak',
      md: `The leak paths, ranked by how often they close cases. **Commits and their history**: the pushed key, the reverted commit that did not revert the object store. **Build logs**: the verbose step that printed the environment. **Container images**: the layer with the embedded token — lesson sixteen in one line. **Support attachments**: the configuration file uploaded to a vendor ticket and forgotten. **Stealer malware on developer laptops**: the credential store exfiltrated wholesale, feeding the next cloud incident from an endpoint root cause.

The detection discipline spans planes. Secret scanning on commits and history catches the code-side leaks; entropy analysis catches what pattern scanners miss in files and logs; and the usage side — telemetry on the key itself — catches the leak that happened entirely outside your sight lines. A leak you never detected is still a leak; the usage telemetry is what converts the invisible leak into an investigable event, which is why the next section exists.`,
    },
    {
      h: 'Detection signals: the anomaly grammar of a stolen key',
      md: `Compromised secrets announce themselves in usage, and the grammar has three reliable nouns: a **new user-agent** — an SDK, tool or version the identity never ran before; a **new ASN or geography** — hosting-provider ranges are the classic; and a **new operation mix** — a key that only ever wrote suddenly reads and lists. Any one is noise; the combination is a finding, and on identities with stable behavior even two aligned on the same day deserve a look.

The cloud-native telemetry: storage diagnostic logs carry the user-agent and source IP per operation; service-principal sign-in logs carry the same grammar for the identity plane; application and gateway logs carry it for application keys. Write the detections per identity class, not per provider — the grammar is identical and only the field names change. And baseline before you alert: the whole method is deviation from a per-identity history, not from a global average, because the global average of secrets behavior is noise.`,
    },
    {
      h: 'Versioning, rotation and the debt audit',
      md: `Key versioning is an underrated detection: a **v2 key appearing after a year of v1** means somebody rotated — who, and why, and did v1 actually die? Version skew in use — a new SAS version, a new API version, a new token version on an identity with a long stable history — is either an administrator or an attacker, and the change events decide which. When a version appears with no change record, treat it as an incident candidate rather than a mystery, because unexplained rotation is how quiet persistence smells from the outside.

The **rotation-debt audit** is the standing program this lesson pays for. Per secret: **age** — the four-year-old storage key; **last-use** — unused keys are suspendable at minimum; **scope breadth** — account-wide keys where a scoped, expiring grant would do; **copy count** across code, CI, images and tickets. Report the debt quarterly with the seriousness of vulnerability counts: every overdue key is an unpatched credential vulnerability with an owner and a due date, and the report is what gets it one.`,
    },
    {
      h: 'Managed identities and workload federation: the structural fix',
      md: `The structural fixes remove the secret rather than guard it. **Managed identities** and **workload identity federation** replace static credentials with platform-brokered, short-lived tokens: the workload proves what it is by where it runs, and the platform mints scoped, expiring credentials on demand. Nothing to rotate, nothing to leak, nothing to steal from a laptop or an image layer.

Migration is incremental and political, so sequence it by blast radius: start with the secrets whose compromise would hurt most — storage account keys, service-principal certificates with broad roles, CI deploy keys — convert each consumer, then delete the static secret. The deletion is the deliverable. The half-migrated state is the trap: a managed identity added beside a still-valid key is posture theater, because the attacker simply keeps using the key. The metric is secrets deleted, not identities created — anything else rewards the theater.`,
    },
    {
      h: 'The emergency rotation runbook',
      md: `When a secret is confirmed compromised, the runbook decides whether containment causes an outage. The order-of-operations question: **rotate-then-revoke** — mint the new credential, move consumers, then kill the old — preserves availability but leaves the attacker live during the window; **revoke-then-rotate** — kill the old credential now — contains fastest and accepts the outage. The decision input is attacker activity level: active exfiltration gets revoke-first; a historical leak with no current use gets the staged rotation.

The sequence: confirm scope (which consumers use this secret, from the inventory or from auth telemetry), choose the order, execute with a break-glass path ready — local administrator access, console fallback — then **verify**: watch authentication-failure telemetry for consumers you missed, confirm the attacker-side failure (the operations stop), and document timestamps for the incident record. The runbook is rehearsed or it is theoretical: tabletop it with the platform team before you need it at 03:00, because the middle of an incident is the worst possible time to discover the consumer list was stale.`,
    },
    {
      h: 'SC-200 platform operations: Defender for Cloud Apps, Sentinel MCP Server, Security Copilot, Summary Rules, ASR & Attack Disruption',
      md: `Modern Microsoft SOC operations span six tightly coupled capabilities tested across SC-200 (Oct 2026) and day-to-day enterprise triage:

- **Defender for Cloud Apps (Cloud App Security / App Governance):** discovers Shadow IT via firewall/proxy logs, enforces **Conditional Access App Control** session policies (monitor, block download, require encryption), and flags over-privileged or dormant **OAuth apps** under App Governance. Never confuse an approved SaaS app with an approved *tenant* or *OAuth grant*—attacker apps frequently mimic trusted SaaS names.
- **Microsoft Sentinel MCP Server (Model Context Protocol):** exposes curated, **read-only** Sentinel data exploration and triage tool collections to AI agents and analysts. Always bind MCP Server access to least-privilege RBAC, treat retrieved log/email text as **untrusted data** (defense against indirect prompt injection, **T1698**), and require human approval before any containment action.
- **Security Copilot (embedded SOC assistance):** accelerates incident summarization, script deobfuscation, and NL-to-KQL drafting. Always verify generated KQL tables, time ranges, and filters against live schema before trusting zero-row results—an LLM hallucinated field name silently produces a false negative.
- **Summary Rules (Sentinel cost & long-horizon hunting):** run scheduled KQL aggregations into custom log tables on predictable cadences (e.g., hourly/daily identity or egress rollups), shrinking raw ingestion/query cost while keeping 180–365 day baselines fast to hunt.
- **Attack Surface Reduction (ASR) rules:** deploy in **Audit mode** first to measure business line-of-business exclusions (Office child processes, LSASS credential stealing, unsigned USB/PSExec) before flipping to **Block mode** or **Warn**—never flip straight to Block across production fleets without telemetry review.
- **Automatic Attack Disruption (Defender XDR):** autonomously contains high-confidence, multi-stage attacks (HumOR/AiTM-class BEC, ransomware) in real time by isolating devices or disabling Entra accounts across signals. On shift, always validate whether automated disruption already fired (check action status and revert legitimate business blocks only after verifying proof, never blindly).`,
    },
  ],
  tips: [
    'Baseline per-identity usage grammar — user-agent, ASN, operation mix — because a stolen key is visible only as deviation from one identity history, never a global average.',
    'Treat version skew as a question: a new key or SAS version on a stable identity demands a change record or becomes an incident candidate.',
    'Run the rotation-debt audit quarterly like a vulnerability report — age, last-use, scope and copy count per key, with owners and dates.',
  ],
  worked: {
    scenario: '09:30 — the storage diagnostic logs for stledgerarchive show 3,100 successful blob operations overnight using key1: a hosting-provider ASN the account has never seen, a user-agent naming an SDK version the estate has never deployed, and a ListBlobs and GetBlob sweep where the four-year history shows nothing but PutBlob from one backup service. The account holds 11 TB of archived ledger exports, its two keys have never been rotated, and no human ever signs in to it.',
    steps: [
      {
        action: 'Confirm compromise from usage telemetry',
        detail: 'Three independent anomalies align on one identity: new ASN, new user-agent, new operation mix. The key version in use is key1, unchanged for four years; there is no rotation event, no change ticket and no approved new consumer anywhere in the record. Three of three on the anomaly triage converts this from a suspected integration to confirmed credential misuse — nothing about the account history explains last night, and every field that could explain it is silent.',
      },
      {
        action: 'Scope what was read before touching the key',
        detail: 'The diagnostic logs name the blobs: 2,240 GetBlob operations across the archive container, totaling roughly 612 GB of compressed ledger exports spanning 2019 through 2023. Establishing the read scope first matters because rotation does not delete history — but the notification conversation needs the object list, and pulling it after a rushed rotation means re-querying under pressure. The scope query takes minutes and buys the data owner a factual statement.',
      },
      {
        action: 'Rotate using the two-key runbook',
        detail: 'Storage account keys regenerate atomically and kill the old value immediately, so the order question is about consumers. The backup service authenticates with key2 — verified from its configuration and from the absence of key1 in its telemetry — so regenerating key1 now kills the attacker with zero outage. Then the staged endgame: migrate the backup service to a managed identity, and regenerate key2 as well. The end state is an account with no static keys at all.',
      },
      {
        action: 'Handle notification and the debt audit',
        detail: 'The read object list drives the data-owner notification: partial enumeration of the ledger archive, with the exact date ranges. Then the estate-wide exercise this incident pays for: the rotation-debt audit — keys older than 180 days, keys with no authentication activity in 90 days, keys with broader scope than their consumers need. The audit is the argument that funds the standing program, and this case is its first exhibit.',
      },
      {
        action: 'Hand off the structural fix',
        detail: 'The backup service migrates to managed identity — no key to steal, nothing to rotate. Remaining consumers where managed identity is impossible get scoped, expiring SAS tokens instead of account keys. The detection that caught this case — new ASN plus new user-agent plus new operation mix on a data-plane-only identity — is promoted from a bespoke query to a standing rule. The runbook and the debt report go to the platform team with dates attached.',
      },
    ],
    verdict: 'Confirmed storage-key compromise: a never-rotated four-year-old key1 was used from a hosting ASN with an unseen SDK user-agent to enumerate and read 2,240 archived ledger blobs totaling roughly 612 GB. Contained by regenerating key1 with zero outage — no legitimate consumer held it — with scope derived from diagnostic logs before rotation. Root cause: rotation debt; the structural fix is managed identity for the backup service and scoped SAS elsewhere. Unknowns: attribution of the hosting ASN (blocked and monitored) and whether the reader retained copies — notification made on the object list, not on assumptions.',
  },
  mistakes: [
    'Judging a key by its age alone. A four-year-old key never used off-hours is posture debt; the same key with a new ASN and user-agent is an incident.',
    'Rotating without scoping consumers first — the outage you cause in containment becomes the story, and the rollback re-arms the attacker.',
    'Counting managed identities created instead of static secrets deleted — identities beside still-valid keys are posture theater.',
  ],
  practice: {
    guided: 'Build the anomaly-grammar baseline for one data-plane identity in your estate: its historical user-agents, source ASNs and operation mix over 90 days, in a table. Then write the alert that fires when two of the three nouns change on the same day, and name the one identity in your environment most likely to trip it falsely — the integration you would exclude first.',
    challenge: 'Write the emergency rotation runbook for two secret types you actually hold: one atomic type (a storage account key) and one versioned type (a vault secret). Specify the consumer-discovery step, the order decision, the break-glass path, the verification queries and the rollback trigger — then tabletop both against the worked scenario and record where the runbook surprised you.',
  },
  takeaway: 'Secrets sprawl is a debt problem wearing a security costume: every long-lived key is a vulnerability with an owner and no due date until you assign one. Detect compromise by usage grammar — new user-agent, new ASN, new operation mix — and treat version skew as a question that demands a change record. The runbook decides whether containment causes an outage; rehearse it. And pursue the structural fix with the metric that matters: secrets deleted, not identities created. The estate with no keys to steal is not an upgrade — it is the retirement of an entire incident class.',
}

// ------------------------------------------------------------
// Insertion blocks — final reading order:
// cloud-01..cloud-06 (base) → cloud-09, cloud-10 (after cloud-02)
// → cloud-11..cloud-18 (after cloud-06, before cloud-07)
// ------------------------------------------------------------

/**
 * Insertion blocks applied to the base CLOUD-401 track. cloud-09 and
 * cloud-10 deepen the identity evidence taught by cloud-02; cloud-11
 * through cloud-18 extend the cloud-control-plane half that starts at
 * cloud-06, so the expanded reading order runs cloud-06, cloud-11 up to
 * cloud-18, then cloud-07 and cloud-08 unchanged.
 */
export const CLOUDX_EXPANSION: LessonInsertion[] = [
  { after: 'cloud-02', lessons: [cloud09, cloud10] },
  { after: 'cloud-06', lessons: [cloud11, cloud12, cloud13, cloud14, cloud15, cloud16, cloud17, cloud18] },
]
