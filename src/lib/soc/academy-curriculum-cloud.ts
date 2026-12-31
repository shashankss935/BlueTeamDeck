// ============================================================
// CyberRange SOC — Academy curriculum · Specialist elective
// CLOUD-401 — Cloud & Identity Security Operations. 8 deep
// lessons on the cloud control plane: Entra ID sign-in evidence,
// OAuth abuse, AiTM and token theft, M365 audit and BEC, AWS
// CloudTrail, storage exposure and hybrid identity attack paths.
// ============================================================
import type { AcademyTrack } from './academy-types'
import { insertLessons } from './academy-lesson-insert'
import { CLOUDX_EXPANSION } from './academy-lessons-cloudx'

export const CLOUD_TRACK: AcademyTrack = {
  code: 'CLOUD-401',
  name: 'Cloud & Identity Security Operations',
  tier: 'L3',
  examId: 'cloud',
  blurb: 'The modern SOC is an identity SOC. Investigate Entra ID and M365 audit evidence, hunt OAuth and consent abuse, run BEC cases end to end, read AWS CloudTrail as a forensic record, and trace hybrid attack paths that pivot from Active Directory to the cloud and back.',
  meta: {
    audience: 'L2 analysts and SOC teams moving into cloud-centric estates — Microsoft 365, Entra ID and AWS.',
    difficulty: 'Advanced — cloud & identity operations',
    prerequisites: 'SOC-201 (Investigation & Response) or equivalent L2 experience — identity attacks, log analysis and incident scoping are assumed. Absolute beginners: the Module 0 on-ramp (m0-05 users and permissions) is the revision path.',
    outcomes: [
      'Read Entra ID sign-in and M365 unified audit logs as forensic evidence, including error-code triage',
      'Investigate OAuth consent abuse, app registrations and token theft as identity incidents',
      'Run a BEC case end to end: scoping, mailbox forensics, containment and stakeholder communication',
      'Reconstruct AWS control-plane intrusions from CloudTrail and correlate with GuardDuty findings',
      'Distinguish cloud data exposure from confirmed exfiltration with log-backed evidence',
      'Trace hybrid attack paths across AD and Entra ID, including Golden SAML and sync-account abuse',
    ],
    certificate: 'Cloud and Identity Security Operations Certificate',
  },
  lessons: insertLessons([

    // ----------------------------------------------------------
    {
      id: 'cloud-01', title: 'The cloud SOC mental model: shared responsibility and the new telemetry', mins: 10,
      objectives: [
        'Explain what the shared responsibility model changes about what a SOC can and cannot see in each service model.',
        'Classify cloud telemetry into control-plane, data-plane and identity planes, and name the primary log for each.',
        'Describe why identity replaces the network perimeter as the primary investigation surface in SaaS estates.',
        'Predict which classic SOC data sources disappear or degrade in PaaS/SaaS estates, and what replaces them.',
        'Apply the same incident-response discipline to cloud incidents despite faster change and shorter log windows.',
      ],
      sections: [
        { h: 'Shared responsibility, shared blindness', md: `In an on-prem datacenter the SOC inherits packet taps, endpoint agents and physical control of everything. In IaaS you keep the guest OS and its telemetry; in PaaS you own configuration and identity but not the OS; in SaaS you own **your data, your identities and your configuration choices** — nothing else. Every investigation starts by naming which plane you are standing on: you will never pcap a SaaS application, and no EDR agent will tell you who changed a conditional access policy. The skill is knowing, per service, **which question the provider answers for you and which question you must answer from your own telemetry**.` },
        { h: 'Three planes of evidence', md: `**Identity plane**: sign-in logs, audit logs of directory changes, app consents, token issuance — Entra ID sign-in and audit logs, AWS IAM/STS events. **Control plane**: API calls that create or change resources — CloudTrail management events, the M365 unified audit log, Azure Activity logs. **Data plane**: what happens inside resources — S3 object access, mailbox message access, database queries — often disabled by default and billed separately. A complete cloud investigation usually needs all three: identity says who, control plane says what they changed, data plane says what they touched.` },
        { h: 'Identity is the perimeter', md: `In a cloud estate the attacker rarely needs exploits: a phished session cookie, a leaked CI secret or an over-permissioned OAuth app grants **API access that looks identical to legitimate admin work**. There is no "connection" to catch — an attacker in Lagos and an employee in Lagos produce the same successful API calls. That is why cloud detection leans on **behavioral and contextual signals**: sign-in risk, impossible travel, anomalous privilege changes, first-seen principals on sensitive operations. The unit of investigation shifts from host to **identity**.` },
        { h: 'What disappears, what replaces it', md: `Endpoint process trees → **sign-in and audit logs**; antivirus → **provider risk engines and posture tools**; network taps → **provider flow logs and WAF**; your SIEM retention of 400 days → **provider defaults of 30-90 days** unless exported. Two operational consequences: first, export identity and control-plane logs to your own storage early — investigation windows are bounded by retention you do not control; second, change velocity explodes — infrastructure-as-code makes "suspicious change" the daily norm, so detections must anchor on *who* and *from where*, not just *what*.` },
      ],
      tips: [
        'Before every cloud investigation, name the plane: identity, control plane or data plane — it tells you which log answers the question.',
        'Export cloud logs to storage you control on day one; provider retention windows decide how far back you can investigate.',
      ],
      worked: {
        scenario: 'Finance reports that the corporate expense SaaS shows downloads nobody claims. The estate is SaaS-only for that function: no endpoint agent covers the accounts, no network visibility exists, and the provider console holds 30 days of audit history. You must decide within the shift whether data left the tenant.',
        steps: [
          { action: 'Name the plane and the logs that can answer the question', detail: 'The question is data-plane (who downloaded what), but the only universal record of *who acted* is the provider audit log (identity/control plane) plus the provider\'s access logs for the resource. You request admin access to both immediately, because the 30-day clock is running on the evidence.' },
          { action: 'Anchor on identity, not on the downloads', detail: 'You pull every account with sign-in activity in the window and compare against HR\'s active list: two accounts belong to departed staff whose licenses were converted rather than disabled — the classic SaaS orphan. Their sign-ins come from a residential ASN the org never uses, at hours the role never worked.' },
          { action: 'Reconstruct actions per principal', detail: 'For the two orphan accounts the audit log shows profile changes, a new notification address, then repeated export operations over five days. The control-plane sequence — credential change before exfil-style exports — is the same tell an on-prem investigation would read from process trees.' },
          { action: 'Scope the damage and fix the identity plane', detail: 'The exports name the datasets, so the breach-notification conversation has facts instead of guesses. Containment is identity-native: disable rather than convert the accounts, revoke refresh tokens, invalidate sessions, and reset the notification addresses back.' },
          { action: 'Close the loop with detection and posture', detail: 'You raise a detection on sign-ins to disabled-or-converted accounts, and a posture ticket: orphaned accounts are reviewed monthly, because the same identity gap that caused this incident will cause the next one.' },
        ],
        verdict: 'Confirmed unauthorized access by two orphaned accounts whose licenses were converted instead of disabled: residential-ASN sign-ins, credential changes, and five days of repeated dataset exports fully enumerated in the provider audit log. The evidence is complete enough for scoping and notification decisions, with the caveat that provider retention limited the lookback to 30 days.',
      },
      mistakes: [
        'Treating a SaaS investigation like endpoint work — there is no process tree to demand; the audit log is the endpoint.',
        'Investigating only the data plane. Without the identity plane you see the export but never learn whose session performed it.',
        'Assuming provider retention is sufficient. Thirty-day windows routinely expire mid-investigation on BEC and insider cases.',
      ],
      practice: {
        guided: 'For your own estate (or the scenario above), list the three planes and name one concrete log per plane, including where it is retained and for how long. Mark any plane with no collector — that is your next telemetry ticket.',
        challenge: 'Your CISO asks why the SOC cannot simply "watch the firewall" for the new SaaS procurement. Write the three-sentence answer using shared responsibility, the identity perimeter and the telemetry export requirement.',
      },
      takeaway: 'Cloud work is not a new discipline — it is the same investigation discipline applied to logs that answer different questions. Anchor on identity, enumerate actions in the control plane, confirm impact in the data plane, and never let a provider\'s retention window decide how much of your incident is knowable. The SOC that exports its cloud logs owns its evidence; the one that does not rents it.',
      killChain: ['Reconnaissance', 'Delivery'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-02', title: 'Entra ID sign-in logs: reading identity evidence', mins: 12,
      objectives: [
        'Distinguish interactive, non-interactive and service-principal sign-ins, and explain why attackers prefer non-interactive flows.',
        'Triage the common Entra sign-in error codes (50126, 50053, 50074, 50076, 53003, 500121) into attack versus misconfiguration stories.',
        'Correlate failure bursts with later successes from the same source to catch spraying and brute force that single-event rules miss.',
        'Explain what conditional access evaluation in the sign-in record proves — and what it cannot prove about the client.',
        'Investigate an impossible-travel or unfamiliar-sign-in alert with the six contextual fields that decide disposition.',
      ],
      sections: [
        { h: 'Three sign-in records, three stories', md: `**Interactive** sign-ins are the user typing into a page — the classic record with location, device and CA evaluation. **Non-interactive** sign-ins use cached tokens and refresh tokens silently in the background — this is where **token thieves live**, because a stolen refresh token renews the session without ever typing a password, and many SIEM pipelines ingest only the interactive stream. **Service principal / managed identity** sign-ins are apps authenticating with certificates or secrets — the equivalent of service accounts, and the home of leaked-CI-secret incidents. If your detection scope is interactive-only, you are reading the doorbell while attackers use the side gate.` },
        { h: 'The error codes that matter', md: `Sign-in failures encode the story: **50126** invalid credentials (spray, brute force, typosquats of username), **50053** account locked or smart lockout triggered (often the tail of a spray campaign), **50074/50076** MFA required/challenged (a success here without prior enrollment knowledge is interesting), **53003** blocked by conditional access (the control working — but check *which* control and *why* it fired), **500121** MFA denied by user (a live human rejecting a push they did not expect = MFA fatigue in progress), **50158** external MFA provider challenge not satisfied. Read the code **with the correlation ID**: a user with 50053 and a helpdesk ticket is lockout; 50053 with no ticket and 40 predecessors across 200 usernames is a campaign.` },
        { h: 'Failure-to-success correlation', md: `Single events rarely decide; **sequences** do. Password spray is many usernames × few passwords × one ASN — visible only when you group by source network and count distinct target users. Brute force is one username × many passwords. MFA fatigue is: valid password (50126 absent) → push sent → **500121 denials** → push succeeded on attempt N. The analyst question behind every pattern: *did a failure burst from this source end in a success, and did that success then do something?* A success that only reads mail may be the user on hotel Wi-Fi; a success followed by new inbox rules and an OAuth consent is an incident.` },
        { h: 'Conditional access: what the record proves', md: `The sign-in row records the **policies evaluated and their outcome** — granted, or blocked by which control. It proves the *directory* believed the device state, location or risk signal at sign-in time. It does **not** prove the device was healthy (compliance can be spoofed on unmanaged clients), and it never proves the *human* held the keyboard — phishing-resistant credentials aside, any satisfied MFA can belong to a session relay. When a CA block appears in a spray, treat it as telemetry gold: the source, the target set and the attempted factor are all in the record.` },
        { h: 'The six-field disposition method', md: `For every unfamiliar-sign-in alert, decide with: **1)** source ASN and its base country vs the identity's history, **2)** device state — registered, compliant, browser only, **3)** credential path — password+MFA, SSO handoff, or non-interactive token, **4)** timing vs the account's working pattern, **5)** what the session did next (the first five audit events after sign-in), **6)** the risk detections attached (anonymous-IP, unlikely-travel, malware-linked-IP). Two of six disagreeing is noise until proven otherwise; three or more is an incident candidate.` },
      ],
      tips: [
        'Ingest non-interactive sign-ins or you will never see token replay — the attacker path that skips the password entirely.',
        'Group failures by source ASN and count distinct target usernames: that single query separates spray from lockout noise.',
      ],
      worked: {
        scenario: '06:40 — an alert fires: 38 failed sign-ins across 214 distinct user accounts in 12 minutes, all from one hosting-provider ASN, error 50126, then one success: svc-billing-ops, a service account with an interactive license it should not have. MFA was satisfied via TOTP. The helpdesk has no related tickets.',
        steps: [
          { action: 'Characterize the failure pattern before touching the success', detail: '214 distinct users × low per-user attempts = spraying, not lockout revenge. The ASN is a hosting provider — no user population is legitimate there. The spray list includes 9 accounts that are privileged roles, which upgrades the incident from noise to targeted credential attack.' },
          { action: 'Interrogate the one success', detail: 'svc-billing-ops signed in interactively with the correct password and a TOTP code at 06:44. The account should be non-interactive only; its MFA enrollment date is the previous evening — the attacker enrolled their own authenticator. Enrollment timestamp plus enrollment source IP becomes pivot evidence.' },
          { action: 'Trace what the session did in the first minutes', detail: 'Sign-in audit shows the session updated a billing integration\'s OAuth grant and created a new Enterprise App secret. The session is not browsing: it is minting persistence. Control-plane actions within 9 minutes of a spray success is the decision point — this is no longer an alert, it is an incident.' },
          { action: 'Contain at the identity plane', detail: 'Disable the account, revoke sessions and refresh tokens, delete the attacker-enrolled MFA method and the new app credential, and force reset by the owning team. Containment order matters: revoke tokens last or the attacker\'s active session re-mints what you delete first.' },
          { action: 'Sweep for the pattern the success proves', detail: 'The 06:44 success proves the sprayed password list partially works: rerun the source ASN against 90 days of sign-ins for other successes, and check whether the TOTP enrollment pattern (evening, hosting ASN) appears on other accounts. One success implies the campaign is older than the alert.' },
        ],
        verdict: 'A true positive password-spray with confirmed compromise: svc-billing-ops was successfully sprayed, the attacker self-enrolled MFA the previous evening, and used the session to mint OAuth persistence through a new enterprise app secret. Evidence: 50126 burst from a hosting ASN across 214 users, the anomalous enrollment, and control-plane persistence actions within 9 minutes. Residual unknown: whether any of the 214 sprayed accounts succeeded elsewhere earlier.',
      },
      mistakes: [
        'Reading error codes as verdicts. 50053 alone is a lockout; the campaign is the sequence around it.',
        'Dismissing a success because "MFA passed". TOTP-enrolled-by-attacker and AiTM-relayed MFA both pass — MFA success is not identity proof.',
        'Containing the account but not the persistence. Revoking a session while the attacker\'s app secret survives means they are back by lunch.',
      ],
      practice: {
        guided: 'In the scenario, write the three query shapes you would run in your SIEM: the spray grouping, the post-success action trace, and the 90-day sweep for other successes from the same ASN. For each, name the exact fields you group and filter on.',
        challenge: 'A user reports rejecting an MFA push at 03:10, then says "actually I approved the second one because I thought it was the app". Using the six-field method, lay out the evidence you pull and the two outcomes that would move this from fatigue-noise to confirmed takeover.',
      },
      takeaway: 'Sign-in logs are the process trees of the cloud estate: individual rows are weak, sequences are decisive. Learn the error codes as vocabulary, correlate failure bursts to successes, and always read the first five actions after any success — that is where a successful spray becomes a confirmed incident. And ingest the non-interactive stream, because that is where stolen tokens live.',
      killChain: ['Delivery', 'Exploitation'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-03', title: 'OAuth, consent abuse and app-level persistence', mins: 11,
      objectives: [
        'Explain delegated versus application permissions and why app-only access escalates an OAuth incident in one step.',
        'Reconstruct an illicit-consent-grant attack from the consent event, the granted scopes and the app\'s subsequent Graph activity.',
        'Treat app registrations, secrets and certificates as persistence mechanisms and audit them like service accounts.',
        'Detect device-code-phishing and token-minting patterns in sign-in and audit telemetry.',
        'Prioritize which OAuth grants to revoke first using scope privilege, data sensitivity and observed activity.',
      ],
      sections: [
        { h: 'OAuth in one screen an analyst can use', md: `An app asks the directory for permission (**scope**) to act — delegated scopes act *as the signed-in user*, application (app-only) scopes act *as the app itself* with tenant-wide reach. The user consents; the app receives tokens; **tokens, not passwords, are what attackers want**, because tokens bypass MFA and ride legitimate API traffic. High-value scopes to memorize: \`Mail.ReadWrite\`, \`Mail.Send\`, \`Files.ReadWrite.All\`, \`Contacts.Read\`, \`RoleManagement.ReadWrite.Directory\`, and any app-only Directory permission — that last family is a tenant-admin key. The consent event, not the app's name, is the evidence.` },
        { h: 'Illicit consent grants: phishing without credentials', md: `The attacker hosts an app whose consent page mirrors a known product ("Office 365 PDF viewer") and phishes a link that lands on it. One click by one user grants the app long-lived delegated access — **no password, no MFA prompt, no sign-in anomaly**. The tells in telemetry: a consent event for an unknown multi-tenant app, scopes mismatched to the lure, and immediately-following Graph activity that reads mail or files at volume. First-party-publisher verification exists and attackers abuse lookalike display names — verify the **service principal object id and its verified publisher**, never the branding.` },
        { h: 'App registrations as persistence', md: `An app registration with a client secret or certificate is a service account with a console UI: it survives password resets, MFA re-enrollment and user departures. Attackers who reach directory-write privilege mint their own: new registration, add secret, grant \`Application\` scopes via a new service principal. Audit telemetry to watch: new app registrations, **new credentials on existing registrations**, new service principals with privileged roles, and consent grants of app-only Directory scopes. The question for every finding is the same as for any persistence: *does a legitimate owner claim this, and does its activity match the owner's story?*` },
        { h: 'Device code phishing and token minting', md: `Device-code flow puts a short code on a phished page and the real Microsoft login on the attacker's machine — the victim enters the code, **the token lands in the attacker's session**. Sign-in telemetry shows the interactive sign-in from the attacker's IP/ASN with the resource client-id of the phished app, often moments after the victim's browser visited the lure. The same family of tells covers token-minting abuse: sign-ins where the *client application* is an unknown first-party-looking app, from infrastructure no user session uses.` },
        { h: 'Triage and revocation priorities', md: `When you find a malicious grant: revoke it, but order matters. **1)** Revoke the grant and disable the service principal — stop the bleeding. **2)** Kill active tokens/sessions for affected users (\`Revoke-MgUserSignInSession\` equivalent) — tokens already issued survive consent removal. **3)** Audit what the app *did* (Graph audit logs by app id) to scope reading/exfil. **4)** Persist the IOCs: app id, publisher, redirect URIs. Revoking consent alone is the classic half-fix — the access token in the attacker's memory works until expiry.` },
      ],
      tips: [
        'Verify consent events by service principal object id and verified publisher — display names and logos are attacker-decorated.',
        'After revoking a malicious grant, revoke the user\'s refresh tokens too; consent removal does not kill already-issued tokens.',
      ],
      worked: {
        scenario: 'A finance user clicked "Review 3 pending invoices" on a lookalike portal and consented to "InvoiceFlow Sync" (multi-tenant, unverified publisher) requesting Mail.ReadWrite and Files.ReadWrite.All. Nine days later an unrelated DLP hit on a document library prompts a lookback; the consent sits in the window.',
        steps: [
          { action: 'Confirm the grant from audit evidence, not from the alert alone', detail: 'The audit log records the consent: app client id, display name, unverified publisher, delegated scopes Mail.ReadWrite + Files.ReadWrite.All, consented by the finance user at 17:52. A legitimate invoice tool requesting read-write to all files and mail is already a scope story that fails review — privilege is far beyond the claimed function.' },
          { action: 'Measure what the app did while it held the grant', detail: 'Graph activity attributed to the service principal shows message-list reads across the mailbox the first night, then file-item enumeration in two document libraries, and a download burst on day 6 that matches the DLP hit. The pattern — enumerate quietly, bulk-touch late — is exfiltration pacing, not sync tooling.' },
          { action: 'Check whether the attacker escalated from delegated to durable', detail: 'You sweep for persistence: no new app registrations, no new service principals, no new credentials. The grant is the whole intrusion. That boundary matters for the report — contained access abuse, not directory compromise.' },
          { action: 'Contain in the right order', detail: 'Disable the service principal, revoke the OAuth grant, revoke the user\'s refresh tokens, then reset the user\'s password as defense-in-depth. Notify the data owner of the two libraries with the enumerated inventory from step 2 — the scope list is the notification list.' },
          { action: 'Turn the case into tenant posture', detail: 'You raise a detection on consents to unverified multi-tenant apps requesting high-value scopes, propose blocking user consent for such apps, and file the app id with the redirect URIs into the block library. The same lure will be back with a new name and the same client infrastructure.' },
        ],
        verdict: 'Confirmed illicit consent grant: an unverified multi-tenant app received Mail.ReadWrite and Files.ReadWrite.All from a finance user, enumerated mail and two document libraries, and exfiltrated content on day 6 (corroborated by DLP). No directory persistence was created. Containment completed in the correct order; notification scope derived from observed enumeration, not from the scope list alone.',
      },
      mistakes: [
        'Judging the app by its display name or logo. Verified-publisher status and the service principal object id are the only identity that matters.',
        'Removing the consent and calling it contained. Tokens already issued keep working — token revocation is part of containment, not optional.',
        'Scope-reading after the fact only. New credentials on *existing* trusted app registrations are quieter persistence than new apps.',
      ],
      practice: {
        guided: 'Rank these three grants for immediate revocation and justify each in one line: (a) delegated Mail.Read by a verified HR vendor used daily by HR, (b) delegated Mail.ReadWrite + Files.ReadWrite.All by an unverified app consented last night, (c) app-only Directory.Read.All granted to a first-party Microsoft service principal created during a documented deployment.',
        challenge: 'Design the two detections you would ship tomorrow: one for illicit consent grants, one for new credentials on high-privilege app registrations. For each, name the audit event, the fields, the threshold logic and the one false positive you must exclude.',
      },
      takeaway: 'OAuth turns "a user clicked a link" into tenant-scale access without a password, an exploit or a sign-in anomaly. Read consents as privilege grants, treat app credentials as persistence, and never mistake MFA for protection here — in the consent flow MFA is simply not involved. Contain in order: principal, grant, tokens, credentials.',
      killChain: ['Delivery', 'Installation', 'Command and Control'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-04', title: 'MFA fatigue, AiTM and stolen sessions', mins: 11,
      objectives: [
        'Explain why MFA fatigue works and how number matching and push-rate limits change the attacker\'s economics.',
        'Describe the AiTM session-relay pattern and why it defeats password+MFA without breaking any crypto.',
        'Detect session hijack and token replay from sign-in telemetry: ASN discontinuity, unlikely travel and client mismatch.',
        'Differentiate infostealer cookie theft from live AiTM relay in the evidence each leaves behind.',
        'Choose proportionate identity containment: session revocation, token invalidation and credential reset ordering.',
      ],
      sections: [
        { h: 'MFA fatigue: the economics of annoyance', md: `With a valid password (sprayed, phished or leaked), the attacker spams push approvals until a tired user taps **Approve**. Telemetry: valid-password sign-ins (no 50126), repeated MFA challenges, **500121 denials** in a burst, then a success — often at hours the user never works. Number matching and push throttling raise the cost: the user must read a number, and the platform rate-limits the spam. The control that actually ends the game is **phishing-resistant MFA** (FIDO2/Windows Hello) — the honest message to stakeholders is that push MFA is a speed bump, not a wall.` },
        { h: 'AiTM: relaying the session, not breaking it', md: `Adversary-in-the-middle phishing (Evilginx-class) sits between the user and the real login page: credentials and MFA are entered by the real human into the **real** page, and the proxy steals the **session cookie** the login mints. Nothing failed — no bad password event, no MFA denial — yet the attacker holds an authenticated session. The sign-in record itself looks perfect; the tells move elsewhere: the *relay's* infrastructure appears as the first-hop ASN, and the stolen session's **continuation** happens from a different ASN than the sign-in. Authentication telemetry proves who logged in; session telemetry proves who kept using it.` },
        { h: 'Session hijack and token replay tells', md: `A stolen cookie or replayed token shows up as **discontinuity**: same session, new ASN/geo within an impossible travel window; interactive-looking activity from an ASN the identity never uses; client application mismatch (the same refresh token presented by a strange client); or risk detections (unfamiliar sign-in, anonymous IP, malware-linked IP) clustering on one identity inside hours. Infostealer theft adds a lag — cookies sold on markets resurface days or weeks later, so the replay sign-in may be far from the original infection. Correlate the victim endpoint's EDR history when you have it; the infostealer usually left process evidence the endpoint team can still find.` },
        { h: 'Containment ordering for identity incidents', md: `The order that works: **1)** revoke the compromised sessions and refresh tokens — kill the stolen access; **2)** reset credentials if the password is suspected (AiTM: yes; cookie-only theft: password may be fine but reset is cheap insurance); **3)** remove attacker-added MFA methods and OAuth grants — the persistence from earlier lessons; **4)** re-enroll the user and review CA/session policies (token protection, sign-in session controls, shortening session lifetimes for risky apps). Doing (2) without (1) is the classic mistake — the password change invalidates nothing for a cookie thief.` },
        { h: 'Detection and hardening stack', md: `Layered controls that change the economics: **number matching + push throttling** (fatigue dies), **token protection / session binding** (cookie replay from another device fails), **CA with device filters** (only compliant, registered devices get long sessions), **phishing-resistant MFA for privileged roles** (AiTM has nothing to relay), and **risk-based session revocation** (password change or risk event auto-revokes refresh tokens). The SOC's part is detection: session-continuity analytics on ASN/geo/client and fast revocation runbooks — minutes matter because token lifetime is minutes-to-hours.` },
      ],
      tips: [
        'A successful sign-in with zero failures is not evidence of legitimacy — AiTM produces clean sign-ins by design. Read the session continuation.',
        'Revoke sessions before resetting passwords: a password reset alone does not invalidate a stolen cookie or an active token.',
      ],
      worked: {
        scenario: 'An R&D director reports she approved "a weird login page that asked for an app code" three days ago. No sign-in failures exist on her account. Since then: nothing obviously wrong — but this morning the finance team says she requested a vendor bank-detail change over email at 05:30, and she says she did not.',
        steps: [
          { action: 'Assume AiTM and pull the full identity timeline, not just sign-ins', detail: 'The interactive sign-in three days ago is clean — correct password, TOTP satisfied, but the source ASN is a datacenter the identity has never used and the client is an unfamiliar browser profile. Her historical pattern is residential ISP + compliant laptop. The relay-as-first-hop is tell number one.' },
          { action: 'Read session continuation for discontinuity', detail: 'Non-interactive sign-ins show the session renewing daily. This morning at 05:26 the session presents from a different hosting ASN than the original sign-in — same session family, new infrastructure. That ASN discontinuity with a 72-hour gap is token re-use from a second attacker host, the classic relay-plus-respawn pattern.' },
          { action: 'Corroborate with what the session did', detail: 'Audit log: 05:27 mailbox rules created (fin-requests to an RSS folder), 05:29 search of "bank details", 05:31 the email to finance from her own identity. The BEC playbook from the previous lesson is executing on a stolen session — the identity evidence and the business impact now corroborate each other.' },
          { action: 'Contain in the identity-safe order', detail: 'Revoke all sessions and refresh tokens first (the cookie is the asset), reset the password second, strip the attacker mailbox rules third, verify no OAuth grants or MFA changes were added, then re-enroll with number matching and enroll her into phishing-resistant MFA given her role.' },
          { action: 'Feed the detection and the awareness pipeline', detail: 'You ship a session-continuity detection (same session, ASN change with geo-impossibility) with the case as its false-positive calibration set, and hand the lure domain to brand protection. The phishing email itself was perfect — the human was not the failure; the session model was.' },
        ],
        verdict: 'Confirmed AiTM session theft: clean credential+MFA sign-in through relay infrastructure, three days of silent session use, token re-presentation from new infrastructure at 05:26, and immediate BEC actions (rules, search, fraudulent payment request) from the victim\'s identity. Human authentication succeeded for a real human — the session cookie was the exfiltrated asset. Containment followed the revoke-tokens-first order.',
      },
      mistakes: [
        'Closing AiTM cases because "MFA passed and there are no failures". The design goal of AiTM is a spotless authentication record.',
        'Resetting the password and stopping there. The stolen cookie survives password changes until its lifetime ends or tokens are revoked.',
        'Hunting the phishing email instead of the session. The mail was deleted hours ago; the identity-plane evidence is still on the record.',
      ],
      practice: {
        guided: 'Build the two-column table: infostealer cookie theft vs AiTM relay — for each, the typical time lag, the first-hop ASN pattern, endpoint telemetry availability, and the containment order. Use the worked case and the section text as your source.',
        challenge: 'Write the SOC runbook card "Suspected session compromise — first 15 minutes": five ordered actions with the exact identity-plane commands your team uses, and the one verification step that proves containment worked.',
      },
      takeaway: 'Password+MFA authenticates a session once; after that, the session is the asset and sessions are stolen by the bucket. Detect on session continuity — ASN, geography, client — not on authentication failure, contain by revoking tokens before touching credentials, and push the estate toward phishing-resistant factors for the roles worth stealing.',
      killChain: ['Delivery', 'Exploitation', 'Actions on Objectives'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-05', title: 'M365 unified audit log and BEC investigations', mins: 12,
      objectives: [
        'Navigate the M365 unified audit log structure and name the operations that decide a mailbox-compromise case.',
        'Use MailItemsAccessed to scope what an attacker read, and explain why MessageBind was retired for that purpose.',
        'Identify the BEC persistence set: inbox rules, forwarding, delegate grants and their benign lookalikes.',
        'Run the BEC playbook: scope, contain, recover and notify, with evidence for each step.',
        'Explain ClientIP unreliability in UAL records and compensate with correlation, not assumption.',
      ],
      sections: [
        { h: 'The UAL as your forensic record', md: `The unified audit log merges Exchange, SharePoint, OneDrive, Entra and more into operation events: **Workload, Operation, UserId, ClientIP, timestamps and a JSON of parameters**. It is the closest thing a SaaS estate has to process telemetry — but the ClientIP field is notoriously unreliable (it may hold a datacenter IP of the service itself, or nothing) so attribution leans on **session correlation with Entra sign-ins**, not on UAL IPs alone. Search it with intent: by user, by operation, by time window — the volume makes fishing pointless.` },
        { h: 'MailItemsAccessed: the scoping workhorse', md: `When a mailbox is compromised, \`MailItemsAccessed\` records message access by **any protocol** with a ClientInfoString (REST, IMAP, ActiveSync, MAPI) and — crucially — batches the accessed **InternetMessageIds**. That is how you scope "what did they read" precisely: pull the IDs, match against message inventory, and produce the exact list for legal and notification. The older \`MessageBind\` event fired on preview render only and told you almost nothing — it was retired for audit-throttling reasons. \`MailboxLogin\`, \`UserLoggedIn\` (from the Entra side) and \`New-TransportRule\` complete the basic read: who got in, what they read, what they changed about mail flow.` },
        { h: 'The BEC persistence set', md: `Four moves, in order of how often they decide cases: **inbox rules** (\`New-InboxRule\`, \`UpdateInboxRules\`) that move or delete security/finance mail — rules moving to \`RSS Feeds\`, \`Conversation History\` or "..." folders with \`MarkAsRead\` are the textbook hiding pattern; **forwarding** (\`Set-Mailbox -ForwardingSmtpAddress\`, \`New-TransportRule\`) that ships copies out of tenant; **delegates and folder permissions** (\`Add-MailboxPermission\`, \`AddFolderPermissions\`) that let another identity read silently; and **MFA/OAuth changes** from earlier lessons. Each has a benign lookalike: exec assistants get delegates, ticketing systems create rules, junk moves are normal. The discriminator is *owner intent* — interview the user about the rule, the delegate, the forward.` },
        { h: 'The BEC playbook', md: `**Scope**: identity timeline (sign-ins, sessions), UAL operations for the victim, MailItemsAccessed reading list. **Contain**: revoke sessions/tokens, reset password, strip rules/forwards/delegates, check for OAuth persistence — in the revoke-first order from cloud-04. **Recover**: recall what is recallable — contact banks for the fraudulent payment, internal alert to finance with the exact request characteristics, quarantine the conversation thread. **Notify/learn**: data-owner notification if mail was read at scale, detection tickets for the four persistence moves, and the awareness feedback with the real lure. Speed matters disproportionately: rules and forwards do their damage on the next mail arrival.` },
        { h: 'Reading the case like an investigator', md: `The BEC evidence chain usually reads: AiTM or sprayed session (cloud-04) → quiet days of reading (MailItemsAccessed spread over time) → persistence (rules/forward) → the strike (a payment-request email sent from the real identity, often removing thread history and adding urgency) → follow-up from a lookalike domain once the thread is burned. Each stage has a UAL artifact. When a stakeholder asks "how do we know they read the CFO thread?", the answer is the InternetMessageId list — say that plainly, because vague scoping is what turns BEC incidents into weeks of dispute.` },
      ],
      tips: [
        'Scope mailbox compromise with MailItemsAccessed InternetMessageIds — it is the difference between "some mail" and 214 named messages.',
        'Interview the user about every suspicious rule and delegate: owner intent is the fastest discriminator between admin tooling and attacker persistence.',
      ],
      worked: {
        scenario: 'Monday 09:10 — AP clerk reports an email "from the CFO" requesting an urgent €48,000 vendor transfer; the CFO is on a flight and confirms nothing was sent. The clerk says the thread "looked normal" and past messages in it referenced the vendor correctly.',
        steps: [
          { action: 'Determine whether the CFO identity was compromised or spoofed', detail: 'Entra sign-ins for the CFO account show a clean interactive sign-in Saturday 22:40 from an unfamiliar hosting ASN with TOTP satisfied, then daily non-interactive renewals — the session-theft pattern. The message came from the real mailbox: this is account compromise plus thread-riding, not display-name spoofing.' },
          { action: 'Scope the read with MailItemsAccessed', detail: 'From the Saturday sign-in forward, MailItemsAccessed shows systematic access: vendor payment threads, an AP process doc, and 61 named messages via InternetMessageId inventory. The read pattern is selective — finance threads first — which is reconnaissance for the strike email.' },
          { action: 'Find the persistence and the strike mechanics', detail: 'UAL shows UpdateInboxRules at 22:52 Saturday: a rule moving messages containing "payment" or "wire" to RSS Feeds and marking them read — the textbook hiding rule. The strike email itself was sent 09:02 Monday from the CFO mailbox, with prior thread content quoted correctly because the attacker had read it.' },
          { action: 'Contain and attempt recovery in parallel', detail: 'Sessions and refresh tokens revoked, password reset, the hiding rule deleted, no delegates/forwards/OAuth grants found. Simultaneously: finance freezes the transfer (it had not executed), banks notified, and the vendor\'s real domain flagged for the lookalike follow-up the pattern predicts.' },
          { action: 'Notify with the scope list and close the loop', detail: 'Legal receives the 61-message reading list; the CFO\'s mailbox owner-intent interview documents the rule as attacker-created. Detections raised for rule-to-hidden-folder creation and out-of-hours interactive sign-ins for executive roles; the awareness note uses the real lure instead of a generic poster.' },
        ],
        verdict: 'Confirmed BEC via stolen CFO session: AiTM-pattern sign-in Saturday 22:40, selective finance-thread reading (61 messages enumerated by InternetMessageId), a payment-hiding inbox rule at 22:52, and the €48,000 strike email sent from the real identity Monday 09:02. Transfer stopped pre-execution; persistence fully removed; notification scope backed by the message inventory.',
      },
      mistakes: [
        'Trusting UAL ClientIP for attribution. Correlate sessions with Entra sign-in records — the UAL IP may be the service\'s own infrastructure.',
        'Scoping by "the threads we know about". MailItemsAccessed exists precisely because memory and inbox reviews miss the quiet reads.',
        'Deleting the rule and declaring victory. Session revocation must precede or accompany cleanup, or the active session re-creates the rule.',
      ],
      practice: {
        guided: 'Write the four SIEM/UAL queries of the BEC playbook for the worked case: identity timeline, MailItemsAccessed scope, persistence hunt (rules/forward/delegate/OAuth), and strike-email tracing. For each, name Workload, Operation and the field you filter or group on.',
        challenge: 'Your tenant has 4,000 mailboxes and you can ship two BEC detections tomorrow. Choose the two operations with the highest signal-to-noise, define the threshold logic and the benign lookalike each must exclude, and justify why you left the other two for later.',
      },
      takeaway: 'BEC is an identity incident wearing a finance costume: the compromise is invisible until the strike email, and every stage leaves a UAL artifact. Master MailItemsAccessed scoping, know the four persistence moves and their lookalikes, and run containment in the revoke-first order — the transfer you stop is usually the one the rules did not hide in time.',
      killChain: ['Exploitation', 'Installation', 'Actions on Objectives'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-06', title: 'AWS: CloudTrail as a forensic record', mins: 12,
      objectives: [
        'Read a CloudTrail event structurally: eventName, eventSource, userIdentity types and sourceIPAddress semantics.',
        'Reconstruct an AWS intrusion from control-plane events: credential access, privilege escalation, persistence and exfiltration.',
        'Explain the difference between management events and data events, and why GetObject visibility is a coverage decision.',
        'Correlate GuardDuty findings with raw CloudTrail evidence instead of acting on finding titles alone.',
        'Recognize the anti-forensics set — StopLogging, DeleteTrail, credential rotation — and what it preserves.',
      ],
      sections: [
        { h: 'Every API call is a record', md: `CloudTrail records the AWS control plane: each event carries **eventName** (\`CreateAccessKey\`, \`AttachUserPolicy\`, \`PutBucketPolicy\`...), **eventSource** (iam.amazonaws.com, s3.amazonaws.com...), **userIdentity** — the crucial field, typed as \`IAMUser\`, \`AssumedRole\` (with the session name!), \`FederatedUser\` or \`Root\` — plus **sourceIPAddress** and error codes. AssumedRole sessions read as \`arn:aws:sts::…:assumed-role/RoleName/SessionName\` — the session name is usually the human or workload, which is why role naming discipline is a security control. Like the UAL, sourceIPAddress can be AWS-owned service IPs; treat it as context, and corroborate with VPC flow or provider risk signals.` },
        { h: 'The intrusion pattern in API calls', md: `The AWS kill chain in eventNames: **credential access** — \`CreateAccessKey\` on *another* user, \`CreateLoginProfile\` (console password on an API-only user), \`GetSecretValue\`; **escalation** — \`AttachUserPolicy\`/\`PutUserPolicy\` granting AdministratorAccess, \`AssumeRole\` into privileged roles; **persistence** — new keys, new IAM users, backdoored roles (\`UpdateAssumeRolePolicy\`); **impact/exfil** — \`GetObject\` bursts from unusual principals or regions, \`PutBucketPolicy\` making buckets public, \`SnapshotShare\`. Management events log all of this by default; **data events** (S3 GetObject/PutObject, Lambda invoke) are opt-in and volume-priced — the GetObject question is a coverage decision, made before the incident.` },
        { h: 'GuardDuty findings vs raw evidence', md: `GuardDuty (and similar) packages anomalies into findings — \`UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration\` (EC2 credentials used from outside EC2 address space — a near-certain tell), \`CredentialAccess:IAMUser/AnomalousBehavior\`, \`Exfiltration:S3/...\`. Treat findings as **leads with a confidence label**: open the underlying CloudTrail events, name the principal, the API sequence and the source, and write your own verdict. Findings age poorly when the anomaly model shifts; the API call record does not. The analyst skill is the same translation as alert triage everywhere: finding → evidence → disposition.` },
        { h: 'Anti-forensics and what survives', md: `The intruder's cleanup set: \`StopLogging\`/\`DeleteTrail\`/\`UpdateTrail\` (trail tampering — its own alarm-worthy event, and the absence it creates is itself evidence), credential rotation to burn the compromise after use, \`DeleteAccessKey\` on the key they created, and security-group or logging changes to blind you. What survives: the *attempt* to stop logging is a management event logged up to the moment of the call; CloudTrail is region-scoped so multi-region trails and **organization trails** matter; and S3 object versions and access logs often outlive the attacker's cleanup. Detect on the tampering set explicitly — it is short, stable and unambiguous.` },
        { h: 'Scoping an AWS case', md: `The scoping questions, in order: **which principal?** (userIdentity ARN + session name), **from where?** (sourceIPAddress pattern + ASN), **what did they touch?** (the eventName sequence grouped by service), **what could they reach?** (the effective policy at that time — IAM is point-in-time), **what left?** (GetObject/exports if data events exist; else the honest gap statement). Produce a principal-timeline like you would a process tree: every event with timestamp, source and outcome. The output an auditor can follow is the same artifact either way.` },
      ],
      tips: [
        'Treat CreateAccessKey on a user other than the caller, and CreateLoginProfile on an API-only user, as near-certain compromise signals.',
        'Alert on the logging-tampering set (StopLogging, DeleteTrail, UpdateTrail) fleet-wide — it is small, stable and always worth paging on.',
      ],
      worked: {
        scenario: 'GuardDuty raises `UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration` for credentials of the role running the payments ETL worker: API calls from a commercial VPN ASN 800 km from any deployment region. You have organization CloudTrail management events, S3 server-access logs on the reporting bucket, but no S3 data events.',
        steps: [
          { action: 'Establish the principal timeline from CloudTrail', detail: 'The assumed-role session payments-etl-role/etl-runner-7f3 shows, over 40 minutes from the VPN ASN: `ListBuckets`, `GetBucketPolicy` on three finance buckets, `GetObject`-shaped activity visible only in the bucket\'s server-access log, and `CreateAccessKey` for user deploy-ci — the persistence move. Session start correlates with a CI secret leaked in a public repo two days prior (the pivot the endpoint/cloud team confirms).' },
          { action: 'Scope what was reachable and what left', detail: 'Effective-policy review: the ETL role could read two of the three buckets it enumerated. S3 server-access logs show a 1.2 GB GetObject burst against one bucket from the same ASN — object-level detail without data events, recovered from the bucket-level log you did have. The third bucket was probed but access-denied, which bounds the exposure list.' },
          { action: 'Confirm the escalation attempt and containment window', detail: 'The `AttachUserPolicy` on deploy-ci attempted AdministratorAccess but failed with AccessDenied — the org SCP blocks it. The attacker settled for the access key. Containment: disable the leaked CI credential, delete the attacker key, rotate the ETL role\'s trust, revoke active sessions. Ordering note: key deletion before role rotation, or the key survives the rotation.' },
          { action: 'Check the anti-forensics set and the wider estate', detail: 'No StopLogging/DeleteTrail in the window. But the 90-day sweep for the leaked secret\'s fingerprint shows three earlier short sessions from a different hosting ASN — the compromise is older than the finding, and the earlier sessions also touched the payments bucket, so the disclosure window extends back 41 days.' },
          { action: 'Write the verdict with the coverage caveat', detail: 'The report states confirmed exfiltration volume from server-access logs, the access-denied probes as attempted-but-blocked, and — honestly — that data-event absence means read granularity comes from bucket logs only. The detection follow-ups: alert on cross-region/cross-ASN assumed-role usage, and the data-events decision escalated as an architectural risk.' },
        ],
        verdict: 'Confirmed intrusion via leaked CI secret: exfiltrated EC2 credentials used from a VPN ASN, 1.2 GB read from one finance bucket with two others probed (one denied), persistence via a new access key on deploy-ci, and an AdministratorAccess escalation attempt blocked by SCP. The compromise window is 41 days based on secret-fingerprint sweep. Trail tampering: none. Coverage caveat: S3 data events were not enabled, so object-level reads rely on bucket server-access logs.',
      },
      mistakes: [
        'Acting on the GuardDuty title without opening the events. Findings are packaging; the API sequence is the evidence.',
        'Assuming GetObject visibility. Data events are opt-in — if you did not enable them, say what your logs can and cannot prove.',
        'Forgetting the session name. AssumedRole sessions without a meaningful session name destroy the principal attribution you will want later.',
      ],
      practice: {
        guided: 'For the worked case, write the principal timeline as five lines: timestamp, userIdentity, eventName, source ASN, outcome. Then mark each line with the kill-chain stage it proves. That artifact is the shape every AWS case ships in.',
        challenge: 'Design the "AWS night-watch" detection set for your team from scratch: choose four eventNames (or pairs) that would catch the worked case earliest, define thresholds and exclusions, and name the one detection the current telemetry cannot support.',
      },
      takeaway: 'CloudTrail turns the AWS control plane into a process tree you can read: principal, action, source, outcome. Learn the intrusion eventNames as vocabulary, treat GuardDuty findings as leads, watch the logging-tampering set explicitly, and make the data-events coverage decision before an incident makes it for you. The principal timeline is the deliverable — build it the same way every time.',
      killChain: ['Exploitation', 'Installation', 'Actions on Objectives'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-07', title: 'Cloud storage and data exposure: buckets, blobs and shadow IT', mins: 10,
      objectives: [
        'Distinguish misconfigured exposure (readable) from confirmed exfiltration (read), and name the log that proves each.',
        'Investigate a public-storage alert by separating scanner noise, crawler activity and targeted access.',
        'Explain the shared telemetry of S3 server-access logs versus CloudTrail data events and pick the right source per question.',
        'Assess shadow-IT and SaaS sprawl as data-exposure risk, with discovery telemetry instead of assumptions.',
        'Recommend exposure fixes that survive review: Block Public Access, SCPs, and the access-review cadence.',
      ],
      sections: [
        { h: 'Exposure is not exfiltration', md: `A public bucket is a **condition**; exfiltration is an **event**. The alert "bucket is publicly readable" proves misconfiguration, not loss — the loss question is answered by access logs: who read, how much, from where, when. The analyst discipline: fix the condition immediately (block public access), then answer the event question from logs — and if the logs do not exist (server-access logs or data events never enabled), say so as an evidence gap, because "unknown whether accessed" is a different notification conversation than "accessed by these principals at these times".` },
        { h: 'Reading the access story', md: `S3 server-access logs (or data events) tell three very different stories. **Scanner/crawler**: massive anonymous GET sweeps, common crawler user-agents, hitting many buckets indiscriminately — noise with legal weight only if the data was sensitive. **Targeted access**: a small set of keys, fetched completely, often after a LIST, sometimes with a non-browser client string — the story that matters. **Internal abuse**: reads by legitimate principals outside their role pattern. Group by key prefix, principal and user-agent; the shape separates the stories faster than any single field.` },
        { h: 'The telemetry pair and its gaps', md: `**Server-access logs** are bucket-scoped, free-ish, delivered asynchronously, and cover anonymous access — the workhorse for exposure cases. **CloudTrail data events** give identity-rich, principal-attributed records across services but are opt-in and priced by volume — and they typically **exclude anonymous requests**. The gap that bites: anonymous bulk reads of a public bucket appear in access logs but not data events. Choose per question: "who read this object?" (data events if enabled), "what was read from this bucket?" (access logs), "was anything read at all after exposure?" (access logs first, always).` },
        { h: 'Shadow IT as slow-motion exposure', md: `The SaaS sprawl problem: marketing spins up a file-sharing tenant, engineering a paste site, finance a reporting SaaS — each a new data plane with no SOC telemetry. Discovery levers: **CASB/discovery tooling**, **OAuth grants** (the consent inventory from cloud-03 doubles as a SaaS inventory), **mail-flow hints** (sign-up emails), and **DLP hits** on egress. Prioritize discovered services by data sensitivity and authentication strength (SSO-enforced vs local passwords), then either onboard them into SSO + audit or retire them. The exposure question is identical to buckets: what data lives there, who can reach it, and what logs exist if it leaves.` },
        { h: 'Fixes that survive review', md: `Account-level **Block Public Access** (not per-bucket toggles that drift back), **SCP/Org policy** denying public-bucket policies outside allowlisted exceptions, **access reviews** on buckets with sensitive tags quarterly, and **pre-provisioning guardrails** — a landing-zone pattern where insecure defaults are impossible rather than remediated. The remediation ticket is not done when the bucket is closed: it is done when the access log analysis answers the loss question and the detection exists for the next misconfiguration.` },
      ],
      tips: [
        'On a public-storage alert, block the exposure first, then run the access-log story — remediation and investigation run in parallel, not sequence.',
        'Anonymous bulk reads show in server-access logs but not CloudTrail data events — know which log answers your question before you conclude "no access".',
      ],
      worked: {
        scenario: 'An external researcher emails security: the bucket `corp-analytics-exports` allows public LIST and GET, "and I could see financial CSVs". The bucket was made public by a data-pipeline change 6 days ago. Server-access logs exist; data events do not.',
        steps: [
          { action: 'Remediate the condition while preserving evidence', detail: 'Block Public Access at account level for the bucket\'s account, snapshot the bucket policy and the pipeline change (who, when, from what IP) as the how-it-happened record. Copy server-access logs for the exposure window to an evidence bucket before any log-lifecycle policy touches them.' },
          { action: 'Characterize the access population', detail: 'Grouping access logs by user-agent and principal: 97% is a single researcher — polite, low-rate GETs of three CSVs, consistent with the email. The remaining 3% splits into two known crawlers hitting every corporate bucket, and one 4-hour window with 214 sequential key downloads from a datacenter ASN using a non-browser client — a targeted bulk read inside the exposure window.' },
          { action: 'Scope the targeted read precisely', detail: 'The 214 keys are enumerated and classified: 189 marketing aggregates, 25 finance summaries, of which 8 contain vendor payment terms. The access pattern — complete sequential fetch with LIST first — is exfiltration-shaped, not crawler-shaped. The researcher\'s disclosure becomes the tip that exposed an unrelated second reader.' },
          { action: 'Trace the second reader and notify accordingly', detail: 'The datacenter ASN has no prior corporate relationship; the fetch client string matches a bulk-download utility. Notification lists are built per dataset sensitivity: the 8 payment-terms files drive vendor-legal conversations; marketing aggregates are documented as exposed-but-low-impact. The gap statement is explicit: no data events, so attribution beyond IP/client is not possible.' },
          { action: 'Prevent the pattern', detail: 'Root cause: the pipeline\'s IaC template gained a public-read clause in a "quick fix". Landing-zone policy now denies public bucket policies outside exceptions, and a detection on PutBucketPolicy/PutBucketAcl granting public reads ships with the case. The researcher receives the standard responsible-disclosure thanks — and their access pattern is kept distinct in the record from the exfiltration.' },
        ],
        verdict: 'Confirmed misconfiguration with confirmed targeted exfiltration: bucket public for 6 days, one polite external reporter, two known crawlers, and a 4-hour bulk read of 214 objects including 8 sensitive vendor-payment files from an unattributed datacenter ASN. Evidence: bucket access logs (data events absent — stated as a coverage gap). Remediation: account-level block, IaC root-cause fix, and a public-grant detection shipped.',
      },
      mistakes: [
        'Conflating the reporter with the exfiltrator. The polite researcher and the 4-hour bulk read are different access stories — keep them separate in the record.',
        'Reporting "no exfiltration" from data-event absence. Anonymous reads never appear there; the claim requires server-access-log analysis.',
        'Fixing the bucket and closing the ticket. The loss question, the root cause and the detection are part of the same remediation.',
      ],
      practice: {
        guided: 'For the worked case, build the access-story table: population, request pattern, user-agent class, verdict. Then write the one-sentence evidence-gap statement for the data-events absence, phrased for the notification decision-makers.',
        challenge: 'Your org discovers 31 unsanctioned SaaS tenants via OAuth-grant inventory and mail-flow hints. Design the triage rubric: the four attributes you score each tenant on, the two outcomes (onboard/retire), and the evidence you would demand before declaring any of them "low risk".',
      },
      takeaway: 'Exposure cases are decided by access logs, not by policy state: block first, then tell the access story with populations and patterns. Know which log answers "who" versus "what was read", keep the reporter separate from the exfiltrator, and make insecure defaults impossible in the landing zone so the next case is a detection instead of a disclosure email.',
      killChain: ['Actions on Objectives'],
    },

    // ----------------------------------------------------------
    {
      id: 'cloud-08', title: 'Hybrid identity attack paths: AD to Entra ID and back', mins: 12,
      objectives: [
        'Explain the hybrid control points — sync accounts, PHS, federation and seamless SSO — as attack surfaces.',
        'Recognize Golden SAML forgery from its identity-plane signature: MFA-satisfied assertions from unusual infrastructure.',
        'Trace the on-prem-to-cloud pivot: DCsync to PHS abuse, sync-account compromise and token-signing cert theft.',
        'Detect federation and sync configuration changes as the high-value audit events they are.',
        'Prioritize hybrid hardening: tiering the sync infrastructure and treating the token-signing certificate as a crown jewel.',
      ],
      sections: [
        { h: 'The bridges between the forests', md: `Hybrid estates have two directories and a set of controlled bridges: **password hash sync (PHS)** — a hash replica flowing AD→Entra through the **sync account**; **federation (ADFS/Okta)** — the cloud *trusts* assertions your on-prem IdP signs; **seamless SSO / Kerberos cloud trust** — domain-joined machines authenticate silently. Each bridge is a privilege boundary: whoever controls the bridge controls both forests. The sync account is effectively a directory admin in both worlds; the **ADFS token-signing certificate** can mint identities in the cloud without ever touching a password.` },
        { h: 'Golden SAML: the forged passport', md: `Whoever exports the ADFS **token-signing private key** can forge SAML assertions for any user — including attributes that satisfy MFA claims — and Entra accepts them because the signature is valid. Identity-plane signature of a Golden SAML incident: interactive sign-ins where **MFA appears satisfied** (the forged assertion carries the claim), from infrastructure the identity never uses, with no password event and often at scale (many users, one source). Endpoint/ADFS telemetry completes it: private-key export events on the federation servers, certutil or DPAPI-flavored process trees, and unusual access to the ADFS configuration database. This is the cloud's Golden Ticket — same detection philosophy as the on-prem one.` },
        { h: 'The sync account and PHS abuse', md: `Compromise the **AD Connect sync account** and you can: change cloud passwords of synced users (PHS flows the new hashes at the next sync), enable/disable sync features, or — in the on-prem direction — DCsync the domain, harvest the hashes that PHS will happily push, and walk into the cloud with any identity. Audit events that matter: configuration changes to the sync agent, credential changes on the sync account, sync-scope or feature toggles, and any interactive sign-in *by* the sync account (it should never log in interactively anywhere). The sync account is a tier-0 asset and belongs in tier-0 controls: no interactive logons, credential guardrails, dedicated monitoring.` },
        { h: 'Federation trust changes as audit events', md: `The short, unambiguous audit list: **new federated domains** added to the tenant, **federation configuration changes** (\`Update-MgDomainFederationConfiguration\` / Microsoft Graph federation API — flipping a domain from managed to federated points its authentication at *the attacker's* IdP; legacy \`Set-MsolDomain\` is retired), **new trusted certificate authorities**, and changes to seamless-SSO settings. Each of these is a "trust boundary moved" event — low volume, high value, benign explanations rare and documented. These belong in the same alarm tier as StopLogging in AWS: short list, always worth the page.` },
        { h: 'Hardening the bridge', md: `The control set that survives review: **tier-0 treatment of sync and federation infrastructure** (dedicated admin workstations, no interactive user logons, restricted local admin rights), **PHS with smart lockout** rather than federation-only where architecture allows (PHS enables leak-credential detection and identity protection signals), **phishing-resistant MFA for anyone administering the bridges**, **CA policies requiring compliant/registered devices** for privileged cloud roles (a forged assertion from an unregistered device fails the session policy), and **export + alert on the federation/sync audit set**. The strategy is boring on purpose: the bridge is the shortest path between forests, so the bridge gets the guards.` },
      ],
      tips: [
        'Interactive sign-ins by the sync account should not exist — page on them; the account\'s job is background synchronization.',
        'New federated domains and federation-setting changes are trust-boundary moves: treat their audit events like trail tampering in AWS.',
      ],
      worked: {
        scenario: 'Entra ID risk analytics flags 14 executive mailboxes with "sign-ins where MFA was satisfied by the provider" from a single hosting ASN over 3 hours, 02:00–05:00. No password failures. All 14 users are sync-enabled from on-prem AD. ADFS serves the estate for federation — an architecture detail that just became the prime suspect.',
        steps: [
          { action: 'Test the Golden SAML hypothesis against the sign-in shape', detail: 'The pattern fits: MFA satisfied by the *provider* (a forged assertion carrying the MFA claim), no credential events, one source for many users, out of hours. Password spray would show 50126s; AiTM would show per-user relay infrastructure and clean single-user sessions. The 14-identities-one-source shape says the *trust itself* is being used.' },
          { action: 'Pivot to the federation servers for the forgery evidence', detail: 'ADFS operational logs show administrative access to the token-signing certificate store at 01:47 from a jump host used by contractors, and a certificate-export process on the primary ADFS node. The on-prem process tree — winlogon→powershell→certutil export — is the forgery kit in progress. The cloud story and the on-prem story now corroborate.' },
          { action: 'Scope the forgery window and the touched identities', detail: 'Sign-in records for the hosting ASN reach back 9 days: 31 identities, not 14 — the risk engine surfaced executives first. The assertion timestamps, session durations and mailbox audit for the 31 give legal the reading/exfil scope; the 9-day window starts the night after the contractor jump host\'s EDR shows a credential-dump alert that was auto-closed as duplicate.' },
          { action: 'Contain both forests, trust first', detail: 'Roll the token-signing certificate (invalidates forged assertions immediately), revoke cloud sessions tenant-wide for the 31 identities, reset credentials for them as defense-in-depth, isolate the ADFS nodes and the jump host, and lock the certificate store with tightened ACLs. Trust revocation precedes user-level cleanup — a valid-signature forgery survives password resets.' },
          { action: 'Convert the case into architecture pressure', detail: 'The report lands with a recommendation backed by evidence: migrate federation to PHS with smart lockout (restoring leak-credential and risk signals the forgery bypassed), enforce phishing-resistant MFA and device compliance for the bridge admins, and ship the two detections — MFA-satisfied-by-provider clusters, and certificate-store access on federation servers.' },
        ],
        verdict: 'Confirmed Golden SAML: the ADFS token-signing certificate was exported from a compromised contractor jump host, and valid-signature assertions granted MFA-satisfied cloud sessions to 31 identities over 9 days from one hosting ASN. Evidence: identity-plane cluster shape, on-prem export process tree, and the correlated credential-dump alert closed as duplicate. Containment: certificate rollover first, then sessions, credentials and host isolation. Residual: full assertion-level inventory of the 9-day window.',
      },
      mistakes: [
        'Reading MFA-satisfied as human-verified in federation estates. A forged assertion carries whichever claims the forger wrote — including MFA.',
        'Containing only the cloud side. Rolling certificates and isolating the ADFS infrastructure is the containment; password resets alone change nothing for valid-signature forgeries.',
        'Ignoring the closed-on-prem alert. Hybrid intrusions leave early traces on the endpoint that reached for the certificate — the correlation is the case.',
      ],
      practice: {
        guided: 'Draw your estate\'s (or a reference estate\'s) hybrid bridges: sync account, federation, seamless SSO. Mark each with its two highest-value audit events and its tier-0 control. One page — this drawing is the hunting map for the whole lesson.',
        challenge: 'Write the two-sentence risk argument that convinces an architecture board to move from ADFS federation to PHS + smart lockout for this estate, using the worked case\'s evidence and naming exactly which detection capability returns and which attack path it closes.',
      },
      takeaway: 'Hybrid estates fail at the bridges: the sync account, the token-signing certificate and the federation trust are the paths that turn an on-prem foothold into cloud admin and back. Watch the short list of trust-boundary events, treat bridge infrastructure as tier-0, and remember the Golden SAML signature — valid signatures, satisfied MFA, unusual infrastructure, many identities, one source.',
      killChain: ['Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives'],
    },
  ], CLOUDX_EXPANSION),
}
