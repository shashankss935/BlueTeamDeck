#!/usr/bin/env python3
"""v220 final ship step 1 — repin scripts/fetch-overlay.mjs from the fresh
7-part PINS.md (built from the post-fix gated tree), fix stale comment
references (part-00..08 -> part-00..06), and verify the file afterwards."""
import re

PINS = 'overlay-v220/out/PINS.md'
SCRIPT = 'scripts/fetch-overlay.mjs'

pins = open(PINS, encoding='utf-8').read()
tar = re.search(r"TAR_SHA256 = '([0-9a-f]{64})'", pins).group(1)
parts = re.findall(r"\['(btd-v220-part-\d+)', '([0-9a-f]{64})'\]", pins)
assert len(parts) == 7, f"expected 7 parts, got {len(parts)}"

s = open(SCRIPT, encoding='utf-8').read()
s = re.sub(r"const TAR_SHA256 = process\.env\.BTD_TAR_SHA256 \|\| '[0-9a-f]{64}'",
           f"const TAR_SHA256 = process.env.BTD_TAR_SHA256 || '{tar}'", s)
s = re.sub(r"const PARTS = \[.*?\]",
           "const PARTS = [\n  " + ",\n  ".join(f"['{n}', '{h}']" for n, h in parts) + ",\n]",
           s, flags=re.S)
# stale comment references to the old 9-part layout
s = s.replace('btd-v220-part-00..08', 'btd-v220-part-00..06')
s = s.replace('//   6 hard sha256 pins (5 parts + concatenated tar)', '//   hard sha256 pins (7 parts + concatenated tar)')
s = s.replace('6 hard sha256 pins', '8 hard sha256 pins (7 parts + tar)')
open(SCRIPT, 'w', encoding='utf-8').write(s)

# verify
v = open(SCRIPT, encoding='utf-8').read()
assert tar in v
for n, h in parts:
    assert f"['{n}', '{h}']" in v, n
assert '7eedef80' not in v and '074a2f11' not in v, 'old pins still present'
print(f"repinned OK: tar={tar[:12]}… parts={len(parts)}")
print("part names:", [p[0] for p in parts])
