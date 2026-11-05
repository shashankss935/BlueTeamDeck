#!/usr/bin/env python3
"""Nightwatch theme pixel verification.
Checks: canvas color (green-black vs old violet-black), presence of
lime/mint identity pixels, absence of old violet/fuchsia remnants."""
from PIL import Image
import sys

def close(a, b, tol=14):
    return all(abs(x - y) <= tol for x, y in zip(a, b))

def analyze(path, expect_bg):
    img = Image.open(path).convert('RGB')
    w, h = img.size
    px = img.load()
    # sample background from several near-edge spots (avoid UI elements)
    samples = [(w//2, 6), (w-8, h//2), (8, h//2), (w//2, h-6)]
    bgs = [px[x, y] for x, y in samples]
    bg_ok = any(close(c, expect_bg, 18) for c in bgs)
    lime = mint = gold = violet = pink = 0
    for y in range(0, h, 3):
        for x in range(0, w, 3):
            r, g, b = px[x, y]
            # acid lime (a3e635/cdf56e/b8ef4a): green-dominant, low-mid blue
            if g > 170 and r > 110 and b < 120 and g > b + 90:
                lime += 1
            # phosphor mint (45dca2/6fe8b8): green+blue high, red low
            elif g > 170 and b > 120 and r < 130 and g > r + 60:
                mint += 1
            # ember gold (fbbf24/fcd34d)
            elif r > 200 and g > 150 and b < 110:
                gold += 1
            # OLD violet 8b5cf6/7c3aed family remnant
            if b > 170 and b > g + 70 and r > 60 and r < 190 and g < 130:
                violet += 1
            # OLD fuchsia d946ef/f0abfc remnant (kept semantic pink also matches;
            # interpret counts with care)
            if r > 195 and b > 195 and g < 165 and b > g + 60:
                pink += 1
    total = (w // 3) * (h // 3)
    print(f"{path.split('/')[-1]}: bg_samples={bgs} bg_ok={bg_ok} "
          f"lime={lime} mint={mint} gold={gold} violet_remnant={violet} pink={pink} "
          f"({total} sampled)")
    return bg_ok, lime, violet

if __name__ == '__main__':
    expect = tuple(int(x) for x in sys.argv[1].split(','))
    ok = True
    for p in sys.argv[2:]:
        bg_ok, lime, violet = analyze(p, expect)
        if not bg_ok or lime == 0 or violet > 25:
            ok = False
    print('THEME-CHECK:', 'PASS' if ok else 'FAIL')
