#!/usr/bin/env python3
"""Definitive must-push computation: diff remote main (tarball) vs local tree.
Any file whose LOCAL content differs from REMOTE main must be pushed
(repo files win over overlay payload, so main must carry v220 content)."""
import tarfile, os, hashlib

ROOT = "/home/z/my-project"
TAR = "/tmp/remote-main.tar.gz"
PREFIX = "BlueTeamDeck-main/"

remote = {}
with tarfile.open(TAR, "r:gz") as tf:
    for m in tf:
        if not m.isfile():
            continue
        path = m.name[len(PREFIX):] if m.name.startswith(PREFIX) else m.name
        if not path or path.endswith("/"):
            continue
        remote[path] = tf.extractfile(m).read()

print(f"remote files: {len(remote)}")

differs, same, missing_local, big = [], [], [], []
for path, rcontent in sorted(remote.items()):
    lp = os.path.join(ROOT, path)
    if not os.path.isfile(lp):
        missing_local.append(path)
        continue
    with open(lp, "rb") as fh:
        lcontent = fh.read()
    if lcontent == rcontent:
        same.append(path)
    else:
        differs.append((path, len(lcontent), len(rcontent)))

print(f"\n=== DIFFERS (must push local -> main): {len(differs)} ===")
total = 0
for path, ls, rs in differs:
    total += ls
    print(f"  local={ls:>9} B  remote={rs:>9} B  {path}")
print(f"  TOTAL local bytes: {total} ({total/1024:.1f} KB)")
print(f"\n=== SAME: {len(same)} ===")
print(f"=== MISSING LOCALLY (on main, not local): {len(missing_local)} ===")
for p in missing_local:
    print(f"  {p}")

# ships docs not on main
print("\n=== NEW FILES TO PUSH (on neither, ship docs) ===")
for extra in ["DEPLOY-v220.md", "docs/DESIGN-v220.md"]:
    lp = os.path.join(ROOT, extra)
    if os.path.isfile(lp) and extra not in remote:
        print(f"  {os.path.getsize(lp):>9} B  {extra}")
