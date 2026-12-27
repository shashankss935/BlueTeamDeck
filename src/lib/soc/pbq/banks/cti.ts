// ============================================================
// v213 (A1) — PBQ bank · CTI / Cyber Threat Intelligence (CTI-401)
//
// 12 performance-based questions at the CTI-401 tier: PIRs and
// the intelligence cycle, collection + source grading, analytic
// tradecraft, actor clustering + attribution support, IOC
// pivoting, campaign analysis, STIX/TAXII operationalization and
// products for stakeholders. SERVER-ONLY. Synthetic evidence.
// ============================================================
import type { PbqBank } from '../types'

export const CTI_PBQ: PbqBank = [
  // 1 — triage-matrix (feed grading queue)
  {
    id: 'cti-pbq-01',
    type: 'triage-matrix',
    topic: 'Collection & Sources',
    points: 15,
    stem: 'Grade the incoming feed items: operationally valuable (tp), duplicated/low-value (fp), or good-but-verify-first (benign) — and whether it enters the ops workflow this cycle.',
    exhibit: {
      scenario: 'Weekly feed-intake review. Sources:',
      artifacts: [
        {
          label: 'Intake items (synthetic training data)',
          kind: 'other',
          content: [
            'FD-1  ISAC sector feed: fresh ransomware IOCs from an incident affecting your vertical — validated by 2 members.',
            'FD-2  Aggregator republishing 30-day-old Twitter IOCs (no context, no timestamps).',
            'FD-3  Vendor blog with actor TTPs + config extraction for a malware family active against your sector — no raw IOCs.',
            'FD-4  A "premium" Telegram channel selling access to your org\'s leaked credentials — authenticity unverified.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'FD-1 ISAC validated sector IOCs' },
      { id: 'r2', label: 'FD-2 stale aggregator republish' },
      { id: 'r3', label: 'FD-3 vendor TTP analysis, no IOCs' },
      { id: 'r4', label: 'FD-4 unverified leaked-credential channel' },
    ],
    explain: 'FD-1 enters ops (validated, sector-relevant, timely). FD-3 is valuable context for detection + threat-modeling (benign-track: verify vendor claims, then operationalize the TTPs). FD-2 is duplicate noise (fp — aging + duplication burn analyst trust). FD-4 needs verification BEFORE any action — could be a scam (benign → verify).',
    rubric: {
      triage: {
        r1: { cls: 'tp', escalate: true },
        r2: { cls: 'fp', escalate: false },
        r3: { cls: 'benign', escalate: true },
        r4: { cls: 'benign', escalate: false },
      },
    },
  },

  // 2 — order-steps (the 6-phase intelligence cycle)
  {
    id: 'cti-pbq-02',
    type: 'order-steps',
    topic: 'Intelligence Cycle & Analysis',
    points: 15,
    stem: 'Order the 6-phase CTI intelligence cycle: from direction to operationalization and feedback.',
    steps: [
      { id: 's1', text: 'Direction (PIRs): define what decisions intelligence must inform and for whom' },
      { id: 's2', text: 'Collection: execute the collection plan specifying which sources answer each PIR' },
      { id: 's3', text: 'Processing & Exploitation: normalize raw material and extract IOCs, TTPs, and context' },
      { id: 's4', text: 'Analysis & Production: cluster, assess confidence, and evaluate alternative hypotheses' },
      { id: 's5', text: 'Dissemination: deliver tailored products to stakeholders on their decision timeline' },
      { id: 's6', text: 'Operationalization & Feedback: ship blocks/detections and refine PIRs from results' },
    ],
    explain: 'Classic CTI Intelligence Cycle: Direction (PIRs) → Collection → Processing/Exploitation → Analysis & Production → Dissemination → Operationalization/Feedback (distinct from the targeting cycle F3EAD: Find, Fix, Finish, Exploit, Analyze, Disseminate). Skipping Direction produces intelligence nobody asked for; skipping feedback produces reports nobody acts on.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract (from a malware config dump)
  {
    id: 'cti-pbq-03',
    type: 'ioc-extract',
    topic: 'Malware & Infrastructure',
    points: 15,
    stem: 'Extract the operational IOCs from the malware config extraction.',
    exhibit: {
      scenario: 'A sample from the campaign against your sector, detonated in the lab. The config dump:',
      artifacts: [
        {
          label: 'Config extraction (synthetic training data)',
          kind: 'forensic',
          content: [
            'campaign_id: "silent-trident-26"',
            'C2 pool: [ "cdn-metrics456.info:443", "alt-cdn456.net:8443", "203.0.113.140:443" ]',
            'mutex: Global\\{4F5B2A10-9C33-4C6A-B2D1-E0F7A8C9D011}',
            'persistence: Run key "OneDriveSync"',
            'exfil staging: %APPDATA%\\Temp\\stage.bin',
            'sample SHA256: 8e4d2a9c33b1f0d4c6a8e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'campaign', label: 'Campaign id' },
      { key: 'c2_domain', label: 'The primary (first) C2 domain' },
      { key: 'mutex', label: 'The mutex (the GUID part after Global\\)' },
      { key: 'sha256', label: 'Sample SHA-256' },
    ],
    explain: 'Campaign silent-trident-26, primary C2 cdn-metrics456.info, mutex GUID {4F5B2A10-9C33-4C6A-B2D1-E0F7A8C9D011} (an excellent high-confidence host sweep signal — collides with nothing), sample hash for retro-hunting.',
    rubric: {
      fields: {
        campaign: ['silent-trident-26'],
        c2_domain: ['cdn-metrics456.info'],
        mutex: ['{4f5b2a10-9c33-4c6a-b2d1-e0f7a8c9d011}', '4f5b2a10-9c33-4c6a-b2d1-e0f7a8c9d011'],
        sha256: ['8e4d2a9c33b1f0d4c6a8e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4'],
      },
    },
  },

  // 4 — email-headers → reuse for "source evaluation header"
  {
    id: 'cti-pbq-04',
    type: 'email-headers',
    topic: 'Collection & Sources',
    points: 15,
    stem: 'Evaluate the vendor report for reliability. Answer the four fields.',
    exhibit: {
      scenario: 'Admiralty-style grading of a source making a strong attribution claim.',
      artifacts: [
        {
          label: 'Vendor report metadata (synthetic training data)',
          kind: 'other',
          content: [
            'claim: "Actor group KRAKEN-7 conducted the banking-fraud campaign"',
            'evidence: 3 malware samples sharing mutex + C2 cert fingerprint; one victim overlap',
            'scope: 2 of 14 analyzed samples link to prior KRAKEN-7 ops',
            'confidence language: "we assess with moderate confidence"; no alternative hypotheses evaluated',
            'commercial context: vendor launches a new KRAKEN-7 tracking service next week',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'confidence', label: 'Stated confidence (one word)' },
      { key: 'link_type', label: 'The linking evidence type (technical / claimed / behavioral — one word)' },
      { key: 'coverage', label: 'How many of 14 samples actually link? (one number)' },
      { key: 'red_flag', label: 'The commercial red flag (one keyword: service / launch / price — pick the best)' },
    ],
    explain: 'Moderate confidence (their own words — respect it), the link is technical (mutex + cert), only 2/14 samples connect, and the vendor launches a tracking service for the same actor next week — a classic incentive conflict. Grade the source down, use the technical IOCs, don\'t inherit the attribution.',
    rubric: {
      fields: {
        confidence: ['moderate'],
        link_type: ['technical'],
        coverage: ['2'],
        red_flag: ['service', 'launch'],
      },
    },
  },

  // 5 — siem-query (pivot query across intel repositories)
  {
    id: 'cti-pbq-05',
    type: 'siem-query',
    topic: 'Operationalization',
    points: 15,
    stem: 'Complete the pivot: which of OUR assets touched the campaign infrastructure?',
    exhibit: {
      scenario: 'The campaign IOCs are loaded into the hunting table campaign_iocs. Find internal exposure.',
      artifacts: [
        {
          label: 'Pivot skeleton',
          kind: 'query',
          content: [
            'campaign_iocs',
            '| join kind=inner (',
            '    flow',
            '    | where TimeGenerated > ago({{r1}})',
            ') on $left.ioc == $right.{{r2}}',
            '| where direction == "{{r3}}"',
            '| summarize hosts=dcount(src) by ioc, ioc_type',
            '| {{r4}} 20 by hosts desc',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: '1h' }, { id: 'b', label: '30d' }, { id: 'c', label: '365d' }] },
      { key: 'r2', options: [{ id: 'a', label: 'src_port' }, { id: 'b', label: 'bytes' }, { id: 'c', label: 'dest_ip' }] },
      { key: 'r3', options: [{ id: 'a', label: 'egress' }, { id: 'b', label: 'ingress' }, { id: 'c', label: 'lateral' }] },
      { key: 'r4', options: [{ id: 'a', label: 'count' }, { id: 'b', label: 'top' }, { id: 'c', label: 'take' }] },
    ],
    explain: '30-day window (campaign-relevant but bounded), join IOC → egress destination IP, summarize distinct internal hosts per IOC, top 20 first. This is the intel-to-hunt pivot that turns a feed into an answer: "who in OUR estate touched THEIR infrastructure."',
    rubric: {
      picks: { r1: 'b', r2: 'c', r3: 'a', r4: 'b' },
    },
  },

  // 6 — packet-read → infra analysis read
  {
    id: 'cti-pbq-06',
    type: 'packet-read',
    topic: 'Infrastructure',
    points: 15,
    stem: 'Read the C2 infrastructure fingerprint and answer the four fields.',
    exhibit: {
      scenario: 'Passive infrastructure data for the campaign domains.',
      artifacts: [
        {
          label: 'Infrastructure intel (synthetic training data)',
          kind: 'dns',
          content: [
            'cdn-metrics456.info  → 198.51.100.77 (AS64512, bulletproof-hosting-456)',
            'alt-cdn456.net      → 198.51.100.77 (same IP, same registrar: "cheapreg-456")',
            'TLS cert CN: *.cdn-metrics456.info, serial 04:5B:2A, valid from 2026-12-16',
            'registration: both domains created same day, privacy-proxy WHOIS, same nameserver pair',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'shared_ip', label: 'The shared C2 IP' },
      { key: 'asn', label: 'The ASN number' },
      { key: 'registrar', label: 'The registrar name' },
      { key: 'cert_age_days', label: 'Certificate age in days (approx, as of 2026-12-19)' },
    ],
    explain: 'Both domains share 198.51.100.77 on AS64512 (bulletproof hosting), same registrar "cheapreg-456", same nameservers, a cert days old — one operator, one campaign: infrastructure clustering from public data alone.',
    rubric: {
      fields: {
        shared_ip: ['198.51.100.77'],
        asn: ['64512', 'as64512'],
        registrar: ['cheapreg-456', 'cheapreg456'],
        cert_age_days: ['3', '~3', 'three'],
      },
    },
  },

  // 7 — timeline-build (campaign chronology)
  {
    id: 'cti-pbq-07',
    type: 'timeline-build',
    topic: 'Campaign Analysis',
    points: 15,
    stem: 'Order the campaign chronology the intel team must report.',
    steps: [
      { id: 't1', text: 'Domains + hosting procured under privacy-proxy (D-14)' },
      { id: 't2', text: 'Phishing lure wave against the sector (D-4)' },
      { id: 't3', text: 'Payload stage deployed + first victims beacon (D-3)' },
      { id: 't4', text: 'Sector ISAC members share the first IOCs (D-1)' },
      { id: 't5', text: 'Our pivot finds one internal host touched the C2 (D-0)' },
      { id: 't6', text: 'Blocking + retro-hunt + reporting to stakeholders (D-0)' },
    ],
    explain: 'Infrastructure first (prep), then delivery, then execution, then collective detection (ISAC), then internal pivot + action. The infrastructure window is where pre-emptive detection could have caught it — that is the product\'s key insight.',
    rubric: { order: ['t1', 't2', 't3', 't4', 't5', 't6'] },
  },

  // 8 — severity-assign (intel tasking board)
  {
    id: 'cti-pbq-08',
    type: 'severity-assign',
    topic: 'PIRs & Intelligence Cycle',
    points: 15,
    stem: 'Priority + handling for each intel task on the board.',
    exhibit: {
      scenario: 'Stakeholder asks on the week\'s board:',
      artifacts: [
        {
          label: 'Intel tasks (synthetic training data)',
          kind: 'other',
          content: [
            'Q-1  CISO asks: are the sector ransomware warnings relevant to OUR estate? (board meeting Friday)',
            'Q-2  Detection team asks for TTPs of the silent-trident-26 campaign to write rules.',
            'Q-3  A random Twitter thread linking two APTs to your vertical with no evidence.',
            'Q-4  Procurement asks which EDR vendor the intel team "likes" (no decision attached).',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'q1', label: 'Q-1 CISO board-relevant estate assessment' },
      { id: 'q2', label: 'Q-2 detection team TTP request' },
      { id: 'q3', label: 'Q-3 unevidenced Twitter thread' },
      { id: 'q4', label: 'Q-4 procurement preference question' },
    ],
    explain: 'Q-1 high + escalate (a real decision with a deadline — the PIR that defines the cycle). Q-2 high + escalate (operationalization request — intelligence that feeds detections). Q-4 low + close (no decision attached — route to vendor management). Q-3 low + monitor (collect, don\'t act — no evidence).',
    rubric: {
      severity: {
        q1: { sev: 'high', act: 'escalate' },
        q2: { sev: 'high', act: 'escalate' },
        q3: { sev: 'low', act: 'monitor' },
        q4: { sev: 'low', act: 'close' },
      },
    },
  },

  // 9 — contain-decide (the intel product decision set)
  {
    id: 'cti-pbq-09',
    type: 'contain-decide',
    topic: 'Products & Stakeholders',
    points: 15,
    stem: 'The estate-assessment product is due Friday. Select EVERY action that belongs in producing + acting on it.',
    exhibit: {
      scenario: 'Q-1 in flight: the CISO needs a defensible relevance assessment.',
      artifacts: [
        {
          label: 'Proposed actions',
          kind: 'other',
          content: [
            'A1  Pivot the campaign IOCs against our flows/logs for the last 30 days',
            'A2  Map campaign TTPs against our coverage map (what we would even see)',
            'A3  Check exposure factors: do we run the affected software / sector processes?',
            'A4  Publish the raw malware samples to the sector ISAC for sharing',
            'A5  Draft the assessment with confidence language + alternative hypotheses',
            'A6  Recommend the three concrete actions: blocks, detections, monitoring',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'actions', label: 'The product set' }],
    choices: [
      { id: 'A1', text: "Pivot the campaign IOCs against our flows/logs for the last 30 days" },
      { id: 'A2', text: "Map campaign TTPs against our coverage map (what we would even see)" },
      { id: 'A3', text: "Check exposure factors: do we run the affected software / sector processes?" },
      { id: 'A4', text: "Publish the raw malware samples to the sector ISAC for sharing" },
      { id: 'A5', text: "Draft the assessment with confidence language + alternative hypotheses" },
      { id: 'A6', text: "Recommend the three concrete actions: blocks, detections, monitoring" },
    ],
    explain: 'Pivot, coverage-map the TTPs, check exposure factors, write with honest confidence language, and recommend actions. Publishing raw live malware samples to the ISAC violates handling rules — share sanitized IOCs/context under appropriate TLP 2.0 marking (e.g., TLP:AMBER) instead.',
    rubric: {
      contain: { actions: ['A1', 'A2', 'A3', 'A5', 'A6'] },
    },
  },

  // 10 — rule-match (STIX object types)
  {
    id: 'cti-pbq-10',
    type: 'rule-match',
    topic: 'STIX/TAXII/MISP',
    points: 15,
    stem: 'Which of these belong in a STIX 2.1 Indicator object? Pick the valid indicator fields.',
    exhibit: {
      scenario: 'Authoring the campaign bundle for TAXII sharing.',
      artifacts: [
        {
          label: 'Candidate fields (synthetic)',
          kind: 'other',
          content: [
            'F-1  pattern: [domain-name:value = \'cdn-metrics456.info\']',
            'F-2  pattern: [file:hashes.\'SHA-256\' = \'8e4d…d2f4\']',
            'F-3  identity: "KRAKEN-7 is a Russian group" (an attribution statement)',
            'F-4  pattern: [mutex:name = \'Global\\\\{4F5B…D011}\']',
            'F-5  narrative: "we believe the campaign is retaliation for sanctions"',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 'f1', text: 'F-1 domain-name pattern' },
      { id: 'f2', text: 'F-2 file-hash pattern' },
      { id: 'f3', text: 'F-3 attribution identity statement' },
      { id: 'f4', text: 'F-4 mutex pattern' },
      { id: 'f5', text: 'F-5 narrative belief statement' },
    ],
    explain: 'Indicators carry machine-consumable STIX 2.1 PATTERNS: domain-name:value, file:hashes.\'SHA-256\', and mutex:name (F-1, F-2, F-4). Attribution lives in Threat Actor + Relationship objects, and narratives in Report/Note objects — not inside an Indicator.',
    rubric: { matching: ['f1', 'f2', 'f4'] },
  },

  // 11 — config-hardening (operationalization settings)
  {
    id: 'cti-pbq-11',
    type: 'config-hardening',
    topic: 'Operationalization',
    points: 15,
    stem: 'Wire the campaign into the defense stack. Pick the correct setting for each.',
    picks: [
      {
        key: 's1',
        label: 'IOC freshness handling',
        options: [
          { id: 'a', label: 'Keep all campaign IP and domain blocks permanently active without review dates' },
          { id: 'b', label: 'Auto-expire blocks after the campaign TTL window and schedule periodic review' },
          { id: 'c', label: 'Remove all IP and domain blocks after 24 hours regardless of ongoing telemetry' },
        ],
      },
      {
        key: 's2',
        label: 'TTP-to-detection conversion',
        options: [
          { id: 'a', label: 'Archive vendor threat reports in the wiki and rely on ad-hoc quarterly searches' },
          { id: 'b', label: 'Convert only raw IP hashes into firewall blocks without mapping host behaviors' },
          { id: 'c', label: 'Create coverage-map entries plus owned, tested detection rules per technique' },
        ],
      },
      {
        key: 's3',
        label: 'Feed sharing (MISP/TAXII)',
        options: [
          { id: 'a', label: 'Share sanitized IOCs and context under TLP 2.0 marking and ISAC agreements' },
          { id: 'b', label: 'Publish unredacted internal logs and raw malware binaries to public feeds' },
          { id: 'c', label: 'Withhold all validated campaign indicators until public vendors report them' },
        ],
      },
      {
        key: 's4',
        label: 'Stakeholder products',
        options: [
          { id: 'a', label: 'Distribute the raw STIX JSON bundle directly to board members before meetings' },
          { id: 'b', label: 'Tailor each product to its audience: exec brief, ops bulletin, detection tickets' },
          { id: 'c', label: 'Send a single comprehensive 40-page PDF report to executives and analysts alike' },
        ],
      },
    ],
    explain: 'Expiring IOC blocks prevent stale-infrastructure collateral (hijacked IPs get reused by innocents); TTPs become owned, tested detections; sanitized TLP 2.0 sharing strengthens the sector; each audience gets the product it can act on.',
    rubric: {
      picks: { s1: 'b', s2: 'c', s3: 'a', s4: 'b' },
    },
  },

  // 12 — report-fields (the stakeholder brief)
  {
    id: 'cti-pbq-12',
    type: 'report-fields',
    topic: 'Products & Stakeholders',
    points: 15,
    stem: 'Write the executive campaign brief. One line per field.',
    exhibit: {
      scenario: 'Known: silent-trident-26 (linked by vendor report to KRAKEN-7 cluster with moderate confidence) targets our financial vertical; one internal host touched the C2; blocked; detections shipped.',
      artifacts: [
        {
          label: 'Brief template',
          kind: 'other',
          content: [
            'WHO          — the actor as we can honestly describe them',
            'TARGETING    — what the campaign goes after',
            'OURSTATE     — our confirmed exposure',
            'ACTION       — what we already did about it',
            'CONFIDENCE   — how sure the team is, in honest words',
            'NEXT         — what stakeholders should decide or fund',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'who', label: 'WHO' },
      { key: 'targeting', label: 'TARGETING' },
      { key: 'ourstate', label: 'OURSTATE' },
      { key: 'action', label: 'ACTION' },
      { key: 'confidence', label: 'CONFIDENCE' },
      { key: 'next', label: 'NEXT' },
    ],
    explain: 'An honest exec brief: actor described by evidence-linked cluster (KRAKEN-7 / silent-trident-26 with MODERATE confidence), targeting = the sector\'s finance workflows, our exposure = one host (contained), actions = block + hunt + detections, and a concrete ask (fund monitoring/coverage of the campaign\'s TTPs).',
    rubric: {
      report: {
        who: [['kraken-7', 'kraken', 'cluster', 'silent-trident'], ['actor', 'group', 'campaign', 'threat']],
        targeting: [['sector', 'vertical', 'finance', 'financial', 'banking'], ['fraud', 'campaign', 'bank', 'ransom', 'workflow', 'target']],
        ourstate: [['one host', '1 host', 'one asset', '1 asset', 'single host', 'host touched'], ['c2', 'contacted', 'exposed', 'touch', 'beacon', 'contain']],
        action: [['block', 'hunt', 'isolat', 'contain', 'retro'], ['detect', 'c2', 'rule', 'alert', 'monitor']],
        confidence: [['moderate', 'medium'], ['confidence', 'assess', 'attribut']],
        next: [['fund', 'monitor', 'decision', 'approve', 'prioritiz', 'invest', 'sustain'], ['campaign', 'ttp', 'coverage', 'detect', 'rule', 'alert']],
      },
    },
  },
]
