#!/usr/bin/env python3
"""Restore the v0.4.0 tree after a sandbox snapshot-restore (this recipe
has been executed three times on 2026-12-17 — see download/SYNC-LOG.md).

content base = download/BlueTeamDeck-complete-project.zip (Dec 12)
ops+patch layer = December survivors (git status M + ?? vs Nov HEAD)

Overlay: copy every zip file into the tree EXCEPT survivor keep-set
paths. Zip-only files added, Nov-reverted files refreshed, survivors win.
"""
import os
import shutil
import sys

ROOT = "/home/z/my-project"
ZIP = "/tmp/btd-restore/zip-content/BlueTeamDeck"

keep_files = set()
keep_dirs = []
for line in open("/tmp/keep-M.txt"):
    p = line.strip()
    if p:
        keep_files.add(p)
for line in open("/tmp/keep-Q.txt"):
    p = line.strip()
    if not p:
        continue
    if os.path.isdir(os.path.join(ROOT, p)):
        keep_dirs.append(p.rstrip("/") + "/")
    else:
        keep_files.add(p)

def is_kept(rel):
    if rel in keep_files:
        return True
    return any(rel.startswith(d) for d in keep_dirs)

copied = kept = identical = errors = 0
for dirpath, _dirs, files in os.walk(ZIP):
    for name in files:
        rel = os.path.relpath(os.path.join(dirpath, name), ZIP)
        if is_kept(rel):
            kept += 1
            continue
        dst = os.path.join(ROOT, rel)
        if os.path.exists(dst):
            try:
                with open(os.path.join(dirpath, name), "rb") as a, open(dst, "rb") as b:
                    if a.read() == b.read():
                        identical += 1
                        continue
            except OSError:
                pass
        try:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(os.path.join(dirpath, name), dst)
            copied += 1
        except OSError as e:
            errors += 1
            print("ERROR %s: %s" % (rel, e))

print("copied: %d | kept: %d | identical: %d | errors: %d"
      % (copied, kept, identical, errors))
sys.exit(1 if errors else 0)
