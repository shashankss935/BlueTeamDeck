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
    # zero-popup guarantees: NOTHING may remain of the toast/popup system
    'toast container removed':        'toast-container' not in html,
    'no .toast CSS/JS left':          '.toast' not in html,
    'no toastIn/toastOut keyframes':  'toastIn' not in html and 'toastOut' not in html,
    'no digest code left':            all(x not in html for x in ['digestN','digestEl','hideDigest','d-count','digest(']),
    'no mode chips (np-chip)':        'np-chip' not in html,
    'no mode switching code':         'cycleMode' not in html and 'setMode' not in html and 'MODE_DESC' not in html,
    'no qbNotif quick-bar item':      'qbNotif' not in html,
    'no N-key mode shortcut':         "=== 'n'" not in html,
    'no infinite animations':         'infinite' not in html,
    'no auto-opened welcome modal':   'Popup Guard' not in html,
    'no auto-opened shift report':    "'Shift Report — '" not in html,
    # the silent path that replaces popups
    'notif panel present':            html.count('id="notifPanel"') == 1,
    'bell button present':            html.count('id="bellBtn"') == 1,
    'zero-popup hint in panel':       'Zero popups' in html,
    'push() logs only (no spawn)':    'push(sev, title, msg, opts={}){\n    this.addLog(sev, title, msg);' in html,
    # general integrity
    'no leftover markers':            'JSCORE' not in html,
    'closing html':                   html.rstrip().endswith('</html>'),
    'all 14 views present':           all(f'id="view-{v}"' in html for v in
        ['dash','triage','network','siem','incidents','hunt','forensics','mitre','intel','vuln','compliance','playbooks','achievements','terminal']),
}
for k, v in checks.items():
    print(('PASS ' if v else 'FAIL ') + k)
    ok = ok and v

sys.exit(0 if ok else 1)
