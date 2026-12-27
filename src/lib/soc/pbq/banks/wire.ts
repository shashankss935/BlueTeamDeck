// ============================================================
// v213 (A1) — PBQ bank · WIRE / Network Security (NET-401)
//
// 12 performance-based questions at the NET-401 tier: packet and
// flow analysis, protocol behavior, DNS + C2, beaconing,
// IDS/IPS rule craft, encrypted-traffic analysis, incident
// reconstruction on the wire. SERVER-ONLY. All evidence is
// synthetic training data.
// ============================================================
import type { PbqBank } from '../types'

export const WIRE_PBQ: PbqBank = [
  // 1 — triage-matrix (wire-alert queue)
  {
    id: 'wire-pbq-01',
    type: 'triage-matrix',
    topic: 'Detection & Visibility',
    points: 15,
    stem: 'Classify each NSM alert: attack-signal (tp), known-benign noise (fp), or benign-true-positive (benign) — and whether it needs escalation.',
    exhibit: {
      scenario: 'Monday-morning NSM queue. Alerts from the overnight monitoring:',
      artifacts: [
        {
          label: 'NSM queue (synthetic training data)',
          kind: 'other',
          content: [
            'N-1  500+ DNS lookups to *.tunnel-svc456.info with 40+ char subdomains — one host, steady rhythm.',
            'N-2  SMBv1 session setup burst from a legacy scanner segment (matches approved scan window).',
            'N-3  External IP scanned 2,500 ports on the DMZ range; firewall denied all; no follow-on success.',
            'N-4  Server-web-01 beaconing every 62s to a fresh-registered domain on 443/TCP.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'N-1 DNS tunneling pattern' },
      { id: 'r2', label: 'N-2 SMBv1 burst from the scanner segment' },
      { id: 'r3', label: 'N-3 denied external port scan' },
      { id: 'r4', label: 'N-4 web server beaconing to fresh domain' },
    ],
    explain: 'N-1 is DNS tunneling/C2 (tp, escalate — exfil channel). N-4 is a compromised web server beaconing (tp, escalate). N-2 is benign (Benign True Positive — real SMBv1 traffic from the approved scanner segment during the scheduled window, not broken rule logic). N-3 is routine denied internet background noise (fp — no escalate).',
    rubric: {
      triage: {
        r1: { cls: 'tp', escalate: true },
        r2: { cls: 'benign', escalate: false },
        r3: { cls: 'fp', escalate: false },
        r4: { cls: 'tp', escalate: true },
      },
    },
  },

  // 2 — order-steps (the wire-investigation method)
  {
    id: 'wire-pbq-02',
    type: 'order-steps',
    topic: 'Incident Reconstruction',
    points: 15,
    stem: 'Order the wire-side investigation: from alert to reconstructed incident.',
    steps: [
      { id: 's1', text: 'Anchor the host: full flow history for the alerting conversation' },
      { id: 's2', text: 'Pivot on endpoints: what else did the two IPs talk about, on which ports' },
      { id: 's3', text: 'Extract rhythm: inter-arrival times, sizes, and jitter across the window' },
      { id: 's4', text: 'Corroborate: DNS, proxy, and endpoint logs for the same actors' },
      { id: 's5', text: 'Reconstruct: timeline of the channel — first contact, beaconing, bulk transfer' },
      { id: 's6', text: 'Write the network incident summary with IOCs + detection recommendations' },
    ],
    explain: 'Wire method: anchor conversation → pivot endpoints → extract rhythm → corroborate with other telemetry → reconstruct timeline → document with IOCs. Jumping to "block it" before reconstruction loses the campaign map.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract (from a pcap excerpt)
  {
    id: 'wire-pbq-03',
    type: 'ioc-extract',
    topic: 'Packet Analysis',
    points: 15,
    stem: 'Extract the C2-relevant facts from the pcap summary line.',
    exhibit: {
      scenario: 'The capture from server-web-01\'s egress, filtered to the suspicious conversation.',
      artifacts: [
        {
          label: 'pcap — follow-stream summary (synthetic training data)',
          kind: 'pcap',
          content: [
            'TCP 10.20.9.31:49152 -> 198.51.100.77:8443',
            'TLS handshake: SNI = cmd-srv456.info, ALPN h2, self-signed CN=*.cmd-srv456.info',
            'First packet 03:41:07Z, every 62s ±3s, 1400-1600 B up / 900-1100 B down',
            'JA3 hash: 6734f37431670b3ab429a45b8dd4135c',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'c2_ip', label: 'C2 IP' },
      { key: 'c2_port', label: 'C2 port' },
      { key: 'sni', label: 'SNI hostname' },
      { key: 'interval', label: 'Beacon interval (seconds)' },
    ],
    explain: 'C2 = 198.51.100.77:8443 with SNI cmd-srv456.info (self-signed), 62-second ±3s machine rhythm with small payloads — classic tasking beacon. The JA3 pins the client fingerprint for retro-hunting.',
    rubric: {
      fields: {
        c2_ip: ['198.51.100.77'],
        c2_port: ['8443'],
        sni: ['cmd-srv456.info'],
        interval: ['62', '62s', '62 sec', '62 seconds'],
      },
    },
  },

  // 4 — email-headers (not email — reuse as "protocol header read": HTTP/QUIC fields)
  {
    id: 'wire-pbq-04',
    type: 'email-headers',
    topic: 'Protocol Behavior',
    points: 15,
    stem: 'Read the HTTP request headers and answer the four fields.',
    exhibit: {
      scenario: 'A captured HTTP request from the DMZ host to an odd destination.',
      artifacts: [
        {
          label: 'HTTP request headers (synthetic training data)',
          kind: 'proxy',
          content: [
            'POST /gate.php HTTP/1.1',
            'Host: update-service456.info',
            'User-Agent: Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)',
            'Content-Type: application/octet-stream',
            'Content-Length: 2621',
            'X-Forwarded-For: missing',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'method', label: 'HTTP method' },
      { key: 'path', label: 'The requested path' },
      { key: 'ua', label: 'The red-flag user agent (browser family + version, e.g. "msie 6.0")' },
      { key: 'content', label: 'Body content type' },
    ],
    explain: 'POST /gate.php with a 2001-era IE6 user agent and octet-stream body to a random "update service" domain is the textbook malware-gate pattern: old UA strings avoid gate-side parsing and octet-stream carries encoded tasking/exfil.',
    rubric: {
      fields: {
        method: ['post'],
        path: ['/gate.php', 'gate.php'],
        ua: ['msie 6.0', 'ie 6.0', 'msie', 'internet explorer 6'],
        content: ['application/octet-stream', 'octet-stream', 'octet stream'],
      },
    },
  },

  // 5 — siem-query (flow analytics)
  {
    id: 'wire-pbq-05',
    type: 'siem-query',
    topic: 'Flow Analytics',
    points: 15,
    stem: 'Complete the flow query for long-duration, high-volume HTTPS egress candidates from internal 10.20.x hosts.',
    exhibit: {
      scenario: 'Finding exfil-shaped flows: sustained, large, single-destination HTTPS transfers.',
      artifacts: [
        {
          label: 'Flow query skeleton',
          kind: 'query',
          content: [
            'flow',
            '| where src_ip startswith "{{r1}}.20."',
            '| where bytes > {{r2}}',
            '| where duration > {{r3}}',
            '| where dest_port == {{r4}}',
            '| sort by bytes desc',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: '203' }, { id: 'b', label: '10' }, { id: 'c', label: '127' }] },
      { key: 'r2', options: [{ id: 'a', label: '50000' }, { id: 'b', label: '500000' }, { id: 'c', label: '500000000' }] },
      { key: 'r3', options: [{ id: 'a', label: '300' }, { id: 'b', label: '30' }, { id: 'c', label: '5' }] },
      { key: 'r4', options: [{ id: 'a', label: '22' }, { id: 'b', label: '443' }, { id: 'c', label: '53' }] },
    ],
    explain: 'Internal 10.20.x sources (RFC 1918), >500 MB (500,000,000 bytes), >5 minutes sustained (300 seconds), to port 443 (HTTPS) — the exfil shape. Small (50–500 KB) or short (5–30s) flows are routine traffic noise.',
    rubric: {
      picks: { r1: 'b', r2: 'c', r3: 'a', r4: 'b' },
    },
  },

  // 6 — packet-read (IPv6 / dual-stack)
  {
    id: 'wire-pbq-06',
    type: 'packet-read',
    topic: 'Packet Analysis',
    points: 15,
    stem: 'Read the dual-stack evidence and answer the four fields.',
    exhibit: {
      scenario: 'An IPv6 flow seen crossing the DMZ — many shops forget IPv6 visibility.',
      artifacts: [
        {
          label: 'IPv6 flow line (synthetic training data)',
          kind: 'netflow',
          content: [
            'flow: 2001:db8:10:20::31 [49152] -> 2001:db8:dead:beef::77 [443] proto=TCP bytes=45210 dur=61s',
            'note: destination prefix not in the corporate IPv6 allocation table',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'src_v6', label: 'Source IPv6 address' },
      { key: 'dst_v6', label: 'Destination IPv6 address' },
      { key: 'dst_port', label: 'Destination port' },
      { key: 'flag', label: 'The visibility red flag (one keyword: allocation / prefix)' },
    ],
    explain: '2001:db8:10:20::31 → 2001:db8:dead:beef::77:443 — the destination sits OUTSIDE the corporate IPv6 allocation, which is exactly the dual-stack blind spot: egress that never matches the IPv4 ruleset.',
    rubric: {
      fields: {
        src_v6: ['2001:db8:10:20::31'],
        dst_v6: ['2001:db8:dead:beef::77'],
        dst_port: ['443'],
        flag: ['allocation', 'prefix'],
      },
    },
  },

  // 7 — timeline-build (C2 campaign reconstruction)
  {
    id: 'wire-pbq-07',
    type: 'timeline-build',
    topic: 'Incident Reconstruction',
    points: 15,
    stem: 'Reconstruct the wire-side chronology of the web-server compromise.',
    steps: [
      { id: 't1', text: 'Web server contacts a known-bad exploit broker domain (research stage)' },
      { id: 't2', text: 'Exploit delivery: 4,700-byte POST with a file-write to the uploads directory' },
      { id: 't3', text: 'First outbound beacon to 198.51.100.77:8443 (62-second period starts)' },
      { id: 't4', text: 'Beacon channel shifts to 8443/QUIC after a firewall block on TCP/8443' },
      { id: 't5', text: 'Bulk transfer: 2 flows x 500 MB sustained over 14 minutes' },
      { id: 't6', text: 'NSM periodicity alert fires on the sustained flow' },
    ],
    explain: 'Research → exploit delivery → C2 beacon → channel adaptation after the block → bulk exfil → detection. The adaptation step is why blocking without scoping fails: the channel moves and the exfil proceeds anyway.',
    rubric: { order: ['t1', 't2', 't3', 't4', 't5', 't6'] },
  },

  // 8 — severity-assign (wire incident board)
  {
    id: 'wire-pbq-08',
    type: 'severity-assign',
    topic: 'Response Decisions',
    points: 15,
    stem: 'Severity + handling for each finding of the wire-incident case.',
    exhibit: {
      scenario: 'Case NET-2201: the compromised web server.',
      artifacts: [
        {
          label: 'Findings (synthetic training data)',
          kind: 'other',
          content: [
            'W-1  Active C2 beacon (62s period, still up as of the case review).',
            'W-2  500 MB x 2 bulk egress confirmed — customer database directory size matches.',
            'W-3  Probe traffic from the same external range to other DMZ hosts (all denied).',
            'W-4  IPv6 egress channel discovered with NO matching firewall rule (never governed).',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'w1', label: 'W-1 live C2 beacon' },
      { id: 'w2', label: 'W-2 confirmed 1 GB exfil' },
      { id: 'w3', label: 'W-3 denied probe traffic' },
      { id: 'w4', label: 'W-4 ungoverned IPv6 channel' },
    ],
    explain: 'W-1 critical (live control channel). W-2 critical (confirmed data loss — breach procedures). W-4 high (a standing ungoverned egress path = fix the governance now). W-3 low (denied noise — monitor).',
    rubric: {
      severity: {
        w1: { sev: 'critical', act: 'escalate' },
        w2: { sev: 'critical', act: 'escalate' },
        w3: { sev: 'low', act: 'monitor' },
        w4: { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 9 — contain-decide (network containment set)
  {
    id: 'wire-pbq-09',
    type: 'contain-decide',
    topic: 'Response Decisions',
    points: 15,
    stem: 'Select EVERY right-sized network containment action for NET-2201.',
    exhibit: {
      scenario: 'Compromised web server, live C2, confirmed exfil, IPv6 side channel.',
      artifacts: [
        {
          label: 'Proposed actions',
          kind: 'other',
          content: [
            'A1  Sinkhole the C2 domain + block 198.51.100.77 at egress (IPv4)',
            'A2  Isolate the web server\'s VLAN from egress (keep evidence capture on-mirror)',
            'A3  Add the missing IPv6 egress deny + alert rule (close the ungoverned channel)',
            'A4  Null-route all DMZ egress for 24 hours including the payment API',
            'A5  Capture full-payload pcap on the mirror before isolation changes the view',
            'A6  Retro-hunt the JA3 hash across all flow records for other hosts',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'The containment set' }],
    choices: [
      { id: 'A1', text: "Sinkhole the C2 domain + block 198.51.100.77 at egress (IPv4)" },
      { id: 'A2', text: "Isolate the web server's VLAN from egress (keep evidence capture on-mirror)" },
      { id: 'A3', text: "Add the missing IPv6 egress deny + alert rule (close the ungoverned channel)" },
      { id: 'A4', text: "Null-route all DMZ egress for 24 hours including the payment API" },
      { id: 'A5', text: "Capture full-payload pcap on the mirror before isolation changes the view" },
      { id: 'A6', text: "Retro-hunt the JA3 hash across all flow records for other hosts" },
    ],
    explain: 'Sinkhole + block the known C2, isolate the VLAN with mirror capture, govern IPv6, capture full payloads FIRST, retro-hunt the fingerprint. Null-routing the payment API halts revenue for a single-server compromise — overreach.',
    rubric: {
      contain: { actions: ['A1', 'A2', 'A3', 'A5', 'A6'] },
    },
  },

  // 10 — rule-match (IDS rule tuning)
  {
    id: 'wire-pbq-10',
    type: 'rule-match',
    topic: 'IDS/IPS Rule Craft',
    points: 15,
    stem: 'Your Suricata rule alerts on SSH from external ranges. Pick the flows that SHOULD fire it.',
    exhibit: {
      scenario: 'Rule: alert tcp $EXTERNAL_NET any -> $HOME_NET 22 (msg: "EXT SSH attempt"; flags:S; sid:2000001; threshold: type both, track by_src, count 5, seconds 60;) — 5+ SYN attempts per minute per source.',
      artifacts: [
        {
          label: 'Candidate flows (synthetic training data)',
          kind: 'firewall',
          content: [
            'F-1  203.0.113.50 -> DMZ-bastion:22 — 9 SYNs in 40s',
            'F-2  10.20.4.9 (internal scanner) -> 10.20.9.31:22 — 12 SYNs in 30s',
            'F-3  198.51.100.7 -> DMZ-bastion:22 — 3 SYNs in 55s',
            'F-4  203.0.113.50 -> DMZ-bastion:3389 — 9 SYNs in 40s',
            'F-5  192.0.2.44 -> DMZ-bastion:22 — 7 SYNs in 50s',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 'f1', text: 'F-1 external, 9 SYNs/40s to port 22' },
      { id: 'f2', text: 'F-2 INTERNAL scanner, 12 SYNs/30s to port 22' },
      { id: 'f3', text: 'F-3 external, 3 SYNs/55s to port 22' },
      { id: 'f4', text: 'F-4 external, 9 SYNs/40s to port 3389' },
      { id: 'f5', text: 'F-5 external, 7 SYNs/50s to port 22' },
    ],
    explain: 'F-1 (9/40s) and F-5 (7/50s) match: external source, TCP SYN (flags:S), port 22, ≥5 in 60s. F-2 is internal ($EXTERNAL_NET doesn\'t match). F-3 misses the threshold (only 3 SYNs from 198.51.100.7). F-4 is port 3389 — not this rule.',
    rubric: { matching: ['f1', 'f5'] },
  },

  // 11 — config-hardening (network visibility)
  {
    id: 'wire-pbq-11',
    type: 'config-hardening',
    topic: 'Detection & Visibility',
    points: 15,
    stem: 'Close the network-visibility gaps. Pick the correct setting for each.',
    picks: [
      {
        key: 's1',
        label: 'IPv6 egress policy',
        options: [
          { id: 'a', label: 'Mirror IPv4 allow-rules only on external web proxies while leaving IPv6 open' },
          { id: 'b', label: 'Apply an explicit IPv6 allow-list, default deny, and alert on policy violations' },
          { id: 'c', label: 'Log IPv6 egress totals monthly without enforcing stateful firewall controls' },
        ],
      },
      {
        key: 's2',
        label: 'DNS egress',
        options: [
          { id: 'a', label: 'Allow hosts to query public DNS resolvers directly if port 53/UDP is used' },
          { id: 'b', label: 'Permit encrypted DoH to third-party resolvers without endpoint DNS telemetry' },
          { id: 'c', label: 'Force queries through corporate resolvers and alert on direct external DNS' },
        ],
      },
      {
        key: 's3',
        label: 'TLS/QUIC metadata',
        options: [
          { id: 'a', label: 'Capture SNI and flow records where visible, and flag ECH or missing SNI' },
          { id: 'b', label: 'Record byte counts for port 443 TCP only and discard TLS handshake metadata' },
          { id: 'c', label: 'Inspect certificate subjects only on internal intranet servers, not DMZ egress' },
        ],
      },
      {
        key: 's4',
        label: 'Flow record retention',
        options: [
          { id: 'a', label: 'Retain 7 days of netflow locally and overwrite older records on rotation' },
          { id: 'b', label: 'Retain at least 90 days of netflow records to support campaign retro-hunting' },
          { id: 'c', label: 'Store only aggregated top-talker summaries for 24 hours per DMZ segment' },
        ],
      },
    ],
    explain: 'IPv6 allow-listing closes the side channel; resolver pinning makes DNS tunnels visible at one chokepoint; SNI/ECH metadata keeps encrypted traffic attributable; 90-day flow retention is what makes retro-hunts possible.',
    rubric: {
      picks: { s1: 'b', s2: 'c', s3: 'a', s4: 'b' },
    },
  },

  // 12 — report-fields (the wire incident report)
  {
    id: 'wire-pbq-12',
    type: 'report-fields',
    topic: 'Incident Reconstruction',
    points: 15,
    stem: 'Write the NET-2201 network incident summary. One line per field.',
    exhibit: {
      scenario: 'Known: web server compromised, C2 198.51.100.77:8443 via cmd-srv456.info, 1 GB exfil, IPv6 side channel, contained.',
      artifacts: [
        {
          label: 'Report template',
          kind: 'other',
          content: [
            'VECTOR    — the entry path on the wire',
            'CHANNEL   — the C2 destination + rhythm',
            'VOLUME    — what left the network',
            'SIDEDOOR  — the ungoverned path used/adapted to',
            'CONTAIN   — what was blocked/isolated',
            'HUNTABLE  — the fingerprint for retro-hunting',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'vector', label: 'VECTOR' },
      { key: 'channel', label: 'CHANNEL' },
      { key: 'volume', label: 'VOLUME' },
      { key: 'sidedoor', label: 'SIDEDOOR' },
      { key: 'contain', label: 'CONTAIN' },
      { key: 'huntable', label: 'HUNTABLE' },
    ],
    explain: 'Vector: exploit POST to the web server. Channel: 62s beacon to 198.51.100.77:8443 (cmd-srv456.info). Volume: ~1 GB in 2×500 MB flows. Side door: IPv6 egress outside the ruleset. Containment: sinkhole + block + VLAN isolation. Hunt: the JA3 fingerprint across flows.',
    rubric: {
      report: {
        vector: [['post', 'exploit', 'upload'], ['web', 'server', 'dmz']],
        channel: [['198.51.100.77', 'cmd-srv456', '8443'], ['62', 'beacon']],
        volume: [['1 gb', '1gb', '2x500', '2×500', '500 mb', '500mb', '1000 mb', '1024 mb', 'gigabyte'], ['exfil', 'transfer', 'left', 'egress']],
        sidedoor: [['ipv6', 'v6']],
        contain: [['sinkhole', 'block', 'isolat', 'deny'], ['c2', 'egress', 'vlan', 'ipv6', '198.51.100.77']],
        huntable: [['ja3', 'fingerprint', '6734f374']],
      },
    },
  },
]
