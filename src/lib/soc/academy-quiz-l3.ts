// ============================================================
// CyberRange SOC — Academy quiz bank: L3 (SOC-301 Hunting & Detection Engineering)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 2 questions per lesson, in lesson order. */
export const L3_LESSON_QUIZZES: QuizBankEntry[] = [
  {
    id: 'l3-01',
    questions: [
      {
        q: 'A hunter spends three days hunting malicious service creation and finds only legitimate SCCM and installer activity. Per the hunting methodology, what is the correct disposition of this hunt?',
        options: [
          'Discard it — a hunt with no malicious findings produced nothing of value',
          'Auto-suppress the query\'s benign hits fleet-wide to cut future noise',
          'Document the benign explanations and record documented confidence the behavior is absent',
          'Escalate to incident response — SCCM activity often masks malicious service creation',
        ],
        answer: 2,
        explain: 'Every hunt ends in one of three durable wins: a new detection, a new data-source requirement, or documented absence — and benign hits still teach, because explaining them tunes the next hunt. Blanket suppression creates blind spots, and expected admin tooling is not an IR trigger.',
        hint: 'Re-read the section on what every completed hunt must deliver — all three outcomes count as wins.',
      },
      {
        q: 'Hypothesis: "an adversary establishes persistence via new services running from user-writable paths." Which query design best expresses it?',
        options: [
          'Service-create events (Sysmon 1 / 7045) where ImagePath resolves under user-writable paths',
          'Service names matching a curated IOC feed of known malware families',
          'Services whose names resemble common malware naming conventions and typosquats',
          'All service-create events, forwarded to L1 triage for manual review',
        ],
        answer: 0,
        explain: 'Express the behavior, not the artifacts: attackers change file names, not physics, so name- and IOC-based matching breaks on the first recompile. Dumping raw event volume on L1 is alert triage, not a hunt query.',
        hint: 'The hunt-loop section insists you query behavior, not artifacts — think about what survives a rename.',
      },
    ],
  },
  {
    id: 'l3-02',
    questions: [
      {
        q: 'A fleet-frequency join shows winword.exe spawning powershell.exe on 4 of 4,000 hosts over 90 days. What is the correct next step?',
        options: [
          'Close the hunt — four hosts indicates a common administration pattern, not a hunt hit',
          'Page incident response immediately; rare parent-child pairs are intrinsically malicious',
          'Deploy a fleet-wide block of winword.exe spawning powershell.exe',
          'Investigate those four hosts for security-relevant verbs: network, credentials, persistence',
        ],
        answer: 3,
        explain: 'Rarity alone is not malicious — rare combined with a security-relevant verb is where real catches live. Four hosts is a candidate for investigation, not a verdict; paging or blocking on rarity alone burns analyst credibility.',
        hint: 'Recall the rarity section: what must rarity combine with before it becomes a real catch?',
      },
      {
        q: 'A z-score alert pages every month-end because billing batch jobs triple database logon volume. What is the soundest fix?',
        options: [
          'Raise the global z-score threshold from 3 to 6 so month-end stays quiet',
          'Add seasonality awareness — compare like time-windows, with the entity as its own baseline',
          'Suppress the analytic on all database hosts permanently',
          'Retire the analytic and cover the behavior with manual triage',
        ],
        answer: 1,
        explain: 'Naive z-scores ignore seasonality; the fix is comparing like time-windows and letting each entity be its own baseline. Raising global thresholds buries real anomalies on quiet days, while suppression and retirement carve coverage holes.',
        hint: 'The statistics section warns about one specific monthly false-positive pattern — compare like with like.',
      },
    ],
  },
  {
    id: 'l3-03',
    questions: [
      {
        q: 'IR arrives at a live, powered-on compromised workstation. Which acquisition order is forensically correct?',
        options: [
          'RAM, then network state, then running processes, then the disk image',
          'Disk image first — it is the largest and slowest evidence store',
          'Reboot into safe mode to stop the malware, then acquire memory and disk',
          'Pull the power cord immediately to freeze the machine\'s volatile state',
        ],
        answer: 0,
        explain: 'Evidence evaporates top-down: memory, then network state, then processes, then disk — so acquire in that order, on copies, with hashes. Pulling power or rebooting destroys exactly the RAM evidence (injected code, keys, fileless command history) that names the payload.',
        hint: 'Start from the order-of-volatility section — what dies first when power is cut?',
      },
      {
        q: 'A dropper\'s last-modified timestamp predates the OS install. You suspect timestomping. Which cross-check exposes the forgery?',
        options: [
          'The $STANDARD_INFORMATION attribute, because attackers cannot modify it',
          'SRUM records showing the binary\'s monthly network usage',
          '$MFT $FILE_NAME times cross-referenced against the USN journal and $LogFile',
          'The prefetch file hash of the dropper binary',
        ],
        answer: 2,
        explain: 'Timestomping tools forge $STANDARD_INFORMATION, but the filesystem\'s own memory — $FILE_NAME, the USN journal, $LogFile — records the real story. SRUM accounts for network usage and prefetch speaks to execution; neither adjudicates file times.',
        hint: 'The anti-forensics section names the two timestamps that disagree — and the journal that remembers the lie.',
      },
    ],
  },
  {
    id: 'l3-04',
    questions: [
      {
        q: 'A sample shows ~7.9 entropy across all sections, three imports, and randomized section names. What is the best first move?',
        options: [
          'Run strings against the payload to recover its C2 configuration',
          'Detonate in an isolated sandbox, break after the unpacking stub, dump the memory',
          'Collect multi-scanner verdicts and enrich the case with family names',
          'Disassemble the packed sections statically in Ghidra to recover logic',
        ],
        answer: 1,
        explain: 'High entropy plus few imports means packed — static tools see only the wrapper, so let the malware unpack itself and analyze the memory dump. Multi-scanner verdicts label a family at best; they never reveal capabilities, config, or C2.',
        hint: 'The packer section prescribes exactly one first move against packed samples — what does the malware do for you?',
      },
      {
        q: 'You have isolated a custom backdoor. Which analysis output is most operationally valuable for network detection?',
        options: [
          'A full decompilation of the implant\'s command dispatcher',
          'Compilation timestamps and author metadata strings from the binary',
          'A YARA rule matching the implant\'s file structure',
          'The C2 protocol grammar — URIs, framing, keys — detected on its immutable parts',
        ],
        answer: 3,
        explain: 'The C2 protocol is the most operationally valuable RE output: write analytics on its immutable parts (JA3, URI structure, framing). YARA and decompilation identify this sample, not its network presence, and compilation metadata is trivially forged.',
        hint: 'The C2-protocol section names the single most valuable deliverable of reverse engineering.',
      },
    ],
  },
  {
    id: 'l3-05',
    questions: [
      {
        q: 'Which axis is the most stable basis for clustering an intrusion into a known intrusion set over years?',
        options: [
          'TTPs — tradecraft patterns that persist far longer than any infrastructure',
          'The specific C2 IP addresses observed during the intrusion',
          'Domain registrar and WHOIS registration patterns of the C2',
          'Hashes of the malware samples dropped during the incident',
        ],
        answer: 0,
        explain: 'TTPs are the most stable clustering axis — infrastructure rotates in days and hashes change on every recompile. IPs, registration patterns, and sample hashes tell you who they were; tradecraft tells you who they are.',
        hint: 'The tracking section ranks its three clustering axes by stability — which one survives years?',
      },
      {
        q: 'A vendor publishes reporting on an actor targeting your sector. What is the correct operationalization?',
        options: [
          'Blocklist the report\'s IOCs in the EDR and consider the report consumed',
          'Forward the PDF to leadership as the quarter\'s risk briefing',
          'Extract TTPs into hunt questions, sweep IOCs with decay dates, build pattern analytics',
          'Wait for the vendor\'s next report before acting on immature intelligence',
        ],
        answer: 2,
        explain: 'Reports should exit as three artifacts: TTPs become hunt questions, IOCs become sweeps with decay dates, and infrastructure patterns become analytic detections. IOC blocking alone decays quickly, a briefing is only one output, and waiting surrenders the operational edge.',
        hint: 'One section converts every report into a specific trio of artifacts — name the trio.',
      },
    ],
  },
  {
    id: 'l3-06',
    questions: [
      {
        q: 'A TTP detection fires 200 times daily, 199 benign — all from the vulnerability scanner\'s PowerShell recon. What is the soundest first tuning move?',
        options: [
          'Raise the firing threshold so a host must trip it 50 times a day',
          'Tighten entity scope / add a context filter excluding the scanner\'s service account',
          'Suppress the rule fleet-wide for a quarter and re-review then',
          'Delete the noisy rule and cover the technique through hunting',
        ],
        answer: 1,
        explain: 'The tuning levers run in order — entity scope, context filters, justified thresholds — and excluding a known scanner account is precise, auditable, and preserves true positives. Threshold hikes bury real hits, fleet suppression is a blind spot, and silent deletion is how coverage quietly dies.',
        hint: 'The precision-engineering section lists its levers in a specific order — which comes first?',
      },
      {
        q: 'Your coverage heatmap marks T1053 covered, but the log source powering the detection had 40% parse failures last week. What is your real coverage?',
        options: [
          'Full coverage — the detection rule is deployed in production',
          'Adequate coverage — the rule validated at deploy time, so it still holds',
          'Exactly 40% coverage, proportional to the parse-failure rate',
          'Effectively none until the parser is fixed — this is paper coverage',
        ],
        answer: 3,
        explain: 'A technique covered only by a log source that is not delivering is paper coverage, and log-format drift is the #1 silent killer of detections. Deploy-time validation does not survive source drift, and coverage is not fractional — the missed windows are simply gone.',
        hint: 'Coverage management has a specific name for technique coverage resting on a log source you cannot trust.',
      },
    ],
  },
  {
    id: 'l3-07',
    questions: [
      {
        q: 'Before a purple exercise emulating a tracked actor\'s chain, what must be agreed up front?',
        options: [
          'The red team\'s full tooling list, kept secret from blue until the debrief',
          'Production domain controllers as targets, to make the exercise realistic',
          'Success criteria: which techniques must be detected, blocked, or merely logged — with latency',
          'A rule that every technique must fire an alert or the exercise fails',
        ],
        answer: 2,
        explain: 'Pre-registered success criteria are what stop the debrief becoming a debate about what "should have" fired. Purple is transparent rather than red-team stealth, DCs are typically excluded by ROE, and demanding an alert for every technique ignores the blocked and merely-logged tiers.',
        hint: 'The emulation-plan section insists on registering something before the first technique runs.',
      },
      {
        q: 'A purple scorecard row: technique executed, telemetry present on one sensor, no alert fired. Where does it land?',
        options: [
          'Marked covered — telemetry exists, so detection is a formality',
          'Marked a red-team win and archived with the exercise screenshots',
          'Closed as a risk acceptance — the technique is inherently undetectable',
          'A detection ticket with the test as its unit test — or a logging gap',
        ],
        answer: 3,
        explain: 'Every missed row lands somewhere: a detection ticket with the test as its unit test, a logging-gap ticket when no telemetry could ever see it, or a documented risk acceptance with owner and expiry. Telemetry without an alert is not coverage, and one run proves nothing about detectability.',
        hint: 'The "from exercise to backlog" section gives every missed row exactly three possible destinations.',
      },
    ],
  },
  {
    id: 'l3-08',
    questions: [
      {
        q: 'The IC is the strongest forensic analyst on staff and starts pulling timelines personally while communications lag. What is the failure?',
        options: [
          'None — the IC should model hands-on excellence when the team is behind',
          'The IC stopped running the response — investigation is delegated, coherence is the product',
          'The IC should personally own communications too, since execs trust only the IC',
          'The IC should pull the whole team into forensics until the timelines catch up',
        ],
        answer: 1,
        explain: 'The IC owns decisions, prioritization, and communication — running the response, not doing it. The best ICs ask questions and remove blockers while the worst grab keyboards; collapsing workstreams and letting comms lag destroys the coherence that is the IC\'s actual product.',
        hint: 'The IC-role section describes exactly what the worst ICs do with their keyboards.',
      },
      {
        q: 'Hour nine of a ransomware incident: a proposal to wipe and rebuild three file servers tonight to speed recovery. What does the IC do?',
        options: [
          'Log it as an irreversible decision requiring legal/exec sign-off — wiping destroys evidence',
          'Approve immediately — recovery speed dominates every other incident cost',
          'Delegate the wipe to the recovery workstream lead and note it informally',
          'Poll the responders and implement whatever the majority supports',
        ],
        answer: 0,
        explain: 'Wiping evidence is an irreversible call — like payment or public statements — requiring legal/exec sign-off and a decision log entry with options, owner, and rationale. Delegation and voting confer no such authority, and unlogged decisions get re-litigated at 3 AM.',
        hint: 'The decision-making section splits calls by reversibility — which side does wiping evidence fall on?',
      },
    ],
  },
  {
    id: 'l3-09',
    questions: [
      {
        q: 'An engineer\'s account shows first-seen personal-cloud sync plus a 2 GB archive in their profile, two weeks before their departure date. First move?',
        options: [
          'Suspend the account and image the laptop immediately',
          'Confront the engineer to get an explanation before evidence changes',
          'Engage HR and legal before deep monitoring — privacy and employment law bind the case',
          'Quietly enable full content capture and keylogging on the endpoint',
        ],
        answer: 2,
        explain: 'HR and legal are involved from the first suspicion: privacy rules bind monitoring, and false accusations carry real human cost. Suspension and confrontation can breach process and tip off the subject, and covert surveillance without legal approval exposes the organization.',
        hint: 'The insider-case section is explicit about who you call before you pivot deeper.',
      },
      {
        q: 'A user exfiltrates over TLS to personal cloud storage, so network DLP cannot inspect content. What telemetry still carries the case?',
        options: [
          'None — encrypted egress is invisible to any SOC telemetry',
          'Volume by destination class, first-seen personal-service use, time-of-day concentration vs peers',
          'Email subject lines harvested from the mail gateway',
          'Firewall-level decryption of the personal-cloud TLS sessions',
        ],
        answer: 1,
        explain: 'Encryption blinds content inspection, but volume and destination remain visible — paired with UEBA deviations and identity context such as resignation dates. "Nothing" ignores behavioral telemetry, and counting on firewall decryption or gateway visibility into subjects is wishful.',
        hint: 'The DLP-guardrails section says what stays visible even when content inspection goes blind.',
      },
    ],
  },
  {
    id: 'l3-10',
    questions: [
      {
        q: 'A new SOAR program must pick its first automation project. Which is the right starter?',
        options: [
          'Auto-quarantine any host that triggers a critical-severity alert',
          'Auto-disable any account a behavioral analytic flags as anomalous',
          'A chatbot answering analysts\' questions about playbook steps',
          'Alert enrichment — TI, asset owner, geo lookups — the queue\'s deterministic bulk work',
        ],
        answer: 3,
        explain: 'Rank candidates by volume × repetitiveness × determinism: enrichment is high-volume, deterministic, and consequence-free, banking the analyst trust that funds the next stage. Quarantine and account disabling are consequential actions to gate behind approval until that trust exists.',
        hint: 'The L1-queue calculus has a formula — and a warning about starting with the sexy stuff.',
      },
      {
        q: 'Since Tuesday, hunt queries silently return fewer events and no alerts have fired. What platform failure does this pattern indicate?',
        options: [
          'Parser/schema drift broke normalization for a source — a silent detection outage',
          'Hot-tier storage filled up and aged events out before indexing',
          'A threat actor tampered with the ingestion pipeline to hide activity',
          'Scheduled searches were paused by an overrunning change window',
        ],
        answer: 0,
        explain: 'Silent parser death is the killer: a schema-breaking parser change is a detection outage with no error, which is why parse-failure rate per source is watched like a hawk. Aging, tampering, and paused searches would each announce themselves on ingest-health dashboards.',
        hint: 'One platform metric exists precisely because this failure mode never raises an error.',
      },
    ],
  },
]

/** Rewind quizzes — 3 questions per module. */
export const L3_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    // covers l3-01..l3-02 (hunting methodology & query craft)
    id: 'l3-m1',
    questions: [
      {
        q: 'Which hunt hypothesis is best-formed?',
        options: [
          'Find any malicious activity anywhere on the network this quarter',
          'Actor X persists via scheduled tasks launching from user-writable paths — do we see it?',
          'Verify our EDR is correctly configured on every endpoint',
          'Surface anything rare in the SIEM, then decide what it means',
        ],
        answer: 1,
        explain: 'A hypothesis names actor behavior, sourced from CTI or gap analysis, and is expressible as a query over telemetry. "Any malicious activity" and "anything rare" are unfalsifiable searches, and an EDR health check is hygiene, not a hunt.',
        hint: 'The hypothesis-sources section shows what a framed, scoped hypothesis looks like.',
      },
      {
        q: 'At HM2, a team plans a novel hunt over six months of endpoint telemetry — but retention shows most of that window was never collected. Correct move?',
        options: [
          'Run the hunt on the live alert stream as a proxy for the missing period',
          'Pause hunting entirely until the team advances to HM3 maturity',
          'Approximate the missing telemetry with a UEBA tool trained on vendor datasets',
          'Narrow to the collected window and file a data-source requirement for the gap',
        ],
        answer: 3,
        explain: 'Hunts are bounded by telemetry, and knowing which questions your logs cannot answer is itself a hunt deliverable — hence narrowing scope plus a coverage ticket. Live alerts are not the hunted period, maturity levels are not permission slips, and vendor datasets are not your environment.',
        hint: 'The maturity section has a hard truth about what bounds every hunt you will ever run.',
      },
      {
        q: 'A SQL service account that has run the same job for three years launches cmd.exe for the first time. Which analytic class flags this?',
        options: [
          'A z-score volume deviation on logon frequency',
          'A stack-count outlier on user-agent strings',
          'A first-seen entity analytic against the account\'s own baseline',
          'A seasonality comparison against month-end patterns',
        ],
        answer: 2,
        explain: '"First process ever launched by that service account" is the textbook first-seen pattern — stable-behavior entities make first-time events high-signal. Z-scores measure volume, stacks count field values, and seasonality explains cycles; none capture a behavioral first.',
        hint: 'One behavioral pattern fires on "the first time this ever happened" for stable entities.',
      },
    ],
  },
  {
    // covers l3-03..l3-04 (forensics & advanced malware)
    id: 'l3-m2',
    questions: [
      {
        q: 'Volatility malfind flags an RWX region with no mapped file inside svchost.exe. The classic interpretation?',
        options: [
          'Code injected into a legitimate process',
          'Normal svchost behavior — runtime-generated code maps RWX routinely',
          'A memory-fragmentation artifact; re-run pslist to clear it',
          'A corrupt acquisition that must be re-imaged before conclusions',
        ],
        answer: 0,
        explain: 'Malfind hits on suspicious VAD protections (RWX) with no mapped file are the classic injection finding. Legitimate code maps back to files on disk, and neither fragmentation nor corruption produces a clean RWX private region in a stable process.',
        hint: 'The memory-forensics workflow names exactly what this combination of VAD traits means.',
      },
      {
        q: 'You must prove which process moved how much data off-host over the past month. Which artifact answers it?',
        options: [
          'ShimCache program-execution records',
          'LNK and jump-list file-access history',
          'Prefetch execution traces for the binaries involved',
          'SRUM per-application network-usage data',
        ],
        answer: 3,
        explain: 'SRUM is the exfiltration accountant: per-application network usage over time. ShimCache, LNK, and prefetch establish that something ran or was touched — they say nothing about bytes transferred or destinations.',
        hint: 'One disk artifact is nicknamed the exfiltration accountant in the artifacts section.',
      },
      {
        q: 'You extract a full implant config: domains, keys, URI grammar. What is the biggest operational win?',
        options: [
          'Attribution of the campaign to a named actor for takedown referral',
          'A takedown kit plus detection analytics on the protocol\'s immutable elements',
          'Signatures on the config values that will catch every future variant',
          'A substitute for timeline work on the affected hosts',
        ],
        answer: 1,
        explain: 'A full config is a takedown kit, and the durable detections ride the immutable parts of the protocol because domains and keys rotate. Config-value signatures shatter on the next implant update, and no RE output replaces host timeline work.',
        hint: 'The C2 section calls one artifact a takedown kit — and says what to build detections on.',
      },
    ],
  },
  {
    // covers l3-05..l3-07 (APT tracking, detection engineering, adversary emulation)
    id: 'l3-m3',
    questions: [
      {
        q: 'A suspected APT case shows WinRM/plink movement and callbacks only once a day. What does this tradecraft profile indicate?',
        options: [
          'Commodity crime — real APTs deploy custom exploits exclusively',
          'A quick win: block the C2 infrastructure and close the case',
          'Access-longevity tradecraft: hunt behaviors, expect long dwell, blocking buys only time',
          'Evidence of an insider rather than an external compromise',
        ],
        answer: 2,
        explain: 'APTs optimize for access longevity: living off the land and long-dwell, low-frequency callbacks. Commodity crime beacons loudly for volume, blocking infrastructure gives only temporary relief because it rotates, and LOLBin movement says nothing about insider versus external origin.',
        hint: 'Contrast what commodity crime optimizes for against what APTs optimize for.',
      },
      {
        q: 'New reporting shows T1003.001 abused via a novel LOLBin. Your heatmap already marks T1003.001 covered. The engineering response?',
        options: [
          'Treat coverage as a claim — test the variant and add a regression case',
          'Leave it — the heatmap lists the technique, so coverage stands',
          'Wait for vendor Sigma rules that name the new tool',
          'Raise the technique\'s heatmap priority without testing anything',
        ],
        answer: 0,
        explain: 'A detection is a claim the engineer owns forever; each new variant is a test case — validate atomically, then commit it to the CI regression suite. A heatmap entry is not evidence against variants, waiting on vendors cedes control, and reprioritizing without testing changes nothing.',
        hint: 'Detection-as-code turns every reported miss into a specific engineering artifact.',
      },
      {
        q: 'In a purple exercise, technique A alerts in two minutes; technique B alerts three days later. How is B scored?',
        options: [
          'Detected — an alert that eventually fires still counts',
          'Effectively missed — a three-day-later alert is a postcard, not a detection',
          'Partially detected, because an alert exists somewhere in the pipeline',
          'Unscorable — latency is a SIEM configuration detail outside the exercise',
        ],
        answer: 1,
        explain: 'Detection latency is tracked per technique; an alert three days after the technique ran is a postcard, not a detection. "Eventually fired" conflates alerting with detecting, and latency is precisely what the exercise measures — not a config footnote.',
        hint: 'The validation section has a blunt metaphor for alerts that fire days late.',
      },
    ],
  },
  {
    // covers l3-08..l3-10 (major incident command, insider threat, SOC architecture)
    id: 'l3-m4',
    questions: [
      {
        q: 'Sev-1, hour 30: execs demand constant updates, the scribe lags, and responders coordinate in DMs. The IC\'s correction?',
        options: [
          'Reassert battle rhythm: scheduled exec updates even with "no change", one channel, decisions logged',
          'Move coordination into DMs to cut the noise for the executives',
          'Pause exec updates until there is material progress to report',
          'Take over the scribe role personally to clear the backlog',
        ],
        answer: 0,
        explain: 'Cadence promises are kept even when there is no change; the single-source-of-truth board kills the rumor economy; and DMs are where incidents go to die. Silence breeds speculation, and the IC grabbing the scribe role abandons command for a delegated task.',
        hint: 'The communications section prescribes a cadence — including what you say when nothing changed.',
      },
      {
        q: 'Mid-case, HR asks the analyst to decide whether the employee should be terminated based on the technical findings. Correct response?',
        options: [
          'Decide it — the analyst holds the most complete evidence picture',
          'Recommend termination privately but let HR announce it',
          'Decline — investigation establishes facts; disposition is HR and management\'s call',
          'Refer the decision to legal so counsel owns the outcome',
        ],
        answer: 2,
        explain: 'Investigation (facts) and disposition (the HR/management decision) are deliberately separated — the disposition is never the analyst\'s call. Offering a recommendation or routing it to legal still pulls the analyst into a decision that belongs to management.',
        hint: 'The case-process section separates two activities that must never be blurred.',
      },
      {
        q: 'Six months in, enrichment automation works well; leadership wants auto-isolation of any host flagged by any critical alert. Sound approach?',
        options: [
          'Implement it now — the trust earned by enrichment covers all automation',
          'Refuse permanently — host isolation must always stay manual',
          'Auto-isolate only during business hours to bound the blast radius',
          'Gate isolation behind approval first, then automate with rate limits and a kill switch',
        ],
        answer: 3,
        explain: 'Consequential actions stay behind human approval until trust is earned, then automate with rate limits and blast-radius bounds — and every action logs to the case. Blanket isolation on any critical alert is the failure mode, a permanent manual ban ignores how trust compounds, and bounding impact by clock is arbitrary.',
        hint: 'The SOAR section describes how consequential actions graduate from approval gate to automation — safely.',
      },
    ],
  },
]
