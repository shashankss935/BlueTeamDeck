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
      id: 'l3-01', title: 'Threat hunting methodology', mins: 10,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-02', title: 'Advanced query craft and behavioral analytics', mins: 9,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-03', title: 'Digital forensics: disk and memory', mins: 10,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-04', title: 'Advanced malware analysis', mins: 10,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-05', title: 'APTs and campaign tracking', mins: 9,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-06', title: 'Detection engineering', mins: 10,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-07', title: 'Adversary emulation and purple teaming', mins: 8,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-08', title: 'Major incident command', mins: 9,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-09', title: 'Insider threat and data exfiltration hunting', mins: 9,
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
    },
    // ----------------------------------------------------------
    {
      id: 'l3-10', title: 'SOC architecture, SOAR and automation', mins: 9,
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
    },
    // ----------------------------------------------------------
  ],
}
