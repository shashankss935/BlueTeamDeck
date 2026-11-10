// ============================================================
// CyberRange SOC — Academy 4.0 quiz bank expansion · NET-401
// SERVER-SIDE ONLY — imported exclusively by the quiz grading
// API. Never import from client components: answers ship nowhere.
// Every question must be answerable from the new lesson content.
// ============================================================
import type { QuizBankEntry } from './academy-quiz-types'

/** Knowledge checks — 5 questions per new lesson, in expanded reading order. */
export const NETX_KC: QuizBankEntry[] = [
  {
    id: 'net-24',
    questions: [
      {
        q: 'Workstation WS-LAB-0413 has issued zero queries at the corporate recursive resolver since Wednesday, while flow records show a persistent TLS session to 104.16.249.36:443 carrying 41 MB over five days. Peer workstations average 900 queries per day. What is the most defensible classification?',
        options: [
          'The resolver logging pipeline has failed, since no workstation can browse without DNS',
          'The host is exfiltrating data over raw TLS and DNS behavior is irrelevant',
          'The workstation is offline and the flow record is stale',
          'Client-side DoH: the browser resolves over HTTPS straight to a public resolver, so the OS resolver and its logs never see the queries',
        ],
        answer: 3,
        explain: 'Silent DNS plus persistent TLS to a known public-resolver address is the canonical DoH shape. The browser bypasses the system resolver, so browsing continues normally while the recursive log stays empty. Verify with the resolver IP list and the JA4 fingerprint before recommending policy.',
        hint: 'Revisit the Detecting DoH when you cannot read it section: the absence of queries is itself the detection signal.',
      },
      {
        q: 'A firewall engineer proposes blocking TCP/853 at egress to eliminate encrypted DNS. Why does this stop DoT while leaving browser-default DoH fully functional?',
        options: [
          'Both protocols use 853, but browsers encrypt the port field, so only DoT is affected',
          'DoT lives on dedicated port 853, while DoH rides ordinary HTTPS on 443 where a port rule cannot separate it from any other TLS session',
          'DoH only uses UDP, and the proposed rule covers TCP',
          'Blocking 853 disables TLS entirely, which incidentally covers DoH as well',
        ],
        answer: 1,
        explain: 'DoT is trivially visible and blockable because it owns a dedicated port; DoH is DNS inside HTTPS on 443, indistinguishable from ordinary TLS flow to a port-based rule. DoH control requires resolver IP lists, fingerprint matching or a managed-resolver policy instead.',
        hint: 'Revisit the DoH and DoT: DNS wrapped in TLS section and compare the two port numbers.',
      },
      {
        q: 'After a browser update wave, thirteen workstations stop querying the internal resolver. Their new TLS sessions carry JA4 fingerprints matching the sanctioned browser build, and every destination sits on public-resolver anycast ranges. What is the correct response?',
        options: [
          'Isolate all thirteen hosts as compromised and image them overnight',
          'Policy action: pilot a managed encrypted resolver with logging, review egress blocking for unmanaged resolvers, and deploy the silent-DNS detection as a backstop',
          'Uninstall the browser from every affected workstation immediately',
          'Open a ticket with the resolver vendor to log HTTPS sessions retroactively',
        ],
        answer: 1,
        explain: 'This is a configuration shift, not an intrusion: sanctioned browser fingerprints, public-resolver destinations and onset correlated with an update wave. The middle path keeps the privacy property and the logging, and the backstop detection catches whatever the lists miss later.',
        hint: 'Revisit the Policy responses and the honest trade-off section for the three-part response.',
      },
      {
        q: 'Assume every endpoint in the estate adopts DoH tomorrow. Which evidence class still names the destinations a host visited, without any decryption?',
        options: [
          'The DNS answer section, mirrored to your resolver by the browser',
          'The SNI in each TLS ClientHello, plus destination IP, byte counts and connection timing',
          'The TLS session keys, exported by the browser on demand',
          'Nothing at all — DoH makes destination identification impossible',
        ],
        answer: 1,
        explain: 'DoH hides names from your resolver, but each outbound TLS handshake still carries SNI in the clear for now, and the flow record keeps destination IP, byte counts and timing. Destination visibility degrades; it does not vanish — until ECH changes the SNI part.',
        hint: 'Revisit the what-you-keep discussion inside the policy responses section of the lesson.',
      },
      {
        q: 'A design review proposes DNS logging only through endpoint agents on 4,000 managed laptops, skipping the resolver entirely. Which fact from the lesson kills this design?',
        options: [
          'Endpoint agents cannot parse DNS traffic at all',
          'Agent coverage is always partial — servers, IoT and unmanaged devices never appear, while the recursive resolver is the single chokepoint every query crosses',
          'Laptops do not use DNS when off the corporate network',
          'The resolver cannot export logs in any standard format',
        ],
        answer: 1,
        explain: 'The recursive resolver is the one place every name-using device crosses, which is why DNS was the best signal per byte of log. Endpoint-agent logging covers only the managed fleet and misses servers, IoT and anything unmanaged — the chokepoint property is the entire value.',
        hint: 'Revisit the Why DNS was your best signal section: one chokepoint, complete coverage.',
      },
    ],
  },
  {
    id: 'net-25',
    questions: [
      {
        q: 'At 02:31 on Saturday, the honeytoken account backup-admin — created by the deception program and used by no legitimate process since seeding — authenticates over SMB from 10.66.14.9 in the visitor wireless bridge subnet. Why does this event skip the normal triage queue?',
        options: [
          'Weekend events are always auto-escalated by the SIEM ruleset',
          'SMB authentication events are ignored by policy after midnight',
          'A canary has no legitimate users by definition, so any touch is signal with near-zero false positives, wired to a pre-written playbook',
          'The account name contains a keyword that raises severity automatically',
        ],
        answer: 2,
        explain: 'Deception inverts detection economics: because no legitimate process should ever use backup-admin, there is no benign explanation to weigh, no threshold to respect and no tuning to apply. The hit pages at high severity with the playbook attached — seconds, not a queue.',
        hint: 'Revisit the economics of fake assets section: construction, not tuning, drives the false-positive rate.',
      },
      {
        q: 'Every Tuesday the vulnerability scanner pages the SOC by enumerating every decoy share and trying every honeytoken account. What is the correct fix so the deception program survives?',
        options: [
          'Delete the canaries before the next scan window opens',
          'Disable the vulnerability scanner permanently',
          'Raise the alert threshold on canary hits until the scan stops firing',
          'Agree scanner credential and target exclusions for canary space with the vulnerability team, in writing, before the next scan',
        ],
        answer: 3,
        explain: 'The scanner is the classic quiet death of canary programs: repeated benign hits train the SOC to suppress, and suppression eventually kills the canary. The fix is exclusions agreed in writing — keeping the canaries live for attackers while invisible to the sanctioned scanner.',
        hint: 'Revisit the Pitfalls: how canary programs die section and the scanner failure mode.',
      },
      {
        q: 'A team proposes deploying a high-interaction Windows VM honeypot with real services on a dedicated segment to catch hands-on attackers. What does the interaction-depth risk dial say?',
        options: [
          'High interaction is strictly better than canaries in every dimension',
          'Realism scales the evidence but also the risk: a real machine an attacker controls can become a launchpad, so containment — segment, egress limits, data control — must scale with it',
          'Interaction depth has no bearing on risk at all',
          'High-interaction VMs cannot be attacked because they are decoys',
        ],
        answer: 1,
        explain: 'Honeypot depth is the risk dial: low-interaction responders are safe and shallow, while a high-interaction VM collects the richest evidence available but is a real system with an attacker on it. Containment — dedicated segments, egress restrictions, strict data control — must match the depth.',
        hint: 'Revisit the Honeypot depth and the risk dial section: risk scales with realism.',
      },
      {
        q: 'The NDR team reserves 10.99.0.0/16 as a decoy subnet: no assets, no live routes, no services assigned. A single packet arrives addressed to 10.99.44.9. What is the correct reading?',
        options: [
          'A routing loop artifact to be ignored, since nothing lives there',
          'The packet proves a misconfigured DHCP server somewhere',
          'Suspicious by construction — nothing legitimate puts that destination on the wire, so the packet is either probing or spoofing and earns high severity',
          'Normal background noise present on every enterprise network',
        ],
        answer: 2,
        explain: 'A decoy subnet has no legitimate users, which is the same economics as any canary: any packet addressed into it exists only because someone is probing or spoofing. That construction — not tuning — is what justifies paging on a single flow.',
        hint: 'Revisit the NDR tripwires and alert quality section: no legitimate route should exist.',
      },
      {
        q: 'Eight months after seeding a honeytoken credential, a disaster-recovery drill restores an old backup and the canary fires from the restore host. Which program artifact was missing or misused?',
        options: [
          'The canary register with seed locations and backup-exclusion documentation that would have anticipated the restore',
          'A stronger password on the honeytoken account',
          'A firewall rule blocking the DR segment from reaching the SIEM',
          'A second, identical honeytoken to absorb the hit',
        ],
        answer: 0,
        explain: 'Credential canaries leak into backups and configuration exports, and every restore then fires them. The register is the artifact that keeps this survivable: it records what was seeded where, flags the backup-leak path, and lets the drill be anticipated instead of investigated as an intrusion.',
        hint: 'Revisit the Pitfalls section: the backup leak and the forgotten canary both die by the register.',
      },
    ],
  },
  {
    id: 'net-27',
    questions: [
      {
        q: 'A crafted HTTP request sent on the loopback interface fails to fire a Suricata rule fed by a SPAN on the test VLAN. The rule later proves correct when sent across the SPAN. What did the loopback run actually test?',
        options: [
          'The rule syntax, which is all that matters for validation',
          'Nothing about the rule — the packet never crossed the capture point, so a silent result proves the sensor never saw it',
          'The SIEM ingestion pipeline end to end',
          'The fast-pattern matcher in isolation',
        ],
        answer: 1,
        explain: 'Validation only means something when the crafted traffic crosses the same capture point class production uses. Loopback traffic never reaches the SPAN, so a non-firing result is uninformative about the rule itself — the classic active-validation pitfall the lesson names first.',
        hint: 'Revisit the Replicating the attack pattern section: replay through the sensor chain, never around it.',
      },
      {
        q: 'In scapy you assemble a test packet as an IP layer with source and destination, a TCP layer with destination port and flags, and a Raw payload carrying the HTTP request line. What does this layering mirror?',
        options: [
          'The internal object model of the SIEM platform',
          'The order in which the firewall evaluates its rule base',
          'The actual encapsulation on the wire — each layer sets the header fields the sensor and the rule will parse',
          'The TLS handshake sequence',
        ],
        answer: 2,
        explain: 'scapy models packets the way the wire does: nested layers you control field by field. That is why it reproduces protocol behavior precisely — a specific flag combination, a URI with exact bytes — and why the smallest packet exercising the detection is the craft standard.',
        hint: 'Revisit the scapy: packets as layers section: nested layers like the wire itself.',
      },
      {
        q: 'You must verify how the NDR platform scores a SYN flood. Which set of constraints makes the hping3 simulation acceptable?',
        options: [
          'Run it from your desk against production targets during business hours for realism',
          'Run it at unlimited rate to guarantee the threshold trips',
          'Run it against the real attacker infrastructure to see both sides respond',
          'A change-approved window, an isolated VLAN, a rate cap sized to the detection threshold, and lab targets only',
        ],
        answer: 3,
        explain: 'Crafted traffic is indistinguishable from attack traffic downstream of your intentions, so the rails are non-negotiable: change control, isolation, rate limits, lab targets only, and never real attacker infrastructure — at that moment you become the attacker, with the legal exposure that implies.',
        hint: 'Revisit the Etiquette section: change control, isolation, rate caps, lab targets only.',
      },
      {
        q: 'A crafted flow appears in the Zeek http.log with the expected URI, and Suricata writes the alert to its event output — but nothing reaches the SIEM queue. What does the validation actually establish?',
        options: [
          'The rule is broken and must be rewritten from scratch',
          'The test traffic was malformed and both tools hallucinated it',
          'The rule and the sensor work; the pipeline between the engine and the queue is broken — a lab-caught gap that would have been an incident-time surprise',
          'The SIEM is irrelevant to detection validation',
        ],
        answer: 2,
        explain: 'Chain verification walks capture point, parser, rule and queue in order. Here the first three links passed, so the finding is the transport between engine and SIEM — exactly the class of gap that is cheap in the lab and expensive during an incident, which is why validation checks every link.',
        hint: 'Revisit the Measuring the chain and writing it down section: four links, checked in order.',
      },
      {
        q: 'Why does the validation workflow store every test pcap against the rule id it exercised, such as the /gate.php?token= samples for sid 2401201?',
        options: [
          'To comply with data-retention law for crafted packets',
          'So future rule edits can be replayed against known-good and known-benign traffic as regression tests before deploy',
          'Because pcaps cannot be regenerated with scapy after the fact',
          'To provide training material for new analysts only',
        ],
        answer: 1,
        explain: 'A banked pcap turns a rule edit into a regression test: replay the kit sample (must fire) and the benign variant (must stay silent) in minutes. Without the asset, every future edit of the rule is a craft project; with it, coverage claims become auditable.',
        hint: 'Revisit the regression-asset discussion at the end of the Measuring the chain section.',
      },
    ],
  },
  {
    id: 'net-26',
    questions: [
      {
        q: 'At the Lyon office the WLC lists 16 BSSIDs broadcasting CORP-SECURE, but the authorized inventory holds 15 radios, all with the corporate OUI 00:1a:2b. The extra radio uses OUI 9c:3d:cf on channel 44 with no change ticket. What identifies the radio you must investigate?',
        options: [
          'The SSID, since CORP-SECURE appearing anywhere means corporate ownership',
          'The channel number, which is unique per access point',
          'The BSSID checked against the authorized inventory — SSID is a name shared by every legitimate radio and is never identity',
          'The signal strength alone, which maps directly to a street address',
        ],
        answer: 2,
        explain: 'One SSID legitimately spans dozens of BSSIDs across a building, so the SSID cannot identify a transmitter. The BSSID is the radio identity, and the authorized-AP inventory is the baseline it joins against — the consumer OUI and missing change ticket complete the rogue classification.',
        hint: 'Revisit the Rogue AP detection section: inventory plus signal, never the name.',
      },
      {
        q: 'At 13:52 a burst of 41 disassociation frames with reason code 7, spoofed from legitimate BSSIDs, hits west-wing clients. At 13:54 a new BSSID appears with the same SSID and the strongest local signal. What is the engineered purpose of the burst?',
        options: [
          'A routine controller firmware update redistributing clients',
          'Band steering moving clients to the less crowded 5 GHz radios',
          'Random client behavior with no security meaning',
          'Knock victims off the legitimate APs so their next automatic scan associates to the evil twin answering first and strongest',
        ],
        answer: 3,
        explain: 'The precursor burst is the evil-twin signature: unauthenticated deauth frames knock clients off, and the rescan that follows associates them to the attacker radio with the stronger signal. The two events minutes apart belong in one ticket — the sequence is the evidence of intent.',
        hint: 'Revisit the Deauth floods and association anomalies section: the burst precedes the switch.',
      },
      {
        q: 'Two clients associated to a rogue AP hold addresses in 192.168.137.0/24, and corporate egress logs show nothing from either machine since 09:14. What does the empty egress log actually prove?',
        options: [
          'The clients stopped communicating entirely',
          'The clients are talking to the internal network only',
          'Nothing — the rogue runs its own DHCP and NATs victims through an attacker-controlled uplink your firewall never sees',
          'The firewall logging pipeline has failed',
        ],
        answer: 2,
        explain: 'Clients on an evil twin get addresses from the rogue DHCP and exit through the attacker uplink, bypassing every corporate egress control. Absence of egress evidence is a property of the attack, not a finding about the clients — the live surface is the identity system watching for harvested credentials.',
        hint: 'Revisit the evil twin and captive-portal harvest section: consumer IP pools and the invisible uplink.',
      },
      {
        q: 'WIDS sensors report a rogue BSSID at RSSI -42 dBm at W-West-2, -58 dBm at W-West-1 and -77 dBm at W-West-3. What can the SOC legitimately conclude and deliver?',
        options: [
          'The exact room, desk and serial number of the rogue device',
          'A search zone near W-West-2, with tolerance stated, plus the evidence package and the dispatch of a physical sweep',
          'The identity of the person who deployed the radio',
          'Nothing — RSSI cannot be interpreted without lab calibration',
        ],
        answer: 1,
        explain: 'Triangulation with three RSSI readings narrows the transmitter to a search zone — strongest reading plus falloff gradient — and an honest localization states its tolerance because walls and bodies bend signal. The SOC localizes and documents; the physical sweep belongs to facilities.',
        hint: 'Revisit the Rogue AP detection section and the division-of-labor discussion at the end of the lesson.',
      },
      {
        q: 'A travel router is plugged into a live conference-room Ethernet port and broadcasts the corporate SSID. What is the fastest path to the physical jack it occupies?',
        options: [
          'Drive to the site with a spectrum analyzer and walk the floors',
          'Trace the bridge MAC through the switch CAM tables to the physical port, then dispatch the local contact',
          'Query the WLC for the AP group membership of the SSID',
          'Wait for a client complaint and follow the user to the room',
        ],
        answer: 1,
        explain: 'A rogue AP on a wired port is a wired intrusion problem wearing radios: the bridge MAC of the travel router appears in the switch CAM tables, which name the exact physical port. RF hunting finds the signal; the CAM trace finds the jack — minutes instead of an afternoon.',
        hint: 'Revisit the hotspots and travel-router discussion in the final section: CAM tables, not spectrum.',
      },
    ],
  },
  {
    id: 'net-21',
    questions: [
      {
        q: 'A rule author fixes a false positive by editing the content match of a production rule but leaves the revision field unchanged. Some sensors keep running the old behavior. Why?',
        options: [
          'The rule file was corrupted during transfer to those sensors',
          'Engines cache rules by sid and use rev to detect changes — an edit without a rev bump can leave the old bytes running while the fix is believed live',
          'Suricata rules cannot be edited after loading without a restart',
          'The SIEM rejected the new alert format on those sensors',
        ],
        answer: 1,
        explain: 'The sid is the rule identity and rev is the change counter engines use to reload. Editing content without bumping rev is the classic deployment illusion: the file changed, the running rule did not. Rev discipline — bump on every edit — is rule hygiene lesson one.',
        hint: 'Revisit the Rule sets, sids and hygiene section: sid is identity, rev is the change counter.',
      },
      {
        q: 'You need a Suricata rule that alerts on the URI path /k/gate2step/ regardless of which host serves it. Which rule element scopes the content match to the decoded request path?',
        options: [
          'The http_uri sticky buffer, which matches against the normalized URI rather than raw payload bytes',
          'A leading wildcard in the content value',
          'The msg field, which filters by alert text',
          'The rev counter, which selects the traffic class',
        ],
        answer: 0,
        explain: 'Sticky buffers scope matches: http_uri inspects the decoded, normalized request path, so encoding tricks on the wire do not evade the match and unrelated payload bytes cannot trip it. Raw payload content inspects everything, which is why buffer choice is both a precision and a performance decision.',
        hint: 'Revisit the Writing your first rule section: normalized buffers over raw payload.',
      },
      {
        q: 'After a rule pack update, sensor CPU doubles. The expensive rule has one content value beginning with a wildcard and an unanchored pcre. What is the core problem?',
        options: [
          'The msg string is too long for the engine to parse efficiently',
          'There are too many rules in the pack overall for the hardware',
          'A content value that starts with a wildcard cannot be fast-pattern indexed, and an unanchored regex runs on packets that matched nothing cheap first — forcing byte-by-byte scans',
          'The rule uses the wrong sid range for its protocol family',
        ],
        answer: 2,
        explain: 'The fast-pattern pre-filter lives on indexable strings: a leading wildcard defeats indexing, and pcre without a preceding content gate runs on everything. The fixes are ordered: put the longest-rarest indexable content first, scope matches to specific buffers, and anchor any regex behind a cheap match.',
        hint: 'Revisit the Rule performance section: the pre-filter needs indexable, longest-rarest content.',
      },
      {
        q: 'A phishing-kit rule is ready on day one and an IPS sits inline at the egress. Why does the rule still ship in IDS mode first?',
        options: [
          'IDS mode parses more protocols than IPS mode on most engines',
          'Drop decisions need clean rules: a false positive in alert mode is noise, the same false positive in drop mode is a self-inflicted outage, so rules prove themselves before promotion',
          'The IPS license does not cover new local sids',
          'IDS mode rules load faster during business hours',
        ],
        answer: 1,
        explain: 'The placement difference decides the risk: a passive sensor that misses costs evidence, an inline sensor that drops in error costs availability. Rules earn the drop action with false-positive history measured in alert mode — the promotion is a decision with evidence, never a default.',
        hint: 'Revisit the IDS versus IPS section: the failure modes are silence versus outage.',
      },
      {
        q: 'The status-board SaaS serves /k/gate-report and trips the phishing-kit rule that matches content /k/gate. What is the correct rule-layer fix?',
        options: [
          'Delete the rule and rely on the proxy block alone',
          'Constrain the rule with the kit host in http_header alongside the URI match, bump rev, and document the exception with the ticket reference',
          'Suppress every alert on port 80 for a week and revisit',
          'Rewrite the rule entirely in pcre to make it stricter',
        ],
        answer: 1,
        explain: 'Host and URI are one fact split across two buffers: adding the kit domain to the host match makes the SaaS traffic — different host — ineligible, and the revision trail records why the constraint exists. Deleting or blanket-suppressing removes coverage; the documented revision keeps it and makes it auditable.',
        hint: 'Revisit the Testing, false positives section and the worked investigation: one fact, two buffers.',
      },
    ],
  },
  {
    id: 'net-22',
    questions: [
      {
        q: 'After a browser update, every Chrome in the estate presents a new JA3 hash, breaking fingerprint-based detections overnight. What property of JA4 prevents this failure mode?',
        options: [
          'JA4 hashes the payload bytes instead of the handshake fields',
          'JA4 only works on TLS 1.2 sessions, which browsers no longer change',
          'JA4 is encrypted end to end, so updates cannot alter it',
          'JA4 computes its hashes over sorted values, so field reordering does not change the fingerprint, and its readable first segment survives updates gracefully',
        ],
        answer: 3,
        explain: 'JA3 hashed the ClientHello fields in the order sent, so any browser reordering changed every fingerprint at once. JA4 sorts before hashing — order-stable — and leads with a readable segment (transport, version, SNI presence, counts, ALPN) that degrades gracefully instead of churning.',
        hint: 'Revisit the JA4+ improvements section: sorted values and the readable first segment.',
      },
      {
        q: 'A finance workstation beacons to a rare SNI, and its JA4 matches neither sanctioned Chrome-family baseline value; your mapping table names it the Python urllib3 stack, the same fingerprint as a confirmed implant from March. What does the fingerprint establish?',
        options: [
          'The exact malware family and the campaign attribution',
          'That the workstation is running a Python-based TLS client — a software classification that gains weight only in conjunction with rarity and behavior',
          'That the traffic is definitely benign automation',
          'The process ID that owns the socket on the workstation',
        ],
        answer: 1,
        explain: 'A fingerprint names a software stack, never a malware family: the same Python stack powers a hundred legitimate scripts. The evidential value arrives in conjunction — non-baseline fingerprint, rare destination, regular flow — and the process question always belongs to endpoint correlation.',
        hint: 'Revisit the What fingerprints buy you section: classification, clustering, baselining.',
      },
      {
        q: 'Zeek ssl.log shows empty certificate fields for a TLS 1.3 session to a new destination. What is the correct technical reading?',
        options: [
          'The sensor failed to parse the handshake and must be restarted',
          'Protocol behavior: TLS 1.3 encrypts the server certificate during the handshake, so expect certificate data only from 1.2 sessions, decryption points or transparency sources',
          'The destination refused to present a certificate, which is an incident',
          'Empty fields indicate the session used DoH',
        ],
        answer: 1,
        explain: 'In TLS 1.3 everything after the ServerHello — including the certificate — is encrypted, so a passive sensor legitimately sees none of it. Treating the empty fields as a logging gap or an anomaly wastes an afternoon; knowing which fields exist per version is the discipline.',
        hint: 'Revisit the What the TLS handshake still shows section: version decides certificate visibility.',
      },
      {
        q: 'A session to a public destination presents a self-signed certificate, visible because the session negotiated TLS 1.2, while the estate baseline is clean. How should this be handled?',
        options: [
          'Ignore it — self-signed certificates are common on public services',
          'Close it as a scanner artifact since scanners always see self-signed certificates',
          'Escalate as an anomaly worth alerting on: no legitimate public service presents a self-signed certificate to clients, making this near-proof of interception or malice where visible',
          'Wait for a second occurrence before recording anything',
        ],
        answer: 2,
        explain: 'A self-signed certificate on a public destination is one of the strongest TLS anomalies precisely because legitimate services do not do it — visible whenever the session is 1.2 or you hold a decryption point. It belongs in the anomaly menu with severity coming from conjunction.',
        hint: 'Revisit the TLS anomalies worth alerting on section: the menu and its calibration.',
      },
      {
        q: 'With Encrypted Client Hello deployed by major browsers, what does the outer ClientHello still expose to a passive sensor?',
        options: [
          'Nothing — ECH encrypts the entire handshake including the fingerprint',
          'Only the payload bytes, which were already encrypted before ECH',
          'The cover domain, destination IP, timing, byte counts and the client fingerprint — the true SNI is what disappears',
          'The full certificate chain of the real destination',
        ],
        answer: 2,
        explain: 'ECH encrypts the SNI under a cover domain in the outer ClientHello; destination IP, timing, byte counts and fingerprint material remain on the wire. It is a visibility cliff for hostnames specifically, not a blackout — and the mitigations are architectural: sanctioned decryption points and managed clients.',
        hint: 'Revisit the ECH discussion in the final section: the cliff is for hostnames, not everything.',
      },
    ],
  },
  {
    id: 'net-23',
    questions: [
      {
        q: 'A 10 Gbps internet chokepoint produces roughly ten terabytes of pcap per day but only a few gigabytes of Zeek conn logs. What retention architecture does this economics dictate?',
        options: [
          'Full pcap everywhere for a year, since disk is cheap at cloud scale',
          'Keep flow metadata essentially forever (90 days minimum) and pcap in rolling windows sized to the signals that need payload',
          'Keep neither — rely on endpoint logs exclusively for investigations',
          'Alternate daily between pcap retention and metadata retention',
        ],
        answer: 1,
        explain: 'Flow records cost hundreds of bytes per conversation; full capture costs terabytes per day at chokepoint rates. The architecture follows: metadata at long retention answers who-talked-to-whom, and short-window pcap answers what-was-said for targets worth the cost.',
        hint: 'Revisit the Metadata forever, pcap minutes section: the cost ratio decides everything.',
      },
      {
        q: 'A hunt needs the certificate issuer and SAN list for a TLS session from 30 days ago; the session negotiated TLS 1.2. Which Zeek log answers directly?',
        options: [
          'conn.log, which stores certificate chains for all sessions',
          'dns.log, since certificates are validated through DNS',
          'files.log, because certificates are transferred files',
          'ssl.log, which carries TLS session metadata including certificate fields where the protocol exposes them',
        ],
        answer: 3,
        explain: 'ssl.log is one row per TLS session with version, SNI and — where visible, as in 1.2 — certificate details. The 1.2 detail matters: a 1.3 session of the same age would legitimately show empty certificate fields. Knowing which log answers which question is the flow-hunting vocabulary.',
        hint: 'Revisit the Zeek log families section and its table: each family answers one question fast.',
      },
      {
        q: 'Host A connects every 60.000 seconds exactly to the sanctioned NTP server. Host B connects every 44.8 minutes with 2.1 minutes of jitter for nine days to an unsanctioned hosting ASN, byte counts consistent within a few percent. Which does long-tail beacon scoring flag, and why?',
        options: [
          'Host A, because exact periodicity is the strongest beacon indicator',
          'Both equally — periodicity is periodicity regardless of destination',
          'Neither — nine days is too short a window to score anything',
          'Host B — consistency of interval and length over a long window, plus destination rarity, beats raw periodicity, which NTP and monitoring satisfy trivially',
        ],
        answer: 3,
        explain: 'The scoring insight: real beacons are consistent, not exact — jitter comes from sleeps and networks — and perfectly periodic traffic is everywhere (NTP, polls, keepalives). Host B combines tight interval spread, consistent byte counts, a long tail of samples and a rare destination: the full conjunction.',
        hint: 'Revisit the Long-tail beacon scoring section: consistency beats exactness.',
      },
      {
        q: 'A 30-day uconn matrix shows the pair SRV-BUILD-02 to 198.51.100.77:443 present on 21 of 30 days at roughly 45-minute intervals with consistent small byte counts. What is the honest reading of a long-duration uconn like this?',
        options: [
          'Definitely an idle TCP session — servers hold connections open for months',
          'Definitely malware — no legitimate server behaves this way',
          'Either a tunnel, an idle session or a beacon; the discriminator is the byte-count trend — a session that moves the same few KB on a schedule is alive, one that never transfers data is idle',
          'A uconn cannot span multiple days by definition',
        ],
        answer: 2,
        explain: 'A unique connection pair persisting for weeks is interesting precisely because three explanations exist: tunnel, idle keepalive, or beacon. The byte-count trend over the window separates alive from idle, and the schedule regularity separates beacon from tunnel — flow data answers all three discriminators.',
        hint: 'Revisit the Hunt patterns at flow scale section: the uconn trio and the byte trend.',
      },
      {
        q: 'Flow analysis flags a host with low-jitter periodic connections every 45 minutes, but you need the request shape to open the incident. Rolling pcap at the chokepoint retains 48 hours. What is the correct escalation?',
        options: [
          'Request a budget increase and wait for the new storage to arrive',
          'Declare the case unprovable without historical pcap and close it',
          'Use the beacon interval to schedule a targeted capture of the next sample, then pull exactly that conversation',
          'Capture all traffic from the entire subnet for the next week',
        ],
        answer: 2,
        explain: 'The beacon schedule is that predictable, which turns short pcap retention from a blocker into a scheduling problem: wait for the next interval, capture the one conversation, confirm the payload shape. Flow finds it, pcap proves it — targeted, not indiscriminate.',
        hint: 'Revisit the Storage patterns and the escalation decision section: flow finds it, pcap proves it.',
      },
    ],
  },
  {
    id: 'net-28',
    questions: [
      {
        q: 'CORE-SENSOR-01 has produced zero alerts since Friday 22:47, while neighboring CORE-SENSOR-02 reports its normal 1,200 events per hour. No page fired, because the alerting system pages on alerts, never on their absence. What is the correct interpretation of the silence?',
        options: [
          'The network is genuinely calm — enjoy the quiet shift',
          'The SIEM is filtering duplicates correctly at last',
          'Attackers stopped targeting that segment, which is good news',
          'A sensor that goes quiet is more likely broken than the network is calm — silence is a health signal, and the sensor needs a health check now',
        ],
        answer: 3,
        explain: 'The forgotten-sensor failure mode is only fatal when nobody notices the quiet: alerting systems page on events, never on their absence, so a dead sensor is invisible from inside the platform. Event-rate floors per sensor convert silence into a page the hour it starts.',
        hint: 'Revisit the forgotten-sensor failure mode section: quiet is a symptom, not comfort.',
      },
      {
        q: 'A sensor shows 4.7 seconds of NTP offset against the estate reference. Why is this treated as seriously as disk pressure?',
        options: [
          'NTP traffic consumes the same bandwidth as pcap capture',
          'It only affects logs older than 90 days, which nobody queries',
          'The offset is a symptom of the sensor being compromised',
          'Clock skew silently ruins correlation: the firewall row and the Zeek row for the same session sit seconds apart, and every tight-window join returns half the truth',
        ],
        answer: 3,
        explain: 'A drifting sensor writes timestamps that join nothing: cross-telemetry correlation with tight windows silently fails, and nobody gets an error — just absent evidence. Watch NTP offset like disk, and annotate any surviving logs from an affected window with the drift.',
        hint: 'Revisit the Sensor health metrics section: the subtle one is time.',
      },
      {
        q: 'After a Thursday change doubled pcap retention without disk growth, kernel drop counters climbed from 0.4 percent to 71 percent by Tuesday, with the capture ring at 100 percent and rotation stalled. What happened?',
        options: [
          'The engine was upgraded and needs a new license tier',
          'A distributed denial-of-service attack saturated the sensor',
          'The NIC failed and reported drops as a side effect',
          'A capacity-driven capture failure: rotation fell behind on the full disk, the ring backed up behind the stalled pipeline, and the engine kept running while dropping most packets',
        ],
        answer: 3,
        explain: 'The classic silent killer: disk pressure stalls rotation, the ring saturates behind it, drops climb — and the sensor stays up, looking alive while seeing a fraction of the traffic. The fix is ordered recovery plus end-to-end validation, and the prevention is capacity math attached to every retention change.',
        hint: 'Revisit the Sensor health metrics section and the worked investigation: disk, ring, drops — one chain.',
      },
      {
        q: 'An analyst suppresses a false-positive alert family caused by a scanning appliance, with no expiry date on the suppression. What does the lesson say this becomes?',
        options: [
          'A best practice worth documenting for the whole team',
          'A temporary measure the SIEM will auto-expire safely',
          'A required step in sensor hardening',
          'A suppression without expiry is a detection you deleted with extra steps — the day it would have mattered, nothing fires and nobody remembers why',
        ],
        answer: 3,
        explain: 'Suppression lists must carry expiry dates and documented reasons, reviewed on the weekly cadence. Permanent suppression is indistinguishable from deleting the detection, except it keeps a badge that says coverage exists — which is worse than honest deletion.',
        hint: 'Revisit the alert-quality program section: every suppression gets a reason and a clock.',
      },
      {
        q: 'Leadership asks for NDR return on investment measured in alerts generated per day. What is the honest counter-proposal?',
        options: [
          'Alerts per day is correct — more alerts means more value delivered',
          'Measure analyst satisfaction with the dashboard instead',
          'Measure sensor uptime only, since that is easy to report',
          'Measure detections that led to confirmed incidents — the number of times NDR evidence appeared in a real incident timeline, since alert counts measure noise, not value',
        ],
        answer: 3,
        explain: 'A sensor producing ten thousand alerts and zero incident contributions is a cost center with a dashboard. The defensible metric is the detections-to-incidents ledger, reviewed quarterly: it defends the budget with evidence and forces the alert-quality program to optimize for truth rather than volume.',
        hint: 'Revisit the measuring-NDR-value discussion in the final section: the ledger, not the counter.',
      },
    ],
  },
]

/** Module assessments — 5 questions per new module, scenario-based, spanning the module. */
export const NETX_REWIND: QuizBankEntry[] = [
  {
    id: 'net401-m10',
    questions: [
      {
        q: 'At the Porto branch, users on FLOOR3-WIFI report the network suddenly asking for a username and password in a browser page. The SSID has used certificate-based 802.1X for four years and has never shown a portal. What is the most likely explanation?',
        options: [
          'The certificate authority expired and the controller fell back to a password prompt',
          'A rogue DHCP server is redirecting users to a printer admin page',
          'An evil twin access point with a stronger local signal is serving a fake captive portal to harvest credentials',
          'Users connected to the guest SSID by mistake, which always shows a portal',
        ],
        answer: 2,
        explain: 'A portal appearing on an SSID that never had one is the canonical evil-twin tell: the attacker radio answers with stronger signal, runs its own DHCP and gateway, and presents a fake corporate login. Confirm with the controller — an unknown BSSID broadcasting the same SSID, strongest where the complaints cluster.',
        hint: 'Revisit the evil twin and captive-portal harvest section of the wireless lesson.',
      },
      {
        q: 'A WIDS operator proposes enabling automatic WIPS containment — deauthing every client of any rogue AP the moment it appears. Which risk does the lesson flag about this approach?',
        options: [
          'Containment requires a separate license per radio in most vendors',
          'Deauthing a rogue whose BSSID is spoofed from your own AP takes down your own clients, deauthing a neighboring business radio is a liability, and containment destroys hardware evidence before the sweep',
          'WIPS containment only works on 2.4 GHz channels',
          'The operator lacks permission to change channel assignments',
        ],
        answer: 1,
        explain: 'Containment is not free: spoofed BSSIDs make the deauth target ambiguous, neighbors create legal exposure, and the physical evidence — photographs, the device itself — is best collected before anyone tears the radio down. The SOC localizes and documents; facilities sweeps.',
        hint: 'Revisit the WIDS and WIPS material in the final wireless section: containment is not free.',
      },
      {
        q: 'A client MAC is simultaneously associated to access points on the second floor and the seventh floor of the same building, in radio terms far beyond coverage overlap. What is the strongest hypothesis?',
        options: [
          'Normal roaming behavior during a long video call',
          'The building has unusually strong RF coverage from a new antenna',
          'The APs are misreporting because of a firmware bug',
          'Cloned hardware or a replayed credential — physically impossible association patterns are association anomalies that demand investigation',
        ],
        answer: 3,
        explain: 'One radio cannot be two places at once: simultaneous associations at impossible distances point to a cloned MAC, a stolen credential on copied hardware, or a tool replaying association frames. Association anomalies — impossible locations, impossible flapping speeds — are scoping questions, not noise.',
        hint: 'Revisit the association anomalies discussion in the deauth section of the wireless lesson.',
      },
      {
        q: 'During a demo, an engineer bridges the corporate SSID on a laptop to a phone hotspot, letting two unmanaged tablets reach internal web apps through the bridge. What monitoring gap does this create?',
        options: [
          'None — the tablets use the same corporate SSID through the laptop',
          'The gap is RF-only: the tablets interfere with channel 36',
          'It only affects printing, which uses a different protocol',
          'Unmanaged devices reach corporate resources through an authorized machine, and their traffic exits where corporate egress controls and DNS logging never see it',
        ],
        answer: 3,
        explain: 'The hotspot bridge turns one authorized laptop into an unauthorized gateway: devices behind it inherit its access while their traffic NATs through a consumer path your controls never inspect. It is a policy violation on the bridge host first, detectable in NDR as corporate resources reached from the bridged path.',
        hint: 'Revisit the employee hotspot and bridge leak discussion in the wireless lesson final section.',
      },
      {
        q: 'An hour after an evil-twin portal report, identity logs show the harvested SSO credential authenticating successfully from an IP in another country. Where does wireless sit in this incident?',
        options: [
          'It is irrelevant now that the credential is compromised',
          'Wireless was the initial-access vector — the evil twin was credential access, so the response is credential reset plus hunting reuse, with the wireless evidence package documenting how the credential left',
          'The foreign authentication proves the portal was legitimate after all',
          'The SOC should focus only on the foreign IP and drop the wireless investigation',
        ],
        answer: 1,
        explain: 'When wireless is the initial-access vector, the evil twin was the credential-access stage: the radio attack harvested the secret, and the identity system watched it leave. The evidence package — BSSID, timeline, affected clients — documents the how, while the response pivots to resets and reuse hunting.',
        hint: 'Revisit the initial-access framing in the final section of the wireless lesson.',
      },
    ],
  },
  {
    id: 'net401-m11',
    questions: [
      {
        q: 'A detection engineer edits a production rule and replays the banked test pcaps: the kit sample that always fired now stays silent. Before any deploy decision, what has the replay accomplished?',
        options: [
          'Nothing — pcaps are only useful for initial rule creation',
          'It proved the pcaps were corrupted and need recapture',
          'It proved the rule is now perfect and needs no further testing',
          'A regression was caught in the lab: the edit broke coverage that previously fired, which is exactly the value of storing test pcaps against rule ids',
        ],
        answer: 3,
        explain: 'Banked pcaps make every rule edit a regression test: the known-malicious sample must keep firing and the known-benign variants must stay silent. Catching a silent coverage loss before deploy is the difference between a revision note and an incident retrospective.',
        hint: 'Revisit the regression-asset discussion in the measuring-the-chain section of the crafting lesson.',
      },
      {
        q: 'A validation request reaches change control: scapy traffic toward a lab web server and an hping3 SYN flood at 50 packets per second. Which elements must the approval contain to pass the etiquette bar?',
        options: [
          'A rough traffic sample and a verbal go-ahead from a colleague',
          'Only the start time — the content is harmless so no other control applies',
          'The engineer name and the tool versions, nothing more',
          'The isolated VLAN and test targets, the rate cap sized to the threshold, the tagged source or User-Agent marker, the time window and the rollback',
        ],
        answer: 3,
        explain: 'Crafted traffic is indistinguishable from attack traffic downstream of intentions, so the approval carries the rails: isolation, rate caps, test targets only, a recognizable marker so stray packets grep out of any log, a window and a rollback. Never production targets, never real attacker infrastructure.',
        hint: 'Revisit the Etiquette section of the crafting lesson: the non-negotiable rule set.',
      },
      {
        q: 'During an approved window, hping3 sends SYN packets at 50 per second to a lab web server, and the connection attempts are never completed. What should the NDR flow records show for the test window?',
        options: [
          'Normal completed browsing sessions indistinguishable from users',
          'Only DNS queries, since hping3 resolves names before sending',
          'Zero records — hping3 traffic is invisible to flow collectors',
          'Half-open connections from one source to one destination port — SYN without completion in the flow history, the pattern the flood detection is supposed to score',
        ],
        answer: 3,
        explain: 'A rate-capped SYN flood produces exactly the signature the detection keys on: half-open connections, single source, single destination port, SYN flags without handshake completion in the history. Verifying that the flow records and the score respond is the point of the exercise.',
        hint: 'Revisit the hping3 section of the crafting lesson: the flow signature of a capped SYN flood.',
      },
      {
        q: 'Your manager asks what the validation report for sid 2401201 must contain. Which structure matches the lesson standard?',
        options: [
          'A screenshot of the alert and a verbal confirmation that it fired',
          'Four parts: setup (topology, versions, ticket), traffic sent (what, rate, source), observed (each chain stage with timestamps), and verdict including what remains untested',
          'Only the verdict — details would slow the review cycle',
          'The rule source code and nothing else',
        ],
        answer: 1,
        explain: 'The report is four paragraphs: setup, traffic, observed and verdict. Each chain stage gets a timestamp so the claim can be re-audited, and the verdict names the untested cases — fragments, encodings, load — rather than implying completeness. That is what makes a coverage claim auditable.',
        hint: 'Revisit the measuring-the-chain section: four paragraphs, timestamps, named unknowns.',
      },
      {
        q: 'A purple-loop exercise for network content concludes: the sensor saw the packet, Zeek parsed the URI, the rule fired, and the alert reached the SIEM queue with field mapping intact. What has been proven?',
        options: [
          'Only that the rule syntax is valid',
          'That the SIEM can ingest arbitrary data formats',
          'That the network is now immune to the attack pattern',
          'The detection works end to end as a chain — every link from capture point to queue verified with evidence, which is the only honest meaning of the rule works',
        ],
        answer: 3,
        explain: 'A rule is one link in a chain: capture point, parser, engine, transport, queue. Validating the full chain with timestamps is what converts a signature with good syntax into coverage with evidence — and each unverified link is named as an open item instead of assumed.',
        hint: 'Revisit the measuring-the-chain section: a fired rule is one link, not the chain.',
      },
    ],
  },
  {
    id: 'net401-m12',
    questions: [
      {
        q: 'Workstation OSA-WS-2214 in Osaka carries 40 MB of TLS to a single external IP over four days with zero internal resolver queries, and the IP is not on any maintained DoH resolver list. Which signal still generalizes to catch it?',
        options: [
          'None — without a list hit there is no detection possible',
          'The anomaly shape: persistent outbound TLS with silent DNS from the same host needs no list, because the absence of queries is the tell',
          'Blocking port 853 at egress would have prevented this outright',
          'The workstation MAC address will appear on a public blocklist eventually',
        ],
        answer: 1,
        explain: 'The list-based signals age and miss new resolvers, but the shape-based signal needs no list at all: a host that browses successfully while its resolver sees nothing is resolving somewhere else. Silent DNS plus persistent TLS is the generalizable DoH detection, and it catches future resolvers too.',
        hint: 'Revisit the detecting-DoH section: the third signal needs no list.',
      },
      {
        q: 'After blocking the public-resolver IP list at egress, a SaaS the finance team depends on goes down for an hour. What is the most likely technical cause?',
        options: [
          'The SaaS was actually a DoH resolver in disguise',
          'DNS for the SaaS failed because port 853 was also blocked by the same rule',
          'The blocklist operation was reverted automatically by the firewall',
          'The SaaS rides the same CDN anycast space as a public DoH resolver, so the block hit shared infrastructure — the CDN-overlap check the lesson requires before any block was skipped',
        ],
        answer: 3,
        explain: 'Several major resolvers ride CDNs businesses depend on, which is why the lesson prices egress blocking honestly: check CDN overlap before every block, and treat the lists as drifting data on a refresh schedule. The middle path — a managed encrypted resolver with logging — avoids the whack-a-mole entirely.',
        hint: 'Revisit the policy responses section: the CDN-overlap trap on blocklists.',
      },
      {
        q: 'Leadership asks why the SOC runs a managed DoH resolver instead of just blocking encrypted DNS everywhere. What does the managed path preserve that blocking cannot?',
        options: [
          'It makes the resolver faster than the public alternatives',
          'It removes the need for any DNS logging at all',
          'It eliminates all TLS traffic from the corporate network',
          'Both properties at once: clients keep the encrypted, tamper-resistant path they want, while the SOC keeps the query logging the recursive resolver always provided',
        ],
        answer: 3,
        explain: 'The middle path is the honest answer to the trade-off: the privacy property survives (queries encrypted end to end to a resolver the enterprise runs) and the visibility property survives (that resolver logs). Blocking fights the browser default forever and keeps only visibility.',
        hint: 'Revisit the honest trade-off discussion in the DoH policy section.',
      },
      {
        q: 'A junior analyst asks why a canary hit pages at high severity with no corroboration while a generic lateral-movement alert needs thresholds and tuning. What is the precise answer?',
        options: [
          'Canary alerts are newer technology with better detection engines',
          'The generic alert fires on any service authentication from a guest subnet, including the visiting consultant, so it needs thresholds; the canary has no legitimate users by construction, so any touch is signal — the false-positive difference is architectural',
          'Canary hits contain malware signatures that guarantee severity',
          'It is a legacy convention with no technical basis',
        ],
        answer: 1,
        explain: 'The economics: a threshold rule separates legitimate from malicious traffic that look alike, so it pays in false positives; a canary is built so no legitimate process touches it, making the near-zero rate a property of construction. That is what buys instant severity and a pre-written playbook.',
        hint: 'Revisit the economics of fake assets section of the deception lesson.',
      },
      {
        q: 'The backup-admin honeytoken fires at 02:31 Saturday. Which artifact lets investigators narrow where the credential was harvested from an open question to a two-item list?',
        options: [
          'The firewall rule base export',
          'The certificate transparency log for the domain',
          'The WLC controller syslog from the visitor segment',
          'The canary register recording the exact seed locations for the credential',
        ],
        answer: 3,
        explain: 'The register is the deception artifact that turns a firing into a lead: it records what was seeded where — in the worked case, a decoy config file and a wiki page — so the harvest-origin hunt starts with two suspects instead of the whole estate. Unregistered seeding forfeits that narrowing.',
        hint: 'Revisit the worked investigation and the pitfalls section of the deception lesson: the register.',
      },
    ],
  },
  {
    id: 'net401-m13',
    questions: [
      {
        q: 'A junior rule author asks which field makes their new alert findable in the SIEM and citable in tickets. What is the answer from rule anatomy?',
        options: [
          'The rev counter, which is indexed by the SIEM for search',
          'The msg string, which carries the human-readable reference — kit name, ticket, analyst handle — into the alert queue',
          'The fast-pattern annotation on the content match',
          'The sticky buffer name used by the rule',
        ],
        answer: 1,
        explain: 'msg is the human string that reaches the queue: naming the kit, the ticket and the author makes the alert self-explanatory months later. sid is the identity engines cache on and rev is the change counter — all three belong in every rule, but only msg answers the findable question.',
        hint: 'Revisit the rule anatomy section and its table in the IDS lesson: msg, sid, rev.',
      },
      {
        q: 'Two rules match the same traffic. Rule one puts its longest, rarest content first in a specific sticky buffer with no leading wildcard. Rule two leads with a short common string and a wildcard. Which performs better and why?',
        options: [
          'Rule two, because short strings are cheaper to compare',
          'They perform identically — the engine reorders all rules internally',
          'Rule two, because wildcards allow more matches per packet',
          'Rule one — the fast-pattern pre-filter indexes on the longest indexable discriminator, so the rare long content eliminates most traffic earliest while the wildcard in rule two cannot be indexed at all',
        ],
        answer: 3,
        explain: 'Performance lives in the pre-filter: the longest indexable content is the best discriminator, and a specific buffer means the match only inspects that field. A leading wildcard defeats indexing and forces byte-by-byte scans — the silent performance killer that doubles sensor CPU.',
        hint: 'Revisit the rule performance section: longest-rarest first, no leading wildcards.',
      },
      {
        q: 'You read the JA4 fingerprint t13d1516h2 from a hunt hit. Before any lookup table, what do the readable segments already tell you?',
        options: [
          'The payload was 13 bytes long across 2 connections',
          'The client used UDP on port 13 with 15 retries',
          'It is an opaque hash that cannot be interpreted without the full mapping database',
          'TCP transport, TLS 1.3, SNI present, 15 cipher suites, 16 extensions, ALPN h2 — the shape of the client, readable without any table',
        ],
        answer: 3,
        explain: 'The readable first segment is the JA4 design win: transport, version, SNI presence, cipher count, extension count and ALPN decode directly, so you can eyeball whether a client is a modern browser shape or something odd before touching a mapping. The hashes that follow carry the precise identity.',
        hint: 'Revisit the JA4+ section: read the first segment like a sentence.',
      },
      {
        q: 'A session combines: rare SNI (one workstation in the estate), a JA4 outside the sanctioned browser baseline matching a known scripting toolkit, TLS 1.2 against a 1.3 estate, and an 11-day-old 90-day certificate. Why is the conjunction the verdict and not any single fact?',
        options: [
          'Any one of the four alone would convict, so the conjunction is redundant',
          'The conjunction only matters if a threat intel feed confirms the domain first',
          'Each fact has an innocent explanation alone — new SaaS appears, legitimate scripts use the same stack, old TLS persists, honest services pull short-lived certificates — but together they support implant C2 at high confidence without decryption',
          'The certificate age alone is considered proof of malice',
        ],
        answer: 2,
        explain: 'This is the calibration lesson of encrypted traffic analysis: single anomalies are weak because each has benign doppelgangers, and severity comes from how many independent weak signals stack. The conjunction supports a high-confidence classification while honestly naming what it cannot establish — process, payload, operator.',
        hint: 'Revisit the TLS anomalies section and the worked investigation: conjunctions page, singles feed hunts.',
      },
      {
        q: 'A rule fires 200 times per hour on a chatty monitoring appliance that legitimately triggers the content match. Which rule-layer tool fits, and what must accompany it?',
        options: [
          'Delete the rule and write a new one from scratch with a different sid',
          'Rewrite the rule as unanchored pcre to make it stricter',
          'A threshold that collapses the flood — alert once per source per interval — with the exception documented by reason, ticket and expiry',
          'Move the sensor to passive mode so the alerts stop reaching the SIEM',
        ],
        answer: 2,
        explain: 'Threshold and suppress exist for exactly this: collapse per-source floods without deleting coverage. The discipline is documentation — reason, ticket, expiry — because an undocumented exception becomes permanent archaeology, and suppression without expiry is a detection deleted with extra steps.',
        hint: 'Revisit the testing and false-positives section: thresholds, suppression, documented exceptions.',
      },
    ],
  },
  {
    id: 'net401-m14',
    questions: [
      {
        q: 'An investigator asks which internal host first connected to a suspicious domain 60 days ago, and needs the conversation volume per host. Which Zeek log is the spine of that answer?',
        options: [
          'files.log, since every connection transfers a file record',
          'notice.log, which stores all first-seen relationships',
          'ssl.log only, which contains volume statistics per host',
          'conn.log — one row per conversation with 5-tuple, duration and byte counts, joinable to dns.log for the name resolution',
        ],
        answer: 3,
        explain: 'Conn is the spine every other family joins to on the connection id: who talked to whom, how much, how long. The dns.log join adds the name side of the question and files.log adds what crossed — but first-connected and volume-per-host are conn questions.',
        hint: 'Revisit the Zeek log families section and its table in the flow lesson: conn is the spine.',
      },
      {
        q: 'The rare-destination-ASN hunt works in one SOC and fails in another despite identical tooling. What is the usual difference?',
        options: [
          'The successful SOC has faster CPUs in its sensor appliances',
          'The tool version — the hunt only works on the latest release',
          'The ASN of the enterprise itself, which changes the aggregation',
          'The sanctioned-ASN inventory: the hunt subtracts known-normal from the aggregation, and it is only as good as that list kept as data rather than tribal memory',
        ],
        answer: 3,
        explain: 'The hunt is arithmetic — aggregate egress by destination ASN, subtract normal, inspect the remainder — and its quality collapses to the quality of the normal inventory. Keep the sanctioned list as maintained data with an owner, or the remainder is noise that trains people to ignore the hunt.',
        hint: 'Revisit the hunt patterns section: the inventory of normal is the hunt.',
      },
      {
        q: 'A beacon hunt concludes on day 29 of a 30-day flow window; rolling pcap retains 48 hours. What does the lesson conclude about sizing pcap retention?',
        options: [
          'Pcap retention is irrelevant once the hunt has flow data',
          'All hunts should simply wait for a fresh beacon and hope',
          'Retention should always equal the flow retention regardless of cost',
          'Size pcap windows to the fastest signal that needs payload confirmation — the beacon interval schedules a targeted capture — and accept that historical payload for slow hunts is gone by design',
        ],
        answer: 3,
        explain: 'The economics forbid matching pcap to flow retention; instead, size the window to the signals that actually need payload, and use the schedule: a beacon that fires every 45 minutes can be captured on demand within the hour. Historical payload for month-long hunts is surrendered by design, not by accident.',
        hint: 'Revisit the storage patterns and escalation section: use the interval, size to the signal.'
      },
      {
        q: 'A new SIEM design enriches every alert at ingest with asset, identity and intel context, freezing it into the stored event. What is the lesson critique?',
        options: [
          'Enrichment should never happen under any circumstances',
          'It is correct as long as the feeds update nightly',
          'The approach is fine because stored context loads faster',
          'Enrich at query time, where the feeds are current — ingest-time enrichment freezes stale context into evidence, and an analyst trusting an outdated vendor attribution is worse off than one with none',
        ],
        answer: 3,
        explain: 'Feeds drift: assets re-address, intel ages, geo data shifts. Query-time enrichment always renders the current truth, and join failures must render as unknown rather than clean — enrichment that silently fails open teaches analysts to trust gaps.',
        hint: 'Revisit the alert-quality program section: context at query time, not ingest time.',
      },
      {
        q: 'The weekly health report shows every sensor green except one with rising drop counters and disk at 91 percent. What does the event-rate floor add that the report alone cannot?',
        options: [
          'It replaces the need for the report entirely',
          'It measures analyst workload instead of sensor state',
          'It pages immediately when a sensor falls below its historical output floor — catching the failure between weekly reports, which is exactly the four-day-silence failure mode',
          'It blocks configuration changes on the sensor automatically',
        ],
        answer: 2,
        explain: 'The report is the cadence; the floor is the tripwire. A sensor that quietly stops producing evidence fails silently between reports — the forgotten-sensor failure mode — while an event-rate floor alarm converts silence into a page the hour it starts. Both together are the health program.',
        hint: 'Revisit the forgotten-sensor section: the report is cadence, the floor is the alarm.',
      },
    ],
  },
]
