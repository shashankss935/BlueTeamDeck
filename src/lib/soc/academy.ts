// ============================================================
// SOC Simulator — Academy curriculum
// Job-ready learning modules with quizzes (XP-earning).
// ============================================================

export interface QuizQuestion {
  q: string
  options: string[]
  answer: number
  explain: string
}

export interface Lesson {
  id: string
  title: string
  minutes: number
  content: string // markdown-lite: paragraphs, ## headings, - bullets, `code`
}

export interface AcademyModule {
  id: string
  title: string
  icon: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  desc: string
  lessons: Lesson[]
  quiz: QuizQuestion[]
}

export const ACADEMY_MODULES: AcademyModule[] = [
  {
    id: 'm-soc', title: 'SOC Fundamentals & Tier Model', icon: 'shield', level: 'Beginner',
    desc: 'What a SOC actually does, the Tier 1/2/3 analyst roles, and the metrics that drive improvement.',
    lessons: [
      {
        id: 'm-soc-l1', title: 'What a Security Operations Center is', minutes: 4,
        content: `A SOC is the team + platform that monitors, detects, triages and responds to security threats across an organization.

## The mission
Reduce the time between a compromise happening and the organization knowing about it. Attackers need minutes to exploit; defenders traditionally needed **months** to notice. The SOC exists to collapse that gap.

## The platform stack
- **SIEM** (Splunk, Sentinel, Elastic) — centralizes logs, correlates events, fires alerts
- **EDR/XDR** (CrowdStrike, Defender, SentinelOne) — endpoint telemetry + response actions
- **NDR** — network detection (Zeek, Darktrace-style)
- **TI feeds** — indicators and context from OSINT/commercial sources
- **SOAR** — automation of repetitive playbook steps
- **Ticketing/IRM** — the system of record for incidents

## The tiers
- **Tier 1 — Alert analyst**: first contact. Triage queue, validate, classify, escalate. Volume-driven. Your job: separate signal from noise FAST, with documentation good enough that Tier 2 never re-does your work.
- **Tier 2 — Incident responder**: deep investigation on escalations. Correlation across sources, scoping, containment decisions.
- **Tier 3 — Threat hunter / detection engineer**: proactive. Hypothesis-driven hunting, detection engineering, malware analysis, purple-teaming.
- **SOC lead / manager**: metrics, staffing, reporting to CISO, maturity programs.

## The improvement loop
Good SOCs run a virtuous cycle: detections fire → analysts triage → false positives feed **rule tuning** → true positives feed **playbooks** → hunts feed **new detections**. This simulator is built around exactly that loop.`,
      },
      {
        id: 'm-soc-l2', title: 'Metrics that matter: MTTD, MTTR, and friends', minutes: 4,
        content: `SOC performance is measured, and interviewers love these terms:

## Core metrics
- **MTTD** — Mean Time to Detect. From compromise (or alert) to the SOC knowing. Industry median is often quoted in days/weeks; elite programs measure in minutes.
- **MTTR** — Mean Time to Respond/Resolve. From detection to containment/remediation.
- **MTTA** — Mean Time to Acknowledge. Alert fired → analyst opened it. Measures staffing/queue health.
- **False positive rate** — % of alerts that were benign noise. High FP rate burns analysts and creates alert fatigue — the real killer (missed true positives hidden in noise).
- **Escalation rate** — % of alerts escalated. Too low = Tier 1 resolving things they should not; too high = Tier 1 is a rubber stamp.

## The alert fatigue problem
A SOC receiving 10,000 alerts/day with 40% FP rate buries real intrusions. The remediation is **rule tuning** (the FP workflows you practice in this simulator), **alert aggregation/correlation**, and **automation** of known-benign patterns.

## Continual improvement frameworks
Mature SOCs formalize improvement with:
- **Post-incident reviews** (blameless) — every incident leaves behind lessons
- **Detection coverage mapping** against MITRE ATT&CK (see the Threat Intel module here)
- **Purple teaming** — red + blue jointly validating detections
- **Maturity models** (e.g., SOC-CMM) to benchmark people/process/tech`,
      },
      {
        id: 'm-soc-l3', title: 'A day in the life of a Tier 1 analyst', minutes: 3,
        content: `What you will actually DO in the job — and what this simulator trains:

## Shift start
- Handover read: open incidents, watch items, ongoing attacks from the previous shift
- Check queue depth and SLA timers (new Critical alerts = first)
- Verify data sources are healthy (a dead log source is itself an incident — attackers know this)

## Triage rhythm
For each alert, the loop is: **read the alert → check enrichment (IP geo, intel, asset criticality) → query for context (user history, related alerts) → decide: FP / benign / true positive → act (close with notes, or escalate)**.

The best Tier 1s write notes like: *"Src 45.155.205.99 → 92 failed SSH on svc accounts, 0 success, IP on AbuseIPDB. Blocked at edge, watchlisted. Closing as TP-attack-blocked."* — an escalator can act immediately.

## Handover
End of shift: document open items, in-progress investigations, anything weird you noticed but could not prove. Un-communicated gut feelings are lost detections.

## Career path
Tier 1 (0-2 yrs) → Tier 2 IR (2-4 yrs) → Tier 3 hunting / detection engineering / DFIR specialist (4+ yrs), branching into security engineering, architecture, or management.`,
      },
    ],
    quiz: [
      { q: 'What is the PRIMARY mission of a SOC?', options: ['Prevent all attacks from reaching the network', 'Minimize the gap between compromise and detection/response', 'Manage firewalls and antivirus licenses', 'Write compliance reports'], answer: 1, explain: 'Prevention inevitably fails somewhere; the SOC exists to detect and respond quickly, collapsing the attacker dwell time.' },
      { q: 'MTTR measures...', options: ['Mean Time To Report — weekly reporting cadence', 'Mean Time To Respond/Resolve — detection to containment', 'Maximum Tolerable Ticket Rate', 'Manual Threat Triage Ratio'], answer: 1, explain: 'MTTR = from detection (or alert) to containment/resolution. Shorter MTTR = less damage.' },
      { q: 'A Tier 1 analyst sees 500 alerts/day, 60% false positives. The BEST structural fix is:', options: ['Work overtime to clear the queue', 'Silence the noisiest rules immediately', 'Feed FP patterns into rule tuning + correlation, tracked over time', 'Escalate everything to Tier 2'], answer: 2, explain: 'Alert fatigue is fixed at the root by tuning rules with documented FP analysis — not by heroics, muting, or rubber-stamping escalations.' },
      { q: 'Which pairing is correct?', options: ['Tier 1: threat hunting; Tier 3: triage', 'Tier 1: triage & classification; Tier 2: deep investigation/IR; Tier 3: hunting & detection engineering', 'Tier 2: firewall changes; Tier 3: helpdesk', 'All tiers do identical work'], answer: 1, explain: 'Classic tier model: T1 triages/classifies, T2 investigates/responds, T3 hunts and engineers detections.' },
    ],
  },
  {
    id: 'm-triage', title: 'Alert Triage Methodology', icon: 'filter', level: 'Beginner',
    desc: 'The core skill: reading alerts, verifying them, and classifying with the right taxonomy.',
    lessons: [
      {
        id: 'm-triage-l1', title: 'Reading an alert like a pro', minutes: 5,
        content: `Every alert, regardless of tool, carries the same anatomy. Train yourself to extract in order:

## The anatomy
- **Who/what**: source IP/hostname/user/process
- **Against what**: destination IP/hostname/port/URL
- **When**: timestamp + duration + is it ongoing?
- **What happened**: the detection logic that fired (rule name, threshold)
- **Confidence**: vendor severity, score, intel matches
- **Context**: asset criticality, user role, historical baseline

## The first 30 seconds
1. Is this ONGOING (attacker active now) or historical?
2. What asset? A Domain Controller beats a test VM.
3. External→internal or internal→internal (lateral) or internal→external (exfil/C2)?
4. What does enrichment say: geo, ASN, intel, domain age?

## Classification taxonomy (use it precisely)
- **True Positive (TP)** — real malicious activity → act/escalate
- **False Positive (FP)** — detection logic error; the activity never happened as described (e.g., "brute force" that was actually a batch job's successful logins)
- **Benign True Positive (BTP)** — the activity really happened and the detection is CORRECT, but it is authorized (pentest, vulnerability scan, admin work). Close it as benign with the authorization reference.

Sloppy analysts close BTPs as "FP", which destroys detection quality data. The distinction matters: an FP means FIX THE RULE; a BTP means DOCUMENT THE EXCEPTION.

## Documentation standard
Every closure needs: what you saw, what you checked, what you concluded, what you did. Future-you and the escalator both depend on it.`,
      },
      {
        id: 'm-triage-l2', title: 'Investigation pivots and context queries', minutes: 5,
        content: `Triage is pivoting: start from one indicator, follow the chain until the story closes.

## Standard pivots
- **IP** → whois/ASN/geo → intel feeds → firewall history → DNS/SNI seen → other alerts with same IP
- **User** → recent auth history (success/fail, geo, device) → mailbox rules → OAuth grants → privilege changes
- **Host** → process tree → network connections → persistence (autoruns, cron, run keys) → recent file writes
- **Hash** → VirusTotal/MalwareBazaar → first/last seen → sibling files on fleet
- **Domain** → registration age (young = suspicious) → passive DNS → hosting → certificate transparency logs

## Correlation questions that catch real attackers
- Did a FAILED pattern turn into a SUCCESS later? (brute force → valid creds)
- Same external IP touching multiple internal assets?
- New process/network behavior for THIS host vs ITS OWN baseline (not fleet baseline)?
- Timing just after a phish/user-report?

## Example: the SIEM query mindset
Splunk SPL:
\`\`\`
index=auth action=failure user="jsmith"
| stats count by src_ip, user
| where count > 20
\`\`\`
Microsoft Sentinel KQL:
\`\`\`
SigninLogs
| where ResultType == "50053" or ResultType == "50126"
| summarize attempts=count() by IPAddress, UserPrincipalName
| where attempts > 20
\`\`\`
Python (pandas) over exported logs:
\`\`\`
import pandas as pd
df = pd.read_json("auth.json")
fails = df[df.action == "failure"]
sus = fails.groupby(["src_ip", "user"]).size().sort_values(ascending=False)
print(sus[sus > 20])
\`\`\`

Notice: three languages, same investigative QUESTION. Tools change; the thinking transfers.`,
      },
      {
        id: 'm-triage-l3', title: 'Escalation judgment — when and to whom', minutes: 4,
        content: `Escalating well is a skill: too early wastes senior time, too late lets intrusions grow.

## Escalate NOW criteria (any one suffices)
- Confirmed compromise indicators: malware detonated, C2 beacon, ransomware, credential theft confirmed
- Critical asset involved (DC, Tier-0, crown-jewel DB)
- Active/ongoing attack (not historical)
- Data egress confirmed or strongly suspected
- Privileged account compromise
- You have hit the limit of your access/tools/knowledge — with a well-documented handoff

## Escalate to whom
- **Tier 2** — needs deeper investigation, multi-source correlation
- **Tier 3 / IR team** — confirmed intrusion, advanced attacker, forensics required
- **CSIRT / SEV-1 bridge** — ransomware, breach with regulatory clock, active data destruction

## The escalation package
A good escalation includes: alert IDs + timestamps, what you verified (queries run, results), affected assets/accounts, actions already taken, current status (ongoing?), your assessment + urgency. Tier 2 should never redo your work — only go deeper.

## Anti-patterns
- Escalating everything (you become noise)
- Closing things you do not understand because the queue is long (how intrusions hide)
- "Resolved" without classification or notes
- Powering off compromised hosts (destroys evidence)`,
      },
    ],
    quiz: [
      { q: 'An IDS alert shows heavy port scanning from 10.0.3.100. You verify it is the scheduled Nessus scanner. Correct classification?', options: ['False Positive', 'True Positive', 'Benign True Positive', 'Duplicate'], answer: 2, explain: 'The detection is accurate (real scan traffic) but authorized — Benign True Positive. FP would mean the scan never happened as detected.' },
      { q: '"Brute force" alert: 800 logins by svc_batch, ALL SUCCESSFUL, matching the nightly ETL schedule. This is:', options: ['True Positive — block the account', 'False Positive — rule cannot distinguish automation from attack', 'Benign — scanners are always fine', 'Impossible to classify'], answer: 1, explain: 'The described attack (guessing) did not occur — valid credentials doing scheduled work. Classic tuning FP: add failure-rate condition.' },
      { q: 'Which finding justifies IMMEDIATE escalation to IR rather than more solo investigation?', options: ['A single failed login from an external IP', 'Periodic C2 beaconing from an internal host', 'A port scan blocked at the firewall', 'One phishing email in quarantine'], answer: 1, explain: 'C2 beaconing = confirmed compromise with an active implant. That is incident response territory immediately.' },
      { q: 'The BEST escalation note includes:', options: ['Just the alert ID', 'Alert IDs, verification steps and results, affected assets, actions taken, current status and urgency', '"Looks bad, please check"', 'A copy of the raw log only'], answer: 1, explain: 'Tier 2 must build on your work, not repeat it. Verification evidence + actions taken + status = a handoff that scales.' },
    ],
  },
  {
    id: 'm-ir', title: 'Incident Response — NIST Lifecycle', icon: 'siren', level: 'Intermediate',
    desc: 'The NIST SP 800-61 phases, severity tiers, and how incidents actually get driven to closure.',
    lessons: [
      {
        id: 'm-ir-l1', title: 'The four NIST phases', minutes: 4,
        content: `NIST SP 800-61 defines the canonical IR lifecycle — the vocabulary of every IR interview:

## 1. Preparation
Before anything happens: playbooks written and rehearsed, logging/retention configured, contacts trees current, forensic readiness, IR retainers, tabletop exercises. This is 80% of successful response.

## 2. Detection & Analysis
Alerts fire, analysts triage (everything from the Triage module), incidents get declared with severity. Key deliverables: initial scope, timeline, and a hypothesis of attack path.

## 3. Containment, Eradication & Recovery
- **Containment** — stop the bleeding: isolate hosts, revoke credentials, block infra. Choose timing carefully: premature action tips off attackers; late action spreads damage.
- **Eradication** — remove the threat: malware, persistence, backdoors, attacker accounts. Verify COMPLETELY — partial eradication = re-infection.
- **Recovery** — restore service from clean states, validate integrity, heightened monitoring for re-compromise.

## 4. Post-Incident Activity
Blameless review: timeline, root cause, what detection missed, response gaps, actions with owners and dates. Feed everything back into Preparation. This loop — which you practice in the Incidents module of this simulator — is what "continual improvement" means in a SOC.`,
      },
      {
        id: 'm-ir-l2', title: 'Severity, declaring, and driving an incident', minutes: 4,
        content: `Declaring an incident correctly sets urgency, staffing, and who gets woken up.

## Severity model (typical)
- **SEV-1 Critical** — ransomware, confirmed breach with data theft, DC compromise, active destruction. → All-hands bridge NOW, exec + legal notified.
- **SEV-2 High** — confirmed compromise of server/user, C2, privilege escalation without (yet) data theft. → IR engages within the hour.
- **SEV-3 Medium** — credible suspicion, isolated malware contained by EDR, policy violations with risk. → Same-day investigation.
- **SEV-4 Low** — minor policy violations, single blocked attacks. → Queue-based handling.

## The incident commander pattern
Large incidents need ONE person directing (comms, decisions, priorities) — not the best technical analyst necessarily, but the one who holds the whole picture. Scribes keep the timeline. Subject experts execute.

## Driving to closure
An incident closes when: threat eradicated, service restored, evidence preserved, stakeholders informed, and post-incident actions logged. "The alerts stopped" is NOT closure — attackers go quiet when they notice you.

## Regulatory clocks (know they exist)
GDPR: 72h to notify supervisory authority for personal-data breaches. Sector rules (HIPAA, PCI) have their own clocks. Legal joins early on SEV-1/2 with data involvement.`,
      },
      {
        id: 'm-ir-l3', title: 'Evidence handling basics', minutes: 3,
        content: `Even Tier 1 actions affect evidence. Do no harm:

## Order of volatility (capture first what disappears first)
1. Memory/RAM (gone on power-off — why you ISOLATE, not shut down)
2. Network state (connections, PCAP)
3. Running processes
4. Disk (files, logs)
5. Backups/archives

## Practical rules
- Isolate via network, keep the host RUNNING (memory + encryption keys preserved)
- Capture the PCAP BEFORE blocking the C2 IP
- Work on copies/images, never the original
- Log every action you take with timestamps (chain of custody)
- Write blockers for disks in serious cases
- Do not "have a look" by running tools that modify the system more than necessary

## Why you care
Ransomware negotiation, litigation, insurance claims, law enforcement handover, and post-incident forensics all depend on evidence integrity. Sloppy early response is unrecoverable later.`,
      },
    ],
    quiz: [
      { q: 'Correct NIST phase order:', options: ['Detect → Prepare → Contain → Review', 'Preparation → Detection & Analysis → Containment/Eradication/Recovery → Post-Incident', 'Contain → Detect → Eradicate → Forget', 'Prepare → Eradicate → Detect → Recover'], answer: 1, explain: 'NIST SP 800-61: Preparation, Detection & Analysis, Containment/Eradication/Recovery, Post-Incident Activity.' },
      { q: 'You confirm live ransomware encrypting a file server. FIRST action?', options: ['Power off the server immediately', 'Isolate it from the network but keep it running, and declare SEV-1', 'Wait for the morning shift', 'Email the attacker\'s address in the ransom note'], answer: 1, explain: 'Power-off destroys memory evidence and can make encryption unrecoverable. Isolate + declare SEV-1, protect backups next.' },
      { q: 'Which is the strongest reason an incident should NOT be closed when "alerts stopped"?', options: ['Alerts stopping means it is definitely over', 'Attackers go quiet deliberately when they notice defenders — quiet is not clean', 'Incidents can never be closed', 'The SIEM is probably broken'], answer: 1, explain: 'Silence is not resolution. Closure requires eradication verified, service restored, evidence preserved, stakeholders informed.' },
      { q: '"Order of volatility" tells you to capture ___ first:', options: ['Disk images', 'RAM/memory', 'Email archives', 'Annual backups'], answer: 1, explain: 'Memory vanishes at power-off; disks persist. Hence isolate-but-keep-running.' },
    ],
  },
  {
    id: 'm-net', title: 'Networking for SOC Analysts', icon: 'network', level: 'Intermediate',
    desc: 'The protocols, ports and traffic patterns you must read fluently to dispatch events fast.',
    lessons: [
      {
        id: 'm-net-l1', title: 'Ports and protocols that matter daily', minutes: 5,
        content: `You cannot triage what you cannot read. Memorize these:

## Identity & remote access (attack targets)
- **22 SSH** — brute force / valid-account target; also admin tunneling abuse
- **3389 RDP** — lateral movement favorite;暴露 to internet = near-certain abuse
- **5985/5986 WinRM**, **135 RPC/WMI** — remote execution channels (T1047)
- **445 SMB** — PsExec-style lateral movement + ransomware propagation
- **88 Kerberos**, **389/636 LDAP** — Kerberoasting, domain recon
- **8866 etc. management UIs** — firewall/VPN appliance admin

## Web & egress
- **80/443 HTTP(S)** — everything hides here: C2, exfil, phishing callbacks
- **53 DNS** — tunneling/C2 channel; UDP, tiny records
- **25/587 SMTP** — phishing delivery; internal relay abuse
- **3306/5432 MySQL/Postgres**, **1433 MSSQL**, **6379 Redis**, **27017 Mongo** — DB direct hits
- **1080 SOCKS** — proxy abuse; tunnels

## The questions that dispatch events
Seeing src/dst/port/proto, ask:
- Direction: inbound (attack surface), internal↔internal (lateral), outbound (C2/exfil)?
- Is this port normal FOR THIS ASSET PAIR? (baseline beats port-number prejudice)
- Volume & timing: bulk + off-hours = exfil candidates; metronomic = beaconing

## Reading a flow record
\`src=10.0.2.55:52314 dst=203.0.113.45:443 proto=TCP bytes=38214/912 duration=60s\`
Translates to: workstation opened an outbound TLS session, sent 38KB, received <1KB, exactly a minute. That shape — big out, small in, clockwork timing — is how beacons look before you even see the domain.`,
      },
      {
        id: 'm-net-l2', title: 'Traffic patterns: beaconing, exfil, scanning, tunneling', minutes: 5,
        content: `Four patterns solve most network-side triage:

## Beaconing (C2)
- **Regularity with jitter**: 60s ± 20%; human traffic is bursty, malware is metronomic
- **Size asymmetry**: small requests, chunky responses (commands in, loot/staging out)
- Detection: interval variance analysis, JA3 fingerprinting, domain age
- Note: software updaters poll too — verify by domain reputation + process on host

## Exfiltration
- Volume above the host's own baseline, off-hours, to unfamiliar storage/cloud endpoints
- DLP classifiers + destination reputation decide severity
- Watch DNS-tunnel exfil: many high-entropy TXT subdomains (data encoded in the query names)

## Scanning / recon
- Sequential ports, one/few sources, SYN without completion (half-open)
- Internal scanning = pentest OR compromised internal host doing discovery — verify with change records

## Lateral movement signatures
- Workstation→workstation on 3389/445/5985 (rarely legitimate)
- Workstation→server WMI/PsExec outside change windows
- New admin-share access patterns (ADMIN$, IPC$)
- Authentication anomalies just before the movement (pass-the-hash shows odd logon types)

## Quick reference: what each flow shape suggests
| Shape | Likely meaning |
| --- | --- |
| Metronomic small-out/large-in, TLS | C2 beacon |
| One-time huge out, off-hours | Exfil or backup (check destination class!) |
| Many SYNs, many ports, one src | Scanning |
| Internal→internal on admin ports | Lateral movement / admin work — verify ticket |`,
      },
      {
        id: 'm-net-l3', title: 'Reading raw logs without fear', minutes: 4,
        content: `Raw logs intimidate newcomers; they are actually the MOST honest source. Patterns:

## Syslog style (Linux, firewalls)
\`Jun 30 14:22:01 fw-edge-1: DENY src=203.0.113.45:51234 dst=10.0.1.15:22 proto=tcp rule=BLOCK-INBOUND\`
Timestamp → device → action → 5-tuple → policy. Extract: who, where, what, allowed or denied?

## Windows Event IDs worth memorizing
- **4624/4625** logon success/failure (Logon Type 3 = network, 10 = RDP, 2 = interactive)
- **4688** process creation (with command line if auditing enabled — gold)
- **4720** user account created; **4728/4732** group membership changes (privilege changes)
- **7045** service installed (PsExec signature)
- **1102** audit log cleared (defense evasion — always suspicious)

## JSON logs (cloud, EDR)
Key/value pairs; find the identity fields (user/principal), action (event/verb), source (IP/agent), and result. Then pivot as usual.

## The 3-pass reading method
1. **Skim**: timestamp range, actor, action, result
2. **Extract**: the 5-tuple + identity + outcome into your notes
3. **Pivot**: query for everything else involving those indicators (other times, other assets)

This is exactly what the Terminal module in this simulator drills: \`search 185.220.101.34\` → all events → decide.`,
      },
    ],
    quiz: [
      { q: 'Metronomic outbound TLS every 60s ± 20% jitter from a workstation, small requests / chunky responses. Best hypothesis?', options: ['Software update service', 'C2 beaconing', 'DNS amplification', 'Printer discovery'], answer: 1, explain: 'Regularity + jitter + size asymmetry is the classic beacon profile. Verify with domain intel + host process before blocking.' },
      { q: 'Internal workstation → internal server on port 135 (WMI) with "net group Domain Admins" commands. Most likely?', options: ['Normal Windows behavior, close it', 'Lateral movement / attacker recon', 'Time sync protocol', 'Antivirus update'], answer: 1, explain: 'Workstation-initiated WMI to a server running privilege-discovery commands is attacker reconnaissance post-foothold.' },
      { q: 'Which Windows event ID = "audit log cleared"?', options: ['4624', '1102', '7045', '4720'], answer: 1, explain: '1102 — security log cleared; a hallmark of defense evasion. 4624=success logon, 7045=service install, 4720=user created.' },
      { q: '500 DNS TXT queries with 60-char high-entropy subdomains to one young domain suggests:', options: ['Normal certificate pinning', 'DNS tunneling (C2 or exfil)', 'IPv6 transition', 'Email routing'], answer: 1, explain: 'Encoded data in query names over TXT records is DNS tunneling — a covert channel bypassing egress filters.' },
    ],
  },
  {
    id: 'm-ti', title: 'Threat Intelligence & MITRE ATT&CK', icon: 'crosshair', level: 'Intermediate',
    desc: 'IOCs vs TTPs, intelligence-driven triage, and mapping detections to ATT&CK.',
    lessons: [
      {
        id: 'm-ti-l1', title: 'IOC vs TTP — and why TTPs win', minutes: 4,
        content: `Threat intelligence has a shelf-life hierarchy:

## The pyramid of pain (David Bianco)
- **Hash** (trivial to change — attacker recompiles): hours of value
- **IP / domain** (rotate cheaply): days
- **Network/host artifacts** (tool output patterns): weeks
- **Tools** (specific malware families): months
- **TTPs — tactics, techniques, procedures** (how the human operates): years

Blocking one IP is a transaction. Detecting a TECHNIQUE (e.g., "OAuth grants followed by mail-rule creation") degrades every campaign that uses it.

## Intelligence types by audience
- **Strategic** — trends/actors for C-level decisions
- **Operational** — campaigns, imminent threats, sector targeting
- **Tactical** — TTPs for defenders/detection engineers
- **Technical** — the actual IOCs for blocking/hunting

## Using TI correctly in triage
TI answers "is this indicator known-bad?" — it NEVER answers "is this alert real?" A clean IP can host a fresh phishing kit (young domains are negative-space signals). Absence of intel ≠ absence of threat. Conversely intel hits on stale indicators can be noise. Correlate age + confidence + context.`,
      },
      {
        id: 'm-ti-l2', title: 'MITRE ATT&CK for daily work', minutes: 5,
        content: `ATT&CK is the shared language of offensive behavior. 14 tactics from Reconnaissance to Impact; each contains techniques (e.g., T1110 Brute Force) and sub-techniques (T1110.003 Password Spraying).

## Why you use it daily
- **Alert mapping** tells you WHERE in the kill chain you caught the adversary → what happens next if you do nothing
- **Coverage mapping** reveals blind spots (great heatmap in the Threat Intel module here)
- **Hunting hypotheses** start from un-covered techniques
- **Interview vocabulary** — "map this incident to ATT&CK" is a standard question

## The chain logic (examples you saw in alerts)
- Phishing (T1566) → User Execution (T1204) → PowerShell (T1059.001) → C2 (T1071.001) → Exfil (T1048) → Impact (T1486)
- Recon (T1046) → Exploit (T1190) → Valid Accounts (T1078) → Lateral (T1021) → Kerberoasting (T1558.003) → Domain dominance

## Detection coverage discipline
For each technique ask: do we have a detection? a playbook? telemetry at all? Track gaps as backlog items. "We only see lateral movement AFTER it succeeds" is a finding, not a fact of life.

## Tactic quick-recall
Recon → Resource Dev → Initial Access → Execution → Persistence → Priv Esc → Defense Evasion → Credential Access → Discovery → Lateral → Collection → C2 → Exfil → Impact.`,
      },
      {
        id: 'm-ti-l3', title: 'Campaign tracking and attribution basics', minutes: 3,
        content: `Campaigns connect incidents into stories: same TTPs + infrastructure + targets = one adversary operation.

## Tracking artifacts
- Shared infrastructure (domains on same registrar/name servers, certs, hosting)
- Overlapping TTP sequences (the order of techniques is a fingerprint)
- Targeting patterns (sector, geography, role)
- Timing/timezone clues in operations

## Attribution caution
Names like "Fancy Bear" come from vendors, not courtrooms. In your SOC notes, track by BEHAVIOR CLUSTER ("the crew that phishes HR then abuses OAuth"), because infrastructure names change faster than behaviors. Attribution is intelligence agencies' job; yours is response.

## Feeding your own intel
Every incident you close produces IOCs + TTP observations. Submit to internal intel: "we saw X, watch for Y". A SOC that only consumes intel but never produces it stays dependent. The platform's Threat Intel module lets you browse campaigns and IOCs exactly like a CTI tool.`,
      },
    ],
    quiz: [
      { q: 'Per the Pyramid of Pain, which indicator hurts the attacker MOST when you detect it?', options: ['A malware file hash', 'An IP address', 'A domain name', 'A TTP (technique/procedure)'], answer: 3, explain: 'TTPs require the adversary to change how they operate — expensive and slow. Hashes/IPs/domains rotate cheaply.' },
      { q: 'Threat intel shows NO hits for a domain in an alert. You conclude:', options: ['Definitely safe', 'Nothing — absence of intel is not absence of threat; check domain age and context', 'Block everything anyway', 'The intel feed is broken'], answer: 1, explain: 'New infrastructure (days old) is often the strongest negative signal — feeds have not caught up yet.' },
      { q: 'T1110.003 maps to:', options: ['Phishing with attachments', 'Password spraying', 'Ransomware encryption', 'WMI execution'], answer: 1, explain: 'T1110 Brute Force; .003 = Password Spraying (few attempts against many accounts).' },
      { q: 'The PRIMARY value of mapping detections to ATT&CK is:', options: ['Impressing auditors with diagrams', 'Revealing kill-chain position and coverage gaps systematically', 'Slowing down attackers', 'Vendor compliance'], answer: 1, explain: 'ATT&CK mapping turns "what do we catch?" into a measurable, gap-aware system that drives hunting and engineering.' },
    ],
  },
  {
    id: 'm-vuln', title: 'Vulnerability Management', icon: 'shield-alert', level: 'Intermediate',
    desc: 'CVSS, EPSS and KEV — and how real programs prioritize when everything is "critical".',
    lessons: [
      {
        id: 'm-vuln-l1', title: 'CVSS is not priority', minutes: 4,
        content: `Every scanner shouts "CRITICAL". Good programs prioritize on exploitation reality:

## CVSS (base score)
Severity of the FLAW in isolation: attack vector/complexity, privileges required, impact (C/I/A). Range 0-10. Its weakness: says nothing about whether anyone actually exploits it.

## EPSS (Exploit Prediction Scoring System)
Probability (0-100%) the vulnerability gets exploited in the wild in ~30 days. A CVSS 9.8 with 2% EPSS is often LOWER priority than a 7.5 at 90% EPSS.

## CISA KEV (Known Exploited Vulnerabilities)
The authoritative "already being exploited" catalog. KEV entries jump queues regardless of CVSS.

## The other multipliers
- **Asset criticality** (Tier-0 domain infra vs test VM)
- **Exposure** (internet-facing vs internal-only)
- **Lateral paths** (internal but adjacent to crown jewels)
- **Compensating controls** (WAF blocks the exploit path → effective severity drops)

## Prioritization formula (what this simulator scores)
\`Priority = f(KEV?, EPSS, CVSS, exposure, asset tier, SLA-breach)\`
In practice: KEV + internet + Tier-0 = today. Internal + low EPSS = next patch window.

## SLA model (typical)
Critical 7 days · High 30 · Medium 90 · Low 180. Breaches become risk-acceptance decisions with sign-off — never silent aging.`,
      },
      {
        id: 'm-vuln-l2', title: 'Running the remediation workflow', minutes: 4,
        content: `Vulnerability management is a logistics process, not a scanner license.

## The lifecycle
1. **Discover** — authenticated scanning, CSPM for cloud, SBOM for dependencies
2. **Prioritize** — the formula from lesson 1
3. **Assign** — to the team that OWNS the asset (never to "security" generically)
4. **Remediate** — patch, upgrade, config fix, or compensating control
5. **Verify** — rescan; no verification = no closure
6. **Report & accept** — dashboards for trend; formal risk acceptance for what will not be fixed

## Assignment judgment (the skill)
- Network appliance CVE → Infra/Network team
- Application framework CVE → AppSec + service owner
- Cloud service config → Cloud platform team
- Endpoint library CVE → Endpoint engineering
- Detection gap for unpatchable → SOC detection engineering

## Chasing without annoying
SLA dashboards, escalation ladders (7d → owner, 14d → manager, 30d → CISO), and ALWAYS offering compensating controls as an alternative. You are the risk conscience, not the police.

## Metrics
Mean-time-to-remediate by severity, SLA compliance %, recurrence rate (same vuln back = process failure), coverage % (assets actually being scanned).`,
      },
      {
        id: 'm-vuln-l3', title: 'When vulnerability meets incident', minutes: 3,
        content: `The moment an unpatched box gets attacked, vulnerability management becomes IR.

## The classic arc (watch for it in this simulator's chains)
Scanner flags VPN CVE (open, aging) → attacker exploits it → impossible-travel / suspicious login alerts → C2 → ransomware. The open vulnerability was the incident waiting to happen.

## Your triage duties at the intersection
- Attack on a host with a KNOWN OPEN matching CVE → near-confirmed exploit; escalate immediately
- After any incident: was the entry vector a known open vuln? Whose SLA did it breach? Feed the finding into the post-incident report (this is how VM programs get budget)
- During incidents: pull the victim's vuln inventory FIRST — it usually explains the "how"

## Supply-chain flavor
Dependency CVEs (Log4Shell-class) need SBOM inventory to even know WHERE you are exposed. "Do we use Log4j anywhere?" is a question you must be able to answer in minutes, not weeks — that is the argument for SBOM discipline.`,
      },
    ],
    quiz: [
      { q: 'Vuln A: CVSS 9.8, EPSS 3%, internal test VM. Vuln B: CVSS 7.5, EPSS 91%, KEV, internet-facing. Which first?', options: ['A — higher CVSS always wins', 'B — real exploitation probability + exposure', 'Whichever was found first', 'Both never — they are equal'], answer: 1, explain: 'EPSS + KEV + exposure beats raw CVSS: B is being actively exploited and reachable; A is theoretical.' },
      { q: 'A "critical" on the VPN gateway is 10 days past its 7-day SLA. The correct posture is:', options: ['Silently extend the deadline', 'Treat as formal risk acceptance with sign-off + compensating controls, escalated to management', 'Delete the finding from the report', 'Wait for the attacker to prove it matters'], answer: 1, explain: 'SLA breaches must become explicit, signed risk decisions with compensating controls — never silent aging.' },
      { q: 'Internet attack hits a host whose vuln scan shows the matching CVE open. Your triage should:', options: ['Assume coincidence', 'Treat as likely successful exploitation and escalate for IR-level investigation', 'Close as scanner noise', 'Re-run the scanner first'], answer: 1, explain: 'Known open vuln matching the observed attack is the strongest compromise indicator — go straight to escalation.' },
      { q: 'Typical SLA for a Critical severity finding:', options: ['24 hours', '7 days', '90 days', '1 year'], answer: 1, explain: 'Industry standard: Critical ≈ 7 days, High ≈ 30, Medium ≈ 90, Low ≈ 180 — with breach escalation paths.' },
    ],
  },
  {
    id: 'm-tools', title: 'SIEM, Querying & the Multi-Language Toolbox', icon: 'terminal', level: 'Advanced',
    desc: 'SPL, KQL, Python and a peek at Java/.NET in security engineering — the languages of the trade.',
    lessons: [
      {
        id: 'm-tools-l1', title: 'Query languages you will actually use', minutes: 5,
        content: `Every SIEM is a query engine over logs. The syntax differs; the MENTAL MODEL is identical: filter → aggregate → threshold → enrich.

## Splunk SPL
\`\`\`
index=proxy dst_ip=203.0.113.45
| stats count, sum(bytes_out) as exfil by src_ip, user
| where count > 50 AND exfil > 100000000
\`\`\`

## Microsoft Sentinel KQL
\`\`\`
DeviceNetworkEvents
| where RemoteIP == "203.0.113.45"
| summarize attempts = count(), out = sum(BytesSent) by DeviceName, InitiatingProcessFileName
| where attempts > 50 and out > 100000000
\`\`\`

## Elastic (Lucene/KQL + ES|QL)
\`\`\`
event.dataset: "firewall" and destination.ip: "203.0.113.45"
\`\`\`

## Same question, every tool
"Show me everything involving this IP, grouped by source, with volumes, filtered to suspicious." Once you internalize filter→aggregate→threshold, switching tools is syntax homework.`,
      },
      {
        id: 'm-tools-l2', title: 'Python: the SOC scripting language', minutes: 5,
        content: `Python is the glue of security operations — enrichment, automation, analysis.

## Log analysis with pandas
\`\`\`
import pandas as pd

df = pd.read_json("auth_logs.json")
# Failed vs succeeded per source — the brute-force question
piv = df.pivot_table(index="src_ip", columns="result",
                     values="user", aggfunc="count", fill_value=0)
print(piv[piv["failure"] > 50].sort_values("failure", ascending=False))
\`\`\`

## Beacon detection sketch (interval regularity)
\`\`\`
import statistics
times = sorted(conn_timestamps)
intervals = [b - a for a, b in zip(times, times[1:])]
if intervals and statistics.pstdev(intervals) / statistics.mean(intervals) < 0.25:
    print("Low jitter — beacon candidate (CV < 0.25)")
\`\`\`

## Enrichment automation
\`\`\`
import requests
def check_ip(ip):
    r = requests.get(f"https://api.abuseipdb.example/v1/check",
                     params={"ip": ip}, headers=API_HEADERS, timeout=5)
    d = r.json()
    return {"score": d["abuseConfidenceScore"], "country": d["countryCode"]}
\`\`\`

These are exactly the patterns the simulator's Terminal recreates interactively.`,
      },
      {
        id: 'm-tools-l3', title: 'Where Java and .NET live in security', minutes: 4,
        content: `You asked about the full toolbox — here is the honest map of languages across a security career:

## Where each language earns its keep
- **Python** — triage scripts, enrichment, log analysis, tool glue, SOAR custom steps. The #1 security language.
- **PowerShell / Bash** — endpoint response, Windows forensics artifacts, log collection. Daily driver for DFIR.
- **SQL** — every SIEM is a database; every analyst writes SQL-adjacent queries daily.
- **Java** — large SIEM platforms (Elastic-based tooling, custom Kafka/Logstash processing pipelines), building detection microservices at enterprise scale.
- **C# / .NET** — Windows-native tooling: EDR agent components, Active Directory security tools (BloodHound-style collectors), Azure automation.
- **Go** — modern security tooling (Kubernetes security, eBPF-based sensors, cloud-native agents).
- **JavaScript/TypeScript** — dashboards, SOAR UIs, API integrations (this very simulator is TypeScript).

## What employers actually ask for (Tier 1/2 postings)
Reading SPL/KQL fluently + basic Python scripting + networking fundamentals + one IR framework + clear documentation. That is precisely this simulator's curriculum.

## The deeper engineering path
Detection-as-code (YARA/Sigma rules in CI/CD), SOAR development, data engineering for telemetry pipelines — where the Java/.NET/Go skills compound.`,
      },
    ],
    quiz: [
      { q: 'The universal mental model for SIEM queries is:', options: ['Read every log line manually', 'Filter → aggregate → threshold → enrich', 'Export to CSV and open Excel', 'Restart the SIEM nightly'], answer: 1, explain: 'Every query language implements the same pipeline; syntax is transferable detail.' },
      { q: 'You must quickly analyze 10M exported auth events offline. Best tool?', options: ['Notepad', 'Python with pandas', 'Screenshots', 'A printed report'], answer: 1, explain: 'Pandas is the standard for programmatic log analysis at scale — pivot tables, filtering, statistics.' },
      { q: 'Low coefficient-of-variation in connection intervals suggests:', options: ['Human browsing', 'Beaconing (machine-driven C2)', 'Load balancer health checks only', 'Nothing'], answer: 1, explain: 'Machine-timed callbacks have low jitter variance; human traffic is bursty. A core C2 heuristic.' },
      { q: 'In enterprise security engineering, .NET/C# is MOST associated with:', options: ['Android-only apps', 'Windows-native tooling, EDR components, AD security tooling', 'Web page styling', 'Database storage only'], answer: 1, explain: 'C#/.NET dominates Windows-native security engineering: agents, AD tooling, Azure automation.' },
    ],
  },
  {
    id: 'm-career', title: 'Job-Readiness: Interviews & Growth', icon: 'briefcase', level: 'Beginner',
    desc: 'How to convert simulator practice into interviews, resumes and role progression.',
    lessons: [
      {
        id: 'm-career-l1', title: 'The interview loop for SOC roles', minutes: 4,
        content: `What actually gets asked in Tier 1/2 SOC interviews:

## Guaranteed question archetypes
- "Walk me through triaging this alert" (they hand you a scenario — exactly this simulator's Triage module)
- "What is the difference between FP and benign-true-positive?" (taxonomy precision)
- "When do you escalate?" (judgment + the escalation package content)
- "Explain the IR lifecycle" (NIST phases, in order, with examples)
- "A user clicked a phishing link — what do you do, in what order?" (sequence matters: contain creds first)
- Port/protocol rapid-fire: 22? 53? 445? 3389?
- "Map this attack to ATT&CK" (technique IDs + tactics)

## Behavioral rounds
- Documentation quality (bring an example write-up)
- Handling a flood (prioritization logic: ongoing > critical asset > volume)
- Asking for help appropriately (escalation is a strength with good handoffs)

## Your simulator advantage
You can SAY: "I've triaged hundreds of simulated alerts including multi-stage attack chains — phishing to C2 to ransomware — with a documented accuracy score." Then TALK them through a chain: what fired first, what you checked, how you correlated, when you escalated. Concrete beats theoretical every time.`,
      },
      {
        id: 'm-career-l2', title: 'Resume & portfolio positioning', minutes: 3,
        content: `How to present this practice honestly and effectively:

## Resume lines that work
- "Practiced end-to-end alert triage (classification taxonomy, enrichment, escalation) on a simulated enterprise SOC with live multi-stage attack chains"
- "Executed NIST 800-61 incident response workflows: containment → eradication → recovery → post-incident review"
- "Worked a vulnerability prioritization queue using CVSS + EPSS + KEV with SLA tracking"
- Pair with real fundamentals: networking basics, one query language, home lab (Wireshark + Zeek + a free SIEM)

## Certifications ladder (typical order)
1. **Security+** (foundation, HR filter) → 2. **CySA+ / BTL1** (analyst workflow) → 3. **Splunk Core / SC-200** (tool-specific) → 4. **GCIH / GCIA** (deeper IR/network) → 5. **GREM / GCFA** (specialization)

## The portfolio trio that beats certificates
1. A public writeup: triage one incident end-to-end with timeline and queries
2. A home lab: SIEM ingesting your own traffic, with detections you wrote
3. This simulator's career report: accuracy, MTTD trend, playbook amendments you authored

## Where Juniors stall (avoid these)
Only consuming content without DOING; never writing documentation; memorizing acronyms without scenarios; ignoring networking fundamentals because "the tools do it".`,
      },
    ],
    quiz: [
      { q: 'In an interview you are handed: "C2 beaconing detected on a workstation — walk me through it." Best structure?', options: ['Say "block the IP" and stop', 'Verify (regularity/jitter/JA3) → capture PCAP → isolate host → declare incident → hunt fleet → document', 'Reboot the machine', 'Escalate to the CEO immediately'], answer: 1, explain: 'The ordered, evidence-preserving workflow — the exact C2 playbook from this simulator — is what interviewers want to hear.' },
      { q: 'The strongest junior-SOC portfolio evidence is:', options: ['A list of videos watched', 'A written end-to-end triage walkthrough + home lab with self-written detections', 'Memorizing port numbers only', 'A large LinkedIn network'], answer: 1, explain: 'Demonstrated DOING: documentation, queries, detections built — not consumption metrics.' },
      { q: 'Most sensible certification order for a new analyst:', options: ['GREM → Security+ → Security+', 'Security+ → CySA+/BTL1 → tool cert (SC-200/Splunk) → GCIH', 'No certifications ever', 'Random selection'], answer: 1, explain: 'Foundation → analyst workflow → tool depth → specialization. Matches hiring ladders.' },
    ],
  },
]

export const ACHIEVEMENTS: Array<{ id: string; title: string; desc: string; icon: string; xp: number }> = [
  { id: 'first-triage', title: 'First Blood', desc: 'Complete your first alert classification', icon: 'droplet', xp: 10 },
  { id: 'correct-10', title: 'Pattern Recognizer', desc: '10 correct classifications', icon: 'brain', xp: 30 },
  { id: 'streak-5', title: 'On Fire', desc: '5 correct classifications in a row', icon: 'flame', xp: 25 },
  { id: 'streak-10', title: 'Unerring', desc: '10 correct classifications in a row', icon: 'target', xp: 50 },
  { id: 'first-escalation', title: 'Chain of Command', desc: 'Your first escalation to a higher tier', icon: 'arrow-up', xp: 15 },
  { id: 'good-escalation', title: 'Right Call', desc: 'Escalate a Critical true positive to the IR team', icon: 'phone', xp: 40 },
  { id: 'incident-cdr', title: 'Incident Commander', desc: 'Drive an incident through all NIST phases to closure', icon: 'medal', xp: 80 },
  { id: 'playbook-author', title: 'Playbook Author', desc: 'Amend a playbook with your own step', icon: 'pen', xp: 40 },
  { id: 'playbook-runner', title: 'By The Book', desc: 'Complete all steps of a playbook run', icon: 'book', xp: 30 },
  { id: 'vuln-triage', title: 'Patch Master', desc: 'Correctly prioritize and assign 5 vulnerabilities', icon: 'wrench', xp: 30 },
  { id: 'scholar-1', title: 'Student of the Craft', desc: 'Pass any Academy lesson knowledge check', icon: 'graduation', xp: 40 },
  { id: 'scholar-track', title: 'Certified Analyst', desc: 'Pass a track certification exam (SOC-100 → SOC-501)', icon: 'certificate', xp: 60 },
  { id: 'scholar-all', title: 'Valedictorian', desc: 'Certify on every Academy track', icon: 'award', xp: 150 },
  { id: 'shift-complete', title: 'Shift Survivor', desc: 'Work a full shift and end it', icon: 'coffee', xp: 30 },
  { id: 'storm-rider', title: 'Storm Rider', desc: 'Keep triage accuracy above 80% during a Storm-intensity shift', icon: 'zap', xp: 100 },
  { id: 'level-analyst', title: 'Analyst', desc: 'Reach the Analyst rank', icon: 'shield', xp: 0 },
  { id: 'level-senior', title: 'Senior Analyst', desc: 'Reach the Senior Analyst rank', icon: 'shield-check', xp: 0 },
  { id: 'level-lead', title: 'Lead Analyst', desc: 'Reach the Lead Analyst rank', icon: 'crown', xp: 0 },
]

export const LEVELS = [
  { min: 0, name: 'Trainee', role: 'SOC Analyst Trainee' },
  { min: 100, name: 'Junior Analyst', role: 'Tier 1 SOC Analyst' },
  { min: 300, name: 'Analyst', role: 'Tier 1+ SOC Analyst' },
  { min: 600, name: 'Senior Analyst', role: 'Tier 2 Incident Responder' },
  { min: 1000, name: 'Lead Analyst', role: 'Tier 2/3 Lead' },
  { min: 1600, name: 'SOC Architect', role: 'Detection Engineering Lead' },
]

export function levelFor(xp: number) {
  let cur = LEVELS[0]
  for (const l of LEVELS) if (xp >= l.min) cur = l
  const next = LEVELS.find((l) => l.min > xp)
  return { ...cur, next }
}
