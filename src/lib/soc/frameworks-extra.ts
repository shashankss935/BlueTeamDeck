// ============================================================
// CyberRange SOC — Analyst Framework Library, part 2
// The frameworks a SOC analyst is expected to know BEYOND the
// Cyber Kill Chain and MITRE ATT&CK (those live in kill-chain.ts
// and frameworks.ts). Client-safe teaching data, same stance:
// every model is a LENS on evidence, never a substitute for it.
//
// Contents (each follows the same teaching pattern — what it is,
// how to use it on shift, where it breaks, what each tier does):
//   1. Diamond Model of Intrusion Analysis      (correlation)
//   2. Pyramid of Pain                          (indicator strategy)
//   3. Unified Kill Chain                       (18-phase hybrid)
//   4. NIST Cybersecurity Framework 2.0         (program context)
//   5. NIST SP 800-61 incident response lifecycle (process)
//   6. SANS PICERL                              (process)
//   7. MITRE D3FEND                             (defensive countermeasures)
//   8. Intelligence Cycle + F3EAD               (intel operations)
//   9. TLP 2.0 + Admiralty Code                 (intel sharing & rating)
//  10. STRIDE                                   (threat categorization)
//  11. CVSS                                     (vulnerability scoring)
//  12. PEAK + Hunting Maturity Model            (threat hunting)
// ============================================================

import type { TierLens } from './frameworks'

/* ============================================================
   1. DIAMOND MODEL OF INTRUSION ANALYSIS
   Caltagirone, Pendergast & Betz, 2013. Every intrusion event
   maps to four vertices connected by edges: the event happens
   when an Adversary deploys a Capability over Infrastructure
   against a Victim. The model's real power is PIVOTING: any
   vertex feature leads to every other vertex.
   ============================================================ */

export const DIAMOND_META = {
  name: 'The Diamond Model of Intrusion Analysis',
  origin: 'Sergio Caltagirone, Andrew Pendergast & Christopher Betz, 2013',
  type: 'Event & correlation model',
}

export interface DiamondVertex {
  id: string
  name: string
  definition: string
  /** the questions a competent analyst asks about this vertex */
  questions: string[]
  /** features of this vertex that lead somewhere else (pivots) */
  pivots: string[]
}

export const DIAMOND_VERTICES: DiamondVertex[] = [
  {
    id: 'adversary',
    name: 'Adversary',
    definition: 'The actor (or actor group) behind the event — also called the threat actor. The only vertex that is almost never directly observable: you infer it from behavior, capability reuse and infrastructure patterns.',
    questions: [
      'Is this opportunistic (commodity malware, broad spray) or targeted (hand-built capability, careful timing)?',
      'What does the behavior signature say — tooling, working hours, language, operational tempo?',
      'Does this match a known actor\'s TTP profile, or is it a new pattern worth tracking separately?',
    ],
    pivots: [
      'Actor aliases and campaign names in threat intel reports (with a reliability rating — see Admiralty Code)',
      'Reused tooling: same loader family, same packer, same C2 framework defaults',
      'Operational patterns: activity windows, target sector selection, patience level',
    ],
  },
  {
    id: 'capability',
    name: 'Capability',
    definition: 'The tools and techniques the adversary uses against the victim — malware, scripts, valid credentials, exploits, LOLBins. The vertex your detections usually see FIRST, because capabilities leave hashes, process trees and network artifacts.',
    questions: [
      'What exactly executed, and how did it get there (dropper, hand-copied, legitimate tool abused)?',
      'Is the capability custom, commodity, or a legitimate tool turned malicious?',
      'What MITRE ATT&CK techniques does it implement? (Tag every capability you confirm.)',
    ],
    pivots: [
      'File hashes, imphashes, TLS/JA3 fingerprints — hunt every instance fleet-wide',
      'C2 protocol and beacon fingerprint — find sibling implants',
      'Technique IDs (T1110 brute force, T1053.005 scheduled task…) — same technique elsewhere = same investigation',
    ],
  },
  {
    id: 'infrastructure',
    name: 'Infrastructure',
    definition: 'The network paths the capability travels: attacker IPs and domains, compromised relays, mail servers, cloud buckets, the internal host used as a pivot. Infrastructure outlives most capabilities — actors rebuild tools faster than they rebuild IP space.',
    questions: [
      'Who controls the external side: registered domain, hosting, ASN, certificate details, age?',
      'Is this dedicated attacker infrastructure, a compromised host, or a legitimate service abused (cloud storage, CDN)?',
      'Which internal systems touched it, and did anything else touch the same external endpoint?',
    ],
    pivots: [
      'Passive DNS and WHOIS history around the domain and IP',
      'Other internal hosts that contacted the same IP/domain in the window',
      'TLS certificate reuse, JARM fingerprint, hosting-neighborhood overlap',
    ],
  },
  {
    id: 'victim',
    name: 'Victim',
    definition: 'The target of the event — the asset, account or person. Not only the attacked host: a phished mailbox, a spoofed domain and a stolen service account are all victims. Victim features are the ones YOU control and can enumerate.',
    questions: [
      'What is the asset\'s role and value (domain controller, build server, finance workstation)?',
      'Why this victim: exposure, privilege, data, or pure opportunity?',
      'Is the victim the TARGET or a stepping stone — workstation used to reach something better?',
    ],
    pivots: [
      'Sibling assets: same subnet, same image, same exposure class — would the same capability work there?',
      'Identity graph: the account\'s other logons, its group membership, its service principals',
      'Change records: what recently changed on this asset (patch level, new service, ticketed work)?',
    ],
  },
]

/** Worked example: five diamonds from one campaign ("FIELD-LINE", a second
 *  fictional case distinct from CRIMSON TOLL — a VPN takeover chain). One
 *  intrusion = MANY diamonds, linked by pivots. */
export interface DiamondEvent {
  event: string
  adversary: string
  capability: string
  infrastructure: string
  victim: string
  pivots: string
}

export const DIAMOND_WORKED: DiamondEvent[] = [
  {
    event: '01 — Credential harvested from a breach dump',
    adversary: 'Suspected: commodity crew (opportunistic targeting — no sector pattern yet)',
    capability: 'Valid username:password pair (no malware involved)',
    infrastructure: 'VPN gateway exposed to the internet',
    victim: 'Field-service account vpn-svc-02 (owner unaware)',
    pivots: 'VPN auth log for all uses of vpn-svc-02 → every session it ever opened; intel check whether the dump circulates publicly',
  },
  {
    event: '02 — VPN session from a residential proxy',
    adversary: 'Same crew (same proxy ASN, minutes-scale patience)',
    capability: 'Stock VPN client (legitimate software — nothing to hash)',
    infrastructure: 'Residential-proxy exit IP, geographically impossible for this user',
    victim: 'vpn-svc-02 account, host WS-FIELD-118 uninvolved',
    pivots: 'The exit IP → other tenants\' login failures at the same IP (intel); this session\'s source IPs compared with the account\'s 90-day baseline',
  },
  {
    event: '03 — Implant staged on the workstation',
    adversary: 'Same crew (same loader family, same operational window)',
    capability: 'Signed loader DLL + scheduled-task persistence (T1053.005)',
    infrastructure: 'Payload fetched from a fresh domain, 2 days old, behind a free CDN',
    victim: 'WS-FIELD-118 (domain user, local admin)',
    pivots: 'Loader hash fleet-wide → no other host (scoping negative); domain registration date → attacker infrastructure cluster',
  },
  {
    event: '04 — Beacon over HTTPS to attacker C2',
    adversary: 'Same crew (same C2 framework defaults — JARM match)',
    capability: 'Beacon implant, 60-second jittered callback',
    infrastructure: 'C2 domain on bulletproof hosting, TLS cert self-signed',
    victim: 'WS-FIELD-118 egressing through the default proxy path',
    pivots: 'C2 IP + JARM → historical retrohunt; proxy logs → byte/timing pattern matches on OTHER hosts (none — scoping)',
  },
  {
    event: '05 — Data staged to an archive before egress',
    adversary: 'Escalation candidate: staging implies intent, capability quality steps up',
    capability: 'Native tar + moved archive into a staging share',
    infrastructure: 'Internal file server (attacker-Abused, not attacker-Owned)',
    victim: 'The staging share and everything in it',
    pivots: 'Archive name/timestamps → what the attacker LEARNED; NO egress seen — the diamond stays open, exfil is suspected, not supported',
  },
]

export const DIAMOND_PIVOT_PAIRS: Array<{ from: string; to: string; question: string }> = [
  { from: 'Infrastructure', to: 'Victim', question: 'Which OTHER internal hosts touched this IP, domain or certificate in the window ± 7 days?' },
  { from: 'Capability', to: 'Victim', question: 'Which hosts ran this hash, imphash, JA3 or executed this technique anywhere in the estate?' },
  { from: 'Victim', to: 'Capability', question: 'What ELSE ran on this victim in the same window that we have not explained yet?' },
  { from: 'Victim', to: 'Infrastructure', question: 'What other external endpoints did this victim contact — and which look related?' },
  { from: 'Infrastructure', to: 'Adversary', question: 'Who registered/hosts this — and does the pattern match a known actor cluster?' },
  { from: 'Capability', to: 'Adversary', question: 'Which actor families use this loader/packer/C2 default — does the intel picture fit?' },
  { from: 'Adversary', to: 'Victim', question: 'Given this actor\'s known objectives, what would they go for NEXT here?' },
]

export const DIAMOND_LIMITS: string[] = [
  'The Adversary vertex is inference, not observation. You almost never "see" the adversary — you see capability + infrastructure patterns and attribute carefully (or not at all).',
  'One diamond per EVENT, not per incident: a real intrusion is a chain of diamonds linked by pivots. Pretending one diamond covers the incident hides pivots you never walked.',
  'The model describes WHAT connected to WHAT — it carries no time. Pair it with a timeline or you lose ordering and causality.',
  'Feature richness varies wildly by telemetry: in cloud-only events the victim may be a service principal and infrastructure a cloud API — the model still applies, your intuition may not.',
]

export const DIAMOND_TIER: TierLens = {
  l1: 'Use it as a completeness check on triage: name the four vertices of YOUR alert. If you can fill Capability and Victim but have zero Infrastructure, your first enrichment step is obvious — resolve the external endpoint. If you cannot name the Victim\'s role, ask before escalating.',
  l2: 'This is your correlation engine. Every pivot question in DIAMOND_PIVOT_PAIRS is an investigation step: walk infrastructure→victim to scope, victim→capability to explain the host, capability→adversary to sanity-check attribution. Your incident report is a linked chain of diamonds, each labeled Supported / Suspected / Not observed.',
  l3: 'Hunt in the model\'s gaps: pick the vertex your telemetry describes worst (usually Adversary or attacker-side Infrastructure) and build hunts that enrich it — passive DNS, JARM clustering, capability-similarity scoring. Diamond features are also your detection features: rarity scoring per vertex beats per-IOC blocklists.',
}

/* ============================================================
   2. PYRAMID OF PAIN
   David J. Bianco, 2013 ("The Pyramid of Pain", sophos blog
   series). Ranks indicator types by how much it HURTS the
   adversary when you block them. The whole strategy of
   indicator work lives in this gradient.
   ============================================================ */

export interface PainLevel {
  n: number
  label: string
  pain: string
  /** tailwind classes for the level bar */
  tone: string
  what: string
  adversaryCost: string
  defenderValue: string
  example: string
  guidance: string
}

export const PYRAMID_LEVELS: PainLevel[] = [
  {
    n: 1, label: 'Hash values', pain: 'Trivial',
    tone: 'bg-sd-line-soft/60 hover:bg-sd-line-soft',
    what: 'MD5/SHA-1/SHA-256 of a specific malicious file — exact byte-for-byte identity.',
    adversaryCost: 'Trivial to beat: recompile, repack, flip one byte, and the hash is different. Public builders do it for free.',
    defenderValue: 'Perfect for THIS file: instant, exact, zero false positives. Great for containment of a known sample and for fleet-wide "did anything else run this".',
    example: 'The loader DLL from a phishing run: block + hunt its SHA-256 everywhere today.',
    guidance: 'Always collect, never stop at: a hash hit answers "where else did THIS file run", never "where else is this actor". Re-read your hash-hit alerts as scoping answers, not strategy.',
  },
  {
    n: 2, label: 'IP addresses', pain: 'Easy',
    tone: 'bg-sd-cobalt-ink/60 hover:bg-sd-cobalt-ink',
    what: 'The network address an implant connects to — C2 servers, staging hosts, proxy exits.',
    adversaryCost: 'Easy to beat: cheap VPS, fast-flux, residential proxies, CDN fronting — rotation costs cents and minutes.',
    defenderValue: 'Blocking buys quiet time if the endpoint is dedicated; but you will burn legitimate shared infrastructure and hear about it from the business.',
    example: 'Beacon destination 203.0.113.44: block at the firewall AND hunt for prior contact fleet-wide (that is the real win — scoping backward).',
    guidance: 'Block dedicated attacker IPs; watch (sinkhole/log) shared ones. The retrohunt on an IOC is almost always worth more than the block itself.',
  },
  {
    n: 3, label: 'Domain names', pain: 'Simple',
    tone: 'bg-sd-cobalt-btn-deep/60 hover:bg-sd-cobalt-btn-deep',
    what: 'DNS names — slightly harder than IPs because a domain binds infrastructure AND is what malware resolves through your resolvers.',
    adversaryCost: 'Simple to beat: new domain registration or DGA, but registration leaves WHOIS/payment traces and takes setup time.',
    defenderValue: 'Blocking at the resolver protects everyone without per-host work. Domain intel (age, reputation, NXDomain storms) catches DGAs before connection.',
    example: 'The payload host cdn-update[.]net registered 2 days ago: sinkhole the domain and review every resolver log that ever asked for it.',
    guidance: 'Enforce at the resolver, not just the proxy. Pair every domain block with a DNS retrohunt — "who asked for this before the alert" is your scoping question.',
  },
  {
    n: 4, label: 'Network & host artifacts', pain: 'Annoying',
    tone: 'bg-sd-mint-btn/60 hover:bg-sd-mint-btn',
    what: 'The observable traces the capability leaves WHILE working: URI paths, User-Agent strings, C2 protocol quirks, mutex names, registry key combos, dropped-file names, JA3/JARM fingerprints.',
    adversaryCost: 'Annoying to fix: the malware author must actually change the tool\'s behavior, re-test, and re-deploy — real engineering time.',
    defenderValue: 'High: artifacts survive infrastructure rotation. A User-Agent + URI pattern catches the family across every C2 IP it will ever use.',
    example: 'Beaconing with fixed URI /wp-includes/css.php and a non-browser JA3 — that pattern hunts across all future infrastructure moves.',
    guidance: 'This is where a working SOC lives: encode artifacts into detections (Sigma rules, EDR analytics) and they keep firing as infra rotates. Verify against benign lookalikes before you tune.',
  },
  {
    n: 5, label: 'Tools', pain: 'Challenging',
    tone: 'bg-sd-mint/60 hover:bg-sd-mint',
    what: 'The software the adversary BUILDS with or uses: the malware family, the loader framework, CrackMapExec, custom exfil scripts.',
    adversaryCost: 'Challenging: detecting the tool (not its output) forces the actor to switch toolchains, rewrite, lose their operation\'s muscle memory.',
    defenderValue: 'Very high: tool-level detections (behavior of the tool, not one sample) outlast campaigns. Writing them needs real reverse engineering or mature hunting.',
    example: 'A detection on the beacon framework\'s default jitter + sleep behavior, not on any single sample or server.',
    guidance: 'L3 territory: automate the extraction of tool behavior into analytics. Watch the load-out: legitimate admin tools (PsExec, ADFind, RClone) are Tools too — detect ABUSE patterns, not the binary.',
  },
  {
    n: 6, label: 'TTPs', pain: 'Tough',
    tone: 'bg-sd-cobalt-btn-deep/60 hover:bg-sd-cobalt-btn-deep',
    what: 'Tactics, Techniques & Procedures — HOW the adversary operates end to end: their entry preference, their lateral discipline, their dwell patience, their exfil habits. What ATT&CK names.',
    adversaryCost: 'Tough (the top): changing TTPs means changing the organization\'s playbook — skills, tradecraft, tooling, everything. Some actors physically cannot.',
    defenderValue: 'Highest: TTP detections (behavior chains, technique coverage) catch the actor no matter which malware, hashes, domains or tools they rotate through.',
    example: '"Fishing for local admin via LLMNR poison, then Kerberoast, then proxy-exfil via cloud API" — detect the CHAIN and the actor has to retrain.',
    guidance: 'The endgame: measure detection COVERAGE by technique (this platform\'s ATT&CK tab), hunt technique chains, and accept that TTP analytics need more care than IOCs — and pay back exponentially more.',
  },
]

export const PYRAMID_IOC_TRAP: string[] = [
  'The IOC trap: a SOC that only consumes vendor IOC feeds is spending its whole day on the bottom three levels — where the attacker\'s cost is pocket change and the pain resets every rotation.',
  'Escalate every indicator UPWARD: a hash hit should end in a hunt for the artifact that survives hash rotation; a domain block should end in the network artifact that outlives the domain.',
  'The mirror-image trap: TTP detections need baselines and care. If you jump straight to level 6 without the discipline of level 4, you get noisy "suspicious" rules nobody trusts.',
]

export const PYRAMID_TIER: TierLens = {
  l1: 'Know where your response sits: every time you block a hash or IP, say (to yourself) "this is levels 1-2 — the attacker retools tonight". Your scoping retrohunts are the real deliverable; the block is just the pause button.',
  l2: 'Deliberately climb the pyramid in every investigation: hash → artifacts → tool. Hand L3 not just IOCs but the surviving artifacts (URI pattern, mutex, protocol quirk) you noticed — those become durable detections.',
  l3: 'You own levels 4-6. Turn every investigation\'s surviving artifact into an analytics candidate, measure your ATT&CK coverage, and report hunting outcomes in pyramid language: "we stopped consuming their IOCs and started detecting their tradecraft".',
}

/* ============================================================
   3. UNIFIED KILL CHAIN
   Paul Pols (Fox-IT / Leiden University), 2017, released GNU
   GPL 2021. Merges Lockheed Martin's Cyber Kill Chain with
   MITRE ATT&CK into 18 phases across three cycles: getting IN,
   hacking THROUGH, taking it OUT. Models reality better:
   real intrusions iterate the cycles repeatedly.
   ============================================================ */

export const UKC_META = {
  name: 'The Unified Kill Chain',
  origin: 'Paul Pols, 2017 (white paper released under GNU GPL, 2021)',
  type: 'Hybrid attack progression model',
}

export interface UkcPhase {
  n: number
  name: string
  cycle: 'In' | 'Through' | 'Out'
  note: string
}

export const UNIFIED_KILL_CHAIN: UkcPhase[] = [
  // --- In: obtaining a foothold (≈ classic kill chain scope) ---
  { n: 1, name: 'Reconnaissance', cycle: 'In', note: 'Harvest victim information (ATT&CK Reconnaissance tactics TA0043). Often invisible to victim telemetry — treat "no recon seen" as a gap, not a finding.' },
  { n: 2, name: 'Weaponization', cycle: 'In', note: 'Prepare the capability on attacker-owned infrastructure (≈ Resource Development TA0042). Nothing for your sensors to see — budget intel sources instead.' },
  { n: 3, name: 'Delivery', cycle: 'In', note: 'Transmit the capability: phishing, exploit, USB, valid-account entry (≈ Initial Access TA0001). The first phase a victim can actually observe.' },
  { n: 4, name: 'Social Engineering', cycle: 'In', note: 'Manipulate a person, with or without a payload (T1566, T1598). The UKC promotes this to a full phase — humans are the exploit.' },
  { n: 5, name: 'Exploitation', cycle: 'In', note: 'Trigger the vulnerability or run the payload (Execution TA0002). Where "delivered" becomes "running".' },
  { n: 6, name: 'Persistence', cycle: 'In', note: 'Survive reboots and credential changes (Persistence TA0003). The phase whose absence explains "we re-imaged and they came back".' },
  { n: 7, name: 'Defense Evasion', cycle: 'In', note: 'Disable, hide, masquerade — ATT&CK v19 split this behavior space into Stealth (TA0005: masquerading, obfuscation) and Defense Impairment (TA0112: AV-disabled and log-tampering alerts — escalation triggers, not noise).' },
  { n: 8, name: 'Command & Control', cycle: 'In', note: 'Open the management channel (C2 TA0011). Most L1 "suspicious network" alerts are this phase knocking.' },
  // --- Through: moving through the environment ---
  { n: 9, name: 'Pivoting', cycle: 'Through', note: 'Turn the foothold into a launchpad: routes, tunnels, proxies through the compromised host. The phase most SOCs cannot see and should hunt.' },
  { n: 10, name: 'Discovery', cycle: 'Through', note: 'Map the internal world (Discovery TA0007): accounts, shares, services, permissions. Enumeration bursts from a workstation are never normal.' },
  { n: 11, name: 'Privilege Escalation', cycle: 'Through', note: 'Gain higher rights (Privilege Escalation TA0004). Local admin → SYSTEM → domain paths each leave distinct evidence.' },
  { n: 12, name: 'Execution', cycle: 'Through', note: 'Run code on NEW systems (Execution on remote hosts): PsExec, WMI, WinRM, container APIs. The workhorse of every lateral phase.' },
  { n: 13, name: 'Credential Access', cycle: 'Through', note: 'Harvest logons (Credential Access TA0006): dumping, spraying, Kerberoasting. ANY success here re-scopes the incident immediately.' },
  { n: 14, name: 'Lateral Movement', cycle: 'Through', note: 'Spread toward objectives (Lateral Movement TA0008). Correlate with Execution + Credential Access — the three always travel together.' },
  // --- Out: taking value out ---
  { n: 15, name: 'Collection', cycle: 'Out', note: 'Gather the target data (Collection TA0009): staging shares, archives, cloud pulls. Staging without egress is still a finding.' },
  { n: 16, name: 'Exfiltration', cycle: 'Out', note: 'Move data OUT (Exfiltration TA0010) — over C2, cloud APIs, DNS, USB. Absence of captured egress ≠ absence of exfil; classify honestly.' },
  { n: 17, name: 'Impact', cycle: 'Out', note: 'Break, encrypt, destroy, mine (Impact TA0040): ransomware, wipers, DDoS, resource hijacking. The phase everyone remembers and nobody detected in time.' },
  { n: 18, name: 'Objectives', cycle: 'Out', note: 'The strategic goal: fraud, extortion, espionage, disruption. Ask it at every briefing — "what did they come for, and did we stop it?"' },
]

export const UKC_NOTES: string[] = [
  'Why it exists: the 7-stage chain models the FIRST pass only — real intrusions loop (deliver → exploit → persist → evade → re-deliver) and iterate across many hosts. The UKC names the loop\'s steps and admits the cycles repeat.',
  'How to use it: classify each of the 18 phases Supported / Suspected / Not observed / Not applicable, exactly like the 7-stage exercise — but expect MULTIPLE passes. "Second cycle: In-phase 3 (Delivery) via SMB from WS-FIELD-118" is a real timeline line.',
  'Keep the lens discipline: the UKC is still a PROGRESSION model. ATT&CK remains the behavior catalog. Use the UKC to structure narrative + coverage, ATT&CK to name and measure techniques.',
]

export const UKC_TIER: TierLens = {
  l1: 'Use the In cycle (phases 1-8) as your alert map: every alert you triage lives in one of those eight phases. Name the phase, then the NEXT phase the attacker needs — Delivery alert → "who opened it" (Exploitation); C2 alert → "what persistence already exists" (Persistence).',
  l2: 'Correlate across cycles: L2 incidents are chains of In→Through→Out loops. Timeline each pass separately, and classify phases per pass — persistence installed in pass 1 explains the beacon in pass 2.',
  l3: 'The Through cycle (9-14) is your hunting mandate: pivoting and discovery are the least-logged, least-alerted phases in most estates. Build hypothesis hunts for pivot patterns (host serving as relay) and discovery bursts (enumeration spikes).',
}

/* ============================================================
   4. NIST CYBERSECURITY FRAMEWORK 2.0 (CSF)
   NIST, February 2024. Six functions: GOVERN, IDENTIFY,
   PROTECT, DETECT, RESPOND, RECOVER. The map of where SOC
   work sits inside the whole security program — and the
   vocabulary leadership uses in every budget conversation.
   ============================================================ */

export const NIST_CSF_META = {
  name: 'NIST Cybersecurity Framework (CSF) 2.0',
  origin: 'NIST, February 2024 (supersedes 1.1 from 2018)',
  type: 'Program & control framework',
}

export interface CsfFunction {
  id: string
  name: string
  purpose: string
  socWork: string
  categories: string[]
}

export const NIST_CSF_FUNCTIONS: CsfFunction[] = [
  {
    id: 'GV', name: 'Govern', purpose: 'Establish and monitor the organization\'s cybersecurity risk management strategy, expectations and policy.',
    socWork: 'The context for every SOC decision: escalation policy, authority to isolate, evidence retention, reporting lines. When a responder asks "who says I may take the DC offline?", the answer lives in Govern.',
    categories: ['Organizational Context', 'Risk Management Strategy', 'Roles, Responsibilities & Authorities', 'Policy', 'Oversight', 'Cybersecurity Supply Chain Risk Management'],
  },
  {
    id: 'ID', name: 'Identify', purpose: 'Understand the assets, risks and vulnerabilities the program must manage.',
    socWork: 'Your scope source: the asset inventory tells you what a "critical server" is, the risk register explains why some alerts matter more. An analyst triaging without ID data is guessing at impact.',
    categories: ['Asset Management', 'Risk Assessment', 'Improvement'],
  },
  {
    id: 'PR', name: 'Protect', purpose: 'Safeguard assets to reduce the likelihood and impact of incidents.',
    socWork: 'What makes alerts interpretable: MFA coverage, EDR deployment, logging baselines, hardening. "Why can\'t I see process telemetry on that host?" — because Protect failed there, and it is a finding either way.',
    categories: ['Identity Management & Access Control', 'Awareness & Training', 'Data Security', 'Platform Security', 'Technology Infrastructure Resilience'],
  },
  {
    id: 'DE', name: 'Detect', purpose: 'Find attacks and anomalies — the SOC\'s home function.',
    socWork: 'Continuous monitoring, anomaly detection, alert analysis. This is the floor you work on: DE.AE (adverse events) and DE.CM (continuous monitoring) are where every alert in this platform is born.',
    categories: ['Continuous Monitoring', 'Adverse Event Analysis'],
  },
  {
    id: 'RS', name: 'Respond', purpose: 'Act on detected incidents: contain, eradicate, communicate.',
    socWork: 'Escalation, containment actions, forensics, incident reporting and stakeholder communication. RS.AN (incident analysis) is L2/L3 work; RS.CO (communication) is what keeps leadership calm during it.',
    categories: ['Incident Management', 'Incident Analysis', 'Incident Response Reporting & Communication', 'Incident Mitigation'],
  },
  {
    id: 'RC', name: 'Recover', purpose: 'Restore operations and reduce impact after the incident.',
    socWork: 'Restoration verification, "is it really clean" re-monitoring, lessons-learned input. The SOC\'s stake: recovery without confirmed eviction is just a scheduled second incident.',
    categories: ['Incident Recovery Plan Execution', 'Incident Recovery Communication'],
  },
]

export const NIST_CSF_TIER: TierLens = {
  l1: 'Use CSF to place your daily work: you live in Detect (DE) and feed Respond (RS). When you log FP reasons and tuning suggestions, you are improving DE. When you write clean tickets, you are making RS possible.',
  l2: 'Speak CSF upward: incident reports that reference Govern authority (approved containment), Identify data (asset criticality) and Recover checks (verified clean before restore) survive leadership review.',
  l3: 'Use DE as your coverage map: every detection you build is a CSF DE.AE/DE.CM control. When you document a telemetry gap, you are writing an ID/PR finding for the program — frame it that way and budget follows.',
}

/* ============================================================
   5. NIST SP 800-61 INCIDENT RESPONSE LIFECYCLE
   "Computer Security Incident Handling Guide", NIST SP 800-61
   rev. 2 (2012; rev. 3 released 2025 as SP 800-61r3). The
   4-phase lifecycle most formal SOCs organize their playbook
   library around.
   ============================================================ */

export const NIST_IR_META = {
  name: 'NIST SP 800-61 Incident Response Lifecycle',
  origin: 'NIST Special Publication 800-61 (rev. 2, 2012; rev. 3, 2025)',
  type: 'Incident response process',
}

export interface IrPhase {
  n: number
  name: string
  goal: string
  actions: string[]
  pitfalls: string[]
}

export const NIST_IR_PHASES: IrPhase[] = [
  {
    n: 1, name: 'Preparation',
    goal: 'Be ready before anything happens: people, process, tooling, telemetry, playbooks, authority.',
    actions: [
      'Maintain the contact tree, escalation matrix and out-of-band comms BEFORE you need them',
      'Ensure logging coverage and retention meet what investigations will require (this is where hunts find the gaps)',
      'Keep playbooks current for the scenarios that actually recur (phish, ransomware precursor, identity abuse)',
      'Exercise: tabletop the containment authority question before the real night it matters',
    ],
    pitfalls: [
      'Treating preparation as an IR-team-only job — L1 daily triage notes are preparation data (FP reason codes, gap observations)',
      'Playbooks nobody drilled: untested runbooks fail exactly when followed under pressure',
    ],
  },
  {
    n: 2, name: 'Detection & Analysis',
    goal: 'Notice the event, decide whether it is an incident, scope it and understand it.',
    actions: [
      'Validate the triggering alert, then PIVOT: enrich every Diamond vertex before judging severity',
      'Correlate across sources (the L2 method: identity + endpoint + network) to establish the timeline',
      'Classify what is proven, suspected, unobserved — scope honestly and record the boundary of what you know',
    ],
    pitfalls: [
      'Stopping at the alert: "the EDR fired" is a starting point, never an analysis',
      'Timeline by alert time instead of event time — dwell time lies and response looks faster than it was',
    ],
  },
  {
    n: 3, name: 'Containment, Eradication & Recovery',
    goal: 'Stop the bleeding, remove the adversary, restore operations — in an evidence-aware order.',
    actions: [
      'Choose containment proportional to evidence and business impact (short-term: isolate hosts, revoke sessions; system-wide: credentials, egress rules)',
      'Eradicate persistence BEFORE restoring: re-imaging a host that still has Run-key twins elsewhere is a loop, not a fix',
      'Recover with verification: restore, then monitor the restored assets like a suspect (they earned it)',
    ],
    pitfalls: [
      'Re-image-first: destroys volatile evidence and leaves every OTHER persistence mechanism alive',
      'Forgetting identity eviction: password resets without session revocation leave the stolen session alive',
    ],
  },
  {
    n: 4, name: 'Post-Incident Activity',
    goal: 'Learn: what worked, what failed, what changes — and close the loop into Preparation.',
    actions: [
      'Blameless review: timeline, detection latency, decision quality, evidence gaps',
      'Concrete outputs: new/retuned detections, playbook updates, logging fixes, training items',
      'Report residual risk honestly — what the evidence could NOT establish is part of the record',
    ],
    pitfalls: [
      'The review that produces only "users need more training" — no detection, logging or playbook artifact means nothing will differ next time',
      'Skipping the intel handoff: confirmed TTPs should enrich the detection library, not die in a PDF',
    ],
  },
]

export const NIST_IR_TIER: TierLens = {
  l1: 'You work at the seam of phases 1-2: your triage IS detection & analysis for most events, and your FP reason codes, gap notes and escalation quality are preparation fuel. Know where phase 3 authority starts — and that it is not yours.',
  l2: 'You own phase 2 and the technical half of phase 3: scope with correlation, recommend proportional containment with evidence, and verify eradication against persistence (not just the triggering alert).',
  l3: 'You close phase 4 and re-enter phase 1: convert hunt findings and incident TTPs into detections and playbooks. If the same technique generates a fresh incident twice with no new detection between them, that is your finding.',
}

/* ============================================================
   6. SANS PICERL
   The 6-step mnemonic version of incident handling used across
   SANS/GIAC training (GCIH). NIST 800-61 in field-mnemonic
   form — you will hear it on every IR team.
   ============================================================ */

export const SANS_PICERL_META = {
  name: 'SANS PICERL',
  origin: 'SANS Institute incident handling methodology (GIAC GCIH canon)',
  type: 'Incident response process',
}

export interface PicerlStep {
  letter: string
  name: string
  action: string
  floor: string
}

export const SANS_PICERL: PicerlStep[] = [
  { letter: 'P', name: 'Preparation', action: 'Build capability before the incident: tooling, telemetry, playbooks, practice.', floor: 'Same as NIST phase 1 — and the step most skipped until the second bad night.' },
  { letter: 'I', name: 'Identification', action: 'Detect and classify the event; decide incident vs non-incident; open the record.', floor: 'Triage discipline: validate, enrich, classify TP/FP/BTP with evidence, not vibes.' },
  { letter: 'C', name: 'Containment', action: 'Stop the spread: isolate hosts, revoke sessions, block channels — evidence-aware.', floor: 'Proportionality: contain what the evidence supports, in volatility-safe order.' },
  { letter: 'E', name: 'Eradication', action: 'Remove the adversary and their persistence: artifacts, accounts, backdoors, scheduled tasks.', floor: 'Hunt persistence across the SCOPED estate, not only the triggered host.' },
  { letter: 'R', name: 'Recovery', action: 'Restore and verify: clean systems back to production with enhanced monitoring.', floor: 'Verify-before-trust: restored assets stay suspect until monitoring proves quiet.' },
  { letter: 'L', name: 'Lessons Learned', action: 'Blameless post-incident review producing concrete detection/process changes.', floor: 'No artifact from the review = the incident will recur with the same clock time.' },
]

export const SANS_PICERL_NOTE = 'PICERL and the NIST lifecycle are the same discipline in two dialects: P↔Preparation, I↔Detection & Analysis, C/E/R↔Containment, Eradication & Recovery, L↔Post-Incident Activity. Interviews and runbooks use both — translate fluently.'

/* ============================================================
   7. MITRE D3FEND
   d3fend.mitre.org — the defensive counterpart to ATT&CK:
   a knowledge graph of countermeasures mapped AGAINST the
   techniques they detect, defeat or blunt. Where ATT&CK
   answers "what can they do", D3FEND answers "what do WE do".
   ============================================================ */

export const D3FEND_META = {
  name: 'MITRE D3FEND',
  origin: 'MITRE Corporation (d3fend.mitre.org), funded by NSA research',
  type: 'Defensive countermeasure catalog',
}

export interface D3fendGroup {
  name: string
  goal: string
  countermeasures: Array<{ d3: string; name: string; maps: string; note: string }>
}

export const D3FEND_GROUPS: D3fendGroup[] = [
  {
    name: 'Hardening',
    goal: 'Reduce the attack surface before anything happens — make the technique impossible instead of detectable.',
    countermeasures: [
      { d3: 'D3-KBEn', name: 'Keylength Based Blocking', maps: 'Weak crypto abuse', note: 'Reject short keys/legacy ciphers; the attacker cannot exploit what the platform refuses.' },
      { d3: 'D3-SCD', name: 'Software Configuration', maps: 'LOLBins, service abuse', note: 'Disable signing tools/macro runpaths on end-user estates — kills whole technique families.' },
      { d3: 'D3-PCP', name: 'Process Code Segment Verification', maps: 'Injection (T1055)', note: 'Memory integrity checks make injection noisier and less reliable.' },
    ],
  },
  {
    name: 'Isolation',
    goal: 'Separate what must never talk — contain blast radius by construction.',
    countermeasures: [
      { d3: 'D3-SMP', name: 'Session Messaging Protection', maps: 'Session hijack / AiTM', note: 'Bound and encrypt session material; token theft dies when tokens cannot be replayed.' },
      { d3: 'D3-NTA', name: 'Network Traffic Analysis ... Segment Protection', maps: 'Lateral movement', note: 'Segmentation (VLAN/micro) turns lateral SMB/RDP into high-fidelity DENY telemetry.' },
      { d3: 'D3-ECV', name: 'Execution Cloud-scoped / sandboxing', maps: 'Payload execution', note: 'Detonate untrusted content where it cannot reach production state.' },
    ],
  },
  {
    name: 'Deception',
    goal: 'Feed the adversary false targets — every touch is a high-confidence alert.',
    countermeasures: [
      { d3: 'D3-HFD', name: 'Honeyfiles', maps: 'Collection / encryption at scale (T1486)', note: 'Decoy documents that alarm the moment anything reads or encrypts them — near-zero FP.' },
      { d3: 'D3-DJ', name: 'Decoy Credentials / breadcrumbs', maps: 'Credential Access (T1003)', note: 'Fake credentials that fire when dumped or used — pure attacker signal.' },
      { d3: 'D3-DMO', name: 'Decoy Network Resource', maps: 'Discovery / Lateral Movement', note: 'Fake shares and admin endpoints; enumeration of them is intent made visible.' },
    ],
  },
  {
    name: 'Detection',
    goal: 'Observe and analyze to raise the alarm — the groups an analytics-driven SOC lives in.',
    countermeasures: [
      { d3: 'D3-NCPA', name: 'Network Connection Profile Analysis', maps: 'C2 (T1071, T1571)', note: 'Fingerprinting (JA3/JARM, beacon regularity) detects C2 regardless of IP rotation — pyramid levels 4-6.' },
      { d3: 'D3-FPCA', name: 'File Creation Process Analysis', maps: 'Droppers, staging', note: 'Who WROTE this file is more durable than any hash of it.' },
      { d3: 'D3-PSA / D3-PLA', name: 'Process / Process Lineage Analysis', maps: 'Execution, LOLBins', note: 'Parent-child anomalies (winword → cmd.exe) catch technique chains, not samples.' },
      { d3: 'D3-URA', name: 'User Rule... Authentication Event Analysis', maps: 'Brute force, spraying (T1110)', note: 'Auth-pattern analytics across accounts — the identity-plane workhorse.' },
    ],
  },
  {
    name: 'Eviction',
    goal: 'Remove the adversary and their access once detected.',
    countermeasures: [
      { d3: 'D3-KRE', name: 'KRBTGT Reset (credential rotation)', maps: 'Golden ticket (T1558.001)', note: 'The only real answer to forged tickets: reset twice, then verify.' },
      { d3: 'D3-REV', name: 'Remove/Restore evicted artifacts', maps: 'Persistence (T1547, T1053)', note: 'Persistence removal VERIFIED by re-hunt — eviction without verification is a pause.' },
      { d3: 'D3-SER', name: 'Session termination / revocation', maps: 'Valid accounts (T1078)', note: 'Kill sessions and refresh tokens, not only passwords.' },
    ],
  },
]

export const D3FEND_TIER: TierLens = {
  l1: 'Use D3FEND vocabulary when you recommend action: "this needs session revocation (eviction), not just a password reset" is a D3FEND-informed statement. It also explains WHY some FPs persist — that control is D3-*, working as designed.',
  l2: 'Pair every ATT&CK technique in your incident with its D3FEND counterpart in recommendations: technique T1053.005 → eviction D3-REV + hardening (restrict task creation). Your reports become actionable control language.',
  l3: 'Detection-coverage work has a defensive twin: for each uncovered ATT&CK technique, ask which D3FEND countermeasure would detect or defeat it, and price the telemetry it needs. Deception (honeyfiles, decoy creds) is often the cheapest high-fidelity coverage for the blind spots.',
}

/* ============================================================
   8. INTELLIGENCE CYCLE + F3EAD
   How raw data becomes decisions — the pipeline every SOC
   sits inside whether it names it or not.
   ============================================================ */

export const INTEL_CYCLE_META = {
  name: 'The Intelligence Cycle',
  origin: 'Classic intelligence methodology ( DoD/joint doctrine lineage, adopted wholesale by CTI)',
  type: 'Intelligence operations process',
}

export const INTEL_CYCLE: Array<{ n: number; name: string; socReality: string }> = [
  { n: 1, name: 'Planning & Direction', socReality: 'Start with the DECISION you need ("are we targeted by ransomware crew X?"), not with a feed. Intelligence without a consumer is hoarding.' },
  { n: 2, name: 'Collection', socReality: 'Gather from sources that can actually answer the question: internal telemetry first, then community/vendor intel. Log your source gaps.' },
  { n: 3, name: 'Processing', socReality: 'Normalize, dedupe, and parse: unprocessed feeds are noise with a logo. This is where automation earns its keep.' },
  { n: 4, name: 'Analysis', socReality: 'Turn data into assessed meaning with confidence ratings (Admiralty!). "IP X is C2 for family Y, assessed high confidence, relevant to our sector." ' },
  { n: 5, name: 'Dissemination', socReality: 'Deliver to the consumer in their format and at their TLP level — the IOC list for the SIEM, the narrative for the CISO. Undisseminated intelligence is decoration.' },
  { n: 6, name: 'Feedback', socReality: 'Did it change any decision? If the cycle never gets feedback, it optimizes for volume. This is the phase that distinguishes intel from content.' },
]

export const F3EAD_META = {
  name: 'F3EAD',
  origin: 'Military targeting methodology (Find, Fix, Finish, Exploit, Analyze, Disseminate), adapted for CTI + response operations',
  type: 'Targeting / operations cycle',
}

export const F3EAD_STEPS: Array<{ letter: string; name: string; analyst: string }> = [
  { letter: 'F', name: 'Find', analyst: 'Identify the target pattern in your data: the beacon, the spray, the loader family. (Detection + hunt.)' },
  { letter: 'F', name: 'Fix', analyst: 'Pin it to entities and scope: which hosts, accounts, endpoints — where exactly does it live and not live.' },
  { letter: 'F', name: 'Finish', analyst: 'Act: contain, block, revoke — the response decision the first two Fs earned.' },
  { letter: 'E', name: 'Exploit', analyst: 'Squeeze the captured material: memory images, config extractions, the full IOC/TTP set.' },
  { letter: 'A', name: 'Analyze', analyst: 'Turn exploit results into understanding: attribution signals, capability evolution, campaign linkage.' },
  { letter: 'D', name: 'Disseminate', analyst: 'Publish what the org can use — detections, blocklists, hunt hypotheses, executive brief — at the right TLP.' },
]

export const INTEL_TIER: TierLens = {
  l1: 'You are mostly a CONSUMER: read intel with the Intelligence Cycle in mind — who produced it, for what decision, at what confidence. Rate every feed item before it touches a ticket (Admiralty), and never let an unsourced IOC outrank your own telemetry.',
  l2: 'You produce team-level intel: every confirmed incident should exit as a dissemination package — IOCs at the right TLP, techniques in ATT&CK language, confidence stated. F3EAD is your incident loop: find, fix, finish, then EXPLOIT what you captured before closing.',
  l3: 'You drive planning & direction: pick the questions, curate the sources, and run the feedback loop. Your hunting hypotheses ARE collection requirements — write them like intel requirements and the program stops being feed-reactive.',
}

/* ============================================================
   9. TLP 2.0 + ADMIRALTY CODE
   How intel is marked for sharing, and how its quality is
   rated. FIRST standards group maintains TLP; the Admiralty
   (NATO) system rates source reliability × information
   credibility.
   ============================================================ */

export const TLP_META = {
  name: 'Traffic Light Protocol (TLP) 2.0',
  origin: 'FIRST (Forum of Incident Response and Security Teams), 2022',
  type: 'Information sharing standard',
}

export const TLP_MARKINGS: Array<{ id: string; label: string; share: string; tone: string; use: string }> = [
  { id: 'red', label: 'TLP:RED', share: 'For your eyes only — named recipients, no wider sharing.', tone: 'bg-sd-sevcrit-btn/70', use: 'Active sensitive details: unpatched vulnerability specifics, ongoing law-enforcement matters, personal data.' },
  { id: 'amber-strict', label: 'TLP:AMBER+STRICT', share: 'Within your organization ONLY — no sharing with members, partners or customers.', tone: 'bg-sd-sevhigh-btn/70', use: 'When disclosure beyond the receiving organization would create risk (default AMBER allows partner sharing; STRICT does not).' },
  { id: 'amber', label: 'TLP:AMBER', share: 'Within your organization AND its clients/partners on a need-to-know basis.', tone: 'bg-sd-sevhigh-btn/70', use: 'Default for most incident coordination: details your partners need to protect themselves.' },
  { id: 'green', label: 'TLP:GREEN', share: 'Community-wide: members of your sector/ISAC/community may see it.', tone: 'bg-sd-mint/70', use: 'Useful-but-not-public indicators and context worth community circulation.' },
  { id: 'clear', label: 'TLP:CLEAR', share: 'Unlimited — may be shared publicly (no marking required).', tone: 'bg-sd-cobalt-deep/70', use: 'General guidance, awareness material, anything already public. (TLP:WHITE in the old 1.0 scheme.)' },
]

export const TLP_RULES: string[] = [
  'The marking travels WITH the information — quoting a TLP:RED line in a TLP:GREEN report is a TLP:RED disclosure, and yes, it happens.',
  'Sender sets the marking; recipients may only DOWN-mark with sender permission. When in doubt, inherit the stricter marking.',
  'TLP protects the INFORMATION, not the channel — TLP:GREEN chatter in a public Slack is the classic accident.',
]

export const ADMIRALTY_META = {
  name: 'Admiralty Code (NATO Admiralty System)',
  origin: 'NATO intelligence doctrine, adopted by CTI teams for source rating',
  type: 'Source & information rating system',
}

export const ADMIRALTY_RELIABILITY: Array<{ code: string; label: string }> = [
  { code: 'A', label: 'Completely reliable — proven history of correctness' },
  { code: 'B', label: 'Usually reliable — occasional errors, history mostly good' },
  { code: 'C', label: 'Fairly reliable — sometimes right, sometimes not' },
  { code: 'D', label: 'Not usually reliable — more wrong than right' },
  { code: 'E', label: 'Unreliable — history of being wrong' },
  { code: 'F', label: 'Cannot be judged — no track record (new source)' },
]

export const ADMIRALTY_CREDIBILITY: Array<{ code: string; label: string }> = [
  { code: '1', label: 'Confirmed by other sources' },
  { code: '2', label: 'Probably true — consistent with other information' },
  { code: '3', label: 'Possibly true — not contradicted, not confirmed' },
  { code: '4', label: 'Doubtful — contradicted or implausible' },
  { code: '5', label: 'Improbable — contradicted by credible sources' },
  { code: '6', label: 'Cannot be judged — no basis to evaluate' },
]

export const ADMIRALTY_USAGE = 'Write ratings inline as letter-number pairs: "B2 — usually reliable vendor feed, probably true". The rating decouples the SOURCE from the CLAIM: an A-rated feed can carry 5-rated garbage on any specific claim, and a brand-new source (F) may still deliver a 1-rated confirmed hit. Rate claims, not vendors.'

/* ============================================================
   10. STRIDE
   Microsoft's threat-categorization mnemonic (Shostack &
   Howard) — six threat classes mapped to the property each
   violates. The vocabulary for "what KIND of wrong is this".
   ============================================================ */

export const STRIDE_META = {
  name: 'STRIDE',
  origin: 'Microsoft (Loren Kohnfelder & Praerit Garg, 1999; popularized by Howard & LeBlanc "Writing Secure Code")',
  type: 'Threat categorization model',
}

export const STRIDE_THREATS: Array<{ letter: string; name: string; violates: string; example: string; socLens: string }> = [
  { letter: 'S', name: 'Spoofing', violates: 'Authentication — pretending to be someone/something else', example: 'Stolen session cookie replay, lookalike domain mail, token forgery', socLens: 'Auth anomalies: impossible travel, first-seen device on a privileged account, DMARC-failing lookalikes.' },
  { letter: 'T', name: 'Tampering', violates: 'Integrity — modifying data, code or configuration', example: 'Modified scheduled task, altered audit config, injected web shell', socLens: 'Watch config-change events and file-integrity alerts; tampering of SECURITY tooling is always an escalation, never tuning noise.' },
  { letter: 'R', name: 'Repudiation', violates: 'Non-repudiation — the ability to deny an action', example: 'Cleared command history, disabled audit logging, shared accounts', socLens: 'Log-tampering alerts are dual-purpose: evasion NOW and deniability LATER. "Audit logging disabled on X" is never low severity.' },
  { letter: 'I', name: 'Information Disclosure', violates: 'Confidentiality — data exposed to the wrong party', example: 'Public S3 bucket, over-permissive share, verbose API responses, exfil', socLens: 'DLP and access-anomaly alerts; correlate disclosure candidates with staging artifacts (collection → exfil chain).' },
  { letter: 'D', name: 'Denial of Service', violates: 'Availability — the service stops serving', example: 'Volumetric flood, logon storm, wiper, destructive payload', socLens: 'Availability alerts without a compromise story are still incidents; check whether DoS is a smokescreen for activity elsewhere.' },
  { letter: 'E', name: 'Elevation of Privilege', violates: 'Authorization — gaining rights you should not have', example: 'Local admin → SYSTEM, sudo abuse, cloud role assumption, EoP exploits', socLens: 'The most serious single step in most chains: an EoP alert deserves immediate escalation regardless of asset, because everything downstream gets easier.' },
]

/* ============================================================
   11. CVSS
   FIRST's Common Vulnerability Scoring System — the shared
   scale for TECHNICAL severity of vulnerabilities. v4.0
   (Nov 2023) is current; v3.1 remains widespread.
   ============================================================ */

export const CVSS_META = {
  name: 'CVSS v4.0',
  origin: 'FIRST (Forum of Incident Response and Security Teams), November 2023',
  type: 'Vulnerability severity scoring system',
}

export const CVSS_BANDS: Array<{ label: string; range: string; tone: string }> = [
  { label: 'None', range: '0.0', tone: 'text-sd-sec' },
  { label: 'Low', range: '0.1 – 3.9', tone: 'text-sd-cobalt-fixed-text' },
  { label: 'Medium', range: '4.0 – 6.9', tone: 'text-sd-sevhigh' },
  { label: 'High', range: '7.0 – 8.9', tone: 'text-sd-orange-ink' },
  { label: 'Critical', range: '9.0 – 10.0', tone: 'text-sd-sevcrit-soft' },
]

export const CVSS_NOTES: string[] = [
  'v4.0 metric groups: Base (intrinsic, always present), Threat (exploit maturity — may lower), Environmental (your context — may raise or lower), Supplemental (safety/recoverability context). Base-only scoring is the floor, not the verdict.',
  'CVSS is CONTEXT-BLIND by design: a critical CVSS on an internet-unreachable asset and a medium CVSS on your domain controller are the same number and the opposite priority. Layer CVSS with EPSS (exploitation probability) and KEV (actively exploited NOW) — see this platform\'s vulnerability management course material.',
  'For the SOC: CVSS tells you how loud the VULNERABILITY is; your alert priority needs exploit signal + asset value + exposure. Never let a vendor\'s CVSS string alone set your escalation.',
]

/* ============================================================
   12. PEAK + HUNTING MATURITY MODEL
   The hunting process (Splunk SURGe, 2023) and the capability
   yardstick (David J. Bianco). Together: how mature hunts are
   run and how to measure the program.
   ============================================================ */

export const HUNTING_META = {
  name: 'PEAK Framework & Hunting Maturity Model',
  origin: 'PEAK: Splunk SURGe, 2023 · HMM: David J. Bianco',
  type: 'Threat hunting methodology & capability model',
}

export const PEAK_PHASES: Array<{ name: string; what: string }> = [
  { name: 'Prepare', what: 'Select the topic, research the problem, scope the hunt, define the hypothesis or baseline question and the data it needs.' },
  { name: 'Execute', what: 'Gather and analyze data, test the hypothesis, pivot and refine, escalate candidate findings into investigations.' },
  { name: 'Act with Knowledge', what: 'Preserve the hunt, document findings AND negatives, create detections, feed lessons into the next cycle. Knowledge flows in AND out — the "K" is not an afterthought.' },
]

export const PEAK_HUNT_TYPES: Array<{ name: string; desc: string }> = [
  { name: 'Hypothesis-driven', desc: 'A testable statement about adversary behavior in YOUR environment ("attackers may use remote services for lateral movement outside admin windows"). Intel-fed, technique-mapped, the classic hunt.' },
  { name: 'Baseline', desc: 'Establish what normal IS for an entity or behavior class, then hunt the deviations. No hypothesis needed to start — the baseline is the deliverable.' },
  { name: 'Model-assisted', desc: 'Analytics/ML surface candidate anomalies for human investigation. The model proposes, the hunter validates — automation never closes a hunt.' },
]

export const HMM_LEVELS: Array<{ id: string; name: string; desc: string }> = [
  { id: 'HM0', name: 'Initial', desc: 'Automated alerts only; human effort goes to alert resolution. Minimal data collection. Not hunting — this is where every SOC starts.' },
  { id: 'HM1', name: 'Minimal', desc: 'Routine log collection exists; analysts can search history for indicators from reports. First real (if minimal) hunting capability.' },
  { id: 'HM2', name: 'Procedural', desc: 'The team applies procedures developed by OTHERS (blog posts, vendor guidance) with minor changes. The most common level among organizations with hunting programs.' },
  { id: 'HM3', name: 'Innovative', desc: 'Hunters create and publish their own procedures — they master analysis techniques across data types instead of consuming them.' },
  { id: 'HM4', name: 'Leading', desc: 'Automation amplifies expert hunters: custom tooling, continuous data analysis, hunts feeding detections automatically. The program compounds.' },
]

/* ============================================================
   Toolkit roadmap — drives the "Analyst Toolkit" tab overview
   ============================================================ */

export interface ToolkitSection {
  id: string
  title: string
  blurb: string
  items: Array<{ id: string; name: string; origin: string; tag: string; why: string }>
}

export const TOOLKIT_SECTIONS: ToolkitSection[] = [
  {
    id: 'analysis',
    title: 'Analysis & indicator strategy',
    blurb: 'The lenses you apply to individual events and the indicators you extract from them.',
    items: [
      { id: 'diamond', name: 'Diamond Model', origin: 'Caltagirone/Pendergast/Betz, 2013', tag: 'correlation', why: 'Four vertices per event; pivots between them ARE the investigation method.' },
      { id: 'pyramid', name: 'Pyramid of Pain', origin: 'David J. Bianco, 2013', tag: 'indicator strategy', why: 'Rank indicators by the pain blocking them causes — stop fighting the bottom levels all day.' },
      { id: 'ukc', name: 'Unified Kill Chain', origin: 'Paul Pols, 2017/2021', tag: 'progression', why: '18 phases, 3 cycles — the kill chain and ATT&CK merged for real, looping intrusions.' },
      { id: 'stride', name: 'STRIDE', origin: 'Microsoft, 1999', tag: 'threat classes', why: 'Six threat types mapped to the security property each violates — the "what kind of wrong is this" vocabulary.' },
    ],
  },
  {
    id: 'process',
    title: 'Response & program process',
    blurb: 'The structures incidents and the whole security program are run inside.',
    items: [
      { id: 'nist-ir', name: 'NIST SP 800-61 lifecycle', origin: 'NIST, 2012/2025', tag: 'IR process', why: 'The 4-phase lifecycle most formal SOCs organize their playbooks around.' },
      { id: 'picerl', name: 'SANS PICERL', origin: 'SANS Institute', tag: 'IR process', why: 'The 6-step field mnemonic (GCIH canon) — same discipline, interviews use it.' },
      { id: 'nist-csf', name: 'NIST CSF 2.0', origin: 'NIST, 2024', tag: 'program', why: 'Govern/Identify/Protect/Detect/Respond/Recover — where the SOC sits in the program and how leadership talks about it.' },
      { id: 'cvss', name: 'CVSS v4.0 (+EPSS/KEV)', origin: 'FIRST, 2023', tag: 'prioritization', why: 'Technical severity scale — and the explicit reminder that it is context-blind without exposure and exploit signal.' },
    ],
  },
  {
    id: 'defense',
    title: 'Defense & detection',
    blurb: 'The defensive catalogs that answer ATT&CK\'s question from the other side.',
    items: [
      { id: 'd3fend', name: 'MITRE D3FEND', origin: 'MITRE / NSA research', tag: 'countermeasures', why: 'ATT&CK\'s mirror: name the countermeasure (harden, isolate, deceive, detect, evict) that addresses each technique.' },
      { id: 'peak', name: 'PEAK', origin: 'Splunk SURGe, 2023', tag: 'hunting', why: 'Prepare · Execute · Act with Knowledge — plus the three hunt types (hypothesis, baseline, model-assisted).' },
      { id: 'hmm', name: 'Hunting Maturity Model', origin: 'David J. Bianco', tag: 'capability', why: 'HM0-HM4: measure your hunting program, and know which level your team actually operates at.' },
    ],
  },
  {
    id: 'intel',
    title: 'Intelligence operations',
    blurb: 'How information becomes intelligence, gets rated, and is allowed to travel.',
    items: [
      { id: 'intel-cycle', name: 'Intelligence Cycle', origin: 'Classic intel doctrine', tag: 'intel process', why: 'Planning → collection → processing → analysis → dissemination → feedback — start from decisions, not feeds.' },
      { id: 'f3ead', name: 'F3EAD', origin: 'Military targeting doctrine', tag: 'operations', why: 'Find · Fix · Finish · Exploit · Analyze · Disseminate — the incident-to-intel loop.' },
      { id: 'tlp', name: 'TLP 2.0', origin: 'FIRST, 2022', tag: 'sharing', why: 'RED / AMBER+STRICT / AMBER / GREEN / CLEAR — what you may share, and with whom.' },
      { id: 'admiralty', name: 'Admiralty Code', origin: 'NATO doctrine', tag: 'rating', why: 'Rate every intel claim A-F × 1-6 — source reliability × claim credibility, decoupled on purpose.' },
    ],
  },
]
