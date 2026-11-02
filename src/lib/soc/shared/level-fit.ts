// ============================================================
// CyberRange SOC — level suitability map (v13)
// Which analyst levels each alert template is SUITABLE for.
// Dependency-free: shared by the platform and the detection engine.
// - L1: fundamentals every analyst must master first
// - L2: correlation, identity attacks, persistence, pivoting
// - L3: hunting-grade telemetry, chains, detection engineering
// ============================================================

export type FitLevel = 'L1' | 'L2' | 'L3'

export const LEVEL_FIT: Record<string, FitLevel[]> = {
  // ---- L1 fundamentals ----
  'ssh-bruteforce': ['L1', 'L2'],
  'phishing-attachment': ['L1', 'L2'],
  'phishing-url-click': ['L1', 'L2'],
  'malware-dropper': ['L1', 'L2'],
  'port-scan': ['L1'],
  'ddos': ['L1'],
  'batch-logins': ['L1', 'L2'],
  'marketing-blast': ['L1', 'L2'],
  'authorized-scan': ['L1'],
  'impossible-travel': ['L1', 'L2'],
  'mass-download': ['L1', 'L2'],
  'insider-usb': ['L1', 'L2'],
  'xss': ['L1'],
  'api-abuse': ['L1'],
  'backup-exfil-lookalike': ['L1', 'L2'],
  'email-spoofing': ['L1', 'L2'],
  'bec': ['L1', 'L2'],
  'new-hire-anomaly': ['L1'],
  'vpn-geo-change': ['L1', 'L2'],
  'saas-oauth-approved': ['L1'],
  'devtools-api-testing': ['L1'],
  'software-update-powershell': ['L1', 'L2'],
  // ---- L2 intermediate ----
  'password-spray': ['L1', 'L2'],
  'mfa-fatigue': ['L2'],
  'suspicious-powershell': ['L2'],
  'admin-psexec-legit': ['L2'],
  'persistence-sched-task': ['L2'],
  'registry-autorun': ['L2'],
  'lateral-psexec': ['L2', 'L3'],
  'lateral-wmi': ['L2', 'L3'],
  'dns-tunneling': ['L2', 'L3'],
  'data-exfil': ['L2'],
  'oauth-abuse': ['L2'],
  'cloud-suspicious-login': ['L2'],
  'public-storage': ['L2'],
  'cloud-key': ['L2', 'L3'],
  'sqli': ['L2'],
  'supply-chain': ['L2', 'L3'],
  'insider-privilege': ['L2'],
  'rogue-account': ['L2'],
  'kerberoasting': ['L2', 'L3'],
  'c2-beacon': ['L2', 'L3'],
  'pentest': ['L2'],
  'ransomware': ['L2', 'L3'],
  // ---- L3 advanced ----
  'priv-esc': ['L2', 'L3'],
  'container-escape': ['L3'],
}

export function levelsForKey(key: string | undefined | null): FitLevel[] {
  if (!key) return ['L1', 'L2', 'L3']
  return LEVEL_FIT[key] ?? ['L1', 'L2', 'L3']
}
