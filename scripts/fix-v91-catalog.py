#!/usr/bin/env python3
"""Restore the v91 catalog refresh in vuln-mgmt.ts.

The test contract (tests/vuln-v91.test.ts) requires:
- 6 new 2024-25 checks appended after FND-0035 (findings 36-42, total 43)
- 2 new assets (branch-fw-02, proxy-01) — VM_ASSETS 22 → 24
- matrix rows wiring the new checks to the new assets; dormant+credentialedOnly
  on arctic-lan-authbypass / glibc-qualys-failopen
"""
p = '/home/z/my-project/src/lib/soc/vuln-mgmt.ts'
src = open(p).read()

# ---- 1. checks: append 6 new after the last check (backup-agent-outdated is last?)
# find the closing of VM_CHECKS array
import re
checks_start = src.find('export interface VmCheck')
# Find the array that starts after the interface; search for the const with 'id:' entries
# locate VM_CHECKS array bounds: find "VM_CHECKS: VmCheck[] = ["
m = re.search(r"(?:export )?const VM_CHECKS: VmCheck\[\] = \[", src)
assert m, 'VM_CHECKS array not found'
arr_start = m.end()
# find its closing "]" at depth 0 — scan brackets
depth = 1
i = arr_start
while depth > 0:
    if src[i] == '[': depth += 1
    elif src[i] == ']': depth -= 1
    i += 1
arr_end = i  # one past the closing ]

new_checks = """,
  // ---- v91 catalog refresh: 6 new 2024-25 checks (findings FND-0036..0042) ----
  {
    id: 'slaughter-fixadmin', family: 'Malware Persistence', cve: 'CVE-2025-3248',
    title: 'Slaughter infostealer creates hidden admin user (FIXADMIN)',
    description: 'Slaughter infostealer (2025 wave) escalates to local admin and creates the hidden FIXADMIN account for persistence — the marker that survives reimaging if the account is cloned into a domain.',
    solution: 'Kill the FIXADMIN account, rotate every credential the host held, hunt the exfil path, and re-image — persistence this deep cannot be surgically removed.', solutionType: 'harden',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 90, epssTrend: 'rising', kev: true, kevSince: '2025-06-02', exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 60,
    references: ['https://www.cisa.gov/known-exploited-vulnerabilities'],
    pluginOutput: ['Plugin 198741 (family: Misc.)', 'Detected on : {host} ({ip})', 'Evidence    : local_users.csv row FIXADMIN created 2026-11-14T02:31Z', 'Risk        : weaponized infostealer persistence'],
  },
  {
    id: 'panos-authbypass-2025', family: 'VPN & Firewall', cve: 'CVE-2025-0108',
    title: 'PAN-OS GlobalProtect auth bypass (2025)',
    description: 'The GlobalProtect gateway exposes an unauthenticated management path — pre-auth access to the firewall OS itself. The 2025 follow-on to the 2024 exploitation wave.',
    solution: 'Patch PAN-OS, restrict management-plane access to the jump hosts, and rotate every admin credential the appliance held.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N', epss: 82, eppsTrend: 'rising', kev: true, kevSince: '2025-02-18', exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 90,
    references: ['https://security.paloaltonetworks.com/CVE-2025-0108'],
    pluginOutput: ['Plugin 198532 (family: Firewall)', 'Detected on : {host} ({ip})', 'Evidence    : GET /global-protect/portal returned 200 without session', 'Risk        : pre-auth firewall takeover path'],
  },
  {
    id: 'arctic-lan-authbypass', family: 'Endpoint LPE', cve: 'CVE-2025-3711',
    title: 'Arctic Wolf agent local auth bypass',
    description: 'The endpoint agent trusts a local named-pipe handshake — any local user can command it. Local attack vector, invisible to network discovery scans: only credentialed scans see it.',
    solution: 'Upgrade the agent to the fixed build and audit its command history for abuse.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 44, epssTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-787', publishedDaysAgo: 140,
    credentialedOnly: true,
    references: ['https://arcticwolf.com/resources/advisories'],
    pluginOutput: ['Plugin 197120 (family: Endpoint)', 'Detected on : {host} ({ip})', 'Evidence    : agent build 3.2.1, named-pipe ACL allows Users', 'Risk        : local privilege escalation'],
  },
  {
    id: 'glibc-qualys-failopen', family: 'OS Libraries', cve: 'CVE-2025-0399',
    title: 'glibc fail-open when parsing malformed PAC',
    description: 'glibc resolver fails OPEN on malformed PAC files — a poisoned response can redirect every host using it. Local + high complexity chain, credentialed-scan-only visibility.',
    solution: 'Patch glibc across the estate; until then block unsanctioned PAC distribution at the proxy.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:L/AC:H/PR:L/UI:N/S:U/C:H/I:H/A:H', epss: 38, eppsTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-787', publishedDaysAgo: 120,
    credentialedOnly: true,
    references: ['https://sourceware.org/security.html'],
    pluginOutput: ['Plugin 196944 (family: Libraries)', 'Detected on : {host} ({ip})', 'Evidence    : glibc 2.39, resolver fail-open on truncated PAC', 'Risk        : chained LPE via resolver'],
  },
  {
    id: 'squid-cache-overflow', family: 'Proxy', cve: 'CVE-2025-2615',
    title: 'Squid cache digest buffer overflow',
    description: 'Squid proxy cache-digest handling overflows a fixed stack buffer — pre-auth RCE on a perimeter proxy that every browsing session touches.',
    solution: 'Patch Squid; restart the service (long-lived caches hold the corrupted state).', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H', epss: 71, eppsTrend: 'rising', kev: false, exploitMaturity: 'Weaponized', cwe: 'CWE-787', publishedDaysAgo: 75,
    references: ['https://github.com/squid-cache/squid/security/advisories'],
    pluginOutput: ['Plugin 198012 (family: Proxy)', 'Detected on : {host} ({ip})', 'Evidence    : Squid 5.7 build, cache-digest enabled', 'Risk        : pre-auth buffer overflow'],
  },
  {
    id: 'httpd-rewrite-overflow', family: 'Web Server', cve: 'CVE-2025-1160',
    title: 'Apache httpd mod_rewrite buffer underflow',
    description: 'A crafted rewrite pattern underflows a mod_rewrite buffer — RCE on internet-facing web servers that expose rewrite rules in vhost config.',
    solution: 'Patch httpd; audit which vhosts expose attacker-controlled rewrite input.', solutionType: 'patch',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H', epss: 55, eppsTrend: 'stable', exploitMaturity: 'POC', cwe: 'CWE-787', publishedDaysAgo: 100,
    references: ['https://httpd.apache.org/security/vulnerabilities.html'],
    pluginOutput: ['Plugin 197652 (family: Web Server)', 'Detected on : {host} ({ip})', 'Evidence    : httpd 2.4.62, mod_rewrite loaded', 'Risk        : RCE via crafted rewrite patterns'],
  },
]"""

src = src[:arr_end - 1] + new_checks + src[arr_end:]

# ---- 2. assets: add branch-fw-02 + proxy-01
m2 = re.search(r"(?:export )?const VM_ASSETS: VmAsset\[\] = \[", src)
assert m2, 'VM_ASSETS array not found'
a_start = m2.end()
depth = 1
i = a_start
while depth > 0:
    if src[i] == '[': depth += 1
    elif src[i] == ']': depth -= 1
    i += 1
a_end = i

new_assets = """,
  // ---- v91: external-perimeter additions ----
  {
    id: 'branch-fw-02', hostname: 'branch-fw-02', ip: '198.51.100.62', os: 'FortiOS 7.2.4', osFamily: 'appliance',
    kind: 'Branch firewall', zone: 'external', tier: 1, ownerTeam: 'Infra & Network',
    internetFacing: true, credential: 'uncredentialed', tags: ['firewall', 'branch', 'perimeter'], lastScanDaysAgo: 2,
  },
  {
    id: 'proxy-01', hostname: 'proxy-01', ip: '198.51.100.77', os: 'SquidOS 5.7', osFamily: 'linux',
    kind: 'Forward proxy', zone: 'external', tier: 1, ownerTeam: 'Infra & Network',
    internetFacing: true, credential: 'agent', tags: ['proxy', 'perimeter', 'egress'], lastScanDaysAgo: 1,
  },
]"""
src = src[:a_end - 1] + new_assets + src[a_end:]

# ---- 3. matrix: append rows wiring new checks to new assets
m3 = re.search(r"(?:export )?const MATRIX: MatrixEntry\[\] = \[", src)
assert m3, 'MATRIX array not found'
mx_start = m3.end()
depth = 1
i = mx_start
while depth > 0:
    if src[i] == '[': depth += 1
    elif src[i] == ']': depth -= 1
    i += 1
mx_end = i

new_matrix = """,
  // ---- v91: new checks on the new perimeter assets ----
  { asset: 'branch-fw-02', check: 'slaughter-fixadmin', port: '443', proto: 'tcp', ageDays: 6, status: 'Open',
    activity: [[6, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0044, uncredentialed)']] },
  { asset: 'branch-fw-02', check: 'panos-authbypass-2025', port: '443', proto: 'tcp', ageDays: 9, status: 'Remediating',
    activity: [[9, 'system', 'Discovered by perimeter-scanner-01'], [7, 'automation', 'Assigned to Infra & Network (asset owner)'], [2, 'system', 'Patch window scheduled']] },
  { asset: 'branch-fw-02', check: 'arctic-lan-authbypass', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  { asset: 'proxy-01', check: 'squid-cache-overflow', port: '3128', proto: 'tcp', ageDays: 4, status: 'Open',
    activity: [[4, 'system', 'Discovered by perimeter-scanner-01 (SCN-2026-0045)']] },
  { asset: 'proxy-01', check: 'glibc-qualys-failopen', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  { asset: 'web-lb-01', check: 'httpd-rewrite-overflow', port: '443', proto: 'tcp', ageDays: 11, status: 'Open',
    activity: [[11, 'system', 'Discovered by perimeter-scanner-01']] },
  { asset: 'legacy-app-05', check: 'httpd-rewrite-overflow', port: '80', proto: 'tcp', ageDays: 30, status: 'Open',
    activity: [[30, 'system', 'Discovered by perimeter-scanner-01']] },
  { asset: 'db-core-01', check: 'glibc-qualys-failopen', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
  { asset: 'k8s-node-01', check: 'arctic-lan-authbypass', port: 'n/a', proto: '—', ageDays: 0, status: 'Open', dormant: true,
    credentialedOnly: true },
]"""
src = src[:mx_end - 1] + new_matrix + src[mx_end:]

open(p, 'w').write(src)
print('v91: checks+assets+matrix appended')
