#!/bin/bash
# ============================================================
# Nightwatch theme sweep — replace every hardcoded Ultraviolet
# (violet/fuchsia/lavender) value in the view components with
# the new Nightwatch (lime/mint/eucalyptus) equivalents.
# globals.css is excluded (already rewritten by hand).
# ============================================================
set -e
cd /home/z/my-project

FILES=$(rg -l --glob '!src/app/globals.css' 'rgba\(139, ?92, ?246|rgba\(124, ?58, ?237|rgba\(217, ?70, ?239|rgba\(232, ?121, ?249|rgba\(196, ?181, ?253|rgba\(167, ?139, ?250|#a78bfa|#e879f9|#9487bd|#7c3aed|#2a2440|#3d3560|#6b6191|#8478ab|#d8d0ee|#f7f5fd|#efeaf9|#e2daf4|#f3f0fb|#f6f4fc' src || true)

for f in $FILES; do
  sed -i \
    -e 's/139, 92, 246/163, 230, 53/g'   -e 's/139,92,246/163,230,53/g' \
    -e 's/124, 58, 237/139, 201, 35/g'   -e 's/124,58,237/139,201,35/g' \
    -e 's/217, 70, 239/69, 220, 162/g'   -e 's/217,70,239/69,220,162/g' \
    -e 's/232, 121, 249/111, 232, 184/g' -e 's/232,121,249/111,232,184/g' \
    -e 's/196, 181, 253/165, 240, 210/g' -e 's/196,181,253/165,240,210/g' \
    -e 's/167, 139, 250/111, 232, 184/g' -e 's/167,139,250/111,232,184/g' \
    -e 's/#a78bfa/#8bc923/g' \
    -e 's/#e879f9/#45dca2/g' \
    -e 's/#9487bd/#8fa99a/g' \
    -e 's/#7c3aed/#4d7c0f/g' \
    -e 's/#2a2440/#1f3226/g' \
    -e 's/#3d3560/#273a30/g' \
    -e 's/#6b6191/#517263/g' \
    -e 's/#8478ab/#5d7f6e/g' \
    -e 's/#d8d0ee/#cbe0d4/g' \
    -e 's/#f7f5fd/#f3faf5/g' \
    -e 's/#efeaf9/#eaf4ee/g' \
    -e 's/#e2daf4/#ddece2/g' \
    -e 's/#f3f0fb/#ecf4ee/g' \
    -e 's/#f6f4fc/#f0f7f2/g' \
    "$f"
  echo "swept: $f"
done

# White text on the lime->mint gradient fails contrast — swap to theme ink
# (zinc-950 = paper on light, near-black on dark: both work).
for f in $(rg -l 'from-cyan-500 to-violet-500' src --glob '*.tsx' || true); do
  sed -i '/from-cyan-500 to-violet-500/s/text-white/text-zinc-950/g' "$f"
  echo "gradient text fixed: $f"
done

echo "---- remaining old-palette references (expect none) ----"
rg -n --glob '!src/app/globals.css' 'rgba\(139, ?92, ?246|rgba\(124, ?58, ?237|rgba\(217, ?70, ?239|rgba\(232, ?121, ?249|#a78bfa|#e879f9|#9487bd|#7c3aed|#2a2440|#8b5cf6|#d946ef|#c026d3|#f0abfc|#c4b5fd' src || echo "CLEAN"
