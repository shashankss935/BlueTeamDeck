// Batch B content-depth lessons for NET-401 — original synthetic training content.
import type { TrackLesson } from '../academy-types'

export const DEPTH_NET401_LESSONS: TrackLesson[] = [
 {
  "id": "dnet-01",
  "title": "PCAP Depth: tshark Reconstruction and Flow Timelines",
  "mins": 24,
  "sections": [
   {
    "h": "Filter craft",
    "md": "Display filters slice by conversation (ip.addr, tcp.stream), protocol fields (dns.qry.name, tls.handshake.extensions_server_name, http.request.uri), and behaviour (tcp.flags.reset, tcp.analysis.retransmission). Follow a stream to read application dialogue; export objects where lawful and needed. Filter precision beats scrolling: each filter states a hypothesis."
   },
   {
    "h": "TCP behaviour evidence",
    "md": "SYN scans show many SYNs, few completions; successful connections complete handshake and data transfer. Resets from middleboxes, retransmission storms from loss or filtering, zero-window stalls, and asymmetric routing gaps each tell stories. Sequence analysis separates capture loss at the sensor from network loss on the wire \u2014 check capture drop counters before blaming the network."
   },
   {
    "h": "Session reconstruction",
    "md": "DNS query/response pairing, TLS ClientHello SNI (in TLS 1.3 the server certificate is encrypted and not visible in a passive capture), HTTP request/response with headers, and connection duration/byte counts rebuild who talked to whom, when, and how much. Zeek conn/dns/ssl logs summarise the same at scale; PCAP proves the summary when it matters."
   },
   {
    "h": "Beacon quantification",
    "md": "Extract connection timestamps and sizes per destination; compute interval regularity, jitter, and byte-size variance. Human traffic clusters and varies; implants tick. Regular 60-second small POSTs with low size variance across hours is a beacon until the owning process proves otherwise \u2014 correlate host process evidence before verdict."
   },
   {
    "h": "Capture honesty",
    "md": "Vantage point decides visibility: SPAN port, TAP, host capture each miss different traffic; snaplen truncates payloads; encryption hides content leaving metadata. State capture point, duration, drops and clock source in every PCAP finding."
   }
  ],
  "tips": [
   "Follow streams, not packets",
   "Check drop counters",
   "Quantify jitter",
   "State capture point"
  ],
  "objectives": [
   "Use display filters to isolate conversations and protocols",
   "Read TCP flags, retransmissions and window behaviour as evidence",
   "Reconstruct HTTP/DNS/TLS session timelines from capture",
   "Quantify beaconing from packet timing and sizes",
   "State capture limits: snaplen, drops, encryption, vantage point"
  ],
  "worked": {
   "scenario": "A suspect workstation capture is provided after EDR beacon alert.",
   "steps": [
    {
     "action": "Conversation triage",
     "detail": "One external TLS stream ticks every 60 seconds for six hours."
    },
    {
     "action": "Boundary check",
     "detail": "SMB to DC reset by segmentation; no lateral success on wire."
    },
    {
     "action": "Host correlation",
     "detail": "Process evidence attributes stream to injected explorer."
    }
   ],
   "verdict": "Beacon confirmed on wire and host; segmentation credited; C2 blocked and retro-hunted."
  },
  "mistakes": [
   "Calling regularity proof without process correlation",
   "Ignoring capture drops and vantage point",
   "Scrolling packets instead of filtering by hypothesis"
  ],
  "practice": {
   "guided": "Filter the pack capture summary into beacon evidence and boundary evidence.",
   "challenge": "Compute jitter and size variance and defend the beacon call."
  },
  "takeaway": "PCAP proves timing, size and success \u2014 correlate process for verdict. That habit is what separates a defensible verdict from a guess.",
  "intro": "Packet captures settle arguments logs cannot. This lesson reconstructs sessions with tshark filters, TCP analysis flags and flow timelines \u2014 then tests it in the artifact pack.",
  "prereqs": [],
  "baseline": [
   {
    "context": "Outbound TLS",
    "normal": "Varied intervals and sizes, known SaaS",
    "suspicious": "60s tick, tiny uniform payloads",
    "note": "Correlate owning process on host"
   },
   {
    "context": "SMB attempts",
    "normal": "Completed sessions to file servers",
    "suspicious": "SYNs reset by segmentation",
    "note": "Deny evidence credits controls"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "PCAP metadata does not reveal encrypted payload or owning process."
   }
  ],
  "evidence": [
   {
    "label": "tshark conversation summary extract",
    "source": "Packet capture analysis (SIMULATED training data) \u2014 synthetic training data",
    "kind": "pcap",
    "content": "stream=4417 10.24.8.51:51344 -> 203.0.113.66:443 tls SNI=cdn-files.example dur=6h02m bytes=182KB\nintervals: 60s,61s,59s,60s,62s (jitter<4%) payload sizes 412-438B POST pattern\nstream=4418 10.24.8.51 -> 10.10.2.10:445 SYN x14, SYN-ACK x0, RST x14 (filtered)",
    "proves": "Regular small TLS sessions fit beaconing; SMB attempts were filtered by segmentation.",
    "doesNotProve": "PCAP metadata does not reveal encrypted payload or owning process."
   }
  ],
  "interview": [
   "Capture loss versus network loss: how separated?",
   "Which TLS fields survive encryption?",
   "Why state vantage point in findings?"
  ],
  "refs": [
   {
    "label": "Wireshark display filter reference",
    "note": "Field filters and stream following"
   },
   {
    "label": "Zeek log documentation",
    "note": "Connection summaries at scale"
   }
  ],
  "summary": {
   "keyPoints": [
    "Filters state hypotheses",
    "Interval plus size regularity quantifies beaconing",
    "TCP flags separate attempts from success",
    "Vantage and drops bound conclusions"
   ],
   "next": "Next, DNS and TLS exfiltration patterns in capture."
  }
 },
 {
  "id": "dnet-02",
  "title": "PCAP Depth: DNS Tunnelling and TLS Exfiltration Patterns",
  "mins": 24,
  "sections": [
   {
    "h": "DNS tunnelling anatomy",
    "md": "Tunnelling encodes data in subdomain labels and answers in TXT/NULL/CNAME records. Signals: very long high-entropy labels, many unique subdomains under one parent, unusual record types, query volume orders above host baseline, and regular timing. Legitimate services (antivirus lookups, CDNs) also generate odd DNS \u2014 parent domain reputation and owning process decide."
   },
   {
    "h": "Quantification",
    "md": "Per host and parent domain: queries per hour, unique subdomain ratio, average label length and entropy, response sizes. A workstation issuing 4,000 unique 60-character subdomains hourly to one new domain is exfiltrating or tunnelling C2 until proven otherwise. Baseline DNS by host role; servers and resolvers differ wildly from workstations."
   },
   {
    "h": "TLS exfiltration shape",
    "md": "Upload-heavy asymmetry (bytes out far exceeding in), long sessions to rare destinations, SNI/category mismatch, and staging-then-send timing after archive creation on host. Backups and cloud sync share the shape; destination reputation, account context and host file activity separate theft from business. Flow data quantifies; host evidence attributes."
   },
   {
    "h": "Detection design",
    "md": "Thresholds on unique subdomains, label entropy, TXT ratio and outbound byte asymmetry, tuned per host role with allowlists for known services carrying expiry and owner. Alert content includes parent domain, volume, first-seen and owning process where EDR joins. Precision review weekly during tuning."
   },
   {
    "h": "Response",
    "md": "Block parent domain and destination, isolate host if theft confirmed, scope data staged (archive creation, file access), and hunt fleet for same parent domain or destination. DNS logs retain the encoded payloads \u2014 preserve them as evidence of volume even when content stays encoded."
   }
  ],
  "tips": [
   "Baseline DNS by role",
   "Allowlist with expiry",
   "Join staging evidence",
   "Hunt parent domain fleet-wide"
  ],
  "objectives": [
   "Recognise DNS tunnelling: label entropy, length, record types",
   "Quantify query volume and response patterns per host/domain",
   "Spot TLS exfiltration via byte asymmetry and session shape",
   "Separate CDN/backup uploads from theft patterns",
   "Build detections with baselines and allowlist discipline"
  ],
  "worked": {
   "scenario": "DNS alert fires for a finance workstation at midnight. Evidence is synthetic training data.",
   "steps": [
    {
     "action": "Quantify",
     "detail": "4,210 unique TXT subdomains in an hour to a new parent domain."
    },
    {
     "action": "Host join",
     "detail": "EDR shows archive creation then the querying process; TLS upload follows."
    },
    {
     "action": "Contain",
     "detail": "Domain and IP blocked, host isolated, fleet hunt for parent domain."
    }
   ],
   "verdict": "Tunnelling plus exfiltration confirmed by pattern and staging; data scope from file-access audit."
  },
  "mistakes": [
   "Alerting on long DNS labels without volume or parent context",
   "Calling backup uploads theft without destination checks",
   "Blocking domain without fleet hunt or staging scope"
  ],
  "practice": {
   "guided": "Score the pack DNS/flow summary against tunnelling criteria.",
   "challenge": "Design thresholds and allowlist rules per host role. Defend the verdict with evidence."
  },
  "takeaway": "Allowed protocols carry theft; quantify pattern, join host, then contain. That habit is what separates a defensible verdict from a guess.",
  "intro": "Data leaves through allowed protocols: DNS queries carrying encoded payloads, TLS sessions with upload-heavy asymmetry. This lesson reads both patterns in capture and flow data.",
  "prereqs": [
   "dnet-01"
  ],
  "baseline": [
   {
    "context": "DNS volume",
    "normal": "Hundreds queries/day, known parents",
    "suspicious": "Thousands unique TXT subdomains/hour",
    "note": "Baseline by host role"
   },
   {
    "context": "TLS asymmetry",
    "normal": "Download-heavy browsing",
    "suspicious": "40:1 upload to first-seen destination",
    "note": "Check backup/sync schedules"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Patterns do not prove data content; host staging evidence required."
   }
  ],
  "evidence": [
   {
    "label": "DNS and flow summary for suspect host",
    "source": "DNS log plus flow export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "dns",
    "content": "host=WS-9021 parent=sync-data.example queries_1h=4210 unique_subdomains=4188 avg_label_len=58 entropy=4.6 record_types=TXT 92%\nflow: WS-9021 -> 203.0.113.90:443 bytes_out=48MB bytes_in=1.2MB dur=38m SNI=files-share.example first_seen=today",
    "proves": "High-entropy unique TXT subdomains plus upload-heavy TLS fit tunnelling and exfiltration.",
    "doesNotProve": "Patterns do not prove data content; host staging evidence required."
   }
  ],
  "interview": [
   "Which four DNS metrics expose tunnelling?",
   "How do backups mimic exfiltration and what separates them?",
   "Why preserve encoded DNS logs?"
  ],
  "refs": [
   {
    "label": "MITRE ATT&CK T1071.004 \u2014 DNS C2",
    "note": "Protocol tunnelling framing"
   },
   {
    "label": "Zeek dns.log documentation",
    "note": "Fields for quantification"
   }
  ],
  "summary": {
   "keyPoints": [
    "Unique high-entropy subdomains at volume equal tunnelling",
    "Upload asymmetry plus first-seen destination needs host join",
    "Baselines by host role make thresholds honest",
    "Preserve encoded logs as volume evidence"
   ],
   "next": "CTI product labs next: MISP and OpenCTI hands-on."
  }
 }
]
