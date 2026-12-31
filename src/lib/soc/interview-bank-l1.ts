// ============================================================
// CyberRange SOC — v31 Interview Room: L1 SCREENING BANK
// Tier 1 face-to-face panel. Anchored on the analyst's own
// SOC L1 Interview Guide (98 questions) and the SOC Analyst
// Playbook, extended with field-tested screening questions.
// Warm-up fundamentals → triage judgment → live scenario calls.
// ============================================================

import type { BankQuestion } from './interview-bank'

export const L1_BANK: BankQuestion[] = [
  /* ---------------- foundations (warm-up) ---------------- */
  {
    id: 'l1-found-001',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Let us start easy. What is a SOC, and what are its primary responsibilities?',
    goodAnswer:
      'A Security Operations Centre is a centralized team of security professionals monitoring the organization’s entire IT infrastructure around the clock. Core duties: continuous monitoring of network traffic and logs, incident detection, triage and response to contain verified threats, and log management for compliance and analysis. Strong answers add the purpose — detect, analyse and respond to threats in real time.',
    rubric: ['security operations', 'centralized', 'monitor', '24', 'detect', 'respond', 'triage', 'log'],
    probe: 'Which of those responsibilities actually belongs to Tier 1, versus the tiers above you?',
  },
  {
    id: 'l1-found-002',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Explain the CIA triad, with one concrete example of how each part is protected.',
    goodAnswer:
      'Confidentiality — only authorized people can access sensitive data, e.g. encryption. Integrity — data is accurate and unaltered, e.g. hashing to detect tampering. Availability — systems and data are accessible when needed, e.g. backups and redundancy. Strong answers give the control AND the property it protects.',
    rubric: ['confidentiality', 'integrity', 'availability', 'encrypt', 'hash', 'backup', 'authorized'],
  },
  {
    id: 'l1-found-003',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What is the difference between a threat, a vulnerability, and a risk?',
    goodAnswer:
      'A vulnerability is a weakness in a system, like an unpatched bug. A threat is an actor or danger capable of exploiting that weakness, like a hacker or malware. Risk is the likelihood and potential damage of a threat actually exploiting a vulnerability. Strong answers can chain them: risk = threat × vulnerability × impact.',
    rubric: ['vulnerability', 'weakness', 'threat', 'exploit', 'risk', 'likelihood', 'damage', 'impact'],
  },
  {
    id: 'l1-found-004',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Walk me through the difference between an event, an alert, and an incident.',
    goodAnswer:
      'An event is any observable occurrence, like a user logging in. An alert fires when an event looks suspicious or breaks a rule — like that login happening from two countries at once. An incident is a confirmed alert that actually damages or threatens security. Strong answers stress that Tier 1’s job is separating alerts from incidents cheaply and correctly.',
    rubric: ['event', 'observable', 'alert', 'rule', 'suspicious', 'incident', 'confirmed', 'damage'],
  },
  {
    id: 'l1-found-005',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Define a true positive, a false positive, and a false negative — and tell me which one worries you most, and why.',
    goodAnswer:
      'True positive: the alert correctly identifies real malicious activity. False positive: a false alarm — safe activity flagged as malicious. False negative: a real threat that slipped past detection with no alert at all. The false negative is the dangerous one because you never learn about it; false positives cost time, false negatives cost the business.',
    rubric: ['true positive', 'false positive', 'false alarm', 'false negative', 'slip', 'no alert', 'cost', 'worry'],
    probe: 'Name one practical way a SOC reduces false positives without creating false negatives.',
  },
  {
    id: 'l1-found-006',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What is the principle of least privilege, and what is defense in depth? Give me an example of each.',
    goodAnswer:
      'Least privilege: users get only the minimum access their job requires, nothing more — e.g. a helpdesk agent can reset passwords but not delete audit logs. Defense in depth: layer multiple distinct controls — physical locks, firewalls, EDR, user training — so if one layer fails, others still stop the attacker. Strong answers name the failure mode each control guards against.',
    rubric: ['least privilege', 'minimum', 'access', 'defense in depth', 'layer', 'multiple', 'firewall', 'edr', 'training'],
  },
  {
    id: 'l1-found-007',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Explain the SOC tiers — Tier 1, Tier 2, Tier 3. What does each one actually do all day?',
    goodAnswer:
      'Tier 1 is the alert analyst — first line of defence: monitors alerts, filters false positives, escalates real threats. Tier 2 is the incident responder — deeply investigates escalated alerts, contains active breaches, fixes root causes. Tier 3 is the threat hunter and expert — proactively searches for hidden attackers, analyses complex malware, handles major crises. Strong answers know where their own role ends and escalation begins.',
    rubric: ['tier 1', 'alert', 'false positive', 'escalate', 'tier 2', 'investigate', 'contain', 'tier 3', 'hunter', 'proactive'],
  },
  {
    id: 'l1-found-008',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Which KPIs would you use to measure whether a SOC is doing its job well?',
    goodAnswer:
      'MTTD — mean time to detect. MTTR — mean time to respond and resolve. False positive rate — percentage of alerts that are harmless. Alert volume handled daily. Strong answers explain why each matters: detection speed bounds damage, response speed bounds recovery, FP rate bounds analyst fatigue and trust in the tooling.',
    rubric: ['mttd', 'detect', 'mttr', 'respond', 'false positive', 'rate', 'alert volume', 'measure'],
  },
  {
    id: 'l1-found-009',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What is a zero-day vulnerability, and why is it so dangerous?',
    goodAnswer:
      'A software flaw completely unknown to the vendor — they have had zero days to fix it, so no patch exists. It is dangerous because defences cannot patch what they do not know about; signature-based tools are blind to it. Strong answers mention compensating controls — behaviour-based detection, least privilege, network segmentation — as the only real defence.',
    rubric: ['zero-day', 'unknown', 'vendor', 'no patch', 'signature', 'blind', 'behavior', 'segment'],
  },

  /* ---------------- networking ---------------- */
  {
    id: 'l1-net-001',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'TCP or UDP — what is the difference, and give me one real use case for each.',
    goodAnswer:
      'TCP is connection-oriented: slower but guarantees every packet arrives perfectly — used for web browsing and email. UDP is connectionless: much faster but does not check for lost packets — used for live video streaming and gaming. Strong answers connect the trade-off to the workload: loss-tolerant real-time media picks UDP, everything that must be exact picks TCP.',
    rubric: ['tcp', 'connection', 'guarantee', 'packet', 'udp', 'connectionless', 'fast', 'streaming', 'email'],
  },
  {
    id: 'l1-net-002',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Rattle off the common ports and their services — give me at least six.',
    goodAnswer:
      '21 FTP, 22 SSH, 23 Telnet — which is insecure, unencrypted remote management — 25 SMTP, 53 DNS, 80 HTTP, 443 HTTPS. Bonus awareness: 3389 RDP, 445 SMB — the port WannaCry abused. Strong answers know 23 Telnet and 80 HTTP are the insecure ones worth flagging in triage.',
    rubric: ['22', 'ssh', '23', 'telnet', '53', 'dns', '80', '443', 'https', 'smtp'],
    probe: 'Which two of those ports would worry you most on a flat internal network, and why?',
  },
  {
    id: 'l1-net-003',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What is DNS and how does it work? Use an analogy if it helps.',
    goodAnswer:
      'The Domain Name System is the phonebook of the internet — it translates human-friendly names like google.com into machine-readable IP addresses so the browser can find the site. Strong answers know it matters to SOC work: DNS logs expose C2 beaconing, tunneling and DGA malware.',
    rubric: ['dns', 'translate', 'domain', 'ip address', 'phonebook', 'resolve', 'query'],
  },
  {
    id: 'l1-net-004',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Describe the TCP three-way handshake, step by step.',
    goodAnswer:
      'Step one, SYN: the client sends a synchronize packet requesting a connection. Step two, SYN-ACK: the server acknowledges and replies. Step three, ACK: the client acknowledges back and the connection is open. Strong answers connect it to detection — a flood of SYNs without completing handshakes is a SYN scan or a denial-of-service pattern.',
    rubric: ['syn', 'client', 'syn-ack', 'server', 'ack', 'connection', 'open', 'handshake'],
  },
  {
    id: 'l1-net-005',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'HTTP versus HTTPS — what actually changes on the wire?',
    goodAnswer:
      'HTTP sends data in plaintext — anyone on the network path can read and steal it. HTTPS wraps it in SSL/TLS encryption, securing data in transit. Strong answers add the SOC angle: encryption blinds content inspection, so we lean on SNI, DNS, certificate and JA3-style metadata.',
    rubric: ['http', 'plaintext', 'https', 'ssl', 'tls', 'encrypt', 'transit', 'certificate'],
  },
  {
    id: 'l1-net-006',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Difference between a public IP and a private IP?',
    goodAnswer:
      'A private IP identifies devices inside your internal network — the 192.168.x.x, 10.x.x.x, 172.16-31 ranges — and cannot route on the public internet. A public IP is the unique address assigned by your ISP that connects your whole network to the wider internet. Strong answers mention RFC 1918 and NAT translating between the two.',
    rubric: ['private', 'internal', '192.168', '10.', 'cannot route', 'public', 'isp', 'nat', 'unique'],
  },
  {
    id: 'l1-net-007',
    level: 'L1',
    track: 'networking',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'A user types a URL into their browser and hits enter. Walk me through everything that happens before the page renders.',
    goodAnswer:
      'The browser checks its cache, then queries DNS to translate the URL into an IP address. It initiates a TCP three-way handshake with that IP on port 80 or 443. An HTTP or HTTPS request goes out, the web server returns the files, and the browser renders them. Strong answers narrate it as a timeline — exactly the skill used to reconstruct an incident.',
    rubric: ['cache', 'dns', 'resolve', 'ip', 'handshake', '80', '443', 'request', 'render', 'timeline'],
  },
  {
    id: 'l1-net-008',
    level: 'L1',
    track: 'networking',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Name the OSI layers, and tell me at which layers a standard firewall and a web application firewall operate.',
    goodAnswer:
      'Seven layers — physical, data link, network, transport, session, presentation, application. A standard firewall operates at layer 3 and 4, filtering on IPs and ports. A WAF operates at layer 7, inspecting the actual HTTP content — which is how it catches SQL injection and cross-site scripting. Strong answers use the layers to explain why one tool sees a threat the other misses.',
    rubric: ['seven', 'physical', 'network', 'transport', 'application', 'layer 3', 'layer 7', 'firewall', 'waf', 'http'],
  },
  {
    id: 'l1-net-009',
    level: 'L1',
    track: 'networking',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Firewall, IDS, IPS — what is the difference, and where does each sit?',
    goodAnswer:
      'A firewall is a barrier between trusted and untrusted networks, allowing or blocking traffic on predefined rules. An IDS is a passive intrusion detection system — it monitors and alerts but does not stop anything. An IPS sits inline and actively blocks malicious activity the instant it is detected. Strong answers note the trade-off: inline blocking can break legitimate traffic if the detection is wrong.',
    rubric: ['firewall', 'rules', 'barrier', 'ids', 'passive', 'alert', 'ips', 'inline', 'block', 'active'],
  },
  {
    id: 'l1-net-010',
    level: 'L1',
    track: 'networking',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'HTTP GET versus POST — and why does that difference matter to a security analyst?',
    goodAnswer:
      'GET retrieves data with parameters visible in the URL. POST sends data hidden in the request body. It matters because attackers often use POST to exfiltrate data — the payload does not appear in URL logs — and because credentials or tokens leaked into GET URLs end up in proxies, browser history and server logs.',
    rubric: ['get', 'retrieve', 'url', 'post', 'body', 'exfiltrate', 'hidden', 'logs'],
  },

  /* ---------------- Windows & AD ---------------- */
  {
    id: 'l1-win-001',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What is Active Directory, and what is the difference between a workgroup and a domain?',
    goodAnswer:
      'Active Directory is Microsoft’s database service managing users, computers and permissions across an enterprise from one central place. A workgroup is a peer-to-peer local network where every machine manages its own accounts. A domain is centrally controlled — settings, accounts and policies are pushed globally from the domain controller. Strong answers note that AD is the crown jewel: compromise it and you compromise everything.',
    rubric: ['active directory', 'central', 'users', 'computers', 'policy', 'workgroup', 'peer', 'domain', 'domain controller'],
  },
  {
    id: 'l1-win-002',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What is lsass.exe, and why do attackers target it?',
    goodAnswer:
      'A core Windows process managing user logins and security policies; it stores active user password material in volatile memory. Attackers target it because dumping its memory yields valid credentials. The Tier 1 action: watch EDR for unapproved programs like Mimikatz, or command lines attempting to access or dump lsass memory — and treat credential dumping as critical.',
    rubric: ['lsass', 'login', 'memory', 'password', 'hash', 'dump', 'mimikatz', 'edr', 'critical', 'credential'],
  },
  {
    id: 'l1-win-003',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Tell me about Mimikatz. What is it, and what would you do if your EDR flagged it right now?',
    goodAnswer:
      'A notorious post-exploitation tool that extracts plaintext passwords and hashes from Windows memory — lsass. If EDR flags Mimikatz or a command containing sekurlsa::logonpasswords, that is a confirmed true-positive compromise: isolate the machine immediately, then escalate. Strong answers do not wait to "research" it — the tool has no legitimate use on an endpoint.',
    rubric: ['mimikatz', 'password', 'hash', 'memory', 'sekurlsa', 'true positive', 'isolate', 'immediately', 'escalate'],
  },
  {
    id: 'l1-win-004',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'advanced',
    source: 'guide',
    prompt: 'Explain Kerberoasting to me like I am a new analyst — what happens, and what would you see in the logs?',
    goodAnswer:
      'The attacker requests an encrypted service ticket from Active Directory for a service account, steals it, and cracks the password offline where there is no lockout. The tell: a sudden spike in Kerberos ticket requests — event ID 4769 — from a single account in a short period. Strong answers add why it is popular: offline cracking defeats account lockout policies.',
    rubric: ['kerberoasting', 'ticket', 'service account', 'offline', 'crack', '4769', 'spike', 'kerberos', 'lockout'],
  },
  {
    id: 'l1-win-005',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'advanced',
    source: 'guide',
    prompt: 'What is a Golden Ticket attack, and what makes it so devastating?',
    goodAnswer:
      'The attacker forges a master Kerberos ticket using the domain’s KRBTGT hash, granting total, permanent control over the domain — tickets can claim any user, any privileges, any lifetime. The tell: anomalies like tickets with absurd lifetimes, ten-plus years. Response: escalate immediately to Tier 2 and Tier 3 — this is a catastrophic, domain-rebuild-level compromise requiring KRBTGT reset.',
    rubric: ['golden ticket', 'krbtgt', 'forge', 'domain', 'permanent', 'lifetime', '10 years', 'escalate', 'tier 2', 'tier 3'],
  },
  {
    id: 'l1-win-006',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'You get an alert that a new administrator account was just created on a server. How do you investigate it?',
    goodAnswer:
      'Correlate event 4720 — account created — with 4728 or 4732, membership added to an admin group. Identify who created it: SubjectUserName — a legitimate admin, a compromised service account, or SYSTEM. Cross-check the change-control system: no approved ticket means treat it as a breach. Then track whether the new account logged in and executed anything. Strong answers lead with the ticket check.',
    rubric: ['4720', '4732', '4728', 'who', 'subject', 'ticket', 'change control', 'breach', 'created', 'admin group'],
  },

  /* ---------------- SIEM & tooling ---------------- */
  {
    id: 'l1-siem-001',
    level: 'L1',
    track: 'siem',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What is a SIEM, and what are its core capabilities?',
    goodAnswer:
      'A Security Information and Event Management platform — the central software the SOC runs on. It collects logs from devices across the network, aggregates everything onto one screen, correlates events to spot hidden patterns — like a failed login followed by a sudden data download — alerts on dangerous patterns, and stores history for compliance reporting. Strong answers give the correlation example, not just the acronym.',
    rubric: ['siem', 'collect', 'logs', 'aggregate', 'correlate', 'pattern', 'alert', 'compliance', 'central'],
  },
  {
    id: 'l1-siem-002',
    level: 'L1',
    track: 'siem',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Which SIEM and security tools have you used — or studied — and what did you actually do with them?',
    goodAnswer:
      'Honest and specific: hands-on exposure to platforms like Splunk or Microsoft Sentinel — searching logs, running investigation queries, working simulated alerts — plus EDR concepts and tools like Wireshark. Strong answers never inflate: "I have academic and lab exposure" plus one concrete thing they did beats a fake production claim.',
    rubric: ['splunk', 'sentinel', 'search', 'query', 'logs', 'edr', 'wireshark', 'practice', 'lab'],
  },
  {
    id: 'l1-siem-003',
    level: 'L1',
    track: 'siem',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What is a SOAR platform, and how does it differ from a SIEM?',
    goodAnswer:
      'SOAR — security orchestration, automation and response — connects security platforms together and runs playbooks automatically without human intervention. The SIEM is the brains: collects data, cross-references logs, raises alerts. The SOAR is the hands: takes action — blocking an IP, isolating a host — automatically. Strong answers know automation belongs on deterministic, low-risk decisions.',
    rubric: ['soar', 'orchestration', 'automation', 'playbook', 'siem', 'brains', 'hands', 'block', 'automatic'],
  },
  {
    id: 'l1-siem-004',
    level: 'L1',
    track: 'siem',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Name some EDR tools, and tell me what an EDR gives you that antivirus alone does not.',
    goodAnswer:
      'CrowdStrike Falcon, Microsoft Defender for Endpoint, SentinelOne, Carbon Black. Antivirus matches files against known signatures; EDR records endpoint telemetry — process trees, network connections, file writes — so you can investigate what happened, not just that a file was bad. Strong answers say the phrase "process tree" and know EDR enables both detection and remote isolation.',
    rubric: ['crowdstrike', 'defender', 'sentinelone', 'carbon black', 'edr', 'telemetry', 'process', 'tree', 'isolate', 'signature'],
  },
  {
    id: 'l1-siem-005',
    level: 'L1',
    track: 'siem',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What does Wireshark do, and why do analysts love it?',
    goodAnswer:
      'It intercepts and records network traffic at the packet level, letting analysts dissect exactly what was sent, received and requested across the wire. Analysts love it because it provides absolute truth — what actually happened on the network, no filtering, no assumptions. Strong answers mention capture filters versus display filters and reading a TCP stream.',
    rubric: ['wireshark', 'packet', 'capture', 'network', 'traffic', 'inspect', 'truth', 'stream'],
  },
  {
    id: 'l1-siem-006',
    level: 'L1',
    track: 'siem',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What are Nmap, a sandbox, and a honeypot each for?',
    goodAnswer:
      'Nmap scans networks to find active devices, open ports and operating systems. A sandbox is an isolated virtual environment to safely detonate suspicious files or links without risking production. A honeypot is an intentionally vulnerable decoy system deployed as bait — distracting attackers and studying their methods. Strong answers give the SOC use: reconnaissance recognition, safe detonation, early warning.',
    rubric: ['nmap', 'scan', 'ports', 'sandbox', 'detonate', 'isolated', 'honeypot', 'decoy', 'bait', 'study'],
  },
  {
    id: 'l1-siem-007',
    level: 'L1',
    track: 'siem',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Why does log management matter so much, and what are the common log sources in a SOC?',
    goodAnswer:
      'Logs are the factual digital audit trail — without them it is impossible to track how a hacker entered, what they stole, or how long they were inside. Common sources: firewall traffic logs, Windows security event logs, DNS query records, proxy logs and EDR logs. Strong answers add retention and time sync — logs without trustworthy timestamps cannot be correlated.',
    rubric: ['audit trail', 'logs', 'firewall', 'windows event', 'dns', 'proxy', 'edr', 'retention', 'timeline'],
    probe: 'If you could only keep three log sources because of licensing, which three would you fight for and why?',
  },
  {
    id: 'l1-siem-008',
    level: 'L1',
    track: 'siem',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'How do you actually analyse logs to find security incidents? Give me your method.',
    goodAnswer:
      'Look for anomalies against a baseline: repeated failed logins, connections to strange foreign IPs, activity at unusual hours. Stack and count — group by user, host or IP to make outliers visible. Then correlate across sources — one event is noise, three aligned events are a story. Strong answers name the pivot: start from the alert entity and expand outward in time.',
    rubric: ['anomaly', 'baseline', 'failed login', 'foreign', 'unusual hours', 'count', 'correlate', 'pivot', 'outlier'],
  },
  {
    id: 'l1-siem-009',
    level: 'L1',
    track: 'siem',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Some Linux basics: what does grep do, why is chmod 777 dangerous, and where do Linux auth logs live?',
    goodAnswer:
      'Grep searches for text patterns inside files and log streams. Chmod 777 grants read, write and execute to everyone — extremely insecure, an open door. Authentication logs live in /var/log/auth.log on Debian and Ubuntu, or /var/log/secure on Red Hat and CentOS. Strong answers connect them: grep the auth log for failed password strings during a brute-force investigation.',
    rubric: ['grep', 'search', 'pattern', 'chmod 777', 'everyone', 'insecure', 'auth.log', 'secure', 'linux'],
  },

  /* ---------------- triage judgment ---------------- */
  {
    id: 'l1-triage-009',
    level: 'L1',
    track: 'triage',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Alert fundamentals first: define true positive and false positive for me. Then the classic — your SQL injection rule fires on a request for /products?id=3 OR 1=1, and fires again on /products?id=3. Which firing is the true positive, and what made the difference?',
    goodAnswer:
      'A true positive is an alert where the malicious activity is real and confirmed by evidence; a false positive is the rule firing on legitimate behavior. The OR 1=1 firing is the true positive — 1=1 is a classic SQLi tautology payload appended to a parameter, so the evidence says someone tested injection. The plain ?id=3 request is a normal shopper, a false positive. Strong answers say the rule alone never decides it — the payload in the parameter is the evidence.',
    rubric: ['true positive', 'false positive', 'evidence', 'malicious', 'legitimate', '1=1', 'payload', 'parameter', 'rule'],
  },
  {
    id: 'l1-triage-010',
    level: 'L1',
    track: 'triage',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'An alert just landed on your queue. Before you touch a single tool — what are you reading first, and what question are you trying to answer?',
    goodAnswer:
      'Read the alert itself first: which rule or detection fired and WHY — what condition it matched, on which host, user, process or traffic. The question to answer is “is this real?” — does the raw evidence behind the rule (the event, the log line, the file) actually support what the rule claims. Strong answers never skip straight to containment or dismissal: they validate the alert’s own evidence, then gather context (asset criticality, user history) before deciding.',
    rubric: ['alert', 'details', 'rule', 'why', 'matched', 'host', 'user', 'evidence', 'context', 'real'],
  },
  {
    id: 'l1-triage-001',
    level: 'L1',
    track: 'triage',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'You see an alert for a potentially malicious file on a user’s machine. Your next steps?',
    goodAnswer:
      'Check the file hash on VirusTotal to see if it is known-malicious. Use the EDR to isolate the host if warranted. Review the process tree to see whether the file executed or spawned anything. Escalate to Tier 2 if it is an active infection; if it was stopped pre-execution, clean and document. Strong answers always answer "did it execute?" before acting on the file itself.',
    rubric: ['hash', 'virustotal', 'edr', 'isolate', 'process tree', 'execute', 'escalate', 'tier 2', 'document'],
  },
  {
    id: 'l1-triage-002',
    level: 'L1',
    track: 'triage',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'A user complains their computer is suddenly running slowly. What could be causing it, and how would you investigate?',
    goodAnswer:
      'Causes range from a normal software update or heavy resource usage to cryptomining malware. Investigate with EDR or performance logs: look for CPU or RAM saturation at 90 to 100 percent with no heavy user application running, identify the process consuming it — a strange alphanumeric binary running from Temp is a red flag — check its network sockets for mining-pool ports like 3333 or 4444, and scan the machine. Strong answers treat it as resource hijacking until proven otherwise.',
    rubric: ['cpu', 'slow', 'cryptomin', 'process', 'temp', 'network', 'port', '3333', 'edr', 'scan'],
  },
  {
    id: 'l1-triage-003',
    level: 'L1',
    track: 'triage',
    difficulty: 'intermediate',
    source: 'playbook',
    prompt: 'Firewall logs show one external IP making many blocked connection attempts across different ports. What does this indicate, and what do you do?',
    goodAnswer:
      'Port scanning — reconnaissance knocking on every door to see which ones are open. Because the firewall is blocking, defence is holding; verify every action field says drop or deny — a single allow means they found an opening. Check the source against threat intel: known mass scanners like Shodan are background noise; targeted scanning is not. Blocklist the IP and log the telemetry. Strong answers check for low-and-slow scanning over broader windows.',
    rubric: ['port scan', 'recon', 'blocked', 'deny', 'allow', 'threat intel', 'shodan', 'blocklist', 'noise', 'slow'],
  },
  {
    id: 'l1-triage-004',
    level: 'L1',
    track: 'triage',
    difficulty: 'advanced',
    source: 'guide',
    prompt: 'You receive an alert for a brute-force attack against a user’s account. Walk me through your actions.',
    goodAnswer:
      'First check whether any attempt succeeded — failed attempts that stopped are a different animal from a success. Filter 4625 failures then 4624 successes from the same source IP. Look at the IP: impossible location, hosting provider, Tor exit? If failures only: block the source IP. If a success: disable the account, force a password reset, revoke sessions, and investigate what happened after login. Strong answers let the success-or-not answer drive the response severity.',
    rubric: ['4625', '4624', 'succeeded', 'source ip', 'location', 'block', 'disable', 'reset', 'revoke', 'session'],
  },
  {
    id: 'l1-triage-005',
    level: 'L1',
    track: 'triage',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'A user logs in from India, and ten minutes later another login from a different country. What does this mean and what do you check?',
    goodAnswer:
      'Classic impossible travel — no human flies between countries in ten minutes, so the password or session was stolen. Check the geolocation and time delta, profile the new IP — residential ISP versus VPN or Tor exit node — compare device IDs and user agents to spot a pass-the-cookie attack, and verify with the user out-of-band: they may legitimately be on a corporate VPN. Contain by revoking tokens and forcing credential rotation.',
    rubric: ['impossible travel', 'distance', 'time', 'vpn', 'tor', 'device', 'session cookie', 'user agent', 'verify', 'revoke'],
  },
  {
    id: 'l1-triage-006',
    level: 'L1',
    track: 'triage',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'An alert shows antivirus was turned off on a system. How do you investigate that?',
    goodAnswer:
      'AV disabling is a high-severity sign of an attacker clearing the road. Check event 5001 — real-time protection disabled — or 7040, the Defender service start type changed. Identify the actor: standard users cannot disable AV, so if a standard account did, that is privilege escalation too. Inspect the process tree immediately before the shutdown — what script or binary killed the service? Confirm with IT whether a maintenance window explains it; if not, assume compromise and isolate.',
    rubric: ['5001', '7040', 'defender', 'disabled', 'who', 'privilege', 'process tree', 'maintenance', 'isolate', 'assume compromise'],
  },
  {
    id: 'l1-triage-007',
    level: 'L1',
    track: 'triage',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Two alerts land at once: a Critical on a domain controller showing suspicious authentication, and a High ransomware canary trigger on a finance workstation. You are the only Tier 1 on shift. Which do you work first, and what happens to the other one?',
    goodAnswer:
      'The domain controller first — identity infrastructure has the largest blast radius, everything depends on it. But the canary is never parked silently: escalate it to Tier 2 immediately with a clear handoff note. Strong answers show parallel handling — dependency thinking, explicit escalation, and notifying the shift lead — not just severity arithmetic.',
    rubric: ['domain controller', 'first', 'blast radius', 'dependency', 'canary', 'escalate', 'tier 2', 'handoff', 'notify', 'parallel'],
  },
  {
    id: 'l1-triage-008',
    level: 'L1',
    track: 'triage',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Your queue has fourteen unclassified alerts and twenty minutes left in your shift. Three are Medium phishing reports from the same department. Walk me through your end-of-shift triage.',
    goodAnswer:
      'Sweep for unclassified Criticals and Highs first — those cannot wait. Batch-correlate the three same-department phishes into one investigation, not three. Whatever remains open gets written handover notes so the next analyst inherits context, not a mystery. Strong answers never say "stay late and do everything" — they prioritize by severity times impact and protect the handover.',
    rubric: ['critical', 'high', 'first', 'correlate', 'batch', 'same', 'handover', 'note', 'document', 'prioriti'],
  },

  /* ---------------- phishing ---------------- */
  {
    id: 'l1-phish-003',
    level: 'L1',
    track: 'phishing',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Let us start at the definition: what is phishing — and name the variants you will actually meet on the floor: spear phishing, whaling, smishing, vishing.',
    goodAnswer:
      'Phishing is a fraudulent message — usually email — masquerading as a trusted sender to steal credentials or deliver malware. Spear phishing targets a specific person or role with researched lures; whaling targets executives; smishing arrives by SMS; vishing by voice call. Strong answers add why the variants matter operationally: targeted variants survive generic mail filters, so detection leans on user reports and header analysis.',
    rubric: ['email', 'fraud', 'credential', 'malware', 'spear', 'target', 'whal', 'executive', 'smish', 'sms', 'vish', 'voice'],
  },
  {
    id: 'l1-phish-004',
    level: 'L1',
    track: 'phishing',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'A suspicious email is in front of you. Walk me through what you actually examine, in order — headers, sender, links, attachments.',
    goodAnswer:
      'Order matters. First the envelope: sender address versus display name, and the reply-to — mismatches are the oldest trick. Second the raw headers: SPF, DKIM, DMARC results and the received chain — did the mail really come from where it claims. Third the links: decode them, read the real domain behind the anchor text, spot look-alike domains. Fourth attachments: never open on a production machine — hash them, check VirusTotal, detonate in a sandbox. Then sweep the mail gateway for everyone else who received it. Strong answers name the order and the why behind it.',
    rubric: ['sender', 'reply-to', 'header', 'spf', 'dkim', 'dmarc', 'received', 'link', 'domain', 'look-alike', 'attachment', 'hash', 'sandbox', 'gateway'],
  },
  {
    id: 'l1-phish-001',
    level: 'L1',
    track: 'phishing',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'A user reports an email asking them to click a link and enter credentials. How do you handle it?',
    goodAnswer:
      'Extract headers and check SPF, DKIM and DMARC for spoofing. Detonate the link in a sandbox — Any.Run or urlscan.io — never on a corporate machine. Hash any attachment and check VirusTotal. Then find the blast radius: search the mail gateway for the sender domain and subject to see who else received it. Contain by blocking the domain, purging the mail, and resetting credentials for anyone who clicked.',
    rubric: ['header', 'spf', 'dmarc', 'sandbox', 'urlscan', 'hash', 'virustotal', 'blast radius', 'purge', 'reset'],
    probe: 'The user says they already clicked and entered their password — what changes?',
  },
  {
    id: 'l1-phish-002',
    level: 'L1',
    track: 'phishing',
    difficulty: 'advanced',
    source: 'playbook',
    prompt: 'A user says they clicked a suspicious link yesterday but "nothing happened". What now?',
    goodAnswer:
      'Nothing visible is not nothing — blank pages often mean a script ran silently. Pull proxy and DNS logs for their machine: did the click result in a successful connection, or was it blocked? Check for drive-by downloads in the EDR — files in Downloads or Temp, browsers spawning child processes like cmd.exe. If the URL was a fake login page, assume the password was typed: reset credentials and revoke sessions. Sandbox the URL to see what the user saw.',
    rubric: ['proxy', 'dns', 'logs', '200', 'blocked', 'edr', 'downloads', 'temp', 'child process', 'reset', 'sandbox'],
  },

  /* ---------------- malware ---------------- */
  {
    id: 'l1-mal-001',
    level: 'L1',
    track: 'malware',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What are the main types of malware, and what makes each one different?',
    goodAnswer:
      'Virus — malicious code hitching a ride on a legitimate file, needs human action to spread. Worm — self-replicates across network connections automatically. Trojan — disguised as legitimate software. Ransomware — encrypts data and demands payment. Strong answers add fileless malware — code running only in memory — and why signature tools struggle with it.',
    rubric: ['virus', 'file', 'worm', 'self-replicat', 'network', 'trojan', 'disguised', 'ransomware', 'encrypt', 'fileless'],
  },
  {
    id: 'l1-mal-002',
    level: 'L1',
    track: 'malware',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'Static versus dynamic malware analysis — what is the difference?',
    goodAnswer:
      'Static analysis examines the file without running it — hashes, strings, imports. Dynamic analysis executes it in an isolated sandbox and observes behaviour: what it touches, what it connects to. Strong answers know the trade-off: static is safe but blind to obfuscation; dynamic reveals actions but sophisticated malware can detect sandboxes and behave innocently.',
    rubric: ['static', 'without running', 'hash', 'strings', 'dynamic', 'execute', 'sandbox', 'observe', 'behavior', 'evasion'],
  },
  {
    id: 'l1-mal-003',
    level: 'L1',
    track: 'malware',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What are SQL injection and cross-site scripting, in plain terms?',
    goodAnswer:
      'SQL injection: malicious SQL commands input into a web field, like a login bar, tricking the backend database into revealing unauthorized data. Cross-site scripting: a malicious script injected into a trusted website, served to visitors’ browsers to steal sessions or redirect them. Both are OWASP Top 10 entries — strong answers name the defence: input validation and output encoding.',
    rubric: ['sql injection', 'database', 'input', 'query', 'xss', 'script', 'trusted site', 'browser', 'owasp', 'validation'],
  },
  {
    id: 'l1-mal-004',
    level: 'L1',
    track: 'malware',
    difficulty: 'advanced',
    source: 'guide',
    prompt: 'Files on a system are being renamed rapidly and becoming inaccessible. What is happening, and what do you do immediately?',
    goodAnswer:
      'Ransomware actively encrypting — a critical P1. Do not wait for approval: isolate the host from the network instantly — EDR isolation or pulling the cable — to stop lateral spread. Alert the incident response team. Identify the variant and entry point: look for file-rename spikes in EDR and vssadmin shadow-copy deletion in command-line logs. Recovery comes from clean offline or immutable backups.',
    rubric: ['ransomware', 'encrypt', 'isolate', 'immediately', 'edr', 'spread', 'vssadmin', 'shadow', 'backup', 'p1'],
  },

  /* ---------------- incident response ---------------- */
  {
    id: 'l1-ir-001',
    level: 'L1',
    track: 'ir',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'Walk me through the stages of the incident response lifecycle.',
    goodAnswer:
      'Preparation — tools, training, hardened systems. Detection and analysis — monitoring alerts, confirming real incidents. Containment, eradication and recovery — isolating affected machines, removing the threat, restoring clean systems. Post-incident activity — lessons learned so it does not happen again. Strong answers know containment comes before eradication: stop the bleeding, then remove the root cause.',
    rubric: ['preparation', 'detection', 'analysis', 'containment', 'eradication', 'recovery', 'post-incident', 'lessons'],
    probe: 'Give me the exact difference between containment and eradication, with one example of each.',
  },
  {
    id: 'l1-ir-002',
    level: 'L1',
    track: 'ir',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What is a playbook in a SOC, and why do we insist on them?',
    goodAnswer:
      'A step-by-step checklist telling the analyst exactly how to verify, investigate and handle a specific alert type — a phishing playbook, a malware playbook. We insist on them because they make quality uniform across shifts and skill levels, they speed up response under pressure, and they document the institutional memory of what worked. Strong answers mention updating playbooks after incidents — they are living documents.',
    rubric: ['playbook', 'checklist', 'step', 'verify', 'investigate', 'alert type', 'consistent', 'under pressure', 'update'],
  },
  {
    id: 'l1-ir-003',
    level: 'L1',
    track: 'ir',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'What are indicators of compromise? Give me four concrete examples.',
    goodAnswer:
      'Digital evidence proving a breach occurred: malicious file hashes — MD5, SHA-256; known bad IP addresses or domains; unusual outbound traffic patterns; unauthorized registry modifications. Strong answers split them into atomic indicators — hash, IP, domain — and computed behaviour — traffic anomalies — and note that atomic indicators age fast.',
    rubric: ['ioc', 'evidence', 'hash', 'sha256', 'ip', 'domain', 'outbound', 'traffic', 'registry', 'indicator'],
  },

  /* ---------------- behavioral ---------------- */
  {
    id: 'l1-beh-001',
    level: 'L1',
    track: 'behavioral',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'How do you stay up to date with the latest threats and trends?',
    goodAnswer:
      'A named, habitual routine: threat intelligence blogs like BleepingComputer and The Hacker News, podcasts like the CyberWire Daily, communities like r/cybersecurity — plus practising in ranges. Strong answers show they convert reading into skill: "I read about X, then I built the detection for X."',
    rubric: ['bleepingcomputer', 'hacker news', 'podcast', 'cyberwire', 'reddit', 'community', 'practice', 'habit', 'read'],
  },
  {
    id: 'l1-beh-002',
    level: 'L1',
    track: 'behavioral',
    difficulty: 'basic',
    source: 'guide',
    prompt: 'What do you do when you are not sure how to handle a situation on shift?',
    goodAnswer:
      'Research the internal documentation and knowledge base first. If the answer is not clear, document the initial findings — what was checked, what was found — and escalate to a senior analyst or Tier 2 for guidance. Strong answers never guess on a live incident: they bound the uncertainty in writing and hand it up with context.',
    rubric: ['documentation', 'knowledge base', 'research', 'document', 'findings', 'escalate', 'senior', 'tier 2', 'ask'],
  },
  {
    id: 'l1-beh-003',
    level: 'L1',
    track: 'behavioral',
    difficulty: 'intermediate',
    source: 'guide',
    prompt: 'How do you handle alert fatigue — and how do you handle high-pressure situations in general?',
    goodAnswer:
      'Alert fatigue: leverage automation for repetitive checks and work with engineering to tune out recurring false positives, keeping playbooks optimized. Pressure: rely on strict process — breathe, prioritize by risk level, stick to the playbook, keep the team updated with concise communication. Strong answers show process over adrenaline.',
    rubric: ['automation', 'tune', 'false positive', 'playbook', 'prioritize', 'risk', 'communicate', 'concise', 'process', 'team'],
  },
  {
    id: 'l1-beh-004',
    level: 'L1',
    track: 'behavioral',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Tell me about yourself and why you want to work in a SOC. You have sixty seconds.',
    goodAnswer:
      'A tight narrative: where they are coming from, the concrete pull toward detection and response — the thrill of the chase, protecting the business — and proof of self-direction: ranges, labs, certifications in progress. Strong answers close with the specific company angle: managed services focus, structured training roadmap, a career here — not just "I like computers".',
    rubric: ['background', 'interest', 'detection', 'response', 'practice', 'lab', 'certification', 'learn', 'career', 'company'],
  },
  {
    id: 'l1-siem-010',
    level: 'L1',
    track: 'siem',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'One of your SIEM rules generates 60 alerts a day and the analysts auto-close 59 of them. That rule is yours now. Walk me through how you tune it — and how you prove you did not just make it blind.',
    goodAnswer:
      'A tuning method with proof, not a guess: sample the closed alerts and read WHY they are false positives — a benign tool, a test account, an expected maintenance window; find the discriminating attribute that separates the benign cases from the malicious one you want — a specific process, hostname, user group or time window; tune NARROW — add the exception to the query or a threshold that keeps the attack pattern intact — never by raising the threshold until the rule is quiet; then measure: alert volume before and after, and a retro-hunt over the same past window to confirm the true positives still fire under the new logic; document the change with the evidence, and set a review date. The trap the panel is testing: a silent rule is not a working rule — proving you did not go blind is the whole job.',
    rubric: ['sample', 'false positive', 'discriminat', 'exception', 'threshold', 'retro', 'measure', 'volume', 'document', 'review', 'blind'],
  },
  {
    id: 'l1-ir-004',
    level: 'L1',
    track: 'ir',
    difficulty: 'advanced',
    source: 'field',
    prompt:
      'Mid-incident, a sysadmin proposes rebooting the compromised server "to kick the attacker out." You are the analyst running the ticket. What is your call, and what does that reboot cost the investigation?',
    goodAnswer:
      'The reboot destroys the volatile evidence the case runs on: the running process tree, active network connections, injected code in memory, loaded modules — all gone at the power cycle — and any persistence that SURVIVES the reboot means you just evicted nothing while tipping the attacker off. The call: propose the alternative that achieves the goal without burning evidence — network-isolate the host at the EDR or switch port, which cuts the attacker off while preserving the machine exactly as it is; capture what matters while it is live — memory image if the team has the capability, EDR keeps its telemetry; then hand the decision to the incident owner with the trade-off stated plainly — operational recovery versus evidence loss. Strong answers know their lane: the analyst advises with reasons, the incident owner decides — and they never just refuse; they offer the better option.',
    rubric: ['volatile', 'memory', 'process', 'connection', 'persistence', 'isolate', 'capture', 'owner', 'trade-off', 'evidence', 'alternative'],
  },

  /* ---------------- v39: field-tested classics (SOC interview question sets) ---------------- */

  /* foundations — general */
  {
    id: 'l1-found-010',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Quick warm-up: black hat, white hat, gray hat — define each, and tell me which one a SOC analyst actually fights every day.',
    goodAnswer:
      'Black hats enter systems without the owner’s permission and use vulnerabilities as entry points to deceive, steal or harm — criminals, the adversary. White hats — ethical hackers — are certified and authorized professionals who test and secure systems with consent; organizations and governments hire them precisely because attacks keep rising. Gray hats mix both: they find vulnerabilities without permission and usually without malicious intent, often reporting the issue to the owner, sometimes requesting a small fix fee — still illegal in most jurisdictions. The one a SOC analyst fights daily is the black hat; gray-hat disclosures are often how the vulnerabilities they exploit become public in the first place. Strong answers put authorization as the line separating legitimate security work from crime.',
    rubric: ['permission', 'authorized', 'ethical', 'malicious', 'consent', 'illegal', 'criminal', 'disclose'],
  },
  {
    id: 'l1-found-011',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'field',
    prompt: 'In one sentence each: what is the red team, what is the blue team — and where does purple fit?',
    goodAnswer:
      'Red team is the attacker side — offensive security that emulates real adversaries to find the gaps in systems and people. Blue team is the defender side — monitoring, detection, incident response, hardening. Purple is not a third team but the practice of red and blue working together: attacks feed new detections, detections get validated by attacks. Strong answers connect it to their own seat — the SOC floor is blue — and to the payoff: every red-team finding should end up as a new detection or control, not just a report.',
    rubric: ['offensive', 'attack', 'defensive', 'detect', 'respond', 'purple', 'detection', 'emulate', 'hardening'],
  },
  {
    id: 'l1-found-012',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'field',
    prompt: 'What is a security misconfiguration — and give me two you would expect to find in a real environment in your first week.',
    goodAnswer:
      'A security misconfiguration is a vulnerability caused by incomplete, incorrect or default configuration — the system works, but it works insecurely. First-week expectations: default credentials left on an appliance or service; a cloud storage bucket or database instance left publicly accessible; verbose error messages and stack traces shown to end users; unnecessary services, ports or sample applications enabled; directory listing turned on; debug endpoints exposed. It sits in the OWASP Top 10 precisely because it is everywhere and it is fixable. Strong answers name the systemic answer: hardening baselines — CIS benchmarks — plus configuration drift detection and a change process, because misconfiguration returns the week after you fix it.',
    rubric: ['default', 'credential', 'exposed', 'bucket', 'unnecessary', 'service', 'owasp', 'baseline', 'hardening', 'cis', 'drift'],
  },
  {
    id: 'l1-found-013',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'field',
    prompt: 'What does compliance mean in security — and is being compliant the same as being secure?',
    goodAnswer:
      'Compliance is operating in accordance with a set of standards or controls authorized by a government, an industry body or a contract — PCI DSS for card data, GDPR for personal data, ISO 27001, SOC 2 — proving conformance through audits and evidence. The honest answer the panel wants: compliant does not automatically mean secure — an audit proves the controls existed on audit day, while security is the continuous practice of actually reducing risk. Strong answers frame the relationship: compliance is the floor, security is the building — and the SOC feeds compliance daily with log retention, incident records and audit evidence, so the two reinforce rather than replace each other.',
    rubric: ['standard', 'regulation', 'gdpr', 'pci', 'iso', 'audit', 'floor', 'risk', 'evidence', 'continuous'],
  },
  {
    id: 'l1-found-014',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Explain AAA — the three As — and give me one example of each from an analyst’s day.',
    goodAnswer:
      'Authentication — proving who you are: the user presents login credentials that affirm their identity; the L1 sees it in 4624 events and VPN sign-ins. Authorization — what that identity may do once authenticated: group memberships, file permissions, admin rights; the L1 meets it in access-denied events and privilege-escalation alerts. Accounting — tracking what they actually did while logged in: session duration, data sent and received, IP address, URIs and services accessed — the audit trail the L1 lives in every shift. Strong answers tie the chain together as an investigation method: the AAA sequence is how you move from “someone logged in” to “who, what were they allowed to touch, and what did they touch”.',
    rubric: ['authentication', 'authorization', 'accounting', 'credentials', 'mfa', 'permission', 'audit', '4624', 'session'],
  },
  {
    id: 'l1-found-015',
    level: 'L1',
    track: 'foundations',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Explain two-factor authentication to me like I am your least technical stakeholder — then tell me why it still gets beaten.',
    goodAnswer:
      'For the stakeholder: the password is something you know; the second factor is something you have or are — a code from an app, a push approval, a hardware key, your fingerprint. Enter the username and password, then instead of immediate access, one more piece of proof is required — so a thief with a stolen password still cannot get in. Why it still gets beaten: MFA fatigue — spamming push approvals until someone taps accept; SIM swapping to intercept SMS codes; adversary-in-the-middle proxies that steal the session cookie after MFA completes; and helpdesk social engineering that resets the factor itself. Strong answers finish with the mitigations — number matching, hardware keys, conditional access, phishing-resistant factors — because “we have MFA” is not a defense strategy.',
    rubric: ['something you know', 'something you have', 'push', 'fatigue', 'sim', 'session', 'phishing', 'number matching', 'hardware key'],
  },
  {
    id: 'l1-gen-mitreattack',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What is MITRE ATT&CK — and how does an L1 analyst actually use it on shift, not in a slide deck?',
    goodAnswer:
      'MITRE ATT&CK is a globally accessible knowledge base of adversary tactics and techniques built from real-world observations — tactics are the WHY (initial access, persistence, credential access), techniques are the HOW, each with sub-techniques, procedure examples and detection guidance. It underpins threat models and methodologies across private sector and government. On shift: it gives alerts a common language — tag the case T1566 phishing instead of vague prose; it tells you what to look for NEXT — the technique you just found sits in a chain with known neighbours; and your SIEM rules cite techniques, so when one fires you can pull that technique’s detection advice and data sources. Strong answers distinguish tactics from techniques and mention coverage: ATT&CK is how a SOC measures what it can and cannot see.',
    rubric: ['tactic', 'technique', 'knowledge base', 'adversary', 'initial access', 'persistence', 'map', 'tag', 'detection', 'coverage'],
  },
  {
    id: 'l1-gen-killchain',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Walk me through the Cyber Kill Chain — name the stages — and tell me where a SOC actually breaks it.',
    goodAnswer:
      'Lockheed Martin’s intelligence-driven defense model, seven stages: reconnaissance — the attacker studies the target; weaponization — pairing exploit with payload into a deliverable; delivery — the phishing email, the watering hole, the USB; exploitation — the code executes on the target; installation — malware establishes persistence; command and control — the implant opens its channel; actions on objective — exfiltration, encryption, destruction. The theory: break it early — delivery is the last stage where the attacker has spent everything and gained nothing, so email security, proxies and user reporting are high-leverage. Operationally the SOC most often breaks it at installation and C2 — persistence artifacts and beaconing — because that is where telemetry is strongest. Strong answers know the model’s limits: it assumes a malware-centric intrusion and under-covers identity attacks like token theft — which is exactly why ATT&CK exists alongside it.',
    rubric: ['reconnaissance', 'weaponization', 'delivery', 'exploitation', 'installation', 'command', 'objective', 'break', 'early', 'detection'],
  },
  {
    id: 'l1-found-016',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'You already know what an IOC is. So what is an IOA — and which one burns out faster in a real hunt?',
    goodAnswer:
      'An indicator of compromise is forensic evidence of a potential intrusion that already happened — a hash, an IP, a domain, a registry key — actionable for retro-hunts and blocklists, and shareable with the community. An indicator of attack demonstrates the INTENTION behind an attack and the techniques used to accomplish the objective — the behavior is what matters, not the specific malware arming it: a process injecting into another, a scheduled task created by an Office application, a burst of failed logons followed by one success. IOAs age far better: hashes and IPs rotate in hours while the technique works unchanged next month with new infrastructure. Strong answers land the engineering point: IOCs feed blocklists and retro-hunts; IOAs become the detections that survive indicator churn.',
    rubric: ['forensic', 'evidence', 'intent', 'technique', 'behavior', 'age', 'rotate', 'detection', 'blocklist', 'hunt'],
  },

  /* networking */
  {
    id: 'l1-net-011',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'field',
    prompt: 'What is port scanning, why does it set off alarms — and when is the same traffic completely normal?',
    goodAnswer:
      'Port scanning is determining which ports on a host are open and could be sending or receiving data — sending packets to specific ports and analyzing the responses to map services and find vulnerabilities. It alarms because a sweep across many ports and hosts is reconnaissance: the attacker is drawing your attack surface before touching anything. But the identical pattern is normal from the right sources — your own vulnerability scanners, asset inventory and monitoring tools on their schedule. The analyst’s job is exactly that discrimination: check the source first — a known scanner host on its window is a benign true positive; the same pattern from an unknown internal box is an insider or a compromised host. Strong answers name nmap as the classic tool and know scan types leave different fingerprints in the logs.',
    rubric: ['open', 'ports', 'reconnaissance', 'syn', 'nmap', 'source', 'scanner', 'benign', 'internal', 'service'],
  },
  {
    id: 'l1-net-012',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'field',
    prompt: 'What does ARP do, in plain words — and what does ARP spoofing hand the attacker?',
    goodAnswer:
      'ARP — Address Resolution Protocol — discovers the layer 2 MAC address that belongs to an IP address: a host broadcasts “who has this IP?”, the owner answers with its MAC, and traffic knows where to go on the local network. ARP spoofing — poisoning — is answering that broadcast with the attacker’s own MAC for an IP that is not theirs: traffic flows through the attacker, enabling man-in-the-middle sniffing, session hijacking and denial of service on the local segment. Defenses: dynamic ARP inspection and port security on switches, 802.1X for access control. Strong answers know ARP only operates inside the local broadcast domain — you will not see it across routed links, so those alerts come from switch and NAC telemetry, not the perimeter firewall.',
    rubric: ['ip', 'mac', 'broadcast', 'layer 2', 'spoof', 'poison', 'man-in-the-middle', 'dynamic arp inspection', 'local'],
  },
  {
    id: 'l1-net-013',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'field',
    prompt: 'What is DHCP for — and name one security event around DHCP an analyst actually cares about.',
    goodAnswer:
      'DHCP — Dynamic Host Configuration Protocol — automatically assigns IP addresses and communication parameters to devices on an IP network: the client broadcasts a discover, a server offers an address with lease, gateway and DNS, the client requests and the server acknowledges. Security angles: a rogue DHCP server answering faster than the real one and steering clients through an attacker — DHCP snooping on switches is the control; starvation attacks exhausting the pool for denial of service; and the most useful one for the SOC — lease records tie an IP to a MAC and hostname at a point in time, which is exactly how you resolve “which machine was 10.2.4.17 last night” mid-investigation. Strong answers treat DHCP logs as a daily pivot artifact, not plumbing.',
    rubric: ['assign', 'lease', 'discover', 'offer', 'rogue', 'snooping', 'starvation', 'log', 'ip', 'mac', 'pivot'],
  },
  {
    id: 'l1-net-014',
    level: 'L1',
    track: 'networking',
    difficulty: 'basic',
    source: 'field',
    prompt: 'HIDS versus NIDS — where does each sit, what does each see, and why would you want both?',
    goodAnswer:
      'A HIDS — Host Intrusion Detection System — is located on each host and watches that machine: file integrity, registry changes, process and local log activity. It sees traffic after decryption and knows the host context, but it can be tampered with if the host falls. A NIDS — Network Intrusion Detection System — is located in the network, on a span port or inline, watching traffic as it flows: it sees everything crossing its segment and is invisible and hard to disable from the endpoint, but encrypted content is opaque and per-host context is lost. You want both because each is blind where the other sees: HIDS catches what never crosses the network, NIDS catches the host no agent is installed on. Strong answers name examples — Wazuh or OSSEC for HIDS; Snort, Suricata or Zeek for NIDS.',
    rubric: ['host', 'file integrity', 'agent', 'network', 'span', 'encrypted', 'tamper', 'snort', 'suricata', 'zeek', 'both'],
  },
  {
    id: 'l1-net-015',
    level: 'L1',
    track: 'networking',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Name the four layers of the TCP/IP model and how they map onto OSI — and tell me which mapping matters at your console.',
    goodAnswer:
      'TCP/IP four layers: network access — physical and data link, Ethernet and MAC, mapping to OSI layers 1-2; internet — IP addressing and routing, OSI layer 3; transport — TCP and UDP, OSI layer 4; application — everything from session upward — HTTP, DNS, TLS — OSI layers 5-7. The mappings that matter at the console: firewall rules and flow logs live at internet/transport — IPs and ports; WAFs and proxy logs are application-layer; and a device that only sees layers 3-4 cannot stop an application-layer attack riding inside allowed traffic — that is why a WAF exists next to the firewall. Strong answers use the model diagnostically — “connection succeeds but the app fails” means the problem is above transport — and know practitioners argue in TCP/IP while courses argue in OSI.',
    rubric: ['network access', 'internet', 'transport', 'application', 'ip', 'tcp', 'http', 'waf', 'proxy', 'layer'],
  },
  {
    id: 'l1-net-016',
    level: 'L1',
    track: 'networking',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'How does a man-in-the-middle attack actually happen on a modern network — and what genuinely stops it?',
    goodAnswer:
      'The attacker positions themselves between victim and destination: ARP spoofing on the local segment, a rogue access point or evil twin, DNS spoofing steering the victim, or an adversary-in-the-middle phishing proxy on the internet side. What they harvest is credentials, session cookies and everything that crosses unencrypted or that they can intercept post-MFA. What genuinely stops it: TLS everywhere WITH certificate validation — the attacker cannot read or alter an encrypted, verified channel without a trusted certificate; HSTS so downgrade tricks fail; certificate pinning or mutual TLS for high-value internal traffic; and on the access side — 802.1X, dynamic ARP inspection and DHCP snooping to keep them off the wire in the first place. Strong answers say the key word precisely: encryption and verification — not just “HTTPS”, because the MFA session cookie is exactly what the proxy is after.',
    rubric: ['arp', 'rogue', 'dns', 'proxy', 'tls', 'certificate', 'hsts', '802.1x', 'encryption', 'session'],
  },

  /* web application security (v39 track) */
  {
    id: 'l1-web-001',
    level: 'L1',
    track: 'webapp',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Rapid fire: the HTTP response code classes — then two specific codes you would care about in an investigation.',
    goodAnswer:
      '1xx informational, 2xx success, 3xx redirection, 4xx client-side error, 5xx server-side error — and 404 specifically means the server cannot find the requested resource. Investigation picks: 401 versus 403 — unauthorized versus forbidden — tells you whether credentials were missing or valid-but-insufficient, the difference between a brute force in progress and someone who IS authenticated poking where they should not; 301/302 redirects — phishing chains almost always bounce through redirects before the credential-harvest page; and a sweep of 404s from one source is scanning. Strong answers volunteer the habit: status codes in proxy and web logs are free signal — read them before opening any tool.',
    rubric: ['informational', 'success', 'redirection', 'client', 'server', '401', '403', 'redirect', '404', 'scan'],
  },
  {
    id: 'l1-web-002',
    level: 'L1',
    track: 'webapp',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What is the OWASP Top 10 — and name three entries you have actually seen alerts for.',
    goodAnswer:
      'The OWASP Top 10 is a standard awareness document — a broad consensus about the most critical security risks to web applications, refreshed on a cycle; it is a communication and prioritization tool for developers and defenders, not a certification checklist. Entries a SOC actually sees: injection — SQLi strings in web logs; broken access control — the IDOR case when a user pulls another tenant’s record, number one on the 2021 list; security misconfiguration — exposed admin panels and verbose errors; vulnerable and outdated components — the CVE alert against a web framework. Strong answers connect entries to concrete detections: each one maps to signatures and patterns in proxy, WAF and application logs, which is what makes the document operational rather than academic.',
    rubric: ['awareness', 'web application', 'risk', 'injection', 'access control', 'idor', 'misconfiguration', 'outdated', 'cve', 'detection'],
  },
  {
    id: 'l1-web-003',
    level: 'L1',
    track: 'webapp',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Explain the SQL injection types — in-band, blind, out-of-band — then tell me how the application team should have prevented it.',
    goodAnswer:
      'SQL injection is unsanitized user data being executed inside SQL queries. In-band — classical — the query and its result travel the same channel: error-based and UNION-based, easiest to exploit and easiest to see. Inferential — blind — the reply carries no visible data; the attacker asks true/false questions and reads content changes or delays: boolean-based and time-based blind. Out-of-band — the result comes back over a different channel, typically DNS or HTTP callbacks from the database server, when the direct channel is throttled. Prevention, strongest first: parameterized queries and prepared statements — user input is data, never executable SQL; correct ORM usage; allow-list input validation; least-privilege database accounts so a successful injection cannot drop tables or read other schemas; WAF as a speed bump, never the fix. Strong answers know to check ALL user-controlled input — headers and cookies included — and to hunt for the payload grammar: quote characters, UNION SELECT, sleep().',
    rubric: ['in-band', 'union', 'blind', 'boolean', 'time-based', 'out-of-band', 'dns', 'parameterized', 'prepared', 'least-privilege', 'waf'],
  },
  {
    id: 'l1-web-004',
    level: 'L1',
    track: 'webapp',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Cross-site scripting — explain the three types, and tell me which one is the worst to clean up after.',
    goodAnswer:
      'XSS is malicious script injected into otherwise benign, trusted websites, executing in the victim’s browser. Reflected — non-persistent — the payload rides inside the request itself, usually a crafted link, and fires when the victim clicks; the most common. Stored — persistent — the payload is permanently uploaded to the application — a comment field, a profile name — and served to every visitor; the most dangerous of the three because it fires on its own, reaches admins, and survives until someone cleans the data. DOM-based — the payload never touches the server; client-side JavaScript reads attacker-controlled DOM data — a URL fragment — and writes it back unsafely, so server logs may show nothing at all. Prevention: output encoding per context, input validation, Content-Security-Policy as backstop, frameworks that auto-escape — plus HttpOnly cookies, because the prize is the session. Strong answers know cleanup for stored XSS is a data problem: every injected record, every cached page.',
    rubric: ['reflected', 'stored', 'dom', 'persistent', 'payload', 'server', 'encoding', 'csp', 'httponly', 'escape'],
  },
  {
    id: 'l1-web-005',
    level: 'L1',
    track: 'webapp',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What is IDOR, what does it have to do with the top of the OWASP list — and what would an IDOR case look like in your logs?',
    goodAnswer:
      'Insecure Direct Object Reference is a vulnerability caused by a missing or improper authorization mechanism: the application exposes an internal object — /invoices/1042 — and trusts the user-supplied identifier without checking it belongs to the caller; change the number, read someone else’s data. It sits under broken access control — number one in the OWASP 2021 list — precisely because authorization failures are everywhere and scanners barely find them. In the logs it looks deceptively quiet: one authenticated user, normal requests, normal 200s — the tell is the pattern: sequential object IDs, a trail of 403s on the objects they were denied, one account touching a volume or range of records no legitimate user would. Prevention is server-side authorization per object, unguessable identifiers as a speed bump, and access-control tests in CI. Strong answers know the response: enumerate everything that account touched, then notify data owners.',
    rubric: ['object', 'reference', 'authorization', 'access control', 'idor', 'sequential', '403', 'pattern', 'enumerate', 'owasp'],
  },
  {
    id: 'l1-web-006',
    level: 'L1',
    track: 'webapp',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'LFI versus RFI — what is the difference, and what does each one hand the attacker?',
    goodAnswer:
      'Both are file-inclusion flaws: the application includes a file based on user input without sanitizing it. LFI — local file inclusion — the included file is on the SAME web server hosting the application: dot-dot-slash traversals to /etc/passwd is the classic; with log poisoning or session tricks an attacker escalates LFI to code execution on the box. RFI — remote file inclusion — the file comes from a DIFFERENT server the attacker controls: the application downloads and executes their script directly — usually worse, an immediate foothold, and modern PHP defaults largely kill it. Detection in web logs: traversal sequences and encoded variants, /etc/passwd or boot.ini strings in parameters, external URLs sitting in file parameters. Prevention: allow-lists of includable files, never passing filesystem paths through user input, WAF rules as an extra layer. Strong answers give the one-liner: LFI reads your disk, RFI imports theirs.',
    rubric: ['local', 'remote', 'include', 'traversal', 'etc/passwd', 'log poisoning', 'code execution', 'allow-list', 'waf', 'sanitize'],
  },
  {
    id: 'l1-web-007',
    level: 'L1',
    track: 'webapp',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Explain CSRF — how does an attacker force a victim into an unwanted action, and what kills the attack?',
    goodAnswer:
      'Cross-Site Request Forgery forces an end user to execute unwanted actions on a web application they are currently authenticated to: the attacker tricks the browser — a hidden form, an img tag pointed at a transfer URL, a link sent by email or chat — into sending a state-changing request, and the browser helpfully attaches the session cookie; the server sees a valid session and executes it. A normal user loses funds or an email address; an admin account compromises the whole application. What kills it: anti-CSRF tokens — a per-session random value the attacker cannot read, required on every state-changing request; SameSite cookies — lax or strict — so cross-site requests do not carry the cookie at all; re-authentication for sensitive actions. Strong answers separate it from XSS: CSRF abuses the site’s trust in the browser’s cookie, XSS abuses the user’s trust in the site — and note CSRF only matters where actions change state.',
    rubric: ['forgery', 'authenticated', 'cookie', 'state-changing', 'token', 'samesite', 're-auth', 'hidden', 'xss', 'trust'],
  },

  /* cryptography (v39 track) */
  {
    id: 'l1-cry-001',
    level: 'L1',
    track: 'crypto',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Encoding, hashing, encryption — three words people mix up constantly. Give me the clean definition of each with one example.',
    goodAnswer:
      'Encoding converts data into a desired format for exchange between different systems — no security intent, no key, trivially reversible: Base64, URL encoding. Hashing is a one-way function producing a fixed-length digest — the original cannot be retrieved from the hash by any means — used for integrity: any change to the input is noticed, SHA-256. Encryption is two-way and keyed: plaintext to ciphertext and back only with the correct key — used for confidentiality: AES, RSA. The analyst’s daily use: logs full of Base64 are NOT encrypted — decode and read, do not open a ticket; password dumps full of hashes need cracking, not decrypting. Strong answers land the one-liners: encoding is for transport, hashing is for integrity, encryption is for confidentiality.',
    rubric: ['encoding', 'base64', 'reversible', 'no key', 'hash', 'one-way', 'digest', 'integrity', 'encrypt', 'key', 'confidentiality'],
  },
  {
    id: 'l1-cry-002',
    level: 'L1',
    track: 'crypto',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Hashing or encryption for storing passwords — which one, and why is the other one wrong?',
    goodAnswer:
      'Hashing — specifically salted, deliberately slow, password-specific hashing: bcrypt, scrypt or Argon2. The reasoning: hashing is one-way — the server never needs the password back, only to compare the digest of what you typed; encryption is two-way — store passwords encrypted and whoever holds the key can decrypt every password at once, and that key has to live somewhere. And not all hashing qualifies: fast digests like MD5 and SHA-1 are wrong for passwords because GPUs try billions of guesses per second — the password-specific algorithms are engineered slow and memory-hard. Strong answers add the salt: a unique random value per password so identical passwords produce different hashes — and know where that conversation goes next: rainbow tables.',
    rubric: ['hash', 'one-way', 'bcrypt', 'argon2', 'encrypt', 'key', 'md5', 'slow', 'salt', 'rainbow'],
  },
  {
    id: 'l1-cry-003',
    level: 'L1',
    track: 'crypto',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What exactly does a salt do for a stored password hash — and which attack dies because of it?',
    goodAnswer:
      'A salt is a random value added to the password before hashing, stored alongside the digest. It forces uniqueness — two users with the same password end up with completely different hashes — increases complexity without increasing user requirements, and kills the precomputed-attack economy: rainbow tables are built for UNSALTED hashes, and with a per-password salt the attacker must brute-force every hash individually instead of doing a table lookup. It also stops cross-system correlation — the same password reused on two services produces different hashes, so the salt leaks nothing about password reuse. What it does NOT do: slow per-guess cracking — that is the algorithm’s job, bcrypt or Argon2. Strong answers know salts are not secrets — they are stored in the clear — and that a pepper is the separate, secret additive kept outside the database.',
    rubric: ['random', 'unique', 'same password', 'rainbow', 'precomputed', 'brute force', 'lookup', 'bcrypt', 'argon2', 'pepper'],
  },

  /* malware analysis */
  {
    id: 'l1-mal-005',
    level: 'L1',
    track: 'malware',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Name the places malware achieves persistence on Windows — at least four — and tell me which events watch them.',
    goodAnswer:
      'The classics: Run and RunOnce registry keys — HKCU and HKLM — watched by Sysmon 12-14 registry events; the Task Scheduler — task creation is event 4698 with the Sysmon process event on the task host; services — new or modified services — event 7045 for service install and 4697; the startup folders; and the stealth tier — WMI event subscriptions, Sysmon 19-21, plus malicious service DLLs and profile scripts. The triage value: persistence is where the attacker plans to RETURN, so cleanup means enumerating every autorun location — Sysmon plus Autoruns — not just the one you found. Strong answers close the loop: removing the implant but leaving the persistence is how you meet the same attacker tomorrow.',
    rubric: ['run key', 'scheduled task', '4698', '7045', 'service', 'wmi', 'sysmon', 'startup', 'autoruns', 'return'],
  },

  /* event log analysis (windows & AD) */
  {
    id: 'l1-win-007',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Which event logs does Windows give you by default — and which one do you live in as an analyst?',
    goodAnswer:
      'Out of the box: Security — the one you live in: logons, logoffs, privilege use, object access, policy changes, the whole 46xx family; Application — crashes, errors, installer events; System — driver, service and boot events including the 7045 new-service event; plus Setup and Forwarded Events, and on domain controllers the Directory Service and DNS Server logs. The force multiplier is Sysmon when the team installed it — process creation with full command lines, network connections, image loads — into its own log. Strong answers know the operational catches: 4688 process auditing and advanced audit policy must be turned ON, log size and retention are real constraints, and forwarders ship everything to the SIEM because a host that wipes its local Security log keeps nothing.',
    rubric: ['security', 'application', 'system', '4688', '7045', 'sysmon', 'retention', 'forward', 'siem', 'audit'],
  },
  {
    id: 'l1-win-008',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Logon forensics, rapid fire: which event ID for successful logons, which for failures — and which logon type says RDP?',
    goodAnswer:
      '4624 is the successful logon, 4625 the failed logon — both in the Security log, both carrying the logon type field that decides what kind of access this was. Logon type 10 is RemoteInteractive — the RDP session; type 2 is interactive at the console; type 3 is network — file shares and the classic pass-the-hash signature; type 5 is service; type 7 unlock; type 9 NewCredentials like runas. So the cliché is exactly right: an RDP logon is detected with event 4624 and logon type 10. Strong answers round it out: 4634 and 4647 for logoffs, 4648 logon-with-explicit-credentials for lateral-movement sweeps — and the 4625 sub-status: C0000064 means the user does not exist, which is user enumeration, a different problem from wrong passwords.',
    rubric: ['4624', '4625', 'logon type', '10', 'rdp', 'type 3', 'network', '4634', '4648', 'sub-status'],
  },

  /* endpoint products (siem & tooling) */
  {
    id: 'l1-siem-011',
    level: 'L1',
    track: 'siem',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Sketch the endpoint security landscape for me — antivirus, EDR, XDR, DLP — what does each one actually do?',
    goodAnswer:
      'Antivirus — signature and heuristic file verdicts: it knows a bad file and stops it; legacy but real. EDR — Endpoint Detection and Response — endpoint telemetry of process trees, files, registry and network activity plus the response actions: isolate the host, kill the process; it is the SOC’s hands on the machine. XDR — Extended Detection and Response — EDR’s telemetry fused with email, identity, cloud and network, correlating across domains to catch what endpoint-only vision misses: the phish that was clicked, the token that was used, the cloud resource that was touched. DLP — Data Loss Prevention — watches sensitive data leaving by USB, mail or cloud upload and blocks it by policy. Strong answers place them in the SOC flow: AV is the tripwire, EDR is the investigation workbench, XDR is the correlation layer, DLP guards the crown jewels.',
    rubric: ['antivirus', 'signature', 'edr', 'telemetry', 'isolate', 'xdr', 'correlat', 'email', 'identity', 'dlp', 'data'],
  },

  /* threat intelligence (v39 track) */
  {
    id: 'l1-intel-004',
    level: 'L1',
    track: 'intel',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'Warm-up: where does threat intelligence actually COME from? Name the sources and platforms you would lean on during a shift.',
    goodAnswer:
      'Free platforms first — AlienVault OTX, IBM X-Force Exchange, Cisco Talos, VirusTotal — for indicator lookups and enrichment. Vendor and community sources: Microsoft and vendor threat blogs, The Hacker News, Malwarebytes Labs, HackRead for the daily picture; ISAC feeds for your sector; and the SIEM plus your own incident history — your best intel is what already hit you. A TIP — threat intelligence platform — aggregates and deduplicates the feeds into indicators your tools can consume. Strong answers separate the lookup platforms from the news flow, and say which one they would check FIRST on a suspicious hash.',
    rubric: ['virustotal', 'otx', 'x-force', 'talos', 'feed', 'blog', 'isac', 'tip', 'aggregat', 'indicator', 'enrich'],
  },
  {
    id: 'l1-intel-005',
    level: 'L1',
    track: 'intel',
    difficulty: 'basic',
    source: 'field',
    prompt:
      'IOC versus IOA — what is the difference, and which one can stop an attack while it is still happening?',
    goodAnswer:
      'An IOC — indicator of compromise — is evidence that something ALREADY happened: a file hash, a malicious domain, a registry key, a C2 IP. You hunt it to find blast radius; it is reactive by nature. An IOA — indicator of attack — is the behavior of an attack IN PROGRESS: the sequence of steps, like a macro spawning PowerShell that reaches the internet, or a process dumping LSASS. IOAs are proactive — catch the behavior and you block the attack before the artifacts exist. Strong answers give one concrete example of each and land the punchline: IOCs tell you you were hit, IOAs let you stop the hit.',
    rubric: ['indicator of compromise', 'ioc', 'ioa', 'indicator of attack', 'behavior', 'already', 'in progress', 'reactive', 'proactive', 'hash', 'domain'],
  },
  {
    id: 'l1-intel-001',
    level: 'L1',
    track: 'intel',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'What is cyber threat intelligence — and what makes intel actually usable on a SOC floor instead of a report nobody reads?',
    goodAnswer:
      'Threat intelligence is the analysis of data using tools and techniques to produce meaningful information about existing or emerging threats targeting the organization — who attacks, how, with what infrastructure and intent — so decisions get faster, more informed, and the posture moves from reactive to proactive. Usable intel is specific to YOUR stack and YOUR adversaries, arrives with context — actor, motive, confidence, indicators, detection advice — and lands where it can be acted on: IOCs into the SIEM and the TIP, TTPs into hunts and detections, strategic risk into leadership briefings. Strong answers know the consumer split: L1 consumes indicators and alert context, engineers consume detections, leadership consumes risk — and intel that nobody operationalized is just journalism.',
    rubric: ['analysis', 'threat', 'decision', 'context', 'ioc', 'ttp', 'siem', 'detection', 'leadership', 'operational'],
  },
  {
    id: 'l1-intel-002',
    level: 'L1',
    track: 'intel',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Have you heard of STIX and TAXII? Tell me what problem each one solves — and name a platform built around them.',
    goodAnswer:
      'STIX — Structured Threat Information eXpression — is the FORMAT: a standard, machine-readable way to describe indicators, observables, attack patterns and their relationships, so tools exchange intel without losing meaning in translation. TAXII — Trusted Automated eXchange of Intelligence Information — is the TRANSPORT: the service and message protocol — collections, feeds, push and pull — for requesting and delivering that STIX content. Together they solve sharing at machine speed between organizations, ISACs and vendors, instead of PDF reports retyped by hand. Platforms — TIPs, threat intelligence platforms — aggregate the feeds, deduplicate, score and push enriched indicators to the SIEM: MISP, Anomali ThreatStream, IBM X-Force Exchange, Cisco Talos, AlienVault OTX. Strong answers know their own contact point: the TIP is where the enrichment data behind their alerts comes from.',
    rubric: ['stix', 'taxii', 'format', 'transport', 'machine-readable', 'share', 'misp', 'anomali', 'x-force', 'talos', 'tip'],
  },
  {
    id: 'l1-intel-003',
    level: 'L1',
    track: 'intel',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Threat intelligence comes in flavors — strategic, operational, tactical, technical. Tell me who eats each one.',
    goodAnswer:
      'Strategic — the who and why: threat landscapes, actor motivations, geopolitical drivers, risk trends — for executives and boards, non-technical language. Operational — the who and how of specific campaigns: actor groups, their infrastructure, targeting patterns — for incident commanders and security managers deciding where to spend defense. Tactical — adversary TTPs: the techniques an actor uses, mapped to ATT&CK — for detection engineers and hunters building the detections. Technical — the atomic specifics: hashes, IPs, domains, URLs, malware configs — for the SOC floor and automated tooling, fastest to age out. Strong answers order them by shelf life: technical indicators rot in days, TTPs last months, strategic understanding lasts years — and a mature program serves all four to the right consumer.',
    rubric: ['strategic', 'operational', 'tactical', 'technical', 'ttp', 'ioc', 'executive', 'detection', 'shelf life', 'consumer'],
  },

  /* behavioral (pre-preparing classics) */
  {
    id: 'l1-beh-005',
    level: 'L1',
    track: 'behavioral',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Do you know any programming or scripting language — and where would it actually help you as an analyst?',
    goodAnswer:
      'Honest level first, then the concrete SOC uses: Python for log parsing, indicator extraction and automation — pulling from VirusTotal or the SIEM API, bulk-decoding artifacts; PowerShell for Windows — it IS the language of the endpoint you investigate, reading event logs and living the same commands attackers abuse; SQL for SIEM queries; bash for Linux triage. The senior move: knowing the languages means you can READ attacker scripts — a candidate who skims a malicious PowerShell or JavaScript dropper and says what it does is worth two who cannot. Strong answers name a real task they scripted, not just the language name — and “basic understanding is a plus” is exactly how they frame their level honestly.',
    rubric: ['python', 'powershell', 'sql', 'bash', 'parse', 'log', 'api', 'automate', 'script', 'attacker'],
  },
  {
    id: 'l1-beh-006',
    level: 'L1',
    track: 'behavioral',
    difficulty: 'basic',
    source: 'field',
    prompt: 'Do you have a project we can look at — a home lab, a write-up, a detection you built? Present it in two minutes.',
    goodAnswer:
      'A two-minute story with structure: the WHY — what threat or gap it addresses; the WHAT — the lab, the tooling, the architecture in one diagram; the PROOF — what it produced: a detection that fired, a write-up published, a certification artifact, a CTF placement; the LEARNING — what they would do differently now. A home lab with SIEM plus EDR plus attack simulation beats a stock certificate because it shows initiative and hands-on depth. Strong answers bring the artifacts — a GitHub repo, a blog post, screenshots — and tie the project back to the job: “I built the lateral-movement detection because I kept reading about it and wanted to see it in real logs.” Prepared, specific, honest about scope — that is the whole answer.',
    rubric: ['project', 'lab', 'why', 'detection', 'write-up', 'github', 'proof', 'learning', 'hands-on', 'initiative'],
  },
  {
    id: 'l1-2026-001',
    level: 'L1',
    track: 'phishing',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'A user calls the help desk admitting they pasted a PowerShell command from a fake "verify you are human" browser CAPTCHA into the Windows Run dialog (ClickFix). Nothing downloaded an attachment through the mail gateway. What is your Tier-1 triage assessment and immediate action order?',
    goodAnswer:
      'Treat it as delivery-stage compromise even with zero email attachment: ClickFix is fileless user-executed delivery (T1204.004 style paste-and-run) that often launches infostealers targeting every browser password, session cookie, and token on the host. Immediate order: isolate the endpoint via EDR to halt staging/C2, pull process/PowerShell Script Block logs (Event 4104 in PowerShell/Operational, Sysmon 1/3/11/22, RunMRU) to see what ran, and treat every browser identity on that box as exposed — revoke sessions and refresh tokens BEFORE resetting passwords, then scope the next 48-72 hour identity window for sign-in anomalies, OAuth consents, inbox rules, and MFA registrations.',
    rubric: ['clickfix', 'fileless', 'isolate', 'edr', 'infostealer', 'cookie', 'session', 'revoke', 'password', '4104', 'oauth', '48'],
    probe: 'The EDR scan on that workstation comes back clean two minutes later. Do you skip revoking the user cloud sessions?',
  },
  {
    id: 'l1-2026-002',
    level: 'L1',
    track: 'phishing',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'A phishing PDF containing a QR code (quishing) passed the secure email gateway clean, and the user admits scanning it on their personal phone and typing their password. How do you explain the gateway miss and document the phone gap honestly?',
    goodAnswer:
      'The destination URL lives inside a rendered image rather than message text or an href, so URL rewriting, link inspection, and mail-gateway sandboxing had nothing to extract or detonate. Because the user opened the link on an unmanaged personal phone, corporate proxy, EDR, and device-posture telemetry cannot observe the browser visit — document that honestly as "reported by user, not observed in corporate telemetry" (never write "clean"). Pivot immediately to where the attack re-enters monitored space: Entra ID sign-in logs, MFA registrations, inbox rules, session revocation, password reset, and sweeping other recipients of the same PDF hash/sender.',
    rubric: ['qr', 'image', 'url', 'gateway', 'personal', 'unmanaged', 'telemetry', 'gap', 'reported', 'entra', 'revoke', 'sweep'],
    probe: 'WHOIS shows the decoded QR domain is six days old, yet SPF, DKIM, and DMARC all passed. Why does that not clear the email?',
  },
  {
    id: 'l1-2026-003',
    level: 'L1',
    track: 'triage',
    difficulty: 'advanced',
    source: 'field',
    prompt: 'Entra ID flags a successful interactive sign-in with MFA satisfied from a residential proxy ASN and an unknown user agent, with zero failed logins beforehand. Why does that pattern point to session-cookie replay (T1550.004) rather than password spraying, and what comes first in containment?',
    goodAnswer:
      'Password spraying produces bursts of failed authentication (e.g. error 50126) across many accounts; stolen session-cookie replay presents an already-authenticated token, so it produces success with zero prior failures and bypasses MFA by construction. The tell is session geometry — unfamiliar ASN, new user agent, missing compliant/registered device ID. Containment order is critical: revoke all active sessions and refresh tokens FIRST (the cookie outlives a password reset), then reset the password, verify/remove rogue MFA methods or registered devices, and audit mailbox rules, OAuth grants, and MailItemsAccessed from exposure forward.',
    rubric: ['replay', 'cookie', 'token', 't1550', 'mfa', 'bypass', 'asn', 'revoke', 'first', 'password', '50126', 'device'],
    probe: 'Why does resetting the password before revoking sessions leave the attacker logged in?',
  },
  {
    id: 'l1-2026-004',
    level: 'L1',
    track: 'ir',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'An executive reports receiving a phone call sounding exactly like the CFO asking finance to push an urgent wire transfer and keep it quiet. What control defeats voice-clone vishing (T1566.004 / T1683.002), and where must the SOC look for impact even when no email or malware exists?',
    goodAnswer:
      'Audio inspection and caller ID both fail against cloned voices and spoofed numbers, and security questions fail against AI-assisted OSINT scraping (T1682). The control that holds is out-of-band callback verification using contact details already on file in the corporate directory — never a number given on the call — plus dual approval for payment changes. Even with zero URLs, hashes, or attachments, the call is the payload: check help-desk MFA/password reset tickets, new MFA-method registrations, Entra ID sign-in session geometry, and any pending wires with finance/legal immediately.',
    rubric: ['deepfake', 'callback', 'out-of-band', 'directory', 'caller id', 'help desk', 'mfa', 'reset', 'entra', 't1566', 't1683', 'finance'],
    probe: 'If the help desk DID reset MFA on the CFO account after that call, what is your containment sequence?',
  },
  {
    id: 'l1-2026-005',
    level: 'L1',
    track: 'foundations',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'Walk me through the difference between legacy NIST SP 800-61 Rev. 2 and Rev. 3, and summarize what changed in MITRE ATT&CK v18 through v20.2 that an L1 analyst needs to know during triage and ticket tagging.',
    goodAnswer:
      'NIST SP 800-61 Rev. 3 (April 2025) replaced Rev. 2’s standalone four-phase lifecycle (Preparation, Detection & Analysis, Containment/Eradication/Recovery, Post-Incident Activity) with continuous alignment to the six CSF 2.0 functions: Govern, Identify, Protect, Detect, Respond, and Recover. In MITRE ATT&CK: v18 (Oct 2025) replaced prose detections with Detection Strategies (DETxxxx) and Analytics (ANxxxx) and deprecated Data Sources in favor of Data Components v2.0; v19 (Apr 2026) split Defense Evasion into Stealth (TA0005) and Defense Impairment (TA0112) — giving 15 Enterprise tactics — revoked T1562 in favor of T1685 (and T1562.013 → T1686.002), and added AI social-engineering IDs T1682-T1684; v20 (Oct 2026) added AI prompt-injection/exfil IDs T1698-T1700 and T1608.007.',
    rubric: ['rev. 3', 'csf', 'govern', 'detect', 'respond', 'recover', 'v18', 'v19', 'v20', 'stealth', 'impairment', 't1685', 'det'],
    probe: 'A teammate tags an alert that disabled Windows Event Logging as T1562.002. How do you update that tag cleanly?',
  },
  {
    id: 'l1-2026-006',
    level: 'L1',
    track: 'windows-ad',
    difficulty: 'intermediate',
    source: 'field',
    prompt: 'On a Windows host you spot Event 7045, Event 1102, and Event 4104 in a SIEM summary. Tell me the exact Windows Event Log channel each one comes from and why mixing up those channels breaks hunts and detections.',
    goodAnswer:
      'Event 7045 (new service installed) lives in the **System** log — Security log’s optional counterpart is Event 4697 (when System Extension auditing is enabled). Event 1102 (audit log cleared) lives in the **Security** log — clearing non-Security channels such as Sysmon writes Event 104 in **System**. Event 4104 (PowerShell Script Block Logging) lives in **Microsoft-Windows-PowerShell/Operational** — NOT Sysmon. Mixing up log channels causes silent zero-hit hunts where an analyst queries the wrong sourcetype, sees no rows, and mistakenly declares the host clean.',
    rubric: ['7045', 'system', '4697', 'security', '1102', '104', '4104', 'powershell', 'operational', 'sysmon', 'channel', 'zero'],
    probe: 'If you see Event 1102 on a domain controller, does that alone prove an attacker wiped the log?',
  },
]
