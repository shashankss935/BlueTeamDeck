# Task 4 — evidence.ts DLP/insider branch: parse facts from rawLog instead of fabricating
import sys

P = '/home/z/my-project/src/lib/soc/shared/evidence.ts'
src = open(P, encoding='utf-8').read()

R = []

# 1) insert rawLog parsers after isInsider
R.append((
"    const isInsider = key === 'insider-usb' || key === 'insider-privilege'\n    network = {",
"""    const isInsider = key === 'insider-usb' || key === 'insider-privilege'
    // v68: numeric/factual values parsed from the alert rawLog (same pattern as the
    // bytes_out=/bytes_in= bo/bi parse in the network branch) instead of fresh draws.
    const rawBytes = parseInt(/"bytes":\\s*(\\d+)/.exec(a.rawLog)?.[1] ?? '0', 10) // data-exfil / insider-usb
    const gbBytes = parseInt(/"bytes":\\s*"(\\d+)GB"/.exec(a.rawLog)?.[1] ?? '0', 10) // backup-exfil-lookalike
    const volGb = parseInt(/volume=(\\d+)GB/.exec(a.rawLog)?.[1] ?? '0', 10) // mass-download
    const movedMb = rawBytes > 0 ? Math.round(rawBytes / 1_000_000) : (gbBytes > 0 ? gbBytes : volGb) * 1000
    const movedLabel = movedMb > 0 ? `${movedMb} MB` : 'volume not stated in log'
    const backupJob = /"job":"BACKUP-(\\d+)"/.exec(a.rawLog)?.[1]
    const baselineMultiple = /baseline_multiple[\":=]+(\\d+)/.exec(a.rawLog)?.[1]
    const selfMember = /member=\"([^\"]+)\"/.exec(a.rawLog)?.[1] ?? u
    const dlpClasses = /\"(?:dlp_)?classifiers\":\\[([^\\]]*)\\]/.exec(a.rawLog)?.[1]
      ?.split(',').map((c) => c.replace(/\"/g, '').trim()).filter(Boolean).join(', ')
    const contentLabel = dlpClasses || /class=(\\w+)/.exec(a.rawLog)?.[1] || 'DLP-flagged sensitive content'
    network = {"""))

# 2) backup connection info — parse GB volume + job id from rawLog
R.append((
"info: '128 GB to internal backup vault — job BACKUP-' + rr(100, 999) + ' OK', verdict: 'benign — sanctioned vault' }]",
"info: `${gbBytes > 0 ? `${gbBytes} GB` : 'bulk volume'} to internal backup vault — job BACKUP-${backupJob ?? 'n/a'} OK`, verdict: 'benign — sanctioned vault' }]"))

# 3) exfil connection info — parsed MB
R.append((
"info: `${rr(200, 900)} MB ${isInsider ? 'to personal cloud drive' : 'outbound — no business justification on file'}`, verdict: 'suspected exfil channel' }],",
"info: `${movedLabel} ${isInsider ? 'to personal cloud drive' : 'outbound — no business justification on file'}`, verdict: 'suspected exfil channel' }],"))

# 4) insider-privilege process tree — parsed member instead of hardcoded 'npatel'
R.append((
"{ pid: '5120', name: 'powershell.exe', cmd: 'Add-ADGroupMember -Identity \"Domain Admins\" -Members npatel', user: u, note: 'self-granted Domain Admin — outside change process' },",
"{ pid: '5120', name: 'powershell.exe', cmd: `Add-ADGroupMember -Identity \"Domain Admins\" -Members ${selfMember}`, user: u, note: 'self-granted Domain Admin — outside change process' },"))

# 5) robocopy note — derived GB
R.append((
"note: '12.4 GB copied to USB volume — DLP flagged' },",
"note: `${movedMb > 0 ? `${(movedMb / 1000).toFixed(1)} GB` : 'data volume'} copied to USB volume — DLP flagged` },"))

# 6) files verdict — parsed classifiers + derived GB
R.append((
"files: [{ path: 'E:\\\\PersonalBackup\\\\Finance\\\\', sha256: '—', verdict: 'sensitive: payroll, M&A drafts (classification: CONFIDENTIAL)', action: 'DLP blocked further copies; 12.4 GB already moved' }],",
"files: [{ path: 'E:\\\\PersonalBackup\\\\Finance\\\\', sha256: '—', verdict: `sensitive: ${contentLabel}`, action: `DLP blocked further copies; ${movedMb > 0 ? `${(movedMb / 1000).toFixed(1)} GB` : 'data volume'} already moved` }],"))

# 7) DLP-8810 event — parsed content + MB
R.append((
"ev('DLP-8810', 600, createdAt, 'DLP rule match', `${isInsider ? 'USB mass-copy' : 'Cloud upload'} of CONFIDENTIAL data by ${u}: ${rr(200, 900)} MB. Policy: DATA-EXFIL-VOL. Action: ${isInsider ? 'block + alert' : 'alert only (monitor mode)'}.`),",
"ev('DLP-8810', 600, createdAt, 'DLP rule match', `${isInsider ? 'USB mass-copy' : 'Cloud upload'} of ${contentLabel} by ${u}: ${movedLabel}. Policy: DATA-EXFIL-VOL. Action: ${isInsider ? 'block + alert' : 'alert only (monitor mode)'}.`),"))

# 8) UEBA event — parsed baseline multiple instead of invented sigma
R.append((
"ev('UEBA-2210', 540, createdAt, 'UEBA anomaly', isInsider ? 'User activity 8.2σ above personal baseline; HR notice-period flag active (via SOC manager channel).' : 'Volume 6.1σ above host baseline; destination has no business record.'),",
"ev('UEBA-2210', 540, createdAt, 'UEBA anomaly', isInsider ? 'User activity above personal baseline; HR notice-period flag active (via SOC manager channel).' : `Volume ${baselineMultiple ? `${baselineMultiple}x` : ''} above host baseline; destination has no business record.`),"))

# 9) DIR-4728 event — parsed member instead of 'npatel'
R.append((
"...(key === 'insider-privilege' ? [ev('DIR-4728', 520, createdAt, 'AD group membership change', 'npatel added to Domain Admins by npatel (self-service — no change ticket CHG-* found)')] : []),",
"...(key === 'insider-privilege' ? [ev('DIR-4728', 520, createdAt, 'AD group membership change', `${selfMember} added to Domain Admins by ${selfMember} (self-service — no change ticket CHG-* found)`)] : []),"))

# 10) attack timeline — derived GB instead of '12.4 GB'
R.append((
"tl(900, createdAt, 'insider', 'Bulk data staged', isInsider ? '12.4 GB to USB' : 'Archive created on disk'),",
"tl(900, createdAt, 'insider', 'Bulk data staged', isInsider ? `${movedMb > 0 ? `${(movedMb / 1000).toFixed(1)} GB` : 'data volume'} to USB` : 'Archive created on disk'),"))

fail = 0
for i, (old, new) in enumerate(R):
    n = src.count(old)
    if n != 1:
        print(f'FAIL #{i}: matches={n} for: {old[:90]!r}')
        fail += 1
        continue
    src = src.replace(old, new)

if fail:
    print(f'{fail} FAILED — file NOT written')
    sys.exit(1)
open(P, 'w', encoding='utf-8').write(src)
print(f'OK: {len(R)} replacements applied to evidence.ts')
