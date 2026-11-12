// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · NET-401
// (Networking Mastery for SOC Analysts)
//
// Researched Nov 2026 against primary reporting: ATT&CK v18
// (Oct 28 2025; major line now v20.1, Oct 13 2026) and its
// technique pages (T1562.013, T1090.004, T1572, the T1048
// family), w3techs' November 2026 HTTP/3 adoption count (40.8%
// of all websites), Zeek's native quic.log (analyzer 6.1+) and
// the official Zeek JA4+ package, Salesforce's ja3 retirement
// notice pointing to FoxIO JA4 (ja4db.com), DigiCert/Vercara's
// July 2025 DoH/DoT analysis (APNIC Labs ~13.7% DoH share),
// Google Cloud Threat Horizons H1 2026 (45% silent exfil over
// legitimate channels; UNC4899 living off the cloud), Microsoft's
// Digital Defense Report 2026 (78% cloud identity abuse; 63%
// data theft) and Silobreaker's November 2025 Telegram Bot API
// reporting (CyberEye RAT, Raven Stealer, Crimson7).
// Sources are listed at the bottom — all actually opened.
// ============================================================
import type { TrackLesson } from '../academy-types'
import type { QuizBankEntry } from '../academy-quiz-types'
import type { TrainingSelection } from '../training/types'
import type { TrackUpgrade } from './types'

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
  pathId?: string,
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [], pathId })

export const NET401_UPGRADE: TrackUpgrade = {
  trackCode: 'NET-401',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing NET-401 lesson
  // --------------------------------------------------------
  currency: {
    'net-01': {
      h: '2026 reality check',
      md: `The transport the journey-of-a-request diagram assumed has split. w3techs counted HTTP/3 on 40.8 percent of all websites in November 2026 — QUIC over UDP/443 is now default behavior for major browsers and mobile apps, not an exception. The layer map itself survives: QUIC runs its own encrypted framing above UDP, and TLS 1.3 lives inside it, so a firewall sees UDP/443 and little more. What changes on shift: "no TCP web traffic" no longer means "no web traffic." Before trusting an absence, ask which of your devices even dissect UDP/443 — and read the QUIC Initial the way you learned to read TCP+TLS: one packet stream, two witnesses, SNI and ALPN still visible inside the ClientHello.`,
    },
    'net-02': {
      h: '2026 reality check',
      md: `The subnet math did not move; the enrichment answers did. Google Cloud Threat Horizons H1 2026 found 45 percent of intrusions exfiltrating silently over legitimate channels — OAuth token abuse producing bulk Salesforce API exports — so the external IP in an exfil-shaped flow is increasingly api.salesforce.com or another sanctioned cloud endpoint, and "who owns this IP" comes back "your SaaS vendor." Keep the CIDR reflexes, add a second enrichment question: is this destination a sanctioned service, and which identity or OAuth grant owns the session. Address classes still decide scoping; service class increasingly decides severity.`,
    },
    'net-03': {
      h: '2026 reality check',
      md: `The NAT timestamp-plus-port join still attributes wire sightings to machines, but the 2026 channels add a second join: Threat Horizons' OAuth-token cases mean the "which machine" answer no longer implies "whose credentials." A stolen token exfiltrates Salesforce data from a workstation's sanctioned TLS session, so pair the NAT table with SaaS audit logs before naming an actor. And ATT&CK v18 (Oct 2025) added T1562.013 — Disable/Modify Network Device Firewall — so device config changes now carry a technique number: "the firewall saw nothing" deserves a config-diff and change-ticket check before it becomes an alibi.`,
    },
    'net-04': {
      h: '2026 reality check',
      md: `This lesson's UDP/443 warning graduated to the mainline. w3techs put HTTP/3 on 40.8 percent of all websites (November 2026), so a workstation with rich UDP/443 and no TCP web sessions is increasingly normal, not an anomaly — and Zeek grew a native quic.log in analyzer v6.1 precisely because TCP-only visibility was going dark. What changes: read every UDP/443 conversation as a QUIC candidate first; check quic.log before concluding "no web traffic"; and keep the session-shape grammar intact — beacons over QUIC still show machine-regular intervals, exfil still shows upload asymmetry. The port table is unchanged; the transport behind 443 is not.`,
    },
    'net-05': {
      h: '2026 reality check',
      md: `ATT&CK v18 (Oct 2025) added twelve Enterprise techniques and touched none of the DNS ones — T1071.004 (DNS) and the T1568 family (fast flux, DGA, DNS calculation) remain the standing anchors, which is the catalog telling you this lesson did not age out. What did move: T1572 (Protocol Tunneling) now cites DNS-over-HTTPS tunneling on its page, and DigiCert/Vercara's July 2025 analysis put DoH at roughly 13.7 percent of global DNS traffic and growing. So extend the tunneling hunt: the tunnel may ride HTTPS toward a sanctioned-looking resolver instead of TXT toward a strange nameserver — same label-length, entropy and per-host-volume math, new wrapper.`,
    },
    'net-06': {
      h: '2026 reality check',
      md: `HTTP/3 rewrote the L7 read without deleting it. The ClientHello — now inside the QUIC Initial — still carries SNI and ALPN in the clear: Zeek's quic.log exposes server_name, version ("1" or "quicv2") and client_protocol ("h3") per session. T1071.001 (Web Protocols) remains C2's staple technique. What you do differently: read ALPN as evidence (an h3-only client in an h2 estate is a question), remember a proxy only logs what it terminates, and treat hostname visibility as a depreciating asset — DigiCert/Vercara list ODoH and ECH as the emerging cliff that will start hiding the SNI passive sensors still get today.`,
    },
    'net-07': {
      h: '2026 reality check',
      md: `The network device itself got a technique number. ATT&CK v18 (Oct 2025) added T1562.013 — Disable/Modify Network Device Firewall — formalizing what incident reports kept showing: attackers now play for the referee, and the catalog's current major line has moved on to v20.1 (Oct 2026). Architectural consequence: the management plane (SSH and console access to firewalls, switches, routers) is a zone of its own — restrict it, log it, diff configs, and alert on ACL or logging changes like rule changes. Segmentation math is unchanged; "the firewall didn't log it" now needs a tamper check before it becomes a conclusion.`,
    },
    'net-08': {
      h: '2026 reality check',
      md: `Two rows join the what-each-source-proves table. Zeek has shipped a native quic.log since analyzer v6.1 — version, client_initial_dcid, server_scid, server_name, client_protocol, history — so QUIC (40.8 percent of all websites per w3techs, Nov 2026) is first-class sensor evidence if the analyzer is current. And the fingerprint column changed hands: Salesforce's ja3 is officially unmaintained, while Zeek carries the official JA4+ package (JA4, JA4S, JA4H, JA4X and siblings). Audit both: an analyzer without quic.log and JA4 is blind to two of the wire's biggest 2026 evidence classes, and that is a telemetry finding you write, not a version preference.`,
    },
    'net-09': {
      h: '2026 reality check',
      md: `The Wireshark workflow survives QUIC; the filter list grows. udp.port == 443 and the quic display filter now sit next to tcp.port == 443 as step-one filters, and the QUIC Initial's ClientHello still dissects SNI and ALPN ("h3") by hand in the pcap — passive evidence on 40.8 percent of all websites (w3techs, Nov 2026). Zeek's quic.log fields (server_name, version, client_protocol, history) map one-to-one to what you can confirm manually. The discipline that changes: when a session looks like it "never negotiated TLS," first check whether it never negotiated TCP — half of your "encrypted and opaque" reads become "wrong transport filter" reads.`,
    },
    'net-10': {
      h: '2026 reality check',
      md: `Two 2026 findings redirect the recon hunt. Microsoft's Digital Defense Report (2026 edition, window Jul 2025-Jun 2026) found 78 percent of attack techniques against critical infrastructure used cloud identity abuse, and Threat Horizons documented OAuth token abuse doing the stealing — so an intrusion's "reconnaissance" often happens inside Salesforce or Entra audit logs, invisible to any port-sweep detector. Meanwhile QUIC (40.8 percent of websites, w3techs) makes udp/443 handshakes normal browsing, dulling classic sweep signatures. Differently: pair wire-side sweep hunts with SaaS audit-log enumeration, and treat wire silence during a cloud-identity intrusion as expected, not exculpatory.`,
    },
    'net-11': {
      h: '2026 reality check',
      md: `The headline stat of 2026 belongs here: Google Cloud Threat Horizons H1 2026 found 45 percent of intrusions exfiltrated silently over legitimate channels — Salesloft Drift OAuth token abuse and bulk Salesforce API exports, not shadow tools — and Microsoft's DDDR 2026 found 63 percent of intrusions involved data theft. Silobreaker (Nov 2025) documented entire C2 stacks on the Telegram Bot API: CyberEye RAT routing all C2 through it, PE32 ransomware communicating entirely via it, Raven Stealer exfiltrating credentials in real time. Regularity, byte-shape and rarity hunts still work — the destination class changed. Destination-class rarity joins CoV in your hunting grammar.`,
    },
    'net-12': {
      h: '2026 reality check',
      md: `Tunneling is formally current: T1572 (Protocol Tunneling) now cites DNS-over-HTTPS tunneling on its technique page — the tunnel moved inside sanctioned-looking 443 — while T1048 and its sub-techniques keep exfil-over-alternative-protocol on the books. And Threat Horizons' UNC4899 case ("living off the cloud") shows pivoting that never touches your east-west wire: Cloud SQL Auth Proxy administers a database through Google's own authenticated channel. Differently: hunt tunnels by session shape toward resolver-like and API-like destinations, and read cloud control-plane sessions as lateral-movement telemetry, not background hum.`,
    },
    'net-13': {
      h: '2026 reality check',
      md: `Threat Horizons H1 2026 flags Twilio CPaaS abuse for smishing — phishers sending over legitimate telecom infrastructure, the trusted-sender trick your DMARC/SPF logic dissects, relocated to SMS sender IDs. The lesson's core rule transfers intact: authentic infrastructure does not authenticate intent. DDDR 2026 reinforces it from the other side — 78 percent of techniques against critical infrastructure abused cloud identity — so identity evidence (who sent it, whose account granted what) now outranks protocol forensics (how it arrived). Pair SMTP wire evidence with mailbox-rule and OAuth-grant audit trails when reconstructing a phish; the wire tells you the channel, the audit trail names the actor.`,
    },
    'net-14': {
      h: '2026 reality check',
      md: `The remote-access perimeter moved past the VPN entirely. Threat Horizons documents OAuth token abuse (Salesloft Drift) granting SaaS access no VPN gatekeeper ever saw, and persistence on GitHub Actions runners — "remote access" now means a stolen token from any network on earth. DDDR 2026's 78 percent cloud-identity figure agrees. Wire consequence: egress to login.microsoftonline.com or api.salesforce.com from any host is unremarkable TLS, so the discriminating evidence moved to SaaS audit logs and OAuth grant churn. Keep the VPN anomaly reflexes; bolt on a SaaS-audit reflex for every remote-access investigation.`,
    },
    'net-15': {
      h: '2026 reality check',
      md: `The on-prem evidence this lesson trains — Kerberos 88, LDAP 389/636, SMB 445 — stays essential, but 2026 scoping grew a second axis. Threat Horizons' UNC4899 case administered a database through Cloud SQL Auth Proxy, producing none of the 445 evidence, and DDDR 2026 found 78 percent of critical-infrastructure techniques were cloud identity abuse with 63 percent of intrusions stealing data. So every AD-era hunt now ends with "what did the cloud identities do": which service accounts held OAuth scopes, which SaaS audit rows share the session window. The wire proves the on-prem half; audit logs prove the cloud half — reconstruct both or the scope leaks.`,
    },
    'net-16': {
      h: '2026 reality check',
      md: `2026 reporting validates the zero-trust premise and extends its scope. DDDR 2026's 78 percent cloud-identity figure and Threat Horizons' OAuth-token exfil both say the control plane that matters is identity — user, service account, app grant — not the network segment. A zero-trust program that checks device posture but ignores OAuth grants and SaaS service principals misses the channel 45 percent of intrusions exfiltrate through (Threat Horizons H1 2026). Differently: treat "least privilege" for service accounts as network architecture — inventory the grants, baseline their sessions, and alert on grant churn the way you would on a firewall rule change.`,
    },
    'net-17': {
      h: '2026 reality check',
      md: `QUIC tightens the dual-stack story. It runs over both v4 and v6 on the same UDP/443, and its Initial still exposes SNI — server_name in Zeek's quic.log — so a current sensor keeps hostname visibility across both stacks; the DCID/SCID connection IDs even survive address migration, which helps attribution on rotating v6 privacy addresses. The risks stack on top: DigiCert/Vercara list ODoH and ECH as emerging, and v6 ranges remain the least-logged side of most estates. Differently: extend the six-question audit with "does quic.log cover v6?" and "do blocklists apply to v6 UDP/443?" before writing any clean verdict.`,
    },
    'net-18': {
      h: '2026 reality check',
      md: `Routing-layer trust got a technique number. ATT&CK v18 (Oct 2025) added T1562.013 — Disable/Modify Network Device Firewall — putting attacks on the filtering and routing layer itself into the Enterprise catalog, and the major line has since advanced to v20.1 (Oct 2026): review technique-coverage mappings each release, not yearly. Fast flux (T1568.001) stays anchored for the resolve-churn you already hunt. Differently: BGP/OSPF anomalies and device config changes now triage like endpoint tampering — pull change tickets, routing diffs and management-plane auth logs before declaring "the path is fine, the host is lying."`,
    },
    'net-19': {
      h: '2026 reality check',
      md: `Threat Horizons H1 2026 reads like a cloud-networking casebook: UNC4899 living off the cloud with Cloud SQL Auth Proxy (database admin over Google's own channel), OAuth token abuse exporting Salesforce data in bulk, persistence on GitHub Actions runners — and 45 percent of intrusions exfiltrating silently over legitimate channels. VPC flow logs still matter, but the decisive telemetry moved to control-plane audit logs and SaaS audit trails, where the grant and the identity live. Differently: map which sanctioned channels can carry data out of the estate, baseline their session shapes on the wire, and alert on the conjunction — sanctioned destination, anomalous volume, fresh grant.`,
    },
    'net-20': {
      h: '2026 reality check',
      md: `Reconstruction in 2026 joins three witness classes: the wire, endpoint/identity, and SaaS/cloud audit logs. DDDR 2026 found 63 percent of intrusions involved data theft, and Threat Horizons' 45 percent silent-exfil figure explains why the wire alone undersells it — a bulk Salesforce export looks like any sanctioned API session. Keep wire timestamps as the skeleton: conn and quic logs still fix when, from where and at what size. But expect the "what left" answer to live in SaaS audit trails keyed on OAuth grants, and document the gap honestly when those logs are missing — an unlogged sanctioned channel is a reconstruction gap, not a clean result.`,
    },
    'net-21': {
      h: '2026 reality check',
      md: `Rule craft updated twice. JA3 is officially unmaintained — Salesforce's README says so and points to FoxIO's JA4 — so new rules should key on JA4 values (the official Zeek JA4+ package exposes JA4/JA4S/JA4H/JA4X and siblings), with ja4db.com as the reference corpus and the a_b_c partial-match format to defeat cipher-order randomization. And the v18 additions give writable rules: T1562.013 (network-device firewall tampering) maps to config-diff alerts, T1090.004 domain fronting is still live and maps to SNI-versus-hosting conjunction rules. Fingerprint churn — roughly yearly as TLS libraries update — means fingerprint rules need review cycles, not one-time deploys.`,
    },
    'net-22': {
      h: '2026 reality check',
      md: `The lesson's headline came true: Salesforce's ja3 README states the project is no longer actively maintained and points to FoxIO's JA4, and Zeek ships the official JA4+ package — JA4 through JA4N, including JA4D (DNS), JA4T (TCP), JA4SSH and JA4L latencies. The a_b_c partial-match format hunts stack families without hash-exact matches and defeats the cipher-order randomization that broke JA3; ja4db.com is the lookup table. Plan the churn: fingerprints move roughly yearly as TLS libraries update, so baseline seasonally, and read an estate-wide JA4 shift as a library update until proven otherwise — the conjunction discipline is unchanged.`,
    },
    'net-23': {
      h: '2026 reality check',
      md: `Zeek's quic.log slots straight into the RITA/Brim workflow: version, client_initial_dcid, server_scid, server_name, client_protocol, history — beacon hunts and distinct-destination counts now run over QUIC sessions, which matter at 40.8 percent of all websites (w3techs, Nov 2026). Add the 2026 destination classes to the same queries: api.telegram.org as a full C2/exfil channel (Silobreaker's Nov 2025 reporting on CyberEye RAT, Raven Stealer and Crimson7's fake-Chrome-update campaign), plus sanctioned SaaS endpoints joined against OAuth grants. The grammar is unchanged — regularity, rarity, newness, byte shape. The destination dictionary grew.`,
    },
    'net-24': {
      h: '2026 reality check',
      md: `The DigiCert/Vercara analysis (July 2025) sharpens this lesson's trade: DoT's dedicated port 853 is blockable with one rule, while DoH blends into 443 — the same reason clients and abusers prefer it (APNIC Labs put DoH at about 13.7 percent of global DNS traffic and growing). The defender path it describes is your policy middle path, updated: run internal/corporate DoH resolvers yourself, use DDR (Discovery of Designated Resolvers) so managed clients find them, and watch ODoH and ECH as the next visibility cliff. Your "no DNS but plenty of 443" pivot is now standard triage for whatever share remains plaintext.`,
    },
    'net-25': {
      h: '2026 reality check',
      md: `Deception extended to the channels 2026 attackers actually use: identity and sanctioned services. DDDR's 78 percent cloud-identity figure makes fake OAuth grants, decoy service principals and honeytokened SaaS accounts the cloud-era canaries — any touch is signal, the same near-zero false-positive math as a wire tripwire. Keep the network layer: canary DNS records and tripwire subnets still catch the recon that precedes cloud-identity abuse, and neither ATT&CK v18 nor v20.1 retired a single deception-relevant technique. The design rule survives intact — place canaries where only an intruder's next step touches them, on the wire and in the grant list alike.`,
    },
    'net-26': {
      h: '2026 reality check',
      md: `An honest 2026 update: neither ATT&CK v18 nor the current v20.1 line added wireless-specific techniques, and the rogue-AP/evil-twin playbook is unchanged — the threat matured on other wires. What crosses the air changed: QUIC/HTTP3 sits on 40.8 percent of all websites (w3techs, Nov 2026), so traffic mirrored at the controller or captured at the wireless edge is increasingly UDP/443 whose SNI shows only inside the QUIC Initial (server_name in Zeek's quic.log). Differently: wireless sensor health now includes QUIC-capable dissection, and "no TLS observed" on the wireless edge needs the same UDP/443 check the wired lessons teach before it means anything.`,
    },
    'net-27': {
      h: '2026 reality check',
      md: `Validation targets grew. Craft UDP/443 sessions whose Initial carries a real ClientHello and prove your sensors populate quic.log — version, server_name, client_protocol — rather than bare conn.log UDP rows; replay TLS ClientHellos with shuffled cipher orders and confirm the pipeline matches JA4's a_b_c partial format instead of breaking, because fingerprints churn roughly yearly as TLS libraries update. And ATT&CK v18's T1562.013 (Disable/Modify Network Device Firewall) is scriptable validation: exercise the config-diff alert and the management-plane alert, not just the sensor. Control: change windows, isolated ranges, never production — the etiquette is unchanged.`,
    },
    'net-28': {
      h: '2026 reality check',
      md: `The sensor-health checklist gained two rows. First, quic.log: native since Zeek analyzer v6.1, and with HTTP/3 on 40.8 percent of all websites an analyzer silently missing QUIC is a coverage incident, not a version preference — add a protocol-mix KPI (share of UDP/443 versus TCP web per sensor) so a sensor whose mix diverges from peers flags as mis-dissecting before it mis-detects. Second, JA4+: the official Zeek package replaces unmaintained ja3, and pipelines that skip the migration lose the a_b_c partial matching that tames fingerprint churn. Alert quality in 2026 starts with whether the sensor speaks the wire's current dialect.`,
    },
  },
  // --------------------------------------------------------
  // Two new lessons — topics that emerged after the core track
  // --------------------------------------------------------
  newLessons: [
    {
      id: 'netu-01', title: 'HTTP/3 and QUIC on the wire: the new blind spots and the evidence that remains', mins: 16,
      objectives: [
        'Explain what QUIC changes about the transport you monitor: one UDP handshake carrying TLS 1.3, encrypted framing, connection migration.',
        'Name the blind spots QUIC opens in TCP-era tooling — proxies, pattern engines, reassembly-based analysis — and the conclusions they quietly invalidate.',
        'Read Zeek quic.log fields — version, client_initial_dcid, server_scid, server_name, client_protocol, history — into session-level evidence.',
        'Hunt QUIC sessions with the shape grammar — regularity, rarity, byte asymmetry — plus transport-aware baselines and handshake fingerprints.',
        'Audit the estate for QUIC visibility and write the gaps as findings before an incident finds them first.',
      ],
      sections: [
        { h: 'Why the wire changed underneath you', md: `QUIC is the transport rewrite built for the web age: UDP instead of TCP, TLS 1.3 built directly into the handshake instead of layered on top, streams replacing segments, and a connection that can survive an address change (**connection migration**). **HTTP/3** is HTTP riding QUIC. Browsers made it the default path when both sides support it, and the adoption number is no longer niche: w3techs counted HTTP/3 on **40.8 percent of all websites** in November 2026, carried by Chrome, mobile operating systems and the major CDNs. For an analyst the consequence is simple and uncomfortable: "web traffic" no longer implies TCP, and every tool, filter, rule and habit that silently assumed TCP/443 now covers a shrinking share of the web — which is exactly the share your oldest detections were tuned on.` },
        { h: 'The blind spots QUIC creates', md: `Three gaps open at once. **Tooling:** anything that terminates or inspects TCP — forward proxies, legacy IPS pattern engines, reassembly-based extractors — never sees the QUIC session, because there is no TCP stream to reassemble; a proxy that logs every HTTPS URL will log nothing for h3 traffic it does not terminate. **Conclusions:** "no web traffic from this host" becomes an unverifiable claim the moment the sensor lacks a QUIC analyzer — Zeek grew a native quic.log in analyzer v6.1 precisely because the conn.log UDP rows were all analysts had. **Attribution:** the 5-tuple wobbles, because QUIC connections **migrate** — a session can survive a NAT rebinding or a Wi-Fi-to-cellular move that changes the client IP mid-conversation, and 0-RTT lets a resumed connection send data in its very first flight. None of this is evasion by definition; all of it is evasion by default against un-upgraded observers.` },
        { h: 'The evidence that remains', md: `QUIC encrypts aggressively, but it must announce itself. The **Initial packets** carry the TLS ClientHello in the clear, and that handshake still names the client and the destination: **SNI** (the hostname — \`server_name\` in Zeek's quic.log), **ALPN** (\`client_protocol\` — \`h3\` for HTTP/3), and the QUIC **version** (\`"1"\` or \`"quicv2"\`). It also carries the **connection IDs**: \`client_initial_dcid\` and \`server_scid\`, stable identifiers that follow the session across address migration — making them the join key when a connection changes IP mid-stream. Zeek's quic.log (native since analyzer v6.1) exposes all of these plus a \`history\` field tracing the handshake's packet types. And the transport-agnostic evidence never left at all: intervals, byte counts, durations and distinct-destination counts are protocol-independent — a beacon over QUIC is as machine-punctual as a beacon over TCP. The handshake names them; the shape convicts them.` },
        { h: 'Hunting on the new transport', md: `Every hunt in the C2 lesson transfers; add the transport axis. **Regularity:** per src-dst pair, compute interval CoV — a 60s±10s heartbeat over UDP/443 is the same finding it was over TCP/443. **Rarity:** estate baselines now need a protocol dimension — which hosts speak h3 at all, and to which destinations; a workstation that never used QUIC showing sustained h3 sessions is a question. **Fingerprints:** the ClientHello inside the Initial is a TLS handshake like any other, so the JA4 family's logic applies to it, and the official Zeek JA4+ package fingerprints what the sensor dissects — match it against ja4db.com and your own estate census. **Destination class:** the QUIC-era destination that matters most is the resolver you cannot see — DoH rides the same 443 — so distinct-destination counts and first-seen alerts must run over both transports. Hunt the conjunction: fresh SNI, non-baseline fingerprint, machine regularity — on either transport.` },
        { h: 'Operationalize before the incident', md: `The audit is short and pays for itself. **(1)** Which sensors emit quic.log — analyzer v6.1 or later? **(2)** Does your proxy terminate or pass UDP/443, and what does it log either way? **(3)** Do egress rules treat udp/443 as web — same categories, same blocklists — or is it an unwritten hole? **(4)** Does your SIEM parse quic.log fields, or will server_name die in an unparsed blob? **(5)** What fraction of your "web" traffic is QUIC per segment — a protocol-mix KPI that also catches sensors silently failing. Write every "no" as a finding, because an attacker who learns your stack is TCP-only gets the transport for free. And plan the next cliff now: DigiCert/Vercara's defender watchlist already names ODoH and ECH — the mechanisms that will start hiding the SNI this lesson depends on. Passive visibility is a depreciating asset; the teams that measure theirs will spend it deliberately.` },
      ],
      tips: [
        'Run the transport pair as one habit: tcp.port == 443 and udp.port == 443 side by side — the QUIC share of "web" becomes a number instead of a guess.',
        'quic.log server_name is passive hostname visibility for now — log what fraction of QUIC sessions carry it, because ECH will start shrinking that number.',
        'A QUIC session that changes client IP is not necessarily a new session: check the connection IDs (client_initial_dcid, server_scid) before splitting the timeline.',
        'Fingerprint churn is yearly, not eternal: re-baseline estate JA4 values seasonally, and read an estate-wide shift as a TLS library update until proven otherwise.',
        'An analyzer whose conn.log shows rich UDP/443 but has no ssl.log or quic.log counterpart is missing dissection, not seeing encrypted silence — that is a telemetry finding.',
      ],
      worked: {
        scenario: 'A hunt review flags WS-0142: six days of sessions to patch-sync.example riding UDP/443 — no TCP web traffic to that destination at all — roughly 1.6 KB up and 700 bytes down per session. Your sensor runs Zeek 6.3 (quic.log present) and the estate browser baseline is two JA4 values. The payload is QUIC-encrypted; you hold conn.log, quic.log and resolver logs.',
        steps: [
          { action: 'Rank the src-dst pairs by interval regularity', detail: 'Conn.log shows sessions to 198.51.100.60:443/udp every 60s±10s — mean 60, standard deviation 10, CoV 0.17, machine-grade. The shape grammar is transport-agnostic: this is the same number the C2 lesson convicted, now on a transport your old detections never parsed.' },
          { action: 'Confirm the transport story before any conclusion', detail: 'Zero TCP sessions to that destination across the window — the host\'s other browsing shows both tcp/443 and udp/443 to major CDNs, normal dual-stack behavior. To this one destination: QUIC only. A TCP-only sensor would have reported the workstation silent; that silence was the blind spot, not a defense.' },
          { action: 'Read the quic.log row field by field', detail: 'Version "1", client_protocol "h3", server_name patch-sync.example, client_initial_dcid 8d2f...a1, server_scid matching across all 612 sessions, history tracing Initial-Handshake-1RTT. The Initial named the destination and the client\'s intent — evidence that survives despite full payload encryption.' },
          { action: 'Join sessions across the connection IDs', detail: 'Two brief IP changes (a DHCP renew, then a Wi-Fi roam) split the 5-tuples mid-week; client_initial_dcid pins every session to one QUIC connection. The migration join keeps one 612-session timeline instead of three fragments — exactly the attribution habit the 5-tuple never needed on TCP.' },
          { action: 'Fingerprint the handshake against baseline and corpus', detail: 'The ClientHello inside the Initial yields a JA4 matching neither sanctioned browser value; the shape decodes as a Python TLS stack — the same toolkit class flagged in the March incident. ja4db.com lists it as a scripting-library fingerprint. That is a classification of software, not malware — the conjunction does the convicting.' },
          { action: 'Check freshness and estate rarity of the destination', detail: 'RDAP dates patch-sync.example 12 days before the first session; a 30-day resolver pass shows exactly one host ever resolved it — this one. Freshness plus single-host rarity plus non-baseline fingerprint plus machine regularity is a four-signal case, none of which required decrypting a payload.' },
          { action: 'Scope by SNI, fingerprint and connection IDs', detail: 'The scope query returns every host that resolved the domain (one), every host presenting that JA4 (this one, plus two build servers with an alibi), and every session sharing the connection IDs (the 612). The handoff to EDR names the one thing the wire cannot: which process owns the socket.' },
        ],
        verdict: 'The evidence establishes high-confidence C2 over HTTP/3: 612 sessions at 60s±10s to a 12-day-old domain, one QUIC connection joined by stable connection IDs across two IP changes, a Python-stack JA4 outside the browser baseline, and single-host rarity across the estate — all from handshake metadata and shape, none from payload. It does not establish what the implant downloaded, which instructions it executed, or who operates the domain; the first needs endpoint correlation, the second decryption at a sanctioned point, the third registrar and hosting abuse channels. The finding your SOC manager gets first is the audit one: a TCP-only observer would have seen nothing at all.',
      },
      mistakes: [
        'Equating "no TCP web traffic" with "no web traffic" — on a stack without QUIC analysis that sentence is a visibility artifact, and implants get the transport free.',
        'Treating every UDP/443 flow as unusable noise — the Initial still names the destination, the client protocol and the software stack; encryption hides the payload, not the introduction.',
        'Attributing QUIC sessions to a bare 5-tuple across connection migration — the connection IDs are the join key; splitting on an IP change shreds one timeline into fragments.',
        'Reading a missing quic.log as proof of no QUIC — check the analyzer version first; before 6.1 Zeek had no native QUIC analyzer and conn.log UDP rows were the whole story.',
        'Demanding decrypted content before acting — regularity, freshness, rarity and fingerprints convict on QUIC exactly as they did on TCP; the payload question goes to the endpoint team, not the wire.',
      ],
      practice: {
        guided: 'From the lesson quic.log excerpt, write the one-line classification per session — transport, version, SNI, ALPN — and mark which ones a TCP-only workflow would have missed. Then compute the CoV for the repeating pair and compare it to the 0.2 machine-grade threshold.',
        challenge: 'A workstation shows traffic to one destination split across tcp/443 and udp/443; only the UDP side repeats at 300s±30s. Write the two-hypothesis test (browser racing both transports versus an implant pinned to QUIC), name the fields that discriminate — server_name, JA4, byte shape, destination rarity — and state which conjunction upgrades it to a case.',
      },
      takeaway: 'QUIC made the web\'s default transport a protocol your oldest tooling cannot see, and 40.8 percent of websites is past the point where that is someone else\'s problem. The craft survives the transport change: the Initial still names the destination and the client, connection IDs out-attribute the 5-tuple, and regularity, rarity and freshness convict a beacon without a single decrypted byte. On shift that means running 443 as a two-transport pair, keeping quic.log and JA4 in the baseline census, and treating "no web traffic" as a claim your sensor stack has to earn.',
      killChain: ['Command and Control', 'Actions on Objectives'],
    },
    {
      id: 'netu-02', title: '2026 C2 channels: encrypted DNS, trusted-service fronting and social-platform beacons', mins: 18,
      objectives: [
        'Explain why 2026 intrusions favor sanctioned channels — 45 percent exfiltrated silently over legitimate channels (Threat Horizons H1 2026) — and what that does to wire-only detection.',
        'Hunt C2 and tunneling inside encrypted DNS: DoH blending into 443, the 13.7 percent share, and the defender path of internal resolvers and DDR discovery.',
        'Recognize trusted-service fronting on the wire — domain fronting (T1090.004) and living-off-the-cloud cases like Cloud SQL Auth Proxy and OAuth token abuse.',
        'Detect social-platform beacons: the Telegram Bot API as full C2/exfil infrastructure and the session shapes it produces.',
        'Design egress and hunting coverage per destination class, joining wire shape with OAuth grants and SaaS audit trails.',
      ],
      sections: [
        { h: 'The 2026 doctrine: use what is allowed out', md: `The defining C2 statistic of the year: Google Cloud Threat Horizons (H1 2026, covering H2 2025) found **45 percent of intrusions exfiltrated silently over legitimate channels** — headlined by the Salesloft Drift OAuth token abuse that drove bulk Salesforce API exports — and Microsoft's Digital Defense Report 2026 found **78 percent of attack techniques against critical infrastructure used cloud identity abuse** and **63 percent of intrusions involved data theft**. The 2026 implant does not build a channel; it rents one that already passes your egress rules. Google documented the whole genre as **living off the cloud**: UNC4899 administering a database through Cloud SQL Auth Proxy, persistence on GitHub Actions runners, data leaving as sanctioned API traffic. The wire still sees every session — it just sees TLS to a service your company actually uses, which is why this lesson is about shapes, identities and destination classes rather than payload signatures.` },
        { h: 'Encrypted DNS: the tunnel that moved into 443', md: `Encrypted DNS split into two very different problems. **DoT** wraps DNS in TLS on dedicated port 853 — visible, blockable with one rule. **DoH** wraps the same queries inside ordinary HTTPS on 443 — indistinguishable at the port level from any other web session, which is exactly why users, browsers and abusers prefer it: DigiCert/Vercara's July 2025 analysis cites APNIC Labs putting DoH at roughly **13.7 percent of global DNS traffic and growing**. ATT&CK keeps pace on paper: T1071.004 (DNS) and the T1568 sub-techniques remain the C2 anchors, and T1572 (Protocol Tunneling) now explicitly cites DNS-over-HTTPS tunneling. The detection math did not change — label length, entropy, per-host volume, NXDOMAIN ratios — but the placement did: the tunnel may now ride sessions toward a resolver-shaped destination you never see decrypted. The defender path is architectural: run internal corporate DoH resolvers, publish them via DDR (Discovery of Designated Resolvers) so managed clients find them, and watch ODoH/ECH as the next cliff.` },
        { h: 'Trusted-service fronting and living off the cloud', md: `**Domain fronting** — SNI pointing at a major CDN while the content routes to attacker infrastructure — is technique T1090.004, and the page is still live in the current ATT&CK line (last modified November 2026); C2 over Web Protocols is T1071.001, C2 via legitimate web services is the T1102 family, and exfiltration over alternative protocol is T1048. The 2026 cases industrialized the idea without needing new techniques: a stolen OAuth token (Salesloft Drift) turns Salesforce's own API into the exfil channel; Cloud SQL Auth Proxy turns Google's own authenticated tunnel into database administration; GitHub Actions runners become persistence the firewall was never meant to judge. What still leaks on the wire is **shape and identity**: POST-heavy, fixed-size, machine-regular sessions to sanctioned endpoints; volumes inconsistent with the service's normal role; and — the decisive half — the identity and grant churn in SaaS audit logs. Fronting hides the destination; it never hides the cadence.` },
        { h: 'Social-platform beacons: the Telegram Bot API', md: `Silobreaker's November 2025 reporting documented a full C2 stack operating through the **Telegram Bot API**: CyberEye RAT routing *all* of its command-and-control through Bot API calls, a PE32 ransomware family communicating entirely via the same channel, Raven Stealer exfiltrating credentials in real time, and the Crimson7 fake-Chrome-update campaign using it for exfiltration against a potential victim pool above 18,000. The appeal is brutal economics: api.telegram.org is a legitimate, trusted, TLS-wrapped service, the bot token is just a URL path element, and getUpdates/sendMessage polling produces small, regular HTTPS sessions — a beacon in the exact shape the C2 lesson taught you to find, pointed at a service nobody expects a workstation to touch. The wire-side tells are unchanged in kind: machine-regular intervals toward one destination, tiny fixed-size POST bodies, and — usually decisive — **estate rarity**, because the population of workstations with any legitimate reason to poll the Bot API is nearly zero.` },
        { h: 'Designing coverage for destination classes', md: `The 2026 hunting grammar adds one column: **destination class**. Keep regularity, rarity, newness and byte shape — then run them per class, not just per IP: resolver-shaped destinations (your DoH coverage), SaaS API endpoints joined against OAuth grants and service accounts, social platforms and bot APIs, developer infrastructure, fresh registrations via RDAP. Egress policy follows the same logic: sanctioned SaaS stays allowed, but sessions get baselined per class and the *conjunctions* alert — sanctioned destination plus anomalous volume, workstation plus never-before-seen platform, service account plus fresh grant plus bulk export. Threat Horizons' 45 percent and DDDR's 63 percent data-theft figures are the budget argument: silent exfil over legitimate channels is now the modal outcome, and a SOC that only hunts exotic infrastructure is calibrated to the threat of 2018. The craft is the same as ever; the destination dictionary is what you maintain.` },
      ],
      tips: [
        'Estate rarity is the cheapest Telegram detector you own: api.telegram.org in a workstation\'s resolver or Zeek logs is a question before any intel feed agrees.',
        'OAuth grants are network telemetry: inventory them, baseline the sessions they produce, and alert on grant churn like a firewall rule change.',
        'The DoH pivot is now "quiet resolver logs plus plenty of 443" — check internal-resolver coverage and DDR before declaring a host DNS-silent.',
        'POST-heavy, fixed-size, machine-regular sessions to a sanctioned endpoint convict on shape alone; fronting hides the destination, never the cadence.',
        'Scope every C2 hit by destination class — every host that touched the platform, every host with the grant — because implants rarely travel alone.',
      ],
      worked: {
        scenario: 'WS-0142 draws a hunt flag: sessions to api.telegram.org every 120s±20s at ~2 KB for eleven days, then one 180 MB upload-dominant session to files-share.example — a sanctioned file-sharing SaaS on the approved list. You hold Zeek conn/ssl logs, resolver logs, and the SaaS audit log for the file-share tenant (partial coverage). No endpoint data.',
        steps: [
          { action: 'Rank the src-dst pairs by regularity', detail: 'The Telegram pair repeats at 120s±20s — mean 120, deviation 20, CoV 0.17, machine-grade punctuality across eleven days. The shape is the classic beacon regardless of transport or service; a sanctioned destination does not exempt a session from the shape grammar.' },
          { action: 'Read what the session metadata still leaks', detail: 'SNI api.telegram.org, ALPN h2, POST-heavy sessions with fixed ~2 KB bodies and small responses — the API-polling pattern. Encrypted payload, but the introduction and the shape both speak: a workstation polling a bot API on schedule is the implant exchange pattern.' },
          { action: 'Check estate rarity for the destination class', detail: 'A 30-day resolver pass shows zero other hosts ever touched api.telegram.org, and no sanctioned inventory lists Telegram. Destination-class rarity is the decisive signal here: the population of workstations with a legitimate reason to poll the Bot API is nearly zero.' },
          { action: 'Join the sanctioned-channel session to the audit trail', detail: 'The 180 MB session maps in the file-share audit log to an upload by svc-reporting — a service account whose OAuth grant was created eight days before the transfer, outside change control. Grant freshness plus bulk volume is the conjunction the wire alone cannot see.' },
          { action: 'Read the exfil shape against the service\'s normal role', detail: '180 MB out, 2 MB in, over 22 minutes, starting 02:00 local — upload-dominant asymmetry in the wrong direction for a reporting service account, and off-hours. Sanctioned channels convict on volume-plus-role mismatch, which is why the SaaS baseline belongs in the hunt.' },
          { action: 'Pull the resolver and DoH picture for completeness', detail: 'Internal resolver logs show normal enterprise volume for WS-0142 and no resolver-shaped anomalies — the host did not tunnel DNS. Documenting the negative check keeps the report honest: encrypted-DNS coverage was tested, not assumed.' },
          { action: 'Scope by destination class and by grant', detail: 'Scope query one: every host that resolved api.telegram.org (one) and every host with sessions to the Bot API class (one). Scope query two: every principal holding the fresh grant (one service account) and every session it produced (the 180 MB plus two smaller runs). Both channels scope clean — one host, one identity.' },
          { action: 'Write the two-channel narrative for the handoff', detail: 'C2 over the Telegram Bot API (T1102-family, machine-regular POSTs to a zero-rarity platform) with exfiltration over a sanctioned SaaS (T1048-family shape, fresh OAuth grant) — one host, one likely operator window. EDR owns process attribution; the tenant admin owns the grant revocation and the audit trail.' },
        ],
        verdict: 'The evidence establishes a dual-channel intrusion on WS-0142: machine-regular C2 through the Telegram Bot API — eleven days at 120s±20s, fixed 2 KB POSTs, estate rarity near zero — followed by a 180 MB upload-dominant transfer through a sanctioned file-share SaaS under a service-account grant created eight days earlier. Both conclusions rest on shape, rarity and identity joins, not payload. It does not establish which bot token received the beacons, what the 180 MB contained, or whether other grants were touched — the first needs destination-side or registrar abuse reporting, the rest tenant-side audit. The report\'s loudest line is also the audit finding: both channels were individually "allowed," and only class-based rarity and grant-freshness separated them from Tuesday.',
      },
      mistakes: [
        'Clearing a destination because it is reputable — api.telegram.org and salesforce.com are legitimate services; the verdict lives in who talks to them, how often, at what size and under which grant.',
        'Hunting only exotic infrastructure while the exfil leaves through sanctioned SaaS — Threat Horizons\' 45 percent silent-exfil figure is the calibration error, not an edge case.',
        'Treating OAuth grants and SaaS audit logs as another team\'s telemetry — the 2026 exfil channel is invisible on the wire beyond a sanctioned-looking session.',
        'Reading fronted or CDN-destined traffic as benign because the SNI is a major provider — T1090.004 is still live; POST-heavy symmetry toward a CDN SNI is a question, not a relief.',
        'Declaring a host DNS-silent without testing encrypted DNS coverage — DoH rides 443; quiet resolver logs are a coverage question before they are a defense.',
        'Waiting for payload before acting on Bot API beacons — regularity, fixed sizing and estate rarity convict without decryption, exactly as they did for every channel before it.',
      ],
      practice: {
        guided: 'From the lesson session table, compute the CoV for the Bot API pair, mark which fields (SNI, ALPN, body size, interval) carry the verdict, and write the one-line destination-class rarity finding for the ticket.',
        challenge: 'A workstation POSTs 1.5 KB to a sanctioned analytics SaaS every 90s±15s during business hours only. Write the two-hypothesis test (telemetry SDK versus implant piggybacking a sanctioned endpoint), name the discriminating joins — grant freshness, service role, byte direction, estate rarity — and state which conjunction pages.',
      },
      takeaway: 'The 2026 wire\'s dominant C2 channels are ones your egress rules approve: encrypted DNS inside 443, domain fronting still alive on the technique pages, OAuth tokens turning sanctioned SaaS into exfil pipes, and social-platform Bot APIs carrying entire C2 stacks. Nothing about detection collapsed — shape, rarity, freshness and identity joins convict all of it — but the destination dictionary and the audit-log joins are now half the job. On shift that means hunting per destination class, treating OAuth grants as network telemetry, and trusting the conjunction of sanctioned destination with anomalous shape more than any reputation list.',
      killChain: ['Command and Control', 'Actions on Objectives'],
    },
  ],
  // --------------------------------------------------------
  // Knowledge checks — 5 questions per new lesson (server-side)
  // --------------------------------------------------------
  newQuiz: [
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
  ],
  // --------------------------------------------------------
  // Module assessment (rewind) — spans both new lessons
  // --------------------------------------------------------
  newRewind: {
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
  },
  // --------------------------------------------------------
  // The closing module that slots the new lessons in
  // --------------------------------------------------------
  newModule: {
    id: 'net401-m15',
    title: 'The 2026 Wire',
    blurb: 'The wire moved in 2025-2026: QUIC/HTTP3 carries 40.8 percent of all websites past TCP-era tooling, encrypted DNS rides inside 443, domain fronting is still live on the ATT&CK pages, and 45 percent of intrusions now exfiltrate silently over legitimate channels — OAuth-token abuse, sanctioned SaaS exports, even full C2 stacks on the Telegram Bot API. Two lessons on what the evidence still shows — QUIC Initial metadata, connection IDs, session shape, estate rarity, grant freshness — and how to hunt the 2026 wire before it hunts you. Closes with an advanced hunting lab over QUIC-era C2 and sanctioned-channel exfiltration telemetry.',
    lessonIds: ['netu-01', 'netu-02'],
    lab: lab('L3', 'hunt', ['c2', 'dns-network'], 'advanced', 'standard', 'academy-lab:net401-m15'),
    labTitle: 'Hunt QUIC-era C2 and sanctioned-channel exfiltration across a mixed transport telemetry set',
  },
  // --------------------------------------------------------
  // Sources — real pages opened during research
  // --------------------------------------------------------
  sources: [
    'https://attack.mitre.org/techniques/T1562/013/',
    'https://attack.mitre.org/techniques/T1090/004/',
    'https://attack.mitre.org/techniques/T1572/',
    'https://attack.mitre.org/techniques/T1048/',
    'https://w3techs.com/technologies/details/ce-http3/all/all',
    'https://docs.zeek.org/en/master/logs/quic.zeek.html',
    'https://github.com/salesforce/ja3',
    'https://github.com/FoxIO-LLC/ja4',
    'https://ja4db.com/',
    'https://www.microsoft.com/en-us/security/business/microsoft-digital-defense-report',
    'https://cloud.google.com/blog/topics/threat-intelligence',
    'https://www.silobreaker.com/blog/',
  ],
}
