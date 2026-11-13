// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · CLOUD-401
// (Cloud & Identity Security Operations)
//
// Researched against primary 2025-2026 cloud/identity reporting:
// Microsoft's Storm-2372 device-code phishing writeup (Feb 13
// 2025) and the April 6 2026 AI-enabled device-code campaign
// note (EvilTokens PhaaS, errorCode 50199), Proofpoint's
// December 18 2025 device-code ATO-at-scale reporting
// (TA2723, UNK_AcademicFlare, SquarePhish2/Graphish), ATT&CK
// v18 (Oct 28 2025) including the verified-absent T1528.004,
// Google Cloud/Mandiant's Salesloft Drift supply-chain analysis
// (Aug 27 2025), the FBI IC3 consent-phishing advisory
// (Sep 1 2026) and the 2026 Microsoft Digital Defense Report.
// Sources listed at the bottom — all actually opened.
// ============================================================
import type { TrackLesson } from '../academy-types'
import type { QuizBankEntry } from '../academy-quiz-types'
import type { TrainingSelection } from '../training/types'
import type { TrackUpgrade } from './types'

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
  pathId?: string,
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [], pathId })

export const CLOUD401_UPGRADE: TrackUpgrade = {
  trackCode: 'CLOUD-401',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing CLOUD-401 lesson
  // --------------------------------------------------------
  currency: {
    'cloud-01': {
      h: '2026 reality check',
      md: `MDDR 2026 hands the mental model its confirmation and its next twist: password attacks fell 26% year over year while AiTM and token-theft incidents more than doubled their share through H1 2026 — the estate is moving from passwords to stolen sessions exactly as this lesson predicts. The second twist is machine identities: 88% of enterprises are now experimenting with AI agents, each minting service principals, delegated scopes and connector tokens that the three-plane model must absorb as a fourth population. Your moves: export the identity plane faster than an attacker can mint persistence, and inventory agent identities as a first-class population next to users, service principals and devices — the perimeter moved again, and it moved to something you approved with one click.`,
    },
    'cloud-02': {
      h: '2026 reality check',
      md: `The error-code vocabulary needs a 2026 addition: **50199**. Microsoft's April 6, 2026 writeup of an AI-enabled device-code phishing campaign (the EvilTokens phishing-as-a-service kit) correlates bursts of errorCode 50199 with the abuse, alongside dynamic code generation that defeats the 15-minute code expiry and clipboard hijacking that plants fresh codes on victim devices. Delivery also shifted channels — Teams vishing rose 502% in the 2026 Microsoft Digital Defense Report — so triage now expects voice-and-code combos on top of mail lures. Ingest the non-interactive stream, group failures by flow and client app rather than username alone, and treat 50199 clusters the way you treat 50126 sprays: as campaign telemetry, not one-off noise.`,
    },
    'cloud-03': {
      h: '2026 reality check',
      md: `Two verified developments rewrite the containment card. First, the FBI's IC3 advisory of September 1, 2026 is blunt: **changing a password does not revoke OAuth grants** — users must revoke app consents explicitly, so the runbook gains a hard ordering: grant revocation, then token revocation, then credential work. Second, the Salesloft Drift breach (Google/Mandiant, August 27, 2025) showed third-party integration tokens doing tenant-scale damage: UNC6395 used stolen Drift OAuth tokens to bulk-export Salesforce records via SOQL, then hunted the exported data for AWS (AKIA) and Snowflake secrets. Treat every integration token as a standing privileged account with its own lifecycle, owner and review date — the grant inventory is now as load-bearing as the user inventory.`,
    },
    'cloud-04': {
      h: '2026 reality check',
      md: `The 2026 data settles the debate this lesson opened: MDDR 2026 reports password attacks down 26% while the AiTM and token-theft share more than doubled through H1 2026 — **the session, not the credential, is the loot**. Number matching and push throttling have squeezed MFA fatigue into a niche, and delivery shifted to Teams, where vishing rose 502% feeding the same relay-and-steal pipeline. Your detection surface therefore moves from authentication failure (rare now) to session continuity — ASN, geography and client discontinuity on non-interactive renewals — and containment must lead with token and session revocation, because the password reset that ends nothing keeps being everyone's first reflex.`,
    },
    'cloud-05': {
      h: '2026 reality check',
      md: `The FBI IC3 consent-phishing advisory (September 1, 2026) turns this lesson's BEC cleanup list into a compliance-grade checklist: password reset, session revocation, **and OAuth grant revocation** — because a grant the attacker planted keeps reading mail after every credential rotation. MDDR 2026's finding that AiTM and token theft more than doubled their share through H1 2026 means more BEC cases now start from a stolen session with a spotless sign-in record, so MailItemsAccessed scoping and the four persistence moves stay decisive while password-event hunts decline. Update the playbook ordering to grants, rules, forwards, delegates — and run grant revocation on every mailbox-compromise case, every time.`,
    },
    'cloud-06': {
      h: '2026 reality check',
      md: `Salesloft Drift (Google/Mandiant, August 27, 2025) showed the SaaS-to-AWS pivot this lesson hunts: after exporting Salesforce data through stolen OAuth tokens, UNC6395 combed it for AKIA access keys and Snowflake credentials — meaning anomalous key usage in CloudTrail and GuardDuty can be the downstream detector of a SaaS supply-chain incident that happened weeks earlier, so correlate across vendors instead of investigating AWS in isolation. ATT&CK v18 (October 28, 2025) adds a mapping chore: technique-level detections became Detection Strategies (DETxxxx) and Analytics (ANxxxx), so re-anchor your CloudTrail detections on the new objects. The anti-forensics watchlist is unchanged — StopLogging and DeleteTrail remain the shortest, most unambiguous tells.`,
    },
    'cloud-07': {
      h: '2026 reality check',
      md: `Drift reframed shadow IT for 2026: the riskiest SaaS is not the unsanctioned tenant marketing bought — it is the **sanctioned integration** whose OAuth token outlives its trust. UNC6395 exported Salesforce data through a legitimate-looking Drift token, so the exposure question extends to every granted app: what data can it reach, what logs survive a bulk export, who owns it, when was it last used. Keep the lesson's discipline — exposure is a condition, exfiltration an event — and add the cloud-03 grant inventory as a standing exposure scan: scopes, data planes reached, last activity. The OAuth grant inventory is your SaaS data map; most tenants have never printed theirs.`,
    },
    'cloud-08': {
      h: '2026 reality check',
      md: `Storm-2372 gave hybrid estates a new bridge to guard: after device-code phishing captures tokens, the attacker registers a device through **Microsoft Authentication Broker** — Microsoft's February 13, 2025 writeup documents the shift enabling device registration and Primary Refresh Token access. Device registration is a persistence move with its own audit trail, so the bridge watchlist grows: new device registrations from unexpected ASNs and PRT issuance to non-compliant devices, alongside sync-account and federation events. Containment adds two identity-native moves — revokeSignInSessions and a Conditional Access block on the device code flow (Microsoft's own mitigation guidance). Same trust-boundary thinking, one more object type to watch.`,
    },
    'cloud-09': {
      h: '2026 reality check',
      md: `MDDR 2026's numbers rearrange this lesson's priorities: with password attacks down 26% and the AiTM/token-theft share more than doubled through H1 2026, Identity Protection sees proportionally less password risk and proportionally more token risk — so weight the token-side detections (unfamiliar sign-in properties, session-continuity anomalies) over leaked-credential matches. Two Conditional Access moves are now standard: block the device code flow via the authentication-flows policy, Microsoft's own mitigation after Storm-2372's February 2025 campaign, and require token protection where licensing allows so a stolen cookie fails replay from another device. PIM evidence and the CA-change kill-switch section stand unchanged — the policy change remains the silent kill-switch.`,
    },
    'cloud-10': {
      h: '2026 reality check',
      md: `Teams vishing rose 502% in the 2026 Microsoft Digital Defense Report — the XDR stack's least-watched surface became the delivery channel of choice, with Storm-2372's Teams-meeting lures walking victims into device-code and token-theft flows. Correlation duty grows accordingly: the lure lands in Teams, the code entry happens in a browser, the device registration lands in Entra audit, and only Defender-for-Office/Teams telemetry stitched with sign-ins tells one story. Stitching discipline is unchanged; the sensor mix shifts. Check your advanced hunting coverage for Teams message activity the way you checked mail flow two years ago — and expect AI-agent surfaces to become the next sensor family you must wire.`,
    },
    'cloud-11': {
      h: '2026 reality check',
      md: `Two 2026 changes touch the Azure control plane. ATT&CK v18 (October 28, 2025) restructured detection guidance into Detection Strategies (DETxxxx) and Analytics (ANxxxx) — re-map your AzureActivity hunts to the new vocabulary rather than hand-editing stale technique detections. And the Salesloft Drift pattern — stolen third-party token, bulk export, secret hunting — gives RBAC abuse a new entry point: an app registration or managed identity whose credentials never touched an endpoint at all. Audit new enterprise applications and new credentials on existing registrations at the same alarm tier as role assignments, because in Azure the silent kill-switch is now as often an app credential as an RBAC grant.`,
    },
    'cloud-12': {
      h: '2026 reality check',
      md: `AI surfaces became workload-protection territory. MDDR 2026 counts 88% of enterprises experimenting with agents, and Copilot-class tooling earned its first incident vocabulary in 2025: EchoLeak (CVE-2025-32711), an M365 Copilot-related vulnerability, put AI-surface data exposure on the advisory board — keep the details qualitative while the record settles. The posture conclusion does not wait: AI assistants are data-plane aggregators with their own permissions, connectors and egress, so treat the AI estate like any other workload — enumerate it in Defender for Cloud posture, watch connector and permission changes as control-plane events, and queue runtime findings from it like any other resource. Tomorrow's incident queue already includes it.`,
    },
    'cloud-13': {
      h: '2026 reality check',
      md: `The Drift breach turned AWS telemetry into a downstream detector: UNC6395 harvested AKIA keys from exported Salesforce records and used them later, so key-usage anomalies in CloudTrail and GuardDuty findings can be the first visible signal of a SaaS supply-chain compromise weeks old — correlate the key's origin, do not treat the AWS event as self-contained. ATT&CK v18's move to Detection Strategies and Analytics lands here too: rebuild your finding-to-ATT&CK mapping on the new object types instead of patching old technique detections. And the stealth section holds: the attacker using harvested keys behaves like a legitimate principal, which is precisely why the anomalous-principal detections matter more than ever.`,
    },
    'cloud-14': {
      h: '2026 reality check',
      md: `Drift is the confused-deputy case study of 2025: no AWS exploit at all — a stolen third-party OAuth token, a bulk SOQL export, then AKIA and Snowflake credential hunting in the exported data. The lesson's chains now cross vendors: SaaS OAuth token to Salesforce records to embedded AWS key to AssumedRole session. Your AssumeRole-chain reading gains an upstream step — ask where the caller's secret last lived — and the "who could reach this key" question must run against SaaS exports and ticket bodies, not just repositories. Temporary-credential discipline and federation audits stand unchanged; the identity layer's boundary now explicitly includes the OAuth grants of every integration ever approved.`,
    },
    'cloud-15': {
      h: '2026 reality check',
      md: `Agents move into clusters, and the audit-log lesson translates directly: an AI agent running in-cluster is a service account with delegated authority and an API fingerprint, and the kubectl-fingerprint section applies to whatever it executes. MDDR 2026's 88% agent-experimentation figure is your capacity planner — each agent may bring connector tokens, registry pulls and admission exceptions. Keep the audit-log hunt shapes (who created what, from which identity) and apply the ephemeral-fingerprint caveat doubly to agent workloads: their lifetimes are minutes, so the audit record is usually the only proof they existed. EKS and AKS log routing just became more urgent, not less.`,
    },
    'cloud-16': {
      h: '2026 reality check',
      md: `Salesloft Drift is the container-supply-chain lesson applied one abstraction up: a trusted third-party component — the Drift integration — trusted at connect time, became the breach vector, exactly like a base image pulled from a registry without provenance. What transfers: review before trust, provenance evidence (who published it, from where, when), and drift detection after grant. What is new: the "image" is an OAuth grant and the "registry" is the app ecosystem, so your admission-control mindset applies to consent flows too. MDDR 2026's agent wave multiplies the number of components requesting trust each quarter; the SBOM discipline becomes a grant BOM — an inventory of grants with owner, scope and last-use.`,
    },
    'cloud-17': {
      h: '2026 reality check',
      md: `The lesson's standing breach — long-lived secrets in pipelines — has a sibling in SaaS integrations: Drift proved a stolen integration token is as valuable as a leaked AWS key, and MDDR 2026's token-theft surge says attackers agree. Re-run the inventory with OAuth and refresh tokens included: every CI-to-SaaS connector, every agent credential and every app registration secret is pipeline-adjacent attack surface. Keep the pull_request_target traps and workflow-log evidence exactly as taught, and extend the "revoke, rebuild, distrust" response with grant and token revocation — rotating a password leaves the integration token standing, which is the exact gap the FBI IC3 advisory of September 1, 2026 calls out by name.`,
    },
    'cloud-18': {
      h: '2026 reality check',
      md: `The secrets taxonomy widens: refresh tokens, OAuth client secrets and agent credentials are secrets, and Drift showed attackers hunting them inside exported SaaS data — AKIA keys and Snowflake credentials pulled from CRM records rather than repos. The FBI IC3 advisory (September 1, 2026) adds a structural fact for the runbook: **a password change revokes no grant**, so rotation must be paired with explicit revocation of grants and tokens, or the debt survives the fix. MDDR 2026's finding that token theft more than doubled its share pushes the conclusion this lesson already draws — long-lived bearer material is the debt. Managed identities and workload federation stay the structural fix; add a token-and-grant inventory with owners and last-use to the debt audit.`,
    },
  },
  // --------------------------------------------------------
  // New lessons — topics that emerged after the core curriculum
  // --------------------------------------------------------
  newLessons: [
    {
      id: 'cloudu-01',
      title: 'Device-code phishing and token techniques at cloud scale',
      mins: 16,
      objectives: [
        'Explain the OAuth device-code flow and why the tokens it mints belong to the attacker\'s polling session, not the victim\'s device.',
        'Recognize the 2025-2026 campaign ecosystem: Storm-2372 Teams-meeting lures, the Proofpoint-documented at-scale ATO wave and the EvilTokens phishing-as-a-service kit.',
        'Detect device-code phishing in Entra ID telemetry: client app, errorCode 50199 clusters, device-registration events and patient polling patterns.',
        'Contain a device-code compromise in the order that holds: revoke sessions and tokens, remove device registration, block the flow via Conditional Access.',
        'Map the technique honestly under T1566.002 and anchor detections on ATT&CK v18 Detection Strategies and Analytics instead of a phantom technique ID.',
      ],
      sections: [
        { h: 'The flow that hands the token to the attacker', md: `Device-code phishing abuses the OAuth device authorization flow — built for TVs and printers — by inverting who benefits from it. The attacker opens the legitimate Microsoft login on THEIR machine, chooses "sign in with a code", and is handed a short code plus a live polling session. The victim is lured — a Teams meeting invitation, an "urgent approval" page — into entering that code at the genuine devicelogin page and authenticating with their own password and MFA. Every prompt the victim satisfies is real, and the resulting tokens are issued to the attacker's polling session. Nothing is relayed, nothing is spoofed, and the sign-in record shows a successful interactive authentication. Storm-2372 (Microsoft, February 13, 2025) ran exactly this pattern against government and private-sector targets, building rapport over WhatsApp and Signal before sending the Teams-meeting lure.` },
        { h: 'The 2025-2026 campaign record', md: `The technique industrialized fast. Proofpoint's December 18, 2025 reporting documented device-code authorization attacks driving account takeover at scale since September 2025, across distinct kits and actors — TA2723, UNK_AcademicFlare and the SquarePhish2/Graphish tooling families — meaning your estate was probably probed even if no alert fired. Microsoft's April 6, 2026 writeup described an AI-enabled campaign powered by the EvilTokens phishing-as-a-service kit: dynamically generated codes that defeat the 15-minute expiry window, clipboard hijacking that plants a fresh code on the victim's device, and polling infrastructure on Railway.com nodes. The operational reading: the one-time code is no longer a perishable artifact the attacker must burn immediately — the kit keeps the session alive, so the "expired code, attack failed" story your users were trained on is obsolete.` },
        { h: 'What it looks like in Entra telemetry', md: `The signature lives in three streams. **Sign-in logs**: an interactive sign-in whose client app is Microsoft Authentication Broker (or another device-code-shaped client) with the resource client id of the phished service, from infrastructure no user session uses; failures during code entry surface as bursts, and Microsoft's April 2026 campaign note correlates **errorCode 50199** with the abuse — cluster it like a spray. **Audit logs**: the successful flow registers a device — new Entra-joined or -registered device events, often followed by PRT issuance; the Authentication Broker shift exists precisely to earn device registration and Primary Refresh Token access, which survives credential resets. **Timing**: patient polling patterns — continuous token requests from one source across many targets — with the 15-minute expiry defeated by dynamic code generation. Read all three streams together; each alone lies politely.` },
        { h: 'Containment that actually holds', md: `Order matters, because the attacker holds both tokens and a registered device. **1)** Revoke sessions (the revokeSignInSessions equivalent) and refresh tokens for every affected identity — Microsoft's own mitigation pair. **2)** Remove and disable the attacker's device registration; the PRT dies with the device, not the password, and a missed registration re-arms persistence. **3)** Reset credentials and strip any MFA methods or OAuth grants the session added — the persistence families from cloud-03 ride along. **4)** Close the door: a Conditional Access policy blocking the device code flow, restricted to the identities and networks that genuinely need it. One honest caveat for the brief: phishing-resistant MFA does NOT stop device-code phishing, because the victim authenticates genuinely to the real page — the control that works is removing the flow from your tenant.` },
        { h: 'Mapping it honestly and building detections', md: `ATT&CK maps device-code phishing under **T1566.002 Spearphishing Link** — the link leads to the device-login page. There is **no dedicated T1528 sub-technique** for it: T1528.004 does not exist, and token theft is covered by the T1528 base technique. A coverage matrix that shows a clean "device code" cell is lying by omission, so tag it yourself and document the mapping decision so nobody hunts a phantom ID. With ATT&CK v18 (October 28, 2025) restructuring detection content into Detection Strategies (DETxxxx) and Analytics (ANxxxx), author against the behavior: device-code flow usage from unexpected ASNs, device registrations adjacent to sign-ins, and 50199 clusters. Ship three detections: flow-block audit events, registration-without-compliance, and 50199 clustering with per-source grouping.` },
      ],
      tips: [
        'The victim authenticates to the real page with real MFA — no authentication anomaly exists. Detection lives in client app, source ASN, device registration and 50199 clusters, not failed logons.',
        'Check device registration audit events adjacent to every token-theft case: the Authentication Broker pattern means persistence already exists before you are called.',
        'The 15-minute code expiry is dead: EvilTokens-class kits generate codes dynamically and keep polling sessions alive. "The code expired" is not a containment statement.',
        'Revoke sessions and tokens BEFORE resetting credentials, and verify the device object is deleted — the PRT survives everything short of device removal.',
        'Block the device code flow in Conditional Access unless the business truly needs it; if it does, restrict the flow to specific networks and named accounts.',
      ],
      worked: {
        scenario: 'Tuesday 09:20 — an Entra Identity Protection alert clusters 27 interactive sign-ins with client app "Microsoft Authentication Broker" from two Railway.com-adjacent ASNs across 27 distinct users in 48 hours; 11 show errorCode 50199 failures immediately before a success. Three users mention a Teams meeting invite from a colleague\'s name and a page asking them to "approve with a code". No failed-password anomalies exist anywhere in the estate.',
        steps: [
          { action: 'Confirm the flow from the sign-in record', detail: 'Each success shows client app Microsoft Authentication Broker with device-code-shaped resource requests, and the 50199 failures immediately precede successes from the same sources. Credentials and MFA are clean because the victim satisfied the real page — the anomaly is the client app and the source, exactly the Storm-2372 signature from Microsoft\'s February 2025 writeup.' },
          { action: 'Check for device-registration persistence', detail: 'The audit log shows 9 of the 27 identities registered a new device in the window — Entra-registered objects created via Microsoft Authentication Broker minutes after their successful sign-in. Device registration plus PRT issuance means 9 accounts carry persistence that a password reset will not touch; they are the priority containment set.' },
          { action: 'Scope the polling pattern and the true window', detail: 'Grouping by source ASN shows continuous, patient request streams rather than bursts — polling behavior consistent with the April 2026 EvilTokens reporting, where dynamic code generation defeats the 15-minute expiry. The 48-hour alert window is a minimum, not a maximum: rerun the client-app query across 90 days for earlier probes.' },
          { action: 'Contain in the holding order', detail: 'Revoke sessions and refresh tokens for all 27 identities (revokeSignInSessions), delete and disable the 9 attacker-registered device objects, reset credentials, and strip any OAuth grants or MFA methods the sessions created. Revoking tokens before deleting the device would leave the PRT orphaned-active — ordering is verified per user.' },
          { action: 'Close the tenant door', detail: 'A Conditional Access policy blocking the device code flow ships the same day for all users except two service identities that legitimately use it, restricted to their known networks. The 50199-cluster detection and a registration-without-compliance detection enter the backlog with this case as calibration data.' },
          { action: 'Sweep downstream for data impact', detail: 'The 90-day sweep finds a smaller cluster five weeks earlier with the same client-app signature — the campaign predates the alert. Mailbox audit for the 27 identities shows no MailItemsAccessed bulk reads, but two accounts show OneDrive enumeration; those two go to a data-access review with named scope.' },
          { action: 'Brief the humans with the real story', detail: 'The awareness note uses the actual Teams-meeting lure and states the uncomfortable truth: phishing-resistant MFA would not have stopped this, because the victim authenticated genuinely. The controls that work are flow-blocking and device-registration hygiene, and users should report "approve with a code" requests arriving by chat or meeting chat.' },
        ],
        verdict: 'Confirmed device-code phishing campaign across 27 identities: 50199-correlated failures followed by Microsoft Authentication Broker sign-ins from Railway.com-adjacent ASNs, 9 identities carrying attacker-registered devices with PRT persistence, and a 90-day sweep proving a prior smaller cluster. Containment executed session-revocation-first with device objects removed; Conditional Access now blocks the device code flow tenant-wide. Residual: two accounts with OneDrive enumeration in scope review — access evidence is enumeration-level, not object-level.',
      },
      mistakes: [
        'Treating a clean sign-in record as evidence of legitimacy. Device-code phishing produces a genuinely authenticated user — the anomaly is client app, source and the device registration that follows.',
        'Resetting passwords and closing the case. Without revoking sessions and deleting the registered device, the PRT keeps the attacker inside through every credential rotation.',
        'Relying on phishing-resistant MFA as the fix. The victim satisfies the real page; the tokens land in the attacker\'s polling session regardless of factor strength.',
        'Hunting a dedicated ATT&CK technique ID. There is no T1528 sub-technique for this — it lives under T1566.002, and coverage matrices that show otherwise mislead the roadmap.',
        'Believing "the code expired, so the attack failed". EvilTokens-class kits defeat the expiry with dynamic generation and patient polling — the 48-hour window was not the campaign window.',
      ],
      practice: {
        guided: 'In your own tenant (or the worked case), run the three hunting queries: client app "Microsoft Authentication Broker" interactive sign-ins grouped by source ASN; device-registration audit events within 30 minutes of any sign-in; errorCode 50199 clusters grouped by day and source. Record one week of baselines before you call anything a detection.',
        challenge: 'Your Conditional Access policy can block the device code flow tenant-wide tomorrow, but three legitimate services use it. Write the exception design: which identities, which network conditions, what compensating detection watches each exception, and the review date that retires the last one.',
      },
      takeaway: 'Device-code phishing defeats the "never enter your password on a phishing page" training entirely: the page is real, the MFA is real, and the tokens still land in the attacker\'s session. Hunt the client app and device registrations, cluster 50199 like spray, contain sessions and devices before credentials, and remove the flow from the tenant unless the business truly needs it — after the 2025-2026 campaigns, "probably probed" is the safe assumption.',
      killChain: ['Delivery', 'Exploitation', 'Installation'],
    },

    {
      id: 'cloudu-02',
      title: 'AI agents and the SaaS supply chain: rogue OAuth apps, agent consent abuse and tenant takeover',
      mins: 17,
      objectives: [
        'Explain why third-party OAuth integrations and AI agents are standing supply-chain risk: tokens, not exploits, are the intrusion path.',
        'Reconstruct the Salesloft Drift pattern: stolen integration token, bulk SaaS export via SOQL, downstream secret hunting for cloud credentials.',
        'Detect rogue OAuth apps, agent consent abuse and tenant-takeover persistence across Graph, SaaS setup-audit and Entra telemetry.',
        'Apply the 2026 containment rule — grants and tokens are revoked, passwords alone revoke nothing — and design agent-era consent posture.',
      ],
      sections: [
        { h: 'The SaaS supply chain runs on OAuth', md: `Every third-party integration is an OAuth client holding long-lived tokens that act inside your tenant without touching a password — the standing access this course calls persistence when attackers mint it, and "productivity" when vendors hold it. The Salesloft Drift breach (Google/Mandiant, August 27, 2025) erased the distinction: UNC6395 stole Drift's OAuth tokens and used the legitimate integration to bulk-export Salesforce records via SOQL, then combed the exported data for AWS access keys (AKIA) and Snowflake credentials. No exploit, no malware, no authentication anomaly — the access was a trusted app doing trusted things with stolen trust. Your tenant's attack surface now includes every integration token ever issued, whether you remember approving it or not.` },
        { h: 'Agents: consent at machine speed', md: `MDDR 2026 counts 88% of enterprises experimenting with AI agents, and each agent is an identity holding delegated scopes, connector tokens and tool permissions granted through the same consent machinery as any rogue app — except agents act autonomously and at machine speed, so one over-broad consent becomes thousands of API calls before a human notices. Agent consent abuse takes three shapes: a malicious "AI assistant" app requesting read-everything scopes; a legitimate agent over-provisioned beyond its job; and prompt-driven abuse, where an agent holding sensitive scopes is steered into exfiltrating them. The Copilot-era incident vocabulary started forming in 2025 — EchoLeak (CVE-2025-32711), an M365 Copilot-related vulnerability, put AI-surface data exposure on the advisory board, with details still settling — but the posture conclusion does not wait: agents aggregate data and hold scopes, so they inherit every problem app registrations ever had, plus autonomy.` },
        { h: 'Rogue apps and tenant takeover', md: `The takeover path is the cloud-03 persistence family executed with supply-chain reach: a compromised vendor's token or a rogue "AI productivity" app earns a consent, acquires delegated or app-only scopes, mints credentials on an app registration it controls, and escalates toward directory roles — at which point the attacker owns identity issuance for the tenant. The tells are the ones you already hunt, at scale: consent events for new multi-tenant apps claiming AI capabilities, credential additions on existing registrations, service principals granted privileged roles, and Graph activity volumes inconsistent with any human user. The FBI IC3 advisory of September 1, 2026 supplies the containment axiom for all of it: **changing a password does not revoke OAuth grants** — tenants that rotate credentials and call it contained leave every grant standing.` },
        { h: 'Telemetry: what agent abuse looks like', md: `Four streams, stitched. **Consent and app events**: new consents, new service principals, credential additions — enrich each with verified-publisher status and scope privilege; an unverified app claiming Copilot-adjacent branding with Mail.ReadWrite or Files.ReadWrite.All-class scopes is a first-page incident. **Graph activity by app id**: message and file enumeration paced like sync tooling but scoped like reconnaissance — the Drift export was SOQL-shaped: bulk, structured, filter-rich queries from an integration identity. **Downstream secret hunting**: searches and downloads touching credential-bearing content (config files, ticket bodies, CRM notes) — hunt AKIA patterns and connection strings in your DLP and audit streams, because the Drift operators did exactly that against their Salesforce export. **Agent-specific**: first-seen agent identities calling sensitive APIs at volume, and tool invocations reading across data planes the agent's job never justified.` },
        { h: 'Containment and agent-era posture', md: `Containment order generalizes: **revoke the grant and disable the service principal first**, then revoke tokens and sessions for every identity the app touched, then audit what the app did by app id for the scoping report, and only then credential work — password rotation is the last and least-potent step, per IC3. Posture for the agent wave: inventory every OAuth grant with owner, scope and last-use (the grant BOM from cloud-16's discipline); block user consent to unverified multi-tenant apps; require publisher verification and admin approval for agent-class scopes; least-privilege agents with scoped connector policies; time-bounded grants where the platform supports them. For AI surfaces specifically: treat connector permissions as privileged access, review agent scopes quarterly, and assume an agent's scope set drifts upward without a control forcing it back.` },
      ],
      tips: [
        'The Drift lesson in one line: a stolen integration token is a tenant breach with no authentication anomaly — inventory grants the way you inventory credentials.',
        'Password changes revoke nothing: grants and refresh tokens must be explicitly revoked, then credential work follows — the FBI IC3 advisory said it in September 2026.',
        'Hunt the exported-data pivot: SOQL-shaped bulk reads from integration identities followed by credential-pattern searches (AKIA, connection strings) is the supply-chain replay.',
        'Treat agent scopes like privileged access: admin approval, publisher verification, least privilege, and a quarterly scope-drift review — agents drift upward silently.',
        'First-seen agent identity calling sensitive APIs at volume outranks any single indicator: behavior beats branding when the app mimics a Copilot-adjacent product.',
      ],
      worked: {
        scenario: 'A sales-ops analyst notices Salesforce setup audit showing 41,000 SOQL record exports over two nights from the "Drift Conversations" integration — a vendor connected 14 months ago. Nobody at the vendor can explain the volume. Overnight your SIEM also logs the integration identity searching CRM notes for "AKIA" and downloading 600 records containing saved connection strings. No sign-in anomalies exist anywhere, and the integration is a verified-publisher app.',
        steps: [
          { action: 'Freeze the trust before the evidence work', detail: 'The integration is the intrusion path, so disable the Drift service principal and revoke its OAuth grants tenant-wide first — evidence keeps accruing while you work, and every minute the grant stands is another export window. IC3\'s axiom in reverse: revoking the grant is the containment; nothing else stops the access.' },
          { action: 'Scope the export from the SaaS side', detail: 'Salesforce setup audit and event monitoring name the SOQL queries, record counts, windows and integration user: 41,000 records across Accounts, Opportunities and Notes, with filter-rich queries shaped like bulk reconnaissance. This record-level artifact — not "some data" — is what legal and notification decisions are built on.' },
          { action: 'Confirm the downstream secret hunt', detail: 'The SIEM shows the integration identity searching note bodies for AKIA patterns and downloading 600 records with connection strings. Cross-reference the extracted strings against live credentials: 6 AWS access keys and 2 Snowflake service credentials appeared in exported content. The supply-chain breach is now a cloud-credential incident.' },
          { action: 'Pivot to the AWS and Snowflake side', detail: 'CloudTrail shows 3 of the 6 AKIA keys used within 30 hours from a datacenter ASN: S3 listing on two buckets, no GetObject bursts yet. Snowflake query history shows the 2 service accounts authenticating from the same ASN with metadata queries only. Keys are rotated and sessions killed before the attacker escalates past enumeration.' },
          { action: 'Check for persistence on the Entra side', detail: 'The Drift app registration shows no new credentials, and no new service principals or privileged role grants exist in the window — the intrusion is bounded to the integration\'s delegated access. The verification matters for the report: this is access abuse, not tenant takeover, and the difference drives notification scope.' },
          { action: 'Contain, notify and rebuild trust', detail: 'Vendor engagement goes through the security contact, not support; token revocation is confirmed on the vendor side; the incident report is built from SOQL artifacts and the credential cross-reference. The 6 AWS keys and 2 Snowflake credentials are rotated with usage audited back to creation. The integration reconnects only under narrowed, monitored scopes.' },
          { action: 'Convert the case into grant posture', detail: 'The grant BOM ships this week: every OAuth grant with owner, scope, last-use and data planes reached. Two detections go live with the case as calibration — integration-identity bulk exports, and credential-pattern searches in DLP streams. The agent and assistant procurement policy now requires scope review before connect, not after.' },
        ],
        verdict: 'Confirmed SaaS supply-chain compromise in the Drift pattern: a stolen vendor OAuth token drove a 41,000-record SOQL bulk export and downstream AKIA/Snowflake credential hunting — 600 records with connection strings, 8 live credentials exposed. Downstream use was enumeration-stage: 3 AWS keys and 2 Snowflake accounts touched from a datacenter ASN, all rotated before data theft. No tenant-takeover persistence on the Entra side. Containment led with grant and principal revocation; the grant BOM and two detections shipped from the case.',
      },
      mistakes: [
        'Investigating the Salesforce export as a Salesforce-only incident. The SOQL bulk pattern is the middle of the story — the start is a stolen token upstream and the end is secret hunting downstream.',
        'Rotating vendor credentials and declaring containment. Grants and tokens must be revoked explicitly — a password change revokes nothing, as the FBI IC3 advisory of September 2026 states.',
        'Trusting verified-publisher branding as authorization. Drift was a legitimate integration; publisher verification tells you who built the app, never whether its tokens are currently held by attackers.',
        'Ignoring the exported-data pivot. Attackers comb bulk exports for embedded credentials — if DLP does not watch credential patterns in SaaS content, the second half of the intrusion is invisible.',
        'Scoping agents like users. An agent\'s consent, scope set and tool permissions need their own inventory and review cadence; "the user approved it once" is not an access model.',
      ],
      practice: {
        guided: 'Build the grant BOM for your own tenant (or the worked case): every OAuth grant with app id, publisher status, scopes, owning team, last-use date and data planes reached. Flag every grant whose scopes exceed what the owner can justify in one sentence — that list is your next four tickets.',
        challenge: 'Design the two detections from the worked case: (1) integration-identity bulk export — name the log, grouping fields, volume threshold and the benign sync-tool exclusion; (2) credential-pattern hunting in SaaS content — name the regexes, data sources and alert routing. State which one would have caught Drift earliest and why.',
      },
      takeaway: 'The SaaS supply chain is OAuth, and 2025-2026 proved the tokens are the target: Drift turned one vendor integration into a 41,000-record export and a credential hunt, and the agent wave multiplies the consent surface at machine speed. Revoke grants and tokens before credentials — IC3 made the ordering official — inventory grants like secrets, watch for credential-pattern searches in your own content, and give every agent the scope review you would give any privileged identity.',
      killChain: ['Delivery', 'Exploitation', 'Installation', 'Actions on Objectives'],
    },
  ],

  // --------------------------------------------------------
  // Knowledge checks — 5 questions per new lesson (server-side)
  // --------------------------------------------------------
  newQuiz: [
    {
      id: 'cloudu-01',
      questions: [
        {
          q: 'A user\'s sign-in shows a successful interactive authentication with password and MFA genuinely satisfied — yet the session tokens landed in an attacker\'s hands. Which technique makes that possible?',
          options: [
            'AiTM session relay proxying the login page',
            'Device-code phishing: the victim authenticates to the real page, and the tokens are issued to the attacker\'s polling session',
            'OAuth consent phishing that captures a refresh token',
            'Password spraying followed by attacker self-enrollment of MFA',
          ],
          answer: 1,
          explain: 'In device-code phishing nothing is relayed or spoofed: the attacker initiates a device-code flow, the victim enters the code at the genuine login page and satisfies MFA for real, and the resulting tokens are issued to the attacker\'s polling session — the Storm-2372 pattern Microsoft documented in February 2025.',
          hint: 'The page the victim used was real. Who requested the token?',
        },
        {
          q: 'Microsoft\'s April 2026 reporting on the AI-enabled EvilTokens device-code campaign correlates which sign-in error code with the abuse pattern?',
          options: ['50053', '50126', '50199', '53003'],
          answer: 2,
          explain: 'ErrorCode 50199 bursts correlate with the April 6, 2026 campaign reporting. The lesson: cluster 50199 by source and day the way you cluster 50126 sprays — as campaign telemetry, not isolated noise. The other codes are the older vocabulary: lockout, bad password, CA block.',
          hint: 'It is new to the 2026 vocabulary and sits in the 50xxx range.',
        },
        {
          q: 'During containment, the audit log shows the attacker registered a device via Microsoft Authentication Broker after the phished sign-in. Why is deleting that device object mandatory?',
          options: [
            'The device object stores the user\'s BitLocker recovery keys',
            'The Primary Refresh Token issued to that device survives password resets — token revocation alone does not kill device-bound access',
            'Conditional Access evaluates MFA only against device objects',
            'The registered device automatically becomes a directory sync account',
          ],
          answer: 1,
          explain: 'The Authentication Broker shift Microsoft documented with Storm-2372 exists to earn device registration and PRT access. The PRT re-mints access and survives credential rotation, so the device object must be removed and disabled as part of the holding containment order.',
          hint: 'Which credential does a registered device hold that outlives a password change?',
        },
        {
          q: 'Where does ATT&CK map device-code phishing?',
          options: [
            'T1528.004 — Steal Device Code Token (a dedicated sub-technique)',
            'T1566.002 Spearphishing Link — no dedicated T1528 sub-technique exists',
            'T1078.004 — Valid Accounts: Cloud Accounts',
            'T1557 Adversary-in-the-Middle',
          ],
          answer: 1,
          explain: 'T1528.004 does not exist — device-code phishing is captured under T1566.002 Spearphishing Link. Coverage matrices showing a dedicated device-code technique are wrong; author detections against ATT&CK v18 Detection Strategies and Analytics for the behavior instead.',
          hint: 'One of these technique IDs was verified as nonexistent.',
        },
        {
          q: 'The EvilTokens kit defeats the 15-minute device-code expiry with dynamic code generation and patient polling. What is the correct operational conclusion for scoping and hunting?',
          options: [
            'Only sign-ins within 15 minutes of the lure click are in scope',
            'Codes expire, so any attack attempt older than 15 minutes failed',
            'The polling session stays alive across dynamically generated codes, so scoping and hunting windows must extend far beyond 15 minutes',
            'The expiry defeat means issued access tokens never expire',
          ],
          answer: 2,
          explain: 'April 2026 reporting documents dynamic code generation and patient polling from Railway.com nodes, so the 15-minute window no longer bounds a campaign. Scope by client app, source ASN and device registrations across days — the worked case\'s 90-day sweep found an earlier cluster.',
          hint: 'What did the kit change about the code, and what does polling do to the timeline?',
        },
      ],
    },
    {
      id: 'cloudu-02',
      questions: [
        {
          q: 'In the Salesloft Drift breach (Google/Mandiant, August 27, 2025), what was the initial access vector into the Salesforce data?',
          options: [
            'A compromised Salesforce user password',
            'Stolen Drift OAuth integration tokens used to bulk-export records via SOQL',
            'An exploitable Salesforce API endpoint',
            'A rogue app consented by an individual sales user',
          ],
          answer: 1,
          explain: 'UNC6395 abused stolen Drift OAuth tokens — the legitimate third-party integration — for bulk Salesforce SOQL export. No sign-in anomaly existed because the access was the integration doing what it is designed to do, with stolen trust.',
          hint: 'No authentication anomaly existed anywhere. Whose token was doing the exporting?',
        },
        {
          q: 'After the Salesforce export, what did the Drift actors do with the exported data?',
          options: [
            'Published it on an extortion leak site',
            'Combed it for AWS (AKIA) and Snowflake credentials to reach downstream systems',
            'Fed it to a training pipeline to build targeted AI phishing',
            'Encrypted the Salesforce org for ransom',
          ],
          answer: 1,
          explain: 'The second stage happened outside Salesforce: the actors hunted the exported records for AKIA access keys and Snowflake credentials — which is why credential-pattern hunting in your own content (DLP, audit streams) is a detection the lesson ships.',
          hint: 'The second stage happened outside Salesforce.',
        },
        {
          q: 'The FBI IC3 advisory of September 1, 2026 makes which containment point explicit?',
          options: [
            'Changing a password automatically revokes all OAuth grants',
            'Changing a password does NOT revoke OAuth grants — users must revoke app consents explicitly',
            'OAuth grants expire 30 days after consent regardless of use',
            'Only tenant administrators may revoke grants; users must escalate',
          ],
          answer: 1,
          explain: 'IC3 states plainly that changing a password does not revoke OAuth grants — the grants must be revoked explicitly. That is why the containment order in this lesson runs grant and principal revocation first, token revocation second, credential work last.',
          hint: 'Why did the "reset and move on" runbook leave tenants still exposed?',
        },
        {
          q: 'MDDR 2026 puts enterprise AI-agent experimentation at 88%. Which posture control addresses agent consent risk most directly?',
          options: [
            'Blocking all AI assistants until the tooling matures',
            'Treating agent scopes as privileged access: publisher verification, admin approval, least privilege and quarterly scope-drift review',
            'Requiring agents to run only on compliant, registered laptops',
            'Disabling OAuth across the tenant to eliminate consent risk',
          ],
          answer: 1,
          explain: 'Agents act at machine speed through the consent machinery, so the control that matches the risk is scope governance: verification, admin approval, least privilege and a recurring drift review. Blocking OAuth outright is not viable, and device compliance does not constrain what an agent may read.',
          hint: 'Which control matches "consent at machine speed"?',
        },
        {
          q: 'Which telemetry combination best identifies a Drift-style integration compromise in your estate?',
          options: [
            'Failed sign-ins to the SaaS console from a hosting ASN',
            'Bulk, filter-rich query exports from an integration identity followed by credential-pattern searches in content (AKIA, connection strings)',
            'Impossible-travel alerts on human user accounts',
            'New inbox rules created in the sales team\'s mailboxes',
          ],
          answer: 1,
          explain: 'The shape is SOQL-shaped bulk reads from an integration identity plus a downstream credential hunt in exported content — exactly the UNC6395 sequence. The other three options are human-identity signals; the integration compromise never produced one.',
          hint: 'The export was SOQL-shaped, and the hunt was for embedded secrets.',
        },
      ],
    },
  ],

  // --------------------------------------------------------
  // Module assessment (rewind) — spans both new lessons
  // --------------------------------------------------------
  newRewind: {
    id: 'cloud401-m10',
    questions: [
      {
        q: 'Your tenant is hit by device-code phishing. Which containment sequence actually holds?',
        options: [
          'Reset the user\'s password and confirm the code expired',
          'Revoke sessions (revokeSignInSessions), delete attacker-registered device objects, reset credentials, and block the device code flow via Conditional Access',
          'Remove mailbox rules and forwarding, then reset the password',
          'Wait 15 minutes for the device code to expire, then monitor',
        ],
        answer: 1,
        explain: 'Microsoft\'s mitigation pair after Storm-2372 is revokeSignInSessions plus a Conditional Access block on the device code flow — and the device object must be removed because the PRT survives credential resets. Waiting for code expiry fails against EvilTokens-style dynamic generation.',
        hint: 'Two artifacts hold the access: the tokens and the registered device.',
      },
      {
        q: 'What did the 2026 Microsoft Digital Defense Report show about the identity threat model\'s direction of travel?',
        options: [
          'Password attacks fell 26% while the AiTM and token-theft share more than doubled through H1 2026',
          'Password attacks doubled while phishing declined',
          'AiTM declined as number matching reached full coverage',
          'Token theft remained flat while consent phishing disappeared',
        ],
        answer: 0,
        explain: 'MDDR 2026 reports password attacks down 26% and the AiTM/token-theft share more than doubled in H1 2026 — the session, not the credential, is the loot. That is why detection moved to session continuity and token telemetry rather than authentication failure.',
        hint: 'The credential is losing; the session is winning.',
      },
      {
        q: 'Why is the Salesloft Drift breach classified as a supply-chain compromise rather than an ordinary account takeover?',
        options: [
          'Because it deployed malware to Salesforce servers',
          'Because a trusted third-party integration\'s OAuth token was the intrusion path, with no exploit or authentication anomaly',
          'Because it spread through the Salesforce app marketplace reviews',
          'Because the attackers bought credentials from an infostealer market',
        ],
        answer: 1,
        explain: 'UNC6395 used stolen Drift OAuth tokens — legitimate integration trust turned against the tenant — for bulk SOQL export and downstream AKIA/Snowflake credential hunting. The trust in the supply chain, not a user\'s password, was the breached asset.',
        hint: 'Whose credentials were abused, and what did they already have legitimate access to?',
      },
      {
        q: 'Which ATT&CK statement about device-code phishing is accurate?',
        options: [
          'It has a dedicated sub-technique, T1528.004',
          'It is captured under T1566.002 Spearphishing Link, and no T1528.004 sub-technique exists',
          'It is only mapped in ATT&CK for Cloud, not Enterprise',
          'ATT&CK v18 removed it from coverage entirely',
        ],
        answer: 1,
        explain: 'Device-code phishing maps to T1566.002 Spearphishing Link; T1528.004 does not exist. ATT&CK v18 (October 28, 2025) replaced technique detections with Detection Strategies (DETxxxx) and Analytics (ANxxxx) — author your coverage against those objects and document the mapping decision.',
        hint: 'One claimed technique ID was 404-verified as nonexistent.',
      },
      {
        q: 'An unverified multi-tenant app has been consented by a finance user with Mail.ReadWrite and Files.ReadWrite.All. Per 2026 guidance, what is the correct first containment action?',
        options: [
          'Reset the finance user\'s password and monitor',
          'Email the vendor to confirm the app is legitimate before acting',
          'Disable the service principal and revoke the grant, then revoke the user\'s tokens and audit the app\'s activity by app id',
          'Delete the consent event from the audit log to stop the access',
        ],
        answer: 2,
        explain: 'The FBI IC3 advisory (September 1, 2026) makes the order explicit: a password change revokes no grant. Containment is principal and grant revocation first, token revocation second, then activity audit for scoping — credential work is defense-in-depth, not the fix.',
        hint: 'Password changes revoke nothing. What does?',
      },
    ],
  },

  // --------------------------------------------------------
  // The closing module that slots the new lessons into the navigator
  // --------------------------------------------------------
  newModule: {
    id: 'cloud401-m10',
    title: 'The 2026 Identity Wave',
    blurb: 'The wave that broke over identity security in 2025-2026: device-code phishing industrialized — Storm-2372\'s Teams-meeting lures, the EvilTokens kit\'s dynamic codes and errorCode 50199, Proofpoint\'s at-scale ATO wave — and OAuth became the supply-chain intrusion path, from the Drift breach\'s token-driven Salesforce export to AI-agent consent abuse at machine speed. Two lessons on detecting token techniques in Entra telemetry, containing what a password reset cannot kill, and rebuilding grant posture for the agent era.',
    lessonIds: ['cloudu-01', 'cloudu-02'],
    lab: lab('L2', 'independent', ['cloud', 'auth-anomalies', 'phishing'], 'advanced', 'full', 'academy-lab:cloud401-m10'),
    labTitle: 'Contain a device-code phishing campaign and revoke what the password reset cannot',
  },

  // --------------------------------------------------------
  // Sources — real urls actually opened during research
  // --------------------------------------------------------
  sources: [
    'https://www.microsoft.com/en-us/security/blog/2025/02/13/storm-2372-conducts-device-code-phishing-campaign/',
    'https://www.microsoft.com/en-us/security/blog/2026/04/06/ai-enabled-device-code-phishing-campaign/',
    'https://www.ic3.gov/PSA/2026/PSA260901',
    'https://cloud.google.com/blog/topics/threat-intelligence/salesloft-drift-supply-chain/',
    'https://attack.mitre.org/techniques/T1566/002/',
    'https://attack.mitre.org/techniques/T1528/',
    'https://attack.mitre.org/resources/updates/updates-october-2025/',
    'https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code',
    'https://nvd.nist.gov/vuln/detail/CVE-2025-32711',
  ],
}
