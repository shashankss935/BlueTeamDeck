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
  // ---- v59 company-realistic noise expansion ----
  'vpn-mfa-flaky': ['L1', 'L2'],
  'usb-charge-mount': ['L1'],
  'onboarding-lockout': ['L1'],
  'patch-wave-fleet': ['L1', 'L2'],
  'cdn-intel-stale': ['L2'],
  'crm-quarter-export': ['L2'],
  'mail-autoresponder-links': ['L1'],
  'legacy-scanner-bug': ['L2'],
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
  // ---- v14 playbook-coverage expansion ----
  'ti-domain-hit': ['L1', 'L2'],
  'cryptojacking': ['L1', 'L2'],
  'av-disabled': ['L1', 'L2'],
  'fw-exfil-volume': ['L2'],
  'dga-callback': ['L2', 'L3'],
  'nonstd-port': ['L2', 'L3'],
  'vpn-takeover': ['L2'],
  'log-gap': ['L2'],
  'log-cleared': ['L2', 'L3'],
  'ti-ip-match': ['L1', 'L2'],
  'phish-campaign': ['L2'],
  'smb-worm': ['L2', 'L3'],
  'service-install': ['L2'],
  'rdp-unusual-source': ['L2', 'L3'],
  'malware-outbreak': ['L2', 'L3'],
  // ---- v16 playbook-completion expansion ----
  'fw-block-flood': ['L1'],
  'file-download-execute': ['L1', 'L2'],
  'scheduled-egress-lookalike': ['L1', 'L2'],
  'offhours-admin-session': ['L1', 'L2'],
  'av-quarantine': ['L1'],
  // ---- v24 tactic-gap expansion (ResDev / Recon / Discovery / Collection / PrivEsc / Impact) ----
  'rd-lookalike-domain': ['L2', 'L3'],
  'rd-vps-staging': ['L2', 'L3'],
  'rd-compromised-account': ['L2'],
  'rd-loader-tooling': ['L1', 'L2'],
  'recon-web-scanning': ['L1', 'L2'],
  'recon-ip-sweep': ['L1'],
  'recon-tenant-enum': ['L2', 'L3'],
  'recon-cert-transparency': ['L2', 'L3'],
  'disc-lan-port-sweep': ['L2'],
  'disc-account-enum': ['L2'],
  'disc-ldap-group-enum': ['L2', 'L3'],
  'disc-share-discovery': ['L2'],
  'coll-mailbox-rule': ['L1', 'L2'],
  'coll-staging-archive': ['L2', 'L3'],
  'coll-keylogger-artifacts': ['L2', 'L3'],
  'privesc-uac-bypass': ['L2', 'L3'],
  'privesc-kernel-exploit': ['L3'],
  'privesc-token-theft': ['L3'],
  'privesc-sudoers-tamper': ['L3'],
  'impact-shadow-delete': ['L2', 'L3'],
  'impact-security-tools-killed': ['L1', 'L2'],
  'impact-mass-encryption': ['L1', 'L2'],
  'impact-account-lockout-wave': ['L2'],
  'impact-db-manipulation': ['L2', 'L3'],
}

export function levelsForKey(key: string | undefined | null): FitLevel[] {
  if (!key) return ['L1', 'L2', 'L3']
  return LEVEL_FIT[key] ?? ['L1', 'L2', 'L3']
}
