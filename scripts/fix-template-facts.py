# Task 1 (templates.ts) + Task 2 (version bump) — exact-string replacements, each must match exactly once
import sys

P = '/home/z/my-project/src/lib/soc/shared/templates.ts'
src = open(P, encoding='utf-8').read()

R = []  # (old, new)

# ---- Task 2: version bump ----
R.append(("export const TEMPLATE_VERSION = '2026-11-14.1'", "export const TEMPLATE_VERSION = '2026-11-14.2'"))

# ---- phishing-attachment: dom(ctx) x2 ----
R.append(("      const recipientCount = rr(3, 18) // single source of truth: description + raw log must agree\n      return {",
          "      const recipientCount = rr(3, 18) // single source of truth: description + raw log must agree\n      const attackerDomain = dom(ctx)\n      return {"))
R.append(('from="IT-Helpdesk <it-helpdesk@${dom(ctx)}>" recipients=${recipientCount}',
          'from="IT-Helpdesk <it-helpdesk@${attackerDomain}>" recipients=${recipientCount}'))
R.append(('c2_url="hxxp://${dom(ctx)}/gate.php"', 'c2_url="hxxp://${attackerDomain}/gate.php"'))

# ---- impossible-travel: user(ctx) x3 ----
R.append(("      const gapMin = 10 // prior sign-in is logTs(600) → exactly 10 minutes\n      const extIp = ext(ctx)\n      return {",
          "      const gapMin = 10 // prior sign-in is logTs(600) → exactly 10 minutes\n      const extIp = ext(ctx)\n      const victimUser = user(ctx)\n      return {"))
R.append(('Privileged account ${user(ctx)} authenticated successfully', 'Privileged account ${victimUser} authenticated successfully'))
R.append(("hostname: 'azure-ad / SSO', username: user(ctx),\n      rawLog: `{\"ts\":\"${logTs(2)}\",\"event\":\"sign_in_success\",\"user\":\"${user(ctx)}\"",
          "hostname: 'azure-ad / SSO', username: victimUser,\n      rawLog: `{\"ts\":\"${logTs(2)}\",\"event\":\"sign_in_success\",\"user\":\"${victimUser}\""))

# ---- fw-exfil-volume: ext x3, int x2, wkst x2 ----
R.append(("      const bytesIn = rr(28_000_000, 64_000_000) // 28-64 MB — massive outbound skew\n      return {",
          "      const bytesIn = rr(28_000_000, 64_000_000) // 28-64 MB — massive outbound skew\n      const extIp = ext(ctx)\n      const intIp = int(ctx)\n      const victimHost = wkst(ctx)\n      return {"))
R.append(('flagged ${wkst(ctx)} sending ${(bytesOut / 1_000_000_000).toFixed(1)} GB outbound to ${ext(ctx)}',
          'flagged ${victimHost} sending ${(bytesOut / 1_000_000_000).toFixed(1)} GB outbound to ${extIp}'))
R.append(("      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 8443, protocol: 'TCP',\n      hostname: wkst(ctx), username: user(ctx),",
          "      srcIP: intIp, dstIP: extIp, srcPort: eport(), dstPort: 8443, protocol: 'TCP',\n      hostname: victimHost, username: user(ctx),"))
R.append(('src=${int(ctx)} dst=${ext(ctx)}:8443 proto=tcp', 'src=${intIp} dst=${extIp}:8443 proto=tcp'))

# ---- ti-domain-hit: int x2, wkst x2, user x2 ----
R.append(("      const d = dom(ctx)\n      return {\n      type: 'C2 Communication', source: 'Web Proxy', severity: 'High',",
          "      const d = dom(ctx)\n      const intIp = int(ctx)\n      const victimHost = wkst(ctx)\n      const victimUser = user(ctx)\n      return {\n      type: 'C2 Communication', source: 'Web Proxy', severity: 'High',"))
R.append(('Proxy telemetry shows ${wkst(ctx)} resolving', 'Proxy telemetry shows ${victimHost} resolving'))
R.append(("      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(2)} proxy src=${int(ctx)} user=${user(ctx)}",
          "      srcIP: intIp, dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: victimHost, username: victimUser,\n      rawLog: `ts=${logTs(2)} proxy src=${intIp} user=${victimUser}"))

# ---- cryptojacking: wkst x3, user x3, rr(3,9) desc+rawLog ----
R.append(("      const poolPort = pick([3333, 4444, 14444])\n      const c2Ip = ext(ctx)\n      return {",
          "      const poolPort = pick([3333, 4444, 14444])\n      const c2Ip = ext(ctx)\n      const victimHost = wkst(ctx)\n      const victimUser = user(ctx)\n      const durationH = rr(3, 9)\n      return {"))
R.append(('Helpdesk ticket escalated: ${user(ctx)} reported ${wkst(ctx)} "extremely slow". EDR telemetry shows a sustained 94-99% CPU load for ${rr(3, 9)} hours',
          'Helpdesk ticket escalated: ${victimUser} reported ${victimHost} "extremely slow". EDR telemetry shows a sustained 94-99% CPU load for ${durationH} hours'))
R.append(("      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(5)} edr host=${wkst(ctx)} event=perf_anomaly cpu_avg=97 cpu_peak=99 duration_h=${rr(3, 9)}",
          "      hostname: victimHost, username: victimUser,\n      rawLog: `ts=${logTs(5)} edr host=${victimHost} event=perf_anomaly cpu_avg=97 cpu_peak=99 duration_h=${durationH}"))
R.append((r'path="C:\\Users\\${user(ctx)}\\AppData', r'path="C:\\Users\\${victimUser}\\AppData'))

# ---- dga-callback: ext x2, int x2, wkst x2, rr x3 ----
R.append(("      const dga = `${hex(10)}.com`\n      return {",
          "      const dga = `${hex(10)}.com`\n      const extIp = ext(ctx)\n      const intIp = int(ctx)\n      const victimHost = wkst(ctx)\n      const queryCount = rr(280, 520)\n      const windowMin = rr(12, 25)\n      const nxdomainPct = rr(88, 97)\n      return {"))
R.append(('Resolver analytics flagged ${wkst(ctx)} issuing ${rr(280, 520)} DNS queries in ${rr(12, 25)} minutes — ${rr(88, 97)}% returned NXDOMAIN',
          'Resolver analytics flagged ${victimHost} issuing ${queryCount} DNS queries in ${windowMin} minutes — ${nxdomainPct}% returned NXDOMAIN'))
R.append(('one resolution succeeding to ${ext(ctx)}', 'one resolution succeeding to ${extIp}'))
R.append(("      srcIP: int(ctx), dstIP: '10.0.1.1', srcPort: eport(), dstPort: 53, protocol: 'UDP',\n      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(3)} dns src=${int(ctx)} qname=\"${dga}\" qtype=A rcode=NXDOMAIN | total_queries=${rr(280, 520)} window_min=${rr(12, 25)} nxdomain_pct=${rr(88, 97)} entropy=4.9 tlds_seen=[com,net,top,xyz,biz] resolved=\"${dga} → ${ext(ctx)} (fresh registration)\"",
          "      srcIP: intIp, dstIP: '10.0.1.1', srcPort: eport(), dstPort: 53, protocol: 'UDP',\n      hostname: victimHost, username: user(ctx),\n      rawLog: `ts=${logTs(3)} dns src=${intIp} qname=\"${dga}\" qtype=A rcode=NXDOMAIN | total_queries=${queryCount} window_min=${windowMin} nxdomain_pct=${nxdomainPct} entropy=4.9 tlds_seen=[com,net,top,xyz,biz] resolved=\"${dga} → ${extIp} (fresh registration)\""))

# ---- vpn-takeover: ext x2, int x2, user x3, rr(9,16), rr(3,6) ----
R.append(("      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])\n      return {\n      type: 'Account Compromise', source: 'VPN Gateway', severity: 'High',",
          "      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])\n      const extIp = ext(ctx)\n      const intIp = int(ctx)\n      const victimUser = user(ctx)\n      const failCount = rr(9, 16)\n      const windowMin = rr(3, 6)\n      return {\n      type: 'Account Compromise', source: 'VPN Gateway', severity: 'High',"))
R.append(('VPN gateway logged ${rr(9, 16)} failed authentication attempts for ${user(ctx)} within ${rr(3, 6)} minutes',
          'VPN gateway logged ${failCount} failed authentication attempts for ${victimUser} within ${windowMin} minutes'))
R.append(("      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',\n      hostname: 'vpn-gateway', username: user(ctx),\n      rawLog: `ts=${logTs(4)} vpngw event=tunnel_auth user=\"${user(ctx)}\" attempts_failed=${rr(9, 16)} window_min=${rr(3, 6)} result=SUCCESS src=${ext(ctx)} geo=\"${geo}\" asn=\"AS9009 M247 (anonymizer)\" mfa=NOT_ENFORCED(profile:legacy-split-tunnel) assigned_ip=${int(ctx)}",
          "      srcIP: extIp, dstIP: intIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',\n      hostname: 'vpn-gateway', username: victimUser,\n      rawLog: `ts=${logTs(4)} vpngw event=tunnel_auth user=\"${victimUser}\" attempts_failed=${failCount} window_min=${windowMin} result=SUCCESS src=${extIp} geo=\"${geo}\" asn=\"AS9009 M247 (anonymizer)\" mfa=NOT_ENFORCED(profile:legacy-split-tunnel) assigned_ip=${intIp}"))

# ---- ti-ip-match: int x2, host x2, rr(3,40) ----
R.append(("      const dstPort = pick([80, 443, 8080])\n      const c2Ip = ext(ctx)\n      return {",
          "      const dstPort = pick([80, 443, 8080])\n      const c2Ip = ext(ctx)\n      const intIp = int(ctx)\n      const victimHost = host(ctx)\n      const listedDaysAgo = rr(3, 40)\n      return {"))
R.append(('sustained outbound traffic from ${host(ctx)} to ${c2Ip} — listed by EmergingThreats as known C2 infrastructure (first listed ${rr(3, 40)} days ago',
          'sustained outbound traffic from ${victimHost} to ${c2Ip} — listed by EmergingThreats as known C2 infrastructure (first listed ${listedDaysAgo} days ago'))
R.append(("      srcIP: int(ctx), dstIP: c2Ip, srcPort: eport(), dstPort, protocol: 'TCP',\n      hostname: host(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(2)} ndr ti_match src=${int(ctx)}",
          "      srcIP: intIp, dstIP: c2Ip, srcPort: eport(), dstPort, protocol: 'TCP',\n      hostname: victimHost, username: user(ctx),\n      rawLog: `ts=${logTs(2)} ndr ti_match src=${intIp}"))
R.append(('last_listed="${rr(3, 40)}d ago"', 'last_listed="${listedDaysAgo}d ago"'))

# ---- phish-campaign: user x2, rr(28,40) x3 fields, rr(3,7) ----
R.append(("      const d = dom(ctx)\n      return {\n      type: 'Phishing', source: 'Email Gateway', severity: 'High',",
          "      const d = dom(ctx)\n      const recipientCount = rr(28, 40)\n      const clickCount = rr(3, 7)\n      const victimUser = user(ctx)\n      return {\n      type: 'Phishing', source: 'Email Gateway', severity: 'High',"))
R.append(('title: `Phishing campaign blast radius — ${rr(28, 40)} recipients', 'title: `Phishing campaign blast radius — ${recipientCount} recipients'))
R.append(('delivered to ${rr(28, 40)} internal mailboxes from a single sender infrastructure. Web proxy correlation shows ${rr(3, 7)} users',
          'delivered to ${recipientCount} internal mailboxes from a single sender infrastructure. Web proxy correlation shows ${clickCount} users'))
R.append(("      hostname: 'mail-gateway', username: user(ctx),\n      rawLog: `ts=${logTs(4)} seg campaign_sweep sender=\"it-notifications@${d}\" subject=\"Urgent: verify your mailbox\" recipients=${rr(28, 40)} delivered_before_verdict=true | proxy_clicks=${rr(3, 7)} users cred_submit=1 user=${user(ctx)}",
          "      hostname: 'mail-gateway', username: victimUser,\n      rawLog: `ts=${logTs(4)} seg campaign_sweep sender=\"it-notifications@${d}\" subject=\"Urgent: verify your mailbox\" recipients=${recipientCount} delivered_before_verdict=true | proxy_clicks=${clickCount} users cred_submit=1 user=${victimUser}"))

# ---- malware-outbreak: ext x2, rr(5,9) x3, rr(38,61), rr(30,220) ----
R.append(("    gen: (ctx) => {\n      const sha = hex(64)\n      return {\n      type: 'Malware', source: 'EDR', severity: 'Critical',",
          "    gen: (ctx) => {\n      const sha = hex(64)\n      const c2Ip = ext(ctx)\n      const hostCount = rr(5, 9)\n      const vtCount = rr(38, 61)\n      const windowMin = rr(30, 220)\n      return {\n      type: 'Malware', source: 'EDR', severity: 'Critical',"))
R.append(('title: `Same malicious hash executed on ${rr(5, 9)} hosts', 'title: `Same malicious hash executed on ${hostCount} hosts'))
R.append(('VT ${rr(38, 61)}/70, virgin 3 days ago) returned executions on ${rr(5, 9)} distinct endpoints within ${rr(30, 220)} minutes',
          'VT ${vtCount}/70, virgin 3 days ago) returned executions on ${hostCount} distinct endpoints within ${windowMin} minutes'))
R.append(("      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',\n      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(2)} edr hash_hunt sha256=${sha} hosts=${rr(5, 9)} window_min=${rr(30, 220)}",
          "      srcIP: int(ctx), dstIP: c2Ip, srcPort: eport(), dstPort: 443, protocol: 'TCP',\n      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(2)} edr hash_hunt sha256=${sha} hosts=${hostCount} window_min=${windowMin}"))
R.append(('vt=${rr(38, 61)}/70 first_seen_globally', 'vt=${vtCount}/70 first_seen_globally'))
R.append(('beacons=["${ext(ctx)}:443"] status=SPREADING', 'beacons=["${c2Ip}:443"] status=SPREADING'))

# ---- mfa-fatigue: ext x2, user x3 ----
R.append(("      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])\n      return {\n      type: 'MFA Fatigue', source: 'IAM', severity: 'Medium',",
          "      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])\n      const extIp = ext(ctx)\n      const victimUser = user(ctx)\n      return {\n      type: 'MFA Fatigue', source: 'IAM', severity: 'Medium',"))
R.append(('flagged MFA push fatigue against ${user(ctx)}: 8 authenticator pushes', 'flagged MFA push fatigue against ${victimUser}: 8 authenticator pushes'))
R.append(("      srcIP: ext(ctx), dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: 'azure-ad / SSO', username: user(ctx),\n      rawLog: `{\"ts\":\"${logTs(1)}\",\"event\":\"mfa_fatigue_detected\",\"user\":\"${user(ctx)}\",\"pushes\":8,\"window_minutes\":4,\"denied\":7,\"approved\":\"8th push\",\"password_correct\":true,\"src\":\"${ext(ctx)}\"",
          "      srcIP: extIp, dstIP: int(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: 'azure-ad / SSO', username: victimUser,\n      rawLog: `{\"ts\":\"${logTs(1)}\",\"event\":\"mfa_fatigue_detected\",\"user\":\"${victimUser}\",\"pushes\":8,\"window_minutes\":4,\"denied\":7,\"approved\":\"8th push\",\"password_correct\":true,\"src\":\"${extIp}\""))

# ---- cloud-suspicious-login: ext x2 ----
R.append(("      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])\n      return {\n      type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High',",
          "      const geo = pick(['Moscow, RU', 'Lagos, NG', 'Hanoi, VN'])\n      const extIp = ext(ctx)\n      return {\n      type: 'Cloud Compromise', source: 'CloudTrail', severity: 'High',"))
R.append(("      srcIP: ext(ctx), dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: 'aws-console', username: 'corp-admin',",
          "      srcIP: extIp, dstIP: '10.0.1.15', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: 'aws-console', username: 'corp-admin',"))
R.append(('"event":"ConsoleLogin","user":"corp-admin","src":"${ext(ctx)}"', '"event":"ConsoleLogin","user":"corp-admin","src":"${extIp}"'))

# ---- file-download-execute: ext x2, wkst x3, user x2, rr(1,2) ----
R.append(("      const fname = 'flash_player_update.exe'\n      return {",
          "      const fname = 'flash_player_update.exe'\n      const extIp = ext(ctx)\n      const victimHost = wkst(ctx)\n      const victimUser = user(ctx)\n      const prevalence = rr(1, 2)\n      return {"))
R.append(('executed ${rr(2, 40)} seconds later on ${wkst(ctx)}', 'executed ${rr(2, 40)} seconds later on ${victimHost}'))
R.append(('prevalence ${rr(1, 2)}/1,000 hosts', 'prevalence ${prevalence}/1,000 hosts'))
R.append(("      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',\n      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(3)} edr host=${wkst(ctx)} proc=\"${fname}\"",
          "      srcIP: int(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',\n      hostname: victimHost, username: victimUser,\n      rawLog: `ts=${logTs(3)} edr host=${victimHost} proc=\"${fname}\""))
R.append((r'path="C:\\\\Users\\\\${user(ctx)}\\\\Downloads', r'path="C:\\\\Users\\\\${victimUser}\\\\Downloads'))
R.append(('prevalence="${rr(1, 2)}/1000" action=executed', 'prevalence="${prevalence}/1000" action=executed'))
R.append(('tls="${ext(ctx)}:443 (fresh domain', 'tls="${extIp}:443 (fresh domain'))

# ---- scheduled-egress-lookalike: int x2, wkst x2, rr(6,20) ----
R.append(("      const dst = `backup-vendor-${rr(1, 3)}.cloud.example`\n      return {",
          "      const dst = `backup-vendor-${rr(1, 3)}.cloud.example`\n      const intIp = int(ctx)\n      const victimHost = wkst(ctx)\n      const durationH = rr(6, 20)\n      return {"))
R.append(('NDR beacon analytics flagged ${wkst(ctx)} contacting the same external endpoint (${dst}) every 300 seconds with 0-second jitter over ${rr(6, 20)} hours',
          'NDR beacon analytics flagged ${victimHost} contacting the same external endpoint (${dst}) every 300 seconds with 0-second jitter over ${durationH} hours'))
R.append(("      srcIP: int(ctx), dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: wkst(ctx), username: 'SYSTEM',\n      rawLog: `ts=${logTs(2)} ndr beacon src=${int(ctx)} dst=\"${dst}\" interval_s=300 jitter=0.0 duration_h=${rr(6, 20)}",
          "      srcIP: intIp, dstIP: ext(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',\n      hostname: victimHost, username: 'SYSTEM',\n      rawLog: `ts=${logTs(2)} ndr beacon src=${intIp} dst=\"${dst}\" interval_s=300 jitter=0.0 duration_h=${durationH}"))

# ---- offhours-admin-session: user x3, rr(40,120) ----
R.append(("      const chg = `CHG-${rr(20000, 29999)}`\n      return {",
          "      const chg = `CHG-${rr(20000, 29999)}`\n      const victimUser = user(ctx)\n      const windowMin = rr(40, 120)\n      return {"))
R.append(('UEBA flagged ${user(ctx)} (infrastructure admin): VPN login at 02:10 local from a residential IP, then SMB/WinRM sessions to 14 servers in ${rr(40, 120)} minutes',
          'UEBA flagged ${victimUser} (infrastructure admin): VPN login at 02:10 local from a residential IP, then SMB/WinRM sessions to 14 servers in ${windowMin} minutes'))
R.append(("      hostname: 'vpn-gateway-01', username: user(ctx),\n      rawLog: `ts=${logTs(1)} ueba user=${user(ctx)} event=offhours_deviation",
          "      hostname: 'vpn-gateway-01', username: victimUser,\n      rawLog: `ts=${logTs(1)} ueba user=${victimUser} event=offhours_deviation"))
R.append(('window_min=${rr(40, 120)} protocols', 'window_min=${windowMin} protocols'))

# ---- av-quarantine: wkst x3, user x3 ----
R.append(("      const fname = `invoice_scanner_${rr(100, 999)}.exe`\n      return {",
          "      const fname = `invoice_scanner_${rr(100, 999)}.exe`\n      const victimHost = wkst(ctx)\n      const victimUser = user(ctx)\n      return {"))
R.append(('as ${user(ctx)} downloaded it on ${wkst(ctx)}', 'as ${victimUser} downloaded it on ${victimHost}'))
R.append(("      hostname: wkst(ctx), username: user(ctx),\n      rawLog: `ts=${logTs(7)} defender host=${wkst(ctx)} user=${user(ctx)} threat=\"Trojan:Win32/Wacatac!ml\"",
          "      hostname: victimHost, username: victimUser,\n      rawLog: `ts=${logTs(7)} defender host=${victimHost} user=${victimUser} threat=\"Trojan:Win32/Wacatac!ml\""))

fail = 0
for i, (old, new) in enumerate(R):
    n = src.count(old)
    if n != 1:
        print(f'FAIL #{i}: matches={n} for: {old[:90]!r}')
        fail += 1
        continue
    src = src.replace(old, new)

if fail:
    print(f'{fail} replacements failed — file NOT written')
    sys.exit(1)

open(P, 'w', encoding='utf-8').write(src)
print(f'OK: {len(R)} replacements applied to templates.ts')
