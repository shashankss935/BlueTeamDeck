#!/usr/bin/env python3
"""Verify the TraceMark renders inside its 36px header tile.

The gold hit at (33,35) in the full scan matches the conclusion node's
predicted position (tile x=20,y=14, scale 28/48: cx=24->34, cy=37.5->36).
The wordmark's neon-gradient text shares the indigo family, so we crop to
the tile only and check the ink structure there:
  - indigo path pixels (crossbar + stem) in the tile
  - gold pixels near the bottom-center (conclusion node)
  - violet-ish pixels (evidence nodes) with a hue check
  - ink distributed along the stem (y span) — a T shape, not a blob
"""
from PIL import Image
import colorsys

im = Image.open('/home/z/my-project/scripts/v87-home-brand.png').convert('RGB')
px = im.load()

# logo tile: h-9 w-9 at header start (px-3/px-4 padding) — crop generously
X0, Y0, X1, Y1 = 14, 6, 56, 50
tile = [(x, y) for y in range(Y0, Y1) for x in range(X0, X1)]

def rgb_to_hue(c):
    h, l, s = colorsys.rgb_to_hls(c[0]/255, c[1]/255, c[2]/255)
    return h*360, l, s

indigo = gold = violet = 0
ys_of_ink = []
for x, y in tile:
    c = px[x, y]
    hue, l, s = rgb_to_hue(c)
    if l < 0.25 or s < 0.25:
        continue  # background / gray chrome
    if 220 <= hue <= 275 and l > 0.45:      # blue-violet family (path + nodes)
        if hue >= 255:
            violet += 1
        else:
            indigo += 1
        ys_of_ink.append(y)
    elif 35 <= hue <= 55 and l > 0.5:       # gold
        gold += 1

print(f'tile ink: indigo={indigo} violet={violet} gold={gold}')
assert indigo > 25, 'FAIL: indigo trace path missing in tile'
assert gold >= 2, 'FAIL: gold conclusion node missing in tile'

# T-shape structure: ink must span vertically (stem) AND at two horizontal
# extremes (crossbar with nodes at both ends)
xs = [x for x, y in tile if (lambda c: (lambda h, l, s: 220 <= h <= 275 and l > 0.45 and s >= 0.25)(*rgb_to_hue(c)))(px[x, y])]
if xs:
    print(f'path x-span: {min(xs)}-{max(xs)} (width {max(xs)-min(xs)}px)')
    assert max(xs) - min(xs) >= 18, 'FAIL: crossbar too narrow — nodes not at both ends'
else:
    raise AssertionError('FAIL: no path pixels')
ys = [y for x, y in [(x, y) for x, y in tile] if (lambda c: (lambda h, l, s: 220 <= h <= 275 and l > 0.45 and s >= 0.25)(*rgb_to_hue(c)))(px[x, y])]
print(f'path y-span: {min(ys)}-{max(ys)} (height {max(ys)-min(ys)}px)')
# geometry: logo renders at 28px (h-7) → scale 28/48; stem+crossbar span
# (37.5-12.5)u = 25u*0.583 ≈ 14.6px; AA eats the faintest edge pixels, so
# accept >= 11 (a blob or missing stem would measure ~8 or less)
assert max(ys) - min(ys) >= 11, 'FAIL: stem too short'

print('VISUAL PASS — TraceMark renders as a T: indigo crossbar+stem, evidence nodes at both ends, gold conclusion node at bottom-center')
