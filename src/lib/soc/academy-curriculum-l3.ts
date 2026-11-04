// ============================================================
// CyberRange SOC — Academy curriculum · Level 3
// SOC Analyst L3 — Hunting, Forensics & Detection Engineering.
// 10 deep lessons.
// ============================================================
import type { AcademyTrack } from './academy-types'

export const L3_TRACK: AcademyTrack = {
  code: 'SOC-301',
  name: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering',
  tier: 'L3',
  examId: 'hard',
  blurb: 'The specialist tier: hypothesis-driven threat hunting, forensic artifact and memory analysis, advanced malware analysis, APT campaign tracking, detection engineering as code, purple-team validation, major-incident command, insider-threat hunting, and engineering the SOC itself.',
  lessons: [
    // ----------------------------------------------------------
    {
      id: 'l3-01', title: 'Threat hunting methodology', mins: 12,
      objectives: [
        'Formulate hunt hypotheses from CTI reporting, ATT&CK gap analysis and incident learnings, and express each as a queryable question.',
        'Design hunts that target behavior over indicators and scope each hunt to the telemetry that can actually answer it.',
        'Run the five-beat hunt loop — frame, scope, query, triage, conclude — inside an agreed timebox.',
        'Land every completed hunt on one of three durable outcomes: a new detection, a new data-source requirement, or documented absence.',
        'Document a hunt so its hypothesis, queries, evidence and false-positive lessons survive the shift that ran it.',
      ],
      sections: [
        { h: 'What hunting is — and is not', md: `Threat hunting is the **human-driven, hypothesis-based search** for adversaries that evaded detection. It is not running saved searches, and it is not "senior alert triage". The defining loop: **form a hypothesis → express it as a query over telemetry → investigate hits → evolve the hypothesis** — and every completed hunt must produce one of three durable outcomes: a new detection, a new data-source requirement, or documented confidence that the hunted behavior is absent.` },
        { h: 'Hypothesis sources: intelligence-led and situation-led', md: `Hypotheses come from: **CTI reporting** ("this actor uses scheduled tasks + OneDrive exfil — do we watch that?"), **ATT&CK gap analysis** (uncovered techniques weighted by your threat model), **red-team findings**, **incident learnings** (TTPs of past intrusions), and **data-driven anomalies** (statistical outliers without a preset story). The mature hunter works *intelligence-to-hunt*: the actor's TTPs become questions about your telemetry, not the other way round.` },
        { h: 'The hunt loop in practice', md: `1. **Frame**: "Actor X establishes persistence via new services running from user-writable paths." 2. **Scope**: which log sources answer this? (Sysmon 7045/1 + file ACLs; which coverage exists?) 3. **Query**: express the behavior, not the artifacts — attackers change file names, not physics. 4. **Triage hits**: is each candidate explainable by legit admin work (SCCM, installers)? 5. **Conclude & feed forward**: detection engineering, coverage tickets, or clean-bill documentation. Timebox each hunt; a hunt that never ends is a hunt that never teaches anything.` },
        { h: 'Hunting maturity and the data problem', md: `The HTM (hunting maturity model) ladder: HM0 nothing but alerts → HM1 situational awareness (uses industry ATIs) → HM2 structured hunts from CTI → HM3 novel hunts on your own environment data → HM4 automating hunt hypotheses into continuous analytics. The hard truth at every level: **hunts are bounded by telemetry**. Half of serious hunting is the data engineering around coverage, retention, and quality — knowing which questions your logs can and cannot answer is itself a hunt deliverable.` },
        { h: 'Documentation: the hunt is the artifact', md: `Each hunt ships with: the hypothesis and its source, the queries, the datasets and time range, the findings with evidence, the disposition (detection created / IOC sweep / clean), and **false-positive lessons** (why each benign hit occurred — that knowledge tunes the next hunt). Hunts feed the detection backlog directly; a hunt that ends with "nothing found, nothing learned" was not a hunt, it was a search.` },
      ],
      tips: [
        'Hunt behavior, not indicators: "system binary making network connections" survives recompiles; a hash never does.',
        'Timebox hunts and force an outcome: new detection, new data-source requirement, or documented absence. All three are wins.',
      ],
      worked: {
        scenario: 'CTI publishes that a financially motivated actor in your sector persists with scheduled tasks in user-writable paths and stages archives before exfiltration to personal cloud storage. You own the hunt question: does any host in the estate show service or task creation from user-writable paths that no installer explains? The hunt is timeboxed to one shift.',
        steps: [
          { action: 'Frame the hypothesis as behavior, not as artifacts', detail: 'You phrase the hypothesis as: a service or scheduled task is created with a binary path resolving under a user-writable directory, deliberately avoiding product names, hashes and file names. The actor can rename a binary in seconds; the physics of installing persistence from a writable path are much harder to change.' },
          { action: 'Scope the question against the telemetry you actually hold', detail: 'Sysmon event 1 and native event 7045 cover service creation fleet-wide, scheduled task events come from Sysmon 1 and the TaskScheduler log, and retention is 90 days. You also record the gap: file ACL evidence is not collected, so the hunt can confirm creation but cannot prove writability from telemetry alone.' },
          { action: 'Query for the behavior and rank the hits', detail: 'The query joins creation events against a lookup of installers, SCCM and known software, then filters to paths under user profiles. Eleven hits appear; nine map to installer activity documented in change tickets, one is a developer tool, and one — FRT-APP-02 with a task named HealthSync created by a standard user at 02:40 — has no explanation.' },
          { action: 'Triage the one unexplained hit on host FRT-APP-02', detail: 'The task runs a binary from the profile of user m.okafor every thirty minutes, and proxy logs show the same host beaconing on matching intervals to storage.unusual-vendor.example. The binary is unsigned with no prior verdict in your internal threat cache, and the account has no reason to schedule tasks on an application server.' },
          { action: 'Escalate the containment and feed the findings forward', detail: 'You hand FRT-APP-02 to IR for isolation and forensics rather than deleting the task yourself, then convert the hunt into artifacts: a Sigma rule for task creation from user profiles with installer exclusions, a data-source ticket for file ACL telemetry, and false-positive notes for the nine benign hits.' },
        ],
        verdict: 'A true positive: FRT-APP-02 carried scheduled-task persistence running from a user profile and beaconing to storage.unusual-vendor.example on matching thirty-minute intervals, exactly the pattern CTI described. The supporting evidence is the unexplained task creation by a standard user at 02:40, the unsigned binary path, and the correlated beaconing. What remains unknown is the binary capability and the initial access vector, which the forensic workstream must now establish.',
      },
      mistakes: [
        'Over-fitting the hunt to IOCs from the report. Sweeping hashes and domains finds the intrusion as reported; the behavior query finds the same actor even after the infrastructure rotates.',
        'Treating every hit as malicious, or dismissing the benign nine without explanation. The false-positive lessons are what make the next hunt faster and the exclusion list defensible.',
        'Hunting without a timebox or a forced disposition. An open-ended search that produces no detection, no data requirement and no documented absence is a search, not a hunt.',
        'Declaring a conclusion from a single telemetry source. Without file ACL data the hunt proved creation but not writability, and the verdict must state that limit.',
      ],
      practice: {
        guided: 'Take the HealthSync finding and write the two-sentence escalation note for IR: one sentence of observed behavior with evidence, one sentence of what you do not yet know. Then draft the exclusion logic for the Sigma rule so the nine benign installer hits stay silent without hiding a repeat of HealthSync.',
        challenge: 'A report claims a new actor uses Windows services created from Temp directories for persistence. Build the full hunt package in one page: the behavior-only hypothesis, the log sources you need and the gaps you accept, the query shape, and the three dispositions you will accept as outcomes.',
      },
      takeaway: 'This loop is the core of L3 shift work: you turn intelligence into a question, the question into a query, and the query into a disposition that survives review. Quiet weeks still pay off, because every documented absence and every false-positive lesson narrows the space the next hunt must cover. The discipline that separates hunting from searching is the forced outcome — detection, data requirement, or documented confidence.',
      killChain: ['Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-02', title: 'Advanced query craft and behavioral analytics', mins: 9,
      objectives: [
        'Design fleet-frequency rarity queries that surface rare parent-child pairs and rare destinations worth human eyes.',
        'Build per-entity first-seen and deviation analytics that treat each host and account as its own baseline.',
        'Apply the small statistical toolkit — z-scores, rate-of-change, seasonality awareness — without paging on month-end noise.',
        'Restructure a hunt query so it completes at quarter scale using index filters, summary indexes and staged iteration.',
        'Justify why rarity combined with a security-relevant verb is the highest-yield pattern in behavioral detection.',
      ],
      sections: [
        { h: 'From event search to behavior search', md: `L1/L2 queries find *events*; hunt queries find *behaviors* — patterns across many events by one entity over time. The craft moves up a level of abstraction: not "alert on powershell.exe -enc" but "**rare parent-child process pairs**, scored by fleet frequency"; not "failed logon count" but "**authentication footprint deviation** — this account touched 40 servers this week, its 90-day median is 3". Frequency analysis (rarity) and per-entity baselines are the two engines of behavioral detection.` },
        { h: 'The rarity pattern: fleet-frequency joins', md: `The most productive query family in hunting: compute how often a pairing occurs across the fleet, then look at the tail. Splunk-style: \`stats count by parent_process, process → where count < 3 and process in (system binaries)\`; KQL: \`summarize dcount(host) by ParentName, ProcessName | where dcount(host) < 3\`. Rare is not malicious — but rare **combined with a security-relevant verb** (network, credential, persistence) is where real catches live. The same pattern hunts rare destinations, rare user-agent/device pairs, rareGeoIP-per-user.` },
        { h: 'Stack counting and first-seen analytics', md: `**Stacking**: pick a field (user-agent, parent process, destination ASN, CLSID...), count values, and read the stack — outliers at the bottom are the candidates. **First-seen**: for entities with stable behavior (service accounts, servers, IoT), "the first time this ever happened" is itself a detection: first logon from country X, first process ever launched by that SQL service account, first time this cert thumbprint appears. This is the analytical core of UBA/UEBA tooling, and it is fully reproducible in plain SIEM query.` },
        { h: 'Statistics you actually need', md: `A small, honest toolkit: **z-scores** (how many standard deviations is today's volume from this entity's mean — flag |z|>3 with care), **coefficient of variation** for beacon regularity, **rate-of-change** alerts (not "many DNS queries" but "10× the hourly median"), and **seasonality awareness** (month-end batch jobs are not attacks — yet naive z-scores page you for them every month). Always compare like time-windows, and let the *entity* be its own baseline wherever possible.` },
        { h: 'Query performance at hunt scale', md: `Hunt queries scan months, not minutes. Discipline: filter by **index/sourcetype first**, use **tstats/summary indexes** for countable questions, pre-aggregate with summary/detection data where fidelity allows, and iterate narrow → wide (prove the pattern on one week, then scale to a quarter). A query that cannot finish is a hypothesis that cannot be tested — performance is part of the science.` },
      ],
      tips: [
        'Rare + security-relevant verb is the highest-yield hunt pattern: rare process pairs making network calls, rare accounts logging on to new hosts.',
        'Let each entity be its own baseline. A DB server and a laptop have different "normal" — global thresholds bury the signal.',
      ],
      worked: {
        scenario: 'You inherit a hypothesis from an incident learnings review: initial access often shows a productivity application spawning a script host, and nobody has ever measured how rare that pairing is across the estate. You have 90 days of Sysmon process telemetry covering roughly 4,000 endpoints, and one shift to prove or kill the pattern.',
        steps: [
          { action: 'Compute the fleet-wide frequency of every parent-child pair', detail: 'You aggregate Sysmon event 1 over 90 days with a distinct-host count per parent and child pair, so the number answers how many machines ever ran the pairing, not how often. Word spawning cmd appears on hundreds of hosts through a legit add-in, which is exactly why scoring counts distinct hosts rather than events.' },
          { action: 'Filter the rarity tail down to security-relevant verbs', detail: 'The raw rarity list holds thousands of rows, so you constrain to children that touch the network, write autorun locations or access credential stores. The tail collapses to a handful, and one row stands out: WINWORD.EXE spawning regsvr32.exe on exactly one host, WS-2210, in the entire estate.' },
          { action: 'Establish the per-host execution baseline for workstation WS-2210', detail: 'WS-2210 is a finance workstation whose 90-day profile shows Office, a browser and the finance suite; regsvr32 has never executed on it before, let alone parented by Word. First-seen and rarity now agree on the same row, which is the two-signal agreement this lesson demands before escalation.' },
          { action: 'Pivot the same row through the network telemetry', detail: 'Within four minutes of the regsvr32 execution the host opens TLS to 198.51.100.44, an address with no prior presence in its baseline and no corporate relationship. The security-relevant verb is now observed twice: script-host execution and a first-seen external destination.' },
          { action: 'Escalate the row and productize the hunt query', detail: 'WS-2210 goes to IR with the full evidence chain, while the query itself becomes a standing behavioral detection with the benign add-in exclusion documented as a false-positive lesson. The hunt concludes with a detection, not a screenshot.' },
        ],
        verdict: 'A true positive: the only Word-to-regsvr32 pairing in 90 days of fleet telemetry occurred on WS-2210, was a first-seen execution of regsvr32 on that host, and was followed within four minutes by a first-seen TLS connection to 198.51.100.44. Rarity, first-seen and a security-relevant verb all agree, which is what moves a row from curiosity to escalation. What remains unknown is the delivery path of the document and whether the scriplet was hosted on the same address, which IR and proxy retention must answer.',
      },
      mistakes: [
        'Scoring rarity on raw event counts instead of distinct hosts. One noisy host can produce thousands of events and bury a pairing that ran on exactly one machine in the estate.',
        'Treating rare as malicious by itself. The benign Word add-in proves the point; rarity earns attention only when it combines with a security-relevant verb and a broken per-entity baseline.',
        'Comparing unlike time windows. Month-end batch spikes defeat naive z-scores every month, so seasonality awareness is part of the query design, not an excuse after the page.',
        'Shipping a quarter-scale query that only ever ran on one week. Prove the pattern narrow, then scale it, or the first production run times out and the hypothesis dies silently.',
      ],
      practice: {
        guided: 'Re-walk the worked hunt and label which engine each step used: fleet-frequency rarity, first-seen, or per-entity baseline. Then write the one-line reason the Word add-in exclusion is safe, expressed in terms of the three-signal agreement that escalated WS-2210.',
        challenge: 'Your SIEM holds 90 days of VPN logs and you suspect a compromised service account. Design the deviation hunt: define the entity, the baseline you would compute, the deviation that would page you, and the seasonality trap you must design around before trusting any z-score.',
      },
      takeaway: 'These two engines — rarity and per-entity deviation — are how you hunt an estate too large for eyes, and they are the same patterns UEBA products sell back to you. On shift the skill is converting a vague worry into a fleet-frequency query with a security-relevant verb, then letting each entity be its own baseline. Most rows are benign, and the documented reasons they are benign are what make the next hunt an hour shorter.',
      killChain: ['Delivery', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-03', title: 'Digital forensics: disk and memory', mins: 12,
      objectives: [
        'Order an acquisition sequence by volatility and defend it when someone proposes powering the machine off first.',
        'Preserve evidence defensibly with working copies, matched acquisition and verification hashes, and a chain-of-custody record.',
        'Extract the case-deciding Windows artifacts — MFT, USN journal, prefetch, SRUM, registry hives — and read them against a timeline.',
        'Drive the Volatility 3 workflow from process enumeration through malfind and netscan to a defensible finding.',
        'Recognize timestomping and log wiping as evidence in themselves and counter each with cross-checking artifacts.',
      ],
      sections: [
        { h: 'Order of volatility and the acquisition rules', md: `Evidence evaporates top-down: **memory → network state → running processes → disk**. Acquire in that order, and always: work on **copies**, verify with **hashes** (acquisition hash + verification hash must match), log **chain of custody** (who, what, when, hash), and use **write blockers** for disk. The forensic image formats: raw/dd (bit-for-bit) and E01 (EnCase, compressed + checksummed + metadata). An image without a matching hash record is a story, not evidence.` },
        { h: 'Windows disk artifacts that decide cases', md: `The filesystem slack and system files remember everything: **$MFT** (every file that ever existed, with timestamps), the **USN journal** (file change feed), **prefetch** (.pf — execution traces of binaries), **ShimCache/AmCache** (program execution history), **SRUM** (per-app network usage — the exfiltration accountant), **event logs**, registry hives (NTUSER.DAT, SYSTEM, SOFTWARE — Run keys, USB history, MRUs, shellbags), **LNK/jump lists** (file access history), browser artifacts (history, downloads, cookies), and the **recycle bin** ($I files record deletion origin/times). Timestamp forgeries (timestomping) fall to **$MFT + $LogFile cross-referencing** — the filesystem journal remembers the lie.` },
        { h: 'Memory forensics: the truth serum', md: `RAM holds what disk never sees: injected code, decrypted payloads, passwords, keys, and the command history of fileless attacks. Workflow: acquire with a supported tool (DumpIt/WinPMEM class), then **Volatility 3** workflows:
\`\`\`
windows.pslist / psscan     # hidden/unlinked processes
windows.malfind             # injected memory regions (VAD anomalies)
windows.cmdline             # actual command lines per process
windows.netscan             # network connections (incl. closed)
windows.handles / filescan  # what was touched
windows.hashdump / lsass    # credentials (authorized use only)
\`\`\`
**malfind** hits on suspicious VAD protections (RWX) with no mapped file are the classic injection finding.` },
        { h: 'Timeline analysis: the forensic deliverable', md: `The output that matters is a **super-timeline**: every artifact normalized to one chronological stream (tools: Plaso/log2timeline). Read it around the known intrusion anchors: what changed within ±10 minutes of the dropper execution? What did the attacker *touch* — that is your scope engine, and pre-incident entries explain the entry vector. Discipline: label the source of every timeline entry; a timeline without provenance is a rumor with timestamps.` },
        { h: 'Anti-forensics and its countermeasures', md: `Attackers destroy (log deletion — recover from backups/other hosts), fabricate (timestomping — cross-check $STANDARD_INFORMATION vs $FILE_INFORMATION, journal, USN), hide (unlinked processes — psscan finds them; rootkits — memory + disk comparison), and burn (wipe/shred — file carving recovers remnants from slack space). Anti-forensics is *positive evidence of intent*: a wiped log with a surviving journal entry is a confession written by the attacker's own tooling.` },
      ],
      tips: [
        'Memory before disk, always — a power-off to "preserve" the machine destroys the very evidence that names the payload and its keys.',
        'Cross-check timestamps in two places ($SI vs $FN, USN journal, prefetch) before trusting any file time on a compromised host.',
      ],
      worked: {
        scenario: 'WS-3307, a finance workstation, draws a user complaint about suspicious popups, but the EDR console reports the endpoint healthy and no disk scanner flagged anything. Because fileless tradecraft is suspected, you are authorized to acquire memory before the machine is touched, with disk imaging to follow.',
        steps: [
          { action: 'Acquire memory first and record the acquisition hash', detail: 'You capture RAM with a live acquisition tool while the machine is still running, compute the acquisition hash immediately, and log who took the image, when, and with which tool version. Powering the machine down first would have destroyed the injected code, keys and connection state that disk can never show.' },
          { action: 'Enumerate processes and compare the two list views', detail: 'pslist shows the expected finance suite plus two svchost instances, but psscan, which walks raw memory rather than the linked process list, reveals a third svchost the first view hides. A process present in one view and absent from the other is a hidden-process finding, not a tooling quirk.' },
          { action: 'Sweep the suspicious process memory regions with malfind', detail: 'malfind flags one private-memory region in the hidden svchost with RWX protection and no backing file, and the bytes at the region start do not match any module on disk. Injected code inside a system process is the classic fileless signature the EDR console missed.' },
          { action: 'Recover command lines and network state from memory', detail: 'cmdline shows the genuine svchost command line, while strings in the injected region reference 203.0.113.190 over 443, and netscan — which reports closed connections too — shows a session from the hidden PID to that address earlier in the session. Disk artifacts alone would have shown none of it.' },
          { action: 'Image the disk and build the combined super-timeline', detail: 'The write-blocked image verifies against its acquisition hash, and the Plaso timeline around the first connection shows a Run key write, prefetch for the dropper and SRUM network counters agreeing inside one ten-minute window. Every timeline entry carries a source label, so each claim has provenance.' },
        ],
        verdict: 'A confirmed fileless intrusion: the hidden svchost with an RWX region, the closed connection from that PID to 203.0.113.190, and the disk-side artifacts inside the same ten-minute window establish injection, command-and-control and persistence on WS-3307. The evidence spans memory and disk acquisitions with hashes on both, which is what makes the finding defensible rather than a strong opinion. What remains unknown is the delivery vector, because no email or download artifact names a source yet, so the mailbox and proxy review stays open.',
      },
      mistakes: [
        'Powering the machine off to preserve it. Disk survives the reboot, but the injected code, decrypted payloads and connection state that name the intrusion do not.',
        'Trusting any single timestamp on a compromised host. Timestomping is common, so a file time must survive cross-checking against the MFT, the USN journal and prefetch before it supports a claim.',
        'Presenting memory findings without hashes or custody records. An unverified image is a story, and legal or a regulator will treat it as one.',
        'Reading malfind output as automatic proof. RWX regions appear in benign JIT-heavy applications too; this finding holds because the region has no mapped file, hides from pslist and correlates with network state.',
      ],
      practice: {
        guided: 'Rebuild the worked case as a chain-of-custody table: for each acquisition and artifact, record the tool, the hash step and the provenance label its timeline entry needs. Then write the single sentence that justifies the acquisition order to a manager who wants the machine reimaged now.',
        challenge: 'You inherit a case where the first responder powered the workstation off before you arrived. List which artifacts from this lesson are now unreachable, which disk artifacts may still decide the case, and the exact cross-check you would run first to test for timestomping on the surviving prefetch entries.',
      },
      takeaway: 'On the L3 bench this workflow decides scope: which hosts are re-imaged, which accounts are reset, and whether an incident is fileless or commodity. The order of volatility, the hashes and the provenance labels are not ceremony — they are what lets a verdict survive legal review six months later. Memory before disk is the reflex that saves cases, and the timeline is the product everyone else reads.',
      killChain: ['Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-04', title: 'Advanced malware analysis', mins: 11,
      objectives: [
        'Classify a sample quickly on the analysis ladder and choose when static, dynamic or reverse-engineering work is the right next move.',
        'Detect packed payloads through entropy and import signals, then defeat the packer by dumping the unpacked memory region.',
        'Extract the C2 protocol and configuration — domains, URI grammar, keys, mutexes — into artifacts other teams can act on.',
        'Answer the ransomware executive questions fast: exfiltration behavior, spread mechanism, recovery options and decryptor availability.',
        'Convert analysis into YARA rules, network signatures and ATT&CK-mapped detections instead of a report that ends as a PDF.',
      ],
      sections: [
        { h: 'The analysis ladder', md: `Static basics (hashes, strings, imports, packer detection) → **dynamic analysis** (sandboxed execution, behavior observation) → **advanced dynamic** (debugging, API tracing) → **reverse engineering** (disassembly/decompilation in Ghidra/IDA-class tools). L3 malware analysts live mostly in the middle: fully-automated sandboxes stop at commodity malware; anything custom requires a human driving a debugger. The goal is rarely the whole binary — it is the **capabilities, config, and C2** that feed detection and response.` },
        { h: 'Packers, obfuscation and fileless execution', md: `**Packers** compress/encrypt payloads (UPX-class are commodity; custom packers defeat signature scanning) — detect via entropy analysis (high-entropy sections + few imports = packed). **Obfuscation**: encoded strings (base64, XOR, custom), API hashing (no import names), control-flow flattening. **Fileless**: PowerShell (often **AMSI-aware**) or .NET executed in memory, injected into legit processes. First move against packed samples: **let it unpack itself** — run in the sandbox, break at the unpacking stub's tail, dump the memory region, and analyze the dumped payload (this is where \`malfind\`-style VAD analysis and process dumps earn their keep).` },
        { h: 'C2 protocol analysis', md: `The most operationally valuable RE output is the **C2 protocol**: the domains/IPs, URI patterns, encryption keys, and request grammar. Method: sandbox + network capture (Wireshark/INETSIM or FakeNet-NG to give the malware something to talk to), identify the beacon structure (HTTP fields? raw TCP framing? DNS TXT?), extract the encoding/key material (often in the config), and write **detection analytics** on the immutable parts of the protocol (JA3, URI regex, payload structure). Config extraction is the force multiplier — a full config is a takedown kit.` },
        { h: 'Ransomware analysis specifics', md: `Ransomware analysis answers executive-critical questions fast: does it **exfiltrate** before encrypting (double extortion), what encryption does it use (RSA+AES hybrids; any implementation flaws = recovery hope), how does it spread (SMB shares, RDP), what does it target (shadow copies deletion — \`vssadmin delete shadows\`, safe mode reboots, service killing lists), and are there known **decryptors** (misconfigured key reuse, seized keys). The analyst's first hour: detonate in isolation, capture the note + extension + TTPs, and check NoMoreRansom/vendor resources — while the IR team hunts initial access from the victim's telemetry.` },
        { h: 'Reporting that feeds the machine', md: `A malware report is not an essay — it is **structured intelligence**: family/variant identification, capabilities mapped to ATT&CK, IOCs (hashes, domains, IPs, mutexes, JA3, persistence), C2 protocol notes, detection ideas (what behavior is detectable in our telemetry?), and **YARA rules** (the portable artifact of the analysis: strings, opcode sequences, imports that identify this family). The best measure of a malware analyst's output quality: how much of it turned into detections.` },
      ],
      tips: [
        'Against packed samples, let the malware unpack itself: run isolated, break after the stub, dump memory, analyze the dump — static-only analysis of a packed binary sees the wrapper, not the threat.',
        'Your analysis is done when it becomes detections: YARA, network signatures, behavior analytics. Reports that end in a PDF feed no one.',
      ],
      worked: {
        scenario: 'IR hands you a dropper recovered from a phishing campaign aimed at finance staff, delivered as a shortcut file inside a disk image attachment. Commodity sandboxes score it generic and stop, and you have an isolated analysis bench with INETSIM and a full reverse-engineering toolchain.',
        steps: [
          { action: 'Triage the sample statically and assess the packing', detail: 'The wrapper carries three imports, uniformly high-entropy sections and a shortcut that launches an embedded payload — the packed-loader profile. Static strings show nothing useful because the real payload is encrypted, so the ladder says move to controlled detonation instead of more static work.' },
          { action: 'Detonate the sample under monitoring and let it unpack', detail: 'On the bench the stub allocates memory, writes a decrypted region and transfers control there — the classic self-unpack sequence. You break after the tail of the stub, dump the region with a process-memory dumper, and now hold the payload the packer existed to hide.' },
          { action: 'Extract the malware configuration and C2 protocol details', detail: 'The unpacked payload carries an embedded config: two domains under backup-relay.example with HTTPS beacons every 300 seconds, a URI pattern embedding a base64 host tag, a mutex, and an AES key in the config blob. INETSIM confirms the beacon grammar, which is the force-multiplier output this work exists to produce.' },
          { action: 'Map capabilities to ATT&CK and write the detections', detail: 'The loader maps to phishing-attachment delivery, installs scheduled-task persistence on detonation, and uses an encrypted channel for C2. You emit a YARA rule on unpacked-payload strings, a network signature on the URI grammar, and a detection idea keyed to the mutex — each anchored to a capability, not to a hash.' },
          { action: 'Publish the report as structured intelligence for the SOC', detail: 'The writeup ships variant identification, the config and IOCs with decay dates, the C2 notes, and the three detection artifacts, then lands in the IOC sweep queue the same day. Proxy logs already show one host touching backup-relay.example, so the analysis has an immediate operational payoff.' },
        ],
        verdict: 'The sample is a packed first-stage loader for a low-volume actor: it self-unpacks, installs scheduled-task persistence, and beacons over HTTPS to backup-relay.example domains on a 300-second cycle with an observable URI grammar. The supporting evidence is the config extraction, the beacon replay against INETSIM, and the mapped ATT&CK chain. What remains unknown is the second-stage capability, which never deployed on the bench, so the detonation environment and the touched host both need a second look.',
      },
      mistakes: [
        'Staying static against a packed sample. Entropy analysis tells you it is packed; only a controlled detonation and a memory dump show the payload the packer exists to hide.',
        'Reporting hashes as the deliverable. The loader recompiles weekly, so the durable artifacts are the config, the protocol grammar, the YARA rule and the behavioral detections.',
        'Detonating outside a properly isolated bench. A loader with spread behavior turns your analysis bench into the next incident, and INETSIM exists to prevent exactly that.',
        'Ending the analysis at a PDF. If the work did not produce a detection or a sweep, the capability it documented is still undetected in production.',
      ],
      practice: {
        guided: 'Take the extracted beacon grammar and draft the network detection yourself: which fields are immutable across recompiles, which field carries the host tag, and what threshold separates a 300-second beacon from human browsing. Then compare your answer to the signature described in the worked steps.',
        challenge: 'A new sample arrives with a single import, one section at 7.9 entropy and no readable strings. Write your first-hour plan: the triage calls, the detonation setup, the dump point for the unpacking stub, and the three artifacts you owe the SOC before the day ends.',
      },
      takeaway: 'On shift this skill turns one sample into estate-wide coverage: the config becomes IOC sweeps, the protocol grammar becomes a network signature, and the capability map becomes detections the queue can actually fire. Ransomware calls compress the same discipline into minutes, where the exfiltration and decryptor answers steer executive decisions. The finish line is never the writeup — it is the detection that catches the next variant without you.',
      killChain: ['Weaponization', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-05', title: 'APTs and campaign tracking', mins: 9,
      objectives: [
        'Explain what separates an APT intrusion set from commodity crime in objectives, dwell time and tradecraft.',
        'Cluster activity onto intrusion sets along the three axes — TTPs, tooling, infrastructure — and state confidence honestly.',
        'Convert a vendor APT report into hunt questions, IOC sweeps and analytic detections within hours of reading it.',
        'Hunt the signature APT behaviors: legit-tool abuse, low-volume implants, long-dwell callbacks and staged exfiltration.',
        'Brief leadership on named adversaries, their favored entry points, and what their objectives imply for detection posture.',
      ],
      sections: [
        { h: 'What makes an APT an APT', md: `**Advanced** (professional tradecraft), **Persistent** (long-term objectives, not smash-and-grab), **Threat** (organized, often state-linked or state-tolerant). The economically-important contrast: commodity crime optimizes for *volume*; APTs optimize for **access longevity** — slow, quiet, tailored. The intrusion set lifecycle: **preparation** (infrastructure, targets) → **initial access** (spearphishing, supply chain, watering holes, exposed services) → **foothold expansion** (custom implants, legit-tool abuse) → **objective** (espionage exfiltration, pre-positioning, disruption) — often over **months to years**.` },
        { h: 'Tracking: clusters, TTPs and infrastructure', md: `Analysts track **intrusion sets** (CrowdStrike bear/panda-style names, Microsoft actor taxonomy) by clustering on three axes: **TTPs** (most stable), **tooling/implements** (custom malware families, shared builders), and **infrastructure** (C2 overlaps, certs, registration patterns — fastest-moving). Confidence in attribution accumulates through multiple independent overlaps; single-axis matches are noise. Campaigns are *sets of intrusions* sharing these axes against a target set — your job as an L3 is mapping your incident into (or out of) known campaigns.` },
        { h: 'APT tradecraft signatures to hunt for', md: `- **Legit-tool abuse**: RDP/WinRM/Plink/anydesk as C2 and movement — "living off the land" to defeat artifact-based detection
- **Custom, low-volume implants**: staged loaders, protocol-aware tunnels, long-dwell scheduled callbacks (daily/weekly, not minute-beacons)
- **Supply-chain and trusted-relationship pivots** (MSP compromised → customers)
- **Credential-first operations**: harvest, then *become* the admin (no exploits needed)
- **Staged exfiltration**: collection servers internally → compressed, scheduled egress over trusted protocols (HTTPS to cloud storage)` },
        { h: 'Consuming and operationalizing campaign reporting', md: `Vendor APT reports are intel inputs, not gospel. Operationalize each report in hours: extract **TTPs → hunt questions** (do we have the telemetry to see this?), **IOCs → sweep + monitor** (with decay dates), **infrastructure patterns → analytic detections** (cert patterns, JA3, registration heuristics — infrastructure changes, patterns persist), and **sector targeting → risk briefings** for leadership ("they hit our vertical last quarter; here is our posture"). The report you read last month is the hunt you run this week.` },
        { h: 'The strategic picture you owe your organization', md: `L3 analysts translate APT reality into posture: which intrusion sets *target our sector/geography* (the threat model), what their favorite entry points are (where to harden/monitor), what their objectives imply (IP theft? pre-positioning? disruption — each demands different detection emphasis), and what the *dwell-time* numbers say about our logging maturity. This is the briefing that turns "we bought a tool" into "we defend against named adversaries".` },
      ],
      tips: [
        'Track TTPs over infrastructure: infrastructure rotates in days, TTPs persist for years. Infrastructure tells you who they were; TTPs tell you who they are.',
        'Every APT report your team reads should exit as three artifacts: hunt questions, IOC sweeps, and analytic detections. Anything less is reading, not intelligence.',
      ],
      worked: {
        scenario: 'Your SOC is working an incident on FRT-APP-02: a standard user scheduled a task at 02:40, and its binary beacons to storage.unusual-vendor.example every 30 minutes. A vendor report from last quarter described an intrusion set targeting your sector with scheduled-task persistence and cloud-storage exfiltration, and you are asked whether this incident belongs to that campaign.',
        steps: [
          { action: 'Extract the reported TTP chain into a checklist', detail: 'From the report you list the claimed behaviors: spearphishing delivery, scheduled-task persistence from user-writable paths, thirty-minute HTTPS beaconing, living-off-the-land tooling for lateral movement, and staged archives pushed to personal cloud endpoints. Each line becomes a yes, no or unknown against your incident evidence.' },
          { action: 'Score the TTP axis against the local evidence', detail: 'Your incident shows task creation from a user profile at 02:40 and matching 30-minute beacon intervals — two independent TTP overlaps. The lateral movement leg is unobserved either way, so the checklist carries honest unknowns rather than silent gaps.' },
          { action: 'Test the infrastructure axis and expect the divergence', detail: 'The reported C2 domains all sit under report-actor-news.example while yours is under unusual-vendor.example, with no certificate or registration overlap you can find. Infrastructure rotating is the expected pattern for a set tracked for years, so the mismatch lowers confidence on that axis without breaking the TTP match.' },
          { action: 'Check the tooling axis for the custom implant profile', detail: 'The binary is unsigned, small and custom-built rather than a commodity loader, and the report describes the same low-volume, long-dwell implant with daily-class callbacks. A partial third overlap on tooling moves the assessment from possible to probable.' },
          { action: 'State the assessment with explicit confidence and gaps', detail: 'You write: probable association with the tracked intrusion set, moderate confidence, based on two strong TTP overlaps and one partial tooling overlap, with infrastructure divergent as expected. The verdict drives action: a sector risk briefing, a sweep for the reported domains with decay dates, and hunts for the unobserved lateral movement leg.' },
        ],
        verdict: 'Probable campaign association at moderate confidence: the 02:40 scheduled-task persistence and 30-minute beaconing match reported TTPs, the custom low-volume implant matches reported tooling, and the infrastructure divergence is the expected pattern for a set that rotates its C2. The assessment rests on the two-axis overlap of TTPs and tooling, not on any single indicator match. What remains unknown is whether the lateral movement and staged-exfiltration legs occurred here, so hunting those behaviors is the next workstream.',
      },
      mistakes: [
        'Attributing on infrastructure alone. Domains, IPs and certificates rotate in days, and a single-axis match on the fastest-moving axis is noise dressed as intelligence.',
        'Treating a vendor report as gospel. Reports are inputs that must exit as hunt questions, sweeps and detections against your own telemetry, not conclusions imported wholesale.',
        'Letting the APT label inflate the response. Until clustering shows multiple independent overlaps, your case is an incident, and confidence language exists to keep the brief honest.',
        'Hunting APT tradecraft with commodity-speed assumptions. Long-dwell callbacks at daily or weekly intervals evade minute-beacon detections, so query windows must match the actor tempo.',
      ],
      practice: {
        guided: 'Build the three-axis checklist for the worked case yourself: mark each reported behavior as yes, no or unknown against the incident evidence, then write the one-line confidence statement the incident commander needs. Note which unknowns, if resolved, would move the assessment up or down a level.',
        challenge: 'Next quarter a report claims the same set now uses WinRM for movement and DNS-over-HTTPS for callbacks. Write the two hunt questions those TTPs generate for your estate, name the telemetry each question requires, and state what you would document if both hunts come back clean.',
      },
      takeaway: 'This is the work that turns a one-host incident into a campaign picture leadership can act on: clustering on TTPs, tooling and infrastructure, with confidence stated in words a layperson can audit. On shift it means every APT report you read exits as artifacts against your estate within hours, and every incident of yours gets tested against known sets. The discipline is honesty about the axes — two strong overlaps say probable, one says nothing.',
      killChain: ['Delivery', 'Command and Control', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-06', title: 'Detection engineering', mins: 11,
      objectives: [
        'Run the full detection lifecycle — requirement, development, validation, deployment, monitoring, tuning — treating each rule as a product.',
        'Author version-controlled Sigma detections with tests and metadata so every change is auditable and reversible.',
        'Tune false positives with data: entity scope, context filters, justified thresholds, corroboration and expiring suppressions.',
        'Maintain an ATT&CK coverage map weighted by your threat model and drive the engineering backlog from its gaps.',
        'Validate detections with atomic tests and purple exercises, and re-validate after every parser and pipeline change.',
      ],
      sections: [
        { h: 'The discipline: detections as products', md: `Detection engineering treats every detection as a **product with a lifecycle**: requirement (from threat model/incident/intel) → development → validation (does it catch the thing?) → deployment → **monitoring (noise, precision, recall)** → tuning/deprecation. The mindset shift from "writing rules": a detection is a *claim* — "this pattern indicates X" — and the engineer owns the claim's accuracy forever, not just its initial deploy.` },
        { h: 'Detection as code', md: `Mature shops version detections in **git**: rules in **Sigma** (vendor-neutral YAML, converted to SPL/KQL/etc. via pipelines), **YARA** for files, pipelines in CI that run **unit tests against capture/sample datasets** — the detection's own regression suite. Deployment = pull request, reviewed like code. Rollback = git revert. The payoff: every incident's "missed detection" becomes a test case; every tuning change is auditable; onboarding a new SIEM means recompiling, not rewriting.` },
        { h: 'Precision engineering: killing FPs without losing TPs', md: `Tuning is statistics with consequences. Levers in order: **tighten entity scope** (only DCs, only service accounts), **add context filters** (exclude the vulnerability scanner block, exclude signed binaries), **raise thresholds with justification** (plot the FP/TP distribution first — data, not vibes), **require corroboration** (two weak signals = one alert), and **suppression with expiry** (suppress specific host+rule pairs, re-review quarterly). Never delete a noisy rule silently — convert its reason codes into exclusions you can audit, or deprecate it with a document trail.` },
        { h: 'Coverage management', md: `Map detections to **ATT&CK techniques** → coverage heatmap → gaps weighted by **your** threat model (sector intel, incident history, red-team findings). Data sources get their own coverage matrix: a technique covered only by a log source you lack is a *paper* coverage. The engineering cadence: quarterly coverage review driving a backlog; every hunt/incident feeding "detected / missed / new-technique" verdicts into it. Coverage is a portfolio to manage, not a checkbox.` },
        { h: 'Validation: detections that fire when it matters', md: `Unvalidated detections are beliefs. Validate with **atomic tests** (Atomic Red Team-class: run the technique on a test host, confirm the alert) and **purple-team exercises** (red runs a chain, blue measures detection latency and gaps). Track *detection latency* per technique — an alert that fires 3 days after the technique ran is a postcard, not a detection. Validate after every SIEM parser change too: the #1 silent killer of detections is upstream **log-format drift** nobody noticed.` },
        { h: 'Metrics that steer the program', md: `Per detection and portfolio-wide: **precision** (TP share of firings), **volume trend**, **time-to-triage**, analyst **disposition feedback** (reason codes!), **coverage vs threat model**, and **validation freshness**. The north-star pair: *mean time to detect* falling while *alert volume per analyst* stays flat. If a metric cannot change a decision, stop reporting it.` },
      ],
      tips: [
        'Tune with data, not vibes: plot the FP/TP distribution before moving any threshold, and record the justification in the rule metadata.',
        'Validate after every parser/pipeline change — log-format drift silently kills more detections than attackers do.',
      ],
      worked: {
        scenario: 'A hunt hands you a validated requirement: service installs from user-writable paths carry real intrusions, but a naive rule fires on every software installer and SCCM push in the fleet. You are the detection engineer turning that requirement into a production rule with its own regression suite.',
        steps: [
          { action: 'Write the rule and its metadata as code', detail: 'You express the detection in Sigma with ATT&CK mapping, owner, severity and the requirement story in metadata, then commit it with three unit-test datasets: the true positive from the hunt, an installer false positive, and an SCCM push false positive. The rule is now a claim with its evidence attached.' },
          { action: 'Run the suite and watch it fail honestly', detail: 'The naive version passes the true-positive test and fails both false-positive tests, which is exactly what the suite is for. CI quantifies the problem before any tuning happens, so the next decision is made on distribution data rather than vibes.' },
          { action: 'Tune with data and record every exclusion reason', detail: 'Two weeks of firing data shows the false-positive mass is signed installers under software directories plus the SCCM client account. You add a signer-or-path context filter, keep user-profile paths in scope, and document each exclusion in the rule metadata with its reason code and review date.' },
          { action: 'Validate the rule against an atomic test before deploy', detail: 'An Atomic Red Team-class test installs a service from a user-writable path on a test host, and the tuned rule fires in the dev tenant with correct field mappings. Validation freshness is recorded on the rule, because an unvalidated detection is a belief.' },
          { action: 'Deploy in stages and monitor the firing baseline', detail: 'The staged deploy lands with post-deploy monitoring: an expected firing rate near zero per day, and any spike pages the rule owner rather than the queue. A later SIEM parser change breaks the field mapping, the monitoring catches it within a day, and a git revert restores the detection.' },
        ],
        verdict: 'The rule ships as a maintained product: a Sigma detection with ATT&CK mapping, three unit tests, data-justified exclusions, a recorded atomic validation, and post-deploy monitoring that caught a real parser drift. The evidence is the CI history and the validation record, which is what makes future tuning auditable. What remains unknown is precision at fleet scale over a full quarter, so the first quarterly coverage review owns that measurement.',
      },
      mistakes: [
        'Tuning by raising thresholds until the noise stops. Without plotting the false-positive and true-positive distributions first, the threshold that silences the noise also buries the low-and-slow true positives.',
        'Deleting a noisy rule without a trail. Convert its reason codes into auditable exclusions or deprecate it with a document, or the coverage map now lies about a technique you no longer see.',
        'Treating a coverage checkbox as coverage. A technique covered only by a log source you do not collect is paper coverage, and the heatmap must say so.',
        'Skipping re-validation after parser and pipeline changes. Log-format drift kills more detections than attacker adaptation does, and it does so silently with no error message.',
      ],
      practice: {
        guided: 'Take the tuned rule from the worked case and write its regression suite spec: the three datasets, the expected verdict for each, and the metadata every exclusion requires. Then place the parser-drift incident in the lifecycle stage it belongs to and name the role that owned catching it.',
        challenge: 'Your best rule starts firing 40 times a day after an agent upgrade. Walk the precision-engineering ladder in order — entity scope, context filters, thresholds, corroboration, suppression — and write, for each lever, what data you would look at before touching anything.',
      },
      takeaway: 'Detection engineering is how the SOC turns hunts, incidents and intel into durable, tested, version-controlled products instead of rules nobody owns. On shift you will spend real hours here: tuning with data, keeping the coverage map honest against the threat model, and re-validating after every upstream change. The craft that separates engineers from rule writers is treating every firing as feedback the rule must learn from.',
    },
    // ----------------------------------------------------------
    {
      id: 'l3-07', title: 'Adversary emulation and purple teaming', mins: 8,
      objectives: [
        'Design an emulation plan from a threat profile with pre-registered success criteria for detection, blocking and logging.',
        'Run a purple exercise rhythm that produces a technique-by-technique scorecard with detection latencies, not anecdotes.',
        'Distinguish red teaming, penetration testing and purple teaming, and pick the right instrument for the question asked.',
        'Convert every missed and partial scorecard row into owned backlog items: new detections, logging gaps or accepted risks.',
        'Scope emulation safely with rules of engagement, blast-radius limits and a kill switch so the exercise is never more dangerous than the adversary.',
      ],
      sections: [
        { h: 'Red, blue, purple — the point of each', md: `**Red team**: offensive exercise with stealth objectives — measures *detection and response as a system*. **Penetration test**: find and exploit vulns — measures *attack surface*. **Purple team**: red executes known techniques *transparently*, blue watches live — the fastest feedback loop for **detection validation**. Purple is not a compromise between the two; it is a different instrument: a **testing harness for the SOC** itself.` },
        { h: 'Designing an emulation plan', md: `An adversary emulation plan operationalizes a threat: pick the intrusion set (threat model), extract their TTP chain from reporting (ATT&CK as the vocabulary), stage it as **atomic tests** (Atomic Red Team library, custom scripts, C2 frameworks in safemode), and define **success criteria up front**: which techniques must be *detected*, which *blocked*, which *merely logged* — and the expected latency. Without pre-registered criteria, every exercise becomes a debate about what "should have" fired.` },
        { h: 'Running a purple exercise', md: `Rhythm: red executes technique → live sync (chat bridge) announces "executing T1003.001 on host X now" → blue captures: did anything fire? how fast? what did the analyst see? → iterate variants (rename binary, different parent, other account) → end-of-day debrief. The deliverable is a **technique-by-technique scorecard**: detected/partial/missed with detection latency and the telemetry that did (or would) carry the signal. Partial detections — one sensor saw it, no alert — are the most valuable rows.` },
        { h: 'From exercise to backlog', md: `Every "missed" row must land somewhere: a new detection ticket (with the exact test as its unit test), a **logging gap** ticket (no telemetry could ever see it), or a risk acceptance (documented, owner, expiry). Re-run the missed chain after remediation — the loop closes only when the exercise's red script becomes part of the CI **regression suite** for detections. An annual purple exercise whose findings are not re-tested is theater with screenshots.` },
        { h: 'Safety and scoping', md: `Emulation on production needs guardrails: explicit **scope and ROE** (targets, excluded systems — DCs/OT often out, or test ring only), blast-radius limits (no real exfil, no destructive impact, credential canaries clearly labeled), an agreed **kill switch**, and time windows with change-freeze coordination. The exercise must be more certain than the attacker, never more dangerous.` },
      ],
      tips: [
        'Pre-register success criteria before any purple exercise — "which techniques must be detected, blocked, or logged, with what latency" — or the debrief becomes an argument.',
        'The purple exercise ends when its red script runs in CI as a regression test for the detections it motivated. Anything less is a screenshot, not a control.',
      ],
      worked: {
        scenario: 'Detection engineering claims coverage for credential dumping, scheduled-task persistence and encrypted-channel C2, and leadership wants proof before budget season. You run a one-day purple exercise on a lab ring modeled on the finance estate, with red executing an LSASS access technique, a scheduled-task persistence technique and an encrypted C2 callback while blue observes live on the bridge.',
        steps: [
          { action: 'Pre-register the success criteria with the blue team', detail: 'Before execution, blue signs the scorecard: LSASS access must alert within 15 minutes, scheduled-task creation must alert or log with detection evidence, and the C2 leg must be visible in at least one telemetry source. Without this, the debrief becomes a debate about what should have fired.' },
          { action: 'Execute the credential access technique first on the lab host', detail: 'Red runs an LSASS access on the lab host and announces it on the live bridge. EDR telemetry captures the access event within seconds, but no alert fires and no analyst sees anything — the row lands as missed, with the exact event ID that should have carried the signal attached.' },
          { action: 'Execute the persistence technique and watch a partial appear', detail: 'The scheduled task installs cleanly; endpoint telemetry records it and the SIEM ingests it, but the correlation rule expects a different event code, so nothing alerts. This partial row — telemetry present, detection absent — is the most valuable kind, because the fix is a rule change, not a log source.' },
          { action: 'Run name variants to map the detection boundary', detail: 'Red renames the binary, changes the parent process and repeats the chain. The renamed variant evades the same rows, which shows the rules lean on names rather than behavior — a systemic finding no single execution would have revealed.' },
          { action: 'Convert every scorecard row into owned backlog items', detail: 'The LSASS miss becomes a detection ticket with the red script as its unit test, the task-creation partial becomes a correlation fix plus a logging ticket for the alternate event code, and the whole chain enters CI as a regression suite. The re-run three weeks later shows every row detected.' },
        ],
        verdict: 'The exercise proves the coverage claim was one-third true: credential access was captured but undetected, persistence was a partial with a known fix, and the C2 leg was visible in network telemetry with no endpoint correlation. The scorecard with latencies, plus the variant boundary map, is the deliverable leadership asked for. What remains unknown is production fidelity — the lab ring approximates but does not equal the finance estate — so a production-ring re-run with the same scripts is scheduled.',
      },
      mistakes: [
        'Running the exercise without pre-registered criteria. Every debrief becomes a debate about what should have fired, and the loudest opinion wins instead of the scorecard.',
        'Chasing stealth instead of transparency. Purple exists to test detection, so red executing quietly without the live bridge wastes the instrument and teaches nothing.',
        'Celebrating telemetry as detection. An event captured by a sensor with no alert and no analyst eyes is a missed row in disguise, and partial rows deserve the loudest follow-up.',
        'Letting findings live as screenshots. An exercise whose red script never becomes a CI regression test is theater with good slides, and the same gaps reappear next year.',
      ],
      practice: {
        guided: 'Draft the pre-registered scorecard for the worked exercise yourself: the three techniques, the expected detection or logging outcome for each, and the latency that counts. Then mark which row you would fix first, and argue why the partial beats the miss for speed of remediation.',
        challenge: 'You have one purple day and a suspicion that your rules depend on binary names. Plan a variant-driven exercise: which techniques you would execute, which variants cross the name-dependence boundary, and the one scorecard finding that would most embarrass the coverage map.',
      },
      takeaway: 'Purple teaming is how an L3 proves the detection program instead of asserting it: pre-registered criteria, live observation, a scorecard with latencies, and every miss converted into owned backlog with a re-run date. On shift it is also your fastest tuning instrument, because variants expose name-based rules in minutes. The exercise earns its cost only when the red script survives in CI as a regression test.',
      killChain: ['Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-08', title: 'Major incident command', mins: 10,
      objectives: [
        'Take the incident commander role and run the response through delegated workstreams instead of grabbing a keyboard.',
        'Stand up a war room with single-owner workstreams, a dedicated scribe and a battle rhythm that scales past the first hour.',
        'Make and log pressure decisions with options, owners, deadlines and reversibility stated in the decision record.',
        'Run incident communications on a promised cadence with legal-owned external statements and a single source of truth.',
        'Stand down on explicit exit criteria and convert the incident into an owned, dated post-incident action list.',
      ],
      sections: [
        { h: 'The incident commander role', md: `A **major incident** (sev-1 class: ransomware estate-wide, confirmed data theft, core service outage by attack) needs one person **running the response, not doing it**: the IC owns decisions, prioritization, and communication; investigation, containment, and comms are delegated workstreams. The IC's product is *coherence*: a single timeline, clear workstream owners, decision log, and a defensible sequence of calls. The best ICs ask questions and remove blockers; the worst ones grab keyboards.` },
        { h: 'Structure: the war room that scales', md: `Workstreams with single owners: **investigation/forensics** (what happened, scope), **containment/operations** (stop the bleeding), **recovery** (restore service), **communications** (execs, staff, customers, regulator clock), **legal/compliance** (privilege, breach-notification timers), **scribe** (the timeline — a dedicated role, not a side duty). Daily/standing battle rhythm: workstream check-ins, IC decision sync, exec update — posted in one channel, decisions logged with time and rationale. DMs are where incidents go to die; everything in the room.` },
        { h: 'Decision-making under pressure', md: `The IC's hardest calls trade costs: isolate the business-critical server now (outage) vs in 20 minutes (spread risk); pay attention to the extortion clock vs legal's caution; rebuild vs clean. Method: **state the decision, options, owner, deadline, and reversibility** in the log; prefer **reversible** fast decisions; for irreversible ones (payment, public statements, wiping evidence) require legal/exec sign-off. The decision log is the incident's memory — under adrenaline, unlogged decisions get re-litigated at 3 AM.` },
        { h: 'Communications at incident speed', md: `Cadence promises kept: execs every N hours (even "no change"), staff clear instructions ("do NOT reboot, IT is containing"), customers/legal per obligation clocks (GDPR-class 72h awareness from *awareness*, not detection — legal defines when that starts). All public/external statements are drafted with legal and comms; the IC never freelances. The **single source of truth** board (status, timeline, next update) kills the rumor economy that otherwise consumes responders' time.` },
        { h: 'Standing down and the post-incident review', md: `De-escalate explicitly: define exit criteria (containment verified, recurrence watch active, services restored), *then* stand down the war room — ending too early causes re-opening; too late burns the team. The **blameless** PIR within days: full timeline, per-workstream performance, detection/response gaps, and an owned, dated action list (detections, hardening, process, training). Track actions at 30/90 days. The measure of an IC: six months later, the incident produced a stronger SOC.` },
      ],
      tips: [
        'The IC runs the response and never touches a keyboard — coherence is the product; hands-on is a workstream, delegated.',
        'Log every decision with time, options, owner and rationale. At 3 AM under adrenaline, an unlogged decision is a decision that will be re-fought.',
      ],
      worked: {
        scenario: 'At 03:10 the queue lights up: multiple hosts executing vssadmin delete shadows, SMB traffic spiking east-west, and the on-call L2 confirms encryption extensions appearing on two file servers. You are the duty incident commander, and the first 60 minutes decide whether the response is coherent or chaotic.',
        steps: [
          { action: 'Declare the major incident and assign the workstreams', detail: 'You declare sev-1 in the incident channel, appoint named owners for investigation, containment, recovery, communications and scribe, and post the battle rhythm: workstream check-ins every 30 minutes, executive update at 06:00. The channel becomes the single source of truth, and side conversations are redirected into it.' },
          { action: 'Approve the containment decision with its reversibility stated', detail: 'Containment proposes isolating the two file servers and the VPN gateway now. You log the decision — options, outage cost, spread risk of waiting, owner, 20-minute deadline — and approve because isolation is reversible. The logged rationale means nobody re-fights the call at 06:00.' },
          { action: 'Protect the evidence and start the legal clocks', detail: 'You direct that volatile evidence from the first encrypted host is acquired before any reimage, and legal confirms the 72-hour notification clock starts from awareness now. Both facts enter the log with timestamps, because the communications and recovery workstreams depend on them.' },
          { action: 'Run the cadence and kill the rumor economy', detail: 'The 04:00 and 04:30 check-ins hold even though two report no change, and the scribe keeps the timeline with provenance on every entry. Staff instructions go out through communications — do not reboot, do not engage extortion messages, report anomalies to the channel — and rumor traffic measurably drops by 05:00.' },
          { action: 'Stand down on criteria and own the PIR', detail: 'Containment is verified, a recurrence watch is active across the remaining estate, and services are restoring, so you stand the war room down explicitly at 14:00 rather than letting it dissolve. The blameless post-incident review is booked for day three with an owned action list, tracked at 30 and 90 days.' },
        ],
        verdict: 'The response held coherence under pressure: one timeline, five named workstreams, reversible containment approved in minutes, and the legal clock started correctly from awareness. The evidence is the decision log and the scribe timeline, which later let the review argue about facts instead of memories. What remains unknown at standdown is the initial access vector and whether data left the estate, so the investigation workstream and the breach assessment stay open past the war room.',
      },
      mistakes: [
        'Grabbing a keyboard because triage feels faster that way. The moment the commander becomes a workstream, decisions stall, communications slip and the room loses its single source of truth.',
        'Making irreversible calls — payment, public statements, evidence destruction — without legal or executive sign-off. The decision log exists precisely to catch these before they happen.',
        'Standing down too early, then re-opening. Without explicit exit criteria the war room dissolves informally, recurrence goes unwatched, and the second wave hits an unmanned wall.',
        'Running a blameful review. The goal is a stronger SOC in six months; a review that names culprits gets gamed, and the detection gaps that mattered go unreported.',
      ],
      practice: {
        guided: 'Take the worked incident and draft the first decision-log entry yourself: the statement, the options considered, the owner, the deadline and the reversibility call. Then write the three exit criteria you would demand before standing down, and check them against the ones the commander used.',
        challenge: 'A major incident starts during your shift and the commander slot is yours by default. Write your first 30 minutes as a checklist: the declaration, the workstream assignments, the first two decisions you expect to face with their costs, and the single-channel rule you will enforce first.',
      },
      takeaway: 'When the sev-1 lands, this is the job: coherence, not heroics. You will run the room through workstreams, log every decision with its reversibility, keep the promised cadence even when the update is no change, and stand down on criteria rather than mood. Six months later the incident is judged by one measure — whether the SOC it left behind is stronger than the one it hit.',
      killChain: ['Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-09', title: 'Insider threat and data exfiltration hunting', mins: 10,
      objectives: [
        'Distinguish malicious, negligent and compromised insider categories and adjust the investigation posture for each.',
        'Build per-role egress baselines and hunt deviations that pair with intent markers such as archive staging and first-seen personal cloud use.',
        'Map the exfiltration channel menu — cloud sync, webmail, USB, print, code push, bulk API pulls — to the telemetry that observes each.',
        'Run an insider case inside HR and legal guardrails, with narrow scope, documented approvals and chain of custody.',
        'Separate the investigation facts from the disposition decision, which never belongs to the analyst.',
      ],
      sections: [
        { h: 'The insider problem space', md: `Insiders need no initial access — they **already have it**. Categories: **malicious** (IP theft, sabotage, fraud, sale of access), **negligent** (misdirected email, shadow-IT uploads, lost devices — the majority of incidents), **compromised** (external actor operating a legitimate account — the SOC-relevant hybrid). The investigation stakes differ from external cases: **HR and legal are involved from the first suspicion**, privacy rules bind monitoring, and false accusations carry real human cost. Partner before you pivot.` },
        { h: 'Exfiltration channels and their telemetry', md: `Egress paths an insider (or attacker with insider access) uses: **cloud storage** (personal OneDrive/Drive/Dropbox sync agents), **personal webmail** (attachments out), **removable media** (USB — endpoint device logs), **print/screen capture** (print spooler, screencap tooling), **source-code push** to personal repos (git remote telemetry), and **bulk API/scripted pulls** from SaaS (Salesforce/CRM exports). The telemetry tells volumes: bytes-by-destination-class, first-seen personal-service use, data-volume vs peer baseline, and time-of-day concentration (last two weeks of employment are the classic spike).` },
        { h: 'The hunt: baselines and indicators', md: `Methodology: build per-role **behavior baselines** (normal data access, normal egress), then hunt **deviation with intent markers**: access to repositories the user never touched before (HR files for an engineer), bulk search/download patterns ( SharePoint "download all" events), archive staging (\`zip/7z/rar\` creation of large archives in user profiles), printer spikes, USB insertion + mass file reads, personal-cloud first-seen. **UEBA** automates the baseline/Deviation part; the intent determination remains human — and must be, given the consequences.` },
        { h: 'Data-loss guardrails you hunt behind', md: `The DLP stack: **endpoint DLP** (device control, clipboard/print monitoring), **network DLP** (egress content inspection), **CASB** (SaaS API visibility and policies), **labeling/classification** (knowing what "sensitive" is), and egress allow-lists. The hunter's reality: coverage is partial, encryption blinds content inspection (volume + destination remain visible), and the highest-value hunts pair DLP events with identity context (access reviews, HR triggers like resignation — with legal approval) and UEBA deviations.` },
        { h: 'Running an insider case correctly', md: `Process discipline protects everyone: engage **HR/legal before deep monitoring** (employment law, privacy statutes, evidence standards), define the **investigative scope** narrowly and document approvals, preserve evidence with full chain of custody, and separate *investigation* (facts) from *disposition* (HR/management decision — never the analyst's call). Sabotage-adjacent cases add urgency (destructive insiders act at exit) — pre-built playbooks with pre-approved legal templates are the difference between 2-hour and 2-week response.` },
      ],
      tips: [
        'Engage HR/legal before deep-diving insider telemetry — privacy law and employment process bind the investigation from the first query, and false accusations carry real human cost.',
        'Archive-creation in user profiles plus first-seen personal cloud storage is the classic pre-departure exfil pair — hunt them together, not separately.',
      ],
      worked: {
        scenario: 'HR notifies you, with legal approval in place, that a database engineer, j.alvarez, has resigned with a 14-day notice period and access to sensitive repository data. You are asked to hunt pre-departure exfiltration indicators in the two weeks either side of the notice, narrowly scoped to that one user.',
        steps: [
          { action: 'Build the baseline for the user and the peer role', detail: 'The 90-day baseline shows j.alvarez pulling modest query results, no personal cloud use, no USB history and a stable set of repositories. The peer-role baseline matches, so any deviation in the notice window stands out against two independent normals rather than one.' },
          { action: 'Hunt for archive staging in the user profile', detail: 'Endpoint telemetry shows three 7z archives created under the user profile across six days, the largest 1.8 GB, none matching any work pattern in the baseline. Archive creation alone is not proof, but inside a resignation window it is the classic first intent marker.' },
          { action: 'Check first-seen personal service use and its volume', detail: 'Proxy logs show a first-ever session to sync.personal-drive.example from the workstation in the same week, uploading 2.1 GB across two evenings after hours. First-seen, after-hours and volume are three signals agreeing, and the peer baseline shows no comparable pattern.' },
          { action: 'Correlate the USB device and repository access deviations', detail: 'Device control logs record one USB mass-storage insertion followed by mass file reads from a source-code directory, and repository audit shows bulk clones of two repos the user never touched in 90 days. Collection and staging now have four independent telemetry confirmations.' },
          { action: 'Package the facts and hand disposition to HR', detail: 'You compile the case with timestamps, hashes of the archive metadata and full chain of custody, state only what the telemetry supports, and decline to recommend any sanction. Disposition is the HR and legal decision; the investigation ends in facts, and the report is written that way.' },
        ],
        verdict: 'The telemetry supports a consistent pre-departure exfiltration pattern: archive staging, first-seen personal cloud uploads of 2.1 GB after hours, one USB collection event, and bulk clones of never-before-touched repositories, all inside the resignation window and against a clean 90-day baseline. The strength of the case is four independent sources agreeing on the same narrow window for the same user. What remains unknown is the archive contents, which would require approval beyond the current scope, so the case is handed to HR and legal with that limitation stated.',
      },
      mistakes: [
        'Deep-diving insider telemetry before HR and legal engagement. Privacy statutes and employment process bind the investigation from the first query, and a well-founded case can still be thrown out for how it was found.',
        'Reading deviation as malice. Negligent insiders and compromised accounts produce the same volume spikes, so intent markers and context must pair with every anomaly before any conclusion.',
        'Hunting with a global threshold instead of a role baseline. A data engineer and an accountant have different normals, and a fleet-wide cutoff buries exactly the quiet, slow exfiltration that matters.',
        'Crossing from investigation into disposition. Recommending a sanction is not the analyst call, and a report that blurs that line damages both the person and the program.',
      ],
      practice: {
        guided: 'Take the j.alvarez case and write the two-sentence interim note to HR: what the telemetry shows with timestamps, and what it cannot yet establish. Then list the four intent markers the case pairs with its deviations, and name which one alone would have been too weak to report.',
        challenge: 'A user with no resignation trigger shows first-seen personal cloud use but no archive staging and no USB events. Write the one-page scope memo for legal: what you want to check, why the narrow scope is proportionate, and what would escalate the case to a full insider investigation.',
      },
      takeaway: 'Insider hunts are a standing capability you will run quietly, usually triggered by HR events rather than alerts, and the craft is deviation paired with intent markers against a per-role baseline. The discipline that protects the program is process: legal first, narrow scope, custody on everything, and facts that stop where disposition begins. Get that right and the case survives review; get it wrong and a good detection dies in procedure.',
      killChain: ['Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l3-10', title: 'SOC architecture, SOAR and automation', mins: 9,
      objectives: [
        'Engineer the telemetry data plane — collection, parsing, enrichment, storage tiers, retention — as costed decisions rather than default intake.',
        'Design SOAR playbooks that automate enrichment aggressively and gate consequential actions behind approval and rate limits.',
        'Rank automation candidates by volume, repetitiveness and determinism, starting with the median minute of the L1 queue.',
        'Instrument the platform with its own health metrics: parse-failure rates, detection latency, query performance and analyst hours returned.',
        'Run detection-as-code infrastructure from git through CI to staged deploy with post-deploy monitoring and rollback.',
      ],
      sections: [
        { h: 'The data plane: engineering telemetry at scale', md: `Everything a SOC does sits on a **data platform**: collection (agents, syslog, APIs), transport (Kafka-class buses), parsing/normalization (a schema — OCSF-class or homegrown), enrichment (TI, asset, identity joins at ingest), storage tiers (hot for 30 days, warm for 90, cold/frozen for compliance), and **retention economics** — data volume is the budget's gravity. L3 engineers own the trade: every log source is a *cost/benefit* decision (detection value per GB), and **coverage audits** (which sources feed which detections) are architecture's compass.` },
        { h: 'SOAR: automation with a brain', md: `**SOAR** orchestrates playbooks: triggers (alert webhooks), **actions** (enrich from TI, query EDR, isolate host, disable account via API), decision logic, and human **approval gates** for consequential steps. The automation law: automate the **enrichment and data gathering** aggressively (80% of triage time), gate the **consequential actions** (isolation, disable) behind human approval until trust is earned — then automate those too, with rate limits and blast-radius bounds. Every automated action logs to the case: automation is a responder with perfect documentation.` },
        { h: 'What to automate: the L1-queue calculus', md: `Rank candidates by (volume × repetitiveness × determinism): alert **enrichment** (TI lookups, asset owner, geo) — automate first; **deduplication and grouping** (one campaign, one case); **benign-class classifiers** for deterministic patterns (scanner IPs, monitoring agents) with sampled human review; standard **containment reflexes** (known-bad hash quarantine) with kill-switches. Never start with the sexy stuff (auto-remediation) — start with the queue's *median minute* and bank the analyst hours; the trust earned funds the next stage.` },
        { h: 'The platform metrics that matter', md: `Architecture is steered by: **ingest health** (volume, parse-failure rate per source — silent parser death is the killer), **detection latency** (event-to-alert pipeline time), **query performance** (P95 hunt-query duration), **automation coverage** (% of alerts auto-enriched; mean time from alert to enriched case), and **analyst hours returned**. A platform without dashboards for its own health is a SOC that discovers failures via missed detections — the expensive way.` },
        { h: 'Detection-as-code infrastructure, end to end', md: `The mature pipeline: detections in git (Sigma/YARA + tests + metadata) → CI (validate syntax, run against golden datasets, measure FP rate) → PR review → staged deploy (dev tenant → prod) → **post-deploy monitoring** (firing rate vs expectation) → auto-rollback on anomaly. Same discipline for **parsers** (a schema-breaking parser change is a detection outage). This is DevOps applied to security: the SOC becomes a software team whose products are detections — with uptime, tests, and releases to prove it.` },
      ],
      tips: [
        'Automate enrichment first, approvals for isolation later: bank analyst trust with high-volume, zero-risk automation before touching consequential actions.',
        'Watch parse-failure rate per source like a hawk — silent parser death kills detections with no error, and the SOC finds out from a missed attack.',
      ],
      worked: {
        scenario: 'Your L1 queue spends an average of 11 minutes per alert on pure enrichment, and the SOC manager wants those hours back without any risky auto-remediation. You own the first SOAR playbook: automatic enrichment on the top alert class, with human approval gates untouched.',
        steps: [
          { action: 'Measure the median minute of the queue before automating', detail: 'You sample 200 alerts and find the median triage minute is TI lookups, asset-owner resolution and geo enrichment — all deterministic, zero-risk and repeated on nearly every alert. That makes enrichment the correct first candidate under the volume-times-repetitiveness-times-determinism ranking.' },
          { action: 'Build the playbook with bounded, zero-risk actions only', detail: 'The playbook enriches from the TI cache, resolves the asset in the CMDB, geolocates and appends everything to the case, with no consequential action at all. Every lookup logs to the case with its source and time, so automation behaves like a responder with perfect documentation.' },
          { action: 'Gate the pilot with sampled human review of output', detail: 'For two weeks every enriched case is reviewed by L1 with a one-click agree or disagree control, and disagreements route to you. Measured enrichment accuracy is 97 percent, and the disagreement log becomes the tuning dataset rather than an argument.' },
          { action: 'Instrument the pipeline health dashboards alongside the win', detail: 'You add parse-failure rate per source and enrichment-latency dashboards, and within days the dashboards catch a firewall source silently dropping to zero events after an upgrade. The automation program earns credibility by catching its own infrastructure failure, not just by saving minutes.' },
          { action: 'Bank the hours and fund the next stage', detail: 'Enrichment time per alert drops from 11 minutes to 2, roughly 40 analyst hours a week return to the queue, and the trust earned funds the next playbook: deduplication and grouping of one campaign into one case. Consequential-action automation stays behind approval gates until that trust compounds.' },
        ],
        verdict: 'The first automation stage lands safely and measurably: deterministic enrichment fully automated with logged provenance, 97 percent sampled accuracy, consequential actions untouched behind gates, and platform dashboards that caught a silent source outage in the process. The evidence is the before-and-after timing and the disagreement log, which is what makes the next stage a request rather than a fight. What remains unknown is precision on rare alert classes, where the sample was thin, so those classes keep manual enrichment until the numbers exist.',
      },
      mistakes: [
        'Starting with the flashy automation — auto-isolation and auto-remediation — before banking trust with boring enrichment. One wrong isolation of a production database sets the program back a year.',
        'Automating without logging every action to the case. Automation is a responder, and a responder without documentation is unreviewable, untunable and untrustworthy.',
        'Treating ingest silence as health. A source that stops sending produces no errors, which is why parse-failure and volume baselines per source need their own dashboards and alerts.',
        'Leaving retention on autopilot. Data volume is the budget gravity, and a source added for one investigation two years ago may be paying rent for nothing — coverage audits are the compass.',
      ],
      practice: {
        guided: 'Take the enrichment playbook and write its blast-radius analysis: which actions it may take, which it must never take, and the approval-gate design for the first consequential action you would eventually add. Then compute what 9 saved minutes per alert means across your own estimate of daily alert volume.',
        challenge: 'The manager now wants auto-isolation of hosts on one high-fidelity alert. Write the trust proposal: the accuracy record the playbook must show first, the rate limits and kill switch it needs, and the single metric you would watch in month one to prove the gate can loosen.',
      },
      takeaway: 'This is the engineering floor under everything else an L3 does: telemetry as costed decisions, automation that earns trust in boring increments, and dashboards that let the platform detect its own failures before an attack does. On shift your influence shows up as hours returned to the queue and parser outages caught in hours instead of weeks. The rule that never changes: automate gathering aggressively, and gate consequences behind humans until the data says otherwise.',
    },
    // ----------------------------------------------------------
  ],
}
