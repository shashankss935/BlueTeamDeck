// ============================================================
// Server-ONLY grading rubrics, checks & Socratic hints for the
// 43 enterprise, forensics, and platform labs.
// Matches the native LabCheck contract in ./server.
// NEVER import this module from any client component.
// ============================================================

import type { LabCheck, LabGrading } from './server'

const c = (id: string, label: string, weight: number, kind: LabCheck['kind'], needles?: string[], count?: number): LabCheck =>
  ({ id, label, weight, kind, needles, count })

export const ENTERPRISE_LAB_GRADING: Record<string, LabGrading> = {
  // ---------- SOC-301 ----------
  'vol-malfind-rwx': {
    hints: ['Filter plugin == "malfind" to isolate executable unbacked regions.', 'Check both PID 6201 (rundll32.exe) and PID 6390 (svchost.exe).', 'In findings, record MZ_HEADER_UNBACKED / SHELLCODE_STUB and dumping plan.'],
    checks: [
      c('query', 'Queries malfind regions', 30, 'inputUses', ['malfind']),
      c('rows', 'Returns both injected PIDs', 30, 'resultCountAtLeast', undefined, 2),
      c('pids', 'Findings name PIDs 6201 and 6390', 20, 'findingsMention', ['6201', '6390']),
      c('artifact', 'Findings describe unbacked MZ/shellcode', 20, 'findingsMention', ['mz', 'shellcode', 'reflective', 'hollowing', 'rwx']),
    ],
  },
  'vol-svchost-masquerade': {
    hints: ['Compare PID 880 (PPID 720, System32) against PID 6390.', 'Look closely at path and netState fields on PID 6390.', 'Cite the exact parent PID, Temp image path and outbound IP in findings.'],
    checks: [
      c('query', 'Filters svchost.exe in memory', 25, 'inputUses', ['svchost']),
      c('rows', 'Returns genuine and masqueraded rows', 30, 'resultCountAtLeast', undefined, 2),
      c('pid', 'Findings identify masquerade PID 6390', 25, 'findingsMention', ['6390']),
      c('c2', 'Findings cite parent/Temp path and C2 IP', 20, 'findingsMention', ['198.51.100.77', 'temp', '4100', '720']),
    ],
  },
  'vol-netscan-c2': {
    hints: ['Run memory | where plugin == "netscan".', 'Match the PID back to your pslist findings.', 'Explain why Chrome/Teams HTTPS endpoints are legitimate noise.'],
    checks: [
      c('query', 'Queries netscan plugin', 30, 'inputUses', ['netscan']),
      c('rows', 'Returns socket row', 25, 'resultCountAtLeast', undefined, 1),
      c('pid', 'Findings name PID 6390', 20, 'findingsMention', ['6390']),
      c('dst', 'Findings name 198.51.100.77:8443', 25, 'findingsMention', ['198.51.100.77', '8443']),
    ],
  },
  'evtx-ps-4104': {
    hints: ['Filter SecurityEvent | where EventID == 4104.', 'Read the detail string for DownloadFile and filename.', 'Explain why script-block logging catches encoded payloads.'],
    checks: [
      c('query', 'Filters EventID 4104', 30, 'inputUses', ['4104']),
      c('rows', 'Returns scriptblock row', 25, 'resultCountAtLeast', undefined, 1),
      c('ioc', 'Findings name URL/upd.dll', 25, 'findingsMention', ['198.51.100.77', 'upd.dll']),
      c('host', 'Findings name host/user and why 4104 helps', 20, 'findingsMention', ['ws-fin-014', 'a.rahman', 'deobfuscat', 'scriptblock']),
    ],
  },
  'evtx-lsass-10': {
    hints: ['Query index=evtx EventID=10.', 'Check GrantedAccess mask and CallTrace=unknown.', 'List affected user credentials to reset.'],
    checks: [
      c('query', 'Filters Sysmon EventID 10', 30, 'inputUses', ['10']),
      c('rows', 'Returns lsass access row', 25, 'resultCountAtLeast', undefined, 1),
      c('mask', 'Findings cite lsass and 0x1010', 25, 'findingsMention', ['lsass', '0x1010']),
      c('resp', 'Findings recommend credential reset/rotation', 20, 'findingsMention', ['reset', 'rotate', 'credential', 'powershell']),
    ],
  },
  'evtx-log-clear-1102': {
    hints: ['Query EventID == 1102 or detail contains "wevtutil".', 'Check exact timestamp pair (4688 followed by 1102).', 'State why central SIEM forwarding defeats local clearing.'],
    checks: [
      c('query', 'Queries 1102 or wevtutil', 30, 'inputUses', ['1102', 'wevtutil']),
      c('rows', 'Returns log-clear rows', 25, 'resultCountAtLeast', undefined, 1),
      c('who', 'Findings name a.rahman / WS-FIN-014 / 09:06', 25, 'findingsMention', ['a.rahman', 'ws-fin-014', '09:06']),
      c('ctrl', 'Findings recommend central forwarding', 20, 'findingsMention', ['forward', 'siem', 'wec', 'immutable', 'central']),
    ],
  },
  'dfir-evtx-jsonl-pipe': {
    hints: ['Pipe grep output into wc -l or sort/uniq.', 'Check both /cases/security.evtx.jsonl and /cases/memdump.vol.txt.', 'Report exact EventIDs and RWX line count.'],
    checks: [
      c('pipe', 'Uses pipe operator on EVTX/memory files', 30, 'inputUses', ['|']),
      c('files', 'Inspects security.evtx.jsonl or memdump.vol.txt', 25, 'inputUses', ['evtx', 'memdump']),
      c('rows', 'Runs multiple commands', 15, 'resultCountAtLeast', undefined, 2),
      c('findings', 'Findings report 1102 and RWX PIDs', 30, 'findingsMention', ['1102', '6201', '6390', 'rwx', 'page_execute_readwrite']),
    ],
  },
  'yara-pe-wildcard': {
    hints: ['Combine behavioral strings with filesize < 500000 or uint16(0) == 0x5A4D.', 'Ensure zero matches on benign documents.', 'Explain how padding/packing evades strict filesize checks.'],
    checks: [
      c('guard', 'Uses filesize, uint16, or hex wildcard', 30, 'inputUses', ['filesize', 'uint16', '??']),
      c('rows', 'Matches target file', 30, 'resultCountAtLeast', undefined, 1),
      c('file', 'Findings name matched file', 20, 'findingsMention', ['loader', 'upd', 'payload', 'bin']),
      c('evasion', 'Findings discuss evasion caveat', 20, 'findingsMention', ['evasion', 'pad', 'pack', 'rename', 'obfuscat']),
    ],
  },
  'yara-prefix-quantifier': {
    hints: ['Define $s1, $s2, $s3 and use "2 of ($s*)" in condition.', 'Check strings_matched column in output.', 'Explain why grouping beats matching one brittle string.'],
    checks: [
      c('quant', 'Uses prefix quantifier N of ($s*)', 35, 'inputUses', ['of ($']),
      c('rows', 'Matches target file', 25, 'resultCountAtLeast', undefined, 1),
      c('file', 'Findings name matched webshell', 20, 'findingsMention', ['php', 'webshell', 'shell']),
      c('why', 'Findings explain resilience vs collision', 20, 'findingsMention', ['resilien', 'rename', 'false positive', 'collision', 'brittle']),
    ],
  },
  'ad-dcsync-4662': {
    hints: ['Compare all EventID 4662 rows side by side.', 'Check which account is a real DC vs a service account.', 'Remember double krbtgt reset after suspected DCSync.'],
    checks: [
      c('query', 'Queries EventID 4662', 25, 'inputUses', ['4662']),
      c('rows', 'Returns DC and rogue replication rows', 25, 'resultCountAtLeast', undefined, 2),
      c('rogue', 'Findings name svc.sql_fin and 10.20.4.88', 25, 'findingsMention', ['svc.sql_fin', '10.20.4.88']),
      c('fix', 'Findings exclude DC-02$ and recommend krbtgt reset', 25, 'findingsMention', ['dc-02', 'krbtgt', 'acl', 'revoke']),
    ],
  },

  // ---------- CTI-401 ----------
  'misp-warninglist-fp': {
    hints: ['Filter misp | where warninglist != "none".', 'Watch for empty-file-hash and RFC1918 IPs marked toIds=true.', 'Explain what happens if a firewall blocks 8.8.8.8 or 10.20.4.31.'],
    checks: [
      c('query', 'Filters warninglist field', 30, 'inputUses', ['warninglist']),
      c('rows', 'Returns warninglist hits', 25, 'resultCountAtLeast', undefined, 3),
      c('iocs', 'Findings identify 8.8.8.8 or RFC1918', 25, 'findingsMention', ['8.8.8.8', '10.20.4.31', 'rfc1918', 'public-dns']),
      c('risk', 'Findings explain outage/FP policy fix', 20, 'findingsMention', ['outage', 'break', 'empty', 'policy', 'blocklist']),
    ],
  },
  'misp-decay-actionable': {
    hints: ['Combine warninglist=none, toIds=true, and | where decayScore > 70.', 'Count how many rows survive the decay threshold.', 'Note TLP:AMBER handling on the high-decay internal-ir attributes.'],
    checks: [
      c('query', 'Filters warninglist and decayScore', 30, 'inputUses', ['warninglist', 'decayscore']),
      c('rows', 'Returns actionable indicators', 25, 'resultCountAtLeast', undefined, 4),
      c('event', 'Findings name MISP-4018 or confirmed C2', 25, 'findingsMention', ['4018', '198.51.100.77', '6', 'six']),
      c('tlp', 'Findings cite TLP handling', 20, 'findingsMention', ['tlp:amber', 'amber']),
    ],
  },
  'misp-sanitization-tlp': {
    hints: ['Grep for rfc1918-private or 10.20.4.31 inside /cases/misp_feed.json — the private address itself is the leak, no tag says so.', 'Check its eventId and warninglist field.', 'Recommend a mandatory pre-publish sanitization check.'],
    checks: [
      c('query', 'Inspects misp_feed.json', 30, 'inputUses', ['misp_feed.json']),
      c('rows', 'Executes grep match', 20, 'resultCountAtLeast', undefined, 1),
      c('leak', 'Findings name 10.20.4.31 / MISP-4012', 25, 'findingsMention', ['10.20.4.31', '4012']),
      c('fix', 'Findings propose sanitization gate', 25, 'findingsMention', ['sanitiz', 'sanitis', 'qa', 'strip', 'rfc1918']),
    ],
  },
  'opencti-revoked-rumors': {
    hints: ['Run opencti | where revoked == "true".', 'Read source and confidence columns.', 'Explain why low-confidence rumors stay out of executive attribution.'],
    checks: [
      c('query', 'Filters revoked STIX objects', 30, 'inputUses', ['revoked']),
      c('rows', 'Returns both revoked objects', 25, 'resultCountAtLeast', undefined, 2),
      c('names', 'Findings name Unverified-APT-X or 192.0.2.200', 25, 'findingsMention', ['apt-x', '192.0.2.200', 'blog-rumor', 'oldscanner']),
      c('disc', 'Findings discuss uncertainty/attribution discipline', 20, 'findingsMention', ['uncertaint', 'attribut', 'rumor', 'evidence']),
    ],
  },
  'opencti-ttp-graph': {
    hints: ['Filter index=opencti stixType=intrusion-set relation=uses.', 'Copy all 4 ATT&CK technique IDs accurately.', 'Note why TTPs sit at the peak of the Pyramid of Pain.'],
    checks: [
      c('query', 'Queries intrusion-set uses edges', 30, 'inputUses', ['intrusion-set', 'uses']),
      c('rows', 'Returns 4 TTP edges', 25, 'resultCountAtLeast', undefined, 4),
      c('ttps', 'Findings name ATT&CK techniques', 25, 'findingsMention', ['t1566', 't1059', 't1218', 't1048']),
      c('pyr', 'Findings note Pyramid of Pain / TTP durability', 20, 'findingsMention', ['pyramid', 'ttp', 'hardest', 'cost', 'change']),
    ],
  },
  'opencti-infra-pivot': {
    hints: ['Query opencti | where name == "UpdLoader".', 'Record both source provenance strings.', 'Cross-check against revoked=false status.'],
    checks: [
      c('query', 'Pivots from UpdLoader', 30, 'inputUses', ['updloader']),
      c('rows', 'Returns infrastructure edges', 25, 'resultCountAtLeast', undefined, 2),
      c('infra', 'Findings name IP and domain', 25, 'findingsMention', ['198.51.100.77', 'tunnel.example.net']),
      c('src', 'Findings cite corroborating sources', 20, 'findingsMention', ['cape', 'zeek', 'sandbox']),
    ],
  },
  'cti-stix-vm-audit': {
    hints: ['Use grep -c on /cases/opencti_bundle.stix.json.', 'Hash the bundle with sha256sum for chain-of-custody.', 'State how TLP:AMBER restricts sharing.'],
    checks: [
      c('query', 'Audits opencti_bundle.stix.json', 35, 'inputUses', ['opencti_bundle.stix.json']),
      c('rows', 'Runs shell counts', 20, 'resultCountAtLeast', undefined, 1),
      c('tlp', 'Findings cite TLP:AMBER scoping', 25, 'findingsMention', ['tlp:amber', 'amber']),
      c('hash', 'Findings note hash/chain-of-custody', 20, 'findingsMention', ['sha256', 'hash', 'custody', 'integrity']),
    ],
  },
  'cti-diamond-model': {
    hints: ['Look up edges where name or target matches Q1-Finance-Lure.', 'Contrast 65% analyst assessment against 20% revoked blog rumor.', 'Name one intelligence collection gap to close next.'],
    checks: [
      c('query', 'Filters Q1-Finance-Lure', 30, 'inputUses', ['q1-finance-lure']),
      c('rows', 'Returns campaign edges', 25, 'resultCountAtLeast', undefined, 2),
      c('verts', 'Findings cite TEMP-FIN-09 and victim sector', 25, 'findingsMention', ['temp-fin-09', 'financial']),
      c('gap', 'Findings state calibrated confidence and gap', 20, 'findingsMention', ['65', '20', 'gap', 'collection']),
    ],
  },

  // ---------- SOC-101 ----------
  'evtx-logon-types': {
    hints: ['Filter EventID == 4624 or EventID == 4625.', 'Find the single logonType=10 success from 203.0.113.77.', 'Contrast it against scheduled svc.sccm / svc.etl logons.'],
    checks: [
      c('query', 'Filters 4624/4625', 30, 'inputUses', ['4624', '4625']),
      c('rows', 'Returns logon rows', 25, 'resultCountAtLeast', undefined, 5),
      c('hit', 'Findings name logonType 10 and svc.backup/203.0.113.77', 25, 'findingsMention', ['10', 'svc.backup', '203.0.113.77']),
      c('benign', 'Findings distinguish benign service logons', 20, 'findingsMention', ['sccm', 'etl', 'benign', 'scheduled']),
    ],
  },
  'eml-auth-alignment': {
    hints: ['Run eml | where dmarc == "fail".', 'Note which row carries invoice.docm vs QR code vs wire fraud.', 'Explain why vendor-news and github are clean.'],
    checks: [
      c('query', 'Filters dmarc == fail', 30, 'inputUses', ['dmarc', 'fail']),
      c('rows', 'Returns failing messages', 25, 'resultCountAtLeast', undefined, 3),
      c('lure', 'Findings name invoice.docm', 25, 'findingsMention', ['invoice.docm']),
      c('align', 'Findings explain return-path/alignment mismatch', 20, 'findingsMention', ['return-path', 'mismatch', 'dkim', 'spf', 'alignment']),
    ],
  },
  'eml-bec-replyto': {
    hints: ['Compare from vs replyTo on every dmarc=fail message.', 'Spot the wire approval thread redirecting to quickmail.example.', 'State out-of-band verification before any transfer.'],
    checks: [
      c('query', 'Queries eml dataset', 25, 'inputUses', ['eml']),
      c('rows', 'Returns rows with replyTo', 25, 'resultCountAtLeast', undefined, 1),
      c('bec', 'Findings name cfo-office and quickmail.example', 25, 'findingsMention', ['cfo-office', 'quickmail.example']),
      c('oob', 'Findings recommend out-of-band verification', 25, 'findingsMention', ['out-of-band', 'verify', 'call', 'finance', 'wire']),
    ],
  },
  'eml-raw-header-shell': {
    hints: ['Use cat /cases/phish.eml and grep for Authentication-Results.', 'Record the X-Attachment sha256 without opening the file.', 'Flag Reply-To settlements@quick-pay.example divergence.'],
    checks: [
      c('query', 'Inspects /cases/phish.eml', 30, 'inputUses', ['phish.eml']),
      c('rows', 'Runs shell commands', 20, 'resultCountAtLeast', undefined, 1),
      c('ip', 'Findings name sending IP and Reply-To', 25, 'findingsMention', ['198.51.100.77', 'quick-pay.example']),
      c('hash', 'Findings cite DMARC fail and SHA-256', 25, 'findingsMention', ['dmarc', '9f2ca41b', 'invoice.docm']),
    ],
  },
  'evtx-benign-noise-fp': {
    hints: ['Aggregate with | stats count by EventID | sort -count.', 'Inspect WS-ENG-009 (4688) and APP-03 (7045).', 'Note how a change ticket validates benign-TP noise.'],
    checks: [
      c('query', 'Aggregates EventIDs', 30, 'inputUses', ['stats', 'eventid']),
      c('rows', 'Returns summary rows', 25, 'resultCountAtLeast', undefined, 3),
      c('benign', 'Findings name build.ps1 and CrowdAgentUpdate', 25, 'findingsMention', ['build.ps1', 'crowdagentupdate', '7045']),
      c('ticket', 'Findings mention change-ticket check', 20, 'findingsMention', ['change', 'ticket', 'approved', 'benign']),
    ],
  },
  'shell-piped-ioc-triage': {
    hints: ['Pipe grep failure /cases/auth.log | wc -l.', 'Hash /cases/iocs.txt using sha256sum.', 'Record the exact count and targeted account.'],
    checks: [
      c('pipe', 'Uses pipe and sha256sum', 35, 'inputUses', ['|', 'sha256sum']),
      c('rows', 'Executes commands', 20, 'resultCountAtLeast', undefined, 2),
      c('count', 'Findings report failure count', 25, 'findingsMention', ['3', 'three', 'svc.backup']),
      c('hash', 'Findings cite IOC hash/integrity', 20, 'findingsMention', ['hash', 'sha256', 'iocs.txt']),
    ],
  },

  // ---------- SOC-201 ----------
  'eml-qr-html-smuggling': {
    hints: ['Run eml | where attachment != "none".', 'Notice invoice_2027.html passed SPF, DKIM, and DMARC!', 'Distinguish benign PDFs/ICS from risky payloads.'],
    checks: [
      c('query', 'Filters attachment field', 30, 'inputUses', ['attachment']),
      c('rows', 'Returns attachment rows', 25, 'resultCountAtLeast', undefined, 4),
      c('risk', 'Findings name HTML smuggling and QR PNG', 25, 'findingsMention', ['invoice_2027.html', 'voicemail_qr.png', 'html', 'qr']),
      c('auth', 'Findings explain why auth-pass is not safe', 20, 'findingsMention', ['spf', 'dkim', 'dmarc', 'pass', 'quarantine']),
    ],
  },
  'evtx-persistence-4698': {
    hints: ['Query SecurityEvent | where EventID == 4698 or EventID == 11.', 'Correlate TaskName with the DLL written one minute earlier.', 'List eradication in safe order: isolate, remove task, remove DLL, rotate creds.'],
    checks: [
      c('query', 'Queries 4698 and 11', 30, 'inputUses', ['4698']),
      c('rows', 'Returns persistence/drop rows', 25, 'resultCountAtLeast', undefined, 2),
      c('task', 'Findings name OfficeTelemetrySync and upd.dll', 25, 'findingsMention', ['officetelemetrysync', 'upd.dll']),
      c('erad', 'Findings state eradication sequence', 20, 'findingsMention', ['isolate', 'remove', 'delete', 'reset', 'rotate']),
    ],
  },
  'ad-kerberoast-4769': {
    hints: ['Run index=ad EventID=4769 encType=0x17 | stats count by account.', 'Compare 0x17 count against routine 0x12 AES256 tickets.', 'Recommend gMSA / strong 25+ char SPN passwords and AES enforcement.'],
    checks: [
      c('query', 'Filters 4769 RC4 (0x17)', 30, 'inputUses', ['4769', '0x17']),
      c('rows', 'Returns summary row', 20, 'resultCountAtLeast', undefined, 1),
      c('acct', 'Findings name j.mensah and 6 tickets / MSSQLSvc', 25, 'findingsMention', ['j.mensah', 'mssqlsvc']),
      c('fix', 'Findings recommend gMSA/AES/rotation', 25, 'findingsMention', ['gmsa', 'aes', 'rotate', 'password']),
    ],
  },
  'ad-adcs-esc1': {
    hints: ['Query ad | where EventID == 4887 or EventID == 4768.', 'Notice j.mensah obtained a certificate with SAN=upn:da.admin@corp.example.', 'Remember to revoke the certificate and disable the SAN flag.'],
    checks: [
      c('query', 'Filters 4887', 30, 'inputUses', ['4887']),
      c('rows', 'Returns cert/PKINIT row', 20, 'resultCountAtLeast', undefined, 1),
      c('san', 'Findings name da.admin and CorpUserAuth-Legacy', 25, 'findingsMention', ['da.admin', 'corpuserauth-legacy', 'enrollee_supplies_subject']),
      c('fix', 'Findings recommend revoke/CRL/template fix', 25, 'findingsMention', ['revoke', 'crl', 'template', 'disable']),
    ],
  },
  'vol-cmdline-triage': {
    hints: ['Run index=memory protection=PAGE_EXECUTE_READWRITE | table plugin pid ppid name path.', 'Order PIDs by PPID lineage from WINWORD.EXE.', 'Justify L3 escalation based on RWX injection + external C2.'],
    checks: [
      c('query', 'Filters on RWX protection evidence', 30, 'inputUses', ['page_execute_readwrite', 'protection']),
      c('rows', 'Returns anomalous rows', 25, 'resultCountAtLeast', undefined, 4),
      c('chain', 'Findings map PIDs 5120/6124/6201/6390', 25, 'findingsMention', ['5120', '6124', '6201', '6390']),
      c('esc', 'Findings justify L3 escalation', 20, 'findingsMention', ['l3', 'level 3', 'escalat', 'dfir']),
    ],
  },
  'ad-shell-audit-pipe': {
    hints: ['Count 0x17 rows with grep -c 0x17 /cases/ad_audit.log.', 'Pull EventID 5136 to identify the altered GPO.', 'Verify all attacker events share src=10.20.4.88.'],
    checks: [
      c('query', 'Inspects ad_audit.log', 30, 'inputUses', ['ad_audit.log']),
      c('rows', 'Executes shell commands', 20, 'resultCountAtLeast', undefined, 2),
      c('ip', 'Findings report 10.20.4.88 and 0x17 count', 25, 'findingsMention', ['10.20.4.88', '6', 'six']),
      c('gpo', 'Findings name Default Domain Policy / 5136', 25, 'findingsMention', ['default domain policy', '31b2f340', '5136']),
    ],
  },

  // ---------- CLOUD-401 ----------
  'sentinel-connector-lag': {
    hints: ['Run pipeline | where kind == "connector" and status != "healthy".', 'Copy lagMin values and root-cause notes.', 'Explain why silent feeds mimic a quiet queue.'],
    checks: [
      c('query', 'Filters unhealthy connectors', 30, 'inputUses', ['connector']),
      c('rows', 'Returns 3 unhealthy connectors', 25, 'resultCountAtLeast', undefined, 3),
      c('names', 'Findings name OfficeActivity/SecurityEvent-DC/CloudTrail', 25, 'findingsMention', ['officeactivity', 'securityevent-dc', 'cloudtrail-prod']),
      c('fn', 'Findings explain false-negative blind spot', 20, 'findingsMention', ['false negative', 'blind', 'quiet', '47', '195', '310']),
    ],
  },
  'cloud-trail-blindspot': {
    hints: ['Run index=pipeline component=CloudTrail-Prod.', 'Note epsPerMin=0 and note field explaining ExternalId mismatch.', 'Propose alerting on lagMin > 15m.'],
    checks: [
      c('query', 'Queries CloudTrail-Prod', 30, 'inputUses', ['cloudtrail']),
      c('rows', 'Returns silent connector row', 20, 'resultCountAtLeast', undefined, 1),
      c('lag', 'Findings report 310 min lag and ExternalId', 25, 'findingsMention', ['310', 'externalid']),
      c('fix', 'Findings recommend IAM trust fix', 25, 'findingsMention', ['iam', 'role', 'trust', 'assume']),
    ],
  },
  'cloud-ad-gpo-hybrid': {
    hints: ['Run ad | where EventID == 5136.', 'Verify whether 10.20.4.88 is a Tier-0 PAW.', 'Explain how on-prem DA control compromises hybrid cloud identity.'],
    checks: [
      c('query', 'Filters EventID 5136', 30, 'inputUses', ['5136']),
      c('rows', 'Returns GPO row', 20, 'resultCountAtLeast', undefined, 1),
      c('gpo', 'Findings name GPO GUID / 10.20.4.88', 25, 'findingsMention', ['31b2f340', 'gpcmachineextensionnames', '10.20.4.88']),
      c('hyb', 'Findings note PAW / Entra Connect hybrid risk', 25, 'findingsMention', ['paw', 'entra connect', 'hybrid', 'sync', 'tier-0']),
    ],
  },
  'cloud-evtx-spray-kql': {
    hints: ['Run SecurityEvent | where EventID == 4625 | summarize count() by user.', 'Verify the subsequent EventID 4624 success from 203.0.113.77.', 'Propose a sliding-window failure-then-success rule.'],
    checks: [
      c('query', 'Uses 4625 and summarize', 30, 'inputUses', ['4625', 'summarize']),
      c('rows', 'Returns aggregated rows', 25, 'resultCountAtLeast', undefined, 2),
      c('acct', 'Findings name svc.backup and 203.0.113.77', 25, 'findingsMention', ['svc.backup', '203.0.113.77']),
      c('rule', 'Findings propose analytic rule threshold', 20, 'findingsMention', ['4624', 'threshold', 'window', 'rule']),
    ],
  },
  'cloud-schema-drift': {
    hints: ['Grep schema-drift in /cases/pipeline_ci.log.', 'Copy old and new column names accurately.', 'Explain adding automated KQL schema validation to CI.'],
    checks: [
      c('query', 'Searches pipeline_ci.log', 30, 'inputUses', ['pipeline_ci.log']),
      c('rows', 'Returns failure line', 20, 'resultCountAtLeast', undefined, 1),
      c('col', 'Findings name UserIpAddress and IPAddress', 30, 'findingsMention', ['useripaddress', 'ipaddress']),
      c('ci', 'Findings propose CI schema guard', 20, 'findingsMention', ['ci', 'schema', 'validate', 'test']),
    ],
  },

  // ---------- NET-401 ----------
  'net-pcap-txt-tunnel': {
    hints: ['Run grep TXT /cases/capture.pcap.txt.', 'Compare frame length against portal.corp.example (68 bytes).', 'Note the hex-encoded subdomain label.'],
    checks: [
      c('query', 'Filters TXT in capture.pcap.txt', 30, 'inputUses', ['capture.pcap.txt']),
      c('rows', 'Returns matching frames', 20, 'resultCountAtLeast', undefined, 1),
      c('ioc', 'Findings name 10.20.4.31 and tunnel.example.net', 25, 'findingsMention', ['10.20.4.31', 'tunnel.example.net']),
      c('len', 'Findings cite frame lengths or hex encoding', 25, 'findingsMention', ['244', '248', 'hex']),
    ],
  },
  'net-tls-ja4-sni': {
    hints: ['Grep proto=TLS /cases/capture.pcap.txt.', 'Compare the two ja4 hashes and SNIs.', 'Explain why JA4 fingerprints clients without TLS inspection.'],
    checks: [
      c('query', 'Filters TLS in capture.pcap.txt', 30, 'inputUses', ['capture.pcap.txt']),
      c('rows', 'Returns TLS frames', 20, 'resultCountAtLeast', undefined, 1),
      c('sni', 'Findings name cdn-sync.example / JA4 / IP', 25, 'findingsMention', ['cdn-sync.example', 't13d1516h2', '198.51.100.77']),
      c('why', 'Findings explain metadata fingerprinting without decryption', 25, 'findingsMention', ['decrypt', 'metadata', 'fingerprint', 'ja4']),
    ],
  },
  'net-curl-ua-exfil': {
    hints: ['Grep POST /cases/capture.pcap.txt.', 'Note uri, user-agent, and frame length.', 'Recommend proxy egress policy blocking raw curl POSTs.'],
    checks: [
      c('query', 'Filters POST in capture.pcap.txt', 30, 'inputUses', ['capture.pcap.txt']),
      c('rows', 'Returns POST frame', 20, 'resultCountAtLeast', undefined, 1),
      c('ioc', 'Findings name 198.51.100.77, /upload, curl', 25, 'findingsMention', ['198.51.100.77', '/upload', 'curl']),
      c('ctrl', 'Findings recommend proxy/egress block', 25, 'findingsMention', ['egress', 'block', 'proxy', 'firewall']),
    ],
  },
  'net-evtx-sysmon3': {
    hints: ['Run SecurityEvent | where EventID == 3.', 'Tie rundll32.exe back to the memory dump PID 6201.', 'Correlate destination IP with capture.pcap.txt.'],
    checks: [
      c('query', 'Filters EventID 3', 30, 'inputUses', ['3']),
      c('rows', 'Returns socket row', 20, 'resultCountAtLeast', undefined, 1),
      c('bin', 'Findings name rundll32.exe and 198.51.100.77', 30, 'findingsMention', ['rundll32', '198.51.100.77']),
      c('port', 'Findings tie port 443 / PCAP channel', 20, 'findingsMention', ['443', 'pcap', 'channel']),
    ],
  },

  // ---------- DET-401 ----------
  'det-pipeline-ci-gate': {
    hints: ['Run pipeline | where kind == "rule-ci" and status == "fail".', 'Quote exact fpHits from the CI table.', 'Give concrete tuning predicates (length/entropy/build exclusion).'],
    checks: [
      c('query', 'Filters failing rule-ci checks', 30, 'inputUses', ['rule-ci', 'fail']),
      c('rows', 'Returns failing CI checks', 25, 'resultCountAtLeast', undefined, 3),
      c('rules', 'Findings name sigma-ps-all / sigma-dns-any / FP counts', 25, 'findingsMention', ['sigma-ps-all', 'sigma-dns-any', '42', '810']),
      c('fix', 'Findings propose tuning filters', 20, 'findingsMention', ['entropy', 'length', 'build.ps1', 'exclude', 'filter']),
    ],
  },
  'det-pipeline-pass-audit': {
    hints: ['Filter index=pipeline kind=rule-ci status=pass.', 'Note tpHits=1 and fpHits=0 on each passing rule.', 'Explain why automated fixture tests catch regressions early.'],
    checks: [
      c('query', 'Queries passing rule-ci checks', 30, 'inputUses', ['rule-ci', 'pass']),
      c('rows', 'Returns 3 passing rules', 25, 'resultCountAtLeast', undefined, 3),
      c('rules', 'Findings list passing rules', 25, 'findingsMention', ['sigma-enc-ps', 'sigma-certutil', 'sigma-adcs-esc1']),
      c('cadence', 'Findings explain fixtures / drift cadence', 20, 'findingsMention', ['fixture', 'drift', 'regression', 'quarter', 'cadence']),
    ],
  },
  'det-sigma-adcs-esc1': {
    hints: ['Write selection matching right|contains: "ENROLLEE_SUPPLIES_SUBJECT".', 'Try the Sigma -> SPL / KQL transpiler button right below.', 'Note legitimate PKI templates vs enrollee-supplied SANs.'],
    checks: [
      c('query', 'Matches ENROLLEE_SUPPLIES_SUBJECT', 35, 'inputUses', ['enrollee_supplies_subject']),
      c('rows', 'Matches target 4887 event', 25, 'resultCountAtLeast', undefined, 1),
      c('who', 'Findings name j.mensah / CorpUserAuth-Legacy', 20, 'findingsMention', ['j.mensah', 'corpuserauth-legacy', '4887']),
      c('fp', 'Findings note template/SAN hardening', 20, 'findingsMention', ['san', 'template', 'false positive', 'kql', 'spl']),
    ],
  },
  'det-sigma-log-clear': {
    hints: ['Author selection matching detail|contains: "wevtutil".', 'Verify benign build.ps1 does not match.', 'Pair with EventID 1102 so PowerShell Clear-EventLog is also caught.'],
    checks: [
      c('query', 'Matches wevtutil inside detail', 35, 'inputUses', ['wevtutil']),
      c('rows', 'Matches log-clear event', 25, 'resultCountAtLeast', undefined, 1),
      c('who', 'Findings name a.rahman / WS-FIN-014', 20, 'findingsMention', ['ws-fin-014', 'a.rahman']),
      c('ev', 'Findings name bypass and EventID 1102', 20, 'findingsMention', ['1102', 'clear-eventlog', 'powershell', 'bypass']),
    ],
  },
}
