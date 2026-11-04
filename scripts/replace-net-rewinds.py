#!/usr/bin/env python3
"""Replace NET_REWIND_QUIZZES in academy-quiz-net.ts with 6 module rewind
quizzes (net-m1..net-m6) matching the 6-level module structure."""
import sys

PATH = '/home/z/my-project/src/lib/soc/academy-quiz-net.ts'
MARKER = '/** Module rewind quizzes'

text = open(PATH, encoding='utf-8').read()
idx = text.index(MARKER)
head = text[:idx].rstrip() + '\n'

new = '''/** Module rewind quizzes — 3 questions per module (6 modules = 18 questions). */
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
          'The victim organization\\'s domain name',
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
          'The bank\\'s mail server must have crashed',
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
          'A BGP hijack — someone announced the victim\\'s prefix and traffic is steered to an impostor',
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
        hint: 'What distinguishes a machine\\'s timing from a human\\'s?',
      },
      {
        q: 'Which pair is the lateral-movement smoking gun on the wire?',
        options: [
          'Workstation to mail server on IMAP',
          'Workstation to proxy on 443',
          'An LLMNR broadcast for a server\\'s name followed by an immediate SMB session from the requester to the RESPONDER\\'s IP',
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
'''

open(PATH, 'w', encoding='utf-8').write(head + new)
print('rewind section replaced')
