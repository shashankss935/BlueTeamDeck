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
]
