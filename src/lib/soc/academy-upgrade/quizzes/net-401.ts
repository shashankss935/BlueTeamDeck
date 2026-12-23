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
            'The workstation was offline; no web traffic means no web traffic',
            'A TCP-era analyzer cannot dissect QUIC over UDP/443, so the claim is a visibility artifact — check quic.log (or its absence) before believing the silence',
            'The firewall must have blocked all egress; pull firewall logs',
            'The user switched to a non-HTTP application, which produces no web evidence',
          ],
          answer: 1,
          explain: 'HTTP/3 rides UDP/443 and w3techs measured it on 40.8 percent of all websites in November 2026, so a TCP-only analyzer now misses a large share of web traffic. Zeek grew a native quic.log in analyzer v6.1 for exactly this reason. "No web traffic" is only as good as the transport coverage behind it.',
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
          explain: 'Zeek\'s quic.log exposes server_name — the SNI from the ClientHello inside the QUIC Initial, which travels in the clear. client_protocol carries the ALPN (h3), version carries "1" or "quicv2", and history traces the handshake\'s packet types.',
          hint: 'The Initial packets still announce which host the client wants — which field would hold it?',
        },
        {
          q: 'A QUIC session\'s client IP changes twice during a nine-day beacon timeline. What is the correct analyst move?',
          options: [
            'Treat each IP change as a new session and rebuild three separate timelines',
            'Conclude two different implants are present, since real sessions cannot change IPs',
            'Join the sessions using the QUIC connection IDs (client_initial_dcid / server_scid), which survive connection migration',
            'Drop the timeline; migrated connections cannot be attributed',
          ],
          answer: 2,
          explain: 'QUIC connections migrate: a session can survive NAT rebinding or a network change that alters the client IP. The connection IDs are stable across the migration, which makes them the join key — one 612-session timeline instead of three fragments, exactly the worked example in the lesson.',
          hint: 'Which QUIC handshake fields stay constant when the 5-tuple does not?',
        },
        {
          q: 'Which evidence survives full QUIC payload encryption and supports a C2 verdict without decryption?',
          options: [
            'Nothing — QUIC encrypts everything from packet one, so no verdict is possible without a decryption point',
            'The QUIC Initial\'s ClientHello (SNI, ALPN, version) plus transport-independent shape: interval regularity, byte asymmetry, destination rarity',
            'Only the destination IP, since QUIC encrypts even the handshake',
            'The URL path, carried in the Initial frame headers',
          ],
          answer: 1,
          explain: 'The Initial packets carry the TLS ClientHello in the clear — SNI, ALPN, QUIC version — and Zeek\'s quic.log exposes them. Flow-level evidence (regularity, byte counts, distinct destinations) is protocol-independent. The conjunction of those signals convicts without a single decrypted byte.',
          hint: 'Re-read "The evidence that remains": what must QUIC announce to establish a connection at all?',
        },
        {
          q: 'Which set of audit questions belongs in a 2026 QUIC visibility check?',
          options: [
            'Does the estate use HTTP/1.1 keep-alives consistently?',
            'Which sensors emit quic.log, does the egress policy treat udp/443 as web, and what fraction of "web" traffic per segment is QUIC?',
            'Are all workstations pinned to TCP-only browsers to avoid QUIC?',
            'Is the proxy licensed for TLS 1.2 termination?',
          ],
          answer: 1,
          explain: 'The lesson\'s audit: sensor analyzer versions (quic.log needs Zeek 6.1+), egress policy for udp/443, SIEM parsing of quic.log fields, and a protocol-mix KPI per segment. The mix KPI also catches sensors silently failing — a divergence from peers is mis-dissection before it is mis-detection.',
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
            'Exfiltration can no longer be detected at all',
            'Destination reputation becomes worthless and should be dropped from hunts',
            'Hunts need destination-class baselines and identity joins — sanctioned SaaS endpoints convict on volume, role mismatch and grant freshness, not reputation',
            'All SaaS traffic should be blocked to eliminate the channel',
          ],
          answer: 2,
          explain: 'The exfil rides sanctioned TLS — Salesloft Drift OAuth abuse with bulk Salesforce API exports was the headline case. Reputation stays positive, so detection shifts to the conjunction of sanctioned destination with anomalous shape: volume inconsistent with the service role, off-hours bulk transfer, fresh OAuth grants.',
          hint: 'The channel is "legitimate" — which properties of the session are not?',
        },
        {
          q: 'Why do abusers prefer DoH over DoT for hiding DNS activity, per the DigiCert/Vercara analysis?',
          options: [
            'DoH compresses queries better than DoT',
            'DoT is deprecated and no longer deployed by major resolvers',
            'DoT runs on dedicated port 853 which is blockable with one rule, while DoH blends into ordinary HTTPS on 443',
            'DoH bypasses the operating system resolver entirely',
          ],
          answer: 2,
          explain: 'DoT\'s dedicated port 853 makes it visible and blockable with one firewall rule; DoH rides the same 443 as everything else, indistinguishable at the port level — the same reason it won adoption (APNIC Labs: about 13.7 percent of global DNS traffic and growing). The defender answer is architectural: internal corporate DoH resolvers plus DDR discovery.',
          hint: 'One of the two protocols picked a dedicated port. Which one?',
        },
        {
          q: 'Silobreaker documented CyberEye RAT routing all C2 through the Telegram Bot API. Which wire-side conjunction convicts a workstation beaconing to api.telegram.org?',
          options: [
            'None — the Bot API is a legitimate service, so wire evidence cannot distinguish abuse',
            'Machine-regular POST sessions with small fixed bodies toward a destination of near-zero estate rarity — regularity plus rarity convicts without payload',
            'The use of TLS 1.3 instead of TLS 1.2',
            'The destination resolving to multiple IPs, proving fast flux',
          ],
          answer: 1,
          explain: 'The Bot API is legitimate; the workstation\'s relationship to it is not. Polling produces small, regular, POST-heavy HTTPS sessions, and the population of workstations with a legitimate reason to poll a bot API is nearly zero — estate rarity plus machine regularity is the conjunction, the same grammar that convicts any beacon.',
          hint: 'Shape and rarity — which population of hosts should ever touch this destination class?',
        },
        {
          q: 'ATT&CK T1090.004 (Domain Fronting) is still live, last modified November 2026. What does fronted C2 traffic look like on the wire?',
          options: [
            'Traffic to a major CDN\'s SNI whose sessions are POST-heavy, fixed-size and machine-regular, with content actually routed to attacker infrastructure behind the front',
            'Traffic to obviously suspicious domains on nonstandard ports like 4444',
            'Plaintext HTTP to the front domain so the CDN can route it',
            'ICMP echo sequences encoding the C2 commands',
          ],
          answer: 0,
          explain: 'Fronting points the SNI at a major provider while the provider routes the content to attacker infrastructure — the destination looks reputable. What leaks is shape and identity: fixed-size POST-heavy sessions, cadence inconsistent with browsing, and the audit-side identity joins. Reputation does not clear it; shape questions it.',
          hint: 'The SNI is the disguise. What did the session keep leaking anyway?',
        },
        {
          q: 'Threat Horizons describes UNC4899 administering a database via Cloud SQL Auth Proxy. Where does the decisive evidence for that activity live?',
          options: [
            'In the firewall\'s port-level logs, since the proxy uses a distinctive port',
            'In cloud control-plane and audit logs — the channel is Google\'s own authenticated tunnel, so the wire shows only sanctioned TLS while identity, grant and API-call evidence lives in the audit trail',
            'In ARP tables on the local subnet',
            'In the DNS resolver logs, since the proxy must resolve its target',
          ],
          answer: 1,
          explain: 'Living off the cloud means the sanctioned channel carries the activity: the wire sees ordinary TLS to a cloud provider. The discriminating evidence — which identity, which grant, which API calls, from where — lives in cloud control-plane and SaaS audit logs, which is why the lesson joins them to wire evidence.',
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
          'The share is small enough to ignore until next year',
          'A large share of web traffic is invisible to TCP-only analysis; audit quic.log coverage and egress policy for udp/443 before trusting "no web traffic" conclusions',
          'HTTP/3 only affects mobile devices, which are out of scope',
          'Disable HTTP/3 on all browsers to restore visibility',
        ],
        answer: 1,
        explain: '40.8 percent is mainline traffic. Zeek added a native quic.log in analyzer v6.1 (fields: version, client_initial_dcid, server_scid, server_name, client_protocol, history) precisely because TCP-only observers were going dark. The lesson\'s audit turns each "no" into a written finding.',
        hint: 'The lesson called this a coverage incident, not a version preference.',
      },
      {
        q: 'Which statement about QUIC evidence is correct?',
        options: [
          'QUIC encrypts even the handshake, leaving only IPs and timing',
          'The QUIC Initial carries the ClientHello in the clear — SNI, ALPN and version remain visible, and connection IDs join sessions across IP migration',
          'The server certificate is always visible in QUIC, as in TLS 1.2',
          'QUIC sessions cannot be attributed because they never repeat',
        ],
        answer: 1,
        explain: 'QUIC must announce itself: the Initial\'s ClientHello exposes SNI (quic.log server_name), ALPN (client_protocol, h3) and the QUIC version ("1"/"quicv2"). Connection IDs (client_initial_dcid, server_scid) survive address migration and are the join key when a 5-tuple changes. TLS 1.3 hides the server certificate, not the introduction.',
        hint: 'What must any transport reveal just to connect?',
      },
      {
        q: 'Which finding best matches the 2026 C2 shift documented by Google Threat Horizons and Microsoft DDDR?',
        options: [
          'Attackers returned to plaintext protocols on nonstandard ports',
          'Intrusions increasingly ride legitimate channels — 45 percent exfiltrated silently over legitimate channels, and 78 percent of critical-infrastructure techniques abused cloud identity',
          'DNS-based C2 was retired after encrypted DNS adoption',
          'Botnets abandoned HTTP for peer-to-peer only',
        ],
        answer: 1,
        explain: 'Threat Horizons H1 2026: 45 percent of intrusions exfiltrated silently over legitimate channels (Salesloft Drift OAuth abuse and bulk Salesforce exports; UNC4899\'s Cloud SQL Auth Proxy). DDDR 2026: 78 percent of techniques against critical infrastructure used cloud identity abuse; 63 percent of intrusions stole data. Detection shifts to shape, destination class and identity joins.',
        hint: 'The headline stat of the module — which channel does the data leave through?',
      },
      {
        q: 'A workstation you have never seen touch social platforms begins POSTing ~2 KB to api.telegram.org every 120s±20s. What is the defensible triage position?',
        options: [
          'Wait for decryption — Bot API payloads cannot be assessed without content',
          'Clear it — Telegram is a reputable consumer service',
          'Treat it as a high-priority hunt lead: machine-regular, fixed-size POSTs to a destination class of near-zero estate rarity match the documented Bot API C2 pattern (CyberEye RAT, Raven Stealer, Crimson7 exfil)',
          'Escalate to the network team as a routing anomaly',
        ],
        answer: 2,
        explain: 'The Telegram Bot API is legitimate; the workstation\'s relationship to it is not. Regularity (CoV ~0.17), fixed body sizes and near-zero estate rarity form the conjunction that convicts without payload — the same grammar as every beacon, pointed at a service nobody expects a workstation to poll.',
        hint: 'Reputation describes the service; rarity describes the relationship.',
      },
      {
        q: 'Which hunt finds BOTH a QUIC-transport beacon and a Telegram-bot beacon with one query?',
        options: [
          'A signature match on either protocol\'s payload bytes',
          'Per src-dst interval regularity (CoV below ~0.3) plus estate-rarity joins — shape and rarity are transport- and service-agnostic',
          'Blocking udp/443 and api.telegram.org, then waiting for complaints',
          'Counting DNS TXT queries with labels over 40 characters',
        ],
        answer: 1,
        explain: 'Both lessons end in the same grammar: rank src-dst pairs by interval regularity, then join rarity (never-seen destination, destination class, fingerprint) and freshness (domain age, grant age). The shape of a beacon does not care whether it rides TCP, QUIC or a bot API — which is why one query class catches all three.',
        hint: 'What did both new lessons say survives every transport and wrapper change?',
      },
    ],
}
