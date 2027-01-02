// ============================================================
// Academy Live Examples — SOC-201 (26 lessons · L2 Responder)
// Simulated artifacts aligned to SAL2, HTB CDSA, CySA+ V4 & SC-200.
// Lazy-loaded only when a learner opens a SOC-201 lesson.
// ============================================================
import type { LiveExampleMap } from './types'

export const LIVE_EXAMPLES: LiveExampleMap = {
  'l2-12': {
    title: 'Reconstructing a multi-source timeline (order of volatility)',
    format: 'table',
    source: 'CRIMSON TOLL Master Timeline (SIMULATED)',
    tier: 'L2',
    attck: ['T1078', 'T1021.001', 'T1053.005'],
    artifact: `TIME_UTC              SOURCE      ENTITY        EVENT
2027-01-12T02:14:00Z  VPN         j.alvarez     Valid cred logon from 198.51.100.77
2027-01-12T02:19:03Z  Security    FRT-APP-02    4624 Type 10 RDP from VPN pool
2027-01-12T02:31:08Z  Sysmon 13   FRT-APP-02    Run key TollHelper -> th.exe
2027-01-12T04:47:11Z  Sysmon 11   FRT-APP-02    freight-rates.7z (212 MB) in %TEMP%`,
    spots: [
      { field: '02:14Z VPN boundary', value: '198.51.100.77', tone: 'signal', why: 'Intrusion boundary separates normal history from attacker presence.' },
      { field: 'Type 10 RDP', value: 'Type 10 RDP', tone: 'pivot', why: 'Converts VPN access into interactive server control — pivot to 4688/Sysmon 1.' },
      { field: 'Run key TollHelper', value: 'TollHelper', tone: 'signal', why: 'Persistence placed 12 minutes into the RDP session.' },
      { field: '212 MB archive', value: '212 MB', tone: 'context', why: 'Staging proof — check NetFlow/firewall separately before claiming exfiltration completed.' },
    ],
    steps: [
      'Collect volatile data first (RAM/sockets/sessions) before disk images.',
      'Align every log source to UTC and document clock skew.',
      'Order by event time — never by alert-firing time.',
      'Separate observed facts, working hypotheses, and uncaptured gaps.',
    ],
    baseline: 'Standard j.alvarez VPN sessions originate from registered domestic ASN during 08:00–19:00 local time.',
    pivotQuery: { dialect: 'CLI', label: 'Preserve hashes for chain of custody', query: 'sha256sum case-4412-timeline.csv case-4412-mem.raw > evidence.sha256 && date -u' },
    trap: { myth: 'Alert creation timestamps define the attack order.', reality: 'Delayed ingestion shuffles alerts out of order — always sort on EventTime in UTC.' },
    takeaway: 'One UTC clock, volatility-first collection, and strict fact-vs-hypothesis separation anchor every L2 report.',
    tryView: { view: 'incidents', label: 'Build timelines in Incidents' },
  },
  'l2-04': {
    title: 'Mapping telemetry to ATT&CK v20 without over-claiming',
    format: 'json',
    source: 'ATT&CK v20 Mapping Card (SIMULATED)',
    tier: 'L2',
    attck: ['TA0005', 'T1070', 'T1070.001'],
    artifact: `{
  "observed": "Sysmon EID 6 loaded signed vulnerable driver iqvw64e.sys + EDR heartbeat stopped",
  "tactic": "TA0005 (Defense Evasion — defense-impairment behaviour)",
  "technique": "T1070 (Indicator Removal; verify the current tool-tampering technique id in the ATT&CK release you cite)",
  "not_proven": "No credential dump observed (LSASS access EID 10 absent — blind window!)"
}`,
    spots: [
      { field: 'TA0005', value: 'TA0005', tone: 'context', why: 'Defense-impairment behaviour maps under Defense Evasion (TA0005) in the register baseline (ATT&CK v20).' },
      { field: 'T1070', value: 'T1070', tone: 'signal', why: 'Indicator-removal mapping for impairing security tooling; verify ids against the current ATT&CK release before citing.' },
      { field: 'iqvw64e.sys', value: 'iqvw64e.sys', tone: 'signal', why: 'Known LOLDriver abused for kernel-level BYOVD tampering.' },
      { field: 'blind window', value: 'blind window!', tone: 'pivot', why: 'Once EDR died, zero EID 10 rows is a visibility gap — pivot to DC 4624/4769 & NetFlow.' },
    ],
    steps: [
      'Anchor every ATT&CK ID to a concrete observed artifact.',
      'Use the register taxonomy (ATT&CK v20): TA0005 Defense Evasion, T1070 Indicator Removal.',
      'Never map speculative techniques unsupported by logs.',
      'Turn gaps into follow-up hunts and detection backlog items.',
    ],
    baseline: 'Kernel drivers load only via approved vendor/OS updates with signed hashes absent from LOLDrivers.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt BYOVD driver loads across fleet', query: 'DeviceEvents | where ActionType == "DriverLoaded" and FileName in~ ("iqvw64e.sys","RTCore64.sys","dbutil_2_3.sys")' },
    trap: { myth: 'Copy-pasting 15 ATT&CK IDs makes a ticket look thorough.', reality: 'Over-claiming weakens credibility in executive/CDSA report reviews — map only proven procedures.' },
    takeaway: 'Every technique ID cites proof; map defense impairment under TA0005/T1070 and verify ids per release.',
    tryView: { view: 'frameworks', label: 'Open ATT&CK Navigator' },
  },
  'l2-01': {
    title: 'Joining Sysmon EID 1 ↔ 3 ↔ 10 via ProcessGuid',
    format: 'json',
    source: 'Sysmon Operational · Host WKSTN-FIN-22 (SIMULATED)',
    tier: 'L2',
    attck: ['T1003.001', 'T1218.011'],
    artifact: `{"EventID":1,  "ProcessGuid":"{A1F2-9910}", "ProcessId":4120, "ParentImage":"WINWORD.EXE", "Image":"rundll32.exe", "CommandLine":"rundll32.exe C:\\\\Users\\\\Public\\\\k.dll,Start"}
{"EventID":10, "SourceProcessGUID":"{A1F2-9910}", "TargetImage":"C:\\\\Windows\\\\System32\\\\lsass.exe", "GrantedAccess":"0x1010", "CallTrace":"UNKNOWN"}
{"EventID":3,  "ProcessGuid":"{A1F2-9910}", "DestinationIp":"203.0.113.72", "DestinationPort":443}`,
    spots: [
      { field: 'ProcessGuid {A1F2-9910}', value: '{A1F2-9910}', tone: 'pivot', why: 'Always join Sysmon events on ProcessGuid — Windows recycles numeric PID 4120 quickly.' },
      { field: 'lsass.exe 0x1010', value: '0x1010', tone: 'signal', why: 'Read-access mask targeting LSASS from rundll32 with UNKNOWN CallTrace signals credential dumping.' },
      { field: 'WINWORD.EXE -> rundll32', value: 'C:\\\\Users\\\\Public\\\\k.dll', tone: 'signal', why: 'Office spawning rundll32 executing a DLL from Users\\Public.' },
      { field: '203.0.113.72:443', value: '203.0.113.72', tone: 'context', why: 'Same ProcessGuid immediately reached out over 443 — likely C2 channel.' },
    ],
    steps: [
      'Trace Parent → Child in EID 1 and save the unique ProcessGuid.',
      'Join EID 10 (LSASS access) and check SourceImage, GrantedAccess (0x1010/0x1410), and CallTrace.',
      'Join EID 3 (network) to catch immediate C2 or exfil callbacks.',
      'Verify across memory/AV logs — note 0x1010 from legitimate AV differs by signer and CallTrace.',
    ],
    baseline: 'Authorized EDR/monitoring agents access lsass.exe with signed DLL CallTraces — never rundll32 from Users\\Public.',
    pivotQuery: { dialect: 'SPL', label: 'Join Sysmon 1 + 10 + 3 on ProcessGuid', query: 'index=sysmon EventCode IN (1,3,10) ProcessGuid="{A1F2-9910}" | table _time, EventCode, Image, TargetImage, GrantedAccess, DestinationIp' },
    trap: { myth: 'Joining Sysmon events by ProcessId (PID) is accurate.', reality: 'PIDs collide across reboots and busy shifts, stitching totally unrelated processes together.' },
    takeaway: 'ProcessGuid binds the process tree, LSASS access, and C2 socket into one airtight story.',
    tryView: { view: 'incidents', label: 'Trace chains in Link Analysis' },
  },
  'l2-15': {
    title: 'Proving execution & egress with Prefetch, Amcache & SRUM',
    format: 'table',
    source: 'KAPE / Velociraptor Disk Artifacts (SIMULATED)',
    tier: 'L2',
    attck: ['T1041'],
    artifact: `ARTIFACT   ENTRY                             KEY_FACT                                LIMIT
Prefetch   RCLONE.EXE-88A1F.pf               RunCount=3 LastRun=2027-01-12T04:51Z    Proves execution, not args
Amcache    rclone.exe (SHA1: 4c91..a2)       FirstSeen=04:49Z Size=54MB                Proves presence, not exec
SRUM       \\Users\\Public\\rclone.exe      BytesSent=18,420,119,000 (18.4 GB!)        1-hour rollup buckets`,
    spots: [
      { field: 'SRUM 18.4 GB Sent', value: '18,420,119,000', tone: 'signal', why: 'Even after Event Logs are cleared, SRUM remembers 18.4 GB uploaded per binary.' },
      { field: 'Prefetch RunCount=3', value: 'RunCount=3', tone: 'signal', why: 'Confirms rclone actually ran three times — strongest execution proof when 4688 is gone.' },
      { field: 'Amcache SHA1', value: '4c91..a2', tone: 'pivot', why: 'Search this hash across the fleet to measure blast radius.' },
      { field: '1-hour rollup', value: '1-hour rollup', tone: 'context', why: 'SRUM flushes roughly hourly — exact second comes from Prefetch/firewall.' },
    ],
    steps: [
      'Use Amcache to confirm binary hash and disk existence.',
      'Use Prefetch to prove execution count and last-run timestamp.',
      'Use SRUM to quantify network bytes sent when proxy logs are missing.',
      'State each artifact’s honest limit in your CDSA/BTL2 report.',
    ],
    baseline: 'Workstations rarely contain rclone.exe in Users\\Public sending 18 GB outbound.',
    pivotQuery: { dialect: 'CLI', label: 'Collect SRUM/Prefetch via Velociraptor / PECmd', query: 'PECmd.exe -d C:\\Evidence\\Prefetch --csv C:\\Out --csvf pf.csv' },
    trap: { myth: 'Amcache presence alone proves malware ran.', reality: 'Amcache records files indexed/seen — pair with Prefetch/BAM/Shimcache+EVTX to prove execution.' },
    takeaway: 'Amcache = hash/presence · Prefetch = execution · SRUM = bytes sent (even without proxy logs).',
    tryView: { view: 'coldcase', label: 'Investigate in Cold Cases' },
  },
  'l2-16': {
    title: 'Proving log erasure via RecordID gap math & Event 1102',
    format: 'log',
    source: 'Windows EVTX Header Audit · Chainsaw (SIMULATED)',
    tier: 'L2',
    attck: ['TA0005', 'T1070.001'],
    artifact: `EventRecordID=88410  2027-01-12T03:11:02Z  EventID=4688  cmd.exe
EventRecordID=88411  2027-01-12T03:14:55Z  EventID=1102  "The audit log was cleared." SubjectUser=admin_temp
EventRecordID=88412  2027-01-12T03:15:00Z  EventID=4624  (gap between 88410 and 88411 = 0, prior file lost!)
SIEM forwarder: last archived EventRecordID=88409; $SI vs $FN Created mismatch = 2021 vs 2027!`,
    spots: [
      { field: 'EventID=1102', value: '1102', tone: 'signal', why: 'Security audit log cleared explicitly by admin_temp (System channel twin is Event 104).' },
      { field: '$SI vs $FN mismatch', value: '2021 vs 2027', tone: 'signal', why: 'Backdated $STANDARD_INFORMATION vs real $FILE_NAME MFT timestamps indicates timestomping.' },
      { field: 'admin_temp', value: 'admin_temp', tone: 'pivot', why: 'Check DC auth logs and SIEM copies collected BEFORE the wipe.' },
      { field: 'SIEM forwarder archived', value: '88409', tone: 'normal', why: 'Off-host WEF/AMA forwarding preserves pre-wipe history.' },
    ],
    steps: [
      'Spot Event 1102 (Security) or 104 (System) and check exact operator account.',
      'Check EventRecordID jumps and SIEM copies to quantify missing window.',
      'Inspect $SI vs $FN MFT timestamps for timestomping.',
      'Pivot to surviving adjacent sources: DC logs, NetFlow, SRUM, Amcache.',
    ],
    baseline: 'Planned log rotation rolls archives safely without firing Event 1102 under interactive admin accounts.',
    pivotQuery: { dialect: 'CLI', label: 'Hunt tamper events fast with Chainsaw', query: 'chainsaw.exe hunt C:\\Evidence\\evtx -s sigma/ --mapping mappings/sigma-event-logs-all.yml' },
    trap: { myth: 'Cleared logs leave attackers completely invisible.', reality: 'The clear event itself (1102/104), SIEM forwarder archives, DC logs, and SRUM expose the blind window.' },
    takeaway: 'Document log erasure as a primary finding AND pivot immediately to surviving planes.',
    tryView: { view: 'coldcase', label: 'Practice Gap Analysis' },
  },
  'l2-17': {
    title: 'Memory forensics workflow with Volatility 3',
    format: 'cli',
    source: 'Volatility 3 · mem-srv02.raw (SIMULATED)',
    tier: 'L2',
    attck: ['T1055'],
    artifact: `$ vol3 -f mem-srv02.raw windows.malfind
PID   Process       Start_VPN        Protection           Tag   Disasm_Hint
4880  svchost.exe   0x000001e4f0000  PAGE_EXECUTE_READWRITE VadS  4d 5a 90 00 (MZ!)
$ vol3 -f mem-srv02.raw windows.pstree | grep -C1 4880
. 3212 explorer.exe -> 4880 svchost.exe (EXPECTED PARENT: services.exe!)`,
    spots: [
      { field: 'PAGE_EXECUTE_READWRITE', value: 'PAGE_EXECUTE_READWRITE', tone: 'signal', why: 'Private RWX memory region inside a system binary strongly indicates injected shellcode/reflective DLL.' },
      { field: '4d 5a (MZ!)', value: '4d 5a', tone: 'signal', why: 'Embedded PE header ("MZ") directly in unbacked memory!' },
      { field: 'explorer.exe -> svchost.exe', value: 'explorer.exe -> svchost.exe', tone: 'signal', why: 'Legitimate svchost.exe spawns strictly from services.exe, never explorer.exe.' },
      { field: 'windows.malfind', value: 'windows.malfind', tone: 'context', why: 'Volatility 3 plugin scanning VAD memory flags for unbacked executable regions.' },
      { field: 'PID 4880', value: '4880', tone: 'pivot', why: 'Dump PID 4880 VAD region and extract strings/C2 config via YARA.' },
    ],
    steps: [
      'Capture a full raw memory image BEFORE rebooting or killing PID 4880.',
      'Check pstree for abnormal parent chains (svchost not under services.exe).',
      'Run malfind to locate RWX private memory regions and embedded MZ headers.',
      'Correlate extracted IP/pipe strings back to Zeek/firewall telemetry.',
    ],
    baseline: 'JIT runtimes (browsers, .NET, Java) legitimately allocate RWX pages — verify parent tree and PE headers before alarming.',
    pivotQuery: { dialect: 'CLI', label: 'Dump injected region & scan with YARA', query: 'vol3 -f mem-srv02.raw -o ./dump windows.malfind --pid 4880 --dump && yara -r beacon_rules.yar ./dump' },
    trap: { myth: 'Every malfind RWX hit is Cobalt Strike.', reality: 'Chrome, Edge, PowerShell, and .NET allocate RWX memory for JIT compilation — confirm abnormal parent + MZ/shellcode.' },
    takeaway: 'pstree parent anomaly + malfind RWX + MZ header = dump, YARA-scan, and pivot to network.',
    tryView: { view: 'coldcase', label: 'Open Forensic Cases' },
  },
  'l2-13': {
    title: 'Separating benign automation from persistence',
    format: 'log',
    source: 'Scheduled Task + Registry Audit (SIMULATED)',
    tier: 'L2',
    attck: ['T1053.005', 'T1547.001'],
    artifact: `Event 4698 Task="\\Microsoft\\Windows\\UpdateHealth\\SyncTask" Action="powershell -nop -w hidden -e JAB..." Author="NT AUTHORITY\\SYSTEM"
Event 4698 Task="\\CorpIT\\PrinterMap"                       Action="gpupdate /target:user" Author="CORP\\svc_gpo"
Sysmon 13  Key="HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\\EdgeAuto" Details="msedge.exe --no-startup-window"`,
    spots: [
      { field: 'UpdateHealth\\SyncTask', value: 'UpdateHealth\\SyncTask', tone: 'signal', why: 'Camouflaged under a Microsoft-sounding folder yet launching hidden Base64 PowerShell.' },
      { field: 'PrinterMap', value: 'gpupdate', tone: 'normal', why: 'Expected GPO task executing a native signed OS binary under IT service account.' },
      { field: 'EdgeAuto Run key', value: 'EdgeAuto', tone: 'normal', why: 'Standard signed browser preload Run key.' },
      { field: '-e JAB...', value: 'JAB...', tone: 'pivot', why: 'Decode the Base64 payload statically and inspect the task XML trigger interval.' },
    ],
    steps: [
      'Inspect task Action + Arguments + Author + XML trigger — ignore flattering folder names.',
      'Decode Base64/obfuscated arguments offline in CyberChef.',
      'Check if the binary path resolves to AppData/ProgramData/Temp.',
      'Correlate creation timestamp to preceding RDP/phish/web-shell activity.',
    ],
    baseline: 'Standard OS tasks run signed System32 binaries without hidden encoded script payloads.',
    pivotQuery: { dialect: 'CLI', label: 'List non-Microsoft scheduled tasks executing scripts', query: 'Get-ScheduledTask | Where-Object {$_.Actions.Execute -match "powershell|cmd|wscript|mshta"} | Select-Object TaskPath, TaskName, @{N="Arg";E={$_.Actions.Arguments}}' },
    trap: { myth: 'Tasks inside \\Microsoft\\Windows\\ must be genuine Windows tasks.', reality: 'Local admins/attackers create arbitrary subfolders named \\Microsoft\\ to blend in.' },
    takeaway: 'Never trust folder names — inspect the exact executable, decoded flags, and creation timestamp.',
    tryView: { view: 'triage', label: 'Triage Persistence Alerts' },
  },
  'l2-02': {
    title: 'Spotting Linux webshells and hidden processes',
    format: 'cli',
    source: 'Linux Live Triage · web-dmz-03 (SIMULATED)',
    tier: 'L2',
    attck: ['T1505.003'],
    artifact: `$ ps -ef --forest | grep -A3 www-data
www-data  2210   1  nginx: worker process
www-data  4911 2210  \\_ /bin/sh -c python3 -c 'import pty,socket...'
$ find /var/www/html -mtime -2 -name "*.php"
/var/www/html/uploads/cache_img.php  (perm=0644 owner=www-data)`,
    spots: [
      { field: 'nginx -> /bin/sh -> python3', value: 'python3 -c', tone: 'signal', why: 'Web worker spawning an interactive shell/PTY is near-certain active RCE or webshell.' },
      { field: 'uploads/cache_img.php', value: 'cache_img.php', tone: 'signal', why: 'PHP file written inside an uploads/ folder within 48h under www-data ownership.' },
      { field: 'nginx worker', value: 'nginx: worker process', tone: 'normal', why: 'Expected web daemon parent process.' },
      { field: 'mtime -2', value: 'mtime -2', tone: 'pivot', why: 'Match exact file birth time against nginx access.log POST requests to catch the uploader IP.' },
    ],
    steps: [
      'Check web server child processes first (www-data/apache should never spawn sh/bash/python).',
      'Sweep web roots for recently modified executable scripts inside upload folders.',
      'Correlate creation timestamp to HTTP POST entries in access.log.',
      'Preserve file + access.log + active sockets before patching the upload bug.',
    ],
    baseline: 'Static upload directories serve images/PDFs only — zero server-side .php/.jsp/.aspx execution.',
    pivotQuery: { dialect: 'CLI', label: 'Find outbound sockets from www-data', query: 'ss -tupn | grep -E "python|sh|bash|nc|curl" && grep "cache_img.php" /var/log/nginx/access.log | tail -n 20' },
    trap: { myth: 'Deleting cache_img.php fixes the web compromise.', reality: 'Attackers keep the original upload flaw open and drop SSH keys/cron persistence — find root entry & eradicate all hooks.' },
    takeaway: 'Web worker → shell + writable .php in uploads/ = correlate access.log, isolate, and patch root flaw.',
    tryView: { view: 'incidents', label: 'Scope Linux Incidents' },
  },
  'l2-07': {
    title: 'Active Directory & Entra token attacks side by side',
    format: 'json',
    source: 'Identity Plane Correlation (SIMULATED)',
    tier: 'L2',
    attck: ['T1550.001', 'T1558.003'],
    artifact: `{
  "onprem_ad": "DC-01 EID 4624 Type 9 (NewCredentials) + 4769 RC4 storm -> srv-files-01",
  "entra_cloud": "SigninLogs reqId=7f21 errorCode=0 risk=high app=GraphExplorer ip=198.51.100.88 (no password prompt)",
  "post_access": "AuditLogs: Add app role assignment (Mail.ReadWrite) to svc-ext-sync"
}`,
    spots: [
      { field: 'Type 9 + 4769 RC4', value: 'Type 9', tone: 'signal', why: 'NewCredentials logon hints at Pass-the-Hash/token injection from an operator shell.' },
      { field: 'no password prompt', value: 'no password prompt', tone: 'signal', why: 'Replayed session token authenticated straight to GraphExplorer.' },
      { field: 'risk=high', value: 'risk=high', tone: 'context', why: 'Entra ID Protection risk flag corroborates anomalous session behavior.' },
      { field: 'Mail.ReadWrite grant', value: 'Mail.ReadWrite', tone: 'signal', why: 'Cloud app-level persistence survives password reset!' },
      { field: '198.51.100.88', value: '198.51.100.88', tone: 'pivot', why: 'Search all non-interactive and service-principal sign-ins for this IP.' },
    ],
    steps: [
      'Correlate on-prem AD (4624/4769) with Entra ID (SigninLogs + AuditLogs).',
      'Spot non-human app permissions (Mail.ReadWrite) granting silent API access.',
      'Evict in exact order: revoke user tokens → revoke OAuth app grants → rotate secrets/passwords → audit hybrid bridge.',
      'Monitor for recurrence on ADFS/Entra Connect sync accounts.',
    ],
    baseline: 'High-privilege Graph API roles require documented security review and named business owner.',
    pivotQuery: { dialect: 'KQL', label: 'Find new high-risk Graph API consents', query: 'AuditLogs | where OperationName == "Add app role assignment to service principal" | project TimeGenerated, InitiatedBy, TargetResources' },
    trap: { myth: 'Forcing a user password reset ends OAuth app persistence.', reality: 'Service-principal tokens and granted app permissions remain live until explicitly revoked.' },
    takeaway: 'Identity IR order: revoke tokens → remove OAuth grants → rotate credentials → check hybrid sync.',
    tryView: { view: 'triage', label: 'Work Identity Alerts' },
  },
  'l2-03': {
    title: 'Reading Zeek ssl.log + conn.log for C2 proof',
    format: 'zeek',
    source: 'Zeek Metadata · sensor-core-01 (SIMULATED)',
    tier: 'L2',
    attck: ['T1071.001'],
    artifact: `# conn.log
uid=C8kL2 id.orig_h=10.24.11.42 id.resp_h=203.0.113.91 id.resp_p=443 dur=1.2 orig_bytes=512 resp_bytes=2488 conn_state=SF
# ssl.log
uid=C8kL2 server_name=cdn-edge-sync.example ja4=t13d1516h2_8daaf615_b1e409 validation_status=self-signed`,
    spots: [
      { field: 'uid=C8kL2', value: 'C8kL2', tone: 'pivot', why: 'Zeek uid joins conn.log, ssl.log, dns.log, and http.log into one transaction cleanly.' },
      { field: 'self-signed', value: 'self-signed', tone: 'signal', why: 'Public "CDN" domain presenting a self-signed certificate is a major TLS anomaly.' },
      { field: 'ja4 fingerprint', value: 't13d1516h2_8daaf615_b1e409', tone: 'pivot', why: 'Search this JA4 across the whole org to uncover sibling beacons even if IPs rotate.' },
      { field: 'conn_state=SF', value: 'SF', tone: 'context', why: 'Normal completed TCP SYN-FIN handshake (not rejected or reset).' },
    ],
    steps: [
      'Start in conn.log for duration, bytes, and conn_state (SF vs S0/REJ).',
      'Join to ssl.log on Zeek uid to read SNI, cert issuer, and JA4+ fingerprint.',
      'Flag mismatches like CDN-shaped names with self-signed certs.',
      'Pivot the JA4 across 30 days to find hidden hosts running the same TLS client stack.',
    ],
    baseline: 'Real CDNs carry trusted CA chains matching expected organizational JA4 profiles.',
    pivotQuery: { dialect: 'SPL', label: 'Find every host sharing the suspicious JA4', query: 'index=zeek sourcetype=zeek:ssl ja4="t13d1516h2_8daaf615_b1e409" | stats count values(server_name) by id.orig_h' },
    trap: { myth: 'TLS 1.3 leaves zero usable detection evidence.', reality: 'SNI, cert status, flow timing, byte ratios, and JA4+ fingerprints expose anomalies without decrypting payloads.' },
    takeaway: 'Join Zeek logs on `uid`, then pivot on `ja4` across the fleet to expand scope.',
    tryView: { view: 'network', label: 'Analyze Zeek in Network' },
  },
  'l2-24': {
    title: 'Preventing join fan-out in KQL & SPL case queries',
    format: 'kql',
    source: 'Sentinel Investigation Query (SIMULATED)',
    tier: 'L2',
    artifact: `// Safe join: deduplicate right side by join key BEFORE joining
let suspIPs = DeviceNetworkEvents
  | where Timestamp > ago(24h) and RemoteIP == "203.0.113.91"
  | summarize FirstConn=min(Timestamp), Hits=count() by DeviceName, InitiatingProcessFileName;
suspIPs
| join kind=leftouter (
    DeviceInfo | summarize arg_max(Timestamp, OSPlatform, LoggedOnUsers) by DeviceName
) on DeviceName`,
    spots: [
      { field: 'arg_max(Timestamp, ...)', value: 'arg_max', tone: 'normal', why: 'Collapses DeviceInfo to 1 latest row per DeviceName — eliminates multiplicative fan-out!' },
      { field: 'leftouter', value: 'leftouter', tone: 'context', why: 'Keeps network rows even when inventory metadata is missing (never silently hides unmanaged hosts!).' },
      { field: 'RemoteIP 203.0.113.91', value: '203.0.113.91', tone: 'pivot', why: 'Swap for any IOC IP to enrich impacted endpoints in one pass.' },
      { field: 'by DeviceName', value: 'by DeviceName', tone: 'signal', why: 'In KQL, default join kind=innerunique silently drops duplicate rows unless specified explicitly.' },
    ],
    steps: [
      'Pre-aggregate the right-hand lookup table using arg_max or dedup.',
      'Choose join kind deliberately: leftouter exposes unmanaged/missing devices.',
      'Remember KQL innerunique drops duplicates silently unless you pick inner or leftouter.',
      'Verify row counts before and after every join.',
    ],
    baseline: 'Expected row count after a 1:1 leftouter join equals exact left-side row count.',
    pivotQuery: { dialect: 'SPL', label: 'SPL equivalent using stats latest()', query: 'index=edr dest_ip="203.0.113.91" | stats earliest(_time) as FirstConn count as Hits by host, process_name | lookup device_inventory host OUTPUT os_platform owner' },
    trap: { myth: 'Default KQL join behaves identically to SQL INNER JOIN.', reality: 'KQL default join is innerunique, which silently drops duplicate matches on the left side!' },
    takeaway: 'Always dedup right side (arg_max) and specify join kind=leftouter so zero unmanaged hosts disappear.',
    tryView: { view: 'terminal', label: 'Practice KQL/SPL Joins' },
  },
  'l2-06': {
    title: 'Fast static triage of a suspicious PE dropper',
    format: 'cli',
    source: 'Isolated Malware Bench (SIMULATED)',
    tier: 'L2',
    attck: ['T1027', 'T1106'],
    artifact: `$ file upd.bin && sha256sum upd.bin
upd.bin: PE32+ executable (DLL) x86-64, for MS Windows
$ rabin2 -S upd.bin | grep -E "Name|text|rsrc"
.text  entropy=6.12   .rsrc  entropy=7.94  (PACKED!)
$ strings -n 8 upd.bin | grep -iE "VirtualAlloc|WriteProcess|http"
VirtualAllocEx  WriteProcessMemory  CreateRemoteThread`,
    spots: [
      { field: 'entropy=7.94', value: '7.94', tone: 'signal', why: 'Near-maximum entropy (~8.0) in .rsrc points to encrypted/compressed embedded payload.' },
      { field: 'CreateRemoteThread', value: 'CreateRemoteThread', tone: 'signal', why: 'Classic process-injection API trio paired with VirtualAllocEx + WriteProcessMemory.' },
      { field: 'PE32+ DLL', value: 'PE32+ executable', tone: 'context', why: '64-bit DLL — requires a host loader (rundll32/regsvr32/sideloading) to run.' },
      { field: 'sha256sum', value: 'sha256sum', tone: 'pivot', why: 'Query hash across EDR telemetry immediately before spending hours reversing.' },
    ],
    steps: [
      'Record SHA-256 and check internal EDR sightings first (impact before reversing!).',
      'Inspect file type, signer, compile timestamp, and section entropy.',
      'Flag injection/network/evasion API imports (VirtualAllocEx, WriteProcessMemory).',
      'Escalate full config extraction / unpacking to L3 RE when needed.',
    ],
    baseline: 'Signed vendor DLLs carry valid EV signatures and section entropy typically below 6.8.',
    pivotQuery: { dialect: 'CLI', label: 'Quick YARA sanity scan against sample', query: 'yara -s triage_injection.yar upd.bin' },
    trap: { myth: 'L2 analysts must disassemble every suspicious binary in Ghidra.', reality: 'Fast L2 triage answers: What is it? How did it run? Where else is it? What should we block?' },
    takeaway: 'Hash → Sightings → Entropy → Key Imports answers 80% of L2 triage questions in 5 minutes.',
    tryView: { view: 'mail', label: 'Inspect Samples in Mail' },
  },
  'l2-05': {
    title: 'Evaluating IOC half-life using Pyramid of Pain',
    format: 'table',
    source: 'TI Actionability Review (SIMULATED)',
    tier: 'L2',
    attck: ['T1071.001'],
    artifact: `INDICATOR                 PYRAMID LEVEL   SHELF_LIFE   DEFENDER ACTION
SHA-256 a9f2..11c4        Hash (Bottom)   Hours        Sweep historical; weak future block
203.0.113.88              IP Address      Days         Hunt past 14d; expire block in 30d
updates-cdn[.]example     Domain          Weeks        Block + passive DNS alert
HTTP POST +JA4+60s sleep  TTPs (Top!)     Months+      Durable behavioral detection rule`,
    spots: [
      { field: 'TTPs (Top!)', value: 'TTPs (Top!)', tone: 'signal', why: 'Forcing attackers to rewrite code/behavior delivers months of durable protection.' },
      { field: 'SHA-256 Hours', value: 'Hours', tone: 'context', why: 'Flipping one byte yields a brand-new hash effortlessly.' },
      { field: 'expire block in 30d', value: 'expire block in 30d', tone: 'normal', why: 'Aging blocks prevents breaking legitimate sites after cloud IPs recycle.' },
      { field: 'JA4+60s sleep', value: 'JA4+60s sleep', tone: 'pivot', why: 'Hand this behavioral signature straight to Detection Engineering.' },
    ],
    steps: [
      'Use bottom-pyramid IOCs (hash/IP) for rapid retrospective sweeping.',
      'Assign valid_until expiration dates to every IP/domain block.',
      'Climb upward: convert every case into at least one durable tool/TTP detection.',
      'Stop grading vendor intel feeds purely by raw IOC count.',
    ],
    baseline: 'Mature SOCs expire raw IP blocks automatically while compounding behavioral detections.',
    pivotQuery: { dialect: 'Sigma', label: 'Pair IOC sweep with behavior idea', query: 'title: Periodic TLS C2 Beacon via Unsigned Binary\nlogsource: { category: network_connection }' },
    trap: { myth: 'Blocking 50,000 old IPs forever guarantees strong defense.', reality: 'Stale IPs break business SaaS while attackers spin new VPS nodes in 30 seconds.' },
    takeaway: 'Sweep fast with hashes/IPs; defend durably with network artifacts and TTPs.',
    tryView: { view: 'intel', label: 'Review Intel Indicators' },
  },
  'l2-22': {
    title: 'Spotting Cobalt Strike / Sliver pipe & beacon tells',
    format: 'log',
    source: 'Sysmon EID 17/18 + Zeek (SIMULATED)',
    tier: 'L2',
    attck: ['T1071.001', 'T1573'],
    artifact: `Sysmon EID 17 (PipeCreated): Image=rundll32.exe PipeName="\\MSSE-4421-server"
Sysmon EID 17 (PipeCreated): Image=rundll32.exe PipeName="\\msagent_9f"
Zeek conn.log: 10.24.8.15 -> 198.51.100.62:443 uri="/jquery-3.3.1.min.js" interval=60s jitter=15%`,
    spots: [
      { field: '\\MSSE-4421-server', value: '\\MSSE-4421-server', tone: 'signal', why: 'Default named-pipe artifact pattern used by Cobalt Strike SMB/artifact loaders.' },
      { field: '\\msagent_9f', value: '\\msagent_9f', tone: 'signal', why: 'Secondary default Cobalt Strike SMB named pipe.' },
      { field: '/jquery-3.3.1.min.js', value: '/jquery-3.3.1.min.js', tone: 'context', why: 'Classic malleable C2 masquerading URI — verify actual payload entropy/method.' },
      { field: '198.51.100.62', value: '198.51.100.62', tone: 'pivot', why: 'Escalate to L3 for beacon config extraction (watermark, sleep, spawn-to).' },
    ],
    steps: [
      'Correlate unusual named pipes (EID 17/18) from unsigned/injected processes.',
      'Check network regularity (60s ± 15% jitter) and mismatched masquerading URIs.',
      'Isolate affected hosts AND hunt the same pipe/URI/JA4 across the estate.',
      'Extract config in isolated lab to reveal C2 fallback domains and actor watermarks.',
    ],
    baseline: 'Standard rundll32 processes do not spawn \\MSSE-* named pipes or poll jquery paths every minute.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt default C2 named pipes', query: 'DeviceEvents | where ActionType == "NamedPipeEvent" and AdditionalFields has_any ("MSSE-","msagent_","postex_","status_")' },
    trap: { myth: 'A single Cobalt Strike beacon means a nation-state APT.', reality: 'Off-the-shelf and cracked builds are used widely by ransomware affiliates and penetration testers alike — verify scope.' },
    takeaway: 'Named pipes + jittered beacons + spoofed URIs pinpoint post-exploitation frameworks fast.',
    tryView: { view: 'hunt', label: 'Hunt Beacons in Threat Hunt' },
  },
  'l2-23': {
    title: 'Clustering attacker infrastructure beyond shared IPs',
    format: 'table',
    source: 'Infrastructure Pivot Matrix (SIMULATED)',
    tier: 'L2',
    attck: ['T1583.001'],
    artifact: `DOMAIN                         IP              ASN       TLS_CERT_HASH      REGISTRAR_DATE
auth-meridian-sso.example      203.0.113.42    AS64512   91a4..e8 (UNIQUE)  2027-01-08
portal-freight-login.example   198.51.100.19   AS64513   91a4..e8 (UNIQUE)  2027-01-08
random-blog.example            203.0.113.42    AS64512   33f0..12           2019-05-02`,
    spots: [
      { field: '91a4..e8 (UNIQUE)', value: '91a4..e8', tone: 'signal', why: 'Identical custom TLS certificate hash across two different IPs/ASNs is strong cluster linkage!' },
      { field: 'random-blog.example', value: 'random-blog.example', tone: 'normal', why: 'Co-hosted on shared VPS IP since 2019 — unrelated victim/tenant (do NOT block blindly!).' },
      { field: '2027-01-08', value: '2027-01-08', tone: 'pivot', why: 'Same registration date reinforces shared staging campaign.' },
      { field: 'AS64512', value: 'AS64512', tone: 'context', why: 'Shared hosting ASN alone is weak clustering evidence.' },
    ],
    steps: [
      'Rank pivot strength: rare TLS cert/JA4/JARM > passive DNS history > raw shared IP/ASN.',
      'Exclude innocent co-tenants sharing cloud CDN or budget VPS IPs.',
      'Pivot on portal-freight-login.example inside internal DNS/proxy logs.',
      'Note aging: compromised aged domains look legitimate on age checks alone.',
    ],
    baseline: 'Unrelated websites share Cloudflare/AWS IPs constantly; rare certs link far cleaner.',
    pivotQuery: { dialect: 'SPL', label: 'Hunt clustered domains in org DNS', query: 'index=dns query IN ("auth-meridian-sso.example","portal-freight-login.example") | stats count by src_ip, query' },
    trap: { myth: 'Every domain sharing an IP with a phishing site is malicious.', reality: 'Virtual hosting and CDNs pack thousands of innocent sites behind one IP.' },
    takeaway: 'Cluster on rare certs/JARM/JA4+ and registration cadence — never raw shared IP alone.',
    tryView: { view: 'intel', label: 'Pivot in Threat Intel' },
  },
  'l2-08': {
    title: 'Spotting CloudTrail blind-spot tampering & IAM pivots',
    format: 'json',
    source: 'AWS CloudTrail Management Events (SIMULATED)',
    tier: 'L2',
    attck: ['TA0005', 'T1070', 'T1098'],
    artifact: `{"eventTime":"2027-01-12T04:01Z","eventName":"StopLogging","userIdentity":{"arn":"arn:aws:sts::111122223333:assumed-role/CI-Deploy/sess1"},"sourceIPAddress":"198.51.100.77"}
{"eventTime":"2027-01-12T04:01Z","eventName":"CreateAccessKey","userIdentity":{"arn":"arn:aws:iam::111122223333:user/backup_ops"},"sourceIPAddress":"198.51.100.77"}`,
    spots: [
      { field: 'StopLogging', value: 'StopLogging', tone: 'signal', why: 'Disables CloudTrail recording — logged up to and including the StopLogging call itself!' },
      { field: 'CreateAccessKey', value: 'CreateAccessKey', tone: 'signal', why: 'Mints durable long-lived IAM persistence right from the same external IP.' },
      { field: '198.51.100.77', value: '198.51.100.77', tone: 'pivot', why: 'Pivot on sourceIPAddress across GuardDuty, VPC Flow Logs, and S3 Data Events.' },
      { field: 'CI-Deploy/sess1', value: 'CI-Deploy/sess1', tone: 'context', why: 'Check which CI workflow/OIDC token assumed this role.' },
    ],
    steps: [
      'Treat StopLogging / DeleteTrail / UpdateTrail as immediate P1 defense impairment (indicator removal).',
      'Re-enable CloudTrail and check org-level immutable trails stored in a separate security account.',
      'Revoke the newly minted access key and active STS sessions.',
      'Check VPC Flow Logs + S3 Data Events to cover the gap while management logging stopped.',
    ],
    baseline: 'CI roles never invoke StopLogging or mint static IAM user keys from external residential IPs.',
    pivotQuery: { dialect: 'SPL', label: 'Find all CloudTrail tamper actions', query: 'index=cloudtrail eventName IN ("StopLogging","DeleteTrail","UpdateTrail","PutEventSelectors") | table _time, eventName, userIdentity.arn, sourceIPAddress' },
    trap: { myth: 'Management CloudTrail events record every S3 file read.', reality: 'Object reads require explicit S3 Data Events — without them, zero read logs proves nothing.' },
    takeaway: 'StopLogging fires itself once — pivot to org trails, VPC Flow, and revoke minted keys.',
    tryView: { view: 'incidents', label: 'Investigate Cloud Incidents' },
  },
  'l2-18': {
    title: 'Investigating BEC via Unified Audit Log (MailItemsAccessed)',
    format: 'json',
    source: 'Microsoft Purview Audit (UAL) (SIMULATED)',
    tier: 'L2',
    attck: ['T1114.002', 'T1564.008'],
    artifact: `{"Time":"2027-01-12T06:12Z","Op":"New-InboxRule","User":"ap.lead@meridianfreight.example","Params":"Name='.', MoveToFolder='RSS Feeds', SubjectContainsWords='invoice,wire'"}
{"Time":"2027-01-12T06:14Z","Op":"MailItemsAccessed","User":"ap.lead@meridianfreight.example","ClientIP":"198.51.100.88","Count":47,"SessionId":"a8c1..."}
{"Time":"2027-01-12T06:19Z","Op":"Send","Subject":"RE: Updated remittance bank account"}`,
    spots: [
      { field: "Name='.', MoveToFolder='RSS Feeds'", value: 'RSS Feeds', tone: 'signal', why: 'Classic stealth inbox rule hides vendor replies about wire fraud inside RSS Feeds!' },
      { field: 'MailItemsAccessed Count=47', value: 'MailItemsAccessed', tone: 'signal', why: 'Proves exact blast radius / regulatory exposure scope from the attacker SessionId.' },
      { field: 'SessionId a8c1...', value: 'a8c1...', tone: 'pivot', why: 'Join SessionId back to Entra SigninLogs and Graph logs for full activity trace.' },
      { field: 'Updated remittance bank', value: 'Updated remittance bank', tone: 'context', why: 'Notify Finance & target vendor out-of-band by phone to freeze wires immediately.' },
    ],
    steps: [
      'Freeze outbound payment changes & warn Finance/vendor via verified phone number.',
      'Revoke sessions, delete malicious InboxRule/forwarding rules, reset password.',
      'Count impacted messages via MailItemsAccessed bound to attacker SessionId.',
      'Search SharePoint/OneDrive downloads in Purview Audit to complete data-exposure scope.',
    ],
    baseline: 'Standard mailbox rules are descriptively named and never hide "invoice/wire" replies inside RSS Feeds.',
    pivotQuery: { dialect: 'KQL', label: 'Scope attacker session across M365', query: 'CloudAppEvents | where RawEventData has "a8c1" | project Timestamp, ActionType, AccountDisplayName, IPAddress, RawEventData' },
    trap: { myth: 'Deleting the phishing email resolves a compromised BEC mailbox.', reality: 'Active sessions, stealth InboxRules, and sent replies to external vendors keep costing money.' },
    takeaway: 'Purview MailItemsAccessed + InboxRules turn BEC guesswork into exact legal/financial scoping.',
    tryView: { view: 'mail', label: 'Review BEC in Mail' },
  },
  'l2-09': {
    title: 'Connecting a live intrusion to an exposed CVE',
    format: 'json',
    source: 'Correlation: Edge + EDR (SIMULATED)',
    tier: 'L2',
    attck: ['T1190'],
    artifact: `{
  "vuln_scanner": "fw-edge-02 running vulnerable SSL-VPN build 7.2.1 (CVE-2026-41209, KEV)",
  "edge_crash_log": "2027-01-12T01:44:10Z segfault in sslvpnd from 203.0.113.55",
  "post_exploit": "2027-01-12T01:45:02Z outbound reverse shell TCP/4444 from fw-edge-02 -> 203.0.113.55"
}`,
    spots: [
      { field: 'segfault in sslvpnd', value: 'segfault', tone: 'signal', why: 'Daemon crash right before reverse shell flags active memory-corruption exploitation.' },
      { field: 'TCP/4444 outbound', value: '4444', tone: 'signal', why: 'A perimeter VPN appliance initiating outbound TCP/4444 back to the scanner IP!' },
      { field: 'CVE-2026-41209 KEV', value: 'CVE-2026-41209', tone: 'context', why: 'Known exploited vulnerability matches the exact affected firmware version.' },
      { field: '203.0.113.55', value: '203.0.113.55', tone: 'pivot', why: 'Check internal AD/LAN logs for lateral logins arriving from fw-edge-02.' },
    ],
    steps: [
      'Confirm appliance firmware version matches the KEV advisory.',
      'Pivot from exploit timestamp (01:44Z) onward — treat patching alone as insufficient after compromise!',
      'Rotate VPN/PSK/AD bind credentials and rebuild compromised appliances from clean vendor images.',
      'Scan internal network for post-exploit persistence spawned from fw-edge-02.',
    ],
    baseline: 'Hardened edge VPN appliances never initiate outbound non-management connections to unknown clients.',
    pivotQuery: { dialect: 'SPL', label: 'Hunt lateral moves sourced from the VPN box', query: 'index=winevent EventCode=4624 IpAddress="10.24.0.2" earliest="01/12/2027:01:40:00" | stats count by host, TargetUserName' },
    trap: { myth: 'Patching CVE-2026-41209 removes the attacker.', reality: 'If exploitation already succeeded, the attacker holds keys, webshells, or persistence — rebuild & rotate!' },
    takeaway: 'Patching stops tomorrow’s entry; IR rebuild + credential rotation evicts yesterday’s intruder.',
    tryView: { view: 'vulns', label: 'Check Vulns Correlation' },
  },
  'l2-10': {
    title: 'Choosing rebuild vs clean & verifying recovery',
    format: 'table',
    source: 'Containment Decision Matrix (SIMULATED)',
    tier: 'L2',
    artifact: `HOST         FINDING                                   ACTION               REASON
FIN-WS-04    Phish click blocked by EDR; 0 exec        Reset pwd + monitor  No host persistence
SRV-AD-02    Kernel BYOVD driver + NTDS.dit touched    Full rebuild + KRBTGT×2  Kernel trust broken
APP-WEB-01   Webshell in /uploads + cron added         Clean image rebuild  Fast immutable container`,
    spots: [
      { field: 'KRBTGT×2', value: 'KRBTGT×2', tone: 'signal', why: 'Domain compromise touching NTDS.dit requires resetting KRBTGT TWICE (≥10h apart) to kill Golden Tickets.' },
      { field: 'Kernel trust broken', value: 'Kernel trust broken', tone: 'signal', why: 'You cannot trust local AV scans after attacker-loaded kernel drivers.' },
      { field: '0 exec blocked', value: 'blocked by EDR', tone: 'normal', why: 'Verified blocked pre-execution avoids destructive server rebuilds unnecessarily.' },
      { field: 'Clean image rebuild', value: 'Clean image rebuild', tone: 'pivot', why: 'Immutable containers redeploy clean faster than manual rootkit hunting — patch upload flaw first.' },
    ],
    steps: [
      'Contain first, preserve forensic snapshot before wiping.',
      'Choose clean rebuild whenever kernel, domain controller, or persistent webshell integrity is lost.',
      'Reset KRBTGT twice (spaced out) after any suspected NTDS.dit exposure.',
      'Run 14-day targeted recurrence watch after returning to service.',
    ],
    baseline: 'Golden images + immutable backups slash recovery time from weeks to hours.',
    pivotQuery: { dialect: 'Audit', label: 'Verify domain controller health post-rebuild', query: 'repadmin /showrepl && dcdiag /q' },
    trap: { myth: 'Running an AV quick scan clears a compromised Domain Controller.', reality: 'Once kernel or NTDS.dit is exposed, only rebuild + double KRBTGT reset restores integrity.' },
    takeaway: 'Never try to "scrub" a kernel-compromised or DC-compromised box — preserve evidence and rebuild clean.',
    tryView: { view: 'playbooks', label: 'Open Recovery Playbooks' },
  },
  'l2-11': {
    title: 'Writing a commercial-grade executive + technical update',
    format: 'table',
    source: 'BTL2 / CDSA / SAL2 Report Standard (SIMULATED)',
    tier: 'L2',
    artifact: `AUDIENCE       FOCUS                                        EXAMPLE SENTENCE
Exec / Board   Impact, status, legal/SLA clock, next update "1 mailbox compromised; contained 14:22Z; 47 msgs scoped; zero wire loss."
SOC Lead / IR  Host/user scope, containment gaps, tasks     "Token revoked + rule removed; SharePoint audit pending from Purview."
Legal / PR     Verified facts vs unknowns (no guessing!)    "External transfer UNCONFIRMED pending proxy log retrieval."`,
    spots: [
      { field: 'zero wire loss', value: 'zero wire loss', tone: 'normal', why: 'Executives need concrete business impact and status immediately, not raw Event IDs.' },
      { field: 'UNCONFIRMED', value: 'UNCONFIRMED', tone: 'signal', why: 'Protects legal/regulatory integrity by never turning speculation into written fact.' },
      { field: '47 msgs scoped', value: '47 msgs scoped', tone: 'context', why: 'Exact verified count backs privacy-notification decisions.' },
      { field: 'SharePoint audit pending', value: 'SharePoint audit pending', tone: 'pivot', why: 'States the remaining unknown and owner clearly.' },
    ],
    steps: [
      'Open with a 2–3 sentence Executive Summary tailored to non-technical readers.',
      'Follow with chronological UTC Timeline + Defanged IOC Table + ATT&CK Mapping.',
      'Separate Observed facts from Inferred impact and Explicit Unknowns.',
      'End with prioritized Containment, Eradication, and Detection Hardening actions.',
    ],
    baseline: 'Consistent cadence (e.g., hourly P1 updates) prevents rumors and escalations during quiet investigation stretches.',
    pivotQuery: { dialect: 'Audit', label: 'Defang IOCs safely before sharing', query: 'echo "http://bad.example 203.0.113.91" | sed "s/http/hxxp/g; s/\\./[.]/g"' },
    trap: { myth: 'Copy-pasting 40 pages of raw log screenshots earns full report marks.', reality: 'CDSA/BTL2/SAL2 graders score synthesis, audience clarity, UTC accuracy, and actionable remediation.' },
    takeaway: 'Every great report tells executives "so what" in 3 lines and gives engineers exact reproducible proof.',
    tryView: { view: 'aar', label: 'Open AAR Studio' },
  },
  'l2-19': {
    title: 'Ransomware first 30 minutes & double-extortion pivot',
    format: 'log',
    source: 'Major Incident Command Board (SIMULATED)',
    tier: 'L2',
    attck: ['T1486', 'T1490'],
    artifact: `T+00m  EDR alert: mass file rename *.encx on SRV-FILE-04 + 14 workstations
T+06m  Bulk subnet isolation triggered; AD Tier-0 accounts locked down
T+14m  Check netflow: 62 GB uploaded from SRV-FILE-04 -> 198.51.100.22 (02:00Z — 4h BEFORE encryption!)
T+22m  Backup check: immutable S3 snapshots intact; local NAS wiped`,
    spots: [
      { field: '62 GB uploaded 4h before', value: '62 GB uploaded', tone: 'signal', why: 'Confirms double-extortion data theft — triggers Legal/privacy breach-disclosure clock!' },
      { field: 'Bulk subnet isolation', value: 'Bulk subnet isolation', tone: 'normal', why: 'Cuts east-west SMB spread while keeping management plane accessible for IR.' },
      { field: 'local NAS wiped', value: 'local NAS wiped', tone: 'context', why: 'Always verify backup immutability BEFORE promising fast restore.' },
      { field: '198.51.100.22', value: '198.51.100.22', tone: 'pivot', why: 'Identify exact data folder staged prior to 02:00Z to determine regulated PII/client impact.' },
    ],
    steps: [
      'Stop spread immediately (isolate infected subnet/accounts, preserve one live RAM/sample image).',
      'Check egress logs 1–14 days PRIOR to encryption for exfiltration (disclosure pivot).',
      'Verify immutable offline backups before any recovery ETA goes to executives.',
      'Coordinate Legal/PR/Counsel cleanly — never negotiate or run decryptors without executive/counsel approval.',
    ],
    baseline: 'Offline air-gapped or Object-Lock backups remain untouchable by domain admin compromise.',
    pivotQuery: { dialect: 'SPL', label: 'Measure pre-encryption egress volume', query: 'index=firewall src_ip="10.24.20.*" bytes_out>100000000 earliest=-14d | stats sum(bytes_out) as gb by src_ip, dst_ip | sort -gb' },
    trap: { myth: 'Restoring backups quickly ends a ransomware incident.', reality: 'If 62 GB left first, legal disclosure obligations and re-entry through the unpatched root cause remain live.' },
    takeaway: 'Isolate spread → check pre-encryption exfil → verify immutable backups → find root entry before restoring.',
    tryView: { view: 'playbooks', label: 'Open Ransomware Runbook' },
  },
  'l2-20': {
    title: 'Handling an insider-threat case with HR & Legal',
    format: 'table',
    source: 'Restricted DLP Case · TLP:RED (SIMULATED)',
    tier: 'L2',
    attck: ['T1052.001'],
    artifact: `DATE        EVENT                                        INTERPRETATION DISCIPLINE
2027-01-05  Resignation accepted (last day Jan 19)       HR context only — NOT proof of theft
2027-01-10  USB write: 3.1 GB /Sales/PriceLists_2027     Observed fact (verify policy exception!)
2027-01-11  Personal Gmail upload: 18 client contracts   Observed fact (preserve DLP hash/metadata)`,
    spots: [
      { field: 'Preserve DLP evidence (TLP:RED)', value: 'preserve DLP hash/metadata', tone: 'context', why: 'Restrict case access strictly to named IR, HR, and Legal stakeholders — zero broad Slack chats!' },
      { field: 'Resignation NOT proof', value: 'NOT proof of theft', tone: 'normal', why: 'Separate benign departure housekeeping from policy violations.' },
      { field: 'USB 3.1 GB PriceLists', value: '3.1 GB /Sales/PriceLists_2027', tone: 'signal', why: 'Direct exfiltration vector — check file hashes and DLP classification labels.' },
      { field: 'Personal Gmail 18 contracts', value: '18 client contracts', tone: 'signal', why: 'Corroborating second channel moving confidential intellectual property off-network.' },
    ],
    steps: [
      'Engage Legal/HR immediately — follow approved monitoring authority and TLP:RED handling.',
      'Collect strictly objective artifacts (file names, hashes, byte sizes, UTC timestamps).',
      'Never write speculative motives ("angry employee") into incident tickets.',
      'Preserve chain of custody to employment-action / litigation standard.',
    ],
    baseline: 'Standard departing employees hand off files inside corporate SharePoint/Drive folders.',
    pivotQuery: { dialect: 'KQL', label: 'Audit USB writes & cloud uploads (authorized case)', query: 'DeviceFileEvents | where DeviceName == "LPT-SLS-09" and ActionType == "FileCreated" and FolderPath startswith "E:\\\\" | summarize count(), make_set(FileName)' },
    trap: { myth: 'Ask the employee’s manager informally before Legal knows.', reality: 'Premature tip-offs trigger evidence deletion and legal liability — coordinate through HR/Legal.' },
    takeaway: 'Keep insider cases TLP:RED, strictly factual, HR/Legal-led, and hash-preserved.',
    tryView: { view: 'aar', label: 'Review Evidence Rules' },
  },
  'l2-21': {
    title: 'Quantifying compressed & staged data exfiltration',
    format: 'kql',
    source: 'Egress Baseline Comparison (SIMULATED)',
    tier: 'L2',
    attck: ['T1560.001', 'T1041'],
    artifact: `// 7-day staging & egress check on DB-EXPORT-02
Day -6..-2 avg outbound:  180 MB / day (approved S3 nightly backup)
Day -1 (04:47Z):          sys_arch.7z written (212 MB compressed from 1.9 GB CSVs!)
Day  0 (05:12Z):          218 MB HTTPS POST -> 198.51.100.44 (NEW destination, 0 prior org hits)`,
    spots: [
      { field: '212 MB compressed from 1.9 GB', value: '1.9 GB CSVs', tone: 'signal', why: 'Compression shrinks 1.9 GB of raw customer records into a small 212 MB transfer!' },
      { field: 'NEW destination 198.51.100.44', value: '198.51.100.44', tone: 'signal', why: 'First-ever connection across the entire company elevates a modest byte count dramatically.' },
      { field: '180 MB approved backup', value: '180 MB / day', tone: 'normal', why: 'Known baseline helps distinguish the abnormal 05:12Z upload destination.' },
      { field: 'sys_arch.7z', value: 'sys_arch.7z', tone: 'pivot', why: 'Confirm file contents/DB query logs to report uncompressed record count accurately.' },
    ],
    steps: [
      'Measure BOTH bytes over wire AND uncompressed source size (archives hide 5–10× scale!).',
      'Compare against the host’s 7–30 day destination baseline, not raw volume alone.',
      'Check DB audit logs to identify which tables/rows went into sys_arch.7z.',
      'If proxy capture is absent, state "could not be confirmed" instead of "no exfil".',
    ],
    baseline: 'Nightly backups hit one consistent approved bucket at fixed hours.',
    pivotQuery: { dialect: 'SPL', label: 'Find first-seen high-ratio outbound destinations', query: 'index=proxy src="DB-EXPORT-02" | stats sum(bytes_out) as out earliest(_time) as first by dst | where first > relative_time(now(), "-24h")' },
    trap: { myth: '212 MB is too small to be a serious data breach.', reality: '212 MB compressed holds millions of CSV rows of PII, credentials, or source code.' },
    takeaway: 'Check archive compression ratio + destination novelty + staging DB query logs.',
    tryView: { view: 'hunt', label: 'Run Exfil Hunts' },
  },
  'l2-14': {
    title: 'Pivoting with the Diamond Model across 4 vertices',
    format: 'json',
    source: 'Diamond Model Activity Event (SIMULATED)',
    tier: 'L2',
    artifact: `{
  "adversary": "Unattributed cluster UNC-4410 (observed only — NO country claim)",
  "capability": "ClickFix mshta + Lumma-class stealer + AiTM session replay",
  "infrastructure": "verify-human[.]example (TLS cert 91a4..e8, 203.0.113.88)",
  "victim": "Finance AP role (Windows 11 managed laptop, M365 E5)"
}`,
    spots: [
      { field: 'Unattributed cluster', value: 'Unattributed cluster', tone: 'normal', why: 'Honest cluster label avoids reckless nation-state attribution at L2.' },
      { field: 'TLS cert 91a4..e8', value: '91a4..e8', tone: 'pivot', why: 'Infrastructure → Capability pivot uncovers sibling phishing kits sharing the cert.' },
      { field: 'ClickFix + AiTM', value: 'ClickFix mshta', tone: 'signal', why: 'Capability vertex reveals Defender ASR/browser controls needed across all victims.' },
      { field: 'Finance AP role', value: 'Finance AP role', tone: 'context', why: 'Victim vertex informs proactive protection of peer Finance mailboxes.' },
    ],
    steps: [
      'Populate the four vertices: Adversary, Capability, Infrastructure, Victim.',
      'Pivot systematically from one known vertex (infra cert) to discover another (sibling victims).',
      'Tag metadata: UTC timestamp, kill-chain phase, result.',
      'Keep Adversary named neutrally until CTI verifies attribution.',
    ],
    baseline: 'Every Diamond Model edge maps straight to one concrete hunt or hardening control.',
    pivotQuery: { dialect: 'KQL', label: 'Pivot victim cohort (all Finance mailboxes)', query: 'IdentityInfo | where Department == "Finance" | join kind=inner (SigninLogs | where TimeGenerated > ago(7d) and RiskLevelDuringSignIn != "none") on AccountUPN' },
    trap: { myth: 'Diamond Model is just academic drawing for reports.', reality: 'It is an operational pivot engine: Infra finds Victims, Victims reveal Capabilities, Capabilities drive rules.' },
    takeaway: 'Use the 4 Diamond vertices to drive concrete pivots — never guess attribution prematurely.',
    tryView: { view: 'frameworks', label: 'Explore Diamond Model' },
  },
  'l2u-01': {
    title: 'Device-code phishing & AiTM token revocation order',
    format: 'json',
    source: 'Entra ID Non-Interactive + AuditLogs (SIMULATED)',
    tier: 'L2',
    attck: ['T1528', 'T1550.001'],
    artifact: `{
  "step1_signin": "2027-01-12T09:11Z app='Microsoft Authentication Broker' authProtocol='deviceCode' ip=198.51.100.91",
  "step2_graph":  "2027-01-12T09:13Z MicrosoftGraphActivityLogs GET /v1.0/me/messages (bulk 420 calls)",
  "step3_fix":    "RevokeRefreshTokens -> Block CA deviceCode flow -> Audit OAuth -> Reset password"
}`,
    spots: [
      { field: 'authProtocol=deviceCode', value: 'deviceCode', tone: 'signal', why: 'Device-code flow never asks for a password inside the attacker kit — user approves an OAuth code!' },
      { field: 'Graph bulk 420 calls', value: 'MicrosoftGraphActivityLogs', tone: 'signal', why: 'Proves automated API mailbox exfiltration using the stolen refresh token.' },
      { field: 'RevokeRefreshTokens first', value: 'RevokeRefreshTokens', tone: 'pivot', why: 'Invalidates active stolen tokens immediately before rotating the password.' },
      { field: 'Block CA deviceCode', value: 'Block CA deviceCode', tone: 'normal', why: 'Conditional Access blocks device-code phishing tenant-wide except explicit kiosks.' },
    ],
    steps: [
      'Spot deviceCode authProtocol from unusual ASNs/headless clients.',
      'Check MicrosoftGraphActivityLogs for bulk API reads (messages, files, users).',
      'Evict strictly: 1) Revoke sign-in sessions/tokens, 2) Kill rogue OAuth apps/PRT, 3) Reset password.',
      'Deploy Conditional Access blocking device-code flow (Report-only census first!).',
    ],
    baseline: 'Standard laptops authenticate via interactive browser/PRT — rarely remote device-code flows.',
    pivotQuery: { dialect: 'KQL', label: 'Hunt device-code sign-ins across tenant', query: 'SigninLogs | where AuthenticationProtocol == "deviceCode" | project TimeGenerated, UserPrincipalName, IPAddress, AppDisplayName, ResultType' },
    trap: { myth: 'Device-code phishing is blocked by SMS or Authenticator app MFA.', reality: 'The legitimate user completes MFA willingly on Microsoft’s real login page — handing the token to the attacker.' },
    takeaway: 'Monitor deviceCode + Graph logs; revoke refresh tokens BEFORE resetting passwords.',
    tryView: { view: 'triage', label: 'Triage Token Attacks' },
  },
  'l2u-02': {
    title: 'Investigating deepfake vishing payment fraud',
    format: 'table',
    source: 'Fraud + Telephony + IAM Timeline (SIMULATED)',
    tier: 'L2',
    attck: ['T1656'],
    artifact: `TIME_UTC  CHANNEL     EVIDENCE
10:02Z    Teams/VoIP  External caller cloned CFO voice; urgent $185k supplier switch
10:09Z    Email       Zero matching thread in CFO Sent Items!
10:14Z    ERP/Bank    Wire queued pending dual-control checker -> HELD by treasury!
10:18Z    IAM         Zero SSO compromise on CFO account (impersonation, NOT takeover)`,
    spots: [
      { field: 'Zero matching Sent Items', value: 'Zero matching Sent Items', tone: 'signal', why: 'Corroborates voice impersonation without mailbox compromise.' },
      { field: 'HELD by treasury', value: 'HELD by treasury!', tone: 'normal', why: 'Out-of-band callback verification prevented the $185k loss.' },
      { field: 'Zero SSO compromise', value: 'Zero SSO compromise', tone: 'context', why: 'Important scope call: impersonation fraud differs from an active tenant breach.' },
      { field: 'External caller VoIP', value: 'External caller cloned', tone: 'pivot', why: 'Preserve VoIP CDR/recording hash + caller metadata for bank fraud / law enforcement.' },
    ],
    steps: [
      'Freeze the payment/wire FIRST (money-loss clock runs in minutes!).',
      'Check CFO/exec Entra sign-in logs and Sent Items to separate voice impersonation vs mailbox takeover.',
      'Preserve telephony metadata, voicemail/call recording hashes, and beneficiary bank details.',
      'Enforce mandatory out-of-band callback using pre-registered phone numbers plus dual-control approval.',
    ],
    baseline: 'Authorized bank-account changes require dual approval + independent callback to a number NOT in the call/email.',
    pivotQuery: { dialect: 'KQL', label: 'Confirm exec mailbox has zero forwarding or unseen sign-ins', query: 'SigninLogs | where UserPrincipalName == "cfo@meridianfreight.example" and TimeGenerated > ago(7d) | summarize count() by IPAddress, Location, ResultType' },
    trap: { myth: 'Hearing a familiar voice on a call/video proves identity.', reality: 'Real-time voice and video clones cost pennies — only pre-registered out-of-band verification proves identity.' },
    takeaway: 'Freeze the wire first, confirm exec account integrity, and mandate independent callback controls.',
    tryView: { view: 'aar', label: 'Draft Fraud Incident Report' },
  },
}
