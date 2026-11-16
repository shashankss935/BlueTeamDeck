// ============================================================
// CyberRange SOC — Cyber Kill Chain teaching model (Academy 2.0)
//
// The dedicated SOC-101 unit teaches all seven stages with this
// data; the interactive explorer renders it; lessons across all
// four courses tag the stages their evidence illustrates, and the
// connected fictional campaign "CRIMSON TOLL" increases in
// complexity from SOC-101 to NET-401.
//
// Teaching stance (do not remove): the kill chain is an attack
// PROGRESSION model, MITRE ATT&CK is a tactics & techniques
// catalog, real intrusions skip and loop stages, and learners
// must classify each stage as Supported / Suspected / Not
// observed / Not applicable — absence of evidence is not evidence
// of absence.
// ============================================================

import type { KillChainStage } from './academy-types'

export interface KillChainStageModel {
  stage: KillChainStage
  n: number
  /** what the attacker is trying to achieve at this stage */
  objective: string
  /** concrete attacker behaviors commonly observed */
  behaviors: string[]
  /** the logs and artifacts that can prove or hint at the stage */
  evidence: string[]
  /** where defenders can catch the stage */
  detection: string[]
  /** legitimate activity that looks like the stage (false-positive traps) */
  benignLookalikes: string[]
  /** questions a good investigator asks at this stage */
  investigationQuestions: string[]
  /** proportionate candidate response actions */
  response: string[]
  /** what this stage's evidence can and cannot establish */
  limitations: string[]
  /** v85 worked example — one coherent attack thread, told phase by
   *  phase (integration of the uploaded SOC course deck: each card
   *  shows techniques + example + detection side by side, so the SAME
   *  intrusion is visible from both sides at every stage). All entities
   *  fictional teaching artifacts, consistent with CRIMSON TOLL. */
  workedExample?: {
    /** attacker techniques in this specific story */
    techniques: string[]
    /** what actually happened, phase by phase */
    example: string[]
    /** the defensive view of the same phase */
    detectionNotes: string[]
  }
}

export const KILL_CHAIN_STAGES: KillChainStageModel[] = [
  {
    stage: 'Reconnaissance',
    n: 1,
    objective: 'Harvest information about the target — people, domains, exposed services, technology stack — to plan the intrusion.',
    behaviors: [
      'DNS enumeration and subdomain brute-forcing of the target\'s domains',
      'Mass scanning of exposed IP ranges (shodan-style + direct SYN scans)',
      'Probing web endpoints for versions, directories, and admin panels',
      'Harvesting employee identities from public sources for phishing lists',
      'Collecting leaked credentials from breach dumps for password reuse',
    ],
    evidence: [
      'Firewall/CDN logs: low-and-slow sweeps, unusual User-Agents,robots.txt fetches',
      'DNS server logs: zone transfer attempts (AXFR), high-volume queries for nonexistent hosts',
      'Auth logs: password-spray patterns (one IP, many usernames, low per-user failure counts)',
      'Threat intel: attacker infrastructure registered days before the campaign',
    ],
    detection: [
      'Rate-based alerts on failed lookups and scans hitting perimeter telemetry',
      'Honeytokens: fake employee mailboxes, decoy subdomains, canary DNS records',
      'External attack-surface monitoring that finds your own exposure first',
    ],
    benignLookalikes: [
      'Your own vulnerability scanners and attack-surface monitors',
      'Security researchers and search engines crawling public pages',
      'B2B partners, job scrapers, and monitoring services probing standard endpoints',
    ],
    investigationQuestions: [
      'Is the source known-bad, a cloud host, or a Tor exit — and is it shared with other targets?',
      'Does the timing/targeting match a campaign (slow, broad, specific)?',
      'Which of our assets did they touch, and is anything missing from telemetry there?',
    ],
    response: [
      'Block/rate-limit the source where proportionate; document IOCs for later correlation',
      'Fix the exposed data or service that made the reconnaissance productive',
      'Raise monitoring on the targeted asset class for the follow-up stages',
    ],
    limitations: [
      'Most reconnaissance happens OUTSIDE your telemetry (OSINT, passive DNS, breach dumps) — a quiet perimeter does not mean no reconnaissance happened',
      'A scan proves someone looked, not that an intrusion followed',
    ],
    workedExample: {
      techniques: [
        'OSINT gathering on finance staff (LinkedIn, conference talks)',
        'Job-posting analysis: "Microsoft 365 shop, heavy Excel use" in a controller job ad',
        'Trial emails to discover the mail format (firstname.lastname@)',
        'DNS enumeration of the victim domain',
      ],
      example: [
        'The controller John Alvarez is identified as the target from public sources.',
        'A controller job posting reveals the finance stack: Microsoft 365, Excel models, a bank-feed add-in.',
        'Probe emails to made-up addresses bounce until j.alvarez@meridian-freight.example does not — the mail format is confirmed.',
        'Conclusion drawn by the attacker: phishing + macro is the cheapest way in.',
      ],
      detectionNotes: [
        'Mostly invisible — this phase happens where you have no logs.',
        'Watch external attack-surface exposure (what the job ads and LinkedIn reveal) rather than hoping to see the recon itself.',
        'Honeytokens (fake employee mailboxes) turn some of this OSINT into observable events.',
      ],
    },
  },
  {
    stage: 'Weaponization',
    n: 2,
    objective: 'Build the attack payload — couple an exploit with a backdoor into a deliverable (document, macro, installer, malicious script).',
    behaviors: [
      'Crafting macro-laden documents or ISO/LNK droppers that fetch staged malware',
      'Packaging RATs/loaders with evasion (obfuscation, packing, sandbox checks)',
      'Registering attacker domains and generating TLS certs for the coming delivery',
      'Reusing or purchasing commodity malware (Emotet-class loaders, infostealers)',
    ],
    evidence: [
      'This stage happens on the ATTACKER\'S infrastructure — defenders almost never see it directly',
      'Indirect evidence: malware families that appear later carry build artifacts, PDB paths, compile timestamps',
      'Sandbox/ANY.RUN-style public reports may show the exact weaponizer behavior',
    ],
    detection: [
      'Mostly indirect: detect the DELIVERY and INSTALLATION artifacts and attribute backward',
      'Threat intel reports describing the weaponizer used by the tracked actor',
    ],
    benignLookalikes: [
      'Software vendors packaging legitimate installers with heavy packing/DRM can resemble malware packing',
      'Red teams and pentest reports describing weaponized payloads',
    ],
    investigationQuestions: [
      'Which malware family/loader is this (from hashes, strings, C2 patterns)?',
      'Is the packer or builder shared with other campaigns (attribution hint, not proof)?',
    ],
    response: [
      'Feed detonated hashes and family IOCs into blocklists and detection content',
      'No direct containment exists for a stage you cannot observe — document and move to delivery',
    ],
    limitations: [
      'You cannot prove weaponization from victim-side logs alone; treat it as inferred unless you hold the sample',
      'File hashes alone never prove impact or full behavior — malware triage requires execution evidence',
    ],
    workedExample: {
      techniques: [
        'Excel macro written as the initial trigger',
        'PowerShell staged for fileless execution',
        'Payload obfuscated and packed',
        'AV evasion tested against common engines before release',
      ],
      example: [
        'The attacker builds Q4_board_summary.xlsx — a real-looking finance file with a macro.',
        'The macro downloads a PowerShell loader from the attacker VPS (198.51.100.77, the CRIMSON TOLL infrastructure).',
        'The chain is designed: macro → PowerShell → in-memory implant, nothing written to disk.',
        'The build is tested against consumer AV until it passes.',
      ],
      detectionNotes: [
        'Invisible by design — this happens on attacker infrastructure.',
        'If you later recover the sample, build artifacts (compile timestamps, PDB paths) attribute backward.',
        'Threat-intel reports on the tooling may pre-warn your detections.',
      ],
    },
  },
  {
    stage: 'Delivery',
    n: 3,
    objective: 'Transmit the weaponized payload to the victim — email, web download, USB, shared drive, or direct exploit against a public service.',
    behaviors: [
      'Spear-phishing with malicious attachments or credential-harvesting links',
      'Drive-by downloads from compromised or attacker-registered sites (SEO poisoning, malvertising)',
      'Abused trusted platforms: file-sharing services, legitimate email marketing tools, cloud storage links',
      'Exploit delivery directly against exposed services (VPN gateways, edge devices)',
    ],
    evidence: [
      'Email gateway logs: sender, SPF/DKIM/DMARC results, attachment hashes, URL rewrites',
      'Proxy/web logs: the HTTP GET that fetched the payload, referrer chain, user-agent',
      'EDR: file-create events with the dropper hash at the moment of delivery',
      'Edge logs: exploit attempts against public-facing services',
    ],
    detection: [
      'Mail-gateway detonation and URL sandboxing',
      'Proxy categories + newly-registered-domain alerts',
      'EDR rules on suspicious attachment execution by the mail client',
    ],
    benignLookalikes: [
      'Marketing automation platforms sending mass attachments through shared infrastructure',
      'Users pulling software from legitimate vendor CDNs that later get flagged by reputation',
      'Phishing SIMULATIONS sent by your own security team',
    ],
    investigationQuestions: [
      'Who received it, who interacted with it, and from what device/account?',
      'Did the gateway/EDR quarantine anything — and did anything slip through before the block?',
      'Can we recover the exact payload (attachment, URL) for hashing and detonation?',
    ],
    response: [
      'Purge the message from all mailboxes (search-and-purge), block sender/URL/hash',
      'Identify EVERY recipient who previewed or executed — delivery scope defines incident scope',
    ],
    limitations: [
      'Gateway "blocked" status does not mean zero exposure — check for delayed or alternate deliveries',
      'URL rewriting breaks the direct link between the email and the fetch unless proxy logs are correlated',
    ],
    workedExample: {
      techniques: [
        'Spear-phishing email with the weaponized attachment',
        'Spoofed internal identity (apparent CEO sender) for authority',
        'Urgency framing to push past skepticism',
      ],
      example: [
        'The email lands: "Financial Report — Board Meeting" from a look-alike CEO address, TO the controller.',
        'Human psychology is the exploited layer — urgency + authority beat the secure-email banner.',
        'The attachment is Q4_board_summary.xlsx from the weaponization phase.',
      ],
      detectionNotes: [
        'Mail-gateway detonation and attachment sandboxing catch the macro before delivery.',
        'SPF/DKIM/DMARC alignment on the look-alike domain fails or partially aligns — a gateway signal.',
        'Search-and-purge across ALL mailboxes defines the delivery scope; one recipient seen is never the whole list.',
      ],
    },
  },
  {
    stage: 'Exploitation',
    n: 4,
    objective: 'Trigger the payload or exploit to execute code inside the victim environment.',
    behaviors: [
      'User opens the weaponized document/enables macros or the LNK/ISO payload',
      'Exploit lands: memory-corruption or deserialization against an exposed service',
      'Abuse of misconfiguration instead of a bug (open relay, unsigned execution paths)',
      'Credential misuse that logs in rather than breaks in (valid accounts)',
    ],
    evidence: [
      'EDR/Sysmon Event ID 1: WINWORD.EXE spawning cmd.exe/powershell.exe — the classic chain',
      'Office applications writing .exe/.js payloads to %TEMP% or %APPDATA%',
      'Server logs: crash/restart patterns, unexpected child processes from web/app servers (IIS→cmd.exe)',
      'Windows Security 4688 process creation with the exploit\'s command line',
    ],
    detection: [
      'Parent-child anomaly rules (Office/script hosts spawning interpreters)',
      'EDR behavioral detections on process injection and script-block logging (PowerShell 4104)',
      'Exploit-protection and fuzzing-telemetry alerts on edge services',
    ],
    benignLookalikes: [
      'Legitimate macro-enabled business documents (finance models, procurement sheets) spawning Excel children',
      'Software installers spawning script hosts; admin tools spawning cmd',
      'SIGNED Microsoft/LOLBin usage by legitimate deployment tooling (SCCM, Intune scripts)',
    ],
    investigationQuestions: [
      'What exactly executed, under which user, on which host, at what time?',
      'Is the parent-child chain consistent with legitimate business automation?',
      'Did the process make network connections — to where (next stage)?',
    ],
    response: [
      'Isolate the host; preserve memory/volatile evidence first when feasible',
      'Disable the involved account if credentials were harvested; kill the offending process tree',
    ],
    limitations: [
      'A suspicious parent-child chain is an INDICATOR, not proof — validate the document and user context',
      'If command-line auditing is off, exploitation may be invisible except for later artifacts',
    ],
    workedExample: {
      techniques: [
        'User execution: macro enabled by the controller',
        'Office spawning PowerShell (LOLBIN chain)',
        'In-memory execution — no file on disk',
      ],
      example: [
        'j.alvarez opens the workbook and enables macros to see the numbers.',
        'EXCEL.EXE spawns powershell.exe with an encoded command — the classic chain.',
        'PowerShell downloads and runs the implant in memory: no new file ever touches disk.',
      ],
      detectionNotes: [
        'EDR/Sysmon Event ID 1: Office → script-host parent-child is the highest-signal rule here.',
        'PowerShell script-block logging (4104) shows the decoded command even when encoded.',
        'Fileless execution is harder to catch — behavioral rules and script logging are the layer that sees it.',
      ],
    },
  },
  {
    stage: 'Installation',
    n: 5,
    objective: 'Establish persistence — survive reboots, logouts, and defensive cleanups so the access outlives the initial exploit.',
    behaviors: [
      'Dropping files to disk and registering Run keys / scheduled tasks / services (Event 7045)',
      'WMI event subscriptions, COM object hijacking, DLL search-order abuse',
      'Webshells planted on internet-facing servers; SSH authorized_keys abuse',
      'Abusing legitimate remote-management tooling (RMM) for durable access',
    ],
    evidence: [
      'Sysmon 12/13 (registry add/set), 11 (file create), Windows 7045 (service install), 4698 (scheduled task)',
      'Linux: crontab changes, systemd unit drops, .ssh/authorized_keys writes, new setuid binaries',
      'EDR: file written to %TEMP% referenced minutes later by a Run key or service',
      'Web server access logs: unusual POSTs to obscure paths followed by small GETs (webshell)',
    ],
    detection: [
      'Baseline diffing: new autoruns, new services, new scheduled tasks on servers',
      'File-reputation + location rules (executables in user-writable paths set to run at boot)',
      'Canary files/keys that alert when touched',
    ],
    benignLookalikes: [
      'Software deployment (SCCM/Intune) installing services and tasks at scale — correlate with change windows',
      'IT admins adding authorized_keys or scheduled maintenance scripts',
      'Vendor updaters writing user-writable locations',
    ],
    investigationQuestions: [
      'What persists, where, under which account — and does it match any change record?',
      'Was the persistence installed by the SAME process/account as the exploitation stage?',
      'Does anything persist OUTSIDE the imaged host (other endpoints, servers, cloud)?',
    ],
    response: [
      'Remove the persistence artifact AND the payload it references — removing one without the other invites return',
      'Rotate credentials exposed to the implanted tooling; treat the host as untrusted until reimaged',
    ],
    limitations: [
      'Not every Windows log-clear (1102) or new service is malicious — maintenance does both; judge by context and corroboration',
      'Fileless or firmware-level persistence leaves minimal disk evidence',
    ],
    workedExample: {
      techniques: [
        'Registry Run key for logon persistence',
        'Scheduled task running every 5 minutes',
        'Persistence that survives reboots and logouts',
      ],
      example: [
        'The implant writes HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run "TollHelper" → the loader path.',
        'A scheduled task re-runs the implant every 5 minutes — access outlives any cleanup short of reimaging.',
        'The same VPS infrastructure (198.51.100.77) is reused for the retrieval URLs.',
      ],
      detectionNotes: [
        'Sysmon 12/13 registry events on Run keys; Windows 4698 on scheduled-task creation.',
        'Baseline diffing: NEW autoruns on a finance workstation with no change record are the tell.',
        'Canary registry keys and startup-folder files alert on touch.',
      ],
    },
  },
  {
    stage: 'Command and Control',
    n: 6,
    objective: 'Open a durable channel to control the implants — issue commands, pull tools, stage data for exfiltration.',
    behaviors: [
      'Periodic beacons (HTTP/S, DNS, or custom protocol) with jitter to blend in',
      'C2 over legitimate services (Telegram, GitHub, cloud storage), domain-fronting, DoH/DoT',
      'Lateral C2 pivots: internal implants talking to a staging host before egress',
      'Encrypted channels hiding payloads behind TLS with forged or short-lived certs',
    ],
    evidence: [
      'Proxy/Zeek conn.log: regular-interval outbound connections, low per-session bytes, long durations',
      'DNS logs: high-entropy subdomains, unusually long query names, new NXDomain patterns (DGA)',
      'EDR netconn: the PERSISTENT process (not the browser) making the outbound calls',
      'JA3/TLS fingerprints mismatched with the claimed application',
    ],
    detection: [
      'Beaconing analytics (interval regularity, entropy of timing), rare-destination scoring',
      'Reputation on new infrastructure + cert transparency monitoring',
      'NDR anomaly models on east-west and egress traffic',
    ],
    benignLookalikes: [
      'EDR/AV agents, telemetry, update and licensing beacons — regular by design (know your noise)',
      'Long-polling SaaS clients, chat/VOIP keepalives, backup agents',
      'CDN-fronted enterprise apps with rotating infrastructure',
    ],
    investigationQuestions: [
      'Which process owns the connection, and is that process expected to talk to the internet at all?',
      'How regular is the timing, and what is the bytes-in/bytes-out shape (C2 vs exfil vs update)?',
      'How many hosts touch the same destination (one implant or a fleet)?',
    ],
    response: [
      'Sinkhole/block the C2 — AFTER scoping, so you do not blind yourself to other compromised hosts',
      'Isolate implant hosts; capture the C2 traffic/config for IOC extraction',
    ],
    limitations: [
      'Encrypted traffic hides content — you analyze metadata, timing, and endpoints, not payloads',
      'One blocked domain rarely stops the actor: expect fallback infrastructure and hunt for its pattern',
    ],
    workedExample: {
      techniques: [
        'HTTPS beaconing to attacker infrastructure',
        '60-second interval with jitter to mimic legitimate traffic',
        'Domain chosen to look like a software update service',
      ],
      example: [
        'The implant beacons to updates-cdn[.]example every 60s ±12s — low-volume, regular, unremarkable.',
        'Each beacon sends system info and receives commands; it looks like just another update check on the proxy.',
        'This is the SAME beaconing pattern the CRIMSON TOLL campaign evidence records — 1,900+ POSTs over 9 days.',
      ],
      detectionNotes: [
        'Beaconing analytics on proxy/Zeek data: interval regularity is visible even through TLS.',
        'Rare-destination scoring and newly-registered-domain alerts flag the C2 host.',
        'EDR netconn shows WHICH process owns the connection — the persistent implant, not a browser.',
      ],
    },
  },
  {
    stage: 'Actions on Objectives',
    n: 7,
    objective: 'Execute the mission: exfiltrate data, deploy ransomware, sabotage, or pivot to fresh targets.',
    behaviors: [
      'Mass data staging (archives in %TEMP%), then slow or bursty exfiltration over C2 or cloud storage',
      'Credential dumpdump → privilege escalation → domain-wide access (DCSync, golden ticket)',
      'Ransomware deployment: shadow-copy deletion, encryption at scale, ransom notes',
      'Reconnaissance of NEW targets using the foothold (attackers treat you as their pivot)',
    ],
    evidence: [
      'Volume anomalies: archive creation, multi-GB egress, odd-hours transfer bursts',
      'Identity: 4662 object operations (DS-Replication-Get-Changes), new admin group members (4728)',
      'Ransomware precursors: vssadmin delete shadows, mass file renames, EDR tamper events',
      'Access logs: bulk reads from file servers by accounts that never read them before',
    ],
    detection: [
      'DLP/data-volume analytics and egress alerting',
      'Honey hashes/documents and decoy shares that trigger on access',
      'High-value asset monitoring: DCs, backup servers, executive mailboxes',
    ],
    benignLookalikes: [
      'Legitimate large backups, migrations, and data warehouse ETL jobs (check the schedule/change record)',
      'Admin bulk operations during incidents — correlate with the response ticket',
    ],
    investigationQuestions: [
      'What data was staged/accessed/removed — classification, volume, owners?',
      'What did the attacker DO vs TOUCH (regulatory scope differs materially)?',
      'Are the objectives complete, ongoing, or interrupted — what remains at risk right now?',
    ],
    response: [
      'Execute the IR plan: containment proportionate to business impact, then eradication and recovery',
      'Legal/privacy escalation for confirmed data theft; preserve evidence for forensics',
    ],
    limitations: [
      'Exfiltration is often invisible without egress telemetry — "no exfil seen" ≠ "no exfil happened"',
      'Encrypted or attacker-controlled channels can hide objectives until internal artifacts reveal them',
    ],
    workedExample: {
      techniques: [
        'Credential harvesting with Mimikatz (in-memory, fileless)',
        'Lateral movement toward the finance server',
        'Data staged as an archive, then exfiltrated to attacker storage',
      ],
      example: [
        'The implant dumps credentials from memory and finds a domain account with finance-server access.',
        'Lateral movement reaches FRT-APP-02; freight-rate files are located and staged as freight-rates.7z.',
        'The archive uploads to the attacker\'s storage — the mission completes. This is where the CRIMSON TOLL story was interrupted: the staging was captured, the egress was not.',
      ],
      detectionNotes: [
        'DLP/data-volume analytics and egress alerting on multi-GB outbound transfers.',
        'Honey documents and decoy shares trip when touched — even encrypted exfil must READ the data first.',
        'Identity telemetry (4662 replication events, new admin group members) exposes the credential-harvest path.',
      ],
    },
  },
]

// ------------------------------------------------------------
// CRIMSON TOLL — one connected fictional campaign, told four
// times at increasing depth across the four courses. All hosts,
// users, IPs, domains and hashes below are FICTIONAL teaching
// artifacts. Never present them as live telemetry.
// ------------------------------------------------------------

export interface CampaignStageEvidence {
  stage: KillChainStage
  /** learner classification state the explorer asks for */
  status: 'supported' | 'suspected' | 'not-observed' | 'not-applicable'
  /** why that classification is right — teaches evidence discipline */
  rationale: string
  /** the artifact bundle the explorer shows for this stage */
  artifacts: string[]
}

export const CRIMSON_TOLL: {
  name: string
  summary: string
  victim: string
  stages: CampaignStageEvidence[]
  /** how each course meets the same campaign */
  courseLenses: Array<{ course: string; lens: string }>
} = {
  name: 'CRIMSON TOLL',
  summary: 'A financially motivated intrusion begins with a single harvested credential and ends with attempted ransomware deployment. The same fictional campaign is analyzed at four depths.',
  victim: 'Meridian Freight (fictional logistics company, ~2,000 endpoints)',
  stages: [
    {
      stage: 'Reconnaissance',
      status: 'suspected',
      rationale: 'A credential later used in the intrusion appeared in a breach dump three weeks earlier — consistent with reconnaissance and harvesting, but the harvest itself was never observed in our telemetry.',
      artifacts: [
        'Breach-dump entry: j.alvarez@meridian-freight.example (password reused from a 2024 gaming forum leak)',
        'Passive-DNS note: toll-portal.meridian-freight.example enumerated by a residential proxy two weeks before first access',
      ],
    },
    {
      stage: 'Weaponization',
      status: 'not-observed',
      rationale: 'The intrusion used VALID credentials, not a weaponized payload — no artifact was built for delivery. The stage is classified not applicable rather than missed.',
      artifacts: [
        'No attachment, dropper, or exploit payload ever recovered',
        'Attacker infrastructure: a single VPS (198.51.100.77) with a freshly issued TLS certificate',
      ],
    },
    {
      stage: 'Delivery',
      status: 'supported',
      rationale: 'The "delivery" of the attacker was a successful authentication with stolen credentials over VPN — observed directly in VPN gateway logs.',
      artifacts: [
        'VPN gateway: 2026-03-04T02:14Z user j.alvarez authenticated from 198.51.100.77 (geo never seen for this user)',
        'MFA push APPROVED at 02:14 — token fatigue suspected; no approval log beyond the gateway row',
      ],
    },
    {
      stage: 'Exploitation',
      status: 'supported',
      rationale: 'With valid access no exploit was needed: the attacker validated permissions and reached internal resources — exploitation by legitimate authentication.',
      artifacts: [
        'Windows Security 4624 Logon Type 10 (RemoteDesktop) on FRT-APP-02 as j.alvarez from the VPN pool',
        '4647/4634 pairs show exploratory logons to three servers within 40 minutes',
      ],
    },
    {
      stage: 'Installation',
      status: 'supported',
      rationale: 'Persistence was installed on the first server: a scheduled task re-creating a reverse proxy — captured by Sysmon and Windows eventing.',
      artifacts: [
        'Sysmon EID 13: HKCU\\...\\Run value "TollHelper" → %APPDATA%\\th\\th.exe (SHA256 e3b0…c442 fictional)',
        'Windows 4698: scheduled task \\Updates\\TollHelper created by j.alvarez on FRT-APP-02 at 02:51Z',
      ],
    },
    {
      stage: 'Command and Control',
      status: 'supported',
      rationale: 'th.exe beaconed every 60s ±12s to the VPS for 9 days — classic periodicity with jitter, confirmed by proxy logs and EDR network events.',
      artifacts: [
        'Proxy: 1,900+ POSTs to updates-cdn[.]example (fictional), ~2 KB each, 60s±12s interval, UA "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TollSync/1.2"',
        'EDR: process th.exe (parent: svchost -k netsvcs -p -s Schedule) → 198.51.100.77:443',
      ],
    },
    {
      stage: 'Actions on Objectives',
      status: 'suspected',
      rationale: 'Credential dumping tools were staged and an archive named freight-rates.7z appeared in %TEMP%; bulk egress was NOT captured on the egress tap for that window — attempted objectives, theft unproven.',
      artifacts: [
        'Sysmon EID 1: powershell.exe -enc SQBFAFgA… (decoded: comsvcs MiniDump of lsass) — flagged and blocked by EDR',
        'File create: C:\\Users\\j.alvarez\\AppData\\Local\\Temp\\freight-rates.7z (212 MB) at 03:58Z, never seen in proxy/egress totals',
        'Ransom note precursor: icacls /grant on two file shares at 04:10Z — interrupted by containment',
      ],
    },
  ],
  courseLenses: [
    { course: 'SOC-101', lens: 'Recognize which alerts map to which stages; classify stages from single-source evidence; understand why "not observed" is a valid, important finding.' },
    { course: 'SOC-201', lens: 'Reconstruct the multi-source timeline (VPN → logons → Run key → beacons → staging), scope the compromise, and recommend proportionate containment.' },
    { course: 'SOC-301', lens: 'Design behavioral hunts that would have caught the beacon on day one (without reputation intel), and write the detection that closes the gap.' },
    { course: 'NET-401', lens: 'Read the same intrusion from the wire: VPN flow, RDP session, beacon timing/bytes on the proxy and Zeek records, and the egress gap that hid the exfil.' },
  ],
}

/** stages mentioned by a lesson's evidence — helper for the context panel */
export function stageByName(n: KillChainStage): KillChainStageModel | undefined {
  return KILL_CHAIN_STAGES.find((s) => s.stage === n)
}
