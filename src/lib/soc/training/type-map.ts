// v120 — alert → investigation-type map.
//
// WHY: the Training Lab teaches 23 investigation types (TRAINING_CATEGORIES),
// but a live alert never carried one. Its `category` is the SOURCE SYSTEM's
// category ("Email Security", "Endpoint Security" …) and `templateKey` is
// withheld from the client — so before v120 every live alert fell through
// `lensFor()`'s fallback: one generic L2 card for the whole queue, no type
// chips, and the L1 / L3 tracks unreachable. Only ~90 of the 609 templates
// were listed in the registry.
//
// This module is the single source of truth for "which investigation type
// does this alert kind belong to". It is deliberately import-light (it only
// reads TRAINING_CATEGORIES) so both the server (`buildAlert` stamps the
// result on every alert) and the client (for alerts that arrive without the
// stamp) can use it.
//
// Resolution order, most specific first:
//   1. TYPE_BY_KEY        — a key whose type is decided per key (multi-type
//                           keys where the first-listed type is not the one
//                           an analyst opens; families that split by key)
//   2. the registry       — first TRAINING_CATEGORIES entry listing the key
//   3. TYPE_BY_LABEL      — "source category | type label" for the labels
//                           whose investigation differs from the category
//   4. CATEGORY_DEFAULT   — the type the source category mostly produces
//
// tests/alert-types-v120.test.ts asserts every catalogue key resolves to a
// registered type and that no table entry points at a type that no longer
// exists or a key that was renamed.

import { TRAINING_CATEGORIES } from './types'

/** What a source category mostly produces, when the label says no more. */
export const CATEGORY_DEFAULT: Record<string, string> = {
  'Email Security': 'phishing',
  'Endpoint Security': 'malware',
  'Identity Security': 'auth-anomalies',
  'Network Security': 'dns-network',
  'Cloud Security': 'cloud',
  'Data Security': 'exfil',
  'Insider Threat': 'insider',
  'Web Security': 'vuln-exploit',
  'Persistence': 'persistence',
  'Vulnerability': 'vuln-exploit',
  // v215 (A6): the new categories get real investigation lenses
  'AI Security': 'scripting',
  'Application & API Security': 'vuln-exploit',
  'Detection & Hunting': 'detection-engineering',
}

/** "source category | type label" → type, for labels whose investigation is
 *  not the category default. */
export const TYPE_BY_LABEL: Record<string, string> = {
  // ── Email Security (default phishing)
  // ── v215 (A6): the AI/agentic + AppSec/API + fraud label family
  'AI Security|Prompt Injection': 'scripting',
  'AI Security|Agent Abuse': 'scripting',
  'AI Security|Agent Noise': 'scripting',
  'AI Security|Result Poisoning': 'admin',
  'AI Security|AI Exfiltration': 'exfil',
  'AI Security|Shadow AI': 'exfil',
  'AI Security|Key Leak': 'auth-anomalies',
  'AI Security|Defense Impairment': 'admin',
  'AI Security|AI Automation': 'admin',
  'AI Security|Authorized Testing': 'recon',
  'Application & API Security|Payment Fraud': 'insider',
  'Application & API Security|Carding': 'bruteforce',
  'Application & API Security|Credential Stuffing': 'bruteforce',
  'Application & API Security|JWT Forgery': 'auth-anomalies',
  'Application & API Security|Token Replay': 'auth-anomalies',
  'Application & API Security|Auth Bypass': 'auth-anomalies',
  'Application & API Security|BOLA / IDOR': 'vuln-exploit',
  'Application & API Security|SSRF': 'vuln-exploit',
  'Application & API Security|Exploitation': 'vuln-exploit',
  'Application & API Security|Exposed Service': 'vuln-exploit',
  'Application & API Security|Webhook Tampering': 'vuln-exploit',
  'Application & API Security|Data Leakage': 'exfil',
  'Application & API Security|Data Transfer': 'exfil',
  'Application & API Security|Automation': 'admin',
  'Application & API Security|Authorized Testing': 'recon',
  'Application & API Security|Scanner Noise': 'admin',
  'Application & API Security|Penny-drop Testing': 'insider',
  'Application & API Security|Credential Leak': 'auth-anomalies',
  'Application & API Security|Batch Processing': 'admin',
  'Data Security|Payment Fraud': 'insider',
  'Data Security|Carding': 'bruteforce',
  'Endpoint Security|ClickFix': 'scripting',
  'Endpoint Security|Infostealer': 'malware',
  'Endpoint Security|Cloud Key Abuse': 'cloud',
  'Endpoint Security|Backup Activity': 'admin',
  'Endpoint Security|Automation': 'admin',
  'Cloud Security|Data Exposure': 'exfil',
  'Cloud Security|Defense Impairment': 'admin',
  'Cloud Security|Data Transfer': 'exfil',
  'Identity Security|Social Engineering': 'auth-anomalies',
  'Identity Security|Account Takeover': 'auth-anomalies',
  'Identity Security|Account Manipulation': 'auth-anomalies',
  'Identity Security|Impossible Travel': 'auth-anomalies',
  'Network Security|Exploitation': 'vuln-exploit',
  'Network Security|Remote Access': 'admin',
  'Network Security|Authorized Testing': 'recon',
  'Web Security|Exposed Service': 'vuln-exploit',
  'Web Security|Data Exposure': 'exfil',
  'Web Security|Authorized Testing': 'recon',
  'Detection & Hunting|Hunt Finding': 'hunt-finding',
  'Detection & Hunting|Detection Engineering': 'detection-engineering',
  'Email Security|BEC': 'phishing',
  'Email Security|Data Transfer': 'phishing',

  // ── Email Security (default phishing)
  'Email Security|Collection': 'persistence',
  'Email Security|Mail Rule Abuse': 'persistence',
  'Email Security|Persistence': 'persistence',
  'Email Security|Identity Chain': 'malware',
  'Email Security|Reconnaissance': 'recon',
  'Email Security|Misconfiguration': 'admin',
  'Email Security|Policy Violation': 'admin',

  // ── Endpoint Security (default malware)
  'Endpoint Security|APT Campaign': 'persistence',
  'Endpoint Security|Banking Anomaly': 'exfil',
  'Endpoint Security|C2 Communication': 'c2',
  'Endpoint Security|Command and Control': 'c2',
  'Endpoint Security|Collection': 'discovery',
  'Endpoint Security|Credential Access': 'priv-esc',
  'Endpoint Security|Cryptomining': 'admin',
  'Endpoint Security|Destructive': 'ransomware',
  'Endpoint Security|Discovery': 'discovery',
  'Endpoint Security|Execution': 'scripting',
  'Endpoint Security|Impact': 'ransomware', // rw-* and shadow-copy deletion; tools-killed keys are listed under `impact` in the registry
  'Endpoint Security|Lateral Movement': 'lateral',
  'Endpoint Security|Log Tampering': 'impact',
  'Endpoint Security|Operations': 'ransomware',
  'Endpoint Security|PUP': 'malware',
  'Endpoint Security|Policy Violation': 'admin',
  'Endpoint Security|Privilege Escalation': 'priv-esc',
  'Endpoint Security|Ransomware': 'ransomware',
  'Endpoint Security|Ransomware Precursor': 'ransomware',
  'Endpoint Security|Remote Access': 'admin',
  'Endpoint Security|Remote Execution': 'lateral',
  'Endpoint Security|Resource Hijacking': 'admin',
  'Endpoint Security|SIEM Noise': 'admin',
  'Endpoint Security|Script Blocked': 'scripting',
  'Endpoint Security|Sensor Health': 'admin',
  'Endpoint Security|Suspicious PowerShell': 'scripting',
  'Endpoint Security|Tooling': 'recon',
  'Endpoint Security|Supply Chain': 'vuln-exploit',
  'Endpoint Security|Worm Behavior': 'lateral',

  // ── Identity Security (default auth-anomalies)
  'Identity Security|Account Lockout': 'bruteforce',
  'Identity Security|AD Attack': 'priv-esc',
  'Identity Security|Credential Access': 'priv-esc',
  'Identity Security|Device Health': 'admin',
  'Identity Security|Discovery': 'discovery',
  'Identity Security|Identity Security': 'admin',
  'Identity Security|Impact': 'impact',
  'Identity Security|Kerberos Abuse': 'priv-esc',
  'Identity Security|Lateral Movement': 'lateral',
  'Identity Security|Misconfiguration': 'admin',
  'Identity Security|Password Spraying': 'bruteforce',
  'Identity Security|Policy Violation': 'admin',
  'Identity Security|Privilege Abuse': 'priv-esc',
  'Identity Security|Privilege Change': 'admin',
  'Identity Security|Privilege Escalation': 'priv-esc',
  'Identity Security|Reconnaissance': 'recon',
  'Identity Security|SIEM Noise': 'bruteforce',

  // ── Network Security (default dns-network)
  'Network Security|Anonymizer': 'c2',
  'Network Security|Authorized Scanning': 'recon',
  'Network Security|Beacon Pattern': 'c2',
  'Network Security|Brute Force': 'bruteforce',
  'Network Security|C2 Callback': 'c2',
  'Network Security|C2 Communication': 'c2',
  'Network Security|Command and Control': 'c2',
  'Network Security|Deception': 'lateral',
  'Network Security|Discovery': 'discovery',
  'Network Security|Exfiltration': 'exfil',
  'Network Security|Infrastructure': 'recon',
  'Network Security|Initial Access': 'vuln-exploit',
  'Network Security|Lateral Movement': 'lateral',
  'Network Security|Reconnaissance': 'recon',
  'Network Security|Telemetry': 'admin',
  'Network Security|Threat Intel': 'recon',
  'Network Security|Threat Intel Match': 'c2',
  'Network Security|Tunneling': 'c2',
  'Network Security|Vulnerability': 'lateral',

  // ── Cloud Security (default cloud)
  'Cloud Security|C2 Communication': 'c2',
  'Cloud Security|Collection': 'exfil',
  'Cloud Security|Data Loss': 'exfil',
  'Cloud Security|Exfiltration': 'exfil',
  'Cloud Security|IAM Abuse': 'priv-esc',
  'Cloud Security|Impact': 'admin',
  'Cloud Security|Privilege Escalation': 'priv-esc',
  'Cloud Security|Supply Chain': 'vuln-exploit',

  // ── Data Security (default exfil)
  'Data Security|Banking Anomaly': 'impact',
  'Data Security|Banking Forensics': 'impact',
  'Data Security|Banking Fraud': 'insider',
  'Data Security|Fraud Adjacency': 'auth-anomalies',

  // ── Insider Threat (default insider)
  'Insider Threat|Sabotage': 'impact',

  // ── Persistence (default persistence)
  'Persistence|Lateral Movement': 'lateral',

  // ── Web Security (default vuln-exploit)
  'Web Security|Bot Traffic': 'recon',
  'Web Security|Business Operations': 'phishing',
  'Web Security|Credential Access': 'bruteforce',
  'Web Security|Credential Stuffing': 'bruteforce',
  'Web Security|Malware': 'malware',
  'Web Security|Operations': 'recon',
  'Web Security|Persistence': 'persistence',
  'Web Security|Policy Violation': 'admin',
  'Web Security|Reconnaissance': 'recon',

  // ── Vulnerability (default vuln-exploit)
  'Vulnerability|Compliance': 'detection-engineering',
  'Vulnerability|Detection Engineering': 'detection-engineering',
  'Vulnerability|Hunt Finding': 'hunt-finding',
  'Vulnerability|Telemetry': 'detection-engineering',
}

/** Per-key decisions. Two kinds of entry live here:
 *  • a registry key that several types list, where the first-listed type is
 *    not the one an analyst opens the case as;
 *  • a key whose family splits by key (one label, several investigations). */
export const TYPE_BY_KEY: Record<string, string> = {
  // registry keys, first-listed type corrected
  'suspicious-powershell': 'scripting', 'priv-esc': 'priv-esc', 'lateral-wmi': 'lateral', 'ransomware': 'ransomware',
  'log-cleared': 'impact', 'recon-tenant-enum': 'recon', 'insider-usb': 'insider', 'dns-tunneling': 'c2',
  'disc-lan-port-sweep': 'discovery', 'disc-share-discovery': 'discovery', 'rd-vps-staging': 'recon',
  'impact-account-lockout-wave': 'impact', 'av-disabled': 'impact',

  // Endpoint Security
  'p3-apt-cleanup-anti-forensics': 'impact', 'p3-apt-dual-implant-redundancy': 'persistence',
  'edr-infostealer': 'malware', 'p1-bitsadmin-lolbas': 'lotl', 'p1-script-host-block': 'scripting',
  'edr-rundll32-abuse': 'lotl', 'edr-mshta-exec': 'lotl', 'edr-certutil-download': 'lotl', 'edr-regsvr-proxy': 'lotl',
  'p3-lolbin-certutil-transfer': 'lotl', 'p3-lolbin-rundll32-exec': 'lotl', 'p3-lolbin-mshta-http': 'lotl',
  'p3-c2-wsl-abuse': 'c2', 'p3-uncommon-script-writer': 'scripting', 'smb-worm': 'malware',
  'edr-edr-tamper': 'impact', 'p1-edr-tamper-alert': 'impact', 'p2-uninstaller-fleet': 'impact',
  'p3-sysmon-config-tamper': 'impact', 'p3-log-injection-siem': 'impact', 'p2-edr-blind-host': 'impact',
  'noise-rmm-admin-script': 'admin', 'noise-remote-support': 'admin', 'noise-build-lineage': 'scripting',
  'noise-build-server-scripts': 'scripting', 'patch-wave-fleet': 'scripting', 'noise-av-scan-spike': 'malware',
  'noise-game-launcher': 'malware', 'noise-password-manager': 'malware', 'noise-it-imaging': 'ransomware',
  'noise-backup-rotation': 'ransomware', 'noise-disk-encryption-rollout': 'ransomware', 'noise-migration-rename': 'ransomware',

  // Identity Security
  'p3-apt-identity-ghost-graph': 'multi-stage', 'p3-apt-living-off-identity': 'lotl', 'noise-it-bulk-gpo': 'admin',
  'noise-offboarding-handover': 'insider', 'noise-admin-change-approved': 'admin', 'vpn-mfa-flaky': 'auth-anomalies',
  'p3-decep-ou-trip': 'discovery', 'p3-decep-db-credential-trip': 'lateral',

  // Network Security
  'p3-apt-dns-history-pivot': 'multi-stage', 'p3-apt-wmi-recon-sweep': 'discovery', 'p2-bank-atm-network-implant': 'c2',
  'p3-bank-atm-firmware-tamper': 'impact', 'p1-sec-tool-false-c2': 'c2', 'port-scan': 'dns-network',
  'fw-block-flood': 'dns-network', 'p3-ad-dns-zone-wildcard': 'persistence',
  'dga-callback': 'c2', 'nonstd-port': 'c2', 'iot-rogue-device': 'dns-network',
  'p2-ot-hmi-remote-access': 'lateral', 'p2-ot-plc-write': 'impact', 'p2-ot-modbus-scan': 'recon',
  'p3-ot-engineering-ws-comp': 'lateral', 'p3-ot-historian-data-inject': 'impact', 'p3-ot-safety-system-target': 'recon',
  'p3-ot-vendor-backdoor-found': 'persistence',

  // Cloud Security
  'p1-cloud-console-newgeo': 'auth-anomalies', 'p3-c2-cloud-metadata': 'c2', 'cloud-role-assumption-anomaly': 'priv-esc',
  'p2-cloud-lambda-persist': 'persistence', 'cloud-container-escape': 'cloud', 'p2-k8s-crypto-mining-pod': 'admin',
  'p2-k8s-secret-exfil': 'exfil', 'p2-k8s-rbac-escalate': 'priv-esc', 'p2-k8s-priv-pod-exec': 'priv-esc',
  'p3-k8s-manifest-injection': 'priv-esc', 'p2-docker-socket-abuse': 'priv-esc', 'p2-k8s-sidecar-inject': 'persistence',
  'p3-k8s-cri-dns-hijack': 'c2',

  // Data Security
  'p3-bank-ach-orchestration': 'insider', 'p3-bank-sanctions-screening-bypass': 'insider',
  'rw-staging-exfil-pre-encrypt': 'ransomware',

  // Insider Threat
  'p3-apt-staging-lateral-matrix': 'multi-stage', 'p3-hunt-unicorn-compound': 'hunt-finding',
  'p1-crypto-withdraw-atm-mule': 'auth-anomalies',

  // Web Security
  'p1-proxy-cat-new-weaponized': 'malware',

  // Vulnerability
  'p3-apt-timezone-artifact': 'hunt-finding',

  // Email Security
  'noise-shared-mailbox-rule': 'persistence',
}

/** Is this id one of the registered investigation types? */
export function isTypeId(id: string | undefined): boolean {
  return !!id && TRAINING_CATEGORIES.some((c) => c.id === id)
}

/** Every registered type that lists this template key, in registry order. */
export function registryTypesForKey(key: string): string[] {
  return TRAINING_CATEGORIES.filter((c) => c.templateKeys.includes(key)).map((c) => c.id)
}

/** Primary investigation type for an alert kind. Any argument may be
 *  missing; the most specific one present decides. */
export function typeIdFor(key: string | undefined, label: string | undefined, category: string | undefined): string {
  if (key) {
    const forced = TYPE_BY_KEY[key]
    if (forced) return forced
    const [listed] = registryTypesForKey(key)
    if (listed) return listed
  }
  const byLabel = category ? TYPE_BY_LABEL[`${category}|${label ?? ''}`] : undefined
  return byLabel ?? (category ? CATEGORY_DEFAULT[category] : undefined) ?? 'dns-network'
}

/** Every type this alert kind teaches, the primary first — the scenario
 *  catalog's `categories`. */
export function typeIdsForKey(key: string, label?: string, category?: string): string[] {
  const primary = typeIdFor(key, label, category)
  return [primary, ...registryTypesForKey(key).filter((t) => t !== primary)]
}
