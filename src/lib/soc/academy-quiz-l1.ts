// ============================================================
// CyberRange SOC — Academy quiz bank: L1 (SOC-101 Foundations)
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 2 questions per lesson, in lesson order. */
export const L1_LESSON_QUIZZES: QuizBankEntry[] = [
  {
    id: 'l1-01',
    questions: [
      {
        q: 'In your interview for a SOC role, you are asked what the team’s core mission is. Which answer shows you understand the job?',
        options: [
          'Stopping every attacker before they touch the network',
          'Shrinking the time between a compromise and the organization knowing about it',
          'Keeping firewalls and endpoint agents patched and updated',
          'Answering employee IT tickets as the front line of support',
        ],
        answer: 1,
        explain: 'The lesson defines the mission as collapsing the gap between compromise and detection — attackers need minutes, defenders without a SOC need months. Prevention belongs to other teams; the SOC detects and responds, and help-desk work is a separate function.',
        hint: 'Revisit the section called “The mission” — it names the gap the SOC exists to collapse.',
      },
      {
        q: 'An alert references a server, but a search for that server’s logs returns nothing at all. What is the most defensible conclusion to record?',
        options: [
          'The server is clean because no alerts have fired on it',
          'The SIEM search syntax must be wrong — rewrite the query',
          'The attacker certainly wiped the logs to cover their tracks',
          'The asset may be a blind spot because it ships no telemetry',
        ],
        answer: 3,
        explain: 'A SOC cannot see what is not logged, so an empty search can simply mean no telemetry — the lesson says that fact belongs in the ticket and changes the response. Innocence and log wiping are assumptions an empty result cannot support.',
        hint: 'The final section of the lesson covers what the SOC is NOT — including what it cannot see.',
      },
    ],
  },
  {
    id: 'l1-02',
    questions: [
      {
        q: 'Compared with L1 work, what is the defining shift when an analyst moves to Tier 2?',
        options: [
          'Answering “what actually happened?” by investigating and scoping escalated cases',
          'Writing detection rules and running purple-team exercises full time',
          'Watching the alert queue and classifying alerts faster than before',
          'Doing disk forensics and proactive hunts for undetected adversaries',
        ],
        answer: 0,
        explain: 'L2 takes escalated cases and answers what actually happened — scoping affected hosts, accounts and mailboxes and pivoting across log sources. Hunting, forensics and detection engineering are L3 specializations, and faster queue triage is still L1 work.',
        hint: 'The “Tier 2 — the investigation bench” section names the question L2 exists to answer.',
      },
      {
        q: 'Two L1 analysts close the same number of tickets. According to the lesson, what most influences who gets promoted?',
        options: [
          'Who escalated the most alerts to L2 for handling',
          'Who worked the largest share of Critical-severity alerts',
          'Who writes tickets and escalations complete enough that L2 needs no re-work',
          'Who has earned the most certifications outside working hours',
        ],
        answer: 2,
        explain: 'Promotion comes from demonstrating the next tier’s behavior, and documentation quality is called the single most visible promotion signal. Closure volume and certificates do not outweigh escalations that force L2 to re-investigate everything.',
        hint: 'The last section of this lesson describes how promotion actually happens.',
      },
    ],
  },
  {
    id: 'l1-03',
    questions: [
      {
        q: 'You see an internal host using the IP 169.254.10.5. What does this address most usefully tell you?',
        options: [
          'The host is a domain controller with a static reservation',
          'The host failed to get a DHCP lease and self-assigned an address',
          'The host is a loopback service talking only to itself',
          'The host is outside the network and its traffic is NAT-translated',
        ],
        answer: 1,
        explain: '169.254.x.x is APIPA — the address a host gives itself when DHCP fails, usually marking a broken or unmanaged machine worth checking. 127.0.0.1 is loopback, RFC 1918 ranges are normal internal space, and NAT is a separate mechanism entirely.',
        hint: 'The addressing section lists the special addresses an analyst should recognize on sight.',
      },
      {
        q: 'A firewall log shows your company’s egress IP talking to a known-bad address. Why do you also ask for pre-NAT logs?',
        options: [
          'To check whether the firewall denied the connection before allowing it',
          'To confirm the destination IP was not spoofed by the attacker',
          'To verify the threat-intelligence verdict against a second source',
          'To identify which internal workstation actually made the connection',
        ],
        answer: 3,
        explain: 'NAT means many internal hosts share one public IP, so the post-NAT egress address alone cannot tell you which machine sent the traffic. Deny history, destination spoofing and TI corroboration are real checks but none recover the true source host.',
        hint: 'The DHCP-and-NAT section explains what the shared public egress IP hides.',
      },
    ],
  },
  {
    id: 'l1-04',
    questions: [
      {
        q: 'A Windows host shows regular, low-jitter outbound connections every few minutes. Which check best separates a healthy EDR beacon from attacker C2?',
        options: [
          'Check the destination domain, the calling process, and whether other hosts do the same',
          'Confirm the traffic is TCP, since real C2 never uses reliable transport',
          'Block the destination and see whether the host’s EDR stops reporting',
          'Rely on the connection’s regularity — malware beacons are always jittery',
        ],
        answer: 0,
        explain: 'The lesson says EDR agents beacon regularly and constantly, so periodicity alone indicates a good beacon — you must check destination age, the process, and fleet-wide patterns. Malware also runs over TCP with low jitter, and blocking first blinds your own visibility.',
        hint: 'The section on Windows hosts “phoning home — the good kind” lists exactly these checks.',
      },
      {
        q: 'You are about to escalate “lateral movement” between two internal IPs. What does the lesson say to rule out first?',
        options: [
          'That the traffic used SMB rather than an encrypted protocol',
          'That both hosts are joined to the same Active Directory domain',
          'That the source IP is just a remote user’s laptop arriving through a VPN pool',
          'That the receiving host had an open file share at the time',
        ],
        answer: 2,
        explain: 'VPN pools reuse internal ranges, so internal-to-internal traffic is often just a remote laptop reaching a file server through the concentrator — resolve which VPN site an IP belongs to first. Protocol, domain membership and share listings do not resolve the address ambiguity.',
        hint: 'The proxies-and-VPNs section warns about ambiguity created by remote-access address pools.',
      },
    ],
  },
  {
    id: 'l1-05',
    questions: [
      {
        q: 'Process telemetry shows winword.exe spawning cmd.exe on a user’s laptop. What is the most reasonable first interpretation?',
        options: [
          'A user opened Command Prompt from the Start menu as normal',
          'Windows Defender is scanning the document for malicious macros',
          'An administrator is remediating the machine remotely',
          'A document macro is executing shell commands — likely an attack',
        ],
        answer: 3,
        explain: 'Parent-child context is the lesson’s core point: a word processor launching a shell is a classic macro-attack chain, while explorer.exe launching winword.exe is the normal pattern. Defender scans and admin remotion do not take Word as a parent process.',
        hint: 'The processes section explains which parent-child pairs are normal and which are high-signal.',
      },
      {
        q: 'Which Windows event ID signals that someone may have covered their tracks by wiping audit history?',
        options: [
          '1102 — the security audit log was cleared',
          '4624 — an account successfully logged on',
          '7045 — a new service was installed',
          '4688 — a new process was created',
        ],
        answer: 0,
        explain: 'Event 1102 is “Audit log cleared” — applications rarely clear logs, attackers do, and the lesson says it deserves an escalation-worthy look every time. The other IDs record logons, service installs and process creation, which are context rather than cover-your-tracks signals.',
        hint: 'Check the event-ID table in the “event log is your crime scene” section.',
      },
    ],
  },
  {
    id: 'l1-06',
    questions: [
      {
        q: 'In the process tree on a web server, a shell process is owned by the web-server daemon and its TTY column shows “?”. Why is this combination suspicious?',
        options: [
          'A “?” TTY means the shell is stopped and waiting for input',
          'Web servers never spawn child processes, so any child is hostile',
          'Daemon-owned shells always indicate a scheduled cron job',
          'An interactive shell without a terminal under a daemon suggests a webshell',
        ],
        answer: 3,
        explain: 'Interactive shells normally own a terminal, so a daemon-owned shell with no TTY is exactly what a webshell looks like while executing commands. A “?” does not mean stopped, web servers legitimately spawn worker children, and cron jobs are a separate mechanism.',
        hint: 'The processes section describes the TTY column and what a “?” tell means.',
      },
      {
        q: 'You killed a crypto-miner process on a Linux host, and within minutes it is running again. What should you have checked first?',
        options: [
          'Whether the kernel version is vulnerable to container escapes',
          'Persistence such as cron jobs that resurrects the process',
          'The load average to confirm the miner was consuming CPU',
          'Whether SSH port 22 is exposed to the internet in the firewall',
        ],
        answer: 1,
        explain: 'The lesson calls miners the cockroaches of Linux — killing the process without removing its persistence (cron is the most common for miners) means it returns. Kernel exposure, load and firewall posture may matter later, but the immediate question is what re-launches it.',
        hint: 'The persistence section names the mechanism most commonly behind resurrecting miners.',
      },
    ],
  },
  {
    id: 'l1-07',
    questions: [
      {
        q: 'You need to know which user visited a specific URL from a corporate workstation. Which log source most directly answers that?',
        options: [
          'The firewall, because it records every allowed connection’s destination',
          'The DNS server, because it logs every name resolution requested',
          'The proxy, because it logs URLs, users and user-agents for web traffic',
          'The VPN concentrator, because it maps users to internal IP addresses',
        ],
        answer: 2,
        explain: 'Enterprises force web traffic through the proxy, so URL-and-user detail lives there; the firewall sees flows and NAT but not URLs, DNS sees only the query, and the VPN only sees who connected and from where. Each source has a defined blind spot.',
        hint: 'The “what each source can actually see” table lists exactly who records URLs and users.',
      },
      {
        q: 'The SIEM shows a suspicious event at 14:00 and a firewall log shows related traffic at 16:00. What do you check before calling them unrelated?',
        options: [
          'The timestamps’ timezones in each source, and any clock drift',
          'Whether the firewall rule that allowed the traffic is still active',
          'Whether both events were parsed with the same field names',
          'The retention policy to confirm both logs are still searchable',
        ],
        answer: 0,
        explain: 'Logs arrive in UTC while screens show local time, and unmanaged devices drift — the lesson says attackers live in that gap, so confirm each source’s timezone before correlating. Rule state, field names and retention are real concerns but none explain a two-hour offset as directly.',
        hint: 'The section titled “Time: the silent investigation killer” is about exactly this trap.',
      },
    ],
  },
  {
    id: 'l1-08',
    questions: [
      {
        q: 'You must build a SIEM search for failed SSH logons counted by source IP with a GeoIP lookup attached. Which sequence matches the lesson’s mental model?',
        options: [
          'Filter the failures, aggregate by source, threshold the count, enrich with GeoIP',
          'Enrich with GeoIP, threshold the count, aggregate by source, then filter',
          'Aggregate by source, enrich with GeoIP, filter failures, then threshold',
          'Threshold the count, filter failures, enrich with GeoIP, then aggregate',
        ],
        answer: 0,
        explain: 'The universal model is filter → aggregate → threshold → enrich; sequences that enrich or threshold before filtering waste work or operate on unfiltered data. The lesson presents the four beats as a mantra that works in every SIEM.',
        hint: 'The “universal query mental model” section gives the four beats in order.',
      },
      {
        q: 'A saved dashboard query suddenly returns numbers that look wildly wrong. Per the lesson’s search hygiene, what do you check before theorizing about attackers?',
        options: [
          'Whether the dashboard’s visualization type renders the field correctly',
          'Whether attackers have adopted a new obfuscation technique',
          'Whether the SIEM license tier limits daily search volume',
          'Whether the pipeline has parse errors or dropped logs feeding the query',
        ],
        answer: 3,
        explain: 'When results look weird, check for parse errors or dropped logs first — extracted fields can lie and a parser gap can empty the very field you filter on. Visualization and license issues are plausible but not the lesson’s first check, and blaming attacker behavior is a last resort.',
        hint: 'The search-hygiene list names the first sanity check for results that look weird.',
      },
    ],
  },
  {
    id: 'l1-09',
    questions: [
      {
        q: 'A Medium-severity alert fires on the domain controller during a change freeze, while a Critical alert sits on a decommissioned test VM. Which do you work first?',
        options: [
          'The Critical alert — severity always dictates working order',
          'Whichever alert was created first in the queue, to be fair',
          'The Medium on the DC — priority weighs asset criticality and context',
          'Neither — both wait until the change freeze window ends',
        ],
        answer: 2,
        explain: 'Priority — severity multiplied by asset criticality, confidence and business context — decides what you do now, so a Medium on a domain controller can jump the queue while a Critical on a dead test VM waits. Pure severity, queue age and a blanket freeze pause all ignore the priority model.',
        hint: 'The section “Priority is not severity” works through exactly this kind of comparison.',
      },
      {
        q: 'An alert fired because the pentest team’s sanctioned vulnerability scanner hit a server. What is the correct classification?',
        options: [
          'Benign true positive — the behavior happened but is authorized',
          'False positive — the detection logic misfired on normal activity',
          'True positive — a scan is always malicious until proven otherwise',
          'Unclassified — only L2 may classify scanner traffic',
        ],
        answer: 0,
        explain: 'The activity genuinely occurred and is authorized, which is precisely the benign-true-positive definition — and it still requires documenting what made it benign. A false positive means the logic misfired on something other than what the rule describes, which is not the case here.',
        hint: 'The classification-taxonomy section defines three labels — match the scanner to the right one.',
      },
    ],
  },
  {
    id: 'l1-10',
    questions: [
      {
        q: 'Two analysts get the same alert about an unfamiliar internal IP. Which lookup does the lesson recommend reaching for first?',
        options: [
          'A threat-intelligence feed’s reputation score for the IP',
          'Internal sources: asset inventory, DHCP/VPN records and prior tickets',
          'A GeoIP lookup to see which country the IP registers to',
          'A search of pasted firewall logs on social media for the IP',
        ],
        answer: 1,
        explain: 'Internal context — what the host is, who owns it, whether it has alerted before — frequently resolves an alert in seconds, and the lesson calls it the often-faster half of enrichment. External TI and GeoIP confirm suspicions afterward; they rarely tell you what the machine is.',
        hint: 'The internal-context section argues it is the faster half of enrichment.',
      },
      {
        q: 'You need to inspect a suspicious link from a phishing email. What does the lesson describe as the safe way to do it?',
        options: [
          'Open it in a browser on your analysis VM while disconnected from VPN',
          'Email the link to a colleague with a warning so they can verify it too',
          'Use a sandbox service like urlscan.io that renders it off your network',
          'Click it once and close the tab quickly before any payload executes',
        ],
        answer: 2,
        explain: 'Sandbox services safely render the page, its redirect chain and its infrastructure without detonating anything on your side; even an “offline” analysis VM on the corporate network is forbidden. Clicking faster just executes the payload, and sharing the link spreads the risk.',
        hint: 'The hash-and-URL section covers where suspicious links may safely be rendered.',
      },
    ],
  },
  {
    id: 'l1-11',
    questions: [
      {
        q: 'Authentication logs show roughly five failed attempts against 400 different usernames, all from one external IP. What does this pattern indicate?',
        options: [
          'A brute-force attack against a single privileged account',
          'A misconfigured service retrying one user’s expired password',
          'A SYN flood attempting to exhaust the authentication service',
          'A password spray trying one common guess across many accounts',
        ],
        answer: 3,
        explain: 'One good guess against many accounts is password spraying — quiet by design and built to defeat account lockout policies — while brute force is many guesses against one account. A retrying service would target a single user, and a SYN flood is a network-layer attack, not a logon pattern.',
        hint: 'The brute-force section contrasts the two guessing patterns by their shape.',
      },
      {
        q: 'In one shift you see an external port scan of your perimeter and an internal host scanning many peers on 445 and 3389. Which does the lesson rank higher, and why?',
        options: [
          'The internal scan — it implies an intruder or a rogue device inside',
          'The external scan — perimeter exposure is always the greater risk',
          'Both equally — scanning volume matters more than scan origin',
          'Neither — scans are ambient noise that never needs a response',
        ],
        answer: 0,
        explain: 'Internal scanning means hands on keyboard or a misconfigured or compromised asset inside the fence, which the lesson calls far higher priority than external background radiation. External scans matter mainly when they precede a compromise or hit something that should not be exposed at all.',
        hint: 'The scanning section compares scans by where they come from.',
      },
    ],
  },
  {
    id: 'l1-12',
    questions: [
      {
        q: 'In a suspected BEC email, the From header shows your CEO’s address but Reply-To shows an external webmail account. What is the practical meaning?',
        options: [
          'The message is authentic because the From header matches the CEO',
          'Replies would be delivered to the attacker, not to the CEO',
          'The webmail account is the CEO’s legitimate backup address',
          'The Received chain has been reversed and must be read top-down',
        ],
        answer: 1,
        explain: 'Reply-To is where replies actually go, and pointing it at an external address is a classic BEC move — the From header is display-only and trivially forged. Authenticity comes from authentication results and the Received chain, which reads bottom-up regardless.',
        hint: 'The email-anatomy section explains what each key header actually controls.',
      },
      {
        q: 'A phishing email carries a .zip attachment and its password is written in the email body. What is the most likely purpose of the password?',
        options: [
          'To comply with the company’s file-sharing security policy',
          'To let the recipient confirm the sender’s identity',
          'To defeat automated gateway scanning of the attachment’s contents',
          'To shrink the file size so it passes attachment size limits',
        ],
        answer: 2,
        explain: 'The password exists specifically to stop security tools from inspecting the payload, which is why the lesson treats password-protected archives as malicious until proven otherwise. Sender identity is never proven by a shared password, and any size benefit is incidental.',
        hint: 'The attachments section explains why password-protected archives are dangerous-by-default.',
      },
    ],
  },
  {
    id: 'l1-13',
    questions: [
      {
        q: 'Mid-incident, a colleague proposes immediately rebuilding the first compromised laptop to “get rid of the attacker”. What is wrong with that plan?',
        options: [
          'Nothing — rebuilding immediately is the fastest form of containment',
          'Eradication before containment and evidence capture destroys the artifacts',
          'Rebuilding is recovery work and may only follow the post-incident review',
          'Laptops cannot be rebuilt without preserving the attacker’s persistence',
        ],
        answer: 1,
        explain: 'The lesson flags jumping to eradication before containment and evidence capture as the classic mistake — the wiped box may hold the only record of the entry vector. Containment (isolate, disable, block) must come first so spread stops while the evidence survives.',
        hint: 'The containment-vs-eradication-vs-recovery section names this exact mistake.',
      },
      {
        q: 'An incident call is chaotic and nobody agrees on next steps. Which question does the lesson call the steering wheel of every incident call?',
        options: [
          '“Who is to blame for the control that failed?”',
          '“How many alerts did this detection fire today?”',
          '“Which stakeholder should we update next, and how often?”',
          '“Which phase of the IR lifecycle are we in?”',
        ],
        answer: 3,
        explain: 'Knowing the current NIST 800-61 phase tells you the next action — more scoping, containment authority or cleanup — which is why the lesson calls the phase question the steering wheel. Blame is excluded from the blameless process, and alert counts or update cadence do not decide next steps.',
        hint: 'The lifecycle section describes the question that orients every incident call.',
      },
    ],
  },
  {
    id: 'l1-14',
    questions: [
      {
        q: 'When writing a ticket, the lesson says you are really writing for which two audiences?',
        options: [
          'The analyst continuing the case tomorrow, and the auditor or lawyer in two years',
          'Your shift lead now, and the CISO at the quarterly business review',
          'The affected user, and the vendor’s technical support team',
          'The escalation team, and the marketing status-page owner',
        ],
        answer: 0,
        explain: 'Tickets serve the successor who was not in your head and the future reader who sees only the record — which is why pasted queries and raw log lines survive while links and memories rot. Leads and executives read the summary, but the framing is continuity plus accountability.',
        hint: 'The first ticket section names the two audiences explicitly.',
      },
      {
        q: 'A user reports the phishing email that started an incident. How does the lesson say you should communicate with them?',
        options: [
          'Ask them to complete security-awareness training before further emails',
          'Keep the reply minimal so users do not over-report out of enthusiasm',
          'Thank them briefly and non-judgmentally — reporting is the behavior you want',
          'Explain in detail how their click nearly caused a company-wide incident',
        ],
        answer: 2,
        explain: 'The lesson is explicit: never blame the user for clicking, because blame fuels reporting silence and reporting silence is how phishing wins. Lecturing, minimizing contact or detailing the near-miss all push users toward staying silent next time.',
        hint: 'The communicating-with-non-SOC-humans section covers the tone that keeps users reporting.',
      },
    ],
  },
]

/** Rewind quizzes — 3 questions per module. */
export const L1_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'l1-m1',
    questions: [
      {
        q: 'Your SOC reports an MTTD of “hours, not months”. What does that metric actually measure?',
        options: [
          'How long a confirmed incident takes to fully resolve',
          'The average age of alerts when an analyst first touches them',
          'The percentage of alerts that turn out to be false positives',
          'The average time between a compromise occurring and being detected',
        ],
        answer: 3,
        explain: 'MTTD is mean time to detect — the metric whose whole purpose is shrinking the gap between compromise and awareness. Resolution time is MTTR, alert age at first touch is time to triage, and false-positive rate measures queue noise.',
        hint: 'The metrics table in the first lesson defines each term in one line.',
      },
      {
        q: 'Which set of duties best matches an L1 analyst’s day as the lesson describes it?',
        options: [
          'Rebuilding infected systems and owning stakeholder communication',
          'Monitoring queues, enriching alerts, classifying them and escalating with context',
          'Hunting undetected adversaries and building new detection rules',
          'Running tabletop exercises and maintaining the playbook library',
        ],
        answer: 1,
        explain: 'L1 is the triage line — queue monitoring, enrichment, initial classification and documentation-level containment, with escalation as the product. Rebuilding systems and stakeholder communication belong to L2, hunting and detection engineering to L3.',
        hint: 'The “Tier 1 — the triage line” section lists the daily duties.',
      },
      {
        q: 'A teammate says they want to “do L3 someday”. Which activity set reflects what L3 actually specializes in?',
        options: [
          'Working the queue faster and improving false-positive handling discipline',
          'Scoping incidents across hosts, accounts and mailboxes after escalation',
          'Threat hunting, disk and memory forensics, and detection engineering',
          'Translating incidents into compliance language for the GRC team',
        ],
        answer: 2,
        explain: 'L3 is specialization, not harder L1: hunters search for undetected adversaries, DFIR specialists do forensics, and detection engineers build the rules L1 lives in. Queue speed is L1, post-escalation scoping is L2, and compliance translation is the GRC liaison’s role.',
        hint: 'The Tier 3 section names the three specializations.',
      },
    ],
  },
  {
    id: 'l1-m2',
    questions: [
      {
        q: 'A log shows one workstation opening connections to 60 other internal hosts on port 445 within minutes. What does the lesson identify this pattern as?',
        options: [
          'Likely lateral movement or scanning across the Windows network',
          'Normal browser traffic to HTTPS sites across the internet',
          'A DNS resolver distributing queries to upstream servers',
          'Routine remote management via encrypted admin channels',
        ],
        answer: 0,
        explain: 'Port 445 is SMB — the lesson calls it the lateral movement king — so one host touching many peers on 445 signals movement or scanning, not browsing, DNS or routine admin. It is one of the listed signs of trouble in connection data.',
        hint: 'The must-know ports table labels this port’s role in Windows environments.',
      },
      {
        q: 'DNS logs show a workstation querying domains like a8f3k2x9q.evil.xyz with long, high-entropy labels every few minutes. What is the classic interpretation?',
        options: [
          'The workstation’s DNS cache is aging out and re-resolving normally',
          'A misconfigured printer retrying failed name lookups',
          'DNS tunneling or DGA malware encoding data inside subdomains',
          'The recursive resolver load-balancing across authoritative servers',
        ],
        answer: 2,
        explain: 'Long, high-entropy subdomains and newly-registered domains are the textbook DNS tunneling / DGA signature — malware hides data in names to slip past firewalls that only watch HTTP. Cache refreshes, printer quirks and resolver behavior do not produce high-entropy labels.',
        hint: 'The DNS section describes what entropy in subdomain labels reveals.',
      },
      {
        q: 'You find a binary on a Linux host with permissions rwsr-xr-x, owned by root. Why does the SUID flag matter to you as an analyst?',
        options: [
          'It marks the file as system-critical so it cannot be deleted',
          'The binary runs with the owner’s privileges — a SUID shell means instant root',
          'It indicates the file was downloaded recently from the internet',
          'It prevents the file from being executed by non-root users',
        ],
        answer: 1,
        explain: 'SUID lets a binary execute as its owner, so a SUID shell binary is instant privilege escalation — the lesson calls this out explicitly. The flag says nothing about deletability, download origin, or blocking execution by other users.',
        hint: 'The files-and-permissions section explains what the extra bit does.',
      },
    ],
  },
  {
    id: 'l1-m3',
    questions: [
      {
        q: 'An alert says an event happened “just now”, but a SIEM search for the last five minutes returns nothing. What pipeline behavior does the lesson warn about?',
        options: [
          'The correlation engine only evaluates its rules once per hour',
          'The SIEM deleted the events as duplicates of earlier entries',
          'Retention policies hide the newest events from all searches',
          'Ingest delay — the freshest minutes may not be searchable yet',
        ],
        answer: 3,
        explain: 'Logs travel through forwarders, parsing and indexing before they are searchable, so ingest delay means “now” is not yet in the index — correlate timestamps rather than assuming absence. Rule scheduling, deduplication and retention do not explain a five-minute gap.',
        hint: 'The pipeline section describes the delay between an event occurring and its searchability.',
      },
      {
        q: 'In SIEM terms, what is a correlation/detection rule at its core?',
        options: [
          'An analyst’s question codified: if X happens N times in M minutes, alert',
          'A dashboard widget that refreshes on a fixed schedule for managers',
          'A saved search that automatically closes alerts as false positives',
          'A parser definition that normalizes incoming vendor log fields',
        ],
        answer: 0,
        explain: 'The lesson defines a detection rule as the codified version of an analyst’s question with a severity attached, run scheduled or streaming. Dashboards answer known questions, parsers normalize data, and rules never close alerts on their own.',
        hint: 'The “Correlation: how an alert is born” section gives the definition.',
      },
      {
        q: 'You are escalating a confirmed phishing case to L2. What separates a good escalation package from a vague “looks bad”?',
        options: [
          'A page to the on-call manager asking them to take over the case',
          'Evidence references, enrichment verdicts, a working hypothesis and next steps',
          'A screenshot of the alert card pasted into the team chat channel',
          'A request that L2 re-run all of your queries to double-check them',
        ],
        answer: 1,
        explain: 'The package must let the receiving analyst work with zero re-work: what fired and when, the scope, what you verified, enrichment verdicts, your hypothesis and recommended next steps. Paging, screenshots and asking L2 to redo your work all shift burden instead of handing over a case.',
        hint: 'The escalation-package section enumerates what a complete handoff contains.',
      },
    ],
  },
  {
    id: 'l1-m4',
    questions: [
      {
        q: 'Enrichment shows the destination domain in a C2 alert was registered three days ago. How should that weigh into your verdict?',
        options: [
          'It is neutral — domain age has no bearing on verdicts',
          'It points to benign — attackers avoid fresh infrastructure',
          'It is a red flag — newly-registered domains are a listed warning sign',
          'It proves compromise — domain age alone confirms the intrusion',
        ],
        answer: 2,
        explain: 'Newly-registered domains are one of the lesson’s classic signs of trouble and a standard C2 heuristic — attackers favor fresh infrastructure precisely because reputation systems have not flagged it yet. Age corroborates, but it does not by itself prove a compromise.',
        hint: 'Both the connection-signs list and the enrichment section flag domain registration age.',
      },
      {
        q: 'A host is infected with an infostealer. Why does the lesson treat these as more than a single-host nuisance?',
        options: [
          'Stolen cookies and sessions enable follow-up “valid login” attacks elsewhere',
          'Stealers always encrypt files after exfiltrating browser data',
          'They exhaust DHCP scopes by spawning duplicate host identities',
          'They wipe browser histories to destroy forensic evidence',
        ],
        answer: 0,
        explain: 'Infostealers harvest passwords, cookies and session tokens, and those stolen sessions power valid-credential attacks on other systems — the chain continues beyond the one laptop. Encryption is ransomware’s trick, DHCP exhaustion is not a stealer behavior, and stealers exfiltrate rather than wipe.',
        hint: 'The malware section explains what stealers do with what they grab.',
      },
      {
        q: 'An email’s Authentication-Results show SPF pass but DMARC fail. What does the lesson say this combination most suggests?',
        options: [
          'The message is fully legitimate because SPF passed',
          'Spoofing via an authorized relay — the From domain does not align',
          'The message was modified in transit after it was signed',
          'A DKIM signature is missing and must be regenerated',
        ],
        answer: 1,
        explain: 'SPF pass with DMARC fail means the sending path was authorized for its own domain but the visible From domain does not align — the lesson calls this spoofing via an authorized relay. DKIM modification is a different failure mode, and “SPF passed so it is safe” is exactly the assumption the lesson warns against.',
        hint: 'The SPF/DKIM/DMARC section walks through what each combination tells you.',
      },
    ],
  },
  {
    id: 'l1-m5',
    questions: [
      {
        q: 'During a ransomware scare, which action belongs to the containment phase rather than eradication or recovery?',
        options: [
          'Patching the exploited VPN vulnerability on the gateway',
          'Restoring encrypted file shares from last night’s backups',
          'Using EDR to network-isolate the affected hosts',
          'Deleting the attacker’s persistence mechanisms from disk',
        ],
        answer: 2,
        explain: 'Containment stops the bleeding — isolating hosts, disabling accounts, blocking C2 — while patching and deleting persistence are eradication and restoring from backups is recovery. Isolation is the immediate step that keeps the incident from spreading while you work.',
        hint: 'The containment/eradication/recovery section assigns each kind of action to a phase.',
      },
      {
        q: 'A week after an incident, your lead asks what the post-incident review is actually for. Best answer?',
        options: [
          'Identifying which individual failed so the mistake is not repeated',
          'Formally closing the ticket so SLA metrics stop accruing',
          'Archiving evidence to satisfy the two-year audit requirement',
          'Feeding detections, tuning and process fixes back into preparation',
        ],
        answer: 3,
        explain: 'The blameless review turns each incident into preparation — new detections, tuned rules, patched systems and process fixes — and the lesson says a SOC that skips it is doomed to repeat its incidents. Blame contradicts the blameless principle, and ticket closure or evidence archiving are not the review’s purpose.',
        hint: 'The post-incident section explains what the review feeds back into.',
      },
      {
        q: 'You arrive for your shift and the alert queue is already on fire. According to the lesson, what do you do first?',
        options: [
          'Start triaging the oldest alerts to bring the queue age down',
          'Read the handover notes before touching the queue',
          'Page the on-call manager for permission to start work',
          'Reboot the dashboards to confirm the metrics are updating',
        ],
        answer: 1,
        explain: 'The handover notes carry open incidents, pending actions, watch items and maintenance windows that explain “anomalies” — reading them first prevents re-investigating issues your predecessor already understood. Queue age, permission-seeking and dashboard checks all skip context that was written down for you.',
        hint: 'The shift-handover section describes the start-of-shift ritual in order.',
      },
    ],
  },
]
