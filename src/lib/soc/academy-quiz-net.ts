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
          'Destination IP, SNI hostname, timing regularity, byte volumes, session duration and the JA3/JA4 client fingerprint',
          'The full request and response bodies',
          'Form field contents',
          'Nothing — HTTPS blinds the SOC completely',
        ],
        answer: 0,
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
          'Policy-checking and logging live at segment boundaries (routers/firewalls) — traffic WITHIN a VLAN often never crosses a sensor, so it is invisible to anything above Layer 2',
          'The firewall silently drops same-VLAN traffic',
          'VLANs are encrypted so logs cannot read them',
          'The switch failed and nothing happened',
        ],
        answer: 0,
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
          'A — horizontal scanning (many hosts, one port) suggests worm spread or a targeted service attack across the estate, versus one host being prepped for exploitation',
          'B, because port numbers are more meaningful than hosts',
          'Both are always identical in risk',
          'Neither matters unless an IDS fired too',
        ],
        answer: 0,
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
          'The intervals are machine-punctual (humans are bursty, CoV above 1) — a strong beaconing candidate worth enriching',
          'The traffic is random noise — discard it',
          'The destination is a CDN',
          'Nothing — CoV is a quality metric for queries',
        ],
        answer: 0,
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
  {
    id: 'net-13',
    questions: [
      {
        q: 'A phishing email displays From: the CEO with your company\'s real domain, but the mail gateway shows the connecting server fails that domain\'s SPF check. What does this prove?',
        options: [
          'Nothing — SPF only applies to marketing email',
          'The CEO\'s workstation sent it directly',
          'The message body was modified in transit',
          'The sending server was not authorized to send for that domain — a spoofed envelope which, combined with the impersonated From: header, is confirmed sender-fraud',
        ],
        answer: 3,
        explain: 'SPF validates the envelope sender (MAIL FROM) against the domain\'s published authorized-servers record. A fail means the connecting server had no right to send as that domain — with the visible From: claiming the same domain, this is textbook impersonation (BEC-style), not ordinary spam.',
        hint: 'What does an SPF fail actually assert about the connecting server?',
      },
      {
        q: 'Why does DKIM still vouch for a message that was forwarded through additional servers, where SPF would break?',
        options: [
          'Because DKIM re-signs the message at every hop',
          'Because the cryptographic signature over selected headers plus the body is verified against a public key published in DNS — it does not depend on the direct connection',
          'Because DKIM encrypts the body so only the final recipient can read it',
          'Because forwarding servers are exempt from all email authentication',
        ],
        answer: 1,
        explain: 'DKIM is a digital seal, not a connection check: the sending infrastructure signs with a private key and any receiver verifies it via the DNS-published public key. SPF checks the actual connecting IP and breaks on forwarding; the DKIM signature travels intact with the message (as long as the signed parts are unmodified).',
        hint: 'Compare what each mechanism actually checks: a connection, or a signature?',
      },
    ],
  },
  {
    id: 'net-14',
    questions: [
      {
        q: 'An internal alert fires on 10.44.9.23 at 02:14. You confirm it belongs to the VPN address pool and that the only active session on that address belongs to jsmith, connected from another country 20 minutes earlier. Correct next move?',
        options: [
          'Escalate "workstation 10.44.9.23 compromised" immediately',
          'Attribute the activity to jsmith\'s live VPN session, then check geo/impossible travel and what the address actually did during the session window',
          'Close as false positive — VPN users are pre-trusted',
          'Reboot the VPN concentrator to clear the lease',
        ],
        answer: 1,
        explain: 'VPN session logs map assigned-IP to user and window — the join between internet and estate. The alert falls inside jsmith\'s session, so attribution is to the person; the follow-ups are geo sanity (impossible travel) and session behavior. The address is not a workstation, so "host compromised" is the wrong frame.',
        hint: 'What does a VPN session log give you that a DHCP lease cannot?',
      },
      {
        q: 'A remote user works over split-tunnel VPN. Firewall shows corporate-subnet activity, but corporate proxy and DNS logs show nothing from the device. Most likely explanation?',
        options: [
          'Logs were tampered with',
          'The device is dual-homed maliciously',
          'Split-tunneling sends only corporate-subnet traffic through the tunnel — everything else leaves the device directly and never touches corporate proxy or DNS',
          'The proxy license expired',
        ],
        answer: 2,
        explain: 'The tunnel carries only destinations the client routes into it; non-corporate browsing goes out the home connection directly. Gaps in proxy/DNS logs for remote users are a design property, not necessarily evidence of evasion — but they ARE a visibility finding worth reporting.',
        hint: 'Where does non-corporate traffic go on a split-tunnel endpoint?',
      },
    ],
  },
  {
    id: 'net-15',
    questions: [
      {
        q: 'Which DC-log pattern most strongly indicates Kerberoasting?',
        options: [
          'A single service-ticket request for a file server the user visits daily',
          'AES256-encrypted tickets issued by a domain controller',
          'A TGT renewed at its normal 10-hour lifetime',
          'One account requesting service tickets for MANY distinct service principal names in a short burst',
        ],
        answer: 3,
        explain: 'Kerberoasting dumps as many crackable service tickets as possible: one principal, dozens of distinct SPNs, minutes apart — event 4769 flood with distinct service names. Requests for tickets using legacy RC4 encryption strengthen the attacker-tooling read in modern estates.',
        hint: 'What would an attacker request if they wanted maximum crackable material in one go?',
      },
      {
        q: 'Workstation A opens an SMB session to Workstation B on port 445. In a typical enterprise, why is this worth escalating?',
        options: [
          'SMB is an uncommon protocol',
          'Clients are supposed to talk SMB to file servers — workstation-to-workstation 445 is the classic admin-share/PsExec lateral-movement pattern',
          'Port 445 is reserved for domain controllers only',
          'SMB traffic is always encrypted, so it must be malicious',
        ],
        answer: 1,
        explain: 'Legitimate SMB is client-to-fileserver. Client-to-client 445 is how remote service execution, admin-share access (C$, ADMIN$) and worms spread — one of the cheapest high-signal lateral-movement tells on the wire.',
        hint: 'Think about what a normal workstation\'s SMB relationships look like.',
      },
    ],
  },
  {
    id: 'net-16',
    questions: [
      {
        q: 'Under enforced micro-segmentation, why do DENY logs become a high-value hunt surface?',
        options: [
          'Because they are the only logs a micro-segmented estate produces',
          'Because DENYs indicate sensor malfunction',
          'Because default-deny policy means legitimate traffic is never denied — every DENY is an attempted policy violation with near-zero false positives',
          'Because DENYs are required for compliance reporting',
        ],
        answer: 2,
        explain: 'Flat networks drown in allowed-traffic noise; under default-deny, a denied connection means something tried to reach a place policy forbids. That is a queryable, high-fidelity record of exactly what an intruder attempted — the detection dividend of zero-trust enforcement.',
        hint: 'In a properly enforced default-deny estate, can normal traffic produce a DENY?',
      },
      {
        q: 'Which change does zero trust demand in how analysts score severity?',
        options: [
          '"Internal source" no longer lowers severity by default — score on identity risk, device posture and application sensitivity',
          'External alerts should now be lower severity than internal ones',
          'Severity should be derived from the destination port number only',
          'Severity no longer needs supporting evidence',
        ],
        answer: 0,
        explain: '"It came from inside, so it is probably fine" was the castle-and-moat assumption zero trust exists to remove. An unverified internal source touching a sensitive application escalates regardless of network location.',
        hint: 'Which assumption about "inside" is zero trust rejecting?',
      },
    ],
  },
  {
    id: 'net-17',
    questions: [
      {
        q: 'A host\'s outgoing IPv6 connections come from a different source address every few hours. Most likely explanation?',
        options: [
          'The host is spoofing addresses to evade attribution',
          'IPv6 privacy/temporary extensions under SLAAC rotate outgoing addresses by design — several simultaneous addresses per host is normal',
          'The DHCPv6 server is misconfigured',
          'The host is dual-homed to two ISPs',
        ],
        answer: 1,
        explain: 'SLAAC privacy extensions generate a fresh random interface identifier for outgoing connections on a timer. One host legitimately presents many v6 addresses — so correlate v6 activity by MAC/interface id, flow continuity or DNS names, never by raw address across time.',
        hint: 'Which mechanism exists specifically to make addresses temporary?',
      },
      {
        q: 'You block a malicious domain\'s A record at the resolver, but workstations still reach the host. First thing to check?',
        options: [
          'Whether the resolvers restarted overnight',
          'Whether users cached the address',
          'Whether the domain\'s NS records changed',
          'Whether the domain publishes an AAAA record and your v6 egress is unfiltered — the classic dual-stack bypass',
        ],
        answer: 3,
        explain: 'Dual-stack evasion: the block covers IPv4 only, and if the perimeter does not default-deny v6 the way it denies v4, clients simply walk around it over AAAA. Resolve the domain for AAAA and test v6 egress — the ten-second check from the lesson.',
        hint: 'What other address family might that domain publish?',
      },
    ],
  },
  {
    id: 'net-18',
    questions: [
      {
        q: 'Mid-incident your egress public IP changes although nobody touched the firewalls. Most likely cause?',
        options: [
          'A routing/high-availability failover re-converged traffic out a different path — dynamic routing does this automatically in seconds',
          'The attacker BGP-hijacked your prefix',
          'The ISP reassigned your /24 mid-day',
          'Someone deleted the NAT configuration',
        ],
        answer: 0,
        explain: 'Link flaps trigger automatic re-convergence; traffic (and egress NAT) shifts to the surviving path without any ticket. Before rewriting the timeline around "infrastructure change", check HA/failover windows and change management records.',
        hint: 'What happens automatically when a redundant link dies?',
      },
      {
        q: 'A flow shows 400 packets outbound, zero inbound, and the pcap looks truncated — yet both endpoints report success. What should you check first?',
        options: [
          'Whether the endpoints\' clocks drifted',
          'Whether the application uses UDP',
          'Whether the path is asymmetric — out one firewall, back another — so each inline sensor saw only one direction',
          'Whether TLS 1.3 was negotiated',
        ],
        answer: 2,
        explain: 'Asymmetric routing splits one conversation across devices: each sensor sees half, stateful middleboxes drop what they cannot match, and captures read as truncated. Verify both directions on both path devices before concluding injection, IDS gaps or tampering.',
        hint: 'Is there exactly one path between these two hosts?',
      },
    ],
  },
  {
    id: 'net-19',
    questions: [
      {
        q: 'Which cloud-networking misconfiguration should you check for in EVERY account?',
        options: [
          'VPC flow logs sampling at 100%',
          'IPv6 dual-stack enabled on subnets',
          'Security groups allowing 0.0.0.0/0 on management ports such as 22 or 3389',
          'A NAT gateway presenting a stable public IP',
        ],
        answer: 2,
        explain: 'Default-permissive security groups expose management services to the entire internet — the cloud rebirth of the open-firewall finding and one of the most exploited entry points in real cloud breaches. NAT gateways and flow logging are healthy signs, not findings.',
        hint: 'Which inbound rule combination do internet scanners find within minutes?',
      },
      {
        q: 'A serverless function with near-zero intended egress suddenly shows steady outbound TLS to a single external IP. Prime suspicion?',
        options: [
          'A routine software-update channel',
          'Crypto-jacking or exfiltration through an implanted payload — unexpected egress from an egress-less workload is attacker behavior until proven otherwise',
          'Load-balancer health checks',
          'DNS queries to the provider resolver',
        ],
        answer: 1,
        explain: 'Egress control works because legitimate serverless needs no outbound channel of its own. Steady TLS to one external IP from such a workload is a mining pool or a C2/exfil pipe until the exception is documented.',
        hint: 'What does a workload with no business reason to call out — calling out steadily — usually mean?',
      },
    ],
  },
]
/** Module rewind quizzes — 3 questions per module (6 modules = 18 questions). */
export const NET_REWIND_QUIZZES: QuizBankEntry[] = [
  {
    id: 'net-m1',
    questions: [
      {
        q: 'Encapsulation wraps application data in TCP, then IP, then Ethernet headers. Which statement follows for evidence?',
        options: [
          'Each device logs every layer it can decrypt',
          'Each device class reads only to its own layer — switches see MACs, routers IPs, stateful firewalls ports — which decides what each log could know',
          'Layer depth is irrelevant to what logs contain',
          'All devices read the full application payload by default',
        ],
        answer: 1,
        explain: 'The layer model is the evidence map: reading depth equals logging depth. That is why a firewall log, a proxy log and a Zeek log answer different questions about the very same session.',
        hint: 'Which header does a router actually need in order to route?',
      },
      {
        q: 'Which statement about the 172.x.x.x address space is correct?',
        options: [
          'All of 172.0.0.0/8 is private',
          'None of it is private',
          'Only 172.16.0.0/12 (172.16 through 172.31) is private — the classic /12 trap',
          'Only 172.0.x.x addresses are private',
        ],
        answer: 2,
        explain: 'The /12 trap: RFC 1918 private space is 172.16.0.0 through 172.31.255.255, not the whole 172/8. So 172.20.5.5 is private while 172.32.1.1 is public — a fact that flips verdicts on real alerts.',
        hint: 'The mask is /12, not /8 — where does the range end?',
      },
      {
        q: 'An external partner reports an attack from 203.0.113.7 port 40012 at 02:14:07. What do you need to identify which internal host was involved?',
        options: [
          'The victim organization\'s domain name',
          'The internal routing table',
          'A reverse DNS lookup of 203.0.113.7',
          'The NAT translation table — join timestamp plus public port back to the pre-NAT internal address',
        ],
        answer: 3,
        explain: 'Post-NAT, the outside world sees only your public IP and a translated port. The translation table maps publicIP:port+time to the internal pre-NAT address — the join key that makes external reports actionable.',
        hint: 'Which table remembers which internal address used that public port?',
      },
    ],
  },
  {
    id: 'net-m2',
    questions: [
      {
        q: 'What does an ARP cache mapping MANY different IP addresses to ONE MAC address suggest?',
        options: [
          'ARP poisoning — one device claiming many identities, a man-in-the-middle position',
          'A DHCP server working normally',
          'A router refreshing its routing table',
          'Nothing unusual — ARP caches always look like this',
        ],
        answer: 0,
        explain: 'One MAC claiming many IPs is the poisoning signature: the attacker answers ARP for every address it wants to intercept. Related tell: ARP replies that nobody asked for.',
        hint: 'Who benefits from traffic addressed to many different IPs?',
      },
      {
        q: 'Why must "10.20.30.5 did X at 02:14" be resolved through DHCP lease data before attribution?',
        options: [
          'Because DHCP leases are all identical',
          'Because 10.20.30.5 is a broadcast address',
          'Because DHCP only runs at night',
          'Because IPs are recycled — the lease table names which MAC and hostname actually held that address during that window',
        ],
        answer: 3,
        explain: 'Addresses move between machines as leases expire. The DHCP lease table (address, MAC, hostname, window) is the attribution Rosetta stone: the same IP next week is often a different machine entirely.',
        hint: 'Does the same IP address always mean the same machine?',
      },
      {
        q: 'A flow shows nearly zero bytes, one or two packets, under a second of duration — repeated across hundreds of destination ports from one source. Verdict?',
        options: [
          'A large file transfer in progress',
          'A port scan — probe-shaped sessions with no payload and wide port coverage',
          'Normal browsing behavior',
          'A backup job',
        ],
        answer: 1,
        explain: 'Scans are conversations with almost nothing in them: minimal packets, no payload, many destinations or ports. Count distinct ports per source over time — aggregation over hours defeats low-and-slow scanning that per-minute alerts miss.',
        hint: 'What does a conversation with almost nothing in it mean?',
      },
    ],
  },
  {
    id: 'net-m3',
    questions: [
      {
        q: 'Which DNS pattern most strongly suggests tunneling rather than normal resolution?',
        options: [
          'One query for a popular domain with a cached answer',
          'AAAA lookups from a dual-stack host',
          'Long high-entropy subdomain labels, unique query names per lookup, unusual query types such as TXT, all from one client',
          'An MX lookup from the mail gateway',
        ],
        answer: 2,
        explain: 'Tunneling encodes data into the query name itself: long labels (30+ characters), high entropy, unique names per query (data differs each time), odd types, high per-host volume. Any single sign is weak; the combination is a case.',
        hint: 'Where inside a DNS query could you hide data?',
      },
      {
        q: 'In a TLS ClientHello, which field still names the destination hostname in cleartext (unless ECH is deployed)?',
        options: [
          'The SNI — Server Name Indication',
          'The session ticket',
          'The cipher list',
          'The certificate serial number',
        ],
        answer: 0,
        explain: 'SNI rides in the ClientHello before encryption begins — it is why hostname-based controls still function over HTTPS, and why SNI plus JA3 remain prime evidence when content is hidden.',
        hint: 'How does a proxy know which site you wanted without decrypting anything?',
      },
      {
        q: 'A message displays From: finance@your-bank.example but the gateway shows SPF fail and no DKIM signature for that domain. Your read?',
        options: [
          'Deliver normally — authentication failures are common',
          'The bank\'s mail server must have crashed',
          'It is spam, nothing more',
          'Confirmed spoofing or impersonation — neither SPF nor DKIM vouches for the sender; treat as phishing, likely BEC',
        ],
        answer: 3,
        explain: 'SPF fail plus missing DKIM means no policy or cryptographic proof of origin, and the visible domain is being impersonated. That combination is the textbook spoof verdict — report as phishing/impersonation, not ordinary spam.',
        hint: 'Which two mechanisms failed to vouch, and what does their combined failure mean?',
      },
    ],
  },
  {
    id: 'net-m4',
    questions: [
      {
        q: 'Which statement about network telemetry sources is correct?',
        options: [
          'NetFlow contains full packet payloads',
          'Each source trades richness against retention — pcap is richest but short-lived, NetFlow and firewall logs are lean but universal — and investigations move down that pyramid',
          'Zeek logs contain only DNS',
          'Firewall logs prove exactly what content was transferred',
        ],
        answer: 1,
        explain: 'The evidence hierarchy: start broad with flow/firewall, narrow with proxy/Zeek metadata, and burn pcap last for final proof. Knowing what each source cannot say is as important as what it can.',
        hint: 'Which source could prove the exact payload — and why is it rarely available?',
      },
      {
        q: 'DC event 4769 floods show one account requesting TGS tickets for dozens of distinct SPNs within minutes, some with RC4 encryption. Diagnosis?',
        options: [
          'A printer driver update',
          'Normal user logon behavior',
          'Kerberoasting — bulk service-ticket requests for offline cracking; the RC4 downgrades strengthen the attacker-tooling read',
          'A misconfigured NTP server',
        ],
        answer: 2,
        explain: 'The pattern — one principal, many SPNs, burst timing, legacy etype — is the Kerberoasting signature. RC4 (etype 0x17) service tickets in a modern estate are nearly always tooling, not legacy clients.',
        hint: 'What does an offline password cracker want a pile of?',
      },
      {
        q: 'An unmanaged device appears on a corporate VLAN and fails 802.1X posture checks repeatedly. Best classification?',
        options: [
          'NAC doing its job — now investigate the device and how it reached that port (rogue, visitor, or malware)',
          'Ignore — posture checks always fail sometimes',
          'Immediate company-wide incident',
          'A DNS misconfiguration',
        ],
        answer: 0,
        explain: 'The control worked; the finding is the device itself. Unknown hardware attempting corporate access is recon-adjacent — identify it before it lands anywhere, and treat repeated failures from one device as deliberate.',
        hint: 'The control worked. What is the remaining question?',
      },
    ],
  },
  {
    id: 'net-m5',
    questions: [
      {
        q: 'Which IPv6 feature most complicates attributing a host by its source address?',
        options: [
          'The 128-bit address length',
          'Multicast replacing broadcast',
          'Hexadecimal notation',
          'SLAAC privacy extensions rotating outgoing addresses every few hours',
        ],
        answer: 3,
        explain: 'Privacy extensions generate fresh random interface identifiers on a timer — one host legitimately presents many addresses. Correlate v6 activity by MAC/interface id, flow continuity or DNS names instead of raw addresses across time.',
        hint: 'Which mechanism exists specifically to make addresses temporary?',
      },
      {
        q: 'A popular external service suddenly resolves through a different country and ASN, and users report TLS certificate warnings. Which network-level incident fits?',
        options: [
          'An MTU black hole',
          'A BGP hijack — someone announced the victim\'s prefix and traffic is steered to an impostor',
          'An OSPF area mismatch',
          'A DHCP exhaustion event',
        ],
        answer: 1,
        explain: 'BGP hijacks redirect whole prefixes: destination geometry changes (geo/ASN), impostor certificates trip warnings, and traffic you do not host arrives at your edge. RPKI and route monitoring defend; recognition of "geometry changed" is the analyst skill.',
        hint: 'Which protocol decides globally who announces which prefixes?',
      },
      {
        q: 'In Kubernetes, why must investigations join by service DNS name plus time window rather than pod IPs?',
        options: [
          'Pod IPs are encrypted',
          'Pod IPs are only assigned at cluster start',
          'Pod IPs churn in seconds as pods reschedule — the stable identity is the Service (virtual IP plus DNS name), DHCP on fast-forward',
          'Kubernetes does not assign IPs at all',
        ],
        answer: 2,
        explain: 'Pod addressing is ephemeral by design; the Service abstraction provides the stable name. Container-era forensics joins on names plus time — exactly like DHCP-era host attribution, just faster.',
        hint: 'How long does a pod IP survive a reschedule?',
      },
    ],
  },
  {
    id: 'net-m6',
    questions: [
      {
        q: 'C2 beaconing is best caught by which statistical property?',
        options: [
          'Regularity — low coefficient of variation in session intervals plus small consistent sizes, visible even through encryption',
          'Total bytes transferred',
          'High diversity in packet payloads',
          'The use of port 443 alone',
        ],
        answer: 0,
        explain: 'Humans are bursty; timers are punctual. Interval regularity (low CoV), consistent small sizes and long durations form the beacon math that works even when TLS hides all content.',
        hint: 'What distinguishes a machine\'s timing from a human\'s?',
      },
      {
        q: 'Which pair is the lateral-movement smoking gun on the wire?',
        options: [
          'Workstation to mail server on IMAP',
          'Workstation to proxy on 443',
          'An LLMNR broadcast for a server\'s name followed by an immediate SMB session from the requester to the RESPONDER\'s IP',
          'Server to DNS recursive resolver',
        ],
        answer: 2,
        explain: 'When DNS "fails" and LLMNR answers, the victim connects to whoever answered — the responder. Broadcast-then-connect-to-responder is Responder-style hash-capture tooling in action.',
        hint: 'Who answered the name query, and where did the client connect next?',
      },
      {
        q: 'What closes the loop after a successful network hunt?',
        options: [
          'Deleting the queries from the SIEM',
          'Waiting for an alert on the same pattern',
          'Escalating everything to the incident response team',
          'Feed-forward — convert the confirmed pattern into a detection rule or a documented cleared-baseline entry',
        ],
        answer: 3,
        explain: 'Hunting pays off twice: the case itself, and the automation. Every confirmed hunt becomes a rule (so the machine hunts it forever) or a baseline note (so the next analyst knows it is benign).',
        hint: 'What should exist after the hunt that did not exist before?',
      },
    ],
  },
]
