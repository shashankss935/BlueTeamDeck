// ============================================================
// CyberRange SOC — Framework Library exercises (v86)
//
// The read-only framework sections become hands-on analyst
// work. Two layers live here:
//
//   1. TOLL CONSOLE — the flagship: a full investigation of
//      campaign CRIMSON TOLL (Meridian Freight) built as an
//      evidence locker. 21 artifacts (16 signal, 5 deliberate
//      noise) are triaged into kill-chain stages, the stages
//      are classified (supported / suspected / not observed /
//      not applicable), the technique-bearing artifacts are
//      tagged with ATT&CK IDs, and three case verdicts close
//      the report. Weighted scoring + a senior debrief.
//
//   2. FRAMEWORK DRILLS — one compact PickDrill per remaining
//      framework section (ATT&CK mapping, Diamond vertices,
//      Pyramid rotation-survival, UKC loop, STRIDE, CVSS
//      context, TLP handling, PICERL sequencing, D3FEND
//      matching, Admiralty rating, intel cycle, PEAK/HMM).
//
// Teaching stance (do not remove): every ground truth below
// is a defensible CANONICAL reading of fictional evidence,
// chosen to teach the discipline — the debriefs name the
// debatable calls and why the canonical answer wins. All
// hosts, users, IPs, domains and hashes are FICTIONAL
// teaching artifacts. Ground truths here are teaching
// content, like the worked examples they extend — the graded
// exam bank stays server-side and does not reuse these items.
// ============================================================

import type { KillChainStage } from './academy-types'

/* ============================================================
   PART 1 — THE TOLL CONSOLE (campaign CRIMSON TOLL)
   Canonical timeline (all times 2026, fictional):
   Feb 19  passive-DNS enumeration of the toll portal via a
           residential proxy (two weeks before access)
   Feb 21  breach-dump entry: j.alvarez password (gaming
           forum leak reuse) — the credential later used
   Mar 02  authorized pen-test scan of the VPN gateway
   Mar 03  baseline: normal office-hours VPN logon; marketing
           bulk attachment campaign (legitimate)
   Mar 04  02:05/02:09Z  MFA pushes denied ×2
           02:13Z        MFA push #3 APPROVED (fatigue)
           02:14Z        VPN auth from the attacker VPS
           02:19Z        RDP (4624 Type 10) → FRT-APP-02
           02:19–03:02Z  exploratory logons ×3 servers
           02:31Z        Run key "TollHelper" (Sysmon 13)
           02:33Z        scheduled task \\Updates\\TollHelper
           02:40Z        th.exe fetched from the same VPS
           02:41Z+       beacons to updates-cdn[.]example,
                         60s ±12s (187 by 05:40Z day one)
           03:52Z        LSASS minidump via PowerShell —
                         BLOCKED by EDR
           04:47Z        freight-rates.7z (212 MB) in %TEMP%
           04:58Z        icacls /grant Everyone:F on two
                         shares — interrupted 05:02Z
           05:02Z        PARTIAL containment: session killed,
                         account disabled — host stays online,
                         task survives
   Mar 04–13  task re-runs the implant; beacons continue
              (1,912 POSTs total) until task removal Mar 13
   Egress tap: collection gap 04:00–06:30Z Mar 04 (the
   window that would have shown exfil).
   ============================================================ */

export const TOLL_STAGES: KillChainStage[] = [
  'Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation',
  'Installation', 'Command and Control', 'Actions on Objectives',
]

/** triage targets: a real kill-chain stage, or 'noise' (benign) */
export type TollTriageTarget = KillChainStage | 'noise'

export interface TollEvidence {
  id: string
  /** telemetry source chip: VPN, EDR, Sysmon, Proxy, AD, TI, Change, NetFlow */
  source: string
  ts: string
  text: string
  /** canonical triage answer */
  stage: TollTriageTarget
  /** ATT&CK id (short label) when the artifact tags cleanly */
  technique?: string
  /** feedback shown after submit — what this artifact proves or fails to prove */
  note: string
}

export const TOLL_EVIDENCE: TollEvidence[] = [
  // ---- signal: Reconnaissance (suspected — consistent, never observed as hostile) ----
  {
    id: 'EV-01', source: 'TI', ts: 'Feb 21',
    text: 'Breach-dump entry: j.alvarez@meridian-freight.example — password reused from a 2024 gaming-forum leak. The same password authenticated over VPN on Mar 04.',
    stage: 'Reconnaissance',
    note: 'A harvested credential appearing in a dump is CONSISTENT with reconnaissance (acquiring victim identity info), but the harvest was never observed in Meridian telemetry — recon stays suspected, not supported.',
  },
  {
    id: 'EV-02', source: 'TI', ts: 'Feb 19',
    text: 'Passive-DNS records: toll-portal.meridian-freight.example enumerated via a residential-proxy exit, two weeks before first access.',
    stage: 'Reconnaissance',
    note: 'Pre-access enumeration of an exposed portal fits hostile reconnaissance — but a residential proxy is also exactly what marketing scanners and B2B crawlers use. Consistent, unproven: suspected.',
  },
  // ---- signal: Weaponization — nothing. The path used credentials; no deliverable was built for it ----
  // (the absence is the lesson: see EV-09 note and the debrief)

  // ---- signal: Delivery (supported — the attacker arrives) ----
  {
    id: 'EV-03', source: 'VPN', ts: 'Mar 04 02:05–02:13Z',
    text: 'MFA push log: push #1 02:05Z denied, push #2 02:09Z denied, push #3 02:13Z APPROVED. Helpdesk ticket T-8842 (filed 02:20Z): "j.alvarez reports repeated phone prompts overnight".',
    stage: 'Delivery', technique: 'T1621 — MFA Request Generation',
    note: 'Push-fatigue: the attacker already held the password and hammered MFA until a tired human approved. This IS the delivery mechanism in action — observed directly.',
  },
  {
    id: 'EV-04', source: 'VPN', ts: 'Mar 04 02:14Z',
    text: 'VPN gateway: j.alvarez authenticated from 198.51.100.77 — VPS in a first-seen ASN for this user, geo impossible vs the 90-day baseline (office ASN only).',
    stage: 'Delivery', technique: 'T1078 — Valid Accounts',
    note: 'The "delivery" of this attacker was a successful authentication with a stolen credential — observed in gateway logs. Supported, directly.',
  },

  // ---- signal: Exploitation (candidate events examined — nothing was exploited) ----
  {
    id: 'EV-05', source: 'AD', ts: 'Mar 04 02:19Z',
    text: 'Windows Security 4624 Logon Type 10 (RemoteDesktop): j.alvarez → FRT-APP-02, source = VPN pool address.',
    stage: 'Exploitation', technique: 'T1021 — Remote Services',
    note: 'The exploitation-CANDIDATE events: these logons are where you ask "was anything exploited?" The answer is no — valid credentials, no vulnerability triggered, no payload executed at entry. Evidence can point AT a stage while proving the stage never happened: that is how "not applicable" is established.',
  },
  {
    id: 'EV-06', source: 'AD', ts: 'Mar 04 02:19–03:02Z',
    text: '4624/4634 pairs: exploratory logons to FRT-APP-02, FRT-SQL-01 and FRT-FS-01 within 40 minutes — first-ever interactive logons for this account on all three.',
    stage: 'Exploitation',
    note: 'Internal reconnaissance-by-logon. Filed under the exploitation candidates: again, nothing was exploited — the account simply had rights. Feeds the N/A verdict.',
  },

  // ---- signal: Installation (supported — persistence captured) ----
  {
    id: 'EV-07', source: 'Sysmon', ts: 'Mar 04 02:31Z',
    text: 'Sysmon EID 13: HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run value "TollHelper" → %APPDATA%\\th\\th.exe.',
    stage: 'Installation', technique: 'T1547.001 — Registry Run Keys',
    note: 'Persistence, captured by registry eventing. Supported.',
  },
  {
    id: 'EV-08', source: 'AD', ts: 'Mar 04 02:33Z',
    text: 'Windows 4698: scheduled task \\Updates\\TollHelper created by j.alvarez on FRT-APP-02 — trigger: every 5 minutes.',
    stage: 'Installation', technique: 'T1053.005 — Scheduled Task',
    note: 'Second persistence mechanism, same host, two minutes later. The task survives logouts, reboots and session termination — which is exactly what happens later in this case.',
  },
  {
    id: 'EV-09', source: 'Proxy', ts: 'Mar 04 02:40Z',
    text: 'Proxy: GET https://198.51.100.77/dl/th.exe (1.2 MB) from FRT-APP-02 — same VPS as the VPN source address. No referrer, first-seen destination.',
    stage: 'Installation',
    note: 'The implant arrives post-access as staged tooling — NOT as a weaponized deliverable. This is why Weaponization is not applicable: th.exe was pulled through an already-open door, never coupled to an exploit for delivery. (Its build, on attacker infrastructure, is Resource Development outside this chain.) The VPS reuse is also an opsec failure worth noting.',
  },

  // ---- signal: Command and Control (supported — the beacon is proven) ----
  {
    id: 'EV-10', source: 'Proxy', ts: 'Mar 04 → 13',
    text: 'Proxy: 1,912 POSTs to updates-cdn[.]example (resolves 198.51.100.77:443), ~2 KB each, interval 60s ±12s, UA "Mozilla/5.0 … TollSync/1.2". 187 of them by 05:40Z on day one.',
    stage: 'Command and Control', technique: 'T1071 — Application Layer Protocol',
    note: 'Textbook beaconing: periodic with jitter, low volume, updates-service masquerade. Interval regularity is visible through TLS — supported regardless of payload encryption.',
  },
  {
    id: 'EV-11', source: 'EDR', ts: 'Mar 04 02:41Z+',
    text: 'EDR netconn: th.exe (parent: svchost.exe -k netsvcs -p -s Schedule) → 198.51.100.77:443, repeating. The owning process is the task-spawned implant, not a browser.',
    stage: 'Command and Control',
    note: 'Process attribution: the PERSISTENT process owns the connection — the tell that separates implant C2 from user browsing. Supported.',
  },
  {
    id: 'EV-12', source: 'Proxy', ts: 'Mar 05–13',
    text: 'Beacons CONTINUE for 9 days after the Mar 04 session was terminated and the VPN account disabled — same task-spawned process pattern, same destination.',
    stage: 'Command and Control',
    note: 'The persistence mechanism outlived the containment: killing the session ended the RDP foothold, not the scheduled task that re-runs the implant. This artifact is the case\'s central containment lesson.',
  },

  // ---- signal: Actions on Objectives (suspected — attempted, completion unproven) ----
  {
    id: 'EV-13', source: 'EDR', ts: 'Mar 04 03:52Z',
    text: 'Sysmon EID 1 + EDR: powershell.exe -enc SQBFAFgA… — decoded: comsvcs.dll MiniDump of lsass.exe. EDR BLOCKED execution; process tree captured.',
    stage: 'Actions on Objectives', technique: 'T1003 — OS Credential Dumping',
    note: 'Credential dumping in service of the mission (reaching finance data). Blocked — but the INTENT is proven, which is what "suspected→objectives" rides on.',
  },
  {
    id: 'EV-14', source: 'Sysmon', ts: 'Mar 04 04:47Z',
    text: 'Sysmon EID 11: C:\\Users\\j.alvarez\\AppData\\Local\\Temp\\freight-rates.7z created — 212 MB, source process th.exe.',
    stage: 'Actions on Objectives',
    note: 'Staging: the capability READ finance data and built an archive. Collection is proven; removal is not (next artifact).',
  },
  {
    id: 'EV-15', source: 'NetFlow', ts: 'Mar 04 04:00–06:30Z',
    text: 'Egress-tap collection gap: flow export from the internet edge missing 04:00–06:30Z (collector restart, ticket NOC-331). The window covering archive creation.',
    stage: 'Actions on Objectives',
    note: 'The telemetry gap sits exactly on the exfil window. This is WHY exfiltration stays suspected: not "we checked and saw nothing" but "we cannot check". Naming the difference is the discipline.',
  },
  {
    id: 'EV-16', source: 'Sysmon', ts: 'Mar 04 04:58Z',
    text: 'Sysmon EID 1: icacls /grant Everyone:F on \\\\FRT-FS-01\\finance-share and \\\\FRT-FS-01\\ops-share — interrupted by containment at 05:02Z; no mass-rename or encryption observed.',
    stage: 'Actions on Objectives',
    note: 'Ransomware PRECURSOR (permission flattening before mass encryption), interrupted. Objectives attempted — theft unproven, impact prevented. Attempted ≠ completed: suspected.',
  },

  // ---- noise: benign lookalikes — catching these is half the skill ----
  {
    id: 'EV-17', source: 'Change', ts: 'Mar 02 22:00–23:30Z',
    text: 'External scan of the VPN gateway from 203.0.113.20 — full TCP sweep + TLS probe. Change record CR-2214: authorized quarterly pen-test by the retained vendor.',
    stage: 'noise',
    note: 'Authorized scanning looks like Reconnaissance in every log line. The change record is the only thing that separates them — correlate before you escalate.',
  },
  {
    id: 'EV-18', source: 'VPN', ts: 'Mar 03 09:12Z',
    text: 'VPN gateway: j.alvarez authenticated from the Rotterdam office ASN — consistent with the account\'s 90-day baseline (weekday office hours).',
    stage: 'noise',
    note: 'Baseline context, not attacker activity. Its value: it is what makes the Mar 04 02:14Z VPS logon anomalous. Noise that ANCHORS the signal.',
  },
  {
    id: 'EV-19', source: 'Mail', ts: 'Mar 03 23:50Z',
    text: 'Mail gateway: "Q3 rate card.xlsx" (macro-free) from the marketing platform to 412 staff — SPF/DKIM pass, sender verified, campaign ID in the header.',
    stage: 'noise',
    note: 'A legitimate bulk attachment is the Delivery lookalike that floods L1 queues. Authentication results + campaign ID separate it from the phish pattern.',
  },
  {
    id: 'EV-20', source: 'Change', ts: 'Mar 03 02:30Z',
    text: 'Windows 4698: scheduled task \\Mercant\\Backup-Check created by svc-orchestrator on FRT-APP-02 — nightly 02:30Z, matches the backup runbook, change record CR-2209.',
    stage: 'noise',
    note: 'The classic Installation false positive: a NEW scheduled task on a server. Creator account + runbook match + change record = benign. The attacker task (EV-08) had none of those.',
  },
  {
    id: 'EV-21', source: 'Proxy', ts: 'Mar 05 01:10Z',
    text: 'Proxy: 340 requests from 60 workstations to vendor CDN endpoints (Windows Update signature refresh) — bursty, mixed URIs, vendor-owned ASNs.',
    stage: 'noise',
    note: 'Update traffic is regular, repeated and machine-driven — the C2 lookalike. Mixed URIs, vendor ASNs and a schedule that matches Patch Tuesday distinguish it from a 60s±12s single-destination beacon.',
  },
]

/** canonical stage classifications — the four-state discipline */
export interface TollClassification { stage: KillChainStage; status: 'supported' | 'suspected' | 'not-observed' | 'not-applicable'; why: string }

export const TOLL_CLASSIFICATION: TollClassification[] = [
  {
    stage: 'Reconnaissance', status: 'suspected',
    why: 'Two artifacts are consistent with hostile recon (breach-dump credential used later; pre-access enumeration of the portal) — but the harvest itself was never observed. Suspected: consistent, unproven.',
  },
  {
    stage: 'Weaponization', status: 'not-applicable',
    why: 'The intrusion path used stolen VALID credentials: no exploit, no weaponized deliverable. th.exe arrived post-access as staged tooling — Resource Development outside this chain. The stage was never used on this path: not applicable (a deliberate design choice by the attacker, not a gap in your telemetry).',
  },
  {
    stage: 'Delivery', status: 'supported',
    why: 'The attacker "arrived" via authenticated VPN from attacker infrastructure, with MFA-fatigue push spam preceding it — both directly observed in gateway and MFA logs.',
  },
  {
    stage: 'Exploitation', status: 'not-applicable',
    why: 'The exploitation candidates were examined (RDP logons, exploratory access): valid credentials, no vulnerability triggered, no payload executed at entry. Nothing was exploited — the stage is not applicable, and that is a finding about the intrusion\'s shape, not a gap.',
  },
  {
    stage: 'Installation', status: 'supported',
    why: 'Two persistence mechanisms captured by eventing: a registry Run key (Sysmon 13) and a scheduled task (4698), both created by the compromised account in the intrusion window.',
  },
  {
    stage: 'Command and Control', status: 'supported',
    why: '1,912 jittered beacons over 9 days to attacker infrastructure, with EDR attributing the connection to the task-spawned implant. The channel is proven — including its survival past the first containment.',
  },
  {
    stage: 'Actions on Objectives', status: 'suspected',
    why: 'Mission activity is proven (LSASS dump attempt blocked, 212 MB staged, ransom precursor interrupted) but COMPLETION is not: the egress window has a telemetry gap and total beacon volume (~3.7 MB) cannot carry a 212 MB archive. Objectives attempted — theft unproven.',
  },
]

/** ATT&CK tagging phase: which artifacts carry a clean technique, and the menu */
export const TOLL_TECHNIQUE_EVIDENCE = ['EV-03', 'EV-04', 'EV-05', 'EV-07', 'EV-08', 'EV-10', 'EV-13'] as const

export const TOLL_TECHNIQUE_OPTIONS: string[] = [
  'T1078 — Valid Accounts',
  'T1621 — MFA Request Generation',
  'T1021 — Remote Services',
  'T1547.001 — Registry Run Keys',
  'T1053.005 — Scheduled Task',
  'T1071 — Application Layer Protocol',
  'T1003 — OS Credential Dumping',
  // distractors
  'T1566.001 — Spearphishing Attachment',
  'T1110.004 — Credential Stuffing',
  'T1059.001 — PowerShell',
  'T1568.002 — Domain Generation Algorithms',
  'T1543.003 — Windows Service',
]

/** case verdict questions — the judgment layer */
export interface TollVerdict { q: string; options: string[]; answer: number; why: string }

export const TOLL_VERDICTS: TollVerdict[] = [
  {
    q: 'V1. Was data exfiltration PROVEN?',
    options: [
      'Yes — the 212 MB archive was captured leaving the network',
      'No — staging is proven, but egress was never captured (telemetry gap) and the beacon channel cannot carry the volume',
      'No — there is no evidence any data was even collected',
      'Yes — the beacon volume matches the archive size',
    ],
    answer: 1,
    why: 'Staging ≠ exfiltration. The egress tap has a gap exactly on the window (EV-15), so removal cannot be confirmed OR denied by that source — and the arithmetic closes the other door: 1,912 beacons × ~2 KB ≈ 3.7 MB, two orders of magnitude short of 212 MB. Proven staging + unproven egress = suspected exfil.',
  },
  {
    q: 'V2. Beacons continued for 9 days after the session was terminated and the account disabled. What explains that?',
    options: [
      'A second implant on a different host that no one found',
      'The attacker re-authenticated over VPN with another credential',
      'The scheduled task re-ran the implant on the still-connected host — session termination is not eviction',
      'A log ingestion artifact — the beacons were replayed duplicates',
    ],
    answer: 2,
    why: 'Persistence outlived partial containment. Killing the RDP session and disabling the VPN account ended the FOOTHOLD, but the host stayed online and the \\\\Updates\\TollHelper task re-ran th.exe every 5 minutes. Same process pattern, same destination (EV-12) — no second host needed.',
  },
  {
    q: 'V3. What was missing from the day-one containment?',
    options: [
      'A password reset for j.alvarez',
      'Blocking updates-cdn[.]example at the resolver',
      'Re-imaging FRT-APP-02 immediately',
      'Host isolation plus persistence removal — the host stayed online and the task survived',
    ],
    answer: 3,
    why: 'The containment addressed the SESSION (terminated) and the CREDENTIAL (disabled) but not the HOST or the PERSISTENCE. Isolating FRT-APP-02 and removing the task (then hunting both across the estate) closes the loop. A password reset alone would have changed nothing — the implant needed no password.',
  },
]

/** the debrief: canonical timeline + senior notes shown after filing */
export const TOLL_TIMELINE: Array<{ ts: string; text: string }> = [
  { ts: 'Feb 19', text: 'Passive-DNS: toll-portal enumerated via residential proxy (recon-consistent).' },
  { ts: 'Feb 21', text: 'Breach-dump entry for j.alvarez — the credential that later walks in the door.' },
  { ts: 'Mar 04 02:05–02:13Z', text: 'MFA push fatigue: two denials, third APPROVED.' },
  { ts: 'Mar 04 02:14Z', text: 'VPN auth from attacker VPS 198.51.100.77 — Delivery (supported).' },
  { ts: 'Mar 04 02:19Z', text: 'RDP to FRT-APP-02; exploratory logons ×3 — Exploitation candidates: nothing exploited (N/A).' },
  { ts: 'Mar 04 02:31–02:33Z', text: 'Run key + scheduled task — Installation (supported).' },
  { ts: 'Mar 04 02:40Z', text: 'th.exe pulled from the same VPS — staged tooling, not a weaponized deliverable.' },
  { ts: 'Mar 04 02:41Z+', text: 'Beaconing 60s±12s to updates-cdn[.]example — C2 (supported). 187 beacons by 05:40Z.' },
  { ts: 'Mar 04 03:52Z', text: 'LSASS minidump attempt — BLOCKED by EDR.' },
  { ts: 'Mar 04 04:47Z', text: 'freight-rates.7z (212 MB) staged in %TEMP%.' },
  { ts: 'Mar 04 04:58–05:02Z', text: 'icacls permission-flattening on two shares — interrupted by containment.' },
  { ts: 'Mar 04–13', text: 'Task re-runs the implant; beacons continue 9 days (1,912 total) until task removal. Egress tap gap 04:00–06:30Z Mar 04 keeps exfil unproven.' },
]

export const TOLL_SENIOR_NOTES: string[] = [
  'The N/A discipline: Weaponization and Exploitation are NOT APPLICABLE here — the path used valid credentials. "Not applicable" is a finding about the intrusion\'s shape; "not observed" is a finding about your telemetry. This exercise deliberately contains zero "not observed" STAGES — but three not-observed SUB-facts (the credential-theft vector, the exfil window, th.exe\'s build). The state applies at whatever resolution you can defend.',
  'Evidence can point at a stage while proving it never happened: the RDP logons (EV-05/EV-06) are filed under Exploitation precisely because they are the candidates you examine to conclude nothing was exploited. Filing them elsewhere would hide how the N/A was reached.',
  'The arithmetic of exfil: 1,912 beacons × ~2 KB ≈ 3.7 MB against a 212 MB archive. When a channel\'s measured capacity cannot carry the staged volume, the channel is exonerated — and your hunt moves to what could (cloud APIs, alternate protocols, the gap window).',
  'The five noise artifacts are the exercise\'s core skill: authorized scanning, baseline logons, legitimate bulk mail, an IT task, and vendor update traffic each impersonate a kill-chain stage in the logs. What separates them is CONTEXT (change records, baselines, authentication results) — never the log line alone.',
  'Containment scope defines recurrence: the day-one response ended a session, not an intrusion. Nine more days of beaconing came from one un-removed task. When you contain, enumerate what the adversary controls — session, credential, host, persistence, channel — and close each.',
  'Attribution stays open on purpose: one VPS, one reused password and a commodity beacon profile support "opportunistic, financially motivated" at B2 confidence — nothing more. The Diamond Model tab shows how this same case chains into events with explicit inference vertices.',
]

/* ============================================================
   PART 2 — FRAMEWORK DRILLS (appended below)
   ============================================================ */

export interface DrillRound {
  prompt: string
  /** optional context chip (source, CVSS line, marking…) */
  tag?: string
  /** per-round options; ignored when the drill defines sharedOptions */
  options?: string[]
  /** index into options / sharedOptions */
  answer: number
  why: string
}

export interface DrillSpec {
  id: string
  title: string
  blurb: string
  /** shared option list for all rounds (buttons when ≤ 8, select above) */
  sharedOptions?: string[]
  /** final takeaway shown with the score */
  takeaway: string
  rounds: DrillRound[]
}

/* ============================================================
   Drill 1 — ATT&CK technique mapping (MITRE ATT&CK tab)
   From alert narrative to technique ID: the naming discipline.
   ============================================================ */

export const DRILL_ATTACK: DrillSpec = {
  id: 'attack-map',
  title: 'Name the technique',
  blurb: 'Five one-line detections from the Meridian estate. Name each with the ATT&CK ID the BEHAVIOR deserves — not the closest-sounding name.',
  sharedOptions: [
    'T1078 — Valid Accounts',
    'T1110.004 — Credential Stuffing',
    'T1021.002 — SMB/Windows Admin Shares',
    'T1053.005 — Scheduled Task',
    'T1547.001 — Registry Run Keys',
    'T1059.001 — PowerShell',
    'T1204.002 — User Execution: Malicious File',
    'T1003 — OS Credential Dumping',
  ],
  takeaway: 'Technique ≠ outcome. The same observable can be innocent or hostile; you tag the BEHAVIOR you can defend, then let correlation add the story. Tags are the currency of coverage measurement.',
  rounds: [
    {
      prompt: 'EXCEL.EXE spawns powershell.exe with an encoded command; the parent document arrived as an email attachment 4 minutes earlier.',
      answer: 5,
      why: 'The observable is a script interpreter executing (T1059.001 PowerShell) from Office. The user\'s click that triggered it is T1204.002 — real cases tag BOTH; the alert line itself names the execution technique.',
    },
    {
      prompt: '312 failed VPN logons for j.alvarez from one IP, then a SUCCESS — the password matches one circulating in a 2024 breach dump.',
      tag: 'auth',
      answer: 1,
      why: 'Automated injection of breached credentials = Credential Stuffing (T1110.004). Had the success come without failures and with the password harvested another way, the entry would instead tag T1078 Valid Accounts — the credential\'s PROVENANCE names the technique.',
    },
    {
      prompt: 'A finance workstation writes an .exe to %APPDATA% and registers HKCU\\…\\Run to launch it at logon.',
      tag: 'endpoint',
      answer: 4,
      why: 'The autorun mechanism is the technique: T1547.001 Registry Run Keys. The file write matters, but persistence is what the adversary gets — tag what survives.',
    },
    {
      prompt: '4698: task \\Updates\\TollHelper created on a server at 02:33Z by the same account that authenticated over VPN 19 minutes earlier.',
      tag: 'AD',
      answer: 3,
      why: 'T1053.005 Scheduled Task. The 4698 event IS the technique\'s signature; the VPN correlation supplies the intrusion context — tags and story are different layers.',
    },
    {
      prompt: 'powershell.exe loads comsvcs.dll and calls MiniDump against lsass.exe; EDR kills the process tree.',
      tag: 'EDR',
      answer: 7,
      why: 'Dumping LSASS = T1003 OS Credential Dumping. That PowerShell was the vehicle adds T1059.001 as a secondary tag — primary goes to what the adversary SOUGHT: credentials.',
    },
  ],
}

/* ============================================================
   Drill 2 — Diamond Model vertex assignment (Diamond tab)
   Features to vertices — with the classic misfiling traps.
   ============================================================ */

export const DRILL_DIAMOND: DrillSpec = {
  id: 'diamond-vertex',
  title: 'File the feature on the diamond',
  blurb: 'Six features from an active case. Assign each to the vertex where it LIVES as a pivot — the traps are features that look like one vertex but pivot through another.',
  sharedOptions: ['Adversary', 'Capability', 'Infrastructure', 'Victim'],
  takeaway: 'Vertex assignment is pivot logic, not labeling. A credential is an Adversary-opsec fact, a Capability when deployed, and a Victim feature when it names the target — pick the vertex by where it TAKES you next.',
  rounds: [
    {
      prompt: 'The SHA-256 of loader th.exe, plus its imphash — you want to find every host that ran it.',
      answer: 1,
      why: 'File identity is the Capability vertex: it pivots fleet-wide to every execution (Capability→Victim). Hashes of attacker files are NOT "adversary" features — you cannot query an actor, you query the artifact.',
    },
    {
      prompt: 'updates-cdn[.]example — registered 3 days before first contact, WHOIS privacy, hosted beside two other first-seen domains.',
      answer: 2,
      why: 'Attacker infrastructure: pivots via passive-DNS and hosting neighborhoods to sibling campaigns (Infrastructure→Adversary). The domain is what you sinkhole; the REGISTRATION PATTERN is what attributes.',
    },
    {
      prompt: 'The j.alvarez account — its group memberships, its other logons, the shares it can read.',
      answer: 3,
      why: 'The compromised identity is a VICTIM feature: it pivots to sibling assets and blast radius (Victim→Victim/Infrastructure). Misfiling it as Capability is the classic error — the credential\'s abuse is capability, the ACCOUNT itself is victim surface.',
    },
    {
      prompt: 'The attacker\'s working-hours pattern: bursts 02:00–05:00Z, weekends off — consistent with a crew, not automation alone.',
      answer: 0,
      why: 'Operational tempo is Adversary-vertex material: it never fires a query, it CORRELATES — matching this pattern against known-actor activity windows is how attribution candidates form (Adversary→Victim: what would THIS actor do next here?).',
    },
    {
      prompt: 'FRT-APP-02 — the staging host: standard image, internet egress allowed, finance-share access, local admin for its users.',
      answer: 3,
      why: 'The compromised asset is Victim vertex: its EXPOSURE FEATURES (local admin, egress, share access) pivot to sibling hosts with the same profile — "would the same capability work there?" is a victim-pivot question.',
    },
    {
      prompt: 'The MFA-fatigue push spam against j.alvarez — 3 pushes in 8 minutes until one was approved.',
      answer: 1,
      why: 'The push-generation attack is a Capability deployed over the VPN Infrastructure against the Victim. As a pivot it is Capability: the SAME technique elsewhere (other accounts, other tenants of the same crew) is where it leads — which is exactly why T1621 detections pay across cases.',
    },
  ],
}

/* ============================================================
   Drill 3 — Pyramid of Pain rotation survival (Pyramid tab)
   ============================================================ */

export const DRILL_PYRAMID: DrillSpec = {
  id: 'pyramid-rotation',
  title: 'What survives the rotation?',
  blurb: 'The crew retools overnight: new VPS, new domain, rebuilt binary. For each detection, does it still fire tomorrow? Judge by pyramid level.',
  sharedOptions: ['Dies tonight (L1-2: hash/IP/domain)', 'Survives (L4: network/host artifact)', 'Survives (L5: tool behavior)', 'Survives (L6: TTP chain)'],
  takeaway: 'Rotation survival is the pyramid made operational: hashes, IPs and domains reset with the retool; artifacts, tool behavior and TTP chains survive it. Every detection you write sits somewhere on this ladder — know where.',
  rounds: [
    {
      prompt: 'Block rule: SHA-256 of th.exe at the endpoint.',
      answer: 0,
      why: 'Level 1. Rebuilt binary → new hash → rule dead. Fine for scoping THIS sample, useless against tomorrow\'s.',
    },
    {
      prompt: 'Firewall deny on 198.51.100.77 (the VPS).',
      answer: 0,
      why: 'Level 2. New VPS costs minutes and cents. The retrohunt for prior contact is still worth it — the block itself is a pause button.',
    },
    {
      prompt: 'Proxy alert: UA "TollSync/1.2" + fixed URI /wp-includes/css.php + 60s±12s periodicity, any destination.',
      answer: 1,
      why: 'Level 4 — network artifacts. The UA and URI are baked into the tool\'s HTTP layer; the jitter profile is the framework\'s default. Survives the infra move until the author re-engineers the client (which is real work — that\'s the point).',
    },
    {
      prompt: 'Sigma: EID 1 process creation where parent is Office AND command line contains "-enc" — any payload, any hash.',
      answer: 3,
      why: 'Level 6 — a TECHNIQUE chain (macro execution → encoded interpreter), not a tool. Fires on any actor borrowing this chain regardless of their malware. Noisy enough to need tuning, but rotation-proof.',
    },
    {
      prompt: 'Detection on the beacon framework\'s default sleep/jitter signature (the tool\'s own scheduling behavior, not any one sample).',
      answer: 2,
      why: 'Level 5 — tool behavior. Rebuilding the binary does not change the framework\'s scheduling defaults; switching C2 frameworks does. That switch is exactly the "challenging" pain the pyramid promises.',
    },
    {
      prompt: 'Resolver blocklist entry for updates-cdn[.]example.',
      answer: 0,
      why: 'Level 3. Domains bind infrastructure and take a little setup effort — but one registration resets them. Pair the block with the DNS retrohunt ("who asked before the alert?") — that is the durable half.',
    },
  ],
}

/* ============================================================
   Drill 4 — Unified Kill Chain sequencing (Toolkit: UKC)
   A LOOPING intrusion — the thing the 7-stage chain cannot say.
   ============================================================ */

export const DRILL_UKC: DrillSpec = {
  id: 'ukc-sequence',
  title: 'Place the move in the loop',
  blurb: 'The same crew returns for a second pass. Six moves from the case — place each in the Unified Kill Chain. The lesson: real intrusions iterate the cycles, and one phase can appear in EVERY pass.',
  sharedOptions: [
    'In — Delivery (3)', 'In — Defense Evasion (7)', 'In — Command & Control (8)',
    'Through — Discovery (10)', 'Through — Credential Access (13)', 'Out — Collection (15)',
  ],
  takeaway: 'The UKC\'s value is the LOOP: pass 2 re-enters at Delivery with a harvested credential and re-runs Discovery/Credential Access before collecting again. Timeline lines like "second pass: Delivery via SMB from WS-01" are only expressible here — the 7-stage chain has no grammar for repetition.',
  rounds: [
    {
      prompt: 'Mar 06, second foothold: SMB copy of a loader to WS-FIELD-118 using credentials harvested in pass one.',
      answer: 0,
      why: 'Delivery (In, phase 3) — the capability arrives again, this time from INSIDE (internal lateral delivery). The UKC explicitly allows delivery paths the classic chain treats as later stages.',
    },
    {
      prompt: 'Mar 06: the loader resets the local audit policy and clears PowerShell operational logs before staging.',
      answer: 1,
      why: 'Defense Evasion (In, phase 7) — and in ATT&CK v20 terms: Defense Impairment (TA0112). Log tampering is both concealment and deniability; treat it as an escalation trigger, never tuning noise.',
    },
    {
      prompt: 'Mar 06: net view /all, nltest /domain_trusts, and BloodHound-style enumeration of share permissions.',
      answer: 3,
      why: 'Discovery (Through, phase 10). Enumeration bursts from a workstation are never normal — and pass-two discovery is RICHER than pass one because the attacker now holds better credentials.',
    },
    {
      prompt: 'Mar 07: Kerberoasting from the staging host — service-account tickets requested and cracked offline.',
      answer: 4,
      why: 'Credential Access (Through, phase 13). Any success here re-scopes the incident immediately: every ticket\'s service account joins the blast radius.',
    },
    {
      prompt: 'Mar 07: staging share receives tar archives of finance data copied from the file server.',
      answer: 5,
      why: 'Collection (Out, phase 15). Staging WITHOUT observed egress is still a finding — the archive is proof of access and intent, whatever the egress tap says.',
    },
    {
      prompt: 'Mar 07: the new loader beacons to its OWN fresh C2 — different protocol, same crew.',
      answer: 2,
      why: 'Command & Control (In, phase 8) — the phase that appears in EVERY pass. Each loop re-opens a channel; hunting for "a SECOND beacon profile" after containment is the habit this teaches.',
    },
  ],
}

/* ============================================================
   Drill 5 — STRIDE classification traps (Toolkit: STRIDE)
   ============================================================ */

export const DRILL_STRIDE: DrillSpec = {
  id: 'stride-class',
  title: 'Name the property violated',
  blurb: 'Six events from the estate. For each, the STRIDE class whose violated property is the REAL damage — two of them look like one class and are another.',
  sharedOptions: ['S — Spoofing', 'T — Tampering', 'R — Repudiation', 'I — Information Disclosure', 'D — Denial of Service', 'E — Elevation of Privilege'],
  takeaway: 'STRIDE is a property checklist, not a vibe: ask WHAT was broken — authentication, integrity, the audit trail, confidentiality, availability, authorization. Half the skill is noticing when one event violates TWO properties and escalating on the worse one.',
  rounds: [
    {
      prompt: 'A session cookie replayed from a cafe network: the "user" is the attacker, the browser is theirs.',
      answer: 0,
      why: 'Spoofing — authentication is what broke. The DATA was never altered (not Tampering) and nothing was disclosed BY this act: the attacker is PRETENDING, which is S by definition.',
    },
    {
      prompt: 'An audit-log alert: Windows Security log cleared on FRT-APP-02 right after a suspicious process tree.',
      answer: 2,
      why: 'Repudiation — the damage is to the RECORD of actions, not the actions themselves. (Something may also have been tampered with, but the alert line proves the trail died.) Log clearing always carries both an evasion story and a deniability story — R is the property this event itself violated.',
    },
    {
      prompt: 'A vendor\'s status page API returns other customers\' ticket attachments when IDs are iterated.',
      answer: 3,
      why: 'Information Disclosure — confidentiality broke. No attack on auth (the caller is legit), no modification: the system just shows the wrong people data.',
    },
    {
      prompt: 'Dev joins the domain admins group without a change record — added by a service account with a weak delegation.',
      answer: 5,
      why: 'Elevation of Privilege — authorization broke. The account is who it claims (not Spoofing); the problem is rights it should not hold. EoP is the most serious single step in most chains because everything downstream gets easier.',
    },
    {
      prompt: 'A logon storm locks out 4,000 accounts during a password-spray retry loop.',
      answer: 4,
      why: 'Denial of Service — availability broke for the ACCOUNTS. The spray is an attack on authentication, but the VISIBLE damage — 4,000 lockouts — is availability. Both stories belong in the ticket; the escalation needs the DoS framing because the helpdesk is about to be flooded.',
    },
    {
      prompt: 'A cron job\'s script was silently edited to also copy /etc/shadow to a web-readable directory.',
      answer: 1,
      why: 'Tampering — integrity broke first (the script was modified), and the disclosure is the CONSEQUENCE. STRIDE says classify at the root: the modification is the event you can detect and revert; the disclosure is the impact you scope after.',
    },
  ],
}

/* ============================================================
   Drill 6 — CVSS context-blind prioritization (Toolkit: CVSS)
   ============================================================ */

export const DRILL_CVSS: DrillSpec = {
  id: 'cvss-priority',
  title: 'Patch first — or not',
  blurb: 'Four vulnerabilities, one maintenance window, room for two patches. Base scores are given (CVSS v4.0 style) — decide what actually goes first. CVSS alone will get it wrong.',
  sharedOptions: [
    'Patch now — critical exposure',
    'Patch now — active exploitation outweighs the score',
    'Schedule normally — context lowers the real risk',
    'Accept/document — no realistic path',
  ],
  takeaway: 'CVSS measures the VULNERABILITY, not YOUR risk. The patch queue is ordered by exposure × asset value × exploit signal (EPSS/KEV) — a 7.1 internet-facing DC with KEV listing outranks a 9.8 unreachable lab box every single week.',
  rounds: [
    {
      prompt: '9.8 — RCE in an internal imaging library, exploitable only by an authenticated admin of the build server. No public exploit. Build server is segmented, no internet.',
      tag: 'CVSS 9.8',
      answer: 2,
      why: 'The 9.8 is the ceiling, not the verdict: the attack path requires admin on a segmented box. Environmental metrics lower it here. Schedule it — do not burn the window.',
    },
    {
      prompt: '7.1 — VPN pre-auth RCE on the internet-facing gateway. CISA KEV lists it; EPSS ~0.94. Meridian\'s gateway version is in range.',
      tag: 'CVSS 7.1 · KEV · EPSS 0.94',
      answer: 1,
      why: 'This is the one you patch tonight. KEV = being exploited in the wild NOW; EPSS near 1 = exploitation is near-certain given exposure. The 7.1 base score is the LEAST interesting number on this card.',
    },
    {
      prompt: '8.6 — SQLi in a decommissioned HR portal still running on an isolated VLAN. No DNS entry; reachable only from the HR subnet by two legacy clients.',
      tag: 'CVSS 8.6',
      answer: 3,
      why: 'Document-and-accept (with a takedown date): the attack surface is two clients on a VLAN. The right fix is decommissioning the box, not patching the app. Score high, risk low — the classic CVSS blind spot.',
    },
    {
      prompt: '6.5 — Privilege escalation in the endpoint agent itself: requires local interactive access, but EVERY workstation runs the agent, and the vendor confirms active exploitation in the wild.',
      tag: 'CVSS 6.5 · vendor-confirmed exploitation',
      answer: 1,
      why: 'Second slot of the night. Low base score, but: fleet-wide install + local-access precondition (trivially met once phished) + confirmed exploitation = it is the second door every intrusion will use this quarter. Exploit signal beats the number again.',
    },
  ],
}

/* ============================================================
   Drill 7 — TLP handling (Toolkit: TLP)
   ============================================================ */

export const DRILL_TLP: DrillSpec = {
  id: 'tlp-handling',
  title: 'Move the information correctly',
  blurb: 'Five sharing decisions. The marking rides WITH the information — down-marking needs the sender\'s permission, and the strictest line sets the whole document\'s ceiling.',
  sharedOptions: [
    'TLP:RED', 'TLP:AMBER+STRICT', 'TLP:AMBER', 'TLP:GREEN', 'TLP:CLEAR',
  ],
  takeaway: 'TLP is a handling CONTRACT, not a color preference: the sender sets it, recipients may not lower it without permission, and one quoted line sets your document\'s ceiling. Most real-world TLP failures are quotes pasted out of context, not mislabeled reports.',
  rounds: [
    {
      prompt: 'ISAC share: your per-industry report with indicators useful to the whole sector — attacked ports, URI patterns, no victim-identifying detail.',
      answer: 3,
      why: 'GREEN: community-wide value, nothing that requires restriction. Sector peers may see and use it.',
    },
    {
      prompt: 'A report that quotes, with attribution, two TLP:RED lines from a partner team\'s brief on an active ransomware crew.',
      answer: 0,
      why: 'The RED quote sets the ceiling: the whole document is TLP:RED regardless of what else it contains. Down-marking requires the SENDER\'S permission — strip the quote or ship it RED.',
    },
    {
      prompt: 'Incident details your CONTRACTED incident-response firm needs to scope containment across your and your customers\' environments; disclosure beyond the org+partners would help the attacker.',
      answer: 2,
      why: 'AMBER: organization plus clients/partners on need-to-know. The IR firm is exactly the "client" AMBER covers. STRICT would block partner coordination you actually need.',
    },
    {
      prompt: 'Internal-only post-mortem naming specific exploited hosts, credentials rotated, and the telemetry gaps found — partners would benefit, but the detail exposes your defenses.',
      answer: 1,
      why: 'AMBER+STRICT: inside the organization only. The vulnerability of YOUR defenses is the reason STRICT exists — partners see a sanitized AMBER version later.',
    },
    {
      prompt: 'The vendor\'s public advisory URL for the patched VPN flaw — already on their blog with patch instructions.',
      answer: 4,
      why: 'CLEAR: unlimited, no marking needed. Already-public information travels freely — re-marking it RED is how TLP loses meaning.',
    },
  ],
}

/* ============================================================
   Drill 8 — PICERL sequencing under pressure (Toolkit: PICERL)
   ============================================================ */

export const DRILL_PICERL: DrillSpec = {
  id: 'picerl-seq',
  title: 'The next move is which step?',
  blurb: 'Six moments from night one of the CRIMSON TOLL response. Name the PICERL step the situation demands — two of them are the ones everyone skips.',
  sharedOptions: ['P — Preparation', 'I — Identification', 'C — Containment', 'E — Eradication', 'R — Recovery', 'L — Lessons Learned'],
  takeaway: 'Sequence discipline is what PICERL drills: Identification before Containment (else you contain the wrong thing), Eradication before Recovery (else you restore the implant too), and Lessons Learned is the step that feeds Preparation — skip it and the next incident runs on the same clock.',
  rounds: [
    {
      prompt: 'The beacon alert fires at 05:40Z. You have the proxy rows — you do NOT yet know which process owns the connection or how many hosts are involved.',
      answer: 1,
      why: 'Identification: enrich before acting. Containment here would be a block on a destination you haven\'t scoped — and the discipline pays off in this very case: scoping reveals the task-spawned implant, which changes what containment must cover.',
    },
    {
      prompt: 'Scope is known: one host, one task, one channel. The IR lead asks: "isolate the host and remove the task — in which order?"',
      answer: 2,
      why: 'Containment — and the ORDER inside it: isolate FIRST (stop the bleeding), then remove persistence. Removing the task while the host still egresses freely hands the attacker a window to re-stage.',
    },
    {
      prompt: 'The host is isolated, task removed, session killed, account disabled. You now sweep the estate for Run keys and tasks with the same signature.',
      answer: 3,
      why: 'Eradication: hunt persistence across the SCOPED estate, not only the triggered host. The 9-day beacon tail in this case exists because day-one "eradication" stopped at one host\'s session.',
    },
    {
      prompt: 'Two weeks later: FRT-APP-02 is re-imaged, restored from a known-good build, and placed under enhanced monitoring for 30 days.',
      answer: 4,
      why: 'Recovery — WITH verification: restored assets stay suspect until monitoring proves quiet. Re-imaging was possible precisely because volatile evidence was captured during Identification, not destroyed in a panic Containment.',
    },
    {
      prompt: 'The review produces: a beaconing analytic, a 4698-on-server baseline-diff rule, MFA number-matching rollout, and a standing hunt for task-created persistence.',
      answer: 5,
      why: 'Lessons Learned with ARTIFACTS: detections, controls, hunts. The review that ends at "users need training" changes nothing — these four outputs are why the next pass of this crew dies in minutes.',
    },
    {
      prompt: 'Next quarter\'s budget line: out-of-band comms, a retained DFIR firm, log retention to 18 months, and a tabletop of the containment-authority question.',
      answer: 0,
      why: 'Preparation — the step this case proved missing: the egress-tap gap (NOC-331) kept exfil unprovable, and nobody had containment authority pre-agreed for a 02:00Z Monday. Preparation findings are the cheapest fixes in security.',
    },
  ],
}

/* ============================================================
   Drill 9 — D3FEND countermeasure matching (Toolkit: D3FEND)
   ============================================================ */

export const DRILL_D3FEND: DrillSpec = {
  id: 'd3fend-match',
  title: 'Pick the countermeasure CLASS',
  blurb: 'Five recurring problems. For each, the D3FEND response CLASS that actually addresses it — "detect it" and "prevent it" are different answers to the same technique.',
  sharedOptions: ['Harden', 'Isolate', 'Deceive', 'Detect', 'Evict'],
  takeaway: 'D3FEND gives recommendations CONTROL vocabulary: harden (make it impossible), isolate (make it not reach), deceive (make it self-report), detect (make it visible), evict (make it gone). "Deploy a SIEM rule" is one of five answers, not the default.',
  rounds: [
    {
      prompt: 'Scheduled-task persistence keeps slipping past signature rules on servers. You want new 4698s on servers to page a human without relying on signatures.',
      answer: 3,
      why: 'Detect: baseline-diffing (new task on a server with no change record) is D3FEND File/Registry-adjacent behavioral analytics — it sees the BEHAVIOR, defeating sample rotation.',
    },
    {
      prompt: 'Finance keeps getting phished and macros keep running. You want macro execution on the finance estate to be IMPOSSIBLE, not alerted.',
      answer: 0,
      why: 'Harden: software configuration that kills the runpath (block macros from the internet, disable script hosts on end-user estates). The technique becomes unreachable — no alert needed because nothing executes.',
    },
    {
      prompt: 'Attackers enumerate shares hunting staged data. You want their scanning to ALERT ITSELF with near-zero false positives.',
      answer: 2,
      why: 'Deceive: decoy shares and honeyfiles — anything that touches them is intent made visible. A D3FEND deception control that pages you only when the adversary is already inside.',
    },
    {
      prompt: 'A stolen session keeps replaying after the password was reset — the token outlives the credential.',
      answer: 4,
      why: 'Evict: session/refresh-token REVOCATION, not password rotation. The D3FEND eviction class exists precisely because containment that leaves valid tokens alive is a pause, not a removal.',
    },
    {
      prompt: 'Lateral SMB/RDP between workstations must stop being ambient — you want attempts to become hard DENY telemetry.',
      answer: 1,
      why: 'Isolate: segmentation turns "normal east-west chatter" into policy violations — the same attempt that was invisible in the noise now fires a high-fidelity deny.',
    },
  ],
}

/* ============================================================
   Drill 10 — Admiralty rating (Toolkit: Admiralty Code)
   ============================================================ */

export const DRILL_ADMIRALTY: DrillSpec = {
  id: 'admiralty-rate',
  title: 'Rate the claim, not the vendor',
  blurb: 'Five intel items from the CRIMSON TOLL investigation. Rate each letter-number (source reliability × claim credibility) — the traps are brand-name sources carrying weak claims, and no-name sources carrying confirmed facts.',
  sharedOptions: ['A1', 'B2', 'C3', 'F1', 'D4', 'F6'],
  takeaway: 'The rating decouples the SOURCE from the CLAIM. A famous vendor (A) can carry a single unsourced claim (C/D) and an anonymous newcomer (F) can carry a fact you CONFIRMED yourself (1). Rate what you can verify about each half separately.',
  rounds: [
    {
      prompt: 'Your own proxy logs prove the beacon destination — you hold the primary evidence.',
      tag: 'internal telemetry',
      answer: 3,
      why: 'F1: your own telemetry has no "track record" to judge as a source (F cannot be judged) — but the claim is CONFIRMED (1) because you hold primary evidence. Confidence lives in the claim half.',
    },
    {
      prompt: 'A long-subscribed vendor feed (excellent history) reports the beacon domain is "associated with ransomware crews" — no samples, no sightings, one analyst\'s phrasing.',
      tag: 'vendor feed',
      answer: 1,
      why: 'B2: usually-reliable source, probably-true claim. The feed\'s brand does not upgrade a hunch to confirmed — you act on it, but your report says B2, not A1.',
    },
    {
      prompt: 'A first-post account on an ISAC forum reports the same TollSync UA seen in their sector — matches your own proxy data exactly.',
      tag: 'community',
      answer: 3,
      why: 'F1 again — NEW source (no track record, F) making a claim you independently CONFIRMED (1) against your own telemetry. The F is honest; the 1 is earned by corroboration.',
    },
    {
      prompt: 'A gray-market forum post claims "full Meridian Freight archive for sale" — the archive name and size match your staged file, but no sample is posted and the account has 2 prior fraud reports.',
      tag: 'gray-market',
      answer: 4,
      why: 'D4: not-usually-reliable source (fraud history) + doubtful claim (matches on name/size, but no sample). Not dismissible — the name match is your BEST exfil signal — and not actionable as fact. Rate it D4 and hunt for the sample.',
    },
    {
      prompt: 'A threat actor\'s own leak-site post — anonymous, unverifiable actor — claims they breached "a European logistics firm" with no company named.',
      tag: 'leak site',
      answer: 5,
      why: 'F6: source cannot be judged AND claim cannot be judged — no basis to evaluate either half. The honest rating is the one nobody writes: it is not evidence yet, it is a LEAD. Most leak-site claims die at F6 until a sample surfaces.',
    },
  ],
}

/* ============================================================
   Drill 11 — Intelligence Cycle placement (Toolkit: intel cycle)
   ============================================================ */

export const DRILL_INTEL: DrillSpec = {
  id: 'intel-cycle',
  title: 'Which phase failed?',
  blurb: 'Five failures every SOC recognizes. Name the intelligence-cycle phase that broke — the answer is usually NOT the phase where the pain appeared.',
  sharedOptions: ['Planning & Direction', 'Collection', 'Processing', 'Analysis', 'Dissemination', 'Feedback'],
  takeaway: 'The cycle fails where it is weakest, and the pain surfaces downstream: a dissemination failure looks like an analysis failure, a feedback failure looks like irrelevance. Name the broken phase and you fix the system instead of the symptom.',
  rounds: [
    {
      prompt: 'The IOC feed pushed 40,000 indicators last month; four produced alerts, none were real. The team keeps consuming it because it was expensive.',
      answer: 5,
      why: 'Feedback broke: nobody measured the feed\'s decision value (zero), so procurement, not the mission, keeps it alive. Feedback is what separates intelligence from content.',
    },
    {
      prompt: 'A two-week-old vendor report named the exact VPN flaw later used against Meridian. It sits unopened in a shared mailbox.',
      answer: 4,
      why: 'Dissemination failed: collected and analyzed, delivered to a mailbox, never ROUTED to the humans who patch. Undisseminated intelligence is decoration.',
    },
    {
      prompt: 'The egress-tap gap (NOC-331) meant the exfil question could not be answered for the report.',
      answer: 1,
      why: 'Collection failed: the source that could answer the priority question (egress flow export) had a gap exactly on the window. Collection requirements must name the QUESTIONS, then check the sources can answer them.',
    },
    {
      prompt: 'The report said "198.51.100.77 is malicious" — no rating, no scope, no confidence. Leadership blocked the IP; it was a shared CDN edge and three business apps broke.',
      answer: 3,
      why: 'Analysis failed: an unrated, unscoped claim. Admiralty discipline (B2? C3? dedicated or shared infra?) exists exactly to prevent blocking shared infrastructure on vibes.',
    },
    {
      prompt: 'The SOC produces excellent weekly intel no one reads — the CISO\'s staff meeting agenda has no intel item, ever.',
      answer: 0,
      why: 'Planning & Direction failed: no consumer, no decision attached. Intelligence without a requirement is hoarding — the cycle must START at the decision, not the feed.',
    },
  ],
}

/* ============================================================
   Drill 12 — PEAK hunt critique (Toolkit: PEAK + HMM)
   ============================================================ */

export const DRILL_PEAK: DrillSpec = {
  id: 'peak-hunt',
  title: 'Save the hunt or kill it?',
  blurb: 'Five hunt candidates from a mature team. Decide PEAK\'s verdict — the discipline of documenting NEGATIVES is what separates a hunt program from alert triage with extra steps.',
  sharedOptions: [
    'Hypothesis-driven hunt — run it',
    'Baseline hunt — run it',
    'Model-assisted — run with human validation',
    'Kill it — not a hunt, it\'s a detection',
    'Kill it — no data to answer it',
  ],
  takeaway: 'PEAK\'s Act-with-Knowledge phase demands the negative result be preserved as deliberately as the positive: "we hunted X, found nothing, here is what would need to change" is a real product. A hunt that cannot name its data need was never a hunt.',
  rounds: [
    {
      prompt: '"Implants may beacon with sub-minute periodicity outside business hours." You have 90 days of proxy logs and a periodicity analytic ready.',
      answer: 0,
      why: 'A clean hypothesis-driven hunt: testable statement, technique-mapped (T1071), data exists, analytic ready. Run it — and document the negative if it comes back clean.',
    },
    {
      prompt: '"Find suspicious processes" — no technique, no entity, no data source named. Requested because a vendor blog said hunting is important.',
      answer: 3,
      why: 'Not a hunt: no hypothesis, no scope, no success criterion. If it means anything, it means "write detections for suspicious process traits" — that is detection engineering, and PEAK would kill the request and say so.',
    },
    {
      prompt: '"What DOES normal east-west SMB look like for finance workstations?" Nobody has ever baselined it.',
      answer: 1,
      why: 'A baseline hunt — and the most valuable kind for the least-covered surface: establish normal, then hunt deviations. The baseline itself becomes the asset for every later hunt.',
    },
    {
      prompt: 'The UEBA model surfaced 300 anomalies; 297 were software deployers. The vendor suggests trusting the top 10 by score.',
      answer: 2,
      why: 'Model-assisted WITH human validation: the model proposes, the hunter validates. The 297 deployers are not noise to delete — they are the feedback that tunes the model. Automation never closes a hunt.',
    },
    {
      prompt: '"Detect USB mass-storage exfiltration" — but USB storage is disabled estate-wide and the block events are not logged centrally.',
      answer: 4,
      why: 'No data to answer it: the control exists but its telemetry does not reach a queryable store. PEAK\'s honest output is not a hunt — it is a collection requirement (log the block events), which is the hunt program feeding the intel cycle.',
    },
  ],
}

/** all drills, lookup + ordered list */
export const FRAMEWORK_DRILLS: DrillSpec[] = [
  DRILL_ATTACK, DRILL_DIAMOND, DRILL_PYRAMID, DRILL_UKC, DRILL_STRIDE, DRILL_CVSS,
  DRILL_TLP, DRILL_PICERL, DRILL_D3FEND, DRILL_ADMIRALTY, DRILL_INTEL, DRILL_PEAK,
]

export function drillById(id: string): DrillSpec | undefined {
  return FRAMEWORK_DRILLS.find((d) => d.id === id)
}
