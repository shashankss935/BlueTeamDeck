// ============================================================
// SOC Simulator — Threat intelligence, campaigns, ATT&CK matrix
// and vulnerability management datasets (platform-side).
// ============================================================

export interface Ioc {
  id: string
  type: 'IP' | 'Domain' | 'Hash' | 'URL' | 'Email'
  value: string
  source: string
  tags: string[]
  confidence: 'High' | 'Medium' | 'Low'
  firstSeen: string
  lastSeen: string
  notes: string
  campaign: string
}

export const IOCS: Ioc[] = [
  { id: 'ioc-1', type: 'IP', value: '185.220.101.34', source: 'AlienVault OTX', tags: ['Tor Exit', 'C2'], confidence: 'High', firstSeen: '2024-01-02', lastSeen: '2026-10-28', notes: 'Tor exit node relaying Cobalt Strike traffic', campaign: 'Operation Silent Chirp' },
  { id: 'ioc-2', type: 'Domain', value: 'secure-bank-login.com', source: 'PhishTank', tags: ['Phishing', 'Credential Theft'], confidence: 'High', firstSeen: '2024-01-05', lastSeen: '2026-10-30', notes: 'Look-alike banking portal, AiTM kit behind it', campaign: 'Operation Silent Chirp' },
  { id: 'ioc-3', type: 'Hash', value: 'a3f2b8c1d4e5f6a7b8c9d0e1', source: 'VirusTotal', tags: ['Emotet', 'Dropper'], confidence: 'High', firstSeen: '2023-12-20', lastSeen: '2026-10-27', notes: 'Emotet variant, 56/72 detections', campaign: 'Operation Iron Wasp' },
  { id: 'ioc-4', type: 'IP', value: '45.155.205.99', source: 'AbuseIPDB', tags: ['Brute Force', 'SSH'], confidence: 'Medium', firstSeen: '2026-01-08', lastSeen: '2026-10-29', notes: 'Sustained SSH spraying against edge devices', campaign: 'Unattributed' },
  { id: 'ioc-5', type: 'Domain', value: 'g00gle-analytics.xyz', source: 'URLhaus', tags: ['Malware Distribution'], confidence: 'High', firstSeen: '2026-01-10', lastSeen: '2026-10-30', notes: 'Fake analytics domain serving loader payloads', campaign: 'Operation Iron Wasp' },
  { id: 'ioc-6', type: 'IP', value: '91.243.44.17', source: 'CINS Army', tags: ['Scanner', 'Recon'], confidence: 'Medium', firstSeen: '2026-01-01', lastSeen: '2026-10-26', notes: 'Masscan-style scanning, multiple ports', campaign: 'Unattributed' },
  { id: 'ioc-7', type: 'Hash', value: '7d2e8f1a3b4c5d6e9f0a1b2c', source: 'MalwareBazaar', tags: ['Ransomware', 'LockBit'], confidence: 'High', firstSeen: '2026-01-12', lastSeen: '2026-10-29', notes: 'LockBit 3.0 builder output, active in the wild', campaign: 'Operation Iron Wasp' },
  { id: 'ioc-8', type: 'Domain', value: 'micros0ft-update.net', source: 'PhishTank', tags: ['Phishing', 'Typosquat'], confidence: 'High', firstSeen: '2026-01-06', lastSeen: '2026-10-28', notes: 'Microsoft impersonation for fake update pushes', campaign: 'Operation Silent Chirp' },
  { id: 'ioc-9', type: 'URL', value: 'https://cdn-metrics-js.top/gate.php', source: 'EmergingThreats', tags: ['C2', 'Loader'], confidence: 'High', firstSeen: '2026-02-14', lastSeen: '2026-10-30', notes: 'PHP gate endpoint for Bumblebee loader', campaign: 'Operation Iron Wasp' },
  { id: 'ioc-10', type: 'IP', value: '162.247.74.201', source: 'Spamhaus', tags: ['Botnet', 'Proxy'], confidence: 'High', firstSeen: '2025-11-30', lastSeen: '2026-10-27', notes: 'Residential proxy node used for abuse', campaign: 'Unattributed' },
  { id: 'ioc-11', type: 'Email', value: 'it-helpdesk@sharep0int-docs.com', source: 'OpenPhish', tags: ['Phishing', 'BEC'], confidence: 'High', firstSeen: '2026-03-02', lastSeen: '2026-10-29', notes: 'IT-impersonation phish with macro docs', campaign: 'Operation Silent Chirp' },
  { id: 'ioc-12', type: 'Hash', value: 'f00dcafe1234567890abcdef', source: 'VirusTotal', tags: ['Cobalt Strike', 'Beacon'], confidence: 'High', firstSeen: '2026-04-19', lastSeen: '2026-10-30', notes: 'Cobalt Strike beacon, sleep 60s jitter 20%', campaign: 'Operation Silent Chirp' },
  { id: 'ioc-13', type: 'Domain', value: 'teamviewer-support.info', source: 'AbuseIPDB', tags: ['Scam', 'Remote Access'], confidence: 'Medium', firstSeen: '2026-05-11', lastSeen: '2026-10-25', notes: 'Fake support portal pushing RAT installers', campaign: 'Unattributed' },
  { id: 'ioc-14', type: 'IP', value: '45.83.66.201', source: 'GreyNoise', tags: ['Exploit', 'ProxyLogon'], confidence: 'High', firstSeen: '2026-06-07', lastSeen: '2026-10-28', notes: 'Actively exploiting unpatched mail servers', campaign: 'Operation Iron Wasp' },
]

export interface Campaign {
  id: string
  name: string
  actor: string
  motivation: string
  ttps: string[]
  targets: string
  status: 'Active' | 'Monitoring' | 'Dormant'
  iocCount: number
  summary: string
}

export const CAMPAIGNS: Campaign[] = [
  {
    id: 'c1', name: 'Operation Silent Chirp', actor: 'SCARLET SPARROW (suspected)', motivation: 'Espionage + financial gain',
    ttps: ['T1566.002', 'T1078', 'T1528', 'T1071.001'], targets: 'Finance & HR staff at mid-size enterprises', status: 'Active', iocCount: 5,
    summary: 'AiTM phishing stealing session tokens, then illicit OAuth grants for mail access and quiet data collection. Session-token theft defeats MFA — watch for impossible-travel + consent anomalies together.',
  },
  {
    id: 'c2', name: 'Operation Iron Wasp', actor: 'CRIMSON HORNET (ransomware affiliate)', motivation: 'Financial (ransomware + extortion)',
    ttps: ['T1566.001', 'T1204.002', 'T1021.002', 'T1486'], targets: 'Manufacturing & healthcare, VPN edge devices', status: 'Active', iocCount: 5,
    summary: 'Phishing + exposed-service exploitation → loader → Cobalt Strike → LockBit deployment with double extortion. Dwell time averages 9 days before detonation — early C2 detection is the best break in the chain.',
  },
  {
    id: 'c3', name: 'Unattributed scanning cluster', actor: 'Unknown', motivation: 'Opportunistic access',
    ttps: ['T1046', 'T1110.001'], targets: 'Any internet-facing SSH/RDP/VPN', status: 'Monitoring', iocCount: 4,
    summary: 'Rotating residential-proxy scanners mass-testing credentials on edge devices. Low sophistication but constant pressure; feeds the victim pool for more advanced actors.',
  },
]

// ---------------- MITRE ATT&CK ----------------
export interface Technique {
  id: string
  name: string
  detectionCoverage: number // 0-100
}

export const MITRE_MATRIX: Array<{ tactic: string; techniques: Technique[] }> = [
  { tactic: 'Reconnaissance', techniques: [{ id: 'T1595', name: 'Active Scanning', detectionCoverage: 72 }] },
  { tactic: 'Initial Access', techniques: [{ id: 'T1566', name: 'Phishing', detectionCoverage: 81 }, { id: 'T1190', name: 'Exploit Public App', detectionCoverage: 64 }] },
  { tactic: 'Execution', techniques: [{ id: 'T1059', name: 'Scripting Interpreter', detectionCoverage: 77 }, { id: 'T1204', name: 'User Execution', detectionCoverage: 69 }] },
  { tactic: 'Persistence', techniques: [{ id: 'T1547', name: 'Boot/Logon Autostart', detectionCoverage: 58 }, { id: 'T1136', name: 'Create Account', detectionCoverage: 47 }] },
  { tactic: 'Privilege Escalation', techniques: [{ id: 'T1548', name: 'Abuse Elevation Control', detectionCoverage: 61 }, { id: 'T1611', name: 'Escape to Host', detectionCoverage: 39 }] },
  { tactic: 'Defense Evasion', techniques: [{ id: 'T1078', name: 'Valid Accounts', detectionCoverage: 55 }, { id: 'T1027', name: 'Obfuscation', detectionCoverage: 42 }] },
  { tactic: 'Credential Access', techniques: [{ id: 'T1110', name: 'Brute Force', detectionCoverage: 83 }, { id: 'T1558', name: 'Kerberos tickets', detectionCoverage: 52 }] },
  { tactic: 'Discovery', techniques: [{ id: 'T1046', name: 'Network Service Discovery', detectionCoverage: 78 }] },
  { tactic: 'Lateral Movement', techniques: [{ id: 'T1021', name: 'Remote Services', detectionCoverage: 66 }, { id: 'T1047', name: 'WMI', detectionCoverage: 59 }] },
  { tactic: 'Collection', techniques: [{ id: 'T1005', name: 'Data from Local System', detectionCoverage: 48 }] },
  { tactic: 'Command & Control', techniques: [{ id: 'T1071', name: 'App Layer Protocol', detectionCoverage: 71 }, { id: 'T1573', name: 'Encrypted Channel', detectionCoverage: 63 }] },
  { tactic: 'Exfiltration', techniques: [{ id: 'T1048', name: 'Alternative Protocol', detectionCoverage: 57 }, { id: 'T1052', name: 'Physical Medium', detectionCoverage: 31 }] },
  { tactic: 'Impact', techniques: [{ id: 'T1486', name: 'Data Encrypted (Ransomware)', detectionCoverage: 74 }, { id: 'T1498', name: 'DoS', detectionCoverage: 68 }] },
]

export const MITRE_LOOKUP: Record<string, { name: string; tactic: string; description: string }> = {
  T1110: { name: 'Brute Force', tactic: 'Credential Access', description: 'Repeatedly attempting to guess credentials — includes password guessing (T1110.001) and spraying (T1110.003).' },
  T1566: { name: 'Phishing', tactic: 'Initial Access', description: 'Adversary sends emails with links (T1566.002) or attachments (T1566.001) to gain initial access.' },
  T1078: { name: 'Valid Accounts', tactic: 'Defense Evasion / Persistence / Priv Esc', description: 'Using legitimate stolen credentials to blend in — bypasses many controls since activity "looks authorized".' },
  T1059: { name: 'Command & Scripting Interpreter', tactic: 'Execution', description: 'Abusing PowerShell (T1059.001), bash, etc. to execute code — extremely common post-compromise.' },
  T1071: { name: 'Application Layer Protocol', tactic: 'Command and Control', description: 'C2 over web (T1071.001) or DNS (T1071.004) protocols to blend with normal traffic.' },
  T1048: { name: 'Exfiltration Over Alternative Protocol', tactic: 'Exfiltration', description: 'Stealing data over unusual channels (cloud storage, DNS) to evade DLP focused on standard egress.' },
  T1486: { name: 'Data Encrypted for Impact', tactic: 'Impact', description: 'Ransomware — encrypting victim data to extort payment.' },
  T1046: { name: 'Network Service Discovery', tactic: 'Discovery', description: 'Port/network scanning to map targets and find exposed services.' },
  T1190: { name: 'Exploit Public-Facing Application', tactic: 'Initial Access', description: 'Exploiting internet-facing app vulnerabilities (SQLi, deserialization, known CVEs).' },
  T1047: { name: 'Windows Management Instrumentation', tactic: 'Execution', description: 'WMI abuse for remote execution and lateral movement without dropping tools.' },
  T1021: { name: 'Remote Services', tactic: 'Lateral Movement', description: 'Moving between systems via SMB, RDP, WinRM, PsExec-style service creation.' },
  T1558: { name: 'Steal or Forge Kerberos Tickets', tactic: 'Credential Access', description: 'Kerberoasting (T1558.003) — requesting service tickets to crack offline.' },
  T1548: { name: 'Abuse Elevation Control Mechanism', tactic: 'Privilege Escalation', description: 'Abusing sudo (T1548.003), UAC bypasses, or privileged containers.' },
  T1528: { name: 'Steal Application Access Token', tactic: 'Credential Access', description: 'Illicit OAuth consent grants — app tokens survive password resets.' },
  T1552: { name: 'Unsecured Credentials', tactic: 'Credential Access', description: 'Finding keys in repos, images, logs (T1552.007 = container API keys).' },
  T1052: { name: 'Exfiltration Over Physical Medium', tactic: 'Exfiltration', description: 'Copying data to USB/removable media (T1052.001) — insider-threat staple.' },
  T1195: { name: 'Supply Chain Compromise', tactic: 'Initial Access', description: 'Compromising dependencies or build pipelines (T1195.002 = software supply chain).' },
  T1498: { name: 'Network Denial of Service', tactic: 'Impact', description: 'Volumetric or protocol DoS to exhaust availability.' },
  T1611: { name: 'Escape to Host', tactic: 'Privilege Escalation', description: 'Breaking out of a container to the node — privileged pods, runtime sockets.' },
}

// ---------------- Vulnerability management ----------------
export type VulnStatus = 'Open' | 'Assigned' | 'Remediating' | 'Patched' | 'Risk-Accepted'

export interface Vuln {
  id: string
  cve: string
  title: string
  cvss: number
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  epss: number        // 0-100, probability of exploitation
  kev: boolean        // CISA Known Exploited Vulnerability
  host: string
  assetCriticality: 'Tier-0' | 'Tier-1' | 'Tier-2' | 'Tier-3'
  internetFacing: boolean
  port: string
  status: VulnStatus
  ageDays: number
  slaDays: number
  assignedTo?: string
  description: string
}

export const VULNS: Vuln[] = [
  { id: 'v1', cve: 'CVE-2024-21762', title: 'FortiOS SSL-VPN out-of-bounds write (RCE)', cvss: 9.8, severity: 'Critical', epss: 96, kev: true, host: 'vpn-gateway', assetCriticality: 'Tier-0', internetFacing: true, port: '443', status: 'Open', ageDays: 3, slaDays: 7, description: 'Unauthenticated remote code execution via crafted HTTP requests to the SSL-VPN web portal. Actively exploited in the wild — patch immediately or isolate the VPN.' },
  { id: 'v2', cve: 'CVE-2024-3400', title: 'PAN-OS GlobalProtect command injection', cvss: 10.0, severity: 'Critical', epss: 92, kev: true, host: 'prod-web-02', assetCriticality: 'Tier-1', internetFacing: true, port: '443', status: 'Remediating', ageDays: 2, slaDays: 7, description: 'Command injection in GlobalProtect gateways/firewalls enabling unauthenticated RCE as root. Fix scheduled with network team.' },
  { id: 'v3', cve: 'CVE-2021-44228', title: 'Apache Log4j2 JNDI lookup RCE (Log4Shell)', cvss: 10.0, severity: 'Critical', epss: 97, kev: true, host: 'app-server-03', assetCriticality: 'Tier-1', internetFacing: false, port: '8080', status: 'Open', ageDays: 45, slaDays: 7, description: 'Classic Log4Shell — JNDI lookups in log messages allow RCE. Internal-only exposure reduces urgency slightly, but lateral paths exist. The 45-day age breaches the 7-day critical SLA.' },
  { id: 'v4', cve: 'CVE-2023-34362', title: 'MOVEit Transfer SQL injection', cvss: 9.8, severity: 'Critical', epss: 95, kev: true, host: 'file-server-01', assetCriticality: 'Tier-1', internetFacing: true, port: '443', status: 'Open', ageDays: 6, slaDays: 7, description: 'SQL injection leading to RCE and mass data theft (CL0P campaigns). SLA breach imminent — one day left.' },
  { id: 'v5', cve: 'CVE-2023-46805', title: 'Ivanti Connect Secure SSRF + auth bypass', cvss: 8.3, severity: 'High', epss: 84, kev: true, host: 'vpn-gateway', assetCriticality: 'Tier-0', internetFacing: true, port: '443', status: 'Remediating', ageDays: 10, slaDays: 30, description: 'Chained SSRF + auth bypass on Ivanti VPN appliances. Mitigation applied, permanent fix in patch window.' },
  { id: 'v6', cve: 'CVE-2024-23897', title: 'Jenkins CLI arbitrary file read', cvss: 8.6, severity: 'High', epss: 62, kev: false, host: 'ci-runner-02', assetCriticality: 'Tier-2', internetFacing: false, port: '8080', status: 'Open', ageDays: 5, slaDays: 30, description: 'CLI argument parser can read arbitrary files (including secrets) via crafted commands. Rotate CI credentials as part of remediation.' },
  { id: 'v7', cve: 'CVE-2023-22515', title: 'Confluence broken access control', cvss: 8.3, severity: 'High', epss: 58, kev: true, host: 'app-server-03', assetCriticality: 'Tier-2', internetFacing: false, port: '8090', status: 'Patched', ageDays: 15, slaDays: 30, description: 'Unauthenticated attacker can create admin accounts. Already patched — verify rescan evidence attached.' },
  { id: 'v8', cve: 'CVE-2023-46604', title: 'Apache ActiveMQ OpenWire RCE', cvss: 10.0, severity: 'Critical', epss: 88, kev: true, host: 'app-server-03', assetCriticality: 'Tier-2', internetFacing: false, port: '61616', status: 'Open', ageDays: 30, slaDays: 7, description: 'Deserialization in OpenWire protocol allows RCE. 30 days open on a critical, exploitable, internal asset — serious SLA breach, possible incident if exploited.' },
  { id: 'v9', cve: 'CVE-2023-38545', title: 'curl SOCKS5 heap overflow', cvss: 9.8, severity: 'Critical', epss: 24, kev: false, host: 'bastion-host', assetCriticality: 'Tier-2', internetFacing: false, port: 'n/a', status: 'Open', ageDays: 20, slaDays: 7, description: 'Heap overflow when SOCKS5 hostname exceeds 255 bytes. Note the LOW EPSS relative to CVSS — exploitation requires specific conditions. Still SLA-breached.' },
  { id: 'v10', cve: 'CVE-2023-4966', title: 'Citrix NetScaler session token leak (Citrix Bleed)', cvss: 9.4, severity: 'Critical', epss: 94, kev: true, host: 'vpn-gateway', assetCriticality: 'Tier-0', internetFacing: true, port: '443', status: 'Open', ageDays: 1, slaDays: 7, description: 'Leaks session tokens allowing MFA bypass — the current top ransomware entry vector. Patching tonight; tokens must be invalidated after patch.' },
  { id: 'v11', cve: 'CVE-2022-22965', title: 'Spring Framework RCE (Spring4Shell)', cvss: 9.8, severity: 'Critical', epss: 45, kev: false, host: 'api-gateway-01', assetCriticality: 'Tier-1', internetFacing: true, port: '8443', status: 'Assigned', ageDays: 12, slaDays: 7, description: 'Data binding RCE on JDK 9+ deployments. Assigned to AppSec — SLA already breached, chase the owner.' },
  { id: 'v12', cve: 'CVE-2023-27997', title: 'SSL-VPN heap overflow pre-auth RCE', cvss: 9.2, severity: 'Critical', epss: 82, kev: true, host: 'vpn-gateway', assetCriticality: 'Tier-0', internetFacing: true, port: '443', status: 'Patched', ageDays: 40, slaDays: 7, description: 'Pre-auth heap overflow in Fortinet SSL-VPN — patched 40 days ago within SLA.' },
]

export const VULN_TEAMS = [
  'Infra & Network', 'AppSec Engineering', 'Cloud Platform', 'Endpoint Engineering', 'SOC / Detection Engineering',
]
