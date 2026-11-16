// ============================================================
// v60.1 P1B.2 — BATCH 2 metadata + variants (Endpoint + Network/Web)
// ============================================================
import { type KeyMeta, mergeKeyMeta } from './evidence'
import { registerVariants, registerLookAlike, setFrequency } from './variants'

export const BATCH2_META: Record<string, KeyMeta> = {
  // endpoint attacks
  'edr-encoded-powershell': { category: 'Endpoint Security', rule: 'EDR-PS-ENCODED-CMD', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-rundll32-abuse': { category: 'Endpoint Security', rule: 'EDR-RUNDLL32-USERPATH', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-mshta-exec': { category: 'Endpoint Security', rule: 'EDR-MSHTA-REMOTE', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-certutil-download': { category: 'Endpoint Security', rule: 'EDR-CERTUTIL-URLCACHE', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-regsvr-proxy': { category: 'Endpoint Security', rule: 'EDR-REGSVR-REMOTE-SCT', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-wmi-persistence': { category: 'Persistence', rule: 'EDR-WMI-SUBSCRIPTION', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (WMI repo)' },
  'edr-runkey-persistence': { category: 'Persistence', rule: 'EDR-RUNKEY-DOC-WRITER', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Sysmon 13)' },
  'edr-lsass-dump': { category: 'Endpoint Security', rule: 'EDR-LSASS-VMREAD', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR + Sysmon 10)' },
  'edr-dll-sideloading': { category: 'Endpoint Security', rule: 'EDR-DLL-SEARCHORDER', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Sysmon 7)' },
  'edr-process-injection': { category: 'Endpoint Security', rule: 'EDR-PROC-INJECTION-API', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-uac-bypass-fodhelper': { category: 'Endpoint Security', rule: 'EDR-UAC-REGHIJACK', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Sysmon 12/11)' },
  'edr-shadow-copy-delete': { category: 'Endpoint Security', rule: 'EDR-VSS-DELETE-IMPACT', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-edr-tamper': { category: 'Endpoint Security', rule: 'EDR-AGENT-TAMPER', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'SIEM agent-health join' },
  'edr-unsigned-driver': { category: 'Endpoint Security', rule: 'EDR-DRV-BYOVD', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  'edr-office-script-child': { category: 'Endpoint Security', rule: 'EDR-OFFICE-SCRIPT-CHILD', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (Sysmon 1)' },
  'edr-rmm-abuse': { category: 'Endpoint Security', rule: 'EDR-RMM-UNAPPROVED', zone: 'Internal corporate', role: 'User workstation', confidence: 'Medium', device: 'Windows 11 workstation (EDR)' },
  'edr-infostealer': { category: 'Endpoint Security', rule: 'EDR-BROWSER-STORE-BULK', zone: 'Internal corporate', role: 'User workstation', confidence: 'High', device: 'Windows 11 workstation (EDR)' },
  // network/web attacks
  'net-tor-egress': { category: 'Network Security', rule: 'NDR-TOR-CIRCUIT', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'NDR sensor' },
  'net-rdp-bruteforce': { category: 'Network Security', rule: 'NDR-RDP-BRUTE', zone: 'DMZ', role: 'Jump host', confidence: 'High', device: 'NDR sensor' },
  'net-arp-spoof': { category: 'Network Security', rule: 'NDR-ARP-GW-CONFLICT', zone: 'Internal corporate', role: 'Office VLAN gateway', confidence: 'High', device: 'NDR sensor / switch' },
  'net-exfil-uncommon-protocol': { category: 'Network Security', rule: 'NDR-COVERT-CHANNEL-VOL', zone: 'Internet egress', role: 'User workstation', confidence: 'High', device: 'NDR sensor' },
  'web-shell-upload': { category: 'Web Security', rule: 'WAF-WEBSHELL-UPLOAD', zone: 'DMZ', role: 'Web server', confidence: 'High', device: 'WAF + app logs' },
  'web-cmd-injection': { category: 'Web Security', rule: 'WAF-CMDI-EXEC', zone: 'DMZ', role: 'Web application', confidence: 'High', device: 'WAF (detect mode)' },
  'web-path-traversal': { category: 'Web Security', rule: 'WAF-TRAVERSAL-200', zone: 'DMZ', role: 'File service', confidence: 'High', device: 'WAF + app logs' },
  'web-ssrf': { category: 'Web Security', rule: 'WAF-SSRF-METADATA', zone: 'DMZ', role: 'Report server', confidence: 'High', device: 'WAF + egress flow join' },
  'net-edge-device-exploit': { category: 'Network Security', rule: 'NDR-EDGE-CVE-EXPLOIT', zone: 'DMZ', role: 'VPN appliance', confidence: 'High', device: 'NDR + device syslog' },
  'net-login-portal-stuffing': { category: 'Web Security', rule: 'WAF-STUFFING-SUCCESS', zone: 'DMZ', role: 'Customer portal', confidence: 'High', device: 'WAF + auth join' },
  'net-data-staging': { category: 'Data Security', rule: 'DLP-CROSS-SERVER-STAGING', zone: 'Internal corporate', role: 'Print server (role-incoherent)', confidence: 'High', device: 'DLP + SMB audit' },
  // endpoint noise
  'noise-rmm-admin-script': { category: 'Endpoint Security', rule: 'EDR-RMM-UNAPPROVED', zone: 'Internal corporate', role: 'User workstation', confidence: 'Low', device: 'Windows 11 workstation (EDR)' },
  'noise-build-lineage': { category: 'Endpoint Security', rule: 'EDR-PS-ENCODED-CMD', zone: 'Engineering', role: 'Developer workstation', confidence: 'Low', device: 'Windows 11 workstation (EDR)' },
  'noise-av-scan-spike': { category: 'Endpoint Security', rule: 'EDR-MASS-FILE-ACCESS', zone: 'Fleet', role: 'Workstation fleet', confidence: 'Low', device: 'EDR fleet telemetry' },
  'noise-backup-agent': { category: 'Data Security', rule: 'DLP-MASS-READ-SHARE', zone: 'Internal corporate', role: 'File server', confidence: 'Low', device: 'DLP + file audit' },
  'noise-remote-support': { category: 'Endpoint Security', rule: 'EDR-RMM-UNAPPROVED', zone: 'Internal corporate', role: 'User workstation', confidence: 'Low', device: 'Approved support console' },
  'noise-it-imaging': { category: 'Endpoint Security', rule: 'EDR-MASS-CHANGE-STAGING', zone: 'Staging', role: 'Staging workstation', confidence: 'Low', device: 'EDR + SCCM' },
  'noise-vuln-scanner-agent': { category: 'Network Security', rule: 'NDR-INTERNAL-SCAN', zone: 'Internal corporate', role: 'Scanner appliance', confidence: 'Low', device: 'NDR sensor' },
  'noise-build-server-scripts': { category: 'Endpoint Security', rule: 'SIEM-MASS-EXEC', zone: 'Build estate', role: 'CI build server', confidence: 'Low', device: 'SIEM process telemetry' },
  'noise-password-manager': { category: 'Endpoint Security', rule: 'EDR-BROWSER-STORE-BULK', zone: 'Internal corporate', role: 'User workstation', confidence: 'Low', device: 'EDR + browser policy' },
  'noise-game-launcher': { category: 'Endpoint Security', rule: 'EDR-DRV-BYOVD', zone: 'Engineering', role: 'Developer workstation', confidence: 'Low', device: 'EDR driver telemetry' },
  // network/web noise
  'noise-cdn-healthcheck': { category: 'Network Security', rule: 'NDR-PROBE-CADENCE', zone: 'DMZ', role: 'Web server', confidence: 'Low', device: 'NDR sensor' },
  'noise-monitor-polling': { category: 'Network Security', rule: 'NDR-INTERNAL-SCAN', zone: 'Internal corporate', role: 'Monitoring host', confidence: 'Low', device: 'NDR sensor' },
  'noise-backup-replication': { category: 'Network Security', rule: 'NDR-BULK-EGRESS', zone: 'Backup VLAN', role: 'Backup server', confidence: 'Low', device: 'NDR sensor' },
  'noise-software-updates': { category: 'Network Security', rule: 'NDR-MASS-INGRESS', zone: 'Internet egress', role: 'Workstation fleet', confidence: 'Low', device: 'NDR sensor' },
  'noise-vpn-reconnect-storm': { category: 'Identity Security', rule: 'IAM-VPN-SESSION-BURST', zone: 'Identity plane', role: 'VPN gateway', confidence: 'Low', device: 'VPN gateway logs' },
  'noise-crawler-bot': { category: 'Web Security', rule: 'WAF-SCAN-PATTERN', zone: 'DMZ', role: 'Public web server', confidence: 'Low', device: 'WAF' },
  'noise-internal-loadtest': { category: 'Web Security', rule: 'WAF-RPS-SPIKE', zone: 'Staging', role: 'Staging app', confidence: 'Low', device: 'WAF' },
  'noise-dns-misconfig': { category: 'Network Security', rule: 'DNS-VOLUME-NXDOMAIN', zone: 'Internal DNS', role: 'Corporate resolver', confidence: 'Low', device: 'DNS analytics' },
}

mergeKeyMeta(BATCH2_META)

// ---------------- variants ----------------
registerVariants('edr-infostealer', [
  { key: 'lumma-lineage', technique: 'Lumma-lineage grabber reading browser + wallet stores', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'single-POST archive after bulk browser-store reads' },
  { key: 'rhadamanthys', technique: 'Rhadamanthys with system-info + screenshot modules', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'DPAPI-decrypted Local State followed by screenshot module' },
  { key: 'redline-style', technique: 'RedLine-style FTP-client and IM grabber additions', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'FileZilla/recents + IM credential paths in access list' },
])
registerVariants('net-login-portal-stuffing', [
  { key: 'residential-proxy', technique: 'Rotating residential proxies under per-IP thresholds', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'hundreds of residential IPs at <5/min each with form-post pattern' },
  { key: 'dump-corpus', technique: 'Third-party breach corpus tested verbatim', subtlety: 'obvious', groundTruth: 'True Positive', tell: 'credential-dump corpus match on successful logins' },
  { key: 'device-spoof', technique: 'Device fingerprints replayed from stolen sessions', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'identical device fingerprints across distinct accounts' },
])
registerVariants('noise-vpn-reconnect-storm', [
  // v63.2: each benign cause carries its OWN evidence patch (rawLog
  //前置 + description) so the tell is grounded in what the analyst sees.
  { key: 'carrier-recovery', technique: 'Carrier outage recovery auto-reconnect wave', subtlety: 'moderate', groundTruth: 'False Positive', tell: 'carrier-path errors then identical roster reconnects',
    patch: { title: 'VPN reconnect storm after a carrier outage', description: 'A carrier outage recovered and every disconnected client auto-reconnected at once. The pre-burst failures show carrier path lost, not auth errors; the reconnecting set is identical to the pre-outage roster.', rawLog: '{"ts":"…","event":"vpn_reconnect_burst","sessions":842,"window_min":6,"user_set":"identical to pre-outage roster","devices":"known (previously connected)","endpoints":"same as prior sessions","pre_outage_errors":"carrier path lost","carrier_status":"degraded then recovered"}' } },
  { key: 'gateway-restart', technique: 'Gateway maintenance restart re-auth burst', subtlety: 'moderate', groundTruth: 'False Positive', tell: 'gateway config-change event precedes the burst',
    patch: { title: 'VPN reconnect burst after gateway maintenance', description: 'The VPN gateway was restarted for a config change in the maintenance window, forcing every session to re-authenticate at once. The config-change event precedes the burst; the reconnecting set is the pre-restart roster.', rawLog: '{"ts":"…","event":"vpn_reconnect_burst","sessions":1150,"window_min":4,"user_set":"identical to pre-restart roster","devices":"known (previously connected)","endpoints":"same as prior sessions","preceded_by":"gateway config-change (maintenance window)","auth_errors":"none"}' } },
  { key: 'dhcp-renew', technique: 'DHCP renew window forcing session refresh', subtlety: 'obvious', groundTruth: 'False Positive', tell: 'lease-renewal timestamps align with the burst',
    patch: { title: 'VPN reconnect burst aligned with DHCP lease renewals', description: 'A DHCP lease-renewal window forced session refreshes across the estate — lease-renewal timestamps align with the burst to the minute, and the reconnecting devices are the same ones whose leases renewed.', rawLog: '{"ts":"…","event":"vpn_reconnect_burst","sessions":729,"window_min":9,"user_set":"identical to pre-burst roster","devices":"known (previously connected)","endpoints":"same as prior sessions","lease_renewals":"aligned with burst window (per-device timestamps)","auth_errors":"none"}' } },
])
registerVariants('web-ssrf', [
  // v63.2: each variant narrates ITS OWN story via patch (description +
  // rawLog target). The base template stays symptom-neutral so a
  // port-scan alert can never tell the metadata-creds story.
  { key: 'metadata-creds', technique: 'Cloud metadata endpoint queried for role credentials', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'fetch of 169.254.169.254 iam credentials path',
    patch: { description: 'The PDF-export feature on reports.corp.example fetched the cloud metadata endpoint — the server-side renderer was pointed at 169.254.169.254. The response (temporary IAM credentials) was embedded into the exported PDF that the requester then downloaded.', dstIP: '169.254.169.254', rawLog: '{"ts":"…","feature":"PDF export","fetch_target":"http://169.254.169.254/latest/meta-data/iam/security-credentials/","initiated_by":"report template customer-logo-9f2c","response_role":"iam-role-reports-prod (creds embedded in PDF)","requester":"user (external partner login?)","allowlist":"missing"}' } },
  { key: 'internal-port-scan', technique: 'Renderer used to probe internal services', subtlety: 'moderate', groundTruth: 'True Positive', tell: 'sequential internal IP fetch attempts via export feature',
    patch: { description: 'The PDF-export feature on reports.corp.example was used to walk internal address space — the renderer fetched a sequence of internal IPs through the export feature, one per generated report. Egress logs show the sequential pattern; nothing in the app documents any of these targets.', dstIP: '10.0.5.23' } },
  { key: 'admin-interface', technique: 'SSRF into an unauthenticated admin console', subtlety: 'subtle', groundTruth: 'True Positive', tell: 'internal admin path fetched and rendered into PDF',
    patch: { description: 'The PDF-export feature on reports.corp.example fetched an internal admin console path and rendered its response into the exported PDF — the requester downloaded a document containing the console output. The console trusts the internal network position of the renderer.', dstIP: '10.0.8.12' } },
])

// ---------------- look-alike pairs ----------------
registerLookAlike(
  { template: 'edr-rmm-abuse', variant: 'default' },
  { template: 'noise-rmm-admin-script', variant: 'default' },
  'remote-management tool session on a workstation',
  'identical capability; approved tool + internal signature + ticket vs silent install from user-temp',
)
registerLookAlike(
  { template: 'edr-infostealer', variant: 'lumma-lineage' },
  { template: 'noise-password-manager', variant: 'default' },
  'bulk browser credential-store access',
  'same store reads; enterprise-signed vault sync vs unsigned temp binary + archive POST',
)
registerLookAlike(
  { template: 'net-exfil-uncommon-protocol', variant: 'default' },
  { template: 'noise-backup-replication', variant: 'default' },
  'bulk outbound transfer to an external destination',
  'volume twins; documented DR range + job history vs covert DNS/ICMP channel with no session layer',
)
registerLookAlike(
  { template: 'edr-shadow-copy-delete', variant: 'default' },
  { template: 'noise-av-scan-spike', variant: 'default' },
  'mass file activity on the endpoint fleet',
  'reads vs writes: the scan only reads; the ransomware prep deletes shadows then mass-writes',
)

// ---------------- frequency classes ----------------
setFrequency('edr-lsass-dump', 'rare')
setFrequency('edr-process-injection', 'uncommon')
setFrequency('edr-shadow-copy-delete', 'rare')
setFrequency('net-edge-device-exploit', 'rare')
setFrequency('web-shell-upload', 'rare')
setFrequency('web-cmd-injection', 'uncommon')
setFrequency('net-arp-spoof', 'uncommon')
setFrequency('edr-unsigned-driver', 'rare')
setFrequency('noise-cdn-healthcheck', 'common')
setFrequency('noise-monitor-polling', 'common')
setFrequency('noise-software-updates', 'common')
setFrequency('noise-backup-agent', 'common')
