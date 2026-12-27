// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the NET-401 Networking Mastery v56 upgrade.
//
// These knowledge-check and module-assessment banks carry the answer
// indices and explanations. Before U3 they lived inside the upgrade
// payload file — which the CLIENT imports (academy-curriculum -> the
// academy-upgrade barrel) — so every answer key shipped in the
// client JS bundle. They are now served exclusively through
// /api/soc/academy/quiz (GET strips answers; POST grades server-side).
//
// NEVER import this file from a client component or from any module
// the client reaches: tests/upgrade-quiz-bundle-leak-u3.test.ts scans
// both the sources and the built client chunks for these strings.
// ============================================================
import type { QuizBankEntry } from '../../academy-quiz-types'

export const NET401_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'netu-01',
      questions: [
        {
          q: 'In November 2026 w3techs put HTTP/3 on roughly 40 percent of all websites. Your SIEM shows a workstation with "no web traffic" for six hours — but the analyzer predates Zeek\'s QUIC support. What is the defensible reading?',
          options: [
            'The workstation stayed offline; zero HTTP logs confirm no external web browsing occurred',
            'TCP-only parsers miss UDP/443 QUIC; verify quic.log coverage before trusting silence',
            'The perimeter firewall dropped outbound TCP/443; retrieve firewall deny logs to confirm',
            'The browser shifted to a non-HTTP transport protocol that emits no flow or session logs',
          ],
          answer: 1,
          explain: 'HTTP/3 rides UDP/443 and w3techs measured it on 40.8 percent of all websites in November 2026, so a TCP-only analyzer misses a large share of web traffic. Zeek added a native quic.log in analyzer v6.1 for this reason. "No web traffic" is only as good as the transport coverage behind it.',
          hint: 'Ask which transport the analyzer actually dissects before trusting what it did not see.',
        },
        {
          q: 'Which quic.log field carries the hostname a passive sensor would previously have read from the TLS SNI?',
          options: [
            'client_protocol',
            'version',
            'server_name',
            'history',
          ],
          answer: 2,
          explain: 'Zeek quic.log exposes server_name — the SNI from the ClientHello inside the QUIC Initial, which travels in the clear. client_protocol carries the ALPN (h3), version carries "1" or "quicv2", and history traces the handshake packet types.',
          hint: 'The Initial packets still announce which host the client wants — which field would hold it?',
        },
        {
          q: 'A QUIC session\'s client IP changes twice during a nine-day beacon timeline. What is the correct analyst move?',
          options: [
            'Split on each client IP change and construct three independent beacon timelines',
            'Assess multiple distinct implants running, since single flows cannot change IPs',
            'Join flows by QUIC connection IDs (client_initial_dcid / server_scid) across IPs',
            'Discard the beacon cluster because migrated UDP flows cannot be reliably joined',
          ],
          answer: 2,
          explain: 'QUIC connections migrate: a session can survive NAT rebinding or a network change that alters the client IP. Connection IDs stay stable across migration, making them the join key — one 612-session timeline instead of three fragments.',
          hint: 'Which QUIC handshake fields stay constant when the 5-tuple does not?',
        },
        {
          q: 'Which evidence survives full QUIC payload encryption and supports a C2 verdict without decryption?',
          options: [
            'None — full QUIC encryption conceals every packet field from Initial through close',
            'Initial ClientHello metadata plus timing regularity, byte asymmetry, and rarity',
            'Destination IP and port only, because QUIC encrypts the entire TLS ClientHello',
            'Cleartext HTTP URL paths extracted directly from unencrypted Initial frame headers',
          ],
          answer: 1,
          explain: 'Initial packets carry the TLS ClientHello in the clear — SNI, ALPN, QUIC version — and Zeek quic.log exposes them. Flow-level evidence (regularity, byte counts, distinct destinations) is protocol-independent. The conjunction convicts without a single decrypted byte.',
          hint: 'Re-read "The evidence that remains": what must QUIC announce to establish a connection at all?',
        },
        {
          q: 'Which set of audit questions belongs in a 2026 QUIC visibility check?',
          options: [
            'Do corporate servers enforce persistent HTTP/1.1 keep-alive timeouts consistently?',
            'Do sensors emit quic.log, handle udp/443 as web, and track segment QUIC share?',
            'Are endpoint browsers forced onto TCP-only flags to suppress all QUIC handshakes?',
            'Do inspection proxies carry active licenses covering legacy TLS 1.2 termination?',
          ],
          answer: 1,
          explain: 'The lesson audit covers sensor analyzer versions (quic.log needs Zeek 6.1+), egress policy for udp/443, SIEM parsing of quic.log fields, and a protocol-mix KPI per segment. The mix KPI also catches sensors silently failing.',
          hint: 'Think in findings: what would you write up if the answer is "no"?',
        },
      ],
    },
    {
      id: 'netu-02',
      questions: [
        {
          q: 'Google Cloud Threat Horizons (H1 2026) found 45 percent of intrusions exfiltrated silently over legitimate channels. What is the primary detection consequence?',
          options: [
            'Outbound exfiltration over TLS can no longer be detected without inline MITM keys',
            'Destination reputation loses all triage utility and should retire from hunt logic',
            'Pair SaaS baselines with identity joins: flag volume, role mismatch, fresh grants',
            'Block consumer and enterprise SaaS domains egress-wide to shut down hidden exits',
          ],
          answer: 2,
          explain: 'Exfil rides sanctioned TLS — Salesloft Drift OAuth abuse with bulk Salesforce API exports was the headline case. Reputation stays positive, so detection shifts to anomalous shape: volume inconsistent with role, off-hours bulk transfer, and fresh OAuth grants.',
          hint: 'The channel is "legitimate" — which properties of the session are not?',
        },
        {
          q: 'Why do abusers prefer DoH over DoT for hiding DNS activity, per the DigiCert/Vercara analysis?',
          options: [
            'DoH payloads apply stronger compression algorithms than DoT across slow links',
            'DoT reached full deprecation and was stripped from major public DNS resolvers',
            'DoT uses blockable port 853, while DoH blends directly into HTTPS on port 443',
            'DoH bypasses operating-system resolver hooks and encrypts local hosts lookups',
          ],
          answer: 2,
          explain: 'DoT dedicated port 853 makes it visible and blockable with one firewall rule; DoH rides port 443 alongside ordinary web traffic — the same reason it won adoption (APNIC Labs: ~13.7% of global DNS). The defender answer is architectural: internal corporate DoH resolvers plus DDR discovery.',
          hint: 'One of the two protocols picked a dedicated port. Which one?',
        },
        {
          q: 'Silobreaker documented CyberEye RAT routing all C2 through the Telegram Bot API. Which wire-side conjunction convicts a workstation beaconing to api.telegram.org?',
          options: [
            'None — Bot API trust prevents flow-only triage from separating C2 from chat use',
            'Machine-regular fixed-size POSTs to a near-zero-rarity SaaS destination host',
            'Negotiation of TLS 1.3 cipher suites instead of legacy TLS 1.2 session setups',
            'Round-robin DNS returning multiple edge IPs, proving active fast-flux evasion',
          ],
          answer: 1,
          explain: 'The Bot API is legitimate; the workstation relationship to it is not. Polling produces small, regular, POST-heavy HTTPS sessions, and almost no corporate workstations legitimately poll a bot API — estate rarity plus machine regularity convicts without payload.',
          hint: 'Shape and rarity — which population of hosts should ever touch this destination class?',
        },
        {
          q: 'ATT&CK T1090.004 (Domain Fronting) is still live, last modified November 2026. What does fronted C2 traffic look like on the wire?',
          options: [
            'Major CDN SNI carrying regular fixed-size POSTs routed to hidden actor origins',
            'Outbound sessions to newly registered domains using high ports like TCP/4444',
            'Cleartext HTTP requests sent to CDN front domains carrying raw Host overrides',
            'Recurring ICMP echo-reply payloads smuggling base64-encoded C2 task buffers',
          ],
          answer: 0,
          explain: 'Fronting points the SNI at a major provider while the provider routes the request to attacker infrastructure — the destination looks reputable. What leaks is shape and identity: fixed-size POST-heavy sessions, cadence inconsistent with browsing, and audit-side identity joins.',
          hint: 'The SNI is the disguise. What did the session keep leaking anyway?',
        },
        {
          q: 'Threat Horizons describes UNC4899 administering a database via Cloud SQL Auth Proxy. Where does the decisive evidence for that activity live?',
          options: [
            'Perimeter firewall port-deny tables, since the proxy listens on one rare port',
            'Cloud control-plane and audit logs showing identity, grant, and API calls used',
            'Local subnet ARP inspection caches tracking layer-2 MAC address assignments',
            'Recursive DNS query logs capturing internal service-endpoint resolution bursts',
          ],
          answer: 1,
          explain: 'Living off the cloud means the sanctioned channel carries the activity: the wire sees ordinary TLS to a cloud provider. The discriminating evidence — which identity, grant, API calls, and source — lives in cloud control-plane and SaaS audit logs joined to wire telemetry.',
          hint: 'The tunnel is the provider\'s own. Who logs what flows through their front door?',
        },
      ],
    },
]

  // --------------------------------------------------------
  // Module assessment (rewind) — spans both new lessons
  // --------------------------------------------------------

export const NET401_NEW_REWIND: QuizBankEntry = {
    id: 'net401-m15',
      questions: [
        {
          q: 'w3techs (November 2026) counts HTTP/3 on 40.8 percent of all websites. What is the operational takeaway for a SOC whose sensors predate QUIC dissection?',
          options: [
            'Traffic share stays marginal enough to defer sensor upgrades until next year',
            'TCP-only sensors miss major web share; audit quic.log and udp/443 egress rules',
            'HTTP/3 adoption affects consumer mobile traffic outside enterprise SOC scope',
            'Block UDP/443 and force browsers onto TCP to restore legacy proxy visibility',
          ],
          answer: 1,
          explain: '40.8 percent is mainline traffic. Zeek added native quic.log in analyzer v6.1 (version, client_initial_dcid, server_scid, server_name, client_protocol, history) because TCP-only observers were going dark. Turn each audit "no" into a written finding.',
          hint: 'The lesson called this a coverage incident, not a version preference.',
        },
        {
          q: 'Which statement about QUIC transport evidence is accurate during network forensics?',
          options: [
            'QUIC encrypts every handshake frame, leaving only source IPs and packet timing',
            'Initial ClientHello exposes SNI, ALPN, version; CIDs join flows across IP shifts',
            'QUIC exposes the server X.509 certificate in cleartext, identical to TLS 1.2',
            'QUIC connections randomize headers each packet, preventing beacon attribution',
          ],
          answer: 1,
          explain: 'QUIC must announce itself: Initial ClientHello exposes SNI (quic.log server_name), ALPN (client_protocol, h3) and version ("1"/"quicv2"). Connection IDs (client_initial_dcid, server_scid) survive address migration. TLS 1.3 hides the server certificate, not the introduction.',
          hint: 'What must any transport reveal just to connect?',
        },
        {
          q: 'Which finding best matches the 2026 C2 shift documented by Google Threat Horizons and Microsoft DDDR?',
          options: [
            'Adversaries pivoted back to plaintext protocols hosted on nonstandard high ports',
            '45% exfiltrated over valid channels; 78% of infra tactics abused cloud identity',
            'DNS-based command channels retired entirely after global DoH adoption peaked',
            'Modern botnets dropped HTTP/S beacons to operate strictly over peer-to-peer mesh',
          ],
          answer: 1,
          explain: 'Threat Horizons H1 2026: 45 percent of intrusions exfiltrated silently over legitimate channels (Salesloft Drift OAuth abuse, UNC4899 Cloud SQL Auth Proxy). DDDR 2026: 78 percent of techniques against critical infrastructure used cloud identity abuse; 63 percent stole data.',
          hint: 'The headline stat of the module — which channel does the data leave through?',
        },
        {
          q: 'A workstation you have never seen touch social platforms begins POSTing ~2 KB to api.telegram.org every 120s±20s. What is the defensible triage position?',
          options: [
            'Wait for TLS decryption keys; Bot API flows cannot be judged without payloads',
            'Close as benign traffic; Telegram operates a widely trusted consumer platform',
            'Hunt lead: regular fixed POSTs + rare SaaS destination fit Bot API C2 profiles',
            'Transfer the alert to network engineering as an asymmetric BGP routing anomaly',
          ],
          answer: 2,
          explain: 'The Telegram Bot API is legitimate; the workstation relationship to it is not. Regularity (CoV ~0.17), fixed body sizes and near-zero estate rarity convict without payload — matching CyberEye RAT, Raven Stealer, and Crimson7 patterns.',
          hint: 'Reputation describes the service; rarity describes the relationship.',
        },
        {
          q: 'Which hunt finds BOTH a QUIC-transport beacon and a Telegram-bot beacon with one query?',
          options: [
            'Static payload byte signatures tuned specifically to each protocol framing',
            'Per src-dst interval regularity (CoV < ~0.3) joined with destination rarity',
            'Global firewall blocks on udp/443 and api.telegram.org followed by help tickets',
            'DNS TXT length filters flagging queries with subdomain labels past 40 chars',
          ],
          answer: 1,
          explain: 'Rank src-dst pairs by interval regularity, then join rarity (never-seen destination, class, fingerprint) and freshness (domain age, grant age). Beacon shape does not care whether it rides TCP, QUIC or a bot API.',
          hint: 'What did both new lessons say survives every transport and wrapper change?',
        },
      ],
    }
