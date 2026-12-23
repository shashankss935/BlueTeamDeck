#!/usr/bin/env python3
"""Phase A: baseline tree audit — local tree vs shipped v221 payload.

Prints every file that differs/missing so we know the exact starting state.
Repo-tracked files (fetch-overlay.mjs, wire-gate.tsx, etc.) win on the
builder, so their local state is the deployable state."""
import os, hashlib, sys

PAYLOAD = '/tmp/v221-verify/tree'
LOCAL = '/home/z/my-project'

payload_files = {}
for root, dirs, files in os.walk(PAYLOAD):
    dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', '.next')]
    for f in files:
        p = os.path.join(root, f)
        rel = os.path.relpath(p, PAYLOAD)
        payload_files[rel] = p

differs, missing, same = [], [], 0
for rel, pp in sorted(payload_files.items()):
    lp = os.path.join(LOCAL, rel)
    if not os.path.isfile(lp):
        missing.append(rel); continue
    with open(pp, 'rb') as a, open(lp, 'rb') as b:
        if a.read() != b.read():
            differs.append(rel)
        else:
            same += 1

print(f'payload files: {len(payload_files)}')
print(f'  byte-exact:  {same}')
print(f'  DIFFERS:     {len(differs)}')
for r in differs: print('   *', r)
print(f'  MISSING:      {len(missing)}')
for r in missing[:20]: print('   -', r)
