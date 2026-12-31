// ============================================================
// CyberRange SOC — v31 Interview Room: L3 DEEP-DIVE BANK
// Tier 3 face-to-face panel. Hunting methodology, detection
// engineering, threat intel operationalization, malware
// analysis, C2/evasion tradecraft and program leadership —
// drawn from real-world threat-hunter and detection-engineer
// interview loops.
// ============================================================

import type { BankQuestion } from './interview-bank'

export const L3_BANK: BankQuestion[] = [
  /* ---------------- threat hunting ---------------- */
  {
    id: 'l3-hunt-001',
    level: 'L3',
    track: 'hunting',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Let us calibrate. What is threat hunting, and how is it fundamentally different from alert triage?',
    goodAnswer:
      'Hunting is the proactive, hypothesis-driven search for threats that existing detections missed — assuming compromise and looking for it — versus triage, which reactively works the alerts the tools already raised. The hunter works from a question — "if an attacker did X, what would it look like in our telemetry?" — and ends either with findings or with a documented negative result that still hardens the environment. Strong answers stress the loop: hunt findings become new detections or new telemetry requirements.',
    rubric: ['proactive', 'hypothesis', 'assume breach', 'missed', 'detection', 'question', 'telemetry', 'feedback', 'negative result'],
  },
  {
    id: 'l3-hunt-002',
    level: 'L3',
    track: 'hunting',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Describe your hunt methodology from idea to closure. What are the actual steps?',
    goodAnswer:
      'Trigger — intel, a technique, an anomaly, or a gap. Hypothesis — one falsifiable sentence about attacker behaviour and the telemetry that would betray it. Scope the data — which sources, what time window. Execute — query, stack, visualise. Analyze — separate benign baseline from true anomalies, and every hit gets validated, not assumed. Close — either an incident, a new detection, a tuning change, or a documented negative. Strong answers log the coverage: what we can and cannot currently see.',
    rubric: ['trigger', 'hypothesis', 'falsifiable', 'data', 'scope', 'query', 'stack', 'validate', 'closure', 'document', 'coverage'],
  },
  {
    id: 'l3-hunt-003',
    level: 'L3',
    track: 'hunting',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Explain the Pyramid of Pain. Why do I care where my indicator sits on it?',
    goodAnswer:
      'Bianco’s pyramid ranks indicators by attacker cost to change: hashes at the bottom — trivially different every build — then IP addresses, domain names, network artifacts, host artifacts, tools, up to TTPs at the apex. The higher you detect, the more expensive evasion becomes: blocking a hash costs the attacker a recompile, but detecting a tool’s behaviour costs them retraining. The point for a SOC: intel driven by atomic indicators at the base is cheap but perishable; detections anchored at the TTP level are durable.',
    rubric: ['pyramid', 'hash', 'ip', 'domain', 'artifact', 'tool', 'ttp', 'cost', 'change', 'durable', 'apex'],
    probe: 'Where does a Sigma rule keyed on a specific LOLBin command line sit on that pyramid — and how would you push it higher?',
  },
  {
    id: 'l3-hunt-004',
    level: 'L3',
    track: 'hunting',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'You have no specific intel — just a feeling something is wrong. What data-driven hunt do you run first, and why that one?',
    goodAnswer:
      'Stacking for rare combinations: rare parent-child process pairs, rare user-host pairs, rare service accounts logging on interactively, rare destinations per host. The method: group and count, then read the long tail from the bottom up — the rarest events are where both benign novelty and intrusion live. Strong answers pick the stack with the best signal-to-noise for their environment — e.g. service accounts running interactive processes is almost always finding-grade — and know their baseline well enough to recognize what "rare" hides.',
    rubric: ['stack', 'rare', 'count', 'group', 'long tail', 'parent', 'child', 'baseline', 'signal', 'noise', 'combination'],
  },
  {
    id: 'l3-hunt-005',
    level: 'L3',
    track: 'hunting',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Design a hunt for credential dumping on your estate. Hypothesis, data, queries, and what you expect the noise to look like.',
    goodAnswer:
      'Hypothesis: an attacker with admin rights dumps credentials using Mimikatz, comsvcs MiniDump, rundll32 or the secretdumps LSDiagnostics — visible as access to lsass.exe by unexpected processes. Data: Sysmon 10 — process access targeting lsass — plus 4688 command lines, EDR telemetry. Queries: process-access events where TargetImage ends lsass.exe and the source is not the AV or a whitelisted backup agent. Expected noise: legitimate credential and backup software touching lsass — hence an allowlist with a review cycle, plus the command-line variants for tool-based dumping. Findings feed a detection with a measured FP rate.',
    rubric: ['hypothesis', 'lsass', 'mimikatz', 'comsvcs', 'minidump', 'sysmon 10', 'process access', '4688', 'allowlist', 'noise', 'backup'],
  },

  /* ---------------- detection engineering ---------------- */
  {
    id: 'l3-de-001',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Straight question: what makes a detection good? Give me your criteria.',
    goodAnswer:
      'It detects the real behaviour with an acceptably low false-positive rate; it is precise about intent — distinguishing attack from admin work; it is tested against both known-true and known-benign datasets before release; it is documented — what it catches, what it deliberately does not; it is maintainable — versioned, owned, and reviewed; and its value is measurable — would we miss this technique without it? Strong answers add resilience: anchored in behaviour and context, not a fragile atomic indicator that dies in a week.',
    rubric: ['false positive', 'tested', 'benign', 'documented', 'owned', 'versioned', 'measurable', 'behaviour', 'context', 'maintainable'],
  },
  {
    id: 'l3-de-002',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What does detection-as-code mean to you in practice — not as a buzzword?',
    goodAnswer:
      'Detections live in version control, not click-ops in a console: rules written in a portable language like Sigma, peer-reviewed through pull requests, tested in CI against attack simulations and benign traffic, then deployed via pipeline, with every change traceable to a commit and an author. Rollback is a revert. It means the detection estate is auditable — you can answer "what changed last month and why" — and portable across SIEMs. Strong answers mention the hard part: keeping the pipeline honest with real test data, not green-marking everything.',
    rubric: ['version control', 'sigma', 'pull request', 'review', 'ci', 'test', 'pipeline', 'rollback', 'traceable', 'portable', 'audit'],
  },
  {
    id: 'l3-de-003',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'How do you measure and drive your detection coverage against MITRE ATT&CK?',
    goodAnswer:
      'Map every detection to the technique it covers — a living heatmap, not a one-time slide. Then work the gaps like a portfolio: prioritize by the likelihood and blast radius of each technique in YOUR environment — which techniques does our threat model actually feature — and by telemetry feasibility. Be honest about partial coverage: a noisy partial detection is a false sense of security. Validate with purple-team exercises so the heatmap reflects what fires, not what exists on paper. Strong answers name the metric they report: covered techniques per tactic, validated per quarter.',
    rubric: ['heatmap', 'map', 'technique', 'gap', 'prioritize', 'threat model', 'blast radius', 'telemetry', 'validate', 'purple team', 'honest'],
  },
  {
    id: 'l3-de-004',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'The SOC wants one of your detections turned off because it is noisy. Walk me through your response.',
    goodAnswer:
      'Never a silent toggle. First quantify: how many alerts, what FP rate, and group the FPs by root cause. Then decide with them: add context to kill the FP class, threshold it, or — if it truly has no signal — deprecate it with a written record of why and what technique is now uncovered. Check what the noise costs versus what a miss would cost, and whether the last real catch came from this rule. Then fix the feedback loop: FP triage tags should flow back to engineering automatically. Strong answers protect the analyst’s trust AND the coverage.',
    rubric: ['quantify', 'fp rate', 'root cause', 'context', 'threshold', 'deprecate', 'document', 'uncovered', 'feedback', 'cost of miss', 'collaborate'],
  },
  {
    id: 'l3-de-005',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Design a detection for LSASS access that fires at under five percent false positives. Constraints, signals, and what you accept missing.',
    goodAnswer:
      'Signals: Sysmon 10 process-access events targeting lsass.exe with read-memory access rights — the granted-access mask matters: 0x1010 reads are the dump signature. Constraints: AV, EDR, backup agents and credential software legitimately touch lsass — so the allowlist is the engineering: enumerate them, and alert on any NEW accessor rather than every access. Command-line context adds precision: comsvcs.dll MiniDump, rundll32 with odd exports, procdump without flags. What you accept missing: a custom tool from a signed, already-allowed vendor — mitigated by anomaly stacking on access volume. Then measure the FP rate on two weeks of production data before promising the number.',
    rubric: ['sysmon 10', 'lsass', 'granted access', '0x1010', 'read', 'allowlist', 'new accessor', 'command line', 'minidump', 'anomaly', 'measure', 'fp rate'],
  },
  {
    id: 'l3-de-006',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'How do you find your blind spots — the telemetry you do not actually have — before an attacker does?',
    goodAnswer:
      'Work the pipeline backwards from technique to sensor: for each priority technique, name the exact event that would betray it, then verify that event actually arrives — pipeline tests with canary data, not assumptions. Attack your own gaps with purple-team exercises and atomic tests, and treat every escaped detection as a telemetry finding first, logic second. Watch for the silent losses: agents silently unhealthy, log sources dropped for volume, parsers that mangle fields. Strong answers institutionalize it: a visible gap register with owners and deadlines, and a canary audit that runs continuously.',
    rubric: ['pipeline', 'backward', 'technique', 'sensor', 'verify', 'canary', 'purple team', 'atomic', 'escape', 'gap register', 'parser', 'silent'],
  },

  /* ---------------- threat intel ---------------- */
  {
    id: 'l3-intel-001',
    level: 'L3',
    track: 'intel',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Your IOC feed has fifty thousand indicators. How do you decide which ones are worth engineering against?',
    goodAnswer:
      'Triage by decay and confidence: atomic indicators age — an IP from last quarter’s campaign is likely dead; weight by report age, source reliability — the Admiralty scale — and whether the indicator is tied to an active actor targeting MY industry. Prioritize behavioural and composite indicators over pure atomics, per the Pyramid of Pain. Then make it operational: match-ready in the SIEM with expiry, so stale indicators retire automatically instead of rotting. Strong answers measure hit rate per feed and cut the feeds that never fire.',
    rubric: ['decay', 'age', 'confidence', 'reliability', 'admiralty', 'active', 'industry', 'pyramid', 'expiry', 'retire', 'hit rate', 'cut'],
  },
  {
    id: 'l3-intel-002',
    level: 'L3',
    track: 'intel',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'A vendor report lands with a new actor’s TTPs. Walk me through operationalizing it — what do you actually produce?',
    goodAnswer:
      'Extract the TTPs and map them to ATT&CK; for each, ask: do we have telemetry for it, a detection for it, and has that detection been tested against this actor’s specific flavour? Produce three artifacts: new or tuned detections where gaps exist; hunt hypotheses to check retroactively whether the actor is already inside — across the report’s stated campaign window; and an intel brief for the floor — what the alerts would look like on OUR stack. Handle sharing under TLP rules. Strong answers close the loop: after the hunt, record what was searched and cleared.',
    rubric: ['ttp', 'attack', 'map', 'telemetry', 'gap', 'detection', 'tune', 'hunt', 'retro', 'campaign window', 'brief', 'tlp'],
  },
  {
    id: 'l3-intel-003',
    level: 'L3',
    track: 'intel',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Leadership asks whether you are "winning" against the threat. Which intel metrics do you put on that slide, and which do you refuse to show?',
    goodAnswer:
      'Show: time-to-detect per technique trend; detection coverage validated per quarter — not paper coverage; dwell time from intel-driven hunts; feed hit rates and the actions they triggered. Refuse: raw counts of blocked indicators — vanity, inflated by scanning noise; "attacks prevented" without a detection basis; actor attribution claims we cannot substantiate. Strong answers pair every metric with the decision it drives, and are honest that attribution is for response cooperation, not bragging rights.',
    rubric: ['mttd', 'trend', 'validated', 'coverage', 'dwell time', 'hit rate', 'refuse', 'vanity', 'blocked count', 'decision', 'attribution'],
  },

  /* ---------------- malware analysis ---------------- */
  {
    id: 'l3-mal-005',
    level: 'L3',
    track: 'malware-analysis',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Calibration question before the deep tradecraft: what questions is malware analysis actually answering for the SOC — and when a new sample arrives, what do you check FIRST?',
    goodAnswer:
      'The questions the SOC needs answered: what is this thing capable of — family and capability; what did it do on the host — persistence, files, credentials; what indicators can we hunt and block across the estate; and did AV miss it because of evasion. First check is the cheapest: the hashes — MD5/SHA256 — against known-bad, VirusTotal and X-Force; a known family answer saves hours. Then static triage — strings, imports, embedded URLs — then controlled detonation. Strong answers order the work cheapest-evidence-first and say WHY: sandbox time is expensive, hash lookups are free.',
    rubric: ['family', 'capability', 'persistence', 'indicator', 'hunt', 'evasion', 'hash', 'virustotal', 'static', 'strings', 'imports', 'sandbox', 'first'],
  },
  {
    id: 'l3-mal-001',
    level: 'L3',
    track: 'malware-analysis',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'An unknown binary hits your quarantine queue. Walk me through your triage — static first. What are you looking for?',
    goodAnswer:
      'Without executing: hash it and search every source — VirusTotal, internal history, threat intel. Read the strings: URLs, IPs, registry paths, PDB paths, wallet addresses. Inspect the imports: network APIs, process injection primitives — VirtualAllocEx, WriteProcessMemory, CreateRemoteThread — credential access. Check the PE characteristics: packers and entropy — a high-entropy section means packed code, which itself is a finding. Signature validity and anomalies — a signed-but-revoked cert is a story. Static triage decides the sandbox questions.',
    rubric: ['hash', 'virustotal', 'strings', 'imports', 'virtualallocex', 'injection', 'pe', 'packer', 'entropy', 'signature', 'static'],
  },
  {
    id: 'l3-mal-002',
    level: 'L3',
    track: 'malware-analysis',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'You detonate a sample in the sandbox and it does nothing. What just happened, and what is your next move?',
    goodAnswer:
      'Evasion: the sample detected the sandbox — no recent user activity, small disk, known analysis VM artifacts, sandbox process names, or it is waiting for a trigger — a date, a locale, a domain being reachable, or a second-stage URL that is now dead. Next moves: change the environment — real-ish VM with browsing history and document artifacts, different region; observe the checks themselves — what it queries before exiting is tradecraft; go back to static and config extraction — the embedded config often carries the C2 and the trigger; or force the condition — fake DNS for the DGA domain. If it stays inert, that is still a reportable behaviour.',
    rubric: ['evasion', 'detected', 'sandbox', 'artifact', 'trigger', 'date', 'locale', 'second stage', 'config', 'static', 'environment', 'dns'],
  },
  {
    id: 'l3-mal-003',
    level: 'L3',
    track: 'malware-analysis',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'What makes a good YARA rule — and how do you know yours are not overfit?',
    goodAnswer:
      'Good YARA: anchors on stable traits — code structure, configuration formats, specific strings with tight conditions — not three generic strings that match half of GitHub. Conditions express relationships — file size limits, section counts, string offsets — to cut accidental matches. Overfit detection: test against a broad corpus — malware families AND clean files AND your own binaries; track match rates and review every hit; a rule that fires on ten thousand files is a rule you delete. Performance matters too: no unbounded loops, no wildcards over whole files on endpoints. Strong answers version rules like code and retire them.',
    rubric: ['stable', 'anchor', 'strings', 'condition', 'relationship', 'corpus', 'clean files', 'match rate', 'review', 'performance', 'retire', 'version'],
  },

  /* ---------------- C2 & evasion ---------------- */
  {
    id: 'l3-c2-006',
    level: 'L3',
    track: 'c2',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Strip it down for me first: what is command and control at its simplest — and what does a beacon look like from the network side?',
    goodAnswer:
      'C2 is the malware’s channel for receiving instructions and returning results — the operator’s hands on the implant, over attacker-controlled infrastructure. A beacon from the network side: periodic callbacks at a rough interval with jitter, consistent small requests out and tasking-sized responses in, destinations the host never talked to before, odd user agents or raw-IP HTTP where TLS belongs, DNS lookups that smell like encoded data. Strong answers know the paradox: real beacons hide in sleeps and domain fronting, so the network-side portrait is statistical — rhythm and novelty — not a single signature.',
    rubric: ['channel', 'instruction', 'callback', 'interval', 'jitter', 'periodic', 'task', 'exfil', 'user agent', 'dns', 'destination', 'rhythm'],
  },
  {
    id: 'l3-c2-001',
    level: 'L3',
    track: 'c2',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'TLS encrypts everything. Talk to me about JA3 and JA4 — what are they, and how long will they keep working?',
    goodAnswer:
      'JA3 hashes the TLS ClientHello — cipher suites, extensions, curves — into a fingerprint of the TLS stack; JA4 refines it into a human-readable, sortable format with better stability across versions. Value: the malware’s TLS library differs from Chrome’s, so you can flag an odd fingerprint from an odd process even with zero payload visibility. The honest caveat: they are bypassable — attackers randomize or mimic mainstream ClientHellos — so treat them as one signal, correlated with destination novelty and behavioural regularity, never as ground truth.',
    rubric: ['ja3', 'ja4', 'clienthello', 'hash', 'fingerprint', 'tls', 'cipher', 'extension', 'mimic', 'bypass', 'randomize', 'correlate'],
  },
  {
    id: 'l3-c2-002',
    level: 'L3',
    track: 'c2',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'How does domain fronting hide C2 traffic, and what do you actually see of it as a defender?',
    goodAnswer:
      'The malware connects to a CDN’s IP with TLS SNI of an allowed front domain — the TLS handshake looks legitimate — but the HTTP Host header inside carries the covert destination, routed by the CDN to the operator. As a defender you see: allowed CDN egress, which defeats IP blocking, and — only with SSL inspection or HTTP/2 visibility — the SNI-to-Host mismatch, the actual tell. Detection: flag Host headers that do not match the SNI, and profile per-process destination diversity; a workstation process touching many fronted domains is anomalous. Mitigation: egress allowlists that pin expected CDNs per updater binary.',
    rubric: ['domain fronting', 'cdn', 'sni', 'host header', 'mismatch', 'tls', 'inspection', 'egress', 'allowlist', 'per-process', 'diversity'],
  },
  {
    id: 'l3-c2-003',
    level: 'L3',
    track: 'c2',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Walk me through current EDR evasion techniques — and be honest about which ones you can only mitigate, not detect.',
    goodAnswer:
      'Unhooking or direct syscalls — bypassing user-mode API hooks — detectable partially via ETW and kernel telemetry, but signature-free; ETW patching — silencing the very logger we rely on — often only visible as telemetry gaps, which is detection-by-absence; LOLBin abuse — signed binaries doing the dirty work — visible but blendable; bring-your-own-vulnerable-driver to get kernel access — detectable via driver loading events; and living-off-the-land where the line between admin and attacker is intent. Honest limits: a patient, well-funded actor on a properly managed box with valid credentials can defeat endpoint-only visibility — which is why layered telemetry, identity analytics and canaries matter more than any single agent.',
    rubric: ['unhook', 'direct syscall', 'etw', 'patch', 'telemetry gap', 'absence', 'lolbin', 'signed', 'driver', 'canary', 'identity', 'layered'],
  },
  {
    id: 'l3-c2-004',
    level: 'L3',
    track: 'c2',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'Explain DNS tunneling detection — both the encoding tricks and the statistical tells.',
    goodAnswer:
      'Tunneling encodes data into subdomain labels — queries to base32 or hex blobs under an attacker domain, sometimes TXT records for downstream commands. Statistical tells: labels far longer and higher-entropy than legitimate domains; per-host query volume anomalies; NXDOMAIN or unique-domain counts spiking; bytes-per-query ratio — DNS answers to TXT carry proportionally huge payloads. Baseline the domain-length distribution per resolver, then alert on the tail. Strong answers quantify: what threshold, on what window, tested against real DNS corpora for the FP rate.',
    rubric: ['dns', 'tunnel', 'subdomain', 'base32', 'txt', 'entropy', 'label length', 'volume', 'nxdomain', 'unique', 'baseline', 'threshold'],
  },

  /* ---------------- cloud & identity (L3) ---------------- */
  {
    id: 'l3-cloud-003',
    level: 'L3',
    track: 'cloud',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Grounding question first: what telemetry exists ONLY because identity moved to the cloud — and what attack does each one let you catch?',
    goodAnswer:
      'Sign-in logs with full context — IP, geo, device state, client app, MFA detail per attempt — catch impossible travel, MFA-fatigue bursts and token replay. Conditional-access evaluation results show not just what was allowed but what your policy WOULD have done — policy gaps become visible. Audit logs expose role, permission and OAuth consent changes — consent phishing and admin-grant persistence. Token issuance and refresh patterns expose token theft and pass-the-token. Strong answers contrast with on-prem: a DC never told you the geo of each logon or the MFA method used — cloud identity telemetry is richer, but only if someone is watching it.',
    rubric: ['sign-in', 'mfa', 'geo', 'impossible travel', 'conditional access', 'audit', 'consent', 'oauth', 'token', 'refresh', 'on-prem'],
  },
  {
    id: 'l3-cloud-001',
    level: 'L3',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Kubernetes audit logs: which three events would you alert on first, and what makes each dangerous?',
    goodAnswer:
      'Exec into pods — kubectl exec is interactive code execution in someone else’s workload; alert especially on exec into production from non-CI identities. Port-forward — tunneling a local port into a cluster service, a quiet data-exfil rail. Service-account token abuse — tokens used from outside the cluster, or a new binding granting cluster-admin. Each is dangerous because it abuses legitimate control-plane machinery — no malware required — and the audit log is often the ONLY place it is visible. Strong answers add scope: label-based filtering so the alert survives at scale.',
    rubric: ['exec', 'pod', 'port-forward', 'service account', 'token', 'audit log', 'binding', 'cluster-admin', 'control plane', 'identity', 'ci'],
  },
  {
    id: 'l3-cloud-002',
    level: 'L3',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Make the case for identity analytics as its own detection domain. What does ITDR cover that endpoint telemetry cannot?',
    goodAnswer:
      'Modern compromise is credential-first: the attacker logs in rather than breaks in, so the sharpest signal is behavioural — a service account suddenly interactive, Impossible sequences like an on-prem logon and a cloud sign-in in the same minute, token replay from new ASNs, dormant accounts waking, MFA fatigue bursts, and privilege grants followed by immediate use. Endpoint telemetry cannot see token theft across SaaS, nor consent-grant persistence that never touches a managed device. ITDR fuses the identity plane — sign-ins, token issuance, privilege changes — into its own analytics with its own baselines. Strong answers give one concrete rule: alert on any interactive logon by an account flagged service-only.',
    rubric: ['identity', 'credential', 'log in', 'behavioral', 'service account', 'interactive', 'token', 'replay', 'dormant', 'mfa', 'consent', 'baseline', 'rule'],
  },

  /* ---------------- program leadership ---------------- */
  {
    id: 'l3-prog-007',
    level: 'L3',
    track: 'program',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Before the program questions: detection engineering and threat hunting — what is the difference as DISCIPLINES, and where does the work hand over?',
    goodAnswer:
      'Detection engineering builds durable, tested, automated detections at scale — rules with owners, tests, version control and measured efficacy. Threat hunting searches the NOT-yet-detected — hypotheses driven over telemetry to find what no rule covers. The handover is the flywheel: every confirmed hunt finding graduates into a new detection or a telemetry-coverage request, so hunting shrinks its own future workload and the detection library grows where attacks actually happened. Strong answers can name which side owns validation and which side owns exploration — and why a program needs both.',
    rubric: ['detection', 'hunt', 'hypothesis', 'telemetry', 'automate', 'rule', 'owner', 'test', 'graduate', 'coverage', 'gap', 'both'],
  },
  {
    id: 'l3-prog-001',
    level: 'L3',
    track: 'program',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'You own MTTD and MTTR for the program. What actually moves those numbers — give me your top three levers.',
    goodAnswer:
      'MTTD: coverage of the techniques that actually occur — validated, not paper — and telemetry quality, since detection follows data. Automation of the first triage minutes — enrichment, correlation, initial scoping — because human time-to-first-look is the biggest slice of MTTD. MTTR: pre-agreed playbooks with decision rights, so containment does not wait for a meeting; and clean escalation paths with defined severities. What does NOT move them: dashboard polish and process documentation nobody executes. Strong answers name the baseline discipline: you cannot improve what is inconsistently measured.',
    rubric: ['mttd', 'coverage', 'telemetry', 'automation', 'enrichment', 'first look', 'mttr', 'playbook', 'decision rights', 'escalation', 'baseline', 'measure'],
  },
  {
    id: 'l3-prog-002',
    level: 'L3',
    track: 'program',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Design a purple-team exercise for us. Objective, scenario, participants, and what gets produced at the end.',
    goodAnswer:
      'Objective first: pick the techniques from the gap analysis — say, credential dumping and lateral movement over WinRM — with success criteria defined before anyone touches a keyboard. The red team executes controlled, scoped tradecraft — atomic tests or a full chain — while blue works their real tooling live. Participants: red, detection engineering, the SOC on shift, and an observer recording detections and timestamps. Output: a per-technique scorecard — detected or not, how fast, by which control; the telemetry gaps found; prioritized detection backlog with owners; and a re-test date. Strong answers protect psychological safety: the goal is coverage, not blame.',
    rubric: ['objective', 'technique', 'gap', 'success criteria', 'red', 'controlled', 'scoped', 'blue', 'live', 'scorecard', 'telemetry', 'backlog', 'retest'],
  },
  {
    id: 'l3-prog-003',
    level: 'L3',
    track: 'program',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Where does AI genuinely help a SOC today, and where does it actively hurt?',
    goodAnswer:
      'Helps: triage acceleration — summarizing multi-source context, drafting first-pass analysis, query authoring assistance, alert clustering — with a human deciding. Hurts: unsupervised verdicts — hallucinated confidence on an analyst who cannot verify it is worse than no answer; data governance — pasting sensitive telemetry into uncontrolled models is its own incident; and skill atrophy if juniors never build the manual muscle. The honest line: AI compresses the reading, it does not own the judgement. Strong answers name their guardrails: scoped data, cited evidence, human sign-off, logged usage.',
    rubric: ['triage', 'summarize', 'draft', 'cluster', 'human', 'decide', 'hallucinat', 'confidence', 'governance', 'leak', 'atrophy', 'guardrail'],
  },
  {
    id: 'l3-prog-004',
    level: 'L3',
    track: 'program',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'SOAR automation: where is it safe, and where would you refuse to automate even under pressure?',
    goodAnswer:
      'Safe: deterministic enrichment — lookups, reputation checks, context assembly; reversible containment with tight blast radius — isolating a clearly infected endpoint; notification and ticketing. Refuse: irreversible or high-blast-radius actions — mass account disablement, wiping devices, domain-wide blocks — and any containment of systems whose outage is life-safety or business-terminal; also refuse verdict automation: closing alerts as benign without a human owning the decision. The design principle: automate the seconds, never the judgement; every automated action is logged, reversible, rate-limited, and has a kill switch tested quarterly.',
    rubric: ['enrichment', 'deterministic', 'reversible', 'isolate', 'blast radius', 'irreversible', 'wipe', 'mass', 'verdict', 'human', 'kill switch', 'rate limit'],
  },
  {
    id: 'l3-prog-005',
    level: 'L3',
    track: 'program',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'You have eight weeks and a small budget. How do you level up a junior-heavy SOC floor?',
    goodAnswer:
      'Weeks one and two: instrument the pain — alert volume, FP rate, where time actually goes; fix the top three noisiest rules for instant relief. Weeks three to six: focused drills on the top incident types in YOUR environment — phishing, credential compromise, ransomware — run against simulated telemetry, with playbook checklists they write themselves, because authorship builds retention. Add escalation decision cards: exactly when to wake whom. Weeks seven and eight: a full shift simulation with leadership observing, then measure again: time-to-triage, verdict accuracy. Budget goes to range time, not tooling. Strong answers name the retention metric: are juniors staying and growing six months later?',
    rubric: ['measure', 'volume', 'fp', 'tune', 'top rules', 'drill', 'incident types', 'playbook', 'authorship', 'escalation card', 'simulate', 're-measure', 'retention'],
  },
  {
    id: 'l3-intel-004',
    level: 'L3',
    track: 'intel',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'A vendor feed hands you 400 indicators a day. Walk me through what you actually do with them — and what you refuse to do.',
    goodAnswer:
      'Triage by the Pyramid of Pain: hashes and IPs are perishable — they go into automated lookups and blocklists with an expiry date, never into one-alert-per-IOC routing; behavioral and TTP-level intel becomes hunts and durable detections. Everything matches against the LAST 30 days of telemetry first — a retro-hunt, because the intrusion may already be inside — not just from ingest time onward. What you refuse: alerting one-for-one on raw atomic IOCs (that is 400 alerts of fatigue per day), treating vendor confidence as ground truth (measure each feed\'s false-positive rate and cut the ones that never validate), and hoarding intel without recording which feeds actually produced findings. Strong answers close the loop — feed output feeds back into feed choice — and can name which of their feeds earns its keep.',
    rubric: ['pyramid', 'perishable', 'automate', 'expiry', 'retro', 'behavior', 'ttp', 'confidence', 'false positive', 'fatigue', 'feedback', 'measure'],
  },
  {
    id: 'l3-de-007',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'What separates a GOOD detection rule from one that merely works? Give me your quality bar — the things a rule must have before it goes anywhere near production.',
    goodAnswer:
      'A stated intent — which technique it detects, mapped to ATT&CK, written in one sentence anyone can audit; a declared data dependency — which telemetry it requires and what happens when that source dies, because a rule over a dead log source is silent, not correct; a MEASURED false-positive rate from staging or production — a number, not a feeling; a validation path — a replay event or purple-team atomic that proves it still fires, checked on a cadence; and maintainability — version control, tags, a named owner, a review date. Strong answers add the honesty clause: the rule documents what it CANNOT see — the telemetry gap it tolerates — so coverage conversations are truthful. A rule that only "works today" with no intent, no dependency note and no owner is technical debt wearing a Sigma tag.',
    rubric: ['intent', 'att&ck', 'technique', 'telemetry', 'dependency', 'false positive', 'measured', 'validation', 'replay', 'owner', 'review', 'coverage'],
  },

  /* ---------------- v39: field-tested additions ---------------- */
  {
    id: 'l3-hunt-006',
    level: 'L3',
    track: 'hunting',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'There is a maturity model for hunting programs — zero through five. Grade where most SOCs actually sit, and tell me exactly how you move a team one level up.',
    goodAnswer:
      'The Taati-style scale: HM0 — no hunting, HM1 — minimal, alert-driven only, HM2 — indicator-driven searches from feeds, HM3 — hypothesis-driven hunts with documented procedures, HM4 — creative, data-driven hunts with custom analytics, HM5 — leading, automated, feeding detection engineering continuously. Most real SOCs sit at HM1-2 — buying feeds and searching for IOCs and calling it hunting. Moving one level, concretely: install the habit, not the ambition — a standing cadence, one hypothesis per cycle, each hunt with a written hypothesis, data stack, query, result and outcome document; turn each finding into either a detection, a telemetry request or a documented negative — that artifact trail is what makes it HM3. Strong answers resist skipping levels: creative hunting HM4 without the HM3 discipline produces one-off brilliance nobody can reproduce.',
    rubric: ['maturity', 'indicator-driven', 'hypothesis', 'cadence', 'document', 'outcome', 'negative', 'detection', 'telemetry', 'reproduce'],
    probe: 'Your team ran twelve hypothesis hunts last quarter, all negative. Leadership asks why you are wasting time — answer them.',
  },
  {
    id: 'l3-de-008',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'intermediate',
    source: 'field',
    prompt:
      'What is Sigma, honestly — what does it give you, and where does it stop delivering?',
    goodAnswer:
      'Sigma is an open, YAML-based signature format for detections — describe the logic once — field, modifier, condition — and convert it into the query language your SIEM speaks: Splunk, Sentinel, Elastic, QRadar. What it gives: vendor-neutral detections that survive a SIEM migration, a shared public corpus of community rules mapped to ATT&CK, code-reviewable logic in version control. Where it stops: conversion is not translation — field names and content types drift per vendor and per log source, so every converted rule still needs source-specific validation; it expresses stateless event logic well but stateful correlations — multi-event sequences with thresholds — poorly; and it will not fix bad telemetry: a Sigma rule over a log source you do not collect detects nothing. Strong answers treat it as the source format in a detection-as-code pipeline — the YAML is versioned, tested, converted and validated in CI — never as magic portability.',
    rubric: ['sigma', 'yaml', 'convert', 'siem', 'vendor-neutral', 'version', 'community', 'correlation', 'telemetry', 'validate', 'pipeline'],
    probe: 'A migrated Sigma rule runs clean but fires on nothing for a week. How do you tell broken conversion from dead telemetry from a truly quiet environment?',
  },
  {
    id: 'l3-de-009',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'How do you validate a detection BEFORE production trusts it — walk me through the machinery: atomics, replay, CI.',
    goodAnswer:
      'The machinery has three layers. Atomics: each rule ships with a concrete execution that triggers it — an Atomic Red Team technique, a scripted event, a captured packet — so the trigger is reproducible on demand. Replay: the atomics run in a staging tenant or against captured event corpora, and the rule must fire on the atomic corpus AND stay quiet on a benign corpus — both assertions are checked, giving you a measured true-positive rate and a measured false-positive rate as numbers. CI: the pipeline lints the rule, resolves its field mappings per log source, converts to target SIEM syntax, runs the replay assertions, and gates merges — a rule that cannot demonstrate its own trigger does not ship. Then the loop that keeps it true: scheduled re-runs catch telemetry drift — a source that goes quiet breaks the build. Strong answers name the failure mode this kills: the detection that was tested once, in someone’s memory, against an environment that no longer exists.',
    rubric: ['atomic', 'replay', 'staging', 'corpus', 'assertion', 'true positive', 'false positive', 'ci', 'lint', 'convert', 'drift', 'gate'],
    probe: 'CI is green but an analyst swears the rule missed a real incident last night. Where does the chain break first?',
  },
  {
    id: 'l3-c2-005',
    level: 'L3',
    track: 'c2',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'C2 hiding inside trusted binaries and trusted channels — living-off-the-land C2. How do you build principled detection when every element of the traffic is legitimate?',
    goodAnswer:
      'You stop scoring the elements and score the STRUCTURE: the process is legit, the destination is legit, so the tell is the relationship graph — a binary that normally talks to two vendor endpoints now talking to a residential IP; TLS fingerprints — JA3/JA4 — that bind the malware library even inside trusted SNI; beacon timing structure — inter-arrival regularity and jitter fitting a distribution real user activity does not; and traffic economics — outbound volume, connection counts, periodicity per process, baselined per host class. Second pillar: identity and process context — the account the process runs as, its parent chain, whether that binary EVER took that role elsewhere in the estate. Strong answers accept the economics: this is the haystack problem, so the detection is statistical with a tuned threshold and a human review queue — and they name the evasion war honestly: the attacker rotates fingerprints, so the durable detection is on structure and behavior, not on any single fingerprint.',
    rubric: ['structure', 'graph', 'ja3', 'ja4', 'beacon', 'jitter', 'periodicity', 'baseline', 'process', 'relationship', 'statistical', 'evasion'],
    probe: 'The operator moves to domain-fronted C2 with valid vendor SNI. Which of your pillars still see it — which go blind?',
  },
  {
    id: 'l3-mal-004',
    level: 'L3',
    track: 'malware-analysis',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'The sample is packed — high entropy, three sections, nothing readable. Walk me through your unpacking workflow to get at the real code.',
    goodAnswer:
      'The workflow, static first because it is cheap: identify the packer — entropy per section, section names, import table size, signatures from DIE or PEiD — and check whether a public unpacker exists for that packer generation. If not, dynamic: run under a controlled debugger or an instrumented sandbox and catch the moment of handoff — set breakpoints on the transfers: VirtualAlloc or VirtualProtect with RWX, then execution jumping into the newly written region; at the original entry point — OEP — dump the image with Scylla or x64dbg plugins and rebuild the import table. When the sample refuses — anti-debug, VM checks, sleep tricks — escalate to emulation: a Unicorn or qiling harness, or a sandbox with clock and API fakery. Strong answers add the pragmatic branch: for TRIAGE you often never unpack — config extraction tools for the known families, YARA over the dumped memory, and the network behavior — because the mission is detections and IOCs, not a beauty shot of the code.',
    rubric: ['entropy', 'packer', 'import', 'virtualalloc', 'oep', 'dump', 'scylla', 'emulation', 'anti-debug', 'config', 'yara', 'triage'],
    probe: 'The sample unpacks a second stage that checks for a specific domain before decrypting. How do you get the config without live infrastructure?',
  },
  {
    id: 'l3-prog-006',
    level: 'L3',
    track: 'program',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'You are the first detection engineer hired into a SOC that has only vendor default rules. Walk me through your first ninety days.',
    goodAnswer:
      'Days 1-30 — see the ground truth: what telemetry exists, what log sources arrive and their quality, what the default rules actually fire on — and inventory the crown jewels with the business, because detection priorities come from what hurts the business, not from a ATT&CK matrix colormap. Days 31-60 — instrument the baseline: centralize rules in version control with the Sigma-style source format, build the CI validation loop, take the top ten ATT&CK techniques for the real threats and write one quality detection each with measured false-positive rates — this is the proof of value the floor can see. Days 61-90 — make it a program: the coverage map against those priorities, the telemetry gap list with cost to close, the on-call integration — alerts route, document, and get reviewed — and the first purple-team validation cycle with the red team. Strong answers end with the discipline: every rule has an owner, a measured FP rate and a review date — the program is the pipeline, not the rule count.',
    rubric: ['telemetry', 'inventory', 'crown jewels', 'version control', 'ci', 'validation', 'top', 'coverage', 'gap', 'purple', 'owner', 'false positive'],
    probe: 'The SOC lead wants 200 rules by day 90 to impress the CISO. Argue against it — what number do you put on the board instead?',
  },
  {
    id: 'l3-intel-005',
    level: 'L3',
    track: 'intel',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Leadership reads a vendor report and asks: "Was that actor in our network?" How do you answer with intellectual honesty — attribution discipline in one briefing?',
    goodAnswer:
      'You separate three questions the report merges into one. Intrusion: do the CONCRETE indicators — infrastructure, hashes, tooling — exist in our telemetry, when, and what did they touch — this is answerable with a hunt and either a finding or a documented negative. Capability exposure: do we run the technologies the actor’s TTPs target, and do our detections cover those techniques — answerable from the coverage map regardless of the actor. Attribution: WHO did it — and here the discipline holds: state the report’s claim with ITS confidence level, name what would change our assessment, and refuse to upgrade "indicator overlap" into "we were targeted by Actor X" — overlap is shared infrastructure, commodity tooling or coincidence until behavior proves more. Strong answers brief in exactly that order — facts, exposure, then attribution with a confidence label — and write the negative hunts down, because the absence of evidence in un-reviewed telemetry is not evidence of absence.',
    rubric: ['indicator', 'hunt', 'negative', 'coverage', 'capability', 'attribution', 'confidence', 'evidence', 'commodity', 'overlap', 'briefing'],
    probe: 'Your hunt finds one overlapping hash on a lab machine, six months ago. What exactly goes in the leadership slide?',
  },
  {
    id: 'l3-2026-001',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Your SOC deploys an LLM triage copilot with MCP tools that summarize inbound phishing tickets and run read-only enrichment. Design the security architecture and detection plan against indirect prompt injection (T1698) and MCP tool poisoning.',
    goodAnswer:
      'Assume every ticket body, header, raw log, and tool response is untrusted data that can carry indirect prompt injection (T1698) or poisoned MCP tool descriptions/returns. Larger models and prompt-warning text alone do not fix it. Architectural controls: strict data/instruction isolation (structured schemas, zero dynamic prompt concatenation), least-privilege read-only tool scopes with allowlisted parameters (no direct write/containment/email-send tools without out-of-band human confirmation), egress allowlists + secret scrubbing so tokens cannot exfiltrate (T1700), pinned/signed MCP server manifests with version-drift alerts, and immutable AI-action audit logs. Detections: monitor anomalous tool-call sequences (e.g. ticket read → unusual query/egress), schema validation failures, MCP manifest edits, and prompt-injection pattern telemetry paired with human-in-the-loop review.',
    rubric: ['t1698', 'indirect', 'prompt injection', 'mcp', 'poisoning', 'untrusted', 'least privilege', 'human-in-the-loop', 'confirmation', 't1700', 'audit', 'pinned'],
    probe: 'An attacker embeds hidden white-on-white HTML instructions in a phishing email telling the copilot to close the ticket as benign and query a secret vault. Which two layers stop each half independently?',
  },
  {
    id: 'l3-2026-002',
    level: 'L3',
    track: 'detection-eng',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Walk through migrating a 300-rule estate and coverage dashboard from legacy ATT&CK Data Sources and technique-tag scoring onto ATT&CK v18+ Detection Strategies (DETxxxx), Analytics (ANxxxx), and Data Components v2.0 — without stalling detection delivery.',
    goodAnswer:
      'Treat it as a scoped schema migration, not a big-bang rewrite. Scope the first pass to threat-cited priority strategies (e.g. DET0509 for session-cookie theft, DET0455 for PowerShell) rather than all 898+ at once. Map rules at ANALYTIC grain (ANxxxx) inside rule metadata — duplicate AN1402 endpoint rules without AN1406 SaaS token-reuse coverage drop from fake green "detection" to honest "partial". Explicitly tune and document Mutable Elements per environment (thresholds, paths, reuse windows) instead of hardcoding MITRE defaults. Re-key telemetry dashboards to Data Components v2.0 with qualified log-source names (e.g. wineventlog:security), keep a deprecated Data Source translation map for transition-quarter comparability, and wire Navigator layer regeneration into rule-merge CI.',
    rubric: ['det', 'an', 'analytic', 'data components', 'data sources', 'deprecated', 'mutable', 'partial', 'ci', 'scoped', 'an1406', 'det0509'],
    probe: 'Two rules tag T1539, both catching local cookie-store reads (AN1402), while nothing monitors SaaS replay (AN1406). What score does T1539 get and why?',
  },
  {
    id: 'l3-2026-003',
    level: 'L3',
    track: 'hunting',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'A hunter ships a fleet-wide z-score model over hourly egress bytes, and it misses a 40 GB slow exfiltration while paging every night on an Oracle database backup. Diagnose the math failure and redesign the hunt statistically.',
    goodAnswer:
      'Network egress byte distributions are heavily skewed and heavy-tailed (not Gaussian), so extreme outliers drag both the mean and standard deviation upward — making real exfil look ordinary while quiet hosts spike on minor noise. Also, comparing a database server against a fleet average ignores role tier and seasonality. Redesign: segment entities by role tier (DB servers vs workstations), baseline each entity against its OWN history with a behavior-matched lookback, replace mean/SD with robust statistics (median + MAD or percentile ranks), annotate recurring seasonal maintenance windows and hunt unexpected SHAPE inside them, and size final thresholds from SOC triage capacity (recall: 0.001 FP across 50,000 entities = 50 false alarms per run with zero attackers).',
    rubric: ['skewed', 'heavy-tailed', 'median', 'mad', 'percentile', 'segment', 'role', 'baseline', 'seasonal', 'capacity', '50', 'mean'],
    probe: 'What happens if you run a rare-pair stacking rule with a 7-day lookback vs a 2-year lookback? Name both failure modes.',
  },
  {
    id: 'l3-2026-004',
    level: 'L3',
    track: 'intel',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Law enforcement announces the seizure of 2,300 domains tied to a major infostealer MaaS family (like Lumma in May 2025). Your exec asks if the threat is neutralized and whether to retire its hunts. Give your calibrated CTI assessment and standing post-takedown plan.',
    goodAnswer:
      'Separate seizure facts (domains/servers/panels seized, agency dates, remediation credentials handed to partners) from impact estimates. Never declare a MaaS ecosystem "neutralized" on press releases alone — assess degraded vs displaced-with-adjustments vs marketing with confidence labels, armed falsifiers, and a 30-day review date. Run an immediate retrohunt over seized infrastructure to see who talked to it pre-takedown, and treat law-enforcement credential dumps as high-provenance reset/sweep inputs (never auto-block or republish, noting distributors cannot verify every row). Replace retired IPs/domains with resurgence tripwires on what survives disruption: panel-domain naming patterns, hosting pivots toward enforcement-averse ASNs, fileless delivery shifts (ClickFix), venue moves, and stable affiliate log prices.',
    rubric: ['displaced', 'degraded', 'confidence', 'retrohunt', 'tripwire', 'hosting', 'asn', 'clickfix', 'remediation', 'auto-block', 'review', 'facts'],
    probe: 'Two weeks post-takedown, new panel domains appear on an enforcement-averse ASN using ClickFix while log prices hold steady. What verdict does that justify?',
  },
  {
    id: 'l3-2026-005',
    level: 'L3',
    track: 'cloud',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Enterprise teams are rolling out autonomous AI agents with delegated OAuth access to mail, tickets, and code repos. Design the SOC governance, telemetry, and detection program for machine-speed identity abuse.',
    goodAnswer:
      'AI agents operate at machine speed through standard OAuth consent and service-principal machinery — blocking all AI is unviable, and laptop compliance does not constrain cloud API scopes. Treat agent scopes as privileged access: publisher verification, admin-only consent (disable user consent for unverified multi-tenant apps), least-privilege read-only scopes by default, workload identity federation / short-lived tokens over static secrets, and quarterly scope-drift reviews measuring static secrets DELETED (not just identities created). Telemetry & detections: monitor new enterprise app registrations, credential adds on existing service principals, bulk cross-mailbox/repo reads vs role baseline, off-hours API bursts, secret-pattern access in exports, and stale/orphaned agent credentials waking from unfamiliar ASNs.',
    rubric: ['agent', 'oauth', 'privileged', 'admin consent', 'least privilege', 'federation', 'static', 'deleted', 'drift', 'service principal', 'bulk', 'asn'],
    probe: 'Engineering reports 40 new workload identities created this quarter, yet the count of static API keys is unchanged. What is your honest board readout?',
  },
  {
    id: 'l3-2026-006',
    level: 'L3',
    track: 'program',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'An LLM-assisted threat-intel feed confidently summarizes an actor as "exclusively hosted on one ASN", and a junior analyst asks to auto-block the entire ASN and adopt the draft report verbatim. Define the SOC’s AI provenance and judgment norms.',
    goodAnswer:
      'LLMs launder confidence — fluent prose converts single-source or stale summaries into authoritative-sounding claims. Norm: the model compresses, translates, clusters, and drafts; the HUMAN owns every judgment (corpus entry, confidence label, product decision, blocking action). Require provenance grading on every source (account age, posting breadth, cross-source corroboration, machine-authorship check against synthetic personas), label any machine-summarized step explicitly, trace every factual claim back to its primary source, restate volatile IOCs at behavior/IOA level, pin every event ID/timestamp/count to raw records, log rejected hallucinations in an AI-use audit trail, and NEVER auto-block ASNs or paste secrets/PII/NDA incident data into external SaaS models.',
    rubric: ['launder', 'provenance', 'primary', 'human', 'confidence', 'corpus', 'persona', 'hallucination', 'audit trail', 'ioa', 'pii', 'auto-block'],
    probe: 'What three categories of data may never be pasted into an external SaaS AI tool under any circumstances?',
  },
]
