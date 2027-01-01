// ============================================================
// CyberRange SOC — Academy curriculum · Level 1
// SOC Analyst L1 — Foundations. 15 deep lessons, no quizzes.
// ============================================================
import type { AcademyTrack } from './academy-types'
import { insertLessons } from './academy-lesson-insert'
import { L1X_EXPANSION } from './academy-lessons-l1x'
import { M0_LESSONS } from './academy-m0'

export const L1_TRACK: AcademyTrack = {
  code: 'SOC-101',
  name: 'SOC Analyst Level 1 — Foundations',
  tier: 'L1',
  examId: 'easy',
  blurb: 'Everything a first-shift analyst must know before touching a live queue: how a SOC runs, networking, operating systems, logs, SIEM, the triage workflow, the attacks you will see in week one, and how to write a ticket worth escalating.',
  meta: {
    audience: 'Beginner analysts preparing for their first L1 SOC shift; career-changers building SOC fundamentals.',
    difficulty: 'Foundational',
    prerequisites: 'None — this is the starting course. Basic computer literacy is assumed; everything else is taught from first principles.',
    outcomes: [
      'Explain how a SOC operates: tiers, shifts, telemetry, metrics, and what an alert can and cannot prove',
      'Read IP addressing, protocols and ports as evidence and recognize scanning and C2 network patterns',
      'Decode Windows and Linux security logs, including Sysmon events, logon types and parent-child process chains',
      'Run the full L1 triage workflow end to end and classify true positives, false positives and benign lookalikes',
      'Dissect phishing emails and common attack indicators, and document decisions in escalation-ready tickets',
      'Teach and apply the seven Cyber Kill Chain stages with honest evidence classification',
    ],
    certificate: 'SOC Foundations Certificate',
  },
  lessons: insertLessons([




    // ----------------------------------------------------------
    {
      id: 'l1-01', title: 'What a Security Operations Center actually does', mins: 9,
      objectives: [
        'Explain the SOC mission in one sentence: collapsing the time between compromise and detection.',
        'Name the six platform layers an L1 analyst sits on and what each contributes to detection.',
        'Describe how a 24/7 shift is organized, including handover and queue ownership.',
        'Interpret the five core SOC metrics and state what good looks like for each.',
        'Distinguish what a SOC does from what it cannot do, including the telemetry blind-spot problem.',
      ],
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
      worked: {
        scenario: 'It is 07:00 and you are taking over the queue. A Critical alert claims "impossible travel" on a finance user: a sign-in from a country the user has never worked in. Your shift lead asks for a first-pass judgment before the 07:30 handover call.',
        steps: [
          { action: 'Read the alert card and the detection rule that fired', detail: 'The rule correlates two Entra ID sign-ins less than four hours apart from countries an impossible flight separates. Knowing the logic tells you exactly which fields to check next: user, both source IPs, and both sign-in timestamps, rather than trusting the alarm title.' },
          { action: 'Enrich the user and both source IP addresses', detail: 'The CMDB shows the user is a finance manager who has worked from the same city for two years, and no travel request exists. GeoIP places one sign-in on a residential ISP and the other on a known commercial VPN exit, which is a meaningful difference.' },
          { action: 'Check internal history for the user and the device', detail: 'A search of prior tickets shows the same user triggered a VPN alert last month that closed as a false positive when they used a personal travel VPN. That pattern — road warrior with a personal VPN — is now your leading benign explanation.' },
          { action: 'Correlate the second sign-in with VPN and proxy logs', detail: 'The VPN concentrator log shows the user connected through the corporate client from the usual city at the same minute as the suspicious sign-in. Two sessions from two networks at once is classic VPN overlap, not an intruder holding the password.' },
          { action: 'Classify, document and hand the case over cleanly', detail: 'You classify benign true positive with the reason "personal VPN overlap on travel", paste both log lines with UTC timestamps, and note that the user is on approved business travel. The escalation-ready note means the next shift inherits evidence, not a hunch.' },
        ],
        verdict: 'Benign true positive: the impossible travel was a corporate VPN session overlapping a personal VPN session during approved travel. The evidence is the VPN concentrator log tying the user to the corporate client at the same timestamp, plus prior-ticket history of the same pattern. What remains unknown is whether the personal VPN service itself is trustworthy, so the ticket recommends a policy check on personal VPN use rather than a compromise investigation.',
      },
      mistakes: [
        'Believing "no alerts" means "no incidents". A quiet queue can mean a coverage gap — an unlogged asset produces no alerts no matter what happens on it.',
        'Calling the SOC a prevention team. It detects and responds; prevention belongs to the firewall, patching and email-security teams, and promising prevention sets the SOC up to fail.',
        'Treating severity as urgency. A Critical alert on a decommissioned asset can wait while a Medium on a domain controller cannot — priority is severity multiplied by context.',
      ],
      practice: {
        guided: 'Re-walk the impossible-travel investigation above and, for each step, write down which of the five triage loop beats it belongs to. Then check your mapping against the alert lifecycle described in the sections: did the classification come before or after the VPN correlation, and why does that order matter?',
        challenge: 'A Medium alert says a build server is beaconing to a cloud storage domain every 60 seconds. Using only the mental model from this lesson, write the first three things you would establish about the asset, the user and the baseline before calling anything malicious — then hand your reasoning to a peer for review.',
      },
      takeaway: 'On your first shift, this is the map you are handed: the queue you watch, the stack that feeds it, and the metrics your lead reports upward. Every alert you triage is one event out of billions, and your classification feeds MTTD and false-positive tuning. When someone asks what you do all day, answer with the mission — shrinking detection time — because that sentence frames every task you will ever be given.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-02', title: 'The tier ladder: L1 → L2 → L3 and the roles around them', mins: 8,
      objectives: [
        'Describe the daily outputs of the L1, L2 and L3 tiers and what each is accountable for.',
        'Match the surrounding roles — SOC manager, CTI, detection engineering, GRC — to the artifacts they deliver.',
        'Explain why escalation quality, not ticket count, drives promotion in a mature SOC.',
        'Position your own background against the typical entry requirements for each tier.',
      ],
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
      worked: {
        scenario: 'You are an L1 at a mid-size SOC. A High alert reports a new local administrator account created on a branch-office workstation at 21:40. The queue is busy, the runbook for account-creation alerts is three lines long, and you must decide: resolve or escalate to L2.',
        steps: [
          { action: 'Read the detection logic and the raw event first', detail: 'The rule fires on event 4720 when the new account is added to the local Administrators group. The raw event shows account name "svc_patch", creator "INTUNE$", and the host is intune-managed, which immediately suggests automated provisioning rather than a human attacker.' },
          { action: 'Enrich the host, the creator and the new account', detail: 'The CMDB lists the workstation as a standard corporate endpoint with an owner and a recent imaging ticket. The creator INTUNE$ is the device-management service account, and svc_patch matches a deployment ring documented in a change ticket from the same afternoon.' },
          { action: 'Correlate the event with change tickets and peer hosts', detail: 'Twelve other workstations in the same deployment ring received identical svc_patch accounts within ten minutes of each other, all created by INTUNE$. A human attacker almost never provisions twelve hosts simultaneously and in order.' },
          { action: 'Classify as benign and write the reason code', detail: 'You classify benign true positive with reason "automated Intune provisioning, change ticket 4482", paste the 4720 events, and note the runbook gap: the rule should exclude INTUNE$ as creator. That note is tuning feedback L2 and detection engineering can act on.' },
        ],
        verdict: 'Benign true positive — automated account provisioning by the device-management platform, confirmed by the INTUNE$ creator field, the matching change ticket, and twelve synchronized sibling events. The classification is documented with a reason code so the rule can be tuned. What remains unknown is whether svc_patch obeys password policy, so the ticket asks endpoint engineering to confirm the account is managed and rotated.',
      },
      mistakes: [
        'Escalating raw alerts upward with no enrichment. An escalation that makes L2 redo your basic lookups moves the burden instead of the case, and it is the fastest way to lose trust.',
        'Assuming L1 authority includes forensics, re-imaging or contacting suspects. Containment beyond documentation-level actions belongs to runbooks and higher tiers for a reason.',
        'Reading job titles instead of responsibilities. An "analyst" seat at a small MSSP and an L1 seat at a mature SOC can be entirely different jobs.',
      ],
      practice: {
        guided: 'Using the svc_patch investigation above as scaffolding, list which lookups belong to L1 enrichment and which findings justify classification without escalation. Then draft the two-line reason code you would write in the ticket, including the change-ticket reference.',
        challenge: 'A High alert shows event 7045, a new service named "HealthDriver" installed on a domain controller at 03:12 by no recorded user. Without an answer key, decide your first three actions as L1, what evidence would make it a true positive, and at which exact point you would page L2 under your on-call policy.',
      },
      takeaway: 'Knowing the ladder tells you what is expected of you today and what to grow toward tomorrow. Your product as L1 is a documented, enriched, classified alert — plus a complete escalation package when a case exceeds your runbook. Aim your development at the visible promotion signals: documentation quality, calm scoping and escalations that need zero re-work.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-03', title: 'Networking fundamentals I: addressing and core protocols', mins: 12,
      objectives: [
        'Classify any source or destination address as internal, external or special-purpose using RFC 1918 and reserved ranges.',
        'Predict what TCP versus UDP behavior looks like in alerts, including scans and DNS tunneling.',
        'Identify the ten ports that carry most SOC-relevant traffic and name the attacks associated with each.',
        'Explain why NAT and DHCP force analysts to pivot on MAC address, hostname or pre-NAT fields.',
        'Describe what TLS metadata — SNI, JA3, byte counts — still reveals when payloads are encrypted.',
      ],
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
      worked: {
        scenario: 'The SIEM flags WS-0142, a finance workstation, for repeated outbound connections to 203.0.113.88 on port 8443, roughly every 70 seconds for two hours. The alert title says "possible C2". You have firewall, proxy and EDR network events available.',
        steps: [
          { action: 'Classify the destination address and check its ownership', detail: '203.0.113.88 is a public address and ASN lookup shows a small hosting provider with no corporate relationship to your company. Nothing about the destination is expected for a finance workstation, so the connection deserves the question it got.' },
          { action: 'Pull the firewall flows with pre-NAT addresses', detail: 'Pre-NAT source is WS-0142 itself, so there is no ambiguity about which host connected. The flows are regular — 68 to 74 second intervals, small and nearly constant byte counts — which is machine periodicity, the classic beaconing shape rather than human browsing.' },
          { action: 'Check the proxy log for the same destination', detail: 'The proxy shows no user browsing to that host, and the process field on the EDR event shows the connections come from C:\\Users\\svc_backup\\, a service account. A backup agent that misroutes to an external host is now your leading benign hypothesis.' },
          { action: 'Verify the process against asset and change records', detail: 'The CMDB lists a legacy backup agent on WS-0142, and a change ticket from two weeks ago records a misconfigured backup target pointing at a decommissioned vendor endpoint. The 8443 port and steady interval match the agent retry behavior documented by the vendor.' },
        ],
        verdict: 'Benign true positive: the beacon-like traffic is the legacy backup agent retrying against a misconfigured external target, supported by the svc_backup process context, the CMDB entry, and the change ticket. The alert title was right about the shape of the traffic and wrong about the cause. What remains unknown is whether other hosts share the misconfiguration, so the ticket recommends scanning the fleet for the same agent setting and fixing the target.',
      },
      mistakes: [
        'Reading a "malware callback" to 127.0.0.1 as an attack. Loopback traffic is almost always a misconfigured local application; external classification is the first reflex for a reason.',
        'Forgetting 172.16.0.0/12 covers 172.16 through 172.31 only. An address like 172.32.5.1 is public, and misclassifying it internal will quietly break your investigation.',
        'Trusting post-NAT firewall logs to identify a workstation. Many internal hosts share one egress IP, so without pre-NAT fields you cannot name the machine that connected.',
        'Assuming HTTPS makes traffic invisible. SNI, certificate details, byte counts, timing and JA3 fingerprints all remain visible and are often enough to classify a flow.',
      ],
      practice: {
        guided: 'Take the WS-0142 flow above and, at each step, name which fundamental concept did the work: RFC 1918 classification, TCP versus UDP shape, port meaning, NAT translation, or TLS metadata. Then re-write the verdict sentence without using the word "beacon" to prove the reasoning stands on evidence.',
        challenge: 'A Windows host shows steady DNS queries for 40-plus-character random labels under one domain every 55 seconds, all answered with NXDOMAIN. Using only the fundamentals — ports, DNS resolution path, entropy, TTL — write a five-line hypothesis describing what technique this suggests, which log source would confirm it, and what benign explanations you must rule out first.',
      },
      takeaway: 'Every network alert you will ever triage starts with these reflexes: internal or external, TCP or UDP, which port, and which host really made the connection behind NAT. Get the addressing classification wrong and the whole investigation goes sideways — a "callback" to 127.0.0.1 or a misread 172.16 address wastes an hour. Ask for pre-NAT addresses and timezone-explicit timestamps in your very first log request, not your third.',
      killChain: ['Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-04', title: 'Networking fundamentals II: what normal looks like', mins: 9,
      objectives: [
        'Argue from baseline rather than signature when judging whether network behavior is malicious.',
        'Distinguish vendor beacons — EDR, patching, telemetry — from attacker command-and-control by destination, process and fleet-wide pattern.',
        'Resolve VPN and proxy ambiguity before declaring internal-to-internal traffic lateral movement.',
        'List the six connection-data patterns that deserve investigation and what each usually indicates.',
        'Read a firewall log line and state the triage order for denied, allowed-inbound and allowed-outbound traffic.',
      ],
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
      worked: {
        scenario: 'A new detection fires on APP-07: outbound TLS to a domain registered four days ago, every 90 seconds, for six hours. The rule has no context, and the analyst on the previous shift left it open with the note "looks like C2, unsure".',
        steps: [
          { action: 'Establish whether the behavior is unique to APP-07', detail: 'A fleet-wide search shows 214 hosts making identical connections to the same domain on the same 90-second cadence. True attacker C2 almost never deploys fleet-wide on day one; mass synchronized behavior points at infrastructure, not compromise.' },
          { action: 'Identify the process and user behind the connections', detail: 'EDR shows the connections originate from the endpoint agent service running as SYSTEM on every affected host, with no user session involved. A single signed vendor binary responsible for the traffic on all 214 hosts collapses the investigation to one question: which vendor?' },
          { action: 'Resolve the new domain through vendor documentation', detail: 'The domain sits on a cloud region your EDR vendor publishes for its new telemetry endpoint, and the vendor changelog announced the migration nine days ago. Newly-registered domains are suspicious, but vendor infrastructure migrations create them legitimately and in bulk.' },
          { action: 'Classify, close and feed the rule a tune-down', detail: 'You classify benign true positive with reason "EDR telemetry endpoint migration, vendor-published", cite the changelog and the fleet-wide signed-binary evidence, and propose an exclusion for the vendor ASN. The next shift sees a documented close instead of an open scare.' },
        ],
        verdict: 'Benign true positive — the connections are the EDR vendor newly announced telemetry endpoint, evidenced by the identical signed process on 214 hosts, the published changelog date, and the matching cloud ASN. The four-day domain age alone was genuinely alarming, which is why the investigation, not the dismissal, matters. What remains unknown is whether any host talks to the domain from a different process, so the ticket includes a follow-up query for exceptions.',
      },
      mistakes: [
        'Mistaking the EDR agent for C2. Vendor beacons are regular, low-jitter and fleet-wide — checking the process and whether other hosts do the same takes two minutes and prevents an embarrassing escalation.',
        'Calling internal-to-internal traffic lateral movement before resolving VPN pools. A remote user reaching a file server through the VPN concentrator produces exactly the same log shape.',
        'Assuming an allowed inbound connection to a workstation is always an attack. Some are remote-support tools — but "some" is not "all", so the correct response is to identify the process, not to shrug.',
      ],
      practice: {
        guided: 'Walk the APP-07 investigation and mark, at each step, which baseline question was being answered: is this normal for this host, this process, this fleet, or this destination? Then write the two queries you would run first if the behavior had appeared on exactly one host instead of 214.',
        challenge: 'You find one server making 40 MB hourly uploads to a backup vendor domain that 30 other servers also use, but at an hour when its backup window is closed. Write a short investigation plan naming the evidence that would distinguish a misconfigured schedule from data theft, and state which single artifact would settle it fastest.',
      },
      takeaway: 'Baseline thinking is the skill that turns a scary-looking alert into a ten-minute close — or keeps you from waving through the one connection that matters. Before escalating any "suspicious outbound", you check the process, the destination age and whether hundreds of other hosts behave identically. The environment diagram — egress points, VPN pools, proxy paths — is the document that converts half your weird-traffic alerts into known-good.',
      killChain: ['Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-05', title: 'Windows fundamentals for analysts', mins: 13,
      objectives: [
        'Judge process parent-child chains against the Windows baseline and flag office applications spawning shells.',
        'Decode the daily-driver event IDs — 4624, 4625, 4688, 4720, 7045, 1102 — and state what each proves.',
        'Interpret logon types inside event 4624 and explain why Type 3 and Type 10 matter for lateral movement.',
        'Locate the common persistence and drop locations on Windows and name the events that expose them.',
        'Run the safe, read-only triage commands on a suspect endpoint without altering evidence.',
      ],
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
        { h: 'Logon types decode the story', md: `Inside event 4624, the **Logon Type** field tells you *how* someone logged on: **Type 2** interactive (keyboard), **Type 3** network (SVC/share access — the lateral movement type), **Type 4** batch (scheduled task), **Type 5** service, **Type 7 unlock**, **Type 9 NewCredentials** (credentials carried by \`runas /netonly\` and scheduled jobs — who used whose name), **Type 10 RemoteInteractive (RDP)**, **Type 8 NetworkCleartext**. A Type 3 logon to a server from a workstation at 02:00 with no ticket in the change window is exactly the "why?" you get paid to ask.` },
        { h: 'Active Directory in five minutes', md: `**AD** is the directory every Windows shop authenticates against. Objects: users, computers, groups, all in a hierarchy of **OUs**. Authentication is **Kerberos** (tickets from a KDC — the DC), and authorization flows through **group membership**. From a SOC view: Domain Admins accounts are the crown jewels; the **KRBTGT** account is the golden-ticket forging key; service accounts with weak passwords are the soft underbelly; and delegation/ACL misconfigurations are how attackers hop from a helpdesk account to domain dominance (BloodHound maps these paths).` },
        { h: 'Where malware lives on Windows', md: `Common persistence and drop locations: \`%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\` (startup folder), **Run/RunOnce registry keys** (\`HKCU\\...\\Run\`), scheduled tasks, services (event 7045), WMI subscriptions, and DLL search-order hijacking next to legit apps. Droppers land in \`%TEMP%\`, \`%APPDATA%\`, \`C:\\Users\\Public\`, or \`C:\\ProgramData\`. A hash hit in \`%TEMP%\` plus a Run key pointing at it is a complete infection story you can write up in three lines.` },
        { h: 'Handy triage commands', md: `\`\`\`
tasklist /v                          # processes with user context
Get-CimInstance Win32_Process | Select Name,ProcessId,CommandLine   # primary (wmic is deprecated legacy tooling)
wmic process get name,parentprocessid,commandline                   # legacy — reads still work, writes removed
Get-WinEvent -LogName Security -MaxEvents 50
Get-ScheduledTask | ? State -ne Disabled
reg query HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run
\`\`\`
These are read-only and safe on any endpoint you have access to. Prefer Get-CimInstance Win32_Process over wmic — wmic is deprecated legacy tooling and newer Windows builds remove it outright.` },
      ],
      tips: [
        'Event 1102 (audit log cleared) on a workstation deserves an escalation-worthy look 100% of the time — apps rarely clear logs; attackers do.',
        'When investigating a suspicious process, always ask "who was the parent?" — the parent tells you the entry vector; the child tells you the payload.',
      ],
      worked: {
        scenario: 'EDR raises a High alert on WS-0311: winword.exe spawned cmd.exe, which ran certutil.exe with a URL download flag. The user says they only opened an invoice attachment. You have Sysmon and Security event logs for the host.',
        steps: [
          { action: 'Reconstruct the process chain from Sysmon event ID 1 records', detail: 'The chain reads winword.exe to cmd.exe to certutil.exe to a downloaded binary in %TEMP%\\inv\\runner.exe. An office application spawning a shell is never normal user behavior; this single chain justifies treating the host as compromised regardless of what follows.' },
          { action: 'Pull the download and hash the dropped binary', detail: 'The certutil command line shows the source URL on a newly registered domain and the exact output path. The SHA256 of runner.exe is unknown to TI with two of seventy engines flagging it — a young sample, so low detections mean nothing yet.' },
          { action: 'Check persistence: Run keys, tasks and service installs', detail: 'Sysmon EID 13 shows a Run key value "InvoiceUpdate" pointing at %TEMP%\\inv\\runner.exe written two minutes after the download. No 7045 service and no 4698 task appear, so persistence is one Run key — a short, complete installation story.' },
          { action: 'Review logons and outbound connections from the host', detail: 'The only 4624 events are the user interactive Type 2 logons and one Type 3 network logon to a file share minutes earlier, and EDR network events show beacons from runner.exe every 65 seconds to the same new domain. Delivery, installation and C2 are all now evidenced.' },
          { action: 'Contain within runbook authority and escalate the package', detail: 'You isolate WS-0311 through EDR network containment, request a password reset for the user, and hand L2 a package with the process chain, hash, Run key and beacon evidence. Nothing has been wiped, so forensics keeps every artifact intact.' },
        ],
        verdict: 'True positive — a macro document delivered the initial process chain, certutil fetched runner.exe, a Run key named InvoiceUpdate established persistence, and the binary beacons to its delivery domain. The evidence is the Sysmon process and registry events, the Security logon trail, and the EDR connection record; every link in the chain is on disk or in logs. What remains unknown is what runner.exe exfiltrated, if anything, since egress volume analysis belongs to L2 with proxy data.',
      },
      mistakes: [
        'Reading logon Type 2 on a server as "someone was at the keyboard". Several remote tools surface as Type 2 in odd configurations — always pair the type with source workstation and time.',
        'Treating event 1102 as automatically malicious. Attackers do clear logs, but so do aggressive agents and administrators during rotation; 1102 opens a question, it does not close one.',
        'Assuming a Run key hit is always attacker persistence. Software installers, updaters and even some enterprise agents write Run keys legitimately — check the binary path, signer and write time before declaring compromise.',
        'Stopping at the first malicious process. winword spawning cmd is the entry link; skipping the check for persistence, beaconing and sibling hosts is how one-host incidents become ten-host incidents.',
      ],
      practice: {
        guided: 'Re-walk the WS-0311 chain and label each step with the kill chain stage it evidences: delivery, exploitation, installation or command and control. Then reproduce the reg query and scheduled-task checks from the commands section on any Windows machine you own and describe what a legitimate Run key looks like.',
        challenge: 'A host shows excel.exe spawning powershell.exe, which decoded an encoded command and wrote a scheduled task named \\Office\\CacheScan running from C:\\Users\\Public\\. Without an answer key, write the six log queries — with event IDs and time ordering — that would prove or disprove the full chain, and state which single event would most justify immediate isolation.',
      },
      takeaway: 'Windows is where most L1 investigations live, and this lesson is the vocabulary: parent-child chains, event IDs, logon types, persistence locations. When an alert lands, you will ask who was the parent, which logon type carried the access, and what got written to disk — and this knowledge answers in seconds. The Run-key-plus-drop-path pattern you practiced here is a complete infection story you will write up dozens of times.',
      killChain: ['Delivery', 'Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-06', title: 'Linux fundamentals for analysts', mins: 9,
      objectives: [
        'Read Linux file permissions and SUID bits and name the investigation hot paths on a suspect host.',
        'Interpret auth.log entries to distinguish brute force, successful intrusion and legitimate administration.',
        'Spot suspicious process trees and TTY anomalies in ps output, including daemon-owned shells.',
        'Enumerate the common Linux persistence locations and the commands that check each one.',
        'Capture volatile Linux log evidence quickly, knowing retention is short.',
      ],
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
      worked: {
        scenario: 'A web server APP-LIN-02 shows sustained CPU at 90 percent and the on-call developer suspects a runaway process. SSH logins last night came from 198.51.100.44, an IP the CMDB does not recognize. You have shell access and /var/log/auth.log.',
        steps: [
          { action: 'Review the auth.log entries for the unrecognized source IP', detail: 'The log shows dozens of "Failed password for invalid user admin" lines from 198.51.100.44 through 23:50, then "Accepted publickey for deploy" from the same IP at 04:02. The brute force failed, but a publickey acceptance from an unknown address is the actual intrusion event.' },
          { action: 'Inspect the authorized_keys file of the deploy account', detail: '~/.ssh/authorized_keys contains a key comment "backup-key-2024" that no team member owns, added at 04:03 per file timestamps. An unowned key in a service account is attacker backdoor number one and explains the passwordless re-entry capability.' },
          { action: 'Map the process tree and the connection owners', detail: 'ps auxf shows /usr/bin/kdevtmpfsi running as the deploy user with no TTY, and lsof -i -P ties it to sustained stratum connections on port 3333. A daemon-shell miner consuming 90 percent CPU now explains the original symptom completely.' },
          { action: 'Find the persistence mechanism that resurrects the miner', detail: 'crontab -l for deploy reveals a five-minute cron entry piping curl output from a .example domain straight into bash. Killing kdevtmpfsi without removing this line would resurrect it within minutes — the classic miner pattern.' },
          { action: 'Capture evidence and hand the host off for rebuild', detail: 'You copy auth.log, the authorized_keys file and the crontab to the case folder, kill the processes, remove the cron entry and the foreign key, and escalate for rebuild. The host stays online for now, but the package recommends re-image because deeper compromise cannot be fully excluded.' },
        ],
        verdict: 'True positive — a brute-force noise front was followed by a successful publickey logon as deploy from the unknown IP, an attacker-added authorized_keys backdoor, and a cron-persisted cryptominer. The evidence is the auth.log sequence, the foreign key with its 04:03 timestamp, the cron entry and the process-to-connection mapping from lsof. What remains unknown is how the key accepted at 04:02 arrived — whether deploy keys were already exposed or the key was planted during earlier unlogged access — so rebuild and key rotation are mandatory.',
      },
      mistakes: [
        'Killing a miner and closing the ticket. Cron, systemd timers or the malware itself will resurrect the process within minutes; persistence removal always comes first.',
        'Treating "Failed password for invalid user" storms as a compromise. Internet-wide SSH noise is ambient; the investigation starts only when something got in — an Accepted line from an unknown source.',
        'Trusting a clean ~/.bash_history. Attackers truncate or unset history; a missing or empty history file on a compromised account is itself an indicator, not reassurance.',
      ],
      practice: {
        guided: 'Follow the APP-LIN-02 timeline and, for each artifact — auth.log line, authorized_keys entry, crontab line, lsof row — write which kill chain claim it supports. Then run the five first-minutes commands from the tips on a lab VM and record what normal output looks like.',
        challenge: 'A Ubuntu host shows a systemd user service named sys-updated under a former employee account, running from /dev/shm, plus outbound HTTPS to a raw-IP address. Without an answer key, write the ordered command list you would run to prove installation and C2, and name the two artifacts you would preserve before any cleanup.',
      },
      takeaway: 'Linux boxes run your servers, so this is the second half of your endpoint vocabulary. The auth.log reflexes — failed versus accepted patterns, invalid user, unknown IP at odd hours — resolve most Linux alerts in minutes. And the miner-resurrection lesson, find persistence before killing processes, is the single most repeated mistake in Linux incident response.',
      killChain: ['Installation', 'Command and Control'],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-07', title: 'Log sources and the telemetry pipeline', mins: 8,
      objectives: [
        'Map each log source to what it sees and, more importantly, what it is blind to.',
        'Trace the telemetry pipeline from forwarder to alert and predict where parsing and ingest delay bite.',
        'Normalize timestamps across sources with explicit timezones before correlating anything.',
        'Recognize the classic coverage gaps — DMZ appliances, OT segments, shadow cloud, agentless endpoints — and document them as findings.',
        'Verify that a missing result means no telemetry rather than no events.',
      ],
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
      worked: {
        scenario: 'An alert claims HR-FS-01 "communicated with a known-bad IP" at 09:12 UTC, but the EDR console shows nothing for that host and the escalation queue expects an answer in 30 minutes. The alert came from a firewall rule hitting TI intel.',
        steps: [
          { action: 'Confirm which telemetry source produced the alert event', detail: 'The alert references a firewall deny event, not an allowed flow: the connection to the bad IP was blocked at the perimeter. Deny-based alerts are often informational, and the severity assumes the connection succeeded, which is the first thing to check.' },
          { action: 'Establish why EDR shows nothing for the host', detail: 'The agent inventory shows HR-FS-01 has no EDR agent — it was imaged before the rollout and missed deployment. "No events" here means no telemetry, not no activity, and that distinction must be stated in the ticket.' },
          { action: 'Pull the firewall flow with pre-NAT addresses', detail: 'Pre-NAT source resolves to the print server subnet, not HR-FS-01 itself — the SIEM enrichment had mapped a stale DHCP lease to the wrong hostname. The real source is a print spooler making an outbound update check, denied by policy.' },
          { action: 'Document the findings and the two coverage gaps', detail: 'You classify false positive with reason "stale DHCP mapping plus deny-only flow", then file two coverage findings: HR-FS-01 lacks EDR, and the enrichment table had not refreshed leases. Both are tuning and hygiene items the next review can action.' },
        ],
        verdict: 'False positive — the flagged flow was denied at the firewall and its true source was a print server on a neighboring subnet, with the hostname mapping corrupted by a stale DHCP lease. The evidence is the pre-NAT field in the firewall flow and the lease table comparison. What remains unknown is whether anything else on the print server ever connected outbound successfully, because with no EDR agent and short firewall retention the honest answer is "we cannot see it" — which is now a documented coverage gap, not a clean bill of health.',
      },
      mistakes: [
        'Treating "no events" as "nothing happened". Without checking agent inventory, an empty search result is indistinguishable from a blind spot, and blind spots get exploited precisely because they are quiet.',
        'Correlating two sources without confirming timezones. A 14:00 UTC firewall event and a 14:00 local endpoint event are two hours apart, and the timeline built on them is fiction.',
        'Filtering only on extracted fields. Parser gaps leave fields empty for some vendors; a raw-text search of the same window often recovers events the field query silently dropped.',
      ],
      practice: {
        guided: 'Re-walk the HR-FS-01 alert and label each step with the pipeline stage it tested: source, forwarding, parsing, enrichment or coverage. Then write the exact sentence you would put in the ticket to distinguish "no events" from "no telemetry" for that host.',
        challenge: 'Your SIEM shows zero Sysmon events for DMZ-PROXY-02 during an active investigation, while its neighbor reports normally. Without an answer key, list the checks — agent inventory, forwarder status, index permissions, parse errors, clock — in the order you would run them, and state what a confirmed coverage gap changes about the incident response plan.',
      },
      takeaway: 'Every investigation rides on this map: who saw what, and who could not have seen it. Knowing the blind spots turns "no evidence" from a dead end into a documented finding that changes response — deploy an agent, request the appliance log, capture volatile data now. And the timezone discipline you practice here prevents the classic 14:00-UTC-means-16:00-local mistake that corrupts whole timelines.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-08', title: 'SIEM fundamentals: from search to detection', mins: 11,
      objectives: [
        'Explain the three components of a SIEM and what each contributes to an investigation.',
        'Construct queries using the filter, aggregate, threshold and enrich pattern in any SIEM dialect.',
        'Translate one investigation between SPL and KQL, recognizing they are the same question in different syntax.',
        'Apply search hygiene — time range first, index-level filters, raw-event verification — to keep triage fast and accurate.',
        'Describe how a detection rule is born and how your false-positive reason codes feed its tuning.',
      ],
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

# Microsoft Sentinel KQL — same hunt (real Syslog table schema)
Syslog
| where SyslogMessage contains "Failed password"
| summarize Count=count() by SourceIP, SyslogMessage
| where Count > 10
| parse SyslogMessage with "Failed password for " User " from " SourceIP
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
      worked: {
        scenario: 'Your lead suspects password spraying against the VPN: several accounts may be targeted by one source with a few guesses each, staying under per-account lockout thresholds. You have Windows Security events and VPN auth logs indexed for the last 24 hours.',
        steps: [
          { action: 'Filter to failed authentications across the 24-hour window', detail: 'You pull 4625 events plus VPN auth failures for 24 hours, narrowing by the DC index first. The filter returns a few thousand events — small enough to aggregate, large enough that eyeballing is pointless, which is exactly why the query pattern matters.' },
          { action: 'Aggregate the failure counts by source and username', detail: 'A stats count by source_ip, user reveals one external IP with two or three failures against 38 distinct usernames. Per-account counts are tiny; the signal only exists in the across-accounts aggregation, which is the essence of spraying.' },
          { action: 'Apply a threshold and check for single successes', detail: 'The across-account total from one source crosses your spray threshold, so the next query checks 4624 successes from the same IP in the same window. One match: account svc_reports authenticated successfully eleven minutes after the failures stopped.' },
          { action: 'Enrich the external source and the successful account', detail: 'The source is a commercial VPN exit with no business relationship, and svc_reports is an unattended service account with a stale password. The combination — sprayed entry point plus weak service account — converts an alert into a containment decision.' },
          { action: 'Escalate with the query set and the timeline', detail: 'You hand L2 the four queries with their result counts, the success timestamp in UTC, and the spray pattern table. Because the queries are saved and pasted, detection engineering can also turn the pattern into a scheduled rule the same week.' },
        ],
        verdict: 'True positive password spraying with one successful compromise — 4625 and VPN failures from a single external IP across 38 usernames, followed by a successful svc_reports authentication from the same address. The evidence is the aggregated failure table, the success event and the IP enrichment; the per-account quietness is exactly why no per-account alert fired. What remains unknown is what the attacker did with svc_reports access, since session and share auditing for that account has not yet been pulled — that is the first L2 task.',
      },
      mistakes: [
        'Building timelines on "now" instead of event timestamps. Ingest delay means the freshest minutes are unsearchable, so a correlation that includes them silently undercounts.',
        'Trusting extracted fields over the raw event. Parser gaps produce empty or wrong fields for some vendors; the raw line is ground truth and costs one click to check.',
        'Writing queries without narrowing time or index first. Field-level filtering on a broad window is slow enough that analysts shorten investigations to compensate — start tight.',
        'Reading a single loud account-lockout storm as spraying. Brute force is many guesses against one account; spraying is few guesses against many — the aggregation direction differs and so does the response.',
      ],
      practice: {
        guided: 'Reproduce the spray hunt in the SPL and KQL blocks above, then modify the aggregate beat to also split by logon type and note what changes. Finally, map each of the five steps in the worked case to one of the four query beats plus enrich.',
        challenge: 'Management wants to know whether any internal host scanned others on port 3389 in the last seven days. Without an answer key, write the four-beat query — filter, aggregate, threshold, enrich — in the dialect of your choice, plus the two baseline questions that decide whether a hit is an incident or an admin tool.',
      },
      takeaway: 'The SIEM is where every shift happens, and the filter-aggregate-threshold-enrich mantra is the transferable skill across Splunk, Sentinel and Elastic. Your pivots — by host, user, hash, IP, process — are the muscle memory that makes triage fast. And remember you are the sensor feedback loop: the reason codes you write are literally how noisy rules get fixed.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-09', title: 'The alert triage workflow end to end', mins: 11,
      objectives: [
        'Walk the five-step triage loop on a live alert, from reading rule logic to documented action.',
        'Differentiate severity from priority and apply the severity-times-context calculation to queue ordering.',
        'Classify alerts as true positive, benign true positive or false positive with written evidence.',
        'Recognize the escalation triggers and assemble a handoff package that requires zero re-work.',
        'Write false-positive reason codes that detection engineering can act on.',
      ],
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
      worked: {
        scenario: 'A Medium alert fires: "Possible lateral movement — SMB session from MGMT-05 to multiple servers". MGMT-05 belongs to the infrastructure team, it is 14:20 on a patch Tuesday, and the queue has six other open items. You have the runbook and 20 minutes.',
        steps: [
          { action: 'Read the rule logic behind the alert title', detail: 'The rule fires when one source opens SMB sessions to five or more distinct servers within ten minutes. Knowing that, the title overstates it: many legitimate tools — SCCM clients, backup agents, inventory scanners — do exactly this on schedules.' },
          { action: 'Enrich the source host, owner and installed agents', detail: 'The CMDB shows MGMT-05 is the patch-management relay, and the agent inventory lists the enterprise scanner installed there. The five servers contacted are all in the patching scope group for Tuesday, matching a documented maintenance window.' },
          { action: 'Verify the session timing against the change calendar', detail: 'The change calendar confirms an approved patch cycle starting 14:00 today, owned by the infrastructure team, covering exactly the five servers contacted. Sessions began at 14:11 and each lasted under a minute — scheduled tooling, not interactive rummaging.' },
          { action: 'Classify benign true positive and write the tune-down note', detail: 'You classify benign true positive with reason "approved patch cycle, scanner allow-list gap" and propose the rule exclude the scanner service account. Total handling time is under fifteen minutes because the loop was followed in order.' },
          { action: 'Contrast the close with its escalation path for clarity', detail: 'You note in the ticket what would have flipped the classification: sessions outside the change window, new binaries on MGMT-05, or credentials used outside infrastructure accounts. Writing the falsification conditions is what makes a benign close auditable.' },
        ],
        verdict: 'Benign true positive — the SMB fan-out is the approved Tuesday patch cycle run by the documented scanner on MGMT-05, supported by the CMDB role, the agent inventory and the change calendar entry. The classification names its evidence and the conditions that would have falsified it. What remains unknown is nothing material here, but the ticket recommends the allow-list change so the same alert does not consume fifteen minutes every patch Tuesday.',
      },
      mistakes: [
        'Classifying from the alert title instead of the rule logic. Half of misclassifications begin with reacting to words like "lateral movement" before reading what the rule actually detects.',
        'Confusing severity with priority. A Critical on a decommissioned test VM waits; a Medium on a domain controller during a change freeze jumps the queue — context decides, not the label.',
        'Escalating without current state and next steps. "Looks bad, FYI" forces L2 to re-investigate from zero, which doubles handling time and erodes trust in your escalations.',
        'Closing alerts with no reason code. An unexplained close poisons the metrics, blocks rule tuning, and reads as negligence in any later quality review.',
      ],
      practice: {
        guided: 'Re-walk the MGMT-05 case and map each step to the five triage loop beats, then write the escalation package you would have produced had the sessions fallen outside the change window — using only the fields listed in the escalation package section.',
        challenge: 'A Critical alert says ransomware-variant file extensions were observed on FIN-SHARE-02 at 03:40 UTC. Without an answer key, write your first five actions in loop order, the severity-versus-priority reasoning you would present on the bridge call, and the exact escalation package headers you would send within fifteen minutes.',
      },
      takeaway: 'This workflow is the actual job: read the rule, enrich the players, verify against context, classify with evidence, act within authority. Doing it in order — especially classification after verification, not before — is what separates a defensible ticket from a guess. The escalation package you build here is your professional product; its completeness is what L2, leads and future employers will judge.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-10', title: 'Enrichment: the analyst lookup toolkit', mins: 7,
      objectives: [
        'Run the resolve, lookup, verdict, record loop for IPs, domains, hashes and URLs.',
        'Weigh GeoIP, ASN ownership and TI reputation together rather than trusting any single feed.',
        'Pull the internal context — CMDB, directory, VPN records, prior tickets — that often resolves alerts fastest.',
        'Record enrichment with source, query, timestamp and verdict so the next analyst can re-verify.',
        'Interpret low VirusTotal detections on fresh samples without over-trusting the crowd.',
      ],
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
      worked: {
        scenario: 'An alert shows FRT-DB-01 queried cdn-metrics[.]example seventeen times overnight, and a process on the host wrote a small file with SHA256 ending 9f3c...e2a1. The analyst who opened the case is gone at shift end; you inherit it with no notes.',
        steps: [
          { action: 'Resolve the domain registration age and hosting infrastructure', detail: 'WHOIS shows the domain registered nine days ago through a budget registrar, with name servers on a provider that hosts a lot of throwaway infrastructure. Passive DNS shows it has bounced between three IPs in a week — young and unstable, both genuinely bad signs.' },
          { action: 'Look up the hash across TI and history', detail: 'VirusTotal shows 4 of 70 engines and a first-seen date of yesterday; your internal history shows the hash never appeared in the environment before this week. A fresh, barely-detected sample matches the guidance: treat low detections on young files as hostile, not clean.' },
          { action: 'Pull internal context for the host and process', detail: 'The CMDB says FRT-DB-01 is a database server with no business need for outbound web, and EDR shows the querying process is python.exe running from a service account. Nothing about a database server resolving an advertising-shaped domain at 03:00 is baseline.' },
          { action: 'Record every verdict with its source and timestamp', detail: 'You paste into the ticket: WHOIS age nine days, VT 4/70 first seen yesterday, passive DNS instability, internal first-seen date, and the process context. The next analyst can re-verify each claim in minutes, which is the entire point of the format.' },
        ],
        verdict: 'Working assessment: suspected true positive — a nine-day-old domain with unstable resolution, a four-of-seventy hash first seen yesterday, and a database server querying it at night from a service account. Every single artifact is individually arguable; together they justify escalation while containment is considered. What remains unknown is the sample behavior — nobody has detonated it — so the package requests a sandbox run and a proxy retro-hunt for the domain across the fleet, and states plainly that nothing is yet confirmed.',
      },
      mistakes: [
        'Reading a low VirusTotal count as clean. A 3/68 on a sample first seen yesterday usually means nobody has detonated it yet — freshness plus low detections plus odd context is a hostile profile, not a safe one.',
        'Weighing GeoIP as evidence of guilt. Country of origin alone supports nothing; "login from an unexpected country" matters only next to the user travel, VPN and baseline context.',
        'Recording verdicts without source and timestamp. "Malicious" written in a ticket cannot be re-verified; "AbuseIPDB: 22 reports, checked 09:40 UTC" can, and re-verifiability is what survives escalation.',
      ],
      practice: {
        guided: 'Using the cdn-metrics case as scaffolding, perform each lookup yourself in a lab: WHOIS the domain age, check any hash against VT, and write the four-line enrichment record exactly as the ticket format requires. Compare your record against the worked example line by line.',
        challenge: 'You inherit an alert with only an external IP that shared Wi-Fi hotspot infrastructure with legitimate mobile users last month. Without an answer key, write the enrichment plan — which lookups, in which order, which sources get recorded — and state the two findings that would push you from "watch" to "escalate".',
      },
      takeaway: 'Enrichment is the difference between "an IP did something" and "this hosting-leased address, registered last week, is contacted at by a service account" — which is a sentence that wins escalations. The loop resolves, looks up, decides and records, and the recording is half the skill because feeds disagree and memories fade. Internal context is the fastest source you own; external TI is confirmation, not revelation.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-11', title: 'The attacks an L1 sees every week', mins: 12,
      objectives: [
        'Recognize the weekly attack set — phishing, brute force, spraying, stealers, ransomware, C2, scanning — on sight in alert form.',
        'Differentiate brute force from password spraying by failure distribution and adjust the response accordingly.',
        'Explain how infostealer sessions enable follow-on valid-credential attacks.',
        'Detect C2 beaconing through regularity, domain age, JA3 and user-agent inconsistencies.',
        'Apply the chain habit: after confirming one link, check the adjacent links before closing.',
      ],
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
      worked: {
        scenario: 'A user reports a "shipping notice" email; the gateway shows 60 recipients, 11 clicks, and one user typed credentials into the landing page at 10:38. The mail team purged the message and reset that password. You are asked whether the incident ends there.',
        steps: [
          { action: 'Scope the recipients, the clicks and the credential exposure', detail: 'The gateway campaign view lists 60 recipients, proxy logs show 11 clicks from 11 users, and only one credential submission at 10:38 UTC. Scope is the foundation: everything after this is about whether the one submission led anywhere.' },
          { action: 'Check for follow-on sign-ins from unexpected new sources', detail: 'Entra sign-in logs for the affected user show no subsequent authentications beyond the known locations, and no MFA prompts were approved. The stolen password alone achieved nothing — but the chain habit says check the endpoint next.' },
          { action: 'Hunt the eleven clicker endpoints for payload activity', detail: 'EDR retro-hunt across the 11 clicker machines finds no office-child processes, no new Run keys and no scheduled tasks in the hour after the clicks. The campaign page was a pure credential harvester with no payload, so the endpoint link of the chain is empty.' },
          { action: 'Check OAuth grants and mailbox rules across recipients anyway', detail: 'A query for new OAuth consents and inbox rules across all 60 recipients in the window returns nothing — the quiet follow-on moves attackers love. Documenting the empty result is what makes the close defensible rather than lucky.' },
          { action: 'Close the case with the chain check as evidence', detail: 'You classify the campaign handled: mail purged, password reset, sign-ins clean, endpoints clean, mailbox rules clean. The ticket explicitly lists each adjacent link checked, so nobody re-litigates the close next week when a similar campaign lands.' },
        ],
        verdict: 'Contained true positive — a credential-harvesting campaign with one exposure and no follow-on access. The evidence is the sign-in log showing no new authentications, the EDR retro-hunt with no delivery artifacts on clicker endpoints, and the empty OAuth and inbox-rule queries. What remains unknown is whether the harvested password was reused elsewhere, so the ticket recommends a breached-password check against the reset hash and a note to the user about reuse.',
      },
      mistakes: [
        'Panicking at external port scans. Internet background radiation hits every perimeter hourly; scans matter when they precede a compromise, target exposed services that should be closed, or originate internally.',
        'Treating a single confirmed stage as the whole story. Finding the phishing email and skipping the endpoint check — or finding C2 and skipping the delivery question — is how incidents get re-opened weeks later.',
        'Reading mass account lockouts as an outage. A spray campaign quietly touching 200 accounts without lockouts is worse than a loud brute force against one, and it looks like noise until you aggregate by source.',
        'Assuming ransomware appears without warning. The dropper, the beaconing and the credential theft were visible first in most cases; the L1 catch at the dropper stage changes the entire incident cost.',
      ],
      practice: {
        guided: 'Take the shipping-notice investigation and, for each of the five steps, name which attack-chain link was being checked and which log source answered it. Then write the two queries you would add if the campaign had contained a macro attachment instead of a credential page.',
        challenge: 'A Medium alert shows one internal workstation making SMB connections to 30 other hosts on port 445 within four minutes, and the host has no TI history. Without an answer key, write the investigation: the chain habit questions in order, the queries for each, and the decision point at which you would isolate first and investigate second.',
      },
      takeaway: 'This is the menu of your first month on shift, and the chain habit is the career skill inside it: every confirmed link obligates a check of the links before and after. Catching the dropper stage rather than the ransomware finale is the difference between resetting one laptop and declaring a company-wide incident. The spraying-versus-brute-force distinction alone will save you from both missed intrusions and wasted escalations.',
      killChain: ['Delivery', 'Command and Control', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-12', title: 'Email analysis fundamentals', mins: 9,
      objectives: [
        'Dissect an email into headers, authentication results and MIME parts, reading the Received chain bottom-up.',
        'Interpret SPF, DKIM and DMARC combinations to reach fast verdicts and know their limits.',
        'Identify dangerous attachment types and link behaviors, including password-protected archives and MOTW-bypassing containers.',
        'Run the phishing report workflow from raw .eml retrieval through purge, block and reset.',
        'Recognize BEC as a payload-free attack and respond with the mailbox-compromise checks it demands.',
      ],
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
      worked: {
        scenario: 'A finance user reports an email from "the CFO" asking for an urgent vendor payment, and the gateway flagged nothing. The message displays the CFO name and photo, has no attachment and one link to a doc portal. You pull the original .eml with full headers.',
        steps: [
          { action: 'Read the Authentication-Results header first in the raw headers', detail: 'Authentication-Results show spf pass, dkim pass, dmarc pass for the domain invoices-portal[.]example — all three checks pass because the sender owns that domain and configured it properly. A full pass proves authenticity of the sending domain, not safety of the sender.' },
          { action: 'Compare the display name against the actual envelope domain', detail: 'The From display name reads "CFO — Meridian Finance" but the envelope domain is invoices-portal[.]example, unrelated to the company. The display name is decoration; the domain is identity, and this one is nine days old per WHOIS.' },
          { action: 'Walk the Received chain bottom-up and check Reply-To', detail: 'The bottommost Received hop shows entry through the legitimate sending provider, and there is no Reply-To override — the reply address matches the spoof domain. In BEC lookalikes a Reply-To pointing elsewhere is the classic tell; here the whole identity is the fake domain.' },
          { action: 'Check the recipient mailbox for compromise indicators next', detail: 'Because the user replied with a question, you check their mailbox for new inbox rules, forwarding changes and OAuth grants from the last 30 days: all clean, and their password shows no sign-ins from new locations. The attack is pure external social engineering.' },
          { action: 'Classify the campaign and drive the process response', detail: 'You classify true positive BEC attempt, no payload, no compromise: block the domain, warn the other finance staff, and confirm with the CFO by phone that no payment moved. The ticket records all header evidence for the legal hold.' },
        ],
        verdict: 'True positive BEC attempt — a lookalike domain with correctly passing SPF, DKIM and DMARC impersonated the CFO, evidenced by the nine-day-old envelope domain, the display-name mismatch and the clean Received chain of the attacker infrastructure. The recipient mailbox shows no compromise: no rules, no forwarding, no anomalous sign-ins. What remains unknown is whether other finance users received the same message outside the gateway campaign view, so the recommendation is a tenant-wide header hunt on the domain plus a process reminder for payment verification.',
      },
      mistakes: [
        'Trusting the display name or the photo. Both are trivially forged decoration; the envelope domain and the authentication results are the identity evidence.',
        'Treating SPF, DKIM, DMARC passes as safety. Attackers configure all three on their own lookalike domains — a pass proves the sender owns the domain, not that the domain is legitimate.',
        'Analyzing a forwarded copy instead of the original .eml. Forwarding strips or rewrites the headers, so every verdict you reach on pretty forwarded text is unsupported.',
        'Reading a password-protected attachment as ordinary. The password in the email body exists specifically to defeat gateway scanning; that artifact class is malicious until proven otherwise.',
      ],
      practice: {
        guided: 'Open any legitimate email in a lab client, view its raw headers, and mark the fields the lesson named: Authentication-Results, Received chain bottom hop, Reply-To, Message-ID. Then re-read the BEC worked case and write which header carried the verdict at each step.',
        challenge: 'A reported email shows spf fail, dkim pass, dmarc fail, with the display name of your IT director and a Reply-To on a freemail domain. Without an answer key, write the verdict, the three header lines you would paste as evidence, the recipient-scope query you would run next, and the first two response actions with their owners.',
      },
      takeaway: 'Email is the front door of almost everything you will triage, and the header skills here give you verdicts in minutes: authentication results first, Reply-To and display-name mismatches second, Received chain for the true entry path. The workflow — raw headers, all recipients, who clicked, purge, block, reset — is a runbook you will run weekly. And when BEC lands, the absence of a payload is the point: the checks move to mailbox rules, OAuth grants and finance process.',
      killChain: ['Delivery'],
    },
    // ----------------------------------------------------------
    {
      id: 'l1-13', title: 'Incident response basics: NIST 800-61', mins: 9,
      objectives: [
        'Recite the four NIST 800-61 lifecycle phases and locate L1 contributions inside each.',
        'State why preparation — playbooks, restored backups, contact trees — decides incident outcomes.',
        'Execute the detection-and-analysis duties: validate, scope, timeline, declare with initial severity.',
        'Order containment, eradication and recovery correctly, preserving evidence before wiping.',
        'Explain what a blameless post-incident review produces and how it feeds detection engineering.',
      ],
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
      worked: {
        scenario: 'At 16:05 a Medium alert on EXEC-LT-07 escalates to a probable infostealer: EDR shows browser credential dumping, and the user is an executive assistant with calendar access to the whole C-suite. The L2 lead is on another call and asks you to run the next 20 minutes properly.',
        steps: [
          { action: 'Validate the alert against its raw detection events', detail: 'The EDR detections are two distinct behaviors — a process reading browser credential stores and an outbound TLS session to a hosting IP — not one rule twice. Validation passes, and the case is real enough to spend containment authority on.' },
          { action: 'Scope the host, the user and adjacent assets', detail: 'Scoping queries show no other host with the same behavior, but the user account holds OAuth grants to two scheduling apps and mailbox delegation from an executive. Scope is now account-and-identity, not just one laptop — a decision the phase question forced.' },
          { action: 'Contain within runbook authority and document the times', detail: 'EDR network containment isolates EXEC-LT-07 at 16:14, the runbook authorizes disabling the account, and you record every action time in UTC. Containment precedes any cleanup decision, so evidence on disk stays intact for forensics.' },
          { action: 'Hand a complete package to the incident owner', detail: 'The package lists detection evidence, scope results, containment actions with timestamps, and open questions: which credentials were cached, whether the OAuth grants exfiltrated calendar data. The L2 lead resumes the case in seconds, not after an hour of rediscovery.' },
        ],
        verdict: 'Confirmed true positive infostealer, contained at host and account level with scope extended to identity risk. The evidence is the dual EDR detections, the OAuth and delegation findings, and the containment timestamps. What remains unknown is the credential exposure set and whether the OAuth grants moved data — both require L2 token revocation and log review, and the ticket says exactly that rather than guessing.',
      },
      mistakes: [
        'Eradicating before containment and evidence capture. Wiping EXEC-LT-07 at minute one would have destroyed the browser artifacts that proved what was stolen and how the malware arrived.',
        'Skipping validation and going straight to panic containment. Reading the rule logic first costs two minutes; skipping it occasionally isolates an executive laptop because a scanner misfired.',
        'Calling the incident over when the malware is gone. Recovery includes verifying persistence removal, rotating exposed credentials and monitoring for recurrence — the attacker counts on premature closure.',
        'Treating preparation as an afterthought. The incidents that go well had tested contacts, restored-backup proof and playbooks written before the alert; the phase you skip in peacetime is the phase that fails under fire.',
      ],
      practice: {
        guided: 'Re-walk the EXEC-LT-07 case and label each step with its NIST phase, then write the sentence you would say on the bridge call to state the current phase and the next required action. Compare your containment timestamps against the package format.',
        challenge: 'Ransomware encrypts a file share at 02:00 and the on-call backup operator offers to restore immediately. Without an answer key, write the phase-ordered argument for why full restoration may be premature, the three evidence items to capture first, and the recovery criteria you would demand before re-enabling user access.',
      },
      takeaway: 'The lifecycle is the steering wheel of every incident call: asking which phase we are in surfaces what is missing — more scoping, containment authority, or recovery criteria. Your L1 duties concentrate in detection and analysis, where the scoping reflex lives, and in supporting containment with documentation. The eradication-before-evidence mistake is the one this lesson exists to prevent; once the first host is wiped, the entry vector may be gone forever.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-14', title: 'Tickets, handoffs and shift communication', mins: 7,
      objectives: [
        'Structure a ticket as summary, evidence, actions, current state and next steps with owners.',
        'Paste raw evidence — queries, log lines, headers — so records survive link rot and memory loss.',
        'Write shift handovers that prioritize open cases and state uncertainty honestly.',
        'Adjust communication for help desk, management and reporting users without jargon or blame.',
        'Keep closure notes honest, knowing they feed metrics, tuning and quality review.',
      ],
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
      worked: {
        scenario: 'You are ending a day shift with one open case: suspected C2 on APP-14, verified beaconing but no confirmation of the binary, and L2 engaged but awaiting proxy logs. The night analyst has never heard of APP-14 and the queue is theirs in ten minutes.',
        steps: [
          { action: 'Write the summary paragraph a stranger can parse', detail: 'Two sentences: what was observed — 60-second beacons from APP-14 to a nine-day-old domain — and current state — contained? no; confirmed binary? pending proxy logs. The night analyst now knows the shape of the case before reading anything else.' },
          { action: 'Paste the evidence into the ticket instead of linking', detail: 'The SIEM query text, three raw beacon rows with UTC timestamps, and the WHOIS excerpt go into the ticket as pasted text. Links to dashboards would rot or lose context by morning; pasted lines survive and can be re-verified in seconds.' },
          { action: 'Record every action taken with exact UTC times', detail: '15:42 EDR hunt opened, 15:58 beaconing verified, 16:11 proxy log request filed, 16:20 L2 engaged. The next shift can see at a glance what was done and, just as important, what was deliberately not done yet.' },
          { action: 'State next steps with owners and honest gaps', detail: 'Next steps name owners: L2 reviews proxy logs on arrival and decides isolation; you flag that the binary identification is unconfirmed and that a second beaconing process has not been ruled out. Honesty about the gap is what makes the handover trustworthy.' },
        ],
        verdict: 'The handover succeeds when the night analyst resumes without a single re-investigation step: summary parsed in ten seconds, evidence re-verifiable from pasted lines, actions with times, and next steps with named owners. The evidence standard — exact queries, raw rows, UTC timestamps — is what converts a shift boundary from a risk into a non-event. What remains unknown is stated in the ticket itself: binary identity unconfirmed, second-process possibility open, proxy logs pending.',
      },
      mistakes: [
        'Closing tickets with "looks fine" and no evidence. The note feeds metrics and tuning; an empty closure is a defect that also reads as negligence in quality review months later.',
        'Leaving uncertainty out of the handover. "Unconfirmed, but check the second process first" is the most valuable sentence a shift can pass on; false confidence causes the next analyst to skip exactly the right check.',
        'Blaming the user in written communication. "User clicked a phishing link" belongs in the evidence section factually; judgmental framing suppresses the reporting that catches campaigns early.',
        'Linking to dashboards instead of pasting evidence. Links rot, permissions change and views get deleted; pasted raw lines with timestamps are the only evidence that reliably survives.',
      ],
      practice: {
        guided: 'Take the APP-14 handover above and rebuild it as the five-part anatomy: summary, evidence, actions, current state, next steps. Then time yourself: a stranger-skimmable version should fit in ten lines, with every timestamp in UTC.',
        challenge: 'You must hand over three open cases in five minutes at shift end: an unverified beacon, a phishing campaign awaiting purge confirmation, and a printer outage the SIEM keeps alerting on. Without an answer key, write the three summaries with priorities and explicit uncertainty statements, then have a peer tell you what they would do first — their answer shows what your writing made obvious.',
      },
      takeaway: 'The ticket is the investigation; everything else is conversation. Write for the analyst tomorrow and the auditor in two years, paste raw evidence, and state uncertainty in the open. The handover ritual — read before touching the queue, write before leaving — is what makes a 24/7 SOC behave like one continuous mind instead of eight disconnected shifts.',
    },
    // ----------------------------------------------------------
    {
      id: 'l1-15', title: 'Cyber Kill Chain Fundamentals', mins: 14,
      objectives: [
        'Define the Cyber Kill Chain as an attack progression model and contrast it with MITRE ATT&CK.',
        'Map attacker objectives, typical evidence and detection opportunities for each of the seven stages.',
        'Identify the benign lookalikes and evidence limitations that corrupt naive stage classification.',
        'Classify every stage of an investigation as Supported, Suspected, Not observed or Not applicable, naming the evidence that carries each label.',
        'Reconstruct a defensible attack timeline from a small, realistic evidence set.',
      ],
      sections: [
        { h: 'What the kill chain is — and what it is not', md: `The **Cyber Kill Chain** (Hutchins, Cloppert and Amin, Lockheed Martin, 2011) models an intrusion as seven sequential stages: **Reconnaissance → Weaponization → Delivery → Exploitation → Installation → Command and Control → Actions on Objectives**. Each stage depends on the one before it, and that dependency is the strategic point: the defender can break the chain at *any* link — blocking one phishing email, one download, one beacon — and the attack fails even where earlier stages succeeded.

It is not a catalog. **MITRE ATT&CK** is the catalog: tactics describe what the attacker is trying to achieve at a moment in time, techniques describe how, and real intrusions bounce between tactics non-linearly. The kill chain is coarser and mostly linear — a *progression story*. Use the chain to structure your narrative ("we stopped them at Delivery") and ATT&CK to name the behaviors precisely (T1566 Phishing, T1053 Scheduled Task). Roughly: Delivery and Exploitation map to Initial Access and Execution, Installation to Persistence, Command and Control to its namesake tactic, and Actions on Objectives to Collection, Exfiltration and Impact.

It is also not a checklist every attack completes. An intrusion on **stolen valid credentials** may never show Exploitation or Installation at all; a supply-chain compromise folds Weaponization and Delivery into the vendor update channel. Treat the seven stages as a shared vocabulary for the question "which links do we have evidence for?" — never as a form every incident must fill in completely.` },
        { h: 'The seven stages, part 1: Reconnaissance to Exploitation', md: `The first four stages take the attacker from watching to executing:

| Stage | Attacker objective | Typical evidence | Detection opportunity |
| --- | --- | --- | --- |
| **Reconnaissance** | Learn the target: people, domains, exposed services | Perimeter scan patterns, certificate-transparency entries, OSINT on staff, probe requests | Scan-velocity alerts, lookalike domain registrations, spikes in WHOIS-style lookups |
| **Weaponization** | Build the payload: malware, macro document, stolen credentials | Almost none on your side — it happens in attacker infrastructure | None directly; TI reporting on new campaigns and samples |
| **Delivery** | Get the payload to a human or a host | Mail gateway logs, proxy downloads, USB events, VPN logons with valid credentials | Attachment and URL verdicts, sandbox detonations, impossible-travel sign-ins |
| **Exploitation** | Run code or abuse access on the target | Parent-child process anomalies (winword → cmd), EDR behavior alerts, webshell parents, crash traces | Office-spawns-shell detections, EDR behavioral rules, exploit alerts on public services |

Notice what the table says quietly: **the first two stages are usually invisible to the defender**. Reconnaissance happens mostly outside your telemetry — public OSINT, someone counting your subdomains — or below alert thresholds, and Weaponization happens on infrastructure you will never observe. That is not a coverage failure; it is the model working as designed. Your evidence chain normally begins at **Delivery**, which is exactly why mail gateway, proxy and VPN logs carry so much of the early story in real investigations.` },
        { h: 'The seven stages, part 2: Installation to Actions on Objectives', md: `The last three stages are where the attacker lives in your environment:

| Stage | Attacker objective | Typical evidence | Detection opportunity |
| --- | --- | --- | --- |
| **Installation** | Persist: survive reboots and logouts | Run/RunOnce keys (Sysmon EID 13), scheduled tasks (EID 4698), new services (EID 7045), drops in user-writable paths | Persistence-location monitoring, EDR autorun analysis, rare-binary and unsigned-binary alerts |
| **Command and Control** | Open and keep the management channel | Periodic outbound connections with low jitter, DNS beacons, rare destinations, odd JA3 fingerprints | Beacon-regularity detections, domain-age and TI checks, egress baselines |
| **Actions on Objectives** | Do the actual damage: steal, encrypt, destroy | Mass file reads, large archives, share enumeration, big egress, shadow-copy deletion | Data-staging analytics, canary files, egress volume alarms, ransomware canaries |

**Actions on Objectives** is the stage that gets named in the incident report — the encryption, the exfiltration, the fraud. Everything before it is the attacker earning the right to act. One nuance worth internalizing now: staging (a large archive appearing in %TEMP%) is *observable*, while exfiltration (that archive leaving) is observable only if your egress telemetry captured it. Confusing the two — "we found a 212 MB archive, therefore data left the building" — is the single most common unsupported conclusion an L1 writes, and the worked investigation at the end of this lesson deliberately turns on that exact distinction.` },
        { h: 'Deep dive: Delivery and Exploitation', md: `**Delivery** has the widest evidence variety of any stage, because the attacker must touch something you own: a mailbox (gateway and message-tracking logs show sender, recipients, attachment names and verdicts), a web download (proxy logs show URL, referrer chain and user-agent), removable media, an exposed service, or — increasingly the most common — a **valid-credential logon**, where VPN and identity-provider logs show remote access from an unusual ASN with every challenge answered correctly. For each channel, ask the two questions that matter: which log would prove this channel was used, and do we retain it long enough to be searched now?

**Exploitation** is the moment payload becomes process — or access becomes action. With malware, the signature is a parent-child anomaly: \`winword.exe\` spawning \`cmd.exe\`, \`w3wp.exe\` spawning command shells under a webserver account (the webshell tell), script interpreters launched from office binaries. With credential abuse there may be no exploit at all — the exploitation is a human logging in — and the evidence is instead the sign-in geometry: source ASN, impossible travel, MFA prompt patterns, and an account doing things its owner never does. That distinction drives classification later in this lesson: an intrusion can be completely real while showing *zero* exploitation artifacts, because valid credentials need no exploit.` },
        { h: 'Deep dive: Installation and Command and Control', md: `**Installation** is where the attacker stops visiting and starts living there. The evidence is among the most concrete in the whole chain: Run and RunOnce key writes (Sysmon EID 13), scheduled task creation (Security EID 4698), new services (EID 7045), startup-folder drops and WMI event subscriptions — usually pointing at binaries in user-writable paths like \`%APPDATA%\`, \`%TEMP%\`, \`C:\\Users\\Public\\\` or \`C:\\ProgramData\\\`. The classification trap is that **every one of these mechanisms has legitimate users**: installers, updaters and management agents write Run keys and scheduled tasks all day. What separates attacker installation from software installation is usually the combination — user-writable path plus unsigned binary plus contact with a young domain plus no change ticket — never a single artifact in isolation.

**Command and Control** is the management channel, and its signature is *regularity*: a connection every 60 seconds with ±12 seconds of jitter is machine-timed in a way human traffic never is. Classic shapes: HTTPS beacons to domains dressed up as update or CDN infrastructure, DNS queries with high-entropy labels, and JA3 fingerprints matching a malware family rather than a browser. Two questions resolve most C2 alerts: is the process making the connection the thing its user-agent claims to be, and do hundreds of other hosts behave identically — fleet-wide plus signed plus vendor-published means known-good, single-host plus unknown plus young domain means investigate.` },
        { h: 'Benign lookalikes and the limits of evidence', md: `Every stage has a benign twin, and naive classification dies on them:

- **Reconnaissance lookalikes** — uptime monitors, vulnerability scanners and security vendors scan your perimeter on purpose. A scan proves *someone looked*, not that anyone got in; recon alerts are context for later stages, rarely incidents on their own.
- **Delivery lookalikes** — marketing automation, IT software pushes and real file-share notifications all arrive by email with links. Sender-domain age and authentication results do the sorting.
- **Exploitation lookalikes** — penetration tests and aggressive scanners crash services, and a debug session produces exactly the odd-parent, weird-child shape of an exploit.
- **Installation lookalikes** — every software installer writes persistence. The differentiators are path, signer, write-time correlation with a change ticket, and what the binary does afterward.
- **C2 lookalikes** — your EDR, patch and telemetry agents beacon constantly, with perfect regularity, to vendor clouds.
- **Actions lookalikes** — backup jobs, user ZIP files and database exports all create large archives; context — who, when, from what process — is the only discriminator.

The deeper discipline is about what evidence *cannot* say. A cleared audit log (EID 1102) is suspicious but not proof — administrators and misbehaving agents clear logs too. Delivery evidence never proves Exploitation succeeded; most phishing never lands. And the rule to write on your monitor: **absence of evidence is not evidence of absence**. If egress was not captured, "no exfiltration found" must be written as "exfiltration could not be observed with current telemetry" — those two sentences lead to very different incident calls.` },
        { h: 'Stage classification discipline', md: `Every stage in every investigation gets exactly one of four labels, and every label must name the evidence that carries it:

- **Supported** — evidence directly demonstrates the stage occurred. "Installation: *Supported* — Sysmon EID 13 Run key \`TollHelper\` → \`%APPDATA%\\th\\th.exe\`, written 02:31Z."
- **Suspected** — evidence is consistent with the stage but incomplete. "Exfiltration: *Suspected* — 212 MB archive staged in %TEMP%; egress was not captured, so transfer could not be confirmed."
- **Not observed** — you looked with available telemetry and found nothing. This is a finding about your search, not proof that nothing happened.
- **Not applicable** — the stage could not have occurred in this intrusion as understood. "Exploitation: *Not applicable* — initial access used valid credentials; there was no exploit to observe."

Two rules keep the labels honest. First, **the label names its evidence**: "Suspected C2" is a rumor, while "Suspected C2 — three 60-second flows to a nine-day-old domain, process unidentified" is analysis. Second, **"Not observed" is not "Not applicable"**: the first says we searched and found nothing, the second says this stage does not belong to this attack. Confusing them is how teams declare clean incidents over blind spots — and it is the first distinction a good incident reviewer checks.` },
        { h: 'Worked investigation: reconstructing CRIMSON TOLL', md: `*Training scenario — every host, user, IP, domain and event below is fictional and constructed for practice. Never treat simulated evidence as real.*

**The evidence set** (Meridian Freight, 14 March, all times UTC):

| Time | Source | Event |
| --- | --- | --- |
| 02:14 | VPN gateway | Logon \`j.alvarez\` from 198.51.100.77 with valid credentials, no MFA anomaly recorded |
| 02:19 | Windows Security, FRT-APP-02 | EID 4624 Type 10 (RDP) from the VPN pool IP as \`j.alvarez\` |
| 02:31 | Sysmon, FRT-APP-02 | EID 13: Run key \`TollHelper\` → \`%APPDATA%\\th\\th.exe\` |
| 02:31 | Windows Security | EID 4698: scheduled task \`\\Updates\\TollHelper\` created |
| 02:32–05:40 | Firewall | 187 outbound flows FRT-APP-02 → updates-cdn[.]example:443, interval 60s ± 12s |
| 04:47 | Sysmon | File write: \`%TEMP%\\freight-rates.7z\`, 212 MB, written by th.exe |
| — | Proxy / egress | No capture available for the window |

**Reconstructing the timeline.** Work forward from the first anchored event: the 02:14Z VPN logon with valid credentials from an external ASN is the intrusion boundary — before it, nothing in our telemetry shows attacker presence; after it, every artifact chains from it. The 02:19Z RDP session (Type 10 from the VPN pool) converts remote access into interactive presence on a server. The 02:31Z Run key and scheduled task, ninety seconds into that session, are installation executed at keyboard speed — and note that the *first write* of th.exe is not captured, so the delivery-to-installation step inside the session is inferable but unlogged. The 187 flows to updates-cdn[.]example at 60 ± 12 seconds — machine regularity, update-shaped naming, single host — carry the C2 stage, and the 212 MB archive written by th.exe at 04:47Z is staging for Actions on Objectives.

**Classifying every stage.** Reconnaissance: *Not observed* — no perimeter or identity-recon alerts in the window, though our telemetry could not rule out slow recon. Weaponization: *Not observed, likely external* — nothing was built on our infrastructure; credentials and tooling came from outside our visibility. Delivery: *Supported* — the 02:14Z VPN logon from 198.51.100.77 with valid credentials. Exploitation: *Not applicable* — no exploit artifacts exist; access used legitimate authentication. Installation: *Supported* — the Run key and the scheduled task, two independent persistence mechanisms, both pointing at th.exe. Command and Control: *Supported* — the 187 regular flows to the young domain. Actions on Objectives: *Supported for staging, Suspected for exfiltration* — the archive is evidenced; its departure is not, because egress capture was missing.

**What remains unknown** is the honest part of the report: how the \`j.alvarez\` credentials were stolen (phish, infostealer, reuse?), what th.exe did besides beacon and stage, whether the 212 MB ever left the environment, and whether any peer host ran the same tooling. Each unknown maps to a telemetry gap, and each gap is a finding — that is how a kill chain analysis turns into a coverage-improvement plan.` },
      ],
      tips: [
        'Say "we stopped them at Delivery" or "Installation is Supported by the Run key" — stage names give your escalation a structure any SOC in the world can read.',
        'The killer question for every stage claim: which artifact carries it? A label that cannot name its evidence is a hunch, not a classification.',
        'Absence of evidence is not evidence of absence — write "could not be observed with current telemetry", never "did not happen", whenever a log source was missing.',
      ],
      worked: {
        scenario: 'Meridian Freight (fictional) — 14 March, 06:00Z shift handover. Overnight, FRT-APP-02 produced a Run key named TollHelper, a scheduled task by the same name, and 187 regular outbound flows to updates-cdn[.]example, while user j.alvarez signed into the VPN at 02:14Z from 198.51.100.77. Egress capture was unavailable, and you must produce the stage classification and timeline before the 07:00 review.',
        steps: [
          { action: 'Anchor the timeline at the first credible intrusion event', detail: 'The 02:14Z VPN logon as j.alvarez from 198.51.100.77 with valid credentials is the earliest attacker-controlled event in any source. Everything later chains from it, so the timeline is built forward from 02:14Z, and the stage it evidences is Delivery by valid credentials rather than exploit.' },
          { action: 'Convert the VPN logon into presence on FRT-APP-02', detail: 'Security event 4624 at 02:19Z records a Type 10 RDP logon on FRT-APP-02 from the VPN pool address as the same user. Remote access became interactive server presence five minutes after the VPN session, which is the posture of an operator with a plan, not a user who mis-clicked.' },
          { action: 'Read the installation artifacts and their timing carefully', detail: 'Sysmon EID 13 shows the Run key TollHelper pointing at %APPDATA%\\th\\th.exe, and event 4698 shows scheduled task \\Updates\\TollHelper, both at 02:31Z — ninety seconds after RDP. Keyboard-speed persistence to a user-writable path with an unsigned binary is Installation, Supported by two independent mechanisms.' },
          { action: 'Characterize the outbound flows as command and control', detail: 'Firewall flows from 02:32Z to 05:40Z number 187, at 60-second intervals with ±12 seconds of jitter, from one host to updates-cdn[.]example. Machine-timed regularity plus update-shaped naming on a single host is the C2 signature; the fleet check shows no other host touches the domain.' },
          { action: 'Evaluate the archive as staging, not confirmed theft', detail: 'Sysmon shows th.exe wrote %TEMP%\\freight-rates.7z, 212 MB, at 04:47Z. That is collection and staging — Actions on Objectives — but with no egress capture for the window, exfiltration cannot be confirmed and must be labeled Suspected, never asserted.' },
          { action: 'Classify the two invisible stages with documented honesty', detail: 'No recon alerts and no scan patterns appear in the window, so Reconnaissance is Not observed rather than absent — our telemetry could simply have missed it. Weaponization is Not observed and likely external: credentials and tooling were prepared on infrastructure we cannot see.' },
        ],
        verdict: 'CRIMSON TOLL (fictional training scenario) reconstructs as: valid-credential VPN logon at 02:14Z (Delivery, Supported), RDP to FRT-APP-02 at 02:19Z, keyboard-speed persistence at 02:31Z (Installation, Supported by EID 13 and EID 4698), 187 regular beacons to updates-cdn[.]example through 05:40Z (Command and Control, Supported), and 212 MB staged in %TEMP% at 04:47Z (Actions on Objectives: staging Supported, exfiltration Suspected because egress was never captured). Exploitation is Not applicable — access used legitimate authentication — and Reconnaissance and Weaponization are Not observed. What remains unknown: the credential-theft vector, the full behavior of th.exe, and whether the archive left the environment; each unknown maps to a telemetry gap the report must name.',
      },
      mistakes: [
        'Claiming exfiltration because a large archive was found. Staging is observable; departure is only observable where egress was captured — without it, the honest label is Suspected, and reviewers check exactly this.',
        'Treating a perimeter scan as proof of intrusion. Reconnaissance evidence shows someone looked; unless a later stage has evidence, a scan alone is context, not an incident.',
        'Filling in all seven stages for every incident. Credential-based intrusions can genuinely have no Exploitation stage — forcing the model onto the evidence produces fiction, and Not applicable exists for exactly this case.',
        'Marking stages Not observed without saying where you looked. "Not observed" is a claim about a search: name the sources and time ranges searched, or the label means nothing to the reviewer.',
      ],
      practice: {
        guided: 'Re-walk CRIMSON TOLL above and, for each of the six classification decisions, write the one-line label-with-evidence sentence in the exact format of the discipline section. Then check that your Installation line names both independent mechanisms — the Run key and the scheduled task — with their timestamps.',
        challenge: 'You are handed a second fictional set: a phishing delivery at 09:02Z, a macro-enabled attachment detonating powershell at 09:05Z, an outbound DNS beacon to a young domain, and no further artifacts — no persistence found, egress not captured. Without an answer key, produce the full seven-stage classification with label-plus-evidence lines, and state which single additional log source would most improve your confidence.',
      },
      takeaway: 'The kill chain is the language SOCs use to tell intrusion stories: which links have evidence, which are suspected, which could not apply. On shift you will rarely see Reconnaissance or Weaponization — your evidence almost always starts at Delivery — so the discipline is mapping what you see onto the stages honestly and naming the artifact that carries every label. The four-label system, used correctly, is also how telemetry gaps become funded fixes instead of quiet blind spots.',
      killChain: ['Reconnaissance', 'Weaponization', 'Delivery', 'Exploitation', 'Installation', 'Command and Control', 'Actions on Objectives'],
    },
    // ----------------------------------------------------------
  ], [...L1X_EXPANSION, { after: '__head__', lessons: M0_LESSONS }]),
}
