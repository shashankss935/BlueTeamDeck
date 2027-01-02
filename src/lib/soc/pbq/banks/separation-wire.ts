// ============================================================
// PBQ separation bank — wire / Packet Evidence (ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const WIRE_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: packet-capture investigation workflow
  {
    id: 'wire-pbq-13',
    type: 'order-steps',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'An IDS alert says a workstation may be tunnelling data over DNS. You have a 2 GB capture from the segment tap. Order your packet investigation.',
    exhibit: {
      scenario: 'Capture covers 24h of the user VLAN. The alert names WS-SALES-23 and a 10-minute window at 14:20.',
      artifacts: [
        {
          label: 'IDS alert (synthetic training data)',
          kind: 'other',
          content: 'ET DNS: Excessive TXT queries, WS-SALES-23, 14:20-14:30, ~900 queries. Capture file: vlan-users-24h.pcap (2.1 GB).',
        },
      ],
    },
    steps: [
      { id: 'extract-queried-names', text: 'Extract the queried names and decode the subdomain labels to test the tunnelling hypothesis' },
      { id: 'confirm-capture-quality', text: 'Confirm capture quality first: tap point, dropped packets, clock offset vs the IDS' },
      { id: 'write-up-packet', text: 'Write up with packet numbers, filters used and extracted indicators for blocking/hunting' },
      { id: 'follow-dns-conversation', text: 'Follow the DNS conversation: query types, response codes, TXT answer sizes, cadence' },
      { id: 'filter-alerted-host', text: 'Filter to the alerted host and window (ip.addr + time) before reading anything' },
      { id: 'correlate-proxy-edr', text: 'Correlate with proxy/EDR/host logs to name the process and user behind the queries' },
    ],
    explain: 'Capture quality and clock sanity first, narrow by host/window, characterise the conversation, decode the payload labels, attribute to process/user, then report with reproducible filters. Reading 2 GB raw or decoding before scoping wastes the shift; packet evidence without host attribution cannot drive containment.',
    rubric: { order: ['confirm-capture-quality', 'filter-alerted-host', 'follow-dns-conversation', 'extract-queried-names', 'correlate-proxy-edr', 'write-up-packet'] },
  },

  // 14 — ioc-extract: DNS tunnelling indicators
  {
    id: 'wire-pbq-14',
    type: 'ioc-extract',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Extract the tunnelling indicators from the DNS extract. Ordinary A-record browsing and the internal resolver\'s own traffic are noise.',
    exhibit: {
      scenario: 'WS-SALES-23 (10.24.6.44), 14:20-14:30. Internal resolver is 10.24.1.53.',
      artifacts: [
        {
          label: 'DNS query extract (synthetic training data)',
          kind: 'dns',
          content: [
            '14:20:01 10.24.6.44 -> 10.24.1.53  A    www.bbc.co.uk',
            '14:20:04 10.24.6.44 -> 8.8.8.8     TXT  aGVsbG8td29ybGQtcGFydDE.tunnel-sync.example',
            '14:20:09 10.24.6.44 -> 8.8.8.8     TXT  aGVsbG8td29ybGQtcGFydDI.tunnel-sync.example',
            '14:20:14 10.24.6.44 -> 8.8.8.8     TXT  aGVsbG8td29ybGQtcGFydDM.tunnel-sync.example',
            '14:21:02 10.24.6.44 -> 10.24.1.53  A    intranet.corp.example',
            'Authoritative server for tunnel-sync.example: 198.51.100.160',
            'Client binary on WS-SALES-23 making the TXT queries: syncagent.exe SHA-256: 6c1a504024c044595ff5efee5cc687b51a1eee12e0b5f2906ddca6a4a3fb5505',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'domain', label: 'Tunnelling parent domain' },
      { key: 'qtype', label: 'DNS query type abused (A / TXT / MX)' },
      { key: 'resolver', label: 'External resolver the client bypassed internal DNS to reach' },
      { key: 'auth', label: 'Authoritative server IP for the tunnelling domain' },
      { key: 'hash', label: 'SHA-256 of the client binary' },
    ],
    explain: 'Long base64-looking labels under tunnel-sync.example, TXT queries, sent to 8.8.8.8 to bypass the internal resolver 10.24.1.53, with the attacker authoritative server at 198.51.100.160. The A queries via internal DNS are normal browsing. Blocking must cover the domain, the authoritative IP and direct-to-internet DNS from workstations.',
    rubric: {
      fields: {
        domain: ['tunnel-sync.example'],
        qtype: ['TXT'],
        resolver: ['8.8.8.8'],
        auth: ['198.51.100.160'],
        hash: ['6c1a504024c044595ff5efee5cc687b51a1eee12e0b5f2906ddca6a4a3fb5505'],
      },
    },
  },

  // 15 — email-headers: SMTP transcript + headers
  {
    id: 'wire-pbq-15',
    type: 'email-headers',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'The capture shows an SMTP session delivering a spoofed invoice. Combine the session transcript with the headers and fill the fields.',
    exhibit: {
      scenario: 'Your domain is corp.example. The message claims to be from your own finance team.',
      artifacts: [
        {
          label: 'SMTP session (synthetic training data)',
          kind: 'pcap',
          content: [
            '198.51.100.44 -> mx.corp.example:25  EHLO mail.finance-corp.example',
            'MAIL FROM: <billing@finance-corp.example>',
            'RCPT TO: <ap@corp.example>',
            'DATA ... From: "Corp Finance" <finance@corp.example> ...',
          ].join('\n'),
        },
        {
          label: 'Authentication-Results (synthetic training data)',
          kind: 'email',
          content: 'Authentication-Results: mx.corp.example; spf=fail (198.51.100.44 not authorised for finance-corp.example); dkim=none; dmarc=fail (From corp.example, p=reject)',
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'envelope', label: 'Envelope sender domain (MAIL FROM domain)' },
      { key: 'srcip', label: 'IP that connected to your MX' },
    ],
    explain: 'The envelope domain finance-corp.example is a lookalike, SPF fails even for it, DKIM is absent and DMARC fails against your own From domain with p=reject — this should never have been delivered. The connecting IP 198.51.100.44 and envelope domain are the block/hunt indicators; the displayed From is the lie.',
    rubric: {
      fields: {
        spf: ['fail'],
        dkim: ['none'],
        dmarc: ['fail'],
        envelope: ['finance-corp.example'],
        srcip: ['198.51.100.44'],
      },
    },
  },

  // 16 — siem-query: flow analytics SPL
  {
    id: 'wire-pbq-16',
    type: 'siem-query',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Complete the Splunk flow hunt: internal hosts whose outbound bytes to a single external IP dwarf what came back (upload-heavy), over the last 24 hours.',
    exhibit: {
      scenario: 'index=netflow fields: src_ip, dest_ip, bytes_out, bytes_in. Internal range 10.24.0.0/16.',
      artifacts: [
        {
          label: 'Draft SPL (synthetic training data)',
          kind: 'query',
          content: 'index=netflow earliest=-24h src_ip=10.24.0.0/16 | stats sum(bytes_out) as out, sum(bytes_in) as in by src_ip, dest_ip | eval ratio = out / ___ | where out > 10000000 AND ___ | sort -ratio',
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Denominator for the upload ratio (avoid divide-by-zero)',
        options: [
          { id: 'a', label: 'in'  },
          { id: 'b', label: 'max(in,1)'  },
          { id: 'c', label: 'out'  },
          { id: 'd', label: 'count'  },
        ],
      },
      {
        key: 'p2', label: 'Filter that keeps upload-heavy pairs',
        options: [
          { id: 'a', label: 'ratio < 0.1'  },
          { id: 'b', label: 'in > out'  },
          { id: 'c', label: 'ratio = 1'  },
          { id: 'd', label: 'ratio > 10'  },
        ],
      },
      {
        key: 'p3', label: 'Why group by src_ip AND dest_ip, not src_ip alone?',
        options: [
          { id: 'a', label: 'It makes the query run on the indexers'  },
          { id: 'b', label: 'It removes internal traffic automatically'  },
          { id: 'c', label: 'Splunk requires two fields in stats'  },
          { id: 'd', label: 'A host\'s total upload hides which destination received it; exfiltration is per-destination'  },
        ],
      },
      {
        key: 'p4', label: 'Expected top false positive to allowlist',
        options: [
          { id: 'a', label: 'Incoming email delivery'  },
          { id: 'b', label: 'Cloud backup and software-distribution uploads'  },
          { id: 'c', label: 'Web browsing to news sites'  },
          { id: 'd', label: 'DNS queries to the internal resolver'  },
        ],
      },
    ],
    explain: 'Ratio out/in with a divide-by-zero guard, ratio > 10 with a 10 MB floor keeps genuine upload-heavy pairs. Grouping per destination is the point — totals hide the receiver. Backup/distribution uploads are the standing allowlist, verified by destination ownership, not by volume alone.',
    rubric: { picks: { p1: 'b', p2: 'd', p3: 'd', p4: 'b' } },
  },

  // 17 — packet-read: port-scan flag analysis
  {
    id: 'wire-pbq-17',
    type: 'packet-read',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Read the packet summary against your web server and extract the scan facts. Distinguish the scanner from the one real client.',
    exhibit: {
      scenario: 'WEB-PRD-02 (10.24.4.20), 5-minute window. Flags shown per packet.',
      artifacts: [
        {
          label: 'Packet summary (synthetic training data)',
          kind: 'pcap',
          content: [
            '198.51.100.200:51001 -> 10.24.4.20:22   SYN        (no reply, RST from server)',
            '198.51.100.200:51002 -> 10.24.4.20:23   SYN        (no reply, RST from server)',
            '198.51.100.200:51003 -> 10.24.4.20:80   SYN        SYN-ACK, then RST from 198.51.100.200 (no ACK, no data)',
            '198.51.100.200:51004 -> 10.24.4.20:443  SYN        SYN-ACK, then RST from 198.51.100.200 (no ACK, no data)',
            '198.51.100.200:51005 -> 10.24.4.20:3389 SYN        (no reply, RST from server)',
            '203.0.113.18:62044  -> 10.24.4.20:443  SYN, SYN-ACK, ACK, TLS ClientHello, 14 KB exchanged',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'scanner', label: 'Scanner IP address' },
      { key: 'scantype', label: 'Scan type (SYN scan / connect scan / UDP scan)' },
      { key: 'openports', label: 'Ports the scanner learned are open (comma list, e.g. 80,443)' },
      { key: 'client', label: 'IP of the legitimate client that completed a connection' },
    ],
    explain: '198.51.100.200 sent bare SYNs across ports and RST the SYN-ACKs without completing handshakes — a SYN (half-open) scan. It learned 80 and 443 are open; 22/23/3389 answered RST (closed). 203.0.113.18 completed the handshake and spoke TLS — a real client. A connect scan would have completed handshakes before closing.',
    rubric: {
      fields: {
        scanner: ['198.51.100.200'],
        scantype: ['SYN scan', 'syn', 'half-open scan', 'half-open'],
        openports: ['80,443', '80, 443', '443,80', '443, 80'],
        client: ['203.0.113.18'],
      },
    },
  },

  // 18 — timeline-build: network intrusion reconstruction
  {
    id: 'wire-pbq-18',
    type: 'timeline-build',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Reconstruct the network side of an intrusion from the sensor timestamps. All times UTC, same day unless stated.',
    exhibit: {
      scenario: 'Sensors: perimeter IDS, DNS logs, proxy, NetFlow.',
      artifacts: [
        {
          label: 'Sensor timestamps (synthetic training data)',
          kind: 'netflow',
          content: [
            '01:12  IDS: SYN scan of DMZ from 198.51.100.200 (22 ports)',
            '01:26  IDS: exploit attempt against VPN appliance CVE, response 200',
            '01:31  VPN: session established for svc_backup from 198.51.100.200',
            '02:04  DNS: SRV-FILE-03 queries tunnel-sync.example (first seen)',
            '02:40  NetFlow: SRV-FILE-03 -> 198.51.100.160:53, 48 MB out over 10 min',
            '03:15  Proxy: WS-SALES-23 beacons to 198.51.100.190:4444 every 60s (already running)',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'file-server-starts', text: 'The file server starts resolving the tunnelling domain' },
      { id: 'attacker-scans-dmz', text: 'The attacker scans the DMZ from outside' },
      { id: 'beaconing-sales-workstation', text: 'Beaconing from a sales workstation is noticed on the proxy' },
      { id: 'vpn-session-established', text: 'A VPN session is established with the backup service account' },
      { id: '48-mb-leaves', text: '48 MB leaves the file server over DNS to the tunnelling server' },
      { id: 'vpn-appliance-exploited', text: 'The VPN appliance is exploited' },
    ],
    explain: 'Scan 01:12 -> VPN exploit 01:26 -> session as svc_backup 01:31 -> tunnelling DNS 02:04 -> 48 MB DNS exfiltration 02:40 -> workstation beaconing noticed 03:15. Note the beacon was "already running" when noticed — discovery time is not start time, and the workstation may predate the VPN path entirely.',
    rubric: { order: ['attacker-scans-dmz', 'vpn-appliance-exploited', 'vpn-session-established', 'file-server-starts', '48-mb-leaves', 'beaconing-sales-workstation'] },
  },

  // 19 — severity-assign: network incidents
  {
    id: 'wire-pbq-19',
    type: 'severity-assign',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Assign severity and handling for these network findings. Exposure plus evidence of use beats theoretical risk.',
    rows: [
      { id: 'vpn-appliance-exploited', label: 'VPN appliance exploited and session established with a service account', detail: 'Session still active; account has broad internal access.' },
      { id: 'dns-tunnelling-exfiltration', label: 'DNS tunnelling exfiltration in progress from the file server', detail: '48 MB already out; queries continuing.' },
      { id: 'syn-scan-dmz', label: 'SYN scan of the DMZ from one external IP, all probes logged', detail: 'No service exploited; scan ended after 5 minutes.' },
      { id: 'workstation-beaconing-new', label: 'Workstation beaconing to a new domain, host already isolated', detail: 'No other hosts beaconing; memory image captured.' },
      { id: 'tls-certificate-customer', label: 'TLS certificate for the customer portal expires in 20 days', detail: 'Renewal ticket exists; auto-renewal failed once.' },
    ],
    explain: 'Active DNS exfiltration and a live exploited-VPN session are critical/escalate — harm is happening now. A logged, finished scan with no exploitation is low/close. The isolated beacon is medium/monitor through scoping. A cert expiring in 20 days with a ticket is low/monitor — an availability risk to track, not an incident to escalate.',
    rubric: {
      severity: {
        'dns-tunnelling-exfiltration': { sev: 'critical', act: 'escalate' },
        'syn-scan-dmz': { sev: 'low', act: 'close' },
        'workstation-beaconing-new': { sev: 'medium', act: 'monitor' },
        'tls-certificate-customer': { sev: 'low', act: 'monitor' },
        'vpn-appliance-exploited': { sev: 'critical', act: 'escalate' },
      },
    },
  },

  // 20 — contain-decide: C2 beaconing host, network containment
  {
    id: 'wire-pbq-20',
    type: 'contain-decide',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'WS-SALES-23 beacons to 198.51.100.190:4444 every 60 seconds and tunnels DNS via 8.8.8.8. Choose the network containment set for the next 30 minutes.',
    exhibit: {
      scenario: 'The host is powered and logged in. EDR isolation is available. Other sales hosts show no beaconing so far.',
      artifacts: [
        {
          label: 'Traffic summary (synthetic training data)',
          kind: 'netflow',
          content: 'WS-SALES-23 -> 198.51.100.190:4444 TCP ~300B/60s; WS-SALES-23 -> 8.8.8.8:53 TXT queries for tunnel-sync.example. Internal DNS resolver bypassed.',
        },
      ],
    },
    rows: [{ id: 'actions', label: 'Next-30-minutes network containment set' }],
    choices: [
      { id: 'shut-down-sales', text: 'Shut down the sales VLAN switch ports until the investigation ends' },
      { id: 'hunt-netflow-dns', text: 'Hunt NetFlow/DNS logs for other hosts contacting the IP, domain or 8.8.8.8 TXT pattern' },
      { id: 'power-off-ws', text: 'Power off WS-SALES-23 immediately to stop the beacon' },
      { id: 'block-8-8', text: 'Block 8.8.8.8 for the whole company including servers that use it as a forwarder' },
      { id: 'edr-isolate-ws', text: 'EDR-isolate WS-SALES-23 (keep power on for memory capture)' },
      { id: 'block-198-51', text: 'Block 198.51.100.190 and tunnel-sync.example at firewall, proxy and DNS controls' },
      { id: 'block-outbound-dns', text: 'Block outbound DNS (53/853) from user VLANs to everything except the internal resolver' },
    ],
    explain: 'Isolate the host without losing memory, block the C2 IP/domain at every control, close the DNS-bypass path for user VLANs, and hunt for siblings. Powering off destroys volatile evidence; killing the VLAN or company-wide 8.8.8.8 (including legitimate forwarders) is disproportionate before scoping.',
    rubric: { contain: { actions: ['edr-isolate-ws', 'block-198-51', 'block-outbound-dns', 'hunt-netflow-dns'] } },
  },

  // 21 — rule-match: Suricata content/depth/offset semantics
  {
    id: 'wire-pbq-21',
    type: 'rule-match',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Suricata rule: alert http any any -> any any (content:"POST"; http_method; content:"/beacon"; http_uri; content:"KXSync"; http_header; sid:1001;). All three contents must match in their buffers. Which requests fire it?',
    events: [
      { id: 'post-beacon-http', text: 'POST /beacon HTTP/1.1, User-Agent: Mozilla/5.0, body contains "KXSync"' },
      { id: 'post-api-beacon', text: 'POST /api/beacon HTTP/1.1, X-Client: KXSync/2.1' },
      { id: 'post-beacon-http-2', text: 'POST /BEACON HTTP/1.1, User-Agent: KXSync/2.1' },
      { id: 'post-beacon-id', text: 'POST /beacon?id=DEV19 HTTP/1.1, User-Agent: KXSync/2.1' },
      { id: 'get-beacon-id', text: 'GET /beacon?id=DEV19 HTTP/1.1, User-Agent: KXSync/2.1' },
      { id: 'post-telemetry-http', text: 'POST /telemetry HTTP/1.1, User-Agent: KXSync/2.1, body contains "/beacon"' },
    ],
    explain: 'post-beacon-id and post-api-beacon fire: POST method, "/beacon" inside the URI buffer (w5\'s /api/beacon contains it), and KXSync in a header. get-beacon-id is GET, post-telemetry-http has /beacon only in the body (wrong buffer), post-beacon-http has KXSync only in the body, and post-beacon-http-2 is uppercase /BEACON — content matching is case-sensitive without nocase. Buffers and case are where IDS rules quietly fail.',
    rubric: { matching: ['post-beacon-id', 'post-api-beacon'] },
  },

  // 22 — config-hardening: network controls
  {
    id: 'wire-pbq-22',
    type: 'config-hardening',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Each decision names a network hole the last incident walked through. Choose the control change that closes that hole — not a neighbouring one.',
    picks: [
      {
        key: 'h1', label: 'Hole: workstations query 8.8.8.8 directly, bypassing DNS filtering',
        options: [
          { id: 'a', label: 'Ask users to use the internal resolver in the acceptable-use policy'  },
          { id: 'b', label: 'Block the tunnel-sync.example domain only'  },
          { id: 'c', label: 'Egress-filter UDP/TCP 53 and 853 from user VLANs except to the internal resolver'  },
        ],
      },
      {
        key: 'h2', label: 'Hole: servers accept SMB from every workstation (lateral movement path)',
        options: [
          { id: 'a', label: 'Enable SMB encryption but keep reachability unchanged'  },
          { id: 'b', label: 'Segment: workstations may reach only named app ports; SMB to servers only from jump hosts'  },
          { id: 'c', label: 'Rename the file shares to less obvious names'  },
        ],
      },
      {
        key: 'h3', label: 'Hole: IDS sees only perimeter traffic; east-west movement is invisible',
        options: [
          { id: 'a', label: 'Add internal tap/SPAN or host-based network telemetry for server VLANs'  },
          { id: 'b', label: 'Buy a faster perimeter IDS'  },
          { id: 'c', label: 'Increase perimeter rule sensitivity'  },
        ],
      },
      {
        key: 'h4', label: 'Hole: TLS to newly registered domains is allowed without inspection or alerting',
        options: [
          { id: 'a', label: 'Block all TLS to domains with hyphens in the name'  },
          { id: 'b', label: 'Require users to report suspicious HTTPS sites'  },
          { id: 'c', label: 'Alert/block on domain age + low prevalence at proxy/DNS layer, with an allowlist process'  },
        ],
      },
    ],
    explain: 'Egress DNS filtering closes the bypass class, not one domain; segmentation removes the workstation-to-server SMB path; internal visibility fixes east-west blindness (a faster perimeter box sees the same traffic); domain-age/prevalence controls target the new-domain C2 pattern with a managed allowlist.',
    rubric: { picks: { h1: 'c', h2: 'b', h3: 'a', h4: 'c' } },
  },

  // 23 — report-fields: DNS exfiltration report
  {
    id: 'wire-pbq-23',
    type: 'report-fields',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'The IR lead needs the network side of this incident in three fields. Write them from the evidence below, in your own words.',
    exhibit: {
      scenario: 'Containment done 1 hour ago. Scoping continues.',
      artifacts: [
        {
          label: 'Findings (synthetic training data)',
          kind: 'other',
          content: 'SRV-FILE-03 exfiltrated ~48 MB over DNS TXT tunnelling to tunnel-sync.example (authoritative 198.51.100.160), bypassing internal DNS via 8.8.8.8. Entry was the exploited VPN appliance using svc_backup. Host isolated, domain/IP blocked, egress DNS filtering deployed to user VLANs. Unknown: what the 48 MB contained (labels are encoded; decoding in progress), whether other hosts tunnelled before log retention (30 days).',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'What happened (entry and exfiltration path)' },
      { key: 'impact', label: 'Impact and what remains unknown' },
      { key: 'next', label: 'Next actions and owner' },
    ],
    explain: 'The report chains VPN exploitation -> svc_backup session -> DNS TXT tunnelling exfiltration with the bypass detail, quantifies 48 MB while honestly stating content is still being decoded, and assigns decoding, retention-limited hunt-back and VPN remediation.',
    rubric: {
      report: {
        summary: [['vpn', 'svc_backup'], ['dns', 'tunnel', 'txt'], ['tunnel-sync.example', '48 mb', 'exfiltrat']],
        impact: [['48', 'contained', 'isolated', 'blocked'], ['unknown', 'decoding', 'retention', 'unconfirmed']],
        next: [['decode', 'decoding', 'hunt'], ['vpn', 'patch', 'egress', 'owner']],
      },
    },
  },

  // 24 — triage-matrix: IDS alert triage
  {
    id: 'wire-pbq-24',
    type: 'triage-matrix',
    topic: 'Packet Evidence Craft',
    points: 15,
    stem: 'Classify each IDS alert and mark escalation, using the packet/context evidence attached to each.',
    exhibit: {
      scenario: 'Overnight IDS queue with analyst enrichment.',
      artifacts: [
        {
          label: 'Alerts + enrichment (synthetic training data)',
          kind: 'other',
          content: [
            'N-1 "ET MALWARE Beacon" WS-SALES-23 -> 198.51.100.190:4444, 60s interval, 300B. No other host. Domain 3 days old.',
            'N-2 "ET SCAN Nmap" from 10.24.1.9 (vuln scanner) to server VLAN inside weekly window.',
            'N-3 "ET EXPLOIT SMB" against SRV-FILE-03 from WS-ENG-41; packet shows a normal SMB2 negotiate, signature matched on a string in a filename.',
            'N-4 "ET DNS Tunnel" SRV-FILE-03 TXT queries to tunnel-sync.example via 8.8.8.8, 900 queries/10min.',
            'N-5 "ET POLICY Tor" WS-DEV-19 to a Tor relay; developer testing a privacy feature, manager-approved ticket, no data transfer seen.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'n-5-approved', label: 'N-5 approved Tor testing by a developer, no transfer' },
      { id: 'n-1-beacon', label: 'N-1 beacon-shaped traffic to a 3-day-old domain' },
      { id: 'n-2-scanner', label: 'N-2 scanner Nmap signature inside its weekly window' },
      { id: 'n-3-smb', label: 'N-3 SMB exploit signature matched a filename string' },
      { id: 'n-4-dns', label: 'N-4 DNS TXT tunnelling pattern from the file server' },
    ],
    explain: 'N-1 and N-4 are true positives to escalate (beacon cadence + new domain; tunnelling volume + resolver bypass). N-2 is benign expected scanning. N-3 is a false positive — the signature matched content, not an exploit. N-5 is benign approved activity; record the approval so it does not re-alert as an incident.',
    rubric: {
      triage: {
        'n-1-beacon': { cls: 'tp', escalate: true },
        'n-2-scanner': { cls: 'benign', escalate: false },
        'n-3-smb': { cls: 'fp', escalate: false },
        'n-4-dns': { cls: 'tp', escalate: true },
        'n-5-approved': { cls: 'benign', escalate: false },
      },
    },
  },
]
