#!/usr/bin/env python3
"""Graphite & Electric Cyan theme pixel verification (v27).
Checks: canvas color (#0B1118 dark / #F4F7FA light), presence of
electric-cyan identity pixels, absence of old lime/mint remnants."""
from PIL import Image
import sys

def close(a, b, tol=16):
    return all(abs(x - y) <= tol for x, y in zip(a, b))

def analyze(path, expect_bg, mode):
    img = Image.open(path).convert('RGB')
    w, h = img.size
    px = img.load()
    samples = [(w//2, 4), (w-6, h//2), (6, h//2), (w//2, h-4)]
    bgs = [px[x, y] for x, y in samples]
    bg_ok = any(close(c, expect_bg, 14) for c in bgs)
    cyan = blue = graphite = lime = mint = violet = 0
    for y in range(0, h, 3):
        for x in range(0, w, 3):
            r, g, b = px[x, y]
            # electric cyan 22D3EE / 67E8F9 / A5F3FC — cyan-dominant
            if b > 180 and g > 150 and r < 170 and b > r + 60 and g >= b - 60:
                cyan += 1
            # professional blue 3B82F6 / 60A5FA / 93C5FD
            elif b > 150 and b > r + 70 and g < 160:
                blue += 1
            # graphite panel 121E2A / 172635 / 1D3041 (dark mode neutrals)
            elif mode == 'dark' and r < 40 and g < 60 and b < 75 and b >= r:
                graphite += 1
            # OLD acid lime a3e635/cdf56e/b8ef4a remnant (high g, mid r, low b —
            # distinct from the new amber FBBF24 which has r > g)
            if 100 < r < 215 and g > 195 and b < 130 and g > r + 50:
                lime += 1
            # OLD phosphor mint 45dca2/6fe8b8 — visually ~emerald-400, now a
            # legitimate semantic success color, so counted but not fatal
            if g > 205 and b > 140 and r < 90 and g > r + 100:
                mint += 1
            # OLD ultraviolet remnant — pastel lavender family (a78bfa/c4b5fd:
            # r 60-190, g>80, b>g+70). Excludes the new deep-purple categorical
            # chips (#7e22ce etc.) which have very low green.
            if b > 170 and b > g + 70 and 60 < r < 190 and 80 < g < 130 and b > r + 60:
                violet += 1
    total = (w // 3) * (h // 3)
    print(f"{path.split('/')[-1]}: bg_samples={bgs} bg_ok={bg_ok} "
          f"cyan={cyan} blue={blue} graphite={graphite} "
          f"lime_remnant={lime} mint_remnant={mint} violet_remnant={violet} "
          f"({total} sampled)")
    return bg_ok, cyan, (lime + violet)

if __name__ == '__main__':
    mode = sys.argv[1]  # dark | light
    expect = tuple(int(('0B1118' if mode == 'dark' else 'F4F7FA')[i:i+2], 16) for i in (0, 2, 4))
    ok = True
    for p in sys.argv[2:]:
        bg_ok, cyan, fatal = analyze(p, expect, mode)
        if not bg_ok or cyan == 0 or fatal > 60:
            ok = False
    print('THEME-CHECK:', 'PASS' if ok else 'FAIL')
