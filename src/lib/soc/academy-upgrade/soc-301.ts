// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · SOC-301
// (Threat Hunting and Detection Engineering)
//
// Researched Nov 2026 against primary reporting: the ATT&CK v18
// release (Oct 28 2025) and its verified Detection Strategy
// pages (DET0509, DET0080, DET0430, DET0560), the May 2025
// Lumma Stealer legal action (N.D. Georgia court order, DOJ
// central-C2 seizure, Europol EC3 + JC3) and its late-May
// resurgence, and the late-2025/2026 stealer-log market
// analysis (CYFIRMA: broker listings, exposure volumes, the
// 48-hour deployment window). Pipeline reporting is cited in
// text by publisher and date; the ATT&CK pages the lessons are
// built on are listed at the bottom — all actually opened.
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

export const SOC301_UPGRADE: TrackUpgrade = {
  trackCode: 'SOC-301',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing SOC-301 lesson
  // --------------------------------------------------------
  currency: {
    'l3-01': {
      h: '2026 reality check',
      md: `The 2025-2026 pipeline hands the five-beat loop its richest standing hypothesis set. CYFIRMA's late-2025 analysis describes access brokers listing access derived from infostealer logs — corporate VPNs, M365 tenants, cookie-based sessions — at $500-5,000 per access, with ransomware often deployed within 48 hours of the credentials surfacing. That window converts stealer-log exposure monitoring from a curiosity into a standing hunt trigger, and the May 2025 Lumma action (roughly 2,300 domains, 394,000+ infected machines observed March-May) plus its weeks-later return proves disruption events are hunt triggers too, not resolutions. Frame hypotheses at each pipeline stage — acquisition, sale, access, deployment — and scope each to the telemetry that can actually answer it.`,
    },
    'l3-02': {
      h: '2026 reality check',
      md: `v18's Analytics objects are query specs written the way this lesson taught: behavior, not artifacts. The DET0509 strategy expresses web-session-cookie theft as sensor-level conditions — rare processes opening the browser cookie SQLite store, memory reads or injection against browser processes, and reuse of stolen tokens from unusual user agents, IPs or geolocations (AN1402-AN1406). That is your query shape for the stealer stage of the 2026 pipeline, and it matters because the current generation evades artifact sweeps: Lumma's post-takedown return used fileless ClickFix delivery with XOR-decrypted .NET executing only in memory. Queries that join file-access and process-lineage telemetry catch the acquisition; queries keyed to file names and hashes catch nothing.`,
    },
    'l3-03': {
      h: '2026 reality check',
      md: `Fileless execution moved from technique-list trivia to the default for the families you will actually see. Lumma's resurgence reporting documents ClickFix-style delivery whose XOR-decrypted .NET assembly never touches disk, so the disk image answers a different question than it did in 2024: what persists (stealer loot, browser-profile copies, staged password exports) rather than what executed. Memory is where the acquisition and the implant live — acquire it before remediation. On disk, the browser profile is the forensic center of gravity: the cookies and Login Data databases are both the loot and the evidence, and their access timestamps are exactly what the v18 cookie-theft analytics read.`,
    },
    'l3-04': {
      h: '2026 reality check',
      md: `Malware-as-a-service churn is the analysis constraint: Lumma has operated as MaaS since 2022 with roughly 400 claimed active clients, so builds rotate faster than hashes can age and the config is the stable artifact. Extract C2 endpoints, build identifiers and delivery quirks from caught samples and cluster them — the market side is someone else's product; yours is config lineage. Two 2025-2026 delivery facts change triage: distribution now hides in GitHub repositories with AI-generated READMEs pushed by throwaway accounts, and post-takedown builds run fileless from memory. Version-aware config extraction survives all of it; a verdict keyed to one binary does not.`,
    },
    'l3-05': {
      h: '2026 reality check',
      md: `v18 added 29 software entries — Qilin, Medusa Ransomware and RedLine Stealer among them — and the pipeline reporting tells you how to use them: track the service, its developer and its customers as separate records. Scattered Spider (Octo Tempest) is listed on the T1550.004 Web Session Cookie page as an example user, which is the cleanest illustration of the affiliate model — a crew whose signature behavior is replaying stolen sessions, not writing the stealer that harvested them. Campaign tracking in 2026 means following brokers' access listings and affiliates' replay behavior across families, because the tooling brand at the bottom of the chain rotates while the crew at the top does not.`,
    },
    'l3-06': {
      h: '2026 reality check',
      md: `v18 rebuilt the bridge between ATT&CK and your rules: technique-page detection text was replaced by 898 Detection Strategies with 2,032 Analytics as first-class objects, and the Enterprise domain alone carries 691 strategies. Read them as implementation specifications: DET0509 expresses session-cookie theft as five platform-specific analytics with mutable elements (cookie paths, token-reuse windows), and DET0080 correlates request, error and post-exploit process and egress signals for T1190. Engineering work is now porting each relevant analytic into a rule, recording its analytic ID, and scoring detection or partial per analytic — a strategy with two of five analytics implemented is partial, and the scoring discipline of this course applies at that grain.`,
    },
    'l3-07': {
      h: '2026 reality check',
      md: `Emulate the pipeline end to end and score the emulation against v18 strategies. A purple exercise that only proves EDR catches a sample proves one analytic of one strategy; the 2026 pipeline deserves the full run: a simulated ClickFix delivery into a fileless .NET load, a cookie-store read (the AN1402 shape), and a T1550.004 session replay from a new user agent and location — the exact behavior Scattered Spider's example listing on that technique page describes. Each step maps to an analytic you either detect, hunt or cannot see, and the replay stage is the one most estates fail: valid credentials, valid cookie, no auth failure to alert on. Validation by technique execution, not by rule firing, is the standard the strategies encode.`,
    },
    'l3-08': {
      h: '2026 reality check',
      md: `The pipeline compresses the incident clock: CYFIRMA's reporting has ransomware frequently deployed within 48 hours of credentials surfacing from stealer logs. Incident command inherits a decision it used to reserve for day two — mass credential resets plus **session revocation** (the T1550.004 point: password resets alone do not kill a replayed session) — inside the window that separates an access-broker listing from an encryption event. Treat law-enforcement disruption news as an operational input: the May 2025 Lumma action (DOJ seizure of central C2, Europol EC3 with Japan's JC3) triggered estate-wide sweeps in prepared SOCs within hours. Command the sweep like any incident: scoped questions, timeboxes, and a written disposition for every stage.`,
    },
    'l3-09': {
      h: '2026 reality check',
      md: `Re-read insider exfil hunting with the stealer economy as the volume case: the 2026 baseline is credential exfiltration by commodity malware — CYFIRMA counts roughly 149 million credentials exposed in January 2026 alone, against about 1.8 billion across H1 2025 — and a large share of ransomware victims had domain credentials sitting in stealer logs before the attack. The hunt join you own: browser-profile staging (password export CSVs, copied cookie databases) on the endpoint, followed by small upload-leaning sessions. It is insider-shaped but outsider-consumed — the log leaves and the intrusion arrives weeks later through someone else. Documented absence here is your clean-bill evidence, and per-entity baselines remain the discriminator.`,
    },
    'l3-10': {
      h: '2026 reality check',
      md: `Two architecture inputs are new. First, disruption events are surges: when DOJ and Europol partners seized Lumma infrastructure in May 2025 (about 2,300 domains; 394,000+ infected machines observed across the ninety-day window), prepared SOCs ran an automated sweep — domain-keyed searches across proxy, DNS and identity telemetry — instead of hand-triaging the news. Second, identity analytics from the v18 strategies (token reuse from unusual locations) belong in the SOAR playbook set, because the pipeline's signature is a *valid* session, not a failed login; your automations must revoke sessions, not just disable accounts. Wire both as playbooks with owners, and keep the human verdict on every containment action.`,
    },
    'l3-11': {
      h: '2026 reality check',
      md: `Pipeline intrusions break the timeline habit that opens at the exploit. The 2026 pattern starts weeks earlier at a stealer infection nobody alerted on — CYFIRMA finds a large share of ransomware victims had domain credentials in stealer logs pre-attack — then crosses a sale, an access-broker login (often the corporate VPN from a consumer IP) and finally deployment. Conflicting evidence is inherent: there may be no exploit, no phishing artifact and no failed authentication anywhere in the record, because T1550.004 replay never fails. Anchor the timeline on credential surfacing and session-token events, treat the absent exploit as expected rather than unexplained, and state which stages are documented and which are inferred.`,
    },
    'l3-12': {
      h: '2026 reality check',
      md: `Disruption claims demand falsifiers, and 2025 supplied the test case: DOJ seized Lumma's central C2 on a Georgia court order in May, Microsoft counted 394,000+ infections over March-May, and the developer posted a return on the XSS forum on May 24 — eleven days later — with hosting moved to Selectel in Russia and fileless delivery. "Disrupted" was a claim about infrastructure, not capability. Evaluate vendor statements accordingly, and treat IAB access listings derived from stealer logs (corporate VPNs, M365 tenants, cookie-based access at $500-5,000) as a standing hypothesis feed for the environment: a listing naming your vertical is a hunt requirement with a 48-hour clock attached.`,
    },
    'l3-13': {
      h: '2026 reality check',
      md: `Commodity credential access no longer requires persistence, which invalidates the default hunt shape of watching only for installs and run keys. A stealer's entire access phase can be one file read: the v18 credential-strategy material (DET0430 spans T1555.001 through .006) and the cookie analytics (rare processes opening the browser's cookie store, memory access to browser processes) express exactly what to hunt — process lineages that touch credential stores and die. The 2026 pipeline also means the chain you hunt is shorter: ClickFix to in-memory .NET to cookie read within minutes. Hunt access behavior directly, and treat a credential-store touch from an unsigned, user-writable process as the confirm criterion regardless of what persistence you did not find.`,
    },
    'l3-14': {
      h: '2026 reality check',
      md: `T1550.004 is the identity lesson's 2026 centerpiece: a replayed web session cookie bypasses MFA entirely — Microsoft lists Scattered Spider as an example user — so hunts keyed to authentication failures and MFA fatigue miss the pattern by construction. Hunt the replay instead: valid sessions from new user agents, geolocations or consumer ASNs, dormant accounts reactivating without a reset event, and VPN concentrator sessions whose device posture does not match the fleet. CYFIRMA's broker listings sell corporate VPN and cookie-based M365 access explicitly, so the identity plane is where the pipeline becomes visible first. The disposition differs too: revoke sessions, not only passwords, or the replay continues on the new password.`,
    },
    'l3-15': {
      h: '2026 reality check',
      md: `Takedown news is rare-destination fuel. The May 2025 Lumma action seized the central C2 tier, and the resurgence moved hosting to Selectel, a Russian provider read as enforcement-averse — so the network hunt after any disruption is not for the old addresses but for the migration shape: newly first-seen destinations concentrated on a new ASN, carrying the same cadence and byte-shape analytics this lesson teaches. DET0080's multi-signal read (request, then error, then post-exploit process and egress) is the correlation pattern for the web-exploit stage, and the endpoint join stays mandatory — destination addresses rotate weekly in a MaaS market, while the making process and the provider-preference pattern survive.`,
    },
    'l3-16': {
      h: '2026 reality check',
      md: `The v18 analytics are written to be ported, and porting them is a query-craft exercise: AN1402's browser-cookie-store access becomes a KQL/SPL join of file-access events (paths ending in Cookies or Login Data) against a rarity baseline of processes that legitimately touch those files — browsers, sync clients, backup agents — with first-seen process names as the alert condition. AN1406's token-reuse analytic becomes an identity query: session tokens presenting new user agents, geolocations or ASNs inside a defined reuse window. Translate the mutable elements (cookie paths, reuse windows) into parameters, review every port against the strategy page, and keep the analytic ID in rule metadata so coverage reviews can score at the strategy grain.`,
    },
    'l3-17': {
      h: '2026 reality check',
      md: `v18 re-bases the coverage map. Detection Strategies are now the unit of a coverage claim — a technique cell backed by a strategy with five analytics is not covered until its analytics are, and Data Sources are deprecated, which breaks every layer file and gap analysis built on source-to-technique mappings. The migration is the mapping sprint this lesson's discipline predicted: regenerate layers from the strategy inventory, score per analytic (DET0560, Valid Account Abuse Across Platforms, is the model for cross-platform scoring), and re-rank gaps on the strategies your threat data actually cites. Coverage theater now has a precise name: a strategy scored detection because one of its five analytics fires.`,
    },
    'l3-18': {
      h: '2026 reality check',
      md: `The exposure dimension gives baselining a new object: your own domains in stealer dumps. CYFIRMA's series — about 1.8 billion credentials exposed across H1 2025, roughly 149 million in January 2026 — is a market rate, not a per-estate one; the useful baseline is per-entity: which accounts appear, how often, and whether appearances accelerate. Rarity math applies to the acquisition side as well: cookie-store file access has a tiny legitimate population per host (browsers, sync clients), so the v18 analytics are textbook rarity detectors with a false-positive forecast you can compute from process inventories. Per-entity session baselines and per-host credential-store baselines are the two standing metrics this pipeline adds to your program.`,
    },
    'l3-19': {
      h: '2026 reality check',
      md: `Stealer configs are cluster fuel: extract C2 endpoints, build IDs and panel destinations from caught samples and the cluster survives every takedown rotation. The 2025-2026 sequence is the teaching case — central C2 seized in May, developer back on the XSS forum by May 24, hosting concentrated on Selectel — and each migration is cluster evidence exactly like a hosting-preference field, so track provider mix next to infrastructure. v18's 29 new software entries (Qilin, Medusa Ransomware, RedLine Stealer) give the downstream stage shared anchors: a config's C2 set overlapping a known affiliate's payload distribution is the join that links a stealer cluster to a ransomware campaign. Version lineage first; hashes last.`,
    },
    'l3-20': {
      h: '2026 reality check',
      md: `The 48-hour deployment window makes log survival decisive: between credential surfacing and encryption there is exactly the period in which an operator will clear traces, and CYFIRMA's pre-attack stealer-log finding means the earliest stages often exist only outside the host's own logs. Evtx carving and record-number math still prove deletion, but the 2026 pipeline adds artifacts that clearing does not reach: the browser profile's cookies and Login Data databases with their last-access timestamps, and the memory-only ClickFix load that never wrote an event to clear. Correlate host-log gaps with identity-plane token events (the AN1406 shape) — identity records are forwarded off-box, so tampering on the host leaves the anomaly visible elsewhere.`,
    },
    'l3-21': {
      h: '2026 reality check',
      md: `Cookie-based access is now a marketed cloud category: CYFIRMA describes broker listings selling M365 tenants and cookie-based access explicitly, which means the Entra hunt is for *valid* sessions that were never yours — the AN1406 SaaS analytic: tokens reused from anomalous user agents, IPs or geolocations, including MFA-bypass attempts. In Entra terms: sign-ins that succeed on fresh session cookies with no interactive authentication, dormant tenants suddenly touched by consent or mail flows, and VPN-fronted sessions whose device posture is absent. AWS hunting inherits the same shape for stolen console sessions. The disposition lesson carries over: revoke refresh tokens and sessions, because password rotation does not evict a replayed cookie.`,
    },
    'l3-22': {
      h: '2026 reality check',
      md: `v18 is a schema migration your pipelines must survive: Data Components move to v2.0, Data Sources are deprecated, and every transform that parsed source fields needs re-basing — treat it like rule-tag rot at data-pipeline scale. The pipeline's acquisition analytics also set a data-quality requirement most estates fail: cookie-store file access (the AN1402 shape) needs file-access telemetry covering browser profile paths, with process lineage, on every endpoint OS — missing OS coverage is a documented gap, not a zero. Add quality tests for exactly the fields the analytics key on (cookie paths, process image names, user-agent strings in identity logs), because an analytic with silent schema drift is a detection that decays without an alert.`,
    },
    'l3-23': {
      h: '2026 reality check',
      md: `The v18 analytics are statistical patterns in production form, and DET0509 is the worked example: cookie-store access is rarity detection over a tiny legitimate population; token reuse from unusual locations is an entity-baseline anomaly with an explicit time window as a mutable element. Build them with the discipline this lesson taught — FP forecast from process inventories (browsers, sync clients, backup agents touching profile paths), a canary week before enforcement, and the window parameterized so tuning does not silently widen detection. DET0080's request-to-error-to-egress correlation is the stacking pattern for the exploit stage. The strategies pages are now a source of reviewed, testable statistical specs — mine them before writing a pattern from scratch.`,
    },
    'l3-24': {
      h: '2026 reality check',
      md: `The pipeline's 2025-2026 evolution used the defender's tools against them: Lumma distribution hid in GitHub repositories with AI-generated READMEs pushed by throwaway accounts — machine-written camouflage that defeats the "is this repo legit" heuristic — while the fileless ClickFix load shortens the artifact trail a copilot has to summarize. Both failure modes this lesson taught appear on the hunt side: an LLM triaging stealer-log exposure findings will confidently mis-scale a 149-million-credential market number into a per-estate verdict, and a hallucinated cookie path or event ID in a ported analytic fails silently in production. AI accelerates the pipeline sweep; the verification gate stays human, especially on any analytic destined for the detection backlog.`,
    },
  },

  // --------------------------------------------------------
  // New lessons — topics that emerged after the core curriculum
  // --------------------------------------------------------
  newLessons: [
    {
      id: 'l3u-01',
      title: 'Hunting the stealer-to-ransomware pipeline: Lumma-class logs to access brokers to ransom',
      mins: 22,
      objectives: [
        'Express each stage of the stealer-to-ransomware pipeline as a behavior-shaped hunt hypothesis with named data sources and confirm criteria.',
        'Hunt infostealer acquisition at data-source level using the v18 analytics: cookie-store file access, browser memory access, and token reuse from unusual locations.',
        'Run disruption-aware hunts: retrohunts against seized infrastructure and resurgence tripwires keyed on provider and delivery shape.',
        'Execute the 48-hour disposition: session revocation before resets, hunt-before-assume on identity telemetry, and a documented forward feed into detections and data tickets.',
      ],
      sections: [
        { h: 'The pipeline is a supply chain — hunt it like one', md: `The 2025-2026 ransomware entry path is a division of labor, and every handoff leaves telemetry. A commodity infostealer (Lumma-class MaaS, operating since 2022 with roughly 400 claimed active clients) acquires browser credentials and session cookies from edge devices and endpoints; the log is sold on; an access broker lists the derived access — corporate VPNs, M365 tenants, cookie-based sessions — for $500-5,000; a buyer replays a session (T1550.004) or logs into the sold VPN; and CYFIRMA's reporting shows ransomware frequently deployed within 48 hours of the credentials surfacing. The scale is the point: roughly 149 million credentials exposed in January 2026 alone, and a large share of ransomware victims already had domain credentials in stealer logs before the attack. The senior-hunter consequence is structural: this is not one incident class but five connected hunting problems, one per stage, each with its own data source, its own confirm criterion and its own clock.` },
        { h: 'The hypothesis set: one hunt per stage', md: `Model the pipeline as five standing hypotheses, each behavior-shaped and scoped to its answering telemetry. **H1 acquisition**: a rare process reads the browser cookie store or accesses browser process memory — the v18 DET0509 analytics (AN1402-AN1404) are the spec. **H2 sale**: exposure monitoring finds your domains in stealer dumps — a market event, not an endpoint one. **H3 access**: a corporate VPN or cloud session authenticates from a consumer ASN or new user agent with a *valid* session and no failed authentication. **H4 replay**: dormant or absent accounts activate on fresh cookies — T1550.004 bypasses MFA by construction. **H5 deployment**: staging behavior (archives, shadow-copy deletes, remote-execution tools) inside the 48-hour window. Each hypothesis names its data source, its confirm criterion and its kill criterion; none of them is a one-off hunt, because the market restocks continuously and the hunts run until the analytics that found them become detections.` },
        { h: 'Data-source-level hunts: the cookie store is the objective', md: `The stealer stage has a precise public specification now. DET0509 (T1539, Steal Web Session Cookie) carries per-platform analytics: AN1402 on Windows — suspicious access to the cookie SQLite database, or memory reads and injection against browser processes; AN1403 and AN1404 carry the same behavior to Linux and macOS with platform-specific memory primitives; AN1405 covers Office macros touching browser paths; AN1406 covers the SaaS side — stolen tokens reused from anomalous user agents, IPs or geolocations, including MFA-bypass attempts. Hunt each analytic at its own data source: file-access telemetry joined to process lineage on the endpoint, identity sign-in telemetry on the session side. The mutable elements — cookie paths, token-reuse windows — are the parameters you tune per environment; the behavior is the invariant. An estate that implements only the endpoint analytics is watching the theft and blind to the replay, which is the stage that actually opens the door.` },
        { h: 'Hunting through disruption and resurgence', md: `Disruption changes the hunt, not the hunt program. The May 2025 Lumma action — DOJ seizure of central C2 on a Georgia court order, roughly 2,300 domains, Europol EC3 with Japan's JC3, 394,000+ infected machines observed March 16 to May 16 — is a retrohunt trigger: sweep proxy, DNS and identity telemetry for the seized infrastructure and for anything that communicated with it. But the developer posted a return on the XSS forum on May 24, hosting moved to Selectel in Russia, and the builds went fileless (XOR-decrypted .NET executing in memory) with distribution hiding in AI-generated GitHub repositories. Resurgence hunting therefore keys on provider and delivery shape rather than addresses: newly first-seen destinations concentrated on the new ASN, ClickFix-shaped process chains, and cookie-store reads continuing through it all. A takedown without a resurgence tripwire is a closed ticket that reopens itself in eleven days.` },
        { h: 'Disposition on the 48-hour clock', md: `A confirmed exposure finding starts a clock CYFIRMA measured: ransomware often lands within 48 hours of credentials surfacing. The disposition order is specific. Revoke sessions and refresh tokens first, then reset credentials — T1550.004 means a password reset alone leaves the replayed cookie valid. Hunt for use before you assume none: sign-in and VPN telemetry for replay patterns on the affected accounts, successes that deviate from the entity baseline, because replay never fails. Isolate hosts with confirmed acquisition behavior and hand them to IR with memory intact. Then feed forward: implemented analytics land in the detection backlog with their analytic IDs, unimplementable analytics become data-source tickets, and stages with no telemetry get documented absence, not silence. The verdict you write names which stages are documented, which are inferred, and which clock is still running.` },
      ],
      tips: [
        'Revoke sessions and refresh tokens before or alongside password resets — a replayed web session cookie (T1550.004) stays valid through a password change, which is exactly how the pipeline defeats MFA.',
        'Hunt the acquisition, not the sample: MaaS builds rotate and run fileless, but the cookie-store read and the browser-memory access are invariant — that is what AN1402-AN1404 specify.',
        'Treat stealer-log exposure monitoring as standing telemetry, not OSINT curiosity: CYFIRMA finds ransomware often deployed within 48 hours of credentials surfacing, so a log hit is a hunt with a deadline.',
        'A takedown is a retrohunt and a tripwire, not a resolution: Lumma returned eleven days after the May 2025 seizure, so sweep the seized infrastructure and then watch the migration shape.',
        'No failed authentication is a pipeline signature, not a clean bill: session replay never fails MFA, so absence of failures on a dormant account is evidence, not absence of evidence.',
      ],
      worked: {
        scenario: 'Exposure monitoring returns a stealer log from a public dump containing credentials for 14 FRT-domain accounts — two VPN concentrator profiles, nine M365 users including a finance manager, and a domain service account — harvested by a Lumma-family build roughly ten days ago. The log predates any alert the SOC ever raised. CYFIRMA puts ransomware deployment frequently within 48 hours of credentials surfacing, and this log surfaced four hours ago. You own the hunt: establish whether the harvested access has been used, whether the acquisition hosts are still infected, and what must be revoked inside the window.',
        steps: [
          { action: 'Scope the exposure to accounts and access levels', detail: 'Parse the dump: 14 accounts, harvest timestamps roughly ten days old, cookie sets attached for the M365 accounts, a session cookie for the VPN portal, and the service account with no cookie. The domain match is exact, so this is your estate, not a namesake. You record what the log grants versus what it proves: credentials prove password knowledge, cookies prove live sessions that may still be valid — two different response problems sharing one dump.' },
          { action: 'Hunt for replay before anything else', detail: 'Against Entra sign-in telemetry for all 14 accounts across the harvest-to-now window: filter to *successful* sessions, then look for new user agents, geolocations or consumer ASNs relative to each account\'s 90-day baseline. The replay pattern is success without failure — T1550.004 does not trip MFA — so absence of authentication failures is expected, not reassuring, and the deviating-success filter is the only honest read.' },
          { action: 'Check the VPN plane for sold access', detail: 'VPN concentrator logs for the two profiles: neither account shows password failures, and one shows a session from a consumer ASN 36 hours after harvest with empty device-posture fields. The second profile has no use. One sold-access candidate; you treat it as use until endpoint evidence says otherwise, and you sweep the concentrator for other consumer-ASN sessions while you are there.' },
          { action: 'Hunt acquisition on the endpoints', detail: 'The AN1402 shape over file-access telemetry: processes other than browsers, sync clients and backup agents touching Cookies or Login Data under any profile in the harvest window. Two hosts hit: FRT-FIN-07 with an unsigned binary under a user profile reading the cookie database, and FRT-RECEP-03 with the same family a week earlier. ClickFix-shaped process chains — browser to script host to in-memory .NET — appear on both, matching the fileless delivery the resurgence reporting describes.' },
          { action: 'Correlate the M365 side', detail: 'For the nine M365 users, the AN1406 shape: mail flows and OAuth consents from the harvested accounts show one anomaly — the finance manager account created an inbox rule and a consent grant two days after harvest from a new user agent, then returned to normal. That is use, not exposure; it moves the case from prevention to response, and the consent grant becomes a named cleanup item with an owner.' },
          { action: 'Disposition on the clock', detail: 'Sessions and refresh tokens revoked for all 14 accounts first, then password resets, in that order. FRT-FIN-07 and FRT-RECEP-03 isolated with memory acquisition before remediation; the VPN session revoked and the concentrator swept; the finance manager\'s consent grant and inbox rule removed and the account escalated to IR. Every action is timestamped against the 48-hour clock in the case record.' },
          { action: 'Feed the loop forward', detail: 'The cookie-store rarity analytic and the token-reuse analytic land in the detection backlog with DET0509 analytic IDs and a false-positive forecast from the process inventory. A data-source ticket covers the missing device-posture telemetry on VPN sessions. Documented absence is recorded for the stages you could not see: no stealer exfil channel was visible for either host, because egress telemetry for them starts after the harvest window.' },
          { action: 'Write the verdict with the clock attached', detail: 'The record states what is documented: acquisition confirmed on two hosts, sold VPN access used once, one M365 account actively abused, 12 of 14 accounts with no observed use. What is inferred: the sale path itself, visible only in the market. What is still open: the exposure sweep for other harvested-but-unlisted accounts, and the resurgence watch in case the same crew re-lists. The clock is closed with a time, not a mood.' },
        ],
        verdict: 'A live pipeline, caught in the window: acquisition confirmed on FRT-FIN-07 and FRT-RECEP-03 by cookie-store file access from unsigned user-profile binaries behind ClickFix-shaped chains; sold VPN access used once from a consumer ASN with empty device posture; and the finance manager M365 account actively abused — inbox rule and consent grant — two days after harvest, which upgraded the case from exposure to response. Containment executed inside the 48-hour window in the correct order: session and token revocation first, resets second, because T1550.004 replay survives a password change. What remains unknown: the full sale-path record (market-side only), whether unlisted accounts from the same stealer operation exist in other dumps, and the implants\' full capability pending memory forensics. The standing products — the two ported analytics, the data-source ticket and the exposure sweep runbook entry — are what make the next log hit a hunt with a head start instead of a fire drill.',
      },
      mistakes: [
        'Treating the log as the incident. The log is the sale; the incident may not have started yet. The hunt for use, replay and active abuse is the deliverable — and it has a 48-hour clock attached.',
        'Resetting passwords without revoking sessions and refresh tokens. T1550.004 replay defeats MFA and survives the reset, so the containment that feels decisive changes nothing for a stolen session.',
        'Sweeping hashes and C2 domains from the dump. MaaS builds churn and infrastructure rotates post-takedown; the acquisition behavior and the token-reuse pattern are what survive.',
        'Reading no failed authentications as all-clear. Session replay never fails, so the replay hunt filters for successes that deviate from the entity baseline — failures are the wrong signal here.',
        'Assuming the takedown news ended the family. The developer returned eleven days after the seizure, moved hosting and went fileless; disruption-driven sweeps need a resurgence tripwire, not a closing report.',
      ],
      practice: {
        guided: 'Take the worked case and re-run step 2 for the domain service account, which had no cookie in the log: write the query shape for password-based use versus cookie-based use, and say in one sentence why the two need different telemetry. Then draft the false-positive forecast for the cookie-store rarity analytic from a plausible process inventory — browsers, sync clients, backup agents, EDR — naming which of them trips it weekly and what exclusion keeps it honest.',
        challenge: 'Your threat-intel team reports a fresh access-broker listing advertising cookie-based access to a tenant in your vertical, 48 hours before a quarterly close. Build the one-page hunt package: the four hypotheses you would run in order, the telemetry each needs, the confirm criteria, and the revocation order you would execute if any confirms. Name the two documented-absence statements you would have to write if nothing hits.',
      },
      takeaway: 'The stealer-to-ransomware pipeline is a supply chain you can hunt at every stage with telemetry you mostly already own: cookie-store and browser-memory access on the endpoint, session-replay anomalies in identity telemetry, sold-access shapes on the VPN plane, and exposure monitoring as the standing trigger. The v18 analytics give the acquisition stage a public specification; T1550.004 gives the access stage its signature — success without failure; and CYFIRMA gives you the clock — 48 hours from surfacing to encryption. Revocation order, hunt-before-assume and the documented forward feed are what turn a market event into a contained case instead of a breach report.',
      killChain: ['Delivery', 'Exploitation', 'Command and Control', 'Actions on Objectives'],
    },
    {
      id: 'l3u-02',
      title: 'Hunting with ATT&CK v18: behavior-driven detection strategies and coverage reviews',
      mins: 18,
      objectives: [
        'Describe what v18 changed structurally: Detection Strategies and Analytics as first-class objects, Data Components v2.0, deprecated Data Sources, and the new technique and software entries.',
        'Read a Detection Strategy as an implementation specification — per-platform analytics, mutable elements, and the coverage semantics of detection versus partial at analytic grain.',
        'Re-base a Navigator coverage review on strategies, re-scoring cells per implemented analytic and regenerating the telemetry layer on Data Components.',
        'Convert unimplemented analytics into a ranked hunt backlog of query-shaped hypotheses, data-source tickets and residual-risk statements.',
        'Design the migration so it survives contact: parameterized ports, schema-drift tests on downstream consumers, and CI-wired layer regeneration.',
      ],
      sections: [
        { h: 'What v18 changed: strategies and analytics become first-class', md: `ATT&CK v18 (October 28, 2025) is the structural release of the decade: detection content moved from prose on technique pages into two first-class object types — **Detection Strategies** and **Analytics** — totaling 898 strategies (691 Enterprise, 124 Mobile, 83 ICS) and 2,032 analytics. Data Components were reworked to version 2.0 and Data Sources were deprecated outright, which breaks every mapping, layer and pipeline built on source fields. The content itself moved too: 12 new Enterprise techniques including T1677 Poisoned Pipeline Execution (compromised CI/CD pipelines) and 29 new software entries including Qilin, Medusa Ransomware and RedLine Stealer. Read the release as a schema migration with new inventory, not a version bump: the objects are machine-readable, they are query specs, and everything downstream that parsed the old fields needs a re-base before the next coverage review, not after it.` },
        { h: 'Reading a Detection Strategy: DET0509 as the anatomy lesson', md: `A strategy states the behavior, then lists the analytics that detect it per platform. DET0509 (T1539, Steal Web Session Cookie) is the worked example: AN1402 (Windows) keys on suspicious access to the browser cookie SQLite store and memory reads or injection against browser processes; AN1403 and AN1404 carry the same behavior to Linux and macOS with platform-specific memory primitives; AN1405 covers Office macros touching browser paths; AN1406 covers the SaaS side — stolen tokens reused from anomalous user agents, IPs or geolocations, including MFA-bypass attempts. Every analytic carries mutable elements — the cookie paths and the token-reuse window — that you set per environment. The other verified strategies show the range: DET0080 correlates multi-signal evidence for T1190 (request, then error, then post-exploit process and egress); DET0430 spans all six T1555 sub-techniques; DET0560 scores Valid Account Abuse across platforms. Anatomy first, then inventory: a strategy is a checklist of behavior variants, and each variant is a detection or a gap.` },
        { h: 'Re-basing the coverage review on strategies', md: `The coverage claim changes grain. A technique cell scored from rule tags was the old unit; the strategy with its analytics is the new one — DET0509 with only the endpoint analytics implemented is partial coverage of session-cookie theft even if the cell glows, because AN1406 is where the replay actually surfaces. The migration is mechanical and scriptable: walk the rule inventory, map each rule to the strategy and analytic it implements, record analytic IDs in rule metadata, and re-score every affected cell as detection, partial or none **per analytic**. The deprecated Data Sources break the telemetry layer built on them, so regenerate it from Data Components v2.0. What Navigator shows afterward is honest in a new way: partial no longer means one narrow rule — it means named analytics you have and named analytics you do not, each arguable on its own evidence.` },
        { h: 'Re-basing the hunt backlog on strategies', md: `Gap analysis inherits the new grain, and the hunt backlog becomes a strategy-driven artifact. For every strategy your threat data cites, the unimplemented analytics are hunt hypotheses in spec form: AN1406 unimplemented means the token-reuse hunt runs on a schedule until it becomes a detection; a strategy with no analytics implemented at all is either a data-source ticket or a documented blind spot with a residual-risk statement. The new techniques set their own requirements — T1677 Poisoned Pipeline Execution is a CI/CD threat whose telemetry most estates have not inventoried — and the 2025-2026 pipeline reporting (stealer logs feeding access brokers) maps almost one-to-one onto the DET0509 family, which makes it the first strategy to base the backlog on. Rank as the coverage lesson taught: threat weight, feasibility, blast radius — now computed per analytic, because feasibility differs wildly between an analytic over telemetry you own and one over telemetry you have never collected.` },
        { h: 'Migration pitfalls and the maintenance loop', md: `Three failure modes to design out. First, **one-for-one transliteration**: an analytic is a behavior spec with mutable elements, not a copy-paste artifact — port it as a query with parameters (cookie paths, reuse windows) and review the port against the strategy page. Second, **silent schema drift**: Data Sources are deprecated, so pipelines still emitting source fields are already lying, and the machine-readable representation moved — re-test every downstream consumer before trusting old exports. Third, **coverage theater at analytic grain**: a strategy scored detection because one of five analytics fires is the old lie with new vocabulary. The maintenance loop stays the coverage lesson\'s own: regenerate layers from inventory by script, wire the rebuild into rule-merge CI, validate sampled analytics by executing the technique, and re-weight the threat layer when the software entries move — 29 new ones in v18 alone.` },
      ],
      tips: [
        'Score coverage per analytic, not per rule tag: DET0509 with AN1402 implemented but AN1406 unimplemented is partial coverage of session-cookie theft, because replay surfaces on the SaaS side.',
        'Treat analytics as query specs with mutable elements — cookie paths and token-reuse windows are parameters you set per environment, not constants to copy from the page.',
        'The deprecated Data Sources break more than labels: every pipeline transform, layer file and gap analysis built on source fields needs re-basing on Data Components v2.0 before the next review.',
        'Start the hunt backlog from the strategies your threat data cites — the DET0509 family maps one-to-one onto the 2025-2026 stealer-to-access-broker pipeline, so it is the first re-base.',
        'Validate a sampled analytic by executing the technique, not by trusting the port: a query that never fired against real cookie-store access is a coverage claim with no evidence.',
      ],
      worked: {
        scenario: 'The quarterly coverage review is due and v18 landed three weeks ago. The current Navigator layer was generated from rule tags against the pre-v18 matrix; the telemetry layer is built on Data Sources that v18 deprecated; and leadership wants the same three artifacts as last quarter — the honest coverage score, the ranked gap list, and the residual-risk statement — plus one new question: what does the session-cookie theft strategy actually cover, given that stealer-driven access is the sector threat. You own the re-base.',
        steps: [
          { action: 'Inventory the strategies that matter to the threat model', detail: 'From sector reporting and the v18 software entries (Qilin, Medusa, RedLine among the new 29), the relevant strategy set is small: the DET0509 session-cookie family, the credential strategy DET0430 spanning T1555.001-.006, DET0560 for valid-account abuse across platforms, and DET0080 for the web-exploit entry. Everything else stays on the old cadence until the next sprint. Scoping first is what makes the migration a two-week exercise and not a rewrite of 898 strategies.' },
          { action: 'Map the rule inventory to strategies and analytics', detail: 'A script walks 218 rules, matches technique tags to the scoped strategies and records which analytic each rule implements. Result: the T1539 cell is covered by two rules that both implement AN1402 (cookie-store file access on Windows) and nothing else; AN1403, AN1404, AN1405 and AN1406 have no implementing rule anywhere in the estate. The two rules are genuine but duplicative — one variant, two rules — which is exactly the coverage-theater shape the coverage lesson warned about, now visible at analytic grain.' },
          { action: 'Regenerate the telemetry layer on Data Components v2.0', detail: 'The old telemetry layer dies with its Data Sources fields; a rebuild on Data Components v2.0 shows the practical truth: file-access telemetry exists on Windows and macOS but not Linux, browser-process memory coverage is EDR-dependent, and the SaaS identity telemetry that AN1406 needs is collected and retained 400 days — collected but unwatched, the purest partial in the estate and the cheapest gap to close.' },
          { action: 'Re-score the cells at analytic grain and validate a sample', detail: 'T1539 re-scores to partial (two of five analytics, both the same variant). T1555 re-scores to partial across three of six sub-techniques. Validation by execution: a lab run of a synthetic cookie read fires both AN1402 rules; a lab replay of a harvested session against the SaaS telemetry raises nothing — confirming the AN1406 gap is real, not a mapping error. The honest coverage number drops one point, and the map gains the only kind of truth leadership can act on.' },
          { action: 'Rank the gaps and cost the fixes', detail: 'AN1406 tops the list: threat weight from the sector stealer pipeline, feasibility high because the telemetry already exists, blast radius high because replay defeats MFA. The fix is one KQL/SPL rule parameterized on the analytic\'s mutable elements — token-reuse window, anomaly axes — with a false-positive forecast of roughly three per week from dormancy patterns, plus a Linux cookie-file telemetry ticket as the data gap. Total ask: two engineering days, no new licensing.' },
          { action: 'Write the residual-risk statement', detail: 'With AN1406 implemented, residual risk is stated in outcomes: Linux and macOS cookie-file access remains telemetry-partial; AN1405 (Office macros touching browser paths) stays unimplemented with email-gateway controls as the compensating control; T1677 has no telemetry inventory at all, recorded as a named unknown with a re-evaluation date rather than a silently empty cell. Each residual carries its compensating control and its date, so the signature covers a known surface.' },
          { action: 'Wire the maintenance loop', detail: 'Layer regeneration joins rule-merge CI so the analytic mapping cannot rot silently; the analytic IDs live in rule metadata as the join key; the threat layer is calendared for re-weighting when the next ATT&CK release adds software entries; and the sampled-by-execution validation moves to a monthly cadence. The re-base finishes as plumbing rather than as a heroic quarterly event, which is the only state in which it survives the year.' },
        ],
        verdict: 'The re-base produces a smaller, truer coverage claim: T1539 scored partial at analytic grain (two of five analytics, one variant, implemented twice), the AN1406 gap found and fixed for two engineering days because the SaaS telemetry already existed, the Linux and macOS cookie telemetry recorded as data gaps with owners, and T1677 carried as a named unknown with a re-evaluation date instead of a silent hole. The evidence is the mapping script\'s output, the lab validation that separated real gaps from mapping errors, and the costed fix with an FP forecast. What remains unknown: how many unscoped strategies carry the same one-variant duplicates, and whether CI/CD telemetry can ever support T1677 analytics — both written into the next review rather than buried. The strategic shift is the grain: coverage is no longer a property of a cell but of an implemented analytic, and the map finally says so.',
      },
      mistakes: [
        'Transliterating analytics one-for-one into rules. An analytic is a behavior spec with mutable elements — port it as a parameterized query reviewed against the strategy page, or the port drifts from the spec on day one.',
        'Letting deprecated Data Sources keep flowing. Every transform, layer and gap analysis built on source fields is now silently wrong; the re-base on Data Components v2.0 is part of the migration, not a follow-up.',
        'Scoring a strategy as covered because one of its analytics fires. That is coverage theater at the new grain — partial is the honest score, and it is more actionable than a green cell.',
        'Re-basing the whole matrix in one program. Scope the first pass to the strategies your threat data cites; the sprint that tries to migrate 898 strategies ships nothing and regresses the old layer.',
        'Trusting the port without executing the technique. A lab-run cookie read and a lab-run session replay are the only evidence that the implemented analytics fire and the gaps are real.',
      ],
      practice: {
        guided: 'Take the worked case\'s telemetry findings — Windows file-access present, Linux absent, SaaS collected but unwatched — and write the data-source ticket for the Linux gap: the analytic it enables, the telemetry fields required, the retention ask, and the detection that becomes possible. Then re-score the T1539 cell after the AN1406 rule ships, and write the one-line reason next to the new score.',
        challenge: 'Your organization runs a CI/CD platform that v18 now covers with T1677 Poisoned Pipeline Execution. Produce the mini assessment: what telemetry the technique would need, which of your pipeline logs could serve as a data component, what a first analytic would look like, and whether the honest coverage score for that cell is none or partial today — with the residual-risk sentence you would attach.',
      },
      takeaway: 'v18 turned ATT&CK detection guidance from prose into inventory: Detection Strategies and Analytics are objects you can map rules onto, score coverage at analytic grain, and port as parameterized queries. The re-base is a scoped sprint — strategies your threat data cites first, telemetry regenerated on Data Components v2.0, deprecated sources retired loudly — and the hunt backlog inherits the specs directly: an unimplemented analytic is a hunt hypothesis waiting for its data source. Score honestly at the new grain, validate by executing techniques, and wire regeneration into CI so the map cannot rot. The payoff is a coverage claim and a hunt backlog that speak the same language as the standard — which is exactly what the next audit and the next pipeline intrusion will ask for.',
      killChain: ['Exploitation', 'Command and Control', 'Actions on Objectives'],
    },
  ],
  // --------------------------------------------------------
  // Knowledge checks — 5 questions per new lesson (server-side)
  // --------------------------------------------------------
  newQuiz: [
    {
      id: 'l3u-01',
      questions: [
        {
          q: 'Exposure monitoring confirms your domain\'s credentials in a fresh stealer dump, with session cookies attached. Containment is starting now. Per the 48-hour disposition, which order is correct?',
          options: [
            'Reset passwords first, then revoke sessions and refresh tokens once the reset tickets complete',
            'Revoke sessions and refresh tokens first, then reset credentials',
            'Wipe and reimage every host named in the dump before touching identity at all',
            'Wait for a replay or a sign-in anomaly before acting — a dump listing alone is not evidence of use',
          ],
          answer: 1,
          explain: 'T1550.004 means a replayed web session cookie survives a password change, so resets alone leave the stolen session valid. Sessions and refresh tokens go first; resets follow. Waiting for observed use burns the 48-hour window CYFIRMA measured.',
          hint: 'Think about what each artifact proves: a cookie is a live session, and a reset does not evict it.',
        },
        {
          q: 'A dormant M365 account shows a successful sign-in from a new consumer ASN with a fresh session cookie — and zero failed authentications before it. What is the correct reading?',
          options: [
            'Benign: no MFA failures means MFA was never challenged, so nothing anomalous happened',
            'Inconclusive: without a failed-login count you cannot score the risk, so archive the finding',
            'A probable T1550.004 session replay: replay bypasses MFA by construction, so success without failure is the signature, not a clean bill',
            'A brute-force success: the absence of failures indicates the adversary guessed the password on the first try',
          ],
          answer: 2,
          explain: 'Cookie replay never fails, so absence of authentication failures is exactly what a replay looks like — the lesson\'s "success without failure" pattern. Treating no failures as all-clear inverts the evidence.',
          hint: 'The pipeline\'s signature is a VALID session, not a broken one — what does MFA see when the cookie is legitimate?',
        },
        {
          q: 'Which hunt best implements the acquisition stage of the stealer pipeline at data-source level?',
          options: [
            'Sweep endpoints for the hashes of known Lumma builds from vendor IOC feeds',
            'Alert on any archive file named like a password dump written to disk',
            'Detect rare processes opening the browser cookie store or accessing browser process memory, per the DET0509 analytics (AN1402-AN1404)',
            'Watch DNS for the dump site\'s current domains and block them at the resolver',
          ],
          answer: 2,
          explain: 'The acquisition behavior — cookie-store file access and browser memory access by a rare process — is the invariant DET0509 specifies; builds churn and run fileless, so hashes and artifact names age out. DNS blocking is a control, not a hunt.',
          hint: 'Behavior over artifacts: what does the stealer do that it cannot change without losing its function?',
        },
        {
          q: 'Law-enforcement partners seize the central C2 of the stealer family in your hunts. What does a Tier-3 hunt program do with the news?',
          options: [
            'Close the standing pipeline hunts — the family is disrupted, so the hypotheses are retired',
            'Run a retrohunt over the seized infrastructure and stand up a resurgence tripwire on provider and delivery shape',
            'Immediately block every IP the seizure announcement lists and file the week\'s report',
            'Escalate to incident response, since a takedown means the estate must already be infected',
          ],
          answer: 1,
          explain: 'The Lumma case is the template: seizure in May, developer back on the XSS forum eleven days later, hosting moved to Selectel, builds gone fileless. Disruption triggers a retrohunt (who talked to it?) and a resurgence tripwire (new ASN, ClickFix shape) — never a close.',
          hint: 'Recall what the developer did eleven days after the May 2025 seizure — and what changed about the builds.',
        },
        {
          q: 'CYFIRMA reporting puts ransomware deployment frequently within 48 hours of credentials surfacing from stealer logs. What is the standing operational consequence for the hunt program?',
          options: [
            'Stealer-log exposure monitoring becomes standing telemetry, and a confirmed log hit opens a hunt with a deadline — use, replay and abuse checked inside the window',
            'The 48-hour figure is a market statistic with no per-estate meaning, so it informs nothing operational',
            'Endpoint hunting moves to a 48-hour retention schedule so evidence cannot age out',
            'Access-broker listings are watched quarterly, since 48 hours is shorter than any listing cycle',
          ],
          answer: 0,
          explain: 'The clock converts exposure monitoring from curiosity into a standing trigger: a log hit is a hunt with a deadline, run before encryption rather than after. The statistic is market-scale, but the response to a hit is per-estate and immediate.',
          hint: 'The lesson\'s whole disposition section is ordered around one clock — where does it start?',
        },
      ],
    },
    {
      id: 'l3u-02',
      questions: [
        {
          q: 'What changed structurally in ATT&CK v18 (October 28, 2025)?',
          options: [
            'Technique pages gained longer prose detection sections and a new Matrix column',
            'Detection content became first-class objects — 898 Detection Strategies and 2,032 Analytics — with Data Components reworked to v2.0 and Data Sources deprecated',
            'The technique set was frozen; only group and software profiles were refreshed',
            'Data Sources replaced Data Components, and detection guidance moved back into the matrices',
          ],
          answer: 1,
          explain: 'v18 moved detection content into Detection Strategies and Analytics as objects (691 Enterprise strategies of the 898 total, plus Mobile and ICS), bumped Data Components to v2.0, and deprecated Data Sources outright. It also added 12 Enterprise techniques including T1677 and 29 software entries.',
          hint: 'Two new object types, one deprecation — and the numbers are 898 and 2,032.',
        },
        {
          q: 'Your estate implements only the endpoint analytics of the session-cookie-theft strategy (AN1402-AN1404); the SaaS token-reuse analytic AN1406 has no rule. How is T1539 coverage scored?',
          options: [
            'Detection — three analytics implemented across platforms is a majority of the strategy',
            'None — the analytic that fires during an actual replay is missing, so nothing is covered',
            'Partial — endpoint acquisition is detected, but replay surfaces on the SaaS side, so the coverage claim is honest only at analytic grain',
            'Full — coverage is a property of the technique cell, and two rules already fire on cookie-store access',
          ],
          answer: 2,
          explain: 'v18\'s grain is the analytic: DET0509 with AN1402-AN1404 implemented but AN1406 unimplemented is partial, because T1550.004 replay — the stage that actually defeats MFA — surfaces in SaaS token reuse, not in the cookie-store read. Scoring the cell green from rule tags is coverage theater.',
          hint: 'Where does a replayed stolen cookie actually become visible — on the endpoint that lost it, or in the identity plane?',
        },
        {
          q: 'A teammate ports AN1406 into a rule by hardcoding the example cookie paths and token-reuse window copied from the strategy page. What did the port get wrong?',
          options: [
            'Nothing — mutable elements are constants every environment shares by design',
            'Mutable elements are environment parameters — cookie paths and reuse windows must be set per estate and documented in the rule, or the analytic drifts from the spec',
            'The window should always be widened to catch more, since false positives are free in hunting',
            'Analytics cannot be ported at all; only the strategy\'s prose description is implementable',
          ],
          answer: 1,
          explain: 'The strategy page marks cookie paths and token-reuse windows as mutable elements precisely because they vary per environment. A port that hardcodes the examples is a spec violation — and widening the window to dodge the question silently widens the detection.',
          hint: 'The lesson calls these "mutable" for a reason — mutable against what?',
        },
        {
          q: 'DET0080 (T1190 Exploit Public-Facing Application) is described as a multi-signal correlation strategy. What is the correct reading of its shape?',
          options: [
            'A single high-fidelity signature on the exploit request itself, tuned to zero false positives',
            'Correlation across signals: the request, the resulting error, and the post-exploitation process and egress behavior — no single signal is the detection',
            'A vulnerability-scan correlation that detects the technique before any exploit is attempted',
            'A WAF rule set that blocks the request so no post-exploitation signal is ever needed',
          ],
          answer: 1,
          explain: 'DET0080\'s value is the multi-signal pattern — request, then error, then post-exploit process and egress — because exploit attempts are noisy and individually ambiguous. It is also the stacking template for the exploit stage of any pipeline hunt.',
          hint: 'The request alone is ambiguous; where does the confidence come from?',
        },
        {
          q: 'Which migration plan for the coverage review is correct after v18?',
          options: [
            'Migrate all 898 strategies in one program so no layer is stale during the transition',
            'Keep the existing layer and add a column noting that Data Sources are deprecated, pending a future release',
            'Scope the first pass to the strategies your threat data cites, map rules to analytics with analytic IDs in metadata, regenerate the telemetry layer on Data Components v2.0, and wire regeneration into rule-merge CI',
            'Rebuild the layer from vendor product coverage matrices, since rule-tag mapping is obsolete under v18',
          ],
          answer: 2,
          explain: 'The lesson\'s plan is a scoped sprint: threat-cited strategies first (the DET0509 family for the stealer pipeline), analytic-grain mapping with IDs recorded, telemetry regenerated on Data Components v2.0 because the old Data Sources fields are deprecated, and CI-wired regeneration so the mapping cannot rot. A 898-strategy big-bang ships nothing.',
          hint: 'Feasibility ranking applies to migrations too — what did the worked case scope its first pass to?',
        },
      ],
    },
  ],
  // --------------------------------------------------------
  // Module assessment (rewind) for soc301-m15 — spans both lessons
  // --------------------------------------------------------
  newRewind: {
    id: 'soc301-m15',
    questions: [
      {
        q: 'Place the 2025-2026 stealer-to-ransomware pipeline stages in the order the telemetry actually appears: which sequence is correct?',
        options: [
          'Access broker listing, stealer infection, credential sale, ransomware deployment',
          'Stealer infection (cookie/credential theft), log sale, broker listing of derived access, session replay or VPN login, ransomware deployment',
          'Ransomware deployment, credential sale, session replay, stealer infection',
          'Session replay, stealer infection, broker listing, ransomware deployment',
        ],
        answer: 1,
        explain: 'The supply chain runs: commodity infostealer acquires credentials and cookies, the log is sold, a broker lists the derived access (VPNs, M365 tenants, cookie-based access at $500-5,000), the buyer replays a session or logs into the sold VPN, and CYFIRMA\'s reporting has ransomware often deployed within 48 hours of the credentials surfacing.',
        hint: 'The infection comes first and the deployment last — what happens in between involves a market.',
      },
      {
        q: 'You need a detection for the moment a harvested session cookie is actually used against M365. Which v18 analytic is the right specification, and why?',
        options: [
          'AN1402 — it covers cookie-store file access on Windows, which is where the cookie was stolen',
          'AN1406 — the SaaS analytic for tokens reused from anomalous user agents, IPs or geolocations, including MFA-bypass attempts; replay surfaces in the identity plane',
          'AN1405 — Office macros touching browser paths are the delivery mechanism for cookie theft',
          'None of them — replay is only detectable by memory forensics on the endpoint',
        ],
        answer: 1,
        explain: 'The theft (AN1402-AN1404) and the use (AN1406) are different analytics at different data sources. A replayed cookie presents in SaaS sign-in telemetry as a valid session from anomalous context — the exact behavior AN1406 specifies — and it never trips MFA, so identity-plane analytics are where use becomes visible.',
        hint: 'The lesson\'s rule: endpoint analytics watch the theft, identity analytics watch the replay.',
      },
      {
        q: 'A stealer log containing your domain\'s accounts surfaced four hours ago. Which containment order matches the 48-hour disposition?',
        options: [
          'Revoke sessions and refresh tokens first, then reset credentials, then hunt for use and isolate confirmed acquisition hosts',
          'Reset all passwords first to lock the adversary out, then begin hunting for replay at leisure',
          'Isolate every host in the estate, then wait for the 48 hours to pass before touching identity',
          'Hunt for ransomware staging first, since encryption is imminent, and defer all credential work',
        ],
        answer: 0,
        explain: 'T1550.004 replay survives a password change, so session and token revocation come first; resets follow; the hunt for use and the isolation of confirmed acquisition hosts run in parallel against the 48-hour clock CYFIRMA measured. Hunting for staging matters, but credential work cannot wait behind it.',
        hint: 'Which containment action survives a password reset — that one goes first.',
      },
      {
        q: 'During the v18 re-base, the T1539 cell of your coverage layer was scored detection from rule tags. After mapping to DET0509, what does an analytic-grain re-score most likely reveal?',
        options: [
          'The score rises to full, because rule tags under v18 count for multiple analytics at once',
          'The score drops to partial or none where only one variant is implemented — for example two AN1402 rules with AN1406 absent — which is the coverage-theater shape at the new grain',
          'The score is unchanged; analytic mapping only renames rules for CI purposes',
          'The cell must be scored none until all five analytics are implemented simultaneously',
        ],
        answer: 1,
        explain: 'Analytic-grain scoring exposes duplicate-variant coverage: two rules implementing the same AN1402 is one variant of five, so the honest score is partial — and the worked case\'s lab replay proved the AN1406 gap was real. This is precisely the drift rule tags hide.',
        hint: 'What did the mapping script find when two rules both claimed the T1539 cell?',
      },
      {
        q: 'Eleven days after the May 2025 Lumma takedown, the developer posts a return on the XSS forum; hosting moves to Selectel; builds go fileless with AI-generated GitHub repos for distribution. What is the correct hunt response?',
        options: [
          'Retire the pipeline hunts — the seizure proved the family\'s infrastructure is permanently gone',
          'Hunt the new addresses from the forum post and keep the old retrohunt running indefinitely',
          'Key resurgence hunts on provider and delivery shape — first-seen destinations on the new ASN, ClickFix-shaped process chains, cookie-store reads — since addresses and builds rotate but the behavior holds',
          'Escalate to law enforcement and pause hunting until the family is re-disrupted',
        ],
        answer: 2,
        explain: 'The resurgence demonstrated exactly what rotates and what holds: addresses, hosting providers and delivery mechanisms change (Selectel, fileless ClickFix, AI-generated repos), while the acquisition behavior and the token-reuse pattern persist. Behavior-shaped tripwires survive the rotation; address watches do not.',
        hint: 'The lesson\'s constant refrain: which indicators survive a recompile and a hosting move?',
      },
    ],
  },

  // --------------------------------------------------------
  // The closing module that slots the new lessons into the navigator
  // --------------------------------------------------------
  newModule: {
    id: 'soc301-m15',
    title: 'Hunting the 2026 Threat Pipeline',
    blurb: 'The 2025-2026 entry path as a standing hunt program: commodity infostealer logs sold to access brokers, cookie- and VPN-based access that defeats MFA, and ransomware inside 48 hours — hunted stage by stage from cookie-store analytics to token-reuse detection, then re-based on ATT&CK v18 so the coverage claim and the hunt backlog speak in Detection Strategies and Analytics.',
    lessonIds: ['l3u-01', 'l3u-02'],
    lab: lab('L3', 'hunt', ['lotl', 'auth-anomalies'], 'advanced', 'standard', 'academy-lab:soc301-m15'),
    labTitle: 'Hunt the stealer-to-ransomware pipeline and re-base coverage on ATT&CK v18',
  },

  // --------------------------------------------------------
  // Sources — ATT&CK v18 pages the lesson set is built on (all opened);
  // pipeline reporting (Microsoft/DOJ/Europol Lumma action May 2025,
  // Trend Micro resurgence, CYFIRMA 2025-2026 market analysis) is
  // cited in text by publisher and date.
  // --------------------------------------------------------
  sources: [
    'https://attack.mitre.org/versions/v18/',
    'https://attack.mitre.org/detectionstrategies/DET0509/',
    'https://attack.mitre.org/detectionstrategies/DET0080/',
    'https://attack.mitre.org/detectionstrategies/DET0430/',
    'https://attack.mitre.org/detectionstrategies/DET0560/',
    'https://attack.mitre.org/techniques/T1539/',
    'https://attack.mitre.org/techniques/T1550/004/',
    'https://attack.mitre.org/techniques/T1555/',
    'https://attack.mitre.org/techniques/T1190/',
    'https://attack.mitre.org/techniques/T1078/',
    'https://attack.mitre.org/techniques/T1677/',
  ],
}
