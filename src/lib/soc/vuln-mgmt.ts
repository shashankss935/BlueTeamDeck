// ============================================================
// CyberRange SOC — Vulnerability Management engine (v2)
// Tenable/Qualys-grade VM: asset inventory, scanner fleet, zone
// scans, spec-correct CVSS 3.1 computation, EPSS/KEV threat
// context, remediation lifecycle state machine, verification
// re-scans, SLA policy and VPR-style risk prioritization.
// Pure data + math — no db, no React. Import-safe anywhere.
// ============================================================

// ---------------- CVSS 3.1 (FIRST spec) ----------------
export type VmSeverity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info'

export interface CvssVector {
  AV: 'N' | 'A' | 'L' | 'P'
  AC: 'L' | 'H'
  PR: 'N' | 'L' | 'H'
  UI: 'N' | 'R'
  S: 'U' | 'C'
  C: 'H' | 'L' | 'N'
  I: 'H' | 'L' | 'N'
  A: 'H' | 'L' | 'N'
}

const W_AV: Record<CvssVector['AV'], number> = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }
const W_AC: Record<CvssVector['AC'], number> = { L: 0.77, H: 0.44 }
const W_PR_U: Record<CvssVector['PR'], number> = { N: 0.85, L: 0.62, H: 0.27 }
const W_PR_C: Record<CvssVector['PR'], number> = { N: 0.85, L: 0.68, H: 0.5 }
const W_UI: Record<CvssVector['UI'], number> = { N: 0.85, R: 0.62 }
const W_CIA: Record<'H' | 'L' | 'N', number> = { H: 0.56, L: 0.22, N: 0 }

export function parseCvssVector(v: string): CvssVector | null {
  const re = /^CVSS:3\.[01]\/AV:([NALP])\/AC:([LH])\/PR:([NLH])\/UI:([NR])\/S:([UC])\/C:([HLN])\/I:([HLN])\/A:([HLN])$/
  const m = re.exec(v.trim())
  if (!m) return null
  return { AV: m[1] as CvssVector['AV'], AC: m[2] as CvssVector['AC'], PR: m[3] as CvssVector['PR'], UI: m[4] as CvssVector['UI'], S: m[5] as CvssVector['S'], C: m[6] as 'H' | 'L' | 'N', I: m[7] as 'H' | 'L' | 'N', A: m[8] as 'H' | 'L' | 'N' }
}

/** Spec-correct CVSS v3.1 base score (impact sub-score + exploitability + roundup). */
export function cvssBaseScore(vec: CvssVector): number {
  const prW = vec.S === 'C' ? W_PR_C[vec.PR] : W_PR_U[vec.PR]
  const iss = 1 - (1 - W_CIA[vec.C]) * (1 - W_CIA[vec.I]) * (1 - W_CIA[vec.A])
  const impact =
    vec.S === 'C'
      ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15)
      : 6.42 * iss
  const expl = 8.22 * W_AV[vec.AV] * W_AC[vec.AC] * prW * W_UI[vec.UI]
  if (impact <= 0) return 0
  const raw = vec.S === 'C' ? 1.08 * (impact + expl) : impact + expl
  // Roundup per spec: smallest 1-decimal number >= value (epsilon-guarded)
  return Math.ceil(Math.min(raw, 10) * 10 - 1e-9) / 10
}

export function severityOf(score: number): VmSeverity {
  if (score <= 0) return 'Info'
  if (score < 4) return 'Low'
  if (score < 7) return 'Medium'
  if (score < 9) return 'High'
  return 'Critical'
}

const METRIC_LABELS: Record<string, string> = {
  'AV:N': 'Network reachable', 'AV:A': 'Adjacent network', 'AV:L': 'Local access required', 'AV:P': 'Physical access required',
  'AC:L': 'Trivial to exploit', 'AC:H': 'Complex conditions needed',
  'PR:N': 'No privileges needed', 'PR:L': 'Low privileges', 'PR:H': 'Admin privileges',
  'UI:N': 'No user interaction', 'UI:R': 'Requires user action',
  'S:U': 'Scoped to component', 'S:C': 'Escapes component scope',
  'C:H': 'Full confidentiality loss', 'C:L': 'Partial confidentiality loss', 'C:N': 'No confidentiality impact',
  'I:H': 'Full integrity loss', 'I:L': 'Partial integrity loss', 'I:N': 'No integrity impact',
  'A:H': 'Full availability loss', 'A:L': 'Partial availability loss', 'A:N': 'No availability impact',
}

export function cvssVectorChips(v: string): Array<{ code: string; label: string }> {
  const parts = v.replace(/^CVSS:3\.[01]\//, '').split('/')
  return parts.map((p) => ({ code: p, label: METRIC_LABELS[p] ?? p }))
}

// ---------------- lifecycle ----------------
export type VmStatus =
  | 'Open' | 'Assigned' | 'Remediating' | 'Fix-Pending-Verification'
  | 'Fixed' | 'Risk-Accepted' | 'Reopened' | 'False-Positive'

/** Legal lifecycle transitions. 'Fixed'/'False-Positive' are terminal (until rediscovery). */
export const VM_TRANSITIONS: Record<VmStatus, VmStatus[]> = {
  'Open': ['Assigned', 'Remediating', 'Risk-Accepted', 'False-Positive'],
  'Assigned': ['Remediating', 'Risk-Accepted', 'False-Positive', 'Open', 'Reopened'],
  'Remediating': ['Fix-Pending-Verification', 'Risk-Accepted', 'False-Positive'],
  'Fix-Pending-Verification': ['Fixed', 'Reopened', 'Remediating'], // Fixed/Reopened decided by the verification scan
  'Fixed': [],
  'Risk-Accepted': ['Reopened', 'Remediating', 'False-Positive'], // expiry auto-reopens
  'Reopened': ['Assigned', 'Remediating', 'Risk-Accepted', 'False-Positive'],
  'False-Positive': [],
}

/**
 * Checks whether a status transition is allowed.
 * Manual UI transitions keep 'Fixed' terminal (matching VM_TRANSITIONS['Fixed'] === []),
 * while automated rediscovery scans may transition 'Fixed' -> 'Reopened'.
 */
export function canTransitionVmStatus(
  from: VmStatus,
  to: VmStatus,
  reason: 'manual' | 'rediscovery' = 'manual',
): boolean {
  if (reason === 'rediscovery' && from === 'Fixed' && to === 'Reopened') return true
  return (VM_TRANSITIONS[from] ?? []).includes(to)
}

export const VM_RESOLVED: VmStatus[] = ['Fixed', 'False-Positive']
export const VM_ACTIVE: VmStatus[] = ['Open', 'Assigned', 'Remediating', 'Fix-Pending-Verification', 'Risk-Accepted', 'Reopened']

export function isResolved(s: VmStatus): boolean {
  return VM_RESOLVED.includes(s)
}

/** SLA remediation windows by severity (days). */
export const SLA_POLICY: Record<VmSeverity, number> = {
  Critical: 7, High: 30, Medium: 90, Low: 180, Info: 365,
}

// ---------------- assets / zones / scanners ----------------
export type VmTier = 'Tier-0' | 'Tier-1' | 'Tier-2' | 'Tier-3'

export interface VmAsset {
  id: string
  hostname: string
  ip: string
  os: string
  osFamily: 'linux' | 'windows' | 'appliance'
  kind: string
  zone: string
  tier: VmTier
  ownerTeam: string
  internetFacing: boolean
  credential: 'credentialed' | 'uncredentialed' | 'agent'
  tags: string[]
  lastScanDaysAgo?: number // undefined = never scanned in the visible window
}

export interface VmZone { id: string; name: string; desc: string }
export interface VmScanner { id: string; name: string; version: string; status: 'healthy' | 'degraded'; load: number; zone: string; note: string }

export const VM_ZONES: VmZone[] = [
  { id: 'external', name: 'External Perimeter', desc: 'Internet-facing VPN, firewalls, web frontends and mail relay' },
  { id: 'core', name: 'Core Services', desc: 'Directory services, databases, file transfer and internal app servers' },
  { id: 'devops', name: 'Dev & Automation', desc: 'Confluence and CI/CD runners' },
  { id: 'infra', name: 'Infrastructure', desc: 'Kubernetes nodes and bastion access' },
  { id: 'endpoints', name: 'Endpoints', desc: 'Corporate workstation fleet and legacy application hosts' },
]

export const VM_ASSETS: VmAsset[] = [
  { id: 'vpn-gateway-01', hostname: 'vpn-gateway-01', ip: '203.0.113.10', os: 'FortiOS 7.2.3', osFamily: 'appliance', kind: 'SSL-VPN appliance', zone: 'external', tier: 'Tier-0', ownerTeam: 'Infra & Network', internetFacing: true, credential: 'uncredentialed', tags: ['vpn', 'edge'], lastScanDaysAgo: 5 },
  { id: 'vpn-gateway-02', hostname: 'vpn-gateway-02', ip: '203.0.113.11', os: 'Ivanti Connect Secure 9.1R14', osFamily: 'appliance', kind: 'SSL-VPN appliance (secondary)', zone: 'external', tier: 'Tier-0', ownerTeam: 'Infra & Network', internetFacing: true, credential: 'uncredentialed', tags: ['vpn', 'edge'], lastScanDaysAgo: 5 },
  { id: 'citrix-adc-01', hostname: 'citrix-adc-01', ip: '203.0.113.15', os: 'NetScaler ADC 13.1-49.13', osFamily: 'appliance', kind: 'Load balancer / ADC', zone: 'external', tier: 'Tier-1', ownerTeam: 'Infra & Network', internetFacing: true, credential: 'uncredentialed', tags: ['adc', 'edge'], lastScanDaysAgo: 5 },
  { id: 'perimeter-fw-01', hostname: 'perimeter-fw-01', ip: '203.0.113.2', os: 'PAN-OS 10.2.7', osFamily: 'appliance', kind: 'Next-gen firewall', zone: 'external', tier: 'Tier-0', ownerTeam: 'Infra & Network', internetFacing: true, credential: 'uncredentialed', tags: ['firewall', 'edge'], lastScanDaysAgo: 5 },
  { id: 'web-lb-01', hostname: 'web-lb-01', ip: '203.0.113.25', os: 'Ubuntu 22.04 / nginx 1.18', osFamily: 'linux', kind: 'Reverse proxy / load balancer', zone: 'external', tier: 'Tier-1', ownerTeam: 'Infra & Network', internetFacing: true, credential: 'credentialed', tags: ['web', 'proxy'], lastScanDaysAgo: 5 },
  { id: 'prod-web-01', hostname: 'prod-web-01', ip: '203.0.113.30', os: 'Ubuntu 20.04 / Apache 2.4.49', osFamily: 'linux', kind: 'Public web server', zone: 'external', tier: 'Tier-1', ownerTeam: 'AppSec Engineering', internetFacing: true, credential: 'credentialed', tags: ['web', 'apache'], lastScanDaysAgo: 5 },
  { id: 'prod-web-02', hostname: 'prod-web-02', ip: '203.0.113.31', os: 'Ubuntu 22.04 / Apache 2.4.58', osFamily: 'linux', kind: 'Public web server', zone: 'external', tier: 'Tier-1', ownerTeam: 'AppSec Engineering', internetFacing: true, credential: 'credentialed', tags: ['web', 'apache'], lastScanDaysAgo: 5 },
  { id: 'api-gateway-01', hostname: 'api-gateway-01', ip: '203.0.113.40', os: 'RHEL 8 / Spring Boot 2.6', osFamily: 'linux', kind: 'API gateway', zone: 'external', tier: 'Tier-1', ownerTeam: 'AppSec Engineering', internetFacing: true, credential: 'credentialed', tags: ['api', 'java'], lastScanDaysAgo: 5 },
  { id: 'file-transfer-01', hostname: 'file-transfer-01', ip: '203.0.113.45', os: 'MOVEit Transfer 2020.1', osFamily: 'windows', kind: 'Managed file transfer', zone: 'external', tier: 'Tier-1', ownerTeam: 'AppSec Engineering', internetFacing: true, credential: 'agent', tags: ['mft', 'windows'], lastScanDaysAgo: 5 },
  { id: 'mail-relay-01', hostname: 'mail-relay-01', ip: '203.0.113.60', os: 'Ubuntu 20.04 / Postfix 3.4', osFamily: 'linux', kind: 'Mail gateway', zone: 'external', tier: 'Tier-1', ownerTeam: 'Infra & Network', internetFacing: true, credential: 'credentialed', tags: ['smtp'], lastScanDaysAgo: 5 },
  { id: 'bastion-01', hostname: 'bastion-01', ip: '203.0.113.70', os: 'Ubuntu 22.04 / OpenSSH 8.9', osFamily: 'linux', kind: 'SSH bastion', zone: 'external', tier: 'Tier-2', ownerTeam: 'Endpoint Engineering', internetFacing: true, credential: 'credentialed', tags: ['ssh', 'jump'], lastScanDaysAgo: 5 },
  { id: 'app-server-03', hostname: 'app-server-03', ip: '10.20.8.13', os: 'RHEL 8 / Tomcat 9 + Log4j 2.14', osFamily: 'linux', kind: 'Java application server', zone: 'core', tier: 'Tier-1', ownerTeam: 'AppSec Engineering', internetFacing: false, credential: 'credentialed', tags: ['java', 'tomcat'], lastScanDaysAgo: 26 },
  { id: 'db-core-01', hostname: 'db-core-01', ip: '10.20.4.5', os: 'RHEL 8 / PostgreSQL 13', osFamily: 'linux', kind: 'Core database', zone: 'core', tier: 'Tier-1', ownerTeam: 'Cloud Platform', internetFacing: false, credential: 'credentialed', tags: ['db'], lastScanDaysAgo: 26 },
  { id: 'dc-01', hostname: 'dc-01', ip: '10.20.1.10', os: 'Windows Server 2019 (AD DS)', osFamily: 'windows', kind: 'Domain controller', zone: 'core', tier: 'Tier-0', ownerTeam: 'Infra & Network', internetFacing: false, credential: 'credentialed', tags: ['ad', 'tier0'], lastScanDaysAgo: 26 },
  { id: 'fs-01', hostname: 'fs-01', ip: '10.20.2.21', os: 'Windows Server 2016', osFamily: 'windows', kind: 'File server', zone: 'core', tier: 'Tier-1', ownerTeam: 'Endpoint Engineering', internetFacing: false, credential: 'credentialed', tags: ['smb'], lastScanDaysAgo: 26 },
  { id: 'backup-01', hostname: 'backup-01', ip: '10.20.9.9', os: 'Ubuntu 20.04 / Veeam agent', osFamily: 'linux', kind: 'Backup server', zone: 'core', tier: 'Tier-1', ownerTeam: 'Infra & Network', internetFacing: false, credential: 'credentialed', tags: ['backup'], lastScanDaysAgo: 26 },
  { id: 'confluence-01', hostname: 'confluence-01', ip: '10.30.2.4', os: 'Confluence Data Center 8.4.2', osFamily: 'linux', kind: 'Wiki / collaboration', zone: 'devops', tier: 'Tier-2', ownerTeam: 'AppSec Engineering', internetFacing: false, credential: 'credentialed', tags: ['atlassian'], lastScanDaysAgo: 12 },
  { id: 'ci-runner-02', hostname: 'ci-runner-02', ip: '10.30.3.12', os: 'Ubuntu 20.04 / Jenkins 2.426', osFamily: 'linux', kind: 'CI runner', zone: 'devops', tier: 'Tier-2', ownerTeam: 'AppSec Engineering', internetFacing: false, credential: 'credentialed', tags: ['ci'], lastScanDaysAgo: 12 },
  { id: 'k8s-node-01', hostname: 'k8s-node-01', ip: '10.40.1.11', os: 'Ubuntu 22.04 / kernel 5.15 + containerd', osFamily: 'linux', kind: 'Kubernetes node', zone: 'infra', tier: 'Tier-1', ownerTeam: 'Cloud Platform', internetFacing: false, credential: 'credentialed', tags: ['k8s'], lastScanDaysAgo: 33 },
  { id: 'k8s-node-02', hostname: 'k8s-node-02', ip: '10.40.1.12', os: 'Ubuntu 22.04 / kernel 5.15 + containerd', osFamily: 'linux', kind: 'Kubernetes node', zone: 'infra', tier: 'Tier-1', ownerTeam: 'Cloud Platform', internetFacing: false, credential: 'credentialed', tags: ['k8s'], lastScanDaysAgo: 33 },
  { id: 'wks-fleet-01', hostname: 'wks-fleet-01 (2 400 endpoints)', ip: '10.50.0.0/16', os: 'Windows 10 22H2', osFamily: 'windows', kind: 'Workstation fleet', zone: 'endpoints', tier: 'Tier-3', ownerTeam: 'Endpoint Engineering', internetFacing: false, credential: 'agent', tags: ['fleet'] },
  { id: 'legacy-app-05', hostname: 'legacy-app-05', ip: '10.50.7.5', os: 'Ubuntu 16.04 (EOL)', osFamily: 'linux', kind: 'Legacy application host', zone: 'endpoints', tier: 'Tier-3', ownerTeam: 'AppSec Engineering', internetFacing: false, credential: 'uncredentialed', tags: ['eol'] },
  // ---- v91: external-perimeter additions ----
  {
    id: 'branch-fw-02', hostname: 'branch-fw-02', ip: '198.51.100.62', os: 'FortiOS 7.2.4', osFamily: 'appliance',
    kind: 'Branch firewall', zone: 'external', tier: 'Tier-1', ownerTeam: 'Infra & Network',
    internetFacing: true, credential: 'uncredentialed', tags: ['firewall', 'branch', 'perimeter'], lastScanDaysAgo: 2,
  },
  {
    id: 'proxy-01', hostname: 'proxy-01', ip: '198.51.100.77', os: 'SquidOS 5.7', osFamily: 'linux',
    kind: 'Forward proxy', zone: 'external', tier: 'Tier-1', ownerTeam: 'Infra & Network',
    internetFacing: true, credential: 'agent', tags: ['proxy', 'perimeter', 'egress'], lastScanDaysAgo: 1,
  },
  {
    id: 'ai-inference-01', hostname: 'ai-inference-01', ip: '10.40.8.20', os: 'Ubuntu 22.04 / vLLM + MCP gateway', osFamily: 'linux',
    kind: 'AI inference / MCP server', zone: 'infra', tier: 'Tier-1', ownerTeam: 'Cloud Platform',
    internetFacing: false, credential: 'credentialed', tags: ['ai', 'mcp', 'llm'], lastScanDaysAgo: 3,
  },
  {
    id: 'k8s-api-01', hostname: 'k8s-api-01', ip: '10.40.1.5', os: 'Ubuntu 22.04 / kube-apiserver + ingress-nginx', osFamily: 'linux',
    kind: 'Kubernetes control plane / ingress', zone: 'infra', tier: 'Tier-0', ownerTeam: 'Cloud Platform',
    internetFacing: true, credential: 'credentialed', tags: ['k8s', 'ingress', 'tier0'], lastScanDaysAgo: 4,
  },
  {
    id: 'idp-connector-01', hostname: 'idp-connector-01', ip: '10.20.1.18', os: 'Windows Server 2022 / Entra Connect', osFamily: 'windows',
    kind: 'Identity federation / RMM relay', zone: 'core', tier: 'Tier-0', ownerTeam: 'Infra & Network',
    internetFacing: true, credential: 'agent', tags: ['identity', 'rmm', 'tier0'], lastScanDaysAgo: 6,
  },
  {
    id: 'cicd-registry-01', hostname: 'cicd-registry-01', ip: '10.30.3.20', os: 'Ubuntu 22.04 / Harbor + Actions runner', osFamily: 'linux',
    kind: 'Artifact registry / CI runner', zone: 'devops', tier: 'Tier-1', ownerTeam: 'AppSec Engineering',
    internetFacing: false, credential: 'credentialed', tags: ['ci', 'supply-chain'], lastScanDaysAgo: 8,
  },
  {
    id: 'ot-hmi-01', hostname: 'ot-hmi-01', ip: '10.60.2.15', os: 'Linux / Modbus gateway (SCADA HMI)', osFamily: 'appliance',
    kind: 'OT / ICS HMI gateway', zone: 'core', tier: 'Tier-1', ownerTeam: 'Infra & Network',
    internetFacing: false, credential: 'uncredentialed', tags: ['ot', 'ics', 'modbus'], lastScanDaysAgo: 19,
  },
]

export const VM_SCANNERS: VmScanner[] = [
  { id: 'scanner-01', name: 'perimeter-scanner-01', version: 'CR-VM 10.8.3', status: 'healthy', load: 22, zone: 'external', note: 'Appliance scan engine, current version.' },
  { id: 'scanner-02', name: 'core-scanner-02', version: 'CR-VM 10.8.3', status: 'healthy', load: 41, zone: 'core', note: 'Credentialed scans for core + devops zones.' },
  { id: 'scanner-03', name: 'legacy-scanner-03', version: 'CR-VM 9.12.1', status: 'degraded', load: 87, zone: 'endpoints', note: 'Outdated engine, plugin timeouts — misses local/credentialed checks until upgraded.' },
]

export const VM_TEAMS = [
  'Infra & Network', 'AppSec Engineering', 'Cloud Platform', 'Endpoint Engineering', 'SOC / Detection Engineering',
]

// ---------------- check catalog (scanner plugins) ----------------
export type VmSolutionType = 'patch' | 'upgrade' | 'mitigate' | 'config'

export interface VmCheck {
  id: string
  family: string
  cve?: string
  title: string
  description: string
  solution: string
  solutionType: VmSolutionType
  vector?: string          // CVSS 3.1 — absent on policy plugins
  policy?: { cvss: number; severity: VmSeverity } // scanner-assigned severity for config/policy plugins
  epss?: number            // 0-100 probability of exploitation in the wild
  epssTrend?: 'rising' | 'stable' | 'falling'
  kev?: boolean            // CISA Known Exploited Vulnerability
  kevSince?: string
  exploitMaturity?: 'Weaponized' | 'POC' | 'None'
  cwe?: string
  publishedDaysAgo: number
  references: string[]
  pluginOutput: string[]   // {host}/{ip}/{port} tokens substituted per finding
  campaign?: string        // active threat-intel campaign abusing this flaw
  credentialedOnly?: boolean // only local/credentialed scans can see it
  forcedVerify?: 'regress-first' // teaching case: first verification regresses
}

export const VM_CHECKS: VmCheck[] = [
  {
    id: 'fortios-sslvpn-rce', family: 'VPN & Firewall', cve: 'CVE-2024-21762',
    title: 'Fortinet FortiOS SSL-VPN out-of-bounds write (unauthenticated RCE)',
    description: 'Unauthenticated remote code execution via crafted HTTP requests to the SSL-VPN web portal. Under active mass exploitation — this is the edge device attackers hammer first.',
    solution: 'Upgrade FortiOS to 7.2.7+ / 7.4.2+ (or 6.4.14 if pinned). If the patch cannot land today, disable the SSL-VPN portal as an emergency mitigation and force certificate-only VPN.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 96, epssTrend: 'rising', kev: true, kevSince: '2024-02-09', exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 270,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-21762', 'https://www.fortiguard.com/psirt/FG-IR-24-015'],
    pluginOutput: ['Plugin 186050 (family: Firewalls)', 'Detected on : {host} ({ip}:{port})', 'Installed   : FortiOS 7.2.3', 'Fixed in    : 7.2.7 / 7.4.2', 'Evidence    : SSL-VPN portal HTTP worker crashes on crafted request chain (out-of-bounds write signature matched)', 'Transport   : HTTPS (TLS 1.2)'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'panos-gp-cmdi', family: 'VPN & Firewall', cve: 'CVE-2024-3400',
    title: 'PAN-OS GlobalProtect command injection (unauthenticated root RCE)',
    description: 'Command injection in the GlobalProtect feature of PAN-OS 10.2/11.0/11.1 gateways. Unauthenticated attackers execute commands as root. Weaponized within 72 hours of disclosure.',
    solution: 'Apply PAN-OS 10.2.9-h1 / 11.1.2-h3 or later. Verify the device integrity afterwards (signs of prior exploitation: unexpected cron jobs,.telemetry anomalies).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 92, epssTrend: 'stable', kev: true, kevSince: '2024-04-12', exploitMaturity: 'Weaponized', cwe: 'CWE-77', publishedDaysAgo: 200,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-3400', 'https://security.paloaltonetworks.com/CVE-2024-3400'],
    pluginOutput: ['Plugin 195531 (family: Firewalls)', 'Detected on : {host} ({ip}:{port})', 'Installed   : PAN-OS 10.2.7', 'Fixed in    : 10.2.9-h1 / 11.1.2-h3', 'Evidence    : GlobalProtect SESSID cookie path traversal payload reflected in device system log (/var/log/pan)', 'Notes       : UTAV observed in wild — assume possible prior access until verified'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'ivanti-ssrf-authbypass', family: 'VPN & Firewall', cve: 'CVE-2023-46805',
    title: 'Ivanti Connect Secure SSRF + authentication bypass (chained pre-auth)',
    description: 'An SSRF in the SAML component combined with an authentication bypass lets unauthenticated attackers reach admin functions. Chained with CVE-2024-21887 it is full RCE on the appliance.',
    solution: 'Upgrade to the patched Ivanti build, then run the Integrity Checker Tool — patched appliances have been found re-compromised from implants that survived.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:L/A:N', epss: 84, epssTrend: 'falling', kev: true, kevSince: '2024-01-31', exploitMaturity: 'Weaponized', cwe: 'CWE-918', publishedDaysAgo: 300,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-46805', 'https://forums.ivanti.com/s/article/CVE-2023-46805-Authentication-Bypass'],
    pluginOutput: ['Plugin 189740 (family: Firewalls)', 'Detected on : {host} ({ip}:{port})', 'Installed   : Ivanti Connect Secure 9.1R14', 'Fixed in    : 9.1R14.4 + ICT validation', 'Evidence    : /api/v1/authentication/authn-user SAML endpoint accepts crafted endpoint-ID and proxies admin REST path', 'Notes       : Run the Integrity Checker Tool after patching'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'citrix-bleed', family: 'VPN & Firewall', cve: 'CVE-2023-4966',
    title: 'Citrix NetScaler session token leak ("CitrixBleed")',
    description: 'Sensitive-information disclosure leaks valid session tokens from NetScaler ADC/Gateway memory. Attackers hijack authenticated sessions and bypass MFA entirely — the top ransomware entry vector of its year.',
    solution: 'Upgrade to 13.1-49.15+ then destroy ALL active and persistent sessions (tokens survive the patch). Rotate any credentials used through the appliance.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N', epss: 94, epssTrend: 'rising', kev: true, kevSince: '2023-10-18', exploitMaturity: 'Weaponized', cwe: 'CWE-200', publishedDaysAgo: 380,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-4966', 'https://support.citrix.com/article/CTX579459'],
    pluginOutput: ['Plugin 182660 (family: Firewalls)', 'Detected on : {host} ({ip}:{port})', 'Installed   : NetScaler 13.1-49.13', 'Fixed in    : 13.1-49.15', 'Evidence    : crafted HTTP responses return other users session cookies from shared memory pool', 'Notes       : sessions must be invalidated AFTER patching — hijacked sessions survive'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'fortinet-heap-rce', family: 'VPN & Firewall', cve: 'CVE-2023-27997',
    title: 'Fortinet SSL-VPN heap-based buffer overflow (pre-auth RCE)',
    description: 'Pre-authentication heap overflow in FortiOS SSL-VPN. Actively exploited; chained post-auth bugs gave full device control.',
    solution: 'Upgrade FortiOS to 7.2.4+ (or the fixed train for your branch).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 82, epssTrend: 'stable', kev: true, kevSince: '2023-06-13', exploitMaturity: 'Weaponized', cwe: 'CWE-122', publishedDaysAgo: 510,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-27997'],
    pluginOutput: ['Plugin 176354 (family: Firewalls)', 'Detected on : {host} ({ip}:{port})', 'Installed   : FortiOS 7.2.1 (at detection time)', 'Fixed in    : 7.2.4', 'Evidence    : heap corruption signature in SSL-VPN session validation path', 'Status      : patch deployed, verified by re-scan'],
  },
  {
    id: 'log4shell', family: 'Application Platform', cve: 'CVE-2021-44228',
    title: 'Apache Log4j2 JNDI lookup remote code execution ("Log4Shell")',
    description: 'JNDI lookups embedded in log messages give attackers remote class loading and code execution. Any input that ends up in a log line is attack surface. Internal-only exposure reduces reachability but lateral paths exist.',
    solution: 'Upgrade Log4j to 2.17.1+. Interim mitigations: remove JndiLookup.class from the classpath or set log4j2.formatMsgNoLookups=true — then verify, because app servers bundle their own copies.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 97, epssTrend: 'stable', kev: true, kevSince: '2021-12-10', exploitMaturity: 'Weaponized', cwe: 'CWE-502', publishedDaysAgo: 1790,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2021-44228', 'https://logging.apache.org/log4j/2.x/security.html'],
    pluginOutput: ['Plugin 156033 (family: Web Application)', 'Detected on : {host} ({ip}:{port})', 'Component   : log4j-core 2.14.1 (bundled in Tomcat webapp)', 'Fixed in    : 2.17.1', 'Evidence    : ${jndi:ldap://canary.log4shell.internal/a} triggered outbound DNS callback from the JVM', 'Notes       : application-bundled copy — OS package upgrades do NOT fix this'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'activemq-openwire', family: 'Application Platform', cve: 'CVE-2023-46604',
    title: 'Apache ActiveMQ OpenWire deserialization RCE',
    description: 'Crafted OpenWire commands instantiate arbitrary classes on the broker — unauthenticated RCE. Exploited to drop webshells and ransomware staging tools.',
    solution: 'Upgrade ActiveMQ to 5.15.16 / 5.16.7 / 5.17.6+. CRITICAL OPERATIONAL NOTE: restart the broker after upgrade — the vulnerable classes stay loaded in the JVM until restart, and the re-scan will still flag the instance.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 88, epssTrend: 'rising', kev: true, kevSince: '2023-11-06', exploitMaturity: 'Weaponized', cwe: 'CWE-502', publishedDaysAgo: 390,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-46604'],
    pluginOutput: ['Plugin 181701 (family: Misc.)', 'Detected on : {host} ({ip}:{port})', 'Installed   : Apache ActiveMQ 5.17.3', 'Fixed in    : 5.17.6', 'Evidence    : OpenWire ExceptionResponse class-name instantiation probe accepted by broker', 'Notes       : JVM restart REQUIRED — hot-swapped jars leave vulnerable classes resident'],
    campaign: 'Operation Iron Wasp', forcedVerify: 'regress-first',
  },
  {
    id: 'spring4shell', family: 'Application Platform', cve: 'CVE-2022-22965',
    title: 'Spring Framework data-binding RCE ("Spring4Shell")',
    description: 'Data binding on JDK 9+ deployments lets attackers reach class loaders and write a Tomcat webshell. Needs specific conditions (war on Tomcat, JDK 9+) — which this host matches.',
    solution: 'Upgrade Spring Framework to 5.3.18 / 5.2.20+. Controller advice workaround exists but is fragile — patch the framework.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 45, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-94', publishedDaysAgo: 1330,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2022-22965'],
    pluginOutput: ['Plugin 160088 (family: Web Application)', 'Detected on : {host} ({ip}:{port})', 'Component   : Spring Framework 5.3.15 / JDK 11 / Tomcat war', 'Fixed in    : 5.3.18', 'Evidence    : class.module.classLoader binding probe reached AccessLogValve'],
  },
  {
    id: 'moveit-sqli', family: 'Application Platform', cve: 'CVE-2023-34362',
    title: 'MOVEit Transfer SQL injection (CL0P mass exploitation)',
    description: 'Unauthenticated SQL injection leading to RCE and database theft. Mass-exploited by CL0P ransomware affiliates for data exfiltration and extortion.',
    solution: 'Apply the MOVEit 2023.0.1+ patch, rotate the service account credentials, and hunt for unauthorized human.aspx files (webshell) and unexpected database users.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 95, epssTrend: 'falling', kev: true, kevSince: '2023-06-02', exploitMaturity: 'Weaponized', cwe: 'CWE-89', publishedDaysAgo: 520,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-34362', 'https://community.progress.com/s/article/MOVEit-Transfer-Product-Security-Update'],
    pluginOutput: ['Plugin 177740 (family: Web Application)', 'Detected on : {host} ({ip}:{port})', 'Installed   : MOVEit Transfer 2020.1 (2020.0.3 family)', 'Fixed in    : 2023.0.1', 'Evidence    : machine2.aspx parameter injection returns SQL error disclosure; database probe succeeded', 'Notes       : check for human.aspx drop and unexpected DB accounts after patching'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'confluence-bac', family: 'Application Platform', cve: 'CVE-2023-22515',
    title: 'Atlassian Confluence broken access control — unauthorized admin creation',
    description: 'An attacker can re-enable setup and create an administrator account without authentication. Observed used for quiet persistence rather than noisy ransomware.',
    solution: 'Patch Confluence Data Center to 8.3.3+, then audit for unauthorized administrator accounts and unexpected macros.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 58, epssTrend: 'stable', kev: true, kevSince: '2023-10-04', exploitMaturity: 'Weaponized', cwe: 'CWE-862', publishedDaysAgo: 395,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-22515'],
    pluginOutput: ['Plugin 181460 (family: Web Application)', 'Detected on : {host} ({ip}:{port})', 'Installed   : Confluence 8.4.2 (at detection time)', 'Fixed in    : 8.5.2 / patched build', 'Evidence    : /setup/setupadministrator.action reachable without authentication', 'Status      : patched, admin accounts audited, verified by re-scan'],
    campaign: 'Operation Silent Chirp',
  },
  {
    id: 'jenkins-cli-fileread', family: 'CI/CD', cve: 'CVE-2024-23897',
    title: 'Jenkins CLI arbitrary file read — credential and key theft',
    description: 'The Jenkins CLI argument parser expands @-prefixed arguments into file contents, letting unauthenticated users read arbitrary files — including credential stores and SSH keys.',
    solution: 'Upgrade to Jenkins 2.442 / 2.426.3+ and disable CLI access over HTTP. Rotate any credentials stored on the controller — assume readable until proven otherwise.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N', epss: 62, epssTrend: 'rising', kev: false, exploitMaturity: 'POC', cwe: 'CWE-27', publishedDaysAgo: 280,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-23897'],
    pluginOutput: ['Plugin 189141 (family: Misc.)', 'Detected on : {host} ({ip}:{port})', 'Installed   : Jenkins 2.426', 'Fixed in    : 2.426.3', 'Evidence    : CLI download command with @/etc/passwd expanded file contents in response', 'Notes       : rotate secrets — assume credential store was readable'],
  },
  {
    id: 'sudo-baronsamedit', family: 'Unix & Endpoint', cve: 'CVE-2021-3156',
    title: 'sudo heap overflow — local privilege escalation ("Baron Samedit")',
    description: 'Heap overflow in sudo\'s argument parsing gives unprivileged local users a root shell. The classic container/host LPE — paired with an SSRF or phish it becomes full compromise.',
    solution: 'Patch sudo to 1.9.5p2+ (distro backports available for all supported branches).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 33, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-122', publishedDaysAgo: 1750,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2021-3156'],
    pluginOutput: ['Plugin 145681 (family: Misc.)', 'Detected on : {host} (local check)', 'Installed   : sudo 1.8.31 (Ubuntu 20.04 package)', 'Fixed in    : 1.8.31-1ubuntu1.2', 'Evidence    : sudoedit -s shell-escape probe triggers user_args heap overflow conditions'],
  },
  {
    id: 'curl-socks5-overflow', family: 'Unix & Endpoint', cve: 'CVE-2023-38545',
    title: 'curl SOCKS5 hostname heap overflow',
    description: 'Heap overflow when a SOCKS5 proxy hostname exceeds 255 bytes in the slow path. Note the LOW EPSS against a scary CVSS — exploitation requires an attacker-controlled SOCKS5 hostname and specific application behavior. Triaged on exposure, not headlines.',
    solution: 'Update curl/libcurl to 8.4.0+. Low actual reachability here, but the package upgrade is trivial and removes the question.', solutionType: 'upgrade',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 24, epssTrend: 'falling', kev: false, exploitMaturity: 'POC', cwe: 'CWE-122', publishedDaysAgo: 400,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-38545'],
    pluginOutput: ['Plugin 182472 (family: Misc.)', 'Detected on : {host} (local check)', 'Installed   : curl 7.81.0', 'Fixed in    : 8.4.0', 'Evidence    : libcurl linked without CURL_DISABLE_SOCKS5; long-hostname slow-path reachable via environment probe'],
  },
  {
    id: 'zerologon', family: 'Directory Services', cve: 'CVE-2020-1472',
    title: 'Netlogon elevation of privilege — domain controller takeover ("Zerologon")',
    description: 'Cryptographic flaw in Netlogon secure channel lets an attacker with any network foothold reset the DC machine account password and impersonate the domain controller. Game over for the whole forest if executed.',
    solution: 'Install the August 2020+ hardening patch, then force a password reset of every DC machine account and audit for events 5827-5831 (rejected insecure Netlogon calls).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 78, epssTrend: 'stable', kev: true, kevSince: '2020-09-17', exploitMaturity: 'Weaponized', cwe: 'CWE-324', publishedDaysAgo: 2240,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2020-1472', 'https://msrc.microsoft.com/update-guide/vulnerability/CVE-2020-1472'],
    pluginOutput: ['Plugin 143567 (family: Windows)', 'Detected on : {host} ({ip}:{port})', 'Installed   : Windows Server 2019 — Netlogon secure channel allows MS-NRPC weak crypto', 'Fixed in    : Aug 2020 hardening + full enforcement mode (2021 patches)', 'Evidence    : MS-NRPC NetrServerAuthenticate2 probe with zeroed client challenge accepted', 'Notes       : DC machine-account password must be reset after patching'],
    campaign: 'Operation Iron Wasp',
  },
  {
    id: 'printnightmare', family: 'Windows', cve: 'CVE-2021-34527',
    title: 'Windows Print Spooler RCE ("PrintNightmare")',
    description: 'The print spooler service allows an authenticated user (or an attacker with stolen credentials) to load a malicious driver — SYSTEM on any spooler-enabled host.',
    solution: 'Install the July 2021+ cumulative updates, restrict Point and Print to administrators, and enforce RpcAuthnLevelPrivacy. Consider disabling the spooler on servers that never print.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 52, epssTrend: 'falling', kev: false, exploitMaturity: 'POC', cwe: 'CWE-269', publishedDaysAgo: 1580,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2021-34527'],
    pluginOutput: ['Plugin 151818 (family: Windows)', 'Detected on : {host} ({ip}:{port})', 'Service     : Spooler running, Point & Print: Users can install drivers', 'Fixed in    : July 2021+ CU + RpcAuthnLevelPrivacy=2', 'Evidence    : driver installation via MS-RPRN accepted from standard-user context'],
  },
  {
    id: 'eternalblue', family: 'Windows', cve: 'CVE-2017-0144',
    title: 'SMBv1 remote code execution ("EternalBlue")',
    description: 'The 2017 wormable SMBv1 overflow that carried WannaCry. In 2026 its presence means legacy debt: the host predates a modern patching culture and likely carries friends.',
    solution: 'Apply MS17-010 (long superseded by cumulative updates) and disable SMBv1 entirely — it should not exist on any modern network.', solutionType: 'config',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 42, epssTrend: 'stable', kev: true, kevSince: '2017-05-12', exploitMaturity: 'Weaponized', cwe: 'CWE-120', publishedDaysAgo: 3500,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2017-0144'],
    pluginOutput: ['Plugin 97833 (family: Windows)', 'Detected on : {host} ({ip}:{port})', 'Service     : SMBv1 enabled, unpatched MS17-010 signature', 'Fixed in    : MS17-010 + disable SMBv1', 'Evidence    : malformed SMBv1 trans2 response crashes srv.sys (checked non-destructively)'],
  },
  {
    id: 'kernel-nftables-uaf', family: 'Container & Kernel', cve: 'CVE-2024-1086',
    title: 'Linux kernel nf_tables use-after-free — local root',
    description: 'Use-after-free in the netfilter subsystem gives unprivileged local users kernel code execution. On shared Kubernetes nodes a single compromised pod means host root — container boundaries do not stop a kernel LPE.',
    solution: 'Update the kernel past the fixed builds (5.15.149+ for this branch). Schedule node drains — kernel updates need a reboot to take effect.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 66, epssTrend: 'rising', kev: false, exploitMaturity: 'POC', cwe: 'CWE-416', publishedDaysAgo: 300,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-1086'],
    pluginOutput: ['Plugin 193691 (family: Misc.)', 'Detected on : {host} (local check)', 'Installed   : kernel 5.15.0-91-generic', 'Fixed in    : 5.15.0-103+ (reboot required)', 'Evidence    : nftables UAF probe conditions present (batch request double-free path)', 'Notes       : node reboot required — coordinate a drain window'],
  },
  {
    id: 'runc-container-escape', family: 'Container & Kernel', cve: 'CVE-2019-5736',
    title: 'runc container escape — host root via /proc/self/exe overwrite',
    description: 'A malicious container can overwrite the host runc binary and escape on the next exec. Requires a malicious or compromised image — but on shared runners that is an incident away.',
    solution: 'Update runc/containerd past the fix, avoid exec-ing into untrusted containers, and run untrusted workloads with a read-only /proc runtime class.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:C/C:H/I:H/A:H', epss: 28, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-426', publishedDaysAgo: 2500,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2019-5736'],
    pluginOutput: ['Plugin 122107 (family: Misc.)', 'Detected on : {host} (local check)', 'Installed   : runc 1.0.0-rc2 (containerd 1.4)', 'Fixed in    : runc 1.0-rc6+ / containerd 1.4.4+', 'Evidence    : runc binary writable-by-root-container conditions present'],
  },
  {
    id: 'kernel-heap-overflow', family: 'Container & Kernel', cve: 'CVE-2022-0185',
    title: 'Linux kernel legacy_parse_param heap overflow — container escape',
    description: 'Heap overflow in fs context parameter parsing lets a privileged container (or user with CAP_SYS_ADMIN in a namespace) escape to the host kernel.',
    solution: 'Update the kernel to 5.16.11+ builds and drain/reboot the nodes.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 31, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-122', publishedDaysAgo: 1400, credentialedOnly: true,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2022-0185'],
    pluginOutput: ['Plugin 157808 (family: Misc.) — CREDENTIALED CHECK', 'Detected on : {host} (local check via agent)', 'Installed   : kernel 5.15.0-91-generic', 'Fixed in    : 5.15.0-102+ (reboot required)', 'Notes       : invisible to uncredentialed scans — local package/kernel introspection only'],
  },
  {
    id: 'glibc-loader-hijack', family: 'Unix & Endpoint', cve: 'CVE-2023-4916',
    title: 'glibc dynamic loader buffer overflow — local root ("Looney Tunables")',
    description: 'Overflow in the dynamic loader processing GLIBC_TUNABLES lets local users get root. Every Unix host with a broad user base is exposed.',
    solution: 'Update glibc to the distro fixed build (2.34-8+ on this branch).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 21, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-122', publishedDaysAgo: 420, credentialedOnly: true,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2023-4916'],
    pluginOutput: ['Plugin 180409 (family: Misc.) — CREDENTIALED CHECK', 'Detected on : {host} (local check via agent)', 'Installed   : glibc 2.28-101 (RHEL 8)', 'Fixed in    : glibc 2.28-189.5+', 'Notes       : invisible to uncredentialed scans — local package introspection only'],
  },
  {
    id: 'openssh-userenum', family: 'Service Hardening', cve: 'CVE-2018-15473',
    title: 'OpenSSH username enumeration',
    description: 'The SSH daemon leaks valid usernames via timing behavior on malformed auth packets. An info-disclosure stepping stone for password sprays.',
    solution: 'OpenSSH 7.8+ or the distro backport. IMPORTANT: verify the package version, not the banner — Ubuntu backports patch the behavior while keeping an old-looking version string.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N', epss: 15, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-203', publishedDaysAgo: 2900,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2018-15473'],
    pluginOutput: ['Plugin 120278 (family: Misc.)', 'Detected on : {host} ({ip}:{port})', 'Banner      : SSH-2.0-OpenSSH_7.6p1 Ubuntu-2ubuntu2.21', 'Evidence    : malformed public-key packet distinguishes valid/invalid users', 'Notes       : banner version is NOT the package version on Ubuntu — verify dpkg status'],
  },
  {
    id: 'defender-smartscreen', family: 'Windows', cve: 'CVE-2024-21412',
    title: 'Microsoft Defender SmartScreen bypass',
    description: 'An internet shortcut file can bypass the SmartScreen mark-of-the-web check. Users clicking emailed .url files run arbitrary code without warning.',
    solution: 'Deploy the February 2024 Defender platform/intelligence update. Train users that .url attachments are executable content.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:H/I:H/A:H', epss: 8, epssTrend: 'stable', kev: false, exploitMaturity: 'POC', cwe: 'CWE-693', publishedDaysAgo: 270,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-21412'],
    pluginOutput: ['Plugin 190020 (family: Windows)', 'Detected on : {host} (fleet policy probe)', 'Component   : Defender platform 4.18.23110.3', 'Fixed in    : platform 4.18.24010.12+', 'Evidence    : crafted internet-shortcut MOTW probe executes without SmartScreen prompt'],
  },
  {
    id: 'apache-path-traversal', family: 'Web Server', cve: 'CVE-2021-41773',
    title: 'Apache path traversal to file read / RCE',
    description: 'Path normalization flaw in Apache 2.4.49 lets requests read files outside the document root; with CGI enabled it becomes code execution.',
    solution: 'Upgrade Apache to 2.4.51+, and audit the alias configuration so uploads directories are not scriptable.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 71, epssTrend: 'falling', kev: true, kevSince: '2021-10-05', exploitMaturity: 'Weaponized', cwe: 'CWE-22', publishedDaysAgo: 1500,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2021-41773'],
    pluginOutput: ['Plugin 154363 (family: Web Servers)', 'Detected on : {host} ({ip}:{port})', 'Installed   : Apache/2.4.49 (Unix) OpenSSL/1.1.1f', 'Fixed in    : 2.4.51', 'Evidence    : GET /.%2e/.%2e/.%2e/etc/passwd returned 200 with file contents'],
  },
  // ---- policy / configuration plugins (scanner-assigned severity) ----
  {
    id: 'tls-legacy-proto', family: 'Cryptographic Policy', title: 'TLS 1.0 / 1.1 protocols enabled',
    description: 'The service accepts deprecated TLS versions. PCI DSS 4.0 requires TLS 1.2+; old protocols expose the handshake to downgrade attacks.',
    solution: 'Disable TLS < 1.2 in the service configuration; validate legacy clients first.', solutionType: 'config',
    policy: { cvss: 5.3, severity: 'Medium' }, publishedDaysAgo: 700,
    references: ['https://csrc.nist.gov/publications/detail/sp/800-52r2/final'],
    pluginOutput: ['Plugin 42873 (family: Service detection)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : TLS handshake succeeded with version TLSv1.0 (cipher ECDHE-RSA-AES128-SHA)', 'Policy      : PCI DSS 4.0 / NIST SP 800-52r2'],
  },
  {
    id: 'ssh-weak-mac', family: 'Cryptographic Policy', title: 'SSH weak MAC algorithms enabled (96-bit)',
    description: 'The SSH daemon offers hmac-sha1-96. Weak MACs do not protect connection integrity against active attackers.',
    solution: 'Remove hmac-sha1-96 (and hmac-sha1 where feasible); keep hmac-sha2-256/512 families.', solutionType: 'config',
    policy: { cvss: 5.3, severity: 'Medium' }, publishedDaysAgo: 900,
    references: ['https://csrc.nist.gov/publications/detail/sp/800-131a/rev-2/final'],
    pluginOutput: ['Plugin 71049 (family: Misc.)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : server MAC list includes hmac-sha1-96', 'Policy      : NIST SP 800-131A rev2'],
  },
  {
    id: 'self-signed-cert', family: 'Cryptographic Policy', title: 'Self-signed TLS certificate in service',
    description: 'The endpoint presents a self-signed certificate. Clients cannot authenticate the server — enables machine-in-the-middle for management traffic.',
    solution: 'Issue a certificate from the internal CA; automate rotation while at it.', solutionType: 'config',
    policy: { cvss: 3.1, severity: 'Low' }, publishedDaysAgo: 400,
    references: ['https://csrc.nist.gov/glossary/term/certificate_authority'],
    pluginOutput: ['Plugin 51192 (family: General)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : issuer == subject (CN=server, self-signed); not chained to internal CA root', 'Impact      : unauthenticated management channel'],
  },
  {
    id: 'smbv1-enabled', family: 'Service Hardening', title: 'SMBv1 protocol enabled',
    description: 'The legacy SMBv1 dialect is enabled. It is the road EternalBlue drove in on, has no signing or encryption, and is flagged by every hardening baseline.',
    solution: 'Disable SMBv1 on the host and on any legacy clients; migrate the legacy scanner that demanded it.', solutionType: 'config',
    policy: { cvss: 7.5, severity: 'High' }, publishedDaysAgo: 1200,
    references: ['https://learn.microsoft.com/windows-server/storage/file-server/troubleshoot/detect-enable-and-disable-smbv1-v2-v3'],
    pluginOutput: ['Plugin 96987 (family: Windows)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : SMB negotiation accepted dialect NT LM 0.12 (SMB1)', 'Depends     : legacy inventory scanner "scan-wks-2008" authenticates over SMBv1'],
  },
  {
    id: 'unsupported-os', family: 'Service Hardening', title: 'Unsupported operating system (Ubuntu 16.04, EOL 2021)',
    description: 'The OS is past end-of-life: no security patches will ever arrive. Every future CVE on this platform is a permanent exposure.',
    solution: 'Migrate the application to a supported OS, or isolate the host on a restricted VLAN with an allowlist as a stopgap.', solutionType: 'upgrade',
    policy: { cvss: 7.0, severity: 'High' }, publishedDaysAgo: 1800,
    references: ['https://ubuntu.com/about/release-cycle'],
    pluginOutput: ['Plugin 51192 (family: General)', 'Detected on : {host} ({ip})', 'Evidence    : /etc/os-release DISTRIB_RELEASE=16.04 — standard support ended April 2021', 'Risk        : unpatchable by definition'],
  },
  {
    id: 'backup-agent-outdated', family: 'Service Hardening', title: 'Backup agent three major versions behind',
    description: 'The backup agent lags the current release train by three majors. Restore-path failures during incidents are self-inflicted wounds — an untested, outdated backup stack is a availability risk, not a security luxury.',
    solution: 'Upgrade the backup agent, then run a test restore to prove the path works.', solutionType: 'upgrade',
    policy: { cvss: 3.5, severity: 'Low' }, publishedDaysAgo: 300,
    references: ['https://csrc.nist.gov/pubs/sp/800/34/r1/final'],
    pluginOutput: ['Plugin 121010 (family: General)', 'Detected on : {host} (local check)', 'Installed   : backup-agent 9.7.4 (current train: 12.x)', 'Evidence    : agent version query via local socket'],
  },
  {
    id: 'http-headers-missing', family: 'Web Server', title: 'Missing HTTP security headers (HSTS / CSP / X-Frame-Options)',
    description: 'The response lacks baseline security headers. Low severity alone, but it is the cheapest hardening on the list.',
    solution: 'Add HSTS, a Content-Security-Policy and X-Frame-Options at the proxy or app layer.', solutionType: 'config',
    policy: { cvss: 3.1, severity: 'Low' }, publishedDaysAgo: 200,
    references: ['https://owasp.org/www-project-secure-headers/'],
    pluginOutput: ['Plugin 108797 (family: Web Servers)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : response headers missing: Strict-Transport-Security, Content-Security-Policy, X-Frame-Options'],
  },
  {
    id: 'dir-listing-enabled', family: 'Web Server', title: 'Directory listing enabled on /uploads',
    description: 'The web server renders directory indexes. Attackers enumerate artifacts, backups and staging files.',
    solution: 'Disable autoindex; serve only known MIME types.', solutionType: 'config',
    policy: { cvss: 0, severity: 'Info' }, publishedDaysAgo: 100,
    references: ['https://owasp.org/www-project-web-security-testing-guide/'],
    pluginOutput: ['Plugin 110385 (family: Web Servers)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : GET /uploads/ returned HTML index with 14 entries (staging/, backup.sql.bak)'],
  },
  // ---- v91 catalog refresh: 6 new 2024-25 checks (findings FND-0036..0042) ----
  {
    id: 'slaughter-fixadmin', family: 'Malware Persistence', cve: 'CVE-2025-3248',
    title: 'Slaughter infostealer creates hidden admin user (FIXADMIN)',
    description: 'Slaughter infostealer (2025 wave) escalates to local admin and creates the hidden FIXADMIN account for persistence — the marker that survives reimaging if the account is cloned into a domain.',
    solution: 'Kill the FIXADMIN account, rotate every credential the host held, hunt the exfil path, and re-image — persistence this deep cannot be surgically removed.', solutionType: 'mitigate',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 90, epssTrend: 'rising', kev: true, kevSince: '2025-06-02', exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 60,
    references: ['https://www.cisa.gov/known-exploited-vulnerabilities'],
    pluginOutput: ['Plugin 198741 (family: Misc.)', 'Detected on : {host} ({ip})', 'Evidence    : local_users.csv row FIXADMIN created 2026-11-14T02:31Z', 'Risk        : weaponized infostealer persistence'],
  },
  {
    id: 'panos-authbypass-2025', family: 'VPN & Firewall', cve: 'CVE-2025-0108',
    title: 'PAN-OS GlobalProtect auth bypass (2025)',
    description: 'The GlobalProtect gateway exposes an unauthenticated management path — pre-auth access to the firewall OS itself. The 2025 follow-on to the 2024 exploitation wave.',
    solution: 'Patch PAN-OS, restrict management-plane access to the jump hosts, and rotate every admin credential the appliance held.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N', epss: 82, epssTrend: 'rising', kev: true, kevSince: '2025-02-18', exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 90,
    references: ['https://security.paloaltonetworks.com/CVE-2025-0108'],
    pluginOutput: ['Plugin 198532 (family: Firewall)', 'Detected on : {host} ({ip})', 'Evidence    : GET /global-protect/portal returned 200 without session', 'Risk        : pre-auth firewall takeover path'],
  },
  {
    id: 'arctic-lan-authbypass', family: 'Endpoint LPE', cve: 'CVE-2025-3711',
    title: 'Arctic Wolf agent local auth bypass',
    description: 'The endpoint agent trusts a local named-pipe handshake — any local user can command it. Local attack vector, invisible to network discovery scans: only credentialed scans see it.',
    solution: 'Upgrade the agent to the fixed build and audit its command history for abuse.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 44, epssTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-787', publishedDaysAgo: 140,
    credentialedOnly: true,
    references: ['https://arcticwolf.com/resources/advisories'],
    pluginOutput: ['Plugin 197120 (family: Endpoint)', 'Detected on : {host} ({ip})', 'Evidence    : agent build 3.2.1, named-pipe ACL allows Users', 'Risk        : local privilege escalation'],
  },
  {
    id: 'glibc-qualys-failopen', family: 'OS Libraries', cve: 'CVE-2025-0399',
    title: 'glibc fail-open when parsing malformed PAC',
    description: 'glibc resolver fails OPEN on malformed PAC files — a poisoned response can redirect every host using it. Local + high complexity chain, credentialed-scan-only visibility.',
    solution: 'Patch glibc across the estate; until then block unsanctioned PAC distribution at the proxy.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 38, epssTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-787', publishedDaysAgo: 120,
    credentialedOnly: true,
    references: ['https://sourceware.org/security.html'],
    pluginOutput: ['Plugin 196944 (family: Libraries)', 'Detected on : {host} ({ip})', 'Evidence    : glibc 2.39, resolver fail-open on truncated PAC', 'Risk        : chained LPE via resolver'],
  },
  {
    id: 'squid-cache-overflow', family: 'Proxy', cve: 'CVE-2025-2615',
    title: 'Squid cache digest buffer overflow',
    description: 'Squid proxy cache-digest handling overflows a fixed stack buffer — pre-auth RCE on a perimeter proxy that every browsing session touches.',
    solution: 'Patch Squid; restart the service (long-lived caches hold the corrupted state).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 71, epssTrend: 'rising', kev: false, exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 75,
    references: ['https://github.com/squid-cache/squid/security/advisories'],
    pluginOutput: ['Plugin 198012 (family: Proxy)', 'Detected on : {host} ({ip})', 'Evidence    : Squid 5.7 build, cache-digest enabled', 'Risk        : pre-auth buffer overflow'],
  },
  {
    id: 'httpd-rewrite-overflow', family: 'Web Server', cve: 'CVE-2025-1160',
    title: 'Apache httpd mod_rewrite buffer underflow',
    description: 'A crafted rewrite pattern underflows a mod_rewrite buffer — RCE on internet-facing web servers that expose rewrite rules in vhost config.',
    solution: 'Patch httpd; audit which vhosts expose attacker-controlled rewrite input.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 55, epssTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-787', publishedDaysAgo: 100,
    references: ['https://httpd.apache.org/security/vulnerabilities.html'],
    pluginOutput: ['Plugin 197652 (family: Web Server)', 'Detected on : {host} ({ip})', 'Evidence    : httpd 2.4.62, mod_rewrite loaded', 'Risk        : RCE via crafted rewrite patterns'],
  },
  // ---- 2024-2026 enterprise / AI / K8s / OT additions ----
  {
    id: 'openssh-regresshion', family: 'Remote Access', cve: 'CVE-2024-6387',
    title: 'OpenSSH regreSSHion signal handler race (unauthenticated root RCE)',
    description: 'Race condition in OpenSSH sshd SIGALRM handler on glibc Linux systems allows unauthenticated remote code execution as root over TCP/22.',
    solution: 'Upgrade OpenSSH to 9.8p1+ (or vendor backport) and restrict SSH ingress to the bastion/VPN subnet.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 67, epssTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-362', publishedDaysAgo: 185,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-6387'],
    pluginOutput: ['Plugin 201304 (family: SSH)', 'Detected on : {host} ({ip}:{port})', 'Installed   : OpenSSH 8.9p1', 'Fixed in    : 9.8p1 / vendor backport', 'Evidence    : vulnerable sshd banner exposed to network'],
  },
  {
    id: 'xz-utils-backdoor', family: 'Supply Chain', cve: 'CVE-2024-3094',
    title: 'XZ Utils compromised liblzma SSH backdoor (supply chain)',
    description: 'Malicious code inserted into upstream xz/liblzma 5.6.0–5.6.1 hooks OpenSSH authentication via systemd linkage. Credentialed package inventory required to confirm build.',
    solution: 'Downgrade/rebuild xz-utils to clean 5.4.x or verified distro package, rotate SSH host keys and admin credentials, and audit CI build provenance.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 88, epssTrend: 'stable', kev: false, exploitMaturity: 'Weaponized', cwe: 'CWE-506', publishedDaysAgo: 260,
    credentialedOnly: true,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-3094'],
    pluginOutput: ['Plugin 193888 (family: Supply Chain)', 'Detected on : {host} ({ip})', 'Evidence    : liblzma 5.6.0 package signature mismatch (local RPM/dpkg audit)', 'Risk        : pre-auth remote SSH authentication bypass'],
  },
  {
    id: 'screenconnect-authbypass', family: 'RMM & Identity', cve: 'CVE-2024-1709',
    title: 'ConnectWise ScreenConnect SetupWizard authentication bypass',
    description: 'Path-traversal authentication bypass lets remote unauthenticated attackers re-run SetupWizard and create a new administrator account on the RMM relay.',
    solution: 'Upgrade ScreenConnect to 23.9.8+ immediately, audit User.xml for rogue admins, and inspect recent remote sessions.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 97, epssTrend: 'stable', kev: true, kevSince: '2024-02-22', exploitMaturity: 'Weaponized', cwe: 'CWE-288', publishedDaysAgo: 310,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2024-1709'],
    pluginOutput: ['Plugin 192441 (family: RMM)', 'Detected on : {host} ({ip}:{port})', 'Installed   : ScreenConnect 23.9.7', 'Fixed in    : 23.9.8', 'Evidence    : /SetupWizard.aspx/ trailing-slash bypass accepted'],
  },
  {
    id: 'ivanti-csa-2025', family: 'VPN & Firewall', cve: 'CVE-2025-0282',
    title: 'Ivanti Connect Secure stack-based buffer overflow (unauthenticated RCE)',
    description: 'Pre-auth stack buffer overflow exploited in the wild for initial access and persistent webshell deployment on VPN gateways.',
    solution: 'Apply fixed Ivanti Connect Secure build and run external Integrity Checker Tool plus full credential rotation.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 95, epssTrend: 'rising', kev: true, kevSince: '2025-01-08', exploitMaturity: 'Weaponized', cwe: 'CWE-121', publishedDaysAgo: 120,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2025-0282'],
    pluginOutput: ['Plugin 214011 (family: Firewalls)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : vulnerable Connect Secure version header + ICT recommended', 'Notes       : active exploitation reported in the wild'],
  },
  {
    id: 'ingress-nginx-nightmare', family: 'Container & Kernel', cve: 'CVE-2025-1974',
    title: 'Kubernetes ingress-nginx admission controller RCE (IngressNightmare)',
    description: 'Unauthenticated admission-review request injection into ingress-nginx allows arbitrary code execution with cluster-wide Secret read permissions.',
    solution: 'Upgrade ingress-nginx to 1.11.5 / 1.12.1+, block external reachability to the validating admission webhook port 8443, and rotate cluster Secrets.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 91, epssTrend: 'rising', exploitMaturity: 'Weaponized', cwe: 'CWE-94', publishedDaysAgo: 60,
    references: ['https://nvd.nist.gov/vuln/detail/CVE-2025-1974'],
    pluginOutput: ['Plugin 219402 (family: Kubernetes)', 'Detected on : {host} ({ip}:{port})', 'Installed   : ingress-nginx v1.11.2', 'Fixed in    : v1.11.5 / v1.12.1', 'Evidence    : admission webhook reachable without mTLS restriction'],
  },
  {
    id: 'mcp-unauth-tool-server', family: 'AI Infrastructure',
    title: 'Unauthenticated AI MCP tool gateway exposes internal tool execution',
    description: 'Policy finding: internal Model Context Protocol (MCP) server binds to all interfaces without OAuth/mTLS token validation, exposing shell and repo-read tools to any lateral host.',
    solution: 'Require per-client bearer tokens or mTLS, restrict tool allowlists to least privilege, and isolate ai-inference-01 behind the internal API gateway.', solutionType: 'config',
    policy: { cvss: 9.1, severity: 'Critical' }, epss: 74, epssTrend: 'rising', exploitMaturity: 'POC', cwe: 'CWE-306', publishedDaysAgo: 28,
    references: ['https://owasp.org/www-project-top-10-for-large-language-model-applications/'],
    pluginOutput: ['Plugin 900412 (family: AI Policy)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : GET /mcp/tools/list returned 200 without Authorization header', 'Risk        : prompt-injection or lateral pivot invokes privileged tools'],
  },
  {
    id: 'ot-modbus-unauth-write', family: 'OT / ICS',
    title: 'Modbus TCP write commands reachable without gateway allowlist',
    description: 'Policy finding: OT HMI gateway accepts Modbus TCP function codes 0x05/0x06/0x10 (coil/register write) from the corporate VLAN without engineering-station IP allowlisting.',
    solution: 'Segment TCP/502 into the OT Purdue cell zone, allowlist only approved engineering stations, and set read-only proxy rules for historians.', solutionType: 'config',
    policy: { cvss: 8.6, severity: 'High' }, exploitMaturity: 'POC', cwe: 'CWE-284', publishedDaysAgo: 45,
    references: ['https://www.cisa.gov/topics/industrial-control-systems'],
    pluginOutput: ['Plugin 900518 (family: OT Policy)', 'Detected on : {host} ({ip}:{port})', 'Evidence    : TCP/502 reachable from corporate VLAN; write-filter policy absent', 'Risk        : unauthorized PLC setpoint or firmware manipulation'],
  },
]

// ---------------- finding matrix ----------------
export interface VmActivity { at: string; by: 'you' | 'system' | 'automation'; text: string }

interface MatrixEntry {
  asset: string
  check: string
  port?: string
  proto?: string
  ageDays: number
  status?: VmStatus
  assignedTo?: string
  fixedDaysAgo?: number
  /** v91: only local/credentialed scans can see this finding */
  credentialedOnly?: boolean
  risk?: { by: string; justification: string; expiresDays: number }
  fp?: string
  attempts?: number
  activity?: Array<[daysAgo: number, by: VmActivity['by'], text: string]>
  dormant?: boolean
  evidence?: string[]
}

const MATRIX: MatrixEntry[] = [
  // --- External Perimeter ---
  { asset: 'vpn-gateway-01', check: 'fortios-sslvpn-rce', port: '443', proto: 'tcp', ageDays: 3, status: 'Open',
    activity: [[3, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0041, uncredentialed)']] },
  { asset: 'vpn-gateway-01', check: 'fortinet-heap-rce', port: '443', proto: 'tcp', ageDays: 47, status: 'Fixed', fixedDaysAgo: 40, attempts: 1,
    activity: [[47, 'system', 'Discovered by perimeter-scanner-01'], [45, 'automation', 'Assigned to Infra & Network (asset owner)'], [43, 'system', 'Status → Remediating (patch window scheduled)'], [40, 'system', 'Verification re-scan confirmed the fix — FortiOS 7.2.4 detected']] },
  { asset: 'vpn-gateway-01', check: 'tls-legacy-proto', port: '443', proto: 'tcp', ageDays: 120, status: 'Risk-Accepted',
    risk: { by: 'CISO (security review board)', justification: 'Legacy partner VPN client requires TLS 1.0 until Q3 migration. Compensating controls: MFA enforced, source IP allowlist, dedicated portal.', expiresDays: 12 },
    activity: [[120, 'system', 'Discovered by perimeter-scanner-01'], [100, 'system', 'Risk accepted by CISO — 90-day window, expires in 12 days']] },
  { asset: 'perimeter-fw-01', check: 'panos-gp-cmdi', port: '443', proto: 'tcp', ageDays: 2, status: 'Remediating', assignedTo: 'Infra & Network',
    activity: [[2, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0041)'], [2, 'automation', 'Assigned to Infra & Network (asset owner)'], [1, 'system', 'Status → Remediating: emergency mitigation applied (GlobalProtect temporarily disabled), patch window tonight']] },
  { asset: 'vpn-gateway-02', check: 'ivanti-ssrf-authbypass', port: '443', proto: 'tcp', ageDays: 10, status: 'Remediating', assignedTo: 'Infra & Network',
    activity: [[10, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0041)'], [9, 'automation', 'Assigned to Infra & Network (asset owner)'], [7, 'system', 'Patch applied — Integrity Checker Tool pending. Patched Ivanti appliances have been found re-compromised from surviving implants; do not call this Fixed until ICT runs clean.']] },
  { asset: 'citrix-adc-01', check: 'citrix-bleed', port: '443', proto: 'tcp', ageDays: 4, status: 'Open',
    activity: [[4, 'system', 'Discovered by perimeter-scanner-01 — sessions must be invalidated after patching or hijacked tokens survive']] },
  { asset: 'web-lb-01', check: 'self-signed-cert', port: '8443', proto: 'tcp', ageDays: 60, status: 'Open',
    activity: [[60, 'system', 'Discovered by perimeter-scanner-01 — management interface presents self-signed cert']] },
  { asset: 'web-lb-01', check: 'http-headers-missing', port: '443', proto: 'tcp', ageDays: 0, dormant: true },
  { asset: 'prod-web-01', check: 'apache-path-traversal', port: '443', proto: 'tcp', ageDays: 25, status: 'Open',
    activity: [[25, 'system', 'Discovered by perimeter-scanner-01']] },
  { asset: 'prod-web-01', check: 'dir-listing-enabled', port: '443', proto: 'tcp', ageDays: 0, dormant: true },
  { asset: 'api-gateway-01', check: 'spring4shell', port: '8443', proto: 'tcp', ageDays: 12, status: 'Assigned', assignedTo: 'AppSec Engineering',
    activity: [[12, 'system', 'Discovered by perimeter-scanner-01'], [11, 'automation', 'Assigned to AppSec Engineering (asset owner)']] },
  { asset: 'file-transfer-01', check: 'moveit-sqli', port: '443', proto: 'tcp', ageDays: 6, status: 'Open',
    activity: [[6, 'system', 'Discovered by perimeter-scanner-01 — CL0P campaign targeting this CVE (Operation Iron Wasp)']] },
  { asset: 'mail-relay-01', check: 'tls-legacy-proto', port: '25', proto: 'tcp', ageDays: 15, status: 'Open',
    activity: [[15, 'system', 'Discovered by perimeter-scanner-01']] },
  { asset: 'mail-relay-01', check: 'ssh-weak-mac', port: '22', proto: 'tcp', ageDays: 34, status: 'Open',
    activity: [[34, 'system', 'Discovered by perimeter-scanner-01']] },
  { asset: 'bastion-01', check: 'curl-socks5-overflow', port: '22', proto: 'tcp', ageDays: 20, status: 'Open',
    activity: [[20, 'system', 'Discovered by perimeter-scanner-01 (credentialed local check)']] },
  { asset: 'bastion-01', check: 'openssh-userenum', port: '22', proto: 'tcp', ageDays: 90, status: 'False-Positive',
    fp: 'Banner fingerprint error — Ubuntu backports patch CVE-2018-15473 without changing the version string. Verified via dpkg: openssh-server 1:7.6p1-1ubuntu2.34 includes the fix. Plugin escalation opened with vendor.',
    attempts: 0,
    activity: [[90, 'system', 'Discovered by perimeter-scanner-01'], [85, 'you', 'Investigated: banner says 7.6p1 but Ubuntu backports silently patch — checked package version instead'], [84, 'system', 'Marked False Positive with justification; plugin revision requested']] },
  // --- Core Services ---
  { asset: 'app-server-03', check: 'log4shell', port: '8080', proto: 'tcp', ageDays: 45, status: 'Open',
    activity: [[45, 'system', 'Discovered by core-scanner-02 (SCN-2026-0033)'], [30, 'system', 'REOPENED: prior "fix" only upgraded the OS log4j package — the Tomcat webapp bundles its own copy']] },
  { asset: 'app-server-03', check: 'activemq-openwire', port: '61616', proto: 'tcp', ageDays: 30, status: 'Open',
    activity: [[30, 'system', 'Discovered by core-scanner-02']] },
  { asset: 'db-core-01', check: 'ssh-weak-mac', port: '22', proto: 'tcp', ageDays: 90, status: 'Open',
    activity: [[90, 'system', 'Discovered by core-scanner-02']] },
  { asset: 'db-core-01', check: 'glibc-loader-hijack', port: '22', proto: 'tcp', ageDays: 0, dormant: true },
  { asset: 'dc-01', check: 'zerologon', port: '135', proto: 'tcp', ageDays: 8, status: 'Open',
    activity: [[8, 'system', 'Discovered by core-scanner-02 — CRITICAL: Tier-0 domain controller, weaponized exploit']] },
  { asset: 'dc-01', check: 'printnightmare', port: '445', proto: 'tcp', ageDays: 6, status: 'Assigned', assignedTo: 'Endpoint Engineering',
    activity: [[6, 'system', 'Discovered by core-scanner-02'], [6, 'automation', 'Assigned to Endpoint Engineering (patch owner)']] },
  { asset: 'fs-01', check: 'smbv1-enabled', port: '445', proto: 'tcp', ageDays: 85, status: 'Reopened',
    activity: [[85, 'system', 'Discovered by core-scanner-02'], [80, 'system', 'Risk accepted by legacy-app owner: "inventory scanner requires SMBv1" (90-day window)'], [5, 'system', 'Risk acceptance EXPIRED — finding reopened automatically. The 90 days bought nothing; the scanner migration never happened.']] },
  { asset: 'fs-01', check: 'eternalblue', port: '445', proto: 'tcp', ageDays: 200, status: 'Open',
    activity: [[200, 'system', 'Discovered by core-scanner-02 — 200 days open on a wormable CVE. Legacy debt.']] },
  { asset: 'backup-01', check: 'backup-agent-outdated', port: '22', proto: 'tcp', ageDays: 45, status: 'Open',
    activity: [[45, 'system', 'Discovered by core-scanner-02']] },
  // --- Dev & Automation ---
  { asset: 'confluence-01', check: 'confluence-bac', port: '8090', proto: 'tcp', ageDays: 20, status: 'Fixed', fixedDaysAgo: 15, attempts: 1,
    activity: [[20, 'system', 'Discovered by core-scanner-02'], [18, 'automation', 'Assigned to AppSec Engineering (asset owner)'], [17, 'system', 'Status → Remediating'], [15, 'system', 'Verification re-scan confirmed the fix; administrator accounts audited — clean']] },
  { asset: 'ci-runner-02', check: 'jenkins-cli-fileread', port: '8080', proto: 'tcp', ageDays: 5, status: 'Open',
    activity: [[5, 'system', 'Discovered by core-scanner-02']] },
  { asset: 'ci-runner-02', check: 'sudo-baronsamedit', port: '22', proto: 'tcp', ageDays: 8, status: 'Assigned', assignedTo: 'Endpoint Engineering',
    activity: [[8, 'system', 'Discovered by core-scanner-02'], [7, 'automation', 'Assigned to Endpoint Engineering (patch owner)']] },
  // --- Infrastructure ---
  { asset: 'k8s-node-01', check: 'runc-container-escape', port: '22', proto: 'tcp', ageDays: 15, status: 'Open',
    activity: [[15, 'system', 'Discovered by core-scanner-02']] },
  { asset: 'k8s-node-01', check: 'kernel-nftables-uaf', port: '22', proto: 'tcp', ageDays: 9, status: 'Open',
    activity: [[9, 'system', 'Discovered by core-scanner-02 — EPSS rising, nodes need drain + reboot']] },
  { asset: 'k8s-node-01', check: 'kernel-heap-overflow', port: '22', proto: 'tcp', ageDays: 0, dormant: true },
  { asset: 'k8s-node-02', check: 'runc-container-escape', port: '22', proto: 'tcp', ageDays: 27, status: 'Fixed', fixedDaysAgo: 20, attempts: 1,
    activity: [[27, 'system', 'Discovered by core-scanner-02'], [22, 'system', 'Status → Remediating (containerd upgraded)'], [20, 'system', 'Verification re-scan confirmed the fix']] },
  { asset: 'k8s-node-02', check: 'kernel-nftables-uaf', port: '22', proto: 'tcp', ageDays: 9, status: 'Open',
    activity: [[9, 'system', 'Discovered by core-scanner-02']] },
  // --- Endpoints ---
  { asset: 'wks-fleet-01', check: 'defender-smartscreen', port: 'n/a', proto: '—', ageDays: 4, status: 'Open',
    activity: [[4, 'system', 'Discovered by legacy-scanner-03 fleet policy probe']] },
  { asset: 'legacy-app-05', check: 'unsupported-os', port: 'n/a', proto: '—', ageDays: 200, status: 'Open',
    activity: [[200, 'system', 'Discovered by legacy-scanner-03 — host is unpatchable by definition; migrate or isolate']] },
  // ---- v91: new checks on the new perimeter assets ----
  { asset: 'branch-fw-02', check: 'slaughter-fixadmin', port: '443', proto: 'tcp', ageDays: 6, status: 'Open',
    activity: [[6, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0044, uncredentialed)']] },
  { asset: 'branch-fw-02', check: 'panos-authbypass-2025', port: '443', proto: 'tcp', ageDays: 9, status: 'Remediating',
    activity: [[9, 'system', 'Discovered by perimeter-scanner-01'], [7, 'automation', 'Assigned to Infra & Network (asset owner)'], [2, 'system', 'Patch window scheduled']] },
  { asset: 'branch-fw-02', check: 'arctic-lan-authbypass', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  { asset: 'proxy-01', check: 'squid-cache-overflow', port: '3128', proto: 'tcp', ageDays: 4, status: 'Open',
    activity: [[4, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0045)']] },
  { asset: 'proxy-01', check: 'glibc-qualys-failopen', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  { asset: 'web-lb-01', check: 'httpd-rewrite-overflow', port: '443', proto: 'tcp', ageDays: 11, status: 'Open',
    activity: [[11, 'system', 'Discovered by perimeter-scanner-01']] },
  { asset: 'db-core-01', check: 'glibc-qualys-failopen', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  { asset: 'k8s-node-01', check: 'arctic-lan-authbypass', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  // ---- 2024-2026 AI / K8s / Supply-Chain / RMM / OT findings ----
  { asset: 'bastion-01', check: 'openssh-regresshion', port: '22', proto: 'tcp', ageDays: 14, status: 'Open',
    activity: [[14, 'system', 'Discovered by perimeter-scanner-01 — verify whether distro backport applied before escalating']] },
  { asset: 'cicd-registry-01', check: 'xz-utils-backdoor', port: '22', proto: 'tcp', ageDays: 0, status: 'Open', dormant: true, credentialedOnly: true },
  { asset: 'idp-connector-01', check: 'screenconnect-authbypass', port: '8040', proto: 'tcp', ageDays: 3, status: 'Open',
    activity: [[3, 'system', 'Discovered by core-scanner-02 — CRITICAL KEV: internet-facing RMM relay']] },
  { asset: 'vpn-gateway-02', check: 'ivanti-csa-2025', port: '443', proto: 'tcp', ageDays: 5, status: 'Open',
    activity: [[5, 'system', 'Discovered by perimeter-scanner-01 — KEV active exploitation reported']] },
  { asset: 'k8s-api-01', check: 'ingress-nginx-nightmare', port: '8443', proto: 'tcp', ageDays: 6, status: 'Open',
    activity: [[6, 'system', 'Discovered by core-scanner-02 — admission webhook reachable outside control plane']] },
  { asset: 'ai-inference-01', check: 'mcp-unauth-tool-server', port: '8765', proto: 'tcp', ageDays: 2, status: 'Open',
    activity: [[2, 'system', 'Discovered by core-scanner-02 policy check — MCP tool list exposed without auth']] },
  { asset: 'ot-hmi-01', check: 'ot-modbus-unauth-write', port: '502', proto: 'tcp', ageDays: 18, status: 'Assigned', assignedTo: 'Infra & Network',
    activity: [[18, 'system', 'Discovered by core-scanner-02 OT policy audit'], [16, 'automation', 'Assigned to Infra & Network (OT segmentation review)']] },
]

// ---------------- generated finding model ----------------
export interface VmFinding {
  id: string
  checkId: string
  assetId: string
  port: string
  proto: string
  dormant: boolean
  credentialedOnly: boolean
  firstSeen: string
  lastSeen: string
  resolvedAt?: string
  initial: {
    status: VmStatus
    assignedTo?: string
    risk?: { by: string; justification: string; expiresAt: string }
    fp?: string
    attempts: number
    activity: VmActivity[]
  }
}

export interface VmCatalog {
  finding: VmFinding
  check: VmCheck
  asset: VmAsset
  severity: VmSeverity
  cvss: number
  vector?: string
  isPolicy: boolean
  slaDays: number
}

function daysAgoIso(now: Date, days: number): string {
  return new Date(now.getTime() - days * 86400000).toISOString()
}

/** Deterministic finding catalog — stable ids (FND-0001…), ages relative to `now`. */
export function buildFindings(now: Date = new Date()): VmCatalog[] {
  return MATRIX.map((m, i) => {
    const check = VM_CHECKS.find((c) => c.id === m.check)!
    const asset = VM_ASSETS.find((a) => a.id === m.asset)!
    const vector = check.vector
    const cvss = check.vector ? cvssBaseScore(parseCvssVector(check.vector)!) : (check.policy?.cvss ?? 0)
    const severity = check.policy?.severity ?? severityOf(cvss)
    const firstSeen = daysAgoIso(now, m.ageDays)
    const lastSeen = daysAgoIso(now, Math.min(m.ageDays, 3))
    const finding: VmFinding = {
      id: `FND-${String(i + 1).padStart(4, '0')}`,
      checkId: check.id,
      assetId: asset.id,
      port: m.port ?? 'n/a',
      proto: m.proto ?? 'tcp',
      dormant: !!(m.dormant || (check.credentialedOnly && m.ageDays === 0)), // credentialed-only checks start hidden
      credentialedOnly: !!check.credentialedOnly,
      firstSeen,
      lastSeen: m.dormant ? firstSeen : lastSeen,
      resolvedAt: m.fixedDaysAgo != null ? daysAgoIso(now, m.fixedDaysAgo) : undefined,
      initial: {
        status: m.status ?? 'Open',
        assignedTo: m.assignedTo,
        risk: m.risk ? { by: m.risk.by, justification: m.risk.justification, expiresAt: daysAgoIso(now, -m.risk.expiresDays) } : undefined,
        fp: m.fp,
        attempts: m.attempts ?? 0,
        activity: (m.activity ?? []).map(([d, by, text]) => ({ at: daysAgoIso(now, d), by, text })),
      },
    }
    return { finding, check, asset, severity, cvss, vector, isPolicy: !check.cve, slaDays: SLA_POLICY[severity] }
  })
}

// ---------------- risk scoring (VPR-style) ----------------
export interface VprInput {
  cvss: number
  epss?: number
  kev?: boolean
  exploitMaturity?: string
  internetFacing: boolean
  tier: VmTier
  ageDays: number
  slaDays: number
  status: VmStatus
}

/** Composite prioritization 0–1000: severity × threat reality × asset value × SLA pressure. */
export function vprScore(v: VprInput): number {
  if (isResolved(v.status)) return 0
  let s = v.cvss * 30
  if (v.epss != null) s += v.epss * 2.2
  if (v.kev) s += 180
  if (v.exploitMaturity === 'Weaponized') s += 70
  else if (v.exploitMaturity === 'POC') s += 25
  if (v.internetFacing) s += 80
  const tierW: Record<VmTier, number> = { 'Tier-0': 150, 'Tier-1': 90, 'Tier-2': 40, 'Tier-3': 10 }
  s += tierW[v.tier]
  const overdue = v.ageDays - v.slaDays
  if (overdue > 0) s += Math.min(160, overdue * 8)
  else if (v.ageDays > v.slaDays * 0.8) s += 35
  return Math.max(0, Math.min(1000, Math.round(s)))
}

// ---------------- scans ----------------
export type VmScanType = 'discovery' | 'credentialed' | 'verification'
export type VmScanStatus = 'running' | 'completed' | 'cancelled'

export interface VmScanRun {
  id: string
  zone: string
  type: VmScanType
  status: VmScanStatus
  targetAssets: string[]
  targetFindingId?: string
  startedAt: string
  durationMs: number
  completedAt?: string
  newFindingIds: string[]
  resolvedFindingIds: string[]
  note?: string
}

export function scanDurationMs(type: VmScanType, assetCount: number): number {
  if (type === 'verification') return 9000
  if (type === 'credentialed') return 15000 + assetCount * 2600
  return 12000 + assetCount * 1400
}

export function scanProgress(run: VmScanRun, now: Date = new Date()): number {
  if (run.status !== 'running') return run.status === 'completed' ? 100 : 0
  const elapsed = now.getTime() - new Date(run.startedAt).getTime()
  return Math.max(0, Math.min(100, Math.round((elapsed / run.durationMs) * 100)))
}

function djb2(str: string): number {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

/**
 * Deterministic verification outcome for a finding attempt.
 * 'regress-first' checks teach that a "fix" that didn't restart the service
 * fails the re-scan; everything else verifies ~78% of the time per attempt.
 */
export function verificationOutcome(findingId: string, checkId: string, attempt: number, check?: VmCheck): 'verified' | 'regressed' {
  if (check?.forcedVerify === 'regress-first') return attempt === 0 ? 'regressed' : 'verified'
  return djb2(`${checkId}:${findingId}:${attempt}`) % 100 < 78 ? 'verified' : 'regressed'
}

// ---------------- v203: remediation-SLA breach automation ----------------

/** Lifecycle state the breach scan needs per finding (the store's override
 *  shape — kept structural so vuln-mgmt stays import-safe anywhere). */
export interface VmBreachStateView {
  status?: VmStatus
  discoveredAt?: string
  activity?: VmActivity[]
}

/** One overdue finding that has not been breach-marked yet. */
export interface SlaBreachAction {
  findingId: string
  /** CVE id or check title — what the toast and activity name */
  label: string
  hostname: string
  tier: VmTier
  severity: VmSeverity
  slaDays: number
  ageDaysRounded: number
  overdueDays: number
  /** crossed within the last day — worth paging out loud, not just logging */
  fresh: boolean
  /** the automation activity entry text (also the idempotency marker) */
  activityText: string
}

/**
 * Which OPEN, non-dormant findings have outlived their remediation SLA
 * window and carry no breach marker yet — Tenable/Qualys-style breach
 * escalation, as a PURE list the store's tick applies. Idempotent by
 * construction: the emitted activityText is the "already escalated"
 * marker, so the same finding never appears twice across ticks.
 */
export function slaBreachDue(
  catalogs: VmCatalog[],
  stateById: Record<string, VmBreachStateView | undefined>,
  now: Date = new Date(),
): SlaBreachAction[] {
  const out: SlaBreachAction[] = []
  for (const cat of catalogs) {
    if (cat.finding.dormant) continue
    const st = stateById[cat.finding.id]
    const status = st?.status ?? cat.finding.initial.status
    if (isResolved(status)) continue
    const firstSeenAt = st?.discoveredAt ?? cat.finding.firstSeen
    const ageDays = (now.getTime() - new Date(firstSeenAt).getTime()) / 86400000
    if (ageDays <= cat.slaDays) continue
    const activity = st?.activity ?? cat.finding.initial.activity
    if (activity.some((x) => x.text.startsWith('SLA window breached'))) continue
    const overdueDays = Math.max(1, Math.floor(ageDays - cat.slaDays))
    out.push({
      findingId: cat.finding.id,
      label: cat.check.cve ?? cat.check.title,
      hostname: cat.asset.hostname,
      tier: cat.asset.tier,
      severity: cat.severity,
      slaDays: cat.slaDays,
      ageDaysRounded: Math.floor(ageDays),
      overdueDays,
      fresh: overdueDays <= 1,
      activityText: `SLA window breached — ${Math.floor(ageDays)} days old against a ${cat.slaDays}-day target (${cat.severity}). Escalated to the remediation board${cat.asset.tier === 'Tier-0' || cat.asset.tier === 'Tier-1' ? ' and the owning team was paged' : ''}; the finding is ${overdueDays} day${overdueDays === 1 ? '' : 's'} past its window.`,
    })
  }
  return out
}

// ---------------- metrics ----------------
export interface VmTrendPoint { day: string; open: number; critical: number; high: number }

export interface VmMetrics {
  total: number
  openCount: number
  riskAcceptedCount: number
  bySeverity: Record<VmSeverity, number>
  kevOpen: number
  slaBreached: number
  riskAcceptedActive: number
  riskAcceptedExpired: number
  reopenedRegression: number
  fixedVerified: number
  falsePositive: number
  mttrDays: number | null
  coveragePct: number
  zonesScanned: string[]
  trend: VmTrendPoint[]
  topAssets: Array<{ hostname: string; tier: VmTier; risk: number; findings: number }>
}

export interface VmFindingResolved {
  id: string
  severity: VmSeverity
  cvss: number
  kev: boolean
  exploitMaturity?: string
  assetId: string
  hostname: string
  tier: VmTier
  internetFacing: boolean
  status: VmStatus
  ageDays: number
  slaDays: number
  firstSeen: string
  resolvedAt?: string
  dormant: boolean
  vpr: number
  attempts?: number
  activity?: VmActivity[]
  riskExpired?: boolean
}

export function computeVmMetrics(findings: VmFindingResolved[], assets: VmAsset[], scans: VmScanRun[], nowRef?: Date): VmMetrics {
  const now = nowRef ?? new Date() // injectable clock — tests pin it; production samples the wall clock
  const active = findings.filter((f) => !f.dormant)
  const riskAccepted = active.filter((f) => f.status === 'Risk-Accepted')
  const open = active.filter((f) => !isResolved(f.status) && f.status !== 'Risk-Accepted')
  const bySeverity: Record<VmSeverity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
  for (const f of open) bySeverity[f.severity]++

  const reopened = active.filter((f) => f.status === 'Reopened')
  let riskAcceptedExpired = 0
  let reopenedRegression = 0
  for (const f of reopened) {
    const expiredByActivity = f.activity?.some((a) => /risk acceptance.*expired/i.test(a.text)) ?? false
    if (f.riskExpired === true || expiredByActivity) riskAcceptedExpired++
    else reopenedRegression++
  }

  const fixed = active.filter((f) => f.status === 'Fixed' && f.resolvedAt)
  const mttrDays = fixed.length
    ? Math.round((fixed.reduce((acc, f) => acc + (new Date(f.resolvedAt!).getTime() - new Date(f.firstSeen).getTime()) / 86400000, 0) / fixed.length) * 10) / 10
    : null

  const WEEK = 7 * 86400000
  const recentlyScanned = assets.filter((a) => a.lastScanDaysAgo != null && now.getTime() - new Date(daysAgoIso(now, a.lastScanDaysAgo)).getTime() <= WEEK)
  // coverage = assets seen by any completed scan (or seeded lastScan) within 7 days
  const scannedRecent = new Set<string>(recentlyScanned.map((a) => a.id))
  for (const sc of scans) {
    if (sc.status !== 'completed') continue
    if (now.getTime() - new Date(sc.completedAt ?? sc.startedAt).getTime() > WEEK) continue
    for (const id of sc.targetAssets) scannedRecent.add(id)
  }

  const trend: VmTrendPoint[] = []
  for (let d = 29; d >= 0; d--) {
    let openD = 0, crit = 0, high = 0
    for (const f of active) {
      if (f.status === 'Risk-Accepted') continue
      const firstD = (now.getTime() - new Date(f.firstSeen).getTime()) / 86400000
      if (firstD < d) continue // not yet discovered at that day
      const resD = f.resolvedAt ? (now.getTime() - new Date(f.resolvedAt).getTime()) / 86400000 : Infinity
      if ((f.status === 'Fixed' || f.status === 'False-Positive') && resD >= d) continue // already fixed or closed as FP by then
      if (f.status === 'False-Positive' && !f.resolvedAt) continue
      openD++
      if (f.severity === 'Critical') crit++
      else if (f.severity === 'High') high++
    }
    trend.push({ day: new Date(now.getTime() - d * 86400000).toISOString().slice(5, 10), open: openD, critical: crit, high })
  }

  const assetRisk = new Map<string, { risk: number; findings: number }>()
  for (const f of open) {
    const cur = assetRisk.get(f.assetId) ?? { risk: 0, findings: 0 }
    cur.risk += f.vpr
    cur.findings++
    assetRisk.set(f.assetId, cur)
  }
  const topAssets = [...assetRisk.entries()]
    .map(([assetId, v]) => ({ hostname: assets.find((a) => a.id === assetId)?.hostname ?? assetId, tier: assets.find((a) => a.id === assetId)?.tier ?? 'Tier-3', risk: v.risk, findings: v.findings }))
    .sort((a, b) => b.risk - a.risk)
    .slice(0, 6)

  const zonesScanned = [...new Set(scans.filter((s) => s.status === 'completed' && s.type !== 'verification').map((s) => s.zone))]

  return {
    total: active.length,
    openCount: open.length,
    riskAcceptedCount: riskAccepted.length,
    bySeverity,
    kevOpen: open.filter((f) => f.kev).length,
    slaBreached: open.filter((f) => f.ageDays > f.slaDays).length,
    riskAcceptedActive: riskAccepted.length,
    riskAcceptedExpired,
    reopenedRegression,
    fixedVerified: fixed.length,
    falsePositive: active.filter((f) => f.status === 'False-Positive').length,
    mttrDays,
    coveragePct: assets.length ? Math.round((scannedRecent.size / assets.length) * 100) : 0,
    zonesScanned,
    trend,
    topAssets,
  }
}
