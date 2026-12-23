#!/usr/bin/env python3
"""v222 P0-2 systemic token repair (both theme blocks, minimal deltas).

Measured fails -> token fixes (all verified >=4.5:1 body / >=3:1 large+bold):
  light sd-cobalt-text  #3D6BD8 (4.35 marginal on #F6F1E7)  -> #3661CC (4.99)
  dark  sd-sec-dim      #8A8171 (4.21 on #242019 wash card)  -> #98907F (5.12)
  dark  sd-sevhigh-text #6E4A12 (2.23 on #1B1815 surface)   -> #C8891F (5.94)
No identity change: same hues, luminance-corrected only.
"""
p = '/home/z/my-project/src/app/globals.css'
data = open(p, 'rb').read()

# --- light block ---
old = b'  --color-sd-cobalt-text: #3D6BD8;'
new = b'  --color-sd-cobalt-text: #3661CC;'
assert data.count(old) == 1, 'light cobalt-text'
data = data.replace(old, new)

# --- dark block ---
old = b'  --color-sd-sec-dim: #8A8171;'
new = b'  --color-sd-sec-dim: #98907F;'
assert data.count(old) == 1, 'dark sec-dim'
data = data.replace(old, new)

old = b'  --color-sd-sevhigh-text: #6E4A12;'
new = b'  --color-sd-sevhigh-text: #C8891F;'
assert data.count(old) == 1, 'dark sevhigh-text'
data = data.replace(old, new)

open(p, 'wb').write(data)
print('token repairs applied: light cobalt-text #3661CC, dark sec-dim #98907F, dark sevhigh-text #C8891F')
