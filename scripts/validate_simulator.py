#!/usr/bin/env python3
"""Extract <script> blocks from the simulator HTML and syntax-check them with node."""
import re, subprocess, sys

path = '/home/z/my-project/download/cybershield-soc-simulator.html'
html = open(path, encoding='utf-8').read()

# inline script blocks only (skip src= CDN)
blocks = re.findall(r'<script>(.*?)</script>', html, re.S)
print(f'inline script blocks found: {len(blocks)}')
if not blocks:
    sys.exit('NO SCRIPT BLOCKS')

ok = True
for i, b in enumerate(blocks):
    js = f'/tmp/_check_{i}.js'
    open(js, 'w', encoding='utf-8').write(b)
    r = subprocess.run(['node', '--check', js], capture_output=True, text=True)
    status = 'OK' if r.returncode == 0 else 'SYNTAX ERROR'
    print(f'block {i}: {len(b.splitlines())} lines -> {status}')
    if r.returncode != 0:
        print(r.stderr[:3000])
        ok = False

# structural sanity checks on the HTML itself
checks = {
    'toast-container div': html.count('id="toast-container"') == 1,
    'notif panel': html.count('id="notifPanel"') == 1,
    'bell button': html.count('id="bellBtn"') == 1,
    'no leftover markers': 'JSCORE' not in html,
    'closing html': html.rstrip().endswith('</html>'),
    'all 14 views present': all(f'id="view-{v}"' in html for v in
        ['dash','triage','network','siem','incidents','hunt','forensics','mitre','intel','vuln','compliance','playbooks','achievements','terminal']),
    'popup cap present': 'MAX_VISIBLE: 3' in html,
    'digest present': 'lower-priority events collected' in html,
    'modes present': all(m in html for m in ['data-mode="all"','data-mode="smart"','data-mode="critical"','data-mode="muted"']),
}
for k, v in checks.items():
    print(('PASS ' if v else 'FAIL ') + k)
    ok = ok and v

sys.exit(0 if ok else 1)
