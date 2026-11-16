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
      {
        q: 'Which statement about the difference between intelligence-led and situation-led hunts is correct?',
        options: [
          'Intelligence-led hunts start from threat reporting and actor TTPs; situation-led hunts start from your own environment — a new asset, a coverage gap, an anomaly worth checking',
          'Intelligence-led hunts are always more valuable because vendor reporting is always current and graded',
          'Situation-led hunts require an active incident before any hypothesis may be formed',
          'The two approaches may never be mixed — a hunt must be purely one or the other to stay documented',
        ],
        answer: 0,
        explain: 'The methodology names two hypothesis sources: intelligence-led (actor TTPs from reporting) and situation-led (changes and gaps in your own estate). Most programs run both on a cadence, and each hunt still ends in a documented outcome.',
        hint: 'Think about where each hunt STARTS — external reporting versus something you noticed at home.',
      },
      {
        q: 'A team at Hunting Maturity Model HM2 asks what separates them from HM4 (Leading). What is the honest answer?',
        options: [
          'HM4 teams own more EDR licenses and collect more log sources than HM2 teams',
          'HM4 teams create their own procedures and analytics from their own findings; HM2 teams mainly run procedures written by others',
          'HM4 teams never produce false positives because they only hunt with machine learning',
          'The difference is budget — hunting maturity is purchased, not practiced',
        ],
        answer: 1,
        explain: 'The HMM ladder measures how hunting procedure comes to exist. At HM2 the team executes well but follows analytics others wrote; at HM4 the team creates new procedures from its own hypotheses and feeds them back into the program.',
        hint: 'The maturity ladder grades WHO writes the hunt procedures, not how many tools you bought.',
      },
      {
        q: 'Mid-hunt, the hypothesis is neither confirmed nor refuted: telemetry shows the behavior is physically invisible because the relevant log source has been dark for two months. What is the correct hunt outcome?',
        options: [
          'Mark the hunt complete — absence of logs means absence of activity',
          'File a data-source/visibility requirement and record that the question is currently unanswerable with existing telemetry',
          'Switch the hypothesis mid-hunt until one fits the data that does exist',
          'Escalate to incident response on the assumption that silence implies deletion',
        ],
        answer: 1,
        explain: 'A telemetry gap does not close a hypothesis — it converts the hunt into a coverage finding. The documented outcome is a data-source requirement so the question becomes answerable next time; silence is not evidence either way.',
        hint: 'One of the three legitimate hunt outcomes is about data, not detections.',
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
      {
        q: 'Stack counting (counting the frequency of a field\'s values across the fleet) is the right tool for which question?',
        options: [
          'Which single host generated the most firewall traffic last night',
          'Which user-agent strings, scheduled-task names or service paths are rare across the whole estate — surfacing values worth an eyeball',
          'Whether a specific alert threshold should be raised from 5 to 10 events',
          'Whether two hosts share a MAC address in the DHCP lease table',
        ],
        answer: 1,
        explain: 'Stack counting answers "what does the distribution of this value look like fleet-wide, and what sits in the rare tail" — the classic first pass for user-agents, task names, command lines and parent-child pairs. Volume-per-host is a different question with different queries.',
        hint: 'It is a fleet-wide distribution check on ONE field\'s values — think of the tail.',
      },
      {
        q: 'A first-seen analytic on the pair (parent_process, command_line) fires on a signed administration agent that has never run on that host class before. Sound handling?',
        options: [
          'Auto-close it — signed binaries are by definition expected',
          'Treat it as a candidate: verify the deployment record, then either explain it (BTP with reason) or escalate with the baseline evidence attached',
          'Delete the analytic; first-seen on new software is unactionable noise during every deployment window',
          'Escalate as a confirmed intrusion — first-seen is by definition malicious',
        ],
        answer: 1,
        explain: 'First-seen finds change, not evil. The candidate is resolved by asking whether the change is authorized (change tickets, deployment tooling) — documenting benign true positives feeds the baseline, and everything else gets investigated.',
        hint: 'First-seen is a change detector; your job is deciding whether the change was authorized.',
      },
      {
        q: 'A behavioral query over 12 months of data takes 40 minutes per run and keeps timing out. What is the soundest optimization?',
        options: [
          'Remove the time bounds entirely — full-table scans are what SIEMs are for',
          'Bound the window to the hypothesis period, pre-filter on indexed fields, and summarize before joining so cardinality drops before the expensive stage',
          'Raise the SIEM tier so queries may run unbounded',
          'Convert the query to a real-time alert so it never needs to run over history',
        ],
        answer: 2,
        explain: 'Query craft: narrow time to what the hypothesis needs, filter on indexed fields first, and aggregate early — a stats/summarize over a small candidate set is dramatically cheaper than joining millions of raw rows. Unbounded scans and real-time conversion do not answer a historical hypothesis.',
        hint: 'Cheapest wins: smaller window, early filtering, aggregate before you join.',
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
      {
        q: 'Which Windows artifact best answers "was this binary EVER executed, with how many runs and when last" — even after the binary is deleted?',
        options: [
          'The Windows Event Log Security channel',
          'Prefetch (.pf) — execution records with run counts and last-run times, surviving deletion of the binary itself',
          'The SAM hive',
          'The pagefile',
        ],
        answer: 1,
        explain: 'Prefetch records executions of binaries with run counts and last execution times and persists after deletion (on systems where Prefetch is enabled). The Security channel logs events, not executions; SAM holds account data; the pagefile is swapped memory, not an execution ledger.',
        hint: 'The .pf artifact exists precisely to speed up program launches — and records them forever.',
      },
      {
        q: 'Why does the USN journal often defeat timestomping where a file\'s own timestamps fail?',
        options: [
          'Because the USN journal is signed by the kernel and cannot be altered without a reboot',
          'Because it records every filesystem change in order with independent times — the change sequence still tells the true story even if file timestamps were forged',
          'Because it stores file contents, letting you verify hashes directly',
          'Because antivirus writes a copy of every USN record to the cloud',
        ],
        answer: 1,
        explain: 'Timestomping forges the file\'s own timestamps, but the USN journal is an ordered change log kept by NTFS — entries for creation, rename and modification still sequence the true history. Comparing $STANDARD_INFORMATION against $FILE_NAME attributes adds a second contradiction to check.',
        hint: 'The forger edits the file\'s attributes — the journal is a separate, ordered witness.',
      },
      {
        q: 'In Volatility output, a process appears in the EPROCESS list via pooltag scanning but is unlinked from the active process list. What does that indicate?',
        options: [
          'A normal orphaned child process after its parent exited',
          'A hidden (DKOM-unlinked) process — a classic rootkit behavior worth immediate escalation',
          'A zombie process; Windows clears them at the next reboot',
          'A Volatility parsing bug; rerun with a different profile and ignore the row',
        ],
        answer: 1,
        explain: 'Direct kernel object manipulation unlinks a process from the doubly-linked list so task manager and pslist miss it — pooltag scanning walks memory instead and still finds the object. An orphaned parent is visible in both, and writing the discrepancy off as a parsing bug is how rootkits survive triage.',
        hint: 'The question is why one view of the process list sees it and the other does not.',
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
      {
        q: 'A packed sample detonates in the sandbox but its config extraction returns nothing. What is the most likely explanation?',
        options: [
          'The sample is not actually malware',
          'The sample is sandbox-aware — it sleeps, checks for VM artifacts or requires a specific argument, so it never reaches the stage that unpacks its config',
          'The config extractor is broken and should be replaced before any other step',
          'Configs only exist for ransomware families',
        ],
        answer: 1,
        explain: 'Sandbox-aware malware detects analysis (sleeps past the clock, checks mouse activity, VM artifacts, requires arguments) and refuses to unpack. The counter is a hardened detonation — longer windows, anti-evasion settings, first-stage tracing — not declaring the extractor broken.',
        hint: 'The lesson called this out: sandbox-aware malware lies, and detonation has to be earned.',
      },
      {
        q: 'In ransomware analysis, why do analysts care about the PRE-encryption behavior chain (shadow copies, backups, credential access) as much as the encryptor itself?',
        options: [
          'Because the encryptor\'s key can usually be recovered from those artifacts',
          'Because that chain is where detection and response opportunities live — the encryption event is the end of the intrusion, and the prep steps are the interceptable moments',
          'Because pre-encryption tools are always more technically interesting to reverse',
          'Because insurance requires proof the encryptor ran, which those artifacts provide',
        ],
        answer: 1,
        explain: 'The encryptor fires last and loudest; everything an analyst can actually intercept — vssadmin/shadow-copy deletion, backup-volume enumeration, LSASS access, lateral prep — happens before it. Chain analysis turns a post-breach report into preventable detections.',
        hint: 'Which moment of a ransomware incident can you actually still act on?',
      },
      {
        q: 'C2 analysis of a TLS-protected implant shows fixed 60-second callbacks with ~2s jitter to one IP. What does the fixed interval reveal, and what is the strongest corroborating check?',
        options: [
          'Nothing — TLS encrypts timing; only content inspection can analyze callbacks',
          'The implant uses a fixed-interval sleep, not a jittered profile — corroborate with the endpoint: the process making the connections and its command line',
          'It proves the operator is human and typing commands in real time',
          'It proves the traffic is legitimate NTP synchronization',
        ],
        answer: 1,
        explain: 'Encryption hides content, not timing: a fixed sleep with minimal jitter is a machine signature. Network analytics say "something beacons"; the endpoint view — which process, from where, spawned by whom — is what confirms the implant, per the lesson\'s correlation discipline.',
        hint: 'Timing survives encryption — then take the finding to the endpoint for the who.',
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
      {
        q: 'Which combination is the accepted working definition of an APT (as opposed to commodity malware operators)?',
        options: [
          'Any malware that reaches the news and has a catchy name',
          'A resourced actor pursuing long-term objectives with sustained access, custom tooling and operational discipline — persistence and patience, not just a good exploit',
          'Any group that exclusively uses zero-days purchased from brokers',
          'Any intrusion that touches a government victim',
        ],
        answer: 1,
        explain: '"Advanced" is tradecraft and resourcing, "persistent" is sustained access toward objectives — not the exploit count or the victim\'s sector alone. Commodity crews hit many victims opportunistically; APTs pursue specific objectives over months with discipline.',
        hint: 'Break the acronym apart — each word is a claim about the operator, not the malware.',
      },
      {
        q: 'When tracking a campaign over months, why are TTPs and infrastructure REUSE considered more durable clustering axes than file hashes?',
        options: [
          'Because hashes are longer strings and therefore more precise identifiers',
          'Because attackers recompile and rotate hashes routinely while operational patterns and infrastructure procurement habits change slowly — the pain pyramid in practice',
          'Because hashes cannot be stored in a threat-intelligence platform',
          'Because TTPs are defined by an ISO standard that vendors must follow',
        ],
        answer: 1,
        explain: 'The pyramid of pain: recompiling changes hashes at zero cost to the attacker, while domain-registration habits, hosting choices, timing profiles and procedure sequences are expensive to change. Clustering on durable axes keeps the campaign tracked across tooling refreshes.',
        hint: 'Ask what it COSTS the attacker to change each axis.',
      },
      {
        q: 'A campaign report names one C2 domain and three hashes. What is the operationally strongest way to consume it?',
        options: [
          'Block the four indicators and archive the report as consumed',
          'Extract the behaviors and procedures the report describes into hunt hypotheses — the indicators age out in days, the behaviors drive detections and coverage',
          'Forward the report verbatim to leadership as the weekly intelligence product',
          'Wait for a second vendor to confirm before acting on anything in the report',
        ],
        answer: 1,
        explain: 'IOC churn makes blocking alone a short-lived win. The durable value is the TTP layer: turn "how they got in, how they moved, what they touched" into hunts, detections and coverage — which is exactly how the lesson frames operationalizing reporting.',
        hint: 'Which part of the report is still true next quarter — the domains, or the behavior?',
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
      {
        q: 'A detection-as-code pipeline differs from hand-editing rules in the SIEM console primarily because:',
        options: [
          'It removes humans from detection authoring entirely',
          'Rules live in version control with review, tests, deployment and rollback — every change is attributable, reviewable and reversible',
          'It guarantees zero false positives before deployment',
          'It converts all rules to machine-learning models',
        ],
        answer: 1,
        explain: 'Detection-as-code treats detections as products: git history, peer review, automated tests against sample events, staged deployment and rollback. The point is engineering discipline and accountability — not removing humans or guaranteeing perfection.',
        hint: 'What does the CI/CD metaphor actually give a rule that a console edit does not?',
      },
      {
        q: 'A high-value detection fires daily on one legitimate deployment tool. The sound precision fix is:',
        options: [
          'Raise the severity so the noise is at least noticed',
          'Add a scoped exception (that tool\'s identity/behavior) rather than loosening the logic — keeping the malicious-path coverage while excluding the documented benign path',
          'Disable the rule until the tool is retired',
          'Duplicate the rule with a narrower version and let both run',
        ],
        answer: 1,
        explain: 'Precision engineering excludes the DOCUMENTED benign lookalike as narrowly as possible — identity, path, process pair — leaving the rule\'s malicious-path logic intact. Raising severity rewards noise, disabling removes coverage, and duplicating rules doubles the maintenance burden.',
        hint: 'Carve out the one legitimate path; do not widen the whole rule or switch it off.',
      },
      {
        q: 'Before a new detection ships, what does honest validation require?',
        options: [
          'A peer review of the query syntax only',
          'Executing the technique it claims to catch (e.g. Atomic Red Team) and confirming the alert fires on the expected telemetry — then documenting what it will NOT catch',
          'A week of quiet in production with no alerts at all',
          'Approval from the SIEM vendor',
        ],
        answer: 1,
        explain: 'Validation means proving the detection fires against the real behavior (purple-style execution of the technique), and documenting known limitations — coverage claims without execution are assumptions. Quiet production proves nothing about the malicious path.',
        hint: 'The rule claims to catch a technique — go run that technique and watch.',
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
      {
        q: 'What distinguishes a purple-team exercise from a standard red-team engagement?',
        options: [
          'Purple exercises use more sophisticated malware than red teams',
          'Purple is transparent: red executes known techniques while blue observes live and measures detection — the output is measurement and fixes, not a breach report',
          'Purple exercises are only run by external consultancies',
          'Purple exercises skip execution and consist of tabletop discussion only',
        ],
        answer: 1,
        explain: 'The lesson\'s framing: red proves a breach is possible; purple runs known techniques transparently so blue can see, in real time, whether telemetry and detections fire — turning each technique into a measurement and a backlog item.',
        hint: 'One is a test of resilience done quietly; the other is a live measurement exercise with both sides watching.',
      },
      {
        q: 'A purple scorecard shows: technique executed, telemetry present, alert fired — but 36 hours after execution. What is the correct classification and follow-up?',
        options: [
          'Pass — an alert eventually firing satisfies the coverage claim',
          'Detected-but-late: coverage exists, latency does not — tune or re-architect the alert path so time-to-detect meets the incident\'s needs',
          'Fail — delete the detection and rewrite from scratch',
          'Reclassify the technique as out of scope',
        ],
        answer: 1,
        explain: 'Coverage and latency are separate properties. An alert that fires 36 hours later technically covers the technique but arrives after the adversary moved — the fix is detection latency engineering (streaming vs batch, correlation timing), documented on the scorecard.',
        hint: 'The scorecard separates two questions: did it fire, and how fast?',
      },
      {
        q: 'After a purple exercise produces 12 findings, what turns them into durable improvement?',
        options: [
          'Emailing the scorecard PDF to the whole company',
          'Triage each finding into an owned backlog: detection fixes, telemetry gaps, tuning — with priorities and retest dates, then re-run the failed techniques',
          'Filing all 12 as P2 tickets for the next budget cycle',
          'Re-running the same techniques weekly until numbers improve',
        ],
        answer: 1,
        explain: 'The exercise-to-backlog step is where purple pays: each finding becomes an owned engineering item (logic fix, new source, tuning) with a retest. Without the loop, exercises are theater — the lesson is explicit that the backlog and retest are the product.',
        hint: 'The exercise ends when its findings are fixed and PROVEN fixed — what closes that loop?',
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
      {
        q: 'During a major incident, why does the IC deliberately NOT run the technical workstreams personally?',
        options: [
          'Because ICs are never technical enough to contribute',
          'Because the IC\'s job is decisions, priorities, resourcing and communications — hands-on work tunnel-visions the one role whose judgment the whole response depends on',
          'Because legal forbids the IC from touching evidence',
          'Because the IC must remain the sole point of contact for the media',
        ],
        answer: 1,
        explain: 'The lesson is blunt: the IC who starts pulling timelines stops being the IC. Decisions, priorities, war-room structure and stakeholder communications demand an unburdened head — deep technical work belongs to named workstream leads.',
        hint: 'What breaks first when the decision-maker becomes a workstream?',
      },
      {
        q: 'Which war-room structure scales as an incident grows from two responders to twenty?',
        options: [
          'One shared chat where everyone posts findings in real time',
          'Named workstreams (forensics, containment, identity, comms) each with a lead reporting status to the IC on a fixed cadence, with a scribe maintaining the timeline',
          'Everyone reports directly to the CEO for speed',
          'A strict rule that only the IC may run queries',
        ],
        answer: 1,
        explain: 'Structure is how the war room scales: workstream leads own their lanes, report on cadence, and a scribe keeps the record so the IC holds the whole picture. Free-for-all chat and everyone-to-exec channels collapse exactly when size grows.',
        hint: 'Think about what information flow the IC needs at hour 12 versus hour 1.',
      },
      {
        q: 'What is the correct criterion for standing down a major incident?',
        options: [
          'When the malware warnings stop appearing in the EDR console',
          'When eradication and recovery validation are complete — persistence removed, credentials rotated, monitoring confirms no re-compromise — and lessons-learned is scheduled',
          'When the press cycle has passed',
          'When the business runs out of incident budget',
        ],
        answer: 1,
        explain: 'Standing down is an evidence-based decision: the re-entry paths are closed (persistence, credentials, entry vector), monitoring has validated no re-compromise, and the post-incident review is booked — not when alerts pause or attention moves on.',
        hint: 'The PICERL tail — recovery validated and lessons captured — is what ends the incident.',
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
      {
        q: 'Which pairing of insider exfiltration channel and its telemetry is correct?',
        options: [
          'Printing — logged by network flow records',
          'Cloud file sync — first-seen personal-sync applications plus abnormal upload volumes from the endpoint agent',
          'Screen photography — visible in proxy logs',
          'Bluetooth transfers — recorded in Windows Security event 4624',
        ],
        answer: 1,
        explain: 'Endpoint telemetry catches personal-cloud sync: first-seen sync apps, unusual upload bytes, archive-then-upload sequences. Printing leaves printer/spooler records (not flow), photography leaves no network trace at all, and 4624 is logon evidence, not Bluetooth.',
        hint: 'For each channel ask: which sensor physically sits where the data crosses?',
      },
      {
        q: 'The strongest insider-hunt baseline for a departing engineer is built from:',
        options: [
          'A public list of "suspicious" file extensions',
          'That engineer\'s own historical behavior — repos accessed, volumes touched, hours worked — against which deviations (new repos, bulk clones, off-hours access) become candidates',
          'The department\'s shared calendar entries',
          'A one-time scan of the file server for archive files',
        ],
        answer: 1,
        explain: 'Insider analytics compare the entity to itself: the lesson\'s hunt method is entity-specific baselines (what this person normally touches) with deviations flagged — not generic extension lists, which both over-fire and miss the quiet bulk-clone.',
        hint: 'Whose normal is the reference point in insider hunts?',
      },
      {
        q: 'Mid-investigation, HR asks the analyst to recommend whether the employee should be terminated. What is the correct position?',
        options: [
          'Recommend termination if the telemetry looks damning enough',
          'Decline the verdict: deliver factual findings with evidence and confidence levels — employment decisions belong to HR and legal, on the evidence, not the analyst',
          'Recommend termination only for executives, not for staff',
          'Refuse to answer in writing but say verbally it looks bad',
        ],
        answer: 1,
        explain: 'The lesson draws the line: analytics inform, employment decisions are made by HR/legal on the evidence package. Analysts who step into the verdict contaminate both the investigation and the due-process record.',
        hint: 'Separate what the telemetry can prove from who owns the consequence.',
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
      {
        q: 'Per the L1-queue calculus for choosing what to automate first, the best starter project is:',
        options: [
          'Auto-isolation of any host with two alerts in an hour',
          'Enrichment and context assembly (asset criticality, entity history, related alerts) on every new alert — high volume, low risk, massive triage-time savings',
          'Auto-closing of alerts from known scanner IPs',
          'Automated executive incident reporting',
        ],
        answer: 1,
        explain: 'Enrichment is the canonical first automation: it touches every alert, is read-only, and removes the mechanical lookup work that dominates L1 time. Destructive actions (isolation) and judgment calls (auto-closing) come much later, with guardrails.',
        hint: 'High volume + low blast radius + mechanical = the automation sweet spot.',
      },
      {
        q: 'Which pair of platform metrics best captures whether the SOC is improving, per the architecture lesson?',
        options: [
          'Number of SIEM dashboards and number of rules written',
          'MTTD and mean time-to-triage — how fast evil is seen and how fast humans actually engage it',
          'Total alerts generated and total alerts closed',
          'Uptime of the SIEM and count of integrated tools',
        ],
        answer: 1,
        explain: 'The metrics that matter are time-based: detection latency (MTTD) and engagement latency (time to triage). Volume metrics reward noise generation; uptime and tool counts say nothing about whether evil is seen and handled faster than last quarter.',
        hint: 'A SOC exists to shrink two clocks — which ones?',
      },
      {
        q: 'A SOAR playbook proposes auto-resetting any account with an impossible-travel alert. The architecture lesson\'s verdict?',
        options: [
          'Ship it — impossible travel is always an attacker',
          'Gate it: impossible travel has benign causes (travel, VPN exits); automation may pre-stage the action but a human approves — destructive identity actions need judgment and context',
          'Ship it but only at night when analysts are offline',
          'Automation may never touch identity at all',
        ],
        answer: 1,
        explain: 'SOAR is automation with a brain: mechanical, reversible, high-volume actions automate freely; disruptive actions with benign explanations (travel, VPN) get human approval. Auto-resetting sessions on a flying executive is the counterexample the lesson warns about.',
        hint: 'Classify the action by blast radius and false-positive cost, not by how easy it is to script.',
      },
    ],
  },
  {
    id: 'l3-11',
    questions: [
      {
        q: 'Two log sources disagree by 90 seconds about the same event. What is the forensically sound handling?',
        options: [
          'Average the two timestamps so the timeline is not biased toward either source',
          'Normalize both to a trusted reference (NTP health, source clock offset), record the offset, and keep both raw times in the timeline with the correction noted',
          'Prefer whichever source is newer — new infrastructure has better clocks',
          'Drop both events; disagreement makes the evidence inadmissible',
        ],
        answer: 1,
        explain: 'Clock skew is normalized against a reference, documented per source, and never averaged — averaging invents a time that no machine observed. Honest timelines carry corrected times plus the raw values and the method.',
        hint: 'The lesson\'s rule: normalize, record the offset — and never do which arithmetic?',
      },
      {
        q: 'A dozen workstations reach the internet exclusively through one NAT device, and the abuse report names your public egress IP. What does this prove?',
        options: [
          'That all dozen workstations are compromised — they share the compromised egress',
          'That SOME host behind the NAT initiated the traffic; per-host attribution needs source-side logs (proxy, endpoint, flow with pre-NAT addresses) before any host is named',
          'That the NAT device itself is the attacker',
          'Nothing — NAT destroys all evidence and the case is closed',
        ],
        answer: 1,
        explain: 'Shared egress destroys attribution, not the case: the post-NAT log names the company, not the host. The lesson\'s NAT attribution trap is resolved by joining pre-NAT evidence — proxy, endpoint, flow — before naming any machine.',
        hint: 'One public IP, many hosts: which logs know which INTERNAL machine made the connection?',
      },
      {
        q: 'A critical alert\'s source is a legacy appliance known to clock-drift and drop events under load. How should its evidence be weighted?',
        options: [
          'Weight it like any other source — log data is log data',
          'Down-weight confidence and corroborate from independent sources before acting; source reliability (drift, drops, blind spots) is part of evidence evaluation',
          'Exclude it from the timeline entirely because legacy sources are always wrong',
          'Promote it — rare sources are more trustworthy because fewer tools write them',
        ],
        answer: 1,
        explain: 'Log-source reliability is an explicit input: a source with known drift and loss shapes confidence, not truth value. The event still enters the timeline, but conclusions that rest solely on it get corroboration before they drive response.',
        hint: 'Evidence evaluation grades the WITNESS, not just the statement.',
      },
      {
        q: 'Two witnesses conflict: the EDR shows the malware executed at 02:14; the file system shows the payload created at 02:41. Soundest interpretation?',
        options: [
          'Trust the EDR — kernel telemetry outranks filesystem timestamps',
          'Treat execution-before-creation as a hypothesis generator (timestomping, timezone/skew, staged payload), then resolve with independent artifacts (USN ordering, memory, other hosts)',
          'Trust the filesystem — write times are immutable',
          'Report the average: the event happened at 02:27',
        ],
        answer: 1,
        explain: 'Conflicting evidence is analysis material, not a coin flip: the contradiction itself suggests specific mechanisms (timestomping, clock skew, a staged second stage) and each has an independent artifact that can decide it. "Kernel always wins" is a bias, not a method.',
        hint: 'What MECHANISMS make execution appear earlier than creation — and which artifact separates them?',
      },
      {
        q: 'Leadership asks "are we safe?" at hour six of an open investigation. The soundest stakeholder communication:',
        options: [
          '"Yes — containment is underway and we see no further malicious activity"',
          '"Here is what we know with confidence, what we do not yet know, what we are doing next, and when the next update lands — decisions you owe: approve containment X and legal notification review"',
          '"No comment until the final report is signed"',
          '"Probably safe, subject to our standard legal disclaimers"',
        ],
        answer: 1,
        explain: 'The lesson\'s bar: findings with confidence levels, explicit unknowns, next actions with times, and the decisions leadership owes right now. False reassurance and stonewalling both destroy the decision-making the incident needs.',
        hint: 'Stakeholders need decisions, not hedging — and one of those decisions is theirs to make.',
      },
    ],
  },
  {
    id: 'l3-12',
    questions: [
      {
        q: 'A vendor feed rates its own reporting "high confidence" with no primary evidence attached. Per Admiralty-style grading, how is this handled?',
        options: [
          'Accept it — the vendor is the source of record for its own reporting',
          'Grade the claim on source reliability and information credibility yourself (e.g. B2): vendor self-assurance is not evidence, and ungraded claims do not drive response',
          'Reject it entirely — commercial feeds are never usable',
          'Average the vendor\'s confidence with your analyst instinct into a final score',
        ],
        answer: 1,
        explain: 'Admiralty-style grading evaluates the SOURCE (reliability A–F) and the INFORMATION (credibility 1–6) independently; "high confidence" marketing language grades neither. The analyst grades, then decides what the claim may cost.',
        hint: 'Rate claims, not vendors — the two axes are separate on purpose.',
      },
      {
        q: 'Which indicator class carries the LONGEST useful life for detection?',
        options: [
          'File hashes of the malware dropper',
          'Behavioral/TTP signatures — the procedure the actor uses, e.g. service creation from user-writable paths',
          'The C2 IP address in today\'s report',
          'The malware family\'s current version number',
        ],
        answer: 1,
        explain: 'The indicator half-life ranks hashes and IPs in days and TTPs in years — recompiling and infrastructure rotation are cheap, changing procedures is expensive. Detection and hunting invest at the durable layer.',
        hint: 'Half-life is about what it COSTS the attacker to change it.',
      },
      {
        q: 'Intel claim: "Actor X uses scheduled tasks for persistence." What converts this into a testable hypothesis?',
        options: [
          '"Search the SIEM for scheduled tasks"',
          '"Do we see service/task creation events where the creating process is suspicious and the task points to user-writable paths, within the last 30 days?" — scoped, queryable, falsifiable',
          '"Actor X is probably in our network right now"',
          '"Ask the vendor for more indicators and wait"',
        ],
        answer: 1,
        explain: 'A testable hypothesis names the behavior precisely enough to be a query over named telemetry with a defined window — and can be refuted by results. Vague restatements and waiting loops are how intel reports die in inboxes.',
        hint: 'If you cannot write the query, the hypothesis is not finished.',
      },
      {
        q: 'Hypothesis: "data staged to an archive before upload." Which data source is the RIGHT first choice?',
        options: [
          'Firewall logs — they will show the upload session',
          'Endpoint telemetry — process and file events (archive creation, then sync-client execution) prove the staging sequence the hypothesis describes',
          'DHCP logs — to identify the host\'s address history',
          'NetFlow — because byte counts prove staging',
        ],
        answer: 1,
        explain: 'Source selection follows the hypothesis: staging is a FILE and PROCESS story, so endpoint telemetry leads; network sources corroborate the later upload. Firewall and flow see the result, not the staging behavior the hypothesis claims.',
        hint: 'Match the source to the BEHAVIOR in the hypothesis, not to its aftermath.',
      },
      {
        q: 'After an investigation, evidence maps to ATT&CK T1053.005 (scheduled task) and T1071.001 (web C2). What does the mapping actually buy the program?',
        options: [
          'It proves attribution to the named actor',
          'It converts case findings into shared language — coverage checks, hunt seeds and detection requirements keyed to a framework others can consume',
          'It replaces the need for a written incident report',
          'It guarantees the same actor is scored in the next incident',
        ],
        answer: 1,
        explain: 'ATT&CK mapping is the bridge from one case to the program: technique-level findings feed coverage matrices, hunt queues and detection backlog in a language other teams read. Attribution and report-writing are separate products.',
        hint: 'The mapping is for the PROGRAM after the case — what does it feed?',
      },
    ],
  },
  {
    id: 'l3-13',
    questions: [
      {
        q: 'A process chain shows cscript.exe → wscript.exe → cmd.exe → certutil -urlcache. Which property of this chain is the hunt-relevant signal?',
        options: [
          'The chain is deep, so it must be malicious',
          'A scripting host spawning a shell that then reaches for a download utility — a security-relevant verb sequence worth investigating regardless of file signatures',
          'The use of legacy script interpreters, which are deprecated',
          'The alphabetical order of the process names',
        ],
        answer: 1,
        explain: 'Process-chain hunting looks for depth PLUS security-relevant verbs (download, execute, credential access) in the sequence. Depth alone fires on legitimate build tooling; the script→shell→download grammar is the signal — and its benign lookalikes (software installers) are the comparison set.',
        hint: 'Which verbs, in which order, does the lesson flag in a chain?',
      },
      {
        q: 'Persistence hunting across autorun classes means:',
        options: [
          'Checking only the HKCU Run key, where most malware writes',
          'Sweeping the classes with fresh entries — Run/RunOnce keys, scheduled tasks, services, WMI subscriptions, COM objects — and comparing each new item against known-good baselines',
          'Running a single antivirus scan and recording the result',
          'Only inspecting items with invalid digital signatures',
        ],
        answer: 1,
        explain: 'Persistence lives across an autorun ecology, not one key: the hunt enumerates the classes that survive reboot, ranks NEW or modified entries, and adjudicates against baselines. Signature status alone misses stolen-cert malware; single-key checks miss the rest.',
        hint: 'The lesson\'s phrase is "across the autorun classes" — plural, compared against what?',
      },
      {
        q: 'Why is Sysmon Event 4104 (PowerShell script block logging) disproportionately valuable for hunting?',
        options: [
          'It logs every PowerShell command ever run on the host since installation',
          'It captures deobfuscated script BLOCKS at execution time — revealing what obfuscated one-liners actually do, which process command lines hide',
          'It encrypts PowerShell traffic for later analysis',
          'It prevents PowerShell from running unless signed',
        ],
        answer: 1,
        explain: '4104 records the resolved script block — the payload AFTER deobfuscation — so heavily encoded download-cradles and in-memory execution become searchable text. Command lines alone show the wrapper, not the behavior.',
        hint: 'Its superpower is seeing through one specific attacker trick — which one?',
      },
      {
        q: 'Which pattern is the strongest credential-access hunting candidate on endpoints?',
        options: [
          'svchost.exe reading its own service configuration',
          'An unsigned process opening LSASS with PROCESS_VM_READ — the classic dump behavior (mimikatz-class), rare in legitimate software',
          'Notepad.exe creating a temp file during document editing',
          'A backup agent reading the SYSTEM registry hive during its scheduled window',
        ],
        answer: 1,
        explain: 'LSASS access with read-memory rights from an unusual process is the credential-dump signature; the lesson pairs it with benign lookalikes (AV, EDR, backup tooling do touch LSASS) so the hunt compares against a documented allowlist instead of firing on all access.',
        hint: 'Credential dumping has ONE required behavior — which process memory does it need?',
      },
      {
        q: 'A scheduled task runs a signed binary from C:\Windows\Temp hourly. What is the correct analytical move?',  
        options: [
          'Mark benign — the binary is signed',
          'Treat as a candidate: signed binaries run from user-writable/temp paths are a known abuse pattern (DLL sideloading, proxy execution) — adjudicate with baseline, hash reputation and the task creator',
          'Mark malicious — nothing legitimate runs from Temp',
          'Ignore scheduled tasks entirely; they are legacy technology',
        ],
        answer: 1,
        explain: 'The lesson\'s benign-versus-malicious comparison lives exactly here: signature proves publisher, not location. Signed-in-Temp is the classic sideloading shape — candidates are adjudicated by baselining the task\'s history, the binary\'s reputation and who created it.',
        hint: 'Neither "signed = safe" nor "temp = evil" — what comparison decides it?',
      },
    ],
  },
  {
    id: 'l3-14',
    questions: [
      {
        q: 'Event 4624 with Logon Type 3 followed, on the same source host, by Logon Type 10 two minutes later suggests:',
        options: [
          'A user printing to a network printer',
          'Network authentication (SMB/pipe) followed by an interactive-remote session (RDP) — a lateral-movement progression worth confirming with the account\'s role and the target\'s exposure',
          'A normal workstation boot sequence',
          'Nothing — types 3 and 10 cannot appear for the same account',
        ],
        answer: 1,
        explain: 'Logon types tell the SHAPE of access: type 3 is network-level (shares, pipes, WinRM transports), type 10 is RDP. The 3→10 progression on one source/target pair is the classic "reach, then take over" lateral pattern — benign for admins, a candidate everywhere else.',
        hint: 'What does each logon TYPE physically mean, and what sequence do attackers need?',
      },
      {
        q: 'DC logs show one service account requesting TGS tickets for 40 distinct SPNs within a minute. What is this and what is the response?',
        options: [
          'Normal service-to-service traffic for a busy backend',
          'Kerberoasting: bulk TGS requests to crack offline — respond by isolating the source, rotating the targeted service accounts\' passwords, and checking for subsequent use of cracked accounts',
          'A time-sync anomaly to report to NTP operations',
          'Password spraying — respond by enabling MFA on all accounts',
        ],
        answer: 1,
        explain: 'Kerberoasting is bulk ticket acquisition for offline cracking: many SPNs, one requester, short window. Response is containment (source), credential rotation (targeted accounts), and follow-on detection — because cracked service accounts become the next logins.',
        hint: 'A ticket request is normally for ONE service — what does "dozens of SPNs, one account" mean?',
      },
      {
        q: 'A dormant-for-18-months admin account authenticates successfully from a new subnet, then queries LDAP for domain admin group members. Why is this pair stronger than either event alone?',
        options: [
          'Because 18 months is a suspiciously specific number',
          'Because reactivation PLUS reconnaissance is the reactivation-then-enumerate chain — each event alone has benign explanations, together they form the abuse sequence with escalation intent',
          'Because LDAP queries are always malicious',
          'Because admin accounts should never authenticate at all',
        ],
        answer: 1,
        explain: 'Identity hunting chains behaviors: dormancy broken (candidate), followed by privileged-group enumeration (intent). Admins authenticate and LDAP happens constantly — the correlation across events, entity and time is what makes this a hunt hit.',
        hint: 'Each half has a benign twin; what sequence do the halves form together?',
      },
      {
        q: 'Which evidence pair best corroborates pass-the-hash on a target host?',
        options: [
          'A firewall ALLOW log and a DHCP lease',
          '4624 logon type 9 (NewCredentials) or NTLM authentication with no corresponding interactive logon, correlated with the source host running a known dumping tool beforehand',
          'The user\'s out-of-office reply and a calendar entry',
          'A failed logon burst followed by a lockout event',
        ],
        answer: 1,
        explain: 'PtH authenticates WITHOUT a normal interactive session: type 9 / NTLM network logons appearing after credential-dump behavior on the source is the correlation the lesson builds. Firewall and DHCP logs place hosts; they cannot describe authentication mechanics.',
        hint: 'The theft happened on the SOURCE host — what must you see on both sides?',
      },
      {
        q: 'Why do identity analysts prefer hunting on (account × host × time) triples rather than single-host or single-account views?',
        options: [
          'Because triples compress better in storage',
          'Because lateral movement is a RELATION — the same account appearing across unexpected host pairs in a short window is the pattern; single-entity views cannot express "unexpected pair"',
          'Because SIEM licenses are priced per triple',
          'Because hosts and accounts never behave normally in triples',
        ],
        answer: 1,
        explain: 'Lateral movement is by definition a relationship between entities. The (account × host × time) join surfaces impossible or novel pairs — the analyst\'s real question "why does THIS account touch THESE hosts now?" — which neither entity\'s solo timeline can show.',
        hint: 'The behavior being hunted lives BETWEEN two entities — which view expresses that?',
      },
    ],
  },
  {
    id: 'l3-15',
    questions: [
      {
        q: 'A workstation issues DNS queries where the requested labels are long, high-entropy strings under one zone, several times per minute. Best next step?',
        options: [
          'Close as noise — developers query CDNs constantly',
          'Treat as a tunneling candidate: capture the responses (TXT/null record types are typical), check byte volumes, and pivot to the endpoint process issuing the queries',
          'Block the zone at the resolver and end the investigation',
          'Report it to the registrar as abuse',
        ],
        answer: 1,
        explain: 'High-entropy labels + regular cadence + one zone is the DNS-tunneling shape; corroboration is response record types (TXT/CNAME/null), session byte counts, and the endpoint process. Blocking without pivoting loses the compromised host.',
        hint: 'The query SHAPE says tunneling — what two corroborations does the lesson require?',
      },
      {
        q: 'Why is DoH (DNS over HTTPS) a hunting problem rather than just a privacy feature?',
        options: [
          'Because it is slower than recursive DNS',
          'Because it hides resolution from your logging resolvers — the names a host resolves survive only in egress/proxy logs, so visibility must be re-established there',
          'Because it only affects IPv6 networks',
          'Because DoH queries cannot be encrypted',
        ],
        answer: 1,
        explain: 'DoH moves resolution inside TLS to outside resolvers: your DNS logs go blind exactly where anomalies were cheapest to see. The lesson\'s response is architectural — force internal resolvers, or hunt the HTTPS sessions to known DoH endpoints in proxy/egress telemetry.',
        hint: 'Ask what your DNS logging can no longer see, then where those facts went.',
      },
      {
        q: 'Beacon analytics compute interval regularity (CoV ≈ 0.04) for one host→destination pair. What does that value indicate?',
        options: [
          'Random human browsing — intervals are naturally irregular',
          'Machine-punctual callbacks: a low coefficient of variation means the interval is nearly constant — the beacon signature, worth endpoint correlation',
          'A packet-loss artifact on the sensor',
          'NTP synchronization from a misconfigured server',
        ],
        answer: 1,
        explain: 'CoV near zero = the sleep loop is fixed — machines are punctual, humans are bursty. The network finding says "this pair talks on a clock"; the confirm step is the endpoint (which process, spawned by whom), per the lesson\'s correlation discipline.',
        hint: 'Which number is close to zero only when a timer drives the connection?',
      },
      {
        q: 'A rare-destination analytic flags one workstation as the ONLY host in the estate contacting a freshly-registered domain. Sound adjudication?',
        options: [
          'Auto-block the domain; rarity plus newness is conclusive',
          'Investigate: pull the contacting process and session context on that host, grade the domain (registration age, hosting, TLS cert), then either escalate with the chain or document the benign owner (new SaaS rollout)',
          'Wait for more hosts to contact it before acting',
          'Whitelist the domain — new domains are usually new SaaS',
        ],
        answer: 1,
        explain: 'Rarity + freshness is a high-value candidate, not a verdict: the lesson\'s flow is endpoint context (process, user, timing) plus infrastructure grading, resolving either as a documented benign deployment or an escalation with the full chain attached.',
        hint: 'Two signals, still zero verdicts — what adjudicates the candidate?',
      },
      {
        q: 'Which pattern best describes "low-and-slow" C2 that survives interval-regularity analytics?',
        options: [
          'Callbacks every 30 seconds to one IP',
          'Long sleep cycles with randomized jitter (hours between callbacks, irregular intervals) — caught instead by long-horizon rare-pair and first-seen analytics, not interval math',
          'Bursts of 10,000 connections in one second',
          'Broadcast traffic confined to the local subnet',
        ],
        answer: 1,
        explain: 'Low-and-slow defeats periodicity detection by design: long randomized sleeps keep CoV high and volume invisible. The counter-analytics are temporal breadth — rare destinations over weeks, first-seen pairs, long-tail session counts — the lesson\'s long-tail section.',
        hint: 'If the attacker randomizes timing, which OTHER property still makes them visible?',
      },
    ],
  },
  {
    id: 'l3-16',
    questions: [
      {
        q: 'Which pair maps SPL to its KQL equivalent correctly?',
        options: [
          'stats count by host ↔ summarize count() by host',
          'join ↔ union, with identical semantics and performance in both languages',
          'earliest=-24h ↔ between ago(24h) .. now() only in Sentinel, never in Defender',
          'eval ↔ render, both being visualization commands',
        ],
        answer: 0,
        explain: 'The aggregation verbs pair as stats ↔ summarize with the same grouping semantics. Join/union differ substantially in semantics and cost, time modifiers exist in both languages, and eval/render are different command families entirely.',
        hint: 'Both languages aggregate before display — which verbs do that job?',
      },
      {
        q: 'A hunt query needs "the last 7 days, indexed field first, aggregated early." Which pattern is correct in BOTH languages?',
        options: [
          'Pull all fields with wildcard selects, filter by time at the end, then aggregate',
          'Bind time first (earliest=-7d / ago(7d)), filter on indexed columns (host, event_id), then stats/summarize before any join or expansion',
          'Use subqueries recursively so each row is checked individually',
          'Aggregate first over all history, then filter time to reduce false positives',
        ],
        answer: 1,
        explain: 'The lesson\'s optimization discipline is identical in SPL and KQL: earliest/ago time bounds first, indexed-field filters next, aggregation early so late-stage joins run on small candidate sets. Late filtering and full-history aggregation are the anti-patterns.',
        hint: 'Cheapest-first: what shrinks the row count BEFORE the expensive stage?',
      },
      {
        q: 'A paired-pattern beacon query in SPL: bucket _time into 5m, stats count, stdev, avg per src-dest, then eval CoV = stdev/avg. What is the KQL shape of the same query?',
        options: [
          'KQL cannot express this — coefficient of variation requires Python',
          'Summarize count, stdev, avg by bin(TimeGenerated, 5m), SourceIP, DestIP, then extend CoV = stdev_avg/avg_count — the same stages with different verbs',
          'A single mv-expand over all events with no aggregation',
          'renders timechart with a built-in beacon detector flag',
        ],
        answer: 1,
        explain: 'The lesson\'s paired patterns translate stage-for-stage: bin ↔ bucket for the window, summarize ↔ stats for aggregation, extend ↔ eval for the derived CoV field. The languages differ in verbs, not in analytical structure.',
        hint: 'Same three stages — window, aggregate, derive — only the verbs change.',
      },
      {
        q: 'Why does a stats/summarize join on the pair (user, host) over a 24h window outperform a raw event join in both languages?',
        options: [
          'Because aggregated tables are stored on faster disks',
          'Because the join cardinality drops from millions of raw events to thousands of entity-pairs — join cost scales with candidate count, and aggregation collapses the candidate set before the join',
          'Because raw event joins are forbidden by both engines',
          'Because it converts the query into a real-time alert',
        ],
        answer: 1,
        explain: 'Join expense is driven by candidate cardinality: aggregating to (user, host) pairs first turns a multi-million-row match into thousands of rows. This is the lesson\'s cardinality principle, identical in SPL and KQL.',
        hint: 'The join cost tracks one number — which one?',
      },
      {
        q: 'Which limitation is TRUE of both SPL and KQL per the lesson?',
        options: [
          'Neither can aggregate data',
          'Both are bounded by the telemetry they query — a missing log source or retention window makes the most elegant query silently answer a smaller question',
          'Neither supports regular expressions',
          'Both run only on the vendor\'s hardware, never in the cloud',
        ],
        answer: 1,
        explain: 'The lesson\'s closing honesty: query languages are downstream of telemetry. Missing sources, retention limits and field-extraction gaps silently narrow what any query can prove — which is why data-source requirements are first-class hunt outputs.',
        hint: 'What do BOTH languages share as a hard ceiling regardless of syntax skill?',
      },
    ],
  },
]

/** Rewind quizzes — 5 questions per module (SOC-301), aligned to module scope. */
export const L3_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    // covers l3-11 + l3-08 (advanced incident analysis + major incident command)
    id: 'soc301-m1',
    questions: [
      {
        q: 'A multi-host timeline shows the intrusion starting 4 hours earlier on one host than everywhere else. Which check resolves it fastest?',
        options: [
          'Declare the early host the patient zero and proceed',
          'Compare the two sources\' clock health (NTP sync, known drift) and normalize before concluding sequence',
          'Delete the outlier event as a sensor error',
          'Report the incident started at the earliest time seen across all hosts',
        ],
        answer: 1,
        explain: 'Sequence conclusions die on clock skew: the first move is verifying and normalizing each source\'s clock against a reference, then re-reading the timeline. The lesson\'s rule — normalize, record offsets, never average — exists precisely for this fork.',
        hint: 'Before trusting ANY timeline, check the health of what? ',
      },
      {
        q: 'Hour two of a ransomware incident: the IC proposes wiping three file servers tonight. The soundest decision process is:',
        options: [
          'Approve — wiping is always faster than forensics',
          'Weigh containment speed against evidence loss and business recovery: confirm backups exist offline, capture volatile evidence first, and get the decision recorded with dissent noted',
          'Refuse — evidence preservation always outranks recovery',
          'Delegate the wipe decision to the storage administrator',
        ],
        answer: 2,
        explain: 'Major-incident decisions balance three goods — containment speed, evidence integrity, business recovery — under explicit risk acceptance. Volatile evidence is captured before destructive action, backups verified BEFORE the wipe, and the decision documented.',
        hint: 'The trade is speed vs evidence vs business — and one prerequisite must be verified before any wipe.',
      },
      {
        q: 'Which IC behavior does the incident-command lesson flag as the classic failure mode?',
        options: [
          'Communicating with stakeholders too often',
          'Diving into the technical workstreams personally and abandoning decision-making, priorities and communications',
          'Keeping a written scribe record',
          'Escalating to executives early',
        ],
        answer: 1,
        explain: 'The IC who starts pulling timelines stops doing the IC\'s job — decisions, priorities, resourcing, comms — and the response loses its coordinator exactly when pressure peaks. Technical depth belongs to workstream leads.',
        hint: 'The strongest analyst on staff is often the WORST person to hold this role — why?',
      },
      {
        q: 'A stakeholder demands "just tell me if we are breached." The response that meets the lesson\'s communication standard:',
        options: [
          '"Yes" or "No" — leadership needs binary answers',
          'Confidence-graded findings, named unknowns, next update time, and the specific decisions owed by leadership right now',
          'A promise of a full report in two weeks',
          'A copy of the raw SIEM queries run so far',
        ],
        answer: 1,
        explain: 'Incident-speed communication is structured uncertainty: what is known (with confidence), what is not, when the next update comes, and which decisions leadership must make now. Binary oversimplification and report-stonewalling both fail the standard.',
        hint: 'Two-way contract: what YOU still owe them, and what THEY owe the response.',
      },
      {
        q: 'Two evidence sources conflict on WHEN credentials were used. Per the conflicting-evidence method, the analyst first:',
        options: [
          'Picks the more severe interpretation for the report',
          'Lists the mechanisms that could produce the contradiction (skew, timestomping, staged artifacts) and selects artifacts that discriminate between them',
          'Reports both times side by side without analysis',
          'Escalates to the vendor of each logging product',
        ],
        answer: 1,
        explain: 'Conflicts are hypothesis generators: enumerate the mechanisms that produce this exact contradiction, then find the independent artifact that separates them (USN ordering, memory, remote-source corroboration). Severity preference and fence-sitting are both analytic failures.',
        hint: 'A contradiction is not noise — it is a shortlist of what?',
      },
    ],
  },
  {
    // covers l3-12 + l3-05 (intel evaluation & hypotheses + APT tracking)
    id: 'soc301-m2',
    questions: [
      {
        q: 'New reporting claims an actor targets your sector, with infrastructure and TTPs described. Before hunting on it, the disciplined first step:',
        options: [
          'Sweep the estate for every indicator in the report',
          'Grade the reporting (source reliability, evidence quality) and convert its behavioral claims into testable, telemetry-scoped hypotheses',
          'Brief executives so they can authorize a hunt',
          'Wait two weeks for other vendors to corroborate',
        ],
        answer: 1,
        explain: 'The intel-evaluation sequence: grade before you spend (Admiralty-style), then operationalize the DURABLE layer — behaviors — as falsifiable queries. Indicator sweeps alone burn the short half-life value and skip the durable layer.',
        hint: 'Two steps: grade the CLAIM, then convert behavior into what?',
      },
      {
        q: 'Why does a two-week-old C2 IP from a campaign report deserve less hunt time than the report\'s TTP descriptions?',
        options: [
          'IPs are harder to search than text descriptions',
          'Indicator half-life: infrastructure rotates in days while procedures persist — hunt budget follows the durable layer',
          'IP addresses are legally protected data in most jurisdictions',
          'TTP descriptions are always longer and therefore more informative',
        ],
        answer: 1,
        explain: 'The pyramid of pain quantifies attacker change-cost: rotating an IP is free, changing tradecraft is expensive. Two weeks of decay makes infrastructure stale while procedure-level claims stay testable and detection-relevant.',
        hint: 'What does it COST the attacker to change each artifact class?',
      },
      {
        q: 'Which formulation is a testable hypothesis?',
        options: [
          'Actor X is sophisticated and probably present in our network',
          'Between Mar 1-31, do service-create events exist where ImagePath points to user-writable paths and the creator is not a deployment tool?',
          'We should look for anything unusual in authentication logs',
          'Our detection coverage for Actor X is probably adequate',
        ],
        answer: 1,
        explain: 'A testable hypothesis is scoped (time), behavioral (named events and conditions), and falsifiable (a query can refute it). Vague suspicion and coverage feelings are not hypotheses — they are moods with log access.',
        hint: 'Three properties: scoped in time, expressible as a query, and refutable by results.',
      },
      {
        q: 'APT tracking clusters activity across months. Which axis survives an attacker\'s tooling refresh best?',
        options: [
          'File hashes of the implant',
          'Operational patterns — procedure sequences, infrastructure procurement habits, timing profiles',
          'The exact build path embedded in the current sample',
          'The victim\'s industry vertical',
        ],
        answer: 1,
        explain: 'Campaign tracking runs on the pain pyramid: hashes die at recompile, build paths at re-release, but procedural and infrastructure habits (how they stage, where they host, when they operate) persist across tool generations — the clustering backbone.',
        hint: 'The attacker recompiles freely. What CAN they not cheaply change?',
      },
      {
        q: 'Case evidence maps to T1053.005 and T1071.001. The operationally correct use of that mapping:',
        options: [
          'Publish attribution to the actor\'s country of origin',
          'Feed program-level coverage: check which detections and data sources cover those techniques, and open gaps as requirements',
          'File the case under the highest-numbered technique',
          'Replace the incident report with the ATT&CK IDs',
        ],
        answer: 1,
        explain: 'ATT&CK mapping converts one case into program currency: coverage checks, hunt seeds and detection requirements keyed to shared technique IDs. Attribution and reporting are separate products with separate standards.',
        hint: 'The IDs are a bridge — from one case to what program asset?',
      },
    ],
  },
  {
    // covers l3-01 + l3-02 (hunting methodology + query craft)
    id: 'soc301-m3',
    questions: [
      {
        q: 'A hunt for malicious service creation runs clean for a week. The disposition that makes the team smarter:',
        options: [
          'Close it silently — clean hunts waste time',
          'Document the benign explanations found (SCCM, installers), tune the query, and record documented absence with confidence — one of the three legitimate hunt wins',
          'Re-run it weekly until something fires',
          'Delete the query so nobody re-runs a failed hunt',
        ],
        answer: 1,
        explain: 'Hunting yields three durable outcomes: a detection, a data-source requirement, or documented absence. Benign explanations tune precision, and the documented record is what the next hunt inherits — silent closure throws all of it away.',
        hint: 'The methodology names exactly three wins — name the one that sounds like failure.',
      },
      {
        q: 'Which hypothesis sources does the methodology lesson name as the two canonical families?',
        options: [
          'Vendor marketing and conference talks',
          'Intelligence-led (actor TTPs from reporting) and situation-led (your own gaps, new assets, noticed anomalies)',
          'Executive requests and audit findings',
          'Machine-learning anomalies only',
        ],
        answer: 1,
        explain: 'Hypotheses come from outside-in (intel: actor behaviors worth testing for) and inside-out (situation: what changed in YOUR estate — new crown jewels, dark log sources, oddities worth one query). Mature programs run both on cadence.',
        hint: 'One family starts from reporting; the other starts from your own estate.',
      },
      {
        q: 'A rarity analytic flags a parent-child pair on 4 of 4,000 hosts. The methodological next step:',
        options: [
          'Escalate to IR — rarity is proximity to evil',
          'Inspect the four hosts for security-relevant verbs (network, credential, persistence) before classifying — rarity + verb is the real formula',
          'Suppress the pair fleet-wide as probable admin tooling',
          'Raise the rarity threshold so nothing fires below 10 hosts',
        ],
        answer: 1,
        explain: 'Rarity is a candidate generator, not a verdict: the lesson\'s sequence is rarity → verb inspection → classification. Suppression without inspection creates blind spots; escalation without inspection burns credibility.',
        hint: 'Rarity is half the formula — supply the other half.',
      },
      {
        q: 'An entity baseline for a service account tracks "processes it has ever launched." Which event class breaks this baseline loudest?',
        options: [
          'The account\'s routine daily batch job',
          'A first-time cmd.exe launch by the account — first-seen against a stable entity\'s own history is the high-signal class',
          'A seasonal increase in database queries at month-end',
          'Another account\'s logon failures',
        ],
        answer: 1,
        explain: 'First-seen analytics shine on stable entities: three years of identical behavior makes any genuine first a candidate. Seasonal volume shifts are z-score territory, and other entities\' failures are different entities\' evidence.',
        hint: 'Stable entity + genuine FIRST of anything = which analytic class fires?',
      },
      {
        q: 'Mid-hunt you discover the telemetry window needed does not exist (source dark for 6 of the 12 target months). The honest handling:',
        options: [
          'Run on what exists and report the hunt complete',
          'Narrow to the collected window, state the limitation explicitly, and file the data-source requirement as a hunt deliverable',
          'Substitute data from a different organization\'s benchmarks',
          'Restart the hunt when the source has accumulated a full 12 months',
        ],
        answer: 1,
        explain: 'Telemetry bounds every hunt: the answer to "what could we not see" is itself a finding — narrowed scope, stated limitation, coverage ticket. Silent window-shrinking or waiting cycles both waste the gap as information.',
        hint: 'The gap is not a dead end — it is one of the three hunt outcomes. Which?',
      },
    ],
  },
  {
    // covers l3-13 + l3-04 + l3-03 (endpoint hunting + malware analysis + forensics)
    id: 'soc301-m4',
    questions: [
      {
        q: 'Which process-chain shape is the endpoint-hunt candidate (benign lookalikes considered)?',
        options: [
          'explorer.exe → winword.exe → winword.exe',
          'winword.exe → powershell.exe -enc <base64> → certutil -urlcache http://…',
          'services.exe → svchost.exe → svchost.exe',
          'explorer.exe → notepad.exe → notepad.exe',
        ],
        answer: 1,
        explain: 'The hunt grammar: a document editor spawning an encoded script interpreter that then reaches a download utility — depth plus security-relevant verbs. The other chains are ordinary OS/system patterns; the candidate\'s adjudication compares against installer and deployment lookalikes.',
        hint: 'Which sequence contains a DOWNLOAD verb reached through a scripting host?',
      },
      {
        q: 'Persistence hunting ranks autorun entries. Which finding ranks highest priority?',
        options: [
          'A Run-key entry for the antivirus agent, present on every host since image time',
          'A scheduled task created three days ago pointing to an executable in a user-writable path, creator unknown',
          'A service for the print spooler',
          'A COM object registered by the OS baseline',
        ],
        answer: 1,
        explain: 'Autorun prioritization: NEW (recent creation) + unexplained (no deployment record) + user-writable target = the highest-persistence-risk shape. Baseline-present fleet-wide entries are adjudicated silently; the fresh-and-unknown task is the candidate.',
        hint: 'What two properties make an autorun entry interesting versus baseline noise?',
      },
      {
        q: 'Sysmon 4104 captures a script block that decodes to: (New-Object Net.WebClient).DownloadFile(...); IEX. Why does command-line telemetry alone miss this?',
        options: [
          'PowerShell does not log command lines at all',
          'The malicious behavior lives in the DECODED block executed in memory — command lines show only the encoded wrapper, while 4104 records the resolved block',
          '4104 only works on domain controllers',
          'The download happens over HTTPS which is encrypted'],
        answer: 1,
        explain: 'Obfuscated one-liners hide behavior in the wrapper; script block logging captures the deobfuscated payload at execution — the exact moment the behavior becomes text. Encryption of the downloaded content is irrelevant to this visibility gap.',
        hint: 'Where does the plaintext of an -encoded command first exist?',
      },
      {
        q: 'A sample presents ~7.9 entropy, few imports, randomized section names. The correct next analysis step:',
        options: [
          'Submit hashes to a reputation feed and close',
          'Detonate in a hardened sandbox / trace the unpacking stub to recover the real payload, then analyze THAT — packed samples must be unwrapped before behavioral conclusions',
          'Read the strings table and reconstruct behavior from it',
          'Sign it as benign since imports are minimal',
        ],
        answer: 1,
        explain: 'High entropy + minimal imports + randomized sections is the packer fingerprint: static strings are encrypted and imports are dynamically resolved. The analysis ladder\'s answer is unpacking (sandbox detonation with tracing, or manual unpacking) before any verdict.',
        hint: 'The visible file is the wrapping paper — where is the gift?',
      },
      {
        q: 'Which memory-forensics finding is the strongest injection evidence?',
        options: [
          'svchost.exe with only mapped-file RW regions',
          'An RWX region with no backing file inside a legitimate process, plus a thread starting at an unmapped address',
          'A large commit charge on the sqlservr process',
          'Pagefile fragmentation on a busy host',
        ],
        answer: 1,
        explain: 'malfind-class evidence: private executable memory (RWX) with no mapped file, and thread start addresses outside any mapped image — injected code\'s fingerprint. Legitimate processes occasionally map RWX, which is why the paired thread artifact matters.',
        hint: 'Two artifacts in one region: the protection bits and the thread start. Which combination screams injection?',
      },
    ],
  },
  {
    // covers l3-14 (identity abuse & lateral movement)
    id: 'soc301-m5',
    questions: [
      {
        q: 'Which 4624 logon-type sequence on one source→target pair is the classic lateral-movement progression?',
        options: [
          'Type 5 (service) twice',
          'Type 3 (network share/pipe) followed by Type 10 (RDP) within minutes',
          'Type 2 (interactive console) at boot time',
          'Type 7 (unlock) on the same workstation',
        ],
        answer: 1,
        explain: 'The 3→10 progression reads "reached the host over the network, then took a remote desktop session" — reach-then-own. Service and unlock logons are routine; interactive console logons at boot are normal; the pair on one source/target is the movement pattern.',
        hint: 'First they reach, then they sit down. Which two types are those?',
      },
      {
        q: 'DC logs: one account requests TGS tickets for 40 SPNs in 50 seconds. What is the sequence of correct responses?',
        options: [
          'Ignore — services request tickets constantly',
          'Treat as Kerberoasting: isolate the source, rotate the targeted service accounts\' credentials, then hunt for logons using any cracked account',
          'Enable account lockout on all service accounts',
          'Restart the KDC service to clear the ticket cache',
        ],
        answer: 1,
        explain: 'Bulk TGS from one requester is the Kerberoast signature: tickets are crackable offline, so response is source containment + credential rotation on TARGETS + follow-on detection for the cracked credentials\' first use. Lockouts and KDC restarts do not address the exposure.',
        hint: 'The damage happens OFFLINE after the requests — what must rotate, and what gets hunted next?',
      },
      {
        q: 'A dormant admin account activates from a new subnet and immediately enumerates privileged groups. Why is the PAIR the finding?',
        options: [
          'Because admin accounts must never log on',
          'Because each event has a benign twin (rotation projects, admins traveling), but reactivation-then-privilege-enumeration is the takeover sequence neither event proves alone',
          'Because LDAP enumeration is illegal',
          'Because new subnets indicate network changes'],
        answer: 1,
        explain: 'Identity hunting chains behaviors across entity and time: dormancy broken = candidate; privilege enumeration = intent; the pair = the abuse sequence. The lesson\'s correlation principle — single events have twins, sequences have fewer benign explanations.',
        hint: 'Which sequence would a departing-admin also follow — and where is the line?',
      },
      {
        q: 'Which evidence combination corroborates pass-the-hash rather than an interactive compromise?',
        options: [
          'A successful type 2 logon with the correct password in the audit trail',
          'NTLM/type-9 network logons with no corresponding interactive logon, on a source host that just ran a known LSASS-dump behavior',
          'A smart-card logon followed by a screen unlock',
          'An MFA push approval from the user\'s phone',
        ],
        answer: 1,
        explain: 'PtH authenticates with the hash and no password: type-9/NTLM network logons without any interactive session, sourced from a machine exhibiting dump behavior, is the pair. Interactive logons, smart cards and MFA approvals all imply the password path.',
        hint: 'The tell is an authentication WITHOUT the normal human session — which type, and what must the source host have just done?',
      },
      {
        q: 'The (account × host × time) join surfaces lateral movement better than per-entity views because:',
        options: [
          'It produces smaller result sets for storage',
          'Lateral movement is a RELATION between entities — unexpected account-host pairs in tight time windows are the pattern, invisible in either entity\'s solo timeline',
          'SIEMs charge per query, not per entity',
          'Accounts and hosts never correlate normally',
        ],
        answer: 1,
        explain: 'The behavior being hunted exists only in the RELATION: "this account on THIS host NOW" is unexpected pairwise, not per-entity. Solo timelines show normal activity; the join shows the abnormal edges of the entity graph.',
        hint: 'Where does the anomaly physically live — inside one entity, or between two?',
      },
    ],
  },
  {
    // covers l3-15 + l3-09 (network/C2 hunting + insider exfil)
    id: 'soc301-m6',
    questions: [
      {
        q: 'One workstation emits DNS queries with long high-entropy labels under one zone, ~4/minute, TXT-heavy responses. The hunt verdict process:',
        options: [
          'Close as developer behavior',
          'Confirm tunneling candidates by pivoting to the endpoint (issuing process) and session byte counts, then escalate with the full chain',
          'Block the zone and file no further action',
          'Ask the DNS admin whether the zone is legitimate',
        ],
        answer: 1,
        explain: 'Shape says candidate (entropy + cadence + TXT responses); confirmation needs the endpoint pivot — WHICH process issues the queries — plus volume evidence. Resolver-level blocking without the pivot leaves the compromised host unidentified.',
        hint: 'Network shape is half the proof. Where does the other half live?',
      },
      {
        q: 'Which CoV reading on a src-dest pair\'s connection intervals is the beacon signature?',
        options: [
          'CoV ≈ 2.1 — highly irregular, human-paced',
          'CoV ≈ 0.05 — nearly fixed intervals, machine-punctual callbacks',
          'CoV exactly 1.0 by definition of the metric',
          'CoV cannot be computed on network data'],
        answer: 1,
        explain: 'The lesson\'s threshold logic: humans burst (CoV well above 1), machines with sleep loops punctuate (CoV near 0). A near-zero CoV on one pair is the statistical beacon signature that earns an endpoint pivot.',
        hint: 'Machines keep time better than humans — which end of the scale is that?',
      },
      {
        q: 'A rare-destination hit: one host contacts a domain registered 6 days ago, hosted on a fresh ASN, valid new TLS cert. Before escalation, the required check:',
        options: [
          'None — the infrastructure grade is already conclusive',
          'The endpoint context: which process/user initiated the sessions, when, and with what payload sizes — infrastructure grading plus endpoint truth is the full adjudication',
          'Whether other SOCs also see the domain',
          'A WHOIS email to the registrant'],
        answer: 1,
        explain: 'Infrastructure grading (fresh registration, new hosting, new cert) makes the destination suspicious; the lesson\'s adjudication still requires the endpoint story — the process, user and session context that turns "suspicious destination" into a confirmed chain or a documented new-SaaS rollout.',
        'hint': 'Suspicious WHERE is proven; suspicious WHO/WHAT needs which other view?',
      },
      {
        q: 'Which insider exfiltration pattern does ENDPOINT telemetry catch that network DLP over TLS cannot?',
        options: [
          'Email to a competitor\'s mail server',
          'First-seen personal cloud-sync client plus an archive-then-upload sequence on the host — file/process events invisible to content-blind network controls',
          'Uploads to a corporate-approved SFTP',
          'DNS lookups of the company\'s own domain'],
        answer: 1,
        explain: 'TLS-blind network DLP sees bytes, not files; the endpoint sees the BEHAVIOR — new sync application, bulk archive creation, abnormal upload volumes. The lesson\'s channel/telemetry pairing puts file staging evidence on the host.',
        hint: 'Where does the archive get created — and which sensor sits there?',
      },
      {
        q: 'The insider-hunt baseline that produces the fewest false positives:',
        options: [
          'A generic list of suspicious file extensions fleet-wide',
          'The individual\'s own entity baseline — repos, volumes, hours — with deviations flagged against their own history',
          'The department\'s average activity levels',
          'A single full-file-server scan for archive files'],
        answer: 1,
        explain: 'Entity-specific baselines (the lesson\'s hunting method applied to insiders) compare a person to their own established behavior — deviations are meaningful because the denominator is that person\'s reality. Generic lists and department averages both drown in context-free hits.',
        hint: 'Compared to WHOM is the deviation actually abnormal?',
      },
    ],
  },
  {
    // covers l3-16 (SPL & KQL)
    id: 'soc301-m7',
    questions: [
      {
        q: 'Which SPL↔KQL verb pair is correctly matched for aggregation?',
        options: [
          'stats ↔ extend',
          'stats count by host ↔ summarize count() by host',
          'eval ↔ render',
          'where ↔ project',
        ],
        answer: 1,
        explain: 'stats and summarize are both the aggregation stage with equivalent grouping semantics. extend/project are field shaping, eval computes per-event expressions, render draws pictures — none of them aggregate.',
        hint: 'Both languages have ONE aggregation verb — pair it with its twin.',
      },
      {
        q: 'The time-bound + indexed-filter + early-aggregation order exists in both languages because:',
        options: [
          'It reads better in code review',
          'Row count is the cost driver — bounding time and filtering indexed columns shrinks the dataset BEFORE the expensive aggregation and join stages',
          'SIEMs bill per second of CPU',
          'Aggregation cannot run without time bounds',
        ],
        answer: 1,
        explain: 'The optimization discipline is engine-independent: cheapest reductions first. Time windows and indexed filters cut rows at near-zero cost; aggregation then collapses the rest before joins — running stages in any other order multiplies work for identical results.',
        hint: 'Every stage\'s cost scales with one property of its input. Which?',
      },
      {
        q: 'A beacon-hunt query computes per-pair interval statistics. The stage order in BOTH languages:',
        options: [
          'Join first, then bucket time, then compute CoV per raw event',
          'Bin the time (bucket / bin), aggregate counts per pair (stats / summarize), then derive CoV (eval / extend)',
          'Render a timechart and eyeball the periodicity',
          'Filter on destination port 443 only, then count total bytes'],
        answer: 1,
        explain: 'The paired-pattern structure: window (bucket/bin) → aggregate (stats/summarize) → derive (eval/extend). The same analytical skeleton in both languages — only the verbs differ — which is the lesson\'s central point about translating hunt queries.',
        hint: 'Three stages: window, aggregate, derive — map each to both languages.',
      },
      {
        q: 'Why aggregate (user, host) pairs BEFORE joining two log sources?',
        options: [
          'Aggregated tables are automatically cached',
          'Join cost scales with candidate cardinality — collapsing millions of raw events to thousands of pairs first shrinks the join by orders of magnitude',
          'Raw events cannot be joined in KQL',
          'It converts the join to a lookup'],
        answer: 1,
        explain: 'Cardinality is the join\'s price tag: (user, host) pairs reduce the candidate set from millions of rows to thousands of entities, making the join cheap and the result readable. This is the lesson\'s cardinality principle in one move.',
        hint: 'What number does a join\'s runtime track almost linearly?',
      },
      {
        q: 'Which limitation applies to the most skillfully written SPL or KQL?',
        options: [
          'Neither language can compute ratios like CoV',
          'Both are bounded by telemetry: missing sources, retention windows and extraction gaps silently narrow what any query can prove',
          'Neither supports case-insensitive matching',
          'Both refuse to query data older than 30 days'],
        answer: 1,
        explain: 'The lesson\'s closing honesty: query languages operate downstream of collection. No syntax rescues a dark log source or an expired retention window — which is why data-source requirements are first-class hunt outcomes in the methodology.',
        hint: 'What does the query sit ON TOP of, and what happens when that layer has holes?',
      },
    ],
  },
  {
    // covers l3-06 (detection engineering)
    id: 'soc301-m8',
    questions: [
      {
        q: 'The detection lifecycle\'s correct stage order:',
        options: [
          'Deploy → tune → hypothesize → document',
          'Hypothesis → telemetry selection → logic → test/validation → deployment → tuning/coverage maintenance',
          'Buy → deploy → forget',
          'Alert → investigate → write the rule afterward'],
        answer: 1,
        explain: 'Detections are products with a lifecycle: they start as hypotheses (from hunts/intel), select the telemetry that can prove them, encode logic, are validated by executing the technique, then deploy and enter tuning/coverage maintenance. Alert-first rule-writing is how coverage theater happens.',
        hint: 'Where does a detection START — the console, or an idea about adversary behavior?',
      },
      {
        q: 'Which telemetry choice best serves a hypothesis about "lsass dump via comsvcs.dll"?',
        options: [
          'Firewall logs, because dumping implies exfiltration',
          'Sysmon process access (Event 10) targeting lsass.exe with granted access masks, plus process creation for the loading command line',
          'DHCP logs to find the host\'s address',
          'Proxy logs to see where the dump was uploaded'],
        answer: 1,
        explain: 'Telemetry selection matches the hypothesis\'s mechanics: LSASS dump is a PROCESS-ACCESS story (handle request with read rights to lsass), which Sysmon 10 records. Network sources describe aftermath, not the access the hypothesis names.',
        hint: 'Which sensor physically SEES a process opening another process\'s memory?',
      },
      {
        q: 'A detection needs an exception for a legitimate deployment tool that matches the malicious shape. The engineering-correct exception:',
        options: [
          'Suppress all alerts from that rule for 30 days',
          'Scope the exception to the tool\'s specific identity (signer/path/account) and behavior, time-boxed if possible, documented as a known-benign exclusion',
          'Raise the alert threshold to 10 events',
          'Convert the rule to a report-only query'],
        answer: 1,
        explain: 'Exceptions are engineered artifacts: narrow identity (which binary/signer/account), the specific benign behavior, documentation and expiry where possible. Blanket suppression and threshold bumps preserve the noise while hiding the malicious path\'s coverage.',
        hint: 'The exception should fail CLOSED — if the tool is abused, what must still fire?',
      },
      {
        q: 'Before shipping, a detection for T1053.005 is validated by:',
        options: [
          'Code review by the SIEM admin',
          'Executing the technique (e.g. Atomic Red Team scheduled-task creation) and confirming the alert fires on expected telemetry, then documenting known blind spots',
          'Running it in production for a month and counting alerts',
          'Comparing it against a competitor\'s published rule'],
        answer: 1,
        explain: 'Validation is execution-based: run the technique the rule claims to catch, observe the alert on the expected telemetry, and document limitations. Production quiet proves nothing about the malicious path; code review proves syntax, not coverage.',
        hint: 'The rule makes a CLAIM about a technique — how is a claim tested?',
      },
      {
        q: 'Detection-as-code changes rule management primarily by:',
        options: [
          'Preventing analysts from writing rules',
          'Putting rules in version control with review, testing, staged deployment and rollback — making every change attributable and reversible',
          'Automatically tuning false positives with AI',
          'Converting rules to SQL'],
        answer: 1,
        explain: 'The as-code discipline is engineering hygiene applied to detections: git history, peer review, automated tests, staged rollout, rollback. The product is accountability and reversibility — not the elimination of analysts.',
        hint: 'What software engineering gives a rule that a console edit cannot?',
      },
    ],
  },
  {
    // covers l3-07 + l3-10 (purple teaming + SOC architecture/SOAR)
    id: 'soc301-m9',
    questions: [
      {
        q: 'A purple exercise finds: technique executed, telemetry present, alert fired 3 days later. The correct backlog item:',
        options: [
          'Mark the technique covered and move on',
          'Open a latency fix: move the detection path from batch to streaming / tighten correlation windows — coverage without latency misses the intrusion',
          'Delete the rule and rewrite it from scratch',
          'Reclassify the technique as undetectable'],
        answer: 1,
        explain: 'The scorecard separates coverage from latency; a 3-day alert is coverage that arrives after the adversary moved. The engineering fix targets the path speed (streaming vs batch, correlation timing) with a retest date.',
        hint: 'Two properties scored separately — which one failed here, and what kind of fix does it need?',
      },
      {
        q: 'Tuning a TTP detection that fires 199 benign / 1 malicious per day, all benign from one scanner product. The correct tuning:',
        options: [
          'Disable the rule — 199:1 is unsalvageable',
          'Exclude the scanner\'s documented identity/behavior narrowly, keeping every other path covered — then validate the malicious path still fires',
          'Raise severity to force people to look',
          'Widen the rule\'s logic so benign events no longer match'],
        answer: 1,
        explain: 'Precision tuning carves the documented benign path out narrowly (identity, process pair), preserving the rule\'s logic elsewhere — and the malicious path is re-validated after. Widening logic to exclude benign shapes is how true positives get lost.',
        hint: 'The benign traffic has a NAME — use it as the exclusion, not a logic change.',
      },
      {
        q: 'The first SOAR automation a new program should ship:',
        options: [
          'Auto-isolation of any host with 2 alerts in 1 hour',
          'Alert enrichment — asset criticality, entity history, related alerts assembled on every new alert (high volume, read-only, mechanical)',
          'Auto-closing alerts from known scanner IPs',
          'Automated executive incident summaries'],
        answer: 1,
        explain: 'The L1-queue calculus: automate what is high-volume, mechanical and low-blast-radius first. Enrichment touches every alert and risks nothing; isolation and auto-closing make destructive or judgment decisions the program has not yet earned.',
        hint: 'Rank candidate projects by volume, reversibility, and how much judgment they consume.',
      },
      {
        q: 'Which automation design respects the SOAR "automation with a brain" principle?',
        options: [
          'Auto-reset credentials on every impossible-travel alert',
          'Pre-stage the credential reset and queue it for one-click human approval, with the benign explanations (travel, VPN) surfaced alongside',
          'Never automate anything touching identity',
          'Auto-isolate any host the EDR flags, including on signature updates'],
        answer: 1,
        explain: 'Disruptive actions with benign explanations get human approval — automation prepares, humans decide. Impossible travel has innocent causes (flights, VPN exits); pre-staging keeps the speed benefit while the judgment stays with an analyst.',
        hint: 'What does automation PREPARE, and what does the human still OWN?',
      },
      {
        q: 'A hunt gap becomes a detection. Which maintenance loop keeps it honest over the next year?',
        options: [
          'None — shipped detections are permanent',
          'Periodic re-validation (purple retests), coverage-map updates when telemetry changes, and FP-tuning reviews — the detection is a product with a lifecycle, not a monument',
          'Rewriting it in a new language annually',
          'Waiting for users to complain about noise'],
        answer: 1,
        explain: 'The architecture lesson\'s closing loop: detections degrade as infrastructure and software evolve. Re-validation proves the logic still fires; coverage updates track telemetry reality; tuning reviews handle benign drift. Detection maintenance is a scheduled duty.',
        hint: 'What silently changes in your environment until an old rule stops being true?',
      },
    ],
  },
]

