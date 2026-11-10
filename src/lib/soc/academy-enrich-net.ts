// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · NET-401
// Network Forensics Specialist: packets, protocols, DNS, TLS,
// Wireshark/Zeek craft, C2/tunneling, IDS/IPS, flow analytics,
// NDR operations, incident reconstruction.
// All samples are SYNTHETIC TRAINING DATA written for this
// lesson. Public addresses use RFC 5737 documentation ranges;
// internal addresses use RFC 1918 space.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const NET_ENRICH: TrackEnrichment = {

  'net-01': {
    intro: 'Every network investigation bottoms out in the same question: what actually crossed the wire? This lesson builds the layered mental model — frames, packets, segments, application data — that lets you read any capture or flow record and know which layer produced which field, and therefore what each log source can and cannot tell you.',
    prereqs: ['l1-03'],
    baseline: [
      { context: 'Layer attribution of evidence', normal: 'Analysts name the layer a field belongs to (MAC = L2, IP = L3, ports = L4, URI = L7) before interpreting it', suspicious: 'Layer confusion: expecting MAC addresses across routers, judging "ports" in a firewall log as application truth', note: 'The layer model is an evidence model: each telemetry source sees one or two layers, and its claims stop there' },
      { context: 'Encapsulation intuition', normal: 'Reading a capture, analysts can say what headers wrap the payload at each hop and what changed en route', suspicious: 'Surprise that the same conversation shows different source addresses at different capture points', note: 'NAT and tunneling rewrite headers; the payload survives — the fact that powers both attack hiding and forensics' },
      { context: 'MTU and fragmentation', normal: 'Path-MTU discovery working; fragmentation rare on healthy links', suspicious: 'Excessive small fragments (signature-evasion shapes); all-fragment traffic patterns', note: 'Fragmentation itself is normal — per-flow fragment volume and size distribution decide' },
    ],
    evidence: [
      {
        label: 'One request, dissected per layer', source: 'Wireshark capture view (synthetic training data)',
        kind: 'pcap',
        content: `Frame 4127: 214 bytes on wire (synthetic)
  [Arrival: 09:14:35.933 | Interface: core-choke-01]
Ethernet II (L2): Src 00:1a:2b:3c:04:dd, Dst 00:11:22:33:44:55
  -> NEXT HOP only: the MAC changes every routed hop
Internet Protocol v4 (L3): Src 10.10.24.31, Dst 203.0.113.99
  TTL 117 (started 128 at the host: 11 hops so far)
  Identification 0x4f2a, DF set
Transmission Control Protocol (L4): Src port 51322, Dst 443
  Seq 1, Ack 1, ACK+PSH -> mid-conversation data
  [Stream index 38: 14 packets so far]
Hypertext Transfer Protocol over TLS (L5-7): encrypted
  -> application bytes: 187; only metadata is visible`,
        fields: [
          { name: 'Ethernet (L2) row', meaning: 'MAC addresses are per-segment: valid only until the next router — never a host identity across networks' },
          { name: 'TTL 117', meaning: 'hop count as distance evidence: TTL 128-start means 11 routers between host and capture point' },
          { name: 'Stream index', meaning: 'Wireshark\'s conversation grouping: the analyst\'s unit of investigation, not the packet' },
        ],
        proves: 'The layer-by-layer read: what each header contributes and what the capture can honestly claim',
        doesNotProve: 'Application content — TLS ended the visibility at byte counts and timing',
        correlateWith: ['flow records for the same stream', 'endpoint process attribution', 'TLS metadata analysis'],
      },
      {
        label: 'The same conversation, three capture points', source: 'Multi-vantage capture lab (synthetic training data)',
        kind: 'pcap',
        content: `CAPTURE POINT A — host segment:
  10.10.24.31:51322 -> 203.0.113.99:443  (src MAC: host nic)
CAPTURE POINT B — after the edge NAT (RFC 1918 -> public):
  198.51.100.2:40012 -> 203.0.113.99:443 (src MAC: NAT gw)
  translation table on gw: 10.10.24.31:51322 <=> 198.51.100.2:40012
CAPTURE POINT C — destination side (unavailable to us; shown
  for the model): arrives with B's addresses; internal
  org structure unknown.

INVESTIGATION IMPLICATIONS:
 1. correlating A-side and B-side records REQUIRES the NAT
    translation table + timestamps (ports get reused)
 2. the destination sees only 198.51.100.2 — blocking OUR
    outbound IP punishes the whole office behind that NAT
 3. per-internal-host attribution from B alone is IMPOSSIBLE
    without the translation log — a common analyst error`,
        fields: [
          { name: 'the translation table line', meaning: 'the join key between pre-NAT and post-NAT records — plus timestamps because ports recycle' },
          { name: 'implication 3', meaning: 'the classic NAT attribution error: treating the translated source as the host' },
        ],
        proves: 'Why vantage point determines truth: the same conversation tells three different stories from three captures',
        doesNotProve: 'Anything about the destination side without its cooperation',
        correlateWith: ['NAT/firewall translation logs', 'DHCP leases for the internal IP at that time', 'flow telemetry at each vantage'],
      },
    ],
    interview: [
      'Name the layer each of these belongs to: MAC, TTL, port, SNI — and which log sources see each.',
      'Why can\'t you attribute a post-NAT connection to an internal host without the translation table?',
      'What does TTL tell you forensically?',
    ],
    refs: [
      { label: 'RFC 791 (IP), 793 (TCP), 894 (IP over Ethernet)', note: 'the layer ground truth' },
      { label: 'Kurose & Ross — Computer Networking: A Top-Down Approach (encapsulation chapters)', note: 'the standard teaching text for the layered model' },
    ],
    summary: {
      keyPoints: [
        'Layers are evidence boundaries: MAC is per-segment, IP routes, ports transport, application data only with protocol visibility.',
        'NAT rewrites identity per-vantage: correlating sides needs translation tables + timestamps.',
        'TTL, stream indexes and byte counts are quiet forensic fields — read them deliberately.',
      ],
      next: 'Next: IPv4 addressing and subnetting — the analyst math that powers scoping questions.',
    },
  },

  'net-02': {
    intro: 'Subnetting is the scoping language of network investigations: "which assets could this affect", "is that source inside our space", "what does /22 versus /24 mean for blast radius" — questions you must answer in seconds, mentally. This lesson drills the math until CIDR boundaries, broadcast domains and aggregation become reflexes rather than calculations.',
    prereqs: ['net-01'],
    baseline: [
      { context: 'CIDR reading speed', normal: 'Analysts parse /8 through /32 on sight: network size, mask, boundary alignment', suspicious: 'Counting on fingers mid-incident; treating a /16 as "about 250 addresses"', note: 'Drill until boundaries are instant — scoping math under pressure is where errors multiply blast-radius claims' },
      { context: 'Containment scope decisions', normal: 'Isolation decisions stated with the exact prefix affected and its boundary justification', suspicious: 'Blocking "the 10.10 subnet" that actually contains three business units', note: 'The prefix IS the containment decision: state it precisely, and know what else lives inside it' },
      { context: 'Broadcast and network addresses in use', normal: 'Gateway at .1; no traffic sourced from network/broadcast addresses', suspicious: 'Traffic sourcing FROM .0 or .255 addresses — structurally wrong, spoofing-shaped', note: 'Source-address sanity is the cheapest high-signal check in any capture or flow review' },
    ],
    evidence: [
      {
        label: 'The scoping math, worked live', source: 'Case worklog (synthetic training data)',
        kind: 'other',
        content: `QUESTION: the compromised host is 10.10.24.31/19 —
what is the blast-radius segment, exactly?

THE MATH (mental, shown slowly):
 /19 = 32-19 = 13 host bits = 8,190 addresses
 /19 block size in third octet = 2^(19-16) = 8 → .24 falls
   in the block 10.10.24.0 – 10.10.31.255
 network: 10.10.24.0/19   broadcast: 10.10.31.255
 hosts in scope: 10.10.24.1 – 10.10.31.254

WHAT LIVES THERE (the CMDB join — always the next step):
 10.10.24.0/24  — workstations (sales) [1,214 hosts]
 10.10.25.0/24  — workstations (finance) [186]
 10.10.26.0/24  — printers/IoT [211]
 10.10.27-29/24 — DHCP pools
 10.10.30.0/24  — the segment's default gateway + core
 10.10.31.0/24  — RESERVED (expansion; currently empty)

SCOPING CONSEQUENCE: "isolate the /19" touches 1,600+
 devices including the gateway — the actual containment ran
 at the /24 level (10.10.24.0/24) with host-level EDR for
 the confirmed-affected machines. The prefix math prevented
 both over- and under-blocking.`,
        fields: [
          { name: 'the /19 block-size derivation', meaning: 'the third-octet block arithmetic: 2^(prefix-16) = 8 → boundaries land on .24 (multiples of 8)' },
          { name: 'the CMDB join step', meaning: 'address math finds the segment; the inventory tells you what it means' },
          { name: 'the scoping consequence', meaning: 'prefix precision converting directly into containment decisions that hit exactly what they should' },
        ],
        proves: 'Subnet math as an operational scoping skill, not exam trivia',
        doesNotProve: 'That segments equal security zones — that mapping is the architecture lesson (net-07)',
        correlateWith: ['CMDB segment inventory', 'the VLAN/segmentation map', 'containment runbooks'],
      },
      {
        label: 'Aggregation and the attribution trap', source: 'Case review (synthetic training data)',
        kind: 'other',
        content: `TRAP CASE: "attacks from 203.0.113.0/24" [SYNTHETIC]

THE CLAIM AS WRITTEN: "sustained attacks from 203.0.113.0/24"
THE REALITY (checked against the doc-range knowledge):
 203.0.113.0/24 is TEST-NET-3 (RFC 5737) — documentation
 range, not routable Internet space. In TRAINING data it
 appears as a placeholder; in REAL telemetry, traffic
 claiming this source is spoofed or misconfigured gear.

THE CORRECTED ANALYSIS (what the analyst should have done):
 1. recognize the documentation range ON SIGHT (5737's
    three blocks: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24)
 2. ask why it appears: spoofed source (anti-spoofing gap?),
    internal test rig leaking, or vendor placeholder config
 3. never write "attacks from <doc-range>" as external fact
    — and never assign it an ASN or geo (it has neither)

THE GENERAL RULE: attribution starts with address-class
verification: RFC 1918 (private), RFC 5737 (docs), 169.254/16
(link-local), 100.64/10 (CGNAT), multicast, reserved. Every
one of these classes changes the story before enrichment
even begins.`,
        fields: [
          { name: 'the doc-range recognition', meaning: 'TEST-NET ranges are instant context: not real infrastructure, no ASN, no geo — spoofed or config noise' },
          { name: 'the corrected questions', meaning: 'presence of unroutable sources is itself a finding (anti-spoofing gaps, leaking test rigs)' },
        ],
        proves: 'Address-class literacy as the zeroth step of network attribution',
        doesNotProve: 'Source identity in any case — classes bound the interpretation; they never identify',
        correlateWith: ['RFC 5737/1918/3927 (APIPA) knowledge', 'anti-spoofing (uRPF) configuration', 'the address-plan inventory'],
      },
    ],
    interview: [
      'Work this live: 172.16.19.77/20 — network, broadcast, size, and what the third-octet boundary tells you.',
      'Traffic arrives sourced from 203.0.113.44. What are your first two thoughts?',
      'Why is "block the /16" usually wrong, and what replaces it?',
    ],
    refs: [
      { label: 'RFC 1918, RFC 5737, RFC 3927 — the address classes you must recognize on sight', note: 'short, load-bearing RFCs' },
      { label: 'RFC 4632 — CIDR architecture', note: 'the aggregation model behind the math' },
    ],
    summary: {
      keyPoints: [
        'Subnet boundaries read on sight: /8–/32, block arithmetic, exact host ranges.',
        'Scoping = prefix math + CMDB join: what the segment contains decides containment.',
        'Address classes (private/doc/link-local/CGNAT) precede all attribution; doc ranges have no ASN or geo.',
      ],
      next: 'Next: switching, routing, ARP, VLANs and NAT — how packets actually cross networks.',
    },
  },

  'net-03': {
    intro: 'Between two endpoints sits a chain of switches, routers, ARP tables, VLANs and NAT devices — each making decisions your evidence reflects. This lesson traces the journey at L2/L3 so you can reconstruct paths, understand segmentation evidence, and debug why an alert shows traffic where "it should not be".',
    prereqs: ['net-02'],
    baseline: [
      { context: 'ARP behavior', normal: 'ARP requests/replies within a segment; entries aging out and re-requesting; gratuitous ARP on failover', suspicious: 'Two MACs claiming one IP (conflict or spoofing); one MAC claiming many IPs (virtualization... or an attacker answering everything)', note: 'ARP truth is per-segment and per-moment: capture-time state, not history — the DHCP-vs-ARP attribution difference matters' },
      { context: 'VLAN/segmentation evidence', normal: 'Traffic patterns respecting the VLAN map; inter-VLAN flows only via the routing/firewall layer', suspicious: 'L2 protocols (ARP, mDNS) crossing VLAN boundaries — something is bridging that should not be', note: 'Cross-VLAN L2 chatter is a segmentation failure signature: find the bridge before interpreting anything above it' },
      { context: 'NAT states', normal: 'Translation entries matching active conversations; aging after idle timeouts; port preservation where possible', suspicious: 'Port exhaustion (massive fan-out behind one NAT); translation-table misses when correlating logs (timing vs retention)', note: 'Translation logs with timestamps are mandatory for attribution — port reuse makes time-window matching part of the query' },
    ],
    evidence: [
      {
        label: 'The path of one packet, reconstructed', source: 'Network investigation worklog (synthetic training data)',
        kind: 'other',
        content: `RECONSTRUCTION: how did 10.10.24.31 reach 203.0.113.99?

STEP 1 — host: default route via 10.10.24.1 (the segment gw)
STEP 2 — L2 within 10.10.24.0/24: ARP for the gateway MAC
  (the host's ARP table, captured live: 10.10.24.1 ->
   00:11:22:33:44:55, the core switch SVI)
STEP 3 — routing: the core routes 0.0.0.0/0 -> edge-fw
  (hop visible in the flow record: same conversation, src
   MAC = core, next MAC = firewall)
STEP 4 — the edge firewall/NAT: translation table entry
  10.10.24.31:51322 <=> 198.51.100.2:40012 (created 09:14:35,
  logged with second precision)
STEP 5 — ISP handoff: our /29 advertised space, source now
  the NAT public IP

THE INVESTIGATION USE:
 - flow logs at the core showed the pre-NAT truth (internal)
 - firewall logs showed post-NAT truth (public)
 - ONLY the translation entry joined them: without its
   09:14:35 timestamp, port-reuse ambiguity would have
   matched wrong conversations (the port had been recycled
   3 times that hour)
 - TTL evidence corroborated: destination-side (partner-
   shared data) showed 198.51.100.2 with TTL 117 = our
   standard 11-hop path`,
        fields: [
          { name: 'STEP 2 (ARP table)', meaning: 'per-segment L2 state: correct at capture moment, gone in minutes — capture it when triaging' },
          { name: 'STEP 4 timestamps', meaning: 'translation entries + time windows: the mandatory join keys under port reuse' },
          { name: 'TTL corroboration', meaning: 'the quiet field confirming path length independently of every log' },
        ],
        proves: 'Path reconstruction as a reproducible procedure: L2 state, routing hops, NAT joins, TTL corroboration',
        doesNotProve: 'The ISP-internal path — beyond your vantage without provider cooperation',
        correlateWith: ['core/edge flow logs', 'NAT translation records', 'the TTL baseline per destination'],
      },
      {
        label: 'The ARP anomaly — one MAC, many IPs', source: 'Sensor capture (synthetic training data)',
        kind: 'pcap',
        content: `ARP TRAFFIC, segment 10.10.24.0/24 (synthetic capture):

09:41:02  who-has 10.10.24.31? tell 10.10.24.1
09:41:02  reply   10.10.24.31 is-at 00:1a:2b:3c:04:dd  (host)
...
10:14:55  who-has 10.10.24.31? tell 10.10.24.7
10:14:55  reply   10.10.24.31 is-at 00:50:56:aa:bb:01  ← DIFFERENT MAC
10:15:01  reply   10.10.24.44 is-at 00:50:56:aa:bb:01  (same new MAC)
10:15:04  reply   10.10.24.31 is-at 00:50:56:aa:bb:01  (again)
10:15:09  reply   10.10.24.52 is-at 00:50:56:aa:bb:01  (again)

READING (two hypotheses, both needing verification):
 H1: a virtualization host answering for its guests — the
    00:50:56 OUI is VMware; a misconfigured vSwitch replying
    for addresses it should not
 H2: ARP spoofing — an attacker claiming multiple addresses
    to intercept segment traffic

THE VERIFICATION THAT SEPARATED THEM:
 - the switch's MAC table (CAM) showed 00:50:56:aa:bb:01 on
   ONE physical port, trunked to the ESX host → H1
 - no unexplained traffic followed (the intercepting
   hypothesis would show flows toward the wrong MAC)
VERDICT: virtualization misconfiguration (benign); network
team fixed the vSwitch. The finding recorded — the NEXT time
this pattern appears, the two-hypothesis check starts from
this case.`,
        fields: [
          { name: 'the many-IPs-one-MAC pattern', meaning: 'ARP truth violations are high-signal but two-sided: virtualization is the benign twin of spoofing' },
          { name: 'the CAM-table verification', meaning: 'the switch\'s own L2 truth (which port owns the MAC) settles what the capture alone cannot' },
        ],
        proves: 'ARP anomaly triage with the two-hypothesis discipline and a decisive verification step',
        doesNotProve: 'That benign outcomes are typical — the same pattern with flows toward the attacker MAC is interception; always check both',
        correlateWith: ['switch CAM tables', 'flows involving the contested IPs', 'the virtualization inventory'],
      },
    ],
    interview: [
      'Reconstruct a packet\'s path for me: which state and logs do you need at each hop?',
      'One MAC answers ARP for five IPs. Give both hypotheses and the single check that separates them.',
      'Why do NAT attribution joins need second-precision timestamps?',
    ],
    refs: [
      { label: 'RFC 826 (ARP), RFC 4448? no — see ARP: RFC 826 + gratuitous ARP behavior in RFC 5227', note: 'L2 resolution ground truth (RFC 5227 covers IPv4 address conflict detection)' },
      { label: 'IEEE OUI registry — vendor prefixes for MAC attribution', note: 'the OUI lookup that seeded H1' },
    ],
    summary: {
      keyPoints: [
        'Paths reconstruct from: host routes, ARP state (per-segment, per-moment), routing hops, NAT translations, TTL corroboration.',
        'Cross-VLAN L2 traffic means a rogue bridge — fix segmentation interpretation before anything above it.',
        'ARP anomalies are two-sided (virtualization vs spoofing); the switch CAM table is the decider.',
      ],
      next: 'Next: IPv6 — the dual-stack blind spot most SOC programs still have.',
    },
  },

  'net-17': {
    intro: 'IPv6 runs on most estates whether the SOC tracks it or not — dual-stack hosts prefer it, attackers use it to bypass IPv4-centric controls, and its addressing model breaks IPv4 intuitions (no broadcast, no traditional scanning, SLAAC addresses that change). This lesson makes IPv6 a first-class investigation surface instead of a blind spot.',
    prereqs: ['net-03'],
    baseline: [
      { context: 'Estate IPv6 presence', normal: 'Known IPv6 enablement state per segment: disabled, dual-stack, or v6-only; monitoring covers both families', suspicious: 'IPv6 active on hosts with zero SIEM coverage of v6 flows — the classic gap; or "we don\'t use IPv6" that a live capture disproves', note: 'Audit first: link-local (fe80::/10) alone means the stack is alive; global addresses (2000::/3) mean it reaches out' },
      { context: 'Address stability', normal: 'SLAAC privacy extensions rotating interface identifiers; stable addresses where applications need them; EUI-64-derived addresses revealing MACs', suspicious: 'Investigators keying hunts on one IPv6 address and finding "nothing" after privacy rotation aged it out', note: 'IPv6 attribution keys on the /64 prefix (the segment) more than the host address — rotation is by design' },
      { context: 'Scanning and discovery shapes', normal: 'No broadcast: discovery via multicast (ff02::1 all-nodes); sequential scanning impractical across 64-bit host space', suspicious: 'Traffic that only makes sense with v6 knowledge: C2 over v6 to bypass v4 egress filters; tunneling (6to4, Teredo relics) hiding flows', note: 'Attackers scan the /64\'s low addresses and use multicast sweeps; your detection logic must match those shapes, not v4 habits' },
    ],
    evidence: [
      {
        label: 'The dual-stack audit, run honestly', source: 'Network audit (synthetic training data)',
        kind: 'other',
        content: `IPV6 PRESENCE AUDIT — segment 10.10.24.0/24 [SYNTHETIC]

FINDING 1 — link-local only (fe80::/10):
  all 30 sampled workstations have fe80:: addresses (the
  stack is ALIVE); 4 also have global addresses via RA

FINDING 2 — the router advertisement source:
  RAs on the segment originate from the gateway's v6 address
  — plus ONE UNEXPECTED RA source (fe80::5054:ff:aa:bb)
  traced to a lab router someone connected: rogue RA, users
  could be v6-routed through a lab device (fixed: port
  disabled; the audit caught an incident-in-waiting)

FINDING 3 — coverage gaps:
  flow telemetry: v4 only (v6 not exported from the sensors)
  firewall policy: v4 rules with implicit-permit v6 defaults
  DNS: AAAA records for 3 internal services (so v6 IS used)

REMEDIATION LEDGER (the audit's product):
  sensors: enable v6 flow export; firewall: explicit v6
  policy; rogue RA: port shut + alerting on new RA sources;
  monitoring: v6 column added to the baseline dashboards`,
        fields: [
          { name: 'FINDING 2 (rogue RA)', meaning: 'the audit\'s catch: an unauthorized router announcing v6 default routes — user traffic silently re-routed' },
          { name: 'the implicit-permit default', meaning: 'firewalls with v4-only rulesets often default-allow v6: the control gap attackers know' },
        ],
        proves: 'IPv6 as an audit surface with concrete findings (rogue RA, coverage gaps) — not a theoretical concern',
        doesNotProve: 'That v6 was attacked — it proves exposure and gaps; the remediation closes both',
        correlateWith: ['router-advertisement monitoring', 'firewall v6 policy review', 'sensor v6 export config'],
      },
      {
        label: 'The v6 C2 bypass, detected', source: 'Hunt program records (synthetic training data)',
        kind: 'netflow',
        content: `HUNT: egress flows grouped by family — the v4/v6 split
[SYNTHETIC DATA]

QUERY: all external flows by (ip_family, dest, port), 7d:
  v4: 2.1M flows to expected destinations; the usual picture
  v6: 3,100 flows — 2,880 of them to ONE destination:
    [2001:db8:acad:1::99]:443 (doc-prefix, synthetic)
    from 11 hosts, periodic ~6h intervals, small payloads

THE INVESTIGATION:
 - the destination resolves (AAAA) to a domain matching the
   ExampleLoader infrastructure PATTERN (naming + registrar,
   the L2-23 cluster keys)
 - the 11 hosts: the same campaign's victim set (matches
   the v4 case timeline) — the C2 had a v6 FALLBACK
 - WHY IT WORKED: egress filtering enforced on v4 only; the
   v6 path had no block rules (the audit's FINDING 3 gap,
   now weaponized)

OUTCOME: v6 added to the IOC blocks; the hunt now runs
per-family by default; the detection gap closed at the
policy layer (explicit v6 egress rules).`,
        fields: [
          { name: 'the per-family grouping', meaning: 'the hunt that found this: family as a first-class dimension — v6 visibility was a group-by away' },
          { name: 'the 6h fallback cadence', meaning: 'the campaign\'s redundancy: v4 primary (12 min), v6 fallback (6h) — quiet backup channels are a real pattern' },
        ],
        proves: 'The v6 blind spot exploited in a realistic shape, and the per-family hunting that catches it',
        doesNotProve: 'That v6 is inherently more malicious — it is inherently less WATCHED; that asymmetry was the vulnerability',
        correlateWith: ['the v4 campaign timeline', 'egress policy for both families', 'AAAA/passive-DNS for v6 destinations'],
      },
    ],
    interview: [
      'How do you audit an estate\'s actual IPv6 exposure — the three findings you expect?',
      'Why do IPv6 hunts key on the /64 rather than the host address?',
      'Describe a realistic v6 C2 bypass and the control that closes it.',
    ],
    refs: [
      { label: 'RFC 4291 (IPv6 addressing), RFC 4862 (SLAAC), RFC 4941 (privacy extensions)', note: 'the addressing model that breaks v4 intuitions' },
      { label: 'RFC 6104/6105 — rogue IPv6 router advertisement problems', note: 'the rogue-RA attack class the audit catches' },
    ],
    summary: {
      keyPoints: [
        'Audit v6 presence: link-local means alive, global means reachable, RAs name the routers (watch for rogues).',
        'Firewalls with v4-only rulesets often implicitly permit v6 — close the policy gap explicitly.',
        'Hunt per address family; key v6 attribution on the /64 prefix; expect privacy-extension rotation.',
      ],
      next: 'Next: dynamic routing and high availability — the paths packets take when links fail.',
    },
  },

  'net-18': {
    intro: 'Routing is not static: failover, load-sharing and dynamic protocols decide which path packets take minute to minute — and investigators who assume one path misread asymmetric evidence (responses on a different link than requests). This lesson covers the routing-protocol basics analysts need: how paths change, what failover looks like in telemetry, and why asymmetry is normal.',
    prereqs: ['net-03'],
    baseline: [
      { context: 'Path stability', normal: 'Stable primary paths with occasional failover events (link flaps, maintenance); telemetry showing symmetric flows per path', suspicious: 'Frequent unplanned path changes; flows whose return traffic takes paths with no corresponding monitoring; mysterious one-way capture data', note: 'Asymmetric routing is NORMAL in redundant networks: requests on link A, replies on link B — captures on one link show half-conversations by design' },
      { context: 'Failover events', normal: 'Announced maintenance failovers; brief convergence blips; telemetry gaps matching documented convergence times', suspicious: 'Silent failovers outside maintenance (failing hardware? tampering?); routing-protocol events with no corresponding physical explanation', note: 'Correlate routing events with physical-layer logs (interface up/down) — protocol changes without physical causes deserve investigation' },
      { context: 'Routing-protocol chatter', normal: 'Stable neighbor adjacencies; keepalives at protocol cadence', suspicious: 'New adjacencies from unexpected peers; advertisements for networks nobody deployed', note: 'Routing protocols trust their peers — an unauthorized adjacency is the network accepting a liar' },
    ],
    evidence: [
      {
        label: 'Asymmetric routing, misread then understood', source: 'Case review (synthetic training data)',
        kind: 'netflow',
        content: `THE CONFUSION (as first seen):
 analyst captures on ISP-link-A: full HTTP conversations
 to a partner service, normal. Captures on ISP-link-B
 (added later "for completeness"): ONLY THE RESPONSE
 HALVES of the same conversations — src = partner,
 dst = us, no matching request packets on that link.

FIRST (WRONG) INTERPRETATION: "unsolicited inbound traffic
from the partner — possible attack or misconfiguration"

THE ROUTING TRUTH:
 policy-based routing sends outbound >512KB flows to
 link-B (load-sharing rule); the partner's replies follow
 their default route back via link-B too. Result: requests
 on A, replies on B — by design since the capacity upgrade.

THE LESSON (recorded in the team playbook):
 1. one-directional capture data is EXPECTED under
    asymmetric routing — check the routing policy before
    the security interpretation
 2. the flow TELEMTRY (bidirectional accounting per flow)
    was correct all along; only the packet CAPTURES were
    one-sided — know which evidence type you are reading
 3. verification: compare flow bytes per direction against
    the capture-side byte counts — they reconcile exactly
    when asymmetry is the explanation`,
        fields: [
          { name: 'the one-sided captures', meaning: 'half-conversations as a routing artifact, not an attack — the classic misread' },
          { name: 'flow-vs-capture distinction', meaning: 'flows account both directions per record; captures show only what crossed THAT sensor' },
        ],
        proves: 'Asymmetric routing understood and verified — preventing a false incident from path behavior',
        doesNotProve: 'That all one-way traffic is benign — unsolicited inbound IS the scan/exfil-response shape; the routing check separates the two cases',
        correlateWith: ['routing-policy documentation', 'interface counters both links', 'bidirectional flow records'],
      },
    ],
    interview: [
      'Why do one-sided captures happen in healthy networks, and how do you verify the explanation?',
      'What routing events correlate with physical causes — and what does it mean when they do not?',
      'Why does asymmetric routing produce one-sided captures, and how do you verify the explanation?',
    ],
    refs: [
      { label: 'RFC 2328 (OSPF v2) / RFC 5340 (OSPFv3), RFC 4271 (BGP-4)', note: 'the dominant dynamic-routing protocols; read for event vocabulary' },
      { label: 'RFC 2992 (analysis of equal-cost multipath)', note: 'why load-sharing splits conversations asymmetrically' },
    ],
    summary: {
      keyPoints: [
        'Paths change dynamically: failover and load-sharing are normal, silent ones are findings.',
        'Asymmetry is expected: requests and replies may traverse different links — reconcile flows before interpreting captures.',
        'Routing events without physical causes deserve the same scrutiny as any unexplained change.',
      ],
      next: 'Next: TCP, UDP and the quiet protocols — sessions, ports, DHCP and NTP as evidence.',
    },
  },

  'net-04': {
    intro: 'TCP and UDP are the two behaviors all transport evidence reflects: connection-oriented with state, or fire-and-forget. Around them hum the quiet protocols — DHCP handing out addresses, NTP keeping time — whose correct operation every other evidence source silently depends on. This lesson makes the transport layer and its quiet companions readable as evidence, with the accuracy the master prompt demands.',
    prereqs: ['net-01'],
    baseline: [
      { context: 'TCP session health', normal: 'Handshakes completing, retransmissions rare, orderly FIN teardown; long-lived idle sessions with keepalives', suspicious: 'SYN without SYN-ACK (filtered? down? scan?), resets mid-conversation, heavy retransmission on one path — each has benign AND hostile readings', note: 'The honest taxonomy: incomplete handshakes mean blocked/unreachable/scanning — never automatically "malicious scan"; the source context decides' },
      { context: 'UDP patterns', normal: 'DNS/DHCP/NTP chatter; streaming and VoIP flows; short request-response pairs', suspicious: 'Sustained high-volume UDP to one external destination (tunneling-shaped); UDP to unusual ports (data movement outside inspected protocols)', note: 'UDP "sessions" are inferred from flow aggregation — timing heuristics, not protocol truth; state that in your claims' },
      { context: 'DHCP/NTP operation', normal: 'DORA cycles completing; lease renewals at 50% lifetime; NTP sync with small offsets', suspicious: 'Lease conflicts, rogue DHCP offers, NTP jumps — the quiet protocols failing quietly corrupts EVERY downstream timestamp', note: 'Timestamp integrity is evidence integrity: NTP health checks are part of incident review, not just ops' },
    ],
    evidence: [
      {
        label: 'The DORA exchange, read as evidence', source: 'Packet capture (synthetic training data)',
        kind: 'dhcp',
        content: `DHCP DISCOVER (broadcast, src 0.0.0.0 -> ff:ff:ff:ff:ff:ff)
  client MAC 00:1a:2b:3c:04:dd, xid 0x3f2a1b
  option 55: parameter-request-list (the client's wants)
DHCP OFFER (from 10.10.24.1)
  yiaddr 10.10.24.187, lease 8h, server-id 10.10.24.1
DHCP REQUEST (client broadcasts: "I accept 10.10.24.187")
DHCP ACK (server confirms; lease begins)

THE FORENSIC VALUE:
 1. the MAC-IP binding with a TIMESTAMP: the join key for
    every other log on that segment (NAT, flows, auth)
 2. the OFFER source distinguishes the REAL DHCP server
    from rogues (any other source offering = finding)
 3. lease lifetime bounds the attribution window: at 8h
    leases, yesterday's IP may be someone else's machine

THE QUIET PROTOCOLS' RULE: DHCP builds the address map,
NTP builds the clock map. Every timeline this course ever
built assumes both were healthy — verify them first when
timelines misbehave.`,
        fields: [
          { name: 'the DISCOVER-broadcast pattern', meaning: 'the DORA shape (Discover, Offer, Request, Ack) — the protocol that makes IP attribution time-bound' },
          { name: 'the rogue-OFFER check', meaning: 'offers from non-server sources = rogue DHCP, the address-map poison' },
          { name: 'the lease-window note', meaning: 'IP attribution is (address, window) pairs — never address alone' },
        ],
        proves: 'DHCP as the attribution foundation: bindings with timestamps, server verification, bounded windows',
        doesNotProve: 'Static assignments — reservations and fixed IPs bypass DORA; those live in the IPAM inventory',
        correlateWith: ['IPAM/reservation records', 'NTP sync logs', 'the NAT translation table (same timestamp-join discipline)'],
      },
      {
        label: 'TCP states — the honest taxonomy', source: 'Telemetry analysis (synthetic training data)',
        kind: 'pcap',
        content: `PATTERN 1 — SYN, no reply (one source, sequential targets):
  reading: filtered port OR host down OR scan — the SOURCE
  context decides: known scanner = Tuesday; user workstation
  sweeping server ports = recon-shaped (investigate)
  NEVER: "incomplete handshake = malicious" as a blanket.

PATTERN 2 — SYN flood shape (SYNs from many/spoofed sources
  to one target, no completion, volume):
  reading: DoS attempt (or a misbehaving load balancer's
  health checks after a backend died — check the health-
  check config before paging)

PATTERN 3 — mid-stream RST:
  reading: application-level rejection (server said no),
  middlebox injection (firewall resetting), or stack
  response to delays. Compare WHO sent the RST and what
  preceded it — the RST is a sentence, not a verdict.

PATTERN 4 — heavy retransmission on ONE conversation:
  reading: path quality (loss), receiver trouble, or
  exfil-shaped data the receiver cannot keep up with —
  the byte-count asymmetry decides which story fits.

THE LESSON: TCP is RELIABLE-ORIENTED, not a guarantee of
delivery — it retries, orders and detects errors, and
sessions still die from partitions, resets and time-outs.
Every pattern above has benign and hostile twins; the
SOURCE and CONTEXT are the discriminators, always.`,
        fields: [
          { name: 'PATTERN 1 framing', meaning: 'the master-prompt accuracy rule embodied: incomplete handshakes get readings, not verdicts' },
          { name: 'PATTERN 3 (RST)', meaning: 'resets are sentences with authors: identify the sender before interpreting the meaning' },
          { name: 'THE LESSON block', meaning: 'TCP as reliable-ORIENTED (retries, ordering, error detection), never an unconditional delivery guarantee' },
        ],
        proves: 'TCP-state literacy with the benign/hostile twin discipline throughout',
        doesNotProve: 'Intent for any single pattern — the taxonomy names readings; sources and context complete them',
        correlateWith: ['the scanner allow-list', 'health-check configurations', 'path-quality metrics'],
      },
    ],
    interview: [
      'Walk through DORA and explain why DHCP logs are mandatory for IP attribution.',
      'A capture shows SYNs with no replies from one workstation to 40 servers. What are your readings, in order?',
      'Why is calling TCP "guaranteed delivery" wrong, and what is the correct description?',
    ],
    refs: [
      { label: 'RFC 793 (TCP), RFC 768 (UDP), RFC 2131 (DHCP), RFC 5905 (NTP)', note: 'the transport and quiet-protocol ground truth' },
      { label: 'RFC 1122 — requirements for Internet hosts (retransmission and reliability semantics)', note: 'the precise language for what TCP does and does not promise' },
    ],
    summary: {
      keyPoints: [
        'TCP is reliable-oriented: retries, ordering, error detection — sessions still die; never claim unconditional delivery.',
        'Incomplete handshakes have three standard readings (filtered/down/scan) — source context, not the pattern alone, decides.',
        'DHCP DORA produces the time-bound address map; rogue OFFERs poison it; NTP underwrites every timestamp.',
      ],
      next: 'Next: HTTP, HTTPS and TLS — reading the web stack as evidence.',
    },
  },

  'net-06': {
    intro: 'Most C2, exfiltration and phishing infrastructure speaks HTTP or its encrypted twin. Reading the web stack — request anatomy, status-code semantics, TLS handshake metadata — turns proxy logs and captures into behavioral evidence even when payloads are encrypted. This lesson makes the web layer readable, with TLS visibility handled honestly (ECH included).',
    prereqs: ['net-04'],
    baseline: [
      { context: 'HTTP log reading', normal: 'Request sequences matching application patterns: GET-heavy browsing, API calls with consistent headers, expected status-code distributions', suspicious: 'POST-heavy flows to non-API destinations; uniform request intervals; URIs with parameter-as-command shapes; 200s following error-fingerprint sequences (the L1 lesson\'s transition pattern, at depth)', note: 'Status codes are behavior: the 4xx→2xx transition is exploitation; the 5xx probe rhythm is testing; read them as sentences' },
      { context: 'TLS metadata visibility', normal: 'SNI-based destination logging, certificate details where inspected, handshake ciphers/versions logged by NDR', suspicious: 'Encrypted ClientHello (ECH) hiding SNI from SNI-based controls; TLS 1.3\'s encrypted certificates limiting passive inspection; domains fronting via shared CDNs', note: 'Honest visibility model: SNI visible UNLESS ECH; certificates encrypted in 1.3 passive view; content never without key-controlled decryption — design detections for the metadata that survives' },
      { context: 'QUIC/HTTP3 presence', normal: 'UDP/443 flows to known QUIC-supporting services (major platforms default to it)', suspicious: 'Treating QUIC as anomalous (it is default traffic now); OR missing C2 hiding inside QUIC because TCP-centric inspection ignores UDP/443', note: 'QUIC = HTTP over UDP with integrated TLS 1.3: your v6 lesson\'s per-family discipline applies to per-transport too — group and baseline by transport' },
    ],
    evidence: [
      {
        label: 'The TLS handshake — what remains visible under 1.3', source: 'Packet capture analysis (synthetic training data)',
        kind: 'pcap',
        content: `TLS 1.3 HANDSHAKE, annotated for visibility [SYNTHETIC]:

ClientHello (VISIBLE):
  server_name (SNI): cdn-stats-example.net   <- visible
    UNLESS ECH is negotiated (then: outer name only)
  supported_versions: TLS 1.3; cipher suites; extensions
    -> feeds JA3-class client fingerprints
  ALPN: h2 (HTTP/2) — the application intent, visible

ServerHello (VISIBLE):
  chosen cipher + extensions -> JA3S-class server fingerprint

[Encrypted from here in 1.3]:
  certificate details, most extensions, and of course the
  application data itself

WHAT THIS MEANS FOR CONTROLS:
 - SNI-based filtering: works, degrades when ECH spreads
   (outer-only names) — plan the successor: destination IP
   + certificate-authority pinning at decryption-capable
   layers, or behavioral analytics
 - passive cert inspection (1.2-era): gone in 1.3 —
   detection must not assume it
 - JA3-class fingerprints: built from the visible hello —
   still viable under 1.3, with ECH caveats on the name`,
        fields: [
          { name: 'SNI row', meaning: 'the destination field your controls key on — visible today, ECH-reduced tomorrow: the successor plan matters now' },
          { name: 'the encrypted-from-here marker', meaning: '1.3 encrypted the certificate: passive-inspection assumptions from the 1.2 era are quietly dead' },
        ],
        proves: 'The honest TLS visibility model: what survives encryption, what ECH further reduces, what detections must adapt to',
        doesNotProve: 'That metadata alone identifies intent — fingerprints name STACKS (the next lesson\'s limitation, previewed)',
        correlateWith: ['proxy/decryption-layer logs', 'JA3/JA4 analytics (net-22)', 'egress policy by transport'],
      },
      {
        label: 'QUIC — normal traffic your TCP habits will misread', source: 'Flow analysis (synthetic training data)',
        kind: 'netflow',
        content: `ALERT CONTEXT: "unusual UDP/443 volume to new
destinations" (synthetic) [SYNTHETIC DATA]

THE FLOWS: 11 workstations, sustained UDP/443 to two
destination ASNs, high packet counts, small average payload
sizes, bursty human-shaped timing.

THE MISREAD AVAILABLE HERE: "suspicious UDP tunneling" —
if your mental model is "443 means HTTPS means TCP".

THE CORRECT READ: both destination ASNs are major CDNs;
  the browsers on those 11 workstations negotiate QUIC
  (HTTP/3) by default for those platforms; the timing is
  human (bursty, correlated with working hours); the
  payload sizes match QUIC's stream behavior.

VERIFICATION THAT CLOSES IT: the estate's browser policy
  (QUIC enabled), the destination ASNs' published HTTP/3
  support, and — decisively — the SAME conversations
  appearing as TCP/443 for the non-QUIC endpoints of the
  same services.

THE RULE RECORDED: baseline UDP/443 like any other traffic
  class. QUIC is default modern traffic, not an anomaly
  class; and C2 CAN hide in it — which is why it gets
  baselined (hunted) rather than ignored or panicked over.`,
        fields: [
          { name: 'the misread framing', meaning: 'the TCP-era assumption ("443 is TCP") producing a false anomaly class' },
          { name: 'the verification trio', meaning: 'browser policy + published HTTP/3 support + parallel TCP flows: the convergent benign evidence' },
        ],
        proves: 'QUIC literacy: default traffic recognized, baselined, and distinguished from its hostile twin',
        doesNotProve: 'That all UDP/443 is fine — the baseline is what makes the ABNORMAL stand out later',
        correlateWith: ['per-transport baselines', 'browser/QUIC policy', 'CDN ASN inventory'],
      },
    ],
    interview: [
      'What exactly does TLS 1.3 encrypt that 1.2 did not, and which detection assumptions die with it?',
      'What is ECH and what does it remove from your visibility? Name one successor control.',
      'Why is UDP/443 volume not inherently suspicious — and what makes the QUIC version of it suspicious?',
    ],
    refs: [
      { label: 'RFC 9110/9112 (HTTP semantics/1.1), RFC 8446 (TLS 1.3), RFC 9000 (QUIC)', note: 'the web-stack ground truth' },
      { label: 'IETF TLS Encrypted ClientHello draft (in progress — check current status)', note: 'the SNI-visibility change, from the working group' },
    ],
    summary: {
      keyPoints: [
        'Status codes are behavior: 4xx→2xx transitions, 5xx probe rhythms, POST-heavy anomalies.',
        'TLS 1.3 visibility: SNI (until ECH), hello fingerprints, ALPN — certificates and content are gone from passive view.',
        'QUIC is default modern traffic: baseline UDP/443 rather than ignoring or panicking.',
      ],
      next: 'Next: email on the wire — SMTP, IMAP, POP3 and the transport-level view of the phishing pipeline.',
    },
  },

  'net-13': {
    intro: 'Email attacks have a wire story: the SMTP conversation that delivered the lure, the client protocols that harvested the mailbox, the authentication dance at the boundary. This lesson covers the email protocols as evidence — complements to the header analysis you already know — so you can read mail-flow logs, understand where authentication is evaluated, and investigate the protocol-level behaviors of both attackers and compromised accounts.',
    prereqs: ['l1-20', 'net-06'],
    baseline: [
      { context: 'SMTP conversations', normal: 'HELO/EHLO with matching reverse-DNS, AUTH before submission, sized within policy, clean QUIT sequences', suspicious: 'Direct-to-MX delivery from ranges that should relay through the gateway; AUTH failures then successes (credential testing); messages injected via compromised internal accounts (authenticated spam/BEC sending)', note: 'Submission (587, authenticated) versus transfer (25, server-to-server) tell different stories: internal accounts sending BEC = submission-layer evidence' },
      { context: 'Client protocol behavior (IMAP/POP3)', normal: 'Mail clients syncing per their cadence; session durations matching client behavior; expected command mixes', suspicious: 'Single-session bulk-export shapes (FETCH 1:* — the mailbox-harvest signature); IMAP from unexpected geos; protocol use by accounts with no client registered', note: 'The bulk-FETCH pattern is the protocol-level exfiltration signature: one connection walking the entire mailbox' },
      { context: 'STARTTLS adoption at the boundary', normal: 'Sending servers negotiating TLS; internal relays cleartext by documented design', suspicious: 'Downgrade shapes: STARTTLS offered then cleartext continues (interception); cleartext submission on public ports', note: 'The STARTTLS negotiation is wire-visible even when content is not — the negotiation itself is the evidence' },
    ],
    evidence: [
      {
        label: 'The wire anatomy of a phishing delivery', source: 'Mail gateway capture/log (synthetic training data)',
        kind: 'email',
        content: `SMTP CONVERSATION (inbound, synthetic) [SYNTHETIC]:
S: 220 mx.corp.example ESMTP
C: EHLO mail-out.sender-example.net
S: 250-mx.corp.example / 250-STARTTLS / 250 SIZE 26214400
C: STARTTLS
S: 220 Ready to start TLS
   [TLS negotiated: TLS1.3, cipher..., SNI = sending host]
C: MAIL FROM:<bounce@sending-domain> SIZE=18204
C: RCPT TO:<m.chen@corp.example>
S: 250 OK (recipient accepted by policy)
C: DATA
S: 354 End data with <CR><LF>.<CR><LF>
C: [headers + body — where SPF/DKIM/DMARC get evaluated
    on the RECEIVED message, not the envelope]
S: 250 OK queued as 8f2a1
C: QUIT

WHERE AUTHENTICATION HAPPENS: after DATA, on the message —
SPF checked against the envelope-from + connecting IP;
DKIM against the message's signed headers; DMARC aligns
both to the From: header (the L1-20 lesson, located on
the wire).

THE INVESTIGATION HOOKS:
 - connecting IP + EHLO name vs reverse-DNS: infrastructure
   attribution for the sender
 - MAIL FROM vs From: divergence: the envelope/message
   split attackers exploit
 - authenticated-internal senders bypass reputation gates:
   check AUTH results for internal-origin BEC`,
        fields: [
          { name: 'envelope vs message split', meaning: 'MAIL FROM (envelope) and From: (header) can differ legitimately and maliciously — SPF uses one, humans see the other' },
          { name: 'the post-DATA authentication point', meaning: 'where the SPF/DKIM/DMARC trio actually evaluates: on the received message within this conversation' },
        ],
        proves: 'The SMTP wire story located: delivery mechanics, authentication evaluation point, sender attribution hooks',
        doesNotProve: 'Sender identity from EHLO alone — names are claims; reverse-DNS and authentication results carry the evidence',
        correlateWith: ['gateway message logs (the parsed view)', 'reverse-DNS/passive DNS for the sender', 'AUTH logs for internal-origin cases'],
      },
      {
        label: 'The mailbox harvest, seen in IMAP', source: 'Mail server logs (synthetic training data)',
        kind: 'linux',
        content: `IMAP SESSION LOG (synthetic) [SYNTHETIC DATA]:
09:41:02 CONNECT from 203.0.113.201 (attacker ASN)
09:41:03 AUTHENTICATE PLAIN -> j.abiodun@corp.example OK
09:41:05 SELECT INBOX (exists 1,204)
09:41:06 SEARCH SINCE 1-Jan-2026 -> 1,190 messages
09:41:08 FETCH 1:400 (BODY[])     <- bulk export begins
09:41:44 FETCH 401:800 (BODY[])
09:42:19 FETCH 801:1200 (BODY[])  <- 1,200 messages in 77s
09:42:56 LOGOUT

CONTRAST — legitimate client sync (same user, normal day):
08:52:11 CONNECT from 10.10.24.31 (corporate VPN range)
08:52:12 AUTHENTICATE XOAUTH2 -> OK (token, not password)
08:52:13 SELECT INBOX; UIDFETCH flags-only for changed
        messages; IDLE for push — the client shape: light,
        incremental, event-driven

THE SIGNATURE: bulk FETCH BODY[] ranges = wholesale mailbox
  export. The legitimate shape NEVER does this: clients
  fetch flags, then individual bodies on demand.
  Password-auth (PLAIN) from an external ASN + the export
  shape + the 77-second duration = the BEC-case harvesting
  step, at protocol level.`,
        fields: [
          { name: 'FETCH ranges (BODY[])', meaning: 'the harvest signature: numbered ranges, full bodies — vs the client\'s flags-then-on-demand pattern' },
          { name: 'AUTHENTICATE PLAIN vs XOAUTH2', meaning: 'auth METHOD as signal: password from outside vs token from a managed client' },
        ],
        proves: 'Mailbox harvesting as a protocol-level signature, distinguishable from legitimate sync by shape and method',
        doesNotProve: 'What was done with the harvested mail — that follows the case downstream',
        correlateWith: ['sign-in logs for the account', 'the BEC timeline (L2-18)', 'alerting on FETCH-range patterns'],
      },
    ],
    interview: [
      'Where on the SMTP wire does DMARC evaluation actually happen, and what two identities can diverge?',
      'Give me the IMAP harvest signature and the legitimate sync shape that contrasts it.',
      'Why does authenticated internal sending bypass reputation controls, and what does that mean for BEC?',
    ],
    refs: [
      { label: 'RFC 5321 (SMTP), RFC 3501 (IMAP4rev1), RFC 1939 (POP3)', note: 'the protocol ground truth' },
      { label: 'RFC 6409 (SMTP submission for intermediaries)', note: 'the authenticated-submission channel BEC abuses' },
    ],
    summary: {
      keyPoints: [
        'Envelope vs message identity: MAIL FROM and From: diverge — SPF and DMARC read them differently.',
        'IMAP bulk-FETCH ranges are the harvest signature; clients sync flags-first, on-demand.',
        'Authenticated submission (587) bypasses reputation gates: internal-origin BEC needs AUTH-aware detection.',
      ],
      next: 'Next: VPNs, Wi-Fi and remote access — the perimeter that moved.',
    },
  },

  'net-14': {
    intro: 'Remote access concentrates risk: VPN concentrators face the internet, split tunneling divides visibility, and home networks were never corporate segments. This lesson covers the remote-access evidence map — VPN session logs, the split-tunnel blind spot, and how attackers abuse remote access as both entry and exfiltration channel.',
    prereqs: ['net-03'],
    baseline: [
      { context: 'VPN session patterns', normal: 'Auth from expected geos and managed devices; session durations matching work patterns; MFA satisfying consistently', suspicious: 'Auth-success after failure bursts (credential testing); sessions from rotating residential IPs; concurrent sessions from disjoint locations; legacy-protocol authentications', note: 'VPN logs are identity logs: the L1-18 event discipline applies, plus the session duration and concurrency dimensions' },
      { context: 'Split-tunnel visibility', normal: 'Known policy: corporate destinations through the tunnel, internet direct; monitoring covers both paths per policy', suspicious: 'Investigations assuming tunnel visibility for direct-path traffic — the split-tunnel blind spot manufacturing false "no traffic found" conclusions', note: 'State the policy, then the visibility: on-split estates, the direct path needs endpoint or home-network telemetry you mostly do not have' },
      { context: 'Remote-access infrastructure attacks', normal: 'Concentrator CVEs patched on cadence; no default accounts; MFA enforced', suspicious: 'Concentrator exploitation pre-auth (the CVE class that empties session tokens); credential harvesting via lookalike VPN portals; session-token theft and replay', note: 'The VPN appliance is the highest-value perimeter target: its CVEs and its session stores are direct paths inside' },
    ],
    evidence: [
      {
        label: 'The split-tunnel blind spot, quantified', source: 'Case review (synthetic training data)',
        kind: 'other',
        content: `CASE QUESTION: did the compromised host exfiltrate during
the 14:00-16:00 window? [SYNTHETIC]

WHAT THE VPN LOGS SHOWED: session 14:02-15:44, 41 MB
  through-tunnel volume, corporate destinations only.

WHAT WAS ALMOST CONCLUDED: "no exfiltration — the tunnel
  traffic is all corporate."

THE BLIND SPOT CHECK (the step that saved the case):
  split-tunnel policy: ENABLED for this user class.
  -> the host had a DIRECT internet path the entire session;
     the VPN log sees HALF the picture by design.

WHAT CLOSED THE GAP:
  endpoint telemetry (EDR network events): the direct-path
  flows — 388 MB to personal-cloud storage 14:20-15:30,
  compress-then-upload shape (the L2-21 signature).
  The exfiltration happened ENTIRELY on the path the VPN
  log never sees.

THE RECORDED RULE: every exfiltration question on a remote
  host starts with: what is the tunneling policy, and which
  paths have which telemetry? "The VPN log shows only
  corporate traffic" is a statement about the LOG, not about
  the HOST.`,
        fields: [
          { name: 'the almost-conclusion', meaning: 'the VPN log mistaken for host-total visibility — the split-tunnel fallacy' },
          { name: 'the closing rule', meaning: 'visibility-mapping before conclusions: policy first, telemetry-per-path second, claims third' },
        ],
        proves: 'The split-tunnel blind spot demonstrated and closed with endpoint-side evidence',
        doesNotProve: 'That endpoints always cover the gap — unmanaged devices on split tunnels are exactly where both layers thin out',
        correlateWith: ['VPN policy documentation', 'EDR network events', 'home-network realities (none of your business — and that is the point)'],
      },
      {
        label: 'The VPN credential-testing shape', source: 'VPN concentrator logs (synthetic training data)',
        kind: 'linux',
        content: `VPN AUTH LOG (synthetic) [SYNTHETIC DATA]:
03:12:04 AUTH failed: r.varga (wrong password) 203.0.113.88
03:12:34 AUTH failed: j.smith (wrong password) 203.0.113.88
03:13:02 AUTH failed: rkumar (wrong password) 203.0.113.88
   ... 167 users, one attempt each, 26 minutes ...
03:38:51 AUTH success: svc_helpdesk 203.0.113.88
03:38:55 SESSION START svc_helpdesk (MFA: push, approved
        03:38:53 — 1 push, 1 approval, at 03:38)
03:41:57 SESSION AUTH group: IT-helpdesk (privileged group)

READING (the patterns you already know, VPN-localized):
 - one-failure-each across many users = password SPRAY
   (the L1-11 shape, at the VPN door)
 - the single success: svc_helpdesk, a SERVICE account
   that should never VPN — and it passed MFA because the
   account had a push method registered (finding: service
   accounts must not have interactive methods)
 - the follow-on: privileged group attach 3 minutes in =
   the post-access escalation to hunt immediately`,
        fields: [
          { name: 'the spray shape at the VPN', meaning: 'identity attacks transfer: the spray signature is protocol-independent — hunt it everywhere auth lives' },
          { name: 'the service-account VPN success', meaning: 'the account-type/context mismatch (the L2-08 signal): service accounts do not VPN, and do not have push methods' },
        ],
        proves: 'VPN as an identity log like any other: the same attack shapes, the same signal discipline',
        doesNotProve: 'Compromise scope — the session evidence opens the case; the group-attach follow-on directs it',
        correlateWith: ['directory logs for the sprayed users', 'the service-account method inventory', 'privileged-group change alerts'],
      },
    ],
    interview: [
      'What is the split-tunnel fallacy in an exfiltration investigation, and how do you close the gap?',
      'Describe password spray as it appears in VPN logs, and the account-type signal that made one success worse.',
      'Why is the VPN appliance the highest-value perimeter target?',
    ],
    refs: [
      { label: 'NIST SP 800-77 (IPsec VPN guidance) and NIST SP 800-113 (SSL VPN guidance)', note: 'the architectural baseline' },
      { label: 'CISA advisories on VPN appliance vulnerabilities and session-theft classes', note: 'the live threat picture for the perimeter that moved' },
    ],
    summary: {
      keyPoints: [
        'Split tunnels halve your visibility by design: map policy and telemetry per path before any exfil conclusion.',
        'VPN logs are identity logs: spray, brute force and type-mismatch signals transfer directly.',
        'Concentrator CVEs and session stores are direct paths in: patch cadence and MFA hygiene are the perimeter.',
      ],
      next: 'Next: wireless SOC — monitoring Wi-Fi attacks and rogue access points.',
    },
  },

  'net-26': {
    intro: 'Wireless is a physical-layer attack surface inside your buildings: rogue access points, deauthentication, evil twins, and clients that join things they should not. The wireless SOC monitors the RF side the wired telemetry cannot see. This lesson covers the attack classes, their detection signatures, and the response discipline for radio-space incidents.',
    prereqs: ['net-03', 'net-14'],
    baseline: [
      { context: 'RF environment baseline', normal: 'Known AP inventory (authorized BSSIDs/SSIDs), stable channel usage, expected client counts and roaming patterns', suspicious: 'New BSSIDs broadcasting corporate SSIDs (rogue/evil twin); SSIDs imitating corporate names to lure clients; APs appearing after hours in odd locations', note: 'Wireless monitoring is inventory-vs-observed: a rogue is any transmitter claiming your identity that your inventory does not contain' },
      { context: 'Client association behavior', normal: 'Managed clients associating to authorized APs per policy; predictable roaming', suspicious: 'Clients associating to evil twins (corporate SSID, wrong BSSID); probe requests revealing hidden-network hunting; association churn under deauth attacks', note: 'The client is the victim and the sensor: association logs show which twin won, and probe patterns reveal reconnaissance' },
      { context: 'Deauthentication and jamming', normal: 'Rare, transient disconnects from interference', suspicious: 'Sustained deauth frames targeting specific clients (forced reassociation — the evil-twin enabler); broad-spectrum degradation (jamming, sometimes innocent: microwave ovens, broken radios)', note: 'Deauth attacks are the lever that pushes clients toward attacker APs: deauth bursts + a new corporate-named AP appearing together are the classic pairing' },
    ],
    evidence: [
      {
        label: 'The evil twin, detected by inventory mismatch', source: 'Wireless monitoring system (synthetic training data)',
        kind: 'other',
        content: `WIRELESS MONITOR ALERT (synthetic) [SYNTHETIC DATA]:

OBSERVED: BSSID 00:41:5a:XX:XX:XX broadcasting SSID
  "Corp-Wifi" on channel 6, -58dBm, conference-wing location
INVENTORY: authorized "Corp-Wifi" APs: channels 36/48/149/161
  (5GHz only); authorized BSSID OUI: 00:11:22
  -> MISMATCH on THREE axes: OUI, band, channel

CORRELATION (the attack taking shape):
 14:02  new AP appears (the twin)
 14:04-14:19  deauth bursts targeting 6 client MACs on the
   REAL adjacent AP (forcing reassociation)
 14:19  4 of 6 clients associate with the TWIN (association
   logs: client MACs now on BSSID 00:41:5a...)
 14:21+  the twin NATs clients to a wired port in the
   conference room (the upstream: switch port telemetry
   shows one MAC suddenly carrying 4 client MACs' traffic
   — MAC-amplification, the wired-side tell)

RESPONSE (RF + wired):
 1. locate physically (signal triangulation + the switch
    port telemetry): conference room 3, wired port ge-0/12
 2. contain: shut the wired port (kills the twin's upstream
    without touching clients); RF-side deauth of the twin
    (controversial — active defense; policy decides)
 3. client cleanup: the 4 clients re-associate to the real
    network; credential exposure assessed (did the twin
    capture an 802.1X exchange? WPA-Enterprise with server
    validation = the attack likely failed at auth)`,
        fields: [
          { name: 'the three-axis mismatch', meaning: 'rogue detection as inventory discipline: OUI, band and channel all disagreeing with the authorized set' },
          { name: 'the deauth-twin pairing', meaning: 'the classic attack sequence: force clients off the real AP, catch them on the fake one' },
          { name: 'the MAC-amplification tell', meaning: 'the wired-side signature: one physical port suddenly carrying multiple client MACs — the bridge detector' },
        ],
        proves: 'The evil-twin attack detected, correlated across RF and wired telemetry, and contained',
        doesNotProve: 'That no credentials were captured — that depends on the auth method the clients used against the twin (assessed, not assumed)',
        correlateWith: ['the AP inventory', 'switch port/MAC tables', '802.1X server-validation configuration'],
      },
    ],
    interview: [
      'How do you detect an evil twin — name the mismatch axes and the attack sequence it rides with.',
      'What is the wired-side signature of a rogue AP bridging to your network?',
      'Why does 802.1X with server certificate validation blunt the credential-theft goal of an evil twin?',
    ],
    refs: [
      { label: 'IEEE 802.11 standards (association/deauthentication frames); WPA2/3 Enterprise (802.1X/EAP)', note: 'the protocol mechanics the attacks abuse' },
      { label: 'Wi-Fi Alliance / vendor WIDS documentation (rogue classification guidance)', note: 'the detection taxonomies' },
    ],
    summary: {
      keyPoints: [
        'Rogues are inventory mismatches: OUI/band/channel axes, plus corporate-SSID impersonation.',
        'Deauth bursts + a new corporate-named AP = the evil-twin pairing; watch association logs for the losers.',
        'Wired-side MAC-amplification betrays rogue bridges: one port, many client MACs.',
      ],
      next: 'Next: packet analysis as a Wireshark-native workflow — the craft lesson for everything wire-side.',
    },
  },

  'net-09': {
    intro: 'Wireshark is the network analyst\'s workbench, and fluency is a workflow: capture management, filter craft from investigation questions, stream reassembly, protocol-specific dissection and export for the record. This lesson is the practical craft — the filtering patterns, the statistics tools, and the habits that make pcap work rigorous instead of scrolling.',
    prereqs: ['net-01', 'net-06'],
    baseline: [
      { context: 'Capture workflow', normal: 'Ring buffers with documented retention; captures filtered at collection (BPF) when volume demands; sessions exported with their filters for the record', suspicious: 'Full-capture "we will filter later" drowning the analyst; unfiltered captures of credential-bearing traffic without handling policy; filters lost on session close', note: 'The capture plan is part of the case: retention, sensitivity (credentials!), and the filter history exported with findings' },
      { context: 'Filter fluency', normal: 'Display filters composed from the question (protocol, host, stream); saved filter sets per investigation type', suspicious: 'Scroll-and-squint; over-broad filters returning thousands of packets read by eye; capture filters so aggressive they excluded the answer', note: 'The L2-03 question-to-filter chain, practiced: every filter derives from a question, and the sequence is the methodology' },
      { context: 'Capture sample health', normal: 'Both directions present; retransmission ratios under 1%', suspicious: 'One-direction captures (vantage or mirror misconfig); retransmission above 5% concentrated on one path', note: 'Capture-quality checks precede analysis: what you can see is bounded by how it was collected' },
    ],
    evidence: [
      {
        label: 'The working session — filters as a recorded method', source: 'Wireshark session export (synthetic training data)',
        kind: 'pcap',
        content: `CASE FILE: capture-2026-03-14-core.pcapng (1.2 GB, ring
buffer, 72h retention) [SYNTHETIC]

QUESTION LOG (filters in sequence, each with its result):
 Q1 "what conversations with the C2 IP exist?"
    ip.addr == 203.0.113.99
    -> 47 TCP streams; Statistics > Conversations: TCP tab,
       sorted by duration: stream 38 stands out (2.1h)
 Q2 "what does stream 38 look like over time?"
    tcp.stream == 38
    -> low-rate; I/O Graph (1-min bins): flat 300B-out
       periodic spikes down. THE 12-min rhythm confirmed.
 Q3 "did any cleartext HTTP appear on that host at all?"
    http && ip.addr == 10.10.24.31
    -> 3 packets: the 09:47 fallback GET (gate.php — the
       L2-03 finding reproduced and pinned to a stream)
 Q4 "what did the fallback exchange contain?"
    http.request.full_uri contains "gate"
    -> Follow HTTP stream: full request/response bodies —
       the bot-id and response grammar, exported to case
       evidence as stream-38-fallback.txt

EXPORTED FOR THE RECORD: the filter log (this artifact),
stream-38-fallback.txt, the I/O graph image, and the
capture's hash. Another analyst can replay the session.`,
        fields: [
          { name: 'the Q-log structure', meaning: 'filters recorded as question→filter→result chains: the session is methodology, not screen time' },
          { name: 'Statistics tools in sequence', meaning: 'Conversations (inventory) → I/O Graph (rhythm) → Follow Stream (content): the three-level drill' },
          { name: 'the exported-for-record list', meaning: 'filters + streams + graphs + hash: reproducibility as a habit' },
        ],
        proves: 'The Wireshark workflow as a recorded, replayable method',
        doesNotProve: 'More than the capture holds — 72h retention bounds every claim (stated per the zero-result discipline)',
        correlateWith: ['Zeek logs for the same window', 'the case timeline', 'handling policy for captured credentials'],
      },
    ],
    interview: [
      'Structure a Wireshark investigation: the question-log discipline and the three statistics levels.',
      'What must be exported for the record when a pcap session produces findings?',
      'When do capture filters (BPF) risk destroying the answer, and how do you decide?',
    ],
    refs: [
      { label: 'Wireshark User\'s Guide — display/capture filters, statistics, stream reassembly', note: 'the tool\'s own reference' },
      { label: 'Chris Sanders — Practical Packet Analysis', note: 'the practitioner text for the workflow' },
    ],
    summary: {
      keyPoints: [
        'Question-log discipline: every filter derives from a question and is recorded with its result.',
        'The three-level drill: Conversations (inventory) → I/O Graph (rhythm) → Follow Stream (content).',
        'Sessions export: filters, streams, graphs, capture hash — reproducibility or it did not happen.',
      ],
      next: 'Next: packet crafting and active validation — scapy, hping and controlled testing.',
    },
  },

  'net-27': {
    intro: 'Sometimes the fastest way to answer a network question is to ask the network directly: craft a packet, measure the response, validate a hypothesis with controlled active testing. This lesson covers scapy/hping-class tooling for authorized validation — hypothesis-driven probing, strict scope and authorization, and the discipline that separates validation from vigilantism.',
    prereqs: ['net-09', 'l1-25'],
    baseline: [
      { context: 'Authorization and scope', normal: 'Active testing under written authorization with exact target lists, time windows and rate limits; separated egress', suspicious: 'Ad-hoc scanning "to check" from corporate ranges; testing third-party infrastructure without permission (attack, whatever the intent); rates that impact targets', note: 'The OSINT lesson\'s rules apply doubled: active packets are observable and attributable — authorization is the difference between validation and offense' },
      { context: 'Hypothesis-driven probes', normal: 'Each test answers a named question (is that port filtered or open? does that service still respond?); results recorded with the probe', suspicious: 'Exploratory port-scanning sprees; "reconnaissance" of your own estate with no question attached', note: 'Active validation is the scientific method with packets: question → probe → response → recorded inference' },
      { context: 'Test-traffic visibility', normal: 'Active probing isolated to the test LAN; exercise windows on the SOC calendar', suspicious: 'Crafted-packet shapes (odd TTLs, impossible flag combos) on production segments, unannounced', note: 'Authorization calendars prevent friendly fire — crafted packets on production without notice get investigated' },
    ],
    evidence: [
      {
        label: 'A validation session, authorized and question-driven', source: 'Active-validation worklog (synthetic training data)',
        kind: 'pcap',
        content: `AUTHORIZATION BLOCK (before any packet):
  scope: 3 named hosts in the DMZ lab segment (10.20.9.51-53)
  window: 14:00-14:30Z; rates: <10 pps; egress: test-LAN
  authorization ticket: CHG-4471 (signed)
  purpose: validate whether the mitigations from INC-2299
  actually block the campaign's fallback path

QUESTION 1: is the gate.php path reachable post-mitigation?
  scapy: sr1(IP(dst="10.20.9.51")/TCP(dport=443, flags="S"))
  response: SA (port open — expected, the service is up)
  then (authorized HTTP layer): GET /gate.php -> 403 from
  the WAF -> MITIGATION CONFIRMED at the application layer

QUESTION 2: does the raw-IP fallback still connect?
  hping3 -S -p 8444 10.20.9.52 (the campaign's backup port)
  response: RA (reset — filtered/reset by the new rule)
  -> MITIGATION CONFIRMED at the transport layer

RECORDED OUTPUT: probe scripts, responses, and the two
confirmations filed against CHG-4471. The mitigations
validated; the case\'s containment section updated with
"verified active-block, not just configured-block".`,
        fields: [
          { name: 'the authorization block position', meaning: 'first artifact, before any packet: scope, window, rates, ticket — the difference between testing and attacking' },
          { name: 'the question-numbered probes', meaning: 'each packet answers a named question; the results update the case (validation has a consumer)' },
        ],
        proves: 'Active validation as authorized, question-driven, recorded science',
        doesNotProve: 'That validation covers all evasion variants — it confirms the tested paths; the coverage note stays honest',
        correlateWith: ['the change/authorization system', 'the case\'s mitigation record', 'test-LAN separation'],
      },
    ],
    interview: [
      'What must exist before the first active packet leaves your station?',
      'Design a validation for a containment claim — the question, the probe, the recorded result.',
      'What must exist before the first active probe leaves your station, and why is scope time-boxed?',
    ],
    refs: [
      { label: 'scapy documentation (SecDev.org) and hping3 man page', note: 'the tooling ground truth' },
      { label: 'Your organization\'s rules of engagement for active security testing', note: 'the authorization framework that governs all of this' },
    ],
    summary: {
      keyPoints: [
        'Authorization first: written scope, windows, rates — active packets are observable and attributable.',
        'Question-driven probes with recorded results: validation has a consumer (the case, the change ticket).',
        'Separation: test from test egress, never corporate ranges.',
      ],
      next: 'Next: DNS for defenders — the protocol attackers cannot avoid.',
    },
  },

  'net-05': {
    intro: 'DNS is the one protocol nearly every attack needs: reconnaissance maps domains, C2 resolves infrastructure, tunneling abuses the query channel itself. Defenders who read DNS fluently see attacker behavior that endpoint and HTTP layers never show. This lesson covers the protocol deeply — resolution chains, record types, caching semantics — and the investigation patterns each enables.',
    prereqs: ['net-04'],
    baseline: [
      { context: 'Query volume and shape per host', normal: 'Role-fitting volumes, popular domains dominating, NXDOMAIN rates low and stable, record-type mix mostly A/AAAA with occasional TXT for verification services', suspicious: 'Volume spikes (tunneling/exfil-shaped), TXT-heavy patterns from hosts that never used TXT, high NXDOMAIN ratios (DGA lookups), unique-domain counts exploding (fast-flux or algorithmic generation)', note: 'DNS baselines are per host-role AND per record-type: the TXT-heavy workstation violates a shape baseline even at normal volume' },
      { context: 'Resolution path integrity', normal: 'Clients using sanctioned resolvers; recursive chains through the corporate resolver hierarchy; cache behavior within TTL bounds', suspicious: 'Direct-to-external resolver bypass (8.8.8.8-style — policy evasion AND blind-spot creation); DoH to unsanctioned services (the next lesson); resolver cache anomalies suggesting poisoning attempts', note: 'Which resolver a client uses is itself a signal: sanctioned-resolver policy creates your DNS visibility, and bypassing it removes that visibility deliberately' },
      { context: 'Long-tail domain analysis', normal: 'The popularity curve: few very-common domains, a long legitimate tail of niche services, stable over weeks', suspicious: 'Newly-registered domains in the tail with corporate-sounding names; algorithmic clusters (lexically similar bursts); domains resolving to infrastructure that shares hosting with known-bad', note: 'The long tail is where malicious domains live (they are new or rare by design): hunt the tail\'s shape changes, not just blocklists' },
    ],
    evidence: [
      {
        label: 'The resolution chain, traced for attribution', source: 'DNS telemetry (synthetic training data)',
        kind: 'dns',
        content: `RESOLUTION TRACE (synthetic) [SYNTHETIC DATA]:
client 10.10.24.31 asks the corporate resolver:
  cdn-stats-example.net. A ?
resolver: iterative walk:
  . -> root servers (referral to .net)
  .net -> TLD servers (referral to example.net NS)
  example.net NS = ns1.dns-provider-example.net
  -> AUTHORITATIVE answer: 203.0.113.99, TTL 60

THE FORENSIC FIELDS, READ:
 TTL 60 (one minute!): legitimate CDNs use short TTLs for
   load balancing, but attackers use them for fast
   infrastructure rotation — a TTL-of-60 on a "stats CDN"
   that never changes address = rotation-ready, suspicious
 authoritative NS: dns-provider-example.net — a bulk DNS
   provider with abuse-tolerant reputation (the L2-23
   registrar pattern, DNS-localized)
 the ANSWER history (passive DNS): this name first seen
   6 days ago; previously on a DIFFERENT /24 (rotation
   already happened once)

THE ATTRIBUTION CHAIN BUILT FROM IT:
 query timestamp + client (who asked) -> resolver logs
 answer + TTL + NS (what they got) -> rotation posture
 passive DNS history (what changed) -> infrastructure
   generation tracking
 -> joins the campaign's domain cluster: the L2-23 story,
   assembled entirely from DNS-side fields.`,
        fields: [
          { name: 'TTL 60 analysis', meaning: 'short TTLs are dual-use: CDN load balancing OR rotation-ready C2 — the destination context discriminates' },
          { name: 'the NS provider', meaning: 'the authoritative nameserver as registrar-class signal: bulk/abuse-tolerant providers cluster with malicious infrastructure' },
        ],
        proves: 'DNS-side attribution: resolution-chain fields building infrastructure stories without any packet payload',
        doesNotProve: 'Content or intent — DNS names infrastructure; behavior needs the destination-side correlation',
        correlateWith: ['passive DNS history', 'the domain-age/registration data', 'client-side resolver logs'],
      },
      {
        label: 'The DGA signature, in the NXDOMAIN pattern', source: 'DNS telemetry analysis (synthetic training data)',
        kind: 'dns',
        content: `NXDOMAIN BURST (synthetic) [SYNTHETIC DATA]:
host 10.10.24.31, 40 seconds:
  qrbzjxte-example.net    NXDOMAIN
  wfvkzmpq-example.net    NXDOMAIN
  mhskwlqp-example.net    NXDOMAIN
  ... 340 more, all: [8 random letters]-example.net ...
  then: kzmfwvqp-example.net  A 203.0.113.99  ← HIT

THE READING:
 - algorithmic generation: fixed-length random labels under
   ONE domain — the DGA shape (domain generation algorithm
   seeking its operator's currently-registered answer)
 - 340 misses then 1 hit: the classic DGA success pattern
   (the malware walks the algorithm; the C2 registered
   today's domain only)
 - the hit resolves to KNOWN campaign infrastructure: this
   is the INC-2299 sample's fallback C2 discovery mechanism

DETECTION INPUT (the durable product):
 - NXDOMAIN-rate per host (baseline ~0.5%; this host hit 41%)
 - lexical clustering: same-domain random-label bursts
 - the "misses-then-hit" sequence as a HIGH-precision
   compound signal

CONTEXT NOTE (the fairness discipline): software update
 checkers with typo'd configs and typo-squatting protection
 features also generate NXDOMAIN bursts — the compound
 signal (random labels + single domain + a HIT to known-bad)
 separates the classes before any verdict.`,
        fields: [
          { name: 'the misses-then-hit shape', meaning: 'the DGA\'s full signature: not just failures, but failure-then-success under one algorithmic pattern' },
          { name: 'the context note', meaning: 'benign NXDOMAIN generators exist; the compound signal carries the precision' },
        ],
        proves: 'DGA behavior read end-to-end from NXDOMAIN telemetry, with detection logic and false-positive context',
        doesNotProve: 'The algorithm\'s seed/predictability — that requires the binary (L3-19 config extraction territory)',
        correlateWith: ['the binary\'s DGA (if captured)', 'the hit domain\'s infrastructure cluster', 'NXDOMAIN-rate baselines per host'],
      },
    ],
    interview: [
      'Read a DNS answer for me: TTL, NS, and passive-DNS history — what does each contribute to attribution?',
      'Describe the DGA signature in NXDOMAIN telemetry, and its benign lookalikes.',
      'Why does client-resolver choice matter to your visibility?',
    ],
    refs: [
      { label: 'RFC 1034/1035 (DNS), RFC 2308 (negative caching), RFC 8499 (DNS terminology)', note: 'the protocol ground truth' },
      { label: 'Public DGA research (e.g., SRI/academic DGA detection literature)', note: 'the detection state of the art' },
    ],
    summary: {
      keyPoints: [
        'DNS attribution fields: TTL (rotation posture), NS provider (registrar class), passive-DNS history (generations).',
        'DGA signature: random-label bursts under one domain, misses-then-hit; NXDOMAIN-rate baselines catch it.',
        'Resolver choice is a visibility control; sanctioned-resolver policy creates the DNS telemetry you hunt in.',
      ],
      next: 'Next: DNS privacy — DoH, DoT and the visibility trade-off.',
    },
  },

  'net-24': {
    intro: 'Encrypted DNS (DoH, DoT) moved name resolution into TLS tunnels — improving user privacy and simultaneously blinding the DNS-layer controls this course just built. This lesson covers the protocols honestly, the visibility trade-off in both directions, and the engineering choices estates make (sanctioned DoH vs blocking vs metadata compensation).',
    prereqs: ['net-05', 'net-06'],
    baseline: [
      { context: 'DoH/DoT presence in the estate', normal: 'Browsers negotiating DoH to sanctioned resolvers OR policy-pinned resolvers; visibility maintained at the sanctioned path', suspicious: 'Clients reaching unsanctioned DoH endpoints (policy evasion removing DNS visibility); DoH to destinations that match no known resolver service', note: 'The policy question is WHICH encrypted resolver: sanctioned DoH preserves privacy AND visibility; unsanctioned DoH preserves neither for the defender' },
      { context: 'Compensating visibility', normal: 'SNI + destination IP + flow analytics carrying the destination story that DNS used to carry; egress allow-listing for resolver services', suspicious: 'Assuming DNS-layer detections still function when queries are encrypted — the silent control failure; or blocking DoH wholesale without a sanctioned path (users route around)', note: 'Know which of your DNS detections died with encryption: NXDOMAIN analytics and DGA hunting move to the sanctioned resolver\'s logs or degrade — inventory the loss deliberately' },
      { context: 'Encrypted-resolver destinations', normal: 'Clients reaching the sanctioned DoH endpoint or policy-pinned resolvers', suspicious: 'DoH to unsanctioned endpoints; DoT (port 853) to unknown servers — policy-evasion shapes', note: 'The sanctioned-destination list IS the policy: encrypted DNS to anywhere else is the bypass signal' },
    ],
    evidence: [
      {
        label: 'The visibility trade-off, mapped control by control', source: 'Architecture decision record (synthetic training data)',
        kind: 'other',
        content: `DECISION RECORD: encrypted-DNS posture [SYNTHETIC]

WHAT CHANGED (the observed estate shift):
  browsers began DoH to public resolvers by default:
  38% of workstation DNS now invisible to the corporate
  resolver within one quarter

THE CONTROL IMPACT (mapped, not guessed):
  DNS-layer detections affected:
   - NXDOMAIN/DGA analytics: LOST for DoH clients (queries
     never reach the corporate resolver)
   - new-domain/rarity hunting: LOST same reason
   - sinkhole/redirect containment: LOST for DoH clients
  what survives:
   - SNI (mostly) + destination IP + flow volume at egress
   - the sanctioned path IF clients use it

OPTIONS CONSIDERED (with the honest costs):
 A. block DoH wholesale: visibility restored; users lose
    privacy; workaround behavior (DoH over CDN paths, DoT)
    guaranteed; the cat-and-mouse cost is permanent
 B. sanctioned DoH: pin clients to the corporate DoH
    endpoint (privacy for users, visibility for SOC);
    requires client management coverage; unmanaged
    devices remain the gap
 C. accept + compensate: metadata analytics (SNI/flow)
    carry destination story; DNS-specific analytics
    retire with documented coverage loss

DECISION: B primary (managed estates) + C for the remainder,
  with the DNS-detection inventory marking which rules now
  cover which populations. A rejected: permanent arms race
  against user privacy, which is a legitimate interest.`,
        fields: [
          { name: 'the control-impact map', meaning: 'which detections died, enumerated — silent control failure made explicit' },
          { name: 'the three options with costs', meaning: 'block / sanction / accept-compensate: each with its honest price, no false "visibility for free"' },
        ],
        proves: 'The DoH trade-off as an explicit engineering decision with mapped control impact',
        doesNotProve: 'That option B covers everything — unmanaged devices remain the residual gap, documented as such',
        correlateWith: ['the sanctioned DoH endpoint rollout', 'the DNS-detection inventory (updated populations)', 'SNI/flow analytics capacity'],
      },
    ],
    interview: [
      'Which DNS detections die when clients move to DoH — name three and why.',
      'Compare the three encrypted-DNS postures with their honest costs.',
      'Which DNS detections die when clients move to DoH, and what compensates?',
    ],
    refs: [
      { label: 'RFC 8484 (DoH), RFC 7858 (DoT), RFC 9460 (SVCB/HTTPS records)', note: 'the protocol mechanics' },
      { label: 'IETF DPRIVE working-group documents', note: 'the privacy-vs-visibility debate, from the source' },
    ],
    summary: {
      keyPoints: [
        'DoH/DoT move DNS into TLS: privacy gains, DNS-layer control losses — both real, both mapable.',
        'Sanctioned encrypted resolvers preserve privacy AND visibility; unmanaged devices are the residual gap.',
        'Inventory which detections cover which populations after the shift; compensate with SNI/flow metadata where needed.',
      ],
      next: 'Next: network deception — canaries, honeypots and tripwires that pay for themselves.',
    },
  },

  'net-25': {
    intro: 'Deception turns the attacker\'s reconnaissance against them: fake assets, decoy credentials, fabricated services that no legitimate user should ever touch — so any interaction is signal by definition. This lesson covers canary deployment (hosts, files, credentials, tokens), the alerting philosophy (near-zero false positives by design), and the operational discipline that keeps deception high-signal.',
    prereqs: ['net-07'],
    baseline: [
      { context: 'Canary placement', normal: 'Decoys placed where attackers enumerate (admin shares, password-spreadsheet names, service ports on unused IPs, honeytokens in code repos/configs)', suspicious: 'Legitimate processes or users interacting with decoys — every touch is either a finding or a placement problem, never noise to dismiss', note: 'The canary\'s contract: NOTHING legitimate touches it. When something does, either an attacker did, or your placement leaked into legit workflows — both are actionable findings' },
      { context: 'Canary realism and maintenance', normal: 'Decoys match their environment\'s naming/version fingerprint; access patterns monitored; inventory maintained', suspicious: 'Obviously-fake decoys attackers learn to skip; canaries forgotten after the deploying engineer leaves; no response runbook attached', note: 'A canary without a runbook is a beep without a plan: each deployment carries its response path' },
      { context: 'Canary interaction rates', normal: 'Zero interactions by construction; occasional documented scanner touches', suspicious: 'Any human-pattern interaction (slow enumeration, repeat visits); honeytoken use anywhere', note: 'The canary contract: nothing legitimate touches it — one touch is a finding, either attacker or placement leak' },
    ],
    evidence: [
      {
        label: 'A honeytoken firing — the cleanest alert in security', source: 'Deception platform alert (synthetic training data)',
        kind: 'other',
        content: `ALERT: honeytoken credential used [SYNTHETIC]

THE TOKEN: a fake AWS key planted in a decoy config file
  (decoy-branch, planted 6 months ago, location documented
  in the deception inventory)

THE USE: the key appeared in an sts:GetCallerIdentity call
  from 203.0.113.201 (the campaign ASN — the same actor
  from the case files) at 02:14

WHY THIS ALERT IS NEAR-ZERO-FALSE-POSITIVE BY CONSTRUCTION:
  the key never functioned; NO legitimate process has it;
  the only way to "use" it is to have taken it from the
  decoy location — the alert IS the proof of unauthorized
  possession + attempted use

THE RESPONSE SEQUENCE (the runbook attached to the token):
 1. confirm the source (ASN matches active case: the actor
    is now confirmed INSIDE the code-repo decoy — scope
    question: how did they reach that branch?)
 2. contain nothing on our side (the key is fake; the CANARY
    cannot cause damage) — the value is intelligence
 3. correlate: the same source IP's other activity in the
    window; the repo access logs that led to the decoy
 4. feed the case: possession + attempted use + access-path
    evidence — the intrusion narrative gains its
    reconnaissance chapter, cleanly attributed`,
        fields: [
          { name: 'the by-construction clause', meaning: 'the honeytoken\'s epistemology: use implies theft; the alert carries its own proof structure' },
          { name: 'the cannot-cause-damage note', meaning: 'containment is not the response for token fires — intelligence is; the runbook encodes that' },
        ],
        proves: 'The honeytoken as the highest-precision detection class: signal by definition, intelligence by design',
        doesNotProve: 'Attacker identity — the ASN joins the case; attribution discipline still applies',
        correlateWith: ['the deception inventory', 'repo access logs', 'the active case timeline'],
      },
    ],
    interview: [
      'Why are canary alerts near-zero-false-positive by construction? What is the epistemological trick?',
      'Where do you place decoys, and what is the maintenance obligation that keeps them credible?',
      'Why are canary alerts near-zero-false-positive by construction? Explain the epistemology.',
    ],
    refs: [
      { label: 'Thinkst Canary literature and public canary/honeypot research (e.g., Canarytokens documentation)', note: 'the modern deception practice' },
      { label: 'The Honeynet Project publications', note: 'the research lineage' },
    ],
    summary: {
      keyPoints: [
        'Canaries: any interaction is a finding — attacker presence or placement leak, both actionable.',
        'Honeytokens: use implies theft; alerts carry their own proof structure and cannot cause damage.',
        'Every deployment carries its runbook and inventory entry; realism maintenance is the operating cost.',
      ],
      next: 'Next: C2, beaconing and exfiltration — the traffic patterns that betray intrusions.',
    },
  },

  'net-11': {
    intro: 'This is the pattern-recognition core of network defense: the traffic shapes intrusions make — beaconing rhythms, tunneling channels, exfiltration curves — and the analytics that catch them. Building on the periodicity and shape lessons earlier in the course, this lesson goes deep on C2 channel classes and exfiltration network signatures.',
    prereqs: ['net-05', 'net-06', 'l3-15'],
    baseline: [
      { context: 'Beaconing rhythm classes', normal: 'Fixed-interval check-ins with jitter; event-driven bursts (tasking responses); long-interval slow channels (hours)', suspicious: 'The hostile versions differ by DESTINATION and PROCESS, not rhythm — raw IPs, young domains, unsigned binaries as the attribution legs', note: 'Rhythm is necessary-not-sufficient (the L3-15 lesson): every detection combines periodicity + destination intelligence + process provenance' },
      { context: 'Tunneling channel shapes', normal: 'DNS for name resolution; ICMP for diagnostics; HTTP for applications', suspicious: 'DNS carrying data (TXT-heavy, entropy-in-context); ICMP with oversized/frequent payloads; HTTP with parameter-stuffed commands — protocols doing jobs they were never designed for', note: 'The tunneling tell is SHAPE VIOLATION: payloads and frequencies that the protocol\'s legitimate use never produces' },
      { context: 'Exfiltration curves', normal: 'Backup/sync rhythms (scheduled, balanced bidirectional, known destinations)', suspicious: 'Constant-rate unidirectional transfers; compress-then-upload sequences; transfers sized to evade thresholds (just-under patterns); archive-shaped bursts to new destinations', note: 'Exfil curves are the volume story from L2-21 with the network-side detail: rate constancy, direction asymmetry, timing relative to archive creation' },
    ],
    evidence: [
      {
        label: 'The C2 channel taxonomy, with catch signatures', source: 'Hunt program reference (synthetic training data)',
        kind: 'other',
        content: `C2 CHANNEL CLASSES AND THEIR CATCH SIGNATURES [SYNTHETIC]

CLASS 1 — application-layer over HTTPS:
  shape: normal-looking TLS to odd destinations; requests
    carry commands (cookie/parameter stuffed), responses
    carry tasking
  catch: destination rarity + periodicity + the process
    provenance (the three-leg rule); content invisible
    without decryption layer

CLASS 2 — DNS as channel:
  shape: TXT-heavy or high-entropy labels, volume up,
    NXDOMAIN-tolerant (the algorithm probes)
  catch: the net-05 six-part assessment (entropy is one
    leg of six)

CLASS 3 — domain fronting / CDN abuse:
  shape: TLS to major CDNs (destination looks legitimate);
    the inner Host/SNI divergence reveals the true target —
    visible only at decryption-capable layers
  catch: fronting detection needs the decryption layer or
    behavioral anomalies in CDN usage patterns; SNI-only
    estates have a documented blind spot here

CLASS 4 — fallback/multi-channel (the case-file pattern):
  shape: primary channel (12-min TLS) + fallbacks (6h v6,
    one-time cleartext HTTP gate) — redundancy against
    blocklists
  catch: cluster thinking (net-05's passive-DNS + the L2-23
    infrastructure pattern): block one channel and WATCH
    for the siblings; single-channel thinking misses the
    family

OPERATIONAL LESSON: channels come in FAMILIES; containment
  that does not hunt the siblings just selects for the
  backup channel. The infrastructure cluster is the unit
  of blocking, not the endpoint.`,
        fields: [
          { name: 'the four classes', meaning: 'HTTPS-carried, DNS-as-channel, fronting, multi-channel fallback — the taxonomy with per-class catchability' },
          { name: 'the fronting blind-spot note', meaning: 'SNI-only estates cannot see fronting: the honest coverage boundary, stated in the reference' },
          { name: 'the closing lesson', meaning: 'channels are families: containment hunts the cluster, not the single endpoint' },
        ],
        proves: 'The C2 taxonomy with catch signatures and honest visibility boundaries per class',
        doesNotProve: 'That the taxonomy is exhaustive — new channels emerge; the classes cover the dominant patterns',
        correlateWith: ['the periodicity analytics (l3-15)', 'destination intelligence joins', 'the decryption-layer coverage map'],
      },
      {
        label: 'The exfiltration curve, quantified', source: 'Exfil analysis (synthetic training data)',
        kind: 'netflow',
        content: `THE CURVES (three transfers, one host) [SYNTHETIC]:

TRANSFER A — constant-rate:
  22:05-22:58, 412 MB, rate variance < 4%: a metronome.
  machine-paced upload; no human burstiness.
TRANSFER B — threshold-adjacent:
  4 consecutive nights, 9.6-9.8 GB each: JUST under the
  10 GB daily alert threshold (which the attacker knew or
  guessed). The pattern of evasion is itself the signal.
TRANSFER C — burst after archive:
  23:04-23:52, 384 MB, preceded by .7z creation at 23:01
  (endpoint correlation): compress-then-upload, the L2-21
  preparation signature.

THE QUANTIFICATION DISCIPLINE:
 - direction ratio: out/in = 184:1 (transfer A) — data
   LEAVING, not syncing
 - rate variance: <4% for machine-paced vs human 40-80%
 - threshold adjacency: N transfers within 5% of any alert
   threshold = designed evasion, not coincidence (binomial
   honesty: 4 nights in a row at 96-98% of threshold has
   a vanishing innocent probability)
 - timing correlation: archive creation preceding transfers
   (endpoint-side) closes the content-class question

THE FINDING FORMAT (network-side): "three transfer shapes
  totaling X GB over Y days, all machine-paced, two showing
  evasion-design signatures, content class from archive
  correlation: project documents."`,
        fields: [
          { name: 'transfer B (the evasion curve)', meaning: 'threshold-adjacent regularity as designed evasion — the statistical honesty making the claim' },
          { name: 'the rate-variance discriminator', meaning: '<4% variance = machine pacing: the number separating exfil curves from human usage' },
        ],
        proves: 'Exfiltration curves quantified: rate variance, direction ratio, threshold adjacency, archive correlation',
        doesNotProve: 'Content without the endpoint-side archive evidence — the network curve + endpoint content join produces the class claim',
        correlateWith: ['endpoint archive events', 'the destination intelligence', 'threshold configurations (the attacker\'s map)'],
      },
    ],
    interview: [
      'Name the four C2 channel classes and the catch signature of each.',
      'What is threshold-adjacent regularity, and why does it qualify as designed evasion?',
      'Why does blocking one channel of a C2 family fail, and what is the correct unit of containment?',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Command and Control tactic pages (the channel taxonomy)', note: 'the technique-side reference' },
      { label: 'RITA methodology documentation (beaconing and long-connection analytics)', note: 'production analytics for the rhythm classes' },
    ],
    summary: {
      keyPoints: [
        'C2 classes: HTTPS-carried, DNS-as-channel, fronting (decryption-layer dependent), multi-channel fallback families.',
        'Channels are families: containment targets the infrastructure cluster, and single-channel blocking selects for backups.',
        'Exfil curves: rate variance (<4% = machine), direction ratio, threshold adjacency, archive-precedence correlation.',
      ],
      next: 'Next: reconnaissance and scanning on the wire — recognizing the knock before the break-in.',
    },
  },

  'net-10': {
    intro: 'Every intrusion begins with a knock: scanning, enumeration, probing for the open door and the soft target. This lesson covers the recon shapes on the wire — port sweeps, service fingerprinting, vulnerability-probing patterns — and the discipline of separating the internet\'s constant background scanning from the targeted reconnaissance that precedes real attacks.',
    prereqs: ['l1-04', 'net-02'],
    baseline: [
      { context: 'Background scanning (the weather)', normal: 'Constant internet-wide probes for common ports and known CVEs — from scanner networks, research projects, and botnets mapping everything', suspicious: 'Nothing per se: background scanning is environmental. It becomes signal when it MATCHES your actual exposure (the specific service you run, the version you have)', note: 'The L1-04 lesson\'s weather metaphor, deepened: you cannot stop rain; you care when it finds your specific open window' },
      { context: 'Targeted reconnaissance shapes', normal: 'Your authorized scanners; authenticated assessments from known sources on schedule', suspicious: 'Sequential sweeps from single sources; service-version fingerprinting beyond banner grabs; slow scans (minutes per port) designed to evade rate alerts; scans that follow up on findings with targeted probes', note: 'The follow-up behavior separates cartography from preparation: a scan that FINDS your admin panel and then probes it specifically is a different event than one that moves on' },
      { context: 'Port-sweep follow-up behavior', normal: 'Background sweeps moving on after probing; no return visits', suspicious: 'Sweeps that pause at your actual services, then return with version-specific probes', note: 'The return visit separates cartography from preparation — the discriminator that earns lead time' },
    ],
    evidence: [
      {
        label: 'From background noise to targeted recon — the transition', source: 'Flow analysis (synthetic training data)',
        kind: 'netflow',
        content: `THE TELEMETRY (one public IP, 24h) [SYNTHETIC]:

BACKGROUND (constant, low-signal):
  03:12  203.0.113.10 -> 3389,445,22 SYN, no follow-up
  03:14  198.51.100.7 -> /wp-admin GET 404 (web weather)
  ... ~2,400 probe events/day from ~1,100 unique sources ...

THE TRANSITION (what changed the case):
  09:41  203.0.113.99 -> SYN to 443 on our VPN appliance
         port — followed by FULL handshake + TLS + a specific
         cipher-suite probe (version fingerprinting)
  09:47  same source -> GET /remote/login (the appliance's
         known path) — RECONNAISSANCE WITH INTENT
  10:02  same source -> the CVE-specific exploit path for
         the appliance's public advisory (403 — mitigated)

READING (the three-stage pattern):
  cartography (what exists) -> enumeration (what version) ->
  exploitation attempt (the specific CVE)
  Background weather NEVER does stage 2; targeted recon
  ALWAYS does.

THE DETECTION LOGIC (from this pattern):
  high-signal compound: first-seen source + full-handshake
  (not just SYN) + service-specific paths + version probing
  — each stage raising the score; the compound fires at
  stage 2, BEFORE the exploit attempt at stage 3.`,
        fields: [
          { name: 'the three-stage pattern', meaning: 'cartography → enumeration → exploitation: the recon maturity model; stage-2 behavior is the discriminator' },
          { name: 'the compound detection', meaning: 'the design that fires at enumeration (pre-exploit), not after — the lead-time value' },
        ],
        proves: 'The recon taxonomy with the background/targeted discriminator and a pre-exploit detection design',
        doesNotProve: 'That all stage-2 activity leads to stage 3 — security researchers and Censys-class scanners probe versions too; source context completes the judgment',
        correlateWith: ['the scanner/researcher known-lists', 'the appliance version inventory', 'the exploit-attempt follow-on'],
      },
    ],
    interview: [
      'Separate background scanning from targeted recon — the three stages and the stage-2 discriminator.',
      'Design a detection that fires at reconnaissance, before exploitation. What is the compound signal?',
      'Design a detection that fires at reconnaissance rather than exploitation: the compound signal.',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Reconnaissance and Discovery technique pages', note: 'the behavior taxonomy' },
      { label: 'Public internet-scanner documentation (Censys/Shodan/Shadowserver)', note: 'knowing the weather sources' },
    ],
    summary: {
      keyPoints: [
        'Background scanning is weather: signal only when it matches your actual exposure.',
        'Targeted recon walks three stages: cartography → enumeration (the discriminator) → exploitation.',
        'Compound detections fire at stage 2: first-seen + full handshake + version probing + service paths.',
      ],
      next: 'Next: Active Directory on the wire — Kerberos, LDAP and SMB as network evidence.',
    },
  },

  'net-15': {
    intro: 'AD\'s protocols carry the identity story on the wire: Kerberos ticket exchanges, LDAP directory queries, SMB file sessions. Reading them as network evidence complements the DC-log view — showing what actually crossed segments, which hosts requested tickets for what services, and lateral movement\'s SMB shape.',
    prereqs: ['l1-18', 'l2-07', 'net-04'],
    baseline: [
      { context: 'Kerberos wire traffic', normal: 'AS exchanges at logon, TGS requests per service access, ticket renewals at ~10h boundaries — steady, user-rhythmic', suspicious: 'Burst TGS patterns (the Kerberoasting wire-shape: many service requests, rapid, one host); unusual encryption negotiation; ticket usage on hosts far from request origin (the L3-14 geography signal, wire-side)', note: 'The DC log (4768/4769) and the wire view cross-validate: same events, different visibility (logs carry identity detail; wire carries payload sizes and timing the logs never show)' },
      { context: 'SMB session shapes', normal: 'Map-drive connections at logon, file sessions matching user activity, administrative shares from management hosts per deployment cadence', suspicious: 'ADMIN$ + IPC$ sequences from non-management hosts (the PsExec service-install shape); SMB sessions crossing tier boundaries; write-heavy sessions to shares from accounts with read-only roles', note: 'The PsExec wire signature: SMB to ADMIN$ (copy binary) + service-control (install) + the service port opening — three steps visible in sequence' },
      { context: 'LDAP query patterns', normal: 'Directory lookups from applications and logon flows; batch queries from provisioning systems on schedule', suspicious: 'Bulk LDAP queries from single hosts (directory reconnaissance — the "who is admin" dump); LDAP simple binds (cleartext auth) where negotiated auth is standard', note: 'Directory recon on the wire: one host walking group memberships and admin lists — the enumeration that precedes targeted credential theft' },
    ],
    evidence: [
      {
        label: 'The PsExec lateral movement, seen on the wire', source: 'Network capture analysis (synthetic training data)',
        kind: 'pcap',
        content: `SMB SESSION SEQUENCE (synthetic) [SYNTHETIC DATA]:
host 10.10.24.31 -> srv-fin-db-03 (10.30.2.14)

1) NEGOTIATE + SESSION SETUP (authenticated as svc_backup)
2) TREE CONNECT \\\\srv-fin-db-03\\ADMIN$   ← the admin share:
   writing PSEXESVC.exe (SMB WRITE, 180 KB, signed binary)
3) DCE/RPC to the service control manager: CreateService
   (PSEXESVC, auto-start) + StartService
4) the service opens its OWN listening port; the source
   host connects: the interactive channel
5) cleanup attempt: DeleteService + ADMIN$ disconnect

THE WIRE-SIDE READING:
 - step 2+3 IS the remote-service-install signature: ADMIN$
   write + SCM calls in sequence — visible WITHOUT endpoint
   telemetry (the value: segments without EDR still tell
   this story)
 - the identity in the SESSION SETUP (svc_backup) joins the
   wire view to the credential story: the stolen account
   executing the movement
 - cross-check with the DC log: 7045 (service install)
   fires at step 3 — the log confirms what the wire showed
   (and the prefetch PSEXESVC record confirmed on the
   destination host: three sources, one event)`,
        fields: [
          { name: 'the ADMIN$+SCM sequence', meaning: 'the remote-service-install wire signature: two protocols in order, visible from any segment vantage' },
          { name: 'the three-source convergence', meaning: 'wire + DC log + destination prefetch: independent evidence agreeing — the standard of proof for movement claims' },
        ],
        proves: 'Lateral movement read from the wire with identity joins and multi-source corroboration',
        doesNotProve: 'What executed IN the service channel — the interactive traffic needs its own session analysis',
        correlateWith: ['DC 7045 events', 'destination prefetch/amcache', 'the credential timeline'],
      },
      {
        label: 'Directory reconnaissance over LDAP', source: 'Network telemetry (synthetic training data)',
        kind: 'netflow',
        content: `LDAP SESSION (synthetic) [SYNTHETIC DATA]:
host 10.10.24.31 -> dc-01 (10.30.1.5):389, 22:04-22:09

QUERY SEQUENCE (from the DC\'s directory-service logging):
  base: dc=corp,dc=example  filter: (objectClass=group)
  -> ALL groups enumerated (1,842 results)
  base: ...  filter: (member:1.2.840...:=CN=Domain Admins)
  -> membership of the admin group (recursive: 14 members)
  filter: (userAccountControl:...:=2) ... service accounts
  -> the service-account inventory (212 results)
  then: page-result controls (paged queries, 1000/page):
  every user's "description" and "manager" attributes

THE RECONNAISSANCE SHAPE:
 - breadth-first directory walking: groups -> privileged
   members -> service accounts -> organizational map
 - paged bulk pulls: volume AND coverage (not lookup-style
   single queries)
 - timing: 22:04, five minutes before the Kerberoasting
   burst (22:04-22:06 per the DC 4769 view) — recon CHOSE
   the targets, tickets harvested them

DETECTION INPUT: LDAP analytics on (query-filter diversity,
  result-set size, session timing) — the legitimate pattern
  is lookup-shaped; recon is enumeration-shaped (many
  distinct filters, large pages, sequential breadth).`,
        fields: [
          { name: 'the query-sequence semantics', meaning: 'the filter grammar readable as intent: groups → privileged → service accounts = target selection' },
          { name: 'the recon-to-attack timing', meaning: 'five minutes from directory map to ticket harvest: the operation\'s workflow visible across protocols' },
        ],
        proves: 'LDAP reconnaissance read as a target-selection workflow, joined to the attack that followed',
        doesNotProve: 'Attacker identity — the wire shows the compromised host\'s session; attribution follows the credential chain',
        correlateWith: ['DC 4769 burst (the follow-on)', 'the directory-service query logging', 'the host\'s broader timeline'],
      },
    ],
    interview: [
      'Describe the PsExec wire signature and why segment vantage can see it without endpoint agents.',
      'What does directory reconnaissance look like in LDAP query patterns?',
      'How do wire view and DC log view complement each other for Kerberos analysis?',
    ],
    refs: [
      { label: 'RFC 4120 (Kerberos), MS-SMB2 and MS-SCMR protocol documentation (Microsoft Open Specifications)', note: 'the protocol ground truth' },
      { label: 'RFC 4511 (LDAP operations)', note: 'the query semantics the recon shapes use' },
    ],
    summary: {
      keyPoints: [
        'PsExec wire signature: ADMIN$ write + SCM CreateService/StartService in sequence — visible from any segment vantage.',
        'LDAP recon: breadth-first filter walking with paged bulk pulls; lookup-shaped versus enumeration-shaped is the discriminator.',
        'Wire and DC logs cross-validate: identity detail from logs, payload/timing from the wire; multi-source proof for movement claims.',
      ],
      next: 'Next: lateral movement, tunneling and the network hunting workflow.',
    },
  },

  'net-12': {
    intro: 'This lesson assembles the network hunting workflow for movement and tunneling: the pivot patterns (SMB, RDP, WinRM, SSH), the tunneling shapes (SSH -L, DNS, ICMP, double-hop proxies), and the workflow that walks an initial compromise outward to full scope. It is the applied capstone of the movement-hunting threads running through the course.',
    prereqs: ['net-15', 'l3-14'],
    baseline: [
      { context: 'Movement channel distribution', normal: 'Admin protocols from management hosts per cadence; SSH between servers following deployment patterns; RDP from jump hosts only', suspicious: 'Admin protocols from user workstations; movement chains (host A→B→C within minutes); any admin protocol crossing tiers', note: 'The tier model from L3-14 rendered in channels: management protocols belong to management hosts, and their appearance elsewhere is the movement signal' },
      { context: 'Tunneling indicators', normal: 'Named use cases: legitimate site-to-site VPNs, sanctioned reverse proxies, documented dev tunnels — inventoried', suspicious: 'SSH with forwarded ports to internal destinations from external sources; SOCKS-shaped connection fan-in (one session, many outbound); protocols inside protocols (SMB inside HTTPS — header/footer stacking in captures)', note: 'Inventory the sanctioned tunnels FIRST: the difference between "we have tunnels" and "someone has tunnels" is the entire hunt' },
      { context: 'The double-hop problem', normal: 'Investigations acknowledging that attacker paths relay through multiple hosts; evidence gathered at each hop', suspicious: 'Investigations stopping at the first compromised host ("contained") while the relay chain continues elsewhere; treating the pivot host as the origin', note: 'Movement hunting follows hops until you reach either the true entry or a boundary you cannot cross — the scope question is "how far does the chain go", never "which host did it"' },
    ],
    evidence: [
      {
        label: 'The hop-chain, walked to its origin', source: 'Hunt case worklog (synthetic training data)',
        kind: 'netflow',
        content: `HUNT: scope the movement from INC-2299's compromised host
[SYNTHETIC DATA]

HOP 1 (known): corp-wks-0142 -> srv-fin-db-03
  via PsExec/ADMIN$ (the net-15 signature), 22:03-22:20
  credentials in play: svc_backup

HOP 2 (found by query): srv-fin-db-03 -> 10.30.1.5 (dc-01)
  SMB sessions 22:04-22:19 — BEFORE the hop-1 window ended:
  the DB server touched the DC DURING its own compromise
  (not after: concurrent movement, the classic relay)

HOP 3 (the surprise): dc-01 -> 10.20.8.20 (app-legacy-02)
  WinRM (5986) at 22:14, authenticated as svc_backup —
  OUTBOUND from the DC: the actor used the DC as a pivot
  toward the legacy app segment (the tier-0 crossing the
  architecture was supposed to prevent: finding filed,
  ARCH-31)

HOP 4 (the boundary): app-legacy-02 -> external 198.51.100.20
  HTTPS, 22:15-22:41 — the staging/exfil channel, ending at
  encryption start (22:41, the known timeline)

THE CHAIN, WRITTEN FOR THE CASE:
  wks-0142 →[PsExec]→ db-03 →[SMB]→ dc-01 →[WinRM]→ app-02
  →[HTTPS]→ external staging
  4 hops, 38 minutes, one credential (svc_backup) + one
  hop-3 unknown (the DC's own auth for outbound WinRM:
  likely the ticket reuse from L3-14's hunt — recorded as
  the open attribution question)

WORKFLOW LESSON: each hop\'s egress channels were enumerated
  before moving on; the chain terminated at the EXTERNAL
  boundary (staging), not at the first contained host. Scope
  = where the chain ends, and it ended outside.`,
        fields: [
          { name: 'the hop-2 concurrency note', meaning: 'relay movement overlaps hops: the DB touching the DC DURING its own compromise is the relay signature, not aftermath' },
          { name: 'the hop-3 architecture finding', meaning: 'tier-0 initiating outbound WinRM: the movement that crossed the boundary, filed as a durable architecture finding' },
          { name: 'the chain-termination rule', meaning: 'scope ends where the chain ends — at the external staging, not the first contained host' },
        ],
        proves: 'The movement-hunting workflow: hop-by-hop channel enumeration to the true boundary',
        doesNotProve: 'The hop-3 authentication mechanism — recorded as the open question with its resolving evidence named (ticket-reuse correlation)',
        correlateWith: ['the tier model (ARCH-31 finding)', 'the credential timeline', 'the external staging infrastructure'],
      },
      {
        label: 'The tunnel, found by fan-in shape', source: 'Hunt query development (synthetic training data)',
        kind: 'query',
        content: `HUNT: unsanctioned tunneling [SYNTHETIC]

THE SHAPE: a tunnel concentrates MANY logical connections
  through ONE physical session (fan-in):
  physical: host H <-> external E, one long session
  logical: many internal destinations reachable FROM that
    session's traffic (visible as: H makes connections to
    many internal targets whose timing correlates with the
    external session's inbound bursts)

QUERY (the correlation):
  flows by host where:
    external_session_count == 1 AND duration > 1h
    AND internal_destinations_touched > 10
    AND internal-connect timing correlates with external-
       inbound bursts (lag < 5s)
  -> 1 hit: app-legacy-02, session to 198.51.100.20:443
     (2.6 hours), 41 internal destinations touched within
     seconds of inbound bursts — RELAY CONFIRMED

INVENTORY CHECK (before the verdict): sanctioned-tunnel
  inventory: not listed. (Two sanctioned tunnels exist:
  site-to-site VPNs, different endpoints, listed.)

THE FINDING: the INC-2299 staging session was ALSO a relay:
  the actor tunneled internal reachability through the
  exfil channel — scope re-widened: the 41 internal
  destinations entered the case's exposure assessment.

PATTERN LIBRARY ENTRY: "single-external-session + burst-
  correlated internal fan-out" = relay signature; always
  checked against the sanctioned-tunnel inventory.`,
        fields: [
          { name: 'the fan-in shape definition', meaning: 'tunnels concentrate logical connectivity through one physical session — measurable as correlation, not content' },
          { name: 'the inventory-check placement', meaning: 'the sanctioned-tunnel list consulted BEFORE the verdict: the difference between finding and confirmation' },
        ],
        proves: 'Tunnel detection by shape correlation without payload visibility (the session was TLS throughout)',
        doesNotProve: 'What commands flowed through the relay — content needs endpoint or decryption-layer evidence',
        correlateWith: ['the sanctioned-tunnel inventory', 'the 41 destinations\' exposure assessment', 'the case\'s channel family (net-11)'],
      },
    ],
    interview: [
      'Walk the movement-hunting workflow: how did the four-hop chain get enumerated, and where does scope end?',
      'What is the fan-in tunnel shape, and why does it work without seeing payloads?',
      'Why do you inventory sanctioned tunnels before hunting unsanctioned ones?',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Lateral Movement and Tunneling technique pages', note: 'the technique taxonomy' },
      { label: 'Zeek documentation — software/tunnel detection notices (Zeek detects several tunnel types natively)', note: 'the analytics precedent' },
    ],
    summary: {
      keyPoints: [
        'Movement hunting walks hops to the true boundary; relay movement overlaps hops (concurrency is the signature).',
        'Tunnels show fan-in: one physical session, burst-correlated internal fan-out — shape detection without payloads.',
        'Sanctioned-tunnel inventory precedes the hunt; tier-crossing movement doubles as architecture findings.',
      ],
      next: 'Next: network security architecture — zones, firewalls, proxies and segmentation as the map your hunts read.',
    },
  },

  'net-07': {
    intro: 'Every hunt and case in this course read the network\'s architecture implicitly: zones, firewalls, proxies, segmentation. This lesson makes that map explicit — the trust boundaries, the control points, the traffic matrices — so your investigations reason from design intent (what SHOULD cross where) rather than folklore about what "the network" does.',
    prereqs: ['net-03', 'net-02'],
    baseline: [
      { context: 'Trust boundaries', normal: 'Documented zones with intended traffic matrices: user VLANs to app tiers, DMZ flows to defined backends, management networks isolated', suspicious: 'Undocumented paths discovered mid-incident ("why can the user VLAN reach the DB tier directly?"); controls that exist in the diagram but not in the config', note: 'The architecture-as-built versus architecture-as-drawn gap is a standing audit: every undocumented path found in an incident is a control failure with a paper trail' },
      { context: 'Control-point telemetry', normal: 'Each control point (firewalls, proxies, NDR sensors) with known coverage and blind spots; the L1-07 pipeline view extended to network controls', suspicious: 'Investigations assuming a control sees what it does not (proxies missing split-tunnel paths, firewalls logging post-NAT only, sensors absent on the management VLAN)', note: 'Know each control\'s vantage the way you know each log\'s: coverage maps make the blind spots explicit BEFORE the incident relies on them' },
      { context: 'Rulebase change cadence', normal: 'Changes through review at change-window rhythm; hit-rates reviewed quarterly', suspicious: 'Rules added at incident pace, never revisited; any-any rules appearing; zero-hit rules aging silently', note: 'The temp-rule graveyard grows one urgent change at a time — the recurring architecture lesson' },
    ],
    evidence: [
      {
        label: 'The as-built audit, finding the as-drawn gaps', source: 'Architecture audit (synthetic training data)',
        kind: 'other',
        content: `ARCHITECTURE AUDIT: intended vs observed [SYNTHETIC]

METHOD: flow telemetry (30d) vs the documented traffic
  matrix; every observed flow class NOT in the matrix = a
  finding.

FINDING 1 (the big one): user VLAN (10.10.24.0/19) ->
  database tier (10.30.2.0/24) on 1433/3306 — DIRECT,
  2.1M flows/month.
  intended path: user → app tier → DB (two-hop).
  as-built: a firewall rule from a 2019 migration ("temp:
  allow app testing") never removed.
  CONSEQUENCE: the tier model the L3-14 hunts rely on is
  compromised at exactly this boundary — the hunts were
  querying a topology that does not exist here.

FINDING 2: management VLAN reaching DMZ hosts on ANY port
  (admin full-open rule) — intended: specific ports, per-
  system. The full-open rule defeats the DMZ\'s containment
  purpose from the inside.

FINDING 3 (positive): no flows cross the OT/IT boundary
  (the intended isolation HOLDS — the audit proves it,
  which is as valuable as finding violations).

REMEDIATION + HUNT IMPLICATIONS:
  - F1/F2 rule changes filed with the audit as evidence
  - the tier-model hunts re-baselined for the corrected
    topology
  - the audit scheduled quarterly: as-built drift is a
    living risk, not a one-time discovery`,
        fields: [
          { name: 'the method line', meaning: 'telemetry vs documented matrix: architecture auditing as a data exercise, not a diagram review' },
          { name: 'FINDING 1\'s hunt consequence', meaning: 'the tier-model hunts queried a non-existent topology: as-built truth invalidates and re-baselines analytics' },
          { name: 'FINDING 3 (the positive proof)', meaning: 'audits prove what HOLDS too — the OT boundary\'s verified isolation is a documented asset' },
        ],
        proves: 'Architecture auditing as intended-vs-observed telemetry analysis with remediation and hunt re-baselining',
        doesNotProve: 'That flows not observed never happen — the audit is bounded by its window and vantage (stated per the discipline)',
        correlateWith: ['the firewall rulebase (change history!)', 'flow telemetry retention', 'the tier-model baselines'],
      },
    ],
    interview: [
      'How do you audit architecture as-built? What makes a finding, and what does a finding do to your hunts?',
      'Why is a proven isolation (FINDING 3) as valuable as a discovered violation?',
      'What does the as-built audit method produce, and why does a proven isolation count as a finding?',
    ],
    refs: [
      { label: 'NIST SP 800-41 (firewalls and firewall policy) and SP 800-125 (virtualization security)', note: 'the control-point doctrine' },
      { label: 'Zero-trust literature (NIST SP 800-207) — the model the next lesson covers', note: 'where the architecture discipline is heading' },
    ],
    summary: {
      keyPoints: [
        'Architecture is intended-vs-observed: telemetry against the documented traffic matrix, quarterly.',
        'As-built drift invalidates analytics (tier-model hunts) — findings re-baseline them.',
        'Each control point has a coverage map: vantages and blind spots known before incidents rely on them.',
      ],
      next: 'Next: network telemetry — firewall, proxy, NetFlow, Zeek and pcap: what each one proves.',
    },
  },

  'net-08': {
    intro: 'Five network evidence types, five different truths: firewalls prove policy decisions, proxies prove application identity, NetFlow proves volume and direction, Zeek proves protocol semantics, pcap proves content. Investigations fail when analysts ask the wrong source for the wrong truth. This lesson is the definitive mapping — what each source is FOR.',
    prereqs: ['net-07', 'l1-07'],
    baseline: [
      { context: 'Source-question fit', normal: 'Questions routed to the source that can answer them: "was it blocked?" → firewall; "who was the user?" → proxy auth; "how much left?" → flow+SRUM; "what protocol?" → Zeek; "what content?" → pcap while retained', suspicious: 'Content questions asked of NetFlow; user attribution expected from post-NAT firewall logs; protocol claims from port numbers alone', note: 'The fit table is the lesson: every mismatch produces either silence (false nothing) or fabrication (confident wrong)' },
      { context: 'Retention stacking', normal: 'Retention designed per source\'s role: flows long (cheap), Zeek logs long, proxy medium, firewall medium, pcap short (expensive, bounded)', suspicious: 'Flat retention (everything 30 days — pcap too small to be useful, or too expensive to keep); investigations asking pcap-depth questions of week-old events', note: 'Retention is a designed gradient: know the depth-vs-window tradeoff per source and design questions accordingly' },
      { context: 'Source freshness agreement', normal: 'All five sources current within expected latencies; clocks NTP-disciplined', suspicious: 'One source silent while others show activity for the same asset — the pipeline SLO breach', note: 'Cross-source freshness is the cheapest integrity check: a lagging source lies by omission' },
    ],
    evidence: [
      {
        label: 'The definitive fit table — one question, five answers', source: 'Program reference (synthetic training data)',
        kind: 'other',
        content: `SOURCE FIT TABLE (the lesson's core artifact) [SYNTHETIC]

QUESTION                      BEST SOURCE    WHY
was it allowed or blocked?    firewall       the policy verdict IS the log
who (which user)?             proxy          authenticated application use
how much, which direction?    NetFlow/SRUM   byte accounting per flow/app
what protocol really?         Zeek           payload-based identification
what did it contain?          pcap (recent)  the actual bytes
which process?                endpoint       Sysmon 3 / EDR — the ONLY
                                             network-source answer to
                                             "which binary"
destination reputation?       proxy/Zeek +   name-resolved destinations
                              intel joins    + enrichment

THE CLASSIC MISFIRES (each with its correction):
 - "pcap shows nothing at 3 weeks" → pcap retention is
   hours-days by design; the flow record persists — ask it
 - "the firewall never saw the user" → post-NAT logs lack
   identity; the proxy's authenticated view has it
 - "it is port 443 so it is HTTPS" → only Zeek's service
   field (or TLS handshake) proves the protocol; ports are
   priors (the L1-03 lesson, escalated)
 - "no proxy log = the site was bypassed" → absence in ONE
   source is not proof of bypass: split tunnels, direct
   connections, proxy failures and coverage gaps all
   produce the same absence — enumerate the alternatives
   before claiming bypass (the L1-07 discipline, stated
   for network sources)`,
        fields: [
          { name: 'the fit table', meaning: 'question → source → why: the routing discipline for every network investigation' },
          { name: 'the bypass misfire', meaning: 'the master-prompt rule embodied: proxy absence has four explanations; bypass is a claim requiring the alternatives excluded' },
        ],
        proves: 'The five-source truth map with its classic failure modes corrected',
        doesNotProve: 'That the table is static — sources evolve (DNS-layer lessons, decryption layers); the table is maintained',
        correlateWith: ['the retention schedule per source', 'coverage maps per control point', 'the endpoint-join patterns'],
      },
    ],
    interview: [
      'Route these questions: blocked? which user? how much left? what protocol? which process? — source and why.',
      'A proxy shows no connection for a host that definitely browsed. Give the four explanations before "bypass".',
      'Route these questions to their sources: blocked? which user? how much left? what protocol? which process?',
    ],
    refs: [
      { label: 'NetFlow (RFC 3954) / IPFIX (RFC 7011); Zeek log documentation', note: 'the format ground truths' },
      { label: 'NIST SP 800-137 — continuous monitoring (source-role design)', note: 'the framework for why sources exist' },
    ],
    summary: {
      keyPoints: [
        'Five sources, five truths: policy verdicts (firewall), identity (proxy), volume (flow/SRUM), protocol (Zeek), content (pcap), process (endpoint only).',
        'Retention is a designed gradient: ask depth-appropriate questions of the window that exists.',
        'Single-source absence has multiple explanations — bypass is a claim that enumerates and excludes alternatives.',
      ],
      next: 'Next: zero trust, NAC and identity-aware networks — when location stops mattering.',
    },
  },

  'net-16': {
    intro: 'Zero trust inverts the perimeter assumption: no network location is inherently trusted, every access is verified per-request, and segmentation follows identity rather than topology. For SOC work this changes both the attack surface (identity becomes the boundary) and the evidence map (policy decisions move to identity-aware control points). This lesson covers the model and its network-facing components — NAC, identity-aware proxies, micro-segmentation — as investigation terrain.',
    prereqs: ['net-07'],
    baseline: [
      { context: 'Policy enforcement points', normal: 'Per-request verification at identity-aware proxies/gateways; decisions logged with identity context; micro-segmentation policies declarative', suspicious: 'Zero-trust-branded deployments with implicit trust zones left intact (the label without the property); policy exceptions accumulating into a new soft perimeter', note: 'Audit zero trust the way you audit architecture: intended (per-request verification) versus observed (flows that bypass the verification points)' },
      { context: 'Evidence implications', normal: 'Access logs carrying identity + device posture + decision at the enforcement point; investigation pivoting on identity rather than IP', suspicious: 'Investigations still keying on IPs in an identity-keyed environment (attribution decaying as ephemeral addressing and per-session decisions dominate)', note: 'The evidence shift: where segmentation followed VLANs, attribution followed addresses; where it follows identity, attribution follows policy logs — your joins change' },
      { context: 'Per-request verification load', normal: 'Policy decisions at expected volumes and latencies; exceptions counted and few', suspicious: 'Exception rates climbing (the soft perimeter forming); verification latencies spiking under load', note: 'Exception rate is the zero-trust health metric: every exception is a small legacy perimeter returning' },
    ],
    evidence: [
      {
        label: 'The identity-aware decision log, investigated', source: 'Zero-trust enforcement logs (synthetic training data)',
        kind: 'other',
        content: `IDENTITY-AWARE PROXY DECISION LOG (synthetic) [SYNTHETIC]:

ts: 09:14:35Z
principal: j.abiodun@corp.example
device: managed-laptop-4412 (posture: compliant, agent 4.2)
destination: finance-app.internal (app-segment)
policy: FINANCE-APP-ACCESS
decision: ALLOW (mfa within session, device compliant)
session: zt-sess-88214 (issued 09:12:29 — note: 2 minutes
  after the suspicious sign-in the identity lesson tracked)

THE INVESTIGATION PATTERN (what changed vs perimeter era):
 - the JOIN KEY is principal + session, not source IP:
   the same case (the AiTM compromise) surfaces here as
   "session zt-sess-88214 accessed finance-app" — pivoting
   from the sign-in anomaly to application access without
   any address arithmetic
 - device posture in the log: the AiTM session shows
   "unregistered device" — the control ASKED for posture,
   the policy required it... and this access was ALLOWED
   under an exception (legacy-app-compat) → the finding:
   the exception policy is the soft spot; the attacker's
   session walked through exactly that gap
 - per-request decisions mean the timeline is decision-
   dense: every access visible, not just session setup`,
        fields: [
          { name: 'the join-key shift', meaning: 'identity + session as the pivot: attribution without address arithmetic — cleaner AND demanding identity-log fluency' },
          { name: 'the exception finding', meaning: 'zero trust\'s soft spots are its exceptions: the legacy-compat allow is the modern equivalent of the 2019 temp firewall rule' },
        ],
        proves: 'Identity-era network investigation: decision logs as the evidence spine, exceptions as the attack surface',
        doesNotProve: 'That zero trust eliminates network evidence — flows still matter for what bypasses enforcement; the layers stack',
        correlateWith: ['the identity-plane timeline', 'the exception-policy inventory', 'flows for unmanaged paths'],
      },
    ],
    interview: [
      'What changes in investigation joins when segmentation follows identity instead of topology?',
      'Where do zero-trust deployments actually leak — name the pattern and its perimeter-era equivalent.',
      'Where do zero-trust deployments actually leak, and what is the perimeter-era equivalent?',
    ],
    refs: [
      { label: 'NIST SP 800-207 — Zero Trust Architecture', note: 'the canonical model document' },
      { label: 'NAC standards and deployment literature (802.1X, RFC 3580-era and modern guides)', note: 'the network-facing enforcement layer' },
    ],
    summary: {
      keyPoints: [
        'Zero trust moves boundaries to identity: policy logs become the evidence spine; joins key on principal+session.',
        'Exceptions are the soft perimeter: audit allow-policies with the same discipline as firewall rulebases.',
        'Network evidence still matters — for everything that bypasses enforcement points; the layers stack.',
      ],
      next: 'Next: cloud and container networking — investigating the VPC era.',
    },
  },

  'net-19': {
    intro: 'Cloud networking is software-defined networking at scale: VPCs, security groups, overlays, NAT gateways, load balancers and container meshes — all configurable by API, all auditable by API, and all different from the CLI-era networks your instincts trained on. This lesson maps the cloud network evidence: what replaces firewall logs, where flows live, and how container networking adds another overlay layer.',
    prereqs: ['net-07', 'l2-08'],
    baseline: [
      { context: 'Security-group evidence', normal: 'SG changes through IaC with review; flow logs enabled on sensitive subnets; the SG rulebase audited like any firewall', suspicious: '0.0.0.0/0 ingress rules appearing outside the documented DMZ pattern; SG changes outside change control (API-made, human-unreviewed); flow logs disabled on exactly the subnet that later matters', note: 'Security groups ARE cloud firewalls: the net-07 audit discipline transfers directly, with the addition that the rulebase is API-mutable and every change is in the control-plane audit' },
      { context: 'Overlay visibility', normal: 'VPC flow logs for the underlay; container-network policies logged by the CNI/service mesh; the overlay-vs-underlay mapping documented', suspicious: 'Investigations reading pod-to-pod traffic in VPC flow logs (often collapsed to node-level — the overlay hides inside the underlay); mesh policies with no audit logging', note: 'Know the collapse points: VPC flow logs show node IPs, not pods; the pod-level truth lives in the CNI/mesh logs — asking the wrong layer produces confident nothing' },
      { context: 'Security-group rule hygiene', normal: 'SGs scoped to ports and protocols per service; flow logs on sensitive subnets', suspicious: '0.0.0.0/0 ingress outside the DMZ pattern; SG changes outside IaC review', note: 'Security groups are cloud firewalls: same rulebase discipline, doubly change-controlled because API-mutable' },
    ],
    evidence: [
      {
        label: 'The same event, underlay and overlay', source: 'Cloud network investigation (synthetic training data)',
        kind: 'cloudtrail',
        content: `INCIDENT QUESTION: did pod A in the payments service
reach pod B in the legacy service? [SYNTHETIC DATA]

UNDERLAY VIEW (VPC flow logs):
  10.40.2.11 (node-3) -> 10.40.3.7 (node-5) :8443
  2.1 MB over 14 minutes — node-to-node, THAT IS ALL.
  (which pods? unknowable from this log: the overlay
  collapsed when traffic left the pod network)

OVERLAY VIEW (CNI/mesh logs):
  pod payments-api-7d9f (ns: payments) ->
  pod legacy-sync-5c2a (ns: legacy) :8443
  via the service mesh, policy: LEGACY-SYNC-ALLOW (a
  mesh policy created 3 days ago — change-controlled?
  checking the audit: created via kubectl by the deploy
  pipeline, reviewed: NO — pipeline credential used
  outside the pipeline window)

THE COMBINED STORY: the flow logs proved SOMETHING crossed
nodes; the mesh logs proved WHAT and under WHICH policy;
the control-plane audit proved the policy itself was the
intrusion\'s preparation (the attacker with the pipeline
credential pre-opened the path).

THE RULE: cloud/container network investigations are
TWO-LAYER by construction — underlay logs bound the volume
and node topology; overlay logs carry the service truth;
the control-plane audit explains the policy. Missing any
layer leaves a confident gap.`,
        fields: [
          { name: 'the collapse point', meaning: 'VPC flow logs show nodes not pods: asking pod questions of underlay logs yields nothing, correctly' },
          { name: 'the two-layer rule', meaning: 'underlay (volume/topology) + overlay (service identity) + control-plane (policy provenance): the complete cloud-network evidence stack' },
        ],
        proves: 'Cloud/container network truth assembled across three evidence layers',
        doesNotProve: 'Payload content — layers give identity and policy, not bytes; that remains pcap-equivalent territory (rare in cloud)',
        correlateWith: ['the SG/mesh policy audit trail', 'the pipeline credential timeline', 'node-level flow baselines'],
      },
    ],
    interview: [
      'Why do VPC flow logs not answer pod-to-pod questions, and what does?',
      'Walk the three-layer cloud network evidence stack and what each layer proves.',
      'Why do VPC flow logs not answer pod-to-pod questions, and which log does?',
    ],
    refs: [
      { label: 'AWS VPC Flow Logs / Azure NSG flow logs / GCP VPC flow logging documentation; Kubernetes NetworkPolicy documentation', note: 'the layer ground truths per platform' },
      { label: 'Cilium/Calico (CNI) observability documentation', note: 'the overlay-layer evidence tooling' },
    ],
    summary: {
      keyPoints: [
        'Security groups are cloud firewalls: API-mutable, audit-logged, audited with the same discipline.',
        'Underlay logs (nodes/volume) versus overlay logs (pods/services): ask each layer its own question.',
        'Policy provenance lives in the control-plane audit — the policy itself can be the intrusion\'s preparation.',
      ],
      next: 'Next: IDS and IPS rule craft — Snort and Suricata for network defenders.',
    },
  },

  'net-21': {
    intro: 'Writing IDS/IPS rules is the detection engineering of the wire: Snort/Suricata syntax, the traffic-matching semantics, and the craft of rules precise enough to alert without drowning the SOC. This lesson covers rule anatomy, the writing process (hypothesis to tested rule), and the performance consciousness that production rule sets demand.',
    prereqs: ['net-06', 'l3-06'],
    baseline: [
      { context: 'Rule anatomy fluency', normal: 'Actions, protocols, addresses/ports, direction, options (msg, sid, rev, content with modifiers) read and written fluently', suspicious: 'Copy-pasted rules with unmodified sids (collision risk); content matches without context anchors matching everything everywhere', note: 'The rule header is the cheap filter, the options are the precision: craft means narrowing in both, with sids and revisions under your control' },
      { context: 'Precision engineering', normal: 'Rules tested against benign corpora before deployment; thresholds/suppression documented; performance profile measured', suspicious: 'Rules deployed on syntax validity; the "it compiled, ship it" failure; regex-heavy options without cost awareness dragging sensor throughput', note: 'The detection-engineering discipline transfers: fixtures, noise audits, budgets — the wire version' },
      { context: 'Sensor throughput headroom', normal: 'Sensors under 70% capacity; drops below 0.1%; rule updates on cadence', suspicious: 'Drop rates rising after new rules (cost regressions); saturation at peak hours (quiet blindness)', note: 'A saturated sensor is a confident blind spot — capacity metrics are detection-reliability metrics' },
    ],
    evidence: [
      {
        label: 'A rule written from hypothesis to deployment', source: 'Rule development worklog (synthetic training data)',
        kind: 'rule',
        content: `HYPOTHESIS: the campaign's cleartext fallback (the
gate.php channel from the case files) is catchable at the
sensor. [SYNTHETIC]

DRAFT 1 (the concept, over-broad):
  alert http any any -> any any (msg:"gate.php access";
   content:"gate.php"; sid:9000001; rev:1;)
  -> fires on ANY http with that string ANYWHERE: URIs,
    bodies, headers. Noise audit: 40+ benign hits/day
    (a fitness app's API uses the same string).

DRAFT 2 (anchored and shaped):
  alert http any any -> any any
   (msg:"ExampleLoader fallback gate access";
    content:"GET"; http_method;
    content:"/gate.php"; http_uri;                <- the URI
    content:"id="; http_uri; distance:0; within:16;  <- param
    content!"User-Agent|3a| Mozilla/5.0";           <- NOT the
      common browser UA (the malware uses legacy UAs
      per the case sandbox reports)
    sid:9000001; rev:2;)
  -> noise audit: 0 benign hits in 7-day corpus replay;
    fires on the replayed campaign traffic (fixture).

PERFORMANCE NOTES (the cost consciousness):
 - http_uri content matching uses the pre-filter engine:
   cheap. The negated UA adds per-packet cost — measured
   sensor impact: <2% throughput. Accepted.
 - flow:established,to_server would further narrow; added
   in rev:3 after review.

DEPLOYMENT: enabled IDS-mode (alert-only) per policy; the
noise contract: 0-1 alerts/day expected; fixtures in CI.`,
        fields: [
          { name: 'draft 1 → draft 2', meaning: 'the narrowing: method + URI + parameter anchors + the negated tell — each option justified by case evidence' },
          { name: 'the performance block', meaning: 'cost measured, not assumed: pre-filter friendliness and the accepted overhead' },
        ],
        proves: 'Rule craft as hypothesis-driven engineering with noise audits and cost measurement',
        doesNotProve: 'Coverage of the TLS channel — this rule sees the cleartext fallback only; the encrypted paths need the metadata analytics',
        correlateWith: ['the case\'s sandbox evidence (UA tell)', 'the benign corpus', 'sensor capacity monitoring'],
      },
    ],
    interview: [
      'Walk a rule from hypothesis to deployment: the narrowing steps and what each option contributes.',
      'What are the performance costs of rule options, and how do you measure them?',
      'Walk a rule from hypothesis to deployment: the narrowing steps and the measured cost.',
    ],
    refs: [
      { label: 'Snort 3 / Suricata rule documentation (official syntax references)', note: 'the syntax ground truth' },
      { label: 'Emerging Threats / Talos rule sets (public rule corpora)', note: 'read production rules for craft patterns' },
    ],
    summary: {
      keyPoints: [
        'Rules are hypothesis-driven: header narrows cheap, options add precision from case evidence.',
        'Noise audits against benign corpora precede deployment; fixtures go to CI.',
        'Cost is measured (pre-filter friendliness, per-option overhead) — sensors have budgets.',
      ],
      next: 'Next: encrypted traffic analysis — JA3/JA4 fingerprints and TLS anomalies.',
    },
  },

  'net-22': {
    intro: 'With payloads encrypted, the handshake becomes the evidence: client and server hello fingerprints (JA3/JA4-class), cipher and extension anomalies, and the behavioral patterns of TLS usage. This lesson covers fingerprint computation and use — with the accuracy the master prompt demands: fingerprints identify STACKS, not devices, not malware, and their limits shape honest detections.',
    prereqs: ['net-06', 'l3-15'],
    baseline: [
      { context: 'Fingerprint usage', normal: 'JA3/JA4 values clustered into stack families (browsers, malware kits, tooling libraries); rarity assessed within the estate\'s stack inventory', suspicious: 'Rare fingerprints on server-facing connections; known-malware-kit fingerprints; fingerprint-plus-context compounds (rare stack + raw-IP destination + Temp-path process)', note: 'The compound rule again: a fingerprint is one leg — stack rarity joins destination intelligence and process provenance to make a case' },
      { context: 'Fingerprint interpretation', normal: 'Analysts state what fingerprints are: hashes of hello parameters identifying TLS stack configurations', suspicious: 'Claims that JA3 "identifies the malware" or "the device": fingerprint collisions across all software sharing a stack; malware using standard libraries indistinguishable from legitimate tools', note: 'The master-prompt rule embodied: JA3/JA4 are not unique identities and not proof — they are stack descriptors with known collision properties' },
      { context: 'Stack-census stability', normal: 'The estate fingerprint distribution stable week over week; new stacks only with new software', suspicious: 'Fingerprint churn without software changes (tool rotation); single-use fingerprints (compiled-per-run malware)', note: 'Census diffs are the signal: what changed in the stack inventory, joined to what changed in software' },
    ],
    evidence: [
      {
        label: 'A fingerprint hunt, run honestly', source: 'Hunt program records (synthetic training data)',
        kind: 'query',
        content: `HUNT: TLS stack anomalies on egress [SYNTHETIC DATA]

STEP 1 — the estate fingerprint census (the baseline):
  7-day egress, group by ja4 (the more stable modern
  fingerprint; ja3 kept for legacy-tool correlation):
  top stacks: 2 browser families (61%), corporate agent
  (12%), sync client (9%), build tooling (4%), long tail
  (14% = 130 distinct rare stacks, mostly niche software)

STEP 2 — the rare-stack query (rarity WITH context):
  rare-stack (seen on <=3 hosts) AND destination NOT IN
  known-business AND raw-IP OR young-domain destination
  -> 6 rows:
   5 = niche legit software (verified per vendor docs;
       baselined)
   1 = ja4 "t13d1516h2_8daaf6152771_b186095e22b6" (a
       Python-requests-shaped stack) on corp-wks-0142,
       to 203.0.113.99:443 — the C2. The stack MATCHES
       the campaign sandbox (the loader\'s Python-based
       stager), the destination matches the case, the
       process was Temp\\update.exe: THREE legs converge.

STEP 3 — the honest write-up:
  "fingerprint t13d1516... (a Python HTTP-library stack)
  observed on one host to known-malicious infrastructure;
  consistent with the campaign's stager per sandbox
  correlation. The fingerprint alone is NOT malware
  identification — the same stack serves thousands of
  legitimate scripts. Detection deployed as the compound:
  rare-stack + unknown-destination, per the three-leg
  rule."

STEP 4 — the collision caveat, documented: the deployed
  compound will fire on legitimate Python tooling hitting
  new destinations (expected: ~2/week benign) — the noise
  profile accepts this; fingerprint-only blocking was
  REJECTED precisely because of collisions.`,
        fields: [
          { name: 'the census-first step', meaning: 'the estate\'s stack inventory before rarity claims — the L3-18 baseline discipline, fingerprint-localized' },
          { name: 'the honest write-up', meaning: 'the claim stated with its collision properties and the three-leg composition' },
          { name: 'the rejected alternative', meaning: 'fingerprint-only blocking rejected ON collision grounds: the documented decision prevents the classic misuse' },
        ],
        proves: 'Fingerprint analytics run with interpretation honesty: stacks identified, compounds deployed, collisions respected',
        doesNotProve: 'That rare+unknown catches all malware TLS — standard stacks on legitimate-looking domains evade by design; coverage stated, not inflated',
        correlateWith: ['the estate stack census (maintained)', 'destination intelligence', 'process provenance joins'],
      },
    ],
    interview: [
      'What exactly does a JA3/JA4 fingerprint hash, and what can it NEVER tell you?',
      'Design the fingerprint-based detection compound, and explain why fingerprint-only blocking is rejected.',
      'What does a JA3/JA4 fingerprint hash, and what can it NEVER tell you?',
    ],
    refs: [
      { label: 'JA3 (Salesforce research, 2017) and JA4 (Fox-IT/John Althouse, 2023) — the original papers/posts', note: 'the fingerprint definitions from their authors' },
      { label: 'RFC 8446 — the hello fields the fingerprints hash', note: 'the protocol basis' },
    ],
    summary: {
      keyPoints: [
        'Fingerprints identify TLS stack configurations — with collisions; never devices, never malware alone.',
        'Census first, rarity second, compounds third: rare-stack + destination intelligence + process provenance.',
        'Fingerprint-only blocking fails on collisions; the documented rejection is part of the craft.',
      ],
      next: 'Next: flow analytics at scale — Zeek logs, RITA and Brim on real hunts.',
    },
  },

  'net-23': {
    intro: 'Flow analytics is network hunting at scale: Zeek\'s structured logs, RITA\'s beaconing and long-connection scoring, Brim\'s pcap-to-search pipeline — the tooling that makes millions of conversations queryable. This lesson runs the real hunts these tools enable and teaches the cross-referencing that turns their outputs into cases.',
    prereqs: ['net-08', 'net-22', 'l3-02'],
    baseline: [
      { context: 'Zeek log fluency', normal: 'conn/dns/http/ssl/ssh logs read field-by-field; notice.log (Zeek\'s own detections) monitored; the file-extraction and intel frameworks known', suspicious: 'Hunting only in conn.log (the richest but least specific); ignoring notice.log\'s built-in signatures; missing the intel framework\'s hit logging', note: 'Zeek is a detection engine packaged as a logger: its notices and intel hits are detections you already own — read them' },
      { context: 'Tool-chain fit', normal: 'RITA for beaconing/long-connection scoring at batch; Brim for pcap-scale interactive exploration; the SIEM for cross-source joins', suspicious: 'Using one tool for everything (Brim for estate-scale batch; RITA for interactive exploration); exporting raw tool outputs to stakeholders without analyst triage', note: 'The tools have shapes: batch-scoring, interactive-exploration, cross-source-joining — matching the tool to the question is part of the craft' },
      { context: 'Long-connection population', normal: 'Expected long flows (backups, tunnels, DB sessions) dominating the over-one-hour set', suspicious: 'New long-connections from servers to external destinations; long flows on ports no service should hold', note: 'Long-connection analytics catch what burst detection misses: the slow channel below rate thresholds' },
    ],
    evidence: [
      {
        label: 'The tool-chain hunt — one question, three tools', source: 'Hunt worklog (synthetic training data)',
        kind: 'zeek',
        content: `QUESTION: is the campaign's slow channel active anywhere
else in the estate? (the 6h-interval v6 fallback from the
case files) [SYNTHETIC]

TOOL 1 — RITA (batch scoring, 30 days):
  beacon score + long-connection analysis across all hosts:
  -> top-50 beacon candidates; 1 stands out: host
     app-legacy-02, 5.9h average interval, jitter 4%,
     score 0.93 — the slow-channel rhythm family
  (LIMITS: RITA scores the RHYTHM; it cannot see the
   destination's meaning or the process — that is not
   its job)

TOOL 2 — Zeek logs (the structured truth):
  conn.log for app-legacy-02 to the flagged destination:
  service=ssl, 210 connections over 30 days, orig_bytes
  tiny, resp_bytes occasional 2-8KB (command-shaped —
  the net-11 signature at 6-hour scale)
  dns.log: NO queries (raw-IP — consistent with the
  family's tradecraft)
  ssl.log: JA4 = the campaign's Python-stack fingerprint
  (the net-22 census: rare in estate) — THIRD leg
  converging

TOOL 3 — the SIEM join (cross-source):
  endpoint telemetry for app-legacy-02: the connections
  attributed to "sync-agent.exe" in Program Files...
  signed by a vendor the org HAS — but the binary's hash
  does NOT match the deployed version (a replaced signed
  binary — the supply-chain tell, escalated as CASE)

THE WORKFLOW LESSON: each tool answered ITS question
  (rhythm → protocol/stack → process/identity); the case
  emerged from the chain, not from any single output —
  and every tool\'s output was TRIAGED, never forwarded.`,
        fields: [
          { name: 'tool 1 + its stated limits', meaning: 'RITA owns the rhythm question and nothing more — the honest tool boundary written into the workflow' },
          { name: 'the three-leg convergence', meaning: 'rhythm + stack fingerprint + replaced-binary attribution: the compound forming across tools' },
        ],
        proves: 'The tool-chain hunt: batch scoring, structured protocol truth, cross-source attribution — chained with triage',
        doesNotProve: 'That the chain catches non-rhythmic channels — the question defined the tools; other shapes need other hunts',
        correlateWith: ['the campaign cluster (destination, stack, tradecraft)', 'the vendor-binary deployment manifest', 'RITA\'s batch schedule'],
      },
    ],
    interview: [
      'Which question belongs to RITA, which to Zeek\'s structured logs, which to the SIEM join — and why does the chain matter?',
      'What does Zeek\'s notice.log represent, and why do hunts that ignore it leave detections on the table?',
      'Which question belongs to RITA, which to Zeek logs, and which to the SIEM join?',
    ],
    refs: [
      { label: 'Zeek documentation (log fields, notice framework, intel framework)', note: 'the structured-truth layer, from the source' },
      { label: 'RITA (Active Countermeasures) and Brim (Brim Security) documentation', note: 'the batch-scoring and interactive-exploration layers' },
    ],
    summary: {
      keyPoints: [
        'Tool shapes: RITA scores rhythms, Zeek logs carry protocol/stack truth, the SIEM joins identity/process — chains, not silos.',
        'Zeek\'s notices and intel hits are detections you own: monitor them like any rule output.',
        'Tool outputs get triaged, never forwarded — the analyst is the convergence point.',
      ],
      next: 'Next: operationalizing NDR — sensor health, tuning and alert quality at production scale.',
    },
  },

  'net-28': {
    intro: 'An NDR deployment lives or dies on operations: sensor health, coverage of the blind segments, alert-quality budgets and the tuning discipline that keeps a year-old deployment as sharp as day one. This lesson covers the operational program — the dashboards, the tuning cadence, and the alert-quality metrics that make NDR a durable capability.',
    prereqs: ['net-23', 'l3-06'],
    baseline: [
      { context: 'Sensor fleet health', normal: 'Per-sensor ingestion/processing monitored; SPAN/tap integrity verified; firmware/config drift tracked', suspicious: 'Silent sensor degradation (drops counted as quiet); taps that stopped seeing traffic after switch changes; coverage gaps nobody mapped', note: 'The L3-22 pipeline SLO discipline applied to sensors: expected rates, drift alarms, and the coverage map that knows where the blind segments are' },
      { context: 'Alert quality over time', normal: 'Per-rule precision tracked; tuning cadence scheduled; the noise budget enforced with auto-tuning triggers', suspicious: 'Year-one alerting left unattended into year three (the graveyard pattern); precision decay accepted as "the tool being noisy" — which is a tuning debt, not a property', note: 'NDR noise is a maintenance artifact, not fate: the alert-quality ledger treats every chronic false positive as unpaid debt' },
      { context: 'NDR alert triage health', normal: 'Alerts first-touched within SOC SLAs; precision tracked per detection family', suspicious: 'NDR alerts aging past SLA (the ignored-appliance failure); precision assumptions never re-validated', note: 'The NDR is a SOC queue like any other: SLAs and precision apply, or it becomes wallpaper' },
    ],
    evidence: [
      {
        label: 'The NDR operating review, run quarterly', source: 'NDR program records (synthetic training data)',
        kind: 'other',
        content: `QUARTERLY NDR OPERATING REVIEW [SYNTHETIC DATA]

SECTION 1 — SENSOR HEALTH (the fleet truth):
  14 sensors; ingestion within ±10% of expected on 12;
  sensor-07 (core-B): -38% below expected since the switch
  firmware update of Mar 04 -> FINDING: SPAN session
  dropped in the update; fixed; the 22-day blind window
  on core-B flows documented (retro-hunt queued post-
  restore per the L3-22 obligation)
  sensor-11 (DMZ tap): packet drops 0.4% at peak —
  within tolerance; watch item

SECTION 2 — COVERAGE MAP (where we see, where we do not):
  uncovered: the OT boundary segment (deliberate: no
  sensors there by design — documented exclusion), the
  management VLAN (FINDING: accidental, fix filed), and
  the v6 story (net-17: export enabled this quarter)

SECTION 3 — ALERT QUALITY LEDGER (the debt list):
  total alerts this quarter: 2,140; precision 71%
  top noise sources:
   1. "rare destination" rule: 480 alerts, 61% benign
      (niche software destinations) -> tuning: the
      census-grown known-list (net-22) deployed; expected
      precision next quarter: >85%
   2. DNS anomaly family: 210 alerts, 74% benign
      (the verification-service TXT lookups — the net-05
      context note, now a rule exclusion)
  chronic-debt rule (2 quarters unimproved): 1 — flagged
    for rework or retirement per the L3-06 deprecation
    discipline

SECTION 4 — THE PROGRAM VERDICT:
  coverage: 2 fixes filed (mgmt VLAN, v6 export)
  health: 1 blind window documented + retro-hunt queued
  quality: 2 tunings shipped, 1 rework; precision trend
  71% -> target 80%+ next quarter
  The NDR is an operated capability, not an appliance.`,
        fields: [
          { name: 'the sensor-07 story', meaning: 'the classic silent failure: firmware update drops SPAN, flows fall 38%, "quiet" until the review catches it' },
          { name: 'the chronic-debt flag', meaning: 'the two-quarter rule: alerting families that resist tuning enter rework-or-retirement — the anti-graveyard mechanism' },
        ],
        proves: 'NDR as an operated program: health truth, coverage truth, quality debt, quarterly verdicts',
        doesNotProve: 'That the review prevents all degradation — it bounds detection latency for degradation; the 22-day blind window happened, but was caught, documented and remediated',
        correlateWith: ['the switch-change process (SPAN awareness)', 'the known-list growth pipeline', 'the retro-hunt queue'],
      },
    ],
    interview: [
      'What does a quarterly NDR operating review contain — the four sections and the verdict format?',
      'How do sensors fail silently, and what detects it?',
      'What is the chronic-debt rule and what failure pattern does it prevent?',
    ],
    refs: [
      { label: 'Google SRE — monitoring and alerting on SLIs (the operating doctrine)', note: 'the program framework' },
      { label: 'Vendor NDR deployment guides (Corelight-class documentation)', note: 'the operational specifics from the tooling side' },
    ],
    summary: {
      keyPoints: [
        'Sensors fail silently (SPAN drops, firmware drift): expected-rate alarms and coverage maps catch it.',
        'Alert quality is a debt ledger: per-family precision, tuning cadence, rework-or-retire for chronic debt.',
        'Blind windows carry obligations: documented, then retro-hunted when visibility restores.',
      ],
      next: 'Next: network incident reconstruction — the capstone that assembles the wire story with everything this course taught.',
    },
  },

  'net-20': {
    intro: 'The capstone: reconstruct a network incident end-to-end — entry, movement, staging, exfiltration — from wire evidence correlated with identity and endpoint truth. Everything in this course feeds this lesson: the multi-source discipline, the vantage awareness, the timeline craft, and the honest boundaries where the wire cannot see.',
    prereqs: ['net-12', 'net-23', 'l3-11'],
    baseline: [
      { context: 'Reconstruction completeness', normal: 'The network story assembled per-phase (entry, movement, staging, exfil) with per-event sources; boundaries stated where visibility ends', suspicious: 'Narrative leaps ("then they moved to the server") without wire/log joins; single-source timelines presented as complete; gaps smoothed over', note: 'The reconstruction standard: every phase transition carries its evidence pair (what changed + how we know), and the wire\'s blind spots are stated as blind spots' },
      { context: 'Cross-layer joins', normal: 'Wire events joined to identity (auth) and endpoint (process) at each phase; the joins\' timing tolerances documented', suspicious: 'Joins by timestamp alone without tolerance analysis (the clock lesson forgotten at the finish line); identity assumed from addresses', note: 'The final application of every discipline this course taught: tolerances, vantages, compounds, honest boundaries' },
      { context: 'Reconstruction join quality', normal: 'Wire-to-identity and wire-to-endpoint joins resolving within stated tolerances', suspicious: 'Joins producing contradictions — investigate vantage and clock discipline before believing either side', note: 'Contradictory joins mean measurement error until proven otherwise: fix the reference frames first' },
    ],
    evidence: [
      {
        label: 'The capstone reconstruction, assembled', source: 'Major case network annex (synthetic training data)',
        kind: 'other',
        content: `NETWORK RECONSTRUCTION — INC-2299 (the wire annex)
[SYNTHETIC DATA — assembled from all course case files]

PHASE 0 — DELIVERY (the wire sees the lure):
  09:02  mail-gw inbound SMTP conversation (net-13): the
  phishing delivery; source IP + EHLO captured. [gateway
  logs + capture]

PHASE 1 — ENTRY (credential + code):
  09:11  proxy: credential-page visit (the click) [proxy]
  09:12  IdP: AiTM session established [sign-in log — the
    identity join, not wire]
  09:14  wire: workstation -> 203.0.113.99:443 TLS begins
    (the stager's channel; JA4 = the Python stack) [sensor
    + Zeek]
  09:14:33  endpoint join: Temp\\update.exe spawned the
    connection [Sysmon 3 — the process attribution]

PHASE 2 — MOVEMENT (the hop chain, wire-led):
  22:03-22:20  the four-hop chain (net-12): PsExec/ADMIN$,
    SMB to DC, WinRM outward, relay setup — every hop
    carrying its wire signature + identity join (svc_backup)
    + the endpoint corroboration where agents existed

PHASE 3 — STAGING + EXFIL (the curves):
  22:05-22:58  constant-rate 412 MB to staging (net-11's
    curve analysis; SRUM + flows within 5%)
  23:04-23:52  archive-then-upload 384 MB (endpoint join:
    .7z at 23:01)

PHASE 4 — IMPACT (the end of the wire story):
  22:41  encryption begins — wire-visible as SMB write
    storms across shares; the last network events before
    containment cut the segments

BOUNDARIES (stated, per the discipline):
 - TLS payloads: content never wire-visible; classes from
   endpoint joins only
 - the DC's outbound auth (hop 3): the wire shows the
   connection; the ticket-reuse mechanism is INFERRED
   (L3-14's open question, carried)
 - pre-09:02 attacker infrastructure activity: outside
   our vantage entirely (the CTI handoff's domain)

THE ANNEX FORMAT: every line carries [source]; every
  phase closes with its joins and tolerances; the
  reconstruction ends where the evidence does.`,
        fields: [
          { name: 'the phase structure', meaning: 'entry→movement→staging→exfil→impact: the network narrative organized by attack phase, each line sourced' },
          { name: 'the boundaries block', meaning: 'content-blind TLS, the inferred mechanism, the pre-visibility window: the honest edges of the wire\'s story, stated at the end' },
        ],
        proves: 'The complete capstone: wire-led reconstruction with identity/endpoint joins, per-phase sourcing, and stated boundaries',
        doesNotProve: 'The full intrusion truth — the annex is the NETWORK story; the case record carries the identity, endpoint and forensic annexes alongside',
        correlateWith: ['the identity/endpoint/forensic annexes', 'the CTI handoff (pre-visibility)', 'the campaign cluster'],
      },
    ],
    interview: [
      'Structure the network annex of a major case: the phases, the per-line sourcing, the boundaries block.',
      'Where does the wire\'s story end in a modern intrusion — name three boundaries and their compensating evidence.',
      'Structure the network annex of a major case: the phases, per-line sourcing, and the boundaries block.',
    ],
    refs: [
      { label: 'Everything in this course — the reconstruction is the assembly of its disciplines', note: 'the capstone references its own course files' },
      { label: 'NIST SP 800-61 / 800-86 (the case-record frameworks the annex serves)', note: 'the documentation standards the format implements' },
    ],
    summary: {
      keyPoints: [
        'Reconstruction is per-phase, per-source, with joins and tolerances at every transition.',
        'The wire leads movement and volume stories; identity and endpoint joins carry attribution and content classes.',
        'Boundaries stated at the end: TLS content, inferred mechanisms, pre-visibility — the honest edges.',
        'The network annex is one part of the case record — assembled with, not instead of, the other evidence annexes.',
      ],
      next: 'You have completed NET-401. CLOUD-401, DET-401 and CTI-401 complete the specialist set.',
    },
  },
}
