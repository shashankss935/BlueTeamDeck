// ============================================================
// v60.1 P1B.2 — BATCH 4 metadata + variants + NEW CHAINS + BURSTS
// (Ransomware/Destructive, Supply Chain, Exposure, IoT)
// ============================================================
import { type KeyMeta, mergeKeyMeta } from './evidence'
import { registerVariants, registerLookAlike, setFrequency } from './variants'

export const BATCH4_META: Record<string, KeyMeta> = {
  // ransomware
  'rw-mass-rename': { category: 'Endpoint Security', rule: 'EDR-MASS-ENCRYPT-LIVE', zone: 'Fleet', role: 'File shares + endpoints', confidence: 'High', device: 'EDR fleet telemetry' },
  'rw-backup-server-access': { category: 'Endpoint Security', rule: 'SIEM-BACKUP-SRV-ANOMALY', zone: 'Backup tier', role: 'Backup server', confidence: 'High', device: 'SIEM + backup audit' },
  'rw-hypervisor-encrypt': { category: 'Endpoint Security', rule: 'SIEM-HYPERVISOR-LOCK', zone: 'Virtualization', role: 'Hypervisor fleet', confidence: 'High', device: 'vCenter + host console' },
  'rw-wiper': { category: 'Endpoint Security', rule: 'EDR-WIPER-OVERWRITE', zone: 'Fleet', role: 'Server fleet', confidence: 'High', device: 'EDR fleet telemetry' },
  'rw-malicious-gpo': { category: 'Identity Security', rule: 'SIEM-GPO-DOMAINROOT-LINK', zone: 'Internal corporate', role: 'Domain controller', confidence: 'High', device: 'Windows Server AD (audit)' },
  'rw-staging-exfil-pre-encrypt': { category: 'Data Security', rule: 'DLP-STAGE-EXFIL-PRELOCK', zone: 'Internal corporate', role: 'Finance/legal shares', confidence: 'High', device: 'DLP + NDR join' },
  'noise-backup-rotation': { category: 'Endpoint Security', rule: 'SIEM-BACKUP-SRV-ANOMY', zone: 'Backup tier', role: 'Backup server', confidence: 'Low', device: 'Backup job log' },
  'noise-disk-encryption-rollout': { category: 'Endpoint Security', rule: 'EDR-MASS-ENCRYPT-LIVE', zone: 'Fleet', role: 'Laptop fleet', confidence: 'Low', device: 'EDR fleet telemetry' },
  'noise-migration-rename': { category: 'Endpoint Security', rule: 'EDR-MASS-RENAME', zone: 'Internal corporate', role: 'File server', confidence: 'Low', device: 'EDR + change join' },
  'noise-archive-compress': { category: 'Data Security', rule: 'DLP-STAGE-EXFIL-PRELOCK', zone: 'Internal corporate', role: 'File server', confidence: 'Low', device: 'File audit' },
  // supply chain
  'sc-malicious-package': { category: 'Cloud Security', rule: 'SCA-MALICIOUS-PKG-INSTALL', zone: 'CI/CD', role: 'Build host', confidence: 'High', device: 'SCA + registry proxy' },
  'sc-typosquat': { category: 'Cloud Security', rule: 'SCA-TYPOSQUAT-HIT', zone: 'CI/CD', role: 'CI pipeline', confidence: 'High', device: 'SCA gate' },
  'sc-vendor-update-compromised': { category: 'Endpoint Security', rule: 'EDR-SIGNED-BACKDOOR-ADVISORY', zone: 'Fleet', role: 'Workstation fleet', confidence: 'Medium', device: 'EDR + advisory feed' },
  'sc-vendor-vpn-odd-hours': { category: 'Identity Security', rule: 'IAM-VENDOR-WINDOW-DEVIATION', zone: 'DMZ', role: 'Vendor jump host', confidence: 'High', device: 'IAM + contract join' },
  'sc-oauth-scope-creep': { category: 'Identity Security', rule: 'IAM-OAUTH-SCOPE-DELTA', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'High', device: 'Entra ID consent audit' },
  'sc-repo-secret-commit': { category: 'Cloud Security', rule: 'SECSCAN-REPO-LIVE-SECRET', zone: 'CI/CD', role: 'Code repositories', confidence: 'High', device: 'Secret scanning' },
  'noise-dep-update-bot': { category: 'Cloud Security', rule: 'SCA-DEP-CHANGE', zone: 'CI/CD', role: 'Repositories', confidence: 'Low', device: 'SCA + bot identity join' },
  'noise-vendor-maintenance-ticket': { category: 'Identity Security', rule: 'IAM-VENDOR-WINDOW-DEVIATION', zone: 'DMZ', role: 'Vendor jump host', confidence: 'Low', device: 'IAM + contract join' },
  'noise-saas-integration-approved': { category: 'Identity Security', rule: 'IAM-OAUTH-SCOPE-DELTA', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID consent audit' },
  'noise-package-mirror-sync': { category: 'Cloud Security', rule: 'SCA-DEP-CHANGE', zone: 'CI/CD', role: 'Registry mirror', confidence: 'Low', device: 'Registry proxy log' },
  // exposure
  'ex-cve-exploit-attempt': { category: 'Web Security', rule: 'WAF-CVE-EXPLOIT-SUCCESS', zone: 'DMZ', role: 'Public API gateway', confidence: 'High', device: 'WAF + app logs' },
  'ex-default-creds': { category: 'Network Security', rule: 'SIEM-DEFAULT-CRED-SUCCESS', zone: 'DMZ', role: 'Exposed device', confidence: 'High', device: 'SIEM + device syslog' },
  'ex-admin-panel-hit': { category: 'Web Security', rule: 'WAF-EXPOSED-PANEL-BRUTE', zone: 'DMZ', role: 'Marketing site', confidence: 'High', device: 'WAF' },
  'noise-scanner-lab-host': { category: 'Vulnerability', rule: 'VULN-CRIT-NO-REACHABILITY', zone: 'Lab VLAN', role: 'Lab host', confidence: 'Low', device: 'Vuln scanner + FW join' },
  'noise-expired-cert': { category: 'Vulnerability', rule: 'CERT-EXPIRY-INTERNAL', zone: 'Internal corporate', role: 'Internal service', confidence: 'Low', device: 'Cert monitoring' },
  'noise-unpatched-isolated': { category: 'Vulnerability', rule: 'VULN-CRIT-NO-REACHABILITY', zone: 'OT segment', role: 'OT host', confidence: 'Low', device: 'Vuln scanner + FW join' },
  // iot
  'iot-beacon-unknown': { category: 'Network Security', rule: 'NDR-IOT-UNDOC-C2', zone: 'IoT VLAN', role: 'Smart device', confidence: 'High', device: 'NDR sensor' },
  'iot-rogue-device': { category: 'Network Security', rule: 'NDR-ROGUE-AP-EVILTWIN', zone: 'Office VLAN', role: 'Office wireless', confidence: 'High', device: 'NDR + WIPS' },
  'iot-badge-mismatch': { category: 'Insider Threat', rule: 'SIEM-BADGE-LOGIN-MISMATCH', zone: 'Internal corporate', role: 'Finance workstation', confidence: 'Medium', device: 'Badge + SIEM join' },
  'noise-printer-firmware-check': { category: 'Network Security', rule: 'NDR-IOT-UNDOC-C2', zone: 'IoT VLAN', role: 'Printer fleet', confidence: 'Low', device: 'NDR sensor' },
  'noise-smart-display-dns': { category: 'Network Security', rule: 'DNS-VOLUME-NXDOMAIN', zone: 'IoT VLAN', role: 'Meeting-room displays', confidence: 'Low', device: 'DNS analytics' },
  'noise-conference-room-update': { category: 'Network Security', rule: 'NDR-MASS-INGRESS', zone: 'IoT VLAN', role: 'Conference systems', confidence: 'Low', device: 'NDR sensor' },
  'noise-new-employee-first-day': { category: 'Identity Security', rule: 'IAM-FIRST-DAY-BURST', zone: 'Identity plane', role: 'Identity provider (SSO)', confidence: 'Low', device: 'Entra ID sign-in logs' },
  'noise-it-bulk-gpo': { category: 'Identity Security', rule: 'SIEM-GPO-DOMAINROOT-LINK', zone: 'Internal corporate', role: 'Domain controller', confidence: 'Low', device: 'Windows Server AD (audit)' },
  'noise-iot-dhcp-snooping': { category: 'Network Security', rule: 'NDR-MAC-MOVE-PORTSEC', zone: 'Office VLAN', role: 'Access switch', confidence: 'Low', device: 'Switch port security' },
  'noise-mailbox-full-autoresponder': { category: 'Email Security', rule: 'EGW-VOLUME-BURST', zone: 'Email perimeter', role: 'Mail service', confidence: 'Low', device: 'mail-gateway (SEG)' },
}

mergeKeyMeta(BATCH4_META)

// fix the one typo'd rule id above (kept the bad spelling visible for review)
BATCH4_META['noise-backup-rotation'].rule = 'SIEM-BACKUP-SRV-ANOMALY'

// ---------------- variants ----------------
registerVariants('rw-staging-exfil-pre-encrypt', [
  { key: 'cloud-provider', technique: 'Exfil to a file-share cloud provider', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'staged archives uploaded to Mega-style provider before encryption' },
  { key: 'rclone-tunnel', technique: 'rclone with encrypted config to object storage', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'rclone process with obfuscated remote config on the staging host' },
  { key: 'vps-egress', technique: 'Direct VPS upload over SSH', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'long SFTP sessions to a fresh VPS IP before the lock event' },
])
registerVariants('sc-malicious-package', [
  { key: 'dependency-confusion', technique: 'Internal package name registered publicly', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'public package name identical to the internal one, higher version' },
  { key: 'typosquat-install', technique: 'Typosquat of a popular package', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'name differs from the real package by one character' },
  { key: 'protestware-hijack', technique: 'Hijacked maintainer account pushing a malicious version', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'long-dormant package released a new version with a postinstall hook' },
])
registerVariants('ex-cve-exploit-attempt', [
  { key: 'mass-scan-hit', technique: 'Mass scanner found the unpatched service', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'many sources probing the same CVE, one success marker' },
  { key: 'targeted-poc', technique: 'Targeted use of a published PoC', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'single source, careful request shaping, success markers in responses' },
  { key: 'n-day-quiet', technique: 'Quiet n-day exploit with no visible payload drop yet', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'exploit success marker followed by reconnaissance-looking requests' },
])

// ---------------- look-alike pairs ----------------
registerLookAlike(
  { template: 'rw-backup-server-access', variant: 'default' },
  { template: 'noise-backup-rotation', variant: 'default' },
  'activity on the backup server out of pattern',
  'scheduled retention job vs finance-user SSH session probing immutability',
)
registerLookAlike(
  { template: 'rw-mass-rename', variant: 'default' },
  { template: 'noise-migration-rename', variant: 'default' },
  'mass file rename event',
  'ransom extension + notes + canaries vs sanctioned tool with preserved originals',
)
registerLookAlike(
  { template: 'sc-vendor-vpn-odd-hours', variant: 'default' },
  { template: 'noise-vendor-maintenance-ticket', variant: 'default' },
  'vendor remote access session',
  'in-window, usual ASN, scoped session vs 03:12 login, new ASN, scope creep',
)
registerLookAlike(
  { template: 'sc-oauth-scope-creep', variant: 'default' },
  { template: 'noise-saas-integration-approved', variant: 'default' },
  'third-party OAuth scope grant',
  'admin consent with security review vs user consent escalating mail/files scopes',
)
registerLookAlike(
  { template: 'iot-beacon-unknown', variant: 'default' },
  { template: 'noise-printer-firmware-check', variant: 'default' },
  'IoT device external traffic',
  'vendor-documented endpoints, fixed cadence vs DGA DNS + undocumented nightly HTTPS',
)
registerLookAlike(
  { template: 'rw-staging-exfil-pre-encrypt', variant: 'cloud-provider' },
  { template: 'noise-cloud-migration', variant: 'default' },
  'bulk data movement to cloud storage',
  'change-ticketed migration vs pre-encryption staging of finance/legal shares',
)

// ---------------- frequency classes ----------------
setFrequency('rw-wiper', 'rare')
setFrequency('rw-hypervisor-encrypt', 'rare')
setFrequency('rw-malicious-gpo', 'rare')
setFrequency('rw-mass-rename', 'uncommon')
setFrequency('rw-backup-server-access', 'uncommon')
setFrequency('rw-staging-exfil-pre-encrypt', 'uncommon')
setFrequency('sc-vendor-update-compromised', 'rare')
setFrequency('ex-default-creds', 'uncommon')
setFrequency('ex-cve-exploit-attempt', 'uncommon')
setFrequency('sc-malicious-package', 'uncommon')
setFrequency('noise-backup-rotation', 'common')
setFrequency('noise-dep-update-bot', 'common')
setFrequency('noise-printer-firmware-check', 'common')
setFrequency('noise-expired-cert', 'common')

// ============================================================
// NEW CAMPAIGN CHAINS (spec: at least 8 new) — appended to
// CHAINS by templates.ts (single source preserved: the chain
// definitions live in the shared module, imported once).
// ============================================================
export const NEW_CHAINS = [
  {
    key: 'vpn-ransomware', label: 'Stolen VPN creds → reconnaissance → ransomware deployment',
    steps: [
      { template: 'net-rdp-bruteforce', delaySec: [0, 0] },
      { template: 'noise-vpn-reconnect-storm', delaySec: [2, 4] }, // the cover: looks like recovery noise
      { template: 'rw-backup-server-access', delaySec: [3, 6] },
      { template: 'rw-staging-exfil-pre-encrypt', delaySec: [4, 8] },
      { template: 'rw-mass-rename', delaySec: [5, 9] },
    ],
  },
  {
    key: 'bec-aitm', label: 'AiTM phish → mailbox rule → bank-detail fraud',
    steps: [
      { template: 'phish-kit-mfa-bypass', delaySec: [0, 0] },
      { template: 'aitm-session-theft', delaySec: [2, 5] },
      { template: 'mailbox-forward-rule', delaySec: [3, 6] },
      { template: 'bec-bank-detail', delaySec: [4, 8] },
    ],
  },
  {
    key: 'supply-chain-cloud', label: 'Malicious package → credential theft → cloud takeover',
    steps: [
      { template: 'sc-malicious-package', delaySec: [0, 0] },
      { template: 'cloud-cicd-secret-theft', delaySec: [2, 5] },
      { template: 'cloud-iam-privesc', delaySec: [3, 7] },
      { template: 'cloud-mass-storage-download', delaySec: [4, 9] },
    ],
  },
  {
    key: 'edge-webshell-lateral', label: 'Edge CVE → web shell → lateral movement → exfil',
    steps: [
      { template: 'net-edge-device-exploit', delaySec: [0, 0] },
      { template: 'web-shell-upload', delaySec: [3, 6] },
      { template: 'pass-the-hash', delaySec: [4, 8] },
      { template: 'net-exfil-uncommon-protocol', delaySec: [5, 10] },
    ],
  },
  {
    key: 'helpdesk-takeover', label: 'Helpdesk social engineering → MFA reset → privilege escalation',
    steps: [
      { template: 'exec-impersonation', delaySec: [0, 0] },
      { template: 'helpdesk-social-reset', delaySec: [2, 5] },
      { template: 'mfa-new-device-after-risk', delaySec: [3, 6] },
      { template: 'privgroup-change', delaySec: [4, 8] },
    ],
  },
  {
    key: 'kerberoast-domain', label: 'Kerberoasting → DCSync → golden ticket',
    steps: [
      { template: 'kerberoasting', delaySec: [0, 0] },
      { template: 'asrep-roasting', delaySec: [2, 5] },
      { template: 'dcsync', delaySec: [4, 8] },
      { template: 'golden-ticket', delaySec: [5, 10] },
    ],
  },
  {
    key: 'cloud-key-mining', label: 'Leaked CI key → crypto-mining fleet',
    steps: [
      { template: 'sc-repo-secret-commit', delaySec: [0, 0] },
      { template: 'cloud-root-access-key', delaySec: [2, 4] },
      { template: 'cloud-crypto-mining', delaySec: [3, 7] },
      { template: 'cloud-logging-disabled', delaySec: [4, 8] },
    ],
  },
  {
    key: 'insider-wiper', label: 'Insider sabotage → wiper → mass deletion',
    steps: [
      { template: 'insider-resignation-download', delaySec: [0, 0] },
      { template: 'insider-share-deletion', delaySec: [3, 6] },
      { template: 'rw-wiper', delaySec: [4, 9] },
    ],
  },
  {
    key: 'stealer-rdp-lateral', label: 'Infostealer → stolen creds → RDP lateral spread',
    steps: [
      { template: 'edr-office-script-child', delaySec: [0, 0] },
      { template: 'edr-infostealer', delaySec: [2, 5] },
      { template: 'net-rdp-bruteforce', delaySec: [3, 6] },
      { template: 'pass-the-hash', delaySec: [4, 8] },
      { template: 'edr-lsass-dump', delaySec: [5, 9] },
    ],
  },
  {
    key: 'qr-aitm-c2', label: 'QR phishing → session theft → C2 from mobile-adjacent host',
    steps: [
      { template: 'qr-phishing', delaySec: [0, 0] },
      { template: 'phish-kit-mfa-bypass', delaySec: [2, 5] },
      { template: 'aitm-session-theft', delaySec: [3, 6] },
      { template: 'c2-beacon', delaySec: [4, 9] },
    ],
  },
] as const

// ============================================================
// NEW BURST FAMILIES (spec: at least 4 new)
// ============================================================
export interface NewBurstFamily {
  key: string
  label: string
  templateKeys: string[]
  count: [number, number]
  windowSec: [number, number]
  sharedInfrastructure: boolean
}

export const NEW_BURST_FAMILIES: NewBurstFamily[] = [
  {
    key: 'stuffing-wave', label: 'Credential-stuffing wave',
    templateKeys: ['net-login-portal-stuffing', 'batch-logins', 'noise-sso-outage'],
    count: [6, 18], windowSec: [30, 120], sharedInfrastructure: true,
  },
  {
    key: 'volumetric-ddos', label: 'Volumetric DDoS burst',
    templateKeys: ['ddos', 'fw-block-flood'],
    count: [10, 24], windowSec: [20, 60], sharedInfrastructure: true,
  },
  {
    key: 'vuln-scan-storm', label: 'Vulnerability-scan storm',
    templateKeys: ['port-scan', 'disc-lan-port-sweep', 'authorized-scan'],
    count: [8, 20], windowSec: [40, 150], sharedInfrastructure: true,
  },
  {
    key: 'reset-wave', label: 'Password-reset wave after policy change',
    templateKeys: ['noise-reset-wave', 'batch-logins', 'noise-sso-outage'],
    count: [10, 26], windowSec: [60, 240], sharedInfrastructure: false,
  },
  {
    key: 'phish-qr-wave', label: 'QR phishing wave',
    templateKeys: ['qr-phishing', 'phishing-attachment', 'phishing-url-click'],
    count: [6, 16], windowSec: [40, 140], sharedInfrastructure: true,
  },
  {
    key: 'portal-brute-storm', label: 'Login-portal brute storm',
    templateKeys: ['net-rdp-bruteforce', 'net-login-portal-stuffing', 'ssh-bruteforce'],
    count: [8, 22], windowSec: [30, 100], sharedInfrastructure: true,
  },
]
