// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · SOC-101
// (SOC Analyst Level 1 — Foundations)
//
// Researched against primary 2025-2026 reporting: the May 21 2025
// Lumma Stealer disruption (Microsoft DCU / DOJ / Europol) and its
// weeks-later resurgence (Trend Micro, Jul 22 2025), Microsoft's
// Digital Defense Report for the 2025-2026 period (145M+ quishing
// attempts, 93% of vishing calls kept victims on the line, 46M+
// business-email impersonation attempts, 89-95% of phishing
// attachments ending in credential theft), the Resemble AI 2025
// deepfake incident report (1,567 incidents, $1.28B losses),
// MITRE ATT&CK v18 (Oct 28 2025) and v19 (Apr 28 2026) including
// T1566.004 Spearphishing Voice and T1550.004 Web Session Cookie,
// NIST SP 800-61r3 (Apr 2025), CISA AA24-109A, Verizon DBIR 2025
// and the Microsoft StealC/Amadey 48-72h intrusion-window finding.
// Sources are listed at the bottom — all actually opened.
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

export const SOC101_UPGRADE: TrackUpgrade = {
  trackCode: 'SOC-101',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing SOC-101 lesson
  // --------------------------------------------------------
  currency: {
    'l1-01': {
      h: '2026 reality check',
      md: `Automation entered the front of the pipeline in 2025: Microsoft announced an autonomous Security Alert Triage Agent (March 24, 2025) that enriches, clusters and pre-sorts alerts before a human touches them, while attack volume keeps climbing — Microsoft's Digital Defense Report counts 145M+ QR-code phishing attempts in its 2025-2026 reporting year. Your mission is unchanged, but the queue increasingly arrives machine-curated. Treat the agent's suggested classification as enrichment to verify, never as a verdict: the analyst who can still read the raw event behind the machine's summary is the one the automation — and the escalation path — depends on.`,
    },
    'l1-02': {
      h: '2026 reality check',
      md: `The ladder is shifting in two ways. First, AI triage agents absorb exactly the enrichment work that used to be L1's proving ground, so the visible promotion signal moves a rung up: reason codes, adjacent-link hunts and escalations the automation cannot write. Second, the industry response to 2025-2026's credential-driven intrusions — the push toward passkeys and phishing-resistant MFA — is reshaping what L2 and L3 investigate, while social engineering of help desks (four Scattered Spider arrests in the UK on July 10, 2025) proves the human tier is attacked hardest. Position yourself at the seam the machines cannot hold: verification, scoping and communication.`,
    },
    'l1-03': {
      h: '2026 reality check',
      md: `One tool in this lesson just aged: ECH (RFC 9849) encrypts the TLS SNI field, so the destination-hostname leak that made HTTPS "metadata-rich" is disappearing on browsers that enable it. Your reflexes all survive — RFC 1918 classification, TCP-versus-UDP shape, ports, pre-NAT fields, DNS resolution paths — but weight them differently: pivot on source IP, ASN ownership and JA3-style fingerprints when SNI goes dark, and remember DNS still leaks what SNI no longer does. The 2026 discipline is knowing which metadata each protocol still exposes, not assuming the list you memorized in 2024 still holds.`,
    },
    'l1-04': {
      h: '2026 reality check',
      md: `Lumma Stealer's post-takedown migration is the 2026 case study in baselines: after Microsoft, Europol and the DOJ disrupted the service on May 21, 2025, Trend Micro watched it drop Cloudflare fronting and spike onto Russia-based Selectel hosting within weeks — the destination profile changed while the behavior stayed identical. Your fleet-wide "is this normal?" questions now include the provider mix: a family that reappears on new hosting produces new domains and new ASNs, and only a baseline of process, cadence and destination class catches it. Beacon regularity, young domains and one-host patterns still outrank any signature list.`,
    },
    'l1-05': {
      h: '2026 reality check',
      md: `ClickFix rewrote the entry pattern this lesson's chains assume: instead of winword.exe spawning cmd.exe, the user opens the Run dialog or terminal themselves and pastes a PowerShell or mshta command handed over by a fake CAPTCHA page — fileless, no attachment, and the suspicious parent is a trusted user session. Sysmon event 1 command lines and 4688 process-creation auditing are where this shows: a Run dialog executing powershell with a base64 blob is delivery, not user error. Your kill-chain reflexes stay the same; what changed is that the parent you are suspicious of is now sometimes the human.`,
    },
    'l1-06': {
      h: '2026 reality check',
      md: `Lumma's 2025 resurgence added a developer-flavored delivery trick to Linux triage: AI-generated GitHub repositories with polished READMEs pushing stealer loaders at people who trust their terminal. Your Linux reflexes are unchanged and still decisive — auth.log accepted-versus-failed sequences, authorized_keys audits, cron persistence, lsof -i -P for connection owners. What you do differently is refuse "it came from a well-written repo" as a trust signal: account age, history breadth and cross-source corroboration join the habit, because in 2026 the repo that ships your miner writes its own professional-looking documentation.`,
    },
    'l1-07': {
      h: '2026 reality check',
      md: `The 2026 lesson about what each source sees is that identity logs moved to the front of the intrusion story: session-cookie replay (MITRE T1550.004) leaves nothing in EDR or firewall telemetry — the only source that tells the truth is the identity provider's sign-in log with its ASN, user-agent and MFA details. Meanwhile ECH hides SNI from network sensors and fileless ClickFix leaves no file for the endpoint to log. Your coverage conversation changes accordingly: assert sign-in-log retention with the same insistence you give EDR coverage, because the 2026 intruder may exist in exactly one log source — and it is not the one you are looking at.`,
    },
    'l1-08': {
      h: '2026 reality check',
      md: `ATT&CK v18 (October 28, 2025) rebuilt the detection layer your rules map to: technique pages now carry structured Detection Strategies (691 in Enterprise) and Analytics (1,739) instead of prose detections, and Data Sources were deprecated. Nothing in the filter-aggregate-threshold-enrich mantra changes — the queries run the same way — but the vocabulary detection engineering uses to describe what a rule detects moved. When your false-positive reason codes feed a tune-up, expect to reference strategy and analytics objects rather than a data source; the analyst who speaks the new schema is the one whose tuning requests get implemented first.`,
    },
    'l1-09': {
      h: '2026 reality check',
      md: `The workflow survives 2026 intact — read, enrich, verify, classify, act — but two inputs changed its economics. Microsoft's StealC/Amadey reporting shows intrusions often following within 48-72 hours of credentials landing in a stealer log, which makes time-to-triage on "valid login" alerts the metric your MTTD actually lives or dies on. And with 89-95% of phishing attachments leading to credential theft in Microsoft's 2025-2026 reporting, the credential branch of the triage loop is no longer the exception. Enrich every suspicious sign-in with ASN, user-agent and session geometry before you classify anything benign true positive.`,
    },
    'l1-10': {
      h: '2026 reality check',
      md: `Enrichment gained a source class and a clock. The source: stealer logs — browser credentials, cookies and session tokens selling for $10-50 each — which means a "valid login with correct MFA" alert is enriched by asking whether that account's material circulates at all, not just whether the IP looks reputable. The clock: Microsoft's StealC/Amadey reporting puts follow-on intrusion 48-72 hours after theft, so enrichment that takes three days arrives after the intrusion. Record every lookup with source, query and timestamp exactly as this lesson teaches — the next analyst is now racing a published countdown, and your ticket is the baton.`,
    },
    'l1-11': {
      h: '2026 reality check',
      md: `Update the weekly menu, not the method. QR-code phishing joined it at industrial scale — 145M+ attacks in Microsoft's 2025-2026 reporting year — and the stealer-to-valid-login chain displaced the macro attachment as the commonest first act, with 89-95% of phishing attachments leading to credential theft rather than payload execution. Business-email impersonation stays on the list at 46M+ attempts. The chain habit matters more than ever, because the modern chain — phish, QR or phone call, then credential or session theft, then replay sign-in, then OAuth and inbox-rule persistence, then objectives — changes stages in hours, not weeks.`,
    },
    'l1-12': {
      h: '2026 reality check',
      md: `Authentication grew real teeth in 2025: Microsoft required SPF, DKIM and DMARC for any sender delivering more than 5,000 messages per day to Outlook customers from May 5, 2025, so the bulk-mail baseline you triage against now assumes passing authentication — and phishing adapts by registering fresh lookalike domains that pass everything legitimately, driving the 46M+ business-email impersonation attacks Microsoft counted for 2025-2026. Your header discipline is unchanged and more decisive than ever: Authentication-Results first, then the envelope domain's age, then Reply-To — the three checks that still decide when the mail itself is perfectly passing.`,
    },
    'l1-13': {
      h: '2026 reality check',
      md: `NIST rebuilt your map in April 2025: SP 800-61r3 replaced the four-phase lifecycle this lesson teaches with functions aligned to CSF 2.0 — Govern, Identify, Detect, Respond, Recover — so expect both vocabularies in the wild and translate between them on incident calls. The work itself did not move: validate, scope, contain before eradicating, feed the blameless review. The 2026 addition is recurrence realism — Lumma returned within weeks of its May 21, 2025 takedown — so every "contained" now carries a watch question: which tripwires catch this infrastructure when it comes back? Recovery criteria include the answer.`,
    },
    'l1-14': {
      h: '2026 reality check',
      md: `Two 2026 realities raise the value of the pasted-evidence discipline. AI summaries now draft ticket text everywhere — fine for compression, dangerous when generated prose launders an unverified claim into confident sentences, so keep the rule: the human owns every judgment, and raw log lines with UTC timestamps stay in the ticket no matter how polished the summary reads. And session-token intrusions add a handover item the old checklist never had — "sessions revoked?" — because a password reset without session and token revocation is an open case wearing a closed label. State your uncertainty in the open, exactly as this lesson teaches.`,
    },
    'l1-15': {
      h: '2026 reality check',
      md: `ATT&CK v19 (April 28, 2026) gave the chain's first stages new names: T1682 Query Public AI Services and T1683 Generate Content cover AI-assisted preparation, T1684 covers AI social engineering, impersonation and email spoofing, and T1566.004 puts voice phishing on the Delivery page. The model's deeper lesson aged well: credential intrusions still skip Exploitation and Installation exactly as the classification discipline teaches, and Delivery now includes a phone call. Your label-plus-evidence sentences are unchanged — which stage, which artifact — but expect Delivery evidence to arrive as an Entra sign-in or a help-desk ticket, not just a mailbox event.`,
    },
    'l1-16': {
      h: '2026 reality check',
      md: `The defense-in-depth diagram redraws itself around identity. With the industry pushing passkeys and phishing-resistant MFA precisely because 89-95% of phishing attachments in Microsoft's 2025-2026 reporting ended in credential theft, the AAA sentence of every ticket becomes "which layer of authentication was actually defeated?" A replayed session cookie defeats authentication while skipping the credential layer entirely — its CIA impact lands on confidentiality and integrity through a valid identity. Write the sentence every ticket deserves with that precision: what was violated, through which AAA layer, and which preventive layer would have stopped it next time.`,
    },
    'l1-17': {
      h: '2026 reality check',
      md: `The actor landscape shifted financial-first and human-first. Scattered Spider's help-desk vishing campaign against UK retail — four arrests on July 10, 2025 — showed a crew treating the victim's IT support desk as the attack surface, no zero-days required. MaaS economics sharpen the picture: Lumma sells stolen access for $10-50 per log, so the "attacker" touching your estate may be a customer of a service whose developer you will never see. Your triage-urgency instincts stay valid — anything touching identity or help-desk process is high urgency — but the surface definition now includes voice channels, AI services and the support ticket queue.`,
    },
    'l1-18': {
      h: '2026 reality check',
      md: `Identity became the intrusion path of record, and this lesson's event IDs are only half the story. Session-cookie replay (T1550.004 — Scattered Spider is a listed example user) walks past MFA with a live session, producing a "successful interactive sign-in" in the identity provider that no 4624 or 4768 will ever show. The help desk is the new privileged endpoint: attackers vish support staff into MFA resets, as UK retail learned in 2025. Keep the 4720-then-4732 reflex-pair for directory persistence and add the identity-layer pair — MFA method registration plus new session geometry on one account — because privileged groups still decide the blast radius.`,
    },
    'l1-19': {
      h: '2026 reality check',
      md: `The four query patterns gain a fifth workload: retro-hunting a stolen-credential window. When a "valid login" lands, Microsoft's 48-72-hour StealC/Amadey finding defines the search range — sign-ins, OAuth grants, inbox rules and MFA registrations from the exposure forward — and the pivot chain runs on identity fields (ASN, user-agent, session identifiers) more than host fields. Your reproducibility discipline is the differentiator: record query, index, time range and result count, because the retro-hunt will be re-run by three shifts and an auditor. Time-range discipline matters most when the clock started days before the alert fired.`,
    },
    'l1-20': {
      h: '2026 reality check',
      md: `May 5, 2025 changed your baseline: Outlook began requiring SPF, DKIM and DMARC for bulk senders over 5,000 messages per day, so "DMARC pass" is now the expected shape of legitimate bulk mail — and attackers respond by registering their own lookalike domains with textbook authentication, fueling the 46M+ business-email impersonation attacks in Microsoft's 2025-2026 reporting. The lesson's core verdict logic is untouched: authentication proves the sender owns the domain, not that the domain is yours. Display name, domain age and Reply-To are the evidence that still decides, and a genuine authentication failure now stands out more, not less.`,
    },
    'l1-21': {
      h: '2026 reality check',
      md: `OWASP's 2025 Top 10 release candidate promotes what your queue already shows: A03 Software Supply Chain Failures joins the list as fake-but-polished packages and AI-generated repositories — Lumma's distribution trick of choice — hunt developers through their dependencies. Your triage depth is unchanged: decode URLs, read response codes as testimony, refuse to close IDOR-shaped alerts as user error. Add the supply-chain shape: a build system pulling an unexpected new package is T1677 Poisoned Pipeline Execution territory, ATT&CK v18's headline addition. A WAF block still proves interest rather than safety, and a fresh dependency still proves nothing at all.`,
    },
    'l1-22': {
      h: '2026 reality check',
      md: `Know the 2026 leaderboard: CISA's AA24-109A advisory keeps Qilin and Akira at the top of the ransomware field into 2026, and the pre-encryption window this lesson teaches is where they are caught — credential access, deployment, then mass renames. The entry stage belongs to stealers: Lumma, disrupted May 21, 2025 and operational again within weeks, delivers fileless through fake-CAPTCHA ClickFix pages, which is why "no sample, no attachment" is now normal malware triage rather than an anomaly. The vssadmin-plus-mass-rename trifecta remains your signal; the dropper ahead of it increasingly never touches disk at all.`,
    },
    'l1-23': {
      h: '2026 reality check',
      md: `The prioritization hierarchy aged well: KEV held roughly 1,739 exploited-vulnerability entries by October 2026, and Verizon's 2025 DBIR puts exploitation at 20% of breaches, behind credential abuse at 22% — together explaining why your patch queue and your identity queue are the same war. Read the CVSS vector, chase KEV over raw score, and keep the honest-limits rule: a patch closes the vulnerability and evicts nobody. ATT&CK v18 added T1677 Poisoned Pipeline Execution, a reminder that CI/CD is now attack surface — vulnerability management expands from servers to build systems, and your alert questions follow it there.`,
    },
    'l1-24': {
      h: '2026 reality check',
      md: `This lesson became the front page. ATT&CK v19 gave voice phishing its own technique (T1566.004), Microsoft's 2025-2026 reporting found 93% of vishing calls kept victims on the line until compromise, and Resemble AI documented 1,567 verified deepfake incidents with $1.28B in documented losses across 2025 — the cloned-executive call is no longer hypothetical. The MFA-fatigue and SIM-swap log signatures you learned are unchanged, and the help desk remains the prime target: Scattered Spider's UK retail campaign was vishing plus MFA resets, ending in four arrests. Your report ritual — thank, capture, reset, revoke sessions, check inbox rules — is the whole defense.`,
    },
    'l1-25': {
      h: '2026 reality check',
      md: `Two pivot habits matured. Infrastructure migration is now a first-class pivot: after Lumma's May 2025 takedown, Trend Micro tracked it off Cloudflare onto Selectel, so your passive-DNS and hosting pivots should follow a family across providers, not just across domains. Provenance-checking joined the toolkit: AI-generated GitHub repositories with polished READMEs make "the source looks professional" worthless as a trust signal — account age, history breadth and two independent sources are the checks that survive. Defang everything, timestamp every lookup, and add one standing sweep to the runbook: is your domain's credential set circulating in stealer-log shops?`,
    },
    'l1-26': {
      h: '2026 reality check',
      md: `The samples got harder to detonate and less necessary to detonate. Fileless ClickFix delivery means there is often no file to submit — the behavior (user-pasted PowerShell, in-memory loading, an outbound session token) is the artifact, and EDR telemetry outranks the sandbox queue. Multi-engine hygiene survives intact: detection counts are votes, 1-of-71 on a fresh AI-generated loader repository means nothing in either direction, and a clean detonation is one data point, not a verdict. What you do differently: when the sandbox says there is nothing to detonate, route the case to behavior hunting and identity-log review instead of calling it clean.`,
    },
  },
  // --------------------------------------------------------
  // New lessons — topics that emerged after the core track
  // --------------------------------------------------------
  newLessons: [
    {
      id: 'l1u-01',
      title: 'The AI-shifted threat landscape: deepfake vishing, quishing and AI-written lures',
      mins: 16,
      objectives: [
        'Explain how generative AI changed lure volume, polish and delivery while leaving the grammar of social engineering unchanged.',
        'Triage a QR-code phishing (quishing) campaign: decode the QR safely, hunt the decoded domain and name the personal-device visibility gap.',
        'Recognize deepfake vishing and voice-phishing patterns, including help-desk MFA-reset pretexts, and the identity checks they demand.',
        'Use MITRE ATT&CK v19 AI techniques (T1682 Query Public AI Services, T1683 Generate Content, T1684 AI social engineering) as labels for observed activity.',
        'Identify the lure tells that survive AI polish: urgency without specifics, fresh lookalike domains and synthetic provenance.',
      ],
      sections: [
        {
          h: 'What actually changed — and what did not',
          md: `The grammar of social engineering is old — authority, urgency, secrecy, channel switching. What changed is the factory. Microsoft's Digital Defense Report for the 2025-2026 period counts **145M+ QR-code phishing (quishing) attempts**, finds **93% of vishing calls kept victims on the line until compromise**, and logs **46M+ business-email impersonation attacks**; Resemble AI's 2025 report documents **1,567 verified deepfake incidents with $1.28B in documented losses**. MITRE ATT&CK v19 (April 28, 2026) added the technique vocabulary: **T1682 Query Public AI Services**, **T1683 Generate Content** and **T1684** for AI-assisted social engineering, impersonation and email spoofing. What did not change: the triage loop, the chain habit, header analysis and evidence discipline. The lures are cheaper, faster and better written — which moves detection away from typos and tone, and toward behavior, geometry and provenance.`,
        },
        {
          h: 'Quishing: the QR-code lure',
          md: `A **quishing** email carries the URL inside a QR code rendered in an image or PDF attachment. The mail gateway's URL scanner has nothing to read — no link text, no href to rewrite, no detonation target — so the campaign passes controls that stop ordinary links, which is why Microsoft counted 145M+ attempts. The destination is engineered for the phone: people scan QR codes with the personal camera, so the lookalike sign-in page opens on a **personal device** where the corporate proxy, EDR and device-posture checks never see it. Your triage moves: extract the attachment and **decode the QR offline** in the sandbox or an image tool, record the decoded domain, WHOIS its age, hunt it across proxy and DNS for corporate clicks, and check gateway telemetry for who opened the attachment. Then write the honest sentence in the ticket: if the scan happened on a personal phone, the credential page was invisible to corporate telemetry — that is a coverage gap to document, not a clean result.`,
        },
        {
          h: 'Deepfake vishing and the help-desk problem',
          md: `Voice phishing has its own technique — **T1566.004 Spearphishing Voice** — and a measurable success rate: 93% of vishing calls kept the victim engaged until compromise, per Microsoft's 2025-2026 reporting. Two patterns dominate. The **cloned-executive call** targets finance: a voice that sounds like your CFO requests an urgent wire, backed by Resemble AI's 1,567 documented incidents and $1.28B in losses. The **help-desk pretext** targets identity: an attacker calls IT support, plays a locked-out executive in distress, and talks an agent into an MFA-method or password reset — Scattered Spider's UK retail campaign ran exactly this play, ending in four arrests on July 10, 2025. **The call is the payload**: no hash, no URL, no attachment. After any call-based report the SOC checks identity telemetry: MFA-method registrations, help-desk tickets that granted resets, new session geometry, and mailbox-rule changes. The defense is procedural — callback verification through a known channel and identity proofing that a phone call cannot fake.`,
        },
        {
          h: 'AI-written lures: the tells that remain',
          md: `Grammar-policing is dead. Generative AI writes flawless English in your company's actual terminology, because T1682 reconnaissance scrapes the web and LinkedIn first — the lure knows your product names, your org chart and your fiscal calendar. What still survives as evidence: **urgency without verifiable specifics** (a payment request with no vendor record), **request-and-channel mismatch** (credentials or money asked through a new portal or a new process), **freshly registered lookalike domains** (age, the evidence that never lies), and **synthetic provenance** — Lumma's distribution leaned on GitHub repositories with AI-generated READMEs, so "the repo looks professional" now proves nothing. Behavioral anchors do the sorting: who is asking, through which channel, for what — verified out of band through contact details you already own, never the ones inside the message or the call. Fluency is no longer evidence in either direction; geometry and provenance are.`,
        },
        {
          h: 'The Tier-1 workflow for AI-era lures',
          md: `The loop is the same loop — understand, enrich, verify, classify, act — with three new enrichment sources. **Understand**: AI-lure detections usually fire on mailbox telemetry or user reports, not signatures, so read what the user actually received and did. **Enrich**: decode the QR or expand the shortened link offline, WHOIS the decoded domain, read authentication results, and for voice events pull the help-desk ticket and the call-back record. **Verify**: sign-in geometry for anyone who clicked, scanned or called — ASN, user-agent, MFA-method changes. **Act**: purge, block, reset, revoke sessions, and run the two standing hunts — sweep the tenant for the decoded campaign domain, and sweep identity logs for MFA-method registrations in the window. Close with what remains unknown, especially the personal-device segment: a QR scanned on a phone your telemetry never touches is a stated gap, and documenting it is what makes the close defensible when the replay sign-in lands three days later.`,
        },
      ],
      tips: [
        'A QR code is a URL wearing a costume: extract the attachment, decode offline, and treat the decoded domain exactly as a suspicious link — age, hosting, TI — before anything else.',
        'Grammar is dead as a tell. Perfectly written urgency is the 2026 default; verify requests out of band through a known channel, never through the contact details inside the message or the call.',
        'Treat every help-desk reset request as an attack-surface decision: callback verification and manager confirmation are the only identity proof a phone call cannot fake.',
        'When a QR was scanned on a personal phone, write the coverage gap into the ticket — corporate telemetry cannot see that credential page, and the gap changes the response.',
        'Label what you observe with ATT&CK v19 — T1682 for AI-service reconnaissance, T1683 for generated content, T1684 for impersonation — so your escalation speaks the current standard.',
      ],
      worked: {
        scenario: 'A finance user reports an email from "the payroll platform" containing a PDF with a QR code and no links; the gateway passed it clean. Gateway campaign view shows 14 recipients and 3 PDF opens. One colleague admits scanning the code with a personal phone before reporting. You have the mail gateway, proxy, DNS and Entra sign-in logs.',
        steps: [
          { action: 'Pull the original .eml and read the authentication story', detail: 'Authentication-Results show spf pass, dkim pass, dmarc pass for payrol-portal[.]example — the sender owns that lookalike domain and configured it correctly. WHOIS puts registration at six days old. A full pass proves authenticity of the sending domain, not safety of the sender; the six-day age is the identity evidence.' },
          { action: 'Extract the PDF and decode the QR offline', detail: 'The sandbox image tooling decodes the QR to payrol-portal[.]example/login — the same lookalike domain, hosting on a budget provider, a page shaped like the corporate SSO. No URL ever existed in message text, which is exactly why the gateway verdict was clean.' },
          { action: 'Scope recipients and every interaction', detail: 'Gateway telemetry: 14 recipients, 3 corporate opens. The scanner admits the credential page was opened on a personal phone — you record that interaction as reported, not observed, and the phone-side credential submission as unknown. Scope includes what you cannot see, stated plainly.' },
          { action: 'Check identity geometry for the scanner and the openers', detail: 'Entra sign-in logs show no new sessions, no MFA-method changes and no new OAuth grants for any of the four involved users through 72 hours after the report. You hunt replay geometry — new ASN, new user-agent, no device registration — and find none. The quiet result is a finding about your search, not proof nothing happened.' },
          { action: 'Hunt the decoded domain fleet-wide', detail: 'Proxy and DNS retro-hunt over seven days show no corporate host touching payrol-portal[.]example beyond the campaign itself. You block the domain and the sender, purge the message from all 14 mailboxes, and add the domain to the standing campaign watch.' },
          { action: 'Respond within runbook authority and document the gap', detail: 'No password reset is forced without evidence, but you recommend it to the scanner and ask for the personal phone to be checked for saved credentials and autofill. The ticket records the personal-device segment as a telemetry gap and recommends passkey enrollment, which would have made the harvested password worthless.' },
        ],
        verdict: 'Contained true positive — a quishing campaign with a six-day-old lookalike domain, perfect authentication, and one personal-phone scan. Corporate evidence: the .eml headers, the decoded QR domain, the clean proxy and DNS retro-hunt, and clean identity geometry for all four users. What remains unknown is the phone-side segment: whether credentials were typed into the personal device, which corporate telemetry cannot observe. The ticket says exactly that, recommends reset plus passkey enrollment, and leaves the campaign watch in place — because the replay sign-in, if it comes, arrives within the 48-72 hour window.',
      },
      mistakes: [
        'Treating "no link in the message" as "nothing to investigate". The QR code is the link, embedded precisely where URL scanners cannot read it — extract and decode before believing a clean gateway verdict.',
        'Grammar-policing AI-written lures. Flawless English and correct company jargon are the 2026 default; fluency is evidence in neither direction, so verify requests out of band instead.',
        'Closing the case because corporate proxy shows no clicks. A QR scanned on a personal phone opens on a device your telemetry never touches — document the gap rather than recording a false clean.',
        'Reading the lookalike\'s passing SPF, DKIM and DMARC as a contradiction. Attackers configure authentication on their own domains; domain age and identity evidence decide, not the pass.',
        'Stopping at the password reset. Sessions, tokens and MFA methods survive a reset — revoke sessions and check MFA-method registrations before the ticket closes.',
        'Trusting the voice. A call that sounds like your CFO proves nothing; callback verification through a known channel is the only out-of-band check that holds against deepfakes.',
      ],
      practice: {
        guided: 'Re-walk the payroll-QR investigation and label each step with its triage-loop beat — understand, enrich, verify, classify, act. Then write the two-line ticket sentence that documents the personal-device visibility gap, and check it against the verdict paragraph for the words "reported, not observed".',
        challenge: 'A help-desk ticket shows an MFA-method change granted after a "CFO" phone call at 18:40, followed by a successful interactive sign-in from a new ASN an hour later. Without an answer key, write the ordered checks — MFA registration history, session geometry, mailbox rules, callback verification — and state the exact evidence that would flip this from suspicious to confirmed identity compromise.',
      },
      takeaway: 'The 2026 lure industrializes what you already know how to check: QR codes hide URLs from the gateway, deepfakes put the pretext on a phone call, and AI writes flawless copy in your own vocabulary. None of it changes the loop — decode the QR like a link, verify out of band, read sign-in geometry, check MFA-method changes, and document what your telemetry cannot see. Volume is their advantage; your discipline scales as fast as their tools.',
      killChain: ['Reconnaissance', 'Delivery'],
    },
    {
      id: 'l1u-02',
      title: "Infostealers and session-token theft: from stealer logs to 'valid login' alerts",
      mins: 18,
      objectives: [
        'Describe what an infostealer harvests — saved passwords, cookies and live session tokens — and how the malware-as-a-service economy prices the output.',
        'Explain how session-cookie replay (MITRE T1550.004) defeats MFA and why it produces a "valid login" alert instead of an attack alert.',
        'Recognize ClickFix-style fileless delivery — fake CAPTCHA pages and user-pasted commands — and why it defeats sample-based triage.',
        'Run the Tier-1 response to a suspected replay: geometry checks, session revocation before password reset, OAuth and inbox-rule review, delivery sweep.',
        'Apply the 48-72 hour post-theft intrusion window to define retro-hunt ranges and prioritize time-to-triage on identity alerts.',
      ],
      sections: [
        {
          h: 'The stealer economy in one page',
          md: `An **infostealer** is commodity malware with one job: harvest everything the browser holds — saved passwords, cookies, live session tokens, autofill data, sometimes crypto wallets — and ship it to a panel. **Lumma Stealer** has run as **malware-as-a-service since 2022**: the developer builds and services the tool, paying affiliates distribute it and keep the logs. Microsoft, Europol and the DOJ disrupted the operation on **May 21, 2025**, seizing its infrastructure — and Trend Micro reported it operational again by **July 22, 2025**, with hosting moved off Cloudflare to Selectel and distribution running through fileless fake-CAPTCHA "ClickFix" pages and AI-generated GitHub repositories. The output is a market, not a trophy: stealer logs sell for **$10-50 each** in bulk autoshops, and Microsoft's StealC/Amadey reporting shows follow-on intrusions frequently landing **within 48-72 hours** of theft. Your "valid login" alert is downstream of that market — which is why this lesson treats enrichment and speed as survival skills.`,
        },
        {
          h: 'What the stealer takes — and why MFA says "valid login"',
          md: `The mechanic, from first principles. When you sign in with password plus MFA, the identity provider hands the browser a **session token** — a cookie that says "this person is already authenticated." Every later request presents the token instead of repeating the login, which is why you are not challenged for MFA on every click. A stealer copies that token straight out of the browser while the session is live. The attacker then **replays** it from their own machine — MITRE ATT&CK **T1550.004 Web Session Cookie**, with Scattered Spider listed as a documented example user. The identity provider sees an authenticated session: password never typed, MFA never challenged, **every check passed with stolen material**. That is why the alert reads "successful interactive sign-in, MFA satisfied" — the safest-sounding alert in the queue. The tell is geometry, not authentication: a new ASN, a new user-agent, a country with no business relationship, no device registration. The crucial operational fact: **a password reset does not evict a stolen session — only token and session revocation does**.`,
        },
        {
          h: 'ClickFix: the fileless delivery the gateway never sees',
          md: `**ClickFix** is the delivery method behind most 2025-2026 stealer infections. A web page — a fake "verify you are human" CAPTCHA, a fake update prompt, a fake error fix — instructs the user to press Windows-R, paste a command, hit Enter. The user **executes the payload themselves**: no attachment to scan, no exploit to detect, and the parent process is the user's own shell. Then the stealer loads — often fileless, straight from memory or a script — harvests the browser stores, and exits. There is frequently **no file for the sandbox** — behavior outranks detonation. What the endpoint does show: Sysmon event 1 or 4688 command lines containing powershell, mshta or rundll32 with encoded payloads, followed by access to browser credential stores and an outbound session to a young domain. For Tier-1, a user report of "I pasted a command from a CAPTCHA page" is **delivery-stage evidence**: treat the endpoint as compromised, treat every browser identity on it as stolen, and start the identity retro-hunt immediately — the replay may already be scheduled.`,
        },
        {
          h: 'From log to intrusion: the 48-72 hour window',
          md: `Follow the stolen data through the market. Harvested logs land in affiliate panels, get aggregated, and reach autoshops where buyers filter by corporate domain — initial access brokers purchase promising sets outright. Microsoft's StealC/Amadey reporting puts the follow-on intrusion **48-72 hours** after theft, which converts an abstract risk into a concrete search range. The intrusion looks like this in identity logs: a session replay or fresh login that satisfies every check, then the quiet persistence moves — **OAuth grants** to new applications, **inbox rules** hiding in "RSS Feeds" or "Archive", occasionally an **MFA-method registration**. Tier-1 implications are direct. When you confirm credential exposure — a stealer on an endpoint, a phishing submission, a breach-feed hit — you have been handed the start of the retro-hunt window: query sign-ins, OAuth consents, inbox rules and MFA registrations from exposure forward, not from the alert backward. And time-to-triage on "valid login" alerts is now the metric that decides whether you observe the replay or only its aftermath.`,
        },
        {
          h: "The Tier-1 playbook for a 'valid login' that is not valid",
          md: `Run it in order. **One — read the geometry**: ASN, user-agent, country, device registration, MFA status; "MFA satisfied" plus an unfamiliar residential ASN is a replay profile. **Two — enrich the human**: role, prior tickets, recent phishing reports and whether the user's endpoints reported stealer behavior or ClickFix pastes recently. **Three — hunt the window**: sign-ins, OAuth grants, inbox rules and MFA registrations from the exposure timestamp forward. **Four — contain in the right order**: revoke all sessions and refresh tokens **first**, reset the password **second**, revoke new OAuth grants, delete inbox rules and re-register MFA only if method changes appeared — resetting alone leaves the stolen cookie working. **Five — sweep the delivery**: find the stealer or paste artifact on the endpoint and hunt the campaign domain across proxy, DNS and EDR retro for siblings. **Six — escalate** with exposure timestamp, replay geometry, persistence, fleet sweep results and the unknowns. The sentence that belongs in every such ticket: **authentication was genuine; the session was not.**`,
        },
      ],
      tips: [
        'A password reset does not evict a stolen session: revoke sessions and refresh tokens first, reset the password second — otherwise the cookie outlives the credential.',
        '"MFA satisfied" on the alert means the attacker replayed a token, not that the user was careful — the ASN, user-agent and device-registration geometry is the evidence.',
        'A user reporting they pasted a command from a "verify you are human" page is delivery-stage evidence: the endpoint is compromised and every browser identity on it is stolen.',
        'Retro-hunt from exposure forward, not from the alert backward — 48-72 hours is the reported window between credential theft and follow-on intrusion.',
        'Stealer logs are sold, not hoarded: sweep whether your corporate domains appear in log shops before the replay alert ever fires, and treat a hit as an exposure event.',
      ],
      worked: {
        scenario: 'An "impossible travel" alert fires on a senior accountant: Entra shows a successful interactive sign-in from a residential ASN in a country the company has no presence in, MFA satisfied, no device registration. EDR history shows the same user pasted a PowerShell command from a fake CAPTCHA page six days ago; that case was closed as "user training completed". You have identity, EDR and mail logs.',
        steps: [
          { action: 'Re-read the alert geometry before the title', detail: 'MFA satisfied plus a residential ASN in an unfamiliar country plus no device registration is the session-replay profile: the identity provider passed every check because the attacker presented stolen material. You treat the alert as a replay candidate rather than a travel anomaly, and you do not trust the user-agent string that claims Chrome on Windows.' },
          { action: 'Reopen the closed endpoint case', detail: 'The six-day-old EDR telemetry shows the pasted command — a ClickFix delivery — followed by browser credential-store access and an outbound session to a domain registered days earlier. The prior close stopped at the user-report stage and never hunted the follow-on, which is exactly the gap this alert is now filling.' },
          { action: 'Define the exposure window and retro-hunt the identity trail', detail: 'From the ClickFix timestamp forward: three sign-ins from two ASNs, one OAuth grant to a scheduling application consented 50 hours after exposure, and one inbox rule named "RSS Feeds" created 52 hours after exposure. The 48-72 hour StealC/Amadey window did its work; the closed endpoint case and the current replay alert are one incident.' },
          { action: 'Check token and MFA persistence', detail: 'No MFA-method changes — the replay never needed one — but the attacker sessions from the unfamiliar ASN are still live. Token theft without method changes is the quietest persistence pattern in the queue, and it confirms that containment must start with revocation rather than rotation.' },
          { action: 'Contain in runbook order', detail: 'You revoke all sessions and refresh tokens first, then reset the password, revoke the scheduling-app OAuth grant, delete the inbox rule, and request MFA re-registration as a precaution. The endpoint goes into EDR isolation pending re-image, because the stealer ran with unknown persistence beyond what telemetry captured.' },
          { action: 'Sweep the fleet for the delivery and the domain', detail: 'EDR retro-hunt for the pasted command line and the CAPTCHA domain finds two more hosts with identical paste behavior and browser-store access — both are added to the case, their sessions revoked and credentials reset, because the same affiliate bought or reused the same delivery infrastructure.' },
          { action: 'Classify, escalate and document the unknowns', detail: 'The package lists the exposure timestamp, the replay geometry, the OAuth and inbox-rule persistence, the fleet sweep results, and what remains unknown: what was read in the mailbox before containment, and whether the harvested credentials were resold. The classification is true positive identity compromise via session-token theft, and the ticket carries the sentence: authentication was genuine; the session was not.' },
        ],
        verdict: 'True positive — a ClickFix-delivered infostealer harvested the accountant\'s browser six days before a session-token replay landed as "impossible travel" with MFA satisfied. Evidence: the pasted-command EDR telemetry, the exposure-to-replay timeline inside the 48-72 hour window, the OAuth grant and "RSS Feeds" inbox rule, and live attacker sessions on an unfamiliar residential ASN. Containment followed the correct order — sessions revoked before reset — and the fleet sweep found two sibling hosts. What remains unknown: mailbox content accessed before containment and whether the credential set was resold, both handed to L2 with the exposure timestamp that defines their hunt range.',
      },
      mistakes: [
        'Treating "MFA satisfied" as reassurance. Session replay satisfies MFA with stolen material — the alert that reads safest is often the intrusion, and the geometry is the only honest verdict.',
        'Resetting the password and closing. The stolen cookie survives the reset; sessions and refresh tokens must be revoked first or the attacker keeps a valid login through your response.',
        'Re-closing the ClickFix report at the user-report stage. The pasted command was delivery-stage evidence; skipping the identity retro-hunt is how the replay lands days later as an unanswered alert.',
        'Scoping by endpoint only. The stealer\'s payload is identity — mailbox rules, OAuth grants and MFA methods are in scope even when the laptop looks clean after cleanup.',
        'Trusting the user-agent string. Replay tools present as ordinary browsers; the ASN, device-registration and behavior mismatch is the geometry that decides.',
        'Retro-hunting from the alert backward. The window opens at the exposure timestamp, which may sit days before the alert — searching from the alert forward misses the quiet persistence moves.',
      ],
      practice: {
        guided: 'Re-walk the accountant investigation and label each step as delivery evidence, identity-layer check or containment action. Then write the one-sentence containment-order rationale — why session revocation precedes the password reset — and compare it against the playbook section for the phrase "the cookie outlives the credential".',
        challenge: 'Audit logs show a help-desk MFA reset at 02:10 for a user who then signs in validly from a new ASN at 03:05, no device registered. Without an answer key, write the investigation order, name the two log sources that decide the case, and list the escalation package headers you would send within fifteen minutes.',
      },
      takeaway: 'The most dangerous alert of 2026 reads like a user having a good day: live session, MFA satisfied, no malware on disk. Your evidence moves to geometry — ASN, user-agent, device registration — and to the exposure window, because stolen credentials become intrusions within 48-72 hours. Revoke sessions before resetting passwords, sweep OAuth grants and inbox rules, treat pastes as delivery evidence. The authentication was genuine; the session was not.',
      killChain: ['Delivery', 'Command and Control', 'Actions on Objectives'],
    },
  ],

  // --------------------------------------------------------
  // Knowledge checks — 5 questions per new lesson
  // --------------------------------------------------------
  newQuiz: [
    {
      id: 'l1u-01',
      questions: [
        {
          q: 'A phishing email contains a PDF attachment with a QR code and no links, and the secure email gateway passes it clean. Why did the gateway miss it?',
          options: [
            'The QR code was generated with an encryption key the gateway cannot decrypt',
            'The destination URL lives inside the QR image, so there is no link text or href for the URL scanner to read',
            'The gateway only scans URLs for bulk senders delivering more than 5,000 messages per day',
            'The PDF was digitally signed by the attacker, which exempts attachments from URL scanning',
          ],
          answer: 1,
          explain: 'Quishing works by embedding the destination as a rendered image: there is no URL in message text for the scanner to extract, rewrite or detonate. That is exactly why Microsoft counted 145M+ QR-code phishing attempts in its 2025-2026 reporting — the lure is engineered around the control, not against it.',
          hint: 'Revisit the quishing section: the URL never exists as text, which is the entire point of the technique.',
        },
        {
          q: 'A user admits scanning a campaign QR code with a personal phone, and the decoded page was a credential-harvest lookalike. What is the most defensible note for the ticket?',
          options: [
            'The personal phone proves the campaign failed, because it left the corporate network before any payload executed',
            'The incident belongs to HR now, because the policy violation happened on a personal device',
            'No corporate telemetry covers the personal device, so the credential-page interaction is a documented visibility gap — record it as reported, not observed',
            'The phone session will appear in Entra sign-in logs within 72 hours, so the ticket can simply wait for the replay',
          ],
          answer: 2,
          explain: 'QR scans open on the personal camera, so the credential page is visited on a device the corporate proxy, EDR and device-posture checks never see. The honest ticket records the interaction as reported, states the telemetry gap, and recommends user-side actions — it never records a false clean.',
          hint: 'The lesson says a stated coverage gap is what makes the close defensible — find the exact wording.',
        },
        {
          q: 'Which pairing correctly matches the ATT&CK v19 additions to what they cover?',
          options: [
            'T1682 Web Session Cookie, T1683 Spearphishing Voice, and T1684 Poisoned Pipeline Execution',
            'T1682 and T1683 were v18 additions, and v19 added no AI techniques at all',
            'T1550.004 and T1566.004 are the v19 AI techniques, replacing the v18 set',
            'T1682 Query Public AI Services, T1683 Generate Content, and T1684 for AI-assisted social engineering, impersonation and email spoofing',
          ],
          answer: 3,
          explain: 'ATT&CK v19 (April 28, 2026) added the AI social-engineering vocabulary: T1682 (attackers querying public AI services for reconnaissance), T1683 (generating content) and T1684 (AI-assisted social engineering, impersonation and email spoofing). T1550.004 and T1566.004 are separate, pre-existing technique pages; T1677 is a v18 addition.',
          hint: 'The lesson labels lure reconnaissance and generated content with three technique numbers from one ATT&CK release.',
        },
        {
          q: 'A caller who sounds exactly like your CFO urgently asks finance to move funds and keep it quiet. The voice is a deepfake clone. Which control actually holds?',
          options: [
            'Callback verification through contact details the company already owns, before any money moves',
            'Asking the caller a security question whose answer is available on LinkedIn',
            'Listening carefully for robotic artifacts in the audio quality',
            'Checking that the caller ID matches the CFO\'s known phone number',
          ],
          answer: 0,
          explain: 'The only control that survives voice cloning is out-of-band verification through a known channel — never the contact details supplied inside the call. Deepfake quality defeated audio inspection, cloned or spoofed caller IDs defeat number checks, and T1682 reconnaissance scrapes exactly the personal details security questions rely on.',
          hint: 'The help-desk section names the one identity proof a phone call cannot fake.',
        },
        {
          q: 'AI-written lures use your company\'s real terminology with flawless grammar. Which tell still sorts them at triage?',
          options: [
            'Urgency without verifiable specifics, riding on a freshly registered lookalike domain',
            'Perfect grammar and correct jargon, which AI tools still cannot produce reliably',
            'A Reply-To header, which AI-generated campaigns never bother to set',
            'The absence of fiscal-calendar terminology, since AI cannot scrape annual reports',
          ],
          answer: 0,
          explain: 'Grammar-policing is dead — fluency is evidence in neither direction. What survives: urgency that has no vendor record, request-and-channel mismatch, and domain age — WHOIS creation date does the most work, which is why the lesson calls the fresh lookalike domain the evidence that never lies.',
          hint: 'Look for the section title that says "the tells that remain" — then check which ones involve behavior versus writing quality.',
        },
      ],
    },
    {
      id: 'l1u-02',
      questions: [
        {
          q: 'An alert shows a successful interactive sign-in with MFA satisfied from an unfamiliar residential ASN, no device registration. Why does session-token theft fit this picture?',
          options: [
            'Because the attacker brute-forced the MFA challenge in real time during the sign-in',
            'Because MFA-satisfied alerts only ever fire for the legitimate user\'s own registered devices',
            'Because residential ASNs bypass the identity provider and authenticate directly against the mailbox',
            'Because a replayed session token is presented as an already-authenticated session — no password typed, no MFA challenged, every check passed with stolen material',
          ],
          answer: 3,
          explain: 'This is MITRE T1550.004, Web Session Cookie: the stealer copied the browser\'s session token while the session was live, and replaying it satisfies every authentication check because the token itself says "already authenticated." The tell is geometry — new ASN, new user-agent, no device registration — not authentication results.',
          hint: 'Revisit "What the stealer takes": the token tells the provider this person is already signed in.',
        },
        {
          q: 'You have confirmed a session-token replay on an executive account. Which containment order is correct?',
          options: [
            'Reset the password first, then revoke sessions and refresh tokens',
            'Revoke all sessions and refresh tokens first, then reset the password',
            'Reset the password only — live tokens expire within minutes anyway',
            'Isolate the endpoint and wait for the tokens to age out before touching the identity layer',
          ],
          answer: 1,
          explain: 'The stolen cookie keeps authenticating until it is revoked — a password reset invalidates the password, not the session. Revoking sessions and refresh tokens first evicts the attacker; resetting second closes the door behind them. The lesson\'s sentence: the cookie outlives the credential unless revocation comes first.',
          hint: 'The playbook section names the order explicitly in step four.',
        },
        {
          q: 'A user reports pasting a PowerShell command from a fake "verify you are human" CAPTCHA page into the Run dialog. What is the correct Tier-1 assessment?',
          options: [
            'Delivery-stage evidence: the endpoint is compromised and every browser identity on it should be treated as stolen',
            'A user-education failure only, since nothing was downloaded and no executable file was created',
            'A false positive, because pasted text cannot execute malware on a patched endpoint',
            'Evidence of exploitation, because the CAPTCHA page must have contained a browser exploit',
          ],
          answer: 0,
          explain: 'This is ClickFix: the user executes the payload themselves, so there is no attachment and often no file at all — fileless delivery. The endpoint is compromised and, more importantly for the next 48-72 hours, every browser credential, cookie and session token on it is stolen. The identity retro-hunt starts immediately.',
          hint: 'The lesson calls this fileless delivery the gateway never sees — and says what the user did is delivery-stage evidence.',
        },
        {
          q: 'Microsoft\'s StealC/Amadey reporting defines a window between credential theft and follow-on intrusion. How does it shape your retro-hunt?',
          options: [
            'Search from the alert timestamp backward, because credential exposure always follows the first alert',
            'Hunt only the endpoint, because the identity layer is outside the window the reporting describes',
            'Search from the exposure timestamp forward for sign-ins, OAuth grants, inbox rules and MFA registrations — intrusions frequently land within 48-72 hours of theft',
            'Wait 48-72 hours after the alert before hunting, so the attacker has finished their moves',
          ],
          answer: 2,
          explain: 'The reported 48-72 hour window runs from theft to intrusion, which means it opens at the exposure timestamp — a ClickFix paste, a phishing submission, a stealer detection — not at the alert. The retro-hunt covers sign-ins, OAuth consents, inbox rules and MFA registrations from exposure forward.',
          hint: 'The exposure timestamp is the anchor; the alert is just where the window finally became visible.',
        },
        {
          q: 'Why is a password reset insufficient on its own after a harvested session token?',
          options: [
            'Because the token is stored in the identity provider\'s cloud and cannot be revoked by anyone',
            'Because the reset invalidates the password, not the live session — the stolen cookie keeps authenticating until sessions and refresh tokens are revoked',
            'Because the reset forces the attacker to switch to MFA-fatigue attacks, which are harmless',
            'Because tokens are cryptographically bound to the device that created them and die on any other machine',
          ],
          answer: 1,
          explain: 'The session token answers "is this person already authenticated?" — it is never re-checked against the password. Replayed from the attacker\'s machine it keeps working across password resets until sessions and refresh tokens are revoked. Device binding is exactly what replay defeats, which is why T1550.004 bypasses MFA entirely.',
          hint: 'Connect the mechanic section to the playbook: what does the cookie say, and when does it stop saying it?',
        },
      ],
    },
  ],

  // --------------------------------------------------------
  // Module assessment — spans both new lessons
  // --------------------------------------------------------
  newRewind: {
    id: 'soc101-m15',
    questions: [
      {
        q: 'Which pairing of MITRE technique to observed behavior is correct for the 2026 lure-and-theft chain?',
        options: [
          'T1566.004 — Spearphishing Voice; T1550.004 — Web Session Cookie replay',
          'T1566.004 — QR-code phishing; T1550.004 — AI content generation',
          'T1683 — session-token replay; T1550.004 — vishing and voice cloning',
          'T1550.004 — Poisoned Pipeline Execution; T1566.004 — help-desk MFA resets',
        ],
        answer: 0,
        explain: 'The verified technique pages are T1566.004 for voice phishing (ATT&CK v19 put the phone call on the Delivery page) and T1550.004 for Web Session Cookie replay — the mechanism behind "valid login, MFA satisfied" alerts. T1683 covers AI content generation; T1677 is Poisoned Pipeline Execution from v18.',
        hint: 'One technique is about the voice on the phone; the other is about the cookie in the browser.',
      },
      {
        q: 'A QR campaign\'s decoded domain was registered six days ago, and its SPF, DKIM and DMARC all pass. What is the correct verdict logic?',
          options: [
            'The authentication passes prove the campaign is a legitimate payroll platform',
            'A full authentication pass cannot occur on a domain registered only six days ago',
            'The passes prove only that the sender owns the lookalike domain — domain age and identity evidence decide, and six days is hostile',
            'Only DMARC failures matter for QR campaigns, since the QR bypasses SPF and DKIM',
          ],
          answer: 2,
        explain: 'Attackers register their own lookalike domains and configure textbook authentication — Microsoft counted 46M+ business-email impersonation attacks riding on exactly that. The pass proves domain ownership, not legitimacy; the six-day WHOIS age is the identity evidence, and it points one way.',
        hint: 'The l1-20 lesson taught this first: authentication proves the sender owns the domain, not that the domain is yours.',
      },
      {
        q: 'Microsoft\'s 2025-2026 reporting found 93% of vishing calls kept victims on the line until compromise. What belongs in the SOC response to any call-based report?',
          options: [
            'Ask the victim to forward the call recording to the SOC for voice analysis',
            'Check only the mail gateway for messages from the caller\'s phone number',
            'Close the ticket as informational, since voice calls leave no logs for the SOC to check',
            'Check MFA-method registrations, help-desk reset tickets and new session geometry for the affected user',
          ],
          answer: 3,
        explain: 'The call is the payload: no hash, no URL, no attachment — the damage happens in identity telemetry. MFA-method registrations, help-desk tickets that granted resets and new session geometry are where a voice-phishing compromise shows up, which is why the help desk is treated as a privileged endpoint.',
        hint: 'The lesson says the call is the payload — so ask where a successful call would leave evidence.',
      },
      {
        q: 'Lumma Stealer was disrupted by Microsoft, Europol and the DOJ on May 21, 2025, and Trend Micro reported it operational again by July 22, 2025. What is the durable Tier-1 lesson?',
        options: [
          'Takedowns end a malware family permanently, so its watchlist entries can be retired',
          '"Contained" always carries a watch question: which tripwires catch the infrastructure when it returns?',
          'The disruption proves stolen logs were encrypted and therefore unreadable by buyers',
          'Disruptions only ever move delivery from email attachments to SMS messages',
        ],
        answer: 1,
        explain: 'Lumma returned within weeks — hosting moved off Cloudflare to Selectel, delivery shifted to fileless ClickFix pages and AI-generated GitHub repositories, and the MaaS operation continued. Every "contained" verdict now includes a recurrence tripwire: post-takedown watchpoints for panel patterns, hosting pivots and delivery shapes.',
        hint: 'The l1-13 reality check named this: recovery criteria include the answer to which tripwires catch it coming back.',
      },
      {
        q: 'A ClickFix paste was reported Monday. Wednesday, a "valid login, MFA satisfied" alert fires for the same user from a new residential ASN with no device registration. What happened, and what comes first?',
        options: [
          'Session-token replay inside the 48-72 hour window — revoke sessions and refresh tokens before resetting the password',
          'Password spraying against the account — reset the password first and close the ticket',
          'A benign VPN overlap on travel — classify benign true positive and tune the rule',
          'MFA-fatigue push bombing — block the caller\'s phone number and close the ticket',
        ],
        answer: 0,
        explain: 'The Monday paste was delivery-stage evidence; the Wednesday alert is the replay that the 48-72 hour StealC/Amadey window predicts. Containment order matters: sessions and refresh tokens revoked first — the cookie outlives the credential — then password reset, then OAuth grants, inbox rules and MFA registrations reviewed from exposure forward.',
        hint: 'Connect both lessons: the pasted command is delivery, the valid login is the payload, and revocation beats rotation.',
      },
    ],
  },

  // --------------------------------------------------------
  // Closing module — slots the new lessons into the navigator
  // --------------------------------------------------------
  newModule: {
    id: 'soc101-m15',
    title: 'The 2026 Threat Landscape',
    blurb: 'What changed after the core course was written: AI-written lures, QR-code phishing and deepfake vishing at industrial scale, and the infostealer pipeline that turns harvested browsers into "valid login" intrusions within 48-72 hours — plus the Tier-1 workflow updates each demands.',
    lessonIds: ['l1u-01', 'l1u-02'],
    lab: lab('L1', 'guided', ['phishing', 'auth-anomalies'], 'standard', 'standard', 'academy-lab:soc101-m15'),
    labTitle: 'Work a QR-lure report into a session-replay investigation',
  },

  // --------------------------------------------------------
  // Real sources actually opened during research
  // --------------------------------------------------------
  sources: [
    'https://attack.mitre.org/',
    'https://attack.mitre.org/techniques/T1566/004/',
    'https://attack.mitre.org/techniques/T1550/004/',
    'https://csrc.nist.gov/pubs/sp/800/61/r3/final',
    'https://top10.owasp.org/2025',
    'https://www.cisa.gov/news-events/cyber-advisories/aa24-109a',
    'https://www.rfc-editor.org/rfc/rfc9849',
    'https://www.verizon.com/business/resources/reports/dbir/',
    'https://www.microsoft.com/en-us/security/security-insider/intelligence-reports',
    'https://www.microsoft.com/en-us/security/blog',
  ],
}
