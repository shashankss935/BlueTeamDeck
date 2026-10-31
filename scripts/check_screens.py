#!/usr/bin/env python3
"""Check screenshots are non-blank and have reasonable dark-UI pixel distribution."""
from PIL import Image
import sys

for name in ['soc-dash-bell', 'soc-triage']:
    p = f'/tmp/render/{name}.png'
    im = Image.open(p).convert('RGB')
    w, h = im.size
    px = list(im.getdata())
    n = len(px)
    # dark background ratio (SOC theme is very dark navy)
    dark = sum(1 for r,g,b in px if r < 40 and g < 50 and b < 70) / n
    # accent pixels (amber ~#f0b429 or red crit) => UI elements drawn
    accent = sum(1 for r,g,b in px if r > 150 and 100 < g < 220 and b < 90) / n
    # any non-dark content at all (text, borders, cards)
    lit = sum(1 for r,g,b in px if r+g+b > 180) / n
    print(f'{name}: {w}x{h}  dark={dark:.2%}  accent={accent:.3%}  lit={lit:.2%}')
    ok = dark > 0.5 and lit > 0.01 and w == 1600
    print('  ->', 'PASS (rendered, dark SOC theme, UI elements present)' if ok else 'FAIL')
    sys.exit(0 if ok else 1) if name == 'soc-triage' else None
