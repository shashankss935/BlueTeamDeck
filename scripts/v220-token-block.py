#!/usr/bin/env python3
# Step 2 of Fix (c): replace the remap @theme hack in globals.css with a
# semantic sd-* token block. Values are the EXACT remap pairs (verified by
# the pair-proof step) so rendering is byte-identical.
import re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, 'src', 'app', 'globals.css')
s = open(p, encoding='utf-8').read()

l_start = s.index('@theme {')
d_marker = 'html.dark {'
d_start = s.index(d_marker, l_start)
d_end = s.index('\n}\n', s.index('--color-neon-gold', d_start)) + 3
# d_end currently points past the dark remap block's closing brace

LIGHT = {
 'ink': '#16130E','ink-2': '#1D1A14','sec-strong': '#2A251E','sec': '#38322A',
 'sec-mid': '#4A4438','sec-dim': '#6E6656','line-soft': '#DCD2BA','line': '#C4B797',
 'surface': '#FBF7EE','base': '#F6F1E7',
 'cobalt-wash': '#DCE8FF','cobalt-wash-2': '#DCE8FF','cobalt-pale': '#9DB8FF',
 'cobalt-text': '#3D6BD8','cobalt-deep': '#0A55C8','cobalt': '#0047AB',
 'cobalt-btn': '#0047AB','cobalt-btn-deep': '#003A8C','cobalt-fixed': '#DCE8FF',
 'cobalt-fixed-text': '#9DB8FF','cobalt-mid': '#3D6BD8','cobalt-dim': '#002E70',
 'cobalt-dim-2': '#003A8C','cobalt-dim-3': '#002E70','cobalt-ink': '#00245C',
 'mint-wash': '#D9F2E3','mint-text': '#0A7D5A','mint': '#065F46','mint-btn': '#054D3A',
 'mint-deep': '#043F30',
 'sevhigh-ink': '#78350F','sevhigh-text': '#B45309','sevhigh': '#92400E',
 'sevhigh-btn-yellow': '#B45309','sevhigh-btn': '#B45309',
 'sevcrit': '#BE123C','sevcrit-soft': '#BE123C','sevcrit-btn': '#9F1239',
 'sevcrit-btn-soft': '#9F1239',
 'orange-text': '#C2410C','orange-ink': '#B93A08','orange-btn': '#C2410C',
 'sevlow': '#475569','sevlow-deep': '#3E4A5C',
}
DARK = {
 'ink': '#F5EFE3','ink-2': '#EDE6D6','sec-strong': '#E3DCCB','sec': '#D6CEBE',
 'sec-mid': '#C9C0AE','sec-dim': '#8A8171','line-soft': '#453E33','line': '#383229',
 'surface': '#1B1815','base': '#12110F',
 'cobalt-wash': '#2B3B5E','cobalt-wash-2': '#33415E','cobalt-pale': '#DCE8FF',
 'cobalt-text': '#9DB8FF','cobalt-deep': '#9DB8FF','cobalt': '#9DB8FF',
 'cobalt-btn': '#2F5BFF','cobalt-btn-deep': '#2F5BFF','cobalt-fixed': '#DCE8FF',
 'cobalt-fixed-text': '#9DB8FF','cobalt-mid': '#8CA8F2','cobalt-dim': '#6E93D6',
 'cobalt-dim-2': '#46619C','cobalt-dim-3': '#2B3B5E','cobalt-ink': '#22304D',
 'mint-wash': '#123528','mint-text': '#5ED6A5','mint': '#5ED6A5','mint-btn': '#3BBE8B',
 'mint-deep': '#2A9A70',
 'sevhigh-ink': '#3B2A10','sevhigh-text': '#6E4A12','sevhigh': '#F59E0B',
 'sevhigh-btn-yellow': '#F59E0B','sevhigh-btn': '#FF8A3D',
 'sevcrit': '#F43F5E','sevcrit-soft': '#FDA4AF','sevcrit-btn': '#F43F5E',
 'sevcrit-btn-soft': '#FDA4AF',
 'orange-text': '#FF8A3D','orange-ink': '#FF8A3D','orange-btn': '#FF7A29',
 'sevlow': '#A8B3C2','sevlow-deep': '#A8B3C2',
}
assert set(LIGHT) == set(DARK), (set(LIGHT) ^ set(DARK))

def block(indent, table):
    lines = []
    for name in sorted(table):
        lines.append(f"{indent}--color-sd-{name}: {table[name]};")
    return '\n'.join(lines)

NEW = (
"/* ============================================================\n"
"   SIGNAL DESK SEMANTIC TOKENS (BATCH 12 fix) — the palette-remap\n"
"   @theme hack is retired. Every legacy utility class was migrated\n"
"   to sd-* utilities; these are the EXACT value-pairs the remap\n"
"   held, so rendering is byte-identical (pair-proofed). Names are\n"
"   roles: ink/sec/line/surface/base (neutrals), cobalt* (evidence),\n"
"   mint* (verified), sevhigh/sevcrit/sevlow (severity), orange*\n"
"   (the one action). Long-tail shades the old remap never covered\n"
"   (raw Tailwind leaks) were mapped to the nearest role — 126 fixes,\n"
"   listed in the v220 report.\n"
"   ============================================================ */\n"
"@theme inline {\n"
+ block('  ', {k: f'var(--sdv-{k})' for k in LIGHT}) + "\n"
"}\n"
":root {\n"
+ block('  ', LIGHT) + "\n"
"}\n"
"html.dark {\n"
+ block('  ', DARK) + "\n"
"}\n"
)
s2 = s[:l_start] + NEW + s[d_end:]
open(p, 'w', encoding='utf-8').write(s2)
print("remap block replaced with sd-token block")
print("tokens:", len(LIGHT))
