// ============================================================
// Academy Live Examples — NET-401 (30 lessons · Network Specialist)
// Simulated artifacts aligned to HTB CDSA (NTA), BTL1/BTL2, GCIA & WCNA.
// Lazy-loaded only when a learner opens a NET-401 lesson.
// ============================================================
import type { LiveExampleMap } from './types'

export const LIVE_EXAMPLES: LiveExampleMap = {
  'net-01': {
    title: 'Reading encapsulation layers across one request',
    format: 'pcap',
    source: 'tshark Frame Dissection (SIMULATED)',
    tier: 'Specialist',
    artifact: `Frame 41: 142 bytes on wire
Ethernet II: Src aa:bb:cc:11:22:33 -> Dst 00:1a:2b:3c:4d:5e  (L2 MAC — changes per hop!)
IPv4:        Src 10.24.8.15 -> Dst 203.0.113.42  TTL=63       (L3 IP — end-to-end!)
TCP:         SrcPort 52410 -> DstPort 443 Flags=[SYN]         (L4 Port — app process!)`,
    spots: [
      { field: 'L2 MAC changes per hop', value: '00:1a:2b:3c:4d:5e', tone: 'context', why: 'Destination MAC is the local gateway router, NOT the remote web server.' },
      { field: 'L3 IP 203.0.113.42', value: '203.0.113.42', tone: 'pivot', why: 'End-to-end destination IP across routers (unless NAT translates source).' },
      { field: 'TTL=63', value: 'TTL=63', tone: 'normal', why: 'Default Windows TTL 128 or Linux 64 minus hop count gives OS/hop clues.' },
      { field: 'DstPort 443 [SYN]', value: '[SYN]', tone: 'signal', why: 'Connection initiation packet — watch for SYN with zero SYN-ACK (scan/drop).' },
    ],
    steps: [
      'Read outward → inward: L2 Ethernet → L3 IP → L4 TCP/UDP → L7 Payload.',
      'Use L2 MAC for local LAN/DHCP blame; L3 IP for external routing.',
      'Use TCP flags ([SYN], [SYN,ACK], [RST], [FIN]) to tell completed vs blocked connections.',
      'Pivot on 5-tuple to proxy/EDR logs.',
    ],
    baseline: 'Outbound HTTPS frames start cleanly with SYN → SYN,ACK → ACK → TLS ClientHello.',
    pivotQuery: { dialect: 'Wireshark', label: 'Show TCP SYN packets only', query: 'tcp.flags.syn == 1 && tcp.flags.ack == 0' },
    trap: { myth: 'Destination MAC address identifies the remote server across the internet.', reality: 'MACs only cross one Layer-2 broadcast segment — routers rewrite them at every hop.' },
    takeaway: 'MAC = next hop · IP = endpoint-to-endpoint · Port = process · Flags = session state.',
    tryView: { view: 'network', label: 'Open Network Inspector' },
  },
  'net-02': {
    title: 'Checking CIDR containment & RFC 1918 vs RFC 5737',
    format: 'table',
    source: 'Subnet Ownership Audit (SIMULATED)',
    tier: 'Specialist',
    artifact: `IP              CIDR SCOPE        RANGE              CLASSIFICATION
10.24.8.15      10.24.0.0/16      10.24.0.1–255.254  Internal RFC 1918
198.51.100.42   198.51.100.0/24   TEST-NET-2         External / Sim docs
172.32.1.5      PUBLIC!           NOT in 172.16/12!  External routed internet!`,
    spots: [
      { field: '172.32.1.5 is PUBLIC!', value: '172.32.1.5', tone: 'signal', why: 'Classic analyst trap: RFC 1918 stops at 172.31.255.255 — 172.32.x.x is public internet!' },
      { field: '10.24.8.15', value: '10.24.0.0/16', tone: 'normal', why: 'Inside private corporate RFC 1918 address space.' },
      { field: 'TEST-NET-2', value: '198.51.100.0/24', tone: 'context', why: 'RFC 5737 documentation block used cleanly for training examples.' },
      { field: '172.16/12 boundary', value: '172.16/12', tone: 'pivot', why: 'Always verify CIDR math instead of eyeballing "172.* means internal".' },
    ],
    steps: [
      'Memorize RFC 1918 exact boundaries: 10.0.0.0/8, 172.16.0.0/12 (172.16–172.31), 192.168.0.0/16.',
      'Flag 172.32+ or 192.169+ as external internet immediately.',
      'Use /24 = 256 IPs (254 usable) and /16 = 65,536 IPs for fast scope sizing.',
      'Check WHOIS/ASN ownership for every external IP before allowlisting.',
    ],
    baseline: 'Internal rules check exact CIDR ranges — never loose string prefixes like "172.".',
    pivotQuery: { dialect: 'KQL', label: 'Find public IPs disguised near RFC 1918 prefixes', query: 'DeviceNetworkEvents | where RemoteIP startswith "172." and not(ipv4_is_private(RemoteIP)) | summarize count() by RemoteIP' },
    trap: { myth: 'Every address starting with 172. is private internal.', reality: 'Only 172.16.0.0 through 172.31.255.255 is private — 172.32.x.x is publicly routable!' },
    takeaway: 'Know exact CIDR boundaries (172.16–172.31) so external C2 never masquerades as internal.',
    tryView: { view: 'network', label: 'Check Subnets in Network' },
  },
  'net-03': {
    title: 'Spotting ARP poisoning & VLAN boundary gaps',
    format: 'log',
    source: 'Switch ARP Table / Zeek Notice (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1557.002'],
    artifact: `11:02:10Z ARP: 10.24.8.1 (Default GW) is at 00:1a:2b:3c:4d:01
11:02:14Z ARP: 10.24.8.1 (Default GW) is at aa:bb:cc:99:88:77  <-- UNSOLICITED DUPLICATE!
Switch port: Port Gi1/0/14 (user jack in lobby!) sending gratuitous ARP replies`,
    spots: [
      { field: 'Gratuitous ARP flip', value: 'aa:bb:cc:99:88:77', tone: 'signal', why: 'Default gateway MAC suddenly changed to a user access port — textbook ARP spoofing!' },
      { field: 'Port Gi1/0/14', value: 'Gi1/0/14', tone: 'pivot', why: 'Shutdown/quarantine switch port Gi1/0/14 physically or via NAC immediately.' },
      { field: '00:1a:2b:3c:4d:01', value: '00:1a:2b:3c:4d:01', tone: 'normal', why: 'Verified core router interface MAC.' },
      { field: '10.24.8.1', value: '10.24.8.1', tone: 'context', why: 'All same-VLAN victims route outbound traffic through the attacker’s MITM laptop.' },
    ],
    steps: [
      'Spot duplicate/unsolicited ARP claims for the gateway IP.',
      'Check if a failover protocol (HSRP/VRRP) legitimately owns virtual MAC flipping.',
      'Trace the rogue MAC to exact switch port via CAM table.',
      'Enable Dynamic ARP Inspection (DAI) + DHCP snooping to prevent repeats.',
    ],
    baseline: 'Gateway MACs remain fixed unless planned HSRP/VRRP failover occurs.',
    pivotQuery: { dialect: 'Wireshark', label: 'Detect duplicate IP-to-MAC ARP claims', query: 'arp.duplicate-address-detected || arp.opcode == 2' },
    trap: { myth: 'A perimeter firewall alerts on ARP poisoning.', reality: 'ARP is Layer-2 same-VLAN traffic — it never crosses routers or hits perimeter sensors!' },
    takeaway: 'Gateway MAC flip on a user port = L2 MITM; shut the port and enable DAI + DHCP snooping.',
    tryView: { view: 'network', label: 'Inspect L2 Telemetry' },
  },
  'net-17': {
    title: 'Catching IPv6 dual-stack & Happy Eyeballs bypasses',
    format: 'log',
    source: 'Firewall IPv4 vs IPv6 Policy (SIMULATED)',
    tier: 'Specialist',
    artifact: `FW-RULE: Block IPv4 dst=203.0.113.88 (APPLIED)
2027-01-12T12:00:01Z DNS AAAA sync-c2.example -> 2001:db8:cafe::88
2027-01-12T12:00:01Z FW-IPv6 ALLOW src=2001:db8:10::4f9c:a2b1 dst=2001:db8:cafe::88:443  (NO BLOCK!)`,
    spots: [
      { field: 'IPv4 blocked, IPv6 ALLOW', value: 'NO BLOCK!', tone: 'signal', why: 'Happy Eyeballs (RFC 8305) fell back to IPv6 and slipped straight past an IPv4-only block.' },
      { field: '2001:db8:cafe::88', value: '2001:db8:cafe::88', tone: 'pivot', why: 'Block the AAAA /64 or DNS domain, never just the IPv4 A record!' },
      { field: 'privacy IID', value: '4f9c:a2b1', tone: 'context', why: 'Randomized IPv6 SLAAC IIDs rotate daily — pivot on /64 + MAC/DHCPv6 DUID.' },
      { field: 'Block IPv4', value: '203.0.113.88', tone: 'normal', why: 'Partial control creates false confidence unless mirrored in IPv6 ACLs.' },
    ],
    steps: [
      'Check AAAA DNS answers alongside A records on every indicator block.',
      'Audit firewall parity: ensure every IPv4 block/monitor rule has an IPv6 twin.',
      'Attribute internal IPv6 hosts using MAC/DHCPv6/NDP cache rather than rotated IIDs.',
      'Watch for Rogue Router Advertisements (RA spoofing) on user VLANs.',
    ],
    baseline: 'Dual-stack estates maintain strict IPv4/IPv6 firewall and SIEM parsing parity.',
    pivotQuery: { dialect: 'SPL', label: 'Find allowed IPv6 egress bypassing IPv4 blocks', query: 'index=firewall ip_version=6 action="ALLOW" dst_domain="sync-c2.example" | stats count by src_ip, dst_ip' },
    trap: { myth: 'Blocking IPv4 cuts off an indicator on modern Windows/Linux networks.', reality: 'Happy Eyeballs races IPv6 concurrently and wins whenever IPv4 fails.' },
    takeaway: 'Always block domains + both A/IPv4 and AAAA/IPv6 — pivot internal hosts via MAC/DUID.',
    tryView: { view: 'network', label: 'Audit Dual-Stack Flows' },
  },
  'net-18': {
    title: 'Recognizing asymmetric routing & MTU blind spots',
    format: 'log',
    source: 'Tap-North Sensor Health (SIMULATED)',
    tier: 'Specialist',
    artifact: `Zeek conn.log (Tap-North):
10.24.9.14 -> 198.51.100.30:443  orig_bytes=4200  resp_bytes=0   conn_state=S1  history=ShAD
Tap-South (secondary WAN):       orig_bytes=0     resp_bytes=912000 (return path ONLY!)`,
    spots: [
      { field: 'resp_bytes=0 on Tap-North', value: 'resp_bytes=0', tone: 'signal', why: 'Asymmetric routing split outbound and inbound packets across two physical links!' },
      { field: 'history=ShAD', value: 'ShAD', tone: 'context', why: 'Client sent data AFTER handshake — missing SYN-ACK means sensor only saw half the stream.' },
      { field: 'Tap-South return path', value: '912000', tone: 'pivot', why: 'Aggregate both WAN taps before calling traffic "unanswered" or dropping IDS alerts.' },
      { field: 'S1', value: 'S1', tone: 'normal', why: 'Expected Zeek state when asymmetric routing hides server responses.' },
    ],
    steps: [
      'Spot unilateral traffic (resp_bytes=0 with high orig_bytes) before declaring packet drop.',
      'Check HA/OSPF/BGP path symmetry across primary and backup uplinks.',
      'Feed both legs into a single Zeek/Suricata cluster so TCP reassembly succeeds.',
      'Document single-leg taps honestly as blind spots.',
    ],
    baseline: 'Balanced IDS/NDR taps see full bidirectional TCP streams (conn_state=SF).',
    pivotQuery: { dialect: 'SPL', label: 'Spot asymmetric Zeek sessions per sensor', query: 'index=zeek sourcetype=zeek:conn conn_state IN ("S1","SHR","SH") | stats count by sensor, id.resp_p' },
    trap: { myth: 'Zero server bytes in Zeek proves the connection failed.', reality: 'Asymmetric routing delivers return packets over a different unmonitored link.' },
    takeaway: 'Verify symmetric tap coverage before interpreting missing reply bytes as dead sessions.',
    tryView: { view: 'network', label: 'Check Sensor Symmetry' },
  },
  'net-04': {
    title: 'Reading TCP handshake vs quiet UDP/NTP abuse',
    format: 'pcap',
    source: 'Zeek / Flow Summary (SIMULATED)',
    tier: 'Specialist',
    artifact: `PROTO  DST_PORT  SRC->DST                  PKTS  BYTES     BEHAVIOR
TCP    445       10.24.8.50->10.24.8.1..20 20    1200      SYN only (REJ/S0) — horizontal scan
UDP    123       10.24.8.19->203.0.113.7   42    89000     monlist / huge reply — NTP anomaly!
UDP    123       10.24.8.19->10.24.0.10    2     152       normal internal NTP sync`,
    spots: [
      { field: 'TCP 445 SYN-only sweep', value: '10.24.8.1..20', tone: 'signal', why: 'Single workstation scanning SMB port 445 across 20 peers = lateral discovery.' },
      { field: 'UDP 123 89KB external', value: '89000', tone: 'signal', why: 'Normal NTP packets are ~76 bytes; 89 KB external UDP/123 signals tunneling or amplification.' },
      { field: 'internal NTP 152B', value: '152', tone: 'normal', why: 'Expected 2-packet time sync with internal NTP stratum server.' },
      { field: '10.24.8.19', value: '10.24.8.19', tone: 'pivot', why: 'Inspect owning binary/service generating external UDP/123 bursts.' },
    ],
    steps: [
      'Spot quiet-protocol anomalies (NTP > 1 KB, ICMP with varying large payloads, unexpected UDP egress).',
      'Distinguish horizontal scans (1 port, many hosts) from vertical scans (many ports, 1 host).',
      'Confirm whether authorized scanner IP owns the SMB sweep.',
      'Check packet sizes and payload frequency.',
    ],
    baseline: 'Standard UDP/123 uses 48-byte NTP payloads strictly to approved internal time servers.',
    pivotQuery: { dialect: 'Wireshark', label: 'Find oversized NTP packets', query: 'udp.port == 123 && frame.len > 150' },
    trap: { myth: 'Allowing UDP 123/53/ICMP everywhere is completely safe.', reality: 'Quiet infrastructure protocols carry stealth tunneling and reflection amplification payloads.' },
    takeaway: 'Check packet size and internal-vs-external target on "quiet" protocols like NTP, DHCP, and ICMP.',
    tryView: { view: 'network', label: 'Review Protocol Logs' },
  },
  'net-06': {
    title: 'Spotting HTTP method, User-Agent & domain-fronting tells',
    format: 'http',
    source: 'Proxy + TLS Metadata (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1090.004'],
    artifact: `TLS SNI:        cdn.trusted-edge.example
HTTP Host hdr:  hidden-c2-panel.example   <-- MISMATCH!
Method/Path:    POST /api/sync   Bytes: 48200
User-Agent:     Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)  <-- STALE 2001 UA!`,
    spots: [
      { field: 'SNI vs HTTP Host mismatch', value: 'hidden-c2-panel.example', tone: 'signal', why: 'Classic domain-fronting mismatch hiding C2 behind a trusted CDN outer SNI!' },
      { field: 'MSIE 6.0 / WinXP UA', value: 'MSIE 6.0', tone: 'signal', why: 'Hardcoded ancient User-Agent on a Windows 11 host screams synthetic script/beacon.' },
      { field: 'cdn.trusted-edge.example', value: 'cdn.trusted-edge.example', tone: 'context', why: 'Firewall SNI-only rules see a clean trusted CDN name.' },
      { field: 'POST /api/sync', value: 'POST /api/sync', tone: 'pivot', why: 'Search proxy logs across the org for the stale MSIE 6.0 User-Agent string.' },
    ],
    steps: [
      'Compare outer TLS SNI with decrypted HTTP Host header whenever TLS inspection exists.',
      'Spot impossible/ancient User-Agents (MSIE 6, curl on non-dev laptops, typo’d Chrome).',
      'Flag rare HTTP POST bursts to generic /api/sync endpoints.',
      'Check TLS cert issuer and JA4+ alongside proxy logs.',
    ],
    baseline: 'Standard browsers send matching SNI === Host with current evergreen Chromium/Edge User-Agents.',
    pivotQuery: { dialect: 'SPL', label: 'Hunt ancient IE/script User-Agents across fleet', query: 'index=proxy user_agent="*MSIE 6.0*" OR user_agent="Go-http-client*" | stats count values(dest) by src_ip, user_agent' },
    trap: { myth: 'Seeing a trusted CDN SNI proves traffic stayed benign.', reality: 'Shared CDNs route inner Host headers (or trusted SaaS APIs) straight to attacker endpoints.' },
    takeaway: 'SNI ≠ Host header + impossible User-Agent = strong C2/fronting lead.',
    tryView: { view: 'network', label: 'Inspect Proxy Logs' },
  },
  'net-13': {
    title: 'Tracing SMTP hops from Received: bottom-to-top',
    format: 'eml',
    source: 'SMTP Wire Trace (SIMULATED)',
    tier: 'Specialist',
    artifact: `Received: from seg01.corp.example by mail.corp.example; 12 Jan 2027 09:00:05Z  (TOP: our box)
Received: from relay-x.bad.example [198.51.100.77] by seg01.corp.example; 09:00:02Z  (REAL ORIGIN!)
Received: from fake-internal.corp.example [10.0.0.1] by relay-x.bad.example; 08:59:59Z (SPOOFABLE!)
MAIL FROM: <bounce@bad.example>  |  From: ceo@corp.example`,
    spots: [
      { field: '198.51.100.77 real origin', value: '198.51.100.77', tone: 'signal', why: 'First untrusted external IP recorded BY OUR trusted gateway (seg01) — cannot be forged!' },
      { field: 'fake-internal [10.0.0.1]', value: 'fake-internal.corp.example', tone: 'normal', why: 'Injected below our gateway by the sender — totally spoofable, ignore it!' },
      { field: 'MAIL FROM vs From', value: 'bounce@bad.example', tone: 'pivot', why: 'Envelope sender ≠ visible header From — verify SPF/DKIM alignment.' },
      { field: 'seg01.corp.example', value: 'seg01.corp.example', tone: 'context', why: 'Our own receiving mail edge anchors the trust boundary.' },
    ],
    steps: [
      'Read Received: headers from TOP down to find the first hop entering your trusted gateway.',
      'Everything BELOW that trusted handoff can be forged by the sender.',
      'Extract real connecting IP (198.51.100.77) and envelope MAIL FROM.',
      'Pivot on connecting IP + Message-ID to purge sibling phishing copies.',
    ],
    baseline: 'Trust only headers stamped by your own receiving MX/SEG boundary.',
    pivotQuery: { dialect: 'SPL', label: 'Find every email relayed from 198.51.100.77', query: 'index=email src_ip="198.51.100.77" | stats count values(subject) by recipient, action' },
    trap: { myth: 'The bottom-most Received: header is always trustworthy.', reality: 'Attackers prepend fake Received: lines claiming 10.0.0.1 before handing mail to your gateway.' },
    takeaway: 'Trace from your trusted MX outward — stop trusting headers written before your boundary.',
    tryView: { view: 'mail', label: 'Analyze Raw EML Headers' },
  },
  'net-14': {
    title: 'Spotting split-tunnel VPN gaps during incident scoping',
    format: 'json',
    source: 'VPN + Proxy Coverage Check (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "user": "k.patel (remote home office)",
  "vpn_mode": "SPLIT_TUNNEL (only 10.0.0.0/8 routed through VPN!)",
  "edr_status": "Online (sees Process + DNS + TCP dest IP)",
  "corp_proxy_logs": "0 rows for 203.0.113.99 (BYPASSED corporate proxy!)"
}`,
    spots: [
      { field: 'SPLIT_TUNNEL', value: 'SPLIT_TUNNEL', tone: 'signal', why: 'Internet traffic exited user’s home router directly — skipping corporate proxy/IDS completely!' },
      { field: '0 rows in proxy', value: '0 rows', tone: 'signal', why: 'Zero proxy hits is a topology blind spot, NOT proof the host avoided 203.0.113.99.' },
      { field: 'edr_status Online', value: 'Online', tone: 'pivot', why: 'Pivot straight to endpoint EDR (DeviceNetworkEvents) to close the missing proxy view!' },
      { field: '10.0.0.0/8', value: '10.0.0.0/8', tone: 'context', why: 'Only corporate internal subnets crossed the encrypted VPN gateway.' },
    ],
    steps: [
      'Check VPN routing mode (full-tunnel vs split-tunnel) before trusting empty proxy logs.',
      'Note IPsec ESP (proto 50) hides inner payload on intermediate taps.',
      'Pivot to endpoint EDR/DNS logs for remote split-tunnel users.',
      'State the split-tunnel gap explicitly in your CDSA/BTL2 report.',
    ],
    baseline: 'Full-tunnel VPN/SASE routes all remote egress through inspection; split-tunnel relies on endpoint EDR.',
    pivotQuery: { dialect: 'KQL', label: 'Recover remote egress from endpoint EDR', query: 'DeviceNetworkEvents | where DeviceName == "LPT-KPATEL" and RemoteIP == "203.0.113.99" | project Timestamp, RemoteUrl, InitiatingProcessFileName' },
    trap: { myth: 'Zero hits in the corporate proxy proves a remote employee never hit the phishing site.', reality: 'Split-tunnel VPN sends internet traffic straight out the home ISP, bypassing proxy completely.' },
    takeaway: 'Check VPN split-tunnel topology first — always verify remote egress on endpoint EDR.',
    tryView: { view: 'network', label: 'Inspect Remote Access Logs' },
  },
  'net-26': {
    title: 'Detecting an Evil-Twin rogue Wi-Fi AP',
    format: 'table',
    source: 'WIDS / Wireless Controller Log (SIMULATED)',
    tier: 'Specialist',
    artifact: `SSID          BSSID              CH  RSSI    AUTH       TRUSTED_INVENTORY?
CorpWiFi      00:1a:2b:88:11:01  36  -62dBm  802.1X     YES (Floor-3 AP)
CorpWiFi      aa:bb:cc:dd:ee:02  6   -34dBm  WPA2-PSK   NO — ROGUE + deauth burst!`,
    spots: [
      { field: 'AUTH mismatch WPA2-PSK', value: 'WPA2-PSK', tone: 'signal', why: 'Fake AP advertises weak PSK/open captive portal instead of enterprise 802.1X.' },
      { field: 'deauth burst', value: 'deauth burst!', tone: 'signal', why: 'Deauthentication frames kick staff off legitimate Floor-3 AP onto the rogue AP.' },
      { field: 'RSSI -34dBm', value: '-34dBm', tone: 'pivot', why: 'Very strong signal means the rogue transmitter is physically close — locate with RF sweep!' },
      { field: 'Floor-3 AP', value: 'YES (Floor-3 AP)', tone: 'normal', why: 'Verified BSSID in wireless controller inventory.' },
    ],
    steps: [
      'Compare BSSID, channel, and auth suite against managed AP inventory.',
      'Correlate simultaneous deauth floods targeting staff laptops.',
      'Locate physically using RSSI strength across neighboring managed APs.',
      'Verify no user entered SSO/domain creds into a captive portal.',
    ],
    baseline: 'All corporate SSIDs use registered BSSIDs and 802.1X/EAP-TLS with zero rogue PSK clones.',
    pivotQuery: { dialect: 'SPL', label: 'Find clients that associated with rogue BSSID', query: 'index=wireless bssid="aa:bb:cc:dd:ee:02" | stats count earliest(_time) latest(_time) by client_mac, username' },
    trap: { myth: 'Matching SSID name proves an AP belongs to the company.', reality: 'Any \$25 adapter can broadcast "CorpWiFi" — always verify BSSID, auth type, and certificate pinning.' },
    takeaway: 'SSID clone + auth downgrade + deauth spike + strong RSSI = locate and check exposed creds.',
    tryView: { view: 'network', label: 'Check Wireless Alerts' },
  },
  'net-09': {
    title: 'Wireshark 4-step workflow: stats → filter → stream → carve',
    format: 'pcap',
    source: 'Wireshark / tshark Drill (SIMULATED)',
    tier: 'Specialist',
    artifact: `$ tshark -r capture.pcap -q -z conv,tcp | head -n 5
10.24.9.14:51022 <-> 203.0.113.44:8080   frames=812  bytes=12400200 (12 MB OUT!)
$ tshark -r capture.pcap -Y "http.request.method == POST && ip.dst == 203.0.113.44"
# Next: Follow -> TCP Stream -> Export Objects -> HTTP -> sha256sum`,
    spots: [
      { field: 'conv,tcp 12 MB OUT', value: '12400200', tone: 'signal', why: 'Always start with Statistics → Conversations to spot heaviest flows in 3 seconds!' },
      { field: 'http.request.method == POST', value: 'POST', tone: 'pivot', why: 'Display filter narrows straight to outbound upload payloads.' },
      { field: 'Export Objects -> HTTP', value: 'Export Objects', tone: 'context', why: 'Carves raw transferred files/scripts for offline hashing (never execute!).' },
      { field: 'capture.pcap', value: 'capture.pcap', tone: 'normal', why: 'Keep read-only original PCAP untouched and hash it before carving.' },
    ],
    steps: [
      'Hash the PCAP, then open Statistics → Conversations / Protocol Hierarchy first.',
      'Apply narrow display filters (-Y) — do NOT scroll frame 1 onward blindly.',
      'Follow TCP/HTTP stream to read command exchanges.',
      'Export transferred objects safely and verify SHA-256 against EDR/TI.',
    ],
    baseline: 'Standard office PCAPs show heavy inbound CDN/HTTPS bytes, not 12 MB plain HTTP POSTs to raw IPs.',
    pivotQuery: { dialect: 'Wireshark', label: 'Filter cleartext POST/GET or suspicious downloads', query: '(http.request.method == "POST") || (http.response.code == 200 && http.content_type contains "octet-stream")' },
    trap: { myth: 'Confusing Wireshark BPF capture filters with display filters.', reality: 'BPF filters DROP uncaptured packets permanently before disk write; display filters only hide rows safely.' },
    takeaway: 'Stats first → targeted display filter → Follow Stream → Export Objects safely.',
    tryView: { view: 'network', label: 'Practice PCAP Triage' },
  },
  'net-27': {
    title: 'Validating IDS rules safely with synthetic Scapy packets',
    format: 'cli',
    source: 'Isolated Lab Validation · VLAN-99 (SIMULATED)',
    tier: 'Specialist',
    artifact: `# Authorized isolated lab ONLY — never target external or prod hosts!
$ python3 -c "from scapy.all import *; \
  send(IP(dst='10.99.0.10')/TCP(dport=80,flags='S')/Raw(b'GET /canary-test HTTP/1.1\\r\\n\\r\\n'))"
Expected: Suricata sid:9000112 fires inside lab SIEM within 15s (count == 1).`,
    spots: [
      { field: 'isolated lab ONLY', value: 'isolated lab ONLY', tone: 'normal', why: 'Strict scope discipline prevents accidental DoS or unauthorized active probing.' },
      { field: '10.99.0.10', value: '10.99.0.10', tone: 'context', why: 'RFC 1918 lab VLAN-99 target approved in exercise register.' },
      { field: 'sid:9000112 fires', value: 'sid:9000112', tone: 'signal', why: 'Proves the entire wire → Suricata → SIEM pipeline actually works end to end!' },
      { field: 'canary-test', value: 'canary-test', tone: 'pivot', why: 'Repeat with slight evasion variant (case/URL encoding) to verify rule robustness.' },
    ],
    steps: [
      'Confirm written authorization and isolated lab subnet (VLAN-99).',
      'Send minimal synthetic traffic matching target behavior with Scapy.',
      'Verify alert lands in SIEM with accurate fields and timestamp.',
      'Clean up test alerts and document variant results.',
    ],
    baseline: 'Detection rules remain unverified hypotheses until real synthetic traffic fires them end to end.',
    pivotQuery: { dialect: 'SPL', label: 'Verify lab Suricata SID fired once', query: 'index=suricata signature_id=9000112 dest_ip="10.99.0.10" | table _time, src_ip, signature' },
    trap: { myth: 'Testing hping3 floods against production proves DDoS resilience.', reality: 'Active flood tests crash production — validate only on authorized isolated lab segments.' },
    takeaway: 'Prove IDS rules with tiny authorized Scapy tests in an isolated lab — never guess they fire.',
    tryView: { view: 'detections', label: 'Verify Rules in Detections' },
  },
  'net-05': {
    title: 'Recognizing DGA churn in DNS NXDOMAIN logs',
    format: 'log',
    source: 'Internal DNS Resolver Log (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1568.002'],
    artifact: `14:01:01Z client=10.24.8.33 q=xqzmplkj9a.example type=A rcode=NXDOMAIN
14:01:02Z client=10.24.8.33 q=bvrtqwn82c.example type=A rcode=NXDOMAIN
14:01:03Z client=10.24.8.33 q=kplmwz41hd.example type=A rcode=NXDOMAIN
14:01:08Z client=10.24.8.33 q=zrftnq81vb.example type=A rcode=NOERROR ans=203.0.113.99`,
    spots: [
      { field: 'NXDOMAIN burst', value: 'NXDOMAIN', tone: 'signal', why: 'Malware cycling random pseudo-domains waiting for the one registered C2 seed.' },
      { field: 'NOERROR hit 203.0.113.99', value: '203.0.113.99', tone: 'signal', why: 'Jackpot! The single domain resolving cleanly reveals the LIVE C2 server.' },
      { field: '10.24.8.33', value: '10.24.8.33', tone: 'pivot', why: 'Isolate 10.24.8.33 and pull process owning outbound port 53 / resolver call.' },
      { field: 'type=A', value: 'type=A', tone: 'context', why: 'Unlike DNS tunneling (TXT/NULL), DGA uses normal A queries looking for a live IP.' },
    ],
    steps: [
      'Flag sudden spikes of unique NXDOMAIN domains from one single workstation.',
      'Immediately check for the 1–2 NOERROR resolutions right after the churn!',
      'Isolate the host and sinkhole/block the resolving domain.',
      'Verify whether DNS forwarder masked the true client IP (check DHCP/EDR).',
    ],
    baseline: 'Human typos generate 1–2 NXDOMAINs/min, never 40 high-entropy consonant strings per minute.',
    pivotQuery: { dialect: 'KQL', label: 'Find hosts with high NXDOMAIN + sudden NOERROR', query: 'DnsEvents | where TimeGenerated > ago(1h) | summarize Nxd=countif(ResultCode==3), Ok=countif(ResultCode==0), Uniq=dcount(Name) by ClientIP | where Nxd > 30 and Uniq > 25' },
    trap: { myth: 'Blocking the NXDOMAIN domains stops the malware.', reality: 'The NXDOMAINs do not even exist — find the ONE resolving NOERROR domain and disinfect the endpoint.' },
    takeaway: 'DGA screams with NXDOMAIN bursts; the quiet NOERROR hit right after shows the active C2.',
    tryView: { view: 'network', label: 'Hunt DNS in Network' },
  },
  'net-24': {
    title: 'Detecting unauthorized DoH (DNS-over-HTTPS) bypass',
    format: 'zeek',
    source: 'Zeek ssl.log + dns.log (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1572'],
    artifact: `# Host 10.24.8.61: internal DNS queries dropped 92% overnight!
ssl.log: 10.24.8.61 -> 1.1.1.1:443       sni=cloudflare-dns.com   alpn=h2  JA4=t13d1516h2_...
ssl.log: 10.24.8.61 -> 198.51.100.77:443 (NO matching dns.log entry on corp resolver!)`,
    spots: [
      { field: 'DNS dropped 92%', value: 'dropped 92%', tone: 'signal', why: 'Sudden silence on internal DNS port 53 signals encrypted DoH/DoT bypassing logging!' },
      { field: 'cloudflare-dns.com', value: 'cloudflare-dns.com', tone: 'pivot', why: 'Known public DoH endpoint — verify browser policy vs unauthorized process.' },
      { field: 'NO matching dns.log', value: 'NO matching dns.log', tone: 'signal', why: 'Raw outbound IP connection without corporate DNS resolution proves DNS bypass.' },
      { field: 'alpn=h2', value: 'alpn=h2', tone: 'context', why: 'DoH rides normal HTTPS/HTTP2 port 443 — blocking port 853 (DoT) alone never catches DoH.' },
    ],
    steps: [
      'Spot workstations contacting known DoH resolvers or IP-direct 443 without prior DNS.',
      'Check browser enterprise policy (often enabled by Chrome/Firefox defaults).',
      'Keep endpoint EDR DNS telemetry (Sysmon EID 22) active — captures pre-encryption!',
      'Enforce corporate resolver via policy rather than whack-a-mole IP blocking.',
    ],
    baseline: 'Managed devices resolve names strictly via internal DNS resolvers with visible dns.log coverage.',
    pivotQuery: { dialect: 'SPL', label: 'Find outbound TLS to IPs without prior DNS lookup', query: 'index=zeek sourcetype=zeek:conn id.resp_p=443 | join type=left id.resp_h [search index=zeek sourcetype=zeek:dns | rename answers as id.resp_h | dedup id.resp_h] | where isnull(query)' },
    trap: { myth: 'Blocking TCP/853 (DoT) stops encrypted DNS completely.', reality: 'DoH hides inside normal port 443 HTTPS — use Sysmon EID 22 + browser policy + direct-IP checks.' },
    takeaway: 'DoH blinds port-53 logs — pair endpoint Sysmon EID 22 with DNS-less TLS hunting.',
    tryView: { view: 'network', label: 'Inspect DoH Flows' },
  },
  'net-25': {
    title: 'Investigating a zero-noise honeytoken / canary tripwire',
    format: 'log',
    source: 'Deception Sensor · canary-nas-01 (SIMULATED)',
    tier: 'Specialist',
    artifact: `2027-01-12T03:04:12Z CANARY HIT: asset=canary-nas-01 (UNADVERTISED!)
Action: SMB share enum \\\\canary-nas-01\\Salaries_2027
Source: 10.24.8.71 (user=m.lopez)  |  Prior 90d legitimate traffic: 0 packets`,
    spots: [
      { field: '0 legitimate packets 90d', value: '0 packets', tone: 'signal', why: 'Deception assets have zero legitimate purpose — near-zero false positive rate!' },
      { field: 'Salaries_2027 lure', value: 'Salaries_2027', tone: 'context', why: 'High-value decoy name catches curious humans and lateral-recon scripts instantly.' },
      { field: '10.24.8.71 / m.lopez', value: '10.24.8.71', tone: 'pivot', why: 'Pivot immediately on m.lopez and 10.24.8.71 across AD, EDR, and NetFlow.' },
      { field: 'canary-nas-01', value: 'canary-nas-01', tone: 'normal', why: 'Keep decoy isolated and non-production with zero real credentials stored.' },
    ],
    steps: [
      'Treat unadvertised canary hits as high-priority active investigation leads.',
      'Quickly exclude authorized scanners/CMDB sweeps (check maintenance register).',
      'Inspect processes, Kerberos tickets, and SMB traffic from 10.24.8.71.',
      'Keep canary placement secret so attackers cannot memorize and skip it.',
    ],
    baseline: 'Canary servers stay silent for weeks — a single touch outside scheduled scans demands immediate triage.',
    pivotQuery: { dialect: 'KQL', label: 'Scope every move from canary hitter 10.24.8.71', query: 'SecurityEvent | where IpAddress == "10.24.8.71" and TimeGenerated > ago(6h) | summarize count() by EventID, Computer, TargetUserName' },
    trap: { myth: 'Storing real passwords on honeypots helps lure bigger hackers.', reality: 'Canaries must hold zero real production value or lateral pivot paths — keep them dead-end decoys.' },
    takeaway: 'Good canaries fire rarely and shout loudly — verify scanner list, then pivot on the hitter instantly.',
    tryView: { view: 'hunt', label: 'Follow Canary Lead' },
  },
  'net-11': {
    title: 'Scoring C2 beacons via interval, jitter & session shape',
    format: 'table',
    source: 'RITA-Style Beacon Scoreboard (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1071.001'],
    artifact: `SRC          DST                CONNS  MED_INT  JITTER  DATA_SYMMETRY  SCORE
10.24.8.44   203.0.113.91       288    60s      12%     0.94 (high!)   0.92  <-- investigate!
10.24.8.12   otel.corp.example  288    60s      0.4%    0.99 (metrics) 0.88  <-- known otelcol`,
    spots: [
      { field: 'SCORE 0.92 -> 203.0.113.91', value: '203.0.113.91', tone: 'signal', why: 'High periodicity to an unknown external IP with variable payload responses.' },
      { field: 'otel.corp.example', value: 'otelcol', tone: 'normal', why: 'Near-zero jitter matches legitimate OpenTelemetry collector — verify binary signer!' },
      { field: 'JITTER 12%', value: '12%', tone: 'context', why: 'Small jitter breaks exact "delta == 60" rules while staying machine-regular.' },
      { field: '10.24.8.44', value: '10.24.8.44', tone: 'pivot', why: 'Resolve socket owner on 10.24.8.44 to separate C2 beacon vs approved updater.' },
    ],
    steps: [
      'Score beacons using connection count + interval regularity + jitter + data size consistency.',
      'Separate known signed collectors (otelcol, MDM, EDR) from unknown binaries.',
      'Watch long-tail low-and-slow beacons (e.g., 1 callback/hour = 24 conns/day).',
      'Always corroborate on endpoint EDR before isolating.',
    ],
    baseline: 'Human traffic bursts wildly; monitoring heartbeats hit known approved SaaS/internal hosts.',
    pivotQuery: { dialect: 'SPL', label: 'Compute interval stddev for suspect host', query: 'index=zeek id.orig_h="10.24.8.44" id.resp_h="203.0.113.91" | streamstats current=f window=1 last(_time) as prev | eval gap=_time-prev | stats avg(gap) stdev(gap) count' },
    trap: { myth: 'Adding 20% jitter makes a C2 beacon completely invisible.', reality: 'Statistical histogram/RITA scoring catches bounded jitter easily across 12–24 hours.' },
    takeaway: 'Regularity identifies candidates — owning binary + destination trust separates C2 from monitoring.',
    tryView: { view: 'network', label: 'Score Beacons in Network' },
  },
  'net-10': {
    title: 'Separating unauthorized recon from scheduled scanners',
    format: 'log',
    source: 'Suricata IDS · Recon Alert (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1046'],
    artifact: `10:02:01Z src=10.24.0.40  ports=22,80,443,445,3389 targets=120  ref=CMDB-SCAN-QUALYS
10:04:19Z src=10.24.8.71  ports=445,5985,3389,1433   targets=88   ref=NONE (Finance laptop!)`,
    spots: [
      { field: 'Finance laptop scanning', value: '10.24.8.71', tone: 'signal', why: 'User workstation probing admin/DB ports (445/5985/3389/1433) across 88 hosts!' },
      { field: 'CMDB-SCAN-QUALYS', value: '10.24.0.40', tone: 'normal', why: 'Registered scanner pool inside approved maintenance schedule.' },
      { field: '5985,3389,1433', value: '5985,3389,1433', tone: 'pivot', why: 'High-value lateral targets — check if ANY SYN succeeded into a session.' },
      { field: '88 targets', value: '88', tone: 'context', why: 'Broad subnet sweep matches post-compromise discovery.' },
    ],
    steps: [
      'Match source IP against CMDB authorized scanner pool and maintenance window.',
      'Check target ports (WinRM 5985, RDP 3389, SMB 445, SQL 1433).',
      'Hunt for successful handshakes immediately after the scan.',
      'Inspect process owning the scanner on 10.24.8.71.',
    ],
    baseline: 'Vulnerability scans originate exclusively from dedicated CMDB scanner subnets during set hours.',
    pivotQuery: { dialect: 'SPL', label: 'Find succeeded connections after recon scan', query: 'index=firewall src_ip="10.24.8.71" action="ALLOW" dst_port IN (445,5985,3389,1433) bytes_in>500 | stats count by dst_ip, dst_port' },
    trap: { myth: 'Any port scan is noisy background noise worth auto-closing.', reality: 'Internal workstation scans of SMB/WinRM/RDP are high-signal lateral-movement precursors.' },
    takeaway: 'Check CMDB scanner identity + window; internal staff laptops scanning admin ports demand immediate triage.',
    tryView: { view: 'network', label: 'Inspect Recon Alerts' },
  },
  'net-15': {
    title: 'Spotting AD Kerberoasting & SMB lateral exec on the wire',
    format: 'pcap',
    source: 'Zeek kerberos.log + smb_files.log (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1558.003', 'T1021.002'],
    artifact: `kerberos.log: client=m.lopez svc=krbtgt/svc_sql cipher=rc4-hmac error=none  (x14 SPNs in 2s!)
kerberos.log: error=KDC_ERR_S_PRINCIPAL_UNKNOWN -> followed by NTLM auth!
smb_files.log: 10.24.8.71 -> 10.24.12.9 path=ADMIN$\\PSEXESVC.exe action=WRITE`,
    spots: [
      { field: 'rc4-hmac x14 SPNs', value: 'rc4-hmac', tone: 'signal', why: 'Classic Kerberoasting signature visible directly in Zeek kerberos.log.' },
      { field: 'ADMIN$\\PSEXESVC.exe', value: 'PSEXESVC.exe', tone: 'signal', why: 'Direct SMB write to ADMIN$ staging remote service execution (PsExec)!' },
      { field: 'KDC_ERR_S_PRINCIPAL_UNKNOWN', value: 'KDC_ERR_S_PRINCIPAL_UNKNOWN', tone: 'pivot', why: 'Forces fallback to NTLM where relay/cracking risk climbs.' },
      { field: 'error=none', value: 'error=none', tone: 'context', why: 'Successful ticket issuance confirms the KDC handed over crackable RC4 ticket material.' },
      { field: '10.24.12.9', value: '10.24.12.9', tone: 'pivot', why: 'Check Event 7045/4697 + Sysmon 1 on target host 10.24.12.9.' },
    ],
    steps: [
      'Spot Kerberos TGS bursts requesting rc4-hmac across multiple SPNs.',
      'Flag ADMIN$/C$/IPC$ writes of service executables (.exe/.dll) over SMB.',
      'Watch KDC_ERR_S_PRINCIPAL_UNKNOWN triggering unexpected NTLM downgrade.',
      'Join wire evidence to DC Event 4769 + target host 7045/4688.',
    ],
    baseline: 'Standard users access file shares (\\dept\\docs), never ADMIN$ executable writes or 14-SPN RC4 bursts.',
    pivotQuery: { dialect: 'Wireshark', label: 'Filter Kerberos RC4 TGS requests', query: 'kerberos.msg_type == 12 && kerberos.etype == 23' },
    trap: { myth: 'Because Kerberos is encrypted, Zeek sees nothing useful.', reality: 'Pre-auth, ticket request types, SPN names, and cipher downgrade (etype 23 / RC4) remain readable!' },
    takeaway: 'Zeek `kerberos.log` (RC4 bursts) + `smb_files.log` (ADMIN$ writes) nail AD attacks on the wire.',
    tryView: { view: 'network', label: 'Trace AD on the Wire' },
  },
  'net-12': {
    title: 'Spotting east-west SSH tunneling & LLMNR poisoning',
    format: 'log',
    source: 'Zeek + Internal Sensor (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1572', 'T1557.001'],
    artifact: `EAST-WEST ALERT: 10.24.8.71 -> 10.24.12.50:22 SSH session dur=6h42m bytes_out=412MB (reverse tunnel?)
LAN UDP/5355: 10.24.8.99 sent spoofed LLMNR reply claiming "print-servr" -> 10.24.8.14 sent NTLMv2!`,
    spots: [
      { field: 'UDP/5355 LLMNR spoof', value: 'LLMNR reply', tone: 'signal', why: 'Responder-style poisoning intercepts typo’d hostname lookups to capture NTLMv2 hashes!' },
      { field: '6h42m SSH 412MB', value: '412MB', tone: 'signal', why: 'Long-lived high-volume east-west SSH session masks SOCKS/port-forward tunneling.' },
      { field: '10.24.8.99', value: '10.24.8.99', tone: 'pivot', why: 'Isolate rogue responder node and disable LLMNR/NBT-NS via GPO tenant-wide.' },
      { field: 'NTLMv2', value: 'NTLMv2', tone: 'context', why: 'Force password reset on 10.24.8.14 user if hash leaked.' },
    ],
    steps: [
      'Remember perimeter firewalls never see same-VLAN east-west pivots.',
      'Flag long-lived SSH/RDP tunnels moving unusual data east-west.',
      'Catch UDP/5355 (LLMNR) and UDP/137 (NBT-NS) replies from non-server laptops.',
      'Disable LLMNR/NBT-NS and enforce SMB signing.',
    ],
    baseline: 'Workstations never answer LLMNR/NBT-NS queries for other hosts or hold 6h SSH tunnels to DB subnets.',
    pivotQuery: { dialect: 'Wireshark', label: 'Catch LLMNR / NBT-NS traffic on LAN', query: 'udp.port == 5355 || udp.port == 137' },
    trap: { myth: 'Perimeter security blocks internal lateral movement.', reality: 'East-west moves stay inside the LAN — internal taps, GPO hardening, and micro-segmentation stop them.' },
    takeaway: 'Kill LLMNR/NBT-NS, enforce SMB signing, and monitor east-west long tunnels.',
    tryView: { view: 'network', label: 'Inspect East-West Flows' },
  },
  'net-07': {
    title: 'Pinpointing where telemetry is born across network zones',
    format: 'table',
    source: 'Zone Segmentation Map (SIMULATED)',
    tier: 'Specialist',
    artifact: `ZONE         TRAFFIC CROSSING         SENSOR PRESENT          BLIND SPOT
Internet→DMZ North-South web          WAF + Edge FW + Suricata Encrypted origin behind CDN
LAN↔LAN      East-West same VLAN      NONE (L2 switch only!)  Core SPAN misses completely!
DMZ→Corp     Tier crossing            Internal FW + Zeek      Healthy checkpoint`,
    spots: [
      { field: 'Core SPAN misses same-VLAN', value: 'Core SPAN misses completely!', tone: 'signal', why: 'Switched same-VLAN frames never cross the routed core uplink.' },
      { field: 'Internal FW + Zeek', value: 'Internal FW + Zeek', tone: 'normal', why: 'High-value choke point catching DMZ-to-internal lateral pivots.' },
      { field: 'Encrypted origin', value: 'Encrypted origin', tone: 'context', why: 'TLS terminates at WAF/CDN — inspect app logs too.' },
      { field: 'WAF + Edge FW', value: 'WAF + Edge FW', tone: 'pivot', why: 'Keep WAF in Block mode (not Audit-only) and retain CDN true-client-IP headers.' },
    ],
    steps: [
      'Trace traffic physically before assuming logs exist.',
      'Flag same-VLAN L2 blindness honestly during lateral-movement hunts.',
      'Compensate for L2 gaps with endpoint EDR/Windows Firewall logs.',
      'Place strict policy choke points between DMZ, Corp, and Crown-Jewel zones.',
    ],
    baseline: 'Every zone crossing passes a stateful firewall + flow/Zeek sensor with documented true-client IP.',
    pivotQuery: { dialect: 'KQL', label: 'Fill same-VLAN blind spot using endpoint events', query: 'DeviceNetworkEvents | where LocalIP startswith "10.24.8." and RemoteIP startswith "10.24.8." and RemotePort in (445,3389,5985)' },
    trap: { myth: 'A single SPAN port on the core router sees all company traffic.', reality: 'Local Layer-2 east-west traffic between adjacent laptops never climbs to the core router.' },
    takeaway: 'Map the physical sensor seat first — use endpoint EDR wherever L2 switches blind SPAN ports.',
    tryView: { view: 'network', label: 'View Zone Architecture' },
  },
  'net-08': {
    title: 'Choosing firewall vs NetFlow vs Zeek vs PCAP',
    format: 'table',
    source: 'Evidence Hierarchy Card (SIMULATED)',
    tier: 'Specialist',
    artifact: `SOURCE     RETENTION  PROVES                                BLIND TO
NetFlow    90–365d    Who talked to whom, bytes, cadence    Payload, DNS names, TLS SNI
Firewall   30–90d     Allow/Deny decision, NAT translation  East-west same VLAN
Zeek       30–90d     Protocol metadata, JA4+, DNS, SMB     Full raw packet bytes
PCAP       Hours–7d   Ground-truth wire bytes & carving     Encrypted TLS payload`,
    spots: [
      { field: 'NetFlow 1:1 vs sampled', value: 'bytes, cadence', tone: 'context', why: '1:100 sampled NetFlow drops tiny 48-byte beacons — confirm sampling ratio!' },
      { field: 'Zeek JA4+/DNS/SMB', value: 'JA4+, DNS, SMB', tone: 'normal', why: 'Best everyday SOC hunting ratio of depth vs storage cost.' },
      { field: 'PCAP hours retention', value: 'Hours–7d', tone: 'pivot', why: 'Trigger rolling PCAP capture quickly before short ring buffers overwrite!' },
      { field: 'Encrypted payload', value: 'Encrypted TLS payload', tone: 'signal', why: 'PCAP never breaks modern PFS TLS 1.3 without key logs or endpoint hooks.' },
    ],
    steps: [
      'Start wide/cheap (NetFlow 90d), narrow to Zeek metadata, then carve PCAP if retained.',
      'Check NetFlow sampling rate (1:1 vs 1:100) before beacon math.',
      'Remember PCAP is priceless for cleartext carving and useless against unlogged TLS keys.',
      'Join network IP/port + UTC time back to endpoint ProcessGuid.',
    ],
    baseline: 'Mature SOCs keep 1:1 flow + Zeek long-term and rolling PCAP strictly on high-risk choke points.',
    pivotQuery: { dialect: 'SPL', label: 'Verify NetFlow sampling vs 1:1 coverage', query: 'index=netflow | stats count sum(bytes) avg(sample_rate) by exporter' },
    trap: { myth: 'Full PCAP everywhere is the only real network forensics.', reality: 'Storage costs destroy PCAP retention in days — Zeek + 1:1 flows unlock 90-day retroactive hunts.' },
    takeaway: 'Match the question to the cheapest sensor that proves it — and always check sampling rate.',
    tryView: { view: 'network', label: 'Compare Telemetry Sources' },
  },
  'net-16': {
    title: 'Reading ZTNA / SASE identity-aware proxy decisions',
    format: 'json',
    source: 'ZTNA Policy Engine Log (SIMULATED)',
    tier: 'Specialist',
    artifact: `{
  "user": "r.singh@meridianfreight.example",
  "app": "Internal ERP Admin",
  "device_posture": "UNMANAGED_HOME_PC",
  "decision": "DENY",
  "reason": "ZTNA requires compliant Intune certificate + FIDO2 session"
}`,
    spots: [
      { field: 'UNMANAGED_HOME_PC', value: 'UNMANAGED_HOME_PC', tone: 'signal', why: 'Identity passed, yet device-posture check blocked access from an unmanaged device.' },
      { field: 'decision DENY', value: 'DENY', tone: 'normal', why: 'Zero-trust policy enforced per-app least privilege instead of broad VPN LAN access.' },
      { field: 'r.singh', value: 'r.singh', tone: 'pivot', why: 'Verify whether r.singh attempted ERP Admin intentionally or suffered stolen-cred replay!' },
      { field: 'compliant Intune cert', value: 'Intune certificate', tone: 'context', why: 'Moves perimeter from office subnet to user + device + risk.' },
    ],
    steps: [
      'Read ZTNA denials as identity + device-posture + app context together.',
      'Check if a stolen password triggered access attempts from unmanaged devices.',
      'Verify emergency break-glass access remains tested and monitored.',
      'Confirm NAC stops rogue devices plugging into physical office ports.',
    ],
    baseline: 'ZTNA grants per-application sessions only when identity AND device posture pass.',
    pivotQuery: { dialect: 'KQL', label: 'Find repeated ZTNA posture denials per user', query: 'CloudAppEvents | where ActionType == "ZTNA_DENY" | summarize count(), make_set(ObjectName) by AccountDisplayName, IPAddress' },
    trap: { myth: 'Zero Trust removes the need for internal network logging.', reality: 'Post-auth SaaS/ERP abuse and compromised compliant laptops still require continuous monitoring.' },
    takeaway: 'ZTNA logs bind user + device posture + app — treat unmanaged-device denials as credential leads.',
    tryView: { view: 'triage', label: 'Review Access Denials' },
  },
  'net-19': {
    title: 'Investigating AWS VPC Flow Logs & Security Group drift',
    format: 'log',
    source: 'AWS VPC Flow Log (v2) (SIMULATED)',
    tier: 'Specialist',
    artifact: `2 111122223333 eni-0a9f 198.51.100.55 10.40.2.19 41200 22 6 18 1420 1768212000 1768212060 ACCEPT OK
2 111122223333 eni-0a9f 10.40.2.19 203.0.113.88 55102 443 6 420 19840000 1768212060 1768212120 ACCEPT OK`,
    spots: [
      { field: 'SSH port 22 ACCEPT', value: ' 22 6 ', tone: 'signal', why: 'Public external IP reached SSH/22 directly on a private-looking EC2 ENI — Security Group opened 0.0.0.0/0!' },
      { field: '19.8 MB outbound', value: '19840000', tone: 'signal', why: 'Immediate follow-on upload right inside the next 60s window.' },
      { field: 'eni-0a9f', value: 'eni-0a9f', tone: 'pivot', why: 'Map ENI ID → EC2 InstanceId → CloudTrail AuthorizeSecurityGroupIngress event!' },
      { field: 'ACCEPT OK', value: 'ACCEPT OK', tone: 'context', why: 'Remember stateful SGs allow return packets automatically; NACLs are stateless.' },
    ],
    steps: [
      'Parse VPC Flow fields: version, account, ENI, src, dst, sport, dport, proto, pkts, bytes, action.',
      'Join ENI ID to EC2 instance and check CloudTrail for recent SG rule changes.',
      'Check if IAM instance profile keys were exfiltrated via IMDS.',
      'Replace public SSH 22 with SSM Session Manager / bastion.',
    ],
    baseline: 'Production EC2 Security Groups never accept SSH/RDP from 0.0.0.0/0.',
    pivotQuery: { dialect: 'SPL', label: 'Find public SSH accepts in VPC Flow Logs', query: 'index=vpcflow dstport=22 action="ACCEPT" NOT cidrmatch("10.0.0.0/8", srcaddr) | stats sum(bytes) by interface_id, srcaddr, dstaddr' },
    trap: { myth: 'EC2 instance IDs appear inside basic VPC Flow Logs.', reality: 'Flow logs record ENI IDs (`eni-*`) — map historical ENI ownership even after container/EC2 termination!' },
    takeaway: 'Map ENI → EC2 → CloudTrail SG change; never leave TCP/22 or 3389 open to the internet.',
    tryView: { view: 'network', label: 'Inspect Cloud Flows' },
  },
  'net-21': {
    title: 'Authoring a crisp, fast Suricata IDS rule',
    format: 'sigma',
    source: 'Suricata local.rules (SIMULATED)',
    tier: 'Specialist',
    artifact: `alert http $HOME_NET any -> $EXTERNAL_NET any (msg:"ET-CUSTOM Outbound Suspicious Sync POST"; \
  flow:established,to_server; http.method; content:"POST"; \
  http.uri; content:"/api/v1/beacon"; startswith; \
  http.user_agent; content:"MSIE 6.0"; fast_pattern; \
  classtype:trojan-activity; sid:9001042; rev:1;)`,
    spots: [
      { field: 'flow:established,to_server', value: 'flow:established,to_server', tone: 'normal', why: 'Skips half-open noise and evaluates strictly outbound client requests.' },
      { field: 'fast_pattern', value: 'fast_pattern', tone: 'normal', why: 'Guides Suricata’s multi-pattern matcher to the rarest literal string for wire speed!' },
      { field: 'http.uri sticky buffer', value: 'http.uri', tone: 'context', why: 'Constrains match strictly to normalized URI buffer instead of slow full packet.' },
      { field: 'sid:9001042', value: '9001042', tone: 'pivot', why: 'Use local reserved SID range (9000000+) and bump rev on every edit.' },
    ],
    steps: [
      'Specify direction ($HOME_NET -> $EXTERNAL_NET) and flow:established,to_server.',
      'Use protocol sticky buffers (http.uri, http.method, tls.sni) — never raw packet regexes.',
      'Put fast_pattern on the most selective literal to protect sensor CPU.',
      'Test against a PCAP replay (`suricata -r test.pcap`) before promoting to IPS.',
    ],
    baseline: 'Well-tuned Suricata rules drop zero packets and match cleanly against benign PCAP corpora.',
    pivotQuery: { dialect: 'CLI', label: 'Test rule syntax & replay against PCAP', query: 'suricata -T -S local.rules && suricata -r test.pcap -S local.rules -l ./out' },
    trap: { myth: 'HTTP content rules catch malicious POST payloads over TLS 1.3.', reality: 'Suricata cannot inspect ciphertext — pair with tls.sni/JA4+ rules or endpoint inspection.' },
    takeaway: 'Sticky buffers + flow direction + fast_pattern + PCAP replay keep IDS fast and accurate.',
    tryView: { view: 'detections', label: 'Practice Rule Craft' },
  },
  'net-22': {
    title: 'Reading JA4+ fingerprints across encrypted TLS 1.3',
    format: 'log',
    source: 'Zeek ssl.log · JA4+ (SIMULATED)',
    tier: 'Specialist',
    artifact: `JA4: t13d1516h2_8daaf6152771_e5627efa2ab1   (Chrome/Edge managed fleet: 410 hosts)
JA4: t13d090800_a11f4c9200e1_19cc0021b8f0   (Unknown C2 Go/custom binary: 1 host!)
# Format: t(TLS) 13(v1.3) d(SNI present) 15(ciphers) 16(exts) h2(ALPN)`,
    spots: [
      { field: 't13d090800 unique client', value: 't13d090800', tone: 'signal', why: 'Only 1 host emits this custom TLS stack fingerprint across a 410-host fleet!' },
      { field: 't13d1516h2 normal fleet', value: 't13d1516h2', tone: 'normal', why: 'Common managed browser profile — baseline noise.' },
      { field: 'd = SNI present', value: 'd(SNI present)', tone: 'context', why: 'Prefix "i" means raw IP without SNI — even more anomalous for outbound HTTPS!' },
      { field: 'a11f4c9200e1', value: 'a11f4c9200e1', tone: 'pivot', why: 'JA4 sorts cipher/extension lists (unlike JA3) so TLS GREASE randomization cannot evade it!' },
    ],
    steps: [
      'Decode the JA4 prefix: proto, TLS version, SNI presence (d vs i), cipher/ext count, ALPN.',
      'Compare fleet prevalence (410 hosts vs 1 rare host).',
      'Watch for "i" (no SNI) on outbound 443 connecting to raw IPs.',
      'Pivot the rare JA4 across 30 days to locate sibling infected endpoints.',
    ],
    baseline: 'Standard corporate laptops share a tiny handful of managed browser and OS JA4 profiles.',
    pivotQuery: { dialect: 'SPL', label: 'Hunt rarest outbound JA4 TLS fingerprints', query: 'index=zeek sourcetype=zeek:ssl | stats dc(id.orig_h) as hosts values(server_name) by ja4 | where hosts <= 2 | sort hosts' },
    trap: { myth: 'JA3 works identically on modern TLS 1.3 browsers.', reality: 'Chrome/Edge randomize extension order (GREASE), fracturing JA3 hashes — JA4+ solves that by sorting!' },
    takeaway: 'Use JA4+ (not fragile JA3) and stack-count rarest TLS client stacks across your fleet.',
    tryView: { view: 'network', label: 'Hunt JA4+ in Network' },
  },
  'net-23': {
    title: 'Hunting long-tail sessions with Zeek + Brim/Arkime',
    format: 'table',
    source: 'Zeek Flow Rollup (SIMULATED)',
    tier: 'Specialist',
    artifact: `UID     ORIG_H       RESP_H          DUR_SEC   ORIG_BYTES  RESP_BYTES  SERVICE
C9a11   10.24.9.14   198.51.100.22   14420     24100000    12000       ssl (4h steady drip!)
C9a12   10.24.9.15   192.0.2.40      4800      42000       31000000    ssl (video stream)`,
    spots: [
      { field: '4h steady upload', value: '24100000', tone: 'signal', why: '24 MB out vs 12 KB back over 4 hours flags low-and-slow reverse shell or drip exfil.' },
      { field: '31 MB download', value: '31000000', tone: 'normal', why: 'High inbound byte ratio matches normal media/update download.' },
      { field: '198.51.100.22', value: '198.51.100.22', tone: 'pivot', why: 'Pivot UID C9a11 into ssl.log for SNI/JA4 and correlate endpoint PID.' },
      { field: 'DUR_SEC 14420', value: '14420', tone: 'context', why: '4-hour open TLS session exceeds normal short web requests.' },
    ],
    steps: [
      'Sort 24h Zeek conn.log by duration AND outbound-to-inbound byte ratio.',
      'Separate inbound video/software pulls from outbound uploads.',
      'Check SNI/JA4 in ssl.log before escalating.',
      'Pull PCAP slice quickly if ring buffer still covers the start time.',
    ],
    baseline: 'Standard HTTPS requests last seconds; sustained multi-hour uploads belong strictly to approved sync tools.',
    pivotQuery: { dialect: 'SPL', label: 'Find long outbound-heavy Zeek flows', query: 'index=zeek sourcetype=zeek:conn duration>3600 orig_bytes>resp_bytes*5 | table _time, id.orig_h, id.resp_h, duration, orig_bytes, resp_bytes' },
    trap: { myth: 'Total bytes transferred is the best hunt filter.', reality: 'A 10 GB Windows ISO download is harmless; a 24 MB 4-hour reverse upload can steal your source repo.' },
    takeaway: 'Filter Zeek flows by Duration × Outbound Ratio to spot stealthy long sessions at scale.',
    tryView: { view: 'hunt', label: 'Run Flow Scale Hunt' },
  },
  'net-28': {
    title: 'Auditing NDR sensor health & packet-drop blindness',
    format: 'table',
    source: 'NDR Fleet Health Monitor (SIMULATED)',
    tier: 'Specialist',
    artifact: `SENSOR       UTIL_PCT  DROP_PCT  LAST_CONN_UTC         ALERT_RATE/DAY
ndr-hq-01    54%       0.02%     2027-01-12T15:00Z     4.2 (Healthy)
ndr-dc-02    99%       18.40%    2027-01-12T15:00Z     0.0 (BLIND — NIC saturated!)`,
    spots: [
      { field: '18.40% packet drop', value: '18.40%', tone: 'signal', why: 'Nearly 1 in 5 frames dropped silently — TCP streams break and IDS signatures miss!' },
      { field: 'ALERT_RATE 0.0', value: '0.0 (BLIND', tone: 'signal', why: 'Zero alerts on a saturated 99% CPU sensor is blindness, NOT clean traffic!' },
      { field: '0.02% healthy', value: '0.02%', tone: 'normal', why: 'Sub-0.5% packet drop keeps reassembly and analytics trustworthy.' },
      { field: 'ndr-dc-02', value: 'ndr-dc-02', tone: 'pivot', why: 'Load-balance TAP traffic or scale sensor workers and log the blind window.' },
    ],
    steps: [
      'Track packet-drop %, CPU %, and capture heartbeat alongside alert rates.',
      'Investigate any sensor dropping >1% of frames OR falling suddenly to 0 alerts.',
      'Remember SPAN ports silently drop excess frames during micro-bursts — optical TAPs protect visibility.',
      'Report degraded sensor windows inside incident coverage statements.',
    ],
    baseline: 'Healthy optical TAP + NDR maintains <0.5% capture drops and steady baseline event volume.',
    pivotQuery: { dialect: 'SPL', label: 'Alert when Zeek capture loss exceeds 1%', query: 'index=zeek sourcetype=zeek:capture_loss percent_lost>1 | stats max(percent_lost) by host' },
    trap: { myth: 'Green "Online" icon guarantees the NDR saw every packet.', reality: 'A saturated sensor stays green while quietly discarding 20%+ of frames from memory rings.' },
    takeaway: 'Monitor capture_loss % daily — a silent 99%-CPU sensor hides breaches behind zero alerts.',
    tryView: { view: 'dashboard', label: 'Check Sensor Health' },
  },
  'net-20': {
    title: 'Joining Wire + Endpoint + Identity into one truth',
    format: 'table',
    source: 'Three-Plane Join · CRIMSON TOLL (SIMULATED)',
    tier: 'Specialist',
    artifact: `PLANE      KEY JOIN                    EVIDENCE
Identity   j.alvarez + 02:14Z          VPN logon (198.51.100.77) -> RDP Type 10
Endpoint   FRT-APP-02 + ProcessGuid    th.exe PID 4120 -> freight-rates.7z
Network    10.24.12.2 + 187 flows      60s ± 12s -> updates-cdn[.]example:443`,
    spots: [
      { field: 'Three independent planes', value: 'Identity', tone: 'normal', why: 'Triangulating Identity + Endpoint + Network eliminates single-sensor false claims.' },
      { field: 'ProcessGuid', value: 'ProcessGuid', tone: 'pivot', why: 'Connects network socket 5-tuple straight to exact executable + parent chain.' },
      { field: 'freight-rates.7z', value: 'freight-rates.7z', tone: 'signal', why: 'Corroborates staging prior to observed 187 C2 flows.' },
      { field: 'updates-cdn[.]example', value: 'updates-cdn[.]example', tone: 'signal', why: 'Defanged indicator ready for firewall/DNS block and org-wide sweep.' },
    ],
    steps: [
      'Pick stable join keys: timestamp UTC + host/IP/port (wire↔EDR) + user/session (EDR↔IAM).',
      'Verify each claim cites at least two planes where telemetry allows.',
      'List missing planes honestly (e.g., no proxy payload capture).',
      'Deliver a unified timeline answering Who, How, Where, What left, and What remains unknown.',
    ],
    baseline: 'Strong incident reconstructions agree identically across IAM, host, and network timestamps.',
    pivotQuery: { dialect: 'KQL', label: 'Join Zeek-like egress with EDR binary owner', query: 'DeviceNetworkEvents | where RemoteUrl == "updates-cdn.example" | join kind=inner DeviceProcessEvents on InitiatingProcessId, DeviceName | project Timestamp, DeviceName, AccountName, FileName, RemoteIP' },
    trap: { myth: 'One log source tells the entire intrusion story.', reality: 'Wire sees bytes not users; IAM sees users not processes; EDR sees processes until tampered.' },
    takeaway: 'Join Identity + Endpoint + Network on UTC + ProcessGuid + 5-tuple for airtight proof.',
    tryView: { view: 'incidents', label: 'Reconstruct in Link Analysis' },
  },
  'netu-01': {
    title: 'Investigating HTTP/3 & QUIC via Zeek quic.log',
    format: 'zeek',
    source: 'Zeek quic.log · UDP/443 (SIMULATED)',
    tier: 'Specialist',
    artifact: `uid=Q19m orig_h=10.24.9.14 resp_h=203.0.113.88 resp_p=443 proto=udp
version=RFC9000 sni=cdn-sync.example ja4=q13d0405h3_... cid_migrations=3`,
    spots: [
      { field: 'UDP/443 QUIC', value: 'proto=udp', tone: 'context', why: 'HTTP/3 runs over encrypted UDP/443 — TCP-only HTTP parsers completely miss it!' },
      { field: 'cid_migrations=3', value: 'cid_migrations=3', tone: 'signal', why: 'Connection ID migration tracks a single session even if client IP flips (Wi-Fi → cellular).' },
      { field: 'ja4 q13d prefix', value: 'q13d0405h3', tone: 'pivot', why: '"q" denotes QUIC; stack-count rare QUIC JA4 profiles across endpoints.' },
      { field: 'cdn-sync.example', value: 'cdn-sync.example', tone: 'signal', why: 'Check domain age and owning process via endpoint EDR.' },
    ],
    steps: [
      'Ensure firewall/IDS inspects UDP/443 alongside TCP/443 (or forces controlled fallback if uninspected).',
      'Use Zeek quic.log to capture Initial-packet SNI, version, JA4, and Connection ID migrations.',
      'Pair QUIC flow metadata with endpoint EDR for process attribution.',
      'Never report "zero HTTP hits" without checking UDP/443 QUIC logs.',
    ],
    baseline: 'Modern browsers negotiate HTTP/3 over UDP/443 to major CDNs (Google/Cloudflare/M365).',
    pivotQuery: { dialect: 'Wireshark', label: 'Inspect QUIC Initial handshake SNI', query: 'quic && tls.handshake.extensions_server_name' },
    trap: { myth: 'Proxy logs on TCP/443 see all modern browser web traffic.', reality: 'HTTP/3 bypasses legacy TCP-only inspection via UDP/443 — monitor quic.log and EDR.' },
    takeaway: 'UDP/443 QUIC blinds TCP-only rules — inspect Initial SNI, JA4 (`q13...`), and EDR together.',
    tryView: { view: 'network', label: 'Inspect QUIC Flows' },
  },
  'netu-02': {
    title: 'Detecting SaaS-fronted & Telegram Bot API C2',
    format: 'log',
    source: 'Egress Proxy + EDR Process Join (SIMULATED)',
    tier: 'Specialist',
    attck: ['T1102.002'],
    artifact: `2027-01-12T16:10:02Z host=FIN-WS-08 proc=powershell.exe -> https://api.telegram.org/bot7219.../sendDocument
2027-01-12T16:11:14Z host=FIN-WS-08 proc=chrome.exe     -> https://graph.microsoft.com/v1.0/me/drive`,
    spots: [
      { field: 'powershell -> api.telegram.org', value: 'api.telegram.org', tone: 'signal', why: 'Living-off-the-cloud C2: finance PowerShell posting documents to a Telegram Bot API!' },
      { field: 'bot token in URI', value: '/bot7219...', tone: 'pivot', why: 'Never call live bot API tokens from corp IP — isolate host and extract chat/exfil scope offline.' },
      { field: 'chrome -> graph.microsoft.com', value: 'chrome.exe', tone: 'normal', why: 'Legitimate browser accessing M365 Graph/OneDrive.' },
      { field: 'sendDocument', value: 'sendDocument', tone: 'signal', why: 'Data exfiltration over an allowed encrypted SaaS domain.' },
    ],
    steps: [
      'Judge SaaS destinations by *calling process* (browser vs powershell/curl/unsigned binary).',
      'Group allowed SaaS APIs (Telegram, Discord webhooks, GitHub raw, Dropbox) into high-signal rules.',
      'Block unauthorized bot/webhook egress at the proxy for non-approved OUs.',
      'Pivot on the local process to discover staging archives and persistence.',
    ],
    baseline: 'Standard Windows endpoints have zero business sending files from PowerShell to Telegram/Discord APIs.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt scripts hitting Telegram / Discord APIs', query: 'DeviceNetworkEvents | where RemoteUrl has_any ("api.telegram.org","discord.com/api/webhooks") and InitiatingProcessFileName !in~ ("chrome.exe","msedge.exe","firefox.exe")' },
    trap: { myth: 'You cannot detect C2 hosted on Microsoft, Google, or Telegram.', reality: 'The destination looks trusted — the *initiating process* + URI verb (sendDocument) exposes it immediately.' },
    takeaway: 'Defend living-off-the-cloud C2 by watching *which process* talks to SaaS APIs, not just blocking domains.',
    tryView: { view: 'hunt', label: 'Hunt Cloud-Fronted C2' },
  },
}
