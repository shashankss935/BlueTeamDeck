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
    # v3.5: the LAST covering dialogs removed — inline detail panels only
    'no modal code at all':           'modal' not in html.lower(),
    'no openModal callers':           'openModal' not in html,
    'no fullscreen dimmer overlay':   'backdrop-filter' not in html and 'z-index:10000' not in html,
    'mitre inline info panel':        'id="mitreInfoBox"' in html and 'function mitreInfo' in html,
    'playbook walkthrough inline':    'pbRun-${p.id}' in html and 'pbDone-${id}' in html and 'pb-exec' in html,
    'no leftover markers':            'JSCORE' not in html,
    'closing html':                   html.rstrip().endswith('</html>'),
    'all 14 views present':           all(f'id="view-{v}"' in html for v in
        ['dash','triage','network','siem','incidents','hunt','forensics','mitre','intel','vuln','compliance','playbooks','achievements','terminal']),
    # v3.6 SOC ACADEMY — professional curriculum, fully inline (zero popups)
    'academy view + root present':    'id="view-academy"' in html and 'id="acaRoot"' in html,
    'academy nav + quick-bar wired':  'data-view="academy"' in html and 'data-goto="academy"' in html,
    'academy switchView + key A':     "if(v === 'academy') renderAcademy();" in html and "switchView('academy');" in html,
    'academy tracks complete':        all(c in html for c in ["code:'SOC-100'","code:'SOC-201'","code:'SOC-301'","code:'SOC-401'","code:'SOC-501'"]),
    'academy lesson volume (22)':     html.count("{ id:'") >= 22,
    'academy quiz volume (66)':       html.count("a:") >= 96 and html.count("why:") >= 96,
    'academy exams present (5)':      html.count('exam:[') == 5,
    'academy glossary present':       'glossary:[' in html and 'acaGlossSearch' in html,
    'academy engine functions':       all(f in html for f in ['function renderAcademy()','function acaAnswer','function acaExamSubmit','function acaRead','function acaSave']),
    'academy state + persistence':    'academy:{read:new Set()' in html and 'csoc_academy' in html,
    'academy achievements (4)':       all(f in html for f in ["id:'student'","id:'scholar'","id:'graduate'","id:'valedictorian'"]),
    'terminal academy command':       "case 'academy':" in html,
    'version bumped to v3.6':         'v3.6 — SOC Academy Edition' in html and 'SOC v3.6' in html,
    # v3.4 difficulty + ATLAS AI + frameworks
    '3 difficulty chips':             html.count('class="diff-chip') == 3,
    'DIFFS config present':           "DIFFS = {" in html and "mode:'COVERT'" in html,
    'every template has lvl+why':     html.count('lvl:') >= 41 and html.count("why:'") >= 41,
    'ATLAS knowledge base present':   'const TTP_KB = {' in html,
    'KB covers all template techs':   all(("'" + t + "'") in html for t in
        ['T1110.001','T1110.003','T1059.001','T1059.003','T1078','T1078.004','T1071','T1071.004','T1041','T1046','T1047',
         'T1048','T1053.005','T1091','T1136','T1190','T1204.002','T1204.004','T1213','T1219','T1486','T1528','T1530',
         'T1543.003','T1550.002','T1556','T1557','T1558.003','T1562.001','T1566','T1566.004','T1621','T1105','T1027','T1068']),
    'framework card in alert detail': 'fwMappingHTML' in html and 'Cyber Kill Chain' in html and 'NIST CSF 2.0' in html,
    'landscape panel present':        'id="landscape"' in html and 'renderTrends' not in html and "$('trendStats')" in html,
    'campaigns use ATT&CK ids':       "stages:['T1566'" in html and 'stages:[9,1,' not in html,
    'ATLAS bulletins wired':          'trendBulletin' in html and 'ATLAS bulletin' in html,
    'adaptive hints wired':           'function hintMode()' in html and 'GUIDED' in html and 'COVERT' in html,
    'SOC Master achievement':         "id:'master'" in html,
}
for k, v in checks.items():
    print(('PASS ' if v else 'FAIL ') + k)
    ok = ok and v

sys.exit(0 if ok else 1)
