// ============================================================
// CyberRange SOC — Framework Library (Cyber Kill Chain + MITRE
// ATT&CK). Client-safe teaching data: the full ATT&CK Enterprise
// tactic model, the techniques this platform actually exercises
// through its alert templates, kill-chain mappings and per-tier
// (L1/L2/L3) usage lenses.
//
// Teaching stance (mirrors kill-chain.ts, do not remove):
// the kill chain is an attack PROGRESSION model, ATT&CK is a
// tactics & techniques CATALOG; real intrusions skip and loop
// stages; absence of evidence is not evidence of absence.
// Technique descriptions follow the public MITRE ATT&CK
// Enterprise knowledge base (attack.mitre.org), condensed for
// analyst training.
//
// ATT&CK alignment: v20 (released 2026-10-13). The Enterprise
// matrix has 15 tactics since v19 (April 2026) split the former
// Defense Evasion tactic into Stealth (TA0005 — concealment,
// blending in) and Defense Impairment (TA0112 — breaking
// defensive mechanisms and tooling). Live counts verified
// against attack.mitre.org on 2026-11-10 — see ATTACK_META.
// ============================================================

import type { KillChainStage } from './academy-types'

/* ---------------- tier lenses ---------------- */

export interface TierLens {
  l1: string
  l2: string
  l3: string
}

/* ---------------- ATT&CK Enterprise version metadata ---------------- */

/**
 * Live-matrix metadata, sourced from attack.mitre.org.
 * v20 (2026-10-13): Enterprise = 15 tactics / 227 techniques /
 * 479 sub-techniques / 178 groups / 842 software / 44 mitigations.
 * v19 (2026-04-28) split the former Defense Evasion tactic into
 * Stealth (TA0005) and Defense Impairment (TA0112).
 */
export const ATTACK_META = {
  version: 'v20',
  released: 'October 13, 2026',
  domain: 'Enterprise',
  tactics: 15,
  techniques: 227,
  subTechniques: 479,
  groups: 178,
  software: 842,
  mitigations: 44,
  source: 'attack.mitre.org',
  verifiedOn: '2026-11-10',
} as const

/* ---------------- ATT&CK Enterprise tactics ---------------- */

export interface AttackTactic {
  id: string
  name: string
  /** what the attacker is trying to achieve while operating in this tactic */
  goal: string
  blurb: string
  /** where this tactic usually sits on the Cyber Kill Chain */
  killChain: KillChainStage[]
  /** how each analyst tier works with this tactic */
  tier: TierLens
}

export const ATTACK_TACTICS: AttackTactic[] = [
  {
    id: 'TA0043', name: 'Reconnaissance',
    goal: 'Harvest information about the target to plan the intrusion.',
    blurb: 'The adversary collects people, domains, exposed services and technology details — mostly from OUTSIDE your telemetry (OSINT, scanning, breach dumps).',
    killChain: ['Reconnaissance'],
    tier: {
      l1: 'Recognize external scanning/spray noise for what it is; classify and document rather than chase.',
      l2: 'Correlate sweep patterns across sources and check whether any target was actually reached afterwards.',
      l3: 'Run external attack-surface hunts; turn recon telemetry into early-warning detections and honeytokens.',
    },
  },
  {
    id: 'TA0042', name: 'Resource Development',
    goal: 'Establish the infrastructure and capabilities the intrusion will use.',
    blurb: 'Buying domains, renting VPS, registering TLS certs, obtaining or building malware — almost never visible in victim telemetry; inferred from intel.',
    killChain: ['Weaponization'],
    tier: {
      l1: 'Understand that "newly registered domain" alerts are the visible tail of this tactic.',
      l2: 'Pivot on infrastructure (registrar, cert, hoster) to link one campaign to others.',
      l3: 'Track infrastructure overlaps and feed newly observed attacker assets into detection content.',
    },
  },
  {
    id: 'TA0001', name: 'Initial Access',
    goal: 'Get the first foothold inside the network.',
    blurb: 'Phishing, exploiting a public-facing service, valid accounts bought or phished, or access through a partner — the entry point of most incidents.',
    killChain: ['Delivery', 'Exploitation'],
    tier: {
      l1: 'Triage the delivery artifacts: email headers, sandbox verdicts, VPN/edge auth logs. Scope every recipient.',
      l2: 'Determine HOW entry happened and whether it succeeded: correlate gateway blocks with endpoint executions.',
      l3: 'Hunt for earlier, missed deliveries of the same campaign; design detections for the access pattern itself.',
    },
  },
  {
    id: 'TA0002', name: 'Execution',
    goal: 'Run the attacker’s code inside the victim environment.',
    blurb: 'Macros and droppers, script interpreters (PowerShell, JavaScript), WMI, user-executed payloads — where victim-side telemetry usually gets good.',
    killChain: ['Exploitation'],
    tier: {
      l1: 'Read process trees: office app spawning cmd/powershell is the classic chain; capture the hash and command line.',
      l2: 'Reconstruct what the executed code DID: child processes, files written, network calls in one timeline.',
      l3: 'Tune noisy script detections and write parent-child analytics that survive legitimate automation.',
    },
  },
  {
    id: 'TA0003', name: 'Persistence',
    goal: 'Keep access across reboots, logouts and defensive cleanups.',
    blurb: 'Run keys, scheduled tasks, services, accounts, webshells, authorized_keys — the access must outlive the initial exploit.',
    killChain: ['Installation'],
    tier: {
      l1: 'Flag new autoruns/services/tasks and check them against change records before calling them malicious.',
      l2: 'Correlate the persistence to the SAME actor timeline (process, account, host) and enumerate EVERY mechanism planted.',
      l3: 'Baseline-diff the estate for new persistence at scale; plan eradication that removes payload AND mechanism.',
    },
  },
  {
    id: 'TA0004', name: 'Privilege Escalation',
    goal: 'Gain higher-level permissions — often SYSTEM, root, or domain admin.',
    blurb: 'Exploiting bugs, abusing sudo, escaping containers, token manipulation — usually follows or overlaps Execution and Persistence.',
    killChain: ['Exploitation', 'Installation'],
    tier: {
      l1: 'Notice the context: a normal user context suddenly invoking admin tooling is the flag, not the tool itself.',
      l2: 'Trace what the elevated access unlocked: new group memberships, new logons, new reachable assets.',
      l3: 'Hunt for escalation primitives estate-wide and harden the detections around them (EDR policy, patch gaps).',
    },
  },
  {
    id: 'TA0005', name: 'Stealth',
    goal: 'Hide and conceal hostile actions so they look like normal behavior.',
    blurb: 'Masquerading as legitimate binaries, obfuscated payloads, hidden files and accounts, selective indicator cleanup — concealment WITHOUT touching security controls: defenses stay up, they just never notice. (Renamed from “Defense Evasion” when ATT&CK v19 split it in two.)',
    killChain: ['Exploitation', 'Installation', 'Command and Control'],
    tier: {
      l1: 'Masquerading and obfuscation alerts are context plays: an unsigned binary named svchost.exe in Temp is a flag — check name vs path vs signer before dismissing.',
      l2: 'Reconstruct what was hidden and for how long: renamed binaries, hidden files and mailbox rules, encoded payloads — correlate with the actor timeline.',
      l3: 'Hunt look-alike names/locations and encoded payloads; baseline the legitimate noise first so detections survive admin obfuscation.',
    },
  },
  {
    id: 'TA0112', name: 'Defense Impairment',
    goal: 'Break security mechanisms, pipelines and tooling so defenders cannot see or trust what is happening.',
    blurb: 'AV/EDR disabled or uninstalled, event and cloud logs stopped or cleared, trust controls subverted, registry and policy tampered — the attacker edits the DEFENSE layer itself. Log-gap and tamper alerts are the classic near-zero-noise escalation signals. (Born in ATT&CK v19 when Defense Evasion split.)',
    killChain: ['Exploitation', 'Installation', 'Command and Control'],
    tier: {
      l1: 'Treat AV-disable, log-stop and log-clear alerts as HIGH-priority: they usually mean the attacker is already inside.',
      l2: 'Establish WHAT was impaired and the blind window — which tools, which logs, from when to when. The gap has edges; hunt both sides of it.',
      l3: 'Hunt INSIDE the gaps (alternate telemetry: netflow, proxy, cloud logs, agent heartbeats) and build tamper-resilient collection: protected logging, redundant pipelines.',
    },
  },
  {
    id: 'TA0006', name: 'Credential Access',
    goal: 'Steal account names and passwords, tokens and tickets.',
    blurb: 'Brute force, spraying, kerberoasting, LSASS dumping, MFA fatigue, token theft — credentials turn "hacked in" into "logged in".',
    killChain: ['Exploitation', 'Actions on Objectives'],
    tier: {
      l1: 'Distinguish brute force (many per account) from spray (one password, many accounts) and check for any SUCCESS.',
      l2: 'Assume harvested credentials are valid until proven otherwise: reset, revoke sessions, review account history.',
      l3: 'Hunt for low-and-slow sprays below lockout thresholds and credential-dump precursors (LSASS access patterns).',
    },
  },
  {
    id: 'TA0007', name: 'Discovery',
    goal: 'Explore the environment: what accounts, hosts, services and shares exist.',
    blurb: 'Network scans, account enumeration, remote-system discovery — the attacker reads your environment the way your IT team does.',
    killChain: ['Command and Control', 'Actions on Objectives'],
    tier: {
      l1: 'Separate admin/SCCM/agent scanning from novel sources; the source and rhythm matter more than the technique.',
      l2: 'Correlate discovery with the following actions: what the attacker learned is what they will use next.',
      l3: 'Model "normal discovery" per role so novel enumeration patterns stand out; feed intel back to asset inventory.',
    },
  },
  {
    id: 'TA0008', name: 'Lateral Movement',
    goal: 'Pivot from the first foothold to other hosts and assets.',
    blurb: 'RDP, SMB/admin shares, WMI, PsExec-style tooling, lateral tool transfer — the moment an incident stops being "one endpoint".',
    killChain: ['Command and Control'],
    tier: {
      l1: 'Recognize remote-execution parents and flag unusual source→destination admin patterns.',
      l2: 'Scope the movement: which accounts, which hosts, which direction — build the pivot graph and the timeline.',
      l3: 'Hunt east-west auth anomalies (NTLM patterns, rare admin paths) and design movement-canary detections.',
    },
  },
  {
    id: 'TA0009', name: 'Collection',
    goal: 'Gather the data the mission is about — before it leaves.',
    blurb: 'Reading cloud storage, dumping repositories, staging archives in %TEMP% — collection often happens where egress telemetry is blind.',
    killChain: ['Actions on Objectives'],
    tier: {
      l1: 'Flag bulk reads and archive creation against the user’s role and history.',
      l2: 'Scope WHAT was collected (classification, volume, owners) — regulatory impact hinges on it.',
      l3: 'Honey hashes, decoy shares and volume analytics: build collection canaries that trigger on touch.',
    },
  },
  {
    id: 'TA0011', name: 'Command and Control',
    goal: 'Maintain a durable channel to control the implants.',
    blurb: 'Periodic beacons with jitter, C2 over legitimate services, DGA domains, non-standard ports — the heartbeat of an active intrusion.',
    killChain: ['Command and Control'],
    tier: {
      l1: 'Check WHO owns the connection (process, not browser) and whether the destination is new, rare or flagged.',
      l2: 'Characterize the channel: interval regularity, bytes in/out, host spread — sinkhole only AFTER scoping.',
      l3: 'Beaconing analytics (interval entropy, rare-destination scoring), JA3/TLS fingerprinting, fallback-infrastructure hunts.',
    },
  },
  {
    id: 'TA0010', name: 'Exfiltration',
    goal: 'Get the collected data out of the network.',
    blurb: 'Over the C2 channel, alternative protocols, cloud storage, even USB — often invisible without egress telemetry; "not seen" ≠ "did not happen".',
    killChain: ['Actions on Objectives'],
    tier: {
      l1: 'Treat volume anomalies and odd-hour transfer bursts as escalations, not curiosities.',
      l2: 'Weigh volume against destination and job context; distinguish exfil from backup/migration with change records.',
      l3: 'Correlate egress with collection artifacts (staged archives) to prove or bound theft; write the data-impact assessment.',
    },
  },
  {
    id: 'TA0040', name: 'Impact',
    goal: 'Disrupt, destroy or monetize: ransomware, DoS, resource hijacking, sabotage.',
    blurb: 'Encryption for impact, shadow-copy deletion, cryptomining, DDoS — visibility is usually excellent here, but the damage clock is already running.',
    killChain: ['Actions on Objectives'],
    tier: {
      l1: 'Escalate immediately: Impact-stage alerts are live incidents, not triage items.',
      l2: 'Scope the impact envelope: hosts encrypted, services stopped, data affected — drive the containment call.',
      l3: 'Pre-position detections on impact PRECURSORS (vssadmin, mass renames, EDR tamper) to buy the minutes that matter.',
    },
  },
]

/* ---------------- ATT&CK techniques ---------------- */

export interface AttackTechnique {
  id: string
  name: string
  tactic: string            // ATTACK_TACTICS.name
  /** condensed, teaching-accurate description of the technique */
  what: string
  /** telemetry / data sources that can see this technique */
  sources: string[]
  /** concrete detection advice */
  detection: string[]
  /** benign activity that looks like this technique (FP traps) */
  lookalikes: string[]
  /** usual kill-chain placement */
  killChain: KillChainStage[]
}

export const ATTACK_TECHNIQUES: AttackTechnique[] = [
  /* ---- Reconnaissance ---- */
  {
    id: 'T1595', name: 'Active Scanning', tactic: 'Reconnaissance',
    what: 'The adversary probes the target’s IP ranges, services or web applications directly — SYN sweeps, version checks, directory brute-forcing. It is a preparatory action: a scan proves someone looked, not that an intrusion followed.',
    sources: ['Firewall/CDN logs', 'IDS/IPS', 'WAF logs', 'DNS server logs'],
    detection: ['Rate-based alerts on failed lookups and sweep patterns at the perimeter', 'Honeytokens and decoy subdomains that alert when enumerated', 'Alert on unusual User-Agents and robots.txt/sitemap fetching patterns'],
    lookalikes: ['Your own vulnerability scanners and attack-surface monitors', 'Security researchers and search-engine crawlers', 'B2B partners and monitoring services probing standard endpoints'],
    killChain: ['Reconnaissance'],
  },
  {
    id: 'T1595.002', name: 'Vulnerability Scanning', tactic: 'Reconnaissance',
    what: 'A focused variant of active scanning: the adversary sends probes that fingerprint versions and known CVEs of exposed services, mapping what is exploitable before touching anything else.',
    sources: ['IDS/IPS signatures', 'WAF logs', 'Firewall logs'],
    detection: ['Signature-based detection of scanner toolkits (Nmap/Nessus-style patterns)', 'Alert on scan traffic directed at internet-facing assets from novel sources'],
    lookalikes: ['Authorized pentests and scheduled vulnerability scans — check the change calendar', 'Vendor agent self-checks'],
    killChain: ['Reconnaissance'],
  },

  /* ---- Resource Development ---- */
  {
    id: 'T1583', name: 'Acquire Infrastructure', tactic: 'Resource Development',
    what: 'The adversary buys or rents what the intrusion needs: domains, VPS/botnets, TLS certificates, residential proxies. Victim telemetry almost never shows this stage — it surfaces indirectly as "newly registered domain" or first-seen-IP alerts.',
    sources: ['CT logs (certificate transparency)', 'Passive DNS', 'Threat intel feeds'],
    detection: ['Alert on newly registered domains referenced in email or DNS', 'Correlate infrastructure across campaigns (registrar, hoster, cert fingerprint)'],
    lookalikes: ['Legitimate marketing sends from freshly registered campaign domains', 'New SaaS vendors rolling out infrastructure'],
    killChain: ['Weaponization'],
  },
  {
    id: 'T1588', name: 'Obtain Capabilities', tactic: 'Resource Development',
    what: 'The adversary acquires malware, exploits or tooling — buying commodity loaders, downloading open-source red-team tools, or building custom payloads. Detection is indirect: the CAPABILITIES later appear in Delivery/Execution.',
    sources: ['Malware repo intel', 'Sandbox detonation reports'],
    detection: ['Threat-intel matching of later-delivered hashes to known malware families', 'Track tooling reuse across campaigns for attribution hints'],
    lookalikes: ['Red-team tooling purchases by your own security team'],
    killChain: ['Weaponization'],
  },

  /* ---- Initial Access ---- */
  {
    id: 'T1566', name: 'Phishing', tactic: 'Initial Access',
    what: 'The adversary sends email or messages that trick the victim into revealing credentials or executing a payload. It is the most common initial-access technique; the delivery scope (every recipient) defines the minimum incident scope.',
    sources: ['Email gateway logs', 'Mailbox audit logs', 'Web proxy'],
    detection: ['Gateway detonation and URL sandboxing', 'Sender-authentication analytics (SPF/DKIM/DMARC anomalies)', 'Newly-registered-domain alerts on link targets'],
    lookalikes: ['Your own phishing simulations', 'Legitimate marketing automation on shared infrastructure'],
    killChain: ['Delivery'],
  },
  {
    id: 'T1566.001', name: 'Spearphishing Attachment', tactic: 'Initial Access',
    what: 'A targeted phishing email carries a weaponized attachment (macro document, ISO/LNK dropper, archive). Execution happens when the user opens it — so the gateway verdict alone is not enough: who OPENED it decides the incident.',
    sources: ['Email gateway sandbox', 'EDR file-create events', 'Proxy logs'],
    detection: ['Flag office/script attachments that fetch remote payloads on open', 'Correlate attachment hash against endpoint telemetry for every recipient'],
    lookalikes: ['Macro-enabled business documents (finance models, procurement sheets)', 'Password-protected invoices that finance teams legitimately expect'],
    killChain: ['Delivery'],
  },
  {
    id: 'T1566.002', name: 'Spearphishing Link', tactic: 'Initial Access',
    what: 'The phish delivers a LINK — usually to a credential-harvesting look-alike page. A form POST to the fake page means credentials were likely harvested: treat the account as compromised until reset and session review are done.',
    sources: ['Web proxy logs', 'Email gateway URL rewrite telemetry', 'DNS logs'],
    detection: ['Proxy category + intel verdict on look-alike domains', 'Alert on submitted_form_fields containing password patterns to novel domains'],
    lookalikes: ['SSO portals behind new vanity domains during migrations'],
    killChain: ['Delivery'],
  },
  {
    id: 'T1190', name: 'Exploit Public-Facing Application', tactic: 'Initial Access',
    what: 'The adversary exploits a bug in an internet-facing service — the VPN gateway, edge device, web app — to run code or gain access without any user involvement. Watch for exploit probes followed by unexpected child processes on the server.',
    sources: ['WAF', 'Edge/VPN gateway logs', 'Server EDR', 'Web server access logs'],
    detection: ['Exploit-pattern signatures at the WAF + server-side process telemetry', 'Unexpected child processes (IIS/Apache → cmd.exe) on app servers'],
    lookalikes: ['Authorized pentest traffic — correlate with the test window', 'Scanner noise against known-patched endpoints'],
    killChain: ['Delivery', 'Exploitation'],
  },
  {
    id: 'T1078', name: 'Valid Accounts', tactic: 'Initial Access',
    what: 'The adversary logs in with credentials that are genuinely valid — phished, bought, sprayed or reused. There is no exploit to catch: the abuse looks exactly like a legitimate logon until you compare context (geo, device, time, history).',
    sources: ['Identity provider logs', 'VPN gateway', 'Windows 4624', 'CloudTrail'],
    detection: ['Impossible-travel and geo/velocity analytics', 'First-seen device/ASN checks on privileged accounts', 'MFA-fatigue detection (approval storms)'],
    lookalikes: ['Traveling users, new laptops, VPN concentrator changes', 'Shared/service accounts used by scheduled jobs'],
    killChain: ['Delivery', 'Exploitation'],
  },
  {
    id: 'T1133', name: 'External Remote Services', tactic: 'Initial Access',
    what: 'VPN, RDP gateways and other remote-access services are abused to log in — with stolen credentials or by exploiting the gateway itself. It is both an Initial Access and a Persistence technique: the same door is reused to return.',
    sources: ['VPN gateway logs', 'Identity provider', 'Firewall'],
    detection: ['Geo/velocity and never-seen-before source analytics on VPN auth', 'Alert on MFA push storms followed by approval'],
    lookalikes: ['Legitimate travelers and home-office users on new networks'],
    killChain: ['Delivery'],
  },
  {
    id: 'T1656', name: 'Impersonation', tactic: 'Initial Access',
    what: 'The adversary pretends to be a trusted person or brand — a CEO wire request, a fake helpdesk, a supplier look-alike domain — to obtain money, access or information without touching technology until the very end.',
    sources: ['Email gateway', 'Finance/workflow tickets'],
    detection: ['Look-alike domain analytics on sender domains', 'Process changes on payment/BEC keywords in subject lines'],
    lookalikes: ['Real executives emailing from personal accounts on vacation'],
    killChain: ['Delivery'],
  },
  {
    id: 'T1195', name: 'Supply Chain Compromise', tactic: 'Initial Access',
    what: 'The adversary poisons something the victim TRUSTS: a software update, a vendor build pipeline, a dependency. The payload arrives with valid signatures and change-approved timing — trust itself is the attack vector.',
    sources: ['SCA/dependency scanning', 'EDR on build/update paths', 'Vendor hashes from intel'],
    detection: ['Hash-match update binaries against vendor-published checksums', 'Alert on update processes spawning interpreters or network calls'],
    lookalikes: ['Vendor-signed update infrastructure doing its normal job'],
    killChain: ['Delivery', 'Exploitation'],
  },

  /* ---- Execution ---- */
  {
    id: 'T1059', name: 'Command and Scripting Interpreter', tactic: 'Execution',
    what: 'The adversary runs commands through PowerShell, JavaScript, shell and friends. Script hosts are the Swiss army knife of intrusion — and the workhorse of false positives, because admins use them constantly.',
    sources: ['EDR process telemetry', 'PowerShell 4104 script-block logging', 'Sysmon EID 1'],
    detection: ['Parent-child analytics (office/browser → interpreter)', 'Flag obfuscated/-enc command lines and download cradles'],
    lookalikes: ['SCCM/Intune deployment scripts, admin automation, helpdesk tooling'],
    killChain: ['Exploitation'],
  },
  {
    id: 'T1059.001', name: 'PowerShell', tactic: 'Execution',
    what: 'PowerShell is deeply integrated with Windows and usually trusted — perfect for download cradles, enumeration and lateral tooling. Script-block logging turns it from a blind spot into one of the richest telemetry sources.',
    sources: ['PowerShell 4104', 'EDR', 'Sysmon EID 1'],
    detection: ['Alert on -enc/-w hidden/DownloadString/IEX patterns', 'Correlate parent process legitimacy before scoring'],
    lookalikes: ['Signed admin scripts, DSC, update jobs spawning powershell.exe'],
    killChain: ['Exploitation'],
  },
  {
    id: 'T1204.002', name: 'User Execution: Malicious File', tactic: 'Execution',
    what: 'The payload runs because a user opened it — the attachment, the "update" the website insisted on. Everything before was preparatory; this is the moment the intrusion crosses into the environment.',
    sources: ['EDR process telemetry', 'File-create events', 'Browser downloads'],
    detection: ['Office/browser parent spawning executables or interpreters', 'Executables written to %TEMP%/%APPDATA% and immediately run'],
    lookalikes: ['Users legitimately installing approved software from vendor CDNs'],
    killChain: ['Exploitation'],
  },
  {
    id: 'T1047', name: 'Windows Management Instrumentation', tactic: 'Execution',
    what: 'WMI executes commands, queries and event subscriptions remotely and mostly filelessly — a favorite for lateral execution and persistence because it leaves little disk evidence.',
    sources: ['Sysmon EID 19/20/21', 'Windows Security 4688', 'EDR'],
    detection: ['Alert on remote WMI execution from unusual sources', 'WMI event-consumer persistence is ALWAYS review-worthy'],
    lookalikes: ['Management tooling that legitimately uses WMI at scale (SCCM)'],
    killChain: ['Exploitation', 'Command and Control'],
  },

  /* ---- Persistence ---- */
  {
    id: 'T1053.005', name: 'Scheduled Task', tactic: 'Persistence',
    what: 'A Windows scheduled task re-runs the payload at boot, logon or intervals — durable, simple and mixed in with thousands of legitimate tasks. The authoring account and creation time decide whether it is hostile.',
    sources: ['Windows 4698', 'Sysmon EID 1 (schtasks)', 'EDR'],
    detection: ['Baseline-diff new tasks on servers; alert on tasks in user-writable paths', 'Correlate task creation with the same actor’s earlier activity'],
    lookalikes: ['SCCM/Intune maintenance tasks, vendor updaters, backup jobs'],
    killChain: ['Installation'],
  },
  {
    id: 'T1543.003', name: 'Windows Service', tactic: 'Persistence',
    what: 'A new or modified service runs the payload with SYSTEM privileges at every boot. Event 7045 "service installed" is one of the highest-value low-noise events in Windows telemetry.',
    sources: ['Windows 7045', 'Sysmon EID 13', 'EDR'],
    detection: ['New services with binaries in user-writable paths', 'Services whose binary path runs from %TEMP%/%APPDATA%/public shares'],
    lookalikes: ['Software deployment installing services at scale during change windows'],
    killChain: ['Installation'],
  },
  {
    id: 'T1547.001', name: 'Registry Run Keys / Startup Folder', tactic: 'Persistence',
    what: 'The classic autorun: a value under Run/RunOnce or a file in Startup re-launches the implant at every user logon. Cheap to plant, easy to see with Sysmon 12/13 — and still heavily used.',
    sources: ['Sysmon EID 12/13', 'EDR registry telemetry'],
    detection: ['New Run-key values pointing to user-writable locations', 'Canary keys that alert when touched'],
    lookalikes: ['Vendor updaters and user-installed tools registering autostarts'],
    killChain: ['Installation'],
  },
  {
    id: 'T1136.002', name: 'Create Account: Domain Account', tactic: 'Persistence',
    what: 'The adversary mints a new account (or revives an old one) to keep a door that survives password resets of compromised users. New accounts outside the joiner process are the signal.',
    sources: ['Windows 4720', 'Identity provider audit', 'AD audit'],
    detection: ['Alert on account creation outside HR-provisioned workflows', 'Watch for accounts added to privileged groups minutes after creation (4728)'],
    lookalikes: ['Legitimate onboarding, service-account requests, vendor accounts'],
    killChain: ['Installation'],
  },
  {
    id: 'T1098', name: 'Account Manipulation', tactic: 'Persistence',
    what: 'Changing accounts to keep or widen access: added credentials, MFA re-registration, extra cloud roles, exchange delegations. The attacker is editing the access-control layer itself.',
    sources: ['Identity provider audit', 'Windows 4724/4738', 'CloudTrail'],
    detection: ['Alert on MFA re-registration and password changes not user-initiated', 'New delegations/roles on privileged or executive accounts'],
    lookalikes: ['Legitimate IT offboarding/onboarding and role changes — check tickets'],
    killChain: ['Installation', 'Actions on Objectives'],
  },

  /* ---- Privilege Escalation ---- */
  {
    id: 'T1068', name: 'Exploitation for Privilege Escalation', tactic: 'Privilege Escalation',
    what: 'The adversary exploits a vulnerability to gain higher privileges — a kernel bug, a service misconfiguration, a missing patch. On unpatched estates this is the bridge from "user context" to "SYSTEM".',
    sources: ['EDR', 'Windows 4688/4673', 'Patch inventory'],
    detection: ['Alert on processes gaining elevation without UAC/consent paths', 'Correlate exploit-pattern crash/restart events with subsequent SYSTEM activity'],
    lookalikes: ['Legitimate elevation via approved tooling (RMM, SCCM remote control)'],
    killChain: ['Exploitation'],
  },
  {
    id: 'T1548.003', name: 'Sudo and Sudo Caching', tactic: 'Privilege Escalation',
    what: 'On Linux/macOS, sudo configuration abuse (NOPASSWD entries, wildcard rules, cached tickets) yields root without a password. Misconfigurations do the attacker’s work for them.',
    sources: ['sudoers audit', 'auth.log / journald', 'EDR for Linux'],
    detection: ['Alert on sudoers file changes outside config management', 'Correlate unexpected root shells with their sudo invocation'],
    lookalikes: ['Admins with legitimate NOPASSWD entries doing scheduled work'],
    killChain: ['Exploitation', 'Installation'],
  },
  {
    id: 'T1611', name: 'Escape to Host', tactic: 'Privilege Escalation',
    what: 'A container breaks out to the underlying node — kernel exploits, privileged mounts, socket abuse. Post-escape, the attacker owns the hypervisor’s estate: every container on that host is a new pivot.',
    sources: ['K8s audit logs', 'Node-level EDR', 'Runtime security (seccomp/falco-style)'],
    detection: ['Alert on privileged mount/namespace operations inside containers', 'Watch host-level process trees for parents that are container runtimes'],
    lookalikes: ['Platform tooling that legitimately mounts host volumes (rare — verify allowlists)'],
    killChain: ['Exploitation'],
  },

  /* ---- Stealth (TA0005 — concealment, blending in; renamed from Defense Evasion in v19) ---- */
  {
    id: 'T1036', name: 'Masquerading', tactic: 'Stealth',
    what: 'The adversary makes malicious artifacts look legitimate — renaming payloads as svchost.exe, dropping them into system paths, matching legitimate resource names, double extensions (“invoice.pdf.exe”), right-to-left overrides. No defense is broken: the goal is to be indistinguishable from the noise floor of normal software.',
    sources: ['EDR process telemetry', 'Sysmon EID 1 (image path, hash, signature)', 'File system metadata'],
    detection: ['Flag unsigned binaries running under system-binary names or from system paths', 'Match name vs signature vs location: “svchost.exe” outside System32 is a masquerade by definition', 'Alert on double extensions and RTLO characters in filenames'],
    lookalikes: ['In-house tooling named after system binaries by convention', 'IT-repackaged software without vendor signatures'],
    killChain: ['Installation', 'Command and Control'],
  },
  {
    id: 'T1027', name: 'Obfuscated Files or Information', tactic: 'Stealth',
    what: 'Encoding and packing payloads so content inspection sees nothing: base64 -enc blobs, XOR/staged loaders, packers and crypters. The decoder must run on the victim side — which is exactly what script-block logging and command-line telemetry catch.',
    sources: ['PowerShell 4104 script blocks', 'EDR process command lines', 'Sandbox detonation'],
    detection: ['Long base64/hex strings, -enc/-w hidden, IEX/DownloadString cradle patterns', 'High-entropy written files; decode-then-execute chains in one process tree'],
    lookalikes: ['Legitimate installers with packed payloads', 'Admin scripts encoding configuration blobs on purpose'],
    killChain: ['Exploitation', 'Command and Control'],
  },
  {
    id: 'T1564', name: 'Hide Artifacts', tactic: 'Stealth',
    what: 'Hiding the intrusion where standard tooling does not look: hidden files and directories, NTFS alternate data streams, hidden users, hidden file systems, and mailbox rules that quietly conceal phishing evidence inside a compromised inbox.',
    sources: ['Sysmon EID 11/12/13', 'EDR file & registry telemetry', 'Mailbox audit logs'],
    detection: ['Alert on hidden-attribute flips and ADS writes from user processes', 'Canary files in hidden locations; diff hidden-flag changes at scale', 'Audit inbox-rule creation — “mark as read and move to RSS” on a VIP mailbox is a hunt hit'],
    lookalikes: ['Admin scripts legitimately hiding config files', 'Applications using ADS for metadata'],
    killChain: ['Installation'],
  },
  {
    id: 'T1070', name: 'Indicator Removal', tactic: 'Stealth',
    what: 'SELECTIVE cleanup: delete the dropped tools, clear command history, timestomp files, remove network-share connections — remove the crumbs while keeping the system looking normal. Since ATT&CK v19, clearing Windows event logs is no longer here: log clearing breaks the defense pipeline and lives in Defense Impairment (T1685.005).',
    sources: ['EDR file-delete telemetry', 'Shell history files', 'Sysmon EID 2', 'File timestamp analytics'],
    detection: ['Correlate deletion bursts with earlier alerts on the same host', 'Timestamp anomalies: future-dated files or identical timestamps across ranges', 'History-file truncation and rapid deletions around escalation events'],
    lookalikes: ['Cleanup scripts, uninstalls and log rotation done by policy'],
    killChain: ['Installation', 'Actions on Objectives'],
  },

  /* ---- Defense Impairment (TA0112 — breaking defensive mechanisms; split from Defense Evasion in v19) ---- */
  {
    id: 'T1685', name: 'Disable or Modify Tools', tactic: 'Defense Impairment',
    what: 'The adversary turns the defense layer OFF or edits it: disabling AV/EDR real-time protection, stopping security services, spoofing tool UIs, impairing autonomous defenses. This is not hiding — it is breaking the pipes defenders drink from. These alerts are high-priority precisely because they usually mean the actor is ALREADY inside. (Restructured from the old T1562 Impair Defenses.)',
    sources: ['EDR tamper events', 'Windows 1102/7045/7036', 'Agent health telemetry', 'Cloud audit logs'],
    detection: ['Alert on EDR/AV disable attempts and service stops of security tooling', 'Monitor agent heartbeat gaps as an out-of-band tamper signal', 'Watch cloud-trail/audit configuration changes that disable logging'],
    lookalikes: ['Change-approved maintenance disabling tools during patch windows'],
    killChain: ['Installation', 'Command and Control'],
  },
  {
    id: 'T1685.001', name: 'Disable or Modify Windows Event Log', tactic: 'Defense Impairment',
    what: 'Stopping the EventLog service, shrinking log sizes or tweaking audit policy to blind the SIEM at the source. The resulting log GAP is itself a detection: silence during an active investigation window is a screaming alarm.',
    sources: ['Windows 1102/1104', 'Service control events', 'Forwarder health'],
    detection: ['Alert on audit-policy changes and EventLog service stops', 'Detect forwarder heartbeats going silent from critical assets'],
    lookalikes: ['Log-rotation misconfigurations and index/forwarder outages — verify scope'],
    killChain: ['Installation'],
  },
  {
    id: 'T1685.005', name: 'Clear Windows Event Logs', tactic: 'Defense Impairment',
    what: 'wevtutil cl / Clear-EventLog wipes the trail. Event 1102 fires on clearing the Security log — treat it as a hostile act on servers unless a change window explains it, then reconstruct from OTHER telemetry. (Was T1070.001 Indicator Removal until ATT&CK v19 moved log-clearing into Defense Impairment.)',
    sources: ['Windows 1102', 'SIEM ingestion (compare retained vs local)', 'EDR process telemetry'],
    detection: ['1102 on servers is near-zero-noise: alert directly', 'Detect wevtutil/Clear-EventLog process invocations'],
    lookalikes: ['Log maintenance scripts during decommissioning — verify the host and window'],
    killChain: ['Installation'],
  },
  {
    id: 'T1112', name: 'Modify Registry', tactic: 'Defense Impairment',
    what: 'Registry edits that change how the system defends itself: disabling Defender real-time monitoring via policy keys, weakening UAC, changing audit configuration, subverting driver loading. The registry is the configuration plane of Windows — editing it edits the defenses.',
    sources: ['Sysmon EID 12/13/14', 'EDR registry telemetry', 'Windows 4657'],
    detection: ['Canary keys: alert on ANY write to security-relevant policy paths', 'Baseline-diff the policy hives; alert on Defender/UAC/audit keys touched from user contexts'],
    lookalikes: ['Group Policy writes from domain controllers at scale — verify the writer context'],
    killChain: ['Installation', 'Command and Control'],
  },
  {
    id: 'T1553', name: 'Subvert Trust Controls', tactic: 'Defense Impairment',
    what: 'Undermining the machinery that decides what to trust: installing rogue root certificates, code-signing policy changes, Gatekeeper/SIP bypasses on macOS, mark-of-the-web removal. Once the trust layer says “safe”, every downstream control stops looking.',
    sources: ['Certificate store events', 'Sysmon registry/file telemetry', 'macOS system logs (Gatekeeper)'],
    detection: ['Alert on new root/enterprise certificate installs outside the PKI process', 'Watch MOTW stripping and signature-policy changes from unsigned processes'],
    lookalikes: ['Corporate PKI rollouts and TLS-inspection deployments — check change control'],
    killChain: ['Installation', 'Command and Control'],
  },

  /* ---- Credential Access ---- */
  {
    id: 'T1110', name: 'Brute Force', tactic: 'Credential Access',
    what: 'Automated password guessing. Many attempts against FEW accounts = brute force; one password against MANY accounts = password spraying (easier to miss because per-account counts stay under lockout thresholds).',
    sources: ['Identity provider logs', 'Windows 4625', 'VPN/SSH auth logs'],
    detection: ['Threshold alerts on failed auth — but tune per-account vs per-source', 'Always check for a SUCCESSFUL logon from the same source afterwards'],
    lookalikes: ['Misconfigured service accounts retrying credentials in a loop'],
    killChain: ['Delivery', 'Exploitation'],
  },
  {
    id: 'T1110.004', name: 'Credential Stuffing', tactic: 'Credential Access',
    what: 'Replaying username/password pairs from breached dumps against your login — it works wherever users reuse passwords. Distributed across IPs and paced slowly to look like ordinary login noise.',
    sources: ['Identity provider logs', 'WAF on auth endpoints'],
    detection: ['Low-per-account, high-aggregate failure analytics', 'Match attempted credentials against known breach-corpus patterns'],
    lookalikes: ['Users genuinely forgetting passwords after long absences'],
    killChain: ['Delivery'],
  },
  {
    id: 'T1003', name: 'OS Credential Dumping', tactic: 'Credential Access',
    what: 'Extracting hashes/tickets straight from memory: LSASS dumps (comsvcs MiniDump), Mimikatz-style tooling, NTDS.dit theft. Success usually means DOMAIN-WIDE access is one step away.',
    sources: ['EDR memory-access telemetry', 'Sysmon EID 10', 'Windows 4662 on DC'],
    detection: ['Alert on non-system process handles to lsass', '4662 DS-Replication-Get-Changes (DCSync pattern) on DCs is near-zero-noise'],
    lookalikes: ['EDR/backup agents legitimately reading process memory — allowlist them'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1558.003', name: 'Kerberoasting', tactic: 'Credential Access',
    what: 'Requesting service tickets (TGS) for accounts with SPNs and cracking them offline. Only Windows events 4769 with RC4 encryption give it away — a handful of events, huge consequences.',
    sources: ['Windows 4769 (RC4 etype 0x17)', 'DC audit', 'EDR on DCs'],
    detection: ['Alert on RC4 TGS requests in bulk from one principal', 'Track service accounts with weak/legacy passwords and rotate them'],
    lookalikes: ['Applications legitimately requesting service tickets in bulk'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1552.007', name: 'Unsecured Credentials: Container API', tactic: 'Credential Access',
    what: 'Secrets exposed through container orchestration APIs — environment variables, mounted secrets, metadata endpoints. One readable secret often unlocks the whole cluster.',
    sources: ['K8s audit logs', 'CSPM', 'Node EDR'],
    detection: ['Alert on anomalous secret reads (who, when, from where)', 'Watch exec into pods followed by secret enumeration'],
    lookalikes: ['CI/CD tooling legitimately pulling secrets during deploys'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1528', name: 'Steal Application Access Token', tactic: 'Credential Access',
    what: 'OAuth tokens are stolen instead of passwords — from memory, phishing consent flows, or malicious apps. Tokens bypass MFA entirely and often outlive the password that approved them.',
    sources: ['Identity provider logs', 'OAuth grant audit', 'EDR'],
    detection: ['Alert on illicit-consent grants and new app registrations with high-privilege scopes', 'Review token replay across impossible geos'],
    lookalikes: ['Legitimate third-party apps users approved knowingly — review scope'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1621', name: 'MFA Request Generation', tactic: 'Credential Access',
    what: 'Push-storming: with the password already known, the adversary spams MFA approvals hoping fatigue wins. The password is compromised by definition — MFA is the only thing left.',
    sources: ['Identity provider logs', 'MFA provider audit'],
    detection: ['Alert on repeated MFA denials followed by approval', 'Track approval-rate anomalies per user'],
    lookalikes: ['Users in areas with poor connectivity re-approving retries'],
    killChain: ['Delivery'],
  },

  /* ---- Discovery ---- */
  {
    id: 'T1046', name: 'Network Service Discovery', tactic: 'Discovery',
    what: 'Internal port scans and service enumeration from a foothold: what else is out there? Inside-the-perimeter scanning from a novel source is the attacker drawing your map.',
    sources: ['NDR', 'Switch/netflow', 'Host-based firewall', 'EDR netconn'],
    detection: ['Alert on scanning patterns (fan-out connections) from hosts that never scan', 'Watch admin protocols (445/3389/5985) swept across ranges'],
    lookalikes: ['SCCM/agent/vulnerability scanners — keep a blessed-scanner inventory'],
    killChain: ['Command and Control'],
  },
  {
    id: 'T1087', name: 'Account Discovery', tactic: 'Discovery',
    what: 'Enumerating accounts and groups — who is admin, who has SPNs, who owns the data. Feeds credential attacks (kerberoasting, spraying) that follow within hours.',
    sources: ['Windows 4799/4662', 'EDR process telemetry', 'AD audit'],
    detection: ['Correlate enumeration tooling (net.exe, ADExplorer-style) with novel contexts', 'Alert on group-enumeration bursts from non-admin sources'],
    lookalikes: ['IT inventory scripts and helpdesk tooling doing legitimate lookups'],
    killChain: ['Command and Control'],
  },

  /* ---- Lateral Movement ---- */
  {
    id: 'T1021', name: 'Remote Services', tactic: 'Lateral Movement',
    what: 'RDP, SMB, WinRM, SSH — the adversary uses the remote-access protocols the environment already runs. What flags it is the PAIR: unusual source, unusual destination, unusual account.',
    sources: ['Windows 4624/4625 (logon types)', 'EDR', 'Netflow/NDR'],
    detection: ['Baseline admin-source→server pairs; alert on novel pairs', 'Logon Type 10 (RemoteInteractive) from workstation-to-workstation is a strong flag'],
    lookalikes: ['Admins jump-hosting, RMM tooling, break-glass access'],
    killChain: ['Command and Control'],
  },
  {
    id: 'T1021.002', name: 'SMB/Windows Admin Shares', tactic: 'Lateral Movement',
    what: 'Copying payloads and running them via ADMIN$ / C$ shares — the PsExec pattern. Payload lands, service executes it, movement continues: three artifacts, one timeline.',
    sources: ['Windows 5140/5145 share access', 'Sysmon EID 1/3', 'EDR'],
    detection: ['Alert on share access with executable writes to ADMIN$', 'Correlate svcctl/psexec-named pipes with subsequent service installs'],
    lookalikes: ['Software push systems (SCCM) doing exactly this, at scale, from known servers'],
    killChain: ['Command and Control'],
  },
  {
    id: 'T1570', name: 'Lateral Tool Transfer', tactic: 'Lateral Movement',
    what: 'Moving tools between internal hosts — SMB copies, shared folders — to stage the next phase. The tools are usually the same families seen in the initial compromise: hash-hunting across hosts is the fastest scope.',
    sources: ['Sysmon EID 11 (file create)', 'EDR', 'Netflow'],
    detection: ['Hash-hunt every tool the first host dropped: the SAME hash on a second host redefines the incident', 'Alert on executable writes to shares'],
    lookalikes: ['Admins copying utilities between servers during maintenance'],
    killChain: ['Command and Control', 'Installation'],
  },
  {
    id: 'T1534', name: 'Internal Spearphishing', tactic: 'Lateral Movement',
    what: 'The adversary, already inside a mailbox, phishes TRUSTED colleagues from that mailbox. Inbound trust (internal mail, known sender) does the rest — a compromise that spreads by email.',
    sources: ['Mailbox audit logs', 'Email gateway (internal mail rules)'],
    detection: ['Alert on internal accounts sending unusual volumes of links/attachments', 'Watch for new inbox rules + mass internal sends'],
    lookalikes: ['HR/finance legitimately mass-mailing internally'],
    killChain: ['Command and Control', 'Delivery'],
  },

  /* ---- Collection ---- */
  {
    id: 'T1530', name: 'Data from Cloud Storage Object', tactic: 'Collection',
    what: 'Reading cloud storage directly — S3 buckets, blob containers, shared drives — with valid or stolen access. Cloud audit logs see it; few organizations watch them.',
    sources: ['CloudTrail / cloud audit', 'CSPM', 'Storage access logs'],
    detection: ['Alert on bulk downloads and first-seen principals touching sensitive buckets', 'Unusual GetObject volume from single principals'],
    lookalikes: ['ETL/backup jobs and analytics pipelines reading data at scale'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1213', name: 'Data from Information Repositories', tactic: 'Collection',
    what: 'Harvesting from SharePoints, wikis, CRMs, file servers — the places the business keeps its knowledge. Confluence-style abuse: a valid account reading far outside its role.',
    sources: ['Application audit logs', 'DLP', 'File server access logs'],
    detection: ['Volume+novelty analytics: accounts reading repositories they never read', 'DLP rules on classification labels leaving their zone'],
    lookalikes: ['Role changes and projects that legitimately expand access — check the ticket'],
    killChain: ['Actions on Objectives'],
  },

  /* ---- Command and Control ---- */
  {
    id: 'T1071', name: 'Application Layer Protocol', tactic: 'Command and Control',
    what: 'C2 hiding in normal protocols — HTTPS, DNS, mail — because blocking them breaks the business. The tell is not the protocol but the BEHAVIOR: periodicity, destination novelty, the process owning the connection.',
    sources: ['Proxy', 'DNS logs', 'Zeek/NDR', 'EDR netconn'],
    detection: ['Beaconing analytics: interval regularity + low per-session bytes + long duration', 'Rare-destination scoring per process, not per host'],
    lookalikes: ['EDR/AV/licensing/update beacons that are regular BY DESIGN — baseline your noise'],
    killChain: ['Command and Control'],
  },
  {
    id: 'T1071.004', name: 'DNS', tactic: 'Command and Control',
    what: 'DNS as a transport: queries encode data (tunneling), responses carry commands. Long, high-entropy subdomains and odd query volumes against one authoritative server are the fingerprints.',
    sources: ['DNS server logs', 'DNS security resolver', 'NDR'],
    detection: ['Alert on max-label-length/high-entropy qnames and NXDomain storms', 'Flag hosts whose DNS volume/timing breaks their baseline'],
    lookalikes: ['CDNs, telemetry and licensing that use long deterministic hostnames'],
    killChain: ['Command and Control'],
  },
  {
    id: 'T1568.002', name: 'Domain Generation Algorithms', tactic: 'Command and Control',
    what: 'Malware computes tomorrow’s C2 domains algorithmically — blocking today’s list buys nothing. Hundreds of NXDomains followed by ONE resolution is the classic DGA footprint.',
    sources: ['DNS resolver logs', 'NDR', 'Intel DGA feeds'],
    detection: ['NXDomain burst analytics per host', 'High-entropy domain classifiers; match against known DGA families'],
    lookalikes: ['Misconfigured resolvers and dead DSTU/SOA storms — verify the host before escalating'],
    killChain: ['Command and Control'],
  },
  {
    id: 'T1571', name: 'Non-Standard Port', tactic: 'Command and Control',
    what: 'C2 on ports other than the protocol’s normal one — HTTPS-style traffic on 8443, 4444, 8081. Protocol/port mismatch plus destination novelty is the flag.',
    sources: ['Firewall', 'Netflow/NDR', 'EDR netconn'],
    detection: ['Baseline per-port protocol behavior; alert on encrypted traffic to rare ports', 'Egress filters that allowlist destinations beat port blocklists'],
    lookalikes: ['Dev/test services on non-standard ports — keep an inventory'],
    killChain: ['Command and Control'],
  },

  /* ---- Exfiltration ---- */
  {
    id: 'T1048', name: 'Exfiltration Over Alternative Protocol', tactic: 'Exfiltration',
    what: 'Data leaves over something other than the main web channel — DNS queries, SMTP attachments, FTP, tunneling — chosen because that channel is NOT inspected. Egress telemetry gaps make "nothing seen" meaningless here.',
    sources: ['DLP', 'Firewall/netflow', 'DNS logs', 'Proxy'],
    detection: ['Volume analytics per protocol per host', 'Correlate staged archives (collection artifacts) with ANY egress in the window'],
    lookalikes: ['Backup/replication traffic on unusual schedules — check change records'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1052.001', name: 'Exfiltration Over Physical Medium: USB', tactic: 'Exfiltration',
    what: 'Data walks out the door on removable media. Insider-adjacent, and invisible to network telemetry by definition — endpoint policy and file-access telemetry are the only witnesses.',
    sources: ['EDR removable-device events', 'DLP endpoint', 'USB device inventory'],
    detection: ['Alert on bulk file copies to USB volumes from sensitive shares', 'Enforce/block media by classification level'],
    lookalikes: ['Approved field engineers with documented media needs'],
    killChain: ['Actions on Objectives'],
  },

  /* ---- Impact ---- */
  {
    id: 'T1486', name: 'Data Encrypted for Impact', tactic: 'Impact',
    what: 'Ransomware encrypts at scale — shadow copies deleted, mass renames, notes dropped. Precursors (vssadmin delete shadows, EDR tamper, mass file writes) are the only warnings; detections must fire on THOSE.',
    sources: ['EDR file telemetry', 'Windows 4688 (vssadmin)', 'Backup logs'],
    detection: ['Alert on shadow-copy deletion and mass file-extension changes', 'Honey files that trigger on encryption attempts'],
    lookalikes: ['Legitimate encryption/migration projects — verify against change calendar'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1498', name: 'Network Denial of Service', tactic: 'Impact',
    what: 'Flooding services to exhaust bandwidth or state tables — volumetric or application-layer. Availability dies without any compromise: mitigation is infrastructure work, not host forensics.',
    sources: ['Netflow', 'CDN/WAF analytics', 'ISP scrubbing reports'],
    detection: ['Traffic-volume anomaly alerts at the edge', 'Syn-flood/connection-table telemetry from load balancers'],
    lookalikes: ['Legitimate traffic surges (launches, viral events, backup windows)'],
    killChain: ['Actions on Objectives'],
  },
  {
    id: 'T1496', name: 'Resource Hijacking', tactic: 'Impact',
    what: 'Cryptomining on stolen compute — slow PCs, hot servers, bloated cloud bills. Usually the ONLY goal of the intrusion; often detected first as a performance complaint, not a security alert.',
    sources: ['EDR process/CPU telemetry', 'Cloud cost analytics', 'Netflow (mining pools)'],
    detection: ['Alert on mining-pool destinations and high CPU for low business value', 'Watch for scheduled-task/service persistence that keeps miners alive'],
    lookalikes: ['Build farms, render jobs, ML training — CPU-heavy by design'],
    killChain: ['Actions on Objectives'],
  },
]

/* ---------------- kill chain <-> ATT&CK bridge ---------------- */

export interface BridgeRow {
  stage: KillChainStage
  /** primary ATT&CK tactics operating at this stage */
  tactics: string[]
  /** why the mapping is loose — teaches the limits of both models */
  note: string
}

export const KILL_CHAIN_BRIDGE: BridgeRow[] = [
  { stage: 'Reconnaissance', tactics: ['Reconnaissance'], note: 'The only tactic born from the recon stage — ATT&CK v8+ added Reconnaissance/Resource Development precisely to close the gap with the chain.' },
  { stage: 'Weaponization', tactics: ['Resource Development'], note: 'Happens on the ATTACKER’s infrastructure; both models struggle to see it from victim telemetry.' },
  { stage: 'Delivery', tactics: ['Initial Access'], note: 'Delivery by phishing ≈ Phishing (T1566); delivery by exploit ≈ Exploit Public-Facing Application (T1190).' },
  { stage: 'Exploitation', tactics: ['Initial Access', 'Execution', 'Privilege Escalation'], note: 'Exploitation fans out: the chain has one stage, ATT&CK splits it by what the code achieved — access, execution, elevation.' },
  { stage: 'Installation', tactics: ['Persistence', 'Privilege Escalation', 'Stealth', 'Defense Impairment'], note: 'Persistence is the core mapping; staying unseen pulls in Stealth, and tampering with security tooling to survive is Defense Impairment.' },
  { stage: 'Command and Control', tactics: ['Command and Control', 'Discovery', 'Lateral Movement'], note: 'The C2 tactic is the namesake; discovery and pivoting usually ride the same channel.' },
  { stage: 'Actions on Objectives', tactics: ['Collection', 'Exfiltration', 'Impact', 'Credential Access'], note: 'The mission stage maps to several tactics because "objectives" differ per actor: theft, ransom, sabotage, mining.' },
]

/* ---------------- compare table ---------------- */

export interface CompareRow {
  aspect: string
  killChain: string
  attack: string
}

export const FRAMEWORK_COMPARE: CompareRow[] = [
  { aspect: 'Model type', killChain: 'Attack PROGRESSION model — a storyline of stages from outside to objective', attack: 'Behavior CATALOG — a matrix of tactics (goals) and techniques (methods)' },
  { aspect: 'Granularity', killChain: '7 broad stages', attack: '15 tactics, 227 techniques & 479 sub-techniques (Enterprise, v20 — Oct 2026)' },
  { aspect: 'Flow assumption', killChain: 'Mostly linear, outside-in; real intrusions skip and loop stages', attack: 'Non-linear by design: attackers bounce between tactics throughout the intrusion' },
  { aspect: 'Best used for', killChain: 'Structuring the NARRATIVE: "we stopped them at Delivery", telling the story to leadership', attack: 'Naming behaviors precisely, mapping detections, measuring coverage, writing intel reports' },
  { aspect: 'Blind spots', killChain: 'Coarse: a stage seen once says little about HOW; insider/cloud attacks may skip stages', attack: 'No timeline: the matrix alone cannot tell you what happened first or whether a technique SUCCEEDED' },
  { aspect: 'Output artifact', killChain: 'Stage classification: Supported / Suspected / Not observed / Not applicable', attack: 'Technique tags (e.g. T1566.001) on every alert, incident and detection rule' },
]

/* ---------------- tier usage guide ---------------- */

export interface TierUsageRow {
  tier: string
  killChainUse: string
  attackUse: string
}

export const TIER_USAGE: TierUsageRow[] = [
  {
    tier: 'L1 — Triage',
    killChainUse: 'Locate the alert’s stage to know what question you are answering: Delivery → who received/opened it; Installation → what persists; C2 → what talks out.',
    attackUse: 'Read the technique tag on the alert (every alert in this platform carries one) and use the tactic to pick the right next check — e.g. Credential Access → check for any SUCCESS.',
  },
  {
    tier: 'L2 — Investigation',
    killChainUse: 'Rebuild the stage progression across correlated alerts into one timeline; classify every stage Supported / Suspected / Not observed / Not applicable.',
    attackUse: 'Tag the incident with the full technique set; use technique IDs to pivot (same T-id elsewhere = same actor pattern) and to scope what the attacker LEARNED.',
  },
  {
    tier: 'L3 — Hunt & Detect',
    killChainUse: 'Find the stage your telemetry is BLINDEST to and hunt there; treat "not observed" stages as hunting hypotheses, not conclusions.',
    attackUse: 'Measure detection COVERAGE by technique; write/retune analytics for uncovered techniques and validate rules against benign lookalikes.',
  },
]

/* ---------------- helpers ---------------- */

export function tacticByName(name: string): AttackTactic | undefined {
  return ATTACK_TACTICS.find((t) => t.name === name)
}

export function techniquesForTactic(tacticName: string): AttackTechnique[] {
  return ATTACK_TECHNIQUES.filter((t) => t.tactic === tacticName)
}

export function techniqueById(id: string): AttackTechnique | undefined {
  return ATTACK_TECHNIQUES.find((t) => t.id === id)
}
