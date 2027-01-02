// ============================================================
// PBQ separation bank — cti / Intel Lifecycle (ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// Every item is a self-contained scenario: no fact needed to
// answer one item lives in another item (or the other half).
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const CTI_PBQ_SEPARATION: PbqBank = [
  // 13 — order-steps: intelligence cycle for a PIR
  {
    id: 'cti-pbq-13',
    type: 'order-steps',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Leadership asks: "Are ransomware affiliates targeting our sector\'s VPN appliances this quarter?" Order the intelligence cycle that answers it properly.',
    exhibit: {
      scenario: 'You have commercial feeds, ISAC sharing, internal telemetry and a small CTI team. The answer is due in 2 weeks.',
      artifacts: [
        {
          label: 'Priority Intelligence Requirement (synthetic training data)',
          kind: 'other',
          content: 'PIR-7: Assess affiliate exploitation of edge VPN appliances in our sector this quarter, and what it means for our patching priority.',
        },
      ],
    },
    steps: [
      { id: 'analyse-grade-source', text: 'Analyse: grade source reliability, separate reporting from assessment, test alternative explanations' },
      { id: 'turn-pir-collection', text: 'Turn the PIR into collection requirements: which sources, indicators and telemetry could answer it' },
      { id: 'collect-feedback-did', text: 'Collect feedback: did the product change a decision; refine the PIR and collection plan' },
      { id: 'process-raw-reporting', text: 'Process raw reporting: normalise indicators, deduplicate, enrich with internal sightings' },
      { id: 'collect-feeds-isac', text: 'Collect from feeds, ISAC, vendor reports and internal VPN exploitation telemetry' },
      { id: 'produce-disseminate-assessment', text: 'Produce and disseminate: assessment with confidence, evidence and a patching recommendation to named consumers' },
    ],
    explain: 'Requirements drive collection; collection feeds processing; analysis grades sources and tests alternatives before assessment; dissemination names consumers and decisions; feedback closes the loop. Collecting before requirements exist produces a feed dump, and disseminating without confidence grading produces false certainty.',
    rubric: { order: ['turn-pir-collection', 'collect-feeds-isac', 'process-raw-reporting', 'analyse-grade-source', 'produce-disseminate-assessment', 'collect-feedback-did'] },
  },

  // 14 — ioc-extract: STIX bundle indicators
  {
    id: 'cti-pbq-14',
    type: 'ioc-extract',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Extract the operational indicators from the STIX-style bundle. One indicator is expired and one is a known-benign CDN — leave both out of the blocking set.',
    exhibit: {
      scenario: 'Bundle from a trusted ISAC partner, TLP:AMBER. Confidence and validity included.',
      artifacts: [
        {
          label: 'STIX bundle extract (synthetic training data)',
          kind: 'other',
          content: [
            'indicator: domain-name = "sync.kx-telemetry.example"  confidence=85  valid_until=2027-03-01',
            'indicator: ipv4-addr = "198.51.100.207"  confidence=85  valid_until=2027-03-01',
            'indicator: file:hashes.SHA-256 = "9cffda284d46cbaafacbaa95b8d59166e66cee081c5f4fb904660c5be525f4b0"  confidence=90',
            'indicator: domain-name = "old-c2.example"  confidence=70  valid_until=2026-01-15 (EXPIRED)',
            'indicator: ipv4-addr = "142.250.72.14"  confidence=20  note: shared Google CDN, do not block',
            'malware: "KXSync loader"  labels: implant, beacon',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'domain', label: 'Domain to block/hunt (valid, high confidence)' },
      { key: 'ip', label: 'IP to block/hunt (valid, high confidence)' },
      { key: 'hash', label: 'SHA-256 to hunt' },
      { key: 'confidence', label: 'Confidence value on the domain indicator (number)' },
    ],
    explain: 'The blocking set is sync.kx-telemetry.example, 198.51.100.207 and the loader hash, all high-confidence and in validity. old-c2.example expired in January 2026 — blocking it now risks collateral damage for no gain — and 142.250.72.14 is shared CDN infrastructure explicitly marked do-not-block. Validity and confidence are part of the indicator, not metadata decoration.',
    rubric: {
      fields: {
        domain: ['sync.kx-telemetry.example'],
        ip: ['198.51.100.207'],
        hash: ['9cffda284d46cbaafacbaa95b8d59166e66cee081c5f4fb904660c5be525f4b0'],
        confidence: ['85'],
      },
    },
  },

  // 15 — email-headers: campaign lure analysis
  {
    id: 'cti-pbq-15',
    type: 'email-headers',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'A lure from a tracked campaign reached two executives. Extract the header facts that let you cluster it with the campaign.',
    exhibit: {
      scenario: 'Campaign tracking note: the crew registers lookalike domains, signs mail properly, and reuses a Reply-To pattern.',
      artifacts: [
        {
          label: 'Lure headers (synthetic training data)',
          kind: 'email',
          content: [
            'From: "Board Secretariat" <secretariat@corp-board-portal.example>',
            'Reply-To: replies@corp-board-portal.example',
            'Authentication-Results: mx.corp.example; spf=pass (198.51.100.31 authorised); dkim=pass header.d=corp-board-portal.example; dmarc=pass (aligned)',
            'X-Mailer: PHPMailer 6.8',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'spf', label: 'SPF verdict (pass / fail / none)' },
      { key: 'dkim', label: 'DKIM verdict (pass / fail / none)' },
      { key: 'dmarc', label: 'DMARC verdict (pass / fail / none)' },
      { key: 'domain', label: 'Lookalike sender domain' },
      { key: 'mailer', label: 'X-Mailer value (clustering fingerprint)' },
    ],
    explain: 'All authentication passes because the crew controls the lookalike domain corp-board-portal.example and signs correctly. Clustering value lives in the domain registration pattern, the Reply-To shape and the PHPMailer 6.8 fingerprint — TTPs persist while domains rotate. An intel product that only lists this domain ages out in days.',
    rubric: {
      fields: {
        spf: ['pass'],
        dkim: ['pass'],
        dmarc: ['pass'],
        domain: ['corp-board-portal.example'],
        mailer: ['PHPMailer 6.8'],
      },
    },
  },

  // 16 — siem-query: hunt from intel TTP
  {
    id: 'cti-pbq-16',
    type: 'siem-query',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Intel says the crew beacons every ~300s with jitter and a distinctive User-Agent. Complete the hunt query that operationalises that TTP.',
    exhibit: {
      scenario: 'index=proxy fields: src_ip, dest_domain, user_agent, _time. The UA token is KXSync/2.1.',
      artifacts: [
        {
          label: 'Draft SPL (synthetic training data)',
          kind: 'query',
          content: 'index=proxy earliest=-30d user_agent="*KXSync*" | bin _time span=5m | stats count, dc(dest_domain) as domains by src_ip | where count >= ___ | sort -count',
        },
      ],
    },
    picks: [
      {
        key: 'p1', label: 'Minimum beacon count in 30 days that separates implant from one-off browsing',
        options: [
          { id: 'a', label: '2'  },
          { id: 'b', label: '50'  },
          { id: 'c', label: '10000'  },
          { id: 'd', label: '1'  },
        ],
      },
      {
        key: 'p2', label: 'Why hunt the User-Agent token instead of only the known domain?',
        options: [
          { id: 'a', label: 'User-Agent cannot be spoofed'  },
          { id: 'b', label: 'Domains are not logged in proxy data'  },
          { id: 'c', label: 'The UA is encrypted in transit'  },
          { id: 'd', label: 'Domains rotate cheaply; the implant UA is a costlier TTP to change'  },
        ],
      },
      {
        key: 'p3', label: 'What to do with a host that matches once',
        options: [
          { id: 'a', label: 'Delete the log line as noise'  },
          { id: 'b', label: 'Block the UA string at the proxy for everyone'  },
          { id: 'c', label: 'Isolate immediately as confirmed C2'  },
          { id: 'd', label: 'Triage: check process, destination age/prevalence and cadence before declaring'  },
        ],
      },
      {
        key: 'p4', label: 'Intel feedback you owe the source after the hunt',
        options: [
          { id: 'a', label: 'A request for more indicators'  },
          { id: 'b', label: 'Sighting outcome: confirmed/negative, first/last seen, so confidence and validity can be updated'  },
          { id: 'c', label: 'Nothing; consumption is one-way'  },
          { id: 'd', label: 'Your full proxy logs'  },
        ],
      },
    ],
    explain: 'A 300s beacon makes ~288 requests/day, so ≥50 in 30 days is a conservative implant floor. The UA token outlives domain rotation on the Pyramid of Pain. Single matches get triage, not isolation. Sighting feedback (including negatives) is how indicator confidence stays honest.',
    rubric: { picks: { p1: 'b', p2: 'd', p3: 'd', p4: 'b' } },
  },

  // 17 — packet-read: infrastructure pivot from flow data
  {
    id: 'cti-pbq-17',
    type: 'packet-read',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Pivot from one known C2 IP through the flow extract to find the crew\'s second infrastructure node. Extract the pivot facts.',
    exhibit: {
      scenario: 'Known C2: 198.51.100.207. Flow extract shows hosts talking to it and where else they talk.',
      artifacts: [
        {
          label: 'NetFlow pivot extract (synthetic training data)',
          kind: 'netflow',
          content: [
            'WS-DEV-19 -> 198.51.100.207:443  300s cadence, 1.2 KB avg (known beacon)',
            'WS-DEV-19 -> 198.51.100.208:443  300s cadence, 1.1 KB avg, SNI sync2.kx-telemetry.example',
            'WS-ENG-41 -> 52.113.194.132:443  irregular, 84 KB (Microsoft 365)',
            'WS-DEV-19 -> 142.250.72.14:443   irregular, 2.3 MB (Google services)',
            'Passive DNS: sync.kx-telemetry.example and sync2.kx-telemetry.example share nameserver ns1.kx-dns.example, registered same day',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'ip2', label: 'Second C2 IP address' },
      { key: 'domain2', label: 'Second C2 domain (SNI)' },
      { key: 'ns', label: 'Shared nameserver linking the two domains' },
      { key: 'cadence', label: 'Beacon cadence in seconds (number)' },
    ],
    explain: 'WS-DEV-19 beacons on the same 300s cadence to 198.51.100.208 / sync2.kx-telemetry.example, and passive DNS ties both domains to ns1.kx-dns.example registered the same day — one operator, two nodes. The Microsoft/Google rows are irregular high-volume browsing. Infrastructure pivots (shared NS, registration timing, cadence) expand the blocking set before the crew fails over.',
    rubric: {
      fields: {
        ip2: ['198.51.100.208'],
        domain2: ['sync2.kx-telemetry.example'],
        ns: ['ns1.kx-dns.example'],
        cadence: ['300', '300s'],
      },
    },
  },

  // 18 — timeline-build: campaign timeline
  {
    id: 'cti-pbq-18',
    type: 'timeline-build',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Build the campaign timeline from the reporting. Separate what the crew did from when we learned about it.',
    exhibit: {
      scenario: 'Sources: registrar data, ISAC report, internal hunt, vendor blog. Dates UTC.',
      artifacts: [
        {
          label: 'Campaign reporting (synthetic training data)',
          kind: 'other',
          content: [
            'Feb 24  Domains sync.kx-telemetry.example + sync2 registered, same registrar/NS',
            'Mar 03  Spearphish wave to sector developers (ISAC report, published Mar 10)',
            'Mar 05  First internal beacon sighting (found retrospectively by hunt on May 01)',
            'Apr 17  Source-code exfiltration from a sector victim (vendor blog, published Apr 28)',
            'May 01  Internal hunt confirms dwell; indicators blocked, feedback sent to ISAC',
          ].join('\n'),
        },
      ],
    },
    steps: [
      { id: 'source-code-exfiltrated', text: 'Source code is exfiltrated from a sector victim' },
      { id: 'crew-registers-c2', text: 'The crew registers its C2 domains' },
      { id: 'hunt-confirms-internal', text: 'Your hunt confirms internal dwell and blocks the indicators' },
      { id: 'spearphishing-wave-hits', text: 'The spearphishing wave hits sector developers' },
      { id: 'first-beaconing-inside', text: 'First beaconing inside your estate (only found later)' },
    ],
    explain: 'Registration Feb 24 -> spearphish Mar 03 -> internal beacon Mar 05 -> exfiltration Apr 17 -> your confirmation May 01. Report publication dates (Mar 10, Apr 28) and hunt discovery (May 01) are when we learned, not when it happened — campaign timelines that confuse the two understate dwell and overstate warning.',
    rubric: { order: ['crew-registers-c2', 'spearphishing-wave-hits', 'first-beaconing-inside', 'source-code-exfiltrated', 'hunt-confirms-internal'] },
  },

  // 19 — severity-assign: intel report prioritisation
  {
    id: 'cti-pbq-19',
    type: 'severity-assign',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Assign severity and handling to these incoming intel items. Relevance to your estate and actionability decide, not headline drama.',
    rows: [
      { id: 'report-credential-dump', label: 'Report: credential dump for sale containing your domain, unverified sample', detail: 'Sample shows 3 real employee emails; passwords not yet validated.' },
      { id: 'isac-crew-actively', label: 'ISAC: crew actively exploiting your exact VPN model in your sector this week', detail: 'Your appliance is unpatched; exploitation attempts in your logs.' },
      { id: 'feed-10-000', label: 'Feed: 10,000 new phishing domains, no sector targeting, low confidence', detail: 'Bulk commodity feed, most domains already dead.' },
      { id: 'vendor-blog-novel', label: 'Vendor blog: novel malware family targeting a different industry on another continent', detail: 'No overlap with your stack or sector.' },
      { id: 'internal-sighting-known', label: 'Internal sighting: known C2 domain resolved by one workstation yesterday', detail: 'High-confidence indicator, in validity, host identified.' },
    ],
    explain: 'Active exploitation of your unpatched VPN in-sector and an internal C2 sighting are critical/escalate — intel has become incident. A credential dump with real employee emails is high/escalate for validation and forced resets. Bulk low-confidence domains are low/monitor through automated ingestion. An irrelevant-industry malware blog is low/close for your PIRs.',
    rubric: {
      severity: {
        'isac-crew-actively': { sev: 'critical', act: 'escalate' },
        'feed-10-000': { sev: 'low', act: 'monitor' },
        'vendor-blog-novel': { sev: 'low', act: 'close' },
        'internal-sighting-known': { sev: 'critical', act: 'escalate' },
        'report-credential-dump': { sev: 'high', act: 'escalate' },
      },
    },
  },

  // 20 — contain-decide: operationalising new intel
  {
    id: 'cti-pbq-20',
    type: 'contain-decide',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'A trusted partner shares high-confidence indicators for a crew targeting your sector, TLP:AMBER, valid 60 days. Choose how you operationalise them in the first day.',
    exhibit: {
      scenario: 'Indicators: 2 domains, 2 IPs, 1 hash, 1 UA token, plus TTP notes (300s jittered beacon, LOLBin parent).',
      artifacts: [
        {
          label: 'Partner share summary (synthetic training data)',
          kind: 'other',
          content: 'Confidence 85-90, validity 60 days, TLP:AMBER (share within your organisation and need-to-know partners). One IP is on shared hosting with legitimate tenants.',
        },
      ],
    },
    rows: [{ id: 'actions', label: 'First-day operationalisation set' }],
    choices: [
      { id: 'file-report-unread', text: 'File the report unread; the feed will handle it' },
      { id: 'block-domains-hash', text: 'Block domains + hash at proxy/EDR; hunt 90 days of logs for all indicators including the UA token' },
      { id: 'alert-not-block', text: 'Alert (not block) on the shared-hosting IP to avoid collateral damage, with a review date' },
      { id: 'post-full-indicator', text: 'Post the full indicator set publicly to warn the sector' },
      { id: 'set-expiry-review', text: 'Set expiry/review at validity end so blocks do not become permanent by default' },
      { id: 'send-sighting-feedback', text: 'Send sighting feedback (positive or negative) to the sharing partner' },
      { id: 'block-every-ip', text: 'Block every IP in the same /24 as the C2 addresses' },
    ],
    explain: 'Block the precise indicators, hunt history including the TTP token, alert-only on shared hosting, set expiry, and feed sightings back. Public posting violates TLP:AMBER; /24 blocking creates collateral damage; filing unread wastes the warning the partner gave you.',
    rubric: { contain: { actions: ['block-domains-hash', 'alert-not-block', 'set-expiry-review', 'send-sighting-feedback'] } },
  },

  // 21 — rule-match: indicator operationalisation rule
  {
    id: 'cti-pbq-21',
    type: 'rule-match',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Operationalisation rule: BLOCK when (confidence >= 80 AND indicator in validity AND not shared infrastructure). ALERT-ONLY when confidence 50-79 and in validity. Which indicators get BLOCKED?',
    events: [
      { id: 'loader-hash-confidence', text: 'loader hash, confidence 90, in validity, not shared' },
      { id: 'suspect-domain-example', text: 'suspect-domain.example, confidence 60, valid 30 days, dedicated hosting' },
      { id: '198-51-100-2', text: '198.51.100.207, confidence 80, valid 60 days, dedicated hosting' },
      { id: 'sync-kx-telemetry', text: 'sync.kx-telemetry.example, confidence 85, valid 60 days, dedicated hosting' },
      { id: '198-51-100', text: '198.51.100.208, confidence 85, valid 60 days, shared hosting with legitimate tenants' },
      { id: 'old-c2-example', text: 'old-c2.example, confidence 90, validity expired last month, dedicated hosting' },
    ],
    explain: 'Blocked: sync-kx-telemetry, loader-hash-confidence and 198-51-100-2 (confidence at/above 80, in validity, not shared — 80 itself qualifies). 198-51-100 is alert-only due to shared hosting despite high confidence, old-c2-example is expired, and suspect-domain-example sits in the alert-only confidence band. The rule is literal; borderline cases get the handling the policy wrote, not the handling adrenaline prefers.',
    rubric: { matching: ['sync-kx-telemetry', 'loader-hash-confidence', '198-51-100-2'] },
  },

  // 22 — config-hardening: intel platform configuration
  {
    id: 'cti-pbq-22',
    type: 'config-hardening',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Four intel-platform failures, four configuration choices. Pick the setting that prevents each failure from recurring.',
    picks: [
      {
        key: 'h1', label: 'Failure: expired indicators stay blocked forever and break legitimate services',
        options: [
          { id: 'a', label: 'Enforce validity/expiry on every indicator with automatic block removal + review queue'  },
          { id: 'b', label: 'Block indicators permanently; attackers might return'  },
          { id: 'c', label: 'Review blocks once a year'  },
        ],
      },
      {
        key: 'h2', label: 'Failure: TLP:AMBER material was forwarded outside the organisation',
        options: [
          { id: 'a', label: 'Remind analysts in the team chat to be careful'  },
          { id: 'b', label: 'Stop accepting shared intel'  },
          { id: 'c', label: 'TLP enforcement in tooling: marking, access groups, export warnings and audit'  },
        ],
      },
      {
        key: 'h3', label: 'Failure: low-confidence bulk feed drowns high-confidence partner intel',
        options: [
          { id: 'a', label: 'Delete the bulk feed without measuring its value'  },
          { id: 'b', label: 'Confidence thresholds per action: block high, alert medium, hunt-only low; source scoring'  },
          { id: 'c', label: 'Block everything from every feed equally'  },
        ],
      },
      {
        key: 'h4', label: 'Failure: nobody knows whether intel changed any decision',
        options: [
          { id: 'a', label: 'Track PIRs, consumers, sightings and decisions influenced; review with stakeholders'  },
          { id: 'b', label: 'Count indicators ingested per month'  },
          { id: 'c', label: 'Count reports produced per analyst'  },
        ],
      },
    ],
    explain: 'Expiry enforcement, TLP controls in tooling, confidence-tiered actions with source scoring, and decision-impact tracking. Indicator/report counts measure activity, not intelligence value; permanent blocks and chat reminders are how collateral damage and sharing breaches happen.',
    rubric: { picks: { h1: 'a', h2: 'c', h3: 'b', h4: 'a' } },
  },

  // 23 — report-fields: intel assessment product
  {
    id: 'cti-pbq-23',
    type: 'report-fields',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Write the assessment fields answering PIR-7 for leadership. Assessment means judgement with confidence — not a restatement of reporting.',
    exhibit: {
      scenario: 'PIR-7: Are ransomware affiliates exploiting edge VPN appliances in our sector this quarter, and what does it mean for our patching priority?',
      artifacts: [
        {
          label: 'Evidence base (synthetic training data)',
          kind: 'other',
          content: 'ISAC: 6 sector victims via VPN CVE exploitation this quarter (2 confirmed, 4 reported). Vendor: exploit code public since Feb. Internal: scanning of our appliance up 8x, no successful exploitation; our model is affected, patch available, maintenance window in 9 days. Alternative explanation: scanning rise could reflect generic internet-wide sweeps, but sector victim pattern argues targeting.',
        },
      ],
    },
    report: [
      { key: 'summary', label: 'Assessment (judgement + confidence)' },
      { key: 'impact', label: 'What it means for us' },
      { key: 'next', label: 'Recommended decision and owner' },
    ],
    explain: 'A real assessment judges: affiliates are very likely exploiting this CVE in-sector (confidence stated, evidence weighed, alternative considered), our unpatched affected appliance plus 8x scanning makes the 9-day window the risk, and the decision is emergency patching with a named owner — not "monitor the situation".',
    rubric: {
      report: {
        summary: [['very likely', 'likely', 'assess'], ['exploit', 'vpn', 'affiliate']],
        impact: [['unpatched', 'affected', 'scanning', '9 days', 'window'], ['sector', 'victim', 'targeting']],
        next: [['patch', 'emergency'], ['owner', 'window', 'days', 'leadership']],
      },
    },
  },

  // 24 — triage-matrix: intel lead triage
  {
    id: 'cti-pbq-24',
    type: 'triage-matrix',
    topic: 'Intel Lifecycle & PIRs',
    points: 15,
    stem: 'Classify each intel lead — true positive (real, relevant threat), false positive (wrong) or benign (real but expected/harmless) — and mark escalation.',
    exhibit: {
      scenario: 'Morning intel queue with analyst notes.',
      artifacts: [
        {
          label: 'Leads + notes (synthetic training data)',
          kind: 'other',
          content: [
            'I-1 Partner indicator sync.kx-telemetry.example resolved by WS-DEV-19 yesterday; confidence 85, in validity.',
            'I-2 Feed flags your own mail gateway IP as a phishing sender; it is your legitimate outbound relay with clean auth.',
            'I-3 Sector report: crew targeting healthcare VPNs; you are manufacturing, different appliance, already patched.',
            'I-4 Credential dump sample contains 3 real employee emails; passwords unverified.',
            'I-5 Domain flagged as C2 is your software vendor\'s update CDN, signed updater, fleet-wide normal.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'i-5-vendor', label: 'I-5 vendor update CDN flagged as C2' },
      { id: 'i-1-high', label: 'I-1 high-confidence C2 domain resolved internally' },
      { id: 'i-2-own', label: 'I-2 your own mail relay flagged as phishing sender' },
      { id: 'i-3-healthcare', label: 'I-3 healthcare VPN campaign; different sector/appliance, patched' },
      { id: 'i-4-credential', label: 'I-4 credential dump with real employee emails' },
    ],
    explain: 'I-1 is a tp to escalate into incident response; I-4 is a tp to escalate for validation and resets. I-2 and I-5 are false positives (your relay, vendor CDN) — feed the correction back to the source. I-3 is benign for you: real campaign, wrong sector and appliance, already patched — record and monitor.',
    rubric: {
      triage: {
        'i-1-high': { cls: 'tp', escalate: true },
        'i-2-own': { cls: 'fp', escalate: false },
        'i-3-healthcare': { cls: 'benign', escalate: false },
        'i-4-credential': { cls: 'tp', escalate: true },
        'i-5-vendor': { cls: 'fp', escalate: false },
      },
    },
  },
]
