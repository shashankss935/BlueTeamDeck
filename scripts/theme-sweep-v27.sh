#!/bin/bash
# ============================================================
# Graphite & Electric Cyan sweep (v27) — replace every hardcoded
# Nightwatch (lime/mint/green) value in the view components with
# the new graphite/cyan/blue equivalents. globals.css is excluded
# (already rewritten by hand). Semantic severity colors (red/
# orange/amber/emerald on verdicts) are left in place on purpose.
# ============================================================
set -e
cd /home/z/my-project

FILES=$(rg -l --glob '*.tsx' --glob '!src/app/globals.css' \
  '163, ?230, ?53|111, ?232, ?184|#8bc923|#45dca2|#a3e635|#facc15|#fb7185|#54467e|#6a5a96|#b9aedb|#0a0817|#0a100d|#1a2921|#8fa99a|#ebe6f7|#a7f3d0|#f3faf5|#cbe0d4|#4d7c0f|#1f3226|#273a30|#5d7f6e|#517263|#e5f5ec|#1a7a4a|#bfe6d0|#ecf4ee|from-cyan-500 to-violet-500|from-cyan-400/25 to-violet-500/25|hover:border-violet-500/40' \
  src/components || true)

for f in $FILES; do
  sed -i -E \
    -e 's/163, ?230, ?53/34, 211, 238/g' \
    -e 's/111, ?232, ?184/59, 130, 246/g' \
    -e 's/139, ?201, ?35/34, 211, 238/g' \
    -e 's/shadow-\[0_0_[0-9]+px_rgba\((34, 211, 238|59, 130, 246|52, 211, 153|251, 191, 36|45, 212, 191), ?[0-9.]+\)\]/shadow-sm/g' \
    -e 's/bg-gradient-to-r from-cyan-500 to-violet-500/bg-cyan-500/g' \
    -e 's/hover:from-cyan-400 hover:to-violet-400/hover:bg-cyan-400/g' \
    -e 's/bg-gradient-to-br from-cyan-400\/25 to-violet-500\/25/bg-cyan-400\/15/g' \
    -e 's/#8bc923/#22D3EE/g' \
    -e 's/#45dca2/#3B82F6/g' \
    -e 's/#a3e635/#34D399/g' \
    -e 's/#facc15/#FBBF24/g' \
    -e 's/#fb7185/#F87171/g' \
    -e 's/#54467e/#64798D/g' \
    -e 's/#6a5a96/#64798D/g' \
    -e 's/#b9aedb/#A7B7C7/g' \
    -e 's/#0a0817/#0B1118/g' \
    -e 's/#0a100d/#0B1118/g' \
    -e 's/#1a2921/#263746/g' \
    -e 's/#8fa99a/#A7B7C7/g' \
    -e 's/#ebe6f7/#E8F0F7/g' \
    -e 's/#a7f3d0/#a5f3fc/g' \
    -e 's/#f3faf5/#F4F7FA/g' \
    -e 's/#cbe0d4/#D7E1EA/g' \
    -e 's/#4d7c0f/#0891B2/g' \
    -e 's/#1f3226/#172536/g' \
    -e 's/#273a30/#253447/g' \
    -e 's/#5d7f6e/#526579/g' \
    -e 's/#517263/#526579/g' \
    -e 's/#e5f5ec/#E7F6EF/g' \
    -e 's/#1a7a4a/#065F46/g' \
    -e 's/#bfe6d0/#BFE3D2/g' \
    -e 's/#ecf4ee/#EDF3F8/g' \
    -e 's/hover:border-violet-500\/40/hover:border-cyan-400\/40/g' \
    "$f"
  echo "swept: $f"
done

# network-view: teal traffic-in → cyan (chart lines/gradients)
sed -i 's/#2dd4bf/#22D3EE/g' src/components/soc/network-view.tsx
echo "swept: network-view traffic colors"

echo "---- remaining old-palette references (expect none) ----"
rg -n --glob '*.tsx' --glob '!src/app/globals.css' \
  '163, ?230, ?53|111, ?232, ?184|#8bc923|#45dca2|#a3e635|#cdf56e|#b8ef4a|#54467e|#6a5a96|#b9aedb|#0a0817|#0a100d|#1a2921|#8fa99a|#f3faf5|#cbe0d4|#4d7c0f|#1f3226|#273a30|#5d7f6e|#517263|#ecf4ee|from-cyan-500 to-violet-500' \
  src/components || echo "CLEAN"
