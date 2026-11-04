// ============================================================
// CyberRange SOC — Field Glossary
// The vocabulary of the SOC floor, L1 → L3.
// ============================================================
import type { GlossaryTerm } from './academy-types'

export const FIELD_GLOSSARY: GlossaryTerm[] = [
  // --- core concepts ---
  { term: 'SOC', def: 'Security Operations Center — the team + platform that monitors, detects, triages and responds to threats 24/7.' },
  { term: 'MTTD', def: 'Mean Time To Detect — average time from compromise to detection. The metric a SOC exists to shrink.' },
  { term: 'MTTR', def: 'Mean Time To Respond/Resolve — average time from detection to containment/closure.' },
  { term: 'Dwell time', def: 'How long an attacker operates undetected. Global average is measured in days/weeks; elite SOCs push it to hours.' },
  { term: 'True Positive (TP)', def: 'The detected behavior is malicious and real.' },
  { term: 'False Positive (FP)', def: 'The detection misfired on legitimate activity. FP reason codes feed detection tuning.' },
  { term: 'Benign True Positive (BTP)', def: 'The behavior happened but is authorized (pentest, scanner, new tooling) — still documented.' },
  { term: 'Severity vs Priority', def: 'Severity = how bad if true. Priority = what you do about it now (severity × asset value × confidence).' },
  { term: 'CIA triad', def: 'Confidentiality, Integrity, Availability — the three properties security protects.' },
  { term: 'Defense in depth', def: 'Layered controls so a single failure is not a breach: network, endpoint, identity, data, monitoring.' },
  { term: 'Least privilege', def: 'Every identity gets the minimum access needed — the principle that limits blast radius of any compromise.' },

  // --- platforms & data ---
  { term: 'SIEM', def: 'Security Information & Event Management — centralized log collection, correlation, search and alerting (Splunk, Sentinel, Elastic).' },
  { term: 'SOAR', def: 'Security Orchestration, Automation & Response — playbook automation across tools: enrichment, containment actions, approval gates.' },
  { term: 'EDR / XDR', def: 'Endpoint (Extended) Detection & Response — endpoint telemetry plus response actions (isolate, quarantine, collect).' },
  { term: 'NDR', def: 'Network Detection & Response — network-derived detection (Zeek-style analytics, metadata, sometimes full packet).' },
  { term: 'UEBA / UBA', def: 'User & Entity Behavior Analytics — per-entity baselines flagging deviations (first-seen, rarity, statistical outliers).' },
  { term: 'Sysmon', def: 'Free Microsoft driver providing rich Windows telemetry: process creation with command lines, network connections, LSASS access, DNS per process.' },
  { term: 'pcap', def: 'Packet capture — raw network traffic recording. Ground truth for what actually crossed the wire; retention is usually short.' },
  { term: 'Zeek', def: 'Network analysis framework producing structured metadata logs (conn, dns, http, ssl, files) from live or captured traffic.' },
  { term: 'CEF / LEEF', def: 'Common Event Format / Log Event Extended Format — structured syslog formats used by security appliances.' },
  { term: 'DLP', def: 'Data Loss Prevention — endpoint/network/CASB controls detecting and blocking sensitive-data egress.' },
  { term: 'CASB', def: 'Cloud Access Security Broker — visibility and policy for SaaS usage; API mode sees what happened in the tenant.' },

  // --- network ---
  { term: 'RFC 1918', def: 'Private IP space: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16. First triage reflex: is source internal or external?' },
  { term: 'NAT', def: 'Network Address Translation — many hosts share one public IP; always request pre-NAT addresses in logs.' },
  { term: 'JA3 / JA4', def: 'TLS client/server fingerprint of the handshake — identifies the client library. Malware ≠ browser fingerprint.' },
  { term: 'SNI', def: 'Server Name Indication — the hostname in the TLS ClientHello; leaks the destination despite encryption.' },
  { term: 'DNS tunneling', def: 'Encoding data inside DNS queries (high-entropy subdomains, TXT records) to exfiltrate through firewalls.' },
  { term: 'Domain fronting', def: 'Hiding C2 behind a CDN: SNI shows a legitimate domain, Host header routes to attacker infrastructure.' },

  // --- attacks ---
  { term: 'IOC', def: 'Indicator of Compromise — observable artifact (hash, IP, domain, URL, mutex) suggesting compromise.' },
  { term: 'TTP', def: 'Tactics, Techniques & Procedures — how an adversary operates. TTPs are the durable, hard-to-change layer of threat intel.' },
  { term: 'C2 (Command & Control)', def: 'The channel compromised hosts use to receive attacker instructions — often HTTP(S) or DNS, hidden in timing and metadata.' },
  { term: 'Beaconing', def: 'Regular, low-jitter callbacks from an implant. Detected by connection-interval regularity (low coefficient of variation).' },
  { term: 'Lateral movement', def: 'Attacker expansion from patient zero to other hosts — SMB, RDP, WinRM, stolen credentials, type-3 logons.' },
  { term: 'Persistence', def: 'Mechanisms ensuring survival after reboot: Run keys, scheduled tasks, services, WMI subscriptions, SSH keys.' },
  { term: 'LOLBins', def: 'Living-Off-the-Land binaries — trusted system tools (certutil, mshta, rundll32) abused to download/execute code.' },
  { term: 'Fileless attack', def: 'Execution in memory (PowerShell, .NET, injection) with minimal disk artifacts — memory forensics is the counter.' },
  { term: 'Dropper / Loader', def: 'Staged malware: a dropper fetches a loader that unpacks the real payload in memory.' },
  { term: 'Infostealer', def: 'Malware harvesting browser passwords, cookies and session tokens — powers later session-hijack logins.' },
  { term: 'Double extortion', def: 'Ransomware that exfiltrates data before encrypting, then threatens both downtime and leak.' },
  { term: 'BEC', def: 'Business Email Compromise — payment/credential fraud via spoofed or compromised executive mailboxes. No payload required.' },
  { term: 'Phishing / Spearphishing', def: 'Mass or targeted email fraud delivering links, attachments, or pure social engineering.' },
  { term: 'Password spraying', def: 'One likely password tried against many accounts — defeats lockout policies and hides in low failure counts.' },
  { term: 'Brute force', def: 'Many password guesses against one account; visible as authentication failure storms.' },
  { term: 'Credential stuffing', def: 'Replaying username/password pairs from other breaches against your login endpoints.' },

  // --- identity ---
  { term: 'Kerberos', def: 'AD ticket-based authentication: KDC issues TGTs; services accept STs. Ticket attacks live here.' },
  { term: 'Kerberoasting', def: 'Requesting service tickets and cracking them offline — weak service-account passwords fall fast.' },
  { term: 'Golden ticket', def: 'Forged TGT signed with the KRBTGT account hash — total domain control until KRBTGT is reset twice.' },
  { term: 'DCSync', def: 'Impersonating DC replication to dump the credential database (mimikatz DCSync).' },
  { term: 'Pass-the-hash', def: 'Authenticating with a stolen NTLM hash directly — no password needed; why resets alone do not evict attackers.' },
  { term: 'Impossible travel', def: 'Two geographically implausible logins in a short window — usually stolen session cookies, VPN exits, or MFA abuse.' },
  { term: 'MFA fatigue', def: 'Spamming push approvals until a user accepts. Number matching and FIDO2 kill it.' },
  { term: 'AiTM phishing', def: 'Adversary-in-the-middle proxy pages that harvest passwords AND the authenticated session token.' },
  { term: 'OAuth consent phishing', def: 'Tricking users into granting a malicious app legitimate API access to their mail/files.' },

  // --- intel & frameworks ---
  { term: 'MITRE ATT&CK', def: 'Knowledge base of adversary tactics & techniques — the shared language for detection coverage and adversary emulation.' },
  { term: 'Pyramid of Pain', def: 'Ranking of indicators by attacker pain when blocked: hashes (trivial) → TTPs (agonizing). Hunt behavior, not just IOCs.' },
  { term: 'STIX / TAXII', def: 'Standard formats/transport for machine-readable threat intel exchange.' },
  { term: 'Kill chain', def: 'Lockheed Martin intrusion phases: recon → weaponize → deliver → exploit → install → C2 → actions on objectives.' },

  // --- vulns ---
  { term: 'CVE / CVSS', def: 'Common Vulnerabilities & Exposures (IDs) / scoring system (0-10 technical severity). Context-blind on its own.' },
  { term: 'EPSS', def: 'Exploit Prediction Scoring System — probability a CVE is exploited in the wild within ~30 days.' },
  { term: 'KEV', def: 'CISA Known Exploited Vulnerabilities catalog — actively exploited now; outranks unexploited high CVSS.' },
  { term: 'Zero-day', def: 'Exploited vulnerability with no vendor patch available — mitigation and hunting, not patching, are the response.' },

  // --- forensics & hunting ---
  { term: 'DFIR', def: 'Digital Forensics & Incident Response — evidence-grade investigation plus containment/recovery operations.' },
  { term: 'Chain of custody', def: 'Documented history of evidence handling (who, what, when, hashes) — without it, evidence loses legal weight.' },
  { term: 'Order of volatility', def: 'Acquire evidence most-fragile-first: memory → network state → processes → disk.' },
  { term: 'MFT / USN journal', def: 'NTFS artifacts: the master file table (every file that existed) and its change journal — defeats timestomping.' },
  { term: 'Prefetch', def: 'Windows execution artifact (.pf) recording binaries that ran, with run counts and last times.' },
  { term: 'SRUM', def: 'System Resource Usage Monitor — per-app network usage history; the exfiltration accountant.' },
  { term: 'YARA', def: 'Rule language for identifying malware by strings/opcodes/imports — the portable artifact of malware analysis.' },
  { term: 'Sigma', def: 'Vendor-neutral detection rule format (YAML) compiled to SIEM query languages — detections as code.' },
  { term: 'Atomic Red Team', def: 'Library of small test scripts that execute ATT&CK techniques for detection validation.' },
  { term: 'Threat hunting', def: 'Human-driven, hypothesis-based search for adversaries that evaded detection — outcome: detection, data gap, or documented absence.' },
  { term: 'Purple team', def: 'Red executes known techniques transparently while blue measures detection live — the SOC testing harness.' },
  { term: 'Incident Commander (IC)', def: 'The person who runs a major incident (decisions, priorities, comms) without doing the technical workstreams.' },
  { term: 'MSSP', def: 'Managed Security Service Provider — an outsourced SOC watching many customer environments.' },
  // --- networking (NET-401) ---
  { term: 'OSI model', def: '7-layer map of networking (Physical→Application) — the analyst\'s evidence map: IPs are L3, ports L4, URLs L7.' },
  { term: 'TCP', def: 'Connection-oriented transport: 3-way handshake, ordered reliable delivery, flags (SYN/ACK/FIN/RST). Carries most enterprise traffic.' },
  { term: 'UDP', def: 'Connectionless transport — send and hope. Carries DNS, DHCP, NTP, VoIP and QUIC; no handshake means UDP scans and tunnels are stealthy.' },
  { term: 'Three-way handshake', def: 'TCP setup: SYN → SYN-ACK → ACK. SYNs without completion = scanning or SYN flood.' },
  { term: 'Port', def: '0–65535 service identifier on a host. Destination port = service targeted; source port = conversation ticket (ephemeral).' },
  { term: 'CIDR', def: 'Prefix notation for address ranges (/24 = 256 addresses). The first question of every network triage: which subnet is this in?' },
  { term: 'ARP', def: 'Layer-2 protocol resolving IP→MAC inside a subnet. Poisonable — one host claiming the gateway\'s IP is a man-in-the-middle.' },
  { term: 'MAC address', def: '48-bit hardware NIC identifier (aa:bb:cc:…). Survives IP changes; identifies the physical device behind any connection.' },
  { term: 'VLAN', def: 'Logical segmentation of a switch. Traffic between VLANs must route — and get logged; intra-VLAN traffic is the classic blind spot.' },
  { term: 'Default gateway', def: 'The router a host hands every non-local packet to — first hop out of the subnet and a natural chokepoint for policy and logging.' },
  { term: 'DHCP', def: 'Protocol leasing IP configs to hosts (DORA). Lease tables are the Rosetta stone mapping IPs to MAC/hostname over time.' },
  { term: 'NTP', def: 'Network Time Protocol (UDP 123). Clock skew breaks timeline correlation — always verify NTP health before building a case timeline.' },
  { term: 'ICMP', def: 'Ping/liveness protocol — and a covert channel. Oversized or unusually frequent ICMP from one host = tunneling candidate.' },
  { term: 'DNS', def: 'Name→IP resolution. Logged at your resolvers, high-signal: nearly every intrusion touches it (beacons, DGAs, tunneling).' },
  { term: 'Recursive resolver', def: 'DNS server that walks the hierarchy (root→TLD→authoritative) on a client\'s behalf and caches answers for the TTL.' },
  { term: 'NXDOMAIN', def: '"Domain does not exist" DNS answer. A workstation producing thousands of them is the classic DGA signature.' },
  { term: 'DGA', def: 'Domain Generation Algorithm — malware computes thousands of candidate domains and resolves them all, connecting to the few registered.' },
  { term: 'NetFlow / IPFIX', def: 'Router-exported flow census: who/when/how-much, no content. The cheapest source for scoping "every host that touched X".' },
  { term: 'TLS certificate', def: 'Signed identity document for a domain (SAN, issuer, validity). Fresh cert + fresh domain + odd hosting = attacker infrastructure fingerprint.' },
  { term: 'QUIC / HTTP3', def: 'HTTP over UDP/443. Blinds TCP-only inspection; treat "no web traffic" findings with suspicion until UDP/QUIC is checked.' },
  { term: 'DMZ', def: 'Sacrificial zone for internet-facing services, walled off from internals. DMZ→internal lateral traffic is an automatic escalation.' },
  { term: 'NGFW', def: 'Next-gen firewall — L7 application ID, user identity, URL categories, TLS inspection. Its logs say what a stateful firewall structurally could not see.' },
  { term: 'Forward proxy', def: 'Egress chokepoint requesting all client web traffic itself — full HTTP metadata and policy enforcement in one place.' },
  { term: 'LLMNR poisoning', def: 'Answering Windows broadcast name-resolution (LLMNR/NBT-NS) as the impersonated server to capture NetNTLM credentials — the no-exploit lateral starter.' },
  { term: 'CoV (beacon regularity)', def: 'Coefficient of variation of connection intervals — interval spread ÷ mean. Humans bursty (>1), machines punctual (<0.3); the beacon detector.' },
]
