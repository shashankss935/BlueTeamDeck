// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · SOC-201
// (Incident Investigation and Analysis)
//
// Researched Nov 2026 against primary reporting: Microsoft's
// Storm-2372 device-code phishing blog (Feb 13 2025) and its
// AI-enabled device-code phishing follow-up (Apr 6 2026),
// Mandiant/Google Cloud's Salesloft Drift OAuth breach
// reporting (Aug 2025), MSRC's ToolShell SharePoint guidance
// (Jul 19 2025) with ATT&CK campaign C0058, the Lumma Stealer
// disruption-and-resurgence cycle (Mar-Jul 2025), Trend Micro's
// AMOS Atomic Stealer reporting (Sep 4 2025), ATT&CK v18
// (Oct 28 2025), Chainalysis 2026 ransomware data, FBI IC3 2025
// losses and the deepfake fraud record (Arup via CNN; Resemble
// AI 2025). Sources listed at the bottom — all actually opened.
// ============================================================
import type { TrackUpgrade } from './types'
import type { TrackLesson } from '../academy-types'
import type { QuizBankEntry } from '../academy-quiz-types'
import type { TrainingSelection } from '../training/types'

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
  pathId?: string,
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [], pathId })

export const SOC201_UPGRADE: TrackUpgrade = {
  trackCode: 'SOC-201',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing SOC-201 lesson
  // --------------------------------------------------------
  currency: {
    'l2-01': {
      h: '2026 reality check',
      md: `The ToolShell SharePoint wave (CVE-2025-53770/53771, MSRC guidance July 19 2025, tracked as ATT&CK campaign C0058) is your Sysmon discipline on a server: the exploit runs inside **w3wp.exe**, so the parent-child baseline must accept a web worker spawning \`cmd\`, \`powershell\` or certutil-shaped processes, and the payload lands as **spinstall0.aspx** in SharePoint layout paths, not a user profile. With machine keys stolen, forged ViewState is live traffic — so post-patch you verify key rotation actually happened before you clear a host. Sysmon coverage on internet-facing IIS servers is now a standard L2 ask-for-evidence line, not an enhancement request.`,
    },
    'l2-02': {
      h: '2026 reality check',
      md: `macOS moved into the stealer mainstream: Trend Micro's September 4 2025 reporting documents **AMOS (Atomic Stealer)** distributed through cracked-software sites with a **ClickFix-style** lure — the victim pastes an attacker command into Terminal themselves — followed by **LaunchDaemon** persistence. That reshapes Mac casework: the process tree starts with a legitimate shell running a pasted one-liner (nothing for mail gateway logs to catch), persistence lives in /Library/LaunchDaemons, and the payout is browser passwords, cookies and session tokens. An L2 investigator now treats a Mac with a freshly created LaunchDaemon and a user-reported "I ran something" as a full session-theft case, investigated with the token-abuse method in the new identity lessons.`,
    },
    'l2-03': {
      h: '2026 reality check',
      md: `The identity wave changed what network evidence can prove. In the Salesloft Drift breach (Mandiant, August 2025), UNC6395 replayed stolen OAuth tokens against hundreds of Salesforce instances — every packet legitimate, TLS to first-party endpoints, nothing beacon-shaped for your conn.log math to catch. The decisive metadata for this class is **which ASN and JA3 the API traffic originates from** versus the customer's own token use, joined to OAuth grant and sign-in logs. When the "browser" behind a session is a hosting-ASN script client, network evidence closes the case that payload inspection never could — the beacon lesson survives, but it now shares the toolkit with API-traffic attribution.`,
    },
    'l2-04': {
      h: '2026 reality check',
      md: `ATT&CK v18 (October 28 2025) restructured the standard: technique-level detections were replaced by **Detection Strategies (691 in Enterprise) and Analytics (1,739)**, and **Data Sources were deprecated** — any coverage map or Navigator layer parsing those fields silently lost its feed. The identity wave re-tested mapping discipline in the same year: MFA push bombing is **T1621**, session-cookie replay **T1550.004**, cookie theft **T1539**, and device-code phishing rides **T1566.002 Spearphishing Link** — there is no dedicated device-code technique id, so map the behavior honestly. Version churn should change your dashboards, never your conclusions; that is the lesson the migration sprint teaches.`,
    },
    'l2-05': {
      h: '2026 reality check',
      md: `The Lumma cycle is the year's lesson in disruption assessment. Microsoft DCU's action logged roughly **394,000 infected machines (March 16-May 16 2025)** and about 2,300 domains seized — and the service was back within weeks (July 2025) with fileless ClickFix delivery on Russian hosting. The operational consequence: MaaS "takedown" reporting is a watchpoint, not a resolution. Publish the falsifiable prediction ("Lumma operational on new infrastructure within a quarter"), track affiliate re-hiring, and keep detection anchored to behavior — ClickFix process trees, not the seized indicator list, which was dead on arrival. Your PIR set should carry one standing disruption-resilience question per tracked service.`,
    },
    'l2-06': {
      h: '2026 reality check',
      md: `Lumma's 2025 numbers reset the infostealer baseline: ~394,000 infections in two months feeding ~2,300 domains, a disruption that erased the panels but not the affiliate demand, and a July 2025 return delivered **fileless** via ClickFix lures. Triage consequences: your family call rests on behavior — browser-credential harvesting plus stealer-class TLS fingerprints — because hashes churn per-customer; the delivery chain now starts with the user pasting into Win+R or Terminal, so the first artifact is a process tree, not an attachment; and every stolen-session case you close has a supply chain behind it — someone is buying that victim's tokens. Family recognition is behavior recognition first.`,
    },
    'l2-07': {
      h: '2026 reality check',
      md: `Storm-2372's device-code phishing (Microsoft, Feb 13 2025, active since Aug 2024) made 2025 casework darker: Teams-meeting and WhatsApp lures, tokens redeemed on attacker infrastructure, and stolen **Microsoft Authentication Broker** tokens used to register devices and reach **PRT** access — persistence that survives password resets. Microsoft's April 2026 follow-up documents an AI-enabled kit (**EvilTokens** PhaaS) generating codes dynamically to defeat the 15-minute expiry and polling from Railway.com nodes. Playbook update: hunt device-code completions (the **errorCode 50199** correlation pattern), treat new device registrations as installation evidence, and evict with **revokeSignInSessions** plus Conditional Access blocking the device code flow — the two mitigations Microsoft names.`,
    },
    'l2-08': {
      h: '2026 reality check',
      md: `August 2025's Salesloft Drift breach made third-party OAuth a first-class cloud-monitoring citizen: UNC6395 (Mandiant/Google) stole Drift's OAuth tokens and used them to access hundreds of Salesforce instances, then hunted CRM objects for secrets — AWS **AKIA keys**, Snowflake credentials — that sales workflows had pasted into notes and cases. Your monitoring never watched that grant because it was a sanctioned integration. What changes: inventory OAuth grants by *scope and blast radius*, alert on anomalous bulk API reads per integration, and treat the CRM as the secrets store it actually is. The audit question for every sanctioned connector is now the attacker's question: what could this token read in bulk?`,
    },
    'l2-09': {
      h: '2026 reality check',
      md: `ToolShell (CVE-2025-53770/53771) compressed the patch-to-pwned interval to hours: MSRC's guidance landed July 19 2025 with internet-facing SharePoint farms already webshelled (**spinstall0.aspx**) and their **machine keys** stolen — meaning decryption and forgery kept working even after patching. The responder-specific lesson: an emergency patch is containment of the *next* compromise, not eradication of the *current* one. Pair every emergency deployment with a compromise-assessment checklist — webshells in layout paths, w3wp process anomalies, key rotation verified in evidence — and use the ATT&CK campaign record **C0058** as a scope template written by people who watched the wave land.`,
    },
    'l2-10': {
      h: '2026 reality check',
      md: `Token-centric access broke the classic rebuild-and-reset loop. Device-code phishing victims hold no malware to reimage away: the attacker's access is a **refresh token, a registered device and a PRT**, so eradication means revokeSignInSessions, credential reset, MFA re-enrollment, deleting the Entra-registered device and verifying a Conditional Access block on the device code flow — miss the device and the PRT re-enters like a Run key for the cloud. Microsoft's 2025-2026 guidance is explicit that session revocation accompanies every credential reset. Your recovery checklist gained a cloud half, checked with the same discipline as the disk half, and its evidence lives in Entra, not in your endpoint agent.`,
    },
    'l2-11': {
      h: '2026 reality check',
      md: `2026 added a stakeholder-communication problem you must document: instructions that arrive with a trusted face and voice. The Arup deepfake fraud (Hong Kong police, reported January 2024) moved **HK$200M (~US$25.6M) across 15 transfers** after a video call with a deepfaked CFO; Resemble AI counted **1,567 verified deepfake incidents and $1.28B documented losses in 2025**. For your reports: record *how* payment instructions were verified (callback to a number on file, dual approval) as timeline facts, state plainly that a synthetic-fraud case may have no technical compromise at all, and brief executives that "I saw them on the call" is not authentication — the verification record is.`,
    },
    'l2-12': {
      h: '2026 reality check',
      md: `FBI IC3's 2025 annual report (published April 2026) tallies **~$21B in reported losses with BEC above $3B** — and money-loss cases run on a clock your methodology must respect: the wire recall window is hours, while your evidence discipline wants days. The method answer is parallelism, documented as such: bank and finance contact launches at confirmation, not after analysis completes; the timeline stays in event time so the recall attempt and the audit-log pull land at their true moments; the proven/suspected split stays strict when the money is unrecoverable and legal is reading. Same methodology, applied to a case where a day of tidy analysis costs seven figures.`,
    },
    'l2-13': {
      h: '2026 reality check',
      md: `Cloud persistence joined the triad. Storm-2372's kit used stolen **Microsoft Authentication Broker** tokens to register attacker devices in Entra and obtain **PRTs** — a persistence mechanism with no Run key, no service and no scheduled task, which is exactly why a host-only sweep misses it. Your 2026 persistence checklist adds the identity plane: new Entra device registrations (especially Authentication Broker origin), added registered owners, and PRT issuance on devices nobody owns; eradication deletes the device object, not just the endpoint. Run keys, services, tasks — and now device registrations. A suspicious-execution timeline that stops at the host is an incomplete timeline.`,
    },
    'l2-14': {
      h: '2026 reality check',
      md: `The 2025-2026 market pushes the Diamond's adversary vertex to its honest limit: what hit you is usually a *customer* of a kit — EvilTokens PhaaS, Lumma's affiliate base — whose developer may never touch your estate. The Pyramid of Pain consequences are concrete: Lumma returned from a ~2,300-domain takedown within weeks and now ships fileless via ClickFix, so hashes and domains are the cheap indicators, while the *behavior* — user-pasted one-liners, device-code completions, session-cookie replay — sits higher up the pyramid and survives rebranding. Attribute to the kit and its operator separately, and spend blocking effort on the TTPs that outlive the infrastructure.`,
    },
    'l2-15': {
      h: '2026 reality check',
      md: `Fileless ClickFix delivery (Lumma's July 2025 return) and server-side ToolShell both shrank disk artifacts, so the artifact lesson became "know where the trace still lands". ClickFix leaves shell history on the paste, prefetch and Amcache entries for in-memory-loaded utilities, and a process tree with a user-launched terminal at its root; ToolShell leaves the **spinstall0.aspx** file in IIS layout paths. On the identity side, Authentication Broker abuse leaves evidence no disk triage shows: Entra device-registration records and PRT issuance. Your artifact sweep now ends with a pivot off-box — what did this *identity* register, and what did this *server* host — because the file that proves the case may live in a directory, not a filesystem.`,
    },
    'l2-16': {
      h: '2026 reality check',
      md: `The 2026 version of the erased trail is evidence *never written*: EvilTokens polls device-code redemptions from Railway.com nodes and hijacks clipboards, Lumma loads fileless, and a takedown erases the attacker's infrastructure for you — the ~2,300 seized Lumma domains vanished, then reappeared rebranded. The L2 counter: build the timeline from records the attacker cannot reach — Entra sign-in and audit logs, gateway TLS metadata, bank records — and treat "no endpoint artifacts" as a finding to explain, not a clean bill. Microsoft's April 2026 reporting even hands you a canary: the **errorCode 50199** correlation pattern persists in cloud logs long after the phishing node is gone.`,
    },
    'l2-17': {
      h: '2026 reality check',
      md: `Token abuse made memory the credential store worth imaging. A **PRT** and its session material live in CloudAP memory; the infostealer-harvested cookies that powered 2025's replay wave exist nowhere on disk; and Lumma's fileless ClickFix delivery means the stealer itself may never produce an imageable file. Your triage image now answers identity questions: what tokens and cloud sessions does this endpoint hold, and is any process presenting itself as the Microsoft Authentication Broker? For an AiTM or device-code case, memory plus the Entra sign-in log is the complete evidence pair — disk-only forensics reports a clean machine while the attacker is reading the mailbox.`,
    },
    'l2-18': {
      h: '2026 reality check',
      md: `The money got bigger and the costume got better. FBI IC3's 2025 report (April 2026) logs **~$21B in reported losses, BEC over $3B**, and Resemble AI verified **1,567 deepfake incidents with $1.28B documented losses in 2025** — headlined by Arup: HK$200M (~US$25.6M), 15 transfers, a video call with a deepfaked CFO. Your casework change: the mailbox may be entirely innocent — pure synthetic fraud — so the investigation pivots on *verification records*: who confirmed the request, through what channel, at what time. Callback-to-a-number-on-file evidence is now as central to your verdict as New-InboxRule, and the new deepfake-fraud lesson runs the full playbook.`,
    },
    'l2-19': {
      h: '2026 reality check',
      md: `Chainalysis' 2026 data reframes the threat: 2025 on-chain ransomware payments fell to **~$820M (down 8% YoY)**, yet claimed attacks rose ~50% — the most active year on record — with the median payment up to **~$59,556**, roughly **28% of victims paying**, and the ecosystem fragmented into **~85 groups**. Read that as an L2: more attacks, smaller demands, harder strain identification, and a playbook that runs more often on mid-market cases with extortion pressure engineered to skip negotiation. The M&S incident (attributed to Scattered Spider) is the template for the help-desk-driven entry your playbook's first hour must now anticipate: isolate, preserve, identify — and assume social engineering is the entry vector until proven otherwise.`,
    },
    'l2-20': {
      h: '2026 reality check',
      md: `Scattered Spider's 2025 campaign against M&S sharpened the compromise-first rule: attribution points to outsiders — social-engineering help desks and impersonating employees — not a malicious insider, yet the case runs entirely on insider-threat tradecraft. Your HR-collaborative casework gains a verification twist: the "employee" whose help-desk reset opened the door may never have been the person typing. 2026 practice: confirm the human behind privileged requests through HR-of-record identity checks before writing insider language, treat impersonation-of-staff as an external-actor pattern that produces insider-shaped telemetry, and keep no-tipping-off discipline intact while you separate a victimized employee from a weaponized identity.`,
    },
    'l2-21': {
      h: '2026 reality check',
      md: `Quantifying "what left" moved partly off the endpoint. In the Salesloft Drift breach (August 2025), UNC6395's collection was API access at SaaS scale — hundreds of Salesforce instances read with stolen OAuth tokens, hunting **AKIA keys and Snowflake credentials** hidden in CRM objects. No host was involved and DLP saw nothing; your exfil math now includes audit-log-derived read volume per integration, per object and per token. The honest unknown is unchanged — access is not exfiltration — but with token-based access the audit trail is often the *only* counter, and it is a good one when grant scope, read volume and the compromise window are all logged. Quantify from the platform's evidence, not the endpoint's absence.`,
    },
    'l2-22': {
      h: '2026 reality check',
      md: `The tooling you meet at initial access in 2026 is increasingly a kit, not a framework: the EvilTokens PhaaS generates device codes dynamically and polls from Railway.com nodes, and Lumma's post-takedown build ships fileless via ClickFix. And once inside, the Drift breach showed the control-channel economics shifting to OAuth tokens — a valid token to a first-party API is a command channel your beacon math will never see. Kit recognition is behavioral: device-code completion patterns (Microsoft's April 2026 reporting anchors them with **errorCode 50199**), clipboard-hijack traces, user-pasted commands. Keep your Cobalt Strike and Sliver fluency — but 2026's most consequential sessions may show no framework fingerprint at all.`,
    },
    'l2-23': {
      h: '2026 reality check',
      md: `Infrastructure got more disposable in both directions. Lumma's ~2,300 seized domains were replaced within weeks on Russian hosting, and the EvilTokens kit polls device-code redemptions through **Railway.com** deployment nodes — commodity PaaS that scales down as fast as it scales up. L2 practice: pivot on infrastructure *traits* (fresh domains, PaaS egress, hosting ASNs) rather than seized lists, correlate the April 2026 errorCode 50199 pattern to find the polling behavior, and expect your blocking strategy to age badly. The ASN view from this lesson remains the durable tool: the infrastructure churns weekly, but the hosting decisions that make kits cheap stay legible.`,
    },
    'l2-24': {
      h: '2026 reality check',
      md: `The 2026 wave added standing patterns to your repertoire: device-code completions correlated in Entra sign-in logs (including the **errorCode 50199** pattern from Microsoft's April 2026 reporting), new Entra device registrations filtered to Authentication Broker origin, OAuth grant enumeration by scope and blast radius (the Drift lesson), and the ClickFix process shape — a user-launched terminal or Win+R spawning a pasted one-liner — as the by-behavior hunt that survives Lumma's hash churn. FBI IC3's ~$21B 2025 loss tally is the caseload forecast: identity and fraud queries are first-class citizens of the five-pattern method now, hunted with the same UTC-window and ingestion-gap discipline as everything else.`,
    },
  },

  // --------------------------------------------------------
  // New lessons — topics that emerged after the core curriculum
  // --------------------------------------------------------
  newLessons: [
    // --------------------------------------------------------
    {
      id: 'l2u-01',
      title: 'AiTM kits, MFA fatigue and token abuse: the full investigation',
      mins: 18,
      objectives: [
        'Classify a suspicious Entra session into AiTM replay, MFA fatigue or device-code redemption using authentication requirement, authentication method, device detail and error-code evidence.',
        'Investigate device-code phishing end to end: recognize the Storm-2372 and EvilTokens kit patterns, enumerate device registrations and PRT issuance, and map delivery to T1566.002.',
        'Scope token abuse by enumerating OAuth grants, session activity and mailbox or file audit evidence, and separate consent phishing from token theft.',
        'Execute token-centric eviction in the correct order: revoke sessions and tokens, reset, re-enroll, delete registered devices, purge grants — then verify no post-revocation access.',
        'Translate findings into controls: Conditional Access blocks on the device code flow, number matching and phishing-resistant MFA for the targeted population.',
      ],
      sections: [
        {
          h: 'The 2025-2026 identity wave: three ways to own a session',
          md: `Modern identity attacks rarely beat MFA — they route around it, and 2025-2026 produced three routes you must be able to investigate. **AiTM reverse-proxy kits** (Evilginx-class) sit between the user and the real login page: password and MFA both succeed against the genuine site, and the kit walks away with the **session token**, making replay trivial (**T1550.004** Web Session Cookie use, **T1539** Steal Web Session Cookie). **MFA fatigue** (**T1621** MFA Request Generation) spams approval prompts until a pressured user taps approve. **Device-code phishing** skips the password field entirely — the user approves a code on a real Microsoft page while the attacker redeems it on their own machine. All three end the same way: a valid token used from infrastructure you have never seen. That is why this lesson teaches the investigation, not just the lures — the evidence converges in Entra regardless of which kit delivered it.`,
        },
        {
          h: 'Device-code phishing: the kit that never asks for a password',
          md: `The device code flow exists for keyboardless devices; **Storm-2372** (Microsoft, February 13 2025, active since August 2024) weaponized it with Teams-meeting and WhatsApp lures: "join this meeting, enter the code to authenticate." The user types the code into the *real* Microsoft page — no credential is phished, MFA passes — while the attacker's machine polls with the same code and receives the tokens. Worse, kits abuse the **Microsoft Authentication Broker** to register the attacker's device in Entra and reach **PRT** access: persistence that survives password resets. Microsoft's April 2026 follow-up documents an AI-enabled PhaaS (**EvilTokens**) that generates codes dynamically to defeat the 15-minute expiry, hijacks clipboards, and polls from **Railway.com** nodes — with **errorCode 50199** as the correlation anchor. Delivery maps to **T1566.002** Spearphishing Link; there is no dedicated device-code technique id, so you map behavior, not wishful ids.`,
        },
        {
          h: 'Reading Entra sign-in evidence like an investigator',
          md: `Entra sign-in logs decide these cases, field by field. **Authentication requirement and method**: session-cookie authentication means no fresh challenge happened — a stolen token (the l2-07 infostealer pattern); a device-code completion shows the device flow's client app and resource, and Microsoft's 2026 reporting ties bursts of failed completions carrying **errorCode 50199** to kit polling. **Device detail**: device ID, browser and operating system either match the user's enrollment or they do not — an unknown fingerprint on a privileged account is a finding by itself. **Network**: hosting-ASN egress on an interactive-looking session is the classic replay shape. Then leave the sign-in log: **device registration events** (a new device registered minutes after a code redemption, origin **Microsoft Authentication Broker**), PRT issuance, and the mailbox and file audit trail the token touched. The sign-in row is the door; the registration and audit records are the breach.`,
        },
        {
          h: 'MFA fatigue: the pressure case',
          md: `MFA fatigue (**T1621**) is the human-pressure variant, and its evidence pattern is distinctive: a burst of push or prompt denials — the user rejecting — followed by an approval at an odd hour, then a session from somewhere new. Investigate in that order: count the prompts and their spacing (automation produces metronomic bursts), establish what the approved session then did, and interview the user without blame — approval under a prompt storm is a designed failure, not carelessness. Distinguish it from replay: fatigue produces a *fresh credential challenge* the attacker then rides; replay shows session-cookie authentication with no challenge at all. Controls that end the caseload: **number matching**, which turns "tap approve" into "enter 47" and defeats blind approval; authentication strength policies; and phishing-resistant MFA (**FIDO2/passkeys**), which binds to origin and is un-phishable by both proxies and prompt storms.`,
        },
        {
          h: 'OAuth grants and token abuse: scoping what the identity touched',
          md: `Tokens are authority, and the scope of that authority is written in the **OAuth grants**. In every token-abuse case, enumerate: which applications hold consented grants for the account, what scopes they carry (**Mail.Read**, **Files.Read.All** and full directory reads are the dangerous tier), and which grants were created during the compromise window. Consent phishing and stolen tokens rhyme: both end with a client reading mail and files from attacker infrastructure, and the 2025 **Salesloft Drift** breach (Mandiant, August 2025) showed the same abuse at SaaS scale — stolen OAuth tokens reading hundreds of Salesforce instances and hunting **AKIA keys and Snowflake credentials** inside CRM objects. Your scoping deliverable is a list: every grant, every session, every object read or sent during token validity, each with the revocation action it needs. That list is the breach scope; the sign-in alert was only the hint.`,
        },
        {
          h: 'Eviction: the revocation sequence that actually works',
          md: `Token-abuse eviction is an ordered sequence, and every step has a failure mode. **First, revoke sessions and refresh tokens** — \`revokeSignInSessions\` for the user, plus per-grant token revocation where grants exist; a password reset alone leaves the live token working. **Second**, reset credentials and re-enroll MFA where token theft is suspected. **Third**, delete the Entra-registered device — the **Authentication Broker** device and its **PRT** are persistence, and skipping this is the 2026 version of leaving a Run key behind. **Fourth**, purge OAuth grants the compromise created and review forwarding and inbox rules. **Fifth**, close the door: a Conditional Access policy blocking the **device code flow** — one of the two mitigations Microsoft names for Storm-2372 — plus number matching or passkeys for the targeted population and sign-in risk policies tuned to page on the next replay. Then verify: no sign-ins matching the attacker fingerprint after revocation. If one appears, the sequence missed something and you rerun it.`,
        },
      ],
      tips: [
        'Authentication requirement field first: session-cookie authentication means replay (hunt the endpoint and revoke); a fresh challenge means fatigue, phishing or a real user — different cases, different evictions.',
        'Device-code phishing needs no password entry — "I never typed my password" proves nothing. Look for device-code client apps, errorCode 50199 patterns and new device registrations.',
        'revokeSignInSessions before password reset — and delete the registered Authentication Broker device; a surviving PRT re-enters like a Run key for the cloud.',
        'Map device-code phishing to T1566.002 and behavior — no dedicated technique id exists, and an invented id misroutes every hunt built on it.',
        'Number matching and passkeys end both push-bombing and proxy kits; the policy ask belongs in the case closure, not in a separate project nobody schedules.',
      ],
      worked: {
        scenario:
          'Thursday 08:40Z: v.iyer (VP finance) tells the SOC she received a Teams meeting invite saying she had to "authenticate to join", entered a code on a familiar Microsoft page, and nothing else seemed to happen. Overnight, Entra logged a successful sign-in for her account from a hosting ASN at 02:12Z with a client app she has never used, followed by a new device registration named WS-BROKER-2025 with origin Microsoft Authentication Broker, and a mailbox audit burst of MailItemsAccessed Bind reads concentrated on payment threads. L1 has locked nothing yet; you own the case.',
        steps: [
          {
            action: 'Fix the lure window and the flow behind the sign-in',
            detail:
              'Her Teams invite arrived 21:47Z; her own code-entry session shows the device-code client at 22:03Z. The 02:12Z sign-in from the hosting ASN carries the same device-code resource with a token acquisition attributable to the kit. The 15-minute-expiry assumption is dead — Microsoft\'s April 2026 EvilTokens reporting shows kits regenerating codes dynamically — so you correlate completions and the **errorCode 50199** failure pattern instead of trusting the clock.',
          },
          {
            action: 'Classify the sign-in evidence',
            detail:
              'The anomalous session shows a fresh device-code redemption — not session-cookie replay — from a hosting ASN with an unknown Windows fingerprint. Classification: device-code phishing with attacker-side redemption; the user approved a code, the kit collected the tokens. MFA fatigue is out (no prompt burst anywhere in the log); AiTM proxy theft is out (her own session completed against the genuine page, and the anomalous session is a separate redemption, not a replayed cookie).',
          },
          {
            action: 'Enumerate device registration and PRT issuance',
            detail:
              'Entra devices shows WS-BROKER-2025 registered at 02:19Z with origin Microsoft Authentication Broker — the kit converted stolen Authentication Broker tokens into a registered device — and a PRT was issued on it minutes later. That is installation evidence: the attacker now holds persistence that survives any password reset until the device object itself is deleted.',
          },
          {
            action: 'Scope what the tokens touched',
            detail:
              'Mailbox audit: 210 MailItemsAccessed Bind reads between 02:12Z and 03:40Z concentrated on vendor-payment threads, one SendAs to a vendor requesting updated remittance details (blocked by the recipient\'s own verification, per their reply), and one inbox rule created 02:31Z moving payment-keyword mail into an RSS folder. OAuth grants: none created — no new consent in the window. Files: two SharePoint finance documents opened. Scope is mail-first with a payment-fraud attempt attached.',
          },
          {
            action: 'Evict in the correct order',
            detail:
              'revokeSignInSessions and per-grant token revocation first, then password reset, then MFA re-enrollment, then deletion of WS-BROKER-2025 from Entra devices, then removal of the hiding rule and review of forwarding rules. The order matters: reset-before-revocation leaves the live token working, and revocation-without-device-deletion leaves the PRT able to mint new tokens.',
          },
          {
            action: 'Close the door and hunt the wave',
            detail:
              'A Conditional Access policy blocking the device code flow is proposed (finance pilot first), number matching is enforced for the targeted population, and sign-in risk policy is tuned to page on hosting-ASN sessions. Hunt: every Teams mention of the lure wording, all errorCode 50199 completions in 90 days, and every Authentication Broker device registration tenant-wide — one additional registration on a service mailbox account is found and queued as a second case.',
          },
          {
            action: 'Verify eviction held',
            detail:
              'A 48-hour post-revocation watch shows no sign-ins matching the attacker fingerprint, no new device registrations and no rule recreation. The service-mailbox case confirms the same kit infrastructure — Railway.com polling nodes per the April 2026 reporting pattern — and the incident is upgraded to a campaign with two victims, moving the CA block to emergency deployment.',
          },
        ],
        verdict:
          'Device-code phishing by a Storm-2372-pattern kit: proven by the user\'s own code-entry session (her real device, the genuine page), the attacker-side redemption from a hosting ASN minutes later, and the Authentication Broker device registration with PRT issuance at 02:19Z. Confirmed impact: 210 mailbox reads on payment threads, one payment-fraud send (failed at the recipient), one hiding rule, two documents opened, and one second victim account found by hunt. Unknowns: whether vendor remittance details were altered anywhere before the audit window, and whether the two opened documents were synced out — Bind reads prove access, not exfiltration.',
      },
      mistakes: [
        'Accepting "I never entered my password" as no-compromise evidence. Device-code phishing needs no password and no fake page — the token trail starts in the sign-in log, not the proxy.',
        'Resetting the password and calling it evicted. Tokens, sessions and the registered Authentication Broker device all survive resets; eviction is revocation plus device deletion, in that order.',
        'Trusting the 15-minute code expiry as a containment boundary. The April 2026 EvilTokens kit defeats it with dynamic code generation — correlate completions and errorCode 50199, not clocks.',
        'Mapping device-code phishing to a dedicated technique id that does not exist. It rides T1566.002; invented ids misroute hunts and poison your coverage math.',
        'Scoping the case at the sign-in alert. The breach is what the token did — mailbox reads, sends, rules, grants, device registration — and that list, not the login, is what the report must contain.',
      ],
      practice: {
        guided:
          "From the case's sign-in extract, classify each session row by authentication requirement, authentication method, device detail and ASN, then write the six-step eviction sequence for v.iyer in order, naming the evidence that justifies each step.",
        challenge:
          'A user reports approving a code after a WhatsApp message, and Entra shows errorCode 50199 completions across 40 accounts in 30 days. Draft the hunt: the sign-in query, the device-registration sweep, the OAuth grant review, and the one-paragraph escalation that requests a tenant-wide device-code Conditional Access block.',
      },
      takeaway:
        'The 2025-2026 identity wave stole tokens, not passwords, and this lesson is the investigation that catches it: classify by authentication method and device evidence, treat device-code completions (errorCode 50199) and Authentication Broker registrations as installation evidence, scope by what the token touched, and evict with revocation before reset plus device deletion. Storm-2372 and the April 2026 EvilTokens reporting are the reference patterns; the Conditional Access block on the device code flow and number matching are the controls that turn the next case into a non-event. When MFA is satisfied and the account is still owned, the session token is the crime scene.',
      killChain: ['Delivery', 'Exploitation', 'Installation', 'Actions on Objectives'],
    },
    // --------------------------------------------------------
    {
      id: 'l2u-02',
      title: 'Deepfake fraud and AI-assisted social engineering: investigating the money-loss incident',
      mins: 16,
      objectives: [
        'Distinguish mailbox-assisted fraud from pure synthetic fraud and choose the correct evidence set for each — UAL operations versus meeting metadata, bank records and verification trails.',
        'Investigate a deepfake payment fraud: reconstruct the request chain, cross-check conferencing participants against the directory, and build an event-time timeline for finance and legal.',
        'Execute the money-loss response order: payment freeze and recall in parallel with evidence preservation, law-enforcement and insurer notification on their clocks.',
        'Deliver the prevention handoff — callback verification, dual approval, codewords and directory checks — named against the specific process failure the case showed.',
      ],
      sections: [
        {
          h: 'The AI fraud wave in numbers',
          md: `Social engineering acquired synthetic faces and voices, and the 2025-2026 numbers say treat it as core casework. Resemble AI verified **1,567 deepfake incidents with $1.28B documented losses in 2025**, and FBI IC3's 2025 annual report (published April 2026) tallies **~$21B in reported losses with BEC above $3B**. The reference case is Arup: Hong Kong police reported (January 2024) that a finance employee joined a **video conference with a deepfaked CFO and several fake colleagues** and executed **15 transfers totaling HK$200M (~US$25.6M)**. Note what the case is *not*: no malware, no phishing link, no mailbox compromise in evidence — just a convincing call and a compliant process. An L2 investigator therefore works a fraud case whose telemetry is human records: mail threads, meeting metadata, bank records and the verification steps people did or did not perform.`,
        },
        {
          h: 'How the synthetic lure is built',
          md: `Production quality is commodity now. **Voice cloning** needs seconds of public audio — earnings-call recordings, conference talks, voicemail greetings — and real-time voice substitution rides ordinary conference bridges. **Video deepfakes** range from pre-rendered clips to live swapping on camera; the Arup call's believability came from *multiple* deepfaked participants reinforcing each other, which defeats the instinct that one strange face is a glitch. Lures arrive as ordinary process: a supplier's "updated bank details", an executive's "confidential acquisition payment", month-end payroll changes. AI also drafts the text — perfect tone, perfect urgency, no grammar tells. What the kit cannot fake is **the channel**: a callback to a number already on file, a face-to-face confirmation, a dual-approval step. Your investigation is built on the same asymmetry — every place the fraud touched a real system (mail, conferencing, banking) left a record the attacker cannot synthesize.`,
        },
        {
          h: 'What evidence a deepfake case actually leaves',
          md: `Start by deciding which variant you are in, because the evidence lives in different places. **Mailbox-assisted fraud**: the request rides a compromised mailbox — the UAL shows the impossible-travel session, the Bind reads and the send record, and l2-18's playbook applies unchanged. **Pure synthetic fraud**: no compromise at all — the evidence is the *victim-side* record set. Pull the request thread with its headers (lookalike domains survive even when display names match), the **meeting invitation and conferencing metadata** — join emails, accounts and dial-ins that do not match the directory are the deepfake call's signature — and the **bank records**: beneficiary details, transfer timestamps, the recall attempt. Then the **verification trail**: who approved, through what channel, and what number was called. The verdict distinguishes the variants cleanly: mailbox evidence present, mailbox-assisted; directory mismatch plus clean mailbox, pure synthetic. Both end at the same place — the money, and the process that failed to stop it.`,
        },
        {
          h: 'The money-loss clock and the response order',
          md: `Deepfake fraud runs on the wire recall window, and the order is unforgiving: **finance and the bank move at confirmation, in parallel with — not after — your analysis**. Every hour of tidy investigation is paid for in unrecoverable funds; recall attempts after the funds hop through mule accounts are paper trails, not recoveries. The sequence: freeze pending payments, launch the recall, then work evidence. Simultaneously: preserve the mail thread, meeting metadata and conferencing logs before retention rolls off; assess exposure for disclosure (payment details, bank data); file with law enforcement — IC3 where jurisdiction fits — and notify the insurer on their clock; contact the impersonated executive and the counterparty, because their side may be compromised too. Document the clock in the timeline: the gap between transfer and freeze is the incident's real severity metric, and your report should say exactly what those hours cost.`,
        },
        {
          h: 'Verification controls and the prevention handoff',
          md: `The controls that stop synthetic fraud are process controls, and they belong in your case closure. **Callback verification to a number already on file** — never a number from the email or the call — is the single control that would have stopped Arup, because the deepfake can fake the CFO but not the switchboard. **Dual approval and thresholds**: high-value or new-beneficiary payments require two humans on two verified channels. **Codewords** for executive payment requests inside finance teams. **Directory hygiene**: external display-name spoofing and lookalike domains get flagged, and conferencing joins for sensitive calls are checked against the directory. And the cultural fix: AP staff told, credibly, that delaying a payment to verify it is never punished — fraud succeeds exactly when urgency makes verification feel career-risky. Your handoff names the specific control the case would have died on; the IC3 loss totals for 2025 are the cost of skipping it.`,
        },
      ],
      tips: [
        "First fork in every case: mailbox-assisted or pure synthetic — the UAL check decides which evidence set you pull, and most publicly reported deepfake frauds are the pure synthetic kind.",
        "Conferencing metadata is evidence: join emails and dial-ins that do not match the directory are the deepfake call's fingerprint. Request the logs before they roll off.",
        'Bank recall starts at confirmation, not after analysis — the window is hours, not days. Run recall and evidence collection in parallel and document the clock.',
        '"I saw them on the video call" is not authentication. The verification record that matters is a callback to a number on file, and it must appear in your timeline.',
        'Never accuse the paying clerk: victim-side and attacker-side separation (l2-18) applies to fraud cases too — the process failed, not the person.',
      ],
      worked: {
        scenario:
          "Month-end close: AP clerk r.mensah reports she paid a EUR 310,000 supplier invoice to new bank details after a video call in which the CFO \"joined to approve the change personally\" and two directors nodded along. The supplier now chases the unpaid invoice; the payment cleared 36 hours ago. The mail gateway shows the supplier thread arrived from the supplier's real domain, and the supplier's IT confirms their mailbox was never touched. The CFO says she never joined any call. You own a pure-synthetic-fraud candidate with a closing recall window.",
        steps: [
          {
            action: 'Trigger the money actions before analysis',
            detail:
              "Finance contacts the bank within the first hour: a recall attempt on the EUR 310,000 wire — honestly assessed, 36 hours in the funds have likely hopped, but the attempt and its paper trail serve the insurer and law enforcement — plus a hold on all further payments to the new beneficiary. The recall clock is the case's hardest constraint, so it starts before a single log is pulled.",
          },
          {
            action: 'Preserve the request-side record set',
            detail:
              "The supplier thread with full headers (the real domain checks out — consistent with no mailbox compromise anywhere in the chain), the meeting invitation for the \"CFO approval call\", and the conferencing tenant's join metadata are preserved the same morning, before any retention window moves. The clerk's calendar shows the meeting was scheduled from an external organizer address.",
          },
          {
            action: 'Cross-check the call participants against the directory',
            detail:
              'Conferencing logs list three joiners: the organizer (a consumer mail address), a "CFO" whose join name matches but whose account is a free-tier guest, and a "director" joining by web with no directory identity at all. Three requested identities, zero authenticated internal accounts — the call\'s authority was entirely synthetic, the Arup multi-participant pattern exactly.',
          },
          {
            action: 'Test the mailbox-assisted hypothesis and retire it',
            detail:
              'UAL for the CFO, the supplier and r.mensah over 90 days: no impossible travel, no Bind-read bursts, no New-InboxRule, no external forwarding, no SendAs outside owner sessions. The supplier confirms their mailbox is clean. Mailbox-assisted fraud is out on evidence; the variant classification is pure synthetic — the mailbox playbook will find nothing here, by design.',
          },
          {
            action: 'Build the event-time timeline for the money',
            detail:
              'Request received 09:14, "verification call" 10:30 — no callback to any number on file; the clerk confirmed the change with the call itself — payment released 11:02, cleared 13:40, recall attempt next morning. The 252 minutes from request to release are the case\'s severity: the entire fraud lived inside one morning with zero out-of-band verification.',
          },
          {
            action: 'File the official tracks',
            detail:
              'IC3 complaint and local law-enforcement report filed with legal, insurer notified on the policy clock, and the impersonated CFO and the supplier formally briefed — their sides confirmed clean, and coordinated response prevents the next call from working on them. The clerk is treated throughout as a victim of a designed process failure: no-tipping-off discipline does not apply here, but no-blame does.',
          },
          {
            action: 'Close with the named control',
            detail:
              'Prevention handoff: callback verification to numbers on file for any payment-detail change, dual approval above threshold, codewords for executive approvals, directory-checked joins for sensitive calls. The case verdict names the single control that would have stopped it — the callback — and the AP team guidance is updated the same week.',
          },
        ],
        verdict:
          "Pure synthetic deepfake fraud: proven by directory-mismatched conferencing joins (zero authenticated internal participants), clean UAL across all three mailboxes, and a legitimate-domain supplier thread with no compromise at either end. Confirmed impact: EUR 310,000 wired to attacker-controlled details with the recall attempt launched 36 hours after clearing, odds honestly assessed as poor. Unknowns: whose voices and faces were cloned — public earnings material is the assessed source, unconfirmed — and whether other pending supplier payments were targeted in the same wave; the hunt continues while the recall runs.",
      },
      mistakes: [
        'Assuming a compromise must exist behind a fraud. Pure synthetic cases have clean mailboxes, and burning days on UAL before the bank call costs the recall window.',
        'Verifying through the attacker: replying to the thread or calling the number in the email reaches the fraudster, not the executive. Verification evidence means a number already on file.',
        'Waiting for the full technical picture before contacting the bank — the recall window is hours and closes while the timeline is still being built.',
        'Treating "no malware, no logs" as no evidence. Meeting metadata, join identities, bank records and the verification trail are the case — pull them before retention rolls off.',
        'Blaming the paying clerk. The fraud was engineered against the process, and a report that names the clerk instead of the missing control guarantees the next employee hides the next attempt.',
        'Trusting the video call as identity proof. Conferencing platforms authenticate nothing by default — participant names are typed, faces are swappable, and only directory-checked joins mean anything.',
      ],
      practice: {
        guided:
          'From the case artifacts, write the two-column evidence table — synthetic-side (conferencing joins, organizer address) versus victim-side (UAL results, verification trail) — and mark the single process point where the callback control would have broken the chain.',
        challenge:
          "A payroll clerk reports a 23:47 voice call from \"the CFO\" redirecting her own salary to a new account; she approved it verbally on the call. Write the investigation plan: the variant fork, the three evidence pulls, the response order with the recall clock, and the two controls that belong in the handoff.",
      },
      takeaway:
        "AI-assisted fraud is the money-loss case with no malware: classify the variant (mailbox-assisted or pure synthetic), pull the human-record evidence — meeting metadata, join identities, bank records, verification trails — and run the money actions in parallel with analysis because the recall window is hours. Arup's HK$200M call, the 1,567 verified deepfake incidents of 2025 and IC3's ~$21B 2025 tally are the reference points; the callback to a number on file is the control that beats every synthetic voice. Your verdict must name the process failure, not the person, and the handoff must name the control that would have caught it.",
      killChain: ['Reconnaissance', 'Weaponization', 'Delivery', 'Actions on Objectives'],
    },
  ],

  // --------------------------------------------------------
  // Knowledge checks for the new lessons (server-side)
  // --------------------------------------------------------
  newQuiz: [
    {
      id: 'l2u-01',
      questions: [
        {
          q: 'Entra flags a sign-in for a finance VP. Which field combination classifies it as session-token replay rather than MFA fatigue?',
          options: [
            'A burst of push denials followed by one approval, then a new-country session',
            'Session-cookie authentication with no fresh credential challenge, from a hosting ASN with an unknown device fingerprint',
            'A device-code client app completing from the user\'s own laptop at a normal hour',
            'Impossible travel where both sessions show the same managed device ID',
          ],
          answer: 1,
          explain:
            'Replay never presents a fresh challenge — session-cookie authentication is the giveaway — and the hosting ASN plus unknown fingerprint confirm attacker infrastructure. The push-burst pattern is MFA fatigue (T1621), the user\'s own laptop completing device code would be their legitimate session, and a single consistent device ID argues against any takeover.',
          hint: 'Replay means MFA was never re-evaluated — which authentication requirement value shows that?',
        },
        {
          q: 'A user says: "I got a Teams invite asking me to authenticate to join. I typed the code into a Microsoft page I recognized, and I never entered my password." What is the correct read?',
          options: [
            'No compromise — no password was phished and the page was genuine',
            'MFA fatigue — the user should have denied the prompt',
            'Device-code phishing — the user\'s code approval let the attacker redeem the same code for tokens, and the SOC must check for new device registrations and PRT issuance',
            'AiTM proxy phishing — a reverse proxy captured the session cookie',
          ],
          answer: 2,
          explain:
            'That is the Storm-2372 pattern exactly: the code typed into the real page redeemed tokens on the attacker\'s machine, with Authentication Broker device registration and PRT access as the persistence payoff (Microsoft, Feb 13 2025). The genuine page and absent password are the point, not the defense; AiTM replay would show session-cookie authentication instead.',
          hint: 'The user authenticated the attacker, not themselves — what did the kit do with the approval?',
        },
        {
          q: 'You confirm token theft. Which eviction sequence actually removes the access?',
          options: [
            'Reset the password, then delete inbox rules, then unlock the account',
            'Revoke sessions and refresh tokens, reset credentials, re-enroll MFA, delete the Entra-registered device, purge grants and rules, then verify no post-revocation access',
            'Reimage the workstation, reset the password, and wait 24 hours for tokens to expire',
            'Delete the device first, then reset the password, then revoke sessions',
          ],
          answer: 1,
          explain:
            'Revocation before reset is the order that matters: tokens survive password resets. The registered Authentication Broker device and its PRT are persistence that outlives both reset and revocation, so the device object goes too — and the final verification step catches whatever the sequence missed. Reimaging addresses malware that does not exist in a token-theft case.',
          hint: 'Every step with a failure mode — which two steps die if you do them out of order?',
        },
        {
          q: 'Microsoft\'s April 2026 reporting on the EvilTokens device-code phishing kit highlights which investigation-relevant behaviors?',
          options: [
            'Kit-generated codes defeating the 15-minute expiry, clipboard hijacking, Railway.com polling nodes, and errorCode 50199 as a correlation anchor',
            'Kerberoasting at scale with RC4 tickets and golden-ticket forgery',
            'SMB-based worm propagation between SharePoint servers',
            'Browser extension injection that steals cookies only from managed devices',
          ],
          answer: 0,
          explain:
            'The April 2026 follow-up documents dynamic code generation defeating the 15-minute expiry, clipboard hijacking, polling from Railway.com nodes, and errorCode 50199 correlation — which means investigators hunt completion patterns in Entra logs rather than trusting code lifetime. Kerberoasting, SMB worms and extension-only cookie theft are different technique families entirely.',
          hint: 'The kit beats a time boundary — which log field lets you still find its completions?',
        },
        {
          q: 'During scoping of a token-abuse case, which deliverable defines the breach scope?',
          options: [
            'The single sign-in alert with its risk score and ASN',
            'The list of OAuth grants, sessions and every object read or sent during token validity, each with its revocation action',
            'The password reset timestamp and the MFA re-enrollment record',
            'The phishing email\'s headers and the URL reputation verdict',
          ],
          answer: 1,
          explain:
            'The token is the authority, so scope is everything it touched: grants (with scopes), sessions, mailbox reads, sends, rules, files — each mapped to a revocation action. The sign-in alert is only the hint that opened the case, the reset records are response metadata, and email headers matter for the delivery story, not the scope.',
          hint: 'Scope is what the token did, not what alerted you.',
        },
      ],
    },
    {
      id: 'l2u-02',
      questions: [
        {
          q: 'A payment fraud is reported and you must decide the first investigation fork. What separates pure synthetic deepfake fraud from mailbox-assisted BEC?',
          options: [
            'The amount moved — large transfers are always mailbox-assisted',
            'Whether a compromised mailbox carried the request — UAL evidence decides, and pure synthetic fraud has a clean mailbox with the evidence in meeting metadata, bank records and the verification trail',
            'Whether the finance clerk is a new employee — new employees cause most fraud',
            'The time of day the payment was released — fraud only happens after hours',
          ],
          answer: 1,
          explain:
            'The variant fork is evidentiary: mailbox-assisted fraud shows UAL takeover signals (impossible travel, Bind bursts, rules), while pure synthetic fraud — the Arup pattern — leaves the mailbox clean and the case must be built from conferencing metadata, bank records and the verification trail. Amount, tenure and hour are noise, not classification criteria.',
          hint: 'One variant has UAL signals; the other never touched a mailbox.',
        },
        {
          q: 'In a suspected deepfake video-call fraud, which artifact best indicates the call\'s authority was synthetic?',
          options: [
            'The conference call lasted longer than 30 minutes',
            'Conferencing join metadata showing participant emails and accounts that do not match the directory',
            'The meeting was scheduled outside working hours',
            'The AP clerk\'s mailbox contains the supplier thread',
          ],
          answer: 1,
          explain:
            'Deepfake calls are joined with guest accounts, consumer mail addresses or web joiners with no directory identity — the Arup pattern relied on multiple fake participants reinforcing each other. Duration and scheduling are normal business variation, and the supplier thread existing in a mailbox is expected in any fraud case.',
          hint: 'Names are typed, faces are swappable — what actually authenticates a participant?',
        },
        {
          q: 'Fraud is confirmed at 14:00 and the wire cleared this morning. What is the correct response order?',
          options: [
            'Complete the full audit-log analysis, then contact the bank with precise findings',
            'Notify the impersonated CFO by replying to the fraud thread, then escalate',
            'Freeze pending payments and launch the bank recall immediately, in parallel with evidence preservation, IC3 and insurer filing, and counterparty contact',
            'Reimage the clerk\'s workstation first to preserve evidence, then call the bank',
          ],
          answer: 2,
          explain:
            'The recall window is hours: finance and the bank move at confirmation, in parallel with — not after — analysis, alongside preservation before retention rolls off and the law-enforcement and insurer clocks. Replying to the fraud thread reaches the attacker, and reimaging a machine with no malware destroys trust and time without touching the funds.',
          hint: 'Which clock closes first — the recall window or your analysis queue?',
        },
        {
          q: 'Which verification control would have broken the Arup deepfake fraud chain, and why?',
          options: [
            'External-sender banners — the call came from outside the network',
            'Callback verification to a number already on file — the deepfake can fake the CFO on the call but not the switchboard, and the record becomes timeline evidence',
            'Stronger MFA on the AP clerk\'s mailbox — the fraud needed mailbox access',
            'Anti-malware scanning on the finance workstation — deepfake tools leave droppers',
          ],
          answer: 1,
          explain:
            'Arup fell to a video call with a deepfaked CFO and fake colleagues; the fake cannot survive an out-of-band callback to a number already on file, and the callback record is exactly the verification evidence your investigation documents. External banners do not cover calls, MFA addresses a mailbox that was never compromised, and there is no dropper to scan for.',
          hint: 'Verify the channel, not the face — which channel cannot be synthesized?',
        },
        {
          q: 'Your report on a deepfake payment fraud is due. Which conclusion line follows the discipline?',
          options: [
            '"The AP clerk approved a fraudulent payment without proper diligence, causing the loss"',
            '"The attacker used malware to initiate the payment from the clerk\'s workstation"',
            '"Proven: EUR 310,000 wired after a video call with zero directory-authenticated participants and no out-of-band verification. Unknown: whether other pending payments were targeted"',
            '"Assessment: the supplier is probably compromised, based on the urgency of their invoice"',
          ],
          answer: 2,
          explain:
            'Proven and unknown are separated, evidence backs every claim, and the process failure — not the paying clerk — is named: the fraud was engineered against the verification process, and blaming the person guarantees the next attempt is hidden. The malware claim is unsupported in pure synthetic cases, and "probably compromised" is exactly the unsupported conclusion the discipline forbids.',
          hint: 'Proven versus unknown, and no victims in the blame column.',
        },
      ],
    },
  ],

  // --------------------------------------------------------
  // Module assessment for soc201-m17
  // --------------------------------------------------------
  newRewind: {
    id: 'soc201-m17',
    questions: [
      {
        q: 'Two cases open the same morning: a sign-in from a hosting ASN with session-cookie authentication, and a payment fraud after a video call with unknown joiners. Which classification fits each?',
        options: [
          'Both are mailbox-assisted BEC — query UAL first in both',
          'Token replay (l2u-01 territory: session-cookie auth means a stolen token) and pure synthetic fraud (l2u-02 territory: directory-mismatched joins with a clean mailbox)',
          'Both are device-code phishing — look for errorCode 50199 in both',
          'The sign-in is a VPN false positive and the fraud is an insider case',
        ],
        answer: 1,
        explain:
          'Authentication method classifies the identity case — session-cookie authentication with no fresh challenge is token replay, and the investigation pivots to the endpoint and revocation. The join mismatch with a clean mailbox is the pure synthetic fraud fork, where the evidence is meeting metadata, bank records and the verification trail. VPN and insider framings are unsupported by what is given.',
        hint: 'One case is decided by an authentication field, the other by join metadata.',
      },
      {
        q: 'In the device-code phishing case, why must the Entra-registered Authentication Broker device be deleted during eviction?',
        options: [
          'Device objects consume Entra licenses and inflate billing',
          'The registered device and its PRT are persistence that survives session revocation and password resets — leaving it lets the attacker mint new access',
          'The device name always contains the attacker\'s hostname and leaks attribution',
          'Entra automatically blocks all sign-ins until the device is removed',
        ],
        answer: 1,
        explain:
          'The kit converted stolen Authentication Broker tokens into a registered device with PRT access — Microsoft\'s Storm-2372 reporting documents exactly this shift. A PRT on an attacker-controlled device is the 2026 equivalent of a Run key for the cloud: revocation and resets do not touch it, so the device object deletion is part of eradication, not hygiene.',
        hint: 'Which artifact outlives every credential you rotate?',
      },
      {
        q: 'A EUR 400,000 fraudulent wire is confirmed at 15:00. Which action set is sequenced correctly for the recall clock?',
        options: [
          'Assemble the complete audit timeline overnight, brief legal, then bank recall tomorrow with full documentation',
          'Freeze pending payments and launch the bank recall now, preserving the mail thread, meeting metadata and conferencing logs in parallel, then file IC3 and insurer notifications',
          'Call the number printed in the fraudulent email to reach the "CFO" and confirm the recall details',
          'Reimage the AP clerk\'s machine, then treat the case as closed once the workstation is clean',
        ],
        answer: 1,
        explain:
          'Money actions run at confirmation, in parallel with preservation and the official filings — the recall window is hours and every hour of tidy analysis is unrecoverable funds. Calling a number from the fraudster\'s own email reaches the fraudster, and reimaging is irrelevant to a synthetic-fraud case with no malware.',
        hint: 'Parallelism, documented — which clock is measured in hours?',
      },
      {
        q: 'Which ATT&CK mapping set is correct for the 2025-2026 identity wave?',
        options: [
          'MFA fatigue T1621, session-cookie replay T1550.004, cookie theft T1539, device-code phishing delivered via T1566.002',
          'MFA fatigue T1539, replay T1621, device-code phishing under a dedicated T1656 id',
          'All four map to T1566.002 Spearphishing Link as sub-techniques',
          'MFA fatigue T1550.004, replay T1566.002, cookie theft has no ATT&CK id',
        ],
        answer: 0,
        explain:
          'The verified mapping: T1621 MFA Request Generation, T1550.004 Web Session Cookie use for replay, T1539 Steal Web Session Cookie, and device-code phishing riding T1566.002 Spearphishing Link — there is no dedicated device-code technique and no T1656 citation. Mapping the behavior correctly is what keeps every downstream hunt aimed at reality.',
        hint: 'Three identity techniques plus one delivery technique — match each to its behavior.',
      },
      {
        q: 'The m17 module closes with controls. Which pairing actually prevents the two attack classes it teaches?',
        options: [
          'Antivirus exclusions for finance tools and monthly password changes for executives',
          'A Conditional Access block on the device code flow plus number matching or passkeys for identity cases, and callback verification to numbers on file plus dual approval for payment cases',
          'Geo-blocking all foreign sign-ins and requiring VPN for every conference call',
          'DLP on finance workstations and a ban on video conferencing for payments',
        ],
        answer: 1,
        explain:
          'Microsoft names the Conditional Access device-code block and session revocation as the Storm-2372 mitigations, and number matching or phishing-resistant MFA ends both prompt storms and proxy kits. On the fraud side, the callback to a number on file is the control that defeats synthetic voices, with dual approval backing it. Geo-blocking and conferencing bans are false-comfort theater that breaks the business without touching the attack.',
        hint: 'One control per attack route — which pair did the primary reporting name?',
      },
    ],
  },

  // --------------------------------------------------------
  // The closing module that slots the new lessons into the navigator
  // --------------------------------------------------------
  newModule: {
    id: 'soc201-m17',
    title: 'Investigating the 2026 Attack Wave',
    blurb:
      'The two case families that define 2026 investigation work: token-centric identity attacks — AiTM replay, MFA fatigue and device-code phishing through Entra evidence, OAuth grant scoping and the eviction sequence that actually revokes access — and AI-assisted fraud, where deepfaked voices and video calls steal seven figures with no malware, and the evidence is meeting metadata, bank records and the verification trail. The module closes with the controls each class demands: Conditional Access on the device code flow and phishing-resistant MFA; callback verification and dual approval on payments.',
    lessonIds: ['l2u-01', 'l2u-02'],
    lab: lab('L2', 'independent', ['phishing', 'auth-anomalies'], 'intermediate', 'standard', 'academy-lab:soc201-m17'),
    labTitle: 'Investigate a token-theft case from Entra evidence and evict it in the correct order',
  },

  // --------------------------------------------------------
  // Sources — real urls opened during research
  // --------------------------------------------------------
  sources: [
    'https://www.microsoft.com/en-us/security/blog/2025/02/13/storm-2372-conducts-device-code-phishing-campaign',
    'https://www.microsoft.com/en-us/security/blog/2026/04/06/ai-enabled-device-code-phishing-campaign-april-2026',
    'https://attack.mitre.org/techniques/T1621/',
    'https://attack.mitre.org/techniques/T1550/004/',
    'https://attack.mitre.org/techniques/T1539/',
    'https://attack.mitre.org/techniques/T1566/002/',
    'https://attack.mitre.org/campaigns/C0058/',
    'https://attack.mitre.org/resources/versions/',
    'https://msrc.microsoft.com/blog/2025/07/customer-guidance-for-sharepoint-vulnerabilities/',
    'https://cloud.google.com/blog/topics/threat-intelligence/salesloft-drift-breach-threat-activity',
    'https://www.chainalysis.com/blog/crypto-ransomware-2026',
    'https://www.ic3.gov/AnnualReport/Reports',
  ],
}
