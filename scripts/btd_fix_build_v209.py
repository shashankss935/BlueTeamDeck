#!/usr/bin/env python3
"""Build the BlueTeamDeck v209 import payload (clean-v208 audited tree
+ the v209 fix files from main) for the transport site. Produces:
  /tmp/btd-v209-tree/            unpacked tree (for verification)
  /tmp/btd-v209-stage/           deployable site stage (payload + server files)
"""
import subprocess, os, shutil, hashlib, sys

REPO = '/home/z/my-project'
TREE = '/tmp/btd-v209-tree'
STAGE = '/tmp/btd-v209-stage'
BASE = 'btd-clean-v208'

def run(cmd, cwd=None):
    return subprocess.run(cmd, cwd=cwd, check=True, capture_output=True, text=True)

# 1. fresh tree dir from the audited clean branch
shutil.rmtree(TREE, ignore_errors=True)
os.makedirs(TREE)
with open('/tmp/btd-v209-base.tar', 'wb') as f:
    subprocess.run(['git', 'archive', '--format=tar', BASE], cwd=REPO, check=True, stdout=f)
subprocess.run(['tar', '-xf', '/tmp/btd-v209-base.tar', '-C', TREE], check=True)
base_count = sum(len(fs) for _, _, fs in os.walk(TREE))

# 2. overlay ONLY the v209 fix set (parent 63c33fb -> fix commit e6424cd —
# exactly 50 files; main@b62e824 restored this content to the working tree)
delta = run(['git', 'diff', '--name-only', '63c33fb', 'e6424cd'], cwd=REPO).stdout.splitlines()

def skip(p):
    return (
        p.startswith('db-backups/')
        or p.startswith('download/')
        or p.endswith('.bak') or '.bak-' in p or p.endswith('.pre-revert.bak')
        or 'tsbuildinfo' in p
        or p.endswith('--width')
    )

copied, skipped = [], []
for rel in delta:
    if skip(rel):
        skipped.append(rel)
        continue
    src = os.path.join(REPO, rel)
    if not os.path.isfile(src):
        skipped.append(rel + ' (not on disk)')
        continue
    dst = os.path.join(TREE, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)
    copied.append(rel)

total = sum(len(fs) for _, _, fs in os.walk(TREE))

# 3. pack: tar.gz + 16m parts + SHA256SUMS
shutil.rmtree(STAGE, ignore_errors=True)
os.makedirs(STAGE)
subprocess.run(['tar', '-czf', os.path.join(STAGE, 'btd-v209-complete.tar.gz'), '-C', TREE, '.'], check=True)
part_prefix = os.path.join(STAGE, 'btd-v209-part-')
subprocess.run(['split', '-d', '-b', '16m', os.path.join(STAGE, 'btd-v209-complete.tar.gz'), part_prefix], check=True)

def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

files = sorted(os.listdir(STAGE))
sums = []
for name in files:
    p = os.path.join(STAGE, name)
    s = sha256(p)
    sums.append((s, name))
with open(os.path.join(STAGE, 'SHA256SUMS-v209.txt'), 'w') as f:
    for s, name in sums:
        f.write(f'{s}  {name}\n')

# 4. spot-verify the payload carries the v209 fixes
probe = subprocess.run(['tar', '-xzOf', os.path.join(STAGE, 'btd-v209-complete.tar.gz'),
                        './src/app/layout.tsx'], capture_output=True, text=True).stdout
title_ok = 'BlueTeamDeck SOC' in probe
feed = subprocess.run(['tar', '-xzOf', os.path.join(STAGE, 'btd-v209-complete.tar.gz'),
                       './src/lib/soc/serverless-feed.ts'], capture_output=True, text=True).stdout
feed_ok = 'DETERMINISTIC ACROSS INSTANCES' in feed

print(f'base files: {base_count}')
print(f'delta total: {len(delta)}  copied: {len(copied)}  skipped: {len(skipped)}')
print(f'payload tree files: {total}')
print(f'payload tar.gz: {os.path.getsize(os.path.join(STAGE, "btd-v209-complete.tar.gz"))} bytes')
for s, name in sums:
    print(f'  {s}  {name}')
print(f'title carries BlueTeamDeck: {title_ok}')
print(f'feed carries v209 determinism: {feed_ok}')
if not (title_ok and feed_ok):
    sys.exit('PAYLOAD VERIFICATION FAILED')
