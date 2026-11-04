// ============================================================
// CyberRange SOC — Academy quiz bank: NET-401 Networking Mastery
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the lesson content.
// 12 knowledge checks (2 questions per lesson) + 4 rewind
// quizzes (3 questions per module).
// ============================================================

import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 2 questions per lesson, in lesson order. */
export const NET_LESSON_QUIZZES: QuizBankEntry[] = [
  {
    id: 'net-01',
    questions: [
      {
        q: 'A firewall log records source/destination IPs and ports for a session but nothing about which page was requested. Which layer reality explains exactly what that log could see?',
        options: [
          'The firewall decoded the full application payload but chose to redact it',
          'The firewall read only Layer 1 electrical signal data',
          'Firewalls typically read up to Layer 4 (IP + port); the URL lives at Layer 7, which only proxies and deeper inspection tools decode',
          'All network devices read every layer; the log is just lazily written',
        ],
        answer: 2,
        explain: 'Encapsulation gives each device class a natural reading depth. A stateful firewall reads L3/L4 (IPs, ports, session state); the HTTP request inside TLS is L7 content that a proxy or NGFW with TLS inspection would capture. Knowing which device wrote your evidence tells you what it could not see.',
        hint: 'Think about where in the layer stack port numbers live versus URLs.',
      },
      {
        q: 'An endpoint agent reports NO outbound connections from a workstation, but the firewall logged a session to a known-malicious IP at the same minute. What is the defensible position?',
        options: [
          'Trust the network evidence — endpoint logging can be wiped or tampered with by the attacker, while the wire is harder to forge',
          'Trust the endpoint — agents always have better visibility than firewalls',
          'Close both as a glitch since the sources disagree',
          'Escalate to the firewall vendor as a logging defect',
        ],
        answer: 0,
        explain: 'The lesson rule: when evidence layers contradict, trust the layer closest to the wire. Implants routinely delete or suppress endpoint logs; faking a firewall session that crossed the network is far harder. This is also the reason NDR telemetry is valued as a second witness.',
        hint: 'Ask which witness an intruder controls after compromising the host.',
      },
    ],
  },
  {
    id: 'net-02',
    questions: [
      {
        q: 'A triage note classifies 172.20.9.131 as an "external suspicious IP". Per RFC 1918 knowledge from this lesson, what is wrong with that note?',
        options: [
          'Nothing — 172.x.x.x is always public internet space',
          'Nothing — only 192.168.x.x is private',
          'It is external but reserved for multicast use',
          '172.20.9.131 is INSIDE the private 172.16.0.0/12 range (172.16–172.31) — it is an internal address and cannot be "external"',
        ],
        answer: 3,
        explain: 'The /12 covers 172.16.0.0 through 172.31.255.255 — 172.20.x.x is comfortably inside it. Misclassifying internal space as external flips the whole investigation: this is a routing/asset question, not an internet attacker.',
        hint: 'The /12 range is famous for its tricky width — recall where it starts AND ends.',
      },
      {
        q: 'An alert pair shows 10.20.30.5 → 10.20.99.8, both internal, both /24 subnets. Why does the subnet boundary matter for your investigation?',
        options: [
          'It does not — internal-to-internal traffic is never logged',
          'Different subnets mean the traffic crossed a router/firewall boundary, so it was policy-checked and is more likely to have telemetry than same-subnet traffic',
          'It proves one of the hosts is compromised',
          'Same-IP-prefix traffic is always benign by definition',
        ],
        answer: 1,
        explain: 'Hosts in the same subnet talk directly via ARP (often invisible above L2); inter-subnet traffic must route through the first-hop router — exactly where policy and logging live. Knowing the subnet topology tells you which conversations left evidence behind.',
        hint: 'Think about the trip: does this packet need to cross a doorway?',
      },
    ],
  },
  {
    id: 'net-03',
    questions: [
      {
        q: 'A SaaS provider\'s log shows abuse from your company\'s public egress IP. What do you need from your own side to identify the responsible internal host?',
        options: [
          'Nothing — the public IP maps to exactly one workstation',
          'The NAT/translation table correlated on timestamp and public source port — the pre-NAT (internal) address is the join key',
          'The ARP cache of the internet router',
          'A list of all company hostnames',
        ],
        answer: 1,
        explain: 'PAT rewrites every outbound session to publicIP:publicPort and records the mapping. The external party only knows the public side; you correlate on timestamp + public port against the xlate table to recover the internal 10.x host. Public IP alone identifies your whole company.',
        hint: 'Remember what single field makes every translated connection unique.',
      },
      {
        q: 'A ticket says "10.20.30.5 exfiltrated data last Tuesday at 02:14". Before scoping the case, what must you verify first?',
        options: [
          'That the firewall was online last Tuesday',
          'That the data was encrypted',
          'The DHCP lease records — 10.20.30.5 may have been a different machine a week ago, so the IP must be resolved to MAC/hostname for that window',
          'That 10.20.30.5 is not a server',
        ],
        answer: 2,
        explain: 'DHCP recycles addresses: "the same IP" a week later is often a different device entirely. Resolving IP → MAC + hostname + lease window is the step that keeps innocent machines out of incident reports. Pivot on identity, never on bare IP across time.',
        hint: 'IPs are rentals, not ownership — who held the lease at 02:14?',
      },
    ],
  },
  {
    id: 'net-04',
    questions: [
      {
        q: 'You see a flow record: internal workstation → external IP, destination port 445 (SMB). What does the destination port tell you here?',
        options: [
          'A workstation is initiating Windows file-sharing toward the internet — almost always malicious or badly misconfigured, and worth escalating',
          'Normal web browsing traffic',
          'A DNS zone transfer in progress',
          'Nothing — destination ports are random',
        ],
        answer: 0,
        explain: 'SMB/445 belongs inside the enterprise. A workstation initiating it OUTBOUND to an external IP is file-sharing across the internet — classic data staging, worm behavior, or a misconfigured backup. Destination port = the service being targeted; this one has no legitimate outbound story.',
        hint: 'Ask yourself where SMB is supposed to live — inside or outside?',
      },
      {
        q: 'On a Windows network, DNS resolution for a server name fails. Which fallback behavior creates the credential-capture risk this lesson warned about?',
        options: [
          'Windows retries DNS 10 times then gives up safely',
          'The DC forwards the query to a public resolver',
          'The client switches to HTTPS for name lookups',
          'Windows falls back to LLMNR/NBT-NS broadcast resolution — and any attacker on the segment can ANSWER the broadcast and capture NetNTLM credentials',
        ],
        answer: 3,
        explain: 'LLMNR (UDP 5355) and NBT-NS (UDP 137) ask the whole local segment "who is this name?" — a poisoning tool simply answers, collects the connecting user\'s NetNTLM hash, and owns a credential. The fix is disabling the fallbacks; the detection is broadcast-then-connect pairs on the wire.',
        hint: 'Think about what happens when nobody authoritative answers, and who is allowed to shout back.',
      },
    ],
  },
  {
    id: 'net-05',
    questions: [
      {
        q: 'DNS logs show one workstation making hundreds of queries to a single domain, each with a unique 45+ character subdomain label. What is the best-supported hypothesis?',
        options: [
          'A very popular website with aggressive CDN sharding',
          'A misconfigured Windows domain joined with the wrong suffix',
          'DNS tunneling — data is being encoded into the subdomain labels and carried out through the attacker\'s authoritative server',
          'Normal antivirus update traffic',
        ],
        answer: 2,
        explain: 'Legitimate subdomains rarely exceed 25–30 characters and repeat heavily; unique high-length labels at volume mean every query is carrying different data. That is the tunneling signature: length + entropy + uniqueness together make the case.',
        hint: 'What is the one part of a DNS query the client fully controls?',
      },
      {
        q: 'A workstation suddenly produces thousands of dictionary-mash domain lookups per hour, nearly all returning NXDOMAIN. What behavior does this describe?',
        options: [
          'A DGA (domain-generation algorithm) — malware bulk-resolving generated candidates to find the few the attacker registered',
          'A user with a stuck browser tab refreshing',
          'The company DNS server under-configured forwarding',
          'A marketing pixel gone wrong',
        ],
        answer: 0,
        explain: 'DGAs deterministically generate thousands of candidate domains; only the registered handful resolve. The wire signature is high-volume, high-entropy queries with a near-total NXDOMAIN rate, often re-seeding on a schedule. Humans produce typo storms — predictable, low-volume, low-entropy.',
        hint: 'Why would anyone ask for thousands of names that do not exist?',
      },
    ],
  },
  {
    id: 'net-06',
    questions: [
      {
        q: 'Your proxy log shows a user received HTTP 200 from a known-phishing URL. What does the 200 change about your handling of the alert?',
        options: [
          'Nothing — status codes are cosmetic metadata',
          'It means content was successfully delivered to the client — confirmed delivery, so you escalate scope (what credentials/data followed) instead of just closing the alert',
          'It proves the user entered credentials',
          'It means the proxy blocked the page',
        ],
        answer: 1,
        explain: '200 = the server answered successfully and content reached the client. The question shifts from "did they click?" to "what happened after?" — follow-on actions, credential reset, session revocation. A 403/404 would be an attempt without delivery.',
        hint: 'Translate the status code into the user\'s actual experience.',
      },
      {
        q: 'Which of these remains visible to defenders even for perfectly-configured HTTPS traffic?',
        options: [
          'The full request and response bodies',
          'Form field contents',
          'Nothing — HTTPS blinds the SOC completely',
          'Destination IP, SNI hostname, timing regularity, byte volumes, session duration and the JA3/JA4 client fingerprint',
        ],
        answer: 3,
        explain: 'TLS encrypts content, not metadata: where, who-software, when, how-often and how-much all survive encryption. That metadata set is exactly what beaconing and exfiltration detections are built from — you can build a case without decrypting a byte.',
        hint: 'Separate the conversation from its envelope — which parts are the envelope?',
      },
    ],
  },
  {
    id: 'net-07',
    questions: [
      {
        q: 'Two workstations in the SAME VLAN exchanged suspicious traffic, and you can find no log of it anywhere. What architectural explanation did this lesson give you?',
        options: [
          'The firewall silently drops same-VLAN traffic',
          'VLANs are encrypted so logs cannot read them',
          'The switch failed and nothing happened',
          'Policy-checking and logging live at segment boundaries (routers/firewalls) — traffic WITHIN a VLAN often never crosses a sensor, so it is invisible to anything above Layer 2',
        ],
        answer: 3,
        explain: 'Segmentation is also the monitoring boundary: inter-VLAN traffic crosses a router/firewall and gets logged; intra-VLAN traffic stays on the switch fabric where most enterprises capture nothing. That blind spot is why lateral movement hides inside segments — and why it is a reportable finding.',
        hint: 'Think about the doorway rule: who checks badges at a doorway that does not exist?',
      },
      {
        q: 'Why did this lesson call the forward proxy "the SOC\'s single best outbound evidence source"?',
        options: [
          'Because it decrypts everything automatically',
          'Because it is the cheapest device to buy',
          'Because it blocks all malware by default',
          'Because all client web traffic flows through it, so it sees full HTTP metadata (URL, method, user-agent, category, verdicts) and can enforce egress policy in one place',
        ],
        answer: 3,
        explain: 'A forward proxy terminates every outbound web session: it reads the full request (not just the 5-tuple), enforces categories/auth, and logs richly — one chokepoint, one evidence standard. Without it, web investigations degrade to firewall IPs and ports.',
        hint: 'What does the proxy see that a stateful firewall structurally cannot?',
      },
    ],
  },
  {
    id: 'net-08',
    questions: [
      {
        q: 'Your lead asks for "every host that has communicated with 203.0.113.9 in the last 90 days". Which source is designed to answer exactly this?',
        options: [
          'Full packet capture — it records everything',
          'NetFlow — a census of all conversations (who/when/how much) that scales to months of retention, queryable across the whole window',
          'Endpoint EDR logs — processes map to sockets',
          'The DHCP lease table',
        ],
        answer: 1,
        explain: 'The evidence pyramid: pcap is ground truth but retained for hours; proxy/Zeek carry L7 detail for weeks; NetFlow is payload-free but covers EVERYTHING for months. Scoping questions over long windows are NetFlow\'s job description.',
        hint: 'Which source trades content for total coverage and long memory?',
      },
      {
        q: 'What does a firewall log line reading "ALLOW TCP 10.20.30.5 → 203.0.113.9:443" actually PROVE — and not prove?',
        options: [
          'Proves the traffic was legitimate; proves nothing else',
          'Proves policy permitted the session and it existed; proves nothing about what was said inside it (URL, hostname, legitimacy of content)',
          'Proves the session contained malware',
          'Proves nothing at all',
        ],
        answer: 1,
        explain: 'An ALLOW is a policy verdict on the 5-tuple, not on the content. The next pivot (proxy log for URL, Zeek ssl.log for SNI/JA3, DNS for the resolution) is what turns "a session existed" into "this is what happened". Report the difference honestly.',
        hint: 'ALLOW answers one narrow question — which one?',
      },
    ],
  },
  {
    id: 'net-09',
    questions: [
      {
        q: 'You are handed a 200MB pcap of unknown traffic and 15 minutes to brief your lead. What is the correct first move?',
        options: [
          'Statistics first — Conversations, Protocol Hierarchy and IO Graph describe the capture (top talkers, mix, timing shape) before you read a single packet',
          'Scroll from packet #1 and read headers until something looks odd',
          'Email it to the detection engineering team',
          'Run every display filter you know in sequence',
        ],
        answer: 0,
        explain: '"Filter first, read second." The Statistics views summarize a million packets into a story — "one host is 80% of bytes, spikes every 60s" — which targets your display filters and turns panic into a hypothesis-driven read.',
        hint: 'What part of the tool aggregates a million packets into three sentences?',
      },
      {
        q: 'You use "Follow TCP Stream" on a TLS session. What do you actually get, and why is it still valuable?',
        options: [
          'The decrypted page content, because Wireshark has a built-in TLS breaker',
          'Nothing — following encrypted streams is disabled',
          'The stream remains encrypted, but the handshake still yields SNI, cipher list and JA3 material — plus stream-level timing and byte shapes',
          'Only the TCP retransmission count',
        ],
        answer: 2,
        explain: 'Follow-stream on TLS shows ciphertext — expected. But the ClientHello is cleartext: SNI names the host, the cipher/extension layout fingerprints the client (JA3), and the reassembled stream shows sizes and timing. Metadata again carries the case.',
        hint: 'What part of a TLS conversation is deliberately readable by every middlebox?',
      },
    ],
  },
  {
    id: 'net-10',
    questions: [
      {
        q: 'Two scan alerts land: (A) one source probing 300 hosts on port 3389; (B) one source probing 300 ports on one host. Which is typically the higher-priority signal and why?',
        options: [
          'B, because port numbers are more meaningful than hosts',
          'Both are always identical in risk',
          'Neither matters unless an IDS fired too',
          'A — horizontal scanning (many hosts, one port) suggests worm spread or a targeted service attack across the estate, versus one host being prepped for exploitation',
        ],
        answer: 3,
        explain: 'Horizontal scans (A) target a SERVICE across the fleet — the signature of automated spread or a campaign against your RDP/SSH estate. Vertical scans (B) mean one host is being studied for an exploit. Both matter, but the blast radius of A is the whole subnet.',
        hint: 'Ask which pattern scales to every machine you own.',
      },
      {
        q: 'You trace a textbook scan signature to a source inside your own scanner VLAN, but the vuln-management team says no scan was scheduled. What is the correct disposition?',
        options: [
          'Close as benign — it came from the scanner VLAN',
          'Escalate: an unowned scan from scanner infrastructure means either an unmanaged device or an attacker who captured the scanner position — either way it is a finding, not a closure',
          'Wait a week and see if it repeats',
          'Reboot the scanner',
        ],
        answer: 1,
        explain: 'Authorized scanning is BTP only when an owner and window are documented. "Looks like a scanner" without a named system is an unresolved finding — attackers deliberately imitate or hijack scanner infrastructure because scans from there are ignored.',
        hint: 'Benign closures need an owner and a calendar entry. What is missing here?',
      },
    ],
  },
  {
    id: 'net-11',
    questions: [
      {
        q: 'A hunting query ranks src-dst pairs by interval regularity, and one pair scores a coefficient of variation near 0.1. What does that number tell you?',
        options: [
          'The traffic is random noise — discard it',
          'The destination is a CDN',
          'Nothing — CoV is a quality metric for queries',
          'The intervals are machine-punctual (humans are bursty, CoV above 1) — a strong beaconing candidate worth enriching',
        ],
        answer: 3,
        explain: 'CoV = interval spread ÷ mean. Humans browse in bursts (CoV > 1); scheduled implants are tight (CoV < 0.3). A 0.1 means metronome-regular connections between a workstation and a stranger — the single most productive hunting hypothesis in network detection.',
        hint: 'Who is punctual by nature: a person or a program?',
      },
      {
        q: 'A flow record shows 2.1GB out and 40KB in over one long session from a workstation to a fresh VPS. What shape is this and what is the hypothesis?',
        options: [
          'Normal software updates — updates are large',
          'Video streaming — streaming is one-way',
          'Exfiltration shape — massive outbound, minimal inbound, unusual destination. Browser traffic is the REVERSE (downloads dominate)',
          'A network backup to the cloud',
        ],
        answer: 2,
        explain: 'Direction of volume is the giveaway: browsing pulls data IN. MBs out / KBs in means data LEFT your network — archive-and-exfiltrate is the default hypothesis, and the destination (fresh VPS) plus timing either corroborates or clears it.',
        hint: 'Flip the direction: what does "out-heavy" mean physically?',
      },
    ],
  },
  {
    id: 'net-12',
    questions: [
      {
        q: 'DNS logs show a workstation broadcasting LLMNR queries for "FILESRV01", and seconds later the requester opens an SMB session to a DIFFERENT workstation\'s IP. What happened?',
        options: [
          'Normal Windows file sharing behavior',
          'A DNS round-robin load balancer at work',
          'A DHCP scope exhaustion event',
          'Name-resolution poisoning — an impostor ANSWERED the broadcast to capture the SMB/NetNTLM authentication attempt. That answering workstation is the attacker\'s position',
        ],
        answer: 3,
        explain: 'LLMNR/NBT-NS fallback asks the whole segment; a poisoning tool answers "that\'s me" and receives the victim\'s authentication attempt (capturable NetNTLM). The broadcast-then-connect-to-the-wrong-host pattern is the wire signature; the answering host is your case.',
        hint: 'Who answered a question that was addressed to everyone?',
      },
      {
        q: 'In the hunting workflow from this lesson, what is the FIRST step before any query is written?',
        options: [
          'Export everything to a spreadsheet',
          'Form a hypothesis — from a threat report, an ATT&CK technique, or a weird observation — stating what the malicious traffic would look like if it existed',
          'Ask the network team for packet captures',
          'Run the ten most popular detection searches',
        ],
        answer: 1,
        explain: 'Hunting is hypothesis-driven, not dashboard-scrolling: the hypothesis ("if implanted hosts existed, their C2 would look like punctual small HTTPS to fresh domains") dictates the query, the sources and the triage order. Document it even when empty — negative results steer the next hunt.',
        hint: 'What does a hunt test, before it ever runs?',
      },
    ],
  },
]

/** Module rewind quizzes — 3 questions per module. */
export const NET_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'net-m1',
    questions: [
      {
        q: 'Host A is 10.20.30.5/24 and host B is 10.20.30.99/24. How do they communicate, and what does that mean for evidence?',
        options: [
          'Directly via ARP on the same subnet — such traffic may never cross a router or firewall, so higher-layer sensors can be blind to it',
          'Through the internet, since they are private addresses',
          'Via the DMZ always',
          'Through the domain controller, which routes all internal packets',
        ],
        answer: 0,
        explain: 'Same /24 = same subnet = direct L2 delivery through ARP and the switch. This is why intra-VLAN blind spots exist and why the subnet boundary is your first question when predicting what telemetry a conversation left behind.',
        hint: 'Count how many network boundaries this packet crosses.',
      },
      {
        q: 'What is the role of the default gateway in "the journey of a request"?',
        options: [
          'It resolves domain names to IP addresses',
          'It encrypts all outbound traffic',
          'It is the router a host hands every non-local packet to — the first hop toward any other network, and a natural policy/monitoring point',
          'It assigns IP addresses via DHCP',
        ],
        answer: 2,
        explain: 'The gateway is the door out of the local subnet: default route, first-hop router, and the chokepoint where enterprises place capture and policy. Every journey-of-a-request walk in an interview should mention it.',
        hint: 'Whose door does a packet knock on when the destination is not a neighbor?',
      },
      {
        q: 'An incident from two weeks ago implicates 192.168.4.51. What is the correct pivot before naming a machine in the report?',
        options: [
          'Query the DHCP lease records for 192.168.4.51 covering that time window to recover the MAC and hostname that actually held the address',
          'Ping the address to see if it responds',
          'Assume it is the same laptop that holds it today',
          'Search the firewall for all traffic from that IP forever',
        ],
        answer: 1,
        explain: 'DHCP addresses are leases, not identities: two weeks of recycling means today\'s holder is likely innocent. The lease table (IP, MAC, hostname, timestamps) is the authoritative mapping for any historical IP reference — this single check prevents the most common false accusation in SOC work.',
        hint: 'What document proves WHO held a rental address, and WHEN?',
      },
    ],
  },
  {
    id: 'net-m2',
    questions: [
      {
        q: 'Flow data shows 400 packets with the TCP SYN flag from one external source to one internal host, and only 12 completed handshakes. What is the read?',
        options: [
          'A healthy file transfer',
          'A load balancer health-checking the server',
          'A DHCP problem on the segment',
          'A SYN scan / scan attempt — many connection starts, almost none completed, is the shape of reconnaissance (or a SYN flood) rather than usage',
        ],
        answer: 3,
        explain: 'SYNs without SYN-ACK completion are the arithmetic of scanning: fire a start, read the answer, move on. Genuine use completes handshakes and carries bytes. This flag-level read is why TCP mechanics belong in an analyst\'s head, not just a tool\'s.',
        hint: 'Count starts versus finishes — what does the ratio say?',
      },
      {
        q: 'Why do attackers use TXT records in DNS command-and-control, and what do you look for?',
        options: [
          'TXT records are faster than A records',
          'TXT is only used for email security and never abused',
          'TXT records can carry larger payloads in their answers (instructions back to the implant), so you watch for TXT-heavy query patterns from clients, alongside long unique subdomains on the way out',
          'TXT records bypass DNS caching entirely',
        ],
        answer: 2,
        explain: 'DNS bidirectional channels encode data OUT in subdomain labels and bring data BACK in TXT answers. The pair — long/unique outbound labels plus unusual TXT volume — is the detectable signature, since normal endpoints rarely query TXT at all.',
        hint: 'A conversation has two directions. Which record type carries the reply cargo?',
      },
      {
        q: 'Your TLS-terminating proxy reports the destination hostname for an "encrypted" session. Where did that hostname come from?',
        options: [
          'The proxy brute-forced the session key',
          'The SNI field in the TLS ClientHello — sent in cleartext by design so middleboxes can route; it leaks the destination hostname despite encryption',
          'The certificate was published in a newspaper',
          'The destination IP reverses to the hostname automatically',
        ],
        answer: 1,
        explain: 'SNI is the client announcing which site it wants, unencrypted, in the very first handshake message. It (plus JA3/JA4, timing, volume) is why "HTTPS hides everything" is false — and why SNI is one of the four proxy fields worth logging per session.',
        hint: 'Recall which handshake message names the desired site, and to whom it must be readable.',
      },
    ],
  },
  {
    id: 'net-m3',
    questions: [
      {
        q: 'Which statement about the network evidence pyramid is correct?',
        options: [
          'pcap has the longest retention because it is the most complete',
          'All sources retain equally; only formats differ',
          'Proxy logs cover more than NetFlow because they contain URLs',
          'Richness trades against retention — pcap is richest but kept briefly; NetFlow/flow logs are lean but cover everything for months. Investigations flow from breadth (flow) down to depth (pcap) as suspicion rises',
        ],
        answer: 3,
        explain: 'That trade is the whole strategy: start with census sources (firewall, NetFlow) to scope who/when, pivot to proxy/Zeek for L7 detail, and spend pcap only on the final proof conversations. Skipping to pcap first misses other affected hosts; stopping at flow misses the story.',
        hint: 'What does each level cost, and what does it buy?',
      },
      {
        q: 'You need to know whether a file crossed the wire during a suspect session, and its hash if possible. Which tool\'s output answers this directly?',
        options: [
          'A stateful firewall session log',
          'NetFlow from the border router',
          'Zeek (files.log) — it extracts files from streams with hashes you can pivot straight into threat intel; a proxy with AV scanning may also name the file',
          'The DHCP server audit log',
        ],
        answer: 2,
        explain: 'Zeek\'s files.log is the network-native answer: files seen in sessions, with hashes, linked to the conn uid. Firewall and NetFlow cannot see content; Zeek is the metadata layer built exactly for this pivot. (pcap could too, but requires post-hoc extraction work.)',
        hint: 'Which source turns streams into objects?',
      },
      {
        q: 'When is requesting full packet capture the RIGHT investigative move?',
        options: [
          'As the first step of every investigation, to be thorough',
          'When you want to know who talked to whom over the last quarter',
          'Always — pcap is free to store',
          'After census and metadata sources (firewall/NetFlow/proxy/Zeek) have narrowed to specific suspect conversations, and you need the actual bytes — payload proof — for a bounded window',
        ],
        answer: 3,
        explain: 'pcap is a scalpel, not a census: expensive, short-retained, privacy-sensitive. The correct moment is post-narrowing — you know which conversations, you need what was said inside them, for a bounded scope and window with approval.',
        hint: 'What must already be known before the most expensive evidence is worth buying?',
      },
    ],
  },
  {
    id: 'net-m4',
    questions: [
      {
        q: 'A hunting query runs: index=network | stats dc(dst_ip) by src_ip, sorted descending. What hypothesis is it testing?',
        options: [
          'Which users have the most data downloaded',
          'Which DNS server is slowest',
          'Which hosts are failing to reach the gateway',
          'Which internal sources are touching many distinct destinations — the shape of scanning, spreading, or long-tail C2 exploration',
        ],
        answer: 3,
        explain: 'Distinct-destination counting per source is the universal spread detector: scans (many hosts), multi-port campaigns (many targets), and domain-pool C2 (many fresh endpoints) all inflate it. It catches what per-pair rate thresholds miss — including slow scans.',
        hint: 'What single number goes up no matter which way an intruder explores?',
      },
      {
        q: 'Traffic shows workstation-to-workstation SMB (445) sessions inside the estate. Why is this pattern on the lateral-movement watchlist?',
        options: [
          'SMB between workstations is required for Windows updates',
          'Peer-to-peer file sharing is a company policy',
          'It is how printers announce themselves',
          'Workstations have almost no legitimate reason to share files with each other — SMB between peers signals PsExec-style remote execution, worm propagation, or staged data collection moving over file shares',
        ],
        answer: 3,
        explain: 'Legitimate SMB is workstation→server (and admin→server). Peer-to-peer SMB breaks the topology baseline, which is exactly what makes it detectable from plain L4 logs: the port is not suspicious, the PAIR is. Topology awareness turns firewall logs into lateral-movement detection.',
        hint: 'The port is legitimate — so what about the conversation is not?',
      },
      {
        q: 'Your hunt confirms a previously-unknown C2 pattern. What does the "feed-forward" step of the hunting loop demand next?',
        options: [
          'Keep it to yourself until the next hunt',
          'Convert the finding into a detection rule so the machines hunt it forever — and record the hypothesis, coverage and result for the team',
          'Delete the notes to keep the hunt list clean',
          'Immediately unplug every workstation on the subnet',
        ],
        answer: 1,
        explain: 'Feed-forward is what separates hunting from ad-hoc investigating: every confirmed case becomes a permanent detection (the machine now hunts it), and every cleared benign teaches the baseline. Documented hypotheses — even the empty ones — become institutional memory.',
        hint: 'What does a one-time human discovery become, so it never needs a human again?',
      },
    ],
  },
]
