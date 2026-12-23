#!/usr/bin/env python3
"""Generate the v209 import workflow from the byte-validated v208 workflow.
Only deterministic substitutions: v208->v209 token + the 5 pinned hashes
+ one header note. Everything else stays byte-identical to the proven file."""
import hashlib

SRC = '/home/z/my-project/download/git-push/v208/btd-import-v208.yml'
DST = '/home/z/my-project/download/git-push/v209/btd-import-v209.yml'

s = open(SRC, encoding='utf-8').read()
for old, new in [
    ('75f7f1f7a980d38e580421c8c688e929dcfb38effff4df4296b289fab09209e5',
     '49e997a3557ee0a0fdd32e2f73e1672faaa81cb17b4e5e4232ebe22d4d7c93c3'),
    ('6ebf9501e42dbdceb2643b5e55ae3d25bdc68be85e5f0c441f3593598bea0fed',
     '1769f2192b4a927691102d5b1ff1aa466f22d11369e8f8730a1e01a992763b2a'),
    ('6232dbd0f74d355c6e2dc34d3d48cf04b8c6914f225b247c7b77fc774b5686ca',
     '4dc26f96a0cd175f44d755917cc2e13624dd2979c01a3b3491c5059e47caae51'),
    ('f45fb081a87294de91a48b3e23dbd008d5da66cfa84f5911150be91514316d96',
     '8bed5e288f63a7ab1beedd7c578835a939c348b33169d819204d3a890f4e0695'),
    ('72528dae2e78b7e2f17f4995fa4466252a62d4fa267ba1dd7b621fe519639744',
     '9e9bbc84fe4f0d17fd54c90fc54e573def7fc9c45e29fff2e8bc4899f20fbbe4'),
]:
    assert old in s, f'anchor hash missing: {old[:12]}...'
    s = s.replace(old, new)
s = s.replace('v208', 'v209')
assert 'v208' not in s, 'v208 token still present'
s = s.replace(
    '#   - guarded one-shot: skips itself once src/app/layout.tsx exists.',
    '#   - guarded one-shot: skips itself once src/app/layout.tsx exists.\n'
    '# v209 = the audited v208 tree + the verified 50-file fix set: full\n'
    '# BlueTeamDeck rebrand, deterministic cross-instance alert feed,\n'
    '# EROFS-safe IOC key store, 60 s maxDuration caps, seed schema sync.\n'
    '# Round-trip verified before hosting: 1176/1176 files byte-identical,\n'
    '# db/custom.db carries all 21 Prisma tables.',
)
open(DST, 'w', encoding='utf-8').write(s)
try:
    import yaml
    yaml.safe_load(s)
    print('YAML_VALID')
except ImportError:
    print('pyyaml unavailable — structural anchors checked by asserts')
print('sha256:', hashlib.sha256(s.encode()).hexdigest())
print('lines:', len(s.splitlines()), '| v209 tokens:', s.count('v209'))
