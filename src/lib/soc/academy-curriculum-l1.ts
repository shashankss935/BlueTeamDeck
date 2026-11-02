// ============================================================
// CyberRange SOC — Academy curriculum · Level 1
// SOC Analyst L1 — Foundations. 14 deep lessons, no quizzes.
// ============================================================
import type { AcademyTrack } from './academy-types'

export const L1_TRACK: AcademyTrack = {
  code: 'SOC-101',
  name: 'SOC Analyst Level 1 — Foundations',
  tier: 'L1',
  examId: 'easy',
  blurb: 'Everything a first-shift analyst must know before touching a live queue: how a SOC runs, networking, operating systems, logs, SIEM, the triage workflow, the attacks you will see in week one, and how to write a ticket worth escalating.',
  lessons: [
    // ----------------------------------------------------------
    {
      id: 'l1-01', title: 'What a Security Operations Center actually does', mins: 8,
      sections: [
        { h: 'The mission', md: `A SOC is the team **and** the platform that monitors, detects, triages and responds to security threats across an organization. The mission is brutally simple: **reduce the time between a compromise happening and the organization knowing about it.** Attackers need minutes to exploit; without a SOC, defenders traditionally needed months to notice. Everything you do in a SOC — every query, every ticket, every escalation — exists to collapse that gap.` },
        { h: 'The platform stack you will sit on', md: `- **SIEM** (Splunk, Microsoft Sentinel, Elastic) — centralizes logs, correlates events, fires alerts
- **EDR / XDR** (CrowdStrike Falcon, Microsoft Defender, SentinelOne) — endpoint telemetry plus response actions
- **NDR** (Zeek, Corelight, Darktrace-style) — network detection and full packet capture at key chokepoints
- **TI feeds** — external intelligence: known-bad IPs, domains, file hashes
- **SOAR** — automation of repetitive response steps
- **Ticketing / case management** — where every investigation lives or dies on its documentation` },
        { h: 'How a SOC is organized', md: `Most SOCs run **24/7 in shifts** (follow-the-sun for global teams). A typical shift has a queue owner watching dashboards, analysts working tickets, and an escalation contact for L2/L3. Some SOCs are in-house; many analysts work at **MSSPs** (managed security service providers) watching many customer environments at once. The rhythm of a shift: check the handover notes, work the queue by priority, document everything, hand over cleanly.` },
        { h: 'The metrics that judge a SOC', md: `| Metric | Meaning | What good looks like |
| --- | --- | --- |
| **MTTD** | Mean time to detect | Hours, not months |
| **MTTR** | Mean time to respond/resolve | Driven by process maturity |
| **Dwell time** | How long an attacker sits unnoticed | The metric MTTD exists to shrink |
| **False-positive rate** | Noise percentage of the queue | Tuned down continuously |
| **Time to triage** | Alert age when first touched | Minutes for Critical |` },
        { h: 'What the SOC is NOT', md: `A SOC is not the firewall team, not the help desk, and not a magic box. It cannot see what is not logged — an asset with no telemetry is a blind spot. It does not "prevent" by itself: it **detects and responds**, feeding lessons back to the prevention teams. And it is not a person staring at screens catching hackers in real time — it is a pipeline that filters billions of events down to the few dozen a human should judge.` },
      ],
      tips: [
        'Interview fact: when asked "what does a SOC do?", lead with the mission — collapsing the time between compromise and detection — then talk about the stack.',
        'A SOC can only detect what it can see. When an investigation stalls, the first question is "do we even have telemetry from that asset?"',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-02', title: 'The tier ladder: L1 → L2 → L3 and the roles around them', mins: 8,
      sections: [
        { h: 'Tier 1 — the triage line', md: `**L1 analysts** are the first human eyes on every alert. They monitor queues, perform initial classification (**true positive / false positive / benign**), run enrichment (who owns this host? is this IP known-bad?), take documentation-level containment actions (isolate a host, disable an account), and **escalate with context**. Typical background: CompTIA Security+, a first SOC job. The KPIs that matter: triage speed, escalation quality, and false-positive handling discipline.` },
        { h: 'Tier 2 — the investigation bench', md: `**L2 analysts** take escalated cases and answer the harder question: **what actually happened?** They scope incidents (which hosts, accounts and mailboxes are affected), pivot across log sources, run containment, rebuild infected systems, and own most stakeholder communication. Background: a year or two of L1 plus deeper network and forensics skills — CySA+, BTL1, GCIH territory. L2 is where you stop reading alerts and start reading *adversaries*.` },
        { h: 'Tier 3 — hunters, forensics and detection engineering', md: `**L3** is not "more of the same, harder". It is specialization: **threat hunters** proactively search for undetected adversaries, **DFIR specialists** do disk and memory forensics, and **detection engineers** build and tune the rules L1 lives in. L3 also runs purple-team exercises proving detections actually fire. Background: GCFA/GNFA/GREM-level skills or equivalent hard-won experience.` },
        { h: 'The roles around the tiers', md: `A real SOC also employs a **SOC manager** (people, budget, metrics, shifts), **CTI analysts** (tracking actors, producing IOCs and briefings), **detection engineers** (sometimes inside L3, sometimes separate), and **GRC liaisons** who translate incidents into compliance language. When you read a "SOC analyst" job advert, read the responsibilities, not the title — an L1 seat at a mature SOC and an "analyst" seat at a small MSSP can be entirely different jobs.` },
        { h: 'How promotion actually happens', md: `You move up by demonstrating the **next tier's behavior** at your current tier: L1s who write escalation packages so complete that L2 barely needs to re-investigate get promoted; L2s who propose detection ideas or handle stakeholders calmly become L3/lead candidates. Nobody promotes "the person who closed the most tickets" if the tickets are badly written. Documentation quality is the single most visible promotion signal.` },
      ],
      tips: [
        'The #1 L1 interview question is "walk me through your triage process". The #1 L2 question is "an alert says mimikatz on a domain controller — what do you do in the first 15 minutes?"',
        'Escalation is a strength, not a failure — but only with a complete handoff. An escalation without context just moves the queue burden.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-03', title: 'Networking fundamentals I: addressing and core protocols', mins: 10,
      sections: [
        { h: 'IP addresses: who is inside, who is outside', md: `Every connection has a **source IP** and a **destination IP**. The first triage reflex is classification: is the source **internal (RFC 1918 private ranges)** or **external (public)**? Private ranges you must know cold: \`10.0.0.0/8\`, \`172.16.0.0/12\` (yes, 172.16–172.31), \`192.168.0.0/16\`. Special addresses: \`127.0.0.1\` (localhost), \`169.254.x.x\` (APIPA — a host that failed to get DHCP), \`0.0.0.0\` (unspecified). A "malware callback" to 127.0.0.1 is almost certainly a misconfigured app, not an attack.` },
        { h: 'TCP vs UDP — and why it matters in alerts', md: `**TCP** is connection-oriented: a three-way handshake (**SYN → SYN-ACK → ACK**), then guaranteed, ordered delivery. Most enterprise traffic (HTTP/S, SSH, RDP, SMB) is TCP. **UDP** is fire-and-forget: DNS, DHCP, NTP, VoIP, gaming. In alerts the difference matters: a flood of TCP SYN packets without completion is a **scan or SYN flood**; unusual outbound UDP on port 53 to a strange resolver can be **DNS tunneling**; QUIC is HTTP over UDP/443 and can blind appliances that only inspect TCP.` },
        { h: 'The ports you must know on sight', md: `| Port | Protocol | Analyst note |
| --- | --- | --- |
| 22 | SSH | Admin access; brute-force target |
| 53 | DNS | Tunneling/exfil channel |
| 80 / 443 | HTTP / HTTPS | Most C2 hides here |
| 445 | SMB | Lateral movement king (Windows) |
| 3389 | RDP | Brute force + BlueKeep-class worms |
| 25 / 587 | SMTP | Email out |
| 389 / 636 | LDAP / LDAPS | Directory queries |
| 88 | Kerberos | Ticket attacks |
| 5985 / 5986 | WinRM | Remote management, abused for exec |
| 1337/4444/etc | "Hacker" ports | Meterpreter & friends — high-signal |` },
        { h: 'DNS: the phone book (and the exfil channel)', md: `**DNS** turns names into IPs. From memory: stub resolver → recursive resolver → root → TLD (.com) → authoritative server, answer cached with a **TTL**. Analyst-relevant DNS facts: a host querying many **newly-registered domains** or domains with very long labels / high **entropy** (e.g. \`a8f3k2...9x.evil.xyz\`) is a classic **DNS tunneling** or **DGA (domain generation algorithm)** signature — malware encodes data inside subdomains to evade firewalls that only watch HTTP.` },
        { h: 'DHCP and NAT: finding the real host', md: `**DHCP** hands out IP configuration (offer/accept); DHCP-assigned addresses change, so investigators pivot on the **MAC address** or the hostname from the lease table — the IP you see in a 3-day-old log may belong to a different machine today. **NAT** means many internal hosts share one public IP: a firewall log showing your company egress IP tells you nothing about *which* workstation made the connection. You need the internal translated address — always ask for "pre-NAT and post-NAT" when requesting logs.` },
        { h: 'HTTP and TLS: what an analyst can still see', md: `Even with **TLS** encrypting payloads, the metadata screams: the **SNI** field in the TLS ClientHello leaks the destination hostname, destination IP, byte counts and timing remain visible, and **JA3/JA3S** fingerprints identify the client/library — a Python \`requests\` script, a browser, and a malware sample each present a different fingerprint. HTTPS is not invisible; it is metadata-rich.` },
      ],
      tips: [
        'Memorize the RFC 1918 ranges and the top-10 ports before your first shift. Everything else in network triage builds on that reflex.',
        'When requesting firewall logs, always ask for pre-NAT addresses — otherwise you cannot map traffic back to a workstation.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-04', title: 'Networking fundamentals II: what normal looks like', mins: 8,
      sections: [
        { h: 'Why baselines beat signatures', md: `The most powerful question in network triage is not "is this malicious?" but **"is this normal for this environment?"** An outbound TLS connection to a cloud provider is boring — unless the finance workstation that never leaves the LAN suddenly makes 2 GB of it at 03:00. Learn what your environment's normal is: business hours, egress points, typical destinations (patch servers, AV consoles, cloud SSO), typical volumes. Attacks hide in the *deviation*, not in a magic signature.` },
        { h: 'Windows host "phoning home" — the good kind', md: `A Windows fleet legitimately talks to: Microsoft update endpoints, Windows Defender/AV cloud (port 443), telemetry endpoints, licensing/KMS, NTP for time sync, and your internal DCs for Kerberos/LDAP/SMB. EDR agents beacon to their cloud console **regularly and constantly — that low-jitter periodicity is a good beacon, not C2**. The skill is distinguishing vendor beacons from attacker beacons: check the destination domain's registration, the process making the connection, and whether other hosts show the same pattern.` },
        { h: 'Proxies, VPNs and the perimeter blur', md: `Most enterprises force web traffic through a **proxy** — meaning "web logs" live in the proxy, not the firewall, and the true client is a field inside the proxy log. **VPNs** (site-to-site and remote-access) create IP ambiguity: the same 10.x range may be an office *or* a VPN pool. Always resolve which **VPN concentrator / site** an internal IP belongs to before declaring "lateral movement" — half of scary internal-to-internal traffic is just a remote user's laptop reaching a file server through the VPN.` },
        { h: 'Signs of trouble in connection data', md: `- **Long-lived, low-volume, regular outbound connections** — beaconing C2
- **Connections to newly-registered domains** (days old) or **wildcard TLS certs**
- **Non-standard ports for standard protocols** (HTTPS on 8443 to a residential IP)
- **One internal host touching many others on 445/3389/22** — lateral movement or a scanner
- **Massive outbound volume to one destination** — data exfiltration
- **DNS queries with huge or high-entropy subdomains** — tunneling` },
        { h: 'Reading a firewall log line', md: `A typical line gives you: timestamp, action (allow/deny), direction, protocol, **pre/post-NAT source and destination**, ports, and sometimes user or rule name. Triage order: what was **denied** (noise, usually), what was **allowed inbound** (rare and precious), and what was **allowed outbound** (the hunting ground). An allowed inbound connection to a workstation is inherently worth questions: why is the internet reaching a laptop?` },
      ],
      tips: [
        'Before escalating "suspicious outbound", check three things: the process making the connection, the destination domain age, and whether 500 other hosts do the same thing.',
        'Ask for the environment diagram: egress points, proxy paths, VPN pools, and DMZ ranges. It converts half your "weird traffic" alerts into known-good.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-05', title: 'Windows fundamentals for analysts', mins: 10,
      sections: [
        { h: 'Processes: the good, the normal, the suspicious', md: `Know the legitimate baseline before you can spot the anomaly. Parent-child relationships matter more than names: \`explorer.exe\` launching \`winword.exe\` is normal; \`winword.exe\` launching \`cmd.exe\` is a macro attack; \`excel.exe\` spawning \`powershell.exe\` is essentially always bad news. Signed-but-abused binaries (**LOLBins**) like \`certutil.exe\`, \`mshta.exe\`, \`rundll32.exe\`, \`regsvr32.exe\` downloading files are high-signal detection cases.` },
        { h: 'The event log is your crime scene', md: `Windows Event Log is organized by channels: **Security** (logons, object access), **System** (services, drivers), **Application**, plus **Sysmon** and **PowerShell/Operational** if deployed. The event IDs you will use daily as L1:
| Event ID | Meaning |
| --- | --- |
| 4624 / 4625 | Successful / failed logon |
| 4688 | Process creation (with command line if enabled) |
| 4720 | User account created |
| 4728 / 4732 | Added to security group |
| 7045 | New service installed (persistence!) |
| 4672 | Special privileges assigned at logon |
| 1102 | **Audit log cleared** — classic attacker move |` },
        { h: 'Logon types decode the story', md: `Inside event 4624, the **Logon Type** field tells you *how* someone logged on: **Type 2** interactive (keyboard), **Type 3** network (SVC/share access — the lateral movement type), **Type 4** batch (scheduled task), **Type 5** service, **Type 7 unlock**, **Type 10 RemoteInteractive (RDP)**, **Type 8 NetworkCleartext**. A Type 3 logon to a server from a workstation at 02:00 with no ticket in the change window is exactly the "why?" you get paid to ask.` },
        { h: 'Active Directory in five minutes', md: `**AD** is the directory every Windows shop authenticates against. Objects: users, computers, groups, all in a hierarchy of **OUs**. Authentication is **Kerberos** (tickets from a KDC — the DC), and authorization flows through **group membership**. From a SOC view: Domain Admins accounts are the crown jewels; the **KRBTGT** account is the golden-ticket forging key; service accounts with weak passwords are the soft underbelly; and delegation/ACL misconfigurations are how attackers hop from a helpdesk account to domain dominance (BloodHound maps these paths).` },
        { h: 'Where malware lives on Windows', md: `Common persistence and drop locations: \`%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\` (startup folder), **Run/RunOnce registry keys** (\`HKCU\\...\\Run\`), scheduled tasks, services (event 7045), WMI subscriptions, and DLL search-order hijacking next to legit apps. Droppers land in \`%TEMP%\`, \`%APPDATA%\`, \`C:\\Users\\Public\`, or \`C:\\ProgramData\`. A hash hit in \`%TEMP%\` plus a Run key pointing at it is a complete infection story you can write up in three lines.` },
        { h: 'Handy triage commands', md: `\`\`\`
tasklist /v                          # processes with user context
wmic process get name,parentprocessid,commandline
Get-WinEvent -LogName Security -MaxEvents 50
Get-ScheduledTask | ? State -ne Disabled
reg query HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run
\`\`\`
These are read-only and safe on any endpoint you have access to.` },
      ],
      tips: [
        'Event 1102 (audit log cleared) on a workstation deserves an escalation-worthy look 100% of the time — apps rarely clear logs; attackers do.',
        'When investigating a suspicious process, always ask "who was the parent?" — the parent tells you the entry vector; the child tells you the payload.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-06', title: 'Linux fundamentals for analysts', mins: 8,
      sections: [
        { h: 'Files, permissions and the places that matter', md: `Linux permissions read \`-rwxr-xr-x\`: owner, group, others — **r**ead, **w**rite, e**x**ecute. SUID bits (\`rwsr-xr-x\`) let a binary run as its owner — a SUID \`bash\` is instant privilege escalation. Investigation hot paths: \`/var/log/\` (the logs), \`/etc/passwd\` + \`/etc/shadow\` (users/hashes), \`/etc/cron.*/\` and \`/var/spool/cron\` (scheduled persistence), \`/tmp\` and \`/dev/shm\` (dropper landing zones), \`~/.ssh/authorized_keys\` (attacker backdoor #1), \`/etc/sudoers\` (who is root), and shell history files \`~/.bash_history\`.` },
        { h: 'The auth log: logons in Linux speak', md: `On Debian-family systems \`/var/log/auth.log\` (Red Hat family: \`/var/log/secure\`) records every authentication attempt via **sshd**, **sudo**, and **su**. You will learn the anatomy of attacks here: \`Failed password for invalid user admin\` lines repeated 500 times is a brute force; \`Accepted publickey for deploy\` from an unknown IP at 04:00 is the compromise you are hunting. \`last\`, \`lastb\` (failed logins) and \`w\` give quick summaries.` },
        { h: 'Processes, services and the TTY tells', md: `\`ps auxf\` shows the process tree; a web-server child spawning \`bash\` is a webshell executing commands. Look at the **TTY** column: a shell with \`?\` (no terminal) owned by a daemon is suspicious — interactive shells normally have a terminal. \`systemctl list-units --type=service\` and \`systemctl status <name>\` reveal rogue services; user-level services hide under \`~/.config/systemd/user/\`. \`lsof -i -P\` lists who owns every network connection — the process-to-connection pivot.` },
        { h: 'Persistence patterns on Linux', md: `- **Cron jobs** (\`crontab -l\` per user, plus \`/etc/cron*\`) — most common miner persistence
- **SSH authorized_keys** — attacker adds a key and walks in forever
- **systemd services/timers** — legitimate-looking names like \`sys-updated\`
- **/etc/rc.local, shell profile files** (\`~/.bashrc\`, \`/etc/profile.d/\`) — run-at-logon code
- **Immutable bit** (\`chattr +i\`) on malware — "Operation not permitted" when you try to delete means check attributes with \`lsattr\`
- **Rootkits** — compare \`ls\` output with \`/proc\`; if files disappear, escalate to forensics` },
        { h: 'Logs beyond auth', md: `\`/var/log/syslog\` (Debian) or \`/var/log/messages\` (RHEL) is the general system log; web servers keep \`/var/log/apache2/access.log\` or nginx equivalents (every request, user-agent, and status — webshell hunting ground); \`/var/log/audit/audit.log\` is auditd's output when the enterprise has it. \`journalctl\` queries the systemd journal: \`journalctl -u ssh --since "1 hour ago"\`. Linux log retention is usually short (days) — capture what you need the moment you see it.` },
      ],
      tips: [
        'First five commands on a suspect Linux box: `ps auxf`, `ls -la /tmp /dev/shm`, `crontab -l`, `cat ~/.ssh/authorized_keys`, `lsof -i -P`. Two minutes, huge coverage.',
        'Crypto-miners are the cockroaches of Linux: kill one process and cron resurrects it. Find the persistence first, then kill.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-07', title: 'Log sources and the telemetry pipeline', mins: 8,
      sections: [
        { h: 'What each source can actually see', md: `| Source | Sees | Blind to |
| --- | --- | --- |
| Firewall | Allowed/denied flows, NAT | Payloads (TLS), pre-auth endpoint detail |
| Proxy | URLs, users, categories, user-agents | Non-HTTP traffic |
| DNS server | Every name query | What happened after resolution |
| Windows Event/Sysmon | Processes, logons, registry, network per host | Anything on hosts without agents |
| EDR | Deep endpoint behavior + response | Network-only attacks |
| Mail gateway | Full email metadata, verdicts | Mail between internal users (sometimes) |
| Cloud (CloudTrail, Entra) | API calls, sign-ins | On-prem activity |
| VPN | Who connected, from where, when | What they did after |` },
        { h: 'How logs get to your screen', md: `The pipeline: **agent or syslog forwarder** on the source → collector/shipper (rsyslog, Fluentd, Elastic agent, Splunk UF) → parsing/normalization → storage/index → correlation rules → **alert** → queue → you. Two L1-relevant consequences: (1) a parse failure means the field you filter on may be empty for some vendors — always sanity-check with a raw search; (2) **ingest delay** means the freshest minutes may not be searchable yet — correlate timestamps, not "now".` },
        { h: 'Formats you will meet', md: `- **Syslog**: \`<priority>timestamp host tag: message\` — the classic
- **CEF / LEEF**: ArcSight/QRadar structured formats with key=value fields
- **JSON**: cloud APIs (Azure, AWS) speak it natively
- **Windows EVT/EVTX**: binary format; exported as XML/JSON by the pipeline
- **CSV**: exports, proxies of a certain age
The universal move when a log looks foreign: find the timestamp, find the source, find the action. Everything else is decoration.` },
        { h: 'Time: the silent investigation killer', md: `Logs arrive in **UTC**, screens show **local time**, attackers live in the gap. Before correlating two sources: confirm both timestamps' timezones, and beware clock drift on unmanaged devices. In your ticket, **always state the timezone you are using**. An event at "14:00" is meaningless; "14:00 UTC (22:00 local)" is evidence.` },
        { h: 'Coverage gaps: where attackers hide', md: `The mature answer to "do we see this?" is a coverage map: which log sources exist, from which assets, retained for how long. The classic gaps: DMZ appliances nobody forwards, legacy OT/ICS segments, cloud shadow-IT subscriptions, and **endpoints without EDR**. When an alert references an asset with no telemetry, that fact goes in the ticket — it changes the response (maybe: deploy an agent / capture volatile data first).` },
      ],
      tips: [
        'When a query returns nothing for a host, first verify the host actually ships that log type — "no events" and "no telemetry" look identical in a search bar.',
        'Write every timestamp in your tickets with an explicit timezone. Future-you (and the lawyers) will be grateful.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-08', title: 'SIEM fundamentals: from search to detection', mins: 9,
      sections: [
        { h: 'What a SIEM actually is', md: `A **SIEM** is three things glued together: a **log collector** at scale, a **search/correlation engine** (it is fundamentally a database with a time index), and an **alerting/dashboards layer** on top. Splunk (SPL), Microsoft Sentinel (KQL) and Elastic (KQL/DSL/Lucene) differ in syntax but share the same mental model — learn the model once and the languages become dialects.` },
        { h: 'The universal query mental model', md: `Every useful SIEM query is the same four beats:
\`\`\`
1. FILTER    — index, time range, source, field conditions
2. AGGREGATE — count, distinct, sum, stats by field
3. THRESHOLD — "more than N", "less than N", "spike vs baseline"
4. ENRICH    — join user/asset tables, TI lookups, geo
\`\`\`
"Show me failed SSH logons (filter), count by source IP (aggregate), more than 10 in 5 minutes (threshold), with GeoIP (enrich)" works in every SIEM on earth.` },
        { h: 'SPL and KQL: the two dialects you will meet', md: `\`\`\`
# Splunk SPL — failed logons by source
index=os_linux "Failed password"
| stats count by src_ip, user
| where count > 10

# Microsoft Sentinel KQL — same hunt
SyslogEvent
| where EventMessage contains "Failed password"
| summarize Count=count() by SourceIP, User
| where Count > 10
\`\`\`
Notice they are the same query wearing different syntax. Free-tier Sentinel (Azure) plus a home lab is the cheapest way to get fluent.` },
        { h: 'Dashboards vs investigations', md: `Dashboards answer known questions on a schedule (queue health, top talkers, MTTD trends). Investigations ask ad-hoc questions ("has this hash appeared anywhere else?"). L1 lives mostly in the alert view and basic pivots; but the analyst who can drop to raw search when the alert card is thin becomes the L1 that L2 trusts. Keep a personal cheat-sheet of your five most-used pivots: by host, by user, by hash, by IP, by process.` },
        { h: 'Correlation: how an alert is born', md: `A **detection rule** is the codified version of an analyst's question: "if X happens N times in M minutes from asset type Y, alert severity Z." Scheduled rules run on a timer; streaming rules evaluate continuously. When you inherit a noisy rule, your **false-positive reason codes** (documentation discipline again) are exactly what detection engineering needs to tune it. You are the sensor's feedback loop.` },
        { h: 'Search hygiene for fast triage', md: `- Narrow the **time range first** — it is the single biggest performance lever
- Filter at the **index/source** level before field-level conditions
- Read the **raw event**, not just the extracted fields, before concluding anything
- Save queries you will reuse; your future shift-self inherits your saved searches
- When results look weird, check for **parse errors or dropped logs** before theorizing about attackers` },
      ],
      tips: [
        'Learn "filter → aggregate → threshold → enrich" as a mantra. In interviews, describing this pipeline is what separates "I used Splunk" from "I can search".',
        'The raw event is ground truth. Extracted fields can lie (parser gaps); the raw line usually cannot.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-09', title: 'The alert triage workflow end to end', mins: 9,
      sections: [
        { h: 'The lifecycle of an alert', md: `An alert is born when a detection fires and dies when a human closes it with a documented reason. Stations of its life: **New → Investigating → Enriched → Classified** (true positive / false positive / benign true positive) **→ Escalated or Resolved → Closed**. Every state transition should leave a note. An alert that closes without a reason is a defect — it poisons metrics and blocks tuning.` },
        { h: 'Priority is not severity', md: `**Severity** is what the alert *is* (how bad if true). **Priority** is what *you do about it now* — severity × asset criticality × confidence × business hours. A Critical on a decommissioned test VM may wait; a Medium on the domain controller during a change freeze may jump the queue. Mature SOCs publish a matrix: severity × asset class → response SLA. Until you internalize the matrix, ask your lead; never invent urgency.` },
        { h: 'The five-step triage loop', md: `1. **Understand the detection** — what rule fired, what is it *trying* to catch? Read the rule logic, not just the title.
2. **Enrich** — resolve the players: what asset (role, criticality, owner), what user (department, privilege), what remote IP (GeoIP, ASN, TI), what hash (TI, sandbox verdict).
3. **Verify with context** — is this behavior normal *here*? Baselines, history, change tickets, the asset's peers.
4. **Classify** — TP / FP / benign-TP, with a written reason and evidence references.
5. **Act** — escalate with a complete package, or resolve with containment if within your runbook authority, always documenting.` },
        { h: 'Classification taxonomy: getting the words right', md: `- **True positive (TP)** — the detected behavior is malicious and real
- **Benign true positive (BTP)** — the behavior happened but is authorized/expected: the pentest team, the vulnerability scanner, the new monitoring agent. Still document what made it benign.
- **False positive (FP)** — the detection logic misfired on legitimate activity. Record a **reason code** (e.g. "corporate scanner IP not allow-listed") — this is gold for tuning.
The precision of these three labels is what makes queue metrics meaningful.` },
        { h: 'When to escalate', md: `Escalate when: the case is confirmed malicious beyond your runbook; containment requires authority or access you lack; scoping needs data you cannot reach (e.g. raw packet capture); or the case crosses boundaries (legal, HR, multiple customers). Escalating early with a thin package is better than late with a perfect one — but a thin package *with clear evidence references and current state* still beats a vague "looks bad".` },
        { h: 'The escalation package (your product)', md: `A complete handoff contains: **alert IDs and titles**, what fired and when, the assets/users in scope, what you verified (queries run, with results), enrichment verdicts (TI, geo, sandbox), your working hypothesis, actions already taken, and recommended next steps with owners. Written so the receiving analyst needs zero re-work. This document *is* your professional reputation.` },
      ],
      tips: [
        'Before classifying any alert, ask "what is this detection trying to catch?" — half of misclassifications come from reacting to the alert title instead of the rule logic.',
        'Benign-true-positive is a first-class classification, not a cop-out — but it requires the same evidence as a TP: what made it authorized?',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-10', title: 'Enrichment: the analyst lookup toolkit', mins: 7,
      sections: [
        { h: 'Enrichment is triage fuel', md: `Raw alerts are names and numbers. Enrichment turns them into decisions: is this IP a known scanner? Is this domain 3 days old? Is this hash sandbox-detonated malware? Who owns this laptop? L1 enrichment is a repeatable loop — **resolve → lookup → verdict → record** — and speed comes from having the loop memorized, not from any single tool.` },
        { h: 'IP and domain intelligence', md: `For an external IP: **GeoIP** (country/city — is login from Lagos plausible for this user?), **ASN/owner** (hosting company? residential ISP? a VPN exit?), **TI reputation** (VirusTotal, AbuseIPDB, AlienVault OTX, vendor feeds). For a domain: **WHOIS/registration age** (registered yesterday = red flag), **registrar and name servers**, passive DNS (what IPs did it resolve to over time — shared infrastructure exposes actor clusters). Always record *which* source gave the verdict and when — feeds disagree.` },
        { h: 'Hash, URL and sample lookups', md: `File hashes (MD5/SHA1/SHA256) lookup against VirusTotal and internal history: has this hash ever appeared in our environment before? A URL can be checked with **urlscan.io** (safe render + screenshot, no detonation on your network) — look at the page, the redirect chain, and the IP it sits on. Never open suspicious links from your analysis VM on the corporate network; use the sandbox services designed for it.` },
        { h: 'Internal context: the often-faster half', md: `The best enrichment is often internal: the **CMDB/asset inventory** (what is this host — role, owner, criticality, OS), the **user directory** (department, title, privilege, manager), the **VPN/DHCP records** (was that user even connected?), and **prior tickets** (has this asset produced alerts before? is this the third phishing report from this team this week?). Internal context frequently resolves an alert in seconds — external TI just confirms what you already suspect.` },
        { h: 'Writing enrichment down', md: `Every lookup you do belongs in the ticket, formatted so the next reader can re-verify: source, query, timestamp, verdict, and a link. "VT: 42/68, first seen 2026-10-30" beats "looks malicious". If the case escalates, your enrichment notes become the foundation of the incident timeline — and if it closes as FP, they become the evidence for tuning.` },
      ],
      tips: [
        'VirusTotal verdicts are votes, not truth — a 3/68 "clean" on a fresh sample just means nobody has detonated it yet. Fresh + low detection + newly-registered domain = treat as hostile.',
        'Check internal history (same hash/IP/user in past tickets) before external feeds. Your own environment is the highest-fidelity intel source you have.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-11', title: 'The attacks an L1 sees every week', mins: 9,
      sections: [
        { h: 'Phishing', md: `Still the #1 initial access vector. Variants: credential harvesting links, malicious attachments (macro docs, ISO/img containers, shortcut files), and **BEC** (business email compromise — no payload, just social engineering a wire transfer). Your job on a phishing alert: identify recipients, who opened/clicked, whether credentials or endpoints are compromised, purge the mail, block the IOCs, reset exposed credentials. Speed matters — the attacker is racing you.` },
        { h: 'Brute force and password spraying', md: `**Brute force** = many guesses against one account (visible as 4625 storms in Windows auth or sshd "Failed password" floods). **Password spraying** = one good guess ("Winter2026!") against *many* accounts — far quieter and it defeats account lockout policies. The tell: a single source IP (or a small set) producing small failure counts across many distinct usernames. Check whether **any** attempt succeeded, and lock/reset immediately if so.` },
        { h: 'Malware: droppers, stealers, ransomware', md: `**Droppers/loaders** land first (often via phishing or exploits), then fetch the real payload. **Infostealers** grab browser passwords, cookies and sessions and quietly egress them — the stolen session cookies power follow-up "valid login" attacks. **Ransomware** is the loud finale: mass file encryption plus often exfiltration beforehand ("double extortion"). An L1 catching the dropper stage is the difference between "reset one laptop" and a company-wide incident.` },
        { h: 'C2 beaconing', md: `Compromised hosts call their operator — **command and control**. Over HTTP/S it looks like regular periodic requests (the malware "phone home" on an interval, often with **low jitter** — machine-timed, not human-bursty); over DNS it looks like odd high-entropy queries. Detection heuristics: connection regularity, destination domain age, JA3 fingerprints, and user-agent oddities (a "Chrome" UA from a process that is not Chrome).` },
        { h: 'Scanning and reconnaissance', md: `External **port scans** against your perimeter are ambient noise — internet background radiation. They matter when: the scan **precedes** a compromise of the scanned service, it targets something that should not be exposed at all (why is RDP internet-facing?), or it comes from an internal host (internal scanning = hands on keyboard or a rogue device — much higher priority).` },
        { h: 'The chain, not the event', md: `These attacks come in **chains**: phishing → credential theft → sign-in → OAuth/mailbox rules → exfiltration. Or: phishing → dropper → C2 → lateral movement → ransomware. As L1 you usually see one *link*. The professional habit: when you confirm one link, always check the adjacent links — if you found the phishing email, check for C2 on the recipients' endpoints; if you found C2, check what dropped it and where those credentials went.` },
      ],
      tips: [
        'Internal port scan > external port scan, always. External scans are weather; internal scans are an intruder or a misconfigured asset — both need an answer.',
        'When you confirm any single stage of an attack chain, spend five minutes checking the stages before and after it. Catches are rarely single alerts.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-12', title: 'Email analysis fundamentals', mins: 8,
      sections: [
        { h: 'Anatomy of an email for defenders', md: `Beneath the pretty client view lives **MIME**: headers (envelope story) + parts (body, HTML, attachments). Key headers: **From** (easily forged — display only), **Return-Path / MAIL FROM** (the envelope sender), **Reply-To** (where replies actually go — set to the attacker in BEC), **Received chain** (the relay path, read **bottom-up**), **Message-ID** (should exist and be unique), **Authentication-Results** (SPF/DKIM/DMARC verdicts — your fastest verdict source).` },
        { h: 'SPF, DKIM, DMARC in one table', md: `| Mechanism | Checks | Verdict you want |
| --- | --- | --- |
| **SPF** | Is the sending IP authorized for the envelope domain? | \`pass\` |
| **DKIM** | Is the message cryptographically signed and unmodified? | \`pass\` |
| **DMARC** | Do From: domain and SPF/DKIM domains align, and what to do on fail? | \`pass\` |
**A pass on all three does not mean safe** (attackers configure SPF/DKIM/DMARC on their own domains), but a *fail* is near-instant confirmation of spoofing. Combinations tell stories: SPF pass + DMARC fail = spoofing via an authorized relay.` },
        { h: 'Attachments and links', md: `Dangerous-by-default: macro-enabled Office (\`.docm\`, \`.xlsm\`, and \`.doc/.xls\` in older shops), \`.iso/.img/.vhd\` containers (bypass MOTW), \`.lnk/.url\` shortcuts, \`.js/.vbs/.hta\` scripts, \`.zip\` with password in the email body (the password exists to defeat your AV). Get the **SHA256** of any attachment, check TI, and never detonate on your workstation — detonate in the sandbox. For links: check the **displayed text vs actual href**, expand shortened URLs safely (urlscan.io), and inspect redirect chains.` },
        { h: 'The phishing report workflow', md: `When a user reports a suspicious email: (1) pull the **original .eml/.msg with full headers** — forwarded pretty text is evidence-free; (2) verify authentication results; (3) search the mail gateway for **all recipients** of the same Message-ID/sender/campaign; (4) identify who opened, clicked, or submitted credentials (gateway telemetry, proxy logs, endpoint); (5) purge from all mailboxes; (6) block IOCs; (7) reset exposed credentials; (8) document the campaign. The report button works only if this loop is fast — thank your users.` },
        { h: 'BEC: the attack with no payload', md: `Business email compromise is pure social engineering: spoofed or compromised executive mailbox, urgent wire request, "keep this confidential". No malware, no links — nothing for a gateway to flag. Defenses are process controls (verify by phone, dual approval) plus mailbox monitoring (new inbox rules, forwarding changes). As an analyst, a BEC report means: check the executive mailbox for compromise first (rules, OAuth grants, impossible travel), then involve finance and legal — money movement is time-critical.` },
      ],
      tips: [
        'Read the Received chain bottom-up; the topmost hop is the one your gateway trusts least. The bottom hop tells you where the message truly entered the mail system.',
        'Password-protected zip attachments are malicious until proven otherwise — the password exists specifically to defeat automated scanning.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-13', title: 'Incident response basics: NIST 800-61', mins: 8,
      sections: [
        { h: 'The lifecycle you must recite on demand', md: `NIST SP 800-61 defines the IR lifecycle: **Preparation → Detection & Analysis → Containment, Eradication & Recovery → Post-Incident Activity**. It is a loop, not a line — every incident feeds preparation. L1 lives mostly in **Detection & Analysis** (you are the detection surface) and supports containment with documentation. Knowing which phase an incident is in tells you what the *next* action is — that question ("what phase are we in?") is the steering wheel of every incident call.` },
        { h: 'Preparation: the phase that decides everything', md: `Incidents go well when the boring stuff was done before: contact trees tested, playbooks written for the top scenarios (phishing, ransomware, BEC, credential compromise), logging coverage verified, EDR deployed, backups *restored* (not just taken), and table-top exercises run. As an analyst you contribute by writing runbooks after each incident — the muscle memory of a SOC is its playbook library.` },
        { h: 'Detection & Analysis: your home phase', md: `Activities: validate the alert (is it real?), **scope** it (one host or fifty? one account or the domain?), build the timeline (first compromise event → actions observed → now), and declare an incident with an initial severity. The scoping reflex is what separates L1 from L2 thinking: every confirmed malicious artifact begs three questions — where else does this hash appear, what else did this account touch, what else did this host talk to?` },
        { h: 'Containment vs eradication vs recovery', md: `**Containment** stops the bleeding: isolate the host (EDR network containment), disable the account, block the C2 domain, purge the mail. **Eradication** removes the root cause: delete persistence, patch the exploited service, rebuild the owned endpoint. **Recovery** restores service: rejoin cleaned/rebuilt systems, restore data, monitor for recurrence. A classic L1-adjacent mistake: jumping to eradication (wipe the box!) before containment and evidence capture — you destroy the artifacts that tell you how far it spread.` },
        { h: 'Post-incident: the phase that builds careers', md: `The **post-incident review** (blameless, evidence-based) answers: what happened, timeline, what detection caught it (or why not), what slowed response, and what changes — new detections, tuned rules, patched systems, process fixes. Writing the incident report and contributing detection ideas in this phase is the most career-accelerating document an L1/L2 can produce. The SOC that skips post-incident review is doomed to repeat its incidents.` },
      ],
      tips: [
        'On every incident call, ask "which NIST phase are we in?" — it instantly surfaces whether you need more scoping, containment authority, or cleanup.',
        'Never eradicate before you contain and capture evidence. Wiping the first compromised host often destroys the only record of the entry vector.',
      ],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-14', title: 'Tickets, handoffs and shift communication', mins: 7,
      sections: [
        { h: 'A ticket is an investigation document', md: `Write tickets for two audiences: **the analyst who continues the case tomorrow** (they were not in your head) and **the auditor/lawyer in two years** (they see only the record). The anatomy that never fails: Summary (what happened, one paragraph) → Evidence (IDs, timestamps, log excerpts with sources) → Actions taken (with times) → Current state → Next steps (with owners). Copy exact queries and raw log lines into the ticket — links rot, memories rot, pasted evidence survives.` },
        { h: 'The shift handover', md: `Start of shift: read the handover notes *before* touching the queue — open incidents, pending actions, "watch this" items, VIP constraints, ongoing maintenance windows that explain "anomalies". End of shift: write the same for your successor — every open case with its state and next action, and anything you promised a stakeholder. A great handover is short, prioritized, and honest about uncertainty ("unconfirmed, but check X first").` },
        { h: 'Communicating with non-SOC humans', md: `To a help desk: precise asks ("please reset this user's password and revoke sessions, ticket #123"). To a manager: business language ("a user's mailbox may be compromised; we contained it; no data appears lost; next update in 2 hours"). To users: short, non-judgmental, grateful ("thanks for reporting — you may have saved colleagues from the same email"). Never blame the user for clicking; blame fuels reporting silence, and reporting silence is how phishing wins.` },
        { h: 'Metrics and honesty', md: `Your closure notes feed SOC metrics: FP reason codes feed tuning, classification accuracy feeds quality reviews, time-to-triage feeds SLAs. Inflating closure counts with empty notes is a fireable kind of wrong in mature SOCs. If you are unsure of a classification, say so in the ticket — "lean TP, could not fully confirm, evidence attached" is a *respected* closure; "looks fine" is not.` },
        { h: 'Escalation etiquette', md: `Escalations are professional documents, not panic buttons: alert ID, one-line summary, evidence of why you believe it is real, scope so far, urgency rationale, and your contact. Page only per the on-call policy (severity thresholds), and when in doubt during an active critical incident, over-communicate — status updates every 30 minutes even when the update is "still scoping, no change".` },
      ],
      tips: [
        'Paste raw evidence (queries, log lines, headers) into tickets. Screenshots and links rot; pasted text with timestamps survives.',
        'Never blame a user for clicking. Thank people for reporting — the moment users fear judgment is the moment they stop reporting and phishing wins.',
      ],
    },
    // ----------------------------------------------------------
  ],
}
