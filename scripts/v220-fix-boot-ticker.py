#!/usr/bin/env python3
# Remove the tickerItems block + LiveTicker render from soc-app.tsx
# and the LiveTicker/useTypewriter implementations from interaction.tsx.
import re

p = 'src/components/soc/soc-app.tsx'
src = open(p, encoding='utf-8').read()

# 1) remove tickerItems useMemo block (with the exact UTF-8 chars)
pat = re.compile(
    r"\n  const tickerItems = useMemo\(\(\) => alerts\.slice\(0, 10\)\.map\(\(a\) => \(\{.*?\}\)\), \[alerts\]\)\n",
    re.S,
)
src2, n1 = pat.subn(
    "\n  // BATCH 12 deviation fix: the live ticker marquee is retired — the\n"
    "  // latest-10 alerts live in the notifications bell and Command Center,\n"
    "  // and the Critical pill in the context bar links into Triage.\n",
    src,
)
assert n1 == 1, f"tickerItems block: {n1} matches"

# 2) remove LiveTicker render
pat2 = re.compile(r"\n      \{ready \? <div className=\"sd-focus-hide\"><LiveTicker items=\{tickerItems\} /> : null\}")
src3, n2 = pat2.subn("", src2)
assert n2 == 1, f"LiveTicker render: {n2} matches"

open(p, 'w', encoding='utf-8').write(src3)
print(f"soc-app.tsx: removed {n1} tickerItems block + {n2} LiveTicker render")

# ---- interaction.tsx ----
p2 = 'src/components/soc/interaction.tsx'
s = open(p2, encoding='utf-8').read()

# remove LiveTicker component (from its comment header to the closing brace before next // ---- section)
pat3 = re.compile(
    r"// ------------------------------------------------------------\n"
    r"// LiveTicker — ops-floor marquee of the latest alerts\.\n"
    r"// Content is duplicated; the track slides -50% and loops\.\n"
    r"// ------------------------------------------------------------\n"
    r"export function LiveTicker.*?\n\}\n",
    re.S,
)
s2, n3 = pat3.subn("", s)
assert n3 == 1, f"LiveTicker impl: {n3} matches"

# remove useTypewriter (comment + function)
pat4 = re.compile(
    r"// ------------------------------------------------------------\n"
    r"// useTypewriter — types `text` once on mount \(boot flavor\)\.\n"
    r"// ------------------------------------------------------------\n"
    r"export function useTypewriter.*?\n\}\n",
    re.S,
)
s3, n4 = pat4.subn("", s2)
assert n4 == 1, f"useTypewriter impl: {n4} matches"

open(p2, 'w', encoding='utf-8').write(s3)
print(f"interaction.tsx: removed {n3} LiveTicker + {n4} useTypewriter")
